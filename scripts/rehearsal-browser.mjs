#!/usr/bin/env node
/**
 * Browser walk of /admin/rehearsal against the local rehearsal backend.
 *
 * Run scripts/rehearsal-chain.mjs first with REHEARSAL_KEEP=1: it leaves the
 * throwaway worktree (launchFlags livingLegacy flipped there only) and the
 * local D1 with one issued, qualified, bound, lit piece. This script builds the
 * frontend in that worktree, serves it with `wrangler pages dev` on the same
 * local state, signs in a synthetic admin (a staff_members row, so it also
 * exercises the table-admin path) and drives the rehearsal rail with Chromium.
 *
 * Everything is local and synthetic. Screenshots go to REHEARSAL_SHOTS
 * (default /mnt/project-files/connected-accounts/rehearsal).
 *
 *   REHEARSAL_KEEP=1 node scripts/rehearsal-chain.mjs
 *   node scripts/rehearsal-browser.mjs
 */
import { execFileSync, spawn } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = process.env.REHEARSAL_DIR || '/home/claude/rehearsal-run';
const TREE = path.join(ROOT, 'tree');
// The chain copies its state here just before parts A and B (the passing and the sale), so the newest registered row is still the piece of checks 2 to 7.
const STATE = path.join(ROOT, 'state-registry');
const PORT = Number(process.env.REHEARSAL_BROWSER_PORT || 8792);
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.REHEARSAL_SHOTS || '/mnt/project-files/connected-accounts/rehearsal';
const DECLINE_SHOTS = process.env.REHEARSAL_DECLINE_SHOTS || '/mnt/project-files/connected-accounts/decline/';
const REPORT = process.env.REHEARSAL_BROWSER_REPORT || path.join(ROOT, 'browser-report.json');

if (!existsSync(TREE) || !existsSync(STATE)) {
  console.error('Run `REHEARSAL_KEEP=1 node scripts/rehearsal-chain.mjs` first.');
  process.exit(2);
}
const vars = Object.fromEntries(readFileSync(path.join(TREE, '.dev.vars'), 'utf8')
  .split('\n').filter(Boolean).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
// The earlier run signed auth cookies for its own port; a new origin needs its own URL.
vars.BETTER_AUTH_URL = BASE;
writeFileSync(path.join(TREE, '.dev.vars'), Object.entries(vars).map(([k, v]) => `${k}=${v}`).join('\n') + '\n');

const results = [];
const check = (id, name, ok, detail = '') => {
  results.push({ id, name, status: ok ? 'pass' : 'fail', detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id}  ${name}${detail ? `  [${detail}]` : ''}`);
  return ok;
};
const wrangler = path.join(REPO, 'node_modules/.bin/wrangler');

function db() {
  const dir = path.join(STATE, 'v3/d1/miniflare-D1DatabaseObject');
  const file = readdirSync(dir).find((f) => f.endsWith('.sqlite') && f !== 'metadata.sqlite');
  const d = new DatabaseSync(path.join(dir, file));
  d.exec('PRAGMA busy_timeout = 8000');
  return d;
}

let server;
async function main() {
  mkdirSync(SHOTS, { recursive: true });
  execFileSync(path.join(REPO, 'node_modules/.bin/vite'), ['build'], { cwd: TREE, stdio: 'ignore' });
  check('B0', 'frontend built in the throwaway worktree with the launch flag on there', existsSync(path.join(TREE, 'dist/index.html')));

  server = spawn(wrangler, [
    'pages', 'dev', 'dist', '--port', String(PORT), '--persist-to', STATE,
    '--compatibility-date', '2024-09-23', '--compatibility-flag', 'nodejs_compat',
    '--compatibility-flag', 'enable_request_signal',
  ], { cwd: TREE, env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1' }, stdio: 'ignore' });
  let up = false;
  for (let i = 0; i < 120 && !up; i += 1) {
    await new Promise((r) => setTimeout(r, 1000));
    try { up = (await fetch(`${BASE}/api/atlas`)).status > 0; } catch { /* wait */ }
  }
  check('B1', 'local server up on the kept state', up);
  if (!up) return;

  const email = `browser-admin-${randomBytes(3).toString('hex')}@rehearsal.invalid`;
  const password = `${randomBytes(12).toString('base64url')}Aa1!`;
  const origin = { Origin: BASE, 'Content-Type': 'application/json' };
  const signUp = await fetch(`${BASE}/api/auth/sign-up/email`, {
    method: 'POST', headers: origin, body: JSON.stringify({ email, password, name: 'Browser Admin' }),
  });
  const d = db();
  d.prepare('UPDATE user SET emailVerified = 1 WHERE email = ?').run(email);
  d.prepare(`INSERT OR REPLACE INTO staff_members (email, role, added_by, added_at, removed_at)
    VALUES (?, 'admin', 'rehearsal-browser', ?, NULL)`).run(email, Date.now());
  const piece = d.prepare(`SELECT id, piece_id, public_code FROM keeper_pieces WHERE piece_id = 'ZZ-901'`).get();
  const plateless = d.prepare(`SELECT id, piece_id, public_code FROM keeper_pieces WHERE piece_id = 'ZZ-902'`).get();
  d.close();
  check('B2', 'synthetic table admin created (sign-up 200, staff_members admin row)', signUp.status === 200, `status ${signUp.status}`);

  const { chromium } = await import('playwright');
  const executablePath = process.env.REHEARSAL_CHROMIUM
    || (existsSync('/opt/pw-browsers/chromium-1243/chrome-linux64/chrome') ? '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' : undefined);
  const browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('pageerror', (e) => consoleErrors.push(String(e.message)));

  const signIn = await context.request.post(`${BASE}/api/auth/sign-in/email`, { headers: origin, data: { email, password } });
  check('B3', 'admin signed in (session cookie in the browser context)', signIn.status() === 200, `status ${signIn.status()}`);
  const unlock = await context.request.post(`${BASE}/api/admin/registry-unlock`, { headers: origin, data: { secret: vars.REGISTRY_STEP_UP_SECRET } });
  check('B4', 'registry unlocked from the browser context', unlock.status() === 200, `status ${unlock.status()}`);

  const shot = async (name) => { await page.screenshot({ path: path.join(SHOTS, name), fullPage: true }); };

  await page.goto(`${BASE}/admin/rehearsal`, { waitUntil: 'load' });
  await page.getByText('The rehearsal').first().waitFor({ timeout: 20000 });
  await shot('01-rehearsal-rail-start.png');
  check('B5', '/admin/rehearsal renders for a table admin', (await page.getByText('Register a piece').count()) > 0);

  const confirm = page.getByRole('button', { name: 'This is the rehearsal piece' });
  await confirm.waitFor({ timeout: 20000 });
  const seen = await page.getByText(/Newest registered row/).innerText();
  check('B6', 'step 1 reads the newest real row from /api/admin/pieces', seen.includes(piece.public_code), seen.slice(0, 120));
  await confirm.click();
  await page.waitForTimeout(1500);
  await shot('02-rehearsal-piece-confirmed.png');

  // The rail polls every 5 seconds; wait for the plate and keeper steps to read back.
  await page.waitForTimeout(7000);
  await shot('03-rehearsal-rail-readback.png');
  const body = await page.locator('main, body').first().innerText();
  const doneCount = (body.match(/\bdone\b/gi) || []).length;
  check('B7', 'steps 1, 2 and 5 read back as done from the real API (flag on in the build)', doneCount === 4, `${doneCount} steps marked done (1, 2, 5, 7; step 3 is next, 4, 6, 8 wait)`);
  check('B8', 'step 5 (collector claim) is not disabled in this build', !/disabled/i.test(body));

  await page.goto(`${BASE}/admin/pieces`, { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  await shot('04-admin-pieces-desk.png');
  await page.goto(`${BASE}/works/${piece.piece_id}?instance=${piece.public_code}&ref=qr`, { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  await shot('05-works-page-signed-in-as-admin.png');
  const anon = await browser.newContext({ viewport: { width: 390, height: 900 } });
  const anonPage = await anon.newPage();
  await anonPage.goto(`${BASE}/qr/${piece.public_code}`, { waitUntil: 'load' });
  const lineage = await anonPage.request.get(`${BASE}/api/lineage/${piece.public_code}`);
  const lineageJson = await lineage.json().catch(() => ({}));
  const lineageTypes = (lineageJson.events || []).map((e) => e.eventType);
  check('B9a', 'public lineage of the bound piece carries a first_bound event', lineage.status() === 200 && lineageTypes.includes('first_bound'), `status ${lineage.status()} events ${lineageTypes.join(',')}`);
  await anonPage.waitForTimeout(6000);
  const foot = await anonPage.locator('body').innerText();
  check('B9b', 'anonymous page for a HELD piece reads registered (no lit Begin, no "Unclaimed artwork")', !/unclaimed artwork/i.test(foot), /unclaimed artwork/i.test(foot) ? 'page still says Unclaimed artwork' : 'ok');
  await anonPage.screenshot({ path: path.join(SHOTS, '06-qr-scan-anonymous-phone.png'), fullPage: true });
  check('B9', 'QR scan lands anonymous visitors on the work page for this edition', anonPage.url().includes(`/works/${piece.piece_id}`) && anonPage.url().includes(`instance=${piece.public_code}`), anonPage.url());
  // Finding F1 in the browser: the same page for the plateless identity, held by a keeper.
  await anonPage.goto(`${BASE}/qr/${plateless.public_code}`, { waitUntil: 'load' });
  await anonPage.waitForTimeout(6000);
  await anonPage.screenshot({ path: path.join(SHOTS, '07-plateless-held-piece-reads-registered.png'), fullPage: true });
  const plainText = await anonPage.locator('body').innerText();
  const plainUnclaimed = /unclaimed artwork/i.test(plainText);
  check('F1b', 'anonymous page for the held, plateless piece (ZZ-902) does not say "Unclaimed artwork"', !plainUnclaimed, plainUnclaimed ? 'page still says Unclaimed artwork' : 'ok');
  // ---------------------------------------------------------------------
  // The declined passing, on the real screens, phone width, mail off.
  // Sender S keeps ZZ-901 (reassigned in this local copy), writes a journal
  // line, starts a passing to receiver R. R reads the offer, presses
  // "This is not for me". S reads "It was not accepted". Then a second passing
  // is accepted and S, now a past caretaker, reads their own words.
  // ---------------------------------------------------------------------
  mkdirSync(DECLINE_SHOTS, { recursive: true });
  const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 };
  const tag = randomBytes(3).toString('hex');
  const actor = async (label) => {
    const mail = `${label}-${tag}@rehearsal.invalid`;
    const pass = `${randomBytes(12).toString('base64url')}Aa1!`;
    const ctx = await browser.newContext(phone);
    const up = await ctx.request.post(`${BASE}/api/auth/sign-up/email`, { headers: origin, data: { email: mail, password: pass, name: `${label} Rehearsal` } });
    const dbh = db();
    dbh.prepare('UPDATE user SET emailVerified = 1 WHERE email = ?').run(mail);
    dbh.close();
    const inn = await ctx.request.post(`${BASE}/api/auth/sign-in/email`, { headers: origin, data: { email: mail, password: pass } });
    await ctx.request.post(`${BASE}/api/auth/sync-user`, { headers: origin, data: {} });
    const dbh2 = db();
    const authId = dbh2.prepare('SELECT id FROM user WHERE email = ?').get(mail).id;
    dbh2.close();
    return { ctx, mail, authId, ok: up.status() === 200 && inn.status() === 200 };
  };
  const S = await actor('sender');
  const R = await actor('receiver');
  check('D0', 'sender and receiver accounts signed up, verified and signed in', S.ok && R.ok);
  {
    const dbh = db();
    dbh.prepare("UPDATE caretaker_passing_requests SET status = 'cancelled' WHERE keeper_piece_id = ? AND status = 'pending'").run(piece.id);
    // This is a throwaway local copy of the state. Production's governed-steward
    // trigger refuses a keeper change outside a transfer, so it is dropped here
    // only, to hand ZZ-901 to the sender without re-running the whole bind.
    // The passing itself (create, decline, accept) goes through the real endpoints.
    dbh.exec('DROP TRIGGER IF EXISTS keeper_pieces_governed_steward_update');
    dbh.prepare('UPDATE keeper_pieces SET keeper_user_id = ? WHERE id = ?').run(S.authId, piece.id);
    dbh.close();
  }
  const secret = vars.CARETAKER_PASSING_SECRET || vars.REGISTRY_STEP_UP_SECRET;
  const tokenFor = (id) => createHmac('sha256', secret).update(`caretaker-passing:v1:${id}`).digest('hex');
  const post = (who, body, url = '/api/keeper/passing') => who.ctx.request.post(`${BASE}${url}`, { headers: origin, data: body });
  const journalLine = `Placed by the sender ${tag}, while this piece was theirs.`;
  const wrote = await post(S, { pieceId: piece.piece_id, editionNumber: 0, action: 'compose', kind: 'journal', body: journalLine }, '/api/keeper/intention');
  check('D1', 'the sender writes a journal line while they keep the piece', wrote.status() === 200, `status ${wrote.status()}`);
  const make = async (key) => (await (await post(S, {
    action: 'create', keeperPieceId: piece.id, recipientEmail: R.mail, confirmedRecipientEmail: R.mail,
    transferKind: 'gift', idempotencyKey: `decline-${tag}-${key}`,
  })).json()).passing;
  const first = await make('one');
  const offerUrl = (id) => `${BASE}/works/${piece.piece_id}?instance=${piece.public_code}&passing=${tokenFor(id)}`;
  const dshot = async (pg, name) => pg.screenshot({ path: path.join(DECLINE_SHOTS, name), fullPage: true });

  const rp = await R.ctx.newPage();
  const rErrors = [];
  rp.on('pageerror', (e) => rErrors.push(String(e.message)));
  await rp.goto(offerUrl(first.id), { waitUntil: 'load' });
  const declineLink = rp.getByText('This is not for me', { exact: true });
  await declineLink.waitFor({ timeout: 25000 });
  await rp.waitForTimeout(800);
  await dshot(rp, '01-offer-with-link.png');
  check('D2', 'the offer screen shows "Accept it" with the quiet link "This is not for me"', (await rp.getByText('Accept it', { exact: true }).count()) === 1);
  await declineLink.click();
  await rp.getByText('It stays where it is', { exact: true }).waitFor({ timeout: 25000 });
  await rp.waitForTimeout(800);
  await dshot(rp, '02-after-declining.png');
  const declinedBody = await rp.locator('body').innerText();
  check('D3', 'pressing it ends the passing and the receiver reads the proposed result words',
    declinedBody.includes('Nothing moved. Its caretaker still holds it, and can begin again if you change your mind.') && !/has expired/i.test(declinedBody));
  const row = (() => { const dbh = db(); const r = dbh.prepare('SELECT status, delivery_error, sender_notice_status, sender_notice_error FROM caretaker_passing_requests WHERE id = ?').get(first.id); const k = dbh.prepare('SELECT keeper_user_id FROM keeper_pieces WHERE id = ?').get(piece.id); dbh.close(); return { ...r, keeper: k.keeper_user_id }; })();
  check('D4', 'stored as declined, custody unchanged, and the sender notice is recorded softly because mail is off',
    row.status === 'cancelled' && row.delivery_error === 'declined_by_recipient' && row.keeper === S.authId
      && row.sender_notice_status === 'failed' && row.sender_notice_error === 'email_not_configured', JSON.stringify(row));
  await rp.goto(offerUrl(first.id), { waitUntil: 'load' });
  await rp.getByText('It stays where it is', { exact: true }).waitFor({ timeout: 25000 });
  check('D5', 'reopening the link later reads the same declined result, not "The passing has expired"', !/has expired/i.test(await rp.locator('body').innerText()));
  const replay = await post(R, { action: 'decline', token: tokenFor(first.id) });
  const replayJson = await replay.json();
  const after = (() => { const dbh = db(); const r = dbh.prepare('SELECT sender_notice_attempts FROM caretaker_passing_requests WHERE id = ?').get(first.id); dbh.close(); return r; })();
  check('D6', 'a replayed decline answers replayed true and sends no second notice', replay.status() === 200 && replayJson.replayed === true && after.sender_notice_attempts === 1, `attempts ${after.sender_notice_attempts}`);

  const sp = await S.ctx.newPage();
  const sErrors = [];
  sp.on('pageerror', (e) => sErrors.push(String(e.message)));
  await sp.goto(`${BASE}/works/${piece.piece_id}?instance=${piece.public_code}`, { waitUntil: 'load' });
  const passingRow = sp.getByText('Passing it on', { exact: true });
  await passingRow.waitFor({ timeout: 25000 });
  await passingRow.click();
  await sp.getByText('It was not accepted', { exact: true }).waitFor({ timeout: 25000 });
  await sp.waitForTimeout(800);
  await dshot(sp, '03-caretaker-reads.png');
  const senderBody = await sp.locator('body').innerText();
  check('D7', 'the sender reads "It was not accepted" with the proposed line where "It is waiting for them" stood',
    senderBody.includes('Nothing moved. It is still yours to carry, and you can begin again whenever you choose.') && !senderBody.includes('It is waiting for them'));
  await sp.getByRole('button', { name: 'Passing it on' }).first().click();
  await sp.getByText('To someone you love', { exact: false }).first().waitFor({ timeout: 25000 });
  check('D8', 'from there the sender can begin a new passing (the fork opens)', true);
  const second = await make('two');
  check('D9', 'a new passing can be created after a decline', second?.status === 'pending' && second.id !== first.id);
  const accept = await post(R, { action: 'accept', token: tokenFor(second.id) });
  check('D10', 'the second passing is accepted and custody moves to the receiver', accept.status() === 200, `status ${accept.status()}`);

  await sp.goto(`${BASE}/works/${piece.piece_id}?instance=${piece.public_code}`, { waitUntil: 'load' });
  await sp.getByText('What you placed in it', { exact: true }).waitFor({ timeout: 25000 });
  await sp.waitForTimeout(800);
  await dshot(sp, '04-what-you-placed-in-it.png');
  const pastBody = await sp.locator('body').innerText();
  check('D11', 'the past caretaker reads the quiet section: label, line with the piece title, their own entry, nothing to write',
    pastBody.includes('Only you can read them here. The piece has moved on.') && pastBody.includes(journalLine)
      && (await sp.locator('textarea, input[type=text]').count()) === 0);
  const rpage2 = await R.ctx.newPage();
  await rpage2.goto(`${BASE}/works/${piece.piece_id}?instance=${piece.public_code}`, { waitUntil: 'load' });
  await rpage2.waitForTimeout(6000);
  const rBody = await rpage2.locator('body').innerText();
  check('D12', 'the new caretaker sees no "What you placed in it" and none of the sender\'s words', !rBody.includes('What you placed in it') && !rBody.includes(journalLine));
  const stranger = await actor('stranger');
  const strangerPage = await stranger.ctx.newPage();
  await strangerPage.goto(`${BASE}/works/${piece.piece_id}?instance=${piece.public_code}`, { waitUntil: 'load' });
  await strangerPage.waitForTimeout(6000);
  const strangerBody = await strangerPage.locator('body').innerText();
  check('D13', 'a signed-in stranger sees no section and no error', !strangerBody.includes('What you placed in it') && !/error|failed|403/i.test(strangerBody));
  check('D14', 'no uncaught page errors in the decline walk', rErrors.length + sErrors.length === 0, [...rErrors, ...sErrors].slice(0, 3).join(' | '));
  check('B10', 'no uncaught page errors during the walk', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  await browser.close();
}

try {
  await main();
} catch (error) {
  check('BX', `walk stopped: ${error.message}`, false);
} finally {
  if (server && !server.killed) server.kill('SIGTERM');
  writeFileSync(REPORT, JSON.stringify({ results }, null, 2));
  process.exit(results.some((r) => r.status === 'fail') ? 1 : 0);
}
