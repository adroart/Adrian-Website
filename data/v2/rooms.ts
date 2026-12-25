/**
 * Rooms for "In your room" (backlog 2F.1, spaces.md section 5). Six room
 * types (decided 16 December). Each is a wall of known width with the
 * furniture a work would hang above, all in centimetres, so a work is placed
 * at its true scale whether the wall is drawn or photographed.
 *
 * Today every wall is drawn from these numbers (label RENDER). When Adrian
 * photographs a real wall (creation list C26), or a Codex room render is
 * approved for the preview, it is added as `photo` with two reference points
 * on the wall and the floor line, and the same placement engine
 * (utils/v2/roomScale.ts) hangs the work on it. No code changes per room.
 */

import { ROOM_RENDERS } from './roomRenders';
import { picked } from './roomPicks';

export const ROOM_TYPES = ['living', 'bedroom', 'dining', 'kitchen', 'entrance', 'library', 'loft', 'gallery', 'lounge', 'restaurant', 'boardroom', 'spa', 'meditation', 'ceremony', 'veranda', 'hotelreception', 'retreatreception', 'suite', 'yoga', 'villa', 'privatedining', 'landing', 'clinic', 'tasting', 'hallway', 'office', 'lobby', 'terrace', 'garden', 'teahouse', 'cafe', 'boutique', 'companyreception', 'soundhealing', 'bathroom', 'study'] as const;
export type RoomType = (typeof ROOM_TYPES)[number];

export type FurnitureKind = 'sofa' | 'bed' | 'table' | 'console' | 'desk' | 'bench' | 'plant' | 'door' | 'lamp' | 'chair';

export interface Furniture {
  kind: FurnitureKind;
  /** Centre of the piece of furniture along the wall, from the left edge. */
  xCm: number;
  widthCm: number;
  heightCm: number;
}

export interface RoomPhoto {
  day: string;
  evening?: string;
  kind: 'photograph' | 'render';
  /** Pixel size of the source image. */
  imageW: number;
  imageH: number;
  /** Two points on the wall, at hang height, whose distance apart is known. */
  ref: { aPx: [number, number]; bPx: [number, number]; distanceCm: number };
  /** Image y of the floor line, in source pixels. */
  floorPx: number;
  /** Image x of the wall's left edge, in source pixels (where xCm = 0). */
  wallLeftPx: number;
}

export interface Room {
  /** A room type, or 'own' for a visitor's own wall photo (ruling R17), which never leaves their device. */
  type: RoomType | 'own';
  /** The room's name, as the switch shows it. */
  name: string;
  wallWidthCm: number;
  wallHeightCm: number;
  /** Centre of a hung work above the floor when nothing is below it. Gallery height. */
  hangCentreCm: number;
  furniture: Furniture[];
  photo?: RoomPhoto;
  /** Shown on the v2 preview only (the lobby render, Adrian's pick, 16 December). */
  previewOnly?: boolean;
  /**
   * A tall or grand wall opens with the piece hung this wide, made to order, so the wall reads right at
   * first sight (Adrian, 24 December, of the Villa: "this could be good for bigger pieces. I like the tall
   * wall"). Only when the visitor has not typed a width of their own; smaller if the wall cannot take it.
   */
  opensAtCm?: number;
  /** Indoors or outdoors (Adrian, 16 December: "including outside"). Drawn walls take their palette from it. */
  setting?: 'inside' | 'outside';
}

/** Gallery height: the centre of a work at 150 cm. */
export const GALLERY_CENTRE_CM = 150;

export const ROOMS: Room[] = [
  {
    type: 'living',
    name: 'Living room',
    wallWidthCm: 420,
    wallHeightCm: 270,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: [
      { kind: 'sofa', xCm: 210, widthCm: 230, heightCm: 82 },
      { kind: 'lamp', xCm: 360, widthCm: 40, heightCm: 160 },
      { kind: 'plant', xCm: 50, widthCm: 55, heightCm: 130 },
    ],
  },
  {
    type: 'bedroom',
    name: 'Bedroom',
    wallWidthCm: 380,
    wallHeightCm: 260,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: [
      { kind: 'bed', xCm: 190, widthCm: 180, heightCm: 105 },
      { kind: 'console', xCm: 60, widthCm: 50, heightCm: 55 },
      { kind: 'console', xCm: 320, widthCm: 50, heightCm: 55 },
    ],
  },
  {
    type: 'dining',
    name: 'Dining room',
    wallWidthCm: 400,
    wallHeightCm: 270,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: [
      { kind: 'table', xCm: 200, widthCm: 200, heightCm: 76 },
      { kind: 'chair', xCm: 130, widthCm: 48, heightCm: 90 },
      { kind: 'chair', xCm: 270, widthCm: 48, heightCm: 90 },
    ],
  },
  // Rooms rounds 8 and 9 (24 December 2026): rendered places, measured; on the preview only. The take shown is in roomPicks.ts.
  {
    type: 'kitchen',
    name: 'Kitchen',
    previewOnly: true,
    wallWidthCm: picked('kitchen').ref.distanceCm,
    wallHeightCm: picked('kitchen').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('kitchen').furniture,
  },
  {
    type: 'entrance',
    name: 'Entrance hall',
    previewOnly: true,
    wallWidthCm: picked('entrance').ref.distanceCm,
    wallHeightCm: picked('entrance').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('entrance').furniture,
  },
  {
    type: 'library',
    name: 'Library',
    previewOnly: true,
    wallWidthCm: picked('library').ref.distanceCm,
    wallHeightCm: picked('library').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('library').furniture,
  },
  {
    type: 'loft',
    name: 'Loft',
    previewOnly: true,
    wallWidthCm: picked('loft').ref.distanceCm,
    wallHeightCm: picked('loft').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('loft').furniture,
  },
  {
    type: 'gallery',
    name: 'Private gallery',
    previewOnly: true,
    wallWidthCm: picked('gallery').ref.distanceCm,
    wallHeightCm: picked('gallery').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('gallery').furniture,
  },
  {
    type: 'lounge',
    name: 'Hotel lounge',
    previewOnly: true,
    wallWidthCm: picked('lounge').ref.distanceCm,
    wallHeightCm: picked('lounge').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('lounge').furniture,
  },
  {
    type: 'restaurant',
    name: 'Restaurant',
    previewOnly: true,
    wallWidthCm: picked('restaurant').ref.distanceCm,
    wallHeightCm: picked('restaurant').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('restaurant').furniture,
  },
  {
    type: 'boardroom',
    name: 'Boardroom',
    previewOnly: true,
    wallWidthCm: picked('boardroom').ref.distanceCm,
    wallHeightCm: picked('boardroom').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('boardroom').furniture,
  },
  {
    type: 'spa',
    name: 'Spa',
    previewOnly: true,
    wallWidthCm: picked('spa').ref.distanceCm,
    wallHeightCm: picked('spa').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('spa').furniture,
  },
  {
    type: 'meditation',
    name: 'Meditation room',
    previewOnly: true,
    wallWidthCm: picked('meditation').ref.distanceCm,
    wallHeightCm: picked('meditation').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('meditation').furniture,
  },
  {
    type: 'ceremony',
    name: 'Ceremony hall',
    previewOnly: true,
    wallWidthCm: picked('ceremony').ref.distanceCm,
    wallHeightCm: picked('ceremony').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('ceremony').furniture,
  },
  {
    type: 'veranda',
    name: 'Veranda',
    setting: 'outside',
    previewOnly: true,
    wallWidthCm: picked('veranda').ref.distanceCm,
    wallHeightCm: picked('veranda').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('veranda').furniture,
  },
  {
    type: 'hotelreception',
    name: 'Hotel reception',
    previewOnly: true,
    wallWidthCm: picked('hotelreception').ref.distanceCm,
    wallHeightCm: picked('hotelreception').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('hotelreception').furniture,
  },
  {
    type: 'retreatreception',
    name: 'Retreat reception',
    previewOnly: true,
    wallWidthCm: picked('retreatreception').ref.distanceCm,
    wallHeightCm: picked('retreatreception').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('retreatreception').furniture,
  },
  {
    type: 'suite',
    name: 'Hotel suite',
    previewOnly: true,
    wallWidthCm: picked('suite').ref.distanceCm,
    wallHeightCm: picked('suite').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('suite').furniture,
  },
  {
    type: 'yoga',
    name: 'Yoga studio',
    previewOnly: true,
    wallWidthCm: picked('yoga').ref.distanceCm,
    wallHeightCm: picked('yoga').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('yoga').furniture,
  },
  {
    type: 'villa',
    name: 'Villa',
    opensAtCm: 250,
    previewOnly: true,
    wallWidthCm: picked('villa').ref.distanceCm,
    wallHeightCm: picked('villa').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('villa').furniture,
  },
  {
    type: 'privatedining',
    name: 'Private dining',
    previewOnly: true,
    wallWidthCm: picked('privatedining').ref.distanceCm,
    wallHeightCm: picked('privatedining').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('privatedining').furniture,
  },
  {
    type: 'landing',
    name: 'Stair landing',
    previewOnly: true,
    wallWidthCm: picked('landing').ref.distanceCm,
    wallHeightCm: picked('landing').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('landing').furniture,
  },
  {
    type: 'clinic',
    name: 'Waiting room',
    previewOnly: true,
    wallWidthCm: picked('clinic').ref.distanceCm,
    wallHeightCm: picked('clinic').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('clinic').furniture,
  },
  {
    type: 'tasting',
    name: 'Tasting room',
    previewOnly: true,
    wallWidthCm: picked('tasting').ref.distanceCm,
    wallHeightCm: picked('tasting').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('tasting').furniture,
  },
  {
    type: 'hallway',
    name: 'Hallway',
    wallWidthCm: 300,
    wallHeightCm: 260,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: [
      { kind: 'console', xCm: 150, widthCm: 120, heightCm: 80 },
      { kind: 'door', xCm: 30, widthCm: 50, heightCm: 210 },
    ],
  },
  {
    type: 'office',
    name: 'Office',
    wallWidthCm: 360,
    wallHeightCm: 270,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: [
      { kind: 'desk', xCm: 180, widthCm: 150, heightCm: 75 },
      { kind: 'chair', xCm: 180, widthCm: 55, heightCm: 95 },
      { kind: 'plant', xCm: 320, widthCm: 50, heightCm: 150 },
    ],
  },
  {
    type: 'lobby',
    name: 'Lobby',
    wallWidthCm: 900,
    wallHeightCm: 450,
    hangCentreCm: 170,
    previewOnly: true,
    furniture: [
      { kind: 'bench', xCm: 450, widthCm: 260, heightCm: 45 },
      { kind: 'plant', xCm: 120, widthCm: 80, heightCm: 190 },
      { kind: 'plant', xCm: 780, widthCm: 80, heightCm: 190 },
    ],
  },
  // Outside (Adrian, 16 December 2026: pick from many rooms, "including outside").
  // Rendered and measured in round 10 (R46); drawn from the same numbers off the preview.
  {
    type: 'terrace',
    name: 'Terrace',
    setting: 'outside',
    wallWidthCm: picked('terrace').ref.distanceCm,
    wallHeightCm: picked('terrace').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('terrace').furniture,
  },
  {
    type: 'garden',
    name: 'Garden wall',
    setting: 'outside',
    wallWidthCm: picked('garden').ref.distanceCm,
    wallHeightCm: picked('garden').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('garden').furniture,
  },
  {
    type: 'teahouse',
    name: 'Tea house',
    wallWidthCm: picked('teahouse').ref.distanceCm,
    wallHeightCm: picked('teahouse').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('teahouse').furniture,
  },
  // Rooms round 10 (R46), on the preview only.
  {
    type: 'cafe',
    name: 'Cafe',
    previewOnly: true,
    wallWidthCm: picked('cafe').ref.distanceCm,
    wallHeightCm: picked('cafe').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('cafe').furniture,
  },
  {
    type: 'boutique',
    name: 'Boutique',
    previewOnly: true,
    wallWidthCm: picked('boutique').ref.distanceCm,
    wallHeightCm: picked('boutique').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('boutique').furniture,
  },
  {
    type: 'companyreception',
    name: 'Company reception',
    previewOnly: true,
    wallWidthCm: picked('companyreception').ref.distanceCm,
    wallHeightCm: picked('companyreception').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('companyreception').furniture,
  },
  {
    type: 'soundhealing',
    name: 'Sound healing room',
    previewOnly: true,
    wallWidthCm: picked('soundhealing').ref.distanceCm,
    wallHeightCm: picked('soundhealing').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('soundhealing').furniture,
  },
  {
    type: 'bathroom',
    name: 'Bathroom',
    previewOnly: true,
    wallWidthCm: picked('bathroom').ref.distanceCm,
    wallHeightCm: picked('bathroom').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('bathroom').furniture,
  },
  {
    type: 'study',
    name: 'Study',
    previewOnly: true,
    wallWidthCm: picked('study').ref.distanceCm,
    wallHeightCm: picked('study').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: picked('study').furniture,
  },
];

/** Outdoor rooms draw in garden plaster and leaf instead of interior paint. */
export function isOutside(room: Pick<Room, 'setting'>): boolean {
  return room.setting === 'outside';
}

/**
 * The rooms a visitor can choose. On the preview a room with no real
 * photograph is shown on its Codex render (roomRenders.ts); off the preview it
 * stays a drawn wall until a real photograph exists.
 */
export function roomsFor(preview: boolean, renders: Partial<Record<RoomType, RoomPhoto>> = ROOM_RENDERS): Room[] {
  return ROOMS.filter((r) => preview || !r.previewOnly).map((r) => {
    const photo = r.photo ?? (preview ? renders[r.type] : undefined);
    if (!photo) return r;
    // A picture may crop the wall below its ceiling: hang only within what it shows.
    const scale = Math.hypot(photo.ref.bPx[0] - photo.ref.aPx[0], photo.ref.bPx[1] - photo.ref.aPx[1]) / photo.ref.distanceCm;
    return { ...r, photo, wallHeightCm: Math.min(r.wallHeightCm, Math.floor(photo.floorPx / scale)) };
  });
}

export function roomByType(type: string | null | undefined, preview: boolean, renders?: Partial<Record<RoomType, RoomPhoto>>): Room {
  const list = roomsFor(preview, renders);
  return list.find((r) => r.type === type) ?? list[0];
}
