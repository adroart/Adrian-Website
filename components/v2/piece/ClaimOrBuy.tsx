import React from 'react';
import { Link } from 'react-router-dom';

/**
 * The foot of the piece page (ruling P25, Adrian, 16 December 2026: "on the
 * bottom it should be a place to claim this one or purchase it yourself").
 * Two doors: first the person who wants it, as nearly everyone here does (back
 * up to the sizes and the way to buy), then the person it already lives with
 * (the door for caretakers, with this piece chosen).
 */
const ClaimOrBuy: React.FC<{ workId: string; title: string; base: string }> = ({ workId, title, base }) => (
  <>
  <section aria-label={`Claim or buy ${title}`} className="max-w-5xl mx-auto px-5 md:px-8 pb-6 grid gap-4 md:grid-cols-2" data-claim-or-buy>
    <a href="#make-it-yours" className="group flex flex-col gap-2 border border-v2-line p-6 md:p-8 hover:border-v2-brass" data-buy>
      <span className="v2-heading">Make it yours</span>
      <span className="font-body text-sm text-v2-ink-muted">Its sizes, its price and the way to ask.</span>
    </a>
    <Link to={`/door?piece=${encodeURIComponent(workId)}`} className="group flex flex-col gap-2 border border-v2-line p-6 md:p-8 hover:border-v2-brass" data-claim>
      <span className="v2-heading">Claim this one</span>
      <span className="font-body text-sm text-v2-ink-muted">If it already lives with you.</span>
    </Link>
  </section>
  {/* The caretaker's own doors, in his words (wording record, "Two doors"):
      the piece's code opens it the first time, and after that its caretaker
      signs in to tend it, straight into the garden (19 December 2026). */}
  <nav aria-label={`Tend ${title}`} className="max-w-5xl mx-auto px-5 md:px-8 pb-16 flex flex-wrap items-baseline gap-x-8 gap-y-3 font-body text-v2-ink-muted" data-caretaker-doors>
    <span className="v2-data">If it is yours</span>
    <Link to={`${base}/begin`} className="v2-link" data-begin>Begin, with the code under it</Link>
    <Link to={`${base}/garden`} className="v2-link" data-tend>Sign in to tend it</Link>
  </nav>
  </>
);

export default ClaimOrBuy;
