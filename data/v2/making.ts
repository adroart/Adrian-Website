import type { Artwork } from '../../types';

/**
 * Coming into form (spaces.md section 8, backlog 2I): five stations, each a
 * picture and one sentence. The sentences are Adrian's own, quoted word for
 * word from his writings until he writes one per station (C30). The pictures
 * are chapters of his own studio film (CHAPTERS below): real footage of the
 * laser, the airbrush and the hands, never a computer picture (H12, P27). Lit
 * always has the finished photograph. The drawing time lapse (C36) opens Drawn;
 * until it arrives Drawn is the finished piece with its drawing around it.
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
  /** A short silent chapter that plays on its own and repeats, with no controls. */
  loop?: boolean;
  /** True when the film is made by a computer from his own model, so its label says Render. */
  rendered?: boolean;
}

/**
 * Chapters cut from the studio film Adrian already has (the opening's film,
 * todo/plans/rebuild/revamp-art/hero-studio.mp4), one per act of the making.
 * They show the studio at work, not the piece on the page, and every label
 * says so. No chapter for the sketch: that waits for his time lapse (C36).
 */
const chapter = (name: string, label: string): StationMedia => ({
  kind: 'film',
  src: `/v2/film/making/${name}.mp4`,
  poster: `/v2/film/making/${name}.jpg`,
  label,
  loop: true,
});

export const CHAPTERS = {
  cutting: chapter('cutting', 'The laser cutting a sheet, in the studio'),
  painting: chapter('painting', 'Airbrushing a cut layer, in the studio'),
  gluing: chapter('gluing', 'Setting a stone by hand, in the studio'),
  crystals: chapter('crystals', 'Crystals set in a finished piece'),
  finished: chapter('finished', 'A finished piece, close'),
} as const;

export interface Station {
  stage: Stage;
  /** Adrian's sentence, word for word. */
  line: string;
  /** The writing the sentence comes from (content/stories slug), or 'adrian' once he writes it for the station. */
  source: string;
  media?: StationMedia;
}

export const STATIONS: Station[] = [
  {
    stage: 'Drawn',
    line: 'When I create a mandala, my mind often leaves as my pencil moves.',
    source: 'the-mandala-series',
  },
  {
    stage: 'Cut',
    media: CHAPTERS.cutting,
    line: 'The laser creates the precise geometry.',
    source: 'the-mandala-series',
  },
  {
    stage: 'Painted',
    media: CHAPTERS.painting,
    line: 'Airbrushing allows for organic gradients that the computer cannot replicate.',
    source: 'the-practice-creation',
  },
  {
    stage: 'Assembled',
    media: CHAPTERS.gluing,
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
 * The finished piece with its drawing around it (Adrian, 16 December: "I love
 * the idea of a finished piece having a sketch around it"; look B, R15). Until
 * his drawing time lapse arrives (C36) the lines are drawn by the page; when it
 * does, its film goes here and plays where the piece stands.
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

/**
 * The pencil sketch of a piece (P36; Adrian, 17 and 18 December 2026: "The
 * sketch part needs to be generated by Astra as a render to make the art look
 * like a pencil sketch that then can fade into the actual piece"). One picture
 * per piece, rendered from its own photograph, partly unfinished, on a clear
 * ground. Until a piece has one, the page draws its outline in pencil. The
 * prompt is in todo/plans/rebuild/framework/creation-list.md, C51.
 */
export const SKETCH_RENDERS: Readonly<Record<string, string>> = {
  // Astra, 18 December 2026: pale pencil on a clear ground, lined up on the photograph. The file is the
  // cut-out's frame enlarged 1.21 times about its centre (the page shows it that much larger; master.css). Prompts and the
  // other candidates: todo/plans/rebuild/mockups/making-astra/.
  'SIG-105': '/v2/making/sketch-SIG-105.webp',
};

/**
 * The wall the finished piece hangs on at the end of the making (Adrian, 18
 * December 2026: "the background for the art piece could be better when it's
 * on the wall"): a dark hand-plastered wall with one soft light, rendered by
 * Astra. Preview only, like every render, until a real wall is photographed (C26).
 */
export const MAKING_WALL = '/v2/renders/making/wall.jpg';

/**
 * A piece's layers as flat pictures, each sheet alone and straight on, once in
 * bare wood and once painted, all in one frame so they lie exactly on one
 * another and on the closed stack (Adrian, 19 December 2026: "the drawing is
 * actually not moving and it's just moving to one layer of the cutting [...]
 * that one layer expands into multiple layers stacked as they're being
 * painted"). `first` is the sheet the drawing becomes; `order` is how the
 * others join it. Small softened pictures, never the cut file: each sheet's
 * outline is baked from the layer model (bake-layer-frames.ts --solo N
 * --solo-spread 0, 900 by 675); bare-N is pale wood with a burned laser edge
 * drawn inside that outline, painted-N is the piece's own photograph cut to
 * that outline (so the painted stack is the photograph), and blank is the
 * whole board the laser starts from (Adrian, 19 December 2026, P43: "the
 * textures for the wood and the layers for the painting [...] not quite right").
 */
export const MAKING_LAYERS: Readonly<Record<string, { base: string; first: number; order: readonly number[] }>> = {
  // The top sheet is the one cut (Adrian, 19 December 2026: "use the top layer for what's being cut"); the others join beneath it.
  'SIG-105': { base: '/v2/making/layers-SIG-105', first: 6, order: [5, 4, 3, 2, 1] },
};

/**
 * How the layers come together in the making (Adrian, 18 December 2026: "make
 * sure the piece coming together as you're scrolling down is really cool"):
 * they stand deep and turned, and seat one after another, back board first,
 * the front frame last. Since 19 December 2026 the painted stack first splits
 * apart into this pose, then seats. `theme` drives the live 3D sheets; `baked` is the same
 * movement as pictures, for the devices that cannot run them
 * (bake-layer-frames.ts with --theme set to this theme).
 */
export const TOGETHER_LOOK: Readonly<Record<string, { theme: { openDepth: number; turnX: number; turnY: number; stagger: number; shadows: boolean }; baked: { base: string; frames: number }; bakedOnly?: boolean }>> = {
  'SIG-105': {
    // The split as the Blender take-apart thread staged it (Adrian, 19 December 2026, P42: "It should be more apart.
    // Maybe up to down [...] It could be very cinematic"): 72 frames, straight on when closed, the sheets parting top
    // to bottom, no shadows. The live sheets cannot match that staging, so every device shows these frames (bakedOnly);
    // `theme` is kept for the day the live scene can.
    theme: { openDepth: 0.95, turnX: 10, turnY: 28, stagger: 0.6, shadows: false },
    baked: { base: '/v2/take-apart/creation-unfolding/making', frames: 72 },
    bakedOnly: true,
  },
};

/**
 * Where the gemstones are set at the crystals step, as shares of the piece's
 * own picture, x then y, in the order they arrive: the eight around the
 * centre, then the one in the centre (Adrian, 19 December 2026: "we put eight
 * gemstones on it with one in the center"). Drawn light, not a photograph of
 * stones, until the crystals roll is filmed (C47).
 */
export const CRYSTAL_POINTS: Readonly<Record<string, ReadonlyArray<readonly [number, number]>>> = {
  'SIG-105': [
    [0.5, 0.345], [0.59, 0.39], [0.627, 0.5], [0.59, 0.61], [0.5, 0.655], [0.41, 0.61], [0.373, 0.5], [0.41, 0.39],
    [0.5, 0.5],
  ],
};

/**
 * How one piece is made (rulings P24 to P30). Adrian's order, 16 December
 * 2026, 12:51 UTC: the sketch on paper; the cutting (the engraving instead, on
 * an engraved piece); the painting; the
 * layers glued together; the crystals set (gluing first, his note of 13:30
 * UTC); on the wall, where the view draws back
 * and the piece hangs in a beautiful place (his note of 13:56 UTC, P32). The steps a
 * piece shows come from its own material line in the catalogue, so an
 * engraving never claims paint and a piece without stones never claims
 * crystals. A piece with no material on record walks his full order.
 */
export type ElementKey = 'sketch' | 'cutting' | 'engraving' | 'painting' | 'crystals' | 'assembling' | 'wall' | 'finished';

export interface MakingElement {
  key: ElementKey;
  name: string;
  /** Adrian's sentence for this act, word for word, where he has written one (C30 for the rest). */
  line?: string;
  /** The part of this piece's material line this act put there. */
  material?: string;
  /** Footage of this act: his studio film, or a render from his own 3D model. */
  film?: StationMedia;
  /** During this step the piece beside the steps is its real 3D layers, brought together by the scroll (P36). */
  together?: boolean;
  /** The creation list item that takes this step's place, or fills it, when Adrian makes it. */
  waitsFor?: 'C36' | 'C43' | 'C44' | 'C45' | 'C46' | 'C47' | 'C48' | 'C50' | 'C51' | 'C26';
}

const lineOf = (stage: Stage): string => STATIONS.find((s) => s.stage === stage)!.line;

export function makingFor(art: Pick<Artwork, 'material' | 'category'> & { id?: string }): MakingElement[] {
  const parts = (art.material ?? '').split(',').map((p) => p.trim()).filter(Boolean);
  const part = (re: RegExp) => parts.find((p) => re.test(p));
  const known = parts.length > 0 && !/mixed/i.test(art.material ?? '');
  const etched = part(/etch|engrav/i);
  const wood = part(/wood/i);
  const paint = part(/acrylic|paint/i);
  const stones = part(/gem|crystal|stone/i);
  const out: MakingElement[] = [{ key: 'sketch', name: 'The sketch', line: lineOf('Drawn'), waitsFor: 'C51' }];
  if (etched) {
    out.push({ key: 'engraving', name: 'The engraving', line: lineOf('Cut'), material: etched, film: CHAPTERS.cutting, waitsFor: 'C44' });
  } else {
    out.push({ key: 'cutting', name: 'The cutting', line: lineOf('Cut'), material: wood, film: CHAPTERS.cutting, waitsFor: 'C43' });
  }
  if (paint || !known) out.push({ key: 'painting', name: 'The painting', line: lineOf('Painted'), material: paint, film: CHAPTERS.painting, waitsFor: 'C45' });
  if (!etched) {
    // Cut, coloured, then the layers come together, then the stones are set (P31, P36). No roll beside
    // the gluing: the piece itself is the show, its real layers closing as the reader scrolls.
    out.push({ key: 'assembling', name: 'The layers, glued together', line: lineOf('Assembled'), together: true, waitsFor: 'C46' });
    // The studio clip of a stone being set with tweezers.
    if (stones || !known) out.push({ key: 'crystals', name: 'The crystals', material: stones, film: CHAPTERS.gluing, waitsFor: 'C47' });
  }
  if (art.category === 'Objects') {
    out.push({ key: 'finished', name: 'Finished', line: lineOf('Lit'), film: CHAPTERS.finished, waitsFor: 'C48' });
  } else {
    out.push({ key: 'wall', name: 'On the wall', line: lineOf('Lit'), film: CHAPTERS.finished, waitsFor: 'C48' });
  }
  return out;
}

/**
 * The making is one page, his process, not a page for every piece (P35;
 * Adrian, 16 December 2026: "The how it is made is not supposed to be for
 * every single piece. It's a process that I allow people to see into.").
 */
export const MAKING_PATH = '/making';

/**
 * The pieces that carry a door into the process: only the piece the process
 * is shown on. He adds a piece here when he wants its page to open the making.
 */
export const MAKING_DOORS: readonly string[] = [SKETCH_WORK];

/**
 * The process as /making tells it: his whole order, on the piece it is shown
 * on. It is his way of making, not this piece's parts list, so no step is
 * left out for what one piece happens to carry (the crystals are always there).
 */
export function processFor(art: Pick<Artwork, 'category'> & { id?: string }): MakingElement[] {
  return makingFor({ id: art.id, category: art.category, material: undefined });
}

export const opensMaking = (art: { id: string }): boolean => MAKING_DOORS.includes(art.id);
