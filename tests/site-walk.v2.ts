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
    await expect(page.locator('h1').first(), path).toBeAttached(); // on a phone the Atlas keeps its name for screen readers only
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
  for (const path of ['/creations/creation-unfolding/garden', '/creations/creation-unfolding/begin', '/wall/SIG-112?here']) {
    await page.goto(path);
    await expect(page.locator('main').getByRole('heading', { level: 1 }), path).toHaveCount(1);
  }
});

test('J26, J27: asking for a piece happens in front of the piece, with the size chosen', async ({ page }) => {
  await stub(page);
  const sent: Record<string, unknown>[] = [];
  await page.route('**/api/inquire', (r) => { sent.push(r.request().postDataJSON()); return r.fulfill({ json: { ok: true } }); });
  await page.goto('/inquire?piece=UL-102&size=58+cm&mode=purchase&status=Made+to+order&addons=crystals');
  await expect(page.locator('[data-ask-art] img')).toBeInViewport();
  await expect(page.locator('[data-ask-facts]')).toContainText('58 cm');
  await expect(page.locator('[data-back-to-piece]')).toHaveAttribute('href', /\/creations\//);
  await page.getByRole('button', { name: 'Send purchase request' }).click();
  await expect(page.getByText('Please enter your name')).toBeVisible();
  expect(sent).toHaveLength(0);
  await page.getByLabel('Name', { exact: true }).fill('Test Visitor');
  await page.getByLabel('Email', { exact: true }).fill('visitor@example.com');
  await page.getByLabel('Shipping destination (optional)').fill('Test City');
  await page.getByLabel('Notes or questions').fill('A test note.');
  await page.getByRole('button', { name: 'Send purchase request' }).click();
  await expect(page.locator('[data-sent]')).toContainText('Purchase request received.');
  // Everything the studio's letter reads, exactly as the live request sends it.
  expect(sent[0]).toMatchObject({ name: 'Test Visitor', email: 'visitor@example.com', location: 'Test City', vision: 'A test note.', inquiryType: 'purchase', pieceId: 'UL-102', purchaseSize: '58 cm', purchaseAvailability: 'Made to order' });
  expect(sent[0].purchaseAddOns).toHaveLength(1);
  expect(sent[0].purchasePrice).toMatch(/^\$/);

  await page.goto('/commission/personal?piece=UL-102&size=150+cm#conversation');
  await expect(page.locator('[data-ask-art] img')).toBeInViewport();
  await expect(page.locator('[data-ask-facts]')).toHaveText('150 cm');
  await expect(page.getByText('How would you like to talk?').first()).toBeVisible(); // bigger than a sheet: a conversation (H38)
  await expect(page.locator('[data-said-range]')).toHaveCount(0); // nothing is sent as a choice until it is chosen
  // From the piece itself, and back to it.
  await page.locator('[data-back-to-piece]').click();
  await expect(page.locator('[data-layer="work"]')).toBeVisible();
  await page.locator('[data-config-size]').first().click();
  await page.locator('[data-config-go]').evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.locator('[data-config-go]').click();
  await expect(page.locator('[data-ask-stage="UL-102"]')).toBeVisible();
  // Without a piece the commission page is as it was.
  await page.goto('/commission/personal');
  await expect(page.locator('[data-ask-stage]')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Artworks' })).toBeVisible();
});

for (const [what, address, email, send] of [
  ['a commission for home', '/commission/personal', '#q-email', 'Start the conversation'],
  ['a request to buy', '/inquire?piece=UL-102&mode=purchase', '#buy-email', 'Send purchase request'],
]) {
  test(`${what}: the thank-you comes into view once it is sent, and nothing moves when sending fails`, async ({ page }) => {
    await stub(page);
    let works = false;
    await page.route('**/api/inquire', (r) => (works ? r.fulfill({ json: { ok: true } }) : r.fulfill({ status: 503, json: { error: 'The studio could not be reached.' } })));
    await page.goto(address);
    const vision = page.locator('form textarea').first();
    await vision.fill('A test note.');
    await page.getByLabel('Name', { exact: true }).fill('Test Visitor');
    await page.locator(email).fill('visitor@example.com');
    const button = page.getByRole('button', { name: send });
    await button.evaluate((el) => el.scrollIntoView({ block: 'end', behavior: 'instant' }));
    const before = await page.evaluate(() => window.scrollY);

    await button.click();
    await expect(page.getByText('The studio could not be reached.')).toBeVisible();
    await expect(page.locator('[data-sent]')).toHaveCount(0);
    await expect(vision).toHaveValue('A test note.');
    // The line about the failure appears just above the button; the page itself stays where the person was.
    expect(Math.abs(await page.evaluate(() => window.scrollY) - before)).toBeLessThan(120);

    works = true;
    await button.click();
    const sent = page.locator('[data-sent]');
    await expect(sent).toBeFocused();
    await expect(sent.locator(':scope > *').first()).toBeInViewport({ ratio: 1 });
    await expect(sent.locator('[data-sent-next]')).toBeInViewport({ ratio: 1 });
    const bar = await page.locator('header').first().evaluate((el) => el.getBoundingClientRect().bottom);
    expect(await sent.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThan(bar);
  });
}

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
