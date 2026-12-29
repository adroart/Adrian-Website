import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { configFor, customMinCm, notHere, READY_IN, sizedAddOns, withExtras } from '../components/v2/buy/Configurator';
import { sizeCategoryFor } from '../components/v2/commission/Estimate';
import { inquiryStateFromSearch, withCard } from '../utils/inquiryLink';
import { smoothToward } from '../components/v2/foundation/globe/renderer';
import { customQuote, fitsSheet, TALK_FROM_USD } from '../data/v2/customPrice';
import { FULL_ARCHIVE } from '../data/mockData';
import { sizeChoicesFor } from '../data/v2/sizes';

const doorways = FULL_ARCHIVE.find((a) => a.id === 'UL-102')!;
const counted = [{ id: 'o1', artworkId: 'UL-102', size: '90 cm', status: 'available', dispatchRegion: 'Bali' }] as never;

describe('what the buying list may say (walk of 29 December 2026)', () => {
  const metamorphosis = FULL_ARCHIVE.find((a) => a.id === 'SIG-112')!;
  it('offers no priced frame, crystals or light when the size is not written down (S1)', () => {
    assert.deepEqual(sizedAddOns(metamorphosis, metamorphosis.dimensions ?? ''), []);
    assert.ok(sizedAddOns(doorways, '90 cm').length > 0);
  });
  it('never lists an original as made for you', () => {
    const { original, make } = notHere(doorways, sizeChoicesFor(doorways), []);
    assert.deepEqual(original.map((c) => c.size), ['90 cm']);
    assert.deepEqual(make.map((c) => c.size), ['29 cm', '58 cm', 'custom']);
  });
});

describe('H14: one configurator, buy this one or begin yours', () => {
  it('buys the actual counted piece, saying where it is', () => {
    const c = configFor(doorways, '90 cm', 150, counted, true);
    assert.equal(c.path, 'now');
    assert.equal(c.action, 'Buy this one');
    assert.equal(c.price, 3000);
    assert.equal(c.note, 'At a shop in Canggu, Bali');
  });
  it('begins a made size with its published price and promises no time (S14)', () => {
    const c = configFor(doorways, '29 cm', 150, counted, true);
    assert.equal(c.path, 'make');
    assert.equal(c.action, 'Begin yours');
    assert.equal(c.price, 295);
    assert.notEqual(c.note, READY_IN);
  });
  it('never calls a piece available without a counted original (S2)', () => {
    const c = configFor(doorways, '90 cm', 150, [], true);
    assert.notEqual(c.action, 'Buy this one');
  });
  it('a size of your own is a range from the piece\'s own prices, both sides named (H38)', () => {
    const c = configFor(doorways, 'custom', 120, counted, true);
    assert.equal(c.path, 'custom');
    assert.equal(c.label, '120 × 120 cm');
    assert.ok(c.price! > 5000 && c.priceTo! > c.price! * 1.2, `${c.price} to ${c.priceTo}`);
    const steps = [100, 105, 110, 115, 120].map((cm) => configFor(doorways, 'custom', cm, counted, true).price!);
    assert.deepEqual([...steps].sort((a, b) => a - b), steps);
    assert.ok(new Set(steps).size === 5);
  });
  it('past a sheet of plywood there is no figure: a call or a message, with the piece and size (H38)', () => {
    const c = configFor(doorways, 'custom', 150, counted, true);
    assert.equal(c.path, 'talk');
    assert.equal(c.price, null);
    assert.equal(c.priceTo, undefined);
    assert.equal(new URL(c.href!, 'https://x').searchParams.get('size'), '150 × 150 cm');
    assert.ok(fitsSheet(122, 244) && fitsSheet(244, 122) && !fitsSheet(123, 123) && !fitsSheet(50, 245));
  });
  it('extras count in both ends, and a range that reaches the point becomes a conversation (H38)', () => {
    const base = configFor(doorways, 'custom', 120, counted, true);
    const frame = sizedAddOns(doorways, '120 cm').find((a) => a.key === 'woodFrame')!;
    const w = withExtras(base, [frame]);
    assert.deepEqual([w.price, w.priceTo], [base.price! + frame.price, base.priceTo! + frame.price]);
    assert.match(w.href!, /&addons=woodFrame#conversation$/);
    const dear = withExtras({ ...base, priceTo: TALK_FROM_USD - 50 }, [frame]);
    assert.deepEqual([dear.path, dear.price, dear.priceTo], ['talk', null, undefined]);
  });
  it('a tall piece is priced and measured by both sides (H38)', () => {
    const tall = FULL_ARCHIVE.find((a) => a.title === 'Path of the Ordinary')!;
    const q = customQuote(tall, 90)!;
    assert.equal(q.heightCm, 141);
    assert.ok(q.range!.low >= (4000 * 90 * 141) / (76 * 119), 'its own rate is the higher one');
    assert.equal(customQuote(tall, 120)!.talk, true, 'about $10,000 by area, though it fits a sheet');
  });
  it('no range starts below the Doorways rate, and Light Codes show none (H38)', () => {
    const cheaper = FULL_ARCHIVE.find((a) => a.title.startsWith('Ease in This'))!;
    assert.deepEqual(customQuote(cheaper, 120)!.range, customQuote(doorways, 120)!.range);
    assert.equal(customQuote(FULL_ARCHIVE.find((a) => a.series === 'Light Codes')!, 90)!.range, null);
  });
  it('a listed size keeps its set price', () => {
    assert.deepEqual(customQuote(doorways, 58)!.range, { low: 1111, high: 1111 });
  });
  it('custom starts past the largest real size', () => {
    assert.ok(customMinCm(sizeChoicesFor(doorways)) > 90);
  });
});

describe('H39: stained is a second finish, about a quarter less', () => {
  const ease = FULL_ARCHIVE.find((a) => a.title.startsWith('Ease in This'))!;
  it('shows the prices he picked, for made sizes and a custom range', () => {
    assert.deepEqual(['29 cm', '58 cm', '90 cm'].map((s) => configFor(ease, s, 0, [], true, 'stained').price), [225, 825, 1875]);
    const c = configFor(doorways, 'custom', 100, [], true, 'stained');
    assert.deepEqual([c.price, c.priceTo], [2800, 3500]);
    assert.match(c.href!, /&finish=stained#conversation$/);
  });
  it('leaves an original as it is, and is not offered outside the Universal Language', () => {
    const o = configFor(doorways, '90 cm', 0, counted, true, 'stained');
    assert.deepEqual([o.price, o.finishes], [3000, undefined]);
    assert.ok(!configFor(FULL_ARCHIVE.find((a) => a.series === 'Mandala')!, 'custom', 90, [], true, 'stained').finishes);
  });
  it('arrives in the request with its price', () => {
    const href = configFor(ease, '58 cm', 0, [], true, 'stained').href!;
    const s = inquiryStateFromSearch(href.split('?')[1])!;
    assert.equal(s.price, '$825');
    assert.deepEqual(s.addOns, ['Finish: Stained, not painted']);
  });
});

describe('the globe glides (trial Atlas zoom)', () => {
  it('a spring reaches its goal without overshoot', () => {
    let x = 0;
    let v = 0;
    let peak = 0;
    for (let i = 0; i < 120; i += 1) {
      [x, v] = smoothToward(x, 1, v, 1 / 60, 0.2);
      peak = Math.max(peak, x);
    }
    assert.ok(Math.abs(x - 1) < 1e-3);
    assert.ok(peak <= 1 + 1e-6);
  });
});

it('the globe and the buying agree where a built piece is (Doorways at the shop in Canggu)', async () => {
  const { PUBLIC_VENUES } = await import('../data/v2/globe/venues');
  const { composeLights, focusIndex } = await import('../components/v2/foundation/globe/lights');
  const { placeWords } = await import('../components/v2/piece/PieceOnGlobe');
  const { WHERE_BUILT } = await import('../data/v2/builtSizes');
  const composed = composeLights([], false, PUBLIC_VENUES);
  const at = composed.lights[focusIndex(composed.lights, 'UL-102')];
  assert.equal(at.kind, 'venue');
  assert.equal(placeWords(at.kind, at.label), WHERE_BUILT['UL-102|90 cm']);
});

describe('J26: what was chosen on a piece arrives with the request', () => {
  it('starts the estimate from the chosen size', () => {
    assert.equal(sizeCategoryFor('150 cm'), 'statement');
    assert.equal(sizeCategoryFor('90 cm'), 'large');
    assert.equal(sizeCategoryFor('58 cm'), 'medium');
    assert.equal(sizeCategoryFor('29 cm'), 'small');
    assert.equal(sizeCategoryFor('120 × 80 cm'), 'statement');
    assert.equal(sizeCategoryFor('24"'), 'large');
    assert.equal(sizeCategoryFor(undefined), null);
  });
  it('keeps the card in the address when the link ends at the conversation', () => {
    assert.equal(withCard('/commission/personal?piece=UL-102#conversation', 48), '/commission/personal?piece=UL-102&from=mandalacodes&card=48#conversation');
  });
});
