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
  ['/', true], // A49: the Earth is the last thing seen on every page, the opening too
  ['/creations', true], // three pieces first (A47)
  ['/creations?view=wander', false], // Wander: the globe foot lives on See all
  ['/creations?view=all', true],
  [PIECE, true],
  ['/room/doorways-of-the-unknown-48', false], // one screen with its ordering in the panel (Adrian, 19 December)
  ['/gallery', false], // Spaces is the same one screen (H14)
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
  const status = page.locator('[data-configurator] [data-status]');
  await expect(status).toHaveText('At a shop in Canggu, Bali · About two weeks');
  await expect(page.locator('[data-config-size="90 cm"]')).toContainText('The original, here now');
  const total = page.locator('[data-configurator] [data-config-price]');
  await expect(total).toHaveText('$3,000');

  await expect(page.locator('html')).toHaveAttribute('data-piece-arrived', ''); // the page holds still for a moment on arrival (P50)
  await page.getByRole('button', { name: '29 cm' }).click();
  await expect(status).toHaveText(/29 cm · Made to order/);
  await expect(page).toHaveURL(/size=29\+cm|size=29%20cm/);
  await expect(total).toHaveText('$295');
  // The site scrolls smoothly, so bring the button into view at once: the click otherwise chases a moving page.
  await page.getByRole('link', { name: 'Begin yours' }).evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.getByRole('link', { name: 'Begin yours' }).click();
  await expect(page).toHaveURL(/\/inquire\?piece=UL-102&size=29\+cm&mode=purchase/);
  // The asking page opens on the piece itself, with its size and price (J27).
  await expect(page.getByRole('heading', { level: 1, name: 'Doorways Of The Unknown' })).toBeVisible();
  await expect(page.locator('[data-ask-facts]')).toHaveText('29 cm · $295');
});

test('never claims available when the stock record is down', async ({ page }) => {
  await stub(page, 'down');
  await page.goto(`${PIECE}?size=90%20cm`);
  await expect(page.locator('[data-configurator] [data-status]')).toHaveText(/Confirm availability/);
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

test('See all shows baked cut-outs, so no white stands behind a piece (A33)', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/creations?view=all');
  const cut = page.locator('img[data-cutout]').first();
  await expect(cut).toHaveAttribute('src', /^\/v2\/cutouts\//);
  await expect(cut).toHaveAttribute('srcset', /cutouts-small/);
  expect(await page.locator('img[data-cutout]').count()).toBeGreaterThan(100);
});

test('See all finds a piece by name, and the search is in the address so it can be shared', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/creations?view=all');
  const search = page.getByRole('searchbox', { name: 'Search pieces' });
  await search.fill('doorways');
  await expect(page).toHaveURL(/q=doorways/);
  await expect(page.locator('[data-v2="collection"] ul li')).toHaveCount(1);
  await expect(page.locator('[data-v2="collection"] ul li')).toContainText('Doorways Of The Unknown');
  await page.goto('/creations?q=doorways');
  await expect(page.locator('[data-collection-view="all"]')).toBeVisible();
  await expect(search).toHaveValue('doorways');
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(page).not.toHaveURL(/q=/);
  await expect.poll(() => page.locator('[data-v2="collection"] ul li').count()).toBeGreaterThan(100);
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

test('opening: the tag card sits in the centre with no text links under it, and the piece carries its features and its way in, not buying (H14, R21)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await stub(page, FIXTURE_B);
  await page.goto('/');
  await expect(page.locator('[data-v2-tag]')).toBeInViewport();
  await expect(page.getByRole('navigation', { name: 'Ways in' })).toHaveCount(0);
  await expect(page.locator('[data-pullback-sides-narrow] [data-piece-features]')).toBeVisible();
  await page.locator('[data-pullback="scroll"]').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 56));
  await expect(page.locator('[data-pullback-side="right"] [data-opening-enter]')).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator('[data-configurator]')).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator('#opening-heading')).toHaveText('Adrian Rasmussen');
  // R26: the heading over the piece is its name.
  await expect(page.locator('#featured-heading')).toHaveText(/Metamorphosis/i);
  // R24: the tag is a door.
  // R36: two clear ways in from the first screen.
  await expect(page.locator('[data-first-way="works"]')).toHaveAttribute('href', '/creations');
  await expect(page.locator('[data-first-way="artist"]')).toHaveAttribute('href', '/commission');
  // R21: the film keeps its own shape, and the tag is wide and short.
  const film = (await page.locator('[data-opening-film]').boundingBox())!;
  expect(Math.abs(film.width / film.height - 16 / 9)).toBeLessThan(0.02);
  const tag = await page.locator('[data-v2-tag]').boundingBox();
  // R32: the tag sits in the centre under the film, and its way in says where it goes.
  expect(Math.abs(tag!.x + tag!.width / 2 - 720)).toBeLessThan(4);
  expect(tag!.width).toBeGreaterThan(tag!.height * 3.5);
  await expect(page.locator('[data-v2-tag]')).not.toContainText('Bali');
  // The whole tag is on the first screen.
  expect(tag!.y + tag!.height).toBeLessThanOrEqual(900);
  await page.locator('[data-pullback="scroll"]').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 56));
  await expect(page.locator('[data-pullback-side="left"] [data-feature="made"]')).toHaveAttribute('href', '/making');
  // R47, 28 December 2026: the five steps in his order (drawn, designed, cut, painted, crystals), each a way into the making.
  expect(await page.locator('[data-pullback-side="left"] ol [data-feature]').evaluateAll((els) => els.map((el) => el.getAttribute('data-feature')))).toEqual(['drawn', 'designed', 'cutting', 'painting', 'crystals']);
  await expect(page.locator('[data-pullback-side="left"] [data-feature="cutting"]')).toHaveAttribute('href', '/making#cutting');
  await expect(page.locator('[data-pullback-side="right"] [data-opening-enter] a')).toHaveAttribute('href', /metamorphosis/i);
  await expect(page.locator('[data-pullback-sides-narrow]')).toBeHidden();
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
  for (const [path] of [...ROUTES, ['/making', true] as [string, boolean]]) {
    await page.goto(path);
    await page.locator('[data-v2-shell]').waitFor();
    await page.waitForTimeout(300);
    const text = await page.locator('[data-v2-shell]').innerText();
    expect(text, path).not.toMatch(/[–—]/);
    expect(text, path).not.toMatch(/wall\s+art/i);
    // The biography on /about names Adrian's oracle cards and /commission keeps the live inquiry page's
    // past commissions line; the rule is about the art pages.
    if (path !== '/about' && path !== '/commission') expect(text, path).not.toMatch(/oracle/i);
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

test('one menu everywhere: older public pages wear the v2 bar and end at the globe (journeys J1, J7)', async ({ page }) => {
  await stub(page, FIXTURE_B);
  for (const path of ['/writings', '/inquire?piece=UL-102&mode=purchase', '/privacy', '/no-such-page']) {
    await page.goto(path);
    const bar = page.locator('[data-v2-furniture="menu"]');
    await expect(bar, path).toHaveCount(1);
    await expect(bar.locator('[data-v2-name]'), path).toBeVisible();
    await expect(page.locator('[data-v2-furniture="globe-foot"]'), path).toHaveCount(1);
    await expect(page.locator('h1').first(), path).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(1);
  }
  // The account is the caretaker's house: no menu, one way back.
  await page.goto('/account');
  await expect(page.locator('[data-account-way-back] a')).toHaveAttribute('href', '/');
  await expect(page.locator('[data-v2-furniture]')).toHaveCount(0);
  await page.goto('/atlas');
  await expect(page.locator('[data-mandala-door] a')).toHaveAttribute('href', 'https://mandalacodes.com/atlas');
  await page.goto('/about');
  await expect(page.locator('[data-foot-account]')).toHaveAttribute('href', '/account');
});

test('crossings carry the piece: its card on Mandala Codes, its light on the Atlas, and the globe in the works switch (journeys J2, J4, J6)', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/creations/UL-102?side=card');
  const card = page.locator('[data-card-link]');
  await expect(card).toHaveAttribute('data-card-link', 'card');
  await expect(card).toHaveAttribute('href', 'https://mandalacodes.com/universal-language/48');
  await expect(page.locator('[data-globe-foot-link]')).toHaveAttribute('href', '/atlas?light=UL-102');

  // Someone who came from a reading gets the way back to it, and only for this piece's own card.
  await page.goto('/creations/UL-102?side=card&from=mandalacodes&card=48');
  await expect(page.locator('[data-card-link]')).toHaveAttribute('data-card-link', 'return');
  await page.goto('/creations/UL-102?side=card&from=mandalacodes&card=7');
  await expect(page.locator('[data-card-link]')).toHaveAttribute('data-card-link', 'card');

  // The way back is kept for the whole visit, in every room, and back on the piece itself.
  await page.goto('/creations/UL-102?side=card&from=mandalacodes&card=48');
  await expect(page.locator('[data-reading-return="48"]')).toHaveCount(1);
  for (const path of ['/atlas', '/creations', '/writings', '/wall/UL-102?here']) {
    await page.goto(path);
    await expect(page.locator('[data-reading-return]'), path).toHaveAttribute('href', 'https://mandalacodes.com/universal-language/48');
  }
  await page.goto('/creations/UL-102?side=card');
  await expect(page.locator('[data-card-link]')).toHaveAttribute('data-card-link', 'return');

  // A work outside the 64 has no card, so it has no side for one.
  await page.goto('/creations/SIG-105');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('[data-side-tab]')).toHaveText(['The piece', 'How it’s made', 'Its words']);

  // A card alone opens the Atlas on the piece it is, and the way out to Mandala Codes carries that piece.
  await page.goto('/atlas?from=mandalacodes&card=1');
  await expect(page).toHaveURL(/light=UL-122/);
  await expect(page.locator('[data-mandala-door] a')).toHaveAttribute('href', 'https://mandalacodes.com/atlas?piece=UL-122');

  // The Atlas opens on the piece a link names.
  await page.goto('/atlas?light=UL-102');
  await expect(page.locator('[data-v2="atlas"]')).toBeVisible();
  await expect(page).toHaveURL(/light=UL-102/);

  // One switch, three words, both ways.
  await page.goto('/creations?view=all');
  await page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'Globe' }).click();
  await expect(page).toHaveURL(/\/atlas$/);
  await page.locator('.v2-atlas-switch').getByRole('button', { name: 'See all' }).click();
  await expect(page).toHaveURL(/\/creations\?view=all/);
});

test('P36: in the making the layers of Creation Unfolding come together as the reader scrolls, with no take-apart section', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page, FIXTURE_B);
  await page.goto('/making?tier=light');
  await expect(page.locator('#take-apart')).toHaveCount(0);
  await expect(page.getByRole('slider', { name: 'Pull the layers apart' })).toHaveCount(0);
  const forming = page.locator('[data-forming]');
  const step = page.locator('[data-element="assembling"]');
  const scrollTo = (frac: number) => step.evaluate((el, f) => window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - window.innerHeight * f), frac);
  // P39: one piece that never leaves its place. At the start of the painting one bare sheet stands where the drawing was;
  // by its end the whole stack is there, painted; then the gluing splits that stack apart.
  const paint = page.locator('[data-element="painting"]');
  const stack = page.locator('[data-forming-stack]');
  await paint.evaluate((el) => window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - window.innerHeight * 0.6));
  await expect(stack).toHaveAttribute('data-painted', '0');
  await expect(stack).toBeVisible();
  await paint.evaluate((el) => window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top + el.getBoundingClientRect().height * 0.5));
  // 23 December 2026: by the middle the whole piece stands in bare wood and is being painted sheet by sheet.
  await expect(stack).toHaveAttribute('data-sheets', '6');
  expect(Number(await stack.getAttribute('data-painted'))).toBeGreaterThan(0);
  // P47: the painting is the photograph itself, bare wood first, colour arriving softly; nothing can gap.
  await expect(page.locator('[data-forming-paint] img[src$="wood.webp"]')).toBeAttached();
  await expect(page.locator('[data-forming-paint] [data-paint-sheet]').first()).toBeAttached();
  expect(Number(await stack.getAttribute('data-painted'))).toBeLessThan(6);
  await paint.evaluate((el) => window.scrollTo(0, window.scrollY + el.getBoundingClientRect().bottom - window.innerHeight * 0.95));
  await expect(stack).toHaveAttribute('data-sheets', '6');
  await expect(stack).toHaveAttribute('data-painted', '6');
  // P44: the gluing is the painted stack itself, leaning back with its sheets lifting apart; no rendered stack takes its place.
  await expect(page.locator('[data-forming-together]')).toHaveCount(0);
  await scrollTo(-0.2);
  await expect(forming).toHaveAttribute('data-phase', 'assembling');
  await expect(forming).toHaveAttribute('data-apart', 'sheets');
  await expect(stack).toBeVisible();
  expect(Number(await stack.getAttribute('data-spread'))).toBeGreaterThan(20);
  await expect(stack.locator('.v2-forming-edge').first()).toBeAttached();
  // Scrolling on seats them: home before the step ends, and then the photograph itself stands there.
  await step.evaluate((el) => window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top + el.getBoundingClientRect().height * 0.3));
  expect(Number(await stack.getAttribute('data-spread'))).toBeGreaterThan(0);
  await step.evaluate((el) => window.scrollTo(0, window.scrollY + el.getBoundingClientRect().bottom - window.innerHeight));
  await expect(stack).toHaveAttribute('data-spread', '0');
  await expect(stack).toBeHidden();
  await expect(forming.locator('.v2-forming-photo')).toBeVisible();
  await expect(forming.locator('.v2-forming-photo')).toHaveAttribute('src', /layers-SIG-105\/piece\.webp$/);
  await expect(step.locator('[data-honest-label="render"]')).toHaveText(/layer files/);
  await expect(step.locator('[data-roll]')).toHaveCount(0);

  // P38: nothing runs on a clock. Halfway into the cutting the line of light stands mid-stage, the sketch to its right;
  // at the end of the crystals all nine gemstones are set (eight and one in the centre, P39); and the page ends at the wall.
  const at = (key: string, frac: number) => page.locator(`[data-element="${key}"]`).evaluate((el, f) => window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - window.innerHeight * f), frac);
  await page.locator('[data-element="cutting"]').evaluate((el) => window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top + el.getBoundingClientRect().height * 0.3));
  // P40: the top sheet is traced in by the laser, part way through here, with the drawing still under it; no line crosses the stage.
  await expect(page.locator('.v2-forming-laser')).toHaveCount(0);
  const trace = Number(await page.locator('[data-forming-stack] [data-sheet="6"] [data-cut-trace]').getAttribute('data-cut-trace'));
  expect(trace).toBeGreaterThan(10);
  expect(trace).toBeLessThan(90);
  await expect(page.locator('.v2-forming-sketch')).toBeVisible();
  await page.locator('[data-element="crystals"]').evaluate((el) => window.scrollTo(0, window.scrollY + el.getBoundingClientRect().bottom - window.innerHeight));
  await expect(page.locator('.v2-forming-stone[data-stone="set"]')).toHaveCount(9);
  await expect(page.locator('.v2-forming-stone [data-gem]')).toHaveCount(9);
  await at('crystals', 1.0);
  await expect(page.locator('.v2-forming-stone[data-stone]')).toHaveCount(0);
  await expect(page.locator('#journal-heading')).toHaveCount(0);
  await expect(page.locator('[data-element="wall"] [data-making-journal]')).toBeVisible();

  // Full tier: the same sheets, the same way, without an error.
  await page.goto('/making?tier=full');
  await scrollTo(-0.2);
  await expect(forming).toHaveAttribute('data-apart', 'sheets');
  expect(errors).toEqual([]);
});

test('with reduced motion the making shows the piece whole at the gluing, with nothing moving', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page, FIXTURE_B);
  await page.goto('/making');
  await page.locator('[data-element="assembling"]').evaluate((el) => window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - window.innerHeight * 0.3));
  await expect(page.locator('[data-forming]')).toHaveAttribute('data-phase', 'assembling');
  await expect(page.locator('[data-forming-together]')).toHaveCount(0);
  await expect(page.locator('[data-forming] .v2-forming-photo')).toHaveCSS('opacity', '1');
});

test('Creation Unfolding leads to its layers coming together in the making', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/creations/creation-unfolding');
  await page.getByRole('link', { name: 'See its layers come together' }).click();
  await expect(page).toHaveURL(/\/making#assembling/);
});

test('H37: a piece starts large with its sides beside it, with no light row or size line, and a choice fills softly', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto('/creations/doorways-of-the-unknown-48?light=evening');
  // Sizes and buying never wait for the page to stop holding still.
  await expect(page.locator('[data-config-go]')).toHaveCSS('opacity', '1');
  await expect(page.locator('[data-layer="work"]').getByRole('button', { name: /^(Day|Evening)$/ })).toHaveCount(0);
  await expect(page.locator('[data-layer="work"] [aria-label$="centimetres"]')).toHaveCount(0);
  for (const width of [1100, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const art = (await page.locator('.v2-piece-img').boundingBox())!;
    expect(art.width, String(width)).toBeGreaterThan(600);
    expect(art.width / art.height).toBeCloseTo(1, 1);
  }
  const row = page.locator('[data-config-size="58 cm"]');
  const before = await row.evaluate((e) => getComputedStyle(e).backgroundColor);
  await row.click();
  await expect.poll(() => row.evaluate((e) => getComputedStyle(e).backgroundColor)).not.toBe(before);
});

test('a piece page stands on its one photograph: no photo-set row, no Drawing words, three details to look closer', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto(PIECE);
  await expect(page.locator('[data-layer="work"]')).toBeVisible();
  await expect(page.getByRole('group', { name: 'View', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Drawing' })).toHaveCount(0);
  await expect(page.locator('[data-layer="work"] [data-placeholder]')).toHaveCount(0);
  // P33: the whole piece and three details from the one photograph, one choice at a time.
  await expect(page.locator('[data-look-closer]:visible [role="radio"]')).toHaveCount(4);
  // Only Creation Unfolding leads to its layers in the making.
  await expect(page.getByRole('link', { name: /layers come together/ })).toHaveCount(0);
});

test('H33: a piece shows itself on a wall at the chosen size, and opens the room at that size', async ({ page }) => {
  await page.goto('/creations/doorways-of-the-unknown-48');
  const door = page.locator('[data-on-your-wall]').filter({ visible: true });
  await expect(door).toHaveCount(1);
  const piece = door.locator('.v2-on-wall-piece');
  await page.locator('[data-config-size="29 cm"]').click();
  await expect(door).toHaveAttribute('href', /\/room\/doorways-of-the-unknown-48\?size=29/);
  await page.waitForTimeout(900);
  const small = (await piece.boundingBox())!.width;
  await page.locator('[data-config-size="58 cm"]').click();
  await page.waitForTimeout(900);
  expect((await piece.boundingBox())!.width / small).toBeCloseTo(2, 1);
  await door.click();
  await expect(page).toHaveURL(/\/room\/doorways-of-the-unknown-48\?size=58/);
  // H36: the way back is in sight on every screen, and the size comes back with it, a custom one too.
  const back = page.locator('[data-place-piece]');
  await expect(back).toBeVisible();
  await expect(back).toContainText('Back to buy');
  await back.click();
  await expect(page).toHaveURL(/\/creations\/doorways-of-the-unknown-48\?size=58/);
  await expect(page.locator('[data-config-size="58 cm"]')).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/room/doorways-of-the-unknown-48?cw=UL-102:135');
  await back.click();
  await expect(page.locator('[data-config-cm]')).toHaveText('135 × 135 cm');
});

test('H40: tabs joined to the foot of the art turn it over to how it is made and its card, with the plaque under them', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/creations/doorways-of-the-unknown-48?size=90+cm');
  const tabs = page.locator('[data-side-tab]');
  const art = page.locator('.v2-piece-art');
  await expect(tabs).toHaveText(['The piece', 'How it’s made', 'Its card', 'Its words']);
  await expect(art).toBeVisible();
  // One object: the art, its tabs and its plaque share one width and touch.
  const [a, t, p] = await Promise.all([art, page.locator('[data-piece-tabs]'), page.locator('[data-piece-plaque]')].map(async (l) => (await l.boundingBox())!));
  for (const box of [t, p]) {
    expect(Math.abs(box.x - a.x)).toBeLessThan(2);
    expect(Math.abs(box.width - a.width)).toBeLessThan(2);
  }
  expect(Math.abs(t.y - (a.y + a.height))).toBeLessThan(2);
  expect(Math.abs(p.y - (t.y + t.height))).toBeLessThan(2);
  await expect(page.locator('[data-plaque-facts]')).toHaveText('2024 · Laser cut wood, acrylic · 90 × 90 cm');

  await page.locator('[data-side-tab="made"]').click();
  await expect(page.locator('[data-piece-back="made"] [data-feature]:not([data-feature="made"])')).toHaveCount(5, { timeout: 15_000 });
  await expect(art).toBeHidden();
  await expect(page).toHaveURL(/side=made/);

  await page.locator('[data-side-tab="card"]').click();
  const card = page.locator('[data-piece-back="card"]');
  await expect(card).toContainText('Every creation holds a meaning, with no need for an explanation.', { timeout: 15_000 });
  await expect(card).toContainText('Universal Language 48');
  await expect(card.locator('[data-card-reading] p').first()).toBeVisible();
  await expect(card).not.toContainText(/oracle/i);

  // The keys turn it too, and the art comes back exactly where it was.
  await page.locator('[data-side-tab="card"]').press('Home');
  await expect(art).toBeVisible({ timeout: 15_000 });
  await expect(page).not.toHaveURL(/side=/);
  await expect(page.locator('[data-piece-back]')).toHaveCount(0);
});

test('honest labels: every label starts with Photograph, Render, Modelled room or Placeholder', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/room/doorways-of-the-unknown-48?size=90+cm');
  // On the preview the wall is a Codex render until the real walls (C26) arrive.
  await expect(page.locator('[data-honest-label]').first()).toHaveText(/^Render · Room study · placed to scale · 90 cm on a 4.2 m wall$/);
  await expect(page.locator('[data-room-work]')).toHaveAttribute('data-width-cm', '90');
  await page.goto('/gallery');
  await expect(page.locator('[data-honest-label]').first()).toHaveText(/^Render · Room study · placed to scale · /);
  for (const path of ['/room/doorways-of-the-unknown-48', '/gallery', PIECE, '/making', '/atlas']) {
    await page.goto(path);
    await page.locator('[data-v2]').first().waitFor();
    for (const text of await page.locator('[data-honest-label]:visible').allInnerTexts()) {
      // Adrian 12:48: sample lights and dreams carry a plain "Sample" stamp, no placeholder wording.
      expect(text, path).toMatch(/^(PHOTOGRAPH|RENDER|MODELLED ROOM|PLACEHOLDER|SAMPLE)( · | lights$|$)/i);
    }
  }
});

test('the menu has six words, Writings among them; Studio is a page and opens three, Commission sits apart', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page, FIXTURE_B);
  await page.goto('/creations?view=all');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav.locator('a, button')).toHaveText(['Works', 'Spaces', 'Atlas', 'Writings', 'Studio', 'Commission']);
  await expect(page.getByText('Journal', { exact: true })).toHaveCount(0);
  await nav.getByRole('link', { name: 'Studio' }).hover();
  await expect(nav.locator('#v2-studio a')).toHaveText(['Coming into form', 'Writings', 'Adrian']);
  await nav.getByRole('link', { name: 'Coming into form' }).click();
  await expect(page).toHaveURL(/\/making$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Coming into form/i);
  // No row of step links: one name, the step being read, stays under the piece (P41).
  await expect(page.locator('[data-making-scroll] [data-step-word]')).toHaveCount(0);
  await expect(page.locator('[data-making-scroll] [data-step-title]')).toHaveText('The sketch');
});

test('Studio is a page with an address for each of its three parts (Adrian, 23 December 15:36)', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/studio#writings');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Studio');
  await expect(page.locator('[data-studio-part]')).toHaveCount(3);
  await expect(page.locator('#writings')).toBeInViewport();
  await page.locator('[data-studio-part="adrian"] a').click();
  await expect(page).toHaveURL(/\/about$/);
});

test('the phone bar is six line marks with no Menu step; Studio leads to its page (H14)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await stub(page, FIXTURE_B);
  await page.goto('/commission');
  const bar = page.locator('[data-v2-menu="icons"]');
  await expect(bar.locator('a, button')).toHaveCount(6);
  for (const name of ['Works', 'Spaces', 'Atlas', 'Writings', 'Studio', 'Commission']) await expect(bar.getByRole('link', { name, exact: true })).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Menu' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await bar.getByRole('link', { name: 'Studio' }).click();
  await expect(page).toHaveURL(/\/studio$/);
  await expect(page.locator('[data-studio-part]')).toHaveCount(3);
});

// Adrian H14 (16 December): Spaces and hanging it in a room are one place.
test('Spaces is the room view: /gallery opens the room with its place and light, and old hall links come back to it', async ({ page, isMobile }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/gallery?place=teahouse');
  await expect(page).toHaveURL(/\/room\/.+room=teahouse/);
  await expect(page.locator('[data-room-wall]')).toHaveAttribute('data-room', 'teahouse');
  if (!isMobile) await expect(page.getByRole('navigation').getByRole('link', { name: 'Spaces' }).first()).toHaveAttribute('aria-current', 'page');
  for (const hidden of ['/gallery/built', '/gallery/cabinet', '/gallery/nowhere']) {
    await page.goto(hidden);
    await expect(page, hidden).toHaveURL(/\/room\//);
  }
});

test('All works and the doors carry their new names', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/creations?view=all');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/All works/i);
  await expect(page).toHaveTitle(/All works/);
  await page.goto('/commission/spaces');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Installations/i);
  await page.goto('/commission/personal');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Artworks/i);
});

test('Wander opens a work on its own page in one touch, and the list is one seed away (R21)', async ({ page }) => {
  await stub(page, FIXTURE_B);
  // Still, so a work can be tapped: no dive, no shown hand, no drift.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/creations?view=wander');
  await expect(page.locator('[data-wander-work]').first()).toBeAttached();
  await expect(page.locator('[data-wander-ghost]')).toHaveCount(0);
  // One touch lands on the piece page: no screen in between (Adrian: "flowing and effortless").
  await page.locator('[data-wander-lit]').first().click();
  await expect(page.locator('[data-v2="piece"]')).toBeVisible();
  await expect(page).toHaveURL(/\/creations\/.+/);
  await page.goBack();
  await expect(page.locator('[data-wander-work]').first()).toBeAttached();
  await page.locator('[data-seed="arrange"]').click();
  await page.getByRole('link', { name: 'See all' }).click();
  await expect(page.locator('[data-collection-view="all"]')).toBeVisible();
});

test('Wander is the art and nothing else: no words laid on it, and the dock stays small on a phone', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/creations?view=wander');
  const canvas = page.locator('.v2-wander');
  await expect(page.locator('[data-wander-work]').first()).toBeAttached();
  // The canvas runs from the bar to the foot of the screen, edge to edge (A22).
  const view = page.viewportSize()!;
  const box = (await canvas.boundingBox())!;
  expect(box.width).toBe(view.width);
  expect(box.y + box.height).toBeGreaterThan(view.height - 2);
  expect(box.height).toBeGreaterThan(view.height - 70);
  // Nothing is written over the art until a seed is touched.
  const words = await canvas.evaluate((el) => {
    const copy = el.cloneNode(true) as HTMLElement;
    // The one lit note set into the wall is Adrian's own ask (A45); it is a square of its own, never over a work.
    copy.querySelectorAll('.sr-only, [data-wander-note]').forEach((n) => n.remove());
    return (copy.textContent ?? '').trim();
  });
  // The one word is Select, in the dock; nothing is written on the art.
  expect(words).toBe('Select');
  // Works are cut by both side edges, so it is plain the grid goes on.
  const boxes = await page.locator('[data-wander-work]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => [r.left, r.right]));
  expect(boxes.some(([l, r]) => l < 0 && r > 0)).toBe(true);
  expect(boxes.some(([l, r]) => l < view.width && r > view.width)).toBe(true);
  // The series stand along the foot as their own works, one fingertip high (A36); the tools keep to the left edge.
  const rail = (await page.locator('[data-wander-rail]').boundingBox())!;
  expect(rail.height).toBeLessThan(50);
  expect(rail.y).toBeGreaterThan(view.height * 0.75);
  const tools = (await page.locator('[data-wander-tools]').boundingBox())!;
  expect(tools.x + tools.width).toBeLessThan(60);
  // An open tray is one row: the art keeps the screen.
  await page.locator('[data-seed="colour"]').click();
  const dock = (await page.locator('[data-wander-dock]').boundingBox())!;
  expect(dock.height).toBeLessThan(view.height * 0.22);
  expect(dock.width).toBeLessThanOrEqual(view.width);
});

test('Wander shows how it moves: a shown hand drags and spreads it, then a touch ends the lesson', async ({ page }) => {
  await stub(page, FIXTURE_B);
  // The hand is on screen for set stretches of time (one point for 2 s, two for 2.6 s). The page
  // itself notes every count it draws, frame by frame, so a slow test runner cannot look away and miss one.
  await page.addInitScript(() => {
    const seen = new Set<number>();
    (window as unknown as { ghostsSeen: Set<number> }).ghostsSeen = seen;
    const look = () => {
      seen.add(document.querySelectorAll('[data-wander-ghost]').length);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto('/creations?view=wander');
  await expect(page.locator('[data-wander-scale-now]')).toBeAttached();
  const seen = () => page.evaluate(() => [...(window as unknown as { ghostsSeen: Set<number> }).ghostsSeen]);
  // The shown hand, one point then two.
  await expect.poll(seen, { timeout: 15000 }).toContain(2);
  expect(await seen()).toContain(1);
  // A touch ends the lesson at once, whether the hand is still showing or has just finished.
  await page.locator('.v2-wander').dispatchEvent('wheel', { deltaX: 40, deltaY: 0 });
  await expect(page.locator('[data-wander-ghost]')).toHaveCount(0);
});

test('Wander moves and zooms: scrolling zooms, click and drag moves, a pinch and the depth line zoom it, spreading past the closest view walks in', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/creations?view=wander');
  const canvas = page.locator('.v2-wander');
  const layer = page.locator('[data-wander-scale-now]');
  const scale = async () => Number(await layer.getAttribute('data-wander-scale-now'));
  const lit = async () => page.locator('[data-wander-lit]').first().getAttribute('data-wander-work');
  await expect(layer).toBeAttached();
  // It opens in the middle of the wall at its resting depth, the lit note dead centre with works on every side (A29, A46).
  // Checked here, with motion reduced, so neither the shown hand nor the drift has moved it.
  await expect(page.locator('[data-wander-lit]')).toHaveCount(1);
  const noteBox = (await page.locator('[data-wander-note]').boundingBox())!;
  const viewNow = page.viewportSize()!;
  expect(Math.abs(noteBox.x + noteBox.width / 2 - viewNow.width / 2)).toBeLessThan(40);
  const sides = await page.locator('[data-wander-work]').evaluateAll((els, mid) => {
    const xs = els.map((e) => e.getBoundingClientRect()).map((r) => r.left + r.width / 2);
    return [xs.some((x) => x < mid), xs.some((x) => x > mid)];
  }, viewNow.width / 2);
  expect(sides).toEqual([true, true]);
  const first = await lit();
  const rest = await scale();
  // Scrolling is depth (A30), on a wheel and on a trackpad alike: it zooms and never moves the canvas.
  const at = (await canvas.boundingBox())!;
  const centre = { clientX: at.x + at.width / 2, clientY: at.y + at.height / 2 };
  // Scrolling back up (as to the top of a page) comes out; scrolling on down goes in (R42).
  await canvas.dispatchEvent('wheel', { deltaX: 0, deltaY: -200, ...centre });
  await expect.poll(scale).toBeLessThan(rest);
  expect(await lit()).toBe(first);
  await canvas.dispatchEvent('wheel', { deltaX: 0, deltaY: 200, ...centre });
  await expect.poll(scale).toBeGreaterThan(rest * 0.98);
  // Click and drag moves it.
  await page.mouse.move(at.x + at.width * 0.9, at.y + at.height * 0.8);
  await page.mouse.down();
  await page.mouse.move(at.x + at.width * 0.1, at.y + at.height * 0.2, { steps: 12 });
  await page.mouse.up();
  await expect.poll(lit).not.toBe(first);
  await expect(page.locator('[data-v2="wander"]')).toBeVisible();
  // An arrow key steps onto the next work and centres it.
  await canvas.press('ArrowRight');
  // Every work is there once, never repeated (A28).
  const ids = await page.locator('[data-wander-work]').evaluateAll((els) => els.map((e) => e.getAttribute('data-wander-work')));
  expect(new Set(ids).size).toBe(ids.length);
  // A pinch arrives as a wheel with Control held.
  const mid = (await canvas.boundingBox())!;
  const pinch = { deltaX: 0, deltaY: -60, ctrlKey: true, clientX: mid.x + mid.width / 2, clientY: mid.y + mid.height / 2 };
  const stepped = await scale();
  await canvas.dispatchEvent('wheel', pinch);
  await expect.poll(scale).toBeGreaterThan(stepped * 1.5);
  // The depth line: its top is the closest view.
  const rail = page.locator('[data-wander-depth]');
  const box = (await rail.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + 1);
  await expect.poll(scale).toBeGreaterThan(2.4);
  expect(Number(await rail.getAttribute('aria-valuenow'))).toBeGreaterThan(97);
  // Close in, the middle work says its name under it.
  await expect(page.locator('[data-wander-name]')).toBeVisible();
  // Nothing floats beside it: no making panel on the canvas (Adrian, 11:28 UTC 16 December 2026).
  await expect(page.locator('[data-wander-made]')).toHaveCount(0);
  // Spread to the closest view, then further, and you walk into that work.
  await canvas.dispatchEvent('wheel', pinch);
  await expect(page.locator('[data-v2="wander"]')).toBeVisible();
  await canvas.dispatchEvent('wheel', pinch);
  await expect(page.locator('[data-v2="piece"]')).toBeVisible();
});

test('Wander filters by series from a picture: the others drop away and the matches gather', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/creations?view=wander');
  const field = page.locator('[data-v2="wander"]');
  const all = Number(await field.getAttribute('data-wander-count'));
  // The series stand on the canvas as their own works (A23); the other filters are small seeds in the dock (A22).
  const series = page.getByRole('group', { name: 'Series' });
  const second = series.getByRole('button').nth(1);
  await second.click();
  await expect(second).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/wg=/);
  const some = Number(await field.getAttribute('data-wander-count'));
  expect(some).toBeGreaterThan(0);
  expect(some).toBeLessThan(all);
  await expect(page.locator('[data-wander-leaving]').first()).toBeAttached();
  // One plain Clear button stands in the dock while the grid is narrowed, with the count beside it (A31).
  await expect(page.locator('[data-wander-clear]')).toContainText('Clear');
  await expect(page.locator('[data-wander-shown]')).toHaveText(String(some));
  await page.locator('[data-seed="arrange"]').click();
  await page.getByRole('group', { name: 'Sort by' }).getByRole('button', { name: 'By size' }).click();
  await expect(field).toHaveAttribute('data-wander-sort', 'size');
  // Touching the chosen series again lets every work back in; so does the cluster above them.
  await second.click();
  await expect(field).toHaveAttribute('data-wander-count', String(all));
  await series.getByRole('button').nth(2).click();
  await series.getByRole('button', { name: 'Every series' }).click();
  await expect(field).toHaveAttribute('data-wander-count', String(all));
  // Size and what to show narrow the same grid, and live in the address.
  await page.locator('[data-seed="size"]').click();
  await page.getByRole('group', { name: 'Size band' }).getByRole('button', { name: 'Over 80 cm' }).click();
  await expect(page).toHaveURL(/wb=large/);
  await expect.poll(async () => Number(await field.getAttribute('data-wander-count'))).toBeLessThan(all);
  await page.getByRole('group', { name: 'Size band' }).getByRole('button', { name: 'Any size' }).click();
  await expect(field).toHaveAttribute('data-wander-count', String(all));
});

test('Wander filters by colour from a swatch, and the count shows every work again', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/creations?view=wander');
  const field = page.locator('[data-v2="wander"]');
  const all = Number(await field.getAttribute('data-wander-count'));
  await page.locator('[data-seed="colour"]').click();
  const colours = page.getByRole('group', { name: 'Colour' });
  await colours.getByRole('button', { name: 'Blue' }).click();
  await expect(page).toHaveURL(/wc=blue/);
  await expect.poll(async () => Number(await field.getAttribute('data-wander-count'))).toBeLessThan(all);
  await expect(page.locator('[data-tray-name]')).toHaveText('Blue');
  await expect(page.locator('[data-seed="colour"]')).toHaveAttribute('data-active', 'true');
  await page.locator('[data-wander-clear]').click();
  await expect(field).toHaveAttribute('data-wander-count', String(all));
  await expect(page).not.toHaveURL(/wc=/);
});

test('a piece page zooms back out to the infinite canvas, around that piece', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto(PIECE);
  await page.locator('[data-zoom-out]:visible').click();
  await expect(page).toHaveURL(/\/creations\?view=wander/);
  const field = page.locator('[data-v2="wander"]');
  await expect(field).toBeVisible();
  // It opens close on the piece and pulls back: the piece is in view, near the middle.
  await expect(page.locator('[data-wander-work="UL-102"]').first()).toBeAttached();
  await expect.poll(async () => {
    const box = await page.locator('[data-wander-lit]').first().getAttribute('data-wander-work');
    return box;
  }).toBe('UL-102');
});

test('a piece page shows its place in the grid and steps to its neighbours', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto(PIECE);
  // H14: no bar above the piece; its family and place sit above the title, and the arrow keys step.
  // R21 (Adrian 12:26): the way back out is in sight as the page opens: above the title on a
  // computer, the line just above the art on a phone (never over it).
  const phone = (page.viewportSize()?.width ?? 1440) < 1024;
  const way = page.locator(phone ? '[data-piece-way="phone"]' : '[data-piece-side="page"] [data-piece-way="title"]');
  await expect(way.locator('[data-way-place]')).toContainText('Universal Language');
  await expect(way.locator('[data-way-place]')).toContainText(/\d+ of \d+/);
  await expect(way.locator('[data-way-place]')).toBeInViewport();
  await expect(page.locator('[data-piece-way]:visible')).toHaveCount(1);
  await page.locator('h1').click();
  await page.keyboard.press('ArrowRight');
  await expect(page).not.toHaveURL(new RegExp(`${PIECE}$`));
  await page.locator('h1').click();
  await page.keyboard.press('ArrowLeft');
  await expect(page).toHaveURL(/doorways-of-the-unknown-48/);
});

test('R21: a long name never breaks inside a word on the piece page', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page, FIXTURE_B);
  await page.goto('/creations/metamorphosis');
  const h1 = page.locator('h1.v2-piece-title');
  await expect(h1).toContainText(/metamorphosis/i);
  // Each word fits the column on one line: the title is no wider than its column.
  const fit = await h1.evaluate((el) => {
    const r = document.createRange();
    r.selectNodeContents(el);
    return Math.max(...[...r.getClientRects()].map((b) => b.width)) <= el.clientWidth + 1;
  });
  expect(fit).toBe(true);
});

test('Add to your piece (Adrian, 24 December): crystals, a wood frame and light, as on the live site, move the total and go with the request', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto(PIECE);
  const cfg = page.locator('[data-configurator]');
  await cfg.locator('[data-config-size="58 cm"]').click();
  await expect(cfg.locator('[data-config-price]')).toHaveText('$1,111');
  await cfg.locator('[data-config-add]').click();
  await expect(cfg.locator('[data-config-addon] > span:first-child > span:first-child')).toHaveText(['Add crystals', 'Add wood frame', 'Illuminate this piece']);
  await cfg.locator('[data-config-addon="crystals"]').click();
  await cfg.locator('[data-config-addon="illumination"]').click();
  await expect(cfg.locator('[data-config-addon="crystals"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(cfg.locator('[data-config-price]')).toHaveText('$1,491');
  await expect(cfg.locator('[data-config-go]')).toHaveAttribute('href', /addons=crystals%2Cillumination|addons=crystals,illumination/);
  // Under 30 cm a piece takes no light; a custom size keeps its extras and they move its range (H38).
  await cfg.locator('[data-config-size="29 cm"]').click();
  await expect(cfg.locator('[data-config-addon="illumination"]')).toHaveCount(0);
  await cfg.locator('[data-config-size="custom"]').click();
  await expect(cfg.locator('[data-config-addons]')).toHaveCount(1);
});

test('H14: one configurator: buy this very one, or begin yours and watch the price, with no text links under it', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto(PIECE);
  const cfg = page.locator('[data-configurator]');
  await expect(cfg).toHaveAttribute('data-config-path', 'now');
  // S10, S11: buy this one is the piece in the photograph, with its size and where it is.
  await expect(cfg.locator('[data-config-now="90 cm"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(cfg.locator('[data-config-now="90 cm"] [data-config-said]')).toHaveText('The original, here now');
  await expect(cfg.locator('[data-config-note]')).toHaveText('At a shop in Canggu, Bali · About two weeks');
  await expect(cfg.locator('[data-config-go]')).toContainText('Buy this one');
  await expect(cfg.locator('[data-config-price]')).toHaveText('$3,000');
  // Begin yours: each size moves the total; the piece to come fills in.
  await cfg.locator('[data-config-size="29 cm"]').click();
  await expect(cfg).toHaveAttribute('data-config-path', 'make');
  await expect(cfg.locator('[data-config-go]')).toContainText('Begin yours');
  await expect(cfg.locator('[data-config-price]')).toHaveText('$295');
  // Adrian 15:17: the line under the button says what the choice means, never the button again.
  await expect(cfg.locator('[data-config-note]')).toHaveText(/^29 cm · Made to order/);
  // H40: every size in one list, the visitor's own last.
  await expect(cfg.locator('[data-config-size]')).toHaveText([/^90 cm/, /^29 cm/, /^58 cm/, /^Custom/]);
  await cfg.locator('[data-config-size="58 cm"]').click();
  await expect(cfg.locator('[data-config-price]')).toHaveText('$1,111');
  // Custom: how big, and the action begins the commission with that size.
  await cfg.locator('[data-config-size="custom"]').click();
  await expect(cfg).toHaveAttribute('data-config-path', 'custom');
  await cfg.locator('[data-config-custom] input').fill('150');
  await expect(cfg.locator('[data-config-cm]')).toHaveText('150 × 150 cm');
  await expect(cfg.locator('[data-config-go]')).toHaveAttribute('href', '/commission/personal?piece=UL-102&size=150+%C3%97+150+cm#conversation');
  // One list, one button, one line: no thumbnail or drawing beside the button.
  await expect(cfg.locator('[data-config-thumb], [data-config-room]')).toHaveCount(0);
  for (const words of ['Commission a piece like this', 'See it in a space', 'View in your room']) {
    await expect(page.getByRole('link', { name: words })).toHaveCount(0);
  }
});

test('Wander opens on the work named in the address, once (wo)', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/creations?view=wander&wo=UL-102');
  await expect(page.locator('[data-wander-lit]')).toHaveAttribute('data-wander-work', 'UL-102');
  const box = (await page.locator('[data-wander-lit]').boundingBox())!;
  expect(Math.abs(box.x + box.width / 2 - page.viewportSize()!.width / 2)).toBeLessThan(4);
  await expect(page).not.toHaveURL(/wo=/);
  // It stands in the middle of the field, with works above, below and on both sides of it.
  const sides = await page.locator('[data-wander-work]').evaluateAll((els) => {
    const lit = document.querySelector('[data-wander-lit]')!.getBoundingClientRect();
    const mid = (r: DOMRect) => [r.left + r.width / 2, r.top + r.height / 2];
    const [lx, ly] = mid(lit);
    const all = els.map((e) => mid(e.getBoundingClientRect()));
    return [all.some(([, y]) => y < ly - 50), all.some(([, y]) => y > ly + 50), all.some(([x]) => x < lx - 50), all.some(([x]) => x > lx + 50)];
  });
  expect(sides).toEqual([true, true, true, true]);
});

test('Wander collects the works you like: Select as in a photo library, one seed for only those, Clear and Escape show every work', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/creations?view=wander');
  const field = page.locator('[data-v2="wander"]');
  const canvas = page.locator('.v2-wander');
  const all = Number(await field.getAttribute('data-wander-count'));
  // Nothing is held, nothing narrows the grid: no Clear, no held seed, and no ring beside any work.
  await expect(page.locator('[data-wander-clear]')).toHaveCount(0);
  await expect(page.locator('[data-wander-kept-seed]')).toHaveCount(0);
  await expect(page.locator('[data-wander-keep]')).toHaveCount(0);
  // Select (A35): while it is on, a touch on a work collects it instead of opening it.
  const select = page.locator('[data-wander-select]');
  await expect(select).toHaveText('Select');
  await select.click();
  await expect(select).toHaveText('Done');
  const middle = page.locator('[data-wander-lit]');
  const first = await middle.getAttribute('data-wander-work');
  await middle.click();
  await expect(page.locator(`[data-wander-work="${first}"]`)).toHaveAttribute('data-wander-kept', 'true');
  await expect(page.locator('[data-v2="wander"]')).toBeVisible();
  // Done: a touch opens the work again.
  await select.click();
  await expect(select).toHaveAttribute('aria-pressed', 'false');
  // A long press on any work holds it without opening it; another lets it go.
  const otherId = await page.locator('[data-wander-work]:not([data-wander-lit])').evaluateAll((els) => els.find((e) => {
    const r = e.getBoundingClientRect();
    return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === e;
  })!.getAttribute('data-wander-work'));
  const other = page.locator(`[data-wander-work="${otherId}"]`);
  const ob = (await other.boundingBox())!;
  await page.mouse.move(ob.x + ob.width / 2, ob.y + ob.height / 2);
  await page.mouse.down();
  await expect(other).toHaveAttribute('data-wander-kept', 'true');
  await page.mouse.up();
  await expect(page.locator('[data-v2="wander"]')).toBeVisible();
  await page.mouse.down();
  await expect(other).not.toHaveAttribute('data-wander-kept', 'true');
  await page.mouse.up();
  // H holds the middle work too. The canvas opens on the note, so the first step lands on the work beside it and the second on the next.
  await canvas.press('ArrowRight');
  await canvas.press('ArrowRight');
  await expect.poll(() => page.locator('[data-wander-lit]').getAttribute('data-wander-work')).not.toBe(first);
  await canvas.press('h');
  // The foot bar stays away from the canvas; the dock carries the held works.
  await expect(page.locator('[data-held-tray]')).toHaveCount(0);
  const seed = page.locator('[data-wander-kept-seed]');
  await expect(seed).toContainText('2');
  // Beside it, the way to compare them and see them in a room (H14).
  await expect(page.locator('[data-wander-room]')).toHaveAttribute('href', '/gallery');
  await seed.click();
  await expect(page).toHaveURL(/wf=held/);
  await expect(field).toHaveAttribute('data-wander-count', '2');
  // Clear shows every work again, and so does Escape.
  await page.locator('[data-wander-clear]').click();
  await expect(field).toHaveAttribute('data-wander-count', String(all));
  await seed.click();
  await expect(field).toHaveAttribute('data-wander-count', '2');
  await canvas.press('Escape');
  await expect(field).toHaveAttribute('data-wander-count', String(all));
  // Held works are still held after a reload.
  await page.reload();
  await expect(page.locator('[data-wander-kept-seed]')).toContainText('2');
});

test('Wander shows each work at its real size: a wide signature piece stands far wider than a square one (A42)', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/creations?view=wander&wg=Signature+Pieces');
  const wide = page.locator('[data-wander-work="SIG-106"]');
  const square = page.locator('[data-wander-work="SIG-102"]');
  // Step back until the whole series is in view.
  await page.locator('.v2-wander').press('-');
  await page.locator('.v2-wander').press('-');
  await page.locator('.v2-wander').press('-');
  await expect(wide).toBeAttached();
  await expect(square).toBeAttached();
  const a = (await wide.boundingBox())!;
  const b = (await square.boundingBox())!;
  expect(a.width).toBeGreaterThan(a.height * 2);
  expect(a.width).toBeGreaterThan(b.width * 3);
});

test('every zoom in has a zoom out: scrolling up at the head of a piece page pulls back to the canvas (A46)', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/creations?view=wander');
  await expect(page.locator('[data-wander-work]').first()).toBeAttached();
  await page.locator('[data-wander-lit]').first().click();
  await expect(page.locator('[data-v2="piece"]')).toBeVisible();
  // The scroll that carried the visitor in runs out first; a fresh pull back then zooms out.
  await page.waitForTimeout(500);
  await page.evaluate(() => { for (let i = 0; i < 4; i += 1) window.dispatchEvent(new WheelEvent('wheel', { deltaY: -120 })); });
  await expect(page.locator('[data-v2="wander"]')).toBeVisible();
  // Scrolling down the page reads the piece and never leaves it.
  await page.locator('[data-wander-lit]').first().click();
  await expect(page.locator('[data-v2="piece"]')).toBeVisible();
  await page.waitForTimeout(500);
  await page.evaluate(() => { for (let i = 0; i < 4; i += 1) window.dispatchEvent(new WheelEvent('wheel', { deltaY: 120 })); });
  await expect(page.locator('[data-v2="piece"]')).toBeVisible();
});

test('one scroll never carries a visitor into a piece and straight back out, nor back in (19 December 2026)', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/creations?view=wander');
  const canvas = page.locator('.v2-wander');
  await expect(page.locator('[data-wander-work]').first()).toBeAttached();
  const at = (await canvas.boundingBox())!;
  const [x, y] = [at.x + at.width / 2, at.y + at.height / 2];
  const scroll = (n: number, dy: number) => page.evaluate(async ([px, py, count, d]) => {
    for (let i = 0; i < count; i += 1) {
      const el = document.elementFromPoint(px, py) ?? document.body;
      el.dispatchEvent(new WheelEvent('wheel', { deltaY: d, clientX: px, clientY: py, bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 16));
    }
  }, [x, y, n, dy] as const);
  // One unbroken scroll on down (R42) zooms in until the piece opens, and the hand keeps going. Drawing the page freezes the
  // browser, so the rest of that scroll is handled late, all at once, though the hand moved it on time (each event
  // keeps the moment it was made). It belongs to the scroll that came in: it must not lead out.
  await page.evaluate(async ([px, py]) => {
    let made = 0;
    const wheel = (at?: number) => {
      const e = new WheelEvent('wheel', { deltaY: 120, clientX: px, clientY: py, bubbles: true, cancelable: true });
      if (at !== undefined) Object.defineProperty(e, 'timeStamp', { value: at });
      made = e.timeStamp;
      return e;
    };
    for (let i = 0; i < 80 && !document.querySelector('[data-v2="piece"]'); i += 1) {
      (document.elementFromPoint(px, py) ?? document.body).dispatchEvent(wheel());
      await new Promise((r) => setTimeout(r, 16));
    }
    const left = made;
    await new Promise((r) => setTimeout(r, 600));
    for (let i = 1; i <= 12; i += 1) window.dispatchEvent(wheel(left + i * 16));
  }, [x, y] as const);
  await page.waitForTimeout(200);
  await expect(page.locator('[data-v2="piece"]')).toBeVisible();
  // After a real pause, a deliberate pull up leads out, and that pull running on over the canvas never walks back in.
  await page.waitForTimeout(500);
  await scroll(40, -120);
  await page.waitForTimeout(200);
  await expect(page.locator('[data-v2="wander"]')).toBeVisible();
  await expect(page.locator('[data-v2="piece"]')).toHaveCount(0);
});

test('going into a large piece opens it at the size its art has on the page, and the way out starts there (R25)', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // The canvas opens with Metamorphosis, a very large work, in the middle.
  await page.goto('/creations?view=wander&wo=SIG-112');
  const canvas = page.locator('.v2-wander');
  const big = page.locator('[data-wander-work="SIG-112"]');
  await expect(big).toBeAttached();
  const at = (await canvas.boundingBox())!;
  // Spread on the large work until it opens: it never has to reach the canvas's closest view.
  let last = 0;
  for (let i = 0; i < 12 && (await page.locator('[data-v2="piece"]').count()) === 0; i += 1) {
    const now = await page.evaluate(([x, y]) => {
      const el = document.querySelector('.v2-wander');
      const scale = document.querySelector('[data-wander-scale-now]')?.getAttribute('data-wander-scale-now');
      el?.dispatchEvent(new WheelEvent('wheel', { deltaX: 0, deltaY: -60, ctrlKey: true, clientX: x, clientY: y, bubbles: true, cancelable: true }));
      return scale ? Number(scale) : null;
    }, [at.x + at.width / 2, at.y + at.height / 2]);
    if (now !== null) last = now;
    await page.waitForTimeout(80);
  }
  await expect(page.locator('[data-v2="piece"]')).toBeVisible();
  expect(last).toBeLessThan(2.4);
  // The way out, with the art's place handed over: the tile starts where the art stood and only pulls back.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => {
    sessionStorage.setItem('v2-wander-from', 'SIG-102');
    sessionStorage.setItem('v2-wander-from-rect', JSON.stringify({ x: 40, y: 120, w: 300, h: 300 }));
    sessionStorage.setItem('v2-wander-hint-seen', '1');
  });
  await page.addInitScript(() => {
    const seen: number[] = [];
    (window as unknown as { __scales: number[] }).__scales = seen;
    const tick = () => {
      const s = document.querySelector('[data-wander-scale-now]')?.getAttribute('data-wander-scale-now');
      if (s) seen.push(Number(s));
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.goto('/creations?view=wander&wz=5');
  await expect(page.locator('[data-wander-work="SIG-102"]')).toBeAttached();
  await page.waitForTimeout(1500);
  const scales = await page.evaluate(() => (window as unknown as { __scales: number[] }).__scales);
  expect(scales.length).toBeGreaterThan(5);
  // One direction only: the scale never rises on the way out.
  for (let i = 1; i < scales.length; i += 1) expect(scales[i]).toBeLessThanOrEqual(scales[i - 1] + 0.001);
  expect(scales[0]).toBeGreaterThan(scales[scales.length - 1]);
  expect(await page.evaluate(() => sessionStorage.getItem('v2-wander-from-rect'))).toBeNull();
});

test('Wander never skews the art, and a lit note in the wall says pieces can be made in your size (A43, A45)', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/creations?view=wander&wg=Signature+Pieces');
  const work = page.locator('[data-wander-work="SIG-101"]');
  await expect(work).toBeAttached();
  // Every picture is fitted whole inside its box at its own proportions: nothing fills or stretches.
  const fits = await page.locator('[data-wander-work] .v2-wander-art').evaluateAll((els) => els.map((e) => getComputedStyle(e).objectFit));
  expect(fits.length).toBeGreaterThan(0);
  expect(fits.every((f) => f === 'contain')).toBe(true);
  // The box itself has the shape of the picture, so the piece is not shrunk inside it either.
  const shape = await work.locator('.v2-wander-art').evaluate(async (el) => {
    const img = el as HTMLImageElement;
    if (!img.complete) await new Promise((r) => img.addEventListener('load', r, { once: true }));
    return img.naturalWidth / img.naturalHeight;
  });
  const box = (await work.boundingBox())!;
  expect(Math.abs(box.width / box.height - shape)).toBeLessThan(0.02);
  // The note lives in the wall and leads to the Artworks commission door.
  const note = page.locator('[data-wander-note]');
  await expect(note).toHaveCount(1);
  await expect(note).toHaveAttribute('href', '/commission/personal');
  await expect(page.locator('[data-v2="wander"]')).toHaveAttribute('data-wander-count', '12');
});

test('Wander: works grow and shrink in their cells, and a light stands behind the middle work', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/creations?view=wander');
  const first = page.locator('[data-wander-work]').first();
  await expect(first).toBeAttached();
  const before = (await first.boundingBox())!.width;
  await page.locator('[data-seed="arrange"]').click();
  const sizes = page.getByRole('group', { name: 'Piece size' }).getByRole('button');
  await sizes.nth(2).click();
  await expect(page).toHaveURL(/wz=2/);
  await expect.poll(async () => (await page.locator('[data-wander-work]').first().boundingBox())!.width).toBeLessThan(before * 0.9);
  await sizes.nth(5).click();
  await expect(page).not.toHaveURL(/wz=/);
  await expect(page.locator('[data-wander-pool]')).toHaveCount(1);
  await expect(page.locator('[data-wander-lit]')).toHaveCount(1);
});

test('a personal commission is one boxed form with his estimate and sends through the inquiry', async ({ page }) => {
  const sent: unknown[] = [];
  await stub(page, FIXTURE_B, sent);
  await page.goto('/commission/personal?piece=UL-102&size=90+cm');
  await page.getByLabel('What wants to exist?').fill('A quiet place for mornings.');
  await expect(page.getByLabel('What size are you imagining?')).toHaveValue('90 cm');
  await page.getByRole('radio', { name: '$5,000 to $15,000' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Test Visitor');
  await page.getByLabel('Email', { exact: true }).fill('visitor@example.com');
  await expect(page.getByText('This is what will be sent')).toBeVisible();
  await page.getByRole('button', { name: 'Start the conversation' }).click();
  await expect(page.getByText('Your vision for a personal piece is on its way to the studio.')).toBeVisible();
  await expect(page.locator('[data-sent-next]')).toContainText("we'll schedule a call");
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ name: 'Test Visitor', email: 'visitor@example.com', commissionType: 'personal', door: 'personal', pieceId: 'UL-102', budget: '$5,000 to $15,000' });
  expect((sent[0] as { vision: string }).vision).toContain('Size: 90 cm');
});

test('H38: a size of your own is a range by both sides, and past a sheet of plywood it is a call, sent with the piece and size', async ({ page }) => {
  const sent: unknown[] = [];
  await stub(page, FIXTURE_B, sent);
  await page.goto(`${PIECE}?size=custom&cm=120`);
  await expect(page.locator('[data-config-price]')).toHaveText(/^\$[\d,]+ to \$[\d,]+$/);
  await expect(page.locator('[data-config-cm]')).toHaveText('120 × 120 cm');
  const range = await page.locator('[data-config-price]').textContent();
  await page.goto(`/commission/personal?piece=UL-102&size=${encodeURIComponent('120 × 120 cm')}#conversation`);
  await expect(page.locator('[data-ask-facts]')).toHaveText(`120 × 120 cm · ${range}`);
  await expect(page.locator('[data-said-chose]')).toContainText(range!);
  await expect(page.locator('[data-estimate]')).toHaveCount(0);

  await page.goto(`${PIECE}?size=custom&cm=260`);
  const go = page.locator('[data-config-go]');
  await expect(go).toHaveText('Contact Adrian');
  await expect(page.locator('[data-config-note]')).toContainText('Arrange a call');
  await go.click();
  await expect(page.locator('[data-ask-facts]')).toHaveText('260 × 260 cm');
  await expect(page.getByRole('radio', { name: 'Arrange a call' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('[data-talk-direct] a').last()).toHaveAttribute('href', /wa\.me\/\d+\?text=Doorways.*260/);
  await page.getByLabel('When suits you, and a number to reach you').fill('Mornings');
  await page.getByLabel('Name', { exact: true }).fill('Test Visitor');
  await page.getByLabel('Email', { exact: true }).fill('visitor@example.com');
  await page.getByRole('button', { name: 'Start the conversation' }).click();
  await expect(page.locator('[data-sent-next]')).toContainText('schedule a call');
  const { vision } = sent[0] as { vision: string };
  expect(vision).toMatch(/Doorways[\s\S]*Size: 260 × 260 cm[\s\S]*Arrange a call\. Mornings/);
  expect(vision).not.toContain('$');
});

test('every piece offers its real sizes first, then one Custom for a much bigger piece (S8), its price a range (H38)', async ({ page }) => {
  await stub(page, NOTHING_COUNTED);
  await page.goto('/creations/MAN-004');
  const cfg = page.locator('[data-configurator]');
  const sizes = cfg.locator('[data-config-size]');
  await expect(sizes.locator('> span:first-child > span:first-child')).toHaveText(['22 cm', '25 cm', '29 cm', '44 cm', '58 cm', 'Custom']);
  await sizes.nth(4).click();
  await expect(page.locator('[data-configurator] [data-status]')).toContainText('58 cm · Made to order');
  await expect(sizes.nth(4)).toContainText('On request');
  await expect(cfg.locator('[data-config-price]')).toHaveText('');
  await sizes.last().click();
  await expect(page).toHaveURL(/size=custom/);
  // H14: Custom asks how big, and its action begins the commission with that size.
  await expect(cfg.locator('[data-config-custom]')).toBeVisible();
  await expect(cfg.locator('[data-config-go]')).toHaveAttribute('href', /\/commission\/personal\?piece=MAN-004&size=\d+\+%C3%97\+\d+\+cm/);
});

test('version 2 rooms have no serious accessibility issues', async ({ page }) => {
  // Fifteen rooms, each scanned whole on a software-drawn phone: the baseline
  // already took 2.7 of the old 3 minutes, so the budget is 4.
  test.setTimeout(240_000);
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  await stub(page, FIXTURE_B);
  const problems: string[] = [];
  for (const [path] of [...ROUTES, ['/making', true] as [string, boolean]]) {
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

test('the globe: no thread line, the world behind the piece, and the horizon at the foot', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto(PIECE);
  // Adrian, 16 December 2026: the hairline from a work to the small globe is gone everywhere.
  await expect(page.locator('[data-thread], [data-globe-thread], svg[data-globe] line')).toHaveCount(0);
  // P24 (Adrian, 16 December 2026): under the art is its story, not the globe.
  // The globe waits further down the page as the Atlas (P23).
  await expect(page.locator('[data-layer="work"] [data-globe-canvas]')).toHaveCount(0);
  await expect(page.locator('[data-piece-centre] [data-layer="story"]')).toHaveCount(1);
  const reveal = page.locator('[data-atlas-reveal] [data-globe-canvas="pullback"]');
  await expect(reveal).toHaveCount(1);
  await expect(reveal).toHaveAttribute('aria-label', /Doorways Of The Unknown is at a shop in Canggu, Bali/);
  const foot = page.locator('[data-v2-furniture="globe-foot"]');
  await expect(foot.locator('[data-globe-canvas="horizon"] canvas')).toHaveCount(2);
  await expect(foot.locator('[data-globe-foot-link]')).toHaveAttribute('href', '/atlas?light=UL-102');
  await foot.scrollIntoViewIfNeeded();
  // Lazy: the canvas is sized and drawn once it nears the screen.
  await expect.poll(() => foot.locator('canvas').last().evaluate((c) => (c as HTMLCanvasElement).width)).toBeGreaterThan(0);
  await page.goto('/atlas');
  await expect(page.locator('#atlas-globe [data-globe-canvas="atlas"]')).toHaveAttribute('tabindex', '0');
  await expect(page.locator('#atlas-globe [data-globe-canvas="atlas"]')).toHaveAttribute('aria-label', /arrow keys/);
});

test('the opening pulls the piece back until it is one light on the globe', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page, FIXTURE_B);
  await page.goto('/');
  const section = page.locator('[data-pullback="scroll"]');
  await expect(section).toHaveAttribute('data-progress', '0.00');
  const piece = page.locator('[data-pullback-piece]');
  const top = await section.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  const travel = await section.evaluate((el) => (el as HTMLElement).offsetHeight - (el.firstElementChild as HTMLElement).offsetHeight - 1.3 * window.innerHeight); // less the going in (LEAVE_ROOM)
  await page.evaluate((y) => window.scrollTo(0, y), top - 56 + travel);
  await expect.poll(async () => Number(await section.getAttribute('data-progress'))).toBeGreaterThan(0.95);
  const scale = await piece.evaluate((el) => Number(el.style.transform.match(/scale\(([\d.e-]+)\)/)![1]));
  expect(scale).toBeLessThan(0.05);
  await expect(page.locator('[data-pullback-ending]')).toBeVisible();
  // The three lines have given their place to his words by the end, and come before them on the way.
  await expect(page.locator('[data-telling]')).toBeHidden();
  await expect(page.locator('[data-opening-atlas]')).toBeVisible();
  await page.evaluate((y) => window.scrollTo(0, y), top - 56 + 0.95 * 0.78 * (travel - 1.3 * 900) + 0.6 * 1.3 * 900);
  await expect(page.locator('[data-telling] li')).toHaveText(['All creations live here.', 'Each piece is one light of many.', 'Together we light up the planet.']);
  await expect(page.locator('[data-telling]')).toBeVisible();
  await expect(page.locator('[data-opening-atlas]')).toBeHidden();
});

test('after the pull back the planet is already rising, and a field of every work opens the endless canvas on this piece (A40, A41)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page, FIXTURE_B);
  await page.goto('/');
  const globe = page.locator('[data-pullback="scroll"] .v2-pullback-globe');
  const top = await page.locator('[data-pullback="scroll"]').evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  await page.evaluate((y) => window.scrollTo(0, y), top - 56);
  await expect.poll(async () => Number(await globe.evaluate((el) => (el as HTMLElement).style.opacity))).toBeGreaterThan(0.3);
  await expect(page.locator('[data-field-canvas]')).toHaveAttribute('href', /\/creations\?view=wander&wo=SIG-112/);
  await expect(page.locator('[data-opening-field] [data-centre] img')).toHaveCount(1);
  // R21: every work in the field opens its own page, where it is bought.
  await expect(page.locator('[data-opening-field] [data-centre]')).toHaveAttribute('href', /metamorphosis/i);
  await expect(page.locator('[data-field-work="UL-102"]')).toHaveAttribute('href', /doorways/i);
  // Back from a piece returns to the field, not to the top of the page.
  await page.evaluate(() => { const f = document.querySelector('[data-opening-field]')!; window.scrollTo(0, f.getBoundingClientRect().top + scrollY - 56 + 1.35 * innerHeight); });
  const before = await page.evaluate(() => window.scrollY);
  await page.locator('[data-opening-field] [data-centre]').click();
  await expect(page).toHaveURL(/metamorphosis/i);
  await page.goBack();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before - 40);
  // The one piece sits in the true middle of the field, on a phone too.
  for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    const door = await page.locator('[data-opening-field] .v2-opening-field-door').boundingBox();
    const centre = await page.locator('[data-opening-field] [data-centre]').boundingBox();
    expect(Math.abs(centre!.x + centre!.width / 2 - (door!.x + door!.width / 2))).toBeLessThan(door!.width * 0.05);
  }
});

for (const [width, height] of [[1280, 800], [1920, 1080], [390, 844]]) {
  test(`at ${width} px nobody is asked to write anything on the opening (G88), and the globe is gone into until the works open out of it (A50)`, async ({ page }) => {
    test.slow(); // The whole planet at a large size is drawn without a graphics card here, so each step takes longer.
    await stub(page, FIXTURE_B);
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const field = page.locator('[data-opening-field]');
    await expect(field).toBeAttached();
    await expect(page.locator('[data-v2="opening"] :is(textarea, input)')).toHaveCount(0);
    // Measured at each step: the page above may still be settling when it first loads.
    const at = (u: number) => field.evaluate((el, y) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 56 + y), u * 1.3 * height);
    const words = page.locator('[data-pullback-ending]');
    const grid = page.locator('.v2-opening-field-grid');
    const seen = () => page.locator('.v2-opening-field-stage').evaluate((el) => getComputedStyle(el).visibility);
    // The Atlas words alone, whole and readable, the works not there yet.
    await at(-0.05);
    await expect.poll(() => words.evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(1);
    expect(await seen(), `${width}x${height}`).toBe('hidden');
    // Going in: the words are gone before any work shows.
    await at(0.3);
    await expect(words).toBeHidden();
    expect(await grid.evaluate((el) => Number(el.style.opacity))).toBe(0);
    // The globe holds its place the whole way: it never slides off with a cut edge.
    await at(0.7);
    await expect.poll(() => page.locator('.v2-pullback-stage').evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBe(56);
    await expect.poll(() => grid.evaluate((el) => Number(el.style.opacity))).toBe(1);
    // The grid whole, at its own size, and open to a touch.
    await at(1.02);
    await expect.poll(() => grid.evaluate((el) => Math.round(new DOMMatrix(getComputedStyle(el).transform).a * 100))).toBe(100);
    await expect(page.locator('[data-field-tag]')).toBeVisible();
  });
}

test('every planet comes closer by a button or a pinch, and the last words lie on the Earth (A49)', async ({ page }) => {
  await stub(page, FIXTURE_B);
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/atlas');
    for (const way of ['closer', 'further']) await expect(page.locator(`#atlas-globe [data-globe-${way}]`)).toBeVisible();
    // Already the whole planet: scrolling on moves the page, never trapped (a wheel, not a pinch).
    const taken = (ctrlKey: boolean, deltaY: number) => page.locator('#atlas-globe canvas').last().evaluate((el, [c, d]) => {
      const e = new WheelEvent('wheel', { deltaY: d as number, ctrlKey: c as boolean, bubbles: true, cancelable: true });
      el.dispatchEvent(e);
      return e.defaultPrevented;
    }, [ctrlKey, deltaY] as [boolean, number]);
    await expect.poll(() => taken(true, -5)).toBe(true);
    await page.goto('/studio');
    const foot = page.locator('[data-v2-furniture="globe-foot"]');
    await foot.scrollIntoViewIfNeeded();
    await expect(foot.locator('[data-globe-closer]')).toBeVisible();
    const [earth, line, end] = await foot.evaluate((el) => [el.querySelector('.v2-horizon')!, el.querySelector('[data-foot-contact]')!, el].map((n) => n.getBoundingClientRect().toJSON()));
    expect(line.top).toBeGreaterThan(earth.top);
    expect(line.bottom).toBeLessThan(earth.bottom);
    expect(Math.abs(earth.bottom - end.bottom)).toBeLessThan(2);
    // The Earth fills the page's width (a shared class name once squeezed it to nothing, 2 January).
    expect(earth.width).toBeGreaterThan(width - 20);
    // A touch on the Earth still leads to the Atlas.
    await foot.locator('[data-globe-foot-earth]').click({ position: { x: width / 2, y: 150 } });
    await expect(page).toHaveURL(/\/atlas/);
  }
});

test('the opening piece forms out of particles as it scrolls in, then its photograph takes over (R21)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page, FIXTURE_B);
  await page.goto('/');
  // R24: the grains float over the film and the whole page, above everything, and let touches through.
  const overlay = page.locator('.v2-forming-overlay canvas[data-forming]');
  await expect(overlay).toHaveCount(1);
  expect(await page.locator('.v2-forming-overlay').evaluate((el) => [getComputedStyle(el).position, getComputedStyle(el).pointerEvents].join(' '))).toBe('fixed none');
  const photo = page.locator('[data-pullback-piece] > div.relative');
  await expect.poll(async () => Number(await photo.evaluate((el) => (el as HTMLElement).style.opacity))).toBeLessThan(0.1);
  const top = await page.locator('[data-pullback="scroll"]').evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  const travel = await page.locator('[data-pullback="scroll"]').evaluate((el) => (el as HTMLElement).offsetHeight - (el.firstElementChild as HTMLElement).offsetHeight);
  await page.evaluate((y) => window.scrollTo(0, y), top - 56 + travel * 0.16);
  await expect.poll(async () => Number(await photo.evaluate((el) => (el as HTMLElement).style.opacity))).toBe(1);
});

test('with reduced motion the globe is a still and there is no pull back', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await stub(page, FIXTURE_B);
  await page.goto('/');
  await expect(page.locator('[data-pullback="scroll"]')).toHaveCount(0);
  await expect(page.locator('[data-pullback="still"]')).toBeVisible();
  for (const globe of await page.locator('[data-globe-canvas]').all()) await expect(globe).toHaveAttribute('data-globe-state', 'still');
  await page.goto(PIECE);
  await expect(page.locator('[data-atlas-reveal="still"] [data-globe-canvas="pullback"]')).toHaveAttribute('data-globe-state', 'still');
  await page.goto('/atlas');
  await expect(page.locator('#atlas-globe [data-globe-canvas="atlas"]')).toHaveAttribute('data-globe-state', 'still');
});

test('one piece, five places in one row: piece, card, dream, fire and globe, each leading to the next (journeys J16)', async ({ page }) => {
  await stub(page, FIXTURE_B);
  // H40: the row is not on the piece's own page, where the piece is chosen and bought; it is in the Atlas.
  await page.goto('/creations/UL-102');
  await expect(page.locator('[data-piece-plaque]')).toBeVisible();
  await expect(page.locator('[data-piece-places]')).toHaveCount(0);
  await page.goto('/atlas?light=UL-102');
  const record = page.locator('[data-board-record]');
  await expect(record.locator('[data-stop]')).toHaveText([/Piece/, /Card/, /Dream/, /Fire/, /Globe/]);
  await expect(record.locator('[data-stop="dream"] [aria-current]')).toHaveCount(1);
  await record.locator('[data-stop="fire"] a').click();
  const book = page.locator('[data-atlas-book="UL-102"]');
  await expect(book.locator('[data-stop="fire"] [aria-current]')).toHaveCount(1);
  await book.locator('[data-stop="globe"] a').click();
  await expect(book).toHaveCount(0);
  await expect(page.locator('[data-globe-shows]')).toContainText('Doorways');
  await expect(page.locator('#atlas-globe')).toBeInViewport();
  // A piece nobody can stand before yet leads to how a fire is fed, with that piece in the middle.
  await page.goto('/atlas?light=UL-131');
  await page.locator('[data-board-record] [data-stop="fire"] a').click();
  await expect(page.locator('#feeding h2')).toBeInViewport();
});

test('every piece page carries a story from his writings; his own words come first (P33)', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto(PIECE);
  const slot = page.locator('[data-layer="story"]');
  await expect(slot).toHaveAttribute('data-story', 'the-universal-language');
  // A series story never shows as large type on every piece; his own lines would (data/v2/pieceLines.ts).
  await expect(slot.locator('[data-story-line]')).toHaveCount(0);
  await expect(slot.getByRole('link', { name: /Read the story · \d+ minutes/ })).toHaveAttribute('href', '/writings/the-universal-language');
  // Then the card on Mandala Codes, then the globe.
  await expect(slot).not.toContainText(/oracle|Number \d+ in the/i);
});

test('his writings are a feature on the opening, and a writing leads back to its works and their lights (19 Dec, J14)', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/');
  const feature = page.locator('[data-opening-writings] [data-writings-feature]');
  // Borrowed from the live home page: one featured story large with its picture, three beside it.
  await expect(feature.locator('[data-writing-lead]')).toHaveAttribute('href', '/writings/ye-ming-zhu');
  await expect(feature.locator('[data-writing-his-line]')).toHaveText('Ye Ming Zhu mirrors what is found within and shines inside out.');
  await expect(feature.locator('[data-opening-writing]')).toHaveCount(4);
  await expect(feature.locator('[data-writings-all]')).toHaveAttribute('href', '/writings');

  await page.goto('/writings/the-universal-language');
  const works = page.locator('[data-writing-works]');
  await expect(works.locator('[data-writing-related]').first()).toBeVisible();
  const first = await works.locator('[data-writing-related]').first().getAttribute('data-writing-related');
  await expect(works.locator(`[data-writing-light="${first}"]`)).toHaveAttribute('href', `/atlas?light=${first}`);
});

test('P33: a close-up on the left swaps into the picture, and the whole piece is one touch back', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page, FIXTURE_B);
  await page.goto(PIECE);
  const rail = page.locator('[data-piece-side="talk"] [data-look-closer="rail"]');
  await expect(rail).toBeVisible();
  await expect(page.locator('[data-look-closer="row"]')).toBeHidden();
  const frame = page.locator('.v2-piece-frame');
  const before = await frame.boundingBox();
  await rail.getByRole('radio').nth(2).click();
  await expect(frame).toHaveAttribute('data-look-now', 'crop');
  await expect(page).toHaveURL(/look=2/);
  await expect(rail.getByRole('radio').nth(2)).toHaveAttribute('aria-checked', 'true');
  // The frame never changes size: the detail moves inside it (R25).
  const after = await frame.boundingBox();
  expect(Math.abs(after!.width - before!.width)).toBeLessThan(2);
  await page.keyboard.press('Home');
  await expect(frame).toHaveAttribute('data-look-now', 'whole');
  await expect(page).not.toHaveURL(/look=/);
  await rail.getByRole('radio').nth(1).click();
  await frame.click();
  await expect(frame).toHaveAttribute('data-look-now', 'whole');
});

test('In your room: thirty-six rooms, the work clears the furniture, and true size remembers the card', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/room/doorways-of-the-unknown-48?size=90+cm');
  await openTab(page, 'room');
  await expect(page.locator('[data-room-tab="room"]')).toHaveAttribute('aria-expanded', 'true');
  const rooms = page.getByRole('group', { name: 'Room', exact: true }).getByRole('button');
  // Pictures of the rooms, not word labels (H14); the names are for screen readers.
  expect(await rooms.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))).toEqual([
    'Living room', 'Bedroom', 'Dining room',
    // Rooms round 8 (R46), on the preview only.
    'Kitchen', 'Entrance hall', 'Library', 'Loft', 'Private gallery', 'Hotel lounge', 'Restaurant', 'Boardroom', 'Spa', 'Meditation room', 'Ceremony hall', 'Veranda',
    // Round 9 (R46), on the preview only.
    'Hotel reception', 'Retreat reception', 'Hotel suite', 'Yoga studio', 'Villa', 'Private dining', 'Stair landing', 'Waiting room', 'Tasting room',
    'Hallway', 'Office', 'Lobby', 'Terrace', 'Garden wall', 'Tea house',
    // Round 10 (R46), on the preview only.
    'Cafe', 'Boutique', 'Company reception', 'Sound healing room', 'Bathroom', 'Study',
  ]);
  expect((await rooms.first().boundingBox())!.height).toBeGreaterThan(60);
  await expect(page.locator('[data-room-hang]')).toHaveCount(0);
  await rooms.nth(24).click();
  await expect(page).toHaveURL(/room=hallway/);
  await expect(page.locator('[data-room-wall]')).toHaveAttribute('data-room', 'hallway');
  const work = page.locator('[data-room-work]');
  const before = Number(await work.getAttribute('aria-valuenow'));
  await work.focus();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => Number(await work.getAttribute('aria-valuenow'))).toBeLessThan(before);

  // One screen (Adrian, 19 December 10:02): nothing under the picture to scroll to.
  await expect(page.locator('[data-true-size]')).toHaveCount(0);
});

test('In your room (Adrian, 24 December): the Villa\'s tall wall opens with the piece hung large, unless a width was typed', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/room/doorways-of-the-unknown-48?size=90+cm');
  await openTab(page, 'room');
  await page.locator('[data-room-pick="villa"]').click();
  await expect(page).toHaveURL(/cw=[^&]*%3A250|cw=[^&]*:250/);
  // A width the visitor typed is theirs and stays.
  await page.goto('/room/doorways-of-the-unknown-48?room=villa&cw=UL-102%3A120');
  await expect(page).toHaveURL(/cw=UL-102(%3A|:)120$/);
});

test('In your room (R16, S14): Room, Art, day and evening stand around the picture, never on it; light travels with the room, every swap says what changed', async ({ page, isMobile }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/room/doorways-of-the-unknown-48');
  // Adrian, 30 December: every control stands around the picture, never on it.
  const stage = (await page.locator('[data-room-stage]').boundingBox())!;
  const corner = (await page.locator('[data-place-bar]').boundingBox())!;
  expect(corner.y + corner.height).toBeLessThanOrEqual(stage.y + 1);
  await expect(page.locator('[data-room-tab]')).toHaveCount(isMobile ? 3 : 2);
  await expect(page.getByRole('group', { name: 'Light in the room' })).toBeVisible();
  await openTab(page, 'room');
  await page.getByRole('group', { name: 'Room', exact: true }).getByRole('button', { name: 'Terrace' }).click();
  await expect(page).toHaveURL(/room=terrace/);
  await expect(page.locator('[data-room-wall]')).toHaveAttribute('data-room', 'terrace');
  await expect(page.locator('[data-room-wall]')).toHaveClass(/v2-room-outside/);
  await expect(page.locator('[data-swap-note]')).toHaveText('Now in the Terrace · day');
  await page.getByRole('group', { name: 'Light in the room' }).getByRole('button', { name: 'Evening' }).click();
  await expect(page).toHaveURL(/light=evening/);
  await expect(page.locator('[data-swap-note]')).toHaveText('Evening in the Terrace');
  await openTab(page, 'art');
  await expect(page.locator('[data-room-tab="art"]')).toHaveAttribute('aria-expanded', 'true');
  const works = page.locator('[data-work-pick]');
  expect(await works.count()).toBeGreaterThan(3);
  // A picture hangs beside the others; removing the first piece hands the wall to the next one.
  await works.first().click();
  await expect(page.locator('[data-room-extra]')).toHaveCount(1);
  await page.locator('[data-wall-pick][data-work-main]').click();
  await page.locator('[data-take-down="UL-102"]').click();
  await expect(page).toHaveURL(/room=terrace/);
  await expect(page).toHaveURL(/light=evening/);
  await expect(page).not.toHaveURL(/doorways-of-the-unknown-48/);
  await expect(page.locator('[data-room-wall]')).toHaveAttribute('data-room', 'terrace');
  await expect(page.locator('[data-swap-note]')).toHaveText(/^Now hanging /);
});

// Opens a side tab only when it is not already out: on a desktop the room opens with Art out.
// Sizes stand at the top of the desktop panel and have a tab of their own on a phone (S14).
async function openTab(page: import('@playwright/test').Page, tab: 'size' | 'room' | 'art') {
  await page.locator('[data-side-tabs]').first().waitFor();
  const own = page.locator(`[data-room-tab="${tab}"]`);
  const t = (await own.count()) ? own.first() : page.locator('[data-room-tab="art"]').first();
  await t.waitFor();
  if ((await t.getAttribute('aria-expanded')) !== 'true') await t.click();
}

// Adrian, 16 December 09:41: dragging art "is not creating a room. This is moving the art onto the wall" (R19).
test('a title dragged onto the wall hangs its piece and makes no room', async ({ page, isMobile }) => {
  test.skip(!!isMobile, 'Dragging from the list is for a mouse; on a phone a tap hangs it.');
  await stub(page, FIXTURE_B);
  await page.goto('/room/doorways-of-the-unknown-48');
  await openTab(page, 'art');
  // The panel slides in and the picture refits beside it; measure once both have settled.
  await page.waitForTimeout(700);
  const pick = page.locator('[data-work-pick]:not([data-work-main])').first();
  const id = await pick.getAttribute('data-work-pick');
  // Dropped right on the piece already hanging, the likeliest place to let go.
  const from = (await pick.boundingBox())!;
  const to = (await page.locator('.v2-room-work').first().boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2 + 60, to.y + to.height / 2, { steps: 10 });
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator(`[data-wall-pick="${id}"]`)).toHaveCount(1);
  expect(new URL(page.url()).searchParams.get('with')).toBe(id);
  await expect(page.locator('[data-own-wall]')).toHaveCount(0);
});

test('In your room (R16, R17): pictures hang more pieces at true size; clicking one on the wall shows it with Remove, and no border', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/room/doorways-of-the-unknown-48');
  await openTab(page, 'art');
  await expect(page.getByRole('button', { name: /take down/i })).toHaveCount(0);
  const pick = page.locator('[data-work-pick]:not([data-work-main])').first();
  const first = await pick.getAttribute('data-work-pick');
  await pick.click();
  await expect(page.locator(`[data-wall-pick="${first}"]`)).toHaveCount(1);
  await expect(page).toHaveURL(new RegExp(`with=${first}`));
  await expect(page.locator('[data-room-extra]')).toHaveCount(1);
  await expect(page.locator('[data-swap-note]')).toHaveText(/^Added /);
  const main = await page.locator('[data-room-work]').boundingBox();
  const extra = await page.locator('[data-room-extra]').boundingBox();
  expect(main && extra && (extra.x >= main.x + main.width || extra.x + extra.width <= main.x)).toBeTruthy();
  // A pointer leaves no outline on the placed piece (R17).
  await page.locator('[data-room-work]').click();
  expect(await page.locator('[data-room-work]').evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none');
  // Clicking the added piece on the wall opens the panel on it, with its sizes and Remove (Adrian, 17 December 05:53).
  await page.locator('[data-room-extra]').click();
  await expect(page.locator('[data-chosen]')).toHaveAttribute('data-chosen', first!);
  await page.locator(`[data-take-down="${first}"]`).click();
  await expect(page.locator('[data-room-extra]')).toHaveCount(0);
  await expect(page).not.toHaveURL(/with=/);
  await expect(page.locator('[data-swap-note]')).toHaveText(/^Off the wall: /);
});

test('In your room (R17): your own wall from a photo stays on the device, moves, crops, keeps its true scale and shows as a preview', async ({ page }) => {
  await stub(page, FIXTURE_B);
  const sent: string[] = [];
  page.on('request', (r) => { if (r.method() !== 'GET') sent.push(r.url()); });
  await page.goto('/room/doorways-of-the-unknown-48');
  // A plain 600 by 400 photo made in the page, so the test needs no file on disk.
  const png = await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 600; c.height = 400;
    const g = c.getContext('2d')!;
    g.fillStyle = '#c9b8a0'; g.fillRect(0, 0, 600, 400);
    g.fillStyle = '#6b5a44'; g.fillRect(0, 330, 600, 70);
    return c.toDataURL('image/png').split(',')[1];
  });
  await openTab(page, 'room');
  await page.locator('[data-own-add] input[type=file]').setInputFiles({ name: 'wall.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(page).toHaveURL(/room=own/);
  await expect(page.locator('[data-room-wall]')).toHaveAttribute('data-room', 'own');
  await expect(page.locator('[data-own-photo]')).toBeVisible();
  await expect(page.locator('[data-swap-note]')).toHaveText(/^Now on your wall/);
  await expect(page.locator('[data-own-wall]')).toHaveCount(1);
  // Crop in, then move the photo.
  await page.getByRole('slider', { name: 'Crop' }).fill('2');
  const before = await page.locator('[data-own-photo]').evaluate((el) => (el as HTMLElement).style.left);
  const pan = (await page.locator('[data-own-pan]').boundingBox())!;
  await page.mouse.move(pan.x + pan.width / 2, pan.y + pan.height / 2);
  await page.mouse.down();
  await page.mouse.move(pan.x + pan.width / 2 + 120, pan.y + pan.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect.poll(() => page.locator('[data-own-photo]').evaluate((el) => (el as HTMLElement).style.left)).not.toBe(before);
  await page.getByRole('button', { name: 'Done moving' }).click();
  // The width the photo shows sets the scale: half the width doubles the piece.
  const w1 = (await page.locator('[data-room-work]').boundingBox())!.width;
  await page.locator('[data-own-width]').fill('150');
  await page.locator('[data-own-width]').press('Enter');
  await expect.poll(async () => (await page.locator('[data-room-work]').boundingBox())!.width).toBeGreaterThan(w1 * 1.9);
  // It is still there after a reload, and nothing was sent anywhere.
  await page.reload();
  await openTab(page, 'room');
  await expect(page.locator('[data-own-wall]')).toHaveCount(1);
  await expect(page.locator('[data-room-wall]')).toHaveAttribute('data-room', 'own');
  expect(sent.filter((u) => !u.includes('/api/originals'))).toEqual([]);
  await page.getByRole('button', { name: 'Forget this photo' }).click();
  await expect(page.locator('[data-own-wall]')).toHaveCount(0);
});

test('In your room (S10, S11, 19 December 10:02): ordering sits in the panel with no explaining lines', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/room/doorways-of-the-unknown-48?room=lobby');
  await page.waitForTimeout(700);
  await openTab(page, 'size');
  // The same words and price as the piece's own page (H37).
  await expect(page.locator('[data-order-link]')).toHaveText(/^(Buy this one|Begin yours|Ask for this one)\$[\d,]+$/);
  await expect(page.locator('[data-order] p')).toHaveCount(0);
  await page.locator('[data-preset="Small"]').click({ force: true });
  await page.locator('[data-custom-width] input').fill('120');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-order-link]')).toHaveText(/^Begin yours\$[\d,]+ to \$[\d,]+$/);
  // The page itself does not scroll.
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThan(4);
});

test('Spaces (R18): a piece page opens any hangable work in Spaces, and the light carries into the room', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/gallery?work=SIG-102&light=evening');
  await expect(page).toHaveURL(/\/room\/.+light=evening/);
  await openTab(page, 'art');
  await expect(page.locator('[data-work-main]')).toHaveAttribute('aria-label', /Communion/i);
});

test('Spaces (R19, H14): works you hold come first in Art, the Held bar stays away, and the picture fills the screen', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('v2.held.v1', JSON.stringify([{ workId: 'SIG-102', addedAt: 2 }, { workId: 'UL-102', addedAt: 1 }]));
      sessionStorage.setItem('seeded', '1');
    }
  });
  await page.goto('/gallery');
  await expect(page).toHaveURL(/\/room\//);
  await expect(page.locator('[data-held-tray]')).toHaveCount(0);
  await openTab(page, 'art');
  await expect(page.locator('[data-work-held]').first()).toBeVisible();
  const held = await page.locator('[data-work-held]').count();
  expect(held).toBeGreaterThanOrEqual(1);
  // The whole picture plus its bar fit the window.
  const stage = (await page.locator('[data-room-stage]').boundingBox())!;
  const vh = page.viewportSize()!.height;
  expect(stage.height).toBeGreaterThan(vh * 0.45);
});

// Adrian, 30 December 2026: "You don't want back to buy over the art piece. Look at how much space the slider takes up on the phone."
test('Spaces (S14): the picture stands alone, with the way back, the sizes and buying around it, and it keeps most of a phone', async ({ page, isMobile }) => {
  await stub(page, FIXTURE_B);
  const sizes = isMobile ? [[390, 844], [360, 640], [481, 1290]] : [[1440, 900], [1024, 700]];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.goto('/room/doorways-of-the-unknown-48?size=90+cm');
    await page.locator('[data-room-work]').waitFor();
    for (const tab of ['size', 'room', 'art'] as const) {
      await openTab(page, tab);
      await page.waitForTimeout(700);
      // Nothing but the piece itself answers at its middle, its edges and its corners.
      const covered = await page.locator('[data-room-work]').evaluate((el) => {
        const r = el.getBoundingClientRect();
        return [0.02, 0.5, 0.98].flatMap((x) => [0.02, 0.5, 0.98].map((y) => document.elementFromPoint(r.left + r.width * x, r.top + r.height * y)))
          .filter((hit) => !hit || !el.contains(hit)).length;
      });
      expect(covered, `${width} ${tab}`).toBe(0);
      await expect(page.locator('[data-place-piece]')).toBeInViewport({ ratio: 1 });
      await expect(page.locator('[data-order-link]')).toBeInViewport({ ratio: 1 });
      const stage = (await page.locator('[data-room-stage]').boundingBox())!;
      expect(stage.height, `${width} ${tab}`).toBeGreaterThan(height * (height < 700 ? 0.42 : 0.48));
    }
  }
});

// Adrian, 30 December 2026: "day and evening like buttons very clearly", Room and Art "on the same area", the close at the upper right, "a zoom".
test('Spaces (S16): one row of buttons, the close at the upper right, and the picture zooms in and out', async ({ page, isMobile }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/room/doorways-of-the-unknown-48?size=90+cm');
  const work = page.locator('[data-room-work]');
  await work.waitFor();
  const day = (await page.locator('[data-mood-pick="day"]').boundingBox())!;
  const art = (await page.locator('[data-room-tab="art"]').boundingBox())!;
  expect(Math.abs(day.y - art.y)).toBeLessThan(2);
  if (!isMobile) {
    const x = (await page.locator('[data-side-close]').boundingBox())!;
    expect(x.x + x.width).toBeGreaterThan(page.viewportSize()!.width - 24);
    expect(Math.abs(x.y + x.height / 2 - (day.y + day.height / 2))).toBeLessThan(4);
  }
  const at = async () => (await work.boundingBox())!;
  await page.waitForTimeout(800);
  const rest = await at();
  await page.locator('[data-zoom="in"]').click();
  await page.locator('[data-zoom="in"]').click();
  await page.waitForTimeout(800);
  const close = await at();
  expect(close.width).toBeGreaterThan(rest.width * 1.5);
  expect(Math.abs(close.width / close.height - rest.width / rest.height)).toBeLessThan(0.02);
  // In close, a drag looks around: the piece keeps its place on the wall.
  const place = await work.getAttribute('aria-valuenow');
  const stage = (await page.locator('[data-room-stage]').boundingBox())!;
  const [x, y] = [close.x + close.width / 2, stage.y + stage.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await at()).x).toBeGreaterThan(close.x + 40);
  expect(await work.getAttribute('aria-valuenow')).toBe(place);
  // A double tap comes back to the room as it opened.
  await page.waitForTimeout(400);
  await page.mouse.dblclick(x, y);
  await expect.poll(async () => Math.abs((await at()).width - rest.width)).toBeLessThan(1);
  await expect.poll(async () => Math.abs((await at()).x - rest.x)).toBeLessThan(2);
  // A phone goes out to the whole room.
  if (isMobile) {
    await page.locator('[data-zoom="out"]').click();
    await expect.poll(async () => (await at()).width).toBeLessThan(rest.width * 0.9);
  } else await expect(page.locator('[data-zoom="out"]')).toBeDisabled();
});

test('Spaces (H14): full screen grows the picture and Close brings it back; plus and minus change the size', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/room/doorways-of-the-unknown-48');
  const shell = page.locator('[data-place]');
  await page.locator('[data-full]').click();
  await expect(shell).toHaveClass(/v2-place-full/);
  await expect(page.locator('[data-full]')).toHaveText(/^Close/);
  await page.locator('[data-full]').click();
  await expect(shell).not.toHaveClass(/v2-place-full/);
  const work = page.locator('[data-room-work]');
  await work.focus();
  await page.keyboard.press('+');
  await expect(page).toHaveURL(/size=/);
});

// Adrian, 16 December 15:19 and 15:21: a side panel over the picture's edge; pieces move up and down too,
// snap gently at the middle, move together, and come off when dragged off the picture.
test('In your room: the side panel opens over the picture and widens; pieces move up and down, snap at the middle, and drag off', async ({ page, isMobile }) => {
  test.skip(!!isMobile, 'Mouse dragging and the side panel width are for a desktop; the phone panel rises from the foot.');
  await stub(page, FIXTURE_B);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/room/doorways-of-the-unknown-48?with=SIG-102');
  const stage = (await page.locator('[data-room-stage]').boundingBox())!;
  const side = page.locator('[data-place-side]');
  // The room opens with Art out on a desktop (Adrian, 19 December 23:42); close it to measure.
  await expect(page.locator('[data-room-tab="art"]').first()).toHaveAttribute('aria-expanded', 'true');
  await page.locator('[data-room-tab="art"]').first().click();
  await page.waitForTimeout(700);
  const closedW = (await side.boundingBox())!.width;
  await openTab(page, 'art');
  await expect.poll(async () => (await side.boundingBox())!.width).toBeGreaterThan(closedW + 150);
  const side1 = (await side.boundingBox())!;
  expect(side1.y).toBeGreaterThanOrEqual(stage.y - 53); // beside the strip too (S16)
  expect(side1.y + side1.height).toBeLessThanOrEqual(stage.y + stage.height + 29); // and the line under the picture
  // The grip widens the panel.
  const grip = page.locator('[data-side-grip]');
  await grip.focus();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => (await side.boundingBox())!.width).toBeGreaterThan(side1.width + 20);
  await page.locator('[data-side-close]').click();
  await expect(page.locator('[data-room-tray]')).toHaveCount(0);
  // The picture fills the height and slides back to the middle once the panel closes (19 December 14:26).
  await page.waitForTimeout(700);
  const stage2 = (await page.locator('[data-room-stage]').boundingBox())!;
  expect(stage2.height).toBeGreaterThan(900 - 140); // the menu, the strip and the line under the picture (S14)

  // Up and down: the whole group moves together.
  const main = page.locator('[data-room-work]');
  const extra = page.locator('[data-room-extra]');
  const m0 = (await main.boundingBox())!;
  const e0 = (await extra.boundingBox())!;
  await page.mouse.move(m0.x + m0.width / 2, m0.y + m0.height / 2);
  await page.mouse.down();
  await page.mouse.move(m0.x + m0.width / 2, m0.y + m0.height / 2 - 30, { steps: 4 });
  await page.mouse.move(m0.x + m0.width / 2, m0.y + m0.height / 2 - 80, { steps: 4 });
  await page.mouse.up();
  const m1 = (await main.boundingBox())!;
  const e1 = (await extra.boundingBox())!;
  expect(m1.y).toBeLessThan(m0.y - 40);
  // Only the piece in hand moves (Adrian, 23 December 15:31: "if I move one it moves both").
  expect(Math.abs(e1.y - e0.y)).toBeLessThan(2);
  expect(Math.abs(e1.x - e0.x)).toBeLessThan(2);
  // Back near its natural height it snaps, and a faint line shows while held.
  await page.mouse.move(m1.x + m1.width / 2, m1.y + m1.height / 2);
  await page.mouse.down();
  await page.mouse.move(m1.x + m1.width / 2 + 1, m1.y + m1.height / 2 + (m0.y - m1.y) - 3, { steps: 6 });
  await expect(page.locator('[data-snap="y"]')).toHaveCount(1);
  await page.mouse.up();
  await expect(page.locator('[data-snap]')).toHaveCount(0);
  expect(Math.abs((await main.boundingBox())!.y - m0.y)).toBeLessThan(2);
  // Arrow keys move it up and down too.
  await main.focus();
  await page.keyboard.press('ArrowUp');
  await expect.poll(async () => (await main.boundingBox())!.y).toBeLessThan(m0.y - 2);

  // Dragged off the picture, a piece comes off the wall.
  const e2 = (await extra.boundingBox())!;
  await page.mouse.move(e2.x + e2.width / 2, e2.y + e2.height / 2);
  await page.mouse.down();
  await page.mouse.move(e2.x + e2.width / 2, stage.y - 40, { steps: 8 });
  await expect(page.locator('[data-leaving]')).toBeVisible();
  await page.mouse.up();
  await expect(page.locator('[data-room-extra]')).toHaveCount(0);
  await expect(page).not.toHaveURL(/with=/);
});

// Adrian, 17 December 05:28: Room and Art as tabs you can see, Art by favorites or series, and a size slider.
test('In your room: Room and Art are readable tabs, Art opens by favorites or series, and a slider sets the size', async ({ page, isMobile }) => {
  await stub(page, FIXTURE_B);
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('v2.held.v1', JSON.stringify([{ workId: 'SIG-102', addedAt: 2 }]));
      sessionStorage.setItem('seeded', '1');
    }
  });
  await page.goto('/room/doorways-of-the-unknown-48?size=90+cm');
  await expect(page.locator('[data-room-tab]')).toHaveText(isMobile ? ['Size', 'Room', 'Art'] : ['Room', 'Art']);
  await openTab(page, 'art');
  if (isMobile) {
    // One row to swipe, favorites first; a series swaps the pictures in the row (S14).
    await expect(page.locator('[data-art-shelf="favorites"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-work-pick]')).toHaveCount(1);
    await page.locator('[data-art-shelf="Mandala"]').click();
    expect(await page.locator('[data-work-pick]').count()).toBeGreaterThan(3);
  } else {
    // Each choice shows its own pieces and opens or closes on a click (05:51); favorites open first.
    await expect(page.locator('[data-art-shelf="favorites"]')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('[data-art-shelf="favorites"] img').first()).toBeAttached();
    await expect(page.locator('[data-work-pick]')).toHaveCount(1);
    await page.locator('[data-art-shelf="Mandala"]').click();
    await expect(page.locator('[data-art-shelf="favorites"]')).toHaveAttribute('aria-expanded', 'false');
    expect(await page.locator('[data-work-pick]').count()).toBeGreaterThan(3);
    await page.locator('[data-art-shelf="Mandala"]').click();
    await expect(page.locator('[data-work-pick]')).toHaveCount(0);
  }
  await openTab(page, 'size');
  // Sizes are buttons too.
  await expect(page.locator('[data-size-option="90 cm"]')).toHaveAttribute('aria-pressed', 'true');
  // The size slider steps through the real sizes and the piece follows.
  const slider = page.locator('[data-size-slider] input[type=range]');
  await expect(slider).toBeVisible();
  const w0 = (await page.locator('[data-room-work]').boundingBox())!.width;
  await slider.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page).not.toHaveURL(/size=90/);
  await expect.poll(async () => (await page.locator('[data-room-work]').boundingBox())!.width).toBeLessThan(w0);
});

// Adrian, 19 December 23:42 and 23:43: the room opens with the Art panel out, and it stays out until he closes it,
// even when the piece the room was opened for is taken down.
test('In your room (19 December 23:42): Art is open when the room loads on a desktop and stays open until closed', async ({ page, isMobile }) => {
  test.skip(!!isMobile, 'On a phone the panel rises from the foot only when asked for.');
  await stub(page, FIXTURE_B);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/room/doorways-of-the-unknown-48?with=SIG-102');
  const art = page.locator('[data-room-tab="art"]').first();
  await expect(art).toHaveAttribute('aria-expanded', 'true');
  // Taking down the main piece hangs the other in its place; the panel stays out.
  await page.locator('[data-take-down]').first().click();
  await expect(page.locator('[data-room-extra]')).toHaveCount(0);
  await expect(page.locator('[data-take-down]')).toHaveCount(1);
  await expect(art).toHaveAttribute('aria-expanded', 'true');
  // Closed by hand, it stays closed on the next room.
  await art.click();
  await expect(art).toHaveAttribute('aria-expanded', 'false');
  await page.reload();
  await expect(page.locator('[data-room-tab="art"]').first()).toHaveAttribute('aria-expanded', 'false');
});

test('In your room (Adrian, 18 December 06:50): Small, Medium, Large first, bigger by the scale or typed, and a slim Remove', async ({ page, isMobile }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/room/doorways-of-the-unknown-48?with=SIG-102');
  await page.waitForTimeout(700);
  await openTab(page, 'size');
  // Its real sizes as marks on the line, smallest at the left, no Small, Medium, Large words (19 December 05:49).
  await expect(page.locator('[data-preset]')).toHaveCount(3);
  await expect(page.locator('[data-size-slider]')).not.toContainText(/Small|Medium|Large/);
  await expect(page.locator('[data-preset="Small"]')).toHaveAttribute('aria-label', '29 cm');
  await expect(page.locator('[data-preset="Large"]')).toHaveAttribute('aria-pressed', 'true');
  // A piece comes off by the small x on its thumbnail (19 December 10:03), not a word.
  await expect(page.locator('[data-remove]')).toHaveCount(0);
  await expect(page.locator('[data-on-wall] [data-take-down]')).toHaveCount(2);
  // Past the presets the scale goes bigger, made to order; the piece keeps its own proportions.
  const w0 = (await page.locator('[data-room-work]').boundingBox())!.width;
  const slider = page.locator('[data-size-slider] input[type=range]');
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/cw=UL-102%3A95/);
  await expect(page.locator('[data-preset="Large"]')).toHaveAttribute('aria-pressed', 'false');
  // Typed numbers hang it at that width.
  await page.locator('[data-custom-width] input').fill('140');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-size-now-label]')).toHaveText('140 × 140 cm');
  await expect(page.locator('[data-room-work]')).toHaveAttribute('data-width-cm', '140');
  const b = (await page.locator('[data-room-work]').boundingBox())!;
  if (!isMobile) expect(b.width).toBeGreaterThan(w0 * 1.4);
  expect(Math.abs(b.width - b.height)).toBeLessThan(3);
  await expect(page.locator('[data-ask-custom]')).toHaveAttribute('href', /commission\/personal\?piece=UL-102&size=140\+%C3%97\+140\+cm/);
  // A preset brings it back and clears the custom width.
  await page.locator('[data-preset="Small"]').click({ force: true });
  await expect(page).not.toHaveURL(/cw=/);
  await expect(page.locator('[data-size-now-label]')).toHaveText('29 cm');
  // Centimetres or inches from the top right (10:04); the choice stays on the device.
  await page.locator('[data-unit="in"]').click();
  await expect(page.locator('[data-size-now-label]')).toHaveText('11 in');
  await expect(page.locator('[data-preset="Small"]')).toHaveAttribute('aria-label', /11 in/);
  await page.locator('[data-custom-width] input').fill('50');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-room-work]')).toHaveAttribute('data-width-cm', '127');
  await page.reload();
  await page.waitForTimeout(700);
  await openTab(page, 'size');
  await expect(page.locator('[data-unit="in"]')).toHaveAttribute('aria-pressed', 'true');
});

test('In your room (Adrian, 19 December 09:55 and 23 December 15:31): a small x on a thumbnail takes its piece off the wall, down to an empty wall', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/room/doorways-of-the-unknown-48?with=SIG-102');
  await expect(page.locator('[data-room-extra="SIG-102"]')).toBeVisible();
  await expect(page.locator('[data-room-wall] [data-take-down]')).toHaveCount(0);
  await page.waitForTimeout(700);
  await openTab(page, 'size');
  await page.locator('[data-wall-pick="SIG-102"]').hover();
  await page.locator('[data-take-down="SIG-102"]').click();
  await expect(page.locator('[data-room-extra]')).toHaveCount(0);
  await expect(page).not.toHaveURL(/with=SIG-102/);
  // The last piece comes down too, and the wall stays empty until another is chosen.
  await openTab(page, 'art');
  await page.locator('[data-take-down]').click();
  await expect(page).toHaveURL(/bare=1/);
  await expect(page.locator('[data-room-work]')).toHaveCount(0);
  await expect(page.locator('[data-wall-empty]')).toBeVisible();
  await page.locator('[data-work-pick]').first().click();
  await expect(page.locator('[data-room-work]')).toHaveCount(1);
  await expect(page).not.toHaveURL(/bare=1/);
});

test('In your room (Adrian, 23 December 15:31): the size line drags smoothly and settles on a real size', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/room/universal-crest-13');
  await page.waitForTimeout(700);
  await openTab(page, 'size');
  const work = page.locator('[data-room-work]');
  const range = page.locator('.v2-size-range');
  const r = (await range.boundingBox())!;
  await page.mouse.move(r.x + 10, r.y + r.height / 2);
  await page.mouse.down();
  const widths: number[] = [];
  for (let i = 1; i <= 8; i++) {
    await page.mouse.move(r.x + 10 + (i * r.width * 0.5) / 8, r.y + r.height / 2);
    widths.push(Math.round((await work.boundingBox())!.width));
  }
  // It grows through the sizes in between while held, not in jumps from one size to the next.
  expect(new Set(widths).size).toBeGreaterThan(5);
  await page.mouse.up();
  await expect(range).not.toHaveAttribute('data-live', 'true');
  await expect(page.locator('[data-size-option][aria-pressed="true"]')).toHaveCount(1);
});

test('In your room (R19): a dropped photo file makes a wall; a dropped piece or text never does', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/room/doorways-of-the-unknown-48');
  const drop = (kind: 'text' | 'file') =>
    page.locator('[data-room-stage]').evaluate(async (el, kind) => {
      const dt = new DataTransfer();
      if (kind === 'text') dt.setData('text/plain', 'Doorways Of The Unknown');
      else {
        const c = document.createElement('canvas');
        c.width = 300; c.height = 200;
        c.getContext('2d')!.fillRect(0, 0, 300, 200);
        const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/jpeg'));
        dt.items.add(new File([blob], 'IMG_0001.jpg', { type: 'image/jpeg' }));
      }
      el.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }));
      el.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
    }, kind);
  await drop('text');
  await page.waitForTimeout(300);
  await expect(page).not.toHaveURL(/room=own/);
  await expect(page.locator('[data-own-wall]')).toHaveCount(0);
  // Dragging the piece along the wall only moves it.
  const work = page.locator('[data-room-work]');
  const box = (await work.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 60, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('[data-own-wall]')).toHaveCount(0);
  await drop('file');
  await expect(page).toHaveURL(/room=own/);
  await openTab(page, 'room');
  await expect(page.locator('[data-own-wall]')).toHaveCount(1);
});

test('Adrian page keeps the live About order, words and pictures, with a reading index', async ({ page }) => {
  await page.setViewportSize({ width: 1680, height: 900 });
  await stub(page, FIXTURE_B);
  await page.goto('/about');
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Adrian Rasmussen');
  await expect(page.locator('section[id^="about-"] h2')).toHaveText(['The Root', 'The Path', 'Connection', 'The Team', 'Creation as Practice']);
  await expect(page.locator('[data-about-timeline] li')).toHaveCount(4);
  await expect(page.locator('[data-about-film] source')).toHaveAttribute('src', /\/v2\/film\/about\/star-dance\.mp4$/);
  await expect(page.locator('[data-about-index] a')).toHaveText(['Intro', 'The Root', 'The Path', 'Connection', 'The Team', 'Practice']);
  await page.locator('#about-connection').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-about-index] a[aria-current="true"]')).toHaveText('Connection');
});

// Adrian H14: "I don't see my photos... If you even look at the pictures yourself, you can tell there's problems."
test('Adrian page opens with his photograph beside his name, no placeholder boxes, and the index never touches the words', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await stub(page, FIXTURE_B);
  await page.goto('/about');
  const portrait = page.locator('[data-about-portrait] img');
  await expect(portrait).toHaveAttribute('src', /adriancreation_onklg1/);
  expect((await page.locator('[data-about-portrait]').boundingBox())!.y).toBeLessThan(800);
  await expect(page.locator('[data-about-hero] [data-placeholder], [data-v2="about"] [data-placeholder]')).toHaveCount(0);
  await expect(page.locator('[data-about-index]')).toBeHidden();
  await expect(page.locator('[data-about-spaces] img')).toHaveCount(2);
  const pics = await page.locator('[data-v2="about"] img').evaluateAll((els) => els.map((e) => (e as HTMLImageElement).getAttribute('src')));
  const ids = pics.map((src) => src?.match(/image\/([^?]+)/)?.[1]).filter(Boolean);
  expect(new Set(ids).size, 'each photograph shows once').toBe(ids.length);
});

test('Coming into form is one scroll: a piece comes into form from its own outline, one roll per step, in his words', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page, FIXTURE_B);
  await page.goto('/making');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Coming into form/i);
  const scroll = page.locator('[data-making-scroll]');
  await expect(scroll.locator('[data-element]')).toHaveCount(6);
  await expect(scroll.locator('[data-element="cutting"] [data-element-line]')).toHaveText('The laser creates the precise geometry.');
  // It opens on the sketch: Astra's pencil render of the actual piece (P37), labelled as a render, and one cut layer at the cutting.
  await expect(scroll.locator('.v2-forming-sketch')).toHaveAttribute('data-sketch', 'render');
  await expect(scroll.locator('.v2-forming-sketch img')).toHaveAttribute('src', /sketch-SIG-105\.webp$/);
  await expect(scroll.locator('[data-element="sketch"] [data-honest-label="render"]')).toHaveText(/pencil study/);
  await expect(scroll.locator('[data-forming-stack] [data-sheet="6"] img').first()).toHaveAttribute('src', /layers-SIG-105\/painted-6\.webp$/);
  const forming = scroll.locator('[data-forming]');
  await expect(forming).toHaveAttribute('data-phase', 'sketch');
  await expect(forming).toHaveAttribute('data-traced', 'true');
  // His order (P36): cut, coloured, together, the crystals, the wall. No box around the piece.
  await expect(scroll.locator('[data-element]')).toHaveText([/The sketch/, /The cutting/, /The painting/, /The layers, glued together/, /The crystals/, /On the wall/]);
  await expect(forming).toHaveCSS('background-image', 'none');
  await expect(scroll.locator('[data-element="painting"] [data-honest-label="photograph"]')).toHaveText(/Airbrushing/);
  // At the gluing the piece's own layers take the photograph's place.
  await scroll.locator('[data-element="assembling"]').evaluate((el) => window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - window.innerHeight * 0.3));
  await expect(forming).toHaveAttribute('data-phase', 'assembling');
  await expect(forming).toHaveAttribute('data-apart', 'sheets');
  // The piece follows the reading; at the wall the view draws back and it hangs in a room (P32).
  await scroll.locator('[data-element="painting"]').evaluate((el) => window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - window.innerHeight * 0.3));
  await expect(forming).toHaveAttribute('data-phase', 'painting');
  await scroll.locator('[data-element="wall"]').scrollIntoViewIfNeeded();
  await scroll.locator('[data-element="wall"]').evaluate((el) => window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - window.innerHeight * 0.3));
  await expect(forming).toHaveAttribute('data-phase', 'wall');
  await expect(forming).toHaveAttribute('data-hung', 'room');
  await expect(forming.locator('.v2-forming-room')).toHaveCSS('opacity', '1');
});

test('P35: the making is one process, not a page for every piece', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page, FIXTURE_B);
  // A piece's old making address goes to the one making, at the same step.
  await page.goto(`${PIECE}/making#painting`);
  await expect(page).toHaveURL(/\/making#painting$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Coming into form/i, { timeout: 15_000 });
  // It is shown on one piece, whichever piece the visitor came from.
  await expect(page.locator('[data-making-stage] [data-making-piece]')).toHaveText(/Creation Unfolding/i);
  await expect(page.locator('[data-element="wall"] [data-to-room]')).toHaveAttribute('href', /^\/room\//);
  // H40: a piece his process makes turns over to its steps, and each opens the one making. Another kind of piece has no such side.
  await page.goto(`${PIECE}?side=made`);
  await expect(page.locator('[data-piece-back="made"] [data-feature="made"]')).toHaveAttribute('href', '/making');
  await page.goto('/creations/LC-100');
  await expect(page.locator('[data-piece-plaque]')).toBeVisible();
  await expect(page.locator('[data-side-tab]')).toHaveText(['The piece', 'Its words']);
});

test('the commission doors stand on existing photographs, say what to expect, and send the door', async ({ page }) => {
  const sent: unknown[] = [];
  await stub(page, FIXTURE_B, sent);
  await page.goto('/commission/spaces');
  await expect(page.locator('[data-door-pictures] img')).toHaveCount(2);
  await expect(page.locator('[data-expect] li')).toHaveCount(3);
  await page.getByLabel('What wants to exist?').fill('A tea house.');
  await page.getByLabel('Name', { exact: true }).fill('Test Visitor');
  await page.getByLabel('Email', { exact: true }).fill('visitor@example.com');
  await page.getByRole('button', { name: 'Start the conversation' }).click();
  await expect(page.getByText('Your spatial vision is on its way to the studio.')).toBeVisible();
  await expect(page.locator('[data-sent-next]')).toHaveText("I'll be in touch within a few days by email.");
  expect(sent[0]).toMatchObject({ door: 'spaces', commissionType: 'spatial', vision: 'A tea house.', budget: '' });
});

test('Commission starts from the live inquiry page: his words, past commissions, common questions, hello', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/commission');
  await expect(page.locator('[data-inquire-words]')).toContainText('I take on a small number of commissions each year.');
  await expect(page.locator('[data-inquire-words]')).toContainText('If you are feeling a pull toward working together, trust that.');
  await expect(page.locator('[data-past-commissions]')).toContainText('hand-carved furniture');
  await expect(page.locator('[data-common-questions] dt')).toHaveText(['How long does a commission take?', 'Where do pieces ship from?', 'What sizes are available?']);
  await expect(page.locator('[data-hello] a')).toHaveAttribute('href', 'mailto:hello@adrianrasmussen.com');
  await page.goto('/commission/personal');
  await expect(page.locator('[data-common-questions]')).toBeVisible();
});

test('Commission: the doors say Select this path, the conversation is a paper panel of boxes, and his estimate moves and travels with it', async ({ page }) => {
  const sent: unknown[] = [];
  await stub(page, FIXTURE_B, sent);
  await page.goto('/commission');
  await expect(page.locator('[data-door]')).toHaveCount(2);
  await expect(page.locator('[data-door]').first()).toContainText('Select this path');
  await page.locator('[data-door]').nth(1).click();
  await expect(page).toHaveURL(/\/commission\/personal/);
  const ask = page.locator('[data-ask]');
  await expect(ask).toContainText('Tell me what you are imagining.');
  await expect(ask).toContainText('For an artwork.');
  await expect(ask).toContainText('Helps me prepare for our conversation.');
  await expect(page.getByLabel('What wants to exist?')).toHaveAttribute('placeholder', 'A piece for my meditation space, something that holds stillness...');
  // Every field is a box, not a line.
  const box = await page.getByLabel('What wants to exist?').evaluate((el) => getComputedStyle(el).borderTopWidth);
  expect(box).toBe('1px');
  await page.getByRole('button', { name: 'Start the conversation' }).click();
  await expect(page.getByText('Please share your vision')).toBeVisible();
  expect(sent).toHaveLength(0);
  await page.getByLabel('What wants to exist?').fill('Stillness.');
  await expect(page.locator('[data-said]')).toContainText('Stillness.');
  // His estimate: the range rises with the choices, and what was chosen is sent.
  // The range follows from the kind of design, so it waits for that choice first.
  await expect(page.locator('[data-estimate-range]')).toHaveCount(0);
  // A one-of-a-kind design is priced in conversation: no figure is shown or sent (H32).
  await page.getByRole('radio', { name: /^One of a kind/ }).click();
  await expect(page.locator('[data-estimate-custom]')).toContainText('in conversation');
  await expect(page.locator('[data-estimate-range]')).toHaveCount(0);
  await expect(page.locator('[data-said-range]')).toHaveCount(0);
  await page.getByRole('radio', { name: /^Based on a design/ }).click();
  const range = page.locator('[data-estimate-range] [aria-live]');
  const before = await range.textContent();
  await page.getByRole('radio', { name: /^Statement/ }).click();
  await expect(range).not.toHaveText(before!);
  await expect(page.locator('[data-said-range]')).toContainText(await range.textContent() as string);
  await page.getByLabel('Name', { exact: true }).fill('Test Visitor');
  await page.getByLabel('Email', { exact: true }).fill('visitor@example.com');
  await page.getByRole('button', { name: 'Start the conversation' }).click();
  await expect(page.locator('[data-sent]')).toBeVisible();
  expect((sent[0] as { vision: string }).vision).toMatch(/Stillness\.[\s\S]*Estimate explored: Design: Based on a design[\s\S]*Size: Statement/);
  await page.goto('/commission/spaces');
  await expect(page.locator('[data-estimate]')).toHaveCount(0);
  await page.locator('[data-ask]').getByRole('link', { name: 'Change' }).click();
  await expect(page).toHaveURL(/\/commission$/);
});

test('Held: a piece is held on the device, shows in the tray, and travels with the inquiry', async ({ page }) => {
  const sent: unknown[] = [];
  await stub(page, FIXTURE_B, sent);
  await page.goto(`${PIECE}?size=58+cm`);
  await expect(page.locator('[data-held-tray]')).toHaveCount(0);
  await page.locator('[data-hold]').click();
  await expect(page.locator('[data-hold]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-held-tray]')).toContainText('Saved · one work');
  await page.reload();
  await expect(page.locator('[data-held-tray]')).toContainText('Saved · one work');
  await page.getByRole('link', { name: 'Ask about these' }).click();
  await expect(page).toHaveURL(/\/commission\/personal/);
  await expect(page.locator('[data-held-tray]')).toHaveCount(0);
  await page.getByLabel('What wants to exist?').fill('Calm.');
  await page.getByLabel('Name', { exact: true }).fill('Test Visitor');
  await page.getByLabel('Email', { exact: true }).fill('visitor@example.com');
  await expect(page.locator('[data-held-sent]')).toContainText('58 cm');
  await page.getByRole('button', { name: 'Start the conversation' }).click();
  await expect(page.getByText('Your vision for a personal piece is on its way to the studio.')).toBeVisible();
  expect(sent[0]).toMatchObject({ held: ['UL-102 · 58 cm'] });
});

test('P23, H14: the piece in the middle, how it is made on one side and the page on the other, the story under it, and scrolling on reveals the Atlas', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page, FIXTURE_B);
  await page.goto(PIECE);
  const centre = await page.locator('[data-piece-centre]').boundingBox();
  const talk = await page.locator('[data-piece-side="talk"]').boundingBox();
  const side = await page.locator('[data-piece-side="page"]').boundingBox();
  expect(talk!.x + talk!.width).toBeLessThanOrEqual(centre!.x + 1);
  expect(side!.x).toBeGreaterThanOrEqual(centre!.x + centre!.width - 1);
  // The page side carries the sizes, the price and the buying; the plaque is under the art (H40).
  await expect(page.locator('[data-piece-side="page"] [data-configurator]')).toBeVisible();
  await expect(page.locator('[data-piece-centre] [data-piece-plaque] h1')).toBeVisible();
  // Further down the same world pulls back into the Atlas, on this piece.
  await expect(page.locator('[data-atlas-reveal] [data-globe-canvas="pullback"]')).toHaveCount(1);
  await expect(page.locator('[data-reveal-link]')).toHaveAttribute('href', /\/atlas\?light=/);
});

test('P25: the story is words under the art, the piece follows the page down and brightens over the map, then the grid in his words and claim or buy', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page, FIXTURE_B);
  await page.goto(PIECE);
  const words = page.locator('[data-piece-centre] [data-piece-story]');
  await expect(words).toBeVisible();
  await expect(words.locator('img')).toHaveCount(0);
  const follower = page.locator('[data-piece-follower]');
  await expect(follower).toHaveAttribute('data-phase', 'with-art');
  // Behind the words once the art has gone.
  await page.locator('.v2-piece-art').first().evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().bottom + window.scrollY - window.innerHeight * 0.1));
  await expect(follower).toHaveAttribute('data-phase', 'behind');
  // Bright over the map, saying where it is.
  await page.locator('[data-atlas-reveal="scroll"]').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY));
  await expect(follower).toHaveAttribute('data-phase', 'bright');
  await expect(page.locator('[data-follower-place]')).toHaveText(/^(At the studio in Bali|At a shop in Canggu, Bali|In .+)$/);
  const intro = page.locator('[data-grid-intro]');
  await expect(intro).toContainText('Each piece is a light. Each keeper feeds it.');
  await expect(intro).toContainText('When you feed the fire, the fire grows.');
  await expect(page.locator('[data-claim]')).toHaveAttribute('href', /\/door\?piece=/);
  await expect(page.locator('[data-buy]')).toHaveAttribute('href', '#make-it-yours');
  // On a phone the old address had no place on the page, so the door did nothing.
  await page.locator('[data-buy]').click();
  await expect(page.locator('[data-configurator]')).toBeInViewport();
});

test('P23: the planet rises with the scroll, already moving before it fills the screen', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto(PIECE);
  const reveal = page.locator('[data-atlas-reveal="scroll"]');
  // Scroll until it has landed: the page may still be settling, or moving back to its top, just after it opens.
  const riseAt = async (share: number, low: number, high: number) => {
    await expect.poll(async () => {
      await reveal.evaluate((el, at) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - window.innerHeight * at, behavior: 'instant' }), share);
      return Number(await reveal.getAttribute('data-rise'));
    }).toBeGreaterThan(low);
    expect(Number(await reveal.getAttribute('data-rise'))).toBeLessThan(high);
  };
  await riseAt(0.8, 0.1, 0.35);
  await riseAt(0.4, 0.5, 0.8);
  await expect(reveal).toHaveAttribute('data-progress', '0.00');
});

test('P25: with reduced motion nothing follows the page', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await stub(page, FIXTURE_B);
  await page.goto(PIECE);
  await expect(page.locator('[data-piece-centre]')).toBeVisible();
  await expect(page.locator('[data-piece-follower]')).toHaveCount(0);
});

test('A34: related pieces are one plain row under the globe, never art on it, and pointing at one turns the planet', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stub(page, FIXTURE_B);
  await page.goto(PIECE);
  const reveal = page.locator('[data-atlas-reveal="scroll"]');
  await reveal.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + (el as HTMLElement).offsetHeight - window.innerHeight));
  const row = page.locator('[data-related-row]');
  await expect(row).toBeVisible();
  const items = row.locator('[data-related]');
  expect(await items.count()).toBeGreaterThan(0);
  expect(await items.count()).toBeLessThanOrEqual(6);
  // No picture of a work sits on the globe itself.
  await expect(page.locator('[data-atlas-reveal] .v2-pullback-stage > .absolute.inset-0 img')).toHaveCount(0);
  await items.first().hover();
  await expect(items.first()).toHaveAttribute('href', /^\/creations\//);
});

test('P49: from anywhere on a piece page, one button in reach leads back to the board of all works', async ({ page }) => {
  await page.goto('/creations/doorways-of-the-unknown-48');
  const back = page.locator('[data-board-back]');
  await expect(back).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2));
  // On a phone it steps aside while reading down and returns on a small scroll up (H24).
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.scrollBy({ top: -60, behavior: 'instant' }));
  await expect(back).toBeInViewport();
  await back.click();
  await expect(page).toHaveURL(/\/creations\?view=wander/);
  await expect(back).toHaveCount(0);
});

// Adrian, 23 December 15:36: from the wall the piece goes into the globe, and from the globe back to every work to choose.
test('the making ends on the wall, goes into the globe, then back to every work, and can be skipped', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/making');
  await expect(page.locator('[data-making-skip]')).toHaveAttribute('href', '#making-works');
  const field = page.locator('#making-works [data-opening-field], #making-works section').first();
  await expect(field).toHaveCount(1);
  // The board comes after the globe.
  const order = await page.evaluate(() => {
    const globe = document.querySelector('[data-v2="making"] .v2-pullback');
    const works = document.getElementById('making-works');
    return !!globe && !!works && !!(globe.compareDocumentPosition(works) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(order).toBe(true);
  // One piece the whole way (P52): between the wall and the globe only the travelling piece shows.
  await page.setViewportSize({ width: 1440, height: 900 });
  const mid = await page.evaluate(() => {
    const sec = document.querySelector('[data-making-scroll]')!;
    const pb = document.querySelector('[data-v2="making"] .v2-pullback')!;
    const a = sec.getBoundingClientRect().bottom + scrollY - innerHeight;
    const b = pb.getBoundingClientRect().top + scrollY;
    return (a + b) / 2;
  });
  await page.evaluate((y) => window.scrollTo(0, y), mid);
  await expect(page.locator('[data-making-flyer]')).toHaveCSS('visibility', 'visible');
  await expect(page.locator('[data-v2="making"] [data-pullback-piece]')).toHaveCSS('visibility', 'hidden');
  // Pulled off, not copied (P53): the wall is bare while it travels.
  await expect(page.locator('[data-making-stage] [data-forming-piece]').last()).toHaveCSS('opacity', '0');
  // The crystals live with it (P54): they travel on the piece and stay on it over the globe.
  await expect(page.locator('[data-making-flyer] [data-piece-stones] img')).toHaveCount(9);
  await expect(page.locator('[data-v2="making"] [data-pullback-piece] [data-piece-stones] img')).toHaveCount(9);
});

// Adrian, 23 December 15:37: the works into the commission, into his words, into the writings, as one way of moving.
test('the opening passes from the works to the commission, his words and the writings with one way of moving', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const quote = page.locator('[data-opening-writings] blockquote');
  // His words are read whole by a screen reader, word by word for the eye.
  await expect(quote).toHaveAttribute('aria-label', /^Art is the experience of listening/);
  const commission = page.locator('[data-opening-commission]');
  await commission.scrollIntoViewIfNeeded();
  const before = await commission.evaluate((el) => Number(getComputedStyle(el).getPropertyValue('--in')));
  await page.evaluate(() => window.scrollBy(0, window.innerHeight * 0.6));
  await expect.poll(() => commission.evaluate((el) => Number(getComputedStyle(el).getPropertyValue('--in')))).toBeGreaterThan(before - 0.001);
  await quote.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await expect.poll(() => quote.evaluate((el) => Number(getComputedStyle(el).getPropertyValue('--in')))).toBe(1);
  // Arrived, every word is lit.
  const dim = await quote.evaluate((el) => [...el.querySelectorAll('span > span')].filter((s) => Number(getComputedStyle(s).opacity) < 0.99).length);
  expect(dim).toBe(0);
  await expect(page.locator('.v2-pass-thread')).toHaveCount(3);
});

test('an address that leads nowhere says so in the tab, for a piece, a room and a writing', async ({ page }) => {
  await stub(page, FIXTURE_B);
  for (const path of ['/creations/nope', '/room/nope', '/writings/nope']) {
    await page.goto(path);
    await expect(page).toHaveTitle(/^Page not found/);
  }
});

test('the grid in four pictures on a piece; the opening speaks to the person first and ends with the art, the cards and the tea', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto(PIECE);
  const intro = page.locator('[data-grid-intro]');
  await expect(intro.locator('[data-moment]')).toHaveCount(4);
  // The art keeps its own shape in every picture.
  await intro.scrollIntoViewIfNeeded();
  const skew = await intro.locator('[data-moment] img').evaluateAll(async (all) => Promise.all((all as HTMLImageElement[]).map(async (i) => { i.loading = 'eager'; await i.decode(); return Math.abs(i.clientWidth / i.clientHeight - i.naturalWidth / i.naturalHeight); })));
  for (const s of skew) expect(s).toBeLessThan(0.03);
  await page.goto('/');
  const key = page.locator('[data-first-feel]:visible, [data-first-key]:visible');
  await expect(key).toHaveCount(1);
  await expect(key).toHaveText('Art is the door and you are the key.');
  const whole = page.locator('[data-opening-whole]');
  await expect(whole.locator('[data-whole-door="art"]')).toHaveAttribute('href', '/creations');
  await expect(whole.locator('[data-whole-door="cards"]')).toHaveAttribute('href', 'https://mandalacodes.com');
  await expect(whole.locator('[data-whole-door="tea"]')).toHaveAttribute('href', 'https://www.teajia.com');
});

test('A47: Works opens on three pieces under his three words, and every work is one touch further', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/creations');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Give it space and you will feel it.');
  await expect(page.locator('.v2-three-word')).toHaveText(['A shift', 'Curiosity', 'Wonder']);
  // No picture is ever pushed out of its own shape (A43).
  for (const img of await page.locator('[data-three-way] img').all()) {
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
    const off = await img.evaluate((el: HTMLImageElement) => Math.abs(el.clientWidth / el.clientHeight - el.naturalWidth / el.naturalHeight));
    expect(off).toBeLessThan(0.02);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.locator('[data-three-way]').first().click();
  await expect(page.locator('[data-v2="piece"]')).toBeVisible();
  await page.goBack();
  await page.locator('[data-three-all]').click();
  await expect(page.locator('[data-collection-view="wander"]')).toBeVisible();
});

test('P56: light moves over Creation Unfolding, never catches a touch, and rests when asked for less motion', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto('/creations/creation-unfolding');
  const light = page.locator('[data-moving-light]');
  await expect(light).toHaveAttribute('data-light', 'on', { timeout: 20_000 });
  const [over, art] = await Promise.all([light, page.locator('.v2-piece-img')].map((l) => l.evaluate((el) => { const r = el.getBoundingClientRect(); return [r.width, r.height]; })));
  expect(Math.abs(over[0] - art[0]) + Math.abs(over[1] - art[1])).toBeLessThan(2);
  expect(await light.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
  await expect(page.getByText('The light that follows you is computed')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(light).toHaveCount(0);
  await page.goto(PIECE);
  await expect(page.locator('[data-piece-plaque]')).toBeVisible();
  await expect(light).toHaveCount(0);
});

test('P57: his voice stands under the plaque once a piece has one, and nothing hints at it before', async ({ page }) => {
  await stub(page, FIXTURE_B);
  await page.goto(PIECE);
  await expect(page.locator('[data-piece-plaque]')).toBeVisible();
  await expect(page.locator('[data-voice]')).toHaveCount(0);
  await page.route('**/api/piece-stories?**', (r) => r.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ ok: true, story: { id: 'UL-102', words: '', voice: { id: 'a'.repeat(32), seconds: 20, said: 'Made up words.' }, film: null, writing: null } }),
  }));
  await page.reload();
  const voice = page.locator('[data-voice]');
  await expect(voice).toHaveCount(1);
  await expect(voice.getByRole('button', { name: /Hear it from Adrian/ })).toContainText('0:20');
  await voice.getByText('Read what is said').click();
  await expect(voice.getByText('Made up words.')).toBeVisible();
});
