import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  addLines, firstChanged, fromLedger, ledgerData, ledgerHtml, missingLines, openEntries, PASSED, readLedger, WRITTEN,
} from '../utils/openLedger.ts';
import { siteFromLedger } from '../scripts/copies/plain-folder.mjs';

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

const records = () => [
  plate('kp-1', 'AR-ABCDEFGH'), plate('kp-2', 'AR-DRAWNXYZ', 'generated'),
  event('kp-1', 1, 'first_bound', '2026-02-01T10:00:00.000Z'),
  event('kp-1', 2, 'transferred', '2026-04-01T10:00:00.000Z', { fromRef: 'tp-from', toRef: 'tp-to', transferKind: 'sale' }),
  event('kp-1', 3, 'fulfillment_ship', '2026-04-02T10:00:00.000Z'), event('kp-2', 1, 'issued', '2026-01-01T00:00:00.000Z'),
  code('ABCD', '/wall/AR-ABCDEFGH?here'), code('EFGH', '/creations'),
];
const entries = (more: object[] = [], title = 'First <Light> | one\nmore') => openEntries([...records(), ...more] as never, () => title, new Set());
const made = () => addLines('', entries());

describe('the open ledger', () => {
  it('is plain lines that tell the life of each piece, and carries nothing sealed or private', async () => {
    const text = await made();
    assert.match(text, /^2026-04-01 \| AR-ABCDEFGH \| Passed to a new keeper \| [0-9a-f]{16}$/m);
    assert.match(text, /^2026-01-02 \| AR-ABCDEFGH \| Written into the ledger \| First <Light> \/ one more, UL-001 \| [0-9a-f]{16}$/m);
    assert.doesNotMatch(text, /[—–]/);
    const page = ledgerHtml(text) + ledgerData(text);
    for (const shown of ['First &lt;Light&gt;', 'AR-ABCDEFGH', 'ABCD', 'EFGH', '2026-04-01', PASSED]) assert.ok(page.includes(shown), shown);
    for (const hidden of ['secret-hash', 'sealed-', 'nonce-', 'backup-', 'kp-1', 'tp-', 'sale', 'fulfillment', 'AR-DRAWNXYZ']) {
      assert.ok(!(text + page).includes(hidden), hidden);
    }
    assert.ok(!page.includes('<Light>'));
  });

  it('takes a new line, and shows a line that was changed or taken out', async () => {
    const text = await addLines(await made(), [{ on: '2091-05-04', piece: 'AR-ABCDEFGH', what: PASSED, details: 'To my granddaughter' }]);
    assert.equal(await firstChanged(text), null);
    const lines = readLedger(text);
    assert.equal(await firstChanged(text.replace('2026-02-01', '1999-01-01')), lines.findIndex((l) => l.on === '2026-02-01') + 1);
    assert.equal(await firstChanged(text.replace(`${lines[1].text}\n`, '')), 2);
    // Another computer's line endings are not a change.
    assert.equal(await firstChanged(text.replaceAll('\n', '\r\n')), null);
  });

  it('accepts a line typed by hand, and the next mark protects it', async () => {
    const byHand = `${await made()}2150-01-01 | AR-ABCDEFGH | Found again | in an attic\n`;
    const text = await addLines(byHand, [{ on: '2150-01-02', piece: 'AR-ABCDEFGH', what: PASSED }]);
    assert.equal(await firstChanged(text), null);
    assert.equal(readLedger(text).at(-2)?.details, 'in an attic');
    assert.equal(await firstChanged(text.replace('in an attic', 'in a palace')), readLedger(text).length);
  });

  it('knows exactly which lines are still missing', async () => {
    const text = await made();
    assert.deepEqual(missingLines(text, entries()), []);
    assert.deepEqual(missingLines(text, entries([], 'A better title')), [], 'a new title is not a new piece');
    // Twice on one day is two lines.
    const again = event('kp-1', 4, 'transferred', '2026-04-01T18:00:00.000Z');
    const more = missingLines(text, entries([again]));
    assert.deepEqual(more.map((e) => [e.on, e.what]), [['2026-04-01', PASSED]]);
    assert.deepEqual(missingLines(await addLines(text, more), entries([again])), []);
    // An engraved code that leads somewhere new gets a new line. The old one stays.
    const moved = openEntries([...records().filter((r) => (r as { code?: string }).code !== 'EFGH'), code('EFGH', '/works/UL-1')] as never, () => 'x', new Set());
    const [led] = missingLines(text, moved);
    assert.match(led.what, /leads somewhere new/);
    const after = await addLines(text, [led]);
    assert.deepEqual(missingLines(after, moved), []);
    assert.equal(fromLedger(after).engraved.get('EFGH')?.opens, '/works/UL-1');
  });

  it('holds a registered piece that has no plate yet, and a withdrawn one only if it was in there', async () => {
    const now = (status: string) => openEntries([plate('kp-9', 'AR-NNNNNNNN', status), event('kp-9', 1, 'first_bound', '2026-05-01T00:00:00.000Z'),
      ...(status === 'void' ? [event('kp-9', 2, 'voided', '2026-06-01T00:00:00.000Z')] : [])] as never, () => 'New', new Set(['kp-9']));
    assert.deepEqual(missingLines('', now('void')), []);
    const text = await addLines('', missingLines('', now('legacy')));
    assert.equal(readLedger(text).length, 2);
    assert.deepEqual(missingLines(text, now('void')).map((e) => e.what), ['Withdrawn from the record']);
  });

  it('never holds a piece registered only to try things out', () => {
    const tried = [{ ...plate('kp-7', 'AR-PRACTCEX'), pieceId: 'ZZ-901' }, event('kp-7', 1, 'first_bound', '2026-05-01T00:00:00.000Z'),
      code('PRAC', '/works/AR-PRACTCEX')];
    assert.deepEqual(openEntries(tried as never, () => 'Practice', new Set(['kp-7'])), []);
  });

  it('brings every piece and engraved code back from the file alone', async () => {
    const { pieces, engraved } = fromLedger(await made());
    assert.equal(pieces.get('AR-ABCDEFGH')?.pieceId, 'UL-001');
    assert.equal(pieces.get('AR-ABCDEFGH')?.lines[0].what, WRITTEN);
    assert.deepEqual(engraved.get('ABCD'), { piece: 'AR-ABCDEFGH', opens: '/wall/AR-ABCDEFGH?here' });
    const site = await siteFromLedger(`${await made()}2100-01-01 | ../../AR-x | Found again\n`);
    assert.match(site.get('Q/ABCD/index.html')!, /url=\/#AR-ABCDEFGH"/);
    assert.match(site.get('qr/AR-ABCDEFGH/index.html')!, /url=\/#AR-ABCDEFGH"/);
    assert.match(site.get('index.html')!, /id="AR-ABCDEFGH"/);
    assert.ok(![...site.keys()].some((path) => path.includes('..')));
    await assert.rejects(siteFromLedger('nothing'), /no lines/);
  });
});
