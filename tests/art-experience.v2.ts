import { expect, test, type Page } from '@playwright/test';

/**
 * Version 2, phase 1 (todo/plans/rebuild/framework/structure.md). Runs with
 * VITE_ART_EXPERIENCE=1 via playwright.v2.config.ts. Every API is stubbed:
 * nothing here reads or writes a real database or sends a real email.
 */

const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN89+5dPQAJBgPKZf3H0QAAAABJRU5ErkJggg==', 'base64');

/** Synthetic stock: fixture B on UL-102. Only FIXTURE-UL48-ready is available. */
const FIXTURE_B = {
  ok: true,
  originals: [
    { id: 'FIXTURE-UL48-placed', artworkId: 'UL-102', size: '90 cm', status: 'collected', dispatchRegion: null },
    { id: 'FIXTURE-UL48-ready', artworkId: 'UL-102', size: '90 cm', status: 'available', dispatchRegion: 'Bali' },
  ],
};
const NOTHING_COUNTED = { ok: true, originals: [] };

const PIECE = '/creations/doorways-of-the-unknown-48';

/** Every v2 room, and whether it ends at the Globe foot. */
const ROUTES: Array<[string, boolean]> = [
  ['/', true],
  ['/creations', false], // Wander: the globe foot lives on See all
  ['/creations?view=all', true],
  [PIECE, true],
  ['/room/doorways-of-the-unknown-48', true],
  ['/gallery', true],
  ['/making', true],
  ['/atlas', false], // the Atlas is the globe
  ['/commission', true],
  ['/commission/spaces', true],
  ['/commission/personal', true],
  ['/about', true],
];

async function stub(page: Page, originals: unknown | 'down', inquiries: unknown[] = []) {
  await page.route('**/media/**', (r) => r.fulfill({ contentType: 'image/png', body: PIXEL }));
  await page.route(/adrianrasmussen\.com/, (r) => r.fulfill({ contentType: 'image/png', body: PIXEL }));
  await page.route('**/api/**', (r) => {
    const url = r.request().url();
    if (url.includes('/api/originals')) {
      return originals === 'down'
        ? r.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false}' })
        : r.fulfill({ contentType: 'application/json', body: JSON.stringify(originals) });
    }
    if (url.includes('/api/inquire') && r.request().method() === 'POST') {
      inquiries.push(r.request().postDataJSON());
      return r.fulfill({ contentType: 'application/json', body: '{"ok":true}' });
    }
    return r.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
}

test('T01: each size of UL-102 says something true, and the inquiry carries the size', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto(PIECE);
  const status = page.locator('[data-layer="details"] [data-status]');
  await expect(status).toHaveText(/90 cm · Original available now · ships from Bali/);
  await expect(page.getByText('$3,000')).toBeVisible();

  await page.getByRole('button', { name: '29 cm' }).click();
  await expect(status).toHaveText(/29 cm · Made to order/);
  await expect(page).toHaveURL(/size=29\+cm|size=29%20cm/);
  await expect(page.getByText('$295')).toBeVisible();
  await page.getByRole('link', { name: 'Ask about this size' }).click();
  await expect(page).toHaveURL(/\/inquire\?piece=UL-102&size=29\+cm&mode=purchase/);
  await expect(page.getByText('Doorways Of The Unknown - 48')).toBeVisible();
  await expect(page.getByText('$295')).toBeVisible();
});

test('never claims available when the stock record is down', async ({ page }) => {
  await stub(page, 'down');
  await page.goto(`${PIECE}?size=90%20cm`);
  await expect(page.locator('[data-layer="details"] [data-status]')).toHaveText(/Confirm availability/);
  await expect(page.getByText(/available now/i)).toHaveCount(0);

  await page.goto('/creations?view=all&available=1');
  await expect(page.getByText('Availability could not be checked right now', { exact: false })).toBeVisible();
  await expect(page.locator('[data-v2="collection"] ul li')).toHaveCount(0);
});

test('no room says available for a work with no counted original', async ({ page }) => {
  await stub(page, NOTHING_COUNTED);
  for (const [path] of ROUTES) {
    await page.goto(path);
    await page.locator('[data-v2-shell]').waitFor();
    await page.waitForTimeout(300);
    const text = await page.locator('body').innerText();
    expect(text, path).not.toMatch(/originals? available now/i);
  }
});

test('the old /collection address lands on See all with its filters', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/collection?available=1');
  await expect(page).toHaveURL(/\/creations\?available=1&view=all/);
  await expect(page.locator('[data-v2="collection"] ul li')).toHaveCount(1);
  await page.goto('/creations?view=archive&available=1');
  await expect(page.locator('[data-collection-view="all"]')).toBeVisible();
});

test('Available shows only counted originals and survives Back', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/creations?view=all');
  await page.getByRole('button', { name: 'Available', exact: true }).click();
  await expect(page).toHaveURL(/available=1/);
  await expect(page.locator('[data-v2="collection"] ul li')).toHaveCount(1);
  await page.locator('[data-v2="collection"] ul li a').first().click();
  await expect(page.locator('[data-v2="piece"]')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/available=1/);
  await expect(page.getByRole('button', { name: 'Available', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('opening shows the three ways in without scrolling on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await stub(page, FIXTURE_B);
  await page.goto('/');
  for (const name of ['Available originals', 'Commission a piece', 'Explore the Atlas']) {
    await expect(page.getByRole('navigation', { name: 'Ways in' }).getByRole('link', { name })).toBeInViewport();
  }
});

test('old id URLs still land on the piece page, and on the room', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/creations/UL-102');
  await expect(page).toHaveURL(/\/creations\/doorways-of-the-unknown-48/);
  await page.goto('/room/UL-102?size=58+cm');
  await expect(page).toHaveURL(/\/room\/doorways-of-the-unknown-48\?size=58/);
});

for (const width of [390, 1440]) {
  test(`every room renders at ${width} px with no sideways scroll and ends at the globe`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 800 ? 844 : 900 });
    await stub(page, FIXTURE_B);
    for (const [path, foot] of ROUTES) {
      await page.goto(path);
      await expect(page.locator('[data-v2-shell]'), path).toBeVisible();
      await expect(page.locator('[data-v2]').first(), path).toBeVisible();
      await expect(page.locator('h1'), path).toHaveCount(1);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(1);
      await expect(page.locator('[data-v2-furniture="globe-foot"]'), path).toHaveCount(foot ? 1 : 0);
    }
  });
}

test('no em or en dash, no banned phrase, and no oracle in the visible copy', async ({ page }) => {
  await stub(page, FIXTURE_B);
  for (const [path] of [...ROUTES, [`${PIECE}?show=layers`, true] as [string, boolean]]) {
    await page.goto(path);
    await page.locator('[data-v2-shell]').waitFor();
    await page.waitForTimeout(300);
    const text = await page.locator('[data-v2-shell]').innerText();
    expect(text, path).not.toMatch(/[–—]/);
    expect(text, path).not.toMatch(/wall\s+art/i);
    // The biography on /about names Adrian's oracle cards; the rule is about the art pages.
    if (path !== '/about') expect(text, path).not.toMatch(/oracle/i);
  }
});

test('collector isolation: no v2 furniture inside the collector house', async ({ page }) => {
  await stub(page, FIXTURE_B);
  for (const path of ['/works/UL-102', '/viewing/not-a-token', '/account']) {
    await page.goto(path);
    await page.waitForTimeout(800);
    await expect(page.locator('[data-v2-shell]'), path).toHaveCount(0);
    await expect(page.locator('[data-v2-furniture]'), path).toHaveCount(0);
  }
});

test('the dissection slider pulls the placeholder layers apart and back', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto(`${PIECE}?show=layers`);
  await expect(page.getByText('Placeholder layers, not the real piece')).toBeVisible();
  const layers = page.locator('[data-layer-index]');
  expect(await layers.count()).toBeGreaterThanOrEqual(5);
  expect(await layers.count()).toBeLessThanOrEqual(7);
  await expect(page.getByText(/Layer 1 · Back board/)).toBeVisible();
  const top = layers.last();
  const z = async () => Number((await top.evaluate((el) => (el as HTMLElement).style.transform)).match(/translateZ\((-?[\d.]+)px\)/)![1]);
  const closed = await z();
  const slider = page.getByRole('slider', { name: 'Pull the layers apart' });
  await slider.fill('100');
  await expect.poll(z).toBeGreaterThan(closed + 100);
  await slider.fill('0');
  await expect.poll(z).toBe(closed);
});

test('with reduced motion the layers are shown side by side, still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await stub(page, FIXTURE_B);
  await page.goto(`${PIECE}?show=layers`);
  await expect(page.locator('[data-dissection="still"]')).toBeVisible();
  await expect(page.locator('[data-dissection="3d"]')).toHaveCount(0);
  await expect(page.getByText('Placeholder layers, not the real piece')).toBeVisible();
});

test('the light switcher is labelled a preview and keeps its light in the URL', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto(PIECE);
  await expect(page.getByText(/Preview of the light study/)).toBeVisible();
  await page.getByRole('group', { name: 'Light' }).getByRole('button', { name: 'Evening' }).click();
  await expect(page).toHaveURL(/light=evening/);
  await expect(page.locator('[data-light="evening"]')).toBeVisible();
});

test('honest labels: the room and the hall say what they are', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/room/doorways-of-the-unknown-48?size=90+cm');
  await expect(page.locator('[data-honest-label]').first()).toContainText(/Room study/i);
  await expect(page.locator('[data-room-work]')).toHaveAttribute('data-width-cm', '90');
  await page.goto('/gallery');
  await expect(page.locator('[data-honest-label]').first()).toContainText(/Virtual hall/i);
});

test('Wander brings a work forward with Open and Back', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/creations');
  // Arrival centres one work in the canvas; tap the middle of it.
  await expect(page.locator('[data-wander-work]').first()).toBeAttached();
  const box = (await page.getByRole('region', { name: /^Wander/ }).boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  const dialog = page.locator('[data-wander-forward]');
  await expect(dialog.getByRole('link', { name: 'Open' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Back' }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('link', { name: 'See all' }).last().click();
  await expect(page.locator('[data-collection-view="all"]')).toBeVisible();
});

test('a personal commission asks one question at a time and sends through the inquiry', async ({ page }) => {
  const sent: unknown[] = [];
  await stub(page, FIXTURE_B, sent);
  await page.goto('/commission/personal?piece=UL-102');
  await page.getByLabel('What would you love this piece to hold for you?').fill('A quiet place for mornings.');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('And your name?').fill('Test Visitor');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('Where can Adrian write back to you?').fill('visitor@example.com');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('This is what will be sent')).toBeVisible();
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('Your message is on its way to the studio.')).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ name: 'Test Visitor', email: 'visitor@example.com', commissionType: 'personal', door: 'personal', pieceId: 'UL-102' });
});

test('version 2 rooms have no serious accessibility issues', async ({ page }) => {
  test.setTimeout(180_000);
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  await stub(page, FIXTURE_B);
  const problems: string[] = [];
  for (const [path] of [...ROUTES, [`${PIECE}?show=layers`, true] as [string, boolean]]) {
    await page.goto(path);
    await page.locator('[data-v2]').first().waitFor();
    await page.waitForTimeout(2000); // let the fade-in finish, as tests/a11y-contrast.spec.ts does
    const results = await new AxeBuilder({ page }).include('[data-v2-shell]').analyze();
    for (const v of results.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical')) {
      for (const n of v.nodes) problems.push(`${path}: ${v.id} ${n.target.join(' ')} ${n.failureSummary?.split('\n')[1] ?? ''}`);
    }
  }
  expect(problems).toEqual([]);
});
