import React from 'react';

/** The path in five words, CONVERSATION · ESTIMATE · DIRECTION · MAKING · and the last step, counted along one line. */
const Path: React.FC<{ steps: string[] }> = ({ steps }) => (
  <ol className="v2c-path" aria-label="The path">
    {steps.map((s, i) => (
      <li key={s} data-now={i === 0 ? '' : undefined} aria-current={i === 0 ? 'step' : undefined}>
        <span className="v2-data" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
        <span className="v2-data">{s}</span>
      </li>
    ))}
  </ol>
);

export default Path;
