import { useLayoutEffect, type RefObject } from 'react';

import type { Artwork } from '../../../types';
import { PIECE } from '../../collector/copy';
import { displayTitle } from '../workDisplay';

/*
 * His walk-through is written around one sample piece, Earth’s Breath of
 * Universal Language 1 (components/collector/copy.ts, PIECE: "Every screen
 * swaps in the real piece at runtime"). The live journey does that swap in
 * wired.tsx. The walk-through on a piece's own page does the same swap here,
 * on what the screens render, so his screens and his locked wording stay
 * exactly as he wrote them and only the piece's name and series change.
 */

export type PieceSwap = readonly (readonly [from: string, to: string])[];

/** "Universal Language 48" for a numbered series piece, else the series or the kind of work. */
export function seriesLine(art: Pick<Artwork, 'title' | 'series' | 'category'>): string {
  const n = /-\s*(\d+)\s*$/.exec(art.title)?.[1];
  if (art.series && n) return `${art.series} ${n}`;
  return art.series ?? art.category;
}

export function swapsFor(art: Pick<Artwork, 'title' | 'series' | 'category'>): PieceSwap {
  return [
    [PIECE.name, displayTitle(art)],
    [PIECE.series, seriesLine(art)],
  ];
}

export function swapText(text: string, swaps: PieceSwap): string {
  let out = text;
  for (const [from, to] of swaps) if (from && from !== to) out = out.split(from).join(to);
  return out;
}

const ATTRS = ['aria-label', 'title', 'placeholder', 'alt'];

function sweep(node: Node, swaps: PieceSwap): void {
  if (node.nodeType === Node.TEXT_NODE) {
    const before = node.nodeValue ?? '';
    const after = swapText(before, swaps);
    if (after !== before) node.nodeValue = after;
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const el = node as Element;
  for (const name of ATTRS) {
    const v = el.getAttribute(name);
    if (v) {
      const next = swapText(v, swaps);
      if (next !== v) el.setAttribute(name, next);
    }
  }
  for (const child of Array.from(el.childNodes)) sweep(child, swaps);
}

/** Keeps every word rendered under `root` naming the real piece, as screens change. */
export function useRealPieceWords(root: RefObject<HTMLElement | null>, swaps: PieceSwap | null): void {
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !swaps) return;
    sweep(el, swaps);
    const watch = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'childList') r.addedNodes.forEach((n) => sweep(n, swaps));
        else if (r.target) sweep(r.target, swaps);
      }
    });
    watch.observe(el, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    return () => watch.disconnect();
  }, [root, swaps]);
}
