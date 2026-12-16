import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, it } from 'node:test';

import { registerArtwork } from '../functions/api/_lib/artworkRegistration.js';
import { inviteArtworkContributor } from '../functions/api/_lib/artworkContributors.js';
import { setCertificateOverride } from '../functions/api/_lib/certificateContent.js';
import { recordPlateBackupResult } from '../functions/api/_lib/plateBackup.js';
import { prepareOptionalPlate } from '../functions/api/_lib/registryPlateIssuance.js';

/**
 * Every test here runs against a database whose meta.changes counts the rows a
 * statement's triggers write as well as the statement's own rows, which is what
 * the local workerd D1 reports (docs/rehearsal-2026-12-15.md, defect F3;
 * measured again for each site below on the real local D1). A check written as
 * `meta.changes === 1` on a statement that fires a writing trigger reads the
 * inflated count as a refusal AFTER the batch has committed.
 */
const migrations = [
  '001_init.sql', '002_invoices.sql',
  '003_atlas_legacy.sql', '003_viewings.sql',
  '004_invoice_payment_choice.sql', '004_piece_content.sql',
  '005_atlas_legacy.sql', '005_invoice_amount_paid.sql',
  '006_better_auth.sql', '007_pricing.sql',
  '008_living_legacy.sql', '009_keeper_register.sql',
  '010_artwork_plate_identity.sql', '011_piece_fulfillments.sql',
  '012_piece_fulfillment_guards.sql', '013_artwork_lineage.sql',
  '014_artwork_lineage_anchor.sql', '015_registry_artworks.sql',
  '016_keeper_piece_edition_kind_guard.sql',
  '017_creator_registry_maintenance.sql', '018_registry_plate_lifecycle.sql',
  '019_registry_creator_history.sql', '020_registry_recovery_qualification.sql',
  '021_registry_plate_backup_digest.sql',
  '022_registry_fulfillment_detachment.sql', '023_collector_registry_merge.sql',
  '024_ownership_foundation.sql', '025_artwork_registration.sql',
  '026_artwork_invitations.sql', '027_certificate_templates.sql',
  '028_collector_privacy.sql', '029_collector_dreams.sql',
  '030_collector_field.sql', '031_collector_letters.sql',
  '032_artist_verified_sales.sql', '033_artwork_contributors.sql',
  '034_artwork_contributor_invite_rate_limit.sql',
  '035_city_floor_removal.sql',
].map((name) => readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8')).join('\n');

function triggerCountingEnvironment() {
  const database = new DatabaseSync(':memory:');
  database.exec(`PRAGMA foreign_keys = ON; ${migrations}`);
  database.exec(`
    INSERT INTO registry_artworks (id, title, series, edition_size, created_at)
    VALUES ('SIG-100', 'Amphibian Dream', 'Signature', NULL, '2026-08-09T00:00:00.000Z');
  `);
  const totalChanges = () => Number(database.prepare('SELECT total_changes() AS n').get()?.n);
  const runCounted = (sql: string, values: SQLInputValue[]) => {
    const before = totalChanges();
    database.prepare(sql).run(...values);
    return { success: true, meta: { changes: totalChanges() - before } };
  };
  const DB = {
    prepare(sql: string) {
      let values: SQLInputValue[] = [];
      const statement = {
        bind(...bound: SQLInputValue[]) { values = bound; return statement; },
        first() { return database.prepare(sql).get(...values) ?? null; },
        all() { return { results: database.prepare(sql).all(...values) }; },
        run() { return runCounted(sql, values); },
        get sql() { return sql; },
        get values() { return values; },
      };
      return statement;
    },
    async batch(statements: Array<{ sql: string; values: SQLInputValue[] }>) {
      database.exec('BEGIN IMMEDIATE;');
      try {
        const results = statements.map((statement) => runCounted(statement.sql, statement.values));
        database.exec('COMMIT;');
        return results;
      } catch (error) {
        database.exec('ROLLBACK;');
        throw error;
      }
    },
  };
  const objects = new Map<string, Uint8Array>();
  return {
    database,
    env: {
      DB,
      ARTWORK_REGISTRY_BACKUP: {
        async put(key: string, value: Uint8Array) { objects.set(key, new Uint8Array(value)); },
        async get(key: string) {
          const bytes = objects.get(key);
          return bytes ? { async arrayBuffer() { return bytes.slice().buffer; } } : null;
        },
      },
      OWNERSHIP_CODE_ACTIVE_KEY_VERSION: '1',
      OWNERSHIP_CODE_KEY_V1: Buffer.alloc(32, 7).toString('base64'),
      CONTRIBUTOR_INVITE_NOW: () => new Date().toISOString(),
      CONTRIBUTOR_INVITATION_ACTIVE_KEY_VERSION: '1',
      CONTRIBUTOR_INVITATION_KEY_V1: Buffer.alloc(32, 41).toString('base64'),
    },
  };
}

const administrator = {
  userId: 'admin-one',
  email: 'artist@example.com',
  registryUnlockExpiresAt: Math.floor(Date.now() / 1000) + 600,
};

async function registeredPiece(fixture: ReturnType<typeof triggerCountingEnvironment>) {
  return registerArtwork(fixture.env, {
    artworkId: 'SIG-100',
    edition: { kind: 'unique' },
    authorization: administrator,
    idempotencyKey: 'register-SIG-100',
    registeredAt: '2026-08-09T01:00:00.000Z',
  });
}

describe('changes counts that include trigger writes', () => {
  it('the stand-in database really reports the inflated count the sites below must survive', async () => {
    const fixture = triggerCountingEnvironment();
    try {
      const registration = await registeredPiece(fixture);
      const result = fixture.env.DB.prepare(
        "UPDATE keeper_pieces SET backup_status = 'failed' WHERE id = ?1",
      ).bind(registration.keeperPieceId).run();
      assert.equal(result.meta.changes, 2);
    } finally {
      fixture.database.close();
    }
  });

  it('prepareOptionalPlate reports a fresh preparation as fresh, not as a replay (registryPlateIssuance.js)', async () => {
    const fixture = triggerCountingEnvironment();
    try {
      const registration = await registeredPiece(fixture);
      const prepared: Record<string, unknown> = await prepareOptionalPlate(fixture.env, {
        keeperPieceId: registration.keeperPieceId,
        idempotencyKey: 'prepare-plate-1',
        authorization: administrator,
        preparedAt: '2026-08-09T02:00:00.000Z',
      });
      assert.equal(prepared.ok, true);
      assert.equal(prepared.replayed, false);
      assert.equal(typeof prepared.ownershipCode, 'string');
      const again: Record<string, unknown> = await prepareOptionalPlate(fixture.env, {
        keeperPieceId: registration.keeperPieceId,
        idempotencyKey: 'prepare-plate-1',
        authorization: administrator,
        preparedAt: '2026-08-09T02:00:00.000Z',
      });
      assert.equal(again.ok, true);
      assert.equal(again.replayed, true);
    } finally {
      fixture.database.close();
    }
  });

  it('recordPlateBackupResult saves the result instead of throwing after the write (plateBackup.js)', async () => {
    const fixture = triggerCountingEnvironment();
    try {
      const registration = await registeredPiece(fixture);
      await prepareOptionalPlate(fixture.env, {
        keeperPieceId: registration.keeperPieceId,
        idempotencyKey: 'prepare-plate-2',
        authorization: administrator,
        preparedAt: '2026-08-09T02:00:00.000Z',
      });
      const row = fixture.database.prepare(
        'SELECT * FROM keeper_pieces WHERE id = ?1',
      ).get(registration.keeperPieceId) as Record<string, unknown>;
      const at = await recordPlateBackupResult(
        fixture.env.DB, row, { status: 'failed', reference: null, sha256: null },
      );
      assert.equal(at, null);
      const saved = fixture.database.prepare(
        'SELECT backup_status FROM keeper_pieces WHERE id = ?1',
      ).get(registration.keeperPieceId);
      assert.equal(saved?.backup_status, 'failed');
    } finally {
      fixture.database.close();
    }
  });

  it('recordPlateBackupResult still refuses a stale row (plateBackup.js)', async () => {
    const fixture = triggerCountingEnvironment();
    try {
      const registration = await registeredPiece(fixture);
      await prepareOptionalPlate(fixture.env, {
        keeperPieceId: registration.keeperPieceId,
        idempotencyKey: 'prepare-plate-3',
        authorization: administrator,
        preparedAt: '2026-08-09T02:00:00.000Z',
      });
      const row = fixture.database.prepare(
        'SELECT * FROM keeper_pieces WHERE id = ?1',
      ).get(registration.keeperPieceId) as Record<string, unknown>;
      await assert.rejects(
        recordPlateBackupResult(
          fixture.env.DB,
          { ...row, record_version: Number(row.record_version) + 5 },
          { status: 'failed', reference: null, sha256: null },
        ),
        /stale backup attempt/,
      );
      assert.equal(fixture.database.prepare(
        'SELECT backup_status FROM keeper_pieces WHERE id = ?1',
      ).get(registration.keeperPieceId)?.backup_status, 'verified');
    } finally {
      fixture.database.close();
    }
  });

  it('setCertificateOverride accepts a versioned update whose history trigger adds a row (certificateContent.js)', async () => {
    const fixture = triggerCountingEnvironment();
    try {
      const first = await setCertificateOverride(fixture.env, {
        artworkId: 'SIG-100', field: 'origin',
        override: { mode: 'override', value: 'Bali' },
        expectedVersion: 0, administrator, updatedAt: '2026-08-09T03:00:00.000Z',
      });
      assert.equal(first.version, 1);
      const second = await setCertificateOverride(fixture.env, {
        artworkId: 'SIG-100', field: 'origin',
        override: { mode: 'override', value: 'Santa Cruz' },
        expectedVersion: 1, administrator, updatedAt: '2026-08-09T03:01:00.000Z',
      });
      assert.equal(second.version, 2);
    } finally {
      fixture.database.close();
    }
  });

  it('setCertificateOverride still refuses a stale version (certificateContent.js)', async () => {
    const fixture = triggerCountingEnvironment();
    try {
      await setCertificateOverride(fixture.env, {
        artworkId: 'SIG-100', field: 'origin',
        override: { mode: 'override', value: 'Bali' },
        expectedVersion: 0, administrator, updatedAt: '2026-08-09T03:00:00.000Z',
      });
      await assert.rejects(
        setCertificateOverride(fixture.env, {
          artworkId: 'SIG-100', field: 'origin',
          override: { mode: 'override', value: 'Elsewhere' },
          expectedVersion: 0, administrator, updatedAt: '2026-08-09T03:01:00.000Z',
        }),
        (error: { code?: string }) => error.code === 'version_conflict',
      );
    } finally {
      fixture.database.close();
    }
  });

  it('inviteArtworkContributor returns the new invitation and its token, not a replay (artworkContributors.js)', async () => {
    const fixture = triggerCountingEnvironment();
    try {
      fixture.database.exec(`
        INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt)
        VALUES ('keeper-one', 'Keeper One', 'keeper@example.com', 1, 1, 1),
               ('contributor-one', 'Contributor One', 'contributor@example.com', 1, 1, 1);
        INSERT INTO keeper_pieces
          (id, piece_id, edition_number, keeper_user_id, recovery_code_hash,
           claimed_at, registered_at)
        VALUES ('kp-one', 'UL-100', 0, 'keeper-one', '${'a'.repeat(64)}',
                '2026-08-01T00:00:00.000Z', '2026-08-01T00:00:00.000Z');
      `);
      const invited = await inviteArtworkContributor(fixture.env, {
        keeperPieceId: 'kp-one',
        keeperUserId: 'keeper-one',
        intendedRecipientEmail: 'Contributor@Example.com',
        expiresAt: '2026-08-17T10:00:00.000Z',
        idempotencyKey: 'invite-one',
        invitedAt: '2026-08-10T10:00:00.000Z',
      });
      assert.equal(invited.status, 'created');
      assert.match(invited.token, /^[A-Za-z0-9_-]{43}$/);
      const replay = await inviteArtworkContributor(fixture.env, {
        keeperPieceId: 'kp-one',
        keeperUserId: 'keeper-one',
        intendedRecipientEmail: 'Contributor@Example.com',
        expiresAt: '2026-08-17T10:00:00.000Z',
        idempotencyKey: 'invite-one',
        invitedAt: '2026-08-10T10:00:00.000Z',
      });
      assert.equal(replay.status, 'replay');
      assert.equal(replay.invitationId, invited.invitationId);
    } finally {
      fixture.database.close();
    }
  });
});
