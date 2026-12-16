import React from 'react';
import { Link } from 'react-router-dom';

import { img } from '../../../utils/media';
import GlobeFoot from '../foundation/GlobeFoot';
import Placeholder from '../foundation/Placeholder';
import CommissionFoot, { HappensNext } from './CommissionFoot';
import Conversation from './Conversation';
import { composeVision, INQUIRE_WORDS, type DoorFlow } from './doors';
import Path from './Path';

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
  reference?: { id: string; title: string };
  initial?: Record<string, string>;
  placeholder: { items: Parameters<typeof Placeholder>[0]['items']; what: string };
}> = ({ flow, reference, initial, placeholder }) => {
  const [hero, ...rest] = flow.pictures;
  return (
    <div data-v2={`commission-${flow.door}`}>
      <div className="lg:grid lg:grid-cols-2 lg:items-start border-b border-v2-line">
        <div className="relative h-[38svh] lg:h-[calc(100svh-3.5rem)] lg:sticky lg:top-14 overflow-hidden bg-v2-raised">
          <img src={img(hero.image, { w: 1600 })} alt={hero.alt} className="absolute inset-0 w-full h-full object-cover" />
        </div>
        <div className="px-5 md:px-10 xl:px-16 py-10 lg:py-16 flex flex-col gap-10 lg:min-h-[calc(100svh-3.5rem)] lg:justify-center">
          <header className="flex flex-col gap-5">
            <p className="v2-data text-v2-ink-muted">
              <Link to="/commission" className="hover:text-v2-ink">{INQUIRE_WORDS.title}</Link>
            </p>
            <h1 className="v2-title">{flow.title}</h1>
            <p className="font-body text-lg text-v2-ink leading-relaxed max-w-[56ch]">{flow.lead}</p>
          </header>

          <section aria-label="The conversation" className="v2c-ask" data-ask>
            {reference && <p className="v2-data text-v2-ink-muted mb-3">Commission inquiry</p>}
            <h2 className="v2c-voice">{reference ? reference.title : INQUIRE_WORDS.formTitle}</h2>
            <p className="font-body text-sm text-v2-ink-muted mt-2 mb-8">
              {flow.forText}. <Link to="/commission" className="v2-link">{INQUIRE_WORDS.change}</Link>
            </p>
            <Conversation
              commissionType={flow.commissionType}
              door={flow.door}
              reference={reference}
              questions={flow.questions}
              compose={(a) => composeVision(flow, a, reference)}
              initial={initial}
              location={(a) => a.place?.trim() ?? ''}
              timeline={flow.door === 'spaces' ? (a) => a.timing?.trim() ?? '' : undefined}
            />
          </section>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-5 md:px-8 pb-16 flex flex-col">
        <div className="py-10 md:py-14">
          <Path steps={flow.path} />
        </div>

        <section aria-label="In Adrian's words" className="grid lg:grid-cols-12 gap-x-8 gap-y-10 pb-16 md:pb-24">
          {rest.length > 0 && (
            <ul className="lg:col-span-7 grid grid-cols-2 gap-4 md:gap-8 items-start" data-door-pictures>
              {rest.map((p, i) => (
                <li key={p.image} className={`relative aspect-[4/5] overflow-hidden bg-v2-raised ${i % 2 ? 'mt-12 md:mt-24' : ''}`}>
                  <img src={img(p.image, { w: 900 })} alt={p.alt} loading="lazy" className="absolute inset-0 w-full h-full object-cover v2-drift" />
                </li>
              ))}
            </ul>
          )}
          {flow.more.length > 0 && (
            <div className="lg:col-span-5 lg:self-center flex flex-col gap-5 font-body text-lg text-v2-ink-muted leading-relaxed max-w-[56ch]">
              {flow.more.map((p) => <p key={p.slice(0, 24)}>{p}</p>)}
            </div>
          )}
        </section>

        <Placeholder items={placeholder.items} what={placeholder.what} size="min-h-32" />

        <HappensNext />
        <CommissionFoot />
      </div>
      <GlobeFoot />
    </div>
  );
};

export default DoorPage;
