import React from 'react';

import HonestLabel from '../../foundation/HonestLabel';
import TextSwitch from '../../foundation/TextSwitch';
import { LIGHT_MODES, type LightMode } from './lightModes';

/**
 * The light study, phase 1 stand-in. The four words apply a filter and a wash
 * to the one existing photograph, so the control and its URL (?light=) can be
 * tried now. It is labelled as a preview, and it is only ever rendered on the
 * v2 preview: the real study cross-fades between photographs from the light
 * set (creation list C11), never a filter.
 */
const LightStudy: React.FC<{
  value: LightMode;
  onChange: (value: LightMode) => void;
  children: React.ReactNode;
}> = ({ value, onChange, children }) => (
  <section aria-label="Light" data-light-study>
    <div className="v2-light" data-light={value}>{children}</div>
    <div className="mt-4 flex flex-col gap-2">
      <TextSwitch options={LIGHT_MODES} value={value} onChange={onChange} label="Light" size="text-xs" />
      <HonestLabel>Preview of the light study · filters on one photograph · waiting for C11 the light set</HonestLabel>
    </div>
  </section>
);

export default LightStudy;
