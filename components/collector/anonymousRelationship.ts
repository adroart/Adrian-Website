/**
 * What an anonymous visitor's piece page should read as, from the public
 * lineage and the public registry record's `held` flag.
 *
 * A lit Begin on a piece someone already holds is the worst wrong frame in the
 * flow, so doubt never produces one. Lineage only exists for activated plates;
 * an identity a keeper holds before its plate is activated answers lineage
 * not_found, and the registry record's `held` says so.
 */
import type { LineageOutcome } from './api';
import type { Relationship } from './PiecePage';

export function deriveAnonymousRelationship(
  lineage: { status: string; data?: LineageOutcome },
  held: boolean | undefined,
): Relationship {
  if (lineage.status === 'loading') return 'loading';
  if (lineage.status === 'failed') return 'registered';
  const outcome = lineage.data;
  if (!outcome) return 'registered';
  if (outcome.kind === 'ok') {
    const claimed = outcome.events.some(
      event => event.eventType === 'first_bound' || event.eventType === 'transferred',
    );
    return claimed ? 'registered' : 'unclaimed';
  }
  if (outcome.kind === 'not_found') return held === true ? 'registered' : 'unclaimed';
  if (outcome.kind === 'dark') return 'unclaimed';
  return 'registered';
}
