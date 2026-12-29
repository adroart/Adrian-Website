import React, { useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { piecePath } from '../../../utils/pieceSlug';
import { readScreen } from '../collection/filters';
import { displayTitle } from '../workDisplay';
import { useHeld } from './useHeld';

/**
 * Held (features.md FS13): a slim tray at the foot of the screen, shown only
 * after the first hold and never on the commission pages, where the held list
 * is already part of what will be sent. Words only, no icon or count badge.
 */
const HeldTray: React.FC = () => {
  const { items, release } = useHeld();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  // On the Wander canvas the dock carries the held works (A32); a bar across the foot would cover it.
  const onWander = pathname === '/creations' && readScreen(params) === 'wander';
  // Spaces and the room show the held works in their Art panel, so the tray never covers the picture there (R19, H14).
  if (items.length === 0 || pathname.startsWith('/commission') || pathname.startsWith('/gallery') || pathname.startsWith('/room/') || onWander) return null;

  const works = items.map((i) => ({ item: i, art: FULL_ARCHIVE.find((a) => a.id === i.workId) })).filter((w) => w.art);

  return (
    <aside aria-label="Saved works" className="fixed inset-x-0 bottom-0 z-30 bg-v2-ground/95 border-t border-v2-line backdrop-blur-sm" data-held-tray>
      <div className="max-w-7xl mx-auto px-5 md:px-8 py-3 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-6">
          <button type="button" className="v2-word text-xs" aria-expanded={open} aria-controls="v2-held-list" onClick={() => setOpen((o) => !o)}>
            Saved · {works.length === 1 ? 'one work' : `${works.length} works`}
          </button>
          <Link to="/commission/personal?held=1" className="v2-link font-body text-sm">Ask about these</Link>
        </div>
        {open && (
          <ul id="v2-held-list" className="flex flex-col gap-2 max-h-[40svh] overflow-auto pb-1">
            {works.map(({ item, art }) => (
              <li key={`${item.workId}-${item.size ?? ''}`} className="flex items-baseline justify-between gap-4 border-t border-v2-line pt-2">
                <Link to={piecePath(art!)} className="font-body text-sm text-v2-ink hover:underline underline-offset-4">
                  {displayTitle(art!)}{item.size ? ` · ${item.size}` : ''}
                </Link>
                <button type="button" className="v2-word text-xs" onClick={() => release(item.workId, item.size)}>Remove</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
};

export default HeldTray;
