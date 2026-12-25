/**
 * The pure part of the laser cut (CutTrace.tsx): the plan of the cuts and the reading of one sheet into
 * its openings. No page APIs, so it can run in a worker (cutTrace.worker.ts) and keep the page smooth.
 */

/** The share of the cutting spent tracing; the rest lets the last cut-outs fall. */
export const TRACE_SHARE = 0.92;
/** How long a cut-out takes to fall, as a share of the whole cutting. */
export const DROP_SHARE = 0.07;
/** Openings smaller than this many pixels are not worth a pass of the light. */
const SMALL = 24;

export interface CutPlan {
  /** For each opening, in cutting order: when its trace starts and ends (0 to 1). */
  windows: Array<{ start: number; end: number }>;
}

/** Share out the tracing time by the length of each opening's edge, in order. */
export function planCuts(edgeLengths: number[]): CutPlan {
  const total = edgeLengths.reduce((a, b) => a + b, 0) || 1;
  let at = 0;
  return {
    windows: edgeLengths.map((len) => {
      const start = (at / total) * TRACE_SHARE;
      at += len;
      return { start, end: (at / total) * TRACE_SHARE };
    }),
  };
}

/** What one opening is doing at `progress`: how far its edge is traced, and how far its cut-out has fallen (0 to 1 each). */
export function cutAt(progress: number, w: { start: number; end: number }): { traced: number; dropped: number } {
  const span = Math.max(1e-6, w.end - w.start);
  const traced = Math.max(0, Math.min(1, (progress - w.start) / span));
  const dropped = progress >= 1 ? 1 : Math.max(0, Math.min(1, (progress - w.end) / DROP_SHARE));
  return { traced, dropped };
}


export interface Hole { pixels: Int32Array; edge: Int32Array; }
export interface Sheet { w: number; h: number; wood: Uint8ClampedArray; board: Uint8ClampedArray; rims: Int32Array[]; outer: Int32Array; solid: Uint8Array; holes: Hole[]; plan: CutPlan; }

/** Find the openings of the sheet and the order the light cuts them in. */
export function prepare(sheet: Uint8ClampedArray, blank: Uint8ClampedArray, w: number, h: number): Sheet {
  const n = w * h;
  const solid = new Uint8Array(n);
  for (let i = 0; i < n; i += 1) solid[i] = sheet[i * 4 + 3] > 127 ? 1 : 0;
  // The blank: the sheet's wood where there is wood, the board's wood (lifted to the sheet's tone) in the openings.
  let sr = 0; let sg = 0; let sb = 0; let sc = 0; let br = 0; let bg = 0; let bb = 0; let bc = 0;
  for (let i = 0; i < n; i += 37) {
    if (solid[i]) { sr += sheet[i * 4]; sg += sheet[i * 4 + 1]; sb += sheet[i * 4 + 2]; sc += 1; }
    if (blank[i * 4 + 3] > 127) { br += blank[i * 4]; bg += blank[i * 4 + 1]; bb += blank[i * 4 + 2]; bc += 1; }
  }
  const lift = [sr / Math.max(1, sc) / Math.max(1, br / Math.max(1, bc)), sg / Math.max(1, sc) / Math.max(1, bg / Math.max(1, bc)), sb / Math.max(1, sc) / Math.max(1, bb / Math.max(1, bc))];
  const wood = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i += 1) {
    const o = i * 4;
    if (solid[i]) { wood[o] = sheet[o]; wood[o + 1] = sheet[o + 1]; wood[o + 2] = sheet[o + 2]; wood[o + 3] = 255; }
    else if (blank[o + 3] > 127) { wood[o] = blank[o] * lift[0]; wood[o + 1] = blank[o + 1] * lift[1]; wood[o + 2] = blank[o + 2] * lift[2]; wood[o + 3] = 255; }
  }
  // Openings: the empty places that the outside cannot reach.
  const mark = new Int32Array(n).fill(-1);
  const stack: number[] = [];
  const flood = (seed: number, label: number) => {
    const got: number[] = [];
    stack.push(seed);
    mark[seed] = label;
    while (stack.length) {
      const i = stack.pop()!;
      got.push(i);
      const x = i % w;
      if (x > 0 && !solid[i - 1] && mark[i - 1] === -1) { mark[i - 1] = label; stack.push(i - 1); }
      if (x < w - 1 && !solid[i + 1] && mark[i + 1] === -1) { mark[i + 1] = label; stack.push(i + 1); }
      if (i >= w && !solid[i - w] && mark[i - w] === -1) { mark[i - w] = label; stack.push(i - w); }
      if (i < n - w && !solid[i + w] && mark[i + w] === -1) { mark[i + w] = label; stack.push(i + w); }
    }
    return got;
  };
  for (let x = 0; x < w; x += 1) { if (!solid[x] && mark[x] === -1) flood(x, -2); const b = n - w + x; if (!solid[b] && mark[b] === -1) flood(b, -2); }
  for (let y = 0; y < h; y += 1) { const a = y * w; if (!solid[a] && mark[a] === -1) flood(a, -2); const b = a + w - 1; if (!solid[b] && mark[b] === -1) flood(b, -2); }
  const found: Array<{ pixels: number[]; cx: number; cy: number }> = [];
  for (let i = 0; i < n; i += 1) {
    if (solid[i] || mark[i] !== -1 || wood[i * 4 + 3] === 0) continue;
    const pixels = flood(i, found.length);
    let cx = 0; let cy = 0;
    for (const p of pixels) { cx += p % w; cy += Math.floor(p / w); }
    found.push({ pixels, cx: cx / pixels.length, cy: cy / pixels.length });
  }
  const big = found.filter((f) => f.pixels.length >= SMALL);
  // From the centre outward, ring by ring, and round each ring from the top.
  const ringOf = (f: { cx: number; cy: number }) => Math.round(Math.hypot((f.cx - w / 2) / w, (f.cy - h / 2) / h) * 14);
  const turnOf = (f: { cx: number; cy: number }) => (Math.atan2(f.cy - h / 2, f.cx - w / 2) / (2 * Math.PI) + 1.25) % 1;
  big.sort((a, b) => ringOf(a) - ringOf(b) || turnOf(a) - turnOf(b));
  const holes: Hole[] = big.map((f) => {
    const edge: Array<{ i: number; a: number }> = [];
    for (const p of f.pixels) {
      const x = p % w;
      if ((x > 0 && solid[p - 1]) || (x < w - 1 && solid[p + 1]) || (p >= w && solid[p - w]) || (p < n - w && solid[p + w])) {
        edge.push({ i: p, a: Math.atan2(Math.floor(p / w) - f.cy, x - f.cx) });
      }
    }
    edge.sort((a, b) => a.a - b.a);
    return { pixels: Int32Array.from(f.pixels), edge: Int32Array.from(edge.map((e) => e.i)) };
  });
  // The small specks are simply open from the start.
  for (const f of found) if (f.pixels.length < SMALL) for (const p of f.pixels) wood[p * 4 + 3] = 0;
  // The blank is one clean board: the burned rim round an opening only shows once that opening is being cut.
  const board = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i += 1) {
    const o = i * 4;
    if (wood[o + 3] && blank[o + 3] > 127) { board[o] = blank[o] * lift[0]; board[o + 1] = blank[o + 1] * lift[1]; board[o + 2] = blank[o + 2] * lift[2]; board[o + 3] = 255; }
    else { board[o] = wood[o]; board[o + 1] = wood[o + 1]; board[o + 2] = wood[o + 2]; board[o + 3] = wood[o + 3]; }
  }
  const owner = new Int32Array(n).fill(-1);
  big.forEach((f, k) => { for (const p of f.pixels) owner[p] = k; });
  for (let i = 0; i < n; i += 1) if (!solid[i] && owner[i] === -1) owner[i] = -2;
  let front: number[] = [];
  for (let i = 0; i < n; i += 1) if (owner[i] !== -1) front.push(i);
  const rimOf: number[][] = big.map(() => []);
  const outerRim: number[] = [];
  for (let pass = 0; pass < 4; pass += 1) {
    const next: number[] = [];
    for (const i of front) {
      const x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= n || owner[j] !== -1 || !solid[j]) continue;
        owner[j] = owner[i];
        (owner[i] >= 0 ? rimOf[owner[i]] : outerRim).push(j);
        next.push(j);
      }
    }
    front = next;
  }
  return { w, h, wood, board, rims: rimOf.map((r) => Int32Array.from(r)), outer: Int32Array.from(outerRim), solid, holes, plan: planCuts(holes.map((hole) => hole.edge.length)) };

}
