/**
 * The packed layer model: the one file a take-apart needs in the browser.
 *
 * Not a standard 3D format on purpose (backlog 2C.6, "lock it down"): no 3D
 * program opens it, the mesh inside is a display mesh simplified past cutting
 * accuracy, and the bytes are scrambled. A determined visitor can still read
 * what their own browser draws; what this stops is the right click download of
 * a usable file. Pure, so the build script, the browser and the tests share it.
 *
 * Layout (little endian):
 *   u32 magic "ARL1" · u32 json byte length · json (meta) · pad to 4
 *   i16 positions (x, y, z per vertex, quantised over the bounds)
 *   i8 normals (x, y, z per vertex) · pad to 4
 *   u32 indices
 * Everything after the first 8 bytes is XORed with a keystream seeded by `key`.
 */

export const MAGIC = 0x314c5241; // "ARL1"

export interface PackedLayer {
  name: string;
  thicknessMm: number;
  /** Back face of this layer, in mm from the back of the piece. */
  z0: number;
  /** The source fill, as #rrggbb, for themes that want the drawing's colours. */
  fill?: string;
  vertexStart: number;
  vertexCount: number;
  indexStart: number;
  indexCount: number;
}

export interface ModelMeta {
  v: 1;
  workId: string;
  /** Size of the piece in mm as built: width, height, total depth. */
  size: [number, number, number];
  /** Quantisation: position = q / 32767 * half + centre, per axis. */
  half: [number, number, number];
  centre: [number, number, number];
  layers: PackedLayer[];
}

export interface LayerMesh {
  meta: ModelMeta;
  /** Float positions in mm, centred on the piece. */
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
}

function keystream(key: string, n: number): Uint8Array {
  let a = 2166136261;
  for (let i = 0; i < key.length; i += 1) a = Math.imul(a ^ key.charCodeAt(i), 16777619);
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i += 4) {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    t ^= t >>> 14;
    out[i] = t & 255;
    if (i + 1 < n) out[i + 1] = (t >>> 8) & 255;
    if (i + 2 < n) out[i + 2] = (t >>> 16) & 255;
    if (i + 3 < n) out[i + 3] = (t >>> 24) & 255;
  }
  return out;
}

function scramble(bytes: Uint8Array, key: string): void {
  const ks = keystream(key, bytes.length - 8);
  for (let i = 8; i < bytes.length; i += 1) bytes[i] ^= ks[i - 8];
}

const pad4 = (n: number) => (n + 3) & ~3;

export function packModel(mesh: LayerMesh, key: string): Uint8Array {
  const { meta, positions, normals, indices } = mesh;
  const json = new TextEncoder().encode(JSON.stringify(meta));
  const nv = positions.length / 3;
  const head = 8 + pad4(json.length);
  const posBytes = pad4(nv * 3 * 2);
  const nrmBytes = pad4(nv * 3);
  const total = head + posBytes + nrmBytes + indices.length * 4;
  const buf = new ArrayBuffer(total);
  const view = new DataView(buf);
  const bytes = new Uint8Array(buf);
  view.setUint32(0, MAGIC, true);
  view.setUint32(4, json.length, true);
  bytes.set(json, 8);
  let o = head;
  for (let i = 0; i < nv * 3; i += 1) {
    const axis = i % 3;
    const q = Math.round(((positions[i] - meta.centre[axis]) / (meta.half[axis] || 1)) * 32767);
    view.setInt16(o + i * 2, Math.max(-32767, Math.min(32767, q)), true);
  }
  o += posBytes;
  for (let i = 0; i < nv * 3; i += 1) view.setInt8(o + i, Math.max(-127, Math.min(127, Math.round(normals[i] * 127))));
  o += nrmBytes;
  for (let i = 0; i < indices.length; i += 1) view.setUint32(o + i * 4, indices[i], true);
  scramble(bytes, key);
  return bytes;
}

export function unpackModel(input: ArrayBuffer | Uint8Array, key: string): LayerMesh {
  const bytes = new Uint8Array(input instanceof Uint8Array ? input.slice() : input.slice(0));
  const view = new DataView(bytes.buffer);
  if (bytes.length < 8 || view.getUint32(0, true) !== MAGIC) throw new Error('Not a layer model');
  scramble(bytes, key);
  const jsonLen = view.getUint32(4, true);
  const meta = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + jsonLen))) as ModelMeta;
  if (meta.v !== 1) throw new Error('Unknown layer model version');
  const nv = meta.layers.reduce((n, l) => Math.max(n, l.vertexStart + l.vertexCount), 0);
  const ni = meta.layers.reduce((n, l) => Math.max(n, l.indexStart + l.indexCount), 0);
  let o = 8 + pad4(jsonLen);
  const positions = new Float32Array(nv * 3);
  for (let i = 0; i < nv * 3; i += 1) {
    const axis = i % 3;
    positions[i] = (view.getInt16(o + i * 2, true) / 32767) * meta.half[axis] + meta.centre[axis];
  }
  o += pad4(nv * 3 * 2);
  const normals = new Float32Array(nv * 3);
  for (let i = 0; i < nv * 3; i += 1) normals[i] = view.getInt8(o + i) / 127;
  o += pad4(nv * 3);
  const indices = new Uint32Array(ni);
  for (let i = 0; i < ni; i += 1) indices[i] = view.getUint32(o + i * 4, true);
  return { meta, positions, normals, indices };
}
