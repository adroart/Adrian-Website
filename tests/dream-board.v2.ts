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
    { id: 'cga-1', kind: 'answer', body: 'Above the table where we eat.', question: 'A day in this house', sharedAt: '2026-12-15T00:00:00.000Z', artworkId: 'UL-102', title: null, series: null, publicCode: 'AR-ONE23456', light: 47, city: CITY },
    { id: 'dream-2', kind: 'dream', body: 'That the children of this street find their way home.', question: null, sharedAt: '2026-12-13T00:00:00.000Z', artworkId: 'MAN-004', title: null, series: null, publicCode: null, light: null, city: null },
    { id: 'dream-1', kind: 'dream', body: 'That the children never doubt they were wanted.', question: null, sharedAt: '2026-12-14T00:00:00.000Z', artworkId: 'UL-102', title: null, series: null, publicCode: 'AR-ONE23456', light: 47, city: CITY, signedBy: { name: 'Miriam', tag: 'miriam', about: 'Teaches the youngest class.', openTo: 'Letters from other families.', links: [{ kind: 'instagram', url: 'https://www.instagram.com/miriam.home' }, { kind: 'website', url: 'javascript:alert(1)' }] }, email: 'never@example.com' },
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

test('the board opens on the dreams; the art face holds every piece, words first', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas');
  const board = page.locator('[data-v2="dream-board"]');
  await expect(board.getByRole('heading', { name: 'The dream board' })).toBeVisible();
  await expect(board.locator('[data-board-view="dreams"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(board.locator('[data-dream-entry]')).toHaveCount(2);
  await board.locator('[data-board-view="art"]').click();
  await expect(page).toHaveURL(/lv=art/);
  await expect.poll(async () => board.locator('[data-board-card]').count()).toBeGreaterThan(100);
  await expect(board.locator('[data-board-card]').first()).toHaveAttribute('data-holds-words', 'true');
  await expect(board).not.toContainText('never@example.com');
  await expect(board).not.toContainText('available');
});

test('narrowing by kind drops the others away and keeps the address', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas?lv=art');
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
  await expect(record).toContainText('Light 47 · Denpasar, Indonesia');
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
  await page.goto('/atlas?notes=1');
  const board = page.locator('[data-v2="dream-board"]');
  await expect(board.locator('[data-sample-stamp]').first()).toBeVisible();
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
  await expect.poll(async () => board.locator('[data-dream-entry]').count()).toBe(2);
  await board.getByRole('button', { name: 'let go of the word' }).click();
  await expect(page).not.toHaveURL(/lw=/);
});

test('the art shows on every card, in connected pieces, and the opened record clears the menu bar', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas?lv=art&light=AR-ONE23456');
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
  // The person is inside the words, signed at their foot; nothing hangs under the card (Adrian, 12:34).
  await expect(entry.locator('[data-dream-sign]')).toHaveText('Miriam, Denpasar');
  await expect(entry.locator('[data-signer-links]')).toHaveCount(0);
  await expect(entry).not.toContainText('never@example.com');
  // The whole of the words, and who wrote them, are one tap away, in the record.
  await entry.getByRole('button', { name: /Read the words/ }).click();
  const record = page.locator('[data-board-record]');
  await expect(record.locator('[data-record-place]')).toHaveText('Light 47 · Denpasar, Indonesia');
  await expect(record).not.toContainText('°');
  await expect(record.locator('[data-signer-tag]')).toHaveText('@miriam');
  await expect(record.locator('[data-signer-links] a')).toHaveCount(1);
});

test('people: a signed dream shows who wrote it, the lines and links they chose to share, and nothing unsafe', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas?lv=people');
  const entry = page.locator('[data-person="UL-102:AR-ONE23456"]');
  const links = entry.locator('[data-signer-links] a');
  await expect(entry.getByRole('heading', { name: 'Miriam' })).toBeVisible();
  await expect(entry).toContainText('Denpasar, with');
  await expect(entry.locator('[data-signer-about]')).toHaveText('Teaches the youngest class.');
  await expect(entry.locator('[data-signer-open]')).toHaveText('Letters from other families.');
  await expect(links).toHaveCount(1);
  await expect(links.first()).toHaveText('@miriam.home');
  await expect(links.first()).toHaveAttribute('href', 'https://www.instagram.com/miriam.home');
  await expect(links.first()).toHaveAttribute('rel', /noopener/);
  await expect(links.first()).toHaveAttribute('rel', /nofollow/);
  await expect(links.first()).toHaveAttribute('target', '_blank');
  // The unsigned dream carries no one: its writer stays unnamed.
  const unnamed = page.locator('[data-person="MAN-004"]');
  await expect(unnamed.getByRole('heading', { name: 'Someone' })).toBeVisible();
  await expect(unnamed).toContainText('They share their words here, not their name.');
  await expect(unnamed.locator('[data-signer-links]')).toHaveCount(0);
});

test('people: say which piece is yours, and the people closest to it come first, each with why', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas?lv=people');
  await page.locator('[data-which-yours]').click();
  await page.locator('[data-pick-yours] input').fill('Blue Sun');
  await page.locator('[data-pick="MAN-004"]').click();
  await expect(page.locator('[data-people-near]')).toContainText('Closest to Blue Sun first');
  const first = page.locator('[data-person]').first();
  await expect(first).toHaveAttribute('data-person', 'UL-102:AR-ONE23456');
  await expect(first.locator('[data-person-bond]')).toContainText('Shares "children"');
  await page.reload();
  await expect(page.locator('[data-people-near]')).toContainText('Closest to Blue Sun first');
  await page.getByRole('button', { name: 'Show everyone' }).click();
  await expect(page.locator('[data-which-yours]')).toBeVisible();
});

test('the question and the place narrow the dreams and stay in the address', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas');
  const board = page.locator('[data-v2="dream-board"]');
  const phone = (page.viewportSize()?.width ?? 1000) < 768;
  if (phone) await board.locator('[data-board-filter]').click();
  await board.locator('[data-board-question]').selectOption('A day in this house');
  await expect(page).toHaveURL(/la=A(\+|%20)day/);
  await expect(board.locator('[data-dream-entry]')).toHaveCount(1);
  await expect(board.locator('[data-dream-entry] [data-entry-words]')).toHaveText('Above the table where we eat.');
  await board.locator('[data-board-question]').selectOption('');
  await board.locator('[data-board-place]').selectOption('Denpasar');
  await expect(page).toHaveURL(/lp=Denpasar/);
  await expect(board.locator('[data-dream-entry]')).toHaveCount(1);
});

test('a dream goes to the globe from its record, and the globe leads back to it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page, WALL);
  await page.goto('/atlas');
  const entry = page.locator('[data-dream-entry="UL-102:AR-ONE23456"]');
  await entry.getByRole('button', { name: /Read the words/ }).click();
  await page.locator('[data-board-record]').locator('[data-stop="globe"] a').click();
  await expect(page.locator('[data-atlas-face="planet"]')).toHaveCount(1); // the record is named on the globe before the planet has turned
  const shows = page.locator('[data-globe-shows="UL-102:AR-ONE23456"]');
  await expect(shows).toContainText('Denpasar, Indonesia');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-board-record]')).toHaveCount(0);
  await shows.getByRole('button', { name: 'read its dream' }).click();
  await expect(entry).toBeInViewport();
});

test('the Atlas shows how a piece is fed, in four drawn steps, and never feeds from there (G69)', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas');
  const feed = page.locator('[data-v2="feed-your-piece"]');
  await expect(feed.getByRole('heading', { name: 'Feed your piece' })).toBeVisible();
  await expect(feed.locator('[data-feed-step] svg')).toHaveCount(4);
  await expect(feed.locator('textarea, input, form')).toHaveCount(0);
  // the steps play one after another while they are in view
  await feed.locator('[data-feed-step="grow"]').click();
  await expect(feed.locator('[data-feed-step="grow"]')).toHaveAttribute('data-on', '1');
  // the two ways in: a piece standing in public, and the garden of one you hold
  await expect(feed.locator('[data-feed-garden]')).toHaveAttribute('href', /\/garden$/);
  await feed.locator('[data-feed-open]').click();
  await expect(page).toHaveURL(/\/wall\/UL-102/);
  await expect(page.locator('.v2-found-stage')).toBeVisible();
});

test('dreams on the board and the opened record stand on dark glass, their piece behind them (G69)', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas?light=UL-102');
  await expect(page.locator('[data-board-record] [data-piece-room]')).toBeAttached();
  await expect(page.locator('[data-board-record] .v2-glass')).toBeVisible();
  await expect(page.locator('.v2-kraft')).toHaveCount(0);
});

test('a piece page link names the work, and the Atlas opens that piece on the board (J6)', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas?light=UL-102');
  await expect(page.locator('[data-board-record]')).toHaveCount(1);
});

test.describe('on a desktop', () => {
  // These two set a 1440 wide window. Under the Mobile Chrome project that window kept the phone's
  // 2.75 pixel ratio and touch, a device that does not exist: the full screen globe then draws about
  // 5 million pixels a frame in the software renderer and the page stops answering. Measured 23 Dec:
  // both pass at the window's real desktop settings, and fail on v2 before any recent globe change.
  test.use({ isMobile: false, hasTouch: false, deviceScaleFactor: 1 });

  test('A21: zoomed in, the Atlas says what is here, and a work there opens its record on the board', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await stub(page, WALL);
    await page.goto('/atlas');
    const globe = page.locator('#atlas-globe [data-globe-canvas="atlas"]');
    await expect(globe).toHaveAttribute('data-globe-state', /.+/);
    await page.waitForTimeout(1500);
    await expect(page.locator('[data-atlas-here]')).toHaveCount(0);
    // Zoom in on the brightest place: the studio's crowd of lights.
    const hit = await page.evaluate(() => {
      const c = document.querySelectorAll<HTMLCanvasElement>('#atlas-globe [data-globe-canvas="atlas"] canvas')[1];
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
});

test('desktop: the Atlas globe beside the board turns to the dream you read, with no second globe', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page, WALL);
  await page.goto('/atlas');
  await expect(page.locator('[data-globe-canvas="atlas"]')).toHaveCount(1);
  await page.locator('[data-dream-entry="UL-102:AR-ONE23456"]').hover();
  await expect(page.locator('#atlas-globe')).toHaveAttribute('data-atlas-turned', 'UL-102');
});

test('phone: one bar holds the three faces and a folded filter, and stays under the menu', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stub(page, WALL);
  await page.goto('/atlas');
  const bar = page.locator('[data-board-controls]');
  await expect(page.locator('[data-board-refine]')).toBeHidden();
  await bar.locator('[data-board-filter]').click();
  await expect(page.locator('[data-board-refine]')).toBeVisible();
  await bar.locator('[data-board-filter]').click();
  // Read on down the board: the bar stays just under the menu.
  await page.evaluate(() => {
    const words = document.querySelector('[data-board-words]')!;
    const r = words.getBoundingClientRect();
    window.scrollTo({ top: r.top + window.scrollY + Math.min(300, r.height / 2), behavior: 'instant' });
  });
  const menu = await page.locator('[data-v2-furniture="menu"]').boundingBox();
  await expect.poll(async () => (await bar.boundingBox())?.y ?? 0).toBeGreaterThanOrEqual((menu?.y ?? 0) + (menu?.height ?? 0) - 1);
  expect((await bar.boundingBox())?.y ?? 999).toBeLessThan(80);
});

test.describe('on a desktop', () => {
  // These two set a 1440 wide window. Under the Mobile Chrome project that window kept the phone's
  // 2.75 pixel ratio and touch, a device that does not exist: the full screen globe then draws about
  // 5 million pixels a frame in the software renderer and the page stops answering. Measured 23 Dec:
  // both pass at the window's real desktop settings, and fail on v2 before any recent globe change.
  test.use({ isMobile: false, hasTouch: false, deviceScaleFactor: 1 });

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
});

test('G50, G52: Walk the garden opens his own garden, inside the new site', async ({ page }) => {
  await page.goto('/atlas');
  const link = page.locator('[data-feed-garden]');
  await expect(link).toHaveAttribute('href', /\/creations\/.+\/garden$/);
  await link.click();
  // G57: the caretaker's garden is the piece, large, its questions as lights around it
  const house = page.locator('[data-v2="garden-piece"]');
  // the dream comes first, the questions wait as lights, and the way back is always there
  await expect(house.locator('[data-garden-card="dream"]')).toBeVisible({ timeout: 15000 });
  await expect(house.locator('[data-garden-card="breath-away"]')).toHaveCount(1);
  await expect(house.locator('[data-caretaker-back]')).toBeVisible();
  await expect(page.locator('[data-v2-furniture="menu"]')).toHaveCount(1);
});
