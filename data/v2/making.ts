/**
 * Coming into form (spaces.md section 8): the five stages and the bench
 * entries. Phase 1 has the stage names only. Each stage's photograph or clip
 * waits for C18, its sentence for C30, the drawing time lapse for C36, and the
 * first bench entry for C21.
 */
export const STAGES = ['Drawn', 'Cut', 'Painted', 'Assembled', 'Lit'] as const;

/** The work carried through the five stages. Until C18 exists, the opening work stands in. */
export const STAGES_WORK = 'UL-102';

export interface BenchEntry {
  slug: string;
  date: string;
  title: string;
  kind: 'watch' | 'listen' | 'read';
  body: string;
}

/** Dated bench entries, listed in the Journal. Empty until Adrian sends the first one (C21). */
export const BENCH_ENTRIES: BenchEntry[] = [];
