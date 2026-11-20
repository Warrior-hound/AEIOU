// AEIOU 3D (web) - rendering: neon wire meshes (fat lines), polylines, solid neon glass, bloom, prop assets.
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const GLOW = 1.5;                 // emission gain (browser bloom is stronger than Blender's glare, so lower than 6)
const lineMats = new Set();

// firstPass: a ShaderPass that composites the two world renders (rtA, rtB) - see transitions.js.
// Without it a plain RenderPass is used.
export function makeRenderer(canvas, firstPass = null) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 1);
  const scene = new THREE.Scene();
  const mkCam = () => { const c = new THREE.PerspectiveCamera(40, 16 / 9, .05, 400); c.up.set(0, 0, 1); return c; };
  const camera = mkCam(), camA = mkCam(), camB = mkCam();
  const rtOpts = { type: THREE.HalfFloatType, samples: 4 };
  const rtA = new THREE.WebGLRenderTarget(1280, 720, rtOpts), rtB = new THREE.WebGLRenderTarget(1280, 720, rtOpts);
  const composer = new EffectComposer(renderer);
  composer.addPass(firstPass || new RenderPass(scene, camera));
  if (firstPass) { firstPass.uniforms.tA.value = rtA.texture; firstPass.uniforms.tB.value = rtB.texture; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(1280, 720), .5, .2, .9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const resize = () => {
    const w = window.innerWidth, h = window.innerHeight, pr = renderer.getPixelRatio();
    renderer.setSize(w, h, false); composer.setSize(w, h);
    for (const c of [camera, camA, camB]) { c.aspect = w / h; c.updateProjectionMatrix(); }
    rtA.setSize(w * pr, h * pr); rtB.setSize(w * pr, h * pr);
    if (firstPass) firstPass.uniforms.res.value.set(w * pr, h * pr);
    for (const m of lineMats) m.resolution.set(w * pr, h * pr);
  };
  window.addEventListener('resize', resize); resize();
  return { renderer, scene, camera, camA, camB, rtA, rtB, composer, bloom, resize };
}

// Blender-style focal length (36 mm sensor, horizontal fit) -> three vertical fov
export function setLens(camera, mm) {
  const hf = 2 * Math.atan(18 / mm);
  const vf = 2 * Math.atan(Math.tan(hf / 2) / camera.aspect);
  camera.fov = THREE.MathUtils.radToDeg(vf); camera.updateProjectionMatrix();
}
export function lookAt(camera, pos, target, roll = 0, up = [0, 0, 1]) {
  camera.position.set(pos[0], pos[1], pos[2]); camera.up.set(up[0], up[1], up[2]);
  camera.lookAt(target[0], target[1], target[2]);
  if (roll) camera.rotateZ(roll);
}

function lineMaterial(width) {
  const m = new LineMaterial({ vertexColors: true, linewidth: width, worldUnits: true, toneMapped: false });
  m.resolution.set(window.innerWidth, window.innerHeight); lineMats.add(m); return m;
}

// Neon wire mesh: the edges of a polygon mesh as thick lines. push(co[V*3], rgba[V*4]) each frame.
export class WireMesh {
  constructor(group, nVerts, faces, width) {
    const seen = new Set(), ea = [], eb = [];
    for (const f of faces) for (let i = 0; i < f.length; i++) {
      const a = f[i], b = f[(i + 1) % f.length], k = a < b ? a * 1048576 + b : b * 1048576 + a;
      if (!seen.has(k)) { seen.add(k); ea.push(a); eb.push(b); }
    }
    this.ea = Int32Array.from(ea); this.eb = Int32Array.from(eb);
    const E = ea.length;
    this.geo = new LineSegmentsGeometry(); this.geo.setPositions(new Float32Array(E * 6)); this.geo.setColors(new Float32Array(E * 6));
    this.pos = this.geo.attributes.instanceStart.data; this.colb = this.geo.attributes.instanceColorStart.data;
    this.mat = lineMaterial(width);
    this.obj = new LineSegments2(this.geo, this.mat); this.obj.frustumCulled = false; group.add(this.obj);
    this.master = 1;
  }
  push(co, rgba) {
    const P = this.pos.array, C = this.colb.array, ea = this.ea, eb = this.eb, K = GLOW * this.master;
    if (this.pz && this.pz.on) return this.pushPressure(co, rgba, P, C, K);
    for (let e = 0; e < ea.length; e++) {
      const a = ea[e], b = eb[e], o = e * 6;
      P[o] = co[a * 3]; P[o + 1] = co[a * 3 + 1]; P[o + 2] = co[a * 3 + 2]; P[o + 3] = co[b * 3]; P[o + 4] = co[b * 3 + 1]; P[o + 5] = co[b * 3 + 2];
      const ga = rgba[a * 4 + 3] * K, gb = rgba[b * 4 + 3] * K;
      C[o] = rgba[a * 4] * ga; C[o + 1] = rgba[a * 4 + 1] * ga; C[o + 2] = rgba[a * 4 + 2] * ga;
      C[o + 3] = rgba[b * 4] * gb; C[o + 4] = rgba[b * 4 + 1] * gb; C[o + 5] = rgba[b * 4 + 2] * gb;
    }
    this.pos.needsUpdate = true; this.colb.needsUpdate = true;
  }
  // The music's air pressure as a longitudinal wave: every point is pushed out / pulled in along its ray from the
  // world's centre by the pressure the sound had r/R * D frames ago, so swells and gaps visibly radiate outward.
  // A vacuum sucks the whole pattern toward the centre and swirls it (air rushing into the hole).
  pushPressure(co, rgba, P, C, K) {
    const z = this.pz, ea = this.ea, eb = this.eb, [cx, cy, cz] = z.c, H = z.hist, N = H.length, idx = z.idx;
    const invR = 1 / Math.max(z.R, .5), D = z.D, gain = z.gain, suck = z.suck, tw = z.twist, glow = z.glow;
    let rMax = 0;
    const xf = (i, o) => {                                      // transform vertex i into P[o..o+2], glow scale -> return
      const vx = co[i * 3] - cx, vy = co[i * 3 + 1] - cy, vz = co[i * 3 + 2] - cz;
      const r = Math.sqrt(vx * vx + vy * vy + vz * vz); if (r > rMax) rMax = r;
      const u = r * invR, d = Math.min(u, 1.4) * D, d0 = Math.floor(d), f = d - d0;
      const h0 = H[(idx - d0 + N * 2) % N], h1 = H[(idx - d0 - 1 + N * 2) % N], h = h0 + (h1 - h0) * f;
      let s = 1 + gain * h * (.35 + .65 * Math.min(u, 1)) - suck * (1 - .45 * Math.min(u, 1));
      if (s < .25) s = .25;
      let x = vx * s, y = vy * s;
      if (tw > .002) { const an = tw * (1 - Math.min(u, 1)) ** 2, c = Math.cos(an), sn = Math.sin(an), x2 = x * c - y * sn; y = x * sn + y * c; x = x2; }
      P[o] = cx + x; P[o + 1] = cy + y; P[o + 2] = cz + vz * s;
      return 1 + glow * (h > 0 ? h : .3 * h);
    };
    for (let e = 0; e < ea.length; e++) {
      const a = ea[e], b = eb[e], o = e * 6;
      const sa = xf(a, o), sb = xf(b, o + 3);
      const ga = rgba[a * 4 + 3] * K * sa, gb = rgba[b * 4 + 3] * K * sb;
      C[o] = rgba[a * 4] * ga; C[o + 1] = rgba[a * 4 + 1] * ga; C[o + 2] = rgba[a * 4 + 2] * ga;
      C[o + 3] = rgba[b * 4] * gb; C[o + 4] = rgba[b * 4 + 1] * gb; C[o + 5] = rgba[b * 4 + 2] * gb;
    }
    z.Rm = Math.max(z.Rm * .995, rMax);                          // the world's size, so the wave spans it at any scale
    this.pos.needsUpdate = true; this.colb.needsUpdate = true;
  }
}

// K polylines of N points (closed loops optional) as thick neon lines: push(P[K*N*3], rgba[K*N*4], width)
export class Polylines {
  constructor(group, K, N, closed = false, width = .05) {
    this.K = K; this.N = N; this.closed = closed;
    const faces = [];
    for (let k = 0; k < K; k++) { const s = closed ? N : N - 1; for (let i = 0; i < s; i++) faces.push([k * N + i, k * N + (i + 1) % N]); }
    this.w = new WireMesh(group, K * N, faces, width);
  }
  set master(v) { this.w.master = v; }
  push(P, rgba, width) { if (width) this.w.mat.linewidth = width; this.w.push(P, rgba); }
}

// Solid neon glass: fill with the glow colour, burn brightest + white-hot at the silhouette (same as AEIOU_SOLID)
export function solidMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uObj: { value: new THREE.Vector4(1, 1, 1, 1) } },
    vertexColors: true,
    vertexShader: `
      varying vec4 vC; varying vec3 vN; varying vec3 vV;
      void main(){
        #ifdef USE_COLOR_ALPHA
          vC = color;
        #else
          vC = vec4(1.0);
        #endif
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec4 uObj; varying vec4 vC; varying vec3 vN; varying vec3 vV;
      void main(){
        float facing = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float f = pow(facing, 2.2);
        vec3 c = mix(vC.rgb * uObj.rgb, vec3(1.0), f * 0.55);
        float s = vC.a * uObj.a * (0.16 + 4.5 * f) * 1.4;
        gl_FragColor = vec4(c * s, 1.0);
      }`,
    side: THREE.DoubleSide,
  });
}

// Smooth solid tube whose path changes every frame (ropes / hoses): preallocated, parallel-transport frames
export class TubeMesh {
  constructor(group, N, sides = 10) {
    this.N = N; this.S = sides;
    const g = new THREE.BufferGeometry();
    this.p = new Float32Array(N * sides * 3); this.n = new Float32Array(N * sides * 3); this.c = new Float32Array(N * sides * 4).fill(1);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.c, 4));
    const idx = [];
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < sides; j++) {
      const a = i * sides + j, b = i * sides + (j + 1) % sides, c = (i + 1) * sides + (j + 1) % sides, d = (i + 1) * sides + j;
      idx.push(a, b, c, a, c, d);
    }
    g.setIndex(idx);
    this.mat = solidMaterial(); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; group.add(this.mesh); this.g = g;
  }
  push(pts, r, rgba, objColor) {
    const N = this.N, S = this.S;
    let nrm = null;
    for (let i = 0; i < N; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)];
      let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const tl = Math.hypot(...t) || 1e-9; t = t.map((x) => x / tl);
      if (!nrm) { const ref = Math.abs(t[2]) < .9 ? [0, 0, 1] : [1, 0, 0]; nrm = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]]; }
      const d = nrm[0] * t[0] + nrm[1] * t[1] + nrm[2] * t[2];
      nrm = [nrm[0] - d * t[0], nrm[1] - d * t[1], nrm[2] - d * t[2]]; const nl = Math.hypot(...nrm) || 1e-9; nrm = nrm.map((x) => x / nl);
      const bi = [t[1] * nrm[2] - t[2] * nrm[1], t[2] * nrm[0] - t[0] * nrm[2], t[0] * nrm[1] - t[1] * nrm[0]];
      for (let j = 0; j < S; j++) {
        const ang = j / S * Math.PI * 2, ca = Math.cos(ang), sa = Math.sin(ang), o = (i * S + j) * 3;
        const nx = ca * nrm[0] + sa * bi[0], ny = ca * nrm[1] + sa * bi[1], nz = ca * nrm[2] + sa * bi[2];
        this.n[o] = nx; this.n[o + 1] = ny; this.n[o + 2] = nz;
        this.p[o] = pts[i][0] + r * nx; this.p[o + 1] = pts[i][1] + r * ny; this.p[o + 2] = pts[i][2] + r * nz;
      }
    }
    for (let i = 0; i < N * S; i++) { this.c[i * 4] = rgba[0]; this.c[i * 4 + 1] = rgba[1]; this.c[i * 4 + 2] = rgba[2]; this.c[i * 4 + 3] = rgba[3]; }
    this.g.attributes.position.needsUpdate = true; this.g.attributes.normal.needsUpdate = true; this.g.attributes.color.needsUpdate = true;
    this.mat.uniforms.uObj.value.set(objColor[0], objColor[1], objColor[2], objColor[3]);
  }
}

// High-quality prop models exported from Blender (web3d/assets/props.glb): name -> BufferGeometry (with vec4 glow colours)
export async function loadProps(url = 'assets/props.glb') {
  const gltf = await new GLTFLoader().loadAsync(url);
  const out = {};
  gltf.scene.traverse((o) => { if (o.isMesh) out[o.name] = o.geometry; });
  return out;
}

export function neonFloor(group, n, step, z = 0) {
  const v = [], f = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) v.push([(i - n / 2) * step, (j - n / 2) * step, z]);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) f.push([j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i]);
  const w = new WireMesh(group, v.length, f, .02);
  return { w, v: Float32Array.from(v.flat()), n: v.length };
}
