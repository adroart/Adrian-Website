/**
 * Filled regions per layer to one extruded display mesh (backlog 2C.4 step 2
 * and 3). Each layer becomes a solid sheet of its real thickness: a front
 * face, a back face and the cut edge walls. Layers stack with no spacers, the
 * back board first (Adrian, 16 December 2026: six sheets of 5 mm, no spacers,
 * a solid back). Build time only.
 */
import { ShapeUtils, Vector2 } from 'three';

import type { ModelMeta, LayerMesh, PackedLayer } from './pack';
import type { Region } from './contours';
import { sheetThickness } from '../explode';

export interface LayerInput {
  name: string;
  thicknessMm: number;
  fill?: string;
  /** Regions in mm, y up. */
  regions: Region[];
}

export function buildLayerMesh(workId: string, layers: LayerInput[]): LayerMesh {
  const pos: number[] = [];
  const nrm: number[] = [];
  const idx: number[] = [];
  const packed: PackedLayer[] = [];
  let z0 = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const layer of layers) {
    const vertexStart = pos.length / 3;
    const indexStart = idx.length;
    const thick = sheetThickness(layer.thicknessMm);
    const z1 = z0 + thick;
    for (const region of layer.regions) {
      const contour = region.outer.map(([x, y]) => new Vector2(x, y));
      const holes = region.holes.map((h) => h.map(([x, y]) => new Vector2(x, y)));
      let tris: number[][];
      try {
        tris = ShapeUtils.triangulateShape(contour, holes);
      } catch {
        continue;
      }
      const flat = [...region.outer, ...region.holes.flat()];
      for (const [x, y] of flat) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
      // Front face at z1, facing the viewer.
      const front = pos.length / 3;
      for (const [x, y] of flat) {
        pos.push(x, y, z1);
        nrm.push(0, 0, 1);
      }
      // Back face at z0, facing away.
      const back = pos.length / 3;
      for (const [x, y] of flat) {
        pos.push(x, y, z0);
        nrm.push(0, 0, -1);
      }
      for (const [a, b, c] of tris) {
        idx.push(front + a, front + b, front + c);
        idx.push(back + a, back + c, back + b);
      }
      // The cut edges: one flat quad per segment, so the burned edge reads crisp.
      for (const ring of [region.outer, ...region.holes]) {
        for (let i = 0; i < ring.length; i += 1) {
          const [ax, ay] = ring[i];
          const [bx, by] = ring[(i + 1) % ring.length];
          const dx = bx - ax;
          const dy = by - ay;
          const len = Math.hypot(dx, dy) || 1;
          // Outer rings are counter-clockwise and holes clockwise, so the right hand normal points out of the material.
          const nx = dy / len;
          const ny = -dx / len;
          const s = pos.length / 3;
          pos.push(ax, ay, z0, bx, by, z0, bx, by, z1, ax, ay, z1);
          for (let k = 0; k < 4; k += 1) nrm.push(nx, ny, 0);
          idx.push(s, s + 1, s + 2, s, s + 2, s + 3);
        }
      }
    }
    packed.push({
      name: layer.name,
      thicknessMm: thick,
      z0,
      fill: layer.fill,
      vertexStart,
      vertexCount: pos.length / 3 - vertexStart,
      indexStart,
      indexCount: idx.length - indexStart,
    });
    z0 = z1;
  }

  // Centre the piece on the origin.
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const cz = z0 / 2;
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] -= cx;
    pos[i + 1] -= cy;
    pos[i + 2] -= cz;
  }
  for (const l of packed) l.z0 -= cz;
  const half: [number, number, number] = [(maxX - minX) / 2 || 1, (maxY - minY) / 2 || 1, cz || 1];
  const meta: ModelMeta = {
    v: 1,
    workId,
    size: [maxX - minX, maxY - minY, z0],
    half,
    centre: [0, 0, 0],
    layers: packed,
  };
  return { meta, positions: new Float32Array(pos), normals: new Float32Array(nrm), indices: new Uint32Array(idx) };
}
