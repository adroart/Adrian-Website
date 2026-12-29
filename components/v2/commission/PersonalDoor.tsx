import React from 'react';
import { useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { cardInSearch } from '../../../utils/inquiryLink';
import { piecePath } from '../../../utils/pieceSlug';
import DoorPage from './DoorPage';
import { PERSONAL_FLOW } from './doors';
import { customQuote, longestSide, quoteLine, rangeWords, TALK_FROM_USD, widthIn } from '../../../data/v2/customPrice';
import { CUSTOM_SIZE } from '../../../data/v2/sizes';
import { offersFinish, readFinish, STAINED_ASKED } from '../../../utils/finish';
import { addOnsFor, readAddOns } from '../../../utils/addOns';

/**
 * 10b · Artworks: fine art and visionary pieces in any size (canon/rulings.md R9).
 * "Commission a piece like this" on a piece page arrives here with
 * ?piece=<id>, and the request names that work; ?size= carries the size the
 * visitor picked there.
 */
const PersonalDoor: React.FC = () => {
  const [params] = useSearchParams();
  const ref = FULL_ARCHIVE.find((a) => a.id === params.get('piece'));
  const size = params.get('size');
  const initial = size && size !== CUSTOM_SIZE && size.length <= 32 ? { size } : undefined;
  // The price is worked out here again from the piece and the size, never read from the address (H38).
  const width = initial ? widthIn(size) : null;
  const finish = ref && offersFinish(ref) ? readFinish(params.get('finish')) : 'painted';
  const quote = ref && width ? customQuote(ref, width, finish) : null;
  const asked = quote?.range ? addOnsFor(ref!, longestSide(quote)).filter((a) => readAddOns(params.get('addons')).includes(a.key)) : [];
  const added = asked.reduce((t, a) => t + a.price, 0);
  const total = quote?.range ? { low: quote.range.low + added, high: quote.range.high + added } : null;
  const talk = !!quote && (quote.talk || (!!total && total.high > total.low && total.high >= TALK_FROM_USD));
  const price = !talk && total ? rangeWords(total) : undefined;
  const chose = [finish === 'stained' ? STAINED_ASKED : '', asked.length ? `With: ${asked.map((a) => a.asked).join(', ')}` : '', price ? quoteLine(size!, total!) : ''].filter(Boolean);
  useMetaTags({
    title: 'Artworks',
    description: 'Commission a visionary piece from Adrian Rasmussen in the size you choose, made and painted by hand from a conversation about what it should hold.',
  });
  return (
    <DoorPage
      flow={PERSONAL_FLOW}
      reference={ref ? { id: ref.id, title: ref.title, path: piecePath(ref), card: cardInSearch(ref, `?${params.toString()}`) } : undefined}
      art={ref?.coverImage ? ref : undefined}
      initial={initial}
      price={price}
      chose={chose}
      talk={talk}
      placeholder={{
        items: ['C20', 'C31'],
        what: "Adrian at the bench on what commissioning a piece with him is like, then one finished commission told with the client's consent.",
      }}
    />
  );
};

export default PersonalDoor;
