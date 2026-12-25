/**
 * The door's answers and its sending, apart from how it looks, so the look can
 * change without touching this (Adrian, 16 December: build the machinery, keep
 * the taste swappable).
 *
 * The door is for a piece that may not be on file at all (Adrian, 16 December:
 * "most likely won't be one of these squares that are in the store already.
 * They will be new things."). So nothing here picks from the catalogue: the
 * person shows their own piece, in their own photographs and words, and Adrian
 * welcomes it into the registry from the studio. A piece page may still open
 * the door with its id, which only saves Adrian a step.
 */

export const DOOR_PHOTO_MAX = 4;
export const DOOR_PHOTO_MAX_BYTES = 8 * 1024 * 1024;
/** Longest side a photograph is sent at. Phones take far more than Adrian needs. */
export const DOOR_PHOTO_EDGE = 2400;

export interface DoorAnswers {
  /** a catalogue id when the door was opened from a piece page, else '' */
  artworkId: string;
  pieceTitle: string;
  pieceSize: string;
  cameWhen: string;
  cameWhere: string;
  livesCity: string;
  story: string;
  name: string;
  email: string;
  photos: File[];
  /** show the photograph, when and where, and the story on the globe (G83); off unless they say so */
  show: boolean;
  /** the hidden field a person never fills */
  website: string;
}

export const EMPTY_ANSWERS: DoorAnswers = {
  artworkId: '', pieceTitle: '', pieceSize: '', cameWhen: '', cameWhere: '', livesCity: '',
  story: '', name: '', email: '', photos: [], show: false, website: '',
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * What the door needs before it can send: a way to write back, a name, and
 * something that shows the piece (a photograph, what they call it, or their
 * story). Everything else may stay empty.
 */
export type DoorGap = 'name' | 'email' | 'piece' | 'photo_too_large' | 'too_many_photos' | null;

export function doorGap(a: DoorAnswers): DoorGap {
  if (a.photos.length > DOOR_PHOTO_MAX) return 'too_many_photos';
  if (a.photos.some((p) => p.size > DOOR_PHOTO_MAX_BYTES)) return 'photo_too_large';
  if (!a.artworkId && a.photos.length === 0 && !a.pieceTitle.trim() && !a.story.trim()) return 'piece';
  if (!a.name.trim() || a.name.trim().length > 200) return 'name';
  if (!EMAIL.test(a.email.trim())) return 'email';
  return null;
}

export const canSend = (a: DoorAnswers): boolean => doorGap(a) === null;

/** The form the server reads (functions/api/caretaker-door.js). */
export function doorFormData(a: DoorAnswers): FormData {
  const form = new FormData();
  if (a.artworkId) form.set('artworkId', a.artworkId);
  form.set('pieceTitle', a.pieceTitle.trim());
  form.set('pieceSize', a.pieceSize.trim());
  form.set('cameWhen', a.cameWhen.trim());
  form.set('cameWhere', a.cameWhere.trim());
  form.set('livesCity', a.livesCity.trim());
  form.set('story', a.story.trim());
  form.set('name', a.name.trim());
  form.set('email', a.email.trim());
  if (a.show) form.set('show', 'yes');
  form.set('website', a.website);
  for (const photo of a.photos.slice(0, DOOR_PHOTO_MAX)) form.append('photo', photo, photo.name || 'photo.jpg');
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

/** Add photographs, keeping at most four, never the same file twice. */
export function addPhotos(current: readonly File[], incoming: readonly File[]): File[] {
  const key = (f: File) => `${f.name}:${f.size}:${f.lastModified}`;
  const seen = new Set(current.map(key));
  const next = [...current];
  for (const file of incoming) {
    if (next.length >= DOOR_PHOTO_MAX) break;
    if (!file.type.startsWith('image/') || seen.has(key(file))) continue;
    seen.add(key(file));
    next.push(file);
  }
  return next;
}

/**
 * Shrink a photograph to DOOR_PHOTO_EDGE on its longest side, as a JPEG.
 * Every photograph is drawn afresh, small ones too, because a phone writes where
 * it was taken into the file and drawing leaves that behind. Returns the
 * original only when the browser cannot draw it; the server never shows a
 * photograph that still carries such details (legacyPieces.js).
 */
export async function shrinkPhoto(file: File): Promise<File> {
  if (typeof document === 'undefined' || typeof createImageBitmap !== 'function') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, DOOR_PHOTO_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    if (!blob) return file;
    const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
    return new File([blob], name, { type: 'image/jpeg', lastModified: file.lastModified });
  } catch {
    return file;
  }
}
