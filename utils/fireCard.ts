/**
 * The card a caretaker stands beside their piece so guests can feed its fire
 * (Adrian, 20 December 2026: "if they decide to display the QR by it, their
 * friends and family can really share their impact and feed the energy of
 * it"). Its code opens the piece's fire, /wall/<public code>, on the site's
 * own address. The plate on the back of the piece keeps its own permanent
 * code (/qr/<public code>, functions/qr/[number].js), untouched.
 *
 * Type only: the piece's name, one line, the code. Words drafted, not his yet.
 */
import QRCode from 'qrcode';

import { FIRE_CARD_INK as INK } from '../data/v2/fireCardInk';

const SITE = 'https://adrianrasmussen.com';
const PUBLIC_CODE = /^AR-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;

export const FIRE_CARD_WORDS = {
  eyebrow: 'Adrian Rasmussen',
  // Adrian, 00:42 to 00:44 UTC 23 December 2026 (G64): visitors never read "QR". The mark is the
  // gateway, the place it opens is the piece's hearth. Drafted lines; the names await his clear yes.
  line: 'This piece has a hearth',
  under: 'Open this gateway with your camera, and sit by its fire. Your words stay with it, always.',
};

/**
 * The address of a piece's fire. The printed card's QR carries `?here`: whoever
 * scans it is standing with the piece, and only they can feed it (Adrian, 00:31
 * UTC 23 December 2026: "If you are in the presence of a piece and it has a QR
 * there, you can feed its fire"). A shared link has no `?here`, so it reads the
 * fire without feeding it. The page drops `?here` from the address bar at once,
 * so a copied address never carries it.
 */
export function fireUrl(publicCode: string, { scanned = false } = {}): string {
  if (!PUBLIC_CODE.test(publicCode)) throw new Error('Invalid public code');
  return `${SITE}/wall/${publicCode}${scanned ? '?here' : ''}`;
}

function escapeXml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

/** A standing card, 100 by 140 mm, as one SVG: print it, fold it, set it beside the piece. */
export function fireCardSvg(publicCode: string, title: string): string {
  const url = fireUrl(publicCode, { scanned: true });
  const qr = QRCode.create(url, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  const parts: string[] = [];
  for (let y = 0; y < size; y += 1) {
    let x = 0;
    while (x < size) {
      if (!qr.modules.get(x, y)) { x += 1; continue; }
      const start = x;
      while (x < size && qr.modules.get(x, y)) x += 1;
      parts.push(`M${start} ${y}h${x - start}v1h-${x - start}z`);
    }
  }
  const box = 56; // mm the code takes on the card
  const scale = box / size;
  const name = escapeXml(title);
  // A long name steps down so it stays inside the card's margins.
  const nameSize = Math.min(8, 150 / Math.max(1, title.length));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="140mm" viewBox="0 0 100 140">
  <rect width="100" height="140" fill="${INK.paper}"/>
  <text x="50" y="18" text-anchor="middle" font-family="Karla, sans-serif" font-size="3" letter-spacing="0.6" fill="${INK.quiet}">${escapeXml(FIRE_CARD_WORDS.eyebrow.toUpperCase())}</text>
  <text x="50" y="32" text-anchor="middle" font-family="Cormorant Garamond, serif" font-size="${nameSize.toFixed(2)}" fill="${INK.ink}">${name}</text>
  <text x="50" y="44" text-anchor="middle" font-family="Cormorant Garamond, serif" font-style="italic" font-size="5.5" fill="${INK.ink}">${escapeXml(FIRE_CARD_WORDS.line)}</text>
  <g transform="translate(${50 - box / 2} 54) scale(${scale})"><path d="${parts.join('')}" fill="${INK.ink}"/></g>
  <text x="50" y="122" text-anchor="middle" font-family="Lora, serif" font-size="3" fill="${INK.quiet}">${escapeXml(FIRE_CARD_WORDS.under)}</text>
  <text x="50" y="131" text-anchor="middle" font-family="Karla, sans-serif" font-size="2.4" letter-spacing="0.3" fill="${INK.quiet}">${escapeXml(url.replace('https://', ''))}</text>
</svg>`;
}
