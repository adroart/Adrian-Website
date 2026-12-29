import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { img } from '../../../utils/media';
import GlobeFoot from '../foundation/GlobeFoot';
import HonestLabel from '../foundation/HonestLabel';
import { isPreview } from '../foundation/isPreview';
import Placeholder from '../foundation/Placeholder';
import CommissionFoot from './CommissionFoot';
import Conversation from './Conversation';
import { composeVision, INQUIRE_WORDS, TALK_QUESTIONS, type DoorFlow } from './doors';
import Path from './Path';
import AskStage from './AskStage';
import type { Artwork } from '../../../types';
import { WorkingWords } from '../words/KindWords';

/**
 * One commission door (spaces.md section 10, Adrian's pick 8). Everything it
 * says and asks comes from its DoorFlow in doors.ts; this file is only the
 * look. The door opens on one existing photograph that stays beside the
 * conversation, so asking is the first thing here and not the last. Then the
 * path, his words beside the other photographs, what happens next and the
 * common questions.
 */
const DoorPage: React.FC<{
  flow: DoorFlow;
  reference?: { id: string; title: string; card?: number; path: string };
  /** The piece this conversation is about: the page then opens on it instead of the door's own picture. */
  art?: Artwork;
  initial?: Record<string, string>;
  /** What the chosen size costs, shown beside the piece; and what was chosen and shown, for the studio (H38). */
  price?: string;
  chose?: string[];
  /** Too big or too dear for a figure: the visitor arranges a call or writes (H38). */
  talk?: boolean;
  placeholder: { items: Parameters<typeof Placeholder>[0]['items']; what: string };
}> = ({ flow, reference, art, initial, price, chose, talk, placeholder }) => {
  // Renders are for the preview only (canon P2); the live site keeps the photograph.
  const idea = isPreview() ? flow.idea : undefined;
  const [hero, ...restPictures] = flow.pictures;
  // Someone who chose a piece and a size arrives at the conversation about it, not at the door's own picture.
  const { hash } = useLocation();
  useEffect(() => {
    if (art || hash !== '#conversation') return undefined;
    const raf = requestAnimationFrame(() => document.getElementById('conversation')?.scrollIntoView());
    return () => cancelAnimationFrame(raf);
  }, [art, hash]);
  const rest = idea ? flow.pictures.slice(0, 2) : restPictures;
  const asking = (
    <>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
          <h2 id="ask-heading" className="v2c-ask-title">Commission inquiry</h2>
          <p className="v2c-read text-v2-paper-muted">
            {reference && !art && <><Link to={reference.path} className="v2-link" data-back-to-piece>Back to the piece</Link>{' · '}</>}
            {flow.forText}. <Link to="/commission" className="v2-link">{INQUIRE_WORDS.change}</Link>
          </p>
        </div>
        <Path steps={flow.path} />
      </div>
      <Conversation
        commissionType={flow.commissionType}
        door={flow.door}
        forText={flow.forText}
        reference={reference}
        questions={talk ? [...TALK_QUESTIONS, ...flow.questions.filter((x) => x.key !== 'budget').map((x) => ({ ...x, optional: true }))] : flow.questions}
        talk={talk}
        chose={chose}
        compose={(a) => [composeVision(flow, a, reference), ...(chose ?? [])].join('\n\n')}
        initial={initial}
        location={(a) => a.place?.trim() ?? ''}
        timeline={flow.door === 'spaces' ? (a) => a.timing?.trim() ?? '' : undefined}
        estimate={flow.door === 'personal' && !(art && initial?.size)}
        beside={!!art}
      />
    </>
  );
  return (
    <div data-v2={`commission-${flow.door}`}>
      {art ? (
        <AskStage art={art} size={initial?.size} price={price}>
          <div className="flex flex-col gap-10">{asking}</div>
        </AskStage>
      ) : (
        <>
          {idea ? (
            <figure data-door-idea>
              {/* The whole picture at its own proportions, never cropped or stretched: the scale is the point (D13). */}
              <div className="bg-v2-raised">
                <img src={idea.src} alt={idea.alt} width={1536} height={1024} className="block mx-auto w-auto h-auto max-w-full max-h-[88svh]" data-whole />
              </div>
              <figcaption className="max-w-7xl mx-auto px-5 md:px-8 pt-3">
                <HonestLabel kind="render">{idea.label}</HonestLabel>
              </figcaption>
            </figure>
          ) : (
            <div className="relative h-[40svh] lg:h-[52svh] overflow-hidden bg-v2-raised">
              <img src={img(hero.image, { w: 2000 })} alt={hero.alt} className="absolute inset-0 w-full h-full object-cover" />
            </div>
          )}
          <header className="max-w-7xl mx-auto px-5 md:px-8 py-10 md:py-14 grid lg:grid-cols-12 gap-x-8 gap-y-5">
            <div className="lg:col-span-5 flex flex-col gap-4">
              <p className="v2-data text-v2-ink-muted">
                <Link to="/commission" className="hover:text-v2-ink">{INQUIRE_WORDS.title}</Link>
              </p>
              <h1 className="v2-title">{flow.title}</h1>
            </div>
            <p className="lg:col-span-7 font-body text-lg text-v2-ink leading-relaxed max-w-[60ch] lg:pt-9">{flow.lead}</p>
          </header>
          <section id="conversation" aria-labelledby="ask-heading" className="v2c-ask v2-paper" data-ask>
            <div className="max-w-7xl mx-auto px-5 md:px-8 py-10 md:py-16 flex flex-col gap-10">{asking}</div>
          </section>
        </>
      )}

      <div className="max-w-7xl mx-auto px-5 md:px-8 pb-16 flex flex-col">
        <section aria-label="In Adrian's words" className="grid lg:grid-cols-12 gap-x-8 gap-y-10 py-14 md:py-24">
          {(art || flow.more.length > 0) && (
            <div className="lg:col-span-5 lg:self-center flex flex-col gap-5 font-body text-lg text-v2-ink leading-relaxed max-w-[56ch]">
              {art && <p>{flow.lead}</p>}
              {flow.more.map((p) => <p key={p.slice(0, 24)}>{p}</p>)}
            </div>
          )}
          {rest.length > 0 && (
            <ul className="lg:col-span-7 grid grid-cols-2 gap-4 md:gap-8 items-start" data-door-pictures>
              {rest.map((p, i) => (
                <li key={p.image} className={`relative aspect-[4/5] overflow-hidden bg-v2-raised ${i % 2 ? 'mt-12 md:mt-24' : ''}`}>
                  <img src={img(p.image, { w: 900 })} alt={p.alt} loading="lazy" className="absolute inset-0 w-full h-full object-cover v2-drift" />
                </li>
              ))}
            </ul>
          )}
        </section>

        <WorkingWords door={flow.door} />

        <Placeholder items={placeholder.items} what={placeholder.what} size="min-h-32" />

        <CommissionFoot />
      </div>
      <GlobeFoot />
    </div>
  );
};

export default DoorPage;
