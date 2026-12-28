import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { OPENING_ATLAS, OPENING_CLOSE, OPENING_FIRST, OPENING_INVOCATION } from '../data/v2/openingWords';

const flat = (path: string) => readFileSync(path, 'utf8').replace(/^\s*>\s?/gm, '').replace(/\*+/g, '').replace(/\s+/g, ' ');

test('the words beside the first piece are the intro Adrian wrote on 28 December 2026, whole and in order', () => {
  assert.equal(
    OPENING_INVOCATION.lines.join(' '),
    "Every creation holds a meaning, however often they don't need to be explained. They express a feeling emerging from the depth of the mystery. If you give it space, you will feel it. Sometimes a shift, alignment, insight, a curiosity or wonder. In creation my mind leaves and I enter a current. Moving with a stream of inspiration, beyond thought. The thoughts come later, but the present is now, and it is found in every curve.",
  );
});

test('the words on love, the grid and what stays are his, from the four screens he wrote', () => {
  const doc = flat('todo/plans/collector-screen-wording.md');
  for (const line of [OPENING_ATLAS.his, OPENING_ATLAS.what, OPENING_CLOSE.head, OPENING_CLOSE.line]) assert.ok(doc.includes(line), line);
});

test('the first screen speaks to the person looking, in the line Adrian wrote on 28 December 2026', () => {
  assert.equal(OPENING_FIRST.feel, 'Art is the reminder, and you are the key.');
});
