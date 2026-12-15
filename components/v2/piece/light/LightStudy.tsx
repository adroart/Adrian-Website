import React from 'react';

import HonestLabel from '../../foundation/HonestLabel';
import TextSwitch from '../../foundation/TextSwitch';
import { lightModesFor, type LightMode } from './lightModes';

/**
 * The light study, phase 1 stand-in. DAY · EVENING · LIT apply a wash to the
 * one existing photograph, so the control and its URL (?light=) can be tried
 * now. Lit shows only for a work with a lit photograph, which no work has yet
 * (C35). It is labelled a placeholder, and it is only ever rendered on the v2
 * preview: the real study cross-fades between photographs of the lights
 * (creation list C11), never a filter.
 */
const LightStudy: React.FC<{
  value: LightMode;
  onChange: (value: LightMode) => void;
  hasLit?: boolean;
  /** Rows that sit between the photograph and the light row (the take-apart words, the views). */
  between?: React.ReactNode;
  children: React.ReactNode;
}> = ({ value, onChange, hasLit = false, between, children }) => {
  const modes = lightModesFor(hasLit);
  const shown = modes.some((m) => m.value === value) ? value : 'day';
  return (
    <section aria-label="Light" data-light-study>
      <div className="v2-light" data-light={shown}>{children}</div>
      {between}
      <div className="mt-4 flex flex-col gap-2">
        <TextSwitch options={modes} value={shown} onChange={onChange} label="Light" className="justify-center" size="text-xs" />
        <HonestLabel kind="placeholder" className="text-center">Preview of the light · filters on one photograph · waiting for C11 the lights</HonestLabel>
      </div>
    </section>
  );
};

export default LightStudy;
