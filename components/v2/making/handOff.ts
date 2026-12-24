import { useEffect, type RefObject } from 'react';

/**
 * One piece, off the wall and into the globe (Adrian, 24 December 2026: "it
 * should not be a separate art piece. It should be the one that you have on the
 * wall that then comes off the wall and goes into there").
 *
 * Adrian, 00:50: "I should actually pull it off the wall, not copy it." So the
 * wall first holds still while the piece is pulled off it toward you, leaving
 * the wall bare. Then, between the moment the wall's stage lets go and the
 * moment the globe's stage takes hold, both pieces are hidden and one picture travels on its own, fixed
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
    const scroll = stage1.closest<HTMLElement>('[data-making-scroll]') ?? stage1.parentElement!;
    const hold = (el: HTMLElement | null) => el?.closest<HTMLElement>('[data-forming-piece]') ?? el;
    // The wall's piece sets its own photo visible, so it is cleared by opacity, which its children cannot undo.
    const clear = (el: HTMLElement | null, gone: boolean) => { if (el) el.style.opacity = gone ? '0' : ''; };
    const land = (wall: HTMLElement | null) => {
      if (!flying) return;
      flying = false;
      fly.style.visibility = 'hidden';
      clear(hold(wall), false);
      show(piece2, true);
    };
    const place = (x: number, y: number, w: number, h: number, lift: number) => {
      fly.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      fly.style.width = `${w}px`;
      fly.style.height = `${h}px`;
      fly.style.setProperty('--lift', lift.toFixed(3));
    };
    const measure = () => {
      raf = 0;
      const wall = wallPhoto();
      if (!wall) return;
      const vh = window.innerHeight || 1;
      const s1 = stage1.getBoundingClientRect();
      const s2 = stage2.getBoundingClientRect();
      // First the wall holds still and the piece is pulled off it, toward you; then the wall goes and the piece travels.
      const pinned = scroll.getBoundingClientRect().bottom - s1.bottom; // scroll left before the wall's stage lets go
      const LIFT = vh * 0.6;
      const left1 = top(stage1) - s1.top; // how far the wall's stage has gone since it let go
      const to2 = s2.top - top(stage2); // how far the globe's stage still has to come
      if (pinned >= LIFT || to2 <= 0.5) {
        land(wall);
        return;
      }
      // Where the piece hangs while the wall holds still; once the wall's stage moves, its place is measured back.
      const r = wall.getBoundingClientRect();
      from = new DOMRect(r.left, r.top + Math.max(0, left1), r.width, r.height);
      // The pulled piece: a little larger, a little higher, its shadow deepening as it leaves the wall.
      const UP = vh * 0.05;
      const GROW = 0.1;
      const lifted = (u: number) => {
        const k = 1 + GROW * u;
        const w = from!.width * k;
        const h = from!.height * k;
        return { x: from!.left - (w - from!.width) / 2, y: from!.top - (h - from!.height) / 2 - UP * u, w, h };
      };
      let x: number, y: number, w: number, h: number, lift: number;
      if (left1 <= 0.5) {
        const u = Math.min(1, Math.max(0, 1 - pinned / LIFT));
        const e = 1 - (1 - u) ** 3;
        ({ x, y, w, h } = lifted(e));
        lift = e;
      } else {
        const a = lifted(1);
        const t = left1 / (left1 + to2);
        const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
        const rest = restingPhoto().getBoundingClientRect();
        const b = { x: rest.left, y: rest.top - to2, w: rest.width, h: rest.height };
        x = a.x + (b.x - a.x) * e;
        y = a.y + (b.y - a.y) * e;
        w = a.w + (b.w - a.w) * e;
        h = a.h + (b.h - a.h) * e;
        lift = 1 - e;
      }
      place(x, y, w, h, lift);
      // Hidden again every frame: the wall's piece can be drawn afresh by its own page while it travels.
      flying = true;
      fly.style.visibility = 'visible';
      clear(hold(wall), true);
      show(piece2, false);
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(measure); };
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);
    ask();
    return () => {
      window.removeEventListener('scroll', ask);
      window.removeEventListener('resize', ask);
      if (raf) cancelAnimationFrame(raf);
      const w = wallPhoto(); clear(w?.closest<HTMLElement>('[data-forming-piece]') ?? w, false);
      show(piece2, true);
    };
  }, [page, flyer]);
}
