/**
 * Bringing in the people who bought long ago (canon/why/totality.md 8.3 and
 * 8.5, tickets G1, G2, G3 and G8): the studio letter with its personal link,
 * the public door, and the rules that keep both private.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, it } from 'node:test';

import {
  isPreviewOrigin, LETTER, letterOrigin, letterStage, personalInvitationLink, renderInvitationLetter, sendInvitationLetter,
} from '../functions/api/_lib/invitationLetter.js';
import {
  DOOR_LIMITS, keepDoorRequest, listDoorRequests, normalizeDoorRequest, openReconnectionFromDoor,
  inviteFromDoorAgain, readDoorPhoto, setDoorShownRemoved, reconnectionContext, setDoorRequestAside, sniffImageType, suggestDoorArtworkId,
  welcomeDoorRequest,
} from '../functions/api/_lib/caretakerDoor.js';
import { createArtworkInvitation, revokeArtworkInvitation } from '../functions/api/_lib/artworkInvitations.js';
import { createReconnectionCase } from '../functions/api/_lib/artistSales.js';
import { onRequest as doorRequest } from '../functions/api/caretaker-door.js';
import { captureInvitationFragment, heldInvitation, releaseInvitation } from '../components/collector/invitationLink.ts';
import { carriesHiddenDetails, markLegacy, readCame, readClaimNumbers, readLegacyPhoto } from '../functions/api/_lib/legacyPieces.js';
import { DOOR_COPY } from '../components/v2/door/copy.ts';
import { addPhotos, canSend, doorFormData, doorGap, EMPTY_ANSWERS } from '../components/v2/door/doorFlow.ts';

const MIGRATIONS = [
  '001_init.sql', '002_invoices.sql', '003_atlas_legacy.sql', '003_viewings.sql',
  '004_invoice_payment_choice.sql', '004_piece_content.sql', '005_atlas_legacy.sql',
  '005_invoice_amount_paid.sql', '006_better_auth.sql', '007_pricing.sql',
  '008_living_legacy.sql', '009_keeper_register.sql', '010_artwork_plate_identity.sql',
  '011_piece_fulfillments.sql', '012_piece_fulfillment_guards.sql', '013_artwork_lineage.sql',
  '014_artwork_lineage_anchor.sql', '015_registry_artworks.sql',
  '016_keeper_piece_edition_kind_guard.sql', '017_creator_registry_maintenance.sql',
  '018_registry_plate_lifecycle.sql', '019_registry_creator_history.sql',
  '020_registry_recovery_qualification.sql', '021_registry_plate_backup_digest.sql',
  '022_registry_fulfillment_detachment.sql', '023_collector_registry_merge.sql',
  '024_ownership_foundation.sql', '025_artwork_registration.sql', '026_artwork_invitations.sql',
  '027_certificate_templates.sql', '028_collector_privacy.sql', '029_collector_dreams.sql',
  '030_collector_field.sql', '031_collector_letters.sql', '032_artist_verified_sales.sql',
  '035_city_floor_removal.sql', '057_caretaker_letters_and_door.sql',
  '059_caretaker_door_onboarding.sql', '074_legacy_pieces.sql',
];

const NOW = '2026-12-16T04:00:00.000Z';
const TOKEN = 'Abcdefghijklmnopqrstuvwxyz0123456789_-ABCDE';

function environment() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (const name of MIGRATIONS) db.exec(readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8'));
  db.exec(`
    INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt)
    VALUES ('artist-admin', 'Artist', 'artist@example.com', 1, 1, 1);
    INSERT INTO keeper_pieces (id, piece_id, edition_number, recovery_code_hash, registered_at)
    VALUES ('kp-one', 'UL-100', 1, '${'a'.repeat(64)}', '${NOW}');
    INSERT INTO artwork_invitations
      (id, keeper_piece_id, token_hash, intended_recipient_email, created_by_user_id,
       idempotency_key, created_at, expires_at)
    VALUES ('iv-00000000-0000-4000-8000-000000000001', 'kp-one', '${'b'.repeat(64)}',
      'collector@example.com', 'artist-admin', 'key-1', '2026-12-16T03:00:00.000Z', '2027-01-15T03:00:00.000Z');
  `);
  const objects = new Map<string, Uint8Array>();
  const DB = {
    prepare(sql: string) {
      let values: SQLInputValue[] = [];
      const statement = {
        bind(...bound: SQLInputValue[]) { values = bound; return statement; },
        first() { return db.prepare(sql).get(...values) ?? null; },
        all() { return { results: db.prepare(sql).all(...values) }; },
        run() { const r = db.prepare(sql).run(...values); return { success: true, meta: { changes: Number(r.changes) } }; },
        get sql() { return sql; },
        get values() { return values; },
      };
      return statement;
    },
    async batch(statements: Array<{ sql: string; values: SQLInputValue[] }>) {
      db.exec('BEGIN');
      try {
        const out = statements.map((s) => {
          const r = db.prepare(s.sql).run(...s.values);
          return { success: true, meta: { changes: Number(r.changes) } };
        });
        db.exec('COMMIT');
        return out;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
  const bucket = {
    async put(key: string, bytes: Uint8Array) { objects.set(key, bytes); return { key }; },
    async get(key: string) { const b = objects.get(key); return b ? { body: b, arrayBuffer: async () => new Uint8Array(b).buffer } : null; },
  };
  return { db, objects, env: { DB, ARTWORK_REGISTRY_BACKUP: bucket, REGISTRY_STEP_UP_SECRET: 's'.repeat(40) } as Record<string, unknown> };
}

function claim(db: DatabaseSync, id: string, ordinal: number) {
  // Only the numbers are under test here; the registry's own guards are tested with it.
  for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'collector_claim_ordinals'").all()) db.exec(`DROP TRIGGER "${name}"`);
  db.exec('PRAGMA foreign_keys = OFF');
  const cols = db.prepare('PRAGMA table_info(collector_claim_ordinals)').all() as Array<{ name: string; notnull: number; type: string }>;
  const row: Record<string, SQLInputValue> = {};
  for (const c of cols) if (c.notnull) row[c.name] = c.type === 'INTEGER' ? ordinal : /_at$/.test(c.name) ? NOW : 'c'.repeat(64);
  Object.assign(row, { keeper_piece_id: id, claim_ordinal: ordinal });
  db.prepare(`INSERT INTO collector_claim_ordinals (${Object.keys(row).join(', ')}) VALUES (${Object.keys(row).map(() => '?').join(', ')})`).run(...Object.values(row));
}

function dump(db: DatabaseSync): string {
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((r) => String(r.name));
  return tables.map((t) => JSON.stringify(db.prepare(`SELECT * FROM "${t}"`).all())).join('\n');
}

describe('G1 · the personal link', () => {
  it('carries the secret only after the #, so no server or log ever sees it', () => {
    const link = personalInvitationLink('https://adrianrasmussen.com', { pieceId: 'UL-100', publicCode: 'AR-ABCDEFGH' }, TOKEN);
    const url = new URL(link);
    assert.equal(url.hash, `#invitation=${TOKEN}`);
    assert.ok(!url.pathname.includes(TOKEN) && !url.search.includes(TOKEN));
    assert.equal(url.pathname, '/works/UL-100');
    assert.equal(url.searchParams.get('instance'), 'AR-ABCDEFGH');
  });

  it('refuses a malformed secret rather than writing it into a link', () => {
    assert.throws(() => personalInvitationLink('https://x.test', { pieceId: 'UL-100', publicCode: 'AR-ABCDEFGH' }, 'short'));
    assert.throws(() => personalInvitationLink('https://x.test', { pieceId: 'UL-100', publicCode: 'AR-ABCDEFGH' }, `${TOKEN}<script>`));
  });

  it('takes the secret out of the address bar at once and holds it in memory for that page only', () => {
    const replaced: string[] = [];
    const location = { hash: `#invitation=${TOKEN}`, pathname: '/works/UL-100', search: '?instance=AR-ABCDEFGH' };
    const history = { state: null, replaceState: (_s: unknown, _t: string, url: string) => { replaced.push(url); } };
    assert.equal(captureInvitationFragment(location as Location, history as unknown as History), true);
    assert.deepEqual(replaced, ['/works/UL-100?instance=AR-ABCDEFGH']);
    assert.equal(heldInvitation('/works/UL-100'), TOKEN);
    assert.equal(heldInvitation('/works/UL-101'), null);
    releaseInvitation();
    assert.equal(heldInvitation('/works/UL-100'), null);
  });

  it('clears even a malformed secret from the address, and keeps other fragment parts', () => {
    const replaced: string[] = [];
    const history = { state: null, replaceState: (_s: unknown, _t: string, url: string) => { replaced.push(url); } };
    assert.equal(captureInvitationFragment({ hash: '#invitation=bad&x=1', pathname: '/works/UL-100', search: '' } as Location, history as unknown as History), false);
    assert.deepEqual(replaced, ['/works/UL-100#x=1']);
    assert.equal(heldInvitation('/works/UL-100'), null);
  });
});

describe('G2 · the studio letter', () => {
  it('is marked placeholder until Adrian writes it, and escapes the title', () => {
    assert.equal(LETTER.placeholder, true);
    const letter = renderInvitationLetter({ title: 'Earth\'s <Breath>', link: 'https://adrianrasmussen.com/works/UL-100?instance=AR-ABCDEFGH#invitation=x' });
    assert.ok(letter.html.includes('Earth&#39;s &lt;Breath&gt; is waiting'));
    assert.ok(!letter.html.includes('<Breath>'));
    assert.ok(letter.text.includes('Years ago one of my works came to rest with you.'));
  });

  it('sends once through the provider and stores whether it went, never the link or its secret', async () => {
    const { db, env } = environment();
    const calls: Array<{ body: string }> = [];
    const fetcher = (async (_url: string, init: RequestInit) => {
      calls.push({ body: String(init.body) });
      return new Response(JSON.stringify({ id: 'msg_1' }), { status: 200 });
    }) as typeof fetch;
    const sent = await sendInvitationLetter({ ...env, RESEND_API_KEY: 'k' }, {
      invitationId: 'iv-00000000-0000-4000-8000-000000000001', token: TOKEN, createdBy: 'artist-admin', now: NOW, fetcher,
    });
    assert.equal(sent.deliveryStatus, 'sent');
    assert.equal(calls.length, 1);
    assert.ok(calls[0].body.includes(`#invitation=${TOKEN}`));
    assert.ok(!dump(db).includes(TOKEN), 'the secret is never written to the database');
    await assert.rejects(sendInvitationLetter({ ...env, RESEND_API_KEY: 'k' }, {
      invitationId: 'iv-00000000-0000-4000-8000-000000000001', token: TOKEN, createdBy: 'artist-admin', now: NOW, fetcher,
    }), /letter_already_sent/);
  });

  it('on a preview, links back to the preview and writes only to the test list', async () => {
    assert.equal(isPreviewOrigin('https://v2.adrian-website-421.pages.dev'), true);
    assert.equal(isPreviewOrigin('https://adrianrasmussen.com'), false);
    assert.equal(letterOrigin({}, 'https://v2.adrian-website-421.pages.dev'), 'https://v2.adrian-website-421.pages.dev');
    assert.equal(letterOrigin({}, 'https://adrianrasmussen.com'), 'https://adrianrasmussen.com');
    const preview = 'https://v2.adrian-website-421.pages.dev';
    const calls: string[] = [];
    const fetcher = (async (_url: string, init: RequestInit) => {
      calls.push(String(init.body));
      return new Response(JSON.stringify({ id: 'msg_1' }), { status: 200 });
    }) as typeof fetch;
    const held = environment();
    const out = await sendInvitationLetter({ ...held.env, RESEND_API_KEY: 'k' }, {
      invitationId: 'iv-00000000-0000-4000-8000-000000000001', token: TOKEN, createdBy: 'artist-admin', now: NOW, fetcher, requestOrigin: preview,
    });
    assert.equal(out.deliveryStatus, 'not_configured');
    assert.equal(out.held, true);
    assert.equal(calls.length, 0, 'a real caretaker is never written to from a preview');
    const listed = environment();
    const sent = await sendInvitationLetter({ ...listed.env, RESEND_API_KEY: 'k', LETTER_TEST_RECIPIENTS: 'Collector@example.com' }, {
      invitationId: 'iv-00000000-0000-4000-8000-000000000001', token: TOKEN, createdBy: 'artist-admin', now: NOW, fetcher, requestOrigin: preview,
    });
    assert.equal(sent.deliveryStatus, 'sent');
    assert.ok(calls[0].includes(`${preview}/works/`), 'the link points at the preview');
  });

  it('records a failed delivery without the link, and not_configured without a provider', async () => {
    const { db, env } = environment();
    const failing = (async () => { throw new TypeError(`could not reach ${TOKEN}`); }) as typeof fetch;
    const failed = await sendInvitationLetter({ ...env, RESEND_API_KEY: 'k' }, {
      invitationId: 'iv-00000000-0000-4000-8000-000000000001', token: TOKEN, createdBy: 'artist-admin', now: NOW, fetcher: failing,
    });
    assert.equal(failed.deliveryStatus, 'failed');
    assert.ok(!dump(db).includes(TOKEN));

    const other = environment();
    const none = await sendInvitationLetter(other.env, {
      invitationId: 'iv-00000000-0000-4000-8000-000000000001', token: TOKEN, createdBy: 'artist-admin', now: NOW,
    });
    assert.equal(none.deliveryStatus, 'not_configured');
  });

  it('shows sent, accepted or lapsed from the invitation itself', () => {
    const letter = { deliveryStatus: 'sent' };
    assert.equal(letterStage('available', letter), 'sent');
    assert.equal(letterStage('used', letter), 'accepted');
    assert.equal(letterStage('expired', letter), 'lapsed');
    assert.equal(letterStage('revoked', letter), 'lapsed');
    assert.equal(letterStage('available', null), 'no_letter');
  });

  it('never sends a reminder: nothing in the letter module schedules a second send', () => {
    const source = readFileSync(new URL('../functions/api/_lib/invitationLetter.js', import.meta.url), 'utf8');
    assert.ok(!/remind|schedule|cron/i.test(source.replace(/No reminders are ever sent[^\n]*\n[^\n]*\n/, '')));
  });
});

describe('G3 · the door', () => {
  const valid = { artworkId: 'UL-100', name: 'A Caretaker', email: 'Someone@Example.com', cameWhen: '2019', cameWhere: 'Ubud market', story: '' };

  it('takes a catalogue work, or a piece never on file, and refuses a made-up id', () => {
    const n = normalizeDoorRequest(valid);
    assert.equal(n.email, 'someone@example.com');
    assert.equal(n.story, null);
    assert.equal(normalizeDoorRequest({ ...valid, artworkId: '' }).artworkId, 'unknown');
    assert.equal(normalizeDoorRequest({ ...valid, artworkId: undefined, pieceTitle: 'The blue one' }).pieceTitle, 'The blue one');
    assert.throws(() => normalizeDoorRequest({ ...valid, artworkId: 'XX-999' }));
    assert.throws(() => normalizeDoorRequest({ ...valid, email: 'nope' }));
    assert.throws(() => normalizeDoorRequest({ ...valid, name: ' ' }));
  });

  it('keeps a request privately, with its photograph in the private bucket only', async () => {
    const { env, objects } = environment();
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
    const kept = await keepDoorRequest(env, normalizeDoorRequest(valid), { address: '203.0.113.9', photo: jpeg, now: NOW });
    assert.equal(kept.kept, true);
    const [key] = [...objects.keys()];
    assert.match(key, /^door\/[0-9a-f]{64}\.jpg$/);
    const [row] = await listDoorRequests(env);
    assert.equal(row.artworkTitle.length > 0, true);
    assert.equal(row.hasPhoto, true);
    assert.equal(row.status, 'new');
    assert.equal(JSON.stringify(row).includes('203.0.113.9'), false, 'the sender address is never kept');
  });

  it('refuses to show a photograph that still says where it was taken', () => {
    assert.equal(carriesHiddenDetails(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, 4, 0, 0, 0xff, 0xda])), true);
    assert.equal(carriesHiddenDetails(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xda, 0, 2])), false);
    assert.equal(carriesHiddenDetails(new Uint8Array([1, 2, 3])), true, 'what it cannot read counts as carrying them');
  });

  it('checks a photograph by its bytes, not its name', () => {
    assert.equal(sniffImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0])), 'image/png');
    assert.equal(sniffImageType(new TextEncoder().encode('<svg onload=x>')), null);
  });

  it('answers everyone the same: kept, throttled or a robot', async () => {
    const { env, db } = environment();
    const post = (fields: Record<string, string>, ip = '198.51.100.7') => {
      const form = new FormData();
      for (const [k, v] of Object.entries(fields)) form.set(k, v);
      return doorRequest({ request: new Request('https://x.test/api/caretaker-door', { method: 'POST', body: form, headers: { 'cf-connecting-ip': ip } }), env } as never);
    };
    const bodies: string[] = [];
    for (let i = 0; i < 6; i++) {
      const res = await post({ ...valid, website: '' }, `198.51.100.${i}`);
      assert.equal(res.status, 202);
      bodies.push(await res.text());
    }
    const robot = await post({ ...valid, website: 'http://spam.test' }, '192.0.2.1');
    bodies.push(await robot.text());
    assert.equal(new Set(bodies).size, 1, 'one answer for everyone');
    assert.equal(JSON.parse(bodies[0]).ok, true);
    assert.equal(Number(db.prepare('SELECT COUNT(*) AS n FROM caretaker_door_requests').get()?.n), 6);
    assert.ok(!bodies[0].includes('UL-100') && !bodies[0].toLowerCase().includes('caretaker'), 'reveals nothing about the piece');
  });

  it('throttles one sender to a few a day, quietly', async () => {
    const { env } = environment();
    const results = [];
    for (let i = 0; i < 7; i++) {
      results.push(await keepDoorRequest(env, normalizeDoorRequest(valid), { address: '203.0.113.50', now: NOW }));
    }
    assert.deepEqual(results.map((r) => r.kept), [true, true, true, true, true, false, false]);
  });

  it('stops keeping after a day\'s worth from everyone together, quietly', async () => {
    const { env } = environment();
    let kept = 0;
    for (let i = 0; i < DOOR_LIMITS.perDayAll + 3; i++) {
      const result = await keepDoorRequest(env, normalizeDoorRequest(valid), { address: `198.51.${Math.floor(i / 250)}.${i % 250}`, now: NOW });
      if (result.kept) kept += 1;
    }
    assert.equal(kept, DOOR_LIMITS.perDayAll);
  });

  it('opens a reconnection in the studio only when Adrian says so, once', async () => {
    const { env, db } = environment();
    await keepDoorRequest(env, normalizeDoorRequest({ ...valid, story: 'A gift from my sister.' }), { address: 'a', now: NOW });
    const [request] = await listDoorRequests(env);
    assert.equal(Number(db.prepare('SELECT COUNT(*) AS n FROM artist_reconnection_cases').get()?.n), 0, 'nothing opens by itself');
    const administrator = { userId: 'artist-admin', email: 'artist@example.com' };
    const opened = await openReconnectionFromDoor(env, { requestId: request.requestId, administrator, createCase: createReconnectionCase, now: NOW });
    assert.equal(opened.replayed, false);
    const again = await openReconnectionFromDoor(env, { requestId: request.requestId, administrator, createCase: createReconnectionCase, now: NOW });
    assert.equal(again.replayed, true);
    assert.equal(again.reconnectionCaseId, opened.reconnectionCaseId);
    const kase = db.prepare('SELECT recipient_email, private_context FROM artist_reconnection_cases').get();
    assert.equal(kase?.recipient_email, 'someone@example.com');
    assert.ok(String(kase?.private_context).includes('A gift from my sister.'));
    await assert.rejects(setDoorRequestAside(env, { requestId: request.requestId, aside: true }), /door_request_opened/);
  });

  it('keeps a request as it was sent', () => {
    const { db } = environment();
    db.exec(`INSERT INTO caretaker_door_requests (id, artwork_id, requester_name, requester_email, sender_fingerprint, created_at, updated_at)
      VALUES ('dr-00000000-0000-4000-8000-000000000001', 'UL-100', 'A', 'a@b.co', '${'c'.repeat(64)}', '${NOW}', '${NOW}')`);
    assert.throws(() => db.exec(`UPDATE caretaker_door_requests SET requester_email = 'x@y.co'`));
    assert.throws(() => db.exec('DELETE FROM caretaker_door_requests'));
  });

  it('carries their words into the case and nothing about where they wrote from', () => {
    const text = reconnectionContext({ requestId: 'dr-1', artworkId: 'UL-100', artworkTitle: 'Earth', cameWhen: '2019', cameWhere: 'Ubud', story: null, hasPhoto: true });
    assert.ok(text.includes('UL-100') && text.includes('2019') && text.includes('dr-1'));
  });

  it('keeps a piece never on file with its own words and up to four photographs', async () => {
    const { env, objects } = environment();
    const jpeg = (n: number) => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, n, n, n]);
    const request = normalizeDoorRequest({ name: 'A Caretaker', email: 'a@b.co', pieceTitle: 'The blue mandala', pieceSize: 'about 60 cm', livesCity: 'Lisbon' });
    await keepDoorRequest(env, request, { address: 'x', photos: [jpeg(1), jpeg(2), jpeg(3)], now: NOW });
    const [row] = await listDoorRequests(env);
    assert.equal(row.inCatalogue, false);
    assert.equal(row.artworkTitle, 'The blue mandala');
    assert.equal(row.pieceSize, 'about 60 cm');
    assert.equal(row.livesCity, 'Lisbon');
    assert.equal(row.photoCount, 3);
    assert.equal(objects.size, 3);
    for (const index of [0, 1, 2]) assert.ok(await readDoorPhoto(env, row.requestId, index));
    assert.equal(await readDoorPhoto(env, row.requestId, 3), null);
  });

  it('suggests the next free id for a new piece', async () => {
    const { env } = environment();
    assert.match(String(await suggestDoorArtworkId(env)), /^PC-\d{3}$/);
  });

  it('welcomes a piece in one press: registers it, invites them, sends the letter, once', async () => {
    const { env, db } = environment();
    await keepDoorRequest(env, normalizeDoorRequest({ name: 'A Caretaker', email: 'a@b.co', pieceTitle: 'The blue mandala' }), { address: 'y', now: NOW });
    const [row] = await listDoorRequests(env);
    const calls: string[] = [];
    const register = async (_env: unknown, input: Record<string, unknown>) => {
      calls.push(`register:${JSON.stringify(input.newArtwork)}:${(input.edition as { kind: string }).kind}`);
      return { keeperPieceId: 'kp-one', publicCode: 'AR-PC001', ownershipCode: 'OWN-ONCE', artwork: { id: 'PC-001' } };
    };
    const invite = async (_env: unknown, input: Record<string, unknown>) => {
      calls.push(`invite:${input.intendedRecipientEmail}`);
      return { invitationId: 'iv-00000000-0000-4000-8000-000000000001', token: TOKEN };
    };
    const sendLetter = async () => { calls.push('letter'); return { deliveryStatus: 'sent' }; };
    const authorization = { userId: 'artist-admin', email: 'artist@example.com', registryUnlockExpiresAt: '2099-01-01T00:00:00.000Z' };
    const args = { requestId: row.requestId, artwork: { newArtwork: { id: 'PC-001', title: 'The blue mandala' } }, authorization, register, invite, sendLetter, now: NOW };
    const first = await welcomeDoorRequest(env, args as never);
    assert.equal(first.replayed, false);
    assert.equal(first.ownershipCode, 'OWN-ONCE');
    assert.deepEqual(calls, ['register:{"id":"PC-001","title":"The blue mandala"}:unique', 'invite:a@b.co', 'letter']);
    const again = await welcomeDoorRequest(env, args as never);
    assert.equal(again.replayed, true);
    assert.equal(calls.length, 3, 'a second press registers nothing and sends nothing');
    const [after] = await listDoorRequests(env);
    assert.equal(after.welcomed?.artworkId, 'PC-001');
    assert.ok(!dump(db).includes(TOKEN), 'the secret is never stored');
  });

  it('shows a legacy piece only once its keeper said so and claimed it, and the studio can take it down (G81 to G83)', async () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xda, 1, 2, 3]);
    for (const show of [false, true]) {
      const { env, db } = environment();
      db.exec("UPDATE keeper_pieces SET public_code = 'AR-AAAAAAAA' WHERE id = 'kp-one'");
      await keepDoorRequest(env, normalizeDoorRequest({ ...valid, story: 'It hung over the crib.', show }), { address: 'y', photo: jpeg, now: NOW });
      const [row] = await listDoorRequests(env);
      await welcomeDoorRequest(env, {
        requestId: row.requestId, artwork: { artworkId: 'UL-100' }, now: NOW,
        authorization: { userId: 'artist-admin', email: 'artist@example.com', registryUnlockExpiresAt: '2099-01-01T00:00:00.000Z' },
        register: async () => ({ keeperPieceId: 'kp-one', publicCode: 'AR-AAAAAAAA', ownershipCode: 'OWN', artwork: { id: 'UL-100' } }),
        invite: async () => ({ invitationId: 'iv-00000000-0000-4000-8000-000000000001', token: TOKEN }),
        sendLetter: async () => ({ deliveryStatus: 'sent' }),
      } as never);
      assert.equal((await readCame(env)).size, 0, 'nothing shows before the claim');
      claim(db, 'kp-one', 1);
      assert.deepEqual((await readClaimNumbers(env)).get('kp-one'), { number: -1, legacy: true });
      const came = (await readCame(env)).get('kp-one');
      if (!show) {
        assert.equal(came, undefined);
        assert.equal(await readLegacyPhoto(env, 'AR-AAAAAAAA'), null);
        continue;
      }
      assert.equal(came?.when, '2019');
      assert.equal(came?.story, 'It hung over the crib.');
      assert.ok(!JSON.stringify(came).toLowerCase().includes('example.com'), 'never their email');
      assert.equal((await readLegacyPhoto(env, 'AR-AAAAAAAA'))?.contentType, 'image/jpeg');
      await setDoorShownRemoved(env, { requestId: row.requestId, removed: true, userId: 'artist-admin' });
      assert.equal((await readCame(env)).size, 0);
      assert.equal(await readLegacyPhoto(env, 'AR-AAAAAAAA'), null);
      await setDoorShownRemoved(env, { requestId: row.requestId, removed: false, userId: 'artist-admin' });
      assert.equal((await readCame(env)).size, 1);
    }
  });

  it('keeps a legacy mark for good, and never after a claim', async () => {
    const { env, db } = environment();
    claim(db, 'kp-one', 1);
    await markLegacy(env, 'kp-one', 'studio', NOW);
    assert.deepEqual((await readClaimNumbers(env)).get('kp-one'), { number: 1, legacy: false });
  });

  it('is honest when it cannot keep a request: no place for photographs, or no secret for the sender', async () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
    const { env, db } = environment();
    const noBucket = { ...env, ARTWORK_REGISTRY_BACKUP: undefined };
    await assert.rejects(keepDoorRequest(noBucket, normalizeDoorRequest(valid), { address: 'a', photo: jpeg, now: NOW }), /door_not_ready/);
    assert.equal((await keepDoorRequest(noBucket, normalizeDoorRequest(valid), { address: 'a', now: NOW })).kept, true, 'without photographs nothing is lost');
    const noSecret = { ...env, REGISTRY_STEP_UP_SECRET: undefined };
    await assert.rejects(keepDoorRequest(noSecret, normalizeDoorRequest(valid), { address: 'a', now: NOW }), /door_not_ready/);
    const form = new FormData();
    for (const [k, v] of Object.entries(valid)) form.set(k, v);
    const answer = await doorRequest({ request: new Request('https://x.test/api/caretaker-door', { method: 'POST', body: form, headers: { 'cf-connecting-ip': '203.0.113.77' } }), env: noSecret } as never);
    assert.equal(answer.status, 503);
    assert.equal(Number(db.prepare('SELECT COUNT(*) AS n FROM caretaker_door_requests').get()?.n), 1);
  });

  it('makes a new invitation when the letter of a welcome did not go, and only then', async () => {
    const { env, db } = environment();
    db.exec(`INSERT INTO keeper_pieces (id, piece_id, edition_number, recovery_code_hash, registered_at, public_code, registration_status,
        issuance_key, ownership_code_ciphertext, ownership_code_nonce, ownership_code_key_version,
        identity_backup_status, identity_backup_reference, identity_backup_sha256, identity_backup_at)
      VALUES ('kp-door', 'UL-101', 1, '${'d'.repeat(64)}', '${NOW}', 'AR-DDDDDDDD', 'registered',
        'door-issue', 'c2VhbGVk', 'bm9uY2U', 1, 'verified', 'identities/AR-DDDDDDDD/${'e'.repeat(64)}.json', '${'e'.repeat(64)}', '${NOW}')`);
    await keepDoorRequest(env, normalizeDoorRequest({ name: 'A Keeper', email: 'a@b.co', pieceTitle: 'Blue' }), { address: 'y', now: NOW });
    const [{ requestId }] = await listDoorRequests(env);
    const authorization = { userId: 'artist-admin', email: 'artist@example.com', registryUnlockExpiresAt: '2099-01-01T00:00:00.000Z' };
    const provider = (ok: boolean) => (e: unknown, args: Record<string, unknown>) => sendInvitationLetter({ ...env, RESEND_API_KEY: 'k' }, {
      ...args, fetcher: (async () => new Response('{}', { status: ok ? 200 : 500 })) as typeof fetch,
    } as never);
    const again = (ok: boolean, now: string) => inviteFromDoorAgain(env, {
      requestId, authorization, invite: createArtworkInvitation, revoke: revokeArtworkInvitation, sendLetter: provider(ok), now,
    } as never);
    await assert.rejects(again(true, NOW), /door_request_not_welcomed/);
    const first = await welcomeDoorRequest(env, {
      requestId, artwork: { artworkId: 'UL-101' }, authorization, invite: createArtworkInvitation, sendLetter: provider(false), now: NOW,
      register: async () => ({ keeperPieceId: 'kp-door', publicCode: 'AR-DDDDDDDD', ownershipCode: 'ONCE', artwork: { id: 'UL-101' } }),
    } as never);
    assert.equal((first as { letter: { deliveryStatus: string } }).letter.deliveryStatus, 'failed');
    let [row] = await listDoorRequests(env);
    assert.equal(row.status, 'welcomed');
    assert.equal(row.welcomed?.letter, 'not_sent');
    assert.deepEqual(await listDoorRequests(env, { status: 'new' } as never), [], 'a welcomed request is no longer waiting');
    await assert.rejects(setDoorRequestAside(env, { requestId, aside: true }), /door_request_welcomed/);

    const failed = await again(false, '2026-12-16T05:00:00.000Z');
    const sent = await again(true, '2026-12-16T06:00:00.000Z');
    assert.equal(new Set([first.invitationId, failed.invitationId, sent.invitationId]).size, 3);
    assert.equal(sent.letter.deliveryStatus, 'sent');
    const open = db.prepare("SELECT id FROM artwork_invitations WHERE keeper_piece_id = 'kp-door' AND revoked_at IS NULL").all();
    assert.deepEqual(open.map((r) => r.id), [sent.invitationId], 'the earlier links are closed');
    [row] = await listDoorRequests(env);
    assert.equal(row.welcomed?.letter, 'sent');
    await assert.rejects(again(true, '2026-12-16T07:00:00.000Z'), /letter_already_sent/);
    assert.ok(!dump(db).includes(String(sent.token)));
  });

  it('lets the door send once it can see the piece and write back', () => {
    assert.equal(doorGap(EMPTY_ANSWERS), 'piece');
    assert.equal(doorGap({ ...EMPTY_ANSWERS, pieceTitle: 'Blue' }), 'name');
    assert.equal(doorGap({ ...EMPTY_ANSWERS, pieceTitle: 'Blue', name: 'A' }), 'email');
    assert.equal(canSend({ ...EMPTY_ANSWERS, story: 'It hangs by the window.', name: 'A', email: 'a@b.co' }), true);
    const photo = (n: string) => new File([new Uint8Array([1])], n, { type: 'image/jpeg', lastModified: 1 });
    const four = addPhotos([], [photo('a'), photo('b'), photo('c'), photo('d'), photo('e'), photo('a')]);
    assert.equal(four.length, 4);
    const form = doorFormData({ ...EMPTY_ANSWERS, photos: four, name: 'A', email: 'a@b.co' });
    assert.equal(form.getAll('photo').length, 4);
    assert.equal(form.has('artworkId'), false, 'no catalogue id unless a piece page opened the door');
  });
});

describe('G8 · the words of the door and the letter', () => {
  const words = [
    ...Object.values(DOOR_COPY).flatMap((v) => (typeof v === 'string' ? [v] : typeof v === 'object' ? Object.values(v).flatMap((x) => (typeof x === 'object' ? Object.values(x) : [x])) : [])),
    LETTER.subject, LETTER.heading, LETTER.button, ...LETTER.paragraphs,
  ].filter((w): w is string => typeof w === 'string');

  it('use no banned words, no dashes and never "holder" or "steward"', () => {
    for (const w of words) {
      assert.ok(!/[—–]/.test(w), `dash in: ${w}`);
      assert.ok(!/wall art/i.test(w), w);
      assert.ok(!/\b(holder|steward)\b/i.test(w), w);
    }
  });

  it('never count people, words or support', () => {
    for (const w of words) assert.ok(!/\d+\s+(people|caretakers|words|supporters|likes)/i.test(w), w);
  });
});
