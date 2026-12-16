/**
 * build-layer-model (backlog 2C.4): Adrian's layer vectors to the packed
 * display model the take-apart draws.
 *
 * The source stays private. Run it on a file in a private folder (on Creation:
 * "4 Coding/private/layers/<piece>/"), never on a file inside this repo. Only
 * the packed, simplified, scrambled output is written into public/.
 *
 *   npx tsx scripts/v2/build-layer-model.ts <source> --work SIG-105 --width-mm 710 \
 *     [--thickness 5] [--names "Back board,Deep ground,..."] [--tolerance-mm 0.8] [--key <text>]
 *
 * <source> is one of:
 *   - an Illustrator PDF or SVG where each top level filled path (or group) is one
 *     layer, back board first (the six-layer file Adrian sent on 16 December 2026
 *     is this shape);
 *   - a folder with one SVG per layer named 01-*.svg, 02-*.svg, ... and an
 *     optional layers.csv: order,name,thickness_mm.
 *
 * Writes public/v2/model/<hash>.bin and prints the line to paste into
 * data/v2/takeApart.ts. Refuses to read a source inside the repository.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';

import { buildLayerMesh, type LayerInput } from '../../components/v2/three/model/buildMesh';
import { bounds, parsePath, quantise, simplify, toRegions, type Ring } from '../../components/v2/three/model/contours';
import { packModel } from '../../components/v2/three/model/pack';

const args = process.argv.slice(2);
const opt = (name: string, fallback?: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const source = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!source) {
  console.error('Usage: build-layer-model <source> --work <id> --width-mm <mm>');
  process.exit(1);
}
const repo = resolve(new URL('../..', import.meta.url).pathname);
const src = resolve(source);
if (src.startsWith(repo + '/') && !process.env.ALLOW_REPO_SOURCE) {
  console.error('The layer source must live outside the repository (a private folder). Cut files never enter git.');
  process.exit(1);
}
const workId = opt('work', 'SIG-105')!;
const widthMm = Number(opt('width-mm', '710'));
const thickness = Number(opt('thickness', '5'));
const toleranceMm = Number(opt('tolerance-mm', '0.8'));
const key = opt('key', `${workId}-layers`)!;
const names = (opt('names', '') ?? '').split(',').map((s) => s.trim()).filter(Boolean);

interface RawLayer {
  name?: string;
  thicknessMm?: number;
  fill?: string;
  d: string[];
}

function colourHex(fill: string | undefined): string | undefined {
  if (!fill) return undefined;
  const pct = fill.match(/rgb\(\s*([\d.]+)%\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*\)/);
  const plain = fill.match(/rgb\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*\)/);
  const to = (v: number) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0');
  if (pct) return `#${to(+pct[1] * 2.55)}${to(+pct[2] * 2.55)}${to(+pct[3] * 2.55)}`;
  if (plain) return `#${to(+plain[1])}${to(+plain[2])}${to(+plain[3])}`;
  return /^#[0-9a-f]{6}$/i.test(fill) ? fill : undefined;
}

/** Top level paths or groups of one SVG, in document order. */
function layersOfSvg(svg: string): RawLayer[] {
  const body = svg.replace(/<defs[\s\S]*?<\/defs>/g, '').replace(/<clipPath[\s\S]*?<\/clipPath>/g, '');
  if (/transform="/.test(body)) console.warn('Warning: the SVG has transforms; they are ignored. Export with transforms flattened.');
  const out: RawLayer[] = [];
  // Groups first: a <g> at the top level is one layer.
  const groupRe = /<g\b([^>]*)>([\s\S]*?)<\/g>/g;
  const groups = [...body.matchAll(groupRe)];
  const pathsOf = (text: string) => [...text.matchAll(/<path\b([^>]*?)\sd="([^"]+)"([^>]*)>/g)];
  if (groups.length > 1) {
    for (const g of groups) {
      const paths = pathsOf(g[2]);
      if (!paths.length) continue;
      const id = g[1].match(/id="([^"]+)"/)?.[1];
      out.push({ name: id, fill: colourHex((paths[0][1] + paths[0][3]).match(/fill="([^"]+)"/)?.[1]), d: paths.map((p) => p[2]) });
    }
    if (out.length) return out;
  }
  for (const p of pathsOf(body)) {
    const attrs = p[1] + p[3];
    if (/fill="none"/.test(attrs)) continue;
    out.push({ fill: colourHex(attrs.match(/fill="([^"]+)"/)?.[1]), d: [p[2]] });
  }
  return out;
}

function readSource(path: string): RawLayer[] {
  if (statSync(path).isDirectory()) {
    const files = readdirSync(path).filter((f) => /^\d+.*\.svg$/i.test(f)).sort();
    const csv = (() => {
      try {
        return readFileSync(join(path, 'layers.csv'), 'utf8').trim().split(/\r?\n/).slice(1).map((l) => l.split(','));
      } catch {
        return [];
      }
    })();
    return files.map((f, i) => {
      const row = csv.find((r) => Number(r[0]) === i + 1);
      const layers = layersOfSvg(readFileSync(join(path, f), 'utf8'));
      return { name: row?.[1]?.trim(), thicknessMm: row?.[2] ? Number(row[2]) : undefined, fill: layers[0]?.fill, d: layers.flatMap((l) => l.d) };
    });
  }
  if (/\.pdf$/i.test(path) || readFileSync(path).subarray(0, 4).toString() === '%PDF') {
    const dir = mkdtempSync(join(tmpdir(), 'layers-'));
    const out = join(dir, 'source.svg');
    execFileSync('pdftocairo', ['-svg', path, out]);
    return layersOfSvg(readFileSync(out, 'utf8'));
  }
  return layersOfSvg(readFileSync(path, 'utf8'));
}

const raw = readSource(src);
if (raw.length < 2) {
  console.error(`Found ${raw.length} layer(s). Each layer must be its own top level path or group, back board first.`);
  process.exit(1);
}

// Units: scale the whole drawing so its width is the piece's width in mm.
const allRings: Ring[][] = raw.map((l) => l.d.flatMap((d) => parsePath(d, 0.25)));
const b = bounds(allRings.flat());
const mmPerUnit = widthMm / (b.maxX - b.minX);
const toMm = (r: Ring): Ring => r.map(([x, y]) => [(x - b.minX) * mmPerUnit, (b.maxY - y) * mmPerUnit]);

const layers: LayerInput[] = raw.map((l, i) => {
  const rings = allRings[i]
    .map(toMm)
    .map((r) => quantise(simplify(r, toleranceMm), toleranceMm / 2))
    .filter((r) => r.length >= 3);
  return {
    name: names[i] ?? l.name ?? `Layer ${i + 1}`,
    thicknessMm: l.thicknessMm ?? thickness,
    fill: l.fill,
    regions: toRegions(rings),
  };
});

const mesh = buildLayerMesh(workId, layers);
const bytes = packModel(mesh, key);
const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
// --out-dir writes somewhere else (the layer studio keeps its work in a private folder).
const outDir = resolve(opt('out-dir', join(repo, 'public', 'v2', 'model'))!);
mkdirSync(outDir, { recursive: true });
const outFile = join(outDir, `${hash}.bin`);
writeFileSync(outFile, bytes);

const tris = mesh.indices.length / 3;
console.log(`Source ${basename(src)}: ${layers.length} layers, ${mesh.positions.length / 3} vertices, ${tris} triangles.`);
layers.forEach((l, i) => console.log(`  ${i + 1}. ${l.name} · ${l.thicknessMm} mm · ${l.regions.length} regions · ${mesh.meta.layers[i].indexCount / 3} triangles`));
console.log(`Size ${mesh.meta.size.map((v) => v.toFixed(0)).join(' x ')} mm. Wrote ${outFile} (${(bytes.length / 1024).toFixed(0)} KB).`);
console.log(`MODEL=${outFile}`);
console.log(`\nIn data/v2/takeApart.ts:\n  model: { url: '/v2/model/${hash}.bin', key: '${key}' },`);
