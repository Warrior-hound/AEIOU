// AEIOU 3D - nature worlds: CLOUDSCAPE. A vast neon cloudscape the camera flies through.
// GPU: ~250k soft additive sprites grouped into ~220 cauliflower cumulus puffs. Each puff's centre, life (born ->
// billows out -> dissolves) and drift are computed in the vertex shader from uniforms, so the clouds keep SPREADING
// outward with no CPU cost. Every sprite carries the outward normal of its sub-blob: sprites seen edge-on burn bright
// (silver lining in palette colours), sprites facing the camera stay dim, so the clouds read as glowing rims around
// dark cores with black gaps between them. Lightning lights the cloud from inside (4 flash lights) + thick CPU bolts.
// ~24k streaming cirrus wisps (GPU line segments) ride the highs. Variants: storm cell, sea of clouds at sunset,
// cloud tunnel, cyclone.
import * as THREE from 'three';
import { TAU, clamp, mod } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';

const CDROP = new URLSearchParams(location.search).has("cdrop");   // test hook: ?cdrop fires a thunder burst early
const CVQ = new URLSearchParams(location.search).get("cv");   // test hook: ?cv=N shows variant N first
const CQ = clamp(+(new URLSearchParams(location.search).get("cq") || 1), .05, 1);   // test hook: ?cq=0.1 = fewer sprites (headless)
const PUFFS = 220, PER = Math.round(900 * CQ), WISPS = 12000, NFL = 4, BOLTS = 5, BN = 30;

// tiny deterministic rng so the puff shapes are the same each load
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const NOISE = `
float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ return 0.55 * vnoise(p) + 0.3 * vnoise(p * 2.03 + 7.1) + 0.15 * vnoise(p * 4.1 + 3.3); }
vec3 palCol(float x){
  x = fract(x) * 5.0; int i = int(floor(x)); float f = smoothstep(0.0, 1.0, fract(x));
  vec3 a = uPal[0], b = uPal[1];
  if (i == 1) { a = uPal[1]; b = uPal[2]; } else if (i == 2) { a = uPal[2]; b = uPal[3]; }
  else if (i == 3) { a = uPal[3]; b = uPal[4]; } else if (i >= 4) { a = uPal[4]; b = uPal[0]; }
  return mix(a, b, f);
}
float specAt(float h){ int k = int(clamp(h, 0.0, 1.0) * 47.0); return uSpec[k]; }
`;

const COMMON_U = `
uniform float uCQ, uFlow, uSpin, uVar, uBass, uKick, uBuild, uEnergy, uHigh, uHat, uHatSeed, uThunder, uShockR, uShockA, uResY, uSun, uCalm, uB;
uniform float uSpec[${SPEC_N}]; uniform vec3 uPal[5]; uniform vec4 uFlash[${NFL}]; uniform vec3 uFlashCol;
`;

const CLOUD_VS = COMMON_U + NOISE + `
attribute vec3 aLocal; attribute vec3 aNrm; attribute vec4 aPuff; attribute vec2 aRnd;
varying vec3 vCol; varying float vA;
// puff centre / size / squash / life envelope for the current variant
void puff(vec4 p, out vec3 c, out float sc, out float sq, out float env, out float tone){
  float V = uVar, life, ang, rad;
  sq = 0.7; tone = 0.0;
  if (V < 0.5) {                                    // STORM CELL: rising tower, spreading anvil, outflow shelf
    life = fract(p.w + uFlow * 0.035);
    if (p.x < 0.28) {
      ang = p.y * 6.2832 + uSpin * 1.3 + life * 2.0; rad = (1.5 + 4.5 * p.z) * (0.75 + 0.5 * life);
      c = vec3(cos(ang) * rad, sin(ang) * rad, -5.5 + life * 15.0); sc = 2.0 + 1.4 * p.z + 0.8 * life; sq = 0.85; tone = 0.15 + 0.5 * life;
    } else if (p.x < 0.66) {
      ang = p.y * 6.2832 + uSpin * 0.7; rad = 3.0 + life * 21.0;
      c = vec3(cos(ang) * rad, sin(ang) * rad, 9.0 + 1.6 * p.z - 1.2 * life * life); sc = 1.8 + 1.8 * life; sq = 0.45; tone = 0.85;
    } else {
      ang = p.y * 6.2832 + uSpin * 0.45; rad = 5.0 + life * 21.0;
      c = vec3(cos(ang) * rad, sin(ang) * rad, -6.5 + 2.0 * p.z); sc = 1.6 + 1.5 * p.z; sq = 0.6; tone = 0.0;
    }
    c.xy *= 1.0 - 0.35 * uBuild;
  } else if (V < 1.5) {                             // SEA OF CLOUDS: an endless layer drifting outward from the centre
    life = fract(p.x + uFlow * 0.014);
    rad = 1.5 + 28.0 * sqrt(life); ang = p.y * 6.2832 + uSpin * 0.18 + 0.3 * sin(life * 3.0 + p.z * 6.0);
    float tower = step(0.88, p.z);
    c = vec3(cos(ang) * rad, sin(ang) * rad, -3.0 + 1.3 * p.w + tower * (1.5 + 2.5 * fract(p.w * 7.0)) + 0.6 * sin(rad * 0.35 - uFlow * 0.2));
    sc = 1.9 + 1.6 * p.w + tower * 1.4; sq = 0.5 + 0.35 * tower; tone = 0.1 + 0.4 * p.w + 0.4 * tower;
    c.xy *= 1.0 - 0.2 * uBuild;
  } else if (V < 2.5) {                             // CLOUD TUNNEL: walls of cloud streaming toward the camera
    life = fract(p.w + uFlow * 0.012);
    float y = 28.0 - life * 56.0;
    ang = p.x * 6.2832 + y * 0.05 * (1.0 + 2.0 * uBuild) + uSpin * 0.4;
    rad = (7.5 + 6.0 * p.y) * (1.0 + 0.012 * (28.0 - y)) * (1.0 - 0.25 * uBuild);
    c = vec3(cos(ang) * rad, y, sin(ang) * rad); sc = 2.2 + 2.0 * p.z; sq = 0.9; tone = 0.5 + 0.5 * sin(ang);
  } else {                                          // CYCLONE: three spiral bands around an eye wall
    life = fract(p.w + uFlow * 0.02);
    float arm = floor(p.x * 3.0); rad = 3.0 + life * 25.0;
    ang = arm * 2.0944 + log(rad) * 2.3 - uSpin * 1.6 + (p.y - 0.5) * 0.9;
    c = vec3(cos(ang) * rad, sin(ang) * rad, -2.0 + 7.0 * exp(-rad / 5.0) * (0.5 + p.z) + 1.2 * p.z);
    sc = 1.4 + 2.0 * p.z * (0.5 + life); sq = 0.55; tone = 1.0 - life;
    c.xy *= 1.0 - 0.3 * uBuild;
  }
  env = smoothstep(0.0, 0.18, life) * smoothstep(1.0, 0.82, life);
}
void main(){
  vec3 c; float sc, sq, env, tone;
  puff(aPuff, c, sc, sq, env, tone);
  // billow: noise-swollen surface, rolling slowly, swelling with the bass and the kick
  float ro = uFlow * 0.25 * (aPuff.y - 0.5), cr = cos(ro), sr = sin(ro);
  vec3 lp = vec3(aLocal.x * cr - aLocal.y * sr, aLocal.x * sr + aLocal.y * cr, aLocal.z);
  vec3 nr = vec3(aNrm.x * cr - aNrm.y * sr, aNrm.x * sr + aNrm.y * cr, aNrm.z);
  float bil = fbm(lp * 1.6 + aPuff.xyz * 17.0 + vec3(0.0, 0.0, uFlow * 0.35));
  lp *= 0.8 + 0.45 * bil;
  sc *= (0.55 + 0.45 * env) * (1.0 + 0.2 * uBass + 0.1 * uKick);
  vec3 sqv = uVar > 1.5 && uVar < 2.5 ? vec3(1.0, sq, 1.0) : vec3(1.0, 1.0, sq);
  vec3 w = c + lp * sc * sqv;
  // drop shockwave: a spherical shell racing outward, shoving the cloud
  float dsh = length(w), shell = exp(-pow((dsh - uShockR) / 3.0, 2.0)) * uShockA;
  w += (dsh > 0.01 ? w / dsh : vec3(0.0)) * shell * 2.5;
  vec4 mv = modelViewMatrix * vec4(w, 1.0);
  gl_Position = projectionMatrix * mv;
  float dz = max(-mv.z, 0.05);
  float sz = (0.13 + 0.14 * aRnd.x) * sc * inversesqrt(uCQ);
  gl_PointSize = clamp(sz * projectionMatrix[1][1] * uResY * 0.5 / dz, 1.5, 40.0);
  // lighting: silver-lining rims, dark cores
  vec3 V = normalize(cameraPosition - w), n = normalize(nr);
  float facing = dot(n, V), rim = pow(1.0 - abs(facing), 2.5), top = max(n.z, 0.0);
  float hgt = clamp((w.z + 7.0) / 21.0, 0.0, 1.0);
  if (uVar > 1.5 && uVar < 2.5) hgt = clamp(0.5 + 0.5 * w.z / 14.0, 0.0, 1.0);
  float sp = specAt(hgt);
  vec3 col = palCol(hgt * 0.7 + tone * 0.18 + aRnd.x * 0.06 + aPuff.y * 0.08);
  col = max(mix(vec3(dot(col, vec3(0.333))), col, 1.9), 0.0);   // neon: push the palette saturation
  vec3 lining = mix(col, vec3(1.0), 0.05 + 0.12 * top);
  float layer = 0.45 + 1.6 * sp;
  float back = smoothstep(-0.5, 0.05, facing);        // the far side of a puff is hidden behind it
  float g = (0.006 + 0.34 * rim + 0.03 * top) * back * layer * (0.55 + 0.6 * uEnergy);
  vec3 o = mix(col * 0.5, lining, rim) * g;
  // sunset sea: warm low light grazing the rims from one side
  vec3 sunD = normalize(vec3(cos(uSpin * 0.05 + 0.6), sin(uSpin * 0.05 + 0.6), 0.12));
  o += uSun * vec3(1.0, 0.42, 0.12) * max(dot(n, sunD), 0.0) * (0.04 + 0.35 * rim) * (1.0 - 0.6 * hgt);
  // lightning inside the cloud
  float fl = 0.0;
  for (int i = 0; i < ${NFL}; i++) { vec3 d = w - uFlash[i].xyz; fl += uFlash[i].w * exp(-dot(d, d) / 30.0); }
  o += uFlashCol * fl * (0.05 + 0.8 * rim + 0.15 * top) * (0.3 + 0.7 * back);
  // drop thunder lights everything + the shock shell
  o += mix(col, vec3(1.0), 0.4) * uThunder * (0.02 + 0.5 * rim) * back;
  o += lining * shell * (0.25 + rim);
  // hats: glints in the mist
  float h = fract(sin(aRnd.y * 91.7 + uHatSeed) * 43758.5);
  float glint = step(0.993, h) * uHat;
  o *= 0.32;                                       // ~20 sprites overlap per pixel inside a puff
  o += vec3(1.0) * glint * 1.2;
  if (glint > 0.0) gl_PointSize = max(gl_PointSize * 0.35, 2.0);
  vA = env * smoothstep(0.6, 4.0, dz) * smoothstep(34.0, 26.0, length(w.xy));
  vCol = o;
}`;

const CLOUD_FS = `
uniform float uMaster; varying vec3 vCol; varying float vA;
void main(){
  vec2 q = gl_PointCoord - 0.5; float d2 = dot(q, q) * 4.0;
  float a = exp(-d2 * 3.5) - 0.03; if (a <= 0.0) discard;
  gl_FragColor = vec4(vCol * a * vA * uMaster, 1.0);
}`;

const WISP_VS = COMMON_U + NOISE + `
attribute vec4 aW; attribute float aEnd;
varying vec3 vCol;
void main(){
  vec3 p; float L = 0.25 + 1.2 * uHigh + 1.5 * uThunder + 0.4 * uBuild, alpha;
  if (uVar > 1.5 && uVar < 2.5) {                 // tunnel: speed streaks along the walls
    float life = fract(aW.w + uFlow * 0.05 * (0.6 + aW.z));
    float ang = aW.x * 6.2832 + uSpin * 0.4, rad = 4.0 + 12.0 * aW.y;
    p = vec3(cos(ang) * rad, 28.0 - life * 56.0, sin(ang) * rad);
    p.y += aEnd * L * 2.0;
    alpha = smoothstep(0.0, 0.1, life) * smoothstep(1.0, 0.85, life);
  } else {                                        // cirrus: streaming high wisps on a wind that curls
    float wa = uSpin * 0.2 + 0.5, cw = cos(wa), sw = sin(wa);
    float u = fract(aW.w + uFlow * 0.012 * (0.5 + aW.z)) * 2.0 - 1.0;
    float lane = floor(aW.x * 46.0); vec2 q = vec2(u * 30.0, (lane / 46.0 - 0.5) * 56.0 + (aW.y - 0.5) * 1.6);
    float zb = uVar < 0.5 ? 13.5 : (uVar < 1.5 ? 7.5 : 10.0);
    q.y += 3.0 * sin(q.x * 0.12 + lane * 1.7 + uFlow * 0.1);
    q.x -= aEnd * L * (1.0 + aW.z);
    float zz = zb + 3.0 * fract(lane * 0.618) + 0.3 * aW.y + 1.2 * sin(q.x * 0.2 + lane * 2.3) + uBuild * 3.0 * (fract(lane * 0.37) - 0.5);
    p = vec3(q.x * cw - q.y * sw, q.x * sw + q.y * cw, zz);
    alpha = (1.0 - u * u) * smoothstep(30.0, 22.0, length(p.xy));
  }
  float fl = 0.0;
  for (int i = 0; i < ${NFL}; i++) { vec3 d = p - uFlash[i].xyz; fl += uFlash[i].w * exp(-dot(d, d) / 60.0); }
  float sp = specAt(0.7 + 0.3 * aW.y);
  vec3 col = palCol(0.75 + 0.25 * aW.y + aW.x * 0.1); col = max(mix(vec3(dot(col, vec3(0.333))), col, 1.6), 0.0);
  float g = (0.008 + 0.09 * uHigh + 0.13 * sp) * (1.0 - aEnd) + 0.003;
  float h = fract(sin(aW.x * 311.7 + uHatSeed) * 43758.5);
  g += step(0.985, h) * uHat * 0.8 * (1.0 - aEnd);
  vCol = (col * g + (uFlashCol * fl * 0.12 + col * uThunder * 0.08) * (1.0 - 0.7 * aEnd)) * alpha;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const WISP_FS = `
uniform float uMaster; varying vec3 vCol;
void main(){ gl_FragColor = vec4(vCol * uMaster, 1.0); }`;

export class Cloudscape extends World {
  static title = 'CLOUDSCAPE'; static flavors = { psy: 1.1, techno: .9, peak: 1.2 }; static calm = .7;
  constructor(s) {
    super(s);
    const R = rng(1337), N = PUFFS * PER;
    const aLocal = new Float32Array(N * 3), aNrm = new Float32Array(N * 3), aPuff = new Float32Array(N * 4), aRnd = new Float32Array(N * 2);
    const sph = () => { let x, y, z, l; do { x = R() * 2 - 1; y = R() * 2 - 1; z = R() * 2 - 1; l = x * x + y * y + z * z; } while (l > 1 || l < 1e-4); l = Math.sqrt(l); return [x / l, y / l, z / l]; };
    let k = 0;
    for (let p = 0; p < PUFFS; p++) {
      const pr = [R(), R(), R(), R()];
      // cauliflower: a big core blob + 4..9 smaller blobs piled up on top / around, flat base
      const nb = 5 + Math.floor(R() * 5), bl = [[0, 0, 0, .62]];
      for (let b = 1; b < nb; b++) {
        const d = sph(); d[2] = Math.abs(d[2]) * .9 + .05; const dist = .35 + .3 * R();
        bl.push([d[0] * dist, d[1] * dist, d[2] * dist * .9, .26 + .26 * R()]);
      }
      let wsum = 0; for (const b of bl) wsum += b[3] * b[3];
      for (let i = 0; i < PER; i++, k++) {
        let u = R() * wsum, b = bl[0]; for (const bb of bl) { u -= bb[3] * bb[3]; if (u <= 0) { b = bb; break; } }
        const d = sph(), rr = b[3] * (R() < .85 ? .84 + .16 * Math.sqrt(R()) : .3 + .5 * R());   // mostly on the blob surface
        let x = b[0] + d[0] * rr, y = b[1] + d[1] * rr, z = b[2] + d[2] * rr, nx = d[0], ny = d[1], nz = d[2];
        if (z < -.3) { z = -.3 + (z + .3) * .15; nz = Math.min(nz, -.6); const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; }
        aLocal[k * 3] = x; aLocal[k * 3 + 1] = y; aLocal[k * 3 + 2] = z;
        aNrm[k * 3] = nx; aNrm[k * 3 + 1] = ny; aNrm[k * 3 + 2] = nz;
        aPuff.set(pr, k * 4); aRnd[k * 2] = R(); aRnd[k * 2 + 1] = R();
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(aLocal, 3));
    g.setAttribute('aLocal', new THREE.BufferAttribute(aLocal, 3));
    g.setAttribute('aNrm', new THREE.BufferAttribute(aNrm, 3));
    g.setAttribute('aPuff', new THREE.BufferAttribute(aPuff, 4));
    g.setAttribute('aRnd', new THREE.BufferAttribute(aRnd, 2));
    this.U = {
      uFlow: { value: 0 }, uSpin: { value: 0 }, uVar: { value: 0 }, uBass: { value: 0 }, uKick: { value: 0 }, uBuild: { value: 0 },
      uEnergy: { value: 0 }, uHigh: { value: 0 }, uHat: { value: 0 }, uHatSeed: { value: 0 }, uThunder: { value: 0 }, uShockR: { value: 0 },
      uShockA: { value: 0 }, uResY: { value: 720 }, uSun: { value: 0 }, uCalm: { value: 0 }, uB: { value: 0 }, uMaster: { value: 1 }, uCQ: { value: CQ },
      uSpec: { value: new Float32Array(SPEC_N) }, uPal: { value: [0, 1, 2, 3, 4].map(() => new THREE.Vector3(1, 1, 1)) },
      uFlash: { value: [...Array(NFL)].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uFlashCol: { value: new THREE.Vector3(1, 1, 1) },
    };
    const mat = (vs, fs) => new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: vs, fragmentShader: fs, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, toneMapped: false });
    this.cloud = new THREE.Points(g, mat(CLOUD_VS, CLOUD_FS)); this.cloud.frustumCulled = false; this.group.add(this.cloud);
    // wisps: 2 vertices per streak (head, tail)
    const W = WISPS, aW = new Float32Array(W * 8), aEnd = new Float32Array(W * 2), wp = new Float32Array(W * 6);
    for (let i = 0; i < W; i++) { const r = [R(), R(), R(), R()]; aW.set(r, i * 8); aW.set(r, i * 8 + 4); aEnd[i * 2 + 1] = 1; }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wg.setAttribute('aW', new THREE.BufferAttribute(aW, 4)); wg.setAttribute('aEnd', new THREE.BufferAttribute(aEnd, 1));
    this.wisp = new THREE.LineSegments(wg, mat(WISP_VS, WISP_FS)); this.wisp.frustumCulled = false; this.group.add(this.wisp);
    // lightning bolts: thick neon CPU lines
    this.bolt = this.lines(BOLTS, BN, false, .07);
    Object.assign(this.bolt.w.mat, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });   // unlit bolts add nothing (no black lines over the cloud)
    this.bP = new Float32Array(BOLTS * BN * 3); this.bC = new Float32Array(BOLTS * BN * 4); this.bG = new Float32Array(BOLTS); this.bH = new Float32Array(BOLTS);
    this.bOff = new Float32Array(BOLTS * BN * 3); this.bNext = 0;
    this.fl = [...Array(NFL)].map(() => ({ p: [0, 0, 0], a: 0 })); this.flNext = 0;
    // smoothed music
    this.s = { bass: 0, kick: 0, E: .3, build: 0, high: 0, hat: 0, calm: 0 }; this.spec = new Float32Array(SPEC_N);
    this.flow = 0; this.spin = 0; this.thunder = 0; this.shockT = 99; this.lastDrop = null; this.lastBeat = -1; this.pSnare = 0; this.lastState = 'normal';
  }
  // a random point inside the cloud volume of the current variant
  inCloud(V) {
    const a = Math.random() * TAU, u = Math.random();
    if (V === 0) return u < .55 ? [Math.cos(a) * 3 * u, Math.sin(a) * 3 * u, -2 + 10 * Math.random()] : [Math.cos(a) * (4 + 14 * u), Math.sin(a) * (4 + 14 * u), u < .8 ? 9 : -5.5];
    if (V === 1) { const r = 3 + 20 * Math.sqrt(u); return [Math.cos(a) * r, Math.sin(a) * r, -2.5 + Math.random()]; }
    if (V === 2) { const r = 9 + 3 * u; return [Math.cos(a) * r, -8 + 30 * Math.random(), Math.sin(a) * r]; }
    const r = 4 + 16 * u; return [Math.cos(a) * r, Math.sin(a) * r, .5];
  }
  flash(p, a) { const f = this.fl[this.flNext++ % NFL]; f.p = p; f.a = Math.max(a, f.a); }
  strike(V, power) {
    const b = this.bNext++ % BOLTS, A = this.inCloud(V); let Bp;
    if (V === 0) Bp = Math.random() < .6 ? [A[0] + (Math.random() - .5) * 8, A[1] + (Math.random() - .5) * 8, -13] : this.inCloud(V);
    else if (V === 2) { const a = Math.random() * TAU, r = 8 + 4 * Math.random(); Bp = [Math.cos(a) * r, A[1] + (Math.random() - .5) * 10, Math.sin(a) * r]; }
    else Bp = Math.random() < .5 ? [A[0] * .6 + (Math.random() - .5) * 6, A[1] * .6 + (Math.random() - .5) * 6, A[2] - 9] : this.inCloud(V);
    // midpoint-displacement jag
    const o = b * BN * 3, L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1], Bp[2] - A[2]);
    for (let i = 0; i < BN; i++) { const t = i / (BN - 1); for (let c = 0; c < 3; c++) this.bOff[o + i * 3 + c] = A[c] + (Bp[c] - A[c]) * t; }
    let amp = L * .12;
    for (let step = (BN - 1) >> 1; step >= 1; step >>= 1, amp *= .55) for (let i = step; i < BN - 1; i += step * 2) for (let c = 0; c < 3; c++) this.bOff[o + i * 3 + c] += (Math.random() - .5) * 2 * amp;
    this.bG[b] = power; this.bH[b] = Math.random();
    this.flash(A, power); this.flash(Bp, power * .5);
  }
  update(F, D, now) {
    if (this.vOff === undefined) this.vOff = CVQ !== null ? mod(+CVQ - this.variant, 4) : 0;
    const V = (this.variant + this.vOff) % 4, U = this.U, dt = clamp(D.dt || 1 / 60, 0, .1), s = this.s, L = D.pal.list(now), B = D.B;
    const ex = (tau) => 1 - Math.exp(-dt / tau);
    const brk = F.state === 'breakdown';
    s.bass += (F.bass - s.bass) * ex(.12); s.kick += (F.kick_env - s.kick) * ex(.05); s.E += (F.energy - s.E) * ex(.5);
    s.build += ((F.state === 'build' ? F.build : 0) - s.build) * ex(.6); s.high += (F.high - s.high) * ex(.15); s.calm += ((brk ? 1 : 0) - s.calm) * ex(1.2);
    for (let i = 0; i < SPEC_N; i++) this.spec[i] += (F.spectrum[i] - this.spec[i]) * ex(.1);
    // flow (drift / spread) and spin: slow and wide in breakdowns, swirling up in builds
    this.flow += dt * (.5 + .9 * s.E + .5 * s.bass + 1.5 * s.build) * (1 - .6 * s.calm);
    this.spin += dt * (.05 + .1 * s.E + 1.1 * s.build * s.build) * (1 - .5 * s.calm) * (this.seed > 50 ? 1 : -1);
    // drop: thunder burst + shockwave
    if (this.lastDrop === null) this.lastDrop = D.CH.lastDropB;
    const dropNow = D.CH.lastDropB !== this.lastDrop || (F.state === 'drop' && this.lastState === 'build');
    this.lastState = F.state;
    if (dropNow || (CDROP && this.flow > .6 && !this._cd && (this._cd = true))) { this.lastDrop = D.CH.lastDropB; this.thunder = 1.6; this.shockT = 0; for (let i = 0; i < BOLTS; i++) this.strike(V, 2.2); }
    this.thunder *= Math.exp(-dt * 2.2); this.shockT += dt;
    // lightning on the kick / snare, the "1" hits hardest; builds flicker more and more
    const bi = Math.floor(B);
    if (bi !== this.lastBeat) {
      this.lastBeat = bi;
      if (!brk && F.kick_env > .3) {
        if (F.bar_beat === 0) this.strike(V, 1.1 + .6 * s.E); else this.flash(this.inCloud(V), .35 + .4 * s.E);
      }
    }
    if (F.snare_env > .55 && this.pSnare < .4 && !brk) { if (Math.random() < .45) this.strike(V, .8); else this.flash(this.inCloud(V), .8); }
    this.pSnare = F.snare_env;
    if (s.build > .2 && Math.random() < dt * 8 * s.build) this.flash(this.inCloud(V), .3 + .7 * s.build * Math.random());
    if (brk && Math.random() < dt * .15) this.flash(this.inCloud(V), .25);
    for (let i = 0; i < NFL; i++) { const f = this.fl[i]; f.a *= Math.exp(-dt * 9); U.uFlash.value[i].set(f.p[0], f.p[1], f.p[2], f.a); }
    // palette
    for (let i = 0; i < 5; i++) { const c = D.pal.at(i / 5 + now * .01, now, L); U.uPal.value[i].set(c[0], c[1], c[2]); }
    const fc = D.pal.at(.5 + now * .03, now, L); U.uFlashCol.value.set(.55 + .45 * fc[0], .55 + .45 * fc[1], .55 + .45 * fc[2]).multiplyScalar(1.6);
    // uniforms
    U.uFlow.value = this.flow; U.uSpin.value = this.spin; U.uVar.value = V; U.uBass.value = s.bass; U.uKick.value = s.kick;
    U.uBuild.value = s.build; U.uEnergy.value = s.E * (1 - .4 * s.calm); U.uHigh.value = s.high; U.uHat.value = brk ? .3 * F.hat_env : F.hat_env;
    U.uHatSeed.value = Math.floor(B * 4) * 1.37 % 100; U.uThunder.value = this.thunder; U.uB.value = B; U.uCalm.value = s.calm;
    U.uShockR.value = this.shockT * 26; U.uShockA.value = Math.max(0, 1 - this.shockT / 1.4);
    U.uSun.value = V === 1 ? 1 : V === 3 ? .35 : 0; U.uSpec.value.set(this.spec);
    U.uResY.value = window.innerHeight * Math.min(window.devicePixelRatio || 1, 1.5);
    // bolts: flicker out
    for (let b = 0; b < BOLTS; b++) {
      this.bG[b] *= Math.exp(-dt * 7);
      const g = this.bG[b] * (.6 + .4 * Math.sin(now * 90 + b * 3)) * 4, c = D.pal.at(this.bH[b] * .3 + .4, now, L), o = b * BN;
      for (let i = 0; i < BN; i++) {
        const j = (o + i) * 3, jj = (o + i) * 4, wob = g > .01 ? .15 : 0;
        this.bP[j] = this.bOff[j] + (Math.random() - .5) * wob; this.bP[j + 1] = this.bOff[j + 1] + (Math.random() - .5) * wob; this.bP[j + 2] = this.bOff[j + 2];
        this.bC[jj] = .5 + .5 * c[0]; this.bC[jj + 1] = .5 + .5 * c[1]; this.bC[jj + 2] = .5 + .5 * c[2]; this.bC[jj + 3] = g > .01 ? g : 0;
      }
    }
    this.bolt.push(this.bP, this.bC);
    // camera
    if (V === 0) this.stage = { kind: 'orbit', target: [0, 0, 2], dist: 34, el: [.16, .2], lens: 20, roll: .4, R: 12 };
    else if (V === 1) this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 28, el: [.3, .14], lens: 18, roll: .35, R: 16 };
    else if (V === 2) this.stage = { kind: 'fly', pos: [0, -22, 0], look: [3 * Math.sin(this.flow * .07), 30, 2 * Math.cos(this.flow * .05)], sway: [2.5, 2.5, 1], lens: 15, roll: 1, up: [0, 0, 1] };
    else this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 32, el: [.8, .3], lens: 20, roll: .6, R: 14 };
  }
  setMaster(m) { super.setMaster(m); this.U.uMaster.value = m; }
}

export const WORLDS_CLOUDS = [Cloudscape];
