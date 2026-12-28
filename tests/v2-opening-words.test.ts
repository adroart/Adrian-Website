import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ATLAS_LINES, OPENING_ATLAS, OPENING_CLOSE, OPENING_FIRST, OPENING_INVOCATION } from '../data/v2/openingWords';

test('the words beside the first piece are the intro as Adrian spoke it, 13:07 UTC 28 December 2026', () => {
  assert.equal(
    OPENING_INVOCATION.lines.join(' '),
    'Every creation holds a meaning, with no need for an explanation. It expresses something else, which emerges from the depth of the Mystery. Give it space and you will feel it. A shift, curiosity, wonder. Through creation, my mind leaves and I enter a current found beyond thought. The thoughts come later. But the present is now. I find it in the contour of every curve.',
  );
});

test('the words over the globe and the last line are what Adrian wrote on 28 December 2026', () => {
  assert.equal(
    [OPENING_ATLAS.his, OPENING_ATLAS.what, OPENING_CLOSE].join(' '),
    'When you infuse your love into this art, its light shines brighter. The layers increase, and its meaning deepens. And your piece connects you to that as you feel it. It continuously reminds you of what it contains, and one day when we leave this planet, our love is still found, as one of the many layers of this artwork. Honor the past, live in the present, and create for the future.',
  );
});

test('the first screen speaks to the person looking, in the line Adrian wrote on 28 December 2026', () => {
  assert.equal(OPENING_FIRST.feel, 'Art is the door and you are the key.');
});

test('the Atlas is broken down in the three lines Adrian gave on 28 December 2026', () => {
  assert.deepEqual(ATLAS_LINES, ['All creations live here.', 'Each piece is one light of many.', 'Together we light up the planet.']);
});
