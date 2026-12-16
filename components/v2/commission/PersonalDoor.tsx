import React from 'react';
import { useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { useMetaTags } from '../../../hooks/useMetaTags';
import DoorPage from './DoorPage';
import { PERSONAL_FLOW } from './doors';

/**
 * 10b · A piece for you (spaces.md). "Commission a piece like this" on a
 * piece page arrives here with ?piece=<id>, and the request names that work.
 */
const PersonalDoor: React.FC = () => {
  const [params] = useSearchParams();
  const ref = FULL_ARCHIVE.find((a) => a.id === params.get('piece'));
  useMetaTags({
    title: 'A piece for you',
    description: 'Ask Adrian Rasmussen for a piece of your own, made by hand from a conversation about what it should hold.',
  });
  return (
    <DoorPage
      flow={PERSONAL_FLOW}
      reference={ref ? { id: ref.id, title: ref.title } : undefined}
      placeholder={{
        items: ['C20', 'C31'],
        what: "Adrian at the bench on what commissioning a piece with him is like, then one finished commission told with the client's consent.",
      }}
    />
  );
};

export default PersonalDoor;
