// AEIOU 3D - nature worlds: THUNDERSTORM (HD). You float inside a storm cell over a dark, rain-soaked landscape:
// towering cumulonimbus masses all round (a cavern between the towers, a ragged cloud deck below, the anvil overhead
// with mammatus pouches hanging from it, a shelf cloud and scud far out), curtains of rain sweeping the hills, and
// LIGHTNING.
//
// Clouds: ~15k big soft billboards in ~450 puffs. Every billboard samples a procedural cauliflower atlas (density +
// normal + thickness), so each puff is a lumpy, self-shadowed mass: lit from above by the faint sky, lit from INSIDE
// by the lightning (thin parts glow when the flash is behind / inside, the faces towards the flash burn). Blended
// "over" (premultiplied), sorted back to front per puff, so they occlude each other and the sky like real volumes.
// Landscape: a heightfield (valley, hills, a ring of mountains) with grass / mud / rock, puddles in the flats that
// mirror every bolt (the reflected ray is tested against each lightning channel), rain ripples, ~220 instanced
// trees (conifers + broadleaf) swaying in the wind, back-lit by the flashes. Rain: fine streaks in depth layers (a
// box that wraps round the viewer + the whole storm), crown splashes, rain shafts and ground mist, blown debris.
// Lightning: every strike is a NEW bolt (CPU, only when it strikes): fractal channel + recursive fine leaders. GPU:
// the stepped leader races down, the return stroke, 0-3 restrikes, a coloured afterglow. Ribbons with a white core,
// a glow and a wide halo (no bloom needed) + 1-px lines. Each bolt is a LINE light for clouds, ground and trees.
// Music: kick = a strike (the bar's "1" = the big one, near, to the ground; others farther / intracloud) / snare =
//        sheet lightning glowing inside a cloud / hats = rain flicker + splashes + puddle ripples / bass = the clouds
//        churn, the trees sway / spectrum = where the strikes happen (azimuth) + cloud glow by height / build = the
//        rain thickens, the wind rises, strikes come faster (8ths, 16ths) and closer, a charge glow gathers under the
//        clouds and on the ground / DROP = a giant multi-branch bolt right next to the viewer, a whole-sky flash and a
//        thunder shockwave through rain, clouds and trees, then 2 bars of strikes / breakdown = drizzle, distant silent
//        flickers / pressure = the storm breathes, vacuum = it is sucked into a vortex.
// Variants (camera): 0 CELL (inside the cavern between the towers) / 1 BELOW (under the cloud base, strikes hit the
//           ground around you) / 2 ANVIL (above the anvil, looking down on clouds lit from within) / 3 SUPERCELL (wide).
import * as THREE from 'three';
import { TAU, clamp } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';

const Q = new URLSearchParams(location.search);
const SV = Q.get('sv');                                // test hook: ?sv=2 forces a variant
const LO = Q.has('slo');                               // test hook: fewer sprites
const GZ = -16, BASE = 4, TOP = 21;                    // ground (valley floor), cloud base, tower tops
const SPK = LO ? .4 : 1;                               // cloud sprite density
const NRAIN = LO ? 4000 : 15000, NSPL = LO ? 1200 : 4000, NDEB = LO ? 300 : 1200;
const NB = 8, MS = 560;                                // bolt slots, segments per slot
const NFL = NB + 2;                                    // lights: one per bolt + 2 sheet flashes

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rnd = (a, b) => a + Math.random() * (b - a);
const sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// the landscape (same function in GLSL below)
const terrN = (x, y) => .55 * Math.sin(.11 * x + .07 * y + 1.3) + .45 * Math.sin(-.09 * x + .13 * y + 4.1) + .3 * Math.sin(.23 * x - .19 * y + 2.2) + .18 * Math.sin(.41 * x + .37 * y + .7) + .1 * Math.sin(.77 * x - .63 * y + 5);
function terrH(x, y) {
  const r = Math.hypot(x, y), a = Math.atan2(y, x + 1e-5), n = terrN(x, y), m = .5 * Math.sin(3 * a + 1.7) + .3 * Math.sin(7 * a + .3) + .2 * Math.sin(13 * a + 2.9);
  return GZ + .35 * n + sst(9, 34, r) * (2 + 2.4 * n) + sst(50, 95, r) * (8 + 6 * m + 2.5 * n);
}

const COMMON = /* glsl */`
  uniform float uT, uMaster, uBright, uChurn, uHat, uHatSeed, uRain, uBuild, uCharge, uSuck, uTwist, uBreath;
  uniform float uThunder, uShockT, uE, uCalm, uWet, uFall, uWindK, uResY, uSat;
  uniform vec3 uPc, uShockP, uC0, uC1, uFlC, uRc, uWind, uAmb, uHaze;
  uniform vec2 uWOff;
  uniform mat4 uInvM;
  uniform vec4 uBA[${NFL}], uBB[${NFL}];        // light segments: A xyz + intensity, B xyz + radius
  uniform float uSpec[${SPEC_N}];
  #define PI2 6.2831853
  float h11(float n) { return fract(sin(n) * 43758.5453); }
  float h31(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float vnoise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float specAt(float h) { return uSpec[int(clamp(h, 0., 1.) * ${SPEC_N - 1}.)]; }
  vec3 camLocal() { return (uInvM * vec4(cameraPosition, 1.)).xyz; }
  float terrN(vec2 q) { return .55 * sin(.11 * q.x + .07 * q.y + 1.3) + .45 * sin(-.09 * q.x + .13 * q.y + 4.1) + .3 * sin(.23 * q.x - .19 * q.y + 2.2) + .18 * sin(.41 * q.x + .37 * q.y + .7) + .1 * sin(.77 * q.x - .63 * q.y + 5.); }
  float terrH(vec2 q) {
    float r = length(q), a = atan(q.y, q.x + 1e-5), n = terrN(q), m = .5 * sin(3. * a + 1.7) + .3 * sin(7. * a + .3) + .2 * sin(13. * a + 2.9);
    return ${GZ}. + .35 * n + smoothstep(9., 34., r) * (2. + 2.4 * n) + smoothstep(50., 95., r) * (8. + 6. * m + 2.5 * n);
  }
  vec3 warp(vec3 p) {                         // air pressure: the storm breathes out / is sucked into a vortex
    vec3 q = p - uPc; float r = length(q.xy), f = exp(-r / 30.);
    float a = uTwist * (.35 + .5 * uSuck) * f, c = cos(a), s = sin(a);
    q.xy = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    q.xy *= 1. + .06 * uBreath * f - .4 * uSuck * f;
    q.z *= 1. - .15 * uSuck * f;
    return uPc + q;
  }
  float shock(inout vec3 p) {                 // the drop's thunder: a shell racing outward from the giant bolt
    if (uShockT > 3.) return 0.;
    vec3 d = p - uShockP; float r = length(d), R = uShockT * 34.;
    float sh = exp(-pow((r - R) / 3.5, 2.)) * exp(-uShockT * 1.1);
    p += (r > .01 ? d / r : vec3(0.)) * sh * 2.2;
    return sh;
  }
  vec3 segC(int i, vec3 p) { vec3 a = uBA[i].xyz, ab = uBB[i].xyz - a; return a + ab * clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-4), 0., 1.); }
  float flashAt(vec3 p) {                     // volume light: every channel glows into the cloud round it
    float f = 0.;
    for (int i = 0; i < ${NFL}; i++) { float I = uBA[i].w; if (I <= .001) continue; vec3 d = p - segC(i, p); float R = uBB[i].w; f += I * exp(-dot(d, d) / (R * R)); }
    return f / (1. + .3 * f);
  }
  // surface light: x = diffuse, y = mirror image of the channels (reflected ray vs each bolt), z = back light (foliage)
  vec3 surf(vec3 p, vec3 n, vec3 V, float sharp, float wet, float fol) {
    vec3 Rf = reflect(-V, n); float dif = 0., sp = 0., bk = 0.;
    for (int i = 0; i < ${NFL}; i++) {
      float I = uBA[i].w; if (I <= .001) continue;
      vec3 a = uBA[i].xyz, ab = uBB[i].xyz - a; float R = uBB[i].w * 1.1, c2 = max(dot(ab, ab), 1e-4);
      vec3 L = a + ab * clamp(dot(p - a, ab) / c2, 0., 1.) - p; float d2 = dot(L, L), il = inversesqrt(d2 + 1e-3);
      float att = I * R * R / (R * R + d2), nl = dot(n, L) * il;
      dif += att * max(nl, 0.);
      bk += att * fol * pow(max(dot(-V, L * il), 0.), 2.);
      if (wet > 0.) {
        vec3 w0 = p - a; float b = dot(Rf, ab), d = dot(Rf, w0), e = dot(ab, w0);
        float u = clamp((e - b * d) / max(c2 - b * b, 1e-4), 0., 1.);
        vec3 q = a + ab * u; float s = max(dot(q - p, Rf), .5); vec3 m = p + Rf * s - q;
        float ang = length(m) / s;
        sp += I * exp(-ang * ang / (sharp * sharp));
      }
    }
    return vec3(dif, sp, bk);
  }
`;

// ------------------------------------------------------------------------------------------------ sky
const SKY_V = /* glsl */`
  varying vec3 vDir;
  void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const SKY_F = /* glsl */`${COMMON}
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir), cl = camLocal(); float hz = 1. - abs(d.z);
    vec3 c = uHaze * (.25 + .9 * pow(hz, 5.)) + uAmb * .4 * smoothstep(-.1, .6, d.z);
    float f = 0.;
    for (int i = 0; i < ${NFL}; i++) { float I = uBA[i].w; if (I <= .001) continue;
      vec3 m = normalize((uBA[i].xyz + uBB[i].xyz) * .5 - cl); f += I * pow(max(dot(d, m), 0.), 5.); }
    c += uFlC * f * .05 + mix(uFlC, vec3(1.), .3) * uThunder * .09 * (.4 + .6 * smoothstep(-.2, .5, d.z));
    gl_FragColor = vec4(c * uMaster, 1.);
  }`;

// ------------------------------------------------------------------------------------------------ ground
const GROUND_V = /* glsl */`${COMMON}
  varying vec3 vP, vN; varying float vD;
  void main() { vec3 p = warp(position); vP = p; vN = normal; vD = length(camLocal() - p); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`;
const GROUND_F = /* glsl */`${COMMON}
  uniform vec4 uHit[${NB}];
  varying vec3 vP, vN; varying float vD;
  vec2 ripple(vec2 q) {                      // rain drops ringing on the puddles (hats: more of them, sharper)
    vec2 acc = vec2(0.);
    for (int l = 0; l < 2; l++) {
      vec2 g = q * (2.2 + 1.3 * float(l)) + float(l) * 7.3, id = floor(g), f = fract(g) - .5;
      float h = h31(vec3(id, float(l) + uHatSeed * step(.6, h31(vec3(id, 9.)))));
      if (h > .35 + .6 * uRain + .3 * uHat) continue;
      float ph = fract(uT * (.8 + .7 * h) + h * 7.);
      vec2 c = (vec2(h31(vec3(id, 3.)), h31(vec3(id, 5.))) - .5) * .4, d = f - c; float r = length(d), R = ph * .48;
      float w = sin((r - R) * 46.) * exp(-pow((r - R) * 10., 2.)) * (1. - ph) * (1. + uHat);
      acc += d / (r + 1e-3) * w;
    }
    return acc;
  }
  void main() {
    vec3 p = vP, cl = camLocal(), V = normalize(cl - p), n = normalize(vN);
    float n1 = vnoise(p * .35), n2 = vnoise(p * 1.7 + 3.), n3 = vnoise(p * 6.3), n4 = vnoise(p * 6.3 + 11.);
    float slope = 1. - n.z;
    float rock = smoothstep(.16, .34, slope + .18 * (n1 - .5));
    vec3 alb = mix(vec3(.022, .032, .022), vec3(.034, .028, .02), smoothstep(.3, .7, n2));
    alb = mix(alb, vec3(.04, .04, .045) * (.6 + .8 * n3), rock);
    float flt = smoothstep(.07, .02, slope) * smoothstep(55., 30., length(p.xy));
    float pud = smoothstep(.56, .66, vnoise(p * .21 + 7.) * .75 + n2 * .25) * flt * uWet;
    vec3 nb = n; nb.xy += (vec2(n3, n4) - .5) * .5 * (1. - pud) * (1. + rock);
    if (pud > .01 && vD < 30.) nb.xy += ripple(p.xy) * pud * .35 * smoothstep(30., 8., vD);
    nb = normalize(nb);
    float wet = mix(.3, 1., pud) * uWet;
    vec3 L = surf(p, nb, V, mix(.22, .02, pud), wet, 0.);
    float F = .02 + .98 * pow(1. - max(dot(nb, V), 0.), 5.);
    vec3 fc = mix(uFlC, vec3(1.), .35);
    vec3 c = alb * (uAmb * (2. + 2. * nb.z) * (1. - .7 * pud) + fc * L.x * 1.2) * (1. - .6 * pud);
    c += fc * L.y * wet * mix(.04, .7, F) * .5;
    c += (uHaze * 1.4 + uAmb * 1.5) * wet * F * (.3 + .7 * pud);          // the sky in the wet ground
    // the strikes: a hot spot where it hits + a glowing ring racing out across the wet ground
    float g = 0.;
    for (int i = 0; i < ${NB}; i++) {
      vec4 h = uHit[i]; float e = uT - h.z; if (e < 0. || e > 3. || h.w <= 0.) continue;
      float r = length(p.xy - h.xy);
      g += h.w * (exp(-pow((r - e * 22.) / 1.4, 2.)) * exp(-e * 1.6) * (.03 + .2 * wet) + exp(-r * r / 2.5) * exp(-e * 6.) * .9);
    }
    c += mix(uFlC, uC1, .3) * g * .5;
    c += mix(uFlC, uC1, .4) * uCharge * .08 * exp(-length(p.xy - uRc.xy) / 12.) * (.6 + .4 * sin(uT * 25. + n2 * 6.));  // the charge
    float fog = 1. - exp(-vD * (.008 + .01 * uRain));
    c = mix(c, uHaze, fog);
    gl_FragColor = vec4(c * uMaster, 1.);
  }`;

// ------------------------------------------------------------------------------------------------ trees
const TREE_V = /* glsl */`${COMMON}
  attribute vec2 aH;                          // height fraction in the tree, foliage
  attribute vec4 aI, aJ;                      // x, y, z, height | rotation, random, -, width
  varying vec3 vP, vN; varying float vFol, vD, vH, vAO;
  void main() {
    float c = cos(aJ.x), s = sin(aJ.x), h = aH.x;
    vec3 lp = position; lp.xy = vec2(c * lp.x - s * lp.y, s * lp.x + c * lp.y) * aJ.w;
    vec3 n = normal; n.xy = vec2(c * n.x - s * n.y, s * n.x + c * n.y);
    // wind: the crowns lean downwind and sway in gusts; the bass shakes them; leaves flutter
    float gust = .55 + .45 * sin(uT * .9 + aI.x * .13 + aI.y * .11) * sin(uT * .37 + aJ.y * 9.);
    vec2 sw = uWind.xy * .006 * (.3 + gust) + vec2(sin(uT * 2.1 + aJ.y * 30.), cos(uT * 1.7 + aJ.y * 20.)) * (.012 + .03 * uChurn + .02 * uWindK);
    sw += aH.y * vec2(sin(uT * 9. + position.x * 30. + aJ.y * 9.), cos(uT * 8. + position.y * 30.)) * .006 * (.5 + uWindK);
    vec3 p = aI.xyz + lp * aI.w; p.xy += sw * h * h * aI.w;
    p = warp(p); vec3 q = p; shock(q); p = mix(p, q, h * h);
    vP = p; vN = n; vFol = step(.1, aH.y); vAO = aH.y > .1 ? aH.y : .8; vH = h; vD = length(camLocal() - p);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`;
const TREE_F = /* glsl */`${COMMON}
  varying vec3 vP, vN; varying float vFol, vD, vH, vAO;
  void main() {
    vec3 cl = camLocal(), V = normalize(cl - vP), n = normalize(vN) * (gl_FrontFacing ? 1. : -1.);
    float k = vnoise(vP * 9.), k2 = vnoise(vP * vec3(45., 45., 30.)), bark = vnoise(vP * vec3(30., 30., 4.));
    n = normalize(n + (vec3(k, vnoise(vP * 9. + 5.), vnoise(vP * 9. + 9.)) - .5) * (.4 + .6 * vFol) + (vec3(k2, vnoise(vP * 45. + 3.), 0.) - .5) * .8 * vFol);
    vec3 alb = mix(vec3(.035, .026, .018) * (.5 + bark), mix(vec3(.014, .028, .022), vec3(.026, .038, .02), k) * (.55 + .7 * k2), vFol);
    alb *= vAO;
    vec3 L = surf(vP, n, V, .3, .25 * uWet, vFol);
    vec3 fc = mix(uFlC, vec3(1.), .35);
    float rim = pow(1. - abs(dot(n, V)), 3.);
    vec3 c = alb * (uAmb * (1.5 + 2.5 * max(n.z, 0.)) + fc * L.x * 1.3) + fc * alb * L.z * 6. * vFol;
    c += fc * L.y * .015 + (uHaze * .8 + uAmb) * rim * .5 * (.4 + .6 * vH);
    float fog = 1. - exp(-vD * (.008 + .01 * uRain));
    gl_FragColor = vec4(mix(c, uHaze, fog) * uMaster, 1.);
  }`;

// ------------------------------------------------------------------------------------------------ clouds
const CLOUD_V = /* glsl */`${COMMON}
  attribute vec4 aL;                          // local offset (unit), radial fraction
  attribute vec4 aP;                          // puff size, z squash, kind (0 deck 1 tower 2 anvil 3 shelf 4 mammatus 5 scud), random
  attribute vec4 aQ;                          // corner x, y, rotation, atlas tile
  varying vec2 vUv, vUp; varying vec4 vLd; varying vec3 vAmb, vLit; varying float vA, vTile, vIn;
  void main() {
    vec3 c = position, n = normalize(aL.xyz + 1e-4);
    float ch = uChurn, rr = aP.w, kind = aP.z;
    if (kind > 4.5) { float a = uT * (.02 + .02 * rr) + uWOff.x * .002, cs = cos(a), sn = sin(a); c.xy = vec2(cs * c.x - sn * c.y, sn * c.x + cs * c.y); }
    // bass: the puffs churn (slow rolling displacement, swelling)
    c += (.3 + 1.4 * ch) * vec3(sin(uT * .23 + rr * 40. + c.y * .07), cos(uT * .19 + rr * 31. + c.x * .07), .5 * sin(uT * .31 + rr * 17.));
    float ro = uT * (.05 + .25 * ch) * (rr - .5) * 2., cr = cos(ro), sr = sin(ro);
    vec3 lo = aL.xyz * aL.w; lo.xy = vec2(cr * lo.x - sr * lo.y, sr * lo.x + cr * lo.y);
    float bil = vnoise(lo * 1.7 + rr * 23. + vec3(0., 0., uT * (.12 + .35 * ch)));
    lo *= aP.x * (.7 + .5 * bil) * (1. + .1 * ch);
    lo.z *= lo.z < 0. ? aP.y * .45 : aP.y;    // flat bases
    if (kind > 3.5 && kind < 4.5) lo.z = -abs(lo.z) * 1.3;   // mammatus pouches hang
    vec3 p = warp(c + lo);
    float sh = shock(p);
    vec4 wp = modelMatrix * vec4(p, 1.), mv = viewMatrix * wp;
    float sz = aP.x * (.5 + .4 * fract(rr * 91. + aL.w * 13.)) * (kind > 4.5 ? .75 : kind > 3.5 ? .95 : 1.);
    float rot = aQ.z + uT * .04 * (rr - .5), cs = cos(rot), sn = sin(rot);
    vec2 st = kind > 2.5 && kind < 3.5 ? vec2(1.7, .75) : kind > 1.5 && kind < 2.5 ? vec2(1.4, .8) : vec2(1.);
    mv.xy += vec2(cs * aQ.x - sn * aQ.y, sn * aQ.x + cs * aQ.y) * sz * st;
    gl_Position = projectionMatrix * mv;
    vUv = aQ.xy * .5 + .5; vTile = aQ.w;
    float dz = max(-mv.z, .05);
    // the lightning: every channel lights the volume round it; where the light comes from (in the sprite's frame)
    float fl = 0.; vec3 ld = vec3(0.);
    for (int i = 0; i < ${NFL}; i++) { float I = uBA[i].w; if (I <= .001) continue;
      vec3 d = segC(i, p) - p; float R = uBB[i].w, k = I * exp(-dot(d, d) / (R * R)); fl += k; ld += k * d / (length(d) + 1.); }
    fl = fl / (1. + .3 * fl);
    vec3 lv = mat3(modelViewMatrix) * ld; float lw = length(lv) + 1e-4;
    vec2 l2 = lv.xy / lw; vLd = vec4(cs * l2.x + sn * l2.y, -sn * l2.x + cs * l2.y, fl, length(lv.xy) / lw);
    vIn = lv.z / lw;                          // > 0: the light is between us and the puff (front lit), < 0: behind it
    vec3 up = mat3(modelViewMatrix) * vec3(0., 0., 1.); vec2 u2 = normalize(up.xy + 1e-4);
    vUp = vec2(cs * u2.x + sn * u2.y, -sn * u2.x + cs * u2.y);
    // ambient: the faint sky from above, palette glow by height (spectrum), the charge under the base (builds)
    vec3 V = normalize(cameraPosition - wp.xyz), nw = normalize(mat3(modelMatrix) * n);
    float rim = pow(1. - abs(dot(nw, V)), 2.), under = max(-n.z, 0.);
    float hgt = clamp((p.z - ${BASE}. + 2.) / (${TOP - BASE + 4}.), 0., 1.), sp = specAt(hgt);
    vec3 col = mix(uC0, uC1, hgt); col = max(mix(vec3(dot(col, vec3(.333))), col, 1.5), 0.); col = mix(col, vec3(.35, .45, .8) * dot(col, vec3(.4)), .35);
    vec3 amb = uAmb * (1.2 + 2.5 * max(n.z, 0.) + 1.2 * hgt) + col * (.003 + .07 * sp + .015 * rim) * (.5 + .6 * uE) * (1. - .5 * uCalm);
    float near = exp(-length(p.xy - uRc.xy) / 18.);
    amb += mix(uFlC, uC1, .4) * uCharge * (.015 + .14 * under * near) * (.6 + .4 * sin(uT * 30. + rr * 50.));
    vAmb = amb;
    float nearK = mix(.3, 1., smoothstep(3., 16., dz));           // big sprites by the camera take less light
    vec3 lit = uFlC * fl * (.45 + .5 * (1. - aL.w));
    lit += mix(col, vec3(1.), .5) * uThunder * (.12 + .18 * max(n.z, 0.));
    lit += mix(uFlC, vec3(1.), .5) * sh * .8;
    lit *= nearK; lit /= 1. + 1.6 * max(lit.r, max(lit.g, lit.b));   // cap: a lit sprite never burns to white alone
    vLit = lit;
    float op = kind < .5 ? .5 : kind < 1.5 ? .55 : kind < 2.5 ? .42 : kind < 3.5 ? .5 : kind < 4.5 ? .6 : .32;
    vA = op * smoothstep(.6, 3.5, dz) * smoothstep(62., 50., length(p.xy));
  }`;
const CLOUD_F = /* glsl */`
  uniform float uMaster; uniform sampler2D uTex;
  varying vec2 vUv, vUp; varying vec4 vLd; varying vec3 vAmb, vLit; varying float vA, vTile, vIn;
  void main() {
    vec4 t = texture2D(uTex, (vec2(mod(vTile, 2.), floor(vTile * .5)) + vUv) * .5);
    float a = t.a * vA; if (a < .004) discard;
    vec2 n2 = t.xy * 2. - 1.; float nz = sqrt(max(1. - dot(n2, n2), 0.)), thick = t.b;
    vec3 c = vAmb * (.3 + 1.1 * max(dot(n2, vUp) * .8 + nz * .3, 0.)) * (.6 + .4 * thick);
    float side = max(dot(n2, vLd.xy), 0.) * vLd.w, front = max(vIn, 0.) * nz, trans = (1. - thick) * (.5 + .7 * max(-vIn, 0.));
    c += vLit * (.2 + 1.2 * side + .7 * front + 1.4 * trans);
    gl_FragColor = vec4(c * a * uMaster, a * uMaster);
  }`;

// ------------------------------------------------------------------------------------------------ rain shafts + ground mist
const VEIL_V = /* glsl */`${COMMON}
  attribute vec4 aC;                          // x, y, width, seed
  attribute vec4 aK;                          // u (-1..1), v (0..1), kind (0 shaft, 1 mist), -
  varying vec2 vUv; varying float vK, vS; varying vec3 vL;
  void main() {
    vec3 cl = camLocal(), p, ctr; vec4 mv;
    vUv = vec2(aK.x * .5 + .5, aK.y); vK = aK.z; vS = aC.w * 17.;
    if (aK.z < .5) {                          // a rain shaft hanging from the cloud base, its foot blown downwind
      float a = uT * .006 + aC.w * 2., cs = cos(a), sn = sin(a); vec2 c = vec2(cs * aC.x - sn * aC.y, sn * aC.x + cs * aC.y);
      float zb = terrH(c) - 1., zt = ${BASE}. + 1.5;
      vec2 to = c - cl.xy; to /= length(to) + 1e-3; vec2 rt = vec2(-to.y, to.x);
      p = vec3(c + rt * aK.x * aC.z * .5, mix(zb, zt, aK.y)); p.xy += uWind.xy * .45 * (1. - aK.y);
      ctr = vec3(c, mix(zb, zt, .4)); p = warp(p); mv = modelViewMatrix * vec4(p, 1.);
      float dc = length(cl.xy - c);
      vL = (uHaze * 3. + uAmb * 2. + mix(uFlC, vec3(1.), .4) * (flashAt(ctr) * .35 + .3 * uThunder)) * uRain * smoothstep(6., 16., dc) * (.6 + .4 * uBright);
    } else {                                  // a wisp of ground mist drifting with the wind, round the viewer
      vec2 c = aC.xy + uWOff * .7; c = cl.xy + mod(c - cl.xy + 45., 90.) - 45.;
      ctr = vec3(c, terrH(c) + 1. + 1.8 * fract(aC.w * 7.)); p = warp(ctr);
      mv = modelViewMatrix * vec4(p, 1.); mv.xy += aK.xy * vec2(1., .3) * aC.z * (1. + .1 * sin(uT * .3 + vS));
      vUv = aK.xy * .5 + .5;
      float dz = -mv.z;
      vL = (uHaze * 1.2 + uAmb * 1.5 + mix(uFlC, vec3(1.), .3) * (flashAt(ctr) * .2 + .15 * uThunder)) * smoothstep(2., 8., dz) * (.5 + .5 * uWet);
    }
    gl_Position = projectionMatrix * mv;
  }`;
const VEIL_F = /* glsl */`
  uniform float uT, uMaster;
  varying vec2 vUv; varying float vK, vS; varying vec3 vL;
  float h31(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float vn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
  void main() {
    float a;
    if (vK < .5) {
      float s = vn(vec3(vUv.x * 22., vUv.y * 2.5 + uT * 2.4, vS)) * .55 + vn(vec3(vUv.x * 70., vUv.y * 7. + uT * 5., vS + 3.)) * .45;
      float e = smoothstep(0., .3, vUv.x) * smoothstep(1., .7, vUv.x) * smoothstep(0., .1, vUv.y) * smoothstep(1., .7, vUv.y);
      e *= .3 + .7 * vn(vec3(vUv.x * 3., vUv.y * 1.2 + uT * .25, vS + 9.));
      a = e * (.25 + .75 * s * s);
    } else {
      vec2 q = vUv * 2. - 1.; float r = dot(q, q);
      a = exp(-r * 3.) * (.35 + .65 * vn(vec3(q * 2.5 + vec2(uT * .15, 0.), vS))) * .8;
    }
    gl_FragColor = vec4(vL * a * uMaster, 1.);
  }`;

// ------------------------------------------------------------------------------------------------ rain
const RAIN_V = /* glsl */`${COMMON}
  attribute vec4 aR;                          // x, y, phase, speed (randoms)
  attribute vec2 aE;                          // 0 head / 1 tail, set (0 round the viewer, 1 the whole storm)
  varying vec3 vCol;
  void main() {
    vec3 cl = camLocal(); float spd = 8.5 * (.8 + .4 * aR.w) * (1. + .2 * uBuild);
    vec3 vel = vec3(uWind.xy, -spd), p; float fade;
    if (aE.y < .5) {                          // a 26 x 26 x 18 m box that wraps round the viewer
      vec3 Bx = vec3(26., 26., 18.);
      p = aR.xyz * Bx + vec3(uWOff, -uFall * (.8 + .4 * aR.w));
      p = cl + mod(p - cl + Bx * .5, Bx) - Bx * .5;
      float dd = length(p - cl); fade = smoothstep(12.5, 8., dd) * step(terrH(p.xy), p.z) * step(p.z, 15.) * (1. - uSat);
    } else {
      float a = aR.y * PI2, r = 60. * sqrt(aR.x); vec2 xy = vec2(cos(a), sin(a)) * r;
      float zt = ${BASE}. + 1.5, zb = terrH(xy), H = zt - zb, life = fract(aR.z + uFall * (.8 + .4 * aR.w) / H);
      p = vec3(xy + uWind.xy * (life - .5) * H / spd, zt - life * H);
      fade = smoothstep(60., 48., r) * smoothstep(8., 14., length(p - cl)) * smoothstep(0., .06, life) * smoothstep(1., .97, life);
    }
    float L = .05 + .03 * uBuild + .02 * uThunder;              // the streak = ~.05 s of fall
    p -= aE.x * vel * L;
    p = warp(p);
    float sh = shock(p);
    float keep = step(h11(aR.x * 91.3 + aR.y * 17.1), uRain);
    float hat = step(.82, h11(aR.x * 311.7 + uHatSeed)) * uHat;
    float fl = flashAt(p);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    float dz = -mv.z; fade *= smoothstep(.3, 2., dz);
    float g = (.03 + .04 * uE + .3 * hat + .25 * fl + .06 * uThunder + .35 * sh) * (1. - .75 * aE.x) * (aE.y < .5 ? 1. : .7);
    vCol = mix(uC1 * .6 + vec3(.12, .14, .18), vec3(1.), clamp(.3 * fl + .5 * uThunder, 0., 1.)) * g * keep * fade * uBright;
    gl_Position = projectionMatrix * mv;
  }`;
const LINE_F = /* glsl */`
  uniform float uMaster; varying vec3 vCol;
  void main() { gl_FragColor = vec4(vCol * uMaster, 1.); }`;

// crown splashes on the ground
const SPL_V = /* glsl */`${COMMON}
  attribute vec4 aS;
  varying vec3 vCol; varying float vLife;
  void main() {
    vec3 cl = camLocal();
    float rate = 1.6 + 1.2 * aS.w, lt = uT * rate + aS.z, cyc = floor(lt), life = fract(lt);
    float hx = h11(cyc * 13.7 + aS.x * 711.), hy = h11(cyc * 7.3 + aS.y * 513.);
    vec2 xy = aS.w < .65 ? cl.xy + (vec2(hx, hy) - .5) * 22. : vec2(cos(hy * PI2), sin(hy * PI2)) * 50. * sqrt(hx);
    vec3 p = warp(vec3(xy, terrH(xy) + .02));
    float keep = step(h11(cyc * 3.1 + aS.x * 97.), uRain);
    float hat = step(.7, h11(aS.y * 311.7 + uHatSeed)) * uHat;
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    float dz = max(-mv.z, .1);
    gl_PointSize = clamp((.07 + .14 * life) * projectionMatrix[1][1] * uResY * .5 / dz, 1., 40.);
    float fl = flashAt(p + vec3(0., 0., 2.));
    vLife = life;
    vCol = mix(uC1 * .5 + vec3(.15, .17, .2), vec3(1.), clamp(fl * .5, 0., 1.)) * (.12 + .7 * hat + .6 * fl + .3 * uThunder) * (1. - life) * keep * uBright * smoothstep(1., 3., dz) * smoothstep(40., 15., dz);
    gl_Position = projectionMatrix * mv;
  }`;
const SPL_F = /* glsl */`
  uniform float uMaster; varying vec3 vCol; varying float vLife;
  void main() {
    vec2 q = gl_PointCoord - .5; q.y = -q.y;                  // y up
    float R = .12 + .3 * vLife;
    vec2 e = vec2(q.x, (q.y + .25) * 3.);                    // the crown: a flattened ring at the foot
    float ring = exp(-pow((length(e) - R) * 14., 2.)) * step(-.3, q.y);
    float dr = 0.;                                           // droplets thrown up and out
    for (int k = 0; k < 5; k++) { float fk = float(k), ax = (fk - 2.) * .09 * (1. + vLife * 1.5), ay = -.22 + vLife * (.9 - .1 * abs(fk - 2.)) - vLife * vLife * .8;
      vec2 d = q - vec2(ax, ay); dr += exp(-dot(d, d) * 900.); }
    float a = ring + dr * (1. - vLife * .5);
    if (a < .01) discard;
    gl_FragColor = vec4(vCol * a * uMaster, 1.);
  }`;

// blown debris (leaves, twigs) round the viewer
const DEB_V = /* glsl */`${COMMON}
  attribute vec4 aD;
  varying vec3 vCol; varying float vA, vRot, vFlip;
  void main() {
    vec3 cl = camLocal();
    vec2 xy = aD.xy * 34. + uWOff * (1.1 + .4 * aD.z) + vec2(sin(uT * .7 + aD.z * 20.), cos(uT * .6 + aD.w * 20.)) * 1.5;
    xy = cl.xy + mod(xy - cl.xy + 17., 34.) - 17.;
    float z = terrH(xy) + .2 + (.5 + 6. * aD.z * aD.z) * (.25 + .75 * uWindK) + .6 * sin(uT * 2.3 + aD.w * 30.);
    vec3 p = warp(vec3(xy, z)); float sh = shock(p);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    float dz = max(-mv.z, .1);
    gl_PointSize = clamp((.05 + .06 * aD.w) * projectionMatrix[1][1] * uResY * .5 / dz, 1., 24.);
    vRot = uT * (3. + 6. * aD.w) + aD.z * 30.; vFlip = sin(uT * (4. + 5. * aD.z) + aD.w * 40.);
    float fl = flashAt(p + vec3(0., 0., 3.));
    vCol = (vec3(.03, .028, .02) + mix(uFlC, vec3(1.), .4) * (fl * .25 + .15 * uThunder + .6 * sh)) ;
    vA = smoothstep(.5, 2., dz) * smoothstep(17., 12., length(xy - cl.xy)) * (.25 + .75 * uWindK) * uBright;
    gl_Position = projectionMatrix * mv;
  }`;
const DEB_F = /* glsl */`
  uniform float uMaster; varying vec3 vCol; varying float vA, vRot, vFlip;
  void main() {
    vec2 q = gl_PointCoord - .5; float c = cos(vRot), s = sin(vRot); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    q.y /= max(abs(vFlip), .15);
    float d = dot(q * vec2(2.4, 1.), q * vec2(2.4, 1.)) * 4.; if (d > 1.) discard;
    float a = vA * .85;
    gl_FragColor = vec4(vCol * (.6 + .4 * vFlip) * a * uMaster, a * uMaster);
  }`;

// ------------------------------------------------------------------------------------------------ lightning
const BOLT_GLSL = /* glsl */`
  uniform vec4 uBolt[${NB}];                  // t0, power, leader speed m/s, -
  uniform vec4 uBoltX[${NB}];                 // restrike times (s after the return stroke, < 0 = none), main length
  float boltI(int i, float d, float w, out float glow) {
    vec4 b = uBolt[i], x = uBoltX[i]; glow = 0.;
    float e = uT - b.x; if (e < 0. || e > 3. || b.y <= 0.) return 0.;
    float lead = d / b.z, er = x.w / b.z, I;
    if (e < er) {                             // the stepped leader: a hot tip racing down, the path dimly lit behind it
      float tip = (e - lead) * b.z;
      I = step(lead, e) * (.2 * w + .45 * exp(-tip * .5) * w) + exp(-tip * tip * .25) * 1.2 * step(-2., tip);
    } else {                                  // the return stroke, restrikes (main channel), afterglow
      float y = e - er, main = step(.9, w);
      I = w * (3. * exp(-y * 12.) + .5 * exp(-y * 3.5));
      for (int k = 0; k < 3; k++) { float tk = x[k]; if (tk > 0. && y > tk) I += (.25 + .75 * main) * w * 2.2 * exp(-(y - tk) * 26.); }
      glow = w * (.35 + .65 * main) * exp(-y * 1.6) * b.y;   // the channel keeps glowing (ionised air), in colour
    }
    return I * b.y;
  }`;
const BLINE_V = /* glsl */`${COMMON}${BOLT_GLSL}
  attribute vec4 aB;                          // slot, d, weight, visibility (in the cloud = dimmer)
  varying vec3 vCol;
  void main() {
    float gl, I = boltI(int(aB.x + .5), aB.y, aB.z, gl) * aB.w;
    vCol = mix(uFlC, vec3(1.), clamp(I * .4, 0., 1.)) * min(I, 6.) * .7 + mix(uFlC, uC1, .5) * gl * .25;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(warp(position), 1.);
  }`;
const RIB_V = /* glsl */`${COMMON}${BOLT_GLSL}
  attribute vec3 aA, aZ; attribute vec4 aI; attribute vec4 aS;   // ends; slot, dA, dB, weight; side, end, width, visibility
  varying vec3 vCol; varying float vSide, vI, vG;
  void main() {
    float d = mix(aI.y, aI.z, aS.y);
    vI = boltI(int(aI.x + .5), d, aI.w, vG) * aS.w; vG *= aS.w; vSide = aS.x;
    mat4 mvm = modelViewMatrix;
    vec4 a = mvm * vec4(warp(aA), 1.), b = mvm * vec4(warp(aZ), 1.);
    vec4 p = mix(a, b, aS.y);
    vec3 dir = b.xyz - a.xyz; dir = length(dir) > 1e-5 ? normalize(dir) : vec3(1., 0., 0.);
    vec3 n = cross(dir, normalize(p.xyz)); n = length(n) > 1e-5 ? normalize(n) : vec3(0., 1., 0.);
    float on = step(.02, vI + vG);
    float wd = aS.z * (1. + .5 * clamp(vI, 0., 3.)) * on * 4.;   // the quad carries core + glow + halo
    wd = max(wd, .006 * -p.z * on);           // never thinner than ~a few px
    p.xyz += n * aS.x * wd + dir * (aS.y * 2. - 1.) * wd * .15;   // overlap the joints
    vCol = mix(uFlC, vec3(1.), .2);
    gl_Position = projectionMatrix * p;
  }`;
const RIB_F = /* glsl */`
  uniform float uMaster; uniform vec3 uC1; varying vec3 vCol; varying float vSide, vI, vG;
  void main() {
    float s2 = vSide * vSide, core = exp(-s2 * 70.), mid = exp(-s2 * 12.), halo = exp(-s2 * 3.) - exp(-3.);
    float I = min(vI, 7.);
    vec3 c = (vec3(1.) * core * 1.1 + mix(vCol, vec3(1.), .4) * mid * .4 + vCol * halo * .2) * I;
    c += mix(vCol, uC1, .5) * (core * .5 + mid * .4 + halo * .12) * min(vG, 2.);
    gl_FragColor = vec4(c * uMaster, 1.);
  }`;

const blend = { blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, transparent: true, toneMapped: false };
const over = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, depthTest: true, transparent: true, toneMapped: false };

// a procedural cauliflower atlas: 2 x 2 tiles of billowing lumps -> RGBA = normal xy, thickness, density
function cloudTex() {
  const S = 256, T = 128, D = new Uint8Array(S * S * 4), R = rng(911), h = new Float32Array(T * T);
  const vh = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vn = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    return (vh(ix, iy) * (1 - ux) + vh(ix + 1, iy) * ux) * (1 - uy) + (vh(ix, iy + 1) * (1 - ux) + vh(ix + 1, iy + 1) * ux) * uy; };
  const fbm = (x, y) => .5 * vn(x, y) + .25 * vn(x * 2.1, y * 2.1) + .125 * vn(x * 4.3, y * 4.3) + .0625 * vn(x * 8.7, y * 8.7);
  for (let tile = 0; tile < 4; tile++) {
    const L = [];
    const nb = 6 + (R() * 4 | 0);
    for (let i = 0; i < nb; i++) { const a = R() * TAU, r = .5 * Math.sqrt(R()); L.push([Math.cos(a) * r, Math.sin(a) * r * .8 + .05, .26 + .2 * R()]); }
    for (let i = 0; i < 22; i++) { const a = R() * TAU, r = .45 + .2 * R(); L.push([Math.cos(a) * r, Math.sin(a) * r * .85 + .05, .08 + .12 * R()]); }
    let mx = 0;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const u = (x + .5) / T * 2 - 1, v = (y + .5) / T * 2 - 1; let m = 0;
      for (const l of L) { const dx = u - l[0], dy = v - l[1], q = l[2] * l[2] - dx * dx - dy * dy; if (q > 0) m = Math.max(m, Math.sqrt(q)); }
      m += .07 * (fbm(u * 5 + tile * 17, v * 5) - .5) + .025 * (fbm(u * 18 + tile * 5, v * 18) - .5);
      m *= sst(1, .72, Math.hypot(u, v));
      h[y * T + x] = Math.max(m, 0); mx = Math.max(mx, m);
    }
    const ox = (tile % 2) * T, oy = (tile >> 1) * T;
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const hm = h[y * T + x], gx = (h[y * T + Math.min(x + 1, T - 1)] - h[y * T + Math.max(x - 1, 0)]) * T / 4, gy = (h[Math.min(y + 1, T - 1) * T + x] - h[Math.max(y - 1, 0) * T + x]) * T / 4;
      let nx = -gx, ny = -gy; const nl = Math.hypot(nx, ny, 1); nx /= nl; ny /= nl;
      const u = (x + .5) / T * 2 - 1, v = (y + .5) / T * 2 - 1;
      const den = sst(0, .2, hm) * clamp(.35 + 1.1 * fbm(u * 6 + tile * 3, v * 6) - .25 * (1 - sst(0, .3, hm)));
      const k = ((oy + y) * S + ox + x) * 4;
      D[k] = (nx * .5 + .5) * 255; D[k + 1] = (ny * .5 + .5) * 255; D[k + 2] = clamp(hm / mx) * 255; D[k + 3] = clamp(den) * 255;
    }
  }
  const t = new THREE.DataTexture(D, S, S, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

export class Thunderstorm extends World {
  static ownDrop = true;   // stages its own drop flash: the director's global drop flash is kept light
  static title = 'THUNDERSTORM'; static flavors = { psy: 1, techno: 1.3, peak: 1.4 }; static calm = 0.35;
  constructor(s) {
    super(s);
    const U = this.U = {
      uT: { value: 0 }, uMaster: { value: 1 }, uBright: { value: 1 }, uChurn: { value: 0 }, uHat: { value: 0 }, uHatSeed: { value: 0 },
      uRain: { value: .5 }, uBuild: { value: 0 }, uCharge: { value: 0 }, uSuck: { value: 0 }, uTwist: { value: 0 }, uBreath: { value: 0 },
      uResY: { value: 720 }, uThunder: { value: 0 }, uShockT: { value: 99 }, uE: { value: .5 }, uCalm: { value: 0 },
      uWet: { value: .8 }, uSat: { value: 0 }, uFall: { value: 0 }, uWindK: { value: .3 }, uWOff: { value: new THREE.Vector2() }, uInvM: { value: new THREE.Matrix4() },
      uPc: { value: new THREE.Vector3() }, uShockP: { value: new THREE.Vector3() }, uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() },
      uFlC: { value: new THREE.Color(1, 1, 1) }, uRc: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3() },
      uAmb: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() },
      uBA: { value: [...Array(NFL)].map(() => new THREE.Vector4()) }, uBB: { value: [...Array(NFL)].map(() => new THREE.Vector4(0, 0, 0, 10)) },
      uSpec: { value: new Float32Array(SPEC_N) },
      uBolt: { value: [...Array(NB)].map(() => new THREE.Vector4(-99, 0, 500, 0)) }, uBoltX: { value: [...Array(NB)].map(() => new THREE.Vector4(-1, -1, -1, 10)) },
      uHit: { value: [...Array(NB)].map(() => new THREE.Vector4(0, 0, -99, 0)) }, uTex: { value: cloudTex() },
    };
    const mat = (v, f, x = blend) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: v, fragmentShader: f, ...x });
    const opq = (v, f, side = THREE.FrontSide) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: v, fragmentShader: f, side, toneMapped: false });
    const add = (o, name, ro = 0) => { o.frustumCulled = false; o.name = name; o.renderOrder = ro; this.group.add(o); return o; };
    this.buildClouds(); this.buildRain(); this.buildGround(); this.buildTrees(); this.buildVeils(); this.buildBolts();
    this.sky = add(new THREE.Mesh(new THREE.SphereGeometry(170, 48, 24), mat(SKY_V, SKY_F, { ...blend, side: THREE.BackSide })), 'sky', -2);
    this.ground = add(new THREE.Mesh(this.gGround, opq(GROUND_V, GROUND_F)), 'ground');
    this.treeM = this.gTrees.map((g, i) => add(new THREE.Mesh(g, opq(TREE_V, TREE_F, THREE.DoubleSide)), 'trees' + i));
    this.splM = add(new THREE.Points(this.gSpl, mat(SPL_V, SPL_F)), 'splash', 1);
    this.cloudM = add(new THREE.Mesh(this.gCloud, mat(CLOUD_V, CLOUD_F, over)), 'clouds', 2);
    add(new THREE.LineSegments(this.gBL, mat(BLINE_V, LINE_F)), 'boltlines', 3);
    add(new THREE.Mesh(this.gRib, mat(RIB_V, RIB_F)), 'ribbons', 3);
    this.veilM = add(new THREE.Mesh(this.gVeil, mat(VEIL_V, VEIL_F)), 'veils', 4);
    add(new THREE.LineSegments(this.gRain, mat(RAIN_V, LINE_F)), 'rain', 5);
    this.debM = add(new THREE.Points(this.gDeb, mat(DEB_V, DEB_F, over)), 'debris', 6);
    this.solids = [this.ground, ...this.treeM];
    // state
    this.bolts = [...Array(NB)].map(() => ({ t0: -99, pow: 0, sp: 500, rs: [-1, -1, -1], L: 10, A: [0, 0, 0], B: [0, 0, 0], R: 10, ground: false }));
    this.sheets = [{ p: [0, 0, 8], a: 0, t2: -1, a2: 0 }, { p: [0, 0, 8], a: 0, t2: -1, a2: 0 }]; this.sheetN = 0;
    this.kk = 0; this.sn = 0; this.hatS = 0; this.e = .5; this.churn = 0; this.build = 0; this.calmS = 0; this.thunder = 0; this.shockT = 99;
    this.rain = .5; this.wet = .8; this.windA = Math.random() * TAU; this.windK = .3; this.wox = 0; this.woy = 0; this.fall = 0;
    this.dropSeen = null; this.lastB = null; this.lastSub = -1; this.sortN = 0; this.sortAt = [1e9, 0, 0];
    this.spec = new Float32Array(SPEC_N); this.prevSpec = new Float32Array(SPEC_N);
    this.tmpV = new THREE.Vector3(); this.tmpQ = new THREE.Vector3(); this.tmpM = new THREE.Matrix4();
  }

  // ---------------------------------------------------------------------------------------------- build
  buildClouds() {
    const R = rng(4242), P = [];
    const puff = (x, y, z, sz, sq, kind) => P.push([x, y, z, sz, sq, kind, R()]);
    for (let i = 0; i < 80; i++) {                                    // ragged deck (gaps to see the ground through)
      const a = R() * TAU, r = 7 + 37 * Math.sqrt(R());
      if (R() < .22) continue;
      puff(Math.cos(a) * r, Math.sin(a) * r, BASE + 1.4 * R(), 3 + 2.6 * R(), .5, 0);
    }
    this.towers = [];
    const NT = 5, a0 = R() * TAU;
    for (let t = 0; t < NT; t++) {                                     // towers round the cavern: billowing columns
      const a = a0 + t / NT * TAU + (R() - .5) * .6, r = 11 + 6 * R(), top = 15 + 6 * R();
      const cx = Math.cos(a) * r, cy = Math.sin(a) * r; this.towers.push([cx, cy, top]);
      for (let z = BASE + 1; z < top; z += 1.5) {
        const k = (z - BASE) / (top - BASE), w = 3.4 + 1.5 * Math.sin(k * 3) + 1.2 * k;
        for (let j = 0; j < 3; j++) puff(cx + (R() - .5) * w, cy + (R() - .5) * w, z + R(), 2.6 + 1.8 * R(), .85, 1);
      }
      for (let j = 0; j < 7; j++) puff(cx + (R() - .5) * 6, cy + (R() - .5) * 6, top + R() * 1.8, 2.4 + 1.8 * R(), .8, 1);   // cauliflower top
    }
    for (let i = 0; i < 56; i++) {                                    // the anvil overhead, spreading downwind
      const a = R() * TAU, r = 4 + 34 * Math.sqrt(R());
      puff(Math.cos(a) * r + 6, Math.sin(a) * r, TOP - 1 + 2.5 * R() - r * .03, 4 + 3 * R(), .35, 2);
    }
    for (let i = 0; i < 90; i++) {                                    // mammatus: pouches hanging under the anvil's edge
      const a = R() * TAU, r = 18 + 20 * Math.sqrt(R());
      puff(Math.cos(a) * r + 6, Math.sin(a) * r, TOP - 2.2 - r * .03 + R() * .6, 1.1 + .7 * R(), 1, 4);
    }
    for (let i = 0; i < 44; i++) {                                    // shelf / wall cloud far out, hanging low, in tiers
      const a = R() * TAU, r = 30 + 12 * R();
      puff(Math.cos(a) * r, Math.sin(a) * r, BASE - 2.5 + 2 * R() - (R() < .3 ? 1.5 : 0), 3 + 2 * R(), .5, 3);
    }
    for (let i = 0; i < 40; i++) {                                    // scud: ragged fragments racing under the base
      const a = R() * TAU, r = 10 + 34 * Math.sqrt(R());
      puff(Math.cos(a) * r, Math.sin(a) * r, BASE - 3 - 3 * R(), 1.4 + 1.2 * R(), .5, 5);
    }
    this.puffs = P;
    const cnt = P.map((p) => Math.round(clamp(p[3] * p[3] * 2.2 * SPK, p[5] === 4 ? 5 : 8, 70)));
    const N = cnt.reduce((a, b) => a + b, 0);
    const pos = new Float32Array(N * 12), aL = new Float32Array(N * 16), aP = new Float32Array(N * 16), aQ = new Float32Array(N * 16);
    this.blk = []; let k = 0;
    const C = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    P.forEach((p, pi) => {
      const sp = [];
      for (let i = 0; i < cnt[pi]; i++) {
        let x, y, z, l; do { x = R() * 2 - 1; y = R() * 2 - 1; z = R() * 2 - 1; l = x * x + y * y + z * z; } while (l > 1 || l < 1e-4);
        l = Math.sqrt(l); const rf = R() < .75 ? .7 + .3 * Math.sqrt(R()) : .15 + .55 * R();   // mostly near the surface
        sp.push([x / l, y / l, z / l, rf]);
      }
      sp.sort((a, b) => a[3] - b[3]);                                 // the core first, the surface over it
      this.blk.push([k, sp.length]);
      for (const s of sp) {
        const rot = R() * TAU, tile = (R() * 4) | 0;
        for (let v = 0; v < 4; v++) {
          const q = k * 4 + v;
          pos.set([p[0], p[1], p[2]], q * 3); aL.set(s, q * 4); aP.set([p[3], p[4], p[5], p[6]], q * 4); aQ.set([C[v][0], C[v][1], rot, tile], q * 4);
        }
        k++;
      }
    });
    const g = this.gCloud = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aL', new THREE.BufferAttribute(aL, 4));
    g.setAttribute('aP', new THREE.BufferAttribute(aP, 4)); g.setAttribute('aQ', new THREE.BufferAttribute(aQ, 4));
    this.cIdx0 = new Uint32Array(N * 6); for (let i = 0; i < N; i++) { const o = i * 4; this.cIdx0.set([o, o + 1, o + 2, o + 2, o + 1, o + 3], i * 6); }
    this.cIdx = new THREE.BufferAttribute(this.cIdx0.slice(), 1); this.cIdx.setUsage(THREE.DynamicDrawUsage); g.setIndex(this.cIdx);
    this.pd = new Float32Array(P.length); this.pord = [...P.keys()];
    // a coarse occupancy grid of the cloud mass (2 m cells): a lightning channel inside it is seen through the cloud
    const G = this.occ = new Uint8Array(60 * 60 * 18);
    for (const p of P) {
      const rr = p[3] * .75, rz = rr * p[4];
      for (let z = Math.floor((p[2] - rz + 6) / 2); z <= Math.floor((p[2] + rz + 6) / 2); z++) for (let y = Math.floor((p[1] - rr + 60) / 2); y <= Math.floor((p[1] + rr + 60) / 2); y++) for (let x = Math.floor((p[0] - rr + 60) / 2); x <= Math.floor((p[0] + rr + 60) / 2); x++) {
        if (x < 0 || y < 0 || z < 0 || x >= 60 || y >= 60 || z >= 18) continue;
        const dx = x * 2 - 59 - p[0], dy = y * 2 - 59 - p[1], dz = (z * 2 - 5 - p[2]) / p[4];
        if (dx * dx + dy * dy + dz * dz < rr * rr * 1.3) G[(z * 60 + y) * 60 + x] = 1;
      }
    }
    this.stats = { puffs: P.length, sprites: N };
  }
  inCloud(p) {
    const x = Math.floor((p[0] + 60) / 2), y = Math.floor((p[1] + 60) / 2), z = Math.floor((p[2] + 6) / 2);
    return x < 0 || y < 0 || z < 0 || x >= 60 || y >= 60 || z >= 18 ? 0 : this.occ[(z * 60 + y) * 60 + x];
  }
  // back-to-front per puff (the sprites are blended "over")
  sortPuffs(cx, cy, cz) {
    const P = this.puffs, d = this.pd, o = this.pord, src = this.cIdx0, dst = this.cIdx.array;
    for (let i = 0; i < P.length; i++) { const p = P[i], dx = p[0] - cx, dy = p[1] - cy, dz = p[2] - cz; d[i] = dx * dx + dy * dy + dz * dz; }
    o.sort((a, b) => d[b] - d[a]);
    let w = 0; for (const i of o) { const [s, n] = this.blk[i]; dst.set(src.subarray(s * 6, (s + n) * 6), w); w += n * 6; }
    this.cIdx.needsUpdate = true;
  }
  buildRain() {
    const R = rng(77), N = NRAIN, aR = new Float32Array(N * 8), aE = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const r = [R(), R(), R(), R()]; aR.set(r, i * 8); aR.set(r, i * 8 + 4);
      const set = i < N * .6 ? 0 : 1; aE.set([0, set, 1, set], i * 4);
    }
    const g = this.gRain = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('aR', new THREE.BufferAttribute(aR, 4)); g.setAttribute('aE', new THREE.BufferAttribute(aE, 2));
    const S = new Float32Array(NSPL * 4); for (let i = 0; i < NSPL * 4; i++) S[i] = R();
    const gs = this.gSpl = new THREE.BufferGeometry();
    gs.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NSPL * 3), 3)); gs.setAttribute('aS', new THREE.BufferAttribute(S, 4));
    const Dd = new Float32Array(NDEB * 4); for (let i = 0; i < NDEB * 4; i++) Dd[i] = R();
    const gd = this.gDeb = new THREE.BufferGeometry();
    gd.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NDEB * 3), 3)); gd.setAttribute('aD', new THREE.BufferAttribute(Dd, 4));
  }
  buildGround() {                                                     // a polar heightfield: fine near the middle
    const NR = 120, NA = 240, RM = 115, pos = [], nor = [], idx = [];
    const ring = (i) => RM * Math.pow(i / NR, 1.7);
    pos.push(0, 0, terrH(0, 0)); nor.push(0, 0, 1);
    for (let i = 1; i <= NR; i++) {
      const r = ring(i);
      for (let j = 0; j < NA; j++) {
        const a = j / NA * TAU, x = Math.cos(a) * r, y = Math.sin(a) * r, e = .25;
        pos.push(x, y, terrH(x, y));
        const nx = terrH(x - e, y) - terrH(x + e, y), ny = terrH(x, y - e) - terrH(x, y + e), l = Math.hypot(nx, ny, 2 * e);
        nor.push(nx / l, ny / l, 2 * e / l);
      }
    }
    for (let j = 0; j < NA; j++) idx.push(0, 1 + j, 1 + (j + 1) % NA);
    for (let i = 1; i < NR; i++) for (let j = 0; j < NA; j++) {
      const a = 1 + (i - 1) * NA + j, b = 1 + (i - 1) * NA + (j + 1) % NA, c = a + NA, d = b + NA;
      idx.push(a, c, b, b, c, d);
    }
    const g = this.gGround = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  }
  buildTrees() {
    const R = rng(1234);
    const mk = () => ({ p: [], n: [], h: [], i: [] });
    const vtx = (m, p, n, h, f) => { m.p.push(...p); m.n.push(...n); m.h.push(h, f); return m.p.length / 3 - 1; };
    const cyl = (m, A, B, r0, r1, sides, H) => {                       // a tapered limb A -> B
      const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = Math.hypot(...d), t = d.map((v) => v / L);
      let u = Math.abs(t[2]) < .9 ? [0, 0, 1] : [1, 0, 0]; u = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
      const ul = Math.hypot(...u); u = u.map((v) => v / ul); const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
      const s0 = m.p.length / 3;
      for (let e = 0; e < 2; e++) for (let k = 0; k < sides; k++) {
        const a = k / sides * TAU, c = Math.cos(a), s = Math.sin(a), r = e ? r1 : r0, P = e ? B : A, nn = [u[0] * c + w[0] * s, u[1] * c + w[1] * s, u[2] * c + w[2] * s];
        vtx(m, [P[0] + nn[0] * r, P[1] + nn[1] * r, P[2] + nn[2] * r], nn, P[2] / H, 0);
      }
      for (let k = 0; k < sides; k++) { const a = s0 + k, b = s0 + (k + 1) % sides; m.i.push(a, b, a + sides, b, b + sides, a + sides); }
    };
    const blob = (m, c, rad, H) => {                                    // a lumpy foliage mass
      const NL = 8, NT = 5, s0 = m.p.length / 3, ph = R() * 9;
      for (let t = 0; t <= NT; t++) for (let l = 0; l < NL; l++) {
        const th = t / NT * Math.PI, ph2 = l / NL * TAU, n = [Math.sin(th) * Math.cos(ph2), Math.sin(th) * Math.sin(ph2), Math.cos(th)];
        const j = (t === 0 || t === NT) ? 1 : .78 + .4 * R() + .1 * Math.sin(ph2 * 3 + ph);
        const p = [c[0] + n[0] * rad * j, c[1] + n[1] * rad * j, c[2] + n[2] * rad * j * .85];
        vtx(m, p, n, p[2] / H, clamp((.45 + .35 * (n[2] * .5 + .5)) * (.55 + (j - .78) * 1.6), .2, 1));
      }
      for (let t = 0; t < NT; t++) for (let l = 0; l < NL; l++) {
        const a = s0 + t * NL + l, b = s0 + t * NL + (l + 1) % NL; m.i.push(a, a + NL, b, b, a + NL, b + NL);
      }
    };
    // conifer (height 1): trunk + 8 drooping tiers with star-shaped ragged rims
    const con = mk();
    cyl(con, [0, 0, -.05], [0, 0, .5], .028, .012, 6, 1);
    for (let k = 0; k < 8; k++) {
      const z0 = .1 + k * .1, z1 = z0 + .22, Rr = .34 * (1 - k / 8.6) + .03, sides = 16, s0 = con.p.length / 3;
      vtx(con, [0, 0, z1], [0, 0, 1], z1, .9);
      for (let j = 0; j < sides; j++) {
        const a = j / sides * TAU + k * .7, c = Math.cos(a), s = Math.sin(a), jr = (j % 2 ? .62 + .15 * R() : .95 + .25 * R()) * Rr;
        vtx(con, [c * jr * .5, s * jr * .5, z1 - (z1 - z0) * .5], [c * .7, s * .7, .7], z1 - (z1 - z0) * .5, .5 + .2 * R());
        vtx(con, [c * jr, s * jr, z0 - .03 - .04 * R()], [c * .8, s * .8, .3], z0, j % 2 ? .6 : 1);
      }
      const uc = vtx(con, [0, 0, z0 + .05], [0, 0, -1], z0, .2);
      for (let j = 0; j < sides; j++) {
        const m0 = s0 + 1 + j * 2, m1 = s0 + 1 + ((j + 1) % sides) * 2;
        con.i.push(s0, m0, m1, m0, m0 + 1, m1, m1, m0 + 1, m1 + 1, m0 + 1, uc, m1 + 1);
      }
    }
    // broadleaf (height ~.95): bent trunk, boughs, a crown of lumpy masses
    const brd = mk();
    const T1 = [.02, -.01, .25], T2 = [-.01, .02, .45];
    cyl(brd, [0, 0, -.05], T1, .05, .036, 7, 1); cyl(brd, T1, T2, .036, .026, 7, 1);
    const crown = [];
    for (let b = 0; b < 4; b++) {
      const a = b / 4 * TAU + R() * .8, r = .14 + .1 * R(), E = [Math.cos(a) * r, Math.sin(a) * r, .58 + .12 * R()];
      cyl(brd, b < 2 ? T1 : T2, E, .022, .01, 5, 1); crown.push(E);
    }
    crown.push([0, 0, .74]);
    for (let b = 0; b < 9; b++) { const C = crown[b % crown.length]; blob(brd, [C[0] + (R() - .5) * .14, C[1] + (R() - .5) * .14, C[2] + (R() - .3) * .12], .13 + .08 * R(), 1); }
    // instances: forests on the hills, a few lone trees in the valley
    const inst = [[], []];
    let tries = 0;
    while ((inst[0].length + inst[1].length) < (LO ? 90 : 230) && tries++ < 20000) {
      const a = R() * TAU, r = 5 + 75 * Math.sqrt(R()), x = Math.cos(a) * r, y = Math.sin(a) * r;
      const f = Math.sin(x * .09 + 1) * Math.sin(y * .08 + 2) + .4 * Math.sin(x * .2 - y * .17);
      if (r > 12 && f < .05 && R() > .06) continue;                  // clustered
      if (r < 12 && R() > .25) continue;
      const z = terrH(x, y), kind = r > 60 || R() < .4 ? 0 : 1;
      let H = kind ? 5 + 3.5 * R() : 5 + 6 * R(); if (r > 50) H *= 1.3;
      if (r > 16 && r < 28) H = Math.min(H, -8.5 - z);               // stay under the BELOW camera's orbit
      if (r > 50 && r < 75) H = Math.min(H, -2 - z);                 // and under the SUPERCELL camera's
      if (H < 2.5) continue;
      inst[kind].push([x, y, z - .15, H, R() * TAU, R(), 0, kind ? .9 + .3 * R() : .8 + .4 * R()]);
    }
    this.gTrees = [con, brd].map((m, k) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(m.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.n, 3));
      g.setAttribute('aH', new THREE.Float32BufferAttribute(m.h, 2)); g.setIndex(m.i);
      const I = new Float32Array(inst[k].length * 4), J = new Float32Array(inst[k].length * 4);
      inst[k].forEach((t, q) => { I.set(t.slice(0, 4), q * 4); J.set(t.slice(4, 8), q * 4); });
      g.setAttribute('aI', new THREE.InstancedBufferAttribute(I, 4)); g.setAttribute('aJ', new THREE.InstancedBufferAttribute(J, 4));
      g.instanceCount = inst[k].length;
      return g;
    });
    this.stats_trees = [con.p.length / 3, brd.p.length / 3, inst[0].length, inst[1].length];
  }
  buildVeils() {                                                      // rain shafts + ground mist wisps
    const R = rng(55), aC = [], aK = [], idx = [];
    const quad = (c, kind) => { const s = aC.length / 4; for (const [u, v] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { aC.push(...c); aK.push(u, kind ? v * 2 - 1 : v, kind, 0); } idx.push(s, s + 1, s + 2, s + 2, s + 1, s + 3); };
    for (let i = 0; i < 26; i++) { const a = R() * TAU, r = 16 + 44 * Math.sqrt(R()); quad([Math.cos(a) * r, Math.sin(a) * r, 7 + 10 * R(), R()], 0); }
    for (let i = 0; i < 46; i++) quad([(R() - .5) * 90, (R() - .5) * 90, 5 + 6 * R(), R()], 1);
    const g = this.gVeil = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(aC.length / 4 * 3), 3));
    g.setAttribute('aC', new THREE.Float32BufferAttribute(aC, 4)); g.setAttribute('aK', new THREE.Float32BufferAttribute(aK, 4)); g.setIndex(idx);
  }
  buildBolts() {
    const n = NB * MS;
    this.bl = { p: new Float32Array(n * 6), b: new Float32Array(n * 8) };
    this.rb = { a: new Float32Array(n * 12), z: new Float32Array(n * 12), i: new Float32Array(n * 16), s: new Float32Array(n * 16) };
    for (let q = 0; q < n; q++) for (let v = 0; v < 4; v++) this.rb.s.set([v & 1 ? 1 : -1, v >> 1, 0, 1], (q * 4 + v) * 4);
    const g = this.gBL = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.bl.p, 3)); g.setAttribute('aB', new THREE.BufferAttribute(this.bl.b, 4));
    const idx = new Uint32Array(n * 6); for (let q = 0; q < n; q++) { const o = q * 4; idx.set([o, o + 1, o + 2, o + 1, o + 3, o + 2], q * 6); }
    const r = this.gRib = new THREE.BufferGeometry();
    r.setAttribute('position', new THREE.BufferAttribute(this.rb.a, 3)); r.setAttribute('aA', new THREE.BufferAttribute(this.rb.a, 3));
    r.setAttribute('aZ', new THREE.BufferAttribute(this.rb.z, 3)); r.setAttribute('aI', new THREE.BufferAttribute(this.rb.i, 4));
    r.setAttribute('aS', new THREE.BufferAttribute(this.rb.s, 4)); r.setIndex(new THREE.BufferAttribute(idx, 1));
  }

  // ---------------------------------------------------------------------------------------------- lightning
  // fractal midpoint displacement: A -> B in 2^lv segments
  jag(A, B, lv, rough) {
    const n = 1 << lv, pts = new Array(n + 1);
    pts[0] = A; pts[n] = B;
    const L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]); let amp = L * rough;
    for (let st = n >> 1; st >= 1; st >>= 1, amp *= .52) for (let i = st; i < n; i += st * 2) {
      const a = pts[i - st], b = pts[i + st];
      pts[i] = [(a[0] + b[0]) / 2 + (Math.random() - .5) * 2 * amp, (a[1] + b[1]) / 2 + (Math.random() - .5) * 2 * amp, (a[2] + b[2]) / 2 + (Math.random() - .5) * 2 * amp * .6];
    }
    return pts;
  }
  // build a bolt into slot s: main channel + recursive forks (fine leaders)
  strike(A, Bp, power, opt = {}) {
    let s = 0; for (let i = 1; i < NB; i++) if (this.bolts[i].t0 < this.bolts[s].t0) s = i;
    const bo = this.bolts[s], segs = [], ic = !!opt.ic;
    const L = Math.hypot(Bp[0] - A[0], Bp[1] - A[1], Bp[2] - A[2]);
    const lv = clamp(Math.ceil(Math.log2(L / .35)), 4, 7);
    const main = this.jag(A, Bp, lv, opt.rough ?? .13);
    let d = 0; const dm = [0];
    for (let i = 0; i < main.length - 1; i++) { const dl = dist(main[i], main[i + 1]); segs.push([main[i], main[i + 1], d, d + dl, 1]); d += dl; dm.push(d); }
    const Lmain = d, pb = opt.branch ?? .14, down = opt.down ?? 1;
    const fork = (pts, ds, w, depth, len0) => {
      for (let i = 1; i < pts.length - 1 && segs.length < MS - 20; i++) {
        if (Math.random() > pb * (depth ? .7 : 1)) continue;
        const t = [pts[i + 1][0] - pts[i - 1][0], pts[i + 1][1] - pts[i - 1][1], pts[i + 1][2] - pts[i - 1][2]], tl = Math.hypot(...t) || 1;
        const dir = [t[0] / tl + (Math.random() - .5) * 1.6, t[1] / tl + (Math.random() - .5) * 1.6, t[2] / tl + (Math.random() - .5) * .8 - .4 * down];
        const dl = Math.hypot(...dir) || 1, len = len0 * rnd(.12, .42) * (1 - .5 * i / pts.length);
        const E = [pts[i][0] + dir[0] / dl * len, pts[i][1] + dir[1] / dl * len, pts[i][2] + dir[2] / dl * len];
        const gz = terrH(E[0], E[1]); if (E[2] < gz) E[2] = gz + .2;
        const bp = this.jag(pts[i], E, clamp(Math.ceil(Math.log2(len / .4)), 2, 5), .17);
        const bd = [ds[i]];
        for (let j = 0; j < bp.length - 1 && segs.length < MS; j++) { const dl2 = dist(bp[j], bp[j + 1]); segs.push([bp[j], bp[j + 1], bd[j], bd[j] + dl2, w]); bd.push(bd[j] + dl2); }
        if (depth < 3) fork(bp, bd, w * .45, depth + 1, len);
      }
    };
    fork(main, dm, .5, 0, L);
    // write the slot
    const o = s * MS, P = this.bl.p, Bb = this.bl.b, ra = this.rb.a, rz = this.rb.z, ri = this.rb.i, rs = this.rb.s, wd = opt.width ?? .11;
    for (let j = 0; j < MS; j++) {
      const q = o + j, sg = segs[j];
      if (sg) {
        // seen through the cloud: the channel is dimmed inside the deck / towers (the cloud glows instead)
        const vis = this.inCloud([(sg[0][0] + sg[1][0]) / 2, (sg[0][1] + sg[1][1]) / 2, (sg[0][2] + sg[1][2]) / 2]) ? .4 : 1;
        P.set(sg[0], q * 6); P.set(sg[1], q * 6 + 3);
        Bb.set([s, sg[2], sg[4], vis, s, sg[3], sg[4], vis], q * 8);
        for (let v = 0; v < 4; v++) { const k = q * 4 + v; ra.set(sg[0], k * 3); rz.set(sg[1], k * 3); ri.set([s, sg[2], sg[3], sg[4]], k * 4); rs[k * 4 + 2] = wd * (sg[4] >= 1 ? 1 : .3 + .5 * sg[4]); rs[k * 4 + 3] = vis; }
      } else {
        P.fill(0, q * 6, q * 6 + 6); Bb.fill(0, q * 8, q * 8 + 8); Bb[q * 8] = s; Bb[q * 8 + 4] = s;
        for (let v = 0; v < 4; v++) { const k = q * 4 + v; ri.set([s, 0, 0, 0], k * 4); rs[k * 4 + 2] = 0; }
      }
    }
    const upd = (attr, per) => { attr.addUpdateRange(o * per, MS * per); attr.needsUpdate = true; };   // (several strikes in one frame: every range uploads)
    upd(this.gBL.attributes.position, 6); upd(this.gBL.attributes.aB, 8);
    upd(this.gRib.attributes.aA, 12); upd(this.gRib.attributes.position, 12); upd(this.gRib.attributes.aZ, 12); upd(this.gRib.attributes.aI, 16); upd(this.gRib.attributes.aS, 16);
    // timing: leader ~35-60 ms, 0-3 restrikes
    const now = this.U.uT.value;
    bo.t0 = now; bo.pow = power; bo.sp = Lmain / rnd(.03, .05) * (opt.fast ? 1.6 : 1); bo.L = Lmain;
    const nr = Math.random() < .25 ? 0 : 1 + Math.floor(Math.random() * (opt.restrikes ?? 3)); let tr = 0;
    bo.rs = [-1, -1, -1]; for (let k = 0; k < nr; k++) { tr += rnd(.05, .11); bo.rs[k] = tr; }
    bo.A = A; bo.B = Bp; bo.R = clamp(L * .4, 6, 16);
    bo.ground = !!opt.ground;
    this.U.uBolt.value[s].set(now, power, bo.sp, 0); this.U.uBoltX.value[s].set(bo.rs[0], bo.rs[1], bo.rs[2], Lmain);
    this.U.uHit.value[s].set(Bp[0], Bp[1], bo.ground ? now + Lmain / bo.sp : -99, bo.ground ? Math.min(power, 2.5) : 0);
    return bo;
  }
  // CPU mirror of boltI (main channel, end of the channel) -> the light it casts
  boltLight(bo, now) {
    const e = now - bo.t0; if (e < 0 || e > 3 || bo.pow <= 0) return 0;
    const er = bo.L / bo.sp;
    if (e < er) return bo.pow * .25 * e / er;
    const y = e - er; let I = 3 * Math.exp(-y * 12) + .5 * Math.exp(-y * 3.5);
    for (const t of bo.rs) if (t > 0 && y > t) I += 2.2 * Math.exp(-(y - t) * 26);
    return I * bo.pow;
  }
  sheet(p, a) { const s = this.sheets[this.sheetN++ % 2]; s.p = p; s.a = Math.max(s.a, a); s.t2 = this.U.uT.value + rnd(.06, .12); s.a2 = a * rnd(.5, .9); s.R = rnd(9, 14); }
  // a point in the cloud mass (towers / deck / anvil) at azimuth az
  cloudPt(az, r, zlo, zhi) { return [Math.cos(az) * r, Math.sin(az) * r, rnd(zlo, zhi)]; }
  // test hook: a big close ground strike now
  bigStrike() { const T = this.stage ? this.stage.target : [0, 0, 0]; const a = rnd(0, TAU), r = rnd(7, 12), x = T[0] + Math.cos(a) * r, y = T[1] + Math.sin(a) * r;
    return this.strike([x + rnd(-3, 3), y + rnd(-3, 3), BASE + rnd(3, 8)], [x, y, terrH(x, y)], 1.6, { branch: .16, ground: true }); }

  setMaster(m) { super.setMaster(m); this.U.uMaster.value = m; }
  vary() { super.vary(); this.sortAt[0] = 1e9; }
  update(F, D, now) {
    const U = this.U, B = D.B, dt = clamp(D.dt || 1 / 60, 0, .1), L = D.pal.list(now), mode = SV !== null ? +SV % 4 : this.variant % 4;
    const g = (tau) => 1 - Math.exp(-dt / tau), bd = F.state === 'breakdown', bld = F.state === 'build' ? F.build : 0;
    U.uT.value = now;
    this.e += (F.energy - this.e) * g(.4); this.hatS += (F.hat_env - this.hatS) * g(.04);
    this.churn += (clamp(F.bass * 1.2) - this.churn) * g(.15); this.build += (bld - this.build) * g(.3); this.calmS += ((bd ? 1 : 0) - this.calmS) * g(1);
    for (let i = 0; i < SPEC_N; i++) this.spec[i] += (F.spectrum[i] - this.spec[i]) * g(.08);
    // stage first (the strikes are placed round its target)
    let st;
    if (mode === 0) st = { kind: 'orbit', target: [0, 0, 10], dist: 7, el: [.08, .3], lens: 14, roll: .5, R: 8 };
    else if (mode === 1) st = { kind: 'orbit', target: [0, 0, -7], dist: 22, el: [.03, .1], lens: 15, roll: .35, R: 12 };
    else if (mode === 2) st = { kind: 'orbit', target: [0, 0, 12], dist: 36, el: [.95, .2], lens: 18, roll: .4, R: 16 };
    else st = { kind: 'orbit', target: [0, 0, 1], dist: 64, el: [.2, .1], lens: 20, roll: .3, R: 30 };
    this.stage = st; const T = st.target;
    U.uRc.value.set(T[0], T[1], T[2]);
    // where: the loudest rising band picks the azimuth of the strikes
    let bb = 0, bv = -1;
    for (let i = 0; i < SPEC_N; i++) { const r = F.spectrum[i] - this.prevSpec[i] * .9; if (r > bv) { bv = r; bb = i; } this.prevSpec[i] = F.spectrum[i]; }
    const azS = bb / SPEC_N * TAU + this.seed + B * .02;
    const close = 1 - .55 * this.build;
    const cg = (power, rmin, rmax, az = azS) => {
      const r = rnd(rmin, rmax) * close, a = az + rnd(-.5, .5);
      let x = T[0] + Math.cos(a) * r, y = T[1] + Math.sin(a) * r; const k = Math.min(1, 55 / Math.hypot(x, y)); x *= k; y *= k;
      const A = [x + rnd(-3, 3), y + rnd(-3, 3), BASE + rnd(2, 9)], gx = x + rnd(-6, 6), gy = y + rnd(-6, 6);
      return this.strike(A, [gx, gy, terrH(gx, gy)], power, { branch: .12 + .08 * this.e, ground: true });
    };
    const ic = (power, az = azS) => {
      const a = az + rnd(-.4, .4), r = rnd(8, 26), b = a + rnd(.6, 1.6) * (Math.random() < .5 ? 1 : -1);
      const A = this.cloudPt(a, r, BASE + 2, TOP - 2), E = this.cloudPt(b, rnd(8, 28), BASE + 1, TOP);
      return this.strike(A, E, power, { branch: .22, down: .2, rough: .1, width: .08, ic: true });
    };
    // kick: a strike (the "1" = the big near one)
    const kick = F.kick_env > .55 && this.kk <= .55; this.kk = F.kick_env;
    if (kick) {
      if (bd) { if (Math.random() < .35) this.sheet(this.cloudPt(rnd(0, TAU), rnd(25, 40), BASE, TOP), .35); }
      else if (F.bar_beat === 0) cg(1.25 + .5 * this.e, 6, 14);
      else if (Math.random() < .5) cg(.8 + .3 * this.e, 14, 34); else ic(.8 + .3 * this.e);
    }
    // build: strikes on 8ths, then 16ths, closer and closer
    const sub = Math.floor(B * 4);
    if (sub !== this.lastSub) {
      const prev = this.lastSub; this.lastSub = sub;
      if (prev >= 0 && !bd && this.build > .35) {
        const every = this.build > .8 ? 1 : 2;
        if (sub % 4 !== 0 && sub % every === 0 && Math.random() < .5 + .5 * this.build) (Math.random() < .5 ? cg(.6 + .5 * this.build, 8, 30, rnd(0, TAU)) : ic(.6 + .4 * this.build, rnd(0, TAU)));
      }
    }
    // after the drop: two bars of strikes on the 8ths all round
    const lastDrop = D.CH ? D.CH.lastDropB : -999, ed = B - lastDrop;
    if (sub !== this.lastSub8 && sub % 2 === 0 && ed > .4 && ed < 8) cg(1 + .5 * (1 - ed / 8), 5, 26, rnd(0, TAU));
    this.lastSub8 = sub;
    // snare: sheet lightning inside a cloud
    if (F.snare_env > .5 && this.sn <= .5) {
      const tw = this.towers[(Math.random() * this.towers.length) | 0];
      this.sheet(Math.random() < .5 ? [tw[0], tw[1], rnd(BASE + 3, tw[2])] : this.cloudPt(rnd(0, TAU), rnd(10, 30), BASE + 2, TOP), bd ? .35 : 1.1 + .4 * this.e);
    }
    this.sn = F.snare_env;
    if (bd && Math.random() < dt * .5) this.sheet(this.cloudPt(rnd(0, TAU), rnd(25, 42), BASE, TOP), rnd(.2, .45));   // distant silent flickers
    if (!bd && this.build < .2 && Math.random() < dt * .25) ic(.5);                                                     // the odd stray bolt
    // DROP: the giant bolt right next to the viewer
    if (this.dropSeen === null) this.dropSeen = lastDrop;
    if (lastDrop !== this.dropSeen) {
      this.dropSeen = lastDrop;
      let P = [T[0] + 5, T[1], T[2]];
      if (D.cam) {                                                // the viewer's position in our space: strike beside it
        const c = this.group.worldToLocal(this.tmpV.copy(D.cam.position));
        const f = this.tmpQ.set(0, 0, -1).applyQuaternion(D.cam.quaternion).transformDirection(this.tmpM.copy(this.group.matrixWorld).invert());
        const sd = Math.random() < .5 ? 3 : -3, cx = c.x + f.x * 10 + f.y * sd, cy = c.y + f.y * 10 - f.x * sd;
        if (Math.hypot(cx, cy) < 55) P = [cx, cy, c.z];
      }
      const gz = terrH(P[0], P[1]);
      const bo = this.strike([P[0] + rnd(-3, 3), P[1] + rnd(-3, 3), TOP + 2], [P[0] + rnd(-2, 2), P[1] + rnd(-2, 2), gz], 3.2, { branch: .3, rough: .1, width: .3, restrikes: 3, ground: true });
      bo.rs = [.08, .17, .3]; this.U.uBoltX.value[this.bolts.indexOf(bo)].set(.08, .17, .3, bo.L);
      for (let k = 0; k < 3; k++) cg(1.4, 6, 20, rnd(0, TAU));
      this.thunder = 1; this.shockT = 0; U.uShockP.value.set(P[0], P[1], (Math.min(P[2], BASE) + gz) / 2);
    }
    this.thunder *= Math.exp(-dt * 6); this.shockT += dt;
    // lights: one per bolt (a line light along its main channel) + the sheets
    let flash = 0;
    for (let i = 0; i < NB; i++) {
      const bo = this.bolts[i], I = this.boltLight(bo, now) * .3; flash = Math.max(flash, I);
      U.uBA.value[i].set(bo.A[0], bo.A[1], bo.A[2], I); U.uBB.value[i].set(bo.B[0], bo.B[1], bo.B[2], bo.R);
    }
    for (let k = 0; k < 2; k++) {
      const s = this.sheets[k];
      if (s.t2 > 0 && now >= s.t2) { s.a = Math.max(s.a, s.a2); s.t2 = -1; }
      s.a *= Math.exp(-dt * 11);
      U.uBA.value[NB + k].set(s.p[0], s.p[1], s.p[2], s.a); U.uBB.value[NB + k].set(s.p[0], s.p[1], s.p[2] + .01, s.R || 11);
    }
    // rain, wind, wet ground
    const rainT = bd ? .14 : clamp(.35 + .35 * this.e + .45 * this.build + (F.state === 'drop' ? .25 : 0) + .4 * this.thunder);
    this.rain += (rainT - this.rain) * g(.5);
    this.wet += (clamp(.45 + .7 * this.rain) - this.wet) * g(4);
    this.windA += dt * .03;
    const wm = (bd ? .8 : 2.5 + 3 * this.e) + 9 * this.build + 6 * this.thunder;
    this.windK += (clamp(wm / 12) - this.windK) * g(.4);
    U.uWind.value.set(Math.cos(this.windA) * wm, Math.sin(this.windA) * wm, 0);
    this.wox = (this.wox + Math.cos(this.windA) * wm * dt) % 3400; this.woy = (this.woy + Math.sin(this.windA) * wm * dt) % 3400;
    this.fall = (this.fall + dt * 8.5 * (1 + .2 * this.build)) % 1800;
    U.uWOff.value.set(this.wox, this.woy); U.uFall.value = this.fall;
    // uniforms
    U.uE.value = this.e; U.uChurn.value = this.churn; U.uBuild.value = this.build; U.uCalm.value = this.calmS; U.uWet.value = this.wet; U.uWindK.value = this.windK;
    U.uCharge.value = this.build * this.build * (.6 + .4 * Math.sin(TAU * B * 4) ** 2);
    U.uRain.value = this.rain; U.uHat.value = clamp(this.hatS * 1.4) * (bd ? .4 : 1); U.uHatSeed.value = Math.floor(B * 4) * 1.37 % 100;
    U.uThunder.value = this.thunder; U.uShockT.value = this.shockT;
    U.uBright.value = (bd ? .6 : 1) * (.8 + .3 * this.e);
    U.uSpec.value.set(this.spec);
    U.uResY.value = window.innerHeight * Math.min(window.devicePixelRatio || 1, 1.5);
    const c0 = D.pal.at(.1 + now * .006, now, L), c1 = D.pal.at(.55 + now * .006, now, L), cf = D.pal.at(.8 + now * .01, now, L);
    U.uC0.value.setRGB(c0[0] * .7 + .05, c0[1] * .7 + .08, c0[2] * .7 + .2);          // a storm-blue bias
    U.uC1.value.setRGB(c1[0] * .8 + .1, c1[1] * .8 + .12, c1[2] * .8 + .25);
    U.uFlC.value.setRGB(.2 + .75 * cf[0], .25 + .7 * cf[1], .45 + .6 * cf[2]);
    const C0 = U.uC0.value, fl = flash / (1 + flash), am = (bd ? .7 : 1) * (.8 + .4 * this.e);
    U.uAmb.value.setRGB((.0022 + .004 * C0.r) * am, (.003 + .004 * C0.g) * am, (.0055 + .007 * C0.b) * am);
    U.uHaze.value.setRGB(.0028 + .005 * C0.r + .018 * fl + .035 * this.thunder, .0034 + .005 * C0.g + .02 * fl + .035 * this.thunder, .0065 + .0075 * C0.b + .028 * fl + .045 * this.thunder);
    const z = this.pz;
    if (z && z.on) {
      U.uPc.value.fromArray(z.c); U.uSuck.value = z.suck; U.uTwist.value = z.twist;
      U.uBreath.value = z.hist ? clamp(z.hist[z.idx] * z.gain * 4, -1, 1.5) : 0;
    } else { U.uSuck.value = 0; U.uTwist.value = 0; U.uBreath.value = 0; }
    // the viewer in our space: rain / splashes / debris wrap round it, the clouds are sorted for it
    U.uInvM.value.copy(this.group.matrixWorld).invert();
    if (D.cam) {
      const c = this.tmpV.copy(D.cam.position).applyMatrix4(U.uInvM.value), sa = this.sortAt;
      if (++this.sortN >= 6 || Math.hypot(c.x - sa[0], c.y - sa[1], c.z - sa[2]) > 2) { this.sortN = 0; sa[0] = c.x; sa[1] = c.y; sa[2] = c.z; this.sortPuffs(c.x, c.y, c.z); }
    }
    const sat = this.group.scale.x < .95, mOn = U.uMaster.value > .02;   // (opaque parts vanish when faded out: no black occluders)
    for (const o of this.solids) o.visible = !sat && mOn;
    this.sky.visible = !sat; this.debM.visible = !sat; this.splM.visible = !sat; this.veilM.visible = !sat; U.uSat.value = sat ? 1 : 0;
    this.flashNow = flash;
  }
}
function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }

export const WORLDS_STORM = [Thunderstorm];
