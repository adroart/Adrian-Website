import { expect, test, type Page } from '@playwright/test';

/**
 * The dream board on the v2 Atlas (canon/rulings.md G32), after Adrian's own
 * board on Mandala Codes. Every API is stubbed: nothing here reads or writes
 * a real database.
 */

const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN89+5dPQAJBgPKZf3H0QAAAABJRU5ErkJggg==', 'base64');

const CITY = { id: 'denpasar-id', city: 'Denpasar', country: 'Indonesia', lat: -8.65, lng: 115.2167 };
const WALL = {
  ok: true,
  next: null,
  entries: [
    { id: 'cga-1', kind: 'answer', body: 'Above the table where we eat.', question: 'Where it hangs', sharedAt: '2026-12-15T00:00:00.000Z', artworkId: 'UL-102', title: null, series: null, publicCode: 'AR-ONE23456', light: 47, city: CITY },
    { id: 'dream-2', kind: 'dream', body: 'That the children of this street find their way home.', question: null, sharedAt: '2026-12-13T00:00:00.000Z', artworkId: 'MAN-004', title: null, series: null, publicCode: null, light: null, city: null },
    { id: 'dream-1', kind: 'dream', body: 'That the children never doubt they were wanted.', question: null, sharedAt: '2026-12-14T00:00:00.000Z', artworkId: 'UL-102', title: null, series: null, publicCode: 'AR-ONE23456', light: 47, city: CITY, signedBy: { name: 'Miriam', links: [{ kind: 'instagram', url: 'https://www.instagram.com/miriam.home' }, { kind: 'website', url: 'javascript:alert(1)' }] }, email: 'never@example.com' },
  ],
};

async function stub(page: Page, wall: unknown | 'down') {
  await page.route('**/media/**', (r) => r.fulfill({ contentType: 'image/png', body: PIXEL }));
  await page.route(/adrianrasmussen\.com/, (r) => r.fulfill({ contentType: 'image/png', body: PIXEL }));
  await page.route('**/api/**', (r) => {
    const url = r.request().url();
    if (url.includes('/api/atlas/dreams')) {
      if (wall === 'down') return r.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false}' });
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify(wall) });
    }
    return r.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
}

test('every piece is a card, and the pieces holding words come first', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas');
  const board = page.locator('[data-v2="dream-board"]');
  await expect(board.getByRole('heading', { name: 'The dreams' })).toBeVisible();
  await expect(board.locator('[data-board-card]').first()).toHaveAttribute('data-holds-words', 'true');
  expect(await board.locator('[data-board-card]').count()).toBeGreaterThan(100);
  await expect(board).not.toContainText('never@example.com');
  await expect(board).not.toContainText('available');
});

test('narrowing by kind drops the others away and keeps the address', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas');
  const board = page.locator('[data-v2="dream-board"]');
  await board.getByRole('button', { name: /^Mandala/ }).click();
  await expect(page).toHaveURL(/lk=Mandala/);
  await expect.poll(async () => board.locator('[data-board-card]').count()).toBeLessThan(60);
  await board.getByRole('button', { name: 'show every piece' }).click();
  await expect(page).not.toHaveURL(/lk=/);
});

test('opening a piece grows its record in place: the dream, its signature, its answers, its art', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas');
  const board = page.locator('[data-v2="dream-board"]');
  await board.locator('[data-holds-words] button').first().click();
  await expect(page).toHaveURL(/light=UL-102/);
  const record = board.locator('[data-board-record]');
  await expect(record.locator('[data-gather-words]').first()).toHaveText('That the children never doubt they were wanted.');
  await expect(record.locator('[data-record-signature]')).toHaveText('Miriam');
  await expect(record.locator('[data-record-answers]')).toContainText('Above the table where we eat.');
  await expect(record).toContainText('Light 47 · alive in Denpasar');
  await expect(record.getByRole('link', { name: 'its page' })).toHaveAttribute('href', '/works/AR-ONE23456');
  await record.getByRole('button', { name: 'show art' }).click();
  await expect(record.locator('[data-record-face="art"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(board.locator('[data-board-record]')).toHaveCount(0);
});

test('a public code alone opens its piece', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas?light=AR-ONE23456');
  await expect(page.locator('[data-board-record] [data-gather-words]').first()).toBeVisible();
});

test('with nothing shining yet the preview lays labelled sample words on real works', async ({ page }) => {
  await stub(page, 'down');
  await page.goto('/atlas');
  const board = page.locator('[data-v2="dream-board"]');
  await expect(board.locator('[data-honest-label="placeholder"]')).toBeVisible();
  await board.locator('[data-holds-words] button').first().click();
  await expect(board.locator('[data-board-record]')).toBeVisible();
  await expect(board.locator('[data-board-record]').getByRole('link', { name: 'its page' })).toHaveCount(0);
});

test('an opened piece shows its connected pieces, each with why, and lights them on the board', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas?light=AR-ONE23456');
  const record = page.locator('[data-board-record]');
  const kin = record.locator('[data-record-kin]');
  await expect(kin).toBeVisible();
  await expect(kin.locator('[data-kin-link="MAN-004"]')).toContainText('shares "children"');
  await expect(page.locator('[data-board-card][data-kin]').first()).toBeVisible();
  await kin.locator('[data-kin-link="MAN-004"]').click();
  await expect(page).toHaveURL(/light=MAN-004/);
});

test('touching a word in a dream gathers every piece whose words carry it', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas?light=AR-ONE23456');
  const record = page.locator('[data-board-record]');
  await record.locator('[data-word-thread="children"]').first().click();
  await expect(page).toHaveURL(/lw=children/);
  await expect(page).not.toHaveURL(/light=/);
  const board = page.locator('[data-v2="dream-board"]');
  await expect(board.locator('[data-board-thread="children"]')).toBeVisible();
  await expect.poll(async () => board.locator('[data-board-card]').count()).toBe(2);
  await board.getByRole('button', { name: 'let go of the word' }).click();
  await expect(page).not.toHaveURL(/lw=/);
});

test('the art shows on every card, in connected pieces, and the opened record clears the menu bar', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas?light=AR-ONE23456');
  const record = page.locator('[data-board-record]');
  await expect(record).toBeVisible();
  const card = page.locator('[data-board-card] img').first();
  await expect.poll(async () => (await card.boundingBox())?.height ?? 0).toBeGreaterThan(40);
  const thumb = record.locator('[data-record-kin] img').first();
  await expect.poll(async () => (await thumb.boundingBox())?.height ?? 0).toBeGreaterThan(20);
  const menu = await page.locator('[data-v2-furniture="menu"]').boundingBox();
  await expect.poll(async () => (await record.boundingBox())?.y ?? 0).toBeGreaterThanOrEqual((menu?.y ?? 0) + (menu?.height ?? 0));
  await record.getByRole('button', { name: 'show art' }).click();
  const big = record.locator('[data-record-face="art"] img');
  await expect.poll(async () => (await big.boundingBox())?.height ?? 0).toBeGreaterThan(100);
});

test('dreams are read whole, tied to their piece and their place on the planet', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas');
  const entry = page.locator('[data-dream-entry="UL-102:AR-ONE23456"]');
  await expect(entry.locator('[data-entry-words]')).toHaveText('That the children never doubt they were wanted.');
  await expect(entry.locator('[data-place]')).toContainText('Denpasar, Indonesia');
  await expect(entry.locator('[data-place]')).toContainText('8.65° S · 115.22° E');
  await expect(entry).not.toContainText('never@example.com');
});

test('a signed dream shows who wrote it and the links they chose to share, and nothing unsafe', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas');
  const entry = page.locator('[data-dream-entry="UL-102:AR-ONE23456"]');
  const links = entry.locator('[data-signer-links] a');
  await expect(entry.locator('[data-signer]')).toContainText('Miriam');
  await expect(links).toHaveCount(1);
  await expect(links.first()).toHaveText('@miriam.home');
  await expect(links.first()).toHaveAttribute('href', 'https://www.instagram.com/miriam.home');
  await expect(links.first()).toHaveAttribute('rel', /noopener/);
  await expect(links.first()).toHaveAttribute('rel', /nofollow/);
  await expect(links.first()).toHaveAttribute('target', '_blank');
  // The unsigned dream carries no one.
  await expect(page.locator('[data-dream-entry="MAN-004"] [data-signer]')).toHaveCount(0);
});

test('a dream goes to the globe without opening, and the globe leads back to it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page, WALL);
  await page.goto('/atlas');
  const entry = page.locator('[data-dream-entry="UL-102:AR-ONE23456"]');
  await entry.locator('[data-place]').getByRole('button', { name: 'on the globe' }).click();
  const shows = page.locator('[data-globe-shows="UL-102:AR-ONE23456"]');
  await expect(shows).toContainText('Denpasar, Indonesia');
  await expect(page.locator('[data-board-record]')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(600);
  await shows.getByRole('button', { name: 'read its dream' }).click();
  await expect(entry).toBeInViewport();
});

test('feeding your piece is shown as the real act: how, the questions, and where words live', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas');
  const feed = page.locator('[data-v2="feed-your-piece"]');
  await expect(feed.getByRole('heading', { name: 'Feed your piece' })).toBeVisible();
  expect(await feed.locator('[data-feed-how] p').count()).toBeGreaterThan(1);
  await expect(feed.locator('[data-feed-questions] li')).toHaveCount(9);
  await expect(feed.locator('[data-feed-tiers]')).toContainText('Let it shine');
  await expect(feed.locator('[data-feed-tiers]')).toContainText('Seal it');
  await expect(page.locator('canvas[data-fire-canvas]')).toHaveCount(0);
});

test('a piece page link names the work, and the Atlas opens that piece on the board (J6)', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas?light=UL-102');
  await expect(page.locator('[data-board-record]')).toHaveCount(1);
});

test('A21: zoomed in, the Atlas says what is here, and a work there opens its record on the board', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page, WALL);
  await page.goto('/atlas');
  const globe = page.locator('[data-globe-canvas="atlas"]');
  await expect(globe).toHaveAttribute('data-globe-state', /.+/);
  await page.waitForTimeout(1500);
  await expect(page.locator('[data-atlas-here]')).toHaveCount(0);
  // Zoom in on the brightest place: the studio's crowd of lights.
  const hit = await page.evaluate(() => {
    const c = document.querySelectorAll<HTMLCanvasElement>('[data-globe-canvas="atlas"] canvas')[1];
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let best = 0, bx = 0, by = 0;
    for (let y = 12; y < c.height - 12; y += 4) for (let x = 12; x < c.width - 12; x += 4) {
      let v = 0;
      for (let dy = -12; dy <= 12; dy += 4) for (let dx = -12; dx <= 12; dx += 4) v += d[((y + dy) * c.width + (x + dx)) * 4 + 3];
      if (v > best) { best = v; bx = x; by = y; }
    }
    const r = c.getBoundingClientRect();
    return [r.left + (bx * r.width) / c.width, r.top + (by * r.height) / c.height];
  });
  await page.mouse.move(hit[0], hit[1]);
  for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(0, -200);
    await page.waitForTimeout(150);
  }
  const here = page.locator('[data-atlas-here]');
  await expect(here).toBeVisible({ timeout: 10000 });
  await expect(here.locator('[data-here-place]')).not.toBeEmpty();
  // Let the zoom settle before reaching for the panel.
  await page.waitForTimeout(1500);
  const open = here.locator('[data-here-open]').first();
  if (await open.count()) {
    await open.click();
    await expect(page.locator('[data-board-record]')).toHaveCount(1);
  }
  await expect(here.locator('[data-here-wider]')).toHaveText('Zoom out');
});

test('H14: the planet and the dreams are one place; the globe takes the room and the board slides back', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page, WALL);
  await page.goto('/atlas');
  const world = page.locator('[data-atlas-face]');
  await expect(world).toHaveAttribute('data-atlas-face', 'dreams');
  await expect(page.locator('[data-world-wall]')).toBeVisible();
  const before = await page.locator('#atlas-globe').boundingBox();
  expect(before!.width).toBeLessThan(720);
  await page.locator('[data-face-to="planet"]').click();
  await expect(page).toHaveURL(/face=planet/);
  await expect(page.locator('[data-world-wall]')).toBeHidden();
  await expect.poll(async () => (await page.locator('#atlas-globe').boundingBox())!.width).toBeGreaterThan(1200);
  // The trial's words: closer, further and the whole planet; lights only, no art on the globe (A34).
  await page.locator('[data-globe-closer]').click();
  await page.locator('[data-globe-home]').click();
  await expect(page.locator('#atlas-globe img')).toHaveCount(0);
  await page.locator('[data-face-to="dreams"]').click();
  await expect(page).not.toHaveURL(/face=planet/);
  await expect(page.locator('[data-world-wall]')).toBeVisible();
});
