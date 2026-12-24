import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * Coming back to words you left and writing on them (canon/rulings.md G78).
 * Every API is stubbed: nothing here reads or writes a database.
 */
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN89+5dPQAJBgPKZf3H0QAAAABJRU5ErkJggg==', 'base64');
const SHOTS = process.env.WORDS_SCREENSHOTS;

type Sent = { headers: Record<string, string>; body: Record<string, string> };

async function stub(page: Page, { signedIn = false, words = [] as any[], waiting = [] as any[], wall = null as any } = {}) {
  const sent: Sent[] = [];
  await page.route('**/media/**', (r) => r.fulfill({ contentType: 'image/png', body: PIXEL }));
  await page.route(/adrianrasmussen\.com/, (r) => r.fulfill({ contentType: 'image/png', body: PIXEL }));
  await page.route('**/api/**', (r) => {
    const url = r.request().url();
    if (url.includes('/get-session')) {
      return r.fulfill({ json: signedIn ? { session: { id: 's', userId: 'u', expiresAt: '2030-01-01T00:00:00.000Z' }, user: { id: 'u', email: 'me@example.test', emailVerified: true, name: 'Me' } } : null });
    }
    if (url.endsWith('/api/words')) {
      if (r.request().method() === 'POST') {
        const body = r.request().postDataJSON();
        sent.push({ headers: r.request().headers(), body });
        if (body.action === 'claim') {
          words.push(...waiting.splice(waiting.findIndex((w) => w.id === body.postId), 1));
        } else {
          const all = [...words, ...(wall?.posts ?? [])];
          const to = all.find((w) => w.id === body.to);
          to.added = [...(to.added ?? []), { id: `wad-${sent.length}`, body: body.body, createdAt: '2026-12-24T10:00:00.000Z' }];
        }
        return r.fulfill({ json: { ok: true } });
      }
      return r.fulfill({ json: { ready: true, words, waiting } });
    }
    if (wall && url.includes('/api/wall/')) return r.fulfill({ json: wall });
    return r.fulfill({ status: 404, json: {} });
  });
  return sent;
}

const post = (over = {}) => ({
  id: 'pwp-1', kind: 'post', body: 'I left this in the summer.', question: null, writtenAt: '2026-07-01T09:00:00.000Z',
  artworkId: 'UL-102', publicCode: 'AR-ABCDEFGH', home: 'shine', ...over,
});

test('signed in: everything they wrote, and an addition lands under it with its day', async ({ page }, info) => {
  const sent = await stub(page, { signedIn: true, words: [post(), post({ id: 'cga-1', kind: 'answer', question: 'What you were living through', body: 'A quiet year.', home: 'keep' })] });
  await page.goto('/words');
  const first = page.locator('[data-your-words="pwp-1"]');
  await expect(first).toContainText('I left this in the summer.');
  await expect(first).toContainText('1 July 2026');
  await expect(page.locator('[data-your-words="cga-1"] [data-home]')).toHaveText('Private, kept with the piece');
  await expect(page.locator('[data-words-sign-in]')).toHaveCount(0);
  // nothing here takes words away or changes them
  await expect(page.getByRole('button', { name: /delete|remove|edit|take/i })).toHaveCount(0);

  await first.locator('[data-write-on]').click();
  await expect(first.getByLabel('Write on')).toHaveValue('');
  await first.getByLabel('Write on').fill('It is winter now.');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/writing-${info.project.name}.png`, fullPage: true });
  await first.getByRole('button', { name: 'Add it' }).click();
  await expect(first.locator('[data-added]')).toContainText('Added 24 December 2026');
  await expect(first.locator('[data-added]')).toContainText('It is winter now.');
  await expect(first).toContainText('I left this in the summer.');
  expect(sent[0].body).toMatchObject({ action: 'add', to: 'pwp-1', body: 'It is winter now.' });
  expect((await new AxeBuilder({ page }).include('[data-v2="words"]').analyze()).violations).toEqual([]);
});

test('signed in: words left before are taken in one by one', async ({ page }) => {
  const sent = await stub(page, { signedIn: true, waiting: [post(), post({ id: 'pwp-2', body: 'Not mine, a shared phone.' })] });
  await page.goto('/words');
  await page.locator('[data-words-waiting] [data-your-words="pwp-1"] [data-words-claim]').click();
  await expect(page.locator('[data-words-list] [data-your-words="pwp-1"]')).toBeVisible();
  await expect(page.locator('[data-words-waiting] [data-your-words="pwp-2"]')).toBeVisible();
  expect(sent[0].body).toEqual({ action: 'claim', postId: 'pwp-1' });
});

test('with no account: this device finds its own words, and can sign in to keep them', async ({ page }) => {
  const sent = await stub(page, { words: [post()] });
  await page.goto('/words');
  const entry = page.locator('[data-your-words="pwp-1"]');
  await entry.locator('[data-write-on]').click();
  await entry.getByLabel('Write on').fill('Back again.');
  await entry.getByRole('button', { name: 'Add it' }).click();
  await expect(entry.locator('[data-added]')).toContainText('Back again.');
  expect(sent[0].headers['x-fire-guest']).toBeTruthy();
  await expect(page.locator('[data-words-sign-in]')).toBeVisible();
});

test('the preview can show itself with sample words, and nothing is sent', async ({ page }, info) => {
  const sent = await stub(page);
  await page.goto('/words');
  await expect(page.locator('[data-words-sign-in]')).toBeVisible();
  await expect(page.locator('[data-your-words]')).toHaveCount(0);
  await page.goto('/words?as=sample');
  await expect(page.locator('[data-words-sample]')).toBeVisible();
  await expect(page.locator('[data-your-words]')).toHaveCount(3);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/words-${info.project.name}.png`, fullPage: true });
  await page.locator('[data-your-words] [data-write-on]').first().click();
  await page.getByLabel('Write on').fill('Trying it.');
  await page.getByRole('button', { name: 'Add it' }).click();
  await expect(page.locator('[data-added]').last()).toContainText('Trying it.');
  expect(sent).toEqual([]);
  // no sideways scroll at either width
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('at a fire: their own words can be written on there, never taken down; a keeper can take one abusive addition down', async ({ page }, info) => {
  const writer = { name: 'Lia', tag: null, links: [], guest: true };
  const wall = {
    artworkId: 'UL-102', next: null, publicCode: 'AR-ABCDEFGH', fire: { open: true, holder: 'caretaker' },
    posts: [
      { id: 'pwp-1', body: 'A little light.', createdAt: '2026-12-01T00:00:00.000Z', writer, mine: true, answers: [] },
      { id: 'pwp-9', body: 'From someone else.', createdAt: '2026-12-02T00:00:00.000Z', writer, answers: [], added: [{ id: 'wad-9', body: 'And later.', createdAt: '2026-12-05T00:00:00.000Z' }] },
    ],
  };
  await stub(page, { wall });
  await page.goto('/wall/AR-ABCDEFGH?here');
  const mine = page.locator('[data-wall-post="pwp-1"]');
  await expect(page.locator('[data-wall-post="pwp-9"] [data-added]')).toContainText('Added 5 December 2026');
  await expect(page.locator('[data-wall-post="pwp-9"] [data-write-on]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Take my words down/ })).toHaveCount(0);
  await mine.locator('[data-write-on]').click();
  await mine.getByLabel('Write on').fill('I came back.');
  await mine.getByRole('button', { name: 'Add it' }).click();
  await expect(mine.locator('[data-added]')).toContainText('I came back.');
  if (SHOTS) { await mine.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOTS}/fire-${info.project.name}.png` }); }

  (wall as any).keeper = true;
  (wall.posts[1].added![0] as any).canTakeDown = true;
  await page.reload();
  const theirs = page.locator('[data-wall-post="pwp-9"] [data-added="wad-9"]');
  await theirs.locator('[data-wall-keep-remove]').click();
  await expect(theirs.locator('[data-wall-keep-abuse]')).toContainText('Hateful or harassing');
});

test('in the garden: an answered light opens with its words fixed and an empty field to add to them', async ({ page }, info) => {
  await stub(page);
  await page.goto('/creations/UL-102/garden');
  const garden = page.locator('[data-v2="garden-piece"]');
  await garden.locator('[data-garden-card="dream"]').click();
  const standing = garden.locator('[data-garden-standing]');
  const before = await standing.locator('.gx-standing-words').first().innerText();
  await expect(garden.locator('.gx-field')).toHaveValue('');
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/garden-${info.project.name}.png` });
  await garden.locator('.gx-field').fill('A year on.');
  await garden.locator('.gx-place').click();
  await expect(garden.locator('[data-garden-landed]')).toBeVisible();
  await garden.locator('[data-garden-card="dream"]').click();
  await expect(standing.locator('.gx-standing-words').first()).toHaveText(before);
  await expect(standing.locator('[data-added]')).toContainText('A year on.');
});
