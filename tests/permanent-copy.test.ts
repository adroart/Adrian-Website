import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { it, type TestContext } from 'node:test';
import { publishPieceRecord } from '../functions/api/_lib/pieceRecord.js';
import { writeLivingRecord } from '../functions/api/_lib/collectorLivingRecord.js';
import { onRequest as listRecords } from '../functions/api/records/index.js';
import { onRequest as readRecord } from '../functions/api/records/[publicCode].js';
import { LAUNCH_FLAGS } from '../launchFlags';
import { hashRecoveryCode } from '../utils/recoveryCode';
import {
  PERMISSION, assertNothingLost, buildPermanentCopy, type PermanentCopyList,
} from '../scripts/permanent-copy-files';
import { author, code, keeper, livingFixture, now } from './shared/living-record-fixture';

const sha = (text: string) => createHash('sha256').update(text).digest('hex');

function bucket() {
  const objects = new Map<string, Uint8Array>();
  return {
    async get(key: string) {
      const bytes = objects.get(key);
      return bytes ? {
        arrayBuffer: async () => bytes.slice().buffer,
        text: async () => new TextDecoder().decode(bytes),
      } : null;
    },
    async put(key: string, value: Uint8Array | string) {
      objects.set(key, value instanceof Uint8Array ? value.slice() : new TextEncoder().encode(value));
      return {};
    },
  };
}

function open(t: TestContext) {
  const flags = LAUNCH_FLAGS as { livingLegacy: boolean };
  const before = flags.livingLegacy;
  flags.livingLegacy = true;
  t.after(() => { flags.livingLegacy = before; });
}

const call = (env: unknown, method = 'GET') => listRecords({
  request: new Request('https://adrianrasmussen.com/api/records', { method }), env,
} as never) as Promise<Response>;

async function registry(t: TestContext) {
  const { env: base, DB, sqlite, grant } = await livingFixture();
  t.after(() => sqlite.close());
  const env = { ...base, ARTWORK_REGISTRY_BACKUP: bucket() };
  await grant(author);
  const shown = crypto.randomUUID();
  const hidden = crypto.randomUUID();
  await writeLivingRecord(DB, code, author, { action: 'reflect', id: shown, body: 'Morning light finds it first.' }, now);
  await writeLivingRecord(DB, code, author, { action: 'reflect', id: hidden, body: 'Kept to myself.' }, now);
  await writeLivingRecord(DB, code, author, { action: 'offer', id: shown }, now);
  await writeLivingRecord(DB, code, keeper, { action: 'publish', id: shown }, now);
  return { env, sqlite };
}

const publish = (env: unknown) => publishPieceRecord(env as never, {
  publicCode: code, trigger: 'on_demand', generatedAt: now, includeLegacySections: true,
} as never);

it('is closed until registration opens, and reads only', async t => {
  const { env } = await registry(t);
  await publish(env);
  assert.equal((await call(env)).status, 404);
  open(t);
  assert.equal((await call(env)).status, 200);
  assert.equal((await call(env, 'POST')).status, 405);
  assert.equal((await call({})).status, 503);
});

it('copies the real endpoints into a folder that holds shining words and nothing private', async t => {
  open(t);
  const { env } = await registry(t);
  await publish(env);
  const list = await (await call(env)).json() as PermanentCopyList;
  assert.equal(list.pieces.length, 1);
  const served = await readRecord({
    request: new Request(`https://adrianrasmussen.com/api/records/${code}`), env, params: { publicCode: code },
  } as never) as Response;
  const html = await served.text();
  const input = {
    list, records: new Map([[code, html]]), images: new Map([['UL-100', new Uint8Array([1, 2, 3])]]),
  };
  const files = buildPermanentCopy(input);
  assert.deepEqual([...files.keys()].sort(), [
    'README.md', 'images/UL-100.jpg', 'index.html', `records/${code}.html`, 'registry.json',
    'successors-handbook.html',
  ]);
  assert.equal(files.get(`records/${code}.html`), html, 'the record is kept byte for byte');
  assert.match(html, /Morning light finds it first\./);
  assert.match(String(files.get('index.html')), new RegExp(`records/${code}\\.html`));
  assert.ok(String(files.get('README.md')).includes(PERMISSION));
  const everything = [...files.values()].filter(value => typeof value === 'string').join('\n');
  for (const secret of ['Kept to myself.', keeper, author, '@example.test', 'ciphertext\'', 'piece-one', 'artist-admin']) {
    assert.ok(!everything.includes(secret), secret);
  }
  assert.deepEqual([...buildPermanentCopy(input)], [...files], 'the same registry gives the same copy');
});

it('leaves out practice pieces, names voided plates, and reports pieces with no record', async t => {
  open(t);
  const rows = [
    ['AR-AAAAAAAA', 'UL-001', 'active', 'a'], ['AR-BBBBBBBB', 'ZZ-901', 'active', 'b'],
    ['AR-CCCCCCCC', 'UL-002', 'void', 'c'], ['AR-DDDDDDDD', 'UL-003', 'legacy', null],
  ].map(([public_code, piece_id, plate_status, hash]) => ({
    public_code, piece_id, plate_status, edition_number: 0,
    recovery_code_hash: 'f'.repeat(64), record_hash: hash && hash.repeat(64),
  }));
  const env = { DB: { prepare: () => ({ all: async () => ({ results: rows }) }) } };
  const list = await (await call(env)).json() as PermanentCopyList;
  assert.deepEqual(list.pieces.map(piece => piece.publicCode), ['AR-AAAAAAAA']);
  assert.deepEqual(list.voided, ['AR-CCCCCCCC']);
  assert.deepEqual(list.waiting, ['AR-DDDDDDDD']);
});

it('refuses an altered record and refuses to lose a piece', async t => {
  open(t);
  const { env } = await registry(t);
  await publish(env);
  const list = await (await call(env)).json() as PermanentCopyList;
  const html = await (await readRecord({
    request: new Request(`https://adrianrasmussen.com/api/records/${code}`), env, params: { publicCode: code },
  } as never) as Response).text();
  const altered = html.replaceAll('Morning light', 'Evening light');
  assert.throws(() => buildPermanentCopy({ list, records: new Map([[code, altered]]), images: new Map() }), /does not match/);
  assert.throws(() => buildPermanentCopy({ list, records: new Map(), images: new Map() }), /was not fetched/);
  assert.throws(() => buildPermanentCopy({
    list: { ...list, pieces: [{ ...list.pieces[0], artworkId: '../../x' }] },
    records: new Map([[code, html]]), images: new Map(),
  }), /malformed/);
  assertNothingLost([code], list);
  assert.throws(() => assertNothingLost([code, 'AR-ZZZZZZZZ'], list), /AR-ZZZZZZZZ/);
  assertNothingLost(['AR-ZZZZZZZZ'], { ...list, voided: ['AR-ZZZZZZZZ'] });
});

it('recognises a true keeper by the recipe printed in the copy', async () => {
  const typed = 'k7qm-9xtr 2phv-n4wb';
  const recipe = sha(typed.replace(/[\s-]/g, '').toUpperCase());
  assert.equal(recipe, await hashRecoveryCode(typed));
});
