import React from 'react';

import { COMMON_QUESTIONS, EXPECT_STEPS, INQUIRE_WORDS } from './doors';

/**
 * The live inquiry page's "What Happens Next": three stations on one line,
 * the first one lit because it is where the visitor stands.
 */
export const HappensNext: React.FC = () => (
  <section aria-labelledby="expect-heading" className="v2c-band">
    <h2 id="expect-heading" className="v2-heading lg:col-span-4">{INQUIRE_WORDS.nextTitle}</h2>
    <ol className="v2c-stations lg:col-span-8" data-expect>
      {EXPECT_STEPS.map((s, i) => (
        <li key={s.label} data-now={i === 0 ? '' : undefined}>
          <span className="v2-data text-v2-ink">{s.label}</span>
          <span className="font-body text-sm text-v2-ink-muted">{s.sub}</span>
        </li>
      ))}
    </ol>
  </section>
);

/** The live inquiry page's common questions and its quiet hello line. */
const CommissionFoot: React.FC = () => (
  <>
    <section aria-labelledby="questions-heading" className="v2c-band" data-common-questions>
      <h2 id="questions-heading" className="v2-heading lg:col-span-4 lg:sticky lg:top-24 lg:self-start">{INQUIRE_WORDS.questionsTitle}</h2>
      <dl className="lg:col-span-8 flex flex-col">
        {COMMON_QUESTIONS.map((c) => (
          <div key={c.q} className="flex flex-col gap-3 py-8 first:pt-0 border-b border-v2-line last:border-b-0 last:pb-0">
            <dt className="font-body text-lg text-v2-ink">{c.q}</dt>
            <dd className="font-body text-lg text-v2-ink-muted leading-relaxed max-w-[62ch]">{c.a}</dd>
          </div>
        ))}
      </dl>
    </section>
    <p className="text-center pt-4" data-hello>
      <a href={`mailto:${INQUIRE_WORDS.email}`} className="v2c-hello group">
        <span className="font-body text-lg text-v2-ink-muted group-hover:text-v2-ink">{INQUIRE_WORDS.hello}</span>
        <span aria-hidden="true" className="v2c-hello-line" />
        <span className="v2-data text-v2-brass">Email</span>
      </a>
    </p>
  </>
);

export default CommissionFoot;
