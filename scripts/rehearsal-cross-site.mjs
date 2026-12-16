#!/usr/bin/env node
/**
 * CROSS-SITE REHEARSAL (needs the other two repositories present).
 *
 * Runs the real code of the other two sites against the rehearsal's local
 * SQLite file, through a small D1-shaped shim (node:sqlite):
 *
 *   L  Lightweaver (LED-Programming, lightweaver/functions/api/library/_shared):
 *        registryKeepers.js, registryPlates.js, registryStaff.js, registryLight.js
 *   M  Mandala Codes (functions/api/account/pieces.js, "Your pieces")
 *
 * Both are read from `origin/main` of the local clones with `git show`
 * (nothing is checked out, nothing in those repositories is edited) and copied
 * under the rehearsal run directory. Two substitutions, both named in the
 * results: Lightweaver's artworks.js is replaced by a stub holding its real
 * REGISTRY_CODE line (the real file pulls in the Studio's project model), and
 * Mandala Codes' sign-in module is replaced by a stub that trusts a header
 * (the real one verifies a Better Auth session, which belongs to the other
 * site's runtime). Everything else is the other repository's own code.
 *
 * It is driven by scripts/rehearsal-chain.mjs, which calls it in three phases
 * while the local server is up, so the "after" reads come from a database the
 * real passing endpoint just changed:
 *
 *   node --import tsx scripts/rehearsal-cross-site.mjs <seed|before|after> <manifest.json>
 *
 * The last line of stdout is a JSON array of { id, name, status, detail }.
 * When a repository is absent the checks of that site are reported "not run"
 * and the script exits 0. Writes go to the rehearsal's local database only
 * (one row in piece_lights, through the lighting site's own writer).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const LIGHTWEAVER_REPO = process.env.REHEARSAL_LIGHTWEAVER_REPO || '/home/claude/LED-Programming';
const MANDALA_REPO = process.env.REHEARSAL_MANDALA_REPO || '/home/claude/mandalacodes';
const ROOT = process.env.REHEARSAL_DIR || '/home/claude/rehearsal-run';
const LW_SHARED = 'lightweaver/functions/api/library/_shared';

const [phase, manifestPath] = process.argv.slice(2);
const out = [];
const add = (id, name, status, detail = '') => out.push({ id, name, status, detail });
const check = (id, name, ok, detail = '') => add(id, name, ok ? 'pass' : 'fail', detail);
const finish = () => { console.log(JSON.stringify(out)); process.exit(0); };

if (!['seed', 'before', 'after'].includes(phase) || !manifestPath || !existsSync(manifestPath)) {
  add('XS', 'cross-site rehearsal', 'not run', 'usage: seed|before|after <manifest.json>; this script is driven by scripts/rehearsal-chain.mjs');
  finish();
}
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

function gitShow(repo, file) {
  return execFileSync('git', ['-C', repo, 'show', `origin/main:${file}`], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
}
function repoReady(repo) {
  if (!existsSync(path.join(repo, '.git'))) return false;
  try {
    try { execFileSync('git', ['-C', repo, 'fetch', 'origin', 'main'], { stdio: 'ignore', timeout: 60000 }); } catch { /* offline: use what is local */ }
    execFileSync('git', ['-C', repo, 'rev-parse', '--verify', 'origin/main'], { stdio: 'ignore' });
    return true;
  } catch { return false; }
}
function revision(repo) {
  try { return execFileSync('git', ['-C', repo, 'rev-parse', '--short', 'origin/main'], { encoding: 'utf8' }).trim(); } catch { return '?'; }
}
function write(file, content) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
}

// D1-shaped wrapper over the rehearsal's local SQLite file.
const sqlite = new DatabaseSync(manifest.dbPath);
sqlite.exec('PRAGMA busy_timeout = 8000');
const D1 = {
  prepare(sql) {
    const statement = sqlite.prepare(sql);
    const bound = (args) => ({
      all: async () => ({ results: statement.all(...args) }),
      first: async () => statement.get(...args) ?? null,
      run: async () => { const r = statement.run(...args); return { success: true, meta: { changes: Number(r.changes) } }; },
    });
    return { bind: (...args) => bound(args), ...bound([]) };
  },
};
const env = { REGISTRY_DB: D1, DB: D1 };
const get = async (pathname, headers = {}) => {
  const res = await fetch(`${manifest.base}${pathname}`, { headers });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, json, text };
};
const piece = (code) => sqlite.prepare('SELECT hidden_at, look_name, updated_at FROM piece_lights WHERE public_code = ?').get(code);

// ------------------------------------------------------------ L: Lightweaver
async function lightweaver() {
  if (!repoReady(LIGHTWEAVER_REPO)) {
    add('L', 'Lightweaver registry modules', 'not run', `${LIGHTWEAVER_REPO} is absent or has no origin/main`);
    return;
  }
  const dir = path.join(ROOT, 'crosssite', 'lightweaver');
  write(path.join(dir, 'package.json'), '{"type":"module"}\n');
  const registryLine = gitShow(LIGHTWEAVER_REPO, `${LW_SHARED}/artworks.js`).split('\n').find((l) => l.startsWith('export const REGISTRY_CODE'));
  write(path.join(dir, 'artworks.js'), `${registryLine}\n`);
  for (const name of ['registryKeepers', 'registryPlates', 'registryStaff', 'registryLight']) {
    write(path.join(dir, `${name}.js`), gitShow(LIGHTWEAVER_REPO, `${LW_SHARED}/${name}.js`));
  }
  const url = (name) => pathToFileURL(path.join(dir, `${name}.js`)).href;
  const keepers = await import(url('registryKeepers'));
  const plates = await import(url('registryPlates'));
  const staff = await import(url('registryStaff'));
  const light = await import(url('registryLight'));
  const rev = revision(LIGHTWEAVER_REPO);
  const { publicCode, sender, receiver, wrong } = manifest;

  if (phase === 'seed') {
    const writer = light.pieceLightWriter(env);
    const bad = await light.writePieceLight(writer, 'AR-not-a-code', { name: 'x', colors: ['#000000'] });
    const ok = await light.writePieceLight(writer, publicCode, { name: 'Passing Dusk', colors: ['#ff8800', '#220044', '#00ccaa'] });
    const row = piece(publicCode);
    const registry = await get(`/api/registry/${publicCode}`);
    check('L1', `Lightweaver registryLight writer (origin/main ${rev}) writes the plate's light into the registry database and refuses a malformed code`,
      ok === true && bad === false && row?.look_name === 'Passing Dusk' && row.hidden_at === null, JSON.stringify(row));
    check('L1', 'the art site serves exactly that row on /api/registry/:code (name and colours as written)',
      registry.json?.light?.name === 'Passing Dusk' && JSON.stringify(registry.json.light.colors) === JSON.stringify(['#ff8800', '#220044', '#00ccaa']),
      JSON.stringify(registry.json?.light || null));
    return;
  }

  const reader = keepers.createRegistryKeeperReader(env);
  const mine = (userId) => keepers.keptPlateCodes(reader, [userId]);
  const senderKeeps = (await mine(sender.userId)).includes(publicCode);
  const receiverKeeps = (await mine(receiver.userId)).includes(publicCode);
  const wrongKeeps = (await mine(wrong.userId)).includes(publicCode);
  const both = await keepers.keptPlateCodes(reader, [sender.userId, receiver.userId]);
  const picker = plates.createRegistryPlateReader(env);
  const listed = await plates.listRegistryPlates(picker, 'Passing Rehearsal');
  const entry = listed.find((p) => p.code === publicCode);

  if (phase === 'before') {
    check('L2', `before the passing: the first keeper's person id gets the plate code from Lightweaver's registryKeepers; the second and a third person do not (origin/main ${rev})`,
      senderKeeps && !receiverKeeps && !wrongKeeps, `sender ${senderKeeps} receiver ${receiverKeeps} third ${wrongKeeps}`);
    check('L3', 'the plate picker (registryPlates) lists the plate with the registry title and "Unique"',
      entry?.title === 'NON-PRODUCTION Passing Rehearsal Piece' && entry?.edition === 'Unique', JSON.stringify(entry || listed));
    const listedStaff = await staff.isStaffListed(staff.createRegistryStaffReader(env), manifest.staffEmail);
    const removedStaff = await staff.isStaffListed(staff.createRegistryStaffReader(env), manifest.removedStaffEmail);
    const unknownStaff = await staff.isStaffListed(staff.createRegistryStaffReader(env), 'nobody@rehearsal.invalid');
    check('L4', 'registryStaff: a listed worker is staff; a removed row and an unknown address are not',
      listedStaff === true && removedStaff === false && unknownStaff === false, `${listedStaff} ${removedStaff} ${unknownStaff}`);
    // The keeper hid the light before this phase. An update from the lighting site must leave that alone.
    const hiddenBefore = piece(publicCode)?.hidden_at;
    const wrote = await light.writePieceLight(light.pieceLightWriter(env), publicCode, { name: 'Passing Dusk v2', colors: ['#ff8800'] });
    const row = piece(publicCode);
    const registry = await get(`/api/registry/${publicCode}`);
    check('L5', 'a light update from the lighting site while the keeper has it hidden keeps hidden_at and stays off the public record',
      wrote && row.look_name === 'Passing Dusk v2' && row.hidden_at === hiddenBefore && Number(hiddenBefore) > 0 && !registry.json?.light,
      `hidden_at ${hiddenBefore} -> ${row.hidden_at}; public light ${JSON.stringify(registry.json?.light || null)}`);
  } else {
    check('L2', `after the passing, through the real endpoint: the receiver's person id gets the plate code and the first keeper's does not (origin/main ${rev})`,
      !senderKeeps && receiverKeeps && !wrongKeeps && both.includes(publicCode), `sender ${senderKeeps} receiver ${receiverKeeps} third ${wrongKeeps}`);
    check('L3', 'the plate picker still lists the plate with the same title (a plate is not tied to a keeper)',
      entry?.title === 'NON-PRODUCTION Passing Rehearsal Piece', JSON.stringify(entry || listed));
    const hiddenBefore = piece(publicCode)?.hidden_at;
    const wrote = await light.writePieceLight(light.pieceLightWriter(env), publicCode, { name: 'Passing Dawn', colors: ['#ffcc00', '#00aaff'] });
    const row = piece(publicCode);
    check('L5', 'after the passing the lighting site can still update the light; the passing had already cleared the previous keeper\'s hide and the writer leaves hidden_at alone',
      wrote && row.look_name === 'Passing Dawn' && hiddenBefore === null && row.hidden_at === hiddenBefore, `hidden_at ${hiddenBefore} -> ${row.hidden_at}`);
  }
}

// ---------------------------------------------------------------- M: Mandala
async function mandala() {
  if (phase === 'seed') return; // nothing to read yet
  if (!repoReady(MANDALA_REPO)) {
    add('M', 'Mandala Codes "Your pieces"', 'not run', `${MANDALA_REPO} is absent or has no origin/main`);
    return;
  }
  const dir = path.join(ROOT, 'crosssite', 'mandala');
  write(path.join(dir, 'package.json'), '{"type":"module"}\n');
  for (const file of [
    'functions/api/account/pieces.js', 'data/mockData.ts', 'types.ts', 'utils/media.ts', 'utils/mediaSizes.ts', 'lib/atlas/pieceLight.ts',
  ]) {
    try { write(path.join(dir, file), gitShow(MANDALA_REPO, file)); } catch (error) {
      if (file !== 'types.ts') throw error; // types.ts is only imported as a type
    }
  }
  write(path.join(dir, 'functions/api/_lib/auth.js'),
    "export async function requireUser(request) {\n  const id = request.headers.get('x-rehearsal-user');\n  return id ? { userId: id } : new Response('{}', { status: 401 });\n}\n");
  const handler = await import(pathToFileURL(path.join(dir, 'functions/api/account/pieces.js')).href);
  const rev = revision(MANDALA_REPO);
  const list = async (userId) => {
    const res = await handler.onRequestGet({
      request: new Request('http://rehearsal.invalid/api/account/pieces', { headers: { 'x-rehearsal-user': userId } }),
      env,
    });
    const text = await res.text();
    return { status: res.status, json: JSON.parse(text), text };
  };
  const { sender, receiver, markers } = manifest;
  const asSender = await list(sender.userId);
  const asReceiver = await list(receiver.userId);
  const find = (r) => (r.json.pieces || []).find((p) => p.pieceId === manifest.artworkId);
  const mine = find(asSender);
  const theirs = find(asReceiver);

  if (phase === 'before') {
    check('M1', `Mandala Codes Your pieces (origin/main ${rev}, sign-in stubbed) before the passing: the first keeper sees ZZ-903 with their own journal line, their note and their hidden light; the second person sees nothing`,
      asSender.status === 200 && mine?.intention === markers.journal && mine?.restsIn === markers.note && Boolean(mine?.hiddenLight)
        && asReceiver.status === 200 && !theirs && !asReceiver.text.includes(markers.journal) && !asReceiver.text.includes('Passing Dusk'),
      JSON.stringify({ sender: mine ? { intention: mine.intention, restsIn: mine.restsIn, hiddenLight: mine.hiddenLight?.name } : null, receiverPieces: asReceiver.json.pieces?.length }));
  } else {
    check('M1', 'after the passing: the first keeper no longer sees ZZ-903 and none of the receiver\'s data; the receiver sees it with no intention and no note of the first keeper',
      asSender.status === 200 && !mine && theirs && theirs.intention === null && theirs.restsIn === null
        && !asReceiver.text.includes(markers.journal) && !asReceiver.text.includes(markers.note)
        && !asSender.text.includes(markers.journal) && !asSender.text.includes('Passing Dawn'),
      JSON.stringify({ senderPieces: asSender.json.pieces?.length, receiver: theirs ? { intention: theirs.intention, restsIn: theirs.restsIn } : null }));
    add('M2', 'hidden light and the passing in Your pieces', theirs?.hiddenLight ? 'fail' : 'pass',
      theirs?.hiddenLight
        ? `the new keeper's list carries hiddenLight "${theirs.hiddenLight.name}": the first keeper's hide is still inherited`
        : 'the new keeper\'s list carries no hiddenLight: the passing showed the light again, and the new keeper can hide it themselves');
  }
}

try {
  await lightweaver();
  await mandala();
} catch (error) {
  add('XS', `cross-site ${phase} stopped: ${error.message}`, 'fail', String(error.stack || '').split('\n').slice(1, 3).join(' | '));
} finally {
  sqlite.close();
  finish();
}
