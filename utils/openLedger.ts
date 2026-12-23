/**
 * The open ledger: one page that is the whole record, for anyone to read, add
 * to and pass on (canon/rulings.md H18, canon/system/permanence.md).
 *
 * Adrian, 23 December 2026: "This is an art project. That allows a ledger to live."
 *
 * It is made from the registry ledger by naming what goes in, so anything new
 * stays out until someone adds it here. What a visitor can already read goes
 * in: the pieces, the codes, and that a piece passed on, with the date. No
 * keeper's name or address, nothing a keeper wrote, no price, and no Ownership
 * Code, not even the sealed ones the registry ledger carries.
 *
 * Each line holds the mark of the line before it, so a line changed or taken
 * out in one copy shows. It proves order, not truth: a line is worth what the
 * piece and the people beside it say.
 */
import type { LedgerLine } from './registryLedger';

export interface OpenEntry {
  /** YYYY-MM-DD, or '' when nobody wrote it down. */
  on: string;
  /** The code on the piece. */
  piece: string;
  what: string;
  title?: string;
  number?: string;
  /** Four characters engraved in the wood, and the page they open. */
  engraved?: string;
  leadsTo?: string;
  /** Only on lines added by hand. */
  words?: string;
  name?: string;
}
export interface OpenLine { n: number; before: string; mark: string; entry: OpenEntry }

/** What happened, in words. An event that is not here is left out: it is workshop bookkeeping. */
const HAPPENED: Record<string, string> = {
  issued: 'Written into the ledger',
  first_bound: 'Found its first keeper',
  transferred: 'Passed to a new keeper',
  superseded: 'Given a new plate',
  created: 'Made',
  placed: 'Found its place',
  moved: 'Moved to a new place',
  retired: 'Retired',
};
export const PASSED = HAPPENED.transferred;

const day = (value: string | null) => (/^\d{4}-\d{2}-\d{2}/.exec(value ?? '')?.[0] ?? '');

/** The registry ledger's lines, as the open ledger tells them, oldest first. */
export function openEntries(lines: readonly LedgerLine[], titles: (pieceId: string, code: string) => string | undefined): OpenEntry[] {
  const codes = new Map<string, string>();
  const chains = new Map<string, string>();
  const said: OpenEntry[] = [];
  const records = lines.map((line) => line.record);
  for (const r of records) {
    // The same pieces a visitor can look up: a plate that was only drawn, or voided, is not a piece yet.
    if (r.kind === 'plate' && r.publicCode && ['active', 'superseded'].includes(r.plateStatus)) {
      codes.set(r.id, r.publicCode);
      said.push({ on: day(r.registeredAt ?? r.plateGeneratedAt), piece: r.publicCode, what: 'A piece', title: titles(r.pieceId, r.publicCode) ?? r.pieceId, number: r.pieceId });
    }
    if (r.kind === 'source-chain') chains.set(r.sourceChainId, r.keeperPieceId);
  }
  for (const r of records) {
    if (r.kind === 'event' || r.kind === 'source-event') {
      const piece = codes.get(r.kind === 'event' ? r.keeperPieceId : chains.get(r.sourceChainId) ?? '');
      if (piece && Object.hasOwn(HAPPENED, r.eventType)) said.push({ on: day(r.eventAt), piece, what: HAPPENED[r.eventType] });
    }
    if (r.kind === 'engraved-code') {
      // With its piece when the address names one, so that four characters in the wood are enough to find it.
      const known = /AR-[A-Z2-9]{8}/.exec(r.destination)?.[0] ?? '';
      const piece = [...codes.values()].includes(known) ? known : r.code;
      said.push({ on: day(r.createdAt), piece, what: 'Engraved in wood', engraved: r.code, leadsTo: r.destination });
    }
  }
  // Sorting is stable, so what happened to one piece on one day keeps its order.
  return said.sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : 0));
}

const KEYS = ['on', 'piece', 'what', 'title', 'number', 'engraved', 'leadsTo', 'words', 'name'] as const;

/** The mark: SHA-256 of the line as text, so it can be made again with any tool. */
async function markOf(n: number, before: string, entry: OpenEntry): Promise<string> {
  const text = [n, before, ...KEYS.map((key) => entry[key] ?? '')].map((part) => JSON.stringify(part)).join('\n');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function addLine(lines: readonly OpenLine[], entry: OpenEntry): Promise<OpenLine[]> {
  const n = lines.length + 1;
  const before = lines.at(-1)?.mark ?? '';
  return [...lines, { n, before, mark: await markOf(n, before, entry), entry }];
}

export async function openLedger(entries: readonly OpenEntry[]): Promise<OpenLine[]> {
  let lines: OpenLine[] = [];
  for (const entry of entries) lines = await addLine(lines, entry);
  return lines;
}

/** The number of the first line that is not as it was written, or null when all are. */
export async function firstChanged(lines: readonly OpenLine[]): Promise<number | null> {
  let before = '';
  for (const [i, line] of lines.entries()) {
    if (line.n !== i + 1 || line.before !== before || line.mark !== await markOf(line.n, before, line.entry)) return i + 1;
    before = line.mark;
  }
  return null;
}

const esc = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The record as it reads: each piece with its life under it. The same words with and without scripts. */
export function ledgerHtml(lines: readonly OpenLine[]): string {
  const pieces = new Map<string, OpenEntry[]>();
  for (const { entry } of lines) pieces.set(entry.piece, [...(pieces.get(entry.piece) ?? []), entry]);
  const one = ([code, life]: [string, OpenEntry[]]) => {
    const piece = life.find((e) => e.title);
    const heading = piece?.title ?? (life.some((e) => e.engraved) ? 'An engraved code' : 'A piece');
    return `<section data-piece="${esc(code)}"><h2>${esc(heading)}</h2><p class="quiet">${[piece?.number, code, ...life.map((e) => (e.engraved === code ? '' : e.engraved))].filter(Boolean).map((t) => esc(t!)).join(' · ')}</p><ul>${
      life.filter((e) => e !== piece).map((e) => `<li>${[e.on, e.what].filter(Boolean).map(esc).join(' · ')}${e.name ? `, ${esc(e.name)}` : ''}${
        e.engraved ? `, ${esc(e.engraved)}, which opens ${esc(e.leadsTo ?? '')}` : ''}${e.words ? `<br>${esc(e.words)}` : ''}</li>`).join('')}</ul></section>`;
  };
  const isPiece = ([code, life]: [string, OpenEntry[]]) => !life.some((e) => e.engraved === code);
  const all = [...pieces];
  return [...all.filter(isPiece), ...all.filter((p) => !isPiece(p))].map(one).join('\n');
}

/** Lines as they sit inside the page. No tag can begin in there. */
export const ledgerData = (lines: readonly OpenLine[]) => JSON.stringify(lines, null, 1).replace(/</g, '\\u003c');
