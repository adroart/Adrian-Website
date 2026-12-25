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

/**
 * Objects stand on a table. Their one recorded measurement is across the
 * stand, so there is no wall box for their picture to match. The test below
 * fails if one is ever given a box, so this exception cannot hide a wrong shape.
 */
const isObject = (id: string) => FULL_ARCHIVE.find((a) => a.id === id)?.category === 'Objects';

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
      if (isObject(id)) continue;
      const p = physicalFor(FULL_ARCHIVE.find((a) => a.id === id)!, ONE_SIZE);
      if (!p || RECORD_DIFFERS.has(id)) continue;
      const { width = 0, height = 1 } = await sharp(`public${src}`).metadata();
      const off = Math.abs(p.widthCm / p.heightCm / (width / height) - 1);
      assert.ok(off < 0.08, `${id}: box ${p.widthCm} by ${p.heightCm}, picture ${width} by ${height}`);
    }
  });

  it('skips the shape check only for objects, and only while they have no wall box', () => {
    const objects = Object.keys(CUTOUTS).filter(isObject);
    assert.equal(objects.length, 21);
    for (const id of objects) assert.equal(physicalFor(FULL_ARCHIVE.find((a) => a.id === id)!, ONE_SIZE), null, id);
  });

  it('leaves no white around an object (A33), in the full file and the small one', async () => {
    for (const id of Object.keys(CUTOUTS).filter(isObject)) {
      for (const folder of ['cutouts', 'cutouts-small', 'cutouts-tiny']) {
        const { data, info } = await sharp(`public/v2/${folder}/${id}.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        const alpha = (x: number, y: number) => data[(y * info.width + x) * 4 + 3];
        for (const [x, y] of [[0, 0], [info.width - 1, 0], [0, info.height - 1], [info.width - 1, info.height - 1]]) {
          assert.equal(alpha(x, y), 0, `${folder}/${id}: corner ${x},${y} is not clear`);
        }
      }
    }
  });
});
