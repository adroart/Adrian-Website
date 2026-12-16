/**
 * The 3D take-apart scene (backlog 2C.1 and 2C.2). The only module of the
 * take-apart that imports three.js, so the library is fetched only on a page
 * that shows a take-apart, on a device that can run it, when it nears the
 * screen.
 *
 * Takes an unpacked layer model, makes one solid sheet mesh per layer, and
 * draws on demand: nothing renders while nothing moves. The pose for a spread
 * comes from explode.ts, the look from theme.ts.
 */
import {
  ACESFilmicToneMapping,
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three';

import { explodePose, smooth } from './explode';
import type { LayerMesh } from './model/pack';
import { resolveColour, sheetColour, type TakeApartTheme } from './theme';

export interface TakeApartHandle {
  /** Where the take-apart should go; it eases there. */
  setTarget(spread: number, active: number | null): void;
  /** Jump straight to a pose and draw once (baking, reduced motion). */
  pose(spread: number, active: number | null): void;
  /** Pointer position over the stage, -1 to 1, for the slight turn. */
  setPointer(x: number, y: number): void;
  setVisible(visible: boolean): void;
  /** The canvas as an image, for the baked frames. */
  snapshot(type?: string, quality?: number): string;
  destroy(): void;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function createTakeApartScene(
  canvas: HTMLCanvasElement,
  model: LayerMesh,
  t: TakeApartTheme,
  options: { preserveDrawingBuffer?: boolean; pixelRatio?: number } = {},
): TakeApartHandle {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: !!options.preserveDrawingBuffer,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(options.pixelRatio ?? Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = t.shadows;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  const camera = new PerspectiveCamera(t.fov, 1, 1, 20000);
  const { meta } = model;
  const width = meta.size[0];
  const height = meta.size[1];

  scene.add(new HemisphereLight(0xfff1dd, 0x20140c, t.fill));
  scene.add(new AmbientLight(0xffffff, 0.08));
  const key = new DirectionalLight(0xffe7c4, t.key);
  key.position.set(-width * 0.9, height * 1.1, width * 1.6);
  key.castShadow = t.shadows;
  key.shadow.mapSize.set(1024, 1024);
  const sc = key.shadow.camera;
  sc.left = -width;
  sc.right = width;
  sc.top = height;
  sc.bottom = -height;
  sc.near = 10;
  sc.far = width * 6;
  key.shadow.bias = -0.0008;
  key.shadow.radius = 4;
  scene.add(key);

  const stack = new Group();
  scene.add(stack);
  const edge = new Color(resolveColour(canvas, t.edge));
  const sheets: Array<{ mesh: Mesh; material: MeshStandardMaterial }> = [];
  const n = meta.layers.length;
  meta.layers.forEach((layer, i) => {
    const geo = new BufferGeometry();
    const vs = layer.vertexStart;
    const vc = layer.vertexCount;
    geo.setAttribute('position', new BufferAttribute(model.positions.slice(vs * 3, (vs + vc) * 3), 3));
    const normals = model.normals.slice(vs * 3, (vs + vc) * 3);
    geo.setAttribute('normal', new BufferAttribute(normals, 3));
    // Faces take the sheet colour; the cut edges are burned.
    const face = new Color(resolveColour(canvas, sheetColour(t, i, n, layer.fill)));
    const colours = new Float32Array(vc * 3);
    for (let v = 0; v < vc; v += 1) {
      const c = Math.abs(normals[v * 3 + 2]) > 0.5 ? face : edge;
      colours[v * 3] = c.r;
      colours[v * 3 + 1] = c.g;
      colours[v * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new BufferAttribute(colours, 3));
    const idx = model.indices.slice(layer.indexStart, layer.indexStart + layer.indexCount);
    for (let k = 0; k < idx.length; k += 1) idx[k] -= vs;
    geo.setIndex(new BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    const material = new MeshStandardMaterial({ vertexColors: true, roughness: t.roughness, metalness: 0, transparent: true });
    const mesh = new Mesh(geo, material);
    mesh.castShadow = t.shadows;
    mesh.receiveShadow = t.shadows;
    mesh.name = `layer-${i + 1}`;
    stack.add(mesh);
    sheets.push({ mesh, material });
  });

  const z0 = meta.layers.map((l) => l.z0);
  let target = { spread: 0, active: null as number | null };
  // The eased state the scene shows now.
  const now = { spread: 0, dz: z0.map(() => 0), presence: z0.map(() => 1), rotX: 0, rotY: 0, px: 0, py: 0 };
  let pointer = { x: 0, y: 0 };
  let visible = true;
  let destroyed = false;
  let raf = 0;
  let w = 0;
  let h = 0;
  let baseDistance = width * 3;

  function fit() {
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    if (!cw || !ch || (cw === w && ch === h)) return;
    w = cw;
    h = ch;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Distance that fits the open stack (about the width, turned) with a margin.
    const fovY = (camera.fov * Math.PI) / 180;
    const needH = Math.max(height, width / camera.aspect) * 1.12;
    baseDistance = needH / 2 / Math.tan(fovY / 2) + width * 0.15;
    camera.near = 10;
    camera.far = baseDistance + width * 6;
    camera.updateProjectionMatrix();
  }

  function apply(s: typeof now) {
    // The camera steps back as the stack opens toward it.
    camera.position.set(0, 0, baseDistance + smooth(s.spread) * width * 0.35);
    camera.lookAt(0, 0, 0);
    stack.rotation.set(s.rotX + s.py, s.rotY + s.px, 0);
    // Keep the middle of the stack at the centre as it opens.
    const mid = (s.dz[0] + s.dz[s.dz.length - 1]) / 2;
    sheets.forEach(({ mesh, material }, i) => {
      mesh.position.z = s.dz[i] - mid;
      material.opacity = s.presence[i];
      material.depthWrite = s.presence[i] > 0.9;
      mesh.visible = s.presence[i] > 0.02;
    });
  }

  function draw() {
    fit();
    apply(now);
    renderer.render(scene, camera);
  }

  function frame() {
    raf = 0;
    if (destroyed) return;
    const goal = explodePose({ z0, widthMm: width, spread: target.spread, active: target.active, openDepth: t.openDepth, turnX: t.turnX, turnY: t.turnY });
    const k = 0.16;
    let moving = false;
    const step = (a: number, b: number) => {
      const v = lerp(a, b, k);
      if (Math.abs(v - b) > 0.0005 * Math.max(1, Math.abs(b))) moving = true;
      return Math.abs(v - b) < 1e-4 ? b : v;
    };
    now.spread = step(now.spread, target.spread);
    now.dz = now.dz.map((v, i) => step(v, goal.dz[i]));
    now.presence = now.presence.map((v, i) => step(v, goal.presence[i]));
    now.rotX = step(now.rotX, goal.rotX);
    now.rotY = step(now.rotY, goal.rotY);
    const par = (t.parallax * Math.PI) / 180;
    now.px = step(now.px, pointer.x * par);
    now.py = step(now.py, -pointer.y * par * 0.6);
    draw();
    if (moving && visible) kick();
  }

  function kick() {
    if (!raf && !destroyed && visible) raf = requestAnimationFrame(frame);
  }

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => kick()) : null;
  ro?.observe(canvas);
  draw();

  return {
    setTarget(spread, active) {
      target = { spread, active };
      kick();
    },
    pose(spread, active) {
      target = { spread, active };
      const p = explodePose({ z0, widthMm: width, spread, active, openDepth: t.openDepth, turnX: t.turnX, turnY: t.turnY });
      Object.assign(now, { spread, dz: p.dz, presence: p.presence, rotX: p.rotX, rotY: p.rotY, px: 0, py: 0 });
      w = 0;
      draw();
    },
    setPointer(x, y) {
      pointer = { x, y };
      kick();
    },
    setVisible(v) {
      visible = v;
      if (v) kick();
    },
    snapshot(type = 'image/webp', quality = 0.86) {
      renderer.render(scene, camera);
      return canvas.toDataURL(type, quality);
    },
    destroy() {
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      ro?.disconnect();
      sheets.forEach(({ mesh, material }) => {
        mesh.geometry.dispose();
        material.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
