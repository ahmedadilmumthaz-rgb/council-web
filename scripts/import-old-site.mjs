// Copies the content of the old nellaidhoo.gov.mv website into this app through its admin API.
//
//   node scripts/import-old-site.mjs --dry-run     only reads the old site
//   node scripts/import-old-site.mjs               imports
//
// SITE_URL (default http://127.0.0.1:3001), IMPORT_USERNAME (default admin) and
// IMPORT_PASSWORD (default ADMIN_PASSWORD) say where to import. The account needs
// to be able to publish for both the Council and the WDC. What has been created is
// recorded under uploads/, so running it again only adds what is missing.
import 'dotenv/config';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const OLD = 'https://nellaidhoo.gov.mv/en';
const SITE = (process.env.SITE_URL ?? `http://127.0.0.1:${process.env.PORT ?? 3001}`).replace(/\/$/, '');
const DRY_RUN = process.argv.includes('--dry-run');
const MB = 1024 * 1024;

const warnings = [];
const counts = {};
const count = (name) => (counts[name] = (counts[name] ?? 0) + 1);

// ---------- Reading the old site ----------

/** Splits the React data stream of a Next.js page into its rows. */
function parseRows(stream) {
  const buffer = Buffer.from(stream, 'utf8');
  const rows = new Map();
  for (let at = 0; at < buffer.length; ) {
    const colon = buffer.indexOf(':', at);
    if (colon < 0) break;
    const id = buffer.toString('utf8', at, colon);
    at = colon + 1;
    if (buffer[at] === 0x54) {
      // Long text: T<byte length in hex>,<text>
      const comma = buffer.indexOf(',', at);
      const length = parseInt(buffer.toString('utf8', at + 1, comma), 16);
      rows.set(id, buffer.toString('utf8', comma + 1, comma + 1 + length));
      at = comma + 1 + length;
    } else {
      const newline = buffer.indexOf('\n', at);
      const end = newline < 0 ? buffer.length : newline;
      const raw = buffer.toString('utf8', at, end);
      if (/^[[{"]/.test(raw)) {
        try {
          rows.set(id, JSON.parse(raw));
        } catch {
          // Not a data row.
        }
      }
      at = end + 1;
    }
  }
  return rows;
}

/** Every list of records on a page, with references and dates resolved. */
async function readPage(path) {
  const res = await fetch(OLD + path, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`${path || '/'} returned ${res.status}`);
  const html = await res.text();
  const stream = [...html.matchAll(/self\.__next_f\.push\(\[1,(".*?")\]\)<\/script>/gs)].map((m) => JSON.parse(m[1])).join('');
  const rows = parseRows(stream);

  const resolve = (value) => {
    if (typeof value === 'string') {
      if (value.startsWith('$D')) return value.slice(2);
      if (value.startsWith('$$')) return value.slice(1);
      const text = /^\$[0-9a-f]+$/.test(value) ? rows.get(value.slice(1)) : undefined;
      return typeof text === 'string' ? text : value;
    }
    if (Array.isArray(value)) return value.map(resolve);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolve(v)]));
    return value;
  };

  const lists = [];
  const collect = (value) => {
    if (Array.isArray(value) && value.length && value.every((v) => v && typeof v.id === 'string')) lists.push(value);
    if (value && typeof value === 'object') Object.values(value).forEach(collect);
  };
  for (const row of rows.values()) collect(row);
  return { find: (key) => resolve(lists.find((list) => key in list[0]) ?? []) };
}

const ENTITIES = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" };

function plain(value) {
  let text = String(value ?? '');
  if (/<\/?[a-z][^>]*>/i.test(text)) {
    text = text
      .replace(/<\/(p|div|li|h[1-6]|tr)>|<br\s*\/?>/gi, '\n')
      .replace(/<li[^>]*>/gi, '- ')
      .replace(/<[^>]+>/g, '')
      .replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (_m, name) => ENTITIES[name]);
  }
  return text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Both languages are required here; the old site sometimes has only one. */
function pair(key, en, dv, max) {
  const [a, b] = [plain(en), plain(dv)];
  const clip = (text) => (max && text.length > max ? `${text.slice(0, max - 1)}…` : text);
  return { [`${key}En`]: clip(a || b || '—'), [`${key}Dv`]: clip(b || a || '—') };
}

/** The calendar date in the Maldives. */
const day = (iso) => (iso ? new Date(new Date(iso).getTime() + 5 * 3_600_000).toISOString().slice(0, 10) : null);

async function readOldSite() {
  const [home, about, council, wdc, staff, structure, sittings, wdcSittings, announcements, gallery] = await Promise.all(
    ['', '/about', '/council', '/wdc', '/admin-staff', '/structure', '/sittings', '/wdc-sittings', '/announcement', '/gallery'].map(readPage),
  );
  return {
    services: home.find('service_category'),
    about: about.find('content_en').sort((a, b) => a.sort_order - b.sort_order),
    people: {
      council: council.find('name_en'),
      wdc: wdc.find('name_en'),
      staff: staff.find('name_en'),
    },
    structure: structure.find('parent_id'),
    sittings: { council: sittings.find('no'), wdc: wdcSittings.find('no') },
    announcements: announcements.find('publish_datetime'),
    galleries: gallery.find('images'),
  };
}

// ---------- Writing to this app ----------

let cookie = '';

async function api(path, method = 'GET', body) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${SITE}/api${path}`, {
    method,
    headers,
    body: body instanceof FormData ? body : body && JSON.stringify(body),
  });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  const raw = await res.text();
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${raw.slice(0, 200)}`);
  return raw ? JSON.parse(raw) : null;
}

const STATE_FILE = `uploads/old-site-import.${new URL(SITE).host.replace(/[^a-z0-9.-]/gi, '_')}.json`;
const state = existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, 'utf8')) : {};
function remember(key, value) {
  state[key] = value;
  mkdirSync('uploads', { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 1));
}

/** Creates a record once and returns its id. */
async function once(key, name, create) {
  if (!state[key]) {
    remember(key, (await create()).id);
    count(name);
  }
  return state[key];
}

/** Downloads an old file and uploads it once. A failure is reported, not fatal. */
async function copyFile(key, file, path, limit) {
  if (state[key]) return state[key];
  try {
    const res = await fetch(file.url, { signal: AbortSignal.timeout(180_000) });
    if (!res.ok) throw new Error(`download returned ${res.status}`);
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength > limit) throw new Error(`${(bytes.byteLength / MB).toFixed(1)} MB is over the ${limit / MB} MB limit`);
    const stored = decodeURIComponent(new URL(file.url).pathname.split('/').pop());
    let name = file.name || stored.split('/').pop();
    if (!/\.[a-z0-9]{2,5}$/i.test(name)) name += /\.[a-z0-9]{2,5}$/i.exec(stored)?.[0] ?? '';
    const form = new FormData();
    form.append('file', new Blob([bytes]), name);
    const result = await api(path, 'POST', form);
    remember(key, result.id);
    count('files');
    return result.id;
  } catch (error) {
    warnings.push(`File "${file.name}" was not copied: ${error.message}`);
    return null;
  }
}

/** The date used where the old site records none. */
function fallbackDate(sittings) {
  return sittings.map((s) => day(s.date)).filter(Boolean).sort()[0] ?? new Date().toISOString().slice(0, 10);
}

async function importPeople(old) {
  const ids = new Map();
  const byName = new Map((await api('/admin/people')).map((p) => [p.nameEn.trim().toLowerCase(), p.id]));
  for (const [body, list] of Object.entries(old.people)) {
    const since = fallbackDate(old.sittings[body] ?? old.sittings.council);
    for (const [index, member] of list.entries()) {
      const name = pair('name', member.name_en, member.name_dv, 160);
      const existing = byName.get(name.nameEn.toLowerCase());
      if (existing && !state[`person:${member.id}`]) remember(`person:${member.id}`, existing);
      const personId = await once(`person:${member.id}`, 'people', () => api('/admin/people', 'POST', { ...name, isActive: true }));
      byName.set(name.nameEn.toLowerCase(), personId);
      ids.set(member.id, personId);
      await once(`appointment:${member.id}`, 'appointments', () =>
        api('/admin/appointments', 'POST', {
          personId,
          body,
          ...pair('position', member.position_en, member.position_dv, 160),
          startDate: since,
          isCurrent: member.status ? member.status === 'current' : true,
          sortOrder: member.sort_order ?? index,
        }),
      );
      if (member.photo && !state[`photo:${member.id}`]) {
        const done = await copyFile(`photo:${member.id}`, { url: member.photo }, `/admin/people/${personId}/photo`, 10 * MB);
        if (!done) delete state[`photo:${member.id}`];
      }
    }
  }
  return ids;
}

async function importStructure(units) {
  const known = new Set(units.map((u) => u.id));
  const pending = [...units];
  while (pending.length) {
    const index = pending.findIndex((u) => !known.has(u.parent_id) || state[`unit:${u.parent_id}`]);
    if (index < 0) {
      warnings.push(`${pending.length} organisation chart entries have circular parents and were skipped.`);
      return;
    }
    const [unit] = pending.splice(index, 1);
    await once(`unit:${unit.id}`, 'chart entries', () =>
      api('/admin/structure', 'POST', {
        ...pair('name', unit.name_en, unit.name_dv, 200),
        roleEn: plain(unit.description_en).slice(0, 200),
        roleDv: plain(unit.description_dv).slice(0, 200),
        parentId: known.has(unit.parent_id) ? state[`unit:${unit.parent_id}`] : null,
        sortOrder: units.indexOf(unit),
      }),
    );
  }
}

async function importSittings(body, list, people) {
  const used = new Map();
  // Oldest first, so a repeated number always gets the same suffix.
  for (const sitting of [...list].sort((a, b) => a.date.localeCompare(b.date))) {
    const number = (body === 'wdc' ? 'WDC ' : '') + String(sitting.no).trim();
    used.set(number, (used.get(number) ?? 0) + 1);
    const reference = used.get(number) > 1 ? `${number} (${used.get(number)})` : number;
    const key = `sitting:${sitting.id}`;
    if (state[`${key}:done`]) continue;

    const input = {
      reference,
      body,
      type: /emergency/i.test(sitting.title_en) ? 'emergency' : /special|extraordinary/i.test(sitting.title_en) ? 'special' : 'regular',
      status: 'completed',
      date: day(sitting.date),
      ...pair('title', sitting.title_en, sitting.title_dv, 300),
    };
    const id = await once(key, `${body} sittings`, () => api('/admin/sittings', 'POST', { ...input, isPublic: false }));
    const current = (await api('/admin/sittings')).find((s) => s.id === id);
    if (!current) {
      warnings.push(`Sitting ${reference} was deleted here after an earlier run, so it was skipped.`);
      continue;
    }

    const agendaEn = sitting.agenda_en ?? [];
    const agendaDv = sitting.agenda_dv ?? [];
    for (let i = current.agendaItems.length; i < Math.max(agendaEn.length, agendaDv.length); i += 1) {
      const [en, dv] = [plain(agendaEn[i]), plain(agendaDv[i])];
      const long = en.length > 300 || dv.length > 300;
      await api('/admin/agenda-items', 'POST', {
        sittingId: id,
        sortOrder: i,
        ...pair('title', en, dv, 300),
        descriptionEn: long ? en.slice(0, 4000) : '',
        descriptionDv: long ? dv.slice(0, 4000) : '',
        isPublic: true,
      });
      count('agenda items');
    }

    const marked = new Set(current.attendance.map((a) => a.personId));
    for (const [field, status] of [['attendees', 'present'], ['absentees', 'absent'], ['on_leave', 'on_leave']]) {
      for (const oldId of sitting[field] ?? []) {
        const personId = people.get(oldId);
        if (!personId) {
          count('attendance entries skipped (member no longer listed)');
          continue;
        }
        if (marked.has(personId)) continue;
        marked.add(personId);
        await api('/admin/attendance', 'POST', { sittingId: id, personId, status });
        count('attendance entries');
      }
    }

    let complete = true;
    for (const file of sitting.attachments ?? []) {
      // The upload returns the sitting, so keep our own marker instead of an id.
      complete = Boolean(await copyFile(`file:${id}:${file.url}`, file, `/admin/sittings/${id}/attachments`, 10 * MB)) && complete;
    }

    await api(`/admin/sittings/${id}`, 'PUT', { ...input, isPublic: true });
    if (complete) remember(`${key}:done`, true);
  }
}

async function importAnnouncements(list) {
  for (const item of list) {
    const published = day(item.publish_datetime);
    const title = pair('title', item.title_en, item.title_dv, 300);
    const id = await once(`announcement:${item.id}`, 'announcements', () =>
      api('/admin/announcements', 'POST', {
        announcementNumber: `${published.slice(0, 4)}/${item.id.slice(0, 6)}`,
        type: /tender|bid|quotation/i.test(item.title_en) ? 'procurement_tender' : 'announcement',
        ...title,
        summaryEn: title.titleEn,
        summaryDv: title.titleDv,
        ...pair('body', item.content_en || title.titleEn, item.content_dv || title.titleDv),
        publishedDate: published,
        deadline: day(item.due_datetime),
      }),
    );
    for (const file of item.attachments ?? []) {
      await copyFile(`file:${id}:${file.url}`, file, `/admin/announcements/${id}/attachments`, 10 * MB);
    }
  }
}

async function importServiceDocuments(services, date) {
  for (const service of services) {
    for (const [index, file] of (service.attachments ?? []).entries()) {
      const title = pair('title', service.title_en, service.title_dv, 300);
      const id = await once(`document:${service.id}:${index}`, 'documents', () =>
        api('/admin/documents', 'POST', {
          ...title,
          reference: `SERVICE-${service.id.slice(0, 6)}-${index + 1}`,
          category: 'council_publication',
          documentDate: date,
          descriptionEn: plain(service.content_en).slice(0, 4000),
          descriptionDv: plain(service.content_dv).slice(0, 4000),
          visibility: 'public',
        }),
      );
      await copyFile(`file:${id}:${file.url}`, file, `/admin/documents/${id}/file`, 10 * MB);
    }
  }
}

async function importGalleries(galleries, date) {
  for (const gallery of galleries) {
    if (state[`gallery:${gallery.id}`]) continue;
    const items = [];
    let complete = true;
    for (const image of gallery.images) {
      const mediaAssetId = await copyFile(`media:${image.url}`, image, '/admin/media', 25 * MB);
      if (mediaAssetId) items.push({ mediaAssetId });
      else complete = false;
    }
    // An incomplete gallery is left for the next run rather than published with gaps.
    if (!complete) continue;
    await once(`gallery:${gallery.id}`, 'galleries', () =>
      api('/admin/galleries', 'POST', { ...pair('title', gallery.title_en, gallery.title_dv, 300), date, isPublished: true, items }),
    );
  }
}

async function importAbout(sections) {
  if (state.about || !sections.length) return;
  const join = (list, language) => list.map((s) => `${plain(s[`title_${language}`])}\n${plain(s[`content_${language}`])}`).join('\n\n');
  const values = {
    'about.p1': { en: join(sections.slice(0, 1), 'en'), dv: join(sections.slice(0, 1), 'dv') },
    'about.p2': { en: join(sections.slice(1), 'en'), dv: join(sections.slice(1), 'dv') },
  };
  if (Object.values(values).some((v) => v.en.length > 4000 || v.dv.length > 4000)) {
    warnings.push('The About text is longer than the About page allows. Add it by hand under Admin → About.');
    return;
  }
  await api('/admin/pages/about', 'PUT', { values });
  remember('about', true);
  count('about page');
}

async function main() {
  console.log(`Reading ${OLD} ...`);
  const old = await readOldSite();
  const found = {
    'about sections': old.about.length,
    'council members': old.people.council.length,
    'WDC members': old.people.wdc.length,
    staff: old.people.staff.length,
    'chart entries': old.structure.length,
    'council sittings': old.sittings.council.length,
    'WDC sittings': old.sittings.wdc.length,
    announcements: old.announcements.length,
    'service documents': old.services.length,
    galleries: old.galleries.length,
    'gallery images': old.galleries.reduce((n, g) => n + g.images.length, 0),
    'attached files': [...old.sittings.council, ...old.sittings.wdc, ...old.announcements, ...old.services].reduce((n, r) => n + (r.attachments?.length ?? 0), 0),
  };
  console.table(found);

  const empty = Object.keys(found).filter((key) => !found[key]);
  if (empty.length) throw new Error(`Nothing was read for: ${empty.join(', ')}. The old site may have changed.`);
  if (DRY_RUN) {
    const longest = Math.max(...old.about.flatMap((s) => [plain(s.content_en).length, plain(s.content_dv).length]));
    console.log(`Longest About section: ${longest} characters. Dry run: nothing was written.`);
    return;
  }

  const password = process.env.IMPORT_PASSWORD ?? process.env.ADMIN_PASSWORD;
  const { user } = await api('/admin/login', 'POST', { username: process.env.IMPORT_USERNAME ?? 'admin', password });
  const missing = ['content.publish', 'council.approve', 'wdc.approve'].filter((p) => !user.permissions.includes(p));
  if (missing.length) throw new Error(`This account cannot import; it is missing: ${missing.join(', ')}`);

  console.log(`Importing into ${SITE} ...`);
  const date = fallbackDate(old.sittings.council);
  const people = await importPeople(old);
  await importStructure(old.structure);
  await importSittings('council', old.sittings.council, people);
  await importSittings('wdc', old.sittings.wdc, people);
  await importAnnouncements(old.announcements);
  await importServiceDocuments(old.services, date);
  await importGalleries(old.galleries, date);
  await importAbout(old.about);

  console.log('Added this run:');
  console.table(counts);
  console.log(`The old site gives no start date for members and no date for the gallery or documents. ${date} (the earliest council sitting) was used; correct it in the admin area.`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => {
    for (const warning of warnings) console.warn(`Warning: ${warning}`);
  });
