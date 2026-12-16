import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { encodeArgs, mediaKeys, parseArgs, posterArgs, storyMediaId, storyMediaRecord, transcriptFromVtt } from '../scripts/v2/build-story';
import { STORIES } from '../data/generatedStories';

describe('v2 story pipeline (backlog 2B.3)', () => {
  const job = parseArgs(['--in', '/x/Bench Talk.MOV', '--story', 'the-mandala-series', '--kind', 'film', '--label', 'Adrian at the bench']);

  it('names the clip by story and file, with a version, and never reuses a key', () => {
    assert.equal(storyMediaId(job), 'the-mandala-series-bench-talk-v1');
    assert.notEqual(mediaKeys(storyMediaId({ ...job, version: 2 }), 'film').media, mediaKeys(storyMediaId(job), 'film').media);
    assert.deepEqual(mediaKeys('a', 'voice'), { media: 'audio/stories/a.m4a', captions: 'audio/stories/a.vtt', poster: undefined });
  });

  it('encodes film at 720p H.264 with fast start, and voice as 128 kbps AAC', () => {
    const film = encodeArgs(job, 'o.mp4');
    assert.ok(film.includes('libx264') && film.includes('+faststart') && film.join(' ').includes('720'));
    const voice = encodeArgs({ ...job, kind: 'voice' }, 'o.m4a');
    assert.ok(voice.includes('-vn') && voice.includes('128k'));
    assert.deepEqual(posterArgs(job, 'p.jpg').slice(0, 3), ['-y', '-ss', '2']);
  });

  it('prints a record the story slot reads, for a story that exists', () => {
    const r = storyMediaRecord(job, 94.6, true);
    assert.equal(r.durationSec, 95);
    assert.equal(r.captions, 'video/stories/the-mandala-series-bench-talk-v1.vtt');
    assert.ok(STORIES.some((s) => s.slug === r.storySlug));
    assert.equal(storyMediaRecord(job, 10, false).captions, undefined);
  });

  it('refuses a job without its four parts', () => {
    assert.throws(() => parseArgs(['--in', 'x']));
    assert.throws(() => parseArgs(['--in', 'x', '--story', 's', '--kind', 'gif', '--label', 'l']));
  });

  it('reads captions into a plain transcript', () => {
    const vtt = 'WEBVTT\n\n00:00.000 --> 00:02.000\nI start with silence.\n\n00:02.000 --> 00:04.000\nThen the drawing.\n';
    assert.equal(transcriptFromVtt(vtt), 'I start with silence.\nThen the drawing.');
  });
});
