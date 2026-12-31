import 'dotenv/config';

function readPort(): number {
  const port = Number(process.env.PORT ?? 3001);
  return Number.isFinite(port) && port > 0 ? port : 3001;
}

// Extra browser origins allowed to make admin writes when the site is served
// from another hostname (for example Cloudflare Pages proxying /api to this
// server). Comma-separated absolute origins, e.g. "https://nellaidhoo.gov.mv".
function readPositiveInt(value: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  const rounded = Math.floor(parsed);
  if (rounded < min || rounded > max) return fallback;
  return rounded;
}

function readSmtpPort(): number {
  return readPositiveInt(process.env.SMTP_PORT, 587, 1, 65535);
}

const smtpPort = readSmtpPort();

function readTrustedOrigins(): string[] {
  return (process.env.TRUSTED_ORIGINS ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => {
      let parsed: URL;
      try {
        parsed = new URL(value);
      } catch {
        throw new Error(`TRUSTED_ORIGINS entry is not a valid origin: ${value}`);
      }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error(`TRUSTED_ORIGINS entries must be http(s) origins: ${value}`);
      }
      return parsed.origin;
    });
}

export const env = {
  databaseUrl: process.env.DATABASE_URL ?? '',
  adminPassword: process.env.ADMIN_PASSWORD ?? '',
  trustedOrigins: readTrustedOrigins(),
  // Falling back to the admin password keeps local setups simple, but a dedicated
  // secret is strongly recommended (and logged about at startup).
  sessionSecret: process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || '',
  port: readPort(),
  // Local only by default: a reverse proxy is expected to sit in front.
  host: process.env.HOST || '127.0.0.1',
  isProduction: process.env.NODE_ENV === 'production',
  // Public site URL used to build links in emails (e.g. https://nellaidhoo.gov.mv).
  appUrl: (process.env.APP_URL ?? '').trim().replace(/\/+$/, ''),
  // Outgoing email (staff password reset). SMTP_HOST enables real delivery;
  // MAIL_OUTBOX_DIR writes messages to files for local/test use.
  smtpHost: (process.env.SMTP_HOST ?? '').trim(),
  smtpPort,
  smtpSecure:
    process.env.SMTP_SECURE === undefined || process.env.SMTP_SECURE === ''
      ? smtpPort === 465
      : ['1', 'true', 'yes', 'on'].includes(process.env.SMTP_SECURE.trim().toLowerCase()),
  smtpUser: process.env.SMTP_USER ?? '',
  smtpPass: process.env.SMTP_PASS ?? '',
  mailFrom: (process.env.MAIL_FROM || process.env.SMTP_FROM || 'Nellaidhoo Council CMS <no-reply@localhost>').trim(),
  mailOutboxDir: (process.env.MAIL_OUTBOX_DIR ?? '').trim(),
  passwordResetTtlMinutes: readPositiveInt(process.env.PASSWORD_RESET_TTL_MINUTES, 30, 5, 240),
};

export function assertServerConfig(): string[] {
  const warnings: string[] = [];

  if (!env.databaseUrl) {
    throw new Error(
      'DATABASE_URL is not set. Copy .env.example to .env and point it at your PostgreSQL database.'
    );
  }
  if (!env.adminPassword) {
    throw new Error(
      'ADMIN_PASSWORD is not set. The CMS at /#/admin cannot be secured without it.'
    );
  }
  // The values shipped in .env.example are public, so never accept them in production.
  if (env.isProduction && [env.adminPassword, env.sessionSecret].some((value) => value.startsWith('change-me'))) {
    throw new Error('Replace the example ADMIN_PASSWORD and SESSION_SECRET before running in production.');
  }
  if (env.isProduction && (process.env.SESSION_SECRET ?? '').length < 32) {
    throw new Error('Set SESSION_SECRET to a random string of at least 32 characters.');
  }
  if (!process.env.SESSION_SECRET) {
    warnings.push(
      'SESSION_SECRET is not set; falling back to ADMIN_PASSWORD. Set a dedicated secret in production.'
    );
  }
  if (env.isProduction && !env.smtpHost && !env.mailOutboxDir) {
    warnings.push('SMTP_HOST is not set; staff password reset emails are disabled.');
  }
  if (env.smtpHost && !process.env.MAIL_FROM && !process.env.SMTP_FROM) {
    warnings.push('MAIL_FROM is not set; password reset emails will use a placeholder sender address.');
  }
  if (env.isProduction && !env.appUrl && env.trustedOrigins.length === 0) {
    warnings.push('APP_URL is not set; password reset links will use the request host. Set APP_URL to the public site URL.');
  }

  return warnings;
}
