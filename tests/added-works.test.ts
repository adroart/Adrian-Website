import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, it, mock } from 'node:test';

import type { Artwork } from '../types';
import { catalogueSize, sizeChoicesFor } from '../data/v2/sizes';
import { canvasBox, realSize } from '../components/v2/collection/canvasSize';
import { looksFor } from '../components/v2/piece/CloseUps';
import { addedPhotoPath, cleanAddedWork, joinCatalogue, shapeDiffers, toArtwork, type AddedWork } from '../utils/addedWorks';
import { img, imageSrc, srcset } from '../utils/media';

let admin = true;
mock.module('../functions/api/_lib/auth.js', {
  namedExports: {
    requireAdmin: async () => (admin ? { userId: 'a', email: 'studio@example.test' } : new Response('{"ok":false,"error":"unauthorized"}', { status: 401 })),
  },
});

const { FULL_ARCHIVE, workById } = await import('../data/mockData.ts');
const { forgetAddedWorks, photoKey, syncAddedWorks } = await import('../functions/api/_lib/addedWorks.js');
const works = await import('../functions/api/admin/added-works.js');
const photos = await import('../functions/api/admin/added-works/photo.js');
const publicList = await import('../functions/api/added-works.js');
const publicPhoto = await import('../functions/api/added-works/photo/[[path]].js');
const { isWallWork } = await import('../functions/api/_lib/pieceWall.js');
const { catalogueSizes } = await import('../functions/api/_lib/physicalOriginals.js');

const PHOTO = 'a'.repeat(32);
const work = (over: Partial<AddedWork> = {}) => ({
  id: 'SIG-900', title: 'Morning River', family: 'signature', photos: [{ id: PHOTO, w: 1200, h: 1000 }],
  sizes: [{ widthCm: 60, heightCm: 50, price: 900 }], made: 'order', material: 'Laser Cut Wood', year: '2026', light: false, words: '', ...over,
}) as AddedWork;

function bucket() {
  const files = new Map<string, { body: Uint8Array | string; version: number }>();
  let down = false;
  return {
    files,
    fail(value: boolean) { down = value; },
    async get(key: string) {
      if (down) throw new Error('storage down');
      const file = files.get(key);
      return file ? { etag: String(file.version), body: file.body, text: async () => String(file.body) } : null;
    },
    async head(key: string) { return files.has(key) ? {} : null; },
    async put(key: string, body: Uint8Array | string, { onlyIf }: { onlyIf: { etagDoesNotMatch?: string; etagMatches?: string } }) {
      const file = files.get(key);
      if (onlyIf.etagDoesNotMatch === '*' ? file : String(file?.version) !== onlyIf.etagMatches) return null;
      files.set(key, { body, version: (file?.version ?? 0) + 1 });
      return {};
    },
  };
}

let store = bucket();
const env = () => ({ ARTWORK_REGISTRY_BACKUP: store });
const at = (path: string, init?: RequestInit) => new Request(`https://example.test${path}`, init);
const post = async (body: unknown, more = {}) => {
  const response = await works.onRequestPost({ request: at('/api/admin/added-works', { method: 'POST', body: JSON.stringify(body) }), env: { ...env(), ...more } });
  return { status: response.status, ...(await response.json()) };
};
const jpeg = () => { const bytes = new Uint8Array(200); bytes.set([0xff, 0xd8, 0xff]); return bytes; };
const sendPhoto = (id: string, size: string, body: Uint8Array = jpeg()) =>
  photos.onRequestPost({ request: at(`/api/admin/added-works/photo?id=${id}&size=${size}`, { method: 'POST', body }), env: env() });
const storePhoto = async (id = PHOTO) => { for (const size of ['400', '900', '1600', '2400', 'original']) assert.equal((await sendPhoto(id, size)).status, 200); };
const script = async () => {
  const response = await publicList.onRequestGet({ env: env() });
  const text = await response.text();
  const window: { __ADDED_WORKS__?: AddedWork[] } = {};
  new Function('window', text)(window);
  return { response, list: window.__ADDED_WORKS__! };
};

beforeEach(() => { admin = true; store = bucket(); forgetAddedWorks(); });

describe('a work added in Studio, as the site sees it', () => {
  it('has its real size, shape and price', () => {
    const art = toArtwork(work());
    assert.equal(art.dimensions, '23.6 x 19.7 in (60 cm x 50 cm)');
    assert.deepEqual(realSize(art), { widthCm: 60, heightCm: 50 });
    const box = canvasBox(art);
    assert.ok(Math.abs(box.w / box.h - 1.2) < 0.01);
    assert.equal(art.price, 900);
    assert.equal(art.isSignaturePiece, true);
    assert.equal(art.editionSize, undefined);
  });

  it('offers each of several sizes at its own shape and price, and hangs at the largest', () => {
    const art = toArtwork(work({ sizes: [{ widthCm: 30, heightCm: 40, price: 300 }, { widthCm: 60, heightCm: 80, price: 700 }] }));
    const own = sizeChoicesFor(art, []).filter((one) => one.origin === 'own');
    assert.deepEqual(own.map((one) => [one.label, one.cm]), [['30 cm x 40 cm', 40], ['60 cm x 80 cm', 80]]);
    assert.equal(catalogueSize(art, []), '60 cm x 80 cm');
    assert.equal(art.price, 300);
  });

  it('never lends one size’s price to a size without one', () => {
    const art = toArtwork(work({ family: 'mandala', id: 'MAN-900', sizes: [{ widthCm: 30, heightCm: 30, price: 300 }, { widthCm: 90, heightCm: 90, price: null }] }));
    assert.equal(art.price, undefined);
    assert.equal(art.sizeVariants?.[1].price, undefined);
  });

  it('shows its photographs in their own shape, from the stored sizes only', () => {
    const key = `/api/added-works/photo/${PHOTO}`;
    assert.equal(img(key, { w: 240, h: 240, crop: 'fill' }), `${key}/400.jpg`);
    assert.equal(imageSrc(key, { w: 1000 }), `${key}/1600.jpg`);
    assert.equal(addedPhotoPath(key), `${key}/2400.jpg`);
    assert.equal(img(key, { w: 5000 }), `${key}/2400.jpg`);
    assert.match(srcset(key, [400, 800]), /400\.jpg 400w, .*900\.jpg 800w/);
    assert.equal(img('blue-sun', { w: 400 }), '/media/image/blue-sun?w=400&format=webp');
    assert.equal(imageSrc('/v2/a.png'), '/v2/a.png');
    const looks = looksFor(toArtwork(work({ photos: [{ id: PHOTO, w: 1, h: 1 }, { id: 'b'.repeat(32), w: 1, h: 1 }] })), undefined, 'Morning River');
    assert.equal(looks.filter((one) => one.kind === 'photo').length, 1);
  });

  it('says when the picture and the size have different shapes', () => {
    assert.equal(shapeDiffers({ id: PHOTO, w: 1200, h: 1000 }, { widthCm: 60, heightCm: 50, price: null }), false);
    assert.equal(shapeDiffers({ id: PHOTO, w: 1600, h: 900 }, { widthCm: 50, heightCm: 50, price: null }), true);
  });
});

describe('the page', () => {
  it('reads the added works in the head, before the site’s own script, which the build puts at the end of the head', () => {
    const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    const [head] = page.split('</head>');
    assert.match(head, /<script defer src="\/api\/added-works"><\/script>/);
  });
});

describe('joining the catalogue', () => {
  it('replaces what it added before and never touches the compiled works', () => {
    const list = [{ id: 'SIG-100', title: 'Old' } as Artwork];
    joinCatalogue(list, [work()]);
    joinCatalogue(list, [work({ title: 'Evening River' })]);
    assert.deepEqual(list.map((art) => art.title), ['Old', 'Evening River']);
    joinCatalogue(list, 'broken');
    assert.deepEqual(list.map((art) => art.title), ['Old']);
  });

  it('leaves out a broken work, an unfinished one, and one whose number or address is taken', () => {
    const list = [{ id: 'SIG-100', title: 'Old' } as Artwork];
    joinCatalogue(list, [null, {}, work({ photos: [] }), work({ id: 'SIG-100' }), work({ title: 'old' }), work()]);
    assert.deepEqual(list.map((art) => art.id), ['SIG-100', 'SIG-900']);
  });
});

describe('what Studio may send', () => {
  const error = (over: Record<string, unknown>) => { const got = cleanAddedWork({ ...work(), ...over }); return 'error' in got ? got.error : null; };
  it('refuses what a page could not show truthfully', () => {
    assert.equal(error({}), null);
    assert.equal(error({ title: ' ' }), 'title_needed');
    assert.equal(error({ id: 'UL-165' }), 'invalid_number');
    assert.equal(error({ id: 'AR-100' }), 'invalid_number');
    assert.equal(error({ family: 'constructor' }), 'family_needed');
    assert.equal(error({ photos: [{ id: '../x', w: 1, h: 1 }] }), 'invalid_photos');
    assert.equal(error({ sizes: [{ widthCm: 60, heightCm: '', price: null }] }), 'invalid_size');
    assert.equal(error({ sizes: [{ widthCm: 60, heightCm: 50, price: '4.5' }] }), 'invalid_price');
    assert.equal(error({ sizes: [{ widthCm: 60, heightCm: 50, price: 0 }] }), 'invalid_price');
    assert.equal(error({ sizes: [{ widthCm: 60, heightCm: 50 }, { widthCm: 60, heightCm: 50 }] }), 'size_twice');
    assert.equal(error({ year: '26' }), 'invalid_year');
  });
});

describe('/api/admin/added-works', () => {
  it('answers only the studio', async () => {
    admin = false;
    assert.equal((await works.onRequestGet({ request: at('/api/admin/added-works'), env: env() })).status, 401);
    assert.equal((await post({ work: work() })).status, 401);
    assert.equal((await works.onRequestDelete({ request: at('/api/admin/added-works?id=SIG-900', { method: 'DELETE' }), env: env() })).status, 401);
    assert.equal((await sendPhoto(PHOTO, '400')).status, 401);
    assert.equal(store.files.size, 0);
  });

  it('keeps a draft to itself, shows it on his yes, and takes it off again', async () => {
    const draft = await post({ work: work({ photos: [] }) });
    assert.equal(draft.ok, true);
    assert.deepEqual((await script()).list, []);
    assert.equal(workById('SIG-900'), undefined);

    assert.equal((await post({ work: work({ photos: [] }), shown: true, edits: draft.work.updatedAt })).error, 'photo_needed');
    assert.equal((await post({ work: work(), shown: true, edits: draft.work.updatedAt })).error, 'photo_incomplete');
    await storePhoto();
    const shown = await post({ work: work(), shown: true, edits: draft.work.updatedAt });
    assert.equal(shown.work.shown, true);
    const { list, response } = await script();
    assert.equal(list[0].title, 'Morning River');
    assert.equal('createdAt' in list[0], false);
    assert.match(response.headers.get('Content-Type') ?? '', /javascript/);
    assert.equal(workById('SIG-900')?.title, 'Morning River');
    assert.equal(isWallWork('SIG-900'), true);
    assert.deepEqual(catalogueSizes('SIG-900'), ['one size']);

    const remove = () => works.onRequestDelete({ request: at('/api/admin/added-works?id=SIG-900', { method: 'DELETE' }), env: env() });
    assert.equal((await remove()).status, 409);
    const off = await post({ work: work(), shown: false, edits: shown.work.updatedAt });
    assert.equal(off.ok, true);
    assert.deepEqual((await script()).list, []);
    assert.equal(workById('SIG-900'), undefined);
    assert.equal((await remove()).status, 200);
    assert.equal((await remove()).status, 404);
  });

  it('never writes over another work, a compiled one, or a newer version', async () => {
    assert.equal((await post({ work: work({ id: 'SIG-100' }) })).error, 'number_taken');
    assert.equal((await post({ work: work({ title: FULL_ARCHIVE[0].title }) })).error, 'name_taken');
    const first = await post({ work: work() });
    assert.equal((await post({ work: work() })).error, 'number_taken');
    assert.equal((await post({ work: work({ id: 'SIG-901' }) })).error, 'name_taken');
    assert.equal((await post({ work: work(), edits: 'older' })).error, 'changed_elsewhere');
    assert.equal((await post({ work: work({ title: 'Evening River' }), edits: first.work.updatedAt })).ok, true);
  });

  it('keeps the name a registered work already has', async () => {
    const DB = { prepare: (sql: string) => ({ bind: () => ({ first: async () => (/registry_artworks/.test(sql) ? { title: 'Morning River' } : null) }) }) };
    assert.equal((await post({ work: work({ title: 'Another Name' }) }, { DB })).error, 'registry_name_differs');
    assert.equal((await post({ work: work() }, { DB })).ok, true);
  });
});

describe('photographs', () => {
  it('serves the made sizes, never the file he uploaded, and nothing else in the store', async () => {
    await storePhoto();
    store.files.set('added-works/index.json', { body: '[]', version: 1 });
    const get = (...path: string[]) => publicPhoto.onRequestGet({ params: { path }, env: env() });
    const good = await get(PHOTO, '400.jpg');
    assert.equal(good.status, 200);
    assert.match(good.headers.get('Cache-Control') ?? '', /immutable/);
    for (const path of [[PHOTO, 'original'], [PHOTO, '401.jpg'], ['..', 'index.json'], [PHOTO], [PHOTO, '400.jpg', 'x']]) assert.equal((await get(...path)).status, 404);
  });

  it('takes only pictures it can serve, and never changes one', async () => {
    assert.equal((await sendPhoto(PHOTO, '400', new TextEncoder().encode('<svg onload=alert(1)>'.repeat(10)))).status, 400);
    assert.equal((await sendPhoto('x', '400')).status, 400);
    assert.equal((await sendPhoto(PHOTO, '500')).status, 400);
    await sendPhoto(PHOTO, '400');
    const before = store.files.get(photoKey(PHOTO, '400.jpg'));
    const other = jpeg(); other[10] = 9;
    assert.equal((await sendPhoto(PHOTO, '400', other)).status, 200);
    assert.equal(store.files.get(photoKey(PHOTO, '400.jpg')), before);
  });
});

describe('when the store is empty, broken or slow', () => {
  it('leaves the site as it was built', async () => {
    const built = FULL_ARCHIVE.length;
    assert.deepEqual((await script()).list, []);
    store.fail(true);
    const { list, response } = await script();
    assert.deepEqual(list, []);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    await syncAddedWorks(env());
    await syncAddedWorks({});
    assert.equal(FULL_ARCHIVE.length, built);
  });

  it('opens every page without the added works when the store does not answer', { timeout: 5000 }, async () => {
    const never = new Promise(() => {});
    const response = await publicList.onRequestGet({ env: { ARTWORK_REGISTRY_BACKUP: { get: () => never } } });
    assert.equal(await response.text(), 'window.__ADDED_WORKS__=[];');
    assert.equal(response.headers.get('cache-control'), 'no-store');
  });

  it('keeps the works it knew through a fault', async () => {
    await storePhoto();
    await post({ work: work(), shown: true });
    store.fail(true);
    await syncAddedWorks(env(), { now: true });
    assert.equal(workById('SIG-900')?.id, 'SIG-900');
  });
});
