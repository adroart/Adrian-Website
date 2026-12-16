import React, { useEffect, useRef, useState } from 'react';

import { unpackModel, type LayerMesh } from './model/pack';
import type { TakeApartHandle } from './TakeApartScene';
import { theme as makeTheme, type TakeApartTheme } from './theme';

export interface ModelRef {
  /** The packed model, served only to this site's pages (functions/v2/model). */
  url: string;
  key: string;
  /** Photo skins beside it, `<hash>-skin-N.webp`, back board first. */
  skins?: number;
}

const skinCache = new Map<string, Promise<ImageBitmap[]>>();

/** The photo skins, fetched through the same locked door as the model. Empty when there are none. */
export function loadSkins(ref: ModelRef): Promise<ImageBitmap[]> {
  if (!ref.skins || typeof createImageBitmap === 'undefined') return Promise.resolve([]);
  let p = skinCache.get(ref.url);
  if (!p) {
    const base = ref.url.replace(/\.bin$/, '');
    p = Promise.all(
      Array.from({ length: ref.skins }, (_, i) =>
        fetch(`${base}-skin-${i + 1}.webp`, { credentials: 'same-origin', headers: { 'X-Layer-Model': '1' } })
          .then((r) => {
            if (!r.ok) throw new Error(`skin ${r.status}`);
            return r.blob();
          })
          .then((b) => createImageBitmap(b)),
      ),
    );
    // A missing skin falls back to the theme's wood, never to an error.
    p = p.catch(() => []);
    skinCache.set(ref.url, p);
  }
  return p;
}

const cache = new Map<string, Promise<LayerMesh>>();

/** Fetch and unpack a layer model once per page view. */
export function loadLayerModel(ref: ModelRef): Promise<LayerMesh> {
  let p = cache.get(ref.url);
  if (!p) {
    p = fetch(ref.url, { credentials: 'same-origin', headers: { 'X-Layer-Model': '1' } })
      .then((r) => {
        if (!r.ok) throw new Error(`model ${r.status}`);
        return r.arrayBuffer();
      })
      .then((buf) => unpackModel(buf, ref.key));
    p.catch(() => cache.delete(ref.url));
    cache.set(ref.url, p);
  }
  return p;
}

/**
 * The full tier of the take-apart: the real sheets in 3D. This file and
 * TakeApartScene are one lazy chunk with three.js, loaded only when a page
 * shows a take-apart on a device that can run it. Any failure (no WebGL, the
 * model not loading, a lost context) calls onFail and the Dissection drops to
 * the baked frames without a message.
 */
const TakeApart3D: React.FC<{
  model: ModelRef;
  spread: number;
  active: number | null;
  themeOverrides?: Partial<TakeApartTheme>;
  onFail: () => void;
  className?: string;
  /** The scroll journey, 0 to 1 (explode.ts): when set, spread and active are ignored and the wall is drawn. */
  journey?: number;
}> = ({ model, spread, active, themeOverrides, onFail, className = '', journey }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handle = useRef<TakeApartHandle | null>(null);
  const latest = useRef({ spread, active, journey });
  latest.current = { spread, active, journey };
  const wall = journey !== undefined;
  const [ready, setReady] = useState(false);
  const themeKey = JSON.stringify(themeOverrides ?? {});

  useEffect(() => {
    let cancelled = false;
    let made: TakeApartHandle | null = null;
    Promise.all([loadLayerModel(model), loadSkins(model), import('./TakeApartScene')])
      .then(([mesh, skins, { createTakeApartScene }]) => {
        if (cancelled || !canvasRef.current) return;
        made = createTakeApartScene(canvasRef.current, mesh, makeTheme(JSON.parse(themeKey)), { wall, skins });
        handle.current = made;
        if (latest.current.journey !== undefined) made.setJourney(latest.current.journey, true);
        else made.pose(latest.current.spread / 100, latest.current.active);
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) onFail();
      });
    const canvas = canvasRef.current;
    const lost = (e: Event) => {
      e.preventDefault();
      onFail();
    };
    canvas?.addEventListener('webglcontextlost', lost);
    return () => {
      cancelled = true;
      canvas?.removeEventListener('webglcontextlost', lost);
      made?.destroy();
      handle.current = null;
    };
    // onFail is stable enough; the model and theme decide a rebuild.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model.url, model.key, model.skins, themeKey, wall]);

  useEffect(() => {
    if (journey !== undefined) handle.current?.setJourney(journey);
    else handle.current?.setTarget(spread / 100, active);
  }, [spread, active, journey, ready]);

  // Pause when off screen.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([e]) => handle.current?.setVisible(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const onPointerMove = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    handle.current?.setPointer(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
  };

  return (
    <canvas
      ref={canvasRef}
      className={`block w-full h-full ${className}`}
      aria-hidden="true"
      data-take-apart-canvas={ready ? 'ready' : 'loading'}
      onPointerMove={onPointerMove}
      onPointerLeave={() => handle.current?.setPointer(0, 0)}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
};

export default TakeApart3D;
