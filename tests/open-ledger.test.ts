import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addLine, firstChanged, ledgerData, ledgerHtml, openEntries, openLedger, PASSED } from '../utils/openLedger.ts';
import { computeLedgerLines } from '../utils/registryLedger.ts';

const plate = (id: string, publicCode: string, plateStatus = 'active') => ({
  kind: 'plate', id, publicCode, pieceId: 'UL-001', editionNumber: 0, plateStatus, recoveryCodeHash: `secret-hash-${id}`,
  frontSha256: null, undersideSha256: null, envelope: { ciphertext: `sealed-${id}`, nonce: `nonce-${id}`, keyVersion: '1' },
  backupStatus: 'ok', backupReference: `backup-${id}`, plateGeneratedAt: '2026-01-01T00:00:00.000Z', plateActivatedAt: null,
  registeredAt: '2026-01-02T00:00:00.000Z', lineageHeadHash: null, lineageEventCount: 1,
});
const event = (id: string, sequence: number, eventType: string, eventAt: string, publicPayload = {}) => ({
  kind: 'event', keeperPieceId: id, sequence, eventType, eventAt, previousHash: null, eventHash: `h${sequence}`, publicPayload,
});
const code = (value: string, destination: string) => ({ kind: 'engraved-code', code: value, destination, createdAt: '2026-03-01T00:00:00.000Z', updatedAt: '2026-03-01T00:00:00.000Z' });

const registry = () => computeLedgerLines([
  plate('kp-1', 'AR-ABCDEFGH'), plate('kp-2', 'AR-DRAWNXYZ', 'generated'),
  event('kp-1', 1, 'first_bound', '2026-02-01T10:00:00.000Z'),
  event('kp-1', 2, 'transferred', '2026-04-01T10:00:00.000Z', { fromRef: 'tp-from', toRef: 'tp-to', transferKind: 'sale' }),
  event('kp-1', 3, 'fulfillment_ship', '2026-04-02T10:00:00.000Z'), event('kp-2', 1, 'issued', '2026-01-01T00:00:00.000Z'),
  code('ABCD', '/wall/AR-ABCDEFGH?here'), code('EFGH', '/creations'),
] as never);
const made = async () => openLedger(openEntries(await registry(), () => 'First <Light>'));

describe('the open ledger', () => {
  it('tells the life of each piece, and carries nothing sealed or private', async () => {
    const lines = await made();
    const page = ledgerHtml(lines) + ledgerData(lines);
    for (const shown of ['First &lt;Light&gt;', 'AR-ABCDEFGH', 'ABCD', 'EFGH', '2026-04-01', PASSED]) assert.ok(page.includes(shown), shown);
    for (const hidden of ['secret-hash', 'sealed-', 'nonce-', 'backup-', 'kp-1', 'tp-', 'sale', 'fulfillment', 'AR-DRAWNXYZ', '<Light>']) {
      assert.ok(!page.includes(hidden), hidden);
    }
  });

  it('puts an engraved code with the piece it belongs to', async () => {
    const lines = await made();
    assert.equal(lines.find((l) => l.entry.engraved === 'ABCD')?.entry.piece, 'AR-ABCDEFGH');
    assert.equal(lines.find((l) => l.entry.engraved === 'EFGH')?.entry.piece, 'EFGH');
  });

  it('takes a new line, and shows a line that was changed or taken out', async () => {
    const lines = await addLine(await made(), { on: '2091-05-04', piece: 'AR-ABCDEFGH', what: PASSED, name: 'Someone' });
    assert.equal(await firstChanged(lines), null);
    const changed = structuredClone(lines);
    changed[1].entry.on = '1999-01-01';
    assert.equal(await firstChanged(changed), 2);
    assert.equal(await firstChanged(lines.filter((l) => l.n !== 3)), 3);
  });
});
