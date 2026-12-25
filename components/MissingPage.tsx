import React from 'react';

import { useMetaTags } from '../hooks/useMetaTags';
import { useNotFoundRobots } from '../useSeoMeta';

/**
 * Put inside any "we could not find that" screen that is not the NotFound page
 * itself (a writing, a poem, a series, a plate). Every address answers 200, so
 * without this a search engine files the empty screen as a real page. The tab
 * says so too, in the NotFound page's words.
 */
const MissingPage: React.FC = () => {
    useMetaTags({ title: 'Page not found' });
    useNotFoundRobots();
    return null;
};

export default MissingPage;
