import React from 'react';

const FIGURE_CM = 178;

/**
 * The work beside a 178 cm figure line, both to the same scale (spaces.md, the
 * Piece, Size). A rule, not a picture of a person: a thin upright line with its
 * height in words, and the work as an outline at its own width and height,
 * hung with its centre at 150 cm.
 */
const SizeCompare: React.FC<{ widthCm: number; heightCm: number; measured: boolean }> = ({ widthCm, heightCm, measured }) => {
  const gap = 40;
  const totalW = 30 + gap + widthCm + 20;
  const totalH = Math.max(FIGURE_CM, 150 + heightCm / 2) + 10;
  const workBottom = 150 - heightCm / 2;
  const y = (cm: number) => totalH - cm;
  return (
    <figure className="flex flex-col gap-3">
      <svg viewBox={`0 0 ${totalW} ${totalH}`} className="w-full max-w-xs h-56" role="img" aria-label={`The work, ${widthCm} by ${heightCm} cm, beside a ${FIGURE_CM} cm figure line`}>
        <line x1={0} x2={totalW} y1={y(0)} y2={y(0)} style={{ stroke: 'var(--color-v2-line-strong)' }} strokeWidth={0.8} />
        <line x1={15} x2={15} y1={y(0)} y2={y(FIGURE_CM)} style={{ stroke: 'var(--color-v2-ink-muted)' }} strokeWidth={1.2} />
        <line x1={9} x2={21} y1={y(FIGURE_CM)} y2={y(FIGURE_CM)} style={{ stroke: 'var(--color-v2-ink-muted)' }} strokeWidth={1.2} />
        <rect
          x={30 + gap}
          y={y(workBottom + heightCm)}
          width={widthCm}
          height={heightCm}
          fill="none"
          style={{ stroke: 'var(--color-v2-brass)' }}
          strokeWidth={1.2}
        />
      </svg>
      <figcaption className="v2-data text-v2-ink-muted">
        {widthCm} × {heightCm} cm beside a {FIGURE_CM} cm figure line{measured ? '' : ' · from the catalogue size'}
      </figcaption>
    </figure>
  );
};

export default SizeCompare;
