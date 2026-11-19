// AEIOU 3D (web) - seamless transitions between worlds (like the 2D show's morphs).
//   morph    : 3D - the outgoing world dissolves into glowing particles that fly (curved, staggered) onto the
//              incoming world's live geometry; the worlds cross-fade under them, the camera glides between framings
//   liquid   : A flows along B's structure (luminance gradient) and melts into it, B un-melts out of A
//   dissolve : wide noise dissolve with a glowing edge
//   luma     : A's darks go first, B rises from its highlights
//   zoom     : fly through A into B (zoom + twist hand-off)
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Polylines } from './gfx.js';
import { clamp, smooth, rand, gauss, TAU } from './util.js';

export const MODES = { pass: 0, liquid: 1, dissolve: 2, luma: 3, zoom: 4 };

export function transitionPass() {
  return new ShaderPass({
    uniforms: { tDiffuse: { value: null }, tA: { value: null }, tB: { value: null }, k: { value: 0 }, mode: { value: 0 }, time: { value: 0 }, res: { value: new THREE.Vector2(1280, 720) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D tA, tB; uniform float k, time; uniform int mode; uniform vec2 res; varying vec2 vUv;
      float lum(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++){ v += a * noise(p); p *= 2.03; a *= .5; } return v; }
      vec2 grad(sampler2D t, vec2 uv){ vec2 px = 3. / res; float c = lum(texture2D(t, uv).rgb);
        return vec2(lum(texture2D(t, uv + vec2(px.x, 0.)).rgb) - c, lum(texture2D(t, uv + vec2(0., px.y)).rgb) - c); }
      mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
      void main(){
        vec2 uv = vUv; float e = k;
        if (mode == 0) { gl_FragColor = texture2D(tA, uv); return; }
        vec3 a, b, col;
        if (mode == 1) {
          float w = sin(3.14159 * e);
          vec2 swirl = vec2(sin(uv.y * 9. + time * 1.3), cos(uv.x * 8. - time * 1.1)) * .025 * w;
          vec2 dA = grad(tB, uv) * e * 2.5 + swirl, dB = -grad(tA, uv) * (1. - e) * 2.5 - swirl;
          a = texture2D(tA, uv + dA).rgb; b = texture2D(tB, uv + dB).rgb;
          float m = smoothstep(.15, .85, e + (fbm(uv * 3. + time * .2) - .5) * .5);
          col = mix(a, b, m) + (a + b) * .25 * w;
        } else if (mode == 2) {
          a = texture2D(tA, uv).rgb; b = texture2D(tB, uv).rgb;
          float n = fbm(uv * 3.5 + vec2(time * .05, -time * .04)), t = e * 1.25 - .1;
          float edge = smoothstep(t - .06, t, n) * (1. - smoothstep(t, t + .015, n));
          col = (n < t ? b : a) + edge * (a + b) * 3.5;
        } else if (mode == 3) {
          a = texture2D(tA, uv).rgb; b = texture2D(tB, uv).rgb;
          float la = lum(a), lb = lum(b);
          float keepA = smoothstep(e * 1.3 - .3, e * 1.3, la) * (1. - smoothstep(.7, 1., e));
          float showB = smoothstep(1. - e * 1.3, 1.3 - e * 1.3, lb) * smoothstep(0., .25, e) + smoothstep(.6, 1., e);
          col = a * keepA + b * clamp(showB, 0., 1.);
        } else {
          vec2 c = uv - .5;
          vec2 uA = rot(e * .9) * c * (1. - e * .55) + .5, uB = rot(-(1. - e) * .9) * c * (1. + (1. - e) * 1.4) + .5;
          a = texture2D(tA, uA).rgb; b = texture2D(tB, uB).rgb;
          vec3 streak = vec3(0.); for (int i = 1; i < 6; i++) streak += texture2D(tA, .5 + c * (1. - e * .55 * float(i) / 5.)).rgb;
          col = mix(a + streak * .12 * sin(3.14159 * e), b, smoothstep(.25, .8, e));
        }
        gl_FragColor = vec4(col, 1.);
      }`,
  });
}

// ---- 3D particle morph -------------------------------------------------------------------------------------
// Samples points on a world's live geometry: fat-line segments (their endpoint buffers) and solid meshes
// (vertices through the object matrix). Samplers stay attached to the geometry, so targets keep moving.
function sources(world) {
  const out = [];
  world.group.traverse((o) => {
    if (!o.visible) return;
    if (o.isLineSegments2 || (o.geometry && o.geometry.attributes && o.geometry.attributes.instanceStart)) {
      const g = o.geometry; out.push({ kind: 'L', p: g.attributes.instanceStart.data.array, c: g.attributes.instanceColorStart.data.array, n: g.attributes.instanceStart.data.array.length / 6 });
    } else if (o.isMesh && o.geometry.attributes.position) {
      out.push({ kind: 'M', o, p: o.geometry.attributes.position.array, n: o.geometry.attributes.position.count });
    }
  });
  return out.filter((s) => s.n > 0);
}
function pickSamplers(world, K) {
  const src = sources(world); if (!src.length) return null;
  const tot = src.reduce((a, s) => a + s.n, 0), out = [];
  for (let i = 0; i < K; i++) {
    let r = Math.random() * tot, s = src[0];
    for (const q of src) { r -= q.n; if (r <= 0) { s = q; break; } }
    out.push({ s, i: Math.floor(Math.random() * s.n), t: Math.random() });
  }
  return out;
}
const _v = new THREE.Vector3();
function samplePos(sm, outP, outC, o) {
  const s = sm.s;
  if (s.kind === 'L') {
    const b = sm.i * 6, t = sm.t;
    outP[o] = s.p[b] + (s.p[b + 3] - s.p[b]) * t; outP[o + 1] = s.p[b + 1] + (s.p[b + 4] - s.p[b + 1]) * t; outP[o + 2] = s.p[b + 2] + (s.p[b + 5] - s.p[b + 2]) * t;
    outC[o] = s.c[b]; outC[o + 1] = s.c[b + 1]; outC[o + 2] = s.c[b + 2];
  } else {
    _v.fromArray(s.p, sm.i * 3).applyMatrix4(s.o.matrixWorld);
    outP[o] = _v.x; outP[o + 1] = _v.y; outP[o + 2] = _v.z;
    const u = s.o.material.uniforms && s.o.material.uniforms.uObj ? s.o.material.uniforms.uObj.value : { x: 1, y: 1, z: 1, w: 1 };
    outC[o] = u.x * u.w * 1.5; outC[o + 1] = u.y * u.w * 1.5; outC[o + 2] = u.z * u.w * 1.5;
  }
  const far = Math.abs(outP[o]) > 150 || Math.abs(outP[o + 1]) > 150 || Math.abs(outP[o + 2]) > 150;
  return !far;
}

export class MorphCloud {
  constructor(scene, K = 1800) {
    this.K = K; this.group = new THREE.Group(); scene.add(this.group); this.group.visible = false;
    this.l = new Polylines(this.group, K, 2, false, .045);
    this.hue = new Float32Array(K);
    this.P = new Float32Array(K * 6); this.C = new Float32Array(K * 8);
    this.pa = new Float32Array(K * 3); this.pb = new Float32Array(K * 3); this.ca = new Float32Array(K * 3); this.cb = new Float32Array(K * 3);
    this.prev = new Float32Array(K * 3); this.delay = new Float32Array(K); this.arc = new Float32Array(K * 3); this.on = false;
  }
  begin(A, B) {
    this.sa = pickSamplers(A, this.K); this.sb = pickSamplers(B, this.K);
    this.on = !!(this.sa && this.sb); this.group.visible = this.on; this.fresh = true;
    for (let i = 0; i < this.K; i++) { this.delay[i] = Math.random() * .45; this.hue[i] = Math.random(); const g = [gauss(), gauss(), gauss()]; this.arc.set([g[0] * 2.2, g[1] * 2.2, g[2] * 2.2 + 1.2], i * 3); }
  }
  end() { this.on = false; this.group.visible = false; }
  update(k, master = 1, pal = null, now = 0) {
    const L = pal ? pal.list(now) : null;
    if (!this.on) return;
    const K = this.K;
    for (let i = 0; i < K; i++) {
      const o = i * 3, okA = samplePos(this.sa[i], this.pa, this.ca, o), okB = samplePos(this.sb[i], this.pb, this.cb, o);
      const e = smooth(clamp((k - this.delay[i]) / .55)), lift = Math.sin(Math.PI * e);
      let x, y, z;
      if (!okA && okB) { x = this.pb[o]; y = this.pb[o + 1]; z = this.pb[o + 2]; }
      else if (okA && !okB) { x = this.pa[o]; y = this.pa[o + 1]; z = this.pa[o + 2]; }
      else {
        x = this.pa[o] + (this.pb[o] - this.pa[o]) * e + this.arc[o] * lift;
        y = this.pa[o + 1] + (this.pb[o + 1] - this.pa[o + 1]) * e + this.arc[o + 1] * lift;
        z = this.pa[o + 2] + (this.pb[o + 2] - this.pa[o + 2]) * e + this.arc[o + 2] * lift;
      }
      if (this.fresh) { this.prev[o] = x; this.prev[o + 1] = y; this.prev[o + 2] = z; }
      const p6 = i * 6;
      let dx = x - this.prev[o], dy = y - this.prev[o + 1], dz = z - this.prev[o + 2];
      const dl = Math.hypot(dx, dy, dz), cap = dl > .35 ? .35 / dl : 1;                       // short streak along the motion
      dx *= 2 * cap; dy *= 2 * cap; dz *= 2 * cap;
      this.P[p6] = x - dx - .01; this.P[p6 + 1] = y - dy; this.P[p6 + 2] = z - dz;
      this.P[p6 + 3] = x; this.P[p6 + 4] = y; this.P[p6 + 5] = z;
      this.prev[o] = x; this.prev[o + 1] = y; this.prev[o + 2] = z;
      // glow: invisible at both ends (the worlds themselves are there), brightest in flight
      // bright in flight, fading in as A dissolves and out as B forms; colour from the live palette
      const g = Math.sin(Math.PI * clamp(k * 1.1 - this.delay[i] * .2)) * (.35 + .55 * lift) * Math.max(master, .6);
      const c = L ? pal.at(this.hue[i] * .6 + e * .4, now, L) : [1, 1, 1];
      this.C.set([c[0] * g, c[1] * g, c[2] * g, 1, c[0] * g, c[1] * g, c[2] * g, 1], i * 8);
    }
    this.fresh = false;
    this.l.push(this.P, this.C);
  }
}
