import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ALWAYS_ASKED, GARDEN_GROUPS, GARDEN_PLACEMENTS, questionsForPiece } from '../utils/gardenGroups.ts';
import { ASK_MAX, GUIDE_MAX } from '../utils/gardenPieceQuestions.ts';
import { GARDEN_QUESTIONS, askedGardenQuestions } from '../utils/gardenQuestions.ts';

const keys = (...args: Parameters<typeof questionsForPiece>) => questionsForPiece(...args).map((q) => q.key);
const twelve = askedGardenQuestions().map((q) => q.key);

describe('the garden asks the groups placed on a piece (G66)', () => {
  it('asks the twelve, then the card, where nothing is placed', () => {
    assert.deepEqual(keys('none', null), twelve);
    assert.deepEqual(keys('none', 48), [...twelve, 'ul48-past', 'ul48-present', 'ul48-future']);
    assert.deepEqual(keys('none', null, { items: ['s:the-resonant-grid'], skip: [] }), twelve);
  });

  it('asks the connection, the card and the placed groups, each question once', () => {
    const got = keys('x', 48, { items: ['g:fire', 'q:fi-1', 'q:ro-2', 'q:dream-family'], skip: ['fi-2', 'when-you-look'] });
    assert.deepEqual([...got].sort(), [...ALWAYS_ASKED, 'ul48-past', 'ul48-present', 'ul48-future', 'fi-1', 'fi-3', 'fi-4', 'fi-5', 'ro-2', 'dream-family'].sort());
    assert.equal(keys('x', 48, { items: ['g:fire'], skip: ['own'] }).some((key) => key.startsWith('ul48')), false);
  });

  it('only places groups and questions that exist', () => {
    const groups = new Set(['twelve', ...GARDEN_GROUPS.map((g) => g.id)]);
    const questions = new Set([...twelve, ...GARDEN_GROUPS.flatMap((g) => g.questions.map((q) => q.key))]);
    for (const [id, { items }] of Object.entries(GARDEN_PLACEMENTS)) {
      for (const item of items) {
        if (item.startsWith('g:')) assert.ok(groups.has(item.slice(2)), `${id} ${item}`);
        if (item.startsWith('q:')) assert.ok(questions.has(item.slice(2)), `${id} ${item}`);
      }
    }
  });

  it('never repeats a key, fits a phone, and uses no dashes', () => {
    const all = GARDEN_GROUPS.flatMap((g) => g.questions);
    const every = [...GARDEN_QUESTIONS, ...all].map((q) => q.key);
    assert.equal(new Set(every).size, every.length);
    for (const { key, text, guide = '' } of all) {
      assert.ok(text.length <= ASK_MAX, key);
      assert.ok(guide.length <= GUIDE_MAX, key);
      assert.doesNotMatch(`${text} ${guide}`, /[\u2013\u2014]/, key);
    }
  });
});
