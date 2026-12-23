import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import jsQR from 'jsqr';
import sharp from 'sharp';

import { codeGrid, fairestCode, GRID, shortLinkUrl } from '../utils/engravedCode';

async function read(svg: Buffer, px: number): Promise<string | undefined> {
  const { data, info } = await sharp(svg, { density: 600 }).resize(px, px).flatten({ background: 'white' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data;
}

/** The bare grid as plain squares, to prove what the dots say apart from how they are drawn. */
function squares(code: string): Buffer {
  const d = codeGrid(code).map((dark, i) => (dark ? `M${(i % GRID) + 4} ${Math.floor(i / GRID) + 4}h1v1h-1z` : '')).join('');
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="33" height="33" viewBox="0 0 33 33"><path d="${d}"/></svg>`);
}

describe('engraved codes', () => {
  it('say their short link', async () => {
    for (const code of ['2JU2', '3VSB', 'DKTZ', 'A2Z9']) assert.equal(await read(squares(code), 330), shortLinkUrl(code));
  });

  // jsQR does not find round eyes at all, so the chosen drawing is checked place by place instead: a
  // reader looks at the middle of each. How well it reads is measured with ZXing by draw_gateway.py,
  // which refuses to write a file that does not pass.
  it('burn every dark dot and leave every light place bare in the chosen drawing', async () => {
    const svg = readFileSync(new URL('../scripts/v2/gateway/chosen/2JU2.svg', import.meta.url));
    const px = 1240; const mm = px / 62; const dot = 1.2 * mm;
    const { data, info } = await sharp(svg, { density: 600 }).resize(px, px).flatten({ background: 'white' }).greyscale().raw().toBuffer({ resolveWithObject: true });
    const wrong: string[] = []; let checked = 0;
    codeGrid('2JU2').forEach((dark, i) => {
      const x = (i % GRID) - 12; const y = Math.floor(i / GRID) - 12;
      const u = Math.round(px / 2 + (dot * (x - y)) / Math.SQRT2); const v = Math.round(px / 2 + (dot * (x + y)) / Math.SQRT2);
      // The four circles round off the standard's square corners on purpose; the dots carry the address.
      const circle = [[-9, -9, 3], [9, -9, 3], [-9, 9, 3], [6, 6, 3]].some(([a, b, r]) => Math.max(Math.abs(x - a), Math.abs(y - b)) <= r);
      if (circle) return;
      checked += 1;
      if ((data[(v * px + u) * info.channels] < 128) !== (dark === 1)) wrong.push(`${x},${y}`);
    });
    assert.deepEqual(wrong, []);
    assert.equal(checked, 429);
  });

  it('keep the small circle\'s broken ring nearly whole on every code', () => {
    for (const code of ['2JU2', '3VSB', 'DKTZ', 'A2Z9', 'ZZZZ', 'AAAA']) {
      const grid = codeGrid(code); let dark = 0;
      for (let y = -3; y <= 3; y += 1) for (let x = -3; x <= 3; x += 1) {
        if (Math.max(Math.abs(x), Math.abs(y)) === 3 && Math.abs(x) + Math.abs(y) < 6) dark += grid[(18 + y) * GRID + 18 + x];
      }
      assert.ok(dark >= 15, `${code}: ${dark} of 20`);
    }
  });

  it('choose an evener code from more tries, and refuse one that could be misread', () => {
    let n = 0; const steady = () => { n = (n * 1103515245 + 12345) % 2147483648; return n / 2147483648; };
    assert.match(fairestCode(20, steady), /^[A-HJ-NP-Z2-9]{4}$/);
    for (const bad of ['3VS', '3VS0', '3vsb', 'IOIO']) assert.throws(() => shortLinkUrl(bad));
  });
});
