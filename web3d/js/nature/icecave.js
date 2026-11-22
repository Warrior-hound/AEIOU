// AEIOU 3D - nature worlds: ICE CAVE (high-definition version). A glacier ice cavern you stand inside.
//
// Built once (CPU), one draw call per kind of thing, everything animated on the GPU:
//   - the CAVE SHELL: one smooth, inward-facing mesh (ellipsoid chamber, flat frozen floor, smooth fillet). Its fragment
//     shader sculpts it: scalloped glacier-cave surface (Voronoi dishes with sharp ridges, bump-lit), deep blue
//     translucency with sub-surface glow where the ice is thin, layered strata, trapped air bubbles at two depths
//     (parallax), hoar frost sparkle where the frost front has passed, openings in the roof with sky light, rainbow
//     caustics thrown by the crystals, light pools under the shafts. The FLOOR is clear black ice: cracks at three
//     depths seen through the surface (refraction parallax), bubbles frozen in, a glossy reflection.
//   - CRYSTALS: instanced faceted gems (hexagonal prism + pyramid tip, flat facets) - a gem shader with fresnel
//     reflection, refraction bounced off a pseudo back facet with per-channel dispersion (rainbow fire), crisp
//     anti-aliased facet edges, an inner glow.
//   - ICICLES: instanced smooth lathe bodies (root flare, taper, frozen ripples, a slight bend), ice shading with light
//     gathering at the tip, water DRIPS that swell, fall and splash on the floor on the beat.
//   - FROST FERNS: fine dendritic ice crystals (feathers: stem -> side branches -> needles, and 6-armed frost flowers)
//     as thin ribbons lying on the walls, at least ~1 px wide at any distance; they grow out along their branches as
//     the frost front reaches them.
//   - light shafts through the roof openings (streaked, dusty), ice dust / snow (six-armed flakes, lit in the shafts),
//     glittering gem shards at the drop.
// Music: the crystals and icicles are tuned like chimes - each belongs to a spectrum band by length (long = bass,
//        short = highs) and RINGS (inner glow in its band colour, bright edges, a tiny vibration) on its band's onset;
//        their rings also feed the rainbow caustics on the walls /
//        kick = a light pulse running through the ice of the whole cave from the centre / snare = a cluster of crystals
//        flashes (and lights the wall behind) / hats = the ice dust and the hoar frost glint / bass = the walls breathe
//        and their sub-surface glow swells / drips land on the beat / build = frost ferns grow fast over the walls,
//        crystals lengthen, tension shimmer / DROP = every crystal and icicle shatters into tumbling gem shards, the
//        frost is blown off, then everything regrows over ~6 bars / breakdown = dim, slow frost, few soft chimes,
//        brighter shafts / pressure = the dust is blown outward, vacuum = sucked in and twisted, the walls breathe.
// Variants (camera): 0 CHAMBER (inside, among the crystals) / 1 GARDEN (close round the giant crystal cluster) /
//           2 CEILING (looking up into the icicles) / 3 CAVERN (wide: the whole cave).
import * as THREE from 'three';
import { TAU, clamp, gauss } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';

const Q = new URLSearchParams(location.search);
const NV = Q.get('nv');                                // test hook: ?nv=2 forces a variant
const RX = 15, RY = 12, RZ = 8.5, FLOOR = 5;           // chamber ellipsoid, floor height below the centre
const NDUST = 5200, NSH = 5, KV = 26;                  // dust flakes, light shafts, kick pulse speed (m/s)
const SH_C = 4, SH_I = 2, GLIT = 3;                    // gem shards per crystal / per icicle, glitter sparks per crystal

// ---------------------------------------------------------------------------------------------- shared GLSL
const COMMON = /* glsl */`
  uniform float uT, uB, uSpb, uMaster, uBright, uBass, uHat, uFrost, uKickT, uKickA, uSnT, uSnA, uGrow, uShim, uRegrow,
    uDropT, uSuck, uTwist, uBreath, uTint, uPx, uPxW, uHype, uCaus, uShaft, uSoft;
  uniform vec3 uPc, uC0, uC1, uSnP, uCamO, uGar;
  uniform vec3 uShT[${NSH}], uShB[${NSH}];
  #define PI2 6.2831853
  float h1(float n) { return fract(sin(n) * 43758.5453); }
  float h3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  vec3 h33(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  float vnoise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1., 0., 0.)), f.x), mix(h3(i + vec3(0., 1., 0.)), h3(i + vec3(1., 1., 0.)), f.x), f.y),
               mix(mix(h3(i + vec3(0., 0., 1.)), h3(i + vec3(1., 0., 1.)), f.x), mix(h3(i + vec3(0., 1., 1.)), h3(i + vec3(1., 1., 1.)), f.x), f.y), f.z);
  }
  vec3 iceCol(float k) { return mix(mix(vec3(.06, .38, 1.), uC0, uTint), mix(vec3(.35, .9, 1.), uC1, uTint * .6), k); }
  vec3 frostCol() { return mix(vec3(.55, .88, 1.), uC1, uTint * .45); }
  vec3 rainbow(float h) { return .5 + .5 * cos(PI2 * (h + vec3(0., .33, .67))); }
  float kickWave(vec3 p) {                    // a light pulse running out from the centre of the cave
    float e = uT - uKickT; if (e < 0. || e > 3.) return 0.;
    float x = length(p * vec3(1., 1., 1.4)) - e * ${KV}.;
    return uKickA * (exp(-x * x * .3) + .08 * step(x, 0.) * exp(x * .5)) * exp(-e * 1.3);
  }
  float distFade(float d) { return smoothstep(.12, 1., d) * mix(1., .3, smoothstep(25., 70., d)); }
  vec3 warp(vec3 p, float k) {                // air pressure: breathe out / sucked in + twisted (k = how loose it is)
    vec3 q = p - uPc; float r = length(q), f = exp(-r / 18.) * k;
    float a = uTwist * .35 * f, c = cos(a), s = sin(a);
    q.xy = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    return uPc + q * (1. + .1 * uBreath * f - .35 * uSuck * f);
  }
  vec3 breathe(vec3 p, float fl) {            // the walls breathe with the bass (a slow wave across them) + the air
    float w = .011 * uBass * (1. + sin(uT * 1.7 + dot(p, vec3(.31, .27, .4)))) + .012 * uBass + .018 * uBreath;
    return p * (1. + (1. - fl) * w);
  }
`;
// fragment-only helpers: procedural environment (what the ice reflects / refracts) and the gem shader
const FRAGC = /* glsl */`
  float eSpk = 1.;                            // sparkle-field strength in env() (lower on smooth surfaces)
  vec3 env(vec3 d, vec3 p) {
    vec3 c = mix(vec3(.0006, .0025, .009), vec3(.004, .017, .05), smoothstep(-.7, .9, d.z)) * (1. + .5 * uBass);
    c += iceCol(.25) * .03 * smoothstep(-.2, -.9, d.z);
    for (int k = 0; k < ${NSH}; k++) {
      float a = max(dot(d, normalize(uShT[k] - p)), 0.);
      c += vec3(.7, .88, 1.) * (pow(a, 200.) * 2.2 + pow(a, 18.) * .03) * uShaft * 3.;
    }
    c += iceCol(.75) * pow(max(dot(d, normalize(uGar - p)), 0.), 24.) * .15;
    vec3 q = d * 8.5; float s = h3(floor(q));
    c += step(.86, s) * smoothstep(.4, .02, length(fract(q) - .5)) * rainbow(s * 7. + uT * .05) * .5 * (1. + 2. * uHat) * eSpk;
    return c;
  }
  // gem: fresnel reflection + refraction (dispersed per channel) bounced off a pseudo back facet
  vec3 gem(vec3 n, vec3 v, vec3 p, float disp, vec3 tint, float seed) {
    float nv = clamp(dot(n, v), 0., 1.), fr = .05 + .95 * pow(1. - nv, 5.);
    vec3 rf = env(reflect(-v, n), p);
    vec3 bn = normalize(-n * .55 + (h33(vec3(seed * 91.7, seed * 13.1, 5.3)) - .5));
    vec3 tr;
    for (int i = 0; i < 3; i++) {
      vec3 r = refract(-v, n, 1. / (1.31 + disp * float(i)));
      r = reflect(r, bn);
      vec3 e = env(r, p); tr[i] = i == 0 ? e.r : i == 1 ? e.g : e.b;
    }
    return mix(tr * tint, rf, fr);
  }
  float edgeLine(vec4 e) { vec4 a = smoothstep(vec4(0.), fwidth(e) * 1.5, e); return 1. - min(min(a.x, a.y), min(a.z, a.w)); }
`;

// ---- the cave shell (walls + floor)
const SHELL_V = /* glsl */`${COMMON}
  attribute vec2 aF;                          // frost arrival, random
  varying vec3 vP, vN; varying vec2 vF; varying float vFade, vKw, vFl;
  void main() {
    vFl = smoothstep(.8, .95, normal.z);
    vec3 p = breathe(position, vFl);
    vP = position; vN = normal; vF = aF;
    vKw = kickWave(position);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    vFade = distFade(-mv.z);
    gl_Position = projectionMatrix * mv;
  }`;
const SHELL_F = /* glsl */`${COMMON}${FRAGC}
  varying vec3 vP, vN; varying vec2 vF; varying float vFade, vKw, vFl;
  vec3 vor3(vec3 x, out vec3 rn) {            // F1, F2, cell id; rn = vector to the nearest cell centre
    vec3 i = floor(x), f = fract(x); float d1 = 9., d2 = 9., id = 0.; rn = vec3(0.);
    for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int m = -1; m <= 1; m++) {
      vec3 g = vec3(float(m), float(j), float(k)), r = g + h33(i + g) * .9 + .05 - f; float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; rn = r; id = h3(i + g + 7.1); } else if (d < d2) d2 = d;
    }
    return vec3(sqrt(d1), sqrt(d2), id);
  }
  vec2 vor2(vec2 x) {
    vec2 i = floor(x), f = fract(x); float d1 = 9., d2 = 9.;
    for (int j = -1; j <= 1; j++) for (int m = -1; m <= 1; m++) {
      vec2 g = vec2(float(m), float(j)), r = g + h33(vec3(i + g, 1.7)).xy - f; float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    return vec2(sqrt(d1), sqrt(d2));
  }
  float caus(vec2 p, float t) {               // caustic network: two drifting layers of cell edges (0..1)
    float c = 0.;
    for (int l = 0; l < 2; l++) {
      vec2 x = p * (1. + .7 * float(l)) + vec2(t * .3, -t * .2) * (1. - 2. * float(l)), i = floor(x), f = fract(x);
      float d1 = 9., d2 = 9.;
      for (int j = -1; j <= 1; j++) for (int m = -1; m <= 1; m++) {
        vec2 g = vec2(float(m), float(j)), o = h33(vec3(i + g, float(l) + 3.)).xy;
        o = .5 + .45 * sin(t * (.6 + .5 * o) + PI2 * o);
        vec2 r = g + o - f; float d = dot(r, r);
        if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
      }
      c += exp(-(sqrt(d2) - sqrt(d1)) * (14. + 6. * float(l))) * (.65 - .25 * float(l));
    }
    return c;
  }
  void main() {
    eSpk = .15;
    vec3 p = vP, n0 = normalize(vN), toC = uCamO - p, v = normalize(toC);
    float dist = length(toC), near = smoothstep(14., 3., dist), fl = vFl;
    vec3 pale = vec3(.62, .85, 1.), deep = vec3(.0015, .006, .024);
    float frA = uFrost - vF.x, fr = smoothstep(0., .025, frA), front = fr * exp(-frA * 35.);
    // light pools under the shafts, openings in the roof
    float pools = 0., holes = 0., hrim = 0.;
    for (int k = 0; k < ${NSH}; k++) {
      vec2 dq = p.xy - uShB[k].xy; pools += exp(-dot(dq, dq) * .3);
      vec3 hq = p - uShT[k]; float dh = length(hq) * (.8 + .45 * vnoise(hq * 2.2 + float(k) * 7.)); holes += smoothstep(.75, .6, dh); hrim += exp(-(dh - .85) * (dh - .85) * 10.) + .25 * exp(-dh * 1.2);
    }
    vec3 gq = p - uGar; float gard = exp(-dot(gq, gq) * .028);
    vec3 cw = vec3(0.), cf = vec3(0.);
    if (fl < .99) {                           // ------------------------------------------------ the walls
      vec3 q = p * vec3(.9, .9, 1.25) + .45 * vec3(vnoise(p * .35), vnoise(p * .35 + 5.2), vnoise(p * .35 + 9.4));
      vec3 rn; vec3 vo = vor3(q, rn);
      vec3 rt = rn - n0 * dot(rn, n0);
      vec3 n = normalize(n0 + rt * .7);      // concave scallop dishes
      float ridge = 1. - smoothstep(0., .09, vo.y - vo.x), dish = vo.x;
      float band = vnoise(vec3(p.xy * .11, p.z * 1.05 + 2.2 * vnoise(p * .2)));
      float strata = smoothstep(.3, .7, band), layer = smoothstep(.62, .8, band) * (1. - smoothstep(.8, .9, band));
      float th = vnoise(p * .28) * .62 + vnoise(p * 1.25 + 3.) * .38, thin = smoothstep(.42, .82, th);
      float sky = .5 + .5 * n.z, kd = pow(max(dot(n, normalize(vec3(.25, .15, 1.))), 0.), 1.5);
      // sub-surface: light travelling inside the ice; thin spots and dish centres glow, the bass swells it
      vec3 sss = mix(iceCol(.1), iceCol(.55), strata * .6) * (.004 + .055 * thin * thin) * (.5 + .9 * strata) * (1.3 - .8 * dish) * (1. + 1.6 * uBass);
      sss += iceCol(.5) * vKw * (.06 + .2 * thin);
      vec3 Lg = uGar - p; float dg = length(Lg); Lg /= dg;
      float gl = max(dot(n, Lg), 0.) / (1. + dg * dg * .012);
      vec3 c = sss + deep * (.4 + .8 * kd) + iceCol(.3) * .022 * kd * uShaft * 3. + iceCol(.7) * .035 * gl;
      c += pale * .012 * layer * (.3 + kd);   // pale bubbly layers
      // scallop crests catch the light; glints
      vec3 hv = reflect(-v, n); float sp = 0.;
      for (int k = 0; k < ${NSH}; k++) sp += pow(max(dot(hv, normalize(uShT[k] - p)), 0.), 48.);
      c += pale * ridge * (.006 + .018 * kd + .04 * vKw) + pale * sp * .012 * uShaft * 3. * (.2 + .8 * ridge);
      c += iceCol(.4) * pow(1. - abs(dot(n, v)), 4.) * .02;
      // trapped bubbles at two depths (parallax)
      for (int i = 0; i < 2; i++) {
        float fi = float(i);
        vec3 bp = (p - v * (.05 + .16 * fi)) * (8. - 3.5 * fi), ci = floor(bp), o = h33(ci);
        float dd = length(bp - ci - .25 - .5 * o), rad = .07 + .1 * h3(ci + 3.1);
        float b = (smoothstep(rad, rad * .55, dd) - .55 * smoothstep(rad * .7, rad * .15, dd)) * step(.93, h3(ci + 11.3));
        c += pale * b * (.035 - .015 * fi) * near * (.5 + thin);
      }
      // frost: hoar crust where the front has passed, sparkling; a bright front line
      vec3 fc = floor(p * 32.);
      float spk = step(.965, h3(fc)) * (.5 + .5 * sin(uT * (3. + 6. * h3(fc + 2.)) + h3(fc + 5.) * 40.));
      c = mix(c, c * .9 + iceCol(.6) * (.004 + .008 * kd), fr * .6);
      float hf = smoothstep(.55, .9, vnoise(p * 13.) * .6 + vnoise(p * 34.) * .4);
      c += frostCol() * fr * (hf * .018 * (.4 + kd) * near + spk * near * (.08 + .5 * uHat)) + frostCol() * front * .08;
      // snare: the wall behind the flashing cluster lights up
      vec3 sq = p - uSnP; c += iceCol(.8) * uSnA * exp(-max(uT - uSnT, 0.) * 5.) * exp(-dot(sq, sq) * .12) * .15;
      // roof openings: sky light with a bright ice rim
      c = mix(c, vec3(.4, .62, .85) * (.22 + .45 * uShaft), clamp(holes, 0., 1.));
      c += pale * hrim * .05 * (.5 + uShaft * 2.);
      cw = c;
    }
    if (fl > .01) {                           // ------------------------------------------------ the frozen floor
      float vz = max(v.z, .12);
      vec3 c = deep * .5 + iceCol(.2) * .008 * (.5 + .5 * vnoise(vec3(p.xy * .3, uT * .05))) * (1. + uBass);
      for (int i = 0; i < 3; i++) {           // cracks + bubbles at three depths, seen through the clear ice
        float fi = float(i), dep = .03 + fi * .45;
        vec2 qq = p.xy - v.xy / vz * dep * .75;
        vec2 vr = vor2(qq * (.42 + .32 * fi) + fi * 13.1);
        float cr = 1. - smoothstep(0., .018 + .028 * fi, vr.y - vr.x);
        c += mix(pale, iceCol(.3), fi * .45) * cr * (.05 / (1. + fi * 1.3)) * (1. + 4. * vKw);
        vec2 bq = qq * (5. - fi * 1.3), bi = floor(bq); float bd = length(bq - bi - .2 - .6 * h33(vec3(bi, fi)).xy);
        c += pale * smoothstep(.1, .04, bd) * step(.72, h3(vec3(bi, fi + 4.))) * .04 / (1. + fi) * near;
      }
      float nv = abs(dot(n0, v)), fre = .03 + .97 * pow(1. - nv, 5.);
      c += env(reflect(-v, n0), p) * fre * .9;
      c += vec3(.55, .8, 1.) * pools * .04 * uShaft * 3. + iceCol(.5) * vKw * .06;
      c = mix(c, c * .85 + frostCol() * .008, fr * .35);
      cf = c;
    }
    vec3 col = mix(cw, cf, fl);
    // rainbow caustics thrown by the ringing crystals (near the garden) and the shafts
    float cm = (gard * .9 + pools * .5) * uCaus;
    if (cm > .025) {
      vec2 cq = (p.xy + p.z * vec2(.5, -.4)) * 1.05;
      float ca = caus(cq, uT * .45);
      col += (rainbow(dot(cq, vec2(.05, .08)) + uT * .03) * .14 + pale * .03) * ca * cm;
    }
    gl_FragColor = vec4(col * vFade * uBright * uMaster, 1.);
  }`;

// ---- frost ferns: thin ribbons lying on the walls, revealed along their branches as the frost front passes
const FERN_V = /* glsl */`${COMMON}
  attribute vec3 aW; attribute vec4 aG;       // side vector * half-width   aG: arrival, random, depth, side
  varying float vI, vS;
  void main() {
    vec3 c = breathe(position, 0.);
    float tip = uFrost - aG.x, on = step(0., tip);
    vec4 mv0 = modelViewMatrix * vec4(c, 1.);
    float d = max(-mv0.z, .05), w = length(aW), wm = max(w, d * uPxW);
    vec3 p = c + aW * (wm / max(w, 1e-5)) * aG.w;
    vS = aG.w;
    float tw = .75 + .25 * sin(uT * 2. + aG.y * 50.);
    vI = on * ((.45 - .1 * aG.z) * tw + 1.6 * exp(-tip * 28.) + .25 * uBass + .6 * uHat * step(.85, aG.y) + .7 * kickWave(position)) * (w / wm);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    vI *= distFade(-mv.z) * smoothstep(40., 8., -mv.z);
    gl_Position = projectionMatrix * mv;
  }`;
const FERN_F = /* glsl */`${COMMON}
  varying float vI, vS;
  void main() { if (vI < .002) discard; float a = 1. - vS * vS;
    gl_FragColor = vec4(frostCol() * vI * a * uBright * uMaster * .9, 1.); }`;

// ---- crystals: instanced faceted gems, tuned like chimes
const CRYS_V = /* glsl */`${COMMON}
  uniform float uRingT[${SPEC_N}], uRingA[${SPEC_N}];
  attribute vec3 aN; attribute vec4 aE; attribute float aFc;
  attribute vec3 aP, aD; attribute vec4 aS; attribute vec2 aX;   // base, axis   aS: length, radius, band, random   aX: spin, flatten
  varying vec3 vPo, vNo; varying vec4 vE; varying float vK, vRing, vFl, vKw, vSeed, vFade, vSz, vBand;
  void main() {
    vec3 w = aD, u = normalize(cross(w, abs(w.z) < .9 ? vec3(0., 0., 1.) : vec3(1., 0., 0.))), v = cross(w, u);
    float c = cos(aX.x), s = sin(aX.x); mat2 R2 = mat2(c, s, -s, c);
    vec3 lp = position, ln = aN; lp.xy = R2 * lp.xy; ln.xy = R2 * ln.xy;
    int b = int(aS.z + .5); float e = uT - uRingT[b];
    float ring = e >= 0. && e < 4. ? uRingA[b] * exp(-e * 3.5) : 0.;
    float rg = smoothstep(aS.w * .55, aS.w * .55 + .45, uRegrow);   // shattered at the drop, regrows over bars
    float L = max(aS.x * uGrow * (.15 + .85 * rg) * step(.001, rg), 1e-4), Ry = aS.y * (.35 + .65 * rg), Rx = Ry * aX.y;
    float vib = ring * .05 * sin(e * 60. + aS.w * 30.) * lp.z * lp.z + uShim * .025 * sin(uT * 40. + aS.w * 90.) * lp.z;
    vec3 p = aP + u * (lp.x * Rx + vib * aS.x * .3) + v * lp.y * Ry + w * lp.z * L;
    vec3 nl = vec3(ln.x / Rx, ln.y / Ry, ln.z / L);
    vNo = normalize(u * nl.x + v * nl.y + w * nl.z);
    vRing = ring; vK = clamp(lp.z, 0., 1.); vE = aE; vSeed = aFc + aS.w * 7.; vBand = aS.z;
    float sn = uSnA * exp(-max(uT - uSnT, 0.) * 5.) * (1. - smoothstep(1.5, 5.5, length(aP + w * L * .5 - uSnP)));
    float de = uT - uDropT, fl = de >= 0. && de < 1. ? exp(-de * 6.) : 0.;
    vFl = sn + 1.4 * fl;
    vKw = kickWave(aP + w * L * lp.z);
    p = warp(p, .25); vPo = p;
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    vFade = distFade(-mv.z); vSz = clamp(aS.x * 4. / -mv.z, .2, 1.);
    gl_Position = projectionMatrix * mv;
  }`;
const CRYS_F = /* glsl */`${COMMON}${FRAGC}
  varying vec3 vPo, vNo; varying vec4 vE; varying float vK, vRing, vFl, vKw, vSeed, vFade, vSz, vBand;
  void main() {
    vec3 v = normalize(uCamO - vPo), n = normalize(vNo); if (dot(n, v) < 0.) n = -n;
    eSpk = .45;
    vec3 tint = mix(vec3(.3, .66, 1.), iceCol(.4), .3);
    vec3 c = gem(n, v, vPo, .085, tint, vSeed) * (.55 + .7 * vK);
    // inside the gem: milky veils and rainbow fracture glints at depth (parallax)
    float veil = vnoise((vPo - v * .25) * 3.1 + vSeed) * vnoise((vPo - v * .6) * 6.3);
    c += iceCol(.5) * .035 * smoothstep(.25, .6, veil) * (.5 + vK);
    vec3 fx = (vPo - v * .12) * 11., fq = floor(fx);
    c += rainbow(h3(fq + 1.) * 3. + dot(n, v)) * step(.93, h3(fq)) * smoothstep(.22, .0, length(fract(fx) - .5)) * .3 * (1. + vRing);
    c += mix(iceCol(.4), vec3(.8, .9, 1.), .3) * .05 * smoothstep(.85, 1., sin(vK * 38. + vSeed) * .5 + .5) * (.3 + vK);
    vec3 rc = mix(mix(iceCol(.3 + .7 * vBand / ${SPEC_N}.), rainbow(vBand / ${SPEC_N}. * .85 + .55), .35), vec3(1.), .2);
    c += iceCol(.3 + .6 * vK) * (.008 + .05 * vK * vK) * (1. + uHype);
    c += rc * vRing * (.03 + .2 * vK * vK);
    c += vec3(.85, .93, 1.) * vFl * .3 + iceCol(.5) * vKw * .1;
    float edge = edgeLine(vE);
    c += mix(iceCol(.6), vec3(.9, .97, 1.), .5) * edge * (.09 + .22 * vK + 1. * vRing + .4 * vFl + .3 * vKw) * vSz;
    gl_FragColor = vec4(c * vFade * uBright * uMaster, 1.);
  }`;

// ---- icicles: instanced smooth lathe bodies (root flare, taper, frozen ripples, bend), chimes too
const ICI_V = /* glsl */`${COMMON}
  uniform float uRingT[${SPEC_N}], uRingA[${SPEC_N}];
  attribute vec3 aP, aD; attribute vec4 aS; attribute vec4 aR;   // aS: length, radius, band, random   aR: ripple freq, phase, bend angle, bend
  varying vec3 vPo, vNo; varying float vZ, vRip, vRing, vFl, vKw, vFade, vBand, vSeed;
  float prof(float z) {
    float r = pow(max(1. - z, 0.), .85) * (1. + .9 * exp(-z * 9.));
    return r * (1. + .14 * sin(z * aR.x + aR.y) * smoothstep(.04, .3, z) * (1. - .5 * z));
  }
  void main() {
    vec3 w = aD, u = normalize(cross(w, abs(w.z) < .9 ? vec3(0., 0., 1.) : vec3(1., 0., 0.))), v = cross(w, u);
    int b = int(aS.z + .5); float e = uT - uRingT[b];
    float ring = e >= 0. && e < 4. ? uRingA[b] * exp(-e * 3.5) : 0.;
    float rg = smoothstep(aS.w * .55, aS.w * .55 + .45, uRegrow);
    float L = max(aS.x * uGrow * (.12 + .88 * rg) * step(.001, rg), 1e-4), R = aS.y * (.4 + .6 * rg);
    float z = position.z, r = R * prof(z), dr = R * (prof(z + .01) - prof(z - .01)) / .02;
    vec2 cs = position.xy, bd = vec2(cos(aR.z), sin(aR.z)) * aR.w * z * z * L;
    float vib = ring * .04 * sin(e * 55. + aS.w * 30.) * z * z * L;
    vec3 p = aP + u * (cs.x * r + bd.x + vib) + v * (cs.y * r + bd.y) + w * z * L;
    vec3 nl = normalize(vec3(cs, -dr / L));
    vNo = u * nl.x + v * nl.y + w * nl.z;
    vZ = z; vRip = sin(z * aR.x + aR.y); vRing = ring; vBand = aS.z; vSeed = aS.w * 13.;
    float de = uT - uDropT; vFl = de >= 0. && de < 1. ? 1.4 * exp(-de * 6.) : 0.;
    vKw = kickWave(aP + w * L * z);
    p = warp(p, .15); vPo = p;
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    vFade = distFade(-mv.z);
    gl_Position = projectionMatrix * mv;
  }`;
const ICI_F = /* glsl */`${COMMON}${FRAGC}
  varying vec3 vPo, vNo; varying float vZ, vRip, vRing, vFl, vKw, vFade, vBand, vSeed;
  void main() {
    vec3 v = normalize(uCamO - vPo), n = normalize(vNo); if (dot(n, v) < 0.) n = -n;
    eSpk = .35;
    vec3 tint = mix(vec3(.35, .7, 1.), iceCol(.45), .5);
    vec3 c = gem(n, v, vPo, .035, tint, vSeed);
    float rim = pow(1. - abs(dot(n, v)), 2.5);
    c += iceCol(.55) * (.008 + .16 * pow(vZ, 4.)) * (1. + uHype) + iceCol(.7) * rim * .04;   // light gathers toward the tip
    c += vec3(.6, .85, 1.) * .02 * smoothstep(.6, 1., vRip) * (1. - vZ);                  // frozen ripples catch light
    vec3 rc = mix(mix(iceCol(.3 + .7 * vBand / ${SPEC_N}.), rainbow(vBand / ${SPEC_N}. * .85 + .55), .35), vec3(1.), .2);
    c += rc * vRing * (.03 + .25 * vZ * vZ + .15 * rim);
    c += vec3(.8, .93, 1.) * smoothstep(.93, 1., vZ) * (.15 + .6 * vRing);
    c += vec3(.85, .93, 1.) * vFl * .3 + iceCol(.5) * vKw * .1;
    gl_FragColor = vec4(c * vFade * uBright * uMaster, 1.);
  }`;

// ---- drips: a drop swells at the icicle tip, falls, and splashes on the floor exactly on a beat
const DRIP_V = /* glsl */`${COMMON}
  attribute vec3 aD; attribute vec4 aS; attribute vec4 aI;   // aS: length, -, -, random   aI: period (beats), phase, mode, -
  varying float vI, vM;
  void main() {
    float rg = smoothstep(aS.w * .55, aS.w * .55 + .45, uRegrow);
    vec3 tip = position + aD * aS.x * uGrow * (.12 + .88 * rg);
    float per = aI.x * uSpb, cyc = uB / aI.x + aI.y, tl = fract(cyc) * per;
    float h = max(tip.z + ${FLOOR}., .2), tf = sqrt(2. * h / 9.8), tdet = per - tf;
    vec3 p = tip; float sz = 0., I = 0.;
    vM = aI.z;
    if (aI.z < .5) {                                          // the drop
      if (tl < tdet) { float k = tl / max(tdet, .01); p += aD * .025 * k; sz = .012 + .022 * k; I = .25 + .5 * k; }
      else { float e = tl - tdet; p.z -= 4.9 * e * e; sz = .03; I = .9; }
    } else {                                                  // the splash (from the previous cycle's drop)
      p = vec3(tip.xy, -${FLOOR}. + .04); float e = tl; sz = .05 + .4 * e; I = .6 * exp(-e * 4.) * step(e, 1.);
    }
    I *= step(.3, rg) * step(.001, tdet) * (1. + 1.5 * uHat);
    p = warp(p, .3);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    vI = I * distFade(-mv.z);
    gl_PointSize = clamp(sz * uPx / -mv.z, 1., 70.);
    gl_Position = projectionMatrix * mv;
  }`;
const DRIP_F = /* glsl */`${COMMON}
  varying float vI, vM;
  void main() { vec2 d = gl_PointCoord - .5; float r = length(d) * 2.; if (r > 1.) discard;
    float s = vM < .5 ? exp(-r * r * 5.) + .6 * smoothstep(.6, .5, r) * smoothstep(.2, .45, r) * step(r, .6) : exp(-r * r * 30.) + .7 * exp(-abs(d.x) * 60. - r * 3.) + .7 * exp(-abs(d.y) * 60. - r * 3.);
    gl_FragColor = vec4(mix(iceCol(.7), vec3(1.), .45) * vI * s * uBright * uMaster * .8, 1.); }`;

// ---- ice dust / snow (six-armed flakes; glint on the hats; lit inside the shafts; pushed / sucked by the air)
const DUST_V = /* glsl */`${COMMON}
  attribute vec4 aI;                          // random, size, phase, -
  varying float vI, vA, vBig;
  void main() {
    vec3 p = position + .6 * sin(uT * (.08 + .1 * aI.x) + aI.zxy * 6. + position.yzx * .2);
    p.z -= mod(uT * (.05 + .08 * aI.x) + aI.z * 9., 9.) - 4.5;            // slow snowfall
    p = warp(p, 1.);
    float lit = 0.;
    for (int k = 0; k < ${NSH}; k++) {
      vec3 ab = uShT[k] - uShB[k]; float t = clamp(dot(p - uShB[k], ab) / dot(ab, ab), 0., 1.);
      lit += smoothstep(mix(2., .55, t), .2, length(p - uShB[k] - ab * t));
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    float g = step(.9 - .25 * uHat, h1(aI.x * 917. + floor(uT * 14. + aI.z * 3.)));
    float tw = .035 + .03 * sin(uT * (1. + 3. * aI.x) + aI.z * 60.);
    vI = (tw + g * uHat * 1.5 + .35 * kickWave(position) + .35 * lit * uShaft * 3.) * distFade(-mv.z) * (.6 + .5 * uBass);
    float px = aI.y * uPx * (1. + 1.4 * g * uHat + .5 * lit) / -mv.z;
    vBig = smoothstep(6., 12., px); vA = aI.z * 6.28 + uT * (.2 + .4 * aI.x);
    gl_PointSize = clamp(px, 1., 26.);
    gl_Position = projectionMatrix * mv;
  }`;
const DUST_F = /* glsl */`${COMMON}
  varying float vI, vA, vBig;
  void main() { vec2 d = gl_PointCoord - .5; float r = length(d) * 2.; if (r > 1.) discard;
    float a = atan(d.y, d.x) + vA, arm = pow(abs(cos(a * 3.)), 40.) * (1. - r), side = pow(abs(cos(a * 3. + 1.5708)), 60.) * smoothstep(.2, .45, r) * smoothstep(.75, .5, r);
    float star = mix(exp(-r * r * 7.) + .4 * exp(-abs(d.x * d.y) * 700. - r * 3.), exp(-r * r * 40.) + .9 * arm + .35 * side, vBig);
    gl_FragColor = vec4(mix(iceCol(.7), vec3(1.), .35) * vI * star * uBright * uMaster, 1.); }`;

// ---- gem shards (the drop): instanced bipyramids tumbling out from every crystal / icicle, falling to the floor
const SHARD_V = /* glsl */`${COMMON}
  attribute vec3 aN; attribute vec4 aE; attribute vec3 aP, aV; attribute vec4 aI;   // aI: random, size, spin, -
  varying vec3 vPo, vNo; varying vec4 vE; varying float vI, vSeed;
  vec3 rot(vec3 x, vec3 k, float a) { float c = cos(a), s = sin(a); return x * c + cross(k, x) * s + k * dot(k, x) * (1. - c); }
  void main() {
    float e = uT - uDropT;
    if (e < 0. || e > 7.) { gl_Position = vec4(2., 2., 2., 1.); return; }
    vec3 c = aP + aV * (1. - exp(-e * 1.3)) / 1.3; c.z -= .55 * e * e;
    float landed = step(c.z, -${FLOOR}. + .06); c.z = max(c.z, -${FLOOR}. + .06);
    vec3 ax = normalize(h33(vec3(aI.x * 97., aI.z, 3.)) - .5);
    float ang = aI.z + (1. - landed) * e * (3. + 7. * aI.x);
    float s = aI.y * (1. - smoothstep(4.5, 7., e));
    vec3 lp = position * vec3(.42, .42, 1.) * s;
    vec3 p = c + rot(lp, ax, ang);
    vNo = rot(normalize(aN * vec3(1. / .42, 1. / .42, 1.)), ax, ang);
    p = warp(p, .8); vPo = p; vE = aE; vSeed = aI.x * 31.;
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    vI = (1.2 * exp(-e * .8) + .25) * distFade(-mv.z);
    gl_Position = projectionMatrix * mv;
  }`;
const SHARD_F = /* glsl */`${COMMON}${FRAGC}
  varying vec3 vPo, vNo; varying vec4 vE; varying float vI, vSeed;
  void main() {
    vec3 v = normalize(uCamO - vPo), n = normalize(vNo); if (dot(n, v) < 0.) n = -n;
    vec3 c = gem(n, v, vPo, .1, mix(vec3(.6, .88, 1.), iceCol(.5), .4), vSeed);
    c += rainbow(vSeed + dot(n, v) * 1.5 + uT * .5) * pow(1. - dot(n, v), 2.) * .3 * vI;
    c += mix(iceCol(.6), vec3(1.), .55) * edgeLine(vE) * .7 * vI;
    gl_FragColor = vec4(c * (.5 + .5 * vI) * uBright * uMaster, 1.);
  }`;
// glitter sparks (additive points) riding with the shards
const GLIT_V = /* glsl */`${COMMON}
  attribute vec3 aV; attribute vec4 aI;
  varying float vI, vA;
  void main() {
    float e = uT - uDropT;
    if (e < 0. || e > 6.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
    vec3 p = position + aV * (1. - exp(-e * 1.4)) / 1.4 + vec3(0., 0., -.35 * e * e);
    p.z = max(p.z, -${FLOOR}. + .05);
    vec4 mv = modelViewMatrix * vec4(warp(p, 1.), 1.);
    float gl = .5 + .5 * sin(uT * (12. + 20. * aI.x) + aI.x * 70.);
    vI = (1.1 * exp(-e * .9) + .1) * gl * (1. - smoothstep(3.5, 6., e)) * distFade(-mv.z);
    vA = aI.z + uT * (2. + 4. * aI.x);
    gl_PointSize = clamp(aI.y * uPx / -mv.z, 1.5, 40.);
    gl_Position = projectionMatrix * mv;
  }`;
const GLIT_F = /* glsl */`${COMMON}
  varying float vI, vA;
  void main() {
    vec2 d = gl_PointCoord - .5; float c = cos(vA), s = sin(vA); d = vec2(c * d.x - s * d.y, s * d.x + c * d.y);
    float k = exp(-dot(d, d) * 60.) + .6 * exp(-abs(d.x) * 90. - abs(d.y) * 5.) + .6 * exp(-abs(d.y) * 90. - abs(d.x) * 5.);
    gl_FragColor = vec4(mix(iceCol(.8), vec3(1.), .5) * vI * k * uBright * uMaster, 1.); }`;

// ---- light shafts through the roof openings (streaked, dusty)
const SHAFT_V = /* glsl */`${COMMON}
  varying float vI; varying vec2 vUv; varying vec3 vP;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.);
    vec3 n = normalize(normalMatrix * normal), v = normalize(-mv.xyz);
    float f = abs(dot(n, v));
    vI = .4 * pow(f, 2.5) * smoothstep(0., .2, uv.y) * (1. - smoothstep(.75, 1., uv.y)) * smoothstep(.5, 3., -mv.z);
    vUv = uv; vP = position;
    gl_Position = projectionMatrix * mv;
  }`;
const SHAFT_F = /* glsl */`${COMMON}
  varying float vI; varying vec2 vUv; varying vec3 vP;
  void main() {
    float st = .35 + .65 * sin(vUv.x * PI2 * 7. + sin(vUv.x * PI2 * 3.) * 2.) * sin(vUv.x * PI2 * 13. - uT * .15);
    float mo = .7 + .3 * vnoise(vec3(vUv.x * 40., vUv.y * 6. + uT * .25, 1.));
    gl_FragColor = vec4(mix(iceCol(.6), vec3(1.), .4) * vI * st * mo * uShaft * uBright * uMaster, 1.); }`;

const blend = { blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, transparent: true, toneMapped: false };
const rnd = (a, b) => a + Math.random() * (b - a);
const norm3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export class IceCave extends World {
  static ownDrop = true;   // stages its own drop flash: the director's global drop flash is kept light
  static title = 'ICE CAVE'; static flavors = { psy: 1.2, techno: 1, peak: 1 }; static calm = 0.65;
  constructor(s) {
    super(s);
    this.build();
    const U = this.U = {
      uT: { value: 0 }, uB: { value: 0 }, uSpb: { value: .5 }, uMaster: { value: 1 }, uBright: { value: 1 }, uBass: { value: 0 }, uHat: { value: 0 },
      uFrost: { value: .35 }, uKickT: { value: -99 }, uKickA: { value: 0 }, uSnT: { value: -99 }, uSnA: { value: 0 }, uSnP: { value: new THREE.Vector3() },
      uGrow: { value: 1 }, uShim: { value: 0 }, uRegrow: { value: 1 }, uDropT: { value: -99 }, uHype: { value: 0 },
      uSuck: { value: 0 }, uTwist: { value: 0 }, uBreath: { value: 0 }, uTint: { value: .3 }, uPx: { value: 700 }, uPxW: { value: .0017 },
      uCaus: { value: .4 }, uShaft: { value: .2 }, uSoft: { value: 0 },
      uPc: { value: new THREE.Vector3() }, uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() },
      uCamO: { value: new THREE.Vector3() }, uGar: { value: new THREE.Vector3(this.garden[0], this.garden[1], -FLOOR + 2.5) },
      uShT: { value: this.shT.map((p) => new THREE.Vector3(...p)) }, uShB: { value: this.shB.map((p) => new THREE.Vector3(...p)) },
      uRingT: { value: new Array(SPEC_N).fill(-99) }, uRingA: { value: new Array(SPEC_N).fill(0) },
    };
    const camW = new THREE.Vector3();
    const camHook = (r, sc, cam) => { camW.setFromMatrixPosition(cam.matrixWorld); U.uCamO.value.copy(this.group.worldToLocal(camW)); };
    const solid = (v, f) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: v, fragmentShader: f, side: THREE.DoubleSide, toneMapped: false });
    const glow = (v, f) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: v, fragmentShader: f, side: THREE.DoubleSide, ...blend });
    const add = (o) => { o.frustumCulled = false; o.onBeforeRender = camHook; this.group.add(o); return o; };
    // opaque, depth-writing bodies first
    const shell = add(new THREE.Mesh(this.gShell, new THREE.ShaderMaterial({ uniforms: U, vertexShader: SHELL_V, fragmentShader: SHELL_F, side: THREE.FrontSide, toneMapped: false })));
    shell.renderOrder = -1;
    add(new THREE.Mesh(this.gCrys, solid(CRYS_V, CRYS_F)));
    add(new THREE.Mesh(this.gIci, solid(ICI_V, ICI_F)));
    add(new THREE.Mesh(this.gShard, solid(SHARD_V, SHARD_F)));
    // glows (additive, depth-tested)
    add(new THREE.Mesh(this.gFern, glow(FERN_V, FERN_F)));
    add(new THREE.Mesh(this.gShaft, glow(SHAFT_V, SHAFT_F)));
    add(new THREE.Points(this.gDust, glow(DUST_V, DUST_F)));
    add(new THREE.Points(this.gDrip, glow(DRIP_V, DRIP_F)));
    add(new THREE.Points(this.gGlit, glow(GLIT_V, GLIT_F)));
    this.prevSpec = new Float32Array(SPEC_N); this.lastRing = new Float32Array(SPEC_N).fill(-9);
    this.kk = 0; this.sn = 0; this.e = 0; this.hatS = 0; this.bassS = 0; this.frost = .35; this.grow = 1; this.br = 1; this.caus = .4;
    this.dropSeen = -999; this.dropB = -999;
  }

  // ---------------------------------------------------------------------------------------------- the cave
  build() {
    // irregular wall radius along a direction: ellipsoid * low-frequency noise, flat floor with a smooth fillet
    const waves = Array.from({ length: 12 }, (_, i) => ({ k: norm3([gauss(), gauss(), gauss()]), f: rnd(1.5, 4.5) * (1 + i * .3), p: rnd(0, TAU), a: rnd(.03, .065) / (1 + i * .35) }));
    const wn = (d) => { let n = 0; for (const w of waves) n += w.a * Math.sin(w.f * (d[0] * w.k[0] + d[1] * w.k[1] + d[2] * w.k[2]) + w.p); return n; };
    const surf = (d) => {
      const n = wn(d), r = (1 + n) / Math.hypot(d[0] / RX, d[1] / RY, d[2] / RZ);
      const zz = d[2] * r + FLOOR, k = .9;
      return [d[0] * r, d[1] * r, -FLOOR + (zz + Math.sqrt(zz * zz + k * k)) / 2 + .06 * Math.sin(d[0] * 9 + d[1] * 4) * Math.exp(-Math.max(zz, 0))];
    };
    this.surf = surf;
    // frost arrival: angular distance from a few seeds (biased to the roof), warped by noise
    const seeds = [...Array(6)].map(() => norm3([gauss(), gauss(), Math.abs(gauss()) * .8 + .2]));
    const fnz = (d) => .5 + .25 * Math.sin(d[0] * 7.1 + 1.3) * Math.sin(d[1] * 6.3 + .4) + .25 * Math.sin(d[2] * 8.7 + d[0] * 3.1);
    const arr0 = (d) => { let m = 9; for (const s of seeds) m = Math.min(m, Math.acos(clamp(dot3(d, s), -1, 1))); return m * (.7 + .6 * fnz(d)); };
    let amax = 0; for (let i = 0; i < 400; i++) amax = Math.max(amax, arr0(norm3([gauss(), gauss(), gauss()])));
    const arrival = (d) => .02 + .9 * clamp(arr0(d) / amax);
    // shell: icosphere -> unique vertices, inward-facing triangles, smooth normals
    const ico = new THREE.IcosahedronGeometry(1, 46), pa = ico.attributes.position.array, key = new Map(), V = [], T = [];
    for (let i = 0; i < pa.length / 3; i++) {
      const k = `${Math.round(pa[i * 3] * 1e4)},${Math.round(pa[i * 3 + 1] * 1e4)},${Math.round(pa[i * 3 + 2] * 1e4)}`;
      let id = key.get(k); if (id === undefined) { id = V.length; key.set(k, id); V.push([pa[i * 3], pa[i * 3 + 1], pa[i * 3 + 2]]); }
      T.push(id);
    }
    ico.dispose();
    for (let t = 0; t < T.length; t += 3) { const a = T[t + 1]; T[t + 1] = T[t + 2]; T[t + 2] = a; }   // face inward
    const sp = new Float32Array(V.length * 3), sf = new Float32Array(V.length * 2);
    V.forEach((d, i) => { sp.set(surf(d), i * 3); sf[i * 2] = arrival(d); sf[i * 2 + 1] = Math.random(); });
    const g = this.gShell = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(sp, 3)); g.setAttribute('aF', new THREE.BufferAttribute(sf, 2));
    g.setIndex(V.length > 65535 ? new THREE.Uint32BufferAttribute(T, 1) : new THREE.Uint16BufferAttribute(T, 1));
    g.computeVertexNormals();
    // light shafts: openings in the roof -> pools on the floor
    this.shT = []; this.shB = [];
    const shafts = [];
    for (let i = 0; i < NSH; i++) {
      const a = i / NSH * TAU + rnd(-.4, .4), top = surf(norm3([Math.cos(a) * .38, Math.sin(a) * .38, 1])), bot = [top[0] * .4 + rnd(-2, 2), top[1] * .4 + rnd(-2, 2), -FLOOR];
      this.shT.push(top); this.shB.push(bot);
      const h = dist3(top, bot), cg = new THREE.CylinderGeometry(rnd(.35, .55), rnd(1., 1.5), h, 40, 1, true);
      cg.translate(0, h / 2, 0);
      const dir = new THREE.Vector3(top[0] - bot[0], top[1] - bot[1], top[2] - bot[2]).normalize();
      cg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)); cg.translate(...bot);
      shafts.push(cg);
    }
    this.gShaft = mergeGeoms(shafts);
    const inHole = (p) => this.shT.some((t) => dist3(p, t) < 1.6);
    // frost ferns: 2D dendrites (feathers, frost flowers) laid on the wall
    const segs = [];   // [x0, y0, x1, y1, halfwidth, s0, s1, depth]
    const W = [.009, .0055, .0035], SL = [.04, .03, .03];
    const feather = (x, y, ang, len, depth, s0, out) => {
      const n = Math.max(1, Math.round(len / SL[depth])), sl = len / n, curl = gauss() * .015 * (depth + 1);
      let px = x, py = y, a = ang, s = s0;
      for (let i = 0; i < n; i++) {
        a += curl + gauss() * .025;
        const nx = px + Math.cos(a) * sl, ny = py + Math.sin(a) * sl, hw = W[depth] * (1 - .65 * i / n);
        out.push([px, py, nx, ny, hw, s, s + sl, depth]);
        s += sl; px = nx; py = ny;
        if (depth < 2 && i > 0 && i < n - 1 && i % (depth ? 3 : 1) === 0) {
          const rem = 1 - i / n, bl = len * (depth ? .32 : .4) * Math.pow(rem, .75) * rnd(.75, 1.1), ba = rnd(.85, 1.05);
          if (bl > SL[depth + 1] * .7) for (const sg of [-1, 1]) feather(px, py, a + sg * ba, bl * rnd(.85, 1), depth + 1, s, out);
        }
      }
    };
    const fp = [], fw = [], fg = [], fi = [];
    let nf = 0;
    const MAXSEG = 30000;
    const layFern = (d0, flower) => {
      const P0 = surf(d0); if (P0[2] < -FLOOR + 1.2 || inHole(P0)) return;
      const nr = norm3(P0), t0 = norm3(cross3(nr, norm3([gauss(), gauss(), gauss()]))), t1 = cross3(nr, t0);
      const out = [], len = flower ? rnd(.22, .4) : rnd(.5, 1.3);
      if (flower) { const a0 = rnd(0, TAU); for (let k = 0; k < 6; k++) feather(0, 0, a0 + k / 6 * TAU, len * rnd(.85, 1.1), 1, 0, out); }
      else feather(0, 0, rnd(0, TAU), len, 0, 0, out);
      if (segs.length + out.length > MAXSEG) return;
      const a0 = arrival(d0), rr = Math.random();
      const proj = (x, y) => { const q = [P0[0] + t0[0] * x + t1[0] * y, P0[1] + t0[1] * x + t1[1] * y, P0[2] + t0[2] * x + t1[2] * y], p = surf(norm3(q)), l = Math.hypot(...p), k = 1 - .06 / l; return [p[0] * k, p[1] * k, p[2] * k]; };
      let smax = 0; for (const o of out) smax = Math.max(smax, o[6]);
      for (const [x0, y0, x1, y1, hw, s0, s1, dp] of out) {
        const A = proj(x0, y0), B = proj(x1, y1), dir = norm3([B[0] - A[0], B[1] - A[1], B[2] - A[2]]), side = norm3(cross3(norm3(A), dir));
        const sw = [side[0] * hw, side[1] * hw, side[2] * hw], ra = a0 + .07 * s0 / smax, rb = a0 + .07 * s1 / smax, r2 = Math.random() * .3 + rr * .7;
        const base = fp.length / 3;
        for (const [P, ar] of [[A, ra], [B, rb]]) for (const sg of [1, -1]) { fp.push(...P); fw.push(...sw); fg.push(ar, r2, dp, sg); }
        fi.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
        segs.push(0);
      }
      nf++;
    };
    for (let i = 0; i < 400 && segs.length < MAXSEG - 200; i++) {
      const s = seeds[i % seeds.length], near = Math.random() < .5;
      const d = near ? norm3([s[0] + gauss() * .35, s[1] + gauss() * .35, s[2] + gauss() * .35]) : norm3([gauss(), gauss(), gauss() * .7 + .15]);
      layFern(d, Math.random() < .28);
    }
    const gf = this.gFern = new THREE.BufferGeometry();
    gf.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); gf.setAttribute('aW', new THREE.Float32BufferAttribute(fw, 3));
    gf.setAttribute('aG', new THREE.Float32BufferAttribute(fg, 4)); gf.setIndex(new THREE.Uint32BufferAttribute(fi, 1));
    // crystals (gems)
    const C = [];   // [base, axis, length, radius]
    const inward = (p) => norm3([-p[0] / RX / RX, -p[1] / RY / RY, -p[2] / RZ / RZ]);
    const cluster = (c, axis, n, L0, L1, spread, rr, druse) => {
      for (let k = 0; k < n; k++) {
        const Lc = rnd(L0, L1) * (k === 0 ? 1.25 : 1), ax = norm3([axis[0] + gauss() * spread, axis[1] + gauss() * spread, axis[2] + gauss() * spread]);
        C.push([[c[0] + gauss() * rr, c[1] + gauss() * rr, c[2] + gauss() * rr * .3 - .15], ax, Lc, Lc * rnd(.1, .16)]);
      }
      for (let k = 0; k < druse; k++) {                                // small druse crystals round the base
        const Lc = rnd(.12, .45), ax = norm3([axis[0] + gauss() * .8, axis[1] + gauss() * .8, axis[2] + gauss() * .8]), r = rr * rnd(1, 2.6), a = rnd(0, TAU);
        C.push([[c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2] - .05], ax, Lc, Lc * rnd(.14, .22)]);
      }
    };
    this.garden = [1.5, -1, -FLOOR];
    cluster(this.garden, [0, 0, 1], 11, 2.2, 5, .3, 1.1, 22);          // the giant cluster in the middle
    for (let i = 0; i < 22; i++) {                                     // floor clusters
      const a = rnd(0, TAU), r = rnd(.42, .9), d = norm3([Math.cos(a) * r * RX, Math.sin(a) * r * RY, -FLOOR * 1.4]), p = surf(norm3(d));
      cluster([p[0], p[1], Math.max(p[2], -FLOOR)], norm3([-p[0] * .04, -p[1] * .04, 1]), 4 + ((Math.random() * 7) | 0), .5, 2.6, .45, .35, 5);
    }
    for (let i = 0; i < 16; i++) {                                     // wall clusters, pointing inward
      const d = norm3([gauss(), gauss(), gauss() * .4 - .05]), p = surf(d);
      if (inHole(p)) continue;
      cluster([p[0] * .99, p[1] * .99, p[2]], inward(p), 3 + ((Math.random() * 4) | 0), .4, 1.8, .4, .3, 3);
    }
    const nc = this.nc = C.length;
    this.C = C;
    const bands = (list) => {                                          // spectrum band by length: long = bass, short = highs
      const order = [...list.keys()].sort((a, b) => list[b][2] - list[a][2]), band = new Float32Array(list.length);
      order.forEach((id, r) => (band[id] = Math.min(SPEC_N - 1, Math.floor(r / list.length * SPEC_N))));
      return band;
    };
    const cband = bands(C);
    // unit gem along +z: hexagonal prism (slight taper) + pyramid tip (off-centre), flat facets, edge coordinates
    const ring = (z, r) => [...Array(6).keys()].map((k) => [Math.cos(k / 6 * TAU) * r, Math.sin(k / 6 * TAU) * r, z]);
    const r0 = ring(-.05, 1), r1 = ring(.74, .9), tip = [.06, .04, 1], gp = [], gn = [], ge = [], gfc = [];
    const tri = (a, b, c, e0, e1, e2, fc) => {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = norm3(cross3(u, v));
      for (const [p, e] of [[a, e0], [b, e1], [c, e2]]) { gp.push(...p); gn.push(...n); ge.push(...e); gfc.push(fc); }
    };
    for (let k = 0; k < 6; k++) {
      const k2 = (k + 1) % 6, fc = Math.random();
      tri(r0[k], r0[k2], r1[k2], [0, 1, 0, 1], [1, 0, 0, 1], [1, 0, 1, 0], fc);
      tri(r0[k], r1[k2], r1[k], [0, 1, 0, 1], [1, 0, 1, 0], [0, 1, 1, 0], fc);
      tri(r1[k], r1[k2], tip, [1, 0, 0, 1], [0, 1, 0, 1], [0, 0, 1, 1], Math.random());
    }
    const inst = (g, list, band, extra) => {
      const n = list.length, aP = new Float32Array(n * 3), aD = new Float32Array(n * 3), aS = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { aP.set(list[i][0], i * 3); aD.set(list[i][1], i * 3); aS.set([list[i][2], list[i][3], band[i], Math.random()], i * 4); }
      g.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 3)); g.setAttribute('aD', new THREE.InstancedBufferAttribute(aD, 3));
      g.setAttribute('aS', new THREE.InstancedBufferAttribute(aS, 4));
      const ex = new Float32Array(n * extra.n); for (let i = 0; i < n; i++) ex.set(extra.f(i), i * extra.n);
      g.setAttribute(extra.name, new THREE.InstancedBufferAttribute(ex, extra.n));
      g.instanceCount = n; return aS;
    };
    const gc = this.gCrys = new THREE.InstancedBufferGeometry();
    gc.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gc.setAttribute('aN', new THREE.Float32BufferAttribute(gn, 3));
    gc.setAttribute('aE', new THREE.Float32BufferAttribute(ge, 4)); gc.setAttribute('aFc', new THREE.Float32BufferAttribute(gfc, 1));
    const cS = inst(gc, C, cband, { name: 'aX', n: 2, f: () => [rnd(0, TAU), rnd(.75, 1.25)] });
    // icicles
    const I = [];
    for (let i = 0; i < 240; i++) {
      const cz = rnd(.22, .95), ca = rnd(0, TAU), d = norm3([Math.cos(ca) * Math.sqrt(1 - cz * cz), Math.sin(ca) * Math.sqrt(1 - cz * cz), cz]), p = surf(d);
      if (inHole(p)) continue;
      const Li = .4 + 4.4 * Math.random() ** 2.2;
      I.push([[p[0] * .995, p[1] * .995, p[2] + .05], norm3([gauss() * .05, gauss() * .05, -1]), Li, .05 + Li * rnd(.045, .075)]);
    }
    this.I = I;
    const NA = 10, NZ = 24, ip = [], ii = [];
    for (let j = 0; j <= NZ; j++) {
      const z = j === NZ ? 1 : 1 - Math.pow(1 - j / NZ, 1.35);
      for (let k = 0; k < NA; k++) ip.push(Math.cos(k / NA * TAU), Math.sin(k / NA * TAU), z);
    }
    for (let j = 0; j < NZ; j++) for (let k = 0; k < NA; k++) {
      const a = j * NA + k, b = j * NA + (k + 1) % NA, c = a + NA, e = b + NA;
      ii.push(a, b, c, b, e, c);
    }
    const gi = this.gIci = new THREE.InstancedBufferGeometry();
    gi.setAttribute('position', new THREE.Float32BufferAttribute(ip, 3)); gi.setIndex(ii);
    const iband = bands(I);
    const iS = inst(gi, I, iband, { name: 'aR', n: 4, f: () => [rnd(18, 40), rnd(0, TAU), rnd(0, TAU), rnd(0, .08)] });
    // drips: two points per dripping icicle (the drop, the splash), period 4 / 8 / 16 beats, landing on a beat
    const dp = [], dd = [], ds = [], di = [];
    I.forEach((c, i) => {
      if (Math.random() < .3) return;
      const per = [4, 8, 8, 16][(Math.random() * 4) | 0], ph = ((Math.random() * per) | 0) / per;
      for (const mode of [0, 1]) { dp.push(...c[0]); dd.push(...c[1]); ds.push(c[2], 0, 0, iS[i * 4 + 3]); di.push(per, ph, mode, 0); }
    });
    const gd = this.gDrip = new THREE.BufferGeometry();
    gd.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); gd.setAttribute('aD', new THREE.Float32BufferAttribute(dd, 3));
    gd.setAttribute('aS', new THREE.Float32BufferAttribute(ds, 4)); gd.setAttribute('aI', new THREE.Float32BufferAttribute(di, 4));
    // gem shards: triangular bipyramids along every crystal / icicle, flying out from its axis and away from the centre
    const bp = [], bn = [], be = [];
    const eq = [0, 1, 2].map((k) => [Math.cos(k / 3 * TAU), Math.sin(k / 3 * TAU), 0]);
    for (let k = 0; k < 3; k++) for (const apex of [[0, 0, 1], [0, 0, -.8]]) {
      let a = eq[k], b = eq[(k + 1) % 3];
      if (apex[2] < 0) [a, b] = [b, a];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [apex[0] - a[0], apex[1] - a[1], apex[2] - a[2]], n = norm3(cross3(u, v));
      for (const [p, e] of [[a, [1, 0, 0, 1]], [b, [0, 1, 0, 1]], [apex, [0, 0, 1, 1]]]) { bp.push(...p); bn.push(...n); be.push(...e); }
    }
    const sP = [], sV = [], sI = [], gl = [], glV = [], glI = [];
    const shardsOf = (list, per, glit) => {
      for (const [b, ax, Lc] of list) {
        for (let k = 0; k < per + glit; k++) {
          const u = Math.random(), p = [b[0] + ax[0] * Lc * u, b[1] + ax[1] * Lc * u, b[2] + ax[2] * Lc * u], o = norm3([gauss(), gauss(), gauss()]), c = norm3(p), s0 = rnd(2, 6.5);
          const vel = [(o[0] * .8 + c[0] * .5 + ax[0] * .4) * s0, (o[1] * .8 + c[1] * .5 + ax[1] * .4) * s0, (o[2] * .8 + c[2] * .5 + ax[2] * .4 + .3) * s0];
          if (k < per) { sP.push(...p); sV.push(...vel); sI.push(Math.random(), rnd(.05, .16) * (.6 + .25 * Math.min(Lc, 3)), rnd(0, TAU), 0); }
          else { gl.push(...p); glV.push(...vel); glI.push(Math.random(), rnd(.05, .14), rnd(0, TAU), 0); }
        }
      }
    };
    shardsOf(C, SH_C, GLIT); shardsOf(I, SH_I, 1);
    const gs = this.gShard = new THREE.InstancedBufferGeometry();
    gs.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); gs.setAttribute('aN', new THREE.Float32BufferAttribute(bn, 3));
    gs.setAttribute('aE', new THREE.Float32BufferAttribute(be, 4));
    gs.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(sP), 3)); gs.setAttribute('aV', new THREE.InstancedBufferAttribute(new Float32Array(sV), 3));
    gs.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(sI), 4)); gs.instanceCount = sP.length / 3;
    const gg = this.gGlit = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(gl, 3)); gg.setAttribute('aV', new THREE.Float32BufferAttribute(glV, 3));
    gg.setAttribute('aI', new THREE.Float32BufferAttribute(glI, 4));
    // ice dust / snow
    const up = new Float32Array(NDUST * 3), ui = new Float32Array(NDUST * 4);
    for (let i = 0; i < NDUST; i++) {
      const d = norm3([gauss(), gauss(), gauss()]), w = surf(d), r = Math.cbrt(Math.random()) * .9;
      up.set([w[0] * r, w[1] * r, Math.max(w[2] * r, -FLOOR + .3)], i * 3); ui.set([Math.random(), Math.random() < .025 ? rnd(.08, .12) : rnd(.02, .055), Math.random(), 0], i * 4);
    }
    const gu = this.gDust = new THREE.BufferGeometry();
    gu.setAttribute('position', new THREE.BufferAttribute(up, 3)); gu.setAttribute('aI', new THREE.BufferAttribute(ui, 4));
    this.stats = {
      shellVerts: V.length, shellTris: T.length / 3, fernSegs: segs.length, ferns: nf, crystals: nc, icicles: I.length, shards: sP.length / 3, glitter: gl.length / 3, drips: dp.length / 3, dust: NDUST,
      verts: V.length + segs.length * 4 + nc * 54 + I.length * NA * (NZ + 1) + sP.length / 3 * 18 + gl.length / 3 + dp.length / 3 + NDUST + this.gShaft.attributes.position.count,
    };
    void cS;
  }

  setMaster(m) { super.setMaster(m); this.U.uMaster.value = m; }
  update(F, D, now) {
    const U = this.U, B = D.B, dt = clamp(D.dt || 1 / 60, 0, .1), L = D.pal.list(now), mode = NV !== null ? +NV % 4 : this.variant % 4;
    const g = (tau) => 1 - Math.exp(-dt / tau), bd = F.state === 'breakdown', build = F.state === 'build' ? F.build : 0;
    this.e += (F.energy - this.e) * g(.4); this.hatS += (F.hat_env - this.hatS) * g(.04); this.bassS += ((F.bass || 0) - this.bassS) * g(.07);
    const lastDrop = D.CH ? D.CH.lastDropB : -999, ed = B - lastDrop, hype = ed >= 0 && ed < 32 ? Math.exp(-ed / 10) : 0;
    // drop: shatter
    if (lastDrop > this.dropSeen && ed >= 0 && ed < 1) {
      this.dropSeen = lastDrop; this.dropB = lastDrop; U.uDropT.value = now; this.frost = .02;
      U.uKickT.value = now; U.uKickA.value = 2.2;
    }
    const eb = B - this.dropB;
    U.uRegrow.value = eb >= 0 && eb < 40 ? (eb < .2 ? 1 : clamp((eb - 1.5) / 22)) : 1;
    // kick: light pulse from the centre
    if (F.kick_env > .55 && this.kk <= .55 && !(eb >= 0 && eb < .6)) { U.uKickT.value = now; U.uKickA.value = (.55 + .6 * clamp(F.kick_env)) * (bd ? .45 : 1) * (1 + .5 * hype); }
    this.kk = F.kick_env;
    // snare: a cluster of crystals flashes
    if (F.snare_env > .5 && this.sn <= .5) {
      const c = this.C[(Math.random() * this.nc) | 0];
      U.uSnP.value.set(c[0][0] + c[1][0] * c[2] * .5, c[0][1] + c[1][1] * c[2] * .5, c[0][2] + c[1][2] * c[2] * .5);
      U.uSnT.value = now; U.uSnA.value = bd ? .4 : .9;
    }
    this.sn = F.snare_env;
    // spectrum: each band's onset rings its crystals + icicles (chimes); the rings feed the caustics
    const RT = U.uRingT.value, RA = U.uRingA.value;
    let ringE = 0;
    for (let b = 0; b < SPEC_N; b++) {
      const v = clamp(F.spectrum[b] * (1.1 + b / 30)), rise = v - this.prevSpec[b]; this.prevSpec[b] += (v - this.prevSpec[b]) * g(.08);
      if (rise > .12 && now - this.lastRing[b] > .14 && Math.random() < (bd ? .3 : 1)) { this.lastRing[b] = now; RT[b] = now; RA[b] = clamp(.45 + rise * 2.5, 0, 1.4) * (bd ? .7 : 1); }
      const e = now - RT[b]; if (e < 2) ringE += RA[b] * Math.exp(-e * 3);
    }
    this.caus += ((.3 + .1 * ringE + .4 * hype + .3 * build) - this.caus) * g(.12);
    // frost: grows slowly, fast in builds; crystals lengthen with the tension
    const rate = bd ? .006 : build > 0 ? .02 + .12 * build : .012 + .01 * this.e;
    this.frost = Math.min(1.02, this.frost + rate * dt);
    // a fully frozen cave sheds its frost at the next phrase start (it creeps back in over the phrase)
    if (F.bar_count !== this.lastBar) { this.lastBar = F.bar_count; if (F.bar_in_phrase === 0 && this.frost >= 1.02 && !bd && build === 0) { this.frost = .12; U.uKickT.value = now; U.uKickA.value = 1.3; } }
    this.grow += ((1 + .45 * build + .1 * hype) - this.grow) * g(.4);
    const brT = (bd ? .65 : 1) * (.85 + .25 * this.e) + .3 * hype;
    this.br += (brT - this.br) * g(.3);
    U.uT.value = now; U.uB.value = B; U.uSpb.value = 60 / clamp(F.bpm || 120, 60, 200);
    U.uFrost.value = this.frost; U.uGrow.value = this.grow; U.uShim.value = build * build; U.uHype.value = hype;
    U.uBright.value = this.br; U.uBass.value = clamp(this.bassS * 1.2); U.uHat.value = clamp(this.hatS * 1.4 * (bd ? .5 : 1));
    U.uCaus.value = clamp(this.caus, 0, 1.5) * (bd ? .7 : 1); U.uSoft.value = bd ? 1 : 0;
    U.uShaft.value = (.16 + .12 * clamp(F.mid || 0) + .08 * hype + .1 * F.kick_env) * (bd ? 1.4 : 1);
    U.uC0.value.setRGB(...D.pal.at(.15 + now * .006, now, L)); U.uC1.value.setRGB(...D.pal.at(.6 + now * .006, now, L)); U.uTint.value = .22;
    const z = this.pz;
    if (z && z.on) {
      U.uPc.value.fromArray(z.c); U.uSuck.value = z.suck; U.uTwist.value = z.twist;
      U.uBreath.value = z.hist ? clamp(z.hist[z.idx] * z.gain * 4, -1, 1.5) : 0;
    } else { U.uSuck.value = 0; U.uTwist.value = 0; U.uBreath.value = 0; }
    // camera
    if (mode === 0) this.stage = { kind: 'orbit', target: [0, 0, -.5], dist: 7, el: [.08, .25], lens: 14, roll: .45, R: 12 };
    else if (mode === 1) this.stage = { kind: 'orbit', target: [this.garden[0], this.garden[1], -FLOOR + 2.2], dist: 8.5, el: [.22, .2], lens: 15, roll: .4, R: 5 };
    else if (mode === 2) this.stage = { kind: 'orbit', target: [0, 0, 3.5], dist: 4.5, el: [-1.05, .15], lens: 13, roll: .5, R: 12 };
    else this.stage = { kind: 'orbit', target: [0, 0, -1], dist: 9.5, el: [.12, .2], lens: 11, roll: .3, R: 14 };
  }
}

function mergeGeoms(list) {
  const out = new THREE.BufferGeometry(), names = ['position', 'normal', 'uv'], arrs = {}, idx = [];
  let off = 0;
  for (const n of names) arrs[n] = [];
  for (const g of list) {
    for (const n of names) arrs[n].push(...g.attributes[n].array);
    for (const i of g.index.array) idx.push(i + off);
    off += g.attributes.position.count; g.dispose();
  }
  out.setAttribute('position', new THREE.Float32BufferAttribute(arrs.position, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(arrs.normal, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(arrs.uv, 2)); out.setIndex(idx);
  return out;
}

export const WORLDS_ICECAVE = [IceCave];
