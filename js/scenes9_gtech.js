// aeiou visualizer - generator expansion IX: GRAPHIC GENOMES / TECHNO (all text-free, names prefixed G_T)
// Every entry is a FAMILY: u_gene (fixed per appearance) is decoded into a genome of >= 4 independent discrete axes
// (grid / motif / density / rhythm / motion / line-vs-fill / palette mapping / symmetry), so each pick looks like a new cousin.
// u_seed (slow drift) is only ever used for continuous phase offsets. Neon on black, fwidth AA, colour only via pal().
// Each entry carries flavor weights (flv: psy, techno, peak) and SMART affinity
// (aff: energy, bright, rough, dense, perc, acid, sinister, organic).
window.AEIOU = window.AEIOU || {};

(function(){
const NEW = [
// ------------------------------------------------------------------ G_TMOIRE: two line gratings interfere inside windows; genome = grating types, density, motion, combine mode, centres, window
{ name: 'G_TMOIRE', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 1, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.7, 1.2, .6], aff: [.5, .5, .3, .7, .5, .4, .5, .1], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
float mo_v(vec2 q, float t, float f, out float g){
  float r = length(q);
  if(t < .5){ g = f; return q.x * f; }
  if(t < 1.5){ g = f; return r * f; }
  if(t < 2.5){ float N = floor(f * 1.2); g = N / (TAU * max(r, 1e-3)); return atan(q.y, q.x) / TAU * N; }
  g = f * 1.2; return max(abs(q.x), abs(q.y)) * f;
}
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float tA = gI(1., 4.), tB = gI(2., 4.);
  if(tA < .5 && tB < .5) tB = 1.;
  float f = mix(18., 32., gG(3.)) * (1. + .25 * u_build);
  float mv = gI(4., 3.), mode = gI(5., 2.), nc = 1. + 2. * gI(7., 2.), win = gI(8., 3.);
  float c0 = gG(6.);
  float cw = 2. * W / nc;
  float ci = floor((p.x + W) / cw);
  vec2 q = nc < 1.5 ? p : vec2(mod(p.x + W, cw) - cw * .5, p.y);
  float sgn = mod(ci, 2.) * 2. - 1.;
  float st = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  float t = u_mtime;
  vec2 o = vec2(0.); float ang = 0., z = 1.;
  if(mv < .5){ o = vec2(sin(t * .41 + u_seed * 6.), cos(t * .29)) * vec2(.1, .06); ang = .1 * sin(t * .07); }
  else if(mv < 1.5){ ang = st * PI / 24. * sgn; o = vec2(cos(st * 2.1), sin(st * 1.3)) * .04; }
  else { z = 1. + .1 * sin(t * .5 + ci * 2.); ang = .4 * sin(t * .11 + u_seed * 3.); }
  z *= 1. + .012 * u_kick;
  vec2 qb = rot(ang) * (q - o) * z;
  vec2 qa = rot(-ang * .3) * q;
  float gA, gB;
  float vA = mo_v(qa, tA, f, gA), vB = mo_v(qb, tB, f * (1. + .05 * sgn), gB);
  float fa = px * gA, fb = px * gB * z;
  float okA = 1. - smoothstep(.18, .4, fa), okB = 1. - smoothstep(.18, .4, fb);
  // window: discs / band / annulus - the interference lives inside, the rest is black
  float R = min(cw * .45, .42) * (nc < 1.5 ? 1. : 1.);
  float wd;
  if(win < .5) wd = length(q) - R;
  else if(win < 1.5) wd = abs(p.y) - .15;
  else wd = abs(length(q) - R * .72) - R * .26;
  float wm = 1. - smoothstep(-px, px, wd);
  vec3 cA = pal(c0), cB = pal(c0 + .5);
  vec3 col;
  if(mode < .5){
    float w = .04 + .012 * u_kick;
    float lA = 1. - smoothstep(w - fa, w + fa, abs(fract(vA) - .5));
    float lB = 1. - smoothstep(w - fb, w + fb, abs(fract(vB) - .5));
    lA = mix(.1, lA, okA); lB = mix(.1, lB, okB);
    col = cA * lA * .8 + cB * lB * .8 + mix(cA, cB, .5) * lA * lB * (.6 + 1.2 * u_drop);
  } else {
    float sA = smoothstep(-fa, fa, abs(fract(vA) - .5) - .25);
    float sB = smoothstep(-fb, fb, abs(fract(vB) - .5) - .25);
    sA = mix(.5, sA, okA); sB = mix(.5, sB, okB);
    float x = abs(sA - sB) * (1. - smoothstep(.0, .4, abs(fract(vA * .5) - .5) - .1));
    col = mix(cA, cB, sB) * x * (.8 + .4 * u_drop);
    wm *= step(win, .5) + step(.5, win) * .7;
  }
  col *= wm;
  col += pal(c0 + .25) * (1. - smoothstep(.0018, .0018 + px, abs(wd))) * (.7 + .3 * u_kick);
  return col * (1. + .15 * u_kick);
}`},
// ------------------------------------------------------------------ G_TTRUCHET: thin Truchet line field whose tiles rotate on the beat; genome = tile kind, scale, flip rule, sparsity, period
{ name: 'G_TTRUCHET', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 1, 1, 1, 1, 0, 0], fb: .15, zoom: 1.0,
  flv: [.5, 1.3, .6], aff: [.55, .5, .3, .7, .8, .3, .3, .2], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float kind = gI(1., 4.), rows = 4. + 2. * gI(2., 4.), rule = gI(3., 4.), sparse = gI(4., 2.), c0 = gG(5.), per = 1. + gI(6., 3.);
  vec2 g = p * rows;
  vec2 id = floor(g), f = fract(g) - .5;
  float pc = px * rows;
  float base = floor(hash21(id + floor(u_gene * 97.)) * 4.);
  float dl;
  if(rule < .5) dl = floor(hash21(id * 1.31 + 7.) * per * 4.) / 4.;
  else if(rule < 1.5) dl = -id.x * .25;
  else if(rule < 2.5) dl = mod(id.x + id.y, 2.) * per * .5;
  else dl = -floor(length(id + .5)) * .5;
  float x = (u_beatPos + dl) / per;
  float fb = fract(x) * per;
  float e = smoothstep(0., .32 - .15 * u_build, fb);
  float ang = (base + floor(x) + e) * PI * .5;
  vec2 q = rot(ang) * f;
  float d;
  if(kind < .5) d = min(abs(length(q - .5) - .5), abs(length(q + .5) - .5));
  else if(kind < 1.5) d = abs(q.x - q.y) * .7071;
  else if(kind < 2.5) d = abs(max(max(abs(q.x), abs(q.y)) - .38, (q.x - q.y) * .7071 + .04));
  else { float r = length(q + .5); d = min(abs(r - .45), abs(r - .75)); }
  float lw = .024 + .006 * u_kick;
  float stroke = 1. - smoothstep(lw - pc, lw + pc, d);
  float keep = sparse > .5 ? step(.4, hash21(id * .77 + floor(u_beatPos / 8.))) : 1.;
  float moving = 4. * e * (1. - e);
  float par = mod(floor(x) + base, 2.);
  vec3 ca = pal(c0 + .5 * par);
  vec3 col = ca * stroke * keep * (.9 + .25 * u_kick);
  col += mix(ca, vec3(1.), .4) * moving * stroke * .6;
  float dot0 = 1. - smoothstep(.022 - pc, .022 + pc, length(abs(f) - .5));
  col += pal(c0 + .25) * dot0 * .5;
  col *= 1. + .8 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TBAUHAUS: big flat Bauhaus/Memphis modules in a strict grid; genome = rows, motif set, motion, fill, colours
{ name: 'G_TBAUHAUS', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.1, sec: .9, xf: [8, 0, 1, 0, 1, 0, 0], fb: .1, zoom: 1.0,
  flv: [.5, 1.2, .6], aff: [.55, .6, .2, .5, .8, .2, .2, .2], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
float bh_box(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
float bh_motif(vec2 q, float m){
  if(m < .5) return max(length(q) - .4, q.y);
  if(m < 1.5) return max(length(q + .4) - .8, bh_box(q, vec2(.4)));
  if(m < 2.5) return abs(length(q) - .3) - .08;
  if(m < 3.5) return min(abs(bh_box(q, vec2(.36))) - .05, bh_box(q, vec2(.13)));
  if(m < 4.5) return max(length(q) - .4, (abs(fract(q.y * 4. + .5) - .5) - .2) / 4.);
  if(m < 5.5){ vec2 r = q; r.y += .1; return max(abs(r.x) * .866 + r.y * .5, -r.y) - .26; }
  if(m < 6.5){ float d = length(q - vec2(-.25, .2)) - .13; d = min(d, length(q - vec2(.22, .22)) - .1); return min(d, length(q - vec2(0., -.22)) - .16); }
  vec2 r = q + vec2(0., .38); float rr = length(r);
  return max(max(abs(fract(rr * 5.) - .5) / 5. - .045, rr - .78), max(-r.y, bh_box(q, vec2(.4))));
}
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float rowsN = 1. + gI(1., 3.);
  float mb = gI(2., 8.), mk = 1. + gI(3., 3.);
  float mot = gI(4., 3.), outl = gI(5., 2.), c0 = gG(6.);
  float cs = 1. / rowsN;
  vec2 g = vec2(p.x / cs + .5, (p.y + .5) / cs);
  float W = u_aspect * .5 / cs;
  float ncol = floor(2. * W);
  if(mot > 1.5){ float bar = floor(u_beatPos / 2.) + smoothstep(0., .5, fract(u_beatPos / 2.) * 2.); g.x += bar * (mod(floor(g.y), 2.) * 2. - 1.); }
  vec2 id = floor(g), f = fract(g) - .5;
  float pc = px / cs;
  float h = hash21(id + floor(u_gene * 53.));
  float m = mod(mb + floor(h * 3.) * mk, 8.);
  float ang = floor(hash21(id + 3.7) * 4.) * PI * .5;
  float step16 = mod(floor(u_beatPos * 4.), 16.);
  float slot = mod(id.x + id.y * 5., 16.);
  float hit = step(abs(slot - step16), .5) * exp(-fract(u_beatPos * 4.) * 2.);
  if(mot < .5){ float x = u_beatPos - floor(hash21(id + 1.1) * 4.) * .25; ang += (floor(x) + smoothstep(0., .3, fract(x))) * PI * .5 * step(.5, mod(id.x + id.y, 2.)); }
  float sc = .7 * (1. + .07 * u_kick + .12 * hit * step(.5, mot) * step(mot, 1.5));
  vec2 q = rot(ang) * f / sc;
  float d = bh_motif(q, m) * sc;
  float ci = floor(hash21(id + 9.2) * 3.) / 3.;
  vec3 c = pal(c0 + ci * .66);
  float fill = 1. - smoothstep(-pc, pc, d);
  float edge = 1. - smoothstep(.012 - pc, .012 + pc, abs(d));
  float hitF = mot > .5 && mot < 1.5 ? hit : 0.;
  float filled = outl > .5 ? .2 + .6 * hitF : .6 * step(.5, mod(id.x + id.y, 2.)) + .6 * hitF;
  vec3 col = c * (fill * filled + edge * (outl > .5 ? 1. : .35)) * (.85 + .35 * u_bass);
  col += mix(c, vec3(1.), .4) * fill * hitF * .5;
  vec2 fr = abs(f);
  float frame = 1. - smoothstep(0., pc * 1.5, .5 - max(fr.x, fr.y));
  col += pal(c0 + .5) * frame * step(.42, min(fr.x, fr.y)) * .5;
  col *= 1. + .7 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_THALFTONE: halftone dot screen driven by a hidden field; genome = grid, angle, pitch, field, dot shape, colour map
{ name: 'G_THALFTONE', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 1, 1, 0, 0, 0, 1], fb: .15, zoom: 1.0,
  flv: [.6, 1.2, .6], aff: [.5, .5, .3, .7, .6, .3, .3, .2], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
float ht_field(vec2 c, float fld){
  float W = u_aspect * .5;
  if(fld < .5){ float r = length(c); return pow(.5 + .5 * cos(r * 11. - u_beatPos * TAU * .5 - u_kick * .8), 2.) * smoothstep(2., .15, r); }
  if(fld < 1.5){
    float xs = W * 1.15 * (2. * fract(u_beatPos / 4.) - 1.);
    return exp(-abs(c.x - xs) * 3.) * (.65 + .35 * cos(c.y * 7. + u_mtime)) + exp(-abs(c.x + xs) * 5.) * .6;
  }
  if(fld < 2.5){
    float cx = c.x - clamp(floor(c.x / 1.2 + .5), -1., 1.) * 1.2;
    vec2 q = vec2(cx, c.y);
    float st = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
    float a = atan(q.y, q.x) + st * PI / 6. * (mod(floor(c.x / 1.2 + .5), 2.) * 2. - 1.);
    return pow(.5 + .5 * cos(a * 3.), 3.) * smoothstep(.6, .05, length(q));
  }
  float v = 0.;
  for(int i = 0; i < 5; i++){
    float fi = float(i);
    vec2 cc = vec2((fi - 2.) * .72 + (hash11(fi + floor(u_gene * 31.)) - .5) * .3, (hash11(fi * 3.7 + 1.) - .5) * .4);
    float R = .2 + .14 * hash11(fi + 5.) + .05 * u_kick * step(abs(mod(floor(u_beatPos), 5.) - fi), .5);
    v = max(v, smoothstep(R, R * .2, length(c - cc)));
  }
  return v;
}
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float hexg = gI(1., 2.), ai = gI(2., 3.);
  float ang = ai < .5 ? 0. : (ai < 1.5 ? .2618 : .7854);
  float pitch = 14. + 6. * gI(3., 3.);
  float fld = gI(4., 4.), shp = gI(5., 3.), pm = gI(6., 2.), c0 = gG(7.);
  vec2 q = rot(ang) * p * pitch;
  vec2 cen;
  if(hexg > .5){
    vec2 s = vec2(1., 1.7320508);
    vec2 a = mod(q, s) - s * .5, b = mod(q - s * .5, s) - s * .5;
    cen = q - (dot(a, a) < dot(b, b) ? a : b);
  } else cen = floor(q) + .5;
  vec2 l = q - cen;
  vec2 cp = rot(-ang) * cen / pitch;
  float v = clamp(ht_field(cp, fld), 0., 1.);
  float rad = .38 * sqrt(v) * (1. + .1 * u_kick);
  float d;
  if(shp < .5) d = length(l) - rad;
  else if(shp < 1.5) d = (abs(l.x) + abs(l.y)) * .75 - rad;
  else d = abs(length(l) - rad * .75) - rad * .3;
  float pp = px * pitch;
  float m = (1. - smoothstep(-pp, pp, d)) * step(.02, v);
  vec3 c = pm < .5 ? pal(c0) : mix(pal(c0 + .5), pal(c0), v);
  vec3 col = c * m * (.8 + .4 * u_kick) + pal(c0) * (1. - smoothstep(.04 - pp, .04 + pp, length(l))) * .07;
  col = mix(col, col * 1.6 + vec3(.15) * m, u_drop);
  return col;
}`},
// ------------------------------------------------------------------ G_TCHEVRON: marching chevron bands; genome = direction mode, slope, period, segmentation, step/scroll, lanes
{ name: 'G_TCHEVRON', style: 'graphic', orient: true, energy: .65, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.3, 1.4, .8], aff: [.7, .5, .4, .6, .9, .3, .4, 0], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float orient = gI(1., 4.), ki = gI(2., 3.);
  float k = ki < .5 ? .6 : (ki < 1.5 ? 1.2 : 2.2);
  float per = mix(.13, .26, gG(3.));
  float seg = gI(4., 3.), stepm = gI(5., 2.), lanes = 1. + gI(6., 3.), c0 = gG(7.);
  float lh = 1. / lanes;
  float li = floor((p.y + .5) / lh);
  float ly = (fract((p.y + .5) / lh) - .5) * lh;
  float x = p.x, s = 1.;
  if(orient > .5 && orient < 1.5){ x = abs(p.x); s = -1.; }
  else if(orient > 1.5 && orient < 2.5){ x = abs(p.x); }
  else if(orient > 2.5){ s = mod(li, 2.) * 2. - 1.; }
  float u = s * x + k * abs(ly) * (lanes > 1.5 ? 1. : .7);
  float sp = 1. + u_build * 1.5;
  float tt = stepm > .5 ? (floor(u_beatPos * sp) + smoothstep(0., .3, fract(u_beatPos * sp))) * per * .5
                        : u_mtime * .22 * sp;
  float bv = (u - tt) / per;
  float bi = floor(bv);
  float b = fract(bv) - .5;
  float fwu = fwidth(u) / per;
  float duty = .14 + .05 * u_kick + .12 * u_drop;
  float d = abs(b) - duty;
  float col1;
  if(seg < .5) col1 = 1. - smoothstep(-fwu, fwu, d);
  else if(seg < 1.5) col1 = 1. - smoothstep(.025 - fwu, .025 + fwu, abs(d));
  else {
    float kk = sqrt(1. + k * k);

    float al = abs(ly) * kk;
    float sp = per * .7;
    vec2 dq = vec2(b * per / kk, (fract(al / sp) - .5) * sp);
    float r = length(dq) - per * (.08 + .03 * u_kick);
    col1 = 1. - smoothstep(-px * 1.2, px * 1.2, r);
  }
  float par = mod(bi, 2.);
  vec3 c = pal(c0 + .5 * par);
  float lead = step(mod(bi - floor(u_beatPos * sp), 6.), .5);
  vec3 col = c * col1 * (.6 + .5 * lead * bpulse(3.) + .3 * u_kick);
  float sepd = abs(fract((p.y + .5) / lh + .5) - .5) * lh;
  col += pal(c0 + .25) * (1. - smoothstep(.002, .002 + px, sepd)) * step(1.5, lanes) * .5;
  col *= 1. + .6 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TROTSQ: lattice of thin glyph-outlines snapping through rotations; genome = shape, rotation amount, stagger, scale, inner fill, colour map
{ name: 'G_TROTSQ', style: 'graphic', orient: true, energy: .6, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 1, 1, 0, 1, 0, 0], fb: .15, zoom: 1.0,
  flv: [.3, 1.4, .6], aff: [.6, .5, .3, .6, .9, .2, .3, 0], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
float rs_box(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float shp = gI(1., 4.), amt = gI(2., 3.), stg = gI(3., 4.), rows = 3. + gI(4., 4.), inn = gI(5., 2.), cm = gI(6., 2.), c0 = gG(7.);
  vec2 g = p * rows;
  vec2 id = floor(g), f = fract(g) - .5;
  float dl;
  if(stg < .5) dl = id.x * .125;
  else if(stg < 1.5) dl = mod(id.x + id.y, 2.) * .5;
  else if(stg < 2.5) dl = floor(length(id + .5)) * .25;
  else dl = floor(hash21(id + floor(u_gene * 71.)) * 8.) * .25;
  float rate = 1. + step(.5, u_build);
  float x = u_beatPos * rate - dl;
  float n = floor(x), e = smoothstep(0., .35, fract(x));
  vec2 q = f;
  if(amt < .5) q = rot((n + e) * PI * .25) * q;
  else if(amt < 1.5) q = rot((n + e) * PI * .5) * q;
  else { float c = cos(PI * (n + e)); q.x /= max(abs(c), .04); }
  float s = .25 * (1. + .05 * u_kick * (1. - e));
  float d, di;
  if(shp < .5){ d = rs_box(q, vec2(s)); di = rs_box(q, vec2(s * .3)); }
  else if(shp < 1.5){ d = min(abs(rs_box(q, vec2(s))), abs(rs_box(q, vec2(s * .55)))); di = rs_box(q, vec2(s * .2)); }
  else if(shp < 2.5){ d = min(rs_box(q, vec2(s, s * .3)), rs_box(q, vec2(s * .3, s))); di = rs_box(q, vec2(s * .14)); }
  else { d = min(rs_box(q - vec2(-s * .65, 0.), vec2(s * .35, s)), rs_box(q - vec2(0., -s * .65), vec2(s, s * .35))); di = length(q - vec2(s * .4)) - s * .2; }
  float aa = max(fwidth(d), px * rows * .5);
  float edge = 1. - smoothstep(.013 - aa, .013 + aa, abs(d));
  float fill = (1. - smoothstep(-aa, aa, di)) * inn;
  float par = mod(id.x + id.y, 2.);
  vec3 c = cm < .5 ? pal(c0 + .5 * par) : pal(c0 + p.x * .1 + id.y * .04);
  c /= max(.3, max(c.r, max(c.g, c.b)));
  float flash = (1. - e) * (.3 + .3 * u_kick);
  vec3 col = c * (edge * (.85 + flash) + fill * (.8 + flash));
  col *= 1. + .7 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TBARCODE: barcode lanes with scan laser; genome = lanes, module density, motion, bar-height mode, colour
{ name: 'G_TBARCODE', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.0, sec: 1.1, xf: [8, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.2, 1.4, .6], aff: [.55, .5, .4, .7, .8, .3, .6, 0], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float lanes = 1. + gI(1., 3.), mi = gI(2., 3.);
  float mods = mi < .5 ? 70. : (mi < 1.5 ? 115. : 180.);
  float mot = gI(3., 3.), hm = gI(4., 3.), cm = gI(5., 2.), c0 = gG(6.);
  float lh = 1. / lanes;
  float li = floor((p.y + .5) / lh);
  float ly = (fract((p.y + .5) / lh) - .5) * lh;
  float dir = mod(li, 2.) * 2. - 1.;
  float xu = (p.x + W) / (2. * W) * mods;
  float rs = mot < .5 ? u_mtime * mods * .025 * (1. + u_build) * dir : 0.;
  float xs = xu + rs;
  float m = floor(xs);
  float code = mot > .5 && mot < 1.5 ? floor(u_beatPos * (1. + step(.5, u_build))) : 0.;
  float hb = hash11(m * 1.37 + code * 17.3 + li * 91. + floor(u_gene * 300.));
  float on = step(.66, hb);
  float pm = px / (2. * W) * mods;
  float bar = 1. - smoothstep(.46 - pm, .46 + pm, abs(fract(xs) - .5));
  float hh = .36 * lh;
  if(hm > .5 && hm < 1.5) hh *= .2 + .8 * clamp(fftAt(fract(m / mods) * .7) * (.8 + .5 * u_bass), 0., 1.);
  else if(hm > 1.5) hh *= .3 + .7 * hash11(floor(m / 5.) + li * 7. + floor(u_beatPos / 2.) * 3.1);
  hh *= 1. + .06 * u_kick;
  float ins = 1. - smoothstep(hh - px, hh + px, abs(ly));
  float sx = W * 1.06 * (2. * fract(u_beatPos / 4. + li * .25) - 1.) * dir;
  float behind = (sx - p.x) * dir;
  float vis = mot > 1.5 ? (behind > 0. ? .15 + .85 * exp(-behind * 1.5) : 0.) : 1.;
  vec3 c = cm < .5 ? pal(c0) : pal(c0 + .5 * step(.75, hb));
  float flick = 1. - .6 * u_hat * step(.85, hash11(m + floor(u_time * 20.)));
  vec3 col = c * on * bar * ins * vis * flick * (.65 + .35 * u_kick);
  float dl = abs(p.x - sx);
  vec3 lc = pal(c0 + .5);
  col += lc * (1. - smoothstep(.002, .002 + px * 1.5, dl)) * step(abs(ly), hh + .03) * (1. + u_kick);
  col += lc * exp(-dl * 60.) * .25 * step(abs(ly), hh + .03);
  col += lc * (1. - smoothstep(.0015, .0015 + px, abs(ly))) * .35 * (.4 + u_hat);
  col *= 1. + .7 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TSNAKE: neon snakes chasing around nested frames / serpentine rails; genome = path, frame count, snakes, length, step rate, colour
{ name: 'G_TSNAKE', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.0, sec: 1.1, xf: [8, 0, 1, 0, 0, 0, 0], fb: .25, zoom: 1.0,
  flv: [.3, 1.4, .7], aff: [.55, .5, .3, .4, .9, .4, .3, 0], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
// perimeter parameter (0..1) and distance for an axis-aligned rectangle outline
vec2 sn_rect(vec2 p, vec2 h){
  float dx = abs(abs(p.x) - h.x), dy = abs(abs(p.y) - h.y);
  float P = 4. * (h.x + h.y), s;
  bool horiz = abs(p.x) > h.x ? false : (abs(p.y) > h.y ? true : dy < dx);
  if(horiz) s = p.y > 0. ? h.x - p.x : 2. * h.x + 2. * h.y + p.x + h.x;
  else s = p.x < 0. ? 2. * h.x + h.y - p.y : 4. * h.x + 2. * h.y + p.y + h.y;
  vec2 q = abs(p) - h;
  float d = abs(length(max(q, 0.)) + min(max(q.x, q.y), 0.));
  return vec2(d, s / P);
}
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float path = gI(1., 3.), nf = 2. + gI(2., 3.), ns = 1. + gI(3., 3.), Li = gI(4., 3.), sr = gI(5., 2.), c0 = gG(6.);
  float L = Li < .5 ? .08 : (Li < 1.5 ? .16 : .3);
  float rate = (sr < .5 ? 4. : 2.) * (1. + step(.5, u_build));
  float stp = floor(u_beatPos * rate) + smoothstep(0., .25, fract(u_beatPos * rate));
  vec3 col = vec3(0.);
  float gap = .34 / nf;
  vec2 P = p;
  if(path > .5){ P.x = path > 1.5 ? abs(p.x) - W * .5 : mod(p.x + W, 2. * W / 3.) - W / 3.; }
  float ex = path > .5 ? (path > 1.5 ? W * .5 : W / 3.) : W;
  for(int i = 0; i < 4; i++){
    float fi = float(i);
    if(fi >= nf) break;
    vec2 h = vec2(ex * .9 - fi * gap - .03, .38 - fi * gap);
    if(h.y < .03) break;
    vec2 ds = sn_rect(P, h);
    float dir = mod(fi, 2.) * 2. - 1.;
    float Pm = 4. * (h.x + h.y);
    float base = 1. - smoothstep(.0015 - px, .0015 + px, ds.x);
    float lit = 0., head = 0.;
    for(int k = 0; k < 3; k++){
      float fk = float(k);
      if(fk >= ns) break;
      float hp = fract(stp * .25 / Pm * dir + fk / ns + fi * .17);
      float dt = fract((hp - ds.y) * dir);
      lit = max(lit, step(dt, L) * (.25 + .75 * (1. - dt / L)));
      head = max(head, exp(-min(dt, 1. - dt) * Pm * 25.));
    }
    float w = .003 + .002 * u_kick;
    float th = 1. - smoothstep(w - px, w + px, ds.x);
    vec3 c = pal(c0 + fi * .5 / nf + .5 * step(.5, fract(fi * .5)));
    col += c * (base * .3 + th * lit * 1.1);
    col += mix(c, vec3(1.), .5) * exp(-ds.x * 120.) * head * (.6 + .6 * u_kick);
  }
  col *= 1. + .7 * u_drop;
  return col;
}`},
// =================================================================== CONCENTRIC LOGIC / OP-ART
// ------------------------------------------------------------------ G_TCONCENTRIC: rows of concentric polygon targets running ring logic; genome = shape, centres, pitch, ring logic, colour, dashes
{ name: 'G_TCONCENTRIC', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.6, 1.2, .7], aff: [.55, .5, .2, .6, .8, .3, .4, .1], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float shp = gI(1., 4.), nci = gI(2., 3.), logic = gI(4., 4.), cm = gI(5., 2.), dsi = gI(6., 3.), c0 = gG(7.);
  float nc = nci < .5 ? 2. : (nci < 1.5 ? 3. : 5.);
  float pitch = mix(.045, .075, gG(3.)) * (nc > 4. ? .75 : 1.);
  float cw = 2. * W / nc;
  float ci = floor((p.x + W) / cw);
  vec2 q = vec2(mod(p.x + W, cw) - cw * .5, p.y);
  float sg = mod(ci, 2.) * 2. - 1.;
  float st = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  q = rot(logic > 2.5 ? st * PI / 12. * sg : 0.) * q;
  float r;
  if(shp < .5) r = length(q);
  else if(shp < 1.5) r = max(abs(q.x), abs(q.y));
  else if(shp < 2.5) r = max(abs(q.x) * .866 + abs(q.y) * .5, abs(q.y));
  else r = max(abs(q.x) * .866 + q.y * .5, -q.y) * 1.3;
  float flow = 0.;
  if(logic < .5) flow = st;
  else if(logic > 2.5) flow = -u_mtime * .4 * (1. + 2. * u_build);
  float v = r / pitch - flow;
  float ri = floor(v);
  float fv = fract(v) - .5;
  float fw = px / pitch * 1.3;
  float lw = .06 + .025 * u_kick;
  float line = 1. - smoothstep(lw - fw, lw + fw, abs(fv));
  float a = atan(q.y, q.x);
  float nd = dsi < .5 ? 0. : (dsi < 1.5 ? 6. : 14.);
  if(nd > .5){
    float rr = max(r, .01);
    float off = logic > .5 && logic < 1.5 ? st * .25 * (mod(ri, 2.) * 2. - 1.) : u_mtime * .05 * (mod(ri, 2.) * 2. - 1.);
    float dv = a / TAU * (nd + floor(rr / pitch) * 2.) + off;
    float dfw = px * (nd + floor(rr / pitch) * 2.) / (TAU * rr);
    line *= smoothstep(-dfw, dfw, abs(fract(dv) - .5) - .18);
  }
  float lit = 1.;
  if(logic > 1.5 && logic < 2.5){
    float k = mod(floor(r / pitch) - floor(u_beatPos * 4.), 8.);
    lit = .25 + 1.3 * step(k, .5) + .4 * step(abs(k - 4.), .5);
  }
  float rmax = nc > 1.5 ? cw * .5 - pitch * .3 : 3.;
  float fade = 1. - smoothstep(rmax - pitch, rmax, r);
  vec3 c = cm < .5 ? pal(c0 + .5 * mod(floor(r / pitch), 2.)) : pal(c0 + r * .5);
  float kr = exp(-r * 4.) * u_kick;
  vec3 col = c * line * lit * fade * (.9 + .5 * kr);
  col *= 1. + .7 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TVASARELY: op-art cell grid swelling inside moving lenses on black; genome = motif, lens type, lens count, cell size, colour map
{ name: 'G_TVASARELY', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.7, 1.1, .6], aff: [.5, .5, .2, .6, .6, .3, .3, .3], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
float vs_box(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float motif = gI(1., 4.), lt = gI(2., 3.), nl = 1. + gI(3., 3.), cells = 10. + 3. * gI(4., 3.), cm = gI(5., 2.), c0 = gG(6.);
  vec2 q = p;
  float s = 0.;
  for(int i = 0; i < 3; i++){
    float fi = float(i);
    if(fi >= nl) break;
    float bx = nl < 1.5 ? 0. : (fi / (nl - 1.) - .5) * W * 1.3;
    vec2 c = vec2(bx + sin(u_mtime * .23 + fi * 2.1 + u_seed * 5.) * W * .25, sin(u_mtime * .31 + fi * 1.3) * .1);
    vec2 d = q - c;
    float A = .6 + .08 * u_kick + .1 * u_drop;
    float R = .5 / sqrt(nl) + .08;
    float e;
    if(lt < .5){ e = exp(-dot(d, d) / (R * R)); q -= d * A * e; }
    else if(lt < 1.5){ e = exp(-d.x * d.x / (R * R * .5)); q.x -= d.x * A * e; }
    else { float r = length(d); e = exp(-r * r / (R * R * 1.5)); q -= d / max(r, 1e-3) * e * sin(r * 16. - u_beatPos * TAU * .5) * .025 * (1. + .3 * u_kick); }
    s += e;
  }
  s = clamp(s, 0., 1.);
  vec2 g = q * cells;
  vec2 id = floor(g), f = fract(g) - .5;
  float par = mod(id.x + id.y, 2.);
  float d;
  if(motif < .5) d = abs(vs_box(f, vec2(.3))) - .028;
  else if(motif < 1.5) d = length(f) - .1 - .22 * s;
  else if(motif < 2.5) d = abs(length(f) - .28) - .028;
  else d = min(vs_box(f, vec2(.32, .05)), vs_box(f, vec2(.05, .32)));
  float aa = fwidth(d) * .8;
  float m = 1. - smoothstep(-aa, aa, d);
  float mask = smoothstep(.1, .4, s);
  vec3 c = cm < .5 ? pal(c0 + .5 * par) : mix(pal(c0), pal(c0 + .5), s);
  c /= max(.3, max(c.r, max(c.g, c.b)));
  vec3 col = c * m * mask * (.75 + .25 * s + .1 * u_kick);
  col *= 1. + .6 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TBITS: rows of counters shown as lit bit-blocks; genome = rows, code (binary/gray/johnson/random), block shape, layout, colour
{ name: 'G_TBITS', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.0, sec: 1.1, xf: [8, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.2, 1.4, .6], aff: [.55, .5, .3, .6, .9, .4, .5, 0], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
float bt_bit(float v, float b, float code, float nb, float row){
  if(code < .5) return mod(floor(v / exp2(b)), 2.);
  if(code < 1.5) return mod(floor(v / exp2(b)) + floor(v / exp2(b + 1.)), 2.);
  if(code < 2.5){ float k = mod(v, 2. * nb); return step(b, k - .5) * step(k - nb, b + .5 - 1.); }
  return step(.55, hash21(vec2(v * 1.7 + row * 13., b)));
}
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float rows = 3. + gI(1., 3.), code = gI(2., 4.), shp = gI(3., 4.), lay = gI(4., 2.), c0 = gG(5.), cm = gI(6., 2.);
  float rh = .9 / rows;
  float cs = rh;
  float nb = floor(2. * W * .94 / cs);
  vec2 g = vec2(p.x / cs + nb * .5, (p.y + rh * rows * .5) / rh);
  vec2 id = floor(g), f = fract(g) - .5;
  float inside = step(0., g.x) * step(g.x, nb) * step(0., g.y) * step(g.y, rows);
  float b = id.x;
  if(lay > .5){ float h = floor(nb * .5); b = id.x < h ? h - 1. - id.x : id.x - h; nb = h; }
  float row = id.y;
  float rate = exp2(2. - mod(row, 4.)) * (1. + step(.5, u_build));
  float x = u_beatPos * rate;
  float v = floor(x) + row * 37.;
  float on = bt_bit(v, b, code, nb, row);
  float prev = bt_bit(v - 1., b, code, nb, row);
  float chg = step(.5, abs(on - prev)) * exp(-fract(x) * 4.);
  float d;
  float pc = px / cs;
  if(shp < .5){ vec2 q = abs(f) - .21; d = length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
  else if(shp < 1.5){ vec2 q = f; q.x = max(abs(q.x) - .1, 0.); d = length(q) - .22; }
  else if(shp < 2.5) d = length(f) - .25;
  else d = (abs(f.x) + abs(f.y)) * .7071 - .3;
  float fill = 1. - smoothstep(-pc, pc, d);
  float edge = 1. - smoothstep(.02 - pc, .02 + pc, abs(d));
  vec3 c = cm < .5 ? pal(c0 + .5 * mod(row, 2.)) : pal(c0 + b / max(nb, 1.) * .5);
  vec3 col = c * (fill * on * (.8 + .15 * u_kick) + edge * .15 + fill * chg * on * .3) * inside;
  col += mix(c, vec3(1.), .5) * edge * chg * inside * .8;
  col *= 1. + .7 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TPOLYRHYTHM: polygon clocks stepping k vertices per bar; genome = count, rhythm set, draw mode, ticks, colour
{ name: 'G_TPOLYRHYTHM', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .25, zoom: 1.0,
  flv: [.5, 1.3, .5], aff: [.5, .4, .1, .4, .8, .2, .3, .2], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
float pr_seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
vec2 pr_v(float j, float k, float R){ float a = j * TAU / k + PI * .5; return R * vec2(cos(a), sin(a)); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float nci = gI(1., 3.), rs = gI(2., 3.), dm = gI(3., 3.), tk = gI(4., 2.), c0 = gG(5.);
  float nc = nci < .5 ? 3. : (nci < 1.5 ? 5. : 7.);
  float cw = 2. * W / nc;
  float ci = floor((p.x + W) / cw);
  vec2 q = vec2(mod(p.x + W, cw) - cw * .5, p.y);
  float k;
  if(rs < .5) k = 3. + ci;
  else if(rs < 1.5) k = 3. + mod(ci * 2., 6.);
  else k = 4. + 4. * mod(ci, 2.);
  float R = min(cw * .36, .36) * (1. + .05 * u_kick);
  float r = length(q);
  float a = atan(q.y, q.x) - PI * .5;
  float sa = TAU / k;
  float a2 = mod(a + sa * .5, sa) - sa * .5;
  float dpoly = r * cos(a2) - R * cos(sa * .5);
  float rate = k / 4. * (1. + step(.5, u_build));
  float x = u_beatPos * rate + (rs > 1.5 ? ci * .25 : 0.);
  float s = floor(x), fr = fract(x), e = smoothstep(0., .45, fr);
  vec2 v0 = pr_v(s, k, R), v1 = pr_v(s + 1., k, R);
  vec2 dp = mix(v0, v1, e);
  float d = abs(dpoly);
  if(dm > 1.5){ d = 1e3; for(int j = 0; j < 8; j++){ float fj = float(j); if(fj >= k) break; d = min(d, pr_seg(q, pr_v(fj, k, R), pr_v(fj + 2., k, R))); } }
  float lw = .0035;
  float line = 1. - smoothstep(lw - px, lw + px, d);
  vec3 cA = pal(c0 + ci / nc * .5), cB = pal(c0 + .5 + ci / nc * .5);
  vec3 col = cA * line * .55;
  float vd = 1e3;
  for(int j = 0; j < 8; j++){ float fj = float(j); if(fj >= k) break; vd = min(vd, length(q - pr_v(fj, k, R))); }
  col += cA * (1. - smoothstep(.012 - px, .012 + px, vd)) * (.6 + .9 * u_kick * bpulse(4.));
  float arr = length(q - v1 * (e > .99 ? 1. : 0.) - v0 * (e > .99 ? 0. : 1.));
  float dd = length(q - dp);
  col += mix(cB, vec3(1.), .35) * (1. - smoothstep(.026 - px, .026 + px, dd)) * 1.2;
  col += cB * exp(-dd * 30.) * .35;
  col += cB * (1. - smoothstep(.02 - px, .03 + px, length(q - v0))) * exp(-fr * 5.) * .9;
  if(dm > .5 && dm < 1.5) col += cB * (1. - smoothstep(.003 - px, .003 + px, pr_seg(q, vec2(0.), dp))) * .8;
  if(tk > .5){
    float ta = atan(q.y, q.x) / TAU * 32.;
    float tick = (1. - smoothstep(.12 - px * 32. / (TAU * R), .12 + px * 32. / (TAU * R), abs(fract(ta) - .5))) * step(abs(r - R * 1.18), .012);
    col += cA * tick * .45;
  }
  col += cA * (1. - smoothstep(.002, .002 + px, abs(r - R * 1.3))) * .2;
  col *= 1. + .6 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TRASTER: raster lines displaced by a hidden geometric body; genome = line count, shape, displace mode, orientation, motion
{ name: 'G_TRASTER', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.5, 1.3, .6], aff: [.5, .4, .3, .6, .7, .3, .5, .1], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
float ra_mask(vec2 q, float shp, float S){
  if(shp < .5) return smoothstep(S, S * .55, length(q));
  if(shp < 1.5){ vec2 r = abs(rot(.7854) * q); return smoothstep(S * .85, S * .5, max(r.x, r.y)); }
  if(shp < 2.5){ vec2 r = q; r.y += S * .2; return smoothstep(S * .8, S * .45, max(abs(r.x) * .866 + r.y * .5, -r.y)); }
  float m = 0.;
  for(int i = 0; i < 3; i++){ float fi = float(i) - 1.; m = max(m, smoothstep(S * .6, S * .3, length(q - vec2(fi * S * 1.5, 0.)))); }
  return m;
}
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float nli = gI(1., 3.), shp = gI(2., 4.), dmod = gI(3., 3.), dash = gI(4., 2.), mot = gI(5., 3.), c0 = gG(6.);
  vec2 P = p;
  float sp = nli < .5 ? 1. / 22. : (nli < 1.5 ? 1. / 34. : 1. / 50.);
  float S = .32;
  vec2 cen = vec2(0.);
  float bar = u_beatPos / 4.;
  if(mot < .5) cen.x = (fract(bar * .5) * 2. - 1.) * W * .8;
  else if(mot < 1.5) S *= 1. + .25 * u_kick + .1 * sin(u_mtime);
  float th = mot > 1.5 ? (floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos))) * PI / 4. : 0.;
  vec3 col = vec3(0.);
  float j0 = floor(P.y / sp + .5);
  float A = sp * (dmod < .5 ? 5. : 1.6) * (1. + .3 * u_kick);
  for(int i = -3; i <= 3; i++){
    float j = j0 + float(i);
    float y0 = j * sp;
    vec2 lq = rot(th) * (vec2(P.x, y0) - cen);
    float m = ra_mask(lq, shp, S);
    float D;
    if(dmod < .5) D = A * m;
    else if(dmod < 1.5) D = A * .8 * m * (abs(fract(P.x * 7. + j * .5) - .5) * 4. - 1.);
    else D = 0.;
    float yv = P.y - y0 - D;
    float fwv = fwidth(yv);
    float w = .0016 + .0012 * u_kick;
    float l = 1. - smoothstep(w - fwv, w + fwv, abs(yv));
    if(dmod > 1.5) l *= 1. - step(.5, m) * step(.5, fract(P.x * 9. + j * .5 + u_mtime * .3));
    l *= smoothstep(1.5, .35, abs(P.x - cen.x) - S * .5);
    if(dash > .5) l *= max(step(mod(j, 3.), .5), step(.15, m));
    vec3 c = mix(pal(c0), pal(c0 + .5), m);
    float hl = step(abs(mod(j - floor(u_beatPos * 4.), 16.)), .5) * .8;
    col = max(col, c * l * (.6 + .6 * m + hl * (1. - m) + .4 * u_bass * m));
  }
  col *= 1. + .7 * u_drop;
  return col;
}`},
// =================================================================== HEAVYM CHASES
// ------------------------------------------------------------------ G_TSWIPE: neon swipe bars crossing the wall; genome = direction mode, band count, band style, angle, timing
{ name: 'G_TSWIPE', style: 'graphic', orient: true, energy: .7, cost: 1, prim: 1.0, sec: 1.1, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.3, 1.4, .9], aff: [.7, .6, .3, .4, .9, .3, .3, 0], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float dmo = gI(1., 4.), nb = 1. + gI(2., 3.), sty = gI(3., 4.), angi = gI(4., 3.), tim = gI(5., 3.), c0 = gG(6.);
  float ang = angi < .5 ? 0. : (angi < 1.5 ? .35 : -.35);
  vec2 q = p;
  q.x += q.y * tan(ang);
  float per = tim < .5 ? 1. : (tim < 1.5 ? 2. : 4.);
  float T = u_beatPos / per;
  float cyc = floor(T), ph = fract(T);
  if(tim > 1.5) ph = (floor(ph * 16.) + smoothstep(0., .5, fract(ph * 16.))) / 16.;
  float x = q.x, L = W * .98;
  float dir = 1.;
  if(dmo < .5) dir = 1.;
  else if(dmo < 1.5) dir = mod(cyc, 2.) * 2. - 1.;
  else { x = abs(q.x); L = W * .65; }
  float pos = dmo > 2.5 ? mix(L, 0., ph) : (dmo > 1.5 ? mix(0., L, ph) : dir * mix(-L, L, ph));
  float trailDir = dmo > 2.5 ? -1. : (dmo > 1.5 ? 1. : dir);
  vec3 col = vec3(0.);
  float bw = .06 + .04 * u_kick;
  for(int i = 0; i < 3; i++){
    float fi = float(i);
    if(fi >= nb) break;
    float off = fi * .22 * trailDir;
    float d = (x - (pos - off)) * trailDir;
    vec3 c = pal(c0 + fi * .5 / nb + .5 * mod(cyc, 2.));
    float band;
    if(sty < .5) band = (1. - smoothstep(bw - px, bw + px, abs(d))) + exp(-max(-d, 0.) * 9.) * step(d, 0.) * .35;
    else if(sty < 1.5) band = 1. - smoothstep(.004 - px, .004 + px, abs(abs(d) - bw));
    else if(sty < 2.5){ float dd = d + abs(q.y) * .5; band = (1. - smoothstep(bw - px, bw + px, abs(dd))); }
    else band = step(d, 0.) * exp(d * 6.) + (1. - smoothstep(.003, .003 + px, abs(d))) * 1.5;
    col += c * band * (.8 + .4 * u_kick);
  }
  float cols = floor(2. * W / .12);
  float cx = abs(fract(q.x / .12) - .5) * .12;
  float glow = exp(-abs(x - pos) * 3.) ;
  col += pal(c0 + .25) * (1. - smoothstep(.0012, .0012 + px, cx)) * (.06 + .5 * glow);
  col += vec3(1.) * u_drop * exp(-ph * 6.) * .25 * glow;
  col *= 1. + .5 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TOUTLINE: outline chases around rows of polygons; genome = shape, count, arrangement, chase mode, direction
{ name: 'G_TOUTLINE', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.0, sec: 1.1, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.3, 1.4, .7], aff: [.55, .5, .2, .4, .9, .2, .3, 0], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float shp = gI(1., 4.), nci = gI(2., 3.), arr = gI(3., 3.), cha = gI(4., 4.), c0 = gG(5.);
  float k = shp < .5 ? 0. : (shp < 1.5 ? 3. : (shp < 2.5 ? 4. : 6.));
  float nc = nci < .5 ? 3. : (nci < 1.5 ? 5. : 7.);
  float cw = 2. * W / nc;
  float ci = floor((p.x + W) / cw);
  vec2 q = vec2(mod(p.x + W, cw) - cw * .5, p.y);
  float R = min(cw * .4, .4);
  if(arr > 1.5 && mod(ci, 2.) > .5) R *= .6;
  float r = length(q);
  float a = atan(q.y, q.x) + (k == 4. ? .7854 : PI * .5);
  float t = fract(a / TAU + .5);
  float sa = k > 0. ? TAU / k : 1.;
  float a2 = mod(a + sa * .5, sa) - sa * .5;
  float rr = k > 0. ? r * cos(a2) / cos(sa * .5) : r;
  float nN = arr > .5 && arr < 1.5 ? 3. : 1.;
  vec3 col = vec3(0.);
  float dir = mod(ci, 2.) * 2. - 1.;
  for(int i = 0; i < 3; i++){
    float fi = float(i);
    if(fi >= nN) break;
    float Ri = R * (1. - fi * .28) * (1. + .05 * u_kick);
    float d = abs(rr - Ri) * (k > 0. ? cos(sa * .5) : 1.);
    float base = 1. - smoothstep(.0025 - px, .0025 + px, d);
    float dn = dir * (mod(fi, 2.) * 2. - 1.);
    float lit;
    if(cha < .5){ float h = fract(u_beatPos / 2. * dn + ci * .13 + fi * .3); float dt = fract(h * dn - t * dn + 1.); dt = fract((h - t) * dn); lit = exp(-dt * 7.) + exp(-(1. - dt) * 60.); }
    else if(cha < 1.5){ float nd = max(k, 4.) * 3.; lit = step(.5, fract(t * nd - u_beatPos * dn * 2.)); }
    else if(cha < 2.5){ float kk = max(k, 4.); float sd = floor(t * kk); lit = step(abs(mod(floor(u_beatPos * 4.) * dn - sd - ci, kk)), .5); lit = max(lit, .0); }
    else { lit = step(abs(mod(floor(u_beatPos * 2.), nc) - ci), .5) * exp(-fract(u_beatPos * 2.) * 2.); }
    float wl = .006 + .004 * u_kick;
    float thick = 1. - smoothstep(wl - px, wl + px, d);
    vec3 c = pal(c0 + fi * .25 + .5 * mod(ci, 2.));
    col += c * (base * .25 + thick * lit * 1.1);
    col += c * exp(-d * 80.) * lit * .3;
  }
  col *= 1. + .7 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TCROSSHATCH: patches of line hatching flipping angle on the beat; genome = patch shape, angle set, density, motion, colour
{ name: 'G_TCROSSHATCH', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 1, 0, 0], fb: .15, zoom: 1.0,
  flv: [.5, 1.3, .6], aff: [.5, .5, .4, .7, .8, .3, .4, 0], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float psh = gI(1., 3.), aset = gI(2., 3.), dens = gI(3., 3.), mot = gI(4., 3.), cm = gI(5., 2.), c0 = gG(6.), rows = 2. + gI(7., 3.);
  vec2 g = p * rows;
  vec2 id = floor(g), f = fract(g) - .5;
  float h = hash21(id + floor(u_gene * 61.));
  float tri = psh > 1.5 ? step(f.y, f.x) : 0.;
  vec2 cid = id + tri * 7.3;
  float na = aset < .5 ? 2. : (aset < 1.5 ? 2. : 4.);
  float a0 = aset < 1.5 ? (aset < .5 ? 0. : .7854) : 0.;
  float x = u_beatPos;
  float dl = mot < .5 ? id.x * .125 : (mot < 1.5 ? 0. : floor(hash21(cid) * 4.) * .25);
  float bx = x - dl;
  float ai = floor(hash21(cid * 1.7) * 4.) + floor(bx) * (mot < 1.5 ? 1. : step(.5, hash21(cid + floor(bx))));
  float ang = a0 + mod(ai, na) * PI / na * (aset > 1.5 ? 1. : 1.) + smoothstep(0., .25, fract(bx)) * 0.;
  float n = dens < .5 ? 7. : (dens < 1.5 ? 11. : 16.);
  vec2 rq = rot(ang) * f;
  float scroll = mot > 1.5 ? 0. : u_mtime * .15 * (mod(ai, 2.) * 2. - 1.);
  float v = rq.x * n + scroll;
  float fv = px * rows * n;
  float w = .06 + .02 * u_kick;
  float l = 1. - smoothstep(w - fv, w + fv, abs(fract(v) - .5));
  l *= step(.4, hash21(cid * .61 + floor(u_beatPos / 4.)));
  float pc = px * rows;
  float m;
  if(psh < .5) m = 1. - smoothstep(-pc, pc, max(abs(f.x), abs(f.y)) - .45);
  else if(psh < 1.5) m = 1. - smoothstep(-pc, pc, length(f) - .45);
  else m = (1. - smoothstep(-pc, pc, max(abs(f.x), abs(f.y)) - .46)) * smoothstep(0., pc * 2., abs(f.x - f.y) - .03);
  float fl = step(.5, fract(bx)) * 0. + exp(-fract(bx) * 4.) * .5;
  vec3 c = cm < .5 ? pal(c0 + .5 * mod(ai, 2.)) : pal(c0 + h * .6);
  c /= max(.3, max(c.r, max(c.g, c.b)));
  vec3 col = c * l * m * (.8 + .15 * u_kick + fl * .5);
  col *= 1. + .6 * u_drop;
  return col;
}`},
// =================================================================== LASERS / RAILS / MATRICES
// ------------------------------------------------------------------ G_TLASERFAN: thin laser fans from rows of emitters; genome = emitter layout, emitter count, beams per emitter, motion, colour
{ name: 'G_TLASERFAN', style: 'graphic', orient: true, energy: .7, cost: 1, prim: 1.0, sec: 1.1, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.3, 1.4, .9], aff: [.7, .5, .3, .5, .8, .4, .5, 0], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float sl = gI(1., 4.), nsi = gI(2., 3.), nbi = gI(3., 3.), mot = gI(4., 3.), c0 = gG(5.);
  float ns = nsi < .5 ? 3. : (nsi < 1.5 ? 5. : 7.);
  float nb = nbi < .5 ? 3. : (nbi < 1.5 ? 5. : 9.);
  float st = floor(u_beatPos) + smoothstep(0., .25, fract(u_beatPos));
  float s16 = floor(u_beatPos * 4.);
  vec3 col = vec3(0.);
  float w = .0013 + .0008 * u_kick;
  for(int i = 0; i < 7; i++){
    float fi = float(i);
    if(fi >= ns) break;
    float x = (fi / (ns - 1.) - .5) * 2. * W * .85;
    vec2 s; float base;
    if(sl < .5){ s = vec2(x, -.52); base = PI * .5; }
    else if(sl < 1.5){ s = vec2(x, .52); base = -PI * .5; }
    else if(sl < 2.5){ float up = mod(fi, 2.); s = vec2(x, up > .5 ? .52 : -.52); base = up > .5 ? -PI * .5 : PI * .5; }
    else { s = vec2(x, 0.); base = PI * .5 + PI * mod(fi + floor(st), 2.); }
    float sg = mod(fi, 2.) * 2. - 1.;
    float spread, sw;
    if(mot < .5){ spread = 1.1; sw = sin(u_mtime * .7 + fi * 1.3 + u_seed * 4.) * .5; }
    else if(mot < 1.5){ float k = mod(floor(u_beatPos), 4.); spread = mix(.25, 1.4, abs(k - 1.5) / 1.5 * (1. - smoothstep(0., .25, fract(u_beatPos))) + abs(mod(k + 1., 4.) - 1.5) / 1.5 * smoothstep(0., .25, fract(u_beatPos))); sw = 0.; }
    else { spread = 1.2; sw = .15 * sin(u_mtime * .3 + fi); }
    spread *= 1. - .4 * u_build;
    vec3 c = pal(c0 + .5 * mod(fi, 2.) + fi * .03);
    c /= max(.3, max(c.r, max(c.g, c.b)));
    vec2 d0 = p - s;
    for(int j = 0; j < 9; j++){
      float fj = float(j);
      if(fj >= nb) break;
      float a = base + (fj / max(nb - 1., 1.) - .5) * spread + sw * sg;
      vec2 dir = vec2(cos(a), sin(a));
      float along = dot(d0, dir);
      float d = abs(d0.x * dir.y - d0.y * dir.x);
      float on = mot > 1.5 ? step(.45, hash21(vec2(fi * 9. + fj, s16))) : 1.;
      float l = (1. - smoothstep(w - px, w + px, d)) * step(0., along) * exp(-along * .35);
      col = max(col, c * (l * (.9 + .3 * u_kick) + exp(-d * 500.) * .12 * step(0., along)) * on);
    }
    col += c * (1. - smoothstep(.008 - px, .008 + px, length(d0))) * (.8 + .4 * u_kick);
  }
  col *= 1. + .6 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TMEANDER: running-key rails with light chases; genome = bands, key path, scale, chase mode, colour
{ name: 'G_TMEANDER', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.0, sec: 1.1, xf: [8, 0, 1, 0, 0, 0, 0], fb: .25, zoom: 1.0,
  flv: [.3, 1.4, .6], aff: [.5, .4, .2, .5, .9, .3, .3, 0], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
vec2 me_pt(float i, float ty){
  if(ty < .5){ if(i < .5) return vec2(0., -.4); if(i < 1.5) return vec2(0., .4); if(i < 2.5) return vec2(.5, .4); if(i < 3.5) return vec2(.5, -.4); return vec2(1., -.4); }
  if(ty < 1.5){ if(i < .5) return vec2(0., -.4); if(i < 1.5) return vec2(.5, .4); return vec2(1., -.4); }
  if(i < .5) return vec2(0., -.4); if(i < 1.5) return vec2(0., .1); if(i < 2.5) return vec2(.25, .1); if(i < 3.5) return vec2(.25, .4);
  if(i < 4.5) return vec2(.5, .4); if(i < 5.5) return vec2(.5, -.1); if(i < 6.5) return vec2(.75, -.1); if(i < 7.5) return vec2(.75, -.4); return vec2(1., -.4);
}
// returns (distance, arc parameter in tiles)
vec2 me_tile(vec2 l, float ty){
  float ns = ty < .5 ? 4. : (ty < 1.5 ? 2. : 8.);
  float tot = 0.;
  for(int i = 0; i < 8; i++){ float fi = float(i); if(fi >= ns) break; tot += length(me_pt(fi + 1., ty) - me_pt(fi, ty)); }
  float best = 1e3, par = 0., acc = 0.;
  for(int i = 0; i < 8; i++){
    float fi = float(i); if(fi >= ns) break;
    vec2 a = me_pt(fi, ty), b = me_pt(fi + 1., ty), ba = b - a;
    float L = length(ba);
    float h = clamp(dot(l - a, ba) / (L * L), 0., 1.);
    float d = length(l - a - ba * h);
    if(d < best){ best = d; par = (acc + h * L) / tot; }
    acc += L;
  }
  return vec2(best, par);
}
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float nb = 1. + gI(1., 3.), ty = gI(2., 3.), cha = gI(4., 3.), c0 = gG(5.);
  float bh = (nb < 1.5 ? .3 : (nb < 2.5 ? .22 : .17)) * mix(.8, 1.1, gG(3.));
  float gapb = (1. - nb * bh) / (nb + 1.);
  vec3 col = vec3(0.);
  for(int b = 0; b < 3; b++){
    float fb = float(b);
    if(fb >= nb) break;
    float yc = -.5 + gapb * (fb + 1.) + bh * (fb + .5);
    vec2 q = vec2(p.x, p.y - yc) / bh;
    if(abs(q.y) > .65) continue;
    float dir = mod(fb, 2.) * 2. - 1.;
    float x = q.x * dir;
    float ti = floor(x);
    vec2 r0 = me_tile(vec2(x - ti, q.y), ty);
    vec2 r1 = me_tile(vec2(x - ti + 1., q.y), ty);
    vec2 r2 = me_tile(vec2(x - ti - 1., q.y), ty);
    float t = ti + r0.y, d = r0.x;
    if(r1.x < d){ d = r1.x; t = ti - 1. + r1.y; }
    if(r2.x < d){ d = r2.x; t = ti + 1. + r2.y; }
    d *= bh;
    float stp = floor(u_beatPos * 4.) + smoothstep(0., .3, fract(u_beatPos * 4.));
    float lit;
    if(cha < .5){ float P = 4.; float dt = mod(stp * .25 - t + fb * 1.3, P); lit = step(dt, 2.) * (1. - dt / 2. * .7); }
    else if(cha < 1.5){ float dt = fract((stp * .125 - t) * 3.); lit = step(dt, .45); }
    else lit = step(abs(mod(floor(t) - floor(u_beatPos * 2.), 4.)), .5);
    float w = .0022 + .0012 * u_kick;
    float core = 1. - smoothstep(w - px, w + px, d);
    vec3 c = pal(c0 + .5 * mod(fb, 2.));
    c /= max(.3, max(c.r, max(c.g, c.b)));
    col += c * core * (.3 + lit * (.9 + .2 * u_kick));
    float rail = 1. - smoothstep(.0012 - px, .0012 + px, abs(abs(q.y) - .58) * bh);
    col += c * rail * .35;
    col += c * exp(-d * 250.) * lit * .15;
  }
  col *= 1. + .6 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TDOTMATRIX: LED dot-matrix panels rasterising stepped geometry; genome = pitch, dot shape, primitive, panel count, colour
{ name: 'G_TDOTMATRIX', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.0, sec: 1.1, xf: [8, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.3, 1.4, .6], aff: [.55, .5, .3, .5, .9, .4, .4, 0], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float pi_ = gI(1., 3.), ds = gI(2., 2.), prim = gI(3., 4.), nri = gI(4., 3.), c0 = gG(5.);
  float pitch = pi_ < .5 ? 16. : (pi_ < 1.5 ? 22. : 30.);
  float nr = nri < .5 ? 1. : (nri < 1.5 ? 3. : 5.);
  vec2 g = p * pitch;
  vec2 cen = (floor(g) + .5) / pitch;
  vec2 l = fract(g) - .5;
  float cw = 2. * W / nr;
  float ci = floor((cen.x + W) / cw);
  vec2 q = vec2(mod(cen.x + W, cw) - cw * .5, cen.y);
  float sg = mod(ci, 2.) * 2. - 1.;
  float st = floor(u_beatPos) + smoothstep(0., .2, fract(u_beatPos));
  float th = .45 / pitch;
  float on = 0.;
  float R = min(cw * .45, .46);
  if(prim < .5){ float d = max(abs(q.x), abs(q.y)); float v = d * 2.5 - floor(u_beatPos * 2.) * .5; on = step(abs(fract(v + .5) - .5) / 2.5, th) * step(d, R); }
  else if(prim < 1.5){ vec2 r = rot(st * PI / 8. * sg) * q; on = step(min(abs(r.x), abs(r.y)), th) * step(length(q), R); on = max(on, step(abs(length(q) - R), th)); }
  else if(prim < 2.5){ float rr = R * (.55 + .12 * u_kick + .2 * fract(u_beatPos)); on = step(abs(length(q) - rr), th) + step(abs(length(q) - rr * .45), th) * step(.5, fract(u_beatPos * 2.)); }
  else { float v = (q.x * sg + abs(q.y)) * 5. - u_beatPos * 1.; on = step(abs(fract(v) - .5) / 5., th) * step(abs(q.x), cw * .45); }
  on = clamp(on, 0., 1.);
  float d = ds < .5 ? length(l) - .34 : max(abs(l.x), abs(l.y)) - .3;
  float pp = px * pitch;
  float dotm = 1. - smoothstep(-pp, pp, d);
  vec3 c = pal(c0 + .5 * mod(ci, 2.));
  c /= max(.3, max(c.r, max(c.g, c.b)));
  float sp = u_hat * step(.985, hash21(floor(g) + floor(u_time * 15.)));
  vec3 col = c * dotm * (on * (.9 + .1 * u_kick) + .02 + sp * .5);
  col *= 1. + .6 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TEQ: segmented LED meters from the spectrum; genome = layout, band count, segment shape, colour map, peak caps
{ name: 'G_TEQ', style: 'graphic', orient: true, energy: .6, cost: 1, prim: 1.0, sec: 1.1, xf: [8, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.3, 1.4, .8], aff: [.6, .5, .3, .6, .8, .4, .3, 0], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float lay = gI(1., 3.), nbi = gI(2., 3.), seg = gI(3., 3.), cm = gI(4., 2.), cap = gI(5., 2.), c0 = gG(6.);
  float nb = nbi < .5 ? 24. : (nbi < 1.5 ? 36. : 52.);
  float x = p.x, y;
  float fx;
  if(lay < .5){ fx = (x + W) / (2. * W); y = p.y + .46; }
  else if(lay < 1.5){ fx = (x + W) / (2. * W); y = abs(p.y); }
  else { fx = abs(x) / W; y = p.y + .46; }
  float bi = floor(fx * nb);
  float bf = fract(fx * nb) - .5;
  float bw = 2. * W / nb * (lay > 1.5 ? .5 : 1.);
  float H = lay > .5 && lay < 1.5 ? .46 : .9;
  float lv = fftAt((bi + .5) / nb * .75);
  lv = clamp(lv * (.55 + .25 * u_bass) - .05, 0., 1.) * (1. + .3 * u_drop);
  float ns = 18.;
  float sh = H / ns;
  float si = floor(y / sh);
  float sf = fract(y / sh) - .5;
  float lit = step(si + .5, lv * ns) * step(0., y);
  float capOn = cap > .5 ? step(abs(si - floor(lv * ns + 1.5)), .5) : 0.;
  float d;
  vec2 c = vec2(bf * bw, sf * sh);
  if(seg < .5){ vec2 q = abs(c) - vec2(bw * .36, sh * .28); d = max(q.x, q.y); }
  else if(seg < 1.5) d = length(c) - min(bw, sh) * .32;
  else { vec2 q = abs(c) - vec2(bw * .4, sh * .1); d = max(q.x, q.y); }
  float m = 1. - smoothstep(-px, px, d);
  float hn = si / ns;
  vec3 col1 = cm < .5 ? pal(c0 + hn * .5) : pal(c0 + bi / nb * .6);
  col1 /= max(.3, max(col1.r, max(col1.g, col1.b)));
  vec3 col = col1 * m * (lit * .85 + capOn * 1.1) * step(y, H);
  col += col1 * m * .025 * step(y, H) * step(0., y);
  col *= 1. + .5 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TWEAVE: over-under woven ribbons drawn as neon edges; genome = weave type, scale, motion, render, colours
{ name: 'G_TWEAVE', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 1, 0, 0], fb: .15, zoom: 1.0,
  flv: [.5, 1.2, .5], aff: [.5, .4, .2, .6, .7, .2, .3, .3], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
float wv_top(vec2 c, float ty){
  if(ty < .5) return mod(c.x + c.y, 2.);
  if(ty < 1.5) return step(mod(c.x - c.y, 4.), 1.5);
  return mod(floor(c.x / 2.) + floor(c.y / 2.), 2.);
}
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float ty = gI(1., 3.), rows = 3. + gI(2., 3.), mot = gI(3., 3.), rnd = gI(4., 2.), c0 = gG(5.), win = gI(6., 3.);
  vec2 g = p * rows;
  float stp = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  float jr = floor(g.y);
  float ic = floor(g.x);
  vec2 gh = g, gv = g;
  if(mot < .5) gh.x += stp * (mod(jr, 2.) * 2. - 1.);
  else if(mot < 1.5) gv.y += stp * (mod(ic, 2.) * 2. - 1.);
  vec2 fh = fract(gh) - .5, fv = fract(gv) - .5;
  float hw = .3;
  float inH = step(abs(fh.y), hw), inV = step(abs(fv.x), hw);
  float topH = wv_top(vec2(floor(gh.x), floor(gh.y)), ty);
  float pc = px * rows;
  float wl = .018;
  float eH = 1. - smoothstep(wl - pc, wl + pc, abs(abs(fh.y) - hw));
  float eV = 1. - smoothstep(wl - pc, wl + pc, abs(abs(fv.x) - hw));
  float cH = 1. - smoothstep(wl * .7 - pc, wl * .7 + pc, abs(fh.y));
  float cV = 1. - smoothstep(wl * .7 - pc, wl * .7 + pc, abs(fv.x));
  float hVis = 1. - inV * (1. - topH);
  float vVis = 1. - inH * topH;
  float hEdge = eH * hVis * step(abs(fh.y), hw + .05);
  float vEdge = eV * vVis * step(abs(fv.x), hw + .05);
  vec3 cA = pal(c0), cB = pal(c0 + .5);
  cA /= max(.3, max(cA.r, max(cA.g, cA.b))); cB /= max(.3, max(cB.r, max(cB.g, cB.b)));
  float wave = mot > 1.5 ? exp(-mod(g.x - u_beatPos * 4., rows * 4.) * .5) + exp(-mod(g.y * 3. - u_beatPos * 4., rows * 2.) * .5) : 0.;
  vec3 col = cA * hEdge * (.75 + .5 * wave) + cB * vEdge * (.75 + .5 * wave);
  if(rnd > .5) col += cA * cH * hVis * inH * .35 + cB * cV * vVis * inV * .35;
  float W = u_aspect * .5;
  float wm = 1.;
  if(win < .5) wm = 1. - smoothstep(-px, px, abs(abs(p.y) - .22) - .14);
  else if(win < 1.5){ vec2 wq = vec2(mod(p.x + W, 2. * W / 3.) - W / 3., p.y); wm = 1. - smoothstep(-px, px, length(wq) - .42); }
  else if(win > 1.5) wm = 1. - smoothstep(-px, px, abs(p.y) - .22);
  col *= wm;
  col *= .95 + .1 * u_kick * bpulse(4.);
  col *= 1. + .6 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TTRIGRID: triangular lattice with stepping lit triangles; genome = scale, lit rule, motif, colour, lattice visibility
{ name: 'G_TTRIGRID', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 1, 1, 0, 1, 0, 0], fb: .2, zoom: 1.0,
  flv: [.5, 1.3, .6], aff: [.55, .5, .2, .6, .8, .3, .4, .1], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float ki = gI(1., 3.), rule = gI(2., 4.), motif = gI(3., 3.), cm = gI(4., 2.), lat = gI(5., 2.), c0 = gG(6.);
  float k = ki < .5 ? 4. : (ki < 1.5 ? 6. : 8.);
  vec3 v = vec3(p.y, p.y * .5 + p.x * .8660254, p.y * .5 - p.x * .8660254) * k;
  vec3 id = floor(v);
  vec3 dd = abs(fract(v + .5) - .5);
  vec3 di = fract(v);
  float up = mod(id.x + id.y + id.z, 2.);
  vec3 dz = mix(di, 1. - di, up);
  float inner = min(dz.x, min(dz.y, dz.z));
  float edge = min(dd.x, min(dd.y, dd.z));
  float pc = px * k;
  float s16 = floor(u_beatPos * 4.);
  float lit;
  if(rule < .5) lit = step(abs(mod(id.x - s16, 8.)), .5) + step(abs(mod(id.x + s16 + 4., 8.)), .5) * .6;
  else if(rule < 1.5){ float ring = max(abs(id.x + .5), max(abs(id.y + .5), abs(id.z + .5))); lit = step(abs(mod(ring - floor(u_beatPos * 2.), 5.)), .5); }
  else if(rule < 2.5) lit = step(.82 - .12 * u_build, hash21(vec2(id.y * 7.1 + id.z, id.x * 3.3 + floor(u_beatPos))));
  else lit = step(abs(mod(id.y - id.z - s16, 10.)), 1.5);
  lit = min(lit, 1.);
  float ins = .24;
  float m;
  if(motif < .5) m = smoothstep(ins - pc, ins + pc, inner);
  else if(motif < 1.5) m = 1. - smoothstep(.04 - pc, .04 + pc, abs(inner - ins - .03));
  else m = smoothstep(.2 - pc, .2 + pc, inner);
  float lattice = (1. - smoothstep(.02 - pc, .02 + pc, edge)) * (lat > .5 ? .2 : .08);
  vec3 c = cm < .5 ? pal(c0 + .5 * up) : pal(c0 + id.x * .07);
  c /= max(.3, max(c.r, max(c.g, c.b)));
  float fl = exp(-fract(u_beatPos * 4.) * 2.);
  vec3 col = c * (m * lit * (.75 + .25 * fl + .1 * u_kick) + lattice);
  col *= 1. + .6 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TPOLARSEQ: circular step sequencers (rings of segments, rotating playhead); genome = discs, rings, segments, pattern, colour
{ name: 'G_TPOLARSEQ', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.0, sec: 1.1, xf: [8, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.3, 1.4, .7], aff: [.55, .5, .2, .5, .9, .3, .3, .1], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float ndi = gI(1., 3.), nr = 3. + gI(2., 3.), sgi = gI(3., 3.), pat = gI(4., 3.), c0 = gG(5.);
  float nd = ndi < .5 ? 1. : (ndi < 1.5 ? 3. : 5.);
  float S = sgi < .5 ? 8. : (sgi < 1.5 ? 12. : 16.);
  float cw = 2. * W / nd;
  float ci = floor((p.x + W) / cw);
  vec2 q = vec2(mod(p.x + W, cw) - cw * .5, p.y);
  float R = min(cw * .45, .46);
  float r = length(q);
  float a = fract(.25 - atan(q.y, q.x) / TAU);
  float r0 = R * .3, pitch = (R - r0) / nr;
  float ri = floor((r - r0) / pitch);
  float rf = fract((r - r0) / pitch) - .5;
  float inR = step(0., ri) * step(ri, nr - 1.);
  float si = floor(a * S);
  float sf = fract(a * S) - .5;
  float kk = 2. + floor(hash11(ri * 3.7 + ci * 1.3 + floor(u_gene * 40.)) * (S * .5 - 1.));
  float on;
  if(pat < .5) on = step(.5, floor((si + 1.) * kk / S) - floor(si * kk / S));
  else if(pat < 1.5) on = step(.55, hash21(vec2(si, ri + ci * 11. + floor(u_beatPos / 8.))));
  else on = step(.5, floor((min(si, S - 1. - si) + 1.) * kk / S) - floor(min(si, S - 1. - si) * kk / S));
  float ph = mod(floor(u_beatPos * 4. * S / 16.), S);
  float atHead = step(abs(si - ph), .5);
  float trig = atHead * on * exp(-fract(u_beatPos * 4. * S / 16.) * 2.5);
  float arcw = r * TAU / S;
  vec2 c = vec2(sf * arcw, rf * pitch);
  vec2 bq = abs(c) - vec2(arcw * .34, pitch * .22);
  float d = max(bq.x, bq.y);
  float fill = 1. - smoothstep(-px, px, d);
  float edge = 1. - smoothstep(.0012 - px, .0012 + px, abs(d));
  vec3 cA = pal(c0 + .5 * mod(ri, 2.) + ci * .1);
  cA /= max(.3, max(cA.r, max(cA.g, cA.b)));
  vec3 col = cA * inR * (fill * on * (.55 + .6 * trig) + edge * (1. - on) * .35 + fill * trig * .4);
  float ha = abs(fract(a - (ph + .5) / S + .5) - .5) * r * TAU;
  col += mix(cA, vec3(1.), .5) * (1. - smoothstep(.0015 - px, .0015 + px, ha)) * step(r, R) * step(r0 * .6, r) * .7;
  col += cA * (1. - smoothstep(.0015, .0015 + px, abs(r - R - .012))) * .4;
  col += cA * (1. - smoothstep(r0 * .3 - px, r0 * .3 + px, r)) * (.4 + .6 * u_kick * bpulse(4.));
  col *= 1. + .6 * u_drop;
  return col;
}`},
// =================================================================== CONSTRUCTIVIST / MACHINES
// ------------------------------------------------------------------ G_TCONSTRUCT: kinetic constructivist poster - sliding bars, ring, accents; genome = axis angle, bar count, ring place/size, accent, motion, colour
{ name: 'G_TCONSTRUCT', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.1, sec: .9, xf: [8, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.4, 1.3, .6], aff: [.55, .5, .3, .4, .8, .2, .4, .1], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
float cs_box(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float ai = gI(1., 4.);
  float ang = ai < .5 ? .5236 : (ai < 1.5 ? .7854 : (ai < 2.5 ? 1.0472 : -.5236));
  float nbar = 2. + gI(2., 3.), acc = gI(5., 3.), mot = gI(6., 3.), c0 = gG(7.);
  vec2 cc = vec2(mix(-W * .6, W * .6, gG(3.)), (gG(8.) - .5) * .2);
  float cR = .2 + .14 * gG(4.);
  float st = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  vec3 cA = pal(c0), cB = pal(c0 + .5), cC = pal(c0 + .25);
  cA /= max(.3, max(cA.r, max(cA.g, cA.b))); cB /= max(.3, max(cB.r, max(cB.g, cB.b))); cC /= max(.3, max(cC.r, max(cC.g, cC.b)));
  vec3 col = vec3(0.);
  for(int k = 0; k < 4; k++){
    float fk = float(k);
    if(fk >= nbar) break;
    float a = ang + (fk == nbar - 1. ? 1.5708 : 0.) + (mot > .5 && mot < 1.5 ? .26 * sin(st * 1.5708 + fk) : 0.);
    vec2 dir = vec2(cos(a), sin(a));
    vec2 c = vec2((fk / max(nbar - 1., 1.) - .5) * W * 1.3 + (hash11(fk + floor(u_gene * 50.)) - .5) * .3, 0.);
    if(mot < .5) c += dir * (.12 * sin(st * 1.5708 + fk * 2.));
    vec2 q = vec2(dot(p - c, dir), dot(p - c, vec2(-dir.y, dir.x)));
    float thick = mod(fk, 2.) < .5 ? .026 : .012;
    float L = .55 + .25 * hash11(fk * 3.3 + floor(u_gene * 20.));
    float d = cs_box(q, vec2(L, thick));
    vec3 cb = mod(fk, 2.) < .5 ? cA : cB;
    if(thick > .02){
      col += cb * (1. - smoothstep(-px, px, d)) * .85;
    } else {
      col += cb * (1. - smoothstep(.0018 - px, .0018 + px, abs(d))) * .9;
    }
    float tick = step(abs(fract(q.x * 10. - st * .5) - .5), .06) * (1. - smoothstep(.0015 - px, .0015 + px, abs(abs(q.y) - thick - .02))) * step(abs(q.x), L);
    col += cb * tick * .5;
  }
  vec2 pc = p - cc;
  if(mot > 1.5) pc -= vec2(cos(st * .7854), sin(st * .7854)) * .04;
  float r = length(pc);
  float R = cR * (1. + .05 * u_kick);
  col += cC * (1. - smoothstep(.006 - px, .006 + px, abs(r - R)));
  col += cC * (1. - smoothstep(-px, px, max(r - R * .62, pc.y * sign(sin(st * 1.5708 + .1))))) * .75;
  if(acc < .5){
    for(int i = 0; i < 4; i++){ float fi = float(i); vec2 sq = cc + vec2(R + .1 + fi * .07, -R * .8); float on = step(.5, hash11(fi + floor(u_beatPos * 2.))); col += mix(cA, cB, on) * (1. - smoothstep(-px, px, cs_box(p - sq, vec2(.018)))) * .9; }
  } else if(acc < 1.5){
    for(int i = 0; i < 3; i++){ float fi = float(i); float rr = R + .05 + fi * .035; float aa = atan(pc.y, pc.x); float arc = step(abs(mod(aa - st * .3926 * (fi + 1.), TAU) - 1.), .7); col += cB * arc * (1. - smoothstep(.002 - px, .002 + px, abs(r - rr))) * .8; }
  } else {
    float y0 = -.36;
    float dl = length(vec2(fract(p.x * 12. - st * .25) - .5, (p.y - y0) * 12.)) / 12.;
    col += cB * (1. - smoothstep(.006 - px, .006 + px, dl)) * .8;
  }
  col += cC * (1. - smoothstep(.0012 - px, .0012 + px, abs(p.y - .4))) * .3;
  col *= 1. + .6 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TZIPPER: two interlocking combs of teeth zipping on the beat; genome = tooth count, tooth shape, motion, render, lanes, colour
{ name: 'G_TZIPPER', style: 'graphic', orient: true, energy: .6, cost: 1, prim: 1.0, sec: 1.1, xf: [8, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.2, 1.4, .7], aff: [.6, .5, .4, .5, .9, .3, .5, 0], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
float zp_tooth(vec2 q, float w, float L, float shp){
  if(shp < .5){ vec2 b = abs(q - vec2(0., L * .5)) - vec2(w, L * .5); return length(max(b, 0.)) + min(max(b.x, b.y), 0.); }
  if(shp < 1.5){ float t = clamp(q.y / max(L, 1e-3), 0., 1.); return max(abs(q.x) - w * (1. - t), max(-q.y, q.y - L)); }
  vec2 a = vec2(0., min(q.y, max(L - w, 0.))); return length(q - vec2(0., clamp(q.y, 0., max(L - w, 0.)))) - w;
}
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float nti = gI(1., 3.), shp = gI(2., 3.), mot = gI(3., 3.), rnd = gI(4., 2.), lanes = 1. + gI(5., 2.), c0 = gG(6.);
  float nt = nti < .5 ? 18. : (nti < 1.5 ? 26. : 36.);
  float pitch = 2. * W / nt;
  float lh = 1. / lanes;
  float li = floor((p.y + .5) / lh);
  float ly = (fract((p.y + .5) / lh) - .5) * lh;
  float H = lh * .42;
  vec3 cA = pal(c0 + li * .25), cB = pal(c0 + .5 + li * .25);
  cA /= max(.3, max(cA.r, max(cA.g, cA.b))); cB /= max(.3, max(cB.r, max(cB.g, cB.b)));
  vec3 col = vec3(0.);
  float w = pitch * .15;
  for(int s = 0; s < 2; s++){
    float sd = float(s) * 2. - 1.;
    float xo = p.x / pitch + (s == 1 ? .5 : 0.);
    float ti = floor(xo);
    vec2 q = vec2((fract(xo) - .5) * pitch, H + ly * sd);
    float ext;
    float tx = (ti + .5) / nt;
    if(mot < .5){ float z = fract(u_beatPos / 8.); z = abs(z * 2. - 1.); ext = smoothstep(z - .05, z + .05, tx * (li > .5 ? -1. : 1.) + (li > .5 ? 1. : 0.)); }
    else if(mot < 1.5){ float on = mod(floor(u_beatPos) + float(s) + li, 2.); ext = mix(.3, 1., on * (1. - .5 * fract(u_beatPos))) + .1 * u_kick; }
    else { float h = hash21(vec2(ti * 1.7 + float(s) * 31. + li * 7., floor(u_beatPos * 4.))); ext = .25 + .75 * step(.6, h) * exp(-fract(u_beatPos * 4.) * 1.5); }
    float L = H * mix(.3, 1.08, clamp(ext, 0., 1.2));
    float d = zp_tooth(q, w, L, shp);
    vec3 c = s == 0 ? cA : cB;
    col += c * (1. - smoothstep(.0018 - px, .0018 + px, abs(d))) * .95;
    if(rnd > .5) col += c * (1. - smoothstep(-px, px, d + .006)) * .12 * step(.8, ext);
    col += c * (1. - smoothstep(.0012 - px, .0012 + px, abs(q.y))) * .3;
  }
  col *= 1. + .6 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TSPIRALSQ: nested polygons twisting into a vortex step by step; genome = sides, levels, twist, centres, highlight mode, colour
{ name: 'G_TSPIRALSQ', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .25, zoom: 1.0,
  flv: [.6, 1.2, .6], aff: [.5, .5, .2, .5, .7, .4, .4, .1], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float k = 3. + gI(1., 4.), nl = 8. + 3. * gI(2., 3.), nci = gI(4., 3.), hm = gI(5., 2.), c0 = gG(6.);
  float tw0 = mix(.05, .16, gG(3.)) * (gG(7.) > .5 ? 1. : -1.);
  float nc = nci < .5 ? 1. : (nci < 1.5 ? 3. : 5.);
  float cw = 2. * W / nc;
  float ci = floor((p.x + W) / cw);
  vec2 q = nc < 1.5 ? p : vec2(mod(p.x + W, cw) - cw * .5, p.y);
  float sg = mod(ci, 2.) * 2. - 1.;
  float st = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  float tw = tw0 * (1. + .35 * sin(st * .7854)) * sg;
  float R = min(cw * .47, .47) * (nc < 1.5 ? 1. : 1.);
  float sh = pow(.06, 1. / nl);
  float r = length(q);
  float a0 = atan(q.y, q.x);
  float sa = TAU / k;
  vec3 col = vec3(0.);
  float s16 = floor(u_beatPos * 4.);
  for(int i = 0; i < 18; i++){
    float fi = float(i);
    if(fi >= nl) break;
    float Ri = R * pow(sh, fi);
    float a = a0 - fi * tw - u_mtime * .05 * sg;
    float a2 = mod(a + sa * .5, sa) - sa * .5;
    float d = abs(r * cos(a2) - Ri * cos(sa * .5));
    float w = .0016 + .0016 * Ri / R;
    float l = 1. - smoothstep(w - px, w + px, d);
    float hl = hm < .5 ? step(abs(mod(fi - s16, nl)), .5) : step(abs(mod(fi + s16, 4.)), .5);
    vec3 c = pal(c0 + .5 * mod(fi, 2.));
    c /= max(.3, max(c.r, max(c.g, c.b)));
    col = max(col, c * l * (.55 + .6 * hl + .15 * u_kick));
  }
  col += pal(c0 + .25) * (1. - smoothstep(.01 - px, .01 + px, r)) * (.5 + .5 * u_kick);
  col *= 1. + .6 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TBLOCKFALL: blocks drop into columns on the 16ths and stack, cleared every 4 bars; genome = columns, drop order, gravity, block style, colour
{ name: 'G_TBLOCKFALL', style: 'graphic', orient: true, energy: .55, cost: 2, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.2, 1.4, .6], aff: [.55, .5, .3, .5, .9, .3, .3, 0], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
float bf_col(float d, float order, float C){
  if(order < .5) return mod(d * 5., C);
  if(order < 1.5) return floor(hash11(d * 1.37 + floor(u_gene * 60.)) * C);
  float h = floor(mod(d, C) * .5 + .5); return mod(d, 2.) < .5 ? floor(C * .5) - h : floor(C * .5) - 1. + h;
}
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float Ci = gI(1., 3.), order = gI(2., 3.), grav = gI(3., 3.), sty = gI(4., 3.), c0 = gG(5.);
  float C = Ci < .5 ? 16. : (Ci < 1.5 ? 24. : 32.);
  float bs = 2. * W / C;
  float y = p.y;
  if(grav > .5 && grav < 1.5) y = -p.y;
  else if(grav > 1.5) y = (p.x < 0. ? p.y : -p.y);
  float H = .9;
  float rows = floor(H / bs);
  float cx = floor((p.x + W) / bs);
  float ry = floor((y + H * .5) / bs);
  vec2 f = vec2(fract((p.x + W) / bs), fract((y + H * .5) / bs)) - .5;
  float cyc = mod(u_beatPos * 4., 64.);
  float dn = floor(cyc);
  float fr = fract(cyc);
  float cnt = 0.;
  for(int i = 0; i < 64; i++){
    float fi = float(i);
    if(fi >= dn) break;
    cnt += step(abs(bf_col(fi, order, C) - cx), .5);
  }
  float fall = step(abs(bf_col(dn, order, C) - cx), .5);
  float landY = min(cnt, rows - 1.);
  float fy = mix(rows, landY, smoothstep(0., .6, fr));
  float stack = step(ry, min(cnt, rows) - 1.) * step(0., ry);
  float falling = fall * step(abs((y + H * .5) / bs - .5 - fy), .5);
  float on = max(stack, falling);
  float d;
  if(sty < .5) d = max(abs(f.x), abs(f.y)) - .26;
  else if(sty < 1.5) d = length(f) - .27;
  else d = abs(max(abs(f.x), abs(f.y)) - .33) - .05;
  float pc = px / bs;
  float m = 1. - smoothstep(-pc, pc, d);
  float clearF = step(60., cyc) * (1. - fract(cyc));
  vec3 c = pal(c0 + ry / rows * .5);
  c /= max(.3, max(c.r, max(c.g, c.b)));
  float top = step(abs(ry - (min(cnt, rows) - 1.)), .5);
  vec3 col = c * m * on * (.6 + .3 * top + .5 * falling + .1 * u_kick);
  col += vec3(1.) * m * on * clearF * .4;
  float floorL = 1. - smoothstep(.0015 - px, .0015 + px, abs(y + H * .5 + .01));
  col += pal(c0 + .5) * floorL * .5;
  col *= 1. + .6 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TSHUTTER: camera-iris apertures whose blades open on the kick; genome = blades, apertures, motion, blade render, colour
{ name: 'G_TSHUTTER', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.4, 1.3, .7], aff: [.55, .5, .3, .4, .9, .3, .6, 0], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float nbi = gI(1., 3.), nai = gI(2., 3.), mot = gI(3., 3.), rnd = gI(4., 2.), c0 = gG(5.);
  float nb = nbi < .5 ? 5. : (nbi < 1.5 ? 7. : 9.);
  float na = nai < .5 ? 1. : (nai < 1.5 ? 3. : 5.);
  float cw = 2. * W / na;
  float ci = floor((p.x + W) / cw);
  vec2 q = vec2(mod(p.x + W, cw) - cw * .5, p.y);
  float R = min(cw * .44, .44);
  float st = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  float open;
  if(mot < .5) open = .35 + .3 * u_kick * bpulse(3.) + .1 * sin(u_mtime * .5 + ci);
  else if(mot < 1.5){ float k = mod(floor(u_beatPos) + ci, 4.); open = mix(.15, .7, abs(k - 1.5) / 1.5); open = mix(open, .7 * abs(mod(k + 1., 4.) - 1.5) / 1.5 + .15 * (1. - abs(mod(k + 1., 4.) - 1.5) / 1.5), smoothstep(0., .3, fract(u_beatPos))); }
  else open = .3 + .35 * step(.5, mod(floor(u_beatPos * 2.) + ci, 3.)) * exp(-fract(u_beatPos * 2.) * 2.);
  float ro = R * open;
  float rotA = (mot > 1.5 ? st * TAU / nb * .5 : u_mtime * .1) * (mod(ci, 2.) * 2. - 1.) + open * 1.2;
  float r = length(q);
  vec3 cA = pal(c0 + ci * .12), cB = pal(c0 + .5 + ci * .12);
  cA /= max(.3, max(cA.r, max(cA.g, cA.b))); cB /= max(.3, max(cB.r, max(cB.g, cB.b)));
  vec3 col = vec3(0.);
  float dmin = 1e3;
  float sec = 0.;
  for(int i = 0; i < 9; i++){
    float fi = float(i);
    if(fi >= nb) break;
    float a = fi * TAU / nb + rotA;
    vec2 n = vec2(cos(a), sin(a)), t = vec2(-n.y, n.x);
    vec2 P = n * ro;
    vec2 d0 = q - P;
    float along = dot(d0, t);
    float perp = dot(d0, n);
    float d = abs(perp) + max(-along, 0.);
    dmin = min(dmin, d);
    sec = max(sec, step(0., perp) * step(0., along) * step(perp, .015 + .0 * fi));
  }
  float inside = step(r, R);
  col += cA * (1. - smoothstep(.0018 - px, .0018 + px, dmin)) * inside;
  float sa = TAU / nb;
  float aa = atan(q.y, q.x) - rotA;
  float a2 = mod(aa + sa * .5, sa) - sa * .5;
  float pd = r * cos(a2) - ro;
  col += cB * (1. - smoothstep(.003 - px, .003 + px, abs(pd))) * (.8 + .4 * u_kick);
  if(rnd > .5) col += cA * sec * inside * .35 * step(0., pd);
  col += cA * (1. - smoothstep(.003 - px, .003 + px, abs(r - R))) * .8;
  col += cA * (1. - smoothstep(.0015 - px, .0015 + px, abs(r - R - .02))) * .35;
  col += cB * (1. - smoothstep(.006 - px, .006 + px, r)) * .8;
  col *= 1. + .6 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_THEXTRUCHET: hexagonal Truchet arcs / Y-junctions turning in 60 degree steps; genome = scale, tile kind, flip rule, line weight, colour
{ name: 'G_THEXTRUCHET', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 1, 1, 0, 1, 0, 0], fb: .15, zoom: 1.0,
  flv: [.5, 1.3, .6], aff: [.55, .5, .3, .6, .8, .3, .3, .3], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
float hx_seg(vec2 p, vec2 b){ float h = clamp(dot(p, b) / dot(b, b), 0., 1.); return length(p - b * h); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float sc = 3. + gI(1., 2.), kind = gI(2., 3.), rule = gI(3., 3.), lw0 = gI(4., 2.), c0 = gG(5.);
  vec2 g = p * sc;
  vec2 s = vec2(1., 1.7320508);
  vec2 a = mod(g, s) - s * .5, b = mod(g - s * .5, s) - s * .5;
  vec2 gv = dot(a, a) < dot(b, b) ? a : b;
  vec2 id = floor((g - gv) * 2. + .5);
  float h = hash21(id + floor(u_gene * 83.));
  float dl = rule < .5 ? floor(h * 8.) * .25 : (rule < 1.5 ? id.x * .0625 : floor(length(id) * .25) * .25);
  float x = u_beatPos - dl;
  float n = floor(x), e = smoothstep(0., .3, fract(x));
  float base = floor(h * 2.);
  vec2 q = rot((base + n + e) * PI / 3.) * gv;
  float d = 1e3;
  for(int k = 0; k < 3; k++){
    float ak = float(k) * 2.0944 + .5236;
    vec2 cor = .57735 * vec2(cos(ak), sin(ak));
    vec2 mid = .5 * vec2(cos(float(k) * 2.0944), sin(float(k) * 2.0944));
    if(kind < .5) d = min(d, abs(length(q - cor) - .28868));
    else if(kind < 1.5) d = min(d, hx_seg(q, mid));
    else { d = min(d, abs(length(q - cor) - .28868)); if(k == 0) d = min(d, abs(length(q) - .1)); }
  }
  float pc = px * sc;
  float lw = (lw0 > .5 ? .015 : .01) + .004 * u_kick;
  float l = 1. - smoothstep(lw - pc, lw + pc, d);
  float moving = 4. * e * (1. - e);
  vec3 c = pal(c0 + .5 * mod(base + n, 2.));
  c /= max(.3, max(c.r, max(c.g, c.b)));
  vec3 col = c * l * (.85 + .5 * moving + .1 * u_kick);
  float he = max(abs(gv.x), abs(gv.x) * .5 + abs(gv.y) * .866);
  col += pal(c0 + .25) * (1. - smoothstep(.012 - pc, .012 + pc, abs(he - .5))) * .08;
  col *= 1. + .6 * u_drop;
  return col;
}`},
// =================================================================== INSTRUMENTS / POP GEOMETRY
// ------------------------------------------------------------------ G_TSCOPEGRID: wall of tiny Lissajous scopes with beat-locked beams; genome = rows, ratio set, render, frame, colour
{ name: 'G_TSCOPEGRID', style: 'graphic', orient: true, energy: .5, cost: 2, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.5, 1.3, .5], aff: [.5, .4, .2, .5, .6, .5, .4, .2], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float rows = 1. + gI(1., 3.), rset = gI(2., 3.), rnd = gI(3., 2.), frm = gI(4., 2.), c0 = gG(5.);
  float cs = 1. / rows;
  float cols = floor(2. * W / cs);
  float cwid = 2. * W / cols;
  vec2 id = vec2(floor((p.x + W) / cwid), floor((p.y + .5) / cs));
  vec2 q = vec2(mod(p.x + W, cwid) - cwid * .5, mod(p.y + .5, cs) - cs * .5);
  float ci = id.x + id.y * cols;
  float a, b;
  if(rset < .5){ a = 1. + mod(ci, 3.); b = 1. + mod(ci * 3. + 1., 4.); }
  else if(rset < 1.5){ a = 1. + mod(ci, 3.); b = a + 1.; }
  else { a = 3.; b = 2.; }
  float A = cs * .36 * (1. + .06 * u_kick);
  float ph = u_mtime * .25 + ci * .7 + (rset > 1.5 ? ci * .4 : 0.);
  float d = 1e3;
  vec2 prev = A * vec2(sin(ph), sin(0.));
  for(int i = 1; i <= 96; i++){
    float t = float(i) / 96. * TAU;
    vec2 cur = A * vec2(sin(a * t + ph), sin(b * t));
    vec2 pa = q - prev, ba = cur - prev;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0., 1.);
    d = min(d, length(pa - ba * h));
    prev = cur;
  }
  float tb = fract(u_beatPos / 2. + ci * .0625) * TAU;
  vec2 beam = A * vec2(sin(a * tb + ph), sin(b * tb));
  vec3 c = pal(c0 + .5 * mod(id.x + id.y, 2.));
  c /= max(.3, max(c.r, max(c.g, c.b)));
  float w = .0013;
  float l = 1. - smoothstep(w - px, w + px, d);
  if(rnd > .5) l *= .35 + .65 * step(.5, fract(atan(q.y, q.x) * 6. + u_mtime));
  vec3 col = c * l * .8;
  float db = length(q - beam);
  col += mix(c, vec3(1.), .5) * (1. - smoothstep(.007 - px, .007 + px, db)) * (1. + .5 * u_kick);
  col += c * exp(-db * 60.) * .3;
  vec2 aq = abs(q);
  float fe = min(abs(aq.x - cwid * .47), abs(aq.y - cs * .47));
  float frame = frm < .5 ? (1. - smoothstep(.0012 - px, .0012 + px, fe)) * step(aq.x, cwid * .47 + .002) * step(aq.y, cs * .47 + .002) * step(cwid * .47 - aq.x + cs * .47 - aq.y, cs * .12)
                         : (1. - smoothstep(.0012 - px, .0012 + px, min(aq.x, aq.y))) * step(max(aq.x, aq.y), cs * .04);
  col += pal(c0 + .25) * frame * .5;
  col *= 1. + .6 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TRULER: stacked measuring rulers sliding at different scales with a cursor; genome = count, tick system, motion, cursor, colour
{ name: 'G_TRULER', style: 'graphic', orient: true, energy: .45, cost: 1, prim: .9, sec: 1.2, xf: [8, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.2, 1.4, .5], aff: [.45, .4, .2, .5, .7, .2, .5, 0], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float nr = 3. + 2. * gI(1., 3.), tsy = gI(2., 3.), mot = gI(3., 3.), cur = gI(4., 3.), c0 = gG(5.);
  float sub = tsy < .5 ? 10. : (tsy < 1.5 ? 8. : 12.);
  float lh = .9 / nr;
  float ri = floor((p.y + .45) / lh);
  float ly = mod(p.y + .45, lh) - lh * .5;
  float ins = step(0., ri) * step(ri, nr - 1.);
  float sc = exp2(mod(ri, 3.)) * .35;
  float dir = mod(ri, 2.) * 2. - 1.;
  float off;
  if(mot < .5) off = (floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos))) * .25 * dir;
  else if(mot < 1.5) off = u_mtime * .08 * dir * (1. + ri * .3);
  else off = sin(u_mtime * .3 + ri) * .6;
  float x = p.x * sc * 2. + off;
  float fx = fract(x * sub);
  float mi = floor(x * sub);
  float tk = abs(fx - .5);
  float major = step(mod(mi + 1., sub), .5);
  float half_ = step(mod(mi + 1., sub * .5), .5);
  float th = lh * (.12 + .14 * half_ + .2 * major);
  float base = -lh * .3;
  float pxx = px * sc * 2. * sub;
  float tick = (1. - smoothstep(.06 - pxx, .06 + pxx, tk)) * step(ly, base + th) * step(base, ly);
  float bl = 1. - smoothstep(.0012 - px, .0012 + px, abs(ly - base));
  float cx;
  if(cur < .5) cx = W * .95 * (2. * fract(u_beatPos / 8.) - 1.);
  else if(cur < 1.5) cx = 0.;
  else cx = W * .9 * sin(u_mtime * .4 + ri * .5);
  float near = exp(-abs(p.x - cx) * 6.);
  vec3 c = pal(c0 + .5 * mod(ri, 2.));
  c /= max(.3, max(c.r, max(c.g, c.b)));
  float tickB = (.45 + .4 * major) + near * .6;
  vec3 col = c * (tick * tickB + bl * .45) * ins;
  float flash = step(abs(mod(floor(u_beatPos * 4.), nr) - ri), .5) * exp(-fract(u_beatPos * 4.) * 3.);
  col += c * tick * flash * major * .6 * ins;
  vec3 cc = pal(c0 + .25); cc /= max(.3, max(cc.r, max(cc.g, cc.b)));
  col += cc * (1. - smoothstep(.0015 - px, .0015 + px, abs(p.x - cx))) * (.6 + .4 * u_kick) * step(abs(p.y), .46);
  col += cc * (1. - smoothstep(.005 - px, .005 + px, length(vec2(p.x - cx, ly - base)))) * ins * (.8 + .4 * u_kick);
  col *= 1. + .6 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TPLUSFIELD: Swiss grid of tiny marks that turn and light where a hidden shape passes; genome = pitch, mark, shape, motion, colour
{ name: 'G_TPLUSFIELD', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.4, 1.3, .6], aff: [.5, .5, .2, .6, .7, .3, .3, .1], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
float pf_box(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
float pf_shape(vec2 c, float shp, float t){
  if(shp < .5) return length(c) - .3;
  if(shp < 1.5){ vec2 r = rot(t) * c; return pf_box(r, vec2(.24)); }
  if(shp < 2.5){ vec2 r = rot(t) * c; return max(abs(r.x) * .866 + r.y * .5, -r.y) - .2; }
  return abs(length(c) - .3) - .07;
}
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float pitch = 10. + 4. * gI(1., 3.), mk = gI(2., 3.), shp = gI(3., 4.), mot = gI(4., 3.), c0 = gG(5.);
  vec2 g = p * pitch;
  vec2 cen = (floor(g) + .5) / pitch;
  vec2 l = fract(g) - .5;
  float st = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  float v = 0.;
  for(int i = 0; i < 3; i++){
    float fi = float(i);
    vec2 sc;
    if(mot < .5) sc = vec2(mod(st * .25 + fi * W * 2. / 3., W * 2.) - W, 0.);
    else if(mot < 1.5) sc = vec2((fi - 1.) * W * .66, .1 * sin(st * 1.5708 + fi));
    else sc = vec2((fi - 1.) * W * .66 + sin(u_mtime * .3 + fi) * .3, 0.);
    float S = mot > .5 && mot < 1.5 ? 1. + .2 * u_kick + .15 * sin(st * 3.1416 + fi * 2.) : 1. + .08 * u_kick;
    float d = pf_shape((cen - sc) / S, shp, st * .3927 * (mod(fi, 2.) * 2. - 1.));
    v = max(v, 1. - smoothstep(-.02, .03, d));
  }
  float ang = v * .7854;
  vec2 r = rot(ang) * l;
  float sz = mix(.16, .34, v);
  float d;
  if(mk < .5) d = min(pf_box(r, vec2(sz, .055)), pf_box(r, vec2(.055, sz)));
  else if(mk < 1.5) d = length(l) - mix(.06, .3, v);
  else d = pf_box(r, vec2(sz, .05));
  float pp = px * pitch;
  float m = 1. - smoothstep(-pp, pp, d);
  vec3 cA = pal(c0), cB = pal(c0 + .5);
  cA /= max(.3, max(cA.r, max(cA.g, cA.b))); cB /= max(.3, max(cB.r, max(cB.g, cB.b)));
  vec3 col = mix(cA * .35, cB * (.9 + .15 * u_kick), v) * m;
  col *= 1. + .6 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TPOPRINGS: Memphis constellation of rings / half-discs / arches popping in sequence; genome = count, arrangement, shape set, pop order, colours
{ name: 'G_TPOPRINGS', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.1, sec: .9, xf: [8, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.5, 1.2, .6], aff: [.55, .6, .2, .4, .8, .2, .1, .3], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float N = 8. + 4. * gI(1., 3.), arr = gI(2., 3.), sset = gI(3., 4.), ord = gI(4., 2.), c0 = gG(5.);
  float s16 = floor(u_beatPos * 4.), f16 = fract(u_beatPos * 4.);
  float bar = floor(u_beatPos / 4.);
  vec3 col = vec3(0.);
  for(int i = 0; i < 16; i++){
    float fi = float(i);
    if(fi >= N) break;
    float h1 = hash11(fi * 1.7 + floor(u_gene * 90.)), h2 = hash11(fi * 3.1 + 7.), h3 = hash11(fi * 5.3 + 2.);
    float x = (fi + .5) / N * 2. * W * .94 - W * .94;
    vec2 c;
    if(arr < .5) c = vec2(x, (mod(fi, 2.) - .5) * .32 + (h1 - .5) * .1);
    else if(arr < 1.5) c = vec2(x + (h2 - .5) * .15, (h1 - .5) * .62);
    else c = vec2(x, .25 * sin(fi / N * TAU * 1.5 + u_mtime * .2));
    float R = mix(.06, .15, h2);
    float slot = ord < .5 ? mod(fi * 5., 16.) : mod(fi, 16.);
    float age = mod(s16 - slot, 16.) + f16;
    float pop = exp(-age * 1.5);
    R *= 1. + .3 * pop;
    vec2 q = rot((floor(h3 * 4.) + bar + smoothstep(0., .3, fract(u_beatPos / 4.)) * step(.5, h1)) * 1.5708) * (p - c);
    float t = mod(sset + floor(h3 * 2.) * 2. + fi, 5.);
    float r = length(q);
    float d;
    if(t < .5) d = abs(r - R) - .007;
    else if(t < 1.5) d = abs(max(r - R, q.y)) - .007;
    else if(t < 2.5) d = r - R * .45;
    else if(t < 3.5) d = max(abs(r - R) - .007, -q.y);
    else d = min(abs(r - R) - .006, abs(r - R * .6) - .006);
    float m = 1. - smoothstep(-px, px, d);
    float fillm = (1. - smoothstep(-px, px, r - R * .92)) * pop * .45 * step(t, .5);
    vec3 c1 = pal(c0 + floor(h1 * 3.) / 3.);
    c1 /= max(.3, max(c1.r, max(c1.g, c1.b)));
    col = max(col, c1 * (m * (.85 + .4 * pop) + fillm));
  }
  col *= 1. + .6 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TSTACKBARS: stacked bars forming a stepped silhouette that rolls on the beat; genome = bar count, profile, alignment, style, colour
{ name: 'G_TSTACKBARS', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.0, sec: 1.1, xf: [8, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.2, 1.4, .6], aff: [.55, .5, .3, .5, .9, .3, .4, 0], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
float sb_prof(float i, float nb, float pr, float bar){
  float u = mod(i, nb) / max(nb - 1., 1.);
  if(pr < .5) return .15 + .85 * u;
  if(pr < 1.5) return .15 + .85 * (1. - abs(u * 2. - 1.));
  if(pr < 2.5) return .15 + .85 * abs(u * 2. - 1.);
  return .15 + .85 * hash11(mod(i, nb) * 1.3 + bar * 7.7);
}
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float nb = 6. + 3. * gI(1., 3.), pr = gI(2., 4.), al = gI(3., 4.), sty = gI(4., 3.), c0 = gG(5.);
  float bh = .86 / nb;
  float bi = floor((p.y + .43) / bh);
  float ly = mod(p.y + .43, bh) - bh * .5;
  float ins = step(0., bi) * step(bi, nb - 1.);
  float x = u_beatPos;
  float n = floor(x), e = smoothstep(0., .35, fract(x));
  float bar = floor(u_beatPos / 4.);
  float L = mix(sb_prof(bi + n, nb, pr, bar), sb_prof(bi + n + 1., nb, pr, bar), e) * W * .95 * (1. + .03 * u_kick);
  float X;
  if(al < .5) X = p.x + W * .95;
  else if(al < 1.5) X = abs(p.x) * 2.;
  else if(al < 2.5) X = W * .95 - p.x;
  else X = (W * .95 - abs(p.x)) * 2.;
  float dx = X - L;
  float th = bh * (sty > 1.5 ? .12 : .2);
  float d = max(dx, abs(ly) - th);
  float m;
  if(sty < .5) m = 1. - smoothstep(-px, px, d);
  else if(sty < 1.5) m = 1. - smoothstep(.0016 - px, .0016 + px, abs(d));
  else m = (1. - smoothstep(-px, px, d)) * step(.35, fract(X * 14. - u_mtime * .4));
  m *= step(0., X);
  float cap = (1. - smoothstep(.003 - px, .003 + px, abs(dx))) * step(abs(ly), bh * .4);
  vec3 c = pal(c0 + bi / nb * .5);
  c /= max(.3, max(c.r, max(c.g, c.b)));
  float lead = step(abs(mod(bi - floor(u_beatPos * 4.), nb)), .5);
  vec3 col = c * (m * (.75 + .35 * lead) + cap * (.9 + .3 * u_kick)) * ins;
  col *= 1. + .6 * u_drop;
  return col;
}`},
// ------------------------------------------------------------------ G_TRAINBOWS: rows of Memphis rainbow arches flipping and chasing bands; genome = count, bands, orientation pattern, motion, colours
{ name: 'G_TRAINBOWS', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.1, sec: .9, xf: [8, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.5, 1.2, .6], aff: [.5, .6, .1, .5, .8, .2, .1, .3], src: `
float gG(float k){ return fract(sin(u_gene * 127.1 + k * 311.7) * 43758.5453); }
float gI(float k, float n){ return floor(gG(k) * n); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float nai = gI(1., 3.), nbn = 3. + gI(2., 3.), ori = gI(3., 3.), mot = gI(4., 3.), c0 = gG(5.);
  float na = nai < .5 ? 4. : (nai < 1.5 ? 6. : 8.);
  float cw = 2. * W / na;
  float ai = floor((p.x + W) / cw);
  vec2 q = vec2(mod(p.x + W, cw) - cw * .5, p.y);
  float R = min(cw * .46, .42);
  float up = ori < .5 ? 1. : (ori < 1.5 ? mod(ai, 2.) * 2. - 1. : (mod(floor(ai / 2.), 2.) * 2. - 1.));
  float ang = 0.;
  if(mot < .5){ float x = u_beatPos - ai * .25; ang = (floor(x / 2.) + smoothstep(0., .25, fract(x / 2.) * 2.)) * PI; }
  else if(mot < 1.5) q.y -= .06 * up * abs(sin((u_beatPos + ai * .5) * PI)) * (.6 + .4 * u_kick);
  q = rot(ang) * q;
  q.y = q.y * up + R * .45;
  float r = length(q);
  float bw = R / nbn;
  float bi = floor(r / bw);
  float bf = fract(r / bw) - .5;
  float ins = step(0., q.y) * step(r, R) * step(1., bi);
  float lw = .11 + .04 * u_kick;
  float pc = px / bw;
  float band = 1. - smoothstep(lw - pc, lw + pc, abs(bf));
  float s16 = floor(u_beatPos * 4.);
  float chase = mot > 1.5 ? step(abs(mod(bi + ai - s16, nbn)), .5) : 0.;
  vec3 c = pal(c0 + bi / nbn * .6);
  c /= max(.3, max(c.r, max(c.g, c.b)));
  vec3 col = c * band * ins * (.75 + .5 * chase + .1 * u_kick);
  col += c * (1. - smoothstep(.0015 - px, .0015 + px, abs(q.y))) * step(r, R) * .4 * step(bw * .9, r);
  col *= 1. + .6 * u_drop;
  return col;
}`},
];

NEW.forEach(g => {
  g.flv = { psy: g.flv[0], techno: g.flv[1], peak: g.flv[2] };
  if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff;
  AEIOU.GENS.push(g);
});
})();
