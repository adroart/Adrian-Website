/**
 * Coming into form (spaces.md section 8, backlog 2I): five stations, each a
 * picture from one locked camera position and one sentence. The sentences are
 * Adrian's own, quoted word for word from his writings until he writes one per
 * station (C30). A station's picture is a real photograph or clip once he sends
 * it (C18); until then the preview shows a stand-in study of the finished work,
 * labelled, and the live site shows the sentence alone. Lit always has the
 * finished photograph. The drawing time lapse (C36) opens Drawn.
 */
export const STAGES = ['Drawn', 'Cut', 'Painted', 'Assembled', 'Lit'] as const;
export type Stage = (typeof STAGES)[number];

/** The work carried through the five stages. Until C18 exists, the opening work stands in. */
export const STAGES_WORK = 'UL-102';

export interface StationMedia {
  kind: 'photograph' | 'film' | 'render';
  /** Image id for a photograph, media key for a film. */
  src: string;
  poster?: string;
  captions?: string;
  durationSec?: number;
  /** What the picture shows, after the honest label word. */
  label: string;
}

export interface Station {
  stage: Stage;
  /** Adrian's sentence, word for word. */
  line: string;
  /** The writing the sentence comes from (content/stories slug), or 'adrian' once he writes it for the station. */
  source: string;
  media?: StationMedia;
  /** A Codex render standing in on the v2 preview only, until `media` exists. */
  previewMedia?: StationMedia;
}

const render = (name: string, label: string): StationMedia => ({ kind: 'render', src: `/v2/renders/making/M-${name}.jpg`, label });

export const STATIONS: Station[] = [
  {
    stage: 'Drawn',
    previewMedia: render('drawn', 'a placeholder mandala, drawn in pencil'),
    line: 'When I create a mandala, my mind often leaves as my pencil moves.',
    source: 'the-mandala-series',
  },
  {
    stage: 'Cut',
    previewMedia: render('cut', 'the layers cut, unpainted'),
    line: 'The laser creates the precise geometry.',
    source: 'the-mandala-series',
  },
  {
    stage: 'Painted',
    previewMedia: render('painted', 'the layers airbrushed'),
    line: 'Airbrushing allows for organic gradients that the computer cannot replicate.',
    source: 'the-practice-creation',
  },
  {
    stage: 'Assembled',
    previewMedia: render('assembled', 'the layers stacked and sanded'),
    line: 'The patience required to wait for the kettle is the same patience required to sand a piece of walnut to a mirror finish.',
    source: 'path-tea',
  },
  {
    stage: 'Lit',
    line: 'The result is a piece that feels both made by a machine and born from a dream.',
    source: 'the-practice-creation',
  },
];

/** The line that opens the page, from How I Create. */
export const MAKING_LEAD = {
  line: 'I start with silence. Before the laser is turned on, before the wood is selected, there is the intention.',
  source: 'the-practice-creation',
};

/**
 * Hands at the bench. Until Adrian films one close clip (C23), the existing
 * studio film from the opening stands in: it is real footage of the making.
 */
export const HANDS_FILM: StationMedia = {
  kind: 'film',
  src: '/media/video/adrian-website/site/hero/studio-creation-process.mp4',
  poster: '/media/image/video-posters/adrian-website/site/hero/studio-creation-process',
  label: 'The studio',
};

/**
 * The opening band (Adrian's look E10-A, 16 December 2026): the studio on the
 * left, the finished piece in the middle, the bench on the right, all dark and
 * warm. Existing photographs only; each slot takes a new picture as data.
 */
export const MAKING_BAND = {
  left: { image: 'adriancreation_onklg1', alt: 'Adrian Rasmussen in the studio, making a piece' },
  centreWork: 'SIG-105',
  right: { image: 'comission_qhcdmn', alt: 'Detail of a layered piece on the bench' },
} as const;

/**
 * The finished piece with its drawing around it (Adrian, 16 December: "I love
 * the idea of a finished piece having a sketch around it"). Until his drawing
 * time lapse arrives (C36) the construction lines are drawn by the page; when
 * it does, its film goes here and plays inside the same frame.
 */
export const SKETCH_WORK = 'SIG-105';
export const SKETCH_FILM: StationMedia | null = null;

/**
 * Adrian speaking ("this is where I can talk and people can feel me"). Empty
 * until he records it (C20, with bench sound C37); the page keeps a quiet slot.
 */
export const MAKING_VOICE: StationMedia | null = null;

export interface BenchEntry {
  slug: string;
  date: string;
  title: string;
  kind: 'watch' | 'listen' | 'read';
  body: string;
  media?: StationMedia;
}

/** Dated bench entries, listed in the Journal. Empty until Adrian sends the first one (C21). */
export const BENCH_ENTRIES: BenchEntry[] = [];

/**
 * Which station is in view, from the visible share of each station (0 to 1).
 * The most visible wins; ties go to the later one, so scrolling down never
 * snaps back. Returns the previous index when nothing is visible.
 */
export function activeStation(ratios: number[], previous = 0): number {
  let best = -1;
  let bestRatio = 0;
  ratios.forEach((r, i) => {
    if (r > 0 && r >= bestRatio) {
      best = i;
      bestRatio = r;
    }
  });
  return best === -1 ? previous : best;
}
