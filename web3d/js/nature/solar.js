// AEIOU 3D - nature worlds: SOLAR SYSTEM (high definition). The viewer is inside a neon solar system: a boiling Sun
// (voronoi granulation, sunspots with umbra / penumbra filaments, faculae, flares, braided plasma prominence loops,
// streamer corona, coronal mass ejections) and all eight planets with procedural GLSL surfaces lit by the Sun with a
// real day / night terminator: Earth (warped continents with relief, biomes, snowy ranges, ocean glint, a separate
// cloud shell with cyclones and night-side lightning, city lights, aurorae, twilight atmosphere), Jupiter (jets,
// turbulent belts, festoons, the swirling Great Red Spot, white ovals), Saturn (bands, hexagon, alpha-blended rings
// with ringlets / gaps / spokes, the planet's shadow on the rings and the rings' shadow on the globe), Mars (Tharsis,
// Olympus Mons, Valles Marineris, polar caps, dust storms), Venus, Uranus, Neptune, the Moon, Io, Europa, Ganymede,
// Callisto, Titan; an asteroid belt of real instanced rocks (+ fine dust), a comet on an eccentric orbit with a green
// coma, a blue ion tail and a curved dust tail, and a star field with a Milky Way haze.
// Music: orbits run on the beat clock (surge on every beat, builds accelerate, breakdowns drift); each planet's
//        atmosphere follows its own spectrum band; kick -> Sun pulse, prominences pump, city lights, asteroid ripple,
//        comet coma, a solar flare on the bar's "1"; hats -> ring sparkles / spokes, lightning, ion tail streamers;
//        bass -> corona; drop -> giant flare + eruptive prominence + CME wave sweeping out through every planet.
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
vec3 rotAxis(vec3 v, vec3 k, float a){ float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
float wrapA(float a){ return mod(a + 3.14159265, 6.2831853) - 3.14159265; }
// zonal flow without endless smearing: two copies sheared over a short cycle, crossfaded (flow-map trick)
vec4 flowPh(float t, float per){ float a = fract(t / per), b = fract(t / per + 0.5); return vec4(a, b, 1.0 - abs(2.0 * a - 1.0), floor(t / per)); }
`;

// Saturn's rings: opacity (0..1) and colour by radius in planet radii; aa = pixel footprint (fades the finest ringlets)
const SATRING = /* glsl */`
float rh1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
float rn1(float x){ float i = floor(x), f = fract(x); return mix(rh1(i), rh1(i + 1.0), f * f * (3.0 - 2.0 * f)); }
float rband(float r, float a, float b, float e){ return smoothstep(a - e, a + e, r) * (1.0 - smoothstep(b - e, b + e, r)); }
float satRing(float r, float aa){
  float f1 = 1.0 - smoothstep(0.0015, 0.006, aa), f2 = 1.0 - smoothstep(0.0004, 0.0016, aa);
  float rl = 0.5 + (rn1(r * 260.0) - 0.5) * 0.9 + (rn1(r * 900.0) - 0.5) * 0.6 * f1 + 0.12 * sin(r * 2300.0) * f2;
  float d = 0.0;
  d += rband(r, 1.11, 1.235, 0.01) * 0.04;                                              // D
  d += rband(r, 1.235, 1.525, 0.006) * (0.08 + 0.14 * rl);                              // C
  d += rband(r, 1.525, 1.95, 0.004) * (0.55 + 0.4 * rl) * (0.72 + 0.28 * smoothstep(1.55, 1.75, r));   // B
  d += rband(r, 1.95, 2.025, 0.003) * 0.05 * rl;                                        // Cassini division
  d += rband(r, 2.025, 2.27, 0.003) * (0.38 + 0.3 * rl);                                // A
  d *= 1.0 - (1.0 - smoothstep(0.004, 0.008, abs(r - 2.214)));                          // Encke gap
  d *= 1.0 - (1.0 - smoothstep(0.001, 0.003, abs(r - 2.262))) * 0.8;                    // Keeler gap
  d += exp(-pow((r - 2.325) / max(0.005, aa), 2.0)) * 0.45;                             // F ring
  return clamp(d, 0.0, 1.0);
}
vec3 satRingCol(float r){
  vec3 c = mix(vec3(0.5, 0.43, 0.36), vec3(0.95, 0.84, 0.66), smoothstep(1.45, 1.8, r));
  c = mix(c, vec3(0.85, 0.72, 0.58), rband(r, 1.62, 1.75, 0.03) * 0.5);
  return mix(c, vec3(0.78, 0.74, 0.68), smoothstep(2.0, 2.3, r));
}
`;

// Earth's cloud deck (shared by the cloud shell): zonal belts, warped fbm, three spiral cyclones
const EARTH_CLOUD = /* glsl */`
float cloudD(vec3 p, float t, float seed){
  vec3 q = rotZ(p, t * 0.025);
  vec3 C0 = normalize(vec3(0.62, 0.45, 0.62)), C1 = normalize(vec3(-0.7, 0.32, -0.6)), C2 = normalize(vec3(0.12, -0.92, 0.38));
  q = rotAxis(q, C0, 4.5 * exp(-(1.0 - dot(q, C0)) * 70.0));
  q = rotAxis(q, C1, -4.0 * exp(-(1.0 - dot(q, C1)) * 80.0));
  q = rotAxis(q, C2, 3.5 * exp(-(1.0 - dot(q, C2)) * 90.0));
  float lat = asin(clamp(q.z, -1.0, 1.0)), al = abs(lat);
  vec3 w = vec3(fbm(q * 2.2 + seed, 3), fbm(q * 2.2 + seed + 7.7, 3), 0.0);
  float c = fbm(q * vec3(3.0, 3.0, 4.5) + w * 0.9 + vec3(0.0, 0.0, t * 0.012), 6);
  c += 0.16 * exp(-lat * lat / 0.006) - 0.17 * exp(-pow((al - 0.45) / 0.13, 2.0)) + 0.13 * exp(-pow((al - 0.95) / 0.2, 2.0));
  c += 0.12 * fbm(vec3(q.xy * 7.0, q.z * 22.0) + w, 2);
  return smoothstep(0.06, 0.55, c);
}
`;

const PLANET_VS = /* glsl */`
varying vec3 vP; varying vec3 vN; varying vec3 vW;
void main(){
  vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

// TYPE: 1 cratered rock (Mercury, Moon, Ganymede, Callisto, comet nucleus), 2 Venus, 3 Earth, 4 Mars, 5 Jupiter,
//       6 Saturn, 7 Uranus, 8 Neptune, 9 Io, 10 Europa, 11 Titan
const PLANET_FS = /* glsl */`
uniform mat4 modelMatrix;
uniform float uTime, uMaster, uBand, uKick;
uniform vec3 uTint, uAtmo, uBase, uSunW; uniform vec2 uCme; uniform vec4 uParam;
varying vec3 vP; varying vec3 vN; varying vec3 vW;
${NOISE}
#if TYPE == 6
${SATRING}
#endif
#if TYPE == 3
float eHeight(vec3 p, float seed){
  vec3 w = vec3(snoise(p * 1.2 + seed), snoise(p * 1.2 + seed + 11.3), snoise(p * 1.2 + seed + 23.7));
  float n = fbm(p * 1.55 + w * 0.32 + seed, 6);
  float rg = 1.0 - abs(snoise(p * 6.0 + w + seed * 2.0));
  return n + smoothstep(0.04, 0.3, n) * rg * rg * 0.22 - 0.04;
}
#endif
#if TYPE == 4
float mHeight(vec3 p, float seed){
  float h = 0.35 * fbm(p * 2.3 + seed, 5) + 0.06 * craters(p * 6.0 + seed);
  vec3 om = normalize(vec3(-0.55, -0.72, 0.3));
  h += 1.3 * exp(-(1.0 - dot(p, om)) * 700.0) + 0.35 * exp(-(1.0 - dot(p, om)) * 90.0);
  vec3 t1 = normalize(vec3(-0.25, -0.95, 0.05)), t2 = normalize(vec3(-0.15, -0.96, 0.24)), t3 = normalize(vec3(-0.35, -0.93, -0.12));
  h += 0.5 * (exp(-(1.0 - dot(p, t1)) * 1400.0) + exp(-(1.0 - dot(p, t2)) * 1400.0) + exp(-(1.0 - dot(p, t3)) * 1400.0));
  float lon = atan(p.y, p.x);
  h -= 0.45 * exp(-pow((p.z + 0.14 + 0.03 * snoise(p * 7.0)) / 0.022, 2.0)) * smoothstep(0.45, 0.0, abs(wrapA(lon + 0.9)) - 0.35);
  return h;
}
#endif
void main(){
  vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW); vec3 L = normalize(uSunW - vW);
  float ndl = dot(N, L), mu = max(dot(N, V), 0.0);
  vec3 p = normalize(vP); float lat = asin(clamp(p.z, -1.0, 1.0)); float lon = atan(p.y, p.x);
  vec3 Lo = normalize(transpose(mat3(modelMatrix)) * L); vec3 Lt = normalize(Lo - p * dot(Lo, p) + 1e-5);
  float t = uTime, seed = uParam.z;
  vec3 alb = vec3(0.5); vec3 emis = vec3(0.0); float spec = 0.0, relief = 0.0, limb = 0.0, shadow = 1.0;
  vec3 rimC = uAtmo; float rimK = 1.0;
#if TYPE == 1
  float cs = uParam.x;
  float h0 = craters(p * cs + seed) + 0.5 * craters(p * cs * 2.7 + seed + 3.1);
  vec3 ps = p + Lt * 0.012;
  float h1 = craters(ps * cs + seed) + 0.5 * craters(ps * cs * 2.7 + seed + 3.1);
  relief = clamp((h1 - h0) * 1.6, -0.8, 0.8);
  float m = fbm(p * 3.0 + seed, 5);
  alb = uBase * (0.78 + 0.3 * m) * (1.0 + 0.22 * h0);
  float maria = smoothstep(0.05, 0.25, fbm(p * 1.4 + seed * 1.3, 4)) * uParam.y;
  alb = mix(alb, uBase * 0.42, maria);
  alb += vec3(0.12) * exp(-pow(h0 - 0.45, 2.0) * 30.0) * 0.5;
  alb *= 0.92 + 0.16 * snoise(p * 40.0 + seed);
  rimK = 0.35;
#elif TYPE == 2
  // Venus: a thick creamy cloud deck in sheared, chevron-shaped (Y) bands
  vec3 q = rotZ(p, t * 0.05);
  float sw = fbm(vec3(q.xy * 1.6, q.z * 5.0) + vec3(0.0, 0.0, t * 0.02), 5);
  float chev = lat * 9.0 - 2.4 * cos(lon + t * 0.05) * (1.0 - abs(p.z));
  float c = 0.5 + 0.5 * sin(chev + 3.0 * sw + 1.5 * fbm(q * 4.0, 4));
  c = mix(c, 0.5 + 0.5 * fbm(q * vec3(10.0, 10.0, 30.0) + 2.0, 4), 0.3);
  alb = mix(vec3(0.7, 0.53, 0.3), vec3(1.0, 0.93, 0.76), c);
  limb = 1.0; rimC = vec3(1.0, 0.85, 0.55);
#elif TYPE == 3
  // Earth: warped continents with relief, biomes, snowy ranges, ice caps, ocean depth + sun glint, cities, aurorae
  float h = eHeight(p, seed);
  float hS = eHeight(normalize(p + Lt * 0.006), seed);
  float land = smoothstep(-0.004, 0.006, h);
  relief = clamp((hS - h) * 28.0, -0.7, 0.7) * land;
  float depth = clamp(-h / 0.22, 0.0, 1.0);
  vec3 ocean = mix(vec3(0.03, 0.24, 0.34), vec3(0.004, 0.025, 0.1), pow(depth, 0.45));
  float moist = fbm(p * 3.5 + seed + 7.0, 4), al = abs(lat);
  float desert = smoothstep(0.1, 0.0, abs(al - 0.4) - 0.1) * smoothstep(0.12, -0.12, moist);
  vec3 lc = mix(vec3(0.03, 0.1, 0.03), vec3(0.17, 0.24, 0.07), smoothstep(-0.25, 0.3, -moist + 0.3 * al));
  lc = mix(lc, vec3(0.68, 0.51, 0.3), desert);
  lc = mix(lc, vec3(0.3, 0.3, 0.25), smoothstep(0.95, 1.15, al));
  lc = mix(lc, vec3(0.32, 0.26, 0.21), smoothstep(0.14, 0.28, h));
  float snow = smoothstep(0.31, 0.38, h + 0.25 * smoothstep(0.8, 1.2, al));
  lc = mix(lc, vec3(0.9, 0.92, 0.95), snow);
  lc *= 0.85 + 0.3 * fbm(p * 24.0 + seed, 2);
  alb = mix(ocean, lc, land);
  float ice = smoothstep(0.87, 0.91, abs(p.z) + 0.05 * fbm(p * 9.0, 3));
  alb = mix(alb, vec3(0.88, 0.92, 0.97), ice);
  vec3 H = normalize(L + V); float ndh = max(dot(N, H), 0.0);
  spec = (1.0 - land) * (1.0 - ice) * (pow(ndh, 160.0) * 1.3 + pow(ndh, 20.0) * 0.07) * smoothstep(0.0, 0.15, ndl);
  float night = 1.0 - smoothstep(-0.18, 0.06, ndl);
  float pop = land * (1.0 - ice) * (1.0 - snow) * smoothstep(0.17, 0.04, h) * (1.0 - 0.75 * desert) * smoothstep(-0.15, 0.4, snoise(p * 4.0 + seed + 40.0));
  pop *= 1.0 + 1.5 * exp(-h * h / 0.0008);
  float cl = pow(max(0.0, snoise(p * 48.0 + 3.0)), 2.0) * 2.2 + 0.55 * smoothstep(0.94, 1.0, 1.0 - abs(snoise(p * 22.0 + 9.0))) + 0.7 * smoothstep(0.55, 0.9, snoise(p * 170.0));
  emis += mix(vec3(1.0, 0.55, 0.18), vec3(1.0, 0.86, 0.6), clamp(cl - 1.0, 0.0, 1.0)) * pop * cl * night * (0.55 + 0.9 * uKick);
  float ao = exp(-pow((abs(p.z) - 0.915) / 0.024, 2.0));
  float cur = 0.5 + 0.5 * snoise(vec3(lon * 7.0, p.z * 3.0, t * 0.4));
  emis += mix(vec3(0.1, 1.0, 0.45), vec3(0.85, 0.2, 1.0), smoothstep(0.6, 1.0, cur)) * ao * cur * night * (0.1 + 1.1 * uBand + 0.5 * uKick) * 0.7;
  rimC = vec3(0.35, 0.6, 1.0);
#elif TYPE == 4
  // Mars: rusty terrain, dark albedo regions, Tharsis + Olympus Mons, Valles Marineris, craters, polar caps, dust storms
  float h = mHeight(p, seed), hS = mHeight(normalize(p + Lt * 0.008), seed);
  relief = clamp((hS - h) * 7.0, -0.6, 0.6);
  float n = fbm(p * 2.4 + seed, 5), m = fbm(p * 7.0 + seed, 4);
  alb = mix(vec3(0.42, 0.14, 0.06), vec3(0.8, 0.42, 0.2), smoothstep(-0.35, 0.4, n)) * (0.85 + 0.3 * m);
  float dark = smoothstep(0.1, 0.36, fbm(p * 1.3 + 11.0, 5)) * smoothstep(0.8, 0.2, abs(p.z + 0.15));
  alb = mix(alb, vec3(0.2, 0.1, 0.06), dark * 0.75);
  alb *= 0.9 + 0.2 * clamp(h, -0.5, 1.0);
  float cap = smoothstep(0.85, 0.9, abs(p.z) + 0.05 * m);
  float trough = 0.5 + 0.5 * sin(atan(p.y, p.x) * 3.0 + (1.0 - abs(p.z)) * 90.0);
  alb = mix(alb, vec3(0.93, 0.91, 0.88) * (0.82 + 0.18 * trough), cap);
  float storm = smoothstep(0.1, 0.5, fbm(rotZ(p, t * 0.08) * 3.0 + vec3(0.0, 0.0, t * 0.05), 4)) * (0.04 + 0.96 * uBand);
  alb = mix(alb, vec3(0.82, 0.56, 0.36), storm * 0.5);
  rimC = vec3(1.0, 0.62, 0.45); rimK = 0.7;
#elif TYPE == 5
  // Jupiter: alternating jets, turbulent belt edges, fine streaks, festoons, the Great Red Spot, white ovals, polar vortices
  float jet = sin(lat * 13.0) * (1.0 - 0.6 * abs(p.z));
  vec4 fp = flowPh(t, 9.0);
  vec3 qa = rotZ(p, 0.5 * jet * (fp.x - 0.5) + t * 0.015), qb = rotZ(p, 0.5 * jet * (fp.y - 0.5) + t * 0.015);
  float ta = fbm(qa * vec3(4.0, 4.0, 11.0) + vec3(0.0, 0.0, fp.w * 3.1), 5), tb = fbm(qb * vec3(4.0, 4.0, 11.0) + vec3(0.0, 0.0, fp.w * 3.1 + 1.55), 5);
  float turb = mix(tb, ta, fp.z);
  vec3 q = fp.z > 0.5 ? qa : qb;
  float lw = lat + 0.05 * turb;
  float bv = 0.5 + 0.5 * sin(lw * 11.0 + 1.2 * sin(lw * 4.1 + 0.7));
  float edge = pow(abs(cos(lw * 11.0 + 1.2 * sin(lw * 4.1 + 0.7))), 3.0);
  float sa = fbm(qa * vec3(10.0, 10.0, 22.0) + ta * 2.2, 4), sb = fbm(qb * vec3(10.0, 10.0, 22.0) + tb * 2.2, 4);
  float swirl = mix(sb, sa, fp.z);
  bv = clamp(bv + edge * 0.6 * swirl + 0.25 * (swirl - 0.0) * (1.0 - edge) * 0.5, 0.0, 1.0);
  vec3 zone = vec3(0.95, 0.88, 0.74), belt = vec3(0.52, 0.28, 0.15), deep = vec3(0.34, 0.17, 0.1);
  alb = mix(belt, zone, smoothstep(0.22, 0.78, bv));
  float fineb = 0.5 + 0.5 * sin(lw * 37.0 + 2.0);
  alb = mix(alb, deep, smoothstep(0.65, 1.0, fineb) * (1.0 - bv) * 0.6);
  alb = mix(alb, vec3(0.86, 0.68, 0.46), exp(-lat * lat / 0.006) * 0.45);
  alb *= 0.88 + 0.26 * swirl;
  float fest = smoothstep(0.35, 0.8, snoise(vec3(lon * 5.0 + t * 0.03, lat * 26.0, 3.0))) * exp(-pow((lat - 0.1) / 0.035, 2.0));
  alb = mix(alb, vec3(0.3, 0.32, 0.4), fest * 0.7);
  float pol = smoothstep(0.62, 0.92, abs(p.z));
  vec3 vq = p * 22.0; vec3 vi = floor(vq); float vd = length(fract(vq) - hash3(vi));
  alb = mix(alb, vec3(0.46, 0.45, 0.48) * (0.85 + 0.25 * swirl) + vec3(0.12) * smoothstep(0.35, 0.0, vd), pol);
  // Great Red Spot: anticyclone, faster inside, red core with spiral arms, pale collar, turbulent wake to the west
  float lat0 = -0.39, lon0 = 1.0;
  float dl = wrapA(lon - lon0 - t * 0.01);
  vec2 e = vec2(dl * cos(lat) / 0.24, (lat - lat0) / 0.1); float r = length(e);
  float ang = (1.0 - smoothstep(0.0, 1.1, r)) * 5.0 + t * 0.7;
  vec2 er = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * e;
  float sd = fbm(vec3(er * 2.6, 3.0 + t * 0.02), 4);
  float arms = 0.5 + 0.5 * sin(atan(er.y, er.x) * 2.0 + r * 9.0);
  vec3 grs = mix(vec3(0.66, 0.2, 0.08), vec3(0.9, 0.48, 0.26), 0.5 + 0.5 * sd) * (0.85 + 0.25 * arms);
  grs = mix(grs, vec3(0.5, 0.12, 0.06), smoothstep(0.45, 0.0, r) * 0.6);
  alb = mix(alb, grs, 1.0 - smoothstep(0.78, 1.0, r));
  alb = mix(alb, vec3(0.98, 0.9, 0.8), exp(-pow((r - 1.12) / 0.12, 2.0)) * 0.6);
  float wake = smoothstep(0.0, 0.5, dl) * exp(-dl * 1.6) * exp(-pow((lat - lat0) / 0.07, 2.0));
  alb = mix(alb, mix(vec3(0.95, 0.88, 0.76), vec3(0.55, 0.33, 0.2), 0.5 + 0.5 * swirl), wake * 0.8);
  emis += vec3(1.0, 0.25, 0.08) * (1.0 - smoothstep(0.6, 1.0, r)) * uKick * 0.12;
  for (int i = 0; i < 5; i++) {
    float lo = float(i) * 1.25 + 0.4 + t * 0.02; float dd = wrapA(lon - lo);
    float rr = length(vec2(dd * cos(lat) / 0.06, (lat + 0.6) / 0.04));
    alb = mix(alb, vec3(0.98, 0.95, 0.9), (1.0 - smoothstep(0.55, 1.0, rr)) * 0.85);
  }
  limb = 1.0;
#elif TYPE == 6
  // Saturn: soft golden bands, fine streaks, the north-polar hexagon, the rings' shadow on the globe
  float z = p.z;
  vec4 fp = flowPh(t, 12.0);
  vec3 qa = rotZ(p, 0.4 * sin(z * 12.0) * (fp.x - 0.5)), qb = rotZ(p, 0.4 * sin(z * 12.0) * (fp.y - 0.5));
  float turb = mix(fbm(qb * vec3(2.5, 2.5, 14.0) + vec3(0.0, 0.0, fp.w * 2.3 + 1.1), 5), fbm(qa * vec3(2.5, 2.5, 14.0) + vec3(0.0, 0.0, fp.w * 2.3), 5), fp.z);
  vec3 q = fp.z > 0.5 ? qa : qb;
  float b = sin(z * 22.0 + turb * 1.1);
  alb = mix(vec3(0.74, 0.6, 0.4), vec3(0.96, 0.87, 0.66), 0.5 + 0.5 * b);
  alb = mix(alb, vec3(0.84, 0.7, 0.46), 0.3 * (0.5 + 0.5 * sin(z * 61.0 + turb)));
  alb *= 0.92 + 0.12 * fbm(q * vec3(6.0, 6.0, 40.0), 3);
  alb = mix(alb, vec3(0.55, 0.6, 0.62), smoothstep(0.75, 0.97, z) * 0.6);
  vec2 hp = p.xy / (1.0 + z); float ha = atan(hp.y, hp.x) + t * 0.05;
  float hex = length(hp) * cos(3.14159265 / 6.0) / cos(mod(ha, 1.0471976) - 0.5235988);
  alb = mix(alb, vec3(0.35, 0.45, 0.5), (1.0 - smoothstep(0.1, 0.12, hex)) * step(0.0, z) * 0.7);
  alb += vec3(0.25, 0.2, 0.1) * exp(-pow((hex - 0.115) / 0.006, 2.0)) * step(0.0, z);
  if (p.z * Lo.z < 0.0) { vec3 hit = p - Lo * (p.z / Lo.z); shadow = 1.0 - 0.88 * satRing(length(hit.xy), 0.01); }
  limb = 1.0;
#elif TYPE == 7
  // Uranus: pale cyan, faint bands, a bright polar hood and a few bright storms
  float z = p.z;
  float b = sin(z * 12.0 + 0.6 * fbm(rotZ(p, t * 0.03) * vec3(2.0, 2.0, 8.0), 4));
  alb = mix(vec3(0.5, 0.8, 0.85), vec3(0.62, 0.9, 0.92), 0.5 + 0.5 * b);
  alb = mix(alb, vec3(0.8, 0.95, 0.96), smoothstep(0.55, 0.95, z) * 0.6);
  float st = smoothstep(0.5, 0.85, snoise(vec3(rotZ(p, t * 0.05).xy * 6.0, z * 20.0)));
  alb = mix(alb, vec3(0.92, 0.98, 1.0), st * exp(-pow((lat - 0.5) / 0.12, 2.0)) * 0.7);
  limb = 1.0;
#elif TYPE == 8
  // Neptune: deep blue bands, the Great Dark Spot, bright cirrus streaks with their shadows
  float z = p.z;
  vec4 fp = flowPh(t, 10.0);
  vec3 qa = rotZ(p, 0.6 * sin(z * 10.0) * (fp.x - 0.5)), qb = rotZ(p, 0.6 * sin(z * 10.0) * (fp.y - 0.5));
  float turb = mix(fbm(qb * vec3(2.5, 2.5, 10.0) + vec3(0.0, 0.0, fp.w * 2.7 + 1.3), 5), fbm(qa * vec3(2.5, 2.5, 10.0) + vec3(0.0, 0.0, fp.w * 2.7), 5), fp.z);
  vec3 q = rotZ(p, t * 0.02);
  float b = sin(z * 11.0 + turb * 1.4);
  alb = mix(vec3(0.05, 0.14, 0.52), vec3(0.16, 0.34, 0.85), 0.5 + 0.5 * b);
  float dl = wrapA(lon - 2.0);
  float r = length(vec2(dl * cos(lat) / 0.22, (lat + 0.35) / 0.1));
  alb = mix(alb, vec3(0.02, 0.06, 0.25), 1.0 - smoothstep(0.7, 1.0, r));
  float cn = fbm(q * vec3(4.0, 4.0, 30.0) + 7.0, 4);
  float cir = smoothstep(0.35, 0.75, cn) * (exp(-pow((abs(lat) - 0.55) / 0.15, 2.0)) + exp(-pow((r - 1.2) / 0.2, 2.0)));
  float cirS = smoothstep(0.35, 0.75, fbm((q - Lt * 0.02) * vec3(4.0, 4.0, 30.0) + 7.0, 4)) * (exp(-pow((abs(lat) - 0.55) / 0.15, 2.0)) + exp(-pow((r - 1.2) / 0.2, 2.0)));
  alb *= 1.0 - 0.35 * cirS * (1.0 - cir);
  alb = mix(alb, vec3(0.85, 0.92, 1.0), cir * 0.85);
  limb = 1.0;
#elif TYPE == 9
  // Io: sulphur yellows, orange plains, black calderas with red halos, glowing lava on the night side
  float n = fbm(p * 3.0 + seed, 5);
  alb = mix(vec3(0.85, 0.75, 0.3), vec3(0.9, 0.55, 0.2), smoothstep(-0.3, 0.4, n));
  alb = mix(alb, vec3(0.95, 0.92, 0.75), smoothstep(0.3, 0.6, fbm(p * 6.0 + 3.0, 3)) * 0.5);
  float cal = snoise(p * 5.0 + seed) + 0.25 * snoise(p * 17.0 + seed);
  alb = mix(alb, vec3(0.62, 0.18, 0.06), smoothstep(0.5, 0.68, cal) * 0.75);
  alb = mix(alb, vec3(0.05, 0.03, 0.02), smoothstep(0.76, 0.84, cal));
  alb = mix(alb, vec3(0.95, 0.95, 0.85), smoothstep(0.55, 0.8, snoise(p * 3.0 + seed + 4.0)) * 0.35);
  float nightI = 1.0 - smoothstep(-0.1, 0.1, ndl);
  emis += vec3(1.0, 0.35, 0.05) * smoothstep(0.8, 0.9, cal) * (0.25 + 0.9 * uKick) * (0.3 + 0.7 * nightI);
  rimK = 0.4;
#elif TYPE == 10
  // Europa: cracked water ice crossed by reddish-brown lineae
  float n = fbm(p * 3.0 + seed, 4);
  alb = mix(vec3(0.86, 0.84, 0.78), vec3(0.75, 0.65, 0.55), smoothstep(0.0, 0.5, n) * 0.6);
  float l1 = smoothstep(0.965, 0.995, 1.0 - abs(snoise(p * 4.0 + seed)));
  float l2 = smoothstep(0.975, 0.997, 1.0 - abs(snoise(p * 9.0 + seed + 5.0)));
  float l3 = smoothstep(0.98, 0.998, 1.0 - abs(snoise(p * 19.0 + seed + 9.0)));
  alb = mix(alb, vec3(0.55, 0.3, 0.18), clamp(l1 + 0.8 * l2 + 0.5 * l3, 0.0, 1.0) * 0.75);
  rimK = 0.4;
#else
  // Titan: thick orange haze with faint bands
  float b = 0.5 + 0.5 * sin(lat * 6.0 + fbm(p * 3.0 + seed, 3));
  alb = mix(vec3(0.75, 0.45, 0.18), vec3(0.9, 0.62, 0.3), b);
  limb = 1.0; rimC = vec3(1.0, 0.6, 0.25);
#endif
  // lighting: lambert with a soft terminator, relief, gas-giant limb darkening, ring shadow
  float dif = smoothstep(-0.05, 1.0, ndl) * (1.0 - relief * smoothstep(0.0, 0.3, ndl));
  if (limb > 0.0) dif *= mix(0.5, 1.0, pow(mu, 0.4));
  dif *= shadow;
  vec3 col = alb * (0.004 + 0.9 * dif) + vec3(spec) * shadow + emis;
  col += uTint * 0.002;
  // neon: fresnel atmosphere (day side, reddening at the terminator), palette tint all round, the CME wave
  float f = pow(1.0 - mu, 3.0), day = smoothstep(-0.25, 0.45, ndl), twi = exp(-pow(ndl / 0.22, 2.0));
  float cme = exp(-pow((length(vW - uSunW) - uCme.x) / 1.4, 2.0)) * uCme.y;
  vec3 atm = mix(rimC, vec3(1.0, 0.45, 0.2), twi * 0.5);
  col += f * (atm * (0.16 + 1.2 * uBand) * (0.2 + 0.8 * day) * rimK + uTint * (0.1 + 0.32 * uKick) + vec3(1.0, 0.6, 0.3) * cme * 1.5);
  gl_FragColor = vec4(col * uMaster, 1.0);
}`;

// Earth's cloud shell: lit by the Sun, sunset-red at the terminator, lightning in night-side storms on the hats
const CLOUD_FS = /* glsl */`
uniform float uTime, uMaster, uHat, uBand; uniform vec3 uSunW, uTint; uniform vec4 uParam;
varying vec3 vP; varying vec3 vN; varying vec3 vW;
${NOISE}
${EARTH_CLOUD}
void main(){
  vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW); vec3 L = normalize(uSunW - vW);
  float ndl = dot(N, L), mu = max(dot(N, V), 0.0);
  vec3 p = normalize(vP);
  float c = cloudD(p, uTime, uParam.z);
  if (c < 0.01) discard;
  float dif = smoothstep(-0.07, 0.9, ndl), twi = exp(-pow((ndl - 0.02) / 0.13, 2.0));
  vec3 col = mix(vec3(1.0), vec3(1.0, 0.5, 0.28), twi * 0.7) * (0.002 + 0.92 * dif) * (0.72 + 0.38 * smoothstep(0.35, 1.0, c));
  float night = 1.0 - smoothstep(-0.2, 0.04, ndl);
  vec3 cell = floor(p * 16.0);
  float pick = step(0.93, fract(sin(dot(cell, vec3(12.9, 78.2, 37.7)) + floor(uTime * 9.0) * 1.7) * 43758.5));
  float bolt = pick * smoothstep(0.55, 0.85, c) * night * uHat * exp(-pow(length(fract(p * 16.0) - 0.5) * 5.0, 2.0));
  col += vec3(0.7, 0.8, 1.0) * bolt * 1.6;
  float a = c * (0.9 + 0.1 * (1.0 - mu));
  gl_FragColor = vec4(col * uMaster, a * uMaster);
}`;

// atmosphere halo: back faces of a slightly larger shell, brightest at the planet's limb, red at the terminator
const ATMO_FS = /* glsl */`
uniform mat4 modelMatrix;
uniform float uMaster, uBand, uK, uKick; uniform vec3 uAtmo, uTint, uSunW; uniform vec2 uCme;
varying vec3 vP; varying vec3 vN; varying vec3 vW;
void main(){
  vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW); vec3 L = normalize(uSunW - vW);
  vec3 C = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float sc = length(modelMatrix[0].xyz);
  float inside = smoothstep(sc * 1.05, sc * 1.6, length(cameraPosition - C));
  float k = clamp(-dot(N, V) / uK, 0.0, 1.0); float I = pow(k, 2.4);
  float nl = dot(N, L), day = smoothstep(-0.35, 0.5, nl), twi = exp(-pow((nl + 0.05) / 0.25, 2.0));
  float cme = exp(-pow((length(vW - uSunW) - uCme.x) / 1.4, 2.0)) * uCme.y;
  vec3 a = mix(mix(uAtmo, uTint, 0.3), vec3(1.0, 0.45, 0.2), twi * 0.45);
  vec3 c = a * I * ((0.1 + 0.9 * day) * (0.32 + 1.3 * uBand) + 0.28 * uKick) + vec3(1.0, 0.55, 0.25) * I * cme * 2.0;
  gl_FragColor = vec4(c * inside * uMaster, 1.0);
}`;

const SUN_FS = /* glsl */`
uniform float uTime, uMaster, uKick, uFlare, uBass, uFlareK; uniform vec3 uTint, uFlareP; uniform vec4 uSpots[6];
varying vec3 vP; varying vec3 vN; varying vec3 vW;
${NOISE}
vec2 vor(vec3 x){
  vec3 i = floor(x), f = fract(x); float d1 = 8.0, d2 = 8.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int k = -1; k <= 1; k++) {
    vec3 g = vec3(float(k), float(y), float(z)); vec3 r = g + hash3(i + g) - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return vec2(sqrt(d1), sqrt(d2));
}
void main(){
  vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW); float mu = abs(dot(N, V));
  vec3 p = normalize(vP); float t = uTime;
  vec3 w = vec3(snoise(p * 3.0 + vec3(0.0, 0.0, t * 0.05)), snoise(p * 3.0 + vec3(5.2, 1.3, -t * 0.04)), snoise(p * 3.0 + vec3(9.1, 4.7, t * 0.03)));
  vec2 g = vor(p * 64.0 + w * 0.8 + vec3(0.0, 0.0, t * 0.35));
  float gran = smoothstep(0.0, 0.5, g.y - g.x) * (0.75 + 0.25 * snoise(p * 140.0 + vec3(t * 0.5)));
  vec2 sg = vor(p * 8.0 + w * 0.3 + vec3(0.0, 0.0, t * 0.06));
  float sup = smoothstep(0.0, 0.12, sg.y - sg.x);
  float conv = fbm(p * 2.5 + w + vec3(t * 0.03), 4);
  float heat = 0.52 + 0.17 * gran + 0.07 * sup + 0.24 * conv;
  float umb = 0.0, pen = 0.0, fib = 0.0, act = 0.0;
  for (int i = 0; i < 6; i++) {
    vec4 s = uSpots[i]; if (s.w <= 0.0) continue;
    float d = acos(clamp(dot(p, s.xyz), -1.0, 1.0)) / s.w;
    if (d > 4.0) continue;
    vec3 t1 = normalize(cross(s.xyz, vec3(0.0, 0.0, 1.0)) + 1e-4), t2 = cross(s.xyz, t1);
    float ang = atan(dot(p, t2), dot(p, t1));
    float edge = 0.14 * snoise(vec3(cos(ang) * 2.0, sin(ang) * 2.0, float(i) * 7.0 + t * 0.03));
    float u = 1.0 - smoothstep(0.34, 0.44, d + edge * 0.6);
    float pn = 1.0 - smoothstep(0.88, 1.04, d + edge);
    umb = max(umb, u); pen = max(pen, pn);
    fib = max(fib, pn * (1.0 - u) * (0.5 + 0.5 * snoise(vec3(cos(ang) * 14.0, sin(ang) * 14.0, d * 2.5 + float(i) * 3.1))));
    act = max(act, exp(-pow((d - 1.2) / 1.3, 2.0)) * (1.0 - pn));
  }
  heat += act * 0.22 * smoothstep(0.35, 0.8, gran);                                  // faculae around active regions
  heat = mix(heat, 0.28 + 0.2 * fib, pen);                                           // penumbra filaments
  heat = mix(heat, 0.07 + 0.04 * conv, umb);                                          // umbra
  float fd = acos(clamp(dot(p, uFlareP), -1.0, 1.0));
  float rib = exp(-fd * fd / 0.004) * (0.6 + 0.4 * snoise(p * 60.0 + vec3(t))) * uFlareK;
  heat *= 0.62 + 0.38 * pow(mu, 0.6);                                                 // limb darkening (cooler, redder edge)
  vec3 c = mix(vec3(0.22, 0.02, 0.0), vec3(0.9, 0.24, 0.02), smoothstep(0.05, 0.4, heat));
  c = mix(c, vec3(1.0, 0.56, 0.12), smoothstep(0.35, 0.65, heat));
  c = mix(c, vec3(1.0, 0.82, 0.5), smoothstep(0.66, 0.95, heat));
  c = mix(c, c * (0.55 + 0.6 * uTint), 0.22);
  c *= 0.45 + 0.55 * pow(mu, 0.4);
  c *= 0.78 + 0.25 * uKick + 0.4 * uFlare + 0.1 * uBass;
  c += vec3(1.0, 0.88, 0.7) * rib * 1.3;
  c += mix(vec3(1.0, 0.32, 0.12), uTint, 0.4) * exp(-mu * 9.0) * (0.45 + 0.6 * uKick + uFlare);   // chromosphere
  gl_FragColor = vec4(c * uMaster, 1.0);
}`;

const BILL_VS = /* glsl */`
uniform float uSize; varying vec2 vUv;
void main(){
  vUv = uv; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  c.xy += position.xy * uSize * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * c;   // follows the group scale (VR satellite)
}`;
const CORONA_FS = /* glsl */`
uniform float uTime, uMaster, uBass, uKick, uFlare, uScale; uniform vec3 uTint; varying vec2 vUv;
${NOISE}
void main(){
  vec2 uv = vUv * 2.0 - 1.0; float r = length(uv) * uScale; float a = atan(uv.y, uv.x);
  if (r > uScale) discard;
  vec2 ad = vec2(cos(a), sin(a));
  float streak = 0.5 + 0.5 * fbm(vec3(ad * 2.5, r * 0.35 - uTime * 0.25), 4);
  float helmet = pow(0.5 + 0.5 * snoise(vec3(ad * 1.6, uTime * 0.03)), 2.0);         // big streamers
  float rays = pow(0.5 + 0.5 * snoise(vec3(ad * 9.0, uTime * 0.15)), 3.0);
  float fall = 2.4 - 1.0 * uBass - 0.6 * uFlare - 0.8 * helmet;
  float g = exp(-(r - 1.0) * fall) * (0.3 + 0.8 * streak + 0.7 * rays) + 0.7 * exp(-(r - 1.0) * 10.0);
  g *= smoothstep(0.95, 1.01, r) * (1.0 - smoothstep(uScale * 0.55, uScale, r));
  vec3 col = mix(vec3(1.0, 0.5, 0.15), uTint, 0.45 + 0.2 * streak);
  gl_FragColor = vec4(col * g * (0.16 + 0.45 * uBass + 0.2 * uKick + 0.7 * uFlare) * uMaster, 1.0);
}`;

// prominences: braided plasma loops, camera-facing ribbons (instanced: one ribbon per strand)
const PROM_VS = /* glsl */`
uniform float uTime, uKick, uFlare, uR, uErupt; attribute vec2 aUV;
attribute vec3 iD; attribute vec3 iT; attribute vec4 iS;
varying float vB; varying float vS; varying float vQ; varying float vSeed;
float gS, gH, gSpan, gOff;
vec3 arcPos(float s){
  vec3 dir = normalize(iD + iT * (s - 0.5) * gSpan * 2.0);
  vec3 side = normalize(cross(iD, iT));
  float arc = sin(3.14159265 * s);
  float tw = sin(s * 9.0 + uTime * 1.5 + gS * 20.0 + gOff * 2.0);
  return dir * (uR * 0.99 + gH * pow(arc, 0.8)) + side * (gOff * 0.022 * uR * (0.3 + arc) + tw * 0.03 * uR * arc) + iD * gOff * 0.01 * uR * cos(s * 12.0 + gS);
}
void main(){
  gS = iS.x; gOff = iS.y;
  float life = fract(uTime * (0.03 + 0.05 * gS) + gS * 7.13);
  float act = sin(3.14159265 * life);
  float pick = step(0.55, fract(gS * 13.7));
  float er = iS.w * uErupt;
  gH = uR * (0.1 + 0.32 * gS) * (0.35 + 0.65 * act) * (1.0 + 0.9 * uKick * pick + 2.2 * uFlare) * (1.0 + 6.0 * er);
  gSpan = (0.12 + 0.22 * fract(gS * 3.7)) * (1.0 + 0.7 * er);
  float s = aUV.x;
  vec3 P = arcPos(s), T = arcPos(min(s + 0.01, 1.0)) - arcPos(max(s - 0.01, 0.0));
  vec4 mv = modelViewMatrix * vec4(P, 1.0);
  vec3 tv = (modelViewMatrix * vec4(T, 0.0)).xyz;
  vec3 sd = cross(tv, mv.xyz); float sl = length(sd); sd = sl > 1e-6 ? sd / sl : vec3(0.0, 1.0, 0.0);
  float arc = sin(3.14159265 * s);
  mv.xyz += sd * aUV.y * uR * iS.z * (0.55 + 0.45 * arc) * (1.0 + 1.5 * er);
  gl_Position = projectionMatrix * mv;
  vS = s; vQ = aUV.y; vSeed = gS;
  vB = (0.3 + 0.7 * act) * (0.6 + 0.8 * uKick * pick + 1.4 * uFlare) * (1.0 + 1.5 * er) * (iS.w > 0.5 ? smoothstep(0.02, 0.2, uErupt) : 1.0);
}`;
const PROM_FS = /* glsl */`
uniform float uMaster, uTime; uniform vec3 uTint; varying float vB; varying float vS; varying float vQ; varying float vSeed;
void main(){
  float core = exp(-vQ * vQ * 2.5) * (1.0 - vQ * vQ);
  float thread = 0.55 + 0.45 * sin(vQ * 9.0 + vS * 30.0 + vSeed * 9.0 + uTime * 0.7) * sin(vQ * 4.0 - vS * 13.0);
  float flow = 0.55 + 0.45 * sin(vS * 48.0 - uTime * 4.5 + vSeed * 30.0) * sin(vS * 17.0 + uTime * 1.3 + vSeed * 9.0);
  vec3 c = mix(vec3(1.0, 0.25, 0.12), mix(vec3(1.0, 0.72, 0.45), uTint, 0.3), exp(-vQ * vQ * 12.0) * 0.7);
  gl_FragColor = vec4(c * core * thread * flow * vB * 0.5 * uMaster, 1.0);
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
  gl_FragColor = vec4(c * (0.03 + f * 0.8) * fil * uAmp * uMaster, 1.0);
}`;

// rings: alpha blended (they hide what is behind them), lit / unlit face, planet shadow, spokes + sparkles on the hats
const RING_VS = /* glsl */`
varying vec3 vL; varying vec3 vW;
void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const RING_FS = /* glsl */`
uniform mat4 modelMatrix;
uniform float uTime, uMaster, uHat, uBand, uPR, uKick; uniform vec3 uTint, uSunW, uPW; uniform vec2 uCme;
varying vec3 vL; varying vec3 vW;
${SATRING}
void main(){
  float r = length(vL.xy); float th = atan(vL.y, vL.x); float aa = fwidth(r);
  float d; vec3 col;
#if RING == 1
  d = satRing(r, aa); col = satRingCol(r);
  float spk = smoothstep(0.55, 1.0, rn1(th * 30.0 + floor(uTime * 3.0) * 7.0)) * rband(r, 1.6, 1.9, 0.05);
#else
  d = 0.0;
  float rr[9] = float[9](1.64, 1.67, 1.70, 1.79, 1.84, 1.86, 1.93, 2.0, 2.04);
  for (int i = 0; i < 9; i++) { float w = (i == 7 ? 0.009 : 0.0035); d += exp(-pow((r - rr[i]) / max(w, aa * 0.7), 2.0)) * (i == 7 ? 0.65 : 0.4) * min(1.0, w / max(w, aa * 0.7)); }
  d = clamp(d, 0.0, 1.0);
  col = vec3(0.55, 0.68, 0.74); float spk = 0.0;
#endif
  if (d < 0.004) discard;
  col = mix(col, col * (0.5 + uTint), 0.25);
  vec3 nW = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
  vec3 S = normalize(uSunW - vW), V = normalize(cameraPosition - vW);
  float sl = dot(nW, S), sv = dot(nW, V);
  float litFace = step(0.0, sl * sv);
  float face = mix(0.18 + 1.1 * (1.0 - d), 0.3 + 0.7 * sqrt(abs(sl)), litFace);
  vec3 oc = uPW - vW; float tca = dot(oc, S);
  float d2 = dot(oc, oc) - tca * tca; float sh = tca > 0.0 ? smoothstep(uPR * uPR * 0.9, uPR * uPR * 1.02, d2) : 1.0;
  float sp = rh1(floor(r * 700.0) * 13.1 + floor(th * 260.0) * 7.7 + floor(uTime * 24.0) * 3.3);
  float spark = step(0.993, sp) * uHat * 2.5;
  float wave = uHat * 0.3 * pow(0.5 + 0.5 * sin(r * 90.0 - uTime * 30.0), 6.0);
  float cme = exp(-pow((length(vW - uSunW) - uCme.x) / 1.4, 2.0)) * uCme.y;
  vec3 c = col * (0.9 * face * (0.08 + 0.92 * sh) + spark + wave + 0.25 * uBand + 0.1 * uKick + 0.5 * spk * uHat) + uTint * 0.12 * uBand + vec3(1.0, 0.6, 0.3) * cme;
  gl_FragColor = vec4(c * uMaster, d * 0.95 * uMaster);
}`;

const STAR_VS = /* glsl */`
uniform float uTime, uHat, uH, uSat; attribute vec4 aC; varying vec3 vC; varying float vB; varying float vK;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
  float pxs = projectionMatrix[1][1] * uH * 0.5, z = max(-mv.z, 0.05);
  float r = aC.w;
  if (r > 1.5) {                                   // Milky Way haze puff
    vK = 1.0; vC = aC.rgb; vB = 1.0;
    gl_PointSize = clamp((r - 1.5) * pxs / z, 2.0, 180.0); vB = clamp(gl_PointSize / 30.0, 0.2, 1.0) * (1.0 - 0.75 * uSat);
    return;
  }
  vK = 0.0;
  float tw = 0.65 + 0.35 * sin(uTime * (1.0 + 4.0 * fract(r * 17.0)) + r * 60.0);
  vB = tw * (0.5 + 1.6 * uHat * step(0.85, fract(r * 31.0)));
  vC = aC.rgb;
  gl_PointSize = clamp((0.035 + 0.11 * r * r) * pxs / z, 1.2, 4.0);
}`;
const STAR_FS = /* glsl */`
uniform float uMaster; varying vec3 vC; varying float vB; varying float vK;
void main(){
  vec2 d = gl_PointCoord * 2.0 - 1.0; float r2 = dot(d, d); if (r2 > 1.0) discard;
  float a = vK > 0.5 ? exp(-r2 * 4.0) * (1.0 - r2) * 0.008 : exp(-r2 * 6.0) + 0.15 * (1.0 - r2);
  gl_FragColor = vec4(vC * vB * a * uMaster, 1.0);
}`;

// asteroid belt: instanced rocks (Keplerian shear + tumbling in the vertex shader), lit by the Sun
const ROCK_VS = /* glsl */`
uniform float uClock, uTime, uKick, uCmeR, uCmeA;
attribute vec4 iO; attribute vec4 iS; attribute vec4 iA;     // orbit (r, angle0, z, seed)  scale xyz + spin  axis + phase
varying vec3 vN; varying vec3 vW; varying vec3 vO; varying float vSeed; varying float vRip; varying float vCme;
vec3 rotAxis(vec3 v, vec3 k, float a){ float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
void main(){
  float r = iO.x, ang = iO.y + uClock * 0.42 * pow(5.0 / r, 1.2);
  vec3 c = vec3(cos(ang) * r, sin(ang) * r, iO.z);
  vec3 k = normalize(iA.xyz); float a = iA.w + uTime * iS.w;
  vec3 sp = position * iS.xyz, sn = normal / iS.xyz;
  vec3 lp = rotAxis(sp, k, a), ln = rotAxis(sn, k, a);
  vec4 w = modelMatrix * vec4(c + lp, 1.0);
  vW = w.xyz; vN = normalize(mat3(modelMatrix) * ln); vO = position * 2.2 + iO.w * 17.0; vSeed = iO.w;
  vRip = exp(-pow((r - 12.3 - 3.6 * fract(uTime * 0.5)) / 0.5, 2.0)) * uKick;
  vCme = exp(-pow((r - uCmeR) / 1.2, 2.0)) * uCmeA;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const ROCK_FS = /* glsl */`
uniform float uMaster, uMid, uHat; uniform vec3 uSunW, uT0, uT1;
varying vec3 vN; varying vec3 vW; varying vec3 vO; varying float vSeed; varying float vRip; varying float vCme;
${NOISE}
void main(){
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW), L = normalize(uSunW - vW);
  vec3 bump = vec3(snoise(vO * 3.0), snoise(vO * 3.0 + 3.1), snoise(vO * 3.0 + 7.4));
  N = normalize(N + 0.45 * bump);
  float m = 0.5 + 0.5 * snoise(vO * 7.0 + 2.0);
  vec3 base = mix(vec3(0.17, 0.16, 0.15), vec3(0.4, 0.33, 0.26), fract(vSeed * 7.3));
  base = mix(base, vec3(0.52, 0.5, 0.48), step(0.88, fract(vSeed * 3.1)));
  base *= 0.75 + 0.4 * m;
  float ndl = dot(N, L), mu = max(dot(N, V), 0.0);
  float dif = max(ndl, 0.0);
  vec3 H = normalize(L + V);
  float glint = pow(max(dot(N, H), 0.0), 40.0) * step(0.9, fract(vSeed * 57.0)) * (0.3 + 2.5 * uHat);
  vec3 col = base * (0.015 + 1.05 * dif) + vec3(glint);
  float f = pow(1.0 - mu, 2.5);
  vec3 tint = mix(uT0, uT1, step(0.93, fract(vSeed * 13.0)));
  col += tint * f * (0.08 + 0.3 * uMid + 1.6 * vRip);
  col += tint * vRip * 0.25 + vec3(1.0, 0.5, 0.2) * vCme * (0.3 + 1.2 * max(ndl, 0.0));
  gl_FragColor = vec4(col * uMaster, 1.0);
}`;
const DUST_VS = /* glsl */`
uniform float uClock, uTime, uKick, uMid, uH, uCmeR, uCmeA; attribute vec4 aO; attribute vec4 aX;
varying vec3 vC; varying float vB;
uniform vec3 uT0, uT1;
void main(){
  float r = aO.x; float ang = aO.y + uClock * 0.42 * pow(5.0 / r, 1.2);
  vec3 pos = vec3(cos(ang) * r, sin(ang) * r, aO.z);
  vec4 mv = modelViewMatrix * vec4(pos, 1.0); gl_Position = projectionMatrix * mv;
  float pxs = projectionMatrix[1][1] * uH * 0.5;
  float ripple = exp(-pow((r - 12.3 - 3.6 * fract(uTime * 0.5)) / 0.5, 2.0)) * uKick;
  float cme = exp(-pow((r - uCmeR) / 1.2, 2.0)) * uCmeA;
  vC = mix(mix(vec3(0.55, 0.5, 0.45), uT0, 0.4), uT1, step(0.93, aO.w) * 0.7);
  vB = 0.25 + 0.35 * uMid + 1.4 * ripple + 1.6 * cme;
  gl_PointSize = clamp(aX.x * pxs / -mv.z, 1.0, 3.0);
}`;
const DUST_FS = /* glsl */`
uniform float uMaster; varying vec3 vC; varying float vB;
void main(){ vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.1, length(d)); gl_FragColor = vec4(vC * vB * a * 0.35 * uMaster, 1.0); }`;

// comet: green coma billboard + particle tails (blue ion tail straight away from the Sun, curved yellow dust tail)
const COMA_FS = /* glsl */`
uniform float uMaster, uAct, uKick, uBurst; varying vec2 vUv;
void main(){
  vec2 uv = vUv * 2.0 - 1.0; float r2 = dot(uv, uv); if (r2 > 1.0) discard;
  float g = exp(-r2 * 9.0) * 0.5 + exp(-r2 * 70.0) * 0.9 + exp(-r2 * 600.0) * 1.2;
  vec3 c = mix(vec3(0.35, 1.0, 0.6), vec3(1.0, 0.98, 0.9), exp(-r2 * 60.0));
  gl_FragColor = vec4(c * g * (1.0 - r2) * uAct * (0.55 + 0.6 * uKick + 1.5 * uBurst) * uMaster, 1.0);
}`;
const TAIL_VS = /* glsl */`
uniform vec3 uCP, uA, uV; uniform float uTime, uAct, uLen, uHat, uH, uBurst, uCut;
attribute vec4 aT;                 // phase, lateral x, lateral y, kind (0 dust, 1 ion)
varying vec3 vC; varying float vB;
void main(){
  float ion = aT.w;
  float u = fract(aT.x + uTime * (ion > 0.5 ? 0.45 : 0.16));
  vec3 e1 = normalize(cross(uA, uV) + 1e-5), e2 = normalize(cross(e1, uA));
  vec3 pos; float b, sz;
  if (ion > 0.5) {
    float L = uLen * 1.8;
    float kink = sin(u * 11.0 - uTime * 2.2 + aT.y * 2.0) * 0.05 * u * L * (0.4 + uHat);
    pos = uCP + uA * (u * L) + e1 * (aT.y * 0.02 * L * (0.15 + u) + kink) + e2 * (aT.z * 0.02 * L * (0.15 + u));
    b = pow(1.0 - u, 1.2) * (0.55 + 0.9 * uHat) * (1.0 - uCut * smoothstep(0.1, 0.3, u) * (1.0 - smoothstep(0.45, 0.6, u)));
    vC = mix(vec3(0.45, 0.75, 1.0), vec3(0.25, 0.45, 1.0), u); sz = 0.035;
  } else {
    float L = uLen;
    pos = uCP + uA * (L * u) - uV * (L * 0.5 * u * u) + e1 * (aT.y * 0.13 * L * u) + e2 * (aT.z * 0.04 * L * u);
    b = pow(1.0 - u, 1.5);
    vC = mix(vec3(1.0, 0.92, 0.75), vec3(1.0, 0.75, 0.45), u); sz = 0.06;
  }
  b *= uAct * smoothstep(0.0, 0.04, u) * (1.0 + 1.5 * uBurst);
  vec4 mv = modelViewMatrix * vec4(pos, 1.0); gl_Position = projectionMatrix * mv;
  float pxs = projectionMatrix[1][1] * uH * 0.5, px = sz * (1.0 + 2.5 * u) * pxs / max(-mv.z, 0.05);
  float ps = clamp(px, 1.2, 24.0);
  vB = b * clamp(px / ps, 0.25, 1.0);
  gl_PointSize = ps;
}`;
const TAIL_FS = /* glsl */`
uniform float uMaster; varying vec3 vC; varying float vB;
void main(){ vec2 d = gl_PointCoord * 2.0 - 1.0; float r2 = dot(d, d); if (r2 > 1.0) discard; gl_FragColor = vec4(vC * vB * exp(-r2 * 3.5) * 0.11 * uMaster, 1.0); }`;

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
const MOONS = [   // [parent index, orbit radius, body radius, base colour, crater scale, maria, rad/beat, type]
  [2, 1.25, .16, [.62, .6, .58], 9, .9, .5, 1],                                                   // the Moon
  [4, 2.35, .1, [.85, .72, .3], 5, .6, 1.1, 9], [4, 2.75, .09, [.85, .82, .78], 4, .2, .8, 10],    // Io, Europa
  [4, 3.25, .14, [.55, .52, .48], 7, .5, .55, 1], [4, 3.75, .13, [.36, .33, .3], 10, .3, .4, 1],  // Ganymede, Callisto
  [5, 3.9, .14, [.8, .5, .2], 0, 0, .45, 11],                                                     // Titan
];
const SUN_R = 3.0;

// an indexed geosphere with lumpy, cratered displacement -> smooth-shaded rock
function rockGeo(detail, seed) {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const ico = new THREE.IcosahedronGeometry(1, detail), P = ico.attributes.position, map = new Map(), v = [], idx = [];
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
    let j = map.get(k); if (j === undefined) { j = v.length / 3; v.push(x, y, z); map.set(k, j); } idx.push(j);
  }
  const dir = () => { const z = rnd() * 2 - 1, a = rnd() * TAU, q = Math.sqrt(1 - z * z); return [q * Math.cos(a), q * Math.sin(a), z]; };
  const lumps = Array.from({ length: 5 }, () => [...dir(), .12 + .18 * rnd(), .3 + .4 * rnd()]);          // broad bulges
  const pits = Array.from({ length: 9 }, () => [...dir(), .05 + .08 * rnd(), .015 + .04 * rnd()]);       // craters (bowl + rim)
  const cuts = Array.from({ length: 6 }, () => [...dir(), .62 + .25 * rnd()]);                           // fracture planes
  for (let i = 0; i < v.length; i += 3) {
    const x = v[i], y = v[i + 1], z = v[i + 2]; let d = .9;
    for (const [lx, ly, lz, amp, w] of lumps) d += amp * Math.exp(-(1 - (x * lx + y * ly + z * lz)) / w);
    for (const [lx, ly, lz, amp, w] of pits) { const c = (1 - (x * lx + y * ly + z * lz)) / w; d += -amp * Math.exp(-c * 1.5) + amp * .45 * Math.exp(-((c - 1.3) ** 2) * 2.5); }
    for (const [lx, ly, lz, o] of cuts) { const k = (x * lx + y * ly + z * lz) * d; if (k > o) d *= o / k + (1 - o / k) * .15; }
    v[i] = x * d; v[i + 1] = y * d * .82; v[i + 2] = z * d * .7;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export class SolarSystem extends World {
  static title = 'SOLAR SYSTEM'; static flavors = { psy: 1.3, techno: .8, peak: 1.1 }; static calm = .7;
  static ownDrop = true;   // stages its own drop (flare + CME): the director's global drop flash is kept light
  constructor(s) {
    super(s);
    this.mats = []; this.tmpV = new THREE.Vector3();
    const geoHi = new THREE.SphereGeometry(1, 88, 56); geoHi.rotateX(Math.PI / 2);    // poles on local Z (shading is per pixel)
    const geoMid = new THREE.SphereGeometry(1, 48, 32); geoMid.rotateX(Math.PI / 2);
    this.sys = new THREE.Group(); this.group.add(this.sys);
    const sunW = new THREE.Vector3(0, 0, 0), cme = new THREE.Vector2(0, 0);
    const shared = { uSunW: { value: sunW }, uCme: { value: cme } };
    this.sunW = sunW; this.cme = cme;
    this.H = () => window.innerHeight * Math.min(window.devicePixelRatio || 1, 1.5);
    this.uH = { value: this.H() };
    const mk = (o) => { const m = new THREE.ShaderMaterial({ toneMapped: false, ...o }); m.uniforms.uMaster = { value: 1 }; this.mats.push(m); return m; };
    const add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
    // --- the Sun: granulated surface with spots + flares, corona billboard, braided prominence loops, CME shell
    this.spots = Array.from({ length: 6 }, () => new THREE.Vector4());
    this.sunMat = mk({ uniforms: { uTime: { value: 0 }, uKick: { value: 0 }, uFlare: { value: 0 }, uBass: { value: 0 }, uFlareK: { value: 0 }, uFlareP: { value: new THREE.Vector3(1, 0, 0) },
      uSpots: { value: this.spots }, uTint: { value: new THREE.Color(1, .6, .2) } }, vertexShader: PLANET_VS, fragmentShader: SUN_FS });
    this.sun = new THREE.Mesh(geoHi, this.sunMat); this.sun.scale.setScalar(SUN_R); this.sys.add(this.sun);
    this.corMat = mk({ uniforms: { uTime: { value: 0 }, uBass: { value: 0 }, uKick: { value: 0 }, uFlare: { value: 0 }, uScale: { value: 4.2 }, uSize: { value: SUN_R * 4.2 }, uTint: { value: new THREE.Color(1, .6, .2) } },
      vertexShader: BILL_VS, fragmentShader: CORONA_FS, ...add });
    this.corona = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.corMat); this.corona.frustumCulled = false; this.sys.add(this.corona);
    {
      const ARCS = 26, STR = 3, ERUPT = 2, SEGS = 56, n = (ARCS + ERUPT) * STR;
      const g = new THREE.InstancedBufferGeometry(), uv = new Float32Array((SEGS + 1) * 2 * 2), idx = [];
      for (let i = 0; i <= SEGS; i++) { uv.set([i / SEGS, -1, i / SEGS, 1], i * 4); if (i < SEGS) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEGS + 1) * 2 * 3), 3)); g.setAttribute('aUV', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
      const iD = new Float32Array(n * 3), iT = new Float32Array(n * 3), iS = new Float32Array(n * 4);
      for (let k = 0, o = 0; k < ARCS + ERUPT; k++) {
        const z = (Math.random() * 1.4 - .7) * (k >= ARCS ? .5 : 1), ph = Math.random() * TAU, rr = Math.sqrt(1 - z * z);
        const d = [rr * Math.cos(ph), rr * Math.sin(ph), z];
        let t = [-Math.sin(ph), Math.cos(ph), 0]; const tw = Math.random() * TAU, e2 = [d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0]];
        t = [0, 1, 2].map((i) => t[i] * Math.cos(tw) + e2[i] * Math.sin(tw));
        const seed = Math.random();
        for (let j = 0; j < STR; j++, o++) { iD.set(d, o * 3); iT.set(t, o * 3); iS.set([seed, (j - 1) * 1.6 + (Math.random() - .5) * .6, .04 + .03 * Math.random(), k >= ARCS ? 1 : 0], o * 4); }
      }
      g.setAttribute('iD', new THREE.InstancedBufferAttribute(iD, 3)); g.setAttribute('iT', new THREE.InstancedBufferAttribute(iT, 3)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(iS, 4));
      g.instanceCount = n;
      this.promMat = mk({ uniforms: { uTime: { value: 0 }, uKick: { value: 0 }, uFlare: { value: 0 }, uErupt: { value: 0 }, uR: { value: SUN_R }, uTint: { value: new THREE.Color(1, .6, .2) } },
        vertexShader: PROM_VS, fragmentShader: PROM_FS, side: THREE.DoubleSide, ...add });
      this.prom = new THREE.Mesh(g, this.promMat); this.prom.frustumCulled = false; this.sys.add(this.prom);
    }
    this.cmeMat = mk({ uniforms: { uTime: { value: 0 }, uAmp: { value: 0 }, uTint: { value: new THREE.Color(1, .6, .2) } }, vertexShader: PLANET_VS, fragmentShader: CME_FS, ...add, side: THREE.DoubleSide });
    this.cmeMesh = new THREE.Mesh(geoMid, this.cmeMat); this.cmeMesh.visible = false; this.sys.add(this.cmeMesh);
    // --- planets: pivot (orbit position) > tilt (axial tilt) > body (spin) + atmosphere shell + clouds + rings
    const planetMat = (type, P, base, param) => mk({
      defines: { TYPE: type },
      uniforms: { ...shared, uTime: { value: 0 }, uBand: { value: 0 }, uKick: { value: 0 },
        uTint: { value: new THREE.Color() }, uAtmo: { value: new THREE.Color(...P.atmo) }, uBase: { value: new THREE.Color(...(base || [.5, .5, .5])) },
        uParam: { value: new THREE.Vector4(...(param || [0, 0, Math.random() * 10, 0])) } },
      vertexShader: PLANET_VS, fragmentShader: PLANET_FS,
    });
    const atmoMat = (P, s) => mk({
      uniforms: { ...shared, uBand: { value: 0 }, uKick: { value: 0 }, uK: { value: Math.sqrt(1 - 1 / (s * s)) }, uAtmo: { value: new THREE.Color(...P.atmo) }, uTint: { value: new THREE.Color() } },
      vertexShader: PLANET_VS, fragmentShader: ATMO_FS, side: THREE.BackSide, ...add,
    });
    this.P = PLANETS.map((P, i) => {
      const pivot = new THREE.Group(), tilt = new THREE.Group(); this.sys.add(pivot); pivot.add(tilt);
      tilt.rotation.x = P.tilt; tilt.rotation.z = Math.random() * TAU;
      const mat = planetMat(P.type, P, P.base, P.param);
      const body = new THREE.Mesh(geoHi, mat); body.scale.setScalar(P.R); tilt.add(body);
      const sA = P.type >= 5 ? 1.08 : P.type === 1 || P.type === 4 ? 1.06 : P.type === 3 ? 1.1 : 1.12;
      const am = atmoMat(P, sA); const atmo = new THREE.Mesh(geoMid, am); atmo.scale.setScalar(P.R * sA); tilt.add(atmo);
      atmo.visible = P.type !== 1;                                                    // airless Mercury: no halo
      let ring = null, cloud = null;
      if (P.type === 3) {
        const cm = mk({ uniforms: { ...shared, uTime: { value: 0 }, uHat: { value: 0 }, uBand: { value: 0 }, uTint: { value: new THREE.Color() }, uParam: { value: new THREE.Vector4(0, 0, 4.2, 0) } },
          vertexShader: PLANET_VS, fragmentShader: CLOUD_FS, transparent: true, depthWrite: false });
        cloud = new THREE.Mesh(geoHi, cm); cloud.scale.setScalar(1.014); body.add(cloud);
      }
      if (P.type === 6 || P.type === 7) {
        const rg = P.type === 6 ? new THREE.RingGeometry(1.1, 2.36, 256, 4) : new THREE.RingGeometry(1.6, 2.08, 256, 2);
        const rm = mk({ defines: { RING: P.type === 6 ? 1 : 2 },
          uniforms: { ...shared, uTime: { value: 0 }, uHat: { value: 0 }, uBand: { value: 0 }, uKick: { value: 0 }, uPR: { value: P.R }, uTint: { value: new THREE.Color() }, uPW: { value: new THREE.Vector3() } },
          vertexShader: RING_VS, fragmentShader: RING_FS, side: THREE.DoubleSide, transparent: true, depthWrite: false });
        ring = new THREE.Mesh(rg, rm); ring.scale.setScalar(P.R); tilt.add(ring);
      }
      return { ...P, i, pivot, tilt, body, mat, atmo, am, ring, cloud, ph: Math.random() * TAU, band: 0, pos: [0, 0, 0], wpos: new THREE.Vector3() };
    });
    this.moons = MOONS.map(([pi, a, R, base, cs, maria, w, type]) => {
      const mat = planetMat(type, { atmo: type === 11 ? [1, .6, .3] : [.6, .6, .6] }, base, [cs, maria, Math.random() * 10, 0]);
      const body = new THREE.Mesh(geoMid, mat); body.scale.setScalar(R); this.sys.add(body);
      let atmo = null;
      if (type === 11) { const am = atmoMat({ atmo: [1, .6, .25] }, 1.15); atmo = new THREE.Mesh(geoMid, am); atmo.scale.setScalar(1.15); body.add(atmo); }
      return { pi, a, R, w, mat, body, atmo, ph: Math.random() * TAU };
    });
    // --- asteroid belt: instanced rocks in two detail tiers + fine dust points (Keplerian shear on the GPU)
    this.beltU = { uClock: { value: 0 }, uTime: { value: 0 }, uKick: { value: 0 }, uMid: { value: 0 }, uHat: { value: 0 }, uCmeR: { value: -100 }, uCmeA: { value: 0 },
      uT0: { value: new THREE.Color() }, uT1: { value: new THREE.Color() }, uSunW: { value: sunW }, uH: this.uH };
    const beltR = () => { for (;;) { const u = Math.random() + Math.random() + Math.random() - 1.5, r = 13.9 + u * 1.2 + (Math.random() < .06 ? (Math.random() - .5) * 3 : 0);
      if (Math.abs(r - 13.2) < .1 || Math.abs(r - 14.5) < .12) continue; return [r, u]; } };   // Kirkwood gaps
    const rockTier = (detail, n, s0, s1) => {
      const base = rockGeo(detail, 1234 + detail * 77), g = new THREE.InstancedBufferGeometry();
      g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('normal', base.attributes.normal);
      const iO = new Float32Array(n * 4), iS = new Float32Array(n * 4), iA = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        const [r, u] = beltR(), sz = s0 + (s1 - s0) * Math.random() ** 2.5;
        iO.set([r, Math.random() * TAU, (Math.random() - .5) * .5 * (1 + Math.abs(u)), Math.random()], i * 4);
        iS.set([sz * (.8 + .5 * Math.random()), sz * (.7 + .4 * Math.random()), sz * (.6 + .4 * Math.random()), (Math.random() - .5) * 1.6], i * 4);
        iA.set([Math.random() - .5, Math.random() - .5, Math.random() - .5, Math.random() * TAU], i * 4);
      }
      g.setAttribute('iO', new THREE.InstancedBufferAttribute(iO, 4)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(iS, 4)); g.setAttribute('iA', new THREE.InstancedBufferAttribute(iA, 4));
      g.instanceCount = n;
      const m = mk({ uniforms: this.beltU, vertexShader: ROCK_VS, fragmentShader: ROCK_FS });
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.sys.add(mesh); return mesh;
    };
    this.rocksBig = rockTier(2, 260, .06, .2);
    this.rocksSmall = rockTier(1, 1800, .02, .06);
    {
      const n = 14000, pos = new Float32Array(n * 3), aO = new Float32Array(n * 4), aX = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        const [r, u] = beltR();
        aO.set([r, Math.random() * TAU, (Math.random() - .5) * .5 * (1 + Math.abs(u)), Math.random()], i * 4);
        aX[i * 4] = .012 + Math.random() * .02;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aO', new THREE.BufferAttribute(aO, 4)); g.setAttribute('aX', new THREE.BufferAttribute(aX, 4));
      const m = mk({ uniforms: this.beltU, vertexShader: DUST_VS, fragmentShader: DUST_FS, ...add });
      this.dust = new THREE.Points(g, m); this.dust.frustumCulled = false; this.sys.add(this.dust);
    }
    // --- comet: nucleus + coma + ion / dust tails on an eccentric, inclined orbit
    {
      this.cmt = { q: 4.4, Q: 31, inc: .32, w: Math.random() * TAU, M0: Math.random() * TAU };
      this.cmt.a = (this.cmt.q + this.cmt.Q) / 2; this.cmt.e = (this.cmt.Q - this.cmt.q) / (this.cmt.Q + this.cmt.q);
      this.comet = new THREE.Group(); this.sys.add(this.comet);
      const nm = planetMat(1, { atmo: [.5, 1, .7] }, [.32, .3, .28], [6, .2, 2.2, 0]);
      this.nucleus = new THREE.Mesh(geoMid, nm); this.nucleus.scale.set(.07, .05, .045); this.comet.add(this.nucleus);
      this.comaMat = mk({ uniforms: { uSize: { value: .8 }, uAct: { value: 1 }, uKick: { value: 0 }, uBurst: { value: 0 } }, vertexShader: BILL_VS, fragmentShader: COMA_FS, ...add });
      this.coma = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.comaMat); this.coma.frustumCulled = false; this.comet.add(this.coma);
      const nD = 7000, nI = 3500, n = nD + nI, aT = new Float32Array(n * 4);
      const gs = () => { let u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * Math.random()); };
      for (let i = 0; i < n; i++) aT.set([Math.random(), gs(), gs(), i < nD ? 0 : 1], i * 4);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aT', new THREE.BufferAttribute(aT, 4));
      this.tailMat = mk({ uniforms: { uCP: { value: new THREE.Vector3() }, uA: { value: new THREE.Vector3(1, 0, 0) }, uV: { value: new THREE.Vector3(0, 1, 0) }, uTime: { value: 0 }, uAct: { value: 1 },
        uLen: { value: 4 }, uHat: { value: 0 }, uH: this.uH, uBurst: { value: 0 }, uCut: { value: 0 } }, vertexShader: TAIL_VS, fragmentShader: TAIL_FS, ...add });
      this.tail = new THREE.Points(g, this.tailMat); this.tail.frustumCulled = false; this.sys.add(this.tail);
    }
    // --- starfield with a Milky Way band + soft haze puffs (outside the tilted system, fixed to the sky)
    {
      const nS = 24000, nH = 5000, n = nS + nH, pos = new Float32Array(n * 3), aC = new Float32Array(n * 4);
      const tilt = .6, band = () => { const ph = Math.random() * TAU, b = (Math.random() + Math.random() + Math.random() - 1.5) * .22; return [Math.cos(ph) * Math.cos(b), Math.sin(ph) * Math.cos(b), Math.sin(b), ph]; };
      for (let i = 0; i < n; i++) {
        let x, y, z, ph = 0;
        if (i >= nS || Math.random() < .45) [x, y, z, ph] = band();
        else { z = Math.random() * 2 - 1; const a = Math.random() * TAU, rr = Math.sqrt(1 - z * z); x = rr * Math.cos(a); y = rr * Math.sin(a); }
        const y2 = y * Math.cos(tilt) - z * Math.sin(tilt), z2 = y * Math.sin(tilt) + z * Math.cos(tilt);
        const R = 32 + Math.random() * 4.5; pos.set([x * R, y2 * R, z2 * R], i * 3);
        if (i >= nS) {
          const core = Math.exp(-(((mod(ph - 1, TAU) - Math.PI) / .9) ** 2));          // brighter, warmer towards the galactic core
          const c = Math.random() < .7 ? [.75 + .25 * core, .7, .85 - .3 * core] : Math.random() < .5 ? [.9, .35, .6] : [.35, .55, 1];
          const k = .5 + 1.2 * core; aC.set([c[0] * k, c[1] * k, c[2] * k, 1.5 + 2 + 3 * Math.random() * (1 + core)], i * 4);
          continue;
        }
        const temp = Math.random(), r = Math.random() ** 2.2;
        const c = temp < .3 ? [.7, .8, 1] : temp < .8 ? [1, .97, .92] : [1, .78, .55];
        const k = .25 + .9 * r; aC.set([c[0] * k, c[1] * k, c[2] * k, r], i * 4);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.BufferAttribute(aC, 4));
      this.starMat = mk({ uniforms: { uTime: { value: 0 }, uHat: { value: 0 }, uSat: { value: 0 }, uH: this.uH }, vertexShader: STAR_VS, fragmentShader: STAR_FS, ...add });
      this.stars = new THREE.Points(g, this.starMat); this.stars.frustumCulled = false; this.group.add(this.stars);
    }
    // --- thin neon orbit rings (8 planets + the Moon) as thick CPU lines: 9 x 256 = 2304 edges
    this.ON = 256; this.orb = this.lines(PLANETS.length + 1, this.ON, true, .03);
    this.oP = new Float32Array((PLANETS.length + 1) * this.ON * 3); this.oC = new Float32Array((PLANETS.length + 1) * this.ON * 4);
    this.cs = Array.from({ length: this.ON }, (_, j) => [Math.cos(j / this.ON * TAU), Math.sin(j / this.ON * TAU)]);
    // smoothed music
    this.sm = { kick: 0, bass: 0, energy: .5, build: 0, hat: 0, mid: 0, spd: 1, calm: 0 };
    try { const q = new URLSearchParams(location.search); if (q.has('svar')) this.variant = +q.get('svar'); } catch (e) { /* test hook only */ }
    this.tSim = 0; this.focusK = 0; this.lastDrop = -999; this.tiltS = 0; this.camT = [0, 0, 0];
    this.kPrev = 0; this.flareK = 0; this.seedSpots();
  }

  seedSpots() {          // sunspot groups in the two active latitude belts
    for (let i = 0; i < 6; i++) {
      const on = i < 5 + Math.floor(Math.random() * 2), z = (Math.random() < .5 ? -1 : 1) * (.15 + .35 * Math.random()), a = Math.random() * TAU, q = Math.sqrt(1 - z * z);
      this.spots[i].set(q * Math.cos(a), q * Math.sin(a), z, on ? .04 + .07 * Math.random() ** 2 : 0);
    }
  }
  vary() { super.vary(); this.seedSpots(); this.cmt.w = Math.random() * TAU; }

  // system-plane point -> world (the system group is tilted about X)
  toWorld(x, y, z, out) { const c = Math.cos(this.tiltS), s = Math.sin(this.tiltS); out[0] = x; out[1] = y * c - z * s; out[2] = y * s + z * c; return out; }

  update(F, D, now) {
    const L = D.pal.list(now), sm = this.sm, dt = Math.min(D.dt || 1 / 60, .1), B = D.B;
    const lp = (k, x, r) => { sm[k] += (x - sm[k]) * (1 - Math.exp(-dt * r)); };
    lp('kick', F.kick_env, 30); lp('bass', F.bass, 6); lp('energy', F.energy, 2); lp('build', F.build, 2); lp('hat', F.hat_env, 25); lp('mid', F.mid, 6);
    const brk = F.state === 'breakdown' ? 1 : 0; lp('calm', brk, 1.2);
    const v = this.variant % 4;
    this.uH.value = this.H();
    // the beat clock: planets surge forward on every beat, builds accelerate, breakdowns drift
    lp('spd', (1 - .72 * sm.calm) * (1 + 2.6 * sm.build) * (.7 + .6 * sm.energy), 1.5);
    const fr = mod(B, 1), beats = Math.floor(B) + .55 * smooth(fr) + .45 * fr;
    const clock = this.advance(beats, sm.spd);
    this.tSim += dt * (.35 + .9 * sm.energy) * (1 - .55 * sm.calm) * (1 + 1.5 * sm.build);
    const T = this.tSim;
    // drop -> solar flare + eruptive prominence + coronal mass ejection sweeping outward over ~9 beats
    const dropB = (D.CH && D.CH.lastDropB > -900) ? D.CH.lastDropB : (D.rig && D.rig.dropB) || -999;
    const age = B - dropB, cmeOn = age >= 0 && age < 10;
    const flare = cmeOn ? Math.exp(-age * .45) : 0;
    const cmeR = SUN_R + Math.max(age, 0) * 3.4, cmeA = cmeOn ? (1 - age / 10) ** 1.5 * (age < .4 ? age / .4 : 1) : 0;
    this.cme.set(cmeOn ? cmeR : -100, cmeA);
    this.cmeMesh.visible = cmeOn && cmeA > .01; this.cmeMesh.scale.setScalar(cmeR);
    this.cmeMat.uniforms.uTime.value = T; this.cmeMat.uniforms.uAmp.value = cmeA;
    // kick on the bar's "1" -> a flare ribbon over one of the sunspots
    const kEdge = F.kick_env > .55 && this.kPrev <= .55; this.kPrev = F.kick_env;
    if (kEdge && F.bar_beat === 0) { const on = this.spots.filter((s) => s.w > 0), s = on[Math.floor(Math.random() * on.length)]; if (s) this.sunMat.uniforms.uFlareP.value.set(s.x, s.y, s.z).normalize(); this.flareK = 1 - .5 * sm.calm; }
    this.flareK *= Math.exp(-dt * 3.5);
    // system tilt per variant
    const tiltT = v === 2 ? .62 + .12 * Math.sin(this.seed) : v === 3 ? .2 : .08;
    this.tiltS += (tiltT - this.tiltS) * (1 - Math.exp(-dt * .8));
    this.sys.rotation.x = this.tiltS;
    this.sunW.set(0, 0, 0); this.sys.updateMatrixWorld(); this.sys.localToWorld(this.sunW);
    // Sun
    const sunTint = D.pal.at(.05 + now * .01, now, L);
    const su = this.sunMat.uniforms; su.uTime.value = T; su.uKick.value = sm.kick * (1 - .6 * sm.calm); su.uFlare.value = flare; su.uBass.value = sm.bass; su.uTint.value.setRGB(...sunTint);
    su.uFlareK.value = Math.max(this.flareK, flare);
    this.sun.scale.setScalar(SUN_R * (1 + .03 * sm.kick * (1 - .6 * sm.calm) + .05 * flare));
    this.sun.rotation.z = T * .05;
    const cu = this.corMat.uniforms; cu.uTime.value = T; cu.uBass.value = sm.bass; cu.uKick.value = sm.kick; cu.uFlare.value = flare; cu.uTint.value.setRGB(...sunTint);
    cu.uScale.value = 4.2 * (1 + .1 * sm.bass); cu.uSize.value = SUN_R * cu.uScale.value;
    const pu = this.promMat.uniforms; pu.uTime.value = T; pu.uKick.value = sm.kick * (1 - .6 * sm.calm); pu.uFlare.value = flare; pu.uTint.value.setRGB(...sunTint);
    pu.uErupt.value = cmeOn ? clamp(age / 5) : 0;
    this.prom.rotation.z = this.sun.rotation.z;
    // spectrum bands per planet
    const sp = F.spectrum;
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
      const a = P.am.uniforms; a.uBand.value = P.band * (1 - .4 * sm.calm); a.uKick.value = sm.kick * .4; a.uTint.value.setRGB(...tint);
      if (P.cloud) { const c = P.cloud.material.uniforms; c.uTime.value = T + P.i * 10; c.uHat.value = sm.hat * (1 - .5 * sm.calm); c.uBand.value = P.band; }
      if (P.ring) {
        const r = P.ring.material.uniforms; r.uTime.value = T; r.uHat.value = sm.hat * (1 - .5 * sm.calm); r.uBand.value = P.band; r.uKick.value = sm.kick; r.uTint.value.setRGB(...tint);
        P.pivot.getWorldPosition(r.uPW.value);
      }
    }
    for (const M of this.moons) {
      const P = this.P[M.pi], th = M.ph + clock * M.w;
      M.body.position.set(P.pos[0] + Math.cos(th) * M.a, P.pos[1] + Math.sin(th) * M.a, Math.sin(th) * M.a * .04);
      M.body.rotation.z = th + Math.PI;                                           // tidally locked
      const u = M.mat.uniforms; u.uTime.value = T; u.uBand.value = P.band * .6; u.uKick.value = sm.kick * .4; u.uTint.value.setRGB(...D.pal.at(P.i / 8 + .1 + now * .02, now, L));
      if (M.atmo) { const a = M.atmo.material.uniforms; a.uBand.value = P.band * .6; a.uTint.value.setRGB(...D.pal.at(P.i / 8 + .1 + now * .02, now, L)); }
      if (M.pi === 2) this.moonTh = th;
    }
    // belt (rocks + dust share one uniform set) + stars
    const bu = this.beltU; bu.uClock.value = clock; bu.uTime.value = T; bu.uKick.value = sm.kick; bu.uMid.value = sm.mid; bu.uHat.value = sm.hat;
    bu.uCmeR.value = cmeOn ? cmeR : -100; bu.uCmeA.value = cmeA;
    bu.uT0.value.setRGB(...D.pal.at(.3 + now * .02, now, L)); bu.uT1.value.setRGB(...D.pal.at(.75 + now * .02, now, L));
    this.starMat.uniforms.uTime.value = now; this.starMat.uniforms.uHat.value = sm.hat;
    this.starMat.uniforms.uSat.value = this.group.scale.x < .98 ? 1 : 0;          // seen from outside as a VR satellite: the haze ring stays soft
    this.stars.rotation.z = now * .004;
    // comet: Kepler orbit on the beat clock (whips round the Sun, crawls at aphelion)
    {
      const c = this.cmt, n = .42 * Math.pow(5 / c.a, 1.2) * 1.6, M = c.M0 + clock * n;
      let E = M; for (let i = 0; i < 6; i++) E -= (E - c.e * Math.sin(E) - M) / (1 - c.e * Math.cos(E));
      const sq = Math.sqrt(1 - c.e * c.e), ox = c.a * (Math.cos(E) - c.e), oy = c.a * sq * Math.sin(E);
      const vx = -Math.sin(E), vy = sq * Math.cos(E);
      const cw = Math.cos(c.w), sw = Math.sin(c.w), ci = Math.cos(c.inc), si = Math.sin(c.inc);
      const rot = (x, y) => { const X = x * cw - y * sw, Y = x * sw + y * cw; return [X, Y * ci, Y * si]; };
      const p = rot(ox, oy), vv = rot(vx, vy), r = Math.hypot(p[0], p[1], p[2]), vl = Math.hypot(vv[0], vv[1], vv[2]);
      this.comet.position.set(p[0], p[1], p[2]); this.nucleus.rotation.set(T * .7, T * .4, 0);
      const act = clamp(7 / r, .12, 1.4), cmeHit = Math.exp(-(((r - cmeR) / 1.6) ** 2)) * cmeA;
      const tu = this.tailMat.uniforms; tu.uCP.value.set(p[0], p[1], p[2]); tu.uA.value.set(p[0] / r, p[1] / r, p[2] / r); tu.uV.value.set(vv[0] / vl, vv[1] / vl, vv[2] / vl);
      tu.uTime.value = T; tu.uAct.value = act; tu.uLen.value = (2.2 + 2.5 * sm.energy + 2 * sm.build) * Math.min(1.5, act + .3) * (1 - .3 * sm.calm);
      tu.uHat.value = sm.hat * (1 - .5 * sm.calm); tu.uBurst.value = cmeHit; tu.uCut.value = clamp(cmeHit * 2);
      const co = this.comaMat.uniforms; co.uAct.value = act; co.uKick.value = sm.kick; co.uBurst.value = cmeHit; co.uSize.value = .35 + .5 * act + .3 * cmeHit;
      this.cometR = r;
    }
    // orbit rings: palette neon, a comet-tail glow trailing each planet, a flash when the CME wave passes
    const ON = this.ON, oP = this.oP, oC = this.oC, w3 = this.tmp3 || (this.tmp3 = [0, 0, 0]);
    for (let k = 0; k <= PLANETS.length; k++) {
      const moon = k === PLANETS.length, P = moon ? this.P[2] : this.P[k];
      const R = moon ? MOONS[0][1] : P.a, cx = moon ? P.pos[0] : 0, cy = moon ? P.pos[1] : 0;
      const pa = moon ? (this.moonTh || 0) : Math.atan2(P.pos[1], P.pos[0]);
      const col = D.pal.at(k / 9 + now * .02, now, L), prad = moon ? MOONS[0][2] / R : P.R / R;
      const hit = moon ? 0 : Math.exp(-(((R - cmeR) / 1.6) ** 2)) * cmeA;
      const base = (moon ? .2 : .1) * (1 - .3 * sm.calm) + .1 * P.band + .22 * sm.kick * (k % 2 === F.beat_count % 2 ? 1 : .3) + 1.4 * hit;
      for (let j = 0; j < ON; j++) {
        const [c, s] = this.cs[j], o = k * ON + j;
        this.toWorld(cx + c * R, cy + s * R, 0, w3);
        oP[o * 3] = w3[0]; oP[o * 3 + 1] = w3[1]; oP[o * 3 + 2] = w3[2];
        const behind = mod(pa - j / ON * TAU, TAU), tail = Math.exp(-behind * 2.2), da = Math.min(behind, TAU - behind);
        const g = (base + (moon ? .3 : .85) * tail * (.5 + .7 * P.band)) * clamp((da - 1.05 * prad) / (2 * prad));   // fades out inside the planet
        oC[o * 4] = col[0]; oC[o * 4 + 1] = col[1]; oC[o * 4 + 2] = col[2]; oC[o * 4 + 3] = g;
      }
    }
    this.orb.push(oP, oC, .018 + .012 * sm.kick);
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
