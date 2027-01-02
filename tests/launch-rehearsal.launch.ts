/**
 * The launch rehearsal (canon/launch-plan.md). Version 2 as the public will
 * see it: the build runs with VITE_ART_EXPERIENCE=live, so nothing here is a
 * preview. Every API answers "unavailable" on purpose: a page that only reads
 * well while the database is up is not ready.
 *
 * What must hold on the day of the switch:
 *   - no stand-in reaches the public (placeholder labels, creation list codes);
 *   - every room has its own title, a description, a canonical address on the
 *     live domain, and one heading;
 *   - private and missing addresses are hidden from search engines;
 *   - no page throws.
 */
import { expect, test, type Page } from '@playwright/test';

import { V2_HEADS, v2RouteMeta } from '../data/v2/routeMeta';

// /gallery is not here: it leads straight into a room (H14), and the room is.
const ROOMS = [
  '/', '/creations', '/creations?view=all', '/making', '/commission',
  '/commission/spaces', '/commission/personal', '/about', '/atlas',
  '/creations/creation-unfolding', '/creations/doorways-of-the-unknown-48',
  '/room/doorways-of-the-unknown-48', '/studio', '/writings', '/poetry', '/inquire?piece=UL-102&mode=purchase', '/privacy', '/terms',
];
const HIDDEN = [
  '/door', '/account', '/qr', '/collector', '/no-such-page', '/creations/no-such-piece', '/room/no-such-piece',
  '/writings/no-such-writing', '/poetry/no-such-poem', '/creations/multidimensional-art/no-such-series', '/works/no-such-plate',
  '/creations/creation-unfolding/garden', '/creations/creation-unfolding/begin', '/wall/UL-102?here',
];

const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

async function open(page: Page, path: string) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route('**/api/**', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"unavailable"}' }));
  await page.route('**/media/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }));
  await page.goto(path);
  await page.waitForLoadState('networkidle').catch(() => undefined);
  return errors;
}

const head = (page: Page) => page.evaluate(() => ({
  title: document.title,
  description: document.querySelector<HTMLMetaElement>('meta[name="description"]')?.content ?? '',
  canonical: document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ?? '',
  robots: document.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content ?? '',
  h1: document.querySelectorAll('h1').length,
}));

test.describe('launch rehearsal: what the public sees', () => {
  for (const path of ROOMS) {
    test(`${path} is ready`, async ({ page }) => {
      const errors = await open(page, path);
      expect(errors, 'no page error').toEqual([]);
      await expect(page.getByText('Something went wrong')).toHaveCount(0);

      // No stand-in reaches the public.
      await expect(page.locator('[data-honest-label="placeholder"]')).toHaveCount(0);
      await expect(page.locator('[data-placeholder]')).toHaveCount(0);
      await expect(page.locator('[data-sample-stamp]')).toHaveCount(0);
      const text = await page.locator('body').innerText();
      expect(text).not.toMatch(/\bplaceholder\b|\bstand-in\b|lorem ipsum|\(C\d{1,2}\)|waiting for C\d/i);
      expect(text).not.toMatch(/[–—]/);
      expect(text).not.toMatch(/wall art/i);

      const h = await head(page);
      expect(h.title).toMatch(/Adrian Rasmussen/);
      expect(h.title.match(/Adrian Rasmussen/g)?.length, `name once in "${h.title}"`).toBe(1);
      expect(h.description.length).toBeGreaterThan(30);
      expect(h.canonical).toBe(`https://adrianrasmussen.com${path.split('?')[0] === '/' ? '/' : path.split('?')[0]}`.replace(/\/$/, path === '/' ? '/' : ''));
      expect(h.robots).toBe('index, follow');
      expect(h.h1, 'one main heading').toBe(1);
    });
  }

  for (const path of HIDDEN) {
    test(`${path} is hidden from search`, async ({ page }) => {
      const errors = await open(page, path);
      expect(errors).toEqual([]);
      expect((await head(page)).robots).toMatch(/^noindex/);
    });
  }

  test('the dream board opens on the pieces while nobody has shared a dream', async ({ page }) => {
    await open(page, '/atlas');
    const board = page.locator('[data-v2="dream-board"]');
    await board.scrollIntoViewIfNeeded();
    await expect(board.locator('[data-board-list] > li').first()).toBeVisible();
    await expect(board.locator('[data-board-empty]')).toHaveCount(0);
    await board.locator('[data-board-view="dreams"]').click();
    await expect(board.locator('[data-board-empty]')).toBeVisible();
  });

  // A shared link shows the head the build wrote; the open page shows its own. They must say the same.
  test('the heads written for shared links match the pages', async ({ page }) => {
    const roomsOnce = v2RouteMeta().filter((r) => !r.passage && !r.path.startsWith('room/'));
    for (const r of [...V2_HEADS, ...roomsOnce]) {
      await open(page, `/${r.path}`);
      await expect(page, r.path).toHaveTitle(r.title);
      expect((await head(page)).description, r.path).toBe(r.description);
    }
  });

  test('one skip link, and it leads past the menu', async ({ page }) => {
    await open(page, '/creations');
    await expect(page.locator('h1').first()).toBeVisible();
    const skips = page.getByRole('link', { name: /^skip to/i });
    await expect(skips).toHaveCount(1);
    await expect(skips).toHaveAttribute('href', '#v2-main');
    await open(page, '/privacy');
    await expect(page.getByRole('link', { name: /^skip to/i })).toHaveAttribute('href', '#main-content');
    await expect(page.locator('#main-content')).toHaveCount(1);
  });

  // From a Mandala Codes card to the request the studio reads: the piece, the size and the card arrive with it.
  test('a purchase request and a commission carry the piece, size and card', async ({ page }) => {
    const sent: Record<string, unknown>[] = [];
    await open(page, '/creations/UL-102?from=mandalacodes&card=48');
    await page.route('**/api/inquire', (r) => { sent.push(r.request().postDataJSON()); return r.fulfill({ json: { ok: true } }); });
    const buy = page.locator('[data-configurator]').first();
    await buy.locator('[data-config-size="90 cm"]').click();
    await buy.locator('[data-config-go]').click();
    await page.getByLabel('Name', { exact: true }).fill('Synthetic Collector');
    await page.getByRole('textbox', { name: 'Email', exact: true }).fill('synthetic@example.test');
    await page.getByRole('button', { name: 'Send purchase request' }).first().click();
    await expect.poll(() => sent.length).toBe(1);
    expect(sent[0]).toMatchObject({ inquiryType: 'purchase', pieceId: 'UL-102', purchaseSize: '90 cm', source: 'mandalacodes', cardNumber: 48 });

    await page.goto('/commission/personal?piece=UL-102&size=150%20cm&from=mandalacodes&card=48');
    const form = page.locator('form[data-conversation]');
    await form.locator('textarea').first().fill('Synthetic words');
    await form.locator('#q-name').fill('Synthetic Collector');
    await form.locator('#q-email').fill('synthetic@example.test');
    await form.locator('button[type="submit"]').click();
    await expect(page.locator('[data-sent]')).toBeVisible();
    expect(sent[1]).toMatchObject({ door: 'personal', pieceId: 'UL-102', source: 'mandalacodes', cardNumber: 48 });
    expect(String(sent[1].vision)).toContain('150 cm');
  });

  test('every word in the menu opens a real room', async ({ page }) => {
    await open(page, '/');
    const hrefs = await page.locator('[data-v2-furniture="menu"] a[href^="/"]').evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute('href')!))]);
    expect(hrefs.length).toBeGreaterThan(4);
    for (const href of hrefs) {
      await page.goto(href);
      await expect(page.getByRole('heading', { name: 'Page Not Found' })).toHaveCount(0);
      // By role: on a phone the Atlas keeps its title for screen readers only, so the planet has the room.
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeAttached();
    }
  });
});
