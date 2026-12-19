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
  AdditiveBlending,
  AmbientLight,
  BufferAttribute,
  CanvasTexture,
  BufferGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  SpotLight,
  SRGBColorSpace,
  WebGLRenderer,
  type Texture,
} from 'three';

import { explodePose, journey, smooth } from './explode';
import { grainPixels } from './woodGrain';
import type { LayerMesh } from './model/pack';
import { resolveColour, sheetColour, type TakeApartTheme } from './theme';

export interface TakeApartHandle {
  /** Where the take-apart should go; it eases there. */
  setTarget(spread: number, active: number | null): void;
  /** Jump straight to a pose and draw once (baking, reduced motion). */
  pose(spread: number, active: number | null): void;
  /**
   * The scroll journey, 0 to 1 (explode.ts journey): apart, turning, back
   * together, onto the wall, the wall lights. Needs the scene made with wall.
   */
  setJourney(progress: number, immediate?: boolean): void;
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
  options: {
    preserveDrawingBuffer?: boolean;
    pixelRatio?: number;
    wall?: boolean;
    /** The photo skin per layer, back board first (build-photo-skin.py). The finished piece's own look. */
    skins?: Array<ImageBitmap | HTMLImageElement | HTMLCanvasElement>;
  } = {},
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

  // Wood grain, drawn once in code (woodGrain.ts) and multiplied by the sheet colour.
  let grainTex: Texture | null = null;
  const skins = options.skins && options.skins.length === meta.layers.length ? options.skins : null;
  const skinTex: Texture[] = (skins ?? []).map((im) => {
    const tex = new CanvasTexture(im as HTMLCanvasElement);
    tex.flipY = false;
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  });
  if (!skins && t.grain > 0 && typeof document !== 'undefined') {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.putImageData(new ImageData(grainPixels(size, t.grain), size, size), 0, 0);
      grainTex = new CanvasTexture(c);
      grainTex.wrapS = RepeatWrapping;
      grainTex.wrapT = RepeatWrapping;
      grainTex.colorSpace = SRGBColorSpace;
      grainTex.anisotropy = 4;
    }
  }
  // One grain tile spans 14 lines of grainMm.
  const tileMm = t.grainMm * 14;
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
    const face = skins ? new Color(1, 1, 1) : new Color(resolveColour(canvas, sheetColour(t, i, n, layer.fill)));
    const colours = new Float32Array(vc * 3);
    // With the photo skin the cut edge is the sheet's own colour, darker, as a laser-cut edge reads.
    const skinEdge = new Color(t.skinEdge, t.skinEdge, t.skinEdge);
    for (let v = 0; v < vc; v += 1) {
      const c = Math.abs(normals[v * 3 + 2]) > 0.5 ? face : skins ? skinEdge : edge;
      colours[v * 3] = c.r;
      colours[v * 3 + 1] = c.g;
      colours[v * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new BufferAttribute(colours, 3));
    if (skins) {
      // The photo is the piece seen straight on: project it onto the sheet from the front.
      const pos = model.positions;
      const [hx, hy] = meta.half;
      const uv = new Float32Array(vc * 2);
      for (let v = 0; v < vc; v += 1) {
        uv[v * 2] = (pos[(vs + v) * 3] + hx) / (2 * hx);
        uv[v * 2 + 1] = (hy - pos[(vs + v) * 3 + 1]) / (2 * hy);
      }
      geo.setAttribute('uv', new BufferAttribute(uv, 2));
    } else if (grainTex) {
      // Faces: the grain runs across the sheet. Cut edges: the end of the grain.
      const pos = model.positions;
      const uv = new Float32Array(vc * 2);
      const shift = i * 0.37;
      for (let v = 0; v < vc; v += 1) {
        const x = pos[(vs + v) * 3];
        const y = pos[(vs + v) * 3 + 1];
        const z = pos[(vs + v) * 3 + 2];
        const onFace = Math.abs(normals[v * 3 + 2]) > 0.5;
        uv[v * 2] = (onFace ? x : x + y) / tileMm + shift;
        uv[v * 2 + 1] = (onFace ? y : z * 3) / tileMm + shift * 1.7;
      }
      geo.setAttribute('uv', new BufferAttribute(uv, 2));
    }
    const idx = model.indices.slice(layer.indexStart, layer.indexStart + layer.indexCount);
    for (let k = 0; k < idx.length; k += 1) idx[k] -= vs;
    geo.setIndex(new BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    const material = new MeshStandardMaterial({ vertexColors: true, roughness: t.roughness, metalness: 0, transparent: true, map: skins ? skinTex[i] : grainTex });
    const mesh = new Mesh(geo, material);
    mesh.castShadow = t.shadows;
    mesh.receiveShadow = t.shadows;
    mesh.name = `layer-${i + 1}`;
    stack.add(mesh);
    sheets.push({ mesh, material });
  });

  // The wall the piece settles onto in the scroll journey, a light that wakes
  // it and a soft halo around the piece.
  const wallZ = -width * 0.9;
  const depth = meta.layers.length ? meta.layers[meta.layers.length - 1].z0 + meta.layers[meta.layers.length - 1].thicknessMm : 30;
  let wallSpot: SpotLight | null = null;
  let haloMat: MeshBasicMaterial | null = null;
  const extras: Array<{ geometry: { dispose(): void }; material: { dispose(): void } }> = [];
  if (options.wall) {
    const wallGeo = new PlaneGeometry(width * 14, height * 14);
    const wallMat = new MeshStandardMaterial({ color: new Color(resolveColour(canvas, t.wall)), roughness: 0.96, metalness: 0 });
    const wallMesh = new Mesh(wallGeo, wallMat);
    wallMesh.position.z = wallZ;
    wallMesh.receiveShadow = t.shadows;
    scene.add(wallMesh);
    extras.push({ geometry: wallGeo, material: wallMat });

    // In the journey the key light sits near the viewer, so the piece's
    // shadow falls close behind it and lands under it on the wall.
    key.position.set(-width * 0.35, height * 0.55, width * 2.4);
    wallSpot = new SpotLight(new Color(resolveColour(canvas, t.wallLight)), 0, width * 10, Math.PI / 6, 0.9, 1.1);
    wallSpot.position.set(0, height * 1.1, wallZ + width * 2.8);
    wallSpot.target.position.set(0, 0, wallZ);
    wallSpot.castShadow = t.shadows;
    wallSpot.shadow.mapSize.set(1024, 1024);
    scene.add(wallSpot, wallSpot.target);

    const hs = 256;
    const hc = document.createElement('canvas');
    hc.width = hs;
    hc.height = hs;
    const hx = hc.getContext('2d');
    if (hx) {
      const g = hx.createRadialGradient(hs / 2, hs / 2, 0, hs / 2, hs / 2, hs / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      hx.fillStyle = g;
      hx.fillRect(0, 0, hs, hs);
    }
    const haloTex = new CanvasTexture(hc);
    haloMat = new MeshBasicMaterial({ map: haloTex, color: new Color(resolveColour(canvas, t.wallLight)), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false });
    const haloGeo = new PlaneGeometry(width * 2.6, width * 2.6);
    const halo = new Mesh(haloGeo, haloMat);
    halo.position.z = wallZ + 1;
    scene.add(halo);
    extras.push({ geometry: haloGeo, material: haloMat }, { geometry: { dispose() {} }, material: haloTex });
  }

  const z0 = meta.layers.map((l) => l.z0);
  let journeyTarget: number | null = null;
  let journeyNow = 0;
  let target = { spread: 0, active: null as number | null };
  // The eased state the scene shows now.
  const now = { spread: 0, dz: z0.map(() => 0), presence: z0.map(() => 1), rotX: 0, rotY: 0, px: 0, py: 0, spin: 0, toWall: 0, click: 0, wallLight: 0 };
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
    camera.far = baseDistance + width * 20;
    camera.updateProjectionMatrix();
  }

  function apply(s: typeof now) {
    // The camera steps back as the stack opens toward it.
    camera.position.set(0, 0, baseDistance + smooth(s.spread) * width * 0.35);
    camera.lookAt(0, 0, 0);
    stack.rotation.set(s.rotX + s.py, s.rotY + s.px + s.spin * Math.PI * 2, 0);
    // Onto the wall: back to it, flat against it, a small press as it clicks in.
    stack.position.z = (wallZ + depth / 2 + 2) * s.toWall - s.click * depth * 0.6;
    stack.scale.setScalar(1 - s.click * 0.012);
    if (wallSpot) wallSpot.intensity = s.wallLight * t.wallBright * 1e6 / (width * width) * 0.9;
    if (haloMat) haloMat.opacity = s.wallLight * t.halo;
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
    const k = 0.16;
    let moving = false;
    if (journeyTarget !== null) {
      journeyNow += (journeyTarget - journeyNow) * k;
      if (Math.abs(journeyNow - journeyTarget) < 1e-4) journeyNow = journeyTarget;
      else moving = true;
      setJourneyPose(journeyNow);
      draw();
      if (moving && visible) kick();
      return;
    }
    const goal = explodePose({ z0, widthMm: width, spread: target.spread, active: target.active, openDepth: t.openDepth, turnX: t.turnX, turnY: t.turnY, stagger: t.stagger, dim: t.dim, forward: t.forward });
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

  function setJourneyPose(progress: number) {
    const j = journey(progress);
    const p = explodePose({ z0, widthMm: width, spread: j.spread, active: null, openDepth: t.openDepth, turnX: t.turnX, turnY: t.turnY, stagger: t.stagger, dim: t.dim, forward: t.forward });
    Object.assign(now, { spread: j.spread, dz: p.dz, presence: p.presence, rotX: p.rotX, rotY: p.rotY, spin: j.spin, toWall: j.toWall, click: j.click, wallLight: j.wallLight });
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
      const p = explodePose({ z0, widthMm: width, spread, active, openDepth: t.openDepth, turnX: t.turnX, turnY: t.turnY, stagger: t.stagger, dim: t.dim, forward: t.forward });
      Object.assign(now, { spread, dz: p.dz, presence: p.presence, rotX: p.rotX, rotY: p.rotY, px: 0, py: 0 });
      w = 0;
      draw();
    },
    setJourney(progress, immediate = false) {
      journeyTarget = progress;
      if (immediate) {
        journeyNow = progress;
        setJourneyPose(progress);
        w = 0;
        draw();
        return;
      }
      kick();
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
      extras.forEach((e) => {
        e.geometry.dispose();
        e.material.dispose();
      });
      grainTex?.dispose();
      skinTex.forEach((tx) => tx.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
