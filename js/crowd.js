// aeiou visualizer - NEON DANCERS & EUPHORIA (20 patterns): vague glowing dancers (no faces, no detail - light in the shape of people) dancing REAL motion
// capture (CMU Graphics Lab Motion Capture Database: modern dance, salsa, Charleston). One dancer splits into 3, 5, then 9
// (each emerging from the centre with different moves), then they merge back - over 32 bars. Euphoric rays + rising sparkles.
// Data: assets/dancers/crowd_pose.json (17 joints x frames, xyz; six takes stacked; take table baked into the shader below).
window.AEIOU = window.AEIOU || {};
(function(){
const A = AEIOU;
const CR = {
  d: null, t: null,
  load(){ fetch('assets/dancers/crowd_pose.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(d => { if(d && d.frames && d.frames.length) this.d = d; }).catch(() => {}); },
  ready(){ return !!this.d; },
  tex(gl){
    if(this.t) return this.t;
    const d = this.d; if(!d) return null;
    const n = 17, f = d.frames.length, buf = new Float32Array(n * f * 3);
    d.frames.forEach((fr, j) => buf.set(fr.slice(0, n * 3), j * n * 3));
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB32F, n, f, 0, gl.RGB, gl.FLOAT, buf);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return (this.t = { t, w: n, h: f });
  }
};
A.CROWD = CR; CR.load();

const ENGINE = `uniform sampler2D u_tex;
uniform vec2 u_tdim;                        // 0 until the motion data is loaded
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float tStart(int i){ return i == 0 ? 0. : i == 1 ? 222. : i == 2 ? 370. : i == 3 ? 575. : i == 4 ? 1101. : 1957.; }
float tLen(int i){ return i == 0 ? 222. : i == 1 ? 148. : i == 2 ? 205. : i == 3 ? 526. : i == 4 ? 856. : 140.; }
// A POSE = vec3(frame A, frame B, weight of B): the dance never jumps.
//  - LOOP SEAM: a take plays its frames, its last beat (15 frames) CROSSFADES into its first beat (a seamless loop, no restart).
//  - TAKE SWITCH (tk below, every 128 beats): for 2 beats the old take's dance blends into the new one.
int gTP = 0; float gSw = 99.;                                 // per dancer: the previous take and beats since the switch (set by tk)
float tauOf(int take, float beats){ float L = tLen(take) - 1.; return mod(beats * 15., L - 15.); }
vec3 frAt(int take, float beats){
  float L = tLen(take) - 1., B = 15., tau = tauOf(take, beats), s0 = tStart(take);
  if(gSw < 2.) return vec3(s0 + tau, tStart(gTP) + tauOf(gTP, beats), 1. - smoothstep(0., 2., gSw));
  return tau < B ? vec3(s0 + tau, s0 + L - B + tau, 1. - tau / B) : vec3(s0 + tau, s0 + tau, 0.);
}
vec2 Jr(int j, float fr){ int f0 = int(floor(fr)); return mix(texelFetch(u_tex, ivec2(j, f0), 0).xy, texelFetch(u_tex, ivec2(j, f0 + 1), 0).xy, fr - float(f0)); }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0., 1.)); }
// distance to a vague human figure (figure units: hips ~ -0.1, head ~ +0.75, feet ~ -0.9); < 0 inside the limbs
vec2 J(int j, vec3 pr){ return mix(Jr(j, pr.x), Jr(j, pr.y), pr.z); }
float bodySD(vec2 q, vec3 fr){
  vec2 hd = J(0, fr), ls = J(5, fr), rs = J(6, fr), le = J(7, fr), re = J(8, fr), lw = J(9, fr), rw = J(10, fr);
  vec2 lh = J(11, fr), rh = J(12, fr), lk = J(13, fr), rk = J(14, fr), la = J(15, fr), ra = J(16, fr);
  vec2 ms = (ls + rs) * .5, mh = (lh + rh) * .5;
  float d = length(q - hd - vec2(0., .05)) - .075;
  d = min(d, sdSeg(q, ms, hd) - .008);
  d = min(d, sdSeg(q, mix(ms, mh, .08), mh) - .065);
  d = min(d, sdSeg(q, ls, rs)); d = min(d, sdSeg(q, lh, rh) - .01);
  d = min(d, sdSeg(q, ls, le)); d = min(d, sdSeg(q, le, lw));
  d = min(d, sdSeg(q, rs, re)); d = min(d, sdSeg(q, re, rw));
  d = min(d, sdSeg(q, lh, lk) - .014); d = min(d, sdSeg(q, lk, la) - .004);
  d = min(d, sdSeg(q, rh, rk) - .014); d = min(d, sdSeg(q, rk, ra) - .004);
  return d - .022;                                                   // fuller limbs: glowing people, not wire figures
}
vec3 drawDancer(vec2 q, int take, float beats, vec3 c, float h){
  vec3 fr = frAt(take, beats);
  float sd = bodySD(q, fr);
  vec3 col = vec3(0.);
#if STYLE == 0
  float d = max(sd, 0.); col = c * (exp(-d * d / 8.1e-5) * 1.05 + pow(.025 / (d + .025), 2.) * .32);
#elif STYLE == 1
  col = c * (smoothstep(.012, .0, sd) * 1.2 + pow(.012 / (max(sd, 0.) + .012), 2.) * .2);
#elif STYLE == 2
  float d = max(sd, 0.); col = c * (exp(-d * d / 6.e-5) * .8 + pow(.02 / (d + .02), 2.) * .2);
  float tr = 1e9; vec2 a1 = J(9, fr), a2 = J(10, fr), a3 = J(15, fr), a4 = J(16, fr);
  for(int k = 1; k <= 7; k++){
    vec3 f2 = frAt(take, beats - float(k) * .13);
    vec2 b1 = J(9, f2), b2 = J(10, f2), b3 = J(15, f2), b4 = J(16, f2);
    tr = min(tr, min(min(sdSeg(q, a1, b1), sdSeg(q, a2, b2)), min(sdSeg(q, a3, b3), sdSeg(q, a4, b4))) + float(k) * .0025);
    a1 = b1; a2 = b2; a3 = b3; a4 = b4;
  }
  col += pal(h + .4) * (exp(-tr * tr / 1.2e-4) * .9 + pow(.015 / (tr + .015), 2.) * .25);
#elif STYLE == 3
  vec2 g = q * 75.; vec2 gi = floor(g), gf = fract(g) - .5;
  float r = hash21(gi + floor(beats * 2.) * 13.1);
  col = c * (smoothstep(.4, .1, length(gf)) * step(sd, .015) * step(.12, r) * (1.1 + .7 * r) + exp(-max(sd, 0.) * 30.) * .1);
#elif STYLE == 4
  col = c * (smoothstep(.01, -.01, sd) * .22 + smoothstep(.014, 0., abs(sd)) * 1.2 + pow(.02 / (max(sd, 0.) + .02), 2.) * .15);
#elif STYLE == 5
  col = c * (smoothstep(.012, 0., abs(sd)) * 1.15 + pow(.016 / (max(sd, 0.) + .016), 2.) * .15);
  for(int k = 1; k <= 2; k++){ float se = bodySD(q, frAt(take, beats - float(k) * .3)); col += pal(h + .22 * float(k)) * smoothstep(.01, 0., abs(se)) * (.55 / float(k)); }
#endif
#if BACK == 4
  float hb = exp(-fract(u_beatPos) * 3.);
  col += pal(h + .5) * smoothstep(.012, 0., abs(length(q - vec2(0., -.05)) - (.95 + .06 * hb))) * (.25 + .35 * hb);
#endif
  return col;
}
vec3 dancerAt(vec2 p, vec2 pos, float sc, int take, float beats, float h, float al, bool mir){
  if(al < .01) return vec3(0.);
  vec2 q = (p - pos) / (sc * (1. + .025 * u_kick));
  if(abs(q.x) > 1.05 || q.y < -1.2 || q.y > 1.1) return vec3(0.);
  if(mir) q.x = -q.x;
  return drawDancer(q, take, beats, pal(h), h) * al;
}
int tk(float i){                                              // (also remembers the previous take: the switch blends over 2 beats)
  float blk = floor(u_beatPos / 128.);
  gTP = int(mod(i + (blk - 1.) * 2. + floor(hS(9.) * 6.), 6.)); gSw = u_beatPos - blk * 128.;
  return int(mod(i + blk * 2. + floor(hS(9.) * 6.), 6.)); }
vec3 crowd(vec2 p){
  vec3 col = vec3(0.);
  float t = u_mtime, h0 = .06 + .03 * sin(t * .2), gap = u_aspect * .17;
#if LAYOUT == 0
  col += dancerAt(p, vec2(0., .01), .44, tk(0.), u_beatPos, h0, 1., hS(1.) > .5);
#elif LAYOUT == 1
  float k = fract(u_beatPos / 128.);
  float a3 = smoothstep(.17, .26, k), a5 = smoothstep(.41, .5, k), a9 = smoothstep(.65, .74, k), mg = smoothstep(.9, .99, k);
  for(int i = 0; i < 9; i++){
    float fi = float(i), al, x, y = 0., sc = .27;
    if(i == 0){ al = 1.; x = 0.; } else if(i < 3){ al = a3; x = (i == 1 ? -1. : 1.) * gap * a3; }
    else if(i < 5){ al = a5; x = (i == 3 ? -2. : 2.) * gap * a5; } else { al = a9 * .6; x = (fi - 6.5) * gap * .95 * a9; y = .07; sc = .2; }
    x *= 1. - mg; if(i > 0) al *= 1. - mg;
    col += dancerAt(p, vec2(x, y + .02), sc, tk(fi), u_beatPos + fi * .37, h0 + fi * .11, al, mod(fi, 2.) > .5);
  }
#elif LAYOUT == 2
  for(int i = 0; i < 7; i++){
    float fi = float(i), z = fi / 6., sc = mix(.36, .1, z);
    vec2 pos = vec2(mix(u_aspect * .3, -u_aspect * .32, pow(z, .8)), mix(-.02, .2, z));
    col += dancerAt(p, pos, sc, tk(fi), u_beatPos + fi * .25, h0 + fi * .09, mix(1., .35, z), mod(fi, 2.) > .5);
  }
#elif LAYOUT == 3
  for(int i = 0; i < 7; i++){
    float fi = float(i), a = t * .12 + fi * TAU / 7., zc = cos(a);
    vec2 pos = vec2(sin(a) * u_aspect * .3, .05 - .06 * zc);
    col += dancerAt(p, pos, .2 * (1. + .35 * zc), tk(fi), u_beatPos + fi * .5, h0 + fi * .14, .4 + .6 * (zc * .5 + .5), mod(fi, 2.) > .5);
  }
#elif LAYOUT == 4
  float N = 6., ang = atan(p.y, p.x) + t * .05, sa = TAU / N, r = length(p);
  float a = mod(ang, sa) - sa * .5;
  vec2 kq = vec2(r * sin(a), r * cos(a));
  col += dancerAt(kq, vec2(0., .3), .14, tk(0.), u_beatPos, h0 + floor(ang / sa) * .08, 1., false);
#elif LAYOUT == 5
  col += dancerAt(p, vec2(-gap * .55, .01), .38, tk(0.), u_beatPos, h0, 1., false);
  col += dancerAt(p, vec2(gap * .55, .01), .38, tk(0.), u_beatPos - .5, h0 + .45, 1., true);
#elif LAYOUT == 6
  col += dancerAt(p, vec2(0., .08), .58, tk(0.), u_beatPos, h0 + .5, .4, false);
  for(int i = 0; i < 9; i++){ float fi = float(i); col += dancerAt(p, vec2((fi - 4.) * u_aspect * .1, -.33), .1, tk(fi + 1.), u_beatPos + fi * .3, h0 + fi * .1, .9, mod(fi, 2.) > .5); }
#elif LAYOUT == 7
  for(int i = 0; i < 9; i++){ float fi = float(i);
    col += dancerAt(p, vec2((fi - 4.) * u_aspect * .105, .0), .19, tk(0.), u_beatPos - fi * .22, h0 + fi * .06, 1., false); }
#endif
  return col;
}
vec3 backdrop(vec2 p){
  float t = u_mtime; vec3 col = vec3(0.);
#if BACK == 0
  vec2 o = p - vec2(0., -.62);
  col += pal(.08 + .05 * sin(t * .1)) * pow(abs(sin(atan(o.x, o.y) * 9. + t * .15)), 24.) * exp(-length(o) * 1.6) * (.35 + .4 * u_bass) * .35 * smoothstep(-.6, .4, p.y);
  vec2 e = vec2(p.x * 22., p.y * 22. - t * 1.8); vec2 ci = floor(e), cf = fract(e) - .5;
  if(hash21(ci + 3.) > .965){ vec2 so = (hash22(ci) - .5) * .5; col += pal(hash21(ci) * .5) * smoothstep(.1, 0., length(cf - so)) * .6; }
#elif BACK == 1
  vec2 sp = p - vec2(0., -.3); float r = length(sp);
  float sun = smoothstep(.27, .265, r) * step(-.3, p.y) * step(.5, fract((p.y + .3) * 14. - t * .3) + smoothstep(.0, .25, p.y + .3) * .6);
  col += pal(.02) * sun * .55 + pal(.1) * smoothstep(.015, 0., abs(r - .27)) * step(-.3, p.y) * .8 + pal(.05) * .03 / (r + .05) * .4;
  col += pal(.6) * smoothstep(.006, 0., abs(p.y + .3)) * .6;
#elif BACK == 2
  float kb = exp(-fract(u_beatPos) * 2.5);
  vec2 e = vec2(atan(p.y, p.x) * 6., length(p) * 18. - fract(u_beatPos) * 9.); vec2 ci = floor(e), cf = fract(e) - .5;
  if(hash21(ci + floor(u_beatPos)) > .93) col += pal(hash21(ci * 1.7)) * smoothstep(.25, 0., length(cf)) * kb * .9;
#elif BACK == 3
  float fy = -.42;
  if(p.y < fy){ col += crowd(vec2(p.x, 2. * fy - p.y)) * .22 * smoothstep(-.75, fy, p.y); col += pal(.6) * smoothstep(.004, 0., abs(fract(p.x * 4. / (fy - p.y + .2)) - .5) - .48) * .15 * smoothstep(-.7, fy, p.y); }
  col += pal(.5) * smoothstep(.005, 0., abs(p.y - fy)) * .5;
#elif BACK == 4
  col += pal(.55) * .015 / (abs(p.y + .45) + .015) * .15;
#endif
  return col;
}
vec3 gen(vec2 p){
  if(u_tdim.y < 1.) return vec3(0.);
  return (backdrop(p) + crowd(p)) * (1. + .35 * u_drop);
}
`;
// the portfolio: formation x style x euphoric backdrop. Layouts: 0 solo, 1 one->many split, 2 row in perspective, 3 carousel, 4 kaleidoscope,
// 5 duet, 6 giant + crowd, 7 wave in canon. Styles: 0 glow, 1 tube, 2 light painting, 3 particles, 4 silhouette, 5 echoes.
// Backdrops: 0 rays + sparkles, 1 sunrise, 2 confetti, 3 mirror floor, 4 halos.
[['CR_SPLIT_GLOW', 1, 0, 0], ['CR_SOLO_PAINT', 0, 2, 0], ['CR_SOLO_ECHO', 0, 5, 3], ['CR_SOLO_DOTS', 0, 3, 2], ['CR_ROW_GLOW', 2, 0, 1], ['CR_ROW_TUBE', 2, 1, 3], ['CR_CAROUSEL', 3, 0, 0], ['CR_CAROUSEL_PAINT', 3, 2, 2], ['CR_KALEIDO', 4, 1, 0], ['CR_KALEIDO_ECHO', 4, 5, 4], ['CR_DUET', 5, 4, 3], ['CR_DUET_PAINT', 5, 2, 1], ['CR_GIANT', 6, 0, 0], ['CR_GIANT_DOTS', 6, 3, 2], ['CR_WAVE', 7, 1, 1], ['CR_WAVE_ECHO', 7, 5, 0], ['CR_SPLIT_SIL', 1, 4, 4], ['CR_SPLIT_PAINT', 1, 2, 2], ['CR_ROW_DOTS', 2, 3, 0], ['CR_SOLO_HALO', 0, 4, 4]].forEach(([name, L, S, B]) => A.GENS.push({
  name, style: 'graphic', energy: .75, cost: 2, prim: .55, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .25, zoom: 1.0, orient: true, crowd: true,
  flv: { psy: 1, techno: 1, peak: 1.2 }, src: `#define LAYOUT ${L}\n#define STYLE ${S}\n#define BACK ${B}\n` + ENGINE }));
})();
