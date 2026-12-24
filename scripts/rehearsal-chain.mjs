#!/usr/bin/env node
/**
 * Rehearsal chain: drives the REAL Pages Functions of this repo, through a
 * local `wrangler pages dev` (workerd + a fresh local D1 and R2), from an
 * empty database to a registered, lit, private-by-default piece.
 *
 * Everything is synthetic and local. Nothing here reaches production: no
 * `--remote`, no real email, no real payments, no deploy. Secrets are random
 * per run and written only to a throwaway `.dev.vars` in a temporary git
 * worktree.
 *
 * The `livingLegacy` launch flag is compile-time in the functions bundle. It is
 * flipped ONLY in that throwaway worktree (never in this checkout, never in
 * git); check 0 asserts the checkout still says false.
 *
 * Usage:
 *   node scripts/rehearsal-chain.mjs                 run everything
 *   REHEARSAL_PORT=8791 node scripts/rehearsal-chain.mjs
 *   REHEARSAL_KEEP=1 node scripts/rehearsal-chain.mjs   keep worktree + server dir
 *   REHEARSAL_REPORT=/path/report.json                 where the JSON result goes
 *
 * Exit code 0 only when every check passed. A failed or skipped check is
 * printed as such; nothing is reported as passed that was not run.
 */
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { passingRehearsal, saleRehearsal } from './rehearsal-passing.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.REHEARSAL_PORT || 8791);
const BASE = `http://localhost:${PORT}`;
const ROOT = process.env.REHEARSAL_DIR || '/home/claude/rehearsal-run';
const WORKTREE = path.join(ROOT, 'tree');
const STATE = path.join(ROOT, 'state');
// A copy of the state taken before parts A and B, which the browser walk uses (its rail confirms the newest registered row).
const STATE_REGISTRY = path.join(ROOT, 'state-registry');
const STATIC_DIR = path.join(ROOT, 'static');
const REPORT = process.env.REHEARSAL_REPORT || path.join(ROOT, 'report.json');
const KEEP = process.env.REHEARSAL_KEEP === '1';
const rand = (n = 24) => randomBytes(n).toString('base64url');

const results = [];
function record(id, name, status, detail = '') {
  results.push({ id, name, status, detail });
  const line = `${status.toUpperCase().padEnd(4)} ${id}  ${name}${detail ? `  [${detail}]` : ''}`;
  console.log(line);
}
function check(id, name, condition, detail = '') {
  record(id, name, condition ? 'pass' : 'fail', detail);
  return Boolean(condition);
}

function sh(cmd, args, opts = {}) {
  // wrangler's migration table grows past the 1 MB default buffer, and node then kills it (status 143).
  return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024, ...opts });
}

// ---------------------------------------------------------------- environment

function prepareWorktree() {
  rmSync(ROOT, { recursive: true, force: true });
  try { sh('git', ['worktree', 'prune'], { cwd: REPO }); } catch { /* ignore */ }
  mkdirSync(ROOT, { recursive: true });
  sh('git', ['worktree', 'add', '--detach', WORKTREE, 'HEAD'], { cwd: REPO });
  symlinkSync(path.join(REPO, 'node_modules'), path.join(WORKTREE, 'node_modules'));
  const flags = path.join(WORKTREE, 'launchFlags.ts');
  const text = readFileSync(flags, 'utf8');
  if (!/livingLegacy:\s*false/.test(text)) throw new Error('launchFlags.ts has no livingLegacy: false line');
  writeFileSync(flags, text.replace(/livingLegacy:\s*false/, 'livingLegacy: true'));
  mkdirSync(STATIC_DIR, { recursive: true });
  writeFileSync(path.join(STATIC_DIR, 'index.html'), '<!doctype html><title>rehearsal</title>');
}

const secrets = {
  BETTER_AUTH_SECRET: rand(32),
  BETTER_AUTH_URL: BASE,
  OWNERSHIP_CODE_KEY_V1: randomBytes(32).toString('base64'),
  OWNERSHIP_CODE_ACTIVE_KEY_VERSION: '1',
  REGISTRY_STEP_UP_SECRET: rand(32),
  REGISTRY_RECOVERY_EXPORT_KEY_ID: 'rehearsal-1',
  REGISTRY_RECOVERY_EXPORT_KEY: randomBytes(32).toString('base64'),
  ARTWORK_REGISTRY_ADMIN_ENABLED: 'true',
  ADMIN_EMAILS: 'env-admin@rehearsal.invalid',
};

function writeDevVars() {
  writeFileSync(
    path.join(WORKTREE, '.dev.vars'),
    Object.entries(secrets).map(([k, v]) => `${k}=${v}`).join('\n') + '\n',
  );
}

const wrangler = () => path.join(REPO, 'node_modules/.bin/wrangler');

function applyMigrations() {
  const dir = path.join(WORKTREE, 'migrations');
  const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  let output = '';
  let ok = true;
  try {
    output = sh(wrangler(), ['d1', 'migrations', 'apply', 'DB', '--local', '--persist-to', STATE], {
      cwd: WORKTREE, env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' }, timeout: 600000,
    });
  } catch (error) {
    ok = false;
    output = `${error.stdout || ''}${error.stderr || ''}`;
  }
  const db = localDb();
  let applied = [];
  try { applied = db.prepare('SELECT name FROM d1_migrations ORDER BY id').all().map((r) => r.name); } catch { /* none */ }
  db.close();
  const missing = files.filter((f) => !applied.includes(f));
  check('1', `every migration applied to a fresh local D1 (${applied.length} of ${files.length})`,
    ok && missing.length === 0, missing.length ? `not applied: ${missing.join(', ')}` : `${files.length} files`);
  for (const name of ['052_living_record.sql', '053_piece_lights.sql', '054_staff_members.sql']) {
    check('1', `migration ${name} applied`, applied.includes(name));
  }
  if (!ok) console.log(output.split('\n').filter((l) => /ERROR|error|Failed/.test(l)).slice(0, 10).join('\n'));
  return { files: files.length, applied: applied.length, ok: ok && missing.length === 0 };
}

function localDbPath() {
  const dir = path.join(STATE, 'v3/d1/miniflare-D1DatabaseObject');
  const file = readdirSync(dir).find((f) => f.endsWith('.sqlite') && f !== 'metadata.sqlite');
  if (!file) throw new Error('local D1 file not found');
  return path.join(dir, file);
}
function localDb() {
  const db = new DatabaseSync(localDbPath());
  db.exec('PRAGMA busy_timeout = 8000');
  return db;
}

let server;
let serverLog = '';
async function startServer() {
  server = spawn(wrangler(), [
    'pages', 'dev', STATIC_DIR, '--port', String(PORT), '--persist-to', STATE,
    '--compatibility-date', '2024-09-23', '--compatibility-flag', 'nodejs_compat',
    '--compatibility-flag', 'enable_request_signal',
  ], {
    cwd: WORKTREE,
    env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', (d) => { serverLog += d; });
  server.stderr.on('data', (d) => { serverLog += d; });
  for (let i = 0; i < 180; i += 1) {
    await new Promise((r) => setTimeout(r, 1000));
    try {
      const res = await fetch(`${BASE}/api/atlas`);
      if (res.status > 0) return true;
    } catch { /* not up */ }
  }
  return false;
}
function stopServer() {
  if (server && !server.killed) server.kill('SIGTERM');
}

// ----------------------------------------------------------------------- http

class Actor {
  constructor(label, email, name) {
    this.label = label; this.email = email; this.name = name; this.cookies = new Map();
  }
  cookieHeader() { return [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; '); }
  absorb(res) {
    const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    for (const line of list) {
      const [pair] = line.split(';');
      const eq = pair.indexOf('=');
      const key = pair.slice(0, eq).trim();
      const value = pair.slice(eq + 1).trim();
      if (!value) this.cookies.delete(key); else this.cookies.set(key, value);
    }
  }
}

async function call(actor, method, urlPath, body, extra = {}) {
  const headers = { Origin: BASE, ...(extra.headers || {}) };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (actor && actor.cookies.size) headers.Cookie = actor.cookieHeader();
  const res = await fetch(`${BASE}${urlPath}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: extra.redirect || 'manual',
  });
  if (actor) actor.absorb(res);
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, json, text, headers: res.headers };
}

async function signUp(actor) {
  const password = `${rand(12)}Aa1!`;
  const res = await call(actor, 'POST', '/api/auth/sign-up/email', {
    email: actor.email, password, name: actor.name,
  });
  const sync = await call(actor, 'POST', '/api/auth/sync-user', {});
  return { signUp: res.status, sync: sync.status };
}

function markVerified(emails) {
  const db = localDb();
  for (const email of emails) db.prepare('UPDATE user SET emailVerified = 1 WHERE email = ?').run(email);
  db.close();
}

// -------------------------------------------------------------- the rehearsal

const findIdentity = (state, code) => {
  const hits = [];
  const walk = (value) => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') {
      if (value.publicCode === code) hits.push(value);
      Object.values(value).forEach(walk);
    }
  };
  walk(state);
  return hits;
};

async function main() {
  const startedAt = new Date().toISOString();

  // 0. the committed flag stays false
  const committedFlags = readFileSync(path.join(REPO, 'launchFlags.ts'), 'utf8');
  check('0', 'launchFlags.ts in this checkout still has livingLegacy: false',
    /livingLegacy:\s*false/.test(committedFlags));

  prepareWorktree();
  writeDevVars();

  // 1. migrations
  const migrations = applyMigrations();
  if (!migrations.ok) throw new Error('migrations did not all apply; stopping');

  const up = await startServer();
  if (!check('S', 'local wrangler pages dev (workerd, local D1 + R2) started', up)) {
    throw new Error('server did not start');
  }

  // actors
  const admin = new Actor('env admin', 'env-admin@rehearsal.invalid', 'Rehearsal Env Admin');
  const tableAdmin = new Actor('table admin', 'table-admin@rehearsal.invalid', 'Rehearsal Table Admin');
  const worker = new Actor('worker', 'worker@rehearsal.invalid', 'Rehearsal Worker');
  const keeperA = new Actor('keeper A', 'keeper-a@rehearsal.invalid', 'Alma Rehearsal');
  const keeperB = new Actor('claimant B', 'claimant-b@rehearsal.invalid', 'Basil Rehearsal');
  const keeperC = new Actor('keeper C (plateless piece)', 'keeper-c@rehearsal.invalid', 'Cora Rehearsal');
  const anon = new Actor('anonymous', '', '');
  const signUps = {};
  for (const actor of [admin, tableAdmin, worker, keeperA, keeperB, keeperC]) signUps[actor.label] = await signUp(actor);
  markVerified([admin, tableAdmin, worker, keeperA, keeperB, keeperC].map((a) => a.email));
  record('S', 'six synthetic accounts signed up and synced', Object.values(signUps).every((s) => s.signUp === 200 && s.sync === 200) ? 'pass' : 'fail', JSON.stringify(signUps));

  // 2. issue a NON-PRODUCTION identity
  const noUnlock = await call(admin, 'POST', '/api/admin/register-artwork', {
    newArtwork: { id: 'ZZ-900', title: 'x' }, edition: { kind: 'unique' }, idempotencyKey: 'no-unlock',
  });
  check('2', 'issuance refused for a signed-in admin who has not unlocked the registry', noUnlock.status === 403, `status ${noUnlock.status} ${noUnlock.json?.error}`);

  const unlock = await call(admin, 'POST', '/api/admin/registry-unlock', { secret: secrets.REGISTRY_STEP_UP_SECRET });
  const unlockCookie = (unlock.headers.getSetCookie?.() || []).map((l) => l.split(';')[0]).find((l) => l.startsWith('registry_unlock='));
  if (unlockCookie) admin.cookies.set('registry_unlock', unlockCookie.slice('registry_unlock='.length));
  check('2', 'admin registry unlock (env admin + step-up secret)', unlock.status === 200 && Boolean(unlockCookie), `status ${unlock.status}`);

  // A second identity with NO plate (plate_status stays 'legacy'), qualified and
  // bound, first. The registry supports identities without a physical plate.
  const plainBody = {
    newArtwork: { id: 'ZZ-902', title: 'NON-PRODUCTION Plateless Rehearsal Piece', series: 'Rehearsal' },
    edition: { kind: 'unique' },
    idempotencyKey: `rehearsal-${rand(8)}`,
  };
  const plain = await call(admin, 'POST', '/api/admin/register-artwork', plainBody);
  const plainCode = plain.json?.publicCode;
  const plainOwnership = plain.json?.ownershipCode;
  check('2', 'a second identity issued with no plate (ZZ-902)', plain.status === 201 && Boolean(plainCode && plainOwnership), `status ${plain.status} ${plain.json?.error || ''}`);
  const plainCopy = await call(admin, 'GET', `/api/admin/pieces/${plain.json?.keeperPieceId}/backup?kind=identity`);
  const plainQualify = await call(admin, 'POST', `/api/admin/pieces/${plain.json?.keeperPieceId}/verify-recovery`, {
    backupDocument: plainCopy.text, qualificationKind: 'identity',
  });
  check('2', 'plateless identity qualified from its copied identity recovery file', plainQualify.status === 200, `status ${plainQualify.status} ${plainQualify.json?.error || ''}`);
  const plainBind = await call(keeperC, 'POST', '/api/keeper/bind', { publicCode: plainCode, ownershipCode: plainOwnership });
  check('3', 'plateless identity binds its first keeper', plainBind.status === 200 && plainBind.json?.ok === true, `status ${plainBind.status} ${plainBind.json?.error || ''}`);
  const plainLineage = await call(anon, 'GET', `/api/lineage/${plainCode}`);
  const plainRegistry = await call(anon, 'GET', `/api/registry/${plainCode}`);
  const plainAtlas = findIdentity((await call(anon, 'GET', '/api/atlas')).json?.state, plainCode)[0];
  const heldKeys = Object.keys(plainRegistry.json?.identity || {});
  check('F1', 'a held identity with a legacy plate: no public lineage (404, unchanged), but the public record says held, so the anonymous page cannot read it as unclaimed',
    plainLineage.status === 404 && plainRegistry.status === 200 && plainRegistry.json?.identity?.held === true && plainAtlas?.status === 'private',
    `lineage ${plainLineage.status} ${plainLineage.json?.error || ''}; registry held ${plainRegistry.json?.identity?.held}; atlas status ${plainAtlas?.status}`);
  check('F1', 'the public record exposes no keeper id, name, date or place beside held',
    !heldKeys.some((k) => /keeper|claimed|released|user|email|name$/i.test(k) && k !== 'artistName') && ![keeperC.email, keeperC.name, plainOwnership].some((secret) => plainRegistry.text.includes(secret)),
    heldKeys.join(','));
  const plainRow = localDb();
  const plainId = plain.json?.keeperPieceId;
  const plainLegacy = plainRow.prepare('SELECT plate_status FROM keeper_pieces WHERE id = ?').get(plainId);
  check('F1', 'the held identity really is on a legacy plate', plainLegacy?.plate_status === 'legacy', `plate_status ${plainLegacy?.plate_status}`);
  plainRow.prepare('UPDATE keeper_pieces SET released_at = ? WHERE id = ?').run(new Date().toISOString(), plainId);
  const plainReleased = await call(anon, 'GET', `/api/registry/${plainCode}`);
  plainRow.prepare('UPDATE keeper_pieces SET released_at = NULL WHERE id = ?').run(plainId);
  const plainRestored = await call(anon, 'GET', `/api/registry/${plainCode}`);
  plainRow.close();
  check('F1', 'held flips to false when the keeper releases, and back to true when restored (local database edit on the throwaway piece)',
    plainReleased.json?.identity?.held === false && plainRestored.json?.identity?.held === true,
    `released ${plainReleased.json?.identity?.held}; restored ${plainRestored.json?.identity?.held}`);

  const artworkId = 'ZZ-901'; // ids are two or three capitals, a dash, three digits; ZZ is not a real series
  const registerBody = {
    newArtwork: { id: artworkId, title: 'NON-PRODUCTION Rehearsal Piece', series: 'Rehearsal' },
    edition: { kind: 'unique' },
    idempotencyKey: `rehearsal-${rand(8)}`,
  };
  const issued = await call(admin, 'POST', '/api/admin/register-artwork', registerBody);
  const publicCode = issued.json?.publicCode;
  const ownershipCode = issued.json?.ownershipCode;
  check('2', 'identity issued through POST /api/admin/register-artwork',
    issued.status === 201 && /^AR-[A-Z0-9]{8}$/.test(publicCode || '') && typeof ownershipCode === 'string' && ownershipCode.length >= 16,
    `status ${issued.status} ${issued.json?.error || ''} code ${publicCode} backup ${issued.json?.backupStatus} record ${issued.json?.record?.status}`);
  if (!publicCode || !ownershipCode) throw new Error(`issuance failed: ${issued.text.slice(0, 300)}`);
  const keeperPieceId = issued.json.keeperPieceId;
  const codeShape = ownershipCode.replace(/[\s-]/g, '');

  const leak = (label, text, extraSecrets = []) => {
    const bad = [ownershipCode, codeShape, ...extraSecrets].filter((s) => s && text.includes(s));
    return bad.length === 0;
  };

  // The claim path is gated on a passed, current recovery qualification of the
  // identity backup copy (runbook, "First non-production canary" steps 4 to 6).
  const preQualified = await call(keeperA, 'POST', '/api/keeper/bind', { publicCode, ownershipCode });
  check('2', 'before recovery qualification, even the true code cannot bind (409 identity_recovery_not_qualified)',
    preQualified.status === 409 && preQualified.json?.error === 'identity_recovery_not_qualified', `status ${preQualified.status} ${preQualified.json?.error}`);
  const identityCopy = await call(admin, 'GET', `/api/admin/pieces/${keeperPieceId}/backup?kind=identity`);
  check('2', 'encrypted identity recovery copy downloads and carries no plaintext code',
    identityCopy.status === 200 && leak('backup', identityCopy.text), `status ${identityCopy.status} ${identityCopy.text.length} bytes sha ${identityCopy.headers.get('x-backup-sha256')}`);
  const qualifyIdentity = await call(admin, 'POST', `/api/admin/pieces/${keeperPieceId}/verify-recovery`, {
    backupDocument: identityCopy.text, qualificationKind: 'identity',
  });
  check('2', 'verify copied identity recovery file passes (qualification current)',
    qualifyIdentity.status === 200 && qualifyIdentity.json?.qualificationStatus === 'current', `status ${qualifyIdentity.status} ${qualifyIdentity.json?.error || ''}`);
  const prepareAsKeeper = await call(keeperA, 'POST', `/api/admin/pieces/${keeperPieceId}/prepare-plate`, {});
  check('2', 'a non-admin cannot prepare a plate and receives no code (403)',
    prepareAsKeeper.status === 403 && leak('prepare-denied', prepareAsKeeper.text), `status ${prepareAsKeeper.status}`);
  const prepared = await call(admin, 'POST', `/api/admin/pieces/${keeperPieceId}/prepare-plate`, {});
  // This response is admin-only and returns the Ownership Code by design: it is
  // the one moment the code goes onto the underside artwork.
  check('2', 'engraved-plate package prepared by the unlocked admin (201, plate generated, code returned to admin only)',
    prepared.status === 201 && prepared.json?.plateStatus === 'generated' && prepared.json?.ownershipCode === ownershipCode,
    `status ${prepared.status} ${prepared.json?.error || ''}`);
  const plateCopy = await call(admin, 'GET', `/api/admin/pieces/${keeperPieceId}/backup?kind=plate`);
  const qualifyPlate = await call(admin, 'POST', `/api/admin/pieces/${keeperPieceId}/verify-recovery`, {
    backupDocument: plateCopy.text, qualificationKind: 'plate',
  });
  check('2', 'verify copied plate recovery file passes (qualification current)',
    plateCopy.status === 200 && qualifyPlate.status === 200 && qualifyPlate.json?.qualificationStatus === 'current',
    `copy ${plateCopy.status} verify ${qualifyPlate.status} ${qualifyPlate.json?.error || ''}`);


  const genLineage = await call(anon, 'GET', `/api/lineage/${publicCode}`);
  const genRegistry = await call(anon, 'GET', `/api/registry/${publicCode}`);
  check('F2', 'generated plate, no keeper yet: no public lineage and held is false (the piece is genuinely unclaimed)',
    genLineage.status === 404 && genRegistry.json?.identity?.plateStatus === 'generated' && genRegistry.json?.identity?.held === false,
    `lineage ${genLineage.status}; plateStatus ${genRegistry.json?.identity?.plateStatus}; held ${genRegistry.json?.identity?.held}`);

  // 7a. QR before registration of a keeper
  const qrBefore = await call(anon, 'GET', `/qr/${publicCode}`);
  const locBefore = qrBefore.headers.get('location') || '';
  check('7', 'QR /qr/:code resolves exact artwork and edition before any keeper (302)',
    qrBefore.status === 302 && locBefore.includes(`/works/${artworkId}`) && locBefore.includes(`instance=${publicCode}`), locBefore);
  const qrBogus = await call(anon, 'GET', '/qr/AR-ZZZZZZZZ');
  check('7', 'QR for an unissued AR- code leads to the "Work Not Found" page (#240)',
    qrBogus.status === 302 && (qrBogus.headers.get('location') || '').endsWith('/works/AR-ZZZZZZZZ?ref=qr'), `status ${qrBogus.status}`);
  const regBefore = await call(anon, 'GET', `/api/registry/${publicCode}`);
  check('7', 'public registry record resolves the same artwork and edition',
    regBefore.status === 200 && regBefore.json?.identity?.artworkId === artworkId && regBefore.json?.identity?.publicCode === publicCode,
    `status ${regBefore.status} ${JSON.stringify(regBefore.json?.identity || {}).slice(0, 200)}`);

  // 3. keeper registration
  const flagOn = await call(anon, 'POST', '/api/keeper/bind', {});
  check('3', 'keeper API is live with the flag on at runtime (401 for anonymous, not 404)', flagOn.status === 401, `status ${flagOn.status}`);

  const wrongCode = await call(keeperA, 'POST', '/api/keeper/bind', { publicCode, ownershipCode: '9999 9999 9999 9999' });
  check('3', 'wrong Ownership Code is refused (403 code_mismatch)', wrongCode.status === 403 && wrongCode.json?.error === 'code_mismatch', `status ${wrongCode.status} ${wrongCode.json?.error}`);
  const unknownPiece = await call(keeperA, 'POST', '/api/keeper/bind', { publicCode: 'AR-ZZZZZZZZ', ownershipCode });
  check('3', 'unregistered public code is refused (404 not_registered)', unknownPiece.status === 404 && unknownPiece.json?.error === 'not_registered', `status ${unknownPiece.status} ${unknownPiece.json?.error}`);
  const pieceBeforeBind = await call(keeperA, 'GET', `/api/keeper/piece?publicCode=${publicCode}`);
  check('3', 'piece reads as not kept before the bind', pieceBeforeBind.json?.kept === false, JSON.stringify(pieceBeforeBind.json));

  const firstBind = await call(keeperA, 'POST', '/api/keeper/bind', { publicCode, ownershipCode });
  check('3', 'correct code binds the first keeper (200 ok, keeper present)',
    firstBind.status === 200 && firstBind.json?.ok === true && firstBind.json?.keeper?.pieceId === artworkId,
    `status ${firstBind.status} ${firstBind.text.slice(0, 200)}`);
  check('3', 'bind response never echoes the Ownership Code', leak('bind', firstBind.text));
  const genHeldLineage = await call(anon, 'GET', `/api/lineage/${publicCode}`);
  const genHeldRegistry = await call(anon, 'GET', `/api/registry/${publicCode}`);
  check('F2', 'generated, not yet activated plate that a keeper holds: lineage still 404, but the public record says held, so it is not presented as unclaimed',
    genHeldLineage.status === 404 && genHeldRegistry.json?.identity?.plateStatus === 'generated' && genHeldRegistry.json?.identity?.held === true,
    `lineage ${genHeldLineage.status}; plateStatus ${genHeldRegistry.json?.identity?.plateStatus}; held ${genHeldRegistry.json?.identity?.held}`);

  const retryBind = await call(keeperA, 'POST', '/api/keeper/bind', { publicCode, ownershipCode });
  check('3', 'safe retry: same keeper binds again, idempotent with the same claimedAt',
    retryBind.status === 200 && retryBind.json?.keeper?.claimedAt === firstBind.json?.keeper?.claimedAt,
    `status ${retryBind.status}`);

  const reRegister = await call(admin, 'POST', '/api/admin/register-artwork', registerBody);
  check('3', 'safe retry: same idempotency key replays the same identity inside the active unlock (200 active-unlock-replay, same codes)',
    reRegister.status === 200 && reRegister.json?.publicCode === publicCode && reRegister.json?.ownershipCode === ownershipCode
      && reRegister.json?.codeAccess === 'active-unlock-replay',
    `status ${reRegister.status} codeAccess ${reRegister.json?.codeAccess} ${reRegister.json?.error || ''}`);
  const lockedAdmin = new Actor('admin without unlock', admin.email, admin.name);
  lockedAdmin.cookies = new Map([...admin.cookies].filter(([k]) => k !== 'registry_unlock'));
  const replayLocked = await call(lockedAdmin, 'POST', '/api/admin/register-artwork', registerBody);
  check('3', 'safe retry without the unlock reveals nothing (403 registry_locked, no code in body)',
    replayLocked.status === 403 && leak('replay', replayLocked.text), `status ${replayLocked.status} ${replayLocked.json?.error}`);
  const registerAgain = await call(admin, 'POST', '/api/admin/register-artwork', { ...registerBody, idempotencyKey: `rehearsal-${rand(8)}` });
  check('3', 'already-registered piece: a second issuance of the same unique edition is refused (409)',
    registerAgain.status === 409, `status ${registerAgain.status} ${registerAgain.json?.error}`);

  const wrongB = await call(keeperB, 'POST', '/api/keeper/bind', { publicCode, ownershipCode: '9999 9999 9999 9999' });
  check('3', 'second person with a wrong code is refused (403)', wrongB.status === 403, `status ${wrongB.status} ${wrongB.json?.error}`);
  const claimB = await call(keeperB, 'POST', '/api/keeper/bind', { publicCode, ownershipCode });
  check('3', 'second person with the right code does not take the piece (contested, 202)',
    claimB.status === 202, `status ${claimB.status} ${claimB.text.slice(0, 200)}`);
  const pieceAfterB = await call(keeperA, 'GET', `/api/keeper/piece?publicCode=${publicCode}`);
  const pieceAsB = await call(keeperB, 'GET', `/api/keeper/piece?publicCode=${publicCode}`);
  check('3', 'steward unchanged after the contested attempt (A still byYou, B not)',
    pieceAfterB.json?.byYou === true && pieceAsB.json?.byYou === false, `A ${pieceAfterB.json?.byYou} B ${pieceAsB.json?.byYou}`);
  const claimBAgain = await call(keeperB, 'POST', '/api/keeper/bind', { publicCode, ownershipCode });
  check('3', 'safe retry of the contested claim does not create a second claim or take the piece',
    claimBAgain.status === 202 || claimBAgain.status === 200 || claimBAgain.status === 429, `status ${claimBAgain.status}`);
  const keeperPieceIdForA = pieceAfterB.json?.keeperPieceId;
  check('3', 'keeper piece id matches the issued id', keeperPieceIdForA === keeperPieceId, `${keeperPieceIdForA} vs ${keeperPieceId}`);

  // The four physical confirmations (real metal scan, code match, underside match,
  // attachment and abrasion) are asserted by the script for a synthetic piece; no
  // metal exists. The hashes are the real ones from prepare-plate.
  const activated = await call(admin, 'POST', `/api/admin/pieces/${keeperPieceId}/activate`, {
    realMetalQrScanned: true,
    artworkEditionPublicCodeMatch: true,
    undersideOwnershipCodeMatch: true,
    attachmentAndAbrasionInspected: true,
    frontSha256: prepared.json?.frontSha256,
    undersideSha256: prepared.json?.undersideSha256,
  });
  check('3', 'plate activated by the unlocked admin after qualification (physical confirmations simulated)', activated.status === 200 || activated.status === 201, `status ${activated.status} ${activated.json?.error || ''}`);
  const activeLineage = await call(anon, 'GET', `/api/lineage/${publicCode}`);
  const lineageTypes = (activeLineage.json?.events || []).map((e) => e.eventType);
  check('3', 'once active, public lineage shows the chain: first_bound is public and no private text is in it',
    activeLineage.status === 200 && lineageTypes.includes('first_bound') && leak('lineage', activeLineage.text, [keeperA.email, keeperB.email, keeperA.name]), `events ${lineageTypes.join(',')}`);

  // 7b. after registration
  const qrAfter = await call(anon, 'GET', `/qr/${publicCode}`);
  const locAfter = qrAfter.headers.get('location') || '';
  check('7', 'QR resolves the same artwork and edition after a keeper is bound',
    qrAfter.status === 302 && locAfter === locBefore, locAfter);
  check('7', 'Ownership Code never appears in the QR URL or Location', !locAfter.includes(ownershipCode) && !locAfter.includes(codeShape) && !`/qr/${publicCode}`.includes(codeShape));
  const asB = await call(keeperB, 'GET', `/api/keeper/piece?publicCode=${publicCode}`);
  const asAnon = await call(anon, 'GET', `/api/registry/${publicCode}`);
  const anonKeeper = await call(anon, 'GET', `/api/keeper/piece?publicCode=${publicCode}`);
  check('7', 'Ownership Code absent from every response a non-owner (B, anonymous) can read',
    leak('x', asB.text + asAnon.text + anonKeeper.text + claimB.text + wrongB.text + qrAfter.text));

  // 4. privacy
  const stateKeeper = async () => {
    const atlas = await call(anon, 'GET', '/api/atlas');
    const registry = await call(anon, 'GET', `/api/registry/${publicCode}`);
    const priv = await call(keeperA, 'GET', `/api/collector/privacy?piece=${keeperPieceId}`);
    const identity = findIdentity(atlas.json?.state, publicCode)[0];
    return { atlas, registry, priv, identity };
  };
  const dbSeed = localDb();
  const userRow = dbSeed.prepare('SELECT id FROM users WHERE email = ?').get(keeperA.email);
  dbSeed.prepare(`INSERT OR REPLACE INTO profiles (user_id, birth_date, birth_time, birth_place_label, lat, lng, tz_id, computed_json)
    VALUES (?, '1980-05-17', '08:30', 'Rehearsal Private Birthplace', 12.3456789, 98.7654321, 'UTC', '{}')`).run(userRow.id);
  dbSeed.prepare(`INSERT OR REPLACE INTO collector_curated_cities (id, label, population, active) VALUES ('denpasar-id', 'Denpasar', 700000, 1)`).run();
  dbSeed.close();
  const privateNote = 'PRIVATE-NOTE-MARKER 77 Hidden Lane';
  await call(keeperA, 'PUT', '/api/keeper/piece', { publicCode, currentDisplayLocation: privateNote });

  const secretsToHide = [keeperA.email, keeperB.email, privateNote, '12.3456789', '98.7654321', 'Rehearsal Private Birthplace', 'Hidden Lane'];
  const publicTexts = [];
  const scan = (label, snap, { nameVisible }) => {
    const text = snap.atlas.text + snap.registry.text;
    publicTexts.push(text);
    const hidden = [...secretsToHide, ...(nameVisible ? [] : [keeperA.name, 'Alma'])];
    const found = hidden.filter((s) => text.includes(s));
    const noCode = leak(label, text);
    return { ok: noCode && found.length === 0, found };
  };

  const base = await stateKeeper();
  check('4', 'default privacy: private ring, city off, no name sharing',
    base.priv.json?.ring1?.privateRecord === true && base.priv.json?.ring2?.shareCity === false && base.priv.json?.ring4?.shareName === false,
    JSON.stringify(base.priv.json));
  check('4', 'default public view: identity is private, no city, no placedBy',
    base.identity?.status === 'private' && base.identity?.city === null && !('placedBy' in base.identity), JSON.stringify(base.identity));
  const scanBase = scan('default', base, { nameVisible: false });
  check('4', 'default public responses leak nothing (no email, code, notes, coordinates, name)', scanBase.ok, scanBase.found.join(', '));

  const setPrivacy = (person, piece) => call(keeperA, 'PUT', '/api/collector/privacy', {
    ...(person ? { person } : {}), ...(piece ? { piece: { keeperPieceId, ...piece } } : {}),
  });
  const personOff = { shareDerivedChart: false, shareFace: false, shareName: false, shareIntention: false, shareBusiness: false, shareMission: false };

  // combo 1: private / anonymous
  let r = await setPrivacy(personOff, { shareCity: false, cityId: null });
  let s = await stateKeeper();
  let sc = scan('c1', s, { nameVisible: false });
  check('4', 'combo 1 private/anonymous: status private, no city, no name',
    r.status === 200 && s.identity?.status === 'private' && s.identity.city === null && !('placedBy' in s.identity) && sc.ok, `${r.status} ${sc.found.join(',')}`);

  // combo 2: city / anonymous
  r = await setPrivacy(personOff, { shareCity: true, cityId: 'denpasar-id' });
  s = await stateKeeper();
  sc = scan('c2', s, { nameVisible: false });
  check('4', 'combo 2 city/anonymous: city shown at city grain, no name',
    r.status === 200 && s.identity?.status === 'registered' && s.identity.city?.id === 'denpasar-id' && !('placedBy' in s.identity) && sc.ok,
    `${r.status} ${JSON.stringify(s.identity?.city)} ${sc.found.join(',')}`);
  check('4', 'combo 2 location is the curated city point, not a precise coordinate',
    s.identity?.city && Number(s.identity.city.lat) === -8.65 && Number(s.identity.city.lng) === 115.2167);

  // combo 3: private / name preference
  r = await setPrivacy({ ...personOff, shareName: true }, { shareCity: false, cityId: null });
  s = await stateKeeper();
  sc = scan('c3', s, { nameVisible: false });
  check('4', 'combo 3 private/name preference: an unplaced identity stays private, name nowhere public',
    r.status === 200 && s.identity?.status === 'private' && s.identity.city === null && !('placedBy' in s.identity) && sc.ok, `${r.status} ${sc.found.join(',')}`);

  // combo 4: city / named
  r = await setPrivacy({ ...personOff, shareName: true }, { shareCity: true, cityId: 'denpasar-id' });
  s = await stateKeeper();
  sc = scan('c4', s, { nameVisible: true });
  check('4', 'combo 4 city/named: city plus placedBy with the chosen name, email still hidden',
    r.status === 200 && s.identity?.city?.id === 'denpasar-id' && s.identity?.placedBy === keeperA.name && sc.ok, `${r.status} placedBy ${s.identity?.placedBy} ${sc.found.join(',')}`);
  const registryName = s.registry.text.includes(keeperA.name);
  check('4', 'combo 4 per-piece registry record never carries the name or city', !registryName);

  // withdrawal
  r = await setPrivacy({ ...personOff, shareName: true }, { shareCity: false, cityId: null });
  s = await stateKeeper();
  sc = scan('withdraw', s, { nameVisible: false });
  check('4', 'withdrawing city removes both location and attribution (name still preferred)',
    r.status === 200 && s.identity?.status === 'private' && s.identity.city === null && !('placedBy' in s.identity) && sc.ok, `${r.status} ${sc.found.join(',')}`);
  const histDb = localDb();
  const consentRows = histDb.prepare('SELECT scope FROM collector_consent_history').all().length;
  histDb.close();
  check('4', 'every consent change was recorded in collector_consent_history', consentRows === 5, `${consentRows} rows (combo 1 equals the defaults, so it writes none)`);
  // a non-keeper cannot place the piece
  const hijack = await call(keeperB, 'PUT', '/api/collector/privacy', { piece: { keeperPieceId, shareCity: true, cityId: 'denpasar-id' } });
  check('4', 'a non-keeper cannot change this piece\'s privacy (piece_not_held or profile required)', hijack.status >= 400, `status ${hijack.status} ${hijack.json?.error}`);

  // 5. light
  const now = Date.now();
  const lightDb = localDb();
  lightDb.prepare('INSERT INTO piece_lights (public_code, look_name, colors, updated_at, hidden_at) VALUES (?, ?, ?, ?, NULL)')
    .run(publicCode, 'Rehearsal Dusk', JSON.stringify(['#ff8800', '#220044', '#00ccaa']), now);
  lightDb.close();
  const regL = await call(anon, 'GET', `/api/registry/${publicCode}`);
  const atlasL = await call(anon, 'GET', '/api/atlas');
  const atlasLight = findIdentity(atlasL.json?.state, publicCode)[0]?.light;
  const keeperL = await call(keeperA, 'GET', `/api/keeper/piece?publicCode=${publicCode}`);
  const wantLight = { name: 'Rehearsal Dusk', colors: ['#ff8800', '#220044', '#00ccaa'], updatedAt: now };
  check('5', '/api/registry/:code shows the light', JSON.stringify(regL.json?.light) === JSON.stringify(wantLight), JSON.stringify(regL.json?.light));
  check('5', '/api/atlas shows the light on the identity', JSON.stringify(atlasLight) === JSON.stringify(wantLight), JSON.stringify(atlasLight));
  check('5', 'GET /api/keeper/piece shows the light to its keeper, not hidden',
    keeperL.json?.light?.name === 'Rehearsal Dusk' && keeperL.json?.light?.hidden === false, JSON.stringify(keeperL.json?.light));
  const lightNonKeeper = await call(keeperB, 'GET', `/api/keeper/piece?publicCode=${publicCode}`);
  check('5', 'a non-keeper does not see the light flag on keeper/piece', !('light' in (lightNonKeeper.json || {})));

  const hideByB = await call(keeperB, 'POST', '/api/keeper/light', { publicCode, hidden: true });
  check('5', 'a non-keeper cannot hide the light (403 not_your_piece)', hideByB.status === 403 && hideByB.json?.error === 'not_your_piece', `status ${hideByB.status}`);
  const hideAnon = await call(anon, 'POST', '/api/keeper/light', { publicCode, hidden: true });
  check('5', 'anonymous cannot hide the light (401)', hideAnon.status === 401, `status ${hideAnon.status}`);
  const stillThere = await call(anon, 'GET', `/api/registry/${publicCode}`);
  check('5', 'light still public after the refused attempts', Boolean(stillThere.json?.light));

  const hide = await call(keeperA, 'POST', '/api/keeper/light', { publicCode, hidden: true });
  const regH = await call(anon, 'GET', `/api/registry/${publicCode}`);
  const atlasH = await call(anon, 'GET', '/api/atlas');
  const keeperH = await call(keeperA, 'GET', `/api/keeper/piece?publicCode=${publicCode}`);
  check('5', 'keeper hides the light (200 hidden true)', hide.status === 200 && hide.json?.hidden === true, `status ${hide.status}`);
  check('5', 'hidden light vanishes from /api/registry/:code and /api/atlas',
    !('light' in (regH.json || {})) && findIdentity(atlasH.json?.state, publicCode)[0] && !('light' in findIdentity(atlasH.json?.state, publicCode)[0]));
  check('5', 'keeper still sees the light, marked hidden', keeperH.json?.light?.hidden === true && keeperH.json?.light?.name === 'Rehearsal Dusk');
  const show = await call(keeperA, 'POST', '/api/keeper/light', { publicCode, hidden: false });
  const regS = await call(anon, 'GET', `/api/registry/${publicCode}`);
  check('5', 'keeper shows it again and it returns to the public record', show.status === 200 && regS.json?.light?.name === 'Rehearsal Dusk');
  const noLightCode = await call(keeperA, 'POST', '/api/keeper/light', { publicCode: 'AR-ZZZZZZZZ', hidden: true });
  check('5', 'hiding a light on a plate you do not keep is refused (403)', noLightCode.status === 403, `status ${noLightCode.status}`);

  // 6. staff
  const staffAnon = await call(anon, 'GET', '/api/admin/staff');
  check('6', 'staff API refuses anonymous (401)', staffAnon.status === 401, `status ${staffAnon.status}`);
  const staffNonAdmin = await call(keeperA, 'GET', '/api/admin/staff');
  check('6', 'staff API refuses a signed-in non-admin (403)', staffNonAdmin.status === 403, `status ${staffNonAdmin.status}`);
  const staffList0 = await call(admin, 'GET', '/api/admin/staff');
  check('6', 'env admin lists staff: fixed entries from ADMIN_EMAILS, no table rows yet',
    staffList0.status === 200 && staffList0.json?.fixed?.includes(admin.email) && staffList0.json?.staff?.length === 0, JSON.stringify(staffList0.json));
  const tableBefore = await call(tableAdmin, 'GET', '/api/admin/staff');
  check('6', 'before being added, the future table admin has no admin access (403)', tableBefore.status === 403, `status ${tableBefore.status}`);
  const addT = await call(admin, 'POST', '/api/admin/staff', { email: tableAdmin.email, role: 'admin' });
  const addW = await call(admin, 'POST', '/api/admin/staff', { email: worker.email, role: 'worker' });
  check('6', 'env admin adds a table admin and a worker', addT.status === 200 && addW.status === 200 && addW.json?.staff?.length === 2, `${addT.status} ${addW.status}`);
  const badRole = await call(admin, 'POST', '/api/admin/staff', { email: 'x@rehearsal.invalid', role: 'owner' });
  const badEmail = await call(admin, 'POST', '/api/admin/staff', { email: 'not-an-email', role: 'admin' });
  check('6', 'invalid role and invalid email are rejected (400)', badRole.status === 400 && badEmail.status === 400, `${badRole.status} ${badEmail.status}`);
  const tableList = await call(tableAdmin, 'GET', '/api/admin/staff');
  check('6', 'the table admin (no ADMIN_EMAILS entry) now lists staff on this same database', tableList.status === 200 && tableList.json?.staff?.length === 2, `status ${tableList.status}`);
  const workerList = await call(worker, 'GET', '/api/admin/staff');
  check('6', 'a worker row grants nothing in this admin (403)', workerList.status === 403, `status ${workerList.status}`);
  const selfRemove = await call(tableAdmin, 'DELETE', '/api/admin/staff', { email: tableAdmin.email });
  check('6', 'a table admin cannot remove themselves (409 would_lock_yourself_out)', selfRemove.status === 409, `status ${selfRemove.status}`);
  const selfDemote = await call(tableAdmin, 'POST', '/api/admin/staff', { email: tableAdmin.email, role: 'worker' });
  check('6', 'a table admin cannot demote themselves (409)', selfDemote.status === 409, `status ${selfDemote.status}`);
  const removeW = await call(tableAdmin, 'DELETE', '/api/admin/staff', { email: worker.email });
  check('6', 'table admin removes the worker; list shrinks', removeW.status === 200 && removeW.json?.staff?.length === 1, `status ${removeW.status}`);
  const removeMissing = await call(admin, 'DELETE', '/api/admin/staff', { email: worker.email });
  check('6', 'removing someone already removed is 404', removeMissing.status === 404, `status ${removeMissing.status}`);
  const removeT = await call(admin, 'DELETE', '/api/admin/staff', { email: tableAdmin.email });
  const tableAfter = await call(tableAdmin, 'GET', '/api/admin/staff');
  check('6', 'env admin removes the table admin; their access ends at once (403)', removeT.status === 200 && tableAfter.status === 403, `${removeT.status} ${tableAfter.status}`);
  const rowKept = localDb();
  const kept = rowKept.prepare('SELECT removed_at FROM staff_members WHERE email = ?').get(tableAdmin.email);
  rowKept.close();
  check('6', 'removal keeps the row and stamps removed_at', Boolean(kept?.removed_at));

  // The browser walk (scripts/rehearsal-browser.mjs) confirms the newest registered row and expects the
  // piece of checks 2 to 7, so keep a copy of the state as it is here, before parts A and B add newer pieces.
  stopServer();
  await new Promise((resolve) => { if (server.exitCode !== null) resolve(); else { server.once('exit', resolve); setTimeout(resolve, 20000); } });
  cpSync(STATE, STATE_REGISTRY, { recursive: true });
  const up2 = await startServer();
  check('S', 'server restarted after copying the registry state for the browser walk', up2);

  // Parts A and B: passing a piece, and a practice sale through to the registry.
  const bag = {
    call, Actor, check, record, rand, secrets, admin, anon, keeperA, keeperB, keeperC,
    plain: { publicCode: plainCode, keeperPieceId: plain.json?.keeperPieceId },
    mainPublicCode: publicCode, BASE, signUp, markVerified, localDb, dbAll, findIdentity,
    dbPath: localDbPath, crossSite,
    issueQualified: (id, title, edition) => issueQualified(admin, id, title, edition),
    activatePlate: (kp) => activatePlate(admin, kp),
  };
  const passing = await passingRehearsal(bag);
  const sale = await saleRehearsal(bag);

  // 7c. final sweep: the code never in the server log, never in the db in clear text
  check('7', 'Ownership Code absent from the server log of the whole run', !serverLog.includes(ownershipCode) && !serverLog.includes(codeShape));
  const finalDb = localDb();
  const tables = finalDb.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((t) => t.name);
  let clearTextHits = [];
  for (const table of tables) {
    try {
      const rowsAll = finalDb.prepare(`SELECT * FROM "${table}"`).all();
      if (JSON.stringify(rowsAll).includes(ownershipCode) || JSON.stringify(rowsAll).includes(codeShape)) clearTextHits.push(table);
    } catch { /* virtual or unreadable */ }
  }
  finalDb.close();
  check('7', 'Ownership Code stored in no table in clear text (verifier and encrypted envelope only)', clearTextHits.length === 0, clearTextHits.join(', '));

  // 8. Bringing it back, on the real D1: it allows far less in one query than the SQLite the unit tests run on.
  const recovery = await call(admin, 'GET', '/api/admin/registry-recovery-export');
  check('8', 'the private recovery file is made, locked, with no code readable in it',
    recovery.status === 200 && Boolean(recovery.json?.ciphertext) && !recovery.text.includes(ownershipCode), `status ${recovery.status} ${recovery.json?.error || ''}`);
  const rebuilt = await call(admin, 'POST', '/api/admin/records/rebuild', {});
  check('8', "every piece's record can be made again",
    rebuilt.status === 200 && rebuilt.json?.failed === 0 && rebuilt.json?.total > 0, `status ${rebuilt.status} total ${rebuilt.json?.total} failed ${rebuilt.json?.failed}`);

  // 9. Someone trying again and again to sign in.
  const tries = [];
  for (let i = 0; i < 12; i += 1) {
    tries.push((await call(null, 'POST', '/api/auth/sign-in/email', { email: 'nobody@example.test', password: `wrong password ${i}` })).status);
  }
  check('9', 'ten wrong passwords, then a wait (429)', tries.slice(0, 10).every((status) => status === 401) && tries.slice(10).every((status) => status === 429), tries.join(' '));

  return { startedAt, publicCode, keeperPieceId, passing, sale, dbPath: localDbPath() };
}


// ------------------------------------------------ helpers for parts A and B

const dbAll = (sql, ...args) => {
  const db = localDb();
  try { return db.prepare(sql).all(...args); } finally { db.close(); }
};

/** Issue a synthetic identity through the real API and qualify its identity recovery copy. */
async function issueQualified(admin, artworkId, title, edition = { kind: 'unique' }) {
  const issued = await call(admin, 'POST', '/api/admin/register-artwork', {
    newArtwork: { id: artworkId, title, series: 'Rehearsal' }, edition, idempotencyKey: `rehearsal-${rand(8)}`,
  });
  const keeperPieceId = issued.json?.keeperPieceId;
  const copy = await call(admin, 'GET', `/api/admin/pieces/${keeperPieceId}/backup?kind=identity`);
  const qualified = await call(admin, 'POST', `/api/admin/pieces/${keeperPieceId}/verify-recovery`, {
    backupDocument: copy.text, qualificationKind: 'identity',
  });
  check('H', `${artworkId} issued (${issued.status}) and identity recovery qualified (${qualified.status})`,
    issued.status === 201 && qualified.status === 200, `${issued.json?.error || ''} ${qualified.json?.error || ''}`);
  return {
    publicCode: issued.json?.publicCode, ownershipCode: issued.json?.ownershipCode, keeperPieceId,
    qualified: qualified.status === 200,
  };
}

/** Prepare, qualify and activate the plate of an issued identity (physical confirmations simulated). */
async function activatePlate(admin, keeperPieceId) {
  const prepared = await call(admin, 'POST', `/api/admin/pieces/${keeperPieceId}/prepare-plate`, {});
  const copy = await call(admin, 'GET', `/api/admin/pieces/${keeperPieceId}/backup?kind=plate`);
  const verified = await call(admin, 'POST', `/api/admin/pieces/${keeperPieceId}/verify-recovery`, {
    backupDocument: copy.text, qualificationKind: 'plate',
  });
  const activated = await call(admin, 'POST', `/api/admin/pieces/${keeperPieceId}/activate`, {
    realMetalQrScanned: true, artworkEditionPublicCodeMatch: true, undersideOwnershipCodeMatch: true,
    attachmentAndAbrasionInspected: true, frontSha256: prepared.json?.frontSha256, undersideSha256: prepared.json?.undersideSha256,
  });
  check('H', 'plate prepared, qualified and activated', prepared.status === 201 && verified.status === 200 && activated.status < 300,
    `${prepared.status} ${verified.status} ${activated.status}`);
}

/**
 * Run the cross-site rehearsal (scripts/rehearsal-cross-site.mjs) against the live local database
 * and server. It reads the Lightweaver and Mandala Codes repositories and skips itself when absent.
 */
async function crossSite(phase, manifest) {
  const manifestPath = path.join(ROOT, 'cross-site-manifest.json');
  writeFileSync(manifestPath, JSON.stringify(manifest));
  let out = '';
  try {
    out = sh(process.execPath, ['--import', 'tsx', path.join(REPO, 'scripts/rehearsal-cross-site.mjs'), phase, manifestPath], {
      cwd: REPO, timeout: 180000,
    });
  } catch (error) {
    record('XS', `cross-site phase ${phase}`, 'fail', String(error.stderr || error.message).split('\n').slice(-6).join(' | ').slice(0, 400));
    return;
  }
  const last = out.trim().split('\n').filter(Boolean).pop() || '[]';
  let list = [];
  try { list = JSON.parse(last); } catch { record('XS', `cross-site phase ${phase} output unreadable`, 'fail', last.slice(0, 200)); return; }
  for (const item of list) record(item.id, item.name, item.status, item.detail || '');
}

let meta = {};
let fatal = null;
try {
  meta = await main();
} catch (error) {
  fatal = error;
  record('X', `run stopped early: ${error.message}`, 'fail');
} finally {
  stopServer();
  const summary = {
    meta,
    fatal: fatal ? String(fatal.message) : null,
    counts: results.reduce((acc, r) => { acc[r.status] = (acc[r.status] || 0) + 1; return acc; }, {}),
    results,
  };
  mkdirSync(path.dirname(REPORT), { recursive: true });
  writeFileSync(REPORT, JSON.stringify(summary, null, 2));
  try { writeFileSync(path.join(ROOT, 'server.log'), serverLog); } catch { /* ignore */ }
  if (!KEEP) {
    try { sh('git', ['worktree', 'remove', '--force', WORKTREE], { cwd: REPO }); } catch { /* ignore */ }
  }
  console.log(`\n${JSON.stringify(summary.counts)}  report: ${REPORT}`);
  if (existsSync(STATE)) console.log(`local database: ${meta.dbPath || STATE}`);
  process.exit(results.some((r) => r.status === 'fail') ? 1 : 0);
}
