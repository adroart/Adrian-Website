import assert from 'node:assert/strict';
import test from 'node:test';

import { clampCrop, droppedWallPhoto, droppedWork, isHeic, isWallPhoto, ownRoom, photoPlacement, WORK_DRAG } from '../utils/v2/ownWalls';

test('iPhone HEIC and HEIF count as wall photos, as do JPEG, PNG and WebP (R19)', () => {
  for (const f of [
    { type: 'image/heic', name: 'IMG_0001.HEIC' },
    { type: '', name: 'IMG_0002.heic' },
    { type: 'image/heif', name: 'x' },
    { type: 'image/jpeg', name: 'wall.jpg' },
    { type: 'image/png', name: 'wall.png' },
    { type: 'image/webp', name: 'wall.webp' },
  ]) assert.ok(isWallPhoto(f), f.name);
  assert.ok(isHeic({ type: '', name: 'IMG_0002.HEIC' }));
  assert.ok(!isWallPhoto({ type: 'application/pdf', name: 'plan.pdf' }));
  assert.ok(!isWallPhoto({ type: 'image/svg+xml', name: 'cut.svg' }));
});

test('only a dropped photo file makes a wall, never a dragged piece or text (R19)', () => {
  const file = { type: 'image/jpeg', name: 'IMG.jpg' } as File;
  const files = Object.assign([file], { item: () => file }) as unknown as FileList;
  assert.equal(droppedWallPhoto({ types: ['Files'], files }), file);
  assert.equal(droppedWallPhoto({ types: ['text/plain', 'text/uri-list'], files: [] as unknown as FileList }), null);
  assert.equal(droppedWallPhoto({ types: ['Files'], files: Object.assign([{ type: 'application/pdf', name: 'a.pdf' }]) as unknown as FileList }), null);
  assert.equal(droppedWallPhoto(null), null);
  // A picture of a piece dragged out of a web page carries a file and its address.
  assert.equal(droppedWallPhoto({ types: ['text/uri-list', 'text/html', 'Files'], files }), null);
});

test('a title dragged onto the wall hangs its piece and never makes a wall (R19)', () => {
  const dt = { types: [WORK_DRAG], getData: (t: string) => (t === WORK_DRAG ? 'UL-102' : ''), files: [] as unknown as FileList };
  assert.equal(droppedWork(dt), 'UL-102');
  assert.equal(droppedWallPhoto(dt), null);
  assert.equal(droppedWork({ types: ['Files'], getData: () => '' }), null);
  assert.equal(droppedWork(null), null);
});

test('the wall the photo shows sets the true scale, and the crop always covers the frame', () => {
  const room = ownRoom({ widthCm: 300 });
  assert.equal(room.wallWidthCm, 300);
  assert.equal(room.wallHeightCm, 200);
  assert.equal(room.furniture.length, 0);
  const p = photoPlacement(4032, 3024, clampCrop({ zoom: 2, x: 1, y: 0 }));
  assert.ok(p.widthPct >= 200 && p.heightPct >= 200);
  assert.ok(p.leftPct <= 0 && p.topPct === -0);
  assert.deepEqual(clampCrop({ zoom: 9, x: -1, y: 2 }), { zoom: 3, x: 0, y: 1 });
});
