import assert from 'node:assert/strict';
import { test } from 'node:test';

import { OPENING_ATLAS, OPENING_CLOSE, OPENING_FIRST, OPENING_INVOCATION } from '../data/v2/openingWords';

test('the words beside the first piece are the intro Adrian wrote on 28 December 2026, whole and in order', () => {
  assert.equal(
    OPENING_INVOCATION.lines.join(' '),
    "Every creation holds a meaning, however often they don't need to be explained. They express a feeling emerging from the depth of the mystery. If you give it space, you will feel it. Sometimes a shift, alignment, insight, a curiosity or wonder. In creation my mind leaves and I enter a current. Moving with a stream of inspiration, beyond thought. The thoughts come later, but the present is now, and it is found in every curve.",
  );
});

test('the words over the globe and the last line are what Adrian wrote on 28 December 2026', () => {
  assert.equal(
    [OPENING_ATLAS.his, OPENING_ATLAS.what, OPENING_CLOSE].join(' '),
    'When you infuse your love into this art, its light shines brighter. The layers increase, and its meaning deepens. And your piece connects you to that as you feel it. It continuously reminds you of what it contains, and one day when we leave this planet, our love is still found, as one of the many layers of this artwork. Honor the past, live in the present, and create for the future.',
  );
});

test('the first screen speaks to the person looking, in the line Adrian wrote on 28 December 2026', () => {
  assert.equal(OPENING_FIRST.feel, 'Art is the reminder, and you are the key.');
});
