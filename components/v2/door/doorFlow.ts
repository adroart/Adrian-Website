/**
 * The door's steps and its sending, apart from how it looks, so the look can
 * change without touching this (Adrian, 16 December: build the machinery, keep
 * the taste swappable). One question per screen: no setup screen ever scrolls
 * (canon/rulings.md G14).
 */
export type DoorStepKey = 'piece' | 'when' | 'where' | 'story' | 'photo' | 'name' | 'email' | 'review';

export const DOOR_STEPS: readonly DoorStepKey[] = ['piece', 'when', 'where', 'story', 'photo', 'name', 'email', 'review'];

/** Steps a person may leave empty. */
export const OPTIONAL_STEPS: ReadonlySet<DoorStepKey> = new Set(['when', 'where', 'story', 'photo']);

export const DOOR_PHOTO_MAX_BYTES = 8 * 1024 * 1024;

export interface DoorAnswers {
  artworkId: string;
  cameWhen: string;
  cameWhere: string;
  story: string;
  name: string;
  email: string;
  photo: File | null;
  /** the hidden field a person never fills */
  website: string;
}

export const EMPTY_ANSWERS: DoorAnswers = {
  artworkId: '', cameWhen: '', cameWhere: '', story: '', name: '', email: '', photo: null, website: '',
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function stepIsAnswered(step: DoorStepKey, a: DoorAnswers): boolean {
  switch (step) {
    case 'piece': return a.artworkId.length > 0;
    case 'name': return a.name.trim().length > 0 && a.name.trim().length <= 200;
    case 'email': return EMAIL.test(a.email.trim());
    case 'photo': return !a.photo || a.photo.size <= DOOR_PHOTO_MAX_BYTES;
    case 'when': return a.cameWhen.trim().length <= 200;
    case 'where': return a.cameWhere.trim().length <= 200;
    case 'story': return a.story.trim().length <= 4000;
    default: return true;
  }
}

export function canAdvance(step: DoorStepKey, a: DoorAnswers): boolean {
  return stepIsAnswered(step, a);
}

/** The form the server reads (functions/api/caretaker-door.js). */
export function doorFormData(a: DoorAnswers): FormData {
  const form = new FormData();
  form.set('artworkId', a.artworkId);
  form.set('name', a.name.trim());
  form.set('email', a.email.trim());
  form.set('cameWhen', a.cameWhen.trim());
  form.set('cameWhere', a.cameWhere.trim());
  form.set('story', a.story.trim());
  form.set('website', a.website);
  if (a.photo) form.set('photo', a.photo, a.photo.name || 'photo');
  return form;
}

export type DoorSendResult = 'sent' | 'too_large' | 'failed';

export async function sendDoor(a: DoorAnswers, fetcher: typeof fetch = fetch): Promise<DoorSendResult> {
  try {
    const response = await fetcher('/api/caretaker-door', { method: 'POST', body: doorFormData(a) });
    if (response.status === 413) return 'too_large';
    return response.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}

/** Pieces a person can choose from: every catalogue work with a photograph, searchable by title. */
export function filterPieces<T extends { id: string; title: string; coverImage?: string }>(works: readonly T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  const withPhoto = works.filter((w) => Boolean(w.coverImage));
  return q ? withPhoto.filter((w) => w.title.toLowerCase().includes(q) || w.id.toLowerCase() === q) : withPhoto;
}
