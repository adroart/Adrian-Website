/**
 * The practice site has no picture store. Each work's own photograph stands in
 * from the repository, whole and in its true shape. A picture the repository
 * does not hold is left missing rather than replaced by another one.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { tsImport } from 'tsx/esm/api';
import { REPO } from './practice.mjs';

const { FULL_ARCHIVE } = await tsImport('../../data/mockData.ts', import.meta.url);
const photographs = new Map();
for (const work of FULL_ARCHIVE) {
  const file = path.join(REPO, 'todo/plans/rebuild/revamp-art', `${work.id}.jpg`);
  if (work.coverImage && existsSync(file)) photographs.set(work.coverImage, file);
}

export const missing = new Set();
export async function hang(context) {
  await context.route('**/media/**', (route) => {
    const key = decodeURIComponent(new URL(route.request().url()).pathname.replace('/media/image/', ''));
    const file = photographs.get(key);
    if (file) return route.fulfill({ body: readFileSync(file), contentType: 'image/jpeg' });
    missing.add(key);
    return route.abort();
  });
}
