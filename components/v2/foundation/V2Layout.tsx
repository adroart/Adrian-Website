import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';

import HeldTray from './HeldTray';
import { syncNotes } from './isPreview';
import MenuIcon from './MenuIcons';

/** The four menu words (README.md, The journey). Studio opens three words beneath it. */
export const NAV = [
  { to: '/creations', label: 'Works', icon: 'works' },
  { to: '/gallery', label: 'Spaces', icon: 'spaces' },
  { to: '/atlas', label: 'Atlas', icon: 'atlas' },
] as const;

export const STUDIO = [
  { to: '/making', label: 'Coming into form' },
  { to: '/writings', label: 'Journal' },
  { to: '/about', label: 'Adrian' },
] as const;

/** Spaces and the room are one place (H14), so Spaces stays marked in the room view. */
function spacesHere(to: string, pathname: string): { 'aria-current'?: 'page' } {
  return to === '/gallery' && pathname.startsWith('/room/') ? { 'aria-current': 'page' } : {};
}

/** Commission sits apart from the other four, at the right. */
export const COMMISSION = { to: '/commission', label: 'Commission' } as const;

/** The bar itself: the name and the five words. Shared by every v2 room and by the older pages that wear it. */
export const V2Bar: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const studioRef = useRef<HTMLLIElement>(null);
  const location = useLocation();
  useEffect(() => {
    setOpen(false);
    setStudioOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => syncNotes(location.search), [location.search]);

  useEffect(() => {
    if (!studioOpen) return undefined;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
      if (e instanceof MouseEvent && studioRef.current?.contains(e.target as Node)) return;
      setStudioOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [studioOpen]);

  const inStudio = STUDIO.some((s) => location.pathname === s.to || location.pathname.startsWith(`${s.to}/`));

  return (
    <>
      <a href="#v2-main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 v2-link">Skip to the page</a>
      <header className="sticky top-0 z-40 bg-v2-ground border-b border-v2-line" data-v2-furniture="menu">
        <div className="max-w-7xl mx-auto px-4 md:px-8 h-14 flex items-center justify-between gap-3 lg:gap-6">
          <Link to="/" className="v2-caps text-sm text-v2-ink whitespace-nowrap v2-bar-item v2-name" data-v2-name>
            <span>Adrian</span> <span>Rasmussen</span>
          </Link>
          {/* Wide screens: the five words (Adrian, 16 December 2026, H14: "I like the text on the desktop"). */}
          <nav aria-label="Main" className="hidden lg:flex items-center gap-14" data-v2-menu="words">
            <ul className="flex items-center gap-6">
              {NAV.map((n) => (
                <li key={n.to}>
                  {spacesHere(n.to, location.pathname)['aria-current'] ? (
                    <Link to={n.to} className="v2-word text-xs inline-flex items-center" aria-current="page">{n.label}</Link>
                  ) : (
                    <NavLink to={n.to} className="v2-word text-xs inline-flex items-center">{n.label}</NavLink>
                  )}
                </li>
              ))}
              <li ref={studioRef} className="relative">
                <button
                  type="button"
                  className="v2-word text-xs inline-flex items-center"
                  aria-expanded={studioOpen}
                  aria-controls="v2-studio"
                  aria-current={inStudio ? 'page' : undefined}
                  onClick={() => setStudioOpen((o) => !o)}
                >
                  Studio
                </button>
                {studioOpen && (
                  <ul id="v2-studio" className="absolute left-0 top-full mt-1 min-w-56 px-5 py-2 bg-v2-ground border border-v2-line flex flex-col">
                    {STUDIO.map((s) => (
                      <li key={s.to}>
                        <NavLink to={s.to} className="v2-word text-xs flex items-center whitespace-nowrap">{s.label}</NavLink>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            </ul>
            <NavLink to={COMMISSION.to} className="v2-word text-xs inline-flex items-center" data-nav-apart>{COMMISSION.label}</NavLink>
          </nav>
          {/* Phones: the five areas as line marks, no "Menu" step (H14: "on the phone we can do something else"). */}
          <nav aria-label="Main" className="lg:hidden flex items-center" data-v2-menu="icons">
            <ul className="flex items-center">
              {NAV.map((n) => (
                <li key={n.to}>
                  <NavLink to={n.to} className="v2-menu-mark" aria-label={n.label}>
                    <MenuIcon area={n.icon} />
                  </NavLink>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  className="v2-menu-mark"
                  aria-label="Studio"
                  aria-expanded={open}
                  aria-controls="v2-menu"
                  aria-current={inStudio ? 'page' : undefined}
                  onClick={() => setOpen((o) => !o)}
                >
                  <MenuIcon area="studio" />
                </button>
              </li>
              <li>
                <NavLink to={COMMISSION.to} className="v2-menu-mark" aria-label={COMMISSION.label}>
                  <MenuIcon area="commission" />
                </NavLink>
              </li>
            </ul>
          </nav>
        </div>
        {open && (
          <ul id="v2-menu" aria-label="Studio" className="lg:hidden border-t border-v2-line bg-v2-ground px-5 py-3 flex flex-col">
            {STUDIO.map((s) => (
              <li key={s.to}>
                <NavLink to={s.to} className="v2-word text-base flex items-center">{s.label}</NavLink>
              </li>
            ))}
          </ul>
        )}
      </header>
    </>
  );
};

/**
 * The shell of every v2 room: a thin top bar with the name and the five words,
 * Works · Spaces · Atlas · Studio · Commission, with Commission set apart. On a
 * phone the five are line marks in the bar itself (H14), and Studio opens its
 * three words beneath. Each page draws its own Globe foot, so Wander
 * can leave it to See all. Never used on collector routes.
 */
const V2Layout: React.FC = () => (
  <div className="v2 min-h-screen" data-v2-shell>
    <V2Bar />
    <div id="v2-main">
      <Outlet />
    </div>
    <HeldTray />
  </div>
);

export default V2Layout;
