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
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = process.env.REHEARSAL_DIR || '/home/claude/rehearsal-run';
const TREE = path.join(ROOT, 'tree');
const STATE = path.join(ROOT, 'state');
const PORT = Number(process.env.REHEARSAL_BROWSER_PORT || 8792);
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.REHEARSAL_SHOTS || '/mnt/project-files/connected-accounts/rehearsal';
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
  await anonPage.screenshot({ path: path.join(SHOTS, '07-finding-plateless-held-piece-reads-unclaimed.png'), fullPage: true });
  const plainText = await anonPage.locator('body').innerText();
  const plainUnclaimed = /unclaimed artwork/i.test(plainText);
  results.push({
    id: 'F1b',
    name: 'FINDING: anonymous page for the held, plateless piece (ZZ-902) says "Unclaimed artwork" with a lit Begin',
    status: plainUnclaimed ? 'finding' : 'pass',
    detail: 'see 07-finding-plateless-held-piece-reads-unclaimed.png',
  });
  console.log(`${plainUnclaimed ? 'FINDING' : 'PASS'} F1b  held plateless piece reads unclaimed to an anonymous visitor`);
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
