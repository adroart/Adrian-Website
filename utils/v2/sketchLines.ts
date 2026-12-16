/**
 * Construction lines for a mandala drawing, the way one is laid out with a
 * compass and a rule: rings, radial guides, two interlocked polygons and the
 * small arcs where the compass was set. Pure numbers in a 1000 by 1000 box,
 * centred, so any look (stroke, colour, timing) can draw them. Each line has
 * an order, used to draw it in sequence.
 */
export interface SketchLine {
  d: string;
  /** Rough length in the box, so a drawing animation can pace by length. */
  length: number;
  kind: 'ring' | 'radial' | 'polygon' | 'arc';
  order: number;
}

const C = 500;
const round = (n: number) => Math.round(n * 10) / 10;

function circle(r: number): string {
  return `M ${round(C - r)} ${C} A ${r} ${r} 0 1 0 ${round(C + r)} ${C} A ${r} ${r} 0 1 0 ${round(C - r)} ${C}`;
}

function polygon(sides: number, r: number, turn: number): { d: string; length: number } {
  const pts = Array.from({ length: sides }, (_, i) => {
    const a = turn + (i / sides) * Math.PI * 2;
    return [round(C + r * Math.cos(a)), round(C + r * Math.sin(a))];
  });
  const side = 2 * r * Math.sin(Math.PI / sides);
  return { d: `M ${pts.map((p) => p.join(' ')).join(' L ')} Z`, length: side * sides };
}

/**
 * The lines for an n-fold piece (12 by default). The piece itself sits inside
 * `inner` (0 to 1 of the half box); the drawing reaches out to the box edge.
 */
export function sketchLines(fold = 12, inner = 0.62): SketchLine[] {
  const R = C * 0.96;
  const r0 = C * inner;
  const lines: SketchLine[] = [];
  let order = 0;
  for (const r of [r0, r0 + (R - r0) * 0.45, R]) {
    lines.push({ d: circle(r), length: 2 * Math.PI * r, kind: 'ring', order: order++ });
  }
  for (let i = 0; i < fold; i += 1) {
    const a = (i / fold) * Math.PI * 2;
    const x1 = C + r0 * 0.15 * Math.cos(a);
    const y1 = C + r0 * 0.15 * Math.sin(a);
    const x2 = C + R * Math.cos(a);
    const y2 = C + R * Math.sin(a);
    lines.push({ d: `M ${round(x1)} ${round(y1)} L ${round(x2)} ${round(y2)}`, length: R - r0 * 0.15, kind: 'radial', order: order++ });
  }
  const sides = fold % 2 === 0 ? fold / 2 : fold;
  for (const turn of [-Math.PI / 2, -Math.PI / 2 + Math.PI / sides]) {
    const p = polygon(sides, R * 0.9, turn);
    lines.push({ d: p.d, length: p.length, kind: 'polygon', order: order++ });
  }
  for (let i = 0; i < fold; i += 2) {
    const a = (i / fold) * Math.PI * 2;
    const cx = C + R * 0.9 * Math.cos(a);
    const cy = C + R * 0.9 * Math.sin(a);
    const rr = R * 0.12;
    lines.push({
      d: `M ${round(cx - rr)} ${round(cy)} A ${round(rr)} ${round(rr)} 0 0 1 ${round(cx + rr)} ${round(cy)}`,
      length: Math.PI * rr,
      kind: 'arc',
      order: order++,
    });
  }
  return lines;
}

/**
 * The wide drawing for the Making's opening (look B, ruling R15): the
 * construction runs out past the finished piece to both edges of a 2000 by
 * 1000 band. Centred rings, two interlocking side circles (the vesica the
 * drawing grows from), the axes, the diagonals and petal arcs fading out.
 */
export function sketchLinesWide(): SketchLine[] {
  const W = 2000;
  const H = 1000;
  const cx = W / 2;
  const cy = H / 2;
  const lines: SketchLine[] = [];
  let order = 0;
  const ring = (x: number, y: number, r: number, kind: SketchLine['kind']) =>
    lines.push({
      d: `M ${round(x - r)} ${round(y)} A ${r} ${r} 0 1 0 ${round(x + r)} ${round(y)} A ${r} ${r} 0 1 0 ${round(x - r)} ${round(y)}`,
      length: 2 * Math.PI * r,
      kind,
      order: order++,
    });
  const line = (x1: number, y1: number, x2: number, y2: number) =>
    lines.push({ d: `M ${round(x1)} ${round(y1)} L ${round(x2)} ${round(y2)}`, length: Math.hypot(x2 - x1, y2 - y1), kind: 'radial', order: order++ });

  line(0, cy, W, cy);
  line(cx, 0, cx, H);
  for (const r of [330, 420]) ring(cx, cy, r, 'ring');
  for (const dx of [-420, 420]) ring(cx + dx, cy, 420, 'ring');
  for (const dx of [-760, 760]) ring(cx + dx, cy, 230, 'ring');
  for (const k of [-1, 1]) {
    line(cx - 900, cy - 450 * k, cx + 900, cy + 450 * k);
  }
  // Petal arcs on each side, the way a drawing is tried out before it is cut.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i += 1) {
      const a = ((i - 2.5) / 6) * Math.PI * 0.9;
      const x1 = cx + side * 380;
      const y1 = cy;
      const x2 = cx + side * (380 + 520 * Math.cos(a));
      const y2 = cy + 520 * Math.sin(a);
      const r = 300;
      lines.push({
        d: `M ${round(x1)} ${round(y1)} A ${r} ${r} 0 0 ${side > 0 ? 1 : 0} ${round(x2)} ${round(y2)}`,
        length: Math.hypot(x2 - x1, y2 - y1) * 1.15,
        kind: 'arc',
        order: order++,
      });
    }
  }
  return lines.filter((l) => l.d.match(/-?\d+(\.\d+)?/g)!.map(Number).every((n) => n >= -50 && n <= W + 50));
}
