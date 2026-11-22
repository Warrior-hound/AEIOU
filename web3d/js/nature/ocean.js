// AEIOU 3D - the OCEAN around the SEA NETTLE world, in high definition: deep water glowing from the surface above (a rippling
// Snell's window), sun shafts, a sandy seafloor (dunes, ripple-shaded sand, moving caustics, glints) with rocks, brain and
// staghorn coral, sea fans, sea grass, anemones and starfish; a kelp forest (stipes, gas bladders, broad ruffled blades);
// schools of fish (smooth 3D bodies: silvery sardines + dark lanternfish with photophores, curved fin membranes with fin
// rays, eyes, gill covers, a swimming wave running down body and tail), manta rays (a real wing surface, cephalic fins,
// gill slits, whip tail), blue-spotted sting rays gliding over the sand, comb jellies (translucent bodies with 8 rows of
// iridescent beating combs, some with tentacles) and bubbles. Everything is instanced and animated by the GPU from a few
// uniforms per frame (the CPU only integrates a handful of phases). Opaque bodies (fish, rays, kelp, rocks...) are shaded
// with emissive light + fresnel rims (they read as solid forms against the glowing water); glows are additive.
// Music:
//   fish     kick = the schools pull tight and spring out / snare = one school turns round / spectrum = the glowing lateral
//            stripe of each school (school 0 = bass ... 3 = highs: the lanternfish photophores) / hats = sparkles /
//            the tail beat is locked to the beat clock (2 strokes per beat, 1 in breakdowns) / energy + build = swim speed /
//            DROP = the schools scatter, then regroup
//   mantas   one wing beat per bar (beat clock) with a light band running out along the wings each bar, an extra flick on
//            the kick (wing edges flash), gill slits glow with the bass, faster gliding in builds
//   stingrays the disc margin ripples with the tempo, the blue spots flash on the snare
//   combs    the rainbow waves run down the comb rows with the hats and the tempo
//   light    bass + kick = sun shafts and surface glow breathe / kick = a light ring rolls out over the sand, rocks and coral
//   kelp     bass = sway, kick = light beads run up the stipes, the gas bladders light up as they pass
//   reef     sea grass + sea fans sway with the bass, grass tips sparkle with the hats, fan lattices glow with the mids,
//            coral polyps + anemone tips glow with the highs, anemones open on the kick, starfish glow on the snare,
//            DROP = anemones snap shut then bloom / bubbles: builds + drops send streams up
import * as THREE from 'three';
import { TAU, clamp } from '../util.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
const FLOOR = -24, FL = FLOOR.toFixed(1);
const duneJS = (x, y) => 1.3 * Math.sin(x * .11 + Math.sin(y * .07) * 2) + .45 * Math.sin(y * .5 + x * .2) + .25 * Math.sin(x * .9 - y * .3);

const matAdd = (U, vs, fs, defines = {}) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: LIB + vs, fragmentShader: LIB + fs, defines,
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
const matSolid = (U, vs, fs, defines = {}) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: LIB + vs, fragmentShader: LIB + fs, defines,
  side: THREE.DoubleSide, toneMapped: false });

// ---------------------------------------------------------------------------------------------- geometry building helpers
const GB = (spec) => ({ spec, a: Object.fromEntries(Object.keys(spec).map((k) => [k, []])), idx: [], n: 0 });
const V = (G, o) => { for (const k in G.spec) { const v = o[k]; if (v) G.a[k].push(...v); else for (let i = 0; i < G.spec[k]; i++) G.a[k].push(0); } return G.n++; };
// (nu+1) x (nv or nv+1) grid of fn(u, v) vertices, quads between them; wrap = the v direction closes round
function surf(G, nu, nv, fn, wrap = false) {
  const base = G.n, cols = wrap ? nv : nv + 1;
  for (let i = 0; i <= nu; i++) for (let j = 0; j < cols; j++) V(G, fn(i / nu, j / nv));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const j1 = wrap ? (j + 1) % nv : j + 1, a = base + i * cols + j, b = base + i * cols + j1, c = a + cols, d = b + cols;
    G.idx.push(a, c, b, b, c, d);
  }
  return base;
}
const fanTo = (G, c, ring, n) => { for (let j = 0; j < n; j++) G.idx.push(c, ring + j, ring + (j + 1) % n); };
function toGeo(G, normals = false) {
  const g = new THREE.BufferGeometry();
  for (const k in G.spec) g.setAttribute(k, new THREE.Float32BufferAttribute(G.a[k], G.spec[k]));
  g.setIndex(G.idx); if (normals) g.computeVertexNormals();
  return g;
}
function inst(g, n, attrs) {
  const ig = new THREE.InstancedBufferGeometry(); ig.index = g.index;
  for (const k in g.attributes) ig.setAttribute(k, g.attributes[k]);
  for (const [k, arr, sz] of attrs) ig.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(arr), sz));
  ig.instanceCount = n; return ig;
}
// tiny 3D value noise (CPU, for the rock shapes)
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), sz = fz * fz * (3 - 2 * fz), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h3(X, Y, Z), h3(X + 1, Y, Z), sx), L(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), sx), sy),
    L(L(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), sx), L(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), sx), sy), sz);
}
const fbm3 = (x, y, z) => noise3(x, y, z) * .55 + noise3(x * 2.1, y * 2.1, z * 2.1) * .28 + noise3(x * 4.3, y * 4.3, z * 4.3) * .17;

// ---------------------------------------------------------------------------------------------- GLSL shared by all
const LIB = /* glsl */`
  uniform float uT, uMaster, uBright; uniform vec3 uC1, uC2, uC3;
  float h11(float n) { return fract(sin(n) * 43758.5453); }
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float dune(vec2 p) { return 1.3 * sin(p.x * .11 + sin(p.y * .07) * 2.) + .45 * sin(p.y * .5 + p.x * .2) + .25 * sin(p.x * .9 - p.y * .3); }
  // the open water seen in direction d (also the fog colour): lit from the surface, dark below
  vec3 skyCol(vec3 d) {
    float z = d.z, surf = smoothstep(.05, 1., z), hor = exp(-pow(z * 2.6, 2.)) * .3;
    return (uC1 * (surf * .7 + hor + .02) + uC2 * (hor * .5 + .012)) * .05 * uBright;
  }
  vec3 fogit(vec3 col, vec3 wp) { vec3 dv = wp - cameraPosition; float d = length(dv); return mix(skyCol(dv / max(d, 1e-3)), col, exp(-max(d - 8., 0.) * .03)); }
  float fogk(vec3 wp) { return exp(-max(length(wp - cameraPosition) - 8., 0.) * .03); }
  // a web of caustic light (two layers of warped interference)
  vec2 h22(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
  float cellEdge(vec2 p, float t) {                       // distance to the nearest edge of a moving Voronoi cell (F2 - F1)
    vec2 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y)), o = .5 + .42 * sin(t + 6.2832 * h22(i + g));
      float d = length(g + o - f);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    return d2 - d1;
  }
  // caustics: the bright net of light the rippling surface throws (two scales of moving cells)
  float caus(vec2 p, float t) {
    vec2 q = p * .36 + .35 * vec2(sin(p.y * .21 + t * .3), cos(p.x * .19 - t * .25));
    return 1.1 * exp(-cellEdge(q, t * .8) * 9.) + .45 * exp(-cellEdge(q * 2.1 + 3.1, t * 1.1) * 10.);
  }
`;

// ---------------------------------------------------------------------------------------------- FISH
// the 4 school paths (CPU phase in uPh, direction in uDir); the swimming wave (uSwim = beat-locked phase)
const SCHOOL = /* glsl */`
  uniform vec4 uPh, uDir, uBr; uniform float uPulse, uScatter, uSwim;
  attribute vec4 aF; attribute float aR;
  float pick(vec4 v, float s) { return dot(v, vec4(equal(vec4(s), vec4(0., 1., 2., 3.)))); }
  vec3 sPath(float s, float ph) {
    float R = 12. + 3.5 * s, e = .62 + .1 * s, h = -6. + 4.2 * s, A = 2. + s;
    return vec3(R * cos(ph + s * 1.7), R * e * sin(ph + s * 1.7), h + A * sin(2. * ph + s));
  }
  vec3 sVel(float s, float ph) {
    float R = 12. + 3.5 * s, e = .62 + .1 * s, A = 2. + s;
    return vec3(-R * sin(ph + s * 1.7), R * e * cos(ph + s * 1.7), 2. * A * cos(2. * ph + s));
  }
  void fishFrame(out vec3 c, out vec3 f, out vec3 r, out vec3 u) {
    float s = aF.x, dir = pick(uDir, s), ph = pick(uPh, s) - dir * aR * .55;     // followers trail behind the leaders
    c = sPath(s, ph); f = normalize(sVel(s, ph) * dir + 1e-4);
    vec3 o = aF.yzw * (1.25 - .45 * uPulse) * (1. + 4.5 * uScatter * (.4 + aR));
    f = normalize(f + .25 * uScatter * normalize(aF.yzw + 1e-3) + .12 * vec3(sin(uT * .7 + aR * 30.), cos(uT * .6 + aR * 20.), .5 * sin(uT * .5 + aR * 9.)));
    r = normalize(cross(f, vec3(0., 0., 1.))); u = cross(r, f);
    o += .35 * sin(uT * (.6 + aR) + aR * 40. + vec3(0., 2.1, 4.2));
    c += r * o.x + u * o.y + f * o.z;
  }
  // lateral swimming wave: amplitude grows towards the tail, travels nose -> tail
  float swimZ(float x, out float dzdx) {
    float t = .5 - x, k = 5.2, ph = uSwim + aR * 19. - t * k, g = 1. + .9 * uScatter + .6 * uPulse;
    float A = (.012 + .085 * t * t) * g;
    dzdx = -(.17 * t * g * sin(ph) - A * k * cos(ph));
    return A * sin(ph) - .012 * g * sin(uSwim + aR * 19.);
  }
`;
const FISH_VS = SCHOOL + /* glsl */`
  attribute vec2 aB;
  varying vec3 vW, vN, vL, vLN, vUp; varying vec2 vB; varying float vS, vR, vBr;
  void main() {
    vec3 c, f, r, u; fishFrame(c, f, r, u);
    float sz = SZ * (.78 + .44 * aR), dz;
    vec3 lp = position; lp.z += swimZ(lp.x, dz);
    vec3 n = normalize(vec3(normal.x - dz * normal.z, normal.y, normal.z));
    vec3 p = c + (f * lp.x + u * lp.y + r * lp.z) * sz;
    vec4 W = modelMatrix * vec4(p, 1.);
    vW = W.xyz; vN = normalize(mat3(modelMatrix) * (f * n.x + u * n.y + r * n.z)); vUp = normalize(mat3(modelMatrix) * vec3(0., 0., 1.));
    vL = position; vLN = normal; vB = aB; vS = aF.x; vR = aR; vBr = pick(uBr, aF.x);
    gl_Position = projectionMatrix * viewMatrix * W;
  }`;
const FISH_FS = /* glsl */`
  uniform float uHat;
  varying vec3 vW, vN, vL, vLN, vUp; varying vec2 vB; varying float vS, vR, vBr;
  void main() {
    vec3 N = normalize(vN), V = normalize(cameraPosition - vW), up = normalize(vUp);
    if (!gl_FrontFacing) N = -N;
    float ndv = clamp(dot(N, V), 0., 1.), fr = pow(1. - ndv, 3.), t = vB.x, yn = vB.y, side = smoothstep(.45, .75, abs(normalize(vLN).z));
    vec3 tint = mix(uC1, uC2, fract(vS * .37 + vR * .25));
    vec3 R = reflect(-V, N);
    float env = .05 + .95 * pow(max(dot(R, up), 0.), 2.), lit = .35 + .65 * max(dot(N, up), 0.);
    float dors = smoothstep(-.05, .6, yn);
#ifdef LANTERN
    vec3 back = vec3(.002, .003, .008) + tint * .008, belly = mix(vec3(.06, .07, .09), tint, .3) * env;
#else
    vec3 back = vec3(.004, .012, .026) + tint * .015, belly = mix(vec3(.36, .42, .5), tint, .28) * env;
#endif
    vec3 col = mix(belly, back, dors) * lit;
    // dark spots along the flank (sardine) / glowing photophore rows (lanternfish)
    float body = smoothstep(.04, .14, t) * smoothstep(.98, .82, t);
#ifdef LANTERN
    for (int k = 0; k < 2; k++) {
      float row = k == 0 ? -.45 : -.78, cx = fract(t * 15. + float(k) * .5) - .5;
      float d = length(vec2(cx / 15., (yn - row) * .11));
      col += mix(tint, uC3, .5) * smoothstep(.0085, .003, d) * body * (1.1 * vBr + 2. * uHat * step(.5, fract(vR * 7. + t * 3.)));
    }
    col += tint * exp(-pow((yn - .05) / .06, 2.)) * body * .5 * vBr * side;
#else
    float sp = smoothstep(.22, .12, length(vec2(fract(t * 9.) - .5, (yn - .42) * 3.))) * step(.25, t) * step(t, .8);
    col *= 1. - .5 * sp * side;
    float stripe = exp(-pow((yn - .18) / .09, 2.)) * body;
    col += tint * stripe * .45 * vBr * side;
    col += tint * 1.4 * uHat * step(.82, fract(vR * 17.)) * stripe;
#endif
    // oil-slick sheen + rim glow
    col += (.5 + .5 * cos(6.2832 * (ndv * 1.3 + vR + vec3(0., .33, .67)))) * fr * .18 * (1. - .6 * dors);
    col += tint * fr * .5 * vBr + tint * .012 * (1. - dors) * vBr;
    // gill cover + eye
    float gx = vL.x - (.29 - .03 * yn * yn);
    col *= 1. - .55 * exp(-pow(gx / .006, 2.)) * side * step(-.8, yn);
    col += tint * exp(-pow(gx / .01, 2.)) * .04 * side * vBr;
    float ed = length(vL.xy - vec2(EYE_X, EYE_Y));
    float iris = smoothstep(EYE_R, EYE_R * .85, ed), pupil = smoothstep(EYE_R * .6, EYE_R * .48, ed);
    col = mix(col, mix(vec3(.5, .45, .2), tint, .5) * (.35 + .5 * vBr), iris * side);
    col = mix(col, vec3(0.), pupil * side);
    col += vec3(.9) * smoothstep(EYE_R * .25, 0., length(vL.xy - vec2(EYE_X + EYE_R * .3, EYE_Y + EYE_R * .3))) * side;
#ifdef LANTERN
    col += tint * smoothstep(EYE_R * 1.25, EYE_R, ed) * smoothstep(EYE_R * .85, EYE_R, ed) * side * 1.2 * vBr;
#endif
    gl_FragColor = vec4(fogit(col, vW) * uMaster, 1.);
  }`;
const FIN_VS = SCHOOL + /* glsl */`
  attribute vec3 aFn;
  varying vec3 vFn, vW, vN; varying float vS, vR, vBr;
  void main() {
    vec3 c, f, r, u; fishFrame(c, f, r, u);
    float sz = SZ * (.78 + .44 * aR), dz;
    vec3 lp = position;
    if (aFn.z > 1.5 && aFn.z < 2.5) lp.y += .025 * sin(uT * 6. + aR * 20. + sign(lp.z) * 1.5) * aFn.x;   // pectorals scull
    lp.z += swimZ(lp.x, dz);
    vec3 p = c + (f * lp.x + u * lp.y + r * lp.z) * sz;
    vec4 W = modelMatrix * vec4(p, 1.);
    vW = W.xyz; vN = normalize(mat3(modelMatrix) * (aFn.z > 1.5 && aFn.z < 2.5 ? u : r)); vFn = aFn; vS = aF.x; vR = aR; vBr = pick(uBr, aF.x);
    gl_Position = projectionMatrix * viewMatrix * W;
  }`;
const FIN_FS = /* glsl */`
  varying vec3 vFn, vW, vN; varying float vS, vR, vBr;
  void main() {
    vec3 tint = mix(uC1, uC2, fract(vS * .37 + vR * .25));
    float nr = vFn.z < .5 ? 11. : 7.;
    float rays = pow(abs(cos(vFn.y * 3.1416 * nr)), 10.) * (.35 + .65 * vFn.x);
    float edge = smoothstep(.72, 1., vFn.x), ndv = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
    float a = (.06 + .45 * rays + .6 * edge) * (.55 + .45 * (1. - ndv));
    gl_FragColor = vec4(tint * a * (.3 + .45 * vBr) * FINK * fogk(vW) * uMaster, 1.);
  }`;
// body + fin geometry of one fish species: x = +.5 nose .. -.5 tail root, y up, z right
function fishGeos(o) {
  const prof = (t) => Math.pow(t, .42) * (1 - t) / .422, hh = (t) => .016 + o.H * prof(t), hw = (t) => .011 + o.W * prof(t);
  const G = GB({ position: 3, aB: 2 });
  const nose = V(G, { position: [.503, 0, 0] });
  const ring0 = surf(G, o.nU, o.nV, (u, v) => {
    const t = .006 + .99 * Math.pow(u, 1.45), th = v * TAU;
    return { position: [.5 - t, hh(t) * Math.cos(th) - .25 * o.H * prof(t) * (1 - Math.cos(th)) * .12, hw(t) * Math.sin(th)], aB: [t, Math.cos(th)] };
  }, true);
  fanTo(G, nose, ring0, o.nV);
  const tail = V(G, { position: [-.5, 0, 0], aB: [1, 0] });
  fanTo(G, tail, ring0 + o.nU * o.nV, o.nV);
  const body = toGeo(G, true);
  const F = GB({ position: 3, aFn: 3 }), lerp = (a, b, t) => a + (b - a) * t;
  surf(F, o.cau[0], o.cau[1], (u, v) => {                  // forked caudal fin
    const sp = v * 2 - 1, len = o.cl * (.62 + .38 * Math.pow(Math.abs(sp), 1.3));
    return { position: [-.48 - u * len, sp * (hh(1) * .9 + u * o.cs), 0], aFn: [u, v, 0] };
  });
  surf(F, o.dor[0], o.dor[1], (u, v) => {                  // dorsal fin
    const xb = lerp(o.dx[0], o.dx[1], v), t = .5 - xb, h = o.dh * Math.pow(Math.sin(Math.PI * Math.min(1, v * 1.25)), .7) * (1 - .45 * v);
    return { position: [xb - u * .06, hh(t) * .9 + u * h, 0], aFn: [u, v, 1] };
  });
  surf(F, o.dor[0], o.dor[1], (u, v) => {                  // anal fin
    const xb = lerp(o.ax[0], o.ax[1], v), t = .5 - xb, h = o.ah * Math.pow(Math.sin(Math.PI * Math.min(1, v * 1.2)), .7) * (1 - .3 * v);
    return { position: [xb - u * .05, -hh(t) * .9 - u * h, 0], aFn: [u, v, 1] };
  });
  for (const s of [1, -1]) {                               // pectorals + pelvics
    surf(F, 3, 3, (u, v) => ({ position: [.31 - v * .045 - u * o.pl, -.35 * hh(.2) - u * .045 + v * .025, s * (hw(.2) * .92 + u * .06)], aFn: [u, v, 2] }));
    if (o.pelvic) surf(F, 2, 2, (u, v) => ({ position: [.06 - v * .035 - u * .08, -hh(.44) * .88 - u * .04, s * (.012 + u * .025)], aFn: [u, v, 3] }));
  }
  return [body, toGeo(F)];
}

// ---------------------------------------------------------------------------------------------- MANTA + STING RAYS
// local frame: x forward, y left, z up (right-handed)
const RAY_VS = /* glsl */`
  attribute vec3 aM; attribute vec4 aI;
  uniform vec2 uMph, uStPh; uniform float uFlap, uKick, uRayW;
  varying vec3 vW, vN, vL, vUp, vM;
  void main() {
    vec3 lp = position, n = normal;
    float id = aI.x, part = aM.x;
#ifdef STING
    float ang = (id < .5 ? uStPh.x : uStPh.y) * aI.w + aI.z, R = aI.y;
    vec3 c = vec3(R * cos(ang), R * .85 * sin(ang), 0.);
    c.z = ${FL} + dune(c.xy) + .55 + .15 * sin(uT * .7 + id * 3.);
    vec3 f = normalize(vec3(-sin(ang), .85 * cos(ang), 0.) * aI.w);
    if (part < 1.5) {                                      // the disc margin ripples back along the body
      float rr = aM.y, w = uRayW - lp.x * 3.6 + id * 2.;
      float A = .13 * pow(rr, 2.2) * (1. + .8 * uKick);
      lp.z += A * sin(w); n.x -= A * -3.6 * cos(w) * n.z;
    } else {                                               // tail
      float tt = clamp((-lp.x - .8) / 2.3, 0., 1.);
      lp.y += .22 * sin(uT * 1.4 + lp.x * 1.6 + id) * tt; lp.z += .05 * sin(uT * 1.1 + lp.x) * tt;
    }
    float sz = 1.5 + .35 * id;
#else
    float ph = id < .5 ? uMph.x : uMph.y, R = aI.y, hz = aI.z, ang = ph + id * 2.5;
    vec3 c = vec3(R * cos(ang), R * .8 * sin(ang), hz + 2.5 * sin(ph * 2. + id));
    vec3 f = normalize(vec3(-R * sin(ang), R * .8 * cos(ang), 5. * cos(ph * 2. + id)) * aI.w);
    float fl = uFlap + id * 3.;
    if (part < 1.5) {                                      // wings: one beat per bar, wave running out to the tips
      float ay = abs(lp.y) / 3.2, A = .95 + .6 * uKick, w = fl - ay * 2.2, w2 = 2. * uFlap - ay * 7. + lp.x * 2.5;
      lp.z += sin(w) * pow(ay, 1.3) * A + .09 * ay * ay * sin(w2) - .2 * sin(fl) * (1. - ay);
      float dzdy = sign(lp.y) / 3.2 * (A * (1.3 * pow(ay, .3) * sin(w) - 2.2 * pow(ay, 1.3) * cos(w)) + .09 * (2. * ay * sin(w2) - 7. * ay * ay * cos(w2)));
      n.y -= dzdy * n.z;
    } else if (part < 2.5) {                               // tail
      float tt = clamp((-lp.x - 1.) / 3.2, 0., 1.);
      lp.y += .35 * sin(uT * 1.3 + lp.x * 1.5 + id) * tt; lp.z += .15 * sin(uT * .9 + lp.x) * tt - .2 * sin(fl) * (1. - tt);
    } else {                                               // cephalic fins: unfurl on the kick
      lp.z += -.2 * sin(fl) + .12 * uKick * aM.y;
    }
    float sz = 1.7;
#endif
    vec3 r = normalize(cross(f, vec3(0., 0., 1.))), u = cross(r, f);
    vec3 p = c + (f * lp.x - r * lp.y + u * lp.z) * sz;
    vec4 W = modelMatrix * vec4(p, 1.);
    vW = W.xyz; vN = normalize(mat3(modelMatrix) * (f * n.x - r * n.y + u * n.z)); vUp = normalize(mat3(modelMatrix) * vec3(0., 0., 1.));
    vL = position; vM = aM;
    gl_Position = projectionMatrix * viewMatrix * W;
  }`;
const RAY_FS = /* glsl */`
  uniform float uFlap, uKick, uBass, uSnare, uSpeed;
  varying vec3 vW, vN, vL, vUp, vM;
  void main() {
    vec3 N = normalize(vN), V = normalize(cameraPosition - vW), up = normalize(vUp);
    if (!gl_FrontFacing) N = -N;
    float ndv = clamp(dot(N, V), 0., 1.), fr = pow(1. - ndv, 3.), diff = max(dot(N, up), 0.), part = vM.x;
    float cs = caus(vW.xy, uT * uSpeed) * diff * diff;
    vec3 col;
#ifdef STING
    float rr = vM.y;
    vec3 base = mix(vec3(.32, .25, .14), uC2, .3);
    if (part < .5) {                                       // back: sandy with glowing blue spots
      col = base * (.01 + .06 * diff) + base * cs * .12;
      vec2 g = vL.xy * 6.5, cell = floor(g); vec2 j = vec2(h21(cell), h21(cell + 7.)) * .5 + .25;
      float spot = smoothstep(.2, .1, length(fract(g) - j)) * step(.35, h21(cell + 3.)) * (1. - pow(rr, 6.));
      vec3 blue = mix(vec3(.1, .55, 1.), uC1, .35);
      col += blue * spot * (.35 + 1.8 * uSnare);
      col += blue * exp(-pow((rr - .97) / .03, 2.)) * (.25 + .6 * uKick);                 // glowing rim
      col += vec3(.8, .9, 1.) * smoothstep(.045, .02, length(vec2(vL.x - .32, abs(vL.y) - .16))) * .6;   // eyes
    } else if (part < 1.5) {
      col = mix(vec3(.4, .4, .45), uC1, .2) * (.015 + .025 * (1. - rr));
    } else {
      col = base * .015 + mix(vec3(.1, .55, 1.), uC1, .35) * step(.7, fract(vL.x * 3.)) * .2 * (.4 + uSnare);
    }
    col += mix(vec3(.1, .55, 1.), uC1, .4) * fr * .2;
#else
    float ay = abs(vL.y) / 3.2, edge = vM.y;
    if (part < .5) {                                       // top: dark wings, pale shoulder patches, a light band each bar
      col = (vec3(.004, .006, .011) + uC3 * .006) * (.4 + .9 * diff) + uC1 * cs * .05;
      float pd = length(vec2((vL.x - .1 + .35 * (abs(vL.y) - .95)) / .32, (abs(vL.y) - .95) / .55));
      col += mix(vec3(.7, .8, .9), uC3, .4) * smoothstep(1., .65, pd) * (.025 + .035 * diff);
      float xl = 1.05 - 1.3 * pow(ay, 1.3), xt = -1.1 + .85 * pow(ay, .7), ch = (vL.x - xl) / min(xt - xl, -.01);
      col += mix(uC1, uC3, .3) * exp(-pow((fract(ch * 7.) - .5) / .07, 2.)) * .035 * (1. - ay) * smoothstep(.0, .15, ay);   // flow lines
      float bp = fract(uFlap / 6.2832) * 1.25;
      col += uC1 * exp(-pow((ay - bp) / .035, 2.)) * .3 * (1. - ay * .3);
      col += uC1 * pow(edge, 5.) * (.35 + 1.4 * uKick);
      col += vec3(.9) * smoothstep(.05, .025, length(vec2(vL.x - .9, abs(vL.y) - .5))) * .5;   // eyes
    } else if (part < 1.5) {                               // belly: pale glow, 5 glowing gill slits a side, the mouth
      col = mix(vec3(.55, .6, .68), uC3, .25) * (.02 + .035 * (1. - ay));
      float gs = (vL.x - .1) / .085, slit = exp(-pow((fract(gs) - .5) / .13, 2.)) * step(0., gs) * step(gs, 5.)
        * smoothstep(.3, .38, abs(vL.y)) * smoothstep(.66, .58, abs(vL.y));
      col = mix(col, uC1 * (.3 + 1.6 * uBass), slit);
      col *= 1. - .85 * smoothstep(.06, .0, abs(vL.x - .92)) * step(abs(vL.y), .42);
      col += uC1 * pow(edge, 5.) * (.2 + .9 * uKick);
    } else if (part < 2.5) {
      col = vec3(.004, .006, .01) + uC1 * .05 * smoothstep(.0, 1., -vL.x / 4.);
    } else {
      col = (vec3(.005, .007, .012) + uC3 * .008) * (.5 + diff) + uC1 * pow(vM.y, 4.) * (.3 + uKick);
    }
    col += mix(uC1, uC3, .4) * fr * .25;
#endif
    gl_FragColor = vec4(fogit(col, vW) * uMaster, 1.);
  }`;
function mantaGeo() {
  const G = GB({ position: 3, aM: 3 });
  const xL = (ay) => 1.05 - 1.3 * Math.pow(ay, 1.3), xT = (ay) => -1.1 + .85 * Math.pow(ay, .7);
  for (const top of [1, 0]) surf(G, 72, 14, (u, v) => {
    const y = (u * 2 - 1) * 3.2, ay = Math.abs(y) / 3.2, x = xL(ay) + (xT(ay) - xL(ay)) * v;
    const th = (.05 + .26 * Math.exp(-Math.pow(y / .7, 2))) * Math.pow(Math.sin(Math.PI * v), .6) * Math.pow(1 - ay, 1.2);
    const edge = Math.max(Math.pow(ay, 5), Math.pow(1 - Math.sin(Math.PI * v), 3) * Math.min(1, ay * 6 + .3));
    return { position: [x, y, top ? th : -.55 * th], aM: [top ? 0 : 1, edge, 0] };
  });
  surf(G, 18, 5, (u, v) => {                                // whip tail
    const x = -1. - u * 3.2, r = .06 * (1 - u) + .008, a = v * TAU;
    return { position: [x, r * Math.cos(a), r * Math.sin(a) * .7], aM: [2, u, 0] };
  }, true);
  for (const s of [1, -1]) surf(G, 8, 8, (u, v) => {        // cephalic fins: horn-like lobes rolled into a C, curling inwards
    const a = (v - .5) * 4.2, r = .075 * (1 - .55 * u) + .01, cx = .9 + .42 * u, cy = .47 - .09 * u * u, cz = -.02 - .1 * u * u;
    return { position: [cx, s * (cy + r * Math.sin(a)), cz + r * Math.cos(a) * .9], aM: [3, u, 0] };
  });
  return toGeo(G, true);
}
function stingGeo() {
  const G = GB({ position: 3, aM: 3 });
  const R = (p) => .9 + .07 * Math.cos(2 * p) + .12 * Math.cos(p);
  for (const top of [1, 0]) surf(G, 12, 56, (u, v) => {
    const p = v * TAU, rr = u, x = rr * R(p) * Math.cos(p), y = rr * R(p) * Math.sin(p) * 1.05, q = 1 - rr * rr;
    const z = top ? .16 * Math.pow(q, 1.3) + .04 * Math.exp(-(Math.pow((x - .3) / .1, 2) + Math.pow((Math.abs(y) - .16) / .07, 2))) : -.05 * q;
    return { position: [x, y, z], aM: [top ? 0 : 1, rr, v] };
  }, true);
  surf(G, 24, 5, (u, v) => {                                // tail with a spine
    const x = -.8 - u * 2.4, r = .055 * (1 - u) + .006, a = v * TAU;
    return { position: [x, r * Math.cos(a), r * Math.sin(a) * .8 + .02 * (1 - u)], aM: [2, u, 0] };
  }, true);
  return toGeo(G, true);
}

// ---------------------------------------------------------------------------------------------- COMB JELLIES
const COMB_VS = /* glsl */`
  attribute vec4 aC, aI, aJ; uniform float uWave;
  varying vec3 vW, vN; varying vec4 vC; varying float vBeat;
  void main() {
    vec3 lp = position, n = normal; float part = aC.x, beat = 0.;
    if (part > .5 && part < 1.5) {                         // a comb plate: beats as the wave passes down the row
      beat = pow(.5 + .5 * sin(aC.y * 15. - uWave * 10. + aC.z * .5), 3.);
      if (aC.w > .5) lp += n * .022 * beat;
    } else if (part > 1.5) {                               // tentacles trailing down
      float t = aC.y; vec3 o = normalize(vec3(lp.xy, 0.) + 1e-4);
      vec3 cl = lp + vec3(0., 0., -t * 2.6) + o * .4 * t + vec3(sin(uT * .7 + t * 4. + aJ.x * 9.), cos(uT * .6 + t * 3.5 + aJ.x * 7.), 0.) * .35 * t * t;
      vec3 sd = abs(aC.w) > 1.5 ? vec3(1., 0., 0.) : vec3(0., 1., 0.);
      cl += vec3(sin(t * 23. + uT * 1.3 + aJ.x * 5.), cos(t * 19. - uT * 1.1), 0.) * .05 * t;
      lp = aJ.y > .5 ? cl + sd * sign(aC.w) * .006 * (1. - .5 * t) : position;
    }
    float a = aJ.w + uT * .15 * (aJ.x - .5), ca = cos(a), sa = sin(a), cb = cos(aJ.z), sb = sin(aJ.z);
    mat3 Rm = mat3(ca, sa, 0., -sa, ca, 0., 0., 0., 1.) * mat3(1., 0., 0., 0., cb, sb, 0., -sb, cb);
    vec3 drift = vec3(1.2 * sin(uT * .07 + aJ.x * 6.), 1.2 * cos(uT * .06 + aJ.x * 5.), .6 * sin(uT * .4 + aJ.x * 9.));
    vec4 W = modelMatrix * vec4(aI.xyz + drift + Rm * lp * aI.w, 1.);
    vW = W.xyz; vN = normalize(mat3(modelMatrix) * (Rm * n)); vC = aC; vBeat = beat;
    gl_Position = projectionMatrix * viewMatrix * W;
  }`;
const COMB_FS = /* glsl */`
  uniform float uHat, uWave; varying vec3 vW, vN; varying vec4 vC; varying float vBeat;
  void main() {
    vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
    float ndv = abs(dot(N, V)), fr = pow(1. - ndv, 2.5), part = vC.x;
    vec3 col;
    if (part < .5) {
      vec3 b = mix(uC1, vec3(.7, .85, 1.), .5);
      col = b * (.008 + .13 * fr) + b * .04 * exp(-pow((vC.y - .7) / .12, 2.));       // glassy shell + a faint gut glow
    } else if (part < 1.5) {
      float hue = fract(vC.y * 1.1 - uWave * .8 + vC.z * .07 + ndv * .7);
      vec3 rain = .55 + .45 * cos(6.2832 * (hue + vec3(0., .33, .67)));
      col = rain * (.2 + 1.3 * vBeat) * (.5 + .9 * uHat) * (.7 + .6 * fr);
    } else {
      col = mix(vec3(1., .55, .8), uC1, .3) * .14 * (.3 + .7 * smoothstep(.3, .0, abs(fract(vC.y * 46.) - .5)));
    }
    gl_FragColor = vec4(col * fogk(vW) * uMaster, 1.);
  }`;
function combGeo() {
  const G = GB({ position: 3, normal: 3, aC: 4 }), a = .3, c = .46;
  const P = (th, ph) => [a * Math.sin(th) * Math.cos(ph), a * Math.sin(th) * Math.sin(ph), c * Math.cos(th)];
  const Nn = (p) => { const v = [p[0] / (a * a), p[1] / (a * a), p[2] / (c * c)], l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
  surf(G, 14, 20, (u, v) => { const p = P(Math.max(.02, u * Math.PI - (u === 1 ? .02 : 0)), v * TAU); return { position: p, normal: Nn(p), aC: [0, u, 0, 0] }; }, true);
  for (let k = 0; k < 8; k++) {
    const ph = (k + .5) * TAU / 8;
    for (let i = 0; i < 22; i++) {
      const th = Math.PI * (.16 + .66 * i / 21), p = P(th, ph), n = Nn(p);
      const tt = [Math.cos(th) * Math.cos(ph) * a, Math.cos(th) * Math.sin(ph) * a, -Math.sin(th) * c], tl = Math.hypot(...tt), tq = tt.map((x) => x / tl);
      const tb = [-Math.sin(ph), Math.cos(ph), 0], w = .032 * (.45 + .55 * Math.sin(th)), l = .0055, base = G.n;
      for (const [sa, sb] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) {
        const q = p.map((x, m) => x + n[m] * .012 + tb[m] * sa * w + tq[m] * (sb - .5) * 2 * l);
        V(G, { position: q, normal: n, aC: [1, i / 21, k, sb] });
      }
      G.idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  for (const s of [1, -1]) for (const rib of [1, 2]) {      // 2 tentacles, crossed ribbons
    const p = P(Math.PI * .6, s > 0 ? 0 : Math.PI), base = G.n;
    for (let i = 0; i <= 28; i++) for (const sg of [-1, 1]) V(G, { position: p, normal: [0, 0, 1], aC: [2, i / 28, s, sg * rib] });
    for (let i = 0; i < 28; i++) { const q = base + i * 2; G.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  }
  return toGeo(G);
}

// ---------------------------------------------------------------------------------------------- KELP
const KELP_VS = /* glsl */`
  attribute vec4 aKP, aK; attribute float aKQ; uniform float uSway, uBead;
  varying vec3 vW, vN, vUp; varying vec4 vP; varying float vBd;
  vec3 stem(float v) {
    float s = pow(v, 1.5) * (.6 + 1.6 * uSway);
    return vec3(aK.x + s * sin(uT * .55 + aK.w * 6. + v * 2.4), aK.y + s * .6 * cos(uT * .43 + aK.w * 4. + v * 2.), ${FL} - .3 + v * aK.z);
  }
  void main() {
    float part = aKP.x, v = aKP.y; vec3 p, n;
    vec3 S = stem(v), T = normalize(stem(v + .01) - S), e1 = normalize(cross(vec3(0., 1., 0.), T)), e2 = cross(T, e1);
    if (part < .5) { n = e1 * position.x + e2 * position.y; p = S + n * .05 * (1. - .5 * v); }
    else {
      float az = aKQ + .35 * sin(uT * .3 + aK.w * 5. + v * 3.);
      vec3 ou = vec3(cos(az), sin(az), 0.), cur = vec3(sin(uT * .21 + aK.w * 3.), cos(uT * .17 + aK.w * 2.), 0.) * (.3 + .7 * uSway);
      vec3 bp = S + ou * .1;
      if (part < 1.5) { n = position; p = bp + position * vec3(.07, .07, .1); }
      else {
        float a = aKP.z, s = aKP.w, Lb = (1.9 + .9 * fract(aK.w * 13. + v * 7.)) * (.7 + .4 * v);
        vec3 d = normalize(ou * .6 + vec3(0., 0., 1.) + cur * .5), sd = normalize(cross(d, ou)), bn = normalize(cross(sd, d));
        float w = .27 * pow(sin(3.1416 * pow(a, .5)), .8) + .015;
        vec3 c = bp + d * (.06 + Lb * a) + (ou * .55 + cur) * Lb * a * a * .4 + bn * .12 * sin(uT * 1.7 + a * 5. + aK.w * 20. + v * 9.) * a;
        float ruf = .055 * sin(a * 30. + uT * 2. + v * 17.) * s * s * (.4 + .6 * a);
        p = c + sd * s * w + bn * ruf; n = normalize(bn - sd * s * .25);
      }
    }
    vec4 W = modelMatrix * vec4(p, 1.);
    vW = W.xyz; vN = normalize(mat3(modelMatrix) * n); vUp = normalize(mat3(modelMatrix) * vec3(0., 0., 1.));
    vP = aKP; vBd = exp(-pow((v - uBead) * 9., 2.));
    gl_Position = projectionMatrix * viewMatrix * W;
  }`;
const KELP_FS = /* glsl */`
  varying vec3 vW, vN, vUp; varying vec4 vP; varying float vBd;
  void main() {
    vec3 N = normalize(vN), V = normalize(cameraPosition - vW), up = normalize(vUp);
    if (!gl_FrontFacing) N = -N;
    float part = vP.x, h = vP.y, ndv = clamp(dot(N, V), 0., 1.), fr = pow(1. - ndv, 3.);
    vec3 base = mix(vec3(.45, .32, .07), uC2, .2), glow = mix(vec3(.9, .6, .14), uC2, .15);
    float tr = smoothstep(-.15, .9, -dot(V, up)), diff = max(dot(N, up), 0.), hl = .3 + .7 * h;
    vec3 bead = uC1 * vBd * .3;
    vec3 col;
    if (part < .5) col = base * (.012 + .06 * diff) * hl + bead;
    else if (part < 1.5) col = base * (.012 + .05 * diff) + mix(vec3(1., .7, .25), uC3, .3) * .05 * hl + bead * 2. + base * fr * .15;
    else {
      float a = vP.z, s = vP.w, mid = exp(-pow(s / .14, 2.));
      col = base * (.01 + .06 * diff * hl) + glow * .17 * tr * hl;
      col *= .75 + .25 * sin(s * 9. + a * 3.) - .3 * mid;
      col += glow * mid * .06 * (.3 + tr) * hl;
      col += base * smoothstep(.6, 1., abs(s)) * (.5 + .5 * sin(a * 30. + h * 17.)) * .07 * hl;
      col += bead * (1. - a) * (1. - a) * .5;
    }
    col += base * fr * .1 * hl;
    gl_FragColor = vec4(fogit(col, vW) * uMaster, 1.);
  }`;
function kelpGeo(NBL) {
  const G = GB({ position: 3, aKP: 4, aKQ: 1 });
  surf(G, 30, 5, (u, v) => ({ position: [Math.cos(v * TAU), Math.sin(v * TAU), 0], aKP: [0, u, 0, 0] }), true);
  for (let i = 0; i < NBL; i++) {
    const v = (i + 1.2) / (NBL + 1) * .98, az = i * 2.4 + (i % 2) * Math.PI;
    surf(G, 3, 5, (a, b) => { const th = a * Math.PI, ph = b * TAU; return { position: [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)], aKP: [1, v, 0, 0], aKQ: [az] }; }, true);
    surf(G, 10, 4, (a, s) => ({ position: [0, 0, 0], aKP: [2, v, a, s * 2 - 1], aKQ: [az] }));
  }
  return toGeo(G);
}

// ---------------------------------------------------------------------------------------------- SEAFLOOR
const FLOOR_VS = /* glsl */`
  varying vec2 vXY; varying vec3 vW;
  void main() {
    vec4 W = modelMatrix * vec4(position.xy, ${FL} + dune(position.xy), 1.);
    vXY = position.xy; vW = W.xyz;
    gl_Position = projectionMatrix * viewMatrix * W;
  }`;
const FLOOR_FS = /* glsl */`
  uniform float uSpeed, uRing, uRingA, uHat; varying vec2 vXY; varying vec3 vW;
  void main() {
    vec2 p = vXY;
    float a1 = p.x * .11 + sin(p.y * .07) * 2., a2 = p.y * .5 + p.x * .2, a3 = p.x * .9 - p.y * .3;
    float gx = 1.3 * cos(a1) * .11 + .45 * cos(a2) * .2 + .25 * cos(a3) * .9;
    float gy = 1.3 * cos(a1) * cos(p.y * .07) * .14 + .45 * cos(a2) * .5 - .25 * cos(a3) * .3;
    // sand ripples: wavy crests across the current (two scales; the fine one fades out with distance)
    float w = p.x * 9. + 4. * sin(p.y * .5 + .3 * sin(p.x * .2)) + 1.6 * sin(p.y * 1.7 + p.x * .3);
    float fw = smoothstep(2.5, .6, fwidth(w));
    float ra = .03 * (.5 + .5 * sin(p.x * .13 + p.y * .11)) * fw, cw = cos(w) + .4 * cos(2. * w + .5);
    gx += ra * cw * (9. + .5 * cos(p.y * 1.7 + p.x * .3)); gy += ra * cw * (2. * cos(p.y * .5) + 2.7 * cos(p.y * 1.7 + p.x * .3));
    float w2 = p.x * 21. + p.y * 9. + 3. * sin(p.y * 1.9 + p.x * .7), f2 = .008 * smoothstep(2.5, .6, fwidth(w2));
    gx += f2 * cos(w2) * 21.; gy += f2 * cos(w2) * 9.;
    vec3 N = normalize(vec3(-gx, -gy, 1.)), Ld = normalize(vec3(.55, .3, 1.));
    float diff = max(dot(N, Ld), 0.), d = length(p);
    vec3 sand = mix(vec3(.8, .7, .5), uC2, .45);
    float cs = caus(p, uT * uSpeed);
    float grain = mix(1., .75 + .5 * h21(floor(p * 40.)), smoothstep(.06, .02, fwidth(p.x * 40.)));
    vec3 col = sand * (.003 + .05 * pow(diff, 3.)) * grain + mix(sand, uC1, .5) * cs * .09 * diff;
    vec2 g = p * 4.; float gl = step(.985, h21(floor(g))) * smoothstep(.3, .0, length(fract(g) - .5));
    col += uC1 * gl * (.03 + .8 * uHat) * diff;
    col += uC1 * exp(-pow((d - uRing) * .45, 2.)) * uRingA * (.35 + .65 * diff) * .9;
    col = fogit(col, vW);
    col = mix(skyCol(normalize(vW - cameraPosition)), col, smoothstep(72., 50., d));
    gl_FragColor = vec4(col * uMaster, 1.);
  }`;
function floorGeo() {
  const G = GB({ position: 3 }), NR = 70, NA = 128;
  const c = V(G, { position: [0, 0, 0] });
  const r0 = surf(G, NR - 1, NA, (u, v) => { const r = .5 + 72 * Math.pow(u, 1.55), a = v * TAU; return { position: [r * Math.cos(a), r * Math.sin(a), 0] }; }, true);
  fanTo(G, c, r0, NA);
  return toGeo(G);
}
// rocks, brain coral and staghorn coral: one static mesh (kind in aRk.x; aRk.y = branch tip-ness)
const ROCK_VS = /* glsl */`
  attribute vec2 aRk; varying vec3 vW, vN, vL, vUp; varying vec2 vK;
  void main() {
    vec4 W = modelMatrix * vec4(position, 1.);
    vW = W.xyz; vN = normalize(mat3(modelMatrix) * normal); vUp = normalize(mat3(modelMatrix) * vec3(0., 0., 1.)); vL = position; vK = aRk;
    gl_Position = projectionMatrix * viewMatrix * W;
  }`;
const ROCK_FS = /* glsl */`
  uniform float uSpeed, uRing, uRingA, uHigh, uMid; varying vec3 vW, vN, vL, vUp; varying vec2 vK;
  float vn3(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    float n = dot(i, vec3(1., 57., 113.));
    return mix(mix(mix(h11(n), h11(n + 1.), f.x), mix(h11(n + 57.), h11(n + 58.), f.x), f.y),
      mix(mix(h11(n + 113.), h11(n + 114.), f.x), mix(h11(n + 170.), h11(n + 171.), f.x), f.y), f.z);
  }
  void main() {
    vec3 N = normalize(vN), V = normalize(cameraPosition - vW), up = normalize(vUp);
    if (!gl_FrontFacing) N = -N;
    float ndv = clamp(dot(N, V), 0., 1.), fr = pow(1. - ndv, 3.), diff = max(dot(N, up), 0.), kind = vK.x;
    float cs = caus(vL.xy, uT * uSpeed) * diff * diff, ring = exp(-pow((length(vL.xy) - uRing) * .45, 2.)) * uRingA;
    vec3 col;
    if (kind < .5) {                                       // rock: dark, mottled, encrusted with tiny glowing polyps
      float m = vn3(vL * 1.7) * .6 + vn3(vL * 5.) * .4;
      vec3 base = mix(vec3(.012, .013, .017), uC2 * .05, .3) * (.45 + 1.1 * m);
      col = base * (.2 + 1.3 * diff) + mix(uC1, vec3(.8), .3) * cs * .06;
      vec3 q = vL * 7.; float dot1 = step(.93, h11(dot(floor(q), vec3(1., 57., 113.)))) * smoothstep(.35, .1, length(fract(q) - .5));
      col += mix(uC3, uC1, m) * dot1 * (.06 + .6 * uHigh);
    } else if (kind < 1.5) {                               // brain coral: meandering grooves that glow with the mids
      float mz = abs(sin(vn3(vL * 2.6) * 26. + vn3(vL * 5.3) * 7.));
      vec3 base = mix(vec3(.55, .42, .24), uC3, .4);
      col = base * (.008 + .05 * diff) * (.35 + .65 * smoothstep(.1, .55, mz)) + base * cs * .05;
      col += mix(base, uC1, .5) * (1. - smoothstep(.0, .22, mz)) * (.04 + .3 * uMid);
    } else {                                               // staghorn coral: glowing polyp tips (highs)
      vec3 base = mix(vec3(.55, .3, .75), uC3, .5);
      float tip = smoothstep(.7, 1., vK.y);
      col = base * (.01 + .05 * diff) + base * cs * .04;
      vec3 q = vL * 18.; float pol = smoothstep(.3, .1, length(fract(q) - .5));
      col += mix(base, vec3(1.), .35) * (tip * (.15 + 1.1 * uHigh) + pol * .03 * (.5 + uHigh));
    }
    col += uC1 * ring * (.2 + .6 * diff) + mix(uC1, uC2, .5) * fr * .04;
    gl_FragColor = vec4(fogit(col, vW) * uMaster, 1.);
  }`;
// sea grass (clumps of 5 blades), anemones, starfish, sea fans: instanced, each placed on the dunes
const GRASS_VS = /* glsl */`
  attribute vec4 aG; uniform float uSway;
  varying vec3 vW, vN, vUp; varying float vT, vSd;
  void main() {
    float bi = position.x, t = position.y, s = position.z, sd = aG.w * 37. + bi * 1.7;
    float ang = h11(sd) * 6.2832, rr = .06 + .12 * h11(sd + 1.);
    vec3 b0 = vec3(aG.x + cos(ang) * rr, aG.y + sin(ang) * rr, 0.); b0.z = ${FL} + dune(b0.xy) - .05;
    float H = aG.z * (.55 + .5 * h11(sd + 2.)), lean = .25 + .25 * h11(sd + 3.);
    vec3 dir = vec3(cos(ang), sin(ang), 0.);
    vec3 sw = vec3(sin(uT * .9 + aG.x * .3 + bi), cos(uT * .7 + aG.y * .3 + bi * .5), 0.) * (.12 + .6 * uSway);
    vec3 bend = dir * lean + sw;
    vec3 sv = normalize(vec3(-sin(ang + .7), cos(ang + .7), 0.));
    vec3 p = b0 + vec3(0., 0., H * t) + bend * H * t * t + sv * s * .03 * (1. - t * .85) * aG.z;
    vec3 n = normalize(cross(sv, normalize(vec3(0., 0., 1.) + bend * 2. * t)));
    vec4 W = modelMatrix * vec4(p, 1.);
    vW = W.xyz; vN = normalize(mat3(modelMatrix) * n); vUp = normalize(mat3(modelMatrix) * vec3(0., 0., 1.)); vT = t; vSd = h11(sd + 5.);
    gl_Position = projectionMatrix * viewMatrix * W;
  }`;
const GRASS_FS = /* glsl */`
  uniform float uHat; varying vec3 vW, vN, vUp; varying float vT, vSd;
  void main() {
    vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
    float lit = .4 + .6 * abs(dot(N, normalize(vUp))), tr = smoothstep(-.2, .9, -dot(V, normalize(vUp)));
    vec3 g = mix(vec3(.1, .35, .12), uC2, .45);
    vec3 col = g * (.006 + .04 * lit * vT + .1 * tr * vT) + mix(g, uC1, .5) * pow(vT, 6.) * (.06 + 1. * uHat * step(.6, vSd));
    gl_FragColor = vec4(fogit(col, vW) * uMaster, 1.);
  }`;
const ANEM_VS = /* glsl */`
  attribute vec4 aAn, aA; uniform float uSway, uKick, uAnem;
  varying vec3 vW, vN, vL, vUp; varying vec4 vA; varying float vSd;
  vec3 tent(float t, float ba, float ring) {
    float open = (1. - .7 * uAnem) * (1. + .3 * uKick), L = .8 * (1. - .5 * uAnem) * (1. - .15 * ring);
    vec3 o = vec3(cos(ba), sin(ba), 0.), pr = vec3(-o.y, o.x, 0.);
    vec3 sw = vec3(sin(uT * 1.1 + ba * 3. + aA.w * 9.), cos(uT * .9 + ba * 2. + aA.w * 5.), 0.) * (.08 + .25 * uSway);
    return vec3(o.xy * (ring > .5 ? .1 : .19), .4) + L * (o * ((.42 - .22 * ring) * t + .35 * t * t * t) * open + vec3(0., 0., 1.) * (t - .3 * t * t * open))
      + sw * t * t + pr * .05 * sin(uT * 2.3 + t * 7. + ba * 5.) * t;
  }
  void main() {
    vec3 lp, n;
    if (aAn.x < .5) { lp = position; n = normal; }
    else {
      float t = aAn.y, ba = aAn.z, ring = aAn.w;
      vec3 C = tent(t, ba, ring), T = normalize(tent(t + .03, ba, ring) - C), o = vec3(cos(ba), sin(ba), 0.);
      vec3 e1 = normalize(cross(T, vec3(-o.y, o.x, 0.)) + 1e-4), e2 = cross(T, e1);
      n = e1 * position.x + e2 * position.y; lp = C + n * (.05 * (1. - .88 * pow(t, 1.3)) + .004);
    }
    float c = cos(aA.w * 6.2832), s = sin(aA.w * 6.2832);
    lp.xy = mat2(c, s, -s, c) * lp.xy; n.xy = mat2(c, s, -s, c) * n.xy;
    vec3 g = vec3(aA.xy, ${FL} + dune(aA.xy) - .08);
    vec4 W = modelMatrix * vec4(g + lp * aA.z, 1.);
    vW = W.xyz; vN = normalize(mat3(modelMatrix) * n); vUp = normalize(mat3(modelMatrix) * vec3(0., 0., 1.)); vL = position; vA = aAn; vSd = aA.w;
    gl_Position = projectionMatrix * viewMatrix * W;
  }`;
const ANEM_FS = /* glsl */`
  uniform float uHigh, uKick; varying vec3 vW, vN, vL, vUp; varying vec4 vA; varying float vSd;
  void main() {
    vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
    if (!gl_FrontFacing) N = -N;
    float ndv = clamp(dot(N, V), 0., 1.), fr = pow(1. - ndv, 2.5), diff = max(dot(N, normalize(vUp)), 0.);
    vec3 hue = .55 + .45 * cos(6.2832 * (vSd + vec3(0., .33, .67)));
    vec3 base = mix(mix(vec3(.8, .2, .5), hue, .55), uC3, .15);
    vec3 col;
    if (vA.x < .5) {
      col = base * (.01 + .035 * diff) * (.7 + .3 * cos(atan(vL.y, vL.x) * 14.)) + base * fr * .06;
    } else {
      float t = vA.y, tip = smoothstep(.55, 1., t);
      col = base * (.015 + .04 * diff + .16 * fr) * (.4 + .6 * t) * (.8 + .2 * sin(t * 38. + vSd * 20.));
      col += mix(base, uC1, .45) * tip * (.08 + .9 * uHigh + .4 * uKick);
    }
    gl_FragColor = vec4(fogit(col, vW) * uMaster, 1.);
  }`;
function anemGeo() {
  const G = GB({ position: 3, normal: 3, aAn: 4 });
  surf(G, 5, 14, (u, v) => {                               // column + the oral disc rolled over the top
    const a = v * TAU, r = u < .8 ? .17 + .05 * u : .22 * (1 - (u - .8) / .2 * .9), z = u < .8 ? u / .8 * .4 : .4 + .02 * (1 - (u - .8) / .2);
    return { position: [r * Math.cos(a), r * Math.sin(a), z], normal: [Math.cos(a) * (u < .8 ? 1 : .2), Math.sin(a) * (u < .8 ? 1 : .2), u < .8 ? 0 : 1], aAn: [0, u, 0, 0] };
  }, true);
  for (let ring = 0; ring < 2; ring++) {
    const n = ring ? 14 : 22;
    for (let k = 0; k < n; k++) {
      const ba = (k + (ring ? .5 : 0)) / n * TAU;
      surf(G, 8, 6, (u, v) => ({ position: [Math.cos(v * TAU), Math.sin(v * TAU), 0], aAn: [1, u, ba, ring] }), true);
    }
  }
  return toGeo(G);
}
const STAR_VS = /* glsl */`
  attribute vec4 aS; attribute vec2 aSt; varying vec3 vW, vN, vL, vUp; varying vec2 vSt;
  void main() {
    float c = cos(aS.w), s = sin(aS.w);
    vec3 lp = position; lp.xy = mat2(c, s, -s, c) * lp.xy; vec3 n = normal; n.xy = mat2(c, s, -s, c) * n.xy;
    vec2 q = aS.xy; float e = .3;
    vec3 gn = normalize(vec3(-(dune(q + vec2(e, 0.)) - dune(q - vec2(e, 0.))) / (2. * e), -(dune(q + vec2(0., e)) - dune(q - vec2(0., e))) / (2. * e), 1.));
    vec3 gx = normalize(cross(vec3(0., 1., 0.), gn)), gy = cross(gn, gx);
    vec3 p = vec3(q, ${FL} + dune(q) + .02) + (gx * lp.x + gy * lp.y + gn * lp.z) * aS.z;
    vec4 W = modelMatrix * vec4(p, 1.);
    vW = W.xyz; vN = normalize(mat3(modelMatrix) * (gx * n.x + gy * n.y + gn * n.z)); vUp = normalize(mat3(modelMatrix) * vec3(0., 0., 1.)); vL = position; vSt = aSt;
    gl_Position = projectionMatrix * viewMatrix * W;
  }`;
const STAR_FS = /* glsl */`
  uniform float uSnare; varying vec3 vW, vN, vL, vUp; varying vec2 vSt;
  void main() {
    vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
    if (!gl_FrontFacing) N = -N;
    float diff = max(dot(N, normalize(vUp)), 0.), fr = pow(1. - clamp(dot(N, V), 0., 1.), 3.);
    vec3 base = mix(vec3(.95, .35, .12), uC3, .35);
    float bump = smoothstep(.38, .15, length(fract(vL.xy * 26.) - .5));
    float arm = pow(.5 + .5 * cos(5. * vSt.y * 6.2832), 24.) * smoothstep(.95, .2, vSt.x);
    vec3 col = base * (.008 + .06 * diff) * (.75 + .5 * bump) + base * fr * .05;
    col += mix(base, uC1, .4) * (arm * .5 + bump * .1) * (.08 + 1. * uSnare);
    gl_FragColor = vec4(fogit(col, vW) * uMaster, 1.);
  }`;
function starGeo() {
  const G = GB({ position: 3, aSt: 2 }), NA = 70;
  const R = (p) => .24 + .76 * Math.pow(.5 + .5 * Math.cos(5 * p), 1.7);
  const c = V(G, { position: [0, 0, .1], aSt: [0, 0] });
  const r0 = surf(G, 6, NA, (u, v) => {
    const rr = .06 + .94 * u, p = v * TAU, R0 = R(p), z = .1 * Math.pow(1 - rr, .7) * (.35 + .65 * R0) + .015;
    return { position: [rr * R0 * Math.cos(p), rr * R0 * Math.sin(p), z], aSt: [rr, v] };
  }, true);
  fanTo(G, c, r0, NA);
  const g = toGeo(G, true); return g;
}
const FAN_VS = /* glsl */`
  attribute vec4 aFan; uniform float uSway; varying vec2 vQ; varying vec3 vW;
  void main() {
    float rho = position.x, ang = position.y;
    vec3 sd = vec3(cos(aFan.w), sin(aFan.w), 0.), nn = vec3(-sd.y, sd.x, 0.);
    vec3 g = vec3(aFan.xy, ${FL} + dune(aFan.xy) - .1);
    vec3 p = g + (sd * rho * sin(ang) * 1.05 + vec3(0., 0., rho * cos(ang) * 1.15 + .08)) * aFan.z
      + nn * sin(uT * .8 + aFan.x * .4 + rho * 1.5) * (.05 + .3 * uSway) * rho * rho * aFan.z;
    vec4 W = modelMatrix * vec4(p, 1.); vW = W.xyz; vQ = position.xy;
    gl_Position = projectionMatrix * viewMatrix * W;
  }`;
const FAN_FS = /* glsl */`
  uniform float uMid; varying vec2 vQ; varying vec3 vW;
  void main() {
    float rho = vQ.x, ang = vQ.y, nB = 4. + 26. * rho;
    float br = abs(fract(ang / 2.3 * nB + .15 * sin(rho * 9. + ang * 3.)) - .5) / nB * rho * 30.;
    float l1 = smoothstep(.14, .0, br);
    float cl = abs(fract(rho * 24. + .35 * sin(ang * 13. + rho * 4.)) - .5);
    float l2 = smoothstep(.09, .0, cl) * .7;
    float net = max(l1, l2) * smoothstep(1., .93, rho) + exp(-pow(ang * rho * 14., 2.)) * .6 + smoothstep(.95, 1., rho) * .5;
    vec3 c = mix(vec3(1., .35, .55), uC3, .45);
    gl_FragColor = vec4(c * net * (.05 + .3 * uMid) * fogk(vW) * uMaster, 1.);
  }`;

// ---------------------------------------------------------------------------------------------- LIGHT, WATER, BUBBLES
const RAYS_VS = /* glsl */`
  attribute vec3 aRay; varying float vU, vV, vI;
  void main() {
    vU = position.x; vV = position.y; vI = aRay.z;
    float sway = .08 * sin(uT * .13 + aRay.z * 9.);
    vec3 top = vec3(aRay.x, aRay.y, 44.), dir = normalize(vec3(.32 + sway, .18, -1.));
    vec3 sd = position.z < .5 ? vec3(1., 0., 0.) : vec3(0., 1., 0.);
    float w = 2. + 3.5 * fract(aRay.z * 7.3);
    vec3 p = top + dir * position.y * 78. + sd * (position.x - .5) * w * (1. + position.y * 1.6);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`;
const RAYS_FS = /* glsl */`
  varying float vU, vV, vI;
  void main() {
    float a = pow(1. - abs(vU * 2. - 1.), 2.) * sin(3.1416 * vV) * (1. - vV * .6);
    a *= .65 + .35 * sin(uT * .5 + vI * 20. + vV * 3.);
    a *= .6 + .4 * sin(vU * 19. + vI * 40. + uT * .3) * sin(vU * 7. - uT * .2 + vV * 4.);
    gl_FragColor = vec4(uC1 * a * .07 * uBright * uMaster, 1.);
  }`;
const SKY_VS = /* glsl */`
  varying vec3 vP;
  void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const SKY_FS = /* glsl */`
  varying vec3 vP;
  void main() {
    vec3 d = normalize(vP); float z = d.z;
    vec3 col = skyCol(d);
    float win = smoothstep(.6, .7, z + .02 * sin(atan(d.y, d.x) * 9. + uT * .6));     // Snell's window: the surface seen from below
    vec2 q = d.xy / max(z, .2);
    if (win > .001) col += (uC1 * .7 + vec3(.25, .3, .35)) * win * (.25 + .7 * caus(q * 22., uT * .9)) * .055 * uBright;
    col += vec3(.9, .95, 1.) * pow(max(dot(d, normalize(vec3(.3, .18, 1.))), 0.), 40.) * .06 * uBright;
    gl_FragColor = vec4(col * uMaster, 1.);
  }`;
const BUB_VS = /* glsl */`
  attribute float aR; uniform float uRise; varying float vA;
  void main() {
    float H = 62., z = mod(aR * 97. + uT * (1.2 + 2.5 * fract(aR * 7.)) * uRise, H);
    vec3 p = position + vec3(.3 * sin(uT * 2. + aR * 40.) * (.3 + z * .02), .3 * cos(uT * 1.7 + aR * 30.) * (.3 + z * .02), z);
    vA = smoothstep(0., 4., z) * smoothstep(H, H - 10., z);
    vec4 mv = modelViewMatrix * vec4(p, 1.);
    gl_PointSize = clamp((.35 + aR * .9) * 130. * length(modelMatrix[0].xyz) / max(-mv.z, .5), 1., 26.);
    gl_Position = projectionMatrix * mv;
  }`;
const BUB_FS = /* glsl */`
  varying float vA;
  void main() {
    vec2 q = gl_PointCoord - .5; float d = length(q);
    float ring = smoothstep(.5, .42, d) * smoothstep(.2, .44, d), hi = smoothstep(.12, .0, length(q - vec2(-.15, -.17)));
    gl_FragColor = vec4((uC1 * ring * .5 + vec3(.8, .9, 1.) * hi * .6) * vA * uBright * uMaster, 1.);
  }`;

// ================================================================================================ the OCEAN
export class Ocean {
  constructor(group, uMaster) {
    const U = this.U = {
      uT: { value: 0 }, uMaster, uHat: { value: 0 }, uBright: { value: 1 },
      uC1: { value: new THREE.Color(.3, .8, 1) }, uC2: { value: new THREE.Color(.1, .5, .6) }, uC3: { value: new THREE.Color(.8, .9, 1) },
      uPh: { value: new THREE.Vector4() }, uDir: { value: new THREE.Vector4(1, -1, 1, -1) }, uBr: { value: new THREE.Vector4(1, 1, 1, 1) },
      uPulse: { value: 0 }, uScatter: { value: 0 }, uSwim: { value: 0 },
      uFlap: { value: 0 }, uKick: { value: 0 }, uMph: { value: new THREE.Vector2() }, uStPh: { value: new THREE.Vector2() }, uRayW: { value: 0 },
      uWave: { value: 0 }, uSpeed: { value: .6 }, uRing: { value: 99 }, uRingA: { value: 0 },
      uSway: { value: .3 }, uBead: { value: -1 }, uRise: { value: 1 },
      uBass: { value: 0 }, uMid: { value: 0 }, uHigh: { value: 0 }, uSnare: { value: 0 }, uAnem: { value: 0 },
    };
    this.objs = [];
    const obj = (o, order = 0, name = '') => { o.frustumCulled = false; o.renderOrder = order; o.name = name; group.add(o); this.objs.push(o); return o; };
    // ---- the water + sun shafts
    obj(new THREE.Mesh(new THREE.SphereGeometry(120, 64, 32), matAdd(U, SKY_VS, SKY_FS)), -30, 'water').material.side = THREE.BackSide;
    const rp = [], ra = [];
    for (let i = 0; i < 14; i++) {
      const x = rnd(-32, 24), y = rnd(-32, 24), id = Math.random();
      for (const pl of [0, 1]) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { rp.push(u, v, pl); ra.push(x, y, id); }
    }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute('aRay', new THREE.Float32BufferAttribute(ra, 3));
    obj(new THREE.Mesh(rg, matAdd(U, RAYS_VS, RAYS_FS)), 5, 'rays');
    // ---- seafloor
    obj(new THREE.Mesh(floorGeo(), matSolid(U, FLOOR_VS, FLOOR_FS)), 0, 'floor');
    // places on the sand (kept off the centre where the jellies hang)
    const spot = (r0, r1) => { const a = rnd(0, TAU), r = r0 + (r1 - r0) * Math.sqrt(Math.random()); return [r * Math.cos(a), r * Math.sin(a)]; };
    const reefs = Array.from({ length: 9 }, () => spot(10, 40));               // reef patches: rocks, coral, anemones cluster there
    const near = (s) => { const c = reefs[Math.floor(Math.random() * reefs.length)]; return [c[0] + gauss() * s, c[1] + gauss() * s]; };
    // ---- rocks + coral (static merged mesh)
    const RG = GB({ position: 3, aRk: 2 });
    const blob = (cx, cy, cz, sx, sy, sz, kind, rough, flat) => {
      const NL = 14, NO = 22, sd = rnd(0, 100), top = V(RG, { position: [0, 0, 0] }), pts = [];
      const place = (x, y, z) => {
        const k = 1 + rough * (fbm3(x * 1.3 + sd, y * 1.3, z * 1.3) - .5) * 2;
        let zz = z * k; if (flat && zz < -.35) zz = -.35 + (zz + .35) * .2;
        return [cx + x * k * sx, cy + y * k * sy, cz + zz * sz];
      };
      RG.a.position.splice(-3, 3, ...place(0, 0, 1)); RG.a.aRk.splice(-2, 2, kind, 0);
      const r0 = surf(RG, NL - 2, NO, (u, v) => { const th = (u * (NL - 2) + 1) / NL * Math.PI, ph = v * TAU; return { position: place(Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)), aRk: [kind, 0] }; }, true);
      fanTo(RG, top, r0, NO);
      const bot = V(RG, { position: place(0, 0, -1), aRk: [kind, 0] });
      fanTo(RG, bot, r0 + (NL - 2) * NO, NO);
      pts.length = 0;
    };
    for (let i = 0; i < 26; i++) {
      const [x, y] = i < 18 ? near(4) : spot(12, 55), s = rnd(.8, 3.2) * (i < 18 ? 1 : 1.4);
      blob(x, y, FLOOR + duneJS(x, y) - .2 * s, s * rnd(.8, 1.3), s * rnd(.8, 1.3), s * rnd(.45, .9), 0, .55, true);
    }
    for (let i = 0; i < 7; i++) { const [x, y] = near(5), s = rnd(.6, 1.2); blob(x, y, FLOOR + duneJS(x, y) - .15, s * 1.1, s, s * .85, 1, .08, true); }
    const tube = (a, b, r0, r1, t0, t1) => {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), f = d.map((x) => x / L);
      let e1 = Math.abs(f[2]) < .9 ? [f[1], -f[0], 0] : [1, 0, 0]; const l1 = Math.hypot(...e1); e1 = e1.map((x) => x / l1);
      const e2 = [f[1] * e1[2] - f[2] * e1[1], f[2] * e1[0] - f[0] * e1[2], f[0] * e1[1] - f[1] * e1[0]];
      const r = surf(RG, 3, 6, (u, v) => { const rr = r0 + (r1 - r0) * u, ph = v * TAU, c = Math.cos(ph) * rr, s = Math.sin(ph) * rr;
        return { position: [0, 1, 2].map((m) => a[m] + d[m] * u + e1[m] * c + e2[m] * s), aRk: [2, t0 + (t1 - t0) * u] }; }, true);
      const cap = V(RG, { position: b.map((x, m) => x + f[m] * r1 * .8), aRk: [2, t1] }); fanTo(RG, cap, r + 3 * 6, 6);
    };
    const branch = (a, dir, len, rad, depth, t0) => {
      const b = a.map((x, m) => x + dir[m] * len), t1 = Math.min(1, t0 + .26);
      tube(a, b, rad, rad * .72, t0, t1);
      if (depth >= 3) return;
      const nk = depth === 0 ? 3 : 2 + (Math.random() < .5 ? 1 : 0);
      for (let k = 0; k < nk; k++) {
        const az = rnd(0, TAU), tilt = rnd(.35, .75);
        const nd = [dir[0] * Math.cos(tilt) + Math.sin(tilt) * Math.cos(az), dir[1] * Math.cos(tilt) + Math.sin(tilt) * Math.sin(az), Math.max(.25, dir[2] * Math.cos(tilt) + .2)];
        const l = Math.hypot(...nd); branch(b, nd.map((x) => x / l), len * rnd(.65, .85), rad * .72, depth + 1, t1);
      }
    };
    for (let i = 0; i < 7; i++) { const [x, y] = near(5); branch([x, y, FLOOR + duneJS(x, y) - .1], [0, 0, 1], rnd(.45, .7), .075, 0, 0); }
    obj(new THREE.Mesh(toGeo(RG, true), matSolid(U, ROCK_VS, ROCK_FS)), 0, 'rocks');
    // ---- sea grass meadows
    const NGR = 240, ga = [];
    for (let i = 0; i < NGR; i++) { const m = reefs[i % reefs.length], [x, y] = i % 3 ? [m[0] + gauss() * 6, m[1] + gauss() * 6] : spot(8, 50); ga.push(x, y, rnd(.8, 1.6), Math.random()); }
    const GG = GB({ position: 3 });
    for (let b = 0; b < 5; b++) surf(GG, 6, 1, (t, s) => ({ position: [b, t, s * 2 - 1] }));
    obj(new THREE.Mesh(inst(toGeo(GG), NGR, [['aG', ga, 4]]), matSolid(U, GRASS_VS, GRASS_FS)), 0, 'grass');
    // ---- anemones, starfish, sea fans
    const NAN = 10, aa = []; this.anemPos = [];
    for (let i = 0; i < NAN; i++) { const [x, y] = near(4.5); aa.push(x, y, rnd(.8, 1.5), Math.random()); this.anemPos.push([x, y]); }
    obj(new THREE.Mesh(inst(anemGeo(), NAN, [['aA', aa, 4]]), matSolid(U, ANEM_VS, ANEM_FS)), 0, 'anemones');
    const NST = 18, sa = [];
    for (let i = 0; i < NST; i++) { const [x, y] = i % 2 ? near(6) : spot(8, 40); sa.push(x, y, rnd(.3, .55), rnd(0, TAU)); }
    obj(new THREE.Mesh(inst(starGeo(), NST, [['aS', sa, 4]]), matSolid(U, STAR_VS, STAR_FS)), 0, 'starfish');
    const NFN = 12, fa = [], FG = GB({ position: 3 });
    for (let i = 0; i < NFN; i++) { const [x, y] = near(5); fa.push(x, y, rnd(1.2, 2.4), rnd(0, TAU)); }
    surf(FG, 10, 14, (u, v) => ({ position: [u, (v - .5) * 2.2, 0] }));
    obj(new THREE.Mesh(inst(toGeo(FG), NFN, [['aFan', fa, 4]]), matAdd(U, FAN_VS, FAN_FS)), 2, 'fans');
    // ---- kelp forest round the edge
    const NK = 30, ka = []; this.kelpPos = [];
    for (let i = 0; i < NK; i++) { const a = rnd(0, TAU), r = rnd(22, 50), k = [r * Math.cos(a), r * Math.sin(a), rnd(10, 22), Math.random()]; ka.push(...k); this.kelpPos.push(k); }
    obj(new THREE.Mesh(inst(kelpGeo(12), NK, [['aK', ka, 4]]), matSolid(U, KELP_VS, KELP_FS)), 0, 'kelp');
    // ---- fish: 3 schools of sardines + 1 of lanternfish (body opaque, fins additive membranes)
    const school = (ss, n, spread) => { const f = [], r = []; for (const s of ss) for (let i = 0; i < n; i++) { f.push(s, gauss() * spread[0], gauss() * spread[1], gauss() * spread[2]); r.push(Math.random()); } return [f, r]; };
    const SARD = { H: .085, W: .05, nU: 14, nV: 8, pelvic: false, cau: [3, 4], dor: [2, 4], cl: .26, cs: .15, dx: [.14, -.06], dh: .1, ax: [-.2, -.34], ah: .05, pl: .13 };
    const LANT = { H: .2, W: .085, nU: 18, nV: 10, pelvic: true, cau: [4, 6], dor: [3, 6], cl: .3, cs: .2, dx: [.12, -.12], dh: .13, ax: [-.12, -.36], ah: .09, pl: .2 };
    const fishMesh = (spec, ss, n, spread, sz, lantern) => {
      const [body, fins] = fishGeos(spec), [f, r] = school(ss, n, spread), N = ss.length * n;
      const def = { SZ: sz.toFixed(3), EYE_X: lantern ? '.405' : '.415', EYE_Y: lantern ? '.04' : '.02', EYE_R: lantern ? '.058' : '.033', FINK: lantern ? '1.2' : '1.' };
      if (lantern) def.LANTERN = 1;
      const bi = inst(body, N, [['aF', f, 4], ['aR', r, 1]]), fi = inst(fins, N, []);
      fi.setAttribute('aF', bi.getAttribute('aF')); fi.setAttribute('aR', bi.getAttribute('aR'));
      obj(new THREE.Mesh(bi, matSolid(U, FISH_VS, FISH_FS, def)), 0, lantern ? 'lantern' : 'sardine');
      obj(new THREE.Mesh(fi, matAdd(U, FIN_VS, FIN_FS, def)), 3, lantern ? 'lanternFins' : 'sardineFins');
    };
    fishMesh(SARD, [0, 1, 2], 80, [1.4, .8, 2], .62, false);
    fishMesh(LANT, [3], 40, [1.8, 1.1, 2.4], 1.05, true);
    // ---- manta rays (2) + sting rays (2)
    obj(new THREE.Mesh(inst(mantaGeo(), 2, [['aI', [0, 27, -9, 1, 1, 21, 5, -1], 4]]), matSolid(U, RAY_VS, RAY_FS)), 0, 'mantas');
    this.stI = [[0, 17, rnd(0, TAU), 1], [1, 29, rnd(0, TAU), -1]];
    obj(new THREE.Mesh(inst(stingGeo(), 2, [['aI', this.stI.flat(), 4]]), matSolid(U, RAY_VS, RAY_FS, { STING: 1 })), 0, 'stingrays');
    // ---- comb jellies
    const NC = 14, ci = [], cj = []; this.combI = [];
    for (let id = 0; id < NC; id++) {
      const a = rnd(0, TAU), r = rnd(9, 26), c = [r * Math.cos(a), r * Math.sin(a), rnd(-14, 12), rnd(.9, 1.5)], j = [Math.random(), Math.random() < .5 ? 1 : 0, rnd(-.5, .5), rnd(0, TAU)];
      ci.push(...c); cj.push(...j); this.combI.push([c, j]);
    }
    obj(new THREE.Mesh(inst(combGeo(), NC, [['aI', ci, 4], ['aJ', cj, 4]]), matAdd(U, COMB_VS, COMB_FS)), 4, 'combs');
    // ---- bubbles: half rise from vents in the reef patches
    const bp = [], br = [];
    for (let i = 0; i < 800; i++) {
      const [x, y] = i % 2 ? (() => { const c = reefs[i % reefs.length]; return [c[0] + gauss() * .4, c[1] + gauss() * .4]; })() : spot(0, 46);
      bp.push(x, y, FLOOR + duneJS(x, y)); br.push(Math.random());
    }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('aR', new THREE.Float32BufferAttribute(br, 1));
    obj(new THREE.Points(bg, matAdd(U, BUB_VS, BUB_FS)), 6, 'bubbles');
    // music state
    this.ph = [Math.random() * TAU, Math.random() * TAU, Math.random() * TAU, Math.random() * TAU]; this.dir = [1, -1, 1, -1];
    this.dirS = [1, -1, 1, -1]; this.mph = [0, 2]; this.stph = [0, 0]; this.pulse = 0; this.scatter = 0; this.kk = 0; this.sn = 0; this.nextTurn = 0;
    this.ringT = -99; this.ringA = 0; this.beadT = -99; this.seenDrop = null; this.br = [1, 1, 1, 1]; this.rise = 1; this.bright = 1;
    this.swim = 0; this.prevB = null; this.anem = 0; this.hi = 0; this.mid = 0;
  }
  // world-space-ish (group space) position of an element, for test cameras
  probe(kind, now = this.U.uT.value) {
    if (kind === 'sting') { const [id, R, off, dir] = this.stI[0], a = this.stph[0] * dir + off, x = R * Math.cos(a), y = R * .85 * Math.sin(a); return [x, y, FLOOR + duneJS(x, y) + .6]; }
    if (kind === 'comb') { const [c, j] = this.combI[0]; return [c[0] + 1.2 * Math.sin(now * .07 + j[0] * 6), c[1] + 1.2 * Math.cos(now * .06 + j[0] * 5), c[2] + .6 * Math.sin(now * .4 + j[0] * 9)]; }
    if (kind === 'kelp') { const k = this.kelpPos[0]; return [k[0], k[1], FLOOR + k[2] * .45]; }
    if (kind === 'floor') { const [x, y] = this.anemPos[0]; return [x, y, FLOOR + duneJS(x, y) + .5]; }
    return [0, 0, 0];
  }
  update(F, D, now, dt) {
    const U = this.U, e = clamp(F.energy), bd = F.state === 'breakdown' ? 1 : 0, build = F.state === 'build' ? F.build : 0;
    const g = (tau) => 1 - Math.exp(-dt / tau), B = D.B ?? 0;
    U.uT.value = now;
    // drop
    const lastDrop = D.CH ? D.CH.lastDropB : -999, ed = B - lastDrop;
    if (this.seenDrop === null) this.seenDrop = lastDrop;
    if (lastDrop !== this.seenDrop && ed >= 0 && ed < 1) { this.seenDrop = lastDrop; this.scatter = 1; this.ringT = now; this.ringA = 1.6; this.rise = 4; this.anem = 1; }
    this.scatter *= Math.exp(-dt / 2.2); this.anem *= Math.exp(-dt / 1.4);
    // kick: schools pull tight, a light ring rolls over the sand, beads run up the kelp
    const kick = F.kick_env > .55 && this.kk <= .55; this.kk = F.kick_env;
    if (kick) { this.pulse = 1; if (!bd) { this.ringT = now; this.ringA = Math.max(this.ringA * .5, .55 + .4 * e); this.beadT = now; } }
    this.pulse *= Math.exp(-dt * 5);
    // snare: one school turns round (in turn)
    const sn = F.snare_env > .5 && this.sn <= .5; this.sn = F.snare_env;
    if (sn && now > this.nextTurn) { const s = Math.floor(Math.random() * 4); this.dir[s] = -this.dir[s]; this.nextTurn = now + .6; }
    // swim: speed from energy / build, a burst after the drop; directions turn smoothly
    const sp = (.12 + .16 * e + .25 * build + .5 * this.scatter) * (bd ? .5 : 1);
    for (let s = 0; s < 4; s++) { this.dirS[s] += (this.dir[s] - this.dirS[s]) * g(.35); this.ph[s] += this.dirS[s] * sp * dt * (1 - .15 * s); }
    U.uPh.value.set(...this.ph); U.uDir.value.set(...this.dirS.map((d) => (Math.abs(d) < .05 ? .05 * Math.sign(d || 1) : d)));
    U.uPulse.value = this.pulse; U.uScatter.value = this.scatter;
    // tail beat locked to the beat clock: 2 strokes per beat (1 in breakdowns), faster while scattering
    const dB = this.prevB === null ? 0 : clamp(B - this.prevB, 0, .5); this.prevB = B;
    this.swim += TAU * dB * (bd ? 1 : 2) + dt * 6 * this.scatter; U.uSwim.value = this.swim;
    // school brightness from the spectrum: 4 bands (bass .. highs)
    const sp4 = F.spectrum || [], nb = sp4.length || 1, raw = [0, 0, 0, 0];
    for (let s = 0; s < 4; s++) {
      let m = 0; const a = Math.floor(s * nb / 4), b = Math.floor((s + 1) * nb / 4); for (let i = a; i < b; i++) m += sp4[i] || 0; m /= Math.max(1, b - a); raw[s] = m;
      this.br[s] += ((.45 + 1.4 * m) * (bd ? .6 : 1) - this.br[s]) * g(.08);
    }
    U.uBr.value.set(...this.br.map((x) => x * (1 + .8 * this.pulse)));
    this.hi += (clamp(raw[3] * 1.8) - this.hi) * g(.06); this.mid += (clamp(raw[2] * 1.6) - this.mid) * g(.08);
    U.uHigh.value = this.hi; U.uMid.value = this.mid; U.uBass.value = clamp(F.bass); U.uSnare.value = F.snare_env; U.uAnem.value = this.anem;
    U.uHat.value = F.hat_env * (.4 + e);
    // mantas: one wing beat per bar, a flick on the kick; sting rays ripple with the tempo
    U.uFlap.value = TAU * B / 4; U.uKick.value = F.kick_env * .6;
    for (let m = 0; m < 2; m++) this.mph[m] += dt * (.05 + .05 * e + .12 * build + .15 * this.scatter);
    U.uMph.value.set(this.mph[0], this.mph[1]);
    for (let m = 0; m < 2; m++) this.stph[m] += dt * (.035 + .03 * e + .12 * this.scatter) * (m ? .8 : 1);
    U.uStPh.value.set(this.stph[0], this.stph[1]);
    U.uRayW.value += dt * (F.bpm || 120) / 60 * TAU * .5;
    // comb jellies, light, kelp, bubbles
    U.uWave.value += dt * ((F.bpm || 120) / 120 * .6 + 1.6 * F.hat_env);
    this.bright += ((.75 + .5 * clamp(F.bass) + .35 * F.kick_env + .4 * bd) - this.bright) * g(.12);
    U.uBright.value = this.bright;
    U.uSpeed.value = .45 + .6 * e;
    U.uRing.value = (now - this.ringT) * 16; this.ringA *= Math.exp(-dt / 1.1); U.uRingA.value = this.ringA;
    U.uSway.value += ((.25 + 1.2 * clamp(F.bass) * (1 - .5 * bd)) - U.uSway.value) * g(.3);
    U.uBead.value = (now - this.beadT) * 1.6;
    this.rise += ((1 + 2.5 * build) - this.rise) * g(1.5); U.uRise.value = this.rise;
    // colours from the show's palette, pulled towards the sea's blues and greens
    const L = D.pal.list(now), c1 = D.pal.at(.1 + now * .006, now, L), c2 = D.pal.at(.45 + now * .006, now, L), c3 = D.pal.at(.75, now, L);
    const sea = (c, w, t) => [c[0] * (1 - w) + t[0] * w, c[1] * (1 - w) + t[1] * w, c[2] * (1 - w) + t[2] * w];
    U.uC1.value.setRGB(...sea(c1, .5, [.35, .85, 1])); U.uC2.value.setRGB(...sea(c2, .55, [.1, .6, .55])); U.uC3.value.setRGB(...sea(c3, .3, [.85, .95, 1]));
  }
}
