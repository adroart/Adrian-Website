import React from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { roomWorks } from '../../../data/v2/roomWorks';
import { SPACES_WORK } from '../../../data/v2/spaces';
import type { Artwork } from '../../../types';
import { pieceSlug } from '../../../utils/pieceSlug';
import { useHeld } from '../foundation/useHeld';

/**
 * Spaces (rulings R12, R14, R19 and H14). Spaces and hanging a piece in a
 * room are one place: /gallery opens the room view on the work asked for
 * (?work=), else the first work in your selection (the Held list), else the
 * Spaces work, in the place asked for (?place=) and its light (?light=).
 */
const SpacesPage: React.FC = () => {
  const [params] = useSearchParams();
  const held = useHeld();
  if (!held.ready) return <div data-v2="spaces" className="min-h-[60svh]" aria-busy="true" />;
  const hangable = (a: Artwork | undefined): a is Artwork => !!a && roomWorks(a, FULL_ARCHIVE)[0]?.id === a.id;
  const asked = FULL_ARCHIVE.find((a) => a.id === params.get('work'));
  const firstHeld = held.items.map((i) => FULL_ARCHIVE.find((a) => a.id === i.workId)).find(hangable);
  const art = (hangable(asked) ? asked : firstHeld) ?? FULL_ARCHIVE.find((a) => a.id === SPACES_WORK) ?? FULL_ARCHIVE[0];
  const q = new URLSearchParams();
  const place = params.get('place') ?? params.get('room');
  if (place) q.set('room', place);
  if (params.get('light') === 'evening') q.set('light', 'evening');
  const qs = q.toString();
  return <Navigate to={`/room/${pieceSlug(art)}${qs ? `?${qs}` : ''}`} replace />;
};

export default SpacesPage;
