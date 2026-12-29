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
