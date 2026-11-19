// aeiou visualizer - GENERATOR library (GLSL ES 3.00)
// Each generator defines  vec3 gen(vec2 p)  where p is centred coordinates
// (y in -0.5..0.5) AFTER the layer's space transform (kaleido / mirror / polar / tile ...).
// The director combines 1-2 generators + transforms + blend + fx + palette + modulation routing.
// u_kick/u_bass/u_mid/u_high are ROUTED per layer by the director (modulation mapping);
// u_snare/u_hat/u_build/u_energy/u_drop are global.
window.AEIOU = window.AEIOU || {};

AEIOU.COMMON = `
precision highp float;
precision highp int;
uniform vec2  u_res;
uniform vec4  u_view;       // global-uv mapping: xy offset, zw scale
uniform float u_aspect;     // global aspect (w/h)
uniform float u_time;
uniform float u_mtime;      // motion time: runs faster with energy / builds
uniform float u_beat;       // beat phase 0..1
uniform float u_beatCount;
uniform float u_beatPos;   // beatCount + beat (continuous)
uniform float u_kick;       // routed "punch" source
uniform float u_bass;       // routed "body" source
uniform float u_mid;        // routed "flow" source
uniform float u_high;       // routed "air" source
uniform float u_snare;
uniform float u_hat;
uniform float u_level;
uniform float u_energy;
uniform float u_tryMotion;  // A/B ?try=motion: 1 = the extra pattern motion, 0 = exactly as before
uniform float u_drop;
uniform float u_build;
uniform float u_calm;       // 1 in breakdowns
uniform float u_hype;       // 0 normal groove .. 1 at a drop (fades over ~25 s): fast switching / flicker only when high
uniform float u_seed;
uniform float u_gene;      // fixed per appearance (u_seed drifts slowly) - use for discrete genome choices
uniform float u_neon;      // 0 off, 1 contour, 2 highlights (neonize dense patterns)
uniform float u_neonAmt;
uniform float u_bpm;
uniform vec3  u_palA;
uniform vec3  u_palB;
uniform vec3  u_palC;
uniform vec3  u_palD;
uniform sampler2D u_fft;
uniform sampler2D u_text;
uniform sampler2D u_wave;   // 1024 x 64 waveform ring: r mono, g left, b right, a stereo width
uniform float u_waveRow;
uniform float u_voice;      // vocal presence * loudness (0 without the voice reactor)
uniform float u_vowel;      // current vowel 0..4 (A E I O U), -1 = none
uniform vec4  u_vowelMix;   // vowel probabilities A, E, I, O
uniform float u_vowelU;     // vowel probability U    // newest row
// space transform
uniform int   u_xf;
uniform float u_xn;
uniform float u_xrot;
uniform float u_xzoom;
uniform float u_punch;
uniform vec2  u_xoff;       // layer travel offset (entrances / exits: slide, drop)
uniform vec4  u_warp;       // evolution warps 0..1: x wobble, y ripples (pulse on the beat), z liquid, w mirror fold
uniform float u_bulge;      // evolution: breathing fisheye swell 0..1
out vec4 fragColor;

#define PI  3.14159265359
#define TAU 6.28318530718

mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash21(i), hash21(i + vec2(1., 0.)), u.x),
             mix(hash21(i + vec2(0., 1.)), hash21(i + vec2(1., 1.)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0., a = .5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for(int i = 0; i < 5; i++){ v += a * noise(p); p = m * p; a *= .5; }
  return v;
}
vec3 pal(float t){ return u_palA + u_palB * cos(TAU * (u_palC * t + u_palD)); }
vec2 guv(){ vec2 uv = gl_FragCoord.xy / u_res; return u_view.xy + uv * u_view.zw; }
vec2 gp(){ vec2 uv = guv(); return (uv - .5) * vec2(u_aspect, 1.); }
float fftAt(float x){ return texture(u_fft, vec2(clamp(x, 0., 1.), .5)).r; }
// waveform: x 0..1 across the trigger-aligned window, k = rows back in history (0 = newest, up to 63)
vec4 waveAt(float x, float k){ return texture(u_wave, vec2(clamp(x, 0., 1.) * (1023. / 1024.) + .5 / 1024., (mod(u_waveRow - k, 64.) + .5) / 64.)); }
float bpulse(float k){ return exp(-u_beat * k); }

float g_fog = 1.;            // 3D camera modes: depth fog / outside-the-object = black (applied in main)
vec2 xformN(vec2 p, float NK){
  g_fog = 1.;
  p -= u_xoff;
  if(u_warp.x > 0.) p += u_warp.x * .045 * vec2(sin(p.y * 7. + u_mtime * 2.1), sin(p.x * 6. - u_mtime * 1.7));          // wobble
  if(u_warp.y > 0.){ float rr = length(p); p *= 1. + u_warp.y * .05 * sin(rr * 24. - u_beatPos * 6.2832) * exp(-rr * 1.5); }   // ripples
  if(u_warp.z > 0.) p += u_warp.z * .14 * (vec2(noise(p * 2.5 + u_mtime * .3), noise(p * 2.5 + 5.2 - u_mtime * .25)) - .5);   // liquid
  if(u_warp.w > 0.) p = mix(p, vec2(abs(p.x), p.y), u_warp.w);                                                          // mirror fold
  if(u_bulge != 0.){ float rr = length(p); p *= 1. - u_bulge * .35 * exp(-rr * rr * 4.) * (.8 + .2 * sin(u_mtime * 1.3)); }   // bulge
  p *= u_xzoom * (1. - .16 * u_punch);
  p = rot(u_xrot) * p;
  if(u_xf == 1){            // kaleidoscope N-fold
    float r = length(p), a = atan(p.y, p.x), sa = TAU / NK;
    a = mod(a, sa); a = abs(a - sa * .5);
    p = r * vec2(cos(a), sin(a));
  } else if(u_xf == 2){     // quad mirror
    p = abs(p) - .05 * u_xn;
  } else if(u_xf == 3){     // polar warp: flat generators become an infinite tunnel
    float r = length(p), a = atan(p.y, p.x);
    p = vec2(abs(a) / PI * u_xn * .5 - .5, -log(r + 1e-3) * .35 + u_mtime * .15);
  } else if(u_xf == 4){     // mirrored tiling (triangle wave, seamless)
    p = (abs(fract(p * u_xn * .5 + .5) - .5) * 2. - .5) * vec2(1.4, 1.);
  } else if(u_xf == 5){     // swirl
    float r = length(p);
    p = rot(r * u_xn * (.6 + .4 * sin(u_time * .21)) ) * p;
  } else if(u_xf == 6){     // fisheye bulge
    float r = length(p);
    p *= .55 + .9 * r * r * u_xn * .25;
  } else if(u_xf == 7){     // 3D: neon floor + ceiling, the camera flies forward (music-driven), fog into the black
    vec3 d = normalize(vec3(p.x, p.y, 1.1));
    float ay = max(abs(d.y), 1e-3), t = (.55 + .2 * sin(u_mtime * .05)) / ay;
    p = vec2(d.x * t, d.z * t + u_mtime * .55) * .55;
    g_fog = exp(-t * .16) * smoothstep(.0, .06, ay);
  } else if(u_xf == 8){     // 3D: the pattern wraps a slowly turning globe floating in black space
    float R = .42, r = length(p);
    if(r >= R){ g_fog = 0.; p = vec2(9.); }
    else {
      vec3 s = vec3(p, sqrt(R * R - r * r)) / R;
      float a = u_mtime * .12, b = .35 * sin(u_mtime * .05);
      s.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * s.xz; s.yz = mat2(cos(b), -sin(b), sin(b), cos(b)) * s.yz;
      p = vec2(atan(s.x, s.z) / PI, asin(clamp(s.y, -1., 1.)) / PI * 2.) * 1.2;
      g_fog = .25 + .75 * pow(1. - r / R, .35);                  // limb darkening: reads as a solid 3D object
    }
  } else if(u_xf == 9){     // 3D: the pattern on a card that tilts and turns in front of the camera
    float a = .9 * sin(u_mtime * .07), b = .45 * sin(u_mtime * .043 + 1.3);
    vec3 ro = vec3(0., 0., -1.6), rd = normalize(vec3(p, 1.3));
    vec3 n = vec3(sin(a) * cos(b), sin(b), -cos(a) * cos(b));
    float den = dot(rd, n);
    float t = abs(den) > 1e-3 ? dot(-ro, n) / den : -1.;
    if(t <= 0.){ g_fog = 0.; p = vec2(9.); }
    else {
      vec3 h = ro + rd * t, ux = normalize(cross(vec3(0., 1., 0.), n)), uy = cross(n, ux);
      p = vec2(dot(h, ux), dot(h, uy)) * 1.1;
      g_fog = exp(-max(t - 1.6, 0.) * .5) * (1. - smoothstep(1.05, 1.25, max(abs(p.x), abs(p.y))));   // the card has edges
    }
  }
  return p;
}
vec2 xform(vec2 p){ return xformN(p, u_xn); }
`;

AEIOU.GEN_MAIN = `
// NEONIZE: turns a dense, full-wall pattern into a neon version with black cut into it (director chooses per layer).
// u_neon 0 = off, 1 = contour lines of the pattern's light field, 2 = highlights only (ridges/cores, rest black)
vec3 aeNeon(vec3 c){
  if(u_neon < .5 || u_neonAmt <= 0.) return c;
  float l = dot(max(c, 0.), vec3(.299, .587, .114));
  vec3 hue = max(c, 0.) / max(max(c.r, max(c.g, c.b)), 1e-3);
  vec3 o;
  if(u_neon < 1.5){
    float f = sqrt(l) * (4. + 3. * u_build) - u_mtime * .35;
    float w = fwidth(f);
    float d = min(fract(f), 1. - fract(f));
    float line = (1. - smoothstep(w * .7, w * 1.7, d)) * (1. - smoothstep(.18, .4, w)) * smoothstep(.015, .05, l);
    o = hue * line * (1.05 + .25 * u_kick) + hue * .06 * smoothstep(.04, .3, l) * (1. - line);
  } else {
    float t = .3 - .03 * u_kick - .03 * u_bass;
    float m = smoothstep(t, t + .12, l);
    o = c * m * 1.15;
  }
  return mix(c, o, u_neonAmt);
}
void main(){
  vec2 q = gp();
  vec3 c;
  if(u_xf == 1 && fract(u_xn) > .001){        // symmetry morph: blend the two neighbouring integer kaleidoscopes
    float f = fract(u_xn);
    vec3 c0 = gen(xformN(q, floor(u_xn))), c1 = gen(xformN(q, floor(u_xn) + 1.));
    c = mix(c0, c1, f * f * (3. - 2. * f));
  } else { vec2 xq = xform(q); float fg = g_fog; c = fg > 0. ? gen(xq) * fg : vec3(0.); }
  fragColor = vec4(aeNeon(c), 1.);
}
`;

// xf weights: [none, kaleido, mirror, polar, tile, swirl, fisheye]
AEIOU.GENS = [
// ------------------------------------------------------------------ 0 TUNNEL (raymarched)
{ name: 'TUNNEL', style: 'graphic', energy: .9, cost: 3, prim: 1.2, sec: 0, xf: [5, 2, 1, 0, 0, 1, 1], fb: .6, zoom: 1.015, src: `
vec2 tpath(float z){ return vec2(sin(z * .13) * 1.6 + sin(z * .07) * .8, cos(z * .11) * 1.1); }
float tmap(vec3 p){
  p.xy -= tpath(p.z);
  float a = atan(p.y, p.x) + p.z * .08;
  float seg = TAU / 6.;
  float aa = mod(a, seg) - seg * .5;
  return 2.0 + .15 * sin(p.z * .7) - length(p.xy) * cos(aa);
}
vec3 gen(vec2 p){
  float z0 = u_mtime * 3.;
  vec3 ro = vec3(tpath(z0), z0);
  vec3 ta = vec3(tpath(z0 + 3.), z0 + 3.);
  vec3 fw = normalize(ta - ro);
  vec3 rt = normalize(cross(vec3(0., 1., 0.), fw));
  vec3 up = cross(fw, rt);
  p *= rot(sin(u_time * .13) * .6 + u_drop * .8);
  vec3 rd = normalize(fw + (p.x * rt + p.y * up) * 1.3);
  float d = 0.;
  for(int i = 0; i < 64; i++){
    float h = tmap(ro + rd * d);
    if(h < .003 || d > 70.) break;
    d += h * .9;
  }
  vec3 q = ro + rd * d; q.xy -= tpath(q.z);
  float a = atan(q.y, q.x) + q.z * .08;
  float an = a / (TAU / 6.);
  float aa = fract(an) - .5;
  float edge = exp(-(.5 - abs(aa)) * 40.);
  float rz = q.z * .25;
  float ring = exp(-abs(fract(rz) - .5) * 28.);
  float near = exp(-max(q.z - z0, 0.) * .06);
  vec2 cell = vec2(floor(an), floor(q.z * .5));
  float hc = hash21(cell + floor(u_beatCount) * .37);
  float panel = step(.80 - u_energy * .12, hc)
              * (1. - smoothstep(.35, .5, abs(aa))) * (1. - smoothstep(.35, .5, abs(fract(q.z * .5) - .5)));
  vec3 col = pal(q.z * .01 + floor(an) * .08) * edge * (.8 + u_high);
  col += pal(.3 + rz * .05) * ring * (.35 + u_bass * 1.5 + u_kick * 3. * near);
  col += pal(.6 + hc * .3) * panel * (.25 + 1.6 * bpulse(3.)) * (.5 + u_mid);
  col += pal(.85) * .025;
  col *= exp(-d * .045);
  col += pal(u_time * .02) * .7 * pow(max(dot(rd, fw), 0.), 30.) * (.3 + u_bass + u_drop);
  return col;
}`},
// ------------------------------------------------------------------ 1 FRACTAL (kali set)
{ name: 'FRACTAL', style: 'psy', energy: .5, cost: 2, prim: 1.0, sec: .3, xf: [3, 3, 1, 1, 1, 1, 1], fb: .55, zoom: .99, src: `
vec3 gen(vec2 p){
  p *= 2.2;
  float t = u_mtime * .25;
  p *= rot(t * .3);
  float N = 5. + floor(mod(u_seed * 7., 4.));
  float r = length(p), a = atan(p.y, p.x), sa = TAU / N;
  a = mod(a, sa); a = abs(a - sa * .5);
  p = r * vec2(cos(a), sin(a));
  p *= 1. - .14 * u_kick;
  vec2 z = p;
  vec3 col = vec3(0.);
  vec2 c = vec2(.78 + .06 * sin(t * .7) + u_seed * .05, .62 + .06 * cos(t * .53)) + vec2(u_bass, u_mid) * .05;
  for(int i = 0; i < 9; i++){
    z = abs(z) / clamp(dot(z, z), .05, 10.) - c;
    z *= rot(.15 * sin(t * .2));
    float m = min(abs(z.x), abs(z.y));
    col += pal(float(i) * .07 + length(z) * .05 + u_time * .02) * exp(-m * 14.);
  }
  col *= .33 * (.55 + .9 * u_level + u_kick * .8);
  col += pal(.5) * exp(-r * 3.) * (.2 + u_bass * .8);
  return col;
}`},
// ------------------------------------------------------------------ 2 GRID (synthwave horizon)
{ name: 'GRID', style: 'graphic', orient: true, energy: .6, cost: 1, prim: 1.0, sec: .2, xf: [8, 0, 2, 0, 0, 0, 1], fb: .25, zoom: 1.0, src: `
vec3 gen(vec2 p){
  float hor = -.06;
  vec3 col = vec3(0.);
  vec3 sunA = mix(vec3(1., .15, .55), pal(.0) * 1.2, .25);
  vec3 sunB = mix(vec3(1., .85, .2), pal(.3), .2);
  vec2 sc = vec2(0., hor + .2);
  float sr = .2 * (1. + .07 * u_kick + .04 * u_bass);
  float fy = max(hor - p.y, .002);
  float z = .25 / fy;
  vec2 g = vec2(p.x * z * 1.2, z + u_mtime * 2.5);
  vec2 fw = max(fwidth(g), vec2(1e-4));
  vec2 gd = abs(fract(g - .5) - .5) / fw;
  if(p.y > hor){
    float y = p.y - hor;
    col = mix(vec3(.45, .05, .35) * (.6 + .4 * pal(.7)), vec3(.01, 0., .05), smoothstep(0., .45, y));
    vec2 sp = p * 60.; vec2 id = floor(sp); float h = hash21(id);
    if(h > .975){
      float tw = .5 + .5 * sin(u_time * 4. + h * 80.);
      col += vec3(.8, .9, 1.) * (1. - smoothstep(0., .12, length(fract(sp) - .5))) * tw * (.4 + u_high * 1.5 + u_hat * 2.) * smoothstep(.05, .3, y);
    }
    float sd = length(p - sc);
    float sy = (p.y - sc.y) / sr;
    vec3 scol = mix(sunA, sunB, clamp(sy * .5 + .5, 0., 1.));
    float sun = 1. - smoothstep(sr - .003, sr, sd);
    float band = fract(sy * 6. + u_time * .4);
    sun *= sy > .25 ? 1. : step(clamp(.15 - sy * .45, 0., .8), band);
    col = mix(col, scol * 1.6, sun);
    col += scol * .5 * exp(-max(sd - sr, 0.) * 10.) * (.6 + u_bass * 1.2 + u_kick * .8);
    float mh = hor + .03 + .11 * fbm(vec2(p.x * 2.5 + 10., 1.)) * smoothstep(.05, .7, abs(p.x));
    float mh2 = hor + .01 + .05 * fbm(vec2(p.x * 5. - 3., 7.)) * smoothstep(.0, .5, abs(p.x));
    if(p.y < mh){ col = mix(vec3(.03, 0., .06), col, .12); col += pal(.8) * exp(-(mh - p.y) * 120.) * .9; }
    if(p.y < mh2){ col = vec3(.015, 0., .03); col += pal(.9) * exp(-(mh2 - p.y) * 150.) * .6; }
  } else {
    float line = 1. - min(min(gd.x, gd.y), 1.);
    float glw = exp(-min(gd.x, gd.y) * .15);
    float fade = exp(-z * .06);
    float wv = exp(-abs(z - 1. - 14. * (1. - u_beat)) * .6) * (.4 + u_bass);
    col = pal(.85 + g.x * .01) * (line * 1.4 + glw * .25) * fade * (.7 + u_kick * 1.5 + wv * 2.);
    col += vec3(.2, 0., .2) * fade * .25;
    col += sunA * .35 * exp(-abs(p.x) * 6.) * exp(-fy * 8.) * (.5 + .5 * sin(fy * 200. - u_time * 3.));
    col += pal(.7) * exp(-fy * 40.) * .6;
  }
  col += pal(.75) * exp(-abs(p.y - hor) * 90.) * (.5 + u_bass);
  return col;
}`},
// ------------------------------------------------------------------ 3 FLUID (domain-warped ink)
{ name: 'FLUID', style: 'psy', energy: .3, cost: 2, prim: 1.2, sec: .35, xf: [5, 2, 2, 1, 1, 2, 1], fb: .35, zoom: 1.003, src: `
vec3 gen(vec2 p){
  p *= 3.;
  float t = u_mtime * .15;
  vec2 q = vec2(fbm(p + vec2(0., t)), fbm(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p + 4. * q + vec2(1.7, 9.2) + t * 1.5 + u_bass * .6),
                fbm(p + 4. * q + vec2(8.3, 2.8) - t));
  float f = fbm(p + 4. * r * (1. + u_mid * .3));
  vec3 col = pal(f * 1.2 + length(q) * .5 + u_time * .02 + u_seed);
  col *= f * f * 2.2 + .15;
  col += pal(.5 + r.x) * pow(length(r), 3.) * .5 * (.5 + u_kick * 1.5);
  col *= .55 + .9 * smoothstep(.3, .9, f);
  col += pal(.1) * pow(max(f - .55, 0.) * 3., 3.) * (.4 + u_high * 2.);
  return col;
}`},
// ------------------------------------------------------------------ 4 WARP (starfield burst)
{ name: 'WARP', style: 'graphic', energy: .9, cost: 1, prim: .8, sec: 1.2, xf: [6, 1, 0, 0, 0, 1, 1], fb: .7, zoom: 1.02, src: `
vec3 gen(vec2 p){
  p += vec2(sin(u_time * .3), cos(u_time * .23)) * .04;
  float r = length(p);
  float a = atan(p.y, p.x) / TAU + .5;
  vec3 col = vec3(0.);
  float spd = .35 + u_bass * .6 + u_drop * 1.5 + u_energy * .3 + u_build * 1.2;
  for(int L = 0; L < 4; L++){
    float fl = float(L);
    float N = 90. + fl * 70.;
    float sa = fract(a + fl * .137) * N;
    float id = floor(sa);
    float fa = fract(sa) - .5;
    float h = hash11(id * 1.31 + fl * 17.7);
    float h2 = hash11(id * .73 + fl * 3.1 + 5.);
    float z = fract(h * 13. + u_mtime * spd * (.25 + h2 * .35));
    float rs = z * z * 1.4;
    float len = .01 + spd * .12 * z * z;
    float arc = abs(fa) * TAU * r / N;
    float w = .0015 + .004 * z;
    float s = (1. - smoothstep(0., w, arc)) * smoothstep(rs - len, rs, r) * step(r, rs) * smoothstep(0., .15, z);
    col += mix(vec3(1.), pal(h2 + fl * .15), .6) * s * (.6 + 2. * z) * (1. + u_hat * 1.5 * step(.8, h2));
  }
  float r0 = (1. - u_kick) * .9;
  col += pal(.1 + u_beatCount * .05) * exp(-abs(r - r0) * 60.) * u_kick * 1.5;
  col += pal(.0) * .035 / (r + .03) * (.4 + u_bass * 1.5);
  col += pal(.6) * fbm(p * 3. + u_time * .05) * .12 * (1. + u_mid);
  return col;
}`},
// ------------------------------------------------------------------ 5 CELLS (voronoi)
{ name: 'CELLS', style: 'graphic', energy: .6, cost: 2, prim: 1.0, sec: .5, xf: [5, 2, 2, 1, 1, 1, 1], fb: .45, zoom: 1.0, src: `
vec3 vor(vec2 x, float t){
  vec2 n = floor(x), f = fract(x);
  vec2 mg = vec2(0.), mr = vec2(0.);
  float md = 8.;
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 gg = vec2(float(i), float(j));
    vec2 o = .5 + .45 * sin(t + TAU * hash22(n + gg));
    vec2 rr = gg + o - f;
    float d = dot(rr, rr);
    if(d < md){ md = d; mr = rr; mg = gg; }
  }
  md = 8.;
  for(int j = -2; j <= 2; j++) for(int i = -2; i <= 2; i++){
    vec2 gg = mg + vec2(float(i), float(j));
    vec2 o = .5 + .45 * sin(t + TAU * hash22(n + gg));
    vec2 rr = gg + o - f;
    if(dot(mr - rr, mr - rr) > 1e-5) md = min(md, dot(.5 * (mr + rr), normalize(rr - mr)));
  }
  return vec3(md, hash21(n + mg), length(mr));
}
vec3 gen(vec2 p){
  float sc = 4. + 1.5 * sin(u_time * .05) - u_bass * .7;
  vec2 x = (p * rot(u_time * .02)) * sc + vec2(u_mtime * .2, u_time * .03);
  vec3 v = vor(x, u_mtime * .8);
  float id = v.y;
  float lit = step(.68 - u_energy * .15, hash11(id * 91.7 + floor(u_beatCount)));
  vec3 cc = pal(id * .6 + u_time * .03);
  vec3 col = cc * .07 * (1.2 - v.z);
  col += cc * lit * (.2 + 1.3 * bpulse(3.) * (.4 + u_bass)) * (1. - smoothstep(0., .75, v.z));
  col += pal(id + .5) * (1. - smoothstep(0., .05, v.x)) * 1.3 * (.5 + u_mid + u_kick + u_snare);
  col += pal(.2) * exp(-v.x * 12.) * .22 * (.5 + u_high);
  return col;
}`},
// ------------------------------------------------------------------ 6 PLASMA
{ name: 'PLASMA', style: 'psy', energy: .3, cost: 1, prim: .9, sec: .4, xf: [4, 3, 2, 2, 1, 2, 1], fb: .3, zoom: 1.004, src: `
vec3 gen(vec2 p){
  p *= 3.;
  float t = u_mtime * .6;
  vec2 c1 = vec2(sin(t * .31), cos(t * .47)) * 1.5;
  vec2 c2 = vec2(cos(t * .23), sin(t * .37)) * 1.7;
  float v = sin(p.x * 1.3 + t) + sin(p.y * 1.7 - t * .8) + sin((p.x + p.y) * .9 + t * .6)
          + sin(length(p - c1) * 3. - t * 1.5) + sin(length(p - c2) * 2.6 + t * 1.1);
  v += u_bass * 1.5 * sin(length(p) * 4. - u_time * 6.);
  float f = v * .2;
  vec3 col = pal(f + u_time * .03 + u_seed);
  float iso = abs(fract(v * 1.5) - .5);
  col *= .3 + .7 * smoothstep(0., .5, iso);
  col += pal(f + .5) * (1. - smoothstep(0., .04 + u_high * .03, iso)) * (.6 + u_kick * 1.5);
  col *= .6 + .6 * u_level;
  return col;
}`},
// ------------------------------------------------------------------ 7 AEIOU (typography)
{ name: 'AEIOU', text: true, style: 'graphic', orient: true, energy: .8, cost: 1, prim: .9, sec: .9, xf: [8, 0, 0, 0, 0, 0, 0], fb: .5, zoom: 1.012, src: `
vec3 txt(vec2 uv){
  if(uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) return vec3(0.);
  return texture(u_text, uv).rgb;
}
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float rows = 7.;
  float by = p.y * rows + .5;
  float row = floor(by);
  float dir = mod(row, 2.) < .5 ? 1. : -1.;
  vec2 tuv = vec2(fract((p.x * rows + dir * u_mtime * .8 * (1. + hash11(row + 3.))) / 4.), fract(by));
  col += pal(row * .13 + u_time * .02) * texture(u_text, tuv).b * .16 * (.4 + u_mid + .5 * bpulse(4.));
  float W = min(u_aspect * .92, 1.7);
  float s = 1. + .07 * u_kick + .03 * u_bass;
  vec2 q = p / s;
  vec2 uv = vec2(q.x / W + .5, q.y / (W * .25) + .5);
  float li = floor(uv.x * 5.);
  float bounce = (abs(li - mod(u_beatCount, 5.)) < .5) ? bpulse(5.) * .13 : 0.;
  uv.y -= bounce;
  float sl = floor(uv.y * 24.);
  uv.x += (hash21(vec2(sl, floor(u_time * 20.))) - .5) * step(.72, hash21(vec2(sl * 1.7, floor(u_time * 12.)))) * (u_snare * .09 + u_drop * .05);
  float ca = .004 + .014 * u_kick + u_drop * .01;
  vec3 fill = vec3(txt(uv + vec2(ca, 0.)).r, txt(uv).r, txt(uv - vec2(ca, 0.)).r);
  float glow = txt(uv).g;
  vec3 hot = mix(pal(uv.y * .6 + uv.x * .3 + u_time * .05) * 1.3, vec3(1.), .4 * u_kick);
  col *= 1. - fill.g * .9;
  col += fill * hot * .9;
  col += pal(.5 + u_time * .03) * glow * (.25 + .8 * u_bass + .6 * u_kick);
  for(int k = 1; k < 6; k++){
    float fk = float(k);
    float es = 1. + fk * (.12 + .08 * u_energy + .1 * u_build) * (1. + .3 * sin(u_time * .7));
    vec2 eq = p / (s * es);
    float o = txt(vec2(eq.x / W + .5, eq.y / (W * .25) + .5)).b;
    col += pal(fk * .12 + u_time * .04) * o * (.5 / fk) * (.35 + u_mid + .8 * bpulse(2.));
  }
  return col * (.88 + .12 * sin(gl_FragCoord.y * 1.5));
}`},
// ------------------------------------------------------------------ 8 CUBEFIELD (raymarched)
{ name: 'CUBEFIELD', style: 'graphic', energy: .85, cost: 3, prim: 1.0, sec: 0, xf: [6, 1, 1, 0, 0, 1, 1], fb: .45, zoom: 1.01, src: `
float sdBox(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
vec4 cloc(vec3 p, out float cid){
  vec3 id = floor(p / 4. + .5);
  vec3 q = p - id * 4.;
  float h = hash21(id.xy + id.z * 13.7);
  cid = h;
  q.xy *= rot(u_time * .8 * (h - .5) + u_beatCount * .3926991);
  q.yz *= rot(u_time * .3 + h * 6.);
  return vec4(q, .5 + .25 * h + .3 * u_kick * step(.5, h));
}
float cmap(vec3 p, out float cid){ vec4 c = cloc(p, cid); return sdBox(c.xyz, vec3(c.w)) - .04; }
vec3 gen(vec2 p){
  vec3 ro = vec3(2. + .6 * sin(u_time * .1), 2. + .6 * cos(u_time * .13), u_mtime * 4.);
  vec3 rd = normalize(vec3(p * 1.2, 1.));
  rd.xy *= rot(u_time * .1 + u_drop * 1.5);
  rd.xz *= rot(sin(u_time * .2) * .35);
  float d = 0., cid = 0.;
  vec3 gcol = vec3(0.);
  bool hit = false;
  for(int i = 0; i < 64; i++){
    float h = cmap(ro + rd * d, cid);
    gcol += pal(cid + u_time * .02) * exp(-h * 5.) * .025;
    if(h < .002){ hit = true; break; }
    if(d > 45.) break;
    d += h;
  }
  vec3 bg = pal(.65) * .03;
  vec3 col = bg;
  if(hit){
    vec3 pos = ro + rd * d;
    float c2;
    vec2 e = vec2(.002, -.002);
    vec3 n = normalize(e.xyy * cmap(pos + e.xyy, c2) + e.yyx * cmap(pos + e.yyx, c2) +
                       e.yxy * cmap(pos + e.yxy, c2) + e.xxx * cmap(pos + e.xxx, c2));
    vec4 lc = cloc(pos, c2);
    vec3 aq = abs(lc.xyz) / lc.w;
    float edge = clamp(smoothstep(.86, .96, aq.x) + smoothstep(.86, .96, aq.y) + smoothstep(.86, .96, aq.z) - 1., 0., 1.);
    float dif = max(dot(n, normalize(vec3(.4, .7, -.6))), 0.);
    float fre = pow(1. - max(dot(n, -rd), 0.), 3.);
    float lit = step(.75, hash11(cid * 53. + floor(u_beatCount)));
    col = pal(cid * .5 + .2) * (.04 + .12 * dif);
    col += pal(cid + u_time * .03) * edge * (1.2 + 2.5 * u_kick + u_high);
    col += pal(.5) * fre * .35;
    col += pal(cid) * lit * .5 * bpulse(2.5);
    col = mix(col, bg, 1. - exp(-d * .07));
  }
  return col + gcol * (.6 + u_bass);
}`},
// ------------------------------------------------------------------ 9 LASERS
{ name: 'LASERS', style: 'graphic', orient: true, energy: 1., cost: 1, prim: .7, sec: 1.3, xf: [8, 1, 2, 0, 0, 0, 0], fb: .5, zoom: 1.0, src: `
float beam(vec2 p, vec2 o, float ang, float w){
  vec2 dir = vec2(sin(ang), cos(ang));
  vec2 v = p - o;
  float t = dot(v, dir);
  float dist = abs(v.x * dir.y - v.y * dir.x);
  return step(0., t) * (exp(-dist / (w + t * .004)) + .12 * exp(-dist * 25.)) * exp(-t * .45);
}
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float smoke = .3 + 1.0 * fbm(p * 2.5 + vec2(u_time * .07, -u_time * .12));
  float mode = floor(mod(u_beatCount / 16. + u_seed * 4., 4.));
  const float N = 9.;
  for(int e = 0; e < 3; e++){
    float fe = float(e);
    vec2 o = vec2((fe - 1.) * u_aspect * .42, -.56);
    float sw = sin(u_time * .9 + fe * 2.1) * .6;
    for(int i = 0; i < 9; i++){
      float fi = float(i);
      float x = fi / (N - 1.) - .5;
      float ang;
      if(mode < .5) ang = x * 1.6 + sw * .5;
      else if(mode < 1.5) ang = x * .4 + sin(u_time * 1.3 + fi * .4 + fe) * .8;
      else if(mode < 2.5) ang = (fe - 1.) * -.5 + x * .25 + sw;
      else ang = x * 2.4 * (.3 + .7 * bpulse(3.));
      float on = step(.35 - u_high * .3 - u_hat * .2, hash11(fi + fe * 9. + floor(u_beatCount * 2.) * .71));
      col += pal(fi / N * .5 + fe * .2 + u_time * .02) * beam(p, o, ang, .0022 + .002 * u_bass) * on * (.55 + 1.6 * u_kick);
    }
    col += pal(fe * .2) * exp(-length(p - o) * 18.) * (.6 + u_kick * 2.);
  }
  col *= smoke;
  col += pal(.6) * exp(-(p.y + .5) * 8.) * .12 * (.5 + u_bass);
  return col * 1.2;
}`},
// ------------------------------------------------------------------ 10 SPECTRUM ring
{ name: 'SPECTRUM', style: 'graphic', energy: .7, cost: 1, prim: .6, sec: 1.0, xf: [8, 1, 1, 0, 1, 0, 0], fb: .75, zoom: 1.018, src: `
vec3 gen(vec2 p){
  float r = length(p);
  float a = atan(p.y, p.x) + u_mtime * .1;
  float x = abs(fract(a / TAU) * 2. - 1.);
  float nb = 72.;
  float bx = (floor(x * nb) + .5) / nb;
  float f = fftAt(bx * .75 + .02);
  float R = .19 + .04 * u_bass + .03 * u_kick;
  float len = .015 + f * .3;
  float gap = step(abs(fract(x * nb) - .5), .32);
  vec3 bc = pal(bx * .8 + u_time * .03);
  vec3 col = bc * step(R, r) * step(r, R + len) * gap * (.8 + 1.6 * smoothstep(R, R + len, r));
  col += bc * exp(-abs(r - R - len) * 120.) * step(abs(fract(x * nb) - .5), .4) * .8;
  float orb = 1. - smoothstep(0., R * .92, r);
  col += pal(.5 + fbm(p * 6. + u_time * .3) * .5) * orb * orb * (.25 + u_bass * 1.2 + u_kick);
  col += pal(.2) * exp(-abs(r - R * .94) * 150.) * (.8 + u_kick * 2.);
  col += pal(.7) * exp(-abs(r - R - u_beat * .8) * 80.) * (1. - u_beat) * .6 * (.4 + u_bass);
  return col;
}`},
// ------------------------------------------------------------------ 11 RIDGES (spectral mountain lines)
{ name: 'RIDGES', style: 'graphic', orient: true, energy: .55, cost: 1, prim: .9, sec: .6, xf: [8, 0, 2, 1, 0, 0, 0], fb: .4, zoom: 1.006, src: `
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  for(int i = 0; i < 26; i++){
    float fi = float(i);
    float z = fi / 25.;
    float y0 = mix(.34, -.44, z);
    float amp = mix(.03, .2, z);
    float x = p.x / (.55 + .95 * z);
    float env = exp(-x * x * 3.5);
    float fx = fftAt(abs(x) * .55 + .03);
    float n = noise(vec2(x * 6. + fi * 1.7, u_mtime * .7 + fi * .3));
    float h = y0 + amp * env * (fx * 1.5 + n * .6 + u_kick * .5 * z * z);
    float d = p.y - h;
    if(d < 0.) col *= .0;
    float lw = .002 + .0025 * z;
    col += pal(z * .5 + u_time * .02 + u_seed) * (1. - smoothstep(0., lw, abs(d))) * (.5 + .9 * z) * (.7 + u_bass);
    col += pal(z * .5 + .2) * exp(-abs(d) * 60.) * .12 * z * (1. + u_mid);
  }
  return col;
}`},
// ------------------------------------------------------------------ 12 HEX (hex lattice waves)
{ name: 'HEX', style: 'graphic', energy: .7, cost: 1, prim: 1.0, sec: .6, xf: [6, 2, 1, 2, 0, 1, 1], fb: .5, zoom: 1.008, src: `
vec4 hexc(vec2 p){
  vec2 s = vec2(1., 1.7320508);
  vec4 hc = floor(vec4(p, p - vec2(.5, 1.)) / s.xyxy) + .5;
  vec4 h = vec4(p - hc.xy * s, p - (hc.zw + .5) * s);
  return dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, hc.xy) : vec4(h.zw, hc.zw + .5);
}
vec3 gen(vec2 p){
  float sc = 7. + 2. * sin(u_time * .04);
  vec4 h = hexc(p * sc);
  vec2 id = h.zw;
  float r = length(id * vec2(1., 1.7320508)) / sc;
  vec2 a = abs(h.xy);
  float e = .5 - max(dot(a, normalize(vec2(1., 1.7320508))), a.x);
  float wv = exp(-abs(r - u_beat * 1.1) * 9.) * (1. - u_beat);
  float lit = step(.86 - u_energy * .1, hash21(id + floor(u_beatCount) * 1.37));
  float hc = hash21(id);
  vec3 col = pal(r * .5 + hc * .2 + u_time * .02) * (.04 + wv * (1.2 + u_bass * 1.5) + lit * bpulse(3.) * 1.2) * smoothstep(0., .06, e);
  col += pal(.6 + r * .3) * (1. - smoothstep(0., .035, e)) * (.25 + u_mid + u_kick * .8 + u_snare * .8);
  col += vec3(1.) * step(.985 - u_hat * .03, hash21(id + floor(u_time * 24.))) * u_hat * .8 * smoothstep(0., .1, e);
  return col;
}`},
// ------------------------------------------------------------------ 13 STRIPES (sweeping bars)
{ name: 'STRIPES', style: 'graphic', orient: true, energy: .7, cost: 1, prim: 1.2, sec: .8, xf: [6, 2, 2, 1, 1, 0, 0], fb: .15, zoom: 1.0, src: `
vec3 gen(vec2 p){
  float bar = floor(u_beatCount / 4.);
  float ang = (hash11(bar + u_seed * 10.) - .5) * 3.1416 * step(.4, hash11(bar * 1.3 + 2.));
  vec2 q = rot(ang) * p;
  float n = 6. + 4. * floor(hash11(bar * 2.1 + u_seed) * 3.);
  float x = q.x * n + u_mtime * 1.5 * (hash11(bar + 7.) < .5 ? 1. : -1.);
  float w = .5 - .35 * u_kick - .1 * u_bass;
  float fw = fwidth(x);
  float s = smoothstep(w - fw, w + fw, abs(fract(x) - .5) * 2.);
  float id = floor(x);
  float lit = step(.35, hash11(id * 1.7 + floor(u_beatCount)));
  return pal(step(.7, hash11(id + bar)) * .5) * (1. - s) * (.25 + .75 * lit) * (.7 + .5 * bpulse(4.));
}`},
// ------------------------------------------------------------------ 14 SQUARES (polygon tunnel made of lines)
{ name: 'SQUARES', style: 'graphic', energy: .8, cost: 1, prim: 1.3, sec: .9, xf: [7, 1, 1, 0, 0, 1, 0], fb: .3, zoom: 1.01, src: `
vec3 gen(vec2 p){
  float N = 3. + floor(mod(u_seed * 13., 3.));
  p *= rot(u_mtime * .15 + u_beatCount * .7854 * step(.5, u_seed));
  float a = atan(p.y, p.x), seg = TAU / N;
  float d = length(p) * cos(mod(a + seg * .5, seg) - seg * .5);
  float z = log(max(d, 1e-4)) * 2.2 - u_mtime * 1.4;
  float k = fract(z);
  float fw = fwidth(z) * 1.2;
  float th = .9 - .08 * u_kick;
  float line = smoothstep(th - fw, th + fw, abs(k - .5) * 2.);
  float ring = floor(z);
  float hit = step(.6, hash11(ring + floor(u_beatCount) * 3.1));
  vec3 c = pal(step(.75, hash11(ring)) * .5) * line * (.35 + .9 * hit * bpulse(3.) + .4 * u_bass);
  return c * smoothstep(.0, .06, d);
}`},
// ------------------------------------------------------------------ 15 RINGS (kick shockwaves)
{ name: 'RINGS', style: 'graphic', energy: .6, cost: 1, prim: .9, sec: 1.1, xf: [6, 1, 2, 0, 1, 0, 0], fb: .35, zoom: 1.012, src: `
vec3 gen(vec2 p){
  float r = length(p);
  float fw = fwidth(r);
  vec3 col = vec3(0.);
  for(int i = 0; i < 4; i++){
    float fi = float(i);
    float age = u_beat + fi;
    float rr = age * .32 * (1. + .4 * u_energy);
    float w = .004 + .006 * exp(-age * 2.);
    float ln = 1. - smoothstep(w, w + fw, abs(r - rr));
    col += pal(mod(u_beatCount - fi, 2.) * .5) * ln * exp(-age * .9) * (1. + 2. * u_kick * step(fi, .5));
  }
  float rd = .02 + .05 * u_kick;
  return col + pal(.0) * (1. - smoothstep(rd, rd + fw, r));
}`},
// ------------------------------------------------------------------ 16 TILES (checker / mosaic stepping on the beat)
{ name: 'TILES', style: 'graphic', energy: .65, cost: 1, prim: 1.0, sec: .7, xf: [6, 1, 2, 1, 0, 0, 1], fb: .2, zoom: 1.0, src: `
vec3 gen(vec2 p){
  float n = 6. + 2. * floor(mod(u_seed * 7., 3.));
  vec2 g = p * n;
  vec2 id = floor(g), f = fract(g) - .5;
  float b = floor(u_beatCount);
  float mode = mod(floor(u_beatCount / 8.) + floor(u_seed * 4.), 4.), modeP = mod(mode + 3., 4.);
  float rr = length(id + .5) / n * 2., ph = fract(u_beatCount / 4. + u_beat / 4.) * 1.5;
  vec4 O4 = vec4(mod(id.x + id.y + b, 2.), step(.7, hash21(id + b)),
                 step(abs(mod(id.x - b, n)), .5) + step(abs(mod(id.y + b, n)), .5), step(rr, ph) * step(ph - .25, rr));
  float onN = mode < .5 ? O4.x : mode < 1.5 ? O4.y : mode < 2.5 ? O4.z : O4.w;
  float onP = modeP < .5 ? O4.x : modeP < 1.5 ? O4.y : modeP < 2.5 ? O4.z : O4.w;
  float on = mix(onP, onN, u_tryMotion > .5 ? smoothstep(0., .25, fract((u_beatCount + u_beat) / 8.)) : 1.);   // try=motion: the switch crossfades (2 beats)
  float s = .44 - .04 * u_kick;
  vec2 fw = fwidth(g);
  vec2 m = 1. - smoothstep(vec2(s) - fw, vec2(s) + fw, abs(f));
  return pal(step(.8, hash21(id * 1.3)) * .5) * m.x * m.y * clamp(on, 0., 1.) * (.4 + .8 * bpulse(3.));
}`},
// ------------------------------------------------------------------ 17 MANDALA (flower of life + nested rotating polygons)
{ name: 'MANDALA', style: 'psy', energy: .35, cost: 1, prim: 1.3, sec: .8, xf: [8, 1, 0, 0, 0, 1, 0], fb: .45, zoom: 1.004, src: `
vec3 gen(vec2 p){
  float t = u_mtime * .2;
  float r = length(p), a = atan(p.y, p.x);
  float fw = fwidth(r) * 1.5;
  vec3 col = vec3(0.);
  float R = .12 * (1. + .06 * u_kick);
  vec2 q = rot(t * .3) * p;
  mat2 B = mat2(R, 0., R * .5, R * .8660254);
  mat2 Bi = inverse(B);
  vec2 i0 = floor(Bi * q);
  float d = 1e9;
  for(int j = -1; j <= 2; j++) for(int i = -1; i <= 2; i++){
    vec2 c = B * (i0 + vec2(float(i), float(j)));
    if(length(c) < R * 2.6) d = min(d, abs(length(q - c) - R));
  }
  col += pal(.0) * (1. - smoothstep(.0015, .0015 + fw, d)) * (.55 + u_mid) * step(r, R * 3.7);
  for(int k = 0; k < 5; k++){
    float fk = float(k), N = 3. + fk, seg = TAU / N;
    float aa = a + t * (mod(fk, 2.) * 2. - 1.) * (.5 + fk * .1);
    float pd = r * cos(mod(aa + seg * .5, seg) - seg * .5);
    float rr = .32 + fk * .055 + .02 * sin(t * 2. + fk) + .03 * u_bass;
    col += pal(fk * .2 + .3) * (1. - smoothstep(.002, .002 + fw, abs(pd - rr))) * (.45 + .8 * bpulse(2. + fk));
  }
  float pr = .6 + .035 * sin(a * 16. + t * 4.) * (1. + u_mid * 2.);
  col += pal(.7) * (1. - smoothstep(.002, .002 + fw, abs(r - pr))) * (.6 + u_high);
  col += pal(.5) * (1. - smoothstep(.02 + .04 * u_kick, .02 + .04 * u_kick + fw, r));
  return col;
}`},
// ------------------------------------------------------------------ 18 METATRON (Metatron's cube line geometry)
{ name: 'METATRON', style: 'psy', energy: .45, cost: 1, prim: 1.2, sec: .9, xf: [8, 1, 1, 0, 1, 0, 0], fb: .4, zoom: 1.006, src: `
vec2 mpt(int i, float s){
  if(i == 0) return vec2(0.);
  float k = float(i < 7 ? i - 1 : i - 7);
  float rr = i < 7 ? s : 2. * s;
  float an = k * TAU / 6. + PI / 6.;
  return rr * vec2(cos(an), sin(an));
}
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
vec3 gen(vec2 p){
  float t = u_mtime * .12;
  float s = .17 * (1. + .05 * u_bass);
  p = rot(t + u_beatCount * .0) * p;
  float fw = fwidth(p.x) * 1.5;
  vec3 col = vec3(0.);
  float b = floor(u_beatCount);
  for(int i = 0; i < 13; i++){
    vec2 a = mpt(i, s);
    float dc = abs(length(p - a) - s * .5);
    col += pal(.0) * (1. - smoothstep(.0015, .0015 + fw, dc)) * (.4 + .6 * u_mid);
    for(int j = i + 1; j < 13; j++){
      float l = seg(p, a, mpt(j, s));
      float h = hash21(vec2(float(i), float(j)));
      float lit = step(.82 - .25 * u_energy, hash11(h * 97. + b));
      col += pal(.5 + h * .3) * (1. - smoothstep(.001, .001 + fw, l)) * (.12 + 1.1 * lit * bpulse(2.5) + .3 * u_high);
    }
  }
  float r = length(p);
  col += pal(.25) * (1. - smoothstep(.002, .002 + fw, abs(r - s * 2.6 - .02 * sin(atan(p.y, p.x) * 12. + t * 6.)))) * (.5 + u_kick);
  return col;
}`},
// ------------------------------------------------------------------ 19 YANTRA (interlocking triangles, Sri-Yantra-like)
{ name: 'YANTRA', style: 'psy', energy: .3, cost: 1, prim: 1.1, sec: .7, xf: [8, 0, 1, 0, 1, 0, 0], fb: .45, zoom: 1.003, src: `
float sdTri(vec2 p, float r){
  const float k = 1.7320508;
  p.x = abs(p.x) - r; p.y = p.y + r / k;
  if(p.x + k * p.y > 0.) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.;
  p.x -= clamp(p.x, -2. * r, 0.);
  return -length(p) * sign(p.y);
}
vec3 gen(vec2 p){
  float t = u_mtime * .1;
  float sc = 1. + .04 * u_bass + .03 * sin(t);
  p /= sc;
  float fw = fwidth(p.y) * 1.5;
  vec3 col = vec3(0.);
  float b = floor(u_beatCount);
  for(int i = 0; i < 9; i++){
    float fi = float(i);
    bool up = i < 4;
    float k = up ? fi : fi - 4.;
    float sz = up ? .40 - k * .085 : .44 - k * .08;
    float off = up ? -.02 + k * .045 : .03 - k * .045;
    vec2 q = up ? p - vec2(0., off) : vec2(p.x, -p.y) - vec2(0., -off);
    float d = abs(sdTri(q, sz));
    float lit = step(.5, hash11(fi * 3.7 + b));
    col += pal(up ? .0 : .5) * (1. - smoothstep(.0015, .0015 + fw, d)) * (.35 + .9 * lit * bpulse(3.) + .4 * u_mid);
  }
  float r = length(p), a = atan(p.y, p.x);
  col += pal(.25) * (1. - smoothstep(.002, .002 + fw, abs(r - .5))) * .7;
  float pet = .53 + .04 * abs(sin(a * 4. + t)) + .02 * u_high;
  col += pal(.7) * (1. - smoothstep(.002, .002 + fw, abs(r - pet))) * (.5 + u_high);
  float pet2 = .6 + .05 * abs(sin(a * 8. - t * 1.3));
  col += pal(.6) * (1. - smoothstep(.002, .002 + fw, abs(r - pet2))) * .6;
  vec2 ap = abs(p);
  float gate = abs(max(ap.x, ap.y) - .72);
  col += pal(.1) * (1. - smoothstep(.002, .002 + fw, gate)) * step(.06, min(ap.x, ap.y)) * .6;
  col += pal(.0) * (1. - smoothstep(.012 + .02 * u_kick, .012 + .02 * u_kick + fw, r)) * 1.5;
  return col;
}`},
// ------------------------------------------------------------------ 20 DMT (organic morphing hyperspace tunnel)
{ name: 'DMT', style: 'psy', energy: .7, cost: 1, prim: 1.2, sec: .5, xf: [8, 2, 1, 0, 0, 1, 0], fb: .5, zoom: 1.015, src: `
vec3 gen(vec2 p){
  float r = length(p), a = atan(p.y, p.x);
  float z = .3 / (r + .02) + u_mtime * 1.5;
  float aa = a / TAU * 8. + sin(z * .5 + u_time * .3) * .5 + u_mid * .35 * sin(z * 2.);
  vec2 uv = vec2(aa, z * .7);
  vec2 g = fract(uv) - .5, id = floor(uv);
  float d = abs(g.x) + abs(g.y);
  float k = d * 3. - u_mtime * .5 + hash21(id) * 2.;
  float ln = 1. - smoothstep(.06, .06 + fwidth(k) * 1.5, abs(fract(k) - .5));
  vec3 col = pal(hash21(id) * .5 + z * .02) * ln * (.45 + .8 * bpulse(3.));
  float eye = step(.86 - .1 * u_energy, hash21(id + floor(u_beatCount))) * (1. - smoothstep(.22, .24, d));
  col += pal(.5 + d) * eye * (.6 + u_kick);
  return col * clamp(r * 4., 0., 1.);
}`},
// ================================================================== expansion pack (text-free)
// ------------------------------------------------------------------ FLOWER (fractal flower: nested polar roses)
{ name: 'FLOWER', style: 'psy', energy: .4, cost: 1, prim: 1.1, sec: .8, xf: [8, 1, 0, 0, 0, 1, 0], fb: .45, zoom: 1.006, src: `
vec3 gen(vec2 p){
  float t = u_mtime * .15;
  vec3 col = vec3(0.);
  float fw = fwidth(p.x) * 1.5;
  vec2 q = p;
  float sc = 1.;
  for(int i = 0; i < 4; i++){
    float fi = float(i);
    float r = length(q), a = atan(q.y, q.x) + t * (mod(fi, 2.) * 2. - 1.) * (.6 + fi * .2);
    float k = 5. + fi * 2. + floor(u_seed * 3.);
    float rose = (.42 + .06 * u_bass) * abs(cos(a * k * .5)) * (1. + .15 * sin(t * 3. + fi));
    float d = abs(r - rose) * sc;
    col += pal(fi * .22 + r) * (1. - smoothstep(.0015, .0015 + fw, d)) * (.5 + .8 * bpulse(2. + fi) * step(mod(u_beatCount, 4.), fi + .5));
    col += pal(fi * .22 + .5) * exp(-d * 120.) * .08;
    q = q * 2.3; sc /= 2.3;
    q = rot(t + fi) * q;
  }
  return col * (.7 + .5 * u_mid);
}`},
// ------------------------------------------------------------------ ZOOMFRACTAL (infinite self-similar zoom)
{ name: 'ZOOMFRACTAL', style: 'psy', energy: .55, cost: 1, prim: 1.1, sec: .5, xf: [8, 2, 0, 0, 0, 1, 0], fb: .4, zoom: 1.01, src: `
vec3 gen(vec2 p){
  float r = length(p), a = atan(p.y, p.x);
  float lz = log(max(r, 1e-4)) - u_mtime * .35;
  float band = floor(lz / .6931);
  float fr = fract(lz / .6931);
  vec2 q = vec2(cos(a), sin(a)) * exp(fr * .6931);
  q = rot(band * .5 + u_mtime * .05) * q;
  float N = 4. + floor(mod(u_seed * 5., 3.));
  float an = atan(q.y, q.x), seg = TAU / N;
  float pd = length(q) * cos(mod(an + seg * .5, seg) - seg * .5);
  float fw = fwidth(lz) * 2.;
  float l1 = 1. - smoothstep(.02, .02 + fw * 2., abs(pd - 1.2));
  float l2 = 1. - smoothstep(.015, .015 + fw * 2., abs(length(q) - 1.55));
  vec2 cq = q - vec2(1.4, 0.) * rot(floor(an / seg) * seg) ;
  float l3 = 1. - smoothstep(.015, .015 + fw * 2., abs(length(q - 1.4 * vec2(cos(floor(an / seg + .5) * seg), sin(floor(an / seg + .5) * seg))) - .25));
  vec3 col = pal(band * .17) * l1 * (.6 + .6 * bpulse(3.)) + pal(band * .17 + .5) * (l2 * .7 + l3 * (.5 + u_high));
  return col * smoothstep(.0, .05, r);
}`},
// ------------------------------------------------------------------ POLYHEDRA (morphing icosahedron wireframe)
{ name: 'POLYHEDRA', style: 'psy', energy: .6, cost: 2, prim: 1.1, sec: .9, xf: [8, 1, 1, 0, 1, 0, 0], fb: .45, zoom: 1.008, src: `
const vec3 IV[12] = vec3[12](vec3(0., 1., 1.618), vec3(0., -1., 1.618), vec3(0., 1., -1.618), vec3(0., -1., -1.618),
  vec3(1., 1.618, 0.), vec3(-1., 1.618, 0.), vec3(1., -1.618, 0.), vec3(-1., -1.618, 0.),
  vec3(1.618, 0., 1.), vec3(-1.618, 0., 1.), vec3(1.618, 0., -1.), vec3(-1.618, 0., -1.));
vec2 pj(vec3 v, float t, int i){
  float m = 1. + (.25 + .3 * u_bass) * sin(t * 1.7 + float(i) * 1.3) * (.5 + .5 * sin(t * .3));
  v *= m;
  v.xz *= rot(t * .7); v.yz *= rot(t * .43);
  return v.xy / (4.2 - v.z) * 1.6;
}
float sg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
vec3 gen(vec2 p){
  float t = u_mtime * .35;
  float fw = fwidth(p.x) * 1.5;
  vec3 col = vec3(0.);
  float d = 1e9, dv = 1e9;
  for(int i = 0; i < 12; i++){
    vec2 a = pj(IV[i], t, i);
    dv = min(dv, length(p - a));
    for(int j = i + 1; j < 12; j++){
      if(abs(distance(IV[i], IV[j]) - 2.) > .1) continue;
      d = min(d, sg(p, a, pj(IV[j], t, j)));
    }
  }
  col += pal(.0) * (1. - smoothstep(.002, .002 + fw, d)) * (.8 + .6 * u_mid);
  col += pal(.3) * exp(-d * 90.) * .25;
  col += pal(.6) * (1. - smoothstep(.008 + .012 * u_kick, .008 + .012 * u_kick + fw, dv)) * 1.3;
  return col;
}`},
// ------------------------------------------------------------------ RINGMANDALA (rotating rings of petal arcs)
{ name: 'RINGMANDALA', style: 'psy', energy: .35, cost: 1, prim: 1.1, sec: .9, xf: [8, 0, 0, 0, 0, 1, 0], fb: .5, zoom: 1.004, src: `
vec3 gen(vec2 p){
  float r = length(p), a = atan(p.y, p.x), t = u_mtime * .2;
  float fw = fwidth(r) * 1.5;
  vec3 col = vec3(0.);
  for(int i = 0; i < 7; i++){
    float fi = float(i);
    float R = .08 + fi * .065;
    float N = 6. + fi * 2.;
    float aa = a + t * (mod(fi, 2.) * 2. - 1.) / (1. + fi * .3);
    float petal = R + .025 * abs(sin(aa * N * .5)) * (1. + u_mid);
    float d = abs(r - petal);
    float lit = .4 + .9 * step(abs(mod(u_beatCount, 7.) - fi), .5) * bpulse(2.);
    col += pal(fi * .14) * (1. - smoothstep(.0015, .0015 + fw, d)) * lit;
    float dots = abs(fract(aa * N / TAU) - .5);
    col += pal(fi * .14 + .5) * (1. - smoothstep(.0, .015 + fw, length(vec2(dots * TAU * R / N * 2., r - R - .045)))) * (.5 + u_high);
  }
  return col;
}`},
// ------------------------------------------------------------------ LINETUNNEL (monochrome corridor of lines)
{ name: 'LINETUNNEL', style: 'graphic', energy: .75, cost: 1, prim: 1.2, sec: .7, xf: [8, 1, 1, 0, 0, 0, 0], fb: .25, zoom: 1.0, src: `
vec3 gen(vec2 p){
  vec2 q = p / max(abs(p.x) * .56, abs(p.y));    // square tunnel cross-section
  float d = max(abs(p.x) * .56, abs(p.y));
  float z = .25 / max(d, 1e-3) + u_mtime * 2.;
  float fw = fwidth(z);
  float ring = 1. - smoothstep(.05, .05 + fw * 1.5, abs(fract(z) - .5) * 2. - .9);
  float rail = 0.;
  float along = (abs(p.x) * .56 > abs(p.y)) ? p.y / max(abs(p.x) * .56, 1e-3) : p.x * .56 / max(abs(p.y), 1e-3);
  float fa = fwidth(along);
  rail = 1. - smoothstep(.0, fa * 1.5, abs(fract(along * 2. + .5) - .5) - .0);
  float hit = step(.75, hash11(floor(z) + floor(u_beatCount) * 7.));
  vec3 c = pal(.0) * ring * (.35 + 1.2 * hit * bpulse(3.) + .3 * u_bass) + pal(.5) * rail * .25;
  return c * smoothstep(.02, .12, d) * exp(-(z - u_mtime * 2.) * .03);
}`},
// ------------------------------------------------------------------ LASERFAN (fan of thin beams from one point)
{ name: 'LASERFAN', style: 'graphic', orient: true, energy: .85, cost: 1, prim: .8, sec: 1.2, xf: [8, 1, 3, 0, 0, 0, 0], fb: .4, zoom: 1.0, src: `
vec3 gen(vec2 p){
  vec2 o = vec2(0., .55);
  vec2 v = p - o;
  float a = atan(v.x, -v.y);
  float r = length(v);
  float bar = floor(u_beatCount / 4.);
  float spread = .9 + .6 * sin(u_mtime * .4) ;
  float N = 16. + 8. * floor(hash11(bar + u_seed) * 3.);
  float ang = a / spread * N * .5 + sin(u_mtime * .7) * 2.;
  float id = floor(ang + .5);
  float da = abs(ang - id) * spread * 2. / N * r;
  float on = step(.3 - u_high * .2, hash11(id + floor(u_beatCount * 2.))) * step(abs(a), spread);
  float beam = (exp(-da * 900.) + .08 * exp(-da * 80.)) * on * exp(-r * .8);
  return pal(mod(id, 2.) * .5) * beam * (.6 + 1.4 * u_kick) * 1.4;
}`},
// ------------------------------------------------------------------ SCANLINES (scanning bars)
{ name: 'SCANLINES', style: 'graphic', orient: true, energy: .6, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 2, 0, 1, 0, 0], fb: .2, zoom: 1.0, src: `
vec3 gen(vec2 p){
  float bar = floor(u_beatCount / 4.);
  float n = 3. + floor(hash11(bar + u_seed) * 5.);
  vec3 col = vec3(0.);
  float fw = fwidth(p.y);
  for(int i = 0; i < 8; i++){
    float fi = float(i);
    if(fi >= n) break;
    float sp = (hash11(fi + bar) - .5) * 2.;
    float y = fract(hash11(fi * 3.1) + u_mtime * sp * .25) - .5;
    float w = .002 + .02 * hash11(fi + 9.) * (1. + 2. * u_kick);
    col += pal(step(.6, hash11(fi + bar * 2.)) * .5) * (1. - smoothstep(w, w + fw, abs(p.y - y))) * (.5 + .6 * u_mid);
  }
  float sweep = fract(u_beat) - .5;
  col += pal(.5) * (1. - smoothstep(.001, .001 + fw, abs(p.y + sweep))) * .6 * (1. - u_beat);
  return col;
}`},
// ------------------------------------------------------------------ BARGRID (minimal moving bar grid)
{ name: 'BARGRID', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 2, 0, 1, 0, 0], fb: .15, zoom: 1.0, src: `
vec3 gen(vec2 p){
  float cols = 24.;
  float x = p.x * cols / 1.8 + u_mtime * .8;
  float id = floor(x), fx = fract(x);
  float h = .05 + .35 * fftAt(hash11(id) * .6 + .05) * (.6 + u_bass) + .1 * step(.8, hash11(id + floor(u_beatCount)));
  float fwx = fwidth(x);
  float body = (1. - smoothstep(.36 - fwx, .36 + fwx, abs(fx - .5))) * step(abs(p.y), h);
  float cap = (1. - smoothstep(.0, fwidth(p.y) * 1.5, abs(abs(p.y) - h))) * (1. - smoothstep(.45 - fwx, .45, abs(fx - .5)));
  return pal(step(.85, hash11(id * 1.7)) * .5) * (body * .35 + cap * 1.2) * (.6 + .5 * bpulse(4.));
}`},
// ------------------------------------------------------------------ RADAR (sonar sweep with blips)
{ name: 'RADAR', style: 'graphic', energy: .45, cost: 1, prim: .9, sec: 1.1, xf: [8, 1, 1, 0, 1, 0, 0], fb: .3, zoom: 1.0, src: `
vec3 gen(vec2 p){
  float r = length(p), a = atan(p.y, p.x);
  float fw = fwidth(r) * 1.5;
  float sw = mod(u_beatPos * .25 * TAU, TAU);           // one turn per bar
  float da = mod(sw - a, TAU);
  vec3 col = pal(.0) * exp(-da * 4.) * .35 * step(r, .45);
  col += pal(.0) * (1. - smoothstep(.0015, .0015 + fw * r * 8., da * r)) * step(r, .45) * .9;
  for(int i = 1; i <= 4; i++){ col += pal(.5) * (1. - smoothstep(.001, .001 + fw, abs(r - float(i) * .11))) * .25; }
  vec2 g = p * 10.;
  vec2 id = floor(g);
  vec2 c = (id + .25 + .5 * hash22(id + floor(u_beatCount / 4.))) / 10.;
  float on = step(.88, hash21(id * 1.3 + floor(u_beatCount / 4.))) * step(length(c), .45);
  float ca = mod(sw - atan(c.y, c.x), TAU);
  col += pal(.5) * on * (1. - smoothstep(.006, .009 + .008 * u_kick, length(p - c))) * exp(-ca * 1.2) * 2.;
  return col;
}`},
// ------------------------------------------------------------------ CONSQUARES (rotating concentric squares)
{ name: 'CONSQUARES', style: 'graphic', energy: .65, cost: 1, prim: 1.1, sec: .9, xf: [8, 0, 1, 0, 1, 0, 0], fb: .25, zoom: 1.0, src: `
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float fw = fwidth(p.x) * 1.5;
  for(int i = 0; i < 9; i++){
    float fi = float(i);
    float s = .05 + fi * .052 * (1. + .1 * u_bass);
    float ang = (floor(u_beatCount + fi * .5) * .3926991 + u_mtime * .1) * (mod(fi, 2.) * 2. - 1.);
    vec2 q = abs(rot(ang) * p);
    float d = abs(max(q.x, q.y) - s);
    float hit = step(abs(mod(u_beatCount, 9.) - fi), .5);
    col += pal(hit * .5) * (1. - smoothstep(.0015 + .003 * hit * u_kick, .0015 + .003 * hit * u_kick + fw, d)) * (.45 + 1.2 * hit * bpulse(3.));
  }
  return col;
}`},
// ------------------------------------------------------------------ TERRAIN (wireframe flyover)
{ name: 'TERRAIN', style: 'graphic', orient: true, energy: .6, cost: 1, prim: 1.1, sec: .5, xf: [8, 0, 2, 0, 0, 0, 0], fb: .25, zoom: 1.0, src: `
vec3 gen(vec2 p){
  float hor = .12;
  float y = hor - p.y;
  if(y <= .005) return vec3(0.);
  float z = .3 / y;
  vec2 w = vec2(p.x * z, z + u_mtime * 3.);
  float h = (fbm(w * .35) - .5) * 2.2 * (1. + u_bass * .6);
  vec2 g = vec2(w.x, w.y + h * 1.2);
  vec2 fw = fwidth(g);
  vec2 gd = abs(fract(g - .5) - .5) / max(fw, vec2(1e-4));
  float line = 1. - min(min(gd.x, gd.y), 1.);
  float fade = exp(-z * .07);
  float peak = smoothstep(.2, .8, h);
  return pal(peak * .5) * line * fade * (.6 + .8 * u_kick * exp(-z * .2) + .5 * peak);
}`},
// ------------------------------------------------------------------ VORTEX (particle spiral)
{ name: 'VORTEX', style: 'graphic', energy: .7, cost: 1, prim: .9, sec: 1.2, xf: [8, 1, 0, 0, 0, 0, 0], fb: .55, zoom: .995, src: `
vec3 gen(vec2 p){
  float r = length(p), a = atan(p.y, p.x);
  vec3 col = vec3(0.);
  for(int L = 0; L < 3; L++){
    float fl = float(L);
    float N = 60. + fl * 40.;
    float sa = fract((a + log(r + .02) * (1.2 + fl * .3) + u_mtime * (.3 + fl * .1)) / TAU) * N;
    float id = floor(sa), fa = fract(sa) - .5;
    float h = hash11(id + fl * 31.);
    float rr = fract(h * 7. - u_mtime * (.2 + h * .2));
    float ps = .4 * rr * rr + .02;
    float d = length(vec2(fa * TAU * r / N, r - ps));
    col += pal(h * .5 + fl * .2) * (1. - smoothstep(.0, .004 + .004 * u_kick, d)) * (.5 + 1.5 * rr);
  }
  col += pal(.5) * exp(-r * 30.) * (.3 + u_bass);
  return col;
}`},
// ------------------------------------------------------------------ TORUS (orbiting-lines torus)
{ name: 'TORUS', style: 'graphic', energy: .5, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 1, 0, 0, 0, 0, 0], fb: .4, zoom: 1.004, src: `
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float t = u_mtime * .25;
  float tilt = .35 + .25 * sin(t * .5);
  float fw = fwidth(p.x) * 1.5;
  for(int i = 0; i < 18; i++){
    float fi = float(i);
    float an = fi / 18. * PI + t;
    vec2 c = vec2(cos(an), 0.) * .22;
    vec2 ax = vec2(abs(sin(an)) * .1 + .015, .1 * (1. + .2 * u_bass));
    vec2 q = rot(.0) * (p - c * vec2(1., tilt));
    float e = (length(q / ax) - 1.) * min(ax.x, ax.y);
    float front = step(0., sin(an));
    col += pal(fi / 18. * .5 + front * .5) * (1. - smoothstep(.0015, .0015 + fw, abs(e))) * (.35 + .65 * front) * (.6 + .8 * bpulse(2.) * step(mod(u_beatCount * 3., 18.), fi + .5) + .3 * u_mid);
  }
  return col;
}`},
// ------------------------------------------------------------------ SHARDS (voronoi crystal facets)
{ name: 'SHARDS', style: 'graphic', energy: .65, cost: 2, prim: 1.0, sec: .6, xf: [8, 2, 1, 1, 1, 0, 0], fb: .3, zoom: 1.0, src: `
vec3 gen(vec2 p){
  float bstep = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  vec2 pr = rot(u_tryMotion * (u_mtime * .08 + bstep * TAU / 32.)) * p / (1. + u_tryMotion * .08 * u_kick * bpulse(3.));   // try=motion: turns, snaps each beat, punches on the kick
  vec2 x = pr * (3.5 + u_bass * .5) + vec2(0., u_mtime * .1);
  vec2 n = floor(x), f = fract(x);
  float md = 8., md2 = 8.; vec2 mg = vec2(0.);
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 g = vec2(float(i), float(j));
    vec2 o = hash22(n + g);
    o = .5 + .4 * sin(u_mtime * (.3 + u_tryMotion * .6 * u_energy) + TAU * o);   // try=motion: the cells drift faster when the music is fuller
    float d = length(g + o - f);
    if(d < md){ md2 = md; md = d; mg = g; } else if(d < md2) md2 = d;
  }
  float edge = md2 - md;
  vec2 id = n + mg;
  float h = hash21(id);
  float crack = u_snare * step(.6, hash21(id + floor(u_time * 8.)));
  float lit = step(.78 - .2 * u_energy, hash21(id + floor(u_beatCount)));
  float facet = .5 + .5 * dot(normalize(f - mg - .5 + 1e-3), normalize(vec2(cos(h * TAU), sin(h * TAU))));
  vec3 col = pal(h * .5) * facet * lit * (.25 + .8 * bpulse(3.)) * smoothstep(.02, .05, edge);
  col += pal(.5) * (1. - smoothstep(.0, .02 + fwidth(edge), edge)) * (.35 + u_mid + crack * 2.);
  return col;
}`},
// ------------------------------------------------------------------ PILLARS (raymarched hall of pillars)
{ name: 'PILLARS', style: 'graphic', energy: .7, cost: 3, prim: 1.0, sec: 0, xf: [8, 1, 1, 0, 0, 0, 0], fb: .35, zoom: 1.006, src: `
float pmap(vec3 p){
  vec2 c = mod(p.xz + 2., 4.) - 2.;
  float pil = length(max(abs(c) - vec2(.35), 0.)) - .05;
  return min(pil, min(p.y + 1.5, 3. - p.y));
}
vec3 gen(vec2 p){
  vec3 ro = vec3(sin(u_mtime * .1) * .8, 0., u_mtime * 2.);
  vec3 rd = normalize(vec3(p, 1.1));
  rd.xz *= rot(sin(u_mtime * .07) * .5);
  float d = 0.; vec3 glow = vec3(0.);
  for(int i = 0; i < 56; i++){
    vec3 q = ro + rd * d;
    float h = pmap(q);
    float bandY = abs(fract(q.y * .5 - (u_beatCount + u_beat) * .25) - .5);
    glow += pal(.0) * exp(-h * 10.) * .012 * (1. + 3. * step(bandY, .03));
    if(h < .002 || d > 40.) break;
    d += h * .9;
  }
  vec3 q = ro + rd * d;
  vec2 c = mod(q.xz + 2., 4.) - 2.;
  float edge = smoothstep(.3, .34, max(abs(c.x), abs(c.y)));
  float ring = 1. - smoothstep(.0, .04, abs(fract(q.y - (u_beatCount + u_beat) * .5) - .5) - .45);
  float floorLine = (q.y < -1.49) ? (1. - smoothstep(.0, .05, min(abs(c.x), abs(c.y)))) : 0.;
  vec3 col = pal(.5) * (edge * .6 + ring * (.6 + u_kick)) * step(-1.49, q.y) * step(q.y, 2.99) + pal(.0) * floorLine * .8;
  col *= exp(-d * .08);
  return col + glow * (.5 + u_bass);
}`},
// ------------------------------------------------------------------ RIBBONS (flowing neon ribbons)
{ name: 'RIBBONS', style: 'graphic', energy: .5, cost: 1, prim: 1.0, sec: 1.1, xf: [8, 1, 2, 0, 0, 1, 0], fb: .45, zoom: 1.003, src: `
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float fw = fwidth(p.y) * 1.5;
  for(int i = 0; i < 6; i++){
    float fi = float(i);
    float ph = u_mtime * (.4 + fi * .07) + fi * 1.7;
    float y = sin(p.x * (2. + fi * .4) + ph) * (.12 + .05 * sin(ph * .3)) + (fi - 2.5) * .06 * (1. + .5 * sin(u_mtime * .2));
    float th = .006 + .02 * (.5 + .5 * sin(p.x * 3. + ph * 1.3)) * (1. + u_bass);
    float d = abs(p.y - y);
    float e1 = 1. - smoothstep(.0015, .0015 + fw, abs(d - th));
    float body = (1. - smoothstep(th - fw, th, d)) * .12;
    col += pal(fi * .1 + step(3., fi) * .5) * (e1 + body) * (.5 + .7 * u_mid + .6 * bpulse(3.) * step(abs(mod(u_beatCount, 6.) - fi), .5));
  }
  return col;
}`}

];

// Flavor weights (psytrance / techno / peak-hybrid) used by the director.
(function(){
  const F = {
    TUNNEL: [.7, .6, 1], FRACTAL: [1.5, 0, .3], GRID: [.2, .8, .4], FLUID: [1.2, 0, .3], WARP: [.5, .3, 1.5], CELLS: [.6, .5, .4],
    PLASMA: [1, 0, .2], AEIOU: [.8, .8, .8], CUBEFIELD: [.3, .5, 1.5], LASERS: [.3, 1.3, 1], SPECTRUM: [.5, .5, .5], RIDGES: [.4, .8, .4],
    HEX: [.8, .5, .4], STRIPES: [.1, 1.4, .4], SQUARES: [.6, 1.2, .6], RINGS: [.5, 1, .5], TILES: [.1, 1.2, .4],
    MANDALA: [1.6, 0, .2], METATRON: [1.5, .1, .3], YANTRA: [1.4, 0, .2], DMT: [1.5, 0, .8],
    FLOWER: [1.4, 0, .3], ZOOMFRACTAL: [1.4, 0, .6], POLYHEDRA: [1.2, .3, .8], RINGMANDALA: [1.4, 0, .2],
    LINETUNNEL: [.2, 1.4, .5], LASERFAN: [.2, 1.3, 1], SCANLINES: [0, 1.3, .3], BARGRID: [0, 1.1, .3], RADAR: [.3, 1, .2],
    CONSQUARES: [.4, 1.3, .4], TERRAIN: [.8, .8, .8], VORTEX: [.8, .5, 1], TORUS: [.8, .6, .6], SHARDS: [.6, .6, .8],
    PILLARS: [.4, .8, 1], RIBBONS: [.9, .5, .6]
  };
  AEIOU.GENS.forEach(g => { const w = F[g.name] || [.5, .5, .5]; g.flv = { psy: w[0], techno: w[1], peak: w[2] }; });
})();
