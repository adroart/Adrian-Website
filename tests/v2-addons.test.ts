import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { addOnsFor, getAddOnSizeTier, getIlluminationTier, readAddOns } from '../utils/addOns';
import { inquiryHref, inquiryStateFromSearch } from '../utils/inquiryLink';

describe('crystals, frame and light: the live site\'s choices, shared with version 2', () => {
  it('keeps the live tiers', () => {
    assert.equal(getIlluminationTier('29 cm'), 'none');
    assert.equal(getIlluminationTier('58 cm'), 'medium');
    assert.equal(getIlluminationTier('90 cm'), 'large');
    assert.equal(getIlluminationTier('120 cm'), 'major');
    assert.equal(getAddOnSizeTier('29 cm'), 'small');
    assert.equal(getAddOnSizeTier('58 cm'), 'medium');
    assert.equal(getAddOnSizeTier('90 cm'), 'large');
  });
  it('offers light only from 30 cm, and only what a piece allows', () => {
    assert.deepEqual(addOnsFor({}, '29 cm').map((a) => a.key), ['crystals', 'woodFrame']);
    assert.deepEqual(addOnsFor({}, '58 cm').map((a) => [a.key, a.price]), [['crystals', 30], ['woodFrame', 65], ['illumination', 350]]);
    assert.deepEqual(addOnsFor({ availableAddOns: ['crystals'] }, '90 cm').map((a) => a.key), ['crystals']);
  });
  it('carries the choice in the address and prices it again from the catalogue', () => {
    const href = inquiryHref({ pieceId: 'UL-102', size: '58 cm', purchase: true, availability: 'Made to order', addOns: ['crystals', 'illumination'] });
    const s = inquiryStateFromSearch(href.slice(href.indexOf('?')))!;
    assert.deepEqual(s.addOns, ['Crystals (+$30)', 'Illumination (+$350)']);
    assert.equal(s.price, '$1,491');
    assert.deepEqual(readAddOns('crystals,price_hack,woodFrame'), ['crystals', 'woodFrame']);
  });
});
