import React, { useEffect, useRef, useState } from 'react';

import HonestLabel from '../../foundation/HonestLabel';
import TextSwitch from '../../foundation/TextSwitch';
import { useReducedMotion } from '../../foundation/useReducedMotion';
import LayerList from './LayerList';
import LayerShape from './LayerShape';
import { layerCaption, MOMENTS, step, stillFor, type Moment, type TakeApartState } from './moments';
import { layerOffsets } from './offsets';
import type { DissectionLayer, DissectionSet } from './types';

/**
 * The take-apart, phase 1 placeholder (dissection-and-light.md). Plain DOM and
 * SVG with CSS 3D transforms: each layer is a flat plane pushed along the
 * depth with translateZ, and the stack turns with rotateX and rotateY as it
 * parts. No three.js and no mesh. The shapes are random until Adrian sends his
 * own vector files; the browser only ever gets softened layer pictures made
 * from them, never the vectors.
 *
 * Five moments: together, separating, open with a "3 of 8" caption on each
 * layer, one layer forward, back together. A horizontal slider pulls the layers
 * apart, so it never fights vertical scroll on a phone. The left and right
 * arrow keys step through the moments and then layer by layer. With reduced
 * motion there are five stills, one per moment, switched without movement.
 */
const Dissection: React.FC<{
  set: DissectionSet;
  title: string;
  initialSpread?: number;
}> = ({ set, title, initialSpread = 0 }) => {
  const reduced = useReducedMotion();
  const [state, setState] = useState<TakeApartState>({ spread: initialSpread, active: null });
  const [moment, setMoment] = useState<Moment>('together');
  const [stillLayer, setStillLayer] = useState(2);
  const stageRef = useRef<HTMLDivElement>(null);
  const [stagePx, setStagePx] = useState(300);
  const { layers, viewBox } = set;

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => setStagePx(Math.min(el.clientWidth * 0.55, 380)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [reduced]);

  const label = set.placeholder
    ? <HonestLabel kind="placeholder">Random shapes, not the real piece</HonestLabel>
    : <HonestLabel kind="render">Made from the artist's layer files</HonestLabel>;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    setState((s) => step(s, layers.length, e.key === 'ArrowRight' ? 1 : -1));
  };

  if (reduced) {
    const still = stillFor(moment, Math.min(stillLayer, layers.length - 1));
    return (
      <section aria-label={`${title}, take it apart`} data-dissection="still" data-moment={moment}>
        {label}
        <div ref={stageRef} className="mt-3">
          <Stack layers={layers} viewBox={viewBox} state={still} stagePx={stagePx} still />
        </div>
        <TextSwitch<Moment>
          options={MOMENTS.map((m) => ({ value: m.value, label: m.label }))}
          value={moment}
          onChange={setMoment}
          label="Moment"
          className="mt-4 justify-center"
          size="text-xs"
        />
        <Caption layers={layers} state={still} />
        <LayerList
          layers={layers}
          active={still.active}
          onSelect={(i) => {
            if (i === null) setMoment('open');
            else {
              setStillLayer(i);
              setMoment('forward');
            }
          }}
        />
      </section>
    );
  }

  const { spread } = state;
  return (
    <section aria-label={`${title}, take it apart`} data-dissection="3d">
      {label}
      <div
        ref={stageRef}
        className="mt-3"
        tabIndex={0}
        role="group"
        aria-label="The layers. Left and right arrow keys step through them."
        onKeyDown={onKeyDown}
      >
        <Stack layers={layers} viewBox={viewBox} state={state} stagePx={stagePx} />
      </div>
      <Caption layers={layers} state={state} />
      <div className="mt-4 flex items-center gap-4">
        <span className="v2-data text-v2-ink-muted" aria-hidden="true">Together</span>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={spread}
          onChange={(e) => setState({ spread: Number(e.target.value), active: null })}
          onKeyDown={onKeyDown}
          className="v2-range"
          aria-label="Pull the layers apart"
          aria-valuetext={state.active !== null
            ? layerCaption(state.active, layers.length, layers[state.active])
            : spread === 0 ? 'Together' : spread === 100 ? 'Open' : `${spread} percent apart`}
        />
        <span className="v2-data text-v2-ink-muted" aria-hidden="true">Apart</span>
      </div>
      <LayerList
        layers={layers}
        active={state.active}
        onSelect={(i) => setState((s) => ({ spread: i === null ? s.spread : 100, active: i }))}
      />
    </section>
  );
};

/** The stack of layer planes at one state. */
const Stack: React.FC<{ layers: DissectionLayer[]; viewBox: string; state: TakeApartState; stagePx: number; still?: boolean }> = ({
  layers, viewBox, state, stagePx, still = false,
}) => {
  const offsets = layerOffsets(layers.map((l) => l.thicknessMm), state.spread / 100, stagePx);
  const middle = (offsets.z[0] + offsets.z[offsets.z.length - 1]) / 2;
  const motion = still ? '' : 'transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none';
  return (
    <div className="relative h-[60svh] max-h-[520px] min-h-72 overflow-hidden [perspective:1400px]">
      <div
        className={`absolute left-1/2 top-1/2 [transform-style:preserve-3d] ${motion}`}
        style={{
          width: stagePx,
          height: stagePx,
          marginLeft: -stagePx / 2,
          marginTop: -stagePx / 2,
          transform: `rotateX(${offsets.rotateX}deg) rotateY(${offsets.rotateY}deg) translateZ(${-middle}px)`,
        }}
      >
        {layers.map((layer, i) => (
          <div
            key={layer.id}
            className={`absolute inset-0 ${motion}`}
            style={{
              transform: `translateZ(${offsets.z[i] + (state.active === i ? 30 : 0)}px)`,
              opacity: state.active === null || state.active === i ? 1 : 0.25,
            }}
            data-layer-index={i}
          >
            <LayerShape layer={layer} index={i} viewBox={viewBox} />
          </div>
        ))}
      </div>
    </div>
  );
};

/** The caption under the stage: the forward layer in the "3 of 8" form, or the count when open. */
const Caption: React.FC<{ layers: DissectionLayer[]; state: TakeApartState }> = ({ layers, state }) => (
  <p className="v2-data text-v2-ink-muted mt-3 text-center min-h-5" aria-live="polite" data-take-apart-caption>
    {state.active !== null
      ? layerCaption(state.active, layers.length, layers[state.active])
      : state.spread >= 100 ? `${layers.length} layers, back to front` : ''}
  </p>
);

export default Dissection;
