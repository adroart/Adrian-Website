import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { STORIES } from '../data/generatedStories';
import { FULL_ARCHIVE } from '../data/mockData';
import { formatDuration, resolveStory, slotLabel, STORY_MEDIA, STORY_SCOPES, type StoryMedia } from '../data/v2/stories';

describe('v2 story slot (backlog 2B.2)', () => {
  it('scopes only stories that exist, each once', () => {
    const slugs = new Set(STORIES.map((s) => s.slug));
    for (const s of STORY_SCOPES) assert.ok(slugs.has(s.slug), `no story ${s.slug}`);
    assert.equal(new Set(STORY_SCOPES.map((s) => s.slug)).size, STORY_SCOPES.length);
    assert.equal(STORY_SCOPES.filter((s) => s.studio).length, 1, 'exactly one studio story');
  });

  it('quotes every lead line word for word from the story', () => {
    for (const scope of STORY_SCOPES) {
      const story = STORIES.find((s) => s.slug === scope.slug)!;
      const text = [story.excerpt, ...story.content].join(' ');
      assert.ok(text.includes(scope.line), `${scope.slug}: line is not in the story`);
      assert.doesNotMatch(scope.line, /[–—]/);
    }
  });

  it('gives every work in the catalogue a story', () => {
    for (const art of FULL_ARCHIVE) assert.ok(resolveStory(art, STORIES), `${art.id} has no story`);
  });

  it('serves each series with its own series story', () => {
    const cases: Array<[string, string]> = [
      ['Universal Language', 'the-universal-language'],
      ['Mandala', 'the-mandala-series'],
      ['Light Codes', 'light-codes'],
    ];
    for (const [series, slug] of cases) {
      const art = FULL_ARCHIVE.find((a) => a.series === series && !a.relatedStorySlug && !STORIES.some((s) => s.relatedArtifactId === a.id))!;
      const r = resolveStory(art, STORIES)!;
      assert.equal(r.story.slug, slug);
      assert.equal(r.reason, 'series');
      assert.match(slotLabel(r, r.story.readMinutes), new RegExp(`the ${series} series$`));
    }
  });

  it('prefers the work’s own link over its series', () => {
    const r = resolveStory({ id: 'X', series: 'Mandala', relatedStorySlug: 'ye-ming-zhu' }, STORIES)!;
    assert.equal(r.story.slug, 'ye-ming-zhu');
    assert.equal(r.reason, 'own');
  });

  it('falls back to the studio story', () => {
    const r = resolveStory({ id: 'X', series: undefined }, STORIES)!;
    assert.equal(r.story.slug, 'the-practice-creation');
    assert.equal(r.reason, 'studio');
  });

  it('puts a recording on every piece its story serves, and labels it by its real duration', () => {
    const film: StoryMedia = { id: 'f', storySlug: 'the-mandala-series', kind: 'film', src: 'video/x.mp4', captions: 'video/x.vtt', durationSec: 95, label: 'Adrian at the bench' };
    const mandalas = FULL_ARCHIVE.filter((a) => a.series === 'Mandala').slice(0, 5);
    for (const art of mandalas) {
      const r = resolveStory(art, STORIES, STORY_SCOPES, [film])!;
      if (r.reason !== 'series') continue;
      assert.equal(r.media[0]?.id, 'f');
      assert.match(slotLabel(r, 5), /^Watch · 1:35/);
    }
  });

  it('formats durations', () => {
    assert.equal(formatDuration(0), '0:00');
    assert.equal(formatDuration(65), '1:05');
    assert.equal(formatDuration(600), '10:00');
  });

  it('requires captions on every speech recording', () => {
    for (const m of STORY_MEDIA) assert.ok(m.captions, `${m.id} has no captions`);
  });
});
