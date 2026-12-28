import React, { useRef } from 'react';

import type { WorkExperience } from '../../../data/v2/experience';
import type { Artwork } from '../../../types';
import { isAddedPhotoKey } from '../../../utils/addedWorks';
import { img } from '../../../utils/media';
import { cutoutAt } from '../../../data/v2/cutouts';

/** Three areas of the existing photograph, as points the picture zooms toward (no new photography). */
export const CROPS = ['30% 30%', '50% 50%', '70% 68%'] as const;
/** How far the picture moves in for a detail. */
export const DETAIL_SCALE = 3.2;

export type Look =
  | { kind: 'whole'; label: string }
  | { kind: 'crop'; at: string; label: string }
  | { kind: 'photo'; src: string; label: string };

/** Every way to look at the piece: the whole piece, the three details, then any real extra photographs. */
export function looksFor(art: Pick<Artwork, 'title'> & Partial<Pick<Artwork, 'images'>>, exp: WorkExperience | undefined, title: string): Look[] {
  const looks: Look[] = [{ kind: 'whole', label: 'The whole piece' }];
  CROPS.forEach((at, i) => looks.push({ kind: 'crop', at, label: `${title}, detail ${i + 1} of 3 from the photograph` }));
  for (const c of exp?.closeups ?? []) looks.push({ kind: 'photo', src: c.src, label: `${art.title}, ${c.line}` });
  const views = exp?.views ?? {};
  for (const [k, src] of Object.entries(views)) if (src) looks.push({ kind: 'photo', src, label: `${art.title}, ${k === 'inUse' ? 'in use' : k}` });
  // The further photographs of a work added in Studio: he chose each one for this page.
  (art.images ?? []).filter(isAddedPhotoKey).forEach((src, i) => looks.push({ kind: 'photo', src, label: `${title}, photograph ${i + 2}` }));
  return looks;
}

/** Reads ?look=n, kept inside the looks there are. */
export function parseLook(raw: string | null, count: number): number {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 && n < count ? n : 0;
}

/**
 * Look closer (Adrian, 23:51 16 December 2026: "the detailed pieces for the
 * art should be on the left next to the how it's made and when you click them
 * they can swap the pictures"). Under the making door on a computer, one row
 * under the art on a phone. The first tile is the whole piece, the way back.
 * One choice at a time, like radio buttons: arrow keys move and choose, Home
 * returns to the whole piece. `value` is -1 while the visitor has moved the
 * picture themselves, so no tile is chosen.
 */
const CloseUps: React.FC<{
  art: Pick<Artwork, 'id' | 'coverImage' | 'title'>;
  looks: Look[];
  value: number;
  onChange: (n: number) => void;
  className?: string;
  where: 'rail' | 'row';
}> = ({ art, looks, value, onChange, className = '', where }) => {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const whole = cutoutAt(art, 300) ?? img(art.coverImage, { w: 400 });
  // The same picture the main frame shows (the cut-out where there is one), so a tile and its detail always match.
  const big = cutoutAt(art, 900) ?? img(art.coverImage, { w: 900 });
  const pick = (n: number) => {
    onChange(n);
    refs.current[n]?.focus();
    const frame = document.querySelector('.v2-piece-frame');
    frame?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  };
  const onKey = (e: React.KeyboardEvent) => {
    const last = looks.length - 1;
    let n = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = value === last ? 0 : value + 1;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = value === 0 ? last : value - 1;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = last;
    if (n < 0) return;
    e.preventDefault();
    pick(n);
  };
  return (
    <section aria-label="Look closer" className={`v2-closeups v2-closeups-${where} ${className}`} data-look-closer={where}>
      <p className="v2-caps text-xs text-v2-ink-muted" aria-hidden="true">Look closer</p>
      <div role="radiogroup" aria-label="Look closer" className="v2-closeups-tiles" onKeyDown={onKey}>
        {looks.map((l, i) => (
          <button
            key={i}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="radio"
            aria-checked={i === value}
            aria-label={l.label}
            tabIndex={i === Math.max(0, value) ? 0 : -1}
            onClick={() => pick(i)}
            className="v2-closeup"
            data-look={l.kind}
          >
            {l.kind === 'whole' && <img src={whole} alt="" className="object-contain" />}
            {l.kind === 'crop' && <span className="v2-closeup-crop" style={{ backgroundImage: `url("${big}")`, backgroundPosition: l.at }} />}
            {l.kind === 'photo' && <img src={img(l.src, { w: 300 })} alt="" className="object-cover" />}
          </button>
        ))}
      </div>
    </section>
  );
};

export default CloseUps;
