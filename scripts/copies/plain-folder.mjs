/**
 * The plain folder: what a person without any technical knowledge finds when
 * they open the copy (canon/system/permanence.md).
 *
 *   START-HERE.html                       the one page guide
 *   ledger.txt, the-ledger.html           the open ledger as plain text, and as a page to add a line on
 *   the-words.html                        what people shared, without names, for good
 *   the-works/, the-writings/, records/   to read, on any computer, offline
 *   open-the-private-records.html         opens the locked files with the six words
 *   site/                                 the website as plain files, for any host
 *
 * site/ needs no program behind it. What only a running server can do (signing
 * in, sending a form, leaving words) is not there; every page, picture and
 * song is, and every printed or engraved code still leads to its piece.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { cleanDestination } from '../../functions/api/_lib/shortLinks.js';
import { fromLedger, ledgerData, ledgerHtml, PRACTICE } from '../../utils/openLedger.ts';
import { renderHandbookMarkdown, renderSuccessorHandbookHtml } from '../../functions/api/_lib/successorHandbook.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '../..');

export const PICTURE_STYLE = 'webp-1600';
export const webPicturePath = (key) => `site/media/${key}`;

/** A picture small enough to put a hundred of them on any host. The original is kept beside it, in media/. */
export async function webPicture(bytes) {
  try {
    const { default: sharp } = await import('sharp');
    return await sharp(bytes, { animated: true }).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 }).toBuffer();
  } catch { return bytes; } // not a picture sharp knows: as it is
}

/** The files in one of recordArchive.js's own uncompressed zips. */
export function readStoredZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const files = [];
  let at = 0;
  while (at + 30 <= bytes.length && view.getUint32(at, true) === 0x04034B50) {
    if (view.getUint16(at + 8, true) !== 0) throw new Error('zip_is_compressed');
    const size = view.getUint32(at + 18, true);
    const nameEnd = at + 30 + view.getUint16(at + 26, true);
    const start = nameEnd + view.getUint16(at + 28, true);
    if (start + size > bytes.length) throw new Error('zip_cut_short');
    files.push({ name: bytes.subarray(at + 30, nameEnd).toString('utf8'), bytes: bytes.subarray(start, start + size) });
    at = start + size;
  }
  if (!files.length || at + 4 > bytes.length || view.getUint32(at, true) !== 0x02014B50) throw new Error('zip_cut_short');
  return files;
}

const esc = (value) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const CSS = `:root{color-scheme:light}*{box-sizing:border-box}body{margin:0;background:#f7f4ee;color:#2b2620;font:1.125rem/1.65 Georgia,'Times New Roman',serif}
main{max-width:44rem;margin:0 auto;padding:3rem 1.25rem 5rem}h1,h2,h3{font-weight:normal;line-height:1.25}h1{font-size:2rem;margin:0 0 1rem}h2{font-size:1.4rem;margin:2.5rem 0 .5rem}
a{color:#5b4630;text-underline-offset:.2em}.quiet{color:#6d6154}img{max-width:100%;height:auto;display:block}li{margin:.5rem 0}
.works{display:grid;grid-template-columns:repeat(auto-fill,minmax(15rem,1fr));gap:2.5rem 1.5rem;padding:0;list-style:none}.works li{margin:0}.works h2{font-size:1.15rem;margin:.75rem 0 0}.works p{margin:.25rem 0;font-size:1rem}
blockquote{margin:1.5rem 0;padding-left:1rem;border-left:1px solid #b9aa94}code{font-size:.95em;overflow-wrap:anywhere}
@media print{body{background:#fff;font-size:10.5pt;line-height:1.45}main{max-width:none;padding:0}h1{font-size:18pt}h2{font-size:12.5pt;margin:.9em 0 .2em}li,p{margin:.35em 0}.screen{display:none}}`;

const page = (title, body, wide = false) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><style>${CSS}${wide ? 'main{max-width:72rem}' : ''}</style></head><body><main>
${body}
</main></body></html>
`;

/** A page that only sends the visitor on, and works with every host and with scripts off. */
function onward(to) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${esc(to)}"><title>Adrian Rasmussen</title></head><body style="font:1.125rem Georgia,serif;text-align:center;padding:4rem 1rem"><p><a href="${esc(to)}">Continue to this piece</a></p></body></html>\n`;
}

function filesUnder(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
    .map((e) => relative(dir, join(e.parentPath, e.name)).replaceAll('\\', '/'));
}

/* ── the website as plain files ─────────────────────────────────────── */

const AUDIO = 'https://audio.adrianrasmussen.com/';

/** Every code that exists on wood, metal or paper, and where it leads. */
export function codePages(ledger, artworkIds) {
  const pages = new Map();
  const card = (n) => `https://mandalacodes.com/oracle/universal-language${n ? `/${n}` : ''}?ref=qr`;
  pages.set('qr/oracle', card());
  for (let n = 1; n <= 64; n += 1) pages.set(`qr/${n}`, card(n));
  for (const id of artworkIds) pages.set(`qr/${id}`, `/works/${encodeURIComponent(id)}?ref=qr`);
  for (const { record } of ledger.lines) {
    if (record.kind === 'engraved-code') {
      const to = cleanDestination(record.destination);
      if (to) pages.set(`Q/${record.code}`, to);
    }
    if (record.kind === 'plate' && record.publicCode) {
      pages.set(`qr/${record.publicCode}`, `/works/${encodeURIComponent(record.pieceId)}?instance=${record.publicCode}&ref=qr`);
    }
  }
  return pages;
}

async function siteFiles({ dist, ledger, open, artworkIds }) {
  const files = [];
  const missing = [];
  const add = (path, content) => files.push({ path: `site/${path}`, bytes: Buffer.from(content) });
  for (const name of filesUnder(dist)) {
    // Cloudflare's own parts: the running program and its settings.
    if (/^(_worker\.js|_routes\.json|_redirects|_headers|_shared-allowance)/.test(name)) continue;
    const bytes = readFileSync(join(dist, name));
    // Songs come from an address of Cloudflare's; here they sit beside the pages.
    add(name, name.endsWith('.js') && bytes.includes(AUDIO) ? bytes.toString('utf8').replaceAll(AUDIO, '/audio/') : bytes);
  }
  const shell = readFileSync(join(dist, 'index.html'));
  // Any address without a file of its own opens the app, which knows it. Hosts
  // look for one of these two; both are here so that nobody has to choose.
  add('404.html', shell);
  const rules = readFileSync(join(dist, '_redirects'), 'utf8').split('\n')
    .filter((line) => !line.startsWith('/media/') && !/workers\.dev|pages\.dev/.test(line)).join('\n');
  add('_redirects', rules);
  add('_headers', '/media/image/*\n  Content-Type: image/webp\n  Cache-Control: public, max-age=86400\n');
  // GitHub Pages would otherwise hide names that start with an underscore.
  add('.nojekyll', '');
  for (const [path, to] of codePages(ledger, artworkIds)) add(`${path}/index.html`, onward(to));

  // What visitors can read today, held still: the answers the pages ask for.
  const codes = ledger.lines.filter((l) => l.record.kind === 'plate' && l.record.publicCode).map((l) => l.record.publicCode);
  const asks = ['api/atlas', 'api/originals', 'api/atlas/dreams', 'api/poems', 'api/book',
    ...codes.flatMap((code) => [`api/registry/${code}`, `api/lineage/${code}`, `api/records/${code}`, `api/wall/${code}`])];
  for (const path of asks) {
    const text = await open(`/${path}`);
    if (text === null || text.startsWith('<!') !== path.startsWith('api/records/')) missing.push(`site/${path}/index.html`);
    else {
      add(`${path}/index.html`, text);
      // When it was asked for is not a change in what it says.
      files.at(-1).sameAs = text.replace(/"generatedAt":"[^"]*"/g, '');
    }
  }
  return { files, missing };
}

/* ── the pages for reading ──────────────────────────────────────────── */

function worksPage(works, pictures) {
  const held = new Set(pictures);
  const items = works.map((w) => {
    const picture = held.has(`image/${w.coverImage}`) ? `<img loading="lazy" src="../${webPicturePath(`image/${w.coverImage}`).split('/').map(encodeURIComponent).join('/')}" alt="${esc(w.title)}">` : '';
    const facts = [w.series, w.year, w.material, w.dimensions].filter(Boolean).map(esc).join(' · ');
    return `<li id="${esc(w.id)}">${picture}<h2>${esc(w.title)}</h2><p class="quiet">${esc(w.id)}${facts ? ` · ${facts}` : ''}</p>${w.description ? `<p>${esc(w.description)}</p>` : ''}</li>`;
  });
  return page('The works of Adrian Rasmussen', `<p class="screen"><a href="../START-HERE.html">Back to the start</a></p><h1>The works</h1>
<p class="quiet">${works.length} works. The full size photographs are in the folder called media.</p><ul class="works">${items.join('\n')}</ul>`, true);
}

const SAFE_TAGS = new Set(['p', 'h2', 'h3', 'blockquote', 'ul', 'ol', 'li', 'strong', 'em', 'br']);
function bodyHtml(node) {
  if (typeof node === 'string') return esc(node);
  const inside = (node.children ?? []).map(bodyHtml).join('');
  if (node.tag === 'a' && /^https:/.test(node.href ?? '')) return `<a href="${esc(node.href)}">${inside}</a>`;
  if (!SAFE_TAGS.has(node.tag)) return inside;
  return node.tag === 'br' ? '<br>' : `<${node.tag}>${inside}</${node.tag}>`;
}

function writingsPage(stories) {
  const one = (s) => `<article id="${esc(s.slug)}"><h2>${esc(s.title)}</h2>${s.subtitle ? `<p class="quiet">${esc(s.subtitle)}</p>` : ''}
${s.formattedContent?.length ? s.formattedContent.map(bodyHtml).join('\n') : s.content.map((p) => `<p>${esc(p)}</p>`).join('\n')}
${s.lyrics?.length ? `<p>${s.lyrics.map(esc).join('<br>')}</p>` : ''}</article>`;
  return page('The writings of Adrian Rasmussen', `<p class="screen"><a href="../START-HERE.html">Back to the start</a></p><h1>The writings</h1>
<ul>${stories.map((s) => `<li><a href="#${esc(s.slug)}">${esc(s.title)}</a></li>`).join('')}</ul>${stories.map(one).join('\n')}`);
}

/** What a piece record says, read back out of its page. */
function recordData(html) {
  const found = /<script type="application\/json" id="piece-record-canonical">([\s\S]*?)<\/script>/.exec(html);
  if (!found) throw new Error('record_not_readable');
  return JSON.parse(found[1]);
}

/** The dreams and notes in the piece records, as words. The towns in a record stay behind. */
export function wordsInRecords(records) {
  return records.map(recordData).flatMap(({ piece, shines, livingHistory }) => {
    const from = { code: piece.publicCode, work: piece.artworkId, title: piece.title };
    return [
      ...(shines?.entries ?? []).map((w) => ({ ...from, on: w.shoneAt, words: w.words, added: w.added ?? [] })),
      ...(livingHistory?.reflections ?? []).map((w) => ({ ...from, on: w.publishedAt, words: w.words })),
    ];
  });
}

/**
 * The words people let everyone read, piece by piece, for good (canon/rulings.md
 * G80): from the piece records, the fires and walls, the garden, and the wall on
 * Mandala Codes. None of those hand over a name, a private word, or anything a
 * moderator took down. `since` is when people began to be told, before they
 * share, that it lasts; what was shared earlier is left out. Practice pieces too.
 */
export function wordsPage(all, { since = '', titleOf = (_id) => undefined } = {}) {
  const day = (value) => esc(String(value).slice(0, 10));
  const lines = (words) => esc(words).replace(/\r?\n/g, '<br>');
  const told = (value) => !since || Date.parse(value) >= Date.parse(since);
  const kept = all.filter((w) => told(w.on) && !PRACTICE.test(w.work ?? '')).sort((a, b) => Date.parse(a.on) - Date.parse(b.on));
  const ids = new Set(kept.map((w) => w.id).filter(Boolean));
  const under = Map.groupBy(kept.filter((w) => ids.has(w.parent)), (w) => w.parent);
  const pieces = [...Map.groupBy(kept.filter((w) => !ids.has(w.parent)), (w) => w.code || w.work)].map(([key, words]) => {
    const work = words.find((w) => w.work)?.work ?? '';
    return { key, work, title: words.find((w) => w.title)?.title ?? titleOf(work) ?? key, words };
  }).sort((a, b) => a.title.localeCompare(b.title, 'en') || (a.key < b.key ? -1 : 1));
  const said = (w) => `${w.question ? `<p class="quiet">${esc(w.question)}</p>` : ''}<p>${lines(w.words)}</p><p class="quiet">${day(w.on)}</p>${
    (w.added ?? []).filter((more) => told(more.addedAt)).map((more) => `<p>${lines(more.words)}</p><p class="quiet">Added ${day(more.addedAt)}</p>`).join('')}`;
  const one = ({ key, work, title, words }) => `<section id="${esc(key)}"><h2>${esc(title)}</h2><p class="quiet">${[...new Set([work, key])].filter(Boolean).map(esc).join(' · ')}</p>${
    words.map((w) => `<blockquote>${said(w)}${(under.get(w.id) ?? []).map((answer) => `<blockquote>${said(answer)}</blockquote>`).join('')}</blockquote>`).join('\n')}</section>`;
  return page('The words people left', `<p class="screen"><a href="START-HERE.html">Back to the start</a></p><h1>The words</h1>
<p>What people chose to share with a piece, without their names. The code under a title is the same one as in <a href="the-ledger.html">the ledger</a>. Words with only a number under the title were left for the work itself, wherever it hangs.</p>
${pieces.map(one).join('\n') || '<p class="quiet">Nobody has shared any words yet.</p>'}`);
}

/** One file with its program inside it, so it works from a disk with no internet. */
async function pageWithProgram(name, title, fill = (html) => html) {
  const { outputFiles } = await build({
    entryPoints: [join(HERE, `${name}.ts`)], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2020', minify: true, charset: 'utf8',
  });
  const program = outputFiles[0].text.replaceAll('</script', '<\\/script');
  return page(title, fill(readFileSync(join(HERE, `${name}.html`), 'utf8'))).replace('</main>', () => `</main><script>${program}</script>`);
}

export const openerPage = () => pageWithProgram('opener', 'Open the private records');

/** Everything a visitor can already read about the pieces, as one file that can be added to by hand. */
export const openLedgerPage = (text) => pageWithProgram('open-ledger', 'The ledger of Adrian Rasmussen', (html) => html
  .replace('<!--lines-->', () => ledgerHtml(text)).replace('>""<', () => `>${ledgerData(text)}<`));

/**
 * A small website made from ledger.txt and nothing else: the ledger to read,
 * and every printed and engraved code leading to its piece in it. For when the
 * file is all that is left.
 */
export async function siteFromLedger(text) {
  const { pieces, engraved } = fromLedger(text);
  if (!pieces.size) throw new Error('This file has no lines of the ledger in it.');
  const files = new Map([['ledger.txt', text], ['index.html', await openLedgerPage(text)], ['.nojekyll', '']]);
  const name = /^[A-Z0-9-]+$/; // also keeps a line somebody typed from naming a file outside the folder
  for (const code of pieces.keys()) if (/^AR-/.test(code) && name.test(code)) files.set(`qr/${code}/index.html`, onward(`/#${code}`));
  for (const [code, { piece }] of engraved) files.set(`Q/${code}/index.html`, onward(`/#${encodeURIComponent(piece)}`));
  return files;
}

export function startPage(today) {
  const guide = readFileSync(join(REPO, 'docs/if-cloudflare-disappears.md'), 'utf8');
  const html = renderHandbookMarkdown(guide)
    // The guide names these; on the page they open.
    .replace(/<code>((?:the-works|the-writings|records)\/index\.html|the-ledger\.html|the-words\.html|ledger\.txt|open-the-private-records\.html|successors-handbook\.html)<\/code>/g, '<a href="$1">$1</a>');
  return page('Start here · Adrian Rasmussen', `${html}\n<p class="quiet">This copy was made on ${esc(today)}.</p>`);
}

export async function plainFolder({ dist, ledger, openLedger, pictures, open, today }) {
  const { FULL_ARCHIVE } = await import('../../data/mockData.ts');
  const { STORIES } = await import('../../data/generatedStories.ts');
  const { files, missing } = await siteFiles({ dist, ledger, open, artworkIds: FULL_ARCHIVE.map((a) => a.id) });
  const add = (path, text) => files.push({ path, bytes: Buffer.from(text) });
  add('START-HERE.html', startPage(today));
  // The day on it is not news by itself.
  files.at(-1).sameAs = startPage('');
  add('successors-handbook.html', renderSuccessorHandbookHtml());
  add('ledger.txt', openLedger);
  add('the-ledger.html', await openLedgerPage(openLedger));
  add('the-works/index.html', worksPage(FULL_ARCHIVE, pictures));
  add('the-writings/index.html', writingsPage(STORIES));
  add('open-the-private-records.html', await openerPage());
  return { files, missing };
}
