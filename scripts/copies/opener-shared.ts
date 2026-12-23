/** What both offline pages share: showing an opened copy, and saving from it. Nothing here uses the network. */
import { restoreSql, type CopyValue, type WholeCopy } from '../../utils/wholeCopy';

export const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
export const say = (text: string) => { $('said').textContent = text; };
export const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '') => Object.assign(document.createElement(tag), { textContent: text });

/** What the tables are, in words. Anything not named here is listed by its own name. */
const NAMES: Record<string, string> = {
  user: 'People with an account', keeper_pieces: 'Registered pieces and who holds them', registry_artworks: 'Registered artworks',
  users: 'The same people, as the shop knows them', account: 'How they sign in', inquiries: 'Inquiries', invoices: 'Invoices', orders: 'Orders', viewings: 'Viewings', physical_originals: 'Counted originals',
  collector_dreams: 'Dreams', collector_garden_answers: 'Garden answers', collector_letters: 'Letters', collector_reflections: 'Reflections',
  piece_wall_posts: 'Words left at pieces', piece_media: 'Photographs added to pieces', keeper_intentions: 'Intentions',
  caretaker_door_requests: 'Letters from people who hold older pieces', artwork_lineage_events: 'The history of every piece',
  artist_verified_sales: 'Sales', short_links: 'Codes engraved in wood', succession_settings: 'Who to call, and where the paper is',
};

const text = (value: CopyValue) => (value === null ? '' : typeof value === 'object' ? '(data)' : String(value));

export function save(name: string, content: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  Object.assign(make('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function button(label: string, act: () => void) {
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

export function showDatabase(copy: WholeCopy, what = 'Everything') {
  const box = $('found');
  const made = new Date(copy.madeAt).toLocaleDateString(undefined, { dateStyle: 'long' });
  const filled = Object.entries(copy.tables).filter(([, t]) => t.rows.length)
    .sort(([a], [b]) => Number(b in NAMES) - Number(a in NAMES) || (NAMES[a] ?? a).localeCompare(NAMES[b] ?? b));
  box.append(make('h2', `${what}, as it was on ${made}`));
  box.append(button('Save the file that rebuilds the website', () => save('restore.sql', restoreSql(copy), 'application/sql')));
  const rest = make('details');
  rest.style.margin = '.75rem 0';
  const label = make('summary', 'What the website needs behind these');
  label.style.cursor = 'pointer';
  rest.append(label);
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
    if (name in NAMES) box.append(part);
    else rest.append(part);
  }
  if (rest.childElementCount > 1) box.append(rest);
}
