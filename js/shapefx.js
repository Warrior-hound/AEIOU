// aeiou visualizer - SHAPE-AWARE EFFECTS ENGINE for projection mapping
// Each effect (js/shapefx_lib.js) is a small GLSL body evaluated in the shape's own spaces:
//   C/UV   aspect-correct centred coords (quad homography, or pole-centred for polygons)
//   TRX    perimeter / along-strip track coordinate, ACR across-band, SEGI/NSEG segments
//   Q/E/SD distance-to-edge field (Q = 0 at the outline -> 1 at the pole of inaccessibility)
//   WP/WS  world position (m) and room-perimeter coordinate, for travelling effects
// The director (controller only) scores effects per shape (class fit x smart music match x flavor x
// variety), coordinates palettes / groups / unified moments, and its state rides along in st.map.sfx
// so output windows render exactly the same thing.
window.AEIOU = window.AEIOU || {};

(function(){
const A = AEIOU;
const MAXV = 48;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

const PRELUDE = `#version 300 es
precision highp float;
uniform vec2 u_pts[${MAXV}]; uniform int u_n; uniform vec2 u_hole[${MAXV}]; uniform int u_nh;
uniform vec4 u_bbox; uniform vec2 u_pole; uniform float u_perim; uniform float u_inset;
uniform int u_quad; uniform mat3 u_qinv;
uniform vec2 u_origin; uniform vec2 u_rsize; uniform vec3 u_wc[4]; uniform vec3 u_wo; uniform vec3 u_wu; uniform float u_sOff; uniform float u_sDir;
uniform float u_asp; uniform float u_cpx; uniform float u_bw; uniform int u_edge;
uniform float u_time; uniform float u_bp; uniform float u_beat;
uniform float u_kick; uniform float u_snare; uniform float u_hat; uniform float u_bass; uniform float u_acid; uniform float u_build; uniform float u_drop; uniform float u_energy;
uniform float u_punch; uniform float u_body; uniform float u_hit; uniform float u_air; uniform float u_warp; uniform float u_rise;
uniform float u_seed; uniform float u_var; uniform float u_dir;
uniform vec3 u_c1; uniform vec3 u_c2; uniform vec3 u_ca; uniform float u_white;
uniform float u_amt; uniform float u_alpha; uniform float u_ember;
uniform int u_xmode; uniform float u_xt; uniform float u_xinv;
uniform float u_ord; uniform float u_N; uniform float u_gi; uniform float u_gn;
uniform vec3 u_sc; uniform float u_ss; uniform float u_rperim; uniform vec3 u_focus; uniform float u_fs; uniform float u_t0; uniform vec4 u_tv; uniform float u_hitc;
uniform sampler2D u_fft; uniform sampler2D u_tex; uniform float u_texOk;
uniform vec2 u_samp[32]; uniform vec2 u_vp; uniform vec4 u_link; uniform float u_xdur; uniform float u_sz;
uniform sampler2D u_room; uniform sampler2D u_gen; uniform float u_genOk; uniform vec2 u_tsize;
uniform vec4 u_mon; uniform vec4 u_mon2;   // monster face: (mode, gazeX, gazeY, expression), (ignite, roar, blink, side)
out vec4 o;
#define TAU 6.28318530718
#define PI 3.14159265359
vec2 P; vec2 UV; vec2 C; vec2 HW; vec3 WP; vec3 GLOW;
float SD, E, COV, Q, R, ANG, DV, AAc, LW, TRX, ACR, TRS, TRL, NSEG, SEGI, SEGT, WS, INS;
float kk, bb, sn, hh, ac, bu, dr, en, bp, bt, T, SEED, VAR, DIR;
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 h22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float n1(float x){ float i = floor(x), f = fract(x); return mix(h11(i), h11(i + 1.), f * f * (3. - 2. * f)); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i = 0; i < 4; i++){ s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + vec2(1.7, 9.2); a *= .5; } return s; }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec3 pal(float t){ return mix(u_c1, u_c2, .5 + .5 * cos(TAU * t)); }
float pls(float k){ return exp(-bt * k); }
// anti-aliased line / fill in C units (AAc = one pixel in C units)
float ln(float d, float w){ return 1. - smoothstep(w - AAc, w + AAc, abs(d)); }
float fl(float sd){ return 1. - smoothstep(-AAc, AAc, sd); }
float lnw(float d, float w, float aa){ return 1. - smoothstep(w - aa, w + aa, abs(d)); }
float sdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
vec3 vor(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.; vec2 id = vec2(0.);
  for(int y = -1; y <= 1; y++) for(int x = -1; x <= 1; x++){ vec2 g = vec2(x, y), r = g + .5 + .4 * sin(T * .5 + TAU * h22(i + g)) - f; float d = dot(r, r);
    if(d < d1){ d2 = d1; d1 = d; id = i + g; } else if(d < d2) d2 = d; }
  return vec3(sqrt(d1), sqrt(d2), h21(id)); }
float fftAt(float x){ return texture(u_fft, vec2(clamp(x, 0., 1.), .5)).r; }
// spectrum level with a synthetic fallback when no analyser data is present (demo beat / silent fft)
float specAt(float x){
  float s = fftAt(.02) + fftAt(.1) + fftAt(.3);
  float f = fftAt(pow(x, 1.6) * .7);
  float syn = clamp(.25 + .55 * (x < .25 ? bb + kk * .5 : x < .6 ? .5 * sn + .4 * en : hh) * (.6 + .4 * n1(x * 9. + T * 3.)), 0., 1.);
  return mix(syn, f, smoothstep(.02, .15, s));
}
// edge effects: intensity along the track -> the band body (strips / frames) or a crisp outline (panels)
vec3 tube(vec3 c, float I){
  I = max(I, 0.);
  vec3 h = mix(c, vec3(1.), .22 * smoothstep(1., 2.4, I));
  if(u_edge == 1){
    float pr = mix(1., .55, smoothstep(.3, 1., ACR));
    GLOW += h * I * exp(-max(SD, 0.) / (u_bw * 2.5)) * .45 * (1. - COV);
    return h * I * pr;
  }
  float l = 1. - smoothstep(u_bw * .8, u_bw * .8 + 1.2, E);
  float g = exp(-E / (u_bw * 3.5)) * .4;
  GLOW += h * I * (l + g) * (1. - COV);
  return h * I * (l + g);
}
// travelling effects: shape-level activation -> lit band (edges) or inner-glow panel (fills)
vec3 lightUp(vec3 c, float a){
  a = max(a, 0.);
  if(u_edge == 1) return tube(c, a * 1.2);
  float rim = 1. - smoothstep(u_bw, u_bw + 1.2, E);
  GLOW += c * a * exp(-max(SD, 0.) / (u_bw * 3.)) * .3 * (1. - COV);
  return c * a * (.16 + .75 * exp(-E / max(u_inset * .45, 1.)) + .8 * rim);
}
vec4 texS(vec2 uv){ return texture(u_tex, uv); }
// ---- SHAPE-AS-OBJECT helpers: the outline itself as a movable, scalable, copyable object (px space)
float sdPoly(vec2 p){
  float d = 1e9, s = 1.;
  for(int i = 0; i < ${MAXV}; i++){
    if(i >= u_n) break;
    int j = (i + 1 == u_n) ? 0 : i + 1;
    vec2 a = u_pts[i], b = u_pts[j], pa = p - a, ba = b - a;
    d = min(d, length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.)));
    if((a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) s = -s;
  }
  float r = s * d;
  if(u_nh > 2){
    float dh = 1e9, sh = 1.;
    for(int i = 0; i < ${MAXV}; i++){
      if(i >= u_nh) break;
      int j = (i + 1 == u_nh) ? 0 : i + 1;
      vec2 a = u_hole[i], b = u_hole[j], pa = p - a, ba = b - a;
      dh = min(dh, length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.)));
      if((a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) sh = -sh;
    }
    r = max(r, -sh * dh);
  }
  return r;
}
// copy of the outline with its pole moved to c, scaled by s, rotated by a
float sdCopy(vec2 c, float s, float a){ return sdPoly(u_pole + rot(a) * ((P - c) / s)) * s; }
float neon(float sd, float w){ return (1. - smoothstep(w * .5, w * .5 + 1.2, abs(sd))) + exp(-abs(sd) / (w * 2.5)) * .3; }
float silh(float sd){ return 1. - smoothstep(-1., 1., sd); }
// colour that is valid everywhere (inside the object and on the surrounding wall)
vec3 everywhere(vec3 v){ GLOW += v * (1. - COV); return v; }
`;

const MAIN = `
void poly(vec2 p, bool hole, out float d, out float inside, out float per, out float ei, out float et, out float dv){
  int n = hole ? u_nh : u_n;
  d = 1e9; inside = 0.; per = 0.; ei = 0.; et = 0.; dv = 1e9;
  float acc = 0.;
  for(int i = 0; i < ${MAXV}; i++){
    if(i >= n) break;
    int j = (i + 1 == n) ? 0 : i + 1;
    vec2 a = hole ? u_hole[i] : u_pts[i];
    vec2 b = hole ? u_hole[j] : u_pts[j];
    vec2 pa = p - a, ba = b - a;
    float L = length(ba);
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.);
    float dd = length(pa - ba * h);
    if(dd < d){ d = dd; per = acc + h * L; ei = float(i); et = h; }
    dv = min(dv, length(pa));
    if((a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = 1. - inside;
    acc += L;
  }
}
float xmask(out float seam){
  float t = u_xt, f = 0.; seam = 0.;
  bool inv = u_xinv > .5;
  if(u_xmode == 0 || u_xmode == 6){ return inv ? 1. - t : t; }
  if(u_xmode == 7){   // implode to the centre, flash, bloom out (content warped in main)
    float sc = inv ? 1. - 2. * t : 2. * t - 1.;
    seam = exp(-length(C) * 3.) * exp(-abs(t - .5) * 14.) * 2.;
    return sc <= 0. ? 0. : 1. - smoothstep(.85, 1., max(abs(C.x) / HW.x, abs(C.y) / HW.y));
  }
  if(u_xmode == 8){   // scanline wipe: every row flips at its own moment, with a bright scan line
    float rows = 14. + 10. * floor(u_seed * 2.);
    float row = floor(UV.y * rows);
    float x = t * 1.6 - h11(row + u_seed * 13.) * .45 - clamp(UV.x, 0., 1.) * .15;
    seam = exp(-abs(x) * 35.) * 1.4;
    float m = smoothstep(0., .02, x);
    return inv ? 1. - m : m;
  }
  if(u_xmode == 9){   // shatter-swap: voronoi shards swap one by one with glowing cracks
    vec3 v = vor(C * 1.7 + u_seed * 9.);
    float x = t * 1.3 - v.z * .3 - (1. - Q) * .0;
    float m = smoothstep(0., .03, x - .0);
    seam = (1. - smoothstep(0., .06, v.y - v.x)) * (1. - abs(2. * t - 1.)) * 1.3 + exp(-abs(x) * 25.) * .6;
    return inv ? 1. - m : m;
  }
  if(u_xmode == 10){  // morph through the outline: old fill collapses into the border, new one grows from it
    float lim = inv ? 1. - 2. * t : 2. * t - 1.;
    seam = exp(-E / (u_bw * 2.)) * (1. - abs(2. * t - 1.)) * 1.6;
    return lim <= 0. ? 0. : 1. - smoothstep(lim - .04, lim, Q);
  }
  if(u_xmode == 11){  // iris
    float rn = length(C) / length(HW);
    float x = t * 1.15 - rn;
    seam = exp(-abs(x) * 30.) * 1.2;
    float m = smoothstep(0., .03, x);
    return inv ? 1. - m : m;
  }
  if(u_xmode == 12){  // drop: hard hit, blackout stutter on the off-beat 8th, hit again
    float tb = t * u_xdur;
    float m = 1. - step(.5, tb) * step(tb, .75);
    return inv ? 0. : m;
  }
  if(u_xmode == 13){  // domino: world-direction wipe (staggered across shapes in room order by the director)
    float x = t * 1.2 - clamp((WS - u_ss) / max(u_sz, .05) + .5, 0., 1.);
    seam = exp(-abs(x) * 25.);
    float m = smoothstep(0., .05, x);
    return inv ? 1. - m : m;
  }
  if(u_xmode == 1) f = 1. - Q;
  else if(u_xmode == 2) f = Q;
  else if(u_xmode == 3){ vec2 dd = u_dir > 0. ? vec2(1., 0.) : vec2(0., 1.); f = dot(clamp(UV, 0., 1.), dd); }
  else if(u_xmode == 4) f = vn(C * 2.2 + u_seed * 17.);
  else f = TRX;
  float x = t * 1.25 - f;
  float m = smoothstep(0., .25, x);
  seam = exp(-abs(x - .12) * 22.) * (1. - abs(2. * t - 1.));
  return u_xinv > .5 ? 1. - m : m;
}
vec3 effect();
void main(){
  P = gl_FragCoord.xy - u_origin;
  float dO, inO, perO, eiO, etO, dvO;
  poly(P, false, dO, inO, perO, eiO, etO, dvO);
  float dH = 1e9, inH = 0., perH = 0., eiH = 0., etH = 0., dvH = 1e9;
  if(u_nh > 2) poly(P, true, dH, inH, perH, eiH, etH, dvH);
  INS = inO * (1. - inH);
  E = min(dO, dH); SD = INS > .5 ? -E : E;
  COV = 1. - smoothstep(-.6, .6, SD);
  DV = min(dvO, dvH);
  if(u_quad == 1){ vec3 q = u_qinv * vec3(P, 1.); UV = q.xy / q.z; HW = u_asp > 1. ? vec2(u_asp, 1.) : vec2(1., 1. / u_asp); C = (UV - .5) * 2. * HW; }
  else { UV = (P - u_bbox.xy) / max(u_bbox.zw - u_bbox.xy, vec2(1.)); C = (P - u_pole) / max(u_cpx, 1.); HW = (u_bbox.zw - u_bbox.xy) * .5 / max(u_cpx, 1.); }
  AAc = max(length(fwidth(C)) * .7, 1e-4);
  LW = u_bw / max(u_cpx, 1.);
  R = length(C); ANG = atan(C.y, C.x);
  Q = clamp(E / max(u_inset, 1.), 0., 1.) * INS;
  ACR = 1. - Q;
  if(u_nh > 2){ TRX = perO / max(u_perim, 1.); TRS = ACR; TRL = u_perim; NSEG = float(u_n); SEGI = eiO; SEGT = etO; }
  else if(u_edge == 1 && u_quad == 1){
    bool hz = u_asp >= 1.; float ln_ = max(u_asp, 1. / u_asp);
    TRX = clamp(hz ? UV.x : UV.y, 0., 1.); TRS = (hz ? UV.y : UV.x) * 2. - 1.; TRL = u_perim * .5 * ln_ / (ln_ + 1.);
    NSEG = clamp(floor(ln_ * .5), 3., 12.); SEGI = floor(TRX * NSEG); SEGT = fract(TRX * NSEG);
  } else { TRX = perO / max(u_perim, 1.); TRS = ACR; TRL = u_perim; NSEG = float(u_n); SEGI = eiO; SEGT = etO; }
  vec2 cc = vec2(P.x / u_rsize.x, 1. - P.y / u_rsize.y);
  WP = mix(mix(u_wc[0], u_wc[1], cc.x), mix(u_wc[3], u_wc[2], cc.x), cc.y);
  WS = u_sOff + u_sDir * dot(WP - u_wo, u_wu);
  kk = u_punch; bb = u_body; sn = u_hit; hh = u_air; ac = u_warp; bu = u_rise; dr = u_drop; en = u_energy;
  bp = u_bp; bt = u_beat; T = u_time; SEED = u_seed; VAR = u_var; DIR = u_dir;
  GLOW = vec3(0.);
  float seam;
  if(u_xmode == 7 && u_xt < .999){   // implode / bloom: warp the effect's own coordinates
    float sc = max(u_xinv > .5 ? 1. - 2. * u_xt : 2. * u_xt - 1., .03);
    C /= sc; UV = (UV - .5) / sc + .5; R = length(C); ANG = atan(C.y, C.x);
  }
  float m = xmask(seam);
  if(u_xmode == 7) seam = exp(-length(C) * .5) * exp(-abs(u_xt - .5) * 14.) * 2.;
  vec3 col = vec3(0.);
  if(m > .001) col = effect() * COV + GLOW;
  col *= m;
  if(u_xinv < .5) col += u_ca * seam * .55 * COV * step(.001, u_xt) * step(u_xt, .999);
  if(u_xmode == 6 && u_xinv > .5 && u_xt < .999){   // echo-out: the old look leaves as outline ripples onto the wall
    for(int k = 0; k < 3; k++){
      float f = fract(u_xt * 1.2 + float(k) / 3.);
      col += pal(float(k) * .3) * neon(sdCopy(u_pole, 1. + f * .7, 0.), u_bw) * (1. - f) * (1. - u_xt) * .9;
    }
  }
  col += vec3(u_white) * COV;
  col += u_c1 * u_ember * (1. - smoothstep(u_bw, u_bw + 1.5, E));
  o = vec4(max(col, 0.) * u_amt, COV * u_alpha);
}`;

// ------------------------------------------------------------------ library + programs
const LIB = [];
let gl = null, Rr = null, ext = null, progs = [], compiledAt = 0;
const SUITS_ALIAS = { EDGE: ['STRIP', 'FRAME'], PANEL: ['PANEL_TALL', 'PANEL_WIDE', 'SQUARE'], ALL: ['STRIP', 'FRAME', 'PANEL_TALL', 'PANEL_WIDE', 'SQUARE', 'ROUND', 'IRREGULAR', 'LARGE', 'ACCENT'],
  FILLS: ['PANEL_TALL', 'PANEL_WIDE', 'SQUARE', 'ROUND', 'IRREGULAR', 'LARGE', 'ACCENT'] };
function parseSuits(str){
  const o = {};
  String(str).split(/\s+/).filter(Boolean).forEach(tok => {
    const [k, w] = tok.split(':'); const v = w === undefined ? 1 : +w;
    (SUITS_ALIAS[k] || [k]).forEach(c => { o[c] = v; });
  });
  return o;
}
// register: id, category, suits, [psy, techno], energy, 8-axis profile, cost (1..3), GLSL body, options
function def(id, cat, suits, fl, en, prof, cost, glsl, opt){
  opt = opt || {};
  LIB.push(Object.assign({ id, cat, suits: parseSuits(suits), fl, en, prof, cost, glsl,
    route: Object.assign({ punch: 'kick', body: 'bass', hit: 'snare', air: 'hat', warp: 'acid', rise: 'build' }, opt.route || {}),
    kinds: opt.kinds ? opt.kinds.split(' ') : null }, opt));
}
function compileAll(){
  ext = gl.getExtension('KHR_parallel_shader_compile');
  progs = LIB.map(e => {
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, PRELUDE + (e.helpers || '') + '\nvec3 effect(){\n' + e.glsl + '\n}\n' + MAIN);
    gl.compileShader(fs);
    const p = gl.createProgram(); gl.attachShader(p, Rr.vs); gl.attachShader(p, fs); gl.linkProgram(p);
    return { p, fs, st: 'pending', u: {}, name: 'sfx:' + e.id };
  });
  compiledAt = performance.now();
}
function progOk(i){
  const P = progs[i]; if(!P) return false;
  if(P.st === 'ok') return true; if(P.st === 'fail') return false;
  if(ext && !gl.getProgramParameter(P.p, ext.COMPLETION_STATUS_KHR)) return false;
  if(gl.getProgramParameter(P.p, gl.LINK_STATUS)) P.st = 'ok';
  else { P.st = 'fail'; const msg = 'Shape effect "' + LIB[i].id + '" failed: ' + (gl.getShaderInfoLog(P.fs) || '') + (gl.getProgramInfoLog(P.p) || ''); console.error(msg); if(Rr.errors) Rr.errors.push(msg); }
  return P.st === 'ok';
}
const U = (P, n) => { let l = P.u[n]; if(l === undefined) l = P.u[n] = gl.getUniformLocation(P.p, n); return l; };

// ------------------------------------------------------------------ palettes (one shared palette per moment: 2 colours + accent)
const PALS = [
  { n: 'UV/LIME', c1: [.45, .04, 1], c2: [.05, .32, 1], ca: [.62, 1, 0], fl: [1, .3], prof: [.7, .6, .4, .7, .4, .8, .5, .8] },
  { n: 'MAGENTA/CYAN', c1: [1, 0, .62], c2: [0, .72, 1], ca: [1, .85, .15], fl: [1, 1], prof: [.7, .8, .3, .5, .5, .4, .3, .3] },
  { n: 'TOXIC', c1: [.25, 1, .08], c2: [.5, 0, .95], ca: [1, 0, .5], fl: [1, .3], prof: [.6, .4, .6, .7, .4, .8, .8, .9] },
  { n: 'SUNSET', c1: [1, .28, 0], c2: [1, 0, .42], ca: [1, .82, .1], fl: [1, .5], prof: [.5, .8, .2, .5, .4, .3, .1, .6] },
  { n: 'OCEAN', c1: [0, .42, 1], c2: [0, 1, .72], ca: [.9, .15, 1], fl: [1, .7], prof: [.4, .6, .2, .4, .4, .3, .4, .7] },
  { n: 'GOLD/VIOLET', c1: [1, .58, 0], c2: [.55, 0, 1], ca: [0, .9, 1], fl: [1, .5], prof: [.5, .7, .3, .5, .4, .4, .3, .6] },
  { n: 'BLACKLIGHT', c1: [.36, 0, 1], c2: [1, 0, .8], ca: [0, 1, .88], fl: [1, .4], prof: [.7, .6, .3, .7, .4, .7, .4, .8] },
  { n: 'ACID', c1: [.68, 1, 0], c2: [1, .85, 0], ca: [1, 0, .6], fl: [.8, .8], prof: [.7, .7, .5, .6, .5, 1, .4, .6] },
  { n: 'RED', c1: [1, .03, .02], c2: [1, .28, 0], ca: [1, .62, .05], fl: [.3, 1], prof: [.8, .3, .8, .4, .8, .3, .9, 0] },
  { n: 'ICE', c1: [.08, .38, 1], c2: [0, .8, 1], ca: [.62, .2, 1], fl: [.3, 1], prof: [.5, .5, .3, .3, .7, .2, .5, 0] },
  { n: 'RED/AMBER', c1: [1, .04, .04], c2: [1, 0, .3], ca: [1, .7, .08], fl: [.1, 1], prof: [.7, .6, .5, .3, .8, .2, .6, 0] },
  { n: 'AMBER', c1: [1, .42, 0], c2: [1, .68, .08], ca: [0, .6, 1], fl: [.3, 1], prof: [.6, .5, .6, .4, .7, .3, .6, .1] },
  { n: 'CYAN/MAGENTA', c1: [0, .85, 1], c2: [.15, .3, 1], ca: [1, .1, .5], fl: [.4, 1], prof: [.6, .7, .3, .3, .8, .2, .4, .1] }
];

// ------------------------------------------------------------------ director (controller)
const SD = {
  asg: {}, hist: {}, pal: 1, palPrev: 1, palT0: -99, mode: 'free', modeUntil: -1, phaseFl: '', lastBeat: -1, lastRot: 0, lastTravel: -999,
  travel: null, focus: null, hitc: 0, snPrev: 0, preview: {}, out: null, show: '', after: null, unified: null, ver: 0, lastX: [], gSeen: {}, lastXName: ''
};
const fiOf = fl => fl === 'psy' ? 0 : fl === 'techno' ? 1 : -1;
function flW(e, fl){ const i = fiOf(fl); return i < 0 ? Math.max(e.fl[0], e.fl[1]) * .85 + .15 * Math.min(e.fl[0], e.fl[1]) : e.fl[i]; }
function usable(i, cx){
  const e = LIB[i];
  if(!progOk(i)) return false;
  if(e.tex && !(A.TEX && A.TEX.count && A.TEX.count(cx.show) > 0)) return false;
  return true;
}
// Studio content types -> effect locks ("pattern window" shows the pattern world through the shape)
const CONTENT_LOCK = { pattern: 'patternwindow', 'pattern+edge': 'patternedge', drawing: 'drawhost' };
function lockOf(s){ return (s && s.content && CONTENT_LOCK[s.content]) || (s && s.fxLock) || null; }
// ---- independent pattern sources for window shapes: contrasting generators across neighbouring windows, under a budget
const WIN_MAX = 8, WIN_HEAVY = 3;
function genList(){
  if(!A.GENS) return [];
  return A.GENS.map((g, i) => ({ g, i })).filter(x => !x.g.text && !x.g.world && !x.g.tex && (!Rr || !Rr.genOk || Rr.genOk(x.i)));
}
function pickWindowGen(info, prev){
  const L = genList(); if(!L.length) return null;
  if(info.winGen >= 0 && A.GENS && A.GENS[info.winGen]) return { g: info.winGen, heavy: 0, seed: +Math.random().toFixed(3), xf: 0, xn: 6, ph: 0, dir: 1, locked: 1 };
  const nbG = {}, nbPh = {}; let heavy = 0, total = 0;
  for(const id in SD.asg){
    const w = SD.asg[id].wg; if(!w || id === info.id) continue;
    total++; if(w.heavy) heavy++;
    const o = SD.info && SD.info[id];
    if(info.nb.indexOf(id) >= 0 || (o && o.group === info.group)){ nbG[w.g] = 1; nbPh[w.ph] = 1; }
  }
  if(total >= WIN_MAX) return null;                       // budget: further windows look into the shared world
  const fl = (SD.lastSt && SD.lastSt.flavor) || 'peak', sm = A.SMART;
  const cands = L.map(x => {
    const cost = x.g.cost || 1;
    let s = (sm && sm.GEN && sm.GEN[x.g.name] ? 1.2 * sm.score(sm.GEN[x.g.name]) : 0) + Math.random() * .7;
    if(nbG[x.i]) s -= 3; if(prev && prev.g === x.i) s -= 4;
    if(cost >= 3 && heavy >= WIN_HEAVY) s = -Infinity;
    if(x.g.style && fl !== 'peak' && x.g.style !== fl && x.g.style !== 'both') s -= .7;
    return { i: x.i, s, cost };
  });
  const pk = samplePick(cands, .4); if(!pk) return null;
  const phs = [0, .25, .5, .75].filter(p => !nbPh[p]);
  return { g: pk.i, heavy: pk.cost >= 3 ? 1 : 0, seed: +Math.random().toFixed(3), xf: [0, 1, 2, 0, 1, 2][(Math.random() * 6) | 0], xn: [4, 5, 6, 8][(Math.random() * 4) | 0],
           ph: (phs.length ? phs : [0])[(Math.random() * (phs.length || 1)) | 0], dir: Math.random() < .5 ? 1 : -1 };
}
function scoreFx(i, info, cx){
  const e = LIB[i];
  if(e.manual) return -Infinity;                            // studio-only effects (pattern windows) are used through content locks
  if(!usable(i, cx)) return -Infinity;
  if(e.cat === 'travel' && !cx.travel) return -Infinity;
  if(e.cat !== 'travel' && cx.travel) return -Infinity;
  if(e.flood && !cx.allowFlood) return -Infinity;                              // particle floods only on rare drops
  const su = e.suits[info.cls] || 0; if(su <= 0) return -Infinity;
  let s = Math.log(su) * 1.2;
  if(e.kinds){ if(e.kinds.indexOf(info.kind) >= 0) s += 1.0; else if(e.kindOnly) return -Infinity; else s -= .8; }
  if(cx.smart && A.SMART) s += 1.1 * A.SMART.score(e.prof);
  s += .9 * Math.log(flW(e, cx.fl) + .05);
  s -= 1.7 * Math.abs(e.en - cx.en);
  if(cx.show === 'gathering'){ if(e.en > .62) s -= 2.5; if(e.gath) s += .5; }
  if(e.moment){ if(e.moment.indexOf(cx.moment || 'any') >= 0) s += 1.2; else if(e.momentOnly) return -Infinity; }
  const h = SD.hist[info.id] || [];
  const k = h.lastIndexOf(i); if(k >= 0) s -= k >= h.length - 3 ? 1.4 : .6;
  if(cx.used){ s -= .55 * (cx.used[i] || 0); }
  if(cx.nbUsed && cx.nbUsed[i]) s -= 1.6;
  if(cx.gpuHeavy && e.cost >= 3) s -= 1.2;
  // ---- DIVERSITY ENGINE: contrast in motion grammar, density and colour use
  if(cx.gCount){
    const cur = SD.asg[info.id], curG = cur ? LIB[cur.fx].g : null;
    const relax = cx.relax || 0;
    if(curG && e.g === curG && relax < 2) return -Infinity;                    // never the same grammar twice in a row on a shape
    if((cx.gCount[e.g] || 0) >= 2 && relax < 1) return -Infinity;             // at most 2 shapes per grammar at once
    const seen = SD.gSeen[e.g] === undefined ? -1e9 : SD.gSeen[e.g];
    s += Math.min(1.4, Math.max(0, (cx.b - seen) / 48));                      // prefer grammars that have been off-screen a while
    s -= .45 * (cx.gCount[e.g] || 0);
    if(cur){ const ce = LIB[cur.fx]; s += .6 * Math.abs(e.dens - ce.dens) + (e.colU !== ce.colU ? .25 : 0); }
    if(cx.nbG && cx.nbG[e.g]) s -= .9;                                         // neighbours: different grammar
    if(e.ext){ s -= 1.0; if((cx.extCount || 0) >= 2) return -Infinity; }      // wall patterns stay dominant: max 2 spill-over effects
    if(e.ext === 'region' && (cx.regionCount || 0) >= 1) return -Infinity;
  }
  return s;
}
// ---- grammar tagging (every effect: motion grammar, density, colour usage)
const GRAMMARS = ['fill-flow', 'edge-run', 'pulse', 'echo', 'depth', 'clone', 'morph', 'shatter', 'spin', 'connect', 'ghost', 'glitch', 'scan', 'drawing', 'composition', 'scene', 'travel'];
const GMAP = {
  'edge-run': 'comet multicomet laser dash dash2 pingpong rainbow fillup snake bounce doppler kickstep trace2 boomerang converge dna acidwiggle waveform bitblocks ruler drip flame plasmaedge sparkle shelfvu helix elevator column',
  pulse: 'segstep segrandom neon kickflash breathe heartbeat halfalt quarter metronome strobeseg morse stutter glowrim gradpivot standing cornerburst runlightning kicksolid breathglow checker vbars strobeblocks mosaic dotgrid paneseq',
  echo: 'ripple insidegrow outsidegrow radialpulse ripples dropripple pond cornerrings interference moire',
  depth: 'tunnel rectunnel concsq kaltunnel wormhole starfield portal hyperspace dooropen',
  'fill-flow': 'fluid voronoi plasma smoke fire caustics metaballs flowlines heatmap ribbons waves liquid rain dotrain godrays sparkfield',
  scene: 'underwater aurora space storm glassrain skyline doorcrack synthgrid synthsun planet corona',
  scan: 'scanlines swipe cornergrow laserbars laserfan sunburst crosshatch zoomgrid strata oscillo eqbars dancefloor radar clockface tableorbit billiard vinyl scanbar',
  glitch: 'glitch vhs bolt', shatter: 'shatter',
  composition: 'bauhaus opart schotter truchet girih phyllotaxis contours halftone mondrian albers rileywaves suprematist kandinsky vasarely lewittarcs linefield hexgrid kaleido fractal mandala spiral iris'
};
const G_OF = {}; for(const g in GMAP) GMAP[g].split(' ').forEach(id => { G_OF[id] = g; });
function tagLib(){
  LIB.forEach(e => {
    e.g = e.g || G_OF[e.id] || (e.cat === 'travel' ? 'travel' : e.cat === 'tex' ? 'fill-flow' : e.cat === 'edge' ? 'edge-run' : 'fill-flow');
    if(e.dens === undefined) e.dens = e.prof[3];
    if(!e.colU) e.colU = (/pal\(/.test(e.glsl) ? 'gradient' : 'flat') + (/u_ca/.test(e.glsl) ? '+accent' : '');
  });
}
// ---- transitions: distinct styles per event type, contrasting with the last ones used
// 0 fade 1 centre-out 2 edges-in 3 wipe 4 dissolve 5 perimeter sweep 6 echo-out 7 implode/bloom 8 scanline 9 shatter-swap
// 10 morph-through-outline 11 iris 12 drop blackout-hit 13 domino (room order)
const XNAMES = ['fade', 'centre-out', 'edges-in', 'wipe', 'dissolve', 'perimeter', 'echo-out', 'implode-bloom', 'scanline', 'shatter-swap', 'morph-outline', 'iris', 'blackout-hit', 'domino'];
const TRANS = { phrase: [6, 8, 4, 10, 11, 3, 13], change: [7, 9, 6, 8, 10], track: [13, 7, 4, 9], breakdown: [10, 4, 11], build: [8, 13, 3],
  small: [0, 5, 2, 1], travel: [13, 8, 6, 9], drop: [12], first: [0] };
function pickTrans(kind, st){
  const L = TRANS[kind] || TRANS.phrase;
  const c = L.filter(x => SD.lastX.indexOf(x) < 0);
  const xm = (c.length ? c : L)[(Math.random() * (c.length || L.length)) | 0];
  if(kind !== 'drop'){ SD.lastX.push(xm); if(SD.lastX.length > 2) SD.lastX.shift(); }
  const fl = st.flavor;
  let dur = kind === 'drop' ? 1 : kind === 'small' ? 2 : kind === 'breakdown' ? (fl === 'psy' ? 16 : 8) : kind === 'track' ? (fl === 'psy' ? 8 : 4)
    : fl === 'psy' ? 8 : fl === 'techno' ? 2 : 4;
  if(st.show === 'gathering' && kind !== 'drop') dur = Math.max(dur, 12);
  if(xm === 7 || xm === 9 || xm === 6) dur = Math.max(dur, 2);
  // beat lock: big changes start on the next downbeat, small ones on the next beat, drops now
  const bp = st.beatPos;
  const align = kind === 'drop' ? bp : kind === 'small' ? Math.ceil(bp - .02) : (bp % 4 < .1 ? bp - bp % 4 : Math.ceil(bp / 4) * 4);
  SD.lastXName = XNAMES[xm];
  SD.xCount = SD.xCount || {}; SD.xCount[XNAMES[xm]] = (SD.xCount[XNAMES[xm]] || 0) + 1;
  return { xm, dur, t0: align, stagger: xm === 13 ? .5 : 0 };
}
function samplePick(cands, T){
  cands = cands.filter(c => isFinite(c.s)).sort((a, b) => b.s - a.s).slice(0, 7);
  if(!cands.length) return null;
  const mx = cands[0].s, ws = cands.map(c => Math.exp((c.s - mx) / T));
  let r = Math.random() * ws.reduce((a, b) => a + b, 0);
  for(let j = 0; j < cands.length; j++){ r -= ws[j]; if(r <= 0) return cands[j]; }
  return cands[0];
}
function curEn(st, F){
  let en = clamp(.25 + .6 * (F.energy || .5) + (A.SMART ? .25 * (A.SMART.D.v[0] - .5) : 0), .05, 1);
  if(SD.mode === 'breakdown') en = .22; if(SD.mode === 'drop' || SD.mode === 'unified') en = Math.max(en, .82);
  if(st.show === 'gathering') en = Math.min(en, .4);
  return en;
}
function ctxFor(st, F, shapes, extra){
  return Object.assign({ fl: st.show === 'gathering' ? 'psy' : st.flavor, show: st.show, smart: !!(A.ctl && A.ctl.S && A.ctl.S.smart) && st.show !== 'gathering', en: curEn(st, F),
    gpuHeavy: !!(Rr && Rr.gpuMs && Rr.gpuMs > 13) }, extra || {});
}
function newPal(st, calm){
  const fl = st.show === 'gathering' ? 'psy' : st.flavor, fi = fiOf(fl);
  const cands = PALS.map((p, i) => ({ i, s: (A.SMART ? 1.2 * A.SMART.score(p.prof) : 0) + Math.log((fi < 0 ? Math.max(p.fl[0], p.fl[1]) : p.fl[fi]) + .05) * 1.5 - (i === SD.pal ? 3 : 0) + (calm && /OCEAN|UV|BLACK|ICE|GOLD/.test(p.n) ? .5 : 0) }));
  const pk = samplePick(cands, .4);
  SD.palPrev = SD.pal; SD.pal = pk ? pk.i : 1; SD.palT0 = st.beatPos;
}
function setFx(info, i, bt, dur, xm, seedShared){
  const id = info.id, cur = SD.asg[id];
  const e = LIB[i];
  const a = { fx: i, seed: seedShared ? seedShared.seed : Math.random(), v: seedShared ? seedShared.v : Math.random(), d: seedShared ? seedShared.d : (Math.random() < .5 ? 1 : -1),
    t0: bt, dur: Math.max(0, dur), xm: xm === undefined ? pickXm(info, e) : xm, p: null };
  if(cur && dur > 0){
    const curT = cur.dur > 0 ? (bt - cur.t0) / cur.dur : 1;
    a.p = curT >= .5 || !cur.p ? [cur.fx, cur.seed, cur.v, cur.d, cur.t0, cur.wg || null] : cur.p;
  }
  if(e.stroke && A.STROKES && A.STROKES.lib && A.STROKES.lib.length) a.dr = info.drawing >= 0 && A.STROKES.lib[info.drawing] ? info.drawing : pickDrawing(info, e);
  if(e.window){ a.wg = info.winSrc === 'shared' ? null : pickWindowGen(info, cur && cur.wg); a.wgSrc = info.winSrc; }
  SD.asg[id] = a;
  const h = SD.hist[id] || (SD.hist[id] = []); h.push(i); if(h.length > 8) h.shift();
  return a;
}
function pickXm(info, e){
  if(info.edge) return Math.random() < .6 ? 5 : 0;
  return [0, 1, 2, 3, 4, 4, 1][(Math.random() * 7) | 0];
}
// edge shapes (strips / frames) have no interior to implode into or iris across: use the run along the band instead
const xmFor = (info, xm) => info.edge && (xm === 7 || xm === 10 || xm === 11 || xm === 1 || xm === 2) ? 5 : xm;
function grammarCounts(exclude){
  const c = {};
  for(const id in SD.asg){ if(exclude && exclude[id]) continue; const g = LIB[SD.asg[id].fx].g; c[g] = (c[g] || 0) + 1; }
  return c;
}
// choose + assign effects for a set of shapes, honouring groups (sync) and neighbours (variety)
function assignSet(list, st, F, opt){
  opt = opt || {};
  const tr = opt.trans || pickTrans(opt.kind || (opt.dur === 0 ? 'first' : 'phrase'), st);
  const bt = opt.t0 !== undefined ? opt.t0 : tr.t0;
  const dur = opt.dur !== undefined ? opt.dur : tr.dur;
  const stagger = opt.stagger !== undefined ? opt.stagger : tr.stagger;
  const used = {};
  for(const id in SD.asg){ const a = SD.asg[id]; used[a.fx] = (used[a.fx] || 0) + 1; }
  const pSync = st.flavor === 'techno' ? .75 : .55;
  const groupPick = {};
  const ordered = list.slice().sort((a, b) => (a.info.group > b.info.group ? 1 : a.info.group < b.info.group ? -1 : a.info.ord - b.info.ord));
  const t0Of = info => bt + (stagger ? info.ord * stagger : 0);
  for(const { info, s } of ordered){
    const xm = xmFor(info, tr.xm);
    if(lockOf(s)){ const li = LIB.findIndex(e => e.id === lockOf(s)); if(li >= 0 && progOk(li)){ if(!SD.asg[info.id] || SD.asg[info.id].fx !== li) setFx(info, li, t0Of(info), dur, xm); continue; } }
    const gCount = grammarCounts({ [info.id]: 1 });
    const gk = info.group + '|' + info.cls;
    const gp = groupPick[gk];
    const curG = SD.asg[info.id] ? LIB[SD.asg[info.id].fx].g : null;
    if(gp && info.group !== 'default' && Math.random() < pSync && (LIB[gp.fx].suits[info.cls] || 0) > 0 && (gCount[LIB[gp.fx].g] || 0) < 2 && LIB[gp.fx].g !== curG && !LIB[gp.fx].ext){
      const a = setFx(info, gp.fx, t0Of(info), dur, xm, { seed: gp.seed, v: gp.v, d: Math.random() < .3 ? -gp.d : gp.d });
      used[a.fx] = (used[a.fx] || 0) + 1; continue;
    }
    const nbUsed = {}, nbG = {};
    info.nb.forEach(n => { const a = SD.asg[n]; if(a){ nbUsed[a.fx] = 1; nbG[LIB[a.fx].g] = 1; } });
    let extCount = 0, regionCount = 0;
    for(const id in SD.asg){ if(id === info.id) continue; const e = LIB[SD.asg[id].fx]; if(e.ext){ extCount++; if(e.ext === 'region') regionCount++; } }
    let pk = null;
    for(let relax = 0; relax < 3 && !pk; relax++){
      const cx = ctxFor(st, F, null, { used, nbUsed, nbG, gCount, extCount, regionCount, relax, b: st.beatCount, moment: opt.moment, travel: false });
      if(opt.enBias) cx.en = clamp(cx.en + opt.enBias, 0, 1);
      pk = samplePick(LIB.map((e, i) => ({ i, s: scoreFx(i, info, cx) })), st.show === 'gathering' ? .5 : .35);
    }
    if(!pk) continue;
    const a = setFx(info, pk.i, t0Of(info), dur, xm);
    used[a.fx] = (used[a.fx] || 0) + 1;
    groupPick[gk] = a;
  }
}
function transDur(st){
  if(st.show === 'gathering') return 16;
  return st.flavor === 'psy' ? 8 : st.flavor === 'techno' ? (Math.random() < .4 ? 0 : 2) : 4;
}
// travelling moment: one effect over all shapes (room-ordered), optional moment tag
function startTravel(st, F, shapes, moment, beats, cut){
  const cx = ctxFor(st, F, null, { travel: true, moment, allowFlood: moment === 'drop' && Math.random() < .3 });
  const pseudo = { id: '_travel', cls: 'PANEL_WIDE', kind: '' };
  const pk = samplePick(LIB.map((e, i) => ({ i, s: LIB[i].cat === 'travel' ? scoreFx(i, Object.assign({}, pseudo, { cls: (Object.keys(LIB[i].suits)[0]) }), cx) : -Infinity })), .3);
  if(!pk) return false;
  const bt = cut ? Math.ceil(st.beatPos - .05) : st.beatPos;
  const seed = { seed: Math.random(), v: Math.random(), d: Math.random() < .5 ? 1 : -1 };
  SD.travel = { fx: pk.i, t0: bt, until: bt + (beats || 32), moment };
  pickFocus(shapes, moment);
  const tr = cut ? { xm: 12, dur: 1, t0: st.beatPos, stagger: 0 } : pickTrans('travel', st);
  for(const { info, s } of shapes){ if(!lockOf(s) && (LIB[pk.i].suits[info.cls] || 0) > 0) setFx(info, pk.i, cut ? st.beatPos : tr.t0 + info.ord * tr.stagger, tr.dur, xmFor(info, tr.xm), seed); }
  SD.lastTravel = st.beatCount;
  return true;
}
function pickFocus(shapes, moment){
  if(!shapes.length) return;
  // shockwave / virus source: the door, else the most central large shape
  let best = null, bs = -1e9;
  for(const { info } of shapes){ const sc = (info.kind === 'door' ? 3 : 0) + (info.cls === 'ROUND' ? 1.5 : 0) + Math.log(info.m.area + .05) + Math.random() * 1.5; if(sc > bs){ bs = sc; best = info; } }
  SD.focus = best ? best.id : null;
  // ping-pong pair: two shapes far apart in room order
  const ords = shapes.map(x => x.info).sort((a, b) => a.ord - b.ord);
  const a = ords[(Math.random() * Math.max(1, ords.length / 3)) | 0], b = ords[ords.length - 1 - ((Math.random() * Math.max(1, ords.length / 3)) | 0)];
  SD.pair = [a ? a.ord : 0, b ? b.ord : 1];
}
function unified(st, F, shapes, beats, cut, isDrop){
  // one coordinated look: one edge effect for all edges, one fill effect for all panels (same seed)
  const bt = cut ? Math.ceil(st.beatPos - .05) : st.beatPos;
  const cx = ctxFor(st, F, null, { moment: 'drop' });
  const byEdge = { true: [], false: [] };
  shapes.forEach(x => { if(!lockOf(x.s)) byEdge[!!x.info.edge].push(x); });
  for(const k of ['true', 'false']){
    const L = byEdge[k]; if(!L.length) continue;
    const rep = L[0].info;
    const pk = samplePick(LIB.map((e, i) => ({ i, s: LIB[i].ext ? -Infinity : L.reduce((acc, x) => acc + ((LIB[i].suits[x.info.cls] || 0) > 0 ? 0 : -9), 0) + scoreFx(i, rep, cx) })), .3);
    if(!pk) continue;
    const seed = { seed: Math.random(), v: Math.random(), d: 1 };
    L.forEach(({ info }) => { if((LIB[pk.i].suits[info.cls] || 0) > 0) setFx(info, pk.i, bt, cut ? 0 : 2, cut ? 0 : xmFor(info, 9), seed); });
  }
  // rare drop treat: ONE panel gets a particle-flood / spill-over effect (clone tile, assemble...)
  if(isDrop && Math.random() < .3){
    const panels = shapes.filter(x => !x.info.edge && !lockOf(x.s));
    const host = panels[(Math.random() * panels.length) | 0];
    if(host){ const fl = LIB.map((e, i) => ({ i, s: e.flood && progOk(i) && (e.suits[host.info.cls] || 0) > 0 ? Math.random() : -Infinity })); const pk = samplePick(fl, 1); if(pk) setFx(host.info, pk.i, bt, 0, 0); }
  }
  SD.mode = 'unified'; SD.modeUntil = st.beatCount + (beats || 16);
}

// ================================================================== SHAPE STREAM: a procession of neon shapes around the room
// Elements live in room space (unrolled wall coordinate s, height y), so the stream runs along the walls, around the corner
// and across both projectors. One shape per beat; density follows energy; direction flips on phrases; bursts on drops.
const STREAM_FS = `#version 300 es
precision highp float;
uniform vec2 u_origin; uniform vec2 u_rsize; uniform vec3 u_wc[4]; uniform vec3 u_wo; uniform vec3 u_wu; uniform float u_sOff; uniform float u_sDir;
uniform float u_perim; uniform float u_ring; uniform int u_n; uniform vec4 u_ep[24]; uniform vec4 u_ek[24]; uniform vec2 u_up[64]; uniform float u_amt;
uniform vec3 u_c1; uniform vec3 u_c2; uniform vec3 u_ca; uniform float u_kick; uniform float u_beat;
out vec4 o;
#define TAU 6.28318530718
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float sdTri(vec2 p){ const float k = 1.7320508; p.x = abs(p.x) - .75; p.y = p.y + .75 / k; if(p.x + k * p.y > 0.) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.; p.x -= clamp(p.x, -1.5, 0.); return -length(p) * sign(p.y); }
float sdHex(vec2 p){ const vec3 k = vec3(-.866025404, .5, .577350269); p = abs(p); p -= 2. * min(dot(k.xy, p), 0.) * k.xy; p -= vec2(clamp(p.x, -k.z * .7, k.z * .7), .7); return length(p) * sign(p.y); }
float sdStar(vec2 p){ const vec2 k1 = vec2(.809016994, -.587785252), k2 = vec2(-k1.x, k1.y); float r = .85, rf = .45; p.x = abs(p.x); p -= 2. * max(dot(k1, p), 0.) * k1; p -= 2. * max(dot(k2, p), 0.) * k2; p.x = abs(p.x); p.y -= r;
  vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0, 1); float h = clamp(dot(p, ba) / dot(ba, ba), 0., r); return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y); }
float sdUser(vec2 p, int k){
  float d = 1e9, s = 1.;
  for(int i = 0; i < 16; i++){
    vec2 a = u_up[k * 16 + i], b = u_up[k * 16 + (i + 1) % 16], pa = p - a, ba = b - a;
    d = min(d, length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.)));
    if((a.y > p.y) != (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) s = -s;
  }
  return s * d;
}
vec3 pal(float t){ return mix(u_c1, u_c2, .5 + .5 * cos(TAU * t)); }
void main(){
  vec2 P = gl_FragCoord.xy - u_origin;
  vec2 cc = vec2(P.x / u_rsize.x, 1. - P.y / u_rsize.y);
  vec3 W = mix(mix(u_wc[0], u_wc[1], cc.x), mix(u_wc[3], u_wc[2], cc.x), cc.y);
  float s = u_sOff + u_sDir * dot(W - u_wo, u_wu), y = W.y;
  float mpp = max(length(vec2(dFdx(s), dFdy(s))), length(vec2(dFdx(y), dFdy(y)))) + 1e-5;   // metres per pixel
  vec3 col = vec3(0.);
  for(int k = 0; k < 24; k++){
    if(k >= u_n) break;
    vec4 e = u_ep[k], t = u_ek[k];
    float ds = s - e.x;
    if(u_ring > .5) ds = mod(ds + u_perim * .5, u_perim) - u_perim * .5;
    vec2 q = vec2(ds, y - e.y);
    if(length(q) > e.z * 2.2) continue;
    q = rot(e.w) * q / e.z;
    float ty = t.x, d;
    if(ty < .5) d = abs(length(q) - .75);
    else if(ty < 1.5) d = abs(sdTri(q));
    else if(ty < 2.5){ vec2 b = abs(q) - vec2(.65); d = abs(length(max(b, 0.)) + min(max(b.x, b.y), 0.)); }
    else if(ty < 3.5) d = abs(sdHex(q));
    else if(ty < 4.5) d = abs(sdStar(q));
    else if(ty < 5.5) d = abs((abs(q.x) + abs(q.y)) * .7071 - .62);
    else d = abs(sdUser(q, int(ty - 6.)));
    float aa = mpp / e.z, w = .045;
    float core = 1. - smoothstep(w - aa, w + aa, d);
    float glow = exp(-d / .22) * .3;
    vec3 c = mix(pal(t.y), u_ca, .25 * exp(-u_beat * 5.) * u_kick);
    col += c * (core * 1.25 + glow) * t.z;
  }
  o = vec4(col * u_amt, 0.);
}`;
let streamP = null;
function streamDirect(st, F, shapes, opts, b){
  const cfg = (opts && opts.stream) || {};
  const mode = cfg.mode || 'auto';
  if(mode === 'off'){ SD.stream = null; return; }
  if(mode === 'on'){
    const v = cfg.variant || 'ring', k = cfg.kind || 'geo';
    if(!SD.stream || !SD.stream.persist || SD.stream.v !== v || SD.stream.k !== k) startStream(st, shapes, v, k, 1e9, 1);
  } else if(SD.stream && SD.stream.persist) SD.stream = null;
  if(mode === 'auto' && st.show === 'party' && !SD.stream && SD.mode === 'free' && b % 16 === 0 && b - (SD.lastStream === undefined ? -1e9 : SD.lastStream) >= 384 && Math.random() < .06){
    const vs = ['ring', 'ring', 'spiral', 'window', 'window']; if(cfg.path && cfg.path.length > 1) vs.push('river');
    const ks = ['geo', 'geo', 'geo', 'user', 'drawings'];
    startStream(st, shapes, vs[(Math.random() * vs.length) | 0], ks[(Math.random() * ks.length) | 0], 32, 0);
  }
  if(SD.stream && b >= SD.stream.until) SD.stream = null;
  if(SD.stream && b % 32 === 0 && SD.stream.v !== 'window' && Math.random() < .5) flipStream(st);
  if(SD.stream) SD.stream.path = cfg.path || null;
}
function flipStream(st){
  const S = SD.stream; if(!S) return;
  S.tau0 = S.tau0 + S.dir * (st.beatPos - S.tA); S.tA = st.beatPos; S.dir = -S.dir;
}
function startStream(st, shapes, v, k, beats, persist){
  let src = null, dst = null;
  if(v === 'window'){
    const all = shapes.map(x => x.info), w = all.filter(i => /window|pane|door|round/.test(i.kind));
    const L = w.length >= 2 ? w : all;
    if(L.length >= 2){ const a = L[(Math.random() * L.length) | 0]; let c = a; for(let n = 0; n < 12 && c === a; n++) c = L[(Math.random() * L.length) | 0];
      src = [a.ws, a.wp[1]]; dst = [c.ws, c.wp[1]]; } else v = 'ring';
  }
  SD.stream = { v, k, t0: st.beatPos, until: st.beatCount + beats, dir: Math.random() < .5 ? 1 : -1, seed: +Math.random().toFixed(4), src, dst, persist, tau0: st.beatPos, tA: st.beatPos, s0: +(Math.random() * 11).toFixed(3) };
  SD.lastStream = st.beatCount;
}
function pathPoint(path, cum, d){
  for(let i = 1; i < path.length; i++) if(d <= cum[i]){ const f = (d - cum[i - 1]) / Math.max(cum[i] - cum[i - 1], 1e-6); return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * f, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * f]; }
  return path[path.length - 1];
}
// deterministic element list (every window computes the same from the broadcast stream state + beat clock)
function streamElements(st, sfx){
  const S = sfx.stream; if(!S) return [];
  const P = sfx.rperim || 11;
  const tau = S.tau0 + S.dir * (st.beatPos - S.tA);
  const h = x => hashI(x * 1.618 + S.seed * 977);
  let N = 18, sp = P / 18, L = 0, cum = null;
  if(S.v === 'river' && S.path && S.path.length > 1){ cum = [0]; for(let i = 1; i < S.path.length; i++) cum.push(cum[i - 1] + Math.hypot(S.path[i][0] - S.path[i - 1][0], S.path[i][1] - S.path[i - 1][1])); L = cum[cum.length - 1]; sp = Math.max(L / 12, .35); N = Math.min(24, Math.ceil(L / sp) + 1); }
  else if(S.v === 'window') N = 5;
  const dens = clamp(.45 + .55 * (st.energy || .5), .3, 1);
  const burst = Math.exp(-Math.max(0, st.beatPos - (sfx.sb === undefined ? -99 : sfx.sb)) * .7);
  const fade = clamp((st.beatPos - S.t0) / 2, 0, 1) * clamp((S.until - st.beatPos) / 2, 0, 1);
  const E = [], jmax = Math.floor(tau);
  for(let k = 0; k < N && E.length < 24; k++){
    const j = jmax - k, age = tau - j;
    if(h(j) > dens + burst * .5) continue;
    let s, y, size = .16 + .08 * h(j * 3.1), a = 1;
    if(S.v === 'window'){
      if(age > 4 || !S.src) continue;
      const f = age / 4, cx = (S.src[0] + S.dst[0]) / 2, cy = Math.max(S.src[1], S.dst[1]) + .9;
      s = (1 - f) * (1 - f) * S.src[0] + 2 * (1 - f) * f * cx + f * f * S.dst[0];
      y = (1 - f) * (1 - f) * S.src[1] + 2 * (1 - f) * f * cy + f * f * S.dst[1];
      size *= Math.sqrt(Math.max(0, Math.sin(Math.PI * f))) * 1.3;
    } else if(S.v === 'river' && cum){
      const d = age * sp; if(d > L) continue;
      [s, y] = pathPoint(S.path, cum, d); a = Math.min(1, d / .3, (L - d) / .3);
    } else {
      s = ((S.s0 + sp * age) % P + P) % P;
      y = S.v === 'spiral' ? .35 + (age / N) * 2.4 : 1.55 + .1 * Math.sin(j * 1.7);
      a = Math.min(1, age, N - age);
    }
    size *= 1 + .6 * burst;
    const nu = sfx.nUser || 0;
    const type = S.k === 'user' && nu ? 6 + (((j % nu) + nu) % nu) : S.k === 'drawings' ? -1 : Math.floor(h(j * 7.3) * 6);
    E.push({ j, s, y, size, rot: age * .6 * (h(j * 5) < .5 ? 1 : -1), type, col: h(j * 2.3), a: Math.max(0, a) * fade * (1 + .6 * burst) });
  }
  return E;
}

// ================================================================== MONSTER FACE: the room becomes a face
// Roles from the room model: two shapes at similar height = EYES, the door / largest shape below = MOUTH, table / shelf =
// JAW TEETH, frames around or strips above the eyes = BROWS, small accents between = NOSTRILS, the rest = war-paint MARKS.
const MROLES = ['', 'eye', 'mouth', 'teeth', 'brow', 'nostril', 'mark'];
const MRANK = { brow: 0, eye: 1, nostril: 2, mouth: 3, teeth: 4, mark: 5 };
function monsterRoles(shapes){
  const I = shapes.map(x => x.info);
  if(I.length < 2) return null;
  const R = {};
  // manual roles from the Studio win ('eyeL', 'eyeR', 'mouth', 'teeth', 'brow', 'nostril', 'mark', 'none')
  const man = I.filter(i => i.monRole);
  man.forEach(i => { const r = i.monRole; if(r === 'none') R[i.id] = ['none', 0, 1]; else if(r === 'eyeL') R[i.id] = ['eye', -1, 1]; else if(r === 'eyeR') R[i.id] = ['eye', 1, 1]; else R[i.id] = [r, 0, 1]; });
  const rad = i => Math.min(i.m.w, i.m.h) / 2;                       // inscribed radius (m)
  let eyes = I.filter(i => R[i.id] && R[i.id][0] === 'eye');
  const door = I.find(i => i.kind === 'door' && !R[i.id]);
  if(eyes.length < 2){
    const eyeC = I.filter(i => !R[i.id] && !i.edge && i.cls !== 'LARGE' && i.m.cy > .7);
    let best = null, bs = -1e9;
    const pairs = eyes.length === 1 ? eyeC.map(q => [eyes[0], q]) : eyeC.flatMap((p, a) => eyeC.slice(a + 1).map(q => [p, q]));
    for(const [p, q] of pairs){
      const dy = Math.abs(p.m.cy - q.m.cy), dx = Math.abs(p.ws - q.ws);
      if(dx < .45 || dx > 5) continue;
      let s = -dy * 3;
      s -= Math.abs(Math.log(rad(p) / rad(q))) * 3.5;                   // same size
      s -= Math.abs(Math.log(p.m.aspect / q.m.aspect)) * 1.5 + (p.cls === q.cls ? 0 : .8);   // same shape
      s += (p.m.cy + q.m.cy) * .25;
      s += ['window', 'pane', 'round'].indexOf(p.kind) >= 0 ? .5 : 0; s += ['window', 'pane', 'round'].indexOf(q.kind) >= 0 ? .5 : 0;
      if(p.parent && p.parent === q.parent) s -= 6;                     // two panes of one window make a poor pair
      const lo = Math.min(p.ws, q.ws), hi = Math.max(p.ws, q.ws), my = (p.m.cy + q.m.cy) / 2;
      s -= 1.5 * eyeC.filter(o => o !== p && o !== q && o.ws > lo && o.ws < hi && Math.abs(o.m.cy - my) < .5).length;   // nothing between the eyes
      const mx = (p.ws + q.ws) / 2;
      const mouthC = door || I.filter(i => !i.edge && i !== p && i !== q && i.m.cy < my - .2).sort((x, y) => y.m.area - x.m.area)[0];
      if(mouthC) s -= .8 * Math.abs(mouthC.ws - mx) + (mouthC.m.cy < my ? 0 : 2);   // symmetric around the mouth
      if(s > bs){ bs = s; best = [p, q]; }
    }
    if(best) eyes = best;
    else if(!eyes.length){ const L = I.filter(i => !i.edge).sort((a, b) => b.m.cy - a.m.cy); eyes = L.slice(0, 2); }
  }
  eyes = eyes.slice(0, 2).sort((a, b) => a.ws - b.ws);
  // matching eyes: both drawn at the smaller inscribed radius; the larger gets socket ornament around it
  const rmin = Math.min(...eyes.map(rad));
  eyes.forEach((e, k) => { const side = R[e.id] && R[e.id][1] ? R[e.id][1] : (eyes.length === 2 ? (k ? 1 : -1) : 0); R[e.id] = ['eye', side, Math.max(.2, rmin / Math.max(rad(e), 1e-3))]; });
  const ey = eyes.length ? eyes.reduce((a, e) => a + e.m.cy, 0) / eyes.length : 1.6, ex = eyes.length ? eyes.reduce((a, e) => a + e.ws, 0) / eyes.length : 0;
  if(!I.some(i => R[i.id] && R[i.id][0] === 'mouth')){
    const mC = I.filter(i => !R[i.id] && !i.edge && i.m.cy < ey - .1);
    let mouth = null, ms = -1e9;
    mC.forEach(i => { const s = (i.kind === 'door' ? 2 : 0) + Math.log(i.m.area + .01) - Math.abs(i.ws - ex) * .5; if(s > ms){ ms = s; mouth = i; } });
    if(!mouth){ const L = I.filter(i => !R[i.id] && !i.edge).sort((a, b) => b.m.area - a.m.area); mouth = L[0] || null; }
    if(mouth) R[mouth.id] = ['mouth', 0, 1];
  }
  I.forEach(i => {
    if(R[i.id]) return;
    if(/table|shelf/.test(i.kind) || (i.cls === 'STRIP' && i.m.orient === 'horizontal' && i.m.cy < ey)) R[i.id] = ['teeth', 0, 1];
    else if(i.edge && (eyes.some(e => e.parent === i.id) || (i.m.cy > ey && eyes.some(e => Math.abs(e.ws - i.ws) < 1)))) R[i.id] = ['brow', Math.sign(i.ws - ex) || 1, 1];
    else if((i.cls === 'ACCENT' || i.cls === 'ROUND' || i.cls === 'IRREGULAR') && i.m.cy < ey && Math.abs(i.ws - ex) < 2) R[i.id] = ['nostril', 0, 1];
    else R[i.id] = ['mark', Math.sign(i.ws - ex) || 1, 1];
  });
  // brows / marks take the side of the nearest eye
  for(const id in R) if(R[id][0] === 'none') delete R[id];
  return R;
}function startMonster(st, F, shapes, why){
  const roles = monsterRoles(shapes); if(!roles) return false;
  const bp = st.beatPos;
  const mouth = shapes.find(x => roles[x.info.id] && roles[x.info.id][0] === 'mouth');
  SD.monster = { t0: bp, until: why === 'force' ? 1e9 : st.beatCount + 40, why, roarT0: why === 'drop' || why === 'force' ? bp : -99, assemble: why === 'build' ? bp : -99,
                 sleep: false, roles, focus: mouth ? mouth.info.wp.concat([mouth.info.ws]) : null, blinkT: -99 };
  SD.mode = 'monster'; SD.travel = null; if(mouth) SD.focus = mouth.info.id;
  if(why === 'drop' || why === 'force'){ newPal(st); SD.palT0 = bp - 8; SD.whiteT0 = bp; }
  for(const { info } of shapes){
    const r = roles[info.id]; if(!r || r[0] === 'none') continue;
    const li = LIB.findIndex(e => e.monster === r[0]); if(li < 0) continue;
    setFx(info, li, why === 'build' ? Math.ceil(bp) + MRANK[r[0]] * 2 : bp, why === 'build' ? 2 : 0, why === 'build' ? xmFor(info, 11) : 12);
  }
  SD.lastMonsterT = performance.now() / 1000;
  return true;
}
function monsterOk(opts){ const w = (opts && opts.monster) || 'auto'; return w === 'auto' && performance.now() / 1000 - (SD.lastMonsterT === undefined ? -1e9 : SD.lastMonsterT) > 600; }
function stopMonster(st, F, shapes){ SD.monster = null; SD.mode = 'free'; assignSet(shapes, st, F, { kind: 'change' }); }
// per-frame face state for one shape (deterministic from the broadcast state + beat clock)
function monsterUniforms(mon, st, id){
  const r = mon.roles[id] || ['mark', 1], bp = st.beatPos;
  const k = Math.floor(bp * 2), f = bp * 2 - k, e = f < .2 ? (f / .2) * (f / .2) * (3 - 2 * f / .2) : 1;   // pupils dart on the 8ths
  const g = j => [hashI(j * 1.31) * 2 - 1, (hashI(j * 2.17 + 5) * 2 - 1) * .6];
  const gs = mon.sleep ? .15 : 1;
  const ga = g(k - 1), gb = g(k), gz = [(ga[0] + (gb[0] - ga[0]) * e) * gs, (ga[1] + (gb[1] - ga[1]) * e) * gs];
  const ra = bp - mon.roarT0, roar = ra >= 0 && ra < 10 ? (1 - Math.exp(-ra * 10)) * Math.exp(-ra * .3) : 0;
  const ba = bp - mon.blinkT, blink = ba >= 0 && ba < .35 ? Math.sin(ba / .35 * Math.PI) : (hashI(Math.floor(bp / 4) * 7.7) > .7 && (bp % 4) < .3 ? Math.sin((bp % 4) / .3 * Math.PI) : 0);
  const expr = [1, -.7, .3, 1][Math.floor(hashI(Math.floor(bp / 32) * 3.3) * 4)];
  let ign = 1;
  if(mon.assemble > 0){ const t = bp - (Math.ceil(mon.assemble) + MRANK[r[0]] * 2); ign = t < 0 ? 0 : t < 1 ? (hashI(Math.floor(bp * 16)) > .4 ? t : t * .2) : 1; }
  return [[mon.sleep ? 2 : roar > .05 ? 1 : mon.assemble > 0 && ign < 1 ? 3 : 0, gz[0], gz[1], expr], [ign, roar, blink, r[1]]];
}
function monsterDirect(st, F, shapes, opts, newBeat){
  const want = (opts && opts.monster) || 'auto';
  const M = SD.monster;
  if(want === 'off' && M){ stopMonster(st, F, shapes); return; }
  if(want === 'on' && !M){ startMonster(st, F, shapes, 'force'); return; }
  if(!M) return;
  if(st.snare > .55 && SD.snPrev2 <= .55 && (SD.hitc % 2 === 0)) M.blinkT = st.beatPos;      // blink on every other snare
  SD.snPrev2 = st.snare;
  M.sleep = !!F.breakdown;
  if(newBeat && st.beatCount >= M.until && want !== 'on') stopMonster(st, F, shapes);
}

const API = {
  LIB, PALS, SD, lockOf,
  // director key / Studio button: force the monster face on or off
  monsterToggle(){
    const st = SD.lastSt, F = SD.lastF, shapes = SD.lastShapes; if(!st) return false;
    if(SD.monster) stopMonster(st, F, shapes); else startMonster(st, F, shapes, 'force');
    return !!SD.monster;
  },
  monsterRoles: () => SD.lastShapes ? monsterRoles(SD.lastShapes) : null,
  init(R){
    Rr = R; gl = R.gl;
    tagLib();
    compileAll();
  },
  ready(){ return !!gl && progs.length > 0; },
  status(){ let ok = 0, fail = 0, pend = 0; progs.forEach((p, i) => { progOk(i); if(p.st === 'ok') ok++; else if(p.st === 'fail') fail++; else pend++; }); return { ok, fail, pend, total: progs.length }; },
  failures(){ return progs.map((p, i) => p.st === 'fail' ? LIB[i].id : null).filter(Boolean); },
  counts(){ const c = {}; LIB.forEach(e => { c[e.cat] = (c[e.cat] || 0) + 1; }); c.total = LIB.length; return c; },
  // per-shape suggestions (editor): sorted candidate list
  suggest(info, st){
    const S = st || (A.ctl && A.ctl.state) || { flavor: 'peak', show: 'party', beatPos: 0 };
    const cx = ctxFor(S, { energy: .6 }, null, { travel: false });
    return LIB.map((e, i) => ({ i, id: e.id, cat: e.cat, s: scoreFx(i, info, cx) })).filter(x => isFinite(x.s)).sort((a, b) => b.s - a.s);
  },
  preview(id, fxId, st){
    const i = LIB.findIndex(e => e.id === fxId); if(i < 0 || !SD.info || !SD.info[id]) return;
    setFx(SD.info[id], i, st ? st.beatPos : 0, 1, 0);
    SD.preview[id] = (st ? st.beatCount : 0) + 32;
  },
  // ---------------------------------------------------------------- controller: called every frame from mapping.direct
  direct(st, F, shapes, opts){
    // shapes: [{ s, info }]
    SD.info = {}; shapes.forEach(x => { SD.info[x.info.id] = x.info; });
    SD.lastSt = st; SD.lastF = F; SD.lastShapes = shapes; SD.lastOpts = opts;
    if(SD.forceFl) st = Object.assign({}, st, { flavor: SD.forceFl });
    const b = st.beatCount, newBeat = b !== SD.lastBeat;
    if(st.snare > .55 && SD.snPrev <= .55) SD.hitc++;
    SD.snPrev = st.snare;
    // drop unknown shapes
    for(const id in SD.asg) if(!SD.info[id]) delete SD.asg[id];
    const missing = shapes.filter(x => !SD.asg[x.info.id]);
    if(SD.out === null || SD.show !== st.show){
      const first = SD.out === null;
      if(first) newPal(st);
      if(!first && st.show === 'party'){ API.event('party', st, F, shapes); }
      else assignSet(shapes, st, F, first ? { dur: 0, kind: 'first' } : { kind: 'track' });
      SD.show = st.show;
    } else if(missing.length) assignSet(missing, st, F, { kind: 'small' });
    // locks applied immediately
    shapes.forEach(({ s, info }) => { if(SD.monster && SD.monster.roles[info.id]) return; const lk = lockOf(s); if(lk){ const a = SD.asg[info.id];
      const wgStale = a && LIB[a.fx].window && (a.wgSrc !== info.winSrc || (info.winGen >= 0 && (!a.wg || a.wg.g !== info.winGen)) || (info.winGen < 0 && a.wg && a.wg.locked));
      if(!a || LIB[a.fx].id !== lk || wgStale){ const li = LIB.findIndex(e => e.id === lk); if(li >= 0) setFx(info, li, st.beatPos, 1, 0); } }
      else { const a = SD.asg[info.id]; if(a && LIB[a.fx].manual) assignSet([{ s, info }], st, F, { kind: 'small' }); } });
    monsterDirect(st, F, shapes, opts, newBeat);
    for(const ev of F.events || []){
      if(ev === 'drop') API.event('drop', st, F, shapes);
      else if(ev === 'breakdown') API.event('breakdown', st, F, shapes);
    }
    if(newBeat && !SD.frozen){
      SD.lastBeat = b;
      for(const id in SD.asg) SD.gSeen[LIB[SD.asg[id].fx].g] = b;
      // mode expiry
      if(SD.travel && b >= SD.travel.until){
        const was = SD.travel.moment; SD.travel = null;
        if(was === 'drop') unified(st, F, shapes, 16, true);
        else { SD.mode = SD.mode === 'breakdown' ? 'breakdown' : 'free'; assignSet(shapes, st, F, { kind: 'change' }); }
      }
      if(SD.mode === 'unified' && b >= SD.modeUntil){ SD.mode = 'free'; assignSet(shapes, st, F, { kind: 'change' }); }
      if(SD.mode === 'breakdown' && !F.breakdown && st.build < .05 && !SD.travel){ SD.mode = 'free'; }
      // build: shapes ignite one by one / rising level
      // monster face: rare; may assemble during a long build (features ignite one by one), roars on the drop
      if(SD.mode === 'build' && !SD.monster && b - SD.buildStart === 16 && monsterOk(opts) && Math.random() < .3) startMonster(st, F, shapes, 'build');
      if(st.show === 'party' && st.build > .3 && SD.mode !== 'build' && SD.mode !== 'drop' && SD.mode !== 'monster'){
        SD.mode = 'build'; SD.buildStart = b;
        if(!(Math.random() < .1 && startTravel(st, F, shapes, 'build', 32))) assignSet(shapes, st, F, { moment: 'build', kind: 'build' });
      }
      if(SD.mode === 'build' && st.build < .05 && !F.breakdown){ SD.mode = 'free'; if(SD.travel && SD.travel.moment === 'build') SD.travel.until = b; }
      // phrase rotation (free mode): refresh the shapes that have held longest
      if(SD.mode === 'free' && !SD.travel && b % 16 === 0 && b - SD.lastRot >= 16){
        SD.lastRot = b;
        const held = shapes.filter(x => !lockOf(x.s) && !(SD.preview[x.info.id] > b)).map(x => ({ x, t: SD.asg[x.info.id] ? SD.asg[x.info.id].t0 : -1e9 })).sort((p, q) => p.t - q.t);
        const n = Math.max(1, Math.round(held.length * (st.flavor === 'techno' ? .35 : .28)));
        const rot = held.slice(0, n).filter(h => st.beatPos - h.t >= 24).map(h => h.x);
        // plus any shape that breaks the 'max 2 shapes per grammar' rule (relaxed picks earlier)
        const gc = {}; shapes.forEach(x => { const a = SD.asg[x.info.id]; if(!a) return; const g = LIB[a.fx].g; gc[g] = (gc[g] || 0) + 1; if(gc[g] > 2 && rot.indexOf(x) < 0 && !lockOf(x.s)) rot.push(x); });
        if(rot.length) assignSet(rot, st, F, { kind: 'phrase' });
        // occasional travelling moment / unified look for impact
        if(st.show === 'party' && b - SD.lastTravel >= 256 && Math.random() < .05) startTravel(st, F, shapes, 'any', 16);
        else if(st.show === 'party' && b % 64 === 0 && Math.random() < .2) unified(st, F, shapes, 16, true);
      }
    }
    if(newBeat && !SD.frozen){
      // window pattern sources rotate on phrase boundaries: half of the windows, contrasting picks, diverse transitions
      if(b % 32 === 0 && b !== SD.lastWinRot && SD.mode !== 'drop' && !SD.monster){
        SD.lastWinRot = b;
        const wins = shapes.filter(x => { const a = SD.asg[x.info.id]; return a && LIB[a.fx].window && x.info.winSrc !== 'shared'; });
        const pick = wins.sort(() => Math.random() - .5).slice(0, Math.ceil(wins.length / 2));
        if(pick.length){ const tr = pickTrans('phrase', st); pick.forEach(x => { const a = SD.asg[x.info.id]; setFx(x.info, a.fx, tr.t0 + (tr.stagger ? x.info.ord * tr.stagger : 0), tr.dur, xmFor(x.info, tr.xm)); }); }
      }
      streamDirect(st, F, shapes, opts, b);
    }
    // palette crossfade over 2 bars (drops cut)
    const pk = clamp((st.beatPos - SD.palT0) / 8, 0, 1);
    const P0 = PALS[SD.palPrev] || PALS[0], P1 = PALS[SD.pal] || PALS[0], e = pk * pk * (3 - 2 * pk);
    const mix = (a, c) => a.map((v, k) => v + (c[k] - v) * e);
    const asg = {};
    for(const id in SD.asg){ const a = SD.asg[id]; asg[id] = [a.fx, +a.seed.toFixed(4), +a.v.toFixed(4), a.d, +a.t0.toFixed(3), a.dur, a.xm, a.p, a.dr === undefined ? -1 : a.dr, a.wg || null]; }
    const fi = SD.focus && SD.info[SD.focus];
    SD.out = { v: ++SD.ver, c1: mix(P0.c1, P1.c1), c2: mix(P0.c2, P1.c2), ca: mix(P0.ca, P1.ca), pal: P1.n, asg, mode: SD.mode, hc: SD.hitc,
      tr: SD.travel ? { fx: SD.travel.fx, t0: SD.travel.t0, m: SD.travel.moment } : null,
      focus: fi ? fi.wp.concat([fi.ws]) : null, pair: SD.pair || [0, 1], wt: SD.whiteT0 === undefined ? -99 : SD.whiteT0,
      mus: { bass: F.bass || 0, acid: F.acid || 0, mid: F.mid || 0, high: F.high || 0 },
      stream: SD.stream ? Object.assign({}, SD.stream, { until: SD.stream.until > 1e8 ? 1e9 : SD.stream.until }) : null, sb: SD.streamBurst === undefined ? -99 : SD.streamBurst,
      mon: SD.monster ? { roles: SD.monster.roles, roarT0: SD.monster.roarT0, blinkT: SD.monster.blinkT, assemble: SD.monster.assemble, sleep: SD.monster.sleep } : null,
      rperim: opts && opts.perim || 11, nUser: opts && opts.upoly ? opts.upoly.length / 32 : 0, up: opts && opts.upoly || null };
    // breakdown spotlight focus wanders between objects (smoothly, 4 bars per object)
    if(SD.travel && LIB[SD.travel.fx].wander && shapes.length){
      const L = shapes.map(x => x.info).sort((p, q) => p.ord - q.ord);
      const t = st.beatPos / 16, i0 = Math.floor(t), f = t - i0, ss = f * f * (3 - 2 * f);
      const pa = L[Math.floor(hashI(i0) * L.length)], pb = L[Math.floor(hashI(i0 + 1) * L.length)];
      SD.out.focus = pa.wp.map((v, k) => v + (pb.wp[k] - v) * ss).concat([pa.ws + (pb.ws - pa.ws) * ss]);
    }
    return SD.out;
  },
  event(kind, st, F, shapes){
    const b = st.beatCount;
    if(kind === 'drop' || kind === 'party' || kind === 'kick_return'){
      if(st.show !== 'party' && kind !== 'party') return;
      if(SD.monster){ SD.monster.roarT0 = st.beatPos; SD.monster.assemble = -99; SD.monster.until = Math.max(SD.monster.until, st.beatCount + 32); SD.whiteT0 = st.beatPos; SD.streamBurst = st.beatPos; newPal(st); SD.palT0 = st.beatPos - 8; return; }
      if(kind === 'drop' && monsterOk(SD.lastOpts) && Math.random() < (SD.mode === 'build' && st.beatCount - (SD.buildStart || 0) >= 32 ? .5 : .15) && startMonster(st, F, shapes, 'drop')){ SD.streamBurst = st.beatPos; return; }
      newPal(st); SD.palT0 = st.beatPos - 8;            // hard palette cut
      SD.mode = 'drop'; SD.whiteT0 = st.beatPos; SD.streamBurst = st.beatPos;
      if(!(Math.random() < .2 && startTravel(st, F, shapes, 'drop', 8, true))) unified(st, F, shapes, 16, true, true);
    } else if(kind === 'breakdown'){
      if(SD.monster) return;                                // the monster just gets sleepy
      SD.mode = 'breakdown'; SD.travel = null; newPal(st, true);
      if(Math.random() < .12 && startTravel(st, F, shapes, 'breakdown', 32)){ /* wandering spotlight etc. */ }
      else assignSet(shapes, st, F, { kind: 'breakdown', enBias: -.3 });
      SD.mode = 'breakdown';
    } else if(kind === 'track_change'){
      if(SD.monster && SD.monster.why !== 'force') SD.monster.until = st.beatCount;
      newPal(st); SD.mode = 'free'; SD.travel = null;
      assignSet(shapes, st, F, { kind: 'track' });
    } else if(kind === 'medium'){
      if(SD.mode === 'drop' || SD.monster) return;
      const r = Math.random();
      if(r < .05 && st.show === 'party' && st.beatCount - SD.lastTravel >= 128){ newPal(st); startTravel(st, F, shapes, 'any', 16); }
      else if(r < .4 && st.show === 'party') unified(st, F, shapes, 16, st.flavor === 'techno');
      else { if(Math.random() < .5) newPal(st); SD.mode = SD.mode === 'breakdown' ? 'breakdown' : 'free'; SD.travel = null;
        const L = shapes.slice().sort(() => Math.random() - .5).slice(0, Math.ceil(shapes.length / 2)); assignSet(L, st, F, { kind: 'change' }); }
    } else if(kind === 'small'){
      if(SD.mode !== 'free' || SD.travel || SD.monster) return;
      const L = shapes.filter(x => !lockOf(x.s)).sort(() => Math.random() - .5).slice(0, 2); assignSet(L, st, F, { kind: 'small' });
    }
    SD.lastRot = b;
  },
  onChange(c, st, F, shapes){
    if(!c || !st) return;
    if(c.kind === 'kick_return' || c.kind === 'kick_in'){ API.event('kick_return', st, F, shapes); return; }
    if(c.kind === 'kick_out') return;
    if(SD.stream && SD.stream.v !== 'window' && c.mag >= 2.2) flipStream(st);
    if(c.kind === 'track_change') API.event('track_change', st, F, shapes);
    else if(c.mag >= 2.2 && /bass|timbre|change$/.test(c.kind)) API.event('medium', st, F, shapes);
    else API.event('small', st, F, shapes);
  },
  // ---------------------------------------------------------------- render one shape (any window)
  // g: { d (derived px geometry), info, s, rg: {x, w, W, H}, room: { wc, wo, wu, sOff, sDir, perim }, opaque, fftTex }
  draw(st, sfx, g){
    if(!sfx || !sfx.asg) return false;
    const a = sfx.asg[g.info.id]; if(!a) return false;
    const bt = st.beatPos;
    let t = a[5] > 0 ? clamp((bt - a[4]) / a[5], 0, 1) : (bt >= a[4] - .02 ? 1 : 0);
    if(SD.forceXT !== undefined && SD.forceXT !== null) t = SD.forceXT;          // frame-strip test hook
    const ok = progOk(a[0]);
    const prev = a[7] && t < 1 && a[6] !== 12 && progOk(a[7][0]) ? a[7] : null;
    if(!ok && !prev) return false;
    if(a[6] !== 12 && a[6] !== 7 && a[6] !== 10) t = t * t * t * (t * (t * 6 - 15) + 10);
    g.xdur = a[5] || 1;
    // neon drawing hosted by this shape (drawn after the shape pass, see flushStrokes)
    const e = LIB[a[0]];
    if(ok && e.stroke && a[8] >= 0 && A.STROKES && A.STROKES.ready && A.STROKES.ready()) strokeJobs.push({ e, a, g, w: prev ? t : 1 });
    const passes = [];
    if(prev && t < 1) passes.push({ fx: prev[0], seed: prev[1], v: prev[2], d: prev[3], t0: prev[4], xt: t, inv: 1, xm: a[6], gen: g.genPrev });
    if(ok && (t > 0 || !prev)) passes.push({ fx: a[0], seed: a[1], v: a[2], d: a[3], t0: a[4], xt: prev ? t : 1, inv: 0, xm: prev ? a[6] : 0, gen: g.genCur });
    let first = true;
    for(const ps of passes){
      const P = progs[ps.fx];
      gl.useProgram(P.p);
      if(first) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); else gl.blendFunc(gl.ONE, gl.ONE);
      setU(P, st, sfx, g, ps, first);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      first = false;
    }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  },
  // scissor margin (px) a shape needs this frame: wall-space overlays reach beyond the object, links reach the target shape
  margin(sfx, id, sizePx, linkDist){
    const a = sfx && sfx.asg && sfx.asg[id]; if(!a) return 0;
    const extOf = i => { const e = LIB[i]; if(!e || !e.ext) return 0; if(e.ext === 'region') return 1e5; if(e.ext === 'link') return (linkDist || 0) + sizePx * .3; return e.ext * sizePx; };
    let m = extOf(a[0]);
    const bt = SD.lastSt ? SD.lastSt.beatPos : 0;
    if(a[7] && (a[5] > 0 ? (bt - a[4]) / a[5] : 1) < 1){ m = Math.max(m, extOf(a[7][0])); if(a[6] === 6) m = Math.max(m, sizePx * .75); }
    return m;
  },
  // draw the neon drawings hosted by shapes (js/strokes.js), after the shape pass
  flushStrokes(R, target, W, H, st, sfx){
    if(!strokeJobs.length) return;
    const S = A.STROKES;
    try {
      S.begin(target.f, W, H, [0, 0, 1, 1], W / H, false);
      for(const j of strokeJobs){
        const { e, a, g } = j, d = g.d;
        const age = Math.max(0, st.beatPos - a[4]);
        const peek = e.stroke === 'peek';
        const rad = peek ? Math.max(d.inset, (d.bbox[2] - d.bbox[0]) * .4) : d.inset * .92;
        let px = g.rg.x + d.pole[0], py = d.pole[1];
        if(peek){ py = d.bbox[3] + rad * (.15 + .1 * Math.sin(st.beatPos * Math.PI / 8)); px = g.rg.x + (d.bbox[0] + d.bbox[2]) / 2; }
        const k = Math.exp(-st.beat * 4) * (st.kick || 0);
        S.draw(a[8], { x: (px / W - .5) * (W / H), y: py / H - .5, s: rad / H, col: (Math.floor(st.beatPos / 8) % 2 ? sfx.c2 : sfx.c1), core: 1.6 + 1.2 * k, glow: 7 + 6 * k,
          alpha: j.w * (st.master === undefined ? 1 : st.master), rev: [0, Math.min(1, age / 4), .02], head: age < 4 ? 1 : 0, rot: peek ? .08 * Math.sin(st.beatPos * Math.PI / 4) : 0 });
      }
    } catch(err){ console.error('shapefx strokes', err); }
    S.end(R);
    strokeJobs.length = 0;
  },
  // ---- shape stream layer (after the shapes, additive, across every region)
  // regs: [{ x, w, H, room: { wc (Float32Array 12), wo, wu, sOff, sDir, corners } }]
  drawStream(R, st, sfx, regs, W, H, target){
    if(!sfx || !sfx.stream || !gl) return;
    const E = streamElements(st, sfx); if(!E.length) return;
    if(!streamP){ streamP = R._program(STREAM_FS, 'sfx:stream'); }
    if(!R.check(streamP)) return;
    const P = streamP, u = n => R._loc(P, n);
    gl.useProgram(P.p);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.enable(gl.SCISSOR_TEST);
    const ep = new Float32Array(96), ek = new Float32Array(96);
    const geo = E.filter(e => e.type >= 0);
    geo.forEach((e, i) => { ep.set([e.s, e.y, e.size, e.rot], i * 4); ek.set([e.type, e.col, e.a, 0], i * 4); });
    gl.uniform4fv(u('u_ep'), ep); gl.uniform4fv(u('u_ek'), ek); gl.uniform1i(u('u_n'), geo.length);
    const up = new Float32Array(128); if(sfx.up) up.set(sfx.up.slice(0, 128)); gl.uniform2fv(u('u_up'), up);
    gl.uniform1f(u('u_perim'), sfx.rperim || 11); gl.uniform1f(u('u_ring'), sfx.stream.v === 'ring' || sfx.stream.v === 'spiral' ? 1 : 0);
    gl.uniform3fv(u('u_c1'), sfx.c1); gl.uniform3fv(u('u_c2'), sfx.c2); gl.uniform3fv(u('u_ca'), sfx.ca);
    gl.uniform1f(u('u_kick'), st.kick || 0); gl.uniform1f(u('u_beat'), st.beat || 0);
    gl.uniform1f(u('u_amt'), .85 * (st.master === undefined ? 1 : st.master));
    for(const rg of regs){
      const r = rg.room;
      gl.scissor(rg.x, 0, rg.w, rg.H);
      gl.uniform2f(u('u_origin'), rg.x, 0); gl.uniform2f(u('u_rsize'), rg.w, rg.H);
      gl.uniform3fv(u('u_wc'), r.wc); gl.uniform3fv(u('u_wo'), r.wo); gl.uniform3fv(u('u_wu'), r.wu); gl.uniform1f(u('u_sOff'), r.sOff); gl.uniform1f(u('u_sDir'), r.sDir);
      if(geo.length) gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.SCISSOR_TEST);
    // neon drawings riding the stream
    const dr = E.filter(e => e.type < 0);
    const S = A.STROKES;
    if(dr.length && S && S.ready && S.ready() && S.lib && S.lib.length){
      if(!API._drPool){ API._drPool = S.lib.map((d, i) => i).filter(i => !/hand|finger|fist|text|letter|digit|number|font|alphabet|word|sign/i.test((S.lib[i].name || '') + ' ' + (S.lib[i].id || ''))); }
      const pool = API._drPool;
      try {
        S.begin(target.f, W, H, [0, 0, 1, 1], W / H, false);
        for(const e of dr) for(const rg of regs){
          const r = rg.room, c = r.corners; if(!c) continue;
          const tt = (e.s - r.sOff) * r.sDir, Pw = [r.wo[0] + r.wu[0] * tt, e.y, r.wo[2] + r.wu[2] * tt];
          const ux = c[1].map((v, k) => v - c[0][k]), uy = c[3].map((v, k) => v - c[0][k]), d = Pw.map((v, k) => v - c[0][k]);
          const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
          const cx = dot(d, ux) / dot(ux, ux), cy = dot(d, uy) / dot(uy, uy);
          if(cx < -.15 || cx > 1.15 || cy < -.15 || cy > 1.15) continue;
          const px = rg.x + cx * rg.w, py = (1 - cy) * rg.H, rad = e.size * 1.3 / Math.sqrt(dot(ux, ux)) * rg.w;
          S.draw(pool[Math.floor(hashI(e.j * 3.7 + sfx.stream.seed * 99) * pool.length)], { x: (px / W - .5) * (W / H), y: py / H - .5, s: rad / H, col: e.col < .5 ? sfx.c1 : sfx.c2, core: 1.4, glow: 6, alpha: Math.min(1, e.a), rot: e.rot * .3 });
        }
      } catch(err){ console.error('stream strokes', err); }
      S.end(R);
    }
  },
  streamState(){ return SD.stream; },
  startStream(v, k, beats){ if(!SD.lastSt) return; startStream(SD.lastSt, SD.lastShapes || [], v || 'ring', k || 'geo', beats || 32, beats ? 0 : 1); return SD.stream; },
  transitionNames: () => XNAMES, grammars: () => GRAMMARS,
  // ---- diversity report: run the director offline over N simulated minutes and histogram the motion grammars on screen
  simulate(minutes, bpm){
    const shapes = SD.lastShapes; if(!shapes) return 'not running';
    const keep = JSON.stringify({ asg: SD.asg, hist: SD.hist, mode: SD.mode, travel: SD.travel, pal: SD.pal, palPrev: SD.palPrev, lastRot: SD.lastRot, lastTravel: SD.lastTravel, lastBeat: SD.lastBeat, gSeen: SD.gSeen, lastX: SD.lastX, modeUntil: SD.modeUntil, frozen: SD.frozen });
    const keepRefs = { lastSt: SD.lastSt, lastF: SD.lastF, out: SD.out, show: SD.show };
    SD.frozen = false;
    const beats = Math.round((minutes || 10) * (bpm || 140)), hist = {};
    let maxExt = 0, extBeats = 0, floodBeats = 0;
    SD.xCount = {};
    let repeats = 0, changes = 0, over = 0, overBeats = 0, b0 = Math.ceil(SD.lastSt ? SD.lastSt.beatCount + 64 : 64);
    const lastG = {};
    SD.out = {}; SD.show = 'party'; SD.mode = 'free'; SD.travel = null;
    const origX = SD.lastXName;
    for(let k = 0; k < beats; k++){
      const b = b0 + k, cyc = k % 256;
      const fl = Math.floor(k / 900) % 2 ? 'techno' : 'psy';
      const st = { beatPos: b, beatCount: b, beat: 0, flavor: fl, show: 'party', build: cyc >= 192 ? (cyc - 192) / 64 : 0, drop: cyc < 4 ? 1 : 0, energy: cyc >= 128 && cyc < 192 ? .25 : .75,
        kick: 1, snare: k % 4 === 2 ? 1 : 0, hat: .5, master: 1, t: b * 60 / (bpm || 140) };
      const F = { events: [], energy: st.energy, breakdown: cyc >= 128 && cyc < 192, bass: .5, acid: .2 };
      if(cyc === 0 && k > 0) F.events.push('drop');
      if(cyc === 128) F.events.push('breakdown');
      if(k % 900 === 450) API.onChange({ kind: 'track_change', mag: 3 }, st, F, shapes);
      else if(k % 48 === 24 && Math.random() < .7) API.onChange({ kind: 'timbre_change', mag: 2.5 }, st, F, shapes);
      else if(k % 16 === 8 && Math.random() < .5) API.onChange({ kind: 'layer_in', mag: 1.2 }, st, F, shapes);
      API.direct(st, F, shapes);
      const counts = {}; let extNow = 0, floodNow = 0;
      for(const id in SD.asg){ const ee = LIB[SD.asg[id].fx]; if(ee.ext) extNow++; if(ee.flood) floodNow++; }
      maxExt = Math.max(maxExt, SD.mode === 'free' ? extNow : 0); extBeats += extNow; floodBeats += floodNow ? 1 : 0;
      for(const id in SD.asg){
        const g = LIB[SD.asg[id].fx].g;
        hist[g] = (hist[g] || 0) + 1; counts[g] = (counts[g] || 0) + 1;
        const fxNow = SD.asg[id].fx;
        if(lastG[id] && lastG[id].fx !== fxNow){ changes++; if(lastG[id].g === g && SD.mode === 'free' && !SD.travel && LIB[fxNow].cat !== 'travel' && LIB[lastG[id].fx].cat !== 'travel') repeats++; }
        lastG[id] = { fx: fxNow, g };
      }
      if(SD.mode === 'free' && !SD.travel){ let o = 0; for(const g in counts) if(counts[g] > 2) o++; if(o){ over++; } overBeats++; }
    }
    const tot = Object.values(hist).reduce((x, y) => x + y, 0);
    const res = { minutes: minutes || 10, beats, shapes: shapes.length, grammarShare: {}, changes, sameGrammarRepeats: repeats, freeBeatsOverTwoPerGrammar: over, freeBeats: overBeats, transitions: Object.assign({}, SD.xCount), maxSpillOverShapesInFreeMode: maxExt, avgSpillOverShapes: +(extBeats / beats).toFixed(2), beatsWithParticleFlood: floodBeats };
    GRAMMARS.forEach(g => { res.grammarShare[g] = +((hist[g] || 0) / tot * 100).toFixed(1); });
    const totNT = tot - (hist.travel || 0); res.perShapeGrammarShare = {};
    GRAMMARS.forEach(g => { if(g !== 'travel') res.perShapeGrammarShare[g] = +((hist[g] || 0) / Math.max(totNT, 1) * 100).toFixed(1); });
    const k2 = JSON.parse(keep); Object.assign(SD, k2); Object.assign(SD, keepRefs); SD.lastXName = origX;
    return res;
  },
  // test / debug hook (headless screenshots, console): 'psy' | 'techno' | 'drop' | 'breakdown' | 'build' | 'travel:<id>' | 'fx:<id>' | 'free'
  test(what){
    const st = SD.lastSt, F = SD.lastF, shapes = SD.lastShapes; if(!st) return 'not running';
    if(what === 'unfreeze'){ SD.frozen = false; return 'ok'; }
    if(what === 'monster' || what === 'monster-build'){ startMonster(st, F, shapes, what === 'monster' ? 'force' : 'build'); return JSON.stringify(SD.monster && SD.monster.roles); }
    if(what === 'roar'){ if(SD.monster){ SD.monster.roarT0 = st.beatPos; SD.whiteT0 = st.beatPos; } return 'roar'; }
    SD.frozen = true;                                   // hold the tested look (director paused until test('unfreeze'))
    const S2 = Object.assign({}, st);
    if(what === 'psy' || what === 'techno'){ SD.forceFl = what; S2.flavor = what; SD.mode = 'free'; SD.travel = null; newPal(S2); SD.palT0 = st.beatPos - 8; assignSet(shapes, S2, F, { dur: 0 }); }
    else if(what === 'free'){ SD.forceFl = null; SD.mode = 'free'; SD.travel = null; assignSet(shapes, st, F, { dur: 0 }); }
    else if(what === 'drop' || what === 'breakdown') API.event(what, S2, F, shapes);
    else if(what === 'build'){ SD.mode = 'build'; startTravel(Object.assign(S2, { build: .6 }), F, shapes, 'build', 64); }
    else if(what.indexOf('travel:') === 0 || what.indexOf('fx:') === 0){
      const id = what.split(':')[1], i = LIB.findIndex(e => e.id === id); if(i < 0) return 'unknown ' + id;
      if(LIB[i].cat === 'travel'){ SD.travel = { fx: i, t0: st.beatPos, until: st.beatCount + 64, moment: 'any' }; pickFocus(shapes, 'any'); }
      const seed = { seed: Math.random(), v: Math.random(), d: 1 };
      shapes.forEach(({ info }) => { if(LIB[i].cat === 'travel' || (LIB[i].suits[info.cls] || 0) > 0) setFx(info, i, st.beatPos, 0, 0, seed); });
    }
    return Object.keys(SD.asg).map(id => (SD.info[id] ? SD.info[id].name : id) + '=' + LIB[SD.asg[id].fx].id).join(', ');
  },
  // transition test: re-pick every shape with transition style xm (use SD.forceXT to scrub it)
  testTrans(xm){
    const st = SD.lastSt, F = SD.lastF, shapes = SD.lastShapes; if(!st) return 'not running';
    SD.frozen = true; SD.mode = 'free'; SD.travel = null;
    assignSet(shapes, st, F, { trans: { xm, dur: 4, t0: st.beatPos, stagger: 0 } });
    return XNAMES[xm];
  },
  // contact sheet: assign a specific effect to a specific shape id (no transition)
  setShape(id, fxId){ const i = LIB.findIndex(e => e.id === fxId); const inf = SD.info && SD.info[id]; if(i < 0 || !inf || !SD.lastSt) return false; setFx(inf, i, SD.lastSt.beatPos, 0, 0); SD.preview[id] = SD.lastSt.beatCount + 9999; return true; },
  name(i){ return LIB[i] ? LIB[i].id : '?'; },
  debug(){ const s = SD.out; if(!s) return ''; return `shapefx ${API.status().ok}/${LIB.length} fx  pal ${s.pal}  mode ${s.mode}${s.tr ? '  travel ' + LIB[s.tr.fx].id : ''}\n`; }
};
const strokeJobs = [];
// a drawing that suits the host object (window: cosmic / creature, round: symbol, table: organic, door: creature)
function pickDrawing(info, e){
  const S = A.STROKES, tags = { window: ['cosmic', 'creature'], pane: ['cosmic', 'creature'], round: ['symbol', 'cosmic'], table: ['organic', 'object'], door: ['creature', 'organic'], shelf: ['object'] }[info.kind] || ['organic', 'cosmic', 'creature', 'symbol'];
  let pool = [];
  tags.forEach(tg => { if(S.byTag && S.byTag[tg]) pool = pool.concat(S.byTag[tg]); });
  // never letters / digits / text-like glyphs (party rule) and no hand gestures
  pool = pool.filter(i => S.lib[i] && !/hand|finger|fist|text|letter|digit|number|font|alphabet|word|sign/i.test((S.lib[i].name || '') + ' ' + (S.lib[i].id || '')));
  if(!pool.length && S.pickPool) pool = S.pickPool((SD.lastSt && SD.lastSt.flavor) || 'psy', 8) || [];
  if(!pool.length) return 0;
  return pool[(Math.random() * pool.length) | 0];
}
function hashI(i){ const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function sig(st, sfx, name){
  switch(name){
    case 'kick': return st.kick || 0; case 'snare': return st.snare || 0; case 'hat': return st.hat || 0;
    case 'bass': return sfx.mus ? sfx.mus.bass : (st.L && st.L[0] ? st.L[0].bass : 0);
    case 'acid': return sfx.mus ? sfx.mus.acid * 1.3 : 0; case 'build': return st.build || 0; case 'energy': return st.energy || 0;
    case 'mid': return sfx.mus ? sfx.mus.mid : 0; case 'high': return sfx.mus ? sfx.mus.high : 0; case 'none': return 0;
  }
  return 0;
}
function setU(P, st, sfx, g, ps, first){
  const d = g.d, info = g.info, e = LIB[ps.fx], rm = g.room;
  const u = n => U(P, n);
  gl.uniform2fv(u('u_pts'), d.P); gl.uniform1i(u('u_n'), d.n);
  gl.uniform2fv(u('u_hole'), d.H); gl.uniform1i(u('u_nh'), d.nh);
  gl.uniform4f(u('u_bbox'), d.bbox[0], d.bbox[1], d.bbox[2], d.bbox[3]);
  gl.uniform2f(u('u_pole'), d.pole[0], d.pole[1]);
  gl.uniform1f(u('u_perim'), d.perim); gl.uniform1f(u('u_inset'), d.inset);
  gl.uniform1i(u('u_quad'), d.quad ? 1 : 0); gl.uniformMatrix3fv(u('u_qinv'), false, d.qinvQ);
  gl.uniform2f(u('u_origin'), g.rg.x, 0); gl.uniform2f(u('u_rsize'), g.rg.w, g.rg.H);
  gl.uniform3fv(u('u_wc'), rm.wc); gl.uniform3fv(u('u_wo'), rm.wo); gl.uniform3fv(u('u_wu'), rm.wu); gl.uniform1f(u('u_sOff'), rm.sOff); gl.uniform1f(u('u_sDir'), rm.sDir);
  gl.uniform1f(u('u_asp'), d.quad ? clamp(info.m.aspect, .02, 50) : 1); gl.uniform1f(u('u_cpx'), d.cpx); gl.uniform1f(u('u_bw'), g.bw);
  gl.uniform1i(u('u_edge'), info.edge ? 1 : 0);
  gl.uniform1f(u('u_time'), st.t % 10000); gl.uniform1f(u('u_bp'), st.beatPos % 1024); gl.uniform1f(u('u_beat'), st.beat);
  gl.uniform1f(u('u_kick'), st.kick || 0); gl.uniform1f(u('u_snare'), st.snare || 0); gl.uniform1f(u('u_hat'), st.hat || 0);
  gl.uniform1f(u('u_bass'), sig(st, sfx, 'bass')); gl.uniform1f(u('u_acid'), sig(st, sfx, 'acid')); gl.uniform1f(u('u_build'), st.build || 0);
  gl.uniform1f(u('u_drop'), st.drop || 0); gl.uniform1f(u('u_energy'), st.energy || 0);
  const r = e.route;
  gl.uniform1f(u('u_punch'), sig(st, sfx, r.punch)); gl.uniform1f(u('u_body'), sig(st, sfx, r.body)); gl.uniform1f(u('u_hit'), sig(st, sfx, r.hit));
  gl.uniform1f(u('u_air'), sig(st, sfx, r.air)); gl.uniform1f(u('u_warp'), sig(st, sfx, r.warp)); gl.uniform1f(u('u_rise'), sig(st, sfx, r.rise));
  gl.uniform1f(u('u_seed'), ps.seed); gl.uniform1f(u('u_var'), ps.v); gl.uniform1f(u('u_dir'), ps.d);
  gl.uniform3fv(u('u_c1'), sfx.c1); gl.uniform3fv(u('u_c2'), sfx.c2); gl.uniform3fv(u('u_ca'), sfx.ca);
  // white full-shape flash only on big moments (drop / kick return / party start), on the drop beat itself
  const wAge = st.beatPos - (sfx.wt || -99);
  gl.uniform1f(u('u_white'), first ? Math.max(wAge >= 0 && wAge < 1.5 ? .85 * Math.exp(-wAge * 3.2) : 0, st.strobe || 0) : 0);   // + the STROBE (S): mapped shapes flash with the show
  gl.uniform1f(u('u_amt'), st.master === undefined ? 1 : st.master);
  gl.uniform1f(u('u_alpha'), first && g.opaque ? 1 : 0);
  gl.uniform1f(u('u_ember'), first && info.edge ? (st.ember || 0) : 0);
  gl.uniform1i(u('u_xmode'), ps.xm | 0); gl.uniform1f(u('u_xt'), ps.xt); gl.uniform1f(u('u_xinv'), ps.inv);
  gl.uniform1f(u('u_ord'), info.ord); gl.uniform1f(u('u_N'), info.N); gl.uniform1f(u('u_gi'), info.gi); gl.uniform1f(u('u_gn'), info.gn);
  gl.uniform3fv(u('u_sc'), info.wp); gl.uniform1f(u('u_ss'), info.ws); gl.uniform1f(u('u_rperim'), rm.perim);
  const f = sfx.focus || info.wp.concat([info.ws]);
  gl.uniform3f(u('u_focus'), f[0], f[1], f[2]); gl.uniform1f(u('u_fs'), f[3]);
  gl.uniform1f(u('u_t0'), ps.t0 % 1024);
  const pr = sfx.pair || [0, 1];
  gl.uniform4f(u('u_tv'), pr[0], pr[1], 0, 0); gl.uniform1f(u('u_hitc'), sfx.hc || 0);
  if(d.samp) gl.uniform2fv(u('u_samp'), d.samp);
  const vp = g.vp || d.pole; gl.uniform2f(u('u_vp'), vp[0], vp[1]);
  const lk = g.link; gl.uniform4f(u('u_link'), lk ? lk[0] : 0, lk ? lk[1] : 0, lk ? 1 : 0, lk ? lk[2] : 0);
  if(sfx.mon && e.monster){ const mu = monsterUniforms(sfx.mon, st, info.id); gl.uniform4fv(u('u_mon'), mu[0]); gl.uniform4fv(u('u_mon2'), mu[1]); const rr = sfx.mon.roles[info.id]; gl.uniform4f(u('u_tv'), pr[0], pr[1], rr && rr[2] ? rr[2] : 1, 0); }
  gl.uniform1f(u('u_xdur'), g.xdur || 1); gl.uniform1f(u('u_sz'), Math.max(info.m.w, .05));
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, g.fftTex || null); gl.uniform1i(u('u_fft'), 3);
  let tex = null;
  if(e.tex && A.TEX){ const id = A.TEX.pick ? (g.s._texId || (g.s._texId = A.TEX.pick(st.show, st.flavor))) : null; const te = id ? A.TEX.get(id) : null; tex = te ? te.tex : null; if(!te) g.s._texId = null; }
  gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tex || (A.TEX && A.TEX.fallback) || g.fftTex || null); gl.uniform1i(u('u_tex'), 4); gl.uniform1f(u('u_texOk'), tex ? 1 : 0);
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, g.roomTex || null); gl.uniform1i(u('u_room'), 5);
  gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, ps.gen ? ps.gen.t : (g.roomTex || null)); gl.uniform1i(u('u_gen'), 6); gl.uniform1f(u('u_genOk'), ps.gen ? 1 : 0);
  gl.uniform2f(u('u_tsize'), g.tsize ? g.tsize[0] : 1, g.tsize ? g.tsize[1] : 1);
  gl.activeTexture(gl.TEXTURE0);
}
A.SHAPEFX = API;
A.SHAPEFX_DEF = def;
})();
