import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { GRID_WORDS } from '../data/v2/gridWords';
import { OPENING_ATLAS, OPENING_FIRST, OPENING_INVOCATION } from '../data/v2/openingWords';

const flat = (path: string) => readFileSync(path, 'utf8').replace(/^\s*>\s?/gm, '').replace(/\*+/g, '').replace(/\s+/g, ' ');

test('the words that bring people in are Adrian\'s own, from the four screens he wrote', () => {
  const doc = flat('todo/plans/collector-screen-wording.md');
  for (const { head, body } of OPENING_INVOCATION.lines) {
    assert.ok(doc.includes(head), head);
    assert.ok(doc.includes(body), body);
  }
  assert.ok(doc.includes(OPENING_ATLAS.what), OPENING_ATLAS.what);
});

test('the line to the person looking is his, from the settled words on the grid', () => {
  assert.ok(GRID_WORDS.pillar.includes(OPENING_FIRST.feel));
});
