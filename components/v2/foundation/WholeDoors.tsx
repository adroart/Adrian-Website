import React from 'react';
import { Link } from 'react-router-dom';

import { WHOLE_DOORS } from '../../../data/v2/wholeWords';

/** The art, the cards and the tea side by side: one person's work, three ways in. Open rows with a thin line, as the writings are (H27). */
const WholeDoors: React.FC = () => (
  <ul className="v2-whole-doors" data-whole-doors>
    {WHOLE_DOORS.map((d) => {
      const inside = (
        <>
          <span className="v2-heading !text-base">{d.name}</span>
          <span className="font-body text-base leading-relaxed text-v2-ink">{d.line}</span>
          <span className="v2-whole-go font-body text-sm">{d.go}</span>
        </>
      );
      return (
        <li key={d.id}>
          {d.away
            ? <a href={d.to} className="v2-whole-door" data-whole-door={d.id}>{inside}</a>
            : <Link to={d.to} className="v2-whole-door" data-whole-door={d.id}>{inside}</Link>}
        </li>
      );
    })}
  </ul>
);

export default WholeDoors;
