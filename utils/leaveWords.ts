import { WALL_ERRORS } from './pieceWall';
import { guestToken } from './fireGuest';

type FetchAuthed = (input: string, init?: RequestInit) => Promise<Response>;

/** Leaves words with a piece, or answers someone, with or without an account. Null when it went, else what to say. */
export async function leaveWords(fetchAuthed: FetchAuthed, { book, body, name, parentId, here, signedIn }: {
  /** the wall or fire the words go to */
  book: string; body: string; name?: string; parentId?: string; here: boolean; signedIn: boolean;
}): Promise<string | null> {
  const guest = signedIn ? null : guestToken();
  const response = await fetchAuthed(`/api/wall/${encodeURIComponent(book)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(guest ? { 'X-Fire-Guest': guest } : {}) },
    body: JSON.stringify({
      action: signedIn ? 'post' : 'guest-post', body, here,
      ...(parentId ? { parentId } : {}),
      ...(!signedIn && name?.trim() ? { name: name.trim() } : {}),
    }),
  }).catch(() => null);
  if (response?.ok) return null;
  const code = await response?.json().then((b: { error?: string }) => b.error ?? '').catch(() => '');
  return WALL_ERRORS[code ?? ''] ?? 'Something went wrong. Try again in a moment.';
}
