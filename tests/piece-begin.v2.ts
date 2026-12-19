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

// Adrian 18 December: one version for the phone, one for the desk, never the phone stretched.
test('desktop shows the piece beside his journey; the phone shows the journey alone', async ({ page }, info) => {
  await page.goto('/creations/UL-102/begin');
  const piece = page.locator('[data-v2="caretaker-piece"]');
  const frame = page.locator('.v2-caretaker-house .collector-frame').first();
  await expect(frame).toBeVisible();
  if (info.project.name === 'chromium') {
    await expect(piece).toBeVisible();
    await expect(piece).toContainText('Doorways Of The Unknown');
    const box = await frame.boundingBox();
    expect(box!.width).toBeLessThanOrEqual(601);
  } else {
    await expect(piece).toBeHidden();
  }
});

// G56 (Adrian 19 December, "Yes, one page, warmed for you"): the piece page is
// the caretaker's home. A stranger sees the doors to claim, begin and buy; its
// own caretaker sees the glow and Add to your piece, and the garden opens in
// place. While the caretaker switch is off, ?as=caretaker shows it as a sample.
test('G56: a stranger sees the doors, its caretaker sees the page warmed and the garden in place', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (r) => { if (r.method() !== 'GET' && /\/api\/(keeper|collector)/.test(r.url())) sent.push(r.url()); });
  await page.goto('/creations/UL-102');
  await expect(page.locator('[data-claim-or-buy]')).toHaveCount(1);
  await expect(page.locator('[data-your-piece]')).toHaveCount(0);

  await page.goto('/creations/UL-102?as=caretaker');
  const band = page.locator('[data-your-piece]');
  await expect(band).toHaveAttribute('data-your-piece', 'sample');
  await expect(page.locator('[data-claim-or-buy]')).toHaveCount(0);
  await expect(page.locator('[data-caretaker-doors]')).toHaveCount(0);
  const door = band.locator('[data-your-piece-door]');
  await expect(door).toContainText('Add to your piece');
  await door.click();
  await expect(door).toHaveAttribute('aria-expanded', 'true');
  const garden = band.locator('.v2-garden-in-place');
  await expect(garden.locator('[data-garden-card="dream"]')).toBeVisible({ timeout: 15000 });
  await expect(page).toHaveURL(/\/creations\/[^/]+\?as=caretaker$/);
  await door.click();
  await expect(garden.locator('[data-garden-card="dream"]')).toHaveCount(0);
  expect(sent).toEqual([]);
});
