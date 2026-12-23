/** The program inside the-ledger.html. It never uses the network. */
import { addLine, firstChanged, ledgerData, ledgerHtml, type OpenLine } from '../../utils/openLedger';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const field = (id: string) => $<HTMLInputElement>(id).value.trim();
// The page as it came, before anything here changes it: what is saved is this, with the new lines in it.
const asItCame = `<!doctype html>\n${document.documentElement.outerHTML}`;
let lines: OpenLine[] = JSON.parse($('ledger').textContent || '[]');

async function show() {
  $('lines').innerHTML = ledgerHtml(lines);
  const codes = [...new Set(lines.map((line) => line.entry.piece))].filter(Boolean);
  $('codes').replaceChildren(...codes.map((code) => Object.assign(document.createElement('option'), { value: code })));
  const changed = await firstChanged(lines);
  $('whole').textContent = changed === null
    ? `${lines.length} lines. Every one is as it was written.`
    : `Line ${changed} is not as it was written. Compare this copy with another one.`;
  return changed === null;
}

$('add').addEventListener('submit', async (event) => {
  event.preventDefault();
  const typed = field('piece');
  // The same code, however it was typed.
  const piece = lines.find(({ entry }) => [entry.piece, entry.engraved].some((code) => code?.toLowerCase() === typed.toLowerCase()))?.entry.piece ?? typed;
  const [name, words] = [field('name'), field('words')];
  lines = await addLine(lines, { on: field('on'), piece, what: field('what'), ...(words && { words }), ...(name && { name }) });
  await show();
  $<HTMLFormElement>('add').reset();
  $('said').textContent = 'Your line is in the ledger on this screen. Save it to keep it.';
  $('keep').hidden = false;
});

$('save').addEventListener('click', () => {
  const page = new DOMParser().parseFromString(asItCame, 'text/html');
  page.getElementById('ledger')!.textContent = ledgerData(lines);
  page.getElementById('lines')!.innerHTML = ledgerHtml(lines);
  const url = URL.createObjectURL(new Blob([`<!doctype html>\n${page.documentElement.outerHTML}`], { type: 'text/html' }));
  Object.assign(document.createElement('a'), { href: url, download: 'the-ledger.html' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  $('said').textContent = 'Saved. The new copy has your line in it.';
});

void show();
