import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { makePlaceholderKit, placeholderExperience, RING_CLOCKS } from '../data/v2/placeholderKit';

describe('v2 placeholder kit (backlog 0.2)', () => {
  it('gives identical files for the same seed, and different ones for another', () => {
    assert.deepEqual(makePlaceholderKit('kit'), makePlaceholderKit('kit'));
    assert.notDeepEqual(makePlaceholderKit('kit').files['day.svg'], makePlaceholderKit('other').files['day.svg']);
  });

  it('is a complete piece: layers, three lights, an eight frame ring, close ups, five stills, a story', () => {
    const { experience: e, files, story } = makePlaceholderKit('kit');
    assert.ok((e.layers?.stack.length ?? 0) >= 5);
    assert.ok(e.light?.moods.day && e.light.moods.evening && e.light.moods.lit);
    assert.equal(e.light?.ring?.length, 8);
    assert.deepEqual(e.light?.ring?.map((r) => r.clock), [...RING_CLOCKS]);
    assert.equal(e.closeups?.length, 3);
    assert.equal(Object.keys(e.layers!.stills).length, 5);
    assert.equal(e.storyIds?.[0], story.id);
    for (const src of [...Object.values(e.layers!.stills), ...e.layers!.stack.map((l) => l.image), ...e.light!.ring!.map((r) => r.src)]) {
      assert.ok(files[src.split('/').pop()!], `missing file for ${src}`);
    }
  });

  it('draws the word PLACEHOLDER into every picture', () => {
    for (const [name, svg] of Object.entries(makePlaceholderKit('kit').files)) assert.match(svg, /PLACEHOLDER/, name);
  });

  it('never renders off the preview', () => {
    assert.equal(placeholderExperience('kit', false), undefined);
    assert.ok(placeholderExperience('kit', true));
  });

  it('has no em or en dash', () => {
    for (const svg of Object.values(makePlaceholderKit('kit').files)) assert.doesNotMatch(svg, /[–—]/);
  });
});
