import { useCallback, useEffect, useState } from 'react';

import { useAccount } from '../../../lib/account/useAccount';

/**
 * The garden's state for one piece, read from the same API the caretaker's
 * phone garden uses (functions/api/collector/garden.js, migration 056). The
 * caretaker is found by the piece's public code (/api/keeper/piece), the way
 * the piece's own page finds them. v2 may not import components/collector, so
 * this is its own small client over the same two endpoints.
 *
 * Both endpoints stay dark until the caretaker switch (LAUNCH_FLAGS.livingLegacy)
 * goes on. Until then, and for anyone who does not hold the piece, the preview
 * shows a sample garden that answers locally and sends nothing.
 */
export type GardenTier = 'shine' | 'keep' | 'seal';

export type GardenAnswer = {
  id: string;
  questionKey: string;
  question: string;
  body: string;
  tier: GardenTier;
  placedAt: string;
  yours: boolean;
};

export type GardenMode = 'loading' | 'live' | 'sample';

const TIERS: readonly GardenTier[] = ['shine', 'keep', 'seal'];

function readAnswers(value: unknown): GardenAnswer[] {
  if (!value || typeof value !== 'object') return [];
  const list = (value as { answers?: unknown }).answers;
  if (!Array.isArray(list)) return [];
  return list.flatMap((a) => {
    if (!a || typeof a !== 'object') return [];
    const r = a as Record<string, unknown>;
    if (typeof r.id !== 'string' || typeof r.body !== 'string' || typeof r.questionKey !== 'string') return [];
    const tier = TIERS.includes(r.tier as GardenTier) ? (r.tier as GardenTier) : null;
    if (!tier) return [];
    return [{
      id: r.id,
      questionKey: r.questionKey,
      question: typeof r.question === 'string' ? r.question : '',
      body: r.body,
      tier,
      placedAt: typeof r.placedAt === 'string' ? r.placedAt : new Date().toISOString(),
      yours: r.yours === true,
    }];
  });
}

/** Words for each failure, plain. */
export const GARDEN_ERRORS: Record<string, string> = {
  piece_not_held: 'Only whoever holds this piece can add to its garden.',
  minor_publicity_forbidden: 'This answer cannot shine.',
  adult_status_required: 'This answer cannot shine yet.',
  garden_unavailable: 'The garden is resting. Try again soon.',
};

export function sampleAnswers(now = Date.now()): GardenAnswer[] {
  const at = (days: number) => new Date(now - days * 86_400_000).toISOString();
  return [
    { id: 'sample-a', questionKey: 'brought-home', question: 'Why you brought it home', body: 'It was the first thing in the house that felt like ours rather than something we had inherited or settled for.', tier: 'shine', placedAt: at(40), yours: true },
    { id: 'sample-b', questionKey: 'holds-it-after', question: 'Who holds it after you', body: 'Our daughter, when she has a wall of her own.', tier: 'keep', placedAt: at(12), yours: true },
  ];
}

export function useGarden(publicCode: string | null) {
  const account = useAccount();
  const [mode, setMode] = useState<GardenMode>('loading');
  const [pieceId, setPieceId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<GardenAnswer[]>([]);

  const toSample = useCallback(() => {
    setMode('sample');
    setPieceId(null);
    setAnswers(sampleAnswers());
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      if (!publicCode || !account.isSignedIn) { if (live) toSample(); return; }
      try {
        const status = await account.fetchAuthed(`/api/keeper/piece?${new URLSearchParams({ publicCode })}`, { headers: { Accept: 'application/json' } });
        const s = status.ok ? (await status.json()) as { byYou?: boolean; keeperPieceId?: string } : null;
        if (!s?.byYou || !s.keeperPieceId) { if (live) toSample(); return; }
        const garden = await account.fetchAuthed(`/api/collector/garden?${new URLSearchParams({ piece: s.keeperPieceId })}`, { headers: { Accept: 'application/json' } });
        if (!garden.ok) { if (live) toSample(); return; }
        const read = readAnswers(await garden.json());
        if (!live) return;
        setPieceId(s.keeperPieceId);
        setAnswers(read);
        setMode('live');
      } catch {
        if (live) toSample();
      }
    })();
    return () => { live = false; };
  }, [publicCode, account, toSample]);

  /** Place one answer. Returns null when placed, or plain words for what went wrong. */
  const place = useCallback(async (input: { questionKey: string; question: string; ownQuestion?: string; body: string; tier: GardenTier; heirsMayShare?: boolean }): Promise<string | null> => {
    if (mode === 'sample' || !pieceId) {
      setAnswers((list) => [...list, {
        id: `sample-${Date.now()}`, questionKey: input.questionKey, question: input.ownQuestion ?? input.question,
        body: input.body, tier: input.tier, placedAt: new Date().toISOString(), yours: true,
      }]);
      return null;
    }
    const response = await account.fetchAuthed('/api/collector/garden', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        action: 'place',
        keeperPieceId: pieceId,
        questionKey: input.questionKey,
        ...(input.ownQuestion !== undefined ? { ownQuestion: input.ownQuestion } : {}),
        body: input.body,
        tier: input.tier,
        // The heirs' right travels only with a kept answer (copy.ts heirsOnTitle).
        ...(input.tier === 'keep' && input.heirsMayShare !== undefined ? { heirsMayShare: input.heirsMayShare } : {}),
        idempotencyKey: crypto.randomUUID(),
      }),
    }).catch(() => null);
    if (!response) return 'The garden could not be reached. Try again in a moment.';
    if (!response.ok) {
      const code = await response.json().then((b: { error?: string }) => b.error ?? '').catch(() => '');
      return GARDEN_ERRORS[code] ?? 'Something went wrong. Try again in a moment.';
    }
    setAnswers(readAnswers(await response.json()));
    return null;
  }, [mode, pieceId, account]);

  /**
   * Move one of your own kept answers on: let it shine, or seal it. Shining
   * never goes back, and a sealed answer never opens again (the server holds
   * both rules; collectorGarden.js). Returns null when done, or plain words.
   */
  const setTier = useCallback(async (answerId: string, tier: Exclude<GardenTier, 'keep'>): Promise<string | null> => {
    if (mode === 'sample' || !pieceId) {
      setAnswers((list) => list.map((a) => (a.id === answerId && a.tier === 'keep' ? { ...a, tier } : a)));
      return null;
    }
    const response = await account.fetchAuthed('/api/collector/garden', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ action: 'tier', answerId, tier }),
    }).catch(() => null);
    if (!response) return 'The garden could not be reached. Try again in a moment.';
    if (!response.ok) {
      const code = await response.json().then((b: { error?: string }) => b.error ?? '').catch(() => '');
      return GARDEN_ERRORS[code] ?? 'Something went wrong. Try again in a moment.';
    }
    setAnswers(readAnswers(await response.json()));
    return null;
  }, [mode, pieceId, account]);

  return { mode, answers, place, setTier };
}
