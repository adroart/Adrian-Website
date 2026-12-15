/**
 * The Making (spaces.md section 8): the five stations and the bench journal.
 * Phase 1 has the station names only. Each station's photograph or clip waits
 * for C18, its sentence for C30, and the first journal entry for C21.
 */
export const STATIONS = ['Drawn', 'Cut', 'Painted', 'Assembled', 'Finished'] as const;

/** The work carried through the five stations. Until C18 exists, the opening work stands in. */
export const STATIONS_WORK = 'UL-102';

export interface BenchEntry {
  slug: string;
  date: string;
  title: string;
  kind: 'watch' | 'listen' | 'read';
  body: string;
}

/** Dated bench entries. Empty until Adrian sends the first one (C21). */
export const BENCH_ENTRIES: BenchEntry[] = [];
