import React from 'react';

import { useMetaTags } from '../../../hooks/useMetaTags';
import { img } from '../../../utils/media';
import GlobeFoot from '../foundation/GlobeFoot';
import Placeholder from '../foundation/Placeholder';
import Conversation from './Conversation';
import { DOORS } from './doors';
import Path from './Path';

/** 10a · For your space, for homes and spaces (spaces.md). */
const SpacesDoor: React.FC = () => {
  useMetaTags({
    title: 'For your space · homes and spaces',
    description: 'Adrian Rasmussen makes art for homes and spaces: installations, tea houses and stages. Tell him about the space.',
  });
  const door = DOORS[0];
  return (
    <div data-v2="commission-spaces">
      <div className="relative h-[40svh] md:h-[55svh] overflow-hidden">
        <img src={img(door.image, { w: 1600 })} alt={door.alt} className="absolute inset-0 w-full h-full object-cover opacity-80" />
      </div>
      <div className="max-w-3xl mx-auto px-5 md:px-8 py-12 flex flex-col gap-10">
        <header className="flex flex-col gap-4">
          <h1 className="v2-caps text-2xl md:text-3xl text-v2-ink">For your space</h1>
          <p className="font-body text-lg text-v2-ink-muted max-w-[62ch]">
            When you walk into a space, there is something you can feel. I love creating spaces that bring this through. Installations. Tea houses. Stages. The art, the ceremony, the intention. All in service of what happens between people when presence is held.
          </p>
          <Path steps={['Conversation', 'Estimate', 'Direction', 'Making', 'Installation']} />
        </header>
        <Placeholder
          items={['C27']}
          what="One documented space: a wide photograph with the venue, the date and Adrian's role, then three plain facts about what he makes for spaces, then the kinds of room as words, each opening one picture: Hotel lobby · Home · Restaurant · Retreat · Office · Ceremony space."
          size="min-h-40"
        />
        <section aria-label="The conversation" className="border-t border-v2-line pt-10">
          <Conversation
            commissionType="spatial"
            door="spaces"
            questions={[
              { key: 'space', prompt: 'Tell me about the space.', multiline: true },
              { key: 'wall', prompt: 'How large is the wall or the room?', hint: 'Rough sizes are fine.', optional: true },
              { key: 'place', prompt: 'Where is it?', hint: 'A city or a region.', optional: true },
              { key: 'timing', prompt: 'Is there a timing in mind?', optional: true },
            ]}
            compose={(a) => [a.space?.trim(), a.wall?.trim() ? `Size: ${a.wall.trim()}` : ''].filter(Boolean).join('\n\n')}
            location={(a) => a.place?.trim() ?? ''}
            timeline={(a) => a.timing?.trim() ?? ''}
          />
        </section>
      </div>
      <GlobeFoot />
    </div>
  );
};

export default SpacesDoor;
