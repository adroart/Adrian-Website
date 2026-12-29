import React, { useEffect, useRef } from 'react';

import { useReducedMotion } from '../foundation/useReducedMotion';
import { lightAt, lightFromScroll, lightFromTilt, MOVING_LIGHTS, TILT_ALLOWED } from './movingLights';

/**
 * Light that moves across the wood (Adrian, 29 December 2026: "Yep. Let's do
 * one", of a light whose shadows slide between the layers as you move).
 *
 * The photograph is never touched. Over it lies one see-through picture of
 * shadow and shine, worked out from the piece's real layers: at every point,
 * is there wood between here and the light? It answers the mouse, a finger, the
 * scroll of a phone and, where the phone allows it, the way it is held. When
 * nobody is near, it fades and the photograph is as it was. If the browser
 * cannot draw it, nothing is missing.
 */
const VERTEX = 'attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
const FRAGMENT = `
precision highp float;
varying vec2 uv;
uniform sampler2D depth;
uniform vec2 light;
uniform float strength;
uniform float aspect;
float at(vec2 q){return texture2D(depth,q).r;}
void main(){
  float here=at(uv);
  float wood=texture2D(depth,uv).g;
  vec2 way=vec2(light.x,light.y*aspect);
  float shade=0.;
  for(int i=1;i<=30;i++){
    float up=float(i)/30.*.84;
    float over=at(uv+way*up*.085)-here-up;
    shade=max(shade,smoothstep(-.02,.08,over)*(1.-.35*up));
  }
  vec2 dir=normalize(light+vec2(.0001))*vec2(1.,aspect);
  float shine=smoothstep(.06,.2,here-at(uv+dir*.0032));
  float far=length((uv*2.-1.)-light)*.5;
  float lamp=clamp(1.18-.55*far,.58,1.);
  float dark=1.-(1.-.68*shade)*lamp;
  float warm=(1.-shade)*(shine*.42+.17*smoothstep(.75,0.,far));
  float k=strength*wood;
  float d=dark*k,w=clamp(warm,0.,.6)*k;
  gl_FragColor=vec4(vec3(1.,.86,.66)*w,1.-(1.-d)*(1.-w));
}`;

function build(gl: WebGLRenderingContext): WebGLProgram | null {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(kind);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

/** One slow pass as the piece is first seen, so nobody has to be told the light moves. */
const PASS_MS = 3600;

/** Lies exactly over the piece's picture, inside the same box, so it follows when the picture is looked at closer. */
const MovingLight: React.FC<{ workId: string; /** How long after it is first seen the first pass begins. */ after?: number }> = ({ workId, after = 600 }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const still = useReducedMotion();
  const source = MOVING_LIGHTS[workId]?.depth;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !source || still || typeof IntersectionObserver === 'undefined') return undefined;
    let gone = false;
    let gl: WebGLRenderingContext | null = null;
    let put: { light: WebGLUniformLocation | null; strength: WebGLUniformLocation | null; aspect: WebGLUniformLocation | null } | null = null;
    let raf = 0;
    let seen = false;
    let last = 0;
    let passFrom = 0;
    let passTimer = 0;
    let first: { beta: number; gamma: number } | null = null;
    const now = { x: -1, y: -0.55, k: 0 };
    const goal = { x: -1, y: -0.55, k: 0 };

    const draw = () => {
      if (!gl || !put) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.min(1200, Math.round(canvas.clientWidth * dpr));
      const h = Math.round((w * canvas.clientHeight) / Math.max(1, canvas.clientWidth));
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(put.light, now.x, now.y);
      gl.uniform1f(put.strength, now.k);
      gl.uniform1f(put.aspect, w / h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.dataset.light = now.k > 0.02 ? 'on' : 'off';
    };
    const frame = (time: number) => {
      raf = 0;
      if (gone || !seen) return;
      const dt = Math.min(0.05, last ? (time - last) / 1000 : 0.016);
      last = time;
      if (passFrom) {
        const t = (time - passFrom) / PASS_MS;
        if (t >= 1) {
          passFrom = 0;
          goal.k = 0;
          if (glass) fromScroll();
        } else {
          goal.x = -Math.cos(Math.PI * t);
          goal.k = t < 0.8 ? 1 : 0;
        }
      }
      // The light has weight: it follows, and never jumps.
      const near = 1 - Math.exp(-dt * 7);
      now.x += (goal.x - now.x) * near;
      now.y += (goal.y - now.y) * near;
      now.k += (goal.k - now.k) * (1 - Math.exp(-dt * 4));
      draw();
      if (passFrom || Math.abs(goal.x - now.x) + Math.abs(goal.y - now.y) + Math.abs(goal.k - now.k) > 0.004) raf = requestAnimationFrame(frame);
      else last = 0;
    };
    const wake = () => { if (!raf && seen && gl) raf = requestAnimationFrame(frame); };
    const aim = (to: { x: number; y: number } | null) => {
      window.clearTimeout(passTimer);
      passFrom = 0;
      if (to) { goal.x = to.x; goal.y = to.y; }
      goal.k = to ? 1 : 0;
      wake();
    };

    const glass = !!window.matchMedia?.('(hover: none)').matches;
    const onPointer = (e: PointerEvent) => {
      if (!seen || !gl) return;
      const to = lightAt(e.clientX, e.clientY, canvas.getBoundingClientRect());
      // A pointer elsewhere on the page does not end the first pass.
      if (to || (goal.k && !passFrom && !glass)) aim(to);
    };
    const fromScroll = () => aim(lightFromScroll(canvas.getBoundingClientRect(), window.innerHeight));
    const onScroll = () => { if (seen && gl && !first && !passFrom) fromScroll(); };
    const onTilt = (e: DeviceOrientationEvent) => {
      if (!seen || !gl || e.beta === null || e.gamma === null) return;
      first ??= { beta: e.beta, gamma: e.gamma };
      const to = lightFromTilt({ beta: e.beta, gamma: e.gamma }, first);
      if (passFrom && Math.hypot(to.x, to.y + 0.35) < 0.25) return;
      aim(to);
    };
    const listenTilt = () => {
      window.removeEventListener('deviceorientation', onTilt);
      window.addEventListener('deviceorientation', onTilt);
    };

    const begin = () => {
      const picture = new Image();
      picture.onload = () => {
        if (gone) return;
        gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
        const program = gl ? build(gl) : null;
        if (!gl || !program) { gl = null; return; }
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const p = gl.getAttribLocation(program, 'p');
        gl.enableVertexAttribArray(p);
        gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, picture);
        for (const [key, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
        put = { light: gl.getUniformLocation(program, 'light'), strength: gl.getUniformLocation(program, 'strength'), aspect: gl.getUniformLocation(program, 'aspect') };
        canvas.dataset.light = 'off';
        passTimer = window.setTimeout(() => { passFrom = performance.now(); goal.y = -0.55; wake(); }, after);
      };
      picture.src = source;
    };

    let begun = false;
    const io = new IntersectionObserver((entries) => {
      seen = entries[entries.length - 1].isIntersecting;
      if (seen && !begun) { begun = true; begin(); }
      last = 0;
      if (seen) wake();
    });
    io.observe(canvas);
    const onLost = (e: Event) => { e.preventDefault(); gl = null; };
    canvas.addEventListener('webglcontextlost', onLost);
    window.addEventListener('pointermove', onPointer, { passive: true });
    if (glass) {
      window.addEventListener('scroll', onScroll, { passive: true });
      listenTilt();
      window.addEventListener(TILT_ALLOWED, listenTilt);
    }
    return () => {
      gone = true;
      io.disconnect();
      cancelAnimationFrame(raf);
      window.clearTimeout(passTimer);
      canvas.removeEventListener('webglcontextlost', onLost);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('deviceorientation', onTilt);
      window.removeEventListener(TILT_ALLOWED, listenTilt);
    };
  }, [source, still, after]);

  return source && !still ? <canvas key={workId} ref={ref} className="v2-moving-light" aria-hidden="true" data-moving-light={workId} /> : null;
};

export default MovingLight;
