// AEIOU 3D - nature worlds: FIREFLY FOREST (high definition). A clearing in a forest at night: big gnarled broadleaf trees
// (smooth tapered bark tubes with glowing furrows, roots flaring into the ground, forking boughs -> branches -> twigs, leaf
// clusters with glowing veins, translucent when backlit) and conifers (whorls of drooping boughs with layered needle
// sprays), three hero trees at the clearing's edge (moss, hanging vines, glowing shelf fungi), a forest floor of curved grass
// blades, ferns with pinnate fronds, flowers that open, glowing mushrooms (smooth caps, gills, spots) puffing spores, fallen
// logs and mossy stones, mist layers, moonlight shafts, distant tree-line silhouettes, stars, and THOUSANDS of fireflies:
// soft glow halos, and the near ones are real little beetles (shell, pronotum, beating wings, a glowing lantern).
//
// Everything is built once (CPU) and animated on the GPU from a handful of uniforms; update() only does the music logic.
// Music (real firefly synchrony):
//   kick      = a wave of blinks spreads from a point through the swarm (and runs along the ground, up the trunks' bark
//               furrows and out to the leaves; the grass and ferns bow away from it); between kicks a soft own glow
//   hats      = individual twinkles / snare = a cluster of fireflies bursts upward / bass = trees + grass sway, a wind gust
//               rolls through the forest once per bar
//   spectrum  = fireflies answer by height (lows near the ground .. highs up in the canopy)
//   build     = the swarm gathers into a rising spiral vortex in the clearing, blinking faster and faster; flowers open
//   DROP      = the swarm bursts outward in a sphere of light, the whole forest's edges flash (a ring of light runs out
//               through trunks, leaves and ground), mushrooms pop + spore burst, flowers burst open
//   breakdown = sparse slow fireflies drifting, more mist and moonlight
//   pressure  = the swarm is blown outward / vacuum pulls it into the centre and twists it
// Variants (camera): 0 CLEARING (inside the swarm) / 1 GROUND (low in the grass and mushrooms) / 2 CANOPY (up in the
//           branches) / 3 FOREST (wide view of the whole clearing).
import * as THREE from 'three';
import { TAU, clamp, gauss, smooth, add, sub, scl, dot, cross, len, norm } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';

const Q = new URLSearchParams(location.search);
const FV = Q.get('fv');                                // test hook: ?fv=2 forces a variant
const NF = 9000;                                       // fireflies (glow halos)
const NBODY = 300;                                     // ... of which the first NBODY (homed in the clearing) have real bodies
const NG = 5600;                                       // grass blades
const NSP = 1600;                                      // spores
const NMIST = 160, NSTAR = 900;
const CLR = 9;                                         // clearing radius
const NB = 12;                                         // spectrum bands (by height)
const KS = 24;                                         // kick-wave speed (m/s)
const MOON = [-26, 30, 34];

const COMMON = /* glsl */`
  uniform float uT, uTf, uBeat, uMaster, uBright, uBase, uHat, uSuck, uTwist, uBreath, uPx, uScale, uSway, uFlash, uHigh, uSwI, uBloom;
  uniform vec3 uPc, uC0, uC1, uC2, uMoonD, uSw;
  uniform vec4 uK0, uK1, uSn, uDrop;
  uniform vec2 uKa, uWind;
  #define PI2 6.2831853
  float sq(float x) { return x * x; }
  float h1(float n) { return fract(sin(n) * 43758.5453); }
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash2(i), hash2(i + vec2(1., 0.)), f.x), mix(hash2(i + vec2(0., 1.)), hash2(i + vec2(1., 1.)), f.x), f.y); }
  float fbm(vec2 p) { return .55 * vnoise(p) + .3 * vnoise(p * 2.03 + 7.1) + .15 * vnoise(p * 4.1 + 3.3); }
  vec3 warp(vec3 p, float k) {                // the air pressure: breathe out / sucked in + twisted (k = how loose)
    vec3 q = p - uPc; float r = length(q), f = exp(-r / 22.) * k;
    float a = uTwist * .5 * f, c = cos(a), s = sin(a);
    q.xy = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    return uPc + q * (1. + .12 * uBreath * f - .45 * uSuck * f);
  }
  float wave(vec4 K, float amp, float D, float wd) {   // one kick-wave of light (D = distance travelled to here)
    float e = uT - K.w; if (e < 0. || e > 5.) return 0.;
    float x = D - e * ${KS.toFixed(1)};
    return amp * (exp(-x * x * wd) + .35 * step(x, 0.) * exp(x * .25) * exp(-e * 1.5)) * exp(-e * .55);
  }
  vec2 swayAt(vec2 base, float ph) {          // wind: a slow drift + a gust that rolls through the forest once per bar
    float g = sin(PI2 * uBeat / 4. - dot(base, uWind) * .09 + ph * .2);
    float s = (.18 + 1.25 * uSway) * (.45 * sin(uT * .5 + ph) + .7 * g);
    return uWind * s + vec2(-uWind.y, uWind.x) * .25 * s * sin(uT * 1.3 + ph * 3.);
  }
  float dfade(float d) { return mix(1., .3, smoothstep(30., 80., d)); }
  float dropE() { return uT - uDrop.w; }
  float dropRing(float D) { float de = dropE(); return de > 0. && de < 6. ? exp(-sq(D - de * 30.) * .05) * exp(-de * 1.6) : 0.; }
  float swarmLight(vec3 p) { return uSwI * exp(-length(p - uSw) / 9.); }
`;
// fragment-only: a dithered cut-away of surfaces right in front of the eye (the camera / VR head passes through leaves)
const FRAG = /* glsl */`
  void nearCut(float d) { if (d < .22 + .3 * hash2(floor(gl_FragCoord.xy))) discard; }
  vec3 moonC() { return mix(vec3(.55, .72, 1.), uC2, .3); }
`;

// ---------------------------------------------------------------------------------------------- wood + stone (opaque)
// trunks, boughs, branches, twigs, roots, fallen logs (+ end caps with growth rings) and stones: one merged mesh
const SOLID_V = /* glsl */`${COMMON}
  attribute vec4 aT;                          // tree base x, y, distance from the root, glow weight
  attribute vec4 aU;                          // tree height (0 = static), phase, kind (0 bark 1 root 2 log 3 stone 4 log end), hero
  attribute vec4 aB;                          // u around (0..1), v along (m), radius, furrow count
  varying vec3 vN, vV, vP; varying vec4 vB; varying float vK, vH, vKind, vHero, vDr, vDist, vSw, vGl;
  void main() {
    vec3 p = position; float H = aU.x, h = H > 0. ? clamp(p.z / H, 0., 1.2) : 0.;
    if (H > 0.) {
      p.xy += swayAt(aT.xy, aU.y) * h * h * H * .06;
      p.xy += .03 * h * h * sin(uT * 2.3 + aU.y * 40. + p.z) * (1. + uSway) * step(.05, 1. - aB.z * 8.);
    }
    p = warp(p, .25);
    float D = length(aT.xy - uK0.xy) + aT.z, D1 = length(aT.xy - uK1.xy) + aT.z;
    vK = wave(uK0, uKa.x, D, .3) + wave(uK1, uKa.y, D1, .3);
    vDr = dropRing(length(aT.xy - uDrop.xy) + aT.z);
    vec4 w = modelMatrix * vec4(p, 1.); vec3 vw = cameraPosition - w.xyz;
    vDist = length(vw); vV = transpose(mat3(modelMatrix)) * vw; vN = normal; vP = p;
    vB = aB; vH = h; vKind = aU.z; vHero = aU.w; vGl = aT.w;
    vSw = swarmLight(p) * (.35 + .65 * max(dot(normal, normalize(uSw - p)), 0.));
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const SOLID_F = /* glsl */`${COMMON}${FRAG}
  varying vec3 vN, vV, vP; varying vec4 vB; varying float vK, vH, vKind, vHero, vDr, vDist, vSw, vGl;
  void main() {
    nearCut(vDist);
    vec3 n = normalize(vN), v = normalize(vV);
    float ndv = clamp(dot(n, v), 0., 1.), fr = pow(1. - ndv, 2.2), md = max(dot(n, uMoonD), 0.);
    float tex, line;
    if (vKind < 2.5) {                        // bark: plates split by furrows that follow the grain, broken by cross cracks
      float N = vB.w, a = vB.x * N, al = vB.y;
      // furrows wander, pinch and widen (domain-warped), plates are broken by cross cracks
      float f = a + 1.3 * (vnoise(vec2(a * .45, al * .42)) - .5) + .6 * (vnoise(vec2(a * 1.1 + 3., al * 1.05)) - .5);
      float aa = fwidth(a) + fwidth(al) * .3;                // anti-aliasing: far furrows melt into an average glow
      float dd = abs(fract(f + .5) - .5);                    // distance to the nearest furrow (in plate widths)
      float wf = .025 + .07 * vnoise(vec2(a * 1.7 + 9., al * 2.3));
      float fur = 1. - smoothstep(wf, wf + aa * 1.5 + .02, dd);
      float brk = fbm(vec2(floor(f + .5) * 7.3, al * 1.6));
      float crk = (1. - smoothstep(0., aa * 2. + .03, abs(brk - .55))) * smoothstep(.5, .15, dd) * .5;
      line = mix(fur + crk, .14, smoothstep(.1, .3, aa));
      tex = (1. - .75 * line) * (.6 + .8 * fbm(vec2(al * 4.3, a * 1.7)));
    } else if (vKind < 3.5) {                 // stone: mottled, with thin glowing veins of lichen
      float s = fbm(vP.xy * 2.6 + vP.z * 1.9);
      tex = .55 + .8 * s; line = smoothstep(.035, 0., abs(fbm(vP.xy * 1.4 - vP.z * 1.7 + 4.) - .5));
    } else {                                  // log end: growth rings + radial checks
      float r = vB.z;
      line = exp(-sq((fract(r * 13. + .2 * vnoise(vP.xy * 3.)) - .5) * 5.)) * .7 + smoothstep(.93, 1., r);
      tex = .9 + .4 * vnoise(vP.xy * 9.);
    }
    // moss: on the upper side of logs, stones and roots, and on the hero trunks (low down, more on one side)
    float mossy = vKind > .5 && vKind < 3.5 ? 1. : vHero * smoothstep(7., 1., vP.z);
    float mm = smoothstep(.5, .75, fbm(vP.xy * 1.9 + vP.z * 1.3) * .8 + max(n.z, 0.) * .55 + .25 * n.y * vHero) * mossy;
    vec2 mq = vec2(vP.x + vP.z * .7, vP.y - vP.z * .6) * 28., mi = floor(mq);      // moss: soft round tufts with glowing tips
    float speck = smoothstep(.32, .05, length(fract(mq) - .5 - (vec2(hash2(mi), hash2(mi + 5.3)) - .5) * .4)) * step(.35, hash2(mi + 1.7)) * (1. - smoothstep(.2, .6, fwidth(mq.x)));
    vec3 barkC = mix(mix(uC2, vec3(.1, .9, .6), .35), uC1, smoothstep(.3, 1., vH));
    vec3 mossC = mix(vec3(.25, 1., .45), uC0, .3);
    vec3 hot = vec3(.9, 1., .6);
    float k = vK + uFlash * .8 + vDr;
    // (the output is sRGB: linear .003 already reads as a dark grey, so the body terms stay tiny and the glow does the work)
    float ndv2 = 1. - ndv; fr = ndv2 * ndv2 * ndv2;
    vec3 col = vec3(.0012, .0014, .002) * tex + moonC() * md * md * tex * .012;            // moonlit bark
    col += barkC * tex * vSw * .025;                                                     // the swarm's warm light
    col += mix(barkC, hot, clamp(k, 0., 1.) * .35) * line * vGl * (uBase * .16 + vK * .55 + uFlash * .8 + vDr * 1. + .03 * vSw);   // furrows glow
    col += mix(barkC, hot, clamp(k, 0., 1.) * .4) * fr * (uBase * .5 + vK * .5 + uFlash * 1.4 + vDr * 1. + .03 * md + .1 * vSw);   // rim
    col = mix(col, mossC * (.002 + .35 * speck * (uBase * .7 + vK * 1.2 + .5 * uFlash) + .008 * md + .02 * vSw) + fr * mossC * .06 * uBase, mm * .85);
    gl_FragColor = vec4(col * dfade(vDist) * uBright * uMaster, 1.);
  }`;

// ---------------------------------------------------------------------------------------------- foliage cards (opaque cut-outs)
// kind 0 fern frond / 1 conifer needle spray / 2 broadleaf leaf / 3 hanging vine. The shape is drawn in the fragment shader.
const FOL_V = /* glsl */`${COMMON}
  attribute vec2 aUV; attribute vec4 aF, aA, aS;   // aF: kind, random, size (m), hue  aA: anchor xyz, phase  aS: tree base xy, H, dist from root
  varying vec2 vUV; varying vec4 vF; varying vec3 vN, vV; varying float vK, vDr, vDist, vSw, vH;
  void main() {
    vec3 p = position, A = aA.xyz; float kind = aF.x, H = aS.z;
    vec3 off = p - A;
    if (kind < .5) {                          // fern: rooted in the ground, sways + bows away from the kick wave like the grass
      float hf = clamp(length(off) / (aF.z + .01), 0., 1.), w = hf * hf * aF.z;
      vec2 gust = uWind * sin(dot(A.xy, uWind) * .4 - uT * 2.1 + aF.y * 2.) * (.1 + .4 * uSway);
      p.xy += (swayAt(A.xy, aA.w) * .25 + gust) * w;
      vec2 d0 = A.xy - uK0.xy, d1 = A.xy - uK1.xy; float l0 = length(d0) + .01, l1 = length(d1) + .01;
      float k0 = wave(uK0, uKa.x, l0, .25), k1 = wave(uK1, uKa.y, l1, .25);
      p.xy += (d0 / l0 * k0 + d1 / l1 * k1) * .25 * w; p.z -= (k0 + k1) * .06 * w;
      float de = dropE(), dr = de > 0. && de < 5. ? exp(-sq(length(A.xy - uDrop.xy) - de * 30.) * .04) * exp(-de * 1.8) : 0.;
      p.xy += normalize(A.xy - uDrop.xy + .01) * dr * .6 * w;
    } else {                                  // on a tree: follows the bough's sway at the anchor's height, flutters round it
      p.xy += H > 0. ? swayAt(aS.xy, aA.w) * sq(clamp(A.z / H, 0., 1.2)) * H * .06 : vec2(0.);
      if (kind > 2.5) {                       // a vine: swings like a pendulum below its anchor
        float hang = max(A.z - position.z, 0.);
        p.xy += (uWind * (.3 * sin(uT * .9 + aA.w) + .5 * uSway * sin(PI2 * uBeat / 4. + aA.w)) + vec2(-uWind.y, uWind.x) * .25 * sin(uT * 1.3 + aA.w)) * hang * hang * .035;
      } else {
        float fl = sin(uT * (2.5 + 2. * aF.y) + aF.y * 40. + dot(A.xy, uWind) * .3) * (.05 + .22 * uSway) * (kind > 1.5 ? 1. : .4);
        p += normal * fl * length(off);
      }
    }
    p = warp(p, .25);
    float D = length(aS.xy - uK0.xy) + aS.w, D1 = length(aS.xy - uK1.xy) + aS.w;
    vK = wave(uK0, uKa.x, D, .3) + wave(uK1, uKa.y, D1, .3);
    vDr = dropRing(length(aS.xy - uDrop.xy) + aS.w);
    vec4 w4 = modelMatrix * vec4(p, 1.); vec3 vw = cameraPosition - w4.xyz;
    vDist = length(vw); vV = transpose(mat3(modelMatrix)) * vw; vN = normal;
    vSw = swarmLight(p); vUV = aUV; vF = aF; vH = H > 0. ? clamp(A.z / H, 0., 1.) : clamp(p.z, 0., 1.) * .3;
    gl_Position = projectionMatrix * viewMatrix * w4;
  }`;
const FOL_F = /* glsl */`${COMMON}${FRAG}
  varying vec2 vUV; varying vec4 vF; varying vec3 vN, vV; varying float vK, vDr, vDist, vSw, vH;
  void main() {
    nearCut(vDist);
    float kind = vF.x, x = vUV.x, y = vUV.y, ax = abs(x);
    float body = 1., glow = 0.;
    if (kind < .5) {                          // FERN: rachis + ~18 pairs of pinnae (lobed into pinnules), tapering to the tip
      float W = .98 * pow(max(sin(3.1416 * pow(clamp(y, 0., 1.), .75)), 0.), .7);
      float s = (y - ax * .2) * 19., cf = fract(s) - .5, aa = fwidth(s);
      float pw = (.4 + .07 * sin(ax * 52.)) * (1. - ax / max(W, .02)) + min(aa * .4, .25);   // far: pinnae merge into a solid frond
      float rach = .035 * (1. - .6 * y);
      bool pin = abs(cf) < pw && ax < W && y > .07;
      if (!pin && ax > rach) discard;
      float e = smoothstep(pw - .14 - aa, pw, abs(cf));
      glow = (ax < rach ? 1. : 0.) * .9 + mix(exp(-sq(cf / .07)) * .55 * (1. - ax) + e * .6, .35, smoothstep(.3, .8, aa));
      body = .7 + .3 * fract(s * .5);
    } else if (kind < 1.5) {                  // CONIFER spray (in metres): rachis, swept branchlets every 13 cm, needles splayed from them
      float L = vF.z, Wm = vF.w * (1. - .5 * y), xm = ax * Wm, ym = y * L;
      float W = Wm * (1. - .55 * y) * smoothstep(0., .1, ym) * (1. - smoothstep(.9, 1., y) * .5);
      float s = (ym - xm * .75) / .13, cf = fract(s) - .5, id = floor(s);
      float rr = h1(id * 3.1 + vF.y * 11.), We = W * (.75 + .25 * rr);
      float bw = .5 * (1. - xm / max(We, .02));
      float nq = (xm + abs(cf) * .13 * .9) / .016, aa = fwidth(nq), nd = abs(fract(nq) - .5);
      float far = smoothstep(.3, .8, aa);
      bool ok = xm < We && ((abs(cf) < bw + far * .12 && (nd < .22 + far)) || abs(cf) < .07);
      if (!ok && xm > .012) discard;
      float tip = smoothstep(.55, 1., xm / max(We, .02));
      glow = (xm < .012 ? .7 : 0.) + (abs(cf) < .07 ? .35 : 0.) * (1. - far * .6) + mix(smoothstep(.15, .0, nd) * .35, .1, far) + tip * .9;
      body = .7 + .3 * rr;
    } else if (kind < 2.5) {                  // LEAF SPRAY: a twiglet carrying 7 leaves (pointed ovals, serrated, midrib + veins)
      vec2 P = vec2(x * .38, y);
      bool hit = abs(P.x) < .01 * (1. - y) + .004 && y < .84;
      if (hit) glow = .5;
      float aa = fwidth(y) * 3.;
      for (int i = 0; i < 7; i++) {
        float fi = float(i), sd = mod(fi, 2.) * 2. - 1., rr = h1(fi * 3.7 + vF.y * 17.);
        vec2 A = i == 6 ? vec2(0., .8) : vec2(0., .1 + fi * .115);
        float ang = i == 6 ? (rr - .5) * .3 : sd * (.8 - .06 * fi + .35 * (rr - .5));
        float Ll = (i == 6 ? .22 : .3 - .012 * fi) * (.85 + .3 * rr);
        vec2 d = vec2(sin(ang), cos(ang)), q = P - A;
        float u = dot(q, d) / Ll, v = (d.y * q.x - d.x * q.y) / Ll;
        if (u < 0. || u > 1.) continue;
        float W = .27 * pow(max(sin(3.1416 * pow(u, .7)), 0.), .85) * (1. + .08 * sin(u * 38.)) + .006 * step(u, .12);
        if (abs(v) < W) {
          hit = true;
          float sv = u * 6.5 - abs(v) * 7., vc = abs(fract(sv) - .5), av = abs(v) / max(W, .001);
          glow = mix(exp(-sq(v / .022)) * .9 + smoothstep(.09 + aa, .0, vc) * .45 * (1. - av) + smoothstep(.72 - aa * 4., 1., av) * .9, .4, smoothstep(.1, .3, aa));
          body = .65 + .35 * vnoise(vec2(u * 9., v * 30.) + fi * 7. + vF.y * 50.);
        }
      }
      if (!hit) discard;
    } else {                                  // VINE: a wavy stem with alternate heart-shaped leaves
      float L = vF.z, yl = y * L, sx = .3 * sin(yl * 2.7 + vF.y * 9.);
      float ci = floor(yl * 3.2), cyy = fract(yl * 3.2) - .5, sd = mod(ci, 2.) * 2. - 1.;
      vec2 lp = vec2((x - sx - sd * .45) / .5, cyy / .45);
      float hrt = length(vec2(lp.x, lp.y * 1.2 - abs(lp.x) * .5));
      bool stem = abs(x - sx) < .09, leaf = hrt < .8 && step(.25, h1(ci * 7.3 + vF.y)) > 0.;
      if (!stem && !leaf) discard;
      glow = stem ? .7 : smoothstep(.55, .8, hrt) * .8 + exp(-sq(lp.x * sd / .1)) * .5;
      body = .8;
    }
    vec3 n = normalize(vN), v = normalize(vV);
    float md = abs(dot(n, uMoonD)), tr = pow(max(dot(-v, uMoonD), 0.), 5.);    // moonlit / looking through it at the moon
    vec3 c0 = kind < .5 ? mix(vec3(.15, .95, .55), uC2, .3) : kind < 1.5 ? mix(vec3(.1, .75, .65), uC2, .45) : kind < 2.5 ? mix(mix(vec3(.3, 1., .35), uC1, .35), uC0, vF.w * .4) : mix(vec3(.4, 1., .5), uC0, .4);
    vec3 hot = vec3(.95, 1., .6);
    float k = clamp(vK + vDr + uFlash * .7, 0., 1.);
    vec3 col = c0 * body * (.002 + .012 * md + .06 * tr + .03 * vSw + .25 * vK);              // translucent blade lit by moon + fireflies
    col += mix(c0, hot, k * .5) * glow * (uBase * .45 + vK * 1.3 + uFlash * 1.1 + vDr * 1.4 + .12 * tr + .05 * vSw + uHigh * .15 * vH);
    gl_FragColor = vec4(col * dfade(vDist) * uBright * uMaster, 1.);
  }`;

// ---------------------------------------------------------------------------------------------- grass blades (opaque)
const GRASS_V = /* glsl */`${COMMON}
  attribute vec4 aG;                          // height along the blade 0..1, blade height, random, wide
  attribute vec3 aP;                          // base xy, across (-1..1)
  varying float vH, vK, vX, vDist, vSw, vDr; varying vec3 vN, vV;
  void main() {
    vec3 p = position; float hf = aG.x, w = hf * hf * aG.y;
    vec2 gust = uWind * sin(dot(aP.xy, uWind) * .4 - uT * 2.1 + aG.z * 2.) * (.12 + .5 * uSway);
    p.xy += (swayAt(aP.xy, aG.z * 6.) * .45 + gust) * w;
    vec2 d0 = aP.xy - uK0.xy, d1 = aP.xy - uK1.xy; float l0 = length(d0) + .01, l1 = length(d1) + .01;
    float k0 = wave(uK0, uKa.x, l0, .25), k1 = wave(uK1, uKa.y, l1, .25);
    p.xy += (d0 / l0 * k0 + d1 / l1 * k1) * .35 * w;                 // the grass bows away from the blink-wave
    float de = dropE(), dr = de > 0. && de < 5. ? exp(-sq(length(aP.xy - uDrop.xy) - de * 30.) * .04) * exp(-de * 1.8) : 0.;
    p.xy += normalize(aP.xy - uDrop.xy + .01) * dr * .8 * w;
    p = warp(p, .2);
    vec4 w4 = modelMatrix * vec4(p, 1.); vec3 vw = cameraPosition - w4.xyz;
    vDist = length(vw); vV = transpose(mat3(modelMatrix)) * vw; vN = normal;
    vH = hf; vK = k0 + k1; vDr = dr; vX = aP.z; vSw = swarmLight(p);
    gl_Position = projectionMatrix * viewMatrix * w4;
  }`;
const GRASS_F = /* glsl */`${COMMON}${FRAG}
  varying float vH, vK, vX, vDist, vSw, vDr; varying vec3 vN, vV;
  void main() {
    nearCut(vDist * 1.6);
    float ax = abs(vX), edge = smoothstep(.45, 1., ax), mid = exp(-ax * ax * 25.);
    vec3 n = normalize(vN); float md = abs(dot(n, uMoonD)), tr = pow(max(dot(-normalize(vV), uMoonD), 0.), 5.);
    vec3 c = mix(mix(vec3(.05, .5, .28), uC2, .35), mix(vec3(.45, 1., .35), uC1, .3), vH);
    float k = clamp(vK + vDr, 0., 1.);
    vec3 col = c * (.002 + .012 * md + .05 * tr + .03 * vSw) * (.4 + .6 * vH);
    col += mix(c, vec3(1., 1., .55), k * .5) * (edge * .55 + mid * .25 + vH * vH * .5) * (uBase * .4 + vK * 1.3 + (uFlash + vDr) * .6) * vH;
    gl_FragColor = vec4(col * mix(1., .25, smoothstep(10., 30., vDist)) * uBright * uMaster, 1.);
  }`;

// ---------------------------------------------------------------------------------------------- forest floor (opaque)
const GROUND_V = /* glsl */`${COMMON}
  varying vec3 vP; varying float vDist;
  void main() { vP = position; vec4 w = modelMatrix * vec4(position, 1.); vDist = length(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`;
const GROUND_F = /* glsl */`${COMMON}
  uniform vec3 uPool[7]; uniform float uShaft;
  varying vec3 vP; varying float vDist;
  void main() {
    vec2 xy = vP.xy; float r = length(xy);
    float moss = smoothstep(.4, .75, fbm(xy * .33)), litter = fbm(xy * 2.1 + 3.), fine = vnoise(xy * 9.);
    vec2 sc = xy * 9., si = floor(sc);                                       // glowing moss sporophytes: soft round glints
    float speck = smoothstep(.13, .03, length(fract(sc) - .5 - (vec2(hash2(si), hash2(si + 1.9)) - .5) * .6)) * step(.8, hash2(si + 3.3)) * moss * (1. - smoothstep(.15, .5, fwidth(sc.x)));
    vec3 mossC = mix(vec3(.2, .9, .45), uC2, .35);
    vec3 col = vec3(.0015, .0017, .0022) * (.5 + .9 * litter) * (.8 + .4 * fine) + mossC * moss * .0025;
    // leaf litter: fallen leaves (outlined ovals) scattered in cells
    vec2 lc = xy * 3.2, li = floor(lc), lf = fract(lc) - .5 - (vec2(hash2(li), hash2(li + 2.3)) - .5) * .5;
    float la = hash2(li + 9.1) * 6.283, ca = cos(la), sa = sin(la), ls = .6 + .5 * hash2(li + 6.6);
    vec2 lq = vec2(ca * lf.x - sa * lf.y, sa * lf.x + ca * lf.y) / ls;
    float lw = .11 * max(1. - sq(lq.x / .3), 0.), lfw = fwidth(lc.x);                     // pointed leaf outline
    float lit = step(.45, hash2(li + 4.4)) * (1. - smoothstep(.3, .6, lfw)) * step(abs(lq.x), .3);
    float lout = (1. - smoothstep(0., .015 + lfw, abs(abs(lq.y) - lw))) * lit + (1. - smoothstep(0., .01 + lfw, abs(lq.y))) * lit * step(abs(lq.y), lw) * .5;
    float lin = step(abs(lq.y), lw) * lit;
    col = mix(col, vec3(.004, .0045, .004) * (.6 + litter), lin * .7);
    col += mix(mossC, vec3(.8, .9, .5), .5) * lout * (.004 + uBase * .02);
    float pool = 0.;
    for (int i = 0; i < 7; i++) { vec2 d = xy - uPool[i].xy; pool += exp(-dot(d, d) / (uPool[i].z * uPool[i].z)); }
    col += moonC() * pool * uShaft * (.5 + .5 * litter) * .25;
    float k = wave(uK0, uKa.x, length(xy - uK0.xy) + uK0.z * .6, .22) + wave(uK1, uKa.y, length(xy - uK1.xy) + uK1.z * .6, .22);
    float dr = dropRing(length(xy - uDrop.xy));
    col += mossC * (speck * (uBase * .6 + k * 2. + dr * 2.) + moss * (k * .03 + dr * .04));
    col += mix(mossC, vec3(.9, 1., .6), .4) * (k * .02 + dr * .03) * (.5 + litter);
    col += mix(vec3(.8, 1., .4), uC0, .3) * swarmLight(vP + vec3(0., 0., 1.5)) * .0035 * (.6 + .6 * litter);
    gl_FragColor = vec4(col * smoothstep(62., 34., r) * uBright * uMaster, 1.);
  }`;
const MOONC = /* glsl */`vec3 moonC() { return mix(vec3(.55, .72, 1.), uC2, .3); }`;

// ---------------------------------------------------------------------------------------------- mushrooms, shelf fungi, flowers
const MUSH_V = /* glsl */`${COMMON}
  attribute vec4 aC;                          // base xyz, cap height
  attribute vec4 aM;                          // random, part (0 stem 1 cap 2 gills 3 shelf top 4 petal 5 flower stem), hue, -
  attribute vec4 aL;                          // around (0..1), profile t, petal across, petal size
  uniform float uMush;
  varying float vI, vHue, vPop, vPart, vDist; varying vec2 vL; varying vec3 vN, vV;
  void main() {
    float part = aM.y;
    float de = dropE(), pop = de > 0. && de < 4. ? exp(-de * 2.2) * sin(min(de * 9., 3.1416)) * 1.6 + exp(-de * 1.2) * .4 : 0.;
    float kb = wave(uK0, uKa.x, length(aC.xy - uK0.xy), .4) + wave(uK1, uKa.y, length(aC.xy - uK1.xy), .4);
    vec3 p, nrm = normal;
    if (part > 3.5 && part < 4.5) {           // a petal: closed bud -> open star (tips curl back), opens with uBloom
      float th = aL.x * PI2, s = aL.y, wv = aL.z, sz = aL.w;
      float open = clamp(uBloom * (.75 + .5 * aM.x) + kb * .2 + pop * .5, 0., 1.15);
      float phi = mix(1.42, .2, open) - .55 * s * open;
      vec3 o = vec3(cos(th), sin(th), 0.), tg = vec3(-sin(th), cos(th), 0.), ax = o * cos(phi) + vec3(0., 0., sin(phi));
      float r = s * sz;
      p = aC.xyz + vec3(0., 0., aC.w) + ax * r * (1. - .25 * s * s) + tg * wv * sz * .42 * sin(3.1416 * min(s * 1.1, 1.)) + vec3(0., 0., 1.) * abs(wv) * sz * .1 * (1. - open * .5);
      nrm = normalize(cross(tg, ax));
    } else {
      vec3 l = position - aC.xyz;
      float cap = part > .5 && part < 3.5 ? 1. : 0.;
      float s = 1. + pop * (.12 + .3 * cap) + .12 * kb * cap;
      l *= s; l.z += cap * pop * .15 * step(part, 2.5);
      p = aC.xyz + l;
    }
    if (part > 3.5) { float hh = max(p.z - aC.z, 0.); p.xy += (swayAt(aC.xy, aM.x * 6.) * .5 + uWind * sin(uT * 2.3 + aM.x * 20.) * .1) * hh * hh * 1.5; }
    p = warp(p, .2);
    vec4 w4 = modelMatrix * vec4(p, 1.); vec3 vw = cameraPosition - w4.xyz;
    vDist = length(vw); vV = transpose(mat3(modelMatrix)) * vw; vN = nrm;
    float breathe = .6 + .4 * sin(uT * (.6 + aM.x) + aM.x * 30.);
    float glowPart = part < .5 ? .35 : part < 3.5 ? 1. : part < 4.5 ? .8 : .15;
    vI = (uBase * 2.4 * breathe * glowPart + uMush * 1.1 * glowPart + kb * .7 + pop * .5 + (part > 3.5 ? uBloom * .25 + uHat * .5 * step(.75, h1(aM.x * 99. + floor(uT * 8.))) : 0.));
    vHue = aM.z; vPop = clamp(pop + kb * .5, 0., 1.); vPart = part; vL = part > 3.5 && part < 4.5 ? aL.zy : aL.xy;
    gl_Position = projectionMatrix * viewMatrix * w4;
  }`;
const MUSH_F = /* glsl */`${COMMON}${FRAG}
  varying float vI, vHue, vPop, vPart, vDist; varying vec2 vL; varying vec3 vN, vV;
  void main() {
    nearCut(vDist * 2.);
    vec3 n = normalize(vN), v = normalize(vV); if (!gl_FrontFacing) n = -n;
    float fr = sq(1. - abs(dot(n, v)));
    vec3 c = mix(mix(vec3(.2, .8, 1.), uC0, .45), mix(vec3(1., .3, .9), uC1, .4), vHue);
    c = pow(max(c, 0.) / max(max(c.r, c.g), max(c.b, .01)), vec3(1.7));      // keep it saturated (bioluminescent, never chalky)
    float g;
    if (vPart < .5) {                         // stem: translucent, fibrous, a ring (annulus) near the top
      g = .05 + .03 * sin(vL.x * 140.) + .35 * exp(-sq((vL.y - .82) * 14.)) + fr * .45 + .12 * vL.y;
      c = mix(c, vec3(.7, .9, 1.), .25);
    } else if (vPart < 1.5 || (vPart > 2.5 && vPart < 3.5)) {   // cap / shelf top: glows through toward the rim, fresnel rim, spots
      vec2 gc = vec2(vL.x * (vPart > 2.5 ? 7. : 11.), vL.y * 4.);
      vec2 id = floor(gc), fc = fract(gc) - .5 - (vec2(hash2(id), hash2(id + 3.1)) - .5) * .5;
      float spot = smoothstep(.2, .1, length(fc * vec2(1., 1.4))) * step(.45, hash2(id + 7.7)) * step(.12, vL.y);
      float rings = vPart > 2.5 ? .3 * exp(-sq((fract(vL.y * 5.) - .5) * 5.)) : 0.;
      float sss = pow(max(1. - vL.y, 0.), 1.6);
      g = .04 + .55 * sss + fr * .8 + spot * 1.3 + rings + .06 * fbm(vL * vec2(20., 6.));
    } else if (vPart < 2.5) {                 // gills: fine radial lamellae under the cap, brightest at the rim
      float gl = exp(-sq((fract(vL.x * 64.) - .5) / .16)) * (1. - smoothstep(.3, .8, fwidth(vL.x * 64.)));
      g = (.12 + gl * .9) * (.3 + .7 * vL.y);
    } else if (vPart < 4.5) {                 // petal: veins + bright edge + glowing heart
      float aw = abs(vL.x), vein = exp(-sq((fract(vL.x * 2.5 + .5) - .5) / .09));
      g = .12 + .9 * (1. - vL.y) * (1. - vL.y) + .25 * vein * (1. - vL.y) + smoothstep(.55, 1., aw) * .5 + fr * .4;
      c = mix(c, pow(max(mix(vec3(1., .75, .3), uC1, .3), 0.), vec3(1.3)), .4);
    } else { g = .08 + fr * .3; c = mix(vec3(.2, .8, .4), uC2, .4); }
    vec3 col = mix(c, vec3(1., .95, .8), vPop * .25) * g * vI * .34;
    gl_FragColor = vec4(col * dfade(vDist) * uBright * uMaster, 1.);
  }`;

// ---------------------------------------------------------------------------------------------- spores + cap halos
const SPORE_V = /* glsl */`${COMMON}
  attribute vec4 aR;                          // random, random, kind (0 spore, 1 cap halo), size
  uniform float uMush, uSpore;
  varying float vI, vKind, vR;
  void main() {
    vec3 p = position; float I;
    float de = dropE(), pop = de > 0. && de < 5. ? exp(-de * 1.5) : 0.;
    if (aR.z < .5) {                          // spores: rise slowly from the ground, drift, fade in/out (they loop)
      float f = fract(aR.x * 7.31 + uTf * (.015 + .025 * aR.y));
      p.z += f * (6. + 5. * aR.y) + pop * 4. * aR.y;
      p.xy += vec2(sin(uTf * .3 + aR.x * 40.), cos(uTf * .23 + aR.y * 50.)) * (.6 + 1.5 * f);
      p.xy += normalize(p.xy - uDrop.xy + .01) * pop * 5. * aR.x;
      I = sin(3.1416 * f) * (.25 + .75 * step(aR.x, uSpore)) * (.5 + .5 * sin(uT * 2. + aR.y * 60.));
      I = I * .9 + pop * 1.5 * step(aR.x, .7) + uHat * 1.2 * step(.9, h1(aR.y * 977. + floor(uT * 12.)));
    } else {                                  // a soft halo round each glowing cap / flower
      float kb = wave(uK0, uKa.x, length(p.xy - uK0.xy), .4) + wave(uK1, uKa.y, length(p.xy - uK1.xy), .4);
      I = (uBase * 1.1 + uMush * .5) * (.6 + .4 * sin(uT * (.6 + aR.x) + aR.x * 30.)) + kb * .3 + pop * .35;
    }
    p = warp(p, .5);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    vI = I * dfade(-mv.z) * mix(1., smoothstep(1., 4.5, -mv.z), aR.z); vKind = aR.z; vR = aR.y;
    gl_PointSize = clamp(aR.w * uPx * uScale * (1. + aR.z * pop * .5) / -mv.z, 1., 120.);
    gl_Position = projectionMatrix * mv;
  }`;
const SPORE_F = /* glsl */`${COMMON}
  varying float vI, vKind, vR;
  void main() { vec2 d = gl_PointCoord - .5; float r2 = dot(d, d) * 4.; if (r2 > 1.) discard;
    float g = vKind > .5 ? (exp(-r2 * 4.) - exp(-4.)) * .3 : exp(-r2 * 5.) * .6 + exp(-r2 * 40.);
    vec3 c = vKind > .5 ? mix(mix(vec3(.2, .8, 1.), uC0, .45), mix(vec3(1., .3, .9), uC1, .4), vR) : mix(vec3(.7, 1., .8), uC0, .35);
    gl_FragColor = vec4(c * g * vI * uBright * uMaster, 1.); }`;

// ---------------------------------------------------------------------------------------------- THE FIREFLIES
// one flight path + light function shared by the glow halos (points) and the close-up bodies (instanced meshes)
const FLYFN = /* glsl */`
  uniform float uVortex, uDens, uRate, uSpec[${NB}], uSnA, uKick;
  vec3 flyPos(vec3 h, vec4 aR, float tf, float t, out float sw, out float dk) {
    float s = .6 + .8 * aR.y, tt = tf * s;     // smooth wandering path round home (two octaves of slow sines per axis)
    vec3 q = h + vec3(sin(tt * .23 + aR.x * 40.) * 1.9 + sin(tt * .61 + aR.z * 30.) * .7,
                      cos(tt * .19 + aR.y * 50.) * 1.9 + sin(tt * .53 + aR.w * 20.) * .7,
                      sin(tt * .29 + aR.z * 60.) * .8 + sin(tt * .71 + aR.x * 70.) * .3);
    q.z = max(q.z, .15);
    if (uVortex > .001) {                     // build: the swarm gathers into a rising spiral vortex in the clearing
      float vz = mod(aR.w * 15. + tf * (.5 + .4 * aR.y), 15.);
      float arm = floor(aR.z * 4.), jr = (fract(aR.z * 4.) - .5);
      float a = arm * PI2 / 4. + vz * .5 + tf * (.7 + .6 * uVortex) + jr * .5;
      float vr = .8 + vz * .3 + jr * (.7 + vz * .08) + .25 * sin(tf * 2. + aR.y * 30.);
      vec3 v = vec3(cos(a) * vr, sin(a) * vr, .4 + vz + .3 * sin(aR.x * 50.));
      q = mix(q, v, smoothstep(aR.y * .6, aR.y * .6 + .4, uVortex));
    }
    float se = t - uSn.w; sw = 0.;            // snare: a cluster near the hit lifts upward
    if (se >= 0. && se < 4.) { float d = length(q - uSn.xyz); sw = exp(-d * d / 14.) * uSnA; float e = (1. - exp(-se * 4.)) * exp(-se * .7); q.z += sw * 4.5 * e; q.xy += (q.xy - uSn.xy) * sw * .4 * e; }
    float de = t - uDrop.w; dk = 0.;          // DROP: the swarm bursts outward in a sphere of light, then drifts back
    if (de >= 0. && de < 8.) {
      vec3 r = q - uDrop.xyz; float L = length(r) + .001; vec3 dir = r / L;
      float Rs = 17. + 9. * aR.x, o = 1. - exp(-de * 4.5), back = exp(-de * .45);
      q = mix(q, uDrop.xyz + dir * mix(L, Rs, o), back);
      dk = exp(-de * 3.5);
    }
    return warp(q, 1.);
  }
  float flyLight(vec3 q, vec4 aR, float sw, float dk, out float vk) {   // own slow flashes + the beat-locked waves of synchrony
    float own = pow(max(0., sin(uTf * uRate * (.55 + .7 * aR.y) + aR.x * 60.)), 12.);
    float soft = .035 + .025 * sin(uT * .9 + aR.z * 40.);
    float k = wave(uK0, uKa.x, length(q - uK0.xyz), .09) + wave(uK1, uKa.y, length(q - uK1.xyz), .09);
    int b = int(clamp(q.z / 14., 0., .999) * ${NB}.);
    float sp = uSpec[b]; sp = sp * sp * (.3 + 1.2 * aR.z);
    float tw = uHat * 2.2 * step(.9, h1(aR.w * 917. + floor(uT * 14.)));
    float se = uT - uSn.w;
    vk = clamp(k + dk + tw * .3, 0., 1.);
    return (soft + own * .9) * (1. - .45 * uVortex) + k * 2.3 * (1. - .55 * uVortex) + uKick * (.25 + .5 * aR.y) + sp + tw + sw * 1.6 * exp(-max(se, 0.) * 1.5) + dk * 2.;
  }
`;
const FLY_V = /* glsl */`${COMMON}${FLYFN}
  attribute vec4 aR;
  varying float vI, vK, vHot, vD;
  void main() {
    float sw, dk, vk; vec3 q = flyPos(position, aR, uTf, uT, sw, dk);
    float I = flyLight(q, aR, sw, dk, vk);
    vec4 mv = modelViewMatrix * vec4(q, 1.);
    float vis = step(aR.w, uDens);
    vI = I * vis * smoothstep(.15, .6, -mv.z) * mix(1., .8, smoothstep(25., 70., -mv.z)); vK = vk; vHot = step(.86, aR.z); vD = -mv.z;
    float sz = (.05 + .045 * aR.y) * (.6 + .6 * sqrt(min(I, 4.))) * (1. - .35 * uVortex) * (1. + .8 * dk);
    gl_PointSize = vis > 0. ? clamp(sz * uPx * uScale / -mv.z, 1.5, 48.) : 0.;
    gl_Position = vis > 0. ? projectionMatrix * mv : vec4(2., 2., 2., 1.);
  }`;
const FLY_F = /* glsl */`${COMMON}
  varying float vI, vK, vHot, vD;
  void main() { vec2 d = gl_PointCoord - .5; float r2 = dot(d, d) * 4.; if (r2 > 1.) discard;
    float halo = exp(-r2 * 5.) - exp(-5.), core = exp(-r2 * 45.) * smoothstep(.9, 3., vD);
    vec3 c = mix(mix(vec3(.75, 1., .2), uC0, .3), mix(vec3(.3, 1., .9), uC1, .5), vHot);
    vec3 col = c * halo * .13 + mix(vec3(1., 1., .7), vec3(1.), vK) * core;
    gl_FragColor = vec4(col * vI * uBright * uMaster, 1.); }`;
// the close-up beetles: body (opaque: head, pronotum with its spot, elytra with pale margins, glowing lantern) + wings
const BUG_V = /* glsl */`${COMMON}${FLYFN}
  attribute vec3 iH; attribute vec4 iR;
  attribute vec4 aW;                          // part (0 body 1 wing 2 antenna), wing span a, wing chord b, side
  varying float vI, vK, vPart, vHot; varying vec3 vL, vN, vV; varying vec2 vW;
  void main() {
    float sw, dk, vk, s2, d2;
    vec3 q = flyPos(iH, iR, uTf, uT, sw, dk), q0 = flyPos(iH, iR, uTf - .05, uT - .05, s2, d2);
    float I = flyLight(q, iR, sw, dk, vk);
    vec3 f = q - q0; f.z *= .4; f = length(f) > 1e-5 ? normalize(f) : vec3(1., 0., 0.);
    vec3 sd = normalize(cross(vec3(0., 0., 1.), f) + vec3(1e-4, 0., 0.)), up = cross(f, sd);
    vec3 l = position, ln = normal;
    if (aW.x > .5 && aW.x < 1.5) {            // wings beat ~11 Hz, hinged at the shoulders, swept back
      float ang = .25 + .9 * sin(uT * 70. + iR.x * 50.), a = aW.y, b = aW.z, sg = aW.w;
      vec3 span = vec3(-.28 * a, sg * a * cos(ang), a * sin(ang)) * .95;
      l = vec3(.12, .07 * sg, .1) + span + vec3(b * .3 * (1. - .45 * a), 0., 0.);
      ln = normalize(vec3(0., -sg * sin(ang), cos(ang)));
    }
    float L = .05 * (.85 + .3 * iR.z);
    vec3 p = q + (f * l.x + sd * l.y + up * l.z) * L;
    vec4 w4 = modelMatrix * vec4(p, 1.); vec3 vw = cameraPosition - w4.xyz; float dc = length(vw);
    float vis = step(iR.w, uDens) * step(dc, 4.5);           // further away the glow halo alone reads better
    vI = I; vK = vk; vPart = aW.x; vL = l; vW = aW.yz; vHot = step(.86, iR.z);
    vN = transpose(mat3(modelMatrix)) * (f * ln.x + sd * ln.y + up * ln.z); vV = transpose(mat3(modelMatrix)) * vw;
    gl_Position = vis > 0. ? projectionMatrix * viewMatrix * w4 : vec4(2., 2., 2., 1.);
  }`;
const BUG_F = /* glsl */`${COMMON}
  varying float vI, vK, vPart, vHot; varying vec3 vL, vN, vV; varying vec2 vW;
  void main() {
    vec3 n = normalize(vN), v = normalize(vV); if (!gl_FrontFacing) n = -n;
    float fr = sq(1. - abs(dot(n, v))), spec = pow(max(dot(reflect(-v, n), uMoonD), 0.), 24.);
    vec3 lan = mix(mix(vec3(.75, 1., .2), uC0, .3), mix(vec3(.3, 1., .9), uC1, .5), vHot);
    float I = min(vI, 3.5);
    vec3 col;
    if (vPart > .5 && vPart < 1.5) {          // wing membrane (additive pass)
      float vein = exp(-sq((fract(vW.y * 3. + vW.x * .6) - .5) / .08)) + exp(-sq(vW.x * 8. - 7.6));
      col = mix(vec3(.55, .75, 1.), lan, .35) * (.025 + .12 * vein + .1 * fr) * (.6 + .5 * I);
    } else {
      float x = vL.x, y = vL.y, z = vL.z;
      float lantern = smoothstep(-.22, -.3, x);
      float pron = smoothstep(.1, .14, x) * smoothstep(.36, .32, x);
      float marg = smoothstep(.1, .15, abs(y)) * step(0., z) * (1. - pron) * step(-.26, x);
      float suture = exp(-sq(y / .012)) * step(0., z) * step(x, .12) * step(-.26, x);
      float spot = smoothstep(.06, .03, length(vec2(x - .23, y * 1.4)));
      vec3 base = vec3(.03, .025, .02);
      base = mix(base, vec3(.32, .12, .08) * (1. - .85 * spot), pron);                  // pinkish pronotum, dark spot
      base = mix(base, vec3(.25, .2, .08), marg * .6);                                  // pale elytra margins
      col = base * (.4 + 1.6 * I * .25) + lan * lantern * (.25 + I * .9) * (1. + .6 * vK) + lan * fr * .25 * (.3 + .3 * I);
      col += vec3(.6, .75, 1.) * spec * .25 * (1. - lantern) + lan * suture * .08 * I;
      col += lan * smoothstep(-.1, -.25, x) * step(z, 0.) * .15 * I;                    // lantern light spilling forward under the belly
    }
    gl_FragColor = vec4(col * uBright * uMaster, 1.);
  }`;

// ---------------------------------------------------------------------------------------------- sky: dome, tree line, moon, shafts, mist, stars
const SKY_V = /* glsl */`${COMMON}
  varying vec3 vD;
  void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const SKY_F = /* glsl */`${COMMON}
  varying vec3 vD; uniform float uMoonI;
  void main() {
    float e = vD.z, hz = exp(-max(e, 0.) * 9.) * smoothstep(-.15, .02, e), mn = pow(max(dot(vD, uMoonD), 0.), 6.);
    vec3 c = mix(vec3(.12, .25, .45), uC2, .35) * (hz * .012 + mn * .012 * uMoonI) + mix(vec3(.1, .5, .4), uC1, .4) * hz * .003 * (1. + uFlash * 2.);
    gl_FragColor = vec4(c * uBright * uMaster, 1.);
  }`;
const LINE_V = /* glsl */`${COMMON}
  attribute vec2 aQ; attribute vec4 aR;       // aQ: card uv (-1..1, 0..1), aR: kind (0 conifer 1 broadleaf), random, layer haze, -
  varying vec2 vQ; varying vec4 vR;
  void main() { vQ = aQ; vR = aR; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const LINE_F = /* glsl */`${COMMON}
  varying vec2 vQ; varying vec4 vR;
  void main() {
    float x = vQ.x, y = vQ.y, ax = abs(x), rr = vR.y, shape;
    if (vR.x < .5) {                          // a conifer: ragged tiers narrowing to the top
      float t = fract(y * (6. + 4. * rr) + rr * 3.);
      float w = (1. - y) * .95 * (.62 + .38 * t) + .03 * sin(y * 90. + rr * 20.);
      shape = ax - max(w, step(y, .1) * .07);
    } else {                                  // a broadleaf: a lumpy crown on a trunk
      vec2 c = vec2(x, (y - .62) * 1.5); float a = atan(c.y, c.x);
      float rad = .58 + .08 * sin(a * 5. + rr * 9.) + .05 * sin(a * 11. + rr * 4.) + .04 * sin(a * 17.);
      shape = min(length(c) - rad, max(ax - .06, y - .5));
    }
    if (shape > 0.) discard;
    float rim = exp(shape * 60.) * .6;
    vec3 hz = mix(vec3(.1, .22, .38), uC2, .35);
    gl_FragColor = vec4(hz * (vR.z * (.008 + .02 * y) + rim * vR.z * .12 + uFlash * .01) * uBright * uMaster, 1.);
  }`;
const MOON_V = /* glsl */`${COMMON}
  attribute vec2 aQ; uniform vec4 uMoon;      // xyz, size
  varying vec2 vQ;
  void main() { vQ = aQ; vec4 c = modelViewMatrix * vec4(uMoon.xyz, 1.); c.xy += aQ * uMoon.w * uScale; gl_Position = projectionMatrix * c; }`;
const MOON_F = /* glsl */`${COMMON}
  varying vec2 vQ; uniform float uMoonI;
  void main() {
    float r = length(vQ) * 3.;                // disc radius 1 inside a quad of radius 3
    if (r > 3.) discard;
    vec2 d = vQ * 3.; float inside = smoothstep(1., .985, r);
    float maria = fbm(d * 1.6 + 3.) * .7 + fbm(d * 4.) * .3;
    float limb = sqrt(max(1. - r * r, 0.));
    float cr = 0.;
    for (int i = 0; i < 6; i++) { float fi = float(i); vec2 cc = vec2(sin(fi * 2.4 + 1.), cos(fi * 1.7 + .3)) * .6; float rr = .07 + .07 * h1(fi);
      cr += exp(-sq((length(d - cc) - rr) * 40.)); }
    float disc = inside * (.35 + .4 * limb) * (1. - .45 * smoothstep(.45, .7, maria)) + inside * cr * .15;
    float rim = exp(-sq((r - 1.) * 28.)) * .6;
    float halo = (exp(-max(r - 1., 0.) * 1.8) * .22 + .05 * exp(-r * .6)) * step(1., r) * smoothstep(3., 2.2, r);
    vec3 c = mix(vec3(.75, .9, 1.), uC2, .3);
    gl_FragColor = vec4(c * (disc + rim + halo) * uMoonI * uBright * uMaster, 1.);
  }`;
const SHAFT_V = /* glsl */`${COMMON}
  attribute vec3 aA, aB; attribute vec4 aS;   // side, end, width top, width bottom
  varying vec2 vS; varying float vF;
  void main() {
    mat4 mv = viewMatrix * modelMatrix;
    vec4 a = mv * vec4(aA, 1.), b = mv * vec4(aB, 1.), p = mix(a, b, aS.y);
    vec3 dir = normalize(b.xyz - a.xyz), n = cross(dir, normalize(p.xyz)); n = length(n) > 1e-5 ? normalize(n) : vec3(0., 1., 0.);
    p.xyz += n * aS.x * mix(aS.z, aS.w, aS.y) * uScale;
    vS = aS.xy; vF = smoothstep(.5, 4., -p.z);
    gl_Position = projectionMatrix * p;
  }`;
const SHAFT_F = /* glsl */`${COMMON}
  varying vec2 vS; varying float vF; uniform float uShaft;
  void main() {
    float prof = exp(-vS.x * vS.x * 3.) * smoothstep(0., .35, vS.y) * (1. - smoothstep(.85, 1., vS.y));
    float dust = .75 + .25 * sin(vS.y * 60. - uT * 1.3 + vS.x * 5.) * sin(vS.y * 23. + uT * .7);
    gl_FragColor = vec4(mix(vec3(.6, .85, 1.), uC2, .4) * prof * dust * uShaft * vF * uBright * uMaster, 1.);
  }`;
const MIST_V = /* glsl */`${COMMON}
  attribute vec4 aR; uniform float uMist;
  varying float vI;
  void main() {
    vec3 p = position + vec3(sin(uT * .05 + aR.x * 40.) * 3., cos(uT * .04 + aR.y * 40.) * 3., .3 * sin(uT * .2 + aR.z * 9.));
    float de = dropE(); if (de > 0. && de < 6.) p.xy += normalize(p.xy + .01) * 6. * (1. - exp(-de * 3.)) * exp(-de * .5);
    p = warp(p, .6);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    vI = uMist * (.5 + .5 * aR.z) * smoothstep(2., 9., -mv.z);
    gl_PointSize = clamp(aR.w * uPx * uScale / -mv.z, 2., 260.);
    gl_Position = projectionMatrix * mv;
  }`;
const MIST_F = /* glsl */`${COMMON}
  varying float vI;
  void main() { vec2 d = gl_PointCoord - .5; float r2 = dot(d, d) * 4.; if (r2 > 1.) discard;
    gl_FragColor = vec4(mix(vec3(.4, .7, .9), uC2, .45) * (exp(-r2 * 3.) - exp(-3.)) * vI * .0022 * uBright * uMaster, 1.); }`;
// low mist layers: flat sheets of drifting noise hugging the ground; the kick wave and the drop light them up
const FOG_V = /* glsl */`${COMMON}
  varying vec3 vP; varying float vDist;
  void main() { vP = position; vec4 w = modelMatrix * vec4(position, 1.); vDist = length(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FOG_F = /* glsl */`${COMMON}
  uniform float uMist;
  varying vec3 vP; varying float vDist;
  void main() {
    vec2 q = vP.xy * .07 + vec2(uT * .018, uT * .011) * (1. + vP.z);
    float n = fbm(q + vP.z * 3.1 + .4 * fbm(q * 2.3 - uT * .02));
    float m = smoothstep(.38, .85, n) * smoothstep(40., 16., length(vP.xy)) * smoothstep(.6, 3.5, vDist);
    float k = wave(uK0, uKa.x, length(vP - uK0.xyz), .1) + wave(uK1, uKa.y, length(vP - uK1.xyz), .1);
    float dr = dropRing(length(vP.xy - uDrop.xy));
    vec3 c = mix(vec3(.4, .65, .9), uC2, .45);
    gl_FragColor = vec4(c * m * (uMist * .012 + k * .04 + dr * .06 + uFlash * .02 + swarmLight(vP) * .006) * uBright * uMaster, 1.);
  }`;
const STAR_V = /* glsl */`${COMMON}
  attribute vec2 aR; varying float vI;
  void main() { vec4 mv = modelViewMatrix * vec4(position, 1.);
    vI = (.35 + .65 * aR.x) * (.6 + .4 * sin(uT * (1. + 2. * aR.y) + aR.x * 90.)) * (1. + uHigh * step(.8, aR.y));
    gl_PointSize = clamp((1. + 1.6 * aR.x) * uScale, 1., 3.); gl_Position = projectionMatrix * mv; }`;
const STAR_F = /* glsl */`${COMMON}
  varying float vI;
  void main() { gl_FragColor = vec4(mix(vec3(.75, .85, 1.), uC2, .3) * vI * .45 * uBright * uMaster, 1.); }`;

const blend = { blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, transparent: true, toneMapped: false };
const rnd = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const lerp = (a, b, k) => a + (b - a) * k;

// ---- a merged-mesh accumulator: named attributes (+ item sizes) and an index
class Acc {
  constructor(sizes) { this.sizes = sizes; this.a = {}; for (const k in sizes) this.a[k] = []; this.i = []; }
  get n() { return this.a.position.length / 3; }
  geo() {
    const g = new THREE.BufferGeometry();
    for (const k in this.sizes) g.setAttribute(k, new THREE.Float32BufferAttribute(this.a[k], this.sizes[k]));
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    return g;
  }
}
// a smooth tube along a polyline (parallel-transport frames), outward-facing CCW triangles
function tube(S, pts, rad, nr, o) {
  const n = pts.length, base = S.n;
  const T0 = norm(sub(pts[1], pts[0]));
  let Nn = norm(Math.abs(T0[2]) < .95 ? cross(T0, [0, 0, 1]) : cross(T0, [1, 0, 0]));
  const Nf = Math.max(3, Math.round(rad[0] * TAU / .13));
  let d = o.d0 || 0; const ds = [];
  for (let i = 0; i < n; i++) {
    if (i) d += len(sub(pts[i], pts[i - 1]));
    ds.push(d);
    const T = norm(i === 0 ? sub(pts[1], pts[0]) : i === n - 1 ? sub(pts[i], pts[i - 1]) : sub(pts[i + 1], pts[i - 1]));
    Nn = norm(sub(Nn, scl(T, dot(Nn, T)))); const Bn = cross(T, Nn);
    for (let j = 0; j <= nr; j++) {
      const a = j / nr * TAU, c = Math.cos(a), s = Math.sin(a);
      const nv = [Nn[0] * c + Bn[0] * s, Nn[1] * c + Bn[1] * s, Nn[2] * c + Bn[2] * s];
      const r = rad[i] * (o.lobe ? o.lobe(pts[i][2], a) : 1);
      S.a.position.push(pts[i][0] + nv[0] * r, pts[i][1] + nv[1] * r, pts[i][2] + nv[2] * r);
      S.a.normal.push(nv[0], nv[1], nv[2]);
      S.a.aT.push(o.bx, o.by, d, o.glow ?? 1); S.a.aU.push(o.H, o.ph, o.kind, o.hero ? 1 : 0); S.a.aB.push(j / nr, d, rad[i], Nf);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < nr; j++) {
    const a = base + i * (nr + 1) + j, b = a + nr + 1;
    S.i.push(a, a + 1, b, a + 1, b + 1, b);
  }
  return ds;
}

export class FireflyForest extends World {
  static ownDrop = true;   // stages its own drop flash: the director's global drop flash is kept light
  static title = 'FIREFLY FOREST'; static flavors = { psy: 1.5, techno: .6, peak: .9 }; static calm = 0.8;
  constructor(s) {
    super(s);
    this.build();
    const U = this.U = {
      uT: { value: 0 }, uTf: { value: 0 }, uBeat: { value: 0 }, uMaster: { value: 1 }, uBright: { value: 1 }, uBase: { value: .3 },
      uHat: { value: 0 }, uSuck: { value: 0 }, uTwist: { value: 0 }, uBreath: { value: 0 }, uPx: { value: 700 }, uScale: { value: 1 },
      uSway: { value: 0 }, uFlash: { value: 0 }, uHigh: { value: 0 }, uSwI: { value: 0 }, uBloom: { value: .4 },
      uPc: { value: new THREE.Vector3() }, uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() },
      uMoonD: { value: new THREE.Vector3(...norm(MOON)) }, uSw: { value: new THREE.Vector3(0, 0, 3) },
      uK0: { value: new THREE.Vector4(0, 0, 3, -99) }, uK1: { value: new THREE.Vector4(0, 0, 3, -99) }, uSn: { value: new THREE.Vector4(0, 0, 3, -99) },
      uDrop: { value: new THREE.Vector4(0, 0, 5, -99) }, uKa: { value: new THREE.Vector2() }, uWind: { value: new THREE.Vector2(.8, .6) },
      uVortex: { value: 0 }, uDens: { value: .8 }, uRate: { value: 1 }, uSpec: { value: new Array(NB).fill(0) }, uSnA: { value: 1 }, uKick: { value: 0 },
      uMush: { value: 0 }, uSpore: { value: .5 }, uMoon: { value: new THREE.Vector4(...MOON, 4.2 * 3) }, uMoonI: { value: 1 },
      uShaft: { value: .1 }, uMist: { value: .5 }, uPool: { value: this.pools.map((p) => new THREE.Vector3(...p)) },
    };
    const matA = (v, f, x = {}) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: v, fragmentShader: f, ...blend, ...x });
    const matO = (v, f, side = THREE.FrontSide) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: v, fragmentShader: f, side, toneMapped: false });
    const add = (o, name) => { o.frustumCulled = false; o.name = name; this.group.add(o); return o; };
    const GROUND_F2 = GROUND_F.replace('void main() {', `${MOONC}\n  void main() {`);
    // opaque: drawn first (front to back), they hide what is behind them
    this.solids = [
      add(new THREE.Mesh(this.gSolid, matO(SOLID_V, SOLID_F)), 'wood'),
      add(new THREE.Mesh(this.gFol, matO(FOL_V, FOL_F, THREE.DoubleSide)), 'foliage'),
      add(new THREE.Mesh(this.gGrass, matO(GRASS_V, GRASS_F, THREE.DoubleSide)), 'grass'),
      add(new THREE.Mesh(this.gBug, matO(BUG_V, BUG_F, THREE.DoubleSide)), 'bugs'),
    ];
    this.ground = add(new THREE.Mesh(this.gGround, matO(GROUND_V, GROUND_F2)), 'ground');
    this.lineM = add(new THREE.Mesh(this.gLine, matO(LINE_V, LINE_F, THREE.DoubleSide)), 'treeline');
    // glow (additive, depth-tested)
    this.sky = [
      add(new THREE.Mesh(this.gSky, matA(SKY_V, SKY_F, { side: THREE.BackSide })), 'sky'),
      add(new THREE.Points(this.gStar, matA(STAR_V, STAR_F)), 'stars'),
      add(new THREE.Mesh(this.gMoon, matA(MOON_V, MOON_F)), 'moon'),
      add(new THREE.Mesh(this.gShaft, matA(SHAFT_V, SHAFT_F)), 'shafts'),
      add(new THREE.Points(this.gMist, matA(MIST_V, MIST_F)), 'mist'),
      add(new THREE.Mesh(this.gFog, matA(FOG_V, FOG_F, { side: THREE.DoubleSide })), 'fog'),
      this.ground, this.lineM,
    ];
    this.mushM = add(new THREE.Mesh(this.gMush, matO(MUSH_V, MUSH_F, THREE.DoubleSide)), 'mushrooms');
    this.solids.push(this.mushM);
    this.wings = add(new THREE.Mesh(this.gWing, matA(BUG_V, BUG_F, { side: THREE.DoubleSide })), 'wings');
    add(new THREE.Points(this.gSpore, matA(SPORE_V, SPORE_F)), 'spores');
    add(new THREE.Points(this.gFly, matA(FLY_V, FLY_F)), 'fireflies');
    this.near = [this.solids[3], this.wings];       // the beetles: hidden in the small satellite view
    this.kk = 0; this.sn = 0; this.kslot = 0; this.hatS = 0; this.bassS = 0; this.e = 0; this.vort = 0; this.dens = .8; this.br = 1;
    this.tf = 0; this.dropSeen = -999; this.dropT = -99; this.mist = .5; this.shaft = .1; this.spec = new Float32Array(NB); this.bloom = .4;
  }

  // ---------------------------------------------------------------------------------------------- the forest
  build() {
    const S = new Acc({ position: 3, normal: 3, aT: 4, aU: 4, aB: 4 });                 // wood + stone
    const FO = new Acc({ position: 3, normal: 3, aUV: 2, aF: 4, aA: 4, aS: 4 });        // foliage cards
    const MU = new Acc({ position: 3, normal: 3, aC: 4, aM: 4, aL: 4 });                // mushrooms, fungi, flowers
    const halos = [];                                                                   // [x, y, z, size, r1, hue]
    const st = { leaves: 0, sprays: 0, fronds: 0, vines: 0, twigs: 0 };

    // ---- foliage card helpers
    const card = (rows, uvs, nrms, f, anchors, sInfo) => {           // rows: [[p...across]...] -> a grid card
      const b = FO.n, na = rows[0].length;
      rows.forEach((row, r) => row.forEach((p, c) => {
        FO.a.position.push(...p); FO.a.normal.push(...nrms[r][c]); FO.a.aUV.push(...uvs[r][c]);
        FO.a.aF.push(...f); FO.a.aA.push(...anchors[r]); FO.a.aS.push(...sInfo[r]);
      }));
      for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < na - 1; c++) {
        const a = b + r * na + c, d = a + na; FO.i.push(a, a + 1, d, a + 1, d + 1, d);
      }
    };
    const leaf = (tr, A, dirT, dRoot, size) => {                       // a leaf spray: a twiglet with 7 leaves (drawn by FOL_F)
      const u = norm([gauss(), gauss(), gauss() * .5 + .3]);
      let dl = norm(add(scl(dirT, .6), u)); dl = norm([dl[0], dl[1], dl[2] - .25]);
      let sd = cross(dl, [0, 0, 1]); sd = len(sd) < 1e-3 ? [1, 0, 0] : norm(sd);
      let nv = norm(cross(sd, dl)); if (nv[2] < 0) nv = scl(nv, -1);
      const roll = gauss() * .5, c = Math.cos(roll), s = Math.sin(roll);
      const sd2 = add(scl(sd, c), scl(nv, s)), nv2 = add(scl(nv, c), scl(sd, -s));
      const L = size, W = size * .38, rows = [], uvs = [], nrms = [];
      for (const y of [0, 1]) {
        const row = [], uv = [], nr = [];
        for (const x of [-1, 0, 1]) {
          row.push(add(add(add(A, scl(dl, L * y)), scl(sd2, W * x)), scl(nv2, .12 * L * (1 - Math.abs(x)) * (.3 + .7 * y) - .1 * L * y * y)));
          uv.push([x, y]); nr.push(norm(add(nv2, scl(sd2, -.4 * x))));
        }
        rows.push(row); uvs.push(uv); nrms.push(nr);
      }
      const ph = tr.ph + Math.random();
      card(rows, uvs, nrms, [2, Math.random(), size, Math.random()], [0, 1].map(() => [...A, ph]), [0, 1].map(() => [tr.x, tr.y, tr.H, dRoot]));
      st.leaves++;
    };
    // a needle spray along a conifer bough: an arched card, rows at the bough's points
    const spray = (tr, pts, ds, wid, drop, zoff) => {
      const rows = [], uvs = [], nrms = [], anc = [], si = [], n = pts.length;
      for (let i = 0; i < n; i++) {
        const T = norm(i < n - 1 ? sub(pts[i + 1], pts[i]) : sub(pts[i], pts[i - 1]));
        let sd = cross(T, [0, 0, 1]); sd = len(sd) < 1e-3 ? [1, 0, 0] : norm(sd);
        const up = norm(cross(sd, T)), f = i / (n - 1), w = wid * (1 - .5 * f) * (i === 0 ? .3 : 1);
        const c = add(pts[i], [0, 0, zoff]);
        rows.push([add(add(c, scl(sd, -w)), scl(up, -drop * w)), add(c, scl(up, .05)), add(add(c, scl(sd, w)), scl(up, -drop * w))]);
        uvs.push([[-1, f], [0, f], [1, f]]); nrms.push([norm(add(up, scl(sd, -.5))), up, norm(add(up, scl(sd, .5)))]);
        anc.push([...pts[i], tr.ph]); si.push([tr.x, tr.y, tr.H, ds[i]]);
      }
      card(rows, uvs, nrms, [1, Math.random(), ds[n - 1] - ds[0], wid], anc, si);
      st.sprays++;
    };

    // ---- trees: hero trees at the clearing's edge, then a ring round the clearing, denser further out
    const trees = [];
    const a0 = Math.random() * TAU;
    for (let k = 0; k < 3; k++) { const a = a0 + k * TAU / 3 + gauss() * .25, r = CLR + rnd(1.6, 2.6); trees.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, hero: true }); }
    let tries = 0;
    while (trees.length < 34 && tries++ < 5000) {
      const a = Math.random() * TAU, r = CLR + 2 + Math.pow(Math.random(), .8) * 19;
      const p = [Math.cos(a) * r, Math.sin(a) * r];
      if (trees.some((q) => Math.hypot(q.x - p[0], q.y - p[1]) < (q.hero ? 5 : 3.4))) continue;
      trees.push({ x: p[0], y: p[1], hero: false });
    }
    this.trees = trees;
    const fungiSpots = [];                                              // shelf fungi: [attach point, outward dir, size]
    const vineSpots = [];
    const LV = { step: [.3, .36, .3, .25], nr: [12, 7, 4, 3], jit: [.035, .1, .16, .22] };
    for (const tr of trees) {
      const r0 = Math.hypot(tr.x, tr.y);
      tr.H = (tr.hero ? rnd(16, 19) : rnd(11, 17)) * (1 + .15 * (r0 - CLR) / 20); tr.ph = Math.random() * TAU;
      tr.lod = r0 > 17.5 && !tr.hero; tr.pine = !tr.hero && Math.random() < .38;
      const out = [tr.x / r0, tr.y / r0], R0 = tr.hero ? rnd(.55, .68) : tr.pine ? rnd(.2, .3) : rnd(.26, .4);
      const lobes = rint(4, 6), lph = Math.random() * TAU;
      const lobe = (z, a) => (1 + (tr.pine ? .5 : .75) * Math.exp(-z / .55)) * (1 + .25 * Math.exp(-z / .9) * Math.pow(Math.max(0, Math.sin(a * lobes + lph)), 2));
      const T = (pts, rad, nr, lvl, d0, kind = 0) => { const n0 = S.n, k = (tr.pine ? 'p' : 'b') + (kind ? 'r' : lvl); const r = tube(S, pts, rad, tr.lod ? Math.max(3, Math.round(nr * .55)) : nr,
        { bx: tr.x, by: tr.y, H: tr.H, ph: tr.ph, kind, hero: tr.hero, d0, glow: [1, .85, .7, .6][lvl], lobe: lvl === 0 && kind === 0 ? lobe : null }); st[k] = (st[k] || 0) + S.n - n0; return r; };
      // roots: flaring out of the trunk's base and diving into the ground
      const nroot = tr.hero ? 8 : tr.lod ? 4 : rint(5, 6);
      for (let k = 0; k < nroot; k++) {
        const a = lph + (k + .5) / nroot * TAU + gauss() * .15, Lr = (tr.hero ? rnd(1.8, 3.2) : rnd(1, 2)) * (R0 / .35), rr = R0 * rnd(.35, .5);
        const pts = [], rad = [], m = tr.lod ? 4 : 7; let aa = a;
        for (let i = 0; i <= m; i++) {
          const f = i / m; aa += gauss() * .06;
          const rd = R0 * .5 + f * Lr;
          pts.push([tr.x + Math.cos(aa) * rd, tr.y + Math.sin(aa) * rd, .55 * R0 / .35 * Math.pow(1 - f, 2.2) + .05 - .2 * f * f]);
          rad.push(rr * (1 - .85 * f) + .015);
        }
        T(pts, rad, tr.hero ? 9 : 7, 1, 0, 1);
      }
      const lean = norm([gauss() * .04 - out[0] * .03, gauss() * .04 - out[1] * .03, 1]);
      const grow = (p0, dir, L, ra, rb, lvl, d0, up = .035, droop = 0, sm = 1) => {
        const step = sm * LV.step[lvl] * (tr.lod ? 1.7 : 1) * (tr.hero && lvl < 2 ? .75 : 1), n = Math.max(2, Math.ceil(L / step));
        const pts = [p0], rad = [ra]; let p = p0, dr = dir;
        for (let k = 1; k <= n; k++) {
          const f = k / n, j = LV.jit[lvl];
          dr = norm([dr[0] + gauss() * j, dr[1] + gauss() * j, dr[2] + gauss() * j * .6 + (lvl ? up : .01) - droop * f]);
          p = add(p, scl(dr, L / n)); pts.push(p); rad.push(lerp(ra, rb, Math.pow(f, .85)));
        }
        const nr = tr.hero ? [16, 9, 6, 3][lvl] : tr.pine && lvl ? 4 : LV.nr[lvl];
        const ds = T(pts, rad, nr, lvl, d0);
        return { pts, rad, ds, L };
      };
      if (tr.pine) {
        // conifer: a straight trunk with whorls of drooping boughs, each carrying layered needle sprays
        const tk = grow([tr.x, tr.y, 0], lean, tr.H, R0, R0 * .12, 0, 0, 0);
        const nw = Math.floor(tr.H * (tr.lod ? .9 : 1.25));
        for (let w = 0; w < nw; w++) {
          const zf = .2 + .78 * (w + Math.random() * .4) / nw, i = Math.min(tk.pts.length - 2, Math.floor(zf * (tk.pts.length - 1)));
          const p = tk.pts[i], nb = tr.lod ? rint(3, 4) : rint(4, 6), a1 = Math.random() * TAU;
          for (let b = 0; b < nb; b++) {
            const a = a1 + b / nb * TAU + gauss() * .25, Lb = Math.pow(1 - zf, .9) * 4.3 + .45;
            const bo = grow(p, norm([Math.cos(a), Math.sin(a), .2 - .25 * zf]), Lb, tk.rad[i] * .28 + .012, .008, 1, tk.ds[i], 0, .22, 1.6);
            const wid = .3 + .5 * Lb / 4.7;
            spray(tr, bo.pts, bo.ds, wid, .35, .02);
            if (!tr.lod && zf < .65 && bo.pts.length > 2) spray(tr, bo.pts.slice(1), bo.ds.slice(1), wid * .75, .7, -.12);
          }
        }
        const top = tk.pts[tk.pts.length - 1];                         // the leader + a crown of small up-turned sprays
        for (let b = 0; b < 4; b++) { const a = b / 4 * TAU; const bo = grow(add(top, [0, 0, -.4]), norm([Math.cos(a) * .5, Math.sin(a) * .5, 1]), .9, .02, .006, 3, tk.ds[tk.ds.length - 1]); spray(tr, bo.pts, bo.ds, .18, .2, 0); }
      } else {
        // broadleaf: the trunk forks into boughs, boughs into branches, branches into twigs that carry the leaves
        const maxL = tr.lod ? 2 : 3;
        const leafy = (br, lvl) => {                                  // leaf sprays along a twig + a rosette at its end
          const n = br.pts.length, nl = tr.lod ? 3 : tr.hero ? 8 : 6;
          for (let k = 0; k < nl; k++) {
            const f = k < 3 ? 1 : rnd(.3, .9), i = Math.min(n - 1, Math.round(f * (n - 1)));
            const T2 = norm(sub(br.pts[n - 1], br.pts[Math.max(0, n - 2)]));
            leaf(tr, br.pts[i], T2, br.ds[i], (tr.lod ? rnd(.85, 1.1) : rnd(.5, .7)) * (lvl === 2 ? 1.2 : 1));
          }
        };
        const branchOut = (br, lvl) => {
          if (lvl >= maxL) { leafy(br, lvl); st.twigs++; return; }
          const n = br.pts.length;
          const nSide = lvl === 0 ? 0 : lvl === 1 ? rint(2, 3) : rint(1, 2);
          for (let c = 0; c < nSide; c++) {
            const f = rnd(.3, .8), i = Math.min(n - 2, Math.max(1, Math.floor(f * (n - 1))));
            const p = br.pts[i], r = br.rad[i], Tg = norm(sub(br.pts[i + 1], p));
            const u = norm([gauss(), gauss(), gauss() * .4 + .45]), perp = norm(sub(u, scl(Tg, dot(u, Tg))));
            const dir = norm(add(scl(Tg, .45), scl(perp, .9)));
            const L = br.L * rnd(.4, .6) * (1 - .35 * f);
            const ch = grow(p, dir, L, r * .7, lvl + 1 >= 3 ? .006 : r * .7 * .32, lvl + 1, br.ds[i]);
            branchOut(ch, lvl + 1);
          }
          const nf = lvl === 0 ? (tr.hero ? 4 : rint(3, 4)) : 2;
          const end = br.pts[n - 1], Te = norm(sub(end, br.pts[n - 2])), re = br.rad[n - 1];
          for (let c = 0; c < nf; c++) {
            const a = c / nf * TAU + Math.random() * 1.2;
            let e1 = norm(cross(Te, [0, 0, 1])); if (!isFinite(e1[0])) e1 = [1, 0, 0];
            const e2 = cross(Te, e1), spread = lvl === 0 ? .85 : .65;
            const dir = norm(add(Te, add(scl(e1, Math.cos(a) * spread), scl(e2, Math.sin(a) * spread))));
            const L = lvl === 0 ? tr.H * rnd(.3, .42) : br.L * rnd(.5, .7);
            const ch = grow(end, dir, L, re * (lvl === 0 ? .8 : .75), lvl + 1 >= 3 ? .006 : re * .75 * .32, lvl + 1, br.ds[n - 1]);
            if (tr.hero && lvl === 0 && c < 3) vineSpots.push(ch);
            branchOut(ch, lvl + 1);
          }
        };
        const tk = grow([tr.x, tr.y, 0], lean, tr.H * rnd(.4, .48), R0, R0 * .62, 0, 0);
        tr.trunk = tk;
        branchOut(tk, 0);
        // lower boughs off the trunk
        const nlow = tr.hero ? 3 : rint(1, 3);
        for (let k = 0; k < nlow; k++) {
          const i = Math.floor(rnd(.55, .85) * (tk.pts.length - 1)), a = Math.random() * TAU;
          const ch = grow(tk.pts[i], norm([Math.cos(a), Math.sin(a), .65]), tr.H * rnd(.25, .34), tk.rad[i] * .5, tk.rad[i] * .5 * .3, 1, tk.ds[i]);
          if (tr.hero) vineSpots.push(ch);
          branchOut(ch, 1);
        }
        if (tr.hero) {                                                 // glowing shelf fungi stepping up the trunk
          const nfu = rint(6, 9);
          for (let k = 0; k < nfu; k++) {
            const z = rnd(.5, 3.6), i = Math.min(tk.pts.length - 1, Math.round(z / tr.H / .44 * (tk.pts.length - 1)));
            const a = Math.random() * TAU, c = tk.pts[i], rz = tk.rad[i] * lobe(c[2], 0) * .92;
            const o = [Math.cos(a), Math.sin(a), 0];
            fungiSpots.push([add(c, scl(o, rz)), o, rnd(.12, .26)]);
            if (Math.random() < .5) { const z2 = c[2] + rnd(.12, .25); fungiSpots.push([[c[0] + Math.cos(a + .35) * rz, c[1] + Math.sin(a + .35) * rz, z2], [Math.cos(a + .35), Math.sin(a + .35), 0], rnd(.08, .15)]); }
          }
        }
      }
    }
    // hanging vines from the hero trees' boughs
    for (const br of vineSpots) {
      const nv = rint(1, 3);
      for (let k = 0; k < nv; k++) {
        const i = Math.max(1, Math.floor(rnd(.4, 1) * (br.pts.length - 1))), A = br.pts[i];
        if (A[2] < 3) continue;
        const Lv = (A[2] - rnd(.6, 2.5)) * rnd(.5, 1), nr = Math.max(3, Math.ceil(Lv / .35)), wv = rnd(.09, .13);
        const toC = norm([-A[0], -A[1], 0]), sd = [-toC[1], toC[0], 0];
        const tr = trees.find((t) => Math.hypot(t.x - A[0], t.y - A[1]) < 12 && t.hero) || trees[0];
        const rows = [], uvs = [], nrms = [], anc = [], si = [];
        for (let j = 0; j <= nr; j++) {
          const f = j / nr, c = [A[0] + toC[0] * .1 * Math.sin(f * 3), A[1] + toC[1] * .1 * Math.sin(f * 3), A[2] - f * Lv];
          rows.push([add(c, scl(sd, -wv)), add(c, scl(sd, wv))]); uvs.push([[-1, f], [1, f]]); nrms.push([toC, toC]);
          anc.push([...A, tr.ph + k]); si.push([tr.x, tr.y, tr.H, br.ds[i] + f * Lv]);
        }
        card(rows, uvs, nrms, [3, Math.random(), Lv, Math.random()], anc, si);
        st.vines++;
      }
    }

    // ---- fallen logs (hollow-ended, with growth-ring end caps) and mossy stones
    const logs = [];
    for (let k = 0; k < 4; k++) {
      const a = Math.random() * TAU, r = k === 0 ? CLR * rnd(.7, .85) : CLR + rnd(2, 12), c = [Math.cos(a) * r, Math.sin(a) * r];
      const ang = a + Math.PI / 2 + gauss() * .4, Ll = rnd(3.5, 6.5), rl = rnd(.25, .42), dir = [Math.cos(ang), Math.sin(ang), 0];
      const pts = [], rad = [], m = Math.ceil(Ll / .3);
      for (let i = 0; i <= m; i++) { const f = i / m - .5; pts.push([c[0] + dir[0] * f * Ll + gauss() * .015, c[1] + dir[1] * f * Ll + gauss() * .015, rl * .78 + Math.sin(f * 2.2) * .06]); rad.push(rl * (1 - .15 * (f + .5)) * (1 + .03 * Math.sin(i * 1.7))); }
      tube(S, pts, rad, 14, { bx: c[0], by: c[1], H: 0, ph: 0, kind: 2, hero: false, d0: 0, glow: 1 });
      for (const e of [0, m]) {                                       // end caps: growth rings
        const b = S.n, ctr = pts[e], nrm = e ? dir : scl(dir, -1);
        const e1 = [-dir[1], dir[0], 0], e2 = [0, 0, 1];
        S.a.position.push(...ctr); S.a.normal.push(...nrm); S.a.aT.push(c[0], c[1], 0, 1); S.a.aU.push(0, 0, 4, 0); S.a.aB.push(0, 0, 0, 1);
        for (let j = 0; j <= 14; j++) {
          const t = j / 14 * TAU, rr = rad[e] * .97;
          S.a.position.push(...add(ctr, add(scl(e1, Math.cos(t) * rr), scl(e2, Math.sin(t) * rr)))); S.a.normal.push(...nrm);
          S.a.aT.push(c[0], c[1], 0, 1); S.a.aU.push(0, 0, 4, 0); S.a.aB.push(0, 0, 1, 1);
        }
        for (let j = 0; j < 14; j++) e ? S.i.push(b, b + 1 + j, b + 2 + j) : S.i.push(b, b + 2 + j, b + 1 + j);
      }
      logs.push({ c, dir, Ll, rl, pts });
      for (let j = 0; j < 4; j++) {                                   // shelf fungi + mushrooms on the log
        const f = rnd(-.4, .4), p = [c[0] + dir[0] * f * Ll, c[1] + dir[1] * f * Ll, rl * .78], sd = Math.random() < .5 ? 1 : -1;
        const o = [-dir[1] * sd, dir[0] * sd, 0];
        fungiSpots.push([add(p, scl(o, rl * .95)), o, rnd(.1, .2)]);
      }
    }
    this.logs = logs;
    const stones = [];
    for (let k = 0; k < 22; k++) {
      const a = Math.random() * TAU, r = k < 7 ? CLR * rnd(.5, 1.05) : CLR + rnd(1, 18), c = [Math.cos(a) * r, Math.sin(a) * r];
      const rs = k < 7 ? rnd(.25, .6) : rnd(.3, .9), sq = rnd(.5, .75), sph = new THREE.SphereGeometry(1, 12, 8);
      const ph = [Math.random() * 9, Math.random() * 9, Math.random() * 9];
      const P = sph.attributes.position;
      for (let i = 0; i < P.count; i++) {
        const v = [P.getX(i), P.getY(i), P.getZ(i)];
        const dd = 1 + .16 * Math.sin(v[0] * 2.3 + ph[0]) * Math.sin(v[1] * 2.1 + ph[1]) + .1 * Math.sin(v[2] * 3.1 + ph[2]) + .05 * Math.sin(v[0] * 6 + v[1] * 5);
        P.setXYZ(i, c[0] + v[0] * rs * dd, c[1] + v[1] * rs * dd * .85, (v[2] * dd * sq - .3 * sq) * rs);
      }
      sph.computeVertexNormals();
      const b = S.n, N = sph.attributes.normal;
      for (let i = 0; i < P.count; i++) {
        S.a.position.push(P.getX(i), P.getY(i), P.getZ(i)); S.a.normal.push(N.getX(i), N.getY(i), N.getZ(i));
        S.a.aT.push(c[0], c[1], 0, .8); S.a.aU.push(0, 0, 3, 0); S.a.aB.push(0, 0, rs, 4);
      }
      const idx = sph.index.array; for (let i = 0; i < idx.length; i++) S.i.push(b + idx[i]);
      stones.push([c[0], c[1], rs]);
    }
    this.gSolid = S.geo();

    // ---- ferns: rosettes of arching pinnate fronds (near the trees and round the clearing's edge)
    const ferns = [];
    for (let i = 0; i < 64; i++) {
      const tr = trees[(Math.random() * trees.length) | 0], useTree = Math.random() < .5;
      const a = Math.random() * TAU, r = useTree ? rnd(1, 2.6) : CLR * rnd(.6, 1.1);
      const c = useTree ? [tr.x + Math.cos(a) * r, tr.y + Math.sin(a) * r] : [Math.cos(a) * r, Math.sin(a) * r];
      ferns.push(c);
      const nf = rint(6, 9), size = rnd(.75, 1.5), ph = Math.random() * TAU;
      for (let f = 0; f < nf; f++) {
        const fa = f / nf * TAU + gauss() * .3, up = rnd(1., 1.6), N = 10, W = size * rnd(.17, .22);
        const dir = [Math.cos(fa), Math.sin(fa), 0], sd = [-dir[1], dir[0], 0];
        const rows = [], uvs = [], nrms = [], anc = [], si = [];
        const P = (s) => [c[0] + dir[0] * size * s * 1.05, c[1] + dir[1] * size * s * 1.05, size * (up * s - (up + .35) * s * s) * 1.15 + .03];
        for (let k = 0; k <= N; k++) {
          const s = k / N, p = P(s), p2 = P(Math.min(1, s + .05)), p1 = P(Math.max(0, s - .05));
          const T = norm(sub(p2, p1)), nup = norm(cross(sd, T)), tw = .25 * s;             // the frond twists a little
          const sdt = norm(add(scl(sd, Math.cos(tw)), scl(nup, Math.sin(tw)))), nt = norm(cross(sdt, T));
          const droop = -.22 * W;
          rows.push([add(add(p, scl(sdt, -W)), scl(nt, droop)), add(p, scl(nt, .02)), add(add(p, scl(sdt, W)), scl(nt, droop))]);
          uvs.push([[-1, s], [0, s], [1, s]]); nrms.push([norm(add(nt, scl(sdt, -.4))), nt, norm(add(nt, scl(sdt, .4)))]);
          anc.push([c[0], c[1], 0, ph]); si.push([c[0], c[1], 0, s * size]);
        }
        card(rows, uvs, nrms, [0, Math.random(), size, Math.random()], anc, si);
        st.fronds++;
      }
    }
    this.gFol = FO.geo();

    // ---- grass: curved blades with width (4 rows + a tip), denser in the clearing
    const G = new Acc({ position: 3, normal: 3, aG: 4, aP: 3 });
    for (let i = 0; i < NG; i++) {
      const a = Math.random() * TAU, r = Math.random() < .62 ? Math.sqrt(Math.random()) * (CLR + 2) : CLR + 2 + Math.random() * 16;
      const b = [Math.cos(a) * r, Math.sin(a) * r];
      if (logs.some((l) => Math.abs((b[0] - l.c[0]) * -l.dir[1] + (b[1] - l.c[1]) * l.dir[0]) < l.rl * .9 && Math.abs((b[0] - l.c[0]) * l.dir[0] + (b[1] - l.c[1]) * l.dir[1]) < l.Ll / 2)) continue;
      if (stones.some((s) => Math.hypot(b[0] - s[0], b[1] - s[1]) < s[2] * .8)) continue;
      const wide = Math.random() < .3, H = rnd(.25, .75) * (r < CLR ? 1 : 1.25) * (wide ? .8 : 1), W = (wide ? .04 : .022) * rnd(.8, 1.2);
      const lean = Math.random() * TAU, bend = rnd(.15, .6), fa = lean + Math.PI / 2 + gauss() * .4, r1 = Math.random();
      const ld = [Math.cos(lean), Math.sin(lean)], sv = [Math.cos(fa), Math.sin(fa), 0];
      const C = (f) => [b[0] + ld[0] * bend * f * f * H, b[1] + ld[1] * bend * f * f * H, H * f * (1 - .25 * bend * f)];
      const base = G.n;
      for (let k = 0; k <= 4; k++) {
        const f = k / 4, c = C(f), T = norm(sub(C(Math.min(1, f + .1)), C(Math.max(0, f - .1)))), nv = norm(cross(T, sv));
        const w = W * (1 - Math.pow(f, 1.6)) * .5;
        const xs = k < 4 ? [-1, 1] : [0];
        for (const x of xs) { G.a.position.push(c[0] + sv[0] * w * x, c[1] + sv[1] * w * x, c[2]); G.a.normal.push(...nv); G.a.aG.push(f, H, r1, wide ? 1 : 0); G.a.aP.push(b[0], b[1], x); }
      }
      for (let k = 0; k < 3; k++) { const o = base + k * 2; G.i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
      G.i.push(base + 6, base + 7, base + 8);
    }
    this.gGrass = G.geo();

    // ---- mushrooms (stem + smooth cap + gills), shelf fungi, flowers
    const lathe = (C, m, nr, prof, part, tilt = [0, 0], arc = null) => {   // prof: [[r, z, t]...] around the vertical through C
      const b = MU.n, rows = prof.length;
      for (let i = 0; i < rows; i++) {
        const [r, z, t] = prof[i], [r2, z2] = prof[Math.min(rows - 1, i + 1)], [r1, z1] = prof[Math.max(0, i - 1)];
        const dr = r2 - r1, dz = z2 - z1;
        for (let j = 0; j <= nr; j++) {
          const th = arc ? arc[0] + (arc[1] - arc[0]) * j / nr : j / nr * TAU, c = Math.cos(th), s = Math.sin(th);
          const p = [C[0] + c * r + tilt[0] * z, C[1] + s * r + tilt[1] * z, C[2] + z];
          let nv = norm([c * dz, s * dz, -dr]); if (part === 2) nv = [0, 0, -1];
          MU.a.position.push(...p); MU.a.normal.push(...nv); MU.a.aC.push(C[0], C[1], C[2], m.hs); MU.a.aM.push(m.r1, part, m.hue, 0);
          MU.a.aL.push(arc ? j / nr : j / nr, t, 0, 0);
        }
      }
      for (let i = 0; i < rows - 1; i++) for (let j = 0; j < nr; j++) { const a = b + i * (nr + 1) + j, d = a + nr + 1; MU.i.push(a, d, a + 1, a + 1, d, d + 1); }
    };
    const mushroom = (C, rc, hs, hue) => {
      const m = { hs, r1: Math.random(), hue }, rs = rc * rnd(.16, .24), tilt = [gauss() * .08, gauss() * .08];
      lathe(C, m, 8, [0, .25, .5, .75, .9, 1].map((f) => [rs * (1.35 - .45 * f + (f > .8 && f < .95 ? .25 : 0)), hs * f, f]), 0, tilt);
      const zc = hs - rc * .05, prof = [];
      for (let i = 0; i <= 6; i++) { const ph = i / 6 * Math.PI / 2; prof.push([rc * Math.cos(ph) * (1 + .06 * Math.sin(ph * 2)), zc + rc * (.72 * Math.sin(ph) - .14 * (1 - Math.sin(ph)) * (1 - Math.sin(ph))), i / 6]); }
      prof[0][1] -= rc * .06;
      lathe(C, m, 16, prof, 1, tilt);
      lathe(C, m, 16, [[rc * .97, zc - rc * .19, 1], [rc * .55, zc - rc * .08, .5], [rs * 1.05, zc - rc * .02, 0]], 2, tilt);
      halos.push([C[0] + tilt[0] * hs, C[1] + tilt[1] * hs, C[2] + hs + rc * .2, rc * 2.2, m.r1, hue]);
    };
    const caps = [];
    for (let ci = 0; ci < 26; ci++) {
      const tr = trees[(Math.random() * Math.min(trees.length, ci < 6 ? 3 : trees.length)) | 0], a = Math.random() * TAU;
      const c0 = ci < 16 ? [tr.x + Math.cos(a) * rnd(.6, 1.5), tr.y + Math.sin(a) * rnd(.6, 1.5)] : [Math.cos(a) * CLR * rnd(.4, 1), Math.sin(a) * CLR * rnd(.4, 1)];
      const n = rint(1, 4), hue = Math.random();
      for (let k = 0; k < n; k++) {
        const rc = rnd(.1, .36) * (k === 0 ? 1.3 : 1), hs = rc * rnd(.9, 1.8);
        mushroom([c0[0] + gauss() * .3, c0[1] + gauss() * .3, 0], rc, hs, hue); caps.push(c0);
      }
    }
    for (const l of logs) for (let k = 0; k < 3; k++) {
      const f = rnd(-.35, .35); mushroom([l.c[0] + l.dir[0] * f * l.Ll, l.c[1] + l.dir[1] * f * l.Ll, l.rl * 1.5], rnd(.06, .13), rnd(.08, .16), Math.random());
    }
    for (const [p, o, rc] of fungiSpots) {                            // shelf fungi: half-discs out of the bark
      const m = { hs: 0, r1: Math.random(), hue: Math.random() * .5 }, ang = Math.atan2(o[1], o[0]);
      const prof = []; for (let i = 0; i <= 4; i++) { const f = i / 4; prof.push([rc * (1 - f) + .01, rc * .22 * (1 - Math.pow(1 - f, 2)) * 1 + .0, f]); }
      lathe(p, m, 10, prof, 3, [0, 0], [ang - 1.45, ang + 1.45]);
      lathe(p, m, 10, [[rc, -.005, 1], [.01, -.02, 0]], 2, [0, 0], [ang - 1.45, ang + 1.45]);
      halos.push([p[0] + o[0] * rc * .5, p[1] + o[1] * rc * .5, p[2], rc * 1.8, m.r1, m.hue]);
    }
    // flowers in the clearing's grass: a stem + 6 petals that open (petal shape computed on the GPU from aL)
    for (let k = 0; k < 46; k++) {
      const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * (CLR + 1), C = [Math.cos(a) * r, Math.sin(a) * r, 0];
      const hst = rnd(.22, .5), sz = rnd(.07, .12), m = { hs: hst, r1: Math.random(), hue: Math.random() };
      lathe(C, m, 4, [[.008, 0, 0], [.007, hst * .5, .5], [.006, hst, 1]], 5);
      const np = rint(5, 7), b0 = Math.random() * TAU;
      for (let pi = 0; pi < np; pi++) {
        const th = b0 + pi / np * TAU, b = MU.n;
        for (let i = 0; i <= 3; i++) for (const w of [-1, 0, 1]) {
          MU.a.position.push(...C); MU.a.normal.push(0, 0, 1); MU.a.aC.push(C[0], C[1], C[2], hst); MU.a.aM.push(m.r1, 4, m.hue, 0);
          MU.a.aL.push(th / TAU, i / 3, w, sz);
        }
        for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const a2 = b + i * 3 + j, d = a2 + 3; MU.i.push(a2, d, a2 + 1, a2 + 1, d, d + 1); }
      }
      halos.push([C[0], C[1], hst + .02, sz * 2.6, m.r1, m.hue]);
    }
    this.gMush = MU.geo();

    // spores (rising from mushrooms + the ground) + one halo per cap / shelf / flower
    const sp = [], sr = [];
    for (let i = 0; i < NSP; i++) {
      if (Math.random() < .5) { const c = halos[(Math.random() * halos.length) | 0]; sp.push(c[0] + gauss() * .8, c[1] + gauss() * .8, c[2]); }
      else { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * 26; sp.push(Math.cos(a) * r, Math.sin(a) * r, .1); }
      sr.push(Math.random(), Math.random(), 0, rnd(.04, .09));
    }
    for (const c of halos) { sp.push(c[0], c[1], c[2]); sr.push(c[4], c[5], 1, c[3]); }
    this.gSpore = new THREE.BufferGeometry();
    this.gSpore.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); this.gSpore.setAttribute('aR', new THREE.Float32BufferAttribute(sr, 4));

    // fireflies: the first NBODY live low in the clearing (they get bodies), most of the rest in and around it, more near the ground
    const fp = new Float32Array(NF * 3), fr = new Float32Array(NF * 4);
    for (let i = 0; i < NF; i++) {
      const a = Math.random() * TAU;
      const r = i < NBODY ? Math.sqrt(Math.random()) * (CLR + 2) : Math.random() < .6 ? Math.sqrt(Math.random()) * (CLR + 4) : CLR + Math.random() * 18;
      const z = i < NBODY ? rnd(.5, 4.5) : .4 + Math.pow(Math.random(), 1.5) * 15;
      fp.set([Math.cos(a) * r, Math.sin(a) * r, z], i * 3);
      fr.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    this.gFly = new THREE.BufferGeometry();
    this.gFly.setAttribute('position', new THREE.BufferAttribute(fp, 3)); this.gFly.setAttribute('aR', new THREE.BufferAttribute(fr, 4));
    // the beetle: a lathe body along +x (head -> pronotum -> elytra -> lantern), 2 antennae; wings as a separate mesh
    const iH = new THREE.InstancedBufferAttribute(fp.slice(0, NBODY * 3), 3), iR = new THREE.InstancedBufferAttribute(fr.slice(0, NBODY * 4), 4);
    const BP = [[.52, 0], [.48, .05], [.43, .085], [.37, .075], [.33, .15], [.24, .2], [.14, .18], [.06, .17], [-.08, .18], [-.2, .17], [-.29, .14], [-.38, .12], [-.46, .08], [-.52, 0]];
    const bp = [], bn = [], bw = [], bi = [], NRB = 8;
    BP.forEach(([x, r], i) => {
      const fl = x > .12 && x < .36 ? .45 : .62;
      const [x2, r2] = BP[Math.min(BP.length - 1, i + 1)], [x1, r1] = BP[Math.max(0, i - 1)];
      for (let j = 0; j <= NRB; j++) {
        const t = j / NRB * TAU, c = Math.cos(t), s = Math.sin(t);
        bp.push(x, c * r, s * r * fl); bn.push(...norm([-(r2 - r1) / (x2 - x1 || -1e-3), c, s / fl])); bw.push(0, 0, 0, 0);
      }
    });
    for (let i = 0; i < BP.length - 1; i++) for (let j = 0; j < NRB; j++) { const a = i * (NRB + 1) + j, d = a + NRB + 1; bi.push(a, d, a + 1, a + 1, d, d + 1); }
    for (const sg of [-1, 1]) {                                       // antennae: thin curved ribbons
      const b = bp.length / 3;
      for (let k = 0; k <= 3; k++) { const f = k / 3, x = .48 + .35 * f, y = sg * (.03 + .2 * f), z = .03 + .12 * f - .06 * f * f;
        bp.push(x, y - .012, z, x, y + .012, z); bn.push(0, 0, 1, 0, 0, 1); bw.push(2, f, 0, sg, 2, f, 0, sg); }
      for (let k = 0; k < 3; k++) { const o = b + k * 2; bi.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    }
    this.gBug = new THREE.InstancedBufferGeometry();
    this.gBug.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); this.gBug.setAttribute('normal', new THREE.Float32BufferAttribute(bn, 3));
    this.gBug.setAttribute('aW', new THREE.Float32BufferAttribute(bw, 4)); this.gBug.setIndex(bi);
    this.gBug.setAttribute('iH', iH); this.gBug.setAttribute('iR', iR); this.gBug.instanceCount = NBODY;
    const wp = [], wn = [], ww = [], wi = [];
    for (const sg of [-1, 1]) {
      const b = wp.length / 3;
      for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) { const a = i / 2, c = j / 2 - .5; wp.push(0, 0, 0); wn.push(0, 0, 1); ww.push(1, a * (1 - .25 * Math.abs(c) * a) + .02, c * (1 - .5 * a), sg); }
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const a = b + i * 3 + j, d = a + 3; wi.push(a, d, a + 1, a + 1, d, d + 1); }
    }
    this.gWing = new THREE.InstancedBufferGeometry();
    this.gWing.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); this.gWing.setAttribute('normal', new THREE.Float32BufferAttribute(wn, 3));
    this.gWing.setAttribute('aW', new THREE.Float32BufferAttribute(ww, 4)); this.gWing.setIndex(wi);
    this.gWing.setAttribute('iH', iH); this.gWing.setAttribute('iR', iR); this.gWing.instanceCount = NBODY;

    // ---- ground disc, sky dome, distant tree line, moon, shafts, mist, stars
    const gp = [], gi = [], NA = 64, NRr = 30;
    gp.push(0, 0, 0);
    for (let i = 1; i <= NRr; i++) { const r = 62 * Math.pow(i / NRr, 1.6); for (let j = 0; j < NA; j++) { const a = j / NA * TAU; gp.push(Math.cos(a) * r, Math.sin(a) * r, r > 30 ? (r - 30) * .04 : 0); } }
    for (let j = 0; j < NA; j++) gi.push(0, 1 + j, 1 + (j + 1) % NA);
    for (let i = 1; i < NRr; i++) for (let j = 0; j < NA; j++) { const a = 1 + (i - 1) * NA + j, b = 1 + (i - 1) * NA + (j + 1) % NA, c = a + NA, d = b + NA; gi.push(a, c, b, b, c, d); }
    this.gGround = new THREE.BufferGeometry(); this.gGround.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); this.gGround.setIndex(gi);
    this.gSky = new THREE.SphereGeometry(85, 32, 16); this.gSky.rotateX(Math.PI / 2);
    const lp = [], lq = [], lr = [], li = [];
    [[36, 46, .07], [46, 56, .12], [58, 70, .2]].forEach(([R, n, hz]) => {
      for (let k = 0; k < n; k++) {
        const a = (k + Math.random() * .6) / n * TAU, r = R + rnd(-3, 3), Hc = rnd(10, 22) * (r / 40), W = Hc * rnd(.32, .45), b = lp.length / 3;
        const c = [Math.cos(a) * r, Math.sin(a) * r], t = [-Math.sin(a), Math.cos(a)], z0 = r > 30 ? (r - 30) * .04 - .5 : -.5;
        for (const [x, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { lp.push(c[0] + t[0] * W * x, c[1] + t[1] * W * x, z0 + y * Hc); lq.push(x, y); lr.push(Math.random() < .45 ? 0 : 1, Math.random(), hz, 0); }
        li.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    });
    this.gLine = new THREE.BufferGeometry(); this.gLine.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    this.gLine.setAttribute('aQ', new THREE.Float32BufferAttribute(lq, 2)); this.gLine.setAttribute('aR', new THREE.Float32BufferAttribute(lr, 4)); this.gLine.setIndex(li);
    this.gMoon = new THREE.BufferGeometry();
    this.gMoon.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
    this.gMoon.setAttribute('aQ', new THREE.Float32BufferAttribute([-1, -1, 1, -1, -1, 1, 1, 1], 2));
    this.gMoon.setIndex([0, 1, 2, 1, 3, 2]);
    const moonDir = norm(MOON), SH = { a: [], b: [], s: [] }; this.pools = [];
    for (let k = 0; k < 7; k++) {
      const g = [gauss() * 4.5, gauss() * 4.5, 0], top = [g[0] + moonDir[0] * 30, g[1] + moonDir[1] * 30, moonDir[2] * 30];
      const w0 = rnd(.6, 1.4), w1 = w0 * rnd(1.6, 2.6);
      for (const [sd, en] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { SH.a.push(...top); SH.b.push(...g); SH.s.push(sd, en, w0, w1); }
      this.pools.push([g[0], g[1], w1 * 1.1]);
    }
    const sidx = []; for (let q = 0; q < 7; q++) { const o = q * 4; sidx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    this.gShaft = new THREE.BufferGeometry();
    this.gShaft.setAttribute('position', new THREE.Float32BufferAttribute(SH.a, 3));
    this.gShaft.setAttribute('aA', new THREE.Float32BufferAttribute(SH.a, 3)); this.gShaft.setAttribute('aB', new THREE.Float32BufferAttribute(SH.b, 3));
    this.gShaft.setAttribute('aS', new THREE.Float32BufferAttribute(SH.s, 4)); this.gShaft.setIndex(sidx);
    const mp = [], mr = [];
    for (let i = 0; i < NMIST; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * 30; mp.push(Math.cos(a) * r, Math.sin(a) * r, rnd(.3, 2.2)); mr.push(Math.random(), Math.random(), Math.random(), rnd(5, 10)); }
    this.gMist = new THREE.BufferGeometry();
    this.gMist.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3)); this.gMist.setAttribute('aR', new THREE.Float32BufferAttribute(mr, 4));
    const fg = [], fi = [];                                           // two low mist sheets
    for (const z of [.16, .42]) {                                // low enough that the line where a sheet cuts a trunk hides in the grass
      const b = fg.length / 3, n = 24; fg.push(0, 0, z);
      for (let j = 0; j < n; j++) { const a = j / n * TAU; fg.push(Math.cos(a) * 40, Math.sin(a) * 40, z); fi.push(b, b + 1 + j, b + 1 + (j + 1) % n); }
    }
    this.gFog = new THREE.BufferGeometry(); this.gFog.setAttribute('position', new THREE.Float32BufferAttribute(fg, 3)); this.gFog.setIndex(fi);
    const stp = [], str = [];
    for (let i = 0; i < NSTAR; i++) { const a = Math.random() * TAU, e = rnd(.12, 1.5), r = 75; stp.push(Math.cos(a) * Math.cos(e) * r, Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r); str.push(Math.random(), Math.random()); }
    this.gStar = new THREE.BufferGeometry();
    this.gStar.setAttribute('position', new THREE.Float32BufferAttribute(stp, 3)); this.gStar.setAttribute('aR', new THREE.Float32BufferAttribute(str, 2));
    this.stats = { trees: trees.length, pines: trees.filter((t) => t.pine).length, ...st, ferns: ferns.length, caps: caps.length, fungi: fungiSpots.length, fireflies: NF, bodies: NBODY,
      vWood: S.n, vFol: FO.n, vGrass: G.n, vMush: MU.n };
  }

  setMaster(m) { super.setMaster(m); this.U.uMaster.value = m; }
  vary() {
    super.vary();
    const a = Math.random() * TAU; this.U.uWind.value.set(Math.cos(a), Math.sin(a));
  }
  update(F, D, now) {
    const U = this.U, B = D.B, dt = clamp(D.dt || 1 / 60, 0, .1), L = D.pal.list(now), mode = FV !== null ? +FV % 4 : this.variant % 4;
    const g = (tau) => 1 - Math.exp(-dt / tau), bd = F.state === 'breakdown', build = F.state === 'build';
    this.e += (F.energy - this.e) * g(.4); this.hatS += (F.hat_env - this.hatS) * g(.04); this.bassS += ((F.bass || 0) - this.bassS) * g(.1);
    const lastDrop = D.CH ? D.CH.lastDropB : -999, ed = B - lastDrop, hype = ed >= 0 && ed < 32 ? Math.exp(-ed / 10) : 0;
    // kick: a wave of synchronized blinks from a point in the swarm (the vortex centre while building)
    if (F.kick_env > .55 && this.kk <= .55) {
      const K = this.kslot ? U.uK1.value : U.uK0.value, v = this.vort;
      const c = [gauss() * 4 * (1 - v), gauss() * 4 * (1 - v), (1 - v) * rnd(1, 7) + v * rnd(3, 10)];
      if (mode === 1 && v < .5) c[2] = rnd(.5, 2.5);
      K.set(c[0], c[1], c[2], now);
      const amp = (.65 + .55 * clamp(F.kick_env)) * (bd ? .55 : 1) * (1 + .5 * hype);
      if (this.kslot) U.uKa.value.y = amp; else U.uKa.value.x = amp;
      this.kslot ^= 1;
    }
    this.kk = F.kick_env;
    // snare: a cluster bursts upward
    if (F.snare_env > .5 && this.sn <= .5) {
      const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * (CLR + 3);
      U.uSn.value.set(Math.cos(a) * r, Math.sin(a) * r, rnd(1, 6), now); U.uSnA.value = bd ? .6 : 1;
    }
    this.sn = F.snare_env;
    // spectrum by height
    for (let b = 0; b < NB; b++) {
      let s = 0; const k0 = Math.floor(b * SPEC_N / NB), k1 = Math.floor((b + 1) * SPEC_N / NB);
      for (let k = k0; k < k1; k++) s += F.spectrum ? F.spectrum[k] || 0 : 0;
      const v = clamp(s / (k1 - k0) * (1.1 + b * .06));
      this.spec[b] += (v - this.spec[b]) * (v > this.spec[b] ? g(.02) : g(.12));
      U.uSpec.value[b] = this.spec[b] * (bd ? .5 : 1);
    }
    // build: the vortex gathers; the drop releases it
    const vT = build ? smooth(clamp(F.build * 1.25)) * .95 : 0;
    this.vort += (vT - this.vort) * (vT > this.vort ? g(.5) : g(.25));
    if (lastDrop > this.dropSeen && ed >= 0 && ed < 1) { this.dropSeen = lastDrop; this.dropT = now; U.uDrop.value.set(0, 0, this.vort > .2 ? 7 : 5, now); this.vort = 0; }
    const de = now - this.dropT, flash = de >= 0 && de < 6 ? Math.exp(-de * 4) : 0;
    // densities, speeds, mist
    const densT = bd ? .3 : F.state === 'drop' ? .7 : .5 + .2 * this.e + .15 * hype + .15 * this.vort;
    this.dens += (clamp(densT) - this.dens) * g(bd ? 1.5 : .4);
    const spd = bd ? .4 : .75 + .5 * this.e + 1.4 * this.vort + .6 * hype;
    this.tf += dt * spd;
    this.mist += ((bd ? 1 : .45 - .2 * this.e) - this.mist) * g(1.2);
    this.shaft += ((bd ? .09 : .04) + .08 * flash - this.shaft) * g(.5);
    const brT = (bd ? .75 : 1) * (.75 + .25 * this.e) + .12 * hype;
    this.br += (brT - this.br) * g(.3);
    // flowers: half open, opening with the build (and the energy), burst open on the drop, slowly open in a breakdown
    const blT = bd ? .85 : clamp(.3 + .3 * this.e + .7 * this.vort + .6 * hype);
    this.bloom += (blT - this.bloom) * g(bd ? 2 : .6);
    // uniforms
    U.uT.value = now; U.uTf.value = this.tf; U.uBeat.value = B; U.uBright.value = this.br;
    U.uBase.value = (.16 + .06 * this.e) * (bd ? .85 : 1) + .03 * hype;
    U.uHat.value = clamp(this.hatS * 1.4); U.uKick.value = clamp(F.kick_env) * (bd ? .4 : 1); U.uSway.value = clamp(this.bassS * (bd ? .6 : 1.1) + .3 * this.vort);
    U.uFlash.value = flash; U.uHigh.value = clamp(F.high || 0);
    U.uVortex.value = this.vort; U.uDens.value = this.dens; U.uRate.value = 1 + 4 * this.vort + (bd ? -.4 : 0);
    U.uMush.value = clamp((F.lowmid || 0) * .8 + (F.mid || 0) * .4); U.uSpore.value = bd ? 1 : .35 + .4 * this.e;
    U.uMist.value = this.mist; U.uShaft.value = this.shaft; U.uMoonI.value = 1 + .8 * flash; U.uBloom.value = this.bloom;
    U.uSw.value.set(0, 0, 2.5 + 3 * this.vort);                                   // the swarm's light on the forest around it
    U.uSwI.value = (.55 + .5 * this.e) * this.dens * (bd ? .6 : 1) + .35 * clamp(F.kick_env) + .8 * flash + .4 * this.vort;
    U.uC0.value.setRGB(...D.pal.at(.12 + now * .006, now, L)); U.uC1.value.setRGB(...D.pal.at(.5 + now * .006, now, L)); U.uC2.value.setRGB(...D.pal.at(.8 + now * .004, now, L));
    const sc = this.group.scale.x; U.uScale.value = sc;
    const sat = sc < .95, mOn = U.uMaster.value > .02;       // (opaque parts vanish when faded out: no black occluders)
    for (const o of this.sky) o.visible = !sat && (mOn || o.material.transparent);
    for (const o of this.solids) o.visible = mOn;
    for (const o of this.near) o.visible = !sat && mOn;
    const z = this.pz;
    if (z && z.on) {
      U.uPc.value.fromArray(z.c); U.uSuck.value = z.suck; U.uTwist.value = z.twist;
      U.uBreath.value = z.hist ? clamp(z.hist[z.idx] * z.gain * 4, -1, 1.5) : 0;
    } else { U.uSuck.value = 0; U.uTwist.value = 0; U.uBreath.value = 0; }
    // camera
    if (mode === 0) this.stage = { kind: 'orbit', target: [0, 0, 4], dist: 9, el: [.1, .22], lens: 15, roll: .4, R: 11 };
    else if (mode === 1) this.stage = { kind: 'orbit', target: [1.5, 0, 1.2], dist: 7.5, el: [.03, .07], lens: 14, roll: .3, R: 9 };
    else if (mode === 2) this.stage = { kind: 'orbit', target: [0, 0, 12], dist: 12, el: [.12, .22], lens: 15, roll: .45, R: 11 };
    else this.stage = { kind: 'orbit', target: [0, 0, 4], dist: 44, el: [.62, .12], lens: 20, roll: .3, R: 20 };   // steep enough to see into the clearing over the canopy
  }
}

export const WORLDS_FIREFLIES = [FireflyForest];
