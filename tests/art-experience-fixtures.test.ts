import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { FULL_ARCHIVE } from '../data/mockData.ts';
import {
  ALL_FIXTURE_DESIGNS,
  ALL_FIXTURE_ORIGINALS,
  FIXTURE_UL48,
  FIXTURE_UL48_ORIGINALS,
} from './fixtures/artExperience.ts';

const root = new URL('..', import.meta.url).pathname;

function filesUnder(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...filesUnder(path));
    else if (/\.(ts|tsx|js|mjs)$/.test(name)) out.push(path);
  }
  return out;
}

describe('art experience fixtures (B0)', () => {
  it('uses only FIXTURE- ids that cannot collide with the catalogue', () => {
    const catalogueIds = new Set(FULL_ARCHIVE.map((art) => art.id));
    for (const record of [...ALL_FIXTURE_DESIGNS, ...ALL_FIXTURE_ORIGINALS]) {
      assert.match(record.id, /^FIXTURE-/);
      assert.equal(catalogueIds.has(record.id), false, `${record.id} collides with the catalogue`);
    }
  });

  it('is never imported by app code', () => {
    for (const dir of ['components', 'functions', 'data', 'utils', 'hooks', 'lib', 'src']) {
      for (const file of filesUnder(join(root, dir))) {
        assert.equal(
          /fixtures\/artExperience/.test(readFileSync(file, 'utf8')),
          false,
          `${file} imports the synthetic fixtures`,
        );
      }
    }
    for (const file of ['App.tsx', 'index.tsx']) {
      assert.equal(/fixtures\/artExperience/.test(readFileSync(join(root, file), 'utf8')), false);
    }
  });

  it('models fixture B as the plan describes: one available 90 cm original, one placed and collected', () => {
    const ready = FIXTURE_UL48_ORIGINALS.filter((o) => o.status === 'available');
    assert.deepEqual(ready.map((o) => [o.id, o.size, o.publicCity]), [['FIXTURE-UL48-ready', '90 cm', null]]);
    const placed = FIXTURE_UL48_ORIGINALS.find((o) => o.id === 'FIXTURE-UL48-placed');
    assert.equal(placed?.status, 'collected');
    assert.notEqual(placed?.publicCity, null);
    assert.deepEqual(
      FIXTURE_UL48.variants.filter((v) => v.mode === 'made_to_order').map((v) => v.size),
      ['29 cm', '58 cm'],
    );
  });

  it('never gives an available or uncollected original a public city', () => {
    for (const original of ALL_FIXTURE_ORIGINALS) {
      if (original.publicCity) assert.equal(original.status, 'collected', original.id);
    }
  });

  it('borrows its shape from the real UL-102 record, which still has the three sizes', () => {
    const ul102 = FULL_ARCHIVE.find((art) => art.id === FIXTURE_UL48.modelledOn);
    assert.ok(ul102, 'UL-102 left the catalogue; re-check fixture B');
    assert.deepEqual(ul102.sizeVariants?.map((v) => v.size), ['29 cm', '58 cm', '90 cm']);
  });
});
