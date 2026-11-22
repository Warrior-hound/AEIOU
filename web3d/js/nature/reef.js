// AEIOU 3D - nature worlds: REEF. A bioluminescent coral reef at night that you float inside - HIGH-DEFINITION version.
//
// Built once (CPU, smooth shaded meshes, one draw call per kind of thing):
//   - sand floor climbing into a rocky reef wall (+y): ripples, grain glints and dancing caustics in the shader
//   - CORALS (one merged mesh): branching staghorn / acropora (tapered tubes, corallite cups dotted along them, pale glowing
//     tips), swaying soft corals, brain corals (domes with meandering glowing grooves), table / plate corals (radial ridges,
//     glowing growth edge), tube sponges (hollow vases with a lit rim and a glowing throat), sea-fan skeleton veins
//   - sea-fan membranes: a lacy translucent net (cellular lace + fine veins) in the fan's plane (additive)
//   - giant clams (wavy ribbed valves + a glowing spotted mantle), starfish (tubercles), urchins (spines with glowing tips)
//   - glowing polyps (point sprites shaped like 8-petal flowers that open and close)
//   - ANEMONES: instanced tentacles (curved smooth tubes with glowing bulb tips, computed on the GPU, they flare open and
//     curl shut) on a column + oral disc (instanced)
//   - FISH: instanced reef fish built in the vertex shader from one fish mesh (body, dorsal / anal / tail / pectoral fins)
//     shaped per species - chromis school, blue tangs school, angelfish loners, clownfish in the anemones - with stripes,
//     eyes, fin rays in the shader and a travelling swim wave
//   - a spotted eagle ray and a sea turtle gliding over (beat-locked wing / flipper strokes)
//   - kelp with real blades (midrib, veins, ruffled edges, gas bladders) and sea-grass meadows
//   - water surface with caustics seen from below, light shafts, plankton / marine snow
// The CPU only steers two school "leaders" (32-sample trails in uniforms), the ray / turtle transforms and uniforms.
// The fish: every school fish rides its leader's trail at its own delay with its own lateral offset, so a sharp turn
// ripples down the school.
//
// Music: kick = the anemones snap open + a ring of light runs out through the coral from the bar's hot spot /
//        bass = kelp / soft coral / grass sway amplitude, clam mantles pulse / hats = plankton, polyp, urchin-tip and sand
//        sparkle / snare = a fish school turns sharply (and flashes) / spectrum = every coral lights by height (low bands at
//        the base, highs at the tips) / build = the reef's glow climbs, the fish speed up / DROP = one bioluminescent flash
//        wave radiating from the centre, the fish scatter, everything opens wide / breakdown = dim, slow, dreamy drift /
//        pressure = the water breathes out, vacuum = sucked in and twisted.
// Variants (camera): 0 REEF (orbit above-ish) / 1 IMMERSED (among the corals) / 2 GARDEN (close on the anemones) /
//           3 WALL (wide, low, the reef wall).
import * as THREE from 'three';
import { TAU, clamp, gauss, add, sub, scl, dot, cross, len, norm } from '../util.js';
import { World } from '../worlds.js';

const Q = new URLSearchParams(location.search);
const RV = Q.get('rv');                                  // test hook: ?rv=2 forces a variant
const NTR = 32;                                          // fish trail samples
const TRDT = .07;                                        // seconds between trail samples
const GARDEN = [-6.5, -4.5];                             // anemone garden centre
const SURF = 14;                                         // water surface height

// sea floor height (JS; the floor mesh and everything on it are built on it)
function terr(x, y) {
  const wall = 7.5 * smooth01((y - 6) / 10);
  return .45 * Math.sin(x * .23 + 1.3) * Math.cos(y * .19) + .25 * Math.sin(x * .5 + y * .4) + wall - .35 * Math.exp(-(x * x + y * y) / 40);
}
function smooth01(t) { t = clamp(t); return t * t * (3 - 2 * t); }

// ---------------------------------------------------------------------------------------------- shared GLSL
const UNI = /* glsl */`
  uniform float uT, uMaster, uBright, uGlow, uKickT, uKickA, uDropT, uSuck, uTwist, uBreath, uTint, uPx, uSway, uFlow,
                uHat, uOpen, uScat, uSpecG, uDrift;
  uniform vec3 uPc, uC0, uC1, uC2;
  uniform vec2 uKc;
  uniform float uSpec[16];
  #define PI 3.14159265
  #define TAU_ 6.2831853
  float hsh(float n) { return fract(sin(n) * 43758.5453); }
  float kickW(vec3 p) {                       // a ring of light running out from the bar's hot spot
    float e = uT - uKickT; if (e < 0. || e > 2.5) return 0.;
    float x = length(p.xy - uKc) - e * 19.;
    return uKickA * (exp(-x * x * .4) + .35 * step(x, 0.) * exp(x * .5)) * exp(-e * 1.6);
  }
  float dropW(vec3 p) {                       // THE drop: one big bioluminescent flash wave from the centre
    float e = uT - uDropT; if (e < 0. || e > 5.) return 0.;
    float x = length(p - vec3(0., 0., 1.)) - e * 12.;
    return exp(-x * x * .4) * exp(-e * 1.6) * 3. + step(x, 0.) * exp(x * .25) * exp(-e * 2.6) * .5 + .5 * exp(-e * 4.5);
  }
  float kickHere(vec3 base) { float e = uT - uKickT - length(base.xy - uKc) / 19.; return e > 0. ? uKickA * exp(-e * 5.) : 0.; }
  float dropHere(vec3 base) { float e = uT - uDropT - length(base - vec3(0., 0., 1.)) / 12.; return e > 0. && e < 14. ? exp(-e * .35) : 0.; }
  float specAt(float h) { float x = clamp(h, 0., 1.) * 14.999; int i = int(x); return mix(uSpec[i], uSpec[i + 1], x - float(i)); }
  vec3 pal3(float x) {                        // the reef's own saturated hues, tinted by the show's palette
    x = fract(x);
    vec3 own = x < .2 ? vec3(1., .12, .55) : x < .4 ? vec3(1., .42, .08) : x < .6 ? vec3(.55, .18, 1.) : x < .8 ? vec3(.08, .75, 1.) : vec3(.45, 1., .2);
    vec3 pl = x < .5 ? mix(uC0, uC1, x * 2.) : mix(uC1, uC2, x * 2. - 1.);
    return mix(own, pl, uTint);
  }
  float caus(vec2 p) {                        // caustic net
    float t = uT * .55;
    float v = sin(p.x * .9 + sin(p.y * .7 + t) * 1.4 + t) + sin(p.y * 1.1 + sin(p.x * .6 - t * .8) * 1.6 - t * .7)
            + sin((p.x + p.y) * .7 + sin((p.x - p.y) * .5 + t * 1.1) * 1.2 + t * .5);
    return exp(-abs(v) * 2.6);
  }
  float distFade(float d) { return smoothstep(.06, .7, d) * mix(1., .25, smoothstep(22., 70., d)); }
`;
const COMMON = UNI + /* glsl */`
  vec3 warp(vec3 p) {                         // the water's slow surge + the air pressure (breathe out / sucked in + twisted)
    p.xy += .1 * sin(uT * vec2(.23, .19) + p.zx * .13 + p.yz * .09) * (.3 + .1 * p.z);
    vec3 q = p - uPc; float r = length(q), f = exp(-r / 22.);
    float a = uTwist * .3 * f, c = cos(a), s = sin(a);
    q.xy = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    return uPc + q * (1. + .07 * uBreath * f - .3 * uSuck * f);
  }
  float mScale() { return length(modelMatrix[0].xyz); }
  vec3 csway(vec3 p, float h, float wgt, float r) { return p + h * h * wgt * (.1 + .25 * uSway) * vec3(sin(uFlow * 1.1 + p.y * .3 + r * 6.), cos(uFlow * .9 + p.x * .3), 0.); }
`;
const FRAG = UNI + /* glsl */`
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
  vec2 vor(vec2 p) { vec2 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y)), o = vec2(h21(i + g), h21(i + g + 17.3)); float d = length(g + o - f);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    return vec2(d1, d2); }
  float fogK(float d) { return mix(1., .22, smoothstep(18., 60., d)) * smoothstep(.04, .25, d); }
`;

// solid (lit) surfaces: shared varyings + vertex tail
const SOLID_V = /* glsl */`
  varying vec3 vL, vN, vV, vNL;
  void emit(vec3 p, vec3 nl) {
    vL = p; vNL = nl;
    vec4 mv = modelViewMatrix * vec4(warp(p), 1.);
    vN = normalize(normalMatrix * nl); vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;
const SOLID_F = /* glsl */`
  varying vec3 vL, vN, vV, vNL;
  vec3 N, V, NL; float FR, UPL, DST;
  void prep() {
    N = normalize(vN); V = normalize(vV); NL = normalize(vNL);
    if (!gl_FrontFacing) { N = -N; NL = -NL; }
    FR = pow(1. - clamp(abs(dot(N, V)), 0., 1.), 2.4); UPL = .5 + .5 * NL.z; DST = length(vV);
  }
  void outc(vec3 c) { c = max(c, 0.); c = c * sqrt(c) * 1.25; gl_FragColor = vec4(c * fogK(DST) * uBright * uMaster, 1.); }`;

// ---------------------------------------------------------------------------------------------- corals (+ clams, stars, urchins)
// aA = height01, colony random, sway weight, kind ; aB = kind specific (see build)
// kinds: 0 staghorn, 1 soft coral, 2 fan vein, 3 sponge, 4 brain, 5 table plate, 6 clam valve, 7 clam mantle, 8 starfish,
//        9 urchin body, 10 urchin spine
const CORAL_V = /* glsl */`
  attribute vec4 aA, aB;
  varying vec4 vA, vB;
  ${SOLID_V}
  void main() {
    vec3 p = csway(position, aA.x, aA.z, aA.y);
    if (aA.w > 9.5) p += aB.y * aB.y * .25 * vec3(sin(uT * 1.3 + aB.w * 20.), cos(uT * 1.1 + aB.w * 13.), 0.) * (.3 + uSway);
    vA = aA; vB = aB; emit(p, normal);
  }`;
const CORAL_F = /* glsl */`
  varying vec4 vA, vB;
  ${SOLID_F}
  void main() {
    prep();
    float k = floor(vA.w + .5), h = clamp(vA.x, 0., 1.), r = vA.y;
    float sp = specAt(h) * uSpecG, w = kickW(vL) + dropW(vL), kh = kickHere(vL);
    float cs = caus(vL.xy * .8 + NL.xy * .2); cs = cs * cs * smoothstep(-.1, .8, NL.z);
    vec3 base = mix(pal3(r), pal3(r + .2), h), emc = mix(pal3(r + .35), vec3(1.), .15);
    float lit = .05 + .16 * UPL * (.5 + uGlow) + .45 * cs * (.4 + .6 * uGlow);
    float rim = .25 + .35 * uGlow + .9 * sp * h, em = 0.;
    float op = clamp(uOpen + .6 * kh + .5 * dropHere(vL), 0., 1.3);
    if (k < .5) {                                           // staghorn / acropora
      vec2 q = vec2(vB.x * 12., vB.y / .034); q.x += .5 * floor(q.y);
      float cup = length(fract(q) - .5), dt = smoothstep(.1 + .12 * op, .04 + .08 * op, cup), lip = exp(-pow((cup - .3) / .07, 2.));
      lit *= 1. + .5 * lip;
      float tip = vB.z;
      em = dt * (.08 + .22 * uGlow + .8 * sp * h) * (.4 + .6 * h) + tip * tip * (.25 + .5 * uGlow + 1.1 * sp);
      base = mix(base, emc, .6 * tip);
      lit *= 1. - .5 * dt;
    } else if (k < 1.5) {                                   // soft coral: fuzzy with polyps
      vec2 sq = vec2(vB.x * 40., vB.y * 60.); float spk = step(.88, h21(floor(sq))) * smoothstep(.35, .15, length(fract(sq) - .5)), vein = pow(.5 + .5 * sin(vB.x * TAU_ * 5. + vB.y * 3.), 6.);
      em = (.12 + .25 * uGlow + .9 * sp) * (.3 + .7 * h) * (.6 + .4 * vein) + spk * (.2 + .4 * uGlow + uHat) * h + vB.z * (.4 + .7 * sp) * (.6 + .5 * op);
      lit *= .5; rim += .5; base = mix(base, emc, .3);
    } else if (k < 2.5) {                                   // sea-fan skeleton vein
      em = .22 + .3 * uGlow + .9 * sp; rim += .3;
    } else if (k < 3.5) {                                   // tube sponge: outside / rim / glowing throat
      float reg = vB.z;
      if (reg < .5) {
        vec2 pv = vor(vec2(vB.x * 16., vB.y * 7.));
        float pore = smoothstep(.28, .12, pv.x), rid = .5 + .5 * sin(vB.x * TAU_ * 9.);
        lit *= .8 + .4 * rid; lit *= 1. - .6 * pore; em = pore * .1 * (uGlow + sp) + pow(h, 4.) * (.12 + .3 * uGlow + .8 * sp) * (.6 + .4 * rid);
      } else if (reg < 1.5) { em = .7 + .6 * uGlow + 1.4 * sp + .8 * kh; base = emc; }
      else { em = (.35 + .45 * uGlow + 1.3 * sp) * (.6 + .4 * sin(vB.y * 18. - uT * 2.)); base = emc; lit *= .3; rim *= .3; }
    } else if (k < 4.5) {                                   // brain coral: meandering grooves
      vec2 q = vec2(vB.x + .45 * vB.z, vB.y - .3 * vB.z) * 9.;
      float n = vn(q * .5) * .55 + vn(q * 1.05 + 7.) * .3 + vn(q * 2.3 + 3.) * .15;
      float m = abs(fract(n * 9.) - .5) * 2., vall = smoothstep(.32, .0, m);
      lit *= .55 + .7 * smoothstep(.1, .7, m);
      em = vall * (.12 + .4 * uGlow + 1.3 * sp) * (.7 + .3 * sin(n * 40. - uT * 1.5)) * (1. + 1.2 * kh);
      base = mix(base, pal3(r + .5), .25);
    } else if (k < 5.5) {                                   // table / plate coral
      float rr = vB.x, an = vB.y;
      float rid = pow(.5 + .5 * sin(an * TAU_ * 46. + rr * 6.), 3.);
      vec2 q = vec2(an * 220., rr * 26.); q.x += .5 * floor(q.y);
      float dt = smoothstep(.3, .15, length(fract(q) - .5)) * step(.5, NL.z);
      float edge = smoothstep(.82, 1., rr);
      lit *= (.7 + .5 * rid) * (.85 + .15 * sin(rr * 60.));
      em = edge * (.35 + .5 * uGlow + 1.3 * sp) + dt * (.1 + .25 * uGlow + .6 * sp) * op;
      base = mix(base, emc, .5 * edge);
    } else if (k < 6.5) {                                   // clam valve: ribbed, pale, lit lip
      float rib = .5 + .5 * cos(vB.x * 15.), gr = .5 + .5 * sin(vB.y * 70.);
      base = mix(vec3(.35, .37, .45), base, .45); lit *= .7 + .3 * rib + .15 * gr;
      em = smoothstep(.85, 1., vB.y) * (.25 + .4 * uGlow + .8 * sp);
    } else if (k < 7.5) {                                   // clam mantle: glowing spots, iridescent bands, siphon
      vec2 pv = vor(vec2(vB.x * 9., vB.y * 3.));
      float spot = smoothstep(.35, .05, pv.x), ed = smoothstep(.12, .0, pv.y - pv.x);
      float sd = length(vec2(vB.x * 3.2, vB.y)), siph = smoothstep(.22, .14, sd), ring = exp(-pow((sd - .24) / .04, 2.));
      base = mix(pal3(r), pal3(r + .2), .5 + .5 * sin(vB.x * 7. + uT * .3 + vB.y * 2.));
      float pulse = .55 + .45 * uSway + .35 * sp + .8 * kh;
      em = (.25 + .5 * spot + .25 * ed) * pulse * (1. - .85 * siph) + ring * (.6 + kh);
      emc = mix(base, mix(pal3(r + .6), vec3(1.), .3), .6 * spot);
    } else if (k < 8.5) {                                   // starfish: tubercles
      vec2 pv = vor(vB.xy * 22.);
      float bump = smoothstep(.4, .1, pv.x);
      lit *= .7 + .6 * bump; em = bump * (.1 + .25 * uGlow + .7 * sp) + smoothstep(.8, 1., vB.z) * .3;
    } else if (k < 9.5) {                                   // urchin body
      base *= .5; em = .05 + .1 * sp;
    } else {                                                // urchin spine: glowing tips, hat sparkle
      float t = clamp(vB.y / max(vB.z, .01), 0., 1.);
      base = mix(base * .4, emc, t);
      em = t * t * (.2 + .4 * uGlow + .8 * sp + uHat * 2.2 * step(.75, hsh(vB.w * 91. + floor(uT * 14.))));
    }
    vec3 col = base * lit + base * FR * rim * .7 + emc * em + mix(base, vec3(1.), .3) * w * .5;
    outc(col);
  }`;

// sea-fan membranes: a translucent lace (additive). aA as corals, aB = fan-plane coords (s, t), radial fraction, -
const LACE_V = /* glsl */`
  attribute vec4 aA, aB;
  varying vec4 vB; varying vec3 vL; varying float vI, vH, vR;
  void main() {
    vec3 p = csway(position, aA.x, aA.z, aA.y); vL = p; vB = aB; vH = aA.x; vR = aA.y;
    vec4 mv = modelViewMatrix * vec4(warp(p), 1.);
    vI = distFade(-mv.z); gl_Position = projectionMatrix * mv;
  }`;
const LACE_F = /* glsl */`
  varying vec4 vB; varying vec3 vL; varying float vI, vH, vR;
  void main() {
    vec2 c = vB.xy * 15.;
    vec2 v1 = vor(c), v2 = vor(c * 2.3 + 5.);
    float lace = smoothstep(.13, .02, v1.y - v1.x), fine = smoothstep(.1, .02, v2.y - v2.x) * .45;
    float edge = smoothstep(1., .9, vB.z);
    float sp = specAt(vH) * uSpecG, w = kickW(vL) + dropW(vL);
    float I = (lace + fine) * (.1 + .2 * uGlow + .75 * sp * (.4 + vH)) + .02 + .35 * w * (lace + .2);
    vec3 c3 = mix(pal3(vR + .2), pal3(vR + .4), vH);
    gl_FragColor = vec4(c3 * I * edge * vI * uBright * uMaster, 1.);
  }`;

// polyps: point sprites shaped like 8-petal flowers that open with uOpen / the kick / the drop
const POLYP = /* glsl */`
  attribute vec4 aP, aR;    // pos + height, size, colony random, sway weight, -
  varying float vOp;
  void pt(out vec3 p, out float sz, out vec3 c, out float I) {
    float h = aP.w; p = csway(aP.xyz, h, aR.z, aR.y);
    float sp = specAt(h) * uSpecG, w = kickW(p) + dropW(p);
    float tw = .6 + .4 * sin(uT * (1.5 + 3. * fract(aR.y * 31.)) + aR.y * 70.) + uHat * 1.6 * step(.82, hsh(aR.y * 311. + aP.x + floor(uT * 15.)));
    I = (uGlow * .2 * tw + sp * .7 + .45 * w);
    vOp = clamp(uOpen * .8 + .6 * kickHere(p) + .5 * dropHere(p) + .3 * sp, .05, 1.);
    sz = aR.x * (1. + .6 * vOp + .3 * min(w, 1.5));
    c = mix(pal3(aR.y + .35), vec3(1.), clamp(w * .25, 0., .5));
  }`;
const POLYP_F = /* glsl */`
  uniform float uMaster, uBright;
  varying vec3 vC; varying float vI, vOp;
  void main() { vec2 d = gl_PointCoord - .5; float r = length(d) * 2.; if (r > 1.) discard;
    float a = atan(d.y, d.x), pet = pow(abs(cos(a * 4.)), 3.);
    float R = .25 + .7 * vOp * (.35 + .65 * pet);
    float shape = smoothstep(R, R - .2, r) * (.35 + .65 * pet * smoothstep(.1, .5, r) + smoothstep(.25, 0., r));
    float core = exp(-r * r * 40.), halo = (exp(-r * r * 4.) - exp(-4.)) * .25;
    gl_FragColor = vec4((vC * (shape * .8 + halo) + mix(vC, vec3(1.), .6) * core * .8) * vI * uBright * uMaster, 1.); }`;

// ---------------------------------------------------------------------------------------------- anemones
// tentacle instances: aP = foot xyz + tentacle angle, aQ = -, -, length, random, aR = anemone random, ring radius, size, column h
const ANEM_FN = /* glsl */`
  vec3 tent(float s) {
    float k = kickHere(aP.xyz), op = clamp(uOpen + .75 * k + .6 * dropHere(aP.xyz), 0., 1.4);
    float th0 = mix(.15, 1.05, op) + .06 * sin(uT * 1.7 + aP.w * 3. + aR.x * 20.);
    float ta = th0 + (.25 + 1.1 * op) * s * s / 3.;            // mean bend over [0, s]
    float L = aQ.z * (.75 + .3 * op);
    vec2 d = vec2(cos(aP.w), sin(aP.w));
    vec3 p = aP.xyz + vec3(d * (aR.y + L * s * sin(ta)), aR.w + L * s * cos(ta));
    float sw = .1 * s * s * sin(uT * 1.3 - s * 3. + aR.x * 9.) * (1. + 1.5 * uSway);
    p.xy += vec2(sw, sw * .6) + d.yx * vec2(-1., 1.) * .05 * s * sin(uT * 2.1 + aQ.w * 30.);
    return p;
  }`;
const TENT_V = /* glsl */`
  attribute vec4 aP, aQ, aR;
  varying vec3 vL, vN, vV, vNL; varying float vS, vK, vRun, vAr, vRnd;
  ${ANEM_FN}
  void main() {
    float s = position.z, a = atan(position.y, position.x);
    vec3 c = tent(s), c1 = tent(max(s - .03, 0.)), c2 = tent(min(s + .03, 1.)), T = normalize(c2 - c1);
    vec3 sd = vec3(-sin(aP.w), cos(aP.w), 0.), n1 = normalize(cross(sd, T)); sd = cross(T, n1);
    float sz = aR.z;
    float r0 = .021 * (1. - .55 * s) * sz * (1. - smoothstep(.9, 1., s));
    float bulb = .019 * sz * sqrt(max(0., 1. - pow((s - .95) / .05, 2.)));
    vec3 nr = cos(a) * n1 + sin(a) * sd;
    vec3 p = c + nr * max(r0, bulb);
    float k = kickHere(aP.xyz);
    float rx = s - (uT - uKickT) * 3.5; vRun = exp(-rx * rx * 30.) * k * 2.;
    vK = k; vS = s; vAr = aR.x; vRnd = aQ.w;
    vL = p; vNL = nr;
    vec4 mv = modelViewMatrix * vec4(warp(p), 1.); vN = normalize(normalMatrix * nr); vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;
const TENT_F = /* glsl */`
  varying float vS, vK, vRun, vAr, vRnd;
  ${SOLID_F}
  void main() {
    prep();
    float w = kickW(vL) + dropW(vL);
    vec3 cb = pal3(vAr), ct = mix(pal3(vAr + .4), vec3(1.), .12);
    vec3 c = mix(cb, ct, smoothstep(.35, 1., vS));
    float band = .7 + .3 * sin(vS * 42. + vRnd * 6.);
    float tip = smoothstep(.88, .96, vS);
    float hs = uHat * 1.5 * step(.72, hsh(vRnd * 97. + floor(uT * 12.)));
    float I = uGlow * (.06 + .22 * vS * vS) + .45 * vRun + .2 * vK * vS + .3 * w;
    vec3 col = c * (.06 + .2 * UPL) * band + c * FR * (.35 + .5 * uGlow + .8 * vK) * (.3 + .7 * vS)
             + ct * tip * (.22 + .3 * uGlow + 1.1 * vK + hs + .5 * w) + c * I * band;
    outc(col * (.25 + .75 * smoothstep(0., .3, vS)));
  }`;
// column + oral disc instances: position = profile point (metres for size 1), aD = region (0 column, 1 lip, 2 disc, 3 mouth)
const DISC_V = /* glsl */`
  attribute vec4 aP, aR; attribute float aD;
  varying float vD, vAn, vAr, vK, vRr;
  ${SOLID_V}
  void main() {
    float k = kickHere(aP.xyz), op = clamp(uOpen + .75 * k + .6 * dropHere(aP.xyz), 0., 1.4);
    vec3 q = position * aR.z; if (aD > .5) q.xy *= .9 + .18 * op;
    vD = aD; vAn = atan(position.y, position.x); vAr = aR.x; vK = k; vRr = length(position.xy) / .16;
    emit(aP.xyz + q, normal);
  }`;
const DISC_F = /* glsl */`
  varying float vD, vAn, vAr, vK, vRr;
  ${SOLID_F}
  void main() {
    prep();
    float w = kickW(vL) + dropW(vL);
    vec3 c = pal3(vAr + .4), cb = pal3(vAr);
    vec3 col;
    if (vD < .5) {                       // column: vertical stripes + verrucae
      float st = .5 + .5 * sin(vAn * 14.), vr = smoothstep(.3, .1, length(fract(vec2(vAn * 7. / PI, vL.z * 40.)) - .5));
      col = cb * (.05 + .14 * UPL) * (.6 + .4 * st) + cb * FR * (.25 + .3 * uGlow) + c * vr * .12 * uGlow;
    } else {                             // oral disc: radial stripes, glowing mouth
      float st = pow(.5 + .5 * sin(vAn * 24.), 2.), m = smoothstep(.3, .12, vRr), ring = exp(-pow((vRr - .34) / .06, 2.));
      col = c * (.08 + .22 * UPL) * (.5 + .5 * st) + c * st * (.12 + .25 * uGlow) * (1. - m) + mix(c, vec3(1.), .4) * ring * (.4 + .6 * uGlow + 1.2 * vK)
          + cb * m * (.2 + .8 * vK);
    }
    outc(col + c * w * .35);
  }`;

// ---------------------------------------------------------------------------------------------- fish
// base vertex aF = part (0 body, 1 tail, 2 dorsal, 3 anal, 4 pectoral), a, b, side
// instance: aP = school (0 chromis, 1 tangs, 2 loner), delay, lateral (side, up); aR = size, random, species, -;
//           aH = home xyz (loners), circle radius
// species: 0 chromis (slim, forked tail), 1 blue tang, 2 angelfish (tall disc, long fins), 3 clownfish
const FISH_V = /* glsl */`
  attribute vec4 aF, aP, aR, aH;
  uniform vec3 uTr0[${NTR}], uTr1[${NTR}];
  uniform float uTrAge, uTrDt, uSwimPh; uniform vec2 uTurnG;
  varying vec3 vL, vN, vV, vNL, vX; varying vec4 vF; varying float vSp, vG, vHs, vYn;
  vec3 trS(int i) { return aP.x < .5 ? uTr0[i] : uTr1[i]; }
  vec3 trail(float d) {
    float x = d < uTrAge ? d / max(uTrAge, 1e-3) : 1. + (d - uTrAge) / uTrDt;
    x = clamp(x, 0., ${NTR - 1}.999 - 1.); int i = int(x); return mix(trS(i), trS(i + 1), x - float(i));
  }
  void params(float k, out vec4 a, out vec4 b) {   // a: body height, width, dorsal h, anal h; b: tail len, tail h, fork, dorsal start
    if (k < .5) { a = vec4(.27, .13, .2, .13); b = vec4(.5, .44, .9, .28); }
    else if (k < 1.5) { a = vec4(.5, .12, .12, .1); b = vec4(.36, .46, .55, .12); }
    else if (k < 2.5) { a = vec4(.62, .1, .85, .75); b = vec4(.32, .42, -.4, .22); }
    else { a = vec4(.33, .17, .17, .14); b = vec4(.3, .3, -.7, .22); }
  }
  float prof(float s) { s = clamp(s, 0., 1.); return sqrt(s) * pow(1. - s, .75) * 1.7 + .07 * s; }
  void main() {
    vec4 A, Bp; params(aR.z, A, Bp);
    vec3 O, Fw, Sd, Up; float g = 0.;
    if (aP.x < 1.5) {
      float d = aP.y; O = trail(d);
      vec3 f = trail(max(d - .08, 0.)) - trail(d + .08); Fw = length(f) > 1e-4 ? normalize(f) : vec3(1., 0., 0.);
      Sd = cross(Fw, vec3(0., 0., 1.)); Sd = length(Sd) > 1e-4 ? normalize(Sd) : vec3(0., 1., 0.); Up = cross(Sd, Fw);
      vec2 lat = aP.zw + .18 * vec2(sin(uT * 1.3 + aR.y * 30.), cos(uT * 1.1 + aR.y * 17.));
      vec3 off = Sd * lat.x + Up * lat.y, sc = Sd * lat.x + Up * lat.y + Fw * (aR.y - .5) * 2.;
      O += off * (1. + 1.5 * uScat) + (length(sc) > 1e-4 ? normalize(sc) : Up) * uScat * (4. + 4. * aR.y);
      g = aP.x < .5 ? uTurnG.x : uTurnG.y;
    } else {                                     // loners: lazy circles around a home (clownfish dart around their anemone)
      float clown = step(2.5, aR.z), dir = aR.y < .5 ? -1. : 1.;
      float ph = uT * (clown > .5 ? 1.1 : .22) * dir * (.8 + .4 * aR.y) + aR.y * 40. + clown * .4 * sin(uT * 2.3 + aR.y * 9.);
      float R = aH.w * (1. + .25 * sin(uT * .7 + aR.y * 5.)) * (1. + 2.5 * uScat);
      O = aH.xyz + vec3(cos(ph) * R, sin(ph) * R * .8, .15 * sin(uT * .5 + aR.y * 7.) + uScat * 1.5);
      Fw = normalize(vec3(-sin(ph) * dir, cos(ph) * .8 * dir, .05 * cos(uT * .5 + aR.y * 7.)));
      Sd = normalize(cross(Fw, vec3(0., 0., 1.))); Up = cross(Sd, Fw);
    }
    float part = aF.x; vec3 q, nq; float Hs = A.x * prof(aF.y);
    if (part < .5) {                             // body: an ellipse cross-section along the profile
      float s = aF.y, an = aF.z, Ws = A.y * prof(s);
      q = vec3(1. - 1.6 * s, Hs * sin(an), Ws * cos(an));
      float dH = (prof(s + .02) - prof(max(s - .02, .005))) / (.02 + min(s, .02)) * A.x;
      vec2 n2 = normalize(vec2(sin(an) / max(Hs, .01), cos(an) / max(Ws, .01)));
      nq = normalize(vec3(dH / 1.6 * .7, n2));
    } else if (part < 1.5) {                     // tail fin: forked / lunate / rounded
      float t = aF.y, v = aF.z, Hp = A.x * prof(1.);
      float L = Bp.x * (1. + Bp.z * (abs(v) - .45));
      q = vec3(-.6 - L * t, v * mix(Hp + .015, Bp.y, pow(t, .6)), 0.); nq = vec3(0., 0., 1.); Hs = Bp.y;
    } else if (part < 3.5) {                     // dorsal / anal fins (angelfish: tall trailing sails)
      float t = aF.y, qh = aF.z, dor = step(part, 2.5);
      float s = dor > .5 ? mix(Bp.w, .95, t) : mix(.5, .95, t);
      float fh = (dor > .5 ? A.z : A.w) * pow(sin(PI * min(t * 1.08, 1.)), .6);
      if (aR.z > 2.5 && dor > .5) fh *= 1. - .45 * exp(-pow((t - .38) / .1, 2.));      // clownfish: notched dorsal
      float hb = A.x * prof(s) * .93;
      q = vec3(1. - 1.6 * s - qh * fh * .7 * smoothstep(.2, 1., t), (hb + fh * qh) * (dor > .5 ? 1. : -1.), 0.);
      nq = vec3(0., 0., 1.); Hs = fh;
    } else {                                     // pectoral fins (rowing)
      float t = aF.y, qh = aF.z, side = aF.w, s0 = .3, flap = .55 + .45 * sin(uSwimPh * .5 + aR.y * 20.);
      vec3 root = vec3(1. - 1.6 * s0, -.2 * A.x * prof(s0), side * A.y * prof(s0) * .9);
      q = root + vec3(-.24 * t - .07 * qh, -.04 * t - .1 * qh * A.x * 2., side * (.04 + .14 * flap) * t);
      nq = normalize(vec3(0., .4, side)); Hs = 1.;
    }
    vYn = part < .5 ? q.y / max(Hs, .01) : 0.;
    float wag = sin(uSwimPh * (1. + .3 * aR.y) + aR.y * 40. - q.x * 3.2) * (.04 + .22 * pow(clamp((.75 - q.x) / 1.85, 0., 1.), 1.6));
    q.z += wag;
    vX = q; vF = aF; vSp = aR.z; vG = g; vHs = Hs;
    vec3 p = O + (Fw * q.x + Up * q.y + Sd * q.z) * aR.x, n = Fw * nq.x + Up * nq.y + Sd * nq.z;
    vL = p; vNL = n;
    vec4 mv = modelViewMatrix * vec4(warp(p), 1.); vN = normalize(normalMatrix * n); vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;
const FISH_F = /* glsl */`
  varying vec3 vX; varying vec4 vF; varying float vSp, vG, vHs, vYn;
  ${SOLID_F}
  void main() {
    prep();
    float k = vSp, part = vF.x, x = vX.x, yn = vYn;
    float w = kickW(vL) * .5 + dropW(vL);
    vec3 c, ca, cf; float em = 0., finEdge = 0.;
    float isBody = step(part, .5), fin = 1. - isBody;
    // fin coordinates: along the rays / across
    float ray = part < 1.5 ? vF.z * 7. : part < 3.5 ? vF.y * 11. : vF.y * 5. + vF.z * 3.;
    float rays = pow(abs(sin(ray * PI)), 6.), fq = part < 1.5 ? vF.y : vF.z;
    if (k < .5) {                                // chromis: blue-green, glowing lateral line
      c = mix(vec3(.12, .75, 1.), uC2, uTint * .6); ca = vec3(.7, 1., .95); cf = c;
      c *= mix(1.15, .55, smoothstep(-.3, .8, yn));
      em = isBody * exp(-pow((yn - .05) / .1, 2.)) * smoothstep(-.9, .5, x) * .45;
      finEdge = fin * smoothstep(.75, 1., fq) * .5;
    } else if (k < 1.5) {                        // blue tang: royal blue, black "palette" swirl, yellow tail
      c = mix(vec3(.15, .4, 1.), uC0, uTint * .5); ca = vec3(1., .85, .2); cf = c;
      float top = yn - (.05 + .45 * pow((x - .12) / .75, 2.)), isl = length(vec2(x + .02, (yn - .5) * 2.1)) - .3;
      float pal = smoothstep(-.04, .04, top) * smoothstep(.04, -.04, -isl) * smoothstep(.75, .6, x) * smoothstep(-.62, -.45, x);
      float band = isBody * pal;
      c *= 1. - .85 * band;
      if (part > .5 && part < 1.5) { c = ca; cf = ca; }
      em = isBody * (exp(-top * top * 600.) * step(-isl, 0.) + exp(-isl * isl * 600.) * step(0., top)) * smoothstep(.75, .55, x) * smoothstep(-.6, -.4, x) * .35;
      finEdge = fin * smoothstep(.8, 1., fq) * .7;
    } else if (k < 2.5) {                        // angelfish: yellow-gold with blue vertical stripes, glowing sail edges
      c = mix(vec3(1., .78, .2), uC1, uTint * .5); ca = mix(vec3(.25, .55, 1.), uC2, uTint * .4); cf = mix(c, ca, .4);
      float st = smoothstep(.55, .85, sin(x * 19.));
      c = mix(c, ca, st * .75 * isBody);
      finEdge = fin * smoothstep(.82, 1., fq) * 1.;
      em = isBody * st * .15;
    } else {                                     // clownfish: orange with three white bars outlined in black
      c = vec3(1., .42, .07); ca = vec3(1.); cf = c;
      float bx = min(min(abs(x - .6), abs(x - .05)), abs(x + .45)), bw = x > .3 ? .1 : x > -.2 ? .12 : .07;
      float bar = smoothstep(bw, bw - .03, bx), ol = smoothstep(bw + .05, bw, bx) - bar;
      if (part < .5 || part > 3.5) { c = mix(c, ca * .9, bar); c *= 1. - .85 * ol; }
      float dark = fin * smoothstep(.7, .85, fq);
      cf = mix(c, vec3(.02), dark);
      finEdge = fin * smoothstep(.93, 1., fq) * .8;
      em = isBody * bar * .25;
    }
    vec3 col;
    if (part < .5) {
      col = c * (.07 + .3 * UPL) + c * FR * (.45 + .4 * uGlow) + ca * em;
      vec2 e = vec2(x - .8, vX.y - .18 * vHs); float er = k > 2.5 ? .085 : k < .5 ? .075 : .065, d = length(e) / er;
      if (d < 1.3 && abs(vX.z) > .005) {
        float iris = smoothstep(1., .85, d), pup = smoothstep(.6, .5, d), spec = smoothstep(.25, .1, length(e / er - vec2(.25, .3)));
        col = mix(col, mix(vec3(1., .9, .4), ca, .5) * .7, iris);
        col = mix(col, vec3(.0), pup); col += vec3(1.) * spec * .8 + ca * smoothstep(1.3, 1., d) * (1. - iris) * .2;
      }
      float gill = exp(-pow((x - .58 - .12 * yn * yn) / .015, 2.)) * smoothstep(.9, .3, abs(yn));
      col *= 1. - .35 * gill;
      col += c * .06 * pow(.5 + .5 * sin(x * 60. + yn * 8.) * sin(yn * 25.), 4.);     // scale shimmer
    } else {
      col = cf * (.08 + .22 * UPL) + cf * rays * (.2 + .25 * uGlow) + cf * FR * .5 + mix(cf, ca, .3) * finEdge;
    }
    col += mix(c, vec3(1.), .35) * vG * .7 + mix(c, vec3(1.), .4) * w * .5;
    outc(col);
  }`;

// ---------------------------------------------------------------------------------------------- the ray + the turtle
// aG = who (0 ray, 1 turtle), part, t (span / along fraction), side ; position / normal in the animal's body frame
// parts: 0 ray top, 1 ray belly, 2 ray tail, 3 shell, 4 plastron, 5 head, 6 front flipper, 7 rear flipper
const BIG_V = /* glsl */`
  attribute vec4 aG;
  uniform float uPh;
  varying vec4 vG; varying vec3 vP;
  ${SOLID_V}
  void main() {
    vec3 p = position, n = normal; float part = aG.y, t = aG.z;
    if (part < 1.5) {                            // eagle-ray wing stroke (a travelling wave out to the tips)
      float a = uPh - t * 1.5, A = .5 * pow(t, 1.5);
      p.z += A * sin(a); float dz = .5 * (1.5 * sqrt(t) * sin(a) - 1.5 * pow(t, 1.5) * cos(a));
      n = normalize(n + vec3(0., -sign(p.y) * dz * .6, 0.));
    } else if (part < 2.5) { p.y += .1 * sin(uPh * .5 - p.x * 2.5) * clamp(-p.x - .6, 0., 2.); p.z += .05 * sin(uPh - p.x * 2.); }
    else if (part > 5.5) {                       // flippers rotate about their roots
      float ang = (part < 6.5 ? .75 : .3) * sin(uPh + (part < 6.5 ? 0. : PI * .5)), r = abs(p.y) - (part < 6.5 ? .28 : .2);
      p.z += sin(ang) * max(r, 0.) * 1.1; p.x -= (part < 6.5 ? .1 : 0.) * max(r, 0.) * (1. - cos(ang)) * 3.;
      n = normalize(n + vec3(0., -sign(p.y) * ang * .8, 0.));
    } else if (part > 4.5) { p.z += .02 * sin(uPh * 2.); p.y += .03 * sin(uPh * .5); }
    vG = aG; vP = p;
    vL = (modelMatrix * vec4(p, 1.)).xyz;   // only for the waves (approx: the group is near identity in the main view)
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    vNL = (mat3(modelMatrix) * n); vN = normalize(normalMatrix * n); vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;
const BIG_F = /* glsl */`
  varying vec4 vG; varying vec3 vP;
  ${SOLID_F}
  void main() {
    prep();
    float part = vG.y, t = vG.z, w = kickW(vL) + dropW(vL);
    vec3 col;
    if (part < 2.5) {                            // spotted eagle ray
      vec3 c = mix(vec3(.08, .25, .6), uC0, uTint * .5), sc = mix(vec3(.6, .95, 1.), uC2, uTint * .4);
      if (part < .5) {
        vec2 pv = vor(vP.xy * 7.); float spot = smoothstep(.3, .15, pv.x) * smoothstep(.0, .25, length(vP.xy - vec2(.55, 0.)));
        float edge = smoothstep(.85, 1., t) + smoothstep(.06, 0., abs(vG.w)) * 0.;
        vec2 e = vec2(vP.x - .62, abs(vP.y) - .12); float eye = smoothstep(.035, .02, length(e));
        col = c * (.1 + .35 * UPL) + c * FR * (.6 + .4 * uGlow) + sc * spot * (.35 + .45 * uGlow) + sc * eye * .8 + sc * edge * .3;
      } else if (part < 1.5) col = mix(c, vec3(.8, .9, 1.), .6) * (.08 + .12 * UPL) + c * FR * .5;
      else col = c * (.15 + .3 * UPL) + c * FR * .6 + sc * .15 * smoothstep(-2.2, -1., vP.x);
    } else {                                     // sea turtle: shell scutes with glowing seams, scaly head / flippers
      vec3 c = mix(vec3(.55, .4, .12), uC1, uTint * .4), sc = mix(vec3(1., .75, .3), uC1, uTint * .3);
      if (part < 3.5) {
        vec2 pv = vor(vP.xy * vec2(3.2, 4.2) + 3.1), pv2 = vor(vP.xy * 22.);
        float seam = smoothstep(.09, .0, pv.y - pv.x), ring = .5 + .5 * sin(pv.x * 40.);
        col = c * (.12 + .4 * UPL) * (.75 + .25 * ring) + c * FR * (.5 + .4 * uGlow) + sc * seam * (.35 + .55 * uGlow) + c * smoothstep(.2, .1, pv2.x) * .05;
      } else if (part < 4.5) col = vec3(.7, .6, .4) * (.08 + .1 * UPL) + c * FR * .3;
      else {
        vec2 pv = vor(vP.xy * 16.); float sca = smoothstep(.06, .0, pv.y - pv.x);
        vec3 sk = mix(vec3(.35, .45, .3), c, .4);
        col = sk * (.12 + .38 * UPL) * (1. - .5 * sca) + sk * FR * .6 + sc * sca * .12 * uGlow;
        if (part < 5.5) { vec2 e = vec2(vP.x - .7, vP.z - .05); float eye = smoothstep(.022, .014, length(e)) * step(.04, abs(vP.y)); col = mix(col, vec3(.02), eye); col += sc * smoothstep(.028, .022, length(e)) * step(.04, abs(vP.y)) * (1. - eye) * .6; }
        else col += sc * smoothstep(.85, 1., t) * .3;
      }
    }
    outc(col + col * w * .8 + vec3(.5, .8, 1.) * w * .12);
  }`;

// ---------------------------------------------------------------------------------------------- kelp + sea grass
// aK = root xyz + height, aS = attach s, phase, kind (0 stipe, 1 blade, 2 grass), width, aL = along, across, yaw, length
const KELP_V = /* glsl */`
  attribute vec4 aK, aS, aL;
  varying vec4 vS, vLb; varying vec3 vL, vN, vV, vNL;
  vec3 stalk(float s) {
    float A = (.25 + 2.2 * uSway) * pow(s, 1.4), ph = aS.y;
    vec3 p = aK.xyz + vec3(0., 0., s * aK.w);
    p.x += A * sin(uFlow + ph - s * 2.6); p.y += A * .45 * cos(uFlow * .8 + ph * 1.3 - s * 2.);
    return p;
  }
  void main() {
    vec3 p, n; float kind = aS.z;
    if (kind < .5) {                             // stipe: a thin round stem
      float s = aS.x; p = stalk(s); vec3 T = normalize(stalk(s + .01) - stalk(max(s - .01, 0.)));
      vec3 n1 = normalize(cross(T, vec3(1., 0., 0.))), n2 = cross(T, n1); float a = aL.y * 6.2831853;
      n = cos(a) * n1 + sin(a) * n2; p += n * aS.w;
    } else if (kind < 1.5) {                     // blade: a long ruffled leaf hanging off the stipe, with a gas bladder
      float sa = aS.x, bl = aL.x * aL.w; vec3 b = stalk(sa), T = normalize(stalk(sa + .02) - stalk(max(sa - .02, 0.)));
      vec2 dh = vec2(cos(aL.z), sin(aL.z));
      vec3 D = normalize(vec3(dh * .8, .35) + T * .7);
      vec3 Ac = normalize(cross(D, vec3(0., 0., 1.)) + 1e-4);
      vec3 Nb = cross(Ac, D);
      float wd = aS.w * pow(sin(PI * min(aL.x * .96 + .04, 1.)), .5) * (1. - .3 * aL.x);
      vec3 strm = vec3(sin(uFlow + aS.y - sa * 2.6), .45 * cos(uFlow * .8 + aS.y * 1.3), 0.) * (.15 + .5 * uSway);
      p = b + D * bl + (strm - vec3(0., 0., .35)) * bl * bl / max(aL.w, .3) + Ac * aL.y * wd;
      p += Nb * .025 * sin(aL.x * 11. + uFlow * 2.5) * abs(aL.y) * (1. + uSway);
      n = Nb;
    } else {                                     // sea grass blade
      float t = aL.x, L = aL.w; vec2 dh = vec2(cos(aL.z), sin(aL.z));
      vec2 bend = dh * .3 + vec2(sin(uFlow * 1.3 + aK.x * .4 + aK.y * .3 + aS.y), cos(uFlow + aK.y * .5 + aS.y)) * (.12 + .55 * uSway);
      vec3 ac = vec3(-dh.y, dh.x, 0.);
      p = aK.xyz + vec3(bend * t * t * L, t * L * (1. - .12 * t * t)) + ac * aL.y * aS.w * (1. - t * .85);
      n = normalize(cross(ac, normalize(vec3(bend * 2. * t, 1.))));
    }
    vS = aS; vLb = aL; vL = p; vNL = n;
    vec4 mv = modelViewMatrix * vec4(warp(p), 1.); vN = normalize(normalMatrix * n); vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;
const KELP_F = /* glsl */`
  varying vec4 vS, vLb;
  ${SOLID_F}
  void main() {
    prep();
    float kind = vS.z, w = kickW(vL) + dropW(vL);
    vec3 c0 = mix(vec3(.15, 1., .45), uC2, uTint), c1 = mix(vec3(.75, 1., .3), uC1, uTint), gold = mix(vec3(1., .8, .3), uC1, uTint * .5);
    vec3 col;
    if (kind < .5) {
      float s = vS.x, bx = fract(s * 1.5 - uFlow * .35 + vS.y) - .5, bub = exp(-bx * bx * 60.);
      vec3 c = mix(c0, c1, s) * .7;
      col = c * (.08 + .2 * UPL) + c * FR * .4 + c * (uGlow * .1 + .5 * bub * (.4 + uSway));
    } else if (kind < 1.5) {
      float a = vLb.x, ac = vLb.y;
      vec3 c = mix(c0, c1, .3 + .5 * a);
      float rib = exp(-ac * ac * 60.), vein = pow(.5 + .5 * sin(a * 34. - abs(ac) * 5.), 8.) * (1. - rib);
      float edge = smoothstep(.75, 1., abs(ac)), bladder = smoothstep(.12, .02, a);
      float bx = fract(vS.x * 1.5 - uFlow * .35 + vS.y) - .5, bub = exp(-bx * bx * 60.);
      col = c * (.04 + .14 * UPL) + c * FR * (.22 + .2 * uGlow) + c * (rib * .3 + vein * .1 + edge * .15) * (.4 + uGlow)
          + gold * bladder * (.35 + .4 * uGlow + .6 * bub);
    } else {
      float t = vLb.x;
      vec3 c = mix(c0 * .5, c1, t);
      float mid = exp(-vLb.y * vLb.y * 20.);
      col = c * (.05 + .16 * UPL) + c * FR * .35 + c * (.05 + .22 * t * t * uGlow) * (.6 + .4 * mid);
    }
    outc(col + mix(col, vec3(1.), .4) * w * .9 + c0 * w * .15);
  }`;

// ---------------------------------------------------------------------------------------------- sand + wall, water surface
const SAND_V = /* glsl */`
  ${SOLID_V}
  void main() { emit(position, normal); }`;
const SAND_F = /* glsl */`
  ${SOLID_F}
  void main() {
    prep();
    vec2 xy = vL.xy;
    float rock = smoothstep(1.2, 3.2, vL.z);
    float rp = dot(xy, vec2(.8, .6)) * 5.5 + vn(xy * .45) * 5. + vn(xy * 1.7) * .8;
    float rip = pow(.5 + .5 * sin(rp), 2.5), ripS = .5 + .5 * cos(rp);
    vec2 rv = vor(xy * .9 + vL.z * .5 + vec2(vn(xy * 2.), vn(xy.yx * 2.)) * .8); float crack = smoothstep(.05, .0, rv.y - rv.x) * vn(xy * 1.5 + 4.);
    float cs = caus(xy); cs = cs * cs * cs * 1.6;
    float lit = mix(.035 + .06 * rip + .02 * ripS, .03 + .05 * smoothstep(.0, .5, rv.x), rock) * (.4 + .6 * UPL);
    vec3 sandC = mix(vec3(.35, .55, .9), uC0, uTint * .6), rockC = mix(vec3(.4, .3, .7), uC1, uTint * .5);
    vec3 cc = mix(vec3(.45, .85, 1.), vec3(.85, 1., 1.), cs);
    vec3 col = mix(sandC, rockC, rock) * lit * (1. - .5 * crack * rock);
    col += cc * cs * (.07 + .13 * uGlow) * (1. - .5 * rock) * (.6 + .4 * rip);
    col += pal3(.6 + .2 * vn(xy * .3)) * crack * rock * (.03 + .08 * uGlow);
    vec2 gc = floor(xy * 40.); float gl = step(.985, h21(gc)) * smoothstep(.3, .1, length(fract(xy * 40.) - .5)) * (.3 + uHat * 3.);
    col += cc * gl * .25;
    float w = kickW(vL), dw = dropW(vL);
    col += mix(pal3(.3), vec3(1.), .3) * w * .3 + vec3(.5, .85, 1.) * dw * .2;
    float edge = smoothstep(19., 13., abs(vL.x)) * smoothstep(-15., -10., vL.y) * smoothstep(18., 13., vL.y);
    outc(col * edge);
  }`;
const SURF_V = /* glsl */`
  varying vec3 vL; varying float vI;
  void main() {
    vec3 p = position; p.z += .25 * sin(p.x * .4 + uT * .7) + .2 * sin(p.y * .5 - uT * .6);
    vL = p; vec4 mv = modelViewMatrix * vec4(warp(p), 1.); vI = distFade(-mv.z); gl_Position = projectionMatrix * mv;
  }`;
const SURF_F = /* glsl */`
  varying vec3 vL; varying float vI;
  void main() {
    float cs = caus(vL.xy * .6 + uT * .1), c2 = caus(vL.yx * 1.3 - uT * .07);
    float I = (.006 + .12 * cs * cs + .04 * c2 * c2) * (.35 + .5 * uGlow) + .2 * dropW(vL);
    float edge = smoothstep(30., 18., length(vL.xy));
    vec3 c = mix(mix(vec3(.3, .65, 1.), uC0, uTint), vec3(.8, 1., 1.), cs * .4);
    gl_FragColor = vec4(c * I * edge * vI * uBright * uMaster, 1.);
  }`;

// ---------------------------------------------------------------------------------------------- additive extras (old style)
// segments drawn as camera-facing soft ribbons (light shafts)
const RIB_MAIN = /* glsl */`
  varying vec3 vC; varying float vI, vSide;
  void main() {
    vec3 a, b; float wd; seg(a, b, wd);
    vec3 p = mix(a, b, aS.y); vec3 c; float I; shade(p, c, I);
    mat4 mv = viewMatrix * modelMatrix;
    vec4 A = mv * vec4(warp(a), 1.), Bv = mv * vec4(warp(b), 1.), P = mix(A, Bv, aS.y);
    vec3 dir = Bv.xyz - A.xyz; dir = length(dir) > 1e-5 ? normalize(dir) : vec3(1., 0., 0.);
    vec3 n = cross(dir, normalize(P.xyz)); n = length(n) > 1e-5 ? normalize(n) : vec3(0., 1., 0.);
    P.xyz += n * aS.x * wd * mScale(); vSide = aS.x;
    vC = c; vI = I * distFade(-P.z);
    gl_Position = projectionMatrix * P;
  }`;
const RIB_F = /* glsl */`
  uniform float uMaster, uBright;
  varying vec3 vC; varying float vI, vSide;
  void main() { gl_FragColor = vec4(vC * vI * exp(-vSide * vSide * 2.5) * (1. - vSide * vSide) * uBright * uMaster, 1.); }`;
const PT_MAIN = /* glsl */`
  varying vec3 vC; varying float vI;
  void main() {
    vec3 p; float sz, I; vec3 c; pt(p, sz, c, I);
    vec4 mv = modelViewMatrix * vec4(warp(p), 1.);
    vC = c; vI = I * distFade(-mv.z);
  #ifdef PXMAX
    float px = sz * uPx * mScale() / -mv.z; vI *= min(1., px / PXMAX); gl_PointSize = clamp(px, 1.5, PXMAX);
  #else
    gl_PointSize = clamp(sz * uPx * mScale() / -mv.z, 1., 64.);
  #endif
    gl_Position = projectionMatrix * mv;
  }`;
const PT_F = /* glsl */`
  uniform float uMaster, uBright;
  varying vec3 vC; varying float vI;
  void main() { vec2 d = gl_PointCoord - .5; float r2 = dot(d, d) * 4.; if (r2 > 1.) discard;
    float halo = exp(-r2 * 4.) - exp(-4.), core = exp(-r2 * 30.);
    gl_FragColor = vec4((vC * halo * .6 + mix(vC, vec3(1.), .6) * core) * vI * uBright * uMaster, 1.); }`;

// light shafts from the surface: aP = top xyz + sway phase, aQ = bottom xyz + width
const SHAFT = /* glsl */`
  attribute vec4 aP, aQ; attribute vec2 aS;
  void seg(out vec3 a, out vec3 b, out float wd) {
    vec2 sw = .8 * vec2(sin(uT * .11 + aP.w), cos(uT * .09 + aP.w * 1.7));
    a = aP.xyz; b = aQ.xyz + vec3(sw, 0.); wd = aQ.w;
  }
  void shade(vec3 p, out vec3 c, out float I) {
    float s = aS.y;
    I = (.018 + .02 * uGlow) * (.55 + .45 * sin(uT * .4 + aP.w * 5.)) * (1. - .7 * s) + .05 * dropW(p);
    c = mix(vec3(.35, .75, 1.), uC2, uTint * .6);
  }`;

// plankton + marine snow: aP = home xyz + random, aR = size, phase, snow flag, -
const PLANK = /* glsl */`
  attribute vec4 aP, aR;
  void pt(out vec3 p, out float sz, out vec3 c, out float I) {
    p = aP.xyz + vec3(.7 * sin(uT * .13 + aR.y * 6.), .7 * cos(uT * .11 + aP.w * 7.), 0.);
    p.xy = mod(p.xy + vec2(uDrift, uDrift * .4) + 22., 44.) - 22.;
    p.z = mod(p.z + uDrift * .12 - aR.z * uT * .05 + .4 * sin(uT * .2 + aP.w * 9.), ${(SURF - .5).toFixed(1)});
    float tw = .45 + .55 * pow(.5 + .5 * sin(uT * (.6 + 2. * aR.y) + aP.w * 60.), 3.);
    float sk = uHat * 3.2 * step(.88, hsh(aP.w * 917. + floor(uT * 16.))) * (1. - aR.z);
    I = ((.08 + .2 * uGlow) * tw + sk) * (1. - .6 * aR.z) + .6 * (kickW(p) * .4 + dropW(p));
    sz = aR.x * (1. + .7 * sk);
    c = mix(mix(vec3(.4, .9, 1.), uC2, uTint), vec3(1.), clamp(sk * .3 + aR.z * .5, 0., .7));
  }`;

const blend = { blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, transparent: true, toneMapped: false };
const rnd = (a, b) => a + Math.random() * (b - a);
const norm3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const Z4 = [0, 0, 0, 0];

// geometry builder: position + normal + named vec4 attributes; grid surfaces with finite-difference normals
class GB {
  constructor(names) { this.P = []; this.N = []; this.ix = []; this.A = {}; for (const k of names) this.A[k] = []; this.n = 0; }
  vert(p, nr, at) {
    this.P.push(p[0], p[1], p[2]); this.N.push(nr[0], nr[1], nr[2]);
    for (const k in this.A) { const a = at[k] || Z4; if (typeof a === 'number') this.A[k].push(a); else this.A[k].push(a[0], a[1], a[2], a[3]); }
    return this.n++;
  }
  // nu x nv vertices from f(i, j) -> { p, n?, nh?, o?, at }; wrapU: the last column repeats the first (seam)
  grid(nu, nv, f, wrapU = false) {
    const V = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) V.push(f(i, j));
    const P = (i, j) => V[j * nu + i].p, o = this.n;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const v = V[j * nu + i]; let nr = v.n;
      if (!nr) {
        const i0 = wrapU ? (i === 0 ? nu - 2 : i - 1) : Math.max(i - 1, 0), i1 = wrapU ? (i === nu - 1 ? 1 : i + 1) : Math.min(i + 1, nu - 1);
        const j0 = Math.max(j - 1, 0), j1 = Math.min(j + 1, nv - 1);
        const c = cross(sub(P(i1, j), P(i0, j)), sub(P(i, j1), P(i, j0))), l = len(c);
        nr = l > 1e-9 ? scl(c, 1 / l) : (v.nh || [0, 0, 1]);
        if (v.o && dot(nr, v.o) < 0) nr = scl(nr, -1);
      }
      this.vert(v.p, nr, v.at);
    }
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) {
      const a = o + j * nu + i, b = a + 1, c = a + nu, d = c + 1; this.ix.push(a, b, c, b, d, c);
    }
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    for (const k in this.A) g.setAttribute(k, new THREE.Float32BufferAttribute(this.A[k], this.A[k].length / this.n));
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.ix, 1) : new THREE.Uint16BufferAttribute(this.ix, 1)); return g;
  }
}
// parallel-transport tube along pts (radii rad); f(k, ang01, L) -> attributes
function tube(G, pts, rad, sides, atf) {
  const n = pts.length, T = [], U = [], W = [], L = [0];
  for (let k = 0; k < n; k++) T.push(norm(sub(pts[Math.min(k + 1, n - 1)], pts[Math.max(k - 1, 0)])));
  for (let k = 1; k < n; k++) L.push(L[k - 1] + len(sub(pts[k], pts[k - 1])));
  let u = norm(cross(Math.abs(T[0][2]) < .9 ? [0, 0, 1] : [1, 0, 0], T[0]));
  for (let k = 0; k < n; k++) { u = norm(sub(u, scl(T[k], dot(u, T[k])))); U.push(u); W.push(cross(T[k], u)); }
  G.grid(sides + 1, n, (i, j) => {
    const a = i / sides * TAU, d = add(scl(U[j], Math.cos(a)), scl(W[j], Math.sin(a)));
    return { p: add(pts[j], scl(d, rad[j])), nh: rad[j] < 1e-6 ? T[j] : d, at: atf(j, i / sides, L[j], L[n - 1]) };
  }, true);
}
// a round cap: extend the polyline past its end so the tube closes to a point
function capEnd(pts, rad) {
  const n = pts.length, d = norm(sub(pts[n - 1], pts[n - 2])), r = rad[n - 1], e = pts[n - 1];
  pts.push(add(e, scl(d, r * .55)), add(e, scl(d, r * .9))); rad.push(r * .8, 0);
}
function segGeo(S) {   // segment list -> soft ribbon quads (4 verts)
  const n = S.P.length / 4, k = 4, ends = [[-1, 0], [1, 0], [-1, 1], [1, 1]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * k * 3), 3));
  for (const nm of Object.keys(S)) {
    const src = S[nm], a = new Float32Array(n * k * 4);
    for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) a.set(src.slice(i * 4, i * 4 + 4), (i * k + j) * 4);
    g.setAttribute('a' + nm, new THREE.BufferAttribute(a, 4));
  }
  const s = new Float32Array(n * k * 2);
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) s.set(ends[j], (i * k + j) * 2);
  g.setAttribute('aS', new THREE.BufferAttribute(s, 2));
  const idx = new Uint32Array(n * 6); for (let q = 0; q < n; q++) { const o = q * 4; idx.set([o, o + 1, o + 2, o + 1, o + 3, o + 2], q * 6); }
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
function ptGeo(S) {
  const n = S.P.length / 4, g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  for (const nm of Object.keys(S)) g.setAttribute('a' + nm, new THREE.BufferAttribute(new Float32Array(S[nm]), 4));
  return g;
}
// instanced geometry: base grid built by f, per-instance vec4 attributes
function instGeo(base, inst, count) {
  const g = new THREE.InstancedBufferGeometry();
  for (const k in base.attrs) g.setAttribute(k, new THREE.Float32BufferAttribute(base.attrs[k].data, base.attrs[k].size));
  g.setIndex(base.ix);
  for (const k in inst) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(inst[k]), 4));
  g.instanceCount = count; return g;
}
// fish base mesh (hi / lo detail): aF = part, a, b, side
function fishBase(hi) {
  const F = [], ix = []; let n = 0;
  const grid = (nu, nv, f, wrap) => {
    const o = n; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { F.push(...f(i, j)); n++; }
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < (wrap ? nu : nu - 1); i++) {
      const a = o + j * nu + i, b = o + j * nu + (i + 1) % nu, c = a + nu, d = b + nu; ix.push(a, b, c, b, d, c);
    }
  };
  const [NS, NA, NT, NV, ND, NQ] = hi ? [16, 12, 6, 7, 10, 3] : [8, 7, 3, 4, 5, 2];
  grid(NA, NS, (i, j) => [0, .5 - .5 * Math.cos(Math.PI * j / (NS - 1)), i / NA * TAU, 0], true);
  grid(NV, NT, (i, j) => [1, j / (NT - 1), i / (NV - 1) * 2 - 1, 0]);
  grid(ND, NQ, (i, j) => [2, i / (ND - 1), j / (NQ - 1), 0]);
  grid(Math.max(3, ND - 2), NQ, (i, j) => [3, i / (Math.max(3, ND - 2) - 1), j / (NQ - 1), 0]);
  if (hi) for (const sd of [-1, 1]) grid(4, 3, (i, j) => [4, i / 3, j / 2, sd]);
  return { attrs: { aF: { data: F, size: 4 }, position: { data: new Array(n * 3).fill(0), size: 3 } }, ix, n };
}

export class Reef extends World {
  static ownDrop = true;   // stages its own drop flash: the director's global drop flash is kept light
  static title = 'REEF'; static flavors = { psy: 1.5, techno: .7, peak: 1.1 }; static calm = 0.6;
  constructor(s) {
    super(s);
    const U = this.U = {
      uT: { value: 0 }, uMaster: { value: 1 }, uBright: { value: 1 }, uGlow: { value: .6 }, uKickT: { value: -99 }, uKickA: { value: 0 },
      uDropT: { value: -99 }, uSuck: { value: 0 }, uTwist: { value: 0 }, uBreath: { value: 0 }, uTint: { value: .45 }, uPx: { value: 700 },
      uSway: { value: 0 }, uFlow: { value: 0 }, uHat: { value: 0 }, uOpen: { value: .5 }, uScat: { value: 0 }, uSpecG: { value: 1 }, uDrift: { value: 0 },
      uPc: { value: new THREE.Vector3() }, uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() },
      uKc: { value: new THREE.Vector2() }, uSpec: { value: new Float32Array(16) },
      uTr0: { value: new Float32Array(NTR * 3) }, uTr1: { value: new Float32Array(NTR * 3) }, uTrAge: { value: 0 }, uTrDt: { value: TRDT },
      uTurnG: { value: new THREE.Vector2() }, uSwimPh: { value: 0 },
    };
    const add = (o) => { o.frustumCulled = false; this.group.add(o); return o; };
    const solid = (vs, fs, extra = {}) => new THREE.ShaderMaterial({ uniforms: extra.uniforms || U, vertexShader: COMMON + vs, fragmentShader: FRAG + fs, side: THREE.DoubleSide, toneMapped: false });
    const glow = (vs, fs, extra = {}) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: COMMON + vs, fragmentShader: FRAG + fs, side: THREE.DoubleSide, ...blend, ...extra });
    const pts = (body, S, defines = {}, frag = PT_F) => add(new THREE.Points(ptGeo(S), new THREE.ShaderMaterial({ uniforms: U, vertexShader: COMMON + body + PT_MAIN, fragmentShader: frag, defines, ...blend })));
    this.build();
    // opaque, lit, depth-writing bodies first
    add(new THREE.Mesh(this.Gsand, solid(SAND_V, SAND_F)));
    add(new THREE.Mesh(this.Gcoral, solid(CORAL_V, CORAL_F)));
    add(new THREE.Mesh(this.Gkelp, solid(KELP_V, KELP_F)));
    add(new THREE.Mesh(this.Gtent, solid(TENT_V, TENT_F)));
    add(new THREE.Mesh(this.Gdisc, solid(DISC_V, DISC_F)));
    const fm = solid(FISH_V, FISH_F);
    add(new THREE.Mesh(this.GfishHi, fm)); add(new THREE.Mesh(this.GfishLo, fm));
    this.ray = add(new THREE.Mesh(this.Gray, solid(BIG_V, BIG_F, { uniforms: { ...U, uPh: { value: 0 } } })));
    this.tur = add(new THREE.Mesh(this.Gtur, solid(BIG_V, BIG_F, { uniforms: { ...U, uPh: { value: 0 } } })));
    for (const m of [this.ray, this.tur]) m.matrixAutoUpdate = false;
    // glows (additive, depth-tested so the reef hides them)
    add(new THREE.Mesh(this.Glace, glow(LACE_V, LACE_F)));
    add(new THREE.Mesh(this.Gsurf, glow(SURF_V, SURF_F)));
    add(new THREE.Mesh(segGeo(this.Sshaft), new THREE.ShaderMaterial({ uniforms: U, vertexShader: COMMON + SHAFT + RIB_MAIN, fragmentShader: RIB_F, ...blend })));
    pts(POLYP, this.Spolyp, { PXMAX: '40.' }, POLYP_F);
    pts(PLANK, this.Splank, { PXMAX: '9.' });
    // school leaders
    this.sch = [0, 1].map((i) => {
      const a = rnd(0, TAU), p = [Math.cos(a) * 7, Math.sin(a) * 5, 3 + i * 1.5], yaw = a + Math.PI / 2;
      const tr = i ? U.uTr1.value : U.uTr0.value;
      for (let k = 0; k < NTR; k++) { const d = k * TRDT * 4; tr.set([p[0] - Math.cos(yaw) * d, p[1] - Math.sin(yaw) * d, p[2]], k * 3); }
      return { p, yaw, pitch: 0, turn: 0, glow: 0, w: rnd(0, 10), tr };
    });
    this.trAge = 0; this.kk = 0; this.sn = 0; this.hatS = 0; this.bassS = 0; this.e = 0; this.glow = .6; this.br = 1; this.scat = 0; this.swim = 0;
    this.spec = new Float32Array(16); this.specM = new Float32Array(16); this.dropSeen = -999; this.spd = 3; this.flow = 0; this.drift = 0; this.lastB = null; this.which = 0;
    this.hot = [[0, 0], GARDEN, [5, 7], [-9, 6], [9, -5], [2, -9]];
    this.rayA = rnd(0, TAU); this.turA = rnd(0, TAU);
    this._m = new THREE.Matrix4(); this._x = new THREE.Vector3(); this._y = new THREE.Vector3(); this._z = new THREE.Vector3();
  }

  // ---------------------------------------------------------------------------------------------- the reef
  build() {
    const CO = new GB(['aA', 'aB']), LA = new GB(['aA', 'aB']), PO = { P: [], R: [] };
    const spots = [];
    const free = (x, y, r) => !spots.some((s) => Math.hypot(s[0] - x, s[1] - y) < r + s[2]);
    const colony = (x, y, kind) => {
      const z0 = terr(x, y) - .05, cr = Math.random(), sc = rnd(.75, 1.3);
      if (kind === 0 || kind === 1) {                    // staghorn / soft coral: branching trees of tapered tubes
        const br = [], soft = kind === 1;
        const grow = (p, dir, ln, depth, w) => {
          const st = soft ? .15 : .2, steps = Math.max(2, Math.round(ln / st)), pts = [p], rad = [w]; let cur = p;
          for (let k = 0; k < steps; k++) {
            const wig = soft ? .22 : .16;
            dir = norm3([dir[0] + gauss() * wig, dir[1] + gauss() * wig, dir[2] + gauss() * wig + (soft ? .12 : .07)]);
            cur = [cur[0] + dir[0] * st, cur[1] + dir[1] * st, cur[2] + dir[2] * st]; pts.push(cur); rad.push(w * (1 - .4 * (k + 1) / steps));
            if (depth < 3 && k > 0 && k < steps - 1 && Math.random() < (soft ? .2 : .13)) grow(cur, norm3([dir[0] + gauss() * .8, dir[1] + gauss() * .8, dir[2] + .3]), ln * .55, depth + 1, rad[rad.length - 1] * .75);
          }
          const term = depth >= 3;
          if (!term) for (let c = 0; c < 2; c++) grow(cur, norm3([dir[0] + gauss() * .7, dir[1] + gauss() * .7, dir[2] + .25]), ln * .62, depth + 1, rad[rad.length - 1] * .9);
          br.push({ pts, rad, term });
        };
        const nt = soft ? 1 + ((Math.random() * 2) | 0) : 2 + ((Math.random() * 3) | 0);
        for (let t = 0; t < nt; t++) grow([x + gauss() * .1, y + gauss() * .1, z0], norm3([gauss() * .45, gauss() * .45, 1]), rnd(.9, 1.4) * sc * (soft ? .8 : 1), 0, (soft ? .085 : .065) * sc);
        let H = .5; for (const b of br) for (const p of b.pts) H = Math.max(H, p[2] - z0);
        const sw = soft ? .9 : .35;
        for (const b of br) {
          const tip = b.pts[b.pts.length - 1];
          if (b.term) { PO.P.push(...tip, (tip[2] - z0) / H); PO.R.push(soft ? .07 : .09, cr, sw, 0); capEnd(b.pts, b.rad); }
          const sides = b.rad[0] > .04 ? 8 : 6, ofs = Math.random() * 3;
          tube(CO, b.pts, b.rad, sides, (j, u, L, Lt) => ({ aA: [(b.pts[j][2] - z0) / H, cr, sw, kind], aB: [u, L + ofs, b.term ? clamp(1 - (Lt - L) / .3) : 0, b.rad[j]] }));
          if (soft && b.term) for (let k = 0; k < 7; k++) { const q = b.pts[Math.max(0, b.pts.length - 3 - (k % 3))]; PO.P.push(q[0] + gauss() * .05, q[1] + gauss() * .05, q[2] + gauss() * .04, (q[2] - z0) / H); PO.R.push(.06, cr, sw, 0); }
        }
        return 1.1 * sc;
      }
      if (kind === 2) {                                  // sea fan: skeleton veins (tubes) + lace membrane in a curved plane
        const yaw = rnd(0, TAU), ux = [Math.cos(yaw), Math.sin(yaw), 0], nx = [-Math.sin(yaw), Math.cos(yaw), 0], cv = rnd(-.15, .15);
        const P3 = (s, t) => add(add([x, y, z0], scl(ux, s)), add([0, 0, t], scl(nx, cv * s * s - .03 * t)));
        const br = [], all = [];
        const grow = (p, a, ln, depth) => {
          const st = .14, steps = Math.max(2, Math.round(ln / st)), pts = [p], rad = [.032 * Math.pow(.72, depth) * sc]; let cur = p;
          for (let k = 0; k < steps; k++) { a += gauss() * .12; a *= .97; cur = [cur[0] + Math.sin(a) * st, cur[1] + Math.cos(a) * st]; pts.push(cur); rad.push(rad[0] * (1 - .25 * (k + 1) / steps)); all.push(cur); }
          br.push({ pts, rad, depth });
          if (depth < 5) { grow(cur, a - rnd(.25, .6), ln * .8, depth + 1); grow(cur, a + rnd(.25, .6), ln * .8, depth + 1); }
          else PO.P.push(...P3(cur[0], cur[1]), 0), PO.R.push(.055, cr, 1, 0);
        };
        const po0 = PO.P.length;
        grow([0, 0], gauss() * .2, .55 * sc, 0);
        let H = .5; for (const p of all) H = Math.max(H, p[1]);
        for (let i = po0; i < PO.P.length; i += 4) PO.P[i + 3] = (PO.P[i + 2] - z0) / H;
        for (const b of br) {
          if (b.depth > 4) continue;
          const p3 = b.pts.map((q) => P3(q[0], q[1]));
          tube(CO, p3, b.rad, b.depth < 2 ? 5 : 4, (j) => ({ aA: [b.pts[j][1] / H, cr, 1, 2], aB: [0, 0, 0, 0] }));
        }
        // membrane: polar grid out to the skeleton's outline
        const NA = 20, NR = 9, ang = all.map((p) => Math.atan2(p[0], p[1])), amin = Math.min(...ang) - .08, amax = Math.max(...ang) + .08;
        const R = []; for (let i = 0; i < NA; i++) { const a = amin + (amax - amin) * i / (NA - 1); let m = .1; all.forEach((p, k) => { if (Math.abs(ang[k] - a) < .16) m = Math.max(m, Math.hypot(p[0], p[1])); }); R.push(m); }
        const Rs = R.map((r, i) => (R[Math.max(0, i - 1)] + 2 * r + R[Math.min(NA - 1, i + 1)]) / 4 * 1.03);
        LA.grid(NA, NR, (i, j) => { const a = amin + (amax - amin) * i / (NA - 1), rr = Rs[i] * j / (NR - 1), s = rr * Math.sin(a), t = rr * Math.cos(a);
          return { p: P3(s, t), n: nx, at: { aA: [t / H, cr, 1, 2], aB: [s, t, j / (NR - 1), 0] } }; });
        return .9 * sc;
      }
      if (kind === 3) {                                  // tube sponges: hollow vases with a rim and a throat
        const nt = 2 + ((Math.random() * 4) | 0); let Hm = .5;
        const tubes = []; for (let t = 0; t < nt; t++) { const H = rnd(.7, 1.9) * sc; Hm = Math.max(Hm, H); tubes.push(H); }
        tubes.forEach((H) => {
          const cx = x + gauss() * .35, cy = y + gauss() * .35, r0 = rnd(.11, .2) * sc, th = r0 * .22, bz = terr(cx, cy) - .05, lx = gauss() * .12, ly = gauss() * .12, ph = Math.random() * 9;
          const prof = [];
          for (let k = 0; k <= 7; k++) { const f = k / 7; prof.push([r0 * (.85 + .3 * f + .05 * Math.sin(k * 1.7 + ph)), H * f, 0]); }
          const rt = prof[7][0];
          for (let k = 1; k <= 5; k++) { const a = Math.PI * k / 6; prof.push([rt - th + th * Math.cos(a), H + th * Math.sin(a), 1]); }
          for (let k = 0; k <= 5; k++) { const f = k / 5; prof.push([(rt - 2 * th) * (1 - .25 * f) * (k === 5 ? .0 : 1), H * (1 - .88 * f), 2]); }
          CO.grid(15, prof.length, (i, j) => { const [r, z, reg] = prof[j], a = i / 14 * TAU;
            return { p: [cx + r * Math.cos(a) + lx * z, cy + r * Math.sin(a) + ly * z, bz + z], nh: [0, 0, reg > 1.5 ? 1 : -1], at: { aA: [(z) / Hm, cr, .15, 3], aB: [i / 14, z, reg, r] } }; }, true);
        });
        return .8 * sc;
      }
      if (kind === 4) {                                  // brain coral: a lumpy dome
        const R = rnd(.45, .9) * sc, Hd = R * rnd(.55, .75), ph = Math.random() * 9;
        CO.grid(29, 11, (i, j) => {
          const th = i / 28 * TAU, ph2 = j / 10 * Math.PI / 2, lump = 1 + .07 * Math.sin(3 * th + ph) * Math.cos(ph2) + .04 * Math.sin(5 * th + ph * 2);
          const l = [R * Math.cos(ph2) * Math.cos(th) * lump, R * Math.cos(ph2) * Math.sin(th) * lump, Hd * Math.sin(ph2) - .08];
          return { p: [x + l[0], y + l[1], z0 + l[2]], nh: [0, 0, 1], o: [l[0], l[1], l[2] + .1], at: { aA: [.15 + .35 * Math.sin(ph2), cr, 0, 4], aB: [l[0], l[1], l[2], R] } };
        }, true);
        return R * 1.1;
      }
      // table / plate coral: a stalk and 1-2 tiers of wavy plates
      const zt = z0 + rnd(.4, 1) * sc, Rp = rnd(.6, 1.15) * sc, tiers = Math.random() < .5 ? 1 : 2, H = zt - z0 + .3;
      const stalk = [[x, y, z0], [x + gauss() * .05, y + gauss() * .05, (z0 + zt) / 2], [x, y, zt + .02]];
      tube(CO, stalk, [.1 * sc, .08 * sc, .07 * sc], 8, (j, u, L) => ({ aA: [(stalk[j][2] - z0) / H, cr, .1, 9], aB: [u, L, 0, .08] }));
      for (let t = 0; t < tiers; t++) {
        const R = Rp * (1 - .35 * t), zc = zt - t * .22 * sc, ph = Math.random() * 9, tx = gauss() * .06, ty = gauss() * .06, ox = t * gauss() * .15, oy = t * gauss() * .15;
        CO.grid(37, 8, (i, j) => {
          const th = i / 36 * TAU, re = R * (1 + .08 * Math.sin(5 * th + ph) + .04 * Math.sin(11 * th + ph * 2)), r = re * (j / 7);
          const px = r * Math.cos(th), py = r * Math.sin(th);
          return { p: [x + ox + px, y + oy + py, zc + .12 * r * r / R + tx * px + ty * py + .025 * Math.sin(th * 7 + ph) * (j / 7)], nh: [0, 0, 1], o: [0, 0, 1], at: { aA: [(zc - z0) / H, cr, .12, 5], aB: [j / 7, i / 36, 0, 0] } };
        }, true);
        for (let k = 0; k < 10; k++) { const th = k / 10 * TAU + ph; PO.P.push(x + ox + Math.cos(th) * R * .97, y + oy + Math.sin(th) * R * .97, zc + .12 * R, (zc - z0) / H); PO.R.push(.06, cr, .12, 0); }
      }
      return Rp;
    };
    // place colonies (denser on the wall, none in the anemone garden)
    const plan = [];
    for (let tries = 0; plan.length < 66 && tries < 6000; tries++) {
      const x = rnd(-16, 16), y = rnd(-12, 15);
      if (Math.hypot(x - GARDEN[0], y - GARDEN[1]) < 3.2) continue;
      if (y < 5 && Math.random() < .35) continue;
      if (plan.some((s) => Math.hypot(s[0] - x, s[1] - y) < 1.8)) continue;
      plan.push([x, y]);
    }
    const KINDS = [0, 0, 0, 0, 0, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5, 5];
    plan.forEach(([x, y], i) => { const k = i < KINDS.length ? KINDS[i] : KINDS[(Math.random() * KINDS.length) | 0]; spots.push([x, y, colony(x, y, k)]); });
    this.coralSpots = spots;
    // giant clams, starfish, urchins on the sand
    const sandSpot = (r) => { for (let t = 0; t < 400; t++) { const x = rnd(-15, 15), y = rnd(-12, 5); if (Math.hypot(x - GARDEN[0], y - GARDEN[1]) > 3 && free(x, y, r)) { spots.push([x, y, r]); return [x, y]; } } return [rnd(-15, 15), rnd(-12, 4)]; };
    for (let c = 0; c < 7; c++) {
      const [x, y] = sandSpot(.6), z0 = terr(x, y) - .05, yaw = rnd(0, TAU), cr = Math.random(), Lc = rnd(.3, .5), Wc = Lc * .45, Hc = Lc * .7, gap = Lc * .12;
      const ca = Math.cos(yaw), sa = Math.sin(yaw), T = (l) => [x + l[0] * ca - l[1] * sa, y + l[0] * sa + l[1] * ca, z0 + l[2]];
      const fold = (u) => .05 * Lc * Math.sin(u * 4.5 * Math.PI);
      for (const sg of [-1, 1]) CO.grid(21, 9, (i, j) => {
        const u = i / 20 * 2 - 1, v = j / 8, cu = Math.sqrt(1 - u * u * .92);
        const l = [Lc * u * (.35 + .65 * Math.sin(v * Math.PI / 2)), sg * ((Wc * Math.sin(Math.PI * v) * .9 + gap * v) * cu + fold(u) * v), Hc * Math.sin(v * Math.PI / 2) * cu];
        return { p: T(l), o: [0, 0, 0], at: { aA: [.3, cr, 0, 6], aB: [u, v, 0, 0] } };
      });
      CO.grid(21, 7, (i, j) => {
        const u = i / 20 * 2 - 1, wv = j / 6 * 2 - 1, cu = Math.sqrt(1 - u * u * .92);
        const l = [Lc * u * .97, wv * (gap + fold(u)) * 1.25 * cu, Hc * cu - .015 + .05 * Lc * (1 - wv * wv) * cu];
        return { p: T(l), nh: [0, 0, 1], o: [0, 0, 1], at: { aA: [.35, cr, 0, 7], aB: [u, wv, 0, 0] } };
      });
    }
    for (let c = 0; c < 14; c++) {
      const [x, y] = sandSpot(.3), z0 = terr(x, y) + .005, R = rnd(.14, .26), ph = Math.random() * TAU, cr = Math.random();
      CO.grid(61, 6, (i, j) => {
        const th = i / 60 * TAU, f = Math.pow(.5 + .5 * Math.cos(5 * (th - ph)), 2.2), Re = R * (.32 + .68 * f), r = Re * (j / 5) * .999;
        return { p: [x + r * Math.cos(th), y + r * Math.sin(th), z0 + R * .2 * (1 - Math.pow(j / 5, 2)) * (.5 + .5 * f) + .03 * Math.pow(j / 5, 3)], nh: [0, 0, 1], o: [0, 0, 1], at: { aA: [.1, cr, 0, 8], aB: [r * Math.cos(th), r * Math.sin(th), j / 5, f] } };
      }, true);
    }
    for (let c = 0; c < 10; c++) {
      const [x, y] = sandSpot(.4), R = rnd(.1, .16), z0 = terr(x, y) + R * .5, cr = Math.random();
      CO.grid(13, 7, (i, j) => { const th = i / 12 * TAU, ph = -Math.PI / 2 + Math.PI * j / 6;
        return { p: [x + R * Math.cos(ph) * Math.cos(th), y + R * Math.cos(ph) * Math.sin(th), z0 + R * .8 * Math.sin(ph)], nh: [0, 0, Math.sign(ph) || 1], o: [Math.cos(th), Math.sin(th), Math.sin(ph)], at: { aA: [.1, cr, 0, 9], aB: Z4 } }; }, true);
      for (let k = 0; k < 46; k++) {
        const zz = 1 - (k + .5) / 46 * 1.35, rr = Math.sqrt(Math.max(0, 1 - zz * zz)), th = k * 2.39996;
        if (zz < -.3) continue;
        const d = [rr * Math.cos(th), rr * Math.sin(th), zz], b = [x + d[0] * R * .9, y + d[1] * R * .9, z0 + d[2] * R * .72], Ls = R * rnd(1.8, 2.8);
        const tip = add(b, scl(d, Ls)), rs = Math.random();
        tube(CO, [b, tip], [.011, 0], 3, (j) => ({ aA: [.1 + .5 * j, cr, 0, 10], aB: [0, j * Ls, Ls, rs] }));
      }
    }
    this.Gcoral = CO.geo(); this.Glace = LA.geo(); this.Spolyp = PO;
    // anemones: a garden + loners. Tentacles (instanced tubes) + column / oral disc (instanced lathe)
    const TP = [], TQ = [], TR = [], DP = [], DR = [], homes = [];
    const anem = (x, y, sz) => {
      const z0 = terr(x, y) - .02, ar = Math.random(), nt = Math.round(24 + 13 * sz), ring = .14 * sz, colH = .2 * sz;
      DP.push(x, y, z0, 0); DR.push(ar, ring, sz, colH);
      for (let t = 0; t < nt; t++) {
        const inner = t % 3 === 0, ang = t / nt * TAU + gauss() * .05, L = rnd(.55, .8) * sz * (inner ? .7 : 1);
        TP.push(x, y, z0, ang); TQ.push(0, 0, L, Math.random()); TR.push(ar, inner ? ring * .55 : ring, sz, colH);
      }
      return [x, y, z0 + colH + .25 * sz];
    };
    for (let i = 0; i < 14; i++) { const a = rnd(0, TAU), r = Math.sqrt(Math.random()) * 2.6, sz = rnd(.8, 1.5); const h = anem(GARDEN[0] + Math.cos(a) * r, GARDEN[1] + Math.sin(a) * r, sz); if (i < 4) homes.push([...h, .35 + .15 * sz]); }
    for (let i = 0; i < 6; i++) { const [x, y] = sandSpot(.6); anem(x, y, rnd(.7, 1.2)); }
    {
      const SR = [0, .14, .3, .46, .6, .72, .81, .88, .925, .955, .975, .99, 1], NR = SR.length, NSd = 8, pos = [], ix = [];
      for (let j = 0; j < NR; j++) { const s = SR[j]; for (let i = 0; i < NSd; i++) { const a = i / NSd * TAU; pos.push(Math.cos(a), Math.sin(a), s); } }
      for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NSd; i++) { const a = j * NSd + i, b = j * NSd + (i + 1) % NSd; ix.push(a, b, a + NSd, b, b + NSd, a + NSd); }
      this.Gtent = instGeo({ attrs: { position: { data: pos, size: 3 } }, ix }, { aP: TP, aQ: TQ, aR: TR }, TP.length / 4);
      const prof = [[.1, 0, 0], [.093, .07, 0], [.1, .14, 0], [.135, .185, 1], [.16, .2, 1], [.13, .207, 2], [.09, .205, 2], [.05, .198, 2], [.025, .188, 3], [0, .18, 3]];
      const DG = new GB(['aD']);
      DG.grid(25, prof.length, (i, j) => { const [r, z, reg] = prof[j], a = i / 24 * TAU; return { p: [r * Math.cos(a), r * Math.sin(a), z], nh: [0, 0, 1], at: { aD: reg } }; }, true);
      const dg = DG.geo();
      this.Gdisc = instGeo({ attrs: { position: { data: Array.from(dg.attributes.position.array), size: 3 }, normal: { data: Array.from(dg.attributes.normal.array), size: 3 }, aD: { data: DG.A.aD, size: 1 } }, ix: DG.ix }, { aP: DP, aR: DR }, DP.length / 4);
    }
    // kelp (stipe + blades) and sea-grass meadows
    const KG = new GB(['aK', 'aS', 'aL']);
    for (let i = 0; i < 26; i++) {
      const x = rnd(-17, 17), y = i < 10 ? rnd(-13, -6) : rnd(-13, 16), z0 = terr(x, y) - .05, H = Math.min(rnd(5, 10.5), SURF - 1.5 - z0), ph = rnd(0, TAU), w = rnd(.1, .17);
      KG.grid(6, 40, (a, j) => ({ p: [x, y, z0 + H * j / 39], n: [1, 0, 0], at: { aK: [x, y, z0, H], aS: [j / 39, ph, 0, .018], aL: [0, a / 5, 0, 0] } }));
      const nb = Math.round(H * 2.2);
      for (let b = 0; b < nb; b++) {
        const sa = .1 + .88 * (b + Math.random() * .5) / nb, yaw = b * 2.4 + ph, bl = rnd(.9, 1.5) * (1.1 - .35 * sa);
        KG.grid(3, 14, (a, j) => ({ p: [x, y, z0 + H * sa], n: [1, 0, 0], at: { aK: [x, y, z0, H], aS: [sa, ph, 1, w * rnd(.45, .6)], aL: [j / 13, a - 1, yaw, bl] } }));
      }
    }
    for (const [mx, my, n] of [[8, -8, 420], [-12, -1, 380], [3, -12, 360], [-3, 1.5, 200]]) {
      for (let i = 0; i < n; i++) {
        const r = Math.sqrt(Math.random()) * 3, a = rnd(0, TAU), x = mx + Math.cos(a) * r * 1.3, y = my + Math.sin(a) * r, z0 = terr(x, y) - .03;
        if (Math.hypot(x - GARDEN[0], y - GARDEN[1]) < 3) continue;
        const L = rnd(.25, .65) * (1 - .4 * r / 3), yaw = rnd(0, TAU), ph = rnd(0, TAU);
        KG.grid(2, 6, (s, j) => ({ p: [x, y, z0], n: [0, 0, 1], at: { aK: [x, y, z0, 0], aS: [0, ph, 2, .018], aL: [j / 5, s * 2 - 1, yaw, L] } }));
      }
    }
    this.Gkelp = KG.geo();
    // fish: school 0 = 300 chromis (lo detail), school 1 = 60 blue tangs, 8 angelfish loners, 12 clownfish in the garden
    const lo = { aP: [], aR: [], aH: [] }, hi = { aP: [], aR: [], aH: [] };
    for (let i = 0; i < 300; i++) { const d = Math.pow(Math.random(), .8) * 1.5, lx = gauss() * .95 * (1 + d * .3), ly = gauss() * .95 * .6; lo.aP.push(0, d, lx, ly); lo.aR.push(.15 * rnd(.8, 1.2), Math.random(), 0, 0); lo.aH.push(0, 0, 0, 0); }
    for (let i = 0; i < 60; i++) { const d = Math.pow(Math.random(), .8) * 1.1, lx = gauss() * .7 * (1 + d * .3), ly = gauss() * .7 * .6; hi.aP.push(1, d, lx, ly); hi.aR.push(.27 * rnd(.85, 1.15), Math.random(), 1, 0); hi.aH.push(0, 0, 0, 0); }
    for (let i = 0; i < 8; i++) { const s = spots[(i * 5 + 2) % Math.min(spots.length, 60)]; hi.aP.push(2, 0, 0, 0); hi.aR.push(.24 * rnd(.85, 1.15), Math.random(), 2, 0); hi.aH.push(s[0], s[1], terr(s[0], s[1]) + rnd(1, 1.8), rnd(1.1, 2)); }
    for (const h of homes) for (let k = 0; k < 3; k++) { hi.aP.push(2, 0, 0, 0); hi.aR.push(.085 * rnd(.85, 1.15), Math.random(), 3, 0); hi.aH.push(h[0], h[1], h[2] + rnd(-.05, .1), h[3] * rnd(.8, 1.2)); }
    const fb = fishBase(true), fl = fishBase(false);
    this.GfishHi = instGeo(fb, hi, hi.aP.length / 4); this.GfishLo = instGeo(fl, lo, lo.aP.length / 4);
    // the eagle ray and the sea turtle (body frame: x forward, y left, z up)
    this.Gray = this.buildRay(); this.Gtur = this.buildTurtle();
    // plankton + marine snow
    const PL = { P: [], R: [] };
    for (let i = 0; i < 4500; i++) { const snow = i % 6 === 0 ? 1 : 0; PL.P.push(rnd(-22, 22), rnd(-22, 22), rnd(0, SURF - .5), Math.random()); PL.R.push(snow ? rnd(.04, .08) : rnd(.025, .07), Math.random(), snow, 0); }
    this.Splank = PL;
    // sand + reef wall mesh
    const SG = new GB([]);
    SG.grid(150, 130, (i, j) => { const x = -19 + 38 * i / 149, y = -15 + 33 * j / 129; return { p: [x, y, terr(x, y)], at: {} }; });
    this.Gsand = SG.geo();
    // water surface
    const WS = new GB([]);
    WS.grid(60, 60, (i, j) => ({ p: [-30 + 60 * i / 59, -30 + 60 * j / 59, SURF], n: [0, 0, -1], at: {} }));
    this.Gsurf = WS.geo();
    // light shafts
    const SH = { P: [], Q: [] };
    for (let i = 0; i < 7; i++) { const x = rnd(-12, 12), y = rnd(-10, 10); SH.P.push(x, y, SURF + .5, rnd(0, 10)); SH.Q.push(x + rnd(-2, 2), y + rnd(-1, 1), terr(x, y), rnd(.7, 1.6)); }
    this.Sshaft = SH;
    const nv = (g) => g.attributes.position.count * (g.instanceCount && g.instanceCount !== Infinity ? g.instanceCount : 1);
    this.stats = { coral: nv(this.Gcoral), lace: nv(this.Glace), tent: nv(this.Gtent), disc: nv(this.Gdisc), kelp: nv(this.Gkelp), fishHi: nv(this.GfishHi), fishLo: nv(this.GfishLo),
      ray: nv(this.Gray), turtle: nv(this.Gtur), sand: nv(this.Gsand), surf: nv(this.Gsurf), polyps: PO.P.length / 4, plankton: PL.P.length / 4 };
    this.stats.total = Object.values(this.stats).reduce((a, b) => a + b, 0);
  }
  buildRay() {
    const G = new GB(['aG']), L = 1.7, SP = 1.6, NV = 33, NC = 14;
    const xle = (t) => .38 * L - .5 * L * Math.pow(t, .85) + .2 * L * Math.exp(-Math.pow(t / .09, 2)), xte = (t) => -.5 * L + .38 * L * Math.pow(t, 1.4);
    for (const top of [1, -1]) G.grid(NV, NC, (i, j) => {
      const v = i / (NV - 1) * 2 - 1, t = Math.abs(v), c = j / (NC - 1), xx = xle(t) + (xte(t) - xle(t)) * c;
      const th = .16 * L * Math.pow(1 - t, 1.3) * Math.pow(Math.sin(Math.PI * c), .6) * (1 + .6 * Math.exp(-Math.pow((c - .25) / .2, 2)) * (1 - t));
      return { p: [xx, v * SP, top > 0 ? th : -th * .45], nh: [0, 0, top], o: [0, 0, top], at: { aG: [0, top > 0 ? 0 : 1, t, v] } };
    });
    const tail = []; for (let k = 0; k < 12; k++) tail.push([-.5 * L - k * .14, 0, 0]);
    tube(G, tail, tail.map((p, k) => .03 * (1 - k / 11) + .002), 5, () => ({ aG: [0, 2, 0, 0] }));
    return G.geo();
  }
  buildTurtle() {
    const G = new GB(['aG']), a = .55, b = .42, h = .2;
    G.grid(33, 10, (i, j) => { const th = i / 32 * TAU, r = 1 - j / 9, sx = 1 - .12 * Math.max(0, -Math.cos(th));
      return { p: [a * r * Math.cos(th) * sx, b * r * Math.sin(th), h * Math.pow(Math.max(0, 1 - r * r), .55)], nh: [0, 0, 1], o: [0, 0, 1], at: { aG: [1, 3, r, 0] } }; }, true);
    G.grid(33, 6, (i, j) => { const th = i / 32 * TAU, r = 1 - j / 5;
      return { p: [a * r * Math.cos(th), b * r * Math.sin(th), -.06 * Math.pow(Math.max(0, 1 - r * r), .5)], nh: [0, 0, -1], o: [0, 0, -1], at: { aG: [1, 4, r, 0] } }; }, true);
    G.grid(15, 10, (i, j) => { const th = i / 14 * TAU, ph = -Math.PI / 2 + Math.PI * j / 9;
      const d = [Math.cos(ph) * Math.cos(th), Math.cos(ph) * Math.sin(th), Math.sin(ph)];
      return { p: [a + .08 + .15 * d[0], .085 * d[1], .03 + .07 * d[2]], nh: [0, 0, Math.sign(d[2]) || 1], o: d, at: { aG: [1, 5, 0, 0] } }; }, true);
    for (const [fr, x0, y0, Lf, wf] of [[1, .25, .28, .8, .32], [0, -.38, .2, .3, .2]]) for (const sd of [-1, 1]) {
      G.grid(9, 5, (i, j) => { const t = i / 8, c = j / 4 * 2 - 1, wd = wf * Math.pow(1 - t, .5) * (.4 + .6 * Math.sin(Math.PI * Math.min(1, t * 1.5 + .2)));
        return { p: [x0 - (fr ? .35 : .15) * t * Lf + c * wd * .5, sd * (y0 + t * Lf), .01 * (1 - t) * (1 - c * c)], nh: [0, 0, 1], o: [0, 0, 1], at: { aG: [1, fr ? 6 : 7, t, sd] } }; });
    }
    return G.geo();
  }

  setMaster(m) { super.setMaster(m); this.U.uMaster.value = m; }
  // place a gliding animal: position p, heading derivative v, bank
  pose(mesh, p, v, bank) {
    const X = this._x.set(v[0], v[1], v[2]).normalize(), Zw = this._z.set(0, 0, 1);
    const Y = this._y.crossVectors(Zw, X).normalize(); const Z = new THREE.Vector3().crossVectors(X, Y);
    const c = Math.cos(bank), s = Math.sin(bank), Y2 = Y.clone().multiplyScalar(c).addScaledVector(Z, s), Z2 = Z.clone().multiplyScalar(c).addScaledVector(Y, -s);
    mesh.matrix.makeBasis(X, Y2, Z2).setPosition(p[0], p[1], p[2]); mesh.matrixWorldNeedsUpdate = true;
  }
  update(F, D, now) {
    const U = this.U, B = D.B, dt = clamp(D.dt || 1 / 60, 0, .1), L = D.pal.list(now), mode = RV !== null ? +RV % 4 : this.variant % 4;
    const g = (tau) => 1 - Math.exp(-dt / tau), bd = F.state === 'breakdown', build = F.state === 'build' ? F.build : 0;
    this.e += (F.energy - this.e) * g(.4); this.hatS += (F.hat_env - this.hatS) * g(.04);
    this.bassS += ((F.bass || 0) - this.bassS) * g(.12);
    const lastDrop = D.CH ? D.CH.lastDropB : -999, ed = B - lastDrop, hype = ed >= 0 && ed < 32 ? Math.exp(-ed / 10) : 0;
    // drop: the flash wave, fish scatter
    if (lastDrop > this.dropSeen && ed >= 0 && ed < 1) { this.dropSeen = lastDrop; U.uDropT.value = now; this.scat = 1; this.sch.forEach((s) => (s.glow = 1)); }
    this.scat *= Math.exp(-dt / 1.3);
    // kick: ring of light from the bar's hot spot, anemones snap open
    if (F.kick_env > .55 && this.kk <= .55) {
      U.uKickT.value = now; U.uKickA.value = (.4 + .4 * clamp(F.kick_env)) * (bd ? .45 : 1) * (1 + .4 * hype);
      const h = this.hot[(F.bar_count || 0) % this.hot.length]; U.uKc.value.set(h[0], h[1]);
    }
    this.kk = F.kick_env;
    // snare: one school turns sharply (alternating) and flashes
    if (F.snare_env > .5 && this.sn <= .5) {
      const s = this.sch[this.which++ % 2]; s.turn += (Math.random() < .5 ? -1 : 1) * rnd(1.2, 2.1) * (bd ? .5 : 1); s.glow = Math.max(s.glow, bd ? .4 : .8);
    }
    this.sn = F.snare_env;
    // school leaders
    const spT = (bd ? 1.6 : 2.6 + 2.2 * this.e) + 5 * build + 4 * hype + 7 * this.scat;
    this.spd += (spT - this.spd) * g(.5);
    this.trAge += dt; const push = this.trAge >= TRDT;
    for (let i = 0; i < 2; i++) {
      const s = this.sch[i]; s.w += dt * .07 * (i ? -1 : 1.3);
      const tx = Math.cos(s.w * TAU + i * 2) * 11, ty = Math.sin(s.w * TAU * 1.37 + i) * 8, tz = (i ? 4.2 : 2.6) + 1.4 * Math.sin(s.w * 9 + i);
      let da = Math.atan2(ty - s.p[1], tx - s.p[0]) - s.yaw; da = Math.atan2(Math.sin(da), Math.cos(da));
      const tk = s.turn * Math.min(1, dt / .07); s.turn -= tk;
      s.yaw += da * Math.min(1, dt * .9) + tk;
      s.pitch += (clamp((tz - s.p[2]) * .25, -.4, .4) - s.pitch) * g(.4);
      const sp = this.spd * (i ? .8 : 1), cp = Math.cos(s.pitch);
      s.p[0] += Math.cos(s.yaw) * cp * sp * dt; s.p[1] += Math.sin(s.yaw) * cp * sp * dt; s.p[2] += Math.sin(s.pitch) * sp * dt;
      s.glow *= Math.exp(-dt / .25);
      if (push) s.tr.copyWithin(6, 3, NTR * 3 - 3);
      if (push) s.tr.set(s.p, 3);
      s.tr.set(s.p, 0);
    }
    if (push) this.trAge = 0;
    U.uTrAge.value = Math.max(this.trAge, 1e-3); U.uTurnG.value.set(this.sch[0].glow, this.sch[1].glow);
    this.swim += dt * TAU * (1.6 + .45 * this.spd); U.uSwimPh.value = this.swim;
    // spectrum -> 16 height bands (fast attack, short release)
    for (let b = 0; b < 16; b++) {
      const v = clamp((F.spectrum[b * 3] + F.spectrum[b * 3 + 1] + F.spectrum[b * 3 + 2]) / 3 * (1.2 + b / 12));
      this.spec[b] += (v - this.spec[b]) * (v > this.spec[b] ? g(.02) : g(.12));
      this.specM[b] += (v - this.specM[b]) * g(2.5);                       // contrast against the band's own average
      U.uSpec.value[b] = clamp(.25 * this.spec[b] + 2 * (this.spec[b] - .8 * this.specM[b]));
    }
    // glow, sway, flow
    const glT = (bd ? .35 : .5 + .25 * this.e) + .9 * build + .25 * hype;
    this.glow += (glT - this.glow) * g(bd ? 1.2 : .3);
    const brT = (bd ? .7 : .9) + .05 * hype; this.br += (brT - this.br) * g(.4);
    const flowSp = (bd ? .35 : .7 + .4 * this.e) + .6 * build;
    this.flow += dt * flowSp; this.drift += dt * (bd ? .15 : .35 + .3 * this.e + .8 * build);
    U.uT.value = now; U.uGlow.value = this.glow; U.uBright.value = this.br; U.uFlow.value = this.flow; U.uDrift.value = this.drift;
    U.uSway.value = clamp(this.bassS * 1.2) * (bd ? .6 : 1) + .4 * hype;
    U.uHat.value = clamp(this.hatS * 1.4) * (bd ? .5 : 1); U.uScat.value = this.scat;
    U.uOpen.value = bd ? .45 + .25 * Math.sin(TAU * B / 16) : .3 + .3 * this.e + .4 * build + .35 * hype;
    U.uSpecG.value = (bd ? .6 : 1) * (1 + .5 * build);
    U.uC0.value.setRGB(...D.pal.at(.05 + now * .006, now, L)); U.uC1.value.setRGB(...D.pal.at(.4 + now * .006, now, L)); U.uC2.value.setRGB(...D.pal.at(.75 + now * .006, now, L));
    const z = this.pz;
    if (z && z.on) {
      U.uPc.value.fromArray(z.c); U.uSuck.value = z.suck; U.uTwist.value = z.twist;
      U.uBreath.value = z.hist ? clamp(z.hist[z.idx] * z.gain * 4, -1, 1.5) : 0;
    } else { U.uSuck.value = 0; U.uTwist.value = 0; U.uBreath.value = 0; }
    // the ray and the turtle glide on big loops; strokes locked to the beat (ray: one per 4 beats, turtle: one per 8)
    const gl = (bd ? .6 : 1) * (1 + .8 * build + 1.5 * this.scat);
    this.rayA += dt * .045 * gl; this.turA -= dt * .03 * gl;
    const ra = this.rayA, rp = [13 * Math.cos(ra), 9 * Math.sin(ra), 7.2 + .8 * Math.sin(2 * ra)], rv = [-13 * Math.sin(ra), 9 * Math.cos(ra), 1.6 * Math.cos(2 * ra)];
    this.pose(this.ray, rp, rv, -.25);
    const ta = this.turA, tp = [-1 + 10 * Math.cos(ta), 2 + 7 * Math.sin(ta), 5.2 + .6 * Math.sin(3 * ta)], tv = [10 * Math.sin(ta), -7 * Math.cos(ta), -1.8 * Math.cos(3 * ta)];
    this.pose(this.tur, tp, tv, .2);
    this.ray.material.uniforms.uPh.value = TAU * B / 4; this.tur.material.uniforms.uPh.value = TAU * B / 8;
    // camera
    if (mode === 0) this.stage = { kind: 'orbit', target: [0, 1, 2], dist: 22, el: [.42, .22], lens: 18, roll: .35, R: 12 };
    else if (mode === 1) this.stage = { kind: 'orbit', target: [0, 0, 2.2], dist: 6.5, el: [.16, .2], lens: 14, roll: .5, R: 6 };
    else if (mode === 2) this.stage = { kind: 'orbit', target: [GARDEN[0], GARDEN[1], .9], dist: 4.2, el: [.35, .25], lens: 15, roll: .4, R: 3.5 };
    else this.stage = { kind: 'orbit', target: [0, 5, 3.5], dist: 26, el: [.1, .12], lens: 20, roll: .3, R: 14 };
  }
}

export const WORLDS_REEF = [Reef];
