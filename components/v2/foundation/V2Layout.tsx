import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';

const NAV = [
  { to: '/creations', label: 'Works' },
  { to: '/gallery', label: 'Gallery' },
  { to: '/making', label: 'Making' },
  { to: '/atlas', label: 'Atlas' },
  { to: '/commission', label: 'Commission' },
  { to: '/writings', label: 'Stories' },
  { to: '/about', label: 'Adrian' },
];

/**
 * The shell of every v2 room: a thin top bar with the name and the seven
 * words, "Menu" on a phone. Each page draws its own Globe foot, so Wander can
 * leave it to See all. Never used on collector routes.
 */
const V2Layout: React.FC = () => {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname, location.search]);

  return (
    <div className="v2 min-h-screen" data-v2-shell>
      <a href="#v2-main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 v2-link">Skip to the page</a>
      <header className="sticky top-0 z-40 bg-v2-ground border-b border-v2-line" data-v2-furniture="menu">
        <div className="max-w-7xl mx-auto px-5 md:px-8 h-14 flex items-center justify-between gap-6">
          <Link to="/" className="v2-caps text-sm text-v2-ink whitespace-nowrap">Adrian Rasmussen</Link>
          <nav aria-label="Main" className="hidden lg:block">
            <ul className="flex items-center gap-6">
              {NAV.map((n) => (
                <li key={n.to}>
                  <NavLink to={n.to} className="v2-word text-xs inline-flex items-center">{n.label}</NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <button
            type="button"
            className="v2-word text-xs lg:hidden"
            aria-expanded={open}
            aria-controls="v2-menu"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? 'Close' : 'Menu'}
          </button>
        </div>
        {open && (
          <nav id="v2-menu" aria-label="Main" className="lg:hidden border-t border-v2-line bg-v2-ground">
            <ul className="px-5 py-4 flex flex-col">
              {NAV.map((n) => (
                <li key={n.to}>
                  <NavLink to={n.to} className="v2-word text-base flex items-center">{n.label}</NavLink>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>
      <div id="v2-main">
        <Outlet />
      </div>
    </div>
  );
};

export default V2Layout;
