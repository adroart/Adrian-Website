/**
 * One layer of a Dissection, back panel first. The real files drop in here:
 * either `svgPath` (path data in the layer's own viewBox, from the display
 * drawing build) or `url` (a pre-rendered layer image under /media/). Private
 * cut files never reach the browser; see dissection-and-light.md, Phase 1 viewer.
 */
export interface DissectionLayer {
  id: string;
  name: string;
  /** SVG path data, drawn in `viewBox`. */
  svgPath?: string;
  /** Or a layer image URL, used when there is no path. */
  url?: string;
  thicknessMm: number;
  material?: string;
  note?: string;
  /** A CSS colour for the path fill. Defaults to the v2 palette by depth. */
  fill?: string;
}

/** The packed 3D display model for the full tier (components/v2/three). */
export interface DissectionModel {
  url: string;
  key: string;
  /** How many photo skins sit beside the model (`<hash>-skin-N.webp`), back board first. */
  skins?: number;
}

/**
 * Pictures baked from the same 3D scene for the Light and Still tiers
 * (scripts/v2/bake-layer-frames.ts): `frame-00.webp` closed to the last frame
 * open, and `forward-1.webp` per sheet brought forward, back board first.
 */
export interface DissectionBaked {
  base: string;
  frames: number;
  /** How many `journey-NN.webp` frames of the scroll journey were baked (explode.ts journey). */
  journeyFrames?: number;
}

export interface DissectionSet {
  /** viewBox shared by every layer so they line up, e.g. "0 0 100 100". */
  viewBox: string;
  layers: DissectionLayer[];
  /** True for the random stand-in layers. Shows the placeholder label. */
  placeholder: boolean;
  /** Real 3D sheets on the full tier. Absent, every tier uses the pictures. */
  model?: DissectionModel;
  /** Baked frames for phones, data saver and reduced motion. */
  baked?: DissectionBaked;
}
