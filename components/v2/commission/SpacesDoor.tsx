import React from 'react';

import { useMetaTags } from '../../../hooks/useMetaTags';
import DoorPage from './DoorPage';
import { SPACES_FLOW } from './doors';

/** 10a · For your space, for homes and spaces (spaces.md). */
const SpacesDoor: React.FC = () => {
  useMetaTags({
    title: 'For your space · homes and spaces',
    description: 'Adrian Rasmussen makes art for homes and spaces: installations, tea houses and stages. Tell him about the space.',
  });
  return (
    <DoorPage
      flow={SPACES_FLOW}
      placeholder={{
        items: ['C27'],
        what: "One documented space: a wide photograph with the venue, the date and Adrian's role, then the kinds of room as words, each opening one picture: Hotel lobby · Home · Restaurant · Retreat · Office · Ceremony space.",
      }}
    />
  );
};

export default SpacesDoor;
