// AEIOU 3D - nature worlds: SEA NETTLE. A Pacific sea nettle (Chrysaora fuscescens) in neon: a golden translucent bell
// (GPU shell: fresnel rim glow, 16 dark radial stripes, mottling, 32 scalloped lappets, glowing canals + gonad frills
// seen from inside), long dark-red marginal tentacles (CPU physics: follow-the-leader chains dragged by the water the
// jelly swims through, plus travelling waves) and frilly cream oral arms (GPU ruffled ribbons twisting round a
// simulated spine, spine streamed to the GPU in a float texture). Marine snow (GPU points) streams past to show the swim.
//
// Music: the bell CONTRACTS on the kick (beat-locked pulse: fast close, slow relax) and the thrust drives the jelly
// forward, tentacles whip and lag behind; builds double / quadruple the pulse rate; snare = a ripple running down the
// oral arms; spectrum = one bin per tentacle (48 on the mother); hats = bioluminescent sparks; a drop = a huge
// contraction + flash, tentacles fly out radially then stream back; breakdown = slow drifting, gentle pulses every 2 beats.
// Variants: MOTHER + 5 babies (babies pulse twice as fast on the off-beat) / SWARM of 6 (a pulse chain reaction) /
// GIANT solo, tilted like the photo / RING of 6 (the pulse chases round the ring).
import * as THREE from 'three';
import { TAU, clamp, smooth, mod } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';
import { GLOW } from '../gfx.js';

// test hook (like ?wname): ?jv=N starts on variant N
const JV = (() => { try { return parseInt(new URLSearchParams(location.search).get('jv'), 10) || 0; } catch (e) { return 0; } })();
function hash(i, s) { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); }
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
let FF = 1;
// one Laplacian pass over a chain (root fixed): a cheap bending stiffness that irons out zig-zags
function smoothChain(p, o0, n, k) {
  let px = p[o0], py = p[o0 + 1], pz = p[o0 + 2];
  for (let i = 1; i < n - 1; i++) {
    const j = o0 + i * 3, cx = p[j], cy = p[j + 1], cz = p[j + 2];
    p[j] += k * ((px + p[j + 3]) * .5 - cx); p[j + 1] += k * ((py + p[j + 4]) * .5 - cy); p[j + 2] += k * ((pz + p[j + 5]) * .5 - cz);
    px = cx; py = cy; pz = cz;
  }
}
const K = (k) => 1 - Math.pow(1 - k, FF);
const mix3 = (a, b, k, out) => { out[0] = a[0] + (b[0] - a[0]) * k; out[1] = a[1] + (b[1] - a[1]) * k; out[2] = a[2] + (b[2] - a[2]) * k; return out; };

const GOLD = [1, .52, .07], HOT = [1, .82, .4], RED = [.95, .07, .05], CREAM = [1, .87, .66], SPARK = [.45, .95, 1];

// ---- the bell surface: phi around, v = 0 apex .. 1 lappet rim. Unit radius; c = contraction. (GLSL + JS twins)
const BELL_GLSL = `
uniform float uC, uT, uRip, uRipA, uFlut;
vec3 bellPt(float phi, float v){
  float th = v * 1.7; float r = sin(th), z = cos(th) * .62;
  r *= 1. - uC * .3 * smoothstep(.25, 1., v);
  z = z * (1. + .35 * uC) - uC * .12 * smoothstep(.4, 1., v);
  float e = smoothstep(.84, 1., v), lp = abs(sin(16. * phi));
  z += e * (.07 * (1. - sqrt(lp)) + .03 * uFlut * sin(phi * 8. + uT * 3.));
  float dv = v - uRip; r *= 1. + uRipA * .06 * exp(-dv * dv / .0049);
  r -= .08 * e * e;
  return vec3(r * cos(phi), r * sin(phi), z);
}`;
function bellPt(phi, v, c, t, flut, rip, ripA, out, o) {
  const th = v * 1.7; let r = Math.sin(th), z = Math.cos(th) * .62;
  r *= 1 - c * .3 * sstep(.25, 1, v);
  z = z * (1 + .35 * c) - c * .12 * sstep(.4, 1, v);
  const e = sstep(.84, 1, v), lp = Math.abs(Math.sin(16 * phi));
  z += e * (.07 * (1 - Math.sqrt(lp)) + .03 * flut * Math.sin(phi * 8 + t * 3));
  const dv = v - rip; r *= 1 + ripA * .06 * Math.exp(-dv * dv / .0049);
  r -= .08 * e * e;
  out[o] = r * Math.cos(phi); out[o + 1] = r * Math.sin(phi); out[o + 2] = z;
}

const BELL_VS = BELL_GLSL + `
varying float vPhi, vV; varying vec3 vN, vW;
void main(){
  float phi = position.x, v = position.y;
  vec3 p = bellPt(phi, v);
  vec3 tp = bellPt(phi + .01, v) - bellPt(phi - .01, v);
  vec3 tv = bellPt(phi, min(v + .01, 1.)) - bellPt(phi, max(v - .01, 0.));
  vec3 n = normalize(cross(tv, tp));
  vPhi = phi; vV = v;
  vec4 wp = modelMatrix * vec4(p, 1.);
  vW = wp.xyz; vN = normalize(mat3(modelMatrix) * n);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const BELL_FS = `
uniform vec3 uGold, uHot; uniform float uMaster, uGlow, uKick, uFlash, uGain, uT, uRip, uRipA;
varying float vPhi, vV; varying vec3 vN, vW;
void main(){
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  float nd = dot(N, V), a = abs(nd);
  float fres = pow(1. - a, 3.);
  float st = .5 + .5 * cos(16. * vPhi);
  float stripe = smoothstep(.45, .95, st);
  float fine = .5 + .5 * cos(64. * vPhi + 9. * vV);
  float mott = (.5 + .5 * sin(vPhi * 23. + vV * 31. + uT * .3)) * (.5 + .5 * sin(vPhi * 13. - vV * 19. - uT * .21));
  float rim = smoothstep(.88, 1., vV);
  float dr = vV - uRip, ring = exp(-dr * dr / .004) * uRipA;
  float body = (.04 + .08 * mott + .03 * fine) * mix(1., .15, stripe) * (1. - .4 * rim);
  vec3 col = uGold * body + uGold * fres * .45 * (1. - .7 * stripe) + mix(uGold, uHot, .6) * rim * (.1 + .55 * uKick) + uHot * ring * .45;
  if (nd < 0.) {                                   // seen from inside: radial canals + the four frilled gonads
    float s1 = 1. - st;
    float canal = exp(-s1 * s1 / .0008) + .5 * exp(-st * st / .0008);
    float g = vV - .3 - .05 * sin(8. * vPhi + uT);
    float gon = exp(-g * g / .0012) * (.4 + .6 * abs(cos(2. * vPhi)));
    col += uHot * canal * .14 * (1. - .5 * vV) * (.5 + uKick) + mix(uGold, uHot, .5) * gon * .3 + uGold * .04 * (1. - vV);
  }
  col += uHot * uFlash * (.25 + fres);
  gl_FragColor = vec4(col * uGain * uMaster * uGlow, 1.);
}`;
const LACE_VS = BELL_GLSL + `
varying float vV;
void main(){ vec3 p = bellPt(position.x, position.y); vV = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`;
const LACE_FS = `
uniform vec3 uGold, uHot; uniform float uMaster, uGlow, uKick, uFlash, uGain, uRip, uRipA;
varying float vV;
void main(){
  float rim = smoothstep(.75, 1., vV), dr = vV - uRip;
  float g = .07 + .22 * rim * (.3 + uKick) + .35 * exp(-dr * dr / .003) * uRipA + .3 * uFlash;
  gl_FragColor = vec4(mix(uGold, uHot, rim) * g * uGain * uMaster * uGlow, 1.);
}`;

// ---- oral arms: ruffled ribbons twisting round a simulated spine (texture: x = point along the spine, y = arm)
const ARM_VS = `
uniform sampler2D uSp; uniform float uNS, uT, uSnS, uSnA, uW, uFreq, uTurns; uniform vec3 uRad[4];
varying float vS, vWd, vArm; varying vec3 vN, vWp;
vec3 sp(int a, float i){ return texelFetch(uSp, ivec2(int(i), a), 0).xyz; }
void main(){
  float s = position.x, w = position.y; int a = int(position.z + .5);
  float f = s * (uNS - 1.), i0 = min(floor(f), uNS - 2.), fr = f - i0;
  vec3 P = mix(sp(a, i0), sp(a, i0 + 1.), fr);
  vec3 T = normalize(sp(a, min(i0 + 2., uNS - 1.)) - sp(a, max(i0 - 1., 0.)) + vec3(0., 0., -1e-5));
  vec3 rad = uRad[a]; vec3 N0 = normalize(rad - T * dot(rad, T) + vec3(1e-5, 0., 0.)); vec3 B0 = cross(T, N0);
  float tw = s * uTurns * 6.2832 + position.z * 1.5708 + uT * .3;
  vec3 dir = cos(tw) * N0 + sin(tw) * B0, nr = cross(T, dir);
  float ds = s - uSnS, sn = uSnA * exp(-ds * ds / .004);
  float W = uW * (1. - .72 * s) * (1. + .9 * sn) * smoothstep(0., .07, s + .012);
  float aw = abs(w);
  float ruff = sin(s * uFreq * (1. + .35 * aw) + w * 2.5 - uT * 2.2 + position.z * 2.);
  float amp = .7 + .3 * sin(s * uFreq * .23 + uT);
  float off = W * (.55 * aw * aw * ruff * amp + .4 * w * w + .25 * sn * aw);
  vec3 pos = P + dir * (w * W) + nr * off;
  vN = normalize(nr - dir * (1.1 * w * ruff * amp + .8 * w));
  vS = s; vWd = w; vArm = position.z;
  vec4 wp = modelMatrix * vec4(pos, 1.); vWp = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const ARM_FS = `
uniform vec3 uCream, uSpark; uniform float uMaster, uGlow, uGain, uT, uSnS, uSnA, uHat;
varying float vS, vWd, vArm; varying vec3 vN, vWp;
void main(){
  vec3 V = normalize(cameraPosition - vWp), N = normalize(vN);
  float fres = pow(1. - abs(dot(N, V)), 2.);
  float aw = abs(vWd);
  float lace = pow(abs(sin(vS * 140. + vWd * 3.) * sin(vWd * 11. - vS * 60.)), .6);
  float edge = smoothstep(.55, 1., aw);
  float gq = fract(vS * 2.5 - uT * .35 + vArm * .27) - .5, glint = exp(-gq * gq / .0015);
  float ds = vS - uSnS, sn = uSnA * exp(-ds * ds / .006);
  float b = (.02 + .04 * lace + .13 * edge * (.6 + .4 * lace) + .06 * fres) * (1. - .45 * vS) * smoothstep(0., .12, vS + .02);
  vec3 col = uCream * b + uSpark * glint * (.25 + .6 * uHat) * edge + uCream * sn * .5 * (.4 + edge);
  gl_FragColor = vec4(col * uGain * uMaster * uGlow, 1.);
}`;

// ---- marine snow / plankton streaming past (the swim made visible)
const SNOW_VS = `
attribute float aR; uniform vec3 uOff, uCtr; uniform float uT, uHat, uSize, uFlash;
varying float vA, vR;
void main(){
  vec3 p = mod(position + uOff + 30., 60.) - 30.;
  float d = length(p);
  float tw = .6 + .4 * sin(uT * (1. + aR * 3.) + aR * 40.);
  float sp = step(.95, fract(aR * 13.7 + floor(uT * 5.) * .37)) * uHat;
  vA = smoothstep(29., 20., d) * (.3 + .7 * fract(aR * 7.31)) * tw * (1. + 3. * sp + 2. * uFlash);
  vR = fract(aR * 3.7);
  vec4 mv = modelViewMatrix * vec4(p + uCtr, 1.);
  gl_PointSize = clamp(uSize * (.5 + aR) * 300. / max(-mv.z, .5), 1., 14.);
  gl_Position = projectionMatrix * mv;
}`;
const SNOW_FS = `
uniform vec3 uC1, uC2; uniform float uMaster, uGlow;
varying float vA, vR;
void main(){
  float d = length(gl_PointCoord - .5), a = smoothstep(.5, .0, d);
  gl_FragColor = vec4(mix(uC1, uC2, vR) * a * a * vA * .3 * uMaster * uGlow, 1.);
}`;

const addMat = (uniforms, vs, fs, side = THREE.FrontSide) => new THREE.ShaderMaterial({ uniforms, vertexShader: vs, fragmentShader: fs, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side, toneMapped: false });

function makeBellGeo(NP, NV) {
  const pos = new Float32Array((NP + 1) * NV * 3), idx = [];
  for (let i = 0; i < NV; i++) for (let j = 0; j <= NP; j++) { const o = (i * (NP + 1) + j) * 3; pos[o] = j / NP * TAU; pos[o + 1] = .004 + .996 * i / (NV - 1); }
  for (let i = 0; i < NV - 1; i++) for (let j = 0; j < NP; j++) { const a = i * (NP + 1) + j, b = a + 1, c = a + NP + 2, d = a + NP + 1; idx.push(a, b, c, a, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
function makeLaceGeo(NM, NSEG, NR, NRS) {
  const p = [];
  for (let m = 0; m < NM; m++) { const ph = (m + .5) / NM * TAU; for (let i = 0; i < NSEG; i++) p.push(ph, .02 + .98 * i / NSEG, 0, ph, .02 + .98 * (i + 1) / NSEG, 0); }
  for (let r = 1; r <= NR; r++) { const v = r / NR; for (let i = 0; i < NRS; i++) p.push(i / NRS * TAU, v, 0, (i + 1) / NRS * TAU, v, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); return g;
}
function makeArmGeo(NS, NW) {
  const pos = new Float32Array(4 * NS * NW * 3), idx = [];
  for (let a = 0; a < 4; a++) for (let i = 0; i < NS; i++) for (let j = 0; j < NW; j++) { const o = ((a * NS + i) * NW + j) * 3; pos[o] = i / (NS - 1); pos[o + 1] = j / (NW - 1) * 2 - 1; pos[o + 2] = a; }
  for (let a = 0; a < 4; a++) for (let i = 0; i < NS - 1; i++) for (let j = 0; j < NW - 1; j++) { const q = (a * NS + i) * NW + j; idx.push(q, q + 1, q + NW + 1, q, q + NW + 1, q + NW); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}

// ------------------------------------------------------------------------------------------ one jellyfish
class Jelly {
  constructor(W, big, idx, tLines, tOff, bWire, bOff) {
    this.big = big; this.idx = idx;
    this.nT = big ? 48 : 24; this.nP = big ? 72 : 36; this.nS = big ? 48 : 24;
    this.nRim = big ? 192 : 96; this.nCan = big ? 16 : 8; this.nCP = big ? 24 : 12;
    this.nB = 2 * this.nRim + this.nCan * this.nCP;
    this.tP = tLines.P; this.tC = tLines.C; this.tOff = tOff; this.bP = bWire.P; this.bC = bWire.C; this.bOff = bOff;
    const n = this.nT * this.nP;
    this.tp = new Float32Array(n * 3); this.tv = new Float32Array(n * 3); this.t0 = new Float32Array(Math.max(this.nP, this.nS) * 3);
    this.roots = new Float32Array(this.nT * 3); this.rdir = new Float32Array(this.nT * 3);
    this.tlen = Float32Array.from({ length: this.nT }, (_, k) => .62 + .5 * hash(k, idx + 3));
    this.ap = new Float32Array(4 * this.nS * 3); this.av = new Float32Array(4 * this.nS * 3); this.aroot = new Float32Array(12);
    this.alen = [1, .82, .94, .76];
    this.loc = new Float32Array(3); this.M = new Float32Array(9);
    // GPU: bell shell + lace in a transformed sub-group
    this.g = new THREE.Group(); this.g.matrixAutoUpdate = false; W.group.add(this.g);
    const C = () => ({ value: new THREE.Color() });
    this.u = { uC: { value: 0 }, uT: { value: 0 }, uRip: { value: 0 }, uRipA: { value: 0 }, uFlut: { value: 0 }, uGold: C(), uHot: C(),
      uKick: { value: 0 }, uFlash: { value: 0 }, uGain: { value: 1 }, uMaster: W.uM, uGlow: W.uG };
    this.shell = new THREE.Mesh(W.bellGeo, addMat(this.u, BELL_VS, BELL_FS, THREE.DoubleSide));
    this.lace = new THREE.LineSegments(W.laceGeo, addMat(this.u, LACE_VS, LACE_FS));
    for (const o of [this.shell, this.lace]) { o.frustumCulled = false; this.g.add(o); }
    // oral arms
    this.tex = new THREE.DataTexture(new Float32Array(this.nS * 4 * 4), this.nS, 4, THREE.RGBAFormat, THREE.FloatType);
    this.tex.needsUpdate = true;
    this.au = { uSp: { value: this.tex }, uNS: { value: this.nS }, uRad: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(1, 0, 0)) },
      uT: { value: 0 }, uSnS: { value: -1 }, uSnA: { value: 0 }, uW: { value: 1 }, uFreq: { value: big ? 70 : 34 }, uTurns: { value: big ? 2.6 : 1.6 },
      uCream: C(), uSpark: C(), uHat: { value: 0 }, uGain: { value: 1 }, uMaster: W.uM, uGlow: W.uG };
    this.arms = new THREE.Mesh(big ? W.armGeoA : W.armGeoB, addMat(this.au, ARM_VS, ARM_FS, THREE.DoubleSide));
    this.arms.frustumCulled = false; W.group.add(this.arms);
    this.c = 0; this.speed = 0; this.spAvg = 0; this.bob = 0; this.active = false; this.fresh = true; this.lastPh = 0;
    this.pos = [0, 0, 0]; this.ax = [0, 0, 1]; this.gold = [0, 0, 0]; this.hot = [0, 0, 0]; this.red = [0, 0, 0]; this.cream = [0, 0, 0]; this.spark = [0, 0, 0];
    this.show(false);
  }
  show(on) {
    this.active = on; this.g.visible = on; this.arms.visible = on;
    if (!on) { this.tC.fill(0, this.tOff * 4, (this.tOff + this.nT * this.nP) * 4); this.bC.fill(0, this.bOff * 4, (this.bOff + this.nB) * 4); this.fresh = true; }
  }
  // local (unit bell) -> world
  xf(lx, ly, lz, out, o) {
    const M = this.M, R = this.R;
    out[o] = this.pos[0] + R * (M[0] * lx + M[1] * ly + M[2] * lz);
    out[o + 1] = this.pos[1] + R * (M[3] * lx + M[4] * ly + M[5] * lz);
    out[o + 2] = this.pos[2] + R * (M[6] * lx + M[7] * ly + M[8] * lz);
  }
  // one frame. P = layout {scale, ctr, ax, off, rate, hue, tint}; S = shared music state from the world
  step(P, S, F, D, now, dt) {
    const sc = P.scale, ax = P.ax;
    this.R = 4 * sc; this.Lt = 17 * sc; this.La = 11 * sc;
    // ---- the pulse: beat-locked, fast contraction, slow relaxation
    const ph = mod(D.B * S.rate * P.rate + P.off, 1);
    const shape = ph < .16 ? smooth(ph / .16) : 1 - smooth((ph - .16) / .7);
    const amp = S.amp;
    const tgt = shape * amp + .25 * F.kick_env * S.kickGate + 1.35 * S.shock;
    const cPrev = this.c; this.c += (tgt - this.c) * K(.45);
    const dc = this.c - cPrev;
    this.speed += Math.max(dc, 0) * 7 * sc + S.shockImp * 6 * sc; this.speed *= Math.exp(-dt * 1.8);
    this.spAvg += (this.speed - this.spAvg) * K(.01);
    this.bob += (this.speed - this.spAvg) * dt; this.bob *= Math.exp(-dt * .8);
    // ---- frame: axis + slow spin round it
    this.ax[0] += (ax[0] - this.ax[0]) * K(.05); this.ax[1] += (ax[1] - this.ax[1]) * K(.05); this.ax[2] += (ax[2] - this.ax[2]) * K(.05);
    let l = Math.hypot(this.ax[0], this.ax[1], this.ax[2]); const a0 = this.ax[0] / l, a1 = this.ax[1] / l, a2 = this.ax[2] / l;
    let e0 = 1 - a0 * a0, e1 = -a0 * a1, e2 = -a0 * a2; l = Math.hypot(e0, e1, e2); e0 /= l; e1 /= l; e2 /= l;
    let f0 = a1 * e2 - a2 * e1, f1 = a2 * e0 - a0 * e2, f2 = a0 * e1 - a1 * e0;
    const sp = now * .04 * (this.idx % 2 ? -1 : 1) + this.idx * 1.3 + S.spinKick, cs = Math.cos(sp), sn = Math.sin(sp);
    const x0 = cs * e0 + sn * f0, x1 = cs * e1 + sn * f1, x2 = cs * e2 + sn * f2;
    f0 = -sn * e0 + cs * f0; f1 = -sn * e1 + cs * f1; f2 = -sn * e2 + cs * f2;
    const M = this.M; M[0] = x0; M[1] = f0; M[2] = a0; M[3] = x1; M[4] = f1; M[5] = a1; M[6] = x2; M[7] = f2; M[8] = a2;
    const b = this.bob;
    this.pos[0] = P.ctr[0] + a0 * b; this.pos[1] = P.ctr[1] + a1 * b; this.pos[2] = P.ctr[2] + a2 * b;
    const R = this.R;
    this.g.matrix.set(x0 * R, f0 * R, a0 * R, this.pos[0], x1 * R, f1 * R, a1 * R, this.pos[1], x2 * R, f2 * R, a2 * R, this.pos[2], 0, 0, 0, 1);
    this.g.matrixWorldNeedsUpdate = true;
    // ---- colours: the sea-nettle identity, tinted by the palette
    const L = S.L, pA = D.pal.at(P.hue, now, L), pB = D.pal.at(P.hue + .33, now, L), pC = D.pal.at(P.hue + .66, now, L), tn = P.tint;
    mix3(GOLD, pA, tn, this.gold); mix3(HOT, pA, tn * .6, this.hot); mix3(RED, pB, tn + .12, this.red); mix3(CREAM, pC, tn * .7, this.cream); mix3(SPARK, pC, .3, this.spark);
    const flut = .4 + 1.2 * S.eS + S.shock, rip = ph * 1.35, ripA = amp * (1 - ph) * (1 - ph);
    const u = this.u, c = this.c, t = now;
    u.uC.value = c; u.uT.value = t; u.uRip.value = rip; u.uRipA.value = ripA; u.uFlut.value = flut;
    u.uGold.value.setRGB(this.gold[0], this.gold[1], this.gold[2]); u.uHot.value.setRGB(this.hot[0], this.hot[1], this.hot[2]);
    u.uKick.value = Math.max(shape * amp, F.kick_env * .7); u.uFlash.value = S.shock * .8; u.uGain.value = P.gain;
    // ---- bell neon lines: lappet rim, margin ring, radial canals
    const BP = this.bP, BC = this.bC, nR = this.nRim, glowK = P.gain;
    let o = this.bOff;
    const rimG = (.3 + 1.1 * u.uKick.value + .6 * S.eS * F.hat_env + 1.5 * S.shock) * glowK;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < nR; i++, o++) {
      const phi = i / nR * TAU, v = pass ? .9 : 1;
      bellPt(phi, v, c, t, flut, rip, ripA, this.loc, 0); this.xf(this.loc[0], this.loc[1], this.loc[2], BP, o * 3);
      const col = pass ? this.gold : this.hot, g = pass ? .16 * glowK + .3 * ripA * Math.exp(-((.9 - rip) ** 2) / .01) : rimG;
      BC[o * 4] = col[0]; BC[o * 4 + 1] = col[1]; BC[o * 4 + 2] = col[2]; BC[o * 4 + 3] = g;
    }
    for (let m = 0; m < this.nCan; m++) {
      const phi = m / this.nCan * TAU, bin = S.sm[Math.floor(m / this.nCan * 24) + 8] / S.mx;
      for (let i = 0; i < this.nCP; i++, o++) {
        const v = .04 + .86 * i / (this.nCP - 1);
        bellPt(phi, v, c, t, flut, rip, ripA, this.loc, 0); this.xf(this.loc[0], this.loc[1], this.loc[2], BP, o * 3);
        const g = (.1 + .35 * bin * S.eS + .9 * ripA * Math.exp(-((v - rip) ** 2) / .006) + .8 * S.shock) * glowK;
        BC[o * 4] = this.gold[0]; BC[o * 4 + 1] = this.gold[1]; BC[o * 4 + 2] = this.gold[2]; BC[o * 4 + 3] = g;
      }
    }
    // ---- water flow past the body (the jelly swims along +ax), turbulence, drop impulse
    const flow = (1.4 + .9 * S.eS) * sc * (1 - .45 * S.bd) + this.speed;
    const fx = -a0 * flow, fy = -a1 * flow, fz = -a2 * flow;
    // tentacle roots on the rim
    const nT = this.nT, nP = this.nP, tp = this.tp, tv = this.tv, t0 = this.t0;
    for (let k = 0; k < nT; k++) {
      const phi = (k + .5) / nT * TAU;
      bellPt(phi, .985, c, t, flut, rip, ripA, this.loc, 0); this.xf(this.loc[0], this.loc[1], this.loc[2], this.roots, k * 3);
      const ux = Math.cos(phi), uy = Math.sin(phi);
      this.rdir[k * 3] = M[0] * ux + M[1] * uy; this.rdir[k * 3 + 1] = M[3] * ux + M[4] * uy; this.rdir[k * 3 + 2] = M[6] * ux + M[7] * uy;
    }
    if (this.fresh) this.reset();
    const imp = S.shockImp * 16 * sc;
    for (let k = 0; k < nT; k++) {
      const o0 = k * nP * 3, seg = this.Lt * this.tlen[k] / (nP - 1);
      tp[o0] = this.roots[k * 3]; tp[o0 + 1] = this.roots[k * 3 + 1]; tp[o0 + 2] = this.roots[k * 3 + 2];
      const rx = this.rdir[k * 3], ry = this.rdir[k * 3 + 1], rz = this.rdir[k * 3 + 2];
      for (let i = 1; i < nP; i++) {
        const j = o0 + i * 3, q = i / (nP - 1), kd = 1 - Math.exp(-dt * (1 + 2.2 * q));
        t0[i * 3] = tp[j]; t0[i * 3 + 1] = tp[j + 1]; t0[i * 3 + 2] = tp[j + 2];
        const tx = fx + .35 * sc * Math.sin(tp[j + 2] * .3 + t * .8 + k), ty = fy + .35 * sc * Math.cos(tp[j] * .3 + t * .6 + k * 1.3), tz = fz + .2 * sc * Math.sin(tp[j + 1] * .3 + t * .7);
        if (imp) { const kk = imp * (.4 + q); tv[j] += rx * kk; tv[j + 1] += ry * kk; tv[j + 2] += rz * kk; }
        tv[j] += (tx - tv[j]) * kd; tv[j + 1] += (ty - tv[j + 1]) * kd; tv[j + 2] += (tz - tv[j + 2]) * kd;
        tp[j] += tv[j] * dt; tp[j + 1] += tv[j + 1] * dt; tp[j + 2] += tv[j + 2] * dt;
      }
      smoothChain(tp, o0, nP, .3);                                         // bending stiffness: no kinks
      for (let i = 1; i < nP; i++) {                                      // follow-the-leader length constraint
        const j = o0 + i * 3, dx = tp[j] - tp[j - 3], dy = tp[j + 1] - tp[j - 2], dz = tp[j + 2] - tp[j - 1];
        const s = seg / (Math.hypot(dx, dy, dz) || 1e-6);
        tp[j] = tp[j - 3] + dx * s; tp[j + 1] = tp[j - 2] + dy * s; tp[j + 2] = tp[j - 1] + dz * s;
        const id = 1 / Math.max(dt, 1e-3);
        tv[j] = (tp[j] - t0[i * 3]) * id * .985; tv[j + 1] = (tp[j + 1] - t0[i * 3 + 1]) * id * .985; tv[j + 2] = (tp[j + 2] - t0[i * 3 + 2]) * id * .985;
      }
    }
    // ---- tentacle render: travelling waves + spectrum glow + bioluminescent sparks + the kick running down
    const TP = this.tP, TC = this.tC, wA = (.1 + .3 * S.eS + .25 * S.shock) * sc * (1 - .5 * S.bd), wS = S.wPh, red = this.red, spk = this.spark;
    for (let k = 0; k < nT; k++) {
      const rx = this.rdir[k * 3], ry = this.rdir[k * 3 + 1], rz = this.rdir[k * 3 + 2];
      const qx = a1 * rz - a2 * ry, qy = a2 * rx - a0 * rz, qz = a0 * ry - a1 * rx;     // tangential
      const bin = Math.min(SPEC_N - 1, Math.floor(k * SPEC_N / nT)), spv = S.sm[bin] / S.mx;
      const s1 = mod(t * (.12 + .1 * hash(k, 7)) + hash(k, 9), 1.4), s2 = mod(t * (.2 + .1 * hash(k, 5)) + hash(k, 11), 1.4);
      const hp = hash(k, 13) * TAU;
      for (let i = 0; i < nP; i++) {
        const j = k * nP * 3 + i * 3, q = i / (nP - 1), o2 = this.tOff + k * nP + i;
        const ws = TAU * (q * 2.3 - wS) + hp, A = wA * Math.pow(q, 1.2), w1 = A * Math.sin(ws), w2 = A * .7 * Math.sin(ws * .7 + k);
        TP[o2 * 3] = tp[j] + rx * w1 + qx * w2; TP[o2 * 3 + 1] = tp[j + 1] + ry * w1 + qy * w2; TP[o2 * 3 + 2] = tp[j + 2] + rz * w1 + qz * w2;
        const d1 = (q - s1) / .02, d2 = (q - s2) / .02, dk = (q - ph * 1.2) / .05;
        const spark = (Math.exp(-d1 * d1) + Math.exp(-d2 * d2)) * (.5 + 1.8 * F.hat_env * S.eS);
        const g = ((.12 + 1.2 * spv * (.35 + .65 * S.eS)) * (1 - .55 * q) + amp * .9 * Math.exp(-dk * dk) * (1 - q) + 1.4 * S.shock * (1 - q)) * sstep(1, .9, q) * P.gain;
        const sw = Math.min(spark, 1) * .85;
        TC[o2 * 4] = red[0] + (spk[0] - red[0]) * sw; TC[o2 * 4 + 1] = red[1] + (spk[1] - red[1]) * sw; TC[o2 * 4 + 2] = red[2] + (spk[2] - red[2]) * sw;
        TC[o2 * 4 + 3] = g + spark * P.gain;
      }
    }
    // ---- oral arms: spine chains from the manubrium, stiffer, with a slow swirl round the axis
    const nS = this.nS, ap = this.ap, av = this.av, data = this.tex.image.data;
    for (let a = 0; a < 4; a++) {
      const phi = a * TAU / 4 + Math.PI / 4, ux = Math.cos(phi), uy = Math.sin(phi);
      this.xf(.1 * ux, .1 * uy, .36 - .08 * c, ap, a * nS * 3);
      const rx = M[0] * ux + M[1] * uy, ry = M[3] * ux + M[4] * uy, rz = M[6] * ux + M[7] * uy;
      this.au.uRad.value[a].set(rx, ry, rz);
      const sx = a1 * rz - a2 * ry, sy = a2 * rx - a0 * rz, sz = a0 * ry - a1 * rx, sw = .5 * sc * (1 - .4 * S.bd);
      const seg = this.La * this.alen[a] / (nS - 1), o0 = a * nS * 3;
      for (let i = 1; i < nS; i++) {
        const j = o0 + i * 3, q = i / (nS - 1), kd = 1 - Math.exp(-dt * (1.4 + 1.5 * q));
        t0[i * 3] = ap[j]; t0[i * 3 + 1] = ap[j + 1]; t0[i * 3 + 2] = ap[j + 2];
        const sv = Math.sin(t * .5 + q * 3 + a), tx = fx * .8 + sx * sw * sv + rx * .25 * sc, ty = fy * .8 + sy * sw * sv + ry * .25 * sc, tz = fz * .8 + sz * sw * sv + rz * .25 * sc;
        if (S.shockImp) { const kk = S.shockImp * 7 * sc * q; av[j] += rx * kk; av[j + 1] += ry * kk; av[j + 2] += rz * kk; }
        av[j] += (tx - av[j]) * kd; av[j + 1] += (ty - av[j + 1]) * kd; av[j + 2] += (tz - av[j + 2]) * kd;
        ap[j] += av[j] * dt; ap[j + 1] += av[j + 1] * dt; ap[j + 2] += av[j + 2] * dt;
      }
      smoothChain(ap, o0, nS, .4);
      for (let i = 1; i < nS; i++) {
        const j = o0 + i * 3, dx = ap[j] - ap[j - 3], dy = ap[j + 1] - ap[j - 2], dz = ap[j + 2] - ap[j - 1];
        const s = seg / (Math.hypot(dx, dy, dz) || 1e-6), id = 1 / Math.max(dt, 1e-3);
        ap[j] = ap[j - 3] + dx * s; ap[j + 1] = ap[j - 2] + dy * s; ap[j + 2] = ap[j - 1] + dz * s;
        av[j] = (ap[j] - t0[i * 3]) * id * .98; av[j + 1] = (ap[j + 1] - t0[i * 3 + 1]) * id * .98; av[j + 2] = (ap[j + 2] - t0[i * 3 + 2]) * id * .98;
      }
      for (let i = 0; i < nS; i++) { const j = o0 + i * 3, d = (a * nS + i) * 4; data[d] = ap[j]; data[d + 1] = ap[j + 1]; data[d + 2] = ap[j + 2]; data[d + 3] = 1; }
    }
    this.tex.needsUpdate = true;
    const au = this.au;
    au.uT.value = t; au.uSnS.value = S.snS; au.uSnA.value = S.snA; au.uW.value = 1.05 * sc * (1 + .15 * c); au.uHat.value = F.hat_env * S.eS + S.shock;
    au.uCream.value.setRGB(this.cream[0], this.cream[1], this.cream[2]); au.uSpark.value.setRGB(spk[0], spk[1], spk[2]); au.uGain.value = P.gain;
  }
  reset() {
    this.fresh = false; const nT = this.nT, nP = this.nP, ax = this.ax, l = Math.hypot(...ax), seg = 17 * (this.R / 4) / (nP - 1);
    for (let k = 0; k < nT; k++) for (let i = 0; i < nP; i++) {
      const j = (k * nP + i) * 3, s = seg * this.tlen[k] * i;
      this.tp[j] = this.roots[k * 3] - ax[0] / l * s + this.rdir[k * 3] * s * .1; this.tp[j + 1] = this.roots[k * 3 + 1] - ax[1] / l * s + this.rdir[k * 3 + 1] * s * .1; this.tp[j + 2] = this.roots[k * 3 + 2] - ax[2] / l * s + this.rdir[k * 3 + 2] * s * .1;
      this.tv[j] = this.tv[j + 1] = this.tv[j + 2] = 0;
    }
    const nS = this.nS, sa = 11 * (this.R / 4) / (nS - 1);
    for (let a = 0; a < 4; a++) {
      this.xf(.1 * Math.cos(a * TAU / 4 + Math.PI / 4), .1 * Math.sin(a * TAU / 4 + Math.PI / 4), .36, this.loc, 0);
      for (let i = 0; i < nS; i++) { const j = (a * nS + i) * 3; for (let d = 0; d < 3; d++) { this.ap[j + d] = this.loc[d] - ax[d] / l * sa * i * this.alen[a]; this.av[j + d] = 0; } }
    }
  }
}

// ------------------------------------------------------------------------------------------ the world
export class SeaNettle extends World {
  static title = 'SEA NETTLE'; static flavors = { psy: 1.4, techno: .7, peak: 1.1 }; static calm = .7;
  constructor(s) {
    super(s); this.variant = JV - 1;                    // the director's cut() calls vary() once -> ?jv=N shows variant N
    this.uM = { value: 1 }; this.uG = { value: GLOW };
    this.bellGeo = makeBellGeo(160, 72); this.laceGeo = makeLaceGeo(64, 48, 12, 160);
    this.armGeoA = makeArmGeo(220, 26); this.armGeoB = makeArmGeo(90, 10);
    // CPU neon lines: tentacles (mother / small) + bell rims and canals (mother / small)
    const NB = 5;
    this.tA = this.lines(48, 72, false, .035); this.tB = this.lines(NB * 24, 36, false, .022);
    const bellFaces = (nRim, nCan, nCP, count) => {
      const f = [], per = 2 * nRim + nCan * nCP;
      for (let j = 0; j < count; j++) {
        const b = j * per;
        for (let r = 0; r < 2; r++) for (let i = 0; i < nRim; i++) f.push([b + r * nRim + i, b + r * nRim + (i + 1) % nRim]);
        for (let m = 0; m < nCan; m++) for (let i = 0; i < nCP - 1; i++) { const q = b + 2 * nRim + m * nCP + i; f.push([q, q + 1]); }
      }
      return [f, per * count];
    };
    const [fA, nA] = bellFaces(192, 16, 24, 1), [fB, nBp] = bellFaces(96, 8, 12, NB);
    this.bA = this.wire(nA, fA, .045); this.bB = this.wire(nBp, fB, .026);
    this.bA.pz = this.bB.pz = { on: false };                // bell lines stay glued to the GPU shell (no pressure displacement)
    const buf = (n) => ({ P: new Float32Array(n * 3), C: new Float32Array(n * 4) });
    this.tAb = buf(48 * 72); this.tBb = buf(NB * 24 * 36); this.bAb = buf(nA); this.bBb = buf(nBp);
    this.J = [new Jelly(this, true, 0, this.tAb, 0, this.bAb, 0)];
    for (let j = 0; j < NB; j++) this.J.push(new Jelly(this, false, j + 1, this.tBb, j * 24 * 36, this.bBb, j * (2 * 96 + 8 * 12)));
    // marine snow
    const NSN = 24000, sp = new Float32Array(NSN * 3), sr = new Float32Array(NSN);
    for (let i = 0; i < NSN; i++) { sp[i * 3] = (Math.random() - .5) * 60; sp[i * 3 + 1] = (Math.random() - .5) * 60; sp[i * 3 + 2] = (Math.random() - .5) * 60; sr[i] = Math.random(); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aR', new THREE.BufferAttribute(sr, 1));
    this.su = { uOff: { value: new THREE.Vector3() }, uCtr: { value: new THREE.Vector3() }, uT: { value: 0 }, uHat: { value: 0 }, uSize: { value: .09 }, uFlash: { value: 0 },
      uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uMaster: this.uM, uGlow: this.uG };
    this.snow = new THREE.Points(sg, addMat(this.su, SNOW_VS, SNOW_FS)); this.snow.frustumCulled = false; this.group.add(this.snow);
    // music state
    this.sm = new Float32Array(SPEC_N); this.S = { sm: this.sm, mx: .1, eS: 0, bd: 0, rate: 1, amp: .5, shock: 0, shockImp: 0, kickGate: 1, spinKick: 0, snS: -1, snA: 0, wPh: 0, L: null };
    this.kS = 0; this.snT = 9; this.snOn = false; this.drift = [0, 0, 0]; this._v = -1;
    this.lay = this.J.map(() => ({ scale: 1, ctr: [0, 0, 0], ax: [0, 0, 1], off: 0, rate: 1, hue: 0, tint: .2, gain: 1, on: false }));
  }
  layout(now) {
    const v = mod(this.variant, 4), Lr = this.lay, t = now, sd = this.seed;
    for (const P of Lr) { P.on = false; P.gain = 1; }
    const tilt = (P, amt, k) => { P.ax[0] = amt * Math.sin(t * .05 + sd + k); P.ax[1] = amt * Math.cos(t * .037 + sd * 1.7 + k * 2); P.ax[2] = 1; };
    if (v === 0) {                                     // MOTHER + babies
      const P = Lr[0]; P.on = true; P.scale = 1; P.ctr = [1.2 * Math.sin(t * .07), 1.2 * Math.cos(t * .05), 1 + .8 * Math.sin(t * .09)]; tilt(P, .4, 0); P.off = 0; P.rate = 1; P.hue = 0; P.tint = .22;
      for (let j = 1; j < 6; j++) {
        const B = Lr[j], an = j * TAU / 5 + t * .09, r = 11 + 1.5 * Math.sin(t * .2 + j);
        B.on = true; B.scale = .26; B.ctr = [r * Math.cos(an), r * Math.sin(an), -3 + 6 * Math.sin(t * .11 + j * 1.3)];
        B.ax = [-Math.sin(an) * .7, Math.cos(an) * .7, 1]; B.off = .5 + j * .07; B.rate = 2; B.hue = j / 5; B.tint = .35; B.gain = 1.3;
      }
    } else if (v === 1) {                              // SWARM: a chain reaction of pulses
      for (let j = 0; j < 6; j++) {
        const P = Lr[j], y = 1 - (j + .5) / 3, rr = Math.sqrt(Math.max(0, 1 - y * y)), an = j * 2.39996 + sd;
        P.on = true; P.scale = j ? .5 : .58;
        P.ctr = j ? [8.5 * rr * Math.cos(an) + Math.sin(t * .1 + j), 8.5 * rr * Math.sin(an) + Math.cos(t * .08 + j), 6 * y + 1.2 * Math.sin(t * .13 + j)] : [0, 0, 0];
        tilt(P, .5, j); P.off = -j * .09; P.rate = 1; P.hue = j / 6; P.tint = .5; P.gain = 1.1;
      }
    } else if (v === 2) {                              // GIANT solo, tilted like the photo
      const P = Lr[0]; P.on = true; P.scale = 1.3; P.ctr = [0, 0, 1.5];
      const az = t * .03 + sd; P.ax = [.75 * Math.cos(az), .75 * Math.sin(az), 1]; P.off = 0; P.rate = 1; P.hue = 0; P.tint = .16;
    } else {                                           // RING: the pulse chases round
      for (let j = 0; j < 6; j++) {
        const P = Lr[j], an = j * TAU / 6 + t * .05;
        P.on = true; P.scale = .45; P.ctr = [8.5 * Math.cos(an), 8.5 * Math.sin(an), 1.5 * Math.sin(t * .3 + j * 2)];
        P.ax = [.4 * Math.cos(an), .4 * Math.sin(an), 1]; P.off = -j / 6; P.rate = 1; P.hue = j / 6; P.tint = .55; P.gain = 1.15;
      }
    }
  }
  update(F, D, now) {
    FF = clamp((now - (this._lt ?? now)) * 60, 0, 30); const dt = clamp(FF / 60, .001, .05); this._lt = now;
    const S = this.S, sm = this.sm;
    for (let i = 0; i < SPEC_N; i++) sm[i] += ((F.spectrum[i] || 0) - sm[i]) * K(.25);
    let mx = .08; for (let i = 0; i < SPEC_N; i++) mx = Math.max(mx, sm[i]);
    S.mx += (mx - S.mx) * K(mx > S.mx ? .3 : .02);
    S.eS += ((F.energy + .4 * F.build) - S.eS) * K(.05); S.eS = clamp(S.eS);
    S.bd += ((F.state === 'breakdown' ? 1 : 0) - S.bd) * K(.03);
    this.kS = Math.max(this.kS * Math.pow(.97, FF), F.kick_env);
    S.rate = F.state === 'breakdown' ? .5 : F.build > .85 ? 4 : F.build > .5 ? 2 : 1;
    S.amp = (.42 + .45 * this.kS + .2 * S.eS) * (1 - .45 * S.bd) * (S.rate === 4 ? .7 : 1);
    S.kickGate = 1 - S.bd;
    // drop: huge contraction + flash, the tentacles fly out
    S.shockImp = 0;
    if (D.rig && this._seenDrop !== D.rig.dropB) { this._seenDrop = D.rig.dropB; if (D.B - D.rig.dropB < 1) { S.shock = 1; S.shockImp = 1; } }
    S.shock *= Math.pow(.955, FF); S.spinKick += S.shock * dt * 2;
    // snare: a ripple down the oral arms
    if (F.snare_env > .5 && !this.snOn) { this.snOn = true; this.snT = 0; } else if (F.snare_env < .3) this.snOn = false;
    this.snT += dt; S.snS = this.snT * .85 - .05; S.snA = clamp(1 - this.snT / 1.3) * (.6 + .6 * S.eS);
    S.wPh += dt * (.35 + .9 * S.eS + .8 * S.shock) * (1 - .6 * S.bd);
    S.L = D.pal.list(now);
    if (this._v !== this.variant) { this._v = this.variant; for (const j of this.J) j.show(false); }
    this.layout(now);
    for (let j = 0; j < this.J.length; j++) {
      const J = this.J[j], P = this.lay[j];
      if (P.on !== J.active) J.show(P.on);
      if (P.on) J.step(P, S, F, D, now, dt);
    }
    this.tA.push(this.tAb.P, this.tAb.C); this.tB.push(this.tBb.P, this.tBb.C);
    this.bA.push(this.bAb.P, this.bAb.C); this.bB.push(this.bBb.P, this.bBb.C);
    // snow streams opposite to the mother's swim
    const M = this.J[0], fl = (1.4 + .9 * S.eS) * (1 - .45 * S.bd) + M.speed, su = this.su;
    su.uOff.value.x -= M.ax[0] * fl * dt; su.uOff.value.y -= M.ax[1] * fl * dt; su.uOff.value.z -= M.ax[2] * fl * dt;
    su.uOff.value.x = mod(su.uOff.value.x, 60); su.uOff.value.y = mod(su.uOff.value.y, 60); su.uOff.value.z = mod(su.uOff.value.z, 60);
    su.uT.value = now; su.uHat.value = F.hat_env * (.4 + S.eS); su.uFlash.value = S.shock;
    const c1 = D.pal.at(.15 + now * .01, now, S.L), c2 = D.pal.at(.6 + now * .01, now, S.L);
    su.uC1.value.setRGB(.5 + .5 * c1[0], .5 + .5 * c1[1], .5 + .5 * c1[2]); su.uC2.value.setRGB(c2[0] * .6 + SPARK[0] * .4, c2[1] * .6 + SPARK[1] * .4, c2[2] * .6 + SPARK[2] * .4);
    // camera: the dive goes through the bell
    const v = mod(this.variant, 4);
    const tg = v === 2 ? [M.pos[0] - M.ax[0] * 2, M.pos[1] - M.ax[1] * 2, M.pos[2] - 2] : v === 0 ? [M.pos[0] * .7, M.pos[1] * .7, M.pos[2] - 3] : [0, 0, -1.5];
    su.uCtr.value.set(tg[0], tg[1], tg[2]);
    const dist = [32, 32, 28, 30][v];
    this.stage = { kind: 'orbit', target: tg, dist, el: [v === 3 ? .45 : .18, .35], lens: 26, roll: .4, R: v === 2 ? 6 : 5 };
  }
  setMaster(m) { super.setMaster(m); this.uM.value = m; }
}

export const WORLDS_JELLY = [SeaNettle];
