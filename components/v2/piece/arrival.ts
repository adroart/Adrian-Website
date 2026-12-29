import { useEffect, useLayoutEffect, type RefObject } from 'react';

/**
 * Arriving at a piece (Adrian, 23 December 2026, 15:31: "there should be a
 * moving transition into that and an obvious pause, not just a scrolling
 * pause, but a loading pause. Until it stops the thing from going down").
 *
 * The picture flies in from the board (zoomNavigate.ts). Then the page holds:
 * light passes once over the work and a fine line fills under it, and the
 * page does not scroll. The hold ends when its time is up AND the wheel or
 * finger that carried the visitor in has come to rest, so leftover momentum
 * can never carry the page on down. The two side columns come in with the
 * picture and never wait (H37); his words below come in as the hold lets go. Less motion: a short still hold, no movement.
 */
export const HOLD_MS = 1100;
/** The scroll that carried the visitor in must be quiet this long before the page lets go. */
const QUIET_MS = 220;
/** Never hold longer than this, whatever the wheel does. */
const MAX_HOLD_MS = 2600;

const STOP_KEYS = new Set([' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'End', 'Home']);

export function usePieceArrival(key: string | undefined): void {
  useLayoutEffect(() => {
    if (!key || typeof window === 'undefined') return undefined;
    const root = document.documentElement;
    const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Coming from the board, the picture is still flying for a moment: the hold starts as it lands.
    const flying = root.dataset.zoom === 'in' || root.dataset.zoom === 'step';
    const holdMs = reduced ? 350 : HOLD_MS + (flying ? 560 : 0);
    const t0 = performance.now();
    let lastMove = t0;
    let done = false;
    root.dataset.pieceHold = reduced ? 'still' : 'on';
    delete root.dataset.pieceArrived;
    const stop = (e: Event) => {
      lastMove = performance.now();
      if (e.cancelable) e.preventDefault();
    };
    const keys = (e: KeyboardEvent) => {
      if (STOP_KEYS.has(e.key) && !(e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable]')) stop(e);
    };
    window.addEventListener('wheel', stop, { passive: false });
    window.addEventListener('touchmove', stop, { passive: false });
    window.addEventListener('keydown', keys);
    const release = () => {
      if (done) return;
      done = true;
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchmove', stop);
      window.removeEventListener('keydown', keys);
      window.clearInterval(tick);
      delete root.dataset.pieceHold;
      root.dataset.pieceArrived = '';
    };
    const tick = window.setInterval(() => {
      const now = performance.now();
      if ((now - t0 >= holdMs && now - lastMove >= QUIET_MS) || now - t0 >= MAX_HOLD_MS) release();
    }, 50);
    return release;
  }, [key]);
}

/**
 * What lies below the piece comes in as it is reached: rising a little and
 * clearing, one block after another (Adrian, 15:31: "the things below it
 * should be cleaner and moving down and around"). Only transform and opacity
 * move, which the browser does off the main thread. Never put [data-reveal]
 * on a block that holds a globe: fading a WebGL picture makes the browser
 * drop and rebuild it, which stalls the scroll (PR 397).
 */
export function useReveal(scope: RefObject<HTMLElement | null>, key: string | undefined): void {
  useEffect(() => {
    const host = scope.current;
    if (!host || typeof IntersectionObserver === 'undefined') return undefined;
    const items = Array.from(host.querySelectorAll<HTMLElement>('[data-reveal]'));
    items.forEach((el) => delete el.dataset.revealed);
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        (e.target as HTMLElement).dataset.revealed = '';
        io.unobserve(e.target);
      }
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.01 });
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [scope, key]);
}
