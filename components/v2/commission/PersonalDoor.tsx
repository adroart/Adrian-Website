import React from 'react';
import { useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { img } from '../../../utils/media';
import GlobeFoot from '../foundation/GlobeFoot';
import Placeholder from '../foundation/Placeholder';
import Conversation from './Conversation';
import { DOORS } from './doors';
import Path from './Path';

/**
 * 10b · A personal commission (spaces.md). "Commission a piece like this" on a
 * piece page arrives here with ?piece=<id>, and the request names that work.
 */
const PersonalDoor: React.FC = () => {
  const [params] = useSearchParams();
  const ref = FULL_ARCHIVE.find((a) => a.id === params.get('piece'));
  useMetaTags({
    title: 'A personal commission',
    description: 'Ask Adrian Rasmussen for a piece of your own, made by hand from a conversation about what it should hold.',
  });
  const door = DOORS[1];
  return (
    <div data-v2="commission-personal">
      <div className="relative h-[40svh] md:h-[55svh] overflow-hidden">
        <img src={img(door.image, { w: 1600 })} alt={door.alt} className="absolute inset-0 w-full h-full object-cover opacity-80" />
      </div>
      <div className="max-w-3xl mx-auto px-5 md:px-8 py-12 flex flex-col gap-10">
        <header className="flex flex-col gap-4">
          <h1 className="v2-caps text-2xl md:text-3xl text-v2-ink">A personal commission</h1>
          <p className="font-body text-lg text-v2-ink-muted max-w-[62ch]">
            Something for your home, your altar, your life. A centerpiece. An alternative to passive consumption. A place to sit with. To feel held. To feel connected. Created from conversation about what wants to exist.
          </p>
          <Path steps={['Conversation', 'Estimate', 'Direction', 'Making', 'Handover']} />
        </header>
        <Placeholder
          items={['C20', 'C31']}
          what="Adrian at the bench on what commissioning a piece with him is like, then one finished commission told with the client's consent."
          size="min-h-40"
        />
        <section aria-label="The conversation" className="border-t border-v2-line pt-10">
          {ref && <p className="v2-data text-v2-ink-muted mb-6">A piece like {ref.title}</p>}
          <Conversation
            commissionType="personal"
            door="personal"
            reference={ref ? { id: ref.id, title: ref.title } : undefined}
            questions={[{ key: 'hold', prompt: 'What would you love this piece to hold for you?', multiline: true }]}
            compose={(a) => (ref ? `A piece like "${ref.title}". ` : '') + (a.hold?.trim() ?? '')}
          />
        </section>
      </div>
      <GlobeFoot />
    </div>
  );
};

export default PersonalDoor;
