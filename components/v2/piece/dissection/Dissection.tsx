import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';

import HonestLabel from '../../foundation/HonestLabel';
import TextSwitch from '../../foundation/TextSwitch';
import { useCapability } from '../../foundation/useCapability';
import { useReducedMotion } from '../../foundation/useReducedMotion';
import { frameFor, scrollSpread } from '../../three/explode';
import LayerList from './LayerList';
import LayerShape from './LayerShape';
import { layerCaption, MOMENTS, step, stillFor, type Moment, type TakeApartState } from './moments';
import { layerOffsets } from './offsets';
import type { DissectionLayer, DissectionSet } from './types';

/** The 3D sheets: their own lazy chunk, with three.js behind it. */
const TakeApart3D = lazy(() => import('../../three/TakeApart3D'));

/**
 * The take-apart (dissection-and-light.md; backlog 2C). One set of controls,
 * three ways of drawing, picked by the device tier (capability.ts):
 *   full  · the real sheets in 3D, extruded from Adrian's layer file
 *           (components/v2/three), when the set has a model;
 *   light · pictures baked from that same 3D scene, scrubbed by the slider;
 *   still · reduced motion: five stills, switched without movement.
 * A set with no model and no baked pictures (the random placeholder) draws
 * flat SVG planes with CSS 3D transforms, as phase 1 did. Any 3D failure
 * drops to the baked pictures silently. The browser never gets the vectors:
 * only a simplified, packed display mesh, or pictures.
 *
 * On desktop the stack also parts as the section scrolls into view; the
 * slider and the arrow keys always work and the last one used wins.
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
  const tier = useCapability();
  const [failed3d, setFailed3d] = useState(false);
  const onFail = useCallback(() => setFailed3d(true), []);
  const [state, setStateRaw] = useState<TakeApartState>({ spread: initialSpread, active: null });
  // A hand on the slider, the keys or the layer list wins over scrolling for a moment.
  const manualAt = useRef(0);
  const setState: typeof setStateRaw = useCallback((v) => {
    manualAt.current = Date.now();
    setStateRaw(v);
  }, []);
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

  const draw: 'model' | 'baked' | 'planes' = set.model && tier === 'full' && !failed3d ? 'model' : set.baked ? 'baked' : 'planes';

  // Scroll linked parting, desktop pointers only, never with reduced motion.
  const sectionRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (reduced || typeof window === 'undefined' || !window.matchMedia?.('(pointer: fine)').matches) return undefined;
    let ticking = false;
    let lastY = window.scrollY;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const el = sectionRef.current;
        if (!el || Math.abs(window.scrollY - lastY) < 2) return;
        lastY = window.scrollY;
        if (Date.now() - manualAt.current < 1500) return;
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) return;
        const next = Math.round(scrollSpread(r.top + r.height / 2, window.innerHeight) * 100);
        setStateRaw((s) => (s.active === null && s.spread !== next ? { spread: next, active: null } : s));
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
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
          {set.baked
            ? <BakedStage set={set} state={still} />
            : <Stack layers={layers} viewBox={viewBox} state={still} stagePx={stagePx} still />}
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
    <section
      ref={sectionRef}
      aria-label={`${title}, take it apart`}
      data-dissection="3d"
      data-draw={draw}
      data-spread={spread}
      data-active={state.active ?? undefined}
    >
      {label}
      <div
        ref={stageRef}
        className="mt-3"
        tabIndex={0}
        role="group"
        aria-label="The layers. Left and right arrow keys step through them."
        onKeyDown={onKeyDown}
      >
        {draw === 'model' && set.model ? (
          <div className={STAGE}>
            <Suspense fallback={set.baked ? <BakedStage set={set} state={state} /> : null}>
              <TakeApart3D model={set.model} spread={spread} active={state.active} onFail={onFail} />
            </Suspense>
          </div>
        ) : draw === 'baked' ? (
          <BakedStage set={set} state={state} />
        ) : (
          <Stack layers={layers} viewBox={viewBox} state={state} stagePx={stagePx} />
        )}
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

const STAGE = 'relative h-[60svh] max-h-[520px] min-h-72 overflow-hidden';

/**
 * The baked pictures for a state: the frame nearest the spread, or the sheet
 * brought forward. Every frame is the same 3D scene, so tiers match.
 */
const BakedStage: React.FC<{ set: DissectionSet; state: TakeApartState }> = ({ set, state }) => {
  const baked = set.baked!;
  const src = state.active !== null
    ? `${baked.base}/forward-${state.active + 1}.webp`
    : `${baked.base}/frame-${String(frameFor(state.spread / 100, baked.frames)).padStart(2, '0')}.webp`;
  // Warm the cache with the whole sequence once, so scrubbing never flickers.
  useEffect(() => {
    for (let f = 0; f < baked.frames; f += 1) {
      const im = new Image();
      im.src = `${baked.base}/frame-${String(f).padStart(2, '0')}.webp`;
    }
  }, [baked.base, baked.frames]);
  return (
    <div className={`${STAGE} flex items-center justify-center`}>
      <img
        src={src}
        alt=""
        draggable={false}
        onContextMenu={(e) => e.preventDefault()}
        className="max-h-full max-w-full object-contain select-none"
        data-baked-frame={src.split('/').pop()}
      />
    </div>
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
