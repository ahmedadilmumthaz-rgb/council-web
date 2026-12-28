// Fresh-install and access-control checks. Creates a temporary database next to the
// one in DATABASE_URL, installs into it from scratch, and drops it afterwards.
// The database role needs CREATEDB.
import 'dotenv/config';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { after, before, test } from 'node:test';
import pg from 'pg';

const PORT = 3099;
const BASE = `http://127.0.0.1:${PORT}/api`;
const database = `gazette_smoke_${Date.now()}`;
const password = 'smoke-test-password-123';

assert.ok(process.env.DATABASE_URL, 'DATABASE_URL must be set');
const target = new URL(process.env.DATABASE_URL);
const maintenance = new URL(target);
maintenance.pathname = '/postgres';
maintenance.search = '';
target.pathname = `/${database}`;

const env = {
  ...process.env,
  DATABASE_URL: target.toString(),
  ADMIN_PASSWORD: password,
  SESSION_SECRET: 'smoke-test-session-secret-0123456789',
  NODE_ENV: 'production',
  HOST: '127.0.0.1',
  PORT: String(PORT),
  TRUSTED_ORIGINS: 'https://council.example.gov',
};

let server;
let log = '';

async function sql(statement) {
  const client = new pg.Client({ connectionString: maintenance.toString() });
  await client.connect();
  try {
    await client.query(statement);
  } finally {
    await client.end();
  }
}

const prisma = (...args) => execFileSync(process.execPath, ['node_modules/prisma/build/index.js', ...args], { env, stdio: 'pipe' });

/** A browser-like session that remembers its cookie. */
function client() {
  let cookie = '';
  return async (path, method = 'GET', body, extraHeaders = {}) => {
    const headers = { ...extraHeaders };
    const isForm = body instanceof FormData;
    if (body && !isForm) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const raw = await res.text();
    return { status: res.status, body: raw ? JSON.parse(raw) : null };
  };
}

const visitor = client();
const admin = client();
const staff = {};

before(async () => {
  await sql(`CREATE DATABASE ${database}`);
  prisma('migrate', 'deploy');
  prisma('db', 'seed');

  server = spawn(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'server/index.ts'], { env });
  server.stdout.on('data', (chunk) => { log += chunk; });
  server.stderr.on('data', (chunk) => { log += chunk; });
  for (let attempt = 0; !log.includes('listening'); attempt += 1) {
    assert.ok(attempt < 100 && server.exitCode === null, `Server did not start:\n${log}`);
    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  assert.equal((await admin('/admin/login', 'POST', { username: 'admin', password })).status, 200);
  const roles = { author: 'CONTENT_AUTHOR', secretary: 'COUNCIL_SECRETARIAT', council: 'COUNCIL_APPROVER', wdc: 'WDC_APPROVER' };
  for (const [name, roleKey] of Object.entries(roles)) {
    const username = `smoke-${name}`;
    assert.equal((await admin('/admin/users', 'POST', { username, password, roleKey })).status, 201);
    staff[name] = client();
    assert.equal((await staff[name]('/admin/login', 'POST', { username, password })).status, 200);
  }
});

after(async () => {
  if (server && server.exitCode === null) {
    const closed = new Promise((resolve) => server.once('exit', resolve));
    server.kill();
    await closed;
  }
  await sql(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
});

test('public endpoints respond on a fresh install', async () => {
  const paths = ['health', 'settings', 'heroes', 'pages', 'publications', 'announcements', 'projects', 'milestones', 'people', 'terms', 'committees', 'sittings', 'resolutions', 'news', 'documents', 'reports', 'events', 'services', 'galleries', 'structure'];
  for (const path of paths) assert.equal((await visitor(`/${path}`)).status, 200, path);
});

test('the admin API needs a session', async () => {
  for (const path of ['users', 'sittings', 'news', 'workflow/queue', 'audit']) {
    assert.equal((await visitor(`/admin/${path}`)).status, 401, path);
  }
});

test('an author cannot publish without review', async () => {
  const input = { titleEn: 'Smoke', titleDv: 'x', category: 'general', publishedDate: '2026-01-01', isPublished: true };
  const created = await staff.author('/admin/news', 'POST', input);
  assert.equal(created.body.isPublished, false);
  const { id } = created.body;
  assert.equal((await visitor(`/news/${id}`)).status, 404);
  assert.equal((await staff.author(`/admin/workflow/news/${id}/approve`, 'POST', {})).status, 403);
  assert.equal((await staff.author(`/admin/workflow/news/${id}/submit`, 'POST', {})).status, 200);
  assert.equal((await staff.author(`/admin/news/${id}`, 'PUT', input)).status, 409);
  assert.equal((await admin(`/admin/workflow/news/${id}/approve`, 'POST', {})).status, 200);
  assert.equal((await visitor(`/news/${id}`)).status, 200);
  assert.equal((await staff.author(`/admin/news/${id}`, 'DELETE')).status, 403);
});

test('drafts and internal files stay private, and a new password ends old sessions', async () => {
  const publication = { docNumber: 'SMOKE-DRAFT', category: 'law', status: 'draft', publishedDate: '2026-01-01' };
  for (const key of ['titleEn', 'titleDv', 'summaryEn', 'summaryDv', 'bodyEn', 'bodyDv']) publication[key] = 'x';
  const { id } = (await admin('/admin/publications', 'POST', publication)).body;
  assert.ok(!(await visitor('/publications')).body.some((entry) => entry.id === id));
  assert.equal((await visitor('/attachments/ATT-0123456789abcdef0123.pdf')).status, 404);

  const service = { nameEn: 'x', nameDv: 'x', onlineUrl: 'javascript:alert(1)' };
  assert.equal((await admin('/admin/services', 'POST', service)).status, 400);

  const users = (await admin('/admin/users')).body;
  const self = users.find((user) => user.username === 'admin');
  assert.equal((await admin(`/admin/users/${self.id}`, 'PUT', { username: 'admin', roleKey: 'VIEWER' })).status, 400);
  const author = users.find((user) => user.username === 'smoke-author');
  const update = { username: 'smoke-author', roleKey: 'CONTENT_AUTHOR', password: 'another-password-456' };
  assert.equal((await admin(`/admin/users/${author.id}`, 'PUT', update)).status, 200);
  assert.equal((await staff.author('/admin/news')).status, 401);
});

test('admin writes from another origin need TRUSTED_ORIGINS', async () => {
  const link = { platform: 'facebook', url: 'https://facebook.com/nellaidhoo', isEnabled: false, sortOrder: 5 };
  assert.equal((await admin('/admin/social-links', 'POST', link, { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await admin('/admin/social-links', 'POST', link, { Origin: 'https://council.example.gov' })).status, 201);
});

test('site branding saves colours and a share image for link previews', async () => {
  const b = (await visitor('/settings')).body.branding;
  const payload = {
    siteNameEn: 'Smoke Council', siteNameDv: '', taglineEn: 'News and notices', taglineDv: '',
    officeNameEn: '', officeNameDv: '', addressEn: '', addressDv: '', email: '',
    hoursEn: '', hoursDv: '', footerBlurbEn: '', footerBlurbDv: '',
    primaryColor: '#112233', secondaryColor: '#445566',
  };
  assert.equal((await admin('/admin/branding', 'PUT', { ...payload, siteNameEn: b.siteName.en, taglineEn: b.tagline.en })).status, 200);
  assert.equal((await admin('/admin/branding', 'PUT', { ...payload, primaryColor: 'red' })).status, 400);
  const saved = await admin('/admin/branding', 'PUT', payload);
  assert.deepEqual(saved.body.branding.colorScheme, { primary: '#112233', secondary: '#445566' });

  const form = new FormData();
  form.append('image', new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3])], { type: 'image/png' }), 'share.png');
  const uploaded = await admin('/admin/share-image', 'POST', form);
  assert.equal(uploaded.status, 201);
  assert.match(uploaded.body.branding.shareImage.url, /^\/api\/logos\/share-[0-9a-f]+\.png$/);

  const svg = new FormData();
  svg.append('image', new Blob(['<svg xmlns="http://www.w3.org/2000/svg"></svg>'], { type: 'image/svg+xml' }), 'share.svg');
  assert.equal((await admin('/admin/share-image', 'POST', svg)).status, 400);

  const pub = (await visitor('/settings')).body.branding;
  assert.deepEqual(pub.colorScheme, { primary: '#112233', secondary: '#445566' });
  assert.equal(pub.siteName.en, 'Smoke Council');
  assert.match(pub.shareImage.url, /^\/api\/logos\/share-[0-9a-f]+\.png$/);

  assert.equal((await fetch(`http://127.0.0.1:${PORT}${pub.shareImage.url}`)).status, 200);
  assert.equal((await admin('/admin/share-image', 'DELETE')).status, 200);
  assert.equal((await visitor('/settings')).body.branding.shareImage, null);
});

test('each body is approved by its own approver, and staff notes stay private', async () => {
  const sitting = { reference: 'SMOKE-1', body: 'council', type: 'regular', status: 'completed', date: '2026-01-01', titleEn: 'Smoke', titleDv: 'x' };
  const { id } = (await staff.secretary('/admin/sittings', 'POST', sitting)).body;
  const item = { sittingId: id, titleEn: 'Open', titleDv: 'x', notes: 'staff only', isPublic: true };
  assert.equal((await staff.secretary('/admin/agenda-items', 'POST', item)).status, 201);
  assert.equal((await staff.secretary('/admin/agenda-items', 'POST', { ...item, titleEn: 'Private', isPublic: false })).status, 201);
  assert.equal((await staff.secretary(`/admin/workflow/sittings/${id}/submit`, 'POST', {})).status, 200);
  assert.equal((await staff.wdc(`/admin/workflow/sittings/${id}/approve`, 'POST', {})).status, 403);
  assert.equal((await staff.council(`/admin/workflow/sittings/${id}/approve`, 'POST', {})).status, 200);

  const published = (await visitor(`/sittings/${id}`)).body;
  assert.deepEqual(published.agendaItems.map((entry) => entry.titleEn), ['Open']);
  assert.equal(published.agendaItems[0].notes, '');
  assert.equal((await staff.secretary('/admin/agenda-items', 'POST', item)).status, 403);
});
