/**
 * Which lines rise from a touched light (G53, G54). A line never means where a piece came from or
 * which city is nearest: it joins kin. Two lights of the exact same design are joined by a clear
 * thread; pieces of the same series by a very faint one. Lights in the same place share no line.
 * Pure, so it is tested directly (tests/v2-globe-kin.test.ts).
 */

export interface KinLight {
  artworkIds?: string[];
}

export interface KinLine {
  /** Cluster indexes, smaller first. */
  a: number;
  b: number;
  /** 'design': the exact same design (clear). 'series': the same series (very faint). */
  kin: 'design' | 'series';
}

/** A work's series is the letters before its number: UL-104 and UL-102 are kin by series. */
export function seriesOf(id: string): string {
  const i = id.lastIndexOf('-');
  return i > 0 ? id.slice(0, i) : id;
}

/**
 * The kin lines out of the lit clusters. At most `seriesCap` faint series lines per lit cluster,
 * so a large series reads as a few threads, never a web.
 */
export function kinLines(lights: readonly KinLight[], clusterOf: readonly number[], lit: readonly number[], seriesCap = 6): KinLine[] {
  const out = new Map<string, KinLine>();
  for (const c of lit) {
    if (c < 0) continue;
    const mine = new Set<string>();
    const mySeries = new Set<string>();
    lights.forEach((l, i) => {
      if (clusterOf[i] !== c) return;
      for (const id of l.artworkIds ?? []) { mine.add(id); mySeries.add(seriesOf(id)); }
    });
    if (!mine.size) continue;
    let series = 0;
    lights.forEach((l, i) => {
      const o = clusterOf[i];
      if (o === undefined || o === c) return;
      const a = Math.min(c, o);
      const b = Math.max(c, o);
      const key = `${a}-${b}`;
      if ((l.artworkIds ?? []).some((id) => mine.has(id))) {
        out.set(key, { a, b, kin: 'design' });
      } else if (!out.has(key) && series < seriesCap && (l.artworkIds ?? []).some((id) => mySeries.has(seriesOf(id)))) {
        out.set(key, { a, b, kin: 'series' });
        series += 1;
      }
    });
  }
  return [...out.values()];
}
