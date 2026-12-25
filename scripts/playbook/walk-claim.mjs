#!/usr/bin/env node
/**
 * Walks "I want to claim my piece" on a practice copy of version 2 and takes
 * the playbook's pictures: a real screen for each step, and where each numbered
 * mark sits on it (read from the page, in percent of the screen).
 *
 *   node scripts/playbook/walk-claim.mjs --out <folder>
 *   PLAYBOOK_REUSE=1 ...   walk again without building again
 *
 * Fails if a step does not lead to the next one, so it is also the check.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { BASE, REPO, letters, open, registerPiece } from './practice.mjs';

const at = process.argv.indexOf('--out');
const OUT = path.resolve(at > 0 ? process.argv[at + 1] : 'playbook-shots');
const WORK = { artworkId: 'UL-102', cover: '48_ttflpq', picture: 'todo/plans/rebuild/revamp-art/UL-102.jpg' };
const PERSON = { name: 'Maya Sample', email: 'maya@practice.invalid', city: 'Lisbon' };
const SCREEN = { width: 390, height: 844 };

mkdirSync(OUT, { recursive: true });
const steps = [];
const site = await open();
const browser = await chromium.launch(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
let page;
try {
  const piece = await registerPiece(browser, WORK);
  const context = await browser.newContext({ viewport: SCREEN, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  // The practice site has no picture store: the piece's own photograph stands in from the repository.
  await context.route('**/media/**', (route) => (route.request().url().includes(WORK.cover)
    ? route.fulfill({ body: readFileSync(path.join(REPO, WORK.picture)), contentType: 'image/jpeg' })
    : route.abort()));
  page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));

  const see = async (id, marks, settle = 900) => {
    await page.waitForTimeout(settle);
    const placed = [];
    for (const [text, locator] of marks) {
      const box = await locator.filter({ visible: true }).first().boundingBox({ timeout: 5000 });
      if (!box) throw new Error(`${id}: nothing on the screen for "${text}"`);
      placed.push({ text, x: box.x / SCREEN.width, y: box.y / SCREEN.height, w: box.width / SCREEN.width, h: box.height / SCREEN.height });
    }
    await page.screenshot({ path: path.join(OUT, `${id}.jpg`), type: 'jpeg', quality: 84 });
    steps.push({ id, address: page.url().replace(BASE, '').replaceAll(piece.publicCode, '<piece>'), marks: placed });
    console.log(`walked  ${id}`);
  };
  const button = (name) => page.getByRole('button', { name, exact: true });
  const words = (text) => page.getByText(text, { exact: false });

  await page.goto(`${BASE}/qr/${piece.publicCode}`);
  await button('Begin').first().waitFor({ timeout: 20000 });
  await see('scan-front', [['The piece', words(/Doorways Of The Unknown/i)], ['Begin', button('Begin')]], 2500);

  await button('Begin').first().click();
  await page.getByLabel('The code', { exact: true }).fill(piece.ownershipCode.replace(/[\s-]/g, ''));
  await see('enter-code', [['The code', page.getByLabel('The code', { exact: true })], ['Unlock', button('Unlock')]]);

  await button('Unlock').click();
  await page.getByLabel('Your name').waitFor({ timeout: 20000 });
  await page.getByLabel('Your name').fill(PERSON.name);
  await page.getByLabel('Your email').fill(PERSON.email);
  await page.getByLabel('The city it lives in').fill(PERSON.city);
  await see('who-and-where', [['Name', page.getByLabel('Your name')], ['Email', page.getByLabel('Your email')], ['City', page.getByLabel('The city it lives in')], ['Light it', button('Light it')], ['Gift', button('This is a gift for someone')]]);

  await button('Light it').click();
  await page.getByLabel('The six numbers').waitFor({ timeout: 20000 });
  await see('six-numbers', [['Numbers', page.getByLabel('The six numbers')], ['Again', button('Send them again')]]);
  const letter = letters.filter((one) => one.to === PERSON.email).at(-1);
  const number = /\b(\d{6})\b/.exec(`${letter?.subject} ${letter?.text ?? ''} ${(letter?.html ?? '').replace(/<[^>]+>/g, ' ')}`)?.[1];
  if (!number) throw new Error('no letter with six numbers arrived');
  await page.getByLabel('The six numbers').fill(number);

  for (const [id, head] of [['pull', 'You felt the pull'], ['grid', 'The resonant grid'], ['love', 'When you focus your love, it grows']]) {
    await words(head).first().waitFor({ timeout: 30000 });
    await see(id, [['Words', words(head)]], 2200);
    await page.getByRole('button', { name: 'Continue' }).first().click();
  }
  await words('It carries on').first().waitFor();
  await see('carries', [['Words', words('It carries on')], ['Begin', button('Begin')]], 2200);
  await button('Begin').click();
  await words(/You are Light/).first().waitFor({ timeout: 40000 });
  await see('light', [['Number', words(/You are Light/)], ['Later', button('Later')], ['First words', button('Leave the first words')]], 3500);
  await button('Later').click();
  await page.getByLabel('Backup email').waitFor({ timeout: 20000 });
  await see('backup-email', [['Backup email', page.getByLabel('Backup email')], ['Protect', button('Protect my piece')], ['Later', button('Later')]]);
  await button('Later').click();
  await see('its-page', [['The piece', words(/Doorways Of The Unknown/i)], ['Its light', page.getByRole('button', { name: /Add to your piece/ }).first()], ['Add', page.getByRole('button', { name: /Add to your piece/ }).last()], ['Pass', page.getByRole('button', { name: /Passing it on/ })]], 3000);

  // The shortcut: a square on the underside carries the code, so the code screen is never seen.
  const second = await registerPiece(browser, { artworkId: 'UL-103' });
  const other = await (await browser.newContext({ viewport: SCREEN })).newPage();
  await other.goto(`${BASE}/qr/${second.publicCode}#${second.ownershipCode.replace(/[\s-]/g, '')}`);
  await other.getByLabel('Your name').waitFor({ timeout: 20000 });
  console.log('walked  the underside square opens straight on name, email and city');
  if (errors.length) console.log(`page errors: ${[...new Set(errors)].join(' | ')}`);
  writeFileSync(path.join(OUT, 'steps.json'), `${JSON.stringify({ journey: 'claim-piece', walked: new Date().toISOString().slice(0, 10), screen: SCREEN, steps }, null, 2)}\n`);
} catch (error) {
  await page?.screenshot({ path: path.join(OUT, 'stopped-here.jpg'), type: 'jpeg' }).catch(() => {});
  console.error(`stopped: ${error.message}\n${(await page?.locator('body').innerText().catch(() => '') ?? '').slice(0, 1200)}`);
  process.exitCode = 1;
} finally {
  await browser.close();
  site.close();
}
