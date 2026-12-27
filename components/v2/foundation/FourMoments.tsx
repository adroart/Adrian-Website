import React, { useId } from 'react';

import { cutoutAt } from '../../../data/v2/cutouts';
import { GRID_MOMENTS } from '../../../data/v2/gridWords';
import type { Artwork } from '../../../types';
import { img } from '../../../utils/media';

/*
 * What this whole project is, in four pictures, for someone who has never heard
 * of it: a piece, the words people put into it, its light growing, and every
 * piece a light on one Earth. The same piece runs through the first three, so
 * the change is what the eye follows. Words are Adrian's own (GRID_MOMENTS).
 *
 * The drawings speak the language of "Feed your piece" in the Atlas (G69): thin
 * lines and soft light, never a badge or a count. No WebGL, so it can stand on
 * a page that already holds a globe.
 */

/** A few lines in someone's own hand, set down beneath the piece. A likeness of writing, so nobody's words are borrowed. */
const HAND = [
  'M60.0 152.0 c2.3 -3.9 3.4 -13.0 1.6 -13.0 s-1.4 12.3 3.0 13.0 c2.7 -2.1 4.0 -7.0 1.9 -7.0 s-1.6 6.6 3.5 7.0 c2.6 2.1 3.9 7.0 1.8 7.0 s-1.6 -6.6 3.4 -7.0 c2.1 -4.2 3.2 -14.0 1.5 -14.0 s-1.3 13.3 2.8 14.0M85.3 152.0 c2.6 -2.1 4.0 -7.0 1.9 -7.0 s-1.6 6.6 3.4 7.0 c2.6 -1.8 3.8 -6.0 1.8 -6.0 s-1.5 5.7 3.3 6.0 c2.2 -1.8 3.3 -6.0 1.5 -6.0 s-1.3 5.7 2.8 6.0 c2.7 -1.8 4.1 -6.0 1.9 -6.0 s-1.6 5.7 3.5 6.0 c2.5 -1.8 3.7 -6.0 1.7 -6.0 s-1.5 5.7 3.2 6.0 c2.3 -4.2 3.4 -14.0 1.6 -14.0 s-1.4 13.3 3.0 14.0M121.0 152.0 c2.3 -3.9 3.4 -13.0 1.6 -13.0 s-1.4 12.3 2.9 13.0 c2.2 -2.1 3.3 -7.0 1.6 -7.0 s-1.3 6.6 2.9 7.0 c2.6 2.1 4.0 7.0 1.8 7.0 s-1.6 -6.6 3.4 -7.0',
  'M60.0 171.0 c2.6 -4.2 4.0 -14.0 1.8 -14.0 s-1.6 13.3 3.4 14.0 c2.2 -1.8 3.3 -6.0 1.5 -6.0 s-1.3 5.7 2.9 6.0 c2.4 -4.2 3.6 -14.0 1.7 -14.0 s-1.4 13.3 3.1 14.0 c2.1 -1.8 3.2 -6.0 1.5 -6.0 s-1.3 5.7 2.7 6.0 c2.1 2.1 3.2 7.0 1.5 7.0 s-1.3 -6.6 2.7 -7.0 c2.3 2.1 3.4 7.0 1.6 7.0 s-1.4 -6.6 2.9 -7.0M93.4 171.0 c2.7 -4.2 4.1 -14.0 1.9 -14.0 s-1.6 13.3 3.5 14.0 c2.3 -2.1 3.5 -7.0 1.6 -7.0 s-1.4 6.6 3.0 7.0M109.5 171.0 c2.5 -4.2 3.7 -14.0 1.7 -14.0 s-1.5 13.3 3.2 14.0 c2.5 -2.1 3.8 -7.0 1.8 -7.0 s-1.5 6.6 3.3 7.0 c2.8 -1.8 4.1 -6.0 1.9 -6.0 s-1.7 5.7 3.6 6.0 c2.2 -2.1 3.4 -7.0 1.6 -7.0 s-1.3 6.6 2.9 7.0 c2.3 -1.8 3.5 -6.0 1.6 -6.0 s-1.4 5.7 3.0 6.0',
  'M60.0 190.0 c2.4 -2.1 3.6 -7.0 1.7 -7.0 s-1.4 6.6 3.1 7.0 c2.3 -1.8 3.4 -6.0 1.6 -6.0 s-1.4 5.7 3.0 6.0 c2.3 -2.1 3.5 -7.0 1.6 -7.0 s-1.4 6.6 3.0 7.0M80.0 190.0 c2.5 -3.9 3.8 -13.0 1.8 -13.0 s-1.5 12.3 3.3 13.0 c2.6 -4.2 3.9 -14.0 1.8 -14.0 s-1.5 13.3 3.3 14.0 c2.1 -2.1 3.2 -7.0 1.5 -7.0 s-1.3 6.6 2.8 7.0 c2.7 -2.1 4.0 -7.0 1.9 -7.0 s-1.6 6.6 3.5 7.0 c2.6 -1.8 3.9 -6.0 1.8 -6.0 s-1.6 5.7 3.4 6.0',
];
const Writing: React.FC = () => (
  <svg viewBox="0 0 200 200" className="v2-four-writing" aria-hidden="true">
    {HAND.map((d) => <path key={d} d={d} />)}
  </svg>
);

/** The Earth with its lights, each a glow with no edge (G37). Where they fall is a drawing, not a map of keepers. */
const Earth: React.FC = () => {
  const warm = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 200 200" className="v2-four-earth" aria-hidden="true">
      <defs>
        <radialGradient id={warm}>
          <stop offset="0" className="v2-how-stop-a" />
          <stop offset="0.35" className="v2-how-stop-b" />
          <stop offset="1" className="v2-how-stop-c" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="82" />
      <g className="v2-four-faint">
        <ellipse cx="100" cy="100" rx="30" ry="82" />
        <ellipse cx="100" cy="100" rx="62" ry="82" />
        <path d="M22 76 Q100 98 178 76 M22 126 Q100 148 178 126 M100 18 V182" />
      </g>
      {[[62, 62, 17], [140, 66, 13], [78, 138, 15], [150, 128, 18], [46, 106, 11], [108, 44, 10], [112, 98, 34]].map(([cx, cy, r]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={`url(#${warm})`} stroke="none" />
      ))}
    </svg>
  );
};

const FourMoments: React.FC<{ art: Pick<Artwork, 'id' | 'coverImage'>; className?: string }> = ({ art, className = '' }) => {
  // The piece alone on the dark where there is a cut-out; otherwise its photograph, whole.
  const src = cutoutAt(art, 780) ?? img(art.coverImage, { w: 600 });
  const piece = <img src={src} alt="" loading="lazy" decoding="async" />;
  const moments = [
    { key: 'piece', line: GRID_MOMENTS.piece, picture: piece },
    { key: 'words', line: GRID_MOMENTS.words, picture: <>{piece}<Writing /></> },
    { key: 'fire', line: GRID_MOMENTS.fire, picture: piece },
    { key: 'globe', line: GRID_MOMENTS.globe, picture: <Earth /> },
  ];
  return (
    <ol className={`v2-four ${className}`} data-four-moments>
      {moments.map((m) => (
        <li key={m.key} data-moment={m.key}>
          <div className="v2-four-picture">{m.picture}</div>
          <p className="font-body text-base leading-relaxed text-v2-ink">{m.line}</p>
        </li>
      ))}
    </ol>
  );
};

export default FourMoments;
