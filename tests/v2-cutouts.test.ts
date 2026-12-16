import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import sharp from 'sharp';

import { FULL_ARCHIVE } from '../data/mockData';
import { CUTOUTS } from '../data/v2/cutouts';
import { physicalFor } from '../data/v2/experience';
import { ONE_SIZE } from '../utils/originals';

/** Recorded square or otherwise off from the photograph; the piece is fitted inside its recorded box. */
const RECORD_DIFFERS = new Set(['SIG-101', 'MAN-022', 'MAN-023', 'MAN-030', 'MAN-031']);

describe('v2 cut-outs for rooms', () => {
  it('lists every file once and only works that exist', () => {
    const files = readdirSync('public/v2/cutouts').map((f) => f.replace('.webp', '')).sort();
    assert.deepEqual(Object.keys(CUTOUTS).sort(), files);
    for (const [id, src] of Object.entries(CUTOUTS)) {
      assert.ok(FULL_ARCHIVE.some((a) => a.id === id), id);
      assert.ok(existsSync(`public${src}`), src);
    }
  });

  it('gives each piece a box of its own shape, so it is never drawn small inside a sideways one', async () => {
    for (const [id, src] of Object.entries(CUTOUTS)) {
      const p = physicalFor(FULL_ARCHIVE.find((a) => a.id === id)!, ONE_SIZE);
      if (!p || RECORD_DIFFERS.has(id)) continue;
      const { width = 0, height = 1 } = await sharp(`public${src}`).metadata();
      const off = Math.abs(p.widthCm / p.heightCm / (width / height) - 1);
      assert.ok(off < 0.08, `${id}: box ${p.widthCm} by ${p.heightCm}, picture ${width} by ${height}`);
    }
  });
});
