import { expect, test } from '@playwright/test';

/**
 * A slow picture still arrives large and bright (Adrian, 29 December 2026: "Why does the preview load like this?").
 * The follower measured the art before its picture had a size, read it as scrolled away, and dimmed it until the first scroll.
 */
test('the art stays bright and large at the head of the page when its picture is slow', async ({ page }) => {
  await page.route(/\/v2\/cutouts\//, async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.continue();
  });
  await page.goto('/creations/doorways-of-the-unknown-48');
  const art = page.locator('.v2-piece-art');
  await expect.poll(() => art.locator('.v2-piece-img').evaluate((i: HTMLImageElement) => i.naturalWidth), { timeout: 15000 }).toBeGreaterThan(0);
  await page.waitForTimeout(300);
  await expect(art).toBeVisible();
  await expect(page.locator('[data-piece-follower]')).toHaveCSS('opacity', '0');
});
