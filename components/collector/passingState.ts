import type { CaretakerPassing } from './api';

export type PassingResultState = 'accepted' | 'cancelled' | 'declined' | 'expired' | 'error';

/**
 * What the receiver's result screen says for a passing that is no longer
 * pending. A declined passing is its own state: it used to fall through to
 * 'expired' and read "The passing has expired".
 */
export function passingResultState(status: CaretakerPassing['status']): PassingResultState {
  if (status === 'accepted') return 'accepted';
  if (status === 'cancelled') return 'cancelled';
  if (status === 'declined') return 'declined';
  return 'expired';
}
