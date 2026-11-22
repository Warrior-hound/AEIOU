// AEIOU 3D - nature worlds: BLACK HOLE (high definition). A cinematic black hole: a pitch-black shadow ringed by a crisp
// photon ring (+ its thin n=2 sub-ring); an accretion disk that is a continuous, finely detailed glowing gas surface (two
// translucent sheets: turbulent spiral filaments sheared by Keplerian flow, hot clumps, a temperature gradient from
// white-hot at the thin bright ISCO edge to deep red outside, Doppler beaming, a plunging region spiralling into the
// hole) with GPU particles + streaks on top; relativistic jets as glowing helical sheaths with shock diamonds and racing
// knots; a rich starfield and a galaxy band + nebulae that are lensed (per pixel, exactly) into an Einstein ring; infalling
// gas streams and a blue companion star, tidally stretched into a teardrop, feeding the disk through a glowing stream.
//
// Gravitational lensing (point lens  theta = (beta +- sqrt(beta^2 + 4 thetaE^2)) / 2,  thetaE^2 ~ distance behind the hole):
// - points / meshes: in the vertex shaders (every vertex is projected onto the plane of the hole and moved; the far side of
//   the disk is lifted OVER and UNDER the shadow, a second draw with the other solution gives the secondary images that hug
//   the photon ring). Mesh triangles that the lens tears apart (neighbours thrown to opposite sides of the hole) are
//   dropped, fragments behind the hole that land inside the shadow are discarded per pixel (crisp shadow edge).
// - the sky (galaxy band, nebulae): per pixel on a billboard round the hole with the INVERSE lens map beta = theta -
//   thetaE^2 / theta (exact, both images, a perfect Einstein ring), blended into the plain sky sphere further out.
// It all works from any camera angle and inside a moved / scaled group (VR satellite).
//
// Music: bass = disk brightness + thickness (the two gas sheets part) / kick = a white-hot clump is tagged in the disk and
//        orbits (shearing into an arc), a knot races up each jet, the jets pulse, the photon ring flickers / snare = a
//        ring wave ripples outward through the disk / hats = glints sparkle in the gas / spectrum = disk radius bands (bass
//        inner, highs outer) / build = the disk spins faster, the lensing strengthens (the Einstein ring of the sky grows),
//        the photon ring burns / DROP = a massive flare: the disk flashes white-hot, the jets blast out full length, a
//        shockwave ring expands, a ring of flares / breakdown = quiet, slow, dim, thin / vacuum = everything is sucked
//        toward the horizon and twisted, pressure = the disk puffs out.
// Variants (camera): 0 CLASSIC (tilted, the lensed arc over the shadow) / 1 EDGE-ON / 2 IMMERSED (in the disk plane,
//           gas streaming past) / 3 POLE (looking down a jet).
import * as THREE from 'three';
import { TAU, clamp, gauss } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';

const Q = new URLSearchParams(location.search);
const NV = Q.get('bhv');                               // test hook: ?bhv=2 forces a variant
const RIN = 3.2, ROUT = 16, RSH = 2.15, RPL = 2.45;    // disk inner (ISCO) / outer radius, shadow radius, plunge region
const ND = 24000, NS = 6000, NJ = 3000, NI = 6000, NST = 14000, NSH = 3000, NB = 12, NSP = 2600;
const DA = 384, DR = 104;                              // disk surface grid (around x radial), per sheet
const JA = 40, JL = 150;                               // jet sheath grid (around x along), per jet
const SA = 20, SL = 180;                               // companion stream tube grid
const RSKY = 280, RBB = 60;                            // sky sphere radius, lens billboard radius (both x scale)
const CR = 4.2, CD = 60;                               // companion star radius, its distance from the hole
const f = (x) => x.toFixed(3);

const COMMON = /* glsl */`
  uniform float uT, uMaster, uBright, uPx, uK, uKs, uSec, uSuck, uTwist, uBreath, uTint, uFlash;
  uniform vec3 uC0, uC1, uC2;
  #define PI 3.14159265
  #define PI2 6.2831853
  float hash(float n) { return fract(sin(n) * 43758.5453); }
  // point-lens gravitational lensing of a view-space point (m = magnification, 0 = not drawn)
  vec3 lens(vec3 p, float k, out float m) {
    vec3 c = (modelViewMatrix * vec4(0., 0., 0., 1.)).xyz;
    float sc = length(modelMatrix[0].xyz), d = c.z - p.z;
    m = 1. - uSec;
    if (c.z > -.2 * sc || p.z > -.02 || d <= 0.) return p;     // in front of the hole (or the hole behind us): straight
    vec3 q = p * (c.z / p.z);
    vec2 o = q.xy - c.xy; float b = length(o); vec2 dir = b > 1e-5 ? o / b : vec2(0., 1.);
    float L = 40. * sc, tE2 = k * sc * d * L / (d + L), s = sqrt(b * b + 4. * tE2);
    float th = uSec > .5 ? (b - s) * .5 : (b + s) * .5;
    if (abs(th) < ${f(RSH)} * sc) { m = 0.; return p; }  // swallowed by the shadow
    float u = b / max(sqrt(tE2), 1e-4), A = (u * u + 2.) / max(u * sqrt(u * u + 4.), 1e-4);
    m = uSec > .5 ? clamp((A - 1.) * .5, 0., 1.3) : clamp((A + 1.) * .5, 1., 3.);
    return vec3(c.xy + dir * th, c.z) * (p.z / c.z);
  }
  vec4 lensPos(vec3 local, float k, out float m, out vec3 vp) {
    vec4 mv = modelViewMatrix * vec4(local, 1.);
    vp = lens(mv.xyz, k, m);
    return m > 0. ? projectionMatrix * vec4(vp, 1.) : vec4(0., 0., 2., 1.);
  }
  // the same lens for MESH vertices: continuous everywhere (also inside the shadow - those fragments are discarded per
  // pixel), m = 0 only for secondary images of things in front of the hole. bh = depth behind the hole's plane.
  vec3 lensM(vec3 local, float k, out float m, out float bh) {
    vec3 p = (modelViewMatrix * vec4(local, 1.)).xyz, c = (modelViewMatrix * vec4(0., 0., 0., 1.)).xyz;
    float sc = length(modelMatrix[0].xyz), d = max(c.z - p.z, 0.);
    bh = (c.z - p.z) / sc;
    m = 1. - uSec;
    if (c.z > -.2 * sc || p.z > -.02) return p;
    vec3 q = p * (c.z / p.z);
    vec2 o = q.xy - c.xy; float b = length(o); vec2 dir = b > 1e-5 ? o / b : vec2(0., 1.);
    float L = 40. * sc, tE2 = k * sc * d * L / (d + L) + 1e-7, s = sqrt(b * b + 4. * tE2);
    float th = uSec > .5 ? (b - s) * .5 : (b + s) * .5;
    if (uSec > .5) m = d > 0. ? 1. : 0.;
    return vec3(c.xy + dir * th, c.z) * (p.z / c.z);
  }
  // 1 when the lens threw two neighbouring vertices to clearly different sides of the hole (the triangle is torn)
  float tearOf(vec3 a, vec3 b, float ba, float bb) {
    vec3 c = (modelViewMatrix * vec4(0., 0., 0., 1.)).xyz;
    float sc = length(modelMatrix[0].xyz);
    if (c.z > -.2 * sc || a.z > -.02 || b.z > -.02 || (max(ba, bb) <= 0. && uSec < .5)) return 0.;
    vec2 qa = a.xy * (c.z / a.z) - c.xy, qb = b.xy * (c.z / b.z) - c.xy;
    return dot(qa, qb) < .7 * length(qa) * length(qb) ? 1. : 0.;
  }
  vec3 warpP(vec3 p) {                        // the air pressure: sucked toward the horizon + twisted / breathing out
    float r = length(p), f = exp(-r / 14.), a = uTwist * .35 * f, c = cos(a), s = sin(a);
    p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
    return p * (1. - .32 * uSuck * f + .06 * uBreath);
  }
  vec3 heat(float k) {                        // black-body-ish: white-hot inside -> orange -> deep red outside, palette tinted
    vec3 c = k < .2 ? mix(vec3(1., .85, .6), vec3(1., .42, .07), k / .2) : mix(vec3(1., .42, .07), vec3(.75, .06, .03), (k - .2) / .8);
    vec3 pc = mix(uC0, uC1, clamp(k * 1.2, 0., 1.)) * (.6 + .6 * dot(c, vec3(.333)));
    return mix(mix(c, pc, uTint), vec3(1., .97, .92), uFlash * (1. - .6 * k));
  }
`;
// fragment side of the meshes: palette + heat + noise texture + the per-pixel shadow cut
const COMMON_F = /* glsl */`
  uniform float uT, uMaster, uTint, uFlash, uSec, uBright;
  uniform vec3 uC0, uC1, uC2;
  uniform sampler2D uN;
  #define PI 3.14159265
  #define PI2 6.2831853
  varying vec4 vCen; varying vec3 vVp; varying float vBh, vTear;
  vec3 heat(float k) {
    vec3 c = k < .2 ? mix(vec3(1., .85, .6), vec3(1., .42, .07), k / .2) : mix(vec3(1., .42, .07), vec3(.75, .06, .03), (k - .2) / .8);
    vec3 pc = mix(uC0, uC1, clamp(k * 1.2, 0., 1.)) * (.6 + .6 * dot(c, vec3(.333)));
    return mix(mix(c, pc, uTint), vec3(1., .97, .92), uFlash * (1. - .6 * k));
  }
  bool cut() {                                // torn triangle, or behind the hole and inside its shadow
    if (vTear > .001) return true;
    if (vCen.z > -.2 * vCen.w || vVp.z > -.02) return false;
    vec2 q = vVp.xy * (vCen.z / vVp.z) - vCen.xy;
    return (vBh > 0. || uSec > .5) && dot(q, q) < ${f(RSH * RSH)} * vCen.w * vCen.w;
  }
`;
// vertex side helper: lens a mesh vertex + two neighbours, set the shared varyings
const MESH_V = /* glsl */`
  varying vec4 vCen; varying vec3 vVp; varying float vBh, vTear;
  vec4 meshPos(vec3 P, vec3 P1, vec3 P2, float k, out float m) {
    float bh, m1, m2, b1, b2;
    vec3 vp = lensM(P, k, m, bh), v1 = lensM(P1, k, m1, b1), v2 = lensM(P2, k, m2, b2);
    vTear = max(tearOf(vp, v1, bh, b1), tearOf(vp, v2, bh, b2));
    vCen = vec4((modelViewMatrix * vec4(0., 0., 0., 1.)).xyz, length(modelMatrix[0].xyz));
    vVp = vp; vBh = bh;
    return projectionMatrix * vec4(vp, 1.);
  }
`;

// ---------------------------------------------------------------------------------------------- disk: kick flares + snare waves
const DISK_FX = /* glsl */`
  uniform float uOrb, uThick, uTrail, uHat, uBass, uSp[${NB}];
  uniform vec4 uFl[4]; uniform vec4 uFlA; uniform vec4 uSn; uniform vec4 uSnA;
  // boost (kick clumps, snare waves) of the gas whose initial phase is a0, at radius r0 (w = its angular speed)
  float diskFx(float a0, float r0, float w, out float hz) {
    float boost = 0.; hz = 0.;
    for (int i = 0; i < 4; i++) {             // kick flares: a clump tagged at its kick, shearing into an arc as it orbits
      vec4 f = uFl[i]; float age = uT - f.w;
      if (age < 0. || age > 7.) continue;
      float da = mod(a0 + f.z * w - f.y + PI, PI2) - PI, dr = r0 - f.x;
      boost += uFlA[i] * exp(-da * da * f.x * f.x * .5 - dr * dr * 1.2 - age * .55);
    }
    for (int i = 0; i < 4; i++) {             // snare ring waves rippling outward (+ the drop's)
      float age = uT - uSn[i], fr = ${f(RIN)} + age * 15., x = r0 - fr;
      if (age < 0. || age > 3.) continue;
      float g = uSnA[i] * exp(-x * x * 1.3 - age * 1.1);
      boost += 1.6 * g; hz += .5 * g * sin(x * 3.);
    }
    return boost;
  }
  float specAt(float k) {
    float sb = clamp(k * ${(NB - 1).toFixed(1)}, 0., ${(NB - 1).toFixed(1)}); int bi = int(sb);
    return mix(uSp[bi], uSp[min(bi + 1, ${NB - 1})], fract(sb));
  }
`;

// ---------------------------------------------------------------------------------------------- the accretion disk: gas surface
const SURF_V = /* glsl */`${COMMON}${MESH_V}${DISK_FX}
  attribute vec4 aG;                          // radius, angle, sheet (-1 / +1), random
  varying float vR, vA, vI, vBoost, vDop, vSlab, vLay;
  void main() {
    float r0 = aG.x, ph = aG.y, lay = aG.z;
    float w = pow(${f(RIN)} / max(r0, ${f(RIN * .8)}), 1.5), k = clamp((r0 - ${f(RIN)}) / ${f(ROUT - RIN)}, 0., 1.);
    float hz, boost = diskFx(ph - uOrb * w, r0, w, hz);
    float H = (.035 + .022 * r0) * uThick * (1. + .3 * boost) * smoothstep(${f(RPL)}, ${f(RIN + .5)}, r0);
    vec2 cs = vec2(cos(ph), sin(ph)), tg = vec2(-cs.y, cs.x);
    vec3 P0 = vec3(r0 * cs, lay * H + hz);
    vec3 P = warpP(P0), P1 = warpP(P0 + vec3(tg * r0 * ${f(TAU / DA * 1.5)}, 0.)), P2 = warpP(P0 + vec3(cs * .3, 0.));
    float m; gl_Position = meshPos(P, P1, P2, uK, m);
    vec3 vt = normalize(mat3(modelViewMatrix) * vec3(tg, 0.)), mv = (modelViewMatrix * vec4(P, 1.)).xyz;
    float dop = dot(vt, -normalize(mv)), beam = clamp(pow(max(1. + .55 * dop * sqrt(w), .1), 2.6), .12, 2.6);
    vec3 nz = normalize(mat3(modelViewMatrix) * vec3(0., 0., 1.));
    vSlab = min(1. / (abs(dot(nz, normalize(mv))) + .15), 3.2);
    float sc = length(modelMatrix[0].xyz), dist = length(mv) / sc;
    vI = beam * m * (.5 + .75 * uBass + 1.1 * specAt(k)) * uBright * uMaster * smoothstep(.4, 4.5, dist) * (uSec > .5 ? .8 : 1.);
    vR = r0; vA = ph + .37 * lay; vBoost = boost; vDop = dop * sqrt(w); vLay = lay;
  }`;
const SURF_F = /* glsl */`${COMMON_F}
  uniform float uOrb, uHat;
  varying float vR, vA, vI, vBoost, vDop, vSlab, vLay;
  vec4 gas(float a, float lr, float sd) {
    float u = a / PI2, sp = u + .2 * lr;
    vec4 A = texture2D(uN, vec2(sp * 3. + sd, lr * 4. + sd * .37));
    vec4 B = texture2D(uN, vec2(sp * 7. + sd * .5, lr * 11. + sd));
    vec4 C = texture2D(uN, vec2(u * 24. + sd * .3, lr * 36.));
    return vec4(A.r, B.g, C.b, mix(A.a, B.a, .5));
  }
  void main() {
    if (cut()) discard;
    float r = vR, lr = log(r), w = pow(${f(RIN)} / max(r, ${f(RIN * .8)}), 1.5), k = clamp((r - ${f(RIN)}) / ${f(ROUT - RIN)}, 0., 1.);
    float T = 5.5, f1 = fract(uOrb / T), f2 = fract(uOrb / T + .5), sd = vLay * .21;
    vec4 g = mix(gas(vA - w * f1 * T, lr, sd), gas(vA - w * f2 * T + 2.1, lr, sd + .5), abs(2. * f1 - 1.));
    float turb = g.x, fil = smoothstep(.35, .95, g.y), det = g.z;
    float dens = (.15 + 1.4 * turb * turb) * (.2 + 1.9 * fil * fil) * (.55 + .9 * det * det);
    float hot = smoothstep(.6, .85, g.w) * (.4 + .8 * det);
    // radial profile: steep rise to a thin dense ISCO edge, a plunging region of thin spirals inside it
    float prof = pow(${f(RIN)} / max(r, ${f(RIN)}), 2.1);
    float plunge = r < ${f(RIN)} ? smoothstep(${f(RPL)}, ${f(RIN)}, r) : 1.;
    dens *= r < ${f(RIN)} ? plunge * plunge * (.2 + 1.6 * fil * fil) : 1.;
    float xi = (r - ${f(RIN * 1.015)}) / .09, isco = exp(-xi * xi) * (.7 + .7 * turb);
    float edge = 1. - smoothstep(${f(ROUT * .42)}, ${f(ROUT * .97)}, r + (turb - .5) * 6. + (det - .5) * 2.);
    float glint = uHat * smoothstep(.72, .86, texture2D(uN, vec2(vA / PI2 * 40. + floor(uT * 12.) * .317, lr * 30. + vLay)).b) * (.4 + k);
    float I = (dens * prof * edge * (1. + 1.8 * hot) + 1.4 * isco + glint * edge + vBoost * (.12 + 1.3 * fil + .5 * turb * turb) * edge * min(.3 + 3. * prof, 1.)) * vI * vSlab;
    vec3 col = heat(clamp(k * .95 + .1 - .22 * vDop - .3 * hot - .15 * isco + .15 * (1. - turb), 0., 1.));
    col = mix(col, vec3(1., .95, .85), clamp(vBoost * .35, 0., .6));
    gl_FragColor = vec4(col * (1. - exp(-I * .17 * (1. - .4 * uFlash))) * 1.15, 1.);
  }`;

// ---------------------------------------------------------------------------------------------- the accretion disk: particles + streaks
const DISK_V = /* glsl */`${COMMON}${DISK_FX}
  attribute vec4 aD;                          // radius, phase, height (gauss), random
  attribute float aE;                         // streaks: 0 head, 1 tail
  varying vec3 vC; varying float vI;
  void main() {
    float r0 = aD.x, rnd = aD.w, w = pow(${f(RIN)} / r0, 1.5), k = clamp((r0 - ${f(RIN)}) / ${f(ROUT - RIN)}, 0., 1.);
    float a = aD.y + uOrb * w - aE * uTrail * w;
    float hz, boost = diskFx(aD.y, r0, w, hz);
    float spec = specAt(k);
    float clump = .55 + .45 * sin(aD.y * 7. + r0 * 3.1) * sin(aD.y * 3. - r0 * 1.7 + 1.);
    float spark = uHat * 4. * step(.94, hash(rnd * 911. + floor(uT * 15.))) * (.3 + k);
    float h = aD.z * uThick * (.1 + .045 * r0 + .08 * boost) + hz;
    vec3 P = warpP(vec3(r0 * cos(a), r0 * sin(a), h));
    float m; vec3 vp; gl_Position = lensPos(P, uK, m, vp);
  #ifdef STREAK
    {                                         // a streak whose two ends lens apart (one swallowed / thrown across): drop it
      float a2 = aD.y + uOrb * w - (1. - aE) * uTrail * w, m2; vec3 vp2;
      lensPos(warpP(vec3(r0 * cos(a2), r0 * sin(a2), h)), uK, m2, vp2);
      float sc = length(modelMatrix[0].xyz);
      if (m2 <= 0. || length(vp2 - vp) > (.6 + 2.5 * uTrail * w * r0) * sc) { m = 0.; gl_Position = vec4(0., 0., 2., 1.); }
    }
  #endif
    vec3 vt = normalize(mat3(modelViewMatrix) * vec3(-sin(a), cos(a), 0.));
    float dop = dot(vt, -normalize(vp)), beam = pow(max(1. + .5 * dop * sqrt(w), .1), 3.);
    float I = (.07 + 1.5 * pow(${f(RIN)} / r0, 2.2)) * clump * (.5 + .8 * uBass + 1.2 * spec) + 2.2 * boost + spark;
    I *= beam * m * (1. - .6 * aE) * smoothstep(${f(ROUT)}, ${f(ROUT - 3)}, r0) * smoothstep(${f(RIN - .1)}, ${f(RIN + .6)}, r0);
    vC = mix(heat(clamp(k + .12 - .2 * dop * sqrt(w), 0., 1.)), vec3(1., .95, .85), clamp(boost * .3 + .25 * rnd, 0., .7));
    vI = I * (1. + .5 * uFlash) * uBright * uMaster * .045;
    float dist = max(-vp.z, .05);
    vI *= smoothstep(.4, 5., dist);
    gl_PointSize = clamp((.026 + .03 * rnd) * (1.2 - .5 * k) * (1. + .6 * boost + .3 * uFlash) * sqrt(m) * uPx / dist, 1., 4.);
  }`;
const PT_F = /* glsl */`
  uniform float uMaster;
  varying vec3 vC; varying float vI;
  void main() { vec2 d = gl_PointCoord - .5; float r2 = dot(d, d) * 4.; if (r2 > 1.) discard;
    gl_FragColor = vec4(vC * vI * (exp(-r2 * 3.2) - .04), 1.); }`;
const LN_F = /* glsl */`
  varying vec3 vC; varying float vI;
  void main() { gl_FragColor = vec4(vC * vI * 1.2, 1.); }`;

// ---------------------------------------------------------------------------------------------- relativistic jets: helical sheaths
const JTUBE_V = /* glsl */`${COMMON}${MESH_V}
  attribute vec4 aT;                          // along 0..1, angle round, side (+1 / -1), random
  uniform float uJet, uJetL, uJetFlow, uKnV; uniform vec4 uKn, uKnA;
  varying float vI, vRim, vZ, vAng, vPinch, vKnot, vS;
  vec3 jetP(float z, float ang, float side) {
    float pinch = .5 + .5 * cos(z * 1.15 - uJetFlow * 9.);          // shock diamonds travelling out
    float rad = (.08 + .055 * z) * (1. + .35 * uFlash) * (1. - .25 * pinch * smoothstep(1.5, 4., z)) * (.8 + .25 * min(uJet, 2.));
    vec2 kink = .05 * z * vec2(cos(z * .5 - uT * 1.6 * side), sin(z * .5 - uT * 1.6 * side));   // helical kink
    return warpP(vec3(kink + rad * vec2(cos(ang), sin(ang)), side * z));
  }
  void main() {
    float s = aT.x, side = aT.z, z = 1.1 + s * uJetL;
    vec3 P = jetP(z, aT.y, side), P1 = jetP(z, aT.y + ${f(TAU / JA * 1.5)}, side), P2 = jetP(z + uJetL * ${f(1.5 / JL)}, aT.y, side);
    float m; gl_Position = meshPos(P, P1, P2, uK, m);
    vec3 mv = (modelViewMatrix * vec4(P, 1.)).xyz, n = normalize(mat3(modelViewMatrix) * vec3(cos(aT.y), sin(aT.y), 0.));
    vRim = 1. - abs(dot(n, normalize(mv)));
    float knot = 0.;
    for (int i = 0; i < 4; i++) { float age = uT - uKn[i], x = (z - 1.1) - age * uKnV; if (age >= 0. && age < 5.) knot += uKnA[i] * exp(-x * x * .3 - age * .45); }
    vKnot = knot; vZ = z; vAng = aT.y; vS = s; vPinch = .5 + .5 * cos(z * 1.15 - uJetFlow * 9.);
    float sc = length(modelMatrix[0].xyz);
    vI = m * uBright * uMaster * smoothstep(.3, 2.5, length(mv) / sc) * smoothstep(0., .04, s) * pow(1. - s, 1.2);
  }`;
const JTUBE_F = /* glsl */`${COMMON_F}
  uniform float uJet, uJetFlow;
  varying float vI, vRim, vZ, vAng, vPinch, vKnot, vS;
  void main() {
    if (cut()) discard;
    float u = vAng / PI2;
    float hel = texture2D(uN, vec2(u * 3. + vZ * .35 - uJetFlow * 1.2, vZ * .16 - uJetFlow * 2.4)).g;
    float hel2 = texture2D(uN, vec2(u * 6. - vZ * .2 + .3, vZ * .4 - uJetFlow * 4.)).b;
    float heli = pow(clamp(.5 + .5 * sin(u * PI2 * 3. + vZ * 3.6 - uJetFlow * 26.), 0., 1.), 6.);    // three helical strands
    float strands = .04 + 2.2 * heli * (.3 + 1.4 * hel) + 1.2 * pow(hel, 4.) + .5 * pow(hel2, 3.);
    float shock = pow(clamp(vPinch, 0., 1.), 10.) * smoothstep(1.5, 4., vZ) * 1.3;
    float sheath = .25 + 1.2 * vRim * vRim;
    float I = (sheath * strands * (.35 + .6 * uJet) + shock * (.4 + .5 * uJet) + 1.8 * vKnot) * vI;
    vec3 col = mix(mix(vec3(.22, .5, 1.), uC2, .45), vec3(.85, .93, 1.), clamp(vKnot * .35 + shock * .35 + heli * .25 + uFlash * .4, 0., .8));
    gl_FragColor = vec4(1. - exp(-col * I * .11), 1.);
  }`;
const JET_V = /* glsl */`${COMMON}
  attribute vec4 aJ;                          // phase along, strand angle, random, side (+1 / -1)
  uniform float uJet, uJetL, uJetFlow, uKnV; uniform vec4 uKn, uKnA;
  varying vec3 vC; varying float vI;
  void main() {
    float u = fract(aJ.x + uJetFlow * (.75 + .5 * aJ.z)), z = 1.4 + u * uJetL;
    float rad = (.05 + .04 * z) * (.3 + .8 * aJ.z) * (1. + .4 * uFlash);
    float ang = aJ.y + z * .7 - uT * 3.2 * aJ.w;
    vec3 P = warpP(vec3(rad * cos(ang), rad * sin(ang), aJ.w * z));
    float m; vec3 vp; gl_Position = lensPos(P, uK, m, vp);
    float knot = 0.;
    for (int i = 0; i < 4; i++) { float age = uT - uKn[i], x = (z - 1.4) - age * uKnV; if (age >= 0. && age < 5.) knot += uKnA[i] * exp(-x * x * .35 - age * .45); }
    float I = (pow(1. - u, 1.4) * uJet + 2.2 * knot) * (.6 + .4 * sin(aJ.z * 60. + uT * 9.)) * m;
    vC = mix(mix(vec3(.35, .6, 1.), uC2, uTint * 1.3), vec3(.9, .95, 1.), clamp(knot * .3 + uFlash * .4, 0., .7));
    vI = I * uBright * uMaster * .08;
    float dist = max(-vp.z, .05); vI *= smoothstep(.3, 2.5, dist);
    gl_PointSize = clamp((.035 + .035 * aJ.z) * (1. + .6 * knot) * uPx / dist, 1., 8.);
  }`;

// ---------------------------------------------------------------------------------------------- infalling streams
const INF_V = /* glsl */`${COMMON}
  attribute vec4 aI;                          // stream angle, phase, random, height sign
  attribute vec3 aX;                          // jitter
  uniform float uFlow, uOrb;
  varying vec3 vC; varying float vI;
  void main() {
    float s = fract(aI.y + uFlow * (.7 + .5 * aI.z));
    float r = mix(${(ROUT * 2.7).toFixed(1)}, ${(ROUT * .7).toFixed(1)}, pow(s, .75));
    float a = aI.x + 1.7 * PI2 * s * s + uOrb * .04;
    vec3 P = vec3(r * cos(a), r * sin(a), aI.w * 7. * pow(1. - s, 1.6)) + aX * (.25 + 1.8 * (1. - s));
    P = warpP(P);
    float m; vec3 vp; gl_Position = lensPos(P, uK, m, vp);
    float I = smoothstep(0., .3, s) * (1. - smoothstep(.82, 1., s)) * (.25 + .75 * s) * m;
    vC = heat(.55 + .45 * (1. - s));
    vI = I * uBright * uMaster * .16;
    float dist = max(-vp.z, .05); vI *= smoothstep(.3, 2.5, dist);
    gl_PointSize = clamp((.045 + .045 * aI.z) * uPx / dist, 1., 14.);
  }`;

// ---------------------------------------------------------------------------------------------- the companion star + its stream
const STREAM_C = /* glsl */`
  vec3 streamC(float s) {                     // L1 point of the companion -> the disk's outer edge (prograde spiral)
    s = clamp(s, 0., 1.);
    float r = mix(${f(CD - CR * 1.25)}, ${f(ROUT * .93)}, pow(s, .62)), a = 1.3 * PI * pow(s, 1.25);
    return vec3(r * cos(a), r * sin(a), 2.2 * (1. - s) * (1. - s));
  }`;
const STUBE_V = /* glsl */`${COMMON}${MESH_V}${STREAM_C}
  attribute vec2 aT;                          // along 0..1, angle round
  uniform float uFlow;
  varying float vI, vS, vAng, vRim;
  vec3 tubeP(float s, float ang) {
    vec3 c = streamC(s), t = normalize(streamC(s + .004) - streamC(s - .004)), n = normalize(cross(t, vec3(0., 0., 1.))), b = cross(t, n);
    float rad = mix(.75, .22, pow(s, .7)) * (1. + .12 * sin(s * 40. - uFlow * 60.));
    return warpP(c + rad * (n * cos(ang) + b * sin(ang)));
  }
  void main() {
    float s = aT.x;
    vec3 P = tubeP(s, aT.y), P1 = tubeP(s, aT.y + ${f(TAU / SA * 1.5)}), P2 = tubeP(s + ${f(1.5 / SL)}, aT.y);
    float m; gl_Position = meshPos(P, P1, P2, uK, m);
    vec3 c = streamC(s), mv = (modelViewMatrix * vec4(P, 1.)).xyz, n = normalize(mat3(modelViewMatrix) * (P - c));
    vRim = 1. - abs(dot(n, normalize(mv)));
    float sc = length(modelMatrix[0].xyz);
    vI = m * uBright * uMaster * smoothstep(.3, 3., length(mv) / sc) * smoothstep(0., .05, s) * (1. - smoothstep(.93, 1., s));
    vS = s; vAng = aT.y;
  }`;
const STUBE_F = /* glsl */`${COMMON_F}
  uniform float uFlow;
  varying float vI, vS, vAng, vRim;
  void main() {
    if (cut()) discard;
    float u = vAng / PI2;
    float g = texture2D(uN, vec2(u * 2. + vS * 1.5, vS * 7. - uFlow * 18.)).g, d = texture2D(uN, vec2(u * 4., vS * 22. - uFlow * 30.)).b;
    float I = (.05 + 2.2 * pow(g, 3.)) * (.4 + .9 * d * d) * (.3 + .9 * vRim * vRim) * (.35 + 1.3 * vS * vS) * vI;
    vec3 col = mix(heat(.85 - .6 * vS), mix(vec3(.5, .7, 1.), uC2, .4), .35 * (1. - vS));
    gl_FragColor = vec4(1. - exp(-col * I * .2), 1.);
  }`;
const SPT_V = /* glsl */`${COMMON}${STREAM_C}
  attribute vec4 aI;                          // phase, random, jitter angle, jitter radius
  uniform float uFlow;
  varying vec3 vC; varying float vI;
  void main() {
    float s = fract(aI.x + uFlow * (5. + 2. * aI.y));
    vec3 c = streamC(s), t = normalize(streamC(s + .004) - streamC(s - .004)), n = normalize(cross(t, vec3(0., 0., 1.))), b = cross(t, n);
    vec3 P = warpP(c + mix(1.1, .3, pow(s, .7)) * aI.w * (n * cos(aI.z) + b * sin(aI.z)));
    float m; vec3 vp; gl_Position = lensPos(P, uK, m, vp);
    vC = heat(.8 - .55 * s);
    vI = smoothstep(0., .05, s) * (1. - smoothstep(.9, 1., s)) * (.4 + s) * m * uBright * uMaster * .3;
    float dist = max(-vp.z, .05); vI *= smoothstep(.3, 2.5, dist);
    gl_PointSize = clamp((.05 + .06 * aI.y) * uPx / dist, 1., 10.);
  }`;
const COMP_V = /* glsl */`${COMMON}${MESH_V}
  varying vec3 vN, vNl; varying float vMu, vI, vTip;
  vec3 compP(vec3 n) {                        // the star, stretched into a teardrop toward the hole (Roche lobe overflow)
    vec3 h = vec3(-1., 0., 0.); float e = pow(max(dot(n, h), 0.), 4.);
    return warpP(vec3(${f(CD)}, 0., 0.) + ${f(CR)} * (n + h * .45 * e) * (1. + .1 * uFlash));
  }
  void main() {
    vec3 n = normalize(position), t1 = normalize(cross(n, abs(n.z) < .9 ? vec3(0., 0., 1.) : vec3(1., 0., 0.))), t2 = cross(n, t1);
    vec3 P = compP(n), P1 = compP(normalize(n + t1 * .08)), P2 = compP(normalize(n + t2 * .08));
    float m; gl_Position = meshPos(P, P1, P2, uK, m);
    vec3 mv = (modelViewMatrix * vec4(P, 1.)).xyz;
    vN = normalize(mat3(modelViewMatrix) * n); vNl = n; vMu = abs(dot(vN, normalize(mv)));
    vTip = pow(max(dot(n, vec3(-1., 0., 0.)), 0.), 3.);
    vI = m * uBright * uMaster;
  }`;
const COMP_F = /* glsl */`${COMMON_F}
  varying vec3 vN, vNl; varying float vMu, vI, vTip;
  void main() {
    if (cut()) discard;
    float a = atan(vNl.y, vNl.x) / PI2 + uT * .01, la = asin(clamp(vNl.z, -1., 1.)) / PI;
    float gr = texture2D(uN, vec2(a * 8. - uT * .02, la * 6.)).g, gr2 = texture2D(uN, vec2(a * 24. + .3, la * 18. + uT * .03)).b;
    float mu = clamp(vMu, 0., 1.), limb = .35 + .65 * sqrt(mu), rim = (1. - mu) * (1. - mu) * (1. - mu);
    float I = (limb * (.55 + .7 * gr * gr + .4 * gr2) * (1. + .6 * mu * mu) + 1.1 * rim + 1.2 * vTip) * vI;
    vec3 col = mix(mix(vec3(.25, .5, 1.), uC2, .3), vec3(.85, .93, 1.), .55 * mu * mu + .3 * gr2 + .3 * vTip);
    gl_FragColor = vec4(1. - exp(-col * I * .5), 1.);
  }`;
const GLOW_V = /* glsl */`${COMMON}
  uniform vec3 uGc; uniform float uGr;
  varying vec2 vQ; varying float vM;
  void main() {
    vec4 mv = modelViewMatrix * vec4(uGc, 1.); float sc = length(modelMatrix[0].xyz), m;
    vec3 vp = lens(mv.xyz, uK, m);
    vQ = position.xy; vM = m;
    gl_Position = m > 0. && vp.z < -.05 ? projectionMatrix * vec4(vp + vec3(position.xy * uGr * sc * sqrt(m), 0.), 1.) : vec4(0., 0., 2., 1.);
  }`;
const GLOW_F = /* glsl */`
  uniform float uMaster, uBright, uTint; uniform vec3 uC2; uniform vec3 uGcol;
  varying vec2 vQ; varying float vM;
  void main() { float r = length(vQ); if (r > 1.) discard;
    float I = (exp(-r * r * 8.) * .6 + exp(-r * 3.5) * .35) * (1. - r) * (1. - r) * 4. * smoothstep(.3, .52, r);
    gl_FragColor = vec4(uGcol * I * uMaster * uBright, 1.); }`;

// ---------------------------------------------------------------------------------------------- the sky: galaxy band + nebulae
const SKY_FN = /* glsl */`
  uniform float uSkyB;
  vec3 skyCol(vec3 d) {
    vec3 g = vec3(dot(d, vec3(.97, .0, -.24)), dot(d, vec3(.06, .97, .24)), dot(d, vec3(.23, -.24, .94)));
    float lat = asin(clamp(g.z, -1., 1.)), lon = atan(g.y, g.x), u = lon / PI2 + .5, v = lat / PI;
    vec4 n1 = textureLod(uN, vec2(u * 2., v * 2. + .3), 0.), n2 = textureLod(uN, vec2(u * 7., v * 7.), 0.), n3 = textureLod(uN, vec2(u * 18., v * 18.), .5);
    float wv = lat + .09 * (n1.r - .5);
    float core = exp(-wv * wv / .008), halo = exp(-wv * wv / .05);
    float bul = exp(-(1. - dot(d, normalize(vec3(.3, .9, -.2)))) * 9.);
    float clouds = smoothstep(.3, .9, n1.r * .55 + n2.r * .45) * (.5 + .7 * n3.r);
    float dust = smoothstep(.42, .75, n2.g * .7 + n3.g * .4) * exp(-wv * wv / .006);
    vec3 cw = mix(vec3(1., .62, .3), uC0, .55), cb = mix(vec3(.25, .4, 1.), uC2, .65);
    vec3 col = (cb * halo * (.05 + .6 * clouds) + mix(cw, cb, .3 * n2.b) * (core + 1.3 * bul) * (.1 + 1.3 * clouds)) * (1. - .92 * dust);
    col += cw * smoothstep(.55, .9, n2.b * .7 + n3.b * .3) * core * .3;  // unresolved star clouds
    for (int i = 0; i < 2; i++) {                                        // emission nebulae
      vec3 c = i == 0 ? normalize(vec3(.25, .1, -1.)) : normalize(vec3(-1., .55, -.12));
      float nd = dot(d, c); if (nd < .5) continue;
      vec3 t1 = normalize(cross(c, vec3(0., 1., .1))), t2 = cross(c, t1);
      vec2 pq = vec2(dot(d, t1), dot(d, t2)) / nd;
      float fall = exp(-dot(pq, pq) / (i == 0 ? .16 : .09));
      vec4 a = textureLod(uN, pq * .7 + .17 * float(i), 0.), b = textureLod(uN, pq * 1.6 + .5 + .1 * a.r, 0.);
      float neb = fall * a.r * a.r * (.25 + 1.6 * b.g * b.g);
      vec3 nc = i == 0 ? mix(vec3(1., .25, .5), uC1, .5) : mix(vec3(.2, .8, 1.), uC2, .5);
      vec3 nc2 = i == 0 ? mix(vec3(1., .6, .3), uC0, .4) : mix(vec3(.6, .4, 1.), uC1, .4);
      col += mix(nc, nc2, smoothstep(.3, .8, b.r)) * neb * 1.4;
    }
    col = max(mix(vec3(dot(col, vec3(.333))), col, 1.5), 0.);
    return col * uSkyB;
  }`;
const SKYS_V = /* glsl */`
  varying vec3 vL, vVp; varying vec4 vCen;
  void main() {
    vL = position; vec4 mv = modelViewMatrix * vec4(position, 1.); vVp = mv.xyz;
    vCen = vec4((modelViewMatrix * vec4(0., 0., 0., 1.)).xyz, length(modelMatrix[0].xyz));
    gl_Position = projectionMatrix * mv;
  }`;
const SKYS_F = /* glsl */`
  uniform float uMaster; uniform vec3 uC0, uC1, uC2; uniform sampler2D uN;
  #define PI 3.14159265
  #define PI2 6.2831853
  ${SKY_FN}
  varying vec3 vL, vVp; varying vec4 vCen;
  void main() {
    float wb = 1.;                            // the lens billboard takes over round the hole
    if (vCen.z < -.2 * vCen.w && vVp.z < -.02) { vec2 q = vVp.xy * (vCen.z / vVp.z) - vCen.xy; wb = smoothstep(.7, 1., length(q) / (${f(RBB)} * vCen.w)); }
    gl_FragColor = vec4(skyCol(normalize(vL)) * wb * uMaster, 1.);
  }`;
const SKYL_V = /* glsl */`
  varying vec2 vQ; varying vec4 vCen; varying vec3 vM0, vM1, vM2;
  void main() {
    vec3 c = (modelViewMatrix * vec4(0., 0., 0., 1.)).xyz; float sc = length(modelMatrix[0].xyz);
    mat3 rt = transpose(mat3(modelViewMatrix)); vM0 = rt[0]; vM1 = rt[1]; vM2 = rt[2];
    vQ = position.xy * ${f(RBB)} * sc; vCen = vec4(c, sc);
    gl_Position = c.z < -.2 * sc ? projectionMatrix * vec4(c + vec3(vQ, 0.), 1.) : vec4(0., 0., 2., 1.);
  }`;
const SKYL_F = /* glsl */`
  uniform float uMaster, uKs, uRing; uniform vec3 uC0, uC1, uC2; uniform sampler2D uN;
  #define PI 3.14159265
  #define PI2 6.2831853
  ${SKY_FN}
  varying vec2 vQ; varying vec4 vCen; varying vec3 vM0, vM1, vM2;
  void main() {
    float sc = vCen.w, b = length(vQ);
    if (b < ${f(RSH)} * sc || b > ${f(RBB)} * sc) discard;
    float dS = ${f(RSKY)} * sc, L = 40. * sc, tE2 = uKs * sc * dS * L / (dS + L);
    vec2 beta = vQ * (1. - tE2 / (b * b));                                  // inverse lens map: both images, exact
    mat3 rt = mat3(vM0, vM1, vM2);
    vec3 dl = normalize(rt * normalize(vec3(vCen.xy + beta, vCen.z))), cl = -(rt * vCen.xyz) / (sc * sc);
    float bb = dot(cl, dl), cc = dot(cl, cl) - ${f(RSKY * RSKY)}, lam = -bb + sqrt(max(bb * bb - cc, 0.));
    vec3 col = skyCol(normalize(cl + lam * dl)) * (1. - smoothstep(.7, 1., b / (${f(RBB)} * sc)));
    float x = b / (${f(RSH)} * sc);
    col *= smoothstep(1., 1.06, x);                                         // a clean dark edge under the photon ring
    gl_FragColor = vec4(col * uMaster, 1.);
  }`;

// ---------------------------------------------------------------------------------------------- stars (lensed into an Einstein ring)
const STAR_V = /* glsl */`${COMMON}
  attribute vec2 aS;                          // size, random
  varying vec3 vC; varying float vI;
  void main() {
    float m; vec3 vp; gl_Position = lensPos(position, uKs, m, vp);
    float tw = .7 + .3 * sin(uT * (1.5 + 3. * aS.y) + aS.y * 70.);
    vec3 temp = aS.y < .3 ? vec3(.65, .78, 1.) : aS.y < .75 ? vec3(1., .96, .9) : aS.y < .93 ? vec3(1., .78, .5) : vec3(1., .55, .4);
    vC = mix(temp, uC2, .2);
    vI = (.2 + .8 * aS.x) * tw * m * uMaster * .9;
    gl_PointSize = clamp((1. + 2.6 * aS.x) * (.7 + .3 * min(m, 3.)) * uPx / 700., 1., 7.);
  }`;
const STAR_F = /* glsl */`
  varying vec3 vC; varying float vI;
  void main() { vec2 d = gl_PointCoord - .5; float r2 = dot(d, d) * 4.; if (r2 > 1.) discard;
    gl_FragColor = vec4(vC * vI * (exp(-r2 * 7.) + .15 * exp(-r2 * 1.5) - .05), 1.); }`;

// ---------------------------------------------------------------------------------------------- the drop's shockwave ring
const SHOCK_V = /* glsl */`${COMMON}
  attribute vec4 aW;                          // angle, random, radial jitter, height jitter
  uniform float uShR, uShA;
  varying vec3 vC; varying float vI;
  void main() {
    float r = uShR * (1. + .03 * aW.z) + aW.z * .35;
    vec3 P = vec3(r * cos(aW.x), r * sin(aW.x), aW.w * (.15 + .02 * uShR));
    float m; vec3 vp; gl_Position = lensPos(P, uK, m, vp);
    vC = mix(vec3(1.), uC1, .45);
    vI = uShA * (.5 + .5 * aW.y) * m * uMaster * 2.;
    float dist = max(-vp.z, .05); vI *= smoothstep(.3, 2.5, dist);
    gl_PointSize = clamp(.08 * uPx / dist, 1.3, 18.);
  }`;

// ---------------------------------------------------------------------------------------------- the photon ring (a camera-facing billboard)
const RING_V = /* glsl */`${COMMON}
  varying vec2 vQ; varying vec3 vAx;
  void main() {
    vec3 c = (modelViewMatrix * vec4(0., 0., 0., 1.)).xyz; float sc = length(modelMatrix[0].xyz);
    vQ = position.xy * 1.6;
    vAx = normalize(mat3(modelViewMatrix) * vec3(0., 0., 1.));
    gl_Position = c.z < -.2 * sc ? projectionMatrix * vec4(c + vec3(vQ * ${f(RSH)} * sc, 0.), 1.) : vec4(0., 0., 2., 1.);
  }`;
const RING_F = /* glsl */`
  uniform float uMaster, uRing, uFlash, uTint, uT; uniform vec3 uC0; uniform sampler2D uN;
  varying vec2 vQ; varying vec3 vAx;
  void main() {
    float p = length(vQ), aa = max(.004, fwidth(p) * 1.1);
    if (p > 1.6 || p < .9) discard;
    vec2 d = vQ / max(p, 1e-4);
    float vz = vAx.x * d.y - vAx.y * d.x, beam = clamp(1. + .6 * vz, .3, 2.1);
    float x1 = p - 1.012, x2 = p - 1.035;
    float n = texture2D(uN, vec2(atan(d.y, d.x) / 6.2831853 * 6. + uT * .05, uT * .07)).b;
    float I = exp(-x1 * x1 / (aa * aa)) * 1.15 + exp(-x2 * x2 / (aa * aa * .5)) * .45 + exp(-x1 * x1 / .0025) * .22;
    I += step(0., x1) * exp(-x1 * 9.) * .1;
    I *= step(.985, p) * beam * uRing * (.85 + .3 * n) * (1. + 2. * uFlash);
    vec3 c = mix(mix(vec3(1., .86, .62), uC0, uTint * .7), vec3(1.), clamp(uFlash + uRing * .15, 0., .8));
    gl_FragColor = vec4(c * I * uMaster, 1.);
  }`;

const blend = { blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, toneMapped: false };
const rnd = (a, b) => a + Math.random() * (b - a);
const f32 = (a, n) => new THREE.Float32BufferAttribute(a, n);

// a tileable procedural noise texture: R = turbulence fbm, G = domain-warped ridged filaments, B = fine fbm, A = clumps
function noiseTexture(N = 256) {
  let seed = 90127; const rr = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const oct = (P0, n) => Array.from({ length: n }, (_, o) => { const P = P0 << o, a = new Float32Array(P * P); for (let i = 0; i < a.length; i++) a[i] = rr(); return { P, a }; });
  const vn = (a, P, x, y) => {
    x = ((x % P) + P) % P; y = ((y % P) + P) % P;
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, x1 = (xi + 1) % P, y1 = (yi + 1) % P;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a00 = a[yi * P + xi], a10 = a[yi * P + x1], a01 = a[y1 * P + xi], a11 = a[y1 * P + x1];
    return a00 + (a10 - a00) * u + (a01 - a00) * v + (a00 - a10 - a01 + a11) * u * v;
  };
  const fbm = (L, x, y, ridged) => { let s = 0, w = 1, ws = 0; for (const { P, a } of L) { let v = vn(a, P, x * P, y * P); if (ridged) v = (1 - Math.abs(2 * v - 1)) ** 2; s += v * w; ws += w; w *= .55; } return s / ws; };
  const LA = oct(4, 5), W1 = oct(4, 3), W2 = oct(4, 3), LG = oct(4, 5), LB = oct(16, 4), LC = oct(8, 3);
  const ch = [0, 1, 2, 3].map(() => new Float32Array(N * N));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N, k = j * N + i, wx = fbm(W1, u, v) - .5, wy = fbm(W2, u, v) - .5;
    ch[0][k] = fbm(LA, u + .15 * wy, v + .15 * wx); ch[1][k] = fbm(LG, u + .4 * wx, v + .4 * wy, true);
    ch[2][k] = fbm(LB, u, v); ch[3][k] = fbm(LC, u + .25 * wy, v + .25 * wx);
  }
  const data = new Uint8Array(N * N * 4);
  ch.forEach((c, n) => { let lo = 1, hi = 0; for (const x of c) { lo = Math.min(lo, x); hi = Math.max(hi, x); } for (let k = 0; k < c.length; k++) data[k * 4 + n] = Math.round(255 * (c[k] - lo) / (hi - lo)); });
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true; return t;
}
// an indexed (nu+1) x (nv+1) grid, attribute name -> fn(u, v) -> array
function grid(nu, nv, attrs, layers = [0]) {
  const nV = (nu + 1) * (nv + 1), g = new THREE.BufferGeometry(), idx = [];
  const bufs = {}; for (const k in attrs) bufs[k] = [];
  layers.forEach((L, li) => {
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) for (const k in attrs) bufs[k].push(...attrs[k](i / nu, j / nv, L));
    const o = li * nV;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  });
  for (const k in attrs) g.setAttribute(k, f32(bufs[k], attrs[k](0, 0, layers[0]).length));
  g.setAttribute('position', f32(new Float32Array(nV * layers.length * 3), 3));
  g.setIndex(new THREE.Uint32BufferAttribute(idx, 1)); return g;
}

export class BlackHole extends World {
  static ownDrop = true;   // stages its own drop flash: the director's global drop flash is kept light
  static title = 'BLACK HOLE'; static flavors = { psy: 1.4, techno: 1.1, peak: 1.3 }; static calm = 0.5;
  constructor(s) {
    super(s);
    const U = this.U = {
      uT: { value: 0 }, uMaster: { value: 1 }, uBright: { value: 1 }, uPx: { value: 700 }, uK: { value: 1.6 }, uKs: { value: .5 }, uSec: { value: 0 },
      uSuck: { value: 0 }, uTwist: { value: 0 }, uBreath: { value: 0 }, uTint: { value: .4 }, uFlash: { value: 0 },
      uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() },
      uOrb: { value: 0 }, uThick: { value: 1 }, uTrail: { value: .12 }, uHat: { value: 0 }, uBass: { value: 0 }, uSp: { value: new Array(NB).fill(0) },
      uFl: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(8, 0, 0, -99)) }, uFlA: { value: new THREE.Vector4() },
      uSn: { value: new THREE.Vector4(-99, -99, -99, -99) }, uSnA: { value: new THREE.Vector4() },
      uJet: { value: .6 }, uJetL: { value: 12 }, uJetFlow: { value: 0 }, uKnV: { value: 14 }, uKn: { value: new THREE.Vector4(-99, -99, -99, -99) }, uKnA: { value: new THREE.Vector4() },
      uFlow: { value: 0 }, uShR: { value: 0 }, uShA: { value: 0 }, uRing: { value: 1 }, uSkyB: { value: 1 },
      uN: { value: noiseTexture() },
      uGc: { value: new THREE.Vector3(CD, 0, 0) }, uGr: { value: CR * 2.2 }, uGcol: { value: new THREE.Color(.35, .5, 1) },
    };
    const US = { ...U, uSec: { value: 1 } };            // the secondary images: same uniforms, the other lens solution
    const mat = (v, f, u = U, defines = {}, extra = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: v, fragmentShader: f, defines, ...blend, ...extra });
    const add = (o, parent = this.group) => { o.frustumCulled = false; parent.add(o); return o; };
    const half = (g, n) => { const h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); if (g.index) h.setIndex(g.index); h.setDrawRange(0, n); return h; };
    const both = THREE.DoubleSide;
    this.sky = [];
    // the sky: galaxy band + nebulae on a sphere, and lensed per pixel round the hole
    const skyS = add(new THREE.Mesh(new THREE.SphereGeometry(RSKY, 96, 48), mat(SKYS_V, SKYS_F, U, {}, { side: THREE.BackSide })));
    const skyL = add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat(SKYL_V, SKYL_F)));
    skyS.renderOrder = -3; skyL.renderOrder = -3; this.sky.push(skyS, skyL);
    // stars
    const sp = [], ss = [];
    for (let i = 0; i < NST; i++) {
      const v = [gauss(), gauss(), gauss()], l = Math.hypot(...v) || 1, R = rnd(150, 260);
      sp.push(v[0] / l * R, v[1] / l * R, v[2] / l * R); ss.push(Math.random() ** 4, Math.random());
    }
    const gS = new THREE.BufferGeometry(); gS.setAttribute('position', f32(sp, 3)); gS.setAttribute('aS', f32(ss, 2));
    this.sky.push(add(new THREE.Points(gS, mat(STAR_V, STAR_F))), add(new THREE.Points(half(gS, NST >> 1), mat(STAR_V, STAR_F, US))));
    // infalling streams
    const ip = [], ii = [], ix = [], NSTR = 6;
    for (let i = 0; i < NI; i++) {
      const st = i % NSTR;
      ii.push(st / NSTR * TAU + .4 * Math.sin(st * 2.3), Math.random(), Math.random(), (st % 2 ? 1 : -1) * (.5 + .5 * ((st * 7) % 3) / 2));
      ix.push(gauss() * .5, gauss() * .5, gauss() * .3); ip.push(0, 0, 0);
    }
    const gI = new THREE.BufferGeometry(); gI.setAttribute('position', f32(ip, 3)); gI.setAttribute('aI', f32(ii, 4)); gI.setAttribute('aX', f32(ix, 3));
    add(new THREE.Points(gI, mat(INF_V, PT_F)));
    // the companion star + its stream (a slowly orbiting binary frame)
    this.bin = new THREE.Group(); this.group.add(this.bin);
    const gT = grid(SA, SL, { aT: (u, v) => [v, u * TAU] });
    add(new THREE.Mesh(gT, mat(STUBE_V, STUBE_F, U, {}, { side: both })), this.bin);
    const spa = []; for (let i = 0; i < NSP; i++) spa.push(Math.random(), Math.random(), Math.random() * TAU, Math.sqrt(Math.random()));
    const gSP = new THREE.BufferGeometry(); gSP.setAttribute('position', f32(new Float32Array(NSP * 3), 3)); gSP.setAttribute('aI', f32(spa, 4));
    add(new THREE.Points(gSP, mat(SPT_V, PT_F)), this.bin);
    add(new THREE.Mesh(new THREE.SphereGeometry(1, 72, 48), mat(COMP_V, COMP_F)), this.bin);
    add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat(GLOW_V, GLOW_F)), this.bin);
    // the disk: two gas sheets (+ the secondary image of one), points + streaks
    const gG = grid(DA, DR, { aG: (u, v, L) => [RPL + (ROUT - RPL) * v ** 1.8, u * TAU, L, ((u * 997.13 + v * 131.7) % 1)] }, [1, -1]);
    const nIdx = DA * DR * 6;
    add(new THREE.Mesh(gG, mat(SURF_V, SURF_F, U, {}, { side: both })));
    add(new THREE.Mesh(half(gG, nIdx), mat(SURF_V, SURF_F, US, {}, { side: both })));
    const disk = (n, streak) => {
      const v = streak ? 2 : 1, d = new Float32Array(n * v * 4), e = new Float32Array(n * v);
      for (let i = 0; i < n; i++) {
        const r = RIN + (ROUT - RIN) * Math.random() ** 2.5, ph = Math.random() * TAU, h = gauss() * .7, q = Math.random();
        for (let j = 0; j < v; j++) { d.set([r, ph, h, q], (i * v + j) * 4); e[i * v + j] = j; }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', f32(new Float32Array(n * v * 3), 3));
      g.setAttribute('aD', new THREE.BufferAttribute(d, 4)); g.setAttribute('aE', new THREE.BufferAttribute(e, 1)); return g;
    };
    const gD = disk(ND, false), gL = disk(NS, true);
    add(new THREE.LineSegments(gL, mat(DISK_V, LN_F, U, { STREAK: 1 })));
    add(new THREE.Points(gD, mat(DISK_V, PT_F)));
    add(new THREE.LineSegments(half(gL, NS), mat(DISK_V, LN_F, US, { STREAK: 1 })));
    add(new THREE.Points(half(gD, ND >> 1), mat(DISK_V, PT_F, US)));
    // jets: two helical sheaths + particles
    const gJT = grid(JA, JL, { aT: (u, v, L) => [v, u * TAU, L, ((u * 71.3 + v * 13.1) % 1)] }, [1, -1]);
    add(new THREE.Mesh(gJT, mat(JTUBE_V, JTUBE_F, U, {}, { side: both })));
    const jp = [], ja = [];
    for (let i = 0; i < NJ; i++) { jp.push(0, 0, 0); ja.push(Math.random(), (i % 3) / 3 * TAU + gauss() * .25, Math.random(), i % 2 ? 1 : -1); }
    const gJ = new THREE.BufferGeometry(); gJ.setAttribute('position', f32(jp, 3)); gJ.setAttribute('aJ', f32(ja, 4));
    add(new THREE.Points(gJ, mat(JET_V, PT_F)));
    add(new THREE.Points(half(gJ, NJ >> 1), mat(JET_V, PT_F, US)));
    // shockwave
    const wp = [], wa = [];
    for (let i = 0; i < NSH; i++) { wp.push(0, 0, 0); wa.push(Math.random() * TAU, Math.random(), gauss(), gauss()); }
    const gW = new THREE.BufferGeometry(); gW.setAttribute('position', f32(wp, 3)); gW.setAttribute('aW', f32(wa, 4));
    this.shock = [add(new THREE.Points(gW, mat(SHOCK_V, PT_F))), add(new THREE.Points(half(gW, NSH >> 1), mat(SHOCK_V, PT_F, US)))];
    // photon ring
    add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat(RING_V, RING_F))).renderOrder = 2;
    // state
    this.kk = 0; this.sn = 0; this.fi = 0; this.si = 0; this.ki = 0; this.bass = 0; this.hatS = 0; this.e = .5; this.br = 1;
    this.flow = 0; this.jflow = 0; this.jetL = 10; this.dropSeen = -999; this.tDrop = -99; this.lastB = null; this.spec = new Float32Array(NB);
  }

  setMaster(m) { super.setMaster(m); this.U.uMaster.value = m; }
  vary() { super.vary(); }

  flare(now, r, a, amp) {                              // tag a hot clump at (r, a) in the disk's own frame
    const U = this.U, i = this.fi++ % 4;
    U.uFl.value[i].set(r, a, U.uOrb.value, now); U.uFlA.value.setComponent(i, amp);
  }
  wave(now, amp) { const i = this.si++ % 4; this.U.uSn.value.setComponent(i, now); this.U.uSnA.value.setComponent(i, amp); }
  knot(now, amp) { const i = this.ki++ % 4; this.U.uKn.value.setComponent(i, now); this.U.uKnA.value.setComponent(i, amp); }

  update(F, D, now) {
    const U = this.U, B = D.B, dt = clamp(D.dt || 1 / 60, 0, .1), L = D.pal.list(now), mode = NV !== null ? +NV % 4 : this.variant % 4;
    const g = (tau) => 1 - Math.exp(-dt / tau), bd = F.state === 'breakdown', build = F.state === 'build' ? F.build : 0;
    const dB = this.lastB === null ? 0 : clamp(B - this.lastB, 0, 1); this.lastB = B;
    this.e += (F.energy - this.e) * g(.4); this.bass += ((F.bass || 0) - this.bass) * g(.06); this.hatS += (F.hat_env - this.hatS) * g(.04);
    const lastDrop = D.CH ? D.CH.lastDropB : -999, ed = B - lastDrop, hype = ed >= 0 && ed < 32 ? Math.exp(-ed / 10) : 0;
    // drop: the massive flare
    if (lastDrop > this.dropSeen && ed >= 0 && ed < 1) {
      this.dropSeen = lastDrop; this.tDrop = now;
      const din = mode === 2 ? .4 : 1;                     // inside the disk plane the flares + wave surround the camera: gentler
      for (let k = 0; k < 4; k++) this.flare(now, RIN + 1.2 + k * 1.6, k / 4 * TAU + Math.random(), 1.5 * din);
      this.wave(now, 1.8 * (mode === 2 ? .45 : 1)); this.knot(now, 3);
    }
    const td = now - this.tDrop, flash = (td >= 0 && td < 4 ? .55 * Math.exp(-td * 3) : 0) * (mode === 2 ? .35 : 1);   // a short, capped white-hot peak; inside the disk (the whole view is disk) much less
    // disk spin: beat-locked, faster in builds / after drops, slow in breakdowns
    U.uOrb.value += dB * (1.35 + 1.6 * build + 1.4 * hype + .4 * this.e) * (bd ? .45 : 1);
    U.uTrail.value = (bd ? .1 : .16) + .25 * build + .2 * hype;
    // kick: a hot clump in the disk + a knot up the jets
    if (F.kick_env > .55 && this.kk <= .55) {
      const a = (.7 + .6 * clamp(F.kick_env)) * (bd ? .5 : 1);
      this.flare(now, rnd(RIN + .6, RIN + 6), Math.random() * TAU, a * 1.4); this.knot(now, a);
    }
    this.kk = F.kick_env;
    if (F.snare_env > .5 && this.sn <= .5) this.wave(now, bd ? .5 : 1);
    this.sn = F.snare_env;
    // spectrum -> radial bands (bass inner, highs outer)
    for (let b = 0; b < NB; b++) {
      let v = 0; const lo = Math.floor(b * SPEC_N / NB), hi = Math.floor((b + 1) * SPEC_N / NB);
      for (let i = lo; i < hi; i++) v += F.spectrum[i]; v = clamp(v / (hi - lo) * (1 + b / 8));
      this.spec[b] += (v - this.spec[b]) * g(v > this.spec[b] ? .03 : .15); U.uSp.value[b] = this.spec[b];
    }
    // jets
    const jetT = (bd ? 5 : 9) + 8 * this.e + 6 * build + 34 * hype + 10 * flash;
    this.jetL += (jetT - this.jetL) * g(jetT > this.jetL ? .12 : 1.2);
    this.jflow += dt * (.25 + .35 * this.e + .8 * hype);
    U.uJetL.value = this.jetL; U.uJetFlow.value = this.jflow;
    U.uJet.value = (bd ? .25 : .55) + .5 * this.e + .9 * F.kick_env * (bd ? .3 : 1) + 1.2 * hype + 2 * flash;
    U.uKnV.value = 12 + 14 * hype;
    // infall + shockwave
    this.flow += dt * (.03 + .05 * this.e + .12 * build + .08 * hype) * (bd ? .5 : 1);
    U.uFlow.value = this.flow;
    U.uShR.value = td >= 0 && td < 6 ? RIN + td * 13 : 0; U.uShA.value = (td >= 0 && td < 6 ? Math.exp(-td * .6) * (1 - td / 6) : 0) * (mode === 2 ? .5 : 1);   // the ring sweeps through the camera in the inside view
    for (const s of this.shock) s.visible = U.uShA.value > 0;
    // brightness / thickness / lensing
    const brT = (bd ? .5 : 1) * (.7 + .4 * this.e) + .4 * hype;
    this.br += (brT - this.br) * g(.3);
    U.uT.value = now; U.uBright.value = this.br; U.uFlash.value = flash; U.uBass.value = this.bass; U.uHat.value = clamp(this.hatS * 1.3);
    U.uThick.value = (bd ? .55 : 1) * (.7 + 1.1 * this.bass) + 1.2 * flash;
    U.uK.value = 2.6 * (1 + .45 * build + .2 * hype); U.uKs.value = .55 * (1 + 1.6 * build + .4 * hype);
    U.uRing.value = (bd ? .6 : .9) + 1.6 * build + .35 * F.kick_env + .6 * hype;
    U.uSkyB.value = (bd ? .8 : 1) * (1 - .4 * flash) * .13;
    U.uC0.value.setRGB(...D.pal.at(.05 + now * .006, now, L)); U.uC1.value.setRGB(...D.pal.at(.5 + now * .006, now, L)); U.uC2.value.setRGB(...D.pal.at(.8 + now * .006, now, L));
    U.uGcol.value.setRGB(.25 + .3 * U.uC2.value.r, .45 + .3 * U.uC2.value.g, 1).multiplyScalar(.8 + .6 * flash);
    U.uTint.value = .22;
    const z = this.pz;
    if (z && z.on) { U.uSuck.value = z.suck; U.uTwist.value = z.twist; U.uBreath.value = z.hist ? clamp(z.hist[z.idx] * z.gain * 4, -1, 1.5) : 0; }
    else { U.uSuck.value = 0; U.uTwist.value = 0; U.uBreath.value = 0; }
    U.uThick.value *= 1 + .6 * Math.max(0, U.uBreath.value);
    // the binary: the companion slowly orbits (one turn per 64 bars)
    this.bin.rotation.z = .6 + TAU * B / 256;
    // a VR satellite (moved / scaled group): no sky / companion of its own
    const sat = this.group.scale.x !== 1 || this.group.position.lengthSq() > 1e-6;
    for (const s of this.sky) s.visible = !sat;
    this.bin.visible = !sat;
    // camera
    if (mode === 0) this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 30, el: [.2, .12], lens: 22, roll: .3, R: 14 };
    else if (mode === 1) this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 34, el: [.035, .05], lens: 24, roll: .25, R: 14 };
    else if (mode === 2) this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 11, el: [.03, .06], lens: 13, roll: .5, R: 14 };
    else this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 30, el: [1.2, .12], lens: 20, roll: .3, R: 14 };
  }
}

export const WORLDS_BLACKHOLE = [BlackHole];
