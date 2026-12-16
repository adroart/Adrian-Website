import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import {
  FIRE_LOOKS,
  createFire,
  feed,
  fireCentre,
  isFireLook,
  step,
  type FireLook,
  type FireState,
} from '../../../utils/dreamFire';
import HonestLabel from '../foundation/HonestLabel';
import { isPreview } from '../foundation/isPreview';
import { useReducedMotion } from '../foundation/useReducedMotion';

/*
 * Spreading a dream (canon/rulings.md G35): one shared fire that words are
 * fed into. Adrian, 16 December 2026: "like feeding a galactic fire. You are
 * putting your words and dreams into this fire of consciousness... and
 * sharing it with the community."
 *
 * The words already shining on the board drift in slowly from the edges; a
 * visitor's own words burst apart where they wrote them, gather, and pour
 * in, and the fire flares. Nothing typed here is sent anywhere: a dream is
 * placed through the caretaker's garden. All motion comes from
 * utils/dreamFire.ts; this file only draws it, so a 3D look can replace the
 * drawing without touching the machinery. PLACEHOLDER LOOK: three looks are
 * offered on the preview for Adrian to pick (?fire=fire|galaxy|seed).
 */

const BRASS = '212,172,104';
const EMBER = '236,140,72';
const PALE = '243,231,207';

function draw(ctx: CanvasRenderingContext2D, s: FireState, look: FireLook, w: number, h: number) {
  ctx.clearRect(0, 0, w, h);
  const c = fireCentre(w, h);
  const base = Math.min(w, h);
  const heat = s.heat;
  ctx.globalCompositeOperation = 'lighter';

  if (look === 'galaxy') {
    // a slow disc of light: two faint arms turning round the core
    for (let arm = 0; arm < 2; arm += 1) {
      for (let i = 0; i < 90; i += 1) {
        const k = i / 90;
        const a = s.time * 0.12 + arm * Math.PI + k * Math.PI * 2.4;
        const r = base * 0.04 + k * base * 0.42;
        const x = c.x + Math.cos(a) * r;
        const y = c.y + Math.sin(a) * r * 0.42;
        ctx.fillStyle = `rgba(${BRASS},${(0.05 + 0.1 * heat) * (1 - k)})`;
        ctx.beginPath();
        ctx.arc(x, y, 2 + (1 - k) * 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // the core: brightest at its centre, fading out
  const coreR = base * (0.12 + 0.22 * heat);
  const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, coreR);
  const tint = look === 'fire' ? EMBER : BRASS;
  g.addColorStop(0, `rgba(${PALE},${0.55 + 0.4 * heat})`);
  g.addColorStop(0.25, `rgba(${tint},${0.35 + 0.35 * heat})`);
  g.addColorStop(1, `rgba(${tint},0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(c.x, c.y, coreR, 0, Math.PI * 2);
  ctx.fill();

  if (look === 'fire') {
    // tongues of flame rising from the core
    for (let i = 0; i < 7; i += 1) {
      const sway = Math.sin(s.time * 1.7 + i * 1.3) * base * 0.03;
      const tall = base * (0.12 + 0.22 * heat) * (0.7 + 0.3 * Math.sin(s.time * 2.3 + i));
      const x = c.x + (i - 3) * base * 0.022 + sway;
      const fg = ctx.createRadialGradient(x, c.y - tall * 0.55, 0, x, c.y - tall * 0.55, tall * 0.6);
      fg.addColorStop(0, `rgba(${PALE},${0.12 + 0.18 * heat})`);
      fg.addColorStop(0.5, `rgba(${EMBER},${0.08 + 0.12 * heat})`);
      fg.addColorStop(1, `rgba(${EMBER},0)`);
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.ellipse(x, c.y - tall * 0.55, tall * 0.28, tall * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (look === 'seed') {
    // a ring of light breathing round the seed
    const pr = base * (0.2 + 0.05 * Math.sin(s.time * 1.2)) * (0.8 + 0.4 * heat);
    ctx.strokeStyle = `rgba(${BRASS},${0.12 + 0.2 * heat})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(c.x, c.y, pr, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (const sp of s.sparks) {
    const a = Math.max(0, sp.life / sp.max);
    ctx.fillStyle = `rgba(${look === 'fire' ? EMBER : PALE},${0.7 * a})`;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 0.8 + 1.6 * a, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const seed of s.seeds) {
    const dist = Math.hypot(seed.x - c.x, seed.y - c.y);
    const near = Math.min(1, dist / (base * 0.5));
    const size = (seed.strength >= 1 ? 20 : 15) * (0.45 + 0.55 * near);
    ctx.font = `${size}px Lora, Georgia, serif`;
    ctx.fillStyle = `rgba(${PALE},${(seed.strength >= 1 ? 0.95 : 0.6) * (0.25 + 0.75 * near)})`;
    ctx.fillText(seed.word, seed.x, seed.y);
  }
}

const DreamFire: React.FC<{ shining: string[] }> = ({ shining }) => {
  const reduced = useReducedMotion();
  const preview = isPreview();
  const [params, setParams] = useSearchParams();
  const rawLook = params.get('fire');
  const look: FireLook = isFireLook(rawLook) ? rawLook : 'fire';
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useRef<FireState>(createFire());
  const size = useRef({ w: 0, h: 0 });
  const [typed, setTyped] = useState('');
  const shiningRef = useRef(shining);
  shiningRef.current = shining;

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    let frame = 0;
    let last = performance.now();
    let visible = true;
    let nextDrift = 0.8;
    let drift = 0;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const { width, height } = el.getBoundingClientRect();
      size.current = { w: width, h: height };
      el.width = Math.round(width * dpr);
      el.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    io.observe(el);

    if (reduced) {
      // a still fire, no motion
      const s = createFire();
      s.heat = 0.55;
      draw(ctx, s, look, size.current.w, size.current.h);
      return () => { ro.disconnect(); io.disconnect(); };
    }

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = (now - last) / 1000;
      last = now;
      if (!visible) return;
      const { w, h } = size.current;
      nextDrift -= dt;
      const words = shiningRef.current;
      if (nextDrift <= 0 && words.length && state.current.seeds.length < 40) {
        // a shining dream drifts in from an edge, one at a time
        const text = words[drift % words.length];
        drift += 1;
        const side = drift % 2 ? 0.18 : 0.82;
        feed(state.current, text.split(/\s+/).slice(0, 6).join(' '), { x: w * side, y: h * 0.2 }, 0.35, Math.min(260, w * 0.35));
        nextDrift = 4 + (drift % 3);
      }
      step(state.current, dt, look, w, h);
      draw(ctx, state.current, look, w, h);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
    };
  }, [look, reduced]);

  const offer = (e: React.FormEvent) => {
    e.preventDefault();
    const text = typed.trim();
    if (!text) return;
    const { w, h } = size.current;
    feed(state.current, text, { x: w / 2, y: h * 0.86 }, 1, Math.min(420, w * 0.8));
    setTyped('');
  };

  return (
    <section aria-labelledby="fire-heading" className="flex flex-col gap-4" data-v2="dream-fire" data-fire-look={look}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
        <h2 id="fire-heading" className="v2-heading">Feed the fire</h2>
        {preview && (
          <div className="flex gap-4" role="group" aria-label="Look">
            {FIRE_LOOKS.map((l) => (
              <button
                key={l.value}
                type="button"
                className="v2-word text-xs"
                aria-pressed={look === l.value}
                onClick={() => setParams((prev) => {
                  const next = new URLSearchParams(prev);
                  next.set('fire', l.value);
                  return next;
                }, { replace: true, preventScrollReset: true })}
              >
                {l.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="relative w-full h-[58svh] min-h-80 max-h-[44rem]">
        <canvas
          ref={canvas}
          className="absolute inset-0 w-full h-full"
          role="img"
          aria-label="One shared fire. Shining dreams drift into it, and words you offer burst apart, gather, and pour in."
          data-fire-canvas
        />
        <form onSubmit={offer} className="absolute inset-x-0 bottom-3 flex justify-center px-4">
          <label className="sr-only" htmlFor="fire-words">Words to offer the fire</label>
          <input
            id="fire-words"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="what you love, what you dream"
            maxLength={200}
            className="w-full max-w-md bg-transparent border-b border-v2-line focus:border-v2-brass outline-none font-body text-v2-ink text-center py-2"
          />
        </form>
      </div>
      {preview
        ? <HonestLabel kind="placeholder">Try it. Your words stay on this screen; a dream is placed from its piece</HonestLabel>
        : <p className="v2-data text-v2-ink-muted">Your words stay on this screen · a dream is placed from its piece</p>}
    </section>
  );
};

export default DreamFire;
