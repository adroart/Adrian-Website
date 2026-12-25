import { expect, test } from '@playwright/test';

/** Who joined, and when, on the Atlas (canon/rulings.md G81 to G86). Every API is stubbed. */
test.beforeEach(async ({ page }) => {
  await page.route('**/media/**', (r) => r.abort());
  await page.route('**/api/**', (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{}' }));
});

test('a number turns to its piece, says it is a sample, and opens its record', async ({ page }) => {
  await page.goto('/atlas?face=planet');
  const line = page.locator('[data-claim-line]');
  await expect(line.locator('[data-zero]')).toHaveText('0');
  await line.getByRole('button', { name: /^Legacy 2,/ }).click();
  await expect(page).toHaveURL(/n=sample/);
  const card = page.locator('[data-arrival]');
  await expect(card).toContainText('Legacy 2');
  await expect(card).toContainText('Lisbon');
  await expect(card.locator('[data-sample-stamp]')).toBeVisible();
  await line.getByRole('button', { name: /^Legacy 2,/ }).press('ArrowRight');
  await expect(card).toContainText('Legacy 1');
  await card.getByRole('button', { name: 'Open its record' }).click();
  await expect(page.locator('[data-board-record]')).toBeVisible();
});

test('legacy and size narrow the numbers, and the board follows', async ({ page }) => {
  await page.goto('/atlas?face=planet');
  const numbers = page.locator('[data-claim-line] button');
  await expect(page.locator('[data-next="new"]')).toBeAttached();
  await expect.poll(() => numbers.count()).toBeGreaterThan(7);
  const all = await numbers.count();
  await page.locator('[data-arrivals-kind="legacy"]').click();
  await expect(page).toHaveURL(/lt=legacy/);
  await expect.poll(() => numbers.count()).toBeLessThan(all);
  expect(await numbers.evaluateAll((all) => all.every((b) => b.getAttribute('aria-label')?.startsWith('Legacy ')))).toBe(true);
  await page.locator('[data-arrivals-size]').selectOption('large');
  await expect(page).toHaveURL(/lz=large/);
  await expect(page.locator('[data-board-kind]')).toHaveValue('legacy');
});

test('the next number at each end is an open door, and nothing runs off the page', async ({ page }) => {
  await page.goto('/atlas?face=planet');
  await expect(page.locator('[data-next="legacy"]')).toHaveAttribute('href', /\/door$/);
  await expect(page.locator('[data-next="new"]')).toHaveAttribute('href', /\/creations$/);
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
