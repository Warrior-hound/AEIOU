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

export const MODES = { pass: 0, liquid: 1, dissolve: 2, luma: 3, zoom: 4, register: 5 };

// ---- REGISTER (the 2D show's MORPH, transition 9 in main's js/post.js + js/renderer.js) ------------------------------------
// "Demons" image registration between the two world renders at low resolution: mlum turns each render into a small blurred
// brightness map; demons refines a smooth warp field d (B(x) ~ A(x + d)) 8 steps per frame, carried over between frames so it
// keeps tracking both moving worlds; the composite then slides A along d onto B's shapes while B relaxes out of A's.
// The visible shapes transform into each other without the meshes having to match. Field encoded as 0.5 + d * 2 (as in 2D).
const FSQ_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const MLUM = `
  uniform sampler2D uSrc; uniform vec2 uTx; varying vec2 vUv;
  float lt(vec3 c){ float l = dot(c, vec3(.299, .587, .114)); return l / (1. + l); }
  void main(){
    float s = 0., w = 0.;                                                 // a wide soft blur: shapes 'see' each other from afar
    for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { float k = exp(-float(i * i + j * j) * .3); s += lt(texture2D(uSrc, vUv + vec2(float(i), float(j)) * uTx).rgb) * k; w += k; }
    gl_FragColor = vec4(vec3(s / w), 1.);
  }`;
const DEMONS = `
  uniform sampler2D uFld, uLa, uLb; uniform vec2 uTx; varying vec2 vUv;
  vec2 D(vec2 uv){ return (texture2D(uFld, uv).rg - .5) * .5; }
  void main(){
    vec2 d = vec2(0.); float w = 0.;                                      // smooth the field strongly (5x5 binomial): one fluid sheet
    for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
      float k = float((i == 0 ? 6 : (i == 1 || i == -1) ? 4 : 1) * (j == 0 ? 6 : (j == 1 || j == -1) ? 4 : 1));
      d += D(vUv + vec2(float(i), float(j)) * uTx) * k; w += k; }
    d /= w;
    vec2 p = vUv + d;
    float a = texture2D(uLa, p).r, b = texture2D(uLb, vUv).r, diff = a - b;
    vec2 gA = vec2(texture2D(uLa, p + vec2(uTx.x, 0.)).r - texture2D(uLa, p - vec2(uTx.x, 0.)).r, texture2D(uLa, p + vec2(0., uTx.y)).r - texture2D(uLa, p - vec2(0., uTx.y)).r) * .5;
    vec2 gB = vec2(texture2D(uLb, vUv + vec2(uTx.x, 0.)).r - texture2D(uLb, vUv - vec2(uTx.x, 0.)).r, texture2D(uLb, vUv + vec2(0., uTx.y)).r - texture2D(uLb, vUv - vec2(0., uTx.y)).r) * .5;
    vec2 g = gA + gB;
    vec2 st = diff * g / (dot(g, g) + diff * diff * .25 + 1e-4);         // symmetric demons force (in texels)
    d -= st * uTx * 2.2;
    d = clamp(d, vec2(-.24), vec2(.24));
    gl_FragColor = vec4(.5 + d * 2., 0., 1.);
  }`;
export class Register {
  constructor(W = 160, H = 90) {
    const mk = () => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    this.la = mk(); this.lb = mk(); this.f = [mk(), mk()]; this.cur = 0;
    const tx = new THREE.Vector2(1 / W, 1 / H);
    this.mlum = new THREE.ShaderMaterial({ uniforms: { uSrc: { value: null }, uTx: { value: tx } }, vertexShader: FSQ_VERT, fragmentShader: MLUM, depthTest: false, depthWrite: false });
    this.dem = new THREE.ShaderMaterial({ uniforms: { uFld: { value: null }, uLa: { value: this.la.texture }, uLb: { value: this.lb.texture }, uTx: { value: tx } }, vertexShader: FSQ_VERT, fragmentShader: DEMONS, depthTest: false, depthWrite: false });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mlum); this.quad.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  get field() { return this.f[this.cur].texture; }
  _draw(R, mat, target) { this.quad.material = mat; R.setRenderTarget(target); R.render(this.scene, this.cam); }
  // texA / texB: this frame's world renders; fresh = a new transition (start from "no warp")
  step(R, texA, texB, fresh) {
    const ac = R.autoClear, cc = R.getClearColor(new THREE.Color()), ca = R.getClearAlpha();
    R.autoClear = true;
    if (fresh) { R.setClearColor(0x808080, 1); for (const f of this.f) { R.setRenderTarget(f); R.clear(); } R.setClearColor(cc, ca); }
    this.mlum.uniforms.uSrc.value = texA; this._draw(R, this.mlum, this.la);
    this.mlum.uniforms.uSrc.value = texB; this._draw(R, this.mlum, this.lb);
    for (let k = 0; k < 8; k++) { this.dem.uniforms.uFld.value = this.f[this.cur].texture; this._draw(R, this.dem, this.f[this.cur ^ 1]); this.cur ^= 1; }
    R.setRenderTarget(null); R.autoClear = ac;
  }
}

export function transitionPass() {
  return new ShaderPass({
    uniforms: { tDiffuse: { value: null }, tA: { value: null }, tB: { value: null }, tFld: { value: null }, k: { value: 0 }, mode: { value: 0 }, time: { value: 0 }, res: { value: new THREE.Vector2(1280, 720) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D tA, tB, tFld; uniform float k, time; uniform int mode; uniform vec2 res; varying vec2 vUv;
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
        } else if (mode == 5) {              // REGISTER: A's shapes are pushed along the warp field onto B's, B unfolds back
          vec2 d = (texture2D(tFld, uv).rg - .5) * .5;                     // B(x) ~ A(x + d)
          a = texture2D(tA, uv + d * e).rgb;                                // A travels toward B's shapes
          b = texture2D(tB, uv - d * (1. - e)).rgb;                         // B starts in A's shapes and relaxes into its own
          float kk = smoothstep(.35, .75, e);
          col = max(mix(a, b, kk), max(a * (1. - kk), b * kk) * .85);       // stays lit through the middle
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
function spread(p, n) {                      // rough size of a position buffer (a few samples)
  let mx = 0; for (let k = 0; k < 24; k++) { const i = Math.floor(Math.random() * n) * 3; mx = Math.max(mx, Math.abs(p[i]), Math.abs(p[i + 1]), Math.abs(p[i + 2])); }
  return mx;
}
function sources(world) {
  const out = [];
  world.group.traverse((o) => {
    if (!o.visible) return;
    if (o.isLineSegments2 || (o.geometry && o.geometry.attributes && o.geometry.attributes.instanceStart)) {
      const g = o.geometry; out.push({ kind: 'L', p: g.attributes.instanceStart.data.array, c: g.attributes.instanceColorStart.data.array, n: g.attributes.instanceStart.data.array.length / 6 });
    } else if ((o.isMesh || o.isPoints) && o.geometry.attributes.position) {      // meshes + point clouds (GPU-animated worlds)
      const p = o.geometry.attributes.position.array, n = o.geometry.attributes.position.count;
      if (n && spread(p, n) > .8) out.push({ kind: 'M', o, p, n: o.isPoints ? Math.min(n, 4000) : n });   // skip parametric (uv-like) buffers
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
  constructor(scene, K = 3200) {
    this.K = K; this.group = new THREE.Group(); scene.add(this.group); this.group.visible = false;
    this.l = new Polylines(this.group, K, 2, false, .06);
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
