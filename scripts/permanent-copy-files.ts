/**
 * The permanent public copy, built from the public registry alone
 * (docs/permanent-copy.md). Pure: takes the list, the record files and the
 * photographs, returns the files of the copy. scripts/permanent-copy.ts does
 * the fetching and saving.
 *
 *   index.html              the front page: what this is, every piece, how to
 *                           carry it on. Opens with no internet.
 *   records/{code}.html     each Piece Record, byte for byte as served
 *   images/{artwork}.jpg    one photograph per artwork, when there is one
 *   registry.json           the list as data, with the Ownership Code hashes
 *   README.md               the same explanation as plain text
 *   successors-handbook.html
 *
 * Deterministic: the same registry gives the same bytes, so a run with
 * nothing new changes nothing.
 */
import { createHash } from 'node:crypto';
import {
  SUCCESSOR_HANDBOOK_FILENAME,
  renderSuccessorHandbookHtml,
} from '../functions/api/_lib/successorHandbook.js';

export type ListedPiece = {
  publicCode: string;
  artworkId: string;
  editionNumber: number;
  recordHash: string;
  ownershipCodeSha256: string;
};

export type PermanentCopyList = {
  schema: string;
  schemaVersion: number;
  pieces: ListedPiece[];
  voided: string[];
  waiting: string[];
};

type RecordPiece = { publicCode: string; title: string; editionLabel: string; year: string | null };

const PUBLIC_CODE = /^AR-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;
const ARTWORK_ID = /^[A-Z]{2,3}-[0-9]{3}$/;
const SHA256 = /^[0-9a-f]{64}$/;

/** The permission printed in every copy. The words are Adrian's to approve. */
export const PERMISSION = 'Anyone may copy, keep, share and continue this registry, with no need to ask. '
  + 'The artworks, and the photographs of them, remain the work of Adrian Rasmussen.';

export const CARRY_ON: Array<[string, string]> = [
  ['Keep it', 'Save this whole folder somewhere safe. Every page opens in a browser with no internet. '
    + 'The more people keep a copy, the safer it is.'],
  ['Look up a piece', 'Every piece carries a code that looks like AR-XXXXXXXX. Find that code here to read its record.'],
  ['Know the true keeper', 'Each piece comes with a private Ownership Code of 16 characters. Remove the dashes and spaces, '
    + 'write it in capitals, and take the SHA-256 of it. If the result matches the piece’s ownershipCodeSha256 in '
    + 'registry.json, that person holds the true code. Never ask anyone to post their code in public.'],
  ['Start the registry again', 'registry.json and the records folder hold every public fact about every piece. '
    + 'The code of the website that ran the registry is kept alongside this copy, and '
    + 'successors-handbook.html explains how it works.'],
];

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object') {
    const source = value as Record<string, unknown>;
    return Object.fromEntries(Object.keys(source).sort().map((key) => [key, sortKeys(source[key])]));
  }
  return value;
}

/** Throw unless the file proves itself: its embedded data must hash to the
 *  listed hash and name the listed piece. Returns the piece it describes. */
export function verifyRecordFile(html: string, listed: ListedPiece): RecordPiece {
  const match = /<script type="application\/json" id="piece-record-canonical">([\s\S]*?)<\/script>/.exec(html);
  if (!match) throw new Error(`${listed.publicCode}: the record has no embedded data`);
  const record = JSON.parse(match[1]) as { piece: RecordPiece };
  if (sha256(JSON.stringify(sortKeys(record))) !== listed.recordHash) {
    throw new Error(`${listed.publicCode}: the record does not match its hash`);
  }
  if (record.piece.publicCode !== listed.publicCode) {
    throw new Error(`${listed.publicCode}: the record describes another piece`);
  }
  return record.piece;
}

/** Every value that becomes a filename or a published proof is checked. */
export function assertList(list: PermanentCopyList): void {
  if (list?.schema !== 'adrian-permanent-copy' || !Array.isArray(list.pieces)
    || !Array.isArray(list.voided) || !Array.isArray(list.waiting)) {
    throw new Error('This is not the registry list.');
  }
  for (const piece of list.pieces) {
    if (!PUBLIC_CODE.test(piece.publicCode) || !ARTWORK_ID.test(piece.artworkId)
      || !SHA256.test(piece.recordHash) || !SHA256.test(piece.ownershipCodeSha256)) {
      throw new Error(`The list holds a malformed piece: ${piece.publicCode}`);
    }
  }
}

/** A permanent copy never quietly loses a piece. A code may only leave when
 *  the registry itself says that plate was voided. */
export function assertNothingLost(previousCodes: string[], list: PermanentCopyList): void {
  const known = new Set([...list.pieces.map((piece) => piece.publicCode), ...list.voided]);
  const lost = previousCodes.filter((code) => !known.has(code));
  if (lost.length > 0) {
    throw new Error(`Refusing to save: these pieces were in the last copy and are missing now: ${lost.join(', ')}`);
  }
}

const escapeHtml = (value: string) => value
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const INTRO = 'This is a public copy of the registry of artworks made by Adrian Rasmussen. It holds the record of every '
  + 'registered piece, its history, and the words its keepers chose to let shine, with no names. It was made so that the '
  + 'registry can go on without its website, and without any one person.';

const CSS = `
  :root { color-scheme: light; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { background: #f7f4ee; color: #2b2620; font-family: Georgia, 'Times New Roman', Times, serif; line-height: 1.6; padding: 3rem 1.5rem; }
  main { max-width: 60rem; margin: 0 auto; }
  .text { max-width: 40rem; }
  h1 { font-weight: normal; font-size: 2rem; line-height: 1.2; margin-bottom: 1rem; }
  h2 { font-weight: normal; font-size: 1.4rem; margin: 3rem 0 1rem; }
  h3 { font-weight: normal; font-size: 1.1rem; margin-top: 1.4rem; }
  p { margin: 0.5rem 0; }
  a { color: inherit; }
  ul { list-style: none; display: grid; gap: 2rem 1.5rem; grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr)); }
  li a { display: block; text-decoration: none; }
  li img, li .blank { display: block; width: 100%; aspect-ratio: 1; object-fit: contain; background: #efe9dd; margin-bottom: 0.6rem; }
  .title { display: block; text-decoration: underline; text-underline-offset: 0.2em; }
  .quiet { display: block; color: #5f5448; font-size: 0.9rem; }
  @media print { body { background: #ffffff; padding: 0; } }
`;

type Entry = { listed: ListedPiece; piece: RecordPiece; image: string | null };

function renderIndex(entries: Entry[]): string {
  return [
    '<!doctype html>', '<html lang="en">', '<head>', '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>The Artwork Registry of Adrian Rasmussen</title>', `<style>${CSS}</style>`,
    '</head>', '<body>', '<main>',
    '<div class="text">', '<h1>The Artwork Registry of Adrian Rasmussen</h1>',
    `<p>${escapeHtml(INTRO)}</p>`, `<p>${escapeHtml(PERMISSION)}</p>`, '</div>',
    `<h2>${entries.length === 1 ? 'One piece' : `${entries.length} pieces`}</h2>`, '<ul>',
    ...entries.map(({ piece, image }) => [
      `<li><a href="records/${piece.publicCode}.html">`,
      image ? `<img src="${image}" alt="${escapeHtml(piece.title)}" loading="lazy">` : '<span class="blank"></span>',
      `<span class="title">${escapeHtml(piece.title)}</span>`,
      `<span class="quiet">${escapeHtml([piece.editionLabel, piece.year].filter(Boolean).join(' · '))}</span>`,
      `<span class="quiet">${piece.publicCode}</span>`, '</a></li>',
    ].join('')),
    '</ul>', '<div class="text">', '<h2>How to carry this on</h2>',
    ...CARRY_ON.map(([title, body]) => `<h3>${escapeHtml(title)}</h3><p>${escapeHtml(body)}</p>`),
    '<p><a href="registry.json">registry.json</a> · '
      + `<a href="${SUCCESSOR_HANDBOOK_FILENAME}">The Successor’s Handbook</a></p>`,
    '</div>', '</main>', '</body>', '</html>', '',
  ].join('\n');
}

function renderReadme(count: number): string {
  return [
    '# The Artwork Registry of Adrian Rasmussen', '', INTRO, '', PERMISSION, '',
    `Open \`index.html\` in any browser to see ${count === 1 ? 'the one piece' : `all ${count} pieces`}.`, '',
    '## How to carry this on', '',
    ...CARRY_ON.flatMap(([title, body]) => [`### ${title}`, '', body, '']),
  ].join('\n');
}

export function buildPermanentCopy({ list, records, images }: {
  list: PermanentCopyList;
  records: Map<string, string>;
  images: Map<string, Uint8Array>;
}): Map<string, string | Uint8Array> {
  assertList(list);
  const files = new Map<string, string | Uint8Array>();
  const entries = list.pieces.map((listed): Entry => {
    const html = records.get(listed.publicCode);
    if (!html) throw new Error(`${listed.publicCode}: the record was not fetched`);
    const piece = verifyRecordFile(html, listed);
    files.set(`records/${listed.publicCode}.html`, html);
    const bytes = images.get(listed.artworkId);
    const image = bytes ? `images/${listed.artworkId}.jpg` : null;
    if (bytes && image) files.set(image, bytes);
    return { listed, piece, image };
  }).sort((left, right) => left.piece.title.localeCompare(right.piece.title, 'en')
    || left.listed.editionNumber - right.listed.editionNumber
    || left.listed.publicCode.localeCompare(right.listed.publicCode, 'en'));

  files.set('index.html', renderIndex(entries));
  files.set('README.md', renderReadme(entries.length));
  files.set(SUCCESSOR_HANDBOOK_FILENAME, renderSuccessorHandbookHtml());
  files.set('registry.json', `${JSON.stringify({
    schema: list.schema,
    schemaVersion: list.schemaVersion,
    permission: PERMISSION,
    pieces: list.pieces,
    voided: list.voided,
  }, null, 2)}\n`);
  return files;
}
