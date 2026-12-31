// Fresh-install and access-control checks. Creates a temporary database next to the
// one in DATABASE_URL, installs into it from scratch, and drops it afterwards.
// The database role needs CREATEDB.
import 'dotenv/config';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { after, before, test } from 'node:test';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { unzipSync, strFromU8 } from 'fflate';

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

const mailOutbox = mkdtempSync(path.join(tmpdir(), 'gazette-smoke-mail-'));

const env = {
  ...process.env,
  DATABASE_URL: target.toString(),
  ADMIN_PASSWORD: password,
  SESSION_SECRET: 'smoke-test-session-secret-0123456789',
  NODE_ENV: 'production',
  HOST: '127.0.0.1',
  PORT: String(PORT),
  TRUSTED_ORIGINS: 'https://council.example.gov',
  APP_URL: 'https://council.example.gov',
  MAIL_FROM: 'Smoke Council <no-reply@council.example.gov>',
  MAIL_OUTBOX_DIR: mailOutbox,
  SMTP_HOST: '',
  SMTP_USER: '',
  SMTP_PASS: '',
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
  const call = async (path, method = 'GET', body, extraHeaders = {}) => {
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
  call.cookie = () => cookie;
  return call;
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
  rmSync(mailOutbox, { recursive: true, force: true });
  // The app connects with an unprivileged role, so DROP ... WITH (FORCE) is not
  // allowed. Retry until the killed server's connections have closed.
  for (let attempt = 0; attempt < 15; attempt += 1) {
    try {
      await sql(`DROP DATABASE IF EXISTS ${database}`);
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }
  await sql(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`).catch(() => {});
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

test('staff password reset by email is single-use, expiring and stored hashed', async () => {
  const username = 'smoke-reset';
  const email = 'smoke-reset@example.com';
  const originalPassword = 'smoke-reset-original-123';
  const newPassword = 'smoke-reset-new-password-456';
  const created = await admin('/admin/users', 'POST', { username, password: originalPassword, roleKey: 'VIEWER', email });
  assert.equal(created.status, 201);
  assert.equal((await admin('/admin/users', 'POST', { username: 'bad-email-user', password: originalPassword, roleKey: 'VIEWER', email: 'not-an-email' })).status, 400);

  const oldSession = client();
  assert.equal((await oldSession('/admin/login', 'POST', { username, password: originalPassword })).status, 200);
  assert.equal((await oldSession('/admin/session')).body.authenticated, true);

  assert.equal((await visitor('/admin/forgot-password', 'POST', { email: 'not-an-email' })).status, 400);
  const unknown = await visitor('/admin/forgot-password', 'POST', { email: 'nobody@example.com' });
  assert.equal(unknown.status, 200);
  const requested = await visitor('/admin/forgot-password', 'POST', { email });
  assert.equal(requested.status, 200);
  assert.deepEqual(requested.body, unknown.body);
  assert.equal(requested.body.ok, true);

  const readMessages = () =>
    readdirSync(mailOutbox)
      .map((name) => JSON.parse(readFileSync(path.join(mailOutbox, name), 'utf8')))
      .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  const messages = readMessages();
  assert.equal(messages.length, 1);
  const message = messages[0];
  assert.equal(message.to, email);
  assert.ok(message.subject.includes('Reset your'));
  assert.ok(message.text.includes('https://council.example.gov/reset-password?token='));
  const tokenMatch = /https:\/\/council\.example\.gov\/reset-password\?token=([A-Za-z0-9_-]+)/.exec(message.text);
  assert.ok(tokenMatch, 'reset email contains a token link');
  const token = tokenMatch[1];

  // Only the SHA-256 hash is stored, and the token expires in the future.
  const dbUrl = new URL(target);
  dbUrl.search = '';
  const db = new pg.Client({ connectionString: dbUrl.toString() });
  await db.connect();
  try {
    const rows = await db.query('SELECT token_hash, expires_at, used_at FROM password_reset_tokens WHERE user_id = $1', [created.body.id]);
    assert.equal(rows.rowCount, 1);
    assert.equal(rows.rows[0].token_hash.length, 64);
    assert.notEqual(rows.rows[0].token_hash, token);
    assert.equal(rows.rows[0].used_at, null);
    assert.ok(rows.rows[0].expires_at);

    // Weak passwords and bad tokens are rejected before the token is consumed.
    assert.equal((await visitor('/admin/reset-password', 'POST', { token, password: 'short' })).status, 400);
    assert.equal((await visitor('/admin/reset-password', 'POST', { token: 'not-a-real-token', password: newPassword })).status, 400);

    const reset = await visitor('/admin/reset-password', 'POST', { token, password: newPassword });
    assert.equal(reset.status, 200);
    assert.equal(reset.body.ok, true);

    // A used token cannot be replayed.
    assert.equal((await visitor('/admin/reset-password', 'POST', { token, password: 'another-password-7890' })).status, 400);

    // Existing sessions end because the password hash changed.
    assert.equal((await oldSession('/admin/session')).body.authenticated, false);
    assert.equal((await client()('/admin/login', 'POST', { username, password: originalPassword })).status, 401);
    const newSession = client();
    assert.equal((await newSession('/admin/login', 'POST', { username, password: newPassword })).status, 200);

    // Expired tokens are rejected.
    const requestedAgain = await visitor('/admin/forgot-password', 'POST', { email });
    assert.equal(requestedAgain.status, 200);
    const second = readMessages().filter((entry) => entry.to === email).at(-1);
    const secondToken = /token=([A-Za-z0-9_-]+)/.exec(second.text)[1];
    await db.query("UPDATE password_reset_tokens SET expires_at = TIMESTAMPTZ '2000-01-01 00:00:00+00' WHERE user_id = $1", [created.body.id]);
    assert.equal((await visitor('/admin/reset-password', 'POST', { token: secondToken, password: 'expired-password-1234' })).status, 400);
  } finally {
    await db.end();
  }
});

test('site branding saves colours and a share image for link previews', async () => {
  const b = (await visitor('/settings')).body.branding;
  const payload = {
    siteNameEn: 'Smoke Council', siteNameDv: '', taglineEn: 'News and notices', taglineDv: '',
    officeNameEn: '', officeNameDv: '', addressEn: '', addressDv: '', email: 'info@smoke.example',
    phone: '+960 6500000', hotline: '+960 7900000',
    hoursEn: '', hoursDv: '', footerBlurbEn: '', footerBlurbDv: '',
    primaryColor: '#112233', secondaryColor: '#445566',
  };
  assert.equal((await admin('/admin/branding', 'PUT', { ...payload, siteNameEn: b.siteName.en, taglineEn: b.tagline.en })).status, 200);
  assert.equal((await admin('/admin/branding', 'PUT', { ...payload, primaryColor: 'red' })).status, 400);
  const saved = await admin('/admin/branding', 'PUT', payload);
  assert.deepEqual(saved.body.branding.colorScheme, { primary: '#112233', secondary: '#445566' });
  assert.equal(saved.body.branding.email, 'info@smoke.example');
  assert.equal(saved.body.branding.phone, '+960 6500000');
  assert.equal(saved.body.branding.hotline, '+960 7900000');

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
  assert.equal(pub.email, 'info@smoke.example');
  assert.equal(pub.phone, '+960 6500000');
  assert.equal(pub.hotline, '+960 7900000');
  assert.match(pub.shareImage.url, /^\/api\/logos\/share-[0-9a-f]+\.png$/);

  assert.equal((await fetch(`http://127.0.0.1:${PORT}${pub.shareImage.url}`)).status, 200);
  assert.equal((await admin('/admin/share-image', 'DELETE')).status, 200);
  assert.equal((await visitor('/settings')).body.branding.shareImage, null);
});

test('restoring default brand typography removes the font, file and style override', async () => {
  const fontForm = () => {
    const form = new FormData();
    form.append('font', new Blob([new Uint8Array([0, 1, 0, 0, 0, 1, 2, 3, 4, 5])], { type: 'font/ttf' }), 'SmokeSans.ttf');
    return form;
  };

  const upload = await admin('/admin/fonts/dhivehi', 'POST', fontForm());
  assert.equal(upload.status, 201);
  const fontUrl = upload.body.fonts.dhivehi.url;
  assert.match(fontUrl, /^\/api\/fonts\/dhivehi-[0-9a-f]+\.ttf$/);
  assert.equal(upload.body.dhivehiFont.name, 'SmokeSans');
  assert.equal((await fetch(`http://127.0.0.1:${PORT}${fontUrl}`)).status, 200);

  const style = await admin('/admin/fonts/dhivehi/style', 'PUT', { sizePercent: 115, lineHeight: 1.9 });
  assert.equal(style.status, 200);
  assert.deepEqual(style.body.fontStyles.dhivehi, { sizePercent: 115, lineHeight: 1.9 });

  const restored = await admin('/admin/fonts/dhivehi', 'DELETE');
  assert.equal(restored.status, 200);
  assert.equal(restored.body.fonts.dhivehi, undefined);
  assert.equal(restored.body.dhivehiFont, null);
  assert.equal(restored.body.fontStyles.dhivehi, undefined);

  const pub = (await visitor('/settings')).body;
  assert.equal(pub.fonts.dhivehi, undefined);
  assert.equal(pub.dhivehiFont, null);
  assert.equal(pub.fontStyles.dhivehi, undefined);
  assert.equal((await fetch(`http://127.0.0.1:${PORT}${fontUrl}`)).status, 404);

  // Legacy Dhivehi font endpoint restores the same complete default state.
  const legacyUpload = await admin('/admin/font', 'POST', fontForm());
  assert.equal(legacyUpload.status, 201);
  assert.equal((await admin('/admin/fonts/dhivehi/style', 'PUT', { sizePercent: 130, lineHeight: null })).status, 200);
  const legacyRestored = await admin('/admin/font', 'DELETE');
  assert.equal(legacyRestored.status, 200);
  assert.equal(legacyRestored.body.dhivehiFont, null);
  assert.equal(legacyRestored.body.fontStyles.dhivehi, undefined);
});

test('translation settings are super-admin only and hide the API key', async () => {
  assert.equal((await staff.secretary('/admin/translation')).status, 403);
  const initial = await admin('/admin/translation');
  assert.equal(initial.status, 200);
  assert.equal(initial.body.hasKey, false);
  assert.equal((await admin('/admin/translate', 'POST', { text: 'hello', from: 'dv', to: 'en' })).status, 400);
  assert.equal((await admin('/admin/translate', 'POST', { text: 'hello', from: 'en', to: 'en' })).status, 400);

  const saved = await admin('/admin/translation', 'PUT', {
    provider: 'openai',
    apiKey: 'sk-smoke-test-123456',
    model: 'gpt-4o-mini',
  });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.hasKey, true);
  assert.equal(saved.body.keyHint, '3456');
  assert.ok(!JSON.stringify(saved.body).includes('sk-smoke-test'));

  // Saving other fields without a key keeps the stored key.
  const updated = await admin('/admin/translation', 'PUT', { provider: 'google', model: '' });
  assert.equal(updated.body.hasKey, true);
  assert.equal(updated.body.provider, 'google');
  assert.equal((await staff.secretary('/admin/translation', 'PUT', { provider: 'google', clearKey: true })).status, 403);

  const cleared = await admin('/admin/translation', 'PUT', { provider: 'google', clearKey: true });
  assert.equal(cleared.body.hasKey, false);
});

test('organisation structure: positions, vacancies, assignments and conflicts', async () => {
  const unitPayload = {
    code: 'test-council', nameEn: 'Test Council', nameDv: 'Test Council DV',
    descriptionEn: '', descriptionDv: '', kind: 'office', parentId: null, sortOrder: 0, isActive: true,
  };
  assert.equal((await staff.secretary('/admin/organisation/units', 'POST', unitPayload)).status, 403);
  const unit = await admin('/admin/organisation/units', 'POST', unitPayload);
  assert.equal(unit.status, 201);
  const unitId = unit.body.id;

  const position = (over) => ({
    unitId, code: '', titleEn: 'Position', titleDv: 'Position DV', descriptionEn: '', descriptionDv: '',
    category: 'officer', isLeadership: false, reportsToPositionId: null, sortOrder: 0, isActive: true, ...over,
  });
  const president = await admin('/admin/organisation/positions', 'POST', position({ titleEn: 'President', category: 'leadership', isLeadership: true, sortOrder: 0 }));
  assert.equal(president.status, 201);
  const secretary = await admin('/admin/organisation/positions', 'POST', position({ titleEn: 'Secretary', category: 'management', reportsToPositionId: president.body.id, sortOrder: 1 }));
  assert.equal(secretary.status, 201);
  const assistant = await admin('/admin/organisation/positions', 'POST', position({ titleEn: 'Assistant', reportsToPositionId: secretary.body.id, sortOrder: 2 }));
  assert.equal(assistant.status, 201);

  // Reporting loops are rejected.
  assert.equal((await admin(`/admin/organisation/positions/${president.body.id}`, 'PUT', position({ titleEn: 'President', category: 'leadership', isLeadership: true, reportsToPositionId: assistant.body.id }))).status, 400);
  assert.equal((await admin(`/admin/organisation/positions/${president.body.id}`, 'PUT', position({ titleEn: 'President', category: 'leadership', isLeadership: true, reportsToPositionId: president.body.id }))).status, 400);

  const createPerson = async (name) => {
    const res = await admin('/admin/people', 'POST', {
      nameEn: name, nameDv: name, titleEn: '', titleDv: '', biographyEn: '', biographyDv: '',
      email: 'person@example.com', phone: '9000000', isActive: true,
    });
    assert.equal(res.status, 201);
    return res.body.id;
  };
  const alice = await createPerson('Org Alice');
  const bob = await createPerson('Org Bob');

  const assign = (positionId, body) =>
    admin(`/admin/organisation/positions/${positionId}/assignments`, 'POST', {
      assignmentType: 'permanent', startDate: '2026-01-01', notes: 'internal note', ...body,
    });

  const first = await assign(president.body.id, { personId: alice });
  assert.equal(first.status, 201);
  assert.equal(first.body.currentAssignment.personId, alice);

  // A position can have only one current holder unless the holder is replaced.
  assert.equal((await assign(president.body.id, { personId: bob })).status, 409);
  const replaced = await assign(president.body.id, { personId: bob, replace: true, startDate: '2026-02-01' });
  assert.equal(replaced.status, 201);
  assert.equal(replaced.body.currentAssignment.personId, bob);
  assert.equal(replaced.body.assignments.length, 2);
  const previous = replaced.body.assignments.find((assignment) => assignment.personId === alice);
  assert.equal(previous.isCurrent, false);
  assert.equal(previous.endDate, '2026-02-01');

  // Ending the assignment keeps the history and makes the position vacant.
  const ended = await admin(`/admin/organisation/assignments/${replaced.body.currentAssignment.id}/end`, 'POST', { endDate: '2026-03-01' });
  assert.equal(ended.status, 200);
  assert.equal(ended.body.currentAssignment, null);
  assert.equal(ended.body.assignments.length, 2);

  assert.equal((await admin(`/admin/organisation/assignments/${previous.id}`, 'DELETE')).status, 409);
  assert.equal((await admin(`/admin/organisation/positions/${president.body.id}`, 'DELETE')).status, 409);
  assert.equal((await admin(`/admin/people/${alice}`, 'DELETE')).status, 409);

  const filled = await assign(secretary.body.id, { personId: bob });
  assert.equal(filled.status, 201);
});

test('organisation versions: draft, review, publish, immutability and public snapshot', async () => {
  const working = await admin('/admin/organisation');
  assert.equal(working.status, 200);
  assert.equal(working.body.units.length, 1);
  assert.equal(working.body.positions.length, 3);
  const unitId = working.body.units[0].id;

  const before = (await visitor('/structure')).body;
  assert.equal(before.versionNumber, 0);
  assert.deepEqual(before.positions, []);

  assert.equal((await staff.council('/admin/organisation')).status, 200);
  assert.equal((await staff.council('/admin/organisation/positions', 'POST', { unitId, titleEn: 'X', titleDv: 'X' })).status, 403);

  const draft = await admin('/admin/organisation/versions/draft', 'POST', {
    changeSummary: 'First published structure', titleEn: 'Organisation structure', titleDv: '',
  });
  assert.equal(draft.status, 201);
  assert.equal(draft.body.status, 'draft');
  assert.equal(draft.body.snapshot.positions.length, 3);
  const president = draft.body.snapshot.positions.find((position) => position.titleEn === 'President');
  const secretary = draft.body.snapshot.positions.find((position) => position.titleEn === 'Secretary');
  assert.equal(president.vacant, true);
  assert.equal(president.holder, null);
  assert.equal(secretary.vacant, false);
  assert.equal(secretary.holder.nameEn, 'Org Bob');
  assert.ok(!JSON.stringify(draft.body.snapshot).includes('person@example.com'));
  assert.ok(!JSON.stringify(draft.body.snapshot).includes('internal note'));

  // A draft is never public.
  assert.equal((await visitor('/structure')).body.versionNumber, 0);

  assert.equal((await staff.secretary(`/admin/organisation/versions/${draft.body.id}/submit`, 'POST', {})).status, 403);
  const submitted = await admin(`/admin/organisation/versions/${draft.body.id}/submit`, 'POST', {});
  assert.equal(submitted.status, 200);
  assert.equal(submitted.body.status, 'submitted');
  assert.equal((await staff.council(`/admin/organisation/versions/${draft.body.id}/submit`, 'POST', {})).status, 403);
  assert.equal((await staff.secretary(`/admin/organisation/versions/${draft.body.id}/approve`, 'POST', {})).status, 403);

  const queue = await staff.council('/admin/organisation/review-queue');
  assert.equal(queue.status, 200);
  assert.ok(queue.body.some((version) => version.id === draft.body.id));

  const approved = await staff.council(`/admin/organisation/versions/${draft.body.id}/approve`, 'POST', {});
  assert.equal(approved.status, 200);
  assert.equal(approved.body.status, 'published');
  assert.ok(approved.body.publishedAt);

  const published = (await visitor('/structure')).body;
  assert.equal(published.versionNumber, 1);
  assert.equal(published.positions.length, 3);
  assert.equal(published.stats.filled, 1);
  assert.equal(published.stats.vacant, 2);
  const pubPresident = published.positions.find((position) => position.titleEn === 'President');
  const pubSecretary = published.positions.find((position) => position.titleEn === 'Secretary');
  assert.equal(pubPresident.vacant, true);
  assert.equal(pubPresident.holder, null);
  assert.equal(pubSecretary.holder.nameEn, 'Org Bob');
  assert.equal(pubSecretary.reportsToPositionId, pubPresident.id);
  assert.ok(!JSON.stringify(published).includes('person@example.com'));
  assert.ok(!JSON.stringify(published).includes('internal note'));

  // Published versions are immutable: no delete, no resubmit, no second approval.
  assert.equal((await admin(`/admin/organisation/versions/${draft.body.id}`, 'DELETE')).status, 409);
  assert.equal((await admin(`/admin/organisation/versions/${draft.body.id}/submit`, 'POST', {})).status, 409);
  assert.equal((await staff.council(`/admin/organisation/versions/${draft.body.id}/approve`, 'POST', {})).status, 409);

  // Editing working records does not change the public chart.
  const edited = await admin(`/admin/organisation/positions/${pubPresident.id}`, 'PUT', {
    unitId, code: '', titleEn: 'President (working edit)', titleDv: 'X', descriptionEn: '', descriptionDv: '',
    category: 'leadership', isLeadership: true, reportsToPositionId: null, sortOrder: 0, isActive: true,
  });
  assert.equal(edited.status, 200);
  assert.equal((await visitor('/structure')).body.positions.find((position) => position.id === pubPresident.id).titleEn, 'President');
  const overview = await admin('/admin/organisation/overview');
  assert.equal(overview.body.hasUnpublishedChanges, true);
  assert.equal(overview.body.publishedVersion.versionNumber, 1);

  // Second version: request changes, refresh, resubmit and publish.
  const draft2 = await admin('/admin/organisation/versions/draft', 'POST', { changeSummary: 'Rename President' });
  assert.equal(draft2.body.versionNumber, 2);
  await admin(`/admin/organisation/versions/${draft2.body.id}/submit`, 'POST', {});
  assert.equal((await staff.council(`/admin/organisation/versions/${draft2.body.id}/request-changes`, 'POST', { comment: '' })).status, 400);
  const changes = await staff.council(`/admin/organisation/versions/${draft2.body.id}/request-changes`, 'POST', { comment: 'Please check the title.' });
  assert.equal(changes.status, 200);
  assert.equal(changes.body.status, 'changes_requested');
  assert.equal((await staff.council(`/admin/organisation/versions/${draft2.body.id}/approve`, 'POST', {})).status, 409);

  const refreshed = await admin('/admin/organisation/versions/draft', 'POST', {});
  assert.equal(refreshed.body.id, draft2.body.id);
  const resubmitted = await admin(`/admin/organisation/versions/${draft2.body.id}/submit`, 'POST', {});
  assert.equal(resubmitted.body.status, 'submitted');
  const approved2 = await staff.council(`/admin/organisation/versions/${draft2.body.id}/approve`, 'POST', {});
  assert.equal(approved2.status, 200);
  assert.equal(approved2.body.versionNumber, 2);

  const pub2 = (await visitor('/structure')).body;
  assert.equal(pub2.versionNumber, 2);
  assert.ok(pub2.positions.some((position) => position.titleEn === 'President (working edit)'));

  // The previous published version is archived and its snapshot stays unchanged.
  const versions = (await admin('/admin/organisation/versions')).body;
  const v1 = versions.find((version) => version.versionNumber === 1);
  assert.equal(v1.status, 'archived');
  const v1Detail = (await admin(`/admin/organisation/versions/${v1.id}`)).body;
  assert.equal(v1Detail.snapshot.positions.find((position) => position.titleEn === 'President').titleEn, 'President');

  // Drafts can be discarded; archived versions cannot.
  const draft3 = await admin('/admin/organisation/versions/draft', 'POST', { changeSummary: 'Temporary' });
  assert.equal(draft3.status, 201);
  assert.equal((await admin(`/admin/organisation/versions/${draft3.body.id}`, 'DELETE')).status, 204);
  assert.equal((await admin(`/admin/organisation/versions/${v1.id}`, 'DELETE')).status, 409);
});

test('organisation position groups: approved quantities, post slots, grades and establishment totals', async () => {
  const before = (await admin('/admin/organisation/overview')).body.stats;
  const unit = await admin('/admin/organisation/units', 'POST', {
    code: 'GROUP-TEST', nameEn: 'Group Test Unit', nameDv: 'Group Test Unit DV',
    descriptionEn: '', descriptionDv: '', kind: 'unit', parentId: null, sortOrder: 99, isActive: true,
  });
  assert.equal(unit.status, 201);

  const groupPayload = {
    unitId: unit.body.id, code: 'GRP-TEST', titleEn: 'Finance Officer', titleDv: 'Finance Officer DV',
    descriptionEn: 'Finance posts', descriptionDv: '', category: 'officer', isLeadership: false,
    countsInEstablishment: true, gradeRange: 'MS2/MS1', employmentType: 'permanent', reportsToGroupId: null,
    effectiveFrom: '', effectiveTo: '', sortOrder: 1, isActive: true, approvedQuantity: 2,
  };
  const groupRes = await admin('/admin/organisation/groups', 'POST', groupPayload);
  assert.equal(groupRes.status, 201);
  assert.equal(groupRes.body.approvedQuantity, 2);
  assert.equal(groupRes.body.occupiedQuantity, 0);
  assert.equal(groupRes.body.vacantQuantity, 2);

  const working = await admin('/admin/organisation');
  const slots = working.body.positions.filter((position) => position.groupId === groupRes.body.id);
  assert.equal(slots.length, 2);
  assert.deepEqual(slots.map((slot) => slot.postNumber), [1, 2]);
  assert.deepEqual(slots.map((slot) => slot.code), ['GRP-TEST-01', 'GRP-TEST-02']);
  const slot1 = slots.find((slot) => slot.postNumber === 1);
  const slot2 = slots.find((slot) => slot.postNumber === 2);

  const updatedSlot = await admin(`/admin/organisation/slots/${slot1.id}`, 'PUT', {
    code: 'FIN-01', grade: 'MS2', employmentType: 'permanent', effectiveFrom: '2026-01-01', effectiveTo: '', sortOrder: 1, isActive: true,
  });
  assert.equal(updatedSlot.status, 200);
  assert.equal(updatedSlot.body.grade, 'MS2');
  assert.equal(updatedSlot.body.effectiveFrom, '2026-01-01');
  // Duplicate post references are rejected.
  assert.equal((await admin(`/admin/organisation/slots/${slot2.id}`, 'PUT', {
    code: 'FIN-01', grade: '', employmentType: 'permanent', effectiveFrom: '', effectiveTo: '', sortOrder: 1, isActive: true,
  })).status, 409);

  const createPerson = async (name) => {
    const res = await admin('/admin/people', 'POST', {
      nameEn: name, nameDv: name, titleEn: '', titleDv: '', biographyEn: '', biographyDv: '',
      email: '', phone: '', isActive: true,
    });
    assert.equal(res.status, 201);
    return res.body.id;
  };
  const personA = await createPerson('Group Test Person A');
  const personB = await createPerson('Group Test Person B');
  const assignment1 = await admin(`/admin/organisation/slots/${slot1.id}/assignments`, 'POST', {
    personId: personA, assignmentType: 'permanent', startDate: '2026-01-01', notes: '',
  });
  assert.equal(assignment1.status, 201);
  assert.equal(assignment1.body.currentAssignment.personId, personA);

  // Only the occupied slot is filled; the other approved post stays vacant.
  const afterOne = (await admin('/admin/organisation')).body;
  const groupAfterOne = afterOne.groups.find((group) => group.id === groupRes.body.id);
  assert.equal(groupAfterOne.approvedQuantity, 2);
  assert.equal(groupAfterOne.occupiedQuantity, 1);
  assert.equal(groupAfterOne.vacantQuantity, 1);
  const statsAfterOne = (await admin('/admin/organisation/overview')).body.stats;
  assert.equal(statsAfterOne.approvedPosts, before.approvedPosts + 2);
  assert.equal(statsAfterOne.occupiedPosts, before.occupiedPosts + 1);
  assert.equal(statsAfterOne.vacantPosts, before.vacantPosts + 1);
  const byUnit = statsAfterOne.byUnit.find((row) => row.unitId === unit.body.id);
  assert.equal(byUnit.approved, 2);
  assert.equal(byUnit.occupied, 1);
  assert.equal(byUnit.vacant, 1);

  // Reducing the quantity while an approved post has a current holder is blocked.
  const assignment2 = await admin(`/admin/organisation/slots/${slot2.id}/assignments`, 'POST', {
    personId: personB, assignmentType: 'acting', startDate: '2026-01-01', notes: '',
  });
  assert.equal(assignment2.status, 201);
  assert.equal((await admin(`/admin/organisation/groups/${groupRes.body.id}`, 'PUT', { ...groupPayload, approvedQuantity: 1 })).status, 409);

  // Ending the holder's assignment keeps history; reducing now deactivates the
  // history-bearing slot rather than deleting it, leaving one approved post.
  const end2 = await admin(`/admin/organisation/assignments/${assignment2.body.currentAssignment.id}/end`, 'POST', { endDate: '2026-02-01' });
  assert.equal(end2.status, 200);
  const reduced = await admin(`/admin/organisation/groups/${groupRes.body.id}`, 'PUT', { ...groupPayload, approvedQuantity: 1 });
  assert.equal(reduced.status, 200);
  assert.equal(reduced.body.approvedQuantity, 1);
  assert.equal(reduced.body.occupiedQuantity, 1);
  assert.equal(reduced.body.vacantQuantity, 0);
  const slotsAfterReduce = (await admin('/admin/organisation')).body.positions.filter((position) => position.groupId === groupRes.body.id);
  const inactiveSlot2 = slotsAfterReduce.find((position) => position.id === slot2.id);
  assert.ok(inactiveSlot2);
  assert.equal(inactiveSlot2.isActive, false);
  assert.equal(inactiveSlot2.assignments.length, 1);

  // Individual post slots can be added; leadership roles can be tracked outside
  // the establishment count.
  const added = await admin(`/admin/organisation/groups/${groupRes.body.id}/slots`, 'POST', {
    code: 'FIN-02', grade: 'MS1', employmentType: 'contract', sortOrder: 2, isActive: true,
  });
  assert.equal(added.status, 201);
  assert.equal(added.body.postNumber, 3);
  const leadership = await admin('/admin/organisation/groups', 'POST', {
    ...groupPayload, code: 'GRP-LEAD-TEST', titleEn: 'Test Head', countsInEstablishment: false,
    isLeadership: true, category: 'leadership', employmentType: 'permanent', approvedQuantity: 1,
  });
  assert.equal(leadership.status, 201);
  const statsAfterLeadership = (await admin('/admin/organisation/overview')).body.stats;
  assert.equal(statsAfterLeadership.approvedPosts, before.approvedPosts + 2);
  assert.equal(statsAfterLeadership.leadershipPosts, before.leadershipPosts + 1);
  assert.equal(statsAfterLeadership.byUnit.find((row) => row.unitId === unit.body.id).approved, 2);

  // Group deletion is blocked while assignment history exists and while child groups report to it.
  assert.equal((await admin(`/admin/organisation/groups/${groupRes.body.id}`, 'DELETE')).status, 409);
  const childGroup = await admin('/admin/organisation/groups', 'POST', {
    ...groupPayload, code: 'GRP-CHILD-TEST', titleEn: 'Child Group', reportsToGroupId: groupRes.body.id, approvedQuantity: 1,
  });
  assert.equal(childGroup.status, 201);
  assert.equal((await admin(`/admin/organisation/groups/${groupRes.body.id}`, 'DELETE')).status, 409);

  // Preview reflects groups, slots and calculated stats.
  const preview = await admin('/admin/organisation/preview');
  assert.equal(preview.status, 200);
  assert.ok(preview.body.groups.some((group) => group.id === groupRes.body.id));
  assert.equal(preview.body.stats.approvedPosts, before.approvedPosts + 3);
});

test('terms: separate numbers per body share one common period', async () => {
  const period = (terms, startDate = '2026-05-17', endDate = '2031-05-16') =>
    admin('/admin/terms/period', 'POST', { startDate, endDate, terms });

  assert.equal((await staff.secretary('/admin/terms/period', 'POST', { startDate: '2026-05-17', endDate: '2031-05-16', terms: [{ body: 'council', number: 5, isCurrent: true }] })).status, 403);

  const current = await period([{ body: 'council', number: 5, isCurrent: true }, { body: 'wdc', number: 3, isCurrent: true }]);
  assert.equal(current.status, 201);
  assert.equal(current.body.length, 2);
  const council5 = current.body.find((term) => term.body === 'council');
  const wdc3 = current.body.find((term) => term.body === 'wdc');
  assert.equal(council5.name, 'Council Term 5');
  assert.equal(council5.number, 5);
  assert.equal(wdc3.name, 'WDC Term 3');
  assert.equal(wdc3.number, 3);
  assert.equal(council5.startDate, '2026-05-17');
  assert.equal(wdc3.startDate, '2026-05-17');
  assert.equal(wdc3.endDate, '2031-05-16');
  assert.equal(council5.isCurrent, true);
  assert.equal(wdc3.isCurrent, true);

  // Previous period with the same shared dates and its own numbers.
  const previous = await period([{ body: 'council', number: 4, isCurrent: false }, { body: 'wdc', number: 2, isCurrent: false }], '2021-05-17', '2026-05-16');
  assert.equal(previous.status, 201);
  const council4 = previous.body.find((term) => term.body === 'council');
  const wdc2 = previous.body.find((term) => term.body === 'wdc');

  // Term numbers are unique per body; a conflicting period is atomic.
  assert.equal((await period([{ body: 'council', number: 5, isCurrent: false }])).status, 409);
  assert.equal((await period([{ body: 'wdc', number: 9, isCurrent: false }, { body: 'council', number: 5, isCurrent: false }])).status, 409);
  const afterConflict = (await admin('/admin/terms')).body;
  assert.equal(afterConflict.length, 4);
  assert.ok(!afterConflict.some((term) => term.body === 'wdc' && term.number === 9));

  // Single-term endpoint derives the name from body + number.
  const staffTerm = await admin('/admin/terms', 'POST', { body: 'staff', number: 1, startDate: '2026-05-17', endDate: '2031-05-16', isCurrent: true });
  assert.equal(staffTerm.status, 201);
  assert.equal(staffTerm.body.name, 'Staff Term 1');

  // Marking a term current replaces only that body's previous current term.
  const markCurrent = await admin(`/admin/terms/${council4.id}`, 'PUT', {
    body: 'council', number: 4, name: '', startDate: '2021-05-17', endDate: '2026-05-16', isCurrent: true,
  });
  assert.equal(markCurrent.status, 200);
  let terms = (await admin('/admin/terms')).body;
  assert.equal(terms.find((term) => term.id === council4.id).isCurrent, true);
  assert.equal(terms.find((term) => term.id === council5.id).isCurrent, false);
  assert.equal(terms.find((term) => term.id === wdc3.id).isCurrent, true);

  // Editing one term's period dates updates the other bodies sharing that period.
  const moved = await admin(`/admin/terms/${council5.id}`, 'PUT', {
    body: 'council', number: 5, name: '', startDate: '2026-05-17', endDate: '2031-05-15', isCurrent: true,
  });
  assert.equal(moved.status, 200);
  terms = (await admin('/admin/terms')).body;
  assert.equal(terms.find((term) => term.id === wdc3.id).endDate, '2031-05-15');
  assert.equal(terms.find((term) => term.id === wdc2.id).endDate, '2026-05-16');

  // Date and number validation.
  assert.equal((await period([{ body: 'staff', number: 2, isCurrent: false }], '2026-05-17', '2026-05-01')).status, 400);
  assert.equal((await period([{ body: 'staff', number: 0, isCurrent: false }], '2026-05-17', '2031-05-16')).status, 400);
  assert.equal((await period([{ body: 'staff', number: 2, isCurrent: false }, { body: 'staff', number: 3, isCurrent: false }], '2026-05-17', '2031-05-16')).status, 400);

  // Appointments can only use a term belonging to their own body.
  const personRes = await admin('/admin/people', 'POST', {
    nameEn: 'Term Tester', nameDv: 'Term Tester', titleEn: '', titleDv: '', biographyEn: '', biographyDv: '',
    email: '', phone: '', isActive: true,
  });
  assert.equal(personRes.status, 201);
  const appointment = (body, termId) =>
    admin('/admin/appointments', 'POST', {
      personId: personRes.body.id, body, positionEn: 'Member', positionDv: 'Member', termId,
      startDate: '2026-05-17', endDate: '2031-05-15', isCurrent: true, sortOrder: 0,
    });
  const wrong = await appointment('council', wdc3.id);
  assert.equal(wrong.status, 400);
  assert.ok(wrong.body.error.includes('WDC term'));
  const rightWdc = await appointment('wdc', wdc3.id);
  assert.equal(rightWdc.status, 201);
  assert.equal(rightWdc.body.termName, 'WDC Term 3');
  const rightCouncil = await appointment('council', council5.id);
  assert.equal(rightCouncil.status, 201);
  assert.equal(rightCouncil.body.termName, 'Council Term 5');
});

test('link previews show content type + title in the configured share language', async () => {
  const baseBranding = {
    siteNameEn: 'Nellaidhoo Council', siteNameDv: 'ނެލަދޫ ކައުންސިލް',
    taglineEn: 'Official portal', taglineDv: 'ރަސްމީ ޕޯޓަލް',
    officeNameEn: '', officeNameDv: '', addressEn: '', addressDv: '', email: '',
    hoursEn: '', hoursDv: '', footerBlurbEn: '', footerBlurbDv: '',
    primaryColor: '', secondaryColor: '',
  };
  const setShareLanguage = async (shareLanguage) => {
    const res = await admin('/admin/branding', 'PUT', { ...baseBranding, shareLanguage });
    assert.equal(res.status, 200);
    assert.equal(res.body.branding.shareLanguage, shareLanguage);
  };
  const shareMeta = async (path) => (await visitor(`/share-meta?path=${encodeURIComponent(path)}`)).body;

  // Dhivehi is the default share language.
  await setShareLanguage('dv');
  assert.equal((await admin('/admin/branding', 'PUT', baseBranding)).body.branding.shareLanguage, 'dv');

  const announcementDv = {
    titleEn: 'Screen Stage Sheet for Job Applicants',
    titleDv: 'ސްކްރީން ސްޓޭޖް ޝީޓް',
    summaryEn: 'Shortlist for the interview stage.',
    summaryDv: 'އިންޓަވިއުގެ މަރުޙަލަށް ހޮވިފައިވާ ފަރާތްތައް.',
    bodyEn: 'Full body text that should not appear in the title.',
    bodyDv: 'ފުރިހަމަ ލިޔުން.',
  };
  const annRes = await admin('/admin/announcements', 'POST', {
    announcementNumber: 'SHARE-ANN-1', type: 'general', ...announcementDv,
    publishedDate: '2026-12-29', tagsEn: [], tagsDv: [],
  });
  assert.equal(annRes.status, 201);
  const annId = annRes.body.id;

  const annDvMeta = await shareMeta(`/announcements/${annId}`);
  assert.equal(annDvMeta.locale, 'dv_MV');
  assert.ok(annDvMeta.title.endsWith(` - ${announcementDv.titleDv}`));
  assert.ok(!annDvMeta.title.includes(announcementDv.titleEn));
  assert.equal(annDvMeta.description, announcementDv.summaryDv);
  assert.ok(annDvMeta.url.endsWith(`/announcements/${annId}`));

  const reportDv = {
    titleEn: '6 Month Report', titleDv: '6 މަސް ރިޕޯޓް',
    summaryEn: 'Progress report.', summaryDv: 'ކުރިއެރުމުގެ ރިޕޯޓް.',
  };
  const reportRes = await admin('/admin/reports', 'POST', {
    ...reportDv, type: 'six_monthly', periodStart: '2026-01-01', periodEnd: '2026-06-30',
    isPublished: true, publishedDate: '2026-12-29',
  });
  assert.equal(reportRes.status, 201);
  const reportId = reportRes.body.id;
  const repDvMeta = await shareMeta(`/reports/${reportId}`);
  assert.equal(repDvMeta.locale, 'dv_MV');
  assert.ok(repDvMeta.title.endsWith(` - ${reportDv.titleDv}`));
  assert.equal(repDvMeta.description, reportDv.summaryDv);
  assert.ok(repDvMeta.url.endsWith(`/reports/${reportId}`));

  // Admin switches the sharing language to English.
  await setShareLanguage('en');
  const annEnMeta = await shareMeta(`/announcements/${annId}`);
  assert.equal(annEnMeta.title, 'Announcements - Screen Stage Sheet for Job Applicants');
  assert.equal(annEnMeta.description, 'Shortlist for the interview stage.');
  assert.equal(annEnMeta.locale, 'en_US');
  assert.equal(annEnMeta.siteName, 'Nellaidhoo Council');
  assert.ok(annEnMeta.url.endsWith(`/announcements/${annId}`));

  const repEnMeta = await shareMeta(`/reports/${reportId}`);
  assert.equal(repEnMeta.title, 'Reports - 6 Month Report');
  assert.equal(repEnMeta.description, 'Progress report.');
  assert.ok(repEnMeta.url.endsWith(`/reports/${reportId}`));

  // List pages show the content type label.
  assert.equal((await shareMeta('/announcements')).title, 'Announcements');
  assert.equal((await shareMeta('/reports')).title, 'Reports');

  // Public notices are separated from general announcements and labelled as
  // such in link previews and on their own list page.
  const noticeRes = await admin('/admin/announcements', 'POST', {
    announcementNumber: 'SHARE-NOTICE-1', type: 'notices',
    titleEn: 'Tender for harbour repairs', titleDv: 'ލިޔާގެ ރަށްވެހިން އަށް ޓެންޑަރ',
    summaryEn: 'Applications close soon.', summaryDv: 'މުއްދަތު ގާތްވެއްޖެ.',
    bodyEn: 'Public notice body.', bodyDv: 'ނޯޓިސްގެ ހަށިގަނޑު.',
    publishedDate: '2026-12-29', tagsEn: [], tagsDv: [],
  });
  assert.equal(noticeRes.status, 201);
  const noticeEnMeta = await shareMeta(`/announcements/${noticeRes.body.id}`);
  assert.equal(noticeEnMeta.title, 'Public notices - Tender for harbour repairs');
  assert.equal((await shareMeta('/public-notices')).title, 'Public notices');
  await setShareLanguage('dv');
  const noticeDvMeta = await shareMeta(`/announcements/${noticeRes.body.id}`);
  assert.equal(noticeDvMeta.locale, 'dv_MV');
  assert.ok(noticeDvMeta.title.endsWith(' - ލިޔާގެ ރަށްވެހިން އަށް ޓެންޑަރ'));
  assert.ok(!noticeDvMeta.title.startsWith('Announcements'));
  await setShareLanguage('en');

  // Unpublished reports are never exposed through sharing metadata.
  const draftRes = await admin('/admin/reports', 'POST', {
    titleEn: 'Secret Draft Report', titleDv: 'ސިއްރު ޑްރާފްޓް', type: 'annual',
    periodStart: '2026-01-01', summaryEn: 'Not for the public.', summaryDv: 'އާންމުންނަށް ނުދައްކާ.', isPublished: false, publishedDate: '2026-12-29',
  });
  assert.equal(draftRes.status, 201);
  const draftMeta = await shareMeta(`/reports/${draftRes.body.id}`);
  assert.ok(!JSON.stringify(draftMeta).includes('Secret Draft Report'));
  assert.equal(draftMeta.title, 'Nellaidhoo Council');
});

test('About page structured sections are editable and validated', async () => {
  assert.deepEqual((await visitor('/pages')).body.about, {});
  const values = {
    'about.intro.p1': { en: 'Custom introduction', dv: 'Custom introduction DV' },
    'about.sections.config': {
      en: JSON.stringify({ order: ['purpose', 'intro', 'island'], hidden: ['links'] }),
      dv: '',
    },
    'about.intro.image': { en: '/api/media/test-about.jpg', dv: '' },
    'about.link.1.href': { en: '/services', dv: '' },
    'about.value.1.title': { en: 'Honesty', dv: 'Honesty DV' },
  };
  const saved = await admin('/admin/pages/about', 'PUT', { values });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.about['about.intro.p1'].en, 'Custom introduction');
  assert.equal(saved.body.about['about.sections.config'].en, values['about.sections.config'].en);
  assert.equal(saved.body.about['about.intro.image'].en, '/api/media/test-about.jpg');
  assert.equal(saved.body.about['about.link.1.href'].en, '/services');
  // Obsolete policy-page fields from the old About page are no longer accepted.
  assert.equal((await admin('/admin/pages/about', 'PUT', { values: { 'about.gazette.title': { en: 'x', dv: '' } } })).status, 400);
  assert.equal((await admin('/admin/pages/about', 'DELETE')).status, 200);
  assert.deepEqual((await visitor('/pages')).body.about, {});
});

test('projects have a cover image and milestones have their own images', async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const uploadImage = async (name) => {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(png)], { type: 'image/png' }), name);
    const res = await admin('/admin/media', 'POST', form);
    assert.equal(res.status, 201);
    assert.equal(res.body.kind, 'image');
    return res.body;
  };
  const cover = await uploadImage('project-cover.png');
  const milestonePhoto1 = await uploadImage('milestone-1.png');
  const milestonePhoto2 = await uploadImage('milestone-2.png');

  const projectPayload = {
    reference: 'IMG-PROJECT-1', titleEn: 'Image Project', titleDv: 'Image Project DV', sector: 'education',
    districtEn: 'Nellaidhoo', districtDv: 'Nellaidhoo DV', contractorEn: 'Contractor', contractorDv: 'Contractor DV',
    awardAmount: 1000, awardDate: '2026-01-01', dueDate: '2026-12-31', progress: 10, status: 'on_track',
    descriptionEn: 'Project with images', descriptionDv: 'Project with images DV', coverMediaId: null,
  };
  const project = await admin('/admin/projects', 'POST', projectPayload);
  assert.equal(project.status, 201);
  assert.equal(project.body.coverMediaId, null);
  assert.equal(project.body.coverImageUrl, null);

  assert.equal((await admin(`/admin/projects/${project.body.id}`, 'PUT', { ...projectPayload, coverMediaId: '00000000-0000-4000-8000-000000000000' })).status, 400);
  const withCover = await admin(`/admin/projects/${project.body.id}`, 'PUT', { ...projectPayload, coverMediaId: cover.id });
  assert.equal(withCover.status, 200);
  assert.equal(withCover.body.coverMediaId, cover.id);
  assert.match(withCover.body.coverImageUrl, /^\/api\/media\/med-[0-9a-f]+\.png$/);
  const publicProjects = (await visitor('/projects')).body;
  assert.equal(publicProjects.find((row) => row.id === project.body.id).coverImageUrl, withCover.body.coverImageUrl);

  const milestonePayload = {
    titleEn: 'Design approved', titleDv: 'Design approved DV', status: 'in_progress', dueDate: '2026-03-01', sortOrder: 1,
  };
  const milestone = await admin(`/admin/projects/${project.body.id}/milestones`, 'POST', milestonePayload);
  assert.equal(milestone.status, 201);
  assert.deepEqual(milestone.body.images, []);

  const added = await admin(`/admin/milestones/${milestone.body.id}/images`, 'POST', {
    mediaAssetId: milestonePhoto1.id, captionEn: 'Site progress',
  });
  assert.equal(added.status, 201);
  assert.equal(added.body.images.length, 1);
  assert.equal(added.body.images[0].mediaAssetId, milestonePhoto1.id);
  assert.equal(added.body.images[0].captionEn, 'Site progress');
  assert.match(added.body.images[0].url, /^\/api\/media\/med-[0-9a-f]+\.png$/);

  // The same media asset cannot be attached twice to one milestone.
  assert.equal((await admin(`/admin/milestones/${milestone.body.id}/images`, 'POST', { mediaAssetId: milestonePhoto1.id })).status, 409);

  const addedSecond = await admin(`/admin/milestones/${milestone.body.id}/images`, 'POST', { mediaAssetId: milestonePhoto2.id, altText: 'Second view' });
  assert.equal(addedSecond.status, 201);
  assert.equal(addedSecond.body.images.length, 2);

  const updatedImage = await admin(`/admin/milestone-images/${added.body.images[0].id}`, 'PUT', { captionEn: 'Updated caption' });
  assert.equal(updatedImage.status, 200);
  assert.equal(updatedImage.body.images.find((image) => image.id === added.body.images[0].id).captionEn, 'Updated caption');

  const publicMilestones = (await visitor('/milestones')).body;
  const pubMilestone = publicMilestones.find((row) => row.id === milestone.body.id);
  assert.equal(pubMilestone.images.length, 2);
  assert.equal(pubMilestone.images[0].captionEn, 'Updated caption');

  assert.equal((await admin(`/admin/milestone-images/${added.body.images[0].id}`, 'DELETE')).status, 204);
  const remaining = (await visitor('/milestones')).body.find((row) => row.id === milestone.body.id);
  assert.equal(remaining.images.length, 1);
});

test('committee members can come from other institutions without being Council people', async () => {
  const committee = await admin('/admin/committees', 'POST', {
    nameEn: 'Joint Committee', nameDv: 'Joint Committee DV', descriptionEn: 'Cross-institution committee', descriptionDv: '',
    establishedDate: '2026-01-01', isActive: true, sortOrder: 5,
  });
  assert.equal(committee.status, 201);
  const committeeId = committee.body.id;

  // A membership needs either an existing person or external member details.
  assert.equal((await admin('/admin/committee-members', 'POST', {
    committeeId, role: 'member', startDate: '2026-01-01', endDate: null, sortOrder: 0,
  })).status, 400);

  const person = await admin('/admin/people', 'POST', {
    nameEn: 'Council Rep', nameDv: 'Council Rep DV', titleEn: 'Councillor', titleDv: '', biographyEn: '', biographyDv: '',
    email: '', phone: '', isActive: true,
  });
  assert.equal((await admin('/admin/committee-members', 'POST', {
    committeeId, personId: person.body.id, role: 'chairperson', startDate: '2026-01-01', endDate: null, sortOrder: 0,
  })).status, 201);

  const external = await admin('/admin/committee-members', 'POST', {
    committeeId, personId: null,
    externalNameEn: 'External Official', externalNameDv: 'External Official DV',
    externalTitleEn: 'Director', externalTitleDv: 'Director DV',
    externalOrganisationEn: 'Ministry of Education', externalOrganisationDv: 'Ministry of Education DV',
    role: 'member', startDate: '2026-01-01', endDate: null, sortOrder: 1,
  });
  assert.equal(external.status, 201);

  const adminCommittee = (await admin('/admin/committees')).body.find((row) => row.id === committeeId);
  assert.equal(adminCommittee.members.length, 2);
  const externalMember = adminCommittee.members.find((member) => member.id === external.body.id);
  assert.equal(externalMember.isExternal, true);
  assert.equal(externalMember.personId, null);
  assert.equal(externalMember.personNameEn, 'External Official');
  assert.equal(externalMember.personTitleEn, 'Director');
  assert.equal(externalMember.organisationEn, 'Ministry of Education');

  const publicCommittee = (await visitor('/committees')).body.find((row) => row.id === committeeId);
  assert.equal(publicCommittee.members.length, 2);
  const publicExternal = publicCommittee.members.find((member) => member.id === external.body.id);
  assert.equal(publicExternal.isExternal, true);
  assert.equal(publicExternal.organisationEn, 'Ministry of Education');

  // External members are not added to the Council People directory.
  const people = (await admin('/admin/people')).body;
  assert.ok(people.some((row) => row.id === person.body.id));
  assert.ok(!people.some((row) => row.nameEn === 'External Official'));

  assert.equal((await admin(`/admin/committee-members/${external.body.id}`, 'DELETE')).status, 204);
  assert.equal((await visitor('/committees')).body.find((row) => row.id === committeeId).members.length, 1);
});

test('backup and restore: content, settings and uploads restore without touching accounts', async () => {
  const origin = `http://127.0.0.1:${PORT}`;
  assert.equal((await fetch(`${BASE}/admin/backup`, { headers: { Cookie: staff.secretary.cookie() } })).status, 403);
  assert.equal((await staff.secretary('/admin/backup/restore', 'POST', {})).status, 403);

  // Pre-backup state: a distinctive announcement and an uploaded logo.
  const markerTitle = 'Backup Restore Marker';
  const annRes = await admin('/admin/announcements', 'POST', {
    announcementNumber: 'BACKUP-MARKER', type: 'general',
    titleEn: markerTitle, titleDv: 'ބެކަޕް މާރކަރ',
    summaryEn: 'Exists before the backup.', summaryDv: 'ބެކަޕްގެ ކުރިން އޮތް.',
    bodyEn: 'Body', bodyDv: 'ހަށި', publishedDate: '2026-12-29', tagsEn: [], tagsDv: [],
  });
  assert.equal(annRes.status, 201);
  const markerId = annRes.body.id;

  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const logoForm = new FormData();
  logoForm.append('logo', new Blob([new Uint8Array(png)], { type: 'image/png' }), 'backup-logo.png');
  const logoUpload = await admin('/admin/logo', 'POST', logoForm);
  assert.equal(logoUpload.status, 201);
  const logoUrl = logoUpload.body.branding.logo.url;
  assert.match(logoUrl, /^\/api\/logos\/logo-[0-9a-f]+\.png$/);
  // Uploaded raster logos are optimised for crisp previews (small images are upscaled).
  const uploadedLogoBytes = readFileSync(path.join(process.cwd(), 'uploads', 'logos', path.basename(logoUrl)));
  assert.equal(uploadedLogoBytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const logoWidth = uploadedLogoBytes.readUInt32BE(16);
  const logoHeight = uploadedLogoBytes.readUInt32BE(20);
  assert.ok(logoWidth >= 512 && logoWidth <= 1024);
  assert.ok(logoHeight >= 512 && logoHeight <= 1024);
  const beforeBranding = (await visitor('/settings')).body.branding;

  // Download the backup ZIP as the super admin.
  const backupRes = await fetch(`${BASE}/admin/backup`, { headers: { Cookie: admin.cookie() } });
  assert.equal(backupRes.status, 200);
  assert.equal(backupRes.headers.get('content-type'), 'application/zip');
  const zipBytes = new Uint8Array(await backupRes.arrayBuffer());
  const entries = unzipSync(zipBytes);
  const manifest = JSON.parse(strFromU8(entries['manifest.json']));
  assert.equal(manifest.format, 'gazette-backup');
  assert.equal(manifest.formatVersion, 1);
  assert.ok(manifest.tables.publications >= 1);
  assert.ok(manifest.tables.announcements >= 1);
  assert.ok(manifest.tables.organisation_positions >= 1);
  assert.ok(manifest.tables.terms >= 1);
  assert.equal(manifest.tables.users, undefined);
  assert.equal(manifest.tables.roles, undefined);
  assert.equal(manifest.tables.audit_logs, undefined);
  const data = JSON.parse(strFromU8(entries['data.json']));
  assert.ok(data.tables.announcements.some((row) => row.id === markerId));
  assert.ok(!Object.keys(data.tables).includes('users'));
  assert.ok(Object.keys(entries).some((name) => name.startsWith('uploads/logos/logo-')));

  // Mutate live content/settings/uploads after the backup.
  const mutatedBranding = await admin('/admin/branding', 'PUT', {
    siteNameEn: 'Mutated After Backup', siteNameDv: '', taglineEn: '', taglineDv: '', officeNameEn: '', officeNameDv: '',
    addressEn: '', addressDv: '', email: '', hoursEn: '', hoursDv: '', footerBlurbEn: '', footerBlurbDv: '',
    primaryColor: '', secondaryColor: '', shareLanguage: 'dv',
  });
  assert.equal(mutatedBranding.status, 200);
  const afterBackupAnn = await admin('/admin/announcements', 'POST', {
    announcementNumber: 'BACKUP-AFTER', type: 'general',
    titleEn: 'Created After Backup', titleDv: 'ފަހުން އުފެދުން', summaryEn: 'x', summaryDv: 'x',
    bodyEn: 'x', bodyDv: 'x', publishedDate: '2026-12-29', tagsEn: [], tagsDv: [],
  });
  assert.equal(afterBackupAnn.status, 201);
  assert.equal((await admin('/admin/logo', 'DELETE')).status, 200);
  assert.equal((await fetch(`${origin}${logoUrl}`)).status, 404);
  assert.equal((await visitor('/settings')).body.branding.siteName.en, 'Mutated After Backup');

  // Restore the backup and reload settings.
  const restoreForm = new FormData();
  restoreForm.append('backup', new Blob([zipBytes], { type: 'application/zip' }), 'backup.zip');
  const restored = await admin('/admin/backup/restore', 'POST', restoreForm);
  assert.equal(restored.status, 200);
  assert.equal(restored.body.ok, true);
  assert.equal(restored.body.backupCreatedAt, manifest.createdAt);
  assert.ok(restored.body.rows > 0);
  assert.ok(restored.body.files >= 1);

  const restoredBranding = (await visitor('/settings')).body.branding;
  assert.equal(restoredBranding.siteName.en, beforeBranding.siteName.en);
  assert.equal(restoredBranding.shareLanguage, beforeBranding.shareLanguage);
  assert.equal(restoredBranding.logo.url, logoUrl);
  const announcementsAfter = (await visitor('/announcements')).body;
  assert.ok(announcementsAfter.some((row) => row.id === markerId));
  assert.ok(!announcementsAfter.some((row) => row.titleEn === 'Created After Backup'));
  assert.equal((await fetch(`${origin}${logoUrl}`)).status, 200);

  // Organisation data (including self-referencing reporting lines) also restored.
  const structure = (await visitor('/structure')).body;
  assert.equal(structure.versionNumber, 2);
  assert.ok(structure.positions.length >= 3);

  // Production accounts and sessions are untouched.
  const session = await admin('/admin/session');
  assert.equal(session.status, 200);
  assert.equal(session.body.authenticated, true);

  // Corrupt/foreign files are rejected without changing data.
  const invalidForm = new FormData();
  invalidForm.append('backup', new Blob(['not a backup'], { type: 'application/zip' }), 'backup.zip');
  const invalid = await admin('/admin/backup/restore', 'POST', invalidForm);
  assert.equal(invalid.status, 400);
  assert.equal((await visitor('/settings')).body.branding.siteName.en, beforeBranding.siteName.en);
});

test('home island statistics: seeded cards, CMS CRUD and active ordering', async () => {
  const seeded = (await visitor('/home-stats')).body;
  assert.equal(seeded.length, 6);
  assert.deepEqual(seeded.map((stat) => stat.labelEn), [
    'Total population',
    'Male / female population',
    'Registered / operating businesses',
    'Foreign residents',
    'Households',
    'Island land area',
  ]);
  assert.deepEqual(seeded.map((stat) => stat.icon), ['users', 'user-round', 'store', 'globe', 'home', 'map']);
  assert.deepEqual(seeded.map((stat) => stat.descriptionEn), [
    'Community size',
    'Demographics',
    'Economic activity',
    'Workforce and demographics',
    'Residential profile',
    'Geography and development',
  ]);
  assert.ok(seeded.every((stat) => stat.valueEn === '—' && stat.isActive));

  const payload = {
    labelEn: 'Test Statistic', labelDv: 'ޓެސްޓް', valueEn: '42', valueDv: '42',
    descriptionEn: 'Test reason', descriptionDv: '', icon: 'building', sortOrder: 99, isActive: true,
  };
  assert.equal((await staff.secretary('/admin/island-stats', 'POST', payload)).status, 403);
  assert.equal((await admin('/admin/island-stats', 'POST', { ...payload, valueEn: '', valueDv: '' })).status, 400);
  assert.equal((await admin('/admin/island-stats', 'POST', { ...payload, icon: 'not-an-icon' })).status, 400);

  const created = await admin('/admin/island-stats', 'POST', payload);
  assert.equal(created.status, 201);
  const id = created.body.id;
  let publicStats = (await visitor('/home-stats')).body;
  assert.equal(publicStats.length, 7);
  assert.equal(publicStats[6].id, id);

  // Inactive cards are hidden from the public API; sorting follows sortOrder.
  const hidden = await admin(`/admin/island-stats/${id}`, 'PUT', { ...payload, isActive: false, sortOrder: 0 });
  assert.equal(hidden.status, 200);
  publicStats = (await visitor('/home-stats')).body;
  assert.equal(publicStats.length, 6);
  assert.ok(!publicStats.some((stat) => stat.id === id));

  const shownFirst = await admin(`/admin/island-stats/${id}`, 'PUT', { ...payload, valueEn: '1,234', valueDv: '1234', sortOrder: 0, isActive: true });
  assert.equal(shownFirst.status, 200);
  publicStats = (await visitor('/home-stats')).body;
  assert.equal(publicStats[0].id, id);
  assert.equal(publicStats[0].valueEn, '1,234');

  assert.equal((await admin(`/admin/island-stats/${id}`, 'DELETE')).status, 204);
  assert.equal((await visitor('/home-stats')).body.length, 6);
});

test('CMS dashboard and translation coverage use live data', async () => {
  assert.equal((await visitor('/admin/dashboard')).status, 401);

  const dash = await admin('/admin/dashboard');
  assert.equal(dash.status, 200);
  assert.ok(dash.body.stats.publications >= 1);
  assert.ok(dash.body.stats.announcements >= 1);
  assert.equal(typeof dash.body.stats.pendingReviews, 'number');
  assert.equal(dash.body.canViewAudit, true);
  assert.ok(dash.body.recentActivity.length > 0);
  assert.ok(dash.body.recentActivity[0].createdAt);
  assert.ok(dash.body.coverage.total > 0);
  assert.ok(dash.body.coverage.enPercent >= 0 && dash.body.coverage.enPercent <= 100);
  assert.ok(dash.body.coverage.dvPercent >= 0 && dash.body.coverage.dvPercent <= 100);
  const publications = dash.body.coverage.modules.find((module) => module.key === 'publications');
  assert.ok(publications && publications.total > 0);
  assert.ok(publications.enPercent >= 0 && publications.dvPercent >= 0);

  const staffDash = await staff.secretary('/admin/dashboard');
  assert.equal(staffDash.status, 200);
  assert.equal(staffDash.body.canViewAudit, false);
  assert.deepEqual(staffDash.body.recentActivity, []);

  const coverage = await admin('/admin/dashboard/translation-coverage');
  assert.equal(coverage.status, 200);
  assert.equal(coverage.body.total, dash.body.coverage.total);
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
