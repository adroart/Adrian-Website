import { useEffect, useState } from 'react';

import { parsePublicOriginals, type PublicOriginal } from '../utils/originals';

/**
 * The counted physical originals, read once per page load from /api/originals.
 * null means not loaded or unreadable; callers treat that as "not counted",
 * which shows "Confirm availability" and never "available".
 */
let cache: Promise<PublicOriginal[] | null> | null = null;

function load(): Promise<PublicOriginal[] | null> {
  if (!cache) {
    cache = fetch('/api/originals', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => (body?.ok ? parsePublicOriginals(body.originals) : null))
      .catch(() => null);
  }
  return cache;
}

export function useOriginals(): { originals: PublicOriginal[] | null; loaded: boolean } {
  const [state, setState] = useState<{ originals: PublicOriginal[] | null; loaded: boolean }>({
    originals: null,
    loaded: false,
  });
  useEffect(() => {
    let current = true;
    load().then((originals) => {
      if (current) setState({ originals, loaded: true });
    });
    return () => {
      current = false;
    };
  }, []);
  return state;
}
