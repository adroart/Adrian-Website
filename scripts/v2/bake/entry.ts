/** Browser entry for bake-layer-frames: draws the take-apart in a headless page. */
import { unpackModel } from '../../../components/v2/three/model/pack';
import { createTakeApartScene, type TakeApartHandle } from '../../../components/v2/three/TakeApartScene';
import { theme } from '../../../components/v2/three/theme';

declare global {
  interface Window {
    bakeInit(modelB64: string, key: string, themeJson: string, wall?: boolean): number;
    bakeJourney(progress: number): string;
    bakeFrame(spread: number, active: number | null): string;
  }
}

let handle: TakeApartHandle | null = null;

window.bakeInit = (modelB64, key, themeJson, wall = false) => {
  const bytes = Uint8Array.from(atob(modelB64), (c) => c.charCodeAt(0));
  const model = unpackModel(bytes, key);
  const canvas = document.querySelector('canvas')!;
  handle = createTakeApartScene(canvas, model, theme(JSON.parse(themeJson)), { preserveDrawingBuffer: true, pixelRatio: 1, wall });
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
