/**
 * The story pipeline (backlog 2B.3). Runs on Creation (the Mac), where the
 * phone video or voice memo is. From one file it makes:
 *
 *   film:  720p H.264 MP4, a poster frame, WebVTT captions, a transcript
 *   voice: 128 kbps AAC M4A, WebVTT captions, a transcript
 *
 * and prints the `StoryMedia` record to paste into STORY_MEDIA in
 * data/v2/stories.ts, plus the R2 upload commands. Captions come from Whisper
 * when it is installed (`whisper` on the PATH); Adrian reads the transcript
 * before it ships. Nothing is uploaded by this script.
 *
 *   npx tsx scripts/v2/build-story.ts --in ~/Desktop/bench.mov --story the-mandala-series \
 *     --kind film --label "Adrian at the bench" [--out private/stories] [--poster-at 3]
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, extname, join, resolve } from 'node:path';

import type { StoryMedia, StoryMediaKind } from '../../data/v2/stories';

export interface StoryJob {
  input: string;
  storySlug: string;
  kind: StoryMediaKind;
  label: string;
  outDir: string;
  posterAt: number;
  version: number;
}

/** A stable id from the story and the source file name, e.g. the-mandala-series-bench-v1. */
export function storyMediaId(job: Pick<StoryJob, 'storySlug' | 'input' | 'version'>): string {
  const stem = basename(job.input, extname(job.input)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'clip';
  return `${job.storySlug}-${stem}-v${job.version}`;
}

/** R2 keys, never overwritten: a new cut gets a new version (-v2). */
export function mediaKeys(id: string, kind: StoryMediaKind) {
  const base = kind === 'film' ? `video/stories/${id}` : `audio/stories/${id}`;
  return {
    media: `${base}.${kind === 'film' ? 'mp4' : 'm4a'}`,
    captions: `${base}.vtt`,
    poster: kind === 'film' ? `stories/${id}-poster` : undefined,
  };
}

export function encodeArgs(job: StoryJob, output: string): string[] {
  if (job.kind === 'film') {
    return [
      '-y', '-i', job.input,
      '-vf', "scale='if(gt(iw,ih),-2,720)':'if(gt(iw,ih),720,-2)'",
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
      '-c:a', 'aac', '-b:a', '128k', '-ac', '2',
      '-movflags', '+faststart',
      output,
    ];
  }
  return ['-y', '-i', job.input, '-vn', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', output];
}

export function posterArgs(job: StoryJob, output: string): string[] {
  return ['-y', '-ss', String(job.posterAt), '-i', job.input, '-frames:v', '1', '-vf', 'scale=1600:-2', '-q:v', '3', output];
}

export function storyMediaRecord(job: StoryJob, durationSec: number, hasCaptions: boolean): StoryMedia {
  const id = storyMediaId(job);
  const keys = mediaKeys(id, job.kind);
  return {
    id,
    storySlug: job.storySlug,
    kind: job.kind,
    src: keys.media,
    ...(keys.poster ? { poster: keys.poster } : {}),
    ...(hasCaptions ? { captions: keys.captions } : {}),
    durationSec: Math.round(durationSec),
    label: job.label,
  };
}

/** Plain text from a WebVTT file, one cue per line, for Adrian to read. */
export function transcriptFromVtt(vtt: string): string {
  return vtt
    .split(/\r?\n\r?\n/)
    .map((block) => block.split(/\r?\n/).filter((l) => l && l !== 'WEBVTT' && !l.includes('-->') && !/^\d+$/.test(l)).join(' '))
    .filter(Boolean)
    .join('\n');
}

export function parseArgs(argv: string[]): StoryJob {
  const get = (name: string) => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const input = get('in');
  const storySlug = get('story');
  const kind = get('kind') as StoryMediaKind | undefined;
  const label = get('label');
  if (!input || !storySlug || (kind !== 'film' && kind !== 'voice') || !label) {
    throw new Error('Usage: build-story --in <file> --story <slug> --kind film|voice --label "<who>" [--out dir] [--poster-at s] [--version n]');
  }
  return {
    input: resolve(input),
    storySlug,
    kind,
    label,
    outDir: resolve(get('out') ?? 'private/stories'),
    posterAt: Number(get('poster-at') ?? 2),
    version: Number(get('version') ?? 1),
  };
}

function has(cmd: string): boolean {
  return spawnSync(cmd, ['--help'], { stdio: 'ignore' }).error === undefined;
}

function main() {
  const job = parseArgs(process.argv.slice(2));
  if (!existsSync(job.input)) throw new Error(`No file at ${job.input}`);
  const id = storyMediaId(job);
  const dir = join(job.outDir, id);
  mkdirSync(dir, { recursive: true });
  const keys = mediaKeys(id, job.kind);

  const mediaOut = join(dir, basename(keys.media));
  execFileSync('ffmpeg', encodeArgs(job, mediaOut), { stdio: 'inherit' });
  if (job.kind === 'film') execFileSync('ffmpeg', posterArgs(job, join(dir, `${id}-poster.jpg`)), { stdio: 'inherit' });

  const duration = Number(
    execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', mediaOut]).toString().trim(),
  );

  let captions = false;
  if (has('whisper')) {
    execFileSync('whisper', [mediaOut, '--model', 'small', '--language', 'en', '--output_format', 'vtt', '--output_dir', dir], { stdio: 'inherit' });
    const vttPath = join(dir, `${basename(mediaOut, extname(mediaOut))}.vtt`);
    if (existsSync(vttPath)) {
      captions = true;
      writeFileSync(join(dir, 'transcript.md'), `# ${job.label}\n\nRead this before it ships.\n\n${transcriptFromVtt(readFileSync(vttPath, 'utf8'))}\n`);
    }
  } else {
    console.warn('Whisper is not installed: no captions. Speech without captions cannot ship (check in tests/v2-stories.test.ts).');
  }

  const record = storyMediaRecord(job, duration, captions);
  console.log('\nAdd to STORY_MEDIA in data/v2/stories.ts:\n');
  console.log(JSON.stringify(record, null, 2));
  console.log('\nUpload (never overwrite; a new cut is --version 2):');
  console.log(`  npx wrangler r2 object put adrian-website-media/${keys.media} --file ${mediaOut} --remote`);
  if (captions) console.log(`  npx wrangler r2 object put adrian-website-media/${keys.captions} --file ${join(dir, basename(keys.captions))} --remote`);
  if (keys.poster) console.log(`  npx wrangler r2 object put adrian-website-media/image/${keys.poster} --file ${join(dir, `${id}-poster.jpg`)} --remote`);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) main();
