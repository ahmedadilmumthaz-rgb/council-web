// Full CMS backup / restore.
//
// A backup is a ZIP archive with:
//   manifest.json  – format version, applied migrations, table counts, checksum
//   data.json      – every content/settings table (rows exactly as stored)
//   uploads/...    – logos, fonts, media and attachments
//
// User accounts, roles, permissions and audit logs are intentionally NOT
// exported or overwritten: restoring on production keeps production logins
// and history. Backup/restore is restricted to Super Administrators.

import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Client } from 'pg';
import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
import { env } from './env';
import { ApiError } from './validation';

export const MAX_BACKUP_BYTES = 250 * 1024 * 1024;

// System, auth and audit tables are kept as they are on the target server.
const EXCLUDED_TABLES = new Set([
  '_prisma_migrations',
  'users',
  'roles',
  'permissions',
  'role_permissions',
  'audit_logs',
  'password_reset_tokens',
]);

const UPLOAD_DIRS = ['fonts', 'logos', 'media', 'attachments'] as const;
type UploadDir = (typeof UPLOAD_DIRS)[number];
const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');

export interface BackupManifest {
  format: 'gazette-backup';
  formatVersion: 1;
  createdAt: string;
  migrations: string[];
  tables: Record<string, number>;
  uploads: number;
  uploadBytes: number;
  dataBytes: number;
  checksum: string;
}

export interface RestoreSummary {
  backupCreatedAt: string;
  tables: number;
  rows: number;
  files: number;
}

function connectionString(): string {
  const url = new URL(env.databaseUrl);
  url.search = '';
  return url.toString();
}

function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}

function sha256(data: Uint8Array): string {
  return createHash('sha256').update(data).digest('hex');
}

async function appliedMigrations(client: Client): Promise<string[]> {
  const result = await client.query<{ migration_name: string }>(
    'SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name'
  );
  return result.rows.map((row) => row.migration_name);
}

async function contentTables(client: Client): Promise<string[]> {
  const result = await client.query<{ table_name: string }>(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name"
  );
  return result.rows.map((row) => row.table_name).filter((name) => !EXCLUDED_TABLES.has(name) && !name.startsWith('_prisma'));
}

async function columnMetadata(client: Client): Promise<Map<string, Map<string, string>>> {
  const result = await client.query<{ table_name: string; column_name: string; data_type: string }>(
    "SELECT table_name, column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' ORDER BY table_name, ordinal_position"
  );
  const map = new Map<string, Map<string, string>>();
  for (const row of result.rows) {
    const columns = map.get(row.table_name) ?? new Map<string, string>();
    columns.set(row.column_name, row.data_type);
    map.set(row.table_name, columns);
  }
  return map;
}

async function foreignKeys(client: Client): Promise<{ child: string; parent: string; columns: string[] }[]> {
  const result = await client.query<{ child: string; parent: string; columns: string[] }>(
    `SELECT c.relname AS child, p.relname AS parent,
            ARRAY(
              SELECT a.attname::text
              FROM unnest(con.conkey) WITH ORDINALITY AS k(attnum, ord)
              JOIN pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = k.attnum
              ORDER BY k.ord
            ) AS columns
     FROM pg_constraint con
     JOIN pg_class c ON c.oid = con.conrelid
     JOIN pg_class p ON p.oid = con.confrelid
     WHERE con.contype = 'f' AND con.connamespace = 'public'::regnamespace`
  );
  return result.rows;
}

async function primaryKeyColumns(client: Client): Promise<Map<string, string[]>> {
  const result = await client.query<{ table: string; columns: string[] }>(
    `SELECT c.relname AS table,
            ARRAY(
              SELECT a.attname::text
              FROM unnest(con.conkey) WITH ORDINALITY AS k(attnum, ord)
              JOIN pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = k.attnum
              ORDER BY k.ord
            ) AS columns
     FROM pg_constraint con
     JOIN pg_class c ON c.oid = con.conrelid
     WHERE con.contype = 'p' AND con.connamespace = 'public'::regnamespace`
  );
  const map = new Map<string, string[]>();
  for (const row of result.rows) map.set(row.table, row.columns);
  return map;
}

async function readUploadFiles(): Promise<Map<string, Uint8Array>> {
  const files = new Map<string, Uint8Array>();
  for (const dir of UPLOAD_DIRS) {
    let entries;
    try {
      entries = await readdir(path.join(UPLOADS_ROOT, dir), { withFileTypes: true });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue;
      throw error;
    }
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const bytes = await readFile(path.join(UPLOADS_ROOT, dir, entry.name));
      files.set(`uploads/${dir}/${entry.name}`, new Uint8Array(bytes));
    }
  }
  return files;
}

/** Builds a complete backup archive of content, settings and uploaded files. */
export async function createBackup(): Promise<{ zip: Buffer; manifest: BackupManifest }> {
  const client = new Client({ connectionString: connectionString() });
  await client.connect();
  const tablesData: Record<string, unknown[]> = {};
  const tableCounts: Record<string, number> = {};
  let migrations: string[] = [];
  let tables: string[] = [];
  try {
    migrations = await appliedMigrations(client);
    tables = await contentTables(client);
    const columns = await columnMetadata(client);

    for (const table of tables) {
      const cols = columns.get(table);
      if (!cols || cols.size === 0) continue;
      // Date columns are selected as text so calendar dates are never shifted
      // by timezone conversion when exported as JSON.
      const selectList = [...cols.entries()]
        .map(([column, dataType]) =>
          dataType === 'date' ? `${quoteIdent(column)}::text AS ${quoteIdent(column)}` : quoteIdent(column)
        )
        .join(', ');
      const result = await client.query(`SELECT ${selectList} FROM ${quoteIdent(table)}`);
      tablesData[table] = result.rows;
      tableCounts[table] = result.rowCount ?? result.rows.length;
    }
  } finally {
    await client.end();
  }

  const uploads = await readUploadFiles();
  let uploadBytes = 0;
  for (const bytes of uploads.values()) uploadBytes += bytes.byteLength;

  const dataBytes = strToU8(
    JSON.stringify({ format: 'gazette-backup-data', formatVersion: 1, tables: tablesData })
  );
  const manifest: BackupManifest = {
    format: 'gazette-backup',
    formatVersion: 1,
    createdAt: new Date().toISOString(),
    migrations,
    tables: tableCounts,
    uploads: uploads.size,
    uploadBytes,
    dataBytes: dataBytes.byteLength,
    checksum: sha256(dataBytes),
  };

  // JSON compresses well; uploaded media is mostly already compressed, so it
  // is stored without recompression for speed.
  const zippable: Record<string, Uint8Array | [Uint8Array, { level: 0 | 6 }]> = {
    'manifest.json': [strToU8(JSON.stringify(manifest, null, 2)), { level: 6 }],
    'data.json': [dataBytes, { level: 6 }],
  };
  for (const [name, bytes] of uploads) zippable[name] = [bytes, { level: 0 }];

  const zip = Buffer.from(zipSync(zippable as Parameters<typeof zipSync>[0]));
  return { zip, manifest };
}

function insertOrder(tables: string[], edges: { child: string; parent: string }[]): string[] {
  const included = new Set(tables);
  const children = new Map<string, Set<string>>();
  const indegree = new Map<string, number>();
  for (const table of tables) {
    children.set(table, new Set());
    indegree.set(table, 0);
  }
  // A table must be inserted after every table it references (parent -> child).
  for (const edge of edges) {
    if (edge.child === edge.parent) continue;
    if (!included.has(edge.child) || !included.has(edge.parent)) continue;
    if (!children.get(edge.parent)?.has(edge.child)) {
      children.get(edge.parent)?.add(edge.child);
      indegree.set(edge.child, (indegree.get(edge.child) ?? 0) + 1);
    }
  }
  const queue = tables.filter((table) => (indegree.get(table) ?? 0) === 0);
  const order: string[] = [];
  while (queue.length > 0) {
    const table = queue.shift() as string;
    order.push(table);
    for (const child of children.get(table) ?? []) {
      const next = (indegree.get(child) ?? 0) - 1;
      indegree.set(child, next);
      if (next === 0) queue.push(child);
    }
  }
  if (order.length !== tables.length) {
    throw new ApiError(500, 'Could not order tables for restore because of a circular foreign-key relationship.');
  }
  return order;
}

function toDbValue(value: unknown, dataType: string, selfFkColumn: boolean): unknown {
  if (selfFkColumn) return null;
  if (value === null || value === undefined) return null;
  if (dataType === 'json' || dataType === 'jsonb') return JSON.stringify(value);
  if (dataType === 'date') return typeof value === 'string' ? value.slice(0, 10) : value;
  return value;
}

/** Clears the restore target tables inside an open transaction and inserts the backup rows. */
async function restoreDatabase(client: Client, backupTables: Record<string, unknown[]>): Promise<{ tables: number; rows: number }> {
  const tables = await contentTables(client);
  const allowed = new Set(tables);

  for (const table of Object.keys(backupTables)) {
    if (!allowed.has(table)) {
      throw new ApiError(400, `The backup contains an unsupported table "${table}".`);
    }
  }
  for (const table of tables) {
    if (!Array.isArray(backupTables[table])) {
      throw new ApiError(400, `The backup is missing data for "${table}".`);
    }
  }

  const columns = await columnMetadata(client);
  const pkColumns = await primaryKeyColumns(client);
  const fks = await foreignKeys(client);
  const order = insertOrder(
    tables,
    fks.map((fk) => ({ child: fk.child, parent: fk.parent }))
  );
  const selfFks = new Map<string, string[][]>();
  for (const fk of fks) {
    if (fk.child !== fk.parent || !allowed.has(fk.child)) continue;
    const list = selfFks.get(fk.child) ?? [];
    list.push(fk.columns);
    selfFks.set(fk.child, list);
  }

  // TRUNCATE ... CASCADE would also clear any excluded table that references a
  // restored table. That must never happen to users/roles/audit logs.
  const referencingExcluded = fks.filter(
    (fk) => EXCLUDED_TABLES.has(fk.child) && allowed.has(fk.parent)
  );
  if (referencingExcluded.length > 0) {
    throw new ApiError(409, 'Restore is not possible because system tables reference content tables.');
  }

  let rowsInserted = 0;
  await client.query('BEGIN');
  try {
    await client.query(`TRUNCATE TABLE ${tables.map(quoteIdent).join(', ')} RESTART IDENTITY CASCADE`);

    for (const table of order) {
      const rows = backupTables[table];
      if (!rows || rows.length === 0) continue;
      const tableColumns = columns.get(table);
      if (!tableColumns) throw new ApiError(500, `Could not inspect table "${table}".`);
      const selfColumns = new Set((selfFks.get(table) ?? []).flat());
      for (const rawRow of rows) {
        if (!rawRow || typeof rawRow !== 'object' || Array.isArray(rawRow)) {
          throw new ApiError(400, `The backup has an invalid row in "${table}".`);
        }
        const row = rawRow as Record<string, unknown>;
        const names = Object.keys(row);
        for (const name of names) {
          if (!tableColumns.has(name)) {
            throw new ApiError(400, `The backup has an unknown column "${table}.${name}".`);
          }
        }
        if (names.length === 0) continue;
        const values = names.map((name) =>
          toDbValue(row[name], tableColumns.get(name) as string, selfColumns.has(name))
        );
        await client.query(
          `INSERT INTO ${quoteIdent(table)} (${names.map(quoteIdent).join(', ')}) VALUES (${names
            .map((_, index) => `$${index + 1}`)
            .join(', ')})`,
          values
        );
        rowsInserted += 1;
      }
    }

    // Self-referencing reporting/hierarchy links are restored after all rows exist.
    for (const [table, columnGroups] of selfFks) {
      const rows = backupTables[table];
      if (!rows || rows.length === 0) continue;
      const pk = (pkColumns.get(table) ?? ['id'])[0];
      for (const group of columnGroups) {
        if (group.length !== 1) {
          throw new ApiError(409, `Unsupported multi-column self reference on "${table}".`);
        }
        const column = group[0];
        for (const rawRow of rows) {
          const row = rawRow as Record<string, unknown>;
          if (row[column] === null || row[column] === undefined) continue;
          await client.query(
            `UPDATE ${quoteIdent(table)} SET ${quoteIdent(column)} = $1 WHERE ${quoteIdent(pk)} = $2`,
            [row[column], row[pk]]
          );
        }
      }
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  }
  return { tables: tables.length, rows: rowsInserted };
}

async function replaceUploads(files: { dir: UploadDir; name: string; bytes: Uint8Array }[]): Promise<void> {
  for (const dir of UPLOAD_DIRS) {
    const abs = path.join(UPLOADS_ROOT, dir);
    await rm(abs, { recursive: true, force: true });
    await mkdir(abs, { recursive: true });
  }
  for (const file of files) {
    await writeFile(path.join(UPLOADS_ROOT, file.dir, file.name), Buffer.from(file.bytes), { flag: 'wx' });
  }
}

/** Validates and restores a backup archive. Throws ApiError with a clear message on failure. */
export async function restoreBackup(zipBuffer: Buffer): Promise<RestoreSummary> {
  if (!zipBuffer || zipBuffer.byteLength === 0) throw new ApiError(400, 'Choose a backup file to restore.');

  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(new Uint8Array(zipBuffer));
  } catch {
    throw new ApiError(400, 'That file is not a valid backup archive (.zip).');
  }

  const manifestBytes = entries['manifest.json'];
  const dataBytes = entries['data.json'];
  if (!manifestBytes || !dataBytes) {
    throw new ApiError(400, 'The backup archive is missing manifest.json or data.json.');
  }

  let manifest: BackupManifest;
  try {
    manifest = JSON.parse(strFromU8(manifestBytes)) as BackupManifest;
  } catch {
    throw new ApiError(400, 'The backup manifest could not be read.');
  }
  if (!manifest || manifest.format !== 'gazette-backup' || manifest.formatVersion !== 1) {
    throw new ApiError(400, 'Unsupported backup format or version.');
  }
  if (!Array.isArray(manifest.migrations)) throw new ApiError(400, 'The backup manifest is incomplete.');
  if (typeof manifest.checksum !== 'string' || sha256(dataBytes) !== manifest.checksum) {
    throw new ApiError(400, 'The backup file is corrupted (checksum mismatch).');
  }

  let data: { format?: string; tables?: Record<string, unknown[]> };
  try {
    data = JSON.parse(strFromU8(dataBytes)) as { format?: string; tables?: Record<string, unknown[]> };
  } catch {
    throw new ApiError(400, 'The backup data could not be read.');
  }
  if (!data || data.format !== 'gazette-backup-data' || !data.tables || typeof data.tables !== 'object') {
    throw new ApiError(400, 'The backup data has an unexpected format.');
  }

  // Only upload files inside the four managed directories are allowed.
  const uploadFiles: { dir: UploadDir; name: string; bytes: Uint8Array }[] = [];
  for (const [name, bytes] of Object.entries(entries)) {
    if (name === 'manifest.json' || name === 'data.json' || name.endsWith('/')) continue;
    const match = /^uploads\/(fonts|logos|media|attachments)\/([^/]+)$/.exec(name);
    if (!match) throw new ApiError(400, `The backup contains an unsupported file path: ${name}`);
    const fileName = match[2];
    if (fileName === '.' || fileName === '..' || fileName.startsWith('.')) {
      throw new ApiError(400, 'The backup contains an invalid file name.');
    }
    uploadFiles.push({ dir: match[1] as UploadDir, name: fileName, bytes });
  }
  if (uploadFiles.length > 20_000) throw new ApiError(400, 'The backup contains too many uploaded files.');

  const client = new Client({ connectionString: connectionString() });
  await client.connect();
  let result: { tables: number; rows: number };
  try {
    const currentMigrations = await appliedMigrations(client);
    const backupMigrations = [...manifest.migrations].sort();
    if (JSON.stringify([...currentMigrations].sort()) !== JSON.stringify(backupMigrations)) {
      throw new ApiError(
        409,
        'This backup was made with a different database version. Deploy the same application version and migrations on this server first.'
      );
    }
    result = await restoreDatabase(client, data.tables);
  } finally {
    await client.end();
  }

  // Database restored. Replace upload files to match the restored rows.
  await replaceUploads(uploadFiles);

  return {
    backupCreatedAt: manifest.createdAt,
    tables: result.tables,
    rows: result.rows,
    files: uploadFiles.length,
  };
}
