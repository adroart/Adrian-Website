import { expect, test, type Page } from '@playwright/test';

/**
 * What the walk of 25 December 2026 found and fixed (canon/journeys.md, J12 and J19 to J23).
 * Every API is stubbed: nothing here reads or writes a database.
 */
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN89+5dPQAJBgPKZf3H0QAAAABJRU5ErkJggg==', 'base64');

async function stub(page: Page) {
  await page.route('**/media/**', (r) => r.fulfill({ contentType: 'image/png', body: PIXEL }));
  await page.route(/adrianrasmussen\.com/, (r) => r.fulfill({ contentType: 'image/png', body: PIXEL }));
  await page.route('**/api/**', (r) => r.fulfill({ status: 404, json: {} }));
}

test('J12: one commission conversation; the older form is only for asking about one piece', async ({ page }) => {
  await stub(page);
  await page.goto('/inquire');
  await expect(page).toHaveURL(/\/commission$/);
  await page.goto('/inquire?piece=SIG-112&mode=purchase');
  await expect(page.getByRole('heading', { name: 'Metamorphosis' }).first()).toBeVisible();
});

test('J19: a viewing link that does not exist never shows the sample made for someone else', async ({ page }) => {
  await stub(page);
  await page.goto('/viewing/no-such-link');
  await expect(page.getByRole('heading', { name: 'Viewing not available' })).toBeVisible();
  await expect(page.getByText('For Daniel')).toHaveCount(0);
});

test('J20: a piece’s record, the code index and the account have one way back, no old menu, and v2’s faces', async ({ page }) => {
  await stub(page);
  for (const path of ['/works/UL-102', '/qr', '/account']) {
    await page.goto(path);
    await expect(page.locator('[data-account-way-back] a').first(), path).toHaveAttribute('href', '/');
    await expect(page.getByRole('contentinfo'), path).toHaveCount(0);
    const title = page.locator('main h1').first();
    await expect(title, path).toBeVisible();
    expect(await title.evaluate((e) => getComputedStyle(e).fontFamily), path).toMatch(/^"?Jost/);
  }
});

test('J21: no page can be dragged sideways', async ({ page }) => {
  await stub(page);
  for (const path of ['/atlas', '/qr', '/creations/multidimensional-art', '/creations/illuminated-works']) {
    await page.goto(path);
    await expect(page.locator('h1').first(), path).toBeVisible();
    await page.evaluate(() => window.scrollTo(400, document.body.scrollHeight));
    // clientWidth, not innerWidth: a phone's innerWidth grows with whatever sticks out.
    expect(await page.evaluate(() => [window.scrollX, document.documentElement.scrollWidth - document.documentElement.clientWidth]), path).toEqual([0, 0]);
  }
});

test('J22: before any scroll the way back to all works covers neither the piece’s name nor its price', async ({ page }) => {
  await stub(page);
  for (const path of ['/creations/metamorphosis', '/creations/ease-in-this-9']) {
    await page.goto(path);
    const back = page.locator('[data-board-back]');
    await expect(back).toBeVisible();
    const covered = await page.evaluate(() => {
      const b = document.querySelector('[data-board-back]')!.getBoundingClientRect();
      return [...document.querySelectorAll('main h1, main [data-configurator] button, main [data-config-price]')].filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top;
      }).length;
    });
    expect(covered, path).toBe(0);
  }
});

test('H24: on a phone the way back to all works steps aside while reading down and returns on a scroll up', async ({ page }) => {
  await stub(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/creations/doorways-of-the-unknown-48');
  const back = page.locator('[data-board-back]');
  await expect(back).toBeVisible();
  for (let y = 0; y <= 1600; y += 200) { await page.evaluate((v) => window.scrollTo(0, v), y); await page.waitForTimeout(60); }
  await expect(back).toHaveAttribute('data-folded', '');
  await expect.poll(() => back.evaluate((e) => getComputedStyle(e).opacity)).toBe('0');
  await page.evaluate(() => window.scrollTo(0, 1500));
  await expect(back).not.toHaveAttribute('data-folded', '');
  await expect.poll(() => back.evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
});

test('H25: on a phone See all keeps series and sizes to one line each, and the first works show on the first screen', async ({ page }) => {
  await stub(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/creations?view=all');
  await expect(page.locator('[role="group"][aria-label="Size"] > button').first()).toBeVisible();
  for (const name of ['Series', 'Size']) {
    const tops = await page.locator(`[role="group"][aria-label="${name}"] > button`).evaluateAll((bs) => new Set(bs.map((b) => Math.round(b.getBoundingClientRect().top))).size);
    expect(tops, name).toBe(1);
  }
  const firstWork = await page.locator('[data-v2="collection"] a[href^="/creations/"] img').first().boundingBox();
  expect(firstWork!.y).toBeLessThan(844);
});

test('J23: praise nobody gave shows only with Adrian’s notes on, and carries its stamp', async ({ page }) => {
  await stub(page);
  await page.goto('/commission/spaces');
  await expect(page.locator('h1').first()).toBeVisible();
  await expect(page.locator('[data-kind-words^="sample"]')).toHaveCount(0);
  await page.goto('/commission/spaces?notes=1');
  await expect(page.locator('[data-kind-words^="sample"] [data-sample-stamp]').first()).toBeVisible();
});

test('D12: the sign-in panel is not a white sheet on the dark site', async ({ page }) => {
  await stub(page);
  await page.goto('/account');
  await page.getByRole('button', { name: /sign in/i }).first().click();
  const light = await page.getByLabel('Email', { exact: true }).evaluate((e) => {
    const c = document.createElement('canvas').getContext('2d')!;
    c.fillStyle = getComputedStyle(e).backgroundColor;
    c.fillRect(0, 0, 1, 1);
    return Math.max(...c.getImageData(0, 0, 1, 1).data.slice(0, 3));
  });
  expect(light).toBeLessThan(80);
});

test('J25: a piece’s garden and its fire say which piece they are to a screen reader', async ({ page }) => {
  await stub(page);
  for (const path of ['/creations/creation-unfolding/garden', '/creations/creation-unfolding/begin', '/wall/SIG-112']) {
    await page.goto(path);
    await expect(page.locator('main').getByRole('heading', { level: 1 }), path).toHaveCount(1);
  }
});

test('J26: asking for a piece keeps the piece in view, and a chosen size arrives at its own conversation', async ({ page }) => {
  await stub(page);
  await page.goto('/inquire?piece=UL-102&size=58+cm&mode=purchase&availability=Made+to+order');
  await expect(page.locator('[data-purchase-head] img')).toBeVisible();
  await page.waitForTimeout(1200); // the old page slid past the picture 400 ms after arriving
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.locator('[data-back-to-piece]')).toHaveAttribute('href', /\/creations\//);

  await page.goto('/commission/personal?piece=UL-102&size=150+cm#conversation');
  await expect(page.locator('#conversation')).toBeInViewport();
  await expect.poll(() => page.locator('#conversation').evaluate((el) => Math.abs(el.getBoundingClientRect().top))).toBeLessThan(120);
  await expect(page.getByRole('radio', { name: /^Statement/ })).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('[data-said-range]')).toHaveCount(0); // nothing is sent as a choice until it is chosen
  await expect(page.locator('[data-back-to-piece]')).toHaveAttribute('href', /\/creations\//);
});

test('a new page opens at its top at once, never sliding up from where the last one was', async ({ page }) => {
  await stub(page);
  await page.goto('/creations/doorways-of-the-unknown-48');
  await expect(page.locator('[data-config-go]')).toBeVisible();
  await page.waitForTimeout(3000); // the arrival holds the page for a moment (P50)
  await page.evaluate(() => window.scrollTo({ top: 900, behavior: 'instant' }));
  await page.locator('[data-config-size]').last().evaluate((el: HTMLElement) => el.click());
  // Every scroll the next page makes on its own is recorded: only the top is allowed.
  await page.evaluate(() => {
    const w = window as unknown as { calls: unknown[] };
    w.calls = [];
    const real = window.scrollTo.bind(window);
    window.scrollTo = ((...a: unknown[]) => { w.calls.push(a[0]); (real as (...x: unknown[]) => void)(...a); }) as typeof window.scrollTo;
  });
  await page.locator('a[href="/studio"]:visible').first().click();
  await expect(page).toHaveURL(/\/studio/);
  await expect.poll(() => page.evaluate(() => (window as unknown as { calls: unknown[] }).calls)).toContainEqual({ top: 0, left: 0, behavior: 'instant' });
});
