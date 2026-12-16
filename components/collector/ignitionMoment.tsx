import React, { lazy, Suspense, useState } from 'react';

import type { IgnitionScene } from './ignitionScene';

const IgnitionGlobe = lazy(() => import('../v2/foundation/globe/IgnitionGlobe'));

/**
 * Step 4 of the moment a piece becomes a light (canon/why/totality.md 8.2):
 * the real globe turns to their city and their light comes on, then the
 * locked "You are Light N" screen (`children`) follows. A tap completes it.
 *
 * Plays once per journey (the caller's ref). With placement off the caller
 * never renders this: nothing on the globe changes and they are Light N all
 * the same.
 */
export const IgnitionMoment: React.FC<{
  scene: IgnitionScene & { light: NonNullable<IgnitionScene['light']> };
  /** what a screen reader hears while it plays */
  label: string;
  onDone?: () => void;
  children: React.ReactNode;
}> = ({ scene, label, onDone, children }) => {
  const [done, setDone] = useState(false);
  if (done) return <>{children}</>;
  return (
    <div data-collector="ignition" style={{ position: 'absolute', inset: 0, background: '#120d09' }}>
      <Suspense fallback={null}>
        <IgnitionGlobe
          lights={scene.lights}
          light={scene.light}
          kin={scene.kin}
          label={label}
          onDone={() => { onDone?.(); setDone(true); }}
          className="absolute inset-0"
        />
      </Suspense>
    </div>
  );
};
