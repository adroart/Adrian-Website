import React from 'react';

import { img } from '../../../utils/media';
import GlobeFoot from '../foundation/GlobeFoot';
import Placeholder from '../foundation/Placeholder';
import CommissionFoot from './CommissionFoot';
import Conversation from './Conversation';
import { composeVision, EXPECT_STEPS, INQUIRE_WORDS, type DoorFlow } from './doors';
import Path from './Path';

/**
 * One commission door (spaces.md section 10, Adrian's pick 8). Everything it
 * says and asks comes from its DoorFlow in doors.ts; this file is only the
 * look. It stands on existing photographs: one wide, then a quiet row of the
 * others, then his words, the path, what to expect, and the conversation.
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
      <div className="relative h-[40svh] md:h-[60svh] overflow-hidden">
        <img src={img(hero.image, { w: 1800 })} alt={hero.alt} className="absolute inset-0 w-full h-full object-cover opacity-85" />
      </div>
      <div className="max-w-5xl mx-auto px-5 md:px-8 py-12 flex flex-col gap-12">
        <header className="flex flex-col gap-5 max-w-3xl">
          <h1 className="v2-title">{flow.title}</h1>
          <p className="font-body text-lg md:text-xl text-v2-ink leading-relaxed max-w-[62ch]">{flow.lead}</p>
          <Path steps={flow.path} />
        </header>

        {rest.length > 0 && (
          <ul className="grid grid-cols-2 gap-4 md:gap-8" data-door-pictures>
            {rest.map((p) => (
              <li key={p.image} className="relative aspect-[4/5] overflow-hidden bg-v2-raised">
                <img src={img(p.image, { w: 900 })} alt={p.alt} loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
              </li>
            ))}
          </ul>
        )}

        {flow.more.length > 0 && (
          <section aria-label="In Adrian's words" className="flex flex-col gap-4 max-w-3xl font-body text-base md:text-lg text-v2-ink-muted leading-relaxed">
            {flow.more.map((p) => <p key={p.slice(0, 24)}>{p}</p>)}
          </section>
        )}

        <section aria-labelledby="expect-heading" className="flex flex-col gap-5 border-t border-v2-line pt-10">
          <h2 id="expect-heading" className="v2-heading">What to expect</h2>
          <ol className="grid sm:grid-cols-3 gap-6" data-expect>
            {EXPECT_STEPS.map((s, i) => (
              <li key={s.label} className="flex flex-col gap-1">
                <span className="v2-data text-v2-brass">{i + 1}</span>
                <span className="v2-caps text-base text-v2-ink">{s.label}</span>
                <span className="font-body text-sm text-v2-ink-muted">{s.sub}</span>
              </li>
            ))}
          </ol>
        </section>

        <Placeholder items={placeholder.items} what={placeholder.what} size="min-h-32" />

        <section aria-label="The conversation" className="border-t border-v2-line pt-10 max-w-3xl">
          <h2 className="font-display text-2xl md:text-3xl text-v2-title mb-6">{reference ? reference.title : INQUIRE_WORDS.formTitle}</h2>
          {reference && <p className="v2-data text-v2-ink-muted mb-6">A piece like {reference.title}</p>}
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

        <CommissionFoot />
      </div>
      <GlobeFoot />
    </div>
  );
};

export default DoorPage;
