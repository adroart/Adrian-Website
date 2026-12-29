import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { configFor, customMinCm, notHere, READY_IN, sizedAddOns } from '../components/v2/buy/Configurator';
import { sizeCategoryFor } from '../components/v2/commission/Estimate';
import { withCard } from '../utils/inquiryLink';
import { smoothToward } from '../components/v2/foundation/globe/renderer';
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
  it('custom begins the commission at the chosen size, with no guessed price', () => {
    const c = configFor(doorways, 'custom', 150, counted, true);
    assert.equal(c.path, 'custom');
    assert.equal(c.price, null);
    assert.equal(c.href, '/commission/personal?piece=UL-102&size=150+cm#conversation');
  });
  it('custom starts past the largest real size', () => {
    assert.ok(customMinCm(sizeChoicesFor(doorways)) > 90);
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
