import { expect, test, type Page } from './fixtures';

// Keeping a piece by its underside, on the screen (canon G72, G73). The
// registry is stood in for here; tests/keep-by-underside.test.ts runs the real one.

const CODE = 'AR-7KQ9M2WX';
const UNDERSIDE = 'K7QM9XTR2PHVN4WB';
const identity = {
  artworkId: 'MD-905', title: 'Three Rivers', series: 'Universal Language',
  edition: { kind: 'numbered', number: 3, size: 64, label: 'Edition 3 of 64' },
  publicCode: CODE, artistName: 'Adrian Rasmussen', plateStatus: 'active',
  publicProvenance: [], creatorHistory: [],
};
const json = (route: any, body: unknown, status = 200) => route.fulfill({
  status, contentType: 'application/json', body: JSON.stringify(body),
});

async function open(page: Page, path: string, { kept = false, wishes = '', handed = false, mine = false, unsent = false } = {}) {
  const state = { signedIn: mine, mine, backup: null as any, dream: null as any, sent: [] as [string, any][], addresses: [] as string[] };
  page.on('request', request => state.addresses.push(request.url()));
  const saw = (name: string, route: any) => state.sent.push([name, route.request().postDataJSON()]);
  await page.route('**/api/**', route => json(route, null));
  await page.route(`**/api/registry/${CODE}`, route => json(route, { ok: true, identity }));
  await page.route('**/api/auth/get-session', route => json(route, state.signedIn ? {
    user: { id: 'maya', name: 'Maya', email: 'maya@example.test', emailVerified: true }, session: { id: 's' },
  } : null));
  await page.route('**/api/auth/email-otp/send-verification-otp', route => {
    saw('number', route);
    return unsent ? json(route, { code: 'CODE_NOT_SENT', message: 'The code could not be sent.' }, 502) : json(route, { success: true });
  });
  await page.route('**/api/auth/sign-in/email-otp', route => {
    saw('sign-in', route);
    if (route.request().postDataJSON().otp !== '123456') return json(route, { code: 'INVALID_OTP' }, 400);
    state.signedIn = true;
    return json(route, { token: 't', user: { id: 'maya' } });
  });
  await page.route('**/api/keeper/underside', route => {
    const body = route.request().postDataJSON();
    saw('underside', route);
    if (body.ownershipCode !== UNDERSIDE) return json(route, { ok: false, error: 'code_mismatch' }, 403);
    return json(route, body.words ? { ok: true, sealed: true } : { ok: true, kept: kept || handed, handed });
  });
  await page.route('**/api/keeper/hand-over', route => {
    saw(route.request().method() === 'POST' ? 'hand-over' : 'stop', route);
    return json(route, { ok: true, closesAt: new Date(Date.now() + 1_800_000).toISOString() });
  });
  await page.route('**/api/keeper/bind', route => {
    saw('bind', route);
    if (kept) return json(route, { ok: true, status: 'claim_requested', claim: { outcome: 'opened' } }, 202);
    state.mine = true;
    return json(route, { ok: true, keeper: { pieceId: 'MD-905', editionNumber: 3, claimedAt: '2026-12-23T00:00:00.000Z' } });
  });
  await page.route('**/api/keeper/piece**', route => {
    if (route.request().method() === 'PUT') { saw('city', route); return json(route, { ok: true, currentDisplayLocation: 'Lisbon' }); }
    return json(route, {
      ok: true, kept: kept || handed || mine || state.mine, byYou: state.mine, contributor: false,
      ...(state.mine ? { keeperPieceId: 'kp-1', currentDisplayLocation: 'Lisbon', stewardHistory: [] } : {}),
    });
  });
  await page.route('**/api/keeper/message**', route => json(route, { ok: true, message: null, ...(wishes ? { wishes: { body: wishes } } : {}) }));
  await page.route('**/api/keeper/backup-email', route => {
    if (route.request().method() === 'PUT') {
      saw('backup', route);
      state.backup = { email: route.request().postDataJSON().email, confirmed: false };
      return json(route, { ok: true, backup: { ...state.backup, sent: true } });
    }
    return json(route, { ok: true, backup: state.backup });
  });
  await page.route('**/api/keeper/backup-answer', route => {
    saw('answer', route);
    return json(route, { ok: true, purpose: 'refuse', title: 'Three Rivers' });
  });
  await page.route('**/api/atlas', route => json(route, {
    ok: true, state: { lights: [{ identity: [{ publicCode: CODE, ordinal: 47 }] }] },
  }));
  await page.route(`**/api/lineage/${CODE}`, route => json(route, {
    ok: true, artwork: { pieceId: 'MD-905', editionNumber: 3, publicCode: CODE }, events: [],
  }));
  await page.route('**/api/collector/dreams**', route => {
    if (route.request().method() !== 'POST') return json(route, { ok: true, current: state.dream, history: [] });
    saw('dream', route);
    state.dream = { id: 'd-1', body: route.request().postDataJSON().body, tier: 'shine', visibility: 'anonymous', createdAt: '2026-12-25T00:00:00.000Z' };
    return json(route, { ok: true, dream: state.dream }, 201);
  });
  await page.route('**/api/collector/dreams/public/**', route => json(route, { dream: null }));
  // The switches are turned on before the app itself starts.
  await page.route('**/launchFlags.ts*', async route => {
    const response = await route.fetch();
    const body = (await response.text())
      .replace('livingLegacy: false', 'livingLegacy: true').replace('pieceIsKey: false', 'pieceIsKey: true');
    return route.fulfill({ response, body });
  });
  await page.goto(path);
  return state;
}
const scan = `/works/MD-905?instance=${CODE}&ref=qr#${UNDERSIDE}`;
const names = (state: { sent: [string, any][] }) => state.sent.map(([name]) => name);
const shot = async (page: Page, name: string) => {
  if (process.env.KEEP_SHOTS) { await page.waitForTimeout(900); await page.screenshot({ path: `${process.env.KEEP_SHOTS}/${name}.png` }); }
};

test('scan, three answers, six numbers, his four screens, the light, the backup email', async ({ page }) => {
  const state = await open(page, scan);
  await expect(page.getByLabel('The city it lives in')).toBeVisible({ timeout: 15_000 });
  expect(page.url()).not.toContain('#');
  await page.getByRole('button', { name: 'Light it' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Fill in each box' })).toBeVisible();
  await page.getByLabel('Your name').fill('Maya');
  await page.getByLabel('Your email').fill('maya@example.test');
  await page.getByLabel('The city it lives in').fill('Lisbon');
  await shot(page, '1-who');
  await page.getByRole('button', { name: 'Light it' }).click();

  await expect(page.getByText('We sent them to maya@example.test.')).toBeVisible();
  await page.getByLabel('The six numbers').fill('000000');
  await expect(page.getByText(/did not match/)).toBeVisible();
  expect(names(state)).not.toContain('bind');
  await shot(page, '2-number');
  await page.getByLabel('The six numbers').fill('123456');

  for (const head of ['You felt the pull', 'The resonant grid', 'When you focus your love, it grows']) {
    await expect(page.getByRole('heading', { name: head })).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  await expect(page.getByRole('heading', { name: 'It carries on' })).toBeVisible();
  await page.getByRole('button', { name: /begin/i }).click();
  await expect(page.getByRole('heading', { name: 'You are Light 47' })).toBeVisible({ timeout: 10_000 });
  await shot(page, '3-light');
  await page.getByText('Later').click();

  await expect(page.getByRole('heading', { name: 'Add a backup email' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.getByLabel('Backup email').fill('maya.home@example.test');
  await shot(page, '4-backup');
  await page.getByRole('button', { name: 'Protect my piece' }).click();
  await expect(page.getByText(/We wrote to maya.home@example.test/)).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('Your backup email is waiting for its yes')).toBeVisible();
  await shot(page, '5-piece');

  expect(names(state).filter(name => name === 'bind')).toHaveLength(1);
  expect(state.sent.find(([name]) => name === 'city')![1]).toEqual({ publicCode: CODE, currentDisplayLocation: 'Lisbon' });
  expect(state.sent.find(([name]) => name === 'sign-in')![1].name).toBe('Maya');
  expect(state.addresses.filter(address => address.includes(UNDERSIDE))).toEqual([]);
});

test('the first words open a page to write on, keep what was typed, and then ask for the backup email', async ({ page }) => {
  const state = await open(page, scan);
  await page.getByLabel('Your name').fill('Maya', { timeout: 15_000 });
  await page.getByLabel('Your email').fill('maya@example.test');
  await page.getByLabel('The city it lives in').fill('Lisbon');
  await page.getByRole('button', { name: 'Light it' }).click();
  await page.getByLabel('The six numbers').fill('123456');
  for (let i = 0; i < 3; i += 1) await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'It carries on' })).toBeVisible();
  // His line asks for the story where the story is written, not before the light.
  await expect(page.getByText('take a moment, and write your story')).toHaveCount(0);
  await page.getByRole('button', { name: /begin/i }).click();
  await expect(page.getByText('take a moment, and write your story')).toBeVisible({ timeout: 10_000 });

  await page.getByRole('button', { name: 'Leave the first words' }).click();
  await page.locator('textarea').fill('That this house stays open.');
  await shot(page, '13-first-words');
  await page.getByText('Finish later').click();
  await expect(page.getByRole('heading', { name: 'You are Light 47' })).toBeVisible();
  await page.getByRole('button', { name: 'Leave the first words' }).click();
  await expect(page.locator('textarea')).toHaveValue('That this house stays open.');
  await page.getByRole('button', { name: 'Place it', exact: true }).click();
  await expect(page.getByText('That this house stays open.')).toBeVisible();
  await expect(page.getByText(/still being decided/)).toHaveCount(0);
  await shot(page, '14-read-back');
  await page.getByRole('button', { name: 'Place it, truly' }).click();
  await expect(page.getByRole('heading', { name: 'Add a backup email' })).toBeVisible();
  expect(state.sent.find(([name]) => name === 'dream')![1]).toMatchObject({ keeperPieceId: 'kp-1', body: 'That this house stays open.', tier: 'shine' });
});

test('when the six numbers did not go out, it says so and stays where the email can be mended', async ({ page }) => {
  const state = await open(page, scan, { unsent: true });
  await page.getByLabel('Your name').fill('Maya', { timeout: 15_000 });
  await page.getByLabel('Your email').fill('maya@example.test');
  await page.getByLabel('The city it lives in').fill('Lisbon');
  await page.getByRole('button', { name: 'Light it' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'That letter did not go out.' })).toBeVisible();
  await expect(page.getByText(/We sent them/)).toHaveCount(0);
  await expect(page.getByLabel('Your email')).toHaveValue('maya@example.test');
  await shot(page, '15-not-sent');
  expect(names(state)).toEqual(['underside', 'number']);
});

test('a gift: wishes are sealed, nobody signs in, and the first keeper meets them', async ({ page }) => {
  const state = await open(page, scan, { wishes: 'May it keep you warm.' });
  await page.getByRole('button', { name: 'This is a gift for someone' }).click({ timeout: 15_000 });
  await page.getByLabel('Your wishes').fill('May it keep you warm.');
  await shot(page, '6-gift');
  await page.getByRole('button', { name: 'Seal your wishes' }).click();
  await expect(page.getByRole('heading', { name: 'Your wishes are sealed' })).toBeVisible();
  expect(names(state)).toEqual(['underside', 'underside']);
});

test('a piece someone keeps: the same scan asks its keeper', async ({ page }) => {
  await open(page, scan, { kept: true });
  await expect(page.getByRole('heading', { name: 'A passing begins' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByLabel('The city it lives in')).toHaveCount(0);
  await page.getByLabel('Your name').fill('Sam');
  await page.getByLabel('Your email').fill('maya@example.test');
  await shot(page, '7-passing');
  await page.getByRole('button', { name: 'Ask them' }).click();
  await page.getByLabel('The six numbers').fill('123456');
  await expect(page.getByRole('heading', { name: 'We have written to its keeper' })).toBeVisible({ timeout: 10_000 });
});

test('the letters typed by hand ask its keeper too, with the very same request', async ({ page }) => {
  const asks: unknown[] = [];
  for (const typed of [false, true]) {
    await page.goto('about:blank');
    await page.unrouteAll();
    const state = await open(page, typed ? `/works/MD-905?instance=${CODE}&claim=1` : scan, { kept: true });
    if (typed) {
      await page.getByLabel('The code', { exact: true }).fill(UNDERSIDE);
      await page.getByRole('button', { name: 'Unlock', exact: true }).click();
    }
    await expect(page.getByRole('heading', { name: 'A passing begins' })).toBeVisible({ timeout: 15_000 });
    await page.getByLabel('Your name').fill('Sam');
    await page.getByLabel('Your email').fill('maya@example.test');
    await page.getByRole('button', { name: 'Ask them' }).click();
    await page.getByLabel('The six numbers').fill('123456');
    await expect(page.getByRole('heading', { name: 'We have written to its keeper' })).toBeVisible({ timeout: 10_000 });
    asks.push(state.sent.find(([name]) => name === 'bind')?.[1]);
  }
  // Nothing says how the code was read, so no letter may claim it was scanned.
  expect(asks[0]).toEqual({ publicCode: CODE, ownershipCode: UNDERSIDE });
  expect(asks[1]).toEqual(asks[0]);
});

test('the backup inbox says no in one tap', async ({ page }) => {
  const state = await open(page, `/keep#answer=${'a'.repeat(64)}`);
  await expect(page.getByRole('heading', { name: 'Is Three Rivers still yours?' })).toBeVisible();
  expect(page.url()).not.toContain('#');
  expect(state.sent).toEqual([['answer', { token: 'a'.repeat(64) }]]);
  await shot(page, '8-refuse');
  await page.getByRole('button', { name: 'It is still mine' }).click();
  await expect(page.getByRole('heading', { name: 'It stays with you' })).toBeVisible();
});

for (const [purpose, head, yes, no, after] of [
  ['claim', 'Did Three Rivers change hands?', 'Yes, it is theirs now', 'It is still mine', ['It is theirs now', 'It stays with you']],
  ['settle', 'Should Three Rivers go to a new keeper?', 'Let it pass to them', 'It stays with its keeper', ['It has a new keeper', 'It stays with its keeper']],
] as const) {
  for (const [says, pill, done] of [['yes', yes, after[0]], ['no', no, after[1]]] as const) {
    test(`a letter about a claim (${purpose}): ${says} in one tap, with nobody signed in`, async ({ page }) => {
      const state = await open(page, '/');
      await page.route('**/api/keeper/backup-answer', route => {
        state.sent.push(['answer', route.request().postDataJSON()]);
        return json(route, { ok: true, purpose, title: 'Three Rivers' });
      });
      state.sent.length = 0;
      await page.goto('about:blank');
      await page.goto(`/keep#answer=${'b'.repeat(64)}`);
      await expect(page.getByRole('heading', { name: head })).toBeVisible();
      await expect(page.getByRole('button', { name: pill })).toBeInViewport({ ratio: 1 });
      expect(state.sent).toEqual([['answer', { token: 'b'.repeat(64) }]]);
      if (says === 'yes') await shot(page, `10-${purpose}`);
      await page.getByRole('button', { name: pill }).click();
      await expect(page.getByRole('heading', { name: done })).toBeVisible();
      expect(state.sent.at(-1)).toEqual(['answer', { token: 'b'.repeat(64), answer: says }]);
    });
  }
}

test('on a short phone every box and the button can be reached', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 560 });
  await open(page, scan);
  await page.getByLabel('The city it lives in').fill('Lisbon', { timeout: 15_000 });
  const pill = page.getByRole('button', { name: 'Light it' });
  await pill.scrollIntoViewIfNeeded();
  await expect(pill).toBeInViewport({ ratio: 1 });
  await shot(page, '9-short');
  const city = await page.getByLabel('The city it lives in').boundingBox();
  expect((await pill.boundingBox())!.y).toBeGreaterThan(city!.y + city!.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('passing it on together: the keeper says yes, and is told when it is theirs', async ({ page }) => {
  const state = await open(page, `/works/MD-905?instance=${CODE}`, { mine: true });
  await page.getByText('Passing it on', { exact: true }).click({ timeout: 15_000 });
  await expect(page.getByRole('heading', { name: 'Pass it on' })).toBeVisible();
  await shot(page, '10-pass');
  await page.getByRole('button', { name: 'We are together' }).click();
  await expect(page.getByRole('heading', { name: 'Give them the piece' })).toBeVisible();
  await shot(page, '11-give');
  state.mine = false;
  await expect(page.getByRole('heading', { name: 'You let it go' })).toBeVisible({ timeout: 10_000 });
  expect(names(state)).toEqual(['hand-over']);
});

test('passing it on together: the next keeper lights it like the first', async ({ page }) => {
  await open(page, scan, { handed: true });
  await expect(page.getByText('Its keeper is giving you Three Rivers.')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByLabel('The city it lives in')).toBeVisible();
  await expect(page.getByRole('button', { name: 'This is a gift for someone' })).toHaveCount(0);
  await shot(page, '12-receive');
});

test('his letter: one yes, six numbers and no password, his four screens, the city, the light', async ({ page }) => {
  const SECRET = 'letter-secret-0123456789';
  const state = await open(page, `/works/MD-905?instance=${CODE}#invitation=${SECRET}`);
  const redeemed: unknown[] = [];
  await page.route('**/api/invitations/inspect', route => json(route, {
    ok: true, invitationId: 'inv-1', status: 'available',
    artwork: { artworkId: 'MD-905', publicCode: CODE, title: 'Three Rivers', edition: { kind: 'numbered', number: 3, size: 5 } },
  }));
  await page.route('**/api/invitations/redeem', route => {
    redeemed.push(route.request().postDataJSON());
    state.mine = true;
    return json(route, { ok: true, keeper: { pieceId: 'MD-905', editionNumber: 3, claimedAt: '2026-12-25' } });
  });
  await page.goto('/');
  await page.goto(`/works/MD-905?instance=${CODE}#invitation=${SECRET}`);
  await page.getByRole('button', { name: 'Accept the invitation' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Password')).toHaveCount(0);
  await dialog.getByLabel('Email').fill('maya@example.test');
  await dialog.getByRole('button', { name: 'Send code' }).click();
  await dialog.getByLabel('6-digit code').fill('123456');
  await dialog.getByRole('button', { name: 'Sign in', exact: true }).click();

  // The yes given before signing in is enough.
  for (const head of ['You felt the pull', 'The resonant grid', 'When you focus your love, it grows']) {
    await expect(page.getByRole('heading', { name: head })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  await page.getByRole('button', { name: /begin/i }).click();
  await expect(page.getByRole('heading', { name: 'Where it lives' })).toBeVisible();
  await expect(page.getByText(/region/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Where it lives' })).toBeVisible();
  await page.getByLabel('City').fill('Lisbon');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'You are Light 47' })).toBeVisible({ timeout: 10_000 });

  expect(redeemed).toEqual([{ token: SECRET }]);
  expect(state.sent.find(([name]) => name === 'city')![1]).toEqual({ publicCode: CODE, currentDisplayLocation: 'Lisbon' });
});
