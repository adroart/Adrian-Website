import React from 'react';

/** The path in five words, CONVERSATION · ESTIMATE · DIRECTION · MAKING · and the last step. */
const Path: React.FC<{ steps: string[] }> = ({ steps }) => (
  <ol className="flex flex-wrap gap-x-3 gap-y-2 v2-caps text-xs text-v2-ink-muted" aria-label="The path">
    {steps.map((s, i) => (
      <li key={s} className="flex items-center gap-3">
        {i > 0 && <span aria-hidden="true">·</span>}
        <span>{s}</span>
      </li>
    ))}
  </ol>
);

export default Path;
