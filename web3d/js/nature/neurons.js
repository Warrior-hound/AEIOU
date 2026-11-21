// AEIOU 3D - nature worlds: NEURONS. A dense 3D network of glowing neurons firing with the music (the camera flies
// through it like every other world: orbits, FPV drone, dives into the tangle).
//
// The network is built once (CPU): ~420 neurons in a brain-shaped ellipsoid, each a soma with a branching dendrite tree
// (apical + basal dendrites, 3 levels) and 2-3 axons that curve to neighbouring neurons (a hub "pyramidal" neuron at the
// centre sends 14). Every fiber vertex knows its neuron and its distance from the soma.
// The firing is a real little spiking simulation (CPU, per frame): a neuron that fires sends an action potential down
// each axon (it arrives after length / conduction speed), the arrival raises the target's membrane potential, and if it
// crosses threshold that neuron fires too (refractory 0.9 s) -> cascades / avalanches. Each neuron's last two spike
// times + amplitude + potential live in a float texture; the GPU draws the spikes as bright pulses racing outward along
// the dendrites and down the axons (per pixel), the soma flashes, the glitter beads along the fibers sparkle.
// Music: kick = a cluster of neurons fires at the wandering focus of attention / spectrum = one band per height layer
//        (bass at the bottom, highs on top) - each band onset fires a neuron in its layer / snare = scattered spikes /
//        hats = glitter + tiny spikes / energy + build = excitability (bigger cascades), the focus spins faster /
//        drop = a firing WAVE sweeping the whole brain from the focus, then avalanches / breakdown = sparse, dim /
//        vacuum = the network is sucked in and twisted, pressure = it breathes out.
// Variants (camera): 0 NETWORK (orbit inside the edge of the tangle) / 1 DEEP (deep inside) / 2 HUB (close round the
//           giant pyramidal neuron) / 3 BRAIN (wider: the whole network).
import * as THREE from 'three';
import { TAU, clamp, gauss } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';

const Q = new URLSearchParams(location.search);
const LO = Q.has('nlo');                               // test hook: ?nlo = small network (software renderers)
const NV = Q.get('nv');                                // test hook: ?nv=2 forces a variant
const NN = LO ? 120 : 420;                             // neurons
const TW = 64, TH = Math.ceil(NN / TW);                // spike texture
const STEP = .36, V = 6.5, REF = .9, TAU_M = .5;       // fiber step, conduction speed (units/s), refractory s, membrane s
const RX = 26, RY = 20, RZ = 16;                       // brain ellipsoid
const NBOKEH = LO ? 300 : 2600;

const COMMON = /* glsl */`
  uniform float uT, uV, uPW, uMaster, uBright, uBase, uHat, uSuck, uTwist, uBreath, uTint, uPx;
  uniform vec3 uPc, uC0, uC1;
  uniform sampler2D uFire;
  #define PI2 6.2831853
  vec4 fireOf(float id) { int i = int(id + .5); return texelFetch(uFire, ivec2(i % ${TW}, i / ${TW}), 0); }
  vec3 warp(vec3 p) {                         // slow organic sway + the air pressure (breathe out / sucked in + twisted)
    p += .16 * sin(uT * vec3(.31, .27, .23) + p.yzx * .21);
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
      p += F.z * .22 * step(x, 0.) * exp(x * 1.1) * exp(-e * 1.2);      // glowing wake behind the spike
      p += F.z * .9 * exp(-d * 1.3) * exp(-e * 4.);                    // the soma's own burst
    }
    e = uT - F.y;
    if (e >= 0. && e < 9.) { float x = d - e * uV; p += .8 * F.z * exp(-x * x * uPW) * exp(-e * .3); }
    return p;
  }
  vec3 fiberCol(float k) { return mix(vec3(.05, .55, 1.), uC0, uTint) * (1. - k) + mix(vec3(.45, 1., 1.), uC1, uTint * .5) * k; }
  float distFade(float dist) { return smoothstep(.08, .9, dist) * mix(1., .22, smoothstep(18., 60., dist)); }
`;

// thin 1-px fibers (every dendrite + axon segment)
const LINE_V = /* glsl */`${COMMON}
  attribute vec4 aI;                          // id, distance from soma, brightness weight, random
  varying vec4 vF; varying float vD, vW, vFade;
  void main() {
    vF = fireOf(aI.x); vD = aI.y; vW = aI.z;
    vec4 w = modelMatrix * vec4(warp(position), 1.);
    vFade = distFade(length(cameraPosition - w.xyz));
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const LINE_F = /* glsl */`${COMMON}
  varying vec4 vF; varying float vD, vW, vFade;
  void main() {
    float p = pulseAt(vF, vD);
    float I = (uBase * vW + .5 * vF.w * exp(-vD * .45)) + 1.3 * p;
    gl_FragColor = vec4(fiberCol(clamp(p * .7, 0., 1.)) * I * vFade * uBright * uMaster, 1.);
  }`;

// thick trunks (primary dendrites + axons): camera-facing ribbons with a bright core, built per eye in the vertex shader
const TUBE_V = /* glsl */`${COMMON}
  attribute vec3 aA, aB; attribute vec4 aI; attribute vec3 aS;   // aI: id, dA, dB, width   aS: side, end, weight
  varying vec4 vF; varying float vD, vW, vFade, vSide;
  void main() {
    vF = fireOf(aI.x); vD = mix(aI.y, aI.z, aS.y); vW = aS.z; vSide = aS.x;
    mat4 mv = viewMatrix * modelMatrix;
    vec4 a = mv * vec4(warp(aA), 1.), b = mv * vec4(warp(aB), 1.);
    vec4 p = mix(a, b, aS.y);
    vec3 dir = b.xyz - a.xyz; dir = length(dir) > 1e-5 ? normalize(dir) : vec3(1., 0., 0.);
    vec3 n = cross(dir, normalize(p.xyz)); n = length(n) > 1e-5 ? normalize(n) : vec3(0., 1., 0.);
    p.xyz += n * aS.x * aI.w;
    vFade = distFade(-p.z);
    gl_Position = projectionMatrix * p;
  }`;
const TUBE_F = /* glsl */`${COMMON}
  varying vec4 vF; varying float vD, vW, vFade, vSide;
  void main() {
    float s2 = vSide * vSide, prof = 1. - s2, core = exp(-s2 * 7.);
    float p = pulseAt(vF, vD);
    float I = (uBase * vW * (.35 * prof + .5 * core) + .45 * vF.w * exp(-vD * .45) * prof) + p * (1.6 * core + .35 * prof);
    gl_FragColor = vec4(fiberCol(clamp(p * .6 * core, 0., 1.)) * I * vFade * uBright * uMaster, 1.);
  }`;

// glitter beads along the fibers (the sparkling dust of the photo)
const BEAD_V = /* glsl */`${COMMON}
  attribute vec4 aI;                          // id, d, random, size
  varying float vI; varying float vK;
  float h(float n) { return fract(sin(n) * 43758.5453); }
  void main() {
    vec4 F = fireOf(aI.x);
    float p = pulseAt(F, aI.y);
    vec4 mv = modelViewMatrix * vec4(warp(position), 1.);
    float tw = .55 + .45 * sin(uT * (1. + 3. * aI.z) + aI.z * 80.) + uHat * 2.2 * step(.88, h(aI.z * 917. + floor(uT * 16.)));
    vI = (uBase * 2.2 * tw + 2.2 * p + .6 * F.w) * distFade(-mv.z); vK = clamp(p, 0., 1.);
    gl_PointSize = clamp(aI.w * uPx * (1. + .8 * clamp(p, 0., 2.)) / -mv.z, 1., 40.);
    gl_Position = projectionMatrix * mv;
  }`;
const BEAD_F = /* glsl */`${COMMON}
  varying float vI; varying float vK;
  void main() { vec2 d = gl_PointCoord - .5; float r = dot(d, d); if (r > .25) discard;
    gl_FragColor = vec4(fiberCol(.4 + .6 * vK) * vI * (1. - 4. * r) * uBright * uMaster * .5, 1.); }`;

// somas: a soft halo + a hot nucleus, flash when they fire, glow with their membrane potential
const SOMA_V = /* glsl */`${COMMON}
  attribute vec4 aI;                          // id, size, random, -
  varying float vI, vF2;
  void main() {
    vec4 F = fireOf(aI.x);
    float e = uT - F.x, fl = e >= 0. && e < 4. ? F.z * exp(-e * 3.2) : 0.;
    vec4 mv = modelViewMatrix * vec4(warp(position), 1.);
    vI = (.18 + uBase * 3. + 2.8 * fl + 1.2 * F.w) * distFade(-mv.z); vF2 = clamp(fl, 0., 1.);
    gl_PointSize = clamp(aI.y * uPx * (1. + 1.4 * fl + .5 * F.w) / -mv.z, 2., 160.);
    gl_Position = projectionMatrix * mv;
  }`;
const SOMA_F = /* glsl */`${COMMON}
  varying float vI, vF2;
  void main() { vec2 d = gl_PointCoord - .5; float r2 = dot(d, d) * 4.; if (r2 > 1.) discard;
    float halo = exp(-r2 * 4.5) - exp(-4.5), core = exp(-r2 * 38.);
    vec3 c = fiberCol(.35 + .65 * vF2) * halo * .55 + mix(vec3(.7, 1., 1.), vec3(1.), vF2) * core * 1.3;
    gl_FragColor = vec4(c * vI * uBright * uMaster, 1.); }`;

// far out-of-focus neurons (bokeh), like the depth of field of the photo
const BOKEH_V = /* glsl */`${COMMON}
  attribute float aR; uniform float uBass;
  varying float vI;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position + 1.2 * sin(uT * .07 + aR * 50. + position.zxy * .05), 1.);
    vI = (.35 + .65 * aR) * (.55 + .45 * sin(uT * (.3 + aR) + aR * 40.)) * (1. + 1.2 * uBass);
    gl_PointSize = clamp((1.2 + 3.5 * aR) * uPx / -mv.z, 2., 120.);
    gl_Position = projectionMatrix * mv;
  }`;
const BOKEH_F = /* glsl */`${COMMON}
  varying float vI;
  void main() { float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard;
    float a = (1. - smoothstep(.8, 1., r)) * (.55 + .45 * smoothstep(.45, .95, r));
    gl_FragColor = vec4(fiberCol(.3) * a * vI * .035 * uBright * uMaster, 1.); }`;

const blend = { blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, toneMapped: false };
const rnd = (a, b) => a + Math.random() * (b - a);
const unit = () => { const v = [gauss(), gauss(), gauss()], l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export class Neurons extends World {
  static title = 'NEURONS'; static flavors = { psy: 1.4, techno: 1.1, peak: 1.1 }; static calm = .55;
  constructor(s) {
    super(s);
    this.build();
    const U = this.U = {
      uT: { value: 0 }, uV: { value: V }, uPW: { value: 6 }, uMaster: { value: 1 }, uBright: { value: 1 }, uBase: { value: .05 },
      uHat: { value: 0 }, uSuck: { value: 0 }, uTwist: { value: 0 }, uBreath: { value: 0 }, uTint: { value: .3 }, uPx: { value: 700 },
      uPc: { value: new THREE.Vector3() }, uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() },
      uFire: { value: this.tex }, uBass: { value: 0 },
    };
    const mat = (v, f) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: v, fragmentShader: f, ...blend });
    const add = (o) => { o.frustumCulled = false; this.group.add(o); return o; };
    add(new THREE.Points(this.gBokeh, mat(BOKEH_V, BOKEH_F)));
    add(new THREE.LineSegments(this.gLine, mat(LINE_V, LINE_F)));
    add(new THREE.Mesh(this.gTube, mat(TUBE_V, TUBE_F)));
    add(new THREE.Points(this.gBead, mat(BEAD_V, BEAD_F)));
    add(new THREE.Points(this.gSoma, mat(SOMA_V, SOMA_F)));
    // simulation state
    this.pot = new Float32Array(NN); this.ref = new Float32Array(NN).fill(-1);
    this.arr = { t: [], j: [], w: [], f: [] };        // spikes in flight (arrival time, target, weight, forced)
    this.rate = 0; this.kk = 0; this.sn = 0; this.prevSpec = new Float32Array(SPEC_N); this.focus = 0; this.focusA = 0;
    this.e = 0; this.exc = .5; this.br = 1; this.dropSeen = -999; this.hatS = 0; this.lastB = null;
  }

  // ---------------------------------------------------------------------------------------------- the network
  build() {
    // somas: brain-shaped ellipsoid (two hemispheres, a shallow fissure), some clustered "nuclei", min spacing
    const P = [], cl = Array.from({ length: 7 }, () => [rnd(-.6, .6) * RX, rnd(-.6, .6) * RY, rnd(-.5, .5) * RZ]);
    P.push([1.5, -1, .5]);                            // 0: the hub (giant pyramidal neuron)
    let tries = 0;
    while (P.length < NN && tries++ < 200000) {
      let p;
      if (Math.random() < .3) { const c = cl[(Math.random() * cl.length) | 0]; p = [c[0] + gauss() * 3.5, c[1] + gauss() * 3.5, c[2] + gauss() * 3]; }
      else p = [rnd(-1, 1) * RX, rnd(-1, 1) * RY, rnd(-1, 1) * RZ];
      if ((p[0] / RX) ** 2 + (p[1] / RY) ** 2 + (p[2] / RZ) ** 2 > 1) continue;
      if (Math.abs(p[0]) < 1.2 && p[2] > 2 && Math.random() < .8) continue;   // the fissure
      let ok = true; for (const q of P) if (dist3(p, q) < (LO ? 3 : 1.9)) { ok = false; break; }
      if (ok) P.push(p);
    }
    const n = this.n = P.length; this.P = P;
    const L = { p: [], i: [] }, T = { a: [], b: [], i: [], s: [] }, B = { p: [], i: [] };
    let maxD = 0;
    const seg = (id, a, b, dA, dB, depth, axon, wd) => {
      const wgt = axon ? .75 : [1, .8, .6][depth];
      L.p.push(...a, ...b); L.i.push(id, dA, wgt, Math.random(), id, dB, wgt, Math.random());
      if (wd > 0) for (const [sd, en] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { T.a.push(...a); T.b.push(...b); T.i.push(id, dA, dB, wd); T.s.push(sd, en, wgt); }
      if (Math.random() < .38) { const k = Math.random(), o = .05; B.p.push(a[0] + (b[0] - a[0]) * k + gauss() * o, a[1] + (b[1] - a[1]) * k + gauss() * o, a[2] + (b[2] - a[2]) * k + gauss() * o);
        B.i.push(id, dA + (dB - dA) * k, Math.random(), rnd(.03, .09)); }
      if (dB > maxD) maxD = dB;
    };
    const grow = (id, p, dir, len, depth, d0, sc) => {
      const steps = Math.max(2, Math.round(len / STEP)); let cur = p, d = d0;
      for (let k = 0; k < steps; k++) {
        const w = .3 / (1 + depth * .3);
        dir = norm3([dir[0] + gauss() * w, dir[1] + gauss() * w, dir[2] + gauss() * w]);
        const nx = [cur[0] + dir[0] * STEP, cur[1] + dir[1] * STEP, cur[2] + dir[2] * STEP];
        const wd = depth === 0 ? Math.max(.022, .075 * sc * (1 - k / steps * .7)) : 0;
        seg(id, cur, nx, d, d + STEP, depth, false, wd); cur = nx; d += STEP;
        if (depth === 0 && k === (steps >> 1) && Math.random() < .7) grow(id, cur, bend(dir, .9), len * .55, 1, d, sc);
      }
      if (depth < 2) for (let c = 0; c < 2; c++) grow(id, cur, bend(dir, .75), len * (depth ? .55 : .62), depth + 1, d, sc);
    };
    this.edges = Array.from({ length: n }, () => []);
    for (let i = 0; i < n; i++) {
      const p = P[i], hub = i === 0, sc = hub ? 2.3 : rnd(.75, 1.35);
      grow(i, p, norm3([gauss() * .25, gauss() * .25, 1]), (hub ? 9 : 4.2) * sc / (hub ? 2 : 1), 0, 0, sc);   // apical dendrite (up)
      const nb = hub ? 9 : 3 + ((Math.random() * 3) | 0);
      for (let k = 0; k < nb; k++) { const u = unit(); u[2] = u[2] * .6 - .35; grow(i, p, norm3(u), rnd(1.8, 3) * sc, 0, 0, sc); }
    }
    // axons: to 2-3 neighbours (the hub: 14, farther), curved, wiggling
    for (let i = 0; i < n; i++) {
      const hub = i === 0, cands = [];
      for (let j = 0; j < n; j++) if (j !== i) { const d = dist3(P[i], P[j]); if (d > 3 && d < (hub ? 22 : 11)) cands.push(j); }
      const k = Math.min(cands.length, hub ? 14 : 2 + (Math.random() < .5 ? 1 : 0));
      for (let c = 0; c < k; c++) {
        const j = cands.splice((Math.random() * cands.length) | 0, 1)[0], a = P[i], u = unit();
        const b = [P[j][0] + u[0] * 1.1, P[j][1] + u[1] * 1.1, P[j][2] + u[2] * 1.1];
        const Ld = dist3(a, b), m = unit(), ctl = [(a[0] + b[0]) / 2 + m[0] * Ld * .3, (a[1] + b[1]) / 2 + m[1] * Ld * .3, (a[2] + b[2]) / 2 + m[2] * Ld * .3];
        const steps = Math.ceil(Ld / STEP * 1.15), ph = Math.random() * TAU;
        let prev = a, d = 0;
        for (let s = 1; s <= steps; s++) {
          const t = s / steps, it = 1 - t, wig = .18 * Math.sin(t * 9 + ph) * Math.sin(Math.PI * t);
          const q = [it * it * a[0] + 2 * it * t * ctl[0] + t * t * b[0] + wig * m[1], it * it * a[1] + 2 * it * t * ctl[1] + t * t * b[1] + wig * m[2], it * it * a[2] + 2 * it * t * ctl[2] + t * t * b[2] + wig * m[0]];
          const dl = dist3(prev, q);
          seg(i, prev, q, d, d + dl, 0, true, (hub ? .05 : .03) * (1 - .5 * t)); prev = q; d += dl;
        }
        this.edges[i].push({ j, delay: d / V, w: rnd(.55, 1.05) });
      }
    }
    // geometry
    this.gLine = new THREE.BufferGeometry();
    this.gLine.setAttribute('position', new THREE.Float32BufferAttribute(L.p, 3)); this.gLine.setAttribute('aI', new THREE.Float32BufferAttribute(L.i, 4));
    const nq = T.a.length / 12, idx = new Uint32Array(nq * 6);
    for (let q = 0; q < nq; q++) { const o = q * 4; idx.set([o, o + 1, o + 2, o + 1, o + 3, o + 2], q * 6); }
    this.gTube = new THREE.BufferGeometry();
    this.gTube.setAttribute('position', new THREE.Float32BufferAttribute(T.a, 3));   // (unused by the shader, needed by three)
    this.gTube.setAttribute('aA', new THREE.Float32BufferAttribute(T.a, 3)); this.gTube.setAttribute('aB', new THREE.Float32BufferAttribute(T.b, 3));
    this.gTube.setAttribute('aI', new THREE.Float32BufferAttribute(T.i, 4)); this.gTube.setAttribute('aS', new THREE.Float32BufferAttribute(T.s, 3));
    this.gTube.setIndex(new THREE.BufferAttribute(idx, 1));
    this.gBead = new THREE.BufferGeometry();
    this.gBead.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); this.gBead.setAttribute('aI', new THREE.Float32BufferAttribute(B.i, 4));
    const sp = [], si = [];
    for (let i = 0; i < n; i++) { sp.push(...P[i]); si.push(i, i === 0 ? .9 : rnd(.32, .5), Math.random(), 0); }
    this.gSoma = new THREE.BufferGeometry();
    this.gSoma.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); this.gSoma.setAttribute('aI', new THREE.Float32BufferAttribute(si, 4));
    const bp = new Float32Array(NBOKEH * 3), br = new Float32Array(NBOKEH);
    for (let i = 0; i < NBOKEH; i++) { const u = unit(), R = rnd(32, 58); bp.set([u[0] * R * 1.1, u[1] * R, u[2] * R * .8], i * 3); br[i] = Math.random(); }
    this.gBokeh = new THREE.BufferGeometry();
    this.gBokeh.setAttribute('position', new THREE.BufferAttribute(bp, 3)); this.gBokeh.setAttribute('aR', new THREE.BufferAttribute(br, 1));
    // spike texture: x = last spike time, y = previous, z = amplitude, w = membrane potential
    this.fire = new Float32Array(TW * TH * 4);
    for (let i = 0; i < TW * TH; i++) { this.fire[i * 4] = -1e4; this.fire[i * 4 + 1] = -1e4; }
    this.tex = new THREE.DataTexture(this.fire, TW, TH, THREE.RGBAFormat, THREE.FloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.needsUpdate = true;
    // music maps: spectrum band per height layer (bass at the bottom), nearest neighbours for the kick clusters
    const byZ = [...Array(n).keys()].sort((a, b) => P[a][2] - P[b][2]);
    this.bands = Array.from({ length: SPEC_N }, () => []);
    byZ.forEach((id, r) => this.bands[Math.min(SPEC_N - 1, Math.floor(r / n * SPEC_N))].push(id));
    this.near = P.map((p, i) => [...Array(n).keys()].filter((j) => j !== i).sort((a, b) => dist3(p, P[a]) - dist3(p, P[b])).slice(0, 6));
    this.stats = { neurons: n, fibers: L.p.length / 6, tubes: nq, beads: B.p.length / 3, axons: this.edges.reduce((s, e) => s + e.length, 0) };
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
    this.e += (F.energy - this.e) * g(.4); this.hatS += (F.hat_env - this.hatS) * g(.05);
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
    // kick: a cluster fires at the focus
    if (F.kick_env > .55 && this.kk <= .55 && (!bd || Math.random() < .5)) {
      const a = (.6 + .6 * clamp(F.kick_env)) * (bd ? .6 : 1), c = this.focus;
      this.spike(c, now, a * 1.2); const m = 2 + Math.round(3 * this.e);
      for (let k = 0; k < m; k++) this.send(now + .03 + k * .02, this.near[c][k], a, true);
    }
    this.kk = F.kick_env;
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
    // drop: a firing wave sweeps the whole brain from the focus
    if (lastDrop > this.dropSeen && ed >= 0 && ed < 1) {
      this.dropSeen = lastDrop; const c = P[this.focus];
      for (let i = 0; i < n; i++) this.send(now + dist3(P[i], c) / 11, i, 1.35, true);
    }
    // breakdown fallback / quiet: keep a little life going
    if (Math.random() < dt * (bd ? .6 : 1.5)) this.spike((Math.random() * n) | 0, now, .45);
    this.deliver(now, dt, budget);
    for (let i = 0; i < n; i++) this.fire[i * 4 + 3] = clamp(this.pot[i]);
    this.tex.needsUpdate = true;
    // uniforms
    const brT = (bd ? .55 : 1) * (.75 + .35 * this.e) + .5 * hype;
    this.br += (brT - this.br) * g(.3);
    U.uT.value = now; U.uBright.value = this.br; U.uBase.value = (.045 + .05 * this.e) * (bd ? .7 : 1) + .03 * hype;
    U.uHat.value = clamp(this.hatS * 1.3); U.uBass.value = clamp(F.bass || 0);
    U.uPW.value = 5 + 4 * this.e;
    U.uC0.value.setRGB(...D.pal.at(.1 + now * .008, now, L)); U.uC1.value.setRGB(...D.pal.at(.55 + now * .008, now, L));
    U.uTint.value = .18;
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
function norm3(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
function bend(dir, amt) { const u = unit(); return norm3([dir[0] + u[0] * amt, dir[1] + u[1] * amt, dir[2] + u[2] * amt]); }

export const WORLDS_NEURONS = [Neurons];
