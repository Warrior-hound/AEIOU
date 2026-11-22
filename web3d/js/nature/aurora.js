// AEIOU 3D - nature worlds: AURORA (high definition). An arctic night by a mirror lake: the northern lights all around.
// The sky: curtains of aurora (smooth folding ribbons; fine vertical rays, ray bundles and bright knots drawn per pixel and
// anti-aliased; a sharp bright green hem with a thin pink fringe under it, red / purple glow fading out above), pulsating
// patches, a corona overhead, a dense starfield (stars clustered along a Milky Way with dust lanes), shooting stars.
// The land: a big lake (a true mirror: every curtain, star, mountain, tree and the cabin is reflected through it, the
// reflections shimmer with the ripples; a rim of cracked ice along the shores), snowy banks with sparkling snow, a forest
// of snow-laden spruces (whorls of drooping boughs, snow on every tier), an island, a log cabin with warm windows and a
// smoking chimney, snowy foothills and a ring of ridged mountains (rock ribs on the steep faces) fading into the night.
// The aurora lights the land: snow, trees and mountains glow with its colour (and with every pulse of it).
//
// Everything is built once and animated on the GPU from uniforms; update() only does the music logic (< .2 ms).
// Music: travelling fold waves locked to the beat clock / kick = a bright pulse racing along each curtain + a ripple ring
//        running over the lake (the reflections wobble with it) + the land flickers with the aurora's light /
//        curtain height = the spectrum (each curtain is a living spectrum analyser) / hats = ray flicker + stars twinkle
//        + snow sparkle / snare = a shooting star / bass = pulsating patches (sky + curtains), the lake shivers, the
//        spruces sway / build = brighter + rays swirl into a corona overhead / drop = substorm (brightness explosion, fast
//        motion, pink lower fringe, a meteor shower, a big ripple from the lake's centre) / breakdown = faint slow drifting
//        veils / pressure = the curtains are pushed out / sucked in.
// Variants: 0 GREAT CURTAIN (one huge folded curtain + a faint far one), 1 ARCS (5 parallel bowed arcs across the sky),
//           2 CORONA (spiral curtains overhead, the camera lies beneath looking up), 3 RING (curtains all around you).
import * as THREE from 'three';
import { TAU, clamp } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';

const Q = new URLSearchParams(location.search);
const LO = Q.has('alo');                 // test hook: ?alo = low-res (software renderers)
const AV = Q.has('av') && !isNaN(+Q.get('av')) ? +Q.get('av') : null;   // test hook: ?av=2 forces a variant
const NC = 6;                            // curtain slots
const NU = LO ? 240 : 520, NV = LO ? 12 : 22;   // ribbon grid per curtain (the rays are drawn per pixel)
const MU = 220, MV = 9;                  // mirrored ribbons (seen through the ripples)
const NSTAR = 7000, NSNOW = 1400, NSMOKE = 40;
const SKY_R = 210, STAR_R = 190, LAND_R = 178;
const ISL = [-11, 12.5], ISR = 3.4;      // the island
const CAB_A = 2.3;                       // the cabin's bearing
const GAL = [.45, -.62, .64];            // the Milky Way's pole

// ---------------------------------------------------------------- the land (CPU: heights for the meshes, tree placement)
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hh = (i, j) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const vnoise = (x, y) => {
  const i = Math.floor(x), j = Math.floor(y); let fx = x - i, fy = y - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hh(i, j), b = hh(i + 1, j), c = hh(i, j + 1), d = hh(i + 1, j + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
};
const fbm = (x, y, o = 4) => { let s = 0, a = .5, n = 0; for (let k = 0; k < o; k++) { s += a * vnoise(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; a *= .5; } return s / n; };
const ridged = (x, y, o = 5) => {
  let s = 0, a = .5, n = 0, w = 1;
  for (let k = 0; k < o; k++) { let v = 1 - Math.abs(2 * vnoise(x, y) - 1); v *= v; s += a * v * w; w = Math.min(1, v * 1.8); n += a; x = x * 2.1 + 5.3; y = y * 2.1 - 3.1; a *= .5; }
  return s / n;
};
const shoreR = (a) => 27.5 + 2.4 * Math.sin(3 * a + .7) + 1.3 * Math.sin(5 * a + 2.1) + .7 * Math.sin(9 * a + .3) + .35 * Math.sin(17 * a + 1.1);
function Hbase(x, y) {
  const r = Math.hypot(x, y), a = Math.atan2(y, x), d = r - shoreR(a);
  let h;
  if (d < 0) h = d * .5;
  else {
    h = sstep(0, 5, d) * (.45 + 1.1 * fbm(x * .09, y * .09, 3)) + .03 * d;                     // the snowy bank
    h += sstep(6, 30, d) * 5 * (fbm(x * .035 + 5, y * .035 - 3, 4) - .25);                      // rolling forest hills
  }
  const m = sstep(48, 88, r);                                                                    // the mountain ring
  if (m > 0) {
    const big = .5 + .8 * fbm(Math.cos(a) * 1.6 + 9, Math.sin(a) * 1.6, 3);
    h += m * (4 + 30 * Math.pow(ridged(x * .017 + 3, y * .017 - 7, 6), 1.6) * big);
  }
  const far = sstep(112, 165, r); if (far > 0) h += far * (16 + 34 * ridged(x * .011 - 4, y * .011 + 2, 5));
  const di = Math.hypot(x - ISL[0], y - ISL[1]);
  if (di < ISR + 1.5) h = Math.max(h, 1.7 * (1 - (di / ISR) ** 2) * (.7 + .5 * fbm(x * .4, y * .4, 2)) - .25);
  return h;
}
const CAB = (() => { const r = shoreR(CAB_A) + 6.5; return [Math.cos(CAB_A) * r, Math.sin(CAB_A) * r]; })();
const CAB_H = Hbase(CAB[0], CAB[1]) + .02;
function H(x, y) {
  const h = Hbase(x, y), dc = Math.hypot(x - CAB[0], y - CAB[1]);
  return dc < 8 ? CAB_H + (h - CAB_H) * sstep(4.5, 8, dc) : h;
}
const Hn = (x, y, e = .35) => { const hx = (H(x + e, y) - H(x - e, y)) / (2 * e), hy = (H(x, y + e) - H(x, y - e)) / (2 * e), l = Math.hypot(hx, hy, 1); return [-hx / l, -hy / l, 1 / l]; };

// ---------------------------------------------------------------- GLSL
const COMMON = /* glsl */`
  uniform float uT, uPh, uB, uMode, uCount, uCorona, uSub, uHat, uEnergy, uMaster, uBright, uSpin, uBeatAmp, uShim, uTint;
  uniform float uFlash, uPulse, uSuck, uClipR, uWave, uRipV, uVeil, uSway, uWin, uMirror;
  uniform float uSpec[${SPEC_N}];
  uniform vec4 uKickB, uKickA;
  uniform vec3 uC0, uC1, uC2, uAurL, uAurP, uAmb, uCabP, uCabN, uCabL, uHaze;
  uniform vec4 uRip[6];
  #define PI2 6.2831853
  float hsh(float n) {
    uint x = uint(int(n) + 1000000) * 747796405u + 2891336453u;
    x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u; x = (x >> 22u) ^ x;
    return float(x) / 4294967295.0;
  }
  float vn2(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    float a = hsh(i.x + i.y * 571.), b = hsh(i.x + 1. + i.y * 571.), c = hsh(i.x + (i.y + 1.) * 571.), d = hsh(i.x + 1. + (i.y + 1.) * 571.);
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm2(vec2 p) { float s = 0., a = .5; for (int k = 0; k < 4; k++) { s += a * vn2(p); p = p * 2.03 + vec2(17.1, -9.7); a *= .5; } return s / .9375; }
  float vn3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    float n = i.x + i.y * 311. + i.z * 7919.;
    return mix(mix(mix(hsh(n), hsh(n + 1.), f.x), mix(hsh(n + 311.), hsh(n + 312.), f.x), f.y),
               mix(mix(hsh(n + 7919.), hsh(n + 7920.), f.x), mix(hsh(n + 8230.), hsh(n + 8231.), f.x), f.y), f.z);
  }
  float fbm3(vec3 p) { float s = 0., a = .5; for (int k = 0; k < 4; k++) { s += a * vn3(p); p = p * 2.07 + vec3(5.1, -3.7, 9.3); a *= .5; } return s / .9375; }
  float shoreR(float a) { return 27.5 + 2.4 * sin(3. * a + .7) + 1.3 * sin(5. * a + 2.1) + .7 * sin(9. * a + .3) + .35 * sin(17. * a + 1.1); }
  float shoreD(vec2 p) { return min(shoreR(atan(p.y, p.x)) - length(p), length(p - vec2(${ISL[0].toFixed(2)}, ${ISL[1].toFixed(2)})) - ${(ISR * .93).toFixed(2)}); }   // > 0: open water
  float iceAt(vec2 p) { return 1. - smoothstep(.05, .5 + 1.7 * vn2(p * .23), shoreD(p)); }
  // the lake's surface: xy = slope (gentle waves, the bass shivers them, + the kick rings), z = ring brightness
  vec3 ripAll(vec2 p) {
    vec2 s = uWave * (vec2(.8, .25) * cos(dot(p, vec2(.9, .3)) + uT * 1.1) + vec2(-.2, .6) * cos(dot(p, vec2(-.3, .85)) + uT * .9)
      + vec2(.5, -.45) * .5 * cos(dot(p, vec2(1.9, -1.7)) + uT * 1.9) + vec2(.3, .3) * .3 * cos(dot(p, vec2(3.1, 2.7)) + uT * 2.6));
    float br = 0.;
    for (int k = 0; k < 6; k++) {
      vec4 R = uRip[k]; float e = uB - R.z; if (e < 0. || e > 8.) continue;
      vec2 d = p - R.xy; float r = length(d) + 1e-3, x = r - e * uRipV;
      float env = R.w * exp(-x * x / (.5 + .5 * e)) * exp(-e * .4) * smoothstep(0., .6, r);
      s += d / r * env * sin(x * 4.) * .012;
      br += env * (.5 + .5 * cos(x * 4.));
    }
    return vec3(s, br);
  }
  // light on the land: starlight + the aurora (a broad light above the lake) + the cabin's warm windows
  vec3 landLight(vec3 p, vec3 n) {
    vec3 L = uAurP - p; float d = length(L); L /= d;
    vec3 c = uAmb * (.55 + .45 * n.z) + uAurL * (max(dot(n, L), 0.) * .75 + .25 * (.5 + .5 * n.z)) / (1. + d * d / 2200.);
    vec3 cl = uCabP - p; float cd = length(cl) + .01; cl /= cd;
    float win = max(dot(-cl, uCabN), 0.);
    return c + uCabL * max(dot(n, cl), 0.) * (.15 + 1.6 * win * win * win) / (1. + cd * cd / 5.);
  }
`;
const VCOM = /* glsl */`
  vec3 camL() { return (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; }
  // reflect a point in the lake (z = 0): the line from the eye crosses the surface at X; its slope tilts the image
  vec3 mirrorP(vec3 p, vec3 cL, out vec2 X) {
    vec3 m = vec3(p.xy, -p.z);
    if (cL.z < .05) { X = p.xy; return m; }
    float t = cL.z / (cL.z - m.z); vec3 x = cL + t * (m - cL); X = x.xy;
    m.xy += 2. * ripAll(X).xy * min(length(m - x), 10.);
    return m;
  }
  float reflK(vec3 cL, vec3 m, vec2 X) { vec3 d = normalize(m - cL); return mix(.36, .9, pow(1. - abs(d.z), 3.)) * (1. - .85 * iceAt(X)); }
`;

// ---- the aurora curtains
const AUR = /* glsl */`
  vec2 basePath(float c, float u) {
    vec2 q;
    if (uMode < .5) {
      if (c < .5) q = vec2((u - .5) * 54., 6.5 * sin(u * 5. + .4) - 1.5);
      else q = vec2((u - .5) * 44., 11. + 3.5 * sin(u * 4. + 2.));
    } else if (uMode < 1.5) {
      float x = (u - .5) * 52.;
      q = vec2(x, -13. + c * 6.5 + 2.2 * sin(u * 3. + c * 1.7) - x * x / 110.);
    } else if (uMode < 2.5) {
      float th = c / uCount * PI2 + u * 2.4 + uSpin * .5, r = 2.5 + u * 22.;
      q = r * vec2(cos(th), sin(th));
    } else {
      float th = u * PI2, r = 13.5 + c * 4.5 + 1.8 * sin(3. * th + c * 2.);
      q = r * vec2(cos(th), sin(th));
    }
    return q * 1.3;
  }
  // per curtain: x = bottom z, y = height, z = fold amplitude, w = brightness
  vec4 curtainInfo(float c) {
    if (uMode < .5) return c < .5 ? vec4(3., 15., 3.0, 1.) : vec4(5.5, 10., 2.2, .55);
    if (uMode < 1.5) return vec4(3. + c * .9, 9. + 1.5 * mod(c * 3., 4.), 1.6, .8 - .06 * c);
    if (uMode < 2.5) return vec4(10. + c * .4, 8.5, 1.3, .8);
    return vec4(2.5 + c * .8, 13. - c * 1.5, 2.0, 1. - .2 * c);
  }
  float specAt(float x) {
    x = clamp(x, 0., ${SPEC_N - 1}.); int i = int(floor(x)); int j = min(i + 1, ${SPEC_N - 1});
    return mix(uSpec[i], uSpec[j], fract(x));
  }
  float binOf(float c, float u) {
    if (uMode > 2.5) return abs(fract(u * 2.) - .5) * 2. * 44. + c * 1.5;
    if (uMode > 1.5) return u * 40. + c * 1.2;
    return u * 44. + c * 2.;
  }
  float pulseAt(float c, float u) {   // kick pulses racing from the centre outward (ring: around)
    float d0 = uMode > 2.5 ? abs(fract(u + c * .17) - .5) * 2. : abs(u - .5) * 2.;
    if (uMode > 1.5 && uMode < 2.5) d0 = u;
    float p = 0.;
    for (int k = 0; k < 4; k++) {
      float e = uB - uKickB[k]; if (e < 0. || e > 4.) continue;
      float d = d0 - e * (.55 + .5 * uSub);
      p += uKickA[k] * exp(-d * d / .0025) * exp(-e * .7);
    }
    return p;
  }
  float foldOf(float c, float u, float v, float A) {
    float ph = uPh, f =
        .55 * sin(PI2 * 3. * u - ph * .5 + c * 1.3)
      + .30 * sin(PI2 * 7. * u + ph * .8 + c * 2.1)
      + .13 * sin(PI2 * 17. * u - ph * 2.3 + c)
      + .22 * uBeatAmp * sin(PI2 * 5. * u - PI2 * uB)
      + (1. - v) * .07 * sin(PI2 * 41. * u - ph * 4.)
      + v * .35 * sin(PI2 * 2. * u + ph * .3 + c);
    return A * f;
  }
  vec3 auroraPos(vec3 P, out vec2 nrm, out float pulse) {
    float u = P.x, v = P.y, c = P.z;
    vec4 ci = curtainInfo(c);
    vec2 b0 = basePath(c, u), b1 = basePath(c, u + .0015);
    vec2 tg = normalize(b1 - b0); nrm = vec2(-tg.y, tg.x);
    float f = foldOf(c, u, v, ci.z);
    pulse = pulseAt(c, u);
    float s = specAt(binOf(c, u));
    float H = ci.y * 1.55 * (.38 + .95 * s + .22 * uEnergy + .12 * pulse) * (1. + .3 * uCorona + .25 * uSub);
    vec2 xy = b0 + nrm * f;
    float zb = ci.x + 7. + .6 * sin(PI2 * 2. * u + uPh * .2 + c) + 9. * smoothstep(28., 42., length(b0));   // over the forest the hem lifts
    float a = uCorona * (.25 + 1.3 * v) + (uMode > 1.5 && uMode < 2.5 ? 0. : uSpin);
    float ca = cos(a), sa = sin(a);
    xy = vec2(ca * xy.x - sa * xy.y, sa * xy.x + ca * xy.y) * (1. - .32 * uCorona * v) * (1. - .14 * uSuck);
    return vec3(xy, zb + v * H);
  }
`;
const RIB_V = /* glsl */`${COMMON}${VCOM}${AUR}
  varying vec3 vP; varying float vNdv, vPulse, vFade, vW, vRefl;
  void main() {
    vP = position;
    if (position.z >= uCount) { gl_Position = vec4(2., 2., 2., 1.); return; }
    vec2 n; float pulse;
    vec3 p = auroraPos(position, n, pulse), cL = camL();
    vRefl = 1.;
    if (uMirror > .5) { vec2 X; p = mirrorP(p, cL, X); vRefl = .85 * reflK(cL, p, X); }
    vec3 vd = cL - p; float dist = length(vd);
    vNdv = abs(dot(vec3(n, 0.), vd / dist)); vPulse = pulse; vFade = smoothstep(.5, 5., dist);
    vW = curtainInfo(position.z).w;
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.);
  }`;
const RIB_F = /* glsl */`${COMMON}
  varying vec3 vP; varying float vNdv, vPulse, vFade, vW, vRefl;
  float vn(float x, float P) { float i = floor(x), f = fract(x); return mix(hsh(mod(i, P)), hsh(mod(i + 1., P)), f * f * (3. - 2. * f)); }
  float vnp(vec2 p, float P) {   // 2D value noise, periodic in x (the ring closes without a seam)
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float i0 = mod(i.x, P), i1 = mod(i.x + 1., P);
    return mix(mix(hsh(i0 + i.y * 7717.), hsh(i1 + i.y * 7717.), f.x), mix(hsh(i0 + (i.y + 1.) * 7717.), hsh(i1 + (i.y + 1.) * 7717.), f.x), f.y);
  }
  void main() {
    float u = vP.x, v = vP.y, c = vP.z;
    float x = u * 1800. + c * 977., xs = x + uShim;
    // rays at four scales; each octave fades to its mean once it is finer than a pixel (no shimmer, no aliasing)
    float w1 = fwidth(xs);
    float o1 = mix(vn(xs, 1800.), .5, smoothstep(.3, 1., w1));
    float o2 = mix(vnp(vec2(xs * .31 + 31., v * 3.5 + c * 7. - uShim * .004), 558.), .5, smoothstep(.3, 1., w1 * .31));
    float o3 = vn(x * .07 + 7. + uShim * .03, 126.);
    float o4 = vn(x * .0045 + 3. + uPh * .03, 8.1);
    float st = .42 * o1 + .40 * o2 + .30 * o3;
    st = pow(st, 3.) * 4. * (1. - .45 * uVeil) + .3 * uVeil;
    float knot = .22 + 1.5 * o4 * o4;
    float cell = floor(xs * .31);
    float top = .5 + .5 * hsh(mod(cell, 558.) + c * 5000.);
    float flick = 1. + uHat * (1.6 * hsh(mod(cell, 558.) * 3. + floor(uT * 22.)) - .7);
    // a sharp bright hem, an exponential fade upward, each ray its own top
    float prof = smoothstep(.012, .04, v) * (exp(-v * 3.) * .95 + .15) * (1. - smoothstep(top * .72, top, v));
    float fold = clamp(.3 / (.3 + vNdv), .3, 1.);
    float puls = 1. + uPulse * step(.62, hsh(floor(u * 9. + c * 3.) * 7. + floor(uB) * 13.)) * exp(-fract(uB) * 2.5);   // pulsating patches
    float base = fold * puls * vW * vFade;
    float I = prof * (st * flick + .04) * knot * base * (1. + 2.2 * vPulse);
    vec3 g = mix(vec3(.05, 1., .28), uC0, uTint), red = mix(vec3(1., .12, .30), uC1, uTint), vi = mix(vec3(.50, .16, 1.), uC2, uTint);
    vec3 col = mix(g, mix(g, red, .75), smoothstep(.3, .66, v));
    col = mix(col, vi, smoothstep(.66, 1., v)) * I;
    col += mix(g, vec3(.75, 1., .85), .35) * I * smoothstep(.02, .05, v) * (1. - smoothstep(.05, .16, v)) * .9;   // the brilliant hem
    // the red / purple top: a softer, hardly striated glow above the green
    float upper = smoothstep(.32, .62, v) * (1. - smoothstep(.82, 1., v)) * (.55 + .45 * o3) * knot;
    col += mix(red, vi, .35) * upper * .16 * base * (1. + uSub);
    // the pink lower fringe (N2+): a thin magenta hem under the green; the substorm makes it blaze
    float fr = smoothstep(0., .01, v) * (1. - smoothstep(.014, .045, v));
    col += vec3(1., .2, .65) * fr * (st + .1) * knot * base * (.12 + 2. * uSub);
    col += vec3(.6, .9, .7) * vPulse * .35 * I;
    gl_FragColor = vec4(col * uBright * uMaster * vRefl * .25, 1.);
  }`;

// ---- the sky dome (+ its reflection in the lake: the lower half of the dome is only seen through the lake)
const SKY_V = /* glsl */`${COMMON}${VCOM}
  varying vec3 vW, vCam;
  void main() { vW = position; vCam = camL(); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const SKY_F = /* glsl */`${COMMON}
  varying vec3 vW, vCam;
  vec3 skyCol(vec3 d) {
    float e = clamp(d.z, 0., 1.);
    vec3 c = mix(vec3(.006, .012, .024), vec3(.0016, .0024, .0075), smoothstep(0., .55, e));
    c += vec3(.008, .014, .005) * exp(-pow((e - .09) / .07, 2.));                                  // airglow
    c += uAurL * .12 * (1. - smoothstep(0., .8, e));                                                 // the aurora lights the sky
    // the Milky Way: a soft band, clumpy star clouds, dark dust lanes along its core, a brighter bulge
    vec3 G = normalize(vec3(${GAL.join(', ')}));
    float b = dot(d, G);
    if (abs(b) < .4) {
      float f1 = fbm3(d * 5.), f2 = vn3(d * 11. + 3.) * .65 + vn3(d * 23.) * .35;
      float band = exp(-b * b / .028) * (.3 + .9 * f1 * f1 * 1.6);
      float lane = smoothstep(.45, .62, f2) * exp(-b * b / .005);
      vec3 cdir = normalize(cross(G, vec3(.2, .3, .9)));
      float bul = exp(-pow(length(d - cdir), 2.) / .12) * exp(-b * b / .02);
      c += (vec3(.62, .68, .80) * band * .045 + vec3(.85, .7, .55) * bul * .04) * (1. - .85 * lane);
    }
    // pulsating aurora: diffuse patches that blink with the beat (the bass drives them)
    if (uPulse > .01) { float pt = vn3(d * 3.2 + vec3(0., 0., floor(uB) * 3.7));
    c += mix(uC0, vec3(.1, 1., .4), .6) * smoothstep(.6, .82, pt) * smoothstep(.15, .5, e) * uPulse * exp(-fract(uB) * 2.2) * .03 * uBright; }
    // breakdown veils: broad faint drifting glow
    if (uVeil > .01) c += mix(vec3(.1, 1., .4), uC2, .3) * uVeil * .016 * smoothstep(.1, .7, fbm3(d * 2. + vec3(uT * .03, 0., uT * .02))) * smoothstep(.05, .4, e);
    // the corona at the zenith (build / substorm): rays converging overhead
    float az = atan(d.y, d.x) / PI2 * 40.;
    float ry = mix(hsh(mod(floor(az), 40.)), hsh(mod(floor(az) + 1., 40.)), smoothstep(0., 1., fract(az)));
    c += mix(mix(vec3(.1, 1., .4), uC0, .4), mix(vec3(.6, .2, 1.), uC2, .4), e) * uCorona * smoothstep(.5, .97, e) * (.25 + ry * ry * 1.5) * .05 * uBright;
    c += vec3(.02, .05, .035) * uFlash;
    return c;
  }
  void main() {
    if (uClipR < 1000.) discard;
    vec3 d = normalize(vW), c;
    if (d.z < 0.) {          // seen in the lake
      vec3 rd = normalize(vW - vCam);
      if (vCam.z <= 0. || rd.z >= 0.) discard;
      vec2 X = vCam.xy + rd.xy * (vCam.z / -rd.z);
      vec3 rp = ripAll(X);
      vec3 du = normalize(vec3(d.xy + 2. * rp.xy, -d.z));
      c = skyCol(du) * mix(.36, .9, pow(1. - abs(rd.z), 3.)) * (1. - .85 * iceAt(X)) * .85;
    } else c = skyCol(d);
    gl_FragColor = vec4(c * uMaster, 1.);
  }`;

// ---- stars (and their reflections) as round sprites; the bright ones with a soft halo
const STAR_V = /* glsl */`${COMMON}${VCOM}
  attribute vec4 aR;     // magnitude, colour temperature, twinkle seed, mirrored
  varying vec3 vC; varying float vI, vS;
  void main() {
    vec3 p = position, cL = camL(); float refl = 1.;
    if (aR.w > .5) { vec2 X; p = mirrorP(p, cL, X); refl = .85 * reflK(cL, p, X); }
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    float m = aR.x;
    float tw = .72 + .28 * sin(uT * (2. + 5. * aR.z) + aR.z * 80.) + uHat * 1.3 * step(.8, hsh(aR.z * 1e5 + floor(uT * 14.)));
    vI = (.10 + 1.1 * m * m * m) * tw * refl * uMaster;
    vC = mix(mix(vec3(1., .72, .45), vec3(1., .96, .9), smoothstep(0., .45, aR.y)), vec3(.7, .82, 1.), smoothstep(.55, 1., aR.y));
    vS = 1.3 + 5.5 * pow(m, 5.);
    gl_PointSize = vS; gl_Position = projectionMatrix * mv;
  }`;
const STAR_F = /* glsl */`
  varying vec3 vC; varying float vI, vS;
  void main() { float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard;
    float a = exp(-r * r * (vS > 3. ? 18. : 5.)) + (vS > 3. ? .18 * exp(-r * r * 3.) : 0.);
    gl_FragColor = vec4(vC * vI * a, 1.); }`;

// ---- shooting stars: 4 streaks (+ 4 reflected)
const MET_V = /* glsl */`${COMMON}${VCOM}
  uniform vec4 uMet[4], uMetB[4];
  attribute vec4 aM;     // slot, along the trail (0 = head), side, mirrored
  varying float vA, vS, vH;
  void main() {
    int k = int(aM.x); vec4 M = uMet[k], MB = uMetB[k];
    float age = uT - M.w;
    if (age < 0. || age > MB.y || uClipR < 1000.) { gl_Position = vec4(2., 2., 2., 1.); return; }
    vec3 S = vec3(cos(M.y) * cos(M.x), cos(M.y) * sin(M.x), sin(M.y));
    vec3 e1 = normalize(cross(vec3(0., 0., 1.), S)), e2 = cross(S, e1), T = cos(M.z) * e1 + sin(M.z) * e2;
    float hd = age * MB.x, ang = max(hd - aM.y * min(MB.z, hd + .001), 0.);
    vec3 dir = cos(ang) * S + sin(ang) * T, side = normalize(cross(dir, T));
    vec3 p = dir * ${(STAR_R * .97).toFixed(1)} + side * aM.z * .45 * (1. - .8 * aM.y), cL = camL();
    float refl = 1.;
    if (aM.w > .5) { vec2 X; p = mirrorP(p, cL, X); refl = .8 * reflK(cL, p, X); }
    vA = pow(1. - aM.y, 1.6) * smoothstep(0., .08, age) * (1. - smoothstep(MB.y * .55, MB.y, age)) * MB.w * refl * uMaster;
    vS = aM.z; vH = aM.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`;
const MET_F = /* glsl */`
  varying float vA, vS, vH;
  void main() { float a = 1. - abs(vS); gl_FragColor = vec4(mix(vec3(.45, 1., .7), vec3(1.), pow(1. - vH, 6.)) * vA * a * a * 1.3, 1.); }`;

// ---- the land: snow, ice-rimmed shores, rock ribs, distant ranges in the haze
const LAND_V = /* glsl */`${COMMON}${VCOM}
  varying vec3 vP, vN, vCam; varying float vRefl;
  void main() {
    vP = position; vN = normal; vec3 cL = camL(); vCam = cL; vec3 p = position; vRefl = 1.;
    if (uMirror > .5) { vec2 X; p = mirrorP(p, cL, X); vRefl = .85 * reflK(cL, p, X); }
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.);
  }`;
const SPARKLE = /* glsl */`
  float sparkle(vec3 p, vec3 n, float scale) {     // tiny glints in the snow that twinkle (fade out when sub-pixel)
    vec2 q = (abs(n.z) > .6 ? p.xy : p.xz + p.yy) * scale;
    vec2 cell = floor(q); float h = hsh(cell.x + cell.y * 7919.);
    float tw = step(.982, h) * pow(.5 + .5 * sin(uT * (2. + 9. * fract(h * 91.)) + h * 60.), 6.);
    vec2 f = fract(q) - .5 - (vec2(fract(h * 13.), fract(h * 29.)) - .5) * .6;
    return tw * (1. - smoothstep(.0, .2, length(f))) * (1. - smoothstep(.25, .7, fwidth(q.x)));
  }`;
const LAND_F = /* glsl */`${COMMON}${SPARKLE}
  varying vec3 vP, vN, vCam; varying float vRefl;
  void main() {
    if (vP.z < -.01 || length(vP.xy) > uClipR) discard;
    vec3 n = normalize(vN);
    float r = length(vP.xy);
    float n1 = fbm2(vP.xy * .45), n2 = vn2(vP.xy * 3.1);
    // wind-carved snow: soft drifts and sastrugi ripples (a per-pixel bump, faded with distance)
    float bd = 1. - smoothstep(15., 60., length(vP - vCam));
    if (bd > 0.) {
      vec2 q = vP.xy, e = vec2(.12, 0.);
      #define SB(p) (vn2((p) * .8) * .5 + vn2((p) * 2.4) * .22 + .12 * sin(dot((p), vec2(2.6, 1.1)) + 3. * vn2((p) * .5)))
      float b0 = SB(q), bx = SB(q + e.xy), by = SB(q + e.yx);
      n = normalize(n + vec3(b0 - bx, b0 - by, 0.) / .12 * .22 * bd * n.z);
    }
    float slope = 1. - n.z;
    float rk = vn2(vec2(vP.z * 1.4 + n1 * 3., atan(vP.y, vP.x) * 70.));
    float rock = smoothstep(.30, .46, slope + .2 * (n1 - .5) + .12 * (rk - .5));
    rock = max(rock, smoothstep(.58, .8, rk) * smoothstep(.16, .32, slope));                              // rock ribs on the steep faces
    vec3 snow = vec3(.76, .84, .95) * (.86 + .14 * n2) * (1. - .25 * smoothstep(1., 8., r - shoreR(atan(vP.y, vP.x))) * (1. - smoothstep(30., 48., r)));   // under the forest: bluer, shaded
    vec3 alb = mix(snow, vec3(.04, .042, .05) * (.5 + rk), rock);
    vec3 lt = landLight(vP, n);
    vec3 c = alb * lt;
    c += vec3(.8, .95, 1.) * sparkle(vP, n, 13.) * (1. - rock) * (.35 + 1.6 * uHat) * (.4 + 6. * dot(lt, vec3(.33)));
    float dist = length(vP - vCam);
    c = mix(c, uHaze, smoothstep(35., 240., dist) * .85);
    gl_FragColor = vec4(c * uMaster * vRefl, 1.);
  }`;

// ---- the lake's surface: an ice rim with cracks along the shores, ripple rings, glints, a faint sheen
const LAKE_V = /* glsl */`${COMMON}${VCOM}
  varying vec3 vP, vCam;
  void main() { vP = position; vCam = camL(); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const LAKE_F = /* glsl */`${COMMON}${SPARKLE}
  varying vec3 vP, vCam;
  void main() {
    vec2 p = vP.xy;
    if (length(p) > uClipR) discard;
    vec3 rp = ripAll(p);
    vec3 vd = normalize(vP - vCam); float ct = abs(vd.z);
    float ice = iceAt(p);
    // ice: frosted plates with dark cracks and bright crack edges, a dusting of snow
    float cn = vn2(p * 1.1 + 3.), cr = abs(cn - .5), w = fwidth(cn) + .004;
    float crack = 1. - smoothstep(0., w * 1.5, cr), edge = (1. - smoothstep(w * 1.5, w * 4., cr)) - crack;
    float fro = fbm2(p * 1.7), dust = smoothstep(.45, .75, fbm2(p * .6 + 7.));
    vec3 lt = landLight(vec3(p, 0.), vec3(0., 0., 1.));
    vec3 iceC = mix(vec3(.30, .45, .58) * (.35 + .5 * fro), vec3(.78, .86, .95), dust * .8) * lt * (1. - .8 * crack) + vec3(.6, .8, 1.) * edge * .5 * lt;
    iceC += vec3(.8, .95, 1.) * sparkle(vec3(p, 0.), vec3(0., 0., 1.), 13.) * dust * (.3 + 1.4 * uHat) * (.4 + 6. * dot(lt, vec3(.33)));
    // open water: the kick rings catch the aurora's light, tiny glints dance on the wavelets, a sheen at grazing angles
    vec3 aur = uAurL / (dot(uAurL, vec3(.33)) + .05);
    vec3 water = aur * rp.z * .045 * (1. + 1.5 * uFlash) + uHaze * .5 * pow(1. - ct, 5.);
    float gl = vn2(p * 9. + vec2(uT * 1.3, -uT)) * vn2(p * 13. - vec2(uT, uT * .7));
    water += aur * smoothstep(.55, .8, gl) * (.004 + .03 * uHat + .02 * rp.z) * (1. - smoothstep(.5, 2., fwidth(p.x * 9.)));
    gl_FragColor = vec4((water * (1. - ice) + iceC * ice) * uMaster, 1.);
  }`;

// ---- snow-laden spruces (instanced; a detailed template near the shores, a light one further out and in the mirror)
const PINE_V = /* glsl */`${COMMON}${VCOM}
  attribute vec4 aK;     // template: kind (0 trunk, 1 boughs), tier height, radial (0 trunk .. 1 tip), point index
  attribute vec4 aI;     // instance: x, y, z, height
  attribute vec4 aJ;     // rotation, seed, snow, width
  varying vec3 vP, vN, vCam, vT; varying vec4 vK; varying float vRefl, vSnow, vSeed;
  void main() {
    vec3 p = position, n = normal;
    if (length(aI.xy) > uClipR) { gl_Position = vec4(2., 2., 2., 1.); return; }
    float j = hsh(aJ.y * 9973. + aK.y * 977. + aK.w * 31.), rf = aK.z;
    p.xy *= 1. + (j - .42) * .55 * rf;                 // every tree its own ragged boughs
    p.z += (j - .5) * .035 * rf;
    vT = p;
    p.xy *= aJ.w;
    float cr = cos(aJ.x), sr = sin(aJ.x);
    p.xy = vec2(cr * p.x - sr * p.y, sr * p.x + cr * p.y); n.xy = vec2(cr * n.x - sr * n.y, sr * n.x + cr * n.y) / aJ.w; n = normalize(n);
    p *= aI.w;
    float hz = p.z / aI.w;                             // the bass sways the crowns
    p.xy += vec2(.8, .6) * uSway * hz * hz * aI.w * .03 * sin(uT * 1.7 + aJ.y * 30. + aI.x * .15) + vec2(.3, -.2) * hz * hz * aI.w * .006 * sin(uT * .7 + aI.y * .2);
    vec3 w = p + aI.xyz;
    vP = w; vN = n; vK = aK; vSnow = aJ.z; vSeed = aJ.y;
    vec3 cL = camL(); vCam = cL; vRefl = 1.;
    if (uMirror > .5) { vec2 X; w = mirrorP(w, cL, X); vRefl = .85 * reflK(cL, w, X); }
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(w, 1.);
  }`;
const PINE_F = /* glsl */`${COMMON}${SPARKLE}
  varying vec3 vP, vN, vCam, vT; varying vec4 vK; varying float vRefl, vSnow, vSeed;
  void main() {
    bool ff = gl_FrontFacing;
    vec3 n = normalize(vN) * (ff ? 1. : -1.);
    vec3 alb; float snow = 0.;
    if (vK.x < .5) {                                    // bark: grey-brown with vertical furrows
      float fur = vn2(vec2(atan(vT.y, vT.x) * 6., vT.z * 60.));
      alb = vec3(.05, .035, .025) * (.5 + .8 * fur);
    } else {
      float ang = atan(vT.y, vT.x), rr = length(vT.xy);
      // ragged needle tufts at the bough tips (cut per pixel: real see-through fringes, no polygon edges)
      float tuft = vn2(vec2(ang * 15.3 + vSeed * 40., vK.y * 37.)), ndl = hsh(floor(ang * 260.) + floor(vK.y * 100.) * 977. + floor(vSeed * 1000.));
      if (vK.z > .74 + .16 * tuft + .1 * ndl) discard;
      float nd = vn2(vec2(ang * 38. + vSeed * 50., rr * 140.)), nf = hsh(floor(ang * 90.) + floor(rr * 400.) * 131.);   // needle sprays
      float clump = vn2(vec2(ang * 7., vK.y * 30. + vSeed * 9.));
      snow = smoothstep(.5, .85, n.z + .5 * (clump - .5) + .25 * (nd - .5)) * smoothstep(.2, .55, vK.z) * (1. - smoothstep(.7, .95, vK.z + .1 * tuft)) * vSnow;
      float ao = mix(.3, 1., smoothstep(.1, .8, vK.z)) * (n.z < 0. ? .5 : 1.);   // dark toward the trunk and underneath
      alb = mix(vec3(.010, .024, .018) * (.4 + .7 * nd + .4 * nf) * ao, vec3(.74, .82, .93) * (.85 + .15 * nd), snow);
    }
    vec3 lt = landLight(vP, n);
    vec3 c = alb * lt;
    vec3 v = normalize(vCam - vP);
    c += uAurL * .12 * pow(1. - abs(dot(n, v)), 4.) * (1. - snow);   // the aurora's light through the needle tips
    c += vec3(.8, .95, 1.) * sparkle(vP * 1.3, n, 13.) * snow * (.3 + 1.4 * uHat) * (.4 + 6. * dot(lt, vec3(.33)));
    float dist = length(vP - vCam);
    c = mix(c, uHaze, smoothstep(35., 240., dist) * .85);
    gl_FragColor = vec4(c * uMaster * vRefl, 1.);
  }`;

// ---- the cabin
const CAB_V = /* glsl */`${COMMON}${VCOM}
  attribute vec4 aC;     // cabin-local position (xyz), kind
  varying vec3 vP, vN, vCam; varying vec4 vC; varying float vRefl;
  void main() {
    vP = position; vN = normal; vC = aC; vec3 cL = camL(); vCam = cL; vec3 p = position; vRefl = 1.;
    if (length(position.xy) > uClipR) { gl_Position = vec4(2., 2., 2., 1.); return; }
    if (uMirror > .5) { vec2 X; p = mirrorP(p, cL, X); vRefl = .85 * reflK(cL, p, X); }
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.);
  }`;
const CAB_F = /* glsl */`${COMMON}${SPARKLE}
  varying vec3 vP, vN, vCam; varying vec4 vC; varying float vRefl;
  void main() {
    vec3 n = normalize(vN), q = vC.xyz; float k = vC.w;
    vec3 alb = vec3(0.), em = vec3(0.);
    if (k < .5) {                                       // round logs, stacked
      float y = q.z / .27, s = sqrt(max(1. - pow(2. * fract(y) - 1., 2.), 0.));
      float grain = vn2(vec2((q.x + q.y) * 3., floor(y) * 17.));
      alb = vec3(.09, .052, .028) * (.25 + .75 * s) * (.7 + .5 * grain);
    } else if (k < 1.5) {                               // snow
      alb = vec3(.78, .85, .95) * (.9 + .1 * vn2(q.xy * 4.));
    } else if (k < 2.5) {                               // a warm window: the fire inside flickers
      float fl = .85 + .15 * vn2(vec2(uT * 6., q.x * 2.));
      em = vec3(1., .48, .15) * uWin * fl * (.55 + .3 * vn2(q.xz * 2.5 + q.y) + .25 * (1. - smoothstep(.8, 2.2, q.z)));
    } else if (k < 3.5) {                               // stones
      float st = vn2(q.xy * 5. + q.z * 5.);
      alb = vec3(.06, .06, .065) * (.5 + .8 * st);
    } else if (k < 4.5) alb = vec3(.03, .018, .01);     // dark wood: door, frames
    else alb = vec3(.045, .028, .016) * (.8 + .4 * vn2(q.xy * 8.));
    vec3 lt = landLight(vP + n * .3, n);
    vec3 c = alb * lt + em;
    if (k > .5 && k < 1.5) c += vec3(.8, .95, 1.) * sparkle(vP * 1.3, n, 13.) * (.3 + 1.4 * uHat) * (.4 + 6. * dot(lt, vec3(.33)));
    gl_FragColor = vec4(c * uMaster * vRefl, 1.);
  }`;

// ---- particles: falling snow, chimney smoke, window glows
const PART_V = /* glsl */`${COMMON}${VCOM}
  attribute vec4 aR;     // type (0 snow, 1 smoke, 2 glow), seeds
  varying vec3 vC; varying float vA, vType;
  void main() {
    vec3 p = position; vType = aR.x; vec3 cL = camL();
    vec3 tint = uAmb * 6. + uAurL * .7;
    float size;
    if (aR.x < .5) {
      if (uClipR < 1000.) { gl_Position = vec4(2., 2., 2., 1.); return; }
      p.z = mod(p.z - uT * (.35 + .35 * aR.y), 26.) + .2;
      p.xy += vec2(sin(uT * .6 + aR.z * 40.), cos(uT * .5 + aR.w * 40.)) * .6 + vec2(.6, .3) * uSway * sin(uT * 1.1 + aR.y * 6.);
      float d = length(p - cL);
      size = clamp(26. / d, .7, 6.); vC = tint * .55; vA = smoothstep(.5, 2., d);
    } else if (aR.x < 1.5) {
      float life = fract(uT * .055 + aR.y);
      p += vec3(.8 + .6 * aR.z, .3 * aR.w, 0.) * life * life * 5. + vec3(sin(life * 6. + aR.y * 9.) * .3, 0., life * 7.);
      float d = length(p - cL);
      size = clamp((1. + life * 3.) * 110. / d, 1., 90.); vC = (tint * .5 + uCabL * .04 * (1. - life)) ; vA = smoothstep(0., .08, life) * (1. - life) * .5;
    } else {
      float d = length(p - cL);
      size = clamp(aR.y * 160. / d, 2., 110.); vC = vec3(1., .5, .17) * uWin * .3 * aR.z; vA = 1.;
    }
    if (length(position.xy) > uClipR + 6.) { gl_Position = vec4(2., 2., 2., 1.); return; }
    vA *= uMaster;
    gl_PointSize = size;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`;
const PART_F = /* glsl */`
  varying vec3 vC; varying float vA, vType;
  void main() { float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard;
    float a = vType < .5 ? (1. - smoothstep(.3, 1., r)) : vType < 1.5 ? exp(-r * r * 3.) * (1. - r) : exp(-r * r * 5.) * (1. - r * r);
    gl_FragColor = vec4(vC * vA * a, 1.); }`;

const blend = { blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, transparent: true, toneMapped: false };

// ---------------------------------------------------------------- geometry builders
function geo(attrs, index) {
  const g = new THREE.BufferGeometry();
  for (const k in attrs) g.setAttribute(k, new THREE.Float32BufferAttribute(attrs[k][0], attrs[k][1]));
  if (index) g.setIndex(index.length > 65535 || Math.max(...index.slice(-64)) > 65535 ? new THREE.Uint32BufferAttribute(index, 1) : new THREE.Uint16BufferAttribute(index, 1));
  return g;
}
function terrain(NA, NR) {
  const P = [], N = [], I = [];
  for (let k = 0; k <= NR; k++) for (let i = 0; i < NA; i++) {
    const a = i / NA * TAU, r0 = shoreR(a) - 2.5, r = r0 + (LAND_R - r0) * (k / NR) ** 1.55, x = Math.cos(a) * r, y = Math.sin(a) * r;
    P.push(x, y, H(x, y)); N.push(...Hn(x, y, Math.max(.3, r * .006)));
  }
  for (let k = 0; k < NR; k++) for (let i = 0; i < NA; i++) {
    const a = k * NA + i, b = k * NA + (i + 1) % NA, c = a + NA, d = b + NA;
    I.push(a, c, b, b, c, d);
  }
  // the island
  const base = P.length / 3, IA = 48, IR = 12;
  for (let k = 0; k <= IR; k++) for (let i = 0; i < IA; i++) {
    const a = i / IA * TAU, r = (ISR + 1.2) * (k / IR) ** .8, x = ISL[0] + Math.cos(a) * r, y = ISL[1] + Math.sin(a) * r;
    P.push(x, y, H(x, y)); N.push(...Hn(x, y, .15));
  }
  for (let k = 0; k < IR; k++) for (let i = 0; i < IA; i++) {
    const a = base + k * IA + i, b = base + k * IA + (i + 1) % IA, c = a + IA, d = b + IA;
    I.push(a, c, b, b, c, d);
  }
  return geo({ position: [P, 3], normal: [N, 3] }, I);
}
function lakeDisk() {
  const P = [0, 0, 0], I = [], NA = 180, NR = 26;
  for (let k = 1; k <= NR; k++) for (let i = 0; i < NA; i++) {
    const a = i / NA * TAU, r = (shoreR(a) + 1.2) * (k / NR) ** .75; P.push(Math.cos(a) * r, Math.sin(a) * r, 0);
  }
  for (let i = 0; i < NA; i++) I.push(0, 1 + i, 1 + (i + 1) % NA);
  for (let k = 1; k < NR; k++) for (let i = 0; i < NA; i++) {
    const a = 1 + (k - 1) * NA + i, b = 1 + (k - 1) * NA + (i + 1) % NA, c = a + NA, d = b + NA;
    I.push(a, c, b, b, c, d);
  }
  return geo({ position: [P, 3] }, I);
}
// a spruce of height 1: tiers of drooping boughs (ragged star-shaped skirts) on a short trunk
function spruce(NT, NP, trunk) {
  const P = [], N = [], K = [], I = [];
  if (trunk) {
    const S = 7, Z = [0, .14, .32];
    for (let r = 0; r < Z.length; r++) for (let s = 0; s <= S; s++) {
      const a = s / S * TAU, rad = .03 - .022 * Z[r];
      P.push(Math.cos(a) * rad, Math.sin(a) * rad, Z[r]); N.push(Math.cos(a), Math.sin(a), 0); K.push(0, 0, 0, s);
    }
    for (let r = 0; r < Z.length - 1; r++) for (let s = 0; s < S; s++) { const a = r * (S + 1) + s, b = a + 1, c = a + S + 1, d = c + 1; I.push(a, b, c, b, d, c); }
  }
  for (let t = 0; t < NT; t++) {
    const z0 = .1 + .86 * (t / (NT - 1)) ** .92, R = .25 * Math.pow(1 - z0, .9) + .03, top = z0 + .05 + .07 * (1 - z0), drop = top - z0 + .06;
    const b = P.length / 3; P.push(0, 0, top); N.push(0, 0, 1); K.push(1, z0, 0, 0);
    for (const rf of [.5, 1.12]) for (let p = 0; p < NP; p++) {
      const a = (p + (t % 2) * .5) / NP * TAU, tip = p % 2 ? .72 : 1, rho = R * rf * tip, z = top - drop * Math.pow(rf, 1.4);
      const sl = drop * 1.4 * Math.pow(rf, .4) / R, l = Math.hypot(sl, 1);
      P.push(Math.cos(a) * rho, Math.sin(a) * rho, z); N.push(Math.cos(a) * sl / l, Math.sin(a) * sl / l, 1 / l); K.push(1, z0, rf, p + t * 37);
    }
    for (let p = 0; p < NP; p++) {
      const q = (p + 1) % NP, m0 = b + 1 + p, m1 = b + 1 + q, o0 = m0 + NP, o1 = m1 + NP;
      I.push(b, m0, m1, m0, o0, m1, m1, o0, o1);
    }
  }
  return { P, N, K, I };
}
function pineGeo(T, inst) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(T.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(T.N, 3));
  g.setAttribute('aK', new THREE.Float32BufferAttribute(T.K, 4)); g.setIndex(T.I);
  const ai = new Float32Array(inst.length * 4), aj = new Float32Array(inst.length * 4);
  inst.forEach((t, i) => { ai.set([t.x, t.y, t.z, t.h], i * 4); aj.set([t.rot, t.seed, t.snow, t.w], i * 4); });
  g.setAttribute('aI', new THREE.InstancedBufferAttribute(ai, 4)); g.setAttribute('aJ', new THREE.InstancedBufferAttribute(aj, 4));
  g.instanceCount = inst.length;
  return g;
}
// the log cabin (boxes + gables), facing the lake
function cabin() {
  const P = [], N = [], C = [], I = [];
  const rot = Math.atan2(-CAB[1], -CAB[0]) - Math.PI / 2, cr = Math.cos(rot), sr = Math.sin(rot);
  const put = (p, n, kind) => {
    P.push(CAB[0] + cr * p[0] - sr * p[1], CAB[1] + sr * p[0] + cr * p[1], CAB_H + p[2]); N.push(cr * n[0] - sr * n[1], sr * n[0] + cr * n[1], n[2]); C.push(p[0], p[1], p[2], kind);
  };
  const box = (c, s, kind, ry = 0) => {
    const g = new THREE.BoxGeometry(s[0], s[1], s[2]), m = new THREE.Matrix4().makeRotationY(ry).setPosition(c[0], c[1], c[2]);
    g.applyMatrix4(m);
    const pp = g.attributes.position.array, nn = g.attributes.normal.array, b = P.length / 3;
    for (let i = 0; i < pp.length / 3; i++) put([pp[i * 3], pp[i * 3 + 1], pp[i * 3 + 2]], [nn[i * 3], nn[i * 3 + 1], nn[i * 3 + 2]], kind);
    for (const ix of g.index.array) I.push(b + ix);
  };
  const tri = (a, b2, c, n, kind) => { const b = P.length / 3; put(a, n, kind); put(b2, n, kind); put(c, n, kind); I.push(b, b + 1, b + 2); };
  const W = 4.6, D = 3.8, Hw = 2.3, z0 = .35, zt = z0 + Hw, pitch = .66, rise = (W / 2 + .1) * Math.tan(pitch);
  box([0, 0, .05], [W + .4, D + .4, .6], 3);                                   // stone footing
  box([0, 0, z0 + Hw / 2], [W, D, Hw], 0);                                    // log walls
  for (const s of [1, -1]) tri([-W / 2, s * D / 2, zt], [W / 2, s * D / 2, zt], [0, s * D / 2, zt + rise], [0, s, 0], 0), tri([W / 2, s * D / 2, zt], [-W / 2, s * D / 2, zt], [0, s * D / 2, zt + rise], [0, s, 0], 0);
  for (const s of [1, -1]) for (const s2 of [1, -1]) box([s * (W / 2 - .1), s2 * (D / 2 - .1), z0 + Hw / 2], [.32, .32, Hw + .1], 0);   // corner posts
  const sw = (W / 2 + .55) / Math.cos(pitch), L = D + 1.1;
  for (const s of [1, -1]) {                                                    // roof: wood slab + a thick snow layer
    const dir = [s * Math.cos(pitch), 0, -Math.sin(pitch)], nrm = [s * Math.sin(pitch), 0, Math.cos(pitch)], R0 = [0, 0, zt + rise + .08];
    const c1 = [R0[0] + dir[0] * sw / 2 + nrm[0] * .08, 0, R0[2] + dir[2] * sw / 2 + nrm[2] * .08];
    box(c1, [sw, L, .16], 5, s * pitch);
    const c2 = [R0[0] + dir[0] * (sw / 2 - .02) + nrm[0] * .3, 0, R0[2] + dir[2] * (sw / 2 - .02) + nrm[2] * .3];
    box(c2, [sw - .05, L - .05, .28], 1, s * pitch);
  }
  box([0, 0, zt + rise + .42], [.42, L - .05, .3], 1);                          // snow on the ridge
  box([W * .27, -D * .22, zt + 1.3], [.6, .6, 2.4], 3);                         // chimney + its snow cap
  box([W * .27, -D * .22, zt + 2.55], [.72, .72, .14], 1);
  const fy = D / 2 + .03;
  box([-1.15, fy, z0 + 1.0], [.95, .08, 2.0], 4);                               // door
  const win = (x, z, w, h) => {
    box([x, fy + .01, z], [w, .05, h], 2);
    box([x, fy + .04, z + h / 2 + .05], [w + .2, .1, .1], 4); box([x, fy + .04, z - h / 2 - .05], [w + .2, .1, .1], 4);
    box([x - w / 2 - .05, fy + .04, z], [.1, .1, h + .2], 4); box([x + w / 2 + .05, fy + .04, z], [.1, .1, h + .2], 4);
    box([x, fy + .06, z], [.06, .06, h], 4); box([x, fy + .06, z], [w, .06, .06], 4);
    box([x, fy + .14, z - h / 2 - .14], [w + .3, .25, .1], 1);                // snow on the sill
  };
  win(.95, z0 + 1.4, 1.1, .85); win(0, zt + .75, .55, .55);
  box([W / 2 + .03, .4, z0 + 1.4], [.05, 1.0, .75], 2);                        // side window
  box([W / 2 + .06, .4, z0 + 1.4], [.06, 1.1, .06], 4); box([W / 2 + .06, .4, z0 + 1.4], [.06, .06, .8], 4);
  for (let i = 0; i < 4; i++) box([-W / 2 - .45, -1.2 + i * .1, z0 + .15 + i * .26], [.5, 1.6 - i * .25, .25], 5);   // wood pile
  const g = geo({ position: [P, 3], normal: [N, 3], aC: [C, 4] }, I);
  const fwd = [-sr, cr], toW = (x, y, z) => [CAB[0] + cr * x - sr * y, CAB[1] + sr * x + cr * y, CAB_H + z];
  return { g, fwd, win: [toW(.95, fy + .4, z0 + 1.4), toW(0, fy + .3, zt + .75), toW(W / 2 + .4, .4, z0 + 1.4)], chim: toW(W * .27, -D * .22, zt + 2.7) };
}

export class Aurora extends World {
  static ownDrop = true;   // stages its own drop flash: the director's global drop flash is kept light
  static title = 'AURORA'; static flavors = { psy: 1.3, techno: .8, peak: 1 }; static calm = .7;
  constructor(s) {
    super(s);
    const U = this.U = {
      uT: { value: 0 }, uPh: { value: 0 }, uB: { value: 0 }, uMode: { value: 0 }, uCount: { value: 2 }, uCorona: { value: 0 },
      uSub: { value: 0 }, uHat: { value: 0 }, uEnergy: { value: 0 }, uMaster: { value: 1 }, uBright: { value: 1 }, uSpin: { value: 0 },
      uBeatAmp: { value: 0 }, uShim: { value: 0 }, uTint: { value: .3 }, uSpec: { value: new Float32Array(SPEC_N) },
      uKickB: { value: new THREE.Vector4(-99, -99, -99, -99) }, uKickA: { value: new THREE.Vector4() },
      uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() },
      uFlash: { value: 0 }, uPulse: { value: 0 }, uSuck: { value: 0 }, uClipR: { value: 1e4 }, uWave: { value: .003 }, uRipV: { value: 2.6 },
      uVeil: { value: 0 }, uSway: { value: 0 }, uWin: { value: 1 }, uMirror: { value: 0 },
      uAurL: { value: new THREE.Vector3(.05, .2, .1) }, uAurP: { value: new THREE.Vector3(0, 0, 14) }, uAmb: { value: new THREE.Vector3(.0028, .0042, .009) },
      uCabP: { value: new THREE.Vector3() }, uCabN: { value: new THREE.Vector3() }, uCabL: { value: new THREE.Vector3(1, .5, .17) },
      uHaze: { value: new THREE.Vector3(.012, .024, .04) },
      uRip: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) },
      uMet: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, -99)) }, uMetB: { value: Array.from({ length: 4 }, () => new THREE.Vector4(1, 1, .1, 1)) },
    };
    const mat = (v, f, mirror, x = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, uMirror: { value: mirror } }, vertexShader: v, fragmentShader: f, toneMapped: false, ...x });
    const add = (o, name) => { o.frustumCulled = false; o.name = name; this.group.add(o); return o; };
    // ---- the land (opaque; the lake is a hole in it through which the mirror world shows)
    const tg = terrain(LO ? 256 : 400, LO ? 50 : 84), tgM = terrain(200, 44);
    const cab = cabin(); this.cab = cab;
    this.cabin = [CAB[0], CAB[1], CAB_H];
    // spruces: near the shores (detailed), the forest further out (light), and what the lake reflects (light)
    const near = [], far = [], rnd = Math.random, tooClose = (L, x, y, d) => L.some((t) => (t.x - x) ** 2 + (t.y - y) ** 2 < d * d);
    for (let n = 0; n < 9000 && near.length < 160; n++) {
      const a = rnd() * TAU, d = 1.8 + rnd() ** 1.4 * 12, r = shoreR(a) + d, x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (Math.hypot(x - CAB[0], y - CAB[1]) < 7.5 || fbm(x * .06 + 3, y * .06, 2) < .36 + .12 * rnd() || tooClose(near, x, y, 1.7)) continue;
      near.push({ x, y, z: H(x, y) - .15, h: 4.2 + d * .32 + rnd() * 3.2, w: .85 + .3 * rnd(), rot: rnd() * TAU, seed: rnd(), snow: .45 + .55 * rnd(), d });
    }
    for (let i = 0; i < 7; i++) {
      const a = rnd() * TAU, r = rnd() * ISR * .55, x = ISL[0] + Math.cos(a) * r, y = ISL[1] + Math.sin(a) * r;
      if (tooClose(near, x, y, 1.1)) continue;
      near.push({ x, y, z: H(x, y) - .1, h: 2.6 + rnd() * 2.6, w: .8 + .3 * rnd(), rot: rnd() * TAU, seed: rnd(), snow: .6 + .4 * rnd(), d: 0 });
    }
    const cand = [];
    for (let gx = -92; gx < 92; gx += 2.7) for (let gy = -92; gy < 92; gy += 2.7) {
      const x = gx + rnd() * 2.4, y = gy + rnd() * 2.4, r = Math.hypot(x, y), d = r - shoreR(Math.atan2(y, x));
      if (d < 11 || r > 92 || Math.hypot(x - CAB[0], y - CAB[1]) < 8) continue;
      const h = H(x, y), n = Hn(x, y, .8);
      if (h > 15 + 4 * rnd() || n[2] < .8 || fbm(x * .05 + 3, y * .05, 2) < .33 + .1 * rnd()) continue;
      cand.push({ x, y, z: h - .2, h: 6 + rnd() * 5 + Math.min(d, 30) * .08, w: .8 + .3 * rnd(), rot: rnd() * TAU, seed: rnd(), snow: .35 + .6 * rnd(), d });
    }
    cand.sort((a, b) => a.d - b.d); far.push(...cand.slice(0, LO ? 400 : 660));
    const mirr = [...near, ...far.filter((t) => t.d < 24).slice(0, 260)];
    const T1 = spruce(14, 12, true), T2 = spruce(6, 8, false);
    this.solids = [
      add(new THREE.Mesh(tg, mat(LAND_V, LAND_F, 0)), 'land'),
      add(new THREE.Mesh(tgM, mat(LAND_V, LAND_F, 1, { side: THREE.BackSide })), 'landM'),
      add(new THREE.Mesh(pineGeo(T1, near), mat(PINE_V, PINE_F, 0, { side: THREE.DoubleSide })), 'pines'),
      add(new THREE.Mesh(pineGeo(T2, far), mat(PINE_V, PINE_F, 0, { side: THREE.DoubleSide })), 'forest'),
      add(new THREE.Mesh(pineGeo(T2, mirr), mat(PINE_V, PINE_F, 1, { side: THREE.DoubleSide })), 'pinesM'),
      add(new THREE.Mesh(cab.g, mat(CAB_V, CAB_F, 0)), 'cabin'),
      add(new THREE.Mesh(cab.g, mat(CAB_V, CAB_F, 1, { side: THREE.BackSide })), 'cabinM'),
    ];
    // ---- glow (additive, depth-tested)
    this.sky = add(new THREE.Mesh(new THREE.SphereGeometry(SKY_R, 96, 64), mat(SKY_V, SKY_F, 0, { ...blend, side: THREE.BackSide })), 'sky');
    // stars: scattered + crowded along the Milky Way; every star also has its reflection
    const sp = [], sr = [], G = GAL.map((v) => v / Math.hypot(...GAL));
    const e1 = (() => { const c = [G[1] * .3 - G[2] * .2, G[2] * .2 - G[0] * .9, G[0] * .2 - G[1] * .2]; const l = Math.hypot(...c); return c.map((v) => v / l); })();
    const e2 = [G[1] * e1[2] - G[2] * e1[1], G[2] * e1[0] - G[0] * e1[2], G[0] * e1[1] - G[1] * e1[0]];
    while (sp.length < NSTAR * 3) {
      let d;
      if (rnd() < .42) { const a = rnd() * TAU, b = (rnd() + rnd() + rnd() - 1.5) * .16; d = [0, 1, 2].map((k) => Math.cos(a) * e1[k] + Math.sin(a) * e2[k] + b * G[k]); }
      else { const a = rnd() * TAU, z = rnd(); d = [Math.cos(a) * Math.sqrt(1 - z * z), Math.sin(a) * Math.sqrt(1 - z * z), z]; }
      const l = Math.hypot(...d); d = d.map((v) => v / l);
      if (d[2] < .015) continue;
      sp.push(d[0] * STAR_R, d[1] * STAR_R, d[2] * STAR_R); sr.push(rnd() ** 1.6, rnd(), rnd(), 0);
    }
    const n0 = sp.length / 3;
    for (let i = 0; i < n0; i++) { sp.push(sp[i * 3], sp[i * 3 + 1], sp[i * 3 + 2]); sr.push(sr[i * 4], sr[i * 4 + 1], sr[i * 4 + 2], 1); }
    this.stars = add(new THREE.Points(geo({ position: [sp, 3], aR: [sr, 4] }), mat(STAR_V, STAR_F, 0, blend)), 'stars');
    // shooting stars
    const mp = [], ma = [], mi = [], MS = 14;
    for (let m = 0; m < 2; m++) for (let k = 0; k < 4; k++) {
      const b = mp.length / 3;
      for (let i = 0; i <= MS; i++) for (const s of [-1, 1]) { mp.push(0, 0, 0); ma.push(k, i / MS, s, m); }
      for (let i = 0; i < MS; i++) { const a = b + i * 2; mi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    this.meteors = add(new THREE.Mesh(geo({ position: [mp, 3], aM: [ma, 4] }, mi), new THREE.ShaderMaterial({ uniforms: { ...U, uMirror: { value: 0 } }, vertexShader: MET_V, fragmentShader: MET_F, ...blend, side: THREE.DoubleSide })), 'meteors');
    // the aurora: ribbons + their reflections (one draw each; unused curtains are not drawn)
    const ribbon = (nu, nv) => {
      const rp = new Float32Array(NC * nu * nv * 3), idx = [];
      let o = 0;
      for (let c = 0; c < NC; c++) {
        const b = c * nu * nv;
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const v = j / (nv - 1); rp[o++] = i / (nu - 1); rp[o++] = v * v * .4 + v * .6; rp[o++] = c; }
        for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = b + j * nu + i; idx.push(a, a + 1, a + nu, a + 1, a + nu + 1, a + nu); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(rp, 3)); g.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
      g.userData.per = (nu - 1) * (nv - 1) * 6; return g;
    };
    this.ribG = ribbon(NU, NV); this.ribGM = ribbon(MU, MV);
    add(new THREE.Mesh(this.ribG, mat(RIB_V, RIB_F, 0, { ...blend, side: THREE.DoubleSide })), 'aurora');
    add(new THREE.Mesh(this.ribGM, mat(RIB_V, RIB_F, 1, { ...blend, side: THREE.DoubleSide })), 'auroraM');
    this.lake = add(new THREE.Mesh(lakeDisk(), mat(LAKE_V, LAKE_F, 0, blend)), 'lake');
    // particles: falling snow, chimney smoke, window glows
    const pp = [], pr = [];
    for (let i = 0; i < NSNOW; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 34; pp.push(Math.cos(a) * r, Math.sin(a) * r, rnd() * 26); pr.push(0, rnd(), rnd(), rnd()); }
    for (let i = 0; i < NSMOKE; i++) { pp.push(...cab.chim); pr.push(1, i / NSMOKE, rnd(), rnd()); }
    cab.win.forEach((w, i) => { pp.push(...w); pr.push(2, i === 1 ? .7 : 1.1, i === 1 ? .8 : 1, 0); });
    this.parts = add(new THREE.Points(geo({ position: [pp, 3], aR: [pr, 4] }), mat(PART_V, PART_F, 0, blend)), 'particles');
    U.uCabP.value.set(...cab.win[0]); U.uCabN.value.set(cab.fwd[0], cab.fwd[1], 0);
    this.skyish = [this.sky, this.stars, this.meteors];
    this.stats = { near: near.length, forest: far.length, mirrored: mirr.length, landV: tg.attributes.position.count, landMV: tgM.attributes.position.count,
      pineV: T1.P.length / 3, pineLoV: T2.P.length / 3, cabinV: cab.g.attributes.position.count, stars: n0 };
    // smoothed music
    this.spec = new Float32Array(SPEC_N); this.e = 0; this.hat = 0; this.cor = 0; this.br = 1; this.kk = 0; this.ki = 0; this.lastKick = -99;
    this.prevB = null; this.ph = 0; this.shim = 0; this.spin = 0; this.subS = 0; this.bassS = 0; this.veil = 0; this.sn = 0; this.mi = 0; this.lastMet = -99;
    this.ri = 0; this.kEnv = 0; this.dropSeen = -999; this.dropT = -99;
  }
  setMaster(m) { super.setMaster(m); this.U.uMaster.value = m; }
  meteor(now, bd, big = 1) {
    const U = this.U, k = this.mi++ % 4;
    U.uMet.value[k].set(Math.random() * TAU, .3 + Math.random() * .85, -Math.PI / 2 + (Math.random() - .5) * 2, now);
    U.uMetB.value[k].set(.32 + Math.random() * .25, .85 + Math.random() * .4, .07 + Math.random() * .06, (bd ? .5 : 1) * big);
    this.lastMet = now;
  }
  update(F, D, now) {
    const U = this.U, B = D.B, dt = clamp(D.dt || 1 / 60, 0, .1), L = D.pal.list(now), mode = AV !== null ? +AV % 4 : this.variant % 4;
    const g = (tau) => 1 - Math.exp(-dt / tau), bd = F.state === 'breakdown';
    const dB = this.prevB === null ? 0 : clamp(B - this.prevB, 0, 1); this.prevB = B;
    // substorm after a drop
    const lastDrop = D.CH ? D.CH.lastDropB : -999, ed = B - lastDrop;
    const sub = Math.max(ed >= 0 && ed < 24 ? Math.exp(-ed / 6) : 0, F.state === 'drop' ? .45 : 0);
    this.subS += (sub - this.subS) * g(.12);
    this.e += (F.energy - this.e) * g(.4); this.hat += (F.hat_env - this.hat) * g(.05); this.bassS += ((F.bass || 0) - this.bassS) * g(.1);
    for (let i = 0; i < SPEC_N; i++) { const t = clamp(F.spectrum[i] * (1.1 + i / 30)); this.spec[i] += (t - this.spec[i]) * g(t > this.spec[i] ? .06 : .35); }
    // the drop: a big ripple from the lake's centre, a meteor shower, the sky flashes
    if (lastDrop > this.dropSeen && ed >= 0 && ed < 1) {
      this.dropSeen = lastDrop; this.dropT = now;
      U.uRip.value[this.ri++ % 6].set(0, 0, B, 2.2);
      for (let i = 0; i < 4; i++) this.meteor(now + i * .12, false, 1.3);
    }
    const de = now - this.dropT, flash = de >= 0 && de < 5 ? Math.exp(-de * 3) : 0;
    // kicks -> pulses (4 slots) + a lake ripple ring
    if (F.kick_env > .55 && this.kk <= .55 && B - this.lastKick > .3) {
      this.lastKick = B; const s = this.ki++ % 4, a = clamp(F.kick_env) * (.6 + .6 * this.e) * (bd ? .5 : 1);
      U.uKickB.value.setComponent(s, B); U.uKickA.value.setComponent(s, a);
      const ang = Math.random() * TAU, rad = (mode === 3 ? 3 : 5) + Math.random() * 14;
      U.uRip.value[this.ri++ % 6].set(Math.cos(ang) * rad, Math.sin(ang) * rad, B, a);
    }
    this.kk = F.kick_env;
    this.kEnv = Math.max(this.kEnv * Math.exp(-dt * 6), F.kick_env * (bd ? .4 : 1));
    // snare -> a shooting star
    if (F.snare_env > .5 && this.sn <= .5 && now - this.lastMet > .3) this.meteor(now, bd);
    this.sn = F.snare_env;
    // build -> corona, motion speed, brightness
    const cT = clamp((F.state === 'build' ? .4 + .8 * F.build : .15 * F.build) + .5 * this.subS + (mode === 2 ? .25 : 0));
    this.cor += (cT - this.cor) * g(.8);
    const speed = (bd ? .3 : 1) * (.45 + .55 * this.e + 3.2 * this.subS);
    this.ph += dB * TAU * .25 * speed; this.shim += dt * (6 + 40 * this.hat + 60 * this.subS) * (bd ? .3 : 1);
    this.spin += dt * (.015 + .12 * this.subS + .05 * this.cor) * (bd ? .4 : 1);
    const brT = (bd ? .45 : 1) * (.45 + .5 * this.e + .35 * (F.state === 'build' ? F.build : 0)) + 1.6 * this.subS;
    this.br += (brT - this.br) * g(.25);
    this.veil += ((bd ? 1 : 0) - this.veil) * g(1.5);
    U.uT.value = now; U.uB.value = B; U.uPh.value = this.ph; U.uShim.value = this.shim; U.uSpin.value = this.spin;
    U.uMode.value = mode; const cnt = [2, 5, 6, 3][mode]; U.uCount.value = cnt; U.uCorona.value = this.cor; U.uSub.value = this.subS;
    this.ribG.setDrawRange(0, cnt * this.ribG.userData.per); this.ribGM.setDrawRange(0, cnt * this.ribGM.userData.per);
    U.uHat.value = clamp(this.hat * 1.2); U.uEnergy.value = this.e; U.uBright.value = this.br + 1.4 * flash;
    U.uBeatAmp.value = (bd ? .3 : 1) * (.4 + .8 * this.e) * (1 - .6 * (B % 1));
    U.uSpec.value.set(this.spec);
    U.uC0.value.setRGB(...D.pal.at(.0 + now * .01, now, L)); U.uC1.value.setRGB(...D.pal.at(.4 + now * .01, now, L)); U.uC2.value.setRGB(...D.pal.at(.75 + now * .01, now, L));
    U.uTint.value = .22;
    U.uFlash.value = flash; U.uVeil.value = this.veil;
    U.uPulse.value = clamp(this.bassS * 1.3) * (bd ? .35 : 1);
    U.uWave.value = .0012 + .003 * this.bassS + .002 * this.subS;
    U.uRipV.value = 2.2 + 2 * this.subS;
    U.uSway.value = this.bassS * (bd ? .5 : 1) + .9 * flash;
    U.uWin.value = 1 + .05 * Math.sin(now * 7.3) * Math.sin(now * 3.1) + .2 * flash;
    // the aurora's light on the land: its colour, its brightness, every kick pulse, the substorm
    const c0 = U.uC0.value, li = (.012 + .03 * this.br + .05 * this.kEnv + .3 * flash) * (bd ? .7 : 1);
    U.uAurL.value.set((.10 * .7 + c0.r * .3) * li, (1 * .7 + c0.g * .3) * li, (.36 * .7 + c0.b * .3) * li);
    U.uAurP.value.set(0, 0, [18, 17, 22, 14][mode]);
    U.uHaze.value.set(.006 + U.uAurL.value.x * .1, .012 + U.uAurL.value.y * .1, .024 + U.uAurL.value.z * .1);
    // pressure: the sound pushes the curtains out, a vacuum sucks them in
    const z = this.pz; U.uSuck.value = z && z.on ? clamp(z.suck || 0, -1, 1) : 0;
    // satellite (small): only the lake, its shores and the aurora
    const sat = this.group.scale.x < .95, mOn = U.uMaster.value > .02;
    U.uClipR.value = sat ? 34 : 1e4;
    for (const o of this.skyish) o.visible = !sat;
    for (const o of this.solids) o.visible = mOn;
    // camera
    if (mode === 0) this.stage = { kind: 'orbit', target: [0, 0, 9], dist: 22, el: [.08, .12], lens: 18, roll: .3, R: 14 };
    else if (mode === 1) this.stage = { kind: 'orbit', target: [0, 0, 9], dist: 21, el: [.2, .18], lens: 17, roll: .3, R: 14 };
    else if (mode === 2) this.stage = { kind: 'orbit', target: [0, 0, 16], dist: 13, el: [-.95, .25], lens: 13, roll: .8, R: 9 };
    else this.stage = { kind: 'orbit', target: [0, 0, 7], dist: 6.5, el: [.08, .15], lens: 15, roll: .4, R: 14 };
  }
}

export const WORLDS_AURORA = [Aurora];
