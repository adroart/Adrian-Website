import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { activeStation, BENCH_ENTRIES, HANDS_FILM, MAKING_LEAD, MAKING_VOICE, SKETCH_FILM, SKETCH_WORK, STAGES, STAGES_WORK, STATIONS, type Stage, type Station } from '../../../data/v2/making';
import { FULL_ARCHIVE } from '../../../data/mockData';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { imageSrc, img, mediaUrl } from '../../../utils/media';
import { piecePath } from '../../../utils/pieceSlug';
import ArtImage from '../../ArtImage';
import type { Artwork } from '../../../types';
import GlobeFoot from '../foundation/GlobeFoot';
import HonestLabel from '../foundation/HonestLabel';
import { isPreview } from '../foundation/isPreview';
import Placeholder from '../foundation/Placeholder';
import TextSwitch from '../foundation/TextSwitch';
import { useReducedMotion } from '../foundation/useReducedMotion';
import Dissection from '../piece/dissection/Dissection';
import { MANDALA_SIX } from '../../../data/v2/takeApart';
import { altFor, displayTitle } from '../workDisplay';
import ChapterFilm from './ChapterFilm';
import MakingHero from './MakingHero';
import PieceSketch from './PieceSketch';

/**
 * Studies of the finished photograph, one per stage, kept for a stage that has
 * neither film nor photograph (none today: the studio film covers them, P27). Pure CSS, so the look can
 * be retuned here without touching the stations or the scroll.
 */
const STUDY: Record<Stage, string> = {
  Drawn: 'grayscale(1) contrast(2.6) brightness(1.5)',
  Cut: 'grayscale(1) sepia(0.7) contrast(1.15) brightness(0.95)',
  Painted: 'saturate(0.55) contrast(1.05)',
  Assembled: 'saturate(0.9)',
  Lit: 'none',
};

/**
 * Coming into form (spaces.md section 8, backlog 2I). The studio film, then
 * five stations: on desktop one picture stays put and cross fades while the
 * sentences scroll past; on a phone each station carries its own picture, one
 * per screen. Then the take-apart, then the Journal. Stations, sentences and
 * pictures are data (data/v2/making.ts).
 */
const MakingPage: React.FC = () => {
  const work = FULL_ARCHIVE.find((a) => a.id === STAGES_WORK)!;
  const sketchWork = FULL_ARCHIVE.find((a) => a.id === SKETCH_WORK) ?? work;
  const preview = isPreview();
  const reduced = useReducedMotion();
  const [active, setActive] = useState(STAGES.length - 1);
  const refs = useRef<Array<HTMLElement | null>>([]);
  const ratios = useRef<number[]>(STATIONS.map(() => 0));

  useMetaTags({
    title: 'Coming into form',
    description: 'How Adrian Rasmussen makes a piece by hand: drawn, cut, painted, assembled and lit, in the studio in Bali.',
  });

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const i = Number((e.target as HTMLElement).dataset.stationIndex);
          ratios.current[i] = e.isIntersecting ? e.intersectionRatio : 0;
        }
        setActive((prev) => activeStation(ratios.current, prev));
      },
      { threshold: [0, 0.25, 0.5, 0.75, 1], rootMargin: '-20% 0px -20% 0px' },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const goTo = (stage: Stage) => {
    const i = STAGES.indexOf(stage);
    setActive(i);
    refs.current[i]?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
  };

  return (
    <div data-v2="making">
      <MakingHero work={sketchWork} film={SKETCH_FILM}>
        <h1 className="v2-title text-center">Coming into form</h1>
      </MakingHero>
      <div className="max-w-6xl mx-auto px-5 md:px-8 pt-10 pb-16 flex flex-col gap-14">
        {!SKETCH_FILM && <Placeholder items={['C36']} what="Adrian's drawing time lapse plays where the finished piece stands above, 20 to 40 seconds, from the first line to the finished drawing." size="min-h-16" />}
        <header className="flex flex-col gap-10">
          <blockquote className="font-display text-2xl md:text-4xl leading-snug text-v2-title max-w-[30ch] mx-auto text-center border-none pl-0" data-making-lead>
            {MAKING_LEAD.line}
          </blockquote>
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
          <figure className="flex flex-col gap-2">
            <div className="relative bg-v2-raised h-[40svh] md:h-[60svh] overflow-hidden">
              <video
                className="absolute inset-0 w-full h-full object-cover"
                autoPlay={!reduced}
                muted
                loop
                playsInline
                preload="metadata"
                poster={HANDS_FILM.poster}
                aria-hidden="true"
              >
                <source src={mediaUrl(HANDS_FILM.src)} type="video/mp4" />
              </video>
            </div>
            <figcaption><HonestLabel kind="photograph">Film · {HANDS_FILM.label}</HonestLabel></figcaption>
          </figure>
          <Placeholder items={['C23']} what="Hands: one close clip at the bench, 10 to 20 seconds, silent until tapped. It takes the place of the studio film above." size="min-h-20" />
        </header>

        <section aria-labelledby="stages-heading" className="flex flex-col gap-5">
          <h2 id="stages-heading" className="v2-heading">Five stages</h2>
          <TextSwitch<Stage>
            options={STAGES.map((s) => ({ value: s, label: s }))}
            value={STAGES[active]}
            onChange={goTo}
            label="Stage"
            className="md:sticky md:top-16 z-10 bg-v2-ground py-2"
          />
          <div className="md:grid md:grid-cols-12 md:gap-12">
            <div className="hidden md:block md:col-span-7 md:sticky md:top-28 md:self-start h-[70svh]" aria-hidden="true" data-station-figure>
              {STATIONS.map((st, i) => (
                <div
                  key={st.stage}
                  className="absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none"
                  style={{ opacity: i === active ? 1 : 0 }}
                >
                  <StationPicture station={st} work={work} preview={preview} />
                </div>
              ))}
            </div>
            <ol className="md:col-span-5 flex flex-col">
              {STATIONS.map((st, i) => (
                <li
                  key={st.stage}
                  ref={(el) => { refs.current[i] = el; }}
                  data-station-index={i}
                  data-station={st.stage}
                  data-active={i === active ? 'true' : undefined}
                  className="min-h-[60svh] md:min-h-[70svh] flex flex-col justify-center gap-4 border-t border-v2-line py-10"
                >
                  <p className="v2-caps text-sm text-v2-brass">{i + 1} · {st.stage}</p>
                  <div className="md:hidden h-[45svh] relative">
                    <StationPicture station={st} work={work} preview={preview} />
                  </div>
                  <p className="font-display text-2xl md:text-3xl leading-snug text-v2-title" data-station-line>{st.line}</p>
                  {st.stage === 'Lit' && (
                    <Link to={piecePath(work)} className="v2-link font-body text-sm">{displayTitle(work)}</Link>
                  )}
                  {st.stage === 'Assembled' && (
                    <a href="#take-apart" className="v2-link font-body text-sm">See the layers taken apart</a>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </section>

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

/** One station's picture: its own media, else the finished photograph at Lit, else a labelled study on the preview. */
const StationPicture: React.FC<{ station: Station; work: Artwork; preview: boolean }> = ({ station, work, preview }) => {
  const m = station.media;
  if (m?.kind === 'render') {
    return (
      <figure className="absolute inset-0 flex flex-col gap-2" data-placeholder="C18">
        <img src={imageSrc(m.src, { w: 1400 })} alt="" className="flex-1 min-h-0 w-full object-contain" loading="lazy" />
        <figcaption><HonestLabel kind="placeholder">Render · {m.label}, until the real photograph (C18)</HonestLabel></figcaption>
      </figure>
    );
  }
  if (m?.kind === 'photograph') {
    return (
      <figure className="absolute inset-0 flex flex-col gap-2">
        <img src={imageSrc(m.src, { w: 1400 })} alt={m.label} className="flex-1 min-h-0 w-full object-contain" loading="lazy" />
        <figcaption><HonestLabel kind="photograph">{m.label}</HonestLabel></figcaption>
      </figure>
    );
  }
  if (m?.kind === 'film' && m.loop) {
    return (
      <figure className="absolute inset-0 flex flex-col gap-2">
        <ChapterFilm film={m} className="flex-1 min-h-0 w-full object-cover" />
        <figcaption><HonestLabel kind="photograph">Film · {m.label}</HonestLabel></figcaption>
      </figure>
    );
  }
  if (m?.kind === 'film') {
    return (
      <figure className="absolute inset-0 flex flex-col gap-2">
        <video controls preload="none" playsInline poster={m.poster ? img(m.poster, { w: 1400 }) : undefined} className="flex-1 min-h-0 w-full object-contain">
          <source src={mediaUrl(m.src)} type="video/mp4" />
          {m.captions && <track kind="captions" src={mediaUrl(m.captions)} srcLang="en" label="English" default />}
        </video>
        <figcaption><HonestLabel kind="photograph">Film · {m.label}</HonestLabel></figcaption>
      </figure>
    );
  }
  if (station.stage === 'Drawn') {
    return (
      <figure className="absolute inset-0 flex flex-col gap-2">
        <PieceSketch art={work} className="relative flex-1 min-h-0 w-full" />
        <figcaption><HonestLabel kind="photograph">{displayTitle(work)}, finished, with the lines of a drawing laid out around it by the page</HonestLabel></figcaption>
      </figure>
    );
  }
  if (station.stage === 'Lit') {
    return (
      <figure className="absolute inset-0 flex flex-col gap-2">
        <ArtImage publicId={work.coverImage} alt={altFor(work)} variant="gallery" className="flex-1 min-h-0 w-full object-contain" />
        <figcaption><HonestLabel kind="photograph">{displayTitle(work)} · finished</HonestLabel></figcaption>
      </figure>
    );
  }
  if (!preview) return null;
  return (
    <figure className="absolute inset-0 flex flex-col gap-2" data-placeholder="C18">
      <div className="flex-1 min-h-0 w-full" style={{ filter: STUDY[station.stage] }}>
        <ArtImage publicId={work.coverImage} alt="" variant="gallery" className="w-full h-full object-contain" />
      </div>
      <figcaption><HonestLabel kind="placeholder">{station.stage} · a study of the finished photograph, until the real one (C18)</HonestLabel></figcaption>
    </figure>
  );
};

export default MakingPage;
