import React, { useEffect, useMemo, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { BENCH_ENTRIES, MAKING_LAYERS, MAKING_LEAD, MAKING_VOICE, processFor, SKETCH_WORK } from '../../../data/v2/making';
import { cutoutFor } from '../../../data/v2/cutouts';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { img, mediaUrl } from '../../../utils/media';
import { piecePath } from '../../../utils/pieceSlug';
import PullBack from '../opening/PullBack';
import OpeningField from '../opening/OpeningField';
import FootLine from '../foundation/FootLine';
import { useAccount } from '../../../lib/account/useAccount';
import HonestLabel from '../foundation/HonestLabel';
import { displayTitle } from '../workDisplay';
import MakingScroll from './MakingScroll';
import PieceExtra from './PieceExtra';
import { useHandOff } from './handOff';
import { PieceStones } from './PieceForming';

/**
 * Coming into form (rulings P19, P29). One scroll through every step it takes:
 * a piece stays beside the reader and comes into form from its own outline,
 * with one roll of footage and his sentence at each step. It is his process,
 * shown once on one piece (Creation Unfolding), not a page for every piece
 * (P35). Then his voice and the Journal. No take-apart here: the layers come
 * together inside the scroll itself (P36).
 */
const MakingPage: React.FC = () => {
  const { isSignedIn } = useAccount();
  const work = FULL_ARCHIVE.find((a) => a.id === SKETCH_WORK)!;
  const location = useLocation();
  const steps = useMemo(() => processFor(work), [work]);
  const pageRef = useRef<HTMLDivElement>(null);
  const flyer = useRef<HTMLDivElement>(null);
  useHandOff(pageRef, flyer);
  // The same picture the wall shows, so the crystals set on it sit in the same places all the way to the globe.
  const cutout = MAKING_LAYERS[work.id]?.piece ?? cutoutFor(work) ?? undefined;

  useMetaTags({
    title: 'Coming into form',
    description: 'How Adrian Rasmussen makes a piece by hand: drawn, cut, painted, assembled and lit, in the studio in Bali.',
  });

  // A link to one step (/making#painting) lands on that step.
  useEffect(() => {
    const key = location.hash.slice(1);
    const el = key ? document.getElementById(key) : null;
    if (el) el.scrollIntoView({ block: 'start' });
  }, [location.hash]);

  return (
    <div data-v2="making" ref={pageRef}>
      {/* The one piece on its way from the wall to the globe (24 Dec): shown only between the two. */}
      {cutout && (
        <div ref={flyer} aria-hidden="true" className="v2-making-flyer" data-making-flyer>
          <img src={cutout} alt="" />
          <PieceStones id={work.id} />
        </div>
      )}
      <div className="max-w-7xl mx-auto px-5 md:px-8 pt-8 md:pt-10 flex flex-col gap-14">
        <header className="flex flex-col gap-5" data-making-head>
          <h1 className="v2-title">Coming into form</h1>
          <blockquote className="font-display text-2xl md:text-4xl leading-snug text-v2-title max-w-[30ch] border-none pl-0" data-making-lead>
            {MAKING_LEAD.line}
          </blockquote>
        </header>

        <MakingScroll
          art={work}
          back={<Link to={piecePath(work)} className="v2-link v2-hit font-body text-sm" data-making-piece>{displayTitle(work)}</Link>}
          steps={steps}
          extra={(step) => (
            <>
              <PieceExtra step={step} art={work} />
              {/* Where the making leads (Adrian, 22 December 2026: "What does this transition into? Think of marketing"): the piece itself, then one made for the reader. The wording is proposed until he writes his own. */}
              {step.key === 'wall' && (
                <div className="v2-making-end" data-making-end>
                  <p className="v2-heading">{displayTitle(work)}</p>
                  <Link to={piecePath(work)} className="v2-first-way v2-first-way-main" data-making-own>Step into this piece</Link>
                  <Link to="/commission" className="v2-first-way" data-making-commission>Or have me create one for you</Link>
                  {/* The journey goes on into the globe and back to every work; a visitor in a hurry can go straight there. */}
                  <a href="#making-works" className="v2-link font-body text-sm" data-making-skip>All works</a>
                </div>
              )}
              {/* The journey ends on the wall; the one way on into his writing is here, not a page of sections after it. */}
              {step.key === 'wall' && (
                MAKING_VOICE ? (
            <figure className="flex flex-col gap-2 max-w-2xl mx-auto w-full" data-making-voice>
              {MAKING_VOICE.kind === 'film' ? (
                <video controls preload="none" playsInline poster={MAKING_VOICE.poster ? img(MAKING_VOICE.poster, { w: 1200 }) : undefined} className="w-full">
                  <source src={mediaUrl(MAKING_VOICE.src)} type="video/mp4" />
                  {MAKING_VOICE.captions && <track kind="captions" src={mediaUrl(MAKING_VOICE.captions)} srcLang="en" label="English" default />}
                </video>
              ) : (
                <audio controls preload="none" className="w-full" src={mediaUrl(MAKING_VOICE.src)} />
              )}
              <figcaption><HonestLabel kind="photograph">Adrian speaking · {MAKING_VOICE.label}</HonestLabel></figcaption>
            </figure>
          ) : null
              )}
              {step.key === 'wall' && (
                BENCH_ENTRIES.length > 0 ? (
                  <ul className="flex flex-col gap-2" data-making-journal>
                    {BENCH_ENTRIES.map((e) => (
                      <li key={e.slug}><Link to={`/making/${e.slug}`} className="v2-link font-body text-sm">{e.date} · {e.title}</Link></li>
                    ))}
                  </ul>
                ) : (
                  <Link to="/writings/the-practice-creation" className="v2-link font-body text-sm" data-making-journal>Read · How I Create</Link>
                )
              )}
            </>
          )}
        />

      </div>
      {/* Off the wall and into the Atlas (P48), the same movement as the opening: the piece becomes its own light on the globe. */}
      <PullBack work={work} heightCm={null} hang={false} picture={cutout} over={<PieceStones id={work.id} />} />
      {/* Then from the globe back to every work, to pick your pieces (Adrian, 23 December 2026, 15:36: "from into the
          globe it goes back to the pick your pieces where you see all the pieces and you pick which ones you want"). */}
      <div id="making-works" className="scroll-mt-14">
        <OpeningField work={work} />
      </div>
      <p className="v2-data text-v2-ink-muted py-6 px-5 text-center border-t border-v2-line">
        <FootLine isSignedIn={isSignedIn} />
      </p>
    </div>
  );
};

export default MakingPage;
