import React from 'react';

import { useMetaTags } from '../../../hooks/useMetaTags';
import DoorPage from './DoorPage';
import { SPACES_FLOW } from './doors';

/** 10a · Installations: public, architectural, structural and larger sculptural work (canon/rulings.md R9). */
const SpacesDoor: React.FC = () => {
  useMetaTags({
    title: 'Installations',
    description: 'Adrian Rasmussen makes installations, sculptural and structural work for businesses and public places: tea houses, stages, immersive spaces. Tell him about the place.',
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
