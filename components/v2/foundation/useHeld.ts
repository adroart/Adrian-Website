import { useCallback, useEffect, useState } from 'react';

import { clearHeld, hold, HELD_EVENT, HELD_KEY, readHeld, release, type HeldItem } from '../../../utils/v2/held';

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** The visitor's held works, kept in step across components and tabs. */
export function useHeld() {
  const [items, setItems] = useState<HeldItem[]>([]);
  /** False until the list has been read from the device. */
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => setItems(readHeld(storage()));
    sync();
    setReady(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === HELD_KEY) sync();
    };
    window.addEventListener(HELD_EVENT, sync);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(HELD_EVENT, sync);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const apply = useCallback((next: HeldItem[]) => {
    setItems(next);
    window.dispatchEvent(new Event(HELD_EVENT));
  }, []);

  return {
    items,
    ready,
    hold: (workId: string, size?: string) => apply(hold(storage(), workId, size)),
    release: (workId: string, size?: string) => apply(release(storage(), workId, size)),
    clear: () => apply(clearHeld(storage())),
  };
}
