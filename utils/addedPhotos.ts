/**
 * A photograph chosen in Studio, made ready for the site in the browser: the
 * sizes the pages ask for, in the picture's own shape, never made larger than
 * it is. The camera's own notes (where it was taken) stay out of every size.
 */
import { ADDED_PHOTO_WIDTHS, type AddedPhoto } from './addedWorks';
import { decodePhoto, isWallPhoto } from './v2/ownWalls';

/** Pages show pictures wide; this keeps a very tall one from becoming enormous. */
const TALLEST = 3600;

async function jpegOf(image: HTMLImageElement, width: number): Promise<Blob> {
  const { naturalWidth, naturalHeight } = image;
  const scale = Math.min(1, width / naturalWidth, TALLEST / naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(naturalHeight * scale));
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('photo_unreadable');
  pen.imageSmoothingQuality = 'high';
  // A picture with a see-through ground stands on white, not on black.
  pen.fillStyle = 'white';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => { canvas.toBlob(resolve, 'image/jpeg', 0.88); });
  if (!blob) throw new Error('photo_unreadable');
  return blob;
}

async function send(id: string, size: string, body: Blob): Promise<void> {
  const response = await fetch(`/api/admin/added-works/photo?id=${id}&size=${size}`, { method: 'POST', credentials: 'include', body });
  if (response.ok) return;
  const data = await response.json().catch(() => ({}));
  throw new Error(typeof data?.error === 'string' ? data.error : 'photo_not_sent');
}

export async function addPhoto(file: File): Promise<AddedPhoto> {
  if (!isWallPhoto(file)) throw new Error('not_a_photo');
  const decoded = await decodePhoto(file).catch(() => { throw new Error('photo_unreadable'); });
  try {
    const { img } = decoded;
    const id = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
    for (const width of ADDED_PHOTO_WIDTHS) await send(id, String(width), await jpegOf(img, width));
    await send(id, 'original', file);
    return { id, w: img.naturalWidth, h: img.naturalHeight };
  } finally {
    URL.revokeObjectURL(decoded.url);
  }
}
