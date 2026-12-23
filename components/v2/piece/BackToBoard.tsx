import React from 'react';
import { createPortal } from 'react-dom';

/**
 * The way back to the board of all works, always in reach (Adrian, 23 December 2026:
 * "there needs to be a clear way to go back to the board where I see all the small
 * pieces up at the same time. A very easy way, not just a text link"). A button that
 * stays at the lower left while the whole piece page scrolls, buying and details
 * included. It zooms out onto this piece on the board, where the visitor left it.
 */
// Portalled to the body: the page sits in a moving layer, and a fixed button inside it would scroll away.
const BackToBoard: React.FC<{ onOut: () => void }> = ({ onOut }) => typeof document === 'undefined' ? null : createPortal(
  <button type="button" onClick={onOut} className="v2-board-back" data-board-back aria-label="Back to all works">
    <span className="v2-board-mark" aria-hidden="true"><i /><i /><i /><i /></span>
    <span>All works</span>
  </button>,
  document.body,
);

export default BackToBoard;
