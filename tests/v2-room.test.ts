import { ROOM_RENDERS } from '../data/v2/roomRenders';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { ROOMS, ROOM_TYPES, roomByType, roomsFor, type Room } from '../data/v2/rooms';
import { CLEARANCE_CM, clampX, EDGE_CM, fitsWall, frameHeightPx, hangWork, pxPerCm, validSizes, workBoxPx } from '../utils/v2/roomScale';
import {
  CARD_W_MM, fromCardWidth, loadCalibration, mmToPx, NOMINAL_PX_PER_MM, saveCalibration, sizeLabel, STORAGE_KEY, trueSizeCrop,
} from '../utils/v2/trueSize';

const living = ROOMS.find((r) => r.type === 'living')!;

function memoryStore() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

describe('v2 rooms (backlog 2F.1)', () => {
  it('has the six room types, each once, all furniture on the wall', () => {
    assert.deepEqual(ROOMS.map((r) => r.type), [...ROOM_TYPES]);
    for (const r of ROOMS) {
      for (const f of r.furniture) {
        assert.ok(f.xCm - f.widthCm / 2 >= 0 && f.xCm + f.widthCm / 2 <= r.wallWidthCm, `${r.type} ${f.kind} off the wall`);
        assert.ok(f.heightCm < r.wallHeightCm);
      }
    }
  });

  it('keeps the lobby on the preview only', () => {
    assert.ok(!roomsFor(false).some((r) => r.type === 'lobby'));
    assert.ok(roomsFor(true).some((r) => r.type === 'lobby'));
    assert.equal(roomByType('lobby', false).type, 'living');
    assert.equal(roomByType('nope', true).type, 'living');
  });

  it('shows the Codex room renders on the preview only, and a real photograph always wins', () => {
    // Every room that has a Codex render shows it on the preview; the newer outside rooms stay drawn until theirs arrive.
    assert.ok(roomsFor(true).every((r) => (ROOM_RENDERS[r.type] ? r.photo?.kind === 'render' : !r.photo)));
    assert.ok(roomsFor(true).filter((r) => r.photo).length >= 6);
    assert.ok(roomsFor(false).every((r) => !r.photo));
    const real = { ...ROOMS[0].photo, day: 'x', kind: 'photograph' as const, imageW: 10, imageH: 10, ref: { aPx: [0, 0] as [number, number], bPx: [10, 0] as [number, number], distanceCm: 1 }, floorPx: 10, wallLeftPx: 0 };
    ROOMS[0].photo = real;
    try {
      assert.equal(roomsFor(true)[0].photo?.kind, 'photograph');
    } finally {
      delete ROOMS[0].photo;
    }
  });

  it('measures each render to its room, and hangs only within what the picture shows', () => {
    for (const r of roomsFor(true).filter((room) => room.photo)) {
      const p = r.photo!;
      const pxPerCm = Math.hypot(p.ref.bPx[0] - p.ref.aPx[0], p.ref.bPx[1] - p.ref.aPx[1]) / p.ref.distanceCm;
      assert.equal(p.ref.distanceCm, r.wallWidthCm, r.type);
      assert.ok(r.wallHeightCm <= p.floorPx / pxPerCm, `${r.type}: hangs only within the picture`);
      const h = hangWork(r, { widthCm: 58, heightCm: 58 });
      assert.ok(h.fits && h.bottomCm + 58 <= p.floorPx / pxPerCm, `${r.type}: a 58 cm work stays in the picture`);
    }
  });

  it('hangs a small work at gallery height when nothing is below it', () => {
    const empty: Room = { ...living, furniture: [] };
    const h = hangWork(empty, { widthCm: 58, heightCm: 58 });
    assert.equal(h.centreCm, 150);
    assert.equal(h.over, null);
  });

  it('raises a work to clear the sofa it hangs over', () => {
    const h = hangWork(living, { widthCm: 90, heightCm: 90 });
    assert.equal(h.over?.kind, 'sofa');
    assert.ok(h.bottomCm >= 82 + CLEARANCE_CM);
  });

  it('never hangs through the ceiling, and keeps the work inside the edges', () => {
    const tall = hangWork(living, { widthCm: 120, heightCm: 160 });
    assert.ok(tall.fits);
    assert.ok(tall.bottomCm + 160 <= living.wallHeightCm - 20);
    assert.equal(hangWork(living, { widthCm: 120, heightCm: 220 }).fits, false, 'too tall to clear the sofa');
    assert.equal(clampX(living, { widthCm: 90, heightCm: 90 }, -500), 45 + EDGE_CM);
    assert.equal(clampX(living, { widthCm: 90, heightCm: 90 }, 9999), living.wallWidthCm - 45 - EDGE_CM);
  });

  it('only offers sizes that fit the wall', () => {
    const sizes = ['29 cm', '90 cm', '500 cm'];
    const of = (s: string) => ({ widthCm: parseInt(s, 10), heightCm: parseInt(s, 10) });
    assert.deepEqual(validSizes(sizes, of, living), ['29 cm', '90 cm']);
    assert.equal(fitsWall(living, { widthCm: 500, heightCm: 10 }), false);
  });

  it('draws a 90 cm work at 90 cm of wall, on a drawn wall and on a photographed one', () => {
    const work = { widthCm: 90, heightCm: 90 };
    const drawn = workBoxPx(living, 840, work, hangWork(living, work));
    assert.equal(drawn.width, 90 * (840 / 420));
    assert.equal(frameHeightPx(living, 840), 270 * 2);

    const photo: Room = {
      ...living,
      photo: { day: 'x', kind: 'render', imageW: 2000, imageH: 1300, ref: { aPx: [400, 600], bPx: [1400, 600], distanceCm: 250 }, floorPx: 1200, wallLeftPx: 100 },
    };
    const s = pxPerCm(photo, 1000);
    assert.equal(s, (1000 / 250) * 0.5);
    const box = workBoxPx(photo, 1000, work, hangWork(photo, work, 200));
    assert.equal(box.width, 90 * s);
    assert.equal(box.top + box.height, 1200 * 0.5 - hangWork(photo, work, 200).bottomCm * s);
  });
});

describe('v2 true size (backlog 2F.2)', () => {
  it('reads APPROXIMATE until the card is matched, then remembers it on the device', () => {
    const store = memoryStore();
    const before = loadCalibration(store);
    assert.equal(before.calibrated, false);
    assert.equal(sizeLabel(before), 'Approximate size');
    assert.equal(before.pxPerMm, NOMINAL_PX_PER_MM);

    const saved = saveCalibration(store, fromCardWidth(CARD_W_MM * 6.3), '390x844@3');
    assert.ok(store.getItem(STORAGE_KEY));
    const after = loadCalibration(store, '390x844@3');
    assert.equal(after.calibrated, true);
    assert.equal(after.pxPerMm, saved.pxPerMm);
    assert.equal(sizeLabel(after), 'True size');
    assert.equal(loadCalibration(store, '1440x900@2').calibrated, false, 'another screen asks again');
  });

  it('makes 10 cm measure 10 cm on a calibrated screen', () => {
    const c = { pxPerMm: fromCardWidth(CARD_W_MM * 6.3) };
    assert.ok(Math.abs(mmToPx(100, c) / c.pxPerMm - 100) < 0.001);
    assert.ok(Math.abs(c.pxPerMm - 6.3) < 0.001);
  });

  it('refuses unbelievable calibrations and broken storage', () => {
    assert.ok(fromCardWidth(1) > 1);
    const store = memoryStore();
    store.setItem(STORAGE_KEY, '{nope');
    assert.equal(loadCalibration(store).calibrated, false);
    store.setItem(STORAGE_KEY, JSON.stringify({ pxPerMm: 9999 }));
    assert.equal(loadCalibration(store).calibrated, false);
  });

  it('crops a detail window without running off the photograph', () => {
    const c = { pxPerMm: 4 };
    const crop = trueSizeCrop({ widthCm: 90, heightCm: 90 }, 80, c, { x: 0, y: 1 });
    assert.equal(crop.imageW, 3600);
    assert.equal(crop.offsetX, 0);
    assert.equal(crop.offsetY, 320 - 3600);
    assert.equal(crop.isDetail, true);
    assert.equal(trueSizeCrop({ widthCm: 5, heightCm: 5 }, 80, c).isDetail, false);
  });
});

describe('several pieces on one wall (R16)', () => {
  it('hangs the first in the middle, the next right, then left, on one centre line, each at its own size', async () => {
    const { hangGroup, GROUP_GAP_CM } = await import('../utils/v2/roomScale');
    const room = ROOMS.find((r) => r.type === 'living')!;
    const works = [{ widthCm: 90, heightCm: 90 }, { widthCm: 58, heightCm: 58 }, { widthCm: 29, heightCm: 29 }];
    const [a, b, c] = hangGroup(room, works);
    assert.ok(b.xCm > a.xCm && c.xCm < a.xCm);
    assert.equal(Math.round(b.xCm - 58 / 2 - (a.xCm + 90 / 2)), GROUP_GAP_CM);
    assert.equal(a.centreCm, b.centreCm);
    assert.equal(b.centreCm, c.centreCm);
    assert.ok(a.bottomCm >= 82 + 20, 'clears the sofa');
    assert.ok([a, b, c].every((h) => h.fits));
  });
  it('keeps a lone piece where hangWork puts it', async () => {
    const { hangGroup, hangWork } = await import('../utils/v2/roomScale');
    const room = ROOMS.find((r) => r.type === 'hallway')!;
    const [one] = hangGroup(room, [{ widthCm: 58, heightCm: 58 }]);
    assert.deepEqual(one, hangWork(room, { widthCm: 58, heightCm: 58 }));
  });
});

describe('rooms rounds 8, 9 and 10 (R46)', () => {
  it('keeps both takes of every place, with their pictures, and shows the pick on the preview', async () => {
    const { existsSync } = await import('node:fs');
    const { ROUND_8 } = await import('../data/v2/roomRenders8');
    const { ROUND_9 } = await import('../data/v2/roomRenders9');
    const { ROUND_10 } = await import('../data/v2/roomRenders10');
    const { RENDERED_ROOMS, picked } = await import('../data/v2/roomPicks');
    for (const round of [ROUND_8, ROUND_9, ROUND_10]) {
      for (const takes of Object.values(round)) {
        for (const take of Object.values(takes)) {
          assert.ok(existsSync(`public${take.day}`), take.day);
          if (take.evening) assert.ok(existsSync(`public${take.evening}`), take.evening);
        }
      }
    }
    assert.equal(RENDERED_ROOMS.length, 30);
    // Round 10 remade three rooms that were already offered off the preview as drawn walls.
    const remade = new Set(['terrace', 'garden', 'teahouse']);
    for (const place of RENDERED_ROOMS) {
      assert.equal(roomByType(place, true).photo?.day, picked(place).day);
      if (!remade.has(place)) assert.ok(!roomsFor(false).some((r) => r.type === place), `${place} stays on the preview`);
    }
    for (const place of remade) assert.match(picked(place as 'terrace').day, /R10-/);
    // A 90 cm piece hangs at true size, clear of the furniture, in every round 10 room.
    const { hangWork } = await import('../utils/v2/roomScale');
    for (const place of ['terrace', 'garden', 'teahouse', 'cafe', 'boutique', 'companyreception', 'soundhealing', 'bathroom', 'study']) {
      const hang = hangWork(roomByType(place, true), { widthCm: 90, heightCm: 90 });
      assert.ok(hang.fits, `${place}: a 90 cm piece fits`);
    }
    // The remade beds are the ones shown (Adrian, 24 December: "the beds are a little bit off").
    assert.match(picked('veranda').day, /R9-veranda/);
    assert.match(picked('spa').day, /R9-spa/);
  });
});
