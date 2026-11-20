// AEIOU 3D - nature worlds: AURORA (northern lights all around the viewer).
// Everything that moves is on the GPU: the curtains are a dense ribbon mesh (striated rays drawn per pixel) PLUS a forest of
// fine 1-px ray lines hanging from the same folding paths, both animated in the vertex shader from uniforms
// (beat clock phase, kick pulses, smoothed spectrum, build -> corona swirl, drop -> substorm). A dark mirror lake reflects
// the ribbons; a snowy mountain ridge, lake ripple rings (thick neon lines) and a star dome give scale.
// Music: travelling fold waves locked to the beat clock / kick = a bright pulse racing along each curtain + lake ripple /
//        curtain height = the spectrum (each curtain is a living spectrum analyser) / hats = ray flicker + stars twinkle /
//        build = brighter + rays swirl into a corona overhead / drop = substorm (brightness explosion, fast motion, pink
//        lower fringe) / breakdown = faint slow drifting veils.
// Variants: 0 GREAT CURTAIN (one huge folded curtain + a faint far one), 1 ARCS (5 parallel bowed arcs across the sky),
//           2 CORONA (spiral curtains overhead, the camera lies beneath looking up), 3 RING (curtains all around you).
import * as THREE from 'three';
import { TAU, clamp, mod } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';

const NC = 6;            // curtain slots (unused ones collapse in the shader)
const LO = new URLSearchParams(location.search).has('alo');   // test hook: ?alo = low-res (software renderers)
const NU = LO ? 300 : 900, NV = LO ? 20 : 40; // ribbon grid per curtain
const RAYS = LO ? 1500 : 9000, RSEG = 6;   // ray lines per curtain, segments per ray
const NSTAR = 7000;
const LAKE = 0;
const AV = new URLSearchParams(location.search).get('av');   // test hook: ?av=2 forces a variant

const COMMON = /* glsl */`
  uniform float uT, uPh, uB, uMode, uCount, uCorona, uSub, uHat, uEnergy, uMaster, uMirror, uBright, uSpin, uBeatAmp, uShim, uTint;
  uniform float uSpec[${SPEC_N}];
  uniform vec4 uKickB, uKickA;
  uniform vec3 uC0, uC1, uC2;
  #define PI2 6.2831853
  float hsh(float n) {
    uint x = uint(int(n) + 1000000) * 747796405u + 2891336453u;
    x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u; x = (x >> 22u) ^ x;
    return float(x) / 4294967295.0;
  }
  vec2 basePath(float c, float u) {
    if (uMode < .5) {
      if (c < .5) return vec2((u - .5) * 54., 6.5 * sin(u * 5. + .4) - 1.5);
      return vec2((u - .5) * 44., 11. + 3.5 * sin(u * 4. + 2.));
    } else if (uMode < 1.5) {
      float x = (u - .5) * 52.;
      return vec2(x, -13. + c * 6.5 + 2.2 * sin(u * 3. + c * 1.7) - x * x / 110.);
    } else if (uMode < 2.5) {
      float th = c / uCount * PI2 + u * 2.4 + uSpin * .5, r = 2.5 + u * 22.;
      return r * vec2(cos(th), sin(th));
    }
    float th = u * PI2, r = 13.5 + c * 4.5 + 1.8 * sin(3. * th + c * 2.);
    return r * vec2(cos(th), sin(th));
  }
  // per curtain: x = bottom z, y = height, z = fold amplitude, w = brightness
  vec4 curtainInfo(float c) {
    if (uMode < .5) return c < .5 ? vec4(3., 15., 3.0, 1.) : vec4(5.5, 10., 2.2, .55);
    if (uMode < 1.5) return vec4(3. + c * .9, 9. + 1.5 * mod(c * 3., 4.), 1.6, .8 - .06 * c);
    if (uMode < 2.5) return vec4(10. + c * .4, 8.5, 1.3, .8);
    return vec4(2.5 + c * .8, 13. - c * 1.5, 2.0, 1. - .2 * c);
  }
  float specAt(float x) {   // x in bins, linear interpolation
    x = clamp(x, 0., ${SPEC_N - 1}.); int i = int(floor(x)); int j = min(i + 1, ${SPEC_N - 1});
    return mix(uSpec[i], uSpec[j], fract(x));
  }
  float binOf(float c, float u) {
    if (uMode > 2.5) return abs(fract(u * 2.) - .5) * 2. * 44. + c * 1.5;   // periodic round the ring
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
  // -> world position; also outputs fold normal (xy) and height scale
  vec3 auroraPos(vec3 P, float jit, out vec2 nrm, out float pulse) {
    float u = P.x, v = P.y, c = P.z;
    vec4 ci = curtainInfo(c);
    vec2 b0 = basePath(c, u), b1 = basePath(c, u + .0015);
    vec2 tg = normalize(b1 - b0); nrm = vec2(-tg.y, tg.x);
    float f = foldOf(c, u, v, ci.z);
    pulse = pulseAt(c, u);
    float s = specAt(binOf(c, u));
    float H = ci.y * (.38 + .95 * s + .22 * uEnergy + .12 * pulse) * (1. + .3 * uCorona + .25 * uSub);
    vec2 xy = b0 + nrm * (f + jit);
    float zb = ci.x + .5 * sin(PI2 * 2. * u + uPh * .2 + c);
    // corona: rays swirl round the zenith and lean in toward it
    float a = uCorona * (.25 + 1.3 * v) + (uMode > 1.5 && uMode < 2.5 ? 0. : uSpin);
    float ca = cos(a), sa = sin(a);
    xy = vec2(ca * xy.x - sa * xy.y, sa * xy.x + ca * xy.y) * (1. - .32 * uCorona * v);
    vec3 p = vec3(xy, zb + v * H);
    if (uMirror > .5) { p.z = 2. * ${LAKE.toFixed(1)} - p.z; p.xy += .18 * vec2(sin(p.y * 1.7 + uT * 1.3), cos(p.x * 1.3 + uT)); }
    return p;
  }
  vec3 auroraCol(float v, float u) {
    vec3 g = mix(vec3(.08, 1., .32), uC0, uTint), m = mix(vec3(1., .12, .7), uC1, uTint), vi = mix(vec3(.45, .12, 1.), uC2, uTint);
    vec3 col = mix(g, m, smoothstep(.22, .62, v));
    col = mix(col, vi, smoothstep(.6, .97, v));
    col += m * (1. - smoothstep(0., .07, v)) * (.25 + 1.2 * uSub);   // pink lower fringe (substorm)
    return col;
  }
`;

const RIB_V = /* glsl */`
  ${COMMON}
  varying vec3 vP; varying float vNdv, vPulse, vFade, vInfoW;
  void main() {
    vec2 n; float pulse; vP = position;
    if (position.z >= uCount) { gl_Position = vec4(2., 2., 2., 1.); return; }
    vec3 p = auroraPos(position, 0., n, pulse);
    vec4 w = modelMatrix * vec4(p, 1.);
    vec3 vd = cameraPosition - w.xyz; float dist = length(vd);
    vNdv = abs(dot(vec3(n, 0.), vd / dist)); vPulse = pulse; vFade = smoothstep(.4, 4.5, dist);
    vInfoW = curtainInfo(position.z).w;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const RIB_F = /* glsl */`
  ${COMMON}
  varying vec3 vP; varying float vNdv, vPulse, vFade, vInfoW;
  float vn(float x, float P) { float i = floor(x), f = fract(x); return mix(hsh(mod(i, P)), hsh(mod(i + 1., P)), f * f * (3. - 2. * f)); }
  void main() {
    float u = vP.x, v = vP.y, c = vP.z;
    float x = u * 1400. + c * 977. + uShim;
    float st = .5 * vn(x, 1400.) + .32 * vn(x * .27 + 31., 378.) + .25 * vn(x * .06 + 7., 84.);
    st = pow(st, 2.6) * 2.6;
    float w = fwidth(x); st = mix(st, .55, clamp(w * .7 - .15, 0., 1.));     // distant: average instead of aliasing
    float cell = floor(x * .27);
    float top = .55 + .45 * hsh(mod(cell, 378.) + c * 5000.);                 // each ray its own length
    float flick = 1. + uHat * (1.6 * hsh(mod(cell, 378.) * 3. + floor(uT * 22.)) - .7);
    float prof = smoothstep(0., .045, v) * (exp(-v * 2.4) * .95 + .22) * (1. - smoothstep(top * .75, top, v));
    float fold = clamp(.28 / (.28 + vNdv), .35, .95);
    float I = prof * (st * flick + .12) * fold * (1. + 2.2 * vPulse) * vInfoW * vFade;
    vec3 col = auroraCol(v, u) + vec3(.6, .9, .7) * vPulse * .35;
    float k = uBright * uMaster * (uMirror > .5 ? .2 * (1. - smoothstep(.0, .6, v)) + .05 : 1.);
    gl_FragColor = vec4(col * I * k * .24, 1.);
  }`;

const RAY_V = /* glsl */`
  ${COMMON}
  attribute float aR;
  varying float vV, vI, vU;
  void main() {
    if (position.z >= uCount) { gl_Position = vec4(2., 2., 2., 1.); return; }
    float top = .45 + .55 * fract(aR * 7.31);
    vec3 P = vec3(position.x, position.y * top, position.z);
    vec2 n; float pulse;
    vec3 p = auroraPos(P, (fract(aR * 13.7) - .5) * .9, n, pulse);
    vec4 w = modelMatrix * vec4(p, 1.);
    vec3 vd = cameraPosition - w.xyz; float dist = length(vd);
    float edge = mix(.35, 1., abs(dot(vec3(n, 0.), vd / dist)));
    float fl = 1. + uHat * (1.8 * hsh(aR * 100000. + floor(uT * 24.)) - .8);
    float prof = smoothstep(0., .04, P.y) * (exp(-P.y * 2.) * .8 + .25) * (1. - smoothstep(.7, 1., position.y));
    vV = P.y; vU = position.x;
    vI = prof * fl * pow(fract(aR * 3.77), 2.5) * (1. + 2.5 * pulse) * curtainInfo(position.z).w * smoothstep(.3, 3.5, dist) * edge;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const RAY_F = /* glsl */`
  ${COMMON}
  varying float vV, vI, vU;
  void main() { gl_FragColor = vec4(auroraCol(vV, vU) * vI * uBright * uMaster * .2, 1.); }`;

const STAR_V = /* glsl */`
  uniform float uT, uHat, uMaster, uSize; attribute float aR; varying float vI;
  float h(float n) { return fract(sin(n) * 43758.5453); }
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.);
    float tw = .55 + .45 * sin(uT * (1.5 + 3. * aR) + aR * 60.) + uHat * 1.2 * step(.85, h(aR * 911. + floor(uT * 12.)));
    vI = (.25 + .75 * aR * aR) * tw * uMaster;
    gl_PointSize = uSize * (.6 + 1.6 * aR) * 60. / -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const STAR_F = /* glsl */`
  uniform vec3 uCol; varying float vI;
  void main() { vec2 d = gl_PointCoord - .5; float r = dot(d, d); if (r > .25) discard; gl_FragColor = vec4(uCol * vI * (1. - 4. * r), 1.); }`;

const blend = { blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, toneMapped: false };

export class Aurora extends World {
  static title = 'AURORA'; static flavors = { psy: 1.3, techno: .8, peak: 1 }; static calm = .7;
  constructor(s) {
    super(s);
    const U = this.U = {
      uT: { value: 0 }, uPh: { value: 0 }, uB: { value: 0 }, uMode: { value: 0 }, uCount: { value: 2 }, uCorona: { value: 0 },
      uSub: { value: 0 }, uHat: { value: 0 }, uEnergy: { value: 0 }, uMaster: { value: 1 }, uBright: { value: 1 }, uSpin: { value: 0 },
      uBeatAmp: { value: 0 }, uShim: { value: 0 }, uTint: { value: .4 }, uSpec: { value: new Float32Array(SPEC_N) },
      uKickB: { value: new THREE.Vector4(-99, -99, -99, -99) }, uKickA: { value: new THREE.Vector4() },
      uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() },
    };
    // ribbons: NC curtains x (NU x NV) grid
    const rp = new Float32Array(NC * NU * NV * 3), idx = new Uint32Array(NC * (NU - 1) * (NV - 1) * 6);
    let o = 0, q = 0;
    for (let c = 0; c < NC; c++) {
      const b = c * NU * NV;
      for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const v = j / (NV - 1); rp[o++] = i / (NU - 1); rp[o++] = v * v * .35 + v * .65; rp[o++] = c; }
      for (let j = 0; j < NV - 1; j++) for (let i = 0; i < NU - 1; i++) {
        const a = b + j * NU + i; idx[q++] = a; idx[q++] = a + 1; idx[q++] = a + NU; idx[q++] = a + 1; idx[q++] = a + NU + 1; idx[q++] = a + NU;
      }
    }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setIndex(new THREE.BufferAttribute(idx, 1));
    const ribMat = (mirror) => new THREE.ShaderMaterial({ uniforms: { ...U, uMirror: { value: mirror } }, vertexShader: RIB_V, fragmentShader: RIB_F, side: THREE.DoubleSide, ...blend });
    this.ribMats = [ribMat(0), ribMat(1)];
    for (const m of this.ribMats) { const mesh = new THREE.Mesh(rg, m); mesh.frustumCulled = false; this.group.add(mesh); }
    // rays: NC x RAYS vertical lines, RSEG segments each
    const nr = NC * RAYS, ap = new Float32Array(nr * RSEG * 2 * 3), ar = new Float32Array(nr * RSEG * 2);
    o = 0; q = 0;
    for (let c = 0; c < NC; c++) for (let r = 0; r < RAYS; r++) {
      const u = Math.random(), rnd = Math.random();
      for (let k = 0; k < RSEG; k++) for (const kk of [k, k + 1]) { ap[o++] = u; ap[o++] = kk / RSEG; ap[o++] = c; ar[q++] = rnd; }
    }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(ap, 3)); lg.setAttribute('aR', new THREE.BufferAttribute(ar, 1));
    this.rayMat = new THREE.ShaderMaterial({ uniforms: { ...U, uMirror: { value: 0 } }, vertexShader: RAY_V, fragmentShader: RAY_F, ...blend });
    const rays = new THREE.LineSegments(lg, this.rayMat); rays.frustumCulled = false; this.group.add(rays);
    // star dome (upper hemisphere, inside the enclosure)
    const sp = new Float32Array(NSTAR * 3), sr = new Float32Array(NSTAR);
    for (let i = 0; i < NSTAR; i++) {
      const a = Math.random() * TAU, z = Math.random() ** .7, rr = Math.sqrt(1 - z * z), R = 31 + Math.random() * 3;
      sp[i * 3] = Math.cos(a) * rr * R; sp[i * 3 + 1] = Math.sin(a) * rr * R; sp[i * 3 + 2] = z * R * .9 + .5; sr[i] = Math.random();
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aR', new THREE.BufferAttribute(sr, 1));
    this.starMat = new THREE.ShaderMaterial({ uniforms: { uT: U.uT, uHat: U.uHat, uMaster: U.uMaster, uSize: { value: 1 }, uCol: { value: new THREE.Color(.8, .9, 1) } },
      vertexShader: STAR_V, fragmentShader: STAR_F, ...blend });
    const stars = new THREE.Points(sg, this.starMat); stars.frustumCulled = false; this.group.add(stars);
    // thick neon lines: mountain ridge + its reflection, lake ripple rings
    this.MN = 640; this.ridge = this.lines(2, this.MN, true, .06);
    this.rP = new Float32Array(2 * this.MN * 3); this.rC = new Float32Array(2 * this.MN * 4);
    this.ridgeH = new Float32Array(this.MN);
    for (let i = 0; i < this.MN; i++) {
      const t = i / this.MN; let h = 0;
      for (const [f, a] of [[3, 1.6], [7, 1.1], [13, .7], [29, .4], [61, .22], [113, .12]]) h += a * Math.sin(TAU * f * t + Math.sin(f * 1.7) * 4 + f);
      this.ridgeH[i] = Math.max(.2, 1.6 + h * 1.2);
    }
    this.RK = 10; this.RN = 160; this.rings = this.lines(this.RK, this.RN, true, .035);
    this.gP = new Float32Array(this.RK * this.RN * 3); this.gC = new Float32Array(this.RK * this.RN * 4);
    this.ringS = Array.from({ length: this.RK }, () => ({ B: -99, x: 0, y: 0, a: 0 })); this.ringI = 0;
    // smoothed music
    this.spec = new Float32Array(SPEC_N); this.e = 0; this.hat = 0; this.cor = 0; this.br = 1; this.kk = 0; this.ki = 0; this.lastKick = -99;
    this.prevB = null; this.ph = 0; this.shim = 0; this.spin = 0; this.subS = 0;
  }
  setMaster(m) { super.setMaster(m); this.U.uMaster.value = m; }
  update(F, D, now) {
    const U = this.U, B = D.B, dt = clamp(D.dt || 1 / 60, 0, .1), L = D.pal.list(now), mode = AV !== null ? +AV % 4 : this.variant % 4;
    const g = (tau) => 1 - Math.exp(-dt / tau), bd = F.state === 'breakdown';
    const dB = this.prevB === null ? 0 : clamp(B - this.prevB, 0, 1); this.prevB = B;
    // substorm after a drop
    const lastDrop = D.CH ? D.CH.lastDropB : -999, ed = B - lastDrop;
    const sub = Math.max(ed >= 0 && ed < 24 ? Math.exp(-ed / 6) : 0, F.state === 'drop' ? .45 : 0);
    this.subS += (sub - this.subS) * g(.12);
    this.e += (F.energy - this.e) * g(.4); this.hat += (F.hat_env - this.hat) * g(.05);
    for (let i = 0; i < SPEC_N; i++) { const t = clamp(F.spectrum[i] * (1.1 + i / 30)); this.spec[i] += (t - this.spec[i]) * g(t > this.spec[i] ? .06 : .35); }
    // kicks -> pulses (4 slots) + a lake ripple ring
    if (F.kick_env > .55 && this.kk <= .55 && B - this.lastKick > .3) {
      this.lastKick = B; const s = this.ki++ % 4, a = clamp(F.kick_env) * (.6 + .6 * this.e) * (bd ? .5 : 1);
      U.uKickB.value.setComponent(s, B); U.uKickA.value.setComponent(s, a);
      const r = this.ringS[this.ringI++ % this.RK], ang = Math.random() * TAU, rad = 4 + Math.random() * 14;
      r.B = B; r.x = Math.cos(ang) * rad; r.y = Math.sin(ang) * rad; r.a = a;
    }
    this.kk = F.kick_env;
    // build -> corona, motion speed, brightness
    const cT = clamp((F.state === 'build' ? .4 + .8 * F.build : .15 * F.build) + .5 * this.subS + (mode === 2 ? .25 : 0));
    this.cor += (cT - this.cor) * g(.8);
    const speed = (bd ? .3 : 1) * (.45 + .55 * this.e + 3.2 * this.subS);
    this.ph += dB * TAU * .25 * speed; this.shim += dt * (6 + 40 * this.hat + 60 * this.subS) * (bd ? .3 : 1);
    this.spin += dt * (.015 + .12 * this.subS + .05 * this.cor) * (bd ? .4 : 1);
    const brT = (bd ? .45 : 1) * (.45 + .5 * this.e + .35 * (F.state === 'build' ? F.build : 0)) + 1.6 * this.subS;
    this.br += (brT - this.br) * g(.25);
    U.uT.value = now; U.uB.value = B; U.uPh.value = this.ph; U.uShim.value = this.shim; U.uSpin.value = this.spin;
    U.uMode.value = mode; U.uCount.value = [2, 5, 6, 3][mode]; U.uCorona.value = this.cor; U.uSub.value = this.subS;
    U.uHat.value = clamp(this.hat * 1.2); U.uEnergy.value = this.e; U.uBright.value = this.br;
    U.uBeatAmp.value = (bd ? .3 : 1) * (.4 + .8 * this.e) * (1 - .6 * (B % 1));
    U.uSpec.value.set(this.spec);
    U.uC0.value.setRGB(...D.pal.at(.0 + now * .01, now, L)); U.uC1.value.setRGB(...D.pal.at(.4 + now * .01, now, L)); U.uC2.value.setRGB(...D.pal.at(.75 + now * .01, now, L));
    U.uTint.value = .3;
    this.starMat.uniforms.uCol.value.setRGB(...D.pal.at(.6, now, L)).lerp(new THREE.Color(1, 1, 1), .6);
    // mountains (snowy ridge) + reflection
    const MN = this.MN, Rm = 30.5, rc = D.pal.at(.55 + now * .01, now, L), rg = .12 + .1 * this.e + .25 * this.subS;
    for (let i = 0; i < MN; i++) {
      const a = i / MN * TAU, x = Math.cos(a) * Rm, y = Math.sin(a) * Rm, h = this.ridgeH[i];
      for (let m = 0; m < 2; m++) {
        const o = m * MN + i, z = m ? LAKE - h * .9 : LAKE + h;
        this.rP[o * 3] = x; this.rP[o * 3 + 1] = y; this.rP[o * 3 + 2] = z;
        const w = .6 + .4 * Math.min(1, h / 3);
        this.rC[o * 4] = rc[0] * .5 + w * .5; this.rC[o * 4 + 1] = rc[1] * .5 + w * .5; this.rC[o * 4 + 2] = rc[2] * .5 + w * .5;
        this.rC[o * 4 + 3] = rg * (m ? .3 : 1);
      }
    }
    this.ridge.push(this.rP, this.rC);
    // lake ripple rings from the kicks
    const gc = D.pal.at(.1 + now * .01, now, L);
    for (let k = 0; k < this.RK; k++) {
      const r = this.ringS[k], e = B - r.B, on = e >= 0 && e < 6, rad = .3 + e * (2.2 + 2 * this.subS), gl = on ? r.a * .9 * Math.exp(-e * .7) : 0;
      for (let i = 0; i < this.RN; i++) {
        const a = i / this.RN * TAU, o = k * this.RN + i;
        this.gP[o * 3] = r.x + Math.cos(a) * rad; this.gP[o * 3 + 1] = r.y + Math.sin(a) * rad * .999; this.gP[o * 3 + 2] = LAKE + .02;
        this.gC[o * 4] = gc[0]; this.gC[o * 4 + 1] = gc[1]; this.gC[o * 4 + 2] = gc[2]; this.gC[o * 4 + 3] = gl;
      }
    }
    this.rings.push(this.gP, this.gC);
    // camera
    if (mode === 0) this.stage = { kind: 'orbit', target: [0, 0, 8], dist: 26, el: [.12, .18], lens: 20, roll: .3, R: 11 };
    else if (mode === 1) this.stage = { kind: 'orbit', target: [0, 0, 7], dist: 24, el: [.22, .2], lens: 18, roll: .3, R: 12 };
    else if (mode === 2) this.stage = { kind: 'orbit', target: [0, 0, 13], dist: 12, el: [-.95, .25], lens: 13, roll: .8, R: 8 };
    else this.stage = { kind: 'orbit', target: [0, 0, 6], dist: 6.5, el: [.08, .15], lens: 15, roll: .4, R: 12 };
  }
}

export const WORLDS_AURORA = [Aurora];
