/** Browser entry for bake-layer-frames: draws the take-apart in a headless page. */
import { unpackModel } from '../../../components/v2/three/model/pack';
import { createTakeApartScene, type TakeApartHandle } from '../../../components/v2/three/TakeApartScene';
import { theme } from '../../../components/v2/three/theme';

declare global {
  interface Window {
    bakeInit(modelB64: string, key: string, themeJson: string, wall?: boolean, skinsB64?: string[]): Promise<number>;
    bakeJourney(progress: number): string;
    bakeFrame(spread: number, active: number | null): string;
  }
}

let handle: TakeApartHandle | null = null;

window.bakeInit = async (modelB64, key, themeJson, wall = false, skinsB64 = []) => {
  const bytes = Uint8Array.from(atob(modelB64), (c) => c.charCodeAt(0));
  const model = unpackModel(bytes, key);
  const skins = await Promise.all(
    skinsB64.map((b) => createImageBitmap(new Blob([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], { type: 'image/webp' }))),
  );
  const canvas = document.querySelector('canvas')!;
  handle = createTakeApartScene(canvas, model, theme(JSON.parse(themeJson)), { preserveDrawingBuffer: true, pixelRatio: 1, wall, skins });
  return model.meta.layers.length;
};

window.bakeFrame = (spread, active) => {
  handle!.pose(spread, active);
  return handle!.snapshot('image/webp', 0.84);
};

window.bakeJourney = (progress) => {
  handle!.setJourney(progress, true);
  return handle!.snapshot('image/webp', 0.84);
};

// Masks for the photo skin (scripts/v2/build-photo-skin.py): each layer seen
// straight on, flat white on black, framed on the model's own bounds, so the
// photo and the model line up exactly. Written to a private folder, never the repo.
import { BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial, OrthographicCamera, Scene, WebGLRenderer, DoubleSide } from 'three';

declare global {
  interface Window {
    bakeMasks(modelB64: string, key: string, widthPx: number): Array<{ name: string; url: string }>;
  }
}

window.bakeMasks = (modelB64, key, widthPx) => {
  const bytes = Uint8Array.from(atob(modelB64), (c) => c.charCodeAt(0));
  const model = unpackModel(bytes, key);
  const [hx, hy] = model.meta.half;
  const heightPx = Math.round((widthPx * hy) / hx);
  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(widthPx, heightPx, false);
  renderer.setClearColor(0x000000, 1);
  const camera = new OrthographicCamera(-hx, hx, hy, -hy, -1000, 1000);
  camera.position.set(0, 0, 500);
  const out: Array<{ name: string; url: string }> = [];
  model.meta.layers.forEach((layer, i) => {
    const scene = new Scene();
    const geo = new BufferGeometry();
    const vs = layer.vertexStart;
    geo.setAttribute('position', new BufferAttribute(model.positions.slice(vs * 3, (vs + layer.vertexCount) * 3), 3));
    const idx = model.indices.slice(layer.indexStart, layer.indexStart + layer.indexCount);
    for (let k = 0; k < idx.length; k += 1) idx[k] -= vs;
    geo.setIndex(new BufferAttribute(idx, 1));
    scene.add(new Mesh(geo, new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide })));
    renderer.render(scene, camera);
    out.push({ name: `mask-${i + 1}.png`, url: canvas.toDataURL('image/png') });
  });
  return out;
};
