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
// is a large piece with the questions as lights around it, not a panel (22 December).
test('G57: the for-sale page has no garden, and the garden is the piece, large, with his questions as lights around it', async ({ page }, info) => {
  const sent: string[] = [];
  page.on('request', (r) => { if (r.method() !== 'GET' && /\/api\/(keeper|collector)/.test(r.url())) sent.push(r.url()); });
  await page.goto('/creations/UL-102?as=caretaker');
  await expect(page.locator('[data-claim-or-buy]')).toHaveCount(1);
  // The configurator heads its extras "Add to your piece" (H23); what may not be here is a way into the garden.
  await expect(page.locator('main a[href*="/garden"]')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Add to your piece' }).or(page.getByRole('button', { name: 'Add to your piece' }))).toHaveCount(0);

  await page.goto('/creations/UL-102/garden');
  const garden = page.locator('[data-v2="garden-piece"]');
  await expect(garden).toBeVisible();
  await expect(garden.locator('[data-garden-sample]')).toBeVisible();
  const art = garden.locator('.gx-art');
  const box = await art.boundingBox();
  const vp = page.viewportSize()!;
  // the piece is the centre of the page: large on desktop, over half the width on a phone, with the lights around it
  expect(box!.width).toBeGreaterThan(info.project.name === 'chromium' ? vp.height * 0.35 : vp.width * 0.5);
  await expect(garden.locator('[data-garden-about]')).toHaveCount(1);
  await expect(garden.locator('[data-stop="card"] a')).toHaveAttribute('href', /mandalacodes/);

  await garden.locator('[data-garden-card="breath-away"]').click();
  // Only words that will shine are carved; words kept private can still be destroyed (G77).
  await expect(garden.locator('[data-stone-line]')).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/garden-${test.info().project.name}.png` });
  await garden.locator('.gx-field').fill('The night the valley went silent.');
  await garden.locator('.gx-home', { hasText: 'Keep it with the piece' }).click();
  await expect(garden.locator('[data-stone-line]')).toHaveCount(0);
  await garden.locator('.gx-place').click();
  await expect(garden.locator('[data-garden-landed]')).toBeVisible();
  await expect(garden.locator('[data-garden-card="breath-away"] [data-garden-mark]')).toHaveAttribute('data-garden-mark', 'keep');
  await expect(garden.locator('[data-caretaker-back]')).toHaveAttribute('href', /\/creations\//);
  expect(sent).toEqual([]);
});
