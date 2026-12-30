import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';

import { isPreview } from '../isPreview';
import { useAtlasField, warmthOf } from '../useAtlasField';
import { useReducedMotion } from '../useReducedMotion';
import { FULL_ARCHIVE } from '../../../../data/mockData';
import { sampleArrivals } from '../../../../utils/arrivals';
import { studioEmbers } from '../../../../utils/studioEmbers';
import { PUBLIC_VENUES } from '../../../../data/v2/globe/venues';
import { composeLights, describeGlobe, focusIndex, type ComposedLights, type GlobeLightPoint } from './lights';
import type { FocusPoint, GlobeHandle, GlobeMode } from './renderer';

export type { FocusPoint, GlobeHandle, GlobeMode } from './renderer';

const SIGNATURE = new Set(FULL_ARCHIVE.filter((art) => art.isSignaturePiece).map((art) => art.id));

/** How the Atlas dresses its lights: how present each one is, whether the line joining them may show, and the chosen one (G82, G86). */
export interface GlobeArrangement {
  level: (light: GlobeLightPoint) => number;
  ordered: boolean;
  chosen: string | null;
}

/** What is at the place in the middle of the zoomed Atlas (ruling A21). */
export interface AtlasHere {
  label: string;
  kind: string;
  workIds: string[];
}

/** The lights and their description for a page, shared by the globe and the words beside it. */
export function useGlobeLights(work?: { id: string; title: string }): ComposedLights & { focus: number; description: string } {
  const { placements, field } = useAtlasField();
  const preview = isPreview();
  return useMemo(() => {
    // Every work not yet placed rests at the studio as its own dim ember (G6), spiralled there (G30).
    const embers = studioEmbers(FULL_ARCHIVE, [...(placements ?? []).map((p) => p.artworkId), ...PUBLIC_VENUES.map((v) => v.workId)], warmthOf(field));
    const composed = composeLights(placements, preview, undefined, embers, SIGNATURE, preview ? sampleArrivals(FULL_ARCHIVE) : []);
    // Development only: ?stress=N adds N stand-in lights, to check the globe holds up at thousands (A34).
    if (import.meta.env.DEV && typeof window !== 'undefined') {
      const n = Math.min(10000, Number(new URLSearchParams(window.location.search).get('stress')) || 0);
      let seed = 7;
      const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const towns = Array.from({ length: 300 }, () => [r() * 130 - 55, r() * 360 - 180]);
      for (let i = 0; i < n; i += 1) {
        const [lat, lng] = i % 3 ? towns[Math.floor(r() * towns.length)] : [r() * 130 - 55, r() * 360 - 180];
        composed.lights.push({ lat, lng, kind: 'placeholder', label: 'Stress', artworkIds: [], size: 0.8 + r() * 0.8, glow: r() });
      }
    }
    return { ...composed, focus: focusIndex(composed.lights, work?.id), description: describeGlobe(composed, work) };
  }, [placements, field, preview, work?.id, work?.title]);
}

/**
 * The one globe of version 2 (Adrian, 16 December 2026: the horizon, number 8
 * and the pull back, with grid lines where all the artworks connect). Every
 * work is a warm light; thin brass great circles join the lights into one web
 * over the planet, and the current work's light and its lines are brighter.
 *
 * Modes: `horizon`, the curve of a huge world along the bottom of a band (G2);
 * `behind`, the globe turning slowly behind a piece (8); `pullback`, driven by
 * the parent through the handle's setProgress (7); `atlas`, turning, and
 * turnable by drag or the arrow keys.
 *
 * Lazy: nothing is drawn and the earth picture is not fetched until the globe
 * is near the screen. It stops when off screen or when the tab is hidden, the
 * pixel ratio is capped at 2, and with reduced motion it is a still.
 */
const GlobeCanvas = forwardRef<GlobeHandle | null, {
  mode: GlobeMode;
  work?: { id: string; title: string };
  className?: string;
  /** When the words are given beside the globe, it is hidden from screen readers. */
  decorative?: boolean;
  /** Called every frame with the work's light on screen, for a line drawn to it. */
  onFocusPoint?: (p: FocusPoint | null) => void;
  /** On the Atlas: a light was tapped; its work's id (journeys J5). */
  onPickWork?: (workId: string) => void;
  /** On the Atlas: a claimed light was tapped; its key (G82). Takes the place of onPickWork for those. */
  onPickLight?: (key: string) => void;
  /** On the Atlas, zoomed in: the works at the place in the middle of the view, or null (ruling A21). */
  onHere?: (here: AtlasHere | null) => void;
  arrangement?: GlobeArrangement | null;
}>(({ mode, work, className = '', decorative = false, onFocusPoint, onPickWork, onPickLight, onHere, arrangement = null }, ref) => {
  const hereCb = useRef(onHere);
  const hereKey = useRef('');
  hereCb.current = onHere;
  const focusCb = useRef(onFocusPoint);
  focusCb.current = onFocusPoint;
  const pickCb = useRef(onPickWork);
  pickCb.current = onPickWork;
  const pickKeyCb = useRef(onPickLight);
  pickKeyCb.current = onPickLight;
  const lightsRef = useRef<ReturnType<typeof useGlobeLights>['lights']>([]);
  const reduced = useReducedMotion();
  const data = useGlobeLights(work);
  const host = useRef<HTMLDivElement>(null);
  const glCanvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const handle = useRef<GlobeHandle | null>(null);
  const progress = useRef(0);
  const arrived = useRef(1);
  const dived = useRef(0);
  const faced = useRef(false);
  const [near, setNear] = useState(false);
  const [live, setLive] = useState(false);

  useImperativeHandle(ref, () => ({
    setScene: (s) => handle.current?.setScene(s),
    setProgress: (p, arrive = 1) => {
      progress.current = p;
      arrived.current = arrive;
      handle.current?.setProgress(p, arrive);
    },
    setVisible: (v) => handle.current?.setVisible(v),
    turn: (d) => handle.current?.turn(d),
    setIgnition: (i, f) => handle.current?.setIgnition(i, f),
    zoomBy: (f) => handle.current?.zoomBy(f),
    flyTo: (lat, lng, z) => handle.current?.flyTo(lat, lng, z),
    home: () => handle.current?.home(),
    lookAt: (place) => handle.current?.lookAt(place),
    dive: (u) => {
      dived.current = u;
      handle.current?.dive(u);
    },
    arrange: (l, m, c) => handle.current?.arrange(l, m, c),
    send: (from, to, ms) => handle.current?.send(from, to, ms),
    onFocus: (l) => handle.current?.onFocus(l),
    onPick: (l) => handle.current?.onPick(l),
    onHere: (l) => handle.current?.onHere(l),
    destroy: () => undefined,
  }), []);

  // Lazy: wake when within a screen of the viewport, then pause whenever it leaves.
  useEffect(() => {
    const el = host.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return undefined;
    }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setNear(true);
      handle.current?.setVisible(entry.isIntersecting);
    }, { rootMargin: '400px 0px' });
    io.observe(el);
    // The land is fetched a good way before that, so it is there when the planet is reached.
    const early = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      early.disconnect();
      import('./renderer').then(({ warmEarth }) => warmEarth()).catch(() => undefined);
    }, { rootMargin: '300% 0px' });
    early.observe(el);
    return () => { io.disconnect(); early.disconnect(); };
  }, []);

  useEffect(() => {
    if (!near || !host.current || !glCanvas.current || !overlay.current) return undefined;
    let cancelled = false;
    let made: GlobeHandle | null = null;
    import('./renderer').then(({ createGlobe }) => {
      if (cancelled || !host.current || !glCanvas.current || !overlay.current) return;
      made = createGlobe(host.current, glCanvas.current, overlay.current, mode, reduced);
      handle.current = made;
      made.setProgress(progress.current, arrived.current);
      made.dive(dived.current);
      made.onFocus((p) => focusCb.current?.(p));
      made.onPick((i) => {
        const picked = lightsRef.current[i];
        if (picked?.key && pickKeyCb.current) pickKeyCb.current(picked.key);
        else if (picked?.artworkIds[0]) pickCb.current?.(picked.artworkIds[0]);
      });
      made.onHere((members) => {
        if (!hereCb.current) return;
        const ls = (members ?? []).map((i) => lightsRef.current[i]).filter(Boolean);
        const next = ls.length === 0 ? null : {
          label: ls[0].label,
          kind: ls[0].kind,
          workIds: [...new Set(ls.flatMap((l) => l.artworkIds))],
        };
        // Only a real change reaches the page, so the panel never rebuilds under a finger.
        const key = next ? `${next.label}|${next.workIds.join(',')}` : '';
        if (key === hereKey.current) return;
        hereKey.current = key;
        hereCb.current(next);
      });
      setLive(true);
    });
    return () => {
      cancelled = true;
      made?.destroy();
      handle.current = null;
      setLive(false);
    };
  }, [near, mode, reduced]);

  useEffect(() => {
    if (!live || !handle.current) return;
    const { lights, focus } = data;
    lightsRef.current = lights;
    const centre = lights[focus] ?? lights[0];
    handle.current.setScene({
      lights: lights.map((l, i) => ({ lat: l.lat, lng: l.lng, size: l.size, glow: l.glow, focus: !!work && i === focus, artworkIds: l.artworkIds, key: l.key, number: l.number, legacy: l.legacy, rare: l.rare })),
      centre: { lat: centre.lat, lng: centre.lng },
    });
  }, [live, data, work?.id]);

  // After the scene, so a new set of lights is dressed as well.
  useEffect(() => {
    if (!live || !handle.current) return;
    handle.current.arrange(arrangement ? data.lights.map(arrangement.level) : null, arrangement?.ordered ?? false, arrangement?.chosen ?? null);
    // A page opened at one number begins facing it.
    if (!faced.current && arrangement) {
      const at = data.lights.find((l) => l.key && l.key === arrangement.chosen);
      if (at) handle.current.flyTo(at.lat, at.lng, 1);
      if (at || !arrangement.chosen) faced.current = true;
    }
  }, [live, data, arrangement]);

  const atlas = mode === 'atlas';
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!handle.current) return;
    const step = { ArrowLeft: -10, ArrowRight: 10 }[e.key];
    const zoom = { '+': 1.6, '=': 1.6, '-': 1 / 1.6, _: 1 / 1.6 }[e.key];
    if (step) {
      e.preventDefault();
      handle.current.turn(step);
    } else if (zoom) {
      e.preventDefault();
      handle.current.zoomBy(zoom);
    }
  };

  const label = atlas
    ? `${data.description} Drag to turn it, scroll or pinch to come closer, or use the arrow keys and the plus and minus keys. Many lights at one place circle that place; closer in, they part to the cities where they live.`
    : data.description;

  return (
    <div
      ref={host}
      className={`v2-globe ${className}`}
      role={decorative ? undefined : atlas ? 'group' : 'img'}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative || undefined}
      tabIndex={atlas ? 0 : undefined}
      onKeyDown={atlas ? onKeyDown : undefined}
      data-globe-canvas={mode}
      data-globe-state={reduced || mode === 'horizon' ? 'still' : mode === 'pullback' || mode === 'standing' ? 'scroll' : 'turning'}
      data-globe-lights={data.lights.length}
      data-globe-sample={data.sample || undefined}
    >
      <canvas ref={glCanvas} className="v2-globe-layer" aria-hidden="true" />
      <canvas ref={overlay} className="v2-globe-layer" aria-hidden="true" />
    </div>
  );
});

GlobeCanvas.displayName = 'GlobeCanvas';

export default GlobeCanvas;
