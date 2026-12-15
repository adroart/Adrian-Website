import React from 'react';

/**
 * The small label that says what a picture is (features.md F7): ROOM STUDY,
 * VIRTUAL HALL, PLACEHOLDER LAYERS. Anything that is not a photograph of the
 * real thing carries one, and the guard test fails when it is missing.
 */
const HonestLabel: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <p className={`v2-data text-v2-ink-muted ${className}`} data-honest-label>
    {children}
  </p>
);

export default HonestLabel;
