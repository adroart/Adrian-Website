#!/usr/bin/env node
/**
 * The proof that the project survives Cloudflare: a practice site is copied,
 * deleted, and brought back twice from the copy alone. Everything is local and
 * made up; nothing reaches production.
 *
 *   npm run build
 *   REHEARSAL_KEEP=1 node scripts/rehearsal-chain.mjs     registers the practice pieces
 *   npx tsx scripts/copies/rehearse.mjs
 *
 * 1. Runs the practice site and takes the nightly copy from it over HTTP.
 * 2. Stops it and deletes its database and files.
 * 3. Serves site/ with a file server that knows nothing about Cloudflare, and
 *    opens pages and codes in a browser that may talk to nothing else.
 * 4. Opens the private records from the disk in that browser, with the words.
 * 5. Rebuilds the living site from the copy, compares every row and file, and uses it.
 * 6. Starts again with nothing but the small handover file and three of five
 *    cards. Those three make new cards for the next people, with no internet,
 *    and three of those bring back a site where a keeper signs in with their
 *    old password and passes their piece to someone new.
 */
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { hashPassword } from 'better-auth/crypto';
import { Miniflare } from 'miniflare';
import sharp from 'sharp';
import { FULL_ARCHIVE } from '../../data/mockData.ts';
import { buildCustodyEnvelope } from '../../utils/custodyEnvelope.ts';
import { makeCards } from '../../utils/cards.ts';
import { HANDED_ON } from '../../utils/handover.ts';
import { LEFT_OUT } from '../../utils/wholeCopy.ts';
import { bringBack, startArgs } from './bring-back.mjs';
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

/** Someone with a browser: keeps their cookies, and speaks to one site. */
function person(base) {
  const cookies = new Map();
  return async (method, path, body) => {
    const answer = await fetch(`${base}${path}`, {
      method, redirect: 'manual', body: body && JSON.stringify(body),
      headers: { Origin: base, 'Content-Type': 'application/json', Cookie: [...cookies].map((c) => c.join('=')).join('; ') },
    });
    for (const line of answer.headers.getSetCookie()) { const [name, ...value] = line.split(';')[0].split('='); cookies.set(name, value.join('=')); }
    const bytes = Buffer.from(await answer.arrayBuffer());
    let json = null;
    try { json = JSON.parse(bytes); } catch { /* a file */ }
    return { status: answer.status, json, bytes };
  };
}
const PASSWORD = 'Practice-word-77';

rmSync(ROOT, { recursive: true, force: true });
mkdirSync(ROOT, { recursive: true });
const state = join(ROOT, 'old-site');
cpSync(join(OLD, 'state'), state, { recursive: true });
const secrets = Object.fromEntries(readFileSync(join(OLD, 'tree/.dev.vars'), 'utf8').trim().split('\n').map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));

/* ── 1. the practice site, and one night ────────────────────────────── */
{
  const db = new DatabaseSync(sqliteIn(state));
  const now = '2026-12-23T00:00:00.000Z';
  const code = db.prepare('SELECT public_code FROM keeper_pieces WHERE public_code IS NOT NULL LIMIT 1').get().public_code;
  db.prepare('INSERT INTO short_links (code, destination, label, created_at, updated_at) VALUES (?,?,?,?,?)').run('ABCD', '/creations/UL-1', 'practice', now, now);
  db.prepare('INSERT INTO short_links (code, destination, label, created_at, updated_at) VALUES (?,?,?,?,?)').run('WXYZ', `/works/${code}`, 'practice two', now, now);
  // The practice accounts have passwords nobody kept. Give them one we know.
  db.prepare("UPDATE account SET password = ? WHERE providerId = 'credential'").run(await hashPassword(PASSWORD));
  db.close();
}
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
  for (const { key } of (await b.list()).objects) if (!key.startsWith('safe-copies/')) out[key] = Buffer.from(await (await b.get(key)).arrayBuffer()).toString('base64');
  return out;
});
const before = { ...everything(state), files: await privateFiles(state) };

writeFileSync(join(OLD, 'tree/.dev.vars'), `${Object.entries({ ...secrets, COPIES_SERVICE_KEY: SERVICE_KEY, BETTER_AUTH_URL: 'http://localhost:8793' }).map(([k, v]) => `${k}=${v}`).join('\n')}\n`);
const stopOld = await run(join(OLD, 'tree'), startArgs({ app: OLD, state, port: 8793 }).map((a) => (a === join(OLD, 'dist') ? join(OLD, 'static') : a)), 8793);
const copyDir = join(ROOT, 'copy');
const sharedDir = join(ROOT, 'shared');
const source = siteSource({ base: 'http://localhost:8793', key: SERVICE_KEY });
const cards = await makeCards({ count: 5, needed: 3 });
{
  const admin = person('http://localhost:8793');
  await admin('POST', '/api/auth/sign-in/email', { email: 'env-admin@rehearsal.invalid', password: PASSWORD });
  const wanted = { key: cards.key, keyId: 'cards-practice', count: 5, needed: 3 };
  check('cards are refused before the registry is unlocked', (await admin('POST', '/api/admin/handover', wanted)).status === 403);
  await admin('POST', '/api/admin/registry-unlock', { secret: secrets.REGISTRY_STEP_UP_SECRET });
  const used = await admin('POST', '/api/admin/handover', wanted);
  check('the studio starts using five cards', used.json?.cards?.count === 5 && !JSON.stringify(used.json).includes(cards.key), `status ${used.status} ${used.json?.error ?? ''}`);
  const file = await admin('GET', '/api/admin/handover?file');
  check('and gives him the file for the card holders', file.status === 200 && file.bytes.includes('adrian-locked-copy'), `${file.bytes.length} bytes`);
}
const report = await safeCopy({ source, places: [folderPlace({ dir: copyDir }), folderPlace({ dir: sharedDir, name: 'the shareable part', only: SHAREABLE })], dist: join(REPO, 'dist') });
check('the night finished without a problem', report.ok, JSON.stringify(report.problems));
check('the site knows when it last happened', (await (await source.receipt(report)).json()).receipt.lastGoodAt !== null);
await stopOld();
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
const registered = readdirSync(join(siteDir, 'qr')).find((n) => n.startsWith('AR-'));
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

/* ── the cards, still from the disk ─────────────────────────────────── */
const small = join(ROOT, 'only-the-handover');
mkdirSync(join(small, 'handover'), { recursive: true });
cpSync(join(copyDir, 'open-with-cards.html'), join(small, 'open-with-cards.html'));
const handed = join(copyDir, 'handover', readdirSync(join(copyDir, 'handover')).at(-1));
await page.goto(pathToFileURL(join(small, 'open-with-cards.html')).href);
async function openWith(file, words) {
  await page.setInputFiles('#locked', file);
  for (const [i, card] of words.entries()) await page.locator('#cards textarea').nth(i).fill(card.join(' '));
  for (let i = words.length; i < 3; i += 1) await page.locator('#cards textarea').nth(i).fill('');
  await page.click('button:text-is("Open")');
  await page.waitForTimeout(1500);
  return page.locator('#said').innerText();
}
check('two cards open nothing', /need three/.test(await openWith(handed, cards.cards.slice(0, 2))), await page.locator('#said').innerText());
const three = [cards.cards[4], cards.cards[1], cards.cards[2]];
check('three cards open the handover file', await openWith(handed, three) === 'The cards opened it.', await page.locator('#said').innerText());
await page.click('summary:has-text("Registered pieces and who holds them")');
const small1 = await page.locator('#found').innerText();
check('it holds the keepers, and no invoices, inquiries or letters', /People with an account/.test(small1) && !/Invoices|Inquiries|Letters|Sales|Intentions/.test(small1));
await shot('7-the-cards');
await page.click('#print');
await page.waitForFunction(() => document.querySelector('#cards-to-print')?.contentDocument?.querySelectorAll('section').length === 5);
const next = await page.evaluate(() => [...document.querySelector('#cards-to-print').contentDocument.querySelectorAll('section')].map((s) => [...s.querySelectorAll('ol li')].map((li) => li.textContent)));
if (SHOTS) writeFileSync(join(SHOTS, 'cards.html'), await page.evaluate(() => document.querySelector('#cards-to-print').srcdoc));
const asked = Number(/card (\d)/.exec(await page.locator('#ask').innerText())[1]);
await page.fill('#typed', next[asked - 1].slice(0, 4).join(' '));
const [renewed] = await Promise.all([page.waitForEvent('download'), page.click('#keep')]);
const nextFile = join(small, 'handover', renewed.suggestedFilename());
await renewed.saveAs(nextFile);
check('the old cards do not open the new file', /not with this file/.test(await openWith(nextFile, three)), await page.locator('#said').innerText());
check('three of the new cards do', await openWith(nextFile, [next[0], next[3], next[2]]) === 'The cards opened it.');
check('and none of it asked the internet for anything', strangers.size === 0 && errors.length === 0, [...strangers, ...errors].join(', '));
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

/* ── 6. from the cards alone, a generation later ────────────────────── */
cpSync(join(copyDir, 'file-names.json'), join(small, 'file-names.json'));
const again = await bringBack({ copyDir: small, cards: [next[4], next[2], next[1]].map((c) => c.join(' ')), to: join(ROOT, 'from-the-cards') });
const kept = everything(again.state);
const spare = Object.keys(kept.rows).filter((t) => !(t in HANDED_ON) && kept.rows[t] !== '[]');
check('only what may be handed on came back, and every guard', spare.length === 0 && kept.guards === before.guards, spare.join(', '));
const settings = join(again.app, '.dev.vars');
writeFileSync(settings, readFileSync(settings, 'utf8').replace('http://localhost:8788', 'http://localhost:8796'));
// Passing on is behind a switch that is still off in the code (launchFlags.ts). As in the
// chain rehearsal, it is turned on in a throwaway copy of the program only.
for (const name of ['functions', 'components', 'utils', 'lib', 'data', 'types.ts', 'launchFlags.ts', 'keystatic.config.ts']) {
  rmSync(join(again.app, name), { force: true });
  cpSync(join(REPO, name), join(again.app, name), { recursive: true });
}
writeFileSync(join(again.app, 'launchFlags.ts'), readFileSync(join(REPO, 'launchFlags.ts'), 'utf8').replace(/livingLegacy:\s*false/, 'livingLegacy: true'));
const held = (() => {
  const db = new DatabaseSync(sqliteIn(again.state));
  const row = db.prepare(`SELECT k.id, u.email FROM keeper_pieces k JOIN user u ON u.id = k.keeper_user_id
    WHERE k.released_at IS NULL AND k.plate_status = 'active' LIMIT 1`).get();
  db.close();
  return row;
})();
const stopLast = await run(again.app, startArgs({ ...again, port: 8796 }), 8796);
const keeper = person('http://localhost:8796');
const signedIn = await keeper('POST', '/api/auth/sign-in/email', { email: held.email, password: PASSWORD });
check('a keeper signs in with the password they always had', signedIn.status === 200, `status ${signedIn.status}`);
const heir = person('http://localhost:8796');
await heir('POST', '/api/auth/sign-up/email', { email: 'heir@rehearsal.invalid', password: PASSWORD, name: 'The Next Keeper' });
{
  const db = new DatabaseSync(sqliteIn(again.state)); // the email that would prove the address is off here
  db.prepare("UPDATE user SET emailVerified = 1 WHERE email = 'heir@rehearsal.invalid'").run();
  db.close();
}
const passing = await keeper('POST', '/api/keeper/passing', {
  action: 'create', keeperPieceId: held.id, recipientEmail: 'heir@rehearsal.invalid', confirmedRecipientEmail: 'heir@rehearsal.invalid', transferKind: 'gift', idempotencyKey: 'a-generation-later',
});
check('they pass their piece on', passing.status < 300, `status ${passing.status} ${passing.json?.error ?? ''}`);
const stepUp = /REGISTRY_STEP_UP_SECRET=(.+)/.exec(readFileSync(settings, 'utf8'))[1];
const token = createHmac('sha256', stepUp).update(`caretaker-passing:v1:${passing.json?.passing?.id}`).digest('hex');
const accepted = await heir('POST', '/api/keeper/passing', { action: 'accept', token });
check('the next keeper accepts it', accepted.status < 300, `status ${accepted.status} ${accepted.json?.error ?? ''}`);
const history = (await person('http://localhost:8796')('GET', '/api/atlas')).json;
await stopLast();
{
  const db = new DatabaseSync(sqliteIn(again.state));
  const now = db.prepare('SELECT u.email FROM keeper_pieces k JOIN user u ON u.id = k.keeper_user_id WHERE k.id = ?').get(held.id);
  db.close();
  check('the registry names the new keeper, and the history still verifies', now?.email === 'heir@rehearsal.invalid' && history?.ok === true, now?.email);
}

console.log(failures ? `\n${failures} failed` : '\nThe project came back without Cloudflare.');
process.exit(failures ? 1 : 0);
