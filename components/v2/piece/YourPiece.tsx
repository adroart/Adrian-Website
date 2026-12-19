import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import type { Artwork } from '../../../types';
import { LAUNCH_FLAGS } from '../../../launchFlags';
import { useAccount } from '../../../lib/account/useAccount';
import { getCollectorGarden, getKeeperPieceStatus, getMyPiecesOfWork } from '../../collector/api';
import { COPY } from '../../collector/copy';
import { GlowDot } from '../../collector/glowDot';
import { gardenWarmth } from '../../collector/garden';
import { CaretakerJourney } from '../caretaker/CaretakerHouse';
import { swapsFor, useRealPieceWords } from '../caretaker/realPiece';

/*
 * One page, ever (wording record §5, Adrian, 9 August 2026: "We don't need two
 * different home places"). The piece page is the only page, dressed by
 * relationship: a stranger sees the public face; the piece's own caretaker,
 * signed in, sees the same page warmed, the glow and Add to your piece, and
 * no Unlock. The garden opens here, in place, with the slide-open motion the
 * page's rows use. Adrian chose this on 19 December 2026 (ruling G56).
 */

export type Held = { code: string; sample: boolean } | null;

/**
 * Whether the person looking holds one of this work's pieces. Only their own
 * code ever comes back from the server. While the caretaker switch is off
 * nothing is asked, and ?as=caretaker shows the warmed page as a stamped
 * sample, so it can be reviewed on the preview; it sends nothing.
 */
export function useHeldHere(workId: string): Held {
  const [params] = useSearchParams();
  const account = useAccount();
  const signedIn = account.available && account.isLoaded && account.isSignedIn;
  const [code, setCode] = useState<string | null>(null);
  const sample = !LAUNCH_FLAGS.livingLegacy && params.get('as') === 'caretaker';

  useEffect(() => {
    setCode(null);
    if (!LAUNCH_FLAGS.livingLegacy || !signedIn) return undefined;
    let alive = true;
    getMyPiecesOfWork(workId)
      .then((outcome) => { if (alive && outcome.ok) setCode(outcome.data[0] ?? null); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [workId, signedIn]);

  if (sample) return { code: '', sample: true };
  return code ? { code, sample: false } : null;
}

/** how much has been placed in it, as light: the garden's own warmth */
function useWarmth(held: Held): number {
  const [answered, setAnswered] = useState(held?.sample ? 3 : 0);
  useEffect(() => {
    if (!held || held.sample) return undefined;
    let alive = true;
    (async () => {
      const status = await getKeeperPieceStatus(held.code);
      if (!status.ok || !status.data.keeperPieceId) return;
      const garden = await getCollectorGarden(status.data.keeperPieceId);
      if (alive && garden.ok) setAnswered(garden.data.questionsAnswered);
    })().catch(() => undefined);
    return () => { alive = false; };
  }, [held]);
  return gardenWarmth(answered);
}

/** Drafted 19 December 2026, not his. */
const FOLD = 'Fold it away';
const SAMPLE = 'Sample: how this page looks to its caretaker. Nothing here is sent.';

const YourPiece: React.FC<{ art: Artwork; held: NonNullable<Held> }> = ({ art, held }) => {
  const [open, setOpen] = useState(false);
  const warmth = useWarmth(held);
  const place = useRef<HTMLDivElement>(null);
  const swaps = useMemo(() => (held.sample ? swapsFor(art) : null), [art, held.sample]);
  useRealPieceWords(place, open ? swaps : null);

  useEffect(() => {
    if (open) place.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [open]);

  return (
    <section aria-label={COPY.page.rowGarden} className="max-w-5xl mx-auto px-5 md:px-8 pb-16" data-your-piece={held.sample ? 'sample' : 'live'}>
      {held.sample && <p className="v2-data text-v2-ink-muted pb-4" data-your-piece-sample>{SAMPLE}</p>}
      <button
        type="button"
        className="v2-your-piece group w-full flex items-center gap-5 border border-v2-line p-5 md:p-7 text-left hover:border-v2-brass"
        aria-expanded={open}
        onClick={() => setOpen((was) => !was)}
        data-your-piece-door
      >
        {/* tapping the glow opens the garden: the meter is never wallpaper (§5) */}
        <span className="flex-none -m-4"><GlowDot size={88} warmth={warmth} breathing /></span>
        <span className="flex flex-col gap-2">
          <span className="v2-heading">{COPY.page.rowGarden}</span>
          <span className="font-body text-sm text-v2-ink-muted">{open ? FOLD : COPY.garden.note}</span>
        </span>
      </button>
      <div className="v2-garden-in-place" data-open={open ? '1' : '0'} ref={place}>
        {open && <CaretakerJourney art={art} start="garden" code={held.code} />}
      </div>
    </section>
  );
};

export default YourPiece;
