// AEIOU 3D - nature worlds: SOLAR SYSTEM. The viewer is inside a neon solar system: a boiling Sun (corona, prominences,
// coronal mass ejections) and all eight planets with procedural GLSL surfaces (fbm noise, craters, bands, storms, clouds,
// city lights), day/night lit by the Sun, fresnel atmospheres, Saturn's/Uranus' rings, the Moon + Galilean moons,
// a GPU asteroid belt and a starfield. Orbits run on the beat clock; every planet's atmosphere follows its own band.
import * as THREE from 'three';
import { TAU, clamp, smooth, mod } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';

// ------------------------------------------------------------------------------------------------ GLSL helpers
const NOISE = /* glsl */`
vec3 mod289(vec3 x){ return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x){ return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x){ return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0); const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy)); vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz); vec3 l = 1.0 - g; vec3 i1 = min(g.xyz, l.zxy); vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx; vec3 x2 = x0 - i2 + C.yyy; vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857; vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z); vec4 x_ = floor(j * ns.z); vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy; vec4 y = y_ * ns.x + ns.yyyy; vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy); vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0; vec4 s1 = floor(b1) * 2.0 + 1.0; vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy; vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x); vec3 p1 = vec3(a0.zw, h.y); vec3 p2 = vec3(a1.xy, h.z); vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0); m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
float fbm(vec3 p, int oct){
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 8; i++) { if (i >= oct) break; s += a * snoise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return s;
}
vec3 hash3(vec3 p){
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453123);
}
float hash1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
// crater field: bowls with raised rims (sum of every crater touching this cell neighbourhood)
float craters(vec3 x){
  vec3 i = floor(x), f = fract(x); float h = 0.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int k = -1; k <= 1; k++) {
    vec3 g = vec3(float(k), float(y), float(z)); vec3 o = hash3(i + g);
    float rad = 0.18 + 0.32 * o.x * o.x; if (o.y > 0.75) continue;
    float q = length(g + o - f) / rad;
    float rim = 0.55 * exp(-pow((q - 1.0) / 0.16, 2.0));
    h += q < 1.0 ? (q * q - 1.0) * 0.7 + rim : rim + 0.12 * exp(-(q - 1.0) * 2.5) * (1.0 - step(2.5, q));
  }
  return h;
}
vec3 rotZ(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }
float gridLine(float x, float stp){ float t = x / stp; float d = abs(fract(t - 0.5) - 0.5); float w = fwidth(t); return 1.0 - smoothstep(0.0, w * 1.3, d); }
`;

const PLANET_VS = /* glsl */`
varying vec3 vP; varying vec3 vN; varying vec3 vW;
void main(){
  vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

// TYPE: 1 rocky/cratered (Mercury, Moon, Galilean moons), 2 Venus, 3 Earth, 4 Mars, 5 Jupiter, 6 Saturn, 7 Uranus, 8 Neptune
const PLANET_FS = /* glsl */`
uniform mat4 modelMatrix;
uniform float uTime, uMaster, uBand, uKick, uGrid, uSpin;
uniform vec3 uTint, uAtmo, uBase, uSunW; uniform vec2 uCme; uniform vec4 uParam;
varying vec3 vP; varying vec3 vN; varying vec3 vW;
${NOISE}
void main(){
  vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW); vec3 L = normalize(uSunW - vW);
  if (!gl_FrontFacing) N = -N;
  float ndl = dot(N, L), mu = max(dot(N, V), 0.0);
  vec3 p = normalize(vP); float lat = asin(clamp(p.z, -1.0, 1.0)); float lon = atan(p.y, p.x);
  float t = uTime, seed = uParam.z;
  vec3 alb = vec3(0.5); vec3 emis = vec3(0.0); float spec = 0.0; float relief = 0.0; float limb = 0.0;
#if TYPE == 1
  // cratered rock: mottled fbm + two octaves of craters, relief-shaded toward the Sun (object-space sun direction)
  vec3 Lo = normalize(transpose(mat3(modelMatrix)) * L); vec3 Lt = normalize(Lo - p * dot(Lo, p) + 1e-5);
  float cs = uParam.x;
  float h0 = craters(p * cs + seed) + 0.5 * craters(p * cs * 2.7 + seed + 3.1);
  float h1 = craters((p + Lt * 0.012) * cs + seed) + 0.5 * craters((p + Lt * 0.012) * cs * 2.7 + seed + 3.1);
  relief = clamp((h1 - h0) * 1.6, -0.8, 0.8);
  float m = fbm(p * 3.0 + seed, 5);
  alb = uBase * (0.78 + 0.3 * m) * (1.0 + 0.22 * h0);
  float maria = smoothstep(0.05, 0.25, fbm(p * 1.4 + seed * 1.3, 4)) * uParam.y;
  alb = mix(alb, uBase * 0.42, maria);
  alb += vec3(0.12) * exp(-pow(h0 - 0.45, 2.0) * 30.0) * 0.5;       // bright crater rims / rays
#elif TYPE == 2
  // Venus: a thick creamy cloud deck in sheared, swirling bands
  vec3 q = rotZ(p, t * 0.05 * (1.0 + 0.5 * cos(lat * 2.0)));
  float sw = fbm(vec3(q.xy * 1.6, q.z * 5.0) + vec3(0.0, 0.0, t * 0.02), 5);
  float bands = sin(lat * 9.0 + 3.0 * sw + 1.5 * fbm(q * 4.0, 4));
  float c = 0.5 + 0.5 * bands; c = mix(c, 0.5 + 0.5 * fbm(q * 8.0 + 2.0, 4), 0.35);
  alb = mix(vec3(0.78, 0.6, 0.36), vec3(1.0, 0.92, 0.72), c) * 0.95;
  limb = 1.0;
#elif TYPE == 3
  // Earth: fbm continents, shallow seas, deserts, mountains, ice caps, moving clouds, ocean glint, city lights
  float n = fbm(p * 1.7 + seed, 7);
  float land = smoothstep(0.03, 0.07, n);
  vec3 ocean = mix(vec3(0.005, 0.03, 0.14), vec3(0.02, 0.16, 0.36), smoothstep(-0.25, 0.03, n));
  float veg = fbm(p * 4.5 + 7.0, 5);
  float desert = exp(-pow((abs(lat) - 0.42) / 0.16, 2.0)) * smoothstep(-0.15, 0.25, veg);
  vec3 landc = mix(vec3(0.06, 0.2, 0.05), vec3(0.16, 0.3, 0.08), 0.5 + 0.5 * veg);
  landc = mix(landc, vec3(0.62, 0.47, 0.26), desert);
  landc = mix(landc, vec3(0.32, 0.26, 0.2), smoothstep(0.28, 0.45, n));
  alb = mix(ocean, landc, land);
  float ice = smoothstep(0.8, 0.88, abs(p.z) + 0.06 * fbm(p * 9.0, 3));
  alb = mix(alb, vec3(0.85, 0.9, 0.96), ice);
  vec3 cq = rotZ(p, t * 0.03);
  float cl = fbm(cq * 2.6 + vec3(0.0, 0.0, t * 0.01), 6) + 0.18 * sin(lat * 6.0 + fbm(cq * 1.5, 3) * 2.0);
  cl = smoothstep(0.02, 0.55, cl);
  spec = (1.0 - land) * (1.0 - ice) * (1.0 - cl) * pow(max(dot(reflect(-L, N), V), 0.0), 36.0) * 0.55;
  float night = 1.0 - smoothstep(-0.25, 0.05, ndl);
  float city = smoothstep(0.55, 0.9, 0.5 + 0.5 * snoise(p * 90.0)) * smoothstep(0.1, 0.6, 0.5 + 0.5 * snoise(p * 11.0 + 4.0));
  city *= land * (1.0 - ice) * (1.0 - 0.75 * cl) * smoothstep(0.03, 0.1, n);
  emis += vec3(1.0, 0.62, 0.25) * city * night * (0.9 + 0.5 * uKick);
  alb = mix(alb, vec3(0.95), cl * 0.85);
#elif TYPE == 4
  // Mars: rusty fbm terrain, dark albedo regions, a canyon scar, craters, white polar caps
  float n = fbm(p * 2.4 + seed, 6), m = fbm(p * 7.0, 4);
  alb = mix(vec3(0.42, 0.13, 0.05), vec3(0.8, 0.38, 0.17), smoothstep(-0.35, 0.4, n)) * (0.85 + 0.3 * m);
  alb = mix(alb, vec3(0.24, 0.1, 0.06), smoothstep(0.18, 0.4, fbm(p * 1.3 + 11.0, 4)) * 0.8);
  float valles = exp(-pow((p.z + 0.12 + 0.03 * snoise(p * 6.0)) / 0.025, 2.0)) * smoothstep(0.3, 0.0, abs(lon - 1.2) - 0.5);
  alb *= 1.0 - 0.55 * valles;
  float h0 = craters(p * 9.0 + seed); alb *= 1.0 + 0.15 * h0;
  float cap = smoothstep(0.84, 0.9, abs(p.z) + 0.05 * m);
  alb = mix(alb, vec3(0.92, 0.9, 0.88), cap);
#elif TYPE == 5
  // Jupiter: differential band flow, turbulent belt edges, festoons, the Great Red Spot, white ovals
  float z = p.z;
  vec3 q = rotZ(p, t * 0.06 * sin(z * 16.0) + t * 0.02);
  float turb = fbm(q * vec3(3.0, 3.0, 11.0) + vec3(0.0, 0.0, t * 0.012), 6);
  float fine = fbm(q * vec3(9.0, 9.0, 34.0) + 5.0, 4);
  float b = sin(z * 15.0 + turb * 1.6 + fine * 0.35);
  vec3 belt = vec3(0.6, 0.36, 0.22), zone = vec3(0.95, 0.88, 0.74);
  alb = mix(belt, zone, smoothstep(-0.35, 0.35, b));
  alb = mix(alb, vec3(0.78, 0.55, 0.35), 0.35 * smoothstep(0.2, 0.9, sin(z * 4.0 + 1.0)));
  alb *= 0.9 + 0.2 * fine;
  alb = mix(alb, vec3(0.42, 0.4, 0.42), smoothstep(0.62, 0.95, abs(z)));
  // Great Red Spot (fixed in the rotating frame)
  float lat0 = -0.39, lon0 = 1.0;
  float dl = mod(lon - lon0 + 3.14159265, 6.2831853) - 3.14159265;
  vec2 e = vec2(dl * cos(lat) / 0.24, (lat - lat0) / 0.1); float r = length(e);
  float ang = (1.0 - smoothstep(0.0, 1.0, r)) * 4.0 + t * 0.6;
  vec2 er = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * e;
  float sd = fbm(vec3(er * 2.2, 3.0), 4);
  vec3 grs = mix(vec3(0.72, 0.24, 0.1), vec3(0.88, 0.45, 0.25), 0.5 + 0.5 * sd);
  alb = mix(alb, grs, 1.0 - smoothstep(0.75, 1.0, r));
  alb = mix(alb, vec3(0.98, 0.9, 0.8), exp(-pow((r - 1.12) / 0.12, 2.0)) * 0.6);
  for (int i = 0; i < 5; i++) {   // white ovals of the southern belt
    float lo = float(i) * 1.25 + 0.4 + t * 0.02; float dd = mod(lon - lo + 3.14159265, 6.2831853) - 3.14159265;
    float rr = length(vec2(dd * cos(lat) / 0.06, (lat + 0.6) / 0.04));
    alb = mix(alb, vec3(0.98, 0.95, 0.9), (1.0 - smoothstep(0.6, 1.0, rr)) * 0.85);
  }
  limb = 1.0;
#elif TYPE == 6
  // Saturn: soft golden bands, fine streaks, the north-polar hexagon
  float z = p.z;
  vec3 q = rotZ(p, t * 0.04 * sin(z * 12.0));
  float turb = fbm(q * vec3(2.5, 2.5, 14.0) + vec3(0.0, 0.0, t * 0.01), 5);
  float b = sin(z * 22.0 + turb * 1.1);
  alb = mix(vec3(0.76, 0.62, 0.4), vec3(0.95, 0.86, 0.64), 0.5 + 0.5 * b);
  alb *= 0.92 + 0.12 * fbm(q * vec3(6.0, 6.0, 40.0), 3);
  alb = mix(alb, vec3(0.55, 0.6, 0.62), smoothstep(0.75, 0.97, z) * 0.6);
  vec2 hp = p.xy / (1.0 + z); float ha = atan(hp.y, hp.x) + t * 0.05;
  float hex = length(hp) * cos(3.14159265 / 6.0) / cos(mod(ha, 1.0471976) - 0.5235988);
  alb = mix(alb, vec3(0.35, 0.45, 0.5), (1.0 - smoothstep(0.1, 0.12, hex)) * step(0.0, z) * 0.7);
  alb += vec3(0.25, 0.2, 0.1) * exp(-pow((hex - 0.115) / 0.006, 2.0)) * step(0.0, z);
  limb = 1.0;
#elif TYPE == 7
  // Uranus: pale cyan, almost featureless, faint bands and a bright polar hood
  float z = p.z;
  float b = sin(z * 12.0 + 0.6 * fbm(rotZ(p, t * 0.03) * vec3(2.0, 2.0, 8.0), 4));
  alb = mix(vec3(0.5, 0.82, 0.86), vec3(0.62, 0.9, 0.92), 0.5 + 0.5 * b);
  alb = mix(alb, vec3(0.78, 0.95, 0.96), smoothstep(0.55, 0.95, z) * 0.6);
  limb = 1.0;
#else
  // Neptune: deep blue bands, the Great Dark Spot, bright cirrus streaks
  float z = p.z;
  vec3 q = rotZ(p, t * 0.08 * sin(z * 10.0));
  float turb = fbm(q * vec3(2.5, 2.5, 10.0) + vec3(0.0, 0.0, t * 0.015), 5);
  float b = sin(z * 11.0 + turb * 1.4);
  alb = mix(vec3(0.06, 0.16, 0.55), vec3(0.16, 0.34, 0.85), 0.5 + 0.5 * b);
  float dl = mod(lon - 2.0 + 3.14159265, 6.2831853) - 3.14159265;
  float r = length(vec2(dl * cos(lat) / 0.22, (lat + 0.35) / 0.1));
  alb = mix(alb, vec3(0.02, 0.06, 0.25), 1.0 - smoothstep(0.7, 1.0, r));
  float cir = smoothstep(0.35, 0.75, fbm(q * vec3(4.0, 4.0, 30.0) + 7.0, 4)) * (exp(-pow((abs(lat) - 0.55) / 0.15, 2.0)) + exp(-pow((r - 1.2) / 0.2, 2.0)));
  alb = mix(alb, vec3(0.85, 0.92, 1.0), cir * 0.8);
  limb = 1.0;
#endif
  // lighting: lambert with a soft terminator, crater relief, gas-giant limb darkening
  float dif = smoothstep(-0.06, 1.0, ndl) * (1.0 - relief * smoothstep(0.0, 0.3, ndl));
  if (limb > 0.0) dif *= mix(0.55, 1.0, pow(mu, 0.45));
  vec3 col = alb * (0.025 + 0.78 * dif) + vec3(spec) + emis;
  col += uTint * 0.012;
  // neon: fresnel rim (atmosphere colour on the day side, palette tint all round), lat/long hints, the CME wave
  float f = pow(1.0 - mu, 3.0); float day = smoothstep(-0.25, 0.45, ndl);
  float cme = exp(-pow((length(vW - uSunW) - uCme.x) / 1.4, 2.0)) * uCme.y;
  col += f * (uAtmo * (0.18 + 1.3 * uBand) * (0.25 + 0.75 * day) + uTint * (0.12 + 0.35 * uKick) + vec3(1.0, 0.6, 0.3) * cme * 1.5);
  float gridv = max(gridLine(lat, 0.2617994) * (1.0 - smoothstep(0.92, 1.0, abs(p.z))), gridLine(lon, 0.2617994) * (1.0 - smoothstep(0.85, 0.97, abs(p.z))));
  col += uTint * gridv * uGrid * (0.012 + 0.08 * (1.0 - day) + 0.12 * uBand);
  gl_FragColor = vec4(col * uMaster, 1.0);
}`;

// atmosphere halo: back faces of a slightly larger shell, brightest at the planet's limb
const ATMO_FS = /* glsl */`
uniform mat4 modelMatrix;
uniform float uMaster, uBand, uK, uKick; uniform vec3 uAtmo, uTint, uSunW; uniform vec2 uCme;
varying vec3 vP; varying vec3 vN; varying vec3 vW;
void main(){
  vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW); vec3 L = normalize(uSunW - vW);
  vec3 C = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float sc = length(modelMatrix[0].xyz);
  float inside = smoothstep(sc * 1.05, sc * 1.6, length(cameraPosition - C));
  float k = clamp(-dot(N, V) / uK, 0.0, 1.0); float I = pow(k, 2.2);
  float day = smoothstep(-0.35, 0.5, dot(N, L));
  float cme = exp(-pow((length(vW - uSunW) - uCme.x) / 1.4, 2.0)) * uCme.y;
  vec3 c = mix(uAtmo, uTint, 0.3) * I * ((0.12 + 0.88 * day) * (0.35 + 1.4 * uBand) + 0.3 * uKick) + vec3(1.0, 0.55, 0.25) * I * cme * 2.0;
  gl_FragColor = vec4(c * inside * uMaster, 1.0);
}`;

const SUN_FS = /* glsl */`
uniform float uTime, uMaster, uKick, uFlare, uBass; uniform vec3 uTint;
varying vec3 vP; varying vec3 vN; varying vec3 vW;
${NOISE}
void main(){
  vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW); float mu = abs(dot(N, V));
  vec3 p = normalize(vP); float t = uTime;
  vec3 q = p * 2.6;
  vec3 w = vec3(fbm(q + vec3(0.0, 0.0, t * 0.11), 4), fbm(q + vec3(5.2, 1.3, -t * 0.09), 4), fbm(q + vec3(9.1, 4.7, t * 0.07), 4));
  float n = fbm(q * 1.6 + w * 1.8 + vec3(t * 0.04), 6);                     // boiling convection cells
  float g1 = 0.5 + 0.5 * snoise(p * 42.0 + w * 2.0 + vec3(0.0, 0.0, t * 0.5));  // granulation
  float g2 = 0.5 + 0.5 * snoise(p * 95.0 - vec3(t * 0.7));
  float heat = 0.52 + 0.42 * n + 0.14 * g1 + 0.06 * g2;
  float spot = smoothstep(0.42, 0.55, fbm(p * 2.2 + vec3(7.0, 0.0, t * 0.01), 4)) * (1.0 - smoothstep(0.35, 0.55, abs(p.z)));
  heat *= 1.0 - 0.75 * spot;
  float fac = smoothstep(0.55, 0.8, 0.5 + 0.5 * snoise(p * 7.0 + vec3(t * 0.05))) * 0.25;   // bright faculae
  heat += fac * (1.0 - spot);
  vec3 c = mix(vec3(0.35, 0.04, 0.0), vec3(0.95, 0.38, 0.04), smoothstep(0.15, 0.6, heat));
  c = mix(c, vec3(1.0, 0.78, 0.4), smoothstep(0.62, 0.98, heat));
  c = mix(c, c * (0.5 + uTint), 0.22);
  c *= 0.45 + 0.55 * pow(mu, 0.55);                                           // limb darkening
  c *= 0.78 + 0.3 * uKick + 0.45 * uFlare + 0.12 * uBass;
  c += mix(vec3(1.0, 0.5, 0.15), uTint, 0.5) * pow(1.0 - mu, 2.5) * (0.45 + 0.6 * uKick + uFlare);
  gl_FragColor = vec4(c * uMaster, 1.0);
}`;

const BILL_VS = /* glsl */`
uniform float uSize; varying vec2 vUv;
void main(){
  vUv = uv; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  c.xy += position.xy * uSize; gl_Position = projectionMatrix * c;
}`;
const CORONA_FS = /* glsl */`
uniform float uTime, uMaster, uBass, uKick, uFlare, uScale; uniform vec3 uTint; varying vec2 vUv;
${NOISE}
void main(){
  vec2 uv = vUv * 2.0 - 1.0; float r = length(uv) * uScale; float a = atan(uv.y, uv.x);
  if (r > uScale) discard;
  vec3 ad = vec3(cos(a), sin(a), 0.0);
  float streak = 0.5 + 0.5 * fbm(vec3(ad.xy * 2.5, r * 0.35 - uTime * 0.25), 5);
  float rays = pow(0.5 + 0.5 * snoise(vec3(ad.xy * 9.0, uTime * 0.15)), 3.0);
  float fall = 2.3 - 1.0 * uBass - 0.6 * uFlare;
  float g = exp(-(r - 1.0) * fall) * (0.35 + 0.9 * streak + 0.8 * rays) + 0.9 * exp(-(r - 1.0) * 10.0);
  g *= smoothstep(0.92, 1.0, r) * (1.0 - smoothstep(uScale * 0.55, uScale, r));
  vec3 col = mix(vec3(1.0, 0.5, 0.12), uTint, 0.45 + 0.2 * streak);
  gl_FragColor = vec4(col * g * (0.22 + 0.55 * uBass + 0.25 * uKick + 0.8 * uFlare) * uMaster, 1.0);
}`;

const PROM_VS = /* glsl */`
uniform float uTime, uKick, uFlare, uR, uPx; attribute vec3 aD; attribute vec3 aT; attribute vec4 aS;
varying float vB; varying float vH;
void main(){
  float s = aS.x, seed = aS.z;
  float life = fract(uTime * (0.03 + 0.05 * seed) + seed * 7.13);
  float act = sin(3.14159265 * life);
  float pick = step(0.55, fract(seed * 13.7));
  float h = uR * (0.1 + 0.32 * seed) * (0.35 + 0.65 * act) * (1.0 + 0.9 * uKick * pick + 2.2 * uFlare);
  float span = 0.12 + 0.22 * fract(seed * 3.7);
  vec3 dir = normalize(aD + aT * (s - 0.5) * span * 2.0);
  vec3 side = normalize(cross(aD, aT));
  float arc = sin(3.14159265 * s);
  float tw = sin(s * 9.0 + uTime * 1.5 + seed * 20.0);
  vec3 pos = dir * (uR * 0.995 + h * pow(arc, 0.8)) + side * (aS.y * 0.03 * uR * (0.3 + arc) + tw * 0.04 * uR * arc) + dir * aS.w * 0.02 * uR;
  vec4 mv = modelViewMatrix * vec4(pos, 1.0); gl_Position = projectionMatrix * mv;
  float flow = 0.5 + 0.5 * sin(s * 40.0 - uTime * 5.0 + seed * 30.0);
  vB = (0.25 + 0.75 * flow) * (0.3 + 0.7 * act) * (0.6 + 0.8 * uKick * pick + 1.5 * uFlare);
  vH = arc;
  gl_PointSize = clamp(uR * 0.028 * uPx / -mv.z, 1.0, 9.0);
}`;
const PROM_FS = /* glsl */`
uniform float uMaster; uniform vec3 uTint; varying float vB; varying float vH;
void main(){
  vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(d));
  vec3 c = mix(vec3(1.0, 0.35, 0.08), mix(vec3(1.0, 0.75, 0.4), uTint, 0.4), vH);
  gl_FragColor = vec4(c * a * vB * 0.35 * uMaster, 1.0);
}`;

const CME_FS = /* glsl */`
uniform float uTime, uMaster, uAmp; uniform vec3 uTint;
varying vec3 vP; varying vec3 vN; varying vec3 vW;
${NOISE}
void main(){
  vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);
  float f = pow(1.0 - abs(dot(N, V)), 2.0);
  vec3 p = normalize(vP);
  float n = fbm(p * 3.5 + vec3(uTime * 0.3), 5);
  float fil = pow(0.5 + 0.5 * n, 3.0) * 2.0;
  vec3 c = mix(vec3(1.0, 0.45, 0.12), uTint, 0.5 + 0.3 * n);
  gl_FragColor = vec4(c * (0.04 + f * 0.9) * fil * uAmp * uMaster, 1.0);
}`;

const RING_VS = /* glsl */`
varying vec3 vL; varying vec3 vW;
void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const RING_FS = /* glsl */`
uniform float uTime, uMaster, uHat, uBand, uPR, uKick; uniform vec3 uTint, uSunW, uPW; uniform vec2 uCme;
varying vec3 vL; varying vec3 vW;
float h1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); return mix(h1(i), h1(i + 1.0), f * f * (3.0 - 2.0 * f)); }
float band(float r, float a, float b, float e){ return smoothstep(a - e, a + e, r) * (1.0 - smoothstep(b - e, b + e, r)); }
void main(){
  float r = length(vL.xy); float th = atan(vL.y, vL.x);
  float rl = 0.55 * n1(r * 260.0) + 0.3 * n1(r * 900.0) + 0.15 * (0.5 + 0.5 * sin(r * 2300.0));   // ringlets
  float d = 0.0; vec3 col;
#if RING == 1
  d += band(r, 1.11, 1.235, 0.01) * 0.06;                                   // D
  d += band(r, 1.235, 1.525, 0.006) * (0.18 + 0.2 * rl);                    // C
  d += band(r, 1.525, 1.95, 0.004) * (0.6 + 0.4 * rl) * (0.8 + 0.2 * smoothstep(1.55, 1.75, r));   // B
  d += band(r, 1.95, 2.025, 0.003) * 0.04 * rl;                             // Cassini division (nearly empty)
  d += band(r, 2.025, 2.27, 0.003) * (0.45 + 0.3 * rl);                     // A
  d *= 1.0 - (1.0 - smoothstep(0.004, 0.008, abs(r - 2.214)));               // Encke gap
  d *= 1.0 - (1.0 - smoothstep(0.001, 0.003, abs(r - 2.262))) * 0.8;         // Keeler gap
  d += exp(-pow((r - 2.325) / 0.005, 2.0)) * (0.5 + 0.4 * sin(th * 7.0 + uTime));   // F ring, clumpy
  col = mix(vec3(0.62, 0.52, 0.4), vec3(0.95, 0.86, 0.7), smoothstep(1.4, 1.9, r));
  col = mix(col, vec3(0.8, 0.75, 0.68), smoothstep(2.0, 2.3, r));
#else
  float rr[9] = float[9](1.64, 1.67, 1.70, 1.79, 1.84, 1.86, 1.93, 2.0, 2.04);
  for (int i = 0; i < 9; i++) d += exp(-pow((r - rr[i]) / (i == 7 ? 0.009 : 0.0035), 2.0)) * (i == 7 ? 0.7 : 0.45);
  col = vec3(0.6, 0.75, 0.8);
#endif
  col = mix(col, uTint, 0.22);
  // the planet's shadow across the rings
  vec3 S = normalize(uSunW - vW); vec3 oc = uPW - vW; float tca = dot(oc, S);
  float d2 = dot(oc, oc) - tca * tca; float sh = tca > 0.0 ? smoothstep(uPR * uPR * 0.85, uPR * uPR * 1.05, d2) : 1.0;
  float lit = 0.12 + 0.88 * sh;
  float sp = h1(floor(r * 700.0) * 13.1 + floor(th * 260.0) * 7.7 + floor(uTime * 24.0) * 3.3);
  float spark = step(0.992, sp) * uHat * 3.0;
  float wave = uHat * 0.4 * pow(0.5 + 0.5 * sin(r * 90.0 - uTime * 30.0), 6.0);
  float cme = exp(-pow((length(vW - uSunW) - uCme.x) / 1.4, 2.0)) * uCme.y;
  vec3 c = col * d * (0.55 * lit + spark + wave + 0.35 * uBand + 0.15 * uKick) + vec3(1.0, 0.6, 0.3) * d * cme;
  gl_FragColor = vec4(c * uMaster, 1.0);
}`;

const STAR_VS = /* glsl */`
uniform float uTime, uHat, uPx; attribute vec4 aC; varying vec3 vC; varying float vB;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
  float r = aC.w;
  float tw = 0.65 + 0.35 * sin(uTime * (1.0 + 4.0 * fract(r * 17.0)) + r * 60.0);
  vB = tw * (0.5 + 1.6 * uHat * step(0.85, fract(r * 31.0)));
  vC = aC.rgb;
  gl_PointSize = clamp((0.6 + 2.2 * r * r) * uPx / 500.0, 1.0, 4.0);
}`;
const STAR_FS = /* glsl */`
uniform float uMaster; varying vec3 vC; varying float vB;
void main(){ vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.05, length(d)); gl_FragColor = vec4(vC * vB * a * uMaster, 1.0); }`;

const BELT_VS = /* glsl */`
uniform float uClock, uTime, uKick, uMid, uHat, uPx, uCmeR, uCmeA; attribute vec4 aO; attribute vec4 aX;
varying vec3 vC; varying float vB;
uniform vec3 uT0, uT1;
void main(){
  float r = aO.x; float ang = aO.y + uClock * 0.42 * pow(5.0 / r, 1.2);
  vec3 pos = vec3(cos(ang) * r, sin(ang) * r, aO.z);
  vec4 mv = modelViewMatrix * vec4(pos, 1.0); gl_Position = projectionMatrix * mv;
  float rnd = aO.w;
  float ripple = exp(-pow((r - 12.3 - 3.4 * fract(uTime * 0.5)) / 0.5, 2.0)) * uKick;
  float cme = exp(-pow((r - uCmeR) / 1.2, 2.0)) * uCmeA;
  vC = mix(mix(vec3(0.55, 0.48, 0.42), uT0, 0.45), uT1, step(0.93, rnd) * 0.7);
  vB = 0.35 + 0.5 * uMid + 1.3 * ripple + 2.0 * cme + 1.6 * uHat * step(0.97, fract(rnd * 57.0));
  gl_PointSize = clamp(aX.x * uPx / -mv.z, 1.0, 7.0);
}`;
const BELT_FS = /* glsl */`
uniform float uMaster; varying vec3 vC; varying float vB;
void main(){ vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.1, length(d)); gl_FragColor = vec4(vC * vB * a * 0.6 * uMaster, 1.0); }`;

// ------------------------------------------------------------------------------------------------ the bodies
// orbit radius, body radius, axial tilt, spin (rad/beat), type, real atmosphere colour, spectrum bins [lo, hi), base colour
const PLANETS = [
  { name: 'MERCURY', a: 5.0, R: .32, tilt: .03, spin: .03, type: 1, atmo: [.75, .7, .65], bins: [40, 48], base: [.55, .53, .5], param: [7, 0, 3.1, 0] },
  { name: 'VENUS', a: 6.8, R: .55, tilt: 3.09, spin: .02, type: 2, atmo: [1, .85, .5], bins: [33, 40] },
  { name: 'EARTH', a: 8.8, R: .6, tilt: .41, spin: .14, type: 3, atmo: [.3, .6, 1], bins: [26, 33], param: [0, 0, 1.7, 0] },
  { name: 'MARS', a: 10.9, R: .42, tilt: .44, spin: .13, type: 4, atmo: [1, .5, .35], bins: [19, 26], param: [0, 0, 5.3, 0] },
  { name: 'JUPITER', a: 17.6, R: 1.75, tilt: .05, spin: .3, type: 5, atmo: [1, .78, .55], bins: [12, 19] },
  { name: 'SATURN', a: 21.8, R: 1.45, tilt: .47, spin: .28, type: 6, atmo: [1, .9, .6], bins: [7, 12] },
  { name: 'URANUS', a: 25.6, R: .95, tilt: 1.71, spin: -.2, type: 7, atmo: [.5, .95, 1], bins: [3, 7] },
  { name: 'NEPTUNE', a: 28.8, R: .9, tilt: .49, spin: .19, type: 8, atmo: [.3, .5, 1], bins: [0, 3] },
];
const MOONS = [   // [parent index, orbit radius, body radius, base colour, crater scale, maria, rad/beat]
  [2, 1.25, .16, [.62, .6, .58], 9, .9, .5],
  [4, 2.35, .1, [.85, .72, .3], 5, .6, 1.1], [4, 2.75, .09, [.85, .82, .78], 4, .2, .8],
  [4, 3.25, .14, [.55, .52, .48], 7, .5, .55], [4, 3.75, .13, [.36, .33, .3], 10, .3, .4],
];
const SUN_R = 3.0;

export class SolarSystem extends World {
  static title = 'SOLAR SYSTEM'; static flavors = { psy: 1.3, techno: .8, peak: 1.1 }; static calm = .7;
  constructor(s) {
    super(s);
    this.mats = []; this.tmpV = new THREE.Vector3();
    const geoHi = new THREE.SphereGeometry(1, 256, 128); geoHi.rotateX(Math.PI / 2);    // poles on local Z
    const geoMid = new THREE.SphereGeometry(1, 96, 48); geoMid.rotateX(Math.PI / 2);
    this.sys = new THREE.Group(); this.group.add(this.sys);
    const sunW = new THREE.Vector3(0, 0, 0), cme = new THREE.Vector2(0, 0);
    const shared = { uSunW: { value: sunW }, uCme: { value: cme } };
    this.sunW = sunW; this.cme = cme;
    const mk = (o) => { const m = new THREE.ShaderMaterial({ toneMapped: false, ...o }); m.uniforms.uMaster = { value: 1 }; this.mats.push(m); return m; };
    // --- the Sun: boiling surface, corona billboard, prominence loops, CME shell
    this.sunMat = mk({ uniforms: { uTime: { value: 0 }, uKick: { value: 0 }, uFlare: { value: 0 }, uBass: { value: 0 }, uTint: { value: new THREE.Color(1, .6, .2) } }, vertexShader: PLANET_VS, fragmentShader: SUN_FS, side: THREE.DoubleSide });
    this.sun = new THREE.Mesh(geoHi, this.sunMat); this.sun.scale.setScalar(SUN_R); this.sys.add(this.sun);
    this.corMat = mk({ uniforms: { uTime: { value: 0 }, uBass: { value: 0 }, uKick: { value: 0 }, uFlare: { value: 0 }, uScale: { value: 4.2 }, uSize: { value: SUN_R * 4.2 }, uTint: { value: new THREE.Color(1, .6, .2) } },
      vertexShader: BILL_VS, fragmentShader: CORONA_FS, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.corona = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.corMat); this.corona.frustumCulled = false; this.sys.add(this.corona);
    {
      const ARCS = 30, NS = 220, ST = 5, n = ARCS * NS * ST;
      const aD = new Float32Array(n * 3), aT = new Float32Array(n * 3), aS = new Float32Array(n * 4), pos = new Float32Array(n * 3);
      let o = 0;
      for (let k = 0; k < ARCS; k++) {
        const z = Math.random() * 1.4 - .7, ph = Math.random() * TAU, rr = Math.sqrt(1 - z * z);
        const d = [rr * Math.cos(ph), rr * Math.sin(ph), z];
        let t = [-Math.sin(ph), Math.cos(ph), 0]; const tw = Math.random() * TAU, e2 = [d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0]];
        t = [0, 1, 2].map((i) => t[i] * Math.cos(tw) + e2[i] * Math.sin(tw));
        const seed = Math.random();
        for (let j = 0; j < NS; j++) for (let s = 0; s < ST; s++, o++) {
          aD.set(d, o * 3); aT.set(t, o * 3); aS.set([j / (NS - 1), (Math.random() - .5) * 2, seed, (Math.random() - .5)], o * 4);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.BufferAttribute(aD, 3));
      g.setAttribute('aT', new THREE.BufferAttribute(aT, 3)); g.setAttribute('aS', new THREE.BufferAttribute(aS, 4));
      this.promMat = mk({ uniforms: { uTime: { value: 0 }, uKick: { value: 0 }, uFlare: { value: 0 }, uR: { value: SUN_R }, uPx: { value: 800 }, uTint: { value: new THREE.Color(1, .6, .2) } },
        vertexShader: PROM_VS, fragmentShader: PROM_FS, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      this.prom = new THREE.Points(g, this.promMat); this.prom.frustumCulled = false; this.sys.add(this.prom);
      this.promN = n;
    }
    this.cmeMat = mk({ uniforms: { uTime: { value: 0 }, uAmp: { value: 0 }, uTint: { value: new THREE.Color(1, .6, .2) } }, vertexShader: PLANET_VS, fragmentShader: CME_FS,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.cmeMesh = new THREE.Mesh(geoMid, this.cmeMat); this.cmeMesh.visible = false; this.sys.add(this.cmeMesh);
    // --- planets: pivot (orbit position) > tilt (axial tilt) > body (spin) + atmosphere shell + rings
    const planetMat = (type, P, base, param) => mk({
      defines: { TYPE: type },
      uniforms: { ...shared, uTime: { value: 0 }, uBand: { value: 0 }, uKick: { value: 0 }, uGrid: { value: 1 }, uSpin: { value: 0 },
        uTint: { value: new THREE.Color() }, uAtmo: { value: new THREE.Color(...P.atmo) }, uBase: { value: new THREE.Color(...(base || [.5, .5, .5])) },
        uParam: { value: new THREE.Vector4(...(param || [0, 0, Math.random() * 10, 0])) } },
      vertexShader: PLANET_VS, fragmentShader: PLANET_FS,
    });
    const atmoMat = (P, s) => mk({
      uniforms: { ...shared, uBand: { value: 0 }, uKick: { value: 0 }, uK: { value: Math.sqrt(1 - 1 / (s * s)) }, uAtmo: { value: new THREE.Color(...P.atmo) }, uTint: { value: new THREE.Color() } },
      vertexShader: PLANET_VS, fragmentShader: ATMO_FS, side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.P = PLANETS.map((P, i) => {
      const pivot = new THREE.Group(), tilt = new THREE.Group(); this.sys.add(pivot); pivot.add(tilt);
      tilt.rotation.x = P.tilt; tilt.rotation.z = Math.random() * TAU;
      const mat = planetMat(P.type, P, P.base, P.param);
      const body = new THREE.Mesh(geoHi, mat); body.scale.setScalar(P.R); tilt.add(body);
      const sA = P.type >= 5 ? 1.08 : P.type === 1 ? 1.06 : 1.12;
      const am = atmoMat(P, sA); const atmo = new THREE.Mesh(geoMid, am); atmo.scale.setScalar(P.R * sA); tilt.add(atmo);
      let ring = null;
      if (P.type === 6 || P.type === 7) {
        const rg = P.type === 6 ? new THREE.RingGeometry(1.1, 2.36, 512, 6) : new THREE.RingGeometry(1.6, 2.08, 512, 2);
        const rm = mk({ defines: { RING: P.type === 6 ? 1 : 2 },
          uniforms: { ...shared, uTime: { value: 0 }, uHat: { value: 0 }, uBand: { value: 0 }, uKick: { value: 0 }, uPR: { value: P.R }, uTint: { value: new THREE.Color() }, uPW: { value: new THREE.Vector3() } },
          vertexShader: RING_VS, fragmentShader: RING_FS, side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
        ring = new THREE.Mesh(rg, rm); ring.scale.setScalar(P.R); tilt.add(ring);
      }
      return { ...P, i, pivot, tilt, body, mat, atmo, am, ring, ph: Math.random() * TAU, band: 0, pos: [0, 0, 0], wpos: new THREE.Vector3() };
    });
    this.moons = MOONS.map(([pi, a, R, base, cs, maria, w]) => {
      const mat = planetMat(1, { atmo: [.6, .6, .6] }, base, [cs, maria, Math.random() * 10, 0]);
      const body = new THREE.Mesh(R > .12 ? geoHi : geoMid, mat); body.scale.setScalar(R); this.sys.add(body);
      return { pi, a, R, w, mat, body, ph: Math.random() * TAU };
    });
    // --- asteroid belt (GPU points, Keplerian shear in the vertex shader)
    {
      const n = 42000, pos = new Float32Array(n * 3), aO = new Float32Array(n * 4), aX = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        const u = Math.random() + Math.random() + Math.random() - 1.5;
        const r = 13.9 + u * 1.15 + (Math.random() < .08 ? (Math.random() - .5) * 3 : 0);
        aO.set([r, Math.random() * TAU, (Math.random() - .5) * .5 * (1 + Math.abs(u)), Math.random()], i * 4);
        const big = Math.random() < .03;
        aX[i * 4] = big ? .07 + Math.random() * .05 : .022 + Math.random() * .028;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aO', new THREE.BufferAttribute(aO, 4)); g.setAttribute('aX', new THREE.BufferAttribute(aX, 4));
      this.beltMat = mk({ uniforms: { uClock: { value: 0 }, uTime: { value: 0 }, uKick: { value: 0 }, uMid: { value: 0 }, uHat: { value: 0 }, uPx: { value: 800 }, uCmeR: { value: 0 }, uCmeA: { value: 0 },
        uT0: { value: new THREE.Color() }, uT1: { value: new THREE.Color() } }, vertexShader: BELT_VS, fragmentShader: BELT_FS, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      this.belt = new THREE.Points(g, this.beltMat); this.belt.frustumCulled = false; this.sys.add(this.belt);
    }
    // --- starfield with a Milky Way band (outside the tilted system, fixed to the sky)
    {
      const n = 26000, pos = new Float32Array(n * 3), aC = new Float32Array(n * 4);
      const tilt = .6;
      for (let i = 0; i < n; i++) {
        let x, y, z;
        if (Math.random() < .45) { const ph = Math.random() * TAU, b = (Math.random() + Math.random() + Math.random() - 1.5) * .22; x = Math.cos(ph) * Math.cos(b); y = Math.sin(ph) * Math.cos(b); z = Math.sin(b); }
        else { z = Math.random() * 2 - 1; const ph = Math.random() * TAU, rr = Math.sqrt(1 - z * z); x = rr * Math.cos(ph); y = rr * Math.sin(ph); }
        const y2 = y * Math.cos(tilt) - z * Math.sin(tilt), z2 = y * Math.sin(tilt) + z * Math.cos(tilt);
        const R = 32 + Math.random() * 4.5; pos.set([x * R, y2 * R, z2 * R], i * 3);
        const temp = Math.random(), r = Math.random() ** 2.2;
        const c = temp < .3 ? [.7, .8, 1] : temp < .8 ? [1, .97, .92] : [1, .78, .55];
        const k = .25 + .9 * r; aC.set([c[0] * k, c[1] * k, c[2] * k, r], i * 4);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.BufferAttribute(aC, 4));
      this.starMat = mk({ uniforms: { uTime: { value: 0 }, uHat: { value: 0 }, uPx: { value: 800 } }, vertexShader: STAR_VS, fragmentShader: STAR_FS, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      this.stars = new THREE.Points(g, this.starMat); this.stars.frustumCulled = false; this.group.add(this.stars);
    }
    // --- thin neon orbit rings (8 planets + the Moon) as thick CPU lines: 9 x 256 = 2304 edges
    this.ON = 256; this.orb = this.lines(PLANETS.length + 1, this.ON, true, .05);
    this.oP = new Float32Array((PLANETS.length + 1) * this.ON * 3); this.oC = new Float32Array((PLANETS.length + 1) * this.ON * 4);
    this.cs = Array.from({ length: this.ON }, (_, j) => [Math.cos(j / this.ON * TAU), Math.sin(j / this.ON * TAU)]);
    // smoothed music
    this.sm = { kick: 0, bass: 0, energy: .5, build: 0, hat: 0, mid: 0, spd: 1, calm: 0 };
    try { const q = new URLSearchParams(location.search); if (q.has('svar')) this.variant = +q.get('svar'); } catch (e) { /* test hook only */ }
    this.tSim = 0; this.focusK = 0; this.lastDrop = -999; this.tiltS = 0; this.camT = [0, 0, 0];
  }

  // system-plane point -> world (the system group is tilted about X)
  toWorld(x, y, z, out) { const c = Math.cos(this.tiltS), s = Math.sin(this.tiltS); out[0] = x; out[1] = y * c - z * s; out[2] = y * s + z * c; return out; }

  update(F, D, now) {
    const L = D.pal.list(now), sm = this.sm, dt = Math.min(D.dt || 1 / 60, .1), B = D.B;
    const lp = (k, x, r) => { sm[k] += (x - sm[k]) * (1 - Math.exp(-dt * r)); };
    lp('kick', F.kick_env, 30); lp('bass', F.bass, 6); lp('energy', F.energy, 2); lp('build', F.build, 2); lp('hat', F.hat_env, 25); lp('mid', F.mid, 6);
    const brk = F.state === 'breakdown' ? 1 : 0; lp('calm', brk, 1.2);
    const v = this.variant % 4;
    // the beat clock: planets surge forward on every beat, builds accelerate, breakdowns drift
    lp('spd', (1 - .72 * sm.calm) * (1 + 2.6 * sm.build) * (.7 + .6 * sm.energy), 1.5);
    const fr = mod(B, 1), beats = Math.floor(B) + .55 * smooth(fr) + .45 * fr;
    const clock = this.advance(beats, sm.spd);
    this.tSim += dt * (.35 + .9 * sm.energy) * (1 - .55 * sm.calm) * (1 + 1.5 * sm.build);
    const T = this.tSim;
    // drop -> solar flare + coronal mass ejection sweeping outward over ~9 beats
    const dropB = (D.CH && D.CH.lastDropB > -900) ? D.CH.lastDropB : (D.rig && D.rig.dropB) || -999;
    const age = B - dropB, cmeOn = age >= 0 && age < 10;
    const flare = cmeOn ? Math.exp(-age * .45) : 0;
    const cmeR = SUN_R + Math.max(age, 0) * 3.4, cmeA = cmeOn ? (1 - age / 10) ** 1.5 * (age < .4 ? age / .4 : 1) : 0;
    this.cme.set(cmeOn ? cmeR : -100, cmeA);
    this.cmeMesh.visible = cmeOn && cmeA > .01; this.cmeMesh.scale.setScalar(cmeR);
    this.cmeMat.uniforms.uTime.value = T; this.cmeMat.uniforms.uAmp.value = cmeA;
    // system tilt per variant
    const tiltT = v === 2 ? .62 + .12 * Math.sin(this.seed) : v === 3 ? .2 : .08;
    this.tiltS += (tiltT - this.tiltS) * (1 - Math.exp(-dt * .8));
    this.sys.rotation.x = this.tiltS;
    this.sunW.set(0, 0, 0);
    // Sun
    const sunTint = D.pal.at(.05 + now * .01, now, L);
    const su = this.sunMat.uniforms; su.uTime.value = T; su.uKick.value = sm.kick * (1 - .6 * sm.calm); su.uFlare.value = flare; su.uBass.value = sm.bass; su.uTint.value.setRGB(...sunTint);
    this.sun.scale.setScalar(SUN_R * (1 + .035 * sm.kick * (1 - .6 * sm.calm) + .06 * flare));
    this.sun.rotation.z = T * .05;
    const cu = this.corMat.uniforms; cu.uTime.value = T; cu.uBass.value = sm.bass; cu.uKick.value = sm.kick; cu.uFlare.value = flare; cu.uTint.value.setRGB(...sunTint);
    cu.uSize.value = SUN_R * cu.uScale.value * (1 + .1 * sm.bass);
    cu.uScale.value = 4.2 * (1 + .1 * sm.bass);
    const pu = this.promMat.uniforms; pu.uTime.value = T; pu.uKick.value = sm.kick * (1 - .6 * sm.calm); pu.uFlare.value = flare; pu.uTint.value.setRGB(...sunTint);
    this.prom.rotation.z = this.sun.rotation.z;
    // spectrum bands per planet
    const sp = F.spectrum, cmeAmp = cmeA;
    for (const P of this.P) {
      let s = 0; for (let b = P.bins[0]; b < P.bins[1]; b++) s += sp[Math.min(b, SPEC_N - 1)] || 0;
      s /= P.bins[1] - P.bins[0];
      P.band += (Math.min(1.2, s * 1.6) - P.band) * (1 - Math.exp(-dt * 8));
      const w = .42 * Math.pow(5 / P.a, 1.2);
      const th = P.ph + clock * w;
      P.pos[0] = Math.cos(th) * P.a; P.pos[1] = Math.sin(th) * P.a; P.pos[2] = 0;
      P.pivot.position.set(P.pos[0], P.pos[1], 0);
      P.body.rotation.z = clock * P.spin + P.ph;
      const tint = D.pal.at(P.i / 8 + now * .02, now, L);
      const u = P.mat.uniforms; u.uTime.value = T + P.i * 10; u.uBand.value = P.band * (1 - .4 * sm.calm); u.uKick.value = sm.kick * .5; u.uTint.value.setRGB(...tint);
      u.uGrid.value = v === 1 ? .6 : 1;
      const a = P.am.uniforms; a.uBand.value = P.band * (1 - .4 * sm.calm); a.uKick.value = sm.kick * .4; a.uTint.value.setRGB(...tint);
      if (P.ring) {
        const r = P.ring.material.uniforms; r.uTime.value = T; r.uHat.value = sm.hat * (1 - .5 * sm.calm); r.uBand.value = P.band; r.uKick.value = sm.kick; r.uTint.value.setRGB(...tint);
        this.toWorld(P.pos[0], P.pos[1], 0, this._w || (this._w = [0, 0, 0])); r.uPW.value.set(...this._w);
      }
    }
    for (const M of this.moons) {
      const P = this.P[M.pi], th = M.ph + clock * M.w;
      M.body.position.set(P.pos[0] + Math.cos(th) * M.a, P.pos[1] + Math.sin(th) * M.a, Math.sin(th) * M.a * .04);
      M.body.rotation.z = th + Math.PI;                                           // tidally locked
      const u = M.mat.uniforms; u.uTime.value = T; u.uBand.value = P.band * .6; u.uKick.value = sm.kick * .4; u.uTint.value.setRGB(...D.pal.at(P.i / 8 + .1 + now * .02, now, L));
      if (M.pi === 2) this.moonTh = th;
    }
    // belt + stars
    const bu = this.beltMat.uniforms; bu.uClock.value = clock; bu.uTime.value = T; bu.uKick.value = sm.kick; bu.uMid.value = sm.mid; bu.uHat.value = sm.hat;
    bu.uCmeR.value = cmeOn ? cmeR : -100; bu.uCmeA.value = cmeA;
    bu.uT0.value.setRGB(...D.pal.at(.3 + now * .02, now, L)); bu.uT1.value.setRGB(...D.pal.at(.75 + now * .02, now, L));
    this.starMat.uniforms.uTime.value = now; this.starMat.uniforms.uHat.value = sm.hat;
    this.stars.rotation.z = now * .004;
    // orbit rings: palette neon, a comet-tail glow trailing each planet, a flash when the CME wave passes
    const ON = this.ON, oP = this.oP, oC = this.oC, w3 = this.tmp3 || (this.tmp3 = [0, 0, 0]);
    for (let k = 0; k <= PLANETS.length; k++) {
      const moon = k === PLANETS.length, P = moon ? this.P[2] : this.P[k];
      const R = moon ? MOONS[0][1] : P.a, cx = moon ? P.pos[0] : 0, cy = moon ? P.pos[1] : 0;
      const pa = moon ? (this.moonTh || 0) : Math.atan2(P.pos[1], P.pos[0]);
      const col = D.pal.at(k / 9 + now * .02, now, L);
      const hit = moon ? 0 : Math.exp(-(((R - cmeR) / 1.6) ** 2)) * cmeA;
      const base = (moon ? .25 : .14) * (1 - .3 * sm.calm) + .12 * P.band + .25 * sm.kick * (k % 2 === F.beat_count % 2 ? 1 : .3) + 1.4 * hit;
      for (let j = 0; j < ON; j++) {
        const [c, s] = this.cs[j], o = k * ON + j;
        this.toWorld(cx + c * R, cy + s * R, 0, w3);
        oP[o * 3] = w3[0]; oP[o * 3 + 1] = w3[1]; oP[o * 3 + 2] = w3[2];
        const behind = mod(pa - j / ON * TAU, TAU), tail = Math.exp(-behind * 2.2);
        const g = base + (moon ? .3 : .9) * tail * (.5 + .7 * P.band);
        oC[o * 4] = col[0]; oC[o * 4 + 1] = col[1]; oC[o * 4 + 2] = col[2]; oC[o * 4 + 3] = g;
      }
    }
    this.orb.push(oP, oC, .045 + .02 * sm.kick);
    // camera
    const fpi = [2, 4, 5, 3, 7, 6][Math.floor(this.seed) % 6];
    if (v === 1) {            // focus on a planet; every 8 bars it flies across to the next one
      const seq = [fpi, (fpi + 3) % 8, (fpi + 5) % 8], seg = Math.floor(B / 32), k = smooth(clamp((mod(B, 32) - 28) / 4));
      const A = this.P[seq[mod(seg, 3)]], Bp = this.P[seq[mod(seg + 1, 3)]];
      const ta = this.toWorld(A.pos[0], A.pos[1], 0, [0, 0, 0]), tb = this.toWorld(Bp.pos[0], Bp.pos[1], 0, [0, 0, 0]);
      const t = ta.map((x, i) => x + (tb[i] - x) * k), sz = A.R + (Bp.R - A.R) * k, ring = (A.ring || Bp.ring) ? 1.6 : 1;
      const dist = (sz * 6.5 * ring + 3) * (1 + 1.2 * Math.sin(Math.PI * k));
      this.stage = { kind: 'orbit', target: t, dist, el: [.3, .35], lens: 30, roll: .4, R: sz * 2.2 * ring };
    } else if (v === 2) {     // tilted system, grazing camera through the planet plane
      this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 44, el: [.12, .25], lens: 22, roll: .5, R: 24 };
    } else if (v === 3) {     // close sun flyby with the inner planets crossing
      this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 19, el: [.25, .45], lens: 20, roll: .5, R: 7 };
    } else {                  // the whole system from above, dives sweep through the planet field
      this.stage = { kind: 'orbit', target: [0, 0, 0], dist: 50, el: [.55, .35], lens: 24, roll: .4, R: 26 };
    }
  }

  setMaster(m) { super.setMaster(m); for (const mt of this.mats) mt.uniforms.uMaster.value = m; }
}

export const WORLDS_SOLAR = [SolarSystem];
