/**
 * The whole copy: everything in the site's database, locked, in a form that
 * needs neither Cloudflare nor this website to read again.
 *
 * It differs from registryRecoveryArchive.ts on purpose. That archive copies a
 * fixed list of registry tables, so a table added later is left out until
 * someone remembers it. This one copies EVERY table the database has, and the
 * only list is of what is left out and why (LEFT_OUT). A new table is kept
 * from the day it exists. tests/whole-copy.test.ts holds that promise.
 *
 * Web Crypto only: the same code runs in the site, in Node, and in the offline
 * page a family member opens (scripts/copies/opener.ts). The key is the one
 * the registry archive already uses, so the custody envelope opens both.
 *
 * A locked file is one line of plain JSON (what it is, which key, the nonce)
 * and then the encrypted bytes. The line is authenticated with the bytes.
 */

/** Tables whose rows are not copied. Their shape still is, so a rebuilt site works. */
export const LEFT_OUT: Readonly<Record<string, string>> = Object.freeze({
  session: 'Who is signed in at this moment. People sign in again.',
  verification: 'Sign-in codes that expire within minutes.',
  rate_limit_hits: 'Counts of recent requests, cleared all the time.',
  artwork_contributor_invite_rate_limits: 'Counts of recent invitations, cleared all the time.',
});

export const LOCKED_KIND = 'adrian-locked-copy';
export const WHOLE_COPY_KIND = 'adrian-whole-copy';

export type CopyKey = { key: string; keyId: string };
export type CopyValue = string | number | null | { b64: string };
export type SchemaEntry = { type: string; name: string; tbl_name: string; sql: string };
export type WholeCopy = {
  kind: typeof WHOLE_COPY_KIND;
  version: 1;
  madeAt: string;
  schema: SchemaEntry[];
  leftOut: { table: string; reason: string }[];
  tables: Record<string, { columns: string[]; rows: CopyValue[][] }>;
};
export type LockedHeader = {
  kind: typeof LOCKED_KIND;
  version: 1;
  what: 'database' | 'file';
  keyId: string;
  nonce: string;
  madeAt: string;
};

type Row = Record<string, unknown>;
type Statement = { all(): Promise<{ results?: Row[] }> };
export type CopyDatabase = {
  prepare(sql: string): Statement;
  batch(statements: Statement[]): Promise<{ results?: Row[] }[]>;
};

/* ── bytes ──────────────────────────────────────────────────────────── */

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

export function fromBase64(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
}

const buffer = (bytes: Uint8Array) => bytes as unknown as BufferSource;
const quoteName = (name: string) => `"${name.replace(/"/g, '""')}"`;

/* ── reading the database ───────────────────────────────────────────── */

// sqlite_sequence is kept (it stops old numbers being given out twice); the
// rest of sqlite_* and Cloudflare's own _cf_* tables belong to the engine.
const SCHEMA_SQL = `SELECT type, name, tbl_name, COALESCE(sql, '') AS sql FROM sqlite_master
  WHERE name NOT LIKE '\\_cf\\_%' ESCAPE '\\'
    AND (name NOT LIKE 'sqlite\\_%' ESCAPE '\\' OR name = 'sqlite_sequence')
  ORDER BY CASE type WHEN 'table' THEN 0 WHEN 'index' THEN 1 WHEN 'view' THEN 2 ELSE 3 END, rowid`;

function copyValue(value: unknown): CopyValue {
  if (value === null) return null;
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value instanceof Uint8Array) return { b64: toBase64(value) };
  if (value instanceof ArrayBuffer) return { b64: toBase64(new Uint8Array(value)) };
  if (Array.isArray(value)) return { b64: toBase64(Uint8Array.from(value as number[])) }; // how D1 returns a blob
  throw new Error('whole_copy_value');
}

/** Every row of every table in one consistent snapshot. */
export async function readWholeCopy(db: CopyDatabase, madeAt = new Date().toISOString()): Promise<WholeCopy> {
  const schemaOf = (result: { results?: Row[] }) => (result.results ?? []) as unknown as SchemaEntry[];
  const schema = schemaOf(await db.prepare(SCHEMA_SQL).all());
  const names = schema.filter((s) => s.type === 'table' && !(s.name in LEFT_OUT)).map((s) => s.name);
  // One batch is one transaction in D1, so no table can move while another is read.
  const results = await db.batch([
    db.prepare(SCHEMA_SQL),
    ...names.map((name) => db.prepare(`SELECT * FROM ${quoteName(name)}`)),
  ]);
  if (results.length !== names.length + 1
    || JSON.stringify(schemaOf(results[0])) !== JSON.stringify(schema)) throw new Error('whole_copy_schema_moved');
  const tables: WholeCopy['tables'] = {};
  names.forEach((name, index) => {
    const rows = results[index + 1].results;
    if (!Array.isArray(rows)) throw new Error(`whole_copy_unread_${name}`);
    const columns = rows.length ? Object.keys(rows[0]) : [];
    tables[name] = { columns, rows: rows.map((row) => columns.map((column) => copyValue(row[column]))) };
  });
  return {
    kind: WHOLE_COPY_KIND,
    version: 1,
    madeAt,
    schema,
    leftOut: schema.filter((s) => s.type === 'table' && s.name in LEFT_OUT)
      .map((s) => ({ table: s.name, reason: LEFT_OUT[s.name] })),
    tables,
  };
}

/* ── locking and opening ────────────────────────────────────────────── */

async function aesKey(key: string, usage: 'encrypt' | 'decrypt') {
  let raw: Uint8Array;
  try { raw = fromBase64(key); } catch { throw new Error('copy_key_invalid'); }
  if (raw.byteLength !== 32) throw new Error('copy_key_invalid');
  return crypto.subtle.importKey('raw', buffer(raw), { name: 'AES-GCM' }, false, [usage]);
}

export async function lock(
  what: LockedHeader['what'], plain: Uint8Array, { key, keyId }: CopyKey, madeAt = new Date().toISOString(),
): Promise<Uint8Array> {
  if (!keyId) throw new Error('copy_key_invalid');
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const header: LockedHeader = { kind: LOCKED_KIND, version: 1, what, keyId, nonce: toBase64(nonce), madeAt };
  const line = encoder.encode(`${JSON.stringify(header)}\n`);
  const sealed = new Uint8Array(await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: buffer(nonce), additionalData: buffer(line) }, await aesKey(key, 'encrypt'), buffer(plain),
  ));
  const out = new Uint8Array(line.length + sealed.length);
  out.set(line);
  out.set(sealed, line.length);
  return out;
}

/** The plain first line of a locked file. Needs no key, and proves nothing by itself. */
export function lockedHeader(bytes: Uint8Array): { header: LockedHeader; bodyAt: number } {
  const end = bytes.subarray(0, 1024).indexOf(10);
  let header: LockedHeader | null = null;
  try { header = end > 0 ? JSON.parse(decoder.decode(bytes.subarray(0, end))) : null; } catch { /* not ours */ }
  if (header?.kind !== LOCKED_KIND || header.version !== 1
    || (header.what !== 'database' && header.what !== 'file')
    || typeof header.keyId !== 'string' || typeof header.nonce !== 'string') throw new Error('not_a_locked_copy');
  return { header, bodyAt: end + 1 };
}

export async function unlock(bytes: Uint8Array, { key, keyId }: CopyKey): Promise<{ header: LockedHeader; plain: Uint8Array }> {
  const { header, bodyAt } = lockedHeader(bytes);
  if (header.keyId !== keyId) throw new Error('copy_other_key');
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: buffer(fromBase64(header.nonce)), additionalData: buffer(bytes.subarray(0, bodyAt)) },
      await aesKey(key, 'decrypt'), buffer(bytes.subarray(bodyAt)),
    );
    return { header, plain: new Uint8Array(plain) };
  } catch {
    throw new Error('copy_cannot_open');
  }
}

export async function lockDatabase(copy: WholeCopy, key: CopyKey): Promise<Uint8Array> {
  return lock('database', encoder.encode(JSON.stringify(copy)), key, copy.madeAt);
}

export async function openDatabase(bytes: Uint8Array, key: CopyKey): Promise<WholeCopy> {
  const { header, plain } = await unlock(bytes, key);
  if (header.what !== 'database') throw new Error('not_a_database_copy');
  const copy = JSON.parse(decoder.decode(plain)) as WholeCopy;
  if (copy?.kind !== WHOLE_COPY_KIND || copy.version !== 1) throw new Error('not_a_database_copy');
  return copy;
}

/** A private file keeps its name and type inside the lock: a file name can say who it belongs to. */
export async function lockFile(file: { key: string; type: string; bytes: Uint8Array }, key: CopyKey): Promise<Uint8Array> {
  const line = encoder.encode(`${JSON.stringify({ key: file.key, type: file.type })}\n`);
  const plain = new Uint8Array(line.length + file.bytes.length);
  plain.set(line);
  plain.set(file.bytes, line.length);
  return lock('file', plain, key);
}

export async function openFile(bytes: Uint8Array, key: CopyKey): Promise<{ key: string; type: string; bytes: Uint8Array }> {
  const { header, plain } = await unlock(bytes, key);
  if (header.what !== 'file') throw new Error('not_a_file_copy');
  const end = plain.indexOf(10);
  return { ...JSON.parse(decoder.decode(plain.subarray(0, end))), bytes: plain.slice(end + 1) };
}

/* ── rebuilding ─────────────────────────────────────────────────────── */

function sqlValue(value: CopyValue): string {
  if (value === null) return 'NULL';
  if (typeof value === 'number') return String(value);
  const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  if (typeof value === 'object') return `X'${hex(fromBase64(value.b64))}'`;
  // A SQL literal stops at a zero character, so such text travels as bytes.
  if (value.includes('\0')) return `CAST(X'${hex(encoder.encode(value))}' AS TEXT)`;
  return `'${value.replace(/'/g, "''")}'`;
}

/**
 * The statements that rebuild the database in a NEW, empty SQLite file.
 * Triggers come last: they guard new entries, and these entries are old.
 */
export function restoreStatements(copy: WholeCopy): string[] {
  const out = ['PRAGMA foreign_keys = OFF', 'PRAGMA defer_foreign_keys = ON', 'PRAGMA ignore_check_constraints = ON'];
  const own = copy.schema.filter((s) => s.sql && s.name !== 'sqlite_sequence');
  const create = (type: string) => own.filter((s) => s.type === type).map((s) => s.sql);
  out.push(...create('table'));
  for (const [name, { columns, rows }] of Object.entries(copy.tables)) {
    if (name === 'sqlite_sequence') continue;
    const into = `INSERT INTO ${quoteName(name)} (${columns.map(quoteName).join(', ')}) VALUES `;
    for (const row of rows) out.push(`${into}(${row.map(sqlValue).join(', ')})`);
  }
  const sequence = copy.tables.sqlite_sequence;
  if (sequence) {
    out.push('DELETE FROM sqlite_sequence');
    for (const row of sequence.rows) {
      const at = (column: string) => sqlValue(row[sequence.columns.indexOf(column)]);
      out.push(`INSERT INTO sqlite_sequence (name, seq) VALUES (${at('name')}, ${at('seq')})`);
    }
  }
  out.push(...create('index'), ...create('view'), ...create('trigger'));
  return out;
}

export const restoreSql = (copy: WholeCopy): string => `${restoreStatements(copy).join(';\n')};\n`;
