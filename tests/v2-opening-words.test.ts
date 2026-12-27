import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { ABOUT_SECTIONS } from '../data/v2/about';
import { OPENING_ATLAS, OPENING_CLOSE, OPENING_FIRST, OPENING_INVOCATION } from '../data/v2/openingWords';

const flat = (path: string) => readFileSync(path, 'utf8').replace(/^\s*>\s?/gm, '').replace(/\*+/g, '').replace(/\s+/g, ' ');

test('the words beside the first piece are Adrian\'s own, from what he has published', () => {
  const published = flat('content/stories/the-mandala-series.md') + ABOUT_SECTIONS.flatMap((s) => s.paragraphs).join(' ');
  for (const line of OPENING_INVOCATION.lines) assert.ok(published.includes(line), line);
});

test('the words on love, the grid and what stays are his, from the four screens he wrote', () => {
  const doc = flat('todo/plans/collector-screen-wording.md');
  for (const line of [OPENING_ATLAS.his, OPENING_ATLAS.what, OPENING_CLOSE.head, OPENING_CLOSE.line]) assert.ok(doc.includes(line), line);
});

test('the line to the person looking is his, from the live home page', () => {
  assert.ok(flat('components/Home.tsx').includes(OPENING_FIRST.feel));
});
