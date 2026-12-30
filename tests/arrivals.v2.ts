import { expect, test } from '@playwright/test';

/** Who joined, and when, on the Atlas (canon/rulings.md G81 to G86). Every API is stubbed. */
test.beforeEach(async ({ page }) => {
  await page.route('**/media/**', (r) => r.abort());
  await page.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{}' }));
});

const now = '[data-light-now]';

test('two arrows walk from light to light with no number in sight, and a light opens its record', async ({ page }) => {
  await page.goto('/atlas?face=planet');
  const card = page.locator('[data-arrival]');
  await page.locator('[data-light-step="back"]').click();
  await expect(page).toHaveURL(/n=sample/);
  await expect(card).toContainText('Legacy');
  await expect(card.locator('[data-sample-stamp]')).toBeVisible();
  const first = await page.locator(now).textContent();
  await page.locator('[data-light-step="on"]').click();
  await expect(page.locator(now)).not.toHaveText(first!);
  await expect(card).not.toContainText('Legacy');
  await page.locator('[data-light-step="back"]').click();
  await expect(page.locator(now)).toHaveText(first!);
  // Adrian, 30 December 2026: "I don't want to see them."
  for (const text of await page.locator('.v2-arrivals button, .v2-light-now, .v2-claim').allTextContents()) expect(text).not.toMatch(/\d/);
  await card.getByRole('button', { name: 'Open its record' }).click();
  await expect(page.locator('[data-board-record]')).toBeVisible();
});

test('legacy narrows the walk, and the board follows', async ({ page }) => {
  await page.goto('/atlas?face=planet');
  await page.locator('[data-arrivals-kind="legacy"]').click();
  await expect(page).toHaveURL(/lt=legacy/);
  for (let i = 0; i < 4; i += 1) {
    await page.locator('[data-light-step="on"]').click();
    await expect(page.locator('[data-arrival]')).toContainText('Legacy');
  }
  await page.locator('[data-arrivals-size]').selectOption('large');
  await expect(page).toHaveURL(/lz=large/);
  await expect(page.locator('[data-board-kind]')).toHaveValue('legacy');
});

test('on a narrow window what is named stands under the planet, never over it', async ({ page }) => {
  await page.setViewportSize({ width: 480, height: 1300 });
  await page.goto('/atlas?face=planet&light=UL-102');
  const planet = (await page.locator('.v2-atlas-globe').boundingBox())!;
  const shows = page.locator('[data-globe-shows]');
  await expect(shows).toBeVisible();
  expect((await shows.boundingBox())!.y).toBeGreaterThanOrEqual(planet.y + planet.height - 1);
  expect((await page.locator('[data-light-steps]').boundingBox())!.y).toBeGreaterThanOrEqual(planet.y + planet.height - 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('the words around the globe keep to one row', async ({ page }) => {
  await page.goto('/atlas?face=planet');
  const words = page.locator('.v2-arrivals-words');
  await expect(words).toBeVisible();
  const tops = await words.locator('button').evaluateAll((all) => all.map((b) => Math.round(b.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
  // Never over the words beside it.
  const row = (await words.boundingBox())!;
  const face = (await page.locator('.v2-atlas-switch').boundingBox())!;
  expect(row.x >= face.x + face.width || row.y >= face.y + face.height).toBe(true);
});
