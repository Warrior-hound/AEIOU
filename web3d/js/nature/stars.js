// AEIOU 3D - nature worlds: SHOOTING STARS.
// A deep 3D starfield (~85k twinkling GPU points + a milky band with soft haze puffs) that surrounds the stage target,
// crossed by meteors: GPU instanced camera-facing ribbons (glowing heads, long tapering neon trails that follow the exact
// flight path, incl. curved spiral paths), breaking up into GPU spark showers. All motion is analytic in the shaders
// (birth time + path params per meteor), so the CPU only writes a few floats when something is launched.
// Music: kick -> a meteor (the bar's "1" -> a big one that bursts into sparks)   hats -> the field twinkles (new subset each hat)
//        spectrum -> meteor colours + trail lengths, star brightness per bin   energy/build -> rate (a build grows into a shower)
//        drop -> a massive burst from the radiant + field flash   breakdown -> few, long, slow dreamy meteors
//        beat clock -> field rotation, radiant drift, kick ring rolling out through the field
// Variants: RADIANT shower, CROSSFIRE, SPIRAL comet swarm, STARFALL (vertical downpour).
import * as THREE from 'three';
import { TAU, clamp, smooth, mod } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';
import { GLOW } from '../gfx.js';

const MAXM = 360, SEG = 64, MAXS = 16000, NPAL = 8;
const N_FIELD = 52000, N_BAND = 34000, N_PUFF = 2600;

const PAL_GLSL = `
uniform vec3 uPal[${NPAL}];
vec3 palAt(float x){ x = fract(x) * ${NPAL}.0; float fi = floor(x); int i = int(fi); int j = int(mod(fi + 1.0, ${NPAL}.0));
  return mix(uPal[i], uPal[j], smoothstep(0.0, 1.0, x - fi)); }
`;
const pxScale = `float pxs = projectionMatrix[1][1] * uH * 0.5;`;   // pixels per world unit at depth 1

// ------------------------------------------------------------------------------------------------ star field
const STAR_VS = `
${PAL_GLSL}
attribute vec4 aR;            // phase, size (world), palette x, kind (0 star, 1 band star, 2 haze puff)
uniform float uTime, uH, uHat, uHatSeed, uKick, uKickR, uEnergy, uBright, uFlash, uPalShift;
uniform float uSpec[${SPEC_N}];
varying vec3 vC; varying float vA; varying float vKind;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float z = max(-mv.z, 0.05); ${pxScale}
  float ph = aR.x, kind = aR.w; vKind = kind;
  float tw = 0.6 + 0.4 * sin(uTime * (0.9 + 3.2 * fract(ph * 7.13)) + ph * 40.0);
  tw *= 0.82 + 0.18 * sin(uTime * (6.0 + 6.0 * fract(ph * 3.7)) + ph * 13.0);           // scintillation
  float hat = step(0.83, fract(ph * 91.7 + uHatSeed)) * uHat;                         // a fresh subset flashes on every hat
  float sp = uSpec[int(fract(ph * 17.31) * ${SPEC_N - 1}.99)];
  float r = length(position);
  float ring = exp(-pow((r - uKickR) / 2.4, 2.0)) * uKick;
  float base = kind > 1.5 ? 1.0 : (0.25 + 2.2 * pow(fract(ph * 31.7), 7.0));
  float br = uBright * base * (kind > 1.5 ? 1.0 : tw) * (1.0 + 1.3 * sp * uEnergy) + (kind > 1.5 ? 0.0 : 2.6 * hat) + 1.2 * ring + uFlash;
  vec3 pc = palAt(aR.z + uPalShift);
  vC = kind > 1.5 ? pc : mix(vec3(1.0), pc, 0.45 + 0.5 * fract(ph * 5.1));
  float px = aR.y * pxs / z * (1.0 + 0.7 * hat + 0.4 * ring);
  float ps = clamp(px, kind > 1.5 ? 2.0 : 1.7, kind > 1.5 ? 220.0 : 16.0);
  vA = br * clamp(px / ps, 0.3, 1.0) * (kind > 1.5 ? 0.016 * clamp(ps / 30.0, 0.25, 1.0) : 1.0);
  gl_PointSize = ps;
  gl_Position = projectionMatrix * mv;
}`;
const STAR_FS = `
uniform float uMaster;
varying vec3 vC; varying float vA; varying float vKind;
void main(){
  vec2 d = gl_PointCoord * 2.0 - 1.0; float r2 = dot(d, d); if (r2 > 1.0) discard;
  float k = vKind > 1.5 ? exp(-r2 * 3.0) * (1.0 - r2) : exp(-r2 * 7.0) + 0.25 * exp(-r2 * 2.5) * (1.0 - r2);
  gl_FragColor = vec4(vC * vA * k * uMaster, 1.0);
}`;

// ------------------------------------------------------------------------------------------------ meteors (instanced ribbons + heads)
const MET_VS = `
${PAL_GLSL}
attribute vec3 aUV;           // ribbon: (s 0 head..1 tail, side -1..1, 0)   head billboard: (cx, cy, 1)
attribute vec3 iP0; attribute vec3 iV; attribute vec4 iT; attribute vec4 iC; attribute vec4 iC2;
// iT: birth, life, trail time, width   iC: head rgb, intensity   iC2: tail rgb, spin rate about z (rad/s)
uniform float uTime, uH;
varying vec3 vCol; varying vec2 vQ; varying float vA; varying float vS; varying float vHead;
vec3 path(float t){ vec3 q = iP0 + iV * t; float a = iC2.w * t, c = cos(a), s = sin(a); return vec3(c * q.x - s * q.y, s * q.x + c * q.y, q.z); }
void main(){
  float age = uTime - iT.x, life = iT.y, T = iT.z;
  vHead = aUV.z; vQ = aUV.xy; vS = aUV.x;
  if (age < 0.0 || age > life + T || iC.w <= 0.0) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); vA = 0.0; vCol = vec3(0.0); return; }
  float x = age / life;
  float env = smoothstep(0.0, 0.1 * life, age) * (1.0 - smoothstep(0.82 * life, life, age)) * (0.75 + 0.6 * x * x);  // flares before it burns out
  ${pxScale}
  if (aUV.z > 0.5) {                                         // glowing head
    vec4 c0 = modelViewMatrix * vec4(path(min(age, life)), 1.0);
    float z = max(-c0.z, 0.05), sz = clamp(iT.w * 3.8 * (0.8 + 0.5 * env), 6.0 * z / pxs, 46.0 * z / pxs);
    c0.xy += aUV.xy * sz;
    vA = iC.w * env * (age <= life ? 1.0 : 0.0) * clamp(iT.w * 3.8 * pxs / z / 6.0, 0.35, 1.0);
    vCol = iC.rgb;
    gl_Position = projectionMatrix * c0; return;
  }
  float s = aUV.x, ts = age - s * T, tt = clamp(ts, 0.0, life);
  vec3 p = path(tt);
  vec4 c0 = modelViewMatrix * vec4(p, 1.0);
  vec3 tv = (modelViewMatrix * vec4(path(tt + 0.01) - path(tt - 0.01), 0.0)).xyz;
  vec3 side = cross(tv, c0.xyz); float sl = length(side); side = sl > 1e-6 ? side / sl : vec3(0.0, 1.0, 0.0);
  float z = max(-c0.z, 0.05), pw = 1.3 * z / pxs;          // world size of ~1.3 px at this depth
  float w = iT.w * pow(1.0 - s, 1.25) * (0.65 + 0.35 * env), wv = max(w, pw);
  c0.xyz += side * aUV.y * wv;
  float alive = smoothstep(0.0, 0.04, ts / max(T, 1e-3)) * (1.0 - smoothstep(life - 0.03, life, ts));  // no trail before birth / past death
  float fade = 1.0 - smoothstep(0.0, T, age - life);         // the train fades after the head burns out
  float trail = pow(1.0 - s, 1.7);
  vA = iC.w * trail * alive * fade * max(env, 0.35 * step(life, age)) * clamp(w / wv + 0.15, 0.0, 1.0);
  vCol = mix(iC.rgb, iC2.rgb, smoothstep(0.0, 0.7, s));
  gl_Position = projectionMatrix * c0;
}`;
const MET_FS = `
uniform float uMaster;
varying vec3 vCol; varying vec2 vQ; varying float vA; varying float vS; varying float vHead;
void main(){
  if (vA <= 0.0) discard;
  vec3 c;
  if (vHead > 0.5) {
    float r2 = dot(vQ, vQ); if (r2 > 1.0) discard;
    float halo = exp(-r2 * 7.0) * 0.55 * (1.0 - r2), core = exp(-r2 * 70.0) * 1.5;
    float spikes = (exp(-abs(vQ.x) * 40.0) + exp(-abs(vQ.y) * 40.0)) * exp(-r2 * 3.0) * 0.45;
    c = vCol * (halo + spikes) + vec3(1.0) * core;
  } else {
    float q = vQ.y, g = exp(-q * q * 3.2) * (1.0 - q * q), hot = exp(-q * q * 22.0) * pow(1.0 - vS, 5.0);
    c = vCol * g * 1.15 + vec3(1.0) * hot * 0.7;
  }
  gl_FragColor = vec4(c * vA * uMaster, 1.0);
}`;

// ------------------------------------------------------------------------------------------------ sparks
const SPK_VS = `
attribute vec3 aV; attribute vec4 aT; attribute vec4 aC;   // aT: birth, life, size, drag   aC: rgb, intensity
uniform float uTime, uH;
varying vec3 vC; varying float vA;
void main(){
  float age = uTime - aT.x;
  if (age < 0.0 || age > aT.y) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; return; }
  float k = aT.w, x = age / aT.y;
  vec3 p = position + aV * (1.0 - exp(-k * age)) / k + vec3(0.0, 0.0, -0.5) * age * age;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float z = max(-mv.z, 0.05), pxs = projectionMatrix[1][1] * uH * 0.5;
  float px = aT.z * pxs / z, ps = clamp(px, 1.6, 14.0);
  float flick = 0.65 + 0.35 * sin(age * 47.0 + aT.x * 913.0);
  vA = aC.w * pow(1.0 - x, 1.6) * flick * clamp(px / ps, 0.3, 1.0);
  vC = mix(vec3(1.0), aC.rgb, smoothstep(0.0, 0.35, x));     // white-hot, cooling into colour
  gl_PointSize = ps;
  gl_Position = projectionMatrix * mv;
}`;
const SPK_FS = `
uniform float uMaster;
varying vec3 vC; varying float vA;
void main(){
  vec2 d = gl_PointCoord * 2.0 - 1.0; float r2 = dot(d, d); if (r2 > 1.0 || vA <= 0.0) discard;
  gl_FragColor = vec4(vC * vA * (exp(-r2 * 6.0) + 0.2 * (1.0 - r2)) * uMaster, 1.0);
}`;

const VARIANTS = ['radiant', 'crossfire', 'spiral', 'starfall'];
const rnd = (a, b) => a + Math.random() * (b - a);
function sphere(r) { const z = rnd(-1, 1), a = rnd(0, TAU), q = Math.sqrt(1 - z * z); return [q * Math.cos(a) * r, q * Math.sin(a) * r, z * r]; }
const gauss = () => { let u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * Math.random()); };

export class ShootingStars extends World {
  static title = 'SHOOTING STARS';
  static flavors = { psy: 1.1, techno: .9, peak: 1.3 }; static calm = .65;
  constructor(s) {
    super(s);
    this.palU = Array.from({ length: NPAL }, () => new THREE.Vector3(1, 1, 1));
    this.spec = new Float32Array(SPEC_N);
    const H = () => window.innerHeight * Math.min(window.devicePixelRatio || 1, 1.5);
    this.H = H;
    const common = () => ({ uTime: { value: 0 }, uH: { value: H() }, uMaster: { value: 1 }, uPal: { value: this.palU } });
    const matOpts = { transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, toneMapped: false };

    // ---- star field + milky band + haze
    const NT = N_FIELD + N_BAND + N_PUFF, pos = new Float32Array(NT * 3), aR = new Float32Array(NT * 4);
    let o = 0;
    for (let i = 0; i < N_FIELD; i++, o++) {
      const r = 30 * Math.cbrt(rnd(.004, 1)), p = sphere(r);
      pos.set(p, o * 3); aR.set([Math.random(), .035 + .09 * Math.random() ** 5, Math.random(), 0], o * 4);
    }
    // band: a tilted great circle; clumpy, with a dark lane
    const bandPt = () => {
      for (;;) {
        const th = rnd(0, TAU), dens = .55 + .45 * Math.sin(3 * th + 1) * Math.sin(7 * th + 2.3) + .2 * Math.sin(13 * th);
        if (Math.random() > dens) continue;
        const r = 9 + 21 * Math.sqrt(Math.random()), thick = (.7 + .06 * r) * (.65 + .35 * Math.sin(5 * th + .7));
        const n = gauss() * thick;
        if (Math.abs(n) < .22 * thick && Math.random() < .75) continue;
        return [th, r, n];
      }
    };
    for (let i = 0; i < N_BAND; i++, o++) {
      const [th, r, n] = bandPt();
      pos.set([Math.cos(th) * r, Math.sin(th) * r, n + gauss() * .4], o * 3);
      aR.set([Math.random(), .03 + .06 * Math.random() ** 4, th / TAU * .5 + .15 * Math.random(), 1], o * 4);
    }
    for (let i = 0; i < N_PUFF; i++, o++) {
      const [th, r, n] = bandPt();
      pos.set([Math.cos(th) * r, Math.sin(th) * r, n * .7], o * 3);
      aR.set([Math.random(), 1.2 + 2.2 * Math.random(), th / TAU * .5 + .1 * Math.random(), 2], o * 4);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('aR', new THREE.BufferAttribute(aR, 4));
    this.starMat = new THREE.ShaderMaterial({ ...matOpts, vertexShader: STAR_VS, fragmentShader: STAR_FS,
      uniforms: { ...common(), uHat: { value: 0 }, uHatSeed: { value: 0 }, uKick: { value: 0 }, uKickR: { value: 0 }, uEnergy: { value: 0 },
        uBright: { value: .5 }, uFlash: { value: 0 }, uPalShift: { value: 0 }, uSpec: { value: this.spec } } });
    this.starMat.uniforms.uPal = { value: this.palU };
    this.stars = new THREE.Points(sg, this.starMat); this.stars.frustumCulled = false;
    this.field = new THREE.Group(); this.field.add(this.stars); this.group.add(this.field);

    // ---- meteors: one ribbon (SEG+1 x 2 verts) + a head billboard, instanced MAXM times
    const mg = new THREE.InstancedBufferGeometry(), nv = (SEG + 1) * 2 + 4, uv = new Float32Array(nv * 3), idx = [];
    for (let i = 0; i <= SEG; i++) { const s = i / SEG; uv.set([s, -1, 0, s, 1, 0], i * 6); if (i < SEG) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
    const hb = (SEG + 1) * 2; uv.set([-1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1], hb * 3); idx.push(hb, hb + 1, hb + 2, hb, hb + 2, hb + 3);
    mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); mg.setAttribute('aUV', new THREE.BufferAttribute(uv, 3)); mg.setIndex(idx);
    this.mA = {};
    for (const [k, n] of [['iP0', 3], ['iV', 3], ['iT', 4], ['iC', 4], ['iC2', 4]]) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(MAXM * n), n); a.setUsage(THREE.DynamicDrawUsage); mg.setAttribute(k, a); this.mA[k] = a;
    }
    mg.instanceCount = MAXM;
    this.metMat = new THREE.ShaderMaterial({ ...matOpts, side: THREE.DoubleSide, vertexShader: MET_VS, fragmentShader: MET_FS, uniforms: common() });
    this.metMat.uniforms.uPal = this.starMat.uniforms.uPal;
    this.meteors = new THREE.Mesh(mg, this.metMat); this.meteors.frustumCulled = false; this.group.add(this.meteors);
    this.mi = 0; this.mDirty = false;

    // ---- sparks: ring buffer of GPU ballistic points
    const kg = new THREE.BufferGeometry(); this.kA = {};
    for (const [k, n] of [['position', 3], ['aV', 3], ['aT', 4], ['aC', 4]]) {
      const a = new THREE.BufferAttribute(new Float32Array(MAXS * n), n); a.setUsage(THREE.DynamicDrawUsage); kg.setAttribute(k, a); this.kA[k] = a;
    }
    for (let i = 0; i < MAXS; i++) this.kA.aT.array[i * 4] = -1e6;
    this.spkMat = new THREE.ShaderMaterial({ ...matOpts, vertexShader: SPK_VS, fragmentShader: SPK_FS, uniforms: common() });
    this.sparks = new THREE.Points(kg, this.spkMat); this.sparks.frustumCulled = false; this.group.add(this.sparks);
    this.si = 0; this.sLo = MAXS; this.sHi = -1; this.sWrap = false;
    for (let i = 0; i < MAXM; i++) this.mA.iT.array[i * 4] = -1e6;

    this.t0 = null; this.T = 0; this.acc = 0; this.kPrev = 0; this.hPrev = 0; this.lastKickT = -9; this.seenDrop = undefined;
    this.sE = 0; this.sBuild = 0; this.sBd = 0; this.sKick = 0; this.sHat = 0; this.flash = 0; this.lastBeat = -1;
    this.radDir = [0, 0, 1]; this.palX = 0; this.cH = [1, 1, 1]; this.cT = [1, 1, 1]; this.L = null; this.now = 0;
    this.burstQ = 0;
  }

  // ---- launching ----------------------------------------------------------------------------------
  pathAt(p0, v, w, t) { const qx = p0[0] + v[0] * t, qy = p0[1] + v[1] * t, qz = p0[2] + v[2] * t, c = Math.cos(w * t), s = Math.sin(w * t); return [c * qx - s * qy, s * qx + c * qy, qz]; }
  colours(big) {                       // spectrum -> palette position; returns spec value of the picked bin
    const sp = this.spec; let tot = 0; for (let i = 0; i < SPEC_N; i++) tot += sp[i] * sp[i] + .002;
    let r = Math.random() * tot, b = 0; for (; b < SPEC_N - 1; b++) { r -= sp[b] * sp[b] + .002; if (r <= 0) break; }
    const x = b / SPEC_N * .85 + this.palX, D = this.D, L = this.L;
    const h = D.pal.at(x, this.now, L), t = D.pal.at(x + .22 + (big ? .1 : 0), this.now, L), k = big ? .22 : .1;
    this.cH[0] = h[0] + (1 - h[0]) * k; this.cH[1] = h[1] + (1 - h[1]) * k; this.cH[2] = h[2] + (1 - h[2]) * k;
    this.cT[0] = t[0]; this.cT[1] = t[1]; this.cT[2] = t[2];
    return sp[b];
  }
  meteor(p0, v, life, trailT, width, inten, w = 0, delay = 0, burst = 0) {
    const i = this.mi++ % MAXM, A = this.mA, birth = this.T + delay;
    A.iP0.array.set(p0, i * 3); A.iV.array.set(v, i * 3);
    A.iT.array[i * 4] = birth; A.iT.array[i * 4 + 1] = life; A.iT.array[i * 4 + 2] = trailT; A.iT.array[i * 4 + 3] = width;
    const c = A.iC.array, c2 = A.iC2.array;
    c[i * 4] = this.cH[0]; c[i * 4 + 1] = this.cH[1]; c[i * 4 + 2] = this.cH[2]; c[i * 4 + 3] = inten;
    c2[i * 4] = this.cT[0]; c2[i * 4 + 1] = this.cT[1]; c2[i * 4 + 2] = this.cT[2]; c2[i * 4 + 3] = w;
    this.mDirty = true;
    if (burst > 0) {                       // breaks up: sparks fly on from where the head dies
      const e = this.pathAt(p0, v, w, life * .97), e2 = this.pathAt(p0, v, w, life * .97 - .02);
      const vx = (e[0] - e2[0]) / .02, vy = (e[1] - e2[1]) / .02, vz = (e[2] - e2[2]) / .02;
      this.sparkBurst(e, [vx * .3, vy * .3, vz * .3], burst, rnd(3, 8), birth + life * .95, .6, 1.8, this.cH, this.cT);
    }
  }
  sparkBurst(c, v0, n, spd, birth, l0, l1, cA, cB) {
    const A = this.kA;
    for (let j = 0; j < n; j++) {
      const i = this.si; this.si = (this.si + 1) % MAXS; if (this.si === 0) this.sWrap = true;
      if (i < this.sLo) this.sLo = i; if (i > this.sHi) this.sHi = i;
      const d = sphere(spd * (.25 + .75 * Math.random() ** .5)), cc = Math.random() < .5 ? cA : cB;
      A.position.array.set(c, i * 3);
      A.aV.array[i * 3] = v0[0] + d[0]; A.aV.array[i * 3 + 1] = v0[1] + d[1]; A.aV.array[i * 3 + 2] = v0[2] + d[2];
      const T = A.aT.array; T[i * 4] = birth + Math.random() * .08; T[i * 4 + 1] = rnd(l0, l1); T[i * 4 + 2] = rnd(.04, .1); T[i * 4 + 3] = rnd(1.2, 2.6);
      const C = A.aC.array; C[i * 4] = cc[0]; C[i * 4 + 1] = cc[1]; C[i * 4 + 2] = cc[2]; C[i * 4 + 3] = rnd(.8, 1.8);
    }
  }
  // one meteor in the current variant's style. size: 0 small .. 1 big (bar's "1")   delay: s until it appears
  launch(size, delay = 0, fromRadiant = false) {
    const mode = fromRadiant ? 'radiant' : VARIANTS[this.variant % VARIANTS.length];
    const bd = this.sBd, slow = 1 - .62 * bd, spv = this.colours(size > .6);
    const len = (5 + 9 * spv + 5 * this.sE) * (1 + .7 * size) * (1 + .8 * bd);
    const width = (.05 + .05 * this.sE + .09 * size) * (1 + .3 * bd);
    const inten = (.8 + .6 * this.sE + 1.2 * size) * (1 - .25 * bd);
    const burst = size > .6 ? Math.floor(50 + 70 * size) : Math.random() < .12 ? 24 : 0;
    let p0, v, w = 0, life, speed;
    if (mode === 'spiral') {
      const a = rnd(0, TAU), r = rnd(14, 25), z = rnd(-9, 9);
      w = (this.seed % 2 > 1 ? -1 : 1) * rnd(.45, .9) * slow * (1 + .3 * size);
      p0 = [Math.cos(a) * r, Math.sin(a) * r, z];
      const inward = rnd(1.5, 3.5) * slow;
      v = [-Math.cos(a) * inward, -Math.sin(a) * inward, -z * rnd(.04, .12) * slow + rnd(-.6, .6)];
      speed = Math.hypot(r * w, inward); life = rnd(2.5, 4.5) / slow ** .5;
    } else {
      speed = rnd(22, 34) * slow * (1 + .25 * size);
      if (mode === 'radiant') {
        const R = this.radDir, e1 = norm3(cross3(R, Math.abs(R[2]) < .9 ? [0, 0, 1] : [1, 0, 0])), e2 = cross3(R, e1);
        const ra = rnd(0, TAU), rr = 17 * Math.sqrt(Math.random()), ox = Math.cos(ra) * rr, oy = Math.sin(ra) * rr, back = rnd(16, 26);
        p0 = [R[0] * back + e1[0] * ox + e2[0] * oy, R[1] * back + e1[1] * ox + e2[1] * oy, R[2] * back + e1[2] * ox + e2[2] * oy];
        const d = norm3([-R[0] + (e1[0] * ox + e2[0] * oy) * .035, -R[1] + (e1[1] * ox + e2[1] * oy) * .035, -R[2] + (e1[2] * ox + e2[2] * oy) * .035]);
        v = [d[0] * speed, d[1] * speed, d[2] * speed]; life = rnd(30, 44) / speed;
      } else if (mode === 'crossfire') {
        const a = sphere(26), m = sphere(rnd(0, 9)), d = norm3([m[0] - a[0], m[1] - a[1], m[2] - a[2]]);
        p0 = a; v = [d[0] * speed, d[1] * speed, d[2] * speed]; life = rnd(36, 50) / speed;
        if (size > .6) {                    // big ones come as a crossing pair
          const b = [-a[0], -a[1], -a[2]]; const save = this.cH.slice(); this.colours(true);
          this.meteor(b, [-v[0], -v[1], -v[2]], life, len / speed, width, inten, 0, delay, 0); this.cH = save;
        }
      } else {                              // starfall: a slanted downpour
        const a = rnd(0, TAU), r = 20 * Math.sqrt(Math.random()), sx = Math.cos(this.seed) * .35, sy = Math.sin(this.seed) * .35;
        p0 = [Math.cos(a) * r - sx * 14, Math.sin(a) * r - sy * 14, rnd(18, 26)];
        const d = norm3([sx + rnd(-.05, .05), sy + rnd(-.05, .05), -1]); v = [d[0] * speed, d[1] * speed, d[2] * speed]; life = rnd(32, 48) / speed;
      }
    }
    this.meteor(p0, v, life, len / speed, width, inten, w, delay, burst);
  }

  // ---- frame ---------------------------------------------------------------------------------------
  update(F, D, now) {
    if (this.t0 === null) this.t0 = now;
    const dt = clamp(D.dt || 1 / 60, 0, .1), B = D.B, L = D.pal.list(now);
    this.T = now - this.t0; this.D = D; this.L = L; this.now = now;
    for (let i = 0; i < NPAL; i++) { const c = D.pal.at(i / NPAL, now, L); this.palU[i].set(c[0], c[1], c[2]); }
    for (let i = 0; i < SPEC_N; i++) this.spec[i] += (F.spectrum[i] - this.spec[i]) * .35;
    const lp = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k));
    this.sE = lp(this.sE, F.energy, 3); this.sBuild = lp(this.sBuild, F.build, 2);
    this.sBd = lp(this.sBd, F.state === 'breakdown' ? 1 : 0, 1.2);
    this.sKick = Math.max(this.sKick * Math.exp(-dt * 5), F.kick_env); this.sHat = Math.max(this.sHat * Math.exp(-dt * 9), F.hat_env);
    this.palX = now * .015 + this.seed * .01;
    const mode = VARIANTS[this.variant % VARIANTS.length];

    // radiant drifts slowly with the beat clock
    const ra = this.seed + TAU * B / 256, re = .35 + .25 * Math.sin(TAU * B / 512 + this.seed);
    this.radDir[0] = Math.cos(re) * Math.cos(ra); this.radDir[1] = Math.cos(re) * Math.sin(ra); this.radDir[2] = Math.sin(re);

    // kick -> a meteor (bigger on the bar's "1")
    const kickEdge = F.kick_env > .5 && this.kPrev <= .5 && now - this.lastKickT > .12; this.kPrev = F.kick_env;
    if (kickEdge) {
      this.lastKickT = now; const one = F.bar_beat === 0;
      this.launch(one ? .8 + .2 * this.sE : .25 + .2 * this.sE);
      if (one && this.sBd < .5) this.launch(.35, .05);
    }
    // hats -> new twinkle subset
    if (F.hat_env > .45 && this.hPrev <= .45) this.starMat.uniforms.uHatSeed.value = Math.random() * 10; this.hPrev = F.hat_env;
    // background rate: energy, and a build grows into a shower (from the radiant)
    const rate = this.sBd > .5 ? .35 : .5 + 2.2 * this.sE + 22 * this.sBuild * this.sBuild;
    this.acc += rate * dt;
    while (this.acc >= 1) { this.acc -= 1; this.launch(Math.random() * .25, Math.random() * dt, this.sBuild > .3 && Math.random() < .7); }
    // radiant shimmer: a little star that keeps sparking at the radiant (radiant / builds)
    if (F.beat_count !== this.lastBeat) {
      this.lastBeat = F.beat_count;
      if (mode === 'radiant' || this.sBuild > .3) { const r = this.radDir; this.colours(false); this.sparkBurst([r[0] * 25, r[1] * 25, r[2] * 25], [0, 0, 0], 14 + Math.floor(40 * this.sBuild), 1.5 + 3 * this.sBuild, this.T, .6, 1.4, this.cH, [1, 1, 1]); }
    }
    // drop -> a massive burst from the radiant
    const dB = D.CH ? D.CH.lastDropB : D.rig && D.rig.dropB;
    if (this.seenDrop === undefined) this.seenDrop = dB;
    else if (dB !== this.seenDrop) {
      this.seenDrop = dB;
      if (B - dB < 2) {
        for (let k = 0; k < 150; k++) this.launch(.15 + .5 * Math.random() ** 3, Math.random() ** 1.6 * 1.6, true);
        const r = this.radDir; this.colours(true); this.sparkBurst([r[0] * 24, r[1] * 24, r[2] * 24], [0, 0, 0], 900, 14, this.T, .8, 2.4, this.cH, this.cT);
        this.flash = 1;
      }
    }
    this.flash *= Math.exp(-dt * 2.2);

    // uniforms
    const T = this.T, h = this.H();
    for (const m of [this.starMat, this.metMat, this.spkMat]) { m.uniforms.uTime.value = T; m.uniforms.uH.value = h; }
    const su = this.starMat.uniforms;
    su.uHat.value = this.sHat * (1 - .6 * this.sBd); su.uKick.value = this.sKick * (1 - .5 * this.sBd); su.uKickR.value = 4 + 30 * mod(B, 1) ** .7;
    su.uEnergy.value = this.sE; su.uBright.value = .42 + .25 * this.sE + .2 * this.sBuild; su.uFlash.value = 1.4 * this.flash; su.uPalShift.value = now * .01;
    this.field.rotation.set(.5 + .25 * Math.sin(this.seed), .3 * Math.cos(this.seed * 1.7), TAU * B / 512 + this.seed);

    if (this.mDirty) { for (const k in this.mA) this.mA[k].needsUpdate = true; this.mDirty = false; }
    if (this.sHi >= 0) {
      for (const k in this.kA) {
        const a = this.kA[k]; a.clearUpdateRanges();
        if (!this.sWrap) a.addUpdateRange(this.sLo * a.itemSize, (this.sHi - this.sLo + 1) * a.itemSize);
        a.needsUpdate = true;
      }
      this.sLo = MAXS; this.sHi = -1; this.sWrap = false;
    }

    const bd = this.sBd;
    this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 21 + 5 * bd, el: [mode === 'starfall' ? .1 : .3, .45], lens: 22, roll: .55, R: 12 };
  }
  setMaster(m) { super.setMaster(m); const g = m * GLOW; this.starMat.uniforms.uMaster.value = g; this.metMat.uniforms.uMaster.value = g; this.spkMat.uniforms.uMaster.value = g; }
}
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1e-9; return [a[0] / l, a[1] / l, a[2] / l]; };

export const WORLDS_STARS = [ShootingStars];
