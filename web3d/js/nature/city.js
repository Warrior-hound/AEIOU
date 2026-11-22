// AEIOU 3D - nature worlds: NEON CITY - HIGH-DEFINITION version. A cyber metropolis at night, seen from the plaza, the
// rooftops and the sky: a 12 x 12 block grid round a central plaza with an equalizer spire.
//
// Built once (instanced, one draw call per kind of thing, all animated on the GPU):
//   - TOWERS + every architectural detail in ONE instanced box draw: tiers with setbacks, cornices with LED undersides,
//     vertical fins, wrap-around balconies, tapered lit crowns, rooftop penthouses / plant rooms, antenna masts,
//     helipads, water-tank legs, billboard struts, sidewalks with curbs, street lamps, the rail viaduct's pillars.
//     Facades in the shader: glass curtain walls (mullions, spandrels) that REFLECT the neon sky and the lit tower across
//     the street (fresnel), and behind every window a real ROOM (interior mapping: back wall, side walls, floor, ceiling
//     lamp, furniture, screens, blinds - each room its own light), shopfronts with deep lit interiors and glyph signs,
//     LED corner strips, crown wash, EQ facades with round LED cells, giant LED billboards
//   - streets: wet asphalt with puddles, lane marks, zebra crossings, rain ripples, lamp pools; the wet road MIRRORS the
//     street lamps and the shopfronts / signs across the street; tunnel portals under the plaza
//   - CARS: small detailed vehicles (body, cabin glass, wheels, head / DRL / tail lights, some with underglow) + their
//     light: head / tail glows, headlight beams on the road, wet-road reflection streaks, motion trails
//   - an elevated TRAIN: two 4-car trains on a viaduct (box girder, rails, LED edges), bullet noses, lit windows with
//     passengers, doors, livery stripe, headlights / tail lights
//   - holographic signs: vertical glyph blades on the shop facades, rooftop holo billboards with animated content
//   - flying vehicles on sky lanes between the towers, quadcopter drone swarms, water tanks, steam vents, rain, haze,
//     searchlights, a far skyline ring + a painted megacity silhouette on the horizon, lit smog clouds, a striped sun
//
// Music: spectrum = the skyline is an EQ (bass in the centre, highs at the edges: tower heights follow their band) and the
//        EQ towers' facades are spectrum displays, crowns glow with their band / kick = a ring of light runs outward
//        through the streets, curbs, lamps and windows + a light climbs every tower's LED corners / snare = billboards
//        and holo signs flip + strobe / hats = antenna beacons, drone lights, car high-beams sparkle / bass = traffic
//        speed, trails, livery + road glow / build = towers rise, searchlights + drones converge over the spire /
//        DROP = the skyline flashes on, a shockwave rolls out over the city, drones burst, searchlights fan out /
//        breakdown = lights out except a few windows, rain, slow traffic / pressure = the city breathes up, vacuum pulls
//        the buildings down.
// Variants (camera): 0 DOWNTOWN (orbit above) / 1 PLAZA (low, among the towers) / 2 ROOFTOPS / 3 SKYLINE (wide, low).
import * as THREE from 'three';
import { TAU, clamp, smooth } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';

const Q = new URLSearchParams(location.search);
const NV = Q.get('cv');                                // test hook: ?cv=2 forces a variant
const HALF = 36, PITCH = 6, NBK = 12;                  // city half size, street pitch, blocks per side
const PLAZA = 10;                                      // blocks closer than this to the centre are the plaza
const RA = 12, RC = 3, RZ = 6.2;                       // rail loop: half size, corner radius, deck height
const RLS = 2 * (RA - RC), RSEG = RLS + Math.PI * RC / 2, RLEN = 4 * RSEG;
const NTC = 4, CARL = 3.1, CARG = .22;                 // train: cars, car length, gap
const TRAIN = NTC * (CARL + CARG);
const NSL = 12;                                        // searchlights
const NRAIN = 4000, NSTAR = 1200;
const f1 = (x) => x.toFixed(4);
const TRF = f1(TRAIN), TRH = f1(TRAIN / 2);

const COMMON = /* glsl */`
  uniform float uT, uMaster, uEq, uRise, uBreath, uSuck, uKickR, uKickA, uKickT, uShockR, uShockA, uDrop, uLit, uEdge, uHat, uHatN;
  uniform float uFlip, uFlipT, uSnare, uTrav, uBass, uSat, uRain, uBd, uPx, uTrail, uTrainA, uTrainB, uTraf, uLamp, uSun;
  uniform float uFly, uDroneT, uDroneC;
  uniform float uSpec[${SPEC_N}];
  uniform vec3 uPc, uC0, uC1, uC2;
  #define PI 3.14159265
  const vec3 LAMPC = vec3(1., .74, .48);
  float fres(float c) { float x = clamp(1. - c, 0., 1.), x2 = x * x; return .04 + .96 * x2 * x2 * x; }
  float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(vec3(i, 7.)), hash(vec3(i + vec2(1., 0.), 7.)), f.x), mix(hash(vec3(i + vec2(0., 1.), 7.)), hash(vec3(i + 1., 7.)), f.x), f.y); }
  float ring(float r, float R, float w) { float x = (r - R) / w; return exp(-x * x); }
  float pulse(float r) { return ring(r, uKickR, 3.2) * uKickA; }
  float shock(float r) { return (ring(r, uShockR, 6.) + .35 * step(r, uShockR) * exp((r - uShockR) / 10.)) * uShockA; }
  vec3 neon(float k) { k = fract(k); return k < .3333 ? mix(uC0, uC1, k * 3.) : k < .6667 ? mix(uC1, uC2, k * 3. - 1.) : mix(uC2, uC0, k * 3. - 2.); }
  float citS(vec2 xy, float band) {           // the skyline EQ: every tower's height scale (its band, the build, the pressure)
    float s = uSpec[int(band + .5)], r = length(xy);
    float f = 1. + uEq * (s - .4) + uRise * (.12 + .45 * exp(-r / 22.));
    float pf = exp(-length(xy - uPc.xy) / 30.);
    f *= 1. + .12 * uBreath * pf - .6 * uSuck * pf;
    return max(f, .1);
  }
  vec4 loopPos(float d) {                      // the rail loop: xy position + tangent
    d = mod(d, ${f1(RLEN)}); float k = floor(d / ${f1(RSEG)}), e = d - k * ${f1(RSEG)};
    vec2 p, t;
    if (e < ${f1(RLS)}) { p = vec2(${RA.toFixed(1)}, -${(RA - RC).toFixed(1)} + e); t = vec2(0., 1.); }
    else { float a = (e - ${f1(RLS)}) / ${RC.toFixed(1)}; p = vec2(${(RA - RC).toFixed(1)}) + ${RC.toFixed(1)} * vec2(cos(a), sin(a)); t = vec2(-sin(a), cos(a)); }
    float c = cos(k * PI * .5), s = sin(k * PI * .5); mat2 R = mat2(c, s, -s, c);
    return vec4(R * p, R * t);
  }
  bool inPlaza(vec2 p) { vec2 a = abs(p); return max(a.x, a.y) < 11.1 && !(a.x > 6.9 && a.y > 6.9); }
  float lampAt(vec2 p, float sig) {           // the street lamps (one per block side, head over the road edge): sum of spots
    float L = 0.;
    for (int ax = 0; ax < 2; ax++) {
      vec2 q = ax == 0 ? p : p.yx;
      float k = floor(q.y / 6. + .5), sy = q.y - k * 6., sx = q.x - (floor(q.x / 6.) * 6. + 3.);
      vec2 d = vec2(sx, sy - (sy < 0. ? -.75 : .75)), lp = q - d;
      float ok = step(abs(lp.y), 36.5) * step(abs(lp.x), 36.);
      if (inPlaza(ax == 0 ? lp : lp.yx)) ok = 0.;
      L += exp(-dot(d, d) / sig) * ok;
    }
    return L;
  }
  vec3 skyRefl(float up) {                     // the night sky / smog glow seen in a reflection, by elevation
    vec3 hz = mix(uC1, vec3(1., .2, .5), .35);
    return hz * (.04 * exp(-max(up, 0.) * 4.) + .005) * (1. + .6 * uBass + 1.5 * uShockA + uDrop) * (1. - .5 * uBd) + uC2 * .004;
  }
  vec3 bodyLight(vec3 N, vec3 V, vec3 P, vec3 alb, float gloss) {   // vehicles / props: street + sky light, glossy reflections
    float up = N.z, cs = clamp(-dot(V, N), 0., 1.);
    float lmp = lampAt(P.xy, 1.4) * uLamp;
    vec3 street = mix(uC1, LAMPC, .55);
    vec3 c = alb * (street * (.25 + 1.2 * lmp) * (.4 + .6 * max(-up, 0.) + .5 * (1. - abs(up))) * exp(-max(P.z, 0.) * .1)
                    + uC2 * .35 * max(up, 0.) + vec3(.08, .07, .11));
    vec3 R = reflect(V, N);
    float F = fres(cs);
    vec3 env = R.z > 0. ? skyRefl(R.z) * 1.3 : street * .02 + LAMPC * .35 * uLamp * lampAt(P.xy + R.xy * (P.z / max(-R.z, .08)), .5);
    c += LAMPC * lmp * pow(max(up, 0.), 4.) * .05 * gloss;
    return c + env * F * gloss;
  }
`;
const VCOMMON = /* glsl */`
  #define mscale() length(modelMatrix[0].xyz)
  vec3 camLocal() { return (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; }
  float hazeF(float d) { return exp(-d / 150.); }
  vec4 flyerPos(vec4 a, vec4 b) {             // a: axis, street, altitude, phase   b: dir, speed, rnd   -> xyz, along
    float s = mod(a.w + b.x * uFly * b.y + 85., 170.) - 85.;
    vec2 xy = a.x < .5 ? vec2(s, a.y + b.x * .5) : vec2(a.y + b.x * .5, s);
    return vec4(xy, a.z + .25 * sin(uT * .7 + a.w), s);
  }
  vec3 dronePos(vec4 a) {                     // a: radius, height, phase, speed
    float ang = a.z * 6.2832 + uDroneT * a.w, hi = step(11., a.x);
    float R = mix(a.x, 3.2 + 1.6 * fract(a.z * 7.), uDroneC * (1. - hi)) * (1. + 1.2 * uShockA);
    float z = mix(a.y, 37.5 + 2.5 * fract(a.z * 13.), uDroneC * (1. - hi)) + .3 * sin(uT * 1.3 + a.z * 40.);
    return vec3(cos(ang) * R, sin(ang) * R, z);
  }
`;

// ---------------------------------------------------------------------------------------------- boxes: towers + all details (opaque)
const BOX_V = /* glsl */`${COMMON}${VCOMMON}
  attribute float aFace; attribute vec4 aP, aH, aE;   // aP: cx, cy, w, d   aH: z0, h, seed, kind   aE: band, anchor, mode, taper
  varying vec3 vP, vRay, vQ; flat varying vec4 vI; varying vec4 vF; flat varying vec2 vG; varying float vDist;
  void main() {
    float mode = aE.z, S = mode > 1.5 ? 1. : citS(aP.xy, aE.x);
    float zb = mode > 1.5 ? aH.x : mode > .5 ? aE.y * S + aH.x : aH.x * S;
    float top = mode > .5 ? zb + aH.y : (aH.x + aH.y) * S;
    float tp = mix(1., aE.w, position.z);
    vec3 p = vec3(aP.x + position.x * aP.z * tp, aP.y + position.y * aP.w * tp, mix(zb, top, position.z));
    vec3 V = p - camLocal();
    int f = int(aFace + .5);
    vec3 n = f == 0 ? vec3(1., 0., 0.) : f == 1 ? vec3(-1., 0., 0.) : f == 2 ? vec3(0., 1., 0.) : f == 3 ? vec3(0., -1., 0.) : f == 4 ? vec3(0., 0., 1.) : vec3(0., 0., -1.);
    vec3 t = f == 0 ? vec3(0., 1., 0.) : f == 1 ? vec3(0., -1., 0.) : f == 2 ? vec3(-1., 0., 0.) : vec3(1., 0., 0.);
    if (f < 4) {
      float W = (f < 2 ? aP.w : aP.z) * tp, u = f == 0 ? position.y + .5 : f == 1 ? .5 - position.y : f == 2 ? .5 - position.x : position.x + .5;
      vF = vec4(u * W, aH.x + aH.y * position.z, W, (f < 2 ? aP.z : aP.w) * tp); vRay = vec3(dot(V, t), V.z, -dot(V, n));
    } else { vF = vec4((position.x + .5) * aP.z * tp, (position.y + .5) * aP.w * tp, aP.z * tp, aP.w * tp); vRay = vec3(V.x, V.y, -dot(V, n)); }
    vP = p; vQ = position; vI = vec4(aH.z, aH.w, aFace, aE.x); vG = aH.xy;
    vec4 w = modelMatrix * vec4(p, 1.);
    vDist = length(cameraPosition - w.xyz);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const BOX_F = /* glsl */`${COMMON}
  varying vec3 vP, vRay, vQ; flat varying vec4 vI; varying vec4 vF; flat varying vec2 vG; varying float vDist;
  float glyph(vec2 q, float id) {             // a made-up character on a 3 x 5 grid
    if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) return 0.;
    vec2 c = floor(q * vec2(3., 5.)), f = fract(q * vec2(3., 5.));
    float on = step(.45, hash(vec3(c, id * 17.)));
    on = max(on, step(abs(c.x - 1.), .1) * step(.4, hash(vec3(id, 3., 5.))));
    return on * step(.06, f.x) * step(f.x, .94) * step(.05, f.y) * step(f.y, .95);
  }
  vec3 oppRefl(vec3 R, float u, float z, float seed, float lod) {  // glass: the lit tower across the street, else the sky
    vec3 c = skyRefl(R.y);
    if (R.z > .03) {
      vec2 hp = vec2(u + R.x / R.z * 4.6, z + R.y / R.z * 4.6);
      float colH = 4. + 24. * hash(vec3(floor(hp.x / 3.3), seed * 7., 1.));
      if (hp.y > 0. && hp.y < colH) {
        vec2 g = hp / vec2(.62, .78), id = floor(g), f = fract(g);
        float w = step(.18, f.x) * step(f.x, .82) * step(.2, f.y) * step(f.y, .8);
        float on = step(hash(vec3(id, 9.)), uLit);
        vec3 wc = mix(vec3(1., .78, .55), neon(hash(vec3(id, 4.))), .45);
        c = vec3(.002, .002, .004) + wc * mix(w * on, uLit * .3, lod) * .07 + skyRefl(1.) * .3;
      }
    }
    return c;
  }
  vec3 room(vec2 ab, vec3 d, float CW, float FH, float RD, vec3 lc, float h, float h2) {   // interior mapping
    d.z = max(d.z, 1e-3);
    float tb = RD / d.z;
    float ts = d.x > 0. ? (CW - ab.x) / d.x : ab.x / max(-d.x, 1e-4);
    float tf = d.y > 0. ? (FH - ab.y) / d.y : ab.y / max(-d.y, 1e-4);
    float t = min(tb, min(ts, tf));
    vec3 hp = vec3(ab, 0.) + d * t;
    float dep = clamp(hp.z / RD, 0., 1.), fx = hp.x / CW, fy = hp.y / FH;
    vec3 c;
    if (t == tb) {                                                        // back wall: furniture + a picture / screen
      vec2 lq = vec2(fx - .5, 1. - fy);
      c = lc * (.16 + .75 * exp(-dot(lq, lq) * 2.8));
      float furn = step(fy, .3 + .14 * h) * step(abs(fx - .25 - .5 * h), .18 + .12 * h2);
      c *= 1. - .82 * furn;
      float art = step(abs(fx - .72 + .44 * h), .13) * step(abs(fy - .6), .13);
      c += art * mix(lc, neon(h2 * 3.) * dot(lc, vec3(.6)), .6) * (.35 + .5 * step(.7, h2) * (.6 + .4 * sin(uT * 7. + h * 30.)));
    } else if (t == tf) {
      if (d.y > 0.) { vec2 q = (hp.xz - vec2(CW * .5, RD * .55)) / vec2(CW * .22, RD * .22); c = lc * (.42 + 1.5 * exp(-dot(q, q))); }
      else c = lc * (.16 + .08 * step(.5, fract(hp.x * 4. + hp.z * 1.5))) * (1. - .4 * dep);
    } else c = lc * (.12 + .45 * fy * fy) * (1. - .45 * dep);
    return c;
  }
  float adPat(vec2 q, float pat, float asp, float seed) {  // animated sign content, q in -1..1
    float t = uT;
    if (pat < .5) return step(.5, fract((q.x * asp + q.y) * 1.4 - t * 1.2));
    if (pat < 1.5) return step(.55, fract(length(q * vec2(asp, 1.)) * 2. - t * 1.5 - uKickA * .5));
    if (pat < 2.5) { float x = (q.x + 1.) * .5 * 12., col = floor(x); return step((q.y + 1.) * .5, uSpec[int(4. + col * 3.)] * 1.1) * step(.15, fract(x)) * step(fract(x), .85); }
    if (pat < 3.5) { vec2 g = vec2((q.x + 1.) * .5 * asp * 3. + t * 2.2, (q.y + 1.) * .5 * 2.); float row = floor(g.y);
      return glyph(vec2(fract(g.x) * 1.3 - .15, fract(g.y) * 1.3 - .15), floor(g.x) + row * 31. + seed * 50.); }
    float a = atan(q.y, q.x * asp) + t * .8, rr = length(q * vec2(asp, 1.));
    return step(abs(rr - .55 - .1 * cos(a * 3.)), .06) + step(abs(fract(a / PI * 1.5) - .5), .04) * step(rr, .55);
  }
  vec3 facade(float seed, float kind, float topT, float face, vec3 V, float kp, float sh, float r) {
    float W = vF.z, u = clamp(vF.x, 0., W), zu = vF.y, z0 = vG.x, h = vG.y, zl = zu - z0, z = vP.z;
    float FH = .7 + .15 * fract(seed * 7.31), res = step(2.5, kind) * step(kind, 3.5);
    vec3 ec = neon(seed * .7 + r * .006 + uT * .01);
    float lod = smoothstep(.25, .8, (fwidth(u) + fwidth(zu)) / FH * 1.6);
    vec3 c = vec3(.007, .006, .011) + ec * .002;                          // dark cladding
    c += mix(uC1, LAMPC, .45) * (.018 * uLamp + .2 * kp + .3 * sh) * exp(-z * .45);   // street glow climbing the walls
    c += skyRefl(V.y) * fres(V.z) * .35;                           // satin sheen
    // LED strips on the corners and the tier edges; a light climbs them on the kick
    float dE = min(min(u, W - u), h - zl); if (z0 > .1) dE = min(dE, zl); dE = max(dE, 0.);
    float aa = fwidth(u) + fwidth(zu) + .001;
    float ed = 1. - smoothstep(.018, .018 + aa, dE);
    float climb = uKickA * exp(-pow((zu - uKickT * 34.) / 1.6, 2.)) * (1. - .7 * uBd);
    float eB = (uEdge * (1. + kp + 1.6 * sh + .8 * uDrop) + 2.2 * climb) * mix(1., .45, smoothstep(25., 120., vDist));
    c += ec * (ed * .55 + .01 * exp(-dE * 8.)) * eB;
    c += topT * smoothstep(6., 14., z) * ec * exp(-(h - zl) / 1.2) * (.04 + .3 * uSpec[int(vI.w + .5)] + .5 * uHat * step(.6, fract(seed * 13.)) + .8 * uDrop + .5 * sh) * (1. - .7 * uBd);   // crown wash
    if (kind > 4.5 && kind < 5.6) {                                       // tapered crown: a lit lattice
      float g = max(step(.88, fract(u / .45)), step(.86, fract(zl / .5)));
      return c + ec * mix(g, .15, lod) * (.18 + .5 * uSpec[int(vI.w + .5)] + .4 * kp + .8 * sh + .4 * uDrop) * (1. - .6 * uBd);
    }
    float flash = clamp(kp * .45 + sh * .7 + uDrop * .45, 0., .9);
    if (z0 < .1 && zl < 1.08) {                                           // ground floor: shops
      float nc = max(1., floor(W / 1.05)), cw = W / nc, a = u / cw, col = floor(a), fa = fract(a);
      float hs = hash(vec3(col, seed * 91., face));
      vec3 lc = mix(vec3(1., .85, .65), neon(hs + .3), .5) * (.14 + .14 * uLamp + .5 * kp + .6 * sh) * step(.12, hs);
      float gl = step(.06, fa) * step(fa, .94) * step(.06, zl) * step(zl, .7);
      if (gl > .5) {
        vec3 rc = lod < .95 ? room(vec2(fa * cw, zl), V, cw, .76, 1.4, lc, hs, fract(hs * 7.)) : lc * .4;
        float F = fres(V.z);
        c = rc * (1. - F) + oppRefl(V, u, z, seed, lod) * F;
      }
      if (zl > .76 && zl < 1.) {                                          // the sign band above the shop
        float sx = (fa - .08) / .84 * 4., sy = (zl - .79) / .17;
        float on = step(0., sx) * step(sx, 4.) * glyph(vec2(fract(sx) * 1.25 - .12, sy), floor(sx) + hs * 50.);
        float fl = step(.03, hash(vec3(floor(uT * 12.), hs, 2.)));
        c += neon(hs * 2.) * (mix(on, .3, lod) * 1.1 * fl + .04) * (.35 + .5 * uLamp + kp + sh) * (1. - .5 * uBd);
      }
      return c;
    }
    if (kind > .5 && kind < 1.6) {                                        // EQ facade: round LED cells show the spectrum
      float nc = max(4., floor((W - .5) / .19)), cx = (u - .25) / (W - .5) * nc, col = floor(cx), fu = fract(cx);
      float bi = clamp(floor(3. + col / (nc - 1.) * 40.), 0., ${SPEC_N - 1}.);
      float sv = uSpec[int(bi)], lvl = sv * sv * (1. + .5 * uDrop) + .12 * kp;
      float nr = max(floor((h - 1.) / .19), 1.), cz = (zl - .5) / .19, rowi = floor(cz), fz = fract(cz), rel = rowi / nr;
      vec2 lq = abs(vec2(fu, fz) - .5); float la = fwidth(cx) + .01;
      float led = mix((1. - smoothstep(.34 - la, .34 + la, max(lq.x, lq.y * 1.4))), .45, lod);
      float valid = step(0., cz) * step(rowi, nr - 1.) * step(.25, u) * step(u, W - .25);
      float on = step(rel, lvl) * valid, cap = valid * step(lvl, rel) * step(rel, lvl + 1. / nr);
      vec3 bc = rel < .55 ? mix(uC0, uC2, rel / .55) : mix(uC2, uC1, (rel - .55) / .45);
      c += (bc * led * (on * (.55 + .35 * kp + .8 * sh) * (.75 + .25 * fz) + valid * .012) + mix(bc, vec3(1.), .5) * cap * led * .85) * (1. - .55 * uBd);
      c += oppRefl(V, u, z, seed, lod) * fres(V.z) * .5;                 // glass skin over the LEDs
      c += bc * .015 * mix(step(.95, fract(cx / 4.)) + step(.94, fract(cz / 8.)), .1, lod) * valid;  // module frames
      return c;
    }
    if (kind > 1.5 && kind < 2.6) {                                       // giant LED billboard near the top: flips on the snare
      float ph = min(W * .55, 3.6), zc = h - ph * .5 - .5;
      float k = abs(1. - 2. * clamp(uFlipT, 0., 1.));
      vec2 q = vec2((u - W * .5) / (W * .42 * max(k, .02)), (zl - zc) / (ph * .5));
      if (abs(q.x) < 1. && abs(q.y) < 1.) {
        float pat = mod(floor(uFlip - step(uFlipT, .5) + seed * 13. + face), 5.);
        float v = adPat(q, pat, W * .84 / ph, seed);
        float fr = step(.9, max(abs(q.x), abs(q.y)));
        vec3 bc = neon(seed * 3. + pat * .27);
        vec3 sub = mix(vec3(1.), vec3(step(fract(u * 30.), .33), step(.33, fract(u * 30.)) * step(fract(u * 30.), .66), step(.66, fract(u * 30.))) * 2.6, (1. - lod) * .5);
        float scan = .8 + .2 * step(.5, fract(zl * 30.));
        return vec3(.004) + bc * sub * scan * (v * .45 + fr * .6 + .05) * (.55 + 1.1 * uSnare + .8 * sh) * (1. - .6 * uBd) * k;
      }
    }
    // window grid: glass + a room behind every pane
    float m = .25, cwT = res > .5 ? .85 : .55 + .25 * fract(seed * 3.7);
    float nc = max(1., floor((W - 2. * m) / cwT)), cw = (W - 2. * m) / nc;
    float a = (u - m) / cw, col = floor(a), fa = fract(a), row = floor(zl / FH), fz = fract(zl / FH);
    float inside = step(0., a) * step(a, nc) * step(z0 < .1 ? 1.1 : .2, zl) * step(zl, h - .35);
    float mx = res > .5 ? .2 : .05, s0 = res > .5 ? .28 : .1, s1 = res > .5 ? .84 : .93;
    float a2 = max(fwidth(a), fwidth(zl / FH)) * .7 + 1e-3;
    float gl = smoothstep(mx - a2, mx + a2, fa) * (1. - smoothstep(1. - mx - a2, 1. - mx + a2, fa)) * smoothstep(s0 - a2, s0 + a2, fz) * (1. - smoothstep(s1 - a2, s1 + a2, fz)) * inside;
    float hr = hash(vec3(col, row, seed * 57. + face * 13.)), h2 = hash(vec3(row, col, seed * 31. + 5.));
    float lb = (uLit + .25 * step(.9, seed) * (1. - .8 * uBd) - .1 * step(seed, .2)) * .75, lit = step(hr, lb);
    vec3 lc = h2 < .5 ? vec3(1., .74, .46) : h2 < .78 ? vec3(.75, .86, 1.) : h2 < .9 ? mix(uC0, vec3(1.), .1) : mix(uC1, vec3(1.), .1);
    lc *= (.16 + .34 * fract(h2 * 23.)) * (res > .5 ? 1.15 : 1.);
    float fl = flash * step(hr, .7);
    float cov = (1. - 2. * mx) * (s1 - s0) * inside;
    vec3 far = mix(c, lc * (.6 * mix(lit, lb, .6) + fl) + skyRefl(.3) * .25, cov);
    if (lod > .97) return far;
    vec3 inner = c;
    if (gl > .001) {
      vec3 rc = room(vec2(fa * cw, fz * FH), V, cw, FH, .95, lit > .5 ? lc : mix(uC1, uC2, h2) * .03 + vec3(.004), hr, h2);
      if (fract(h2 * 9.) < .22) rc = mix(rc, lc * lit * (.22 + .2 * step(.45, fract(fz * 14.))), .85);   // blinds
      if (res > .5 && fract(h2 * 5.) < .3) rc = mix(rc, lc * lit * .5 * (.6 + .4 * sin(fa * 40.)), step(.62, abs(fa - .5) * 2.) * .85);   // curtains
      float F = fres(V.z);
      inner = rc * (1. - F) + oppRefl(V, u, z, seed, lod) * (F * (res > .5 ? .7 : 1.) + .035) + lc * fl;
    }
    float fw = res > .5 ? .035 : .02;
    float frm = smoothstep(mx - fw - a2, mx - fw + a2, fa) * (1. - smoothstep(1. - mx + fw - a2, 1. - mx + fw + a2, fa)) * smoothstep(s0 - fw * 1.5 - a2, s0 - fw * 1.5 + a2, fz) * (1. - smoothstep(s1 + fw - a2, s1 + fw + a2, fz)) * inside;
    float sill = res * step(s0 - .085, fz) * step(fz, s0 - .03) * step(mx - .07, fa) * step(fa, 1. - mx + .07) * inside;
    vec3 fc = c * 1.6 + vec3(.01, .01, .013) + ec * .012 + skyRefl(.5) * .5;
    vec3 nearC = mix(c, fc, max(max(frm - gl, 0.), sill));
    nearC += ec * .01 * (1. - gl) * inside * (1. - res);                // mullions catch a little neon
    nearC = mix(nearC, inner, gl);
    return mix(nearC, far, lod);
  }
  vec3 roofTop(float seed, vec3 V, float kp, float sh, float r) {
    vec2 q = vF.xy, wd = vF.zw;
    float e = max(min(min(q.x, wd.x - q.x), min(q.y, wd.y - q.y)), 0.), aa = fwidth(e) * 1.2 + .001;
    vec3 ec = neon(seed * .7 + r * .006 + uT * .01);
    vec2 g = fract(q / .9);
    vec3 c = vec3(.006, .006, .009) * (1. - .35 * (1. - smoothstep(0., .03 + aa, min(g.x, g.y))));
    c = mix(c, vec3(.013, .012, .019), 1. - smoothstep(.12, .12 + aa, e));          // parapet
    c += ec * (1. - smoothstep(.03, .03 + aa, e)) * .8 * uEdge * (1. + kp + 1.6 * sh + .8 * uDrop);
    c += skyRefl(V.z) * (fres(V.z)) * .7;                       // wet roof
    return c + ec * (.03 * kp + .05 * sh);
  }
  vec3 detail(float kind, float face, float seed, vec3 V, float kp, float sh, float r) {
    vec3 ec = neon(seed * .7 + r * .006 + uT * .01);
    vec3 N = face < .5 ? vec3(1., 0., 0.) : face < 1.5 ? vec3(-1., 0., 0.) : face < 2.5 ? vec3(0., 1., 0.) : face < 3.5 ? vec3(0., -1., 0.) : face < 4.5 ? vec3(0., 0., 1.) : vec3(0., 0., -1.);
    float up = N.z, F = fres(clamp(V.z, 0., 1.));
    float lmp = lampAt(vP.xy, 1.6) * uLamp;
    vec3 street = mix(uC1, LAMPC, .5);
    vec3 c = vec3(.011, .011, .015) * (.5 + .5 * max(up, 0.)) + street * (.012 + .05 * lmp + .08 * kp + .12 * sh) * exp(-vP.z * .3) * (.5 + .5 * max(-up, 0.)) + skyRefl(up) * F * .5;
    float eB = uEdge * (1. + kp + 1.6 * sh + .8 * uDrop);
    int k = int(kind + .5);
    float aa = fwidth(vQ.z) + .001;
    if (k == 10) {                                                        // cornice: LED underside + a lit lower lip
      if (face > 4.5) return c + ec * .22 * eB;
      if (face < 3.5) return c + ec * (1. - smoothstep(.35, .35 + aa * 2., vQ.z)) * .55 * eB;
      return c;
    }
    if (k == 11) {                                                        // fin: an LED line on its edge, the kick climbs it
      float climb = uKickA * exp(-pow((vF.y - uKickT * 34.) / 1.6, 2.));
      if (face < 3.5 && vF.z < .07) return c + ec * (.35 * eB + 2. * climb) * (1. - .6 * uBd);
      return c * 1.3;
    }
    if (k == 12) {                                                        // balcony slab: glass rail glint, downlights
      if (face > 4.5) { vec2 g = fract(vP.xy / .8) - .5; return c + LAMPC * exp(-dot(g, g) * 60.) * .5 * (uLit * 1.5 + .2) + ec * .02; }
      if (face < 3.5) return c + mix(ec, vec3(.8, .9, 1.), .5) * .06 + oppRefl(V, vF.x, vP.z, seed, 1.) * F * .6;
      return c;
    }
    if (k == 13) {                                                        // plant room: louvres + status LEDs
      if (face < 3.5) {
        float lv = step(.5, fract(vF.y * 14.)) * step(.15, vQ.z) * step(vQ.z, .85);
        float sl = exp(-pow((vF.x - .15) / .04, 2.) - pow((vQ.z - .9) / .04, 2.)) * step(.5, sin(uT * 3. + seed * 30.));
        return c * (1. + .8 * lv) + vec3(.2, 1., .4) * sl * .8 + ec * .04 * (1. - vQ.z) * (1. + 3. * kp);
      }
      vec2 g = fract(vF.xy / .45) - .5; float fan = step(length(g), .38) * (.5 + .5 * sin(atan(g.y, g.x) * 6. + uT * 12.));
      return c + vec3(.01) * fan;
    }
    if (k == 14) {                                                        // antenna mast: red / white bands
      float b = step(.5, fract(vF.y / .5));
      return c + mix(vec3(.05, .005, .005), vec3(.04), b) * (.6 + .4 * uLamp);
    }
    if (k == 15) {                                                        // helipad: circle, H, chasing perimeter lights
      if (face > 3.5 && face < 4.5) {
        vec2 q = (vF.xy / vF.zw - .5) * 2.; float rr = length(q), aa2 = fwidth(rr) * 1.5 + .002;
        float ci = 1. - smoothstep(.04, .04 + aa2, abs(rr - .78));
        float H = (step(abs(q.x), .32) * step(abs(abs(q.x) - .26), .06) + step(abs(q.y), .05) * step(abs(q.x), .26)) * step(abs(q.y), .4);
        vec2 ab = abs(q); float edge = step(.92, max(ab.x, ab.y));
        float ch = step(.6, fract((atan(q.y, q.x) / 6.2832) * 16. - uT * 2.)) * edge;
        return vec3(.012, .012, .016) + mix(vec3(1., .85, .4), ec, .3) * (ci * .5 + H * .55) * (1. - .5 * uBd) + vec3(.3, 1., .5) * ch * (.4 + 1.5 * uHat) + ec * edge * .05;
      }
      return c;
    }
    if (k == 16) {                                                        // sidewalk: paving, curb LED, lamp pools, wet sheen
      if (face > 3.5 && face < 4.5) {
        vec2 q = vF.xy, wd = vF.zw; float e = min(min(q.x, wd.x - q.x), min(q.y, wd.y - q.y));
        vec2 tl = fract(vP.xy / .5); float a3 = fwidth(vP.x) * 2. + .002;
        float joint = 1. - smoothstep(0., .03 + a3, min(min(tl.x, 1. - tl.x), min(tl.y, 1. - tl.y)));
        vec3 s = vec3(.011, .011, .015) * (1. - .45 * joint) * (.8 + .4 * hash(vec3(floor(vP.xy / .5), 2.)));
        s += LAMPC * lmp * .05;
        s = mix(s, vec3(.02, .02, .026) * (1. + 2. * lmp), 1. - smoothstep(.1, .1 + a3, e));                   // curb stones
        s += neon(.1 + r * .01) * (1. - smoothstep(.025, .025 + a3, e)) * (.08 + .08 * uBass + 1.7 * kp + 3. * sh) * (1. - .5 * uBd);
        vec3 R = V;
        s += (skyRefl(R.z) + LAMPC * .45 * uLamp * lampAt(vP.xy + R.xy * (1.1 / max(R.z, .05)), .15 + .1 / max(R.z, .05))) * (fres(R.z)) * (.35 + .5 * uRain);
        return s;
      }
      return c + neon(.1 + r * .01) * (.06 + 1.2 * kp + 2. * sh) * vQ.z * .5;
    }
    if (k == 17) return c + LAMPC * .012 * vQ.z * uLamp;      // lamp post
    if (k == 18) {                                                        // lamp head: a glowing lens underneath
      if (face > 4.5) return LAMPC * (.75 + .4 * kp + .6 * sh) * uLamp;
      return c + LAMPC * .01 * uLamp;
    }
    if (k == 19) {                                                        // viaduct pillar: concrete, LED bands
      float band = step(.92, fract(vF.y / 1.6));
      return c * 1.6 + ec * band * (.12 + 1.5 * kp + 2. * sh) * (1. - .5 * uBd) + street * .03 * lmp;
    }
    return c * 1.4;                                                       // struts, legs
  }
  void main() {
    float seed = vI.x, kind = floor(vI.y + .01), topT = step(.25, fract(vI.y + .001)), face = vI.z;
    float r = length(vP.xy), kp = pulse(r), sh = shock(r);
    vec3 V = normalize(vRay);
    vec3 c = kind > 9.5 ? detail(kind, face, seed, V, kp, sh, r) : face > 3.5 ? roofTop(seed, V, kp, sh, r) : facade(seed, kind, topT, face, V, kp, sh, r);
    float hz = 1. - exp(-vDist / 140.);
    vec3 hc = mix(uC2, uC1, .55) * (.03 + .015 * uBass + .05 * uShockA) * exp(-max(vP.z, 0.) / 30.) * (1. - .5 * uBd);
    c = c * (1. - .82 * hz) + hc * hz;
    gl_FragColor = vec4(c * uMaster, 1.);
  }`;

// ---------------------------------------------------------------------------------------------- ground (opaque)
const GROUND_V = /* glsl */`${COMMON}${VCOMMON}
  varying vec2 vXY; varying vec3 vV; varying float vDist;
  void main() { vXY = position.xy; vV = position - camLocal(); vec4 w = modelMatrix * vec4(position, 1.); vDist = length(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`;
const GROUND_F = /* glsl */`${COMMON}
  varying vec2 vXY; varying vec3 vV; varying float vDist;
  vec3 shopRefl(vec2 P, vec3 R) {             // the shopfronts and signs across the street, mirrored in the wet road
    vec3 c = vec3(0.);
    for (int ax = 0; ax < 2; ax++) {
      vec2 p = ax == 0 ? P : P.yx, rr = ax == 0 ? R.xy : R.yx;
      float k = floor(p.y / 6. + .5), sy = p.y - k * 6.;
      if (abs(sy) > .95 || abs(rr.y) < 1e-3 || abs(k) > 6.) continue;
      float side = sign(rr.y), yf = k * 6. + side * 1.55, t = (yf - p.y) / rr.y, zh = t * R.z, along = p.x + rr.x * t;
      float hs = hash(vec3(floor(along / 1.05), k * 7. + side, float(ax)));
      float gap = step(1.6, abs(along - floor(along / 6. + .5) * 6.)) * step(abs(along), 36.);
      vec2 lp = vec2(along, yf); if (inPlaza(ax == 0 ? lp : lp.yx)) gap = 0.;
      float win = step(.06, zh) * step(zh, .7) * step(.12, hs), sg = step(.79, zh) * step(zh, .96) * step(.35, fract(along / 1.05 * 4.)) ;
      vec3 col = mix(vec3(1., .85, .65), neon(hs + .3), .5);
      c += (col * win * .3 * (.3 + .3 * uLamp) + neon(hs * 2.) * sg * .55 * (.35 + .5 * uLamp)) * gap * exp(-t * .12) * (1. - .5 * uBd);
    }
    return c;
  }
  void main() {
    vec2 p = vXY; float r = length(p), box = max(abs(p.x), abs(p.y));
    if (uSat > .5 && box > ${HALF + 1}.) discard;
    float kp = pulse(r), sh = shock(r), aa = fwidth(p.x) + fwidth(p.y) + .001;
    vec3 V = normalize(vV);
    vec3 c = vec3(.0032, .0032, .005);
    float inC = step(box, ${HALF + .9});
    bool plz = inPlaza(p);
    if (inC > .5 && !plz) {
      vec2 m = abs(p - floor(p / ${PITCH}. + .5) * ${PITCH}.);
      float n = vnoise(p * 6.) * .6 + vnoise(p * 21.) * .4;
      c *= .65 + .7 * n;
      float far = smoothstep(.15, .8, aa);
      // lane dashes (centre line), stop bars + zebra crossings at the intersections
      float dash = (1. - smoothstep(.025, .025 + aa, m.x)) * step(.5, fract(p.y / 1.5)) * step(1.5, m.y) + (1. - smoothstep(.025, .025 + aa, m.y)) * step(.5, fract(p.x / 1.5)) * step(1.5, m.x);
      float zx = step(m.y, .85) * step(1., m.x) * step(m.x, 1.4) * step(.5, fract(p.y * 3.)), zy = step(m.x, .85) * step(1., m.y) * step(m.y, 1.4) * step(.5, fract(p.x * 3.));
      c += vec3(.05, .05, .055) * max(zx, zy) * (1. - far) * (.3 + .7 * uLamp);
      c += vec3(1., .85, .6) * dash * (.05 + .3 * kp + .5 * sh) * (1. - far);
      c += LAMPC * lampAt(p, 1.3) * .035 * uLamp;
      c += neon(.62) * .006 * uTraf * (1. + 2. * uBass);
      // wet: puddles mirror the lamps, the shopfronts and the sky
      float pud = smoothstep(.55, .72, vnoise(p * .7 + 3.)), wet = .3 + .7 * max(pud, uRain);
      vec3 R = vec3(V.xy, -V.z);
      R.xy += (vec2(vnoise(p * 9.), vnoise(p * 9. + 5.)) - .5) * .05 * (1. - pud);
      if (uRain > .02) { vec2 cell = floor(p * 2.), f = fract(p * 2.) - .5; float ph = fract(uT * .9 + hash(vec3(cell, 4.)));
        float rp = exp(-pow((length(f) - ph * .45) / .025, 2.)) * (1. - ph) * uRain * pud; R.xy += f * rp * .2; c += vec3(.02) * rp; }
      float F = fres(max(R.z, 0.));
      if (R.z > .002) {
        vec2 q = p + R.xy * (1.1 / R.z);
        vec3 rf = LAMPC * .9 * uLamp * lampAt(q, .03 + (1. - pud) * .12 / max(R.z, .05)) + shopRefl(p, R) + skyRefl(R.z);
        c += rf * F * wet * (1. - far * .5);
      }
      // tunnel portals under the plaza
      float st = floor(p.y / 6. + .5) * 6., sx = floor(p.x / 6. + .5) * 6.;
      float por = 0.;
      if (m.y < .9 && abs(st) < 6.5 && abs(p.x) > 11.1 && abs(p.x) < 13.6) por = 1.;
      if (m.x < .9 && abs(sx) < 6.5 && abs(p.y) > 11.1 && abs(p.y) < 13.6) por = 1.;
      if (por > .5) { float ch = step(.5, fract((m.x + m.y) * 2. - uT * 1.5)) * step(.78, max(m.x < .9 ? m.x : 0., m.y < .9 ? m.y : 0.));
        c = vec3(.0008) + vec3(1., .55, .1) * ch * .5 * uLamp; }
    }
    if (plz) {                                                            // the plaza: wet paving, EQ rings + spokes round the spire
      vec2 tl = fract(p / 1.2); float joint = 1. - smoothstep(0., .03 + aa, min(min(tl.x, 1. - tl.x), min(tl.y, 1. - tl.y)));
      c = vec3(.007, .007, .01) * (1. - .5 * joint) * (.8 + .4 * hash(vec3(floor(p / 1.2), 1.)));
      vec3 R = vec3(V.xy, -V.z);
      c += skyRefl(R.z) * (fres(max(R.z, 0.))) * .8;
      float ri = floor(r / 1.6 + .5), dr = abs(r - ri * 1.6);
      float rl = (1. - smoothstep(.04, .04 + aa, dr)) * step(2.2, r);
      float lv = uSpec[int(clamp(ri * 4., 0., ${SPEC_N - 1}.))];
      float a = atan(p.y, p.x), sp = abs(fract(a / PI * 8. + uT * .02) - .5) * r * PI / 8.;
      float spk = (1. - smoothstep(.025, .025 + aa, sp)) * step(2.5, r) * .4;
      c += neon(.15 + ri * .07) * (rl * (.12 + 1.6 * lv) + spk * (.15 + .6 * uBass)) * (1. - .6 * uBd) + neon(.15) * (rl + spk) * (2. * kp + 3. * sh);
      c += neon(.3) * exp(-pow((r - 2.6) / .25, 2.)) * (.3 + .6 * uBass + kp);   // holo ring at the spire's foot
    }
    if (inC < .5) {                                                       // the synthwave grid out to the horizon
      vec2 gg = abs(fract(p / 4. + .5) - .5) * 4., ga = vec2(fwidth(p.x), fwidth(p.y)) + .001;
      vec2 gl2 = (1. - smoothstep(vec2(.05), .05 + ga, gg)) * clamp(.25 / ga, 0., 1.);
      float gl = max(gl2.x, gl2.y) * (1. - smoothstep(1., 3., aa));
      c += neon(.75 + r * .002) * gl * exp(-(r - ${HALF}.) / 55.) * (.11 + .3 * uBass + 2.5 * kp + 4. * sh) * (1. - .5 * uBd);
    }
    float hz = 1. - exp(-vDist / 140.);
    c = c * (1. - .82 * hz) + mix(uC2, uC1, .55) * (.03 + .015 * uBass + .05 * uShockA) * (1. - .5 * uBd) * hz;
    gl_FragColor = vec4(c * uMaster, 1.);
  }`;

// ---------------------------------------------------------------------------------------------- cars (opaque bodies + additive lights)
const CARPOS = /* glsl */`
  vec4 carPos(vec4 C, vec4 E, out vec2 fwd) {  // C: axis, street, lane (sign = direction), phase   E: lane speed, rnd, length scale, paint
    float dir = sign(C.z), s = mod(C.w + dir * uTrav * E.x, ${2 * HALF + 4}.) - ${HALF + 2}.;
    fwd = C.x < .5 ? vec2(dir, 0.) : vec2(0., dir);
    vec2 xy = C.x < .5 ? vec2(s, C.y + C.z) : vec2(C.y + C.z, s);
    float dip = abs(C.y) < 6.5 ? clamp((13.6 - abs(s)) * .28, 0., .8) : 0.;
    return vec4(xy, -dip, 1. - smoothstep(${HALF - .2}, ${HALF + 1.5}, abs(s)));
  }`;
const CAR_V = /* glsl */`${COMMON}${VCOMMON}${CARPOS}
  attribute vec4 aC, aD; attribute float aPart;
  varying vec3 vL, vNl, vN, vP, vV; flat varying vec4 vD; varying float vPart, vDist;
  void main() {
    vec2 f; vec4 cp = carPos(aC, aD, f); vec2 lf = vec2(-f.y, f.x);
    vec3 lp = position * vec3(aD.z, 1., mix(1., 1.3, step(1.2, aD.z))) * cp.w;
    vec3 p = vec3(cp.xy + f * lp.x + lf * lp.y, cp.z + lp.z);
    vN = vec3(f * normal.x + lf * normal.y, normal.z); vNl = normal; vL = position; vD = aD; vPart = aPart;
    vP = p; vV = p - camLocal();
    vec4 w = modelMatrix * vec4(p, 1.); vDist = length(cameraPosition - w.xyz);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const CAR_F = /* glsl */`${COMMON}
  varying vec3 vL, vNl, vN, vP, vV; flat varying vec4 vD; varying float vPart, vDist;
  void main() {
    vec3 N = normalize(vN), V = normalize(vV), Nl = normalize(vNl);
    float r = length(vP.xy), kp = pulse(r), sh = shock(r), rnd = vD.y;
    float pk = vD.w;
    vec3 paint = pk < .5 ? vec3(.025, .025, .03) : pk < 1.5 ? mix(neon(rnd * 3.), vec3(.5), .4) * .12 : pk < 2.5 ? vec3(.16, .15, .14) : vec3(.18, .13, .02);
    vec3 c;
    if (vPart > 1.5) c = bodyLight(N, V, vP, vec3(.004), .3);              // sills / underbody
    else if (vPart > .5) {                                                // cabin: glass, painted roof + pillars
      c = bodyLight(N, V, vP, vec3(.004), 1.6) + neon(rnd) * .006 + vec3(.6, .8, 1.) * .004;
      float pil = step(Nl.z, .9) * (step(abs(Nl.y), .5) < .5 ? step(abs(vL.x + .07), .018) + step(vL.z, .19) : 0.);
      if (Nl.z > .9 || pil > .5) c = bodyLight(N, V, vP, paint, .9 + .5 * step(.5, pk));
    } else {
      c = bodyLight(N, V, vP, paint, .9 + .5 * step(.5, pk));
      vec3 q = vL;
      if (abs(Nl.y) > .7) {                                               // wheels
        float wx = abs(abs(q.x) - .25), d = length(vec2(wx, q.z - .065));
        if (d < .066) c = mix(vec3(.004), vec3(.03, .03, .035) * (1. + uLamp), step(d, .036)) + neon(.5) * step(abs(d - .036), .006) * .05;
        c += neon(rnd * 2.) * step(abs(q.z - .1), .006) * .2 * step(1.5, pk + .5 * step(.7, rnd));   // side accent line
      }
      float hat = step(.82, hash(vec3(rnd * 311., uHatN, 1.))) * uHat;
      if (Nl.x > .5 && q.z > .095 && q.z < .15 && abs(q.y) > .05 && abs(q.y) < .16) c = vec3(1., .95, .85) * (1.1 + 1.5 * hat) * uTraf + kp;    // headlights
      if (Nl.x > .3 && q.z > .145 && q.z < .16 && abs(q.y) < .15) c += vec3(.7, .9, 1.) * .5 * uTraf;                                      // DRL bar
      if (Nl.x < -.5 && q.z > .118 && q.z < .152 && abs(q.y) < .155) c = vec3(1., .06, .08) * (.85 + .4 * uBass + kp) * uTraf;            // tail LED bar
    }
    float hz = 1. - exp(-vDist / 140.);
    c = c * (1. - .82 * hz) + mix(uC2, uC1, .55) * .03 * hz;
    gl_FragColor = vec4(c * uMaster, 1.);
  }`;
const CARL_V = /* glsl */`${COMMON}${VCOMMON}${CARPOS}
  attribute vec4 aC, aD; attribute vec3 aQ;     // part, corner x, corner y
  varying vec2 vU; varying float vPart, vI; varying vec3 vCol;
  void main() {
    vec2 f; vec4 cp = carPos(aC, aD, f); vec2 lf = vec2(-f.y, f.x);
    float part = aQ.x, L = .41 * aD.z; vec2 k = aQ.yz; vU = k; vPart = part;
    float r = length(cp.xy), hat = step(.82, hash(vec3(aD.y * 311., uHatN, 1.))) * uHat;
    float boost = uTraf * (1. + 1.5 * pulse(r) + 2. * shock(r)) * cp.w * step(-.15, cp.z);
    vec3 camL = camLocal(), p;
    mat4 mv = viewMatrix * modelMatrix;
    if (part < 3.5) {                                                     // head / tail glows: camera-facing sprites
      bool head = part < 1.5; float sd = mod(part, 2.) < .5 ? 1. : -1.;
      vec3 c = vec3(cp.xy + f * (head ? L + .02 : -L - .02) + lf * sd * .11, cp.z + (head ? .125 : .135));
      vec4 m4 = mv * vec4(c, 1.); float sz = (head ? .2 : .15) * (1. + hat) * mscale();
      m4.xy += k * sz; gl_Position = projectionMatrix * m4;
      vI = (head ? .5 + 1.4 * hat : .45 + .3 * uBass) * boost * smoothstep(.3, 2.5, -m4.z) * hazeF(-m4.z);
      vCol = head ? vec3(1., .93, .8) : vec3(1., .05, .08);
      return;
    }
    if (part < 4.5) {                                                     // headlight beam on the road
      float x = mix(L, L + 2.6, (k.y + 1.) * .5), wdt = mix(.16, .75, (k.y + 1.) * .5);
      p = vec3(cp.xy + f * x + lf * k.x * wdt, cp.z + .012); vI = .1 * boost; vCol = vec3(1., .9, .75);
    } else if (part < 6.5) {                                              // wet-road reflection streaks toward the viewer
      bool head = part < 5.5; vec2 o = cp.xy + f * (head ? L : -L);
      vec2 dc = camL.xy - o; float dl = length(dc); dc = dl > 1e-3 ? dc / dl : f;
      vec2 nn = vec2(-dc.y, dc.x);
      float ln = clamp(1.6 * camL.z / max(dl, .5) + .4, .3, 2.2);
      p = vec3(o + dc * (k.y + 1.) * .5 * ln + nn * k.x * .17, cp.z + .01);
      vI = (head ? .3 : .26) * boost * (.5 + .7 * uRain + .3 * hat); vCol = head ? vec3(1., .9, .75) : vec3(1., .08, .1);
    } else if (part < 7.5) {                                              // motion trail (bass)
      float x = mix(-L, -L - uTrail * .7, (k.y + 1.) * .5);
      p = vec3(cp.xy + f * x + lf * k.x * .12, cp.z + .14); vI = .12 * boost * (.3 + uBass); vCol = vec3(1., .1, .15);
    } else {                                                              // underglow
      p = vec3(cp.xy + f * k.y * (L + .15) + lf * k.x * .32, cp.z + .011);
      vI = .3 * boost * step(.68, aD.y) * (1. + uBass); vCol = neon(aD.y * 5.);
    }
    vec4 m4 = mv * vec4(p, 1.); vI *= hazeF(-m4.z);
    gl_Position = projectionMatrix * m4;
  }`;
const CARL_F = /* glsl */`
  varying vec2 vU; varying float vPart, vI; varying vec3 vCol; uniform float uMaster;
  void main() {
    vec2 k = vU; float I;
    if (vPart < 3.5) { float r2 = dot(k, k); if (r2 > 1.) discard; I = (exp(-r2 * 5.) - exp(-5.)) * .7 + exp(-r2 * 40.); gl_FragColor = vec4(mix(vCol, vec3(1.), exp(-r2 * 40.) * .5) * I * vI * uMaster, 1.); return; }
    float al = (k.y + 1.) * .5;
    if (vPart < 4.5) I = exp(-k.x * k.x * 2.5) * (1. - al) * smoothstep(0., .15, al);
    else if (vPart < 6.5) I = exp(-k.x * k.x * 6.) * pow(max(1. - al, 0.), 1.5);
    else if (vPart < 7.5) I = exp(-k.x * k.x * 5.) * (1. - al);
    else I = exp(-k.x * k.x * 2. - k.y * k.y * 2.);
    gl_FragColor = vec4(vCol * I * vI * uMaster, 1.);
  }`;

// ---------------------------------------------------------------------------------------------- the elevated train + viaduct
const TRAIN_V = /* glsl */`${COMMON}${VCOMMON}
  attribute vec4 aK;                           // train, car index, front car, last car
  varying vec3 vS, vN, vP, vV, vNl, vRay; flat varying vec4 vK; varying float vDist;
  void main() {
    float tr = aK.x, dirT = tr < .5 ? 1. : -1., head = tr < .5 ? uTrainA : uTrainB, sl = position.x;
    float nf = aK.z * (1. - smoothstep(0., .95, sl)) + aK.w * smoothstep(${CARL - .95}, ${CARL}, sl);
    float y = position.y * (1. - .2 * nf * nf), zz = position.z;
    zz = .06 + (zz - .06) * (1. - .42 * nf * nf * smoothstep(.15, .87, zz));
    float d = head - dirT * (aK.y * ${CARL + CARG} + sl);
    vec4 L = loopPos(d); vec2 fw = dirT * L.zw, lf = vec2(-fw.y, fw.x), nl = vec2(-L.w, L.z);
    vec3 p = vec3(L.xy + nl * (tr < .5 ? .55 : -.55) + lf * y, ${RZ} + .1 + zz);
    vec3 nn = normal; nn.z += nf * .6 * step(.3, zz) * nn.z; nn.x -= nf * .8 * (aK.z > .5 && sl < 1. ? 1. : -1.) * step(.3, zz);
    vN = vec3(fw * -nn.x + lf * nn.y, nn.z); vNl = normal;
    vS = vec3(sl, position.y, position.z); vK = aK; vP = p; vV = p - camLocal();
    vec2 sd = lf * (position.y < 0. ? -1. : 1.); vRay = vec3(-dot(vV.xy, fw), vV.z, -dot(vV.xy, sd));
    vec4 w = modelMatrix * vec4(p, 1.); vDist = length(cameraPosition - w.xyz);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const TRAIN_F = /* glsl */`${COMMON}
  varying vec3 vS, vN, vP, vV, vNl, vRay; flat varying vec4 vK; varying float vDist;
  void main() {
    vec3 N = normalize(vN), V = normalize(vV);
    float sl = vS.x, y = vS.y, z = vS.z, r = length(vP.xy), kp = pulse(r), sh = shock(r);
    vec3 tc = vK.x < .5 ? uC2 : uC0;
    vec3 c = bodyLight(N, V, vP, vec3(.05, .055, .065), 1.2);
    float sideF = step(.55, abs(vNl.y)), front = vK.z * step(sl, .02), back = vK.w * step(${CARL - .02}, sl);
    float nose = vK.z * (1. - smoothstep(.2, .95, sl)) + vK.w * smoothstep(${CARL - .95}, ${CARL - .2}, sl);
    float lightK = (1. - .5 * uBd) * uTraf;
    // livery stripe + roof line
    c += tc * step(abs(z - .21), .03) * sideF * (.35 + .35 * uBass + 1.2 * kp + 1.8 * sh) * (1. - .4 * uBd);
    c += tc * step(.84, z) * step(abs(y), .06) * .25;
    // windows: lit cabin, passengers in silhouette
    if (sideF > .5 && nose < .3 && z > .4 && z < .7 && sl > .25 && sl < ${CARL - .25}) {
      float bx = (sl - .25) / .55, fb = fract(bx), bay = floor(bx);
      vec2 wq = abs(vec2((fb - .5) * .55, z - .555)) - vec2(.215, .115);
      float wd = length(max(wq, 0.)) + min(max(wq.x, wq.y), 0.) - .035, aw = fwidth(z) * 1.5 + .002;
      float win = 1. - smoothstep(-aw, aw, wd);
      float door = step(abs(sl - ${CARL * .5}), .3);
      vec3 lc = mix(vec3(1., .78, .52), tc, .15) * (.26 + .12 * kp + .25 * sh) * lightK;
      float g = .35 + .65 * smoothstep(.45, .68, z) + .3 * exp(-pow((z - .67) / .012, 2.));
      g *= 1. - .35 * step(z, .5) * step(.46, z) * step(.12, abs(fract(bx + .5) - .5));    // seat backs
      float pres = step(hash(vec3(bay, vK.y + vK.x * 9., sign(y))), .55) * (1. - door);
      float dx = (fb - .5 - (hash(vec3(bay, 3., vK.y)) - .5) * .4) * .55, sa = aw * 1.5;
      float hd = 1. - smoothstep(.04 - sa, .04 + sa, length(vec2(dx, (z - .605) * .9)));
      float sho = 1. - smoothstep(.0 - sa, sa, length(max(abs(vec2(dx, z - .47)) - vec2(.05, .06), 0.)) - .035);
      float sil = max(hd, sho) * pres;
      // the cabin behind the glass (interior mapping): far wall with its windows, ceiling light strip, floor, seats
      vec3 d = normalize(vRay); d.z = max(d.z, .02);
      float tW = .8 / d.z, tF = d.y < 0. ? (z - .12) / -d.y : (.8 - z) / max(d.y, 1e-3), t = min(tW, tF);
      vec3 hp = vec3(sl, z, 0.) + d * t;
      vec3 ic;
      if (t == tW) {
        float fz = hp.y, fwn = step(.42, fz) * step(fz, .7) * step(.07, fract((hp.x - .25) / .55)) * step(fract((hp.x - .25) / .55), .93);
        ic = lc * (.25 + .5 * smoothstep(.5, .8, fz)) * (1. - .7 * step(fz, .42) * step(.2, fz));
        ic = mix(ic, skyRefl(.05) * 3. + neon(hash(vec3(floor(hp.x * 2.), 1., vK.y)) ) * .05, fwn);
        float pf = step(hash(vec3(floor((hp.x - .25) / .55), vK.y + vK.x * 9., -sign(y))), .5);
        float dx2 = (fract((hp.x - .25) / .55) - .5) * .55;
        ic *= 1. - .85 * pf * max(1. - smoothstep(.035, .045, length(vec2(dx2, hp.y - .6))), step(abs(dx2), .07) * step(hp.y, .55) * step(.3, hp.y));
      } else if (d.y > 0.) ic = lc * (.5 + 1.6 * exp(-pow((hp.z - .4) / .08, 2.)));
      else ic = lc * (.12 + .1 * step(.5, fract(hp.x * 2.))) * (1. - .5 * step(abs(hp.z - .4), .2) * 0.);
      vec3 wc = mix(ic, lc * g, .25) * (1. - .88 * sil);
      float F = fres(clamp(-dot(V, N), 0., 1.));
      c = mix(c, wc * (1. - F) + skyRefl(.1) * F * 1.2, win);
      if (door > .5) c += vec3(.2, 1., .5) * step(abs(sl - ${CARL * .5}), .02) * step(.66, z) * .6;
    }
    if (sideF > .5 && step(abs(abs(sl - ${CARL * .5}) - .3), .012) * step(z, .72) * step(.1, z) > .5) c *= .3;   // door seams
    if (nose > .35 && z > .42 && z < .78) c = bodyLight(N, V, vP, vec3(.003), 2.) + tc * .02;     // windscreen
    vec2 hl = vec2(abs(y) - .27, z - .28);
    float hd = exp(-dot(hl, hl) / .004);
    if (vK.z > .5 && sl < .45) c += vec3(1., .95, .85) * hd * 1.2 * lightK;                       // headlights (capped)
    if (vK.w > .5 && sl > ${CARL - .45}) c += vec3(1., .05, .08) * hd * .9 * lightK;               // tail lights
    if (vK.z > .5 && sl < .5) c += tc * step(abs(z - .21), .03) * .5;
    float hz = 1. - exp(-vDist / 140.);
    c = c * (1. - .82 * hz) + mix(uC2, uC1, .55) * .03 * hz;
    gl_FragColor = vec4(c * uMaster, 1.);
  }`;
const GUIDE_V = /* glsl */`${COMMON}${VCOMMON}
  attribute vec3 aD;                           // arc length, lateral, height (profile)
  varying vec3 vN, vP, vV, vD; varying float vDist;
  void main() {
    vec4 L = loopPos(aD.x); vec2 nl = vec2(-L.w, L.z);
    vec3 p = vec3(L.xy + nl * aD.y, ${RZ} + aD.z);
    vN = vec3(nl * normal.y, normal.z); vD = aD; vP = p; vV = p - camLocal();
    vec4 w = modelMatrix * vec4(p, 1.); vDist = length(cameraPosition - w.xyz);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const GUIDE_F = /* glsl */`${COMMON}
  varying vec3 vN, vP, vV, vD; varying float vDist;
  void main() {
    vec3 N = normalize(vN), V = normalize(vV);
    float r = length(vP.xy), kp = pulse(r), sh = shock(r);
    vec3 c = bodyLight(N, V, vP, vec3(.025, .025, .03), .3) * (N.z > .5 ? .5 : 1.);
    float a = mod(vD.x - uTrainA + ${TRF}, ${f1(RLEN)}) - ${TRF}, b = mod(vD.x - uTrainB + ${TRF}, ${f1(RLEN)}) - ${TRF};
    float glow = exp(-max(0., abs(a + ${TRH}) - ${TRH}) * .4) + exp(-max(0., abs(b - ${TRH}) - ${TRH}) * .4);
    float strip = step(abs(vD.z + .1), .025) * step(1.15, abs(vD.y));
    c += neon(.55 + vD.x * .003) * strip * (.2 + .9 * glow * uTraf + 1.5 * kp + 3. * sh) * (1. - .4 * uBd);
    float rail = step(.03, vD.z) * step(abs(abs(vD.y) - .55), .14);
    c += rail * (skyRefl(.2) * 2. + neon(.55) * .08 * glow);
    c += step(abs(vD.z + .45), .02) * LAMPC * .05;
    float hz = 1. - exp(-vDist / 140.);
    c = c * (1. - .82 * hz) + mix(uC2, uC1, .55) * .03 * hz;
    gl_FragColor = vec4(c * uMaster, 1.);
  }`;

// ---------------------------------------------------------------------------------------------- water tanks, flyers, drones (opaque instanced)
const TANK_V = /* glsl */`${COMMON}${VCOMMON}
  attribute vec4 aA, aB;                       // x, y, anchor top, band   radius, height, seed, leg height
  varying vec3 vN, vP, vV, vL; flat varying float vSeed; varying float vDist;
  void main() {
    float S = citS(aA.xy, aA.w);
    vec3 p = vec3(aA.xy + position.xy * aB.x, aA.z * S + aB.w + position.z * aB.y);
    vN = normal; vL = position; vSeed = aB.z; vP = p; vV = p - camLocal();
    vec4 w = modelMatrix * vec4(p, 1.); vDist = length(cameraPosition - w.xyz);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const TANK_F = /* glsl */`${COMMON}
  varying vec3 vN, vP, vV, vL; flat varying float vSeed; varying float vDist;
  void main() {
    vec3 N = normalize(vN), V = normalize(vV);
    float a = atan(vL.y, vL.x), st = fract(a / 6.2832 * 40.), hoop = step(.93, fract(vL.z * 3.2 + .1)) * step(vL.z, 1.);
    vec3 alb = vec3(.06, .04, .03) * (.75 + .5 * step(.1, st) * step(st, .9) * hash(vec3(floor(a / 6.2832 * 40.), vSeed * 9., 1.)));
    vec3 c = bodyLight(N, V, vP, alb * (1. + hoop), .4 + hoop);
    c += neon(vSeed) * .04 * pulse(length(vP.xy)) * 2.;
    float hz = 1. - exp(-vDist / 140.);
    gl_FragColor = vec4((c * (1. - .82 * hz) + mix(uC2, uC1, .55) * .03 * hz) * uMaster, 1.);
  }`;
const CRAFT_V = /* glsl */`${COMMON}${VCOMMON}
  attribute vec4 aA, aB; attribute float aPart;
  varying vec3 vN, vP, vV, vL; varying float vPart, vDist; flat varying vec4 vB;
  void main() {
    vec3 c; vec2 f;
    #ifdef DRONE
      c = dronePos(aA); float ang = aA.z * 6.2832 + uDroneT * aA.w; f = vec2(-sin(ang), cos(ang)) * sign(aA.w);
    #else
      vec4 fp = flyerPos(aA, aB); c = fp.xyz; f = aA.x < .5 ? vec2(aB.x, 0.) : vec2(0., aB.x);
      if (uSat > .5 && abs(fp.w) > ${HALF}.) f = vec2(0.);                 // a satellite: only over the city
    #endif
    vec2 lf = vec2(-f.y, f.x);
    float bank = .1 * sin(uT * .9 + aA.w * 3.);
    vec3 q = position; q.z += q.y * bank;
    vec3 p = c + vec3(f * q.x + lf * q.y, q.z * length(f));
    vN = vec3(f * normal.x + lf * normal.y, normal.z); vL = position; vPart = aPart; vB = aB; vP = p; vV = p - camLocal();
    vec4 w = modelMatrix * vec4(p, 1.); vDist = length(cameraPosition - w.xyz);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const CRAFT_F = /* glsl */`${COMMON}
  varying vec3 vN, vP, vV, vL; varying float vPart, vDist; flat varying vec4 vB;
  void main() {
    vec3 N = normalize(vN), V = normalize(vV);
    float rnd = vB.z;
    vec3 c;
    #ifdef DRONE
      c = bodyLight(N, V, vP, vec3(.05, .05, .06), .8);
      if (vPart > .5) {                                                   // rotor: a round guard ring + a spinning blur disc
        vec2 rc = vL.xy - sign(vL.xy) * .2; float rr = length(rc);
        if (rr > .07) discard;
        float ring = step(.058, rr), blade = step(.6, fract(atan(rc.y, rc.x) / 3.1416 + uT * 9.));
        c = ring > .5 ? c + neon(rnd * 4.) * (.15 + .6 * uHat) * (1. - .5 * uBd) : vec3(.006) + vec3(.02) * blade * step(.012, rr);
      }
    #else
      vec3 paint = mix(vec3(.03), neon(rnd * 3.) * .08, step(.5, rnd));
      c = vPart > .5 ? bodyLight(N, V, vP, vec3(.004), 1.8) + neon(rnd) * .015 : bodyLight(N, V, vP, paint, 1.1);
      if (vPart < .5 && N.z < -.5) c += neon(rnd * 3. + .3) * (.35 + .4 * uBass) * (1. - .5 * uBd);   // underglow
      if (vPart > 1.5) c = neon(rnd * 3. + .5) * .5 * step(vL.x, -.4) + bodyLight(N, V, vP, vec3(.03), 1.);   // engine pods: thrust ring
      if (vPart < .5 && vL.x > .49 && abs(vL.z - .075) < .018 && abs(vL.y) > .07 && abs(vL.y) < .17) c = vec3(1., .95, .85) * .9;   // headlamps
      if (vPart < .5 && vL.x > .3 && abs(vL.z - .1) < .006) c += neon(rnd * 3. + .3) * .4;   // nose LED line
      if (vPart < .5 && vL.x < -.52) c += vec3(1., .1, .15) * .7;                     // tail
    #endif
    float hz = 1. - exp(-vDist / 140.);
    gl_FragColor = vec4((c * (1. - .82 * hz) + mix(uC2, uC1, .55) * .03 * hz) * uMaster, 1.);
  }`;

// ---------------------------------------------------------------------------------------------- holographic signs (additive)
const HOLO_V = /* glsl */`${COMMON}${VCOMMON}
  attribute vec4 aP, aR, aS;                   // x, y, z0, band   width, height, angle, kind   seed, anchor, mode, -
  varying vec2 vU; flat varying vec4 vR, vS; varying float vFog;
  void main() {
    float S = citS(aP.xy, aP.w), zb = aS.z > .5 ? aS.y * S + aP.z : aP.z * S;
    float fl = 1.;
    if (aR.w > .5) fl = max(abs(1. - 2. * clamp(uFlipT + fract(aS.x * 7.) * .0, 0., 1.)), .02);
    vec2 dv = vec2(cos(aR.z), sin(aR.z));
    vec3 p = vec3(aP.xy + dv * position.x * aR.x * fl, zb + position.y * aR.y);
    vU = vec2(position.x + .5, position.y); vR = aR; vS = aS;
    vec4 mv = modelViewMatrix * vec4(p, 1.); vFog = hazeF(-mv.z) * smoothstep(.3, 1.5, -mv.z);
    gl_Position = projectionMatrix * mv;
  }`;
const HOLO_F = /* glsl */`${COMMON}
  varying vec2 vU; flat varying vec4 vR, vS; varying float vFog;
  float glyph(vec2 q, float id) {
    if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) return 0.;
    vec2 c = floor(q * vec2(3., 5.)), f = fract(q * vec2(3., 5.));
    float on = max(step(.45, hash(vec3(c, id * 17.))), step(abs(c.x - 1.), .1) * step(.4, hash(vec3(id, 3., 5.))));
    return on * step(.06, f.x) * step(f.x, .94) * step(.05, f.y) * step(f.y, .95);
  }
  void main() {
    vec2 uv = vU; float seed = vS.x, W = vR.x, H = vR.y, I;
    vec3 col = neon(seed * 3.);
    float fr = step(min(min(uv.x, 1. - uv.x) * W, min(uv.y, 1. - uv.y) * H), .04);
    float scan = .7 + .3 * step(.5, fract(uv.y * H * 22. - uT * 2.));
    float fl = .85 + .15 * step(.08, hash(vec3(floor(uT * 15.), seed, 1.)));
    if (vR.w < .5) {                                                      // vertical blade: a stack of glyphs
      float n = floor(H / (W * .9)), gy = uv.y * n, gi = floor(gy);
      float g = glyph(vec2((uv.x - .15) / .7, (fract(gy) - .08) / .84), gi + floor(seed * 99.) + floor(uFlip * step(.6, seed)) * 7.);
      I = g * .9 + fr * .6 + .05;
      I *= .5 + .9 * uSnare * step(.5, seed);
    } else {                                                              // rooftop holo billboard: animated content
      vec2 q = uv * 2. - 1.; float pat = mod(floor(uFlip - step(uFlipT, .5) + seed * 13.), 4.), asp = W / H, v;
      if (pat < .5) v = step(.55, fract(length(q * vec2(asp, 1.)) * 2. - uT * 1.5 - uKickA * .5));
      else if (pat < 1.5) { float x = (q.x + 1.) * .5 * 14., cl = floor(x); v = step((q.y + 1.) * .5, uSpec[int(3. + cl * 3.)] * 1.1) * step(.15, fract(x)) * step(fract(x), .85); }
      else if (pat < 2.5) { vec2 g = vec2(uv.x * asp * 2.4 + uT * 2., uv.y * 2.); v = glyph(vec2(fract(g.x) * 1.3 - .15, fract(g.y) * 1.3 - .15), floor(g.x) + floor(g.y) * 31. + seed * 50.); }
      else { float a = atan(q.y, q.x * asp) + uT * .8, rr = length(q * vec2(asp, 1.)); v = step(abs(rr - .6 - .1 * cos(a * 3.)), .06) + step(abs(fract(a / PI * 1.5) - .5), .04) * step(rr, .6); }
      col = neon(seed * 3. + pat * .27);
      I = v * .75 + fr * .9 + .06;
      I *= .5 + 1.1 * uSnare + .8 * uShockA;
    }
    I *= scan * fl * (1. - .6 * uBd) * vFog;
    gl_FragColor = vec4(col * I * .8 * uMaster, 1.);
  }`;

// ---------------------------------------------------------------------------------------------- steam (additive)
const STEAM_V = /* glsl */`${COMMON}${VCOMMON}
  attribute vec4 aV, aW;                       // x, y, z / roof anchor, band   phase, size, mode, seed
  varying vec2 vU; varying float vA, vSeed; varying vec3 vCol;
  void main() {
    float S = aW.z > .5 ? citS(aV.xy, aV.w) : 1., z0 = aW.z > .5 ? aV.z * S : aV.z;
    float ph = fract(uT * (.1 + .05 * aW.w) + aW.x);
    vec3 c = vec3(aV.xy + vec2(.9, .4) * ph * ph * 1.6, z0 + ph * 3.2);
    vec4 mv = modelViewMatrix * vec4(c, 1.);
    float sz = aW.y * (.3 + 1.5 * ph) * mscale();
    mv.xy += position.xy * sz;
    float r = length(aV.xy);
    vA = sin(ph * 3.1416) * (.6 + .4 * uRain) * hazeF(-mv.z) * smoothstep(.4, 2.5, -mv.z);
    vCol = mix(LAMPC, neon(aW.w), .55) * (.035 + .25 * pulse(r) + .3 * shock(r) + .02 * uLamp) ;
    vU = position.xy; vSeed = aW.w + aW.x * 7.;
    gl_Position = projectionMatrix * mv;
  }`;
const STEAM_F = /* glsl */`${COMMON}
  varying vec2 vU; varying float vA, vSeed; varying vec3 vCol;
  void main() {
    float r2 = dot(vU, vU); if (r2 > 1.) discard;
    float n = vnoise(vU * 2.5 + vSeed * 13. + vec2(0., -uT * .3)) * .6 + vnoise(vU * 5. + vSeed * 7.) * .4;
    gl_FragColor = vec4(vCol * exp(-r2 * 3.) * (.3 + n) * vA * uMaster, 1.);
  }`;

// ---------------------------------------------------------------------------------------------- searchlights (additive ribbons)
const SL_V = /* glsl */`${COMMON}${VCOMMON}
  attribute vec4 aP; attribute vec3 aS;        // aP: x, y, top, band   aS: side, end, beam
  uniform vec4 uDir[${NSL}];
  varying float vSide, vEnd, vI; varying vec3 vCol;
  void main() {
    float S = citS(aP.xy, aP.w); vec3 A = vec3(aP.xy, aP.z * S + .4);
    vec4 d = uDir[int(aS.z + .5)];
    vI = d.w; vSide = aS.x; vEnd = aS.y; vCol = mix(neon(aS.z * .13 + .1), vec3(1.), .45);
    vec4 wa = modelMatrix * vec4(A, 1.);
    vI *= 1. - smoothstep(.75, .97, abs(dot(normalize(mat3(modelMatrix) * d.xyz), normalize(wa.xyz - cameraPosition))));
    mat4 mv = viewMatrix * modelMatrix;
    vec3 B = A + d.xyz * 75. * (1. - .6 * uSat);
    vec4 a = mv * vec4(A, 1.), b = mv * vec4(B, 1.), p = mix(a, b, aS.y);
    vec3 dir = b.xyz - a.xyz; dir = length(dir) > 1e-5 ? normalize(dir) : vec3(1., 0., 0.);
    vec3 n = cross(dir, normalize(p.xyz)); n = length(n) > 1e-5 ? normalize(n) : vec3(0., 1., 0.);
    p.xyz += n * aS.x * max((.2 + 2.6 * aS.y) * mscale(), -p.z * .0025);
    gl_Position = projectionMatrix * p;
    vI *= smoothstep(3., 18., gl_Position.w);
  }`;
const SL_F = /* glsl */`
  varying float vSide, vEnd, vI; varying vec3 vCol; uniform float uMaster;
  void main() {
    float I = vI * pow(clamp(1. - vEnd, 0., 1.), 1.4) * (exp(-vSide * vSide * 3.) * .1 + exp(-vSide * vSide * 30.) * .35 * (1. - vEnd));
    gl_FragColor = vec4(vCol * I * uMaster, 1.);
  }`;

// ---------------------------------------------------------------------------------------------- point lights: lamps, beacons, flyers, drones, train
const PT_F = /* glsl */`
  varying float vI; varying vec3 vCol; uniform float uMaster;
  void main() { vec2 d = gl_PointCoord - .5; float r2 = dot(d, d) * 4.; if (r2 > 1.) discard;
    float a = exp(-r2 * 5.) - exp(-5.), core = exp(-r2 * 40.);
    gl_FragColor = vec4((vCol * a * .8 + mix(vCol, vec3(1.), .6) * core) * vI * uMaster, 1.); }`;
const LIGHT_V = /* glsl */`${COMMON}${VCOMMON}
  attribute vec4 aT, aA, aB;                   // aT: type, sub, rnd, size
  varying float vI; varying vec3 vCol;
  void main() {
    float ty = aT.x, sub = aT.y, rnd = aT.z; vec3 p = position;
    float hat = step(.55, hash(vec3(rnd * 173., uHatN, 2.))) * uHat;
    if (ty < .5) {                                                        // street lamp
      float r = length(p.xy), kp = pulse(r), sh = shock(r);
      vI = uLamp * (.3 + .15 * rnd) + 1.6 * kp + 2.4 * sh + .6 * uDrop;
      vCol = mix(LAMPC, neon(.1 + r * .01), .3 + .4 * clamp(kp + sh, 0., 1.));
    } else if (ty < 1.5) {                                                // beacons: masts, helipads, far towers
      float S = citS(aA.xy, aA.w); p = vec3(aA.xy, aA.z * S + aB.x);
      float r = length(p.xy), kp = pulse(r), sh = shock(r);
      float blink = sub < .5 ? step(.82, fract(uT * .55 + aB.y)) : step(.5, fract(uT * 1.2 + aB.y));
      vI = (.2 + 1.4 * blink + 3. * hat + 1.2 * kp + 2.5 * sh + .6 * uDrop) * (1. - .5 * uBd);
      vCol = sub < .5 ? mix(vec3(1., .08, .1), mix(uC1, vec3(1.), .6), clamp(hat * 2. + sh, 0., 1.)) : vec3(.3, 1., .5);
    } else if (ty < 2.5) {                                                // flying vehicles
      vec4 fp = flyerPos(aA, aB); vec2 f = aA.x < .5 ? vec2(aB.x, 0.) : vec2(0., aB.x), lf = vec2(-f.y, f.x);
      p = fp.xyz + vec3(f * position.x + lf * position.y, position.z);
      vI = sub < .5 ? .9 : sub < 1.5 ? .7 : sub < 2.5 ? step(.7, fract(uT * 1.5 + rnd)) * 1.2 : .45 * (1. + uBass);
      vCol = sub < .5 ? vec3(1., .95, .85) : sub < 1.5 ? vec3(1., .1, .15) : sub < 2.5 ? (position.y > 0. ? vec3(.2, 1., .3) : vec3(1., .15, .1)) : neon(aB.z * 3. + .3);
      vI *= (1. - .5 * uBd) * (uSat > .5 && abs(fp.w) > ${HALF}. ? 0. : 1.);
    } else if (ty < 3.5) {                                                // drones
      p = dronePos(aA) + position;
      vI = (.5 + 2.5 * hat + 1.2 * shock(length(p.xy)) + .5 * uDroneC) * (1. - .6 * uBd);
      vCol = sub < .5 ? mix(neon(rnd * 4.), vec3(1.), .25 + .5 * hat) : vec3(1., .2, .2);
    } else {                                                              // train head / tail lights
      float tr = aA.x, dirT = tr < .5 ? 1. : -1., hd = tr < .5 ? uTrainA : uTrainB, o = sub < .5 ? -.02 : ${TRAIN - CARG + .02};
      vec4 L = loopPos(hd - dirT * o); vec2 fw = dirT * L.zw, lf = vec2(-fw.y, fw.x), nl = vec2(-L.w, L.z);
      p = vec3(L.xy + nl * (tr < .5 ? .55 : -.55) + lf * aA.y * .27, ${RZ} + .1 + .28);
      vI = (sub < .5 ? .8 : .5) * uTraf * (1. - .5 * uBd); vCol = sub < .5 ? vec3(1., .95, .85) : vec3(1., .06, .1);
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    vI *= hazeF(-mv.z) * smoothstep(.8, 6., -mv.z);
    gl_PointSize = clamp(aT.w * mscale() * uPx / -mv.z, 1.5, 22.);
    gl_Position = projectionMatrix * mv;
  }`;
const LINE_F = /* glsl */`
  varying float vI; varying vec3 vCol; uniform float uMaster;
  void main() { gl_FragColor = vec4(vCol * vI * uMaster, 1.); }`;
const RAIN_V = /* glsl */`${COMMON}${VCOMMON}
  attribute vec4 aR;                           // x, y, phase, end
  varying float vI; varying vec3 vCol;
  void main() {
    vec3 cl = camLocal();
    vec2 xy = cl.xy + mod(aR.xy - cl.xy + 14., 28.) - 14.;
    float z = cl.z + 12. - mod(uT * (14. + 6. * aR.z) + aR.z * 40. + cl.z, 24.) + aR.w * .55;
    vec3 p = vec3(xy + vec2(.12, .05) * aR.w, z);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    vI = (.05 + uRain * .25) * (1. - aR.w * .7) * step(0., z) * (1. + 2. * uDrop) * smoothstep(.3, 2., -mv.z);
    vCol = mix(vec3(.6, .75, 1.), uC0, .3);
    gl_Position = projectionMatrix * mv;
  }`;
const STAR_V = /* glsl */`${COMMON}
  attribute float aR;
  varying float vI; varying vec3 vCol;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.);
    float tw = .5 + .5 * sin(uT * (1. + 2. * aR) + aR * 90.) + uHat * 2. * step(.9, hash(vec3(aR * 999., uHatN, 3.)));
    vI = (.15 + .5 * aR) * tw * (.6 + .4 * uBd); vCol = mix(vec3(.8, .85, 1.), uC2, .3);
    gl_PointSize = clamp((1.5 + 2. * aR) * uPx / 600., 1., 6.);
    gl_Position = projectionMatrix * mv;
  }`;

// ---------------------------------------------------------------------------------------------- sky: haze, megacity silhouette, smog, striped sun
const SKY_V = /* glsl */`${COMMON}
  varying vec3 vP;
  void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const SKY_F = /* glsl */`${COMMON}
  varying vec3 vP;
  void main() {
    float z = vP.z, a = atan(vP.y, vP.x);
    vec3 hz = mix(uC1, vec3(1., .15, .55), .45), hi = mix(uC2, vec3(.2, .1, .6), .5);
    float glow = (.7 + .4 * uBass + 1.5 * uDrop + .6 * uShockA) * (1. - .5 * uBd);
    vec3 c = hz * (exp(-z / 4.) * .5 + exp(-z / 14.) * .22) * glow + hi * exp(-z / 40.) * .03;
    // lit smog clouds
    float cn = vnoise(vec2(a * 9., z * .09) + vec2(uT * .01, 0.)) * .65 + vnoise(vec2(a * 23., z * .2) - vec2(uT * .02, 0.)) * .35;
    c += hz * smoothstep(.5, .85, cn) * exp(-abs(z - 34.) / 12.) * .08 * glow;
    // the striped sun
    float da = mod(a - 1.15 + PI, 2. * PI) - PI, sx = da * 190., sz = z - 21.;
    float d = length(vec2(sx, sz)), R = 19. * (1. + .03 * uKickA);
    if (d < R) {
      float k = clamp(.5 - sz / (2. * R), 0., 1.);
      vec3 sc = mix(mix(vec3(1., .85, .3), uC0, .3), mix(vec3(1., .1, .6), uC1, .3), k);
      float band = sz < 4. ? step(.18 + .55 * clamp((4. - sz) / (R + 4.), 0., 1.), fract(sz / 2.6 - uT * .25)) : 1.;
      c += sc * band * (.45 + .25 * uBass + .8 * uDrop) * uSun * (1. - smoothstep(R - .6, R, d));
    }
    c += hz * exp(-max(d - R, 0.) / 6.) * .12 * uSun;
    // megacity silhouette on the horizon (two layers), lit windows + red beacons
    for (int L = 0; L < 2; L++) {
      float fl = float(L), sc = fl < .5 ? 1. : .6, ax = a * 190. * (1. + .4 * fl) + fl * 77.;
      float col = floor(ax / (3. + 1.5 * fl)), hh = hash(vec3(col, fl, 1.));
      float H = (3. + 11. * hh * hh + 9. * step(.94, hash(vec3(col, fl, 2.)))) * (.6 + .4 * sin(a * 3. + fl * 2.)) * sc + 1.5;
      if (z < H) {
        vec2 g = vec2(ax / .7, z / .9), id = floor(g), f = fract(g);
        float w = step(.3, f.x) * step(f.x, .7) * step(.3, f.y) * step(f.y, .7) * step(hash(vec3(id, fl + 5.)), .14 + .3 * uLit) * (1. - .7 * uBd);
        vec3 sil = vec3(.004, .003, .008) + hz * .03 * exp(-z / 6.) * glow * (1. + fl);
        c = sil + mix(vec3(1., .8, .6), neon(hash(vec3(id, 3.))), .5) * w * .22 * (1. - .4 * fl);
        float fx = fract(ax / (3. + 1.5 * fl));
        c += vec3(1., .1, .1) * step(H - .45, z) * step(abs(fx - .5), .06) * step(.7, hh) * step(.6, fract(uT * .5 + hh * 3.)) * .8;
        break;
      }
    }
    gl_FragColor = vec4(c * uMaster, 1.);
  }`;

const add_ = { blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, transparent: true, toneMapped: false, side: THREE.DoubleSide };
const rnd = (a, b) => a + Math.random() * (b - a);
const frac = (x) => x - Math.floor(x);
function loopPos(d) {
  d = ((d % RLEN) + RLEN) % RLEN; const k = Math.floor(d / RSEG), e = d - k * RSEG; let p, t;
  if (e < RLS) { p = [RA, -(RA - RC) + e]; t = [0, 1]; }
  else { const a = (e - RLS) / RC; p = [RA - RC + RC * Math.cos(a), RA - RC + RC * Math.sin(a)]; t = [-Math.sin(a), Math.cos(a)]; }
  const c = Math.cos(k * Math.PI / 2), s = Math.sin(k * Math.PI / 2);
  return [c * p[0] - s * p[1], s * p[0] + c * p[1], c * t[0] - s * t[1], s * t[0] + c * t[1]];
}
const bandOf = (r) => Math.min(SPEC_N - 2, 1 + Math.floor(r / 44 * 42));
const inPlaza = (x, y) => { const a = Math.abs(x), b = Math.abs(y); return Math.max(a, b) < 11.1 && !(a > 6.9 && b > 6.9); };

// a convex side profile (x forward, z up) extruded across y0..y1, flat shaded, outward normals
function prism(G, prof, y0, y1, part) {
  const n = prof.length, cx = prof.reduce((s, p) => s + p[0], 0) / n, cz = prof.reduce((s, p) => s + p[1], 0) / n;
  for (const [y, s] of [[y0, -1], [y1, 1]]) {
    const b = G.P.length / 3;
    for (const [x, z] of prof) { G.P.push(x, y, z); G.N.push(0, s, 0); G.A.push(part); }
    for (let i = 1; i < n - 1; i++) G.I.push(b, b + i, b + i + 1);
  }
  for (let i = 0; i < n; i++) {
    const [x0, z0] = prof[i], [x1, z1] = prof[(i + 1) % n]; let nx = z1 - z0, nz = -(x1 - x0); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    if (nx * ((x0 + x1) / 2 - cx) + nz * ((z0 + z1) / 2 - cz) < 0) { nx = -nx; nz = -nz; }
    const b = G.P.length / 3;
    G.P.push(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y1, z0);
    for (let k = 0; k < 4; k++) { G.N.push(nx, 0, nz); G.A.push(part); }
    G.I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
}
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
function meshGeo(G, inst) {
  const g = inst ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(G.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(G.N, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(G.A, 1)); g.setIndex(G.I); return g;
}
const iattr = (g, name, arr, n) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(arr), n));

export class NeonCity extends World {
  static ownDrop = true;   // stages its own drop flash: the director's global drop flash is kept light
  static title = 'NEON CITY'; static flavors = { psy: .7, techno: 1.6, peak: 1.3 }; static calm = 0.35;
  constructor(s) {
    super(s);
    const U = this.U = {
      uT: { value: 0 }, uMaster: { value: 1 }, uEq: { value: .4 }, uRise: { value: 0 }, uBreath: { value: 0 }, uSuck: { value: 0 },
      uKickR: { value: 999 }, uKickA: { value: 0 }, uKickT: { value: 99 }, uShockR: { value: 999 }, uShockA: { value: 0 }, uDrop: { value: 0 }, uLit: { value: .3 },
      uEdge: { value: .7 }, uHat: { value: 0 }, uHatN: { value: 0 }, uFlip: { value: 0 }, uFlipT: { value: 1 }, uSnare: { value: 0 },
      uTrav: { value: 0 }, uBass: { value: 0 }, uSat: { value: 0 }, uRain: { value: 0 }, uBd: { value: 0 }, uPx: { value: 900 },
      uTrail: { value: 1.5 }, uTrainA: { value: 0 }, uTrainB: { value: RLEN / 2 }, uTraf: { value: 1 }, uLamp: { value: 1 }, uSun: { value: 1 },
      uFly: { value: 0 }, uDroneT: { value: 0 }, uDroneC: { value: 0 },
      uSpec: { value: new Float32Array(SPEC_N).fill(.3) }, uPc: { value: new THREE.Vector3() },
      uC0: { value: new THREE.Color(0, 1, 1) }, uC1: { value: new THREE.Color(1, 0, 1) }, uC2: { value: new THREE.Color(.4, .2, 1) },
      uDir: { value: Array.from({ length: NSL }, () => new THREE.Vector4(0, 0, 1, 0)) },
    };
    this.addM = (geo, v, f, kind, opaque, order, defines) => {
      const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: v, fragmentShader: f, defines: defines || {}, ...(opaque ? { toneMapped: false } : add_) });
      const o = kind === 'pts' ? new THREE.Points(geo, m) : kind === 'lines' ? new THREE.LineSegments(geo, m) : new THREE.Mesh(geo, m);
      o.frustumCulled = false; o.renderOrder = order || 0; this.group.add(o); return o;
    };
    this.build();
    this.specS = new Float32Array(SPEC_N); this.specA = new Float32Array(SPEC_N); this.specM = new Float32Array(SPEC_N).fill(.2);
    this.kk = 0; this.sn = 0; this.hh = 0; this.tKick = -99; this.kAmp = 0; this.tDrop = -99; this.tFlip = -99; this.dropSeen = -999;
    this.lastNow = null; this.lastB = null; this.e = 0; this.bassS = 0; this.buildS = 0; this.bdS = 0; this.hype = 0;
    this.lit = .3; this.edge = .7; this.rain = 0; this.traf = 1; this.lamp = 1; this.slI = new Float32Array(NSL);
    this.slPh = Array.from({ length: NSL }, () => Math.random() * TAU);
  }

  // test helper: [x, y, tx, ty, z] of a train car's middle
  trainPos(tr = 0, car = 0) {
    const dirT = tr ? -1 : 1, hd = tr ? this.U.uTrainB.value : this.U.uTrainA.value, L = loopPos(hd - dirT * (car * (CARL + CARG) + CARL / 2));
    const s = tr ? -.55 : .55;
    return [L[0] - L[3] * s, L[1] + L[2] * s, dirT * L[2], dirT * L[3], RZ + .6];
  }

  // ---------------------------------------------------------------------------------------------- the city
  build() {
    const NB = { p: [], h: [], e: [] }, FB = { p: [], h: [], e: [] }, tops = [], tanks = [], holos = [], vents = [];
    const LT = { p: [], t: [], a: [], b: [] };
    const light = (p, t, a = [0, 0, 0, 0], b = [0, 0, 0, 0]) => { LT.p.push(...p); LT.t.push(...t); LT.a.push(...a); LT.b.push(...b); };
    const box = (L, x, y, w, d, z0, h, seed, kind, band, anchor = 0, mode = 0, taper = 1) => { L.p.push(x, y, w, d); L.h.push(z0, h, seed, kind); L.e.push(band, anchor, mode, taper); };
    // a building: tiers with setbacks + cornices, fins, balconies, crown, roof plant, masts, helipad, tank, holo sign
    const building = (L, x, y, w, d, h, kind, far = false) => {
      const seed = Math.random(), band = bandOf(Math.hypot(x, y)), FH = .7 + .15 * frac(seed * 7.31);
      let tiers = h > 22 ? 3 : h > 12 && Math.random() < .65 ? 2 : 1; if (kind === 3) tiers = Math.min(tiers, 2);
      const fins = !far && kind === 0 && Math.random() < .4, crown = h > 14 && Math.random() < .35 && kind !== 2;
      let z = 0, ww = w, dd = d, rest = h;
      for (let k = 0; k < tiers; k++) {
        const last = k === tiers - 1, hh = last ? rest : rest * rnd(.5, .7);
        box(L, x, y, ww, dd, z, hh, seed, kind + (last && !crown ? .5 : 0), band);
        if (!far) {
          if (hh > 1.5) box(L, x, y, ww + .14, dd + .14, z + hh - .09, .1, seed, 10, band);                 // cornice
          if (fins && k === 0) {
            const nfx = Math.min(3, Math.floor(dd / 1.1)), nfy = Math.min(3, Math.floor(ww / 1.1)), z0 = 1.15, fh = hh - 1.35;
            for (let i = 0; i < nfx; i++) { const o = -dd / 2 + (i + .5) * dd / nfx; for (const s of [-1, 1]) box(L, x + s * (ww / 2 + .06), y + o, .12, .045, z0, fh, seed, 11, band); }
            for (let i = 0; i < nfy; i++) { const o = -ww / 2 + (i + .5) * ww / nfy; for (const s of [-1, 1]) box(L, x + o, y + s * (dd / 2 + .06), .045, .12, z0, fh, seed, 11, band); }
          }
          if (kind === 3 && k === 0) { let nb = 0; for (let f = 2 * FH; f < hh - .6 && nb < 12; f += 2 * FH, nb++) box(L, x, y, ww + .3, dd + .3, f - .03, .045, seed, 12, band); }
        }
        z += hh; rest -= hh; if (!last) { ww *= rnd(.62, .8); dd *= rnd(.62, .8); }
      }
      let top = h;
      if (crown) { const ch = rnd(1.5, 3.5); box(L, x, y, ww * .92, dd * .92, h, ch, seed, 5.5, band, 0, 0, rnd(.15, .45)); top = h + ch; }
      if (far) {
        if (top > 14 && Math.random() < .5) light([0, 0, 0], [1, 0, Math.random(), .3], [x, y, top, band], [.3, Math.random(), 0, 0]);
        return { x, y, top, band, w: ww, d: dd };
      }
      // roof
      let used = [];
      const free = (ox, oy, r) => used.every(([ux, uy, ur]) => Math.hypot(ux - ox, uy - oy) > ur + r);
      if (!crown && h > 17 && Math.min(ww, dd) > 2.1 && Math.random() < .35) {                           // helipad
        const s = Math.min(ww, dd) * .72; box(L, x, y, s, s, 0, .08, seed, 15, band, h, 1); used.push([0, 0, s * .6]);
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) light([0, 0, 0], [1, 1, Math.random(), .22], [x + sx * s * .5, y + sy * s * .5, h, band], [.12, (sx + 2 * sy) * .25 + .5, 0, 0]);
      }
      if (!crown) {
        const nm = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < nm; i++) {
          const mw = rnd(.35, Math.min(1.2, ww * .4)), md = rnd(.35, Math.min(1.2, dd * .4)), ox = rnd(-1, 1) * (ww / 2 - mw / 2 - .15), oy = rnd(-1, 1) * (dd / 2 - md / 2 - .15);
          if (!free(ox, oy, Math.max(mw, md) * .6)) continue;
          box(L, x + ox, y + oy, mw, md, 0, rnd(.2, .7), seed, 13, band, h, 1); used.push([ox, oy, Math.max(mw, md) * .6]);
        }
        if ((kind === 3 || h < 14) && Math.random() < .5) {                                                // water tank on legs
          const tr = rnd(.22, .34), ox = rnd(-1, 1) * (ww / 2 - tr - .15), oy = rnd(-1, 1) * (dd / 2 - tr - .15);
          if (free(ox, oy, tr)) {
            const lg = rnd(.2, .35); tanks.push(x + ox, y + oy, h, band, tr, rnd(.45, .7), Math.random(), lg); used.push([ox, oy, tr]);
            for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(L, x + ox + sx * tr * .6, y + oy + sy * tr * .6, .035, .035, 0, lg + .02, seed, 20, band, h, 1);
          }
        }
        if (Math.random() < .3) vents.push([x + rnd(-.3, .3) * ww, y + rnd(-.3, .3) * dd, h, band, 1]);
      }
      if (top > 13 || crown) {                                                                            // antenna masts
        const n = crown ? 1 : Math.random() < .35 ? 2 : 1;
        for (let k = 0; k < n; k++) {
          const ox = n > 1 ? (k ? .3 : -.3) * ww : 0, oy = n > 1 ? rnd(-.2, .2) * dd : 0, len = (crown ? rnd(2, 5) : rnd(1.2, 4)) * (k ? .6 : 1);
          if (!crown && !free(ox, oy, .1)) continue;
          box(L, x + ox, y + oy, .07, .07, 0, len, seed, 14, band, top, 1);
          light([0, 0, 0], [1, 0, Math.random(), .35], [x + ox, y + oy, top, band], [len + .05, Math.random(), 0, 0]);
        }
      }
      if (!crown && h > 7 && h < 19 && Math.random() < .13 && ww > 1.6) {                                 // rooftop holo billboard on struts
        const ang = Math.abs(x) > Math.abs(y) ? Math.PI / 2 : 0, bw = (ang ? dd : ww) * .9, bh = rnd(1, 1.8);
        holos.push(x, y, .45, band, bw, bh, ang, 1, Math.random(), h, 1, 0);
        for (const s of [-.35, .35]) { const ox = ang ? 0 : s * bw, oy = ang ? s * bw : 0; box(L, x + ox, y + oy, .06, .06, 0, .5 + bh * .3, seed, 20, band, h, 1); }
      }
      return { x, y, top, band, w: ww, d: dd, seed };
    };
    const blades = (x, y, w, d, band) => {                                                               // vertical glyph blades on a facade
      if (Math.random() > .45) return;
      const f = Math.floor(Math.random() * 4), bh = rnd(1.2, 2.6), bw = rnd(.32, .45), z0 = rnd(1.2, 2.2), o = rnd(-.3, .3);
      const px = f === 0 ? x + w / 2 + bw / 2 + .02 : f === 1 ? x - w / 2 - bw / 2 - .02 : x + o * w, py = f === 2 ? y + d / 2 + bw / 2 + .02 : f === 3 ? y - d / 2 - bw / 2 - .02 : y + o * d;
      holos.push(px, py, z0, band, bw, bh, f < 2 ? 0 : Math.PI / 2, 0, Math.random(), 0, 0, 0);
    };
    // blocks round the plaza
    for (let i = 0; i < NBK; i++) for (let j = 0; j < NBK; j++) {
      const cx = -HALF + PITCH * (i + .5), cy = -HALF + PITCH * (j + .5), r = Math.hypot(cx, cy);
      if (r < PLAZA) continue;
      box(NB, cx, cy, PITCH - 1.8, PITCH - 1.8, 0, .06, Math.random(), 16, 0, 0, 2);                       // sidewalk + curb
      const hb = 2.5 + 30 * Math.exp(-(((r - 6) / 15) ** 2)), corner = Math.abs(Math.abs(cx) - 9) < .1 && Math.abs(Math.abs(cy) - 9) < .1;
      if (corner) { tops.push(building(NB, cx, cy, 2.5, 2.5, 26 + rnd(0, 6), 1)); continue; }               // the 4 EQ towers
      const split = Math.random(), lots = [], B = 3.1;
      if (split < .35) lots.push([cx, cy, B, B, 1]);
      else if (split < .7) { const a = rnd(.38, .62) * B, hz = Math.random() < .5, b = B - a;
        if (hz) lots.push([cx - B / 2 + a / 2, cy, a - .2, B, .9], [cx + B / 2 - b / 2, cy, b - .2, B, .9]);
        else lots.push([cx, cy - B / 2 + a / 2, B, a - .2, .9], [cx, cy + B / 2 - b / 2, B, b - .2, .9]); }
      else for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) lots.push([cx + sx * B / 4, cy + sy * B / 4, B / 2 - .2, B / 2 - .2, .7]);
      for (const [x, y, w, d, hm] of lots) {
        const h = Math.max(1.8, hb * hm * rnd(.45, 1.25));
        const kind = h > 6 && h < 20 && Math.random() < .14 ? 2 : h < 16 && Math.random() < .4 ? 3 : 0;
        tops.push(building(NB, x, y, w, d, h, kind)); blades(x, y, w, d, bandOf(Math.hypot(x, y)));
      }
      if (Math.random() < .35) vents.push([cx + (Math.random() < .5 ? -1 : 1) * 3, cy + rnd(-1.5, 1.5), 0, 0, 0]);   // street manholes
    }
    // the spire in the middle of the plaza: an equalizer monolith with corner fins and a lit crown
    const spire = building(NB, 0, 0, 3.4, 3.4, 36, 1); tops.push(spire);
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(NB, sx * 1.72, sy * 1.72, .22, .22, 0, 20, spire.seed, 11, spire.band);
    this.nNear = NB.h.length / 4;
    // street lamps (pole + arm / head) along every street, one per block side
    for (let ax = 0; ax < 2; ax++) for (let k = -6; k <= 6; k++) for (let i = 0; i < NBK; i++) for (const sd of [-1, 1]) {
      const st = 6 * k, al = -33 + 6 * i, hp = st + sd * .75, pp = st + sd * 1.12;
      if (Math.abs(hp) > 36.5 || Math.abs(pp) > HALF) continue;
      const P = (a, b) => (ax ? [b, a] : [a, b]);
      if (inPlaza(...P(al, hp))) continue;
      const [px, py] = P(al, pp), [hx, hy] = P(al, (hp + pp) / 2 - sd * .05);
      box(NB, px, py, .06, .06, 0, 1.18, 0, 17, 0, 0, 2);
      box(NB, hx, hy, ax ? .45 : .14, ax ? .14 : .45, 1.12, .06, 0, 18, 0, 0, 2);
      const [lx, ly] = P(al, hp); light([lx, ly, 1.1], [0, 0, Math.random(), .55]);
    }
    // viaduct pillars (between the intersections)
    for (let d = 0; d < RLEN; d += 4.5) {
      const L = loopPos(d), along = Math.abs(L[2]) > .99 ? L[0] : L[1];
      if (Math.abs(along - Math.round(along / 6) * 6) < 1.3) continue;
      box(NB, L[0], L[1], .3, .3, 0, RZ - .6, .5, 19, 0, 0, 2);
      if (Math.abs(L[2]) > .99) box(NB, L[0], L[1], .5, 2.4, RZ - .75, .3, .5, 19, 0, 0, 2);
      else if (Math.abs(L[3]) > .99) box(NB, L[0], L[1], 2.4, .5, RZ - .75, .3, .5, 19, 0, 0, 2);
    }
    // far skyline ring (hidden when this world is a small satellite)
    for (let x = -120; x <= 120; x += 7) for (let y = -120; y <= 120; y += 7) {
      const px = x + rnd(-2, 2), py = y + rnd(-2, 2), r = Math.hypot(px, py);
      if (Math.max(Math.abs(px), Math.abs(py)) < HALF + 12 || r > 125 || Math.random() < .3) continue;
      building(FB, px, py, rnd(2.5, 5), rnd(2.5, 5), rnd(3, 16) * (1 + 1.2 * Math.exp(-(((r - 60) / 25) ** 2))), Math.random() < .3 ? 3 : 0, true);
    }
    const boxGeo = () => {
      const P = [], Fc = [], I = [];
      const faces = [[[.5, -.5, 0], [.5, .5, 0], [.5, .5, 1], [.5, -.5, 1]], [[-.5, .5, 0], [-.5, -.5, 0], [-.5, -.5, 1], [-.5, .5, 1]],
        [[.5, .5, 0], [-.5, .5, 0], [-.5, .5, 1], [.5, .5, 1]], [[-.5, -.5, 0], [.5, -.5, 0], [.5, -.5, 1], [-.5, -.5, 1]],
        [[-.5, -.5, 1], [.5, -.5, 1], [.5, .5, 1], [-.5, .5, 1]], [[-.5, .5, 0], [.5, .5, 0], [.5, -.5, 0], [-.5, -.5, 0]]];
      faces.forEach((f, k) => { for (let v = 0; v < 4; v++) { P.push(...f[v]); Fc.push(k); } I.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3); });
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aFace', new THREE.Float32BufferAttribute(Fc, 1)); g.setIndex(I);
      return g;
    };
    const mkBoxes = (L, order) => {                    // instances sorted centre-out: mostly front-to-back from the inside views
      const n = L.h.length / 4, ix = [...Array(n).keys()].sort((a, b) => Math.hypot(L.p[a * 4], L.p[a * 4 + 1]) - Math.hypot(L.p[b * 4], L.p[b * 4 + 1]));
      const pick = (A) => ix.flatMap((i) => A.slice(i * 4, i * 4 + 4));
      const g = boxGeo(); iattr(g, 'aP', pick(L.p), 4); iattr(g, 'aH', pick(L.h), 4); iattr(g, 'aE', pick(L.e), 4); g.instanceCount = n;
      return this.addM(g, BOX_V, BOX_F, 'mesh', true, order);
    };
    mkBoxes(NB, 0); this.far = mkBoxes(FB, 1);
    // ground: the city + the grid to the horizon
    this.addM(new THREE.PlaneGeometry(320, 320, 1, 1), GROUND_V, GROUND_F, 'mesh', true, 1);
    // sky + stars
    const sky = new THREE.CylinderGeometry(190, 190, 90, 128, 1, true); sky.rotateX(Math.PI / 2); sky.translate(0, 0, 45 - 1);
    this.sky = this.addM(sky, SKY_V, SKY_F, 'mesh', false, 1); this.sky.material.side = THREE.BackSide;
    const sp = new Float32Array(NSTAR * 3), sr = new Float32Array(NSTAR);
    for (let i = 0; i < NSTAR; i++) { const a = Math.random() * TAU, e = rnd(.25, 1.4), R = 180; sp.set([Math.cos(a) * Math.cos(e) * R, Math.sin(a) * Math.cos(e) * R, Math.sin(e) * R * .6], i * 3); sr[i] = Math.random(); }
    const gs = new THREE.BufferGeometry(); gs.setAttribute('position', new THREE.BufferAttribute(sp, 3)); gs.setAttribute('aR', new THREE.BufferAttribute(sr, 1));
    this.stars = this.addM(gs, STAR_V, PT_F, 'pts', false, 1);
    // cars: one lane each way on every street, no overtaking (one speed per lane, spaced)
    { const C = [], E = [];
      for (let ax = 0; ax < 2; ax++) for (let k = 0; k <= NBK; k++) {
        const st = -HALF + PITCH * k;
        for (const lane of [.42, -.42]) {
          const spd = rnd(.8, 1.2), n = Math.round(rnd(7, 10) * (Math.abs(st) < 20 ? 1.3 : 1)), Ltot = 2 * HALF + 4;
          const ph0 = Math.random() * Ltot;
          for (let c = 0; c < n; c++) {
            const ph = ph0 + (c + rnd(-.3, .3)) * Ltot / n;
            const sc = Math.random() < .12 ? rnd(1.25, 1.45) : rnd(.92, 1.08), pr = Math.random();
            C.push(ax, st, lane, ph % Ltot); E.push(spd, Math.random(), sc, pr < .55 ? 0 : pr < .75 ? 1 : pr < .9 ? 2 : 3);
          }
        }
      }
      const G = { P: [], N: [], A: [], I: [] };
      prism(G, [[-.41, .03], [.40, .03], [.425, .06], [.432, .1], [.42, .135], [.38, .158], [.12, .172], [-.30, .17], [-.40, .155], [-.43, .12], [-.425, .06]], -.17, .17, 0);
      prism(G, [[-.31, .165], [.14, .165], [.08, .215], [.02, .258], [-.06, .272], [-.2, .27], [-.27, .235]], -.145, .145, 1);
      prism(G, [[-.36, .02], [-.36, .045], [.36, .045], [.36, .02]], -.172, .172, 2);
      const g = meshGeo(G, true); iattr(g, 'aC', C, 4); iattr(g, 'aD', E, 4); g.instanceCount = C.length / 4;
      this.addM(g, CAR_V, CAR_F, 'mesh', true, 0).material.side = THREE.DoubleSide;
      const Pq = [], Aq = [], Iq = [];
      for (let part = 0; part < 9; part++) { const b = Pq.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { Pq.push(0, 0, 0); Aq.push(part, x, y); } Iq.push(b, b + 1, b + 2, b, b + 2, b + 3); }
      const gl = new THREE.InstancedBufferGeometry(); gl.setAttribute('position', new THREE.Float32BufferAttribute(Pq, 3)); gl.setAttribute('aQ', new THREE.Float32BufferAttribute(Aq, 3)); gl.setIndex(Iq);
      iattr(gl, 'aC', C, 4); iattr(gl, 'aD', E, 4); gl.instanceCount = C.length / 4;
      this.addM(gl, CARL_V, CARL_F, 'mesh', false, 2);
      this.nCars = C.length / 4;
    }
    // searchlights from the tallest towers (spread out)
    { const cand = tops.filter((t) => t !== spire).sort((a, b) => b.top - a.top), pick = [spire];
      for (const t of cand) { if (pick.length >= NSL) break; if (pick.every((q) => Math.hypot(q.x - t.x, q.y - t.y) > 9)) pick.push(t); }
      while (pick.length < NSL) pick.push(cand[pick.length]);
      this.slBase = pick.map((t) => [t.x, t.y, t.top]);
      const AP = [], AS = [], I = [];
      pick.forEach((t, k) => { for (const [sd, en] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { AP.push(t.x, t.y, t.top, t.band); AS.push(sd, en, k); } const o = k * 4; I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(AS.length), 3));
      g.setAttribute('aP', new THREE.Float32BufferAttribute(AP, 4)); g.setAttribute('aS', new THREE.Float32BufferAttribute(AS, 3)); g.setIndex(I);
      this.addM(g, SL_V, SL_F, 'mesh', false, 4);
    }
    // the viaduct: box girder with rails and LED edges, extruded along the loop
    { const prof = [[-1.2, -.45], [-1.2, 0], [-.69, 0], [-.69, .06], [-.41, .06], [-.41, 0], [.41, 0], [.41, .06], [.69, .06], [.69, 0], [1.2, 0], [1.2, -.45]];
      const P = [], N = [], D = [], I = [], st = .5, ne = prof.length;
      for (let d = 0; d < RLEN - 1e-6; d += st) for (let e = 0; e < ne; e++) {
        const [y0, z0] = prof[e], [y1, z1] = prof[(e + 1) % ne]; let ny = z1 - z0, nz = -(y1 - y0); const l = Math.hypot(ny, nz); ny /= l; nz /= l;
        if (ny * (y0 + y1) / 2 + nz * ((z0 + z1) / 2 + .2) < 0) { ny = -ny; nz = -nz; }
        const b = P.length / 3;
        for (const [dd, y, z] of [[d, y0, z0], [d, y1, z1], [d + st, y1, z1], [d + st, y0, z0]]) { P.push(0, 0, 0); N.push(0, ny, nz); D.push(dd, y, z); }
        I.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 3)); g.setIndex(I);
      this.addM(g, GUIDE_V, GUIDE_F, 'mesh', true, 0).material.side = THREE.DoubleSide;
    }
    // the trains: superellipse section, rings along the car (bent along the loop in the shader), end caps
    { const NS = 20, NR = 16, P = [], N = [], I = [];
      const sec = (k) => { const a = TAU * k / NS, c = Math.cos(a), s = Math.sin(a), e = .35;
        const y = .47 * Math.sign(c) * Math.abs(c) ** e, z = .43 + .41 * Math.sign(s) * Math.abs(s) ** e;
        const ny = Math.sign(c) * Math.abs(c) ** (2 - e) / .47, nz = Math.sign(s) * Math.abs(s) ** (2 - e) / .41, l = Math.hypot(ny, nz) || 1; return [y, z, ny / l, nz / l]; };
      for (let i = 0; i <= NR; i++) { const x = CARL * (i / NR) ** 1; for (let k = 0; k < NS; k++) { const [y, z, ny, nz] = sec(k); P.push(x, y, z); N.push(0, ny, nz); } }
      for (let i = 0; i < NR; i++) for (let k = 0; k < NS; k++) { const a = i * NS + k, b = i * NS + (k + 1) % NS; I.push(a, b, b + NS, a, b + NS, a + NS); }
      for (const [x, nx] of [[0, -1], [CARL, 1]]) { const c0 = P.length / 3; P.push(x, 0, .43); N.push(nx, 0, 0);
        for (let k = 0; k < NS; k++) { const [y, z] = sec(k); P.push(x, y * .999, z); N.push(nx, 0, 0); }
        for (let k = 0; k < NS; k++) I.push(c0, c0 + 1 + k, c0 + 1 + (k + 1) % NS); }
      const K = [];
      for (let tr = 0; tr < 2; tr++) for (let c = 0; c < NTC; c++) K.push(tr, c, c === 0 ? 1 : 0, c === NTC - 1 ? 1 : 0);
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
      iattr(g, 'aK', K, 4); g.instanceCount = K.length / 4;
      this.addM(g, TRAIN_V, TRAIN_F, 'mesh', true, 0).material.side = THREE.DoubleSide;
      for (let tr = 0; tr < 2; tr++) for (const sub of [0, 1]) for (const sd of [-1, 1]) light([0, 0, 0], [4, sub, 0, .5], [tr, sd, 0, 0]);
    }
    // water tanks (lathe: staves + conical roof)
    { const NSg = 14, prof = [[.0, -.001], [1, 0], [1, 1], [1.06, 1.02], [0, 1.4]], P = [], N = [], I = [];
      for (let e = 0; e < prof.length - 1; e++) {
        const [r0, z0] = prof[e], [r1, z1] = prof[e + 1]; let nr = z1 - z0, nz = -(r1 - r0); const l = Math.hypot(nr, nz); nr /= l; nz /= l; if (nr * (r0 + r1) / 2 + nz * ((z0 + z1) / 2 - .5) < 0) { nr = -nr; nz = -nz; }
        if (e === 0) { nr = 0; nz = -1; }
        const b = P.length / 3;
        for (let k = 0; k <= NSg; k++) { const a = TAU * k / NSg, c = Math.cos(a), s = Math.sin(a); P.push(r0 * c, r0 * s, z0, r1 * c, r1 * s, z1); N.push(nr * c, nr * s, nz, nr * c, nr * s, nz); }
        for (let k = 0; k < NSg; k++) { const a = b + k * 2; I.push(a, a + 2, a + 3, a, a + 3, a + 1); }
      }
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
      const A = [], B = []; for (let i = 0; i < tanks.length; i += 8) { A.push(...tanks.slice(i, i + 4)); B.push(...tanks.slice(i + 4, i + 8)); }
      iattr(g, 'aA', A, 4); iattr(g, 'aB', B, 4); g.instanceCount = A.length / 4;
      this.addM(g, TANK_V, TANK_F, 'mesh', true, 0).material.side = THREE.DoubleSide;
      this.nTanks = A.length / 4;
    }
    // flying vehicles on sky lanes over the streets (x lanes at 9 / 17 m, y lanes at 13 / 21 m) + their lights
    { const A = [], B = [];
      for (let ax = 0; ax < 2; ax++) for (const st of [-30, -18, -6, 6, 18, 30]) for (let j = 0; j < 2; j++) {
        const alt = (ax ? 13 : 9) + 8 * j, dir = j ? -1 : 1, spd = rnd(.85, 1.2), n = 2;
        for (let c = 0; c < n; c++) { A.push(ax, st, alt, rnd(0, 170)); B.push(dir, spd, Math.random(), 0); }
      }
      const G = { P: [], N: [], A: [], I: [] };
      prism(G, [[-.52, .03], [.30, .02], [.50, .045], [.58, .075], [.50, .105], [.30, .125], [-.40, .135], [-.54, .11], [-.57, .07]], -.19, .19, 0);
      prism(G, [[-.2, .12], [.28, .12], [.18, .17], [.06, .205], [-.08, .21], [-.18, .18]], -.11, .11, 1);
      prism(G, [[-.48, .0], [.05, .0], [.1, .04], [.05, .08], [-.48, .08]], .2, .3, 2);
      prism(G, [[-.48, .0], [.05, .0], [.1, .04], [.05, .08], [-.48, .08]], -.3, -.2, 2);
      const g = meshGeo(G, true); iattr(g, 'aA', A, 4); iattr(g, 'aB', B, 4); g.instanceCount = A.length / 4;
      this.flyers = this.addM(g, CRAFT_V, CRAFT_F, 'mesh', true, 0); this.flyers.material.side = THREE.DoubleSide;
      for (let i = 0; i < A.length; i += 4) {
        const a = A.slice(i, i + 4), b = B.slice(i, i + 4);
        for (const s of [-1, 1]) { light([.57, s * .12, .08], [2, 0, b[2], .3], a, b); light([-.57, s * .1, .08], [2, 1, b[2], .22], a, b); }
        for (const s of [-1, 1]) light([0, s * .32, .05], [2, 2, b[2], .2], a, b);
        light([0, 0, -.04], [2, 3, b[2], .7], a, b);
      }
      this.nFly = A.length / 4;
    }
    // quadcopter drones: a swarm round the spire + a few high wide circles
    { const A = [];
      for (let i = 0; i < 64; i++) { const hi = i >= 48; A.push(hi ? rnd(12, 40) : rnd(3.4, 7.2), hi ? rnd(36, 46) : rnd(9, 33), Math.random(), (Math.random() < .5 ? -1 : 1) * rnd(.6, 1.4) * (hi ? .35 : 1)); }
      const G = { P: [], N: [], A: [], I: [] };
      prism(G, rect(-.08, -.03, .08, .03), -.08, .08, 0);
      prism(G, rect(-.2, -.008, .2, .008), -.015, .015, 0);
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) prism(G, rect(sx * .2 - .07, .01, sx * .2 + .07, .02), sy * .2 - .07, sy * .2 + .07, 1);
      // rotate the arm cross: second arm along y
      prism(G, rect(-.015, -.008, .015, .008), -.2, .2, 0);
      const g = meshGeo(G, true); iattr(g, 'aA', A, 4); iattr(g, 'aB', A.map(() => Math.random()), 4); g.instanceCount = A.length / 4;
      this.drones = this.addM(g, CRAFT_V, CRAFT_F, 'mesh', true, 0, { DRONE: 1 }); this.drones.material.side = THREE.DoubleSide;
      for (let i = 0; i < A.length; i += 4) { const a = A.slice(i, i + 4); light([0, 0, .04], [3, 0, Math.random(), .28], a); light([0, 0, -.04], [3, 1, Math.random(), .14], a); }
    }
    // holo signs
    { const P = [-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      const AP = [], AR = [], AS = [];
      for (let i = 0; i < holos.length; i += 12) { AP.push(...holos.slice(i, i + 4)); AR.push(...holos.slice(i + 4, i + 8)); AS.push(...holos.slice(i + 8, i + 12)); }
      iattr(g, 'aP', AP, 4); iattr(g, 'aR', AR, 4); iattr(g, 'aS', AS, 4); g.instanceCount = AP.length / 4;
      this.addM(g, HOLO_V, HOLO_F, 'mesh', false, 3);
      this.nHolo = AP.length / 4;
    }
    // steam vents (street manholes + roofs), 8 puffs each
    { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      const V = [], W = [];
      for (const [x, y, z, b, mode] of vents) { const sd = Math.random(); for (let k = 0; k < 8; k++) { V.push(x, y, z, b); W.push(k / 8 + rnd(-.03, .03), rnd(.35, .55), mode, sd); } }
      iattr(g, 'aV', V, 4); iattr(g, 'aW', W, 4); g.instanceCount = V.length / 4;
      this.addM(g, STEAM_V, STEAM_F, 'mesh', false, 3);
      this.nVents = vents.length;
    }
    // all point lights in one draw
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(LT.p, 3));
      g.setAttribute('aT', new THREE.Float32BufferAttribute(LT.t, 4)); g.setAttribute('aA', new THREE.Float32BufferAttribute(LT.a, 4)); g.setAttribute('aB', new THREE.Float32BufferAttribute(LT.b, 4));
      this.addM(g, LIGHT_V, PT_F, 'pts', false, 3);
      this.nLights = LT.p.length / 3;
    }
    // rain around the viewer
    { const R = new Float32Array(NRAIN * 8);
      for (let i = 0; i < NRAIN; i++) { const x = rnd(-14, 14), y = rnd(-14, 14), ph = Math.random(); R.set([x, y, ph, 0, x, y, ph, 1], i * 8); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(NRAIN * 6), 3)); g.setAttribute('aR', new THREE.BufferAttribute(R, 4));
      this.rainObj = this.addM(g, RAIN_V, LINE_F, 'lines', false, 3);
    }
    this.stats = { boxes: this.nNear, far: FB.h.length / 4, cars: this.nCars, tanks: this.nTanks, holo: this.nHolo, vents: this.nVents, lights: this.nLights, flyers: this.nFly, draws: this.group.children.length };
  }

  setMaster(m) { super.setMaster(m); this.U.uMaster.value = m; }
  update(F, D, now) {
    const U = this.U, B = D.B, dt = this.lastNow === null ? 1 / 60 : clamp(now - this.lastNow, 0, .1); this.lastNow = now;
    const dB = this.lastB === null ? 0 : clamp(B - this.lastB, 0, 1); this.lastB = B;
    const g = (tau) => 1 - Math.exp(-dt / tau), bd = F.state === 'breakdown', L = D.pal.list(now);
    const mode = NV !== null ? +NV % 4 : this.variant % 4, sat = this.group.scale.x < .97;
    this.e += (F.energy - this.e) * g(.4); this.bassS += ((F.bass || 0) - this.bassS) * g(.12);
    this.buildS += ((F.state === 'build' ? F.build : 0) - this.buildS) * g(F.state === 'build' ? .4 : .25);
    this.bdS += ((bd ? 1 : 0) - this.bdS) * g(1.2);
    // drop: the biggest moment
    const lastDrop = D.CH ? D.CH.lastDropB : -999, ed = B - lastDrop;
    this.hype = ed >= 0 && ed < 32 ? Math.exp(-ed / 10) : 0;
    if (lastDrop > this.dropSeen && ed >= 0 && ed < 1) { this.dropSeen = lastDrop; this.tDrop = now; }
    const td = now - this.tDrop;
    // spectrum -> skyline EQ (auto-gained per band, fast attack)
    for (let b = 0; b < SPEC_N; b++) {
      const v = F.spectrum[b] || 0; this.specM[b] = Math.max(v, this.specM[b] * Math.exp(-dt / 4), .04);
      this.specA[b] += (v - this.specA[b]) * g(2.5);
      const fl = .7 * this.specA[b], x = clamp((v - fl) / Math.max(this.specM[b] - fl, .03)) * .85 + .15 * clamp(v / this.specM[b]);
      this.specS[b] += (x - this.specS[b]) * (x > this.specS[b] ? g(.03) : g(.16));
      U.uSpec.value[b] = this.specS[b] * (bd ? .5 : 1);
    }
    // hits
    if (F.kick_env > .55 && this.kk <= .55) { this.tKick = now; this.kAmp = (.5 + .6 * clamp(F.kick_env)) * (bd ? .45 : 1); }
    this.kk = F.kick_env;
    if (F.snare_env > .5 && this.sn <= .5) { this.tFlip = now; U.uFlip.value++; }
    this.sn = F.snare_env;
    if (F.hat_env > .45 && this.hh <= .45) U.uHatN.value = (U.uHatN.value + 1) % 997;
    this.hh = F.hat_env;
    const tk = now - this.tKick;
    U.uKickR.value = tk * 62; U.uKickA.value = this.kAmp * Math.exp(-tk * 1.6); U.uKickT.value = tk;
    U.uShockR.value = td * 34; U.uShockA.value = td >= 0 && td < 6 ? Math.exp(-td * 1.3) : 0;
    U.uDrop.value = td >= 0 && td < 2 ? Math.exp(-td * 4.5) : 0;
    U.uFlipT.value = clamp((now - this.tFlip) / .2); U.uSnare.value = clamp(F.snare_env) * (bd ? .3 : 1);
    U.uHat.value = clamp(F.hat_env * 1.3) * (bd ? .4 : 1);
    // levels / sections
    const litT = bd ? .05 : .2 + .25 * this.e + .3 * this.buildS + .4 * this.hype;
    this.lit += (litT - this.lit) * g(bd ? 1.5 : .35);
    const edgeT = (bd ? .22 : .5 + .4 * this.e + .5 * this.buildS + .8 * this.hype) + .35 * F.kick_env * (bd ? .3 : 1);
    this.edge += (edgeT - this.edge) * g(.08);
    this.rain += ((bd ? 1 : 0) - this.rain) * g(bd ? 2 : 1);
    this.traf += ((bd ? .35 : .65 + .5 * this.bassS + .4 * this.hype) - this.traf) * g(.2);
    this.lamp += ((bd ? .3 : 1) - this.lamp) * g(.8);
    U.uT.value = now; U.uLit.value = this.lit; U.uEdge.value = this.edge; U.uRain.value = this.rain; U.uBd.value = this.bdS;
    U.uTraf.value = this.traf; U.uLamp.value = this.lamp; U.uBass.value = clamp(this.bassS * (bd ? .4 : 1));
    U.uEq.value = (bd ? .15 : .45 + .25 * this.e); U.uRise.value = this.buildS * .9 + .2 * this.hype;
    U.uTrav.value += dt * (2.2 + 7 * this.bassS + 6 * this.buildS + 7 * this.hype) * (bd ? .35 : 1);
    U.uTrail.value = .9 + 3 * this.bassS + 2.5 * this.hype + 1.5 * this.buildS;
    U.uFly.value += dt * (2.5 + 4 * this.bassS + 4 * this.hype) * (bd ? .5 : 1);
    U.uDroneT.value += dt * (.22 + .25 * this.e + .5 * this.buildS + .4 * this.hype) * (bd ? .4 : 1);
    U.uDroneC.value += (smooth(clamp(this.buildS * 1.3)) - U.uDroneC.value) * g(.5);
    const tsp = RLEN / 32 * (1 + this.buildS + 1.5 * this.hype) * (bd ? .5 : 1);
    U.uTrainA.value = (U.uTrainA.value + dB * tsp) % RLEN; U.uTrainB.value = (U.uTrainB.value - dB * tsp * .8 + RLEN) % RLEN;
    U.uSun.value = sat ? 0 : 1; U.uSat.value = sat ? 1 : 0;
    this.far.visible = this.sky.visible = this.stars.visible = this.rainObj.visible = !sat;
    neonize(U.uC0.value, D.pal.at(.05 + now * .006, now, L), [0, .85, 1]); neonize(U.uC1.value, D.pal.at(.4 + now * .006, now, L), [1, .1, .75]);
    neonize(U.uC2.value, D.pal.at(.72 + now * .006, now, L), [.55, .2, 1]);
    // searchlights: sweep / converge over the plaza in builds / fan out on the drop / off in breakdowns
    const cv = smooth(clamp(this.buildS * 1.4)), fan = clamp(this.hype * 1.6), slT = bd ? 0 : .25 + .35 * this.e + .9 * this.buildS + 1.3 * this.hype + .4 * U.uDrop.value;
    for (let i = 0; i < NSL; i++) {
      const [bx, by, bz] = this.slBase[i], ph = this.slPh[i];
      const az = ph + TAU * B / 32 * (i % 2 ? 1 : -1) * (1 + 2 * cv), el = 1.0 + .25 * Math.sin(TAU * B / 16 + ph);
      let d = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
      const c = norm3([-bx + 3 * Math.sin(TAU * B / 4 + ph), -by + 3 * Math.cos(TAU * B / 4 + ph), 85 - bz]);
      const ra = Math.atan2(by, bx) + .35 * Math.sin(TAU * B / 8 + ph), re = .5 + .25 * Math.sin(TAU * B / 4 + i);
      const f = [Math.cos(re) * Math.cos(ra), Math.cos(re) * Math.sin(ra), Math.sin(re)];
      d = norm3(d.map((x, k) => (x * (1 - cv) + c[k] * cv) * (1 - fan) + f[k] * fan));
      this.slI[i] += (slT * (i === 0 ? 1.3 : 1) - this.slI[i]) * g(.25);
      U.uDir.value[i].set(d[0], d[1], d[2], this.slI[i] * (1 + .35 * F.kick_env));
    }
    const z = this.pz;
    if (z && z.on) { U.uPc.value.fromArray(z.c); U.uSuck.value = z.suck; U.uBreath.value = z.hist ? clamp(z.hist[z.idx] * z.gain * 4, -1, 1.5) : 0; }
    else { U.uSuck.value = 0; U.uBreath.value = 0; }
    // camera
    if (mode === 0) this.stage = { kind: 'orbit', target: [0, 0, 5], dist: 62, el: [.5, .22], lens: 20, roll: .35, R: 30 };
    else if (mode === 1) this.stage = { kind: 'orbit', target: [0, 0, 7], dist: 9, el: [.12, .2], lens: 13, roll: .5, R: 28 };
    else if (mode === 2) this.stage = { kind: 'orbit', target: [0, 0, 14], dist: 30, el: [.22, .14], lens: 15, roll: .4, R: 28 };
    else this.stage = { kind: 'orbit', target: [0, 0, 8], dist: 92, el: [.09, .07], lens: 24, roll: .25, R: 32 };
  }
}
// the palette colour pulled towards the synthwave hue and saturated (pale palettes would make a grey city)
function neonize(out, c, h) {
  const m = [0, 1, 2].map((k) => c[k] * .6 + h[k] * .4), g = (m[0] + m[1] + m[2]) / 3, mx = Math.max(...m, 1e-3);
  const s = m.map((x) => Math.max(0, g + (x - g) * 1.7)), k = mx / Math.max(...s, 1e-3);
  out.setRGB(s[0] * k, s[1] * k, s[2] * k);
}
function norm3(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }

export const WORLDS_CITY = [NeonCity];
