import { expect, test } from '@playwright/test';

// G51 (Adrian 18 December): registering a piece in v2, the existing journey in
// his locked words. Until the caretaker switch is on it is a sample that sends nothing.
test('G51: from the garden, a piece is registered step by step: code, vault, the four, the gathering, its light', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (r) => { if (r.method() !== 'GET' && /\/api\/(keeper|collector)/.test(r.url())) sent.push(r.url()); });
  await page.goto('/atlas');
  await page.locator('[data-feed-garden]').click();
  await page.locator('[data-garden-begin] a').click();
  const begin = page.locator('[data-v2="begin"]');
  await expect(begin).toHaveAttribute('data-begin-mode', 'sample');
  await expect(begin.locator('[data-begin-step="code"]')).toContainText('Turn the piece over.');

  // A code that is not true says so in his words.
  await begin.locator('[data-begin-code]').fill('ABCDEFGH23456789');
  await expect(begin.locator('[data-begin-wrong]')).toContainText('The code is not true');

  // Sixteen ones open the vault.
  await begin.locator('[data-begin-code]').fill('1111111111111111');
  const vault = begin.locator('[data-begin-step="true"]');
  await expect(vault).toContainText('The code is true');
  await expect(vault).toContainText('is real, and it is in your hands');
  await vault.locator('[data-begin-press="continue"]').click();

  // The four: tap anywhere, no skip.
  for (const head of ['You felt the pull', 'The resonant grid', 'When you focus your love, it grows', 'It carries on']) {
    const four = begin.locator('.v2-begin-four');
    await expect(four).toContainText(head);
    await expect(begin.getByText('Skip', { exact: false })).toHaveCount(0);
    await four.click();
  }

  // Where it lives: a city is required.
  const lives = begin.locator('[data-begin-step="lives"]');
  await expect(lives).toContainText('A light must live somewhere.');
  await expect(lives.locator('[data-begin-press="continue"]')).toBeDisabled();
  await lives.locator('[data-begin-field="city"]').fill('Ubud');
  await lives.locator('[data-begin-press="continue"]').click();

  // Who you are: a wrong date shows its hint; skipping opens the why.
  const who = begin.locator('[data-begin-step="who1"]');
  await who.locator('[data-begin-field="date"]').fill('soon');
  await who.locator('[data-begin-press="continue"]').click();
  await expect(who.locator('[data-begin-field="date"]')).toHaveAttribute('aria-invalid', 'true');
  await who.locator('[data-begin-quiet="skip"]').click();
  await expect(begin.locator('[data-begin-step="explain"]')).toContainText('What this is for');
  await begin.locator('[data-begin-quiet="skip-anyway"]').click();

  // Your links, then the light.
  const links = begin.locator('[data-begin-step="who2"]');
  await expect(links).toContainText('Your links');
  await links.locator('[data-begin-field="site"]').fill('example.com');
  await links.locator('[data-begin-press="continue"]').click();
  await expect(begin.locator('[data-begin-step="ignition"] h1')).toHaveText('You are Light 47');
  expect(sent).toEqual([]);
});
