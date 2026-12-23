import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import jsQR from 'jsqr';
import sharp from 'sharp';

import { createMandalaQr } from '../utils/mandalaQr';
import { mandalaArt } from '../utils/mandalaQrArt';
import { MANDALA_LOOKS } from '../utils/mandalaQrLooks';

const address = (code: string) => `https://adrianrasmussen.com/wall/${code}?here`;
const CODES = ['AR-K7MX4QPD', 'AR-HHHHHHHH', 'AR-22345678', 'AR-ZYXWVUTS'];

/** What a phone's browser opens from the decoded text, without the digits. */
function opens(text: string): string {
  const url = new URL(text);
  assert.match(url.hash, /^#\d+$/);
  url.hash = '';
  return url.href;
}

async function read(svg: string, px = 900): Promise<string | undefined> {
  const { data, info } = await sharp(Buffer.from(svg)).resize(px, px).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height)?.data;
}

describe('mandala codes', () => {
  it('open exactly the address they were given, and are the same every time', async () => {
    for (const code of CODES) for (const level of ['L', 'M'] as const) {
      const qr = createMandalaQr(address(code), { level });
      let d = '';
      qr.modules.forEach((v, i) => { if (v) d += `M${(i % qr.size) + 4} ${Math.floor(i / qr.size) + 4}h1v1h-1z`; });
      const text = await read(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 53 53" width="900" height="900" shape-rendering="crispEdges"><rect width="53" height="53" fill="#fff"/><path d="${d}"/></svg>`);
      assert.equal(text, qr.text);
      assert.equal(opens(text!), address(code));
      assert.equal(createMandalaQr(address(code), { level }).text, qr.text);
    }
  });

  it('mirror themselves', () => {
    for (const code of CODES) {
      assert.ok(createMandalaQr(address(code)).mirror > 0.93, code);
      assert.ok(createMandalaQr(address(code), { level: 'M' }).mirror > 0.8, code);
    }
  });

  // jsQR is the weakest of the readers tried; a phone looks at many frames, so most of five sizes will do.
  it('read in every look', async () => {
    for (const [name, look] of Object.entries(MANDALA_LOOKS)) {
      const qr = createMandalaQr(address('AR-K7MX4QPD'), { heart: look.heart });
      const night = 'night' in look ? look.night : look.ground;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-40 -40 80 80" width="900" height="900"><rect x="-40" y="-40" width="80" height="80" fill="${night}"/>${mandalaArt(qr, look)}</svg>`;
      const seen = await Promise.all([350, 450, 550, 700, 900].map((px) => read(svg, px)));
      assert.ok(seen.filter((text) => text === qr.text).length >= 3, name);
      assert.ok(seen.every((text) => !text || text === qr.text), name);
    }
  });

  it('refuse an address they cannot carry', () => {
    assert.throws(() => createMandalaQr('http://adrianrasmussen.com/wall/x'));
    assert.throws(() => createMandalaQr('https://adrianrasmussen.com/wall/x#y'));
    assert.throws(() => createMandalaQr(`https://adrianrasmussen.com/${'x'.repeat(200)}`));
  });
});
