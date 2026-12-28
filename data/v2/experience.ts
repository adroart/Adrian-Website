/**
 * Version 2 per-work experience records (todo/plans/rebuild/framework/structure.md,
 * Data model additions). One record per work, keyed by the catalogue id in
 * data/mockData.ts. A work with no record is a normal photo-only piece.
 *
 * Phase 1 holds the five hero pieces, facts only: what the catalogue already
 * states. No layer stack, light set, close-up or story is entered until Adrian
 * makes it (creation list C02, C05 to C12, C20 to C29), and a layer stack is
 * never public without an approval date.
 */
import type { Artwork } from '../../types';

export interface LayerFact {
  /** 1 = back panel, counting toward the viewer. */
  n: number;
  /** Softened layer picture, raster only, under /media/image/. Never a vector. */
  image: string;
  name: string;
  material: string;
  thicknessMm: number;
  gapMm?: number;
  finish?: string;
  note?: string;
}

export interface WorkExperience {
  workId: string;
  physical?: {
    [size: string]: {
      widthCm: number;
      heightCm: number;
      depthCm?: number;
      weightKg?: number;
      hanging?: string;
    };
  };
  drawing?: string;
  /** The take-apart: flat softened layer pictures, no mesh. Captions read "3 of 8" from n and stack.length. */
  layers?: {
    size: string;
    /** The five moments, for reduced motion and weak phones. */
    stills: { together: string; separating: string; open: string; forward: string; back: string };
    stack: LayerFact[];
    approvedBy: 'Adrian';
    approvedOn: string;
  };
  /** Each word of the view row shows only when its key is set. Front is light.moods.day. */
  views?: {
    side?: string;
    scale?: string;
    back?: string;
    inUse?: string;
    worn?: string;
  };
  light?: {
    size: string;
    /** lit = its own light on, in the dark. */
    moods: { day: string; evening?: string; lit?: string };
    ring?: Array<{ clock: string; src: string }>;
    surfaceMap?: string;
  };
  /** The strip under the Close view. */
  closeups?: Array<{
    kind: 'grain' | 'detail' | 'signature';
    src: string;
    line: string;
  }>;
  storyIds?: string[];
  roomDefaultSize?: string;
  cutout?: string;
}

/** Square Universal Language sizes, as the catalogue states them ("90 cm square"). */
const UL_SQUARE = {
  '29 cm': { widthCm: 29, heightCm: 29 },
  '58 cm': { widthCm: 58, heightCm: 58 },
  '90 cm': { widthCm: 90, heightCm: 90 },
};

/**
 * The five hero pieces, in the order of the creation list. Only facts the
 * catalogue states are entered. Light Codes LC-100 (12 in, 30 cm) and SIG-107
 * (47 in by 30 in, hung upright) wait for C02 before a physical
 * record is entered; the room view falls back to the catalogue line for them.
 */
export const EXPERIENCES: WorkExperience[] = [
  { workId: 'UL-102', physical: UL_SQUARE, roomDefaultSize: '90 cm' },
  { workId: 'LC-100' },
  // A round mandala, 8.5 in (22 cm) across.
  { workId: 'MAN-004', physical: { 'one size': { widthCm: 22, heightCm: 22 } } },
  { workId: 'SIG-107' },
  { workId: 'UL-100', physical: UL_SQUARE, roomDefaultSize: '58 cm' },
];

export const HERO_WORK_IDS = EXPERIENCES.map((e) => e.workId);

/**
 * The work that opens the site: Metamorphosis, shown, not sold there (Adrian,
 * 16 December 2026, R21: "not to buy here on main", and his 12:26 note that it
 * forms from particles). Its sizes and buying live on its own piece page.
 */
export const OPENING_WORK = 'SIG-112';

export function experienceFor(workId: string): WorkExperience | undefined {
  return EXPERIENCES.find((e) => e.workId === workId);
}

/** A public Dissection needs a layer stack with Adrian's approval date. */
export function hasApprovedLayers(exp: WorkExperience | undefined): boolean {
  return !!exp?.layers?.approvedOn && exp.layers.stack.length > 0;
}

const IN_TO_CM = 2.54;

/**
 * Works whose catalogue line gives the sides in the other order from how the
 * piece hangs, read off their photographs: Path of the Ordinary is upright
 * ("47 in by 30 in"), Mystic's Journey and Fluma are wide ("38 in by 81 in",
 * "12x23.5 Inches"). Left as written, the room fits the piece into a sideways
 * box and draws it far too small (Adrian, 16 December 2026).
 */
const SIDES_SWAPPED: ReadonlySet<string> = new Set(['SIG-107', 'SIG-106', 'LC-110']);

/**
 * Width and height in centimetres for one size of a work: the measured record
 * first, then the size label ("90 cm", square for the series that are square or
 * round), then the catalogue dimensions line. null when nothing says.
 */
export function physicalFor(
  art: Pick<Artwork, 'id' | 'series' | 'dimensions'>,
  size: string,
): { widthCm: number; heightCm: number; measured: boolean } | null {
  // A stand sits on a table: its one measurement is across the lotus, not a box on a wall.
  if (art.id.startsWith('OBJ-')) return null;
  const p = statedSize(art, size);
  if (!p || p.measured || !SIDES_SWAPPED.has(art.id)) return p;
  return { widthCm: p.heightCm, heightCm: p.widthCm, measured: false };
}

function statedSize(
  art: Pick<Artwork, 'id' | 'series' | 'dimensions'>,
  size: string,
): { widthCm: number; heightCm: number; measured: boolean } | null {
  const measured = experienceFor(art.id)?.physical?.[size];
  if (measured) return { widthCm: measured.widthCm, heightCm: measured.heightCm, measured: true };

  const label = size.match(/^(\d+(?:\.\d+)?)\s*cm$/i);
  const squareSeries = art.series === 'Universal Language' || art.series === 'Mandala' || art.series === 'Light Codes';
  if (label && squareSeries) {
    const cm = Number(label[1]);
    return { widthCm: cm, heightCm: cm, measured: false };
  }

  // A size that names both sides, width first ("71 cm x 58 cm", as works added in Studio say it).
  const both = size.match(/^(\d+(?:\.\d+)?)\s*cm\s*x\s*(\d+(?:\.\d+)?)\s*cm$/i);
  if (both) return { widthCm: Number(both[1]), heightCm: Number(both[2]), measured: false };

  const text = art.dimensions ?? '';
  const cms = [...text.matchAll(/(\d+(?:\.\d+)?)\s*cm/gi)].map((m) => Number(m[1]));
  if (cms.length >= 2) return { widthCm: cms[0], heightCm: cms[1], measured: false };
  if (cms.length === 1) return { widthCm: cms[0], heightCm: cms[0], measured: false };
  const ins = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(?:in\b|inch|")/gi)].map((m) => Number(m[1]));
  const pair = text.match(/(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*in/i);
  if (pair) return { widthCm: Math.round(Number(pair[1]) * IN_TO_CM), heightCm: Math.round(Number(pair[2]) * IN_TO_CM), measured: false };
  if (ins.length >= 2) return { widthCm: Math.round(ins[0] * IN_TO_CM), heightCm: Math.round(ins[1] * IN_TO_CM), measured: false };
  if (ins.length === 1) return { widthCm: Math.round(ins[0] * IN_TO_CM), heightCm: Math.round(ins[0] * IN_TO_CM), measured: false };
  if (label) {
    const cm = Number(label[1]);
    return { widthCm: cm, heightCm: cm, measured: false };
  }
  return null;
}
