/**
 * A visitor's own walls (ruling R17): a photo of their space, kept on their
 * device only, in IndexedDB. Nothing here is sent to a server or written to a
 * log. Each wall keeps how the visitor moved and cropped it, and the width
 * the picture shows, so a piece hangs on it at true size.
 */

import { GALLERY_CENTRE_CM, type Room } from '../../data/v2/rooms';

export interface OwnCrop {
  /** Zoom, 1 shows the whole photo across the frame, up to MAX_ZOOM. */
  zoom: number;
  /** Where the frame sits on the photo, 0 to 1 on each axis (0.5 is centred). */
  x: number;
  y: number;
}

export interface OwnWall {
  id: string;
  /** The photo, scaled down on the device to at most MAX_SIDE pixels. */
  blob: Blob;
  imageW: number;
  imageH: number;
  /** The width of wall the framed picture shows, in centimetres. */
  widthCm: number;
  crop: OwnCrop;
  savedAt: number;
}

export const OWN_ROOM = 'own';
export const MAX_ZOOM = 3;
export const MAX_SIDE = 1800;
export const MAX_WALLS = 6;
export const DEFAULT_WIDTH_CM = 300;
/** The frame for an own wall is 3 by 2, like a phone photo turned sideways. */
export const OWN_ASPECT = 2 / 3;

export const DEFAULT_CROP: OwnCrop = { zoom: 1, x: 0.5, y: 0.5 };

export function clampCrop(c: OwnCrop): OwnCrop {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, c.zoom));
  return { zoom, x: Math.min(1, Math.max(0, c.x)), y: Math.min(1, Math.max(0, c.y)) };
}

export function clampWidth(cm: number): number {
  return Number.isFinite(cm) ? Math.round(Math.min(2000, Math.max(60, cm))) : DEFAULT_WIDTH_CM;
}

/**
 * The wall as a room for the placement engine: no furniture, the frame is
 * the wall, a work hangs with its centre at gallery height or the middle of
 * the frame when the frame is lower than that.
 */
export function ownRoom(wall: Pick<OwnWall, 'widthCm'>): Room {
  const wallWidthCm = clampWidth(wall.widthCm);
  const wallHeightCm = Math.round(wallWidthCm * OWN_ASPECT);
  return {
    type: OWN_ROOM,
    name: 'Your wall',
    wallWidthCm,
    wallHeightCm,
    hangCentreCm: Math.min(GALLERY_CENTRE_CM, wallHeightCm / 2),
    furniture: [],
  };
}

/**
 * Where the photo sits in the frame, as CSS percentages of the frame. The
 * photo always covers the frame; zoom crops in, x and y pick which part.
 */
export function photoPlacement(imageW: number, imageH: number, crop: OwnCrop) {
  const c = clampCrop(crop);
  const frameRatio = OWN_ASPECT;
  const imgRatio = imageH / imageW;
  // At zoom 1 the photo covers the frame exactly on its tighter side.
  const base = imgRatio >= frameRatio ? { w: 1, h: imgRatio / frameRatio } : { w: frameRatio / imgRatio, h: 1 };
  const w = base.w * c.zoom;
  const h = base.h * c.zoom;
  return { widthPct: w * 100, heightPct: h * 100, leftPct: -(w - 1) * c.x * 100, topPct: -(h - 1) * c.y * 100, spanX: w - 1, spanY: h - 1 };
}

const DB = 'v2-own-walls';
const STORE = 'walls';

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | null> {
  return open().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) return resolve(null);
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(req ? (req.result as T) : null);
        tx.onerror = () => resolve(null);
      }),
  );
}

export async function listWalls(): Promise<OwnWall[]> {
  const all = (await run<OwnWall[]>('readonly', (s) => s.getAll() as IDBRequest<OwnWall[]>)) ?? [];
  return all.sort((a, b) => b.savedAt - a.savedAt);
}

export async function putWall(wall: OwnWall): Promise<void> {
  await run('readwrite', (s) => s.put(wall));
  const all = await listWalls();
  for (const old of all.slice(MAX_WALLS)) await forgetWall(old.id);
}

export async function forgetWall(id: string): Promise<void> {
  await run('readwrite', (s) => s.delete(id));
}

/** Photos a wall can come from: JPEG, PNG, WebP, and an iPhone's HEIC or HEIF (ruling R19). */
export function isWallPhoto(file: Pick<File, 'type' | 'name'>): boolean {
  return /^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type) || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
}

export function isHeic(file: Pick<File, 'type' | 'name'>): boolean {
  return /^image\/hei[cf]$/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
}

/**
 * Only a real photo file dropped from the computer makes a wall. A piece
 * dragged along the wall, a link or text never does (Adrian, 09:41: "this is
 * not creating a room. This is moving the art onto the wall").
 */
export function droppedWallPhoto(dt: Pick<DataTransfer, 'types' | 'files'> | null): File | null {
  const types = Array.from(dt?.types ?? []);
  // A picture dragged out of a web page can carry a file too, but it also carries its address.
  if (!dt || !types.includes('Files') || types.includes('text/uri-list') || types.includes('text/html')) return null;
  const file = dt.files?.[0];
  return file && isWallPhoto(file) ? file : null;
}

/** The kind of drag a title from the Art list carries: its work id. */
export const WORK_DRAG = 'application/x-adrian-work';

/** The piece dragged from the Art list, to hang on the wall. */
export function droppedWork(dt: Pick<DataTransfer, 'types' | 'getData'> | null): string | null {
  if (!dt || !Array.from(dt.types ?? []).includes(WORK_DRAG)) return null;
  return dt.getData(WORK_DRAG) || null;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = src;
  });
}

/**
 * Decode a photo on the device. Safari reads HEIC itself; elsewhere the HEIC
 * is converted to JPEG in the browser (heic2any, loaded only when needed).
 */
export async function decodePhoto(file: File): Promise<{ img: HTMLImageElement; url: string }> {
  const url = URL.createObjectURL(file);
  try {
    return { img: await loadImage(url), url };
  } catch (e) {
    URL.revokeObjectURL(url);
    if (!isHeic(file)) throw e;
    const { default: heic2any } = await import('heic2any');
    const out = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.9 });
    const jpeg = Array.isArray(out) ? out[0] : out;
    const jurl = URL.createObjectURL(jpeg);
    return { img: await loadImage(jurl), url: jurl };
  }
}

/** Read a chosen photo, scale it down on the device, and keep it as a new wall. */
export async function wallFromFile(file: File): Promise<OwnWall | null> {
  if (!isWallPhoto(file)) return null;
  let url = '';
  try {
    const decoded = await decodePhoto(file);
    url = decoded.url;
    const img = decoded.img;
    const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * k));
    const h = Math.max(1, Math.round(img.naturalHeight * k));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d')?.drawImage(img, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
    if (!blob) return null;
    const id = `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const wall: OwnWall = { id, blob, imageW: w, imageH: h, widthCm: DEFAULT_WIDTH_CM, crop: DEFAULT_CROP, savedAt: Date.now() };
    await putWall(wall);
    return wall;
  } catch {
    return null;
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
}
