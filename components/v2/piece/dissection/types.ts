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

export interface DissectionSet {
  /** viewBox shared by every layer so they line up, e.g. "0 0 100 100". */
  viewBox: string;
  layers: DissectionLayer[];
  /** True for the random stand-in layers. Shows the placeholder label. */
  placeholder: boolean;
}
