import { useEffect, type RefObject } from 'react';

/**
 * One piece, off the wall and into the globe (Adrian, 24 December 2026: "it
 * should not be a separate art piece. It should be the one that you have on the
 * wall that then comes off the wall and goes into there").
 *
 * Between the moment the wall's stage lets go and the moment the globe's stage
 * takes hold, both pieces are hidden and one picture travels on its own, fixed
 * to the screen, from where the piece hung to where it rests over the globe.
 * Before and after, the real pieces are shown, so the eye sees one piece the
 * whole way. Only the picture and the two pieces' visibility change; the globe's
 * stage is never faded (PR 397).
 */
export function useHandOff(page: RefObject<HTMLElement | null>, flyer: RefObject<HTMLImageElement | null>): void {
  useEffect(() => {
    const root = page.current;
    const fly = flyer.current;
    if (!root || !fly || typeof window === 'undefined') return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const q = <T extends Element>(s: string) => root.querySelector<T>(s);
    const stage1 = q<HTMLElement>('[data-making-stage]');
    const stage2 = q<HTMLElement>('[data-pullback="scroll"] .v2-pullback-stage');
    const piece2 = q<HTMLElement>('[data-pullback="scroll"] [data-pullback-piece]');
    if (!stage1 || !stage2 || !piece2) return undefined;
    const wallPhoto = () =>
      Array.from(stage1.querySelectorAll<HTMLElement>('[data-forming-piece] .v2-forming-photo')).find((el) => !el.closest('.v2-forming-sketch')) ?? null;
    const restingPhoto = () => piece2.querySelector<HTMLElement>('img') ?? piece2;
    const top = (el: HTMLElement) => parseFloat(getComputedStyle(el).top) || 0;
    let from: DOMRect | null = null;
    let flying = false;
    let raf = 0;
    const show = (el: HTMLElement | null, on: boolean) => { if (el) el.style.visibility = on ? '' : 'hidden'; };
    const measure = () => {
      raf = 0;
      const wall = wallPhoto();
      const s1 = stage1.getBoundingClientRect();
      const s2 = stage2.getBoundingClientRect();
      const left1 = top(stage1) - s1.top; // how far the wall's stage has gone since it let go
      const to2 = s2.top - top(stage2); // how far the globe's stage still has to come
      if (left1 <= 0.5 || !wall) {
        if (wall) from = wall.getBoundingClientRect();
        if (flying) { flying = false; fly.style.visibility = 'hidden'; show(wall?.closest<HTMLElement>('[data-forming-piece]') ?? wall, true); show(piece2, true); }
        return;
      }
      if (to2 <= 0.5) {
        if (flying) { flying = false; fly.style.visibility = 'hidden'; show(wall.closest<HTMLElement>('[data-forming-piece]') ?? wall, true); show(piece2, true); }
        return;
      }
      if (!from) return;
      const t = left1 / (left1 + to2);
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      const rest = restingPhoto().getBoundingClientRect();
      const end = { x: rest.left, y: rest.top - to2, w: rest.width, h: rest.height };
      const x = from.left + (end.x - from.left) * e;
      const y = from.top + (end.y - from.top) * e;
      const w = from.width + (end.w - from.width) * e;
      const h = from.height + (end.h - from.height) * e;
      fly.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      fly.style.width = `${w}px`;
      fly.style.height = `${h}px`;
      if (!flying) { flying = true; fly.style.visibility = 'visible'; show(wall.closest<HTMLElement>('[data-forming-piece]') ?? wall, false); show(piece2, false); }
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(measure); };
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);
    ask();
    return () => {
      window.removeEventListener('scroll', ask);
      window.removeEventListener('resize', ask);
      if (raf) cancelAnimationFrame(raf);
      const w = wallPhoto(); show(w?.closest<HTMLElement>('[data-forming-piece]') ?? w, true);
      show(piece2, true);
    };
  }, [page, flyer]);
}
