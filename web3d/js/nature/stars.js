// AEIOU 3D - nature worlds: SHOOTING STARS (high definition).
// You stand in a night desert under a huge sky: a procedural sky dome (the Milky Way with its bright warm core, dark dust
// lanes, pink / blue nebulae, a teal airglow on the horizon) + ~86k twinkling stars on the celestial sphere, turning
// slowly about the pole; below, dunes and three layered mountain ranges (sky-lit crests, haze between the ranges) that
// light up under fireballs and drops. Meteors are GPU instanced: an elongated white-hot head (flickering, coloured by
// its "metal" + the palette), an incandescent wake, and a persistent ionisation train that lingers, widens, drifts in
// the upper-air wind and twists; big ones fragment into a cluster of pieces and end in a terminal burst of sparks.
// All motion is analytic in the shaders (birth time + path params per meteor), so the CPU only writes a few floats
// when something is launched.
// Music: kick -> a meteor (the bar's "1" -> a big fireball that fragments, bursts and lights the land)
//        hats -> the sky twinkles (a fresh subset each hat), train shimmer   spectrum -> meteor colours + trail lengths,
//        star brightness per bin, nebula glow   energy/build -> rate (a build grows into a shower from the radiant)
//        drop -> a massive burst from the radiant + sky / land flash   breakdown -> few, long, slow dreamy meteors
//        beat clock -> sky rotation, radiant drift, a kick ripple rolling across the sky from the radiant
// Variants: RADIANT shower, CROSSFIRE, SPIRAL comet swarm, STARFALL (vertical downpour) - each with its own view.
import * as THREE from 'three';
import { TAU, clamp, smooth, mod } from '../util.js';
import { World } from '../worlds.js';
import { SPEC_N } from '../music.js';
import { GLOW } from '../gfx.js';

const MAXM = 420, SEG = 72, MAXS = 16000, NPAL = 8;
const N_FIELD = 46000, N_BAND = 40000;
const RS = 150, DOME_R = 175, GZ = -3, SKY = [0, 0, 12];   // star sphere, sky dome, ground level, meteor-field centre

const PAL_GLSL = `
uniform vec3 uPal[${NPAL}];
vec3 palAt(float x){ x = fract(x) * ${NPAL}.0; float fi = floor(x); int i = int(fi); int j = int(mod(fi + 1.0, ${NPAL}.0));
  return mix(uPal[i], uPal[j], smoothstep(0.0, 1.0, x - fi)); }
`;
const pxScale = `float pxs = projectionMatrix[1][1] * uH * 0.5;`;   // pixels per world unit at depth 1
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
  for (int i = 0; i < 6; i++) { if (i >= oct) break; s += a * snoise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; }
  return s;
}
`;

// ------------------------------------------------------------------------------------------------ sky dome (galactic frame:
// the Milky Way lies in the local z = 0 plane, its core towards +x)
const DOME_VS = /* glsl */`
varying vec3 vD;
void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const DOME_FS = /* glsl */`
uniform float uMaster, uBright, uFlash, uNeb, uBass, uTime; uniform vec3 uTint, uTint2, uUp;
varying vec3 vD;
${NOISE}
void main(){
  vec3 d = normalize(vD);
  float b = asin(clamp(d.z, -1.0, 1.0)), l = atan(d.y, d.x);
  float core = exp(-(l * l / 0.28 + b * b / 0.022));
  float w = 0.085 + 0.11 * exp(-l * l / 0.7);
  float band = exp(-b * b / (w * w)) * (0.4 + 0.6 * exp(-l * l / 1.6));
  vec3 col = vec3(0.0);
  if (band + core > 0.004) {
    float cl = fbm(d * 7.0, 5);
    float glow = band * (0.45 + 0.6 * smoothstep(-0.4, 0.5, cl)) + core * (1.4 + 0.5 * cl);
    float dust = fbm(d * 11.0 + 3.1, 4);
    float rift = exp(-pow((b - 0.012 * sin(l * 3.0) + 0.012 * dust) / (0.02 + 0.02 * exp(-l * l / 0.5)), 2.0));
    float absorb = clamp(rift * (0.5 + 0.3 * smoothstep(-0.4, 0.4, dust)) + smoothstep(0.1, 0.5, dust) * 0.3, 0.0, 0.9);
    vec3 warm = vec3(1.0, 0.85, 0.66), cool = vec3(0.62, 0.72, 1.0);
    vec3 mw = mix(cool, warm, clamp(core * 2.5 + 0.35 * exp(-l * l / 1.0), 0.0, 1.0));
    mw = mix(mw, mw * (0.5 + uTint), 0.3) * max(glow, 0.0) * (1.0 - absorb);
    float neb = smoothstep(0.2, 0.6, fbm(d * 6.0 + 11.0, 3)) * band;
    float refl = smoothstep(0.25, 0.6, fbm(d * 7.0 + 21.0, 2)) * band;
    mw += mix(vec3(1.0, 0.2, 0.42), uTint2, 0.3) * neb * (0.45 + 0.9 * uNeb) * (1.0 - 0.6 * absorb);
    mw += vec3(0.25, 0.45, 1.0) * refl * 0.22 * (1.0 - absorb);
    col += mw * uBright * (1.0 + 0.25 * uBass);
  }
  // world frame: night-sky gradient, teal airglow + warm far-off glow on the horizon
  float el = dot(d, uUp);
  col += vec3(0.0015, 0.003, 0.008) + vec3(0.004, 0.012, 0.02) * exp(-max(el, 0.0) * 5.0);
  col += vec3(0.02, 0.07, 0.06) * exp(-pow((el - 0.03) / 0.06, 2.0)) * 0.8;
  col += mix(vec3(0.05, 0.02, 0.01), uTint2 * 0.04, 0.4) * exp(-pow(el / 0.1, 2.0));
  col *= 1.0 + 2.0 * uFlash;
  col += uTint * uFlash * 0.03 * exp(-max(el, 0.0) * 2.0);
  gl_FragColor = vec4(col * uMaster, 1.0);
}`;

// ------------------------------------------------------------------------------------------------ star sphere
const STAR_VS = /* glsl */`
${PAL_GLSL}
attribute vec4 aR;            // phase, size (world, at the sphere), palette x, kind (0 star, 1 band star)
uniform float uTime, uH, uHat, uHatSeed, uKick, uKickR, uEnergy, uBright, uFlash, uPalShift; uniform vec3 uRad;
uniform float uSpec[${SPEC_N}];
varying vec3 vC; varying float vA;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float z = max(-mv.z, 0.05); ${pxScale}
  float ph = aR.x;
  float tw = 0.6 + 0.4 * sin(uTime * (0.9 + 3.2 * fract(ph * 7.13)) + ph * 40.0);
  tw *= 0.82 + 0.18 * sin(uTime * (6.0 + 6.0 * fract(ph * 3.7)) + ph * 13.0);           // scintillation
  float hat = step(0.83, fract(ph * 91.7 + uHatSeed)) * uHat;                         // a fresh subset flashes on every hat
  float sp = uSpec[int(fract(ph * 17.31) * ${SPEC_N - 1}.99)];
  float ang = acos(clamp(dot(normalize(position), uRad), -1.0, 1.0));
  float ring = exp(-pow((ang - uKickR) / 0.1, 2.0)) * uKick;                          // kick ripple across the sky
  float base = 0.25 + 2.2 * pow(fract(ph * 31.7), 7.0);
  float br = uBright * base * tw * (1.0 + 1.3 * sp * uEnergy) + 2.6 * hat + 1.3 * ring + uFlash;
  vec3 pc = palAt(aR.z + uPalShift);
  float temp = fract(ph * 5.1);
  vec3 bb = temp < 0.25 ? vec3(0.7, 0.8, 1.0) : temp < 0.75 ? vec3(1.0, 0.97, 0.92) : vec3(1.0, 0.75, 0.5);
  vC = mix(bb, pc, 0.25 + 0.35 * ring + 0.3 * hat);
  float px = aR.y * pxs / z * (1.0 + 0.7 * hat + 0.5 * ring);
  float ps = clamp(px, 1.5, 9.0);
  vA = br * clamp(px / ps, 0.12, 1.0);
  gl_PointSize = ps;
  gl_Position = projectionMatrix * mv;
}`;
const STAR_FS = /* glsl */`
uniform float uMaster;
varying vec3 vC; varying float vA;
void main(){
  vec2 d = gl_PointCoord * 2.0 - 1.0; float r2 = dot(d, d); if (r2 > 1.0) discard;
  float k = exp(-r2 * 7.0) + 0.2 * exp(-r2 * 2.5) * (1.0 - r2);
  gl_FragColor = vec4(vC * vA * k * uMaster, 1.0);
}`;

// ------------------------------------------------------------------------------------------------ the land: dunes + mountain ranges
const LAND_VS = /* glsl */`
attribute vec2 aK;            // kind (0 ground, 1..3 mountain range), height fraction on the range
varying vec3 vP; varying vec3 vW; varying vec3 vN; varying vec2 vK;
void main(){
  vP = position; vK = aK; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const LAND_FS = /* glsl */`
uniform float uMaster, uFlash, uFire, uKick; uniform vec3 uFireC, uGlow, uTint;
varying vec3 vP; varying vec3 vW; varying vec3 vN; varying vec2 vK;
${NOISE}
void main(){
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  float dist = length(vW - cameraPosition), sky = 0.35 + 0.65 * max(N.z, 0.0);
  vec3 base; float rim = 0.0;
  if (vK.x < 0.5) {
    float rip = 0.5 + 0.5 * sin(dot(vP.xy, vec2(0.8, 0.6)) * 5.0 + 2.5 * snoise(vec3(vP.xy * 0.12, 1.0)));
    float grain = snoise(vec3(vP.xy * 3.0, 4.0));
    base = vec3(0.008, 0.0075, 0.009) * (0.75 + 0.45 * rip * smoothstep(40.0, 5.0, dist) + 0.12 * grain);
  } else if (vK.x > 3.5) {                                  // saguaros / boulders: dark silhouettes with a sky-lit rim
    float rib = vK.x > 4.5 ? 0.85 + 0.3 * snoise(vP * 2.5) : 1.0;
    base = (vK.x > 4.5 ? vec3(0.007, 0.0058, 0.005) : vec3(0.0032, 0.0042, 0.003)) * (0.8 + 0.4 * vK.y) * rib;
    rim = pow(1.0 - abs(dot(N, V)), 3.0) * (0.4 + 0.6 * vK.y);
  } else {
    float a = atan(vP.y, vP.x);
    float gul = snoise(vec3(a * 70.0, vP.z * 0.35, vK.x * 3.0)) * 0.6 + snoise(vec3(a * 190.0, vP.z * 1.2, vK.x)) * 0.4;
    base = mix(vec3(0.0015, 0.0015, 0.0025), vec3(0.004, 0.004, 0.0065), vK.y) * (0.75 + 0.35 * gul);
    rim = smoothstep(0.82, 1.0, vK.y) * pow(1.0 - abs(dot(N, V)), 2.0);
  }
  vec3 col = base * sky;
  col += uGlow * rim * (0.012 + 0.03 * uKick);
  vec3 L = normalize(vec3(0.3, 0.2, 1.0));
  col += (uFireC * uFire + vec3(1.0, 0.95, 0.9) * uFlash) * base * 6.0 * (0.25 + 0.75 * max(dot(N, L), 0.0));
  float haze = vK.x < 0.5 || vK.x > 3.5 ? smoothstep(30.0, 160.0, dist) * 0.8 : 0.15 + 0.25 * (vK.x - 1.0);
  col = mix(col, uGlow * 0.006 + vec3(0.0015, 0.0025, 0.005), haze * (1.0 - 0.6 * vK.y * step(0.5, vK.x)));
  gl_FragColor = vec4(col * uMaster, 1.0);
}`;

// ------------------------------------------------------------------------------------------------ meteors (instanced ribbons + heads)
const MET_VS = /* glsl */`
${PAL_GLSL}
attribute vec3 aUV;           // ribbon: (s 0 head..1 end of the train, side -1..1, 0)   head billboard: (cx, cy, 1)
attribute vec3 iP0; attribute vec3 iV; attribute vec4 iT; attribute vec4 iC; attribute vec4 iC2; attribute vec4 iX;
// iT: birth, life, trail time, width   iC: head rgb, intensity   iC2: tail rgb, spin rate about z (rad/s)
// iX: train time, train intensity, seed, -
uniform float uTime, uH, uHat; uniform vec3 uWind;
varying vec3 vCol; varying vec2 vQ; varying float vA; varying float vS; varying float vHead; varying float vTrain; varying float vSeed;
vec3 path(float t){ vec3 q = iP0 + iV * t; float a = iC2.w * t, c = cos(a), s = sin(a); return vec3(c * q.x - s * q.y, s * q.x + c * q.y, q.z); }
void main(){
  float age = uTime - iT.x, life = iT.y, T = iT.z, Tr = max(iX.x, 0.001), tot = T + iX.x;
  vHead = aUV.z; vQ = aUV.xy; vS = aUV.x; vSeed = iX.z; vTrain = 0.0;
  if (age < 0.0 || age > life + tot || iC.w <= 0.0) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); vA = 0.0; vCol = vec3(0.0); return; }
  float x = age / life;
  float flick = 0.82 + 0.18 * sin(age * 53.0 + iX.z * 40.0) * sin(age * 31.0 + iX.z * 17.0);
  float env = smoothstep(0.0, 0.1 * life, age) * (1.0 - smoothstep(0.85 * life, life, age)) * (0.7 + 0.7 * x * x) * flick;  // flares before it burns out
  ${pxScale}
  if (aUV.z > 0.5) {                                         // glowing head: a teardrop stretched back along the flight
    float ta = min(age, life);
    vec4 c0 = modelViewMatrix * vec4(path(ta), 1.0);
    vec3 dv = (modelViewMatrix * vec4(path(ta) - path(ta - 0.03), 0.0)).xyz;
    vec2 fwd = length(dv.xy) > 1e-6 ? normalize(dv.xy) : vec2(1.0, 0.0), sd = vec2(-fwd.y, fwd.x);
    float z = max(-c0.z, 0.05), sz = clamp(iT.w * 3.0 * (0.8 + 0.5 * env), 6.0 * z / pxs, 40.0 * z / pxs);
    c0.xy += sd * aUV.y * sz + fwd * aUV.x * sz * (aUV.x > 0.0 ? 1.0 : 2.6);
    vA = iC.w * env * (age <= life ? 1.0 : 0.0) * clamp(iT.w * 3.0 * pxs / z / 6.0, 0.35, 1.0);
    vCol = iC.rgb;
    gl_Position = projectionMatrix * c0; return;
  }
  float s = aUV.x, tau = s * tot, ts = age - tau, tt = clamp(ts, 0.0, life), lag = age - tt;
  vec3 p = path(tt) + uWind * lag * lag * 0.12;              // the train drifts in the upper-air wind
  vec4 c0 = modelViewMatrix * vec4(p, 1.0);
  vec3 tv = (modelViewMatrix * vec4(path(tt + 0.01) - path(tt - 0.01), 0.0)).xyz;
  vec3 side = cross(tv, c0.xyz); float sl = length(side); side = sl > 1e-6 ? side / sl : vec3(0.0, 1.0, 0.0);
  float z = max(-c0.z, 0.05), pw = 1.3 * z / pxs;          // world size of ~1.3 px at this depth
  float hot = pow(max(1.0 - tau / max(T, 1e-3), 0.0), 1.25);
  float wTrail = iT.w * hot * (0.65 + 0.35 * env);
  float wTrain = iX.y > 0.0 ? iT.w * (0.3 + 2.4 * lag / Tr) : 0.0;
  float w = max(wTrail, wTrain), wv = max(w, pw);
  float twist = sin(s * 23.0 + uTime * 1.3 + iX.z * 9.0) * 0.25 * wTrain * smoothstep(0.0, Tr, lag);
  c0.xyz += side * (aUV.y * wv + twist);
  float alive = step(0.0, ts) * (1.0 - step(life, ts)) * smoothstep(0.0, 0.02, ts);   // no trail before birth / past death
  float fade = 1.0 - smoothstep(0.0, T, age - life);         // the incandescent wake fades after the head burns out
  float trail = pow(max(1.0 - tau / max(T, 1e-3), 0.0), 1.7) * max(env, 0.35 * step(life, age)) * fade;
  float train = iX.y * exp(-lag / Tr * 2.2) * smoothstep(0.0, 0.12, lag) * (iT.w * 0.3 + 1e-4) / max(wTrain, 1e-4) * (0.8 + 0.5 * uHat);
  vTrain = train / (trail + train + 1e-4);
  vA = iC.w * alive * (trail + train) * clamp(w / wv + 0.15, 0.0, 1.0);
  vec3 tc = mix(iC.rgb, iC2.rgb, smoothstep(0.0, 0.7, tau / max(T, 1e-3)));
  vCol = mix(tc, mix(vec3(0.25, 1.0, 0.55), iC2.rgb, 0.45), vTrain);
  gl_Position = projectionMatrix * c0;
}`;
const MET_FS = /* glsl */`
uniform float uMaster;
varying vec3 vCol; varying vec2 vQ; varying float vA; varying float vS; varying float vHead; varying float vTrain; varying float vSeed;
void main(){
  if (vA <= 0.0) discard;
  vec3 c;
  if (vHead > 0.5) {
    float r2 = dot(vQ, vQ); if (r2 > 1.0) discard;
    vec2 cq = vQ - vec2(0.3, 0.0);
    float halo = exp(-r2 * 6.0) * 0.5 * (1.0 - r2), core = exp(-dot(cq, cq) * 90.0) * 1.6, sheath = exp(-dot(cq, cq) * 18.0) * 0.6;
    float spikes = (exp(-abs(cq.x) * 40.0) + exp(-abs(cq.y) * 40.0)) * exp(-r2 * 4.0) * 0.3;
    c = vCol * (halo + sheath + spikes) + vec3(1.0) * core;
  } else {
    float q = vQ.y;
    float g = exp(-q * q * 3.2) * (1.0 - q * q), hot = exp(-q * q * 22.0) * pow(1.0 - vS, 6.0);
    float soft = exp(-q * q * 1.6) * (1.0 - q * q) * (0.7 + 0.3 * sin(vS * 140.0 + q * 3.0 + vSeed * 20.0));
    c = vCol * mix(g * 1.15, soft, vTrain) + vec3(1.0) * hot * 0.7 * (1.0 - vTrain);
  }
  gl_FragColor = vec4(c * vA * uMaster, 1.0);
}`;

// ------------------------------------------------------------------------------------------------ sparks
const SPK_VS = /* glsl */`
attribute vec3 aV; attribute vec4 aT; attribute vec4 aC;   // aT: birth, life, size, drag   aC: rgb, intensity
uniform float uTime, uH;
varying vec3 vC; varying float vA;
void main(){
  float age = uTime - aT.x;
  if (age < 0.0 || age > aT.y) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; return; }
  float k = aT.w, x = age / aT.y;
  vec3 p = position + aV * (1.0 - exp(-k * age)) / k + vec3(0.0, 0.0, -0.5) * age * age;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float z = max(-mv.z, 0.05), pxs = projectionMatrix[1][1] * uH * 0.5;
  float px = aT.z * pxs / z, ps = clamp(px, 1.6, 14.0);
  float flick = 0.65 + 0.35 * sin(age * 47.0 + aT.x * 913.0);
  vA = aC.w * pow(1.0 - x, 1.6) * flick * clamp(px / ps, 0.3, 1.0);
  vC = mix(vec3(1.0), aC.rgb, smoothstep(0.0, 0.35, x));     // white-hot, cooling into colour
  gl_PointSize = ps;
  gl_Position = projectionMatrix * mv;
}`;
const SPK_FS = /* glsl */`
uniform float uMaster;
varying vec3 vC; varying float vA;
void main(){
  vec2 d = gl_PointCoord * 2.0 - 1.0; float r2 = dot(d, d); if (r2 > 1.0 || vA <= 0.0) discard;
  gl_FragColor = vec4(vC * vA * (exp(-r2 * 6.0) + 0.2 * (1.0 - r2)) * uMaster, 1.0);
}`;

const VARIANTS = ['radiant', 'crossfire', 'spiral', 'starfall'];
const METALS = [[.35, 1, .55], [1, .72, .35], [.75, .85, 1], [.82, .6, 1], [1, .95, .85]];   // Mg / Na / Fe / Ca / white
const rnd = (a, b) => a + Math.random() * (b - a);
function sphere(r) { const z = rnd(-1, 1), a = rnd(0, TAU), q = Math.sqrt(1 - z * z); return [q * Math.cos(a) * r, q * Math.sin(a) * r, z * r]; }
const gauss = () => { let u = 0; while (!u) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * Math.random()); };
// cheap smooth 1D noise for the ridge lines
const hash1 = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const n1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash1(i) * (1 - u) + hash1(i + 1) * u; };
// mountain skyline: broad ridged massifs + rolling foothills + fine crags that fade with the octave
const ridge = (x, o) => { let s = 0, a = 1, t = 0; for (let k = 0; k < 6; k++) { const v = 1 - Math.abs(2 * n1(x + o * 13.7 + k * 31.3) - 1); s += a * v * v; t += a; x *= 2.13; a *= k === 0 ? .55 : .38; } return s / t; };
const skyline = (a, o) => .55 * ridge(a * 1.6 + o, o) ** 1.8 + .3 * n1(a * 3.1 + o * 2.3) + .15 * n1(a * 0.7 + o);
// dune height above GZ at (x, y)
const dune = (x, y) => {
  const r = Math.hypot(x, y);
  return .45 * Math.sin(x * .23 + 1.7 * Math.sin(y * .11)) * Math.sin(y * .17 + .9) + .25 * Math.sin((x + y) * .41 + Math.sin(x * .07) * 3)
    + 2.2 * smooth(clamp((r - 30) / 18)) * n1(Math.atan2(y, x) * 9 + 4) - .4 * Math.exp(-r * r / 60);
};
// saguaro cacti + boulders scattered on the dunes (one merged geometry, aK.x = 4)
function desertProps(P, K, idx) {
  const RAD = 20, tube = (pts, rad, cap) => {          // ribbed tube along a polyline of [x, y, z]; rad(t) radius
    const base = P.length / 3, n = pts.length;
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[Math.min(i + 1, n - 1)], o = pts[Math.max(i - 1, 0)];
      let t = [q[0] - o[0], q[1] - o[1], q[2] - o[2]]; const tl = Math.hypot(...t) || 1; t = t.map((x) => x / tl);
      let a = Math.abs(t[2]) < .9 ? [0, 0, 1] : [1, 0, 0];
      let u = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]]; const ul = Math.hypot(...u); u = u.map((x) => x / ul);
      const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
      const fr = i / (n - 1), r = rad(fr) * (cap && fr > .8 ? Math.sqrt(Math.max(0, 1 - ((fr - .8) / .2) ** 2)) * .9 + .1 : 1);
      for (let j = 0; j < RAD; j++) {
        const th = j / RAD * TAU, rib = 1 + .07 * Math.cos(th * 12), c = Math.cos(th) * r * rib, sn = Math.sin(th) * r * rib;
        P.push(p[0] + u[0] * c + w[0] * sn, p[1] + u[1] * c + w[1] * sn, p[2] + u[2] * c + w[2] * sn); K.push(4, fr);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < RAD; j++) {
      const a = base + i * RAD + j, b = base + i * RAD + (j + 1) % RAD;
      idx.push(a, b, a + RAD, b, b + RAD, a + RAD);
    }
  };
  let sd = 7; const r01 = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 16; k++) {
    const a = r01() * TAU, rr = 17 + 30 * r01(), x = Math.cos(a) * rr, y = Math.sin(a) * rr, z0 = GZ + dune(x, y) - .3;
    const H = 4 + 5 * r01(), R0 = .28 + .14 * r01();
    const trunk = Array.from({ length: 12 }, (_, i) => [x + .05 * Math.sin(i * .7), y, z0 + H * i / 11]);
    tube(trunk, () => R0, true);
    const arms = Math.floor(r01() * 4);
    for (let m = 0; m < arms; m++) {
      const az = r01() * TAU, h = z0 + H * (.35 + .3 * r01()), out = .7 + .6 * r01(), up = 1.2 + 2 * r01(), dx = Math.cos(az), dy = Math.sin(az);
      const pts = Array.from({ length: 10 }, (_, i) => {
        const t = i / 9, e = Math.min(1, t * 2.2), lift = t < .45 ? (t / .45) ** 2 * .45 : .45 + (t - .45) / .55 * up;
        return [x + dx * (R0 * .6 + out * Math.sin(e * Math.PI / 2)), y + dy * (R0 * .6 + out * Math.sin(e * Math.PI / 2)), h + lift];
      });
      tube(pts, () => R0 * .72, true);
    }
  }
  for (let k = 0; k < 34; k++) {                       // boulders: lumpy flattened spheres half sunk in the sand
    const a = r01() * TAU, rr = 15 + 40 * r01(), x = Math.cos(a) * rr, y = Math.sin(a) * rr, sz = .4 + 1.6 * r01() ** 2, z0 = GZ + dune(x, y);
    const base = P.length / 3, NU = 14, NV = 8, s1 = r01() * 9;
    for (let i = 0; i <= NV; i++) for (let j = 0; j < NU; j++) {
      const v = i / NV * Math.PI / 2, u = j / NU * TAU, bump = 1 + .25 * (n1(u * 2 + s1) - .5) + .15 * (n1(v * 5 + u * 3 + s1) - .5);
      P.push(x + Math.cos(u) * Math.cos(v) * sz * 1.3 * bump, y + Math.sin(u) * Math.cos(v) * sz * bump, z0 - .25 * sz + Math.sin(v) * sz * .8 * bump); K.push(5, .2 + .8 * i / NV);
    }
    for (let i = 0; i < NV; i++) for (let j = 0; j < NU; j++) { const p = base + i * NU + j, q = base + i * NU + (j + 1) % NU; idx.push(p, q, p + NU, q, q + NU, p + NU); }
  }
}
// Milky Way density (galactic frame, matches the dome shader roughly)
const mwDens = (l, b) => { const w = .085 + .11 * Math.exp(-l * l / .7); return Math.exp(-b * b / (w * w)) * (.4 + .6 * Math.exp(-l * l / 1.6)) + 1.5 * Math.exp(-(l * l / .28 + b * b / .022)); };

export class ShootingStars extends World {
  static title = 'SHOOTING STARS';
  static flavors = { psy: 1.1, techno: .9, peak: 1.3 }; static calm = .65;
  constructor(s) {
    super(s);
    this.palU = Array.from({ length: NPAL }, () => new THREE.Vector3(1, 1, 1));
    this.spec = new Float32Array(SPEC_N);
    const H = () => window.innerHeight * Math.min(window.devicePixelRatio || 1, 1.5);
    this.H = H;
    const common = () => ({ uTime: { value: 0 }, uH: { value: H() }, uMaster: { value: 1 }, uPal: { value: this.palU } });
    const matOpts = { transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, toneMapped: false };
    this.field = new THREE.Group(); this.group.add(this.field);           // the celestial sphere (turns about the pole)

    // ---- sky dome
    this.domeMat = new THREE.ShaderMaterial({ vertexShader: DOME_VS, fragmentShader: DOME_FS, side: THREE.BackSide, depthWrite: false, toneMapped: false,
      uniforms: { uMaster: { value: 1 }, uBright: { value: .1 }, uFlash: { value: 0 }, uNeb: { value: 0 }, uBass: { value: 0 }, uTime: { value: 0 },
        uTint: { value: new THREE.Color(1, 1, 1) }, uTint2: { value: new THREE.Color(1, .3, .5) }, uUp: { value: new THREE.Vector3(0, 0, 1) } } });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(DOME_R, 64, 40), this.domeMat); this.dome.frustumCulled = false; this.dome.renderOrder = -2;
    this.field.add(this.dome);

    // ---- star sphere: an even field + a dense Milky Way band (clumped star clouds, dark lanes)
    const NT = N_FIELD + N_BAND, pos = new Float32Array(NT * 3), aR = new Float32Array(NT * 4), k5 = RS / 30;
    let o = 0;
    for (let i = 0; i < N_FIELD; i++, o++) {
      pos.set(sphere(RS * rnd(.97, 1.03)), o * 3); aR.set([Math.random(), (.035 + .09 * Math.random() ** 5) * k5, Math.random(), 0], o * 4);
    }
    for (let i = 0; i < N_BAND; i++, o++) {
      let l, b;
      for (;;) {
        l = rnd(-Math.PI, Math.PI); b = gauss() * (.06 + .1 * Math.exp(-l * l / .7));
        const clump = .55 + .45 * Math.sin(7 * l + 2 * Math.sin(3 * l)) * Math.sin(11 * b + 5 * l) + .25 * Math.sin(23 * l + 1.3);
        if (Math.random() < mwDens(l, b) * .7 * clump && !(Math.abs(b - .012 * Math.sin(l * 3)) < .015 && Math.random() < .7)) break;
      }
      const cb = Math.cos(b), r = RS * rnd(.97, 1.03);
      pos.set([Math.cos(l) * cb * r, Math.sin(l) * cb * r, Math.sin(b) * r], o * 3);
      aR.set([Math.random(), (.03 + .06 * Math.random() ** 4) * k5, (l / TAU + .5) * .5 + .15 * Math.random(), 1], o * 4);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('aR', new THREE.BufferAttribute(aR, 4));
    this.starMat = new THREE.ShaderMaterial({ ...matOpts, vertexShader: STAR_VS, fragmentShader: STAR_FS,
      uniforms: { ...common(), uHat: { value: 0 }, uHatSeed: { value: 0 }, uKick: { value: 0 }, uKickR: { value: 0 }, uEnergy: { value: 0 },
        uBright: { value: .5 }, uFlash: { value: 0 }, uPalShift: { value: 0 }, uSpec: { value: this.spec }, uRad: { value: new THREE.Vector3(0, 0, 1) } } });
    this.starMat.uniforms.uPal = { value: this.palU };
    this.stars = new THREE.Points(sg, this.starMat); this.stars.frustumCulled = false;
    this.field.add(this.stars);

    // ---- the land: dune field (polar grid, dense near the centre) + three mountain ranges, one draw call
    {
      const P = [], K = [], idx = [];
      const NR = 44, NA = 192, RMAX = 165;
      for (let i = 0; i <= NR; i++) {
        const r = i === 0 ? 0 : RMAX * (i / NR) ** 2;
        for (let j = 0; j < NA; j++) { const a = j / NA * TAU, x = Math.cos(a) * r, y = Math.sin(a) * r; P.push(x, y, GZ + dune(x, y)); K.push(0, 0); }
      }
      for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) {
        const a = i * NA + j, b = i * NA + (j + 1) % NA, c = (i + 1) * NA + j, d = (i + 1) * NA + (j + 1) % NA;
        idx.push(a, c, b, b, c, d);
      }
      const ranges = [[50, 1.5, 11, 1], [64, 3, 18, 2], [86, 5, 28, 3]];   // radius, base height, peak height, kind
      const NM = 640, ROWS = 7;
      for (const [R, h0, h1, kind] of ranges) {
        const start = P.length / 3, off = kind * 5.3;
        for (let j = 0; j < NM; j++) {
          const a = j / NM * TAU, top = h0 + (h1 - h0) * skyline(a * (4 - kind * .6), off);
          for (let r = 0; r < ROWS; r++) {
            const t = r / (ROWS - 1), rr = R + 10 - 14 * t + (n1(a * 40 + r * 3 + off) - .5) * 3 * (1 - t);
            const zz = GZ - 1 + (top + 1) * (t ** .85) * (1 + (n1(a * 25 + r * 7 + off) - .5) * .25 * Math.sin(Math.PI * t));
            P.push(Math.cos(a) * rr, Math.sin(a) * rr, zz); K.push(kind, t);
          }
        }
        for (let j = 0; j < NM; j++) for (let r = 0; r < ROWS - 1; r++) {
          const a = start + j * ROWS + r, b = start + ((j + 1) % NM) * ROWS + r;
          idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
      desertProps(P, K, idx);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 2)); g.setIndex(idx);
      g.computeVertexNormals();
      this.landMat = new THREE.ShaderMaterial({ vertexShader: LAND_VS, fragmentShader: LAND_FS, toneMapped: false, side: THREE.DoubleSide,
        uniforms: { uMaster: { value: 1 }, uFlash: { value: 0 }, uFire: { value: 0 }, uKick: { value: 0 }, uFireC: { value: new THREE.Color() },
          uGlow: { value: new THREE.Color(.2, .5, .5) }, uTint: { value: new THREE.Color() } } });
      this.land = new THREE.Mesh(g, this.landMat); this.land.frustumCulled = false; this.group.add(this.land);
    }

    // ---- meteors: one ribbon (SEG+1 x 2 verts) + a head billboard, instanced MAXM times
    const mg = new THREE.InstancedBufferGeometry(), nv = (SEG + 1) * 2 + 4, uv = new Float32Array(nv * 3), idx = [];
    for (let i = 0; i <= SEG; i++) { const s = (i / SEG) ** 1.6; uv.set([s, -1, 0, s, 1, 0], i * 6); if (i < SEG) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
    const hb = (SEG + 1) * 2; uv.set([-1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1], hb * 3); idx.push(hb, hb + 1, hb + 2, hb, hb + 2, hb + 3);
    mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); mg.setAttribute('aUV', new THREE.BufferAttribute(uv, 3)); mg.setIndex(idx);
    this.mA = {};
    for (const [k, n] of [['iP0', 3], ['iV', 3], ['iT', 4], ['iC', 4], ['iC2', 4], ['iX', 4]]) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(MAXM * n), n); a.setUsage(THREE.DynamicDrawUsage); mg.setAttribute(k, a); this.mA[k] = a;
    }
    mg.instanceCount = MAXM;
    this.metMat = new THREE.ShaderMaterial({ ...matOpts, side: THREE.DoubleSide, vertexShader: MET_VS, fragmentShader: MET_FS, uniforms: { ...common(), uHat: { value: 0 }, uWind: { value: new THREE.Vector3(.6, .25, 0) } } });
    this.metMat.uniforms.uPal = this.starMat.uniforms.uPal;
    this.meteors = new THREE.Mesh(mg, this.metMat); this.meteors.frustumCulled = false; this.group.add(this.meteors);
    this.mi = 0; this.mDirty = false;

    // ---- sparks: ring buffer of GPU ballistic points
    const kg = new THREE.BufferGeometry(); this.kA = {};
    for (const [k, n] of [['position', 3], ['aV', 3], ['aT', 4], ['aC', 4]]) {
      const a = new THREE.BufferAttribute(new Float32Array(MAXS * n), n); a.setUsage(THREE.DynamicDrawUsage); kg.setAttribute(k, a); this.kA[k] = a;
    }
    for (let i = 0; i < MAXS; i++) this.kA.aT.array[i * 4] = -1e6;
    this.spkMat = new THREE.ShaderMaterial({ ...matOpts, vertexShader: SPK_VS, fragmentShader: SPK_FS, uniforms: common() });
    this.sparks = new THREE.Points(kg, this.spkMat); this.sparks.frustumCulled = false; this.group.add(this.sparks);
    this.si = 0; this.sLo = MAXS; this.sHi = -1; this.sWrap = false;
    for (let i = 0; i < MAXM; i++) this.mA.iT.array[i * 4] = -1e6;

    this.t0 = null; this.T = 0; this.acc = 0; this.kPrev = 0; this.hPrev = 0; this.lastKickT = -9; this.seenDrop = undefined;
    this.sE = 0; this.sBuild = 0; this.sBd = 0; this.sKick = 0; this.sHat = 0; this.flash = 0; this.lastBeat = -1;
    this.radDir = [0, 0, 1]; this.palX = 0; this.cH = [1, 1, 1]; this.cT = [1, 1, 1]; this.L = null; this.now = 0;
    this.burstQ = 0; this.fire = 0; this.fireC = [1, 1, 1];
    this.qTilt = new THREE.Quaternion(); this.qSpin = new THREE.Quaternion(); this.qInv = new THREE.Quaternion(); this.pole = new THREE.Vector3(0, Math.cos(.62), Math.sin(.62));
    this.v3 = new THREE.Vector3(); this.skyFrame();
    try { const q = new URLSearchParams(location.search); if (q.has('svar')) this.variant = +q.get('svar'); } catch (e) { /* test hook only */ }
  }

  // orient the celestial sphere: galactic plane tilted to the pole, spin offset chosen so the core rides high
  skyFrame() {
    this.qTilt.setFromEuler(new THREE.Euler(1.0 + .3 * Math.sin(this.seed), 0, this.seed * 7));
    let best = -2; const core = new THREE.Vector3();
    for (let i = 0; i < 48; i++) {
      const a = i / 48 * TAU; this.qSpin.setFromAxisAngle(this.pole, a);
      core.set(1, 0, 0).applyQuaternion(this.qTilt).applyQuaternion(this.qSpin);
      if (core.z > best) { best = core.z; this.spin0 = a; }
    }
    this.spin0 += .35;                    // the core is still rising when the scene starts
  }
  vary() { super.vary(); this.skyFrame(); }

  // ---- launching ----------------------------------------------------------------------------------
  pathAt(p0, v, w, t) { const qx = p0[0] + v[0] * t, qy = p0[1] + v[1] * t, qz = p0[2] + v[2] * t, c = Math.cos(w * t), s = Math.sin(w * t); return [c * qx - s * qy, s * qx + c * qy, qz]; }
  colours(big) {                       // spectrum -> palette position, blended with a meteor's metal emission; returns spec value of the picked bin
    const sp = this.spec; let tot = 0; for (let i = 0; i < SPEC_N; i++) tot += sp[i] * sp[i] + .002;
    let r = Math.random() * tot, b = 0; for (; b < SPEC_N - 1; b++) { r -= sp[b] * sp[b] + .002; if (r <= 0) break; }
    const x = b / SPEC_N * .85 + this.palX, D = this.D, L = this.L;
    const h = D.pal.at(x, this.now, L), t = D.pal.at(x + .22 + (big ? .1 : 0), this.now, L), k = big ? .22 : .1;
    const m = METALS[Math.floor(Math.random() * METALS.length)], km = .45;
    for (let i = 0; i < 3; i++) {
      const hc = h[i] + (m[i] - h[i]) * km;
      this.cH[i] = hc + (1 - hc) * k; this.cT[i] = t[i] + (m[i] - t[i]) * km * .5;
    }
    return sp[b];
  }
  // opts: [train time s, train intensity, fragments]
  meteor(p0, v, life, trailT, width, inten, w = 0, delay = 0, burst = 0, opts = null) {
    const [train, trainI, frag] = opts || [0, 0, 0];
    if (v[2] < 0) { const zEnd = 4 + 5 * hash1(p0[0] * 3.1 + p0[1]); life = Math.max(.15, Math.min(life, (zEnd - p0[2]) / v[2])); }   // burns out high above the land
    let lifeUse = life;
    if (frag > 0) {                         // breaks up: the head splits into a cluster of fragments that fly on
      const tb = life * rnd(.5, .72), e = this.pathAt(p0, v, w, tb), e2 = this.pathAt(p0, v, w, tb - .02);
      const ve = [(e[0] - e2[0]) / .02, (e[1] - e2[1]) / .02, (e[2] - e2[2]) / .02], sp = Math.hypot(...ve);
      const save = [this.cH.slice(), this.cT.slice()];
      for (let f = 0; f < frag; f++) {
        const d = sphere(sp * rnd(.02, .06)), lf = (life - tb) * rnd(.5, 1.15);
        this.meteor(e, [ve[0] + d[0], ve[1] + d[1], ve[2] + d[2]], lf, trailT * .55, width * rnd(.35, .6), inten * rnd(.45, .75), 0, delay + tb, Math.random() < .5 ? 18 : 0, [train * .5, trainI * .5, 0]);
        this.cH = save[0].slice(); this.cT = save[1].slice();
      }
      lifeUse = tb + life * .04;
    }
    const i = this.mi++ % MAXM, A = this.mA, birth = this.T + delay;
    A.iP0.array.set(p0, i * 3); A.iV.array.set(v, i * 3);
    A.iT.array[i * 4] = birth; A.iT.array[i * 4 + 1] = lifeUse; A.iT.array[i * 4 + 2] = trailT; A.iT.array[i * 4 + 3] = width;
    const c = A.iC.array, c2 = A.iC2.array, x = A.iX.array;
    c[i * 4] = this.cH[0]; c[i * 4 + 1] = this.cH[1]; c[i * 4 + 2] = this.cH[2]; c[i * 4 + 3] = inten;
    c2[i * 4] = this.cT[0]; c2[i * 4 + 1] = this.cT[1]; c2[i * 4 + 2] = this.cT[2]; c2[i * 4 + 3] = w;
    x[i * 4] = train; x[i * 4 + 1] = trainI; x[i * 4 + 2] = Math.random(); x[i * 4 + 3] = 0;
    this.mDirty = true;
    if (burst > 0) {                       // terminal burst: sparks fly on from where the head dies
      const e = this.pathAt(p0, v, w, lifeUse * .97), e2 = this.pathAt(p0, v, w, lifeUse * .97 - .02);
      const vx = (e[0] - e2[0]) / .02, vy = (e[1] - e2[1]) / .02, vz = (e[2] - e2[2]) / .02;
      this.sparkBurst(e, [vx * .3, vy * .3, vz * .3], burst, rnd(3, 8), birth + lifeUse * .95, .6, 1.8, this.cH, this.cT);
    }
  }
  sparkBurst(c, v0, n, spd, birth, l0, l1, cA, cB) {
    const A = this.kA;
    for (let j = 0; j < n; j++) {
      const i = this.si; this.si = (this.si + 1) % MAXS; if (this.si === 0) this.sWrap = true;
      if (i < this.sLo) this.sLo = i; if (i > this.sHi) this.sHi = i;
      const d = sphere(spd * (.25 + .75 * Math.random() ** .5)), cc = Math.random() < .5 ? cA : cB;
      A.position.array.set(c, i * 3);
      A.aV.array[i * 3] = v0[0] + d[0]; A.aV.array[i * 3 + 1] = v0[1] + d[1]; A.aV.array[i * 3 + 2] = v0[2] + d[2];
      const T = A.aT.array; T[i * 4] = birth + Math.random() * .08; T[i * 4 + 1] = rnd(l0, l1); T[i * 4 + 2] = rnd(.04, .1); T[i * 4 + 3] = rnd(1.2, 2.6);
      const C = A.aC.array; C[i * 4] = cc[0]; C[i * 4 + 1] = cc[1]; C[i * 4 + 2] = cc[2]; C[i * 4 + 3] = rnd(.8, 1.8);
    }
  }
  // one meteor in the current variant's style. size: 0 small .. 1 big (bar's "1")   delay: s until it appears
  launch(size, delay = 0, fromRadiant = false) {
    const mode = fromRadiant ? 'radiant' : VARIANTS[this.variant % VARIANTS.length];
    const bd = this.sBd, slow = 1 - .62 * bd, spv = this.colours(size > .6);
    const len = (5 + 9 * spv + 5 * this.sE) * (1 + .7 * size) * (1 + .8 * bd);
    const width = (.05 + .05 * this.sE + .09 * size) * (1 + .3 * bd);
    const inten = (.8 + .6 * this.sE + 1.2 * size) * (1 - .25 * bd);
    const burst = size > .6 ? Math.floor(50 + 70 * size) : Math.random() < .12 ? 24 : 0;
    const train = size > .6 ? rnd(1.6, 3) * (1 + bd) : Math.random() < .35 ? rnd(.4, .9) * (1 + bd) : 0;
    const opts = [train, train > 0 ? (size > .6 ? .55 : .25) : 0, size > .6 && Math.random() < .75 ? 3 + Math.floor(Math.random() * 4) : 0];
    if (size > .6) { this.fire = Math.max(this.fire, .6 + .5 * size); this.fireC = this.cH.slice(); }
    let p0, v, w = 0, life, speed;
    if (mode === 'spiral') {
      const a = rnd(0, TAU), r = rnd(14, 25), z = rnd(-6, 9);
      w = (this.seed % 2 > 1 ? -1 : 1) * rnd(.45, .9) * slow * (1 + .3 * size);
      p0 = [Math.cos(a) * r, Math.sin(a) * r, z];
      const inward = rnd(1.5, 3.5) * slow;
      v = [-Math.cos(a) * inward, -Math.sin(a) * inward, -z * rnd(.04, .12) * slow + rnd(-.6, .6)];
      speed = Math.hypot(r * w, inward); life = rnd(2.5, 4.5) / slow ** .5;
    } else {
      speed = rnd(22, 34) * slow * (1 + .25 * size);
      if (mode === 'radiant') {
        const R = this.radDir, e1 = norm3(cross3(R, Math.abs(R[2]) < .9 ? [0, 0, 1] : [1, 0, 0])), e2 = cross3(R, e1);
        const ra = rnd(0, TAU), rr = 17 * Math.sqrt(Math.random()), ox = Math.cos(ra) * rr, oy = Math.sin(ra) * rr, back = rnd(16, 26);
        p0 = [R[0] * back + e1[0] * ox + e2[0] * oy, R[1] * back + e1[1] * ox + e2[1] * oy, R[2] * back + e1[2] * ox + e2[2] * oy];
        const d = norm3([-R[0] + (e1[0] * ox + e2[0] * oy) * .035, -R[1] + (e1[1] * ox + e2[1] * oy) * .035, -R[2] + (e1[2] * ox + e2[2] * oy) * .035]);
        v = [d[0] * speed, d[1] * speed, d[2] * speed]; life = rnd(30, 44) / speed;
      } else if (mode === 'crossfire') {
        const a = sphere(26); a[2] = Math.abs(a[2]) * .8 - 2; const m = sphere(rnd(0, 9)); m[2] = Math.abs(m[2]) + 2; const d = norm3([m[0] - a[0], m[1] - a[1], m[2] - a[2]]);
        p0 = a; v = [d[0] * speed, d[1] * speed, d[2] * speed]; life = rnd(36, 50) / speed;
        if (size > .6) {                    // big ones come as a crossing pair
          const b = [-a[0], -a[1], a[2]]; const save = this.cH.slice(); this.colours(true);
          this.meteor(b.map((x, k) => x + SKY[k]), [-v[0], -v[1], v[2]], life, len / speed, width, inten, 0, delay, 0, [train, opts[1], 0]); this.cH = save;
        }
      } else {                              // starfall: a slanted downpour
        const a = rnd(0, TAU), r = 22 * Math.sqrt(Math.random()), sx = Math.cos(this.seed) * .35, sy = Math.sin(this.seed) * .35;
        p0 = [Math.cos(a) * r - sx * 14, Math.sin(a) * r - sy * 14, rnd(16, 24)];
        const d = norm3([sx + rnd(-.05, .05), sy + rnd(-.05, .05), -1]); v = [d[0] * speed, d[1] * speed, d[2] * speed]; life = rnd(26, 40) / speed;
      }
    }
    this.meteor(p0.map((x, k) => x + SKY[k]), v, life, len / speed, width, inten, w, delay, burst, opts);
  }

  // ---- frame ---------------------------------------------------------------------------------------
  update(F, D, now) {
    if (this.t0 === null) this.t0 = now;
    const dt = clamp(D.dt || 1 / 60, 0, .1), B = D.B, L = D.pal.list(now);
    this.T = now - this.t0; this.D = D; this.L = L; this.now = now;
    for (let i = 0; i < NPAL; i++) { const c = D.pal.at(i / NPAL, now, L); this.palU[i].set(c[0], c[1], c[2]); }
    for (let i = 0; i < SPEC_N; i++) this.spec[i] += (F.spectrum[i] - this.spec[i]) * .35;
    const lp = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k));
    this.sE = lp(this.sE, F.energy, 3); this.sBuild = lp(this.sBuild, F.build, 2);
    this.sBd = lp(this.sBd, F.state === 'breakdown' ? 1 : 0, 1.2);
    this.sKick = Math.max(this.sKick * Math.exp(-dt * 5), F.kick_env); this.sHat = Math.max(this.sHat * Math.exp(-dt * 9), F.hat_env);
    this.palX = now * .015 + this.seed * .01;
    const mode = VARIANTS[this.variant % VARIANTS.length];
    const sat = this.group.scale.x < .98;                                  // shown small as a VR satellite: no land / dome

    // radiant drifts slowly with the beat clock
    const ra = this.seed + TAU * B / 256, re = .35 + .25 * Math.sin(TAU * B / 512 + this.seed);
    this.radDir[0] = Math.cos(re) * Math.cos(ra); this.radDir[1] = Math.cos(re) * Math.sin(ra); this.radDir[2] = Math.sin(re);

    // kick -> a meteor (bigger on the bar's "1")
    const kickEdge = F.kick_env > .5 && this.kPrev <= .5 && now - this.lastKickT > .12; this.kPrev = F.kick_env;
    if (kickEdge) {
      this.lastKickT = now; const one = F.bar_beat === 0;
      this.launch(one ? .8 + .2 * this.sE : .25 + .2 * this.sE);
      if (one && this.sBd < .5) this.launch(.35, .05);
    }
    // hats -> new twinkle subset
    if (F.hat_env > .45 && this.hPrev <= .45) this.starMat.uniforms.uHatSeed.value = Math.random() * 10; this.hPrev = F.hat_env;
    // background rate: energy, and a build grows into a shower (from the radiant)
    const rate = this.sBd > .5 ? .35 : .5 + 2.2 * this.sE + 22 * this.sBuild * this.sBuild;
    this.acc += rate * dt;
    while (this.acc >= 1) { this.acc -= 1; this.launch(Math.random() * .25, Math.random() * dt, this.sBuild > .3 && Math.random() < .7); }
    // radiant shimmer: a little star that keeps sparking at the radiant (radiant / builds)
    const rp = (k) => this.radDir.map((x, i) => x * k + SKY[i]);
    if (F.beat_count !== this.lastBeat) {
      this.lastBeat = F.beat_count;
      if (mode === 'radiant' || this.sBuild > .3) { this.colours(false); this.sparkBurst(rp(25), [0, 0, 0], 14 + Math.floor(40 * this.sBuild), 1.5 + 3 * this.sBuild, this.T, .6, 1.4, this.cH, [1, 1, 1]); }
    }
    // drop -> a massive burst from the radiant
    const dB = D.CH ? D.CH.lastDropB : D.rig && D.rig.dropB;
    if (this.seenDrop === undefined) this.seenDrop = dB;
    else if (dB !== this.seenDrop) {
      this.seenDrop = dB;
      if (B - dB < 2) {
        for (let k = 0; k < 150; k++) this.launch(.15 + .5 * Math.random() ** 3, Math.random() ** 1.6 * 1.6, true);
        this.colours(true); this.sparkBurst(rp(24), [0, 0, 0], 900, 14, this.T, .8, 2.4, this.cH, this.cT);
        this.flash = 1; this.fire = 1.4; this.fireC = this.cH.slice();
      }
    }
    this.flash *= Math.exp(-dt * 2.2); this.fire *= Math.exp(-dt * 2.6);

    // the celestial sphere turns about the pole (one turn per 2048 beats)
    this.qSpin.setFromAxisAngle(this.pole, this.spin0 + TAU * B / 2048);
    this.field.quaternion.copy(this.qSpin).multiply(this.qTilt);
    this.qInv.copy(this.field.quaternion).invert();
    this.field.scale.setScalar(sat ? 30 / RS : 1);
    this.dome.visible = !sat; this.land.visible = !sat;

    // uniforms
    const T = this.T, h = this.H();
    for (const m of [this.starMat, this.metMat, this.spkMat]) { m.uniforms.uTime.value = T; m.uniforms.uH.value = h; }
    const su = this.starMat.uniforms;
    su.uHat.value = this.sHat * (1 - .6 * this.sBd); su.uKick.value = this.sKick * (1 - .5 * this.sBd); su.uKickR.value = .05 + 2.6 * mod(B, 1) ** .7;
    su.uEnergy.value = this.sE; su.uBright.value = (.42 + .25 * this.sE + .2 * this.sBuild) * (sat ? .12 : 1); su.uFlash.value = 1.2 * this.flash * (sat ? .1 : 1); su.uPalShift.value = now * .01;
    su.uRad.value.set(...this.radDir).applyQuaternion(this.qInv);
    this.metMat.uniforms.uHat.value = this.sHat * (1 - .5 * this.sBd);
    this.metMat.uniforms.uWind.value.set(.6 * Math.cos(this.seed + T * .03), .6 * Math.sin(this.seed + T * .03), .05);
    let neb = 0; for (let i = 8; i < 30; i++) neb += this.spec[i]; neb /= 22;
    const du = this.domeMat.uniforms;
    du.uBright.value = (.075 + .03 * this.sE + .03 * this.sBuild) * (1 - .25 * this.sBd); du.uFlash.value = this.flash; du.uNeb.value = clamp(neb * 1.6); du.uBass.value = F.bass;
    du.uTint.value.setRGB(...D.pal.at(this.palX, now, L)); du.uTint2.value.setRGB(...D.pal.at(this.palX + .4, now, L));
    du.uUp.value.set(0, 0, 1).applyQuaternion(this.qInv);
    const lu = this.landMat.uniforms;
    lu.uFlash.value = this.flash * .5; lu.uFire.value = this.fire; lu.uFireC.value.setRGB(...this.fireC); lu.uKick.value = this.sKick;
    const g = D.pal.at(this.palX + .55, now, L); lu.uGlow.value.setRGB(.25 + .35 * g[0], .55 + .3 * g[1], .5 + .35 * g[2]);

    if (this.mDirty) { for (const k in this.mA) this.mA[k].needsUpdate = true; this.mDirty = false; }
    if (this.sHi >= 0) {
      for (const k in this.kA) {
        const a = this.kA[k]; a.clearUpdateRanges();
        if (!this.sWrap) a.addUpdateRange(this.sLo * a.itemSize, (this.sHi - this.sLo + 1) * a.itemSize);
        a.needsUpdate = true;
      }
      this.sLo = MAXS; this.sHi = -1; this.sWrap = false;
    }

    // camera: you stand in the desert and look up (each variant its own angle); a satellite frames the meteor field
    const bd = this.sBd;
    if (sat) this.stage = { kind: 'orbit', target: SKY, dist: 21 + 5 * bd, el: [.3, .45], lens: 22, roll: .55, R: 12 };
    else if (mode === 'radiant') this.stage = { kind: 'orbit', target: [0, 0, 6], dist: 9 + 2 * bd, el: [-.5, .14], lens: 19, roll: .15, R: 5 };
    else if (mode === 'crossfire') this.stage = { kind: 'orbit', target: [0, 0, 5], dist: 11 + 2 * bd, el: [-.34, .14], lens: 21, roll: .15, R: 5 };
    else if (mode === 'spiral') this.stage = { kind: 'orbit', target: [0, 0, 11], dist: 9 + 2 * bd, el: [-.9, .15], lens: 17, roll: .3, R: 5 };
    else this.stage = { kind: 'orbit', target: [0, 0, 4], dist: 7 + 2 * bd, el: [-.38, .12], lens: 22, roll: .15, R: 4 };
  }
  setMaster(m) {
    super.setMaster(m); const g = m * GLOW;
    this.starMat.uniforms.uMaster.value = g; this.metMat.uniforms.uMaster.value = g; this.spkMat.uniforms.uMaster.value = g;
    this.domeMat.uniforms.uMaster.value = m; this.landMat.uniforms.uMaster.value = m;
  }
}
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1e-9; return [a[0] / l, a[1] / l, a[2] / l]; };

export const WORLDS_STARS = [ShootingStars];
