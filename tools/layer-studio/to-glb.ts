/**
 * Layer studio, step 3: the layer model as a standard GLB, ready for Blender,
 * any 3D viewer, or three.js. One mesh per sheet (back board first), true
 * millimetres scaled to metres, the photo skin as each sheet's colour, the
 * cut edges darker through COLOR_0 (glTF multiplies it into the colour).
 *
 *   npx tsx tools/layer-studio/to-glb.ts MODEL.bin --key KEY [--skins DIR] --out piece.glb
 *
 * Skins are `<model name>-skin-N.jpg` (build-photo-skin.py). Without them the
 * sheets get plain wood colours by depth.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

import { unpackModel } from '../../components/v2/three/model/pack';

const args = process.argv.slice(2);
const opt = (name: string, fallback?: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const modelPath = args[0];
const key = opt('key');
const out = opt('out');
const edgeShade = Number(opt('edge', '0.5'));
if (!modelPath || !key || !out) {
  console.error('Usage: to-glb.ts MODEL.bin --key KEY [--skins DIR] [--edge 0.5] --out piece.glb');
  process.exit(1);
}
const skinsDir = opt('skins', dirname(modelPath))!;
const stem = basename(modelPath).replace(/\.bin$/, '');

const buf = readFileSync(modelPath);
const model = unpackModel(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), key);
const { meta } = model;
const [hx, hy] = meta.half;
const MM = 0.001;

const chunks: Buffer[] = [];
let offset = 0;
const views: Array<Record<string, number>> = [];
const accessors: Array<Record<string, unknown>> = [];
const add = (data: Buffer, target?: number) => {
  const pad = (4 - (data.length % 4)) % 4;
  views.push({ buffer: 0, byteOffset: offset, byteLength: data.length, ...(target ? { target } : {}) });
  chunks.push(data, Buffer.alloc(pad));
  offset += data.length + pad;
  return views.length - 1;
};
const accessor = (view: number, componentType: number, count: number, type: string, extra: Record<string, unknown> = {}) => {
  accessors.push({ bufferView: view, componentType, count, type, ...extra });
  return accessors.length - 1;
};
const FLOAT = 5126;
const UINT = 5125;

const images: Array<Record<string, unknown>> = [];
const textures: Array<Record<string, unknown>> = [];
const materials: Array<Record<string, unknown>> = [];
const meshes: Array<Record<string, unknown>> = [];
const nodes: Array<Record<string, unknown>> = [];
const woods = [[0.29, 0.15, 0.08], [0.48, 0.25, 0.11], [0.64, 0.36, 0.15], [0.75, 0.49, 0.24], [0.83, 0.61, 0.37], [0.79, 0.56, 0.38]];

meta.layers.forEach((layer, i) => {
  const vs = layer.vertexStart;
  const vc = layer.vertexCount;
  const pos = new Float32Array(vc * 3);
  const nor = new Float32Array(vc * 3);
  const uv = new Float32Array(vc * 2);
  const col = new Float32Array(vc * 4);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let v = 0; v < vc; v += 1) {
    const x = model.positions[(vs + v) * 3];
    const y = model.positions[(vs + v) * 3 + 1];
    const z = model.positions[(vs + v) * 3 + 2];
    const p = [x * MM, y * MM, z * MM];
    for (let k = 0; k < 3; k += 1) {
      pos[v * 3 + k] = p[k];
      nor[v * 3 + k] = model.normals[(vs + v) * 3 + k];
      min[k] = Math.min(min[k], p[k]);
      max[k] = Math.max(max[k], p[k]);
    }
    // The photo is the piece seen straight on: project from the front.
    uv[v * 2] = (x + hx) / (2 * hx);
    uv[v * 2 + 1] = (hy - y) / (2 * hy);
    const face = Math.abs(model.normals[(vs + v) * 3 + 2]) > 0.5;
    const s = face ? 1 : edgeShade;
    col.set([s, s, s, 1], v * 4);
  }
  const idx = model.indices.slice(layer.indexStart, layer.indexStart + layer.indexCount).map((k) => k - vs);
  const aPos = accessor(add(Buffer.from(pos.buffer), 34962), FLOAT, vc, 'VEC3', { min, max });
  const aNor = accessor(add(Buffer.from(nor.buffer), 34962), FLOAT, vc, 'VEC3');
  const aUv = accessor(add(Buffer.from(uv.buffer), 34962), FLOAT, vc, 'VEC2');
  const aCol = accessor(add(Buffer.from(col.buffer), 34962), FLOAT, vc, 'VEC4');
  const aIdx = accessor(add(Buffer.from(new Uint32Array(idx).buffer), 34963), UINT, idx.length, 'SCALAR');

  const skin = join(skinsDir, `${stem}-skin-${i + 1}.jpg`);
  const material: Record<string, unknown> = { name: layer.name || `Sheet ${i + 1}`, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.72 } };
  if (existsSync(skin)) {
    images.push({ bufferView: add(readFileSync(skin)), mimeType: 'image/jpeg', name: `skin-${i + 1}` });
    textures.push({ source: images.length - 1, sampler: 0 });
    (material.pbrMetallicRoughness as Record<string, unknown>).baseColorTexture = { index: textures.length - 1 };
  } else {
    const w = woods[Math.round((i / Math.max(1, meta.layers.length - 1)) * (woods.length - 1))];
    (material.pbrMetallicRoughness as Record<string, unknown>).baseColorFactor = [...w, 1];
  }
  materials.push(material);
  meshes.push({ name: material.name, primitives: [{ attributes: { POSITION: aPos, NORMAL: aNor, TEXCOORD_0: aUv, COLOR_0: aCol }, indices: aIdx, material: materials.length - 1 }] });
  nodes.push({ name: `layer-${i + 1}`, mesh: meshes.length - 1, extras: { thicknessMm: layer.thicknessMm, z0Mm: layer.z0, order: i + 1 } });
});

const gltf = {
  asset: { version: '2.0', generator: 'Adrian Rasmussen layer studio' },
  scene: 0,
  scenes: [{ name: meta.workId, nodes: [nodes.length], extras: { workId: meta.workId, sizeMm: meta.size } }],
  nodes: [...nodes, { name: meta.workId, children: nodes.map((_, i) => i) }],
  meshes,
  materials,
  ...(textures.length ? { textures, images, samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }] } : {}),
  accessors,
  bufferViews: views,
  buffers: [{ byteLength: offset }],
};

const json = Buffer.from(JSON.stringify(gltf));
const jsonPad = Buffer.alloc((4 - (json.length % 4)) % 4, 0x20);
const bin = Buffer.concat(chunks);
const total = 12 + 8 + json.length + jsonPad.length + 8 + bin.length;
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(total, 8);
const jh = Buffer.alloc(8);
jh.writeUInt32LE(json.length + jsonPad.length, 0);
jh.writeUInt32LE(0x4e4f534a, 4);
const bh = Buffer.alloc(8);
bh.writeUInt32LE(bin.length, 0);
bh.writeUInt32LE(0x004e4942, 4);
writeFileSync(out, Buffer.concat([header, jh, json, jsonPad, bh, bin]));
console.log(`Wrote ${out}: ${meta.layers.length} sheets, ${(total / 1e6).toFixed(1)} MB, ${textures.length} photo skins`);
