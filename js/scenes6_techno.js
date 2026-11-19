// aeiou visualizer - generator expansion VI: TECHNO family (all text-free, names prefixed T_)
// Machines of light, instruments, op-art line fields, mechanical choreographies stepping on the beat.
// Each entry carries its own flavor weights (flv) and SMART affinity (aff: energy, bright, rough, dense, perc, acid, sinister, organic).
window.AEIOU = window.AEIOU || {};

(function(){
const NEW = [
// ------------------------------------------------------------------ T_GANTRY: three parallax Warren-truss bridges, stepping half a bay per beat
{ name: 'T_GANTRY', style: 'graphic', orient: true, energy: .6, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 2, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.3, 1.3, .7], aff: [.6, .4, .4, .5, .7, .1, .6, 0], src: `
float tg_seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float fw = fwidth(p.x) * 1.2;
  float stp = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  for(int i = 0; i < 3; i++){
    float fi = float(i);
    float s = 1. / (1. + fi * .7);
    float yc = -.18 + fi * .24;
    vec2 q = (p - vec2(0., yc)) / s;
    float B = .2, H = .22;
    float dir = mod(fi, 2.) * 2. - 1.;
    float x = q.x + dir * (stp * B * .5 + u_mtime * .05 * (1. + u_build * 2.));
    float k = floor(x / B), f = x - k * B;
    float sg = mod(k, 2.) * 2. - 1.;
    float chord = abs(abs(q.y) - H * .5);
    float inside = step(abs(q.y), H * .5);
    float vert = min(f, B - f) + max(abs(q.y) - H * .5, 0.);
    float diag = tg_seg(vec2(f, q.y), vec2(0., -H * .5 * sg), vec2(B, H * .5 * sg));
    float node = length(vec2(min(f, B - f), abs(abs(q.y) - H * .5)));
    float depth = 1. - fi * .28;
    float lit = step(mod(k - floor(u_beatPos * 2.) * dir, 8.), .5) * bpulse(3.) * (.5 + u_kick) + u_drop * .6;
    float w = .0016 / s;
    float lc = 1. - smoothstep(w * 1.4, w * 1.4 + fw / s, chord);
    float lv = (1. - smoothstep(w, w + fw / s, vert)) * inside;
    float ld = 1. - smoothstep(w, w + fw / s, diag);
    float hat = step(.75, hash11(k * 3.1 + fi + floor(u_time * 14.))) * u_hat;
    col += pal(.0) * (lc * .55 + lv * .35) * depth;
    col += mix(pal(.0), pal(.5), clamp(lit, 0., 1.)) * ld * (.3 + 1.3 * lit) * depth;
    col += pal(.5) * exp(-diag * s * 140.) * lit * .25 * depth;
    col += pal(.5) * (1. - smoothstep(.006, .006 + fw / s, node)) * (.25 + 1.2 * hat + lit * .5) * depth;
  }
  return col;
}`},
// ------------------------------------------------------------------ T_SCANNER: a scan bar sweeps the wall each bar and reveals a hidden topographic map
{ name: 'T_SCANNER', style: 'graphic', orient: true, energy: .45, cost: 1, prim: 1.0, sec: 1.1, xf: [8, 0, 1, 0, 0, 0, 0], fb: .25, zoom: 1.0,
  flv: [.6, 1.3, .6], aff: [.4, .4, .3, .5, .5, .3, .7, .3], src: `
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float bar = floor(u_beatPos / 4.);
  float ph = fract(u_beatPos / 4.);
  float dir = mod(bar, 2.) * 2. - 1.;
  float sx = dir * mix(-W * 1.05, W * 1.05, ph);
  float gl = (hash11(floor(p.y * 14.) + floor(u_time * 24.)) - .5) * .06 * u_snare;
  float sxx = sx + gl;
  float behind = (sxx - p.x) * dir;
  float fw = fwidth(p.x);
  vec2 q = p * 1.5 + vec2(hash11(bar * 1.7 + u_seed * 9.) * 40., hash11(bar + 3.) * 40.);
  float h = fbm(q) + .35 * fbm(q * 2.3 + 5.);
  float c = h * (9. + 7. * u_build);
  float cf = fwidth(c);
  float id = floor(c + .5);
  float dl = abs(fract(c + .5) - .5);
  float major = step(mod(id, 4.), .5);
  float iso = 1. - smoothstep(cf * (.5 + major * .6), cf * (1.5 + major * .6), dl);
  float rev = behind > 0. ? .22 + .78 * exp(-behind * (1.4 - .6 * u_drop)) : 0.;
  rev = max(rev, .25 * u_drop * step(0., behind));
  float edge = exp(-abs(behind) * 40.);
  vec3 col = mix(pal(.0), pal(.5), major) * iso * (rev * (.55 + .5 * major + .5 * u_kick) + edge * 1.2);
  float peak = step(.0, behind) * (1. - smoothstep(.004, .004 + fw, abs(fract(c) - .02) * .02)) * 0.;
  float d = abs(p.x - sxx);
  col += mix(pal(.5), vec3(1.), .4) * (1. - smoothstep(.0015 + .002 * u_kick, .0015 + .002 * u_kick + fw * 1.2, d)) * (.9 + .6 * u_kick);
  col += pal(.5) * exp(-d * 70.) * (.25 + .4 * u_kick);
  float tick = step(abs(fract(p.y * 20.) - .5), .07) * (1. - smoothstep(.012, .012 + fw, d));
  col += pal(.5) * tick * .6;
  vec2 g = abs(fract(p * 4. + .5) - .5) / 4.;
  col += pal(.0) * (1. - smoothstep(.0, fw * 1.2, min(g.x, g.y))) * .05 + peak;
  return col;
}`},
// ------------------------------------------------------------------ T_STEPSEQ: 16-step x 5-row pad sequencer, playhead on 16ths, pads burst when triggered
{ name: 'T_STEPSEQ', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.2, 1.4, .6], aff: [.5, .5, .2, .6, .9, .2, .3, 0], src: `
float ts_box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
vec3 gen(vec2 p){
  float W = u_aspect * .5 * .94;
  float cw = 2. * W / 16., rh = .17;
  vec2 g = vec2((p.x + W) / cw, (p.y + rh * 2.5) / rh);
  vec2 id = floor(g);
  float fw = fwidth(p.x) * 1.2;
  float s16 = mod(floor(u_beatPos * 4.), 16.);
  float sub = fract(u_beatPos * 4.);
  float bar = floor(u_beatPos / 4.);
  vec3 col = vec3(0.);
  float st = clamp(id.x, 0., 15.), row = clamp(id.y, 0., 4.);
  float ingrid = step(0., g.x) * step(g.x, 16.) * step(0., g.y) * step(g.y, 5.);
  float on;
  if(row < .5) on = step(mod(st, 4.), .5);
  else if(row < 1.5) on = step(abs(mod(st, 8.) - 4.), .5) + step(.85, hash11(st + bar * 5.)) * step(.5, mod(st, 2.));
  else if(row < 2.5) on = step(abs(mod(st, 4.) - 2.), .5) + step(.6 - .3 * u_build, hash11(st * 1.3 + bar));
  else on = step(.68 - .25 * u_build - .2 * u_drop, hash21(vec2(st, row) + bar * vec2(1.3, 7.)));
  on = min(on, 1.);
  vec2 c = (fract(g) - .5) * vec2(cw, rh);
  float d = ts_box(c, vec2(cw * .36, rh * .34), .014);
  float head = step(abs(st - s16), .5);
  float trig = head * on * exp(-sub * 2.5);
  float outline = 1. - smoothstep(.0012, .0012 + fw, abs(d));
  float fill = 1. - smoothstep(-fw, 0., d);
  float hat = step(1.5, row) * step(row, 2.5) * on * u_hat * step(.5, hash11(st + floor(u_time * 16.)));
  col += pal(row * .1) * outline * (.22 + .4 * on + .6 * head);
  col += pal(row * .1) * fill * on * (.08 + .25 * hat);
  col += mix(pal(row * .1), vec3(1.), .25) * fill * trig * (.8 + .8 * u_kick * step(row, .5) + .4 * u_drop);
  float ring = abs(d - sub * .05);
  col += pal(.5) * (1. - smoothstep(.0012, .0012 + fw, ring)) * head * on * (1. - sub) * (.6 + u_kick);
  col *= ingrid;
  float gx = fract((p.x + W) / (cw * 4.) + .5) - .5;
  float sep = (1. - smoothstep(.0, fw * 1.2, abs(gx) * cw * 4.)) * step(abs(p.y), rh * 2.5);
  col += pal(.0) * sep * .12;
  float my = p.y + rh * 2.5 + .035;
  float mx = (fract(g.x) - .5) * cw;
  float mk = (1. - smoothstep(.006, .006 + fw, length(vec2(mx, my)))) * step(0., g.x) * step(g.x, 16.);
  col += mix(pal(.0), pal(.5), head) * mk * (.2 + 1.1 * head);
  return col;
}`},
// ------------------------------------------------------------------ T_PISTONS: an eight-cylinder engine in line art, crankshaft turns once per beat
{ name: 'T_PISTONS', style: 'graphic', orient: true, energy: .7, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.3, 1.4, .8], aff: [.7, .5, .4, .5, .9, .1, .6, 0], src: `
float tp_seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
float tp_ln(float d, float w, float fw){ return 1. - smoothstep(w, w + fw, d); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float N = 8.;
  float cw = 2. * W / N;
  float id = floor((p.x + W) / cw);
  vec2 q = vec2((fract((p.x + W) / cw) - .5) * cw, p.y);
  float fw = fwidth(p.x) * 1.2;
  float off = mod(id * 3., 4.) * .25;
  float lp = u_beatPos - off;
  float th = TAU * lp;
  float r = .09, L = .26;
  vec2 cc = vec2(0., -.33);
  vec2 cp = cc + r * vec2(sin(th), cos(th));
  float py = cc.y + r * cos(th) + sqrt(L * L - r * r * sin(th) * sin(th));
  float pw = min(cw * .3, .1), ph = .045;
  float cyl1 = .15;
  float fire = exp(-fract(lp) * 5.) * (.35 + .9 * u_kick * step(off, .01) + .6 * u_drop);
  vec3 col = vec3(0.);
  // static block: cylinder walls, head, base, main shaft
  float wall = abs(abs(q.x) - pw - .008) + max(abs(q.y - (cyl1 - .175)) - .175, 0.);
  float head = abs(q.y - cyl1) + max(abs(q.x) - pw - .008, 0.);
  col += pal(.0) * (tp_ln(wall, .0016, fw) + tp_ln(head, .0022, fw)) * .55;
  float shaft = abs(p.y - cc.y) + max(r + .012 - abs(q.x), 0.) * 10.;
  col += pal(.0) * tp_ln(shaft, .0014, fw) * .35;
  col += pal(.0) * tp_ln(abs(p.y + .44), .0012, fw) * .25;
  // moving parts
  col += pal(.0) * tp_ln(abs(length(q - cc) - r), .0014, fw) * .5;
  col += pal(.5) * tp_ln(length(q - cc), .006, fw) * .6;
  col += pal(.0) * tp_ln(tp_seg(q, cc, cp), .0035, fw) * .8;
  col += pal(.0) * tp_ln(tp_seg(q, cp, vec2(0., py)), .0022, fw) * .9;
  col += pal(.5) * tp_ln(length(q - cp), .005, fw);
  vec2 pb = abs(q - vec2(0., py + ph * .7)) - vec2(pw, ph);
  float pist = length(max(pb, 0.)) + min(max(pb.x, pb.y), 0.);
  col += pal(.0) * tp_ln(abs(pist), .0018, fw) * (.8 + .6 * fire);
  float rings = abs(fract((q.y - py) / .018) - .5) * .018;
  col += pal(.0) * tp_ln(rings, .0008, fw) * step(pist, 0.) * step(q.y, py + ph * 1.2) * .4;
  // combustion chamber flash
  float chamber = step(abs(q.x), pw) * step(py + ph * 1.7, q.y) * step(q.y, cyl1 - .002);
  col += pal(.5) * chamber * fire * .7;
  col += mix(pal(.5), vec3(1.), .4) * tp_ln(length(q - vec2(0., cyl1 + .012)), .006, fw) * (.3 + 2. * fire);
  // exhaust pulse rising from the head
  float ey = cyl1 + .03 + fract(lp) * .28;
  float ex = abs(q.y - ey) + max(abs(q.x) - pw * (1. - fract(lp) * .6), 0.);
  col += pal(.5) * tp_ln(ex, .0015, fw) * (1. - fract(lp)) * (.5 + u_hat);
  return col;
}`},
// ------------------------------------------------------------------ T_RILEY: Bridget-Riley style op-art line field, waves of varying width, phase steps on the beat
{ name: 'T_RILEY', style: 'graphic', energy: .45, cost: 1, prim: 1.0, sec: .8, xf: [8, 1, 1, 0, 0, 1, 0], fb: .1, zoom: 1.0,
  flv: [.7, 1.2, .5], aff: [.4, .5, .3, .9, .5, .3, .4, .4], src: `
vec3 gen(vec2 p){
  float N = 26. + floor(u_build * 3.) * 4.;
  float t = u_mtime * .3;
  float bp = floor(u_beatPos) + smoothstep(0., .25, fract(u_beatPos));
  float env = smoothstep(-.2, 1., cos(p.x * .9 - t * .5)) ;
  float A = (.25 + 2.6 * env) * (1. + .5 * u_kick + .6 * u_drop);
  float f = p.y * N + A * sin(p.x * 4.2 + p.y * 4. - t * 1.3 - bp * .7854);
  float w = .08 + .42 * env * (.6 + .4 * sin(p.y * 3. + t));
  float fw = fwidth(f) * 2.;
  float dl = abs(fract(f) - .5) * 2.;
  float line = 1. - smoothstep(w - fw * .5, w + fw * .5, dl);
  float id = floor(f);
  float band = exp(-abs(mod(id - floor(u_beatPos) * 3., 18.) - 3.) * .7) * bpulse(2.);
  float hat = step(.94, hash11(id * 7.3 + floor(u_time * 18.))) * u_hat;
  return mix(pal(.0), pal(.5), clamp(band * 1.5, 0., 1.)) * line * (.45 + 1.2 * band + .6 * hat + .2 * u_bass);
}`},
// ------------------------------------------------------------------ T_HALLWAY: endless corridor of doors and ceiling light panels; the far door opens on the drop
{ name: 'T_HALLWAY', style: 'graphic', orient: true, energy: .6, cost: 1, prim: 1.0, sec: .7, xf: [8, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.4, 1.3, .7], aff: [.6, .4, .3, .5, .7, .1, .8, 0], src: `
float th_box(vec2 p, vec2 c, vec2 b){ vec2 q = abs(p - c) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
vec3 gen(vec2 p){
  float A = 1.25, B = .42;
  vec2 a = abs(p);
  float sw = a.x / A, sc = a.y / B;
  float m = max(sw, sc);
  float z = 1. / max(m, 1e-3);
  float spd = u_mtime * (1.1 + 1.5 * u_build);
  float zz = z + spd;
  float fog = exp(-z * .16);
  vec3 col = vec3(0.);
  float ZE = 13.;
  if(z > ZE){
    vec2 e = p * ZE;
    float open = .12 + .5 * u_drop + .15 * u_kick;
    float dd = th_box(e, vec2(0., -B * .25), vec2(A * .12 * open, B * .75));
    float fwe = fwidth(dd);
    col += mix(pal(.5), vec3(1.), .3) * (1. - smoothstep(-fwe, fwe, dd)) * (.6 + 1.4 * u_drop) * .6;
    float fr = th_box(e, vec2(0., -B * .25), vec2(A * .16, B * .78));
    col += pal(.0) * (1. - smoothstep(.0, fwidth(fr) * 1.5, abs(fr))) * .5;
    return col;
  }
  float corner = 1. - smoothstep(.0, fwidth(sw - sc) * 1.5, abs(sw - sc));
  col += pal(.0) * corner * .45 * fog;
  float n;
  if(sw > sc){
    float v = p.y * z / B;
    float u = mod(zz, 3.);
    n = floor(zz / 3.) + step(0., p.x) * 17.;
    float dd = th_box(vec2(u, v), vec2(1.3, -.2), vec2(.42, .8));
    float lw = fwidth(dd) * 1.3;
    float lit = step(.55, hash11(n + floor(u_beatPos) * 3.7)) * bpulse(2.5) * (.6 + u_kick);
    col += pal(.0) * (1. - smoothstep(.0, lw, abs(dd))) * (.55 + lit) * fog;
    col += pal(.5) * (1. - smoothstep(-lw, 0., dd)) * lit * .25 * fog;
    float rail = abs(v - .25);
    col += pal(.0) * (1. - smoothstep(.0, fwidth(v) * 1.3, rail)) * .2 * fog;
  } else {
    float u = p.x * z / A;
    float w = mod(zz, 2.);
    n = floor(zz / 2.);
    float chase = step(mod(n + floor(u_beatPos * 2.), 4.), .5);
    float dd = th_box(vec2(u, w), vec2(0., .7), vec2(.32, .38));
    float lw = fwidth(dd) * 1.3;
    float panel = 1. - smoothstep(-lw, 0., dd);
    float edge = 1. - smoothstep(.0, lw, abs(dd));
    float k = p.y > 0. ? 1. : .3;
    float lvl = .1 + chase * (.5 + .9 * u_kick) * bpulse(1.5) + .3 * u_drop;
    col += mix(pal(.0), vec3(1.), .2) * panel * lvl * k * fog * .8 + pal(.0) * edge * .5 * k * fog;
    if(p.y < 0.){
      float gl = 1. - smoothstep(.0, fwidth(u) * 1.3, abs(abs(u) - .7));
      col += pal(.5) * gl * .25 * fog;
    }
  }
  return col * smoothstep(.0, .02, m - 1. / ZE);
}`},
// ------------------------------------------------------------------ T_LASERNET: two crossing laser fans from the floor corners; crossings spark
{ name: 'T_LASERNET', style: 'graphic', orient: true, energy: .85, cost: 1, prim: .9, sec: 1.2, xf: [8, 0, 2, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [.5, 1.3, 1.1], aff: [.8, .6, .3, .5, .7, .3, .5, 0], src: `
float tl_fan(vec2 p, vec2 o, float a0, float sp, float n, float sd, float fw){
  vec2 v = p - o; float r = length(v);
  float a = atan(v.x, v.y);
  float k = (a - a0) / sp + (n - 1.) * .5;
  float j = clamp(floor(k + .5), 0., n - 1.);
  float aj = a0 + (j - (n - 1.) * .5) * sp;
  float d = r * abs(sin(a - aj));
  float on = step(.25 - .2 * u_drop, hash11(j * 1.7 + sd + floor(u_beatPos * 2.) * 3.1));
  on *= 1. - u_snare * step(.6, hash11(j + floor(u_time * 20.)));
  float w = .0012 + r * .0008;
  return on * ((1. - smoothstep(w, w + fw, d)) + exp(-d * 160.) * .18) * exp(-r * .3) * step(0., dot(v, vec2(sin(aj), cos(aj))));
}
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float fw = fwidth(p.x) * 1.2;
  float s = floor(u_beatPos) + smoothstep(0., .35, fract(u_beatPos));
  float n = 9. + floor(u_build * 2.) * 2.;
  float sp = .06 + .025 * sin(s * .9) + .02 * u_kick;
  float a1 = .75 + .3 * sin(s * 1.3 + u_seed * 5.);
  float a2 = -.75 - .3 * sin(s * 1.3 + 2. + u_seed * 5.);
  float A = tl_fan(p, vec2(-W, -.52), a1, sp, n, 1., fw);
  float Bm = tl_fan(p, vec2(W, -.52), a2, sp, n, 7., fw);
  float C = u_drop > .01 ? tl_fan(p, vec2(0., .56), PI + .4 * sin(s * .7), sp * 1.6, 11., 3., fw) * u_drop : 0.;
  float amp = .65 + 1.1 * u_kick;
  vec3 col = pal(.0) * A * amp + pal(.5) * Bm * amp + mix(pal(.0), pal(.5), .5) * C * amp;
  float x = min(A, 1.) * min(Bm, 1.);
  col += vec3(1.) * x * (1.5 + 2. * u_kick);
  col += mix(pal(.0), pal(.5), .5) * (1. - smoothstep(.0011, .0011 + fw, abs(p.y + .48))) * .25;
  return col;
}`},
// ------------------------------------------------------------------ T_PENDULUM: a pendulum-wave machine; 24 bobs drift into snakes and re-align every 16 beats
{ name: 'T_PENDULUM', style: 'graphic', orient: true, energy: .4, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [.7, 1.2, .5], aff: [.4, .5, .2, .5, .5, .2, .3, .4], src: `
vec3 gen(vec2 p){
  float W = u_aspect * .5 * .94;
  float N = 24., K = 8.;
  float fw = fwidth(p.x) * 1.2;
  float T = u_beatPos / 16.;
  float barY = .42, by = -.08, amp = .26 + .04 * u_bass + .05 * u_drop;
  vec3 col = pal(.0) * (1. - smoothstep(.0018, .0018 + fw, abs(p.y - barY))) * .5 * step(abs(p.x), W + .06);
  for(int i = 0; i < 24; i++){
    float fi = float(i);
    float x = -W + (fi + .5) * 2. * W / N;
    if(abs(p.x - x) > .08) continue;
    float th = TAU * (K + fi) * T;
    float s = sin(th), c = cos(th);
    vec2 b = vec2(x + .012 * c, by + amp * s);
    float rad = .019 * (1. + .25 * c) * (1. + .3 * u_kick);
    vec2 pa = p - vec2(x, barY), ba = b - vec2(x, barY);
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.);
    float ds = length(pa - ba * h);
    float flick = 1. - u_snare * step(.5, hash11(fi + floor(u_time * 20.)));
    col += pal(.0) * (1. - smoothstep(.0008, .0008 + fw, ds)) * .35 * flick * step(rad, length(p - b));
    float db = length(p - b);
    float lo = exp(-abs(s + 1.) * 6.);
    col += mix(pal(.0), pal(.5), lo) * (1. - smoothstep(rad - fw, rad, db)) * (.55 + .5 * c + 1.2 * lo * u_kick);
    col += pal(.5) * (1. - smoothstep(.0012, .0012 + fw, abs(db - rad - .012 - .02 * bpulse(3.)))) * (.3 + .7 * u_drop) * bpulse(2.);
    col += pal(.0) * (1. - smoothstep(.004, .004 + fw, length(p - vec2(x, barY)))) * .6;
  }
  return col;
}`},
// ------------------------------------------------------------------ T_CONVEYOR: two indexing conveyors advance one roller per beat; crates jump on the kick through a laser gate
{ name: 'T_CONVEYOR', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.0, sec: .9, xf: [8, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.3, 1.3, .6], aff: [.5, .4, .4, .5, .8, .1, .5, 0], src: `
float tc_ln(float d, float w, float fw){ return 1. - smoothstep(w, w + fw, d); }
float tc_box(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float fw = fwidth(p.x) * 1.2;
  float W = u_aspect * .5;
  float ease = smoothstep(0., .45, fract(u_beatPos));
  float gate = 1. - smoothstep(.0012, .0012 + fw, abs(p.x)) ;
  for(int i = 0; i < 2; i++){
    float fi = float(i);
    float sc = 1. - fi * .35;
    float dir = 1. - 2. * fi;
    vec2 q = (p - vec2(0., -.22 + fi * .38)) / sc;
    float R = .045, sp = .25;
    float s = (floor(u_beatPos) + ease) * sp * dir;
    float fws = fw / sc;
    // belt runs
    col += pal(.0) * (tc_ln(abs(q.y), .0018, fws) + tc_ln(abs(q.y + 2. * R), .0014, fws) * .5) * .55;
    float dash = step(.5, fract((q.x - s) * 12.)) * tc_ln(abs(q.y - .006), .0012, fws);
    col += pal(.5) * dash * .25;
    // rollers with spokes
    float rx = mod(q.x + sp * .5, sp) - sp * .5;
    vec2 v = vec2(rx, q.y + R);
    float r = length(v);
    col += pal(.0) * tc_ln(abs(r - R * .85), .0016, fws) * .7;
    float ang = atan(v.y, v.x) + s / (R * .85);
    float spk = r * abs(sin(mod(ang, PI / 3.) - PI / 6.)) ;
    float sa = mod(ang + PI / 6., PI / 3.) - PI / 6.;
    col += pal(.0) * tc_ln(r * abs(sin(sa)), .0011, fws) * step(r, R * .8) * step(R * .25, r) * .5;
    col += pal(.0) * tc_ln(abs(r - R * .25), .0011, fws) * .5;
    col += pal(.5) * tc_ln(r, .004, fws) * .8;
    // crates
    float cx = q.x - s;
    float cid = floor(cx / .42);
    float lx = cx - (cid + .5) * .42;
    float hc = hash11(cid * 3.7 + fi * 11. + u_seed * 5.);
    float has = step(.25, hc);
    vec2 bs = vec2(.07 + .07 * hash11(cid + 1.3), .04 + .09 * hash11(cid * 1.9 + 2.));
    float jump = bpulse(5.) * u_kick * .05 * step(.5, hash11(cid + floor(u_beatPos)));
    vec2 cq = vec2(lx, q.y - .004 - bs.y - jump);
    float bd = tc_box(cq, bs);
    float xa = abs(abs(cq.x / bs.x) - abs(cq.y / bs.y)) * min(bs.x, bs.y);
    float wx = (q.x * sc + s * 0.);
    float scan = exp(-abs(p.x) * 30.) ;
    float inGate = step(abs(p.x), .06) ;
    float lit = inGate * (.6 + 1.2 * u_kick) + u_drop * .5;
    col += mix(pal(.0), pal(.5), clamp(lit, 0., 1.)) * has * (tc_ln(abs(bd), .0018, fws) * (.75 + lit) + tc_ln(xa, .0011, fws) * step(bd, 0.) * (.25 + .6 * lit));
    col += pal(.5) * has * step(bd, 0.) * lit * .12;
  }
  float gl = .6 + .4 * u_snare * step(.5, hash11(floor(p.y * 30.) + floor(u_time * 25.)));
  col += pal(.5) * gate * gl * step(abs(p.y), .45) * (.35 + .6 * u_kick);
  col += pal(.5) * (exp(-abs(p.x) * 90.) * .12) * step(abs(p.y), .45);
  col += pal(.0) * tc_ln(abs(p.y + .46), .0012, fw) * .2;
  return col;
}`},
// ------------------------------------------------------------------ T_LOUVRE: a wall of rotating louvre slats, columns flip step-wise on the beat; light leaks through the gaps
{ name: 'T_LOUVRE', style: 'graphic', orient: true, energy: .6, cost: 1, prim: 1.0, sec: .9, xf: [8, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.4, 1.3, .9], aff: [.6, .5, .3, .7, .8, .2, .5, 0], src: `
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float C = 14., R = 11.;
  float cw = 2. * W / C, rh = 1. / R;
  float ci = floor((p.x + W) / cw), ri = floor((p.y + .5) / rh);
  float lx = fract((p.x + W) / cw) - .5;
  float ly = (fract((p.y + .5) / rh) - .5) * rh;
  float fw = fwidth(p.x) * 1.2;
  float wave = ci - floor(u_beatPos) * 2.;
  float e = smoothstep(0., .35, fract(u_beatPos));
  float k0 = floor(u_beatPos) + hash11(ci + u_seed * 7.) * 2.;
  float th = (floor(k0) + e) * PI * .25 + ci * .3927 * step(.5, mod(floor(u_beatPos / 8.), 2.));
  th = mix(th, PI * .5, u_drop * .9);
  float c = cos(th);
  float h = rh * .5 * abs(c);
  float face = step(abs(ly), h);
  float edge = 1. - smoothstep(.0013, .0013 + fw, abs(abs(ly) - h));
  float colEdge = 1. - smoothstep(.0, fw * 1.5, (.5 - abs(lx)) * cw);
  float R0 = .3 + .06 * u_bass + .05 * bpulse(3.) * u_kick;
  float rr = length(p);
  float ringA = abs(rr - R0), ringB = abs(rr - R0 * 1.6);
  float hz = abs(p.y - .12 * sin(p.x * 2. + u_mtime * .5));
  float bd = min(min(ringA, ringB), hz);
  float behind = (1. - smoothstep(.003, .003 + fw, bd)) * 1.3 + exp(-bd * 70.) * .35;
  vec3 col = vec3(0.);
  float gap = 1. - face;
  float colIn = step(.004, (.5 - abs(lx)) * cw);
  col += mix(pal(.5), vec3(1.), .25) * gap * behind * (.55 + .7 * u_kick + .6 * u_drop) * colIn;
  float hit = step(.75, hash21(vec2(ci, ri) + floor(u_beatPos) * 1.7)) * bpulse(3.);
  float sp = u_hat * step(.85, hash21(vec2(ci, ri) + floor(u_time * 15.)));
  col += pal(.0) * face * (.025 + hit * .22 + .12 * sp) * colIn;
  col += pal(.0) * edge * (.4 + .9 * hit) * colIn * step(.004, h);
  col += pal(.0) * colEdge * .22;
  return col;
}`},
// ------------------------------------------------------------------ T_LEDWALL: a wall of round LEDs; shapes are quantized into lamps, the pattern program steps every bar
{ name: 'T_LEDWALL', style: 'graphic', orient: true, energy: .65, cost: 1, prim: 1.0, sec: 1.1, xf: [8, 0, 1, 0, 1, 0, 0], fb: .2, zoom: 1.0,
  flv: [.4, 1.4, .9], aff: [.6, .6, .3, .8, .8, .2, .3, 0], src: `
float tw_val(vec2 c, float mode){
  float bp = u_beat;
  float v = 0.;
  vec2 cm = vec2(c.x - clamp(floor(c.x / 1.15 + .5), -1., 1.) * 1.15, c.y);
  if(mode < .5){
    for(int i = 0; i < 3; i++){
      float fi = float(i);
      vec2 o = vec2((fi - 1.) * 1.15, 0.);
      float r = length(c - o);
      v = max(v, exp(-abs(r - bp * .45 - .04) * 30.) * (1. - bp) + step(r, .05 + .05 * u_kick) * .6);
    }
  } else if(mode < 1.5){
    float x = c.x * .8 + u_mtime * .7;
    float y = sin(x * 2.2) * .28 * (.6 + u_bass);
    v = exp(-abs(c.y - y) * 22.) + exp(-abs(c.y + y) * 22.) * .6;
  } else if(mode < 2.5){
    vec2 q = rot(floor(u_beatPos) * .7854 + smoothstep(0., .3, u_beat) * .7854) * cm;
    float d = abs(q.x) + abs(q.y);
    v = exp(-abs(fract(d * 3. - u_beatPos * .5) - .5) * 14.) * smoothstep(.6, .1, d);
  } else {
    float b = floor((c.x / 1.8 * .5 + .5) * 24.);
    float hgt = .1 + .4 * fftAt(.04 + b / 24. * .5) * (.6 + u_bass);
    v = step(abs(c.y), hgt) * (.5 + .5 * step(hgt - .06, abs(c.y)));
  }
  return clamp(v, 0., 1.);
}
vec3 gen(vec2 p){
  float S = .032;
  vec2 id = floor(p / S);
  vec2 c = (id + .5) * S;
  vec2 f = p - c;
  float fw = fwidth(p.x) * 1.2;
  float md = mod(floor(u_beatPos / 4.) + floor(u_seed * 4.), 4.);
  float v = mix(tw_val(c, mod(md + 3., 4.)), tw_val(c, md), u_tryMotion > .5 ? smoothstep(0., .5, fract(u_beatPos / 4.)) : 1.);   // try=motion: crossfade (2 beats)
  v = floor(v * 4. + .5) / 4.;
  float sn = u_snare * step(.975, hash21(id + floor(u_time * 20.)));
  float hat = u_hat * step(.993, hash21(id * 1.3 + floor(u_time * 24.)));
  float lv = max(v, max(sn, hat) * .8);
  float r = length(f);
  float rad = S * (.26 + .1 * lv * u_kick);
  float core = 1. - smoothstep(rad - fw, rad, r);
  vec3 col = pal(.0) * core * .05;
  col += mix(pal(.0), pal(.5), step(.9, v) * .6) * core * lv * (1.1 + .5 * u_drop);
  col += pal(.0) * exp(-r / S * 5.) * lv * .25;
  return col;
}`},
// ------------------------------------------------------------------ T_DIFFRACT: a laser through a diffraction grating; orders spread across the wall, the drop switches to a 2D lattice
{ name: 'T_DIFFRACT', style: 'graphic', energy: .55, cost: 1, prim: .9, sec: 1.2, xf: [8, 1, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [.6, 1.3, 1.0], aff: [.5, .6, .2, .5, .7, .3, .4, .1], src: `
float td_sinc(float x){ return abs(x) < 1e-3 ? 1. : sin(x) / x; }
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.2;
  float bar = floor(u_beatPos / 4.);
  float ang = (floor(u_beatPos / 2.) + smoothstep(0., .4, fract(u_beatPos / 2.))) * .5236 * step(.5, hash11(bar + u_seed));
  ang += u_drop * u_mtime * .1;
  vec2 q = rot(ang) * p;
  float D = .11 + .03 * sin(bar * 1.7) - .02 * u_bass;
  float D2 = .11;
  float two = clamp(u_drop + step(.85, hash11(bar * 3.1)), 0., 1.);
  float row = two > .5 ? 0. : clamp(floor(q.y / .27 + .5), -1., 1.);
  D *= 1. + .3 * row;
  float rowAmp = 1. - abs(row) * .45;
  float n = floor((q.x + row * D * .5) / D + .5);
  float m = two > .5 ? floor(q.y / D2 + .5) : 0.;
  vec2 c = vec2(n * D - row * D * .5, two > .5 ? m * D2 : row * .27);
  float a = .1 + .04 * sin(bar);
  float I = pow(td_sinc(n * a * PI * .5), 2.) * (two > .5 ? pow(td_sinc(m * .36 * PI * .5), 2.) : 1.);
  I = max(I, .05 * exp(-abs(n) * .05)) * rowAmp;
  float r = length(q - c);
  float rad = .003 + .014 * sqrt(I) * (1. + .5 * u_kick);
  float tw = 1. + u_hat * (hash21(vec2(n, m) + floor(u_time * 20.)) - .5);
  vec3 col = mix(pal(.0), vec3(1.), .5 * I) * (1. - smoothstep(rad - fw, rad, r)) * (.5 + 1.2 * I) * tw;
  col += pal(.0) * exp(-r * (60. - 20. * I)) * I * (.35 + .5 * u_kick);
  col += pal(.5) * (1. - smoothstep(.0011, .0011 + fw, abs(r - rad - .006 - .012 * u_beat))) * I * bpulse(3.) * (.3 + u_kick);
  float ay = abs(q.y - row * .27);
  float axis = (1. - smoothstep(.0008, .0008 + fw, ay)) * .1 + exp(-ay * 200.) * .06;
  col += pal(.5) * axis * (1. - two * .7);
  return col;
}`},
// ------------------------------------------------------------------ T_BRUTAL: brutalist concrete facade in line art; blocks push in and out on the beat, slit windows flicker
{ name: 'T_BRUTAL', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.0, sec: .9, xf: [8, 0, 1, 0, 1, 0, 0], fb: .15, zoom: 1.0,
  flv: [.2, 1.3, .6], aff: [.5, .4, .5, .7, .7, .1, .8, 0], src: `
float tb_seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
float tb_box(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  vec2 cs = vec2(2. * W / 11., 1. / 3.);
  vec2 id = floor((p + vec2(W, .5)) / cs);
  vec2 lp = (fract((p + vec2(W, .5)) / cs) - .5) * cs;
  float fw = fwidth(p.x) * 1.2;
  float hb = hash21(id + u_seed * 13.);
  if(hash21(id * 2.3 + 1.) < .14) return pal(.0) * (1. - smoothstep(.0, fwidth(p.x) * 1.5, abs(length(fract((p + vec2(W, .5)) / cs) * cs - cs * .5) - .004))) * .3;
  float typ = floor(hash21(id * 1.7 + 3.) * 4.);
  float b0 = floor(u_beatPos), e = smoothstep(0., .3, fract(u_beatPos));
  float dA = step(.6, hash21(id + (b0 - 1.) * 1.31)), dB = step(.6, hash21(id + b0 * 1.31));
  float dep = mix(dA, dB, e) * (.6 + .4 * u_kick) + .15 + u_drop * .5 * step(.5, hb);
  vec2 bs = cs * vec2(.4, .4) * (.75 + .25 * hb);
  vec2 off = vec2(.022, .018) * dep * 1.6;
  vec2 fq = lp - off;
  float back = tb_box(lp, bs), front = tb_box(fq, bs);
  float l = 1. - smoothstep(.0014, .0014 + fw, abs(front));
  float lb = (1. - smoothstep(.001, .001 + fw, abs(back))) * step(0., front);
  float ed = 1e9;
  for(int k = 0; k < 4; k++){
    vec2 s = vec2(k == 0 || k == 3 ? -1. : 1., k < 2 ? -1. : 1.) * bs;
    ed = min(ed, tb_seg(lp, s, s + off));
  }
  float le = (1. - smoothstep(.0011, .0011 + fw, ed)) * step(0., front);
  float lit = step(.55, hash21(id + b0 * 2.7)) * bpulse(3.);
  float win = 0.;
  vec2 u = fq / bs;
  if(typ < .5){
    float sy = abs(fract(u.y * 2.5) - .5) / 2.5 * bs.y;
    win = step(abs(u.x), .75) * (1. - smoothstep(.006, .006 + fw, sy));
  } else if(typ < 1.5){
    vec2 g = abs(fract(u * vec2(2., 1.5)) - .5);
    win = step(max(abs(u.x), abs(u.y)), .85) * step(max(g.x * 1.3, g.y), .28);
  } else if(typ < 2.5){
    float sx = abs(fract(u.x * 3.) - .5) / 3. * bs.x;
    win = step(abs(u.y), .8) * (1. - smoothstep(.003, .003 + fw, sx));
  } else {
    float rr = length(fq) - bs.y * .45;
    win = 1. - smoothstep(-fw, 0., rr);
    l += (1. - smoothstep(.0012, .0012 + fw, abs(rr - .012))) * .7;
  }
  win *= step(front, 0.);
  float fl = .25 + .5 * step(.5, hash21(id * 3.1 + floor(u_time * 6.))) * u_hat + lit * 1.2;
  vec3 col = pal(.0) * l * (.6 + .6 * lit) + pal(.0) * (lb * .2 + le * .45);
  col += pal(.5) * win * fl * .7;
  float sn = u_snare * step(.92, hash21(id + floor(u_time * 12.)));
  col += pal(.5) * step(front, 0.) * sn * .5;
  return col;
}`},
// ------------------------------------------------------------------ T_MOIRE: two concentric line systems interfere; the drop swaps one for a straight grating
{ name: 'T_MOIRE', style: 'graphic', energy: .45, cost: 1, prim: 1.0, sec: .8, xf: [8, 1, 1, 0, 0, 0, 0], fb: .1, zoom: 1.0,
  flv: [.9, 1.2, .7], aff: [.4, .5, .3, .9, .5, .4, .5, .3], src: `
vec3 gen(vec2 p){
  float sep = .35 + .25 * sin(u_mtime * .2) + (floor(u_beatPos) * .0 + smoothstep(0., .3, u_beat)) * 0. + .12 * u_bass;
  float st = floor(u_beatPos / 2.);
  vec2 c1 = vec2(-sep - .3 * sin(st * 1.3), .08 * sin(u_mtime * .3));
  vec2 c2 = vec2(sep + .3 * sin(st * 1.3 + 1.), -.08 * cos(u_mtime * .27));
  float N = 18.;
  float a = length(p - c1) * N - u_mtime * .6;
  float b = mix(length(p - c2) * N - u_mtime * .6, (rot(.2 + st * .4) * p).x * N, u_drop);
  float fa = fwidth(a), fb2 = fwidth(b);
  float w = .16 + .08 * u_kick;
  float la = 1. - smoothstep(w - fa, w + fa, abs(fract(a) - .5) * 2.);
  float lb = 1. - smoothstep(w - fb2, w + fb2, abs(fract(b) - .5) * 2.);
  float vign = smoothstep(1.9, .6, length(p * vec2(.6, 1.)));
  float ring = exp(-abs(fract(length(p) * 1.2 - u_beatPos * .5) - .5) * 8.) * bpulse(2.);
  float ma = exp(-length(p - c1) * 1.1), mb = mix(exp(-length(p - c2) * 1.1), .6, u_drop);
  vec3 col = pal(.0) * la * .4 * ma + pal(.5) * lb * .4 * mb;
  col += mix(pal(.0), vec3(1.), .5) * la * lb * ma * mb * (.6 + 1.6 * ring * (.5 + u_kick));
  return col * vign;
}`},
// ------------------------------------------------------------------ T_METERS: a rack of analog needle meters with arc scales and red zones, needles driven by the bands
{ name: 'T_METERS', style: 'graphic', orient: true, energy: .5, cost: 1, prim: .9, sec: 1.2, xf: [8, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.3, 1.3, .7], aff: [.5, .5, .3, .5, .8, .2, .4, 0], src: `
float tm_ln(float d, float w, float fw){ return 1. - smoothstep(w, w + fw, d); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float N = 5.;
  float cw = 2. * W / N;
  float id = floor((p.x + W) / cw);
  vec2 q = vec2((fract((p.x + W) / cw) - .5) * cw, p.y + .36);
  float fw = fwidth(p.x) * 1.2;
  float R = min(cw * .46, .5);
  float A = .95;
  float v;
  if(id < .5) v = .15 + .75 * u_kick;
  else if(id < 1.5) v = .1 + .6 * fftAt(.04) + .2 * u_bass;
  else if(id < 2.5) v = .1 + .7 * fftAt(.2) * (.5 + u_mid);
  else if(id < 3.5) v = .1 + .5 * u_snare + .3 * fftAt(.4);
  else v = .1 + .5 * u_hat + .3 * fftAt(.7);
  v = clamp(v + .25 * u_drop + .04 * sin(u_time * 13. + id * 2.), 0., 1.05);
  float na = mix(-A, A, v);
  float r = length(q), a = atan(q.x, q.y);
  vec3 col = vec3(0.);
  float inSweep = step(abs(a), A + .005);
  col += pal(.0) * tm_ln(abs(r - R), .0014, fw) * inSweep * .6;
  float red = step(A * .55, a) * inSweep;
  col += pal(.5) * tm_ln(abs(r - R - .012), .004, fw) * red * (.6 + .9 * step(.78, v) * bpulse(2.));
  float stp = A / 10.;
  float k = floor(a / stp + .5);
  float major = step(mod(k + 10., 5.), .5);
  float td = r * abs(sin(a - k * stp));
  float tl = (R - .015 - .015 * major);
  col += pal(.0) * tm_ln(td, .0012 + .0006 * major, fw) * step(tl, r) * step(r, R) * step(abs(k), 10.5) * (.5 + .3 * major);
  vec2 nd = vec2(sin(na), cos(na));
  float t = clamp(dot(q, nd), 0., R + .03);
  float dn = length(q - nd * t);
  col += mix(pal(.0), vec3(1.), .4) * tm_ln(dn, .0018, fw) * (1. + .5 * u_kick);
  col += pal(.0) * exp(-dn * 120.) * .2;
  col += pal(.0) * tm_ln(r, .012, fw) * .8;
  vec2 hb = abs(q - vec2(0., R * .4)) - vec2(cw * .46, R * .72);
  float hd = length(max(hb, 0.)) + min(max(hb.x, hb.y), 0.) - .02;
  col += pal(.0) * tm_ln(abs(hd + .02), .0012, fw) * .3;
  float led = length(q - vec2(cw * .34, -.05));
  col += pal(.5) * (1. - smoothstep(.009 - fw, .009, led)) * (.15 + 1.4 * step(.8, v));
  float sx = (q.x / (cw * .84) + .5) * 16.;
  float si = floor(sx);
  vec2 sq = vec2((fract(sx) - .5) * cw * .84 / 16., q.y - .76);
  vec2 sb = abs(sq) - vec2(cw * .84 / 16. * .32, .022);
  float sd = length(max(sb, 0.)) + min(max(sb.x, sb.y), 0.);
  float segOn = step(si, v * 16.) * step(0., si) * step(si, 15.);
  float segIn = step(0., si) * step(si, 15.);
  vec3 sc = mix(pal(.0), pal(.5), step(12., si));
  col += sc * (1. - smoothstep(-fw, 0., sd)) * segIn * (.05 + .8 * segOn);
  return col;
}`},
// ------------------------------------------------------------------ T_RETICLE: targeting reticles relocate one per beat, lock with a contracting ring; crosshairs span the whole wall
{ name: 'T_RETICLE', style: 'graphic', orient: true, energy: .55, cost: 1, prim: .9, sec: 1.2, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.4, 1.3, .8], aff: [.5, .5, .3, .4, .8, .2, .8, 0], src: `
float tr_ln(float d, float w, float fw){ return 1. - smoothstep(w, w + fw, d); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float fw = fwidth(p.x) * 1.2;
  vec3 col = vec3(0.);
  for(int i = 0; i < 4; i++){
    float fi = float(i);
    float bp = u_beatPos - fi;
    float n = floor(bp / 4.);
    float ph = fract(bp / 4.) * 4.;
    vec2 a = (hash22(vec2(n - 1., fi + u_seed * 7.)) - .5) * vec2(2. * W * .85, .7);
    vec2 b = (hash22(vec2(n, fi + u_seed * 7.)) - .5) * vec2(2. * W * .85, .7);
    float mv = smoothstep(0., .35, ph);
    vec2 c = mix(a, b, mv);
    float lock = smoothstep(.35, .7, ph);
    float fresh = exp(-max(ph - .5, 0.) * 2.5) * lock;
    vec2 q = p - c;
    float r = length(q);
    float R = .06 + .08 * (1. - lock);
    vec3 tint = mix(pal(.0), pal(.5), lock);
    col += tint * tr_ln(abs(r - R), .0015, fw) * (.6 + .9 * fresh * (.5 + u_kick));
    float ta = atan(q.y, q.x) + u_mtime * .3 * (1. - lock * .8);
    float kk = floor(ta / (TAU / 16.) + .5);
    float td = r * abs(sin(ta - kk * TAU / 16.));
    col += tint * tr_ln(td, .0011, fw) * step(R + .006, r) * step(r, R + .016 + .01 * step(mod(kk, 4.), .5)) * .7;
    vec2 bq = rot(.7854 * (1. - mv)) * q;
    float S = R * 1.55;
    vec2 aq = abs(bq);
    float bd = max(aq.x, aq.y);
    float corner = step(S * .6, min(aq.x, aq.y));
    col += tint * tr_ln(abs(bd - S), .0016, fw) * corner * (.5 + .8 * fresh);
    float gap = step(R + .03, abs(q.x));
    float gapy = step(R + .03, abs(q.y));
    float hl = tr_ln(abs(q.y), .0008, fw) * gap * (.12 + .25 * fresh);
    float vl = tr_ln(abs(q.x), .0008, fw) * gapy * (.12 + .25 * fresh);
    float gl = 1. - u_snare * step(.6, hash11(floor(p.x * 9.) + fi + floor(u_time * 20.)));
    col += pal(.0) * (hl + vl) * gl;
    col += mix(pal(.5), vec3(1.), .5) * tr_ln(r, .005 + .004 * u_kick, fw) * fresh * 1.5;
  }
  return col;
}`},
// ------------------------------------------------------------------ T_EUCLID: three Euclidean-rhythm wheels; rhythm polygons morph each 4 bars, the playhead arm fires the dots
{ name: 'T_EUCLID', style: 'graphic', energy: .5, cost: 2, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .25, zoom: 1.0,
  flv: [.5, 1.3, .6], aff: [.5, .5, .2, .5, .8, .2, .3, .1], src: `
float te_seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.2;
  float wi = clamp(floor(p.x / 1.15 + .5), -1., 1.);
  vec2 q = p - vec2(wi * 1.15, 0.);
  float r = length(q);
  float a = mod(atan(q.x, q.y), TAU);
  float arm = fract(u_beatPos / 4.) * TAU;
  float phr = floor(u_beatPos / 16.);
  vec3 col = vec3(0.);
  for(int ri = 0; ri < 3; ri++){
    float fr = float(ri);
    float n = fr < .5 ? 16. : (fr < 1.5 ? 12. : 9.);
    float R = .4 - fr * .1;
    float k = 3. + floor(hash21(vec2(wi * 3. + fr, phr + u_seed * 9.)) * (n * .5 - 2.));
    float rotk = floor(hash21(vec2(fr - wi, phr * 1.3)) * n);
    col += pal(fr * .25) * (1. - smoothstep(.0008, .0008 + fw, abs(r - R))) * .18;
    // nearest step dot
    float si = floor(a / TAU * n + .5);
    float sa = si / n * TAU;
    vec2 sp = R * vec2(sin(sa), cos(sa));
    float hit = step(mod((mod(si + rotk, n)) * k, n), k - .5);
    float since = mod(arm - sa, TAU);
    float fire = exp(-since * 2.5) * hit;
    float dd = length(q - sp);
    float rad = hit > .5 ? .014 + .01 * fire * (.5 + u_kick) : .004;
    col += mix(pal(fr * .25), vec3(1.), .4 * fire) * (1. - smoothstep(rad - fw, rad, dd)) * (hit > .5 ? .5 + 1.4 * fire : .35);
    col += pal(.5) * (1. - smoothstep(.0012, .0012 + fw, abs(dd - rad - .006 - .03 * (1. - exp(-since * 3.))))) * fire * .8;
    // rhythm polygon
    float d = 1e9;
    vec2 prev = vec2(0.), first = vec2(0.);
    bool has = false;
    for(int i = 0; i < 16; i++){
      float fi = float(i);
      if(fi >= n) break;
      if(mod(mod(fi + rotk, n) * k, n) < k - .5){
        float ang = fi / n * TAU;
        vec2 v = R * vec2(sin(ang), cos(ang));
        if(has) d = min(d, te_seg(q, prev, v)); else first = v;
        prev = v; has = true;
      }
    }
    d = min(d, te_seg(q, prev, first));
    col += pal(fr * .25 + .1) * (1. - smoothstep(.001, .001 + fw, d)) * (.3 + .4 * bpulse(3.) + .4 * u_drop);
  }
  float ad = mod(a - arm + PI, TAU) - PI;
  col += pal(.5) * (1. - smoothstep(.001, .001 + fw, abs(ad) * r)) * step(r, .44) * step(.05, r) * (.5 + .6 * u_kick);
  col += pal(.5) * exp(-max(-ad, 0.) * 6. - step(0., ad) * 100.) * step(r, .44) * .06 * (1. + u_hat);
  return col;
}`},
// ------------------------------------------------------------------ T_LASERSKY: a rippling laser sheet overhead (liquid sky); the emitter swaps sides every bar
{ name: 'T_LASERSKY', style: 'graphic', orient: true, energy: .7, cost: 1, prim: .9, sec: 1.2, xf: [8, 0, 2, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [.8, 1.2, 1.1], aff: [.7, .6, .2, .6, .5, .4, .4, .3], src: `
float tk_wfan(vec2 p, vec2 E, float a0, float sp, float n, float sd, float fw, float t){
  vec2 v = p - E; float r = length(v);
  float a = atan(v.y, v.x * sign(-E.x));
  float k = (a - a0) / sp;
  float j = clamp(floor(k + .5), 0., n - 1.);
  float aj = a0 + j * sp;
  float wv = sin(r * 7. - t * 3. + j * .8) * (.25 + .5 * u_mid) * sp * .35 * smoothstep(.1, .8, r);
  float d = r * abs(sin(a - aj - wv));
  float on = step(.2, hash11(j * 1.7 + sd + floor(u_beatPos * 2.) * 3.1));
  float w = .0011 + r * .0005;
  float crest = .5 + .5 * sin(r * 7. - t * 3. + j * .8 + 1.57);
  return on * ((1. - smoothstep(w, w + fw, d)) + exp(-d * 140.) * .2) * exp(-r * .28) * (.6 + .6 * crest);
}
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float fw = fwidth(p.x) * 1.2;
  float side = mod(floor(u_beatPos / 4.), 2.) * 2. - 1.;
  float t = u_mtime;
  float n = 14. + floor(u_build * 2.) * 4.;
  float sp = (.62 + .1 * u_kick) / n;
  float a0 = -.08 + .05 * sin(t * .4);
  vec2 E = vec2(side * W * 1.01, -.02);
  float A = tk_wfan(p, E, a0, sp, n, 1., fw, t);
  float B = u_drop > .01 ? tk_wfan(p, vec2(-E.x, -.02), a0 - .5, sp, n, 5., fw, t + 1.) * u_drop : 0.;
  float scan = 1. - u_snare * step(.7, hash11(floor(p.x * 12.) + floor(u_time * 18.)));
  vec3 col = (pal(.0) * A + pal(.5) * B) * (.75 + .9 * u_kick) * scan;
  col += vec3(1.) * min(A, 1.) * min(B, 1.) * 1.5;
  col += pal(.5) * exp(-length(p - E) * 30.) * (.6 + u_kick);
  return col;
}`},
// ------------------------------------------------------------------ T_GEARS: a meshing gear train in line art, ticks two teeth per beat like an escapement; spins free on the drop
{ name: 'T_GEARS', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.0, sec: .9, xf: [8, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.3, 1.3, .6], aff: [.5, .4, .4, .5, .7, .1, .5, .1], src: `
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.2;
  float m = .0118;
  float N0 = 18.;
  float phi = (floor(u_beatPos) + smoothstep(0., .22, fract(u_beatPos))) * TAU / N0 * 2. + u_drop * u_mtime * 1.5;
  vec2 c = vec2(-1.3, -.08);
  float Np = N0;
  vec3 col = vec3(0.);
  for(int i = 0; i < 7; i++){
    float fi = float(i);
    float N = i == 0 ? 18. : i == 1 ? 28. : i == 2 ? 12. : i == 3 ? 22. : i == 4 ? 14. : i == 5 ? 20. : 16.;
    float R = m * N;
    if(i > 0){
      float Rp = m * Np;
      float al = (mod(fi, 2.) * 2. - 1.) * .42;
      vec2 dir = vec2(cos(al), sin(al));
      // mesh condition: Np(al - phiPrev) + N(al + PI - phi) = PI
      phi = (Np * (al - phi) + N * (al + PI) - PI) / N;
      c += dir * (Rp + R);
    }
    vec2 q = p - c;
    float r = length(q);
    if(r < R + m * 2.){
      float a = atan(q.y, q.x);
      float tooth = clamp(cos(N * (a - phi)) * 2.2, -1., 1.) * m * .9;
      float d = r - R - tooth;
      float fd = fwidth(d);
      float drive = step(fi, .5) * bpulse(3.) * (.4 + u_kick);
      float hl = step(abs(mod(floor(u_beatPos), 7.) - fi), .5) * bpulse(2.5);
      col += mix(pal(.0), pal(.5), hl) * (1. - smoothstep(.0012, .0012 + fd, abs(d))) * (.7 + .9 * hl + drive);
      col += pal(.0) * (1. - smoothstep(.001, .001 + fw, abs(r - R + m * 2.2))) * .25;
      float hub = abs(r - m * 2.2);
      col += pal(.5) * (1. - smoothstep(.0014, .0014 + fw, hub)) * .8;
      col += pal(.5) * (1. - smoothstep(.002, .002 + fw, abs(r - m * .8))) * .6;
      if(N > 17.){
        float hn = 5. + mod(N, 2.);
        float ha = mod(a - phi + PI / hn, TAU / hn) - PI / hn;
        vec2 hq = r * vec2(cos(ha), sin(ha)) - vec2(R * .58, 0.);
        float hd = abs(length(hq) - R * .2);
        col += pal(.0) * (1. - smoothstep(.0012, .0012 + fw, hd)) * (.45 + .4 * u_hat);
      } else {
        float sa = mod(a - phi + PI / 4., PI / 2.) - PI / 4.;
        col += pal(.0) * (1. - smoothstep(.001, .001 + fw, abs(r * sin(sa)))) * step(m * 2.2, r) * step(r, R - m * 2.2) * .4;
      }
    }
    Np = N;
  }
  return col;
}`},
// ------------------------------------------------------------------ T_FOLD: an accordion-fold op-art field; facets lit from one side, the light flips each beat so the folds pop in and out
{ name: 'T_FOLD', style: 'graphic', energy: .5, cost: 1, prim: 1.0, sec: .8, xf: [8, 1, 1, 0, 1, 0, 0], fb: .1, zoom: 1.0,
  flv: [.6, 1.3, .6], aff: [.5, .5, .3, .9, .7, .2, .5, .1], src: `
vec3 gen(vec2 p){
  float F = 2.2 + floor(u_build * 3.);
  float x = p.x * F + u_mtime * .15;
  float tri = abs(fract(x) - .5) * 2.;
  float slope = sign(fract(x) - .5);
  float A = (.9 + .5 * sin(p.x * .7 + u_mtime * .2)) * (1. + .35 * u_kick + .4 * u_drop);
  float N = 15.;
  float f = p.y * N + A * tri * N * .09;
  float ff = fwidth(f) * 1.3;
  float flip = mod(floor(u_beatPos), 2.) * 2. - 1.;
  float e = smoothstep(0., .2, fract(u_beatPos));
  float lit = slope * flip;
  float bright = mix(.38, 1., step(0., lit));
  bright = mix(mix(1., .38, step(0., lit)), bright, e);
  float w = mix(.16, .3, step(0., lit * (e > .5 ? 1. : -1.)));
  float dl = abs(fract(f) - .5) * 2.;
  float line = 1. - smoothstep(w - ff, w + ff, dl);
  float ridge = 1. - smoothstep(.0, fwidth(x) * 1.5, min(fract(x), 1. - fract(x)));
  float valley = 1. - smoothstep(.0, fwidth(x) * 1.5, abs(fract(x) - .5));
  float id = floor(f);
  float band = step(abs(mod(id - floor(u_beatPos * 2.) * 2., 16.)), .5) * bpulse(2.);
  vec3 col = mix(pal(.0), pal(.5), band) * line * bright * (.5 + 1.2 * band + .2 * u_bass);
  col += pal(.5) * (ridge + valley) * .15 * (1. + u_hat);
  return col;
}`},
// ------------------------------------------------------------------ T_TWISTBOX: a corridor of wide frames, each rotated a step further; the twist snaps on every beat
{ name: 'T_TWISTBOX', style: 'graphic', energy: .7, cost: 1, prim: 1.1, sec: .8, xf: [8, 1, 0, 0, 0, 0, 0], fb: .3, zoom: 1.006,
  flv: [.6, 1.3, 1.0], aff: [.7, .5, .3, .6, .8, .3, .6, 0], src: `
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.2;
  float tw = (floor(u_beatPos) + smoothstep(0., .25, fract(u_beatPos))) * .19635;
  float twist = sin(tw) * .22 + u_drop * .35 + .05 * u_build;
  float zt = u_mtime * (1.2 + 2. * u_build);
  vec3 col = vec3(0.);
  for(int k = 0; k < 20; k++){
    float fk = float(k);
    float zi = floor(zt) + fk;
    float z = zi - zt + 1.;
    float s = 1. / (z * .45);
    if(s < .03) break;
    vec2 q = rot((zi) * twist) * p / s;
    vec2 b = vec2(.95, .5);
    vec2 dq = abs(q) - b;
    float d = abs(length(max(dq, 0.)) + min(max(dq.x, dq.y), 0.)) * s;
    float fade = smoothstep(0., 1.2, z) * exp(-z * .14);
    float hit = step(abs(mod(zi, 4.) - mod(floor(u_beatPos), 4.)), .5) * bpulse(3.);
    float w = (.0015 + .002 * hit * u_kick) * min(s, 2.);
    col += mix(pal(.0), pal(.5), hit) * (1. - smoothstep(w, w + fw, d)) * fade * (.55 + 1.3 * hit);
    float cd = length(abs(q) - b) * s;
    col += pal(.5) * (1. - smoothstep(.004 * min(s, 2.), .004 * min(s, 2.) + fw, cd)) * fade * (.4 + u_hat);
  }
  return col;
}`},
// ------------------------------------------------------------------ T_LOGIC: a logic-analyzer view; clock, gate and bus lanes scroll past a trigger cursor locked to the 16ths
{ name: 'T_LOGIC', style: 'graphic', orient: true, energy: .5, cost: 1, prim: .9, sec: 1.2, xf: [8, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.2, 1.4, .5], aff: [.5, .4, .3, .6, .9, .2, .5, 0], src: `
float tl_bit(float ch, float st){
  float bar = floor(st / 16.);
  float s = mod(st, 16.);
  if(ch < .5) return step(mod(s, 4.), 1.5);
  if(ch < 1.5) return step(abs(mod(s, 4.) - 2.), .5);
  if(ch < 2.5) return mod(s, 2.);
  if(ch < 3.5) return step(abs(mod(s, 8.) - 4.), 1.5);
  return step(.5 - .2 * u_build, hash21(vec2(s + floor(bar / 2.) * 16., ch)));
}
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float fw = fwidth(p.x) * 1.2;
  float NL = 8.;
  float lh = .92 / NL;
  float li = floor((p.y + .46) / lh);
  float ly = (fract((p.y + .46) / lh) - .5) * lh;
  if(li < 0. || li > NL - 1.) return vec3(0.);
  float sw = .085;
  float x = p.x / sw + u_beatPos * 4.;
  float st = floor(x), fx = fract(x);
  float amp = lh * .28;
  vec3 col = vec3(0.);
  float ch = NL - 1. - li;
  float now = step(p.x, 0.);
  float lv = .35 + .55 * now;
  vec3 tint = pal(ch * .08);
  if(ch < 5.5){
    float c = ch > 4.5 ? 4. + floor(u_seed * 3.) : ch;
    float v = tl_bit(c, st), vp = tl_bit(c, st - 1.);
    if(u_drop > .5 && ch > 3.5){ v = mod(st, 2.); vp = 1. - v; }
    float yv = mix(-amp, amp, v);
    float hz = abs(ly - yv);
    float vt = (vp != v) ? abs(fx * sw) + max(abs(ly) - amp, 0.) : 1.;
    float vt2 = 1.;
    float d = min(hz, vt);
    col += tint * (1. - smoothstep(.0013, .0013 + fw, d)) * lv;
    col += tint * step(ly, yv) * step(-amp, ly) * v * .06 * lv;
    float age = (-p.x) / sw;
    col += mix(tint, vec3(1.), .4) * (1. - smoothstep(.0013, .0013 + fw, d)) * v * exp(-abs(age) * 1.5) * step(0., age) * (.5 + u_kick * step(ch, .5) + u_hat * step(abs(ch - 1.), .5));
  } else {
    float L = 2.;
    float bx = x / L;
    float bi = floor(bx), bf = fract(bx) * L * sw;
    float tpr = .018;
    float e = min(bf, L * sw - bf);
    float hh = amp * clamp(e / tpr, 0., 1.);
    float d = abs(abs(ly) - hh) * (e < tpr ? .7 : 1.);
    float val = hash11(bi + ch * 13. + floor(u_beatPos / 16.));
    col += tint * (1. - smoothstep(.0013, .0013 + fw, d)) * lv;
    float pips = step(abs(ly), amp * .5) * step(tpr * 1.5, e);
    float cell = fract(bf / (sw * .25));
    float bits = step(.5, hash11(bi * 7. + floor(bf / (sw * .25)) + ch)) * step(abs(cell - .5), .3);
    col += tint * pips * bits * .12 * lv;
  }
  float cur = 1. - smoothstep(.0012, .0012 + fw, abs(p.x));
  col += pal(.5) * cur * (.6 + .8 * u_kick);
  float sep = 1. - smoothstep(.0, fw, abs(abs(ly) - lh * .5));
  col += pal(.0) * sep * .05;
  float tick = step(abs(fract(x) - .0), .0) ;
  float gx = abs(fract(x / 4. + .5) - .5) * 4. * sw;
  col += pal(.0) * (1. - smoothstep(.0, fw, gx)) * .07;
  return col;
}`},
// ------------------------------------------------------------------ T_PRESS: a hydraulic press slams on every kick; hatched platens, squashed material lines, sparks fly sideways
{ name: 'T_PRESS', style: 'graphic', orient: true, energy: .8, cost: 1, prim: 1.0, sec: .9, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.3, 1.3, 1.1], aff: [.8, .5, .6, .5, 1., .1, .7, 0], src: `
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float fw = fwidth(p.x) * 1.2;
  float t = u_beat;
  float down = smoothstep(.55, .98, t);
  float up = 1. - smoothstep(.0, .3, t);
  float close = max(down * down, up);
  float slam = exp(-t * 7.) * (.5 + u_kick + u_drop);
  float gap = mix(.32, .055, close);
  float xw = W * .9;
  vec3 col = vec3(0.);
  // platens
  float topY = gap, botY = -gap;
  float inX = step(abs(p.x), xw);
  float plT = step(topY, p.y) * step(p.y, topY + .12);
  float plB = step(botY - .12, p.y) * step(p.y, botY);
  float hat = abs(fract((p.x + p.y) * 22.) - .5) / 22.;
  float hatch = 1. - smoothstep(.002, .002 + fw, hat);
  col += pal(.0) * (plT + plB) * inX * hatch * .25;
  float edgeT = abs(p.y - topY), edgeB = abs(p.y - botY);
  float outer = min(abs(p.y - topY - .12), abs(p.y - botY + .12));
  col += pal(.0) * inX * ((1. - smoothstep(.0018, .0018 + fw, min(edgeT, edgeB))) * (1. + slam) + (1. - smoothstep(.0012, .0012 + fw, outer)) * .5);
  col += pal(.0) * (1. - smoothstep(.0014, .0014 + fw, abs(abs(p.x) - xw))) * step(botY - .12, p.y) * step(p.y, topY + .12) * .6;
  // guide columns and rams
  for(int i = 0; i < 4; i++){
    float cx = (float(i) / 3. - .5) * xw * 1.6;
    float dx = abs(p.x - cx);
    col += pal(.0) * (1. - smoothstep(.0014, .0014 + fw, abs(dx - .02))) * step(topY + .12, p.y) * .5;
    col += pal(.0) * (1. - smoothstep(.0014, .0014 + fw, abs(dx - .02))) * step(p.y, botY - .12) * .5;
  }
  // material: lines squashed and bulging
  float sq = 1. - (gap - .055) / (.32 - .055);
  for(int k = 0; k < 5; k++){
    float fk = float(k) / 4. - .5;
    float bul = 1. + .25 * sq * cos(p.x / xw * 1.57);
    float yl = fk * (gap * 1.5) * bul * .9;
    float w = .0012 + .0008 * sq;
    float d = abs(p.y - yl - sin(p.x * (9. + 20. * sq) + fk * 3.) * .01 * sq);
    col += mix(pal(.5), vec3(1.), .15 * slam) * (1. - smoothstep(w, w + fw, d)) * step(abs(p.x), xw * (.6 + .3 * sq)) * (.45 + .5 * slam);
  }
  // sparks out of the sides
  float side = abs(p.x) - xw * .9;
  if(side > 0.){
    float lane = floor(p.y * 40.);
    float hs = hash11(lane + floor(u_beatPos) * 7.);
    float sp = t * (1.2 + hs * 1.5);
    float dd = abs(side - sp * .6);
    float on = step(.55, hs) * step(abs(p.y), gap + .02) * step(abs(fract(p.y * 40.) - .5), .12);
    col += pal(.5) * on * (1. - smoothstep(.0, .05, dd)) * step(side, sp * .6 + .002) * exp(-t * 3.) * (1. + u_kick);
  }
  return col;
}`},
// ------------------------------------------------------------------ T_PIANOROLL: a scrolling piano roll; note bars light as they cross the playhead, velocity lollipops below
{ name: 'T_PIANOROLL', style: 'graphic', orient: true, energy: .5, cost: 1, prim: .9, sec: 1.1, xf: [8, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.4, 1.3, .5], aff: [.5, .5, .2, .5, .8, .3, .3, .1], src: `
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float fw = fwidth(p.x) * 1.2;
  float PX = -W * .45;
  float sw = .07;
  float x = (p.x - PX) / sw + u_beatPos * 4.;
  float NL = 16.;
  float top = .44, bot = -.22;
  float lh = (top - bot) / NL;
  vec3 col = vec3(0.);
  float li = floor((p.y - bot) / lh);
  float ly = (fract((p.y - bot) / lh) - .5) * lh;
  float phr = floor(u_beatPos / 16.);
  if(li >= 0. && li < NL){
    float L = li < 3. ? 1. : (li < 9. ? 2. : 4.);
    float cell = floor(x / L);
    float s16 = mod(cell, 16. / L);
    float arp = mod(floor(x / 2.), 8.);
    float contour = floor(abs(sin(arp * .9 + phr)) * 9.) + 4.;
    float on = li < 3. ? step(.5 - .2 * u_build, hash21(vec2(s16, li + phr * 3.))) : (li < 13. ? step(abs(li - contour), .5) * step(.3, hash21(vec2(floor(x / 2.), li))) : step(.75, hash21(vec2(s16, li + phr))));
    float cx = (fract(x / L) - .5) * L * sw;
    vec2 bq = abs(vec2(cx, ly)) - vec2(L * sw * .5 - .006, lh * .3);
    float bd = length(max(bq, 0.)) + min(max(bq.x, bq.y), 0.) - .003;
    float start = (cell * L - u_beatPos * 4.) * sw + PX;
    float end = start + L * sw;
    float playing = step(start, PX) * step(PX, end);
    float played = step(end, PX);
    float sinceSt = (PX - start) / sw;
    float lit = playing * (.6 + .9 * exp(-sinceSt * 1.2) * (.6 + u_kick * step(li, 2.5)));
    vec3 tint = pal(li / NL * .45);
    col += tint * (1. - smoothstep(.0012, .0012 + fw, abs(bd))) * on * (.35 + .25 * (1. - played) + lit);
    col += tint * (1. - smoothstep(-fw, 0., bd)) * on * (lit * .55 + .04);
    col += pal(.0) * (1. - smoothstep(.0, fw, abs(abs(ly) - lh * .5))) * .035;
  }
  // velocity lane
  float vy = p.y + .42;
  float vx = (fract(x) - .5) * sw;
  float vs = floor(x);
  float vel = .04 + .12 * hash11(vs * 1.3 + phr) * step(.3, hash11(vs));
  vel *= 1. + .3 * step(mod(vs, 4.), .5);
  float stem = (1. - smoothstep(.0012, .0012 + fw, abs(vx))) * step(0., vy) * step(vy, vel);
  float dot_ = 1. - smoothstep(.006 - fw, .006, length(vec2(vx, vy - vel)));
  float vp = step((vs - u_beatPos * 4.) * sw + PX, PX);
  col += pal(.5) * (stem * .5 + dot_) * (.25 + .6 * vp) * step(.001, vel);
  col += pal(.0) * (1. - smoothstep(.001, .001 + fw, abs(vy))) * .2;
  float cur = 1. - smoothstep(.0014, .0014 + fw, abs(p.x - PX));
  col += mix(pal(.5), vec3(1.), .3) * cur * (.6 + .8 * u_kick) * step(-.44, p.y);
  float bl = abs(fract(x / 16.) - .0) * 16. * sw;
  col += pal(.0) * (1. - smoothstep(.0, fw, min(bl, 16. * sw - bl))) * .12;
  return col;
}`},
// ------------------------------------------------------------------ T_ARCHES: a three-nave vaulted hall of round arches rushing past; arches light in a chase
{ name: 'T_ARCHES', style: 'graphic', orient: true, energy: .6, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .25, zoom: 1.004,
  flv: [.6, 1.2, .8], aff: [.6, .4, .2, .5, .7, .2, .7, .1], src: `
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.2;
  vec2 vp = vec2(0., -.04);
  float zt = u_mtime * (1. + 1.6 * u_build);
  float R = 1., H0 = .62;
  vec3 col = vec3(0.);
  for(int k = 0; k < 16; k++){
    float fk = float(k);
    float zi = floor(zt) + fk;
    float z = fk + 1. - fract(zt);
    float s = .42 / z;
    if(s < .025) break;
    if(z < .12) continue;
    vec2 q = (p - vp) / s;
    float nave = clamp(floor(q.x / (2. * R) + .5), -1., 1.);
    vec2 a = vec2(q.x - nave * 2. * R, q.y);
    float d = a.y > 0. ? abs(length(a) - R) : (a.y > -H0 ? abs(abs(a.x) - R) : 1e3);
    float ri = (a.y > 0. ? abs(length(a) - R * .93) : (a.y > -H0 ? abs(abs(a.x) - R * .93) : 1e3));
    d *= s; ri *= s;
    float fade = smoothstep(0., .8, z) * exp(-z * .18);
    float hit = step(abs(mod(zi - floor(u_beatPos * 2.), 6.)), .5) * bpulse(2.5);
    float centre = 1. - abs(nave) * .35;
    float w = .0014 * min(s * 2.5, 2.);
    col += mix(pal(.0), pal(.5), hit) * (1. - smoothstep(w, w + fw, d)) * fade * centre * (.6 + 1.2 * hit * (.6 + u_kick));
    col += pal(.0) * (1. - smoothstep(w * .7, w * .7 + fw, ri)) * fade * centre * .25;
    float key = length(a - vec2(0., R * .965)) * s;
    col += pal(.5) * (1. - smoothstep(.003 * min(s * 2.5, 2.), .003 * min(s * 2.5, 2.) + fw, key)) * fade * (.5 + u_hat);
  }
  float fy = vp.y - p.y;
  if(fy > 0.){
    float zf = .42 * H0 / fy;
    float X = p.x * zf / .42;
    float g = abs(fract(X / (2. * R) + .5) - .5) * 2. * R;
    float ff = 1. - smoothstep(.15, .5, fwidth(X));
    col += pal(.0) * (1. - smoothstep(.0, fwidth(X) * 1.5, abs(g - R))) * .25 * exp(-zf * .3) * ff;
    col += pal(.0) * (1. - smoothstep(.0, fwidth(X) * 1.5, g)) * .12 * exp(-zf * .3) * ff;
  }
  return col;
}`},
// ------------------------------------------------------------------ T_BLINDERS: a truss of 2x2 blinder pods; lamps hit in programmed chases, filaments cool down in the afterglow
{ name: 'T_BLINDERS', style: 'graphic', orient: true, energy: .8, cost: 1, prim: .9, sec: 1.2, xf: [8, 0, 1, 0, 1, 0, 0], fb: .3, zoom: 1.0,
  flv: [.3, 1.3, 1.2], aff: [.8, .7, .3, .5, 1., .1, .4, 0], src: `
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float fw = fwidth(p.x) * 1.2;
  float NP = 6.;
  float pw = 2. * W / NP;
  float pi = floor((p.x + W) / pw);
  vec2 q = vec2((fract((p.x + W) / pw) - .5) * pw, p.y + .06);
  float ls = .21;
  vec2 li = vec2(step(0., q.x), step(0., q.y));
  vec2 lq = q - (li - .5) * ls;
  float lamp = pi * 4. + li.x + li.y * 2.;
  float r = length(lq);
  float R = .09;
  float b = floor(u_beatPos);
  float mode = mod(floor(u_beatPos / 4.) + floor(u_seed * 4.), 4.), modeP = mod(mode + 3., 4.);
  vec4 O4 = vec4(step(abs(mod(pi - b, NP)), .5), step(.5, mod(pi + li.x + li.y + b, 2.)),
                 step(abs(mod(pi * 2. + li.x - b * 2., NP * 2.)), 1.5) + step(abs(mod(-pi * 2. - li.x - b * 2. + 11., NP * 2.)), 1.5), step(.6, hash11(lamp + b * 3.1)));
  float onN = mode < .5 ? O4.x : mode < 1.5 ? O4.y : mode < 2.5 ? O4.z : O4.w;
  float onP = modeP < .5 ? O4.x : modeP < 1.5 ? O4.y : modeP < 2.5 ? O4.z : O4.w;
  float on = mix(onP, onN, u_tryMotion > .5 ? smoothstep(0., .5, fract(u_beatPos / 4.)) : 1.);   // try=motion: the chase changes over 2 beats
  on = clamp(on + u_drop, 0., 1.);
  float flash = on * exp(-u_beat * 5.) * (.5 + u_kick);
  float glowT = on * exp(-u_beat * 1.6);
  vec3 col = vec3(0.);
  vec2 hb = abs(q) - vec2(ls + .015, ls + .015) + .03;
  float hd = length(max(hb, 0.)) + min(max(hb.x, hb.y), 0.) - .03;
  col += pal(.0) * (1. - smoothstep(.0014, .0014 + fw, abs(hd))) * .45;
  col += pal(.0) * (1. - smoothstep(.0016, .0016 + fw, abs(r - R))) * (.5 + .5 * flash);
  for(int i = 1; i < 4; i++){
    float rr = R * (1. - float(i) * .2);
    col += pal(.0) * (1. - smoothstep(.0009, .0009 + fw, abs(r - rr))) * (.12 + .25 * flash);
  }
  float fil = max(abs(lq.y + .004 * sin(lq.x * 260.)) , abs(lq.x) - .022);
  col += mix(pal(.5), vec3(1.), .5 * flash) * (1. - smoothstep(.0013, .0013 + fw, fil)) * (.12 + 1.2 * glowT + 1.5 * flash);
  col += mix(pal(.0), vec3(1.), .5) * (1. - smoothstep(R - fw, R, r)) * flash * (.5 + .5 * exp(-r * 25.)) * .8;
  col += pal(.0) * exp(-r * 22.) * flash * .5;
  float bar = abs(p.y - .32) ;
  col += pal(.0) * (1. - smoothstep(.0014, .0014 + fw, abs(bar - .012))) * .35;
  col += pal(.0) * (1. - smoothstep(.0012, .0012 + fw, abs(abs(fract((p.x + W) / .06) - .5) * .06 - abs(p.y - .32) * 2.5))) * step(bar, .012) * .25;
  return col;
}`},
// ------------------------------------------------------------------ T_ISOBLOCKS: isometric cubes on a sparse grid hop on the beat; the layout re-deals every bar with a pop
{ name: 'T_ISOBLOCKS', style: 'graphic', energy: .55, cost: 1, prim: 1.0, sec: .9, xf: [8, 0, 1, 0, 1, 0, 0], fb: .15, zoom: 1.0,
  flv: [.4, 1.3, .7], aff: [.5, .5, .3, .6, .8, .1, .4, 0], src: `
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.2;
  float e = .1;
  float cx = e * .866, cy = e * .5;
  vec2 g = vec2(p.x / cx, p.y / cy);
  float ii = floor((g.x + g.y) * .5), jj = floor((g.y - g.x) * .5);
  float bar = floor(u_beatPos / 4.);
  float pop = smoothstep(0., .25, fract(u_beatPos / 4.) * 4.);
  vec3 col = vec3(0.);
  float best = -1e9;
  vec3 cc = vec3(0.);
  float fill = 0.;
  for(int a = -1; a <= 2; a++) for(int b = -1; b <= 2; b++){
    vec2 c = vec2(ii + float(a), jj + float(b));
    float h = hash21(c + bar * vec2(3.1, 1.7) + u_seed * 9.);
    if(h > .17 + .1 * u_build + .12 * u_drop) continue;
    float hop = step(.5, hash21(c + floor(u_beatPos) * 1.3)) * bpulse(4.) * (.3 + u_kick) * .05;
    hop += u_drop * .03 * sin(c.x * .7 + c.y * .5 + u_mtime * 3.);
    vec2 ctr = vec2((c.x - c.y) * cx, (c.x + c.y + 1.) * cy + hop);
    float sc = mix(.2, 1., pop);
    vec2 q = (p - ctr) / sc;
    vec2 aq = abs(q);
    float hex = max(aq.x, aq.x * .5 + aq.y * .866) - e * .866;
    if(hex < .002 && c.x + c.y > best){
      best = c.x + c.y;
      float edge = 1. - smoothstep(.0016, .0016 + fw, abs(hex));
      vec2 v0 = vec2(0., -e), v1 = vec2(-e * .866, e * .5), v2 = vec2(e * .866, e * .5);
      float d0 = length(q - v0 * clamp(dot(q, v0) / dot(v0, v0), 0., 1.));
      float d1 = length(q - v1 * clamp(dot(q, v1) / dot(v1, v1), 0., 1.));
      float d2 = length(q - v2 * clamp(dot(q, v2) / dot(v2, v2), 0., 1.));
      float inner = 1. - smoothstep(.0012, .0012 + fw, min(d0, min(d1, d2)));
      float top = step(0., q.y - abs(q.x) * .577);
      float left = (1. - top) * step(q.x, 0.);
      float lit = step(.82, hash21(c + floor(u_beatPos) * 2.9)) * bpulse(2.5);
      float hatch = 1. - smoothstep(.0, fw * 1.2, abs(fract((q.x * .577 + q.y) * 70.) - .5) / 70.);
      vec3 base = mix(pal(.0), pal(.5), lit);
      cc = base * (edge * (.8 + .8 * lit) + inner * .5) + base * (top * (.08 + .5 * lit) + left * hatch * .25 * (1. + lit));
      fill = 1.;
    }
  }
  vec2 gg = abs(fract(vec2((g.x + g.y) * .5, (g.y - g.x) * .5)) - .5);
  float grid = 1. - smoothstep(.0, .03, min(gg.x, gg.y));
  return cc + pal(.0) * grid * .05 * (1. - fill);
}`},
// ------------------------------------------------------------------ T_CATENARY: power lines sag between pylons; current pulses race along the cables, the snare arcs between them
{ name: 'T_CATENARY', style: 'graphic', orient: true, energy: .55, cost: 1, prim: .9, sec: 1.1, xf: [8, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [.4, 1.3, .8], aff: [.5, .5, .5, .4, .7, .3, .7, 0], src: `
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float fw = fwidth(p.x) * 1.2;
  float span = 2. * W / 4.;
  float si = floor((p.x + W) / span);
  float lx = fract((p.x + W) / span) - .5;
  float xx = lx * span;
  vec3 col = vec3(0.);
  float sway = .02 * sin(u_mtime * .7 + si) + .03 * u_bass;
  for(int c = 0; c < 3; c++){
    float fc = float(c);
    float y0 = .26 - fc * .12;
    float A = .55 + .1 * fc;
    float sag = .09 + .03 * fc + sway;
    float hspan = span * .5;
    float k = sag / (cosh(hspan / A) - 1.);
    float y = y0 - sag + k * (cosh(xx / A) - 1.);
    float dy = k * sinh(xx / A) / A;
    float d = abs(p.y - y) / sqrt(1. + dy * dy);
    col += pal(fc * .2) * (1. - smoothstep(.0012, .0012 + fw, d)) * .55;
    // pulses
    float gx = (p.x + W) / (2. * W);
    float ph = fract(u_beatPos * .5 + fc * .17);
    float pd = abs(gx - ph) * 2. * W;
    float tail = exp(-max(ph - gx, 0.) * 2. * W * 6.) * step(gx, ph + .002);
    float pulse = (exp(-pd * 40.) * 1.5 + tail * .5) * (.5 + u_kick);
    col += mix(pal(.5), vec3(1.), .3) * (1. - smoothstep(.0018, .0018 + fw, d)) * pulse;
    col += pal(.5) * exp(-length(vec2(pd, d)) * 60.) * (.5 + u_kick) * .6;
    // insulators at the pylons
    float ix = (abs(lx) - .5) * span;
    col += pal(.0) * (1. - smoothstep(.008 - fw, .008, length(vec2(ix, p.y - y0)))) * .8;
  }
  // pylons
  float px = abs(lx * span) - span * .5;
  float pyl = abs(px);
  float body = step(-.46, p.y) * step(p.y, .32);
  float taper = abs(abs(px) - (.03 + (.32 - p.y) * .05));
  col += pal(.0) * (1. - smoothstep(.0014, .0014 + fw, taper)) * body * .6;
  float rung = abs(fract((p.y + .46) / .08) - .5) * .08;
  float wid = .03 + (.32 - p.y) * .05;
  col += pal(.0) * (1. - smoothstep(.001, .001 + fw, abs(abs(px) - (fract((p.y + .46) / .08)) * wid))) * body * step(abs(px), wid) * .3;
  for(int c = 0; c < 3; c++){
    float y0 = .26 - float(c) * .12;
    col += pal(.0) * (1. - smoothstep(.0014, .0014 + fw, abs(p.y - y0 - .012))) * step(abs(px), .09 - float(c) * .015) * .5;
  }
  // snare arc between the cables
  if(u_snare > .05){
    float ax = (hash11(floor(u_time * 12.)) - .5) * 2. * W * .9;
    float zig = (noise(vec2(p.y * 40., floor(u_time * 30.))) - .5) * .04;
    float da = abs(p.x - ax - zig);
    col += mix(pal(.5), vec3(1.), .5) * (1. - smoothstep(.0012, .0012 + fw, da)) * step(.02, p.y) * step(p.y, .26) * u_snare * 1.5;
  }
  return col;
}`},
// ------------------------------------------------------------------ T_NEEDLES: an array of compass needles tracing the field of two magnetic dipoles; the kick snaps them radial
{ name: 'T_NEEDLES', style: 'graphic', energy: .5, cost: 1, prim: 1.0, sec: .9, xf: [8, 1, 1, 0, 0, 1, 0], fb: .2, zoom: 1.0,
  flv: [.7, 1.2, .6], aff: [.5, .5, .3, .8, .7, .3, .4, .4], src: `
vec2 tn_dip(vec2 p, vec2 c, vec2 m){ vec2 r = p - c; float d = max(length(r), .06); vec2 n = r / d; return (3. * dot(m, n) * n - m) / (d * d * d); }
vec3 gen(vec2 p){
  float S = .07;
  vec2 id = floor(p / S);
  vec2 c = (id + .5) * S;
  vec2 f = p - c;
  float fw = fwidth(p.x) * 1.2;
  float b = floor(u_beatPos / 2.);
  vec2 c1 = vec2(-.7 + .25 * sin(u_mtime * .3), .1 * cos(u_mtime * .4));
  vec2 c2 = vec2(.7 + .25 * sin(u_mtime * .27 + 2.), -.1 * cos(u_mtime * .35));
  float a1 = b * 1.1 + u_mtime * .2, a2 = -b * .9 + 1.;
  vec2 B = tn_dip(c, c1, vec2(cos(a1), sin(a1))) + tn_dip(c, c2, vec2(cos(a2), sin(a2)) * (1. + u_bass));
  float ang = atan(B.y, B.x);
  float rad = atan(c.y, c.x);
  float snap = bpulse(5.) * u_kick;
  ang = mix(ang, rad, snap);
  vec2 dir = vec2(cos(ang), sin(ang));
  float t = dot(f, dir);
  float L = S * .36;
  float tc = clamp(t, -L, L);
  float d = length(f - dir * tc);
  float head = step(0., t);
  float mag = smoothstep(1.5, 5., log(length(B) + 1.));
  float w = .0013 + .0012 * head;
  float line = 1. - smoothstep(w, w + fw, d);
  float hat = u_hat * step(.95, hash21(id + floor(u_time * 16.)));
  float wave = exp(-abs(length(c) - fract(u_beatPos * .5) * 2.) * 6.);
  vec3 tint = mix(pal(.0), pal(.5), head);
  vec3 col = tint * line * (.1 + .9 * mag + .5 * wave * bpulse(1.5) + hat + .3 * u_drop);
  col += pal(.5) * (1. - smoothstep(.0016, .0016 + fw, length(f))) * .4;
  return col;
}`},
// ------------------------------------------------------------------ T_FANS: industrial fans seen under a 16th-note strobe; the blades appear to step, freeze or run backwards
{ name: 'T_FANS', style: 'graphic', orient: true, energy: .6, cost: 1, prim: 1.0, sec: .9, xf: [8, 0, 1, 0, 0, 0, 0], fb: .25, zoom: 1.0,
  flv: [.4, 1.3, .8], aff: [.6, .5, .4, .5, .8, .2, .6, 0], src: `
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float fw = fwidth(p.x) * 1.2;
  float NF = 4.;
  float cw = 2. * W / NF;
  float fi = floor((p.x + W) / cw);
  vec2 q = vec2((fract((p.x + W) / cw) - .5) * cw, p.y);
  float R = min(cw * .42, .42);
  float r = length(q), a = atan(q.y, q.x);
  float NB = 5. + mod(fi, 2.) * 2.;
  float tq = floor(u_beatPos * 4.) / 4.;
  float rate = TAU / NB * 4. * (1. + (fi - 1.5) * .06);
  float rotA = mix(tq * rate, u_mtime * (2. + fi), u_drop);
  vec3 col = vec3(0.);
  col += pal(.0) * (1. - smoothstep(.0016, .0016 + fw, abs(r - R))) * .7;
  col += pal(.0) * (1. - smoothstep(.0012, .0012 + fw, abs(r - R - .025))) * .35;
  vec2 hb = abs(q) - vec2(R + .05);
  float hd = length(max(hb, 0.)) + min(max(hb.x, hb.y), 0.);
  col += pal(.0) * (1. - smoothstep(.0012, .0012 + fw, abs(hd))) * .3;
  float bolt = length(abs(q) - vec2(R + .025) * .85);
  col += pal(.0) * (1. - smoothstep(.006 - fw, .006, bolt)) * .4;
  // blades: curved, outline only
  float sweep = .9;
  float ba = a - rotA - sweep * (r / R);
  float sec = TAU / NB;
  float m = mod(ba, sec) - sec * .5;
  float bw = sec * (.18 + .14 * (r / R));
  float bd = (abs(m) - bw) * r;
  float inR = step(R * .2, r) * step(r, R * .92);
  float tip = abs(r - R * .92);
  float bl = (1. - smoothstep(.0014, .0014 + fw, abs(bd))) * inR + (1. - smoothstep(.0014, .0014 + fw, tip)) * step(bd, 0.);
  float flash = bpulse(6.) * (.4 + u_kick);
  col += mix(pal(.5), vec3(1.), .3 * flash) * bl * (.6 + 1.2 * flash) * (1. - u_drop * .6);
  col += pal(.5) * step(bd, 0.) * inR * .05 * (1. + 3. * flash);
  col += pal(.5) * u_drop * .12 * inR * (.6 + .4 * sin(r * 80.));
  // guard grille
  float gr = abs(fract(r / R * 6.) - .5) * R / 6.;
  col += pal(.0) * (1. - smoothstep(.0008, .0008 + fw, gr)) * step(r, R) * step(R * .2, r) * .12;
  float sa = mod(a, PI / 6.) - PI / 12.;
  col += pal(.0) * (1. - smoothstep(.0008, .0008 + fw, abs(sin(sa)) * r)) * step(r, R) * step(R * .2, r) * .1;
  col += pal(.5) * (1. - smoothstep(.0014, .0014 + fw, abs(r - R * .18))) * .8;
  col += pal(.5) * (1. - smoothstep(.01 - fw, .01, r)) * (.5 + flash);
  return col;
}`},
// ------------------------------------------------------------------ T_LENS: a field of vertical lines bent by moving magnifier lenses that jump on the beat and swell on the kick
{ name: 'T_LENS', style: 'graphic', energy: .45, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.7, 1.2, .6], aff: [.4, .5, .2, .8, .6, .3, .4, .3], src: `
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float fw = fwidth(p.x) * 1.2;
  vec2 q = p;
  float rim = 1e9, inl = 0.;
  for(int i = 0; i < 3; i++){
    float fi = float(i);
    float b = floor(u_beatPos / 2. + fi * .33);
    float e = smoothstep(0., .3, fract(u_beatPos / 2. + fi * .33));
    vec2 ca = (hash22(vec2(b - 1., fi + u_seed * 5.)) - .5) * vec2(W * .5, .35);
    vec2 cb = (hash22(vec2(b, fi + u_seed * 5.)) - .5) * vec2(W * .5, .35);
    vec2 c = mix(ca, cb, e) + vec2((fi - 1.) * W * .62, 0.);
    float R = .2 + .06 * fi + .06 * u_kick * bpulse(3.) + .04 * u_bass;
    vec2 v = p - c;
    float r = length(v);
    if(r < R){
      float k = r / R;
      float mag = .35 + .65 * k * k;
      q = c + v * mag;
      inl = 1. - k * k;
    }
    rim = min(rim, abs(r - R));
  }
  float N = 34.;
  float x = q.x * N + u_mtime * .3;
  float fx = fwidth(x);
  float w = .09 + .12 * inl;
  float line = 1. - smoothstep(w - fx, w + fx, abs(fract(x) - .5) * 2.);
  float y = q.y * 12.;
  float hit = step(abs(mod(floor(x) - floor(u_beatPos) * 7., 17.)), .5) * bpulse(2.);
  vec3 col = mix(pal(.0), pal(.5), clamp(inl * 1.5 + hit, 0., 1.)) * line * (.35 + .9 * inl + 1.2 * hit + .3 * u_drop);
  col += pal(.5) * (1. - smoothstep(.0015, .0015 + fw, rim)) * (.7 + .6 * u_kick);
  col += pal(.5) * exp(-rim * 90.) * .15;
  return col;
}`},
// ------------------------------------------------------------------ T_ROBOTARMS: an assembly line of robot arms moving between poses on the beat, in unison or canon; lasers on the drop
{ name: 'T_ROBOTARMS', style: 'graphic', orient: true, energy: .65, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.3, 1.3, 1.0], aff: [.6, .5, .3, .5, .8, .2, .5, .1], src: `
float ta_seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float fw = fwidth(p.x) * 1.2;
  float NA = 6.;
  float cw = 2. * W / NA;
  float ai = floor((p.x + W) / cw);
  vec3 col = vec3(0.);
  float canon = step(.5, mod(floor(u_beatPos / 8.), 2.));
  for(int j = -1; j <= 1; j++){
    float i = ai + float(j);
    if(i < 0. || i > NA - 1.) continue;
    vec2 base = vec2(-W + (i + .5) * cw, -.41);
    float bp = u_beatPos - canon * i * .25;
    float b = floor(bp), e = smoothstep(0., .4, fract(bp));
    float sd = canon > .5 ? 0. : i * 0.;
    float t1a = (hash11(b - 1. + sd + u_seed * 3.) - .5) * 1.8, t1b = (hash11(b + sd + u_seed * 3.) - .5) * 1.8;
    float t2a = (hash11(b * 1.7 - 1.7 + sd) - .5) * 3., t2b = (hash11(b * 1.7 + sd) - .5) * 3.;
    float t3a = (hash11(b * 2.3 - 2.3) - .5) * 2., t3b = (hash11(b * 2.3) - .5) * 2.;
    float th1 = mix(t1a, t1b, e), th2 = mix(t2a, t2b, e), th3 = mix(t3a, t3b, e);
    th1 = mix(th1, 0., u_drop * .7); th2 = mix(th2, (i - 2.5) * .25, u_drop * .7);
    vec2 j0 = base + vec2(0., .1);
    vec2 d1 = vec2(sin(th1), cos(th1));
    vec2 j1 = j0 + d1 * .4;
    vec2 d2 = vec2(sin(th1 + th2), cos(th1 + th2));
    vec2 j2 = j1 + d2 * .32;
    vec2 d3 = vec2(sin(th1 + th2 + th3), cos(th1 + th2 + th3));
    vec2 tip = j2 + d3 * .07;
    float l1 = abs(ta_seg(p, j0, j1) - .022);
    float l2 = abs(ta_seg(p, j1, j2) - .016);
    float l3 = ta_seg(p, j2, tip);
    vec2 nrm = vec2(d3.y, -d3.x);
    float open = .018 + .012 * (1. - e);
    float g1 = ta_seg(p, tip + nrm * open, tip + nrm * open + d3 * .04);
    float g2 = ta_seg(p, tip - nrm * open, tip - nrm * open + d3 * .04);
    float gb = ta_seg(p, tip + nrm * open, tip - nrm * open);
    float moving = 1. - e;
    vec3 tint = mix(pal(.0), pal(.5), moving * .6);
    col += tint * (1. - smoothstep(.0014, .0014 + fw, min(l1, l2))) * (.7 + .5 * moving);
    col += pal(.5) * (1. - smoothstep(.0016, .0016 + fw, min(min(g1, g2), min(gb, l3)))) * (.8 + .4 * u_hat);
    float jd = min(abs(length(p - j0) - .03), min(abs(length(p - j1) - .025), abs(length(p - j2) - .019)));
    col += pal(.0) * (1. - smoothstep(.0014, .0014 + fw, jd)) * .9;
    col += pal(.5) * (1. - smoothstep(.006 - fw, .006, min(length(p - j0), min(length(p - j1), length(p - j2))))) * .7;
    vec2 bq = abs(p - base) - vec2(.06, .04);
    float bd = length(max(bq, 0.)) + min(max(bq.x, bq.y), 0.);
    col += pal(.0) * (1. - smoothstep(.0014, .0014 + fw, abs(bd))) * .6;
    float spark = exp(-length(p - tip - d3 * .045) * 70.) * bpulse(4.) * u_kick;
    col += mix(pal(.5), vec3(1.), .5) * spark * 1.2;
    if(u_drop > .01){
      vec2 o = tip + d3 * .045;
      float t = dot(p - o, d3);
      float ld = length(p - o - d3 * max(t, 0.));
      col += pal(.5) * step(0., t) * ((1. - smoothstep(.0012, .0012 + fw, ld)) + exp(-ld * 150.) * .2) * exp(-t * .5) * u_drop;
    }
  }
  col += pal(.0) * (1. - smoothstep(.0014, .0014 + fw, abs(p.y + .44))) * .4;
  float belt = step(.5, fract(p.x * 10. + u_beatPos * .5)) * (1. - smoothstep(.001, .001 + fw, abs(p.y + .465)));
  col += pal(.0) * belt * .3;
  return col;
}`},
// ------------------------------------------------------------------ T_STROBEGEO: five primitive shapes in a row act as a strobe sequencer; one fires per 16th, the build doubles the rate
{ name: 'T_STROBEGEO', style: 'graphic', orient: true, energy: .85, cost: 1, prim: 1.0, sec: 1.1, xf: [8, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.3, 1.4, 1.2], aff: [.9, .7, .3, .3, 1., .1, .5, 0], src: `
float tsg_shape(vec2 q, float k, float R){
  if(k < .5) return length(q) - R;
  if(k < 1.5){ q.y += R * .35; return max(length(q) - R, -q.y); }
  if(k < 2.5){ vec2 a = vec2(abs(abs(q.x) - R * .55), q.y); float b = min(a.x, abs(q.x)) - R * .14; return max(b, abs(q.y) - R * .95); }
  if(k < 3.5){ vec2 a = abs(q); return (a.x + a.y) * .7071 - R * .85; }
  return abs(length(q) - R * .7) - R * .22;
}
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float fw = fwidth(p.x) * 1.2;
  float NS = 5.;
  float cw = 2. * W / NS;
  float si = floor((p.x + W) / cw);
  vec2 q = vec2((fract((p.x + W) / cw) - .5) * cw, p.y);
  float R = min(cw * .36, .33);
  float k = mod(si + floor(u_beatPos / 8.) + floor(u_seed * 5.), 5.);
  float rate = 4. * (1. + step(.6, u_build));
  float st = floor(u_beatPos * rate);
  float sub = fract(u_beatPos * rate);
  float bar = floor(u_beatPos / 4.);
  float pat = floor(hash11(st + bar * 17.) * NS);
  float order = mod(st, NS);
  float sel = mod(floor(bar), 2.) < .5 ? order : pat;
  float fire = step(abs(si - sel), .5) * exp(-sub * 3.);
  float kickAll = bpulse(6.) * u_kick * step(mod(st, rate), .5);
  float fl = fire;
  float q0x = q.x;
  q = rot((floor(u_beatPos) + smoothstep(0., .2, u_beat)) * .7854 * step(.5, k) * step(k, 2.5)) * q;
  float d = tsg_shape(q, k, R * (1. + .06 * fl));
  vec3 col = vec3(0.);
  float edge = 1. - smoothstep(.0016, .0016 + fw, abs(d));
  float inner = 1. - smoothstep(.0011, .0011 + fw, abs(d + .025));
  float fill = 1. - smoothstep(-fw, 0., d);
  vec3 tint = mix(pal(.0), pal(.5), mod(si, 2.));
  col += tint * edge * (.5 + .8 * fl + .8 * kickAll);
  col += tint * inner * .2;
  col += mix(tint, vec3(1.), .2) * fill * fl * (.35 + .25 * smoothstep(-R, 0., d) + .4 * u_drop);
  float hat = u_hat * step(.6, hash11(si + floor(u_time * 24.))) * (1. - smoothstep(.0008, .0008 + fw, abs(d - .03)));
  col += tint * hat * .5;
  float base = 1. - smoothstep(.0012, .0012 + fw, abs(p.y + R + .08));
  float led = 1. - smoothstep(.006 - fw, .006, length(vec2(q0x, p.y + R + .08)));
  col += pal(.0) * base * step(abs(q0x), R * .6) * .25 + tint * led * (.2 + 1.3 * fire);
  return col;
}`},
];

NEW.forEach(g => {
  g.flv = { psy: g.flv[0], techno: g.flv[1], peak: g.flv[2] };
  if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff;
  AEIOU.GENS.push(g);
});
})();
