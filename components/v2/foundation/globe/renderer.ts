/**
 * The globe, drawn on two stacked canvases (no 3D library). The lower canvas
 * is one WebGL fragment shader that traces a sphere: dark ocean, bronze-gold
 * land from /v2/globe/earth.jpg (Natural Earth land, public domain, made by
 * todo/plans/rebuild/mockups/round-5/page/land.mjs) and a warm glow on the
 * limb. The upper canvas is 2D: the brass grid lines between the works and
 * the lights. Where WebGL is missing the 2D canvas draws a plain sphere with
 * the coarse land outlines instead.
 *
 * Ported from the working prototypes in todo/plans/rebuild/mockups/globe-link/
 * page/ (7, pull back; 8, in front of the world) and the horizon render G2.
 */
import { LAND } from '../../../../data/v2/globe/land';
import type { IgnitionFrame } from './ignition';
import { clusterLights, places, seeded, type Cluster } from './cluster';
import { landReader, landSeats, type LandAt } from './landSeats';
import { buildNetwork, dot, toVec, type Edge, type Vec3 } from './network';
import { kinLines, type KinLine } from './kin';
import { atlasShare } from './lights';
import { GRID_LOOK, ORDER_LINE, arcFed, arcLift, arcPath, arcPoint, arcTaper, gridBreath, pulseAt } from './arcs';

/** 'ignition' is the caretaker's moment (ignition.ts): held still on their city, turned only by the timeline. */
export type GlobeMode = 'horizon' | 'behind' | 'piece' | 'pullback' | 'standing' | 'atlas' | 'ignition';

/** Where the focus light sits on screen this frame, in CSS pixels of the globe box. */
export interface FocusPoint {
  x: number;
  y: number;
  /** False while it is on the far side or near the limb. */
  front: boolean;
}

export interface SceneLight {
  lat: number;
  lng: number;
  /**
   * The dot's size, about 0.8 to 1.6: the piece's physical size and catalogue
   * price (utils/resonantGrid.ts). Absent, the neutral 1.
   */
  size?: number;
  /**
   * The dot's glow, 0.24 (an ember) to 1: how much the piece has been fed.
   * It sets how far and how warmly the halo reaches. Absent, the base glow.
   */
  glow?: number;
  /**
   * The light of the work the page is about. It keeps its true size; its
   * grid lines are what is brighter.
   */
  focus?: boolean;
  /** The works this light is, so a touched light can find its kin (G54). */
  artworkIds?: string[];
  /** The original's own key, and what kind of light it is (G81, G85). */
  key?: string;
  /** Its place in the order people joined: 1, 2, 3 for new pieces, -1, -2, -3 for legacy ones (G82). */
  number?: number;
  legacy?: boolean;
  rare?: 'signature' | 'commission';
}

export interface GlobeScene {
  lights: SceneLight[];
  /** Where the view is turned to: the focus light, or the studio. */
  centre: { lat: number; lng: number };
}

export interface GlobeHandle {
  setScene(scene: GlobeScene): void;
  /**
   * Pull back progress, 0 (the piece) to 1 (the whole globe). `arrive`, 0 to 1,
   * is how far the planet has risen into place, and 1 to 2 how far it has turned
   * on since (see `arriving`); 1 when left out.
   */
  setProgress(p: number, arrive?: number): void;
  setVisible(visible: boolean): void;
  turn(degrees: number): void;
  /**
   * Plays one frame of ignition (ignition.ts) for the light at `index` in the
   * current scene: its glow and presence, and its own lines drawn part way in
   * warm ink. null ends it and the light is drawn like any other.
   */
  setIgnition(index: number, frame: IgnitionFrame | null): void;
  /** Zoom in (factor above 1) or out, on the Atlas. */
  zoomBy(factor: number): void;
  /** Turn to a place and zoom to it, easing there. */
  flyTo(lat: number, lng: number, zoom: number): void;
  /** Back to the whole planet: zoom out and level, easing there (trial Atlas, H14). */
  home(): void;
  /**
   * The pull back only: turn the world to bring a place to the front, easing
   * there; null turns back to the scene's own place (A34 option D: touch a
   * related piece and the planet turns to bring its place forward).
   */
  lookAt(place: { lat: number; lng: number } | null): void;
  /**
   * The opening only: 0 to 1, going down into the piece's place until its
   * lights part, where the works take over (Adrian, 30 December 2026: "it
   * should be moving into the grid of pieces").
   */
  dive(u: number): void;
  /**
   * On the Atlas: how present each light is (0 to 1, in scene order; null for
   * all fully there), whether the line joining them in order may show, and the chosen one.
   */
  arrange(levels: readonly number[] | null, ordered: boolean, chosen: string | null): void;
  /** Draws the line from one light to the next, by their keys, a light at its tip (G82). */
  send(from: string, to: string, ms: number): void;
  /** Called after every frame with the focus light's place on screen (null without one). */
  onFocus(listener: ((p: FocusPoint | null) => void) | null): void;
  /** On the Atlas: called with the scene index of a light the visitor tapped. */
  onPick(listener: ((index: number) => void) | null): void;
  /**
   * On the Atlas, zoomed in past HERE_ZOOM (ruling A21): called with the scene
   * indices of the place nearest the middle of the screen, or null when there
   * is none or the view is wide. Called only when the answer changes.
   */
  onHere(listener: ((members: number[] | null) => void) | null): void;
  destroy(): void;
}

/** How far in the Atlas must be zoomed before it names what is here (A21). */
export const HERE_ZOOM = 1.8;

/** How close, in screen pixels, two lights may sit before they gather into one place (G30). */
export const CLUSTER_PX = 16;

/** The Atlas zoom range: 1 is the whole globe; 60 shows the cities of one island apart (G31). */
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 60;

/** Where the pull back's light sits, as a share of the stage height; the piece is centred there too (master.css .v2-pullback-piece). */
export const PULLBACK_CENTRE = 0.44;

/** 'horizon': where the top of the world sits in its band. */
const HORIZON_TOP = 0.16;
/** How much closer the opening's planet comes as it is gone into. */
const DIVE = 26;

/** 'standing' (R21): where the planet's rim sits under the piece, as a share of the stage height. */
const STAND_RIM = 0.78;
/** 'standing': how far, in degrees, the piece's light sits up toward the rim, so it shows just under the piece. */
const STAND_TILT = 66;

/**
 * The 'standing' frame (R21) at pull back `p`, 0 to 1: the planet's radius,
 * its centre's height, how far the piece's light sits up toward the rim, in
 * degrees, and the light's own height on screen, so the shrinking piece can
 * land exactly on it.
 */
export function standingFrame(w: number, h: number, p: number): { e: number; r: number; cy: number; tilt: number; lightY: number } {
  const e = ease(clamp01(p));
  const R = Math.min(h * 0.34, w * 0.42);
  const rA = Math.max(w * 0.6, h * 0.75);
  const r = rA * Math.pow(R / rA, e);
  const rim = h * STAND_RIM + r;
  const cy = rim + (h * PULLBACK_CENTRE - rim) * e;
  const tilt = STAND_TILT * (1 - e);
  return { e, r, cy, tilt, lightY: cy - r * Math.sin((tilt * Math.PI) / 180) };
}

/** Where the planet's top edge sits while it is still rising, as a share of the stage height. */
const RISE_EDGE = 0.07;
/** How far the planet still has to turn, in degrees, when its edge first shows. */
const RISE_TURN = 34;
/** How far it keeps turning once it has settled, so it never stands still under a moving page. */
const LATE_TURN = 18;

/**
 * The planet coming in (Adrian, 16 December 2026, on one piece: "it shouldn't
 * just stop, it should start bringing the planet in as it's scrolling in").
 * At 0 the curve of the world shows along the top of the stage, so it rises
 * like a horizon instead of a flat map with a cut edge. At 1 it has turned and
 * settled with the piece's light at PULLBACK_CENTRE; from 1 to 2 it turns
 * gently on while the words arrive. Returns the centre's
 * height in pixels and the turn still to go, in degrees.
 */
export function arriving(r: number, h: number, arrive: number): { cy: number; turn: number } {
  // The turn runs the whole way; the edge stays in sight for the first half, then the world settles.
  const s = ease(clamp01(arrive));
  const settle = ease(clamp01((arrive - 0.45) / 0.55));
  const risen = h * PULLBACK_CENTRE;
  const rising = Math.max(risen, h * RISE_EDGE + r);
  return { cy: rising + (risen - rising) * settle, turn: RISE_TURN * (1 - s) - LATE_TURN * clamp01(arrive - 1) };
}

export const EARTH_TEXTURE = '/v2/globe/earth.jpg';
/** The same map at a quarter of the size, on the planet first so the land is there almost at once (30 December). */
export const EARTH_TEXTURE_FIRST = '/v2/globe/earth-2k.jpg';
/**
 * The same map at twice the size (8192 wide), drawn from Natural Earth's
 * finest land (1:10m) so coasts stay sharp when the Atlas zooms in close.
 * Only the Atlas loads it, and only where the device can hold it; every other
 * page keeps the lighter map. Both are made by
 * todo/plans/rebuild/mockups/round-5/page/earth-map.mjs.
 */
export const EARTH_TEXTURE_FINE = '/v2/globe/earth-8k.jpg';
/** How far in the Atlas is zoomed before the 8k Earth is fetched. */
export const FINE_AT = 2;
/**
 * Where a tended place's light travels across the land: Earth's real rivers
 * (Natural Earth 1:10m, public domain) and the valleys of NASA's Blue Marble
 * elevation map (GEBCO, public domain), white where water runs. Made by
 * todo/plans/rebuild/mockups/round-5/page/flow-map-rivers.cjs then flow-map.cjs.
 */
export const FLOW_TEXTURE = '/v2/globe/flow.png';

const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
// The prototype's shader with a fixed key light (G2 is always lit the same way)
// and a transparent ground, so the page colour shows around the planet.
const FRAG = `precision highp float;uniform vec3 C;uniform mat3 M;uniform vec3 S;uniform sampler2D T;uniform sampler2D R;uniform float W;uniform float K;uniform vec3 SEA,LND,CST,GRD,RIM;uniform vec4 PL[32];uniform vec3 GLW;uniform float E;
const float PI=3.14159265;vec2 uv(vec3 n){return vec2(atan(n.x,n.z)/(2.*PI)+.5,acos(clamp(n.y,-1.,1.))/PI);}
vec3 tx(vec3 n){return texture2D(T,uv(n)).rgb;}
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float ht(vec3 n){float g=tx(n).g;vec3 p=n*9.+20.;return g*1.25+smoothstep(.2,.8,g)*(ns(p)*.5+ns(p*2.3)*.26+ns(p*5.1)*.12);}
mat3 transpose3(mat3 m){return mat3(m[0][0],m[1][0],m[2][0],m[0][1],m[1][1],m[2][1],m[0][2],m[1][2],m[2][2]);}

vec2 pools(vec3 n){float s=0.,f=0.;for(int i=0;i<32;i++){vec4 P=PL[i];if(P.w<=0.)continue;float a=1.-dot(n,P.xyz);s+=min(P.w,1.2)*exp(-a*700./(.6+.4*P.w));float wv=.45+1.1*ns(n*11.+P.xyz*37.)*ns(n*4.+P.xyz*13.+3.);f+=min(P.w,1.6)*exp(-a*900.*(1.6-wv)/(.3+.7*P.w));}return vec2(1.-exp(-s),1.-exp(-f));}
vec3 metal(vec3 v,vec3 n){vec3 e=normalize(cross(vec3(0,1,0),n)+1e-5),k=cross(n,e);vec3 t=tx(n);float d=.0026;
float hx=ht(normalize(n+e*d))-ht(normalize(n-e*d)),hy=ht(normalize(n+k*d))-ht(normalize(n-k*d));
vec3 b=normalize(n-(e*hx+k*hy)*.45);float land=smoothstep(.44,.56,t.r)*E;
float px=1.1/C.z;float lx=smoothstep(.35,.65,tx(normalize(n+e*px)).r)-smoothstep(.35,.65,tx(normalize(n-e*px)).r);
float ly=smoothstep(.35,.65,tx(normalize(n+k*px)).r)-smoothstep(.35,.65,tx(normalize(n-k*px)).r);
float coast=clamp(length(vec2(lx,ly))*.9,0.,1.)*E;
vec3 key=normalize(vec3(-.55,.62,.56)),eye=vec3(0,0,1),hv=normalize(key+eye);
vec3 vb=normalize(transpose3(M)*b);
float dk=max(dot(vb,key),0.),sp=pow(max(dot(vb,hv),0.),40.);
float term=smoothstep(-.12,.45,dot(v,key));
vec3 q=n*90.;q+=vec3(ns(q*.35+3.),ns(q*.35+11.),ns(q*.35+19.))*2.2;
float f=ns(q)*.5+ns(q*2.1)*.27+ns(q*4.3)*.15+ns(q*8.7)*.08;
float r1=abs(ns(q*1.3+7.)-.5),r2=abs(ns(q*3.1+13.)-.5);float vein=(1.-smoothstep(.0,.05,r1))*.8+(1.-smoothstep(.0,.035,r2))*.45;
float tex=.6+.7*f-.3*vein;
vec3 L=LND*vec3(.5,.37,.3)*tex*(.25+.9*pow(dk,1.2))*(.12+.88*term)+CST*sp*.12*term;
float so=pow(max(dot(v,hv),0.),24.),broad=pow(max(dot(v,hv),0.),5.);
vec3 O=SEA*(.32+.3*term)+RIM*(so*.08+broad*.015);
vec2 pw=pools(n);float pl=pw.x;float fl=texture2D(R,uv(n)).r*land;L+=LND*.025*fl*term;L*=1.+1.*pl;vec3 col=mix(O,L,land)+CST*coast*(.03+.09*term+.45*pl);col+=GLW*pl*(land*(.12+.22*tex)+coast*.4+.02);float fr=pow(fl,1.5)*(.7+.6*ns(n*260.+7.));col+=mix(GLW*vec3(.8,.5,.28),GLW*1.2,pw.y*pw.y)*fr*pw.y*1.9;
float rim=pow(1.-v.z,6.);col+=RIM*rim*(.08+.9*smoothstep(-.2,.7,dot(v,key)));
return col;}
vec3 glass(vec3 v,vec3 n){float px=1./C.z;float d=1.4*px;vec3 e=normalize(cross(vec3(0,1,0),n)+1e-5),k=cross(n,e);
float l0=smoothstep(.35,.65,tx(n).r);
float lx=smoothstep(.35,.65,tx(normalize(n+e*d)).r)-smoothstep(.35,.65,tx(normalize(n-e*d)).r);
float ly=smoothstep(.35,.65,tx(normalize(n+k*d)).r)-smoothstep(.35,.65,tx(normalize(n-k*d)).r);
float coast=clamp(length(vec2(lx,ly))*1.2,0.,1.);
float lat=asin(clamp(n.y,-1.,1.)),lon=atan(n.x,n.z);float st=PI/12.;
float dl=abs(fract(lat/st+.5)-.5)*st,dn=abs(fract(lon/st+.5)-.5)*st*cos(lat);
float grid=(1.-smoothstep(0.,1.1*px,dl))+(1.-smoothstep(0.,1.1*px,dn))*step(abs(lat),1.45);
grid=clamp(grid,0.,1.)*(.35+.65*v.z);
float lit=.7+.5*max(dot(n,S),0.);float sheen=pow(max(dot(v,normalize(vec3(-.45,.55,.7))),0.),6.)*.18;
vec3 col=mix(SEA,LND*lit,l0)+GRD*grid*.6+CST*coast*(.38+.4*v.z)+RIM*sheen;
float rim=pow(1.-v.z,5.);col+=RIM*rim*.55;return col;}
void main(){vec2 q=(gl_FragCoord.xy-C.xy)/C.z;float r2=dot(q,q);float d1=sqrt(r2);
if(K>.5){if(r2<1.){vec3 v=vec3(q,sqrt(1.-r2)),n=M*v;vec3 col=K>1.5?metal(v,n):glass(v,n);float a=smoothstep(1.,1.-2./C.z,d1);float g=exp(-max(d1-1.,0.)*C.z/W)*.12;
gl_FragColor=vec4(col,1.)*a+vec4(RIM*g,g)*(1.-a);}else{float g=exp(-(d1-1.)*C.z/W)*.16;gl_FragColor=vec4(RIM*g,g);}return;}
if(r2<1.){vec3 v=vec3(q,sqrt(1.-r2)),n=M*v;vec3 e=normalize(cross(vec3(0,1,0),n)+1e-5),k=cross(n,e);vec3 t=tx(n);float d=.0026;
float hx=ht(normalize(n+e*d))-ht(normalize(n-e*d)),hy=ht(normalize(n+k*d))-ht(normalize(n-k*d));
vec3 b=normalize(n-(e*hx+k*hy)*2.6);float land=smoothstep(.35,.65,t.r);
float lit=smoothstep(-.18,.35,dot(n,S));vec3 key=normalize(M*vec3(-.55,.6,.62)),eye=M*vec3(0,0,1);
float dk=max(dot(b,key),0.),sp=pow(max(dot(b,normalize(key+eye)),0.),14.);
vec3 br=mix(vec3(.26,.14,.07),vec3(.72,.44,.23),t.g);
vec3 L=br*(.1+.95*pow(dk,1.4)*mix(.6,1.,lit)+.7*lit*max(dot(b,S),0.))+vec3(1.,.72,.42)*sp*.5*mix(.55,1.,lit);
vec3 O=vec3(.014,.011,.01)+vec3(.05,.034,.022)*(dk*.35+lit*.4)+vec3(.9,.62,.36)*pow(max(dot(n,normalize(key+eye)),0.),60.)*.06;
O*=1.-.35*smoothstep(.02,.4,t.b)*(1.-land);vec3 col=mix(O,L,land);float rim=pow(1.-v.z,3.2);col+=vec3(.85,.5,.24)*rim*(.16+.5*lit);
col=pow(col,vec3(.8));float a=smoothstep(1.,1.-2./C.z,d1);float g=exp(-max(d1-1.,0.)*C.z/W)*.34;
gl_FragColor=vec4(col,1.)*a+vec4(vec3(.85,.5,.24)*g,g)*(1.-a);}
else{float g=exp(-(d1-1.)*C.z/W)*.34;gl_FragColor=vec4(vec3(.85,.5,.24)*g,g);}}`;

type EarthPicture = HTMLImageElement | ImageBitmap;
const texturePromises = new Map<string, Promise<EarthPicture>>();
/**
 * Each globe's map picture, decoded ONCE for every globe on the page, off the
 * main thread where the browser can (createImageBitmap). Measured 23 Dec 2026
 * on a 4x slowed phone: uploading the 4096 px maps from a plain image cost
 * 600 to 1,150 ms of main thread per globe, and a piece page wakes three, so
 * the scroll froze each time one came near (Adrian: "fifty times smoother").
 */
function loadEarth(src = EARTH_TEXTURE): Promise<EarthPicture> {
  let texturePromise = texturePromises.get(src);
  if (!texturePromise) {
    const viaImage = () => new Promise<EarthPicture>((resolve, reject) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('earth texture'));
      im.src = src;
    });
    texturePromise = (typeof createImageBitmap === 'function' && typeof fetch === 'function'
      ? fetch(src)
          .then((r) => (r.ok ? r.blob() : Promise.reject(new Error('earth texture'))))
          .then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))
          .catch(viaImage)
      : viaImage()
    ).catch((e) => {
      texturePromises.delete(src);
      throw e;
    });
    texturePromises.set(src, texturePromise);
  }
  return texturePromise;
}

/** The last time the page scrolled or the wheel turned, so heavy work can wait for a calm moment. */
let movedAt = 0;
if (typeof window !== 'undefined') {
  const moved = () => { movedAt = performance.now(); };
  window.addEventListener('scroll', moved, { passive: true, capture: true });
  window.addEventListener('wheel', moved, { passive: true, capture: true });
  window.addEventListener('touchmove', moved, { passive: true, capture: true });
}
/** One upload at a time, each in a quiet moment, never in the middle of a scroll. */
let calmQueue: Promise<void> = Promise.resolve();
function whenCalm(job: () => void): void {
  calmQueue = calmQueue.then(() => new Promise<void>((done) => {
    const idle = (cb: () => void) => {
      const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
      if (ric) ric(cb, { timeout: 1200 });
      else window.setTimeout(cb, 32);
    };
    const started = performance.now();
    const tryNow = () => {
      // Wait until the page has been still for a moment, but never more than three seconds.
      if (performance.now() - movedAt < 160 && performance.now() - started < 3000) {
        window.setTimeout(tryNow, 120);
        return;
      }
      idle(() => {
        try { job(); } finally { window.setTimeout(done, 0); }
      });
    };
    tryNow();
  }));
}

/** Fetches the maps a planet begins with, before it is near, so the land is already there when it is reached. */
export function warmEarth(): void {
  loadEarth(EARTH_TEXTURE_FIRST).catch(() => undefined);
}

/** Where the land is, read once from the map every planet wears. */
let landAt: LandAt | null = null;
let landAsked: Promise<LandAt | null> | null = null;
function askLand(): Promise<LandAt | null> {
  landAsked ??= loadEarth(EARTH_TEXTURE).then((im) => (landAt = landReader(im))).catch(() => { landAsked = null; return null; });
  return landAsked;
}

type RGB = [number, number, number];

/** A colour from master.css, read at runtime so no colour is written here. */
function cssColour(el: Element, name: string, fallback: RGB): RGB {
  const raw = getComputedStyle(el).getPropertyValue(name).trim();
  const hex = raw.startsWith('#') ? raw.slice(1) : '';
  if (hex.length === 6) return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
  return fallback;
}
const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;

/**
 * A radial glow drawn once to a small canvas and stamped for every light, so
 * thousands of lights cost one image draw each instead of a new gradient
 * (A34). `stops` are [offset, colour, alpha] at full brightness; brightness is
 * the stamp's globalAlpha, which scales every stop alike, as before.
 */
function glowSprite(stops: Array<[number, RGB, number]>, px = 128): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g2 = c.getContext('2d');
  if (!g2) return null;
  const r = px / 2;
  const g = g2.createRadialGradient(r, r, 0, r, r, r);
  for (const [o, col, a] of stops) g.addColorStop(o, rgba(col, a));
  g2.fillStyle = g;
  g2.beginPath();
  g2.arc(r, r, r, 0, Math.PI * 2);
  g2.fill();
  return c;
}

/**
 * A signature piece's light (G85): the same glow with four long soft rays, the
 * way a bright star reads to the eye. Light only, no outline.
 */
function raySprite(core: RGB, halo: RGB, px = 256): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g2 = c.getContext('2d');
  if (!g2) return null;
  const r = px / 2;
  g2.translate(r, r);
  g2.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 2; k += 1) {
    g2.save();
    g2.rotate((k * Math.PI) / 2);
    g2.scale(1, 0.05);
    const g = g2.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, rgba(core, 1));
    g.addColorStop(0.25, rgba(core, 0.6));
    g.addColorStop(0.6, rgba(halo, 0.22));
    g.addColorStop(1, rgba(halo, 0));
    g2.fillStyle = g;
    g2.beginPath();
    g2.arc(0, 0, r, 0, Math.PI * 2);
    g2.fill();
    g2.restore();
  }
  return c;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => v * v * (3 - 2 * v);
/** A light's true size, soft limited to the feed's range so a stray value never overdraws. */
const lightSize = (l: SceneLight | undefined) => Math.max(0.8, Math.min(1.6, Number.isFinite(l?.size) ? (l?.size as number) : 1));
/**
 * How much further the glow of a much fed piece reaches, 0 to 1 (G86: "Someone
 * who puts a lot of energy into their piece, it should raise."). Until 30
 * December 2026 such a light also stood off the ground, which near the edge
 * read as a light floating in space; now every light stays on the planet.
 */
export const lightReach = (warmth: number): number => clamp01((warmth - 0.7) / 0.3);
/** A light's glow as 0 to 1 warmth; the base glow when the scene gives none. */
const lightGlow = (l: SceneLight | undefined) => clamp01(Number.isFinite(l?.glow) ? (l?.glow as number) : 0.6);

const normalise = (v: Vec3): Vec3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/**
 * A point on the unit sphere `east` and `north` (in radii) from `at`, along
 * the surface's own east and north. `up` is the view's up, used only at the
 * poles where east is undefined. Exported for the tests.
 */
export function seatOnSphere(at: Vec3, east: number, north: number, up: Vec3 = [0, 1, 0]): Vec3 {
  let e: Vec3 = [at[2], 0, -at[0]];
  if (Math.hypot(e[0], e[2]) < 1e-6) e = [up[1] * at[2] - up[2] * at[1], up[2] * at[0] - up[0] * at[2], up[0] * at[1] - up[1] * at[0]];
  e = normalise(e);
  const n: Vec3 = [at[1] * e[2] - at[2] * e[1], at[2] * e[0] - at[0] * e[2], at[0] * e[1] - at[1] * e[0]];
  return normalise([at[0] + e[0] * east + n[0] * north, at[1] + e[1] * east + n[1] * north, at[2] + e[2] * east + n[2] * north]);
}

/**
 * Eases toward a goal with no jump in speed (a critically damped spring), so
 * wheel steps run together into one glide. From the trial Atlas Adrian picked
 * (H14, canon/blueprint/prototypes/round-8). Exported for the tests.
 */
export function smoothToward(x: number, goal: number, v: number, dt: number, time: number): [number, number] {
  const w = 2 / time;
  const e = w * dt;
  const k = 1 / (1 + e + 0.48 * e * e + 0.235 * e * e * e);
  const c = x - goal;
  const m = (v + w * c) * dt;
  return [goal + (c + m) * k, (v - w * m) * k];
}

interface View {
  r: number;
  cx: number;
  cy: number;
  lat: number;
  lng: number;
  /** 0 to 1: how much of the web of lines shows. */
  web: number;
  /** 0 to 1: how much the lights other than the focus show. */
  others: number;
}

export function createGlobe(
  host: HTMLElement,
  glCanvas: HTMLCanvasElement,
  overlay: HTMLCanvasElement,
  mode: GlobeMode,
  still: boolean,
): GlobeHandle {
  /** The planets a visitor can come closer to: all but the one held behind a piece and the keeper's own moment. */
  const zooms = mode === 'atlas' || mode === 'horizon' || mode === 'standing' || mode === 'pullback';
  const gl = glCanvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true });
  const ctx = overlay.getContext('2d');
  const light = cssColour(host, '--color-v2-globe-light', [255, 233, 196]);
  const glow = cssColour(host, '--color-v2-globe-glow', [240, 160, 80]);
  const arcColour = cssColour(host, '--color-v2-globe-arc', [226, 172, 104]);
  // Stamps for the many: a light's glow (G37), a crowd's haze, a line's travelling light.
  const lightSprite = glowSprite([[0, light, 1], [0.12, light, 0.85], [0.3, glow, 0.42], [0.6, glow, 0.12], [1, glow, 0]]);
  const hazeSprite = glowSprite([[0, arcColour, 0.16], [1, arcColour, 0]]);
  const legacyLight = cssColour(host, '--color-v2-globe-legacy', [255, 211, 107]);
  const legacyNumber = cssColour(host, '--color-v2-globe-legacy-number', [255, 129, 56]);
  const legacyGlow = cssColour(host, '--color-v2-globe-legacy-glow', [181, 72, 15]);
  const legacySprite = glowSprite([[0, legacyLight, 1], [0.12, legacyLight, 0.85], [0.3, legacyGlow, 0.5], [0.6, legacyGlow, 0.15], [1, legacyGlow, 0]]);
  const starSprite = raySprite(light, glow);
  const legacyStarSprite = raySprite(legacyLight, legacyGlow);
  const pulseSprite = glowSprite([[0, light, 0.9], [1, light, 0]], 32);
  const ground = cssColour(host, '--color-v2-ground', [20, 16, 11]);
  const raised = cssColour(host, '--color-v2-raised', [34, 26, 19]);
  const brassDeep = cssColour(host, '--color-v2-brass-deep', [138, 107, 58]);

  let program: WebGLProgram | null = null;
  let uC: WebGLUniformLocation | null = null;
  let uM: WebGLUniformLocation | null = null;
  let uS: WebGLUniformLocation | null = null;
  let uW: WebGLUniformLocation | null = null;
  /** The lit Earth: where people tend, the land around them warms (up to 32 places, strongest first). */
  let uPL: WebGLUniformLocation | null = null;
  const poolData = new Float32Array(32 * 4);
  const skinName = getComputedStyle(host).getPropertyValue('--v2-globe-skin').trim();
  const skin = skinName === 'relief' ? 0 : skinName === 'glass' ? 1 : 2;
  const skinColours = {
    SEA: cssColour(host, '--color-v2-globe-sea', [11, 9, 8]),
    LND: cssColour(host, '--color-v2-globe-land', [37, 29, 22]),
    CST: cssColour(host, '--color-v2-globe-coast', [201, 154, 98]),
    GRD: cssColour(host, '--color-v2-globe-grid', [58, 46, 34]),
    RIM: cssColour(host, '--color-v2-globe-rim', [185, 138, 85]),
  };
  let uE: WebGLUniformLocation | null = null;
  let textureReady = false;
  /** How far the land has come up out of the dark since its picture arrived, 0 to 1. */
  let landShown = 0;
  let landFrom = 0;
  /** Whether this device can take the 8k Earth, and whether it has been asked for yet. */
  let canFine = false;
  let fineAsked = false;
  let earthTex: WebGLTexture | null = null;
  /** 1, 2 or 3: which size of the map the planet wears. */
  let earthRank = 0;
  let destroyed = false;

  if (gl) {
    try {
      const p = gl.createProgram()!;
      for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
        gl.attachShader(p, s);
      }
      gl.bindAttribLocation(p, 0, 'p');
      gl.linkProgram(p);
      gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      uC = gl.getUniformLocation(p, 'C');
      uM = gl.getUniformLocation(p, 'M');
      uS = gl.getUniformLocation(p, 'S');
      uW = gl.getUniformLocation(p, 'W');
      uPL = gl.getUniformLocation(p, 'PL');
      uE = gl.getUniformLocation(p, 'E');
      gl.uniform3f(gl.getUniformLocation(p, 'GLW'), glow[0] / 255, glow[1] / 255, glow[2] / 255);
      gl.uniform1f(gl.getUniformLocation(p, 'K'), skin);
      for (const [name, c] of Object.entries(skinColours)) {
        gl.uniform3f(gl.getUniformLocation(p, name), c[0] / 255, c[1] / 255, c[2] / 255);
      }
      program = p;
      const fine = zooms && (gl.getParameter(gl.MAX_TEXTURE_SIZE) as number) >= 8192;
      gl.uniform1i(gl.getUniformLocation(p, 'T'), 0);
      gl.uniform1i(gl.getUniformLocation(p, 'R'), 1);
      // Where light travels: Earth's real rivers and valleys (FLOW_TEXTURE). Until it
      // arrives, a black texture stands in so the land draws without it.
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array([0]));
      gl.activeTexture(gl.TEXTURE0);
      loadEarth(FLOW_TEXTURE)
        .then((im) => whenCalm(() => {
          if (destroyed) return;
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
          // RGB, as the picture is: the shader reads only red, and asking for one channel made the browser convert every pixel on the main thread.
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.activeTexture(gl.TEXTURE0);
          earthKey = '';
          kick();
        }))
        .catch(() => undefined);
      // The 8k Earth waits until someone looks closer (zoom past FINE_AT): uploading it on arrival cost a long
      // stall and about 100 MB of graphics memory on a phone, for detail nobody sees at the whole-planet view.
      canFine = fine;
      // Until a map arrives the planet is a dark world with its lit rim, never a rough drawing of the land.
      gl.bindTexture(gl.TEXTURE_2D, (earthTex = gl.createTexture()));
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]));
      earthAt(EARTH_TEXTURE_FIRST);
      earthAt(EARTH_TEXTURE);
    } catch {
      program = null;
    }
  }

  /** Puts an Earth picture on the planet once it has loaded and the page is calm. */
  function earthAt(url: string) {
    if (!gl) return;
    loadEarth(url)
        // The first small map is light enough to go up at once; the large ones wait for a quiet moment.
        .then((im) => (url === EARTH_TEXTURE_FIRST ? (job: () => void) => job() : whenCalm)(() => {
          // A smaller map never replaces a larger one if it is late.
          const rank = [EARTH_TEXTURE_FIRST, EARTH_TEXTURE, EARTH_TEXTURE_FINE].indexOf(url) + 1;
          if (destroyed || rank < earthRank) return;
          earthRank = rank;
          gl.activeTexture(gl.TEXTURE0);
          const tex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, tex);
          if (earthTex) gl.deleteTexture(earthTex);
          earthTex = tex;
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          textureReady = true;
          earthKey = '';
          kick();
        }))
        .catch(() => undefined);
  }

  let scene: GlobeScene = { lights: [], centre: { lat: -8.51, lng: 115.26 } };
  let points: Vec3[] = [];
  let sceneLights: SceneLight[] = [];
  let edges: Edge[] = [];
  let focusIndex = -1;
  let progress = 0;
  /** How far the pull back's planet has risen into place. */
  let arrive = 1;
  let visible = true;
  let dive = 0;
  let spin = 0; // degrees turned since the scene was set
  let velocity = 0;
  let drag: { x: number; y: number } | null = null;
  // Zoom and tilt on the Atlas (G31), with an eased target so a fly-to glides.
  let zoom = 1;
  let zoomGoal = 1;
  let tilt = 12;
  let tiltGoal = 12;
  let spinGoal: number | null = null;
  // The pull back's turn toward a place (lookAt), as offsets from the scene's centre.
  let look = { lat: 0, lng: 0 };
  let lookGoal = { lat: 0, lng: 0 };
  // Spring speeds for zoom, tilt and turn, and one flight between two views (trial Atlas, H14).
  let vz = 0;
  let vt = 0;
  let vs = 0;
  let flight: { t0?: number; ms: number; z0: number; z1: number; s0: number; s1: number; a0: number; a1: number; dip: number } | null = null;
  let lastTouch = 0;
  let focusListener: ((p: FocusPoint | null) => void) | null = null;
  let pickListener: ((index: number) => void) | null = null;
  let hereListener: ((members: number[] | null) => void) | null = null;
  let hereKey = '';
  let hereFirst = -1;
  let lastLightPos: Array<[number, number] | undefined> = [];
  // Many lights at one place (G30): the places, the web between places, the
  // clusters at the current zoom, and each light's eased offset in pixels.
  let placeEdges: Edge[] = [];
  let clusters: Cluster[] = [];
  let clusterOf: number[] = [];
  let kin: KinLine[] = [];
  let kinKey = '';
  let clusterKey = '';
  /** Where each light is seated on the planet, eased, in world space (so a turn never leaves it behind). */
  let seats: Array<Vec3 | undefined> = [];
  let anyCrowd = false;
  /** Each light's own spot on its place's land, the room round it in radians, and how many share the place. */
  let spots: Vec3[] = [];
  let rooms: number[] = [];
  let shares: number[] = [];
  let crowds: Array<{ vec: Vec3; members: number[]; room: number }> = [];
  const seatOnLand = () => {
    crowds = places(scene.lights).map((pl) => {
      const { spots: found, room } = landSeats(pl.lat, pl.lng, pl.members.length, landAt);
      // The bigger pieces stand nearer the middle of their place (A25).
      [...pl.members]
        .sort((x, y) => (sceneLights[y]?.size ?? 1) - (sceneLights[x]?.size ?? 1) || x - y)
        .forEach((m, k) => {
          spots[m] = toVec(found[k].lat, found[k].lng);
          rooms[m] = (room * Math.PI) / 180;
          shares[m] = pl.members.length;
        });
      return { vec: toVec(found[0].lat, found[0].lng), members: pl.members, room: (room * Math.PI) / 180 };
    });
  };
  /** How present each light is (G86), eased toward what the page asked for. */
  let levels: readonly number[] | null = null;
  let presence: number[] = [];
  let settling = false;
  let orderOn = false;
  let chosenKey: string | null = null;
  let courier: { from: number; to: number; ms: number; t0?: number } | null = null;
  const courierAt = (t: number) => {
    if (!courier) return 0;
    courier.t0 ??= t;
    return still ? 1 : clamp01((t - courier.t0) / courier.ms);
  };
  const levelOf = (i: number) => levels?.[i] ?? 1;
  /** True while the grid's lines are on screen and moving (pulses, breath). */
  let webAlive = false;
  /** A26 hover: the place the pointer rests on, its lines awake. */
  let hoverCluster = -1;
  let placeFirst: number[] = [];
  let lastAnchors: Array<[number, number, number]> = [];
  let lastView: { V: View; X: Vec3; Y: Vec3; Z: Vec3 } | null = null;

  /** The place on the globe under a screen point, or null off the globe. */
  function unproject(x: number, y: number): { lat: number; lng: number } | null {
    if (!lastView) return null;
    const { V, X, Y, Z } = lastView;
    const qx = (x - V.cx) / V.r;
    const qy = -(y - V.cy) / V.r;
    const q2 = qx * qx + qy * qy;
    if (q2 >= 1) return null;
    const qz = Math.sqrt(1 - q2);
    const p = [0, 1, 2].map((i) => X[i] * qx + Y[i] * qy + Z[i] * qz);
    return { lat: (Math.asin(Math.max(-1, Math.min(1, p[1]))) * 180) / Math.PI, lng: (Math.atan2(p[0], p[2]) * 180) / Math.PI };
  }
  const pointers = new Map<number, { x: number; y: number }>();
  let raf = 0;
  let last = 0;
  let ignition: { index: number; frame: IgnitionFrame } | null = null;

  const idle = () => performance.now() - lastTouch > 4000;
  const turning = () => !still && (mode === 'behind' || mode === 'piece' || (mode === 'atlas' && zoom < 1.4 && idle()));
  /** The whole planet stands before the visitor, so it can be turned and come closer to. */
  const free = () => zooms && ((mode !== 'standing' && mode !== 'pullback') || (progress > 0.97 && dive === 0));
  const easing = () => !!flight || Math.abs(look.lat - lookGoal.lat) + Math.abs(look.lng - lookGoal.lng) > 1e-2 || Math.abs(Math.log(zoom / zoomGoal)) > 1e-3 || Math.abs(tilt - tiltGoal) > 1e-2 || spinGoal !== null;

  function view(w: number, h: number): View {
    const c = scene.centre;
    switch (mode) {
      case 'horizon': {
        // G2: the curve of a huge world along the bottom, the light near the limb.
        const far = Math.max(w * 0.78, Math.min(h * 1.6, w * 1.6));
        const r = far * zoom;
        // Coming closer, the place itself moves from under the rim to the middle and turns to face you.
        const m = ease(clamp01(Math.log(zoom) / Math.log(5)));
        const back = 62 * (1 - m);
        const y0 = h * HORIZON_TOP + far * (1 - Math.sin((62 * Math.PI) / 180));
        const y = y0 + (h * 0.42 - y0) * m;
        return { r, cx: w / 2, cy: y + r * Math.sin((back * Math.PI) / 180), lat: c.lat - back + (tilt - 12), lng: c.lng - spin, web: 1, others: 1 };
      }
      case 'pullback': {
        const e = ease(clamp01((progress - 0.08) / 0.84));
        const R = Math.min(h * 0.34, w * 0.42);
        const r = R * Math.pow(9, 1 - e);
        const rise = arriving(r, h, arrive);
        return {
          r: r * zoom,
          cx: w / 2,
          cy: rise.cy,
          lat: c.lat + look.lat + (tilt - 12),
          lng: c.lng + look.lng + rise.turn - spin,
          web: still ? 1 : clamp01((e - 0.55) / 0.4),
          others: still ? 1 : clamp01((e - 0.35) / 0.4),
        };
      }
      case 'standing': {
        const f = standingFrame(w, h, progress);
        // The opening (Adrian, 16 December 2026, R21, his Metamorphosis look
        // A): the piece stands above the curve of the planet, its light just
        // under the rim. As `progress` runs from 0 to 1 the planet rises and
        // draws back, without ever zooming in first, until the whole globe
        // sits with that light at PULLBACK_CENTRE, where the shrinking piece
        // lands.
        const e = f.e;
        // Going in: the planet turns back to face the place, then comes up to meet the visitor.
        const down = clamp01(dive);
        const turned = (((spin + 180) % 360) + 360) % 360 - 180;
        return {
          r: f.r * zoom * Math.pow(DIVE, down * down * (3 - 2 * down)),
          cx: w / 2,
          cy: f.cy,
          lat: c.lat + look.lat - f.tilt + (tilt - 12),
          // R41: while the opening holds the globe, it keeps turning (the page turns it through turn()).
          lng: c.lng + look.lng + RISE_TURN * (1 - clamp01(arrive)) - turned * (1 - ease(clamp01(dive / 0.45))),
          web: still ? 1 : clamp01((e - 0.55) / 0.4),
          others: still ? 1 : clamp01((e - 0.35) / 0.4),
        };
      }
      case 'ignition': {
        const at = ignition?.frame.centre ?? c;
        return { r: Math.min(w, h) * 0.42, cx: w / 2, cy: h / 2, lat: at.lat, lng: at.lng, web: 1, others: 1 };
      }
      case 'piece': {
        // The piece's own light faces the viewer just below the middle of the
        // globe, and the world sways gently around it, so the line from the
        // store tag always finds it (Adrian, 16 December 2026: "you can see the
        // globe and you can see it connected into there").
        // Ruling P22 (Adrian, 16 December 2026, on Metamorphosis: "Maybe
        // there's a planet underneath it that's a half sphere"): the world is
        // a half sphere rising from the foot of the stage, its middle on the
        // bottom edge, and the piece's light sits up on its shoulder, facing
        // you, under the work.
        const sway = still ? 0 : 16 * Math.sin(performance.now() / 6500);
        const r = Math.min(w * 0.42, h * 0.95);
        return { r, cx: w / 2, cy: h, lat: c.lat - 38, lng: c.lng + sway, web: 1, others: 1 };
      }
      case 'behind':
        return { r: Math.min(w, h) * 0.47, cx: w / 2, cy: h / 2, lat: 10, lng: c.lng - spin, web: 1, others: 1 };
      default:
        return { r: Math.min(w, h) * atlasShare(w, h) * zoom, cx: w / 2, cy: h / 2, lat: tilt, lng: c.lng - spin, web: 1, others: 1 };
    }
  }

  function frame(t: number) {
    raf = 0;
    if (destroyed) return;
    const dt = Math.min(50, t - last || 16);
    last = t;
    if (!drag) {
      spin += velocity;
      velocity *= 0.92;
      if (Math.abs(velocity) < 0.005) velocity = 0;
      // The idle drift carries the surface west (right to left), as the
      // Mandala Codes globe does.
      if (turning()) spin -= dt * 0.0016 * (mode === 'atlas' ? 1.6 : 1);
    }
    // Ease toward a zoom, tilt or turn goal (wheel, pinch, fly-to): a flight
    // between two views, or a spring that never jumps in speed (trial Atlas, H14).
    const k = still ? 1 : 0.14;
    look = { lat: look.lat + (lookGoal.lat - look.lat) * k * 0.6, lng: look.lng + (lookGoal.lng - look.lng) * k * 0.6 };
    if (flight) {
      flight.t0 ??= t;
      const u = still ? 1 : Math.max(0, Math.min(1, (t - flight.t0) / flight.ms));
      const e = u * u * u * (u * (u * 6 - 15) + 10);
      const { z0, z1 } = flight;
      zoom = clampZoom(Math.exp(Math.log(z0) + (Math.log(z1) - Math.log(z0)) * e - flight.dip * Math.sin(Math.PI * e)));
      // Turn so the goal stays under the eye as the planet grows or shrinks.
      const far = Math.abs(Math.log(z1 / z0)) > 0.2;
      const sh = u >= 1 ? 1 : far && flight.dip === 0 ? Math.max(0, Math.min(1, (1 - z0 / zoom) / (1 - z0 / z1))) : e;
      spin = flight.s0 + (flight.s1 - flight.s0) * sh;
      tilt = flight.a0 + (flight.a1 - flight.a0) * sh;
      if (u >= 1) {
        flight = null;
        zoom = zoomGoal;
        tilt = tiltGoal;
        spinGoal = null;
      }
      vz = vt = vs = 0;
    } else if (still) {
      zoom = zoomGoal;
      tilt = tiltGoal;
      if (spinGoal !== null) spin = spinGoal;
      spinGoal = null;
    } else {
      const ds = Math.min(0.05, dt / 1000);
      let lz: number;
      [lz, vz] = smoothToward(Math.log(zoom), Math.log(zoomGoal), vz, ds, 0.2);
      zoom = Math.exp(lz);
      [tilt, vt] = smoothToward(tilt, tiltGoal, vt, ds, 0.2);
      if (spinGoal !== null) {
        [spin, vs] = smoothToward(spin, spinGoal, vs, ds, 0.2);
        if (Math.abs(spinGoal - spin) < 0.002) spinGoal = null;
      }
    }
    if (canFine && !fineAsked && Math.max(zoom, zoomGoal) >= FINE_AT) {
      fineAsked = true;
      earthAt(EARTH_TEXTURE_FINE);
    }
    if (textureReady && landShown < 1) {
      // By the clock, not by the frame, so a slow phone is not kept waiting for its land.
      landFrom ||= t;
      landShown = still ? 1 : clamp01((t - landFrom) / 900);
    }
    draw(t, dt);
    // Once the works have taken its place the planet costs nothing.
    if (dive >= 1) return;
    if (visible && !document.hidden && (turning() || drag || velocity !== 0 || easing() || settling || (textureReady && landShown < 1) || courier || ((anyCrowd || webAlive) && !still))) kick();
  }

  function kick() {
    if (!raf && !destroyed && visible) raf = requestAnimationFrame(frame);
  }

  /**
   * The lit Earth (Adrian, 18 December 2026, round four): there are no lines at
   * rest; the glow lights the land. Places are gathered at a fixed size on the
   * planet, and each one's warmth is its pieces' size times their glow, so a
   * coast where people tend shines and a quiet place barely warms.
   */
  let poolKey = '';
  /** What the drawn Earth was made from: while only the lights stir on it, it is not drawn again. */
  let earthKey = '';
  function landPools(): Float32Array {
    const key = `${points.length}|${sceneLights.map((l, i) => `${lightGlow(l).toFixed(2)}:${(presence[i] ?? 1).toFixed(1)}`).join()}`;
    if (key === poolKey) return poolData;
    poolKey = key;
    poolData.fill(0);
    const { clusters: gathered } = clusterLights(sceneLights, 0.05);
    gathered
      .map((c) => ({ vec: c.vec, w: c.members.reduce((sum, m) => sum + (presence[m] ?? 1) * lightSize(sceneLights[m]) * (0.25 + lightGlow(sceneLights[m])), 0) }))
      .sort((a, b) => b.w - a.w)
      .slice(0, 32)
      .forEach((pl, i) => poolData.set([pl.vec[0], pl.vec[1], pl.vec[2], Math.min(2.4, 0.35 * pl.w)], i * 4));
    return poolData;
  }

  function draw(t: number, dt = 16) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = overlay.clientWidth;
    const h = overlay.clientHeight;
    if (!w || !h || !ctx) return;
    for (const c of [glCanvas, overlay]) {
      const cw = Math.round(w * dpr);
      const ch = Math.round(h * dpr);
      if (c.width !== cw || c.height !== ch) {
        c.width = cw;
        c.height = ch;
      }
    }
    const V = view(w, h);
    const a = V.lng * (Math.PI / 180);
    const b = V.lat * (Math.PI / 180);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const cb = Math.cos(b);
    const sb = Math.sin(b);
    const X: Vec3 = [ca, 0, -sa];
    const Y: Vec3 = [-sb * sa, cb, -sb * ca];
    const Z: Vec3 = [cb * sa, sb, cb * ca];
    const pr = (p: Vec3): [number, number, number] => [V.cx + dot(p, X) * V.r, V.cy - dot(p, Y) * V.r, dot(p, Z)];
    lastView = { V, X, Y, Z };
    settling = false;
    const settle = still ? 1 : 1 - Math.exp(-dt / 260);
    points.forEach((_, i) => {
      const goal = levelOf(i);
      const now = presence[i] ?? goal;
      const next = Math.abs(goal - now) < 0.01 ? goal : now + (goal - now) * settle;
      if (next !== goal) settling = true;
      presence[i] = next;
    });

    const sphere = !!(gl && program);
    const pools = landPools();
    const drawnFrom = [glCanvas.width, glCanvas.height, V.cx, V.cy, V.r, V.lat, V.lng, landShown, poolKey].join();
    if (gl && program && drawnFrom !== earthKey) {
      earthKey = drawnFrom;
      gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (sphere) {
        // A fixed key light from the upper front, in view space, turned into the world.
        const s: Vec3 = [-0.25, 0.62, 0.74];
        const S: Vec3 = [0, 1, 2].map((i) => X[i] * s[0] + Y[i] * s[1] + Z[i] * s[2]) as Vec3;
        gl.uniform3f(uC, V.cx * dpr, (h - V.cy) * dpr, V.r * dpr);
        gl.uniformMatrix3fv(uM, false, [...X, ...Y, ...Z]);
        gl.uniform3fv(uS, S);
        // The warm glow on the limb, in device pixels; it must fade out before the canvas edge.
        const margin = Math.max(4, mode === 'horizon' ? Math.max(24, V.cy - V.r) : Math.min(V.cx, w - V.cx, V.cy, h - V.cy) - V.r);
        gl.uniform1f(uW, Math.max(2, Math.min(28, V.r * 0.08, margin / 4)) * dpr);
        if (uE) gl.uniform1f(uE, ease(landShown));
        if (uPL) gl.uniform4fv(uPL, pools);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (!sphere) drawFallback(V, pr);

    // Many lights at one place (G30, G31): gather lights closer than CLUSTER_PX on screen.
    const key = `${points.length}|${Math.round(Math.log(V.r) * 12)}`;
    if (key !== clusterKey) {
      clusterKey = key;
      ({ clusters, clusterOf } = clusterLights(sceneLights, CLUSTER_PX / V.r));
    }
    const clock = still ? 0 : t;
    const anchors = clusters.map((c) => pr(c.vec));
    // Time based, so a slow device still settles in about half a second.
    const ease01 = still ? 1 : 1 - Math.exp(-dt / 110);
    anyCrowd = false;
    points.forEach((p, i) => {
      // Every light has its own fixed spot on real land (A27, landSeats.ts), so it turns, grows and foreshortens with
      // the ground. In a crowd it stirs a little round that spot, never further than the room it has (A25).
      const spot = spots[i] ?? p;
      const stir = still || (shares[i] ?? 1) < 2 ? 0 : Math.min(2.5, (rooms[i] ?? 0) * V.r * 0.3);
      let goal = spot;
      if (stir > 0.2) {
        anyCrowd = true;
        const a = (clock / 1000) * (0.18 + 0.42 * seeded(i, 6)) * (seeded(i, 7) < 0.5 ? -1 : 1) + seeded(i, 8) * Math.PI * 2;
        goal = seatOnSphere(spot, (Math.cos(a) * stir) / V.r, (Math.sin(a) * stir * 0.7) / V.r, Y);
      }
      const o = seats[i] ?? goal;
      const q = normalise([o[0] + (goal[0] - o[0]) * ease01, o[1] + (goal[1] - o[1]) * ease01, o[2] + (goal[2] - o[2]) * ease01]);
      seats[i] = q;
      if (Math.abs(goal[0] - q[0]) + Math.abs(goal[1] - q[1]) + Math.abs(goal[2] - q[2]) > 0.3 / V.r) anyCrowd = true;
    });

    // The grid lines (A26): low arcs that rise a little off the planet and
    // trace its curve, piece to piece. Each idea is a switch in GRID_LOOK.
    // A line shows where it faces the viewer or stands clear of the disc,
    // and only faintly where the planet is in front of it.
    const look = GRID_LOOK;
    const feedOf = clusters.map((c) => c.members.reduce((sum, m) => sum + lightGlow(sceneLights[m]), 0) / Math.max(1, c.members.length));
    const breath = still ? 1 : gridBreath(t, look);
    const shown = (q: readonly [number, number, number]) =>
      (q[2] > 0 || Math.hypot(q[0] - V.cx, q[1] - V.cy) > V.r ? 1 : 0.08);
    // Strokes are gathered by width and strength and drawn together at the end,
    // one stroke per kind instead of one per piece of line, so thousands of
    // lines stay smooth (A34). Rounded to steps too small to see.
    const strokes = new Map<string, { path: Path2D; width: number; colour: RGB; alpha: number }>();
    const segment = (x0: number, y0: number, x1: number, y1: number, width: number, colour: RGB, alpha: number) => {
      if (alpha < 0.004) return;
      const wq = Math.round(width * 10) / 10;
      const aq = Math.round(alpha * 60) / 60;
      const k = `${colour.join()}|${wq}|${aq}`;
      let st = strokes.get(k);
      if (!st) {
        st = { path: new Path2D(), width: wq, colour, alpha: aq };
        strokes.set(k, st);
      }
      st.path.moveTo(x0, y0);
      st.path.lineTo(x1, y1);
    };
    const flushStrokes = () => {
      ctx.lineCap = 'round';
      for (const st of strokes.values()) {
        ctx.lineWidth = st.width;
        ctx.strokeStyle = rgba(st.colour, st.alpha);
        ctx.stroke(st.path);
      }
      strokes.clear();
    };
    const pulses: Array<[number, number, number, HTMLCanvasElement]> = [];
    const flushPulses = () => {
      for (const [x, y, a, sprite] of pulses) {
        ctx.globalAlpha = a;
        ctx.drawImage(sprite, x - 4, y - 4, 8, 8);
      }
      ctx.globalAlpha = 1;
      pulses.length = 0;
    };
    const traceArc = (pa: Vec3, pb: Vec3, drawn: number, width: number, colour: RGB, alpha: number, edge: number, fa: number, fb: number) => {
      // Both ends well behind the planet: nothing of the low arc can show.
      if (dot(pa, Z) < -0.12 && dot(pb, Z) < -0.12) return false;
      // Kept inside the picture and under the words above it: on a phone the planet almost fills its box, so the arc runs lower.
      const room = Math.min(0.09, (Math.min(V.cx, V.cy) - 3) / V.r - 1);
      const lift = Math.min(arcLift(pa, pb, look), mode === 'atlas' && V.r < Math.min(V.cx, V.cy) ? Math.max(0.005, room) : 1);
      const pts = arcPath(pa, pb, lift, drawn).map(pr);
      if (pts.every((q) => shown(q) < 1)) return false;
      const fed = arcFed(fa, fb, look);
      // The faint ground trace under the arc, on the facing side only.
      if (look.ground && drawn >= 1) {
        const under = arcPath(pa, pb, 0, 1).map(pr);
        for (let k = 0; k < under.length - 1; k += 1) {
          if (under[k][2] <= 0 || under[k + 1][2] <= 0) continue;
          segment(under[k][0], under[k][1], under[k + 1][0], under[k + 1][1], 0.6, colour, 0.16 * alpha * fed);
        }
      }
      const n = pts.length - 1;
      for (let k = 0; k < n; k += 1) {
        const u = ((k + 0.5) / n) * drawn;
        const vis = Math.min(shown(pts[k]), shown(pts[k + 1]));
        segment(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], width * arcTaper(u, look), colour, alpha * fed * vis * breath);
      }
      // A small light travels the line, slower on the long ones.
      if (look.pulse && !still && drawn >= 1 && edge >= 0) {
        const at = pulseAt(t, pa, pb, edge);
        const q = pr(arcPoint(pa, pb, at, lift));
        const vis = shown(q);
        const sprite = colour === legacyNumber ? legacySprite : pulseSprite;
        if (vis >= 1 && sprite) pulses.push([q[0], q[1], Math.min(1, alpha * fed), sprite]);
      }
      return true;
    };
    webAlive = false;
    if (V.web > 0.01) {
      const seen = new Set<string>();
      const focusCluster = focusIndex >= 0 ? clusterOf[focusIndex] : -1;
      const woken = look.hover && hoverCluster >= 0 && hoverCluster < clusters.length ? hoverCluster : -1;
      let edge = 0;
      // G53, G54: no lines at rest, and a touched light (or this page's piece) raises threads to its kin only,
      // never to its neighbours or to where it was made. The exact same design: clear. The same series: very faint.
      const litKey = `${focusCluster}|${woken}|${clusters.length}`;
      if (litKey !== kinKey) {
        kinKey = litKey;
        kin = look.atRest ? [] : kinLines(sceneLights, clusterOf, [focusCluster, woken]);
      }
      for (const line of kin) {
        const ci = line.a;
        const cj = line.b;
        if (ignition && (ci === clusterOf[ignition.index] || cj === clusterOf[ignition.index])) continue;
        edge += 1;
        const clear = line.kin === 'design';
        const alpha = (clear ? 0.8 : 0.2) * V.web * (woken >= 0 ? 1.4 : 1);
        if (traceArc(clusters[ci].vec, clusters[cj].vec, 1, clear ? 1.4 : 0.8, arcColour, Math.min(1, alpha), edge, feedOf[ci], feedOf[cj])) webAlive = true;
      }
      // The old standing web, kept only for the look switch GRID_LOOK.atRest (off since G53).
      if (look.atRest) for (const [pi, pj] of placeEdges) {
        const ci = clusterOf[placeFirst[pi]];
        const cj = clusterOf[placeFirst[pj]];
        if (ci === undefined || cj === undefined || ci === cj) continue;
        const ek = ci < cj ? `${ci}-${cj}` : `${cj}-${ci}`;
        if (seen.has(ek)) continue;
        seen.add(ek);
        edge += 1;
        if (traceArc(clusters[ci].vec, clusters[cj].vec, 1, 0.9, arcColour, Math.min(1, 0.32 * V.web), edge, feedOf[ci], feedOf[cj])) webAlive = true;
      }
    }
    // G82: one line joins the pieces in the order people joined, 1 to 2 to 3, and legacy pieces have the same in their
    // own colour. It leaves out whatever a filter leaves out, and grows fainter as it grows longer, so it stays a web.
    if (orderOn && !ignition) {
      const awake = sceneLights.findIndex((l) => l.key && l.key === chosenKey);
      const near = awake >= 0 ? awake : hoverCluster >= 0 ? sceneLights.findIndex((l, i) => l.number && clusterOf[i] === hoverCluster) : -1;
      for (const old of [false, true]) {
        const colour = old ? legacyNumber : arcColour;
        const chain = sceneLights.map((_, i) => i)
          .filter((i) => sceneLights[i].number && Boolean(sceneLights[i].legacy) === old && levelOf(i) > 0.5 && points[i])
          .sort((a, b) => Math.abs(sceneLights[a].number!) - Math.abs(sceneLights[b].number!));
        const woken = near >= 0 && Boolean(sceneLights[near].legacy) === old;
        const rest = Math.max(0.2, 0.6 * Math.min(1, Math.sqrt(24 / Math.max(1, chain.length))));
        for (let k = 0; k < chain.length - 1; k += 1) {
          const [a, b] = [chain[k], chain[k + 1]];
          const own = woken && (a === near || b === near);
          const alpha = own ? 1 : woken ? Math.min(0.8, rest * 1.3) : ORDER_LINE === 'always' || levels?.includes(0) ? rest * (near >= 0 ? 0.6 : 1) : 0;
          if (alpha && traceArc(seats[a] ?? points[a], seats[b] ?? points[b], 1, own ? 2 : 1.3, colour, alpha, k, 1, 1)) webAlive = true;
        }
        if (courier && Boolean(sceneLights[courier.to].legacy) === old && points[courier.from] && points[courier.to]) {
          traceArc(seats[courier.from] ?? points[courier.from], seats[courier.to] ?? points[courier.to], ease(courierAt(t)), 1.6, colour, 0.9, -1, 1, 1);
        }
      }
    }
    flushStrokes();
    flushPulses();

    // Ignition's lines: from the new light, each drawn part way, kin warmer. Warm ink, never brass.
    if (ignition && points[ignition.index]) {
      for (const line of ignition.frame.lines) {
        if (line.drawn <= 0 || !points[line.to]) continue;
        traceArc(points[ignition.index], points[line.to], line.drawn, line.kin ? 1.5 : 1.1, line.kin ? glow : light, line.kin ? 0.85 : 0.6, -1, 1, 1);
      }
      flushStrokes();
    }

    // A gathered place is a loose cloud (A25): no rings, only a faint warm
    // haze where the lights gather and the one point they drift round (G30).
    // Held inside the planet's disc, so near the limb it never spills into space (A27).
    ctx.save();
    ctx.beginPath();
    ctx.arc(V.cx, V.cy, V.r, 0, Math.PI * 2);
    ctx.clip();
    for (const c of crowds) {
      if (c.members.length < 2 || !hazeSprite) continue;
      const a = pr(c.vec);
      if (a[2] < 0.05) continue;
      const reach = Math.max(12, c.room * V.r * Math.sqrt(c.members.length) * 1.5);
      ctx.globalAlpha = V.others * Math.max(...c.members.slice(0, 40).map((m) => presence[m] ?? 1));
      ctx.drawImage(hazeSprite, a[0] - reach, a[1] - reach, reach * 2, reach * 2);
      ctx.globalAlpha = 1;
    }

    lastLightPos = [];
    // The lights: each work its own dot, at its place plus its orbit offset.
    // Added as light, so a glow still shines on the bright land.
    // Still inside the planet's disc: no glow or ray ever spills past its edge into space.
    ctx.globalCompositeOperation = 'lighter';
    // Closer in, each light is a little larger, as anything is when you walk up to it.
    const nearer = Math.min(2.2, 1 + 0.26 * Math.max(0, Math.log2((V.r * 2) / Math.max(1, Math.min(w, h))) - (mode === 'horizon' ? 1.5 : 0)));
    points.forEach((p, i) => {
      const seat = seats[i] ?? p;
      const here = presence[i] ?? 1;
      if (here < 0.01) return;
      const c = pr(seat);
      // It comes up softly over the horizon.
      const over = clamp01((c[2] - 0.02) / 0.16);
      if (over <= 0) return;
      lastLightPos[i] = [c[0], c[1]];
      const isFocus = i === focusIndex;
      const igniting = ignition && i === ignition.index ? ignition.frame : null;
      const alpha = igniting ? igniting.lightPresence : (isFocus ? 1 : V.others) * here * over;
      if (alpha < 0.01) return;
      const crowded = (shares[i] ?? 1) > 1;
      // From far off the lights of one place stand close together, so each is drawn smaller and they read as one bright place.
      const packed = crowded ? Math.max(0.3, Math.min(1, ((rooms[i] ?? 0) * V.r) / 7)) : 1;
      const pulse = still ? 1 : 1 + 0.14 * Math.sin(t / 900 + i * 1.7);
      // Each dot is a glow (G37): brightest at the centre, fading out. How far
      // it fades is the piece (size, G1); how bright it is is the feeding (G2).
      const s = lightSize(sceneLights[i]);
      const warmth = igniting ? clamp01(igniting.lightGlow) : lightGlow(sceneLights[i]);
      const z = 3.1 * s * (mode === 'horizon' ? 1.1 : 1) * (!igniting && (turning() || mode === 'pullback' || mode === 'standing') ? pulse : 1) * packed * nearer;
      // In a crowd the glows are shorter, so each light stays its own.
      const own = z * 4 * (crowded ? 0.75 : 1) * (1 + 0.35 * lightReach(warmth));
      // In a crowd no glow reaches far past its neighbours, so the lights stay lights and never melt into one blot.
      const reach = crowded ? Math.min(own, Math.max(3.2, (rooms[i] ?? 0) * V.r * 1.7)) : own;
      const bright = (0.45 + 0.75 * warmth) * alpha * (0.35 + 0.65 * packed);
      const old = sceneLights[i].legacy;
      const sprite = old ? legacySprite : lightSprite;
      if (!sprite) return;
      const stamp = (x: number, y: number, r: number, a: number, s2 = sprite) => {
        ctx.globalAlpha = Math.min(1, a);
        ctx.drawImage(s2, x - r, y - r, r * 2, r * 2);
      };
      const rare = igniting ? undefined : sceneLights[i].rare;
      if (rare === 'commission') {
        // Made for one person, with them: two lights holding each other (G85).
        const turn = clock / 2600 + i;
        // Never so small that the two read as one: the pair is what makes it rare.
        const apart = Math.max(5, z * 2.2);
        const dx = Math.cos(turn) * apart;
        const dy = Math.sin(turn) * apart * 0.62;
        stamp(c[0], c[1], reach * 1.9, bright * 0.45);
        stamp(c[0] + dx, c[1] + dy, reach * 0.85, bright);
        stamp(c[0] - dx, c[1] - dy, reach * 0.85, bright);
      } else {
        stamp(c[0], c[1], reach, bright);
      }
      if (rare === 'signature') {
        const star = old ? legacyStarSprite : starSprite;
        // At the studio, where many rest at one point, the rays stay short and quiet.
        if (star) stamp(c[0], c[1], reach * (crowded ? 1.3 : 2.3) * (still ? 1 : 0.94 + 0.06 * Math.sin(t / 1300 + i)), bright * (crowded ? 0.5 : 0.9), star);
      }
    });
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    // The light at the tip of the line as it runs from one claim to the next (G82), with a short tail.
    if (courier && points[courier.from] && points[courier.to]) {
      const u = courierAt(t);
      const a = seats[courier.from] ?? points[courier.from];
      const b2 = seats[courier.to] ?? points[courier.to];
      const rise = arcLift(a, b2, look);
      const old = sceneLights[courier.to].legacy;
      for (let k = 9; k >= 0; k -= 1) {
        const at = pr(arcPoint(a, b2, ease(Math.max(0, u - k * 0.022)), rise));
        if (shown(at) < 1) continue;
        const r = (k ? 9 : 15) * (1 - k * 0.07);
        const s2 = old ? legacySprite : lightSprite;
        ctx.globalAlpha = k ? 0.5 * (1 - k / 10) : 1;
        if (s2) ctx.drawImage(s2, at[0] - r, at[1] - r, r * 2, r * 2);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (courier && (still || (courier.t0 !== undefined && t - courier.t0 >= courier.ms))) courier = null;
    lastAnchors = anchors;
    if (hereListener && mode === 'atlas') {
      // A21: zoomed in, the place nearest the middle of the screen is "here".
      let best = -1;
      let bestD = Math.min(w, h) * 0.5;
      if (zoom >= HERE_ZOOM) {
        anchors.forEach((a, ci) => {
          if (a[2] < 0.15) return;
          const d = Math.hypot(a[0] - w / 2, a[1] - h / 2);
          // The place already named holds on while it stays in reach, so the
          // panel does not flick between two places near the middle.
          // Held by its first light, so a crowd that splits as you zoom keeps its name.
          const held = hereFirst >= 0 && d < Math.min(w, h) * 0.6 && clusters[ci].members.includes(hereFirst);
          if (held || d < bestD) {
            if (held) bestD = -1;
            else bestD = d;
            best = ci;
          }
        });
      }
      const members = best >= 0 ? clusters[best].members : null;
      const k = members ? members.join(',') : '';
      if (k !== hereKey) {
        hereKey = k;
        hereFirst = members ? members[0] : -1;
        hereListener(members ? [...members] : null);
      }
    }
    if (focusListener) {
      if (focusIndex < 0 || !points[focusIndex]) focusListener(null);
      else {
        const f = pr(seats[focusIndex] ?? points[focusIndex]);
        focusListener({ x: f[0], y: f[1], front: f[2] > 0.15 });
      }
    }
  }

  function drawFallback(V: View, pr: (p: Vec3) => [number, number, number]) {
    if (!ctx) return;
    const g = ctx.createRadialGradient(V.cx - V.r * 0.3, V.cy - V.r * 0.4, V.r * 0.1, V.cx, V.cy, V.r);
    g.addColorStop(0, rgba(raised, 1));
    g.addColorStop(1, rgba(ground, 1));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(V.cx, V.cy, V.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rgba(glow, 0.45);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = rgba(brassDeep, 0.85);
    for (const shape of LAND) {
      ctx.beginPath();
      let pen = false;
      for (const [lng, lat] of shape) {
        const c = pr(toVec(lat, lng));
        if (c[2] < 0) continue;
        if (pen) ctx.lineTo(c[0], c[1]);
        else ctx.moveTo(c[0], c[1]);
        pen = true;
      }
      ctx.fill();
    }
  }

  // On the Atlas: drag to turn and tilt, wheel or pinch to zoom, tap a place to go to it.
  // The horizon already stands close, so it stops sooner, at the same nearness.
  const deepest = mode === 'horizon' ? 18 : MAX_ZOOM;
  const clampZoom = (z: number) => Math.max(MIN_ZOOM, Math.min(deepest, z));
  const touch = () => {
    lastTouch = performance.now();
  };
  let downAt: { x: number; y: number } | null = null;
  const onDown = (e: PointerEvent) => {
    if (!free()) return;
    touch();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      drag = { x: e.clientX, y: e.clientY };
      downAt = { x: e.clientX, y: e.clientY };
    } else {
      drag = null;
      downAt = null;
    }
    overlay.setPointerCapture?.(e.pointerId);
    velocity = 0;
    spinGoal = null;
    flight = null;
    kick();
  };
  const onMove = (e: PointerEvent) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    touch();
    if (pointers.size === 2) {
      const other = [...pointers.entries()].find(([id]) => id !== e.pointerId)![1];
      const before = Math.hypot(prev.x - other.x, prev.y - other.y);
      const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      if (before > 0) zoomGoal = zoom = clampZoom(zoom * (after / before));
    } else if (drag) {
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag = { x: e.clientX, y: e.clientY };
      // Degrees per pixel shrink as the globe grows, so a drag moves the ground under the finger.
      const per = mode === 'atlas' ? 0.28 / zoom : 57.3 / (lastView?.V.r ?? 400);
      // The ground follows the finger: drag right and the surface moves right.
      spin += dx * per;
      velocity = still ? 0 : dx * per;
      if (mode === 'atlas' || zoom > 1.05) tiltGoal = tilt = Math.max(-75, Math.min(75, tilt + dy * per));
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    kick();
  };
  // A26: a mouse resting near a place wakes its lines; touch has no hover.
  const onHover = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || pointers.size) return;
    const rect = overlay.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    let best = -1;
    let bestD = Math.max(18, rect.width * 0.04);
    lastAnchors.forEach((a, ci) => {
      if (a[2] < 0.02) return;
      const d = Math.hypot(a[0] - x, a[1] - y);
      if (d < bestD) {
        bestD = d;
        best = ci;
      }
    });
    if (best !== hoverCluster) {
      hoverCluster = best;
      kick();
    }
  };
  /**
   * The first time the horizon comes into view, one light answers its kin:
   * the warmest place facing the viewer raises its lines for a few seconds,
   * then the Earth rests again. Once per page; a pointer takes over at once.
   */
  let answerTimer = 0;
  let answering = -1;
  const answerWatch =
    mode === 'horizon' && !still && typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(([entry]) => {
          if (!entry?.isIntersecting) return;
          answerWatch?.disconnect();
          answerTimer = window.setTimeout(answerOnce, 1400);
        }, { threshold: 0.5 })
      : null;
  answerWatch?.observe(host);
  function answerOnce() {
    if (destroyed || hoverCluster >= 0) return;
    let best = -1;
    let bestW = -1;
    lastAnchors.forEach((a, ci) => {
      if (a[2] < 0.25 || (clusters[ci]?.members.length ?? 0) === 0) return;
      const w = clusters[ci].members.reduce((sum, m) => sum + lightGlow(sceneLights[m]), 0);
      if (w > bestW) {
        bestW = w;
        best = ci;
      }
    });
    if (best < 0) return;
    hoverCluster = answering = best;
    kick();
    answerTimer = window.setTimeout(() => {
      if (hoverCluster === answering) hoverCluster = -1;
      answering = -1;
      kick();
    }, 5200);
  }
  const onLeave = () => {
    if (hoverCluster < 0) return;
    hoverCluster = -1;
    kick();
  };
  const onUp = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    if (downAt && mode === 'atlas' && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 6) pick(e);
    downAt = null;
    drag = null;
    kick();
  };
  // A tap on a light opens its work; a tap near a gathered place flies to it,
  // deep enough for its lights to part.
  const pick = (e: PointerEvent) => {
    const rect = overlay.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (pickListener) {
      let hit = -1;
      let hitD = 11;
      lastLightPos.forEach((q, i) => {
        if (!q || (presence[i] ?? 1) < 0.4) return;
        const d = Math.hypot(q[0] - x, q[1] - y);
        if (d < hitD) {
          hitD = d;
          hit = i;
        }
      });
      if (hit >= 0) {
        pickListener(hit);
        return;
      }
    }
    let best = -1;
    let bestD = 28;
    lastAnchors.forEach((a, ci) => {
      if (a[2] < 0.02) return;
      const d = Math.hypot(a[0] - x, a[1] - y);
      if (d < bestD) {
        bestD = d;
        best = ci;
      }
    });
    if (best < 0) return;
    const c = clusters[best];
    if (c.members.length < 2) return;
    handle.flyTo(c.lat, c.lng, clampZoom(zoom * 4));
  };
  /** Comes closer or draws back by a factor, leaning toward the place under the pointer. */
  const zoomAt = (factor: number, clientX: number, clientY: number) => {
    touch();
    if (flight) {
      // A hand takes over from a flight where it is.
      zoomGoal = zoom;
      tiltGoal = tilt;
      spinGoal = null;
      flight = null;
    }
    const before = zoomGoal;
    zoomGoal = clampZoom(zoomGoal * factor);
    const rect = overlay.getBoundingClientRect();
    const at = zoomGoal > before && lastView ? unproject(clientX - rect.left, clientY - rect.top) : null;
    if (at && lastView) {
      const share = 1 - before / zoomGoal;
      const lngNow = mode === 'atlas' ? scene.centre.lng - (spinGoal ?? spin) : lastView.V.lng;
      const latNow = mode === 'atlas' ? tiltGoal : lastView.V.lat;
      const dl = ((at.lng - lngNow) % 360 + 540) % 360 - 180;
      // The horizon brings its own place forward as it comes closer; only its turn follows the pointer.
      spinGoal = (spinGoal ?? spin) - dl * share;
      if (mode !== 'horizon' || zoom > 5) tiltGoal = Math.max(-75, Math.min(75, tiltGoal + (at.lat - latNow) * share));
    } else if (zoomGoal === MIN_ZOOM && mode !== 'atlas') {
      tiltGoal = 12;
    }
    kick();
  };
  const onWheel = (e: WheelEvent) => {
    // A trackpad pinch arrives as a wheel with Control held, in steps ten times smaller than a scroll.
    const pinch = e.ctrlKey;
    if (!free() || (!pinch && mode !== 'atlas')) return;
    // Already the whole planet: scrolling on moves the page, so the Atlas never traps it.
    if (!pinch && e.deltaY > 0 && zoomGoal <= MIN_ZOOM * 1.001) return;
    e.preventDefault();
    const px = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
    zoomAt(Math.exp(-Math.max(-120, Math.min(120, px)) * (pinch ? 0.012 : 0.0026)), e.clientX, e.clientY);
  };
  // Safari on a Mac says a trackpad pinch in its own way.
  let gestured = 1;
  const onGesture = (e: Event) => {
    if (!free()) return;
    e.preventDefault();
    const g = e as Event & { scale?: number; clientX?: number; clientY?: number };
    const scale = g.scale ?? 1;
    if (e.type === 'gesturechange' && !pointers.size) zoomAt(scale / gestured, g.clientX ?? 0, g.clientY ?? 0);
    gestured = scale;
  };
  // Two fingers belong to the planet, one finger moving down belongs to the page.
  const onTwo = (e: TouchEvent) => {
    if (e.touches.length > 1 && free() && e.cancelable) e.preventDefault();
  };
  if (zooms) {
    overlay.addEventListener('pointerdown', onDown);
    overlay.addEventListener('pointermove', onMove);
    overlay.addEventListener('pointerup', onUp);
    overlay.addEventListener('pointercancel', onUp);
    overlay.addEventListener('wheel', onWheel, { passive: false });
    overlay.addEventListener('touchstart', onTwo, { passive: false });
    overlay.addEventListener('touchmove', onTwo, { passive: false });
    overlay.addEventListener('gesturestart', onGesture, { passive: false });
    overlay.addEventListener('gesturechange', onGesture, { passive: false });
  }
  if (mode === 'atlas') {
    overlay.addEventListener('pointermove', onHover);
    overlay.addEventListener('pointerleave', onLeave);
  }

  const resize = new ResizeObserver(() => kick());
  resize.observe(overlay);
  const onVisibility = () => kick();
  document.addEventListener('visibilitychange', onVisibility);

  const handle: GlobeHandle = {
    setScene(next) {
      scene = next;
      points = next.lights.map((l) => toVec(l.lat, l.lng));
      sceneLights = next.lights;
      focusIndex = next.lights.findIndex((l) => l.focus);
      // The web joins places, not every light: a city with forty lights has one set of lines.
      const ps = places(next.lights);
      placeFirst = ps.map((pl) => pl.members[0]);
      placeEdges = buildNetwork(ps, 2);
      edges = placeEdges;
      clusterKey = '';
      spots = [];
      rooms = [];
      shares = [];
      seatOnLand();
      if (!landAt) askLand().then((found) => { if (found && !destroyed) { seatOnLand(); kick(); } });
      seats = [];
      levels = null;
      presence = [];
      courier = null;
      kick();
    },
    arrange(next, ordered, chosen) {
      levels = next;
      orderOn = ordered;
      chosenKey = chosen;
      kick();
    },
    send(from, to, ms) {
      const at = (key: string) => sceneLights.findIndex((l) => l.key === key);
      const a = at(from);
      const b = at(to);
      courier = a >= 0 && b >= 0 ? { from: a, to: b, ms } : null;
      kick();
    },
    setProgress(p, a = 1) {
      if (p === progress && a === arrive) return;
      progress = p;
      arrive = a;
      // The planet the page moves by scrolling is whole again before it moves on.
      if (!free()) { zoomGoal = 1; tiltGoal = 12; }
      kick();
    },
    dive(u) {
      if (u === dive) return;
      dive = u;
      if (u > 0) { zoomGoal = 1; tiltGoal = 12; }
      kick();
    },
    setVisible(v) {
      visible = v;
      // A picture left off the screen may have been let go, so it is made again on the way back.
      earthKey = '';
      if (v) kick();
    },
    turn(degrees) {
      touch();
      spin += degrees / zoom;
      kick();
    },
    setIgnition(index, frame) {
      ignition = frame ? { index, frame } : null;
      kick();
    },
    zoomBy(factor) {
      if (!free()) return;
      // A button has no pointer to say where to go, so it leads to the lit place nearest the middle, never into empty sea.
      if (factor > 1 && mode !== 'horizon' && lastView) {
        const rect = overlay.getBoundingClientRect();
        let near = null as [number, number, number] | null;
        let nearD = Infinity;
        const within = Math.min(rect.width, rect.height) * 0.45;
        lastAnchors.forEach((a, ci) => {
          const far = Math.hypot(a[0] - rect.width / 2, a[1] - rect.height / 2);
          // A place with many lights draws from further off than one with a single light.
          const d = far / (1 + Math.log2(clusters[ci]?.members.length || 1) * 0.5);
          if (a[2] > 0.3 && far < within && d < nearD) { nearD = d; near = a; }
        });
        if (near) {
          zoomAt(factor, rect.left + near[0], rect.top + near[1]);
          return;
        }
      }
      touch();
      flight = null;
      zoomGoal = clampZoom(zoomGoal * factor);
      if (zoomGoal === MIN_ZOOM && mode !== 'atlas') tiltGoal = 12;
      kick();
    },
    home() {
      touch();
      flight = null;
      zoomGoal = 1;
      tiltGoal = 12;
      kick();
    },
    flyTo(lat, lng, z) {
      touch();
      // Turn the shortest way round to the place, tilt to it, and zoom.
      const want = scene.centre.lng - lng;
      const d = ((want - spin) % 360 + 540) % 360 - 180;
      spinGoal = spin + d;
      tiltGoal = Math.max(-75, Math.min(75, lat));
      zoomGoal = clampZoom(z);
      const turnBy = Math.hypot(d, tiltGoal - tilt);
      // Between two close views far apart, rise a little on the way.
      const same = Math.abs(Math.log(zoomGoal / zoom)) <= 0.2;
      const dip = same && zoom > 1.6 ? Math.min(Math.log(zoom), (turnBy / 60) * 1.2) : 0;
      flight = still ? null : { ms: 900 + Math.min(900, turnBy * 6 + Math.abs(Math.log(zoomGoal / zoom)) * 220), z0: zoom, z1: zoomGoal, s0: spin, s1: spin + d, a0: tilt, a1: tiltGoal, dip };
      velocity = 0;
      kick();
    },
    lookAt(place) {
      const c = scene.centre;
      lookGoal = place
        ? { lat: Math.max(-70, Math.min(70, place.lat)) - c.lat, lng: ((place.lng - c.lng) % 360 + 540) % 360 - 180 }
        : { lat: 0, lng: 0 };
      kick();
    },
    onFocus(listener) {
      focusListener = listener;
      kick();
    },
    onPick(listener) {
      pickListener = listener;
    },
    onHere(listener) {
      hereListener = listener;
      hereKey = '';
      hereFirst = -1;
      kick();
    },
    destroy() {
      destroyed = true;
      window.clearTimeout(answerTimer);
      answerWatch?.disconnect();
      focusListener = null;
      pickListener = null;
      hereListener = null;
      if (raf) cancelAnimationFrame(raf);
      resize.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      overlay.removeEventListener('pointerdown', onDown);
      overlay.removeEventListener('pointermove', onMove);
      overlay.removeEventListener('pointermove', onHover);
      overlay.removeEventListener('pointerleave', onLeave);
      overlay.removeEventListener('pointerup', onUp);
      overlay.removeEventListener('pointercancel', onUp);
      overlay.removeEventListener('wheel', onWheel);
      overlay.removeEventListener('touchstart', onTwo);
      overlay.removeEventListener('touchmove', onTwo);
      overlay.removeEventListener('gesturestart', onGesture);
      overlay.removeEventListener('gesturechange', onGesture);
    },
  };
  return handle;
}
