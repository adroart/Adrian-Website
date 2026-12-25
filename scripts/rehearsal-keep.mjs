#!/usr/bin/env node
/**
 * Rehearsal of keeping a piece and passing it on, with BOTH launch switches on
 * (`livingLegacy` and `pieceIsKey`, canon G71 to G76). It drives the real Pages
 * Functions over HTTP on a local workerd, D1 and R2.
 * scripts/rehearsal-chain.mjs covers issuing, plates, sales and the consent
 * choices with `livingLegacy` alone.
 *
 * Everything is made up and local: no `--remote`, no real email, no deploy. In
 * a throwaway git worktree, and nowhere else, three things are changed:
 *   - the two switches are turned on;
 *   - letters go to a pretend mail service in this script, which keeps them;
 *   - a header moves the site's clock, so sixty silent days take seconds.
 *
 *   node scripts/rehearsal-keep.mjs                      npm run rehearsal:keep
 *   REHEARSAL_KEEP=1 node scripts/rehearsal-keep.mjs     keeps the practice site
 *
 * With REHEARSAL_KEEP=1, the full restore can be proven on this same practice
 * site afterwards (needs `npm run build` once):
 *   REHEARSAL_DIR=/home/claude/rehearsal-keep npx tsx scripts/copies/rehearse.mjs
 */
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  cpSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.REHEARSAL_PORT || 8801);
const MAIL_PORT = PORT + 1;
const BASE = `http://localhost:${PORT}`;
const ROOT = process.env.REHEARSAL_DIR || '/home/claude/rehearsal-keep';
const TREE = path.join(ROOT, 'tree');
const STATE = path.join(ROOT, 'state');
const STATIC = path.join(ROOT, 'static');
const WRANGLER = path.join(REPO, 'node_modules/.bin/wrangler');
const ADRIAN = 'hello@adrianrasmussen.com';
const PASSWORD = 'Practice-word-77';
const quiet = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1' };
const secret = (bytes = 32) => randomBytes(bytes).toString('base64');

let failures = 0;
function check(what, ok, detail = '') {
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}${!ok && detail ? `  [${detail}]` : ''}`);
}
const part = (title) => console.log(`\n${title}`);
const said = (answer) => `${answer.status} ${answer.json?.error ?? ''}`.trim();

/* ── the practice site ─────────────────────────────────────────────── */

const secrets = {
  BETTER_AUTH_SECRET: secret(), BETTER_AUTH_URL: BASE, PUBLIC_SITE_URL: BASE,
  OWNERSHIP_CODE_KEY_V1: secret(), OWNERSHIP_CODE_ACTIVE_KEY_VERSION: '1',
  REGISTRY_STEP_UP_SECRET: randomBytes(32).toString('base64url'),
  REGISTRY_RECOVERY_EXPORT_KEY_ID: 'rehearsal-1', REGISTRY_RECOVERY_EXPORT_KEY: secret(),
  ARTWORK_REGISTRY_ADMIN_ENABLED: 'true', ADMIN_EMAILS: 'env-admin@rehearsal.invalid',
  RESEND_API_KEY: 'rehearsal-only', COLLECTOR_LETTERS_SERVICE_KEY: randomBytes(32).toString('hex'),
};

const CLOCK = `
let shiftMs = 0;
const RealDate = Date;
globalThis.Date = class extends RealDate {
  constructor(...given) { if (given.length) super(...given); else super(RealDate.now() + shiftMs); }
  static now() { return RealDate.now() + shiftMs; }
};
`;

function change(file, from, to) {
  const at = path.join(TREE, file);
  const text = readFileSync(at, 'utf8');
  if (!text.includes(from)) throw new Error(`${file} no longer holds: ${from}`);
  writeFileSync(at, text.replaceAll(from, to));
}

function buildTree() {
  rmSync(ROOT, { recursive: true, force: true });
  execFileSync('git', ['worktree', 'prune'], { cwd: REPO });
  mkdirSync(STATIC, { recursive: true });
  execFileSync('git', ['worktree', 'add', '--detach', TREE, 'HEAD'], { cwd: REPO, stdio: 'ignore' });
  // Rehearse the code as it is on disk, committed or not.
  for (const dir of ['functions', 'migrations', 'utils', 'data']) {
    rmSync(path.join(TREE, dir), { recursive: true });
    cpSync(path.join(REPO, dir), path.join(TREE, dir), { recursive: true });
  }
  symlinkSync(path.join(REPO, 'node_modules'), path.join(TREE, 'node_modules'));
  change('launchFlags.ts', 'livingLegacy: false', 'livingLegacy: true');
  change('launchFlags.ts', 'pieceIsKey: false', 'pieceIsKey: true');
  const functions = path.join(TREE, 'functions');
  for (const name of readdirSync(functions, { recursive: true })) {
    if (!name.endsWith('.js')) continue;
    const file = path.join(functions, name);
    const text = readFileSync(file, 'utf8');
    if (text.includes('https://api.resend.com')) {
      writeFileSync(file, text.replaceAll('https://api.resend.com', `http://localhost:${MAIL_PORT}`));
    }
  }
  change('functions/api/_middleware.js', 'export async function onRequest({ request, env, next, waitUntil }) {',
    `${CLOCK}export async function onRequest({ request, env, next, waitUntil }) {
  shiftMs = Number(request.headers.get('x-rehearsal-days') || 0) * 86400000;`);
  writeFileSync(path.join(STATIC, 'index.html'), '<!doctype html><title>rehearsal</title>');
  writeFileSync(path.join(TREE, '.dev.vars'), `${Object.entries(secrets).map(([k, v]) => `${k}=${v}`).join('\n')}\n`);
}

let server;
let serverLog = '';
async function startServer() {
  server = spawn(WRANGLER, ['pages', 'dev', STATIC, '--port', String(PORT), '--persist-to', STATE,
    '--compatibility-date', '2024-09-23', '--compatibility-flag', 'nodejs_compat',
    '--compatibility-flag', 'enable_request_signal'], { cwd: TREE, env: quiet, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const stream of [server.stdout, server.stderr]) stream.on('data', (data) => { serverLog += data; });
  for (let i = 0; i < 120; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    try { await fetch(`${BASE}/api/atlas`); return; } catch { /* not up yet */ }
  }
  throw new Error('the practice site did not start');
}

function database() {
  const dir = path.join(STATE, 'v3/d1/miniflare-D1DatabaseObject');
  const db = new DatabaseSync(path.join(dir, readdirSync(dir).find((f) => f.endsWith('.sqlite') && f !== 'metadata.sqlite')));
  db.exec('PRAGMA busy_timeout = 8000');
  return db;
}
function rows(sql, ...args) {
  const db = database();
  try { return db.prepare(sql).all(...args); } finally { db.close(); }
}

/* ── the pretend mail service ──────────────────────────────────────── */

const letters = [];
const seenKeys = new Set();
/** Addresses whose letters the pretend service refuses. */
const refusing = new Set();
const mail = createServer(async (request, response) => {
  let body = '';
  for await (const chunk of request) body += chunk;
  const letter = JSON.parse(body);
  const to = letter.to[0];
  const refused = refusing.has(to);
  const key = request.headers['idempotency-key'];
  // Like the real one, the same key twice is one letter.
  if (!refused && !(key && seenKeys.has(key))) letters.push({ ...letter, to, days });
  if (!refused && key) seenKeys.add(key);
  response.writeHead(refused ? 500 : 200, { 'Content-Type': 'application/json' });
  response.end('{}');
});
const lettersTo = (person, since = 0) => letters.slice(since).filter((letter) => letter.to === (person.email ?? person));
/** Requests on other pieces go on while the days pass, so letters are counted by piece. */
const toAdrianAbout = (piece, since) => lettersTo(ADRIAN, since).filter((letter) => letter.subject.startsWith(piece.title)).length;
const last = (person) => lettersTo(person).at(-1);
const token = (letter, kind = 'answer') => new RegExp(`#${kind}=([0-9a-f]{64})`).exec(letter?.html ?? '')?.[1];

/* ── people ────────────────────────────────────────────────────────── */

let days = 0;
async function call(person, method, urlPath, body, headers = {}) {
  const response = await fetch(`${BASE}${urlPath}`, {
    method,
    redirect: 'manual',
    headers: {
      Origin: BASE, 'x-rehearsal-days': String(days),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(person?.cookies.size ? { Cookie: [...person.cookies].map(([k, v]) => `${k}=${v}`).join('; ') } : {}),
      ...headers,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  for (const line of person ? response.headers.getSetCookie() : []) {
    const [pair] = line.split(';');
    const at = pair.indexOf('=');
    if (pair.slice(at + 1)) person.cookies.set(pair.slice(0, at), pair.slice(at + 1)); else person.cookies.delete(pair.slice(0, at));
  }
  const text = await response.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: response.status, json, text };
}
const post = (person, urlPath, body) => call(person, 'POST', urlPath, body);

async function join(name) {
  const email = `${name.toLowerCase()}@rehearsal.invalid`;
  const person = { name, email, cookies: new Map() };
  await post(person, '/api/auth/sign-up/email', { email, password: PASSWORD, name });
  await post(person, '/api/auth/sync-user', {});
  const db = database(); // the emailed sign-in code has no place in this run
  db.prepare('UPDATE user SET emailVerified = 1 WHERE email = ?').run(email);
  db.close();
  await signIn(person);
  person.id = rows('SELECT id FROM user WHERE email = ?', email)[0]?.id;
  return person;
}
async function signIn(person) {
  person.cookies.clear();
  person.signedInOn = days;
  return post(person, '/api/auth/sign-in/email', { email: person.email, password: PASSWORD });
}
/** Someone comes back after a while: their old session may have ended. */
async function as(person) {
  if (person.signedInOn !== days) await signIn(person);
  return person;
}

const scan = async (person, piece, code = piece.ownershipCode) => post(await as(person), '/api/keeper/bind', { publicCode: piece.publicCode, ownershipCode: code });
const look = async (person, piece) => (await call(await as(person), 'GET', `/api/keeper/piece?publicCode=${piece.publicCode}`)).json;
const answer = (letter, yesOrNo) => post(null, '/api/keeper/backup-answer', { token: token(letter), answer: yesOrNo });
const keeperOf = (piece) => rows('SELECT keeper_user_id AS id FROM keeper_pieces WHERE public_code = ?', piece.publicCode)[0].id;
const openRequests = (piece) => rows("SELECT COUNT(*) AS n FROM artwork_claim_requests WHERE keeper_piece_id = ? AND status = 'pending'", piece.keeperPieceId)[0].n;
const clock = () => call(null, 'POST', '/api/collector/letters-runner', {}, { 'X-Collector-Letters-Key': secrets.COLLECTOR_LETTERS_SERVICE_KEY });
/** Days go by, with the site's daily run each morning. */
async function passDays(count) {
  for (let i = 0; i < count; i += 1) {
    days += 1;
    const run = await clock();
    if (run.status !== 200) check(`the daily run on day ${days}`, false, said(run));
  }
}

/* ── the rehearsal ─────────────────────────────────────────────────── */

async function main() {
  buildTree();
  execFileSync(WRANGLER, ['d1', 'migrations', 'apply', 'DB', '--local', '--persist-to', STATE],
    { cwd: TREE, env: quiet, stdio: 'pipe', maxBuffer: 64 * 1024 * 1024 });
  await new Promise((resolve) => { mail.listen(MAIL_PORT, resolve); });
  await startServer();

  const admin = await join('env-admin');
  const unlock = async () => post(await as(admin), '/api/admin/registry-unlock', { secret: secrets.REGISTRY_STEP_UP_SECRET });
  let made = 900;
  async function issue(title) {
    await unlock();
    made += 1;
    const id = `ZZ-${made}`;
    const issued = await post(admin, '/api/admin/register-artwork', {
      newArtwork: { id, title, series: 'Rehearsal' }, edition: { kind: 'unique' }, idempotencyKey: `keep-${id}`,
    });
    const piece = { id, title, ...issued.json };
    const copy = await call(admin, 'GET', `/api/admin/pieces/${piece.keeperPieceId}/backup?kind=identity`);
    const ready = await post(admin, `/api/admin/pieces/${piece.keeperPieceId}/verify-recovery`, { backupDocument: copy.text, qualificationKind: 'identity' });
    if (issued.status !== 201 || ready.status !== 200) throw new Error(`${id} not issued: ${said(issued)} ${said(ready)}`);
    return piece;
  }
  /** A piece already with someone. */
  async function kept(title, person) {
    const piece = await issue(title);
    const bound = await scan(person, piece);
    if (bound.status !== 200) throw new Error(`${title} not kept: ${said(bound)}`);
    return piece;
  }
  // keeper-a is the name scripts/copies/rehearse.mjs looks for in the copy, so it can't be Alma, whose email changes.
  const [alma, basil, cora, dario, elin, partner] = [await join('Alma'), await join('keeper-a'), await join('Cora'), await join('Dario'), await join('Elin'), await join('Partner')];

  part('A first keeper');
  const first = await issue('First Light');
  const wishes = await post(null, '/api/keeper/underside', { ...first, words: 'May it keep you warm.' });
  check('a giver seals wishes in it, with no account', wishes.json?.sealed === true, said(wishes));
  const wrong = await scan(alma, first, 'AAAA-AAAA-AAAA-AAAA');
  check('a wrong code keeps nothing', wrong.status === 403 && keeperOf(first) === null, said(wrong));
  const bound = await scan(alma, first);
  check('the true code makes it theirs', bound.status === 200 && keeperOf(first) === alma.id, said(bound));
  check('scanning again changes nothing', (await scan(alma, first)).status === 200 && keeperOf(first) === alma.id);
  const opened = await call(alma, 'GET', `/api/keeper/message?publicCode=${first.publicCode}`);
  check('the first keeper opens the wishes', opened.json?.wishes?.body === 'May it keep you warm.', opened.text.slice(0, 150));
  const home = { email: 'alma-home@rehearsal.invalid' };
  await call(alma, 'PUT', '/api/keeper/backup-email', { email: home.email });
  const yes = await post(null, '/api/keeper/backup-answer', { token: token(last(home)), answer: true });
  check('a backup email counts once its own inbox says yes', yes.json?.done === true
    && (await call(alma, 'GET', '/api/keeper/backup-email')).json?.backup?.confirmed === true, said(yes));
  const asked = await post(alma, '/api/keeper/people', { publicCode: first.publicCode, action: 'invite', email: partner.email, role: 'second' });
  const joined = await post(partner, '/api/keeper/join', { token: token(last(partner), 'join'), answer: true });
  check('a second keeper joins from a letter', asked.status === 201 && joined.json?.done === true && (await look(partner, first)).second === true, `${said(asked)} ${said(joined)}`);

  part('A made-up sale');
  const sold = await issue('Sold Piece');
  const invited = await post(admin, '/api/admin/invitations', { keeperPieceId: sold.keeperPieceId, intendedRecipientEmail: basil.email,
    expiresAt: new Date(Date.now() + 14 * 86_400_000).toISOString(), idempotencyKey: 'keep-sold' });
  const stranger = await post(cora, '/api/invitations/redeem', { token: invited.json?.token });
  const redeemed = await post(basil, '/api/invitations/redeem', { token: invited.json?.token });
  check('the buyer keeps it from their invitation, and nobody else can use it', stranger.status === 403 && redeemed.status === 200 && keeperOf(sold) === basil.id, `${said(stranger)} ${said(redeemed)}`);
  const early = await scan(cora, sold);
  check('someone who knows the code is asked about, and it stays with the buyer', early.status === 202 && keeperOf(sold) === basil.id && /change hands/.test(last(basil)?.html), said(early));

  part('One tap in a letter');
  const no = await answer(last(basil), 'no');
  check('no: it stays, and the one who asked is told', no.json?.done === true && keeperOf(sold) === basil.id && /stays with its keeper/.test(last(cora)?.subject) && openRequests(sold) === 0, said(no));
  check('the same letter cannot answer twice', (await answer(last(basil), 'yes')).status === 404 && keeperOf(sold) === basil.id);
  days += 1;
  await scan(cora, sold);
  const again = await answer(last(basil), 'yes');
  check('asked again, yes: it moves at once', again.json?.done === true && keeperOf(sold) === cora.id, said(again));
  check('both are told, and the new keeper how it passes on', /has a new keeper/.test(last(basil)?.subject) && /You are the keeper of/.test(last(cora)?.subject) && /How|When you pass it on/.test(last(cora)?.html));
  check('the old keeper no longer opens it as theirs', (await look(basil, sold)).byYou === false && (await look(cora, sold)).byYou === true);

  part('Handed over in person');
  const opens = await post(await as(cora), '/api/keeper/hand-over', { publicCode: sold.publicCode });
  const past = await scan(basil, sold);
  check('a past keeper far away is only asked about', opens.status === 200 && past.status === 202 && keeperOf(sold) === cora.id, `${said(opens)} ${said(past)}`);
  const beforeHandOver = letters.length;
  const handed = await scan(dario, sold);
  check('the person beside them has it at once', handed.status === 200 && keeperOf(sold) === dario.id, said(handed));
  check('the past keeper’s request is closed, and they are told', openRequests(sold) === 0 && lettersTo(basil, beforeHandOver).length === 1,
    `${openRequests(sold)} open, ${lettersTo(basil, beforeHandOver).length} letters`);

  part('Sixty silent days');
  const silent = await kept('Silent Piece', alma);
  await post(alma, '/api/keeper/people', { publicCode: silent.publicCode, action: 'invite', email: partner.email, role: 'second' });
  await post(partner, '/api/keeper/join', { token: token(last(partner), 'join'), answer: true });
  const start = letters.length;
  const from = days;
  await scan(elin, silent);
  check('all three inboxes hear on the first day', [alma, home, partner].every((who) => lettersTo(who, start).length === 1));
  await passDays(29);
  check('three reminders to the keeper in the first month, and none to Adrian', lettersTo(alma, start).length === 4 && lettersTo(ADRIAN, start).length === 0,
    `${lettersTo(alma, start).map((l) => l.days - from)}`);
  await passDays(2);
  check('then Adrian is asked, and the one who asked is told so', lettersTo(ADRIAN, start).length === 1 && /still asking/.test(last(elin)?.subject));
  await passDays(27);
  check('for thirty more days nothing moves', keeperOf(silent) === alma.id && lettersTo(ADRIAN, start).length === 2);
  await passDays(4);
  check('then it passes by itself', keeperOf(silent) === elin.id, `day ${days - from}`);
  check('everyone is told once', [alma, home, partner, elin].every((who) => lettersTo(who, start).filter((l) => /You are the keeper of|has a new keeper/.test(l.subject)).length === 1));
  const lineage = rows("SELECT COUNT(*) AS n FROM artwork_lineage_events WHERE keeper_piece_id = ? AND event_type = 'transferred'", silent.keeperPieceId)[0].n;
  await passDays(3);
  check('later runs move nothing and write nothing more', keeperOf(silent) === elin.id && lineage === 1 && last(elin).days < days);

  part('Adrian answers, or the keeper turns up');
  const settle = await kept('Settled Piece', cora);
  await scan(dario, settle);
  await passDays(31);
  const settled = await answer(last(ADRIAN), 'yes');
  check('Adrian says yes and it passes', settled.json?.done === true && keeperOf(settle) === dario.id, said(settled));
  const back = await kept('Found Piece', cora);
  await scan(dario, back);
  await passDays(31);
  const adriansLetter = last(ADRIAN);
  await look(cora, back);
  check('the keeper opens the piece, and Adrian is no longer asked', (await answer(adriansLetter, 'yes')).status === 404 && keeperOf(back) === cora.id);
  await passDays(32);
  check('they fall silent again, and Adrian is asked again', last(ADRIAN) !== adriansLetter && keeperOf(back) === cora.id);
  await answer(last(ADRIAN), 'no');
  check('Adrian says no and it stays', keeperOf(back) === cora.id && openRequests(back) === 0);

  part('Two people ask for the same piece');
  const two = await kept('Wanted Piece', alma);
  await scan(basil, two);
  days += 5;
  await scan(cora, two);
  const twoStart = letters.length;
  await passDays(63);
  check('silence passes it to the first who asked', keeperOf(two) === basil.id);
  check('the other request is closed', openRequests(two) === 0, `${openRequests(two)} still open`);
  check('and that person is told', lettersTo(cora, twoStart).length >= 1);
  const newKeeperLetters = lettersTo(basil).length;
  await scan(cora, two);
  check('asking again reaches the new keeper', openRequests(two) === 1 && lettersTo(basil).length === newKeeperLetters + 1, `${lettersTo(basil).length - newKeeperLetters} letters`);

  const seen = await kept('Watched Piece', alma);
  await scan(basil, seen);
  days += 5;
  await scan(dario, seen);
  await passDays(20);
  await look(alma, seen);
  const looked = letters.length;
  await passDays(15);
  check('the keeper looking counts for both requests', toAdrianAbout(seen, looked) === 0, `${toAdrianAbout(seen, looked)} letters to Adrian`);

  part('Adrian moves a piece while someone asks for it');
  const moved = await kept('Moved Piece', alma);
  await scan(dario, moved);
  await passDays(29);
  await unlock();
  const version = rows('SELECT steward_version AS v FROM keeper_pieces WHERE id = ?', moved.keeperPieceId)[0].v;
  const movedStart = letters.length;
  const transfer = await post(admin, `/api/admin/maintenance/${moved.keeperPieceId}/actions`, { action: 'transfer_steward', targetEmail: elin.email,
    transferKind: 'gift', reason: 'Rehearsal: Adrian settles it by hand.', idempotencyKey: 'keep-moved', expectedStewardVersion: version });
  check('it moves', transfer.status === 200 && keeperOf(moved) === elin.id, said(transfer));
  check('the request made of the last keeper is closed, and the one who asked is told', openRequests(moved) === 0 && lettersTo(dario, movedStart).length === 1,
    `${openRequests(moved)} open, ${lettersTo(dario, movedStart).length} letters`);
  check('the old keeper, their backup and the new keeper are told', [alma, home, elin].every((who) => lettersTo(who, movedStart).length === 1),
    [alma, home, elin].map((who) => lettersTo(who, movedStart).length).join(' '));
  await passDays(4);
  check('the new keeper does not inherit the days already counted', toAdrianAbout(moved, movedStart) === 0, `${toAdrianAbout(moved, movedStart)} letters to Adrian`);

  part('A letter that does not go out');
  const unsent = await kept('Unsent Piece', cora);
  await scan(basil, unsent);
  refusing.add(basil.email);
  await answer(last(cora), 'yes');
  refusing.delete(basil.email);
  const unsentStart = letters.length;
  await passDays(1);
  check('the new keeper hears the next day instead', keeperOf(unsent) === basil.id && lettersTo(basil, unsentStart).length === 1, `${lettersTo(basil, unsentStart).length} letters`);

  part('A lost email');
  await scan(cora, first);
  await post(null, '/api/keeper/backup-answer', { email: home.email });
  const recovered = await post(null, '/api/keeper/backup-answer', { token: token(last(home)), answer: true });
  check('one tap in the backup inbox makes it the main email', recovered.json?.done === true, said(recovered));
  check('whoever was signed in is out', (await call(alma, 'GET', '/api/keeper/backup-email')).status === 401);
  const reset = await post(null, '/api/auth/sign-in/email', { email: alma.email, password: PASSWORD });
  check('the old address and password no longer open it', reset.status >= 400, String(reset.status));
  check('the piece is still theirs', keeperOf(first) === alma.id && rows('SELECT email FROM user WHERE id = ?', alma.id)[0].email === home.email);
  const lostStart = letters.length;
  await passDays(8);
  const aboutFirst = (who) => lettersTo(who, lostStart).filter((letter) => letter.subject.startsWith(first.title)).length;
  check('letters about the open request now go there', aboutFirst(home) === 1 && lettersTo(alma, lostStart).length === 0, `${aboutFirst(home)} there, ${lettersTo(alma, lostStart).length} to the old address`);

  part('The registry backup, after all of this');
  await issue('Unkept Piece'); // copies/rehearse.mjs wants one practice piece nobody keeps
  await unlock();
  const exported = await call(admin, 'GET', '/api/admin/registry-recovery-export');
  check('it can still be made', exported.status === 200, said(exported));
  if (exported.status === 200) {
    writeFileSync(path.join(ROOT, 'registry-recovery.json'), exported.text);
    writeFileSync(path.join(ROOT, 'open-backup.mts'), `
import { readFileSync } from 'node:fs';
import * as archive from '${path.join(REPO, 'utils/registryRecoveryArchive.ts')}';
const open = await archive.decryptPrivateRecoveryExport(JSON.parse(readFileSync(process.argv[2], 'utf8')), { key: process.env.KEY, keyId: 'rehearsal-1' });
console.log(JSON.stringify(Object.keys(open.tables)));`);
    try {
      const tables = JSON.parse(execFileSync(process.execPath, ['--import', 'tsx', path.join(ROOT, 'open-backup.mts'), path.join(ROOT, 'registry-recovery.json')],
        { cwd: REPO, encoding: 'utf8', env: { ...process.env, KEY: secrets.REGISTRY_RECOVERY_EXPORT_KEY } }));
      check('it opens with its key', tables.includes('keeper_pieces'));
      // Tables newer than its fixed list are in the whole copy instead (canon/system/permanence.md).
      const newer = ['keeper_backup_emails', 'piece_invitations', 'piece_gift_words', 'claim_silence_seen', 'claim_second_waits'].filter((t) => !tables.includes(t));
      if (newer.length) console.log(`NOTE  only the whole copy holds: ${newer.join(', ')}`);
    } catch (error) { check('it opens with its key', false, String(error.stderr || error.message).slice(0, 400)); }
  }
}

try {
  await main();
} catch (error) {
  check('the rehearsal ran to its end', false, error.stack);
} finally {
  if (server) process.kill(-server.pid, 'SIGTERM');
  mail.close();
  const trouble = serverLog.split('\n').filter((line) => /error/i.test(line) && !/cloudflare\.com/.test(line));
  if (trouble.length) console.log(`\nThe site itself complained:\n${[...new Set(trouble)].slice(0, 15).join('\n')}`);
  writeFileSync(path.join(ROOT, 'letters.json'), JSON.stringify(letters, null, 2));
  writeFileSync(path.join(ROOT, 'server.log'), serverLog);
  if (process.env.REHEARSAL_KEEP !== '1') rmSync(ROOT, { recursive: true, force: true });
  execFileSync('git', ['worktree', 'prune'], { cwd: REPO });
}
console.log(failures ? `\n${failures} failed` : '\nEverything held.');
process.exit(failures ? 1 : 0);
