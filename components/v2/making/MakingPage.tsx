import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { BENCH_ENTRIES, LAST_PIECE_KEY, MAKING_LEAD, MAKING_VOICE, SKETCH_WORK } from '../../../data/v2/making';
import { MANDALA_SIX, takeApartFor } from '../../../data/v2/takeApart';
import { useMetaTags } from '../../../hooks/useMetaTags';
import type { Artwork } from '../../../types';
import { img, mediaUrl } from '../../../utils/media';
import { piecePath } from '../../../utils/pieceSlug';
import GlobeFoot from '../foundation/GlobeFoot';
import HonestLabel from '../foundation/HonestLabel';
import Placeholder from '../foundation/Placeholder';
import Dissection from '../piece/dissection/Dissection';
import { displayTitle } from '../workDisplay';
import MakingScroll from './MakingScroll';
import { PieceExtra } from './PieceMakingPage';

/**
 * Coming into form (rulings P19, P29). One scroll through every step it takes:
 * a piece stays beside the reader and comes into form from its own outline,
 * with one roll of footage and his sentence at each step. It is the same
 * scroll every piece's own making page uses; here the piece is the one the
 * visitor last opened the making of, with the way back to it kept in view, or
 * Creation Unfolding when they came from nowhere. Then his voice, the
 * take-apart, the Journal.
 */
const MakingPage: React.FC = () => {
  const [work, setWork] = useState<Artwork>(() => FULL_ARCHIVE.find((a) => a.id === SKETCH_WORK)!);
  const [cameFrom, setCameFrom] = useState(false);

  useMetaTags({
    title: 'Coming into form',
    description: 'How Adrian Rasmussen makes a piece by hand: drawn, cut, painted, assembled and lit, in the studio in Bali.',
  });

  useEffect(() => {
    try {
      const last = FULL_ARCHIVE.find((a) => a.id === window.sessionStorage.getItem(LAST_PIECE_KEY));
      if (last) {
        setWork(last);
        setCameFrom(true);
      }
    } catch { /* private mode */ }
  }, []);

  return (
    <div data-v2="making">
      <div className="max-w-7xl mx-auto px-5 md:px-8 pt-8 md:pt-10 pb-16 flex flex-col gap-14">
        <header className="flex flex-col gap-5" data-making-head>
          <h1 className="v2-title">Coming into form</h1>
          <blockquote className="font-display text-2xl md:text-4xl leading-snug text-v2-title max-w-[30ch] border-none pl-0" data-making-lead>
            {MAKING_LEAD.line}
          </blockquote>
        </header>

        <MakingScroll
          art={work}
          back={cameFrom
            ? <Link to={piecePath(work)} className="v2-link font-body text-sm" data-back-to-piece>Back to {displayTitle(work)}</Link>
            : <Link to={piecePath(work)} className="v2-link font-body text-sm" data-making-piece>{displayTitle(work)}</Link>}
          extra={(step) => (step.key === 'cutting' && takeApartFor(work.id) ? <a href="#take-apart" className="v2-link font-body text-sm self-start">See the layers taken apart</a> : step.key === 'cutting' ? null : <PieceExtra step={step} art={work} />)}
        />

        {MAKING_VOICE ? (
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
        ) : (
          <Placeholder items={['C20', 'C37']} what="Adrian speaking, here: one short film or voice note about a piece and the bench, with the room's sound under it. Sound starts only with a tap." size="min-h-20" />
        )}

        <section id="take-apart" aria-labelledby="apart-heading" className="flex flex-col gap-4 scroll-mt-24">
          <h2 id="apart-heading" className="v2-heading">Take it apart</h2>
          <p className="font-body text-v2-ink-muted max-w-prose">Creation Unfolding is six sheets of wood, 5 mm each, cut from Adrian's own drawing and stacked with no spacers. The back is one solid sheet; every layer above it is cut away to let the one below show. Pull them apart to see how the depth is built.</p>
          {MANDALA_SIX.film && (
            <figure className="flex flex-col gap-3" data-film-stills>
              {/* Four moments from the studio film (P17): renders, labelled as such. */}
              <ul className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {MANDALA_SIX.film.stills.map((st) => (
                  <li key={st.src} className="flex flex-col gap-2">
                    <img src={st.src} alt={`Creation Unfolding, ${st.label.toLowerCase()}`} loading="lazy" className="w-full aspect-video object-cover bg-v2-raised" />
                    <span className="v2-data text-v2-ink-muted">{st.label}</span>
                  </li>
                ))}
              </ul>
              <figcaption><HonestLabel kind="render">From the studio film, made from the real layers</HonestLabel></figcaption>
            </figure>
          )}
          <Dissection set={MANDALA_SIX} title="Creation Unfolding" />
          <Link to={piecePath({ id: 'SIG-105', title: 'Creation Unfolding' })} className="v2-link font-body text-sm">See Creation Unfolding</Link>
        </section>

        <section aria-labelledby="journal-heading" className="flex flex-col gap-4">
          <h2 id="journal-heading" className="v2-heading">From the Journal</h2>
          {BENCH_ENTRIES.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {BENCH_ENTRIES.map((e) => (
                <li key={e.slug}>
                  <Link to={`/making/${e.slug}`} className="v2-link font-body">{e.date} · {e.title}</Link>
                </li>
              ))}
            </ul>
          ) : (
            <>
              <Link to="/writings/the-practice-creation" className="group flex flex-col gap-1 border-t border-v2-line pt-4">
                <span className="v2-data text-v2-brass">Read · How I Create</span>
                <span className="font-body text-base text-v2-ink-muted group-hover:underline underline-offset-4">Creating is how I grow. My inner journey. A celebration of creation itself.</span>
              </Link>
              <Placeholder items={['C21']} what="The latest bench entries, by date, each a link into the Journal under Read · Watch · Listen." size="min-h-24" />
            </>
          )}
        </section>
      </div>
      <GlobeFoot />
    </div>
  );
};

export default MakingPage;
