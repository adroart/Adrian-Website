/**
 * The ledger as a plain text file: one line for each thing that happened, that
 * anyone can read, print, add to and pass on (canon/rulings.md H18, H30;
 * todo/plans/plain-ledger.md).
 *
 * Adrian, 23 December 2026: "This is an art project. That allows a ledger to live."
 *
 *   2027-01-12 | AR-7NMDLV7H | Written into the ledger | First Light, UL-001 | 9a5f226fb80e6565
 *
 * It is made from the registry by naming what goes in, so anything new stays
 * out until someone adds it here. What a visitor can already read goes in: the
 * pieces, the codes, and that a piece passed on, with the day. No keeper's name
 * or address, nothing a keeper wrote, no price, and no Ownership Code, not even
 * the sealed ones the registry's own export carries.
 *
 * The mark at the end of a line is made from the whole line before it, so a
 * line changed or taken out shows. It proves order, not truth: a line is worth
 * what the piece and the people beside it say.
 */
import type { LedgerRecord } from './registryLedger';

export interface OpenEntry {
  /** YYYY-MM-DD, or '' when nobody wrote it down. */
  on: string;
  /** The code on the piece. */
  piece: string;
  what: string;
  details?: string;
  /** Its piece was withdrawn: only worth a line when the file already names it. */
  withdrawn?: true;
}
/** A line as it stands in the file. Without a mark it was typed in by hand. */
export interface OpenLine extends OpenEntry { mark: string; text: string }

export const WRITTEN = 'Written into the ledger';
export const PASSED = 'Passed to a new keeper';
const ENGRAVED = 'Given an engraved code';
const LED_ON = 'Its engraved code leads somewhere new';

/** What happened, in words. An event that is not here is left out: it is workshop bookkeeping. */
const HAPPENED: Record<string, string> = {
  first_bound: 'Found its first keeper',
  transferred: PASSED,
  superseded: 'Given a new plate',
  voided: 'Withdrawn from the record',
  created: 'Made',
  placed: 'Found its place',
  moved: 'Moved to a new place',
  retired: 'Retired',
};

export const LEDGER_HEADING = `THE LEDGER OF ADRIAN RASMUSSEN

Every piece he wrote into the record, and what has happened to it since.
It is open. Read it, copy it, keep it, and add to it.

One line for each thing that happened. A line is never changed or taken out.
If something was wrong, add a line that says so.

date | the code on the piece | what happened | more about it | mark

The mark is made from the line and the whole line before it, so a line that
was changed or taken out shows. A line written by hand can do without one.
How to make it: SHA-256 of the line before, a new line, and this line up to
its mark, without the " | " in between. Keep the first 16 characters.

`;

/** Pieces registered only to try things out. A line can never be taken back, so they never get one. */
export const PRACTICE = /^ZZ-/;

const day = (value: string | null) => (/^\d{4}-\d{2}-\d{2}/.exec(value ?? '')?.[0] ?? '');
const engravedIn = (details = '') => /^([A-Z2-9]{4}) opens (.*)$/.exec(details);

/**
 * What the registry says happened, as lines of the ledger, oldest first.
 * `registered` holds the ids of the registered pieces, whether or not a plate was made for them.
 */
export function openEntries(records: readonly LedgerRecord[], titleOf: (pieceId: string) => string | undefined, registered: ReadonlySet<string>): OpenEntry[] {
  const codes = new Map<string, string>();
  const chains = new Map<string, string>();
  const withdrawn = new Set<string>();
  const said: OpenEntry[] = [];
  const practice = new Set<string>();
  for (const r of records) {
    if (r.kind === 'plate' && PRACTICE.test(r.pieceId)) {
      if (r.publicCode) practice.add(r.publicCode);
      continue;
    }
    // The pieces a visitor can look up. A plate that was only drawn is not a piece yet.
    if (r.kind === 'plate' && r.publicCode && (registered.has(r.id) || ['active', 'superseded', 'void'].includes(r.plateStatus))) {
      if (r.plateStatus === 'void') withdrawn.add(r.publicCode);
      codes.set(r.id, r.publicCode);
      const title = titleOf(r.pieceId);
      said.push({ on: day(r.registeredAt ?? r.plateGeneratedAt), piece: r.publicCode, what: WRITTEN, details: title ? `${title}, ${r.pieceId}` : r.pieceId });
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
      if (practice.has(known)) continue;
      const piece = [...codes.values()].includes(known) ? known : r.code;
      said.push({ on: day(r.createdAt), piece, what: ENGRAVED, details: `${r.code} opens ${r.destination}` });
    }
  }
  // Sorting is stable, so what happened to one piece on one day keeps its order.
  return said.sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : 0))
    .map((entry) => (withdrawn.has(entry.piece) ? { ...entry, withdrawn: true } : entry));
}

/** One field on one line: nothing in it can end the field or begin a new line. */
const field = (value: string) => value.replace(/[\s\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replaceAll('|', '/').trim();
const NO_DAY = 'no date';
const body = ({ on, piece, what, details }: OpenEntry) => [on || NO_DAY, piece, what, ...(details ? [details] : [])].map(field).join(' | ');

/** The lines in a ledger file. Anything that does not begin with a day is left alone and not read. */
export function readLedger(text: string): OpenLine[] {
  return text.split(/\r?\n/).map((line) => line.trim()).filter((line) => /^(\d{4}-\d{2}-\d{2}|no date) \| /.test(line)).map((line) => {
    const parts = line.split(' | ');
    const mark = parts.length > 3 && /^[0-9a-f]{16}$/.test(parts.at(-1)!) ? parts.pop()! : '';
    const [on, piece = '', what = '', ...more] = parts;
    return { on: on === NO_DAY ? '' : on, piece, what, ...(more.length ? { details: more.join(' | ') } : {}), mark, text: line };
  });
}

async function markOf(before: string, line: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${before}\n${line}`));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('').slice(0, 16);
}

/** The file with these lines after what is already there. What is there is never touched. */
export async function addLines(text: string, entries: readonly OpenEntry[]): Promise<string> {
  let file = text || LEDGER_HEADING;
  if (!file.endsWith('\n')) file += '\n';
  let before = readLedger(file).at(-1)?.text ?? '';
  for (const entry of entries) {
    const line = body(entry);
    before = `${line} | ${await markOf(before, line)}`;
    file += `${before}\n`;
  }
  return file;
}

/** The number of the first line that is not as it was written, or null when all are. */
export async function firstChanged(text: string): Promise<number | null> {
  let before = '';
  for (const [i, line] of readLedger(text).entries()) {
    if (line.mark && line.mark !== await markOf(before, line.text.slice(0, -line.mark.length - 3))) return i + 1;
    before = line.text;
  }
  return null;
}

/** The title may be put better later, so a piece is not written in twice for it. */
const same = (entry: OpenEntry) => {
  const line = readLedger(body(entry))[0];
  return [line.on, line.piece, line.what].join(' | ');
};

/**
 * What the registry knows and the file does not have yet. Compared as a whole
 * rather than remembered one by one, so nothing can be forgotten: a line that
 * could not be written, for any reason, is simply still missing next time.
 */
export function missingLines(text: string, entries: readonly OpenEntry[]): OpenEntry[] {
  const lines = readLedger(text);
  const held = new Map<string, number>();
  const leads = new Map<string, string>();
  for (const line of lines) {
    held.set(same(line), (held.get(same(line)) ?? 0) + 1);
    const code = [ENGRAVED, LED_ON].includes(line.what) && engravedIn(line.details);
    if (code) leads.set(code[1], code[2]);
  }
  const named = new Set(lines.map((line) => line.piece));
  return entries.flatMap((entry) => {
    if (entry.withdrawn && !named.has(entry.piece)) return [];
    const code = entry.what === ENGRAVED && engravedIn(field(entry.details ?? ''));
    if (code) {
      if (leads.get(code[1]) === code[2]) return [];
      return [leads.has(code[1]) ? { ...entry, on: new Date().toISOString().slice(0, 10), what: LED_ON } : entry];
    }
    const left = held.get(same(entry)) ?? 0;
    if (left) { held.set(same(entry), left - 1); return []; }
    return [entry];
  });
}

/** What the file alone can bring back: each piece, and where each engraved code leads. */
export function fromLedger(text: string): { pieces: Map<string, { title: string; pieceId: string; lines: OpenLine[] }>; engraved: Map<string, { piece: string; opens: string }> } {
  const pieces = new Map<string, { title: string; pieceId: string; lines: OpenLine[] }>();
  const engraved = new Map<string, { piece: string; opens: string }>();
  for (const line of readLedger(text)) {
    if (!pieces.has(line.piece)) pieces.set(line.piece, { title: '', pieceId: '', lines: [] });
    const piece = pieces.get(line.piece)!;
    piece.lines.push(line);
    const known = line.what === WRITTEN && /^(?:(.*), )?([A-Z]{2,3}-\d{3})$/.exec(line.details ?? '');
    if (known) Object.assign(piece, { title: known[1] ?? '', pieceId: known[2] });
    const code = [ENGRAVED, LED_ON].includes(line.what) && engravedIn(line.details);
    if (code) engraved.set(code[1], { piece: line.piece, opens: code[2] });
  }
  return { pieces, engraved };
}

const esc = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The ledger as it reads: each piece with its life under it. The same words with and without scripts. */
export function ledgerHtml(text: string): string {
  const { pieces, engraved } = fromLedger(text);
  const onlyCode = (code: string) => engraved.has(code);
  const one = ([code, { title, pieceId, lines }]: [string, { title: string; pieceId: string; lines: OpenLine[] }]) => {
    const heading = title || pieceId || (onlyCode(code) ? 'An engraved code' : 'A piece');
    const codes = [pieceId, code, ...[...engraved].filter(([, to]) => to.piece === code && !onlyCode(code)).map(([value]) => value)];
    return `<section id="${esc(code)}" data-piece="${esc(code)}"><h2>${esc(heading)}</h2><p class="quiet">${codes.filter(Boolean).map(esc).join(' · ')}</p><ul>${
      lines.map((l) => `<li>${[l.on, l.what].filter(Boolean).map(esc).join(' · ')}${l.details && l.what !== WRITTEN ? `<br>${esc(l.details)}` : ''}</li>`).join('')}</ul></section>`;
  };
  const all = [...pieces];
  return [...all.filter(([code]) => !onlyCode(code)), ...all.filter(([code]) => onlyCode(code))].map(one).join('\n');
}

/** The file as it sits inside the page. No tag can begin in there. */
export const ledgerData = (text: string) => JSON.stringify(text).replace(/</g, '\\u003c');
