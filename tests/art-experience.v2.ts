import { expect, test, type Page } from '@playwright/test';

const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN89+5dPQAJBgPKZf3H0QAAAABJRU5ErkJggg==', 'base64');

/** Synthetic stock: fixture B on UL-102. Only FIXTURE-UL48-ready is available. */
const FIXTURE_B = {
  ok: true,
  originals: [
    { id: 'FIXTURE-UL48-placed', artworkId: 'UL-102', size: '90 cm', status: 'collected', dispatchRegion: null },
    { id: 'FIXTURE-UL48-ready', artworkId: 'UL-102', size: '90 cm', status: 'available', dispatchRegion: 'Bali' },
  ],
};

async function stub(page: Page, originals: unknown | 'down') {
  await page.route('**/media/**', (r) => r.fulfill({ contentType: 'image/png', body: PIXEL }));
  await page.route('**/api/**', (r) => {
    if (r.request().url().includes('/api/originals')) {
      return originals === 'down'
        ? r.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false}' })
        : r.fulfill({ contentType: 'application/json', body: JSON.stringify(originals) });
    }
    return r.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
}

test('T01: each size of UL-102 says something true, and the inquiry carries the size', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/creations/doorways-of-the-unknown-48');
  const status = page.locator('[data-status]');
  await expect(status).toHaveText(/90 cm · Original available now · ships from Bali/);
  await expect(page.getByText('$3,000')).toBeVisible();

  await page.getByRole('button', { name: '29 cm' }).click();
  await expect(status).toHaveText(/29 cm · Made to order/);
  await expect(page).toHaveURL(/size=29\+cm|size=29%20cm/);
  await expect(page.getByText('$295')).toBeVisible();
  await page.getByRole('link', { name: 'Ask about this size' }).click();
  await expect(page).toHaveURL(/\/inquire\?piece=UL-102&size=29\+cm&mode=purchase/);
  await expect(page.getByText('Doorways Of The Unknown - 48')).toBeVisible();
  await expect(page.getByText(/29 cm/).first()).toBeVisible();
  await expect(page.getByText('$295')).toBeVisible();
});

test('never claims available when the stock record is down', async ({ page }) => {
  await stub(page, 'down');
  await page.goto('/creations/doorways-of-the-unknown-48?size=90%20cm');
  await expect(page.locator('[data-status]')).toHaveText(/Confirm availability/);
  await expect(page.getByText(/available now/i)).toHaveCount(0);

  await page.goto('/collection?available=1');
  await expect(page.getByText('Availability could not be checked right now', { exact: false })).toBeVisible();
  await expect(page.locator('[data-v2="collection"] li')).toHaveCount(0);
});

test('Available filter shows only counted originals and survives Back', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/collection');
  await page.getByRole('button', { name: 'Available now' }).click();
  await expect(page).toHaveURL(/available=1/);
  await expect(page.locator('[data-v2="collection"] li')).toHaveCount(1);
  await page.getByRole('link', { name: /Doorways Of The Unknown/ }).click();
  await expect(page.locator('[data-v2="work-page"]')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/available=1/);
  await expect(page.getByRole('button', { name: 'Available now' })).toHaveAttribute('aria-pressed', 'true');
});

test('opening shows the three ways in without scrolling on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await stub(page, FIXTURE_B);
  await page.goto('/');
  for (const name of ['Available originals', 'Commission a piece', 'Explore the Atlas']) {
    await expect(page.getByRole('link', { name })).toBeInViewport();
  }
});

test('old id URLs still land on the work page', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/creations/UL-102');
  await expect(page).toHaveURL(/\/creations\/doorways-of-the-unknown-48/);
});

test('version 2 screens have no serious accessibility issues', async ({ page }) => {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  await stub(page, FIXTURE_B);
  for (const path of ['/', '/collection', '/creations/doorways-of-the-unknown-48']) {
    await page.goto(path);
    await page.locator('[data-v2]').first().waitFor();
    await page.waitForTimeout(2500); // let the page fade-in finish, as tests/a11y-contrast.spec.ts does
    const results = await new AxeBuilder({ page }).include('[data-v2]').analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.flatMap((v) => v.nodes.map((n) => `${path}: ${v.id} ${n.target.join(' ')} ${n.failureSummary?.split('\n')[1] ?? ''}`))).toEqual([]);
  }
});
