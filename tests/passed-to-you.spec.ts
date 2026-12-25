import { expect, test, type Page } from './fixtures';
import { stubMeteredMedia } from './shared/media-stub';

/*
 * What an earlier keeper left with a piece, read by whoever keeps it now
 * (canon/rulings.md G76). Every other answer here is a 404 on purpose: the
 * room must stand on these two reads alone.
 */
test.setTimeout(120_000);

const code = 'AR-7KQ9M2WX';
const identity = {
  artworkId: 'UL-100', title: 'Art of Living', series: 'Universal Language',
  edition: { kind: 'unique', number: null, size: null, label: 'Unique work' },
  publicCode: code, artistName: 'Adrian Rasmussen', plateStatus: 'registered', publicProvenance: [], creatorHistory: [],
};
const journal = 'The first winter it hung in the hall, where the light only comes for an hour.\n\nI moved it in spring.';
const kept = 'It watched us learn to cook.';
const answer = (over: Record<string, unknown>) => ({
  id: 'ga-1', questionKey: 'q', question: 'What has this piece seen?', body: kept, tier: 'keep', heirsMayShare: true,
  placedAt: '2023-05-02T08:00:00.000Z', shoneAt: null, yours: false, earlier: true, ...over,
});

async function openAs(page: Page, { answers, inherited, byYou = true }: { answers: unknown[]; inherited: unknown[]; byYou?: boolean }) {
  const moved: unknown[] = [];
  let shines = true;
  await stubMeteredMedia(page.context(), /\/media\//);
  await page.route((url) => url.pathname === '/launchFlags.ts', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace(/\blivingLegacy:\s*false\b/, 'livingLegacy: true') });
  });
  await page.route('**/api/**', (route) => route.fulfill({ status: 404, json: {} }));
  await page.route('**/api/auth/get-session', (route) => route.fulfill({
    json: { user: { id: 'keeper', email: 'keeper@example.test', emailVerified: true }, session: { id: 's' } },
  }));
  await page.route('**/api/auth/sync-user', (route) => route.fulfill({ json: {} }));
  await page.route(`**/api/registry/${code}`, (route) => route.fulfill({ json: { ok: true, identity } }));
  await page.route('**/api/keeper/piece?**', (route) => route.fulfill({ json: { ok: true, kept: true, byYou, keeperPieceId: 'kp-1' } }));
  await page.route(`**/api/lineage/${code}`, (route) => route.fulfill({ json: { ok: true, artwork: {}, events: [
    { sequence: 1, eventType: 'first_bound', eventAt: '2019-01-01T00:00:00.000Z', eventHash: 'a' },
    { sequence: 2, eventType: 'transferred', eventAt: '2022-01-01T00:00:00.000Z', eventHash: 'b' },
    { sequence: 3, eventType: 'transferred', eventAt: '2025-01-01T00:00:00.000Z', eventHash: 'c' },
  ] } }));
  await page.route('**/api/keeper/intention?**', (route) => route.fulfill({ json: { ok: true, intentions: [], inherited, birthdayWindow: null } }));
  await page.route('**/api/collector/garden**', (route) => {
    if (route.request().method() === 'POST') {
      moved.push(route.request().postDataJSON());
      if (!shines) return route.fulfill({ status: 403, json: { error: 'adult_status_required' } });
    }
    return route.fulfill({ json: { keeperPieceId: 'kp-1', holds: true, questionsAnswered: 1, answers } });
  });
  await page.goto(`/works/UL-100?instance=${code}&ref=qr`, { waitUntil: 'domcontentloaded' });
  return { moved, refuse: () => { shines = false; }, allow: () => { shines = true; } };
}

const row = (page: Page) => page.getByRole('button', { name: /^Passed to you with the piece/ });

test('a new keeper reads what earlier keepers left, each time apart, and may let a kept answer shine', async ({ page }, info) => {
  const wire = await openAs(page, {
    inherited: [{ id: 'in-1', kind: 'journal', body: journal, createdAt: '2020-02-03T08:00:00.000Z', setsForYear: null }],
    answers: [
      answer({ added: [{ id: 'wad-1', body: 'And then to sing.', createdAt: '2024-01-01T00:00:00.000Z' }] }),
      answer({ id: 'ga-2', body: 'Mine from now.', yours: true, earlier: false, placedAt: '2025-06-01T00:00:00.000Z' }),
      answer({ id: 'ga-3', body: 'From the one who shares it with me.', earlier: false, placedAt: '2025-07-01T00:00:00.000Z' }),
    ],
  });
  await row(page).click();
  const words = page.locator('[data-passed-words]');
  await expect(words).toHaveCount(2);
  await expect(page.getByText('Mine from now.')).toHaveCount(0);
  await expect(page.getByText('From the one who shares it with me.')).toHaveCount(0);
  expect(await page.locator('[data-passed-time]').evaluateAll((all) => all.map((one) => one.getAttribute('data-passed-time')))).toEqual(['2023', '2020']);
  if (process.env.STUDIO_SCREENSHOTS) await page.screenshot({ path: `${process.env.STUDIO_SCREENSHOTS}/passed-list-${info.project.name}.png`, animations: 'disabled' });

  // A page of the journal opens whole, and can only be read.
  await words.filter({ hasText: 'first winter' }).click();
  await expect(page.getByText('I moved it in spring.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Let it shine' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Back( to the list)?$/ })).toHaveCount(1);
  await page.getByRole('button', { name: 'Back', exact: true }).click();

  // A kept answer opens with what was added to it, and shines only after a second press.
  await words.filter({ hasText: kept }).click();
  await expect(page.getByText('And then to sing.')).toBeVisible();
  if (process.env.STUDIO_SCREENSHOTS) await page.screenshot({ path: `${process.env.STUDIO_SCREENSHOTS}/passed-open-${info.project.name}.png`, animations: 'disabled' });
  const shine = page.getByRole('button', { name: 'Let it shine' });
  await shine.click();
  await expect(page.getByText('Once it shines, it stays.', { exact: false })).toBeVisible();
  expect(wire.moved).toEqual([]);
  wire.refuse();
  await shine.click();
  await expect(page.getByRole('alert')).toContainText('A birth date on your profile is needed');
  await expect(shine).toBeVisible();
  wire.allow();
  await shine.click();
  await shine.click();
  await expect(shine).toHaveCount(0);
  expect(wire.moved).toEqual(Array(2).fill({ action: 'tier', answerId: 'ga-1', tier: 'shine' }));
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(words.filter({ hasText: kept })).toContainText('shining');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2)).toBe(true);
});

test('the row is not there when nothing was left, or for someone who does not keep the piece', async ({ page }) => {
  await openAs(page, { inherited: [], answers: [answer({ yours: true, earlier: false })] });
  await expect(page.getByRole('button', { name: /^Your account/ })).toBeVisible();
  await expect(row(page)).toHaveCount(0);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await openAs(page, { byYou: false, inherited: [], answers: [answer({ earlier: true })] });
  await expect(page.getByRole('button', { name: /^The story/ })).toBeVisible();
  await expect(row(page)).toHaveCount(0);
});
