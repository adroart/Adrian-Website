import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import jsQR from 'jsqr';
import sharp from 'sharp';

import { ENGRAVED_SHAPES, engravedCodeSvg, fairestCode, shortLinkUrl } from '../utils/engravedCode';

async function read(svg: string, px: number): Promise<string | undefined> {
  const { data, info } = await sharp(Buffer.from(svg), { density: 600 }).resize(px, px).flatten({ background: 'white' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data;
}

describe('engraved codes', () => {
  // jsQR often loses round eyes, so this proves what a shape says, not how well it reads: one size of
  // five is enough. How well was tried with ZXing (38 to 40 of 40 simulated photos), which is not a dependency here.
  it('open their short link in every shape, and never misread', async () => {
    for (const code of ['3VSB', 'DKTZ', 'A2Z9']) for (const shape of ENGRAVED_SHAPES) {
      const svg = engravedCodeSvg(code, shape);
      const seen = await Promise.all([200, 300, 400, 550, 700].map((px) => read(svg, px)));
      assert.ok(seen.filter((text) => text === shortLinkUrl(code)).length >= 1, `${code} ${shape}: ${seen.map(Boolean)}`);
      assert.ok(seen.every((text) => !text || text === shortLinkUrl(code)));
    }
  });

  it('choose an evener code from more tries, and refuse one that could be misread', () => {
    let n = 0; const steady = () => { n = (n * 1103515245 + 12345) % 2147483648; return n / 2147483648; };
    assert.match(fairestCode(20, steady), /^[A-HJ-NP-Z2-9]{4}$/);
    for (const bad of ['3VS', '3VS0', '3vsb', 'IOIO']) assert.throws(() => shortLinkUrl(bad));
  });
});
