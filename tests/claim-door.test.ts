// Who may even try to claim an artwork. customer-account-security.test.ts
// checks that the words of these rules are in the file; this knocks on the
// door, so a rule that is written but no longer works turns red here.
//
// Run note: uses node:test's mock.module, so invoke with
// `npx tsx --test --experimental-test-module-mocks tests/claim-door.test.ts`.

import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it, mock } from 'node:test';

import { LAUNCH_FLAGS } from '../launchFlags.ts';

let visitor: unknown;
mock.module('../functions/api/_lib/auth.js', {
  namedExports: {
    requireUser: async () => visitor,
    requireAdmin: async () => new Response(null, { status: 401 }),
  },
});
const { onRequest } = await import('../functions/api/keeper/bind.js');
const { prepareFirstKeeperBind } = await import('../functions/api/_lib/keeperClaim.js');
const { hashRecoveryCode } = await import('../functions/api/_lib/keeper.js');

const flags = LAUNCH_FLAGS as { livingLegacy: boolean };
const wasOpen = flags.livingLegacy;
const signedIn = (email: string, emailVerified: boolean) => ({ userId: 'user-a', email, user: { emailVerified } });

let databaseTouched = false;
const env = {
  get DB() {
    return {
      prepare() { databaseTouched = true; throw new Error('the database must not be reached'); },
    };
  },
};

async function knock(body: unknown, method = 'POST') {
  const response = await onRequest({
    request: new Request('https://example.test/api/keeper/bind', {
      method,
      ...(method === 'GET' ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    }),
    env,
  });
  return { status: response.status, body: await response.json().catch(() => ({})) as { error?: string } };
}
const claim = { publicCode: 'invented', ownershipCode: 'invented' };

describe('the door to claiming an artwork', () => {
  before(() => { flags.livingLegacy = true; });
  beforeEach(() => { databaseTouched = false; visitor = signedIn('a@example.com', true); });
  after(() => { flags.livingLegacy = wasOpen; mock.reset(); });

  it('turns away someone who is not signed in', async () => {
    visitor = new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 });
    assert.equal((await knock(claim)).status, 401);
    assert.equal(databaseTouched, false);
  });

  for (const [who, account] of [
    ['an email that was never confirmed', signedIn('a@example.com', false)],
    ['no email at all', signedIn('  ', true)],
  ] as const) {
    it(`turns away an account with ${who}`, async () => {
      visitor = account;
      const answer = await knock(claim);
      assert.equal(answer.status, 403);
      assert.equal(answer.body.error, 'verified_email_required');
      assert.equal(databaseTouched, false);
    });
  }

  it('answers only a claim that is sent, never a page visit', async () => {
    assert.equal((await knock(null, 'GET')).status, 405);
    assert.equal(databaseTouched, false);
  });

  it('stays shut while the feature is switched off', async () => {
    flags.livingLegacy = false;
    try {
      assert.equal((await knock(claim)).status, 404);
      assert.equal(databaseTouched, false);
    } finally {
      flags.livingLegacy = true;
    }
  });

  it('never lets the browser say which artwork a code belongs to', async () => {
    for (const forged of [{ pieceId: 'other' }, { editionNumber: 1 }, { recoveryCode: 'x' }]) {
      const answer = await knock({ ...claim, ...forged });
      assert.equal(answer.status, 400);
      assert.equal(answer.body.error, 'identity_fields_forbidden');
    }
    assert.equal(databaseTouched, false);
  });
});

// The same proof is asked for again where the ownership record is written, so
// a new way in cannot forget it.
const REAL = await hashRecoveryCode('the-real-code');
describe('the proof asked for before an artwork changes hands', () => {
  const free = { id: 'keeper-1', keeper_user_id: null, claimed_at: null, released_at: null };
  async function refusal(over: Record<string, unknown> = {}) {
    try {
      await prepareFirstKeeperBind({ DB: env.DB }, {
        piece: { ...free, recovery_code_hash: REAL },
        claimant: { userId: 'user-a', verifiedEmail: 'a@example.com' },
        proof: { kind: 'ownership_code', reference: 'the-real-code' },
        evidence: null,
        boundAt: '2026-01-01T00:00:00.000Z',
        ...over,
      });
      return 'accepted';
    } catch (error) {
      return (error as { code?: string }).code ?? 'got past the proof';
    }
  }

  before(() => { databaseTouched = false; });

  for (const [what, over, code] of [
    ['a wrong code', { proof: { kind: 'ownership_code', reference: 'a-guess' } }, 'code_mismatch'],
    ['an empty code', { proof: { kind: 'ownership_code', reference: '' } }, 'claim_proof_required'],
    ['no proof', { proof: undefined }, 'claim_proof_required'],
    ['an invitation nobody checked', { proof: { kind: 'invitation', reference: 'invite-1' } }, 'invitation_not_verified'],
    ['an invitation with no name', { piece: { ...free, invitation_proof_verified: true }, proof: { kind: 'invitation' } }, 'claim_proof_required'],
    ['an unknown kind of proof', { proof: { kind: 'trust me', reference: 'x' } }, 'unsupported_claim_proof'],
    ['a piece someone already holds', { piece: { ...free, keeper_user_id: 'user-b' } }, 'first_bind_unavailable'],
    ['a piece that was given back', { piece: { ...free, released_at: '2025-01-01' } }, 'first_bind_unavailable'],
    ['a piece whose label is not finished', { piece: { ...free, public_code: 'X', plate_status: 'draft', recovery_code_hash: REAL } }, 'plate_not_ready'],
    ['a claimant without a confirmed email', { claimant: { userId: 'user-a', verifiedEmail: ' ' } }, 'verified_claimant_required'],
    ['a date that is not a date', { boundAt: 'soon' }, 'invalid_bound_at'],
  ] as const) {
    it(`refuses ${what}`, async () => {
      assert.equal(await refusal(over), code);
      assert.equal(databaseTouched, false);
    });
  }

  it('lets the real code past the proof', async () => {
    assert.notEqual(await refusal(), 'code_mismatch');
    assert.notEqual(await refusal(), 'claim_proof_required');
  });
});
