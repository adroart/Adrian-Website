import React from 'react';
import { Link } from 'react-router-dom';

/**
 * The last line of every version 2 page (site review, 23 Dec 2026): a buyer can
 * write to Adrian from anywhere, then sign in, privacy and terms.
 */
const FootLine: React.FC<{ isSignedIn: boolean }> = ({ isSignedIn }) => (
  <>
    {/* On a phone the address takes its own line, so the last word never stands alone (audit, 25 December). */}
    <a href="mailto:hello@adrianrasmussen.com" className="hover:text-v2-ink max-sm:block max-sm:mb-2" data-foot-contact>hello@adrianrasmussen.com</a>
    <span className="max-sm:hidden">{' · '}</span>
    <Link to="/account" className="hover:text-v2-ink" data-foot-account>{isSignedIn ? 'Your account' : 'Sign in'}</Link>
    {' · '}
    <Link to="/privacy" className="hover:text-v2-ink">Privacy</Link>
    {' · '}
    <Link to="/terms" className="hover:text-v2-ink">Terms</Link>
  </>
);

export default FootLine;
