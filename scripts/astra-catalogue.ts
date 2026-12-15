/**
 * Astra catalogue sweep: batch inputs and the checker for Astra's answers.
 *
 *   npm run astra:batches            writes todo/astra/catalogue/batch-NN.input.json
 *   npm run astra:check -- <file>    checks one batch-NN.output.json against its input
 *
 * The brief Astra follows is todo/astra/catalogue-sweep.md. Astra only writes
 * output files. Nothing here changes the catalogue; a person merges accepted
 * rows by hand in a separate PR. See todo/plans/rebuild/agents.md.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { FULL_ARCHIVE, JEWELRY_GALLERY } from '../data/mockData.ts';
import { img } from '../utils/media.ts';

const SITE = 'https://adrianrasmussen.com';
export const BATCH_SIZE = 20;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'todo/astra/catalogue');

export const SCALES = ['small', 'medium', 'large', 'monumental', 'unclear'] as const;
export const LIGHT = ['yes', 'no', 'unclear'] as const;
export const GAPS = ['front', 'edge or side', 'detail', 'in-room scale', 'lit', 'back'] as const;
export const CONFIDENCE = ['high', 'medium', 'low'] as const;

export interface BatchItem {
  id: string;
  kind: 'work' | 'jewelry photo';
  title: string;
  series: string | null;
  year: string | null;
  dimensions: string | null;
  material: string | null;
  description: string | null;
  images: { imageId: string; url: string }[];
}

export interface OutputRow {
  id: string;
  heroImage: string;
  colors: string[];
  scale: (typeof SCALES)[number];
  builtInLight: (typeof LIGHT)[number];
  photoGaps: (typeof GAPS)[number][];
  altText: string | null;
  family: string;
  notes: string;
  confidence: (typeof CONFIDENCE)[number];
}

const url = (imageId: string) => `${SITE}${img(imageId, { w: 1200, format: 'jpg' })}`;

export function buildBatches(): BatchItem[][] {
  const works: BatchItem[] = FULL_ARCHIVE.map((art) => {
    const ids = [art.coverImage, ...art.images.filter((i) => i !== art.coverImage)];
    return {
      id: art.id,
      kind: 'work',
      title: art.title,
      series: art.series ?? null,
      year: art.year ?? null,
      dimensions: art.dimensions ?? null,
      material: art.material ?? null,
      description: art.description ?? null,
      images: ids.map((imageId) => ({ imageId, url: url(imageId) })),
    };
  });
  const batches: BatchItem[][] = [];
  for (let i = 0; i < works.length; i += BATCH_SIZE) batches.push(works.slice(i, i + BATCH_SIZE));
  const jewelry: BatchItem[] = Object.entries(JEWELRY_GALLERY).flatMap(([group, ids]) =>
    ids.map((imageId) => ({
      id: imageId,
      kind: 'jewelry photo' as const,
      title: `Jewelry photo (${group})`,
      series: null,
      year: null,
      dimensions: null,
      material: null,
      description: null,
      images: [{ imageId, url: url(imageId) }],
    })),
  );
  batches.push(jewelry);
  return batches;
}

function isUniversalLanguage(id: string): boolean {
  return FULL_ARCHIVE.find((art) => art.id === id)?.series === 'Universal Language';
}

/** Returns a list of problems. Empty means the batch can go to Adrian. */
export function checkBatch(input: BatchItem[], output: unknown): string[] {
  const problems: string[] = [];
  if (!Array.isArray(output)) return ['output is not a JSON array'];
  const byId = new Map(input.map((item) => [item.id, item]));
  const seen = new Set<string>();
  for (const [index, raw] of output.entries()) {
    const row = raw as Partial<OutputRow>;
    const at = `row ${index} (${row?.id ?? 'no id'})`;
    if (!row || typeof row !== 'object') { problems.push(`${at}: not an object`); continue; }
    const item = typeof row.id === 'string' ? byId.get(row.id) : undefined;
    if (!item) { problems.push(`${at}: id is not in this batch`); continue; }
    if (seen.has(item.id)) problems.push(`${at}: id appears twice`);
    seen.add(item.id);
    if (!item.images.some((image) => image.imageId === row.heroImage)) problems.push(`${at}: heroImage is not one of its images`);
    if (!Array.isArray(row.colors) || row.colors.length < 1 || row.colors.length > 5
      || row.colors.some((c) => typeof c !== 'string' || !c.trim())) problems.push(`${at}: colors must be 1 to 5 plain words`);
    if (!SCALES.includes(row.scale as never)) problems.push(`${at}: scale must be one of ${SCALES.join(', ')}`);
    if (!LIGHT.includes(row.builtInLight as never)) problems.push(`${at}: builtInLight must be one of ${LIGHT.join(', ')}`);
    if (!Array.isArray(row.photoGaps) || row.photoGaps.some((g) => !GAPS.includes(g as never))) problems.push(`${at}: photoGaps must use ${GAPS.join(', ')}`);
    if (!CONFIDENCE.includes(row.confidence as never)) problems.push(`${at}: confidence must be one of ${CONFIDENCE.join(', ')}`);
    if (typeof row.family !== 'string' || !row.family.trim()) problems.push(`${at}: family is empty`);
    if (typeof row.notes !== 'string') problems.push(`${at}: notes must be a string`);
    if (isUniversalLanguage(item.id)) {
      if (row.altText !== null) problems.push(`${at}: Universal Language alt text is set by the site, leave altText null`);
    } else if (typeof row.altText !== 'string' || row.altText.trim().length < 20 || row.altText.length > 250) {
      problems.push(`${at}: altText must be 20 to 250 characters`);
    }
    const text = [row.altText ?? '', row.family ?? '', row.notes ?? '', ...(row.colors ?? [])].join(' ');
    if (/wall art/i.test(text)) problems.push(`${at}: uses "wall art"`);
    if (/[—–]/.test(text)) problems.push(`${at}: uses an em or en dash`);
    if (/oracle/i.test(row.altText ?? '')) problems.push(`${at}: alt text mentions oracle`);
  }
  for (const item of input) if (!seen.has(item.id)) problems.push(`${item.id}: missing from output`);
  return problems;
}

function main() {
  const [command, file] = process.argv.slice(2);
  if (command === 'batches') {
    mkdirSync(OUT_DIR, { recursive: true });
    const batches = buildBatches();
    batches.forEach((batch, i) => {
      const name = `batch-${String(i + 1).padStart(2, '0')}.input.json`;
      writeFileSync(join(OUT_DIR, name), `${JSON.stringify(batch, null, 2)}\n`);
    });
    console.log(`wrote ${batches.length} batches to ${OUT_DIR}`);
    return;
  }
  if (command === 'check' && file) {
    const inputPath = join(dirname(file), basename(file).replace('.output.json', '.input.json'));
    const input = JSON.parse(readFileSync(inputPath, 'utf8')) as BatchItem[];
    const problems = checkBatch(input, JSON.parse(readFileSync(file, 'utf8')));
    if (problems.length) {
      console.error(`${problems.length} problem(s) in ${file}:\n- ${problems.join('\n- ')}`);
      process.exit(1);
    }
    console.log(`${file}: ${input.length} rows pass`);
    return;
  }
  console.error('usage: astra-catalogue.ts batches | check <batch-NN.output.json>');
  process.exit(2);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
