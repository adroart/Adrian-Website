import { expect, test } from '@playwright/test';

// G52 (Adrian 18 December): registering a piece in v2 is his own journey,
// borrowed and fitted, never a copy. Until the caretaker switch it is his walk-through.
test('G52: a piece opens his own code page under the new bar, and sixteen ones open the vault', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (r) => { if (r.method() !== 'GET' && /\/api\/(keeper|collector)/.test(r.url())) sent.push(r.url()); });
  await page.goto('/creations/UL-102/begin');
  const house = page.locator('[data-v2="caretaker-house"]');
  await expect(house).toHaveAttribute('data-house-start', 'begin');
  await expect(house).toContainText('Turn the piece over.');
  await expect(page.locator('[data-v2-furniture="menu"]')).toHaveCount(1);
  await house.locator('input[maxlength="16"]').fill('1111111111111111');
  await house.getByRole('button', { name: 'Unlock' }).click();
  await expect(house).toContainText('The code is true', { timeout: 15000 });
  // His sample piece is swapped for the real one, as the live journey does.
  await expect(house).toContainText('Doorways Of The Unknown');
  await expect(house).not.toContainText('Earth’s Breath');
  expect(sent).toEqual([]);
});
