import { expect, test, type Page } from './fixtures';

const PUBLIC_CODE = 'AR-7KQ9M2WX';
const SECOND_PUBLIC_CODE = 'AR-ABCDEFGH';
const WORK_PATH = `/works/MD-905?instance=${PUBLIC_CODE}&ref=qr`;
const CLAIM_PATH = `${WORK_PATH}&claim=1`;
const SECOND_CLAIM_PATH = `/works/MD-905?instance=${SECOND_PUBLIC_CODE}&ref=qr&claim=1`;
const OWNERSHIP_CODE = 'K7QM-9XTR-2PHV-N4WB';

const identity = {
  artworkId: 'MD-905',
  title: 'Registry Draft Study',
  series: 'Studio Works',
  edition: { kind: 'numbered', number: 1, size: 3, label: 'Edition 1 of 3' },
  publicCode: PUBLIC_CODE,
  artistName: 'Adrian Rasmussen',
  plateStatus: 'active',
  publicProvenance: [],
  creatorHistory: [],
};

const secondIdentity = {
  artworkId: 'MD-905',
  title: 'Second Registry Study',
  series: 'Studio Works',
  edition: { kind: 'numbered', number: 2, size: 3, label: 'Edition 2 of 3' },
  publicCode: SECOND_PUBLIC_CODE,
  artistName: 'Adrian Rasmussen',
  plateStatus: 'active',
  publicProvenance: [],
  creatorHistory: [],
};

async function mockWork(page: Page) {
  await page.route(`**/api/registry/${PUBLIC_CODE}`, route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ ok: true, identity }),
  }));
  await page.route('**/api/works/MD-905', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      ok: true,
      artwork: { id: 'MD-905', title: identity.title, series: identity.series, editionSize: 3 },
    }),
  }));
  await page.route(`**/api/lineage/${PUBLIC_CODE}`, route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ ok: true, artwork: { pieceId: 'MD-905', editionNumber: 1, publicCode: PUBLIC_CODE }, events: [] }),
  }));
  await page.route(`**/api/registry/${SECOND_PUBLIC_CODE}`, route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ ok: true, identity: secondIdentity }),
  }));
  await page.route(`**/api/lineage/${SECOND_PUBLIC_CODE}`, route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ ok: true, artwork: { pieceId: 'MD-905', editionNumber: 2, publicCode: SECOND_PUBLIC_CODE }, events: [] }),
  }));
}

async function openWithLivingLegacy(page: Page, path: string) {
  await page.goto('/');
  await page.evaluate(async (nextPath) => {
    const loadModule = Function('return import("/launchFlags.ts")');
    const module = await loadModule();
    module.LAUNCH_FLAGS.livingLegacy = true;
    window.history.pushState({}, '', nextPath);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
}

async function navigateInApp(page: Page, path: string) {
  await page.evaluate((nextPath) => {
    window.history.pushState({}, '', nextPath);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
}

test('scanned sign-in returns to the canonical public claim URL without the Ownership Code', async ({ page }) => {
  await mockWork(page);
  await page.route('**/api/auth/get-session', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: 'null',
  }));
  await page.route('**/api/auth/config', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ google: false }),
  }));
  let callbackURL = '';
  await page.route('**/api/auth/sign-in/email', async route => {
    callbackURL = (route.request().postDataJSON() as { callbackURL?: string }).callbackURL ?? '';
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        user: { id: 'requester', email: 'requester@example.com', emailVerified: true },
        session: { id: 'session-one' },
      }),
    });
  });

  await openWithLivingLegacy(page, WORK_PATH);
  await page.getByRole('button', { name: 'Begin', exact: true }).click();
  await page.getByRole('textbox', { name: 'The code' }).fill(OWNERSHIP_CODE.replaceAll('-', ''));
  await page.getByRole('button', { name: 'Unlock' }).click();
  await page.getByRole('button', { name: 'I already have one' }).click();
  const dialog = page.getByRole('dialog', { name: 'Sign in' });
  await dialog.getByLabel('Email').fill('requester@example.com');
  await dialog.getByLabel('Password').fill('correct horse battery staple');
  await dialog.getByRole('button', { name: 'Sign in', exact: true }).click();

  await expect(page).toHaveURL(WORK_PATH);
  expect(callbackURL).toBe(WORK_PATH);
  expect(page.url()).not.toContain(OWNERSHIP_CODE);
  expect(page.url()).not.toContain(OWNERSHIP_CODE.replaceAll('-', ''));
});

test('a signed-in return with claim context automatically exposes registration', async ({ page }) => {
  await mockWork(page);
  await page.route('**/api/auth/get-session', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      user: { id: 'requester', email: 'requester@example.com', emailVerified: true },
      session: { id: 'session-one' },
    }),
  }));
  await page.route('**/api/auth/sync-user', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ ok: true }),
  }));
  await page.route('**/api/keeper/piece?**', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ ok: true, kept: false, byYou: false }),
  }));

  await openWithLivingLegacy(page, CLAIM_PATH);
  await expect(page.getByRole('heading', { name: 'The code' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'The code' })).toBeVisible();
  await expect(page).toHaveURL(CLAIM_PATH);
});

test('an explicit claim opens code, while an ordinary QR recognizes the current keeper without proof', async ({ page }) => {
  await mockWork(page);
  await page.route('**/api/auth/get-session', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      user: { id: 'current-keeper', email: 'keeper@example.com', emailVerified: true },
      session: { id: 'session-current' },
    }),
  }));
  await page.route('**/api/auth/sync-user', route => route.fulfill({ status: 200, body: '{}' }));
  await page.route('**/api/keeper/piece?**', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      ok: true,
      kept: true,
      byYou: true,
      keeperPieceId: 'kp-current',
      currentDisplayLocation: 'Private studio',
      stewardHistory: [],
    }),
  }));
  await page.route('**/api/collector/dreams?**', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      keeperPieceId: 'kp-current',
      current: {
        id: 'dream-current', keeperPieceId: 'kp-current', body: 'Keep making room for wonder.',
        scope: 'community', visibility: 'private', version: 1,
        createdAt: '2025-08-10T00:00:00.000Z', updatedAt: '2025-08-10T00:00:00.000Z',
        sharedAt: null, revokedAt: null, fulfilledAt: null, archivedAt: null,
      },
      history: [], markers: [],
    }),
  }));
  await page.route('**/api/collector/ritual?**', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      eligible: false, reason: 'outside_birthday_window', birthdayYear: 2026,
      actions: ['reinforce', 'plant-new', 'fulfilled'], currentDream: null,
    }),
  }));
  await page.route(`**/api/collector/dreams/public/${PUBLIC_CODE}`, route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      dream: {
        body: 'Keep making room for wonder.', scope: 'community', visibility: 'anonymous',
        attribution: null, sharedAt: '2025-08-10T00:00:00.000Z',
      },
    }),
  }));
  await page.route('**/api/collector/letters?**', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      letters: [{
        id: `letter-${'1'.repeat(64)}`,
        kind: 'anniversary',
        body: 'A year of keeping has gathered around this piece.',
        createdAt: '2026-08-10T00:00:00.000Z',
      }],
    }),
  }));

  await openWithLivingLegacy(page, CLAIM_PATH);
  await expect(page.getByRole('heading', { name: 'The code' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'The code' })).toHaveValue('');

  await openWithLivingLegacy(page, WORK_PATH);
  await expect(page.locator('main').getByText('Keep making room for wonder.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Your account/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Register and certify this piece' })).toHaveCount(0);
  await expect(page.getByRole('form', { name: 'Register Registry Draft Study' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'The code' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Yearly return' })).toHaveCount(0);

  await page.getByRole('button', { name: /Your account/ }).click();
  await page.getByRole('button', { name: 'Letters' }).click();
  await expect(page.getByText('The year turning')).toBeVisible();
  await expect(page.getByText('10 August 2026')).toBeVisible();
  await expect(page.getByText('A year of keeping has gathered around this piece.')).toBeVisible();

  await page.route('**/api/collector/ritual?**', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      eligible: true, birthdayYear: 2026,
      actions: ['reinforce', 'plant-new', 'fulfilled'], currentDream: null,
    }),
  }));
  await openWithLivingLegacy(page, WORK_PATH);
  await page.getByRole('button', { name: 'placed this year · opens again near the birthday' }).click();
  await expect(page.getByRole('heading', { name: 'The year turns' })).toBeVisible();
});

/* The registration panel these tests first walked is gone: a scan now opens the
   piece page and its code screen. Sign-out, account switches, invitations, the
   private profile and the certificate walk are held by
   collector-account-boundary, collector-first-bind-invitation,
   collector-onboarding-outcomes and collector-walkthrough. What stays here is
   what only a typed code on the current screens can prove. */

async function signedIn(page: Page) {
  await page.route('**/api/auth/get-session', route => route.fulfill({
    json: {
      user: { id: 'requester', email: 'requester@example.com', emailVerified: true },
      session: { id: 'session-one' },
    },
  }));
  await page.route('**/api/auth/sync-user', route => route.fulfill({ json: {} }));
}

test('a wrong code is refused, and a true one on a kept piece waits without moving it', async ({ page }) => {
  await mockWork(page);
  await signedIn(page);
  await page.route('**/api/keeper/piece?**', route => route.fulfill({ json: { ok: true, kept: true, byYou: false } }));
  const bindBodies: Array<Record<string, unknown>> = [];
  await page.route('**/api/keeper/bind', route => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    bindBodies.push(body);
    return bindBodies.length === 1
      ? route.fulfill({ status: 403, json: { ok: false, error: 'code_mismatch', message: 'That Ownership Code did not match.' } })
      : route.fulfill({
        status: 202,
        json: {
          ok: true, status: 'claim_requested',
          message: 'Your request is recorded for manual review. The current steward and registration remain unchanged.',
          claim: { outcome: 'opened' },
        },
      });
  });

  await openWithLivingLegacy(page, CLAIM_PATH);
  await page.getByRole('textbox', { name: 'The code' }).fill('AAAA-BBBB-CCCC-DDDD');
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect(page.getByText('The code is not true')).toBeVisible();

  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('textbox', { name: 'The code' })).toHaveValue('');
  await page.getByRole('textbox', { name: 'The code' }).fill(OWNERSHIP_CODE);
  await page.getByRole('button', { name: 'Unlock' }).click();
  await expect.poll(() => bindBodies.length).toBe(2);
  await expect(page.getByText('A passing begins')).toBeVisible();
  await expect(page.getByText(/Registry Draft Study is real, and it is in your hands\./)).toBeVisible();
  await expect(page.getByText('The code is true')).toHaveCount(0);

  expect(bindBodies.map(body => body.publicCode)).toEqual([PUBLIC_CODE, PUBLIC_CODE]);
  expect(String(bindBodies[1].ownershipCode).replace(/-/g, '')).toBe(OWNERSHIP_CODE.replace(/-/g, ''));
  expect(page.url()).not.toContain(OWNERSHIP_CODE);
  expect(await page.evaluate(() => JSON.stringify({ ...sessionStorage, ...localStorage }))).not.toMatch(/K7QM-?9XTR/);
});

test('moving to another piece clears the code typed for the first', async ({ page }) => {
  await mockWork(page);
  await signedIn(page);
  await page.route('**/api/keeper/piece?**', route => route.fulfill({ json: { ok: true, kept: true, byYou: false } }));

  await openWithLivingLegacy(page, CLAIM_PATH);
  const code = page.getByRole('textbox', { name: 'The code' });
  await code.fill('K7QM-9XTR');
  await expect(page.getByText('8 / 16')).toBeVisible();

  await navigateInApp(page, SECOND_CLAIM_PATH);
  await expect(page.getByText('Second Registry Study').first()).toBeVisible();
  await expect(code).toHaveValue('');
  await expect(page.getByText('0 / 16')).toBeVisible();
});

test('a code half typed by one account is gone when another account signs in', async ({ page }) => {
  await mockWork(page);
  let accountId = 'first-collector';
  await page.route('**/api/auth/get-session', route => route.fulfill({
    json: {
      user: { id: accountId, email: `${accountId}@example.com`, emailVerified: true },
      session: { id: `session-${accountId}` },
    },
  }));
  await page.route('**/api/auth/sync-user', route => route.fulfill({ json: {} }));
  await page.route('**/api/keeper/piece?**', route => route.fulfill({ json: { ok: true, kept: true, byYou: false } }));

  await openWithLivingLegacy(page, CLAIM_PATH);
  const code = page.getByRole('textbox', { name: 'The code' });
  await code.fill('K7QM-9XTR');
  await expect(page.getByText('8 / 16')).toBeVisible();

  accountId = 'second-collector';
  await page.evaluate(async () => {
    const module = await Function('return import("/lib/account/authClient.ts")')();
    module.authClient.$store.notify('$sessionSignal');
  });
  await expect(page.getByText('8 / 16')).toHaveCount(0);
  await expect(page.getByText('K7QM')).toHaveCount(0);
  if (await code.count()) await expect(code).toHaveValue('');
});

test('a late keeper answer for the first piece cannot open the second as yours', async ({ page }) => {
  await mockWork(page);
  await signedIn(page);
  let releaseFirst!: () => void;
  const firstGate = new Promise<void>(resolve => { releaseFirst = resolve; });
  let firstAsked = false;
  await page.route('**/api/keeper/piece?**', async route => {
    if (new URL(route.request().url()).searchParams.get('publicCode') === PUBLIC_CODE) {
      firstAsked = true;
      await firstGate;
      await route.fulfill({
        json: { ok: true, kept: true, byYou: true, keeperPieceId: 'kp-first', currentDisplayLocation: 'First piece' },
      }).catch(() => undefined);
      return;
    }
    await route.fulfill({ json: { ok: true, kept: true, byYou: false } });
  });

  await openWithLivingLegacy(page, WORK_PATH);
  await expect.poll(() => firstAsked).toBe(true);
  await navigateInApp(page, SECOND_CLAIM_PATH.replace('&claim=1', ''));
  await expect(page.getByText('Second Registry Study').first()).toBeVisible();
  releaseFirst();
  await page.waitForTimeout(500);
  await expect(page.getByText('Second Registry Study').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Your account/ })).toHaveCount(0);
  await expect(page.getByText('First piece')).toHaveCount(0);
});

for (const yours of [true, false]) {
  test(`what was paid ${yours ? 'opens for the keeper, after a press' : 'is never asked for or shown to anyone else'}`, async ({ page }) => {
    await mockWork(page);
    await signedIn(page);
    await page.route('**/api/keeper/piece?**', route => route.fulfill({
      json: yours
        ? { ok: true, kept: true, byYou: true, keeperPieceId: 'kp-current', stewardHistory: [] }
        : { ok: true, kept: true, byYou: false },
    }));
    let priceReads = 0;
    await page.route('**/api/keeper/certificate-ledger?**', route => {
      priceReads += 1;
      return route.fulfill(yours
        ? { json: { ok: true, priceHistory: [{
          amountMinor: 350000, currency: 'USD',
          occurrence: { precision: 'exact', value: '2028-06-01' }, recordedAt: '2028-06-01T12:00:00.000Z',
        }] } }
        : { status: 403, json: { ok: false, error: 'not_current_keeper' } });
    });

    await openWithLivingLegacy(page, WORK_PATH);
    await page.getByRole('button', { name: /Piece information/ }).click();
    await expect(page.getByText('Edition 1 of 3').first()).toBeVisible();
    await expect(page.getByText(/3,?500/)).toHaveCount(0);
    if (yours) {
      await page.getByRole('button', { name: /paid/i }).click();
      await expect(page.getByText(/3,?500/)).toBeVisible();
    } else {
      expect(priceReads).toBe(0);
      await expect(page.getByRole('button', { name: /paid/i })).toHaveCount(0);
    }
  });
}
