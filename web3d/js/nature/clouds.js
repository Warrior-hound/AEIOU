// AEIOU 3D - nature worlds: CLOUDSCAPE, in high definition. A vast sky the camera flies through.
// - SKY: a dome shaded per pixel - zenith-to-horizon gradient, the sun (or the moon, with a halo, and stars at night),
//   Mie glow, crepuscular rays fanning out of the sun, a streaming cirrus deck (palette-tinted, lit by the sun).
// - SEA far below: wind waves (3 octaves of a procedural noise volume), fresnel sky reflection, a sun / moon glitter path
//   with sparkles, cloud shadows, haze to the horizon, lightning reflected on the water.
// - CUMULUS: ~6000 sphere imposters (one instanced quad each) piled into ~250 cauliflower clouds. Every pixel finds its
//   point on a lumpy sphere (cellular "cauliflower" noise -> crisp bumpy silhouettes, bump-mapped normals) and writes its
//   true depth, so the blobs merge into solid 3D clouds: sunlit tops, shadowed bases, self-shadowing away from the sun,
//   silver linings at the thin edges when you look toward the sun, aerial perspective (distant clouds melt into the sky),
//   soft fuzzy bases + crisp tops (a second, depth-tested soft-fringe pass). The cloud centres, life (born -> billows out
//   -> dissolves / erodes) and drift are computed in the vertex shader from uniforms (no CPU cost).
// - LIGHT: god-ray beams through the gaps, rain curtains under the storm cell, branched lightning bolts (core + glow).
// - LIFE: a flock of birds (bodies + flapping curved wing membranes) and airliners drawing contrails high up.
// Music:
//   kick      = lightning: the bar's "1" throws a bolt (with branches) out of the cloud, the other kicks flash inside the
//               cloud (the blobs around light up from within, the sky flickers, the sea reflects it); the clouds swell
//               a little; the god rays flare; the birds' wings beat
//   snare     = a bolt or a big in-cloud flash
//   bass      = the clouds billow (swell), the sea swell rises, the rays breathe
//   hats      = ice glints on the cloud rims, sparkles on the sea glitter and the cirrus
//   highs     = the cirrus deck brightens and streams faster
//   spectrum  = the neon edge glow of the clouds by height (low clouds = bass ... tops = highs)
//   energy    = brightness + drift speed / build = the clouds contract + swirl, lightning flickers faster and faster
//   breakdown = slow, calm, dreamy, only rare distant flashes / pressure = the clouds breathe out, sucked in on a gap
//   DROP      = thunder burst: 5 bolts at once, the whole sky lights, a shockwave shell races out through the clouds
// Variants (?cv=N): 0 STORM CELL at night (tower, anvil, shelf, rain, moon), 1 SUNSET SEA of clouds (low sun, birds,
// contrails), 2 CLOUD TUNNEL (fly through a canyon of cloud toward the sun - the immersive one), 3 CYCLONE from above.
import * as THREE from 'three';
import { TAU, clamp, mod } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';

const QS = new URLSearchParams(location.search);
const CDROP = QS.has('cdrop');   // test hook: ?cdrop fires a thunder burst early
const CVQ = QS.get('cv');        // test hook: ?cv=N shows variant N first
const PUFFS = 250, NFL = 4, BOLTS = 6, BN = 32, NBEAM = 22, NRAIN = 16, NBIRD = 34, NJET = 3, JN = 64;

// tiny deterministic rng so the cloud shapes are the same each load
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------------------------------------- a 32^3 noise volume
// r = cauliflower field (round cellular lumps + a little value noise), gba = its gradient. Tiles seamlessly (period 8 cells).
function noiseVolume(smooth = false) {
  const N = 32, C = 8, cs = N / C, R = rng(77), pts = new Float32Array(C * C * C * 3), lat = new Float32Array(C * C * C);
  for (let i = 0; i < C * C * C; i++) { pts[i * 3] = R(); pts[i * 3 + 1] = R(); pts[i * 3 + 2] = R(); lat[i] = R(); }
  const f = new Float32Array(N * N * N), w = (a) => ((a % C) + C) % C, lat2 = new Float32Array(16 ** 3).map(() => R());
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const px = x / cs, py = y / cs, pz = z / cs, cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz);
    let d1 = 9;
    for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const id = (w(cz + k) * C + w(cy + j)) * C + w(cx + i);
      const dx = cx + i + pts[id * 3] - px, dy = cy + j + pts[id * 3 + 1] - py, dz = cz + k + pts[id * 3 + 2] - pz;
      d1 = Math.min(d1, dx * dx + dy * dy + dz * dz);
    }
    const lump = Math.sqrt(Math.max(0, 1 - d1 / .75));            // spherical domes
    const fx = px - cx, fy = py - cy, fz = pz - cz, s = (t) => t * t * (3 - 2 * t), L = (a, b, t) => a + (b - a) * t;
    const g = (i, j, k) => lat[(w(cz + k) * C + w(cy + j)) * C + w(cx + i)];
    const vn = L(L(L(g(0, 0, 0), g(1, 0, 0), s(fx)), L(g(0, 1, 0), g(1, 1, 0), s(fx)), s(fy)), L(L(g(0, 0, 1), g(1, 0, 1), s(fx)), L(g(0, 1, 1), g(1, 1, 1), s(fx)), s(fy)), s(fz));
    if (!smooth) { f[(z * N + y) * N + x] = .78 * lump + .22 * vn; continue; }
    const C2 = 16, cs2 = N / C2, qx = x / cs2, qy = y / cs2, qz = z / cs2, ix = Math.floor(qx), iy = Math.floor(qy), iz = Math.floor(qz), w2 = (a) => ((a % C2) + C2) % C2;
    const g2 = (i, j, k) => lat2[(w2(iz + k) * C2 + w2(iy + j)) * C2 + w2(ix + i)], ux = s(qx - ix), uy = s(qy - iy), uz = s(qz - iz);
    const vn2 = L(L(L(g2(0, 0, 0), g2(1, 0, 0), ux), L(g2(0, 1, 0), g2(1, 1, 0), ux), uy), L(L(g2(0, 0, 1), g2(1, 0, 1), ux), L(g2(0, 1, 1), g2(1, 1, 1), ux), uy), uz);
    f[(z * N + y) * N + x] = .62 * vn + .38 * vn2;
  }
  let lo = 9, hi = -9; for (const v of f) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const d = new Uint8Array(N * N * N * 4), at = (x, y, z) => f[((((z % N) + N) % N) * N + (((y % N) + N) % N)) * N + (((x % N) + N) % N)];
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = ((z * N + y) * N + x) * 4, k = cs * .5 / (hi - lo);
    d[o] = Math.round(255 * (at(x, y, z) - lo) / (hi - lo));
    d[o + 1] = clamp(128 + 127 * (at(x + 1, y, z) - at(x - 1, y, z)) * k, 0, 255);
    d[o + 2] = clamp(128 + 127 * (at(x, y + 1, z) - at(x, y - 1, z)) * k, 0, 255);
    d[o + 3] = clamp(128 + 127 * (at(x, y, z + 1) - at(x, y, z - 1)) * k, 0, 255);
  }
  const t = new THREE.Data3DTexture(d, N, N, N);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------------------------------------- GLSL shared by all
const COMMON = `
uniform float uFlow, uSpin, uVar, uBass, uKick, uBuild, uEnergy, uHigh, uHat, uHatSeed, uThunder, uShockR, uShockA, uCalm, uB, uMaster, uBreath, uT;
uniform float uSpec[${SPEC_N}]; uniform vec3 uPal[5]; uniform vec4 uFlash[${NFL}]; uniform vec3 uFlashCol;
uniform vec3 uSunD, uSunC, uZen, uHor, uHaze, uSea, uAmbT, uAmbB, uCloud, uMoonC;
uniform float uNight, uGlow, uSeaZ, uFogK, uRays, uRain, uSunR, uRayK, uFlap;
uniform highp sampler3D uNoise, uNoiseS;
float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ return 0.55 * vnoise(p) + 0.3 * vnoise(p * 2.03 + 7.1) + 0.15 * vnoise(p * 4.1 + 3.3); }
vec4 N3(vec3 q){ return texture(uNoise, q * 0.125); }
vec4 S3(vec3 q){ return texture(uNoiseS, q * 0.125); }
vec3 palCol(float x){
  x = fract(x) * 5.0; int i = int(floor(x)); float f = smoothstep(0.0, 1.0, fract(x));
  vec3 a = uPal[0], b = uPal[1];
  if (i == 1) { a = uPal[1]; b = uPal[2]; } else if (i == 2) { a = uPal[2]; b = uPal[3]; }
  else if (i == 3) { a = uPal[3]; b = uPal[4]; } else if (i >= 4) { a = uPal[4]; b = uPal[0]; }
  return mix(a, b, f);
}
float specAt(float h){ int k = int(clamp(h, 0.0, 1.0) * 47.0); return uSpec[k]; }
// the sky seen in direction d (no sun disk): also the fog colour and what the sea reflects
vec3 skyCol(vec3 d){
  float e = d.z, mu = dot(d, uSunD), up = clamp(e, 0.0, 1.0);
  vec3 c = mix(uHor, uZen, pow(up, 0.42));
  c = mix(c, uHaze, clamp(-e * 3.0, 0.0, 1.0));
  float sg = max(mu, 0.0);
  c += uSunC * uGlow * (0.5 * pow(sg, 12.0) + 0.12 * pow(sg, 3.0)) * (1.0 - 0.75 * up);
  c += uHor * 0.35 * exp(-abs(e) * 16.0);
  float fl = 0.0;
  for (int i = 0; i < ${NFL}; i++) { vec3 fd = normalize(uFlash[i].xyz + vec3(0.0, 0.0, 6.0)); fl += uFlash[i].w * (0.3 + pow(max(dot(d, fd), 0.0), 4.0)); }
  return c + uFlashCol * (fl * 0.05 + uThunder * 0.06);
}
`;
const VSL = `vec3 camLocal(){ return (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; }
`;

// ---------------------------------------------------------------------------------------------- sky dome
const SKY_VS = `
varying vec3 vP, vCam;
void main(){ vP = position; vCam = camLocal(); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_FS = `
varying vec3 vP, vCam;
void main(){
  vec3 d = normalize(vP - vCam);
  vec3 c = skyCol(d);
  float mu = dot(d, uSunD), ang = acos(clamp(mu, -1.0, 1.0));
  // crepuscular rays fanning out of the sun (seamless angular noise around the sun axis)
  vec3 t1 = normalize(cross(uSunD, vec3(0.001, 0.002, 1.0))), t2 = cross(uSunD, t1);
  float th = atan(dot(d, t2), dot(d, t1));
  float st = S3(vec3(th * 2.5465, uFlow * 0.03, 0.37)).r * 0.65 + S3(vec3(th * 5.093, -uFlow * 0.05, 0.71)).r * 0.35;
  float rays = smoothstep(0.42, 0.8, st) * exp(-ang * 1.6) * smoothstep(0.02, 0.12, ang) * smoothstep(-0.12, 0.02, d.z);
  c += uSunC * uRays * rays * 0.2 * (0.6 + 0.6 * uBass + 0.6 * uKick);
  // cirrus deck: streaky fibres on a plane high above, streaming with the wind
  if (d.z > 0.0) {
    vec2 p = d.xy / max(d.z, 0.03) * 50.0;
    float wa = uSpin * 0.2 + 0.5, cw = cos(wa), sw = sin(wa);
    vec2 q = vec2(p.x * cw + p.y * sw, -p.x * sw + p.y * cw);
    q.x += uFlow * (1.2 + 2.5 * uHigh);
    float n = S3(vec3(q.x * 0.012, q.y * 0.06, 0.21)).r * 0.5 + S3(vec3(q.x * 0.03, q.y * 0.2, 0.63)).r * 0.3 + S3(vec3(q.x * 0.09, q.y * 0.6, 0.11)).r * 0.2;
    float patchy = smoothstep(0.45, 0.7, S3(vec3(q * 0.006, 0.5)).r);
    float ci = smoothstep(0.48, 0.8, n) * patchy * smoothstep(0.0, 0.08, d.z) * smoothstep(1.0, 0.35, d.z);
    vec3 lit = uSunC * (0.2 + 1.1 * pow(max(mu, 0.0), 4.0)) * (1.0 - 0.5 * uNight) + uAmbT * 1.3 + palCol(0.7 + q.y * 0.002) * 0.04 * (1.0 + 2.0 * uHigh);
    float glint = step(0.93, S3(vec3(q * 0.9, uHatSeed)).r) * uHat * 0.6;
    c = mix(c, lit * (0.55 + 0.6 * uHigh + 0.4 * specAt(0.85)), ci * 0.7) + vec3(glint * ci);
  }
  // the sun (or the moon) + its glow
  float disk = 1.0 - smoothstep(uSunR * 0.8, uSunR, ang);
  if (uNight > 0.5) {
    float cr = N3(d * 90.0).r * 0.6 + N3(d * 230.0).r * 0.4;
    c = mix(c, uMoonC * (0.55 + 0.5 * cr), disk);
    c += uMoonC * (0.12 * exp(-ang * 9.0) + 0.05 * exp(-ang * 3.0));
    // stars
    vec3 sd = d * 160.0, ce = floor(sd); float hs = h31(ce);
    float sr = step(0.982, hs) * smoothstep(0.3, 0.05, length(fract(sd) - 0.5)) * (0.55 + 0.45 * sin(uT * 2.3 + hs * 90.0));
    c += vec3(0.75, 0.82, 1.0) * sr * smoothstep(0.03, 0.3, d.z) * 0.7;
  } else {
    c += uSunC * (disk * 2.2 + 0.5 * exp(-ang * 45.0) + 0.1 * exp(-ang * 9.0)) * (1.0 + 0.25 * uKick);
  }
  gl_FragColor = vec4(c * uMaster, 1.0);
}`;

// ---------------------------------------------------------------------------------------------- sea
const SEA_VS = `
varying vec3 vP, vCam;
void main(){ vec3 p = vec3(position.xy, uSeaZ); vP = p; vCam = camLocal(); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`;
const SEA_FS = `
varying vec3 vP, vCam;
void main(){
  vec3 v = vP - vCam; float dist = length(v); v /= dist;
  vec2 q = vP.xy;
  vec4 a = S3(vec3(q * 0.06 + vec2(uT * 0.04, uT * 0.025), 0.3 + uT * 0.01));
  vec4 b = S3(vec3(q * 0.19 + vec2(-uT * 0.08, uT * 0.06), 0.7 + uT * 0.02));
  vec4 c3 = S3(vec3(q * 0.6 + vec2(uT * 0.16, -uT * 0.12), 0.1 + uT * 0.05));
  vec2 g = (a.gb - 0.5) * 1.0 + (b.gb - 0.5) * 0.7 + (c3.gb - 0.5) * 0.5 * exp(-dist / 60.0);
  float sw = 0.45 + 0.7 * uBass + 0.25 * uKick;
  vec3 n = normalize(vec3(-g * 0.5 * sw, 1.0));
  vec3 r = reflect(v, n); r.z = abs(r.z) + 0.01;
  float Fr = 0.02 + 0.98 * pow(1.0 - max(dot(-v, n), 0.0), 5.0);
  vec3 refl = skyCol(normalize(r));
  float mu = max(dot(normalize(r), uSunD), 0.0);
  float shad = smoothstep(0.42, 0.66, S3(vec3(q * 0.016 + vec2(uFlow * 0.01, 0.0), 0.9)).r);   // cloud shadows
  vec3 deep = uSea * (0.6 + 0.5 * a.r) * (1.0 - 0.5 * shad) + uSunC * uSea * 2.0 * max(uSunD.z, 0.0);
  vec3 col = mix(deep, refl, Fr);
  float sp = smoothstep(0.7, 0.95, c3.r) * pow(mu, 18.0) * (1.0 + 5.0 * uHat);
  col += uSunC * (pow(mu, 900.0) * 5.0 + pow(mu, 90.0) * 0.3 + sp * 1.2) * (1.0 - 0.7 * shad) * (uNight > 0.5 ? 0.55 : 1.0);
  for (int i = 0; i < ${NFL}; i++) {
    vec3 fd = uFlash[i].xyz - vP; float dd = dot(fd, fd); vec3 L = fd * inversesqrt(dd);
    col += uFlashCol * uFlash[i].w * (0.25 / (dd * 0.004 + 1.0) + pow(max(dot(normalize(r), L), 0.0), 30.0) * 0.8);
  }
  col += uFlashCol * uThunder * 0.03;
  col = mix(col, skyCol(v), smoothstep(50.0, 210.0, dist));
  gl_FragColor = vec4(col * uMaster, uMaster);
}`;

// ---------------------------------------------------------------------------------------------- cumulus imposters
const CLOUD_VS = `
attribute vec4 aPuff; attribute vec4 aBlob; attribute vec4 aBx;
varying vec2 vUV; varying vec3 vCV; varying float vR; varying vec3 vAx, vAy, vAz;
varying float vSeed; varying vec4 vM, vM2; varying vec3 vFogC, vPal, vAdd;
varying vec3 vPN, vLC, vCam; varying float vRl, vBase;
// puff centre / size / squash / life envelope for the current variant
float gCut;   // 1 = this puff has a flat base
void puff(vec4 p, out vec3 c, out float sc, out float sq, out float env, out float tone){
  float V = uVar, life, ang, rad;
  sq = 0.7; tone = 0.0; gCut = 1.0;
  if (V < 0.5) {                                    // STORM CELL: rising tower, spreading anvil, outflow shelf
    life = fract(p.w + uFlow * 0.035);
    if (p.x < 0.3) {
      ang = p.y * 6.2832 + uSpin * 1.3 + life * 2.0; rad = (1.0 + 4.0 * p.z) * (0.75 + 0.5 * life);
      c = vec3(cos(ang) * rad, sin(ang) * rad, -5.0 + life * 14.5); sc = 2.6 + 1.6 * p.z + 1.0 * life; sq = 0.9; tone = 0.15 + 0.5 * life; gCut = step(life, 0.12);
    } else if (p.x < 0.66) {
      ang = p.y * 6.2832 + uSpin * 0.7; rad = 3.0 + life * 21.0;
      c = vec3(cos(ang) * rad, sin(ang) * rad, 9.5 + 1.4 * p.z - 1.4 * life * life); sc = 2.4 + 2.0 * life; sq = 0.42; tone = 0.85; gCut = 0.0;
    } else {
      ang = p.y * 6.2832 + uSpin * 0.45; rad = 5.0 + life * 20.0;
      c = vec3(cos(ang) * rad, sin(ang) * rad, -6.5 + 1.6 * p.z); sc = 2.0 + 1.6 * p.z; sq = 0.5; tone = 0.0;
    }
    c.xy *= 1.0 - 0.35 * uBuild;
  } else if (V < 1.5) {                             // SEA OF CLOUDS: an endless layer drifting outward from the centre
    life = fract(p.x + uFlow * 0.014);
    rad = 1.5 + 30.0 * sqrt(life); ang = p.y * 6.2832 + uSpin * 0.18 + 0.3 * sin(life * 3.0 + p.z * 6.0);
    float tower = step(0.84, p.z);
    c = vec3(cos(ang) * rad, sin(ang) * rad, -3.5 + 1.2 * p.w + tower * (1.5 + 3.0 * fract(p.w * 7.0)) + 0.6 * sin(rad * 0.35 - uFlow * 0.2));
    sc = 2.1 + 1.5 * p.w + tower * 1.8; sq = 0.5 + 0.45 * tower; tone = 0.1 + 0.4 * p.w + 0.4 * tower;
    c.xy *= 1.0 - 0.2 * uBuild;
  } else if (V < 2.5) {                             // CLOUD TUNNEL: walls of cloud streaming toward the camera
    life = fract(p.w + uFlow * 0.012);
    float y = 30.0 - life * 60.0;
    ang = p.x * 6.2832 + y * 0.05 * (1.0 + 2.0 * uBuild) + uSpin * 0.4;
    rad = (8.0 + 6.0 * p.y) * (1.0 + 0.012 * (30.0 - y)) * (1.0 - 0.25 * uBuild);
    c = vec3(cos(ang) * rad, y, sin(ang) * rad); sc = 3.0 + 2.4 * p.z; sq = 0.9; tone = 0.5 + 0.5 * sin(ang); gCut = 0.0;
  } else {                                          // CYCLONE: three spiral bands around an eye wall
    life = fract(p.w + uFlow * 0.02);
    float arm = floor(p.x * 3.0); rad = 3.5 + life * 26.0;
    ang = arm * 2.0944 + log(rad) * 2.3 - uSpin * 1.6 + (p.y - 0.5) * 0.9;
    c = vec3(cos(ang) * rad, sin(ang) * rad, -2.0 + 7.0 * exp(-rad / 5.0) * (0.5 + p.z) + 1.2 * p.z);
    sc = 1.7 + 2.0 * p.z * (0.5 + life); sq = 0.55; tone = 1.0 - life;
    c.xy *= 1.0 - 0.3 * uBuild;
  }
  env = smoothstep(0.0, 0.16, life) * smoothstep(1.0, 0.8, life);
}
void main(){
  vec3 c; float sc, sq, env, tone;
  puff(aPuff, c, sc, sq, env, tone);
  // billow: the blobs roll slowly round the puff and swell with the bass, the kick and the air pressure
  float ro = uFlow * 0.25 * (aPuff.y - 0.5), cr = cos(ro), sr = sin(ro);
  vec3 lp = vec3(aBlob.x * cr - aBlob.y * sr, aBlob.x * sr + aBlob.y * cr, aBlob.z);
  float bil = fbm(lp * 1.6 + aPuff.xyz * 17.0 + vec3(0.0, 0.0, uFlow * 0.35));
  float sw = (0.55 + 0.45 * env) * (1.0 + 0.16 * uBass + 0.1 * uKick + 0.1 * uBreath);
  bool tun = uVar > 1.5 && uVar < 2.5;
  vec3 sqv = tun ? vec3(1.0, sq, 1.0) : vec3(1.0, 1.0, sq);
  vec3 w = c + lp * (0.8 + 0.4 * bil) * sc * sw * sqv;
  // drop shockwave: a spherical shell racing outward, shoving the cloud
  float dsh = length(w), shell = exp(-pow((dsh - uShockR) / 3.0, 2.0)) * uShockA;
  w += (dsh > 0.01 ? w / dsh : vec3(0.0)) * shell * 2.5;
  float r = aBlob.w * sc * sw * (0.85 + 0.3 * bil) * mix(sq, 1.0, 0.55) * (tun ? 1.55 : 1.0);
  vec4 mv = modelViewMatrix * vec4(w, 1.0);
  float ms = length(modelViewMatrix[0].xyz), rv = r * ms;
  const float E = 1.32;
  vUV = position.xy * E; vCV = mv.xyz; vR = rv;
  gl_Position = projectionMatrix * vec4(mv.xy + position.xy * rv * E, mv.z, 1.0);
  mat3 m3 = mat3(modelViewMatrix);
  vAx = vec3(m3[0][0], m3[1][0], m3[2][0]) / ms; vAy = vec3(m3[0][1], m3[1][1], m3[2][1]) / ms; vAz = vec3(m3[0][2], m3[1][2], m3[2][2]) / ms;
  // self-shadow: blobs on the far side of the cloud from the sun, and low in it, are in shade
  vec3 o = (w - c) / max(sc, 0.01);
  if (tun) o = o.xzy * vec3(1.0, 1.0, -1.0);
  float occ = smoothstep(-1.1, 0.9, dot(o, uSunD) + 0.35 * o.z);
  occ = mix(0.2, 1.0, occ);
  if (uVar < 0.5 && w.z < 8.0) occ *= mix(1.0, 0.6, smoothstep(24.0, 6.0, length(w.xy)));   // under the anvil
  float hb = aBx.x;
  vSeed = aBx.y;
  float dz = -mv.z;
  vM = vec4(occ, hb, (1.0 - env) * 0.95, smoothstep(rv * 0.7, rv * 1.6 + 0.4, dz));
  // lightning inside the cloud
  float fl = 0.0;
  for (int i = 0; i < ${NFL}; i++) { vec3 d = w - uFlash[i].xyz; fl += uFlash[i].w * exp(-dot(d, d) / 45.0); }
  // spectrum by height: low clouds = bass ... tops = highs
  float hgt = clamp((w.z + 7.0) / 21.0, 0.0, 1.0);
  if (tun) hgt = clamp(0.5 + 0.5 * w.z / 14.0, 0.0, 1.0);
  float sp = specAt(hgt);
  vec3 pc = palCol(hgt * 0.7 + tone * 0.18 + aBx.y * 0.08);
  vPal = max(mix(vec3(dot(pc, vec3(0.333))), pc, 1.7), 0.0);
  float soft = 0.05 + 0.22 * (1.0 - hb) * (1.0 - hb) * (tun ? 0.5 : 1.0) + 0.15 * (1.0 - env) + 0.5 * smoothstep(rv * 4.0 + 3.0, rv * 1.5, -mv.z);
  vec3 camL = camLocal(), dv = w - camL; float dl = length(dv);
  vPN = (w - c) / max(sc, 0.01); if (tun) vPN = vec3(vPN.x, vPN.y / sq, vPN.z); else vPN.z /= sq;
  vLC = w; vRl = r; vCam = camL;
  vBase = gCut < 0.5 ? -1e5 : c.z - 0.2 * sc * sw * sq;   // (the anvil keeps round, hanging lumps)
  vFogC = skyCol(dv / dl);
  vM2 = vec4(fl, (0.1 + 1.3 * sp) * (0.5 + 0.6 * uEnergy), soft, (1.0 - exp(-dl * uFogK)) * 0.9);
  // drop thunder + the shock shell + hat glints
  float h = fract(sin(aBx.y * 91.7 + uHatSeed) * 43758.5);
  vAdd = mix(vPal, vec3(1.0), 0.45) * (uThunder * 0.1 + shell * 0.45) + vec3(0.9, 0.95, 1.0) * step(0.986, h) * uHat * 0.5;
}`;
const CLOUD_FS = `
uniform mat4 projectionMatrix;
varying vec2 vUV; varying vec3 vCV; varying float vR; varying vec3 vAx, vAy, vAz;
varying float vSeed; varying vec4 vM, vM2; varying vec3 vFogC, vPal, vAdd;
varying vec3 vPN, vLC, vCam; varying float vRl, vBase;
void main(){
  vec2 uv = vUV; float rr = length(uv);
  float aa = fwidth(rr) * 1.3 + vM2.z * 0.6;
#ifdef FRINGE
  if (vM.z < 0.02 && vM.w > 0.99 && rr < 0.48 - aa) discard;   // the solid core is already drawn: skip the noise
#else
  if (vM.w < 0.5) discard;                                   // (a blob at the camera: only its soft fringe)
#endif
  vec3 dv = rr < 1.0 ? vec3(uv, sqrt(1.0 - rr * rr)) : vec3(uv / rr, 0.0);
  vec3 nL0 = vAx * dv.x + vAy * dv.y + vAz * dv.z;
  vec3 q = nL0 * 1.2 * clamp(vRl * 0.7, 1.0, 2.6) + vSeed * vec3(13.1, 7.7, 5.3) + vec3(0.0, 0.0, uFlow * 0.02);
  float n0 = S3(q * 0.4 + 7.7).r;                            // big irregular lobes: no round blob outlines
  if (rr > 1.02 + 0.42 * n0 + 0.35 * aa) discard;            // outside even the biggest lump: skip the rest
  vec4 n1 = N3(q), n2 = N3(q * 2.7 + 3.1);
  float h = n1.r * 0.58 + n2.r * 0.42;
  float rE = 0.52 + 0.42 * n0 + 0.5 * h - vM.z * (1.35 - h);
  float a = (1.0 - smoothstep(rE - aa, rE + 0.35 * aa, rr)) * vM.w;
  a *= smoothstep(vM.z * 0.8 - 0.2, vM.z * 0.8, h * 0.8 + 0.12);   // dissolving clouds tear into holes and wisps
#ifdef FRINGE
  if (a < 0.01 || a > 0.985) discard;
#else
  if (a < 0.5) discard;
#endif
  float s = min(rr / max(rE, 0.05), 1.0), zf = sqrt(1.0 - s * s);
  vec3 nv = vec3(uv / max(rE, 0.05), zf);
  vec3 nS = vAx * nv.x + vAy * nv.y + vAz * nv.z;
  vec3 vo = vec3(uv * vR, zf * rE * vR);                     // view-space offset of the surface point from the blob centre
  // flat cloud base: the sphere is cut by the puff's base plane (seen from above: cut away; from below: the flat underside)
  float ms = vR / max(vRl, 1e-4), baseK = 0.0;
  vec3 Pl = vLC + (vAx * vo.x + vAy * vo.y + vAz * vo.z) / ms;
  if (Pl.z < vBase) {
    if (vCam.z >= vBase) discard;
    vec3 dir = Pl - vCam; float t = (vBase - vCam.z) / dir.z; vec3 hit = vCam + dir * t, off = hit - vLC;
    if (dot(off, off) > vRl * vRl * rE * rE) discard;
    vo = vec3(dot(off, vAx), dot(off, vAy), dot(off, vAz)) * ms; baseK = 1.0; nS = vec3(0.0, 0.0, -1.0); zf = 0.5;
  }
  vec3 pn = normalize(vPN);
  vec3 nL = normalize(nS * 0.32 + pn * 0.68 + ((n1.gba - 0.5) * 1.2 + (n2.gba - 0.5) * 0.9) * (1.0 - 0.6 * baseK));
  // true depth of the lumpy sphere
  vec4 cp = projectionMatrix * vec4(vCV + vo, 1.0);
  gl_FragDepth = clamp(cp.z / cp.w * 0.5 + 0.5, 0.0, 1.0);
  // light: wrapped sun diffuse * self-shadow, sky ambient from above, darker bases, crevices
  float dif = pow(clamp(dot(nL, uSunD) * 0.55 + 0.45, 0.0, 1.0), 1.5);
  float occ = vM.x * mix(0.6, 1.0, h);
  float hb = clamp(vM.y + nL.z * 0.15, 0.0, 1.0) * (1.0 - 0.7 * baseK);
  vec3 amb = mix(uAmbB, uAmbT, nL.z * 0.5 + 0.5) * mix(0.5, 1.0, hb) * mix(0.75, 1.0, h);
  vec3 col = uCloud * (uSunC * dif * occ + amb);
  // forward scattering: silver linings at the thin edges when you look toward the sun
  float thinB = pow(1.0 - zf, 2.0), thinP = pow(1.0 - abs(dot(pn, vAz)), 1.5);   // (only blobs on the puff's outline get the lining)
  float thin = thinB * (0.2 + 0.8 * thinP);
  float fw = pow(max(dot(-vAz, uSunD), 0.0), 5.0);
  col += uSunC * (fw * (0.03 + 2.0 * thin * thinP + 0.25 * thin + 0.2 * thinP) * (0.3 + 0.7 * occ) + 0.1 * thin * occ + fw * 0.06 * (0.4 + 0.6 * h));   // + light diffusing through
  // neon edge glow from the spectrum, lightning lighting the cloud from inside, thunder
  col += vPal * vM2.y * (0.02 + 0.2 * thin);
  col += uFlashCol * vM2.x * (0.3 + 1.3 * thin + 0.5 * h);
  col += vAdd * (0.3 + thin);
  col = mix(col, vFogC, vM2.w);
#ifdef FRINGE
  float A = a;
#else
  float A = 1.0;
#endif
  gl_FragColor = vec4(col * A * uMaster, A * uMaster);
}`;

// ---------------------------------------------------------------------------------------------- god-ray beams + rain
const BEAM_VS = `
attribute vec4 aBm;
varying vec2 vB; varying float vI;
void main(){
  vec3 S = uSunD, t1 = normalize(cross(S, vec3(0.001, 0.002, 1.0))), t2 = cross(S, t1);
  vec3 o = S * 45.0 + t1 * aBm.x * 30.0 + t2 * aBm.y * 14.0 + vec3(0.0, 0.0, uVar > 2.5 ? 2.0 : 0.0);
  float L = 95.0, t = position.y;
  vec3 P = o - S * L * t;
  vec3 camL = camLocal(), vd = normalize(P - camL), side = normalize(cross(S, vd));
  float wd = aBm.z * (0.6 + 0.9 * t) * (1.0 + 0.3 * uBass);
  P += side * position.x * wd;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(P, 1.0);
  vB = vec2(position.x, t);
  float ph = 0.25 + 1.6 * pow(max(dot(vd, -S) * -1.0, 0.0), 4.0);   // brightest looking toward the sun
  float fl = 0.55 + 0.45 * sin(uFlow * 0.6 + aBm.w * 40.0);
  vI = uRays * ph * fl * (0.7 + 0.5 * uBass + 0.9 * uKick) * smoothstep(0.0, 0.08, t) * smoothstep(1.0, 0.6, t);
}`;
const BEAM_FS = `
varying vec2 vB; varying float vI;
void main(){
  float x = exp(-vB.x * vB.x * 3.0);
  float n = S3(vec3(vB.x * 0.6, vB.y * 6.0 - uFlow * 0.15, 0.4)).r;
  gl_FragColor = vec4(uSunC * vI * x * (0.5 + 0.7 * n) * 0.035 * uMaster, 1.0);
}`;
const RAIN_VS = `
attribute vec4 aRn;
varying vec3 vB; varying float vF;
void main(){
  float ang = aRn.x * 6.2832 + uSpin * 0.45, rad = 3.0 + aRn.y * 15.0;
  vec3 base = vec3(cos(ang) * rad, sin(ang) * rad, -6.0);
  float t = position.y;
  vec3 P = base + vec3(0.0, 0.0, (uSeaZ + 6.0) * t) + vec3(1.0, 0.4, 0.0) * t * 4.0;   // slanted by the wind
  vec3 camL = camLocal(), vd = normalize(P - camL), side = normalize(cross(vec3(0.0, 0.0, 1.0), vd));
  P += side * position.x * (2.0 + 3.0 * aRn.z) * (1.0 + 0.6 * t);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(P, 1.0);
  vB = vec3(position.x, t, aRn.w);
  float fl = 0.0;
  for (int i = 0; i < ${NFL}; i++) { vec3 d = P - uFlash[i].xyz; fl += uFlash[i].w * exp(-dot(d, d) / 250.0); }
  vF = fl;
}`;
const RAIN_FS = `
varying vec3 vB; varying float vF;
void main(){
  float x = vB.x, t = vB.y, sd = vB.z;
  float n = S3(vec3(x * 3.0 + sd * 5.0, t * 0.9 - uT * 1.1, sd * 3.0)).r * 0.6 + S3(vec3(x * 7.0 + sd * 9.0, t * 2.2 - uT * 2.3, sd)).r * 0.4;
  float a = smoothstep(1.0, 0.2, abs(x)) * smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.75, t) * (0.35 + smoothstep(0.45, 0.8, n));
  vec3 c = uAmbT * 0.5 + uFlashCol * (vF * 0.25 + uThunder * 0.06);
  gl_FragColor = vec4(c * a * uRain * uMaster * (0.6 + 0.5 * uBass), 1.0);
}`;

// ---------------------------------------------------------------------------------------------- birds + contrails
// a gull: x forward, y left, z up. aW = (span 0..1, side -1/0/1, part 0 body / 1 wing / 2 tail, chord 0..1)
function birdGeo() {
  const P = [], W = [], I = [];
  const v = (p, w) => { P.push(...p); W.push(...w); return P.length / 3 - 1; };
  // body: a spindle with a rounded head and a short beak
  const NS = 14, NR = 8, rad = (t) => .125 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t * .98 + .01))), .6) * (t > .75 ? 1 - (t - .75) * 1.5 : 1) + .025 * Math.exp(-Math.pow((t - .84) / .06, 2));
  const b0 = P.length / 3;
  for (let i = 0; i <= NS; i++) { const t = i / NS, x = -.42 + .92 * t, r = rad(t) + .002; for (let j = 0; j < NR; j++) { const a = j / NR * TAU; v([x, Math.cos(a) * r, Math.sin(a) * r * .9 + .02 * Math.sin(Math.PI * t)], [0, 0, 0, t]); } }
  for (let i = 0; i < NS; i++) for (let j = 0; j < NR; j++) { const a = b0 + i * NR + j, b = b0 + i * NR + (j + 1) % NR; I.push(a, b, a + NR, b, b + NR, a + NR); }
  const tip = v([.62, 0, -.01], [0, 0, 0, 1]); for (let j = 0; j < NR; j++) I.push(b0 + NS * NR + j, b0 + NS * NR + (j + 1) % NR, tip);
  // wings: cambered membranes, swept, tapering to a pointed tip (the gull bend is added when flapping)
  for (const sd of [1, -1]) {
    const NU = 10, NV = 4, w0 = P.length / 3;
    for (let i = 0; i <= NU; i++) {
      const u = i / NU, le = .16 - .22 * u * u, ch = .44 * Math.pow(1 - u, .55) + .04;
      for (let j = 0; j <= NV; j++) { const c = j / NV; v([le - ch * c, sd * (.06 + 1.25 * u), .035 * Math.sin(Math.PI * c) * (1 - u * .5)], [u, sd, 1, c]); }
    }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = w0 + i * (NV + 1) + j, b = a + NV + 1; if (sd > 0) I.push(a, b, a + 1, b, b + 1, a + 1); else I.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  // tail fan
  const t0 = v([-.34, 0, .03], [0, 0, 2, 0]), tl = v([-.62, .14, .01], [0, 1, 2, 1]), tm = v([-.58, 0, .02], [0, 0, 2, 1]), tr = v([-.62, -.14, .01], [0, -1, 2, 1]);
  I.push(t0, tl, tm, t0, tm, tr);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(W, 4));
  g.setIndex(I); g.computeVertexNormals(); return g;
}
const BIRD_VS = `
attribute vec4 aW; attribute vec4 aBd;
varying vec3 vN, vV, vFogC; varying float vTone, vFog;
uniform float uBirds;
void main(){
  // flock path: a wide loop over the cloud sea (sunset) or straight up the tunnel (tunnel)
  float flock = aBd.w, k = aBd.x, sd = aBd.y, sp = 0.05 + 0.02 * flock;
  vec3 ctr, fwd;
  if (uVar > 1.5 && uVar < 2.5) {
    float y = mod(uT * 3.2 + flock * 23.0, 40.0) - 8.0;
    ctr = vec3(-4.5 + 9.0 * flock + 1.5 * sin(uT * 0.3 + flock), y, 2.5 + 1.5 * sin(uT * 0.21 + flock * 2.0)); fwd = vec3(0.0, 1.0, 0.0);
  } else {
    float a = uT * sp * (flock > 0.5 ? -1.0 : 1.0) + flock * 2.6, R = 17.0 + 7.0 * flock;
    ctr = vec3(cos(a) * R, sin(a) * R, 4.5 + 2.5 * flock + 1.2 * sin(uT * 0.17 + flock * 3.0));
    fwd = normalize(vec3(-sin(a), cos(a), 0.0) * (flock > 0.5 ? -1.0 : 1.0));
  }
  vec3 lft = normalize(cross(vec3(0.0, 0.0, 1.0), fwd)), up = cross(fwd, lft);
  vec3 off = -fwd * k * 1.9 + lft * sd * k * 1.6 + vec3(sin(uT * 0.7 + aBd.z * 9.0), cos(uT * 0.5 + aBd.z * 7.0), sin(uT * 0.9 + aBd.z * 5.0)) * 0.35;
  // wing beat locked to the beat clock, deeper on the kick; gliding in breakdowns
  float ph = uB * 6.2832 + aBd.z * 1.5, fl = sin(ph);
  float th = (0.1 + 0.45 * uFlap) * fl + 0.08;
  vec3 p = position, n = normal;
  if (aW.z > 0.5 && aW.z < 1.5) {
    float u = aW.x, ang = th * (0.7 + 0.6 * u) + (0.25 * u) * (fl < 0.0 ? 0.6 : -0.3) * uFlap;   // the outer wing lags (gull bend)
    float ca = cos(ang), sa = sin(ang), y = p.y * aW.y;
    p = vec3(p.x, aW.y * (y * ca - p.z * sa), y * sa + p.z * ca);
    float ny = n.y * aW.y;
    n = vec3(n.x, aW.y * (ny * ca - n.z * sa), ny * sa + n.z * ca);
  }
  float S = 1.5 * uBirds;
  vec3 w = ctr + off + (fwd * p.x + lft * p.y + up * (p.z + 0.06 * fl * (1.0 - aW.z))) * S;
  vN = fwd * n.x + lft * n.y + up * n.z;
  vec3 camL = camLocal(); vV = normalize(camL - w);
  vFogC = skyCol(-vV); vFog = 1.0 - exp(-length(camL - w) * uFogK * 1.4);
  vTone = aW.z > 0.5 && aW.z < 1.5 ? (aW.x > 0.72 ? 0.12 : 0.62 - 0.15 * aW.w) : 0.85;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(w, 1.0);
}`;
const BIRD_FS = `
varying vec3 vN, vV, vFogC; varying float vTone, vFog;
void main(){
  vec3 n = normalize(vN); if (dot(n, vV) < 0.0) n = -n;
  float dif = max(dot(n, uSunD), 0.0), rim = pow(1.0 - max(dot(n, vV), 0.0), 3.0);
  vec3 c = vTone * (uSunC * dif * 0.8 + uAmbT * 1.6 + uAmbB) + uSunC * rim * 0.35 * pow(max(dot(-vV, uSunD), 0.0), 2.0) + uFlashCol * uThunder * 0.05;
  c = mix(c, vFogC, vFog);
  gl_FragColor = vec4(c * uMaster, uMaster);
}`;
const JET_VS = `
attribute vec4 aJ;
varying vec2 vJ; varying float vI, vSeed;
uniform float uJets;
void main(){
  float a = aJ.x * 6.2832, span = 300.0, sp = 16.0 + 6.0 * aJ.y;
  vec3 dir = vec3(cos(a), sin(a), 0.0), perp = vec3(-dir.y, dir.x, 0.0);
  float hz = uVar > 2.5 ? 12.0 + 4.0 * aJ.z : 34.0 + 16.0 * aJ.z;
  vec3 A = perp * (25.0 + 70.0 * aJ.w) * (aJ.z > 0.5 ? 1.0 : -1.0) + vec3(0.0, 0.0, hz);
  float hp = mod(uT * sp + aJ.y * span, span) - span * 0.5;
  float s = position.y, L = 85.0;
  vec3 P = A + dir * (hp - s * L) + perp * sin(s * 9.0 + aJ.y * 20.0) * s * 1.6 - vec3(0.0, 0.0, s * s * 3.0);
  vec3 camL = camLocal(), side = normalize(cross(dir, P - camL));
  P += side * position.x * (0.12 + 2.6 * s);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(P, 1.0);
  vJ = position.xy; vSeed = aJ.y;
  float mu = max(dot(normalize(P - camL), uSunD), 0.0);
  vI = uJets * smoothstep(span * 0.5, span * 0.3, abs(hp - s * L)) * (0.45 + 1.2 * pow(mu, 3.0));
}`;
const JET_FS = `
varying vec2 vJ; varying float vI, vSeed;
void main(){
  float s = vJ.y, x = vJ.x, k = smoothstep(0.0, 0.25, s);
  float prof = mix(exp(-pow((abs(x) - 0.45) * 5.0, 2.0)), exp(-x * x * 2.2), k);
  float n = S3(vec3(s * 22.0, x * 1.5, vSeed * 8.0)).r;
  float a = prof * pow(1.0 - s, 1.6) * smoothstep(0.0, 0.006, s) * (0.45 + 0.8 * n) * vI * 0.55;
  vec3 c = uSunC * 0.75 + uAmbT * 2.0 + vec3(0.04);
  float head = exp(-s * 400.0) * exp(-x * x * 4.0) * vI * 3.0;   // the airliner glinting in the sun
  gl_FragColor = vec4((c * a + uSunC * head) * uMaster, a * uMaster);
}`;

// ---------------------------------------------------------------------------------------------- world
export class Cloudscape extends World {
  static title = 'CLOUDSCAPE'; static flavors = { psy: 1.1, techno: .9, peak: 1.2 }; static calm = .7;
  static ownDrop = true;
  constructor(s) {
    super(s);
    const R = rng(1337);
    // ---- cauliflower cumulus templates: a flat-ish base ring, a middle layer, a domed top, small turrets on the top
    const blobs = [];
    for (let p = 0; p < PUFFS; p++) {
      const pr = [R(), R(), R(), R()], bl = [];
      const ring = (n, z0, z1, r0, r1, s0, s1) => { for (let i = 0; i < n; i++) { const a = R() * TAU, rr = r0 + (r1 - r0) * R(); bl.push([Math.cos(a) * rr, Math.sin(a) * rr, z0 + (z1 - z0) * R(), s0 + (s1 - s0) * R()]); } };
      ring(5 + Math.floor(R() * 4), -.26, -.12, .28, .66, .26, .38);
      ring(5 + Math.floor(R() * 5), -.05, .25, .1, .48, .24, .36);
      ring(3 + Math.floor(R() * 3), .26, .52, 0, .3, .2, .3);
      const top = bl.slice(-5);
      for (let i = 0; i < 7 + Math.floor(R() * 7); i++) {           // turrets: small lumps on the upper surface
        const b = top[Math.floor(R() * top.length)] || bl[0], a = R() * TAU, u = .35 + .65 * R(), cz = Math.sqrt(1 - u * u * .6);
        bl.push([b[0] + Math.cos(a) * u * b[3] * .9, b[1] + Math.sin(a) * u * b[3] * .9, b[2] + cz * b[3] * .8, .08 + .09 * R()]);
      }
      for (const b of bl) blobs.push([pr, b, [clamp((b[2] + .3) / .95, 0, 1), R(), 0, 0]]);
    }
    const NB = this.NB = blobs.length;
    const quad = new THREE.InstancedBufferGeometry();
    quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
    const aP = new Float32Array(NB * 4), aB = new Float32Array(NB * 4), aX = new Float32Array(NB * 4);
    blobs.forEach((b, i) => { aP.set(b[0], i * 4); aB.set(b[1], i * 4); aX.set(b[2], i * 4); });
    quad.setAttribute('aPuff', new THREE.InstancedBufferAttribute(aP, 4)); quad.setAttribute('aBlob', new THREE.InstancedBufferAttribute(aB, 4));
    quad.setAttribute('aBx', new THREE.InstancedBufferAttribute(aX, 4)); quad.instanceCount = NB;
    const v3 = () => new THREE.Vector3(), U = this.U = {
      uFlow: { value: 0 }, uSpin: { value: 0 }, uVar: { value: 0 }, uBass: { value: 0 }, uKick: { value: 0 }, uBuild: { value: 0 },
      uEnergy: { value: 0 }, uHigh: { value: 0 }, uHat: { value: 0 }, uHatSeed: { value: 0 }, uThunder: { value: 0 }, uShockR: { value: 0 },
      uShockA: { value: 0 }, uCalm: { value: 0 }, uB: { value: 0 }, uMaster: { value: 1 }, uBreath: { value: 0 }, uT: { value: 0 },
      uSpec: { value: new Float32Array(SPEC_N) }, uPal: { value: [0, 1, 2, 3, 4].map(() => new THREE.Vector3(1, 1, 1)) },
      uFlash: { value: [...Array(NFL)].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uFlashCol: { value: v3() },
      uSunD: { value: new THREE.Vector3(0, 1, .1).normalize() }, uSunC: { value: v3() }, uZen: { value: v3() }, uHor: { value: v3() }, uHaze: { value: v3() },
      uSea: { value: v3() }, uAmbT: { value: v3() }, uAmbB: { value: v3() }, uCloud: { value: v3() }, uMoonC: { value: v3() },
      uNight: { value: 0 }, uGlow: { value: 1 }, uSeaZ: { value: -22 }, uFogK: { value: .01 }, uRays: { value: 1 }, uRain: { value: 0 }, uSunR: { value: .03 },
      uRayK: { value: 0 }, uFlap: { value: 0 }, uNoise: { value: noiseVolume() }, uNoiseS: { value: noiseVolume(true) },
    };
    const mk = (vs, fs, o = {}) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: COMMON + VSL + vs, fragmentShader: COMMON + fs, toneMapped: false,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...o });
    const add = (obj, ord, name) => { obj.renderOrder = ord; obj.frustumCulled = false; obj.name = name; this.group.add(obj); return obj; };
    // sky + sea (hidden when the world is a small satellite)
    this.sky = add(new THREE.Mesh(new THREE.SphereGeometry(230, 64, 32), mk(SKY_VS, SKY_FS, { side: THREE.BackSide })), -30, 'sky');
    this.sea = add(new THREE.Mesh(new THREE.CircleGeometry(228, 96), mk(SEA_VS, SEA_FS, { blending: THREE.NormalBlending, premultipliedAlpha: true, depthWrite: true })), -20, 'sea');
    // clouds: solid cores (true depth) + a soft fringe pass over them
    const cm = (fringe) => mk(CLOUD_VS, CLOUD_FS, { blending: THREE.NormalBlending, premultipliedAlpha: true, depthWrite: !fringe, defines: fringe ? { FRINGE: 1 } : {} });
    this.cloud = add(new THREE.Mesh(quad, cm(false)), -10, 'clouds');
    this.fringe = add(new THREE.Mesh(quad, cm(true)), -9, 'cloudFringe');
    // god-ray beams
    const strip = (n) => { const p = [], idx = []; for (let i = 0; i <= n; i++) p.push(-1, i / n, 0, 1, i / n, 0); for (let i = 0; i < n; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); return g; };
    const bg = strip(16), ba = new Float32Array(NBEAM * 4);
    for (let i = 0; i < NBEAM; i++) ba.set([R() * 2 - 1, R() * 2 - 1, .8 + 2.6 * R(), R()], i * 4);
    bg.setAttribute('aBm', new THREE.InstancedBufferAttribute(ba, 4)); bg.instanceCount = NBEAM;
    this.beams = add(new THREE.Mesh(bg, mk(BEAM_VS, BEAM_FS, { side: THREE.DoubleSide })), 5, 'beams');
    // rain curtains under the storm cell
    const rg = strip(8), ra = new Float32Array(NRAIN * 4);
    for (let i = 0; i < NRAIN; i++) ra.set([R(), R(), R(), R()], i * 4);
    rg.setAttribute('aRn', new THREE.InstancedBufferAttribute(ra, 4)); rg.instanceCount = NRAIN;
    this.rain = add(new THREE.Mesh(rg, mk(RAIN_VS, RAIN_FS, { side: THREE.DoubleSide })), 4, 'rain');
    // birds: two V-formation flocks of gulls
    const bgeo = birdGeo(), bi = new THREE.InstancedBufferGeometry(); bi.index = bgeo.index;
    for (const k in bgeo.attributes) bi.setAttribute(k, bgeo.attributes[k]);
    const bd = []; for (let i = 0; i < NBIRD; i++) { const f = i < NBIRD / 2 ? 0 : 1, j = f ? i - NBIRD / 2 : i; bd.push(Math.ceil(j / 2), j === 0 ? 0 : (j % 2 ? 1 : -1), R(), f); }
    bi.setAttribute('aBd', new THREE.InstancedBufferAttribute(new Float32Array(bd), 4)); bi.instanceCount = NBIRD;
    U.uBirds = { value: 0 }; U.uJets = { value: 0 };
    this.birds = add(new THREE.Mesh(bi, mk(BIRD_VS, BIRD_FS, { blending: THREE.NormalBlending, premultipliedAlpha: true, depthWrite: true, side: THREE.DoubleSide })), -11, 'birds');
    // contrails: airliners high up, their trails spreading out behind them
    const jg = strip(JN), ja = new Float32Array(NJET * 4);
    for (let i = 0; i < NJET; i++) ja.set([R(), R(), (i + .5) / NJET, R()], i * 4);
    jg.setAttribute('aJ', new THREE.InstancedBufferAttribute(ja, 4)); jg.instanceCount = NJET;
    this.jets = add(new THREE.Mesh(jg, mk(JET_VS, JET_FS, { blending: THREE.NormalBlending, premultipliedAlpha: true, side: THREE.DoubleSide })), -25, 'contrails');
    // lightning bolts: main bolts + branches, a white-hot core and a wide coloured glow
    this.bolt = this.lines(BOLTS * 2, BN, false, .06); this.boltG = this.lines(BOLTS * 2, BN, false, .22);
    for (const l of [this.bolt, this.boltG]) Object.assign(l.w.mat, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    this.bP = new Float32Array(BOLTS * 2 * BN * 3); this.bC = new Float32Array(BOLTS * 2 * BN * 4); this.bC2 = new Float32Array(BOLTS * 2 * BN * 4);
    this.bG = new Float32Array(BOLTS * 2); this.bH = new Float32Array(BOLTS * 2); this.bOff = new Float32Array(BOLTS * 2 * BN * 3); this.bNext = 0;
    this.fl = [...Array(NFL)].map(() => ({ p: [0, 0, 0], a: 0 })); this.flNext = 0;
    // smoothed music
    this.s = { bass: 0, kick: 0, E: .3, build: 0, high: 0, calm: 0 }; this.spec = new Float32Array(SPEC_N);
    this.flow = 0; this.spin = 0; this.thunder = 0; this.shockT = 99; this.lastDrop = null; this.lastBeat = -1; this.pSnare = 0; this.lastState = 'normal';
  }
  // a random point inside the cloud volume of the current variant
  inCloud(V) {
    const a = Math.random() * TAU, u = Math.random();
    if (V === 0) return u < .55 ? [Math.cos(a) * 3 * u, Math.sin(a) * 3 * u, -2 + 10 * Math.random()] : [Math.cos(a) * (4 + 14 * u), Math.sin(a) * (4 + 14 * u), u < .8 ? 9 : -5.5];
    if (V === 1) { const r = 3 + 20 * Math.sqrt(u); return [Math.cos(a) * r, Math.sin(a) * r, -3 + Math.random()]; }
    if (V === 2) { const r = 9 + 3 * u; return [Math.cos(a) * r, -8 + 30 * Math.random(), Math.sin(a) * r]; }
    const r = 4 + 16 * u; return [Math.cos(a) * r, Math.sin(a) * r, .5];
  }
  flash(p, a) { const f = this.fl[this.flNext++ % NFL]; f.p = p; f.a = Math.max(a, f.a); }
  jag(b, A, Bp, rough) {                                   // midpoint-displacement zig-zag from A to Bp into line b
    const o = b * BN * 3, L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1], Bp[2] - A[2]);
    for (let i = 0; i < BN; i++) { const t = i / (BN - 1); for (let c = 0; c < 3; c++) this.bOff[o + i * 3 + c] = A[c] + (Bp[c] - A[c]) * t; }
    let amp = L * rough;
    for (let step = 16; step >= 1; step >>= 1, amp *= .55) for (let i = step; i < BN - 1; i += step * 2) for (let c = 0; c < 3; c++) this.bOff[o + i * 3 + c] += (Math.random() - .5) * 2 * amp;
  }
  strike(V, power) {
    const k = this.bNext++ % BOLTS, b = k * 2, A = this.inCloud(V), sz = this.U.uSeaZ.value; let Bp;
    if (V === 0) Bp = Math.random() < .65 ? [A[0] + (Math.random() - .5) * 10, A[1] + (Math.random() - .5) * 10, sz] : this.inCloud(V);
    else if (V === 2) { const a = Math.random() * TAU, r = 8 + 4 * Math.random(); Bp = [Math.cos(a) * r, A[1] + (Math.random() - .5) * 10, Math.sin(a) * r]; }
    else Bp = Math.random() < .5 ? [A[0] * .6 + (Math.random() - .5) * 6, A[1] * .6 + (Math.random() - .5) * 6, Math.max(A[2] - 12, sz)] : this.inCloud(V);
    this.jag(b, A, Bp, .12);
    // a branch forking off the main bolt part way down
    const j = 6 + Math.floor(Math.random() * 14), o = b * BN * 3, F = [this.bOff[o + j * 3], this.bOff[o + j * 3 + 1], this.bOff[o + j * 3 + 2]];
    const L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1], Bp[2] - A[2]) * (.25 + .25 * Math.random());
    const dx = (Bp[0] - A[0]) / L * .25, dy = (Bp[1] - A[1]) / L * .25, dz = (Bp[2] - A[2]) / L * .25, a = Math.random() * TAU;
    this.jag(b + 1, F, [F[0] + (dx + Math.cos(a)) * L * .7, F[1] + (dy + Math.sin(a)) * L * .7, F[2] + dz * L * .7 - L * .3], .15);
    this.bG[b] = power; this.bG[b + 1] = power * .55; this.bH[b] = this.bH[b + 1] = Math.random();
    this.flash(A, power); this.flash(Bp, power * .5);
  }
  look(V, L, now) {                                         // the light of the variant, tinted by the palette
    const U = this.U, pa = D3(L, now, .1), pb = D3(L, now, .6), tint = (c, p, k) => c.map((x, i) => x * (1 - k) + p[i] * k * (x + .02) / (avg(c) + .02) * avg(c));
    const set = (u, c) => u.value.set(c[0], c[1], c[2]);
    let sun, o;
    if (V === 0) {        // night storm: moonlight, deep indigo sky, black sea
      sun = [.7, .55];
      o = { sunC: [.13, .15, .24], zen: [.003, .005, .018], hor: [.025, .022, .05], haze: [.01, .011, .02], sea: [.003, .006, .012], ambT: [.016, .02, .042], ambB: [.007, .008, .016],
        cloud: [.9, .92, 1], moon: [.9, .92, 1], night: 1, glow: .35, seaZ: -26, fogK: .006, rays: .35, sunR: .03 };
    } else if (V === 1) { // sunset sea of clouds
      sun = [.6 + .05 * this.spin, .05];
      o = { sunC: [1.15, .55, .24], zen: [.025, .045, .15], hor: [.55, .22, .1], haze: [.16, .08, .09], sea: [.008, .02, .045], ambT: [.1, .09, .17], ambB: [.11, .055, .07],
        cloud: [.95, .9, .92], moon: [1, 1, 1], night: 0, glow: 1, seaZ: -22, fogK: .009, rays: 1, sunR: .028 };
    } else if (V === 2) { // tunnel: golden light at the end of the canyon
      sun = [Math.PI / 2 - .12, .1];
      o = { sunC: [.95, .62, .34], zen: [.03, .06, .18], hor: [.38, .24, .17], haze: [.12, .09, .1], sea: [.008, .025, .05], ambT: [.07, .08, .13], ambB: [.05, .035, .05],
        cloud: [.92, .9, .95], moon: [1, 1, 1], night: 0, glow: .55, seaZ: -30, fogK: .012, rays: .8, sunR: .026 };
    } else {              // cyclone from above: high sun, deep blue ocean
      sun = [2.2, .85];
      o = { sunC: [.72, .68, .62], zen: [.015, .045, .16], hor: [.18, .28, .45], haze: [.12, .18, .3], sea: [.004, .03, .075], ambT: [.12, .16, .26], ambB: [.04, .06, .1],
        cloud: [.9, .92, .95], moon: [1, 1, 1], night: 0, glow: .6, seaZ: -10, fogK: .005, rays: .45, sunR: .025 };
    }
    U.uSunD.value.set(Math.cos(sun[0]) * Math.cos(sun[1]), Math.sin(sun[0]) * Math.cos(sun[1]), Math.sin(sun[1]));
    set(U.uSunC, tint(o.sunC, pa, .3)); set(U.uZen, tint(o.zen, pb, .4)); set(U.uHor, tint(o.hor, pa, .35)); set(U.uHaze, tint(o.haze, pb, .3));
    set(U.uSea, tint(o.sea, pb, .3)); set(U.uAmbT, tint(o.ambT, pb, .35)); set(U.uAmbB, tint(o.ambB, pa, .35)); set(U.uCloud, o.cloud); set(U.uMoonC, o.moon);
    U.uNight.value = o.night; U.uGlow.value = o.glow; U.uSeaZ.value = o.seaZ; U.uFogK.value = o.fogK; U.uRays.value = o.rays; U.uSunR.value = o.sunR;
    U.uRain.value = V === 0 ? 1 : 0; U.uBirds.value = V === 1 || V === 2 ? 1 : 0; U.uJets.value = V === 0 ? 0 : 1;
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
    if (dropNow || (CDROP && this.flow > .6 && !this._cd && (this._cd = true))) { this.lastDrop = D.CH.lastDropB; this.thunder = 1.6; this.shockT = 0; for (let i = 0; i < 5; i++) this.strike(V, 2.2); }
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
    // palette + the variant's light
    for (let i = 0; i < 5; i++) { const c = D.pal.at(i / 5 + now * .01, now, L); U.uPal.value[i].set(c[0], c[1], c[2]); }
    const fc = D.pal.at(.5 + now * .03, now, L); U.uFlashCol.value.set(.6 + .4 * fc[0], .6 + .4 * fc[1], .65 + .35 * fc[2]).multiplyScalar(1.5);
    this.look(V, L, now);
    // uniforms
    U.uFlow.value = this.flow; U.uSpin.value = this.spin; U.uVar.value = V; U.uBass.value = s.bass; U.uKick.value = s.kick;
    U.uBuild.value = s.build; U.uEnergy.value = s.E * (1 - .4 * s.calm); U.uHigh.value = s.high; U.uHat.value = brk ? .3 * F.hat_env : F.hat_env;
    U.uHatSeed.value = Math.floor(B * 4) * 1.37 % 100; U.uFlap.value = brk ? .05 : .25 + .35 * clamp(F.kick_env, 0, 1) + .2 * s.E; U.uThunder.value = this.thunder; U.uB.value = B; U.uCalm.value = s.calm; U.uT.value = now % 1000;
    U.uShockR.value = this.shockT * 26; U.uShockA.value = Math.max(0, 1 - this.shockT / 1.4);
    U.uSpec.value.set(this.spec);
    const z = this.pz; U.uBreath.value = z && z.on && z.hist ? clamp(z.hist[z.idx] * z.gain * 4, -1, 1.5) - .6 * z.suck : 0;
    // satellite: no sky / sea; faded out: nothing opaque left
    const sat = this.group.scale.x < .95, mOn = U.uMaster.value > .02;
    this.sky.visible = !sat; this.sea.visible = !sat && mOn; this.beams.visible = !sat; this.rain.visible = V === 0; this.birds.visible = mOn && !sat && (V === 1 || V === 2); this.jets.visible = !sat && V !== 0;
    this.cloud.visible = this.fringe.visible = mOn;
    // bolts: flicker out
    for (let b = 0; b < BOLTS * 2; b++) {
      this.bG[b] *= Math.exp(-dt * 7);
      const g = this.bG[b] * (.6 + .4 * Math.sin(now * 90 + b * 3)), c = D.pal.at(this.bH[b] * .3 + .4, now, L), o = b * BN;
      for (let i = 0; i < BN; i++) {
        const j = (o + i) * 3, jj = (o + i) * 4, wob = g > .01 ? .12 : 0, tip = 1 - .6 * i / BN;
        this.bP[j] = this.bOff[j] + (Math.random() - .5) * wob; this.bP[j + 1] = this.bOff[j + 1] + (Math.random() - .5) * wob; this.bP[j + 2] = this.bOff[j + 2];
        this.bC[jj] = .8 + .2 * c[0]; this.bC[jj + 1] = .8 + .2 * c[1]; this.bC[jj + 2] = .85 + .15 * c[2]; this.bC[jj + 3] = g > .01 ? g * 3 * tip : 0;
        this.bC2[jj] = .3 + .7 * c[0]; this.bC2[jj + 1] = .3 + .7 * c[1]; this.bC2[jj + 2] = .4 + .6 * c[2]; this.bC2[jj + 3] = g > .01 ? g * .25 * tip : 0;
      }
    }
    this.bolt.push(this.bP, this.bC); this.boltG.push(this.bP, this.bC2);
    // camera
    if (V === 0) this.stage = { kind: 'orbit', target: [0, 0, 2], dist: 36, el: [.12, .16], lens: 20, roll: .4, R: 12 };
    else if (V === 1) this.stage = { kind: 'orbit', target: [0, 0, -1], dist: 28, el: [.22, .12], lens: 18, roll: .35, R: 16 };
    else if (V === 2) this.stage = { kind: 'fly', pos: [0, -24, 0], look: [3 * Math.sin(this.flow * .07), 30, 2 * Math.cos(this.flow * .05)], sway: [2.5, 2.5, 1], lens: 15, roll: 1, up: [0, 0, 1] };
    else this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 32, el: [.8, .3], lens: 20, roll: .6, R: 14 };
  }
  setMaster(m) { super.setMaster(m); this.U.uMaster.value = m; }
}
const avg = (c) => (c[0] + c[1] + c[2]) / 3;
function D3(L, now, x) { const n = L.length; x = mod(x + now * .004, 1) * n; const i = Math.floor(x), f = x - i, a = L[i % n], b = L[(i + 1) % n]; return [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * f); }

export const WORLDS_CLOUDS = [Cloudscape];
