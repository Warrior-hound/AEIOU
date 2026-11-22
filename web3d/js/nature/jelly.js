// AEIOU 3D - nature worlds: SEA NETTLE. Pacific sea nettles (Chrysaora fuscescens) in neon - HIGH-DEFINITION version.
//
// Every part is GPU-drawn, ONE draw call per part for all six jellies (instanced; per-jelly transform, pulse and colours in
// uniform arrays):
//   - BELL: two smooth shells - the exumbrella (translucent gel: fresnel "subsurface" depth, 16 rust radial stripes,
//     nematocyst warts that sparkle on the hats, mottling, thick glowing mesoglea at the apex) and the subumbrella just
//     inside it (16 glowing radial canals lit by the spectrum, concentric coronal-muscle rings that light up as the bell
//     contracts), cut per pixel into real scalloped LAPPETS with a crisp glowing margin; plus a soft inner glow
//   - GONADS: four frilly folded ribbons hanging in the bell cavity
//   - ORAL ARMS: four long spiralling curtains, each three ruffled fins round a simulated spine (volume, pleated frills,
//     glowing frill edges, lace veins)
//   - MARGINAL TENTACLES: smooth tapered tubes (camera-facing ribbons shaded as cylinders, never thinner than ~1 px)
//     following CPU follow-the-leader chains streamed in a float texture (Catmull-Rom on the GPU), with nematocyst
//     batteries (rings) and sparkling nematocyst BEADS (point sprites riding the same splines)
// Marine snow (GPU points) streams past to show the swim. Around them, the OCEAN (ocean.js).
//
// Music: the bell CONTRACTS on the kick (beat-locked pulse: fast close, slow relax; the muscle rings flash) and the thrust
// drives the jelly forward, tentacles whip and lag behind; builds double / quadruple the pulse rate; snare = a ripple
// running down the oral arms; spectrum = one bin per tentacle (48 on the mother) + the radial canals; hats = the warts,
// beads and tentacle sparks glitter; a drop = a huge contraction + flash, tentacles fly out radially then stream back;
// breakdown = slow drifting, gentle pulses every 2 beats; air pressure pushes / sucks the jellies and their tentacles.
// Variants: MOTHER + 5 babies (babies pulse twice as fast on the off-beat) / SWARM of 6 (a pulse chain reaction) /
// GIANT solo, tilted like the photo / RING of 6 (the pulse chases round the ring).
import * as THREE from 'three';
import { TAU, clamp, smooth, mod } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';
import { GLOW } from '../gfx.js';
import { Ocean } from './ocean.js';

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
const NJ = 6, NB = 5;                       // jellies: 0 = the mother (48 tentacles), 1..5 = babies (24)
const NT0 = 48, NT1 = 24, NP0 = 24, NP1 = 16, NA = 20;   // tentacles / chain points; oral-arm spine points
const TW = 24, TROWS = NT0 + NB * NT1, AROW = TROWS, TH = TROWS + NJ * 4;   // chain texture: one row per chain

// ---- shared GLSL: per-jelly uniforms, the bell surface, the chain spline
const HEAD = `
#define NJ ${NJ}
uniform mat4 uJM[NJ]; uniform vec4 uJP[NJ], uJQ[NJ], uJR[NJ];
uniform vec3 uCg[NJ], uCh[NJ], uCr[NJ], uCc[NJ], uCs[NJ];
uniform float uT, uMaster, uGlow, uHat, uShock, uEs, uPxH;
uniform float uSpec[${SPEC_N}];
`;
// P = (contraction, ripple pos, ripple amp, flutter); nl = lappet count. Unit bell: apex z = .62, rim ~ z = -.1, r = 1
const BELL_GLSL = `
vec3 bellPt(float phi, float v, vec4 P, float nl){
  float c = P.x, th = v * 1.7; float r = sin(th), z = cos(th) * .62;
  r *= 1. - c * .3 * smoothstep(.25, 1., v);
  z = z * (1. + .35 * c) - c * .12 * smoothstep(.4, 1., v);
  float e = smoothstep(.84, 1., v), lp = abs(sin(.5 * nl * phi));
  z += e * (.012 * (1. - lp) + .03 * P.w * sin(phi * 8. + uT * 3.));
  float dv = v - P.y; r *= 1. + P.z * .06 * exp(-dv * dv / .0049);
  r -= .08 * e * e;
  return vec3(r * cos(phi), r * sin(phi), z);
}
vec3 bellN(float phi, float v, vec4 P, float nl){
  vec3 tp = bellPt(phi + .01, v, P, nl) - bellPt(phi - .01, v, P, nl);
  vec3 tv = bellPt(phi, v + .01, P, nl) - bellPt(phi, max(v - .01, 0.), P, nl);
  return normalize(cross(tv, tp) + vec3(0., 0., 1e-7));
}
float thick(float v){ return .14 * pow(1. - v, 1.4) + .014; }   // mesoglea: thick at the apex, thin at the margin
`;
function bellPt(phi, v, c, t, flut, rip, ripA, nl, out, o) {
  const th = v * 1.7; let r = Math.sin(th), z = Math.cos(th) * .62;
  r *= 1 - c * .3 * sstep(.25, 1, v);
  z = z * (1 + .35 * c) - c * .12 * sstep(.4, 1, v);
  const e = sstep(.84, 1, v), lp = Math.abs(Math.sin(.5 * nl * phi));
  z += e * (.012 * (1 - lp) + .03 * flut * Math.sin(phi * 8 + t * 3));
  const dv = v - rip; r *= 1 + ripA * .06 * Math.exp(-dv * dv / .0049);
  r -= .08 * e * e;
  out[o] = r * Math.cos(phi); out[o + 1] = r * Math.sin(phi); out[o + 2] = z;
}
const CHAIN_GLSL = `
uniform sampler2D uTex;
vec3 tf(float row, float i){ return texelFetch(uTex, ivec2(int(i), int(row)), 0).xyz; }
// Catmull-Rom through the chain points of one texture row: position + d/ds
void chain(float row, float n, float s, out vec3 P, out vec3 T){
  float f = clamp(s, 0., 1.) * (n - 1.), i1 = min(floor(f), n - 2.), u = f - i1;
  vec3 p0 = tf(row, max(i1 - 1., 0.)), p1 = tf(row, i1), p2 = tf(row, i1 + 1.), p3 = tf(row, min(i1 + 2., n - 1.));
  vec3 b = p2 - p0, c = 2. * p0 - 5. * p1 + 4. * p2 - p3, d = -p0 + 3. * p1 - 3. * p2 + p3;
  P = p1 + .5 * (b * u + c * u * u + d * u * u * u);
  T = .5 * (b + 2. * c * u + 3. * d * u * u) * (n - 1.);
}
`;
const HIDE = `if (uJQ[j].z <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }`;

// ---- the bell: two shells (layer 0 = exumbrella, 1 = subumbrella)
const BELL_VS = HEAD + BELL_GLSL + `
attribute float aJ;
varying float vPhi, vV; varying vec3 vN, vW, vCg, vCh, vCr; varying vec4 vP, vQ;
void main(){
  int j = int(aJ + .5); ${HIDE}
  vec4 P = uJP[j]; float nl = uJR[j].z, L = position.z;
  float phi = position.x, v = position.y;
  vec3 p = bellPt(phi, v, P, nl), n = bellN(phi, v, P, nl);
  if (L > .5) p -= n * thick(v);
  vPhi = phi; vV = v; vP = vec4(P.xyz, nl); vQ = vec4(uJQ[j].xyz, L);
  vCg = uCg[j]; vCh = uCh[j]; vCr = uCr[j];
  vec4 wp = modelMatrix * (uJM[j] * vec4(p, 1.));
  vW = wp.xyz; vN = normalize(mat3(modelMatrix) * (mat3(uJM[j]) * n));
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const BELL_FS = HEAD + `
varying float vPhi, vV; varying vec3 vN, vW, vCg, vCh, vCr; varying vec4 vP, vQ;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  float c = vP.x, kick = vQ.x, flash = vQ.y, gain = vQ.z, L = vQ.w;
  float lp = abs(sin(.5 * vP.w * vPhi));
  float ed = .945 + .055 * pow(lp, .3) - .025 * L - vV;                 // scalloped lappets, cut per pixel
  if (ed < 0.) discard;
  float fw = fwidth(vV) + 1e-4;
  float rimLine = 1. - smoothstep(0., 2. * fw + .004, ed), rimBand = exp(-ed / .03);
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  float nd = dot(N, V), a = abs(nd), gel = pow(1. - a, 2.2);
  float dr = vV - vP.y, ring = exp(-dr * dr / .003) * vP.z;
  vec3 hg = mix(vCg, vCh, .6), col;
  if (L < .5) {                                                     // exumbrella
    float st = .5 + .5 * cos(16. * vPhi);
    float stripe = smoothstep(.45, .93, st) * smoothstep(.0, .16, vV);
    float se = (st - .45) / .07, sEdge = exp(-se * se) * smoothstep(.05, .2, vV);
    vec2 gq = vec2(vPhi * 9.5493, vV * 21.), ci = floor(gq);
    vec2 cf = fract(gq) - .5 - .35 * (vec2(h21(ci), h21(ci + 7.)) - .5);
    float wart = smoothstep(.2, .06, length(cf * vec2(1., 1.25))) * smoothstep(.08, .25, vV) * smoothstep(.95, .8, vV) * step(.3, h21(ci + 3.));
    float spk = step(.86, h21(ci + floor(uT * 7.))) * uHat;
    float mott = (.5 + .5 * sin(vPhi * 23. + vV * 31. + uT * .3)) * (.5 + .5 * sin(vPhi * 13. - vV * 19. - uT * .21));
    col = vCg * ((.02 + .04 * mott) * (1. - .85 * stripe) + gel * .3 * (1. - .75 * stripe))
        + vCr * (stripe * (.03 + .12 * gel) + sEdge * .04)
        + hg * .1 * pow(1. - vV, 2.5) * (1. + .9 * kick)
        + vCh * wart * (.035 + .05 * gel + .8 * spk)
        + hg * (rimBand * .16 + rimLine * .7) * (.3 + .9 * kick)
        + vCh * ring * .32;
  } else {                                                          // subumbrella (seen through the gel, or from below)
    float inside = nd < 0. ? 1. : .4;
    float x = vPhi * 2.5465 + .5, cd = abs(fract(x) - .5), cfw = fwidth(x) + 1e-4;
    float canal = 1. - smoothstep(0., 1.2 * cfw + .012 * (1. - .6 * vV), cd);
    float x2 = vPhi * 5.093, cd2 = abs(fract(x2) - .5);
    float canal2 = (1. - smoothstep(0., 1.2 * fwidth(x2) + .008, cd2)) * smoothstep(.6, .85, vV);
    int ci = int(mod(floor(x), 16.));
    float sp = uSpec[8 + ci * 2];
    float mus = pow(.5 + .5 * cos(vV * 110.), 3.) * smoothstep(.42, .58, vV) * smoothstep(.96, .84, vV);
    col = vCg * (.012 + gel * .18)
        + vCh * (canal + .5 * canal2 * inside) * (.06 + .3 * sp * (.4 + .6 * uEs) + .2 * kick) * (1. - .45 * vV) * inside
        + hg * mus * (.003 + .07 * c * c) * (nd < 0. ? 1. : .2)
        + vCh * ring * .25 + hg * rimLine * .3 * (.3 + kick);
    col *= .4 + .6 * inside;
  }
  col += vCh * flash * (.12 + .5 * gel);
  gl_FragColor = vec4(col * gain * uMaster * uGlow, 1.);
}`;

// ---- gonads: four frilly folded ribbons hanging from the subumbrella into the cavity
const GON_VS = HEAD + BELL_GLSL + `
attribute float aJ;
varying float vU, vWd, vRf; varying vec3 vN, vW, vCc, vCh, vCs; varying vec4 vQ;
void main(){
  int j = int(aJ + .5); ${HIDE}
  vec4 P = uJP[j]; float nl = uJR[j].z, u = position.x, w = position.y, g = position.z;
  float phi = g * 1.5708 + (u - .5) * 1.3, uc = 2. * u - 1., vc = .15 + .22 * (1. - uc * uc);
  vec3 n = bellN(phi, vc, P, nl), p = bellPt(phi, vc, P, nl) - n * (thick(vc) + .006);
  vec3 tg = normalize(bellPt(phi + .02, vc, P, nl) - bellPt(phi - .02, vc, P, nl));
  vec3 dir = normalize(-n + vec3(0., 0., -.6)), sd = normalize(cross(dir, tg));
  float W = .17 * pow(max(sin(3.1416 * u), 0.), .6) * (1. + .25 * P.x);
  float rf = sin(u * 19. + g * 2. + w * 2.5 - uT * 1.1);
  p += dir * w * W + sd * W * .55 * w * w * rf;
  vU = u; vWd = w; vRf = rf; vQ = uJQ[j]; vCc = uCc[j]; vCh = uCh[j]; vCs = uCs[j];
  vec4 wp = modelMatrix * (uJM[j] * vec4(p, 1.)); vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * (mat3(uJM[j]) * normalize(sd - dir * w * rf * 1.1)));
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const GON_FS = HEAD + `
varying float vU, vWd, vRf; varying vec3 vN, vW, vCc, vCh, vCs; varying vec4 vQ;
void main(){
  vec3 V = normalize(cameraPosition - vW);
  float fres = pow(1. - abs(dot(normalize(vN), V)), 2.);
  float edge = smoothstep(.55, 1., vWd), pleat = .6 + .4 * vRf;
  float lace = pow(abs(sin(vU * 90. + vWd * 5.)), 3.);
  float b = (.012 + .05 * fres + .12 * edge * pleat + .02 * lace) * smoothstep(0., .08, vU) * smoothstep(1., .92, vU);
  vec3 col = mix(vCc, vCh, .5) * b * (.7 + .9 * vQ.x) + vCs * edge * uHat * .12 + vCh * vQ.y * .2;
  gl_FragColor = vec4(col * vQ.z * uMaster * uGlow, 1.);
}`;

// ---- a soft inner glow in each bell (the light scattered in the gel), camera-facing
const GLOWQ_VS = HEAD + `
attribute float aJ;
varying vec2 vXY; varying vec3 vC; varying float vK;
void main(){
  int j = int(aJ + .5); ${HIDE}
  float c = uJP[j].x; vec4 Q = uJQ[j];
  vec4 mv = modelViewMatrix * (uJM[j] * vec4(0., 0., .22 - .08 * c, 1.));
  float S = length(modelMatrix[0].xyz) * length(uJM[j][2].xyz) * (.95 - .2 * c);
  mv.xy += position.xy * S; vXY = position.xy;
  vC = mix(uCg[j], uCh[j], .55); vK = (.02 + .08 * Q.x + .3 * Q.y) * Q.z;
  gl_Position = projectionMatrix * mv;
}`;
const GLOWQ_FS = HEAD + `
varying vec2 vXY; varying vec3 vC; varying float vK;
void main(){ float d2 = dot(vXY, vXY); float g = exp(-d2 * 3.2) * (1. - smoothstep(.7, 1., d2)); gl_FragColor = vec4(vC * g * vK * uMaster * uGlow, 1.); }`;

// ---- oral arms: three ruffled fins spiralling round each simulated spine
const ARM_VS = HEAD + CHAIN_GLSL + `
attribute float aJ; uniform float uSnS, uSnA, uFreq, uTurns;
varying float vS, vWd, vRf; varying vec3 vN, vW, vCc, vCs, vCh; varying vec4 vQ;
void main(){
  int j = int(aJ + .5); ${HIDE}
  float s = position.x, w = position.y, a = floor(position.z / 3. + .01), f = position.z - 3. * a;
  vec3 P, T; chain(${AROW}. + aJ * 4. + a, ${NA}., s, P, T); T = normalize(T + vec3(0., 0., -1e-5));
  mat4 JM = uJM[j]; float R = length(JM[2].xyz), c = uJP[j].x, sc = uJR[j].y;
  float pa = a * 1.5708 + .7854; vec3 rad = (JM[0].xyz * cos(pa) + JM[1].xyz * sin(pa)) / R;
  vec3 N0 = normalize(rad - T * dot(rad, T) + vec3(1e-5, 0., 0.)), B0 = cross(T, N0);
  float tw = s * uTurns * 6.2832 + f * 2.0944 + a * 1.3 + uT * .25;
  vec3 dir = cos(tw) * N0 + sin(tw) * B0, nr = cross(T, dir);
  float ds = s - uSnS, sn = uSnA * exp(-ds * ds / .004);
  float W = 1.0 * sc * (1. + .15 * c) * (1. - .72 * s) * smoothstep(0., .07, s + .012) * (1. + .9 * sn) * (.8 + .2 * sin(f * 2.1 + a));
  float ruff = sin(s * uFreq * (1. + .25 * w) + f * 1.7 + a * 2. + w * 1.5 - uT * 2.2);
  float amp = .75 + .25 * sin(s * uFreq * .23 + uT + f);
  float off = W * (.38 * w * w * ruff * amp + .12 * w + .25 * sn * w);
  vec3 pos = P + dir * (w * W) + nr * off;
  vN = normalize(nr - dir * (1.1 * w * ruff * amp + .25));
  vS = s; vWd = w; vRf = ruff; vQ = uJQ[j]; vCc = uCc[j]; vCs = uCs[j]; vCh = uCh[j];
  vec4 wp = modelMatrix * vec4(pos, 1.); vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const ARM_FS = HEAD + `
uniform float uSnS, uSnA, uFreq;
varying float vS, vWd, vRf; varying vec3 vN, vW, vCc, vCs, vCh; varying vec4 vQ;
void main(){
  vec3 V = normalize(cameraPosition - vW), N = normalize(vN);
  float fres = pow(1. - abs(dot(N, V)), 2.);
  float edge = smoothstep(.62, 1., vWd), lip = smoothstep(.9, 1., vWd);
  float pleat = .5 + .5 * sin(vS * uFreq * 3.3 + vWd * 7.);
  float lace = pow(abs(sin(vS * 150. + vWd * 3.) * sin(vWd * 12. - vS * 60.)), .6);
  float gq = fract(vS * 2.5 - uT * .35 + vWd * .2) - .5, glint = exp(-gq * gq / .0015);
  float ds = vS - uSnS, sn = uSnA * exp(-ds * ds / .006);
  float b = (.009 + .018 * lace + .075 * edge * (.5 + .5 * pleat) * (.75 + .25 * vRf) + .26 * lip * (.6 + .4 * pleat) + .04 * fres) * (1. - .4 * vS) * (.35 + .65 * smoothstep(0., .3, vS));
  vec3 col = mix(vCc, vCh, .3) * b + vCs * glint * (.15 + .6 * uHat) * edge + vCc * sn * .4 * (.3 + edge);
  gl_FragColor = vec4(col * vQ.z * uMaster * uGlow, 1.);
}`;

// ---- marginal tentacles: camera-facing ribbons shaded as tubes, following the chain splines + travelling waves
const TENT_GLSL = HEAD + CHAIN_GLSL + `
attribute vec4 aT;   // texture row, chain points, jelly, root angle
attribute vec4 aU;   // spectrum bin, hash, hash, length factor
uniform float uWA, uWPh;
vec3 tentPt(float s, out vec3 T, out float sc){
  int j = int(aT.z + .5); sc = uJR[j].y;
  vec3 P; chain(aT.x, aT.y, s, P, T);
  mat4 JM = uJM[j]; float R = length(JM[2].xyz); vec3 ax = JM[2].xyz / R;
  vec3 rd = (JM[0].xyz * cos(aT.w) + JM[1].xyz * sin(aT.w)) / R, qd = cross(ax, rd);
  float A = uWA * sc * pow(s, 1.2), ws = 6.2832 * (s * 2.3 - uWPh) + aU.y * 6.2832, w2p = ws * .7 + aU.z * 20.;
  P += rd * A * sin(ws) + qd * A * .7 * sin(w2p);
  T += rd * A * 14.45 * cos(ws) + qd * A * 7.08 * cos(w2p);
  return P;
}
`;
const TENT_VS = TENT_GLSL + `
varying float vS, vX, vThin, vBand, vG, vSpk; varying vec3 vCr, vCs;
void main(){
  int j = int(aT.z + .5); ${HIDE}
  float s = position.x, sc; vec3 T; vec3 P = tentPt(s, T, sc);
  vec4 wp = modelMatrix * vec4(P, 1.); vec3 Tw = normalize(mat3(modelMatrix) * T + vec3(0., 0., 1e-6));
  vec3 V = normalize(cameraPosition - wp.xyz), sd = normalize(cross(Tw, V) + vec3(1e-6, 0., 0.));
  float r = length(modelMatrix[0].xyz) * sc * (.024 * (1. - .7 * s) + .005) * (1. + .35 * uShock);
  vec4 cp = projectionMatrix * viewMatrix * wp;
  float px = cp.w / (projectionMatrix[1][1] * uPxH), rr = max(r, .8 * px);
  vThin = r / rr; wp.xyz += sd * rr * position.y;
  gl_Position = projectionMatrix * viewMatrix * wp;
  vec4 Q = uJQ[j], RR = uJR[j];
  float spv = uSpec[int(aU.x)];
  float dk = (s - Q.w * 1.2) / .05;
  vG = ((.1 + 1.1 * spv * (.35 + .65 * uEs)) * (1. - .55 * s) + RR.x * .9 * exp(-dk * dk) * (1. - s) + 1.3 * uShock * (1. - s)) * smoothstep(1., .9, s);
  float s1 = mod(uT * (.12 + .1 * aU.y) + aU.z, 1.4), s2 = mod(uT * (.2 + .1 * aU.z) + aU.y, 1.4);
  float d1 = (s - s1) / .02, d2 = (s - s2) / .02;
  vSpk = (exp(-d1 * d1) + exp(-d2 * d2)) * (.5 + 1.8 * uHat * uEs);
  vS = s; vX = position.y; vBand = s * aU.w * 57.; vCr = uCr[j]; vCs = uCs[j];
  vG *= Q.z; vSpk *= Q.z;
}`;
const TENT_FS = HEAD + `
varying float vS, vX, vThin, vBand, vG, vSpk; varying vec3 vCr, vCs;
void main(){
  float x = abs(vX), nz = sqrt(max(0., 1. - x * x));
  float shape = (.3 * nz + .55 * nz * nz * nz * nz + .3 * pow(x, 3.)) * smoothstep(1., .7, x);
  float band = pow(.5 + .5 * cos(6.2832 * vBand), 8.);
  float sw = min(vSpk, 1.) * .85;
  vec3 col = mix(vCr, vCs, sw) * (vG * (1. + .9 * band) + vSpk) * shape * vThin;
  gl_FragColor = vec4(col * uMaster * uGlow, 1.);
}`;
// nematocyst beads: sparkling sprites riding the tentacle splines
const BEAD_VS = TENT_GLSL + `
varying float vI; varying vec3 vC;
float h11(float x){ return fract(sin(x * 91.7) * 43758.5453); }
void main(){
  int j = int(aT.z + .5); ${HIDE}
  float s = position.x, rn = position.y, sc; vec3 T; vec3 P = tentPt(s, T, sc);
  vec4 mv = modelViewMatrix * vec4(P, 1.);
  float rb = length(modelMatrix[0].xyz) * sc * (.045 * (1. - .6 * s) + .014);
  gl_PointSize = clamp(2. * rb * projectionMatrix[1][1] * uPxH / max(-mv.z, .1), 1.5, 22.);
  gl_Position = projectionMatrix * mv;
  float s1 = mod(uT * (.12 + .1 * aU.y) + aU.z, 1.4), s2 = mod(uT * (.2 + .1 * aU.z) + aU.y, 1.4);
  float d1 = (s - s1) / .035, d2 = (s - s2) / .035;
  float glit = step(.8, h11(rn * 17. + floor(uT * 8.) * .37 + aT.x)) * uHat;
  float tw = .5 + .5 * sin(uT * (1.5 + 3. * rn) + rn * 40.);
  vI = ((.08 + .1 * tw) * (1. - .5 * s) + 1.6 * (exp(-d1 * d1) + exp(-d2 * d2)) + 1.2 * glit + .8 * uShock) * uJQ[j].z * smoothstep(1., .9, s);
  vC = mix(uCr[j] * 1.2 + .1, uCs[j], clamp(.35 + .6 * glit, 0., 1.));
}`;
const BEAD_FS = HEAD + `
varying float vI; varying vec3 vC;
void main(){ vec2 q = gl_PointCoord - .5; float d2 = dot(q, q) * 4.; float g = exp(-d2 * 9.) + .25 * exp(-d2 * 2.5); g *= 1. - smoothstep(.75, 1., d2);
  gl_FragColor = vec4(vC * g * vI * uMaster * uGlow, 1.); }`;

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

// instanced geometry: base attributes + one instance float aJ (jelly index)
function inst(pos, idx, js) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); if (idx) g.setIndex(idx);
  g.setAttribute('aJ', new THREE.InstancedBufferAttribute(new Float32Array(js), 1)); g.instanceCount = js.length; return g;
}
function grid(nu, nv, layers, f) {               // a (nu x nv) grid per layer; f(i, j, layer, out) fills position.xyz
  const pos = new Float32Array(layers * nu * nv * 3), idx = [], o3 = [0, 0, 0];
  for (let L = 0; L < layers; L++) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = (L * nu + i) * nv + j; f(i, j, L, o3); pos.set(o3, q * 3); }
  for (let L = 0; L < layers; L++) for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) { const q = (L * nu + i) * nv + j; idx.push(q, q + 1, q + nv + 1, q, q + nv + 1, q + nv); }
  return [pos, idx];
}
const bellGrid = (NP, NV) => grid(NV, NP + 1, 2, (i, j, L, o) => { o[0] = j / NP * TAU; o[1] = .004 + .996 * Math.pow(i / (NV - 1), .9); o[2] = L; });
const armGrid = (NS, NW) => grid(12 * NS, NW, 1, (i, j, L, o) => { const fin = Math.floor(i / NS); o[0] = (i % NS) / (NS - 1); o[1] = j / (NW - 1); o[2] = fin; });

// ------------------------------------------------------------------------------------------ one jellyfish (CPU: pulse + physics)
class Jelly {
  constructor(W, big, idx, row0) {
    this.W = W; this.big = big; this.idx = idx; this.row0 = row0;
    this.nT = big ? NT0 : NT1; this.nP = big ? NP0 : NP1; this.nS = NA;
    const n = this.nT * this.nP;
    this.tp = new Float32Array(n * 3); this.tv = new Float32Array(n * 3); this.t0 = new Float32Array(Math.max(this.nP, this.nS) * 3);
    this.roots = new Float32Array(this.nT * 3); this.rdir = new Float32Array(this.nT * 3);
    this.tlen = Float32Array.from({ length: this.nT }, (_, k) => .62 + .5 * hash(k, idx + 3));
    this.ap = new Float32Array(4 * this.nS * 3); this.av = new Float32Array(4 * this.nS * 3);
    this.alen = [1, .82, .94, .76];
    this.loc = new Float32Array(3); this.M = new Float32Array(9);
    this.c = 0; this.speed = 0; this.spAvg = 0; this.bob = 0; this.active = false; this.fresh = true; this.R = 4;
    this.pos = [0, 0, 0]; this.ax = [0, 0, 1]; this.gold = [0, 0, 0]; this.hot = [0, 0, 0]; this.red = [0, 0, 0]; this.cream = [0, 0, 0]; this.spark = [0, 0, 0];
  }
  show(on) { this.active = on; if (!on) { this.fresh = true; this.W.U.uJQ.value[this.idx].z = 0; } }
  // local (unit bell) -> group space
  xf(lx, ly, lz, out, o) {
    const M = this.M, R = this.R;
    out[o] = this.pos[0] + R * (M[0] * lx + M[1] * ly + M[2] * lz);
    out[o + 1] = this.pos[1] + R * (M[3] * lx + M[4] * ly + M[5] * lz);
    out[o + 2] = this.pos[2] + R * (M[6] * lx + M[7] * ly + M[8] * lz);
  }
  // one frame. P = layout {scale, ctr, ax, off, rate, hue, tint, gain}; S = shared music state from the world
  step(P, S, F, D, now, dt, data) {
    const sc = P.scale, ax = P.ax, U = this.W.U, jx = this.idx;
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
    U.uJM.value[jx].set(x0 * R, f0 * R, a0 * R, this.pos[0], x1 * R, f1 * R, a1 * R, this.pos[1], x2 * R, f2 * R, a2 * R, this.pos[2], 0, 0, 0, 1);
    // ---- colours: the sea-nettle identity, tinted by the palette
    const L = S.L, pA = D.pal.at(P.hue, now, L), pB = D.pal.at(P.hue + .33, now, L), pC = D.pal.at(P.hue + .66, now, L), tn = P.tint;
    mix3(GOLD, pA, tn, this.gold); mix3(HOT, pA, tn * .6, this.hot); mix3(RED, pB, tn + .12, this.red); mix3(CREAM, pC, tn * .7, this.cream); mix3(SPARK, pC, .3, this.spark);
    U.uCg.value[jx].setRGB(...this.gold); U.uCh.value[jx].setRGB(...this.hot); U.uCr.value[jx].setRGB(...this.red);
    U.uCc.value[jx].setRGB(...this.cream); U.uCs.value[jx].setRGB(...this.spark);
    const flut = .4 + 1.2 * S.eS + S.shock, rip = ph * 1.35, ripA = amp * (1 - ph) * (1 - ph);
    const c = this.c, t = now, nl = this.nT;
    U.uJP.value[jx].set(c, rip, ripA, flut);
    U.uJQ.value[jx].set(Math.max(shape * amp, F.kick_env * .7), S.shock * .8, P.gain, ph);
    U.uJR.value[jx].set(amp, sc, nl, 0);
    // ---- water flow past the body (the jelly swims along +ax), turbulence, drop impulse, air pressure
    let flow = (1.4 + .9 * S.eS) * sc * (1 - .45 * S.bd) + this.speed * (1 - .85 * S.fling);
    let fx = -a0 * flow, fy = -a1 * flow, fz = -a2 * flow;
    if (S.pzK) {                                      // pressure pushes the water out from the centre, a vacuum sucks it in + twists
      let dx = this.pos[0] - S.pzC[0], dy = this.pos[1] - S.pzC[1], dz = this.pos[2] - S.pzC[2]; const dl = Math.hypot(dx, dy, dz) || 1;
      dx /= dl; dy /= dl; dz /= dl; const k = S.pzK * 4 * sc, tw = S.pzT * 3 * sc;
      fx += dx * k - dy * tw; fy += dy * k + dx * tw; fz += dz * k;
    }
    // tentacle roots in the lappet notches
    const nT = this.nT, nP = this.nP, tp = this.tp, tv = this.tv, t0 = this.t0;
    for (let k = 0; k < nT; k++) {
      const phi = k / nT * TAU;
      bellPt(phi, .935, c, t, flut, rip, ripA, nl, this.loc, 0); this.xf(this.loc[0], this.loc[1], this.loc[2], this.roots, k * 3);
      const ux = Math.cos(phi), uy = Math.sin(phi);
      this.rdir[k * 3] = M[0] * ux + M[1] * uy; this.rdir[k * 3 + 1] = M[3] * ux + M[4] * uy; this.rdir[k * 3 + 2] = M[6] * ux + M[7] * uy;
    }
    if (this.fresh) this.reset();
    const imp = S.shockImp * 30 * sc, id = Math.pow(.985, FF) / Math.max(dt, 1e-3); const vmax2 = (2.2 * sc * (1 + 10 * S.fling)) ** 2;
    const kf = 1 + 5 * S.fling, fo = 22 * sc * S.fling * S.fling, ta = .35 * sc, tb = .2 * sc, w0 = t * .8, w1 = t * .6, w2 = t * .7;
    for (let k = 0; k < nT; k++) {
      const o0 = k * nP * 3, seg = this.Lt * this.tlen[k] / (nP - 1);
      tp[o0] = this.roots[k * 3]; tp[o0 + 1] = this.roots[k * 3 + 1]; tp[o0 + 2] = this.roots[k * 3 + 2];
      const rx = this.rdir[k * 3], ry = this.rdir[k * 3 + 1], rz = this.rdir[k * 3 + 2];
      for (let i = 1; i < nP; i++) {
        const j = o0 + i * 3, q = i / (nP - 1), kd = 1 - Math.exp(-dt * (1 + 2.2 * q) * kf);
        t0[i * 3] = tp[j]; t0[i * 3 + 1] = tp[j + 1]; t0[i * 3 + 2] = tp[j + 2];
        const tx = fx + rx * fo + ta * Math.sin(tp[j + 2] * .3 + w0 + k), ty = fy + ry * fo + ta * Math.cos(tp[j] * .3 + w1 + k * 1.3), tz = fz + rz * fo + tb * Math.sin(tp[j + 1] * .3 + w2);
        if (imp) { const kk = imp * (.4 + q); tv[j] += rx * kk; tv[j + 1] += ry * kk; tv[j + 2] += rz * kk; }
        tv[j] += (tx - tv[j]) * kd; tv[j + 1] += (ty - tv[j + 1]) * kd; tv[j + 2] += (tz - tv[j + 2]) * kd;
        tp[j] += tv[j] * dt; tp[j + 1] += tv[j + 1] * dt; tp[j + 2] += tv[j + 2] * dt;
      }
      smoothChain(tp, o0, nP, .3);                                         // bending stiffness: no kinks
      let d = (this.row0 + k) * TW * 4;
      data[d] = tp[o0]; data[d + 1] = tp[o0 + 1]; data[d + 2] = tp[o0 + 2];
      for (let i = 1; i < nP; i++) {                                      // follow-the-leader length constraint
        const j = o0 + i * 3, dx = tp[j] - tp[j - 3], dy = tp[j + 1] - tp[j - 2], dz = tp[j + 2] - tp[j - 1];
        const s = seg / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6);
        const px = tp[j - 3] + dx * s, py = tp[j - 2] + dy * s, pz = tp[j - 1] + dz * s;
        tp[j] = px; tp[j + 1] = py; tp[j + 2] = pz;
        let vx = (px - t0[i * 3]) * id - fx, vy = (py - t0[i * 3 + 1]) * id - fy, vz = (pz - t0[i * 3 + 2]) * id - fz;
        const vv = vx * vx + vy * vy + vz * vz;
        if (vv > vmax2) { const f = Math.sqrt(vmax2 / vv); vx *= f; vy *= f; vz *= f; }   // no lasso: cap the swing relative to the water
        tv[j] = vx + fx; tv[j + 1] = vy + fy; tv[j + 2] = vz + fz;
        d += 4; data[d] = px; data[d + 1] = py; data[d + 2] = pz;
      }
    }
    // ---- oral arms: spine chains from the manubrium, stiffer, with a slow swirl round the axis
    const nS = this.nS, ap = this.ap, av = this.av, ida = Math.pow(.98, FF) / Math.max(dt, 1e-3);
    for (let a = 0; a < 4; a++) {
      const phi = a * TAU / 4 + Math.PI / 4, ux = Math.cos(phi), uy = Math.sin(phi);
      this.xf(.1 * ux, .1 * uy, .36 - .08 * c, ap, a * nS * 3);
      const rx = M[0] * ux + M[1] * uy, ry = M[3] * ux + M[4] * uy, rz = M[6] * ux + M[7] * uy;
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
      let d = (AROW + jx * 4 + a) * TW * 4;
      data[d] = ap[o0]; data[d + 1] = ap[o0 + 1]; data[d + 2] = ap[o0 + 2];
      for (let i = 1; i < nS; i++) {
        const j = o0 + i * 3, dx = ap[j] - ap[j - 3], dy = ap[j + 1] - ap[j - 2], dz = ap[j + 2] - ap[j - 1];
        const s = seg / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6);
        ap[j] = ap[j - 3] + dx * s; ap[j + 1] = ap[j - 2] + dy * s; ap[j + 2] = ap[j - 1] + dz * s;
        av[j] = (ap[j] - t0[i * 3]) * ida; av[j + 1] = (ap[j + 1] - t0[i * 3 + 1]) * ida; av[j + 2] = (ap[j + 2] - t0[i * 3 + 2]) * ida;
        d += 4; data[d] = ap[j]; data[d + 1] = ap[j + 1]; data[d + 2] = ap[j + 2];
      }
    }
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
  static ownDrop = true;   // stages its own drop flash: the director's global drop flash is kept light
  constructor(s) {
    super(s); this.variant = JV - 1;                    // the director's cut() calls vary() once -> ?jv=N shows variant N
    this.uM = { value: 1 }; this.uG = { value: GLOW };
    const V4 = () => Array.from({ length: NJ }, () => new THREE.Vector4()), C6 = () => Array.from({ length: NJ }, () => new THREE.Color());
    this.tex = new THREE.DataTexture(new Float32Array(TW * TH * 4), TW, TH, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
    const U = this.U = { uJM: { value: Array.from({ length: NJ }, () => new THREE.Matrix4()) }, uJP: { value: V4() }, uJQ: { value: V4() }, uJR: { value: V4() },
      uCg: { value: C6() }, uCh: { value: C6() }, uCr: { value: C6() }, uCc: { value: C6() }, uCs: { value: C6() },
      uT: { value: 0 }, uMaster: this.uM, uGlow: this.uG, uHat: { value: 0 }, uShock: { value: 0 }, uEs: { value: 0 }, uPxH: { value: 360 },
      uSpec: { value: new Float32Array(SPEC_N) }, uTex: { value: this.tex }, uWA: { value: 0 }, uWPh: { value: 0 }, uSnS: { value: -1 }, uSnA: { value: 0 } };
    const js = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
    const mesh = (geo, mat, order = 0) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; this.group.add(m); return m; };
    // bells: hi-res for the mother, lo-res for the babies (one draw each)
    const bellMat = addMat(U, BELL_VS, BELL_FS, THREE.DoubleSide);
    const [bp0, bi0] = bellGrid(144, 44), [bp1, bi1] = bellGrid(80, 30);
    this.bellA = mesh(inst(bp0, bi0, [0]), bellMat); this.bellB = mesh(inst(bp1, bi1, js(1, NJ)), bellMat);
    const [gp, gi] = grid(4 * 64, 6, 1, (i, j, L, o) => { o[0] = (i % 64) / 63; o[1] = j / 5; o[2] = Math.floor(i / 64); });
    // grid() links row 47 of one gonad to row 0 of the next: drop those quads
    const giF = []; for (let q = 0; q < gi.length; q += 6) { const r = Math.floor(gi[q] / 6); if (r % 64 !== 63) giF.push(...gi.slice(q, q + 6)); }
    this.gon = mesh(inst(gp, giF, js(0, NJ)), addMat(U, GON_VS, GON_FS, THREE.DoubleSide));
    this.glowQ = mesh(inst(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), [0, 1, 2, 0, 2, 3], js(0, NJ)), addMat(U, GLOWQ_VS, GLOWQ_FS));
    // oral arms: 4 arms x 3 fins per jelly
    const armG = (NS, NW, ids) => { const [p, i] = armGrid(NS, NW); const iF = []; for (let q = 0; q < i.length; q += 6) { const r = Math.floor(i[q] / NW); if (r % NS !== NS - 1) iF.push(...i.slice(q, q + 6)); } return inst(p, iF, ids); };
    this.armA = mesh(armG(120, 7, [0]), addMat({ ...U, uFreq: { value: 70 }, uTurns: { value: 2.6 } }, ARM_VS, ARM_FS, THREE.DoubleSide));
    this.armB = mesh(armG(64, 5, js(1, NJ)), addMat({ ...U, uFreq: { value: 34 }, uTurns: { value: 1.6 } }, ARM_VS, ARM_FS, THREE.DoubleSide));
    // marginal tentacles (instance = one tentacle) + nematocyst beads (same instance data)
    const aT = new Float32Array(TROWS * 4), aU = new Float32Array(TROWS * 4);
    this.J = [new Jelly(this, true, 0, 0)];
    for (let j = 0; j < NB; j++) this.J.push(new Jelly(this, false, j + 1, NT0 + j * NT1));
    for (const J of this.J) for (let k = 0; k < J.nT; k++) {
      const r = J.row0 + k; aT.set([r, J.nP, J.idx, k / J.nT * TAU], r * 4);
      aU.set([Math.min(SPEC_N - 1, Math.floor(k * SPEC_N / J.nT)), hash(k, J.idx + 13), hash(k, J.idx + 29), J.tlen[k]], r * 4);
    }
    const iaT = new THREE.InstancedBufferAttribute(aT, 4), iaU = new THREE.InstancedBufferAttribute(aU, 4);
    const NL = 80, tpos = new Float32Array(NL * 2 * 3), tidx = [];
    for (let i = 0; i < NL; i++) { const s = i / (NL - 1); tpos.set([s, -1, 0, s, 1, 0], i * 6); }
    for (let i = 0; i < NL - 1; i++) { const q = i * 2; tidx.push(q, q + 1, q + 3, q, q + 3, q + 2); }
    const tg = new THREE.InstancedBufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tpos, 3)); tg.setIndex(tidx);
    tg.setAttribute('aT', iaT); tg.setAttribute('aU', iaU); tg.instanceCount = TROWS;
    this.tent = mesh(tg, addMat(U, TENT_VS, TENT_FS, THREE.DoubleSide));
    const NBD = 18, bpos = new Float32Array(NBD * 3);
    for (let i = 0; i < NBD; i++) bpos.set([(i + .3 + .4 * hash(i, 5)) / NBD * .96, hash(i, 8), 0], i * 3);
    const bg = new THREE.InstancedBufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(bpos, 3));
    bg.setAttribute('aT', iaT); bg.setAttribute('aU', iaU); bg.instanceCount = TROWS;
    this.beads = new THREE.Points(bg, addMat(U, BEAD_VS, BEAD_FS)); this.beads.frustumCulled = false; this.group.add(this.beads);
    const pxv = new THREE.Vector2();
    this.tent.onBeforeRender = (r) => { r.getDrawingBufferSize(pxv); U.uPxH.value = Math.max(200, pxv.y * .5); };
    // marine snow
    const NSN = 16000, sp = new Float32Array(NSN * 3), sr = new Float32Array(NSN);
    for (let i = 0; i < NSN; i++) { sp[i * 3] = (Math.random() - .5) * 60; sp[i * 3 + 1] = (Math.random() - .5) * 60; sp[i * 3 + 2] = (Math.random() - .5) * 60; sr[i] = Math.random(); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aR', new THREE.BufferAttribute(sr, 1));
    this.su = { uOff: { value: new THREE.Vector3() }, uCtr: { value: new THREE.Vector3() }, uT: { value: 0 }, uHat: { value: 0 }, uSize: { value: .1 }, uFlash: { value: 0 },
      uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uMaster: this.uM, uGlow: this.uG };
    this.snow = new THREE.Points(sg, addMat(this.su, SNOW_VS, SNOW_FS)); this.snow.frustumCulled = false; this.group.add(this.snow);
    this.ocean = new Ocean(this.group, this.uM);          // the sea around them: light, seafloor, kelp, fish, mantas, comb jellies (ocean.js)
    // music state
    this.sm = new Float32Array(SPEC_N); this.S = { sm: this.sm, mx: .1, eS: 0, bd: 0, rate: 1, amp: .5, shock: 0, shockImp: 0, fling: 0, kickGate: 1, spinKick: 0, snS: -1, snA: 0, wPh: 0, L: null, pzK: 0, pzT: 0, pzC: [0, 0, 0] };
    this.kS = 0; this.snT = 9; this.snOn = false; this._v = -1;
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
    const S = this.S, sm = this.sm, U = this.U;
    for (let i = 0; i < SPEC_N; i++) sm[i] += ((F.spectrum[i] || 0) - sm[i]) * K(.25);
    let mx = .08; for (let i = 0; i < SPEC_N; i++) mx = Math.max(mx, sm[i]);
    S.mx += (mx - S.mx) * K(mx > S.mx ? .3 : .02);
    for (let i = 0; i < SPEC_N; i++) U.uSpec.value[i] = sm[i] / S.mx;
    S.eS += ((F.energy + .4 * F.build) - S.eS) * K(.05); S.eS = clamp(S.eS);
    S.bd += ((F.state === 'breakdown' ? 1 : 0) - S.bd) * K(.03);
    this.kS = Math.max(this.kS * Math.pow(.97, FF), F.kick_env);
    S.rate = F.state === 'breakdown' ? .5 : F.build > .85 ? 4 : F.build > .5 ? 2 : 1;
    S.amp = (.42 + .45 * this.kS + .2 * S.eS) * (1 - .45 * S.bd) * (S.rate === 4 ? .7 : 1);
    S.kickGate = 1 - S.bd;
    // drop: huge contraction + flash, the tentacles fly out
    S.shockImp = 0;
    const lastDrop = D.CH ? D.CH.lastDropB : -999, ed = D.B - lastDrop;
    if (lastDrop > (this._seenDrop ?? -1e9) && ed >= 0 && ed < 1) { this._seenDrop = lastDrop; S.shock = 1; S.shockImp = 1; S.fling = 1; }
    S.shock *= Math.pow(.955, FF); S.fling *= Math.exp(-dt * 1.0); S.spinKick += S.shock * dt * 2;
    // snare: a ripple down the oral arms
    if (F.snare_env > .5 && !this.snOn) { this.snOn = true; this.snT = 0; } else if (F.snare_env < .3) this.snOn = false;
    this.snT += dt; S.snS = this.snT * .85 - .05; S.snA = clamp(1 - this.snT / 1.3) * (.6 + .6 * S.eS);
    S.wPh += dt * (.35 + .9 * S.eS + .8 * S.shock) * (1 - .6 * S.bd);
    // air pressure (director): breathe out / sucked in + twisted
    const z = this.pz;
    if (z && z.on) { S.pzK = clamp((z.hist ? z.hist[z.idx] * z.gain * 4 : 0) - z.suck, -1.5, 1.5); S.pzT = z.twist; S.pzC = z.c; } else { S.pzK = 0; S.pzT = 0; }
    S.L = D.pal.list(now);
    if (this._v !== this.variant) { this._v = this.variant; for (const j of this.J) j.show(false); }
    this.layout(now);
    const data = this.tex.image.data;
    let nOn = 0;
    for (let j = 0; j < this.J.length; j++) {
      const J = this.J[j], P = this.lay[j];
      if (P.on !== J.active) J.show(P.on);
      if (P.on) { J.step(P, S, F, D, now, dt, data); nOn = j + 1; }
    }
    this.tex.needsUpdate = true;
    // draw only the active jellies (layouts always use a prefix: the mother alone, or all six)
    const nb = Math.max(0, nOn - 1);
    this.bellB.geometry.instanceCount = nb; this.armB.geometry.instanceCount = nb; this.bellB.visible = this.armB.visible = nb > 0;
    this.gon.geometry.instanceCount = this.glowQ.geometry.instanceCount = Math.max(1, nOn);
    this.tent.geometry.instanceCount = this.beads.geometry.instanceCount = NT0 + nb * NT1;
    U.uT.value = now; U.uHat.value = F.hat_env * S.eS + S.shock; U.uShock.value = S.shock; U.uEs.value = S.eS;
    U.uWA.value = (.1 + .3 * S.eS + .25 * S.shock) * (1 - .5 * S.bd); U.uWPh.value = S.wPh; U.uSnS.value = S.snS; U.uSnA.value = S.snA;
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
    this.ocean.update(F, D, now, dt);
    const dist = [32, 32, 28, 30][v];
    this.stage = { kind: 'orbit', target: tg, dist, el: [v === 3 ? .45 : .18, .35], lens: 26, roll: .4, R: v === 2 ? 6 : 5 };
  }
  setMaster(m) { super.setMaster(m); this.uM.value = m; }
}

export const WORLDS_JELLY = [SeaNettle];
