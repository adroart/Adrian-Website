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
import { round8 } from './roomRenders8';

export const ROOM_TYPES = ['living', 'bedroom', 'dining', 'kitchen', 'entrance', 'library', 'loft', 'gallery', 'lounge', 'restaurant', 'boardroom', 'spa', 'meditation', 'ceremony', 'veranda', 'hallway', 'office', 'lobby', 'terrace', 'garden', 'teahouse'] as const;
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
  // Rooms round 8 (24 December 2026): rendered places, measured; on the preview only. The take shown is ROUND_8_PICKS.
  {
    type: 'kitchen',
    name: 'Kitchen',
    previewOnly: true,
    wallWidthCm: round8('kitchen').ref.distanceCm,
    wallHeightCm: round8('kitchen').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: round8('kitchen').furniture,
  },
  {
    type: 'entrance',
    name: 'Entrance hall',
    previewOnly: true,
    wallWidthCm: round8('entrance').ref.distanceCm,
    wallHeightCm: round8('entrance').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: round8('entrance').furniture,
  },
  {
    type: 'library',
    name: 'Library',
    previewOnly: true,
    wallWidthCm: round8('library').ref.distanceCm,
    wallHeightCm: round8('library').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: round8('library').furniture,
  },
  {
    type: 'loft',
    name: 'Loft',
    previewOnly: true,
    wallWidthCm: round8('loft').ref.distanceCm,
    wallHeightCm: round8('loft').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: round8('loft').furniture,
  },
  {
    type: 'gallery',
    name: 'Private gallery',
    previewOnly: true,
    wallWidthCm: round8('gallery').ref.distanceCm,
    wallHeightCm: round8('gallery').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: round8('gallery').furniture,
  },
  {
    type: 'lounge',
    name: 'Hotel lounge',
    previewOnly: true,
    wallWidthCm: round8('lounge').ref.distanceCm,
    wallHeightCm: round8('lounge').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: round8('lounge').furniture,
  },
  {
    type: 'restaurant',
    name: 'Restaurant',
    previewOnly: true,
    wallWidthCm: round8('restaurant').ref.distanceCm,
    wallHeightCm: round8('restaurant').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: round8('restaurant').furniture,
  },
  {
    type: 'boardroom',
    name: 'Boardroom',
    previewOnly: true,
    wallWidthCm: round8('boardroom').ref.distanceCm,
    wallHeightCm: round8('boardroom').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: round8('boardroom').furniture,
  },
  {
    type: 'spa',
    name: 'Spa',
    previewOnly: true,
    wallWidthCm: round8('spa').ref.distanceCm,
    wallHeightCm: round8('spa').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: round8('spa').furniture,
  },
  {
    type: 'meditation',
    name: 'Meditation room',
    previewOnly: true,
    wallWidthCm: round8('meditation').ref.distanceCm,
    wallHeightCm: round8('meditation').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: round8('meditation').furniture,
  },
  {
    type: 'ceremony',
    name: 'Ceremony hall',
    previewOnly: true,
    wallWidthCm: round8('ceremony').ref.distanceCm,
    wallHeightCm: round8('ceremony').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: round8('ceremony').furniture,
  },
  {
    type: 'veranda',
    name: 'Veranda',
    setting: 'outside',
    previewOnly: true,
    wallWidthCm: round8('veranda').ref.distanceCm,
    wallHeightCm: round8('veranda').wallHeightCm,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: round8('veranda').furniture,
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
  {
    type: 'terrace',
    name: 'Terrace',
    setting: 'outside',
    wallWidthCm: 500,
    wallHeightCm: 300,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: [
      // As measured on the round 7 render.
      { kind: 'bench', xCm: 250, widthCm: 220, heightCm: 45 },
    ],
  },
  {
    type: 'garden',
    name: 'Garden wall',
    setting: 'outside',
    wallWidthCm: 600,
    wallHeightCm: 260,
    hangCentreCm: GALLERY_CENTRE_CM,
    furniture: [
      // As measured on the round 7 render: planting 90 wide, up to 120 high, at each end.
      { kind: 'plant', xCm: 45, widthCm: 90, heightCm: 120 },
      { kind: 'plant', xCm: 555, widthCm: 90, heightCm: 120 },
    ],
  },
  {
    type: 'teahouse',
    name: 'Tea house',
    wallWidthCm: 360,
    wallHeightCm: 250,
    hangCentreCm: 135,
    furniture: [
      { kind: 'table', xCm: 180, widthCm: 140, heightCm: 35 },
    ],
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
