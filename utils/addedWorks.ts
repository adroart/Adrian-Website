/**
 * Works Adrian adds himself, in Studio, without anyone changing the site's files.
 *
 * The catalogue in data/mockData.ts is compiled into the site. A work added in
 * Studio (/admin/new-work) is kept as one entry in the registry's private
 * storage instead (functions/api/_lib/addedWorks.js), and joins the catalogue
 * when a page or a function starts: the browser reads it from the small script
 * at /api/added-works, the functions read it in functions/api/_middleware.js.
 * From there it is a work like any other. A work that is also in the compiled
 * catalogue is always taken from there.
 *
 * Pure: the browser, the functions and the tests share it.
 */
import type { Artwork, SizeVariant } from '../types';
import { slugifyTitle } from './pieceSlug.ts';

export type AddedFamily = 'mandala' | 'light-codes' | 'signature' | 'object';

/** Universal Language is not here: its sixty-four are complete. */
export const ADDED_FAMILIES: Record<AddedFamily, { label: string; prefix: string; category: string; series?: string }> = {
  mandala: { label: 'Mandala', prefix: 'MAN', category: 'Multidimensional Art', series: 'Mandala' },
  'light-codes': { label: 'Light Code', prefix: 'LC', category: 'Multidimensional Art', series: 'Light Codes' },
  signature: { label: 'Signature piece', prefix: 'SIG', category: 'Multidimensional Art' },
  object: { label: 'Object', prefix: 'OBJ', category: 'Objects' },
};

export interface AddedPhoto {
  /** Names the stored files. Made once, never reused for another picture. */
  id: string;
  /** The picture's own shape, so nobody has to stretch it. */
  w: number;
  h: number;
}

export interface AddedSize { widthCm: number; heightCm: number; price: number | null }

export interface AddedWork {
  id: string;
  title: string;
  family: AddedFamily;
  /** The first is the main one. */
  photos: AddedPhoto[];
  sizes: AddedSize[];
  /** 'order': made for whoever asks. 'finished': the one piece exists. */
  made: 'order' | 'finished';
  material: string;
  year: string;
  light: boolean;
  /** His own words, or nothing. */
  words: string;
  shown: boolean;
  createdAt: string;
  updatedAt: string;
}

export const ADDED_PHOTO_WIDTHS = [400, 900, 1600, 2400] as const;
export const ADDED_PHOTO_BASE = '/api/added-works/photo/';
export const ADDED_PHOTOS_MAX = 8;
export const ADDED_SIZES_MAX = 6;
const PHOTO_ID = /^[0-9a-f]{32}$/;
const SQUARE_FAMILIES: readonly AddedFamily[] = ['mandala', 'light-codes'];

export const isAddedPhotoId = (value: unknown): value is string => typeof value === 'string' && PHOTO_ID.test(value);
export const isAddedPhotoKey = (key: string): boolean => key.startsWith(ADDED_PHOTO_BASE);

/** The stored picture nearest above the width asked for, or the largest there is. */
export function addedPhotoPath(key: string, w?: number): string {
  const width = ADDED_PHOTO_WIDTHS.find((one) => w !== undefined && one >= w) ?? ADDED_PHOTO_WIDTHS[ADDED_PHOTO_WIDTHS.length - 1];
  return `${key}/${width}.jpg`;
}

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

function cleanSide(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(value || Number.NaN);
  return Number.isFinite(n) && n >= 1 && n <= 2000 ? Math.round(n * 10) / 10 : null;
}

/** What Studio sent, checked and put in one shape. Dates and `shown` are the server's to say. */
export function cleanAddedWork(input: unknown): { value: Omit<AddedWork, 'shown' | 'createdAt' | 'updatedAt'> } | { error: string } {
  if (!input || typeof input !== 'object') return { error: 'invalid_work' };
  const raw = input as Record<string, unknown>;
  const title = text(raw.title, 120);
  if (!title || !slugifyTitle(title)) return { error: 'title_needed' };
  const family = raw.family as AddedFamily;
  if (typeof raw.family !== 'string' || !Object.hasOwn(ADDED_FAMILIES, raw.family)) return { error: 'family_needed' };
  const id = text(raw.id, 12).toUpperCase();
  // A work named in the registry first may carry a prefix of its own.
  if (!/^[A-Z]{2,3}-[0-9]{3}$/.test(id) || id.startsWith('AR-') || id.startsWith('UL-')) return { error: 'invalid_number' };

  if (!Array.isArray(raw.photos) || raw.photos.length > ADDED_PHOTOS_MAX) return { error: 'invalid_photos' };
  const photos: AddedPhoto[] = [];
  for (const one of raw.photos as Record<string, unknown>[]) {
    const w = Math.round(Number(one?.w));
    const h = Math.round(Number(one?.h));
    if (!isAddedPhotoId(one?.id) || !(w > 0) || !(h > 0) || photos.some((p) => p.id === one.id)) return { error: 'invalid_photos' };
    photos.push({ id: one.id as string, w, h });
  }

  if (!Array.isArray(raw.sizes) || raw.sizes.length > ADDED_SIZES_MAX) return { error: 'invalid_size' };
  const sizes: AddedSize[] = [];
  for (const one of raw.sizes as Record<string, unknown>[]) {
    const widthCm = cleanSide(one?.widthCm);
    const heightCm = cleanSide(one?.heightCm);
    if (widthCm === null || heightCm === null) return { error: 'invalid_size' };
    const asked = one.price === null || one.price === undefined || one.price === '' ? null : Number(one.price);
    if (asked !== null && !(Number.isInteger(asked) && asked > 0 && asked <= 1_000_000)) return { error: 'invalid_price' };
    if (sizes.some((s) => s.widthCm === widthCm && s.heightCm === heightCm)) return { error: 'size_twice' };
    sizes.push({ widthCm, heightCm, price: asked });
  }
  sizes.sort((a, b) => Math.max(a.widthCm, a.heightCm) - Math.max(b.widthCm, b.heightCm));

  const year = text(raw.year, 4);
  if (year && !/^(19|20)[0-9]{2}$/.test(year)) return { error: 'invalid_year' };
  return {
    value: {
      id, title, family, photos, sizes, year,
      made: raw.made === 'finished' ? 'finished' : 'order',
      material: text(raw.material, 200),
      light: raw.light === true,
      words: text(raw.words, 6000),
    },
  };
}

/** What is still needed before a work can be shown. */
export function missingToShow(work: Pick<AddedWork, 'photos' | 'sizes' | 'year'>): Array<'photo' | 'size' | 'year'> {
  const missing: Array<'photo' | 'size' | 'year'> = [];
  if (!work.photos.length) missing.push('photo');
  if (!work.sizes.length) missing.push('size');
  if (!work.year) missing.push('year');
  return missing;
}

const inches = (cm: number) => String(Math.round((cm / 2.54) * 10) / 10);

/** "58 cm" for a square or round piece, else "71 cm x 58 cm", width first. */
export function addedSizeLabel(size: Pick<AddedSize, 'widthCm' | 'heightCm'>): string {
  return size.widthCm === size.heightCm ? `${size.widthCm} cm` : `${size.widthCm} cm x ${size.heightCm} cm`;
}

function dimensionsLine(size: AddedSize): string {
  return size.widthCm === size.heightCm
    ? `${inches(size.widthCm)} in (${size.widthCm} cm)`
    : `${inches(size.widthCm)} x ${inches(size.heightCm)} in (${addedSizeLabel(size)})`;
}

/** The work in the shape the whole site already knows. */
export function toArtwork(work: AddedWork): Artwork {
  const family = ADDED_FAMILIES[work.family];
  const keys = work.photos.map((p) => `${ADDED_PHOTO_BASE}${p.id}`);
  const largest = work.sizes[work.sizes.length - 1];
  const prices = work.sizes.map((s) => s.price).filter((p): p is number => p !== null);
  // The work's own price stands in for a size without one, so it is given only when every size has its price;
  // otherwise a size without a price reads "price on request", never another size's number.
  const variants = work.sizes.length > 1
    ? work.sizes.map((s) => ({
      size: addedSizeLabel(s),
      ...(s.price !== null ? { price: s.price } : {}),
      availability: work.made === 'order' ? 'MADE_TO_ORDER' : 'IN_STOCK',
    }) as SizeVariant)
    : undefined;
  return {
    id: work.id,
    title: work.title,
    category: family.category,
    ...(family.series ? { series: family.series } : {}),
    coverImage: keys[0] ?? '',
    images: keys.slice(1),
    description: work.words,
    year: work.year,
    dimensions: largest ? dimensionsLine(largest) : '',
    material: work.material,
    availability: work.made === 'order' ? 'MADE_TO_ORDER' : 'READY_TO_SHIP',
    ...(prices.length && prices.length === work.sizes.length ? { price: Math.min(...prices) } : {}),
    featured: false,
    ...(variants ? { sizeVariants: variants } : {}),
    ...(work.light ? { illuminated: true } : {}),
    ...(work.family === 'signature' ? { isSignaturePiece: true } : {}),
  };
}

/** Rooms and the great wall fill a piece's measured box with its photograph, so the two shapes should agree. */
export function shapeDiffers(photo: AddedPhoto | undefined, size: AddedSize | undefined): boolean {
  if (!photo || !size) return false;
  const ratio = (photo.w / photo.h) / (size.widthCm / size.heightCm);
  return ratio > 1.12 || ratio < 1 / 1.12;
}

export const isSquareFamily = (family: AddedFamily): boolean => SQUARE_FAMILIES.includes(family);

/** Which entries of a catalogue array came from Studio. */
const joined = new WeakMap<Artwork[], Set<Artwork>>();

/**
 * Put the added works into the catalogue, replacing those put there before.
 * The array itself changes, so everything that holds it sees them. Anything
 * broken is left out: one bad entry can never take the catalogue down.
 */
export function joinCatalogue(catalogue: Artwork[], works: unknown): void {
  const before = joined.get(catalogue);
  if (before?.size) {
    const kept = catalogue.filter((art) => !before.has(art));
    catalogue.length = 0;
    catalogue.push(...kept);
  }
  const now = new Set<Artwork>();
  joined.set(catalogue, now);
  if (!Array.isArray(works)) return;
  const ids = new Set(catalogue.map((art) => art.id));
  const slugs = new Set(catalogue.map((art) => slugifyTitle(art.title)));
  for (const work of works) {
    const checked = cleanAddedWork(work);
    if ('error' in checked || missingToShow(checked.value).length) continue;
    const slug = slugifyTitle(checked.value.title);
    if (ids.has(checked.value.id) || slugs.has(slug)) continue;
    const art = toArtwork({ ...checked.value, shown: true, createdAt: '', updatedAt: '' });
    ids.add(art.id);
    slugs.add(slug);
    now.add(art);
    catalogue.push(art);
  }
}

/** True for a work that is in the compiled catalogue, not added in Studio. */
export function isCompiled(catalogue: Artwork[], art: Artwork): boolean {
  return !joined.get(catalogue)?.has(art);
}

/* Trying a work's page before anyone else can see it: Studio leaves the draft in this browser and opens the page. */
export const PREVIEW_KEY = 'studio-work-preview';
export const PREVIEW_PARAM = 'studio-preview';

/** The draft Studio just opened, when this page was opened to try it. */
export function previewedWork(): AddedWork | null {
  if (typeof window === 'undefined') return null;
  try {
    const asked = new URLSearchParams(window.location.search).get(PREVIEW_PARAM);
    const work = asked ? JSON.parse(window.localStorage.getItem(PREVIEW_KEY) ?? 'null') : null;
    return work?.id === asked ? work : null;
  } catch {
    return null;
  }
}
