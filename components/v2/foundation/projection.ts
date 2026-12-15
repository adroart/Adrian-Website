/** Orthographic projection for the still globe. Pure, so it is tested directly. */
const RAD = Math.PI / 180;

export interface GlobeView {
  /** Centre of the visible face, in degrees. */
  lat: number;
  lng: number;
}

/** Project a point onto a unit globe. Returns null on the far side. */
export function project(lat: number, lng: number, view: GlobeView): { x: number; y: number } | null {
  const phi = lat * RAD;
  const lambda = (lng - view.lng) * RAD;
  const phi0 = view.lat * RAD;
  const cosc = Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * Math.cos(phi) * Math.cos(lambda);
  if (cosc < 0) return null;
  return {
    x: Math.cos(phi) * Math.sin(lambda),
    y: -(Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * Math.cos(phi) * Math.cos(lambda)),
  };
}

/** A line of [lng, lat] points as SVG path data on a globe of radius r, split where it passes behind. */
export function linePath(points: Array<[number, number]>, view: GlobeView, r: number, closed = false, steps = 6): string {
  const pts = closed ? [...points, points[0]] : points;
  let d = '';
  let pen = false;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const [lng1, lat1] = pts[i];
    const [lng2, lat2] = pts[i + 1];
    for (let s = 0; s <= steps; s += 1) {
      if (i > 0 && s === 0) continue;
      const t = s / steps;
      const p = project(lat1 + (lat2 - lat1) * t, lng1 + (lng2 - lng1) * t, view);
      if (!p) {
        pen = false;
        continue;
      }
      d += `${pen ? 'L' : 'M'}${(p.x * r).toFixed(2)} ${(p.y * r).toFixed(2)}`;
      pen = true;
    }
  }
  return d;
}
