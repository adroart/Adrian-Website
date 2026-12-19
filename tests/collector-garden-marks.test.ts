import assert from 'node:assert/strict';
import test from 'node:test';
import { gardenTiers, gardenWarmth } from '../components/collector/garden';
import type { GardenLive } from '../components/collector/live';
import { askedGardenQuestions } from '../utils/gardenQuestions';

/* His three states per question (wording record §6): waiting, answered,
   answered-and-shining. The deck marks each from the real tier. */

const answer = (questionKey: string, tier: 'shine' | 'keep' | 'seal') => ({
  id: questionKey, questionKey, question: questionKey, body: 'words', tier,
  heirsMayShare: false, placedAt: '2026-12-19T00:00:00.000Z', shoneAt: null, yours: true,
});

function live(answers: ReturnType<typeof answer>[], dream: boolean): GardenLive {
  return {
    dreams: { status: 'ready', data: { keeperPieceId: 'kp-1', current: dream ? { body: 'a dream' } as never : null, history: [], markers: [] } },
    answers: { status: 'ready', data: { keeperPieceId: 'kp-1', holds: true, answers, questionsAnswered: answers.length } },
    editWindowOpen: false,
    place: async () => 'held',
    publishHistorical: async () => true,
  };
}

test('each answered slot carries where its words went; waiting slots carry nothing', () => {
  const [first, second] = askedGardenQuestions();
  const tiers = gardenTiers(live([answer(first.key, 'shine'), answer(second.key, 'seal')], true));
  assert.equal(tiers[0], 'shine', 'the dream: placing it is showing it');
  assert.equal(tiers[1], 'shine');
  assert.equal(tiers[2], 'seal');
  assert.ok(tiers.slice(3).every(tier => tier === null));
});

test('a live empty garden marks nothing, and never borrows the sample tiers', () => {
  assert.ok(gardenTiers(undefined, true).every(tier => tier === null));
  assert.ok(gardenTiers(live([], false)).every(tier => tier === null));
});

test('the garden light warms with each answer, soft-capped, never full and never dark', () => {
  let last = gardenWarmth(0);
  assert.ok(last > 0, 'an empty garden still has a light');
  for (let n = 1; n <= 20; n += 1) {
    const next = gardenWarmth(n);
    assert.ok(next > last);
    assert.ok(next < 1);
    last = next;
  }
});
