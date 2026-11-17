// aeiou visualizer - generator expansion VII: DESIGN / ABSTRACT / PEAK family (all text-free)
// Composed abstract designs (Bauhaus / Memphis / Swiss / constructivist / op-art), spectrum + waveform pieces,
// 3D line structures and peak/drop showpieces. Neon on black, crisp fwidth AA, analytic curves, colour only via pal().
// Each entry carries its own flavor weights (flv: psy, techno, peak) and SMART affinity
// (aff: energy, bright, rough, dense, perc, acid, sinister, organic).
window.AEIOU = window.AEIOU || {};

(function(){
const NEW = [
// =================================================================== BAUHAUS / MEMPHIS / POSTER
{ name: 'D_MEMPHIS', style: 'graphic', energy: .6, cost: 1, prim: 1.1, sec: .8, xf: [8, 0, 1, 0, 1, 0, 0], fb: .1, zoom: 1.0,
  flv: [.6, 1.1, .6], aff: [.6, .6, .3, .6, .8, .2, .2, .2], orient: true, src: `
float ds01_fill(float d){ float w = fwidth(d); return 1. - smoothstep(-w, w, d); }
float ds01_seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
vec3 gen(vec2 p){
  float sc = 4.;
  vec2 g = p * sc;
  vec2 id = floor(g), f = fract(g) - .5;
  float sd = floor(u_seed * 40.);
  float h = hash21(id + sd), h2 = hash21(id * 1.37 + 4.1 + sd), h3 = hash21(id * 2.71 + 9.3);
  float bar = floor(u_beatCount / 4.);
  float keep = step(.32 + .3 * u_calm - .2 * u_drop, hash21(id * .71 + 3.3 + step(.7, h3) * bar));
  f -= (hash22(id + 7. + sd) - .5) * .12;
  float hop = fract(u_beatPos + h3 * .5); f.y -= .07 * sin(hop * 3.14159) * step(.5, h) * (.5 + u_kick) * (1. - u_calm);
  f.x *= 1. + .12 * u_kick * step(.5, h);
  float mine = step(abs(mod(u_beatCount, 6.) - floor(h3 * 6.)), .5);
  float pop = 1. + .1 * u_kick + .14 * mine * bpulse(4.);
  f /= pop;
  f = rot(u_mtime * .4 * (h2 - .5) + floor(h * 37.) * 1.5708) * f;
  float t = floor(h2 * 8.);
  float d, solid = 0.;
  if(t < 1.) d = abs(length(f) - .25) - .03;                                                        // ring
  else if(t < 2.){ d = length(f) - .14; solid = 1.; }                                                  // dot
  else if(t < 3.){ d = max(length(f) - .3, -f.y); solid = 1.; }                                       // half disc
  else if(t < 4.){ d = ds01_seg(f, vec2(-.28, 0.), vec2(.28, 0.)) - .065; solid = step(.5, h3); }      // pill
  else if(t < 5.){ float k = 18., a = .075; float c = cos(f.x * k);
    d = max(abs(f.y - a * sin(f.x * k + u_mtime * 2.)) / sqrt(1. + a * a * k * k * c * c) - .026, abs(f.x) - .3); }   // squiggle
  else if(t < 6.){ vec2 q = f; q.y += .06; d = abs(max(abs(q.x) * .866 + q.y * .5, -q.y) - .15) - .022; }               // triangle outline
  else if(t < 7.){ vec2 q = f - clamp(floor(f / .12 + .5), -1., 1.) * .12; d = length(q) - .032 * (.8 + .8 * u_hat * hash21(id + floor(u_time * 9.))); solid = 1.; }  // dot grid
  else { float r = length(f + vec2(0., .15)); d = max(max(abs(mod(r, .09) - .045) - .016, r - .33), -(f.y + .15)); solid = 1.; } // rainbow arcs
  float ci = floor(h3 * 3.) / 3. + step(.6, hash21(id + floor(u_time * 8.))) * u_snare * .5;
  float m = ds01_fill(d);
  float br = mix(.95, .6, solid) * (.75 + .35 * u_bass + .4 * mine * bpulse(3.)) * (1. + .5 * u_drop);
  vec3 col = pal(ci) * (m * br + exp(-max(d, 0.) * 90.) * .12) * keep;
  vec2 bg = fract(p * 26.) - .5;
  col += pal(.5) * ds01_fill(length(bg) - .045) * .05;
  return col;
}`},
{ name: 'D_KANDINSKY', style: 'graphic', energy: .5, cost: 1, prim: 1.1, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .1, zoom: 1.0,
  flv: [.7, 1.0, .6], aff: [.5, .5, .3, .5, .6, .2, .3, .3], orient: true, src: `
float ds02_fill(float d){ float w = fwidth(d); return 1. - smoothstep(-w, w, d); }
float ds02_line(vec2 p, vec2 a, float ang){ vec2 n = vec2(-sin(ang), cos(ang)); return abs(dot(p - a, n)); }
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float t = u_mtime;
  // focal: big disc with eclipse and halo rings (left third)
  vec2 c1 = vec2(-1.02, .04);
  float R1 = .27 * (1. + .06 * u_kick + .04 * u_bass);
  float r1 = length(p - c1);
  col += pal(.0) * ds02_fill(r1 - R1) * .32;
  col += pal(.0) * ds02_fill(abs(r1 - R1) - .004) * .9;
  vec2 c1b = c1 + .07 * vec2(cos(t * .3), sin(t * .3));
  col = mix(col, vec3(0.), ds02_fill(length(p - c1b) - R1 * .45));
  col += pal(.5) * ds02_fill(abs(length(p - c1b) - R1 * .45) - .003);
  col += pal(.5) * ds02_fill(abs(r1 - R1 - .05 - .03 * bpulse(3.)) - .0025) * .7;
  // concentric target (right)
  vec2 c2 = vec2(1.15, -.1);
  float r2 = length(p - c2);
  for(int i = 0; i < 4; i++){
    float fi = float(i);
    float rr = .04 + fi * .045 + .012 * sin(t * .8 - fi) + .02 * u_kick * step(fi, 1.);
    col += pal(fi * .25) * ds02_fill(abs(r2 - rr) - .006 + .003 * fi) * .85;
  }
  col += pal(.5) * ds02_fill(r2 - .018) * .9;
  // long crossing lines
  for(int i = 0; i < 5; i++){
    float fi = float(i);
    vec2 a = vec2(-1.4 + fi * .7, (hash11(fi + 3.) - .5) * .5);
    float ang = (hash11(fi * 7.1) - .5) * 1.6 + .1 * sin(t * .2 + fi) + u_mid * .08 * (fi - 2.);
    float w = .0015 + .004 * step(.6, hash11(fi * 3.3)) + .002 * u_snare * step(.5, hash11(fi + floor(u_time * 7.)));
    float d = ds02_line(p, a, ang);
    float dd = d - w;
    col += pal(.5 + fi * .1) * ds02_fill(dd) * .7 * (1. - .7 * step(.45, abs(p.y + p.x * .05 - fi * .02)));
  }
  // half-circle arcs + small dots in rhythm along the lower band
  for(int i = 0; i < 9; i++){
    float fi = float(i);
    vec2 c = vec2(-1.6 + fi * .4 + .05 * sin(fi * 2.3), -.33 + .05 * sin(fi * 1.7));
    vec2 q = rot(fi * .9 + t * .1) * (p - c);
    float on = step(abs(mod(u_beatCount, 9.) - fi), .5);
    if(mod(fi, 2.) < 1.) col += pal(.0) * ds02_fill(max(abs(length(q) - .05) - .006, -q.y)) * (.7 + .8 * on * bpulse(3.));
    else col += pal(.5) * ds02_fill(length(q) - .014 - .01 * on * bpulse(3.)) * .9;
  }
  // checker strip (top right) and triangle (centre)
  vec2 sq = (p - vec2(.25, .3)) * vec2(1., 1.);
  vec2 ck = floor(sq / .045);
  float inStrip = step(abs(sq.x - .2), .2) * step(abs(sq.y), .045);
  col += pal(.0) * inStrip * mod(ck.x + ck.y, 2.) * .4 * (.6 + .6 * u_hat);
  vec2 tq = rot(t * .15) * (p - vec2(.15, -.05)); tq.y += .03;
  float tri = max(abs(tq.x) * .866 + tq.y * .5, -tq.y) - .09 * (1. + .2 * u_kick);
  col += pal(.25) * ds02_fill(abs(tri) - .004) * .9 + pal(.25) * ds02_fill(tri) * .12;
  return col * (1. + .4 * u_drop);
}`},
{ name: 'D_HALFDISCS', style: 'graphic', energy: .6, cost: 1, prim: 1.1, sec: .8, xf: [8, 0, 1, 0, 1, 0, 0], fb: .1, zoom: 1.0,
  flv: [.4, 1.3, .6], aff: [.6, .6, .3, .6, .9, .1, .3, 0], orient: true, src: `
float ds03_fill(float d){ float w = fwidth(d); return 1. - smoothstep(-w, w, d); }
vec3 gen(vec2 p){
  float cs = .355;
  vec2 g = p / cs + vec2(.5, .5);
  vec2 id = floor(g), f = fract(g) - .5;
  vec3 dots = vec3(0.);
  for(int r = -1; r <= 1; r += 2){
    vec2 dq = p - vec2(0., float(r) * .36);
    float dx = (floor(dq.x / .0887) + .5) * .0887;
    float ix = floor(dq.x / .0887);
    float lit = exp(-abs(mod(ix - u_beatPos * 4. * float(r), 40.) - 20.) * .5);
    dots += pal(.5) * ds03_fill(length(dq - vec2(dx, 0.)) - .007 - .008 * lit) * (.25 + 1.2 * lit * (.4 + u_hat));
  }
  if(abs(id.y) > .5) return dots;
  float slow = mix(1., .5, u_calm);
  float B = u_beatPos * slow - abs(id.x) * .09 - id.y * .05;
  float k = floor(B), e = smoothstep(0., .35, fract(B));
  float dir = mod(id.x + id.y, 2.) * 2. - 1.;
  float ang = dir * (k + e) * 1.5708 + floor(hash21(id) * 4.) * 1.5708;
  vec2 q = rot(ang) * f;
  float R = .4 * (1. + .07 * u_kick + .05 * u_drop);
  float r = length(q);
  float hA = max(r - R, -q.y), hB = max(r - R, q.y);
  float sel = hash21(id * 1.9 + 2.);
  float ci = step(.8, sel) * .5;
  vec3 col = pal(ci) * ds03_fill(hA) * (.3 + .2 * u_bass + .5 * bpulse(4.) * step(.85, hash21(id + floor(u_beatCount))));
  col += pal(.5 - ci) * ds03_fill(abs(hB + .012) - .008) * .9;
  col += pal(.5 - ci) * ds03_fill(length(q - vec2(0., -.17)) - .035 - .02 * u_hat * step(.6, sel)) * .8;
  float sn = u_snare * step(.75, hash21(id + floor(u_time * 10.)));
  return dots + col * (1. - .8 * sn) + pal(.5) * sn * ds03_fill(abs(r - R - .05) - .004);
}`},
// =================================================================== OP-ART
{ name: 'D_RILEY', style: 'graphic', energy: .45, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.9, 1.0, .5], aff: [.4, .5, .2, .8, .4, .4, .4, .5], orient: true, src: `
vec3 gen(vec2 p){
  float t = u_mtime;
  float A = .045 + .03 * sin(p.x * 1.3 + t * .25) + .035 * u_mid + .02 * u_kick;
  float fr = 9. + 3. * sin(p.x * .7 - t * .1);
  float u = p.x + A * sin(p.y * fr + p.x * 2.1 - t * .9) + .015 * u_bass * sin(p.y * 31. - t * 3.);
  float s = .042;
  float v = u / s;
  float k = floor(v + .5);
  float d = abs(v - k);
  float w = .05 + .1 * (.5 + .5 * sin(p.y * 4. + k * .25 - t * .5)) + .05 * u_bass;
  float fw = fwidth(v);
  float line = 1. - smoothstep(w - fw, w + fw, d);
  float ci = mod(k + floor(u_drop * 1.99), 3.) < 1. ? .5 : .0;
  float wave = exp(-abs(fract(k * .03 - u_beatPos * .25) - .5) * 14.) * bpulse(2.);
  float frame = step(abs(p.y), .46);
  return pal(ci) * line * (.55 + .5 * wave + .6 * u_drop) * frame;
}`},
{ name: 'D_VEGA', style: 'graphic', energy: .5, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .1, zoom: 1.0,
  flv: [.8, 1.1, .6], aff: [.5, .5, .2, .8, .6, .2, .4, .1], orient: true, src: `
float ds05_fill(float d){ float w = fwidth(d); return 1. - smoothstep(-w, w, d); }
vec2 ds05_bulge(vec2 p, vec2 c, float R, float s){
  vec2 d = p - c; float r = length(d);
  float k = smoothstep(R, 0., r);
  return c + d * (1. - s * k * k);
}
vec3 gen(vec2 p){
  float t = u_mtime;
  vec2 c1 = vec2(-.75 + .25 * sin(t * .21), .05 * sin(t * .3));
  vec2 c2 = vec2(.85 + .2 * cos(t * .17), -.04 * cos(t * .23));
  float s1 = .55 + .15 * u_bass + .2 * u_kick, s2 = -.45 - .15 * u_mid;
  float foc = max(smoothstep(.55, .0, length(p - c1)), smoothstep(.5, .0, length(p - c2)));
  vec2 q = ds05_bulge(p, c1, .5, s1);
  q = ds05_bulge(q, c2, .42, s2);
  float cs = .062;
  vec2 g = q / cs;
  vec2 id = floor(g), f = fract(g) - .5;
  float chk = mod(id.x + id.y, 2.);
  float size = .26 + .08 * sin(id.x * .4 - u_beatPos * 1.5708);
  float r = length(f);
  float dotD = (r - size) * cs;
  float ringD = (abs(r - size * .85) - .06) * cs;
  float lit = step(.94, hash21(id + floor(u_beatCount))) * bpulse(3.);
  vec3 col = chk > .5 ? pal(.0) * ds05_fill(dotD) * (.55 + .8 * lit) : pal(.5) * ds05_fill(ringD) * (.8 + .6 * u_hat * hash21(id + floor(u_time * 8.)));
  float frame = step(abs(p.y), .46);
  return col * frame * (.25 + .9 * foc + .3 * u_drop);
}`},
// =================================================================== SPECTRUM / WAVEFORM
{ name: 'D_RAINBOWSPEC', style: 'graphic', energy: .6, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .25, zoom: 1.0,
  flv: [.7, 1.1, .8], aff: [.6, .6, .2, .6, .6, .3, .2, .2], orient: true, src: `
float ds06_fill(float d){ float w = fwidth(d); return 1. - smoothstep(-w, w, d); }
vec3 gen(vec2 p){
  vec2 c = vec2(0., -3.2);
  vec2 q = p - c;
  float r = length(q);
  float th = atan(q.x, q.y);
  float r0 = 2.78, dr = .022;
  float N = 26.;
  float fi = floor((r - r0) / dr + .5);
  if(fi < 0. || fi >= N) return vec3(0.);
  float R = r0 + fi * dr;
  float v = fftAt(.015 + fi / N * .55);
  v = v * (1. + fi / N * 1.6) * (.8 + .3 * u_kick) * (1. + .25 * u_drop);
  float lim = .04 + clamp(v, 0., 1.2) * .5;
  float at = abs(th);
  vec2 e = c + R * vec2(sin(lim) * sign(th), cos(lim));
  float d = at < lim ? abs(r - R) : length(p - e);
  float w = .0045 + .002 * u_bass;
  vec3 col = pal(fi / N * .8) * (ds06_fill(d - w) * (.75 + .4 * bpulse(3.)) + exp(-max(d - w, 0.) * 160.) * .15);
  col += pal(fi / N * .8) * ds06_fill(abs(r - R) - .0012) * .07;
  float tip = length(p - e);
  col += pal(.5) * ds06_fill(tip - .007 - .006 * u_hat) * .9;
  return col;
}`},
// =================================================================== 3D LINE STRUCTURES
{ name: 'D_GLOBES', style: 'graphic', energy: .55, cost: 1, prim: 1.0, sec: .9, xf: [8, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.7, 1.1, .7], aff: [.5, .6, .2, .5, .7, .2, .3, .2], orient: true, src: `
float ds07_grid(float v){ float fw = max(fwidth(v), 1e-4); float g = abs(fract(v - .5) - .5) / fw; return 1. - clamp(g - .6, 0., 1.); }
vec3 ds07_shade(vec3 P, mat3 m, float nLat, float nLon){
  vec3 Q = m * P;
  float lat = asin(clamp(Q.y, -1., 1.)) / 3.14159 * nLat;
  float lon = atan(Q.x, Q.z) / 6.28318 * nLon;
  return vec3(ds07_grid(lat), ds07_grid(lon), Q.y);
}
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float px = fwidth(p.y);
  float cur = mod(u_beatCount, 5.);
  for(int i = 0; i < 5; i++){
    float fi = float(i);
    float x0 = (fi - 2.) * .68;
    float on = step(abs(cur - fi), .5);
    float R = (fi == 2. ? .3 : .21) * (1. + .1 * u_kick * on + .05 * u_drop);
    vec2 c = vec2(x0, .03 * sin(u_mtime * .7 + fi) + .06 * on * bpulse(4.));
    vec2 q = (p - c) / R;
    float r2 = dot(q, q);
    float r = sqrt(r2);
    col += pal(fi * .12) * (1. - smoothstep(0., px * 1.5 / R, abs(r - 1.))) * .9;
    if(r2 < 1.){
      float z = sqrt(1. - r2);
      float a = u_mtime * (.3 + .1 * fi) * (mod(fi, 2.) * 2. - 1.) + u_mid * .5;
      float tl = .35 + .15 * sin(fi * 1.7);
      mat3 m = mat3(cos(a), 0., -sin(a), 0., 1., 0., sin(a), 0., cos(a)) * mat3(1., 0., 0., 0., cos(tl), sin(tl), 0., -sin(tl), cos(tl));
      float nLat = 8. + 4. * step(1.5, mod(fi, 3.)), nLon = 16.;
      vec3 F = ds07_shade(vec3(q, z), m, nLat, nLon);
      vec3 Bk = ds07_shade(vec3(q, -z), m, nLat, nLon);
      float fade = smoothstep(0., .25, z);
      float scan = exp(-abs(F.z - (fract(u_beatPos * .5) * 2. - 1.)) * 12.) * (.4 + u_hat);
      col += pal(fi * .12 + .5) * max(F.x, F.y) * fade * (.6 + .5 * u_bass + scan);
      col += pal(fi * .12) * max(Bk.x, Bk.y) * fade * .18;
    }
  }
  return col * (1. + .3 * u_drop);
}`},
{ name: 'D_TOPPLE', style: 'graphic', energy: .6, cost: 1, prim: 1.1, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.5, 1.1, .9], aff: [.6, .5, .3, .4, .8, .2, .2, .3], orient: true, src: `
float ds08_fill(float d){ float w = fwidth(d); return 1. - smoothstep(-w, w, d); }
float ds08_box(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float floorY = -.4;
  col += pal(.5) * ds08_fill(abs(p.y - floorY + .004) - .002) * .45;
  float sq = 1. - .14 * u_kick;
  for(int s = 0; s < 6; s++){
    float fs = float(s);
    float x0 = (fs - 2.5) * .58;
    if(abs(p.x - x0) > .62) continue;
    vec2 o = vec2(x0, floorY);
    float ang = 0.;
    float amp = (.045 + .05 * u_bass + .55 * u_drop) * (1. - .7 * u_calm);
    for(int j = 0; j < 4; j++){
      float fj = float(j);
      float hs = hash21(vec2(fs, fj) + floor(u_seed * 20.));
      float t = j == 3 ? 3. : floor(hs * 3.);
      float h = (t < 1. ? .2 : t < 2. ? .13 : .075) * sq;
      float wx = (t < 1. ? .1 : t < 2. ? .14 : .19) * (2. - sq);
      if(t > 2.){ h = .17 * sq; wx = .085; }
      ang += amp * sin(u_beatPos * 1.5708 + fs * 1.3 + fj * .6) * (fj + 1.) * .35;
      vec2 up = vec2(-sin(ang), cos(ang)), rt = vec2(cos(ang), sin(ang));
      vec2 c = o + up * h * .5;
      vec2 q = vec2(dot(p - c, rt), dot(p - c, up));
      float d;
      if(t < 1.) d = ds08_box(q, vec2(wx, h * .5));
      else if(t < 2.) d = max(length(q + vec2(0., h * .5)) - wx, -(q.y + h * .5));
      else if(t < 3.) d = ds08_box(q, vec2(wx, h * .5) - .012) - .012;
      else d = length(q * vec2(1., 2. - sq)) - wx;
      float ci = fract((fj + fs * 2.) * .37) * .6;
      float hit = step(abs(mod(u_beatCount, 6.) - fs), .5) * bpulse(3.);
      col += pal(ci) * (ds08_fill(d) * (.28 + .3 * hit) + ds08_fill(abs(d) - .003) * .9);
      o = c + up * h * .5;
    }
  }
  return col;
}`},
{ name: 'D_ASSEMBLE', style: 'graphic', energy: .5, cost: 1, prim: 1.1, sec: .8, xf: [8, 0, 0, 0, 0, 0, 0], fb: .1, zoom: 1.0,
  flv: [.5, 1.2, .7], aff: [.5, .5, .2, .4, .7, .1, .3, .1], orient: true, src: `
float ds09_fill(float d){ float w = fwidth(d); return 1. - smoothstep(-w, w, d); }
float ds09_box(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float ds09_seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
float ds09_e(float ph, float i){ float a = clamp(ph - i, 0., 1.); a = max(a, u_drop); float x = a - 1.; return 1. + 2.7 * x * x * x + 1.7 * x * x; }
vec3 gen(vec2 p){
  float ph = mod(u_beatPos, 16.);
  float out_ = smoothstep(15., 16., ph) * (1. - u_drop);
  p.x += out_ * out_ * 4. * sign(p.x + .001);
  vec3 col = vec3(0.);
  float k = 1. + .05 * u_kick;
  float e0 = ds09_e(ph, 0.);
  col += pal(.5) * ds09_fill(max(abs(p.y + .32) - .003, p.x - (-1.78 + 3.56 * e0))) * .8;
  vec2 c1 = vec2(-.95, .06);
  float e1 = ds09_e(ph, 1.), e2 = ds09_e(ph, 2.);
  float r1 = length(p - c1);
  col += pal(.0) * ds09_fill(abs(r1 - .3 * e1 * k) - .006) * step(.01, e1);
  vec2 q2 = p - c1 + vec2(0., (1. - e2) * .9);
  col += pal(.0) * ds09_fill(max(length(q2) - .25 * k, q2.y)) * .45;
  float e3 = ds09_e(ph, 3.);
  col += pal(.5) * ds09_fill(ds09_box(p - vec2(-.3, -.04 + (1. - e3) * 1.2), vec2(.035, .34))) * .55;
  float e9 = ds09_e(ph, 9.);
  vec2 bc = vec2(-.3, .355 + (1. - e9) * .7 + .03 * bpulse(4.));
  col += pal(.0) * ds09_fill(length(p - bc) - .055 * k) * .8;
  float e4 = ds09_e(ph, 4.);
  vec2 dg = p - vec2(.35, .12);
  vec2 cid = clamp(floor(dg / .1 + .5), vec2(-2., -1.), vec2(2., 1.));
  float dd = length(dg - cid * .1) - .022 * e4 * (1. + .6 * u_hat * hash21(cid + floor(u_time * 8.)));
  col += pal(.5) * ds09_fill(dd) * step(.01, e4) * .9;
  float e5 = ds09_e(ph, 5.);
  vec2 q5 = p - vec2(1.78 + (1. - e5) * 1.2, -.5);
  col += pal(.25) * ds09_fill(max(length(q5) - .55 * k, q5.x)) * .4 + pal(.25) * ds09_fill(abs(length(q5) - .62) - .004) * step(.01, e5);
  float e6 = ds09_e(ph, 6.);
  vec2 a6 = vec2(-.05, -.45), b6 = vec2(1.15, .45);
  col += pal(.0) * ds09_fill(ds09_seg(p, a6, mix(a6, b6, clamp(e6, 0., 1.))) - .0035) * .9 * step(.02, e6);
  float e7 = ds09_e(ph, 7.);
  float r7 = length(p - vec2(1.4, .26));
  for(int i = 0; i < 3; i++){ float fi = float(i); col += pal(.5 + fi * .12) * ds09_fill(abs(r7 - (.04 + fi * .04) * e7) - .004) * step(.01, e7); }
  float e8 = ds09_e(ph, 8.);
  for(int i = 0; i < 3; i++){ float fi = float(i);
    col += pal(.25) * ds09_fill(ds09_box(p - vec2(.45 - (1. - e8) * (2.5 + fi * .4), -.2 - fi * .06), vec2(.2 - fi * .05, .015))) * .7; }
  return col * (1. + .25 * bpulse(3.) + .4 * u_drop);
}`},
{ name: 'D_CAFEWALL', style: 'graphic', energy: .5, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .1, zoom: 1.0,
  flv: [.7, 1.2, .7], aff: [.5, .5, .3, .7, .7, .2, .5, 0], orient: true, src: `
vec3 gen(vec2 p){
  float rh = .085;
  float band = step(abs(p.y), 4.5 * rh);
  float row = floor(p.y / rh);
  float fy = fract(p.y / rh);
  float tw = .1;
  float sh = tw * .5 * sin(row * 1.5708 + u_mtime * .5 + u_mid * .6) * (1. - 2. * u_drop);
  float x = p.x / tw + sh / tw;
  float cell = floor(x);
  float fx = fract(x);
  float on = mod(cell, 2.);
  float px = fwidth(x);
  float edge = smoothstep(0., px, fx) * smoothstep(0., px, 1. - fx);
  float tile = mix(1. - on, on, step(.5, u_drop)) * edge;
  float pyw = fwidth(fy);
  float mort = 1. - smoothstep(.035, .035 + pyw, min(fy, 1. - fy));
  float sp = step(.93, hash21(vec2(cell, row) + floor(u_time * 9.))) * u_hat;
  float wave = exp(-abs(row + 4.5 - fract(u_beatPos * .5) * 9.) * .8) * bpulse(2.);
  vec3 col = pal(.0) * tile * (1. - mort) * (.28 + .25 * wave + .5 * sp + .1 * u_bass);
  col += pal(.5) * mort * (.55 + .7 * u_kick * bpulse(4.));
  return col * band;
}`},
{ name: 'D_PENDULUM', style: 'graphic', energy: .4, cost: 1, prim: 1.0, sec: .9, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.8, 1.0, .5], aff: [.4, .5, .1, .5, .5, .2, .2, .4], orient: true, src: `
float ds11_seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
vec3 gen(vec2 p){
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float N = 24.;
  float sp = 3.36 / N;
  float i0 = floor((p.x + 1.68) / sp + .5);
  float ripple = fract(u_beatPos);
  for(int k = -2; k <= 2; k++){
    float i = clamp(i0 + float(k), 0., N - 1.);
    vec2 piv = vec2(-1.68 + i * sp, .47);
    float L = .78;
    float A = (.11 + .05 * u_bass + .1 * u_drop) * (1. - .5 * u_calm);
    float th = A * cos(u_mtime * .9 * (1. + i * .045));
    vec2 bob = piv + L * vec2(sin(th), -cos(th));
    float dist = abs(i - (N - 1.) * .5) / N;
    float rip = exp(-abs(dist - ripple * .6) * 25.) * bpulse(1.5);
    float R = .038 * (1. + .25 * u_kick + .6 * rip);
    float ds = ds11_seg(p, piv, bob);
    col += pal(.5) * (1. - smoothstep(.0008, .0008 + px, ds)) * .35;
    vec2 q = p - piv;
    float arc = abs(length(q) - L);
    float an = atan(q.x, -q.y);
    col += pal(.5) * (1. - smoothstep(.0008, .0008 + px, arc)) * step(abs(an), A) * .25;
    float db = length(p - bob);
    col += pal(i / N * .5) * ((1. - smoothstep(R - px, R, db)) * (.55 + .5 * rip) + (1. - smoothstep(.003, .003 + px, abs(db - R - .012))) * .8 * (.4 + rip + u_hat * .3));
  }
  col += pal(.5) * (1. - smoothstep(.002, .002 + px, abs(p.y - .47))) * .5;
  return col;
}`},
{ name: 'D_WAVETUBE', style: 'graphic', energy: .55, cost: 2, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.9, 1.0, .8], aff: [.5, .6, .3, .6, .5, .5, .3, .4], orient: true, src: `
float ds12_y(float x, float fk, out float z){
  float t = x / 1.85;
  float taper = sqrt(max(1. - t * t, 0.));
  float R = (.17 + .05 * u_bass + .06 * u_kick + .06 * u_drop) * taper;
  float phi = fk / 12. * 6.2832 + u_mtime * .5 + x * (1.1 + .4 * u_mid + .5 * u_drop);
  float w = waveAt(x / 3.7 + .5, fk * 3.).r - .5;
  z = cos(phi);
  return R * sin(phi) + w * .22 * taper;
}
vec3 gen(vec2 p){
  if(abs(p.x) > 1.85) return vec3(0.);
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  for(int k = 0; k < 12; k++){
    float fk = float(k);
    float z, z2;
    float y = ds12_y(p.x, fk, z);
    float y2 = ds12_y(p.x + .004, fk, z2);
    float sl = (y2 - y) / .004;
    float d = abs(p.y - y) / sqrt(1. + sl * sl);
    float dep = .15 + .85 * smoothstep(-1., 1., z);
    float line = 1. - smoothstep(.0012, .0012 + px * 1.2, d);
    col += pal(fk / 12. * .5 + .25 * z) * (line * 1.1 + exp(-d * 200.) * .2) * dep;
  }
  return col * (.8 + .4 * bpulse(3.));
}`},
{ name: 'D_TESSERACT', style: 'graphic', energy: .65, cost: 2, prim: 1.0, sec: .9, xf: [8, 1, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.0, 1.0, 1.0], aff: [.6, .6, .2, .5, .6, .3, .5, 0], src: `
float ds13_seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
vec3 ds13_proj(vec4 v, vec3 an){
  v.xw = rot(an.x) * v.xw; v.yw = rot(an.y) * v.yw; v.xz = rot(an.z) * v.xz; v.yz = rot(.45) * v.yz;
  float s4 = 1.4 / (2.6 - v.w);
  vec3 q = v.xyz * s4;
  float s3 = 2.4 / (4.2 - q.z);
  return vec3(q.xy * s3, v.w);
}
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float px = fwidth(p.y);
  for(int c = 0; c < 3; c++){
    float fc = float(c);
    float cx = (fc - 1.) * 1.2;
    float sc = (c == 1 ? .36 : .22) * (1. + .1 * u_kick + .15 * u_drop);
    if(abs(p.x - cx) > sc * 3.2) continue;
    float sgn = c == 1 ? 1. : -1.;
    vec3 an = vec3(u_mtime * (.25 + .5 * u_drop) * sgn + fc, u_mtime * .13 + u_mid * .4, u_mtime * .1 * sgn);
    vec2 q = (p - vec2(cx, 0.)) / sc;
    float d = 1e9, dv = 1e9, wsel = 0.;
    for(int i = 0; i < 16; i++){
      vec4 v = vec4(float(i & 1), float((i >> 1) & 1), float((i >> 2) & 1), float((i >> 3) & 1)) * 2. - 1.;
      vec3 a = ds13_proj(v, an);
      dv = min(dv, length(q - a.xy));
      for(int b = 0; b < 4; b++){
        if(((i >> b) & 1) == 0){
          vec4 v2 = v + 2. * vec4(equal(ivec4(b), ivec4(0, 1, 2, 3)));
          vec3 e = ds13_proj(v2, an);
          float de = ds13_seg(q, a.xy, e.xy);
          if(de < d){ d = de; wsel = (a.z + e.z) * .25 + .5; }
        }
      }
    }
    d *= sc; dv *= sc;
    col += pal(wsel * .5) * ((1. - smoothstep(.0013, .0013 + px * 1.2, d)) * (.5 + .6 * wsel) + exp(-d * 180.) * .15) * (.8 + .4 * u_bass);
    col += pal(.5) * (1. - smoothstep(.006 + .006 * u_hat, .006 + .006 * u_hat + px, dv)) * (.7 + .8 * bpulse(3.));
  }
  return col;
}`},
{ name: 'D_SUPERNOVA', style: 'graphic', energy: .9, cost: 1, prim: .9, sec: 1.2, xf: [8, 1, 1, 0, 0, 0, 0], fb: .45, zoom: 1.01,
  flv: [.9, .9, 1.5], aff: [.9, .7, .4, .5, .9, .3, .4, .2], src: `
float ds14_ell(vec2 p, vec2 ab){ float k0 = length(p / ab), k1 = length(p / (ab * ab)); return k0 * (k0 - 1.) / k1; }
vec3 gen(vec2 p){
  float px = fwidth(p.y);
  float r = length(p);
  vec3 col = vec3(0.);
  float core = .025 + .02 * u_kick + .03 * u_drop;
  col += pal(.1) * (1. - smoothstep(core - px, core + px, r)) * .9 + pal(.1) * exp(-r * 25.) * (.25 + .5 * u_kick + .6 * u_drop);
  for(int j = 0; j < 4; j++){
    float fj = float(j);
    float a = u_beat + fj;
    float R = .04 + a * (.15 + .1 * u_bass) * (1. + 1.5 * u_drop);
    float w = .002 + .004 * exp(-a * 1.5);
    float d = abs(r - R) - w;
    col += pal(.5 + fj * .08) * ((1. - smoothstep(0., px, d)) + exp(-max(d, 0.) * 150.) * .2) * exp(-a * .6) * (1.3 + u_kick * step(fj, .5));
  }
  float ex = mix(.6 + .25 * u_bass, 1.8, u_drop) * (1. + .2 * bpulse(2.));
  vec2 ab = vec2(ex, ex * (.09 + .03 * u_drop));
  float de = abs(ds14_ell(p, ab));
  col += pal(.0) * ((1. - smoothstep(.0015, .0015 + px, de)) * .9 + exp(-de * 120.) * (.15 + .3 * u_drop));
  float de2 = abs(ds14_ell(p, ab * .7));
  col += pal(.3) * (1. - smoothstep(.001, .001 + px, de2)) * .4;
  for(int i = 0; i < 48; i++){
    float fi = float(i);
    float an = hash11(fi * 3.7) * 6.2832;
    float age = fract(u_beatPos * .5 + hash11(fi * 1.3));
    vec2 dir = vec2(cos(an) * (1.2 + 2. * u_drop), sin(an) * .55);
    vec2 pos = dir * (.06 + age * (.5 + .3 * u_bass));
    float s = (.006 + .004 * u_hat) * (1. - age);
    col += pal(hash11(fi) * .5) * (1. - smoothstep(s - px, s + px, length(p - pos))) * (1. - age) * 1.2;
  }
  return col;
}`},
{ name: 'D_TUMBLE', style: 'graphic', energy: .5, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .1, zoom: 1.0,
  flv: [.8, 1.1, .8], aff: [.5, .5, .2, .7, .6, .2, .5, 0], orient: true, src: `
float ds15_ray(vec2 p, float a){ vec2 u = vec2(cos(a), sin(a)); return length(p - u * clamp(dot(p, u), 0., .5774)); }
vec3 gen(vec2 p){
  float S = .16 * (1. + .03 * u_kick);
  vec2 g = p / S;
  vec2 r = vec2(1., 1.7320508), h = r * .5;
  vec2 a = mod(g, r) - h, b = mod(g - h, r) - h;
  vec2 gv = dot(a, a) < dot(b, b) ? a : b;
  vec2 id = g - gv;
  float ph = fract(u_beatPos / 8. - id.x * .025 + id.y * .01);
  float flip = step(.5, ph);
  flip = abs(flip - step(.5, u_drop));
  float off = flip * 1.0472;
  float ang = atan(gv.y, gv.x);
  float k = floor(mod(ang - .5236 - off + 12.566, 6.2832) / 2.0944);
  float hexD = max(abs(gv.x), dot(abs(gv), vec2(.5, .8660254))) - .5;
  float yD = min(ds15_ray(gv, .5236 + off), min(ds15_ray(gv, 2.618 + off), ds15_ray(gv, 4.7124 + off)));
  float px = fwidth(g.y);
  float edge = max(1. - smoothstep(.0, px * 1.3, abs(hexD) - .008), 1. - smoothstep(.0, px * 1.3, yD - .008));
  float sp = step(.95, hash21(id + floor(u_time * 6.))) * u_hat;
  float faceB = k < .5 ? .14 + .08 * u_bass + .6 * sp : k < 1.5 ? .035 : 0.;
  float face = k < .5 ? 0. : k < 1.5 ? .5 : .0;
  vec3 col = pal(face + flip * .25) * faceB * (1. - edge);
  float front = exp(-abs(ph - .5) * 30.) + exp(-ph * 30.);
  col += pal(.5) * edge * (.4 + .4 * bpulse(4.) * u_kick + .8 * front);
  return col * step(abs(p.y), .48);
}`},
{ name: 'D_SPECGARDEN', style: 'graphic', energy: .55, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.8, 1.0, .7], aff: [.5, .6, .2, .5, .7, .3, .1, .6], orient: true, src: `
float ds16_fill(float d){ float w = fwidth(d); return 1. - smoothstep(-w, w, d); }
vec3 gen(vec2 p){
  float N = 40., sp = 3.4 / N;
  vec3 col = vec3(0.);
  float y0 = -.42;
  col += pal(.5) * ds16_fill(abs(p.y - y0) - .0015) * .4;
  float i0 = floor((p.x + 1.7) / sp);
  for(int k = -1; k <= 1; k++){
    float i = i0 + float(k);
    if(i < 0. || i >= N) continue;
    float xi = -1.7 + (i + .5) * sp;
    float fq = abs(i - (N - 1.) * .5) / N * 2.;
    float v = fftAt(.02 + fq * .5) * (1. + fq * 1.3);
    float H = .08 + v * .55 * (.85 + .25 * u_kick) + .1 * u_drop;
    H = min(H, .8);
    float sway = (.03 + .04 * u_mid) * sin(u_mtime * 1.3 + i * .35);
    float t = clamp((p.y - y0) / H, 0., 1.);
    float sx = xi + sway * t * t;
    float ds = abs(p.x - sx);
    col += pal(i / N * .5) * ds16_fill(max(ds - .0018, max(p.y - y0 - H, y0 - p.y))) * .55;
    vec2 hc = vec2(xi + sway, y0 + H);
    vec2 q = rot(u_mtime * .8 + i) * (p - hc);
    float R = .024 * (1. + .35 * u_kick + .5 * u_drop) * (.8 + .4 * hash11(i));
    float ty = mod(i, 4.);
    float d;
    if(ty < 1.) d = length(q) - R;
    else if(ty < 2.) d = abs(length(q) - R) - .005;
    else if(ty < 3.) d = max(length(q) - R * 1.15, q.y);
    else d = min(length(q - vec2(R * .6, 0.)), length(q + vec2(R * .6, 0.))) - R * .55;
    float sp2 = .7 + .8 * u_hat * hash11(i + floor(u_time * 9.));
    col += pal(i / N * .5 + .3) * (ds16_fill(d) * sp2 + exp(-max(d, 0.) * 120.) * .2);
  }
  return col;
}`},
{ name: 'D_ORRERY', style: 'graphic', energy: .5, cost: 1, prim: 1.0, sec: .9, xf: [8, 0, 0, 0, 0, 0, 0], fb: .25, zoom: 1.0,
  flv: [.9, .9, 1.0], aff: [.5, .5, .1, .4, .6, .2, .3, .3], orient: true, src: `
float ds17_ell(vec2 p, vec2 ab){ float k0 = length(p / ab), k1 = length(p / (ab * ab)); return k0 * (k0 - 1.) / k1; }
vec3 gen(vec2 p){
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float tilt = .27;
  float rs = .07 * (1. + .12 * u_kick + .1 * u_drop);
  float r0 = length(p);
  col += pal(.1) * (1. - smoothstep(rs - px, rs + px, r0)) * .75 + pal(.1) * exp(-(r0 - rs) * 30.) * .15 * step(rs, r0);
  col += pal(.1) * (1. - smoothstep(0., px, abs(r0 - rs - .025 - .02 * bpulse(3.)) - .0015)) * .6;
  for(int j = 0; j < 7; j++){
    float fj = float(j);
    float a = .26 + fj * .235;
    vec2 ab = vec2(a, a * tilt);
    float de = abs(ds17_ell(p, ab));
    float frontO = smoothstep(-.02, .02, -p.y);
    col += pal(.5) * (1. - smoothstep(.0009, .0009 + px, de)) * (.22 + .3 * frontO);
    float B = u_beatPos / (fj * .5 + 1.);
    float step_ = floor(B) + smoothstep(0., .3, fract(B));
    float th = hash11(fj * 7.7 + floor(u_seed * 9.)) * 6.2832 + step_ * 6.2832 / (5. + fj * 2.);
    float align = mod(fj, 2.) * 3.14159 + .35;
    th = mix(th, align + floor(th / 6.2832) * 6.2832, u_drop);
    vec2 pc = vec2(cos(th), sin(th)) * ab;
    float depth = .5 - .5 * sin(th);
    float pr = (.028 + .026 * hash11(fj * 3.1)) * (.7 + .5 * depth) * (1. + .3 * u_kick * step(abs(mod(u_beatCount, 7.) - fj), .5));
    vec2 q = p - pc;
    float d = length(q);
    vec2 toSun = normalize(-pc + 1e-4);
    float lit = step(0., dot(q, toSun));
    float disc = 1. - smoothstep(pr - px, pr + px, d);
    float ring = 1. - smoothstep(0., px, abs(d - pr) - .0015);
    float br = .4 + .6 * depth;
    col = mix(col, vec3(0.), disc);
    col += pal(fj / 7. * .6) * (disc * lit * .85 + ring * .7) * br;
    if(mod(fj, 3.) == 1.) col += pal(fj / 7. * .6 + .3) * (1. - smoothstep(0., px, abs(ds17_ell(q, vec2(pr * 2., pr * .5))) - .001)) * br * .8;
  }
  return col;
}`},
{ name: 'D_DOMINO', style: 'graphic', energy: .6, cost: 1, prim: 1.0, sec: .9, xf: [8, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.5, 1.2, .9], aff: [.6, .5, .3, .5, .8, .1, .3, .1], orient: true, src: `
float ds18_box(vec2 p, vec2 b, float r){ vec2 d = abs(p) - b + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
vec3 gen(vec2 p){
  float px = fwidth(p.y);
  float N = 30., sp = .114, H = .3, W = .034, y0 = -.3;
  float ph = fract(u_beatPos / 16.);
  float F = ph * (N + 4.) * 1.15 - 2.;
  float reset = smoothstep(.93, 1., ph);
  vec3 col = vec3(0.);
  col += pal(.5) * (1. - smoothstep(0., px, abs(p.y - y0) - .0015)) * .4;
  float i0 = floor((p.x + 1.65) / sp + .5);
  float lean = asin((sp - W) / H);
  for(int k = -3; k <= 1; k++){
    float i = i0 + float(k);
    if(i < 0. || i >= N) continue;
    float xi = -1.65 + i * sp;
    float a = clamp((F - i) * 1.3, 0., 1.);
    a = a * a * (3. - 2. * a);
    float maxA = i > N - 1.5 ? 1.5708 : lean;
    a *= maxA * (1. - reset) * (1. - u_drop);
    float hop = .03 * u_kick * step(a, .001) * bpulse(3.);
    vec2 piv = vec2(xi + W, y0 + hop);
    vec2 q = p - piv;
    q = vec2(cos(a) * q.x - sin(a) * q.y, sin(a) * q.x + cos(a) * q.y);
    q += vec2(W, -H * .5);
    float d = ds18_box(q, vec2(W, H * .5), .01);
    float mid = 1. - smoothstep(0., px, abs(q.y) - .0012);
    float pip = 1. - smoothstep(0., px, min(length(q - vec2(0., .075)), length(q + vec2(0., .075))) - .011 - .006 * u_hat);
    float inside = step(d, 0.);
    float motion = clamp((F - i) * 1.3, 0., 1.) * (1. - clamp((F - i) * 1.3 - 1., 0., 1.));
    float sh = 4. * motion * (1. - motion);
    vec3 c = pal(i / N * .6);
    col += c * ((1. - smoothstep(0., px, abs(d) - .0016)) * (.8 + .8 * sh) + inside * (.1 + .25 * sh + .3 * u_drop) + inside * (mid + pip) * .55);
  }
  return col;
}`},
{ name: 'D_WAVEPOND', style: 'graphic', energy: .45, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.0, .9, .7], aff: [.4, .5, .2, .6, .5, .4, .3, .6], orient: true, src: `
vec3 gen(vec2 p){
  vec2 c = vec2(0., -.02);
  vec2 q = (p - c) / vec2(1., .24);
  float rho = length(q);
  float an = atan(q.y, q.x);
  float fr = fwidth(rho);
  float sp = .11 * (1. + .2 * u_drop);
  float adv = fract(u_beatPos * .5);
  vec3 col = vec3(0.);
  for(int j = 0; j < 17; j++){
    float fj = float(j);
    float R = (fj + adv) * sp;
    float w = waveAt(fract(an / 6.2832 + .5), fj * 3.).r - .5;
    float amp = (.025 + .03 * u_bass + .03 * u_drop) * smoothstep(0., .3, R);
    float d = abs(rho - R - w * amp);
    float line = 1. - smoothstep(fr * .6, fr * 1.6, d);
    float fade = smoothstep(1.85, .9, R) * smoothstep(0., .15, R);
    float near = smoothstep(-.1, .2, -q.y) * .6 + .4;
    col += pal(fj * .04 + .1 * (1. - near)) * (line * (.9 + .6 * exp(-fj * .6) * u_kick) + exp(-d / fr * .5) * .06) * fade * near;
  }
  float drop = length(p - c - vec2(0., .06 + .08 * bpulse(4.)));
  col += pal(.5) * (1. - smoothstep(.0, fwidth(drop) * 1.5, drop - .012)) * (.6 + .6 * bpulse(4.));
  return col;
}`},
{ name: 'D_RIBBONS3', style: 'graphic', energy: .55, cost: 1, prim: 1.0, sec: .9, xf: [8, 0, 1, 0, 0, 1, 0], fb: .25, zoom: 1.0,
  flv: [1.0, .9, .8], aff: [.5, .6, .2, .5, .5, .4, .3, .5], orient: true, src: `
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  for(int k = 0; k < 3; k++){
    float fk = float(k);
    float yk = (fk - 1.) * .27;
    float t = u_mtime * (.6 + .15 * fk);
    float c = yk + .07 * sin(p.x * 1.1 + t * .7 + fk * 2.);
    float th = p.x * (1.5 + .35 * fk + 1.2 * u_drop) + t + fk * 1.7;
    float w = (.075 + .02 * u_bass + .015 * u_kick) * smoothstep(1.95, 1.4, abs(p.x));
    float cs = cos(th);
    float e1 = p.y - (c + w * cs), e2 = p.y - (c - w * cs);
    float f1 = fwidth(e1), f2 = fwidth(e2);
    float l1 = 1. - smoothstep(f1 * .8, f1 * 2., abs(e1));
    float l2 = 1. - smoothstep(f2 * .8, f2 * 2., abs(e2));
    float inside = step(abs(p.y - c), w * abs(cs));
    float front = step(0., cs);
    float v = (p.y - c) / (w * cs + sign(cs) * 1e-4);
    float fv = fwidth(v);
    float stripes = (1. - smoothstep(fv, fv * 2.5, abs(fract(v * 2. + .5) - .5))) * inside * smoothstep(.15, .4, abs(cs));
    float u = p.x * 9. - u_mtime * 1.5;
    float pulse = exp(-abs(fract(p.x * .25 - u_beatPos * .25 + fk * .3) - .5) * 12.) * bpulse(2.);
    vec3 cf = pal(fk * .2), cb = pal(fk * .2 + .5);
    col += mix(cb * .07, cf * (.22 + .3 * pulse), front) * inside;
    col += mix(cb * .3, cf * .7, front) * stripes;
    col += cf * (l1 + l2) * (.9 + .5 * pulse);
  }
  return col;
}`},
{ name: 'D_SHOCKGRID', style: 'graphic', energy: .75, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 1, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.7, 1.2, 1.2], aff: [.7, .6, .3, .7, .9, .2, .4, .1], src: `
vec2 ds21_src(float b){ return vec2((hash11(b * 1.7 + 3.) - .5) * 3., (hash11(b * 2.9 + 1.) - .5) * .6); }
vec3 gen(vec2 p){
  float S = .05;
  vec2 id = floor(p / S + .5);
  vec2 c = id * S;
  float b = floor(u_beatCount);
  float wave = 0.;
  vec2 push = vec2(0.);
  for(int j = 0; j < 3; j++){
    float fj = float(j);
    float age = u_beat + fj;
    vec2 s = j == 0 ? mix(ds21_src(b), vec2(0.), u_drop) : ds21_src(b - fj);
    float R = age * (.55 + .3 * u_bass) * (1. + 1.2 * u_drop * step(fj, .5));
    vec2 dv = c - s;
    float dd = length(dv);
    float wv = exp(-pow((dd - R) * 14., 2.)) * exp(-age * 1.1) * (j == 0 ? 1. + u_kick : 1.);
    wave += wv;
    push += dv / (dd + 1e-3) * wv;
  }
  vec2 pv = push * S * .45; float pl = length(pv); vec2 cc = c + pv * min(1., S * .22 / max(pl, 1e-5));
  float dist = length(p - cc);
  float r = S * (.12 + .14 * min(wave, 1.));
  float px = fwidth(p.y);
  float dot_ = 1. - smoothstep(r - px, r + px, dist);
  float sp = step(.97, hash21(id + floor(u_time * 10.))) * u_hat;
  vec3 col = mix(pal(.5) * .3, pal(.0) * 1.1, min(wave, 1.)) * dot_ + pal(.5) * dot_ * sp * .8;
  vec2 s0 = mix(ds21_src(b), vec2(0.), u_drop);
  float R0 = u_beat * (.55 + .3 * u_bass) * (1. + 1.2 * u_drop);
  col += pal(.0) * (1. - smoothstep(0., px, abs(length(p - s0) - R0) - .0012)) * .5 * exp(-u_beat * 1.1);
  return col * step(abs(p.y), .48);
}`},
{ name: 'D_SLICEDDISC', style: 'graphic', energy: .55, cost: 1, prim: 1.1, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .1, zoom: 1.0,
  flv: [.5, 1.2, .8], aff: [.5, .5, .3, .5, .8, .2, .3, 0], orient: true, src: `
float ds22_fill(float d){ float w = fwidth(d); return 1. - smoothstep(-w, w, d); }
vec3 ds22_disc(vec2 p, vec2 c, float R, float n, float ph, float amt){
  vec2 q = p - c;
  float h = 2. * R / n;
  float s = floor((q.y + R) / h);
  if(s < 0. || s >= n) return vec3(0.);
  float dir = mod(s, 2.) * 2. - 1.;
  float v = fftAt(.03 + s / n * .45);
  float off = dir * ((v - .25) * .35 * (1. + .6 * u_kick) + .07 * sin(u_beatPos * 1.5708 + s * .7 + ph)) * amt;
  q.x -= off;
  float gy = abs(fract((q.y + R) / h) - .5) * h;
  float gap = smoothstep(.0035, .0035 + fwidth(q.y), h * .5 - gy);
  float d = length(q) - R;
  float ci = mod(s, 3.) < 1. ? .5 : .0;
  return pal(ci) * gap * (ds22_fill(d) * (.3 + .25 * bpulse(4.) * step(.8, hash11(s + floor(u_beatCount)))) + ds22_fill(abs(d) - .003) * .9);
}
vec3 gen(vec2 p){
  float amt = (.8 + 2.2 * u_drop) * (1. - .7 * u_calm);
  vec3 col = ds22_disc(p, vec2(-.6, 0.), .4 * (1. + .03 * u_bass), 13., 0., amt);
  col += ds22_disc(p, vec2(1.05, .1), .22, 7., 2., amt);
  float px = fwidth(p.y);
  col += pal(.5) * (1. - smoothstep(0., px, abs(p.y + .43) - .0012)) * .5 * step(p.x, 1.6);
  col += pal(.5) * (1. - smoothstep(0., px, abs(p.x - .55) - .0012)) * .35 * step(abs(p.y), .45);
  col += pal(.0) * ds22_fill(length(p - vec2(1.5, -.3)) - .035 * (1. + .4 * u_kick)) * .8;
  col += pal(.5) * ds22_fill(abs(length(p - vec2(1.5, -.3)) - .065 - .03 * bpulse(3.)) - .002) * .7;
  return col;
}`},
{ name: 'D_STRINGART', style: 'graphic', energy: .5, cost: 2, prim: 1.0, sec: .9, xf: [8, 1, 1, 0, 0, 0, 0], fb: .25, zoom: 1.0,
  flv: [1.0, 1.0, .8], aff: [.5, .6, .2, .6, .5, .3, .3, .3], orient: true, src: `
vec3 gen(vec2 p){
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float A = 1.62, B = .055, Y = .36 * (1. + .05 * u_bass);
  float tw = 2.0 + .35 * sin(u_mtime * .3) + .35 * u_kick + .8 * u_drop;
  float spin = u_mtime * .15;
  for(int i = 0; i < 48; i++){
    float fi = float(i);
    float a = fi / 48. * 6.2832 + spin;
    vec2 t0 = vec2(A * cos(a), Y + B * sin(a));
    vec2 b0 = vec2(A * cos(a + tw), -Y + B * sin(a + tw));
    vec2 pa = p - t0, ba = b0 - t0;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.);
    float d = length(pa - ba * h);
    float zf = sin(mix(a, a + tw, h));
    float br = .2 + .8 * smoothstep(-1., 1., -zf);
    float lit = exp(-abs(mod(fi - u_beatPos * 6., 48.) - 24.) * .4) * (.5 + u_hat);
    col += pal(fi / 48. * .5 + .5 * step(zf, 0.) * .3) * (1. - smoothstep(.0008, .0008 + px * 1.2, d)) * br * (.7 + 1.2 * lit);
  }
  for(int k = 0; k < 2; k++){
    float y = k == 0 ? Y : -Y;
    vec2 q = (p - vec2(0., y)) / vec2(A, B);
    float k0 = length(q), k1 = length(q / vec2(A, B));
    float de = abs(k0 * (k0 - 1.) / k1);
    col += pal(.5) * (1. - smoothstep(.0012, .0012 + px, de)) * (.8 + .6 * bpulse(3.));
  }
  return col;
}`},
{ name: 'D_BOUNCERS', style: 'graphic', energy: .6, cost: 1, prim: 1.1, sec: .9, xf: [8, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.5, 1.2, .8], aff: [.6, .5, .2, .4, .9, .2, .1, .4], orient: true, src: `
float ds24_fill(float d){ float w = fwidth(d); return 1. - smoothstep(-w, w, d); }
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float px = fwidth(p.y);
  float fy = -.42;
  col += pal(.5) * (1. - smoothstep(0., px, abs(p.y - fy) - .0013)) * .35;
  for(int i = 0; i < 7; i++){
    float fi = float(i);
    float x0 = (fi - 3.) * .5;
    if(abs(p.x - x0) > .34) continue;
    float P = fi == 3. ? 2. : mod(fi, 3.) == 0. ? 1. : mod(fi, 3.) == 1. ? .5 : 2.;
    P *= mix(1., .5, u_drop) * mix(1., 2., u_calm);
    float f = fract(u_beatPos / P + (P > 1.5 ? .5 * mod(fi, 2.) : 0.));
    float H = (.22 + .2 * min(P, 2.) * .5 + .1 * u_drop) * (1. + .15 * u_kick);
    float hgt = 4. * f * (1. - f) * H;
    float R = fi == 3. ? .13 : .085 + .02 * mod(fi, 2.);
    float land = exp(-min(f, 1. - f) * P * 14.);
    float sq = 1. - .35 * land;
    vec2 c = vec2(x0, fy + R * sq + hgt);
    vec2 q = (p - c) / vec2(1. / sq, sq);
    float spin = (f - .5) * 3.14159 * (mod(fi, 2.) * 2. - 1.);
    vec2 qr = rot(spin) * q;
    float d = length(q) - R;
    float ty = mod(fi, 4.);
    float body;
    if(ty < 1.) body = ds24_fill(d) * .55;
    else if(ty < 2.) body = ds24_fill(max(d, -qr.y)) * .7;
    else if(ty < 3.) body = ds24_fill(max(d, abs(fract(qr.y / R * 2.) - .5) * R * .5 - R * .12)) * .7;
    else body = ds24_fill(length(q) - R * .35) * .8;
    float ring = ds24_fill(abs(d) - .0035);
    vec3 cc = pal(fi / 7. * .6);
    col += cc * (body + ring * .95);
    float sw = R * (1.2 - .5 * hgt / H);
    vec2 sq2 = (p - vec2(x0, fy)) / vec2(sw, .012);
    col += cc * ds24_fill((length(sq2) - 1.) * .012) * .35 * (1. - .6 * hgt / max(H, .01));
    float age = f * P;
    vec2 iq = (p - vec2(x0, fy)) / vec2(1., .16);
    float ir = .06 + age * .5;
    col += cc * (1. - smoothstep(0., px, abs(length(iq) - ir) * .16 - .001)) * exp(-age * 5.) * (.8 + u_kick);
  }
  return col;
}`},
{ name: 'D_LISSITZKY', style: 'graphic', energy: .65, cost: 1, prim: 1.1, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .1, zoom: 1.0,
  flv: [.4, 1.3, 1.0], aff: [.7, .6, .4, .4, .9, .2, .6, 0], orient: true, src: `
float ds25_fill(float d){ float w = fwidth(d); return 1. - smoothstep(-w, w, d); }
float ds25_tri(vec2 p, vec2 p0, vec2 p1, vec2 p2){
  vec2 e0 = p1 - p0, e1 = p2 - p1, e2 = p0 - p2;
  vec2 v0 = p - p0, v1 = p - p1, v2 = p - p2;
  vec2 pq0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0., 1.);
  vec2 pq1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0., 1.);
  vec2 pq2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0., 1.);
  float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 d = min(min(vec2(dot(pq0, pq0), s * (v0.x * e0.y - v0.y * e0.x)), vec2(dot(pq1, pq1), s * (v1.x * e1.y - v1.y * e1.x))), vec2(dot(pq2, pq2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(d.x) * sign(d.y);
}
float ds25_box(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  vec2 C = vec2(.62, .02);
  float R = .3 * (1. + .04 * u_bass);
  vec2 q = p - C;
  float r = length(q), an = atan(q.y, q.x);
  float shard = floor((an + 3.14159) / 1.0472);
  float sh = u_drop * (.06 + .04 * hash11(shard));
  vec2 sq = q - vec2(cos((shard + .5) * 1.0472 - 3.14159), sin((shard + .5) * 1.0472 - 3.14159)) * sh;
  float dc = length(sq) - R;
  float rimGap = 1. - u_drop * (1. - smoothstep(.0, .012, abs(fract((an + 3.14159) / 1.0472 + .5) - .5) * r));
  float tip = .52 + .2 * u_kick * bpulse(3.) + .1 * u_drop;
  float dw = ds25_tri(p, vec2(-1.55, .2), vec2(-1.55, -.16), vec2(tip, .02));
  float inC = ds25_fill(dc), inW = ds25_fill(dw);
  col += pal(.5) * inC * (1. - inW) * .16 * rimGap;
  col += pal(.5) * ds25_fill(abs(dc) - .005) * .95 * rimGap;
  col += pal(.0) * inW * (1. - inC) * .3 * (.8 + .5 * bpulse(4.));
  col += pal(.0) * ds25_fill(abs(dw) - .003) * .9;
  for(int i = 0; i < 5; i++){
    float fi = float(i);
    vec2 bc = vec2(-1.3 + fi * .55 + .1 * sin(fi * 3.), (hash11(fi * 4.) - .5) * .6);
    if(i == 3) bc = vec2(1.35, -.3);
    vec2 bq = rot(.5236 + .02 * sin(u_mtime + fi)) * (p - bc);
    float lb = .12 + .1 * hash11(fi * 9.);
    float sn = u_snare * step(.5, hash11(fi + floor(u_time * 8.)));
    bq.x -= sn * .05;
    float db = ds25_box(bq, vec2(lb, .012 + .01 * step(.6, hash11(fi * 2.))));
    col += pal(fi < 2.5 ? .0 : .5) * (ds25_fill(db) * .45 + ds25_fill(abs(db) - .002) * .6);
  }
  vec2 sqp = p - vec2(-.25, .32);
  float dsq = ds25_box(rot(.5236) * sqp, vec2(.035));
  col += pal(.5) * ds25_fill(dsq) * (.5 + .6 * u_hat);
  col += pal(.0) * ds25_fill(length(p - vec2(1.25, .33)) - .025 - .015 * bpulse(3.)) * .8;
  return col * (1. + .25 * u_drop);
}`},
{ name: 'D_SPECWEAVE', style: 'graphic', energy: .5, cost: 1, prim: 1.0, sec: .9, xf: [8, 0, 1, 0, 1, 0, 0], fb: .15, zoom: 1.0,
  flv: [.8, 1.1, .6], aff: [.5, .5, .3, .7, .6, .3, .3, .5], orient: true, src: `
vec3 gen(vec2 p){
  float sx = .2, sy = .11;
  float i = floor(p.x / sx + .5), j = floor(p.y / sy + .5);
  float xi = i * sx + .012 * sin(p.y * 9. + i + u_mtime * .7);
  float yj = j * sy + .006 * sin(p.x * 5. + j * 1.3 - u_mtime * .5);
  float fv = fftAt(.02 + abs(i) / 10. * .5), fh = fftAt(.03 + abs(j + 5.) / 11. * .4);
  float wv = (.003 + .016 * fv) * (1. + .3 * u_kick);
  float wh = (.002 + .01 * fh) * (1. + .3 * u_bass);
  float dv = abs(p.x - xi), dh = abs(p.y - yj);
  float fw = fwidth(p.y);
  float inV = 1. - smoothstep(wv - fw, wv + fw, dv);
  float inH = 1. - smoothstep(wh - fw, wh + fw, dh);
  float hTop = mod(i + j + floor(u_beatCount / 4.) * step(.5, u_drop), 2.);
  float gapV = smoothstep(wv + .004, wv + .004 + fw, dv), gapH = smoothstep(wh + .004, wh + .004 + fw, dh);
  float runH = exp(-abs(fract(p.x * .15 - u_beatPos * .25 + j * .13) - .5) * 10.);
  float runV = exp(-abs(fract(p.y * .6 + u_beatPos * .5 + i * .21) - .5) * 10.);
  vec3 cV = pal(.0) * (.45 + .6 * fv + .5 * runV * bpulse(2.));
  vec3 cH = pal(.5) * (.3 + .4 * fh + .5 * runH * (.4 + u_hat));
  vec3 col = hTop > .5 ? cH * inH + cV * inV * gapH : cV * inV + cH * inH * gapV;
  return col * step(abs(p.y), .47);
}`},
{ name: 'D_PRISM', style: 'graphic', energy: .7, cost: 1, prim: 1.0, sec: 1.1, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.9, .9, 1.3], aff: [.7, .7, .2, .4, .7, .3, .3, .2], orient: true, src: `
float ds27_fill(float d){ float w = fwidth(d); return 1. - smoothstep(-w, w, d); }
float ds27_ray(vec2 p, vec2 o, vec2 d){ vec2 q = p - o; float t = max(dot(q, d), 0.); return length(q - d * t); }
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float px = fwidth(p.y);
  float S = .24 * (1. + .05 * u_kick);
  vec2 c = vec2(-.15, -.02);
  vec2 q = p - c;
  vec2 v0 = vec2(0., S), v1 = vec2(-.866 * S, -.5 * S), v2 = vec2(.866 * S, -.5 * S);
  float tri = max(max(dot(q, vec2(-.866, .5)), dot(q, vec2(.866, .5))), -q.y) - .5 * S;
  col += pal(.5) * ds27_fill(abs(tri) - .003) * .9 + pal(.5) * ds27_fill(tri) * .05;
  vec2 E = c + vec2(-.3 * S, .02 * S), X = c + vec2(.33 * S, -.01 * S);
  vec2 bd = normalize(vec2(1., -.12));
  vec2 src = E - bd * 3.;
  float dIn = ds27_ray(p, src, bd) ; dIn = max(dIn, dot(p - E, bd) * 1e3 > 0. ? 1e3 : dIn);
  float beam = 1. - smoothstep(.002, .002 + px, dIn);
  float puls = exp(-abs(fract(dot(p - src, bd) * 2. - u_beatPos) - .5) * 14.);
  col += mix(pal(.0), vec3(.9), .55) * (beam * (.55 + .5 * puls) + exp(-dIn * 200.) * .12) * step(dot(p - E, bd), 0.);
  float dInside = length((p - E) - normalize(X - E) * clamp(dot(p - E, normalize(X - E)), 0., length(X - E)));
  col += mix(pal(.0), vec3(.9), .4) * (1. - smoothstep(.002, .002 + px, dInside)) * .6;
  float N = 9.;
  float spread = (.42 + .12 * u_kick + .25 * u_drop) * (1. - .5 * u_calm);
  if(p.x > X.x){
    vec2 qq = p - X;
    float a = atan(qq.y, qq.x) + .08;
    float fi = clamp(floor((a / spread + .5) * (N - 1.) + .5), 0., N - 1.);
    for(int k = -1; k <= 1; k++){
      float j = clamp(fi + float(k), 0., N - 1.);
      float aj = (j / (N - 1.) - .5) * spread - .08;
      vec2 dj = vec2(cos(aj), sin(aj));
      float v = fftAt(.03 + j / N * .5) * (1.2 + .6 * j / N);
      float w = .0018 + .006 * v * (1. + u_drop);
      float d = ds27_ray(p, X, dj);
      float t = dot(p - X, dj);
      col += pal(j / (N - 1.)) * ((1. - smoothstep(w, w + px, d)) * (.5 + .9 * v) + exp(-d * 120.) * .1 * v) * smoothstep(0., .1, t);
    }
  }
  return col;
}`},
{ name: 'D_WAVEBARS', style: 'graphic', energy: .5, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.7, 1.2, .7], aff: [.5, .6, .2, .6, .6, .3, .2, .2], orient: true, src: `
vec3 gen(vec2 p){
  float px = fwidth(p.y);
  float sp = 1.74 / 48.;
  float ax = abs(p.x);
  float i = floor(ax / sp);
  if(i > 47.) return vec3(0.);
  float xc = (i + .5) * sp;
  float row = i * 1.3;
  vec4 w1 = waveAt(.13 + fract(i * .37) * .2, row), w2 = waveAt(.57 + fract(i * .61) * .2, row);
  float env = abs(w1.r - .5) + abs(w2.r - .5) * .7;
  float age = i / 47.;
  float H = (.03 + env * .55) * (1. - .45 * age) * (1. + .35 * u_kick * exp(-age * 4.) + .3 * u_drop);
  float wd = sp * .28;
  vec2 q = vec2(ax - xc, p.y);
  float d = length(vec2(q.x, max(abs(q.y) - H, 0.))) - wd;
  float fill = 1. - smoothstep(-px, px, d);
  float inner = 1. - smoothstep(-px, px, d + wd * .55);
  vec3 c = pal(age * .5 + .02 * sin(u_mtime));
  vec3 col = c * (fill * .45 + inner * .5) * (1. - .55 * age);
  float head = exp(-abs(fract(age * 2. - u_beatPos * .5) - .5) * 20.);
  col += c * fill * head * .5 * (.5 + u_hat);
  float cd = length(p);
  col += pal(.5) * (1. - smoothstep(-px, px, cd - .012 - .015 * u_kick * bpulse(3.))) * .9;
  col += pal(.5) * (1. - smoothstep(0., px, abs(p.y) - .0008)) * .12;
  return col;
}`},
{ name: 'D_WIRETORUS', style: 'graphic', energy: .6, cost: 2, prim: 1.0, sec: .7, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.0, 1.0, 1.0], aff: [.6, .6, .2, .6, .6, .3, .4, .2], orient: true, src: `
float ds29_map(vec3 p, float R, float r){ vec2 q = vec2(length(p.xz) - R, p.y); return length(q) - r; }
float ds29_grid(float v){ float fw = max(fwidth(v), 1e-4); return 1. - clamp(abs(fract(v - .5) - .5) / fw - .6, 0., 1.); }
vec3 ds29_shade(vec3 P, float R, float w, float spin, float flow){
  float u = atan(P.z, P.x) / 6.2832 * 48. + spin * 7.64;
  float v = atan(P.y, length(P.xz) - R) / 6.2832 * 16. + flow;
  float g = max(ds29_grid(u), ds29_grid(v));
  float scan = exp(-abs(fract(u / 48. - u_beatPos * .25) - .5) * 30.) * (.5 + u_kick);
  return (pal(.1 + .15 * w) * g * (.6 + .4 * u_bass + scan) + pal(.5) * .025) * w;
}
vec3 gen(vec2 p){
  float R = 1.55 * (1. + .03 * u_kick), r = .34 + .05 * u_bass + .12 * u_drop;
  float tl = .2 + .03 * sin(u_mtime * .3);
  vec3 ro = vec3(0., 0., -6.4), rd = normalize(vec3(p, 4.4));
  mat3 m = mat3(1., 0., 0., 0., cos(tl), sin(tl), 0., -sin(tl), cos(tl));
  ro = m * ro; rd = m * rd;
  float t = 3.8;
  float hits = 0.;
  vec3 H0 = vec3(0.), H1 = vec3(0.), H2 = vec3(0.);
  for(int i = 0; i < 64; i++){
    vec3 P = ro + rd * t;
    float ad = abs(ds29_map(P, R, r));
    if(ad < .002){
      if(hits < .5) H0 = P; else if(hits < 1.5) H1 = P; else H2 = P;
      hits += 1.;
      if(hits > 2.5) break;
      t += .03;
    } else t += max(ad * .9, .004);
    if(t > 9.) break;
  }
  float spin = u_mtime * .25, flow = u_mtime * .4 + u_beatPos * .1;
  vec3 col = vec3(0.);
  vec3 c0 = ds29_shade(H0, R, 1., spin, flow), c1 = ds29_shade(H1, R, .4, spin, flow), c2 = ds29_shade(H2, R, .25, spin, flow);
  col += c0 * step(.5, hits) + c1 * step(1.5, hits) + c2 * step(2.5, hits);
  return col * (1. + .3 * u_drop);
}`},
{ name: 'D_DOTTUNNEL', style: 'graphic', energy: .85, cost: 1, prim: .9, sec: 1.1, xf: [8, 0, 0, 0, 0, 0, 0], fb: .4, zoom: 1.01,
  flv: [.9, 1.0, 1.4], aff: [.85, .6, .3, .6, .8, .3, .4, .1], src: `
vec3 gen(vec2 p){
  vec2 asp = vec2(1.75, 1.);
  vec2 q = p / asp;
  float a = atan(q.y, q.x);
  float px = fwidth(p.y);
  float speed = (.18 + .35 * u_drop + .12 * u_build) * (1. - .5 * u_calm);
  vec3 col = vec3(0.);
  float n = 28.;
  for(int k = 0; k < 24; k++){
    float fk = float(k);
    float z = fract(fk / 24. - u_mtime * speed);
    float zz = .04 + z * 1.2;
    float R = .09 / zz;
    if(R > 1.3) continue;
    float tw = fk * .13 + u_mtime * .1 * (mod(fk, 2.) * 2. - 1.);
    float ai = (floor((a - tw) / (6.2832 / n) + .5)) * (6.2832 / n) + tw;
    vec2 dir = vec2(cos(ai), sin(ai));
    vec2 c = dir * R * asp;
    vec2 c2 = dir * R * (1. - (.03 + .08 * u_drop)) * asp;
    vec2 pa = p - c2, ba = c - c2;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.);
    float d = length(pa - ba * h);
    float rd = min(.0035 / zz, .016) * (1. + .4 * u_kick * bpulse(3.));
    float fade = smoothstep(1.2, .6, zz) * smoothstep(.1, .3, R);
    float lit = step(.5, mod(fk + floor(u_beatCount), 4.) / 4. + .4) ;
    vec3 cc = pal(fk / 24. * .5 + .5 * step(mod(floor(ai / (6.2832 / n) + .5), 7.), .5));
    col += cc * (1. - smoothstep(rd - px, rd + px, d)) * fade * (.6 + .4 * lit + .4 * u_hat);
  }
  return col;
}`},
{ name: 'D_SCINTILLA', style: 'graphic', energy: .45, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 1, 0, 0], fb: .1, zoom: 1.0,
  flv: [.8, 1.1, .6], aff: [.4, .5, .2, .7, .6, .2, .4, .1], orient: true, src: `
vec3 gen(vec2 p){
  float r = length(p);
  vec2 q = p + normalize(p + 1e-4) * (.015 + .02 * u_bass) * sin(r * 11. - u_mtime * 2.) * smoothstep(1.8, .2, r);
  float ang = .7854 * smoothstep(.0, 1., u_drop);
  q = rot(ang) * q;
  float S = .11;
  vec2 g = q / S;
  vec2 id = floor(g + .5), f = g - id;
  float fw = fwidth(g.y);
  float lw = .055;
  float lines = max(1. - smoothstep(lw - fw, lw + fw, abs(f.x)), 1. - smoothstep(lw - fw, lw + fw, abs(f.y)));
  float diag = id.x * .6 + id.y;
  float wave = exp(-abs(fract(diag * .03 - u_beatPos * .25) - .5) * 18.);
  float R = .13 + .07 * wave * (.5 + u_kick) + .04 * u_hat * step(.9, hash21(id + floor(u_time * 8.)));
  float dd = length(f) - R;
  float fd = fwidth(dd);
  float dotm = 1. - smoothstep(-fd, fd, dd);
  float halo = 1. - smoothstep(-fd, fd, abs(dd - .05) - .012);
  vec3 col = pal(.5) * lines * (1. - dotm) * .26 + pal(.0) * dotm * (.75 + .5 * wave) + pal(.0) * halo * wave * .4;
  return col * step(abs(p.y), .48);
}`},
{ name: 'D_PORTAL', style: 'graphic', energy: .75, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 0, 0, 0, 0, 0], fb: .35, zoom: 1.005,
  flv: [1.0, 1.0, 1.4], aff: [.75, .7, .2, .5, .7, .3, .5, .2], orient: true, src: `
float ds32_ell(vec2 p, vec2 ab){ float k0 = length(p / ab), k1 = length(p / (ab * ab)); return k0 * (k0 - 1.) / k1; }
vec3 ds32_scene(vec2 p, float px){
  vec3 col = vec3(0.);
  vec2 c = vec2(0., .02);
  vec2 ab = vec2(mix(.26, .95, u_drop), .38) * (1. + .05 * u_kick + .03 * u_bass);
  vec2 q = p - c;
  float de = ds32_ell(q, ab);
  float inside = step(de, 0.);
  for(int k = 0; k < 9; k++){
    float fk = float(k);
    float s = fract(fk / 9. + u_mtime * (.12 + .3 * u_drop));
    float sc = s * s;
    vec2 qq = q - vec2(.02 * sin(u_mtime * .7 + fk), .015 * cos(u_mtime * .5 + fk)) * (1. - s) * (1. + u_mid);
    float d = abs(ds32_ell(qq, ab * sc * vec2(1., .92)));
    col += pal(fk / 9. * .4 + .3) * (1. - smoothstep(.001, .001 + px, d)) * sc * inside * (.7 + .5 * bpulse(3.));
  }
  col += pal(.6) * inside * .04;
  float rim = abs(de);
  col += pal(.0) * ((1. - smoothstep(.006, .006 + px, rim)) * .95 + exp(-rim * 60.) * (.18 + .3 * u_kick));
  float an = atan(q.y / ab.y, q.x / ab.x);
  for(int i = 0; i < 12; i++){
    float fi = float(i);
    float pa = fi / 12. * 6.2832 + u_mtime * (.6 + .4 * u_drop) * (mod(fi, 2.) * 2. - 1.);
    vec2 pp = vec2(cos(pa), sin(pa)) * (ab + .035 + .015 * sin(u_mtime * 2. + fi));
    col += pal(.5) * (1. - smoothstep(.006 - px, .006 + px + .004 * u_hat, length(q - pp))) * .9;
  }
  for(int i = 0; i < 2; i++){
    float sx = i == 0 ? -1. : 1.;
    vec2 pc = vec2(sx * 1.2, -.12);
    float bar = max(abs(p.x - pc.x) - .02, abs(p.y - pc.y) - .2);
    float ball = length(p - pc - vec2(0., .26 + .03 * bpulse(4.))) - .05;
    col += pal(.5) * (1. - smoothstep(-px, px, abs(bar) - .002)) * .7 + pal(.5) * (1. - smoothstep(-px, px, bar)) * .1;
    col += pal(.0) * (1. - smoothstep(-px, px, ball)) * (.5 + .4 * bpulse(4.));
  }
  return col;
}
vec3 gen(vec2 p){
  float px = fwidth(p.y);
  float fy = -.33;
  vec3 col = vec3(0.);
  if(p.y > fy) col = ds32_scene(p, px);
  else {
    vec2 rp = vec2(p.x + .006 * sin(p.y * 90. + u_mtime * 3.), 2. * fy - p.y);
    col = ds32_scene(rp, px) * .25 * smoothstep(-.5, fy, p.y);
    float zl = (fy - p.y);
    float gx = p.x / (zl + .02) * .06;
    float gl = 1. - smoothstep(0., fwidth(gx) * 1.2, abs(fract(gx + .5) - .5) - .02);
    col += pal(.5) * gl * .08 * smoothstep(0., .05, zl);
  }
  col += pal(.5) * (1. - smoothstep(0., px, abs(p.y - fy) - .0012)) * .5;
  return col;
}`},
{ name: 'D_BOOGIE', style: 'graphic', energy: .6, cost: 1, prim: 1.1, sec: .9, xf: [8, 0, 1, 0, 1, 0, 0], fb: .15, zoom: 1.0,
  flv: [.4, 1.3, .7], aff: [.6, .5, .3, .6, .9, .2, .2, .2], orient: true, src: `
float ds33_lane(float s, float laneId, float dir, float spd){
  float B = u_beatPos * 2. * spd;
  float off = (floor(B) + smoothstep(0., .4, fract(B))) * .045 * dir;
  float ss = s - off;
  float slot = floor(ss / .045 + .5);
  float occ = step(.55 - .2 * u_drop, hash21(vec2(slot, laneId)));
  float fs = abs(ss - slot * .045);
  return occ * fs + (1. - occ) * 1.;
}
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float px = fwidth(p.y);
  float spd = (1. + u_drop) * (1. - .5 * u_calm);
  float sz = .015 * (1. + .25 * u_kick);
  for(int i = 0; i < 9; i++){
    float fi = float(i);
    float x = -1.62 + fi * .405 + (hash11(fi * 3.1) - .5) * .12;
    float dx = abs(p.x - x);
    if(dx < .03){
      float lane = 1. - smoothstep(.0035, .0035 + px, dx);
      float d = ds33_lane(p.y, fi, mod(fi, 2.) * 2. - 1., spd);
      float bx = max(dx, d) - sz;
      float ci = step(.65, hash21(vec2(floor((p.y + 5.) / .045), fi))) * .5;
      col += pal(.5) * lane * .22 + pal(ci) * (1. - smoothstep(-px, px, bx)) * (.85 + .6 * u_hat * step(.8, hash11(fi + floor(u_time * 8.))));
    }
  }
  for(int j = 0; j < 4; j++){
    float fj = float(j);
    float y = -.36 + fj * .24 + (hash11(fj * 7.3) - .5) * .06;
    float dy = abs(p.y - y);
    if(dy < .03){
      float lane = 1. - smoothstep(.0035, .0035 + px, dy);
      float d = ds33_lane(p.x, fj + 20., mod(fj, 2.) * 2. - 1., spd);
      float bx = max(dy, d) - sz;
      float ci = step(.65, hash21(vec2(floor((p.x + 5.) / .045), fj + 20.))) * .5;
      col += pal(.5) * lane * .22 + pal(.5 - ci) * (1. - smoothstep(-px, px, bx)) * .85;
    }
  }
  for(int b = 0; b < 5; b++){
    float fb = float(b);
    vec2 c = vec2(-1.4 + fb * .72 + .1 * hash11(fb), (hash11(fb * 5.) - .5) * .5);
    vec2 hs = vec2(.05 + .06 * hash11(fb * 2.), .04 + .04 * hash11(fb * 3.));
    vec2 d2 = abs(p - c) - hs;
    float bd = max(d2.x, d2.y);
    float on = step(abs(mod(u_beatCount, 5.) - fb), .5) * bpulse(3.);
    col += pal(mod(fb, 2.) * .5) * ((1. - smoothstep(-px, px, abs(bd) - .002)) * .6 + (1. - smoothstep(-px, px, bd)) * (.08 + .35 * on));
  }
  return col;
}`}
];

NEW.forEach(g => {
  g.flv = { psy: g.flv[0], techno: g.flv[1], peak: g.flv[2] };
  if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff;
  AEIOU.GENS.push(g);
});
})();
