# Deployment guide 1 — VPS with Cloudflare origin certificate

Everything runs on one VPS (the Express API, the built website, PostgreSQL and
uploaded files), and Cloudflare sits in front as the public proxy. The VPS only
accepts connections from Cloudflare and serves HTTPS to Cloudflare with an
**Origin CA certificate**.

```
Visitor ──HTTPS──▶ Cloudflare (proxy, TLS, DNS) ──HTTPS (Origin cert)──▶ nginx :443
                                                                          │
                                                                          ▼
                                                     Express 127.0.0.1:3001 ──▶ PostgreSQL 127.0.0.1:5432
                                                              │
                                                              └──▶ uploads/ on disk
```

This is the simplest and recommended setup for this app.

## What you need

- A VPS running Ubuntu 24.04 LTS with a public IPv4 address and SSH access (`sudo`).
- The domain (examples below use `nellaidhoo.gov.mv`) added as a zone in your Cloudflare account.
- The project folder on your computer.

Placeholders used below — replace them:

| Placeholder | Meaning |
| --- | --- |
| `SERVER_IP` | Your VPS public IPv4 address |
| `nellaidhoo.gov.mv` | Your public domain |
| `origin.nellaidhoo.gov.mv` | A second hostname that also points at the VPS (used for testing, importing and the optional Cloudflare Pages setup) |
| `USER` | Your sudo user on the VPS |

---

## 1. Cloudflare DNS and origin certificate

In the Cloudflare dashboard, zone **nellaidhoo.gov.mv**:

1. **DNS → Records** — add / confirm:

   | Type | Name | Content | Proxy status |
   | --- | --- | --- | --- |
   | A | `@` | `SERVER_IP` | Proxied (orange cloud) |
   | CNAME | `www` | `nellaidhoo.gov.mv` | Proxied |
   | A | `origin` | `SERVER_IP` | Proxied |

   `origin` is optional; it lets you test and import content before switching the
   main domain. You can delete it after launch if you do not need it.

2. **SSL/TLS → Overview** — set the encryption mode to **Full (strict)**. Do not
   use Flexible.

3. **SSL/TLS → Origin Server → Create Certificate**:
   - Let Cloudflare generate the private key and CSR.
   - Hostnames: `nellaidhoo.gov.mv` and `*.nellaidhoo.gov.mv`.
   - Validity: 15 years.
   - Key format: PEM.
   - Copy the **Origin Certificate** and **Private Key** into the files created in
     step 4 (`/etc/ssl/cloudflare/origin.pem` and `origin.key`). The key is shown
     only once.

4. **SSL/TLS → Edge Certificates** — turn on **Always Use HTTPS**. Leave
   **Rocket Loader** off (it can interfere with React pages).

> An Origin CA certificate is only trusted by Cloudflare. If you ever switch the
> DNS record to "DNS only", browsers will show a certificate warning.

---

## 2. Prepare the VPS

Log in to the VPS and install the base packages and Node.js 24:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx postgresql postgresql-client rsync curl ca-certificates ufw

curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs
node -v    # v24.x
```

Create a dedicated app user and directories:

```bash
sudo useradd --system --create-home --shell /usr/sbin/nologin gazette
sudo mkdir -p /srv/gazette /etc/ssl/cloudflare
sudo chown gazette:gazette /srv/gazette
```

### Firewall

Open SSH first, then port 80/443 **only to Cloudflare**. PostgreSQL (5432) and
the app (3001) stay closed to the internet.

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH

for ip in $(curl -fsS https://www.cloudflare.com/ips-v4) $(curl -fsS https://www.cloudflare.com/ips-v6); do
  sudo ufw allow from "$ip" to any port 80 proto tcp >/dev/null
  sudo ufw allow from "$ip" to any port 443 proto tcp >/dev/null
done

sudo ufw enable
sudo ufw status
```

Cloudflare occasionally adds IP ranges; re-run the loop if you get timeouts
after a Cloudflare change, or compare against
<https://www.cloudflare.com/ips/>.

---

## 3. Database

Create a dedicated, unprivileged role and an empty database:

```bash
sudo -u postgres psql <<'SQL'
CREATE ROLE gazette LOGIN PASSWORD 'replace-with-a-long-random-password';
CREATE DATABASE gazette OWNER gazette;
SQL
```

Make sure PostgreSQL listens on localhost only (Ubuntu's default). Check the
`listen_addresses` setting in `/etc/postgresql/*/main/postgresql.conf`; if it is
`'*'`, change it to `'localhost'` and restart:

```bash
sudo -u postgres psql -c "SHOW listen_addresses;"
sudo systemctl restart postgresql
```

> Do not run `npm test` on the production server: the smoke tests create a
> temporary database. Run them on a development machine.

---

## 4. Copy the application and build it

**Option A — from Git** (if the project is in a repository):

```bash
sudo -u gazette git clone <repository-url> /srv/gazette
```

**Option B — copy from your computer** (run the first line on your computer, the
rest on the server):

```bash
# on your computer, from the project folder:
rsync -az --delete \
  --exclude node_modules --exclude dist --exclude .env --exclude .git --exclude uploads \
  ./ USER@SERVER_IP:/tmp/gazette/

# on the server (no --delete, so .env and uploads/ are never touched):
sudo rsync -a /tmp/gazette/ /srv/gazette/
sudo chown -R gazette:gazette /srv/gazette
rm -rf /tmp/gazette
```

With Option B the production database starts empty, so the old-site import in
step 9 brings the content and files across. (Do not copy the development
database: it also contains sample and test records.)

Install dependencies, create `.env`, run migrations and build:

```bash
cd /srv/gazette
sudo -u gazette npm ci
```

Create `/srv/gazette/.env` (`sudo -u gazette nano /srv/gazette/.env`):

```dotenv
NODE_ENV=production
HOST=127.0.0.1
PORT=3001
DATABASE_URL="postgresql://gazette:replace-with-a-long-random-password@127.0.0.1:5432/gazette?schema=public"
ADMIN_PASSWORD="a-long-one-time-password-for-the-first-admin-login"
SESSION_SECRET="generate-with-openssl-rand-hex-32-or-node"

# Public URL used in staff password-reset emails
APP_URL="https://nellaidhoo.gov.mv"

# SMTP delivery for staff "Forgot password?" reset emails
SMTP_HOST="smtp.example.com"
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER="no-reply@nellaidhoo.gov.mv"
SMTP_PASS="smtp-password-or-api-key"
MAIL_FROM="Nellaidhoo Council CMS <no-reply@nellaidhoo.gov.mv>"
```

Staff password reset emails require SMTP. If `SMTP_HOST` is not configured the
site still runs, but the sign-in "Forgot password?" request returns a
configuration error and a startup warning is logged. Reset links are
single-use, expire after 30 minutes by default (`PASSWORD_RESET_TTL_MINUTES`)
and only SHA-256 token hashes are stored in the database.

Generate the session secret with `openssl rand -hex 32`. The server refuses to
start in production while `ADMIN_PASSWORD` or `SESSION_SECRET` still starts
with `change-me`, or if `SESSION_SECRET` is shorter than 32 characters.

Then:

```bash
sudo chown gazette:gazette /srv/gazette/.env
sudo chmod 600 /srv/gazette/.env
sudo -u gazette mkdir -p /srv/gazette/uploads

sudo -u gazette npx prisma migrate deploy
sudo -u gazette npm run build
```

Skip `prisma db seed` — it is only sample content. The first server start
creates the bootstrap `admin` user with `ADMIN_PASSWORD`.

---

## 5. Run the app as a service

Create `/etc/systemd/system/gazette.service`:

```ini
[Unit]
Description=Nellaidhoo Council website (Republic Gazette)
After=network.target postgresql.service
Wants=postgresql.service

[Service]
Type=simple
User=gazette
Group=gazette
WorkingDirectory=/srv/gazette
EnvironmentFile=/srv/gazette/.env
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

Enable and start it:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now gazette
sudo systemctl status gazette --no-pager
curl -sS http://127.0.0.1:3001/api/health     # {"ok":true}
```

The app listens on `127.0.0.1:3001` only; confirm with
`ss -ltnp | grep 3001` → `127.0.0.1:3001`.

---

## 6. nginx with the Cloudflare Origin certificate

### 6.1 Trust Cloudflare for real visitor IPs

Rate limiting (login and public forms) uses the visitor's IP. Without this step
nginx would see only Cloudflare's IPs and all visitors would share one limit.

```bash
{
  echo "# Generated from https://www.cloudflare.com/ips/ — refresh when Cloudflare changes ranges"
  for ip in $(curl -fsS https://www.cloudflare.com/ips-v4) $(curl -fsS https://www.cloudflare.com/ips-v6); do
    echo "set_real_ip_from $ip;"
  done
  echo "real_ip_header CF-Connecting-IP;"
} | sudo tee /etc/nginx/conf.d/cloudflare-realip.conf >/dev/null
```

### 6.2 Copy the certificate files

Save the Origin Certificate from step 1 as `/etc/ssl/cloudflare/origin.pem` and
the private key as `/etc/ssl/cloudflare/origin.key`:

```bash
sudo chown root:root /etc/ssl/cloudflare/origin.pem /etc/ssl/cloudflare/origin.key
sudo chmod 644 /etc/ssl/cloudflare/origin.pem
sudo chmod 600 /etc/ssl/cloudflare/origin.key
```

### 6.3 Site configuration

Create `/etc/nginx/sites-available/gazette`:

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name nellaidhoo.gov.mv www.nellaidhoo.gov.mv origin.nellaidhoo.gov.mv;

    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    listen [::]:443 ssl;
    server_name nellaidhoo.gov.mv www.nellaidhoo.gov.mv origin.nellaidhoo.gov.mv;

    ssl_certificate     /etc/ssl/cloudflare/origin.pem;
    ssl_certificate_key /etc/ssl/cloudflare/origin.key;
    ssl_protocols TLSv1.2 TLSv1.3;

    # Media uploads are up to 25 MB; CMS backup restore archives can be up to
    # 250 MB (the API enforces smaller limits on every other upload route).
    client_max_body_size 260m;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        # $remote_addr is the visitor IP restored by the real_ip config above.
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
    }
}
```

Enable it and reload:

```bash
sudo ln -sf /etc/nginx/sites-available/gazette /etc/nginx/sites-enabled/gazette
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

---

## 7. Verify

From your computer:

```bash
curl -sS https://nellaidhoo.gov.mv/api/health
# {"ok":true}

curl -sSI https://nellaidhoo.gov.mv/ | head -n 1
# HTTP/2 200

curl -sS https://nellaidhoo.gov.mv/api/publications | head -c 120
```

In the browser:

1. Open `https://nellaidhoo.gov.mv/#/admin` and sign in as `admin` with the
   `ADMIN_PASSWORD` you put in `.env`. If you are already signed in from before a
   `SESSION_SECRET` change, sign in again.
2. Go to **Users**, edit `admin`, and set a strong password. Then create a
   personal account for each person who needs access and deactivate any account
   you do not need.
3. Create a draft publication or announcement and confirm it does not appear on
   the public site; publish it and confirm it does.

To isolate the app from Cloudflare/nginx, check
`curl -sS http://127.0.0.1:3001/api/health` directly on the VPS.

---

## 8. Backups and monitoring

Create a daily backup script `/usr/local/bin/gazette-backup.sh`
(`sudo nano` it):

```bash
#!/usr/bin/env bash
set -euo pipefail
umask 077
STAMP=$(date +%F-%H%M)
DIR=/var/backups/gazette
mkdir -p "$DIR"

# Database (run as the postgres system user via peer authentication).
runuser -u postgres -- pg_dump --format=custom --file="$DIR/db-$STAMP.dump" gazette

# Uploaded files (logos, fonts, media, attachments, imported files).
tar -czf "$DIR/uploads-$STAMP.tar.gz" -C /srv gazette/uploads

# Keep 14 days locally.
find "$DIR" -type f -mtime +14 -delete

# Offsite copy — configure `rclone config` once, then uncomment:
# rclone copy "$DIR" remote:gazette-backups
```

```bash
sudo chmod 700 /usr/local/bin/gazette-backup.sh
sudo install -d -o postgres -g postgres -m 700 /var/backups/gazette
```

Schedule it with `/etc/cron.d/gazette-backup`:

```
15 2 * * * root /usr/local/bin/gazette-backup.sh >> /var/log/gazette-backup.log 2>&1
```

Run it once by hand (`sudo /usr/local/bin/gazette-backup.sh`) and **test a
restore** into a scratch database:

```bash
sudo -u postgres createdb gazette_restore
sudo -u postgres pg_restore --no-owner --dbname=gazette_restore /var/backups/gazette/db-YYYY-MM-DD-HHMM.dump
sudo -u postgres psql -d gazette_restore -c "select count(*) from publications;"
sudo -u postgres dropdb gazette_restore
```

Back up to a different machine (the `rclone` line or your own copy job) —
a backup on the same disk does not survive disk loss.

**Monitoring:** point an external uptime monitor at
`https://nellaidhoo.gov.mv/api/health`. It returns `200 {"ok":true}` normally
and `503` when the database is unreachable.

---

## 9. Import the old site and switch over

Run the importer **before** the old site is switched off. It reads the old
`nellaidhoo.gov.mv` and writes through the new admin API:

```bash
cd /srv/gazette
sudo -u gazette env \
  SITE_URL=https://origin.nellaidhoo.gov.mv \
  IMPORT_USERNAME=admin \
  IMPORT_PASSWORD='<the ADMIN_PASSWORD you used>' \
  node scripts/import-old-site.mjs --dry-run
```

Remove `--dry-run` when the summary looks right. It publishes what it imports
and records progress in `uploads/old-site-import.origin.nellaidhoo.gov.mv.json`,
so a rerun only adds what is missing.

The importer fills the legacy organisation-chart table. On a fresh server,
after the import run the position-based structure migration once (it is
idempotent; it does nothing if the new organisation module already has data):

```bash
cd /srv/gazette
sudo -u gazette npm run db:migrate-organisation
```

After `npx prisma migrate deploy` has applied `20261231120000_organisation_position_groups`
(which preserves existing positions as one-slot position groups), load the
endorsed Nellaidhoo Council structure from the reviewed configuration:

```bash
sudo -u gazette npm run db:configure-organisation            # dry run: review the plan
sudo -u gazette npm run db:configure-organisation -- --apply # creates working records only
```

Existing active organisation records are deactivated (not deleted) and kept
with their assignment history. Review the working structure and Preview in the
CMS, then save a draft, submit it and approve/publish it. The old site has no
start dates for members or dates for the gallery and documents — the earliest
council sitting date is used instead; check those dates in the admin afterwards.

**Cutover:** edit the Cloudflare DNS records so `nellaidhoo.gov.mv` (and `www`)
point at the VPS (they already do if you created them in step 1), then lower the
old hosting's DNS TTL beforehand and wait for the record to propagate. After
cutover, run the importer once more against `https://nellaidhoo.gov.mv` to pick
up anything added on the old site in the meantime, then decommission the old
site.

Before announcing the site, work through the **Launch checklist** in the
main `README.md` (real branding, remove sample/test content, Dhivehi review,
real hero statistics, contact details).

---

## 10. Updates

Deploy new code with:

```bash
cd /srv/gazette
# git pull (as gazette) or rsync the new files, excluding .env and uploads/
sudo -u gazette npm ci
sudo -u gazette npx prisma migrate deploy
sudo -u gazette npm run build
sudo systemctl restart gazette
```

Never overwrite `.env` or the `uploads/` directory during an update.

---

## 11. Optional hardening

- **Authenticated Origin Pulls (mTLS):** In Cloudflare, *SSL/TLS → Origin Server
  → Authenticated Origin Pulls* (per-hostname, recommended) lets nginx verify a
  client certificate that Cloudflare presents, so only your zone can reach the
  origin. It needs an additional `ssl_client_certificate` / `ssl_verify_client
  on;` in nginx; follow Cloudflare's current instructions. The firewall rules
  from step 2 already limit the origin to Cloudflare's network.
- **Cloudflare cache rule:** add a Cache Rule that bypasses cache for
  `/api/*` and `/admin*` so CMS/API responses are never cached. Static assets
  (`/assets/*`) can be cached aggressively by Cloudflare.
- **WAF / rate limiting:** enable Cloudflare Bot Fight Mode or a WAF rate
  limiting rule on `/api/admin/login` as an extra layer in front of the app's
  own limits (10 sign-in attempts per visitor per 15 minutes).
- **Disable unused admin account:** after creating your own Super Administrator
  and signing in with it, deactivate the bootstrap `admin` account under
  **Users** if nobody needs it.

---

## 12. Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| Cloudflare **521 / 522 / 524** | Origin is down or unreachable. `sudo systemctl status gazette`, `sudo journalctl -u gazette -n 100`. If the firewall rules are stale after a Cloudflare IP change, re-run the `ufw` loop from step 2. |
| Cloudflare **526** / SSL handshake error | Cloudflare SSL mode is not **Full (strict)**, or `origin.pem`/`origin.key` are wrong. Check `sudo nginx -t` and that the certificate covers the hostname. |
| **502 Bad Gateway** from nginx | The app is not running or failed to start. `sudo journalctl -u gazette -n 100` — usually a `.env` value refused by the production checks, or the database is unreachable (`DATABASE_URL`/role password). |
| **403 `Request origin is not allowed`** on admin saves | You are using a hostname that nginx/app does not see as the same host. Use the canonical domain in the browser, make sure `server_name` lists it, and that nginx keeps `proxy_set_header Host $host;`. For a separate frontend hostname see the Cloudflare Pages guide (`TRUSTED_ORIGINS`). |
| **413 Request Entity Too Large** | Upload larger than 25 MB, or `client_max_body_size` missing in the nginx site config (then `sudo nginx -t && sudo systemctl reload nginx`). |
| Sign-in keeps bouncing back / "Too many sign-in attempts" for everyone | Cookies need HTTPS (`NODE_ENV=production` sets `Secure`). Use `https://` . If everyone shares one limit, `/etc/nginx/conf.d/cloudflare-realip.conf` is missing or nginx was not reloaded. |
| `prisma migrate deploy` says permission denied | The database or its tables are not owned by `gazette`. Recreate the database with `OWNER gazette` as in step 3 (or `ALTER DATABASE gazette OWNER TO gazette;` and transfer table ownership). |
| Old `admin` password rejected | `ADMIN_PASSWORD` is only used when the `admin` account is first created. Change the password under **Users → admin** in the CMS. |
