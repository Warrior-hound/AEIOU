// AEIOU 3D - nature worlds: VOLCANO. A volcano and its lava field at night, erupting with the music - HIGH-DEFINITION version.
//
// Built once (CPU, smooth shaded meshes, one draw call per kind of thing):
//   - the TERRAIN: one sculpted solid surface (polar grid, ~50k vertices, finer near the summit): a rugged cone and caldera
//     (gullies, a raised lip, crags), the lava plain, and a ring of distant rocky mountains. Per pixel (from one small
//     procedural noise texture): crag ridges lit red by the crater and the fountain, ash slopes streaked down the flanks,
//     dark glassy solidified flows, glowing fissures running down the cone; on the plain real crust plates (two scales of
//     Voronoi plates: ropy pahoehoe folds or rough aa clinker) with molten seams between them; derivative bump-mapped normals.
//     The rivers carve channels into it between raised levees that glow at the lava's edge.
//   - 7 lava RIVERS (+ forks): viscous, slightly domed glowing surfaces that flow down the channels - bright molten streaks
//     move with the flow, a dark cooling crust of plates rides on top (more of it the further the lava has run), the plates
//     crack open with the bass and peel at their rims; on the steep upper flanks the lava runs fast and clear (lava falls).
//   - the crater LAVA LAKE: a boiling surface (domes that swell and burst, crust plates drifting out from the upwelling,
//     molten seams) + spatter thrown up by every burst bubble; it rises with the build (the crater swells).
//   - LAVA BOMBS: tumbling glowing rocks (cracked crust, incandescent cracks that cool in flight) with smoke trails.
//   - embers (streaks on ballistic arcs from 12 burst slots + a continuous spray), floating ash + sparks.
//   - the PLUME: billowing ash puffs (volume from a noise texture, alpha blended: a dark mass over the stars), lit from
//     below by the crater; steam vents on the flanks and the plain; volcanic LIGHTNING in the plume on drops.
//   - glows (crater, plume light, drop flash) and a horizon haze that the eruption lights.
// Everything moves on the GPU from a handful of uniforms; the CPU only watches the music (~0.05 ms per frame).
// Music: bass = lava pulses outward through the seams + the rivers glow, swell and flow faster, their crust cracks open /
//        kick = an ember burst from the crater + the lake heaves (the bar's "1" = bigger, with lava bombs + a small ground
//        ring) / snare = a random set of crust plates flashes at their seams / hats = sparks twinkle / spectrum = the seams
//        and the cone's fissures glow by height band (bass on the plain, highs at the summit) / build = rumble: the ground
//        trembles, the crater swells (the lake rises and boils), more smoke, the spray climbs /
//        DROP = ERUPTION: a huge fountain for ~6 s, ember explosion, bombs, lightning in the plume, a shockwave ring across
//        the whole field, lava surges down every river / breakdown = the crust cools: the rivers and the lake crust over,
//        dull red, slow smoke / pressure = the plume is blown out, vacuum = sucked back into the crater (and twisted).
// Variants (camera): 0 ORBIT round the cone / 1 FIELD (immersed: down on the lava field between the rivers) /
//           2 CRATER (above the caldera looking in) / 3 PANORAMA (wide, with the plume).
import * as THREE from 'three';
import { TAU, clamp, gauss } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';

const Q = new URLSearchParams(location.search);
const NV = Q.get('vv');                                // test hook: ?vv=2 forces a variant
const H = 10, FLOOR = 7.6, RIM = 3.2, RC = 21, RF = 44;  // summit height, crater floor, rim radius, cone base, field radius
const RFAR = 175;                                      // the distant mountains end here
const NS = 12, PER = 520, NB = 30;                     // burst slots, ember streaks per slot, lava bombs per slot
const NTR = 10;                                        // smoke puffs per bomb trail
const NSPRAY = 1400, NSMOKE = 1500, NASH = 2400, NSPAT = 900, NBUB = 18, NBOLT = 6;
const CR = [0, 0, H - 1.6];                            // where the embers leave the crater

const COMMON = /* glsl */`
  uniform float uT, uMaster, uBright, uFlow, uBass, uKick, uSnare, uSnN, uHat, uBuild, uCool, uCrater, uTrem, uEnergy;
  uniform float uShockR, uShockA, uDropE, uSurge, uFlash, uTint, uPx, uSuck, uBreath, uTwist, uSmokeT, uFire, uLakeT, uLit;
  uniform vec3 uC0, uC1;
  uniform float uSpec[16];
  uniform float uBolt[${NBOLT}];
  uniform vec4 uBurst[${NS}];
  uniform sampler2D uNoise;
  #define H ${H.toFixed(1)}
  #define FLOOR ${FLOOR.toFixed(1)}
  #define RIM ${RIM.toFixed(1)}
  #define RC ${RC.toFixed(1)}
  #define RF ${RF.toFixed(1)}
  float hash(float n) { return fract(sin(n) * 43758.5453); }
  vec4 nz(vec2 u) { return texture2D(uNoise, u); }   // r, g: fbm  b: Voronoi edge distance  a: Voronoi cell id
  #define SCL length(modelMatrix[0].xyz)
  // close to the crater everything there stacks up on screen (looking down the fountain): expose it down
  #define NEARC mix(.3, 1., smoothstep(5., 28., distance(cameraPosition, (modelMatrix * vec4(0., 0., H - 1., 1.)).xyz) / SCL))
  // incandescence ramp (dark red -> orange -> yellow -> white), tinted by the palette, cooled in breakdowns
  vec3 lava(float k) {
    k *= 1. - .35 * uCool;
    vec3 c = mix(vec3(.45, .015, .0), vec3(1., .22, .0), smoothstep(0., .45, k));
    c = mix(c, vec3(1., .66, .12), smoothstep(.45, .85, k));
    c = mix(c, vec3(1., .97, .78), smoothstep(.85, 1.35, k));
    float l = dot(c, vec3(.3, .5, .2));
    return mix(c, uC0 * l * 1.7, uTint);
  }
  float groundH(float r) { return r < RIM ? FLOOR : H * pow(1. - clamp((r - RIM) / (RC - RIM), 0., 1.), 1.8); }
  vec3 shake(vec3 p) {                        // the ground trembles (builds, the drop)
    float r = length(p.xy), k = uTrem * (.35 + .65 * exp(-r / 18.)) * (1. - smoothstep(60., 90., r));
    p.z += k * .09 * sin(uT * 47. + p.x * 1.3 + p.y * .7);
    p.xy += k * .05 * vec2(sin(uT * 61. + p.y * 1.1), sin(uT * 53. + p.x * .9));
    return p;
  }
  float edge(float r) { return 1. - smoothstep(${(RF - 9).toFixed(1)}, RF, r); }
  float shock(float r, float w) { return uShockA * exp(-pow((r - uShockR) / w, 2.)); }
  vec3 air(vec3 p) {                          // the plume: blown out by the pressure, sucked back into the crater, twisted
    vec3 c = vec3(0., 0., H - 1.), q = p - c;
    float a = uTwist * .6 * exp(-length(q) / 25.), cs = cos(a), sn = sin(a);
    q.xy = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y);
    return c + q * (1. + .14 * uBreath - .6 * uSuck);
  }
  float fogF(float d) { return mix(1., .28, smoothstep(30., 150., d)); }
  // Voronoi plates (fragment): x = F2 - F1 (0 on the seams), y = cell id, z = F1
  vec2 h22(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
  vec3 vor(vec2 p) {
    vec2 i = floor(p), f = fract(p); float d1 = 8., d2 = 8., id = 0.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y)), o = h22(i + g); float d = length(g + o - f);
      if (d < d1) { d2 = d1; d1 = d; id = fract(o.x * 7.7 + o.y * 3.1); } else if (d < d2) d2 = d; }
    return vec3(d2 - d1, id, d1);
  }
`;

// ---------------------------------------------------------------------------------------------- terrain (opaque, lit)
const TER_V = /* glsl */`${COMMON}
  attribute vec4 aT;                          // r, distance to the nearest river's edge, height / H, random
  varying vec3 vP, vN, vCl; varying vec4 vT; varying float vNear, vDist;
  void main() {
    vP = position; vN = normal; vT = aT; vNear = NEARC;
    float s2 = dot(modelMatrix[0].xyz, modelMatrix[0].xyz);
    vCl = transpose(mat3(modelMatrix)) * (cameraPosition - modelMatrix[3].xyz) / s2;   // the camera in local space
    vec4 mv = modelViewMatrix * vec4(shake(position), 1.);
    vDist = length(mv.xyz) / SCL;
    gl_Position = projectionMatrix * mv;
  }`;
const TER_F = /* glsl */`${COMMON}
  varying vec3 vP, vN, vCl; varying vec4 vT; varying float vNear, vDist;
  float ridge(float n) { return 1. - abs(2. * n - 1.); }
  void main() {
    vec3 P = vP; float r = length(P.xy), hn = clamp(P.z / H, 0., 1.), th = atan(P.y, P.x);
    float dE = vT.y, onCone = step(RIM, r), heat = exp(-max(dE, 0.) / .9) * onCone;
    float wCone = 1. - smoothstep(RC - 5., RC + 4., r), wCrat = 1. - smoothstep(RIM - .2, RIM + .5, r), wPl = 1. - wCone;
    float fine = nz(P.xy / 2.3 + .61).g, micro = nz(P.xy / .6 + .2).r;
    // the plain: crust plates at two scales (pahoehoe: smooth with ropy folds / aa: rough clinker), molten seams between them
    vec2 wp = P.xy + (nz(P.xy / 9.).rg - .5) * 3.2;
    vec3 vb = vor(wp / 6.5 + 3.1), vs = vor((wp + (nz(P.xy / 2.7 + .3).gr - .5) * .9) / 1.8 + 7.7);
    float reg = smoothstep(.25, .75, nz(P.xy / 37. + .71).g + .6 * heat);   // hot and crusted-over regions
    float fb = fwidth(vb.x), fs = fwidth(vs.x), aaS = 1. - smoothstep(.12, .4, fs);
    float paho = step(.45, vb.y);
    vec2 rd = vec2(cos(vb.y * 40.), sin(vb.y * 40.));
    float rope = (.5 + .5 * sin(dot(P.xy, rd) * 7. + fine * 7. + vs.y * 3.)) * smoothstep(.05, .3, vs.x);
    float hPlain = smoothstep(0., .3, vb.x) * .14 + smoothstep(0., .25, vs.x) * .06 * aaS + mix(micro * .1 + fine * .04, rope * .05, paho);
    // the cone: ash streaks down the slope + crags (ridged noise, two scales) + glowing fissures
    vec2 cu = vec2(th / 6.2831853 * 10., r / 26.);
    vec4 Cs = nz(cu), Cg = nz(P.xy / 6.5 + .23), Cf = nz(P.xy / 1.9 + .41);
    float crag = pow(ridge(Cg.g), 3.) * smoothstep(.25, .85, hn + .3 * Cs.r + wCrat);
    float cragF = pow(ridge(Cf.g), 4.);
    float hCone = Cs.r * .2 + crag * .3 + cragF * .07 + micro * .04;
    float hb = mix(hPlain, hCone, wCone);
    // bump-mapped normal (screen-space derivatives)
    vec3 N = normalize(vN);
    vec3 dpx = dFdx(P), dpy = dFdy(P); float dhx = dFdx(hb), dhy = dFdy(hb);
    vec3 r1 = cross(dpy, N), r2 = cross(N, dpx); float det = dot(dpx, r1);
    vec3 Nb = normalize(abs(det) * N - sign(det) * (dhx * r1 + dhy * r2) * 1.4);
    // light: the fountain / plume base above the crater, the lake inside it, the lava next to you, a faint moon
    vec3 Lp = vec3(0., 0., H + 3.5) - P; float dp = length(Lp);
    float fireD = max(dot(Nb, Lp / dp), 0.) * uFire / (1. + dp * dp / 160.);
    vec3 Lc = vec3(0., 0., FLOOR + .6) - P; float dc = length(Lc);
    float lakeD = max(dot(Nb, Lc / dc), 0.) * (.5 + uCrater + uKick) * 2.2 / (1. + dc * dc / 3.) * (1. - .5 * uCool);
    float moon = max(dot(Nb, normalize(vec3(.45, -.35, .82))), 0.);
    float lavaL = heat * (.35 + .65 * max(Nb.z, 0.)) * (.35 + .9 * uBass + .8 * uSurge) * (1. - .5 * uCool);
    // albedo: basalt (plate to plate variation), ash slopes, dark glassy solidified flows
    vec3 rock = mix(vec3(.06, .05, .05), vec3(.018, .016, .02), fine) * (.6 + .8 * micro);
    rock *= mix(1., .65 + .7 * vs.y, wPl * aaS);
    vec3 ash = mix(vec3(.1, .09, .09), vec3(.05, .045, .05), Cs.g) * (.85 + .3 * micro);
    float ashW = wCone * smoothstep(.3, .65, Cs.g + .35 * hn) * (1. - crag) * (1. - wCrat);
    float flowW = wCone * (1. - wCrat) * smoothstep(.6, .66, nz(vec2(th / 6.2831853 * 7., r / 45.) + .5).r);
    vec3 alb = mix(rock, ash, ashW);
    alb = mix(alb, vec3(.012, .01, .012), flowW * .85);
    alb = mix(alb, alb * uC1 * 2.2, .22);
    // emission terms (the seam light falls on the rock too)
    int b = int(hn * 15.99);
    float wave = pow(.5 + .5 * sin(r * .42 - uFlow * 2.3 + vb.y * .8), 7.) * uBass * .9;   // bass pulses outward
    float sn = uSnare * step(hash(floor(vb.y * 97.) + uSnN), .38) * 1.1;                  // snare: random plates flash
    float band = uSpec[b] * (.15 + .9 * hn) * .5;                                        // height = frequency band
    float crat = (.25 + .6 * uCrater) * exp(-max(r - RIM, 0.) / 2.5) * .6;
    float sh = (shock(r, 1.8) * .8 + uFlash * .12) * vNear;
    float g = ((.06 + .35 * heat + .12 * uEnergy) * (.6 + .4 * uBass) + wave + sn + band + crat + sh) * (1. - .5 * uCool) * edge(r);
    float K = .2 + .35 * heat + .45 * clamp(wave + sn + sh, 0., 1.5);
    float bw = .045 + .06 * uBass + .04 * heat;
    float seamB = 1. - smoothstep(0., bw + fb, vb.x), seamS = (1. - smoothstep(0., bw * .6 + fs, vs.x)) * .35 * aaS;
    float seam = (seamB + seamS) * wPl * (.25 + .75 * reg);
    float seamL = (exp(-vb.x * 16.) + .4 * exp(-vs.x * 22.) * aaS) * wPl;                // the plate edges lit by their seam
    float fis = (1. - smoothstep(0., .045 + .03 * uBass + fwidth(Cs.b), Cs.b)) * step(.55, nz(cu * .5 + .13).g) * wCone * (1. - wCrat);
    vec3 col = alb * (vec3(1., .42, .16) * fireD * 1.5 + lava(.42) * lakeD + lava(.32) * lavaL * .8 + lava(.4) * seamL * g * 2.5
                      + mix(vec3(.25, .3, .55), uC1, .4) * moon * .2 + .012);
    vec3 V = normalize(vCl - P);
    col += flowW * pow(1. - max(dot(Nb, V), 0.), 4.) * lava(.35) * (.04 + .2 * fireD);           // glassy sheen on old flows
    col += lava(.4) * (crag + .5 * cragF) * wCone * hn * (.05 + .25 * uCrater + .3 * uKick) * (1. - .5 * uCool); // lava-lit crags
    vec3 em = lava(K + .25 * seam) * g * (seam * 1.1 + fis * (.5 + 3. * band + 1.5 * crat));
    em += lava(.45) * exp(-dE * dE / .03) * onCone * (.06 + .22 * uBass + .5 * uSurge) * (1. - .55 * uCool) * edge(r) * vNear;  // glowing levees
    em += lava(.55) * shock(r, 2.2) * .18 * vNear * edge(r + 20.);
    em += vec3(1., .5, .2) * uFlash * .03;
    gl_FragColor = vec4((col + em) * fogF(vDist) * uBright * uMaster, 1.);
  }`;

// ---------------------------------------------------------------------------------------------- lava rivers (opaque, emissive)
const RIVER_V = /* glsl */`${COMMON}
  attribute vec4 aR, aR2;                     // s along, x across (-1.1..1.1), half width, id | slope, r, -, -
  varying vec4 vR, vR2; varying float vNear, vDist;
  void main() {
    vR = aR; vR2 = aR2; vNear = NEARC;
    vec3 p = position;
    p.z += (.03 + .06 * uBass + .1 * uSurge) * (.5 + .5 * sin(aR.x * .9 - uFlow * 3. + aR.w * 9.)) * (1. - min(aR.y * aR.y, 1.));   // viscous swell
    vec4 mv = modelViewMatrix * vec4(shake(p), 1.);
    vDist = length(mv.xyz) / SCL;
    gl_Position = projectionMatrix * mv;
  }`;
const RIVER_F = /* glsl */`${COMMON}
  varying vec4 vR, vR2; varying float vNear, vDist;
  void main() {
    float s = vR.x, x = vR.y, w = vR.z, id = vR.w, sl = vR2.x, rr = vR2.y;
    float sp = .55 + 1.8 * sl;                                // steep = fast (the lava falls off the summit)
    vec2 um = vec2(x * .42 + id * 7., s * .065 - uFlow * .3 * sp);
    float m1 = nz(um).r, m2 = nz(um * vec2(1.7, 3.) + .3).g, m3 = nz(um * vec2(4.5, 8.) + .7).r;
    float hot = smoothstep(.4, .95, m1 * .6 + m2 * .45 + m3 * .3 - .1 + .25 * sl);
    // the surge front of the drop
    float front = uDropE * 8.5, sg = uDropE < 12. ? uSurge * vNear * smoothstep(0., .5, uDropE) * (smoothstep(front + 1., front - 8., s) * .4 + exp(-pow((s - front) / 1.4, 2.))) : 0.;
    // the crust: plates riding slower than the melt, more of them downstream / when it cools, cracked open by the bass
    vec2 cq = vec2(x * w, s - uFlow * 1.9 * sp);
    vec3 cr = vor((cq + (nz(cq * .4).rg - .5) * .5) / .5 + id * 17.);
    float cover = clamp(.3 + s / 38. + .6 * uCool - .3 * uBass - 1.5 * sg - .45 * sl, 0., .95);
    float plate = step(cr.y, cover);
    float cw = .06 + .14 * uBass + .06 * sl;
    float crack = 1. - smoothstep(0., cw + fwidth(cr.x), cr.x);
    float bank = smoothstep(.6, 1.05, abs(x));                // chilled margins against the levees
    float crust = max(plate * (1. - crack), bank * (.35 + .6 * cover));
    float cool = exp(-s / 34.);
    float k = .12 + .1 * cool + .55 * hot * (.6 + .5 * uBass) + .4 * sg;
    float I = (.07 + .2 * uBass + .65 * hot * hot) * (.5 + .5 * cool) * (1. - .55 * uCool) + .7 * sg + shock(rr, 1.6) * .35;
    vec3 molten = lava(k) * I;
    vec3 cc = vec3(.014, .011, .011) * (1. + 1.2 * uFire) * (.5 + nz(cq * .9).r) + lava(.08) * .02;
    float peel = plate * (1. - crack) * (1. - smoothstep(cw, cw * 3., cr.x));   // the plates' rims curl up, lit from beneath
    vec3 c = mix(molten, cc, crust * .95) + lava(.45) * peel * (.08 + .25 * uBass) * (1. - .5 * uCool);
    gl_FragColor = vec4(c * edge(rr) * fogF(vDist) * uBright * uMaster, 1.);
  }`;

// ---------------------------------------------------------------------------------------------- the crater lava lake
const BUB = /* glsl */`
  // ${NBUB} bubble sites: a dome swells, then bursts (a = 0..1 cycle, bursting from .86)
  vec2 bubC(float i) { float a = hash(i * 7.31) * 6.2831853, r = sqrt(hash(i * 3.17)) * RIM * .62; return vec2(cos(a), sin(a)) * r; }
  float bubA(float i) { return fract(uLakeT / (1.2 + 1.5 * hash(i * 5.3)) + hash(i * 9.1)); }
  float lakeZ() { return FLOOR + .3 + .55 * uCrater + .12 * uKick; }
`;
const LAKE_V = /* glsl */`${COMMON}${BUB}
  varying vec3 vP; varying float vBurst, vDome, vNear, vDist;
  void main() {
    vec3 p = position; float h = 0., bu = 0.;
    for (int i = 0; i < ${NBUB}; i++) {
      float fi = float(i), a = bubA(fi), R = .22 + .3 * hash(fi * 2.9);
      float d2 = dot(p.xy - bubC(fi), p.xy - bubC(fi)) / (R * R);
      h += smoothstep(0., .85, a) * step(a, .86) * .45 * R * exp(-d2);
      bu += smoothstep(.85, .88, a) * (1. - smoothstep(.88, 1., a)) * exp(-d2 * .6);
    }
    float r = length(p.xy);
    float conv = .05 * sin(r * 3. - uLakeT * 2.) + (.1 * uKick + .15 * uSurge) * exp(-r * r / 2.);   // heave + upwelling
    p.z = lakeZ() + h + conv;
    vP = p; vBurst = bu; vDome = h; vNear = NEARC;
    vec4 mv = modelViewMatrix * vec4(shake(p), 1.);
    vDist = length(mv.xyz) / SCL;
    gl_Position = projectionMatrix * mv;
  }`;
const LAKE_F = /* glsl */`${COMMON}
  varying vec3 vP; varying float vBurst, vDome, vNear, vDist;
  void main() {
    vec2 p = vP.xy; float r = length(p); vec2 dir = p / max(r, .01);
    // crust plates drift out from the upwelling (two-phase flow map)
    float t1 = fract(uLakeT * .07), t2 = fract(uLakeT * .07 + .5), w1 = 1. - abs(2. * t1 - 1.);
    vec3 v1 = vor((p - dir * t1 * 1.2) / .55 + 1.3), v2 = vor((p - dir * t2 * 1.2) / .55 + 9.1);
    vec2 sw = p + .35 * vec2(sin(p.y * 2.1 + uLakeT * .7), sin(p.x * 1.9 - uLakeT * .6));
    float hot = nz(sw / 2.2 + uLakeT * .03).r * .6 + nz(sw / .7 - uLakeT * .05).g * .5;
    float up = exp(-r * r / 1.2) * (.2 + uKick + 1.5 * uSurge);
    float cover = clamp(.72 + .25 * uCool - .2 * uBass - .35 * uKick - .15 * uCrater - up, 0., .95);
    float cw = .07 + .12 * uBass + .12 * uKick;
    float c1 = step(v1.y, cover) * smoothstep(0., cw + fwidth(v1.x), v1.x);
    float c2 = step(v2.y, cover) * smoothstep(0., cw + fwidth(v2.x), v2.x);
    float crust = mix(c2, c1, w1) * (1. - smoothstep(.04, .16, vDome)) * (1. - smoothstep(.1, .5, vBurst));   // domes stretch it thin
    float k = .15 + .55 * hot + .5 * vBurst + .3 * up + .15 * uKick;
    float I = ((.08 + .22 * uBass + .25 * uKick + .1 * uCrater) * (.25 + 1.6 * hot * hot) + .6 * vBurst + .45 * up) * (1. - .45 * uCool) * sqrt(vNear);
    vec3 molten = lava(k) * I;
    float rim = mix(step(v2.y, cover) * exp(-v2.x * 14.), step(v1.y, cover) * exp(-v1.x * 14.), w1);   // crust edges lit by the melt
    vec3 cc = vec3(.01, .007, .007) * (1. + uFire) * (.6 + .8 * hot) + vec3(.06, .01, 0.) * rim * (.5 + uBass) + vec3(.25, .04, 0.) * smoothstep(.03, .2, vDome) * vNear;
    vec3 c = mix(molten, cc, crust * .95) + vec3(1., .5, .2) * uFlash * .04;
    gl_FragColor = vec4(c * fogF(vDist) * uBright * uMaster, 1.);
  }`;
// spatter: glowing drops thrown up by the bursting bubbles
const SPAT_V = /* glsl */`${COMMON}${BUB}
  attribute vec4 aS4;                         // site, random, random, random
  varying float vI, vK;
  void main() {
    float fi = aS4.x, a = bubA(fi), per = 1.2 + 1.5 * hash(fi * 5.3), t = (a - .86) * per;
    float ok = step(.86, a);
    vec2 d = vec2(cos(aS4.y * 6.2831853), sin(aS4.y * 6.2831853)) * (.4 + 1.4 * aS4.z);
    float vz = 2. + 3.5 * aS4.w + 2.5 * uKick;
    vec3 p = vec3(bubC(fi) + d * t, lakeZ() + vz * t - 4.9 * t * t);
    ok *= step(lakeZ() - .05, p.z);
    vec4 mv = modelViewMatrix * vec4(shake(p), 1.);
    vI = ok * (.6 + .6 * uKick) * (1. - .5 * uCool) * NEARC; vK = .7 + .3 * aS4.w;
    gl_PointSize = ok * clamp((.06 + .06 * aS4.w) * uPx * SCL / -mv.z, 1.5, 14.);
    gl_Position = ok > .5 ? projectionMatrix * mv : vec4(2., 2., 2., 1.);
  }`;
const SOFT_F = /* glsl */`${COMMON}
  varying float vI, vK;
  void main() { vec2 d = gl_PointCoord - .5; float r2 = dot(d, d) * 4.; if (r2 > 1.) discard;
    gl_FragColor = vec4(lava(vK) * vI * (exp(-r2 * 3.) - exp(-3.)) * uBright * uMaster, 1.); }`;

// ---------------------------------------------------------------------------------------------- embers, bombs (ballistic)
const EMBER_GL = /* glsl */`
  attribute vec4 aE;                          // slot, random, random, end (0 head, 1 tail) / trail index
  vec3 emberAt(vec3 dir, float str, float e, float hv) {
    vec3 v = vec3(dir.xy * (3. + 6. * aE.y) * (.6 + .4 * str), dir.z * (9. + 15. * aE.z * aE.z) * str * hv);
    vec3 c = vec3(${CR[0]}, ${CR[1]}, ${CR[2]}) + vec3(dir.xy * 2.2, 0.);
    float d = 1. - exp(-e * .35);             // a little air drag
    return c + v * d / .35 - vec3(0., 0., 4.9 * e * e);
  }
  float gAge = 0., gGain = 1.;               // head age (s), the burst's brightness gain
  // -> position (w = 0 when dead), heat (one exit: every path initialises everything)
  vec4 ember(out float heat, vec3 dir, float tail, float hv, float bombs) {
    float str = 0., e = 0., life = 1., alive = 1.;
    gGain = 1.;
    if (aE.x < 0.) {                          // spray: loops; climbs with energy / build / crater
      life = 1.3 + 1.2 * aE.z; e = max(mod(uT + aE.y * 37., life) - tail, 0.);
      str = .3 + .25 * uEnergy + .55 * uBuild + .25 * uCrater;
    } else {
      vec4 B = uBurst[int(aE.x + .5)];
      float a0 = uT - B.x;
      life = 2.2 + 3.5 * aE.z; str = B.y; gGain = B.w;
      e = max(a0 - tail, 0.);
      alive = step(0., a0) * step(a0, life) * (1. - step(.5, bombs) * step(B.z, .5));
    }
    gAge = e + tail;
    vec3 p = emberAt(dir, str, e, hv);
    alive *= step(groundH(length(p.xy)) - .1, p.z);
    heat = alive * (1. - e / life);
    return vec4(air(p), 1.) * alive;
  }`;
const EMBER_V = /* glsl */`${COMMON}${EMBER_GL}
  varying float vI, vK;
  void main() {
    float heat, tail = aE.w * STREAK;
    vec4 p = ember(heat, normalize(position), tail, HV, BOMBS);
    float tw = 1. + 2.5 * uHat * step(.8, hash(aE.y * 311. + floor(uT * 15.)));
    vI = (.18 + 1.05 * heat * heat) * gGain * smoothstep(0., .2, gAge) * tw * (1. - .3 * aE.w) * (aE.x < 0. ? .22 + .3 * uEnergy + .7 * uBuild : 1.); float nc = NEARC; vI *= nc * (aE.x < 0. ? nc * step(aE.y, mix(.3, 1., nc)) : 1.);   // close to the crater: a sparser spray vK = (.35 + .85 * heat) * (aE.x < 0. ? mix(.5, .8, nc) : 1.);
    gl_Position = p.w > .5 ? projectionMatrix * modelViewMatrix * vec4(p.xyz, 1.) : vec4(2., 2., 2., 1.);
  }`;
const LINE_F = /* glsl */`${COMMON}
  varying float vI, vK;
  void main() { gl_FragColor = vec4(lava(vK) * vI * uBright * uMaster, 1.); }`;
// the bombs: instanced tumbling rocks
const BOMB_V = /* glsl */`${COMMON}${EMBER_GL}
  attribute vec3 aD;
  varying vec3 vO, vNv, vVv; varying float vHeat, vG, vSeed;
  vec3 rot(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1. - c); }
  void main() {
    float heat;
    vec4 p = ember(heat, normalize(aD), 0., 1.25, 1.);
    vec3 ax = normalize(vec3(hash(aE.y * 13.1) - .5, hash(aE.z * 17.3) - .5, .3));
    float ang = gAge * (2. + 5. * aE.y), sc = .18 + .3 * aE.z * aE.z;
    vec3 wp = p.xyz + rot(position * vec3(1., .85, .75), ax, ang) * sc;
    vO = position; vSeed = aE.y;
    vNv = normalize(normalMatrix * rot(normal, ax, ang));
    vec4 mv = modelViewMatrix * vec4(wp, 1.);
    vVv = -mv.xyz;
    vHeat = heat; vG = mix(1., gGain, .5) * NEARC;
    gl_Position = p.w > .5 ? projectionMatrix * mv : vec4(2., 2., 2., 1.);
  }`;
const BOMB_F = /* glsl */`${COMMON}
  varying vec3 vO, vNv, vVv; varying float vHeat, vG, vSeed;
  void main() {
    vec4 n = nz(vO.xy * .33 + vO.zx * .21 + vSeed * 7.);
    float crack = 1. - smoothstep(0., .06 + .16 * vHeat, n.b);
    float fr = pow(1. - abs(dot(normalize(vNv), normalize(vVv))), 2.);
    vec3 crust = vec3(.016, .011, .01) * (.5 + n.r) * (1. + uFire) + lava(.3) * fr * .3 * vHeat;
    vec3 c = crust + lava(.2 + .55 * vHeat) * (crack * (.35 + 1.1 * vHeat) + .05 * vHeat);
    gl_FragColor = vec4(c * vG * uBright * uMaster, 1.);
  }`;

// ---------------------------------------------------------------------------------------------- smoke: plume, vents, bomb trails (alpha blended puffs)
const PUFF_F = /* glsl */`${COMMON}
  varying float vA, vL, vK, vS, vLL; varying vec3 vSm;
  void main() { vec2 d = gl_PointCoord - .5; float r2 = dot(d, d) * 4.; if (r2 > 1.) discard;
    float n = nz(gl_PointCoord * .33 + vS).r, n2 = nz(gl_PointCoord * .7 + vS * 1.7).g;
    float dens = smoothstep(0., .55, (1. - r2) * (.3 + .9 * n + .3 * n2) - .2);
    float a = dens * vA;
    float below = smoothstep(.15, 1., gl_PointCoord.y + (n - .5) * .6);       // the underside faces the fire
    vec3 c = vSm * (.55 + .7 * n2) + lava(vK) * vL * (.25 + .75 * below) * (.6 + .6 * n) + vec3(.55, .6, 1.) * uLit * vLL * (.2 + .5 * n) * .35;
    gl_FragColor = vec4(c * a * uBright * uMaster, a * uMaster); }`;
const SMOKE_V = /* glsl */`${COMMON}
  attribute vec4 aP;                          // angle, radius, phase, size
  varying float vA, vL, vK, vS, vLL; varying vec3 vSm;
  void main() {
    float a = fract(uSmokeT * .045 + aP.z), ang = aP.x * 6.2831853 + a * 2.5;
    float rad = (1.4 + a * 6.5 + a * a * 7.) * aP.y;
    vec3 p = vec3(cos(ang) * rad + a * a * 14., sin(ang) * rad + a * a * 3., H - .5 + a * 26. * (.8 + .4 * aP.w));
    p.xy += .25 * sin(p.z * 1.7 + uT * 5. + aP.x * 9.) * exp(-a * 3.);       // heat shimmer low down
    p = air(p);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    float life = smoothstep(.03, .25, a) * (1. - smoothstep(.65, 1., a));
    float nc = NEARC;
    vL = (exp(-a * 3.5) * (.3 + uCrater + .8 * uKick) + uFlash * .3) * .3 * nc;           // underlit by the crater
    vLL = exp(-a * 1.2) * nc;
    vA = life * (.16 + .1 * aP.w) * (1. + .5 * uBuild) * (1. - .25 * uCool) * mix(.3, 1., nc) * smoothstep(1.5, 7., -mv.z / SCL);
    vK = .3 + .4 * exp(-a * 4.); vS = aP.z * 7. + aP.x * 3.;
    vSm = mix(vec3(.05, .042, .05), uC1 * .06, .3) * (.7 + .6 * a);
    gl_PointSize = clamp((1.3 + a * 6.5) * (.6 + .6 * aP.w) * uPx * SCL / -mv.z, 2., 120.);
    gl_Position = projectionMatrix * mv;
  }`;
const VENT_V = /* glsl */`${COMMON}
  attribute vec4 aP;                          // phase, random, random, size   (position = the vent)
  varying float vA, vL, vK, vS, vLL; varying vec3 vSm;
  void main() {
    float a = fract(uT * (.09 + .05 * aP.y) * (1. + uBuild + .6 * uSurge) + aP.x);
    vec3 p = position + vec3((aP.y - .5) * .6 + a * a * 2.5, (aP.z - .5) * .6 + a * .8, a * (4. + 3. * aP.z));
    p.xy += .2 * sin(uT * 2. + aP.y * 20. + a * 6.) * a;
    vec4 mv = modelViewMatrix * vec4(shake(p), 1.);
    vA = smoothstep(0., .1, a) * (1. - smoothstep(.45, 1., a)) * (.02 + .03 * aP.w) * smoothstep(1., 4., -mv.z / SCL) * (1. + .6 * uBuild + .6 * uCool);
    vL = exp(-a * 5.) * (.25 + .5 * uBass) * .6; vLL = 0.; vK = .3; vS = aP.y * 9.;
    vSm = vec3(.05, .048, .055) * (1. + .5 * aP.w);
    gl_PointSize = clamp((.3 + a * 1.6) * (.7 + .5 * aP.w) * uPx * SCL / -mv.z, 1.5, 90.);
    gl_Position = projectionMatrix * mv;
  }`;
const TRAIL_V = /* glsl */`${COMMON}${EMBER_GL}
  varying float vA, vL, vK, vS, vLL; varying vec3 vSm;
  void main() {
    float heat, k = aE.w;
    vec4 p = ember(heat, normalize(position), (k + 1.) * .075, 1.25, 1.);
    vec4 mv = modelViewMatrix * vec4(p.xyz, 1.);
    float f = 1. - k / ${NTR}.;
    vA = p.w * f * (.3 + .3 * heat) * smoothstep(0., .3, gAge) * NEARC;
    vL = heat * f * f * .9 * mix(1., gGain, .5); vK = .5 + .4 * f; vLL = 0.; vS = aE.y * 9. + k * .37;
    vSm = vec3(.06, .055, .06);
    gl_PointSize = clamp((.22 + .07 * k) * uPx * SCL / -mv.z, 1.5, 40.);
    gl_Position = p.w > .5 ? projectionMatrix * mv : vec4(2., 2., 2., 1.);
  }`;

// ---------------------------------------------------------------------------------------------- floating ash + sparks
const ASH_V = /* glsl */`${COMMON}
  attribute vec4 aA2;                         // random, speed, size, -
  varying float vI, vK;
  void main() {
    vec3 p = position;
    p.z = mod(p.z + uT * (.25 + .6 * aA2.y) * (1. + uEnergy + 2. * uBuild), 20.) + groundH(length(p.xy)) * .5;
    p.xy += 1.2 * sin(uT * .2 * (1. + aA2.x) + vec2(aA2.x * 30., aA2.y * 40.) + p.z * .2);
    float r = length(p.xy); p.xy += p.xy / max(r, .1) * shock(r, 3.5) * 1.5;         // the shockwave blows it out
    vec4 mv = modelViewMatrix * vec4(air(p), 1.);
    float tw = .5 + .5 * sin(uT * (1.5 + 4. * aA2.x) + aA2.x * 70.);
    float sp = uHat * 3. * step(.86, hash(aA2.x * 917. + floor(uT * 14.)));
    vI = (.25 + .7 * tw + sp + shock(r, 3.) * .6) * (1. - .3 * uCool) * smoothstep(1., 4., -mv.z / SCL + 3.) * edge(r);
    vK = .3 + .5 * tw + .4 * sp;
    gl_PointSize = clamp(aA2.z * uPx * SCL / -mv.z, 1.5, 9.);
    gl_Position = projectionMatrix * mv;
  }`;

// ---------------------------------------------------------------------------------------------- lightning (camera-facing ribbons in the plume)
const BOLT_V = /* glsl */`${COMMON}
  attribute vec3 aA, aB; attribute vec4 aI; attribute vec4 aS;  // aI: -, -, width, bolt   aS: side, end
  varying float vSide, vI;
  void main() {
    mat4 mv = viewMatrix * modelMatrix;
    vec4 a = mv * vec4(air(aA), 1.), b = mv * vec4(air(aB), 1.);
    vec4 p = mix(a, b, aS.y);
    vec3 dir = b.xyz - a.xyz; dir = length(dir) > 1e-5 ? normalize(dir) : vec3(1., 0., 0.);
    vec3 n = cross(dir, normalize(p.xyz)); n = length(n) > 1e-5 ? normalize(n) : vec3(0., 1., 0.);
    p.xyz += n * aS.x * max(aI.z * SCL, -p.z * .0025);
    vSide = aS.x; vI = uBolt[int(aI.w + .5)];
    gl_Position = vI > .01 ? projectionMatrix * p : vec4(2., 2., 2., 1.);
  }`;
const BOLT_F = /* glsl */`${COMMON}
  varying float vSide, vI;
  void main() { float s2 = vSide * vSide, core = exp(-s2 * 12.), halo = exp(-s2 * 2.) - exp(-2.);
    vec3 c = vec3(1., .95, 1.) * core * 1.3 + mix(vec3(.55, .5, 1.), uC1, .3) * halo * .5;
    gl_FragColor = vec4(c * vI * uBright * uMaster, 1.); }`;

// ---------------------------------------------------------------------------------------------- glow billboards: crater glow, plume light, drop flash
const GLOW_V = /* glsl */`${COMMON}
  attribute vec3 aQ;                          // corner x, corner y, kind
  varying vec2 vQ; varying float vI, vK;
  void main() {
    float k = aQ.z, rad, I;
    if (k < .5) { rad = 7. * (1. + .4 * uCrater + .35 * uKick + .6 * uFlash); I = (.03 + .05 * uCrater + .15 * uKick + .25 * uFlash) * (1. - .5 * uCool); vK = .5; }
    else if (k < 1.5) { rad = 13. + 5. * uBuild; I = .02 + .03 * uCrater + .03 * uKick + .08 * uFlash + .05 * uLit; vK = .35; }
    else { rad = 34.; I = uFlash * .12 + .01 * uShockA; vK = .7; }
    vec4 c = modelViewMatrix * vec4(position, 1.);
    c.xy += aQ.xy * rad * SCL;
    vQ = aQ.xy; vI = I * NEARC;
    gl_Position = projectionMatrix * c;
  }`;
const GLOW_F = /* glsl */`${COMMON}
  varying vec2 vQ; varying float vI, vK;
  void main() { float r2 = dot(vQ, vQ); if (r2 > 1.) discard;
    gl_FragColor = vec4(lava(vK) * vI * (exp(-r2 * 4.) - exp(-4.)) * uBright * uMaster, 1.); }`;
// horizon haze lit by the eruption (a big dome; hidden in the satellite view)
const SKY_V = /* glsl */`${COMMON}
  varying vec3 vD;
  void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const SKY_F = /* glsl */`${COMMON}
  varying vec3 vD;
  void main() {
    vec3 d = normalize(vD); float el = d.z;
    float hz = exp(-max(el, 0.) * 9.) * smoothstep(-.1, .0, el);
    float n = nz(vec2(atan(d.y, d.x) / 6.2831853 * 6., el * 3.)).r;
    vec3 c = lava(.3) * hz * (.035 + .04 * uCrater + .15 * uFlash + .02 * uSurge) * (.7 + .6 * n) * (1. - .4 * uCool)
           + mix(vec3(.4, .4, .8), uC1, .5) * hz * uLit * .06;
    gl_FragColor = vec4(c * uBright * uMaster, 1.);
  }`;

const blend = { side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, transparent: true, toneMapped: false };
const premul = { side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, depthWrite: false, depthTest: true, transparent: true, toneMapped: false };
const rnd = (a, b) => a + Math.random() * (b - a);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function hgt(x, y) {
  const r = Math.hypot(x, y), th = Math.atan2(y, x);
  const n = .35 * Math.sin(x * .31 + 1.3) * Math.sin(y * .27 + .7) + .2 * Math.sin(x * .73 - y * .51 + 2.1) + .1 * Math.sin(x * 1.7 + y * 1.3);
  if (r < RIM) return FLOOR + (H + .35 - FLOOR) * sstep(RIM * .45, RIM, r) ** 1.5 + .12 * Math.sin(th * 9 + 1) * sstep(RIM * .6, RIM, r);
  const k = clamp((r - RIM) / (RC - RIM)), lip = .35 * Math.exp(-(((r - RIM) / .9) ** 2));
  const gully = -.9 * k * (1 - k) * 4 * Math.abs(Math.sin(th * 6 + r * .09)) ** 3;
  const rough = (.12 * Math.sin(th * 23 + r * .7) * Math.sin(r * 1.9 + th * 5) + .07 * Math.sin(x * 2.3 - y * 1.7)) * (1 - k) * k * 4;
  let z = H * (1 - k) ** 1.8 + lip + gully + rough + n * (.25 + .5 * k);
  if (r > 52) {                                // the distant mountains
    const m = sstep(55, 115, r) * (1 - .35 * sstep(140, RFAR, r));
    const ridge = (.5 + .5 * Math.sin(th * 3 + 1)) * (.6 + .4 * Math.sin(th * 7.3 + 2)) + .35 * Math.abs(Math.sin(th * 17 + r * .05)) + .15 * Math.abs(Math.sin(th * 41 + r * .2));
    z += m * (4 + 20 * ridge) + sstep(52, 70, r) * 1.2 * Math.sin(th * 29 + r * .3);
  }
  return z;
}

// a tileable 256^2 noise texture: r, g = fbm (two seeds), b = Voronoi edge distance, a = Voronoi cell id
function noiseTex(N = 256) {
  const d = new Uint8Array(N * N * 4);
  const lat = (P) => { const a = new Float32Array(P * P); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return a; };
  const vn = (L, P, x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const g = (i, j) => L[(((j % P) + P) % P) * P + (((i % P) + P) % P)];
    const a = g(xi, yi) + (g(xi + 1, yi) - g(xi, yi)) * sx, b = g(xi, yi + 1) + (g(xi + 1, yi + 1) - g(xi, yi + 1)) * sx;
    return a + (b - a) * sy;
  };
  const oct = [4, 8, 16, 32, 64], LA = oct.map(lat), LB = oct.map(lat);
  const C = 9, seeds = []; for (let i = 0; i < C * C; i++) seeds.push([Math.random() * .8 + .1, Math.random() * .8 + .1, Math.random()]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N; let fa = 0, fb = 0, am = .5, tot = 0;
    for (let o = 0; o < oct.length; o++) { fa += am * vn(LA[o], oct[o], u * oct[o], v * oct[o]); fb += am * vn(LB[o], oct[o], u * oct[o], v * oct[o]); tot += am; am *= .5; }
    const cx = u * C, cy = v * C, ix = Math.floor(cx), iy = Math.floor(cy); let f1 = 9, f2 = 9, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const gx = ix + i, gy = iy + j, s = seeds[(((gy % C) + C) % C) * C + (((gx % C) + C) % C)];
      const dx = gx + s[0] - cx, dy = gy + s[1] - cy, q = Math.hypot(dx, dy);
      if (q < f1) { f2 = f1; f1 = q; id = s[2]; } else if (q < f2) f2 = q;
    }
    const k = (y * N + x) * 4;
    d[k] = clamp((fa / tot - .5) * 1.8 + .5) * 255; d[k + 1] = clamp((fb / tot - .5) * 1.8 + .5) * 255;
    d[k + 2] = clamp((f2 - f1) / .8) * 255; d[k + 3] = id * 255;
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
  return t;
}

export class Volcano extends World {
  static ownDrop = true;   // stages its own drop flash: the director's global drop flash is kept light
  static title = 'VOLCANO'; static flavors = { psy: 1, techno: 1.3, peak: 1.5 }; static calm = 0.3;
  constructor(s) {
    super(s);
    this.build();
    const U = this.U = {
      uT: { value: 0 }, uMaster: { value: 1 }, uBright: { value: 1 }, uFlow: { value: 0 }, uBass: { value: 0 }, uKick: { value: 0 },
      uSnare: { value: 0 }, uSnN: { value: 0 }, uHat: { value: 0 }, uBuild: { value: 0 }, uCool: { value: 0 }, uCrater: { value: .3 },
      uTrem: { value: 0 }, uEnergy: { value: 0 }, uShockR: { value: 0 }, uShockA: { value: 0 }, uDropE: { value: 99 }, uSurge: { value: 0 },
      uFlash: { value: 0 }, uTint: { value: .2 }, uPx: { value: 700 }, uSuck: { value: 0 }, uBreath: { value: 0 }, uTwist: { value: 0 },
      uSmokeT: { value: 0 }, uFire: { value: .5 }, uLakeT: { value: 0 }, uLit: { value: 0 },
      uC0: { value: new THREE.Color(1, .4, .1) }, uC1: { value: new THREE.Color(.5, .2, .4) },
      uSpec: { value: new Float32Array(16) }, uBolt: { value: new Float32Array(NBOLT) },
      uBurst: { value: Array.from({ length: NS }, () => new THREE.Vector4(-1e4, 0, 0, 0)) }, uNoise: { value: noiseTex() },
    };
    const mk = (v, f, opts, defines) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: v, fragmentShader: f, defines: defines || {}, ...opts });
    const solid = { side: THREE.DoubleSide, toneMapped: false };
    const add = (o, order) => { o.frustumCulled = false; o.renderOrder = order; this.group.add(o); return o; };
    // opaque, depth-writing solids (hidden when faded out: no black occluders)
    this.solids = [
      add(new THREE.Mesh(this.gTer, mk(TER_V, TER_F, solid)), 0),
      add(new THREE.Mesh(this.gLake, mk(LAKE_V, LAKE_F, { side: THREE.DoubleSide, toneMapped: false })), 1),
      add(new THREE.Mesh(this.gRiver, mk(RIVER_V, RIVER_F, { ...solid, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })), 1),
      add(new THREE.Mesh(this.gBomb, mk(BOMB_V, BOMB_F, solid)), 2),
    ];
    this.farM = add(new THREE.Mesh(this.gFar, mk(TER_V, TER_F, solid)), 0); this.solids.push(this.farM);
    this.skyM = add(new THREE.Mesh(this.gSky, mk(SKY_V, SKY_F, { ...blend, side: THREE.BackSide })), 3);
    add(new THREE.Mesh(this.gGlow, mk(GLOW_V, GLOW_F, blend)), 4);
    add(new THREE.Points(this.gSmoke, mk(SMOKE_V, PUFF_F, premul)), 5);
    add(new THREE.Points(this.gVent, mk(VENT_V, PUFF_F, premul)), 5);
    add(new THREE.Points(this.gTrail, mk(TRAIL_V, PUFF_F, premul)), 6);
    add(new THREE.Points(this.gSpat, mk(SPAT_V, SOFT_F, blend)), 7);
    add(new THREE.LineSegments(this.gEmber, mk(EMBER_V, LINE_F, blend, { STREAK: '0.05', HV: '1.', BOMBS: '0.' })), 7);
    add(new THREE.LineSegments(this.gBombT, mk(EMBER_V, LINE_F, blend, { STREAK: '0.12', HV: '1.25', BOMBS: '1.' })), 8);
    add(new THREE.Points(this.gAsh, mk(ASH_V, SOFT_F, blend)), 9);
    add(new THREE.Mesh(this.gBolt, mk(BOLT_V, BOLT_F, blend)), 10);
    this.slot = 0; this.kk = 0; this.sn = 0; this.kickE = 0; this.bass = 0; this.e = 0; this.hatS = 0; this.cool = 0; this.crater = .3;
    this.flow = 0; this.smokeT = 0; this.lakeT = 0; this.dropSeen = -999; this.dropT = -1e9; this.fountainEnd = -1; this.nextF = 0;
    this.shockT = -1e9; this.shockV = 14; this.shockA0 = 0; this.br = 1; this.boltEnd = -1; this.bolt = new Float32Array(NBOLT); this.boltRe = new Float32Array(NBOLT);
  }

  // ---------------------------------------------------------------------------------------------- geometry
  build() {
    // rivers: leave the rim, meander down the flanks, fork over the plain
    const rivers = [], NR = 7;
    const walk = (r, th, s, rEnd, bias, id, lift) => {
      const pts = []; let ph = Math.random() * TAU;
      while (r < rEnd) {
        const x = r * Math.cos(th), y = r * Math.sin(th); pts.push([x, y, hgt(x, y), s]);
        const lat = (.12 * Math.sin(r * .35 + ph) + gauss() * .03 + bias * (1 + 3.5 * Math.exp(-pts.length / 6))) * .35;   // a fork veers off fast
        th += lat / Math.max(r, 1); r += .35; s += .35 * Math.hypot(1, lat / .35);
        if (r > RC * .95) ph += .02;
      }
      for (let pass = 0; pass < 4; pass++) for (let k = 1; k < pts.length - 1; k++) for (const c of [0, 1]) pts[k][c] = (pts[k - 1][c] + 2 * pts[k][c] + pts[k + 1][c]) / 4;
      for (const p of pts) p[2] = hgt(p[0], p[1]);     // (smoothed: the strip's cross-sections never fold over)
      rivers.push({ pts, id, lift });
      return pts;
    };
    for (let i = 0; i < NR; i++) {
      const th0 = i / NR * TAU + rnd(-.25, .25), rEnd = rnd(28, 38), id = Math.random();
      const main = walk(RIM + .15, th0, 0, rEnd, 0, id, 0);
      if (Math.random() < .8) {
        const k = Math.floor(main.length * rnd(.35, .6)), p = main[k];
        walk(Math.hypot(p[0], p[1]), Math.atan2(p[1], p[0]), p[3], rEnd * rnd(.75, 1), (Math.random() < .5 ? -1 : 1) * .18, id + .37, .012);
      }
    }
    this.rivers = rivers;
    const halfW = (s) => (.3 + .42 * sstep(0, 9, s)) * (1 - .35 * clamp(s / 40));   // narrow lava falls off the summit
    // spatial hash of the river samples -> distance to the nearest river edge
    const CELL = 2, grid = new Map(), key = (i, j) => i * 10007 + j;
    for (const rv of rivers) for (const p of rv.pts) {
      const k = key(Math.floor(p[0] / CELL), Math.floor(p[1] / CELL));
      if (!grid.has(k)) grid.set(k, []); grid.get(k).push([p[0], p[1], halfW(p[3])]);
    }
    const riverD = (x, y) => {           // -> [distance to the centre line, half width there]
      const ci = Math.floor(x / CELL), cj = Math.floor(y / CELL); let best = 1e9, w = .6;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const L = grid.get(key(ci + i, cj + j)); if (!L) continue;
        for (const p of L) { const q = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (q < best) { best = q; w = p[2]; } } }
      return [Math.sqrt(best), w];
    };
    // river surfaces: domed strips across the channel
    {
      const NX = 9, P = [], A = [], A2 = [], ix = []; let base = 0;
      for (const rv of rivers) {
        const pts = rv.pts, n = pts.length; if (n < 3) continue;
        for (let k = 0; k < n; k++) {
          const a = pts[Math.max(k - 3, 0)], b = pts[Math.min(k + 3, n - 1)], tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty) || 1;
          const lx = -ty / tl, ly = tx / tl, p = pts[k], w = halfW(p[3]);
          const slope = clamp((a[2] - b[2]) / Math.max(Math.hypot(tx, ty), .01) * .9), rr = Math.hypot(p[0], p[1]);
          for (let i = 0; i < NX; i++) {
            const xs = -1.12 + 2.24 * i / (NX - 1), x = p[0] + lx * xs * w, y = p[1] + ly * xs * w;
            P.push(x, y, hgt(x, y) + .17 + .07 * (1 - Math.min(xs * xs, 1)) + rv.lift); A.push(p[3], xs, w, rv.id); A2.push(slope, rr, 0, 0);
          }
        }
        for (let k = 0; k < n - 1; k++) for (let i = 0; i < NX - 1; i++) { const o = base + k * NX + i; ix.push(o, o + 1, o + NX, o + 1, o + NX + 1, o + NX); }
        base += n * NX;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(A, 4));
      g.setAttribute('aR2', new THREE.Float32BufferAttribute(A2, 4)); g.setIndex(new THREE.Uint32BufferAttribute(ix, 1));
      this.gRiver = g;
    }
    // terrain: polar grid, rings finer near the summit; channels + levees carved along the rivers
    const tz = (x, y, r) => {
      let z = hgt(x, y), dE = 6;
      if (r > RIM + .1 && r < RF + 3) {
        const [d, w] = riverD(x, y); dE = Math.min(d - w, 6);
        if (d < 4) z += -.1 * Math.exp(-((d / w) ** 2) * 1.5) + .16 * Math.exp(-(((d - w - .35) / .4) ** 2));
      }
      return [z, dE];
    };
    const polar = (rings, NSP, zOff) => {
      const P = [], Nn = [], T = [], ix = [], nr = rings.length;
      for (let j = 0; j < nr; j++) for (let i = 0; i < NSP; i++) {
        const r = rings[j], th = (i + (j % 2) * .5) / NSP * TAU, x = r * Math.cos(th), y = r * Math.sin(th), [z, dE] = tz(x, y, r);
        P.push(x, y, z + zOff); T.push(r, dE, clamp(z / H), Math.random());
      }
      const at = (i, j) => { const o = (j * NSP + ((i % NSP) + NSP) % NSP) * 3; return [P[o], P[o + 1], P[o + 2]]; };
      for (let j = 0; j < nr; j++) for (let i = 0; i < NSP; i++) {
        const a = at(i - 1, j), b = at(i + 1, j), c = at(i, Math.max(j - 1, 0)), d = at(i, Math.min(j + 1, nr - 1));
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
        let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        if (n[2] < 0) n = n.map((q) => -q); const l = Math.hypot(...n) || 1; Nn.push(n[0] / l, n[1] / l, n[2] / l);
      }
      for (let j = 0; j < nr - 1; j++) for (let i = 0; i < NSP; i++) {
        const a = j * NSP + i, b = j * NSP + (i + 1) % NSP, c = (j + 1) * NSP + i, d = (j + 1) * NSP + (i + 1) % NSP;
        if (j % 2) ix.push(a, b, d, a, d, c); else ix.push(a, b, c, b, d, c);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
      g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 4)); g.setIndex(new THREE.Uint32BufferAttribute(ix, 1));
      return g;
    };
    const rings = [];
    for (let k = 0; k <= 12; k++) rings.push(.4 + k / 12 * (RIM - .4));
    for (let k = 1; k <= 86; k++) rings.push(RIM + (RC + 2 - RIM) * (k / 86) ** 1.25);
    for (let k = 1; k <= 50; k++) rings.push(RC + 2 + (RF + 3 - RC - 2) * k / 50);
    this.gTer = polar(rings, 384, 0);
    const far = []; for (let k = 0; k <= 34; k++) far.push(RF + 1 + (RFAR - RF - 1) * (k / 34) ** 1.35);
    this.gFar = polar(far, 220, -.05);
    // the lava lake: a polar disc (displaced on the GPU)
    {
      const P = [], ix = [], NR2 = 26, NA = 120;
      P.push(0, 0, 0);
      for (let j = 1; j <= NR2; j++) for (let i = 0; i < NA; i++) { const r = RIM * 1.02 * j / NR2, a = i / NA * TAU; P.push(r * Math.cos(a), r * Math.sin(a), 0); }
      for (let i = 0; i < NA; i++) ix.push(0, 1 + i, 1 + (i + 1) % NA);
      for (let j = 1; j < NR2; j++) for (let i = 0; i < NA; i++) {
        const a = 1 + (j - 1) * NA + i, b = 1 + (j - 1) * NA + (i + 1) % NA, c = a + NA, d = b + NA; ix.push(a, c, b, b, c, d);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix);
      this.gLake = g;
    }
    const sp4 = []; for (let i = 0; i < NSPAT; i++) sp4.push(Math.floor(Math.random() * NBUB), Math.random(), Math.random(), Math.random());
    this.gSpat = pointsGeo(new Array(NSPAT * 3).fill(0), 'aS4', sp4);
    // embers (position = launch direction, upward cone)
    const dir = (spread) => { const a = Math.random() * TAU, s = Math.sqrt(Math.random()) * spread; return [Math.cos(a) * s, Math.sin(a) * s, 1]; };
    const ep = [], ea = [];
    for (let sl = -1; sl < NS; sl++) {
      const n = sl < 0 ? NSPRAY : PER;
      for (let i = 0; i < n; i++) { const d = dir(sl < 0 ? .45 : .8), r1 = Math.random(), r2 = Math.random(); for (const e of [0, 1]) { ep.push(...d); ea.push(sl, r1, r2, e); } }
    }
    this.gEmber = pointsGeo(ep, 'aE', ea);
    // bombs: an instanced lumpy rock; + glowing streaks + smoke trails (same launch data)
    const rock = new THREE.SphereGeometry(1, 12, 8); rock.deleteAttribute('uv');
    { const p = rock.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + .22 * Math.sin(x * 3.1 + 1.2) * Math.sin(y * 2.7 + .4) + .14 * Math.sin(z * 4.3 + x * 2.1) + .08 * Math.sin(y * 7 + z * 5);
      p.setXYZ(i, x * k, y * k, z * k); } rock.computeVertexNormals(); }
    const ib = new THREE.InstancedBufferGeometry();
    ib.setAttribute('position', rock.attributes.position); ib.setAttribute('normal', rock.attributes.normal); ib.setIndex(rock.index);
    const bE = [], bD = [], tp2 = [], tb = [], trP = [], trE = [];
    for (let sl = 0; sl < NS; sl++) for (let i = 0; i < NB; i++) {
      const d = dir(.7), r1 = Math.random(), r2 = Math.random();
      bE.push(sl, r1, r2, 0); bD.push(...d);
      for (const e of [0, 1]) { tp2.push(...d); tb.push(sl, r1, r2, e); }
      for (let k = 0; k < NTR; k++) { trP.push(...d); trE.push(sl, r1, r2, k); }
    }
    ib.setAttribute('aE', new THREE.InstancedBufferAttribute(new Float32Array(bE), 4));
    ib.setAttribute('aD', new THREE.InstancedBufferAttribute(new Float32Array(bD), 3));
    ib.instanceCount = NS * NB; this.gBomb = ib;
    this.gBombT = pointsGeo(tp2, 'aE', tb);
    this.gTrail = pointsGeo(trP, 'aE', trE);
    // plume + steam vents + ash
    const sp = [], sa = [];
    for (let i = 0; i < NSMOKE; i++) { sp.push(0, 0, 0); sa.push(Math.random(), Math.sqrt(Math.random()), Math.random(), Math.random()); }
    this.gSmoke = pointsGeo(sp, 'aP', sa);
    const vp = [], va = [];
    for (let v = 0; v < 9; v++) {
      const r = v < 4 ? rnd(RIM + 1.5, RC * .7) : rnd(RC, RF - 8), th = Math.random() * TAU, x = r * Math.cos(th), y = r * Math.sin(th), z = hgt(x, y), sz = rnd(.6, 1.3);
      for (let i = 0; i < 60; i++) { vp.push(x, y, z); va.push(Math.random(), Math.random(), Math.random(), Math.random() * sz); }
    }
    this.gVent = pointsGeo(vp, 'aP', va);
    const ap = [], aa = [];
    for (let i = 0; i < NASH; i++) { const r = Math.sqrt(Math.random()) * (RF - 4), th = Math.random() * TAU; ap.push(r * Math.cos(th), r * Math.sin(th), Math.random() * 20); aa.push(Math.random(), Math.random(), rnd(.04, .1), 0); }
    this.gAsh = pointsGeo(ap, 'aA2', aa);
    // lightning bolts inside the plume (forked zig-zags, following the plume's drift)
    {
      const T = { a: [], b: [], i: [], s: [] };
      const seg = (a, b, w, k) => { for (const [sd, en] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { T.a.push(...a); T.b.push(...b); T.i.push(0, 0, w, k); T.s.push(sd, en, 0, 0); } };
      const drift = (p) => { const a = clamp((p[2] - H) / 26); return [p[0] + a * a * 14, p[1] + a * a * 3, p[2]]; };
      const zig = (p, d, n, step, w, k, branch) => {
        for (let s = 0; s < n; s++) {
          const q = [p[0] + d[0] * step + gauss() * step * .45, p[1] + d[1] * step + gauss() * step * .45, p[2] + d[2] * step + gauss() * step * .2];
          seg(drift(p), drift(q), w, k);
          if (branch && Math.random() < .22) zig(q, [d[0] + gauss() * .8, d[1] + gauss() * .8, -.5], 4 + Math.floor(Math.random() * 4), step * .7, w * .6, k, false);
          p = q;
        }
      };
      for (let k = 0; k < NBOLT; k++) {
        const a = Math.random() * TAU, r = rnd(1, 5), z0 = H + rnd(10, 22);
        zig([r * Math.cos(a), r * Math.sin(a), z0], [gauss() * .3, gauss() * .3, -1], 10 + Math.floor(Math.random() * 6), rnd(.8, 1.2), .11, k, true);
      }
      this.gBolt = ribbonGeo(T);
    }
    // glow billboards + the horizon dome
    const gq = [], gp = [], gi = [];
    [[0, 0, FLOOR + 1.2, 0], [0, 0, H + 6, 1], [0, 0, H, 2]].forEach(([x, y, z, k], q) => {
      for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { gp.push(x, y, z); gq.push(cx, cy, k); }
      gi.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
    });
    this.gGlow = pointsGeo(gp, 'aQ', gq, 3); this.gGlow.setIndex(gi);
    this.gSky = new THREE.SphereGeometry(RFAR + 10, 48, 16); this.gSky.rotateX(Math.PI / 2);
    // immersed camera: a point on the plain beside a river
    const rv = rivers[0].pts, p = rv[Math.min(rv.length - 1, Math.floor(rv.length * .62))];
    this.fieldPt = [p[0] * .96 + 1.5 * Math.sin(Math.atan2(p[1], p[0])), p[1] * .96 - 1.5 * Math.cos(Math.atan2(p[1], p[0])), p[2] + .9];
    this.stats = { ter: this.gTer.attributes.position.count, far: this.gFar.attributes.position.count, river: this.gRiver.attributes.position.count,
      bombs: ib.instanceCount * rock.attributes.position.count, ember: ep.length / 3 };
  }

  setMaster(m) { super.setMaster(m); this.U.uMaster.value = m; }
  burst(now, str, bombs, gain = 1) {
    const b = this.U.uBurst.value[this.slot]; b.set(now, str, bombs ? 1 : 0, gain); this.slot = (this.slot + 1) % NS;
  }
  strike() { const i = Math.floor(Math.random() * NBOLT); this.bolt[i] = rnd(.7, 1); this.boltRe[i] = Math.random() < .6 ? .09 + Math.random() * .1 : 0; }
  update(F, D, now) {
    const U = this.U, B = D.B, dt = clamp(D.dt || 1 / 60, 0, .1), L = D.pal.list(now), mode = NV !== null ? +NV % 4 : this.variant % 4;
    const g = (tau) => 1 - Math.exp(-dt / tau), bd = F.state === 'breakdown', build = F.state === 'build' ? F.build : .25 * F.build;
    this.e += (F.energy - this.e) * g(.4); this.bass += ((F.bass || 0) - this.bass) * g(.05); this.hatS += (F.hat_env - this.hatS) * g(.04);
    this.cool += ((bd ? 1 : 0) - this.cool) * g(bd ? 2 : .6);
    // the drop: ERUPTION
    const lastDrop = D.CH ? D.CH.lastDropB : -999, ed = B - lastDrop, hype = ed >= 0 && ed < 32 ? Math.exp(-ed / 10) : 0;
    if (lastDrop > this.dropSeen && ed >= 0 && ed < 1) {
      this.dropSeen = lastDrop; this.dropT = now; this.fountainEnd = now + 6; this.nextF = now + .25; this.boltEnd = now + 5;
      this.burst(now, 2.3, true, .5); this.burst(now + .06, 1.9, true, .35); this.burst(now + .12, 1.6, false, .3);
      this.shockT = now; this.shockV = 15; this.shockA0 = 1.6;
      this.strike(); this.strike();
    }
    if (now < this.fountainEnd && now >= this.nextF) { this.burst(now, rnd(1.4, 1.9) * (.7 + .3 * clamp((this.fountainEnd - now) / 6)), Math.random() < .5, .22); this.nextF = now + .3; }
    // kick: an ember burst (the bar's "1": bigger, with lava bombs, and a small ring over the ground)
    if (F.kick_env > .55 && this.kk <= .55) {
      const one = F.bar_beat === 0, str = (.55 + .3 * clamp(F.kick_env)) * (bd ? .6 : 1) * (one ? 1.3 : 1) * (1 + .3 * build);
      this.burst(now, str, one && !bd); this.kickE = 1;
      if (one && !bd && now - this.shockT > 2.5) { this.shockT = now; this.shockV = 20; this.shockA0 = .55; }
    }
    this.kk = F.kick_env; this.kickE *= Math.exp(-dt * 7);
    // snare: a random set of crust plates flashes (+ lightning while the eruption is hot)
    if (F.snare_env > .5 && this.sn <= .5) { U.uSnN.value = Math.random() * 100; if (hype > .3 && !bd) this.strike(); }
    this.sn = F.snare_env;
    // lightning: strikes + restrikes, fast decay
    if (now < this.boltEnd && Math.random() < dt * 5) this.strike();
    let lit = 0;
    for (let i = 0; i < NBOLT; i++) {
      this.bolt[i] *= Math.exp(-dt * 16);
      if (this.boltRe[i] > 0) { this.boltRe[i] -= dt; if (this.boltRe[i] <= 0) { this.bolt[i] = Math.max(this.bolt[i], .8); this.boltRe[i] = 0; } }
      U.uBolt.value[i] = this.bolt[i] > .02 ? this.bolt[i] * (.75 + .25 * Math.random()) : 0; lit = Math.max(lit, this.bolt[i]);
    }
    U.uLit.value = lit;
    // spectrum -> 16 height bands
    const sp = U.uSpec.value, k3 = SPEC_N / 16;
    for (let b = 0; b < 16; b++) { let m = 0; for (let j = 0; j < k3; j++) m = Math.max(m, F.spectrum[b * k3 + j] || 0); m = clamp(m * (1 + b / 10)); sp[b] += (m - sp[b]) * (m > sp[b] ? .6 : g(.12)); }
    // flows + uniforms
    const de = now - this.dropT, surge = de < 12 ? Math.exp(-de / 5) : 0;
    this.flow += dt * (.35 + 1.5 * this.bass + 2.5 * surge + .8 * build) * (bd ? .45 : 1);
    this.smokeT += dt * (1 + 1.6 * build + 3 * surge + .5 * this.e) * (bd ? .5 : 1);
    this.lakeT += dt * (.6 + 1.2 * this.bass + 1.2 * this.kickE + 1.6 * build + 2 * surge) * (bd ? .5 : 1);
    const craterT = (bd ? .1 : .3 + .35 * this.e) + .8 * build * build + .5 * hype;
    this.crater += (craterT - this.crater) * g(.25);
    const brT = (bd ? .7 : 1) * (.85 + .25 * this.e) + .12 * hype;
    this.br += (brT - this.br) * g(.3);
    const se = now - this.shockT, flash = de >= 0 && de < 2 ? .7 * Math.exp(-de * 6) : 0;
    U.uT.value = now; U.uFlow.value = this.flow; U.uSmokeT.value = this.smokeT; U.uLakeT.value = this.lakeT; U.uBright.value = this.br;
    U.uBass.value = clamp(this.bass * 1.2) * (bd ? .5 : 1); U.uKick.value = this.kickE; U.uSnare.value = clamp(F.snare_env) * (bd ? .4 : 1);
    U.uHat.value = clamp(this.hatS * 1.4); U.uBuild.value = build; U.uCool.value = this.cool; U.uCrater.value = this.crater; U.uEnergy.value = this.e;
    U.uTrem.value = 1.1 * build * build + 2 * Math.exp(-Math.max(de, 0) * 1.2) + .25 * this.kickE;
    U.uShockR.value = RIM + 1 + se * this.shockV; U.uShockA.value = se < 6 ? this.shockA0 * Math.exp(-se / 2.2) : 0;
    U.uDropE.value = Math.max(0, de); U.uSurge.value = surge; U.uFlash.value = flash;
    U.uFire.value = ((.35 + .5 * this.crater + .6 * this.kickE) * (bd ? .6 : 1) + 1.2 * flash + .4 * surge) * (1 + .5 * lit);
    U.uC0.value.setRGB(...D.pal.at(.1 + now * .008, now, L)); U.uC1.value.setRGB(...D.pal.at(.6 + now * .008, now, L));
    U.uTint.value = .2;
    const z = this.pz;
    if (z && z.on) { U.uSuck.value = z.suck; U.uTwist.value = z.twist; U.uBreath.value = z.hist ? clamp(z.hist[z.idx] * z.gain * 4, -1, 1.5) : 0; }
    else { U.uSuck.value = 0; U.uTwist.value = 0; U.uBreath.value = 0; }
    // visibility: solids vanish when faded out; the far mountains + horizon dome only at full size (not as a satellite)
    const sat = this.group.scale.x < .95, mOn = U.uMaster.value > .02;
    for (const o of this.solids) o.visible = mOn;
    this.farM.visible = mOn && !sat; this.skyM.visible = !sat;
    // camera
    if (mode === 0) this.stage = { kind: 'orbit', target: [0, 0, 4.5], dist: 36, el: [.3, .2], lens: 19, roll: .35, R: 18 };
    else if (mode === 1) this.stage = { kind: 'orbit', target: this.fieldPt, dist: 6, el: [.08, .14], lens: 13, roll: .45, R: 8 };
    else if (mode === 2) this.stage = { kind: 'orbit', target: [0, 0, H - 1], dist: 10, el: [.8, .25], lens: 15, roll: .5, R: 6 };
    else this.stage = { kind: 'orbit', target: [0, 0, 8], dist: 62, el: [.1, .1], lens: 22, roll: .3, R: 22 };
  }
}
function ribbonGeo(T) {
  const g = new THREE.BufferGeometry(), nq = T.a.length / 12, idx = new Uint32Array(nq * 6);
  for (let q = 0; q < nq; q++) { const o = q * 4; idx.set([o, o + 1, o + 2, o + 1, o + 3, o + 2], q * 6); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(T.a, 3));
  g.setAttribute('aA', new THREE.Float32BufferAttribute(T.a, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(T.b, 3));
  g.setAttribute('aI', new THREE.Float32BufferAttribute(T.i, 4)); g.setAttribute('aS', new THREE.Float32BufferAttribute(T.s, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
function pointsGeo(p, name, a, n = 4) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
  return g;
}

export const WORLDS_VOLCANO = [Volcano];
