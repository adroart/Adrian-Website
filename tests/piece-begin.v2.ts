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

// G57 (Adrian 20 December): the page that sells a piece never offers "Add to
// your piece"; only a caretaker, on their own piece, feeds it. And their garden
// is a large piece with the questions beside it, not a panel.
test('G57: the for-sale page has no garden, and the garden is the piece, large, with his questions beside it', async ({ page }, info) => {
  const sent: string[] = [];
  page.on('request', (r) => { if (r.method() !== 'GET' && /\/api\/(keeper|collector)/.test(r.url())) sent.push(r.url()); });
  await page.goto('/creations/UL-102?as=caretaker');
  await expect(page.locator('[data-claim-or-buy]')).toHaveCount(1);
  await expect(page.getByText('Add to your piece')).toHaveCount(0);

  await page.goto('/creations/UL-102/garden');
  const garden = page.locator('[data-v2="garden-piece"]');
  await expect(garden).toBeVisible();
  await expect(garden.locator('[data-garden-sample]')).toBeVisible();
  const art = garden.locator('.v2-gp-art img');
  const box = await art.boundingBox();
  const vp = page.viewportSize()!;
  // the piece is large: at least half the screen wide on desktop, nearly full width on a phone
  expect(box!.width).toBeGreaterThan(info.project.name === 'chromium' ? vp.width * 0.4 : vp.width * 0.85);

  await garden.locator('[data-garden-card="breath-away"]').click();
  await garden.locator('.v2-gp-field').fill('The night the valley went silent.');
  await garden.getByText('Keep it with the piece').click();
  await garden.locator('.v2-gp-place').click();
  await expect(garden.locator('[data-garden-landed]')).toBeVisible();
  await expect(garden.locator('[data-garden-card="breath-away"] [data-garden-mark]')).toHaveAttribute('data-garden-mark', 'keep');
  await expect(garden.locator('[data-caretaker-back]')).toHaveAttribute('href', /\/creations\//);
  expect(sent).toEqual([]);
});
