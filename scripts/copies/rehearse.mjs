#!/usr/bin/env node
/**
 * The proof that the project survives Cloudflare: a practice site is copied,
 * deleted, and brought back twice from the copy alone. Everything is local and
 * made up; nothing reaches production.
 *
 *   npm run build
 *   REHEARSAL_KEEP=1 node scripts/rehearsal-chain.mjs     registers the practice pieces
 *   npx tsx scripts/copies/rehearse.mjs
 * Or after scripts/rehearsal-keep.mjs, with REHEARSAL_DIR set to its folder.
 *
 * 1. Runs the practice site and takes a copy from it over HTTP.
 * 2. Stops it and deletes its database and files.
 * 3. Serves site/ with a file server that knows nothing about Cloudflare, and
 *    opens pages and codes in a browser that may talk to nothing else.
 * 4. Opens the private records from the disk in that browser, with the words.
 * 5. Rebuilds the living site from the copy, compares every row and file, and uses it.
 */
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Miniflare } from 'miniflare';
import sharp from 'sharp';
import { FULL_ARCHIVE } from '../../data/mockData.ts';
import { buildCustodyEnvelope } from '../../utils/custodyEnvelope.ts';
import { firstChanged, fromLedger } from '../../utils/openLedger.ts';
import { LEFT_OUT } from '../../utils/wholeCopy.ts';
import { bringBack, startArgs } from './bring-back.mjs';
import { siteFromLedger } from './plain-folder.mjs';
import { folderPlace, SHAREABLE } from './places.mjs';
import { safeCopy, siteSource } from './run.mjs';

const REPO = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const OLD = process.env.REHEARSAL_DIR || '/home/claude/rehearsal-run';
const ROOT = join(OLD, 'survival');
const SHOTS = process.env.REHEARSAL_SHOTS;
const WORDS = 'river lantern cedar morning compass willow';
const SERVICE_KEY = 'rehearsal-only-'.repeat(4);
const wrangler = join(REPO, 'node_modules/.bin/wrangler');
let failures = 0;
const check = (what, ok, detail = '') => { if (!ok) failures += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}${detail ? `  [${detail}]` : ''}`); };

const sqliteIn = (state) => {
  const dir = join(state, 'v3/d1/miniflare-D1DatabaseObject');
  return join(dir, readdirSync(dir).find((f) => f.endsWith('.sqlite') && f !== 'metadata.sqlite'));
};
function everything(state) {
  const db = new DatabaseSync(sqliteIn(state));
  const names = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\' ORDER BY name").all().map((r) => r.name);
  const rows = Object.fromEntries(names.filter((n) => !(n in LEFT_OUT)).map((n) => [n, JSON.stringify(db.prepare(`SELECT * FROM "${n}"`).all())]));
  const guards = JSON.stringify(db.prepare("SELECT type, name, sql FROM sqlite_master WHERE type IN ('trigger','index','view') AND sql IS NOT NULL ORDER BY name").all());
  db.close();
  return { rows, guards };
}
async function run(cwd, args, port) {
  // Its own group, so that stopping it also stops the engine it starts.
  const child = spawn(wrangler, args, { cwd, detached: true, env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let said = '';
  for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { said += d; });
  for (let i = 0; i < 90; i += 1) {
    await new Promise((r) => setTimeout(r, 1000));
    try { await fetch(`http://localhost:${port}/api/atlas`); return () => new Promise((r) => { child.on('exit', r); process.kill(-child.pid, 'SIGTERM'); }); } catch { /* not up yet */ }
  }
  process.kill(-child.pid, 'SIGTERM');
  throw new Error(`The site did not start.\n${said.slice(-2000)}`);
}

rmSync(ROOT, { recursive: true, force: true });
mkdirSync(ROOT, { recursive: true });
const state = join(ROOT, 'old-site');
cpSync(join(OLD, 'state'), state, { recursive: true });
const secrets = Object.fromEntries(readFileSync(join(OLD, 'tree/.dev.vars'), 'utf8').trim().split('\n').map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));

/* ── 1. the practice site, and one copy ────────────────────────────── */
{
  const db = new DatabaseSync(sqliteIn(state));
  const now = '2026-12-23T00:00:00.000Z';
  // The chain registers practice pieces, which the ledger leaves out. All but one stand in for real ones here.
  db.exec("UPDATE keeper_pieces SET piece_id = replace(piece_id, 'ZZ-', 'UL-') WHERE piece_id LIKE 'ZZ-%' AND piece_id <> 'ZZ-906'");
  const code = db.prepare("SELECT public_code FROM keeper_pieces WHERE public_code IS NOT NULL AND piece_id NOT LIKE 'ZZ-%' ORDER BY piece_id LIMIT 1").get().public_code;
  db.prepare('INSERT INTO short_links (code, destination, label, created_at, updated_at) VALUES (?,?,?,?,?)').run('ABCD', '/creations/UL-1', 'practice', now, now);
  db.prepare('INSERT INTO short_links (code, destination, label, created_at, updated_at) VALUES (?,?,?,?,?)').run('WXYZ', `/works/${code}`, 'practice two', now, now);
  db.close();
}
// GitHub, as far as this one file goes. Nothing here reaches the real one.
const hub = { text: null, writes: 0 };
const pretendGitHub = createServer(async (request, response) => {
  let body = '';
  for await (const part of request) body += part;
  const answer = (status, value) => { response.writeHead(status, { 'Content-Type': 'application/json' }); response.end(JSON.stringify(value)); };
  if (request.method !== 'PUT') return hub.text === null ? answer(404, {}) : answer(200, { sha: `v${hub.writes}`, encoding: 'base64', content: Buffer.from(hub.text).toString('base64') });
  const { sha, content } = JSON.parse(body);
  if (hub.text !== null && sha !== `v${hub.writes}`) return answer(409, {});
  hub.text = Buffer.from(content, 'base64').toString('utf8');
  hub.writes += 1;
  return answer(200, {});
});
await new Promise((r) => pretendGitHub.listen(8796, r));
const works = FULL_ARCHIVE.filter((w) => w.coverImage).slice(0, 12);
const config = readFileSync(join(REPO, 'wrangler.toml'), 'utf8').split('[env.preview]')[0];
const buckets = Object.fromEntries([...config.matchAll(/binding = "([^"]+)"\nbucket_name = "([^"]+)"/g)].map((m) => [m[1], m[2]]));
async function withBuckets(at, work) {
  const mf = new Miniflare({ modules: true, script: 'export default { fetch: () => new Response(null) }', r2Buckets: buckets, r2Persist: join(at, 'v3/r2') });
  try { return await work((name) => mf.getR2Bucket(name)); } finally { await mf.dispose(); }
}
await withBuckets(state, async (bucket) => {
  const media = await bucket('MEDIA_BUCKET');
  for (const [i, w] of works.entries()) {
    const picture = await sharp({ create: { width: 2400, height: 2400, channels: 3, background: { r: 90 + i * 12, g: 70 + i * 6, b: 50 } } }).png().toBuffer();
    await media.put(`image/${w.coverImage}`, picture, { httpMetadata: { contentType: 'image/png' } });
  }
  await (await bucket('MUSIC_BUCKET')).put('first-light.mp3', 'not really a song', { httpMetadata: { contentType: 'audio/mpeg' } });
  await (await bucket('ARTWORK_REGISTRY_BACKUP')).put('caretaker-door/practice/photo.jpg', 'a private photograph', { httpMetadata: { contentType: 'image/jpeg' } });
});
const privateFiles = (at) => withBuckets(at, async (bucket) => {
  const b = await bucket('ARTWORK_REGISTRY_BACKUP');
  const out = {};
  for (const { key } of (await b.list()).objects) if (!/^(safe-copies|ledger)\//.test(key)) out[key] = Buffer.from(await (await b.get(key)).arrayBuffer()).toString('base64');
  return out;
});
const before = { ...everything(state), files: await privateFiles(state) };

writeFileSync(join(OLD, 'tree/.dev.vars'), `${Object.entries({ ...secrets, COPIES_SERVICE_KEY: SERVICE_KEY, LEDGER_REPOSITORY: 'practice/the-ledger', LEDGER_GITHUB_KEY: 'practice', LEDGER_GITHUB_API: 'http://localhost:8796', BETTER_AUTH_URL: 'http://localhost:8793' }).map(([k, v]) => `${k}=${v}`).join('\n')}\n`);
const stopOld = await run(join(OLD, 'tree'), startArgs({ app: OLD, state, port: 8793 }).map((a) => (a === join(OLD, 'dist') ? join(OLD, 'static') : a)), 8793);
// The site has been visited once by now, so every line should be on the pretend GitHub.
for (let i = 0; i < 20 && hub.text === null; i += 1) await new Promise((r) => setTimeout(r, 500));
check('the site wrote the ledger to GitHub by itself', hub.text !== null && await firstChanged(hub.text) === null, `${hub.writes} write`);
const copyDir = join(ROOT, 'copy');
const sharedDir = join(ROOT, 'shared');
// The wall on Mandala Codes, as far as this goes: people are told, and nobody has written yet.
const fetchImpl = async (url, options) => (new URL(url).hostname === 'mandalacodes.com'
  ? Response.json({ ok: true, lastingSince: '2026-12-27T00:00:00.000Z', intentions: [], next: null })
  : fetch(url, options));
const source = siteSource({ base: 'http://localhost:8793', key: SERVICE_KEY, fetchImpl });
const report = await safeCopy({ source, places: [folderPlace({ dir: copyDir }), folderPlace({ dir: sharedDir, name: 'the shareable part', only: SHAREABLE })], dist: join(REPO, 'dist') });
check('the copy finished without a problem', report.ok, JSON.stringify(report.problems));
check('the site knows when it last happened', (await (await source.receipt(report)).json()).receipt.lastGoodAt !== null);
const files = JSON.stringify(readdirSync(copyDir, { recursive: true }).sort());
const again = await safeCopy({ source, places: [folderPlace({ dir: copyDir })], dist: join(REPO, 'dist'), now: new Date(Date.now() + 86400000) });
check('the next day, with nothing new, no new copy is made', again.ok && files === JSON.stringify(readdirSync(copyDir, { recursive: true }).sort()));
await stopOld();
pretendGitHub.close();
writeFileSync(join(OLD, 'tree/.dev.vars'), `${Object.entries(secrets).map(([k, v]) => `${k}=${v}`).join('\n')}\n`);

/* ── 2. Cloudflare is gone ──────────────────────────────────────────── */
rmSync(state, { recursive: true, force: true });
check('the old site, its database and its files are deleted', !existsSync(state));
const names = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name));
// What may be shared one day must not carry even the sealed Ownership Codes.
const sealed = readFileSync(join(copyDir, 'registry-ledger.jsonl'), 'utf8').trim().split('\n').slice(1)
  .map((line) => JSON.parse(line).record).flatMap((r) => [r.recoveryCodeHash, r.envelope?.ciphertext]).filter(Boolean);
const shown = names(sharedDir).filter((f) => { const text = readFileSync(f, 'latin1'); return text.includes('adrian-locked-copy') || sealed.some((s) => text.includes(s)); });
check('the part that may be shared holds nothing locked or sealed', sealed.length > 0 && !shown.length, shown.slice(0, 3).join(', '));
const spilled = names(copyDir).filter((f) => /rehearsal\.invalid|a private photograph|caretaker-door\/practice/.test(readFileSync(f, 'latin1')));
check('no practice email address, private photograph or its name can be read in the copy', spilled.length === 0, spilled.slice(0, 3).join(', '));

const envelopeFile = join(ROOT, 'custody-envelope.json');
const envelope = await buildCustodyEnvelope({
  passphrase: WORDS,
  keys: {
    registryRecoveryExportKeyB64: secrets.REGISTRY_RECOVERY_EXPORT_KEY, registryRecoveryExportKeyId: secrets.REGISTRY_RECOVERY_EXPORT_KEY_ID,
    ownershipCodeKeys: [{ version: 1, keyB64: secrets.OWNERSHIP_CODE_KEY_V1 }],
  },
});
writeFileSync(envelopeFile, JSON.stringify(envelope));

/* ── the ledger file is all that is left ────────────────────────────── */
{
  const held = readFileSync(join(copyDir, 'ledger.txt'), 'utf8');
  check('the copy holds the same ledger file as GitHub', held === hub.text);
  const pieces = JSON.parse(before.rows.keeper_pieces).filter((p) => p.registration_status === 'registered' && p.plate_status !== 'void' && !p.piece_id.startsWith('ZZ-'));
  const back = fromLedger(held);
  check('every registered piece is in it, with its number', pieces.length > 0 && pieces.every((p) => back.pieces.get(p.public_code)?.pieceId === p.piece_id), `${pieces.length} pieces`);
  check('and no practice piece', !held.includes('ZZ-') && JSON.parse(before.rows.keeper_pieces).some((p) => p.piece_id === 'ZZ-906'));
  const passed = JSON.parse(before.rows.artwork_lineage_events).filter((e) => e.event_type === 'transferred' && pieces.some((p) => p.id === e.keeper_piece_id)).length;
  check('and every time one passed on', [...back.pieces.values()].flatMap((p) => p.lines).filter((l) => l.what === 'Passed to a new keeper').length === passed && passed > 0, `${passed} times`);
  check('and no secret, name or email address', !/rehearsal\.invalid|@/.test(held) && !sealed.some((s) => held.includes(s)));
  const small = await siteFromLedger(held);
  check('it makes a site that answers every code', ['Q/ABCD', 'Q/WXYZ', ...pieces.map((p) => `qr/${p.public_code}`)].every((path) => small.has(`${path}/index.html`)), `${small.size} files`);
}

/* ── 3. the plain site, on a server that only knows files ───────────── */
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', json: 'application/json', xml: 'application/xml', woff2: 'font/woff2' };
const siteDir = join(copyDir, 'site');
const plain = createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  const file = [path, `${path}.html`, join(path, 'index.html')].map((p) => join(siteDir, p)).find((p) => existsSync(p) && statSync(p).isFile());
  response.writeHead(file ? 200 : 404, { 'Content-Type': TYPES[(file ?? '.html').split('.').pop()] ?? 'application/octet-stream' });
  response.end(readFileSync(file ?? join(siteDir, '404.html')));
});
await new Promise((r) => plain.listen(8794, r));
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
const context = await browser.newContext({ viewport: { width: 1280, height: 850 } });
const strangers = new Set();
await context.route('**/*', (route) => {
  const url = new URL(route.request().url());
  if (['http:', 'https:'].includes(url.protocol) && url.hostname !== 'localhost') { strangers.add(url.hostname); return route.abort(); }
  return route.continue();
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const shot = async (name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, `${name}.png`) }); } };
const at = async (path) => { await page.goto(`http://localhost:8794${path}`); await page.waitForTimeout(1200); return page.locator('body').innerText(); };
const work = works[0];
check('the front page opens', (await at('/')).length > 200);
await shot('1-front-page');
check('a work opens by its address', (await at(`/works/${work.id}`)).toLowerCase().includes(work.title.toLowerCase()), work.id);
const drawn = await page.evaluate(() => [...document.images].filter((i) => i.src.includes('/media/') && i.naturalWidth > 0).length);
check('its picture shows, from the copy', drawn > 0, `${drawn} pictures`);
await shot('2-a-work');
await at('/Q/ABCD');
check('a code engraved in wood opens its page', page.url().endsWith('/creations/UL-1'), page.url());
const inLedger = fromLedger(readFileSync(join(copyDir, 'ledger.txt'), 'utf8')).pieces;
const registered = readdirSync(join(siteDir, 'qr')).find((n) => n.startsWith('AR-') && inLedger.has(n));
await at(`/qr/${registered}`);
check('a registered piece\'s printed code opens its page', page.url().includes(`instance=${registered}`), page.url());
await shot('3-a-registered-piece');
check('the writings open', (await at('/writings')).length > 200);
check('no page broke', errors.length === 0, errors.slice(0, 2).join(' | '));
check('nothing asked Cloudflare for anything', ![...strangers].some((h) => /workers\.dev|pages\.dev|r2\.dev|adrianrasmussen|cloudflare/.test(h) && h !== 'static.cloudflareinsights.com'), `asked for: ${[...strangers].join(', ') || 'nobody'}`);
plain.close();

/* ── 4. the folder itself, from the disk ────────────────────────────── */
strangers.clear();
const disk = (path) => pathToFileURL(join(copyDir, path)).href;
await page.goto(disk('START-HERE.html'));
await shot('4-start-here');
await page.click('text=the-works/index.html');
await page.waitForTimeout(1500);
check('the works open from the disk, with pictures', await page.evaluate(() => document.querySelectorAll('.works li').length > 50 && document.images[0].naturalWidth > 0));
await shot('5-the-works');
// The ledger lives on without the site: open it, pass a piece, save, and the saved copy is a whole ledger again.
await page.goto(disk('the-ledger.html'));
await page.waitForFunction(() => /as it was written/.test(document.getElementById('whole').textContent));
check('the open ledger shows every registered piece', (await page.locator('#lines').innerText()).includes(registered), await page.locator('#whole').innerText());
await page.fill('#piece', registered.toLowerCase());
await page.fill('#on', '2091-05-04');
await page.fill('#words', 'Given to <b>my</b> granddaughter');
await page.click('text=Add the line');
await page.waitForSelector('#keep:not([hidden])');
const [ledgerFile] = await Promise.all([page.waitForEvent('download'), page.click('text=Save the ledger')]);
const passedOn = join(ROOT, 'the-ledger-passed-on.html');
await ledgerFile.saveAs(passedOn);
await page.goto(pathToFileURL(passedOn).href);
await page.waitForFunction(() => document.getElementById('whole').textContent);
check('a piece is passed on in it, and the saved copy holds the line', /^\d+ lines\. Every one is as it was written\.$/.test(await page.locator('#whole').innerText())
  && (await page.locator(`[data-piece="${registered}"]`).innerText()).includes('Given to <b>my</b> granddaughter'), await page.locator('#whole').innerText());
await shot('8-the-ledger');
writeFileSync(passedOn, readFileSync(passedOn, 'utf8').replaceAll('2091-05-04', '2090-05-04'));
await page.reload();
await page.waitForFunction(() => document.getElementById('whole').textContent);
check('a line changed by hand shows', /is not as it was written/.test(await page.locator('#whole').innerText()));
await page.goto(disk('open-the-private-records.html'));
const newest = readdirSync(join(copyDir, 'private/database')).sort().at(-1);
const photo = readdirSync(join(copyDir, 'private/files')).map((n) => join(copyDir, 'private/files', n));
await page.setInputFiles('#locked', [join(copyDir, 'private/database', newest), ...photo]);
await page.setInputFiles('#envelope', envelopeFile);
await page.fill('#words', 'wrong words entirely');
await page.click('button:text-is("Open")');
await page.waitForFunction(() => /did not open/.test(document.getElementById('said').textContent), null, { timeout: 20000 });
check('the wrong words open nothing', await page.locator('#found').innerText() === '');
await page.fill('#words', `  ${WORDS.replace('river', 'River')} `);
await page.click('button:text-is("Open")');
await page.waitForFunction(() => /^Opened/.test(document.getElementById('said').textContent), null, { timeout: 20000 });
await page.click('summary:has-text("People with an account")');
await page.waitForTimeout(500);
const opened = await page.locator('#found').innerText();
check('the six words open the records and the private files', /keeper-a@rehearsal\.invalid/.test(opened) && /caretaker-door\/practice\/photo\.jpg/.test(opened), await page.locator('#said').innerText());
await shot('6-private-records');
const [download] = await Promise.all([page.waitForEvent('download'), page.click('text=Save the file that rebuilds the website')]);
const saved = new DatabaseSync(':memory:');
saved.exec(readFileSync(await download.path(), 'utf8'));
check('the file it saves rebuilds the registry', saved.prepare('SELECT count(*) AS n FROM keeper_pieces').get().n === JSON.parse(before.rows.keeper_pieces).length);
check('opening it asked the internet for nothing', strangers.size === 0, [...strangers].join(', '));
await browser.close();

/* ── 5. the living site, rebuilt ────────────────────────────────────── */
const back = await bringBack({ copyDir, envelope, passphrase: WORDS, to: join(ROOT, 'brought-back') });
const after = { ...everything(back.state), files: await privateFiles(back.state) };
const different = Object.keys(before.rows).filter((t) => before.rows[t] !== after.rows[t]);
check(`every row of ${Object.keys(before.rows).length} tables is back`, different.length === 0 && Object.keys(after.rows).length === Object.keys(before.rows).length, different.join(', '));
check('and every guard on them', before.guards === after.guards);
check(`every private file is back (${Object.keys(before.files).length})`, JSON.stringify(before.files) === JSON.stringify(after.files));
const vars = join(back.app, '.dev.vars');
writeFileSync(vars, readFileSync(vars, 'utf8').replace('http://localhost:8788', 'http://localhost:8795').replace('fill-in@your-address', 'env-admin@rehearsal.invalid'));
const stopNew = await run(back.app, startArgs({ ...back, port: 8795 }), 8795);
const get = (path) => fetch(`http://localhost:8795${path}`, { redirect: 'manual' });
check('the living site answers', (await get('/')).status === 200);
check('the Atlas reads the registry, and its history verifies', (await (await get('/api/atlas')).json()).ok === true);
check('an engraved code leads on', (await get('/Q/ABCD')).headers.get('location')?.endsWith('/creations/UL-1'));
check('a printed code leads on', (await get(`/qr/${registered}`)).status === 302);
const picture = await get(`/media/image/${works[0].coverImage}`);
check('pictures come from the copy', picture.status === 200 && (await picture.arrayBuffer()).byteLength > 1000);
const signUp = (path, body) => fetch(`http://localhost:8795/api/auth/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:8795' }, body: JSON.stringify(body) });
const joined = await signUp('sign-up/email', { email: 'new@rehearsal.invalid', password: 'Practice-word-77', name: 'New Person' });
check('someone new can make an account', joined.status === 200, `status ${joined.status}`);
await stopNew();

console.log(failures ? `\n${failures} failed` : '\nThe project came back without Cloudflare.');
process.exit(failures ? 1 : 0);
