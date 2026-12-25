import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * The way back to the board of all works, always in reach (Adrian, 23 December 2026:
 * "there needs to be a clear way to go back to the board where I see all the small
 * pieces up at the same time. A very easy way, not just a text link"). A button that
 * stays at the lower left while the whole piece page scrolls, buying and details
 * included. It zooms out onto this piece on the board, where the visitor left it.
 *
 * On a phone it would sit over the words while reading, so while the visitor scrolls
 * down it steps off the left edge, and comes back as soon as they scroll up or reach
 * the end (ten-visitor walk, 24 December 2026; Adrian's pick H24, 25 December 2026). Before any scroll it stands at the head of the
 * page, so it never covers the piece's name or price. Always there, always the same button.
 */
// Portalled to the body: the page sits in a moving layer, and a fixed button inside it would scroll away.
const BackToBoard: React.FC<{ onOut: () => void }> = ({ onOut }) => {
  const { folded, home } = useFoldOnScroll();
  if (typeof document === 'undefined') return null;
  return createPortal(
    <button type="button" onClick={onOut} className="v2-board-back" data-board-back data-folded={folded ? '' : undefined} data-home={home ? '' : undefined} aria-label="Back to all works">
      <span className="v2-board-mark" aria-hidden="true"><i /><i /><i /><i /></span>
      <span className="v2-board-word">All works</span>
    </button>,
    document.body,
  );
};

/** `folded` while a phone visitor is scrolling down through the page, away from its top and end; `home` until they leave its head. */
function useFoldOnScroll(): { folded: boolean; home: boolean } {
  const [folded, setFolded] = useState(false);
  const [home, setHome] = useState(() => typeof window === 'undefined' || window.scrollY < 24);
  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 63.99rem)');
    let last = window.scrollY;
    let raf = 0;
    const read = () => {
      raf = 0;
      const y = window.scrollY;
      setHome(y < 24);
      const end = document.documentElement.scrollHeight - window.innerHeight - y < 160;
      if (!narrow.matches || y < 200 || end) setFolded(false);
      else if (y > last + 6) setFolded(true);
      else if (y < last - 6) setFolded(false);
      last = y;
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(read); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, []);
  return { folded, home };
}

export default BackToBoard;
