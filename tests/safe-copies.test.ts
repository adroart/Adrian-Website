import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { datesToKeep, openPath, settleGone } from '../scripts/copies/keep.mjs';
import { drivePlace, folderPlace, safePath, SHAREABLE } from '../scripts/copies/places.mjs';
import { codePages, openerPage, openLedgerPage, readStoredZip, startPage, wordsInRecords, wordsPage } from '../scripts/copies/plain-folder.mjs';
import { safeCopy, siteSource, warningEmail } from '../scripts/copies/run.mjs';
import { lock } from '../utils/wholeCopy';
import { computeLedgerLines, serializeLedgerJsonl } from '../utils/registryLedger';
import { buildStoredZip } from '../functions/api/_lib/recordArchive.js';
import { canonicalRecordJson, renderPieceRecordHtml } from '../functions/api/_lib/pieceRecord.js';
import { daysSilent, readReceipt, saveReceipt, warnIfCopiesStopped } from '../functions/api/_lib/safeCopies.js';
import { onRequest } from '../functions/api/copies/[[path]].js';

const KEY = { key: Buffer.alloc(32, 7).toString('base64'), keyId: 'k1' };
const quiet = () => {};

const engraved = (code: string, destination: string) => ({
  kind: 'engraved-code' as const, code, destination, createdAt: '2026-12-23T00:00:00.000Z', updatedAt: '2026-12-23T00:00:00.000Z',
});
async function ledgerText(...codes: [string, string][]) {
  const lines = await computeLedgerLines(codes.map(([c, d]) => engraved(c, d)) as never);
  return serializeLedgerJsonl({
    kind: 'header', schemaVersion: 3, exportedAt: '2026-12-23T00:00:00.000Z', recordCount: lines.length, headHash: lines.at(-1)?.hash ?? null, note: 'x',
  }, lines);
}

type Files = Record<string, { etag: string; type: string; body: string }>;
function fakeSource(over: Record<string, unknown> = {}, files: Record<string, Files> = {}) {
  const asked: string[] = [];
  return {
    asked,
    database: async () => ({ bytes: Buffer.from(await lock('database', Buffer.from('{}'), KEY)), contents: 'c1' }),
    openLedger: async () => '2026-12-23 | AR-ABCDEFGH | Written into the ledger | First Light, UL-001\n',
    ledger: () => ledgerText(['ABCD', '/works/UL-1'], ['EFGH', '/wall/AR-ABCDEFGH']),
    records: async () => Buffer.from(buildStoredZip([{ name: 'records/index.html', bytes: Buffer.from('all') }])),
    files: async (b: string) => Object.entries(files[b] ?? {}).map(([key, f]) => ({ key, etag: f.etag, type: f.type, size: f.body.length })),
    file: async (b: string, key: string) => { asked.push(`${b}/${key}`); return Buffer.from(files[b][key].body); },
    open: async () => null,
    words: async () => [],
    mandalaWords: async () => [],
    ...over,
  };
}
/** A piece's own record page, made by the code that makes the real ones. */
async function recordPage(words: string[], over: { artworkId?: string; publicCode?: string; title?: string; reflections?: string[]; place?: string } = {}) {
  const record = {
    schema: 'x', schemaVersion: 2, generatedAt: '2026-12-24T00:00:00.000Z', trigger: 'on_demand',
    piece: {
      publicCode: over.publicCode ?? 'AR-ABCDEFGH', artworkId: over.artworkId ?? 'UL-001', title: over.title ?? 'First Light', artist: 'Adrian Rasmussen',
      series: null, edition: { kind: 'unique' }, editionLabel: 'Unique work', year: null, dimensions: null, materials: [], category: null, description: null,
    },
    catalog: null, certificate: null, light: { lit: false }, lineage: { included: false }, media: { primaryImage: null },
    shines: { included: true, entries: words.map((w) => ({ words: w, scope: 'private', shoneAt: '2026-12-10T00:00:00.000Z', added: [{ words: 'And more.', addedAt: '2026-12-20T00:00:00.000Z' }] })) },
    livingHistory: {
      included: true,
      reflections: (over.reflections ?? []).map((w) => ({ words: w, createdAt: '2026-12-01T00:00:00.000Z', publishedAt: '2026-12-02T00:00:00.000Z' })),
      milestones: over.place ? [{ year: 2026, grain: 'city', place: over.place, country: 'ID' }] : [],
    },
  };
  return renderPieceRecordHtml(record, { canonicalJson: canonicalRecordJson(record), recordHash: 'a'.repeat(64) });
}
const inTemp = async (work: (dir: string) => Promise<void>) => {
  const dir = mkdtempSync(join(tmpdir(), 'copies-'));
  try { await work(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
};
function fakeDist(dir: string) {
  const dist = join(dir, 'dist');
  mkdirSync(join(dist, '_worker.js'), { recursive: true });
  writeFileSync(join(dist, 'index.html'), '<!doctype html>home');
  writeFileSync(join(dist, 'app.js'), 'play("https://audio.adrianrasmussen.com/one.mp3")');
  writeFileSync(join(dist, '_worker.js/index.js'), 'server');
  writeFileSync(join(dist, '_headers'), 'x');
  writeFileSync(join(dist, '_redirects'), '/media/* https://a.workers.dev/media/:splat 302\n/* /index.html 200\n');
  return dist;
}

describe('one copy', () => {
  it('fills the folder, and the next time moves only what changed', async () => inTemp(async (dir) => {
    const dist = fakeDist(dir);
    const files = {
      private: { 'doors/ana-photo.jpg': { etag: 'p1', type: 'image/jpeg', body: 'locked by the site' } },
      media: { 'image/adrian/earth': { etag: 'm1', type: 'image/png', body: 'png' }, 'video/hero.mp4': { etag: 'v1', type: 'video/mp4', body: 'film' } },
      music: { 'one.mp3': { etag: 's1', type: 'audio/mpeg', body: 'song' } },
    };
    const source = fakeSource({}, files);
    const night = (day: string) => safeCopy({ source, places: [folderPlace({ dir: join(dir, 'copy') })], dist, now: new Date(`${day}T18:00:00Z`), log: quiet } as never);
    const first = await night('2026-12-23');
    assert.deepEqual(first.problems, []);
    const at = (path: string) => join(dir, 'copy', path);
    for (const path of ['START-HERE.html', 'open-the-private-records.html', 'the-works/index.html', 'the-writings/index.html', 'records/index.html',
      'registry-ledger.jsonl', 'private/database/2026-12-23.locked', 'media/image/adrian/earth.png', 'media/video/hero.mp4', 'music/one.mp3',
      'site/index.html', 'site/404.html', 'site/media/image/adrian/earth', 'site/media/video/hero.mp4', 'site/audio/one.mp3',
      'site/Q/ABCD/index.html', 'site/qr/64/index.html']) assert.ok(existsSync(at(path)), path);
    // Cloudflare's parts stay behind, and nothing in the site still points at it.
    for (const path of ['site/_worker.js', 'site/_routes.json']) assert.ok(!existsSync(at(path)), path);
    assert.doesNotMatch(readFileSync(at('site/_redirects'), 'utf8'), /workers\.dev/);
    assert.equal(readFileSync(at('site/app.js'), 'utf8'), 'play("/audio/one.mp3")');
    assert.match(readFileSync(at('site/Q/ABCD/index.html'), 'utf8'), /url=\/works\/UL-1"/);
    // The name of a private file is private too.
    assert.doesNotMatch(readFileSync(at('state.json'), 'utf8') + readFileSync(at('file-names.json'), 'utf8'), /ana-photo/);
    assert.equal(source.asked.length, 4, 'each file is fetched once, even when it is used twice');

    files.media['image/adrian/earth'].etag = 'm2';
    source.asked.length = 0;
    assert.equal((await night('2026-12-24')).ok, true);
    assert.deepEqual(source.asked, ['media/image/adrian/earth']);
    // The database had nothing new in it, so it is not saved again. The next day it has.
    assert.deepEqual(readdirSync(at('private/database')), ['2026-12-23.locked']);
    source.database = async () => ({ bytes: Buffer.from(await lock('database', Buffer.from('{"a":1}'), KEY)), contents: 'c2' });
    await night('2026-12-25');
    assert.deepEqual(readdirSync(at('private/database')).sort(), ['2026-12-23.locked', '2026-12-25.locked']);
  }));

  it('keeps the older one when a part fails, still copies the rest, and says so', async () => inTemp(async (dir) => {
    const dist = fakeDist(dir);
    const places = () => [folderPlace({ dir: join(dir, 'copy') })];
    await safeCopy({ source: fakeSource(), places: places(), dist, log: quiet } as never);
    const before = readFileSync(join(dir, 'copy/registry-ledger.jsonl'), 'utf8');
    const said: string[] = [];
    const report = await safeCopy({
      source: fakeSource({ ledger: () => ledgerText(['ABCD', '/works/UL-1']), database: async () => { throw new Error('site_not_reached'); } }),
      places: places(), dist, log: (line: string) => said.push(line),
    } as never);
    assert.equal(report.ok, false);
    assert.deepEqual(report.problems.map((p: { why: string }) => p.why), ['site_not_reached', 'ledger_got_shorter', 'no_ledger']);
    assert.equal(readFileSync(join(dir, 'copy/registry-ledger.jsonl'), 'utf8'), before);
    assert.ok(existsSync(join(dir, 'copy/site/index.html')) && existsSync(join(dir, 'copy/site/Q/EFGH/index.html')));
    const mail = warningEmail(report.problems, 'https://x');
    assert.match(mail.text, /The database: the website could not be reached\./);
    assert.doesNotMatch(mail.text + mail.subject, /—|undefined/);
  }));

  it('writes nothing at all when nothing changed, not even a commit', async () => inTemp(async (dir) => {
    const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
    const home = join(dir, 'home.git');
    git('init', '-q', '--bare', '-b', 'main', home);
    const dist = fakeDist(dir);
    let asked = 0;
    const source = fakeSource({ open: async () => JSON.stringify({ generatedAt: `moment ${asked += 1}`, said: 'the same' }) });
    const look = (day: string) => {
      // Each time from a fresh clone, as the job does.
      const work = join(dir, day);
      git('clone', '-q', home, work);
      return safeCopy({ source, places: [folderPlace({ dir: work, git: {} } as never)], dist, now: new Date(`${day}T18:00:00Z`), log: quiet } as never);
    };
    assert.equal((await look('2026-12-23')).ok, true);
    const first = git('-C', home, 'rev-parse', 'main');
    assert.equal((await look('2026-12-24')).ok, true);
    assert.equal(git('-C', home, 'rev-parse', 'main'), first);
    source.openLedger = async () => '2026-12-23 | AR-ABCDEFGH | Written into the ledger | First Light, UL-001\n2026-12-25 | AR-ABCDEFGH | Passed to a new keeper\n';
    assert.equal((await look('2026-12-25')).ok, true);
    assert.notEqual(git('-C', home, 'rev-parse', 'main'), first);
    assert.match(git('-C', home, 'show', 'main:ledger.txt'), /Passed to a new keeper/);
  }));

  it('one place that breaks does not stop the other', async () => inTemp(async (dir) => {
    const good = folderPlace({ dir: join(dir, 'good'), name: 'good' });
    const bad = { ...folderPlace({ dir: join(dir, 'bad'), name: 'bad' }), put: async () => { throw new Error('drive_is_full'); } };
    const report = await safeCopy({ source: fakeSource(), places: [bad, good], dist: fakeDist(dir), log: quiet } as never);
    assert.deepEqual(report.places.map((p: { name: string; ok: boolean }) => [p.name, p.ok]), [['bad', false], ['good', true]]);
    assert.deepEqual(report.problems, [{ what: 'bad', why: 'drive_is_full' }]);
    assert.ok(existsSync(join(dir, 'good/START-HERE.html')));
  }));

  it('puts nothing locked or private in the part that may be shared one day', async () => inTemp(async (dir) => {
    const files = {
      private: { 'doors/ana-photo.jpg': { etag: 'p1', type: 'image/jpeg', body: 'locked by the site' } },
      media: { 'image/adrian/earth': { etag: 'm1', type: 'image/png', body: 'png' } },
    };
    const root = join(dir, 'shared');
    const shared = folderPlace({ dir: root, name: 'shared', only: SHAREABLE });
    const report = await safeCopy({ source: fakeSource({ open: async (path: string) => (path.startsWith('/api/records/') ? '<!doctype html>Ana was here' : '{"said":"Ana was here"}') }, files), places: [folderPlace({ dir: join(dir, 'whole') }), shared], dist: fakeDist(dir), log: quiet } as never);
    assert.deepEqual(report.problems, []);
    assert.deepEqual(readdirSync(root).sort(), ['START-HERE.html', 'ledger.txt', 'site', 'state.json', 'successors-handbook.html', 'the-ledger.html', 'the-words.html', 'the-works', 'the-writings']);
    for (const name of readdirSync(root, { recursive: true }) as string[]) {
      const full = join(root, name);
      if (!statSync(full).isFile()) continue;
      assert.doesNotMatch(readFileSync(full, 'latin1'), /adrian-locked-copy|locked by the site|private\/(database|files)\//, name);
    }
    assert.ok(existsSync(join(dir, 'whole/private/database')), 'the whole copy still has it');
    // Names and towns can be taken back on the site, but never from a copy.
    assert.deepEqual(readdirSync(join(root, 'site/api')).sort(), ['book', 'originals', 'poems']);
    assert.ok(existsSync(join(dir, 'whole/site/api/atlas/dreams/index.html')));
    // Asked directly, it still refuses, and anything nobody listed stays out.
    for (const path of ['private/database/2026-12-23.locked', 'custody-envelope.json', 'something-new.json', 'registry-ledger.jsonl']) {
      await assert.rejects(shared.put(path, Buffer.from('x'), {}), { message: 'not_for_this_place' });
    }
  }));

  it('keeps shared words for good beside the ledger, once people are told before they share', async () => inTemp(async (dir) => {
    const dist = fakeDist(dir);
    const records = async () => Buffer.from(buildStoredZip([
      { name: 'records/index.html', bytes: Buffer.from('all') },
      { name: 'records/AR-ABCDEFGH.html', bytes: Buffer.from(await recordPage(['It kept us company.'])) },
    ]));
    const look = (root: string, over: Record<string, unknown>, told: string) => safeCopy({
      source: fakeSource({ records, ...over }), places: [folderPlace({ dir: join(dir, root), only: SHAREABLE })], dist, log: quiet, told, since: '2026-12-01T00:00:00Z',
    } as never);
    // Today the line is empty, and then there is no such page.
    assert.equal((await look('untold', {}, '')).ok, true);
    assert.ok(!existsSync(join(dir, 'untold/the-words.html')));

    assert.deepEqual((await look('told', {}, 'This stays for good.')).problems, []);
    const words = readFileSync(join(dir, 'told/the-words.html'), 'utf8');
    assert.match(words, /It kept us company\./);
    assert.doesNotMatch(readFileSync(join(dir, 'told/ledger.txt'), 'utf8'), /kept us company/);
    assert.ok(!existsSync(join(dir, 'told/records')));

    // Records that can't be read leave the page that was there, and say so.
    const broken = async () => Buffer.from(buildStoredZip([{ name: 'records/AR-ABCDEFGH.html', bytes: Buffer.from('<!doctype html>') }]));
    const report = await look('told', { records: broken }, 'This stays for good.');
    assert.deepEqual(report.problems, [{ what: 'the words people shared', why: 'record_not_readable' }]);
    assert.equal(readFileSync(join(dir, 'told/the-words.html'), 'utf8'), words);

    // The same when Mandala Codes can't be reached: a page without its words would look like they were gone.
    const away = await look('told', { mandalaWords: async () => { throw new Error('site_not_reached'); } }, 'This stays for good.');
    assert.deepEqual(away.problems, [{ what: 'the words people shared', why: 'site_not_reached' }]);
    assert.equal(readFileSync(join(dir, 'told/the-words.html'), 'utf8'), words);
  }));

  it('never prints a name into the public log', async () => {
    const source = siteSource({
      base: 'https://x.invalid', key: 'k', wait: async () => {},
      fetchImpl: (async () => new Response('Ana Example, ana@example.com', { status: 500 })) as never,
    });
    await assert.rejects(source.database(), { message: 'site_said_500' });
  });
});

describe('what stays and what goes', () => {
  it('keeps thirty days, then one a month for a year, and always the newest', () => {
    const days = Array.from({ length: 500 }, (_, i) => new Date(Date.UTC(2026, 11, 23) - i * 86400000).toISOString().slice(0, 10));
    const kept = [...datesToKeep(days, '2026-12-23')].sort();
    assert.ok(kept.length >= 41 && kept.length <= 43, String(kept.length));
    assert.equal(kept.at(-1), '2026-12-23');
    assert.ok(kept[0] >= '2025-12-22');
    assert.deepEqual([...datesToKeep(['2020-01-01', '2020-01-02'], '2026-12-23')], ['2020-01-02']);
    assert.ok(datesToKeep(['2026-11-02', '2026-11-20'], '2026-12-23').has('2026-11-20'));
  });

  it('lets an erased file go after thirty days, but not when many vanish at once', () => {
    const files: Record<string, { tag: string; gone?: string }> = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`private/files/${i}`, { tag: 'a' }]));
    const all = new Set(Object.keys(files));
    const without = new Set([...all].slice(1));
    assert.deepEqual(settleGone(files, 'private/files/', without, '2026-12-01'), { alarm: false, remove: [] });
    assert.deepEqual(settleGone(files, 'private/files/', without, '2026-12-30').remove, []);
    assert.deepEqual(settleGone(files, 'private/files/', without, '2026-12-31').remove, ['private/files/0']);
    settleGone(files, 'private/files/', all, '2027-01-01');
    assert.equal(files['private/files/0'].gone, undefined);
    assert.equal(settleGone(files, 'private/files/', new Set(), '2027-01-01').alarm, true);
  });

  it('gives pictures an ending a computer knows, and never leaves the folder', () => {
    assert.equal(openPath('media', { key: 'image/a/b', type: 'image/jpeg' }), 'media/image/a/b.jpg');
    assert.equal(openPath('media', { key: 'image/b.png', type: 'image/png' }), 'media/image/b.png');
    assert.ok(safePath(openPath('media', { key: '../../x: y', type: '' })));
    for (const bad of ['../x', '/x', 'a/../b', 'a//b', 'a\\b', '', 'c:/x']) assert.ok(!safePath(bad), bad);
  });
});

describe('the words people shared', () => {
  it('shows each piece with its words, what was added, and nothing else about anyone', async () => {
    const page = wordsPage(wordsInRecords([
      await recordPage(['Later, <b>quietly</b>.\nTwo lines.'], { reflections: ['Our first winter.'], place: 'Ubud' }),
      await recordPage(['practice words'], { artworkId: 'ZZ-901', publicCode: 'AR-ZZZZZZZZ' }),
      await recordPage([], { publicCode: 'AR-BBBBBBBB', title: 'Silent' }),
    ]));
    assert.match(page, /First Light/);
    assert.match(page, /Later, &lt;b&gt;quietly&lt;\/b&gt;\.<br>Two lines\./);
    assert.match(page, /Added 2026-12-20/);
    assert.ok(page.indexOf('Our first winter.') < page.indexOf('Later,'), 'oldest first');
    assert.doesNotMatch(page, /Ubud|practice words|Silent|—/);
  });

  it('gathers the fire, the walls and the garden under their piece, and only what was shared once people were told', () => {
    const page = wordsPage([
      { code: 'AR-ABCDEFGH', work: 'UL-001', title: 'First Light', on: '2027-02-01T00:00:00Z', words: 'A dream.' },
      { id: 'p1', parent: null, code: 'AR-ABCDEFGH', work: 'UL-001', on: '2027-02-02T00:00:00Z', words: 'By the fire.', added: [] },
      { id: 'p2', parent: 'p1', code: 'AR-ABCDEFGH', work: 'UL-001', on: '2027-02-03T00:00:00Z', words: 'An answer to it.', added: [] },
      { id: 'a1', parent: null, code: 'AR-ABCDEFGH', work: 'UL-001', on: '2027-02-04T00:00:00Z', question: 'What did it hear?', words: 'Laughter.', added: [] },
      { id: 'p0', parent: null, code: null, work: 'UL-002', on: '2026-12-20T00:00:00Z', words: 'Before anyone was told.', added: [{ words: 'told by now', addedAt: '2027-03-01T00:00:00Z' }] },
      { code: null, work: 'UL-002', on: '2027-02-05T00:00:00Z', words: 'From Mandala Codes.' },
      { id: 'z', parent: null, code: 'AR-ZZZZZZZZ', work: 'ZZ-901', on: '2027-02-05T00:00:00Z', words: 'practice', added: [] },
    ], { since: '2027-01-15T00:00:00Z', titleOf: (id: string) => ({ 'UL-002': 'The Receptive' })[id] });
    assert.equal(page.match(/<section/g)?.length, 2);
    assert.match(page, /By the fire\.<\/p><p class="quiet">2027-02-02<\/p><blockquote><p>An answer to it\./);
    assert.match(page, /What did it hear\?<\/p><p>Laughter\./);
    assert.match(page, /The Receptive[\s\S]*From Mandala Codes\./);
    assert.doesNotMatch(page, /Before anyone|told by now|practice/);
  });

  it('reads the Mandala Codes wall to its end, and only from the day its visitors are told', async () => {
    const word = (id: string, on: string) => ({ id, pieceId: 'UL-1', text: `words ${id}`, createdAt: on, name: 'Ana', instagram: 'ana.draws' });
    let since: string | null | undefined = '2027-01-15T00:00:00.000Z';
    const asked: string[] = [];
    const source = siteSource({
      base: 'https://x.invalid', key: 'k', wait: async () => {},
      fetchImpl: (async (url: URL) => {
        asked.push(String(url));
        const first = !new URL(url).searchParams.get('after');
        return Response.json({ ok: true, lastingSince: since, ...(first
          ? { intentions: [word('3', '2027-02-02T00:00:00Z')], next: 'two' }
          : { intentions: [word('2', '2027-02-01T00:00:00Z'), word('1', '2026-12-30T00:00:00Z')], next: 'three' }) });
      }) as never,
    });
    const found = await source.mandalaWords();
    assert.deepEqual(found.map((w: { words: string }) => w.words), ['words 3', 'words 2']);
    assert.doesNotMatch(JSON.stringify(found), /Ana|ana\.draws/);
    assert.equal(asked.length, 2);
    since = null;
    assert.deepEqual(await source.mandalaWords(), []);
    since = undefined;
    await assert.rejects(source.mandalaWords(), { message: 'mandala_wall_not_understood' });
  });
});

describe('the plain folder', () => {
  it('leads every engraved, printed and numbered code to its page', () => {
    const plate = { kind: 'plate', publicCode: 'AR-ABCDEFGH', pieceId: 'UL-7' };
    const pages = codePages({ lines: [{ record: engraved('ABCD', '/wall/AR-ABCDEFGH') }, { record: engraved('WXYZ', 'https://evil.example/') }, { record: plate }] } as never, ['MAN-001']);
    assert.equal(pages.get('Q/ABCD'), '/wall/AR-ABCDEFGH');
    assert.equal(pages.has('Q/WXYZ'), false);
    assert.equal(pages.get('qr/AR-ABCDEFGH'), '/works/UL-7?instance=AR-ABCDEFGH&ref=qr');
    assert.equal(pages.get('qr/12'), 'https://mandalacodes.com/oracle/universal-language/12?ref=qr');
    assert.equal(pages.get('qr/MAN-001'), '/works/MAN-001?ref=qr');
  });

  it('has a guide that fits what is in the folder, and an opener that never calls out', async () => {
    const guide = startPage('2026-12-23');
    for (const link of ['ledger.txt', 'the-ledger.html', 'the-works/index.html', 'the-writings/index.html', 'records/index.html', 'open-the-private-records.html', 'successors-handbook.html']) {
      assert.ok(guide.includes(`<a href="${link}">`), link);
    }
    assert.doesNotMatch(guide, /—/);
    for (const [html, scripts] of [[await openerPage(), 1], [await openLedgerPage(''), 2]] as const) {
      assert.doesNotMatch(html, /fetch\(|XMLHttpRequest|https?:\/\//);
      assert.equal(html.match(/<\/script/g)?.length, scripts);
      assert.doesNotMatch(html, /—/);
    }
  });

  it('reads the records zip and refuses one cut short', () => {
    const zip = Buffer.from(buildStoredZip([{ name: 'records/a.html', bytes: Buffer.from('one') }, { name: 'records/b.html', bytes: Buffer.from('two') }]));
    assert.deepEqual(readStoredZip(zip).map((f) => [f.name, f.bytes.toString()]), [['records/a.html', 'one'], ['records/b.html', 'two']]);
    assert.throws(() => readStoredZip(zip.subarray(0, 50)), /zip_cut_short/);
  });
});

/** Just enough of Google Drive: folders, files, search, both ways of uploading, the trash. */
function fakeDrive() {
  const items = new Map<string, { id: string; name: string; mimeType: string; parents: string[]; body: Buffer }>();
  let next = 1;
  let busy = 1;
  const add = (meta: { name: string; mimeType?: string; parents?: string[] }, body = Buffer.alloc(0)) => {
    const id = `id${next++}`;
    items.set(id, { id, name: meta.name, mimeType: meta.mimeType ?? '', parents: meta.parents ?? ['root'], body });
    return Response.json({ id });
  };
  const fetchImpl = async (address: string, options: { method?: string; body?: unknown; headers?: Record<string, string> } = {}) => {
    const url = new URL(address);
    const method = options.method ?? 'GET';
    if (url.host === 'oauth2.googleapis.com') return Response.json({ access_token: 't' });
    assert.equal(options.headers?.Authorization, 'Bearer t');
    if (busy-- > 0) return new Response('{}', { status: 503 });
    const id = url.pathname.split('/files/')[1];
    const body = Buffer.from((options.body ?? '') as never);
    if (url.pathname.startsWith('/upload/')) {
      if (url.searchParams.get('uploadType') === 'resumable') {
        return new Response('{}', { headers: { Location: `https://www.googleapis.com/send?${new URLSearchParams({ id: id ?? '', meta: body.toString() })}` } });
      }
      if (id) { items.get(id)!.body = body; return Response.json({ id }); }
      const text = body.toString('latin1');
      const start = text.indexOf('\r\n\r\n', text.indexOf('Content-Type', text.indexOf('Content-Type') + 5)) + 4;
      return add(JSON.parse(text.slice(text.indexOf('{'), text.indexOf('}\r\n') + 1)), body.subarray(start, text.lastIndexOf('\r\n--')));
    }
    if (url.pathname === '/send') {
      const known = url.searchParams.get('id');
      if (known) { items.get(known)!.body = body; return Response.json({ id: known }); }
      return add(JSON.parse(url.searchParams.get('meta')!), body);
    }
    if (method === 'POST') return add(JSON.parse(body.toString()));
    if (method === 'PATCH') { items.delete(id); return Response.json({}); }
    if (id) return new Response(new Uint8Array(items.get(id)!.body));
    return Response.json({ files: [...items.values()].map(({ body: _body, ...i }) => i) });
  };
  return { items, open: () => drivePlace({ env: { GOOGLE_CLIENT_ID: 'a', GOOGLE_CLIENT_SECRET: 'b', GOOGLE_DRIVE_REFRESH_TOKEN: 'c' }, fetchImpl: fetchImpl as never, wait: async () => {} }) };
}

describe('Google Drive as a place', () => {
  it('makes its own folder once, replaces files in place, remembers, and lets go', async () => {
    const drive = fakeDrive();
    const first = await drive.open();
    const big = Buffer.alloc(5e6 + 1, 1);
    await Promise.all([
      first.put('private/files/a.locked', Buffer.from('a1'), { tag: '1', size: 2 }),
      first.put('private/files/b.locked', Buffer.from('b1'), { tag: '1', size: 2 }),
      first.put('media/big.png', big, { tag: '1', size: big.length }),
    ]);
    await first.finish();
    assert.deepEqual([...drive.items.values()].map((i) => i.name).sort(),
      ['Adrian Rasmussen, safe copy', 'a.locked', 'b.locked', 'big.png', 'files', 'media', 'private', 'state.json']);

    const second = await drive.open();
    assert.equal(second.files['media/big.png'].tag, '1');
    await second.put('private/files/a.locked', Buffer.from('a2'), { tag: '2', size: 2 });
    await second.remove('private/files/b.locked');
    await second.finish();
    assert.equal(drive.items.size, 7);
    const third = await drive.open();
    assert.equal(String(await third.read('private/files/a.locked')), 'a2');
    assert.equal((await third.read('media/big.png'))!.length, big.length);
    assert.deepEqual(Object.keys(third.files).sort(), ['media/big.png', 'private/files/a.locked']);
  });
});

function fakeBucket(start: Record<string, string> = {}) {
  const held = new Map(Object.entries(start));
  return {
    held,
    get: async (key: string) => (held.has(key) ? { body: held.get(key), text: async () => held.get(key), arrayBuffer: async () => new TextEncoder().encode(held.get(key)).buffer, httpMetadata: {} } : null),
    put: async (key: string, value: string) => { held.set(key, value); },
    list: async () => ({ truncated: false, objects: [...held].map(([key, v]) => ({ key, etag: 'e', size: v.length, httpMetadata: {} })) }),
  };
}

describe('the door the job comes through', () => {
  const secret = 's'.repeat(40);
  const ask = (path: string, env: object, key = secret, method = 'GET') => onRequest({
    request: new Request(`https://x.test/api/copies/${path}`, { method, headers: { 'X-Copies-Key': key }, ...(method === 'POST' ? { body: '{}' } : {}) }),
    env, params: { path: path.split('?')[0].split('/') },
  } as never);

  it('does not exist until it is switched on, and then needs its key', async () => {
    assert.equal((await ask('database', {})).status, 404);
    assert.equal((await ask('database', { COPIES_SERVICE_KEY: 'short' }, 'short')).status, 404);
    assert.equal((await ask('database', { COPIES_SERVICE_KEY: secret }, 'wrong')).status, 401);
    assert.equal((await ask('nothing', { COPIES_SERVICE_KEY: secret })).status, 404);
  });

  it('gives public files as they are, private ones only locked, and nothing when it cannot lock', async () => {
    const env = {
      COPIES_SERVICE_KEY: secret, MEDIA_BUCKET: fakeBucket({ 'image/a': 'picture' }),
      ARTWORK_REGISTRY_BACKUP: fakeBucket({ 'ledger/state.json': '{}', 'doors/a.jpg': 'a private photograph', 'safe-copies/last.json': '{}' }),
    };
    const lockable = { ...env, REGISTRY_RECOVERY_EXPORT_KEY: KEY.key, REGISTRY_RECOVERY_EXPORT_KEY_ID: KEY.keyId };
    assert.equal(await (await ask('file?bucket=media&key=image/a', env)).text(), 'picture');
    const refused = await ask('file?bucket=private&key=doors/a.jpg', env);
    assert.equal(refused.status, 503);
    assert.doesNotMatch(await refused.text(), /photograph/);
    const locked = await (await ask('file?bucket=private&key=doors/a.jpg', lockable)).text();
    assert.match(locked, /^\{"kind":"adrian-locked-copy"/);
    assert.doesNotMatch(locked, /photograph|doors/);
    assert.deepEqual(((await (await ask('files?bucket=private', env)).json()) as { files: { key: string }[] }).files.map((f) => f.key), ['doors/a.jpg']);
    assert.equal((await ask('files?bucket=elsewhere', env)).status, 400);
    assert.equal((await ask('files?bucket=music', env)).status, 503);
  });
});

describe('noticing that copies have stopped', () => {
  it('writes once when no good copy has left for three days, and stays quiet otherwise', async () => {
    const bucket = fakeBucket();
    const env = { ARTWORK_REGISTRY_BACKUP: bucket, RESEND_API_KEY: 're_x' };
    const mail: { subject: string; text: string }[] = [];
    const fetchImpl = (async (_url: string, options: { body: string }) => { mail.push(JSON.parse(options.body)); return new Response('{}'); }) as never;
    const day = (n: number) => new Date(Date.UTC(2026, 11, 20 + n));
    const look = (n: number) => warnIfCopiesStopped(env, { now: day(n), fetchImpl, force: true });
    assert.equal(await look(9), false, 'never switched on');
    await saveReceipt(env, { ok: true, places: [{ name: 'Google Drive', ok: true, files: 9, waiting: 0, secret: 'x' }] }, day(0));
    assert.doesNotMatch(bucket.held.get('safe-copies/last.json')!, /secret/);
    assert.equal(await look(2), false);
    // A failing job reports every day, and still counts as silence.
    await saveReceipt(env, { ok: false, places: [{ name: 'Google Drive', ok: false }] }, day(3));
    assert.equal(daysSilent(await readReceipt(env), day(3)), 3);
    assert.equal(await look(3), true);
    assert.equal(await look(4), false);
    assert.equal(mail.length, 1);
    assert.match(mail[0].text, /for 3 days/);
    assert.doesNotMatch(mail[0].text + mail[0].subject, /—/);
    assert.equal(await look(6), true);
  });
});
