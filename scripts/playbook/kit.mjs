/** What every walk shares: a phone, a camera that numbers what it sees, and the steps people repeat. */
import path from 'node:path';
import { BASE, letters } from './practice.mjs';
import { hang } from './pictures.mjs';

export const SCREEN = { width: 390, height: 844 };
const bare = (code) => code.replace(/[\s-]/g, '');

/** One person with one phone. `state` opens it already signed in, `days` picks it up that many days from now. */
export async function phone(browser, out, steps, { state, days = 0 } = {}) {
  const context = await browser.newContext({ viewport: SCREEN, deviceScaleFactor: 2, hasTouch: true, isMobile: true, storageState: state });
  if (days) {
    await context.setExtraHTTPHeaders({ 'x-practice-days': String(days) });
    await context.addInitScript((ms) => {
      const Today = Date;
      window.Date = class extends Today {
        constructor(...given) { if (given.length) super(...given); else super(Today.now() + ms); }
        static now() { return Today.now() + ms; }
      };
    }, days * 86400000);
  }
  await hang(context);
  const page = await context.newPage();
  page.setDefaultTimeout(20000);

  const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true }).first();
  const way = (name) => page.getByRole('link', { name }).filter({ visible: true }).first();
  const field = (name) => page.getByLabel(name).filter({ visible: true }).first();
  const words = (text) => page.getByText(text).filter({ visible: true }).first();
  const go = (address) => page.goto(BASE + address);

  /** Takes the picture of one step. Every mark has to be on the screen, or the walk stops. */
  const see = async (id, marks, { settle = 900, show } = {}) => {
    const list = Object.entries(marks);
    await list[0][1].waitFor();
    if (show) await show.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(settle);
    // A photograph the practice copy does not hold leaves its place empty, not a broken mark.
    await page.evaluate(() => { for (const img of document.images) if (img.complete && !img.naturalWidth) img.style.visibility = 'hidden'; });
    const placed = [];
    for (const [text, locator] of list) {
      const box = await locator.filter({ visible: true }).first().boundingBox({ timeout: 5000 });
      if (!box) throw new Error(`${id}: nothing on the screen for "${text}"`);
      const [top, bottom] = [Math.max(0, box.y), Math.min(SCREEN.height, box.y + box.height)];
      if (bottom - top < 8) throw new Error(`${id}: "${text}" is off the screen at ${Math.round(box.y)}`);
      const [left, right] = [Math.max(0, box.x), Math.min(SCREEN.width, box.x + box.width)];
      placed.push({ text, x: left / SCREEN.width, y: top / SCREEN.height, w: (right - left) / SCREEN.width, h: (bottom - top) / SCREEN.height });
    }
    await page.screenshot({ path: path.join(out, `${id}.jpg`), type: 'jpeg', quality: 80 });
    steps.push({ id, address: page.url().replace(BASE, '').replace(/AR-[A-Z0-9]{8}/g, '<piece>').replace(/#.*/, ''), marks: placed });
    console.log(`walked  ${id}`);
  };

  /** The letter this person received that says these words, or a failed walk. */
  const letterSaying = async (email, words) => {
    for (let i = 0; i < 40; i += 1) {
      const letter = letters.find((one) => (email instanceof RegExp ? email.test(one.to) : one.to === email) && [one.subject, one.text, one.html].some((part) => words.test(part ?? '')));
      if (letter) return letter;
      await page.waitForTimeout(250);
    }
    throw new Error(`no letter saying ${words} reached ${email}`);
  };
  /** Opens a letter as it looks in a phone's inbox. Its links work. */
  const read = async (letter) => {
    await page.goto('about:blank');
    await page.setContent(`<meta name="viewport" content="width=device-width,initial-scale=1">${letter.html}`);
  };
  const sixNumbers = async (email, before = 0) => {
    for (let i = 0; i < 40; i += 1) {
      const letter = letters.filter((one) => one.to === email).slice(before).at(-1);
      const number = letter && /\b(\d{6})\b/.exec(`${letter.subject} ${letter.text ?? ''}`)?.[1];
      if (number) return number;
      await page.waitForTimeout(250);
    }
    throw new Error(`no letter with six numbers reached ${email}`);
  };
  /** Opens the underside square: the piece's address with its code after the #. */
  const underside = (piece) => go(`/qr/${piece.publicCode}#${bare(piece.ownershipCode)}`);
  const whoAndWhere = async ({ name, email, city }) => {
    await field('Your name').fill(name);
    await field('Your email').fill(email);
    await field('The city it lives in').fill(city);
  };
  const lightIt = async (person) => {
    await whoAndWhere(person);
    await button('Light it').click();
    await field('The six numbers').waitFor();
    await field('The six numbers').fill(await sixNumbers(person.email));
  };
  const fourScreens = async () => {
    for (const head of ['You felt the pull', 'The resonant grid', 'When you focus your love, it grows']) {
      await words(head).waitFor({ timeout: 30000 });
      await button(/Continue/).click();
    }
    await button('Begin').click();
    await words(/You are Light/).waitFor({ timeout: 40000 });
  };
  /** From the underside to the piece's own page, with no pictures taken. */
  const keep = async (piece, person) => {
    await underside(piece);
    await lightIt(person);
    await fourScreens();
    await button('Later').click();
    await field('Backup email').waitFor();
    await button('Later').click();
    await button(/Passing it on/).waitFor();
  };
  /** The keeper answers one of the piece's questions, with their birthday the first time. */
  const keepWords = async (text) => {
    await button(/Add to your piece/).click();
    await button(/What do you feel when you look at it/).click();
    await page.locator('textarea:visible').first().fill(text);
    await button(/^Place it$/i).click();
    await button(/truly/i).click();
    await page.getByLabel('Date').filter({ visible: true }).first().fill('14 / 03 / 1951');
    await page.getByLabel('Time').filter({ visible: true }).first().fill('07 : 30');
    await page.getByLabel('Place of birth').filter({ visible: true }).first().fill('Lisbon, Portugal');
    await button(/truly/i).click();
    await words(/Placed\. It lives with the piece/).waitFor();
  };
  /** The keeper lets guests write; a guest then leaves words and gives them their light. */
  const openFire = async (piece) => {
    await go(`/wall/${piece.publicCode}`);
    await button(/Closed to new words/i).click();
    await button(/Open to guests/i).waitFor();
  };
  /** From a scan to what comes after the first screen: someone to answer, or your own words when nobody has written yet. */
  const toTheFire = async (piece) => {
    await go(`/wall/${piece.publicCode}?here`);
    await words(/^(tap|click) to go on$/i).waitFor();
    await page.waitForTimeout(1800);
    await page.mouse.click(195, 520);
    const turn = page.locator('#found-answer, #found-words').first();
    // With nobody to answer, one more quiet screen comes first.
    if (!await turn.waitFor({ timeout: 4000 }).then(() => true, () => false)) await page.mouse.click(195, 520);
    await turn.waitFor();
  };
  /** A guest's whole visit in one go, for when somebody has to have been there before. */
  const guestWas = async (piece, name, said) => {
    await toTheFire(piece);
    await page.locator('#found-words').fill(said);
    await page.locator('[data-found-next]').click();
    await field(/first name/).fill(name);
    await page.locator('[data-found-to-hold]').click();
    await words(/Hold to give it/i).waitFor();
    await page.waitForTimeout(2500);
    await holdToGive();
    await page.locator('[data-found-left]').waitFor();
  };
  const holdToGive = async () => {
    const hold = words(/Hold to give it/i);
    const box = await hold.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down(); await page.waitForTimeout(1600); await page.mouse.up();
  };
  return { keepWords, openFire, toTheFire, guestWas, holdToGive, page, context, go, button, way, field, words, see, sixNumbers, letterSaying, read, underside, whoAndWhere, lightIt, fourScreens, keep, bare };
}
