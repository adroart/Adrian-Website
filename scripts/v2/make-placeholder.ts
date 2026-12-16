/**
 * Writes the placeholder kit for one seed (backlog ticket 0.2).
 *   npx tsx scripts/v2/make-placeholder.ts [seed] [out-dir]
 * Defaults: seed "kit", out-dir public/v2-placeholder/<seed>. The same seed
 * always writes identical files. The folder is for the v2 preview only.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makePlaceholderKit } from '../../data/v2/placeholderKit';

const seed = process.argv[2] ?? 'kit';
const out = process.argv[3] ?? join('public', 'v2-placeholder', seed);
const kit = makePlaceholderKit(seed);
mkdirSync(out, { recursive: true });
for (const [name, svg] of Object.entries(kit.files)) writeFileSync(join(out, name), svg);
writeFileSync(join(out, 'experience.json'), `${JSON.stringify({ experience: kit.experience, story: kit.story }, null, 2)}\n`);
console.log(`Wrote ${Object.keys(kit.files).length + 1} files to ${out}`);
