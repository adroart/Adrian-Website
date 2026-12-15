import React from 'react';

/**
 * A thin vertical rule beside a work with its measured height in words
 * (features.md F5). Shown only when the size is known.
 */
const MeasuredRule: React.FC<{ cm: number | null; className?: string }> = ({ cm, className = '' }) => {
  if (!cm) return null;
  return (
    <div className={`flex flex-col items-center gap-2 self-stretch ${className}`} aria-label={`${cm} centimetres`}>
      <span className="block w-px flex-1 bg-v2-line-strong" aria-hidden="true" />
      <span className="v2-data text-v2-ink-muted [writing-mode:vertical-rl] rotate-180">{cm} cm</span>
      <span className="block w-px flex-1 bg-v2-line-strong" aria-hidden="true" />
    </div>
  );
};

export default MeasuredRule;
