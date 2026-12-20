import { expect, test, type Page } from '@playwright/test';

/**
 * A piece's own wall (Adrian, 16 December 2026): what a QR beside a public
 * piece opens. Every API is stubbed: nothing here reads or writes a database.
 */
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN89+5dPQAJBgPKZf3H0QAAAABJRU5ErkJggg==', 'base64');

const WALL = {
  artworkId: 'UL-102',
  next: null,
  posts: [
    {
      id: 'pwp-1', body: 'Standing here in the rain.', createdAt: new Date(Date.now() - 5 * 60_000).toISOString(),
      writer: { name: 'Ana', tag: 'ana.draws', links: [{ kind: 'instagram', url: 'https://www.instagram.com/ana.draws' }, { kind: 'website', url: 'javascript:alert(1)' }], email: 'ana@example.com' },
      answers: [{ id: 'pwp-2', body: 'Me too, a minute ago.', createdAt: new Date().toISOString(), writer: { name: 'Ben', tag: null, links: [] }, mine: true }],
    },
  ],
};

async function stub(page: Page, wall: unknown | 'closed') {
  await page.route('**/media/**', (r) => r.fulfill({ contentType: 'image/png', body: PIXEL }));
  await page.route(/adrianrasmussen\.com/, (r) => r.fulfill({ contentType: 'image/png', body: PIXEL }));
  await page.route('**/api/**', (r) => {
    if (r.request().url().includes('/api/wall/')) {
      if (wall === 'closed') return r.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"wall_unavailable"}' });
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify(wall) });
    }
    return r.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
}

test('a piece\'s wall: the piece large, words under each writer\'s name and tag, answers beneath, safe links only', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/wall/UL-102');
  const wall = page.locator('[data-v2="wall"]');
  await expect(wall.getByRole('heading', { name: 'Its wall' })).toBeVisible();
  await expect(wall.locator('figure img')).toBeVisible();
  const post = wall.locator('[data-wall-post="pwp-1"]');
  await expect(post).toContainText('Standing here in the rain.');
  await expect(post.locator('[data-wall-tag]').first()).toHaveText('@ana.draws');
  const links = post.locator('[data-wall-links] a');
  await expect(links).toHaveCount(1);
  await expect(links.first()).toHaveAttribute('rel', /nofollow/);
  await expect(post.locator('[data-wall-answer="pwp-2"]')).toContainText('Me too, a minute ago.');
  await expect(wall).not.toContainText('ana@example.com');
  // Signed out: reading is open, writing asks for an account.
  await expect(wall.locator('[data-wall-sign-in]')).toBeVisible();
  await expect(wall.locator('[data-wall-compose]')).toHaveCount(0);
});

test('before the wall opens, the preview shows labelled sample words', async ({ page }) => {
  await stub(page, 'closed');
  await page.goto('/wall/UL-102');
  await expect(page.locator('[data-honest-label="placeholder"]')).toBeVisible();
  expect(await page.locator('[data-wall-post]').count()).toBeGreaterThan(1);
});

test('an address that names no piece says so', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/wall/NOT-A-WORK');
  await expect(page.getByRole('heading', { name: 'No wall here' })).toBeVisible();
});

test('an opened dream leads to its piece\'s wall', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas?light=UL-102');
  await expect(page.locator('[data-record-wall]')).toHaveAttribute('href', '/wall/UL-102');
});

test('a public piece\'s wall greets the person who scanned its QR: where they stand, the grid, and four ways in (Adrian, 23:41)', async ({ page }) => {
  await page.route('**/api/wall/**', (route) => route.fulfill({ status: 503, json: { error: 'wall_unavailable' } }));
  await page.goto('/wall/UL-102');
  await expect(page.locator('[data-wall-venue]')).toContainText('A shop in Canggu');
  await expect(page.locator('[data-wall-grid]')).toContainText('a resonant grid across the planet');
  const ways = page.locator('[data-wall-way]');
  await expect(ways).toHaveCount(4);
  await expect(page.locator('[data-wall-way="grid"]')).toHaveAttribute('href', '/atlas?light=UL-102');
  await expect(page.locator('[data-wall-way="follow"]')).toHaveAttribute('href', 'https://www.instagram.com/adrianrasmussen');
  await expect(page.locator('[data-wall-way="join"]')).toBeVisible();
});

test('the wall is the public piece\'s own: a piece in someone\'s home opens on the board without one', async ({ page }) => {
  await page.goto('/atlas?light=SIG-107');
  const record = page.locator('[data-board-record]');
  await expect(record).toBeVisible();
  await expect(record.locator('[data-record-wall]')).toHaveCount(0);
  await expect(record.locator('[data-record-visitors]')).toHaveCount(0);
});

/* A piece's fire (Adrian, 20 December 2026): its QR card opens /wall/<public code>. */
const FIRE_CODE = 'AR-HHHHHHHH';
const FIRE_WALL = { ...WALL, publicCode: FIRE_CODE, fire: { open: true, readFirst: false, holder: 'caretaker' } };

async function stubFire(page: Page, answer: { status: number; body: unknown }, posted: unknown[] = []) {
  await page.route('**/media/**', (r) => r.fulfill({ contentType: 'image/png', body: PIXEL }));
  await page.route(/adrianrasmussen\.com/, (r) => r.fulfill({ contentType: 'image/png', body: PIXEL }));
  await page.route('**/api/**', (r) => {
    if (r.request().url().includes(`/api/wall/${FIRE_CODE}`)) {
      if (r.request().method() === 'POST') {
        posted.push(r.request().postDataJSON());
        return r.fulfill({ contentType: 'application/json', body: '{"open":true,"readFirst":true}' });
      }
      return r.fulfill({ status: answer.status, contentType: 'application/json', body: JSON.stringify(answer.body) });
    }
    return r.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
}

test('a piece\'s fire, as a guest: the piece, the grid and the fire, with no holder controls', async ({ page }) => {
  await stubFire(page, { status: 200, body: FIRE_WALL });
  await page.goto(`/wall/${FIRE_CODE}`);
  const wall = page.locator('[data-v2="wall"]');
  await expect(wall.getByRole('heading', { name: 'Its fire' })).toBeVisible();
  await expect(wall.locator('[data-wall-guest]')).toBeVisible();
  await expect(wall.locator('[data-wall-grid]')).toContainText('When you feed the fire, the fire grows.');
  await expect(wall.locator('[data-wall-sign-in]')).toHaveText('Sign in or join to feed its fire');
  await expect(wall.locator('[data-wall-keeper]')).toHaveCount(0);
  await expect(wall.locator('[data-wall-keep-remove]')).toHaveCount(0);
});

test('a piece\'s fire that its holder has not opened: the piece, and that it is resting', async ({ page }) => {
  await stubFire(page, { status: 403, body: { error: 'fire_closed', artworkId: 'UL-102' } });
  await page.goto(`/wall/${FIRE_CODE}`);
  const wall = page.locator('[data-v2="wall"]');
  await expect(wall.locator('[data-wall-closed]')).toContainText('resting');
  await expect(wall.locator('figure img')).toBeVisible();
  await expect(wall.locator('[data-wall-posts]')).toHaveCount(0);
});

test('a piece\'s fire, as whoever holds it: open or close it, read first, waiting words, take down, the card', async ({ page }) => {
  const posted: unknown[] = [];
  const kept = {
    ...FIRE_WALL,
    keeper: true,
    posts: [{ ...FIRE_WALL.posts[0], waiting: true, flags: 2 }],
  };
  await stubFire(page, { status: 200, body: kept }, posted);
  await page.goto(`/wall/${FIRE_CODE}`);
  const wall = page.locator('[data-v2="wall"]');
  const keeper = wall.locator('[data-wall-keeper]');
  await expect(keeper).toContainText('You look after this fire');
  await expect(wall.locator('[data-wall-guest]')).toHaveCount(0);
  await expect(wall.locator('[data-wall-post="pwp-1"] [data-wall-keeper-marks]').first()).toHaveText('Waiting for you · Marked by 2 guests');
  await expect(keeper.locator('[data-wall-keep-card] a[download]')).toBeVisible();
  await keeper.locator('[data-wall-keep-read-first]').click();
  await expect.poll(() => posted).toContainEqual({ action: 'keep-fire', open: true, readFirst: true });
  await wall.locator('[data-wall-post="pwp-1"] [data-wall-keep-show]').first().click();
  await expect.poll(() => posted).toContainEqual({ action: 'keep-show', postId: 'pwp-1' });
  await wall.locator('[data-wall-post="pwp-1"] [data-wall-keep-remove]').first().click();
  await expect.poll(() => posted).toContainEqual({ action: 'keep-remove', postId: 'pwp-1' });
});
