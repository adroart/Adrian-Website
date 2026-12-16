import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { STORIES } from '../data/generatedStories';
import { activeStation, MAKING_LEAD, STAGES, STATIONS } from '../data/v2/making';

describe('v2 Coming into form (backlog 2I)', () => {
  it('has one station per stage, in order', () => {
    assert.deepEqual(STATIONS.map((s) => s.stage), [...STAGES]);
  });

  it('quotes Adrian word for word from the writing it names', () => {
    for (const { line, source } of [...STATIONS, MAKING_LEAD]) {
      if (source === 'adrian') continue;
      const story = STORIES.find((s) => s.slug === source);
      assert.ok(story, `no story ${source}`);
      assert.ok([story!.excerpt, ...story!.content].join(' ').includes(line), `"${line}" is not in ${source}`);
      assert.doesNotMatch(line, /[–—]/);
    }
  });

  it('follows the most visible station, and holds still when none is', () => {
    assert.equal(activeStation([0, 0.2, 0.9, 0.1, 0]), 2);
    assert.equal(activeStation([0, 0.5, 0.5, 0, 0]), 2, 'ties go forward');
    assert.equal(activeStation([0, 0, 0, 0, 0], 3), 3);
  });
});
