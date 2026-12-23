/** The program inside open-with-cards.html. It never uses the network. */
import { keyFromCards, makeCards, readCard } from '../../utils/cards';
import { cardTrouble, forgetPrintedCards, newKeyId, printCards, type CardSet } from '../../utils/cardsPaper';
import { lockDatabase, lockedHeader, openDatabase, type WholeCopy } from '../../utils/wholeCopy';
import { $, make, save, say, showDatabase } from './opener-shared';

let opened: WholeCopy | null = null;
let fresh: (CardSet & { key: string; ask: number }) | null = null;
const typedCards = () => [...document.querySelectorAll<HTMLTextAreaElement>('#cards textarea')];

function anotherCard() {
  const label = make('label', `Card ${typedCards().length + 1}`);
  const box = make('textarea');
  box.rows = 3;
  box.autocomplete = 'off';
  box.autocapitalize = 'none';
  box.spellcheck = false;
  box.style.cssText = 'display:block;font:inherit;width:100%;padding:.6rem;margin:.25rem 0 1rem';
  label.append(box);
  $('cards').append(label);
}
for (let i = 0; i < 3; i += 1) anotherCard();
$('more').addEventListener('click', anotherCard);

$<HTMLFormElement>('open').addEventListener('submit', async (event) => {
  event.preventDefault();
  $('found').replaceChildren();
  $('renew').hidden = true;
  opened = null;
  if (!globalThis.crypto?.subtle) { say('This browser cannot open locked files from a folder. Try Chrome or Firefox.'); return; }
  const texts = typedCards().map((box) => box.value).filter((text) => text.trim());
  for (const [i, box] of typedCards().entries()) {
    if (!box.value.trim()) continue;
    try { readCard(box.value); } catch (error) { say(cardTrouble(error, i + 1)); return; }
  }
  let key: string;
  try { key = await keyFromCards(texts); } catch (error) { say(cardTrouble(error)); return; }
  try {
    const bytes = new Uint8Array(await $<HTMLInputElement>('locked').files![0].arrayBuffer());
    const { keyId } = lockedHeader(bytes).header;
    if (!keyId.startsWith('cards-')) { say('This file is not opened with cards. Choose one from the folder called handover.'); return; }
    opened = await openDatabase(bytes, { key, keyId });
  } catch (error) {
    say((error as Error).message === 'copy_cannot_open'
      ? 'The cards fit together, but not with this file. Look for a file made after the date on the cards.'
      : 'This is not one of the locked files, or it is damaged. Try the one from the day before.');
    return;
  }
  showDatabase(opened, 'The pieces and their keepers');
  $('renew').hidden = false;
  say('The cards opened it.');
});

$('print').addEventListener('click', async () => {
  const count = Number($<HTMLInputElement>('count').value);
  const needed = Number($<HTMLInputElement>('needed').value);
  const day = new Date().toISOString().slice(0, 10);
  $('renewed').textContent = '';
  try {
    const made = await makeCards({ count, needed });
    fresh = { ...made, needed, keyId: newKeyId(day), madeAt: day, ask: crypto.getRandomValues(new Uint8Array(1))[0] % count };
  } catch { $('renewed').textContent = 'At least two cards must open it together, with at least one to spare, and nine cards at most.'; return; }
  $('ask').textContent = `When they are printed, type the first four words of card ${fresh.ask + 1} from the paper. The words are not shown again.`;
  $<HTMLInputElement>('typed').value = '';
  $('proof').hidden = false;
  await printCards(fresh);
});

$('keep').addEventListener('click', async () => {
  if (!fresh || !opened) return;
  const typed = $<HTMLInputElement>('typed').value.toLowerCase().split(/[^a-z]+/).filter(Boolean).join(' ');
  if (typed !== fresh.cards[fresh.ask].slice(0, 4).join(' ')) { $('renewed').textContent = 'That is not what the paper should say. Check it, or print again.'; return; }
  const file = await lockDatabase(opened, { key: fresh.key, keyId: fresh.keyId });
  save(`handover-${fresh.madeAt}.locked`, file as unknown as BlobPart, 'application/octet-stream');
  fresh = null;
  forgetPrintedCards();
  $('proof').hidden = true;
  $('renewed').textContent = 'Saved. Give each person their card, and a copy of the new file and this page.';
});
