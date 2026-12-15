/**
 * Random abstract layers that stand in for a piece's real layer files until
 * Adrian sends them (Adrian, 15 December: "You can do some random SVG, you
 * don't have to use my art"). Seeded by a string, so one piece always gets the
 * same stack. Shapes are drawn in a 0 0 100 100 viewBox.
 */
import type { DissectionSet } from './types';

const NAMES = ['Back board', 'Ground', 'Field', 'Ring', 'Lattice', 'Gate', 'Crown'];

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** mulberry32: small, fast and stable across engines. */
export function seeded(seed: string): () => number {
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n: number) => n.toFixed(2);

/** A closed star or flower outline around the centre. */
function petals(rand: () => number, outer: number, inner: number, points: number, turn: number): string {
  let d = '';
  const total = points * 2;
  for (let i = 0; i < total; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / total) * Math.PI * 2 + turn;
    const jitter = 1 + (rand() - 0.5) * 0.08;
    d += `${i === 0 ? 'M' : 'L'}${f(50 + Math.cos(a) * r * jitter)} ${f(50 + Math.sin(a) * r * jitter)}`;
  }
  return `${d}Z`;
}

function circle(r: number): string {
  return `M${f(50 - r)} 50a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0Z`;
}

function ring(outer: number, inner: number): string {
  return `${circle(outer)}${circle(inner)}`;
}

function lattice(rand: () => number, r: number): string {
  const n = 4 + Math.floor(rand() * 4);
  let d = circle(r);
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const cx = 50 + Math.cos(a) * r * 0.55;
    const cy = 50 + Math.sin(a) * r * 0.55;
    const h = r * (0.18 + rand() * 0.12);
    d += `M${f(cx - h)} ${f(cy)}a${f(h)} ${f(h)} 0 1 0 ${f(h * 2)} 0a${f(h)} ${f(h)} 0 1 0 ${f(-h * 2)} 0Z`;
  }
  return d;
}

export function randomLayers(seed: string): DissectionSet {
  const rand = seeded(seed);
  const count = 5 + Math.floor(rand() * 3); // 5 to 7
  const layers = [];
  for (let i = 0; i < count; i += 1) {
    const depth = i / (count - 1);
    const size = 48 - depth * 30; // each layer smaller toward the viewer
    let svgPath: string;
    if (i === 0) svgPath = 'M2 2H98V98H2Z';
    else if (i === count - 1) svgPath = circle(Math.max(size * 0.45, 5));
    else {
      const kind = Math.floor(rand() * 3);
      const turn = rand() * Math.PI;
      if (kind === 0) svgPath = petals(rand, size, size * (0.55 + rand() * 0.2), 5 + Math.floor(rand() * 8), turn);
      else if (kind === 1) svgPath = ring(size, size * (0.6 + rand() * 0.2));
      else svgPath = lattice(rand, size);
    }
    layers.push({
      id: `${seed}-L${String(i + 1).padStart(2, '0')}`,
      name: NAMES[i] ?? `Layer ${i + 1}`,
      svgPath,
      thicknessMm: i === 0 ? 6 : 3,
      material: 'Placeholder',
    });
  }
  return { viewBox: '0 0 100 100', layers, placeholder: true };
}
