import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ASK_MAX,
  GUIDE_MAX,
  MORE_QUESTIONS,
  OWN_STARTERS,
  WHY_DOORS,
  WHY_KEY,
  extraGardenQuestionByKey,
  pieceQuestions,
} from '../utils/gardenPieceQuestions.ts';
import { GARDEN_QUESTIONS, OWN_QUESTION_MAX, askedGardenQuestions } from '../utils/gardenQuestions.ts';

const pieces = Array.from({ length: 64 }, (_, index) => pieceQuestions(index + 1));
const extras = [...pieces.flat(), ...MORE_QUESTIONS, ...WHY_DOORS.flatMap((door) => door.questions)];

describe('the garden questions beyond the twelve (G61)', () => {
  it('asks three of its own for each of the 64 pieces, one for each time', () => {
    for (const questions of pieces) {
      assert.deepEqual(questions.map((question) => question.time), ['past', 'present', 'future']);
    }
    assert.deepEqual(pieceQuestions(48).map((question) => question.key), ['ul48-past', 'ul48-present', 'ul48-future']);
    for (const none of [0, 65, null, undefined]) assert.deepEqual(pieceQuestions(none), []);
  });

  it('never repeats a question or a key, the twelve included', () => {
    const all = [...GARDEN_QUESTIONS, ...extras];
    assert.equal(new Set(all.map((question) => question.key)).size, all.length);
    assert.equal(new Set(all.map((question) => question.text)).size, all.length);
  });

  it('fits a phone, asks something, and uses no dashes or retired words', () => {
    for (const { text, guide = '', key } of extras) {
      assert.ok(text.length <= ASK_MAX, `${key} is ${text.length} long`);
      assert.ok(guide.length <= GUIDE_MAX, `${key} guide is ${guide.length} long`);
      assert.match(text, /\?/, key);
      assert.doesNotMatch(`${text} ${guide}`, /[\u2013\u2014]|\b(oracle|hexagram|keeper|steward|holder|intention)s?\b/i, key);
    }
    for (const starter of OWN_STARTERS) assert.ok(starter.length <= OWN_QUESTION_MAX);
  });

  it('opens the why from a question the garden still asks', () => {
    assert.ok(askedGardenQuestions().some((question) => question.key === WHY_KEY));
  });

  it('finds every question by its key and nothing else', () => {
    for (const question of extras) assert.equal(extraGardenQuestionByKey(question.key)?.text, question.text);
    for (const key of ['ul0-past', 'ul65-past', 'ul48-later', 'brought-home', '', null, 48]) {
      assert.equal(extraGardenQuestionByKey(key), null);
    }
  });
});
