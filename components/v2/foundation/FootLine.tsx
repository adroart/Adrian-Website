import React from 'react';
import { Link } from 'react-router-dom';

/**
 * The last line of every version 2 page (site review, 23 Dec 2026): a buyer can
 * write to Adrian from anywhere, then sign in, privacy and terms.
 */
const FootLine: React.FC<{ isSignedIn: boolean }> = ({ isSignedIn }) => (
  <>
    <a href="mailto:hello@adrianrasmussen.com" className="hover:text-v2-ink" data-foot-contact>hello@adrianrasmussen.com</a>
    {' · '}
    <Link to="/account" className="hover:text-v2-ink" data-foot-account>{isSignedIn ? 'Your account' : 'Sign in'}</Link>
    {' · '}
    <Link to="/privacy" className="hover:text-v2-ink">Privacy</Link>
    {' · '}
    <Link to="/terms" className="hover:text-v2-ink">Terms</Link>
  </>
);

export default FootLine;
