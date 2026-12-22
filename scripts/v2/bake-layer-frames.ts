/**
 * bake-layer-frames (backlog 2C.3): the Light and Still tiers of the
 * take-apart, drawn from the same 3D scene the full tier runs, so every tier
 * shows the same parting. Phones without the 3D get these pictures and never
 * the mesh (2C.6 step 4).
 *
 *   npx tsx scripts/v2/bake-layer-frames.ts public/v2/model/<hash>.bin --key <key> \
 *     --out public/v2/take-apart/<set> [--frames 24] [--width 1200] [--height 900] [--theme '{"colours":"source"}']
 *
 * Writes frame-00.webp ... (closed to open) and forward-1.webp ... (each sheet
 * brought forward, back board first). With --journey N it writes instead
 * journey-00.webp ... journey-(N-1).webp: the scroll journey on the wall
 * (explode.ts journey), for the tiers that cannot run the 3D scene.
 */
import { build } from 'esbuild';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const opt = (name: string, fallback?: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const modelPath = args[0];
const key = opt('key')!;
const out = resolve(opt('out')!);
const frames = Number(opt('frames', '24'));
const width = Number(opt('width', '1200'));
const height = Number(opt('height', '900'));
const themeJson = opt('theme', '{}')!;
const journeyFrames = Number(opt('journey', '0'));
const masksPx = Number(opt('masks', '0'));
/** --solo N: one picture, solo.webp, of sheet N (1 = back board) at full spread. With --theme '{"dim":0}' it stands alone. */
const solo = Number(opt('solo', '0'));
/** --no-skins: bare wood from the theme, even when photo skins sit beside the model. */
const noSkins = args.includes('--no-skins');
/** --solo-spread S: the spread the solo sheet is drawn at (default 1, open; 0 is the closed stack, straight on). */
const soloSpread = Number(opt('solo-spread', '1'));

const bundle = await build({
  entryPoints: [new URL('./bake/entry.ts', import.meta.url).pathname],
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
});
const script = bundle.outputFiles[0].text;
const modelB64 = readFileSync(modelPath).toString('base64');
// The sheet colours are tokens in src/master.css; give the bake page the same ones.
const master = readFileSync(new URL('../../src/master.css', import.meta.url), 'utf8');
const tokens = [...master.matchAll(/(--color-v2-(?:sheet|wall)[\w-]*):\s*([^;]+);/g)].map((m) => `${m[1]}:${m[2]}`).join(';');

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height } });
page.on('pageerror', (e) => console.error('page error', e.message));
await page.setContent(`<!doctype html><html><head><style>:root{${tokens}}</style></head><body style="margin:0;background:transparent"><canvas style="width:${width}px;height:${height}px;display:block"></canvas></body></html>`);
await page.addScriptTag({ content: script });
// The photo skins beside the model, if build-photo-skin.py made them.
const skinsB64: string[] = [];
for (let i = 1; !noSkins && existsSync(modelPath.replace(/\.bin$/, `-skin-${i}.webp`)); i += 1) {
  skinsB64.push(readFileSync(modelPath.replace(/\.bin$/, `-skin-${i}.webp`)).toString('base64'));
}
const layers = await page.evaluate(([b, k, th, wl, sk]) => window.bakeInit(b, k, th, wl, sk), [modelB64, key, themeJson, journeyFrames > 0, skinsB64] as const);
const save = (name: string, url: string) => writeFileSync(join(out, name), Buffer.from(url.split(',')[1], 'base64'));
if (masksPx > 0) {
  if (out.startsWith(resolve('.'))) throw new Error('Masks trace the cut file: write them outside the repository');
  mkdirSync(out, { recursive: true });
  const masks = await page.evaluate(([b, k, w]) => window.bakeMasks(b, k, w), [modelB64, key, masksPx] as const);
  for (const m of masks) save(m.name, m.url);
  await browser.close();
  console.log(`Wrote ${masks.length} layer masks into ${out}`);
  process.exit(0);
}
if (journeyFrames > 0) {
  for (let f = 0; f < journeyFrames; f += 1) {
    const url = await page.evaluate(([p]) => window.bakeJourney(p), [f / (journeyFrames - 1)] as const);
    save(`journey-${String(f).padStart(2, '0')}.webp`, url);
  }
  await browser.close();
  console.log(`Baked ${journeyFrames} journey frames into ${out}`);
  process.exit(0);
}
mkdirSync(out, { recursive: true });
if (solo > 0) {
  save('solo.webp', await page.evaluate(([s, a]) => window.bakeFrame(s, a), [soloSpread, solo - 1] as const));
  await browser.close();
  console.log(`Baked sheet ${solo} alone into ${out}`);
  process.exit(0);
}
for (let f = 0; f < frames; f += 1) {
  const url = await page.evaluate(([s]) => window.bakeFrame(s, null), [f / (frames - 1)] as const);
  save(`frame-${String(f).padStart(2, '0')}.webp`, url);
}
for (let i = 0; i < layers; i += 1) {
  const url = await page.evaluate(([a]) => window.bakeFrame(1, a), [i] as const);
  save(`forward-${i + 1}.webp`, url);
}
await browser.close();
console.log(`Baked ${frames} frames and ${layers} forward stills into ${out}`);
