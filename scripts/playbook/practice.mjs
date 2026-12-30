/**
 * A practice copy of version 2, for walking the playbook's journeys.
 *
 * The real screens and the real Pages Functions, on this computer only: a
 * throwaway git worktree, an empty local database, made-up people. Letters go
 * to a pretend mail service that keeps them. Both keeper switches are turned on
 * in the worktree and nowhere else. Nothing reaches the live site.
 */
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ROOT = process.env.PLAYBOOK_DIR || '/tmp/playbook-practice';
const TREE = path.join(ROOT, 'tree');
const STATE = path.join(ROOT, 'state');
const PORT = Number(process.env.PLAYBOOK_PORT || 8821);
const MAIL_PORT = PORT + 1;
export const BASE = `http://localhost:${PORT}`;
const bin = (name) => path.join(REPO, 'node_modules/.bin', name);
const quiet = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1' };
const secret = () => randomBytes(32).toString('base64');

const secrets = {
  BETTER_AUTH_SECRET: secret(), BETTER_AUTH_URL: BASE, PUBLIC_SITE_URL: BASE,
  OWNERSHIP_CODE_KEY_V1: secret(), OWNERSHIP_CODE_ACTIVE_KEY_VERSION: '1',
  REGISTRY_STEP_UP_SECRET: randomBytes(32).toString('base64url'),
  REGISTRY_RECOVERY_EXPORT_KEY_ID: 'practice-1', REGISTRY_RECOVERY_EXPORT_KEY: secret(),
  ARTWORK_REGISTRY_ADMIN_ENABLED: 'true', ADMIN_EMAILS: 'studio@practice.invalid',
  VITE_ART_EXPERIENCE: '1', RESEND_API_KEY: 'practice-only', LETTER_TEST_RECIPIENTS: 'sam@practice.invalid,maya@practice.invalid,mara@practice.invalid', COLLECTOR_LETTERS_SERVICE_KEY: randomBytes(32).toString('hex'),
};

/** Lets one request happen some days from now, so a walk can wait sixty days in a moment. Per request: walks run side by side. */
const CLOCK = `import { AsyncLocalStorage } from 'node:async_hooks';
const later = new AsyncLocalStorage();
const Today = Date;
globalThis.Date = class extends Today {
  constructor(...given) { if (given.length) super(...given); else super(Today.now() + (later.getStore() ?? 0)); }
  static now() { return Today.now() + (later.getStore() ?? 0); }
};
export const onRequest = (context) => later.run(Number(context.request.headers.get('x-practice-days') || 0) * 86400000, () => answer(context));
`;

function change(file, from, to) {
  const at = path.join(TREE, file);
  const text = readFileSync(at, 'utf8');
  if (!text.includes(from)) throw new Error(`${file} no longer holds: ${from}`);
  writeFileSync(at, text.replaceAll(from, to));
}

function build() {
  rmSync(ROOT, { recursive: true, force: true });
  execFileSync('git', ['worktree', 'prune'], { cwd: REPO });
  mkdirSync(ROOT, { recursive: true });
  execFileSync('git', ['worktree', 'add', '--detach', TREE, 'HEAD'], { cwd: REPO, stdio: 'ignore' });
  symlinkSync(path.join(REPO, 'node_modules'), path.join(TREE, 'node_modules'));
  change('launchFlags.ts', 'livingLegacy: false', 'livingLegacy: true');
  change('launchFlags.ts', 'pieceIsKey: false', 'pieceIsKey: true');
  for (const dir of ['functions', 'lib']) {
    for (const name of readdirSync(path.join(TREE, dir), { recursive: true })) {
      if (!name.endsWith('.js')) continue;
      const file = path.join(TREE, dir, name);
      const text = readFileSync(file, 'utf8');
      if (text.includes('https://api.resend.com')) writeFileSync(file, text.replaceAll('https://api.resend.com', `http://localhost:${MAIL_PORT}`));
    }
  }
  change('functions/api/_middleware.js', 'export async function onRequest(', `${CLOCK}async function answer(`);
  writeFileSync(path.join(TREE, '.dev.vars'), `${Object.entries(secrets).map(([k, v]) => `${k}=${v}`).join('\n')}\n`);
  execFileSync(bin('vite'), ['build'], { cwd: TREE, env: { ...quiet, VITE_ART_EXPERIENCE: '1' }, stdio: 'pipe', maxBuffer: 1e8 });
}

export const letters = [];

/** Start the practice site with an empty database. PLAYBOOK_REUSE=1 keeps the last build. */
export async function open() {
  if (!(process.env.PLAYBOOK_REUSE === '1' && existsSync(path.join(TREE, 'dist')))) build();
  else Object.assign(secrets, Object.fromEntries(readFileSync(path.join(TREE, '.dev.vars'), 'utf8').split('\n').filter(Boolean)
    .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)])));
  rmSync(STATE, { recursive: true, force: true });
  execFileSync(bin('wrangler'), ['d1', 'migrations', 'apply', 'DB', '--local', '--persist-to', STATE], { cwd: TREE, env: quiet, stdio: 'pipe', maxBuffer: 1e8 });
  const mail = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    const letter = JSON.parse(body);
    letters.push({ ...letter, to: [letter.to].flat()[0] });
    response.writeHead(200, { 'Content-Type': 'application/json' }).end('{}');
  });
  await new Promise((resolve) => { mail.listen(MAIL_PORT, resolve); });
  const server = spawn(bin('wrangler'), ['pages', 'dev', 'dist', '--port', String(PORT), '--persist-to', STATE,
    '--compatibility-date', '2024-09-23', '--compatibility-flag', 'nodejs_compat', '--compatibility-flag', 'enable_request_signal'],
  { cwd: TREE, env: quiet, detached: true, stdio: 'ignore' });
  const close = () => { try { process.kill(-server.pid); } catch { /* gone */ } mail.close(); mail.closeAllConnections?.(); };
  for (let i = 0; i < 120; i += 1) {
    await new Promise((resolve) => { setTimeout(resolve, 1000); });
    try { if ((await fetch(`${BASE}/api/atlas`)).ok) return { close }; } catch { /* not up yet */ }
  }
  close();
  throw new Error('the practice site did not start');
}

function inDatabase(sql, ...values) {
  const dir = path.join(STATE, 'v3/d1/miniflare-D1DatabaseObject');
  const db = new DatabaseSync(path.join(dir, readdirSync(dir).find((f) => f.endsWith('.sqlite') && f !== 'metadata.sqlite')));
  db.exec('PRAGMA busy_timeout = 8000');
  db.prepare(sql).run(...values);
  db.close();
}
const verified = (email) => inDatabase('UPDATE user SET emailVerified = 1 WHERE email = ?', email);
/** What Lightweaver writes when a piece's lights are first set. */
const lit = (piece, look, colors) => inDatabase('INSERT INTO piece_lights (public_code, look_name, colors, updated_at) VALUES (?, ?, ?, ?)', piece.publicCode, look, JSON.stringify(colors), Date.now());

/** The studio, signed in once with its registry open. `state` lets a page be opened as the studio. */
export async function openStudio(browser) {
  const context = await browser.newContext();
  const send = async (url, data, method = 'post') => {
    const answer = await context.request[method](`${BASE}${url}`, { headers: { Origin: BASE }, data });
    if (!answer.ok()) throw new Error(`${url}: ${answer.status()} ${(await answer.text()).slice(0, 200)}`);
    return answer.json().catch(() => null);
  };
  const read = async (url) => {
    const answer = await context.request.get(`${BASE}${url}`);
    if (!answer.ok()) throw new Error(`${url}: ${answer.status()}`);
    return answer.json();
  };
  const who = { email: secrets.ADMIN_EMAILS, password: 'Practice-word-77' };
  await send('/api/auth/sign-up/email', { ...who, name: 'Practice studio' }).catch(() => {});
  verified(who.email);
  await send('/api/auth/sign-in/email', who);
  await send('/api/auth/sync-user', {});
  await send('/api/admin/registry-unlock', { secret: secrets.REGISTRY_STEP_UP_SECRET });
  /** Registers one real work from the catalogue and proves its record can be recovered. */
  const register = async (artworkId) => {
    const piece = await send('/api/admin/register-artwork', { artworkId, edition: { kind: 'unique' }, idempotencyKey: `playbook-${randomBytes(6).toString('hex')}` });
    const copy = await context.request.get(`${BASE}/api/admin/pieces/${piece.keeperPieceId}/backup?kind=identity`);
    await send(`/api/admin/pieces/${piece.keeperPieceId}/verify-recovery`, { backupDocument: await copy.text(), qualificationKind: 'identity' });
    return piece;
  };
  /** The site's daily run, on every day from one to the other. */
  const days = async (from, to) => {
    for (let day = from; day <= to; day += 1) {
      const answer = await context.request.post(`${BASE}/api/collector/letters-runner`, {
        headers: { 'x-practice-days': String(day), 'X-Collector-Letters-Key': secrets.COLLECTOR_LETTERS_SERVICE_KEY }, data: {},
      });
      if (!answer.ok()) throw new Error(`the daily run on day ${day}: ${answer.status()} ${await answer.text()}`);
    }
  };
  return { send, read, register, lit, days, state: () => context.storageState() };
}
