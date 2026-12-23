import React from 'react';

/**
 * Line marks for the five areas of the slim top bar (Adrian, 16 December 2026,
 * H14: "maybe the areas are icons instead on the top, and we keep it slim
 * instead of word links"). Navigation marks only, never a state (D6). Each
 * link keeps its word as its name, shown beneath the mark on hover and focus.
 */
export type MenuArea = 'works' | 'spaces' | 'atlas' | 'writings' | 'studio' | 'commission';

const PATHS: Record<MenuArea, React.ReactNode> = {
  // Works: the grid of every work.
  works: (
    <>
      <rect x="3.5" y="3.5" width="6" height="6" />
      <rect x="14.5" y="3.5" width="6" height="6" />
      <rect x="3.5" y="14.5" width="6" height="6" />
      <rect x="14.5" y="14.5" width="6" height="6" />
    </>
  ),
  // Spaces: a piece hung in a room, the floor line beneath.
  spaces: (
    <>
      <path d="M2.5 20.5h19" />
      <path d="M4.5 20.5V5.5h15v15" />
      <rect x="9" y="8.5" width="6" height="6" />
    </>
  ),
  // Atlas: the globe with one meridian and the equator.
  atlas: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <ellipse cx="12" cy="12" rx="3.6" ry="8.5" />
      <path d="M3.5 12h17" />
    </>
  ),
  // Writings: an open book.
  writings: (
    <>
      <path d="M12 6.5c-2.2-1.6-5-2-8.5-1.5v13c3.5-.5 6.3-.1 8.5 1.5 2.2-1.6 5-2 8.5-1.5v-13c-3.5-.5-6.3-.1-8.5 1.5z" />
      <path d="M12 6.5v13" />
    </>
  ),
  // Studio: layers lifting apart, the way each piece is built.
  studio: (
    <>
      <path d="M12 3.5l8.5 4.5L12 12.5 3.5 8z" />
      <path d="M3.5 12L12 16.5 20.5 12" />
      <path d="M3.5 16L12 20.5 20.5 16" />
    </>
  ),
  // Commission: a piece beginning, a point opening into form.
  commission: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5v9M7.5 12h9" />
    </>
  ),
};

const MenuIcon: React.FC<{ area: MenuArea; className?: string }> = ({ area, className = '' }) => (
  <svg
    viewBox="0 0 24 24"
    width="20"
    height="20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.25"
    strokeLinejoin="round"
    strokeLinecap="round"
    aria-hidden="true"
    focusable="false"
    className={className}
    data-menu-icon={area}
  >
    {PATHS[area]}
  </svg>
);

export default MenuIcon;
