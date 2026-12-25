import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { FULL_ARCHIVE } from '../data/mockData';
import { countInWords, originLine, ORIGIN_SENTENCE } from '../data/v2/originLine';

const ul = { series: 'Universal Language' };

describe('v2 origin line (rulings P13 to P15)', () => {
  it('counts Universal Language sizes in words: 50, 10 and 5', () => {
    assert.equal(originLine(ul, '29 cm'), `${ORIGIN_SENTENCE} One of fifty at this size.`);
    assert.equal(originLine(ul, '58 cm'), `${ORIGIN_SENTENCE} One of ten at this size.`);
    assert.equal(originLine(ul, '90 cm'), `${ORIGIN_SENTENCE} One of five at this size.`);
    assert.equal(originLine({ ...ul, editionNumber: 3 }, '58 cm'), `${ORIGIN_SENTENCE} The third of ten at this size.`);
    assert.equal(originLine({ ...ul, editionNumber: 11 }, '58 cm'), `${ORIGIN_SENTENCE} One of ten at this size.`, 'a number past the limit is ignored');
  });

  it('calls a mandala one of a kind, and a custom size simply an original', () => {
    assert.equal(originLine({ series: 'Mandala' }, 'one size'), `${ORIGIN_SENTENCE} One of a kind.`);
    assert.equal(originLine(ul, 'custom'), ORIGIN_SENTENCE);
  });

  it('counts a registered piece in words, never as an edition', () => {
    assert.equal(countInWords({ kind: 'unique', size: null, number: null }), 'One of a kind');
    assert.equal(countInWords({ kind: 'numbered', size: 10, number: 3 }), 'The third of ten');
    assert.equal(countInWords({ kind: 'numbered', size: null, number: 2 }), 'The second made');
    assert.equal(countInWords({ size: 50 }), 'One of fifty');
    assert.equal(countInWords({}), null);
  });

  it('never says edition, print or reproduction', () => {
    for (const a of FULL_ARCHIVE.slice(0, 200)) {
      for (const size of ['29 cm', '58 cm', '90 cm', 'one size']) assert.doesNotMatch(originLine(a, size), /edition|print|reproduction/i);
    }
  });
});
