/**
 * The printed cards, one to a page. Used by the studio and by the offline page.
 *
 * A card has to make sense to someone who finds it in a drawer in a hundred
 * years, when no program of ours may run. So it says what it is, what to do,
 * and exactly how the key is made. The wording waits for Adrian's yes.
 */
import { CARD_KEY_TEXT } from './cards';

export type CardSet = { cards: string[][]; needed: number; keyId: string; madeAt: string };

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const inWords = (n: number) => NUMBERS[n] ?? String(n);
const longDate = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function cardsPaper({ cards, needed, keyId, madeAt }: CardSet): string {
  const some = inWords(needed);
  const page = (words: string[], index: number) => `<section>
<p class="small">Adrian Rasmussen · the pieces and their keepers</p>
<h1>Card ${index + 1} of ${cards.length}</h1>
<p>Any ${some} of these ${inWords(cards.length)} cards, brought together, open the record of who keeps each piece. With it, keepers can sign in and pass their pieces on. ${needed === 2 ? 'One card alone opens' : 'Fewer cards open'} nothing.</p>
<ol>${words.map((word) => `<li>${word}</li>`).join('')}</ol>
<h2>To open it</h2>
<p>Bring ${some} people with their cards. On any computer, open the page <b>open-with-cards.html</b>, choose the newest file whose name begins with <b>handover</b>, and type the words. It works without internet, and nothing is sent anywhere.</p>
<h2>To look after it</h2>
<p>Keep this paper dry, and away from the other cards. Do not photograph it. When you can no longer keep it, give it to someone younger whom you trust, and write their name below. If a card is lost, or this page is full, ${some} of you can open the file and make a new set.</p>
<table>${['First kept by', 'then by', 'then by', 'then by', 'then by', 'then by', 'then by'].map((who) => `<tr><th>${who}</th><td></td><th>from the year</th><td class="year"></td></tr>`).join('')}</table>
<p class="tiny">If the page no longer works, a programmer can still open the file. The words follow the published standard SLIP-39, one group, no passphrase. ${some[0].toUpperCase()}${some.slice(1)} cards give 16 bytes. The SHA-256 of the text ${CARD_KEY_TEXT} followed by those bytes is the key. The file is one line of plain text, then AES-256-GCM data. That line, with its line ending, is the additional data, and it holds the nonce in base64. Inside is JSON with every table. Set ${keyId}, made ${longDate(madeAt)}.</p>
</section>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Cards</title><style>
@page{size:A5;margin:9mm 11mm}*{box-sizing:border-box}body{margin:0;color:#000;background:#fff;font:10pt/1.4 Georgia,'Times New Roman',serif}
section{break-after:page;max-width:126mm}section:last-child{break-after:auto}h1{font-size:20pt;font-weight:400;margin:0 0 2mm}h2{font-size:10pt;margin:3mm 0 0}p{margin:0 0 1.5mm}
.small{font-size:9pt}.tiny{font-size:7pt;line-height:1.3;margin-top:2.5mm}ol{columns:4;column-gap:3mm;margin:2mm 0;padding:2mm 0 2mm 6mm;border:solid #000;border-width:.3mm 0;font-size:10.5pt;line-height:1.8}
li::marker{font-size:7pt}table{width:100%;border-collapse:collapse;margin-top:1mm;font-size:8.5pt}th{font-weight:400;text-align:left;white-space:nowrap;padding:2.2mm 1mm 0 0;width:1%}td{border-bottom:.2mm solid #000}.year{width:16mm}
</style></head><body>${cards.map(page).join('\n')}</body></html>`;
}

/** Print without leaving the page, and without a file of the words on the disk. */
export function printCards(set: CardSet): Promise<void> {
  return new Promise((done) => {
    document.getElementById('cards-to-print')?.remove();
    const frame = document.createElement('iframe');
    frame.id = 'cards-to-print';
    frame.title = 'The cards';
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0';
    frame.srcdoc = cardsPaper(set);
    frame.addEventListener('load', () => { frame.contentWindow?.focus(); frame.contentWindow?.print(); done(); });
    document.body.append(frame);
  });
}

export const forgetPrintedCards = () => document.getElementById('cards-to-print')?.remove();

export function newKeyId(day: string): string {
  return `cards-${day}-${Array.from(crypto.getRandomValues(new Uint8Array(2)), (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

/** What went wrong with the words, for a person. `at` is which card, from one. */
export function cardTrouble(error: unknown, at?: number): string {
  const [code, detail] = String((error as Error)?.message ?? '').split(':');
  const card = at ? `Card ${at}` : 'A card';
  switch (code) {
    case 'card_word': return `${card}: “${detail}” is not one of the words. Look at the spelling.`;
    case 'card_length': return `${card} has ${detail} words here, and there should be 20.`;
    case 'card_mistyped': return `${card} has a wrong word, or two in the wrong order. Check it against the paper.`;
    case 'card_not_ours': return `${card} is not one of these cards.`;
    case 'cards_too_few': return `These need ${inWords(Number(detail))} different cards.`;
    case 'card_twice': return 'The same card is here twice.';
    case 'cards_of_different_sets': return 'These cards were made at different times and do not belong together. Look for the same date at the bottom of each.';
    case 'cards_do_not_fit': return 'These cards do not fit together. One of them has been changed.';
    default: return 'That did not work.';
  }
}
