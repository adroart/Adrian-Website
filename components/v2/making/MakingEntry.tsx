import React from 'react';
import { Link, useParams } from 'react-router-dom';

import { BENCH_ENTRIES } from '../../../data/v2/making';
import NotFound from '../../NotFound';
import GlobeFoot from '../foundation/GlobeFoot';

/** One dated bench entry (/making/:entry), listed in the Journal. There are none yet, so every address is not found. */
const MakingEntry: React.FC = () => {
  const { entry } = useParams<{ entry: string }>();
  const found = BENCH_ENTRIES.find((e) => e.slug === entry);
  if (!found) return <NotFound />;
  return (
    <article data-v2="making-entry">
      <div className="max-w-3xl mx-auto px-5 md:px-8 pt-10 pb-16 flex flex-col gap-6">
        <p className="v2-caps text-sm text-v2-ink-muted">{found.date}</p>
        <h1 className="v2-caps text-2xl text-v2-ink">{found.title}</h1>
        <div className="font-body text-lg leading-prose text-v2-ink whitespace-pre-wrap">{found.body}</div>
        <Link to="/making" className="v2-link font-body">Back to Coming into form</Link>
      </div>
      <GlobeFoot />
    </article>
  );
};

export default MakingEntry;
