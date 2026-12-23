/** The program inside the-ledger.html. It never uses the network. */
import { addLines, firstChanged, fromLedger, ledgerData, ledgerHtml, readLedger } from '../../utils/openLedger';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const field = (id: string) => $<HTMLInputElement>(id).value.trim();
// The page as it came, before anything here changes it: what is saved is this, with the new lines in it.
const asItCame = `<!doctype html>\n${document.documentElement.outerHTML}`;
let text: string = JSON.parse($('ledger').textContent || '""');

async function show() {
  $('lines').innerHTML = ledgerHtml(text);
  const { pieces, engraved } = fromLedger(text);
  $('codes').replaceChildren(...[...pieces.keys(), ...engraved.keys()].map((code) => Object.assign(document.createElement('option'), { value: code })));
  const changed = await firstChanged(text);
  $('whole').textContent = changed === null
    ? `${readLedger(text).length} lines. Every one is as it was written.`
    : `Line ${changed} is not as it was written, or a line before it is missing. Compare this copy with another one.`;
}

$('add').addEventListener('submit', async (event) => {
  event.preventDefault();
  const typed = field('piece').toUpperCase();
  // The same piece, whichever of its codes was typed.
  const piece = fromLedger(text).engraved.get(typed)?.piece ?? typed;
  const [name, words] = [field('name'), field('words')];
  text = await addLines(text, [{ on: field('on'), piece, what: field('what'), details: [words, name].filter(Boolean).join(' · ') }]);
  await show();
  $<HTMLFormElement>('add').reset();
  $('said').textContent = 'Your line is in the ledger on this screen. Save it to keep it.';
  $('keep').hidden = false;
});

function save(name: string, type: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  $('said').textContent = 'Saved. The new copy has your line in it.';
}
$('save').addEventListener('click', () => {
  const page = new DOMParser().parseFromString(asItCame, 'text/html');
  page.getElementById('ledger')!.textContent = ledgerData(text);
  page.getElementById('lines')!.innerHTML = ledgerHtml(text);
  save('the-ledger.html', 'text/html', `<!doctype html>\n${page.documentElement.outerHTML}`);
});
$('save-text').addEventListener('click', () => save('ledger.txt', 'text/plain', text));

void show();
