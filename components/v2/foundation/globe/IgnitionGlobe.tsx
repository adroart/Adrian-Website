import React, { useEffect, useRef } from 'react';

import { useReducedMotion } from '../useReducedMotion';
import { createIgnition, ignitionLines, type IgnitionFrame } from './ignition';
import type { GlobeHandle, SceneLight } from './renderer';

/**
 * The real globe at the moment a piece becomes a light (canon/why/totality.md
 * 8.2, step 4; ticket G4). It shows the true lights of today, turns to the
 * caretaker's city, and plays ignition.ts once. A tap anywhere completes it.
 *
 * The caller decides whether to show it at all: with placement off nothing on
 * the globe changes, so the caller skips straight to "You are Light N".
 *
 * The look (colours, sizes) comes from master.css through the renderer, so a
 * change of taste never touches this file.
 */
export interface IgnitionGlobeProps {
  /** the true lights of today, embers included, without the new one */
  lights: SceneLight[];
  /** the new light: their city, the piece's size, the glow it settles at */
  light: { lat: number; lng: number; size: number; glow: number };
  /** where the view starts; the studio when absent */
  from?: { lat: number; lng: number };
  /** indexes in `lights` of kindred pieces among the 64 (canon/rulings.md G29) */
  kin?: number[];
  /** how many nearest lights to join */
  nearest?: number;
  onDone?: () => void;
  className?: string;
  /** the words a screen reader hears, from the caller's own copy */
  label: string;
}

const STUDIO = { lat: -8.51, lng: 115.26 };

const IgnitionGlobe: React.FC<IgnitionGlobeProps> = ({ lights, light, from = STUDIO, kin = [], nearest = 3, onDone, className = '', label }) => {
  const reduced = useReducedMotion();
  const host = useRef<HTMLDivElement>(null);
  const glCanvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const player = useRef<ReturnType<typeof createIgnition> | null>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    if (!host.current || !glCanvas.current || !overlay.current) return undefined;
    let cancelled = false;
    let handle: GlobeHandle | null = null;
    let raf = 0;
    let finished = false;
    const index = lights.length;
    const scene = [...lights, { lat: light.lat, lng: light.lng, size: light.size, glow: light.glow, focus: true }];
    import('./renderer').then(({ createGlobe }) => {
      if (cancelled || !host.current || !glCanvas.current || !overlay.current) return;
      handle = createGlobe(host.current, glCanvas.current, overlay.current, 'ignition', reduced);
      handle.setScene({ lights: scene, centre: from });
      const ignition = createIgnition({
        from,
        to: { lat: light.lat, lng: light.lng },
        glow: light.glow,
        lines: ignitionLines(scene, light, kin, nearest, index),
        reducedMotion: reduced,
      });
      player.current = ignition;
      const step = () => {
        if (cancelled || !handle) return;
        const frame: IgnitionFrame = ignition.frame();
        handle.setIgnition(index, frame);
        if (frame.done) {
          if (!finished) {
            finished = true;
            doneRef.current?.();
          }
          return;
        }
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    });
    return () => {
      cancelled = true;
      if (raf) cancelAnimationFrame(raf);
      handle?.destroy();
      player.current = null;
    };
    // The moment plays once per mount; a change of lights mid way never restarts it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  return (
    <div
      ref={host}
      className={`v2-globe ${className}`}
      role="img"
      aria-label={label}
      data-globe-canvas="ignition"
      onClick={() => player.current?.complete()}
    >
      <canvas ref={glCanvas} className="v2-globe-layer" aria-hidden="true" />
      <canvas ref={overlay} className="v2-globe-layer" aria-hidden="true" />
    </div>
  );
};

export default IgnitionGlobe;
