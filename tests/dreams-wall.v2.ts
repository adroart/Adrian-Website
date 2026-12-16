import { expect, test, type Page } from '@playwright/test';

/**
 * The dreams wall and the opened piece on the v2 Atlas (canon/rulings.md G32).
 * Every API is stubbed: nothing here reads or writes a real database.
 */

const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN89+5dPQAJBgPKZf3H0QAAAABJRU5ErkJggg==', 'base64');

const CITY = { id: 'denpasar-id', city: 'Denpasar', country: 'Indonesia', lat: -8.65, lng: 115.2167 };
const WALL = {
  ok: true,
  next: null,
  entries: [
    { id: 'cga-1', kind: 'answer', body: 'Above the table where we eat.', question: 'Where it hangs', sharedAt: '2026-12-15T00:00:00.000Z', artworkId: 'UL-102', title: null, series: null, publicCode: 'AR-ONE23456', light: 47, city: CITY },
    { id: 'dream-1', kind: 'dream', body: 'That the children never doubt they were wanted.', question: null, sharedAt: '2026-12-14T00:00:00.000Z', artworkId: 'UL-102', title: null, series: null, publicCode: 'AR-ONE23456', light: 47, city: CITY, name: 'Should Never Show' },
  ],
};
const PIECE = {
  ok: true,
  piece: {
    artworkId: 'UL-102', title: null, series: null, publicCode: 'AR-ONE23456', light: 47, city: CITY,
    dream: { id: 'dream-1', body: 'That the children never doubt they were wanted.', sharedAt: '2026-12-14T00:00:00.000Z' },
    answers: [{ id: 'cga-1', question: 'Where it hangs', body: 'Above the table where we eat.', sharedAt: '2026-12-15T00:00:00.000Z' }],
  },
};

async function stub(page: Page, wall: unknown | 'down') {
  await page.route('**/media/**', (r) => r.fulfill({ contentType: 'image/png', body: PIXEL }));
  await page.route(/adrianrasmussen\.com/, (r) => r.fulfill({ contentType: 'image/png', body: PIXEL }));
  await page.route('**/api/**', (r) => {
    const url = r.request().url();
    if (url.includes('/api/atlas/dreams')) {
      if (wall === 'down') return r.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false}' });
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify(url.includes('code=') ? PIECE : wall) });
    }
    return r.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
}

test('the wall shows every shining word beside its piece, with no name', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas');
  const wall = page.locator('[data-v2="dreams-wall"]');
  await expect(wall.getByRole('heading', { name: 'The dreams' })).toBeVisible();
  await expect(wall.locator('[data-wall-entry]')).toHaveCount(2);
  await expect(wall.locator('[data-wall-entry="answer"]')).toContainText('Where it hangs');
  await expect(wall).toContainText('alive in Denpasar');
  await expect(wall).not.toContainText('Should Never Show');
  await expect(wall.locator('[data-honest-label="placeholder"]')).toHaveCount(0);
});

test('opening a dream opens its piece, the dream largest, and closes again', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas');
  await page.locator('[data-wall-entry="dream"] button').click();
  await expect(page).toHaveURL(/[?&]light=AR-ONE23456/);
  const sheet = page.locator('[data-v2="opened-piece"] [role=dialog]');
  await expect(sheet.locator('[data-opened-dream]')).toHaveText('That the children never doubt they were wanted.');
  await expect(sheet).toContainText('Light 47 · alive in Denpasar');
  await expect(sheet.locator('[data-opened-answers]')).toContainText('Above the table where we eat.');
  await expect(sheet.getByRole('link', { name: 'Open this piece' })).toHaveAttribute('href', '/works/AR-ONE23456');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-v2="opened-piece"] [role=dialog]')).toHaveCount(0);
  await expect(page).not.toHaveURL(/light=/);
});

test('an opened piece has an address', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas?light=AR-ONE23456');
  await expect(page.locator('[data-v2="opened-piece"] [role=dialog]').locator('[data-opened-dream]')).toBeVisible();
});

test('with nothing shining yet the preview shows labelled sample words', async ({ page }) => {
  await stub(page, 'down');
  await page.goto('/atlas');
  const wall = page.locator('[data-v2="dreams-wall"]');
  await expect(wall.locator('[data-honest-label="placeholder"]')).toBeVisible();
  await expect(wall.locator('[data-wall-entry]').first()).toBeVisible();
  await wall.locator('[data-wall-entry]').first().locator('button').click();
  await expect(page.locator('[data-v2="opened-piece"] [role=dialog]')).toBeVisible();
  await expect(page.locator('[data-v2="opened-piece"] [role=dialog]').getByRole('link', { name: 'Open this piece' })).toHaveCount(0);
});
