import React from 'react';

import { COMMON_QUESTIONS, INQUIRE_WORDS } from './doors';

/** The live inquiry page's common questions and its quiet hello line. */
const CommissionFoot: React.FC = () => (
  <>
    <section aria-labelledby="questions-heading" className="flex flex-col gap-8 border-t border-v2-line pt-10 max-w-3xl" data-common-questions>
      <h2 id="questions-heading" className="v2-heading">Common questions</h2>
      <dl className="flex flex-col gap-8">
        {COMMON_QUESTIONS.map((c) => (
          <div key={c.q} className="flex flex-col gap-2">
            <dt className="font-body text-lg text-v2-ink">{c.q}</dt>
            <dd className="font-body text-base text-v2-ink-muted leading-relaxed max-w-[68ch]">{c.a}</dd>
          </div>
        ))}
      </dl>
    </section>
    <p className="text-center font-body text-base text-v2-ink-muted" data-hello>
      {INQUIRE_WORDS.hello}{' '}
      <a href={`mailto:${INQUIRE_WORDS.email}`} className="v2-word text-xs">Email</a>
    </p>
  </>
);

export default CommissionFoot;
