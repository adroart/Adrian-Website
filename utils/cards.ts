/**
 * Cards that open the handover file together (canon/system/permanence.md).
 *
 * A fresh secret is split so that any `needed` of `count` cards give it back,
 * and fewer say nothing at all about it. The words follow SLIP-39, a published
 * standard (one group, no passphrase), so a card can still be read with someone
 * else's program when ours no longer runs. tests/cards.test.ts reads cards made
 * by the standard's own reference program.
 *
 * Web Crypto only: the same code runs in the studio, in Node, and in the
 * offline page (scripts/copies/cards-opener.ts).
 */
import { CARD_WORDS } from './cardWords';

export const CARD_LENGTH = 20;
export const MOST_CARDS = 9;
/** The key of the file is SHA-256 of this text followed by the 16 secret bytes. Printed on every card. */
export const CARD_KEY_TEXT = 'adrian-rasmussen-handover';

const DIGEST_AT = 254;
const SECRET_AT = 255;
const encoder = new TextEncoder();
const buffer = (bytes: Uint8Array) => bytes as unknown as BufferSource;
const random = (length: number) => crypto.getRandomValues(new Uint8Array(length));
const join = (...parts: Uint8Array[]) => Uint8Array.from(parts.flatMap((p) => [...p]));

/** `value` is the part of the sealed secret this card carries. */
export type Card = { set: number; extendable: boolean; rounds: number; index: number; needed: number; value: Uint8Array };
type Point = { x: number; y: Uint8Array };

/* ── the field the sharing works in ─────────────────────────────────── */

const EXP: number[] = [];
const LOG: number[] = [];
for (let i = 0, n = 1; i < 255; i += 1) {
  EXP[i] = n;
  LOG[n] = i;
  n = (n << 1) ^ n;
  if (n & 0x100) n ^= 0x11b;
}

function valueAt(points: Point[], x: number): Uint8Array {
  const known = points.find((p) => p.x === x);
  if (known) return known.y;
  const all = points.reduce((sum, p) => sum + LOG[p.x ^ x], 0);
  const out = new Uint8Array(points[0].y.length);
  for (const p of points) {
    const others = points.reduce((sum, o) => sum + (o.x === p.x ? 0 : LOG[p.x ^ o.x]), 0);
    const share = (((all - LOG[p.x ^ x] - others) % 255) + 255) % 255;
    p.y.forEach((byte, i) => { if (byte) out[i] ^= EXP[(LOG[byte] + share) % 255]; });
  }
  return out;
}

async function digest(rest: Uint8Array, secret: Uint8Array) {
  const key = await crypto.subtle.importKey('raw', buffer(rest), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, buffer(secret))).slice(0, 4);
}

/* ── the standard's own wrapping of the secret ──────────────────────── */

async function wrap(secret: Uint8Array, card: Pick<Card, 'set' | 'extendable' | 'rounds'>, turns: number[]) {
  const half = secret.length / 2;
  let left = secret.slice(0, half);
  let right = secret.slice(half);
  const salt = card.extendable ? new Uint8Array() : join(encoder.encode('shamir'), Uint8Array.of(card.set >> 8, card.set & 255));
  for (const turn of turns) {
    const key = await crypto.subtle.importKey('raw', buffer(Uint8Array.of(turn)), 'PBKDF2', false, ['deriveBits']);
    const mask = new Uint8Array(await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: buffer(join(salt, right)), iterations: 2500 * 2 ** card.rounds }, key, half * 8,
    ));
    [left, right] = [right, left.map((byte, i) => byte ^ mask[i])];
  }
  return join(right, left);
}

/* ── words ──────────────────────────────────────────────────────────── */

const bits = (value: number, length: number) => value.toString(2).padStart(length, '0');
const toNumbers = (text: string) => text.match(/.{10}/g)!.map((ten) => parseInt(ten, 2));
const CHECK = [0xe0e040, 0x1c1c080, 0x3838100, 0x7070200, 0xe0e0009, 0x1c0c2412, 0x38086c24, 0x3090fc48, 0x21b1f890, 0x3f3f120];

function remainder(extendable: boolean, numbers: number[]) {
  let sum = 1;
  for (const n of [...encoder.encode(extendable ? 'shamir_extendable' : 'shamir'), ...numbers]) {
    const top = sum >> 20;
    sum = ((sum & 0xfffff) << 10) ^ n;
    CHECK.forEach((part, i) => { if ((top >> i) & 1) sum ^= part; });
  }
  return sum;
}

function writeCard(card: Card): string[] {
  const numbers = toNumbers([
    bits(card.set, 15), card.extendable ? '1' : '0', bits(card.rounds, 4),
    bits(0, 12), bits(card.index, 4), bits(card.needed - 1, 4), // the first twelve: one group of one
    '00', ...[...card.value].map((byte) => bits(byte, 8)),
  ].join(''));
  const sum = remainder(card.extendable, [...numbers, 0, 0, 0]) ^ 1;
  return [...numbers, sum >> 20, (sum >> 10) & 1023, sum & 1023].map((n) => CARD_WORDS[n]);
}

/** Read one card. Capitals, commas and line breaks do not matter, and four letters are enough for any word. */
export function readCard(text: string): Card {
  const typed = text.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const numbers = typed.map((word) => {
    const at = CARD_WORDS.findIndex((w) => w === word || (word.length >= 4 && w.slice(0, 4) === word.slice(0, 4) && w.startsWith(word)));
    if (at < 0) throw new Error(`card_word:${word}`);
    return at;
  });
  if (numbers.length !== CARD_LENGTH) throw new Error(`card_length:${numbers.length}`);
  const all = numbers.map((n) => bits(n, 10)).join('');
  const part = (from: number, length: number) => parseInt(all.slice(from, from + length), 2);
  const extendable = all[15] === '1';
  if (remainder(extendable, numbers) !== 1) throw new Error('card_mistyped');
  if (part(20, 12) !== 0 || part(40, 2) !== 0) throw new Error('card_not_ours');
  return {
    set: part(0, 15), extendable, rounds: part(16, 4), index: part(32, 4), needed: part(36, 4) + 1,
    value: Uint8Array.from({ length: 16 }, (_, i) => part(42 + i * 8, 8)),
  };
}

/* ── making and joining ─────────────────────────────────────────────── */

async function keyFrom(secret: Uint8Array) {
  const hash = await crypto.subtle.digest('SHA-256', buffer(join(encoder.encode(CARD_KEY_TEXT), secret)));
  return btoa(String.fromCharCode(...new Uint8Array(hash)));
}

/** New cards and the file key they open. Nothing is kept: the caller locks with the key and prints the cards. */
export async function makeCards({ count, needed }: { count: number; needed: number }): Promise<{ key: string; cards: string[][] }> {
  if (!Number.isInteger(count) || !Number.isInteger(needed) || needed < 2 || count <= needed || count > MOST_CARDS) throw new Error('cards_count');
  const secret = random(16);
  const [high, low] = random(2);
  const about = { set: ((high << 8) | low) & 0x7fff, extendable: true, rounds: 1 };
  const sealed = await wrap(secret, about, [0, 1, 2, 3]);
  const rest = random(12);
  const points: Point[] = Array.from({ length: needed - 2 }, (_, x) => ({ x, y: random(16) }));
  const base = [...points, { x: DIGEST_AT, y: join(await digest(rest, sealed), rest) }, { x: SECRET_AT, y: sealed }];
  const cards = Array.from({ length: count }, (_, index) => writeCard({ ...about, index, needed, value: valueAt(base, index) }));
  return { key: await keyFrom(secret), cards };
}

/** The 16 secret bytes, from enough cards of one set. */
export async function joinCards(cards: Card[]): Promise<Uint8Array> {
  const [first] = cards;
  if (!first) throw new Error('cards_too_few:2');
  if (cards.some((c) => c.set !== first.set || c.needed !== first.needed || c.extendable !== first.extendable || c.rounds !== first.rounds)) {
    throw new Error('cards_of_different_sets');
  }
  const different = cards.filter((c, i) => cards.findIndex((o) => o.index === c.index) === i);
  if (different.length < first.needed) throw new Error(different.length < cards.length ? 'card_twice' : `cards_too_few:${first.needed}`);
  const points = different.slice(0, first.needed).map((c) => ({ x: c.index, y: c.value }));
  const sealed = valueAt(points, SECRET_AT);
  if (first.needed > 1) {
    const proof = valueAt(points, DIGEST_AT);
    const expected = await digest(proof.slice(4), sealed);
    if (expected.some((byte, i) => byte !== proof[i])) throw new Error('cards_do_not_fit');
  }
  return wrap(sealed, first, [3, 2, 1, 0]);
}

export async function keyFromCards(texts: string[]): Promise<string> {
  return keyFrom(await joinCards(texts.map(readCard)));
}
