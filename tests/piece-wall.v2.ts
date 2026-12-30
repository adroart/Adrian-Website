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
  await page.goto('/wall/UL-102?here');
  const wall = page.locator('[data-v2="wall"]');
  await expect(wall.locator('[data-wall-found]')).toBeVisible();
  await expect(wall.getByRole('heading', { name: 'Its wall' })).toBeAttached();
  const post = wall.locator('[data-wall-post="pwp-1"]');
  await expect(post).toContainText('Standing here in the rain.');
  await expect(post.locator('[data-wall-tag]').first()).toHaveText('@ana.draws');
  const links = post.locator('[data-wall-links] a');
  await expect(links).toHaveCount(1);
  await expect(links.first()).toHaveAttribute('rel', /nofollow/);
  await expect(post.locator('[data-wall-answer="pwp-2"]')).toContainText('Me too, a minute ago.');
  await expect(wall).not.toContainText('ana@example.com');
  // Nobody needs an account to leave words (G89).
  await expect(wall.locator('[data-wall-sign-in]')).toHaveText('Leave your words');
  await expect(wall.locator('[data-wall-compose]')).toHaveCount(0);
});

test('before the wall opens, the preview shows labelled sample words', async ({ page }) => {
  await stub(page, 'closed');
  await page.goto('/wall/UL-102?here&notes=1');
  await expect(page.locator('[data-sample-stamp]')).toBeVisible();
  expect(await page.locator('[data-wall-post]').count()).toBeGreaterThan(1);
});

test('an address that names no piece says so', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/wall/NOT-A-WORK');
  await expect(page.getByRole('heading', { name: 'No wall here' })).toBeVisible();
});

test('an opened dream leads to its piece\'s guest book', async ({ page }) => {
  await stub(page, WALL);
  await page.goto('/atlas?light=UL-102');
  await page.locator('[data-board-record] [data-stop="fire"] a').click();
  const book = page.locator('[data-atlas-book="UL-102"]');
  await expect(book.locator('[data-book-posts]')).toContainText('Standing here in the rain.');
  await expect(book.locator('[data-book-wall]')).toHaveAttribute('href', /doorways-of-the-unknown-48\?side=words$/);
});

test('whoever scans the card finds the piece, what others left, their own turn with its story a tap away, then where it glows (Adrian, 20 and 23 December)', async ({ page }) => {
  await page.route('**/api/wall/**', (route) => route.fulfill({ status: 503, json: { error: 'wall_unavailable' } }));
  await page.goto('/wall/UL-102?here');
  const found = page.locator('[data-wall-found]');
  await expect(found.locator('[data-found="light"]')).toBeVisible();
  await expect(found.locator('[data-wall-venue]')).toContainText('A shop in Canggu');
  const stage = found.locator('.v2-found-stage');
  // One line of the piece itself comes with its name (G59, 23 December).
  await expect(found.locator('[data-found-piece-line]')).toContainText('There is a language that all of us speak');
  // Then someone who stood here before them, to answer first (G89, 30 December).
  await stage.click({ position: { x: 10, y: 10 } });
  await expect(page.locator('[data-wall-fire] > [data-piece-room]')).toHaveCount(1);
  const answer = found.locator('[data-found="answer"]');
  await expect(answer).toContainText('You are standing in front of');
  await expect(answer.locator('[data-glass-card] [data-wall-writer]')).toBeVisible();
  // His blessing is his to write: until he has, nothing stands in for it.
  await expect(answer.locator('[data-found-blessing]')).toHaveCount(0);
  await answer.locator('#found-answer').fill('Me too.');
  await answer.locator('[data-found-answer-send]').click();
  await expect(found.getByLabel('What do you feel here?')).toBeVisible();
  await expect(found.locator('[data-found-others] [data-glass-card]').first()).toBeVisible();
  await found.locator('#found-words').fill('For whoever lives with you next.');
  // The story stays one tap away, and their words are kept.
  await found.locator('[data-found-story-open]').click();
  await expect(found.locator('[data-found-story-back]')).toHaveText('Back to my words');
  await found.locator('[data-found-story-back]').click();
  await expect(found.locator('#found-words')).toHaveValue('For whoever lives with you next.');
  await found.locator('[data-found-next]').click();
  await expect(found.locator('[data-found-sign]')).toBeVisible();
  await expect(found.locator('[data-found-to-hold]')).toBeVisible();
  await page.goto('/wall/UL-102?here');
  await stage.click({ position: { x: 10, y: 10 } });
  await answer.locator('#found-answer').fill('Me too.');
  await answer.locator('[data-found-answer-send]').click();
  await found.getByRole('button', { name: 'Not now' }).click();
  await expect(found.locator('[data-found="grid"]')).toBeVisible();
  const ways = found.locator('[data-wall-way]');
  await expect(ways).toHaveCount(2);
  await expect(found.locator('[data-stop="globe"] a')).toHaveAttribute('href', '/atlas?face=planet&light=UL-102');
  await expect(found.locator('[data-wall-way="follow"]')).toHaveAttribute('href', 'https://www.instagram.com/adrianrasmussen');
  await expect(found.locator('[data-wall-way="own"]')).toHaveAttribute('href', '/creations');
});

test('the wall is the public piece\'s own: a piece in someone\'s home opens on the board without one', async ({ page }) => {
  await page.goto('/atlas?light=SIG-107');
  const record = page.locator('[data-board-record]');
  await expect(record).toBeVisible();
  await expect(record.locator('[data-stop="fire"] a')).toHaveAttribute('href', '/atlas?light=SIG-107#feeding');
  await expect(record.locator('[data-record-visitors]')).toHaveCount(0);
});

/* A piece's fire (Adrian, 20 December 2026): its QR card opens /wall/<public code>. */
const FIRE_CODE = 'AR-HHHHHHHH';
// Ben, reading this, has already answered Ana.
const FIRE_WALL = { ...WALL, publicCode: FIRE_CODE, fire: { open: true, holder: 'caretaker' } };

async function stubFire(page: Page, answer: { status: number; body: unknown }, posted: unknown[] = []) {
  await page.route('**/media/**', (r) => r.fulfill({ contentType: 'image/png', body: PIXEL }));
  await page.route(/adrianrasmussen\.com/, (r) => r.fulfill({ contentType: 'image/png', body: PIXEL }));
  await page.route('**/api/**', (r) => {
    if (r.request().url().includes(`/api/wall/${FIRE_CODE}`)) {
      if (r.request().method() === 'POST') {
        posted.push(r.request().postDataJSON());
        return r.fulfill({ contentType: 'application/json', body: '{"open":true}' });
      }
      return r.fulfill({ status: answer.status, contentType: 'application/json', body: JSON.stringify(answer.body) });
    }
    return r.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
}

test('a piece\'s fire, as a guest: it opens on finding the light, then the fire, with no holder controls', async ({ page }) => {
  await stubFire(page, { status: 200, body: FIRE_WALL });
  await page.goto(`/wall/${FIRE_CODE}?here#0123456789`);
  // The card's mark (and a mandala code's digit padding) is dropped from the address at once, so a shared address never carries it (G63).
  await expect(page).toHaveURL(new RegExp(`/wall/${FIRE_CODE}$`));
  const wall = page.locator('[data-v2="wall"]');
  await expect(wall.locator('[data-found="light"]')).toBeVisible();
  await expect(wall.getByRole('heading', { name: 'Its fire' })).toBeAttached();
  // No account is asked of a guest on a piece's fire (G62).
  await expect(wall.locator('[data-wall-sign-in]')).toHaveText('Feed its fire');
  await expect(wall.locator('[data-wall-keeper]')).toHaveCount(0);
  await expect(wall.locator('[data-wall-keep-remove]')).toHaveCount(0);
});

test('a guest leaves their words with no account: first name, Instagram, the hidden field, and their device token (Adrian, 23 December)', async ({ page }) => {
  const posted: unknown[] = [];
  const tokens: (string | undefined)[] = [];
  await stubFire(page, { status: 200, body: FIRE_WALL }, posted);
  page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/api/wall/')) tokens.push(r.headers()['x-fire-guest']); });
  await page.goto(`/wall/${FIRE_CODE}?here`);
  const wall = page.locator('[data-v2="wall"]');
  await wall.locator('[data-wall-sign-in]').click();
  const found = page.locator('[data-wall-found]');
  await found.locator('#found-words').fill('For every dinner under it.');
  await found.locator('[data-found-next]').click();
  await found.locator('[data-found-name]').fill('Mara');
  await found.locator('[data-found-instagram]').fill('@Mara.K');
  await found.locator('[data-found-website]').fill('mara.example');
  await found.locator('[data-found-reach]').fill('mara@example.com');
  await expect(found.locator('[data-found-close]')).toHaveCount(0);
  await found.locator('[data-found-to-hold]').click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  // Holding is what places them: the giving is felt, not explained.
  const hold = await found.locator('[data-found-hold]').boundingBox();
  await page.mouse.move(hold!.x + hold!.width / 2, hold!.y + hold!.height / 2);
  await page.mouse.down();
  await expect(found.locator('[data-found-share-words]')).toBeVisible({ timeout: 4000 });
  await page.mouse.up();
  // The second, separate ask comes only after the words are placed, and the email is never part of them.
  await expect(found.locator('[data-found-close] [data-found-email]')).toBeVisible();
  expect(posted).toEqual([{ action: 'guest-post', body: 'For every dinner under it.', here: true, name: 'Mara', instagram: 'mara.k', website: 'https://mara.example/', email: 'mara@example.com' }]);
  expect(tokens[0]).toMatch(/^[A-Za-z0-9_-]{24,64}$/);
});

test('someone who arrives by a shared link reads the fire but only those standing with the piece feed it (Adrian, 23 December)', async ({ page }) => {
  await stubFire(page, { status: 200, body: FIRE_WALL });
  await page.goto(`/wall/${FIRE_CODE}`);
  const wall = page.locator('[data-v2="wall"]');
  await expect(wall.locator('[data-wall-post="pwp-1"]')).toContainText('Standing here in the rain.');
  await expect(wall.locator('[data-wall-sign-in]')).toHaveText('Its fire is fed by those who stand with it. Find it, and open the gateway beside it.');
  const stage = page.locator('.v2-found-stage');
  for (let i = 0; i < 2; i += 1) await stage.click({ position: { x: 10, y: 10 } });
  await expect(page.locator('[data-found="away"]')).toBeVisible();
  await expect(page.locator('[data-found-hold]')).toHaveCount(0);
});

test('a piece\'s fire closed to new words still shows what it holds', async ({ page }) => {
  await stubFire(page, { status: 200, body: { ...FIRE_WALL, fire: { open: false, holder: 'caretaker' } } });
  await page.goto(`/wall/${FIRE_CODE}`);
  const wall = page.locator('[data-v2="wall"]');
  await expect(wall.locator('[data-wall-post="pwp-1"]')).toContainText('Standing here in the rain.');
});

test('a piece\'s fire, as whoever holds it: open or close it, take down abuse only and say which kind, the card', async ({ page }) => {
  const posted: unknown[] = [];
  const kept = {
    ...FIRE_WALL,
    keeper: true,
    posts: [{ ...FIRE_WALL.posts[0], flags: 2, canTakeDown: true, answers: [{ ...FIRE_WALL.posts[0].answers[0], mine: false }] }],
  };
  await stubFire(page, { status: 200, body: kept }, posted);
  await page.goto(`/wall/${FIRE_CODE}`);
  const wall = page.locator('[data-v2="wall"]');
  await expect(wall.locator('[data-wall-found]')).toHaveCount(0);
  const keeper = wall.locator('[data-wall-keeper]');
  await expect(keeper).toContainText('You look after this fire');
  await expect(wall.locator('[data-wall-post="pwp-1"] [data-wall-keeper-marks]').first()).toHaveText('Marked by 2 guests');
  await expect(keeper.locator('[data-wall-keep-card] a[download]')).toBeVisible();
  // The answer was not marked as theirs to take down (left before their time): no button.
  await expect(wall.locator('[data-wall-answer="pwp-2"] [data-wall-keep-remove]')).toHaveCount(0);
  await keeper.locator('[data-wall-keep-open]').click();
  await expect.poll(() => posted).toContainEqual({ action: 'keep-fire', open: false });
  await wall.locator('[data-wall-post="pwp-1"] [data-wall-keep-remove]').first().click();
  await wall.locator('[data-wall-post="pwp-1"] [data-wall-keep-what="words"]').first().click();
  await wall.locator('[data-wall-post="pwp-1"] [data-wall-keep-abuse-kind="hateful"]').first().click();
  await expect.poll(() => posted).toContainEqual({ action: 'keep-remove', postId: 'pwp-1', abuse: 'hateful' });
});

test('the holder can take down only a link and leave the words (Adrian, 12:15, 23 December)', async ({ page }) => {
  const posted: unknown[] = [];
  await stubFire(page, { status: 200, body: { ...FIRE_WALL, keeper: true, posts: [{ ...FIRE_WALL.posts[0], canTakeDown: true, answers: [] }] } }, posted);
  await page.goto(`/wall/${FIRE_CODE}`);
  const post = page.locator('[data-wall-post="pwp-1"]');
  await post.locator('[data-wall-keep-remove]').click();
  await post.locator('[data-wall-keep-what="instagram"]').click();
  await post.locator('[data-wall-keep-abuse-kind="spam"]').click();
  await expect.poll(() => posted).toContainEqual({ action: 'keep-remove-link', postId: 'pwp-1', link: 'instagram', abuse: 'spam' });
});

test('someone who left an email can be written to, and says yes to it from their own inbox', async ({ page }) => {
  const posted: Record<string, unknown>[] = [];
  const writer = { name: 'Noor', tag: null, links: [], guest: true, letters: true };
  await stubFire(page, { status: 200, body: { ...FIRE_WALL, posts: [{ ...FIRE_WALL.posts[0], writer }] } }, posted);
  await page.goto(`/wall/${FIRE_CODE}`);
  await page.locator('[data-wall-post="pwp-1"] [data-wall-write]').click();
  const reader = page.locator('[data-guest-reader][open]');
  await reader.locator('#letter-words').fill('It did that for me too.');
  await reader.locator('#letter-from').fill('ben@example.com');
  await reader.getByRole('button', { name: 'Send it' }).click();
  await expect(reader).toContainText('It is on its way to them.');
  expect(posted).toEqual([{ action: 'write', postId: 'pwp-1', from: 'ben@example.com', words: 'It did that for me too.' }]);
  await page.goto(`/wall/${FIRE_CODE}?letters=pwp-1.abc`);
  await expect(page).toHaveURL(new RegExp(`/wall/${FIRE_CODE}$`));
  await page.locator('[data-letters-yes]').click();
  await expect.poll(() => posted[1]).toEqual({ action: 'letters', postId: 'pwp-1', token: 'abc', allow: true });
  await expect(page.locator('[data-wall-letters]')).toContainText('People can write to you now.');
});

test('a piece\'s guest book opens over the globe, reads in full, and closes back to it (Adrian, 14:27, 23 December)', async ({ page }) => {
  await stub(page, 'closed');
  await page.goto('/atlas?face=planet&book=UL-102');
  const book = page.locator('[data-atlas-book="UL-102"]');
  await expect(book).toBeVisible();
  await expect(book.locator('[data-piece-room]')).toBeAttached();
  await expect(book.locator('[data-sample-stamp]')).toBeAttached();
  await book.locator('[data-glass-read]').first().click();
  const reader = page.locator('[data-guest-reader][open]');
  await expect(reader).toContainText('I want some of that evening to stay in here with it.');
  await reader.locator('[data-reader-close]').click();
  await expect(book).toBeVisible();
  await book.locator('[data-book-close]').click();
  await expect(page).not.toHaveURL(/book=/);
  await expect(page.locator('[data-atlas-book]')).toHaveCount(0);
});

test('the piece stays still behind the fire while its words scroll, once and never repeated (Adrian, 01:50, 24 December)', async ({ page }) => {
  await stub(page, 'closed');
  await page.goto('/wall/UL-102?as=guest');
  await page.locator('.v2-found-stage').click({ position: { x: 8, y: 60 } });
  await expect(page.locator('[data-found="answer"]')).toBeVisible();
  const rooms = page.locator('[data-piece-room] img');
  await expect(rooms).toHaveCount(1);
  const at = async () => { const b = await rooms.boundingBox(); return [Math.round(b!.x), Math.round(b!.y), Math.round(b!.width)]; };
  const before = await at();
  for (const top of [40, 400, 800, 4000]) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), top);
    expect(await at()).toEqual(before);
  }
});

test('every piece has its words: both layers apart, answer someone, then leave your own (Adrian, 30 December, G89)', async ({ page }) => {
  const writer = (name: string, afar = true) => ({ name, tag: null, links: [], guest: true, ...(afar ? { afar: true } : {}) });
  const at = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
  const books: Record<string, any[]> = {
    here: [{ id: 'pwp-h', body: 'Homesick, in a good way.', createdAt: at(50), writer: writer('Wayan', false), answers: [{ id: 'pwp-b', body: 'Me too.', createdAt: at(40), writer: writer('Ayu') }], book: FIRE_CODE }],
    anywhere: [{ id: 'pwp-a', body: 'Like I can slow down.', createdAt: at(30), writer: writer('Someone'), answers: [] }],
  };
  const posted: { url: string; body: any }[] = [];
  await stub(page, WALL);
  await page.route('**/api/wall/**', (r) => {
    const url = new URL(r.request().url());
    if (r.request().method() === 'GET') return r.fulfill({ json: { artworkId: 'UL-102', next: null, posts: books[url.searchParams.get('layer') ?? 'anywhere'] } });
    const body = r.request().postDataJSON();
    posted.push({ url: url.pathname, body });
    const said = { id: `pwp-${posted.length}`, body: body.body, createdAt: new Date().toISOString(), writer: writer(body.name ?? 'Someone'), mine: true };
    if (body.parentId) [...books.here, ...books.anywhere].find((p) => p.id === body.parentId).answers.push(said);
    else books.anywhere.unshift({ ...said, answers: [] });
    return r.fulfill({ json: { id: said.id, waiting: false } });
  });
  // A work's wall, opened from anywhere, is the words side of its page.
  await page.goto('/wall/UL-102');
  await expect(page).toHaveURL(/doorways-of-the-unknown-48\?side=words$/);
  const side = page.locator('[data-words-side]');
  const one = async (layer: 'here' | 'anywhere') => {
    const pick = side.locator(`[data-words-pick="${layer}"]`);
    if (await pick.isVisible()) await pick.click();
    return side.locator(`[data-words-layer="${layer}"]`);
  };
  await expect(await one('here')).toContainText('Homesick, in a good way.');
  await expect(await one('here')).not.toContainText('slow down');
  await expect(await one('anywhere')).toContainText('Like I can slow down.');
  // The one nobody has answered comes first.
  const form = side.locator('[data-words-form]');
  await expect(form).toHaveAttribute('data-words-form', 'answer');
  await expect(form.locator('[data-words-to]')).toContainText('Like I can slow down.');
  // They may answer someone who stood in front of it instead: it goes into that piece's own fire.
  await (await one('here')).getByRole('button', { name: 'Answer Wayan' }).click();
  await form.locator('[data-words-field]').fill('I know that one.');
  await form.locator('[data-words-name]').fill('Noor');
  await form.locator('button[type="submit"]').click();
  await expect(form).toHaveAttribute('data-words-form', 'own');
  await form.locator('[data-words-field]').fill('My grandmother.');
  await form.locator('button[type="submit"]').click();
  await expect(side.locator('[data-words-layer="anywhere"]')).toContainText('My grandmother.');
  expect(posted).toEqual([
    { url: `/api/wall/${FIRE_CODE}`, body: { action: 'guest-post', body: 'I know that one.', here: false, parentId: 'pwp-h', name: 'Noor' } },
    { url: '/api/wall/UL-102', body: { action: 'guest-post', body: 'My grandmother.', here: false, name: 'Noor' } },
  ]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
