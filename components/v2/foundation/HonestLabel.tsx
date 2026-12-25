import React from 'react';

/**
 * What a picture is (features.md F7). The first word is always one of three:
 * PHOTOGRAPH (a camera pointed at the real thing), RENDER (anything made by a
 * computer or an image model), MODELLED ROOM (a modelled space). On the v2 preview a
 * fourth, PLACEHOLDER, marks stand-in content. A detail may follow after a
 * middle dot. The guard test fails when a take-apart, hall or room renders
 * without one.
 */
export const HONEST_KINDS = {
  photograph: 'Photograph',
  render: 'Render',
  modelled: 'Modelled room',
  placeholder: 'Placeholder',
} as const;

export type HonestKind = keyof typeof HONEST_KINDS;

const HonestLabel: React.FC<{ kind: HonestKind; children?: React.ReactNode; className?: string }> = ({ kind, children, className = '' }) => (
  <p className={`v2-data text-v2-ink-muted ${className}`} data-honest-label={kind}>
    {HONEST_KINDS[kind]}
    {children ? <> · <span className="v2-honest-note">{children}</span></> : null}
  </p>
);

export default HonestLabel;
