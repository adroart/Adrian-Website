import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from './fixtures';

// The people on a piece, on the screen (canon G71). The registry is stood
// in for here; tests/keep-together.test.ts runs the real one.

const CODE = 'AR-7KQ9M2WX';
const TOKEN = 'd'.repeat(64);
const identity = {
  artworkId: 'MD-905', title: 'Three Rivers', series: 'Universal Language',
  edition: { kind: 'numbered', number: 3, size: 64, label: 'Edition 3 of 64' },
  publicCode: CODE, artistName: 'Adrian Rasmussen', plateStatus: 'active',
  publicProvenance: [], creatorHistory: [],
};
const json = (route: any, body: unknown, status = 200) => route.fulfill({
  status, contentType: 'application/json', body: JSON.stringify(body),
});
type Who = 'main' | 'second' | 'family' | 'parted' | null;

async function open(page: Page, path: string, { who = null as Who, role = 'second', people = [] as any[], claim = false } = {}) {
  const state = { who, signedIn: who !== null, people, invitations: [] as any[], sent: [] as [string, any][], addresses: [] as string[] };
  page.on('request', request => state.addresses.push(request.url()));
  await page.route('**/api/**', route => json(route, null));
  await page.route(`**/api/registry/${CODE}`, route => json(route, { ok: true, identity }));
  await page.route('**/api/auth/get-session', route => json(route, state.signedIn ? {
    user: { id: 'sam', name: 'Sam', email: 'sam@example.test', emailVerified: true }, session: { id: 's' },
  } : null));
  await page.route('**/api/auth/email-otp/send-verification-otp', route => { state.sent.push(['number', route.request().postDataJSON()]); return json(route, { success: true }); });
  await page.route('**/api/auth/sign-in/email-otp', route => {
    if (route.request().postDataJSON().otp !== '123456') return json(route, { code: 'INVALID_OTP' }, 400);
    state.signedIn = true;
    return json(route, { token: 't', user: { id: 'sam' } });
  });
  await page.route('**/api/keeper/join', route => {
    const body = route.request().postDataJSON();
    if (body.answer) state.sent.push(['join', body]);
    return json(route, { ok: true, role, email: 'sam@example.test', from: 'Maya', title: 'Three Rivers', artworkId: 'MD-905', publicCode: CODE });
  });
  await page.route('**/api/keeper/people**', route => {
    if (route.request().method() === 'GET') return json(route, { ok: true, people: state.people, invitations: state.invitations });
    const body = route.request().postDataJSON();
    state.sent.push([body.action, body]);
    if (body.action === 'invite') {
      if (!body.email.includes('@')) return json(route, { ok: false, error: 'invalid_email' }, 400);
      state.invitations = [{ id: 'aci-1', role: body.role, email: body.email, sentAt: '2026-12-24T00:00:00.000Z', expiresAt: '2027-01-23T00:00:00.000Z' }];
    } else {
      state.people = [];
      state.invitations = [];
      if (body.action === 'step-back') state.who = 'parted';
    }
    return json(route, { ok: true });
  });
  await page.route('**/api/keeper/piece**', route => json(route, {
    ok: true, kept: true, byYou: state.who === 'main', contributor: state.who === 'second' || state.who === 'family',
    ...(state.who === 'second' ? { second: true } : {}),
    ...(state.who === 'main' || state.who === 'second' ? { currentDisplayLocation: 'Lisbon' } : {}),
    ...(state.who !== 'family' ? { keeperPieceId: 'kp-1' } : {}),
    ...(claim ? { pendingClaim: { openedAt: '2026-12-20T00:00:00.000Z', deadline: '2027-01-19T00:00:00.000Z', remindersSent: 0 } } : {}),
  }));
  await page.route('**/api/collector/garden**', route => json(route, {
    ok: true, keeperPieceId: 'kp-1', holds: state.who !== 'parted', questionsAnswered: 1,
    answers: [{ id: 'a', questionKey: 'own', question: 'What do you see?', body: 'The river, every morning.', tier: 'keep', heirsMayShare: true, placedAt: '2026-12-01T00:00:00.000Z', shoneAt: null, yours: true }],
  }));
  await page.route('**/api/collector/record**', route => json(route, route.request().url().includes('view=private')
    ? { ok: true, role: 'contributor', reflections: [], milestones: [] } : { ok: true, reflections: [], milestones: [] }));
  await page.route('**/api/keeper/backup-email', route => json(route, { ok: true, backup: { email: 'x@example.test', confirmed: true } }));
  await page.route(`**/api/lineage/${CODE}`, route => json(route, {
    ok: true, artwork: { pieceId: 'MD-905', editionNumber: 3, publicCode: CODE }, events: [],
  }));
  await page.route('**/api/collector/dreams/public/**', route => json(route, { dream: null }));
  await page.route('**/launchFlags.ts*', async route => {
    const response = await route.fetch();
    const body = (await response.text())
      .replace('livingLegacy: false', 'livingLegacy: true').replace('pieceIsKey: false', 'pieceIsKey: true');
    return route.fulfill({ response, body });
  });
  await page.goto(path);
  return state;
}
const piece = `/works/MD-905?instance=${CODE}&ref=qr`;
const shot = async (page: Page, name: string) => {
  if (process.env.KEEP_SHOTS) { await page.waitForTimeout(900); await page.screenshot({ path: `${process.env.KEEP_SHOTS}/${name}.png` }); }
};
const clean = async (page: Page) => {
  const found = await new AxeBuilder({ page }).include('.collector-root').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(found.violations.map(one => one.id)).toEqual([]);
};

test.afterEach(({ page }) => page.unrouteAll({ behavior: 'ignoreErrors' }));

test('the main keeper asks a second keeper on, and the letter shows as waiting', async ({ page }) => {
  const state = await open(page, piece, { who: 'main' });
  await page.getByRole('button', { name: 'The people you love' }).click({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Invite someone' }).click();
  await expect(page.getByRole('radio', { name: /Family/ })).toBeChecked();
  await page.getByLabel('Their email').fill('sam');
  await page.getByRole('button', { name: 'Write to them' }).click();
  await expect(page.getByText('That email does not look right.')).toBeVisible();
  await page.getByLabel('Their email').fill('sam@example.test');
  await expect(page.getByText('That email does not look right.')).toHaveCount(0);
  await page.getByRole('radio', { name: /second keeper/ }).check();
  await shot(page, '1-ask');
  await clean(page);
  await page.getByRole('button', { name: 'Write to them' }).click();
  await expect(page.getByRole('heading', { name: 'The piece has written to them' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  expect(state.sent.at(-1)![1]).toEqual({ publicCode: CODE, action: 'invite', email: 'sam@example.test', role: 'second' });

  await page.getByRole('button', { name: /sam@example.test/ }).click();
  await expect(page.getByText('The letter works until 23 January.')).toBeVisible();
  await page.getByRole('button', { name: 'Take the letter back' }).click();
  await expect(page.getByRole('button', { name: /sam@example.test/ })).toHaveCount(0);
});

test('taking someone off asks once more, and a second keeper leaves no second place', async ({ page }) => {
  const state = await open(page, piece, { who: 'main', people: [
    { id: 'aci-2', role: 'second', email: 'sam@example.test', name: 'Sam', since: '2026-12-01T00:00:00.000Z' },
  ] });
  await page.getByRole('button', { name: 'The people you love' }).click({ timeout: 15_000 });
  await expect(page.getByText('Second keeper')).toBeVisible();
  await shot(page, '2-people');
  await page.getByRole('button', { name: 'Invite someone' }).click();
  await expect(page.getByLabel('Their email')).toBeVisible();
  await expect(page.getByRole('radio')).toHaveCount(0);
  await page.getByRole('button', { name: 'Not now' }).click();
  await page.getByRole('button', { name: /Sam/ }).click();
  await page.getByRole('button', { name: 'Take them off the piece' }).click();
  expect(state.sent).toHaveLength(0);
  await shot(page, '3-take-off');
  await page.getByRole('button', { name: 'Yes, take them off' }).click();
  await expect(page.getByRole('button', { name: /^Sam/ })).toHaveCount(0);
  expect(state.sent).toEqual([['take-off', { publicCode: CODE, action: 'take-off', id: 'aci-2' }]]);
});

test('the letter opens on one question; a name and six numbers are the whole account', async ({ page }) => {
  const state = await open(page, `/keep#join=${TOKEN}`);
  await expect(page.getByText('Maya keeps Three Rivers, and asks you to look after it with them, as its second keeper.')).toBeVisible({ timeout: 15_000 });
  expect(page.url()).not.toContain(TOKEN);
  await clean(page);
  await page.getByRole('button', { name: 'Yes' }).click();
  await expect(page.getByText('Fill in each box to go on.')).toBeVisible();
  await page.getByLabel('Your name').fill('Sam');
  await shot(page, '4-join');
  await page.getByRole('button', { name: 'Yes' }).click();
  expect(state.sent[0]).toEqual(['number', { email: 'sam@example.test', type: 'sign-in' }]);
  await page.getByLabel('The six numbers').fill('000000');
  await expect(page.getByText(/did not match/)).toBeVisible();
  await page.getByLabel('The six numbers').fill('123456');
  await expect(page.getByRole('heading', { name: 'You keep Three Rivers together' })).toBeVisible();
  await shot(page, '5-joined');
  expect(state.sent.filter(([name]) => name === 'join')).toHaveLength(1);
  expect(state.addresses.filter(address => address.includes(TOKEN))).toEqual([]);
  state.who = 'second';
  await page.getByRole('button', { name: 'Open the piece' }).click();
  await expect(page).toHaveURL(new RegExp(`/works/MD-905\\?instance=${CODE}`));
});

test('someone signed in with that address only says yes', async ({ page }) => {
  const state = await open(page, `/keep#join=${TOKEN}`, { who: 'family', role: 'family' });
  await expect(page.getByRole('heading', { name: 'A piece has asked for you' })).toBeVisible({ timeout: 15_000 });
  await shot(page, '6-join-family');
  await page.getByRole('button', { name: 'Place me on it' }).click();
  await expect(page.getByRole('heading', { name: 'You are on Three Rivers' })).toBeVisible();
  expect(state.sent.map(([name]) => name)).toEqual(['join']);
});

test('the second keeper has the piece without passing it on, and can step back', async ({ page }) => {
  const state = await open(page, piece, { who: 'second' });
  await expect(page.getByRole('button', { name: 'Your account' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Passing it on' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'The people you love' })).toHaveCount(0);
  await shot(page, '7-second');
  await page.getByRole('button', { name: 'Add to your piece' }).last().click();
  await expect(page.locator('[data-garden-card]').first()).toBeVisible();
  await expect(page.locator('[data-garden-card="dream"]')).toHaveCount(0);
  await page.goto(piece);
  await page.getByRole('button', { name: 'Your account' }).click({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Step back from this piece' }).click();
  await page.getByRole('button', { name: 'Yes, step back' }).click();
  await expect(page.getByTestId('past-keeper-words')).toContainText('The river, every morning.');
  await shot(page, '8-parted');
  expect(state.sent.map(([name]) => name)).toEqual(['step-back']);
});

test('the second keeper is asked about a claim, and can only say no', async ({ page }) => {
  await open(page, piece, { who: 'second', claim: true });
  await expect(page.getByRole('button', { name: 'It is still mine' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Let it go to them')).toHaveCount(0);
});

test('family find where their words go', async ({ page }) => {
  await open(page, piece, { who: 'family' });
  await page.getByRole('button', { name: 'Place your words in it' }).click({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Write a reflection' }).click();
  await expect(page.getByLabel('Your reflection')).toBeVisible();
});
