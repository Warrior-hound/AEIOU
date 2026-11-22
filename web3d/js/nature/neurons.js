// AEIOU 3D - nature worlds: NEURONS (HIGH-DEFINITION). A dense 3D network of living neurons firing with the music, drawn
// like neon confocal microscopy: you float inside the tissue (orbits, FPV drone, dives into the tangle).
//
// Built once (CPU), drawn on the GPU in ~10 draw calls:
//   - FIBERS (one draw call, opaque, alpha-to-coverage): every dendrite / axon / glial process is a smooth TUBE impostor
//     (camera-facing strip, shaded per pixel as a round tube: diffuse + specular + fresnel rim, exact silhouettes, sub-
//     pixel fibres fade to anti-aliased hairlines). Dendrites taper and fork; spiny dendrites carry dendritic SPINES
//     (neck + head, drawn per pixel, glitter with the hats); interneurons are aspiny. Axons leave the soma by a bare
//     initial segment, then run MYELINATED: sausage-shaped sheath segments (milky, lamellae, the glowing axon core inside)
//     separated by NODES OF RANVIER; the spike jumps node to node (saltatory conduction). Each axon ends in a terminal
//     arbor of fine branches with SYNAPTIC BOUTONS that flash when the spike arrives.
//   - SOMAS (instanced smooth meshes, a hi-res one for the giant hub): pyramidal teardrops / round interneurons / small
//     astrocyte bodies, shaded with rim light, and a real 3D NUCLEUS + nucleolus glowing inside (ray-traced per pixel).
//   - ASTROCYTES (glia, amber) between the neurons: bushy beaded processes, endfeet on the capillaries, calcium waves.
//   - CAPILLARIES (translucent crimson tubes with endothelial nuclei) with RED BLOOD CELLS flowing single file (GPU).
//   - NEUROTRANSMITTER particles released from the boutons on every spike arrival, extracellular fluid particles around
//     the viewer, out-of-focus bokeh far away, soft soma halos (glow without bloom).
// The firing is a real little spiking simulation (CPU, per frame): a neuron that fires sends an action potential down
// each axon (it arrives after length / conduction speed), the arrival raises the target's membrane potential, and if it
// crosses threshold that neuron fires too (refractory 0.9 s) -> cascades / avalanches. Each neuron's last two spike
// times + amplitude + potential live in a float texture; the GPU draws the spikes per pixel.
// Music: kick = a cluster of neurons fires at the wandering focus of attention + a heartbeat surge in the capillaries /
//        spectrum = one band per height layer (bass at the bottom, highs on top) - each band onset fires a neuron in its
//        layer / snare = scattered spikes / hats = spine-head + fluid glitter, tiny spikes / bass = astrocyte calcium
//        waves + blood flow / energy + build = excitability (bigger cascades), the focus spins faster / drop = a firing
//        WAVE sweeping the whole brain from the focus (+ a shockwave of light through the fluid), then avalanches /
//        breakdown = sparse, dim / vacuum = the network is sucked in and twisted, pressure = it breathes out.
// Variants (camera): 0 NETWORK (orbit inside the edge of the tangle) / 1 DEEP (deep inside) / 2 HUB (close round the
//           giant pyramidal neuron) / 3 BRAIN (wider: the whole network).
import * as THREE from 'three';
import { TAU, clamp, gauss, add, sub, scl, cross, norm } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';

const Q = new URLSearchParams(location.search);
const LO = Q.has('nlo');                               // test hook: ?nlo = small network (software renderers)
const NV = Q.get('nv');                                // test hook: ?nv=2 forces a variant
const NN = LO ? 90 : 210;                              // neurons
const NG = LO ? 10 : 44;                               // astrocytes
const NVES = LO ? 3 : 6;                               // capillaries
const NT = NN + NG;
const TW = 64, TH = Math.ceil(NT / TW);                // spike texture (neurons, then astrocytes: w = calcium)
const PTS = 256;                                       // capillary path samples (RBC texture)
const V = 6.5, REF = .9, TAU_M = .5;                   // conduction speed (units/s), refractory s, membrane s
const LN = .95;                                        // myelin internode length (node of Ranvier spacing)
const RX = 26, RY = 20, RZ = 16;                       // brain ellipsoid
const NEAR = 12;                                      // somas drawn hi-res (nearest the eye)
const NBOKEH = LO ? 300 : 1400, NDUST = LO ? 600 : 2600, NTX = LO ? 4 : 8;
const BOUT = .06, FOOT = .13;                         // bouton / astrocyte endfoot radius

const COMMON = /* glsl */`
  uniform float uT, uV, uPW, uMaster, uBright, uLit, uHat, uSuck, uTwist, uBreath, uTint, uVH, uBass, uFlow, uKick, uDropT;
  uniform vec3 uPc, uC0, uC1, uC2, uDc;
  uniform sampler2D uFire;
  #define LN ${LN.toFixed(3)}
  float hsh(float n) { return fract(sin(n) * 43758.5453); }
  vec4 fireOf(float id) { int i = int(id + .5); return texelFetch(uFire, ivec2(i % ${TW}, i / ${TW}), 0); }
  vec3 warp(vec3 p) {                         // slow organic sway + the air pressure (breathe out / sucked in + twisted)
    p += .14 * sin(uT * vec3(.31, .27, .23) + p.yzx * .21);
    vec3 q = p - uPc; float r = length(q), f = exp(-r / 20.);
    float a = uTwist * .3 * f, c = cos(a), s = sin(a);
    q.xy = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    return uPc + q * (1. + .07 * uBreath * f - .3 * uSuck * f);
  }
  float pulseAt(vec4 F, float d) {            // spikes racing outward from the soma (x = spike time, y = previous one)
    float p = 0., e = uT - F.x;
    if (e >= 0. && e < 9.) {
      float x = d - e * uV;
      p += F.z * exp(-x * x * uPW) * exp(-e * .3);
      p += F.z * .2 * step(x, 0.) * exp(x * 1.1) * exp(-e * 1.2);      // glowing wake behind the spike
      p += F.z * .8 * exp(-d * 1.3) * exp(-e * 4.);                    // the soma's own burst
    }
    e = uT - F.y;
    if (e >= 0. && e < 9.) { float x = d - e * uV; p += .8 * F.z * exp(-x * x * uPW) * exp(-e * .3); }
    return p;
  }
  float dropW(vec3 p) {                       // the drop: one shell of light sweeping out from the focus
    float e = uT - uDropT; if (e < 0. || e > 5.) return 0.;
    float x = length(p - uDc) - e * 11.;
    return (exp(-x * x * .35) * 1.6 + step(x, 0.) * exp(x * .3) * .25) * exp(-e * 1.1);
  }
  vec3 tint(vec3 c, vec3 t) { return mix(c, c * t / max(max(t.r, t.g), max(t.b, .01)), uTint); }   // hue shift, keeps saturation
  vec3 neuCol(float id) { float h = hsh(id * 7.31 + .5); vec3 c = h < .5 ? mix(vec3(.04, .25, 1.), vec3(.05, .62, 1.), h * 2.) : mix(vec3(.05, .62, 1.), vec3(.1, 1., .92), h * 2. - 1.); return tint(c, uC0); }
  vec3 interCol(float id) { float h = hsh(id * 3.17 + .2); return tint(mix(vec3(.55, .1, 1.), vec3(1., .12, .62), h), uC1); }
  vec3 gliaCol() { return tint(vec3(1., .5, .06), uC2); }
  vec3 hotCol(float k) { return mix(vec3(.5, 1., 1.), vec3(1., 1., 1.), k); }
  float distFade(float dist) { return mix(1., .09, smoothstep(4., 30., dist)); }
  const vec3 LV = vec3(-.42, .58, .7);       // key light (view space)
`;
const VCOMMON = /* glsl */`
  float mS() { return length(modelMatrix[0].xyz); }
  float pxPer(float z) { return uVH * .5 * projectionMatrix[1][1] * mS() / max(z, .02); }   // pixels per group unit at depth z
`;

// --------------------------------------------------------------------------- fibers: tube impostors (one draw call)
// aA: neuron id, distance from soma, radius, side    aB: type, class + seed, myelin start, -
// type 0 spiny dendrite / 1 myelinated axon / 2 bare axon (initial segment, terminal arbor) / 3 glial process / 4 smooth
// dendrite / 5 capillary     class 0 excitatory / 1 interneuron / 2 astrocyte / 3 vessel
const FIB_V = /* glsl */`${COMMON}${VCOMMON}
  attribute vec3 aTg; attribute vec4 aA, aB;
  flat varying vec4 vF, vB; flat varying float vId; varying vec4 vA; varying float vLat, vPx, vFade, vSpv, vZ; varying vec3 vSd, vVd, vTv, vP;
  void main() {
    vF = fireOf(aA.x); vA = aA; vB = aB; vId = aA.x;
    vec3 wp = warp(position); vP = wp;
    vec4 pv = modelViewMatrix * vec4(wp, 1.);
    vec3 tv = normalize(mat3(modelViewMatrix) * aTg), vd = normalize(-pv.xyz);
    vec3 sd = cross(tv, vd); float sl = length(sd); sd = sl > 1e-4 ? sd / sl : vec3(1., 0., 0.);
    float z = -pv.z, px = pxPer(z), r = aA.z, typ = aB.x, W = r, spv = 0.;
    if (typ < .5) { spv = smoothstep(1.5, 4., .07 * px); if (spv > 0.) W = r + .19; }
    else if (typ > 2.5 && typ < 3.5) W = r * 1.55;
    W = max(W, 1.1 / px);
    vLat = aA.w * W; vPx = px; vSpv = spv; vSd = sd; vVd = vd; vTv = normalize(tv - vd * dot(tv, vd));
    pv.xyz += sd * aA.w * W * mS();
    vFade = distFade(z); vZ = z;
    gl_Position = projectionMatrix * pv;
  }`;
const FIB_F = /* glsl */`${COMMON}
  flat varying vec4 vF, vB; flat varying float vId; varying vec4 vA; varying float vLat, vPx, vFade, vSpv, vZ; varying vec3 vSd, vVd, vTv, vP;
  float smin(float a, float b, float k) { float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
  float salt(vec4 F, float u, float m0) {     // saltatory conduction: the spike jumps from node of Ranvier to node
    float xn = (u - m0) / LN, kn = floor(xn + .5), dx = (xn - kn) * LN, tk = (m0 + kn * LN) / uV, s = 0.;
    float node = .5 + 2.6 * exp(-dx * dx * 260.);
    float e = uT - F.x - tk; if (e >= 0. && e < 6.) s += F.z * exp(-e * 7.) * node * exp(-(uT - F.x) * .25);
    e = uT - F.y - tk; if (e >= 0. && e < 6.) s += .8 * F.z * exp(-e * 7.) * node * exp(-(uT - F.y) * .25);
    return s;
  }
  void main() {
    float typ = vB.x, cls = floor(vB.y), sd = fract(vB.y), u = vA.y, r = vA.z, y = vLat, px = vPx;
    float rr = r, q = 1.;
    if (typ > .5 && typ < 1.5) {                 // myelin sheath: sausages between the nodes of Ranvier
      float x = mod(u - vB.z, LN), m = min(x, LN - x); q = clamp((m - .028) / .12, 0., 1.);
      rr = r * (.3 + .7 * sqrt(1. - (1. - q) * (1. - q)));
    } else if (typ > 2.5) rr = r * (1. + .5 * pow(.5 + .5 * sin(u * 8. + sd * 40.), 8.));   // glial varicosities
    float sdf = abs(y) - rr; int part = 0; vec2 cc = vec2(0.); float cr = 1., sid = 0.;
    if (typ < .5 && vSpv > .001) {               // dendritic spines: neck + head, one per cell along the dendrite
      float c0 = floor(u / .12), c1 = c0 + (fract(u / .12) < .5 ? -1. : 1.);
      for (int k = 0; k < 2; k++) {
        float cell = k == 0 ? c0 : c1, h1 = hsh(cell * 1.37 + sd * 91.7);
        if (h1 > .8) continue;
        float h2 = hsh(h1 * 13.1 + 1.), h3 = hsh(h1 * 7.7 + 2.), h4 = hsh(h1 * 3.3 + 3.);
        float uc = (cell + .4 + .2 * h2) * .12, sg = h3 < .5 ? -1. : 1., L = .05 + .07 * h4 + rr * .3, hr = .022 + .016 * h2, tl = (h4 - .5) * .05;
        vec2 pq = vec2(u - uc, y * sg - rr * .7), ab = vec2(tl, L);
        float t = clamp(dot(pq, ab) / dot(ab, ab), 0., 1.);
        float dn = length(pq - ab * t) - .0085 * (1.3 - .5 * t), dh = length(pq - ab) - hr;
        float ds = min(dn, dh) + (1. - vSpv) * .1;
        if (dh < sdf && dh < dn) { part = 1; cc = vec2(uc + tl, sg * (rr * .7 + L)); cr = hr; sid = cell + sd * 50.; }
        sdf = smin(sdf, ds, .018);
      }
    }
    float a;
    if (2. * rr * px < 1.3 && part == 0) a = rr * px * 1.5 * clamp(1. - abs(y) * px * .75, 0., 1.);   // sub-pixel: hairline
    else a = clamp(.5 - sdf * px, 0., 1.);
    a *= smoothstep(.12, .55, vZ);
    if (a < .02) discard;
    // round-tube normal (view space)
    vec3 N; float nz;
    if (part == 0) { float s = clamp(y / rr, -1., 1.); nz = sqrt(max(0., 1. - s * s)); N = vSd * s + vVd * nz; }
    else { vec2 d = (vec2(u, y) - cc) / cr; float l2 = min(dot(d, d), 1.); nz = sqrt(1. - l2); N = vTv * d.x + vSd * d.y + vVd * nz; }
    N = normalize(N);
    float dif = max(dot(N, normalize(LV)), 0.) * .8 + .2 * nz, rim = pow(1. - nz, 2.6);
    float spe = pow(max(dot(reflect(-normalize(LV), N), vVd), 0.), 28.);
    vec3 mc = cls < .5 ? neuCol(vId) : cls < 1.5 ? interCol(vId) : gliaCol();
    float lit = uLit;
    vec3 col;
    if (typ > .5 && typ < 1.5) {                 // myelinated axon
      float p = salt(vF, u, vB.z);
      vec3 sh = mix(vec3(.6, .7, 1.), mc, .55);
      float s = clamp(y / rr, -1., 1.), lam = .85 + .15 * sin(asin(s) * 22.) * smoothstep(10., 30., r * px);
      col = sh * (.02 + .13 * dif) * lit * lam + sh * rim * 1.1 * lit + spe * .3 * lit;
      float core = exp(-y * y / (.07 * r * r));
      col += mc * core * .4 * lit + mix(mc, vec3(.85, 1., 1.), .55) * core * p * 1.6 + mc * p * .25;
      vec3 nc = tint(vec3(.25, 1., .7), uC1);
      col += nc * (1. - q) * (.55 * lit + 2.4 * p);
    } else if (cls < 1.5) {                      // dendrites, bare axon parts, spines, boutons
      float p = pulseAt(vF, u);
      col = mc * (.015 + .12 * dif + .1 * pow(nz, .7)) * lit + mix(mc, vec3(1.), .15) * rim * 1.5 * lit + spe * .22 * lit;
      col += mix(mc * 1.3, vec3(.85, 1., 1.), .35 + .3 * clamp(p * .4, 0., 1.)) * p * (.45 + 1.25 * nz) + mc * vF.w * .45 * exp(-u * .4);
      if (part == 1) {
        float tw = .5 + .5 * sin(uT * (1. + 3. * hsh(sid)) + sid), gl = uHat * 2.6 * step(.86, hsh(sid * 3.1 + floor(uT * 16.)));
        col += mix(mc, vec3(.8, 1., 1.), .5) * (.3 * tw * lit + gl + p * 1.1);
      }
    } else {                                     // astrocyte processes + endfeet: calcium waves
      float ca = vF.w * (.5 + .5 * sin(u * 2.2 - uT * 2.6 + sd * 6.));
      col = mc * (.02 + .14 * dif + .18 * pow(nz, .7)) * lit + mc * rim * 1. * lit + spe * .25 * lit + mc * ca * (.5 + .7 * nz);
    }
    col += mix(mc, vec3(.8, 1., 1.), .4) * dropW(vP) * (.3 + .6 * nz);
    gl_FragColor = vec4(col * vFade * uBright * uMaster, a);
  }`;

// capillary walls: translucent crimson tubes (additive, drawn after the red blood cells)
const VES_F = /* glsl */`${COMMON}
  flat varying vec4 vF, vB; flat varying float vId; varying vec4 vA; varying float vLat, vPx, vFade, vSpv, vZ; varying vec3 vSd, vVd, vTv, vP;
  void main() {
    float u = vA.y, r = vA.z, y = vLat, sd = fract(vB.y), s = clamp(y / r, -1., 1.), nz = sqrt(max(0., 1. - s * s));
    float a = clamp(.5 - (abs(y) - r) * vPx, 0., 1.) * min(1., r * vPx * .8) * smoothstep(.2, 1.2, vZ);
    if (a < .01) discard;
    float wall = pow(1. - nz, 1.7);
    vec3 vc = tint(vec3(1., .1, .28), uC2);
    float cell = floor(u / .75), h = hsh(cell + sd * 50.), uc = (cell + .5) * .75, sc = (h - .5) * 1.3;
    float nuc = smoothstep(1., .5, length(vec2((u - uc) / .2, (s - sc) / .2))) * step(.25, h);
    float hb = uKick * (.55 + .45 * sin(u * .8 - uT * 7.));
    vec3 col = vc * (wall * (.45 + 1.1 * hb + .6 * uBass) + .03 + nuc * .2) + vc * dropW(vP) * .5;
    gl_FragColor = vec4(col * a * vFade * uBright * uMaster, 1.);
  }`;

// red blood cells flowing single file through the capillaries (opaque discs)
const RBC_V = /* glsl */`${COMMON}${VCOMMON}
  uniform sampler2D uPath;
  attribute vec4 aR; attribute vec3 aO;        // vessel row, start, vessel length, seed | offset
  varying float vS, vFade, vK;
  void main() {
    float x = fract(aR.y + uFlow * (.9 + .2 * aR.w) / aR.z) * ${(PTS - 1).toFixed(1)}, i0 = floor(x);
    int row = int(aR.x + .5);
    vec3 p0 = texelFetch(uPath, ivec2(int(i0), row), 0).xyz, p1 = texelFetch(uPath, ivec2(min(int(i0) + 1, ${PTS - 1}), row), 0).xyz;
    vec3 p = mix(p0, p1, x - i0) + aO;
    vec4 mv = modelViewMatrix * vec4(warp(p), 1.);
    float px = pxPer(-mv.z);
    vS = .21 * px; vFade = distFade(-mv.z); vK = aR.w;
    gl_PointSize = clamp(vS, 1., 128.);
    gl_Position = projectionMatrix * mv;
  }`;
const RBC_F = /* glsl */`${COMMON}
  varying float vS, vFade, vK;
  void main() {
    vec2 d = gl_PointCoord * 2. - 1.; d.y = -d.y; float rr = length(d);
    float a = clamp((1. - rr) * vS * .5, 0., 1.); if (a < .02) discard;
    // biconcave disc: thick rim, dimpled centre -> normal from the profile's slope
    float g = 1.9 * cos(rr * 3.4) - 2.2 * smoothstep(.75, 1., rr);
    vec3 N = normalize(vec3(-(rr > 1e-3 ? d / rr : vec2(0.)) * g * .45, 1.));
    float dif = max(dot(N, normalize(LV)), 0.), spe = pow(max(dot(reflect(-normalize(LV), N), vec3(0., 0., 1.)), 0.), 20.);
    float h = .55 + .45 * smoothstep(.15, .7, rr);
    vec3 c = tint(vec3(1., .1, .08), uC2);
    vec3 col = c * (.08 + .5 * dif) * h * uLit * (1. + .8 * uKick) + vec3(1., .55, .5) * spe * .35 * uLit + c * pow(rr, 6.) * .3 * uLit;
    gl_FragColor = vec4(col * vFade * uBright * uMaster, a);
  }`;

// somas: smooth instanced meshes (pyramidal teardrop / round interneuron / astrocyte), a ray-traced nucleus inside
const SOMA_V = /* glsl */`${COMMON}${VCOMMON}
  attribute vec3 iC; attribute vec4 iA, iD;    // centre | apical axis, radius | id, type, seed, -
  varying vec3 vN, vPV, vP, vCL, vNC, vAx; flat varying vec4 vF; flat varying float vR, vTyp, vId; varying float vFade, vFl;
  vec3 shp(vec3 p, vec3 a, float typ, float sd) {
    float h = dot(p, a); vec3 q = p - h * a;
    if (typ < .5) { float up = smoothstep(-.35, 1., h); q *= 1. - .66 * up * up; h *= h > 0. ? 1.75 : .88; }
    else if (typ < 1.5) { h *= .86; }
    else { q *= 1.; }
    vec3 r = q + h * a;
    float lump = .07 * sin(dot(p, vec3(3.1, 2.3, -2.7)) + sd * 20.) + .05 * sin(dot(p, vec3(-1.7, 4.1, 2.2)) + sd * 9.);
    if (typ > 1.5) lump += .18 * pow(max(0., sin(dot(p, vec3(4.3, -3.1, 2.7)) + sd * 7.) * sin(dot(p, vec3(-2.2, 3.9, 4.4)) + sd * 3.)), 3.);
    return r * (1. + lump);
  }
  void main() {
    if (iD.w > .5) { gl_Position = vec4(2., 2., 2., 1.); return; }    // promoted to the hi-res mesh
    vec3 a = normalize(iA.xyz); float R = iA.w, typ = iD.y, sd = iD.z;
    vec3 p = normalize(position);
    vec3 s0 = shp(p, a, typ, sd);
    vec3 t1 = normalize(cross(p, abs(p.z) < .9 ? vec3(0., 0., 1.) : vec3(1., 0., 0.))), t2 = cross(p, t1);
    vec3 sa = shp(normalize(p + .03 * t1), a, typ, sd), sb = shp(normalize(p + .03 * t2), a, typ, sd);
    vec3 n = normalize(cross(sa - s0, sb - s0)); if (dot(n, s0) < 0.) n = -n;
    vF = fireOf(iD.x);
    float e = uT - vF.x, fl = e >= 0. && e < 4. ? vF.z * exp(-e * 3.2) : 0.;
    vec3 c = warp(iC);
    vP = c + s0 * R * (1. + .07 * fl);
    vNC = c + a * (typ < .5 ? -.08 : 0.) * R; vR = R; vAx = a; vTyp = typ; vId = iD.x; vFl = fl;
    vec4 pv = modelViewMatrix * vec4(vP, 1.);
    vPV = pv.xyz; vN = normalize(mat3(modelViewMatrix) * n);
    vCL = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz;
    vFade = distFade(-pv.z);
    gl_Position = projectionMatrix * pv;
  }`;
const SOMA_F = /* glsl */`${COMMON}
  varying vec3 vN, vPV, vP, vCL, vNC, vAx; flat varying vec4 vF; flat varying float vR, vTyp, vId; varying float vFade, vFl;
  float chord(vec3 ro, vec3 rd, vec3 c, float r) { vec3 o = ro - c; float b = dot(o, rd), h = b * b - dot(o, o) + r * r; return h > 0. ? sqrt(h) / r : 0.; }
  void main() {
    vec3 N = normalize(vN), Vv = normalize(-vPV); if (!gl_FrontFacing) N = -N;
    float nz = clamp(dot(N, Vv), 0., 1.), dif = max(dot(N, normalize(LV)), 0.) * .8 + .2 * nz, rim = pow(1. - nz, 2.4);
    float spe = pow(max(dot(reflect(-normalize(LV), N), Vv), 0.), 30.);
    vec3 mc = vTyp < .5 ? neuCol(vId) : vTyp < 1.5 ? interCol(vId) : gliaCol();
    float fl = vFl, ca = vTyp > 1.5 ? vF.w : 0.;
    vec3 rd = normalize(vP - vCL);
    float nr = vR * (vTyp > 1.5 ? .5 : .46);
    float k1 = chord(vCL, rd, vNC, nr), k2 = chord(vCL, rd, vNC + vAx * .14 * vR + cross(vAx, vec3(.3, .5, .8)) * .1 * vR, vR * .15);
    vec3 nucC = vTyp > 1.5 ? mix(gliaCol(), vec3(1., .9, .6), .4) : mix(mc, vec3(.75, .9, 1.), .45);
    vec3 col = mc * (.015 + .14 * dif + .1 * nz) * uLit * (1. - .5 * k1) + mix(mc, vec3(1.), .15) * rim * (1.4 * uLit + .9 * fl) + spe * .3 * uLit;
    col += nucC * pow(k1, 1.4) * (.45 * uLit + .9 * fl + .6 * vF.w + .8 * ca) * (1. - .5 * rim);
    col += vec3(.9, 1., 1.) * pow(k2, 1.2) * (.35 * uLit + 1.3 * fl) * (1. - .5 * rim);
    col += mc * fl * .3 * (1. - rim) + mc * dropW(vP) * .4;
    gl_FragColor = vec4(col * vFade * uBright * uMaster, smoothstep(.15, .7, -vPV.z));
  }`;

// synaptic boutons (flash on the spike's arrival) + astrocyte endfeet (calcium): sphere sprites, opaque
const BUT_V = /* glsl */`${COMMON}${VCOMMON}
  attribute vec4 aI;                          // id, arrival distance, kind (0 bouton / 1 endfoot), radius
  varying vec3 vC; varying float vS, vFade, vZ;
  float arrive(vec4 F, float dEnd) {
    float s = 0., e = uT - F.x - dEnd / uV; if (e >= 0. && e < 4.) s += F.z * exp(-e * 3.5);
    e = uT - F.y - dEnd / uV; if (e >= 0. && e < 4.) s += .8 * F.z * exp(-e * 3.5);
    return s;
  }
  void main() {
    vec4 F = fireOf(aI.x);
    float ar = aI.z < .5 ? arrive(F, aI.y) : 0.;
    vec3 bc = aI.z < .5 ? tint(vec3(.4, 1., .6), uC1) : gliaCol();
    vec4 mv = modelViewMatrix * vec4(warp(position), 1.);
    float px = pxPer(-mv.z);
    vS = 2. * aI.w * px * (1. + .25 * min(ar, 1.)); vZ = -mv.z;
    vFade = distFade(-mv.z);
    vC = bc * uLit + (bc * .8 + .3) * ar * 3. + (aI.z > .5 ? bc * F.w * .9 : vec3(0.));
    gl_PointSize = clamp(vS, 1., 512.);
    gl_Position = projectionMatrix * mv;
  }`;
const BUT_F = /* glsl */`${COMMON}
  varying vec3 vC; varying float vS, vFade, vZ;
  void main() {
    vec2 d = gl_PointCoord * 2. - 1.; d.y = -d.y; float r2 = dot(d, d), rr = sqrt(r2);
    float a = clamp((1. - rr) * vS * .5, 0., 1.) * smoothstep(.12, .5, vZ); if (a < .02) discard;
    float nz = sqrt(max(0., 1. - r2));
    vec3 N = vec3(d, nz);
    float dif = max(dot(N, normalize(LV)), 0.) * .8 + .2 * nz, rim = pow(1. - nz, 2.6);
    float spe = pow(max(dot(reflect(-normalize(LV), N), vec3(0., 0., 1.)), 0.), 28.);
    vec3 col = vC * (.05 + .2 * dif + .2 * nz) + vC * rim * 1.3 + spe * .3 * uLit;
    gl_FragColor = vec4(col * vFade * uBright * uMaster, a);
  }`;

// soft halos round the somas (glow without bloom), flash when they fire
const HALO_V = /* glsl */`${COMMON}${VCOMMON}
  attribute vec4 aI;                          // id, size, -, -
  varying float vI, vF2;
  void main() {
    vec4 F = fireOf(aI.x);
    float e = uT - F.x, fl = e >= 0. && e < 4. ? F.z * exp(-e * 3.) : 0.;
    vec4 mv = modelViewMatrix * vec4(warp(position), 1.);
    vI = (.05 * uLit + 1.1 * fl + .35 * F.w) * distFade(-mv.z); vF2 = clamp(fl, 0., 1.);
    gl_PointSize = clamp(aI.y * pxPer(-mv.z) * (1. + .6 * fl), 2., 260.);
    gl_Position = projectionMatrix * mv;
  }`;
const HALO_F = /* glsl */`${COMMON}
  varying float vI, vF2;
  void main() { vec2 d = gl_PointCoord - .5; float r2 = dot(d, d) * 4.; if (r2 > 1.) discard;
    float halo = exp(-r2 * 5.) - exp(-5.);
    gl_FragColor = vec4(tint(vec3(.12, .55, 1.), uC0) * mix(vec3(1.), hotCol(.4), vF2) * halo * vI * .5 * uBright * uMaster, 1.); }`;

// neurotransmitter released from the boutons when a spike arrives
const TX_V = /* glsl */`${COMMON}${VCOMMON}
  attribute vec4 aI; attribute vec3 aDir;     // id, arrival distance, seed, -   | release direction
  varying float vI;
  void main() {
    vec4 F = fireOf(aI.x);
    float a = uT - F.x - aI.y / uV, amp = F.z;
    if (a < 0.) { a = uT - F.y - aI.y / uV; amp = .8 * F.z; }
    if (a < 0. || a > 1.6) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; vI = 0.; return; }
    vec3 dir = normalize(aDir + .35 * sin(a * vec3(5., 6., 7.) + aI.z * 40.));
    vec3 p = position + dir * (.07 + .55 * (1. - exp(-a * 2.2)) * (.4 + aI.z));
    vec4 mv = modelViewMatrix * vec4(warp(p), 1.);
    vI = amp * exp(-a * 2.) * (1. - exp(-a * 25.)) * distFade(-mv.z);
    gl_PointSize = clamp(.075 * pxPer(-mv.z), 1.5, 48.);
    gl_Position = projectionMatrix * mv;
  }`;
const TX_F = /* glsl */`${COMMON}
  varying float vI;
  void main() { vec2 d = gl_PointCoord - .5; float r2 = dot(d, d) * 4.; if (r2 > 1.) discard;
    gl_FragColor = vec4(tint(vec3(.45, 1., .55), uC1) * (exp(-r2 * 4.) + .6 * exp(-r2 * 30.)) * vI * 2. * uBright * uMaster, 1.); }`;

// extracellular fluid: particles around the viewer (wrapping box), glitter with the hats, flash with the drop shell
const DUST_V = /* glsl */`${COMMON}${VCOMMON}
  attribute vec4 aR;
  varying float vI;
  void main() {
    vec3 camL = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz;
    vec3 B = vec3(18.), p = aR.xyz * B + .5 * sin(uT * vec3(.11, .09, .13) + aR.w * 40.) + vec3(0., 0., uT * .05);
    p = camL + mod(p - camL + B * .5, B) - B * .5;
    float edge = length((p - camL) / (B * .5));
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    float tw = .5 + .5 * sin(uT * (.8 + 2. * aR.w) + aR.w * 70.), gl = uHat * 2.5 * step(.9, hsh(aR.w * 977. + floor(uT * 14.)));
    vI = (.1 + .2 * tw + gl + 1.3 * dropW(p)) * smoothstep(1., .65, edge) * smoothstep(.1, .5, -mv.z);
    gl_PointSize = clamp((.018 + .03 * aR.w) * pxPer(-mv.z), 1., 24.);
    gl_Position = projectionMatrix * mv;
  }`;
const DUST_F = /* glsl */`${COMMON}
  varying float vI;
  void main() { vec2 d = gl_PointCoord - .5; float r2 = dot(d, d) * 4.; if (r2 > 1.) discard;
    gl_FragColor = vec4(tint(vec3(.3, .75, 1.), uC1) * exp(-r2 * 3.5) * vI * .5 * uBright * uMaster, 1.); }`;

// far out-of-focus neurons (bokeh), depth of field
const BOKEH_V = /* glsl */`${COMMON}${VCOMMON}
  attribute float aR;
  varying float vI;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position + 1.2 * sin(uT * .07 + aR * 50. + position.zxy * .05), 1.);
    vI = (.35 + .65 * aR) * (.55 + .45 * sin(uT * (.3 + aR) + aR * 40.)) * (1. + 1.2 * uBass);
    gl_PointSize = clamp((.8 + 2.6 * aR) * pxPer(-mv.z), 2., 100.);
    gl_Position = projectionMatrix * mv;
  }`;
const BOKEH_F = /* glsl */`${COMMON}
  varying float vI;
  void main() { float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard;
    float a = (1. - smoothstep(.8, 1., r)) * (.55 + .45 * smoothstep(.45, .95, r));
    gl_FragColor = vec4(tint(vec3(.1, .45, 1.), uC0) * a * vI * .008 * uBright * uMaster, 1.); }`;

const blend = { blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, transparent: true, toneMapped: false };
const solid = { depthWrite: true, depthTest: true, transparent: false, toneMapped: false };
const rnd = (a, b) => a + Math.random() * (b - a);
const unit = () => { const v = [gauss(), gauss(), gauss()], l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function bend(dir, amt) { const u = unit(); return norm([dir[0] + u[0] * amt, dir[1] + u[1] * amt, dir[2] + u[2] * amt]); }
function inEll(p, k = 1) { return (p[0] / RX) ** 2 + (p[1] / RY) ** 2 + (p[2] / RZ) ** 2 <= k * k; }
// a smooth wandering path (the curvature itself random-walks, so the tube bends in arcs, not kinks)
function walk(p, dir, len, step, wob) {
  const pts = [p]; let cur = p, c = [0, 0, 0];
  const n = Math.max(2, Math.round(len / step));
  for (let k = 0; k < n; k++) {
    c = add(scl(c, .75), scl(unit(), wob * Math.random()));
    dir = norm(add(dir, scl(c, step))); cur = add(cur, scl(dir, step)); pts.push(cur);
  }
  return { pts, dir };
}
function bez(a, b, c, d, n) { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t; o.push([0, 1, 2].map((k) => s * s * s * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t * t * t * d[k])); } return o; }
function plen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += dist3(pts[i], pts[i - 1]); return L; }
export class Neurons extends World {
  static title = 'NEURONS'; static flavors = { psy: 1.4, techno: 1.1, peak: 1.1 }; static calm = .55;
  static ownDrop = true;   // stages its own drop flash: the director's global drop flash is kept light
  constructor(s) {
    super(s);
    this.build();
    const U = this.U = {
      uT: { value: 0 }, uV: { value: V }, uPW: { value: 6 }, uMaster: { value: 1 }, uBright: { value: 1 }, uLit: { value: .6 },
      uHat: { value: 0 }, uSuck: { value: 0 }, uTwist: { value: 0 }, uBreath: { value: 0 }, uTint: { value: .2 }, uVH: { value: 900 },
      uPc: { value: new THREE.Vector3() }, uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() },
      uDc: { value: new THREE.Vector3() }, uDropT: { value: -99 }, uKick: { value: 0 },
      uFire: { value: this.tex }, uPath: { value: this.pathTex }, uBass: { value: 0 }, uFlow: { value: 0 },
    };
    const vh = new THREE.Vector2();
    const sizeHook = (r) => { const rt = r.getRenderTarget(); U.uVH.value = rt ? rt.height : r.getDrawingBufferSize(vh).y; };
    const mat = (v, f, o) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: v, fragmentShader: f, ...o });
    const add = (o, ord) => { o.frustumCulled = false; o.renderOrder = ord; o.onBeforeRender = sizeHook; this.group.add(o); return o; };
    const somaMat = mat(SOMA_V, SOMA_F, { ...solid, alphaToCoverage: true });
    add(new THREE.Mesh(this.gSoma, somaMat), 0).onBeforeRender = (r, sc, cam) => { sizeHook(r); this.lod(r, cam); };
    add(new THREE.Mesh(this.gHub, somaMat), 0);
    add(new THREE.Mesh(this.gFib, mat(FIB_V, FIB_F, { ...solid, alphaToCoverage: true })), 1);
    add(new THREE.Points(this.gRbc, mat(RBC_V, RBC_F, { ...solid, alphaToCoverage: true })), 2);
    add(new THREE.Points(this.gBut, mat(BUT_V, BUT_F, { ...solid, alphaToCoverage: true })), 2);
    add(new THREE.Mesh(this.gVes, mat(FIB_V, VES_F, blend)), 5);
    add(new THREE.Points(this.gBokeh, mat(BOKEH_V, BOKEH_F, blend)), 4);
    add(new THREE.Points(this.gHalo, mat(HALO_V, HALO_F, blend)), 6);
    add(new THREE.Points(this.gTx, mat(TX_V, TX_F, blend)), 7);
    add(new THREE.Points(this.gDust, mat(DUST_V, DUST_F, blend)), 8);
    // simulation state
    this.pot = new Float32Array(NN); this.ref = new Float32Array(NN).fill(-1); this.ca = new Float32Array(NG);
    this.arr = { t: [], j: [], w: [], f: [] };        // spikes in flight (arrival time, target, weight, forced)
    this.rate = 0; this.kk = 0; this.sn = 0; this.prevSpec = new Float32Array(SPEC_N); this.focus = 0; this.focusA = 0;
    this.e = 0; this.exc = .5; this.br = 1; this.dropSeen = -999; this.hatS = 0; this.lastB = null; this.bassS = 0; this.flow = 0; this.kickV = 0;
  }

  // ---------------------------------------------------------------------------------------------- the tissue
  build() {
    // somas: brain-shaped ellipsoid (two hemispheres, a shallow fissure), some clustered "nuclei", min spacing
    const P = [], cl = Array.from({ length: 7 }, () => [rnd(-.6, .6) * RX, rnd(-.6, .6) * RY, rnd(-.5, .5) * RZ]);
    P.push([1.5, -1, .5]);                            // 0: the hub (giant pyramidal neuron)
    let tries = 0;
    while (P.length < NN && tries++ < 200000) {
      let p;
      if (Math.random() < .3) { const c = cl[(Math.random() * cl.length) | 0]; p = [c[0] + gauss() * 3.5, c[1] + gauss() * 3.5, c[2] + gauss() * 3]; }
      else p = [rnd(-1, 1) * RX, rnd(-1, 1) * RY, rnd(-1, 1) * RZ];
      if (!inEll(p)) continue;
      if (Math.abs(p[0]) < 1.2 && p[2] > 2 && Math.random() < .8) continue;   // the fissure
      let ok = dist3(p, P[0]) > 3.5; if (ok) for (const q of P) if (dist3(p, q) < (LO ? 3.2 : 2.3)) { ok = false; break; }
      if (ok) P.push(p);
    }
    const n = this.n = P.length; this.P = P;
    const kind = P.map((p, i) => (i === 0 ? 0 : Math.random() < .2 ? 1 : 0));        // 0 pyramidal (spiny) / 1 interneuron (aspiny)
    const sz = P.map((p, i) => (i === 0 ? 1.05 : kind[i] ? rnd(.26, .36) : rnd(.3, .46)));
    const G = { p: [], t: [], a: [], b: [], idx: [] }, GV = { p: [], t: [], a: [], b: [], idx: [] };
    // one strip per path; returns the distance at the end
    const path = (S, pts, d0, r, id, type, cls, m0 = 0) => {
      const n2 = pts.length, base = S.p.length / 3, seed = Math.random() * .999;
      let d = d0; const ds = [];
      for (let i = 0; i < n2; i++) { if (i) d += dist3(pts[i], pts[i - 1]); ds.push(d); }
      const dEnd = 0;
      for (let i = 0; i < n2; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n2 - 1, i + 1)], t = norm(sub(b, a));
        const rr = typeof r === 'function' ? r(Math.min(1, (ds[i] - d0) / Math.max(1e-3, ds[n2 - 1] - d0))) : r;
        for (const s of [-1, 1]) { S.p.push(...pts[i]); S.t.push(...t); S.a.push(id, ds[i], rr, s); S.b.push(type, cls + seed, m0, dEnd); }
      }
      for (let i = 0; i < n2 - 1; i++) { const o = base + i * 2; S.idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
      return ds[n2 - 1];
    };
    // dendrite trees
    const apical = [];
    const grow = (id, p, dir, len, depth, d0, r0, r1, sc) => {
      const spiny = kind[id] === 0, { pts, dir: d2 } = walk(p, dir, len, depth ? .4 : .34, depth ? 1.1 : .9);
      const dEnd = path(G, pts, d0, (t) => r0 + (r1 - r0) * t, id, spiny && (depth > 0 || d0 + len > 1.2) ? 0 : 4, kind[id]);
      if (depth === 0 && Math.random() < .75) {          // an oblique side branch from the middle
        const k = pts.length >> 1, mid = pts[k];
        grow(id, mid, bend(norm(sub(pts[k + 1], pts[k])), 1.), len * .5, 1, d0 + plen(pts.slice(0, k + 1)), (r0 + r1) * .4, r1 * .4, sc);
      }
      if (depth < 2) for (let c = 0; c < 2; c++) grow(id, pts[pts.length - 1], bend(d2, .75), len * (depth ? .55 : .62), depth + 1, dEnd, r1 * .8, r1 * .45, sc);
    };
    for (let i = 0; i < n; i++) {
      const p = P[i], hub = i === 0, sc = hub ? 2.2 : sz[i] / .38;
      const ap = norm([gauss() * .22, gauss() * .22, 1]); apical.push(ap);
      if (kind[i] === 0) grow(i, p, ap, (hub ? 8 : 4.2) * (hub ? 1 : sc), 0, 0, .075 * sc, .036 * sc, sc);         // apical dendrite (up)
      const nb = hub ? 9 : kind[i] ? 5 + ((Math.random() * 3) | 0) : 3 + ((Math.random() * 3) | 0);
      for (let k = 0; k < nb; k++) {
        const u = unit(); if (kind[i] === 0) u[2] = u[2] * .6 - .35;
        grow(i, p, norm(u), rnd(1.8, 3) * sc * (kind[i] ? .8 : 1), 0, 0, .058 * sc, .026 * sc, sc);
      }
    }
    // axons: initial segment -> myelinated trunk (nodes of Ranvier) -> terminal arbor with boutons, to 2-3 neighbours
    this.edges = Array.from({ length: n }, () => []);
    const TX = { p: [], i: [], d: [] }, BU = { p: [], i: [] };
    let camAxon = null, camTerm = null;
    for (let i = 0; i < n; i++) {
      const hub = i === 0, cands = [];
      for (let j = 0; j < n; j++) if (j !== i) { const d = dist3(P[i], P[j]); if (d > 3 && d < (hub ? 22 : 11)) cands.push(j); }
      const k = Math.min(cands.length, hub ? 14 : 2 + (Math.random() < .5 ? 1 : 0));
      const down = scl(apical[i], -1);
      for (let c = 0; c < k; c++) {
        const j = cands.splice((Math.random() * cands.length) | 0, 1)[0], a = P[i];
        const hil = add(a, scl(norm(add(down, scl(unit(), .5))), sz[i] * .9));                 // the axon hillock leaves the soma
        const tgt = P[j], dir0 = norm(sub(hil, a));
        const seg0 = walk(hil, dir0, .7, .14, .6), is0 = seg0.pts;
        const s0 = is0[is0.length - 1];
        const side = unit(), end = add(tgt, scl(norm(add(norm(sub(s0, tgt)), scl(side, .8))), 1.6 + sz[j]));
        const Ld = dist3(s0, end), m = unit();
        const pts = bez(s0, add(s0, scl(seg0.dir, Ld * .35)), add(end, add(scl(norm(sub(s0, end)), Ld * .3), scl(m, Ld * .25))), end, Math.ceil(Ld / .34));
        // gentle wiggle
        const ph = Math.random() * TAU;
        for (let q = 1; q < pts.length - 1; q++) { const t = q / (pts.length - 1), w = .14 * Math.sin(t * 8 + ph) * Math.sin(Math.PI * t); pts[q] = add(pts[q], scl(m, w)); }
        const rr = hub ? .075 : .05;
        const dA = path(G, [a, ...is0], 0, (t) => .07 - .045 * t, i, 2, kind[i]);
        const dB = path(G, pts, dA, rr, i, 1, kind[i], dA);
        if (!camAxon && !hub && Ld > 5) { this.camAxonId = i; const q = pts[pts.length >> 1], q2 = pts[(pts.length >> 1) + 2], dd = norm(sub(q2, q)), sdv = norm(cross(dd, [0, 0, 1])); camAxon = [add(add(q, scl(sdv, .9)), scl(dd, -.6)), add(q, scl(dd, .4))]; }
        // terminal arbor: 3 (hub 4) fine branches, each ending in a synaptic bouton near the target soma
        const nt = hub ? 4 : 3, fin = pts[pts.length - 1], fd = norm(sub(fin, pts[pts.length - 2])); let dSum = 0;
        for (let b = 0; b < nt; b++) {
          const goal = add(tgt, scl(norm(add(norm(sub(fin, tgt)), scl(unit(), .9))), sz[j] + rnd(.35, .9)));
          const Lb = dist3(fin, goal), bm = unit();
          const c2 = add(goal, scl(bm, Lb * .25)), stop = add(goal, scl(norm(sub(c2, goal)), BOUT * .75));        // the fibre meets the bouton's surface
          const bp = bez(fin, add(fin, scl(fd, Lb * .4)), c2, stop, Math.max(3, Math.ceil(Lb / .28)));
          const dE = path(G, bp, dB, (t) => .028 - .01 * t, i, 2, kind[i]);
          BU.p.push(...goal); BU.i.push(i, dE, 0, hub ? BOUT * 1.3 : BOUT);
          dSum += dE;
          const rel = norm(sub(tgt, goal));
          for (let x = 0; x < NTX; x++) { TX.p.push(...goal); TX.i.push(i, dE, Math.random(), 0); TX.d.push(...norm(add(rel, scl(unit(), .7)))); }
          if (!camTerm && !hub && b === 0) { camTerm = [add(goal, add(scl(norm(cross(rel, [0, 0, 1])), .75), [0, 0, .35])), goal]; this.camTermId = [i, dE]; }
        }
        this.edges[i].push({ j, delay: dSum / nt / V, w: rnd(.55, 1.05) });
      }
    }
    this.camAxon = camAxon; this.camTerm = camTerm;
    // capillaries: long winding vessels through the tissue (+ the path texture the red blood cells ride)
    const ves = [], pathData = new Float32Array(PTS * NVES * 4), vlen = [];
    for (let v = 0; v < NVES; v++) {
      const u = unit(), a = [u[0] * RX * 1.15, u[1] * RY * 1.15, u[2] * RZ * 1.15], w = norm(add(scl(u, -1), scl(unit(), .6)));
      const b = [w[0] * RX * 1.15, w[1] * RY * 1.15, w[2] * RZ * 1.15];
      const c1 = add(lerp3(a, b, .33), scl(unit(), 6)), c2 = add(lerp3(a, b, .66), scl(unit(), 6));
      const raw = bez(a, c1, c2, b, 400);
      for (let q = 0; q < raw.length; q++) { const t = q / (raw.length - 1); raw[q] = add(raw[q], [1.2 * Math.sin(t * 13 + v), 1.2 * Math.sin(t * 11 + v * 2), .9 * Math.sin(t * 9 + v * 3)]); }
      // resample by arc length
      const cum = [0]; for (let q = 1; q < raw.length; q++) cum.push(cum[q - 1] + dist3(raw[q], raw[q - 1]));
      const L = cum[cum.length - 1]; vlen.push(L);
      const at = (s) => { let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] < s) lo = mid; else hi = mid; } return lerp3(raw[lo], raw[hi], (s - cum[lo]) / Math.max(1e-6, cum[hi] - cum[lo])); };
      for (let q = 0; q < PTS; q++) pathData.set([...at(q / (PTS - 1) * L), 1], (v * PTS + q) * 4);
      const geo = []; const ns = Math.ceil(L / .3); for (let q = 0; q <= ns; q++) geo.push(at(q / ns * L));
      ves.push(geo);
      path(GV, geo, 0, .24, 0, 5, 3);
    }
    this.pathTex = new THREE.DataTexture(pathData, PTS, NVES, THREE.RGBAFormat, THREE.FloatType);
    this.pathTex.minFilter = this.pathTex.magFilter = THREE.NearestFilter; this.pathTex.needsUpdate = true;
    const RB = { r: [], o: [] };
    for (let v = 0; v < NVES; v++) {
      const cnt = Math.floor(vlen[v] / .42);
      for (let q = 0; q < cnt; q++) { RB.r.push(v, (q + Math.random() * .3) / cnt, vlen[v], Math.random()); const o = unit(); RB.o.push(o[0] * .06, o[1] * .06, o[2] * .06); }
    }
    // astrocytes in the gaps: bushy beaded processes, one or two endfeet on the nearest capillary
    const GP = [];
    tries = 0;
    while (GP.length < NG && tries++ < 50000) {
      const p = [rnd(-1, 1) * RX * .9, rnd(-1, 1) * RY * .9, rnd(-1, 1) * RZ * .9];
      if (!inEll(p, .92)) continue;
      let ok = true; for (const q of P) if (dist3(p, q) < 1.5) { ok = false; break; }
      if (ok) for (const q of GP) if (dist3(p, q) < 3) { ok = false; break; }
      if (ok) GP.push(p);
    }
    const gsz = GP.map(() => rnd(.2, .27));
    GP.forEach((p, g) => {
      const id = NN + g, np = 11 + ((Math.random() * 6) | 0);
      for (let k = 0; k < np; k++) {
        const { pts, dir } = walk(p, unit(), rnd(.9, 1.8), .2, 2.2);
        const dE = path(G, pts, 0, (t) => .04 - .026 * t, id, 3, 2);
        if (Math.random() < .6) path(G, walk(pts[pts.length - 1], bend(dir, .9), rnd(.4, .8), .16, 2.5).pts, dE, (t) => .022 - .01 * t, id, 3, 2);
      }
      // endfeet: to the nearest capillary point
      let best = null, bd = 6;
      for (const geo of ves) for (let q = 0; q < geo.length; q += 2) { const d = dist3(p, geo[q]); if (d < bd) { bd = d; best = geo[q]; } }
      if (best) {
        const gl = add(best, scl(norm(sub(p, best)), .26));
        const pts = bez(p, add(p, scl(unit(), bd * .3)), add(gl, scl(norm(sub(p, best)), bd * .3)), gl, Math.max(4, Math.ceil(bd / .2)));
        path(G, pts, 0, (t) => .05 - .02 * t, id, 3, 2);
        BU.p.push(...gl); BU.i.push(id, 0, 1, FOOT);
      }
    });
    this.GP = GP;
    // geometry
    const strip = (S) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(S.p, 3)); g.setAttribute('aTg', new THREE.Float32BufferAttribute(S.t, 3));
      g.setAttribute('aA', new THREE.Float32BufferAttribute(S.a, 4)); g.setAttribute('aB', new THREE.Float32BufferAttribute(S.b, 4));
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(S.idx), 1)); return g;
    };
    this.gFib = strip(G); this.gVes = strip(GV);
    // somas (instanced): every neuron but the hub + astrocytes on a light mesh; the hub + the NEAR nearest somas (picked per
    // frame, see lod()) on a hi-res mesh - the light copy of a promoted soma is hidden (iD.w = 1)
    const inst = (base, list) => {
      const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position);
      const C = [], A = [], Dd = [];
      for (const [c, ax, r, id, ty] of list) { C.push(...c); A.push(...ax, r); Dd.push(id, ty, Math.random(), 0); }
      g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(C), 3)); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4));
      g.setAttribute('iD', new THREE.InstancedBufferAttribute(new Float32Array(Dd), 4)); g.instanceCount = list.length; return g;
    };
    const sl = [];
    for (let i = 1; i < n; i++) sl.push([P[i], apical[i], sz[i], i, kind[i]]);
    GP.forEach((p, g) => sl.push([p, unit(), gsz[g], NN + g, 2]));
    this.gSoma = inst(new THREE.SphereGeometry(1, 16, 10), sl);
    this.gHub = inst(new THREE.SphereGeometry(1, 40, 28), Array.from({ length: NEAR + 1 }, () => [P[0], apical[0], sz[0], 0, 0]));
    for (const k of ['iC', 'iA', 'iD']) { this.gHub.attributes[k].setUsage(THREE.DynamicDrawUsage); this.gSoma.attributes[k].setUsage(THREE.DynamicDrawUsage); }
    this.gHub.instanceCount = 1; this.promo = []; this.lodF = -1; this.camL = new THREE.Vector3(); this.invG = new THREE.Matrix4();
    const hp = [], hi = [];
    for (let i = 0; i < n; i++) { hp.push(...P[i]); hi.push(i, sz[i] * 4.2, 0, 0); }
    this.gHalo = new THREE.BufferGeometry();
    this.gHalo.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); this.gHalo.setAttribute('aI', new THREE.Float32BufferAttribute(hi, 4));
    this.gTx = new THREE.BufferGeometry();
    this.gTx.setAttribute('position', new THREE.Float32BufferAttribute(TX.p, 3)); this.gTx.setAttribute('aI', new THREE.Float32BufferAttribute(TX.i, 4));
    this.gTx.setAttribute('aDir', new THREE.Float32BufferAttribute(TX.d, 3));
    this.gBut = new THREE.BufferGeometry();
    this.gBut.setAttribute('position', new THREE.Float32BufferAttribute(BU.p, 3)); this.gBut.setAttribute('aI', new THREE.Float32BufferAttribute(BU.i, 4));
    this.gRbc = new THREE.BufferGeometry();
    this.gRbc.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(RB.o.length), 3));
    this.gRbc.setAttribute('aR', new THREE.Float32BufferAttribute(RB.r, 4)); this.gRbc.setAttribute('aO', new THREE.Float32BufferAttribute(RB.o, 3));
    const dp = new Float32Array(NDUST * 3), dr = new Float32Array(NDUST * 4);
    for (let i = 0; i < NDUST; i++) dr.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    this.gDust = new THREE.BufferGeometry();
    this.gDust.setAttribute('position', new THREE.BufferAttribute(dp, 3)); this.gDust.setAttribute('aR', new THREE.BufferAttribute(dr, 4));
    const bp = new Float32Array(NBOKEH * 3), br = new Float32Array(NBOKEH);
    for (let i = 0; i < NBOKEH; i++) { const u = unit(), R = rnd(32, 58); bp.set([u[0] * R * 1.1, u[1] * R, u[2] * R * .8], i * 3); br[i] = Math.random(); }
    this.gBokeh = new THREE.BufferGeometry();
    this.gBokeh.setAttribute('position', new THREE.BufferAttribute(bp, 3)); this.gBokeh.setAttribute('aR', new THREE.BufferAttribute(br, 1));
    // spike texture: x = last spike time, y = previous, z = amplitude, w = membrane potential (astrocytes: calcium)
    this.fire = new Float32Array(TW * TH * 4);
    for (let i = 0; i < TW * TH; i++) { this.fire[i * 4] = -1e4; this.fire[i * 4 + 1] = -1e4; }
    this.tex = new THREE.DataTexture(this.fire, TW, TH, THREE.RGBAFormat, THREE.FloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.needsUpdate = true;
    // music maps: spectrum band per height layer (bass at the bottom), nearest neighbours for the kick clusters
    const byZ = [...Array(n).keys()].sort((a, b) => P[a][2] - P[b][2]);
    this.bands = Array.from({ length: SPEC_N }, () => []);
    byZ.forEach((id, r) => this.bands[Math.min(SPEC_N - 1, Math.floor(r / n * SPEC_N))].push(id));
    this.near = P.map((p, i) => [...Array(n).keys()].filter((j) => j !== i).sort((a, b) => dist3(p, P[a]) - dist3(p, P[b])).slice(0, 6));
    this.stats = { neurons: n, astrocytes: GP.length, fiberVerts: G.p.length / 3, vesselVerts: GV.p.length / 3, somaVerts: this.gSoma.attributes.position.count * sl.length,
      boutons: TX.p.length / 3 / NTX, rbc: RB.r.length / 4, axons: this.edges.reduce((s, e) => s + e.length, 0) };
  }

  // the NEAR somas closest to the eye move to the hi-res mesh (once per rendered frame; cheap: ~250 distances)
  lod(r, cam) {
    const f = r.info.render.frame; if (f === this.lodF) return; this.lodF = f;
    this.group.updateMatrixWorld(); this.invG.copy(this.group.matrixWorld).invert();
    const c = this.camL.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(this.invG);
    const lo = this.gSoma.attributes, C = lo.iC.array, M = this.gSoma.instanceCount, best = [], bd = [];
    for (let i = 0; i < M; i++) {
      const dx = C[i * 3] - c.x, dy = C[i * 3 + 1] - c.y, dz = C[i * 3 + 2] - c.z, d = dx * dx + dy * dy + dz * dz;
      if (best.length < NEAR || d < bd[best.length - 1]) {
        let k = Math.min(best.length, NEAR - 1); while (k > 0 && bd[k - 1] > d) { best[k] = best[k - 1]; bd[k] = bd[k - 1]; k--; }
        best[k] = i; bd[k] = d;
      }
    }
    const D = lo.iD.array; for (const i of this.promo) D[i * 4 + 3] = 0;
    const hi = this.gHub.attributes;
    best.forEach((i, k) => {
      D[i * 4 + 3] = 1; const o = k + 1;
      hi.iC.array.set(C.subarray(i * 3, i * 3 + 3), o * 3); hi.iA.array.set(lo.iA.array.subarray(i * 4, i * 4 + 4), o * 4);
      hi.iD.array.set(D.subarray(i * 4, i * 4 + 3), o * 4); hi.iD.array[o * 4 + 3] = 0;
    });
    this.promo = best; this.gHub.instanceCount = best.length + 1;
    lo.iD.needsUpdate = true; hi.iC.needsUpdate = true; hi.iA.needsUpdate = true; hi.iD.needsUpdate = true;
  }

  // ---------------------------------------------------------------------------------------------- spiking
  spike(i, t, amp) {
    if (t < this.ref[i]) return false;
    this.ref[i] = t + REF; this.pot[i] = 0; this.rate++;
    const f = this.fire, o = i * 4; f[o + 1] = f[o]; f[o] = t; f[o + 2] = Math.min(1.6, amp);
    for (const e of this.edges[i]) this.send(t + e.delay, e.j, e.w * amp, false);
    return true;
  }
  send(t, j, w, forced) { const A = this.arr; if (A.t.length > 6000) return; A.t.push(t); A.j.push(j); A.w.push(w); A.f.push(forced); }
  deliver(now, dt, budget) {
    const A = this.arr;
    for (let k = A.t.length - 1; k >= 0; k--) {
      if (A.t[k] > now) continue;
      const t = A.t[k], j = A.j[k], w = A.w[k], f = A.f[k], last = A.t.length - 1;
      A.t[k] = A.t[last]; A.j[k] = A.j[last]; A.w[k] = A.w[last]; A.f[k] = A.f[last]; A.t.pop(); A.j.pop(); A.w.pop(); A.f.pop();
      if (f) { this.spike(j, t, w); continue; }
      if (t < this.ref[j]) continue;
      this.pot[j] += w * this.exc;
      if (this.pot[j] >= 1 && this.rate < budget) this.spike(j, t, clamp(.55 + .35 * this.pot[j], .4, 1.4));
    }
  }

  setMaster(m) { super.setMaster(m); this.U.uMaster.value = m; }
  update(F, D, now) {
    const U = this.U, B = D.B, dt = clamp(D.dt || 1 / 60, 0, .1), L = D.pal.list(now), mode = NV !== null ? +NV % 4 : this.variant % 4;
    const g = (tau) => 1 - Math.exp(-dt / tau), bd = F.state === 'breakdown', n = this.n, P = this.P;
    const dB = this.lastB === null ? 0 : clamp(B - this.lastB, 0, 1); this.lastB = B;
    this.e += (F.energy - this.e) * g(.4); this.hatS += (F.hat_env - this.hatS) * g(.05); this.bassS += ((F.bass || 0) - this.bassS) * g(.12);
    // after a drop: hype
    const lastDrop = D.CH ? D.CH.lastDropB : -999, ed = B - lastDrop, hype = ed >= 0 && ed < 32 ? Math.exp(-ed / 10) : 0;
    const excT = (bd ? .35 : .55) + .35 * this.e + (F.state === 'build' ? .5 * F.build : .1 * F.build) + .8 * hype + (F.state === 'drop' ? .3 : 0);
    this.exc += (excT - this.exc) * g(.3);
    const budget = (bd ? 12 : 30) + 80 * this.e + (F.state === 'build' ? 120 * F.build : 0) + 260 * hype;     // spikes per ~second
    this.rate *= Math.exp(-dt);
    for (let i = 0; i < n; i++) this.pot[i] *= Math.exp(-dt / TAU_M);
    // the focus of attention wanders round the brain (faster in builds)
    this.focusA += dB * (.06 + .25 * (F.state === 'build' ? F.build : 0) + .2 * hype) * (bd ? .4 : 1);
    const fp = [Math.cos(this.focusA * TAU) * RX * .55, Math.sin(this.focusA * TAU * .7) * RY * .55, Math.sin(this.focusA * TAU * 1.3) * RZ * .5];
    if (dB > 0 && Math.random() < dB * 4) { let bi = 0, bd2 = 1e9; for (let k = 0; k < 12; k++) { const i = (Math.random() * n) | 0, d = dist3(P[i], fp); if (d < bd2) { bd2 = d; bi = i; } } this.focus = bi; }
    // kick: a cluster fires at the focus (+ a heartbeat surge through the capillaries)
    if (F.kick_env > .55 && this.kk <= .55) {
      this.kickV = 1;
      if (!bd || Math.random() < .5) {
        const a = (.6 + .6 * clamp(F.kick_env)) * (bd ? .6 : 1), c = this.focus;
        this.spike(c, now, a * 1.2); const m = 2 + Math.round(3 * this.e);
        for (let k = 0; k < m; k++) this.send(now + .03 + k * .02, this.near[c][k], a, true);
      }
    }
    this.kk = F.kick_env; this.kickV *= Math.exp(-dt * 5);
    // snare: scattered spikes
    if (F.snare_env > .5 && this.sn <= .5) for (let k = 0; k < (bd ? 2 : 6); k++) this.spike((Math.random() * n) | 0, now, .75);
    this.sn = F.snare_env;
    // spectrum: each band onset fires a neuron in its height layer
    for (let b = 0; b < SPEC_N; b++) {
      const v = clamp(F.spectrum[b] * (1.1 + b / 30)), rise = v - this.prevSpec[b]; this.prevSpec[b] += (v - this.prevSpec[b]) * g(.08);
      if (rise > .14 && Math.random() < (bd ? .15 : .45) * dt * 60 && this.rate < budget) { const l = this.bands[b]; if (l.length) this.spike(l[(Math.random() * l.length) | 0], now, .5 + rise * 1.5); }
    }
    // hats: tiny spikes
    if (this.hatS > .35 && Math.random() < this.hatS * dt * 20) this.spike((Math.random() * n) | 0, now, .35);
    // drop: a firing wave sweeps the whole brain from the focus (+ a shell of light through the fluid)
    if (lastDrop > this.dropSeen && ed >= 0 && ed < 1) {
      this.dropSeen = lastDrop; const c = P[this.focus];
      for (let i = 0; i < n; i++) this.send(now + dist3(P[i], c) / 11, i, 1.35, true);
      U.uDropT.value = now; U.uDc.value.fromArray(c);
    }
    // breakdown fallback / quiet: keep a little life going
    if (Math.random() < dt * (bd ? .6 : 1.5)) this.spike((Math.random() * n) | 0, now, .45);
    this.deliver(now, dt, budget);
    for (let i = 0; i < n; i++) this.fire[i * 4 + 3] = clamp(this.pot[i]);
    // astrocytes: calcium waves with the bassline (+ local firing, + the drop)
    for (let k = 0; k < NG && k < this.GP.length; k++) {
      const t = (bd ? .08 : .12) + .75 * this.bassS * (.5 + .5 * Math.sin(now * .9 + k * 1.7)) + .6 * hype;
      this.ca[k] += (t - this.ca[k]) * g(.25); this.fire[(NN + k) * 4 + 3] = clamp(this.ca[k], 0, 1.3);
    }
    this.tex.needsUpdate = true;
    // blood flow: steady, surging on every kick (the heartbeat), faster with the bass
    this.flow += dt * (.5 + .6 * this.bassS + 2.2 * this.kickV + 1.2 * hype) * (bd ? .6 : 1);
    // uniforms
    const brT = (bd ? .6 : 1) * (.8 + .3 * this.e) + .35 * hype;
    this.br += (brT - this.br) * g(.3);
    U.uT.value = now; U.uBright.value = this.br; U.uLit.value = (.45 + .2 * this.e) * (bd ? .7 : 1) + .12 * hype;
    U.uHat.value = clamp(this.hatS * 1.3); U.uBass.value = clamp(this.bassS); U.uFlow.value = this.flow; U.uKick.value = this.kickV;
    U.uPW.value = 5 + 4 * this.e;
    U.uC0.value.setRGB(...D.pal.at(.1 + now * .008, now, L)); U.uC1.value.setRGB(...D.pal.at(.55 + now * .008, now, L)); U.uC2.value.setRGB(...D.pal.at(.8 + now * .008, now, L));
    U.uTint.value = .5;
    const z = this.pz;
    if (z && z.on) {
      U.uPc.value.fromArray(z.c); U.uSuck.value = z.suck; U.uTwist.value = z.twist;
      U.uBreath.value = z.hist ? clamp(z.hist[z.idx] * z.gain * 4, -1, 1.5) : 0;
    } else { U.uSuck.value = 0; U.uTwist.value = 0; U.uBreath.value = 0; }
    // camera
    if (mode === 0) this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 21, el: [.14, .28], lens: 17, roll: .45, R: 9 };
    else if (mode === 1) this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 9, el: [.1, .45], lens: 14, roll: .6, R: 7 };
    else if (mode === 2) this.stage = { kind: 'orbit', target: [...P[0]], dist: 6, el: [.2, .4], lens: 15, roll: .5, R: 4 };
    else this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 30, el: [.3, .3], lens: 20, roll: .35, R: 12 };
  }
}

export const WORLDS_NEURONS = [Neurons];
