import { expect, test, type Page } from './fixtures';

const CODE = 'AR-7KQ9M2WX';
const PATH = `/works/MD-905?instance=${CODE}&answer=1`;
const identity = {
  artworkId: 'MD-905', title: 'Three Rivers', series: 'Universal Language',
  edition: { kind: 'numbered', number: 3, size: 64, label: 'Edition 3 of 64' },
  publicCode: CODE, artistName: 'Adrian Rasmussen', plateStatus: 'active',
  publicProvenance: [], creatorHistory: [],
};
const json = (route: any, body: unknown, status = 200) => route.fulfill({
  status, contentType: 'application/json', body: JSON.stringify(body),
});

async function arrive(page: Page, signedIn = true) {
  const state = { claimed: true, answers: [] as string[] };
  await page.route('**/api/**', route => json(route, null));
  await page.route(`**/api/registry/${CODE}`, route => json(route, { ok: true, identity }));
  await page.route('**/api/auth/get-session', route => json(route, signedIn ? {
    user: { id: 'keeper', email: 'keeper@example.test', emailVerified: true }, session: { id: 's' },
  } : null));
  await page.route('**/api/auth/sync-user', route => json(route, { ok: true }));
  await page.route('**/api/keeper/piece?**', route => json(route, {
    ok: true, kept: true, byYou: true, contributor: false, keeperPieceId: 'kp-1',
    currentDisplayLocation: null, stewardHistory: [],
    ...(state.claimed ? { pendingClaim: { openedAt: '2026-12-01T00:00:00.000Z', deadline: '2026-12-31T12:00:00.000Z', remindersSent: 1 } } : {}),
  }));
  for (const [door, body] of [
    ['claim-refusal', { ok: true, refused: { publicCode: CODE, windows: 1, refusedAt: 'now' } }],
    ['claim-letting-go', { ok: true, letGo: { publicCode: CODE } }],
  ] as const) {
    await page.route(`**/api/keeper/${door}`, route => {
      expect(route.request().postDataJSON()).toEqual({ publicCode: CODE });
      state.answers.push(door);
      state.claimed = false;
      return json(route, body);
    });
  }
  await page.route(`**/api/lineage/${CODE}`, route => json(route, {
    ok: true, artwork: { pieceId: 'MD-905', editionNumber: 3, publicCode: CODE }, events: [],
  }));
  await page.route('**/api/collector/dreams/public/**', route => json(route, { dream: null }));
  await page.goto('/');
  await page.evaluate(async path => {
    const flags = await Function('return import("/launchFlags.ts")')();
    flags.LAUNCH_FLAGS.livingLegacy = true;
    history.pushState({}, '', path);
    dispatchEvent(new PopStateEvent('popstate'));
  }, PATH);
  return state;
}

test('a keeper says the piece is still theirs', async ({ page }) => {
  const state = await arrive(page);
  await expect(page.getByText('Is Three Rivers still yours?')).toBeVisible();
  await expect(page.getByText(/If you do not answer by .*2026.*, it passes to them\./)).toBeVisible();
  await page.getByRole('button', { name: 'It is still mine' }).click();
  await expect(page.getByText('It stays with you')).toBeVisible();
  expect(state.answers).toEqual(['claim-refusal']);
});

test('letting go is asked once more before anything moves', async ({ page }) => {
  const state = await arrive(page);
  await page.getByText('Let it go to them').click();
  await expect(page.getByText('This cannot be undone.')).toBeVisible();
  expect(state.answers).toEqual([]);
  await page.getByText('Go back').click();
  await page.getByText('Let it go to them').click();
  await page.getByRole('button', { name: 'Let it go to them' }).click();
  await expect(page.getByText('You let it go')).toBeVisible();
  expect(state.answers).toEqual(['claim-letting-go']);
});

test('the email link asks a signed out keeper to sign in', async ({ page }) => {
  await arrive(page, false);
  await expect(page.getByRole('dialog')).toBeVisible();
});
