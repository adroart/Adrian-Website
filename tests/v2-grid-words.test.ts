import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { GRID_MOMENTS, GRID_WORDS } from '../data/v2/gridWords.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// The settled document, with its line breaks, quote marks and bold folded away.
const doc = readFileSync(join(root, 'todo/plans/collector-screen-wording.md'), 'utf8')
  .replace(/^> ?/gm, '')
  .replace(/\*\*/g, '')
  .replace(/\s+/g, ' ');

describe('v2 piece page: the grid in Adrian\'s own words (P25)', () => {
  it('the pillar paragraph is word for word', () => {
    assert.ok(doc.includes(GRID_WORDS.pillar));
  });
  it('the kept line and its heading are word for word', () => {
    assert.ok(doc.includes(`${GRID_WORDS.heading}: ${GRID_WORDS.line.charAt(0).toLowerCase()}${GRID_WORDS.line.slice(1)}`));
  });
  it('the four pictures only cut from those words, never reword them', () => {
    const his = `${GRID_WORDS.line} ${GRID_WORDS.pillar}`.toLowerCase();
    const { title, ...lines } = GRID_MOMENTS;
    assert.ok(doc.includes(title));
    for (const line of Object.values(lines)) assert.ok(his.includes(line.toLowerCase()), line);
  });
});
