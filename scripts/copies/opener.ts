/** The program inside open-the-private-records.html. It never uses the network. */
import { openCustodyEnvelope } from '../../utils/custodyEnvelope';
import { lockedHeader, openDatabase, openFile, restoreSql, type CopyKey, type CopyValue, type WholeCopy } from '../../utils/wholeCopy';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const say = (text: string) => { $('said').textContent = text; };
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '') => Object.assign(document.createElement(tag), { textContent: text });

/** What the tables are, in words. Anything not named here is listed by its own name. */
const NAMES: Record<string, string> = {
  user: 'People with an account', keeper_pieces: 'Registered pieces and who holds them', registry_artworks: 'Registered artworks',
  inquiries: 'Inquiries', invoices: 'Invoices', orders: 'Orders', viewings: 'Viewings', physical_originals: 'Counted originals',
  collector_dreams: 'Dreams', collector_garden_answers: 'Garden answers', collector_letters: 'Letters', collector_reflections: 'Reflections',
  piece_wall_posts: 'Words left at pieces', piece_media: 'Photographs added to pieces', keeper_intentions: 'Intentions',
  caretaker_door_requests: 'Letters from people who hold older pieces', artwork_lineage_events: 'The history of every piece',
  artist_verified_sales: 'Sales', short_links: 'Codes engraved in wood', succession_settings: 'Who to call, and where the paper is',
};

const text = (value: CopyValue) => (value === null ? '' : typeof value === 'object' ? '(data)' : String(value));

function save(name: string, content: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  Object.assign(make('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function button(label: string, act: () => void) {
  const b = make('button', label);
  b.type = 'button';
  b.style.cssText = 'font:inherit;margin:0 .75rem .75rem 0;padding:.4rem 1rem;cursor:pointer';
  b.addEventListener('click', act);
  return b;
}

/** A cell that begins like a formula is text here, and a spreadsheet should agree. */
const csvCell = (value: CopyValue) => {
  const t = text(value);
  return `"${(typeof value === 'string' && /^[=+\-@\t\r]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`;
};

function showDatabase(copy: WholeCopy) {
  const box = $('found');
  const made = new Date(copy.madeAt).toLocaleDateString(undefined, { dateStyle: 'long' });
  const filled = Object.entries(copy.tables).filter(([, t]) => t.rows.length)
    .sort(([a], [b]) => Number(b in NAMES) - Number(a in NAMES) || (NAMES[a] ?? a).localeCompare(NAMES[b] ?? b));
  box.append(make('h2', `Everything, as it was on ${made}`));
  box.append(button('Save the file that rebuilds the website', () => save('restore.sql', restoreSql(copy), 'application/sql')));
  for (const [name, table] of filled) {
    const part = make('details');
    part.style.margin = '.75rem 0';
    const title = make('summary', `${NAMES[name] ?? name} (${table.rows.length})`);
    title.style.cursor = 'pointer';
    part.append(title);
    part.addEventListener('toggle', () => {
      if (!part.open || part.childElementCount > 1) return;
      part.append(button('Save as a spreadsheet', () => save(
        `${name}.csv`, `\uFEFF${[table.columns, ...table.rows].map((r) => r.map(csvCell).join(',')).join('\r\n')}`, 'text/csv')));
      for (const row of table.rows.slice(0, 200)) {
        const list = make('dl');
        list.style.cssText = 'border-top:1px solid #d8cdbb;padding:.75rem 0;margin:0;overflow-wrap:anywhere';
        row.forEach((value, i) => {
          if (value === null || value === '') return;
          const term = make('dt', table.columns[i].replace(/_/g, ' '));
          term.className = 'quiet';
          const said = make('dd', text(value));
          said.style.cssText = 'margin:0 0 .4rem;white-space:pre-wrap';
          list.append(term, said);
        });
        part.append(list);
      }
      if (table.rows.length > 200) part.append(make('p', 'The first 200 are shown. The spreadsheet has them all.'));
    });
    box.append(part);
  }
}

$<HTMLInputElement>('show').addEventListener('change', (event) => {
  $<HTMLInputElement>('words').type = (event.target as HTMLInputElement).checked ? 'text' : 'password';
});

$<HTMLFormElement>('open').addEventListener('submit', async (event) => {
  event.preventDefault();
  $('found').replaceChildren();
  if (!globalThis.crypto?.subtle) { say('This browser cannot open locked files from a folder. Try Chrome or Firefox.'); return; }
  say('Opening. This takes a few seconds.');
  let key: CopyKey;
  try {
    const envelope = JSON.parse(await $<HTMLInputElement>('envelope').files![0].text());
    const typed = $<HTMLInputElement>('words').value.trim();
    // As typed first; then without the capitals and double spaces a hand or a phone adds.
    const keys = await openCustodyEnvelope({ passphrase: typed, envelope })
      .catch(() => openCustodyEnvelope({ passphrase: typed.toLowerCase().split(/\s+/).join(' '), envelope }));
    key = { key: keys.registryRecoveryExportKeyB64, keyId: keys.registryRecoveryExportKeyId };
  } catch {
    say('The envelope did not open. Check each word against the paper, and that the file is custody-envelope.json.');
    return;
  }
  let opened = 0;
  const failed: string[] = [];
  for (const file of $<HTMLInputElement>('locked').files!) {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (lockedHeader(bytes).header.what === 'database') showDatabase(await openDatabase(bytes, key));
      else {
        const inside = await openFile(bytes, key);
        const line = make('p', `${inside.key} `);
        line.style.overflowWrap = 'anywhere';
        line.append(button('Save', () => save(inside.key.split('/').pop() || 'file', inside.bytes as unknown as BlobPart, inside.type)));
        $('found').append(line);
      }
      opened += 1;
    } catch (error) {
      failed.push((error as Error).message === 'copy_other_key'
        ? `${file.name} was locked with a different key. Look for another custody-envelope.json, made around the same time.`
        : (error as Error).message === 'not_a_locked_copy' ? `${file.name} is not one of the locked files.` : `${file.name} is damaged. Try the one from the day before.`);
    }
  }
  say([opened ? `Opened ${opened} ${opened === 1 ? 'file' : 'files'}.` : '', ...failed].filter(Boolean).join(' '));
});
