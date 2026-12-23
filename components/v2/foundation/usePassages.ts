import { useEffect, type RefObject } from 'react';

/**
 * Passages between the parts of a page (Adrian, 23 December 2026, 15:37: "The
 * transition from every work into the commission, into the quote, into the
 * writing, and the effects between that should be fifty times better").
 *
 * One way of moving for the whole site: every block marked [data-pass] gets
 * two numbers as the page scrolls, written as CSS variables on the block:
 *   --in  0 while it is below the screen, rising to 1 as its top reaches the
 *         upper third of the screen;
 *   --out 0 while it is in view, rising to 1 as it leaves at the top.
 * The CSS in master.css (".v2-pass") turns these into movement that the
 * browser can draw without the main thread: transform and opacity only. One
 * listener serves every block, writes only blocks near the screen, and only
 * when a number has changed. With less motion both numbers rest at the end.
 *
 * Never mark a block that holds a globe: changing its opacity makes the
 * browser drop and rebuild the globe's picture, which stalls the scroll (PR 397).
 */
export function usePassages(scope: RefObject<HTMLElement | null>, key?: unknown): void {
  useEffect(() => {
    const host = scope.current;
    if (!host || typeof window === 'undefined') return undefined;
    const blocks = Array.from(host.querySelectorAll<HTMLElement>('[data-pass]'));
    if (!blocks.length) return undefined;
    const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof IntersectionObserver === 'undefined') {
      blocks.forEach((b) => {
        b.style.setProperty('--in', '1');
        b.style.setProperty('--out', '0');
      });
      return undefined;
    }
    const near = new Set<HTMLElement>();
    const last = new WeakMap<HTMLElement, [number, number]>();
    let raf = 0;
    const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
    const measure = () => {
      raf = 0;
      const vh = window.innerHeight || 1;
      near.forEach((b) => {
        const r = b.getBoundingClientRect();
        // In: from its top at the foot of the screen to its top a third of the way down.
        const i = clamp((vh - r.top) / (vh * 0.67));
        // Out: from its foot at the middle of the screen to its foot at the top.
        const o = clamp((vh * 0.5 - r.bottom) / (vh * 0.5));
        const was = last.get(b);
        if (was && Math.abs(was[0] - i) < 0.002 && Math.abs(was[1] - o) < 0.002) return;
        last.set(b, [i, o]);
        b.style.setProperty('--in', i.toFixed(3));
        b.style.setProperty('--out', o.toFixed(3));
      });
    };
    const ask = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) near.add(e.target as HTMLElement);
        else near.delete(e.target as HTMLElement);
      });
      ask();
    }, { rootMargin: '25% 0px 25% 0px' });
    blocks.forEach((b) => {
      b.style.setProperty('--in', '0');
      b.style.setProperty('--out', '0');
      io.observe(b);
    });
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);
    ask();
    return () => {
      io.disconnect();
      window.removeEventListener('scroll', ask);
      window.removeEventListener('resize', ask);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [scope, key]);
}

/** A sentence as words that light up one after another as its block arrives (see .v2-pass-words). */
export function passWords(text: string): Array<{ word: string; i: number; n: number }> {
  const words = text.split(/\s+/).filter(Boolean);
  return words.map((word, i) => ({ word, i, n: words.length }));
}
