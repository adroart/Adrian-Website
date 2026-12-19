// Remakes public/v2/globe/earth.jpg (4096 wide) and earth-8k.jpg (8192 wide).
// Red is land, drawn sharp from Natural Earth 1:10m land (public domain, via
// the world-atlas package); green and blue (height and sea depth) are carried
// over from the current earth.jpg, scaled to size.
// Run from the repo root: node todo/plans/rebuild/mockups/round-5/page/earth-map.mjs <world-atlas dir> <d3-array.min.js> <d3-geo.min.js> <topojson-client.min.js>
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const [atlasDir, d3Array, d3Geo, topo] = process.argv.slice(2);
const land = JSON.parse(readFileSync(`${atlasDir}/land-10m.json`, 'utf8'));
const source = 'public/v2/globe/earth.jpg';
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<canvas id=c></canvas>');
for (const path of [topo, d3Array, d3Geo]) await page.addScriptTag({ path });
const masks = {};
for (const W of [4096, 8192]) {
  const url = await page.evaluate(([t, W]) => {
    const f = topojson.feature(t, t.objects.land);
    const c = document.getElementById('c');
    c.width = W;
    c.height = W / 2;
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, W, W / 2);
    const pr = d3.geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, W / 4]).precision(0.05);
    // The path includes the sphere's outline, so even-odd fills the sea: land is left white.
    x.fillStyle = '#000';
    x.beginPath();
    d3.geoPath(pr, x)(f);
    x.fill('evenodd');
    return c.toDataURL('image/png');
  }, [land, W]);
  masks[W] = Buffer.from(url.split(',')[1], 'base64');
}
await browser.close();
const base = readFileSync(source);
for (const [W, out] of [[4096, 'public/v2/globe/earth.jpg'], [8192, 'public/v2/globe/earth-8k.jpg']]) {
  const H = W / 2;
  const g = await sharp(base).extractChannel(1).resize(W, H).raw().toBuffer();
  const b = await sharp(base).extractChannel(2).resize(W, H).raw().toBuffer();
  const m = await sharp(masks[W]).extractChannel(0).raw().toBuffer();
  const px = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i += 1) {
    px[i * 3] = m[i];
    px[i * 3 + 1] = g[i];
    px[i * 3 + 2] = b[i];
  }
  await sharp(px, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 88, mozjpeg: true }).toFile(out);
}
