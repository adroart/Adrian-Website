import { createContext } from 'react';

/**
 * Where the piece page's quiet "Into the artist's website" link goes. On its
 * own (/works, /collector) it is the site's front door. Inside the new site
 * (components/v2/caretaker/CaretakerHouse.tsx) it is the piece's own page, so
 * leaving the caretaker's house never drops anyone at an old front page.
 */
export const CollectorSiteHref = createContext('/');
