// aeiou visualizer - generator expansion II (29 generators, all text-free)
// Each entry carries its own flavor weights (flv) and SMART affinity (aff: energy, bright, rough, dense, perc, acid, sinister, organic).
// Routing reminder: u_kick / u_bass / u_mid / u_high are routed per layer by the director (u_mid often = acid in psy);
// u_snare / u_hat are global.
window.AEIOU = window.AEIOU || {};

(function(){
const NEW = [
// =================================================================== PSY
{ name: 'LIGHTNING', style: 'psy', energy: .8, cost: 1, prim: 1.0, sec: 1.1, xf: [8, 1, 2, 0, 0, 0, 0], fb: .45, zoom: 1.004,
  flv: [1.1, .6, 1], aff: [.8, .7, .6, .4, .9, .3, .6, .6], src: `
float jag(float y, float s){ return (noise(vec2(y * 6., s)) - .5) * .25 + (noise(vec2(y * 23., s + 3.)) - .5) * .06; }
vec3 gen(vec2 p){
  float b = floor(u_beatCount);
  float s = hash11(b + u_seed * 7.) * 50.;
  float fl = exp(-u_beat * 4.) * (.4 + u_kick + u_snare);
  float fw = fwidth(p.x) * 1.5;
  float x0 = (hash11(b * 1.3) - .5) * .8 * min(u_aspect, 2.);
  float d = abs(p.x - x0 - jag(p.y, s));
  vec3 col = mix(pal(.0), vec3(1.), .55) * (1. - smoothstep(.002, .002 + fw, d)) * fl * 1.6 + pal(.0) * exp(-d * 60.) * fl * .5;
  for(int i = 0; i < 6; i++){
    float fi = float(i);
    float y0 = .4 - hash11(s + fi) * .8;
    vec2 st = vec2(x0 + jag(y0, s), y0);
    vec2 q = rot((hash11(s + fi * 3.) - .5) * 2.2) * (p - st); q.y = -q.y;
    float len = .12 + .28 * hash11(s + fi * 5.);
    if(q.y > 0. && q.y < len){
      float dd = abs(q.x - jag(q.y * 2., s + fi * 9.) * .5), w = 1. - q.y / len;
      col += pal(.5) * ((1. - smoothstep(.0015, .0015 + fw, dd)) * 1.2 + exp(-dd * 80.) * .3) * fl * w * (.6 + u_hat);
    }
  }
  return col + pal(.0) * fl * .03;
}`},
{ name: 'MANDELBULB', style: 'psy', energy: .55, cost: 3, prim: 1.1, sec: 0, xf: [8, 1, 0, 0, 0, 0, 0], fb: .4, zoom: 1.004,
  flv: [1.4, .1, 1], aff: [.6, .5, .4, .9, .3, .5, .6, .8], src: `
float mb(vec3 p, out float trap){
  vec3 z = p; float dr = 1., r = 0.; trap = 1e9;
  float pw = 8. + 1.5 * sin(u_mtime * .07) + u_bass * .8;
  for(int i = 0; i < 5; i++){
    r = length(z); if(r > 2.) break;
    float th = acos(clamp(z.z / r, -1., 1.)) * pw, ph = atan(z.y, z.x) * pw;
    dr = pow(r, pw - 1.) * pw * dr + 1.;
    z = pow(r, pw) * vec3(sin(th) * cos(ph), sin(ph) * sin(th), cos(th)) + p;
    trap = min(trap, length(z));
  }
  return .5 * log(max(r, 1e-4)) * r / dr;
}
vec3 gen(vec2 p){
  float t = u_mtime * .12;
  vec3 ro = vec3(0., 0., -2.4 + .25 * sin(t * .7) - .2 * u_kick);
  vec3 rd = normalize(vec3(p * 1.05, 1.));
  mat2 r1 = rot(t), r2 = rot(t * .63);
  ro.xz *= r1; rd.xz *= r1; ro.yz *= r2; rd.yz *= r2;
  float d = 0., trap = 0., g = 0.; bool hit = false;
  for(int i = 0; i < 56; i++){
    float h = mb(ro + rd * d, trap);
    g += exp(-h * 30.) * .02;
    if(h < .0015){ hit = true; break; }
    d += h * .9; if(d > 5.) break;
  }
  vec3 col = pal(.6) * g * (.5 + u_mid);
  if(hit){
    float rim = pow(1. - abs(dot(rd, normalize(ro + rd * d))), 2.);
    col += pal(trap * .8 + u_time * .02) * (.25 + 1.2 * smoothstep(1.2, .3, trap)) * (.6 + .6 * bpulse(3.)) + pal(.3) * rim * .6;
  }
  return col;
}`},
{ name: 'HYPERBOLIC', style: 'psy', energy: .5, cost: 2, prim: 1.1, sec: .7, xf: [8, 0, 0, 0, 0, 1, 0], fb: .35, zoom: 1.002,
  flv: [1.4, .3, .4], aff: [.5, .6, .2, .8, .4, .4, .4, .4], src: `
vec2 cmul(vec2 a, vec2 b){ return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
vec2 cdiv(vec2 a, vec2 b){ return vec2(a.x * b.x + a.y * b.y, a.y * b.x - a.x * b.y) / dot(b, b); }
vec3 gen(vec2 p){
  float R0 = .48;
  vec2 z = p / R0;
  float r = length(z);
  float fw = fwidth(r) * 1.5;
  if(r >= 1.) return pal(.6) * exp(-(r - 1.) * 40.) * .5;
  vec2 a = .35 * vec2(cos(u_mtime * .1), sin(u_mtime * .13));
  z = cdiv(z - a, vec2(1., 0.) - cmul(vec2(a.x, -a.y), z));
  z = rot(u_mtime * .05) * z;
  float N = 7., Q = 3.;
  float s = sin(PI / N), c = cos(PI / Q);
  float CR = s / sqrt(c * c - s * s), CD = c / sqrt(c * c - s * s);
  vec2 nrm = vec2(-sin(PI / N), cos(PI / N));
  float cnt = 0.;
  for(int i = 0; i < 40; i++){
    bool done = true;
    float an = atan(z.y, z.x);
    float k = floor(an / (TAU / N));
    z = rot(-k * TAU / N) * z;
    if(z.y < 0.){ z.y = -z.y; done = false; }
    float dd = dot(z, nrm); if(dd > 0.){ z -= 2. * dd * nrm; done = false; }
    vec2 cc = vec2(CD, 0.); float l = length(z - cc);
    if(l < CR){ z = cc + (z - cc) * CR * CR / (l * l); done = false; cnt += 1.; }
    if(done) break;
  }
  float e = min(abs(length(z - vec2(CD, 0.)) - CR), abs(z.y));
  float edge = 1. - smoothstep(.006, .02, e);
  float lit = step(.5, mod(cnt + floor(u_beatCount), 2.));
  vec3 col = pal(cnt * .07) * lit * .25 * (.5 + u_bass) + pal(cnt * .07 + .5) * edge * (.7 + 1.2 * bpulse(3.) * step(abs(mod(u_beatCount, 6.) - mod(cnt, 6.)), .5));
  return col * smoothstep(1., .9, r) + pal(.6) * (1. - smoothstep(.0, fw * 3., abs(r - .995)));
}`},
{ name: 'JULIA', style: 'psy', energy: .55, cost: 2, prim: 1.1, sec: .6, xf: [8, 1, 0, 0, 0, 1, 0], fb: .4, zoom: 1.0,
  flv: [1.4, .2, .6], aff: [.5, .6, .3, .8, .3, .9, .5, .7], src: `
vec3 gen(vec2 p){
  vec2 z = p * 2.6 / (1. + .1 * u_kick);
  float ang = u_mtime * .15 + u_mid * .9 + u_seed * 6.;
  vec2 c = .7885 * vec2(cos(ang), sin(ang));
  float n = 0.;
  for(int i = 0; i < 80; i++){
    z = vec2(z.x * z.x - z.y * z.y, 2. * z.x * z.y) + c;
    if(dot(z, z) > 64.) break;
    n += 1.;
  }
  if(n >= 79.) return vec3(0.);
  float sn = n - log2(log2(dot(z, z))) + 4.;
  float edge = exp(-abs(fract(sn * .25) - .5) * 9.);
  return pal(sn * .03 + u_time * .02) * pow(sn / 80., 1.2) * 2.2 * (.6 + edge * (.4 + u_hat)) * (.8 + .5 * bpulse(3.));
}`},
{ name: 'IRIS', style: 'psy', energy: .45, cost: 1, prim: 1.0, sec: .6, xf: [8, 1, 0, 0, 0, 0, 0], fb: .35, zoom: 1.003,
  flv: [1.3, .2, .6], aff: [.5, .6, .3, .6, .4, .4, .6, .9], src: `
vec3 gen(vec2 p){
  float r = length(p), a = atan(p.y, p.x);
  float fw = fwidth(r) * 1.5;
  float pupil = .07 + .05 * u_bass - .03 * u_kick + .02 * sin(u_mtime * .3);
  float R = .3;
  float fib = fbm(vec2(a * 9. / PI + u_mtime * .05, r * 14.));
  float fib2 = .5 + .5 * sin(a * 60. + fib * 6.);
  vec3 col = vec3(0.);
  float inIris = step(pupil, r) * step(r, R);
  col += pal(fib * .5 + r) * inIris * (.15 + .9 * fib * fib2) * (.6 + .5 * u_mid);
  col += pal(.0) * inIris * exp(-(r - pupil) * 40.) * (1. + 2. * u_kick);          // collarette
  col += pal(.5) * (1. - smoothstep(.002, .002 + fw, abs(r - R))) * 1.4;              // limbal ring
  float k = 12.;
  float ak = abs(fract(a / TAU * k + u_mtime * .02) - .5);
  float petal = R + .05 + .06 * (1. - ak * 2.) * (1. + u_high);
  col += pal(.3) * (1. - smoothstep(.002, .002 + fw, abs(r - petal))) * step(R, r);
  col += vec3(1.) * (1. - smoothstep(.0, .015, length(p - vec2(-.05, .05)))) * .6;   // specular
  return col;
}`},
{ name: 'MYCELIUM', style: 'psy', energy: .4, cost: 2, prim: 1.0, sec: .8, xf: [8, 1, 1, 0, 1, 1, 0], fb: .45, zoom: 1.002,
  flv: [1.3, .3, .3], aff: [.4, .4, .3, .8, .3, .5, .6, 1], src: `
vec3 gen(vec2 p){
  vec2 x = p * 5.;
  vec2 n = floor(x), f = fract(x);
  float md = 8., md2 = 8.; vec2 mo = vec2(0.), mg = vec2(0.);
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 g = vec2(float(i), float(j));
    vec2 o = .5 + .4 * sin(u_mtime * .2 + TAU * hash22(n + g));
    float d = length(g + o - f);
    if(d < md){ md2 = md; md = d; mo = o; mg = g; } else if(d < md2) md2 = d;
  }
  float edge = md2 - md;
  vec2 cell = n + mg + mo;
  float dist = length(cell / 5.);
  float front = fract((u_beatCount + u_beat) / 32.) * 1.4;
  float grown = smoothstep(front, front - .15, dist);
  float pulse = .5 + .5 * sin(dist * 30. - u_mtime * 4.);
  float fil = 1. - smoothstep(.0, .05 + .03 * u_bass, edge);
  vec3 col = pal(dist * .6) * fil * grown * (.35 + .9 * pulse * (.5 + u_mid));
  col += pal(.5) * (1. - smoothstep(.04, .07 + .04 * u_kick, md)) * grown * (.6 + 1.2 * bpulse(3.));
  return col;
}`},
{ name: 'MERCURY', style: 'psy', energy: .5, cost: 1, prim: 1.0, sec: .6, xf: [8, 1, 1, 0, 0, 1, 0], fb: .3, zoom: 1.0,
  flv: [1.1, .4, .7], aff: [.5, .7, .1, .4, .3, .5, .4, .9], src: `
vec3 gen(vec2 p){
  float f = 0.; vec2 gr = vec2(0.);
  float bt = u_beatCount + u_beat;
  float W = min(u_aspect, 3.2) * .5;
  for(int i = 0; i < 10; i++){
    float fi = float(i);
    vec2 c = vec2(sin(u_mtime * (.22 + fi * .04) + fi * 2.1) * W * .8, cos(u_mtime * (.19 + fi * .035) + fi * 1.3) * .27);
    float ph = sin((bt * .5 + fi * .37) * PI);                               // pairs merge / split every 2 beats
    c += vec2(cos(fi * 2.4), sin(fi * 2.4)) * .09 * ph;
    float rr = (.016 + .012 * hash11(fi)) * (1. + .55 * u_kick * step(.5, hash11(fi + 3.)) + .25 * u_bass);
    vec2 d = p - c; float q = dot(d, d) + 1e-4;
    f += rr / q; gr += -2. * rr * d / (q * q);
  }
  float fw = fwidth(f);
  float m = smoothstep(1. - fw, 1. + fw, f);
  vec3 n = normalize(vec3(-gr / (f * f) * .22, 1.));                       // bounded dome normal
  vec3 rf = reflect(vec3(0., 0., -1.), n);
  float band = rf.y * 7. + rf.x * 2.5 + u_mtime * .25;                     // environment reflection bands
  vec3 env = mix(pal(.0), pal(.5), .5 + .5 * sin(band * 2.)) * smoothstep(.2, .95, abs(sin(band * 1.3)));
  float fres = pow(1. - n.z, 1.6);
  float spec = pow(max(dot(n, normalize(vec3(.45, .6, 1.))), 0.), 80.);
  vec3 col = (env * (.08 + 1.3 * fres) + vec3(1.) * spec * 1.4) * m;
  col += pal(.5) * (1. - smoothstep(0., fw * 2.5, abs(f - 1.))) * (1. + 1.2 * u_kick);     // neon rim
  col += pal(.0) * (1. - smoothstep(0., fw * 2., abs(f - .5))) * .35 * (.5 + u_hat);     // outer field line
  return col;
}`},
{ name: 'PENROSE', style: 'psy', energy: .45, cost: 1, prim: 1.0, sec: .9, xf: [8, 0, 0, 0, 0, 0, 0], fb: .3, zoom: 1.003,
  flv: [1.2, .7, .4], aff: [.5, .6, .2, .7, .5, .3, .4, .3], src: `
vec3 gen(vec2 p){
  float N = mod(u_seed * 10., 2.) < 1. ? 5. : 7.;
  vec2 q = p * (16. + 4. * sin(u_mtime * .05));
  float v = 0.;
  for(int i = 0; i < 7; i++){
    float fi = float(i);
    if(fi >= N) break;
    float a = fi * PI / N;
    v += cos(dot(q, vec2(cos(a), sin(a))) + u_mtime * .6 * (mod(fi, 2.) * 2. - 1.));
  }
  v /= N;
  float fw = fwidth(v) * 1.5;
  float iso = abs(fract(v * 3. + u_beatPos * .125) - .5);
  float line = 1. - smoothstep(.04, .04 + fw * 3., iso);
  float cellLit = step(.55 - .2 * u_energy, fract(v * 1.5 + floor(u_beatCount) * .37));
  return pal(v * .5 + .5) * (line * (.6 + .6 * u_mid) + cellLit * smoothstep(.3, .9, v) * .25 * (.4 + bpulse(3.)));
}`},
{ name: 'SPIROGRAPH', style: 'psy', energy: .45, cost: 2, prim: 1.0, sec: 1.0, xf: [8, 1, 0, 0, 0, 0, 0], fb: .55, zoom: 1.003,
  flv: [1.2, .5, .5], aff: [.4, .7, .1, .5, .3, .5, .2, .6], src: `
vec2 hg(float t, float ph){
  float a1 = 3. + floor(mod(u_seed * 7., 3.)), a2 = 2. + floor(mod(u_seed * 13., 3.));
  return vec2((sin(t * a1 + ph) * exp(-t * .02) + .3 * sin(t * 7. + ph * 2.)) * min(u_aspect, 3.2) * .55, sin(t * a2) * exp(-t * .02) + .3 * cos(t * 5. - ph)) * .33 * (1. + .1 * u_bass);
}
vec3 gen(vec2 p){
  float ph = u_mtime * .15 + u_mid * .5;
  float d = 1e9, best = 0.;
  vec2 prev = hg(0., ph);
  for(int i = 1; i <= 160; i++){
    float t = float(i) * .0825;
    vec2 cur = hg(t, ph);
    vec2 pa = p - prev, ba = cur - prev;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.);
    float dd = length(pa - ba * h);
    if(dd < d){ d = dd; best = t; }
    prev = cur;
  }
  float fw = fwidth(p.x) * 1.5;
  float head = exp(-abs(fract(best / 13.2 - u_beatPos * .125) - .5) * 30.);
  return pal(best * .03) * ((1. - smoothstep(.0022, .0022 + fw, d)) * (1. + 1.6 * head) + exp(-d * 90.) * .25) * (.8 + .6 * bpulse(3.));
}`},
{ name: 'KNOTWORK', style: 'psy', energy: .45, cost: 1, prim: 1.0, sec: .8, xf: [8, 1, 1, 0, 1, 0, 0], fb: .25, zoom: 1.0,
  flv: [1.0, .6, .3], aff: [.4, .6, .3, .6, .5, .2, .4, .5], src: `
vec3 gen(vec2 p){
  vec2 q = rot(.7853982) * p * (6. + 2. * sin(u_mtime * .05));
  vec2 id = floor(q), f = fract(q) - .5;
  float chk = mod(id.x + id.y, 2.);
  float w = .2 + .04 * u_bass;
  float fw = fwidth(q.x) * 1.5;
  float bx = abs(f.y), by = abs(f.x);
  float sx = 1. - smoothstep(w - fw, w, bx), sy = 1. - smoothstep(w - fw, w, by);
  float ex = (1. - smoothstep(.0, fw * 1.5, abs(bx - w))) , ey = (1. - smoothstep(.0, fw * 1.5, abs(by - w)));
  bool xTop = chk < .5;
  float topS = xTop ? sx : sy, botS = xTop ? sy : sx;
  float topE = xTop ? ex : ey, botE = xTop ? ey : ex;
  float along = xTop ? q.x : q.y;
  float travel = exp(-abs(fract(along * .25 - u_beatPos * .5) - .5) * 12.);
  vec3 col = pal(.0) * botS * (1. - topS) * .25 + pal(.0) * botE * (1. - topS) * .9;
  col += pal(.5) * topS * .3 * (.5 + travel * (1. + u_kick)) + pal(.5) * topE * (.9 + u_hat);
  return col;
}`},
{ name: 'PLASMAORB', style: 'psy', energy: .65, cost: 1, prim: 1.0, sec: 1.1, xf: [8, 1, 0, 0, 0, 0, 0], fb: .5, zoom: 1.006,
  flv: [1.1, .4, .9], aff: [.7, .7, .4, .5, .5, .6, .4, .7], src: `
vec3 gen(vec2 p){
  float r = length(p), a = atan(p.y, p.x);
  float R = .14 + .03 * u_bass + .02 * u_kick;
  vec3 col = vec3(0.);
  float surf = fbm(p * 9. + vec2(u_mtime * .4, -u_mtime * .3));
  col += pal(surf) * smoothstep(R, R * .5, r) * (.4 + surf) * (.8 + u_mid);
  col += pal(.0) * exp(-abs(r - R) * 90.) * 1.2;
  for(int i = 0; i < 9; i++){
    float fi = float(i);
    float ta = fi / 9. * TAU + u_mtime * .2 + sin(u_mtime * .7 + fi) * .4;
    float da = atan(sin(a - ta), cos(a - ta));
    float len = R + .12 + .25 * hash11(fi + floor(u_beatCount)) * (.4 + u_kick + u_snare);
    float jit = (noise(vec2(r * 30. - u_time * 8., fi * 7.)) - .5) * .25 * (r - R);
    float d = abs(da * r - jit);
    float on = step(R, r) * smoothstep(len, len * .7, r);
    col += pal(.5 + fi * .05) * (exp(-d * 400.) * 1.3 + exp(-d * 60.) * .2) * on * (.5 + u_hat + bpulse(3.));
  }
  return col;
}`},
{ name: 'BLOOM', style: 'psy', energy: .35, cost: 1, prim: 1.1, sec: .8, xf: [8, 0, 0, 0, 0, 1, 0], fb: .45, zoom: 1.003,
  flv: [1.4, .1, .5], aff: [.4, .8, .1, .6, .3, .4, .2, .9], src: `
vec3 gen(vec2 p){
  float r = length(p), a = atan(p.y, p.x);
  float breath = .85 + .15 * sin((u_beatCount + u_beat) * PI / 4.) + .06 * u_kick;
  vec3 col = vec3(0.);
  float fw = fwidth(r) * 1.5;
  for(int i = 5; i >= 0; i--){
    float fi = float(i);
    float n = 5. + fi;
    float R = (.06 + fi * .06) * breath;
    float aa = a + fi * .3 + u_mtime * .05 * (mod(fi, 2.) * 2. - 1.);
    float pr = R * (.75 + .25 * pow(abs(cos(aa * n * .5)), .6));
    float inside = 1. - smoothstep(pr - fw, pr, r);
    col = mix(col, pal(fi * .12) * (.12 + .5 * (r / pr)) * (.6 + .5 * u_mid), inside);
    col += pal(fi * .12 + .5) * (1. - smoothstep(.0015, .0015 + fw, abs(r - pr))) * (.6 + .8 * bpulse(2.) * step(abs(mod(u_beatCount, 6.) - fi), .5));
  }
  return col + pal(.0) * exp(-r * 40.) * (.4 + u_bass);
}`},
// =================================================================== TECHNO
{ name: 'BAUHAUS', style: 'graphic', energy: .7, cost: 1, prim: 1.1, sec: .8, xf: [8, 0, 2, 0, 1, 0, 0], fb: .1, zoom: 1.0,
  flv: [.1, 1.4, .5], aff: [.7, .6, .5, .5, .9, .2, .5, 0], src: `
vec3 gen(vec2 p){
  vec2 g = p * vec2(4., 4.);
  vec2 id = floor(g), f = fract(g) - .5;
  float b = floor(u_beatCount);
  float h = hash21(id + floor(b / 4.) * 3.1);
  float on = step(.55, hash21(id * 1.7 + b));
  float fw = fwidth(g.x) * 1.5;
  float shp;
  if(h < .33) shp = 1. - smoothstep(.42 - fw, .42, max(abs(f.x), abs(f.y)));
  else if(h < .66) shp = 1. - smoothstep(.4 - fw, .4, length(f));
  else { vec2 q = rot(floor(h * 40.) * 1.5708) * f; float td = max(abs(q.x) * .866 + q.y * .5, -q.y) - .22; shp = 1. - smoothstep(-fw, fw, td); }
  float flick = mix(1., step(.5, hash21(id + floor(u_time * 16.))), u_snare);
  return pal(step(.85, hash21(id * 3.)) * .5) * shp * on * flick * (.4 + .8 * bpulse(4.) + .3 * u_kick);
}`},
{ name: 'OSCILLO', style: 'graphic', energy: .55, cost: 2, prim: .9, sec: 1.2, xf: [8, 1, 1, 0, 0, 0, 0], fb: .55, zoom: 1.0,
  flv: [.5, 1.2, .5], aff: [.5, .6, .4, .4, .6, .7, .5, .3], src: `
vec2 lis(float t){
  float a = 3. + floor(mod(u_seed * 5., 3.)), b = 2. + floor(mod(u_seed * 11., 3.));
  float amp = .25 + .15 * fftAt(.05) + .1 * u_bass;
  return vec2(sin(a * t + u_mtime * .7), sin(b * t + u_mid * 2.)) * vec2(amp * 1.5, amp);
}
vec3 gen(vec2 p){
  float d = 1e9;
  vec2 prev = lis(0.);
  for(int i = 1; i <= 96; i++){
    float t = float(i) / 96. * TAU;
    vec2 cur = lis(t);
    vec2 pa = p - prev, ba = cur - prev;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.);
    d = min(d, length(pa - ba * h));
    prev = cur;
  }
  float fw = fwidth(p.x) * 1.5;
  vec3 col = pal(.0) * ((1. - smoothstep(.0015, .0015 + fw, d)) * 1.2 + exp(-d * 90.) * .25) * (.6 + .8 * u_kick);
  vec2 g = abs(fract(p * 10.) - .5);
  col += pal(.5) * (1. - smoothstep(.48, .5, max(g.x, g.y))) * .0 + pal(.5) * step(.495, max(g.x, g.y)) * .05;
  return col;
}`},
{ name: 'MOVINGHEADS', style: 'graphic', orient: true, energy: .85, cost: 1, prim: .9, sec: 1.3, xf: [8, 0, 3, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [.3, 1.3, 1.1], aff: [.9, .7, .4, .5, .8, .3, .4, .1], src: `
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float haze = .45 + .7 * fbm(p * 3. + vec2(u_time * .05, -u_time * .08));
  float mode = floor(mod(u_beatCount / 8., 3.));
  for(int i = 0; i < 6; i++){
    float fi = float(i);
    vec2 o = vec2((fi / 5. - .5) * u_aspect * .85, .52);
    float pan = mode < .5 ? sin(u_mtime * .6 + fi * .7) * .6 : mode < 1.5 ? (fi / 5. - .5) * 1.2 * sin(u_mtime * .4) : sin(u_mtime * .8) * .5 * (mod(fi, 2.) * 2. - 1.);
    vec2 dir = vec2(sin(pan), -cos(pan));
    vec2 v = p - o;
    float t = dot(v, dir);
    float da = abs(v.x * dir.y - v.y * dir.x) / max(t, 1e-3);
    float cone = .07 + .03 * u_bass;
    float beam = step(0., t) * smoothstep(cone, cone * .5, da) * exp(-t * .9);
    float gobo = .7 + .3 * step(.5, fract(da / cone * 3. + u_mtime));
    float on = step(.3 - u_hat * .2, hash11(fi + floor(u_beatCount * 2.) * 1.3));
    col += pal(fi / 6. * .5) * beam * gobo * on * haze * (.6 + 1.2 * u_kick);
    col += pal(fi / 6. * .5) * exp(-length(v) * 40.) * (1. + u_kick);
  }
  return col;
}`},
{ name: 'CITY', style: 'graphic', energy: .7, cost: 3, prim: 1.0, sec: 0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.004,
  flv: [.4, 1.2, 1], aff: [.7, .4, .5, .7, .6, .2, .6, .1], src: `
float bh(vec2 id){ return .4 + 2.6 * pow(hash21(id), 3.) ; }
float cmap(vec3 p){
  vec2 id = floor(p.xz / 2.), c = mod(p.xz, 2.) - 1.;
  float h = bh(id);
  vec3 q = vec3(c.x, p.y - h * .5, c.y);
  vec3 b = vec3(.6, h * .5, .6);
  vec3 dq = abs(q) - b;
  return min(length(max(dq, 0.)) + min(max(dq.x, max(dq.y, dq.z)), 0.), p.y);
}
vec3 gen(vec2 p){
  vec3 ro = vec3(1. + sin(u_mtime * .1) * .6, 3.6 + .3 * sin(u_mtime * .13), u_mtime * 3.);
  vec3 rd = normalize(vec3(p.x, p.y - .35, 1.));
  rd.xz *= rot(sin(u_mtime * .07) * .3);
  float d = 0.; bool hit = false;
  for(int i = 0; i < 60; i++){ float h = cmap(ro + rd * d); if(h < .002){ hit = true; break; } d += h * .9; if(d > 60.) break; }
  if(!hit) return pal(.6) * exp(-max(rd.y, 0.) * 8.) * .05;
  vec3 q = ro + rd * d;
  vec2 c = mod(q.xz, 2.) - 1.;
  float ed = max(abs(abs(c.x) - .6), abs(abs(c.y) - .6));          // vertical building edges only
  vec2 id = floor(q.xz / 2.);
  float h = bh(id);
  float rimD = min(abs(abs(c.x) - .6), abs(abs(c.y) - .6));
  float topE = (1. - smoothstep(.0, .03, abs(q.y - h))) * (1. - smoothstep(.0, .035, rimD)) * step(max(abs(c.x), abs(c.y)), .62);
  float vert = (1. - smoothstep(.0, .025, ed)) * step(.01, q.y);
  float win = step(.75, hash21(floor(vec2(q.y * 4., (c.x + c.y) * 6.)) + id)) * step(abs(fract(q.y * 4.) - .5), .15) * step(.01, q.y) * .18;
  float street = (q.y < .01) ? (1. - smoothstep(.0, .05, min(abs(c.x), abs(c.y)) - .0)) * .2 : 0.;
  float scan = exp(-abs(fract(q.y * .25 - (u_beatCount + u_beat) * .25) - .5) * 30.);
  vec3 col = pal(.0) * (topE + vert) * (.5 + 1.5 * scan * u_kick + .3 * u_bass) + pal(.5) * (win * (.5 + u_hat) + street);
  return col * exp(-d * .04);
}`},
{ name: 'PULSEDOTS', style: 'graphic', energy: .5, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 1, 1, 0, 1, 0, 0], fb: .25, zoom: 1.0,
  flv: [.2, 1.3, .3], aff: [.4, .5, .3, .3, .8, .2, .5, 0], src: `
vec3 gen(vec2 p){
  float n = 18.;
  vec2 g = p * n;
  vec2 id = floor(g), f = fract(g) - .5;
  float dc = length(id / n);
  float wave = exp(-abs(dc - u_beat * 1.6) * 7.) * (1. - u_beat * .7);
  float r = .13 + .28 * wave * (.6 + u_kick) + .08 * u_bass * step(.8, hash21(id));
  float fw = fwidth(g.x) * 1.2;
  float dotv = 1. - smoothstep(r - fw, r + fw, length(f));
  float hat = step(.97 - .05 * u_hat, hash21(id + floor(u_time * 20.))) * u_hat;
  return pal(step(.85, hash21(id * 1.3)) * .5) * dotv * (.55 + 1.4 * wave + hat * 1.5);
}`},
{ name: 'DATAMOSH', style: 'graphic', energy: .7, cost: 1, prim: .9, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [.3, 1.2, .7], aff: [.7, .5, .9, .6, .8, .3, .8, .1], src: `
vec3 gen(vec2 p){
  vec2 uv = p;
  float tq = floor(u_time * 12.);
  float by = floor(uv.y * 18.);
  float sh = (hash11(by + tq) - .5) * .4 * (u_snare + .15 * u_kick) * step(.6, hash11(by * 1.7 + tq));
  uv.x += sh;
  vec2 bid = floor(uv * vec2(12., 7.));
  float on = step(.72 - .2 * u_energy, hash21(bid + floor(u_beatCount)));
  float smear = fract(uv.y * 40. + hash21(bid) * 10. - u_mtime * (2. + 4. * hash21(bid * 2.)));
  vec3 c = pal(hash21(bid * 3.) * .5 + floor(u_beatCount) * .07);
  vec3 col = c * on * (.15 + .6 * step(.5, smear)) * (.5 + .7 * bpulse(4.));
  col.r *= 1. + .5 * u_snare;
  float line = step(.995, hash11(floor(uv.y * 300.) + tq)) * u_hat;
  return col + pal(.5) * line;
}`},
{ name: 'STAIRCASE', style: 'graphic', energy: .65, cost: 1, prim: 1.0, sec: .7, xf: [8, 0, 1, 0, 0, 0, 0], fb: .25, zoom: 1.0,
  flv: [.4, 1.2, .5], aff: [.6, .4, .5, .4, .7, .2, .7, 0], src: `
vec3 gen(vec2 p){
  vec2 q = p;
  float side = sign(q.x);
  q.x = abs(q.x);
  float wall = .25;
  float z = (q.x > wall * (1. + q.y * 0.)) ? .2 / max(q.x - .0, 1e-3) : .2 / max(abs(q.y) * 2. + 1e-3, 1e-3);
  float zz = .3 / max(max(q.x * .8, abs(q.y) + .05), 1e-3) + u_mtime * 1.5;
  float step_ = floor(zz * 2.);
  float yStep = fract(zz * 2.);
  float fw = fwidth(zz) * 2.;
  float edge = 1. - smoothstep(.04, .04 + fw * 2., min(yStep, 1. - yStep));
  float rail = 1. - smoothstep(.0, fwidth(q.x) * 1.5, abs(q.x * .8 - (abs(q.y) + .05)));
  float hit = step(.7, hash11(step_ + floor(u_beatCount) * 5.));
  vec3 col = pal(.0) * edge * (.3 + 1.1 * hit * bpulse(3.) + .3 * u_bass) + pal(.5) * rail * .4;
  return col * exp(-(zz - u_mtime * 1.5) * .05) * smoothstep(.0, .08, max(q.x, abs(q.y)));
}`},
{ name: 'MONOLITH', style: 'graphic', energy: .6, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 1, 1, 0, 1, 0, 0], fb: .4, zoom: 1.004,
  flv: [.5, 1.2, .8], aff: [.6, .5, .4, .4, .6, .3, .7, 0], src: `
float sg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
vec2 pr(vec3 v, float k){ v.xz *= rot(u_mtime * (.3 + k * .15) + floor(u_beatCount) * .3927 * step(.5, u_seed)); v.yz *= rot(u_mtime * .21 * (k + 1.)); return v.xy / (3. - v.z) * 1.4; }
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float fw = fwidth(p.x) * 1.5;
  for(int c = 0; c < 3; c++){
    float k = float(c);
    vec3 s = vec3(.35, .8, .12) * (1. - k * .25) * (1. + .1 * u_bass + .08 * u_kick * step(k, .5));
    float d = 1e9;
    for(int e = 0; e < 12; e++){
      int ax = e / 4, j = e - ax * 4;
      vec2 sgn = vec2(j == 0 || j == 3 ? -1. : 1., j < 2 ? -1. : 1.);
      vec3 a, b;
      if(ax == 0){ a = vec3(-1., sgn) * s; b = vec3(1., sgn) * s; }
      else if(ax == 1){ a = vec3(sgn.x, -1., sgn.y) * s; b = vec3(sgn.x, 1., sgn.y) * s; }
      else { a = vec3(sgn, -1.) * s; b = vec3(sgn, 1.) * s; }
      d = min(d, sg(p, pr(a, k), pr(b, k)));
    }
    col += pal(k * .5) * ((1. - smoothstep(.0015, .0015 + fw, d)) * (.7 + .8 * bpulse(3.) * step(abs(mod(u_beatCount, 3.) - k), .5)) + exp(-d * 100.) * .15);
  }
  return col;
}`},
{ name: 'SONAR', style: 'graphic', energy: .35, cost: 1, prim: .9, sec: 1.2, xf: [8, 1, 1, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [.3, 1.3, .3], aff: [.3, .4, .2, .2, .7, .2, .6, .1], src: `
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float fw = fwidth(p.x) * 1.5;
  float W = min(u_aspect, 3.4) * .5;
  for(int i = 0; i < 8; i++){
    float fi = float(i);
    float bn = floor(u_beatCount * .5 - fi * .5) * 2. + mod(fi, 2.);
    vec2 c = (hash22(vec2(bn, u_seed * 9. + fi)) - .5) * vec2(W * 1.8, .7);
    float age = fract(u_beatCount * .5) * 2. * .5 + u_beat * .5 + fi * .5;
    float r = age * .42;
    float d = abs(length(p - c) - r);
    float fade = exp(-age * .8);
    col += pal(mod(bn, 2.) * .5) * (1. - smoothstep(.0025, .0025 + fw, d)) * fade * (1.4 + 2. * u_kick * step(fi, 1.5));
    col += pal(mod(bn, 2.) * .5) * exp(-d * 120.) * fade * .25;
    col += pal(.5) * (1. - smoothstep(.006, .006 + fw, length(p - c))) * fade * 1.5;
  }
  vec2 g = abs(fract(vec2(p.x * 4., p.y * 4.)) - .5);
  col += pal(.0) * (1. - smoothstep(.0, fw * 4., min(g.x, g.y) - .0)) * .04;
  return col;
}`},
// =================================================================== BOTH / PEAK
{ name: 'BLACKHOLE', style: 'graphic', energy: .7, cost: 2, prim: 1.1, sec: .5, xf: [8, 0, 0, 0, 0, 0, 0], fb: .4, zoom: 1.005,
  flv: [.9, .7, 1.4], aff: [.7, .5, .3, .5, .4, .4, .8, .5], src: `
vec3 gen(vec2 p){
  float rs = .07 * (1. + .1 * u_bass);
  float r = length(p);
  vec2 lp = p - normalize(p) * rs * rs * 2.5 / max(r, 1e-3);       // gravitational lensing of the backdrop
  vec2 sg = lp * 40.; vec2 id = floor(sg);
  float h = hash21(id);
  vec3 col = vec3(.85, .9, 1.) * step(.985, h) * (1. - smoothstep(.0, .2, length(fract(sg) - .5))) * (.4 + .6 * sin(u_time * 3. + h * 50.)) * (.5 + u_hat);
  float tilt = .28 + .05 * sin(u_mtime * .2);
  vec2 dp = rot(.25) * p;
  float er = length(vec2(dp.x, dp.y / tilt));
  float disk = smoothstep(rs * 1.4, rs * 1.9, er) * smoothstep(rs * 5., rs * 2.5, er);
  float ang = atan(dp.y / tilt, dp.x);
  float swirl = .5 + .5 * sin(ang * 3. - u_mtime * 3. + log(er) * 8.);
  float doppler = .55 + .45 * cos(ang);
  vec3 dc = mix(pal(.0), vec3(1., .9, .7), .3) * disk * (.4 + .9 * swirl) * doppler * (1. + 1.2 * u_kick);
  col += pal(.5) * exp(-abs(r - rs * 1.25) * 220.) * 1.5;                      // photon ring
  float hole = smoothstep(rs * .95, rs * 1.05, r);                               // event horizon
  float front = step(dp.y, 0.);                                                  // near half of the disk passes in front
  return col * hole + dc * mix(hole, 1., front);
}`},
{ name: 'HYPERSPACE', style: 'graphic', energy: .95, cost: 1, prim: .9, sec: 1.2, xf: [8, 1, 0, 0, 0, 0, 0], fb: .6, zoom: 1.03,
  flv: [.7, .7, 1.5], aff: [.95, .8, .3, .8, .6, .3, .2, .3], src: `
vec3 gen(vec2 p){
  float r = length(p), a = atan(p.y, p.x) / TAU + .5;
  vec3 col = vec3(0.);
  float spd = .8 + 1.5 * u_drop + .6 * u_bass + u_build * 2.;
  for(int L = 0; L < 3; L++){
    float fl = float(L);
    float N = 160. + fl * 90.;
    float sa = fract(a + fl * .21) * N;
    float id = floor(sa), fa = fract(sa) - .5;
    float h = hash11(id + fl * 13.);
    float z = fract(h * 5. + u_mtime * spd * (.3 + .2 * h));
    float rs = pow(z, 1.6) * 1.2, len = .05 + spd * .25 * z;
    float arc = abs(fa) * TAU * r / N;
    float s = (1. - smoothstep(.0, .0007 + .0016 * z, arc)) * smoothstep(rs - len, rs, r) * step(r, rs);
    col += mix(vec3(1.), pal(h), .85) * s * (.25 + 1.1 * z);
  }
  float tun = exp(-abs(fract(log(r + .01) * 2. - u_mtime * spd) - .5) * 20.) * smoothstep(.0, .3, r);
  col += pal(.6) * tun * .18 * (.5 + u_kick);
  return col * smoothstep(.02, .22, r) * (.55 + 1.1 * u_drop + .35 * u_kick);
}`},
{ name: 'AURORA', style: 'psy', orient: true, energy: .3, cost: 1, prim: 1.0, sec: .7, xf: [8, 0, 2, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [1.0, .3, .6], aff: [.3, .7, .1, .5, .2, .3, .3, .9], src: `
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  for(int i = 0; i < 4; i++){
    float fi = float(i);
    float base = -.1 + fi * .06 + .08 * sin(p.x * (1.2 + fi * .3) + u_mtime * (.2 + fi * .05)) + .05 * noise(vec2(p.x * 3. + fi * 7., u_mtime * .2));
    float h = p.y - base;
    float curtain = smoothstep(-.02, .0, h) * exp(-max(h, 0.) * (5. - 2. * u_mid));
    float rays = .5 + .5 * sin(p.x * 140. + fi * 3. + noise(vec2(p.x * 20., u_mtime)) * 6.);
    col += pal(fi * .15 + h * 1.5) * curtain * (.15 + .5 * rays) * (.5 + .5 * u_bass + .4 * bpulse(2.));
  }
  vec2 sp = p * 70.; float sh = hash21(floor(sp));
  col += vec3(.8) * step(.993, sh) * (1. - smoothstep(.0, .25, length(fract(sp) - .5))) * smoothstep(.05, .4, p.y) * (.5 + u_hat);
  return col;
}`},
{ name: 'INKWATER', style: 'psy', energy: .35, cost: 2, prim: 1.0, sec: .6, xf: [8, 1, 1, 0, 0, 1, 0], fb: .4, zoom: 1.002,
  flv: [1.2, .3, .6], aff: [.4, .4, .3, .7, .2, .5, .6, 1], src: `
vec3 gen(vec2 p){
  vec2 q = p * 2.2 + vec2(0., u_mtime * .15);
  vec2 w = vec2(fbm(q + vec2(0., u_mtime * .1)), fbm(q + vec2(4.2, -u_mtime * .12)));
  vec2 w2 = vec2(fbm(q + 3. * w + vec2(1.7, 9.2)), fbm(q + 3. * w + vec2(8.3, 2.8) + u_bass * .5));
  float dens = fbm(q + 3.5 * w2);
  float th = .62 - .08 * u_kick - .05 * u_bass;
  float fw = fwidth(dens) * 1.5;
  float ink = smoothstep(th - fw, th + fw, dens);
  float edge = 1. - smoothstep(.0, fw * 2. + .004, abs(dens - th));
  return pal(length(w2) * .7 + dens * .3) * (ink * .35 * (.5 + u_mid) + edge * 1.1);
}`},
{ name: 'GALAXY', style: 'graphic', energy: .5, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 0, 0, 0, 0, 0], fb: .45, zoom: 1.002,
  flv: [1.0, .5, 1.1], aff: [.5, .7, .2, .8, .3, .4, .3, .7], src: `
vec3 gen(vec2 p){
  vec2 q = rot(u_mtime * .04) * (p * vec2(.62, 1.) / 1.05);
  q.y /= .55;
  float r = length(q), a = atan(q.y, q.x);
  float arms = 2. + floor(mod(u_seed * 5., 2.));
  float sp = a * arms / TAU - log(r + .01) * 1.25 + u_mtime * .05;
  float armd = abs(fract(sp) - .5);
  float arm = exp(-armd * 9.) * smoothstep(.75, .06, r);
  vec2 g = p * 140.; vec2 id = floor(g);
  float h = hash21(id);
  float star = step(1. - .35 * arm - .006, h) * (1. - smoothstep(.0, .3, length(fract(g) - .5)));
  vec3 col = pal(r * 1.3) * arm * .45 * (.6 + u_mid) + mix(vec3(1.), pal(h), .6) * star * (.6 + .9 * u_hat + .6 * bpulse(3.));
  col += pal(.0) * exp(-r * 9.) * (.7 + u_bass + u_kick) + pal(.5) * exp(-armd * 40.) * smoothstep(.6, .1, r) * .3;
  return col;
}`},
{ name: 'ARC', style: 'graphic', energy: .75, cost: 1, prim: .9, sec: 1.2, xf: [8, 1, 1, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [.6, 1.0, 1.1], aff: [.8, .8, .7, .4, .8, .4, .6, .3], src: `
vec2 node(float i){ return vec2(sin(u_mtime * (.3 + i * .11) + i * 2.4) * .55 * min(u_aspect, 1.8), cos(u_mtime * (.25 + i * .07) + i * 1.7) * .35); }
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float fw = fwidth(p.x) * 1.5;
  float tq = floor(u_time * 24.);
  for(int i = 0; i < 4; i++){
    float fi = float(i);
    vec2 a = node(fi), b = node(mod(fi + 1., 4.));
    vec2 ba = b - a, pa = p - a;
    float L = length(ba);
    float h = clamp(dot(pa, ba) / (L * L), 0., 1.);
    vec2 nrm = vec2(-ba.y, ba.x) / L;
    float off = (noise(vec2(h * 12., tq * .7 + fi * 9.)) - .5) * .12 * sin(h * PI) * (.6 + u_snare + u_kick);
    float d = abs(dot(pa, nrm) - off) + max(0., abs(dot(pa, ba) / L - L * .5) - L * .5);
    float on = step(.25, hash11(fi + tq * .37)) * (.4 + u_hat);
    col += mix(pal(fi * .2), vec3(1.), .4) * ((1. - smoothstep(.0012, .0012 + fw, d)) * 1.4 + exp(-d * 70.) * .3) * on;
    col += pal(.5) * exp(-length(p - a) * 50.) * (1. + u_kick);
  }
  return col;
}`},
{ name: 'CRYSTALCAVE', style: 'graphic', energy: .55, cost: 2, prim: 1.0, sec: .6, xf: [8, 1, 0, 0, 0, 0, 0], fb: .35, zoom: 1.01,
  flv: [1.0, .6, 1.0], aff: [.6, .7, .6, .7, .5, .3, .5, .4], src: `
vec3 gen(vec2 p){
  float r = length(p), a = atan(p.y, p.x);
  vec2 q = vec2(a / TAU * 9., log(r + .02) * 3. - u_mtime * .5);
  vec2 n = floor(q), f = fract(q);
  float md = 8., md2 = 8.; vec2 mg = vec2(0.);
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 g = vec2(float(i), float(j));
    vec2 o = hash22(n + g);
    float d = length(g + o - f);
    if(d < md){ md2 = md; md = d; mg = g; } else if(d < md2) md2 = d;
  }
  float edge = md2 - md;
  float h = hash21(n + mg);
  float refr = .5 + .5 * sin((f.x + f.y) * 20. + h * 30. + u_mtime);
  float lit = step(.7 - .2 * u_energy, hash21(n + mg + floor(u_beatCount)));
  vec3 col = pal(h * .5 + .2) * (refr * .25 + lit * .5 * bpulse(3.)) * smoothstep(.02, .06, edge) * smoothstep(.0, .25, r);
  col += pal(h + .5) * (1. - smoothstep(.0, .025, edge)) * (.5 + u_mid + u_snare) * smoothstep(.0, .2, r);
  return col;
}`},
{ name: 'TURING', style: 'psy', energy: .45, cost: 1, prim: 1.0, sec: .8, xf: [8, 1, 1, 0, 1, 1, 0], fb: .3, zoom: 1.0,
  flv: [1.1, .7, .5], aff: [.5, .5, .5, .8, .5, .5, .6, .9], src: `
vec3 gen(vec2 p){
  vec2 q = p * 7.;
  float a = fbm(q + vec2(u_mtime * .05, 0.)) - fbm(q * 2.1 + vec2(0., u_mtime * .07)) * .7;
  float v = sin(a * (18. + 6. * u_bass) + u_mtime * .2);
  float fw = fwidth(v) * 1.5;
  float band = smoothstep(-fw, fw, v);
  float edge = 1. - smoothstep(.0, fw * 2. + .02, abs(v));
  float pulse = exp(-abs(fract(length(p) * 3. - (u_beatCount + u_beat) * .5) - .5) * 10.);
  return pal(a * .8) * (band * .05 * (.5 + u_mid) + edge * (.5 + .9 * pulse * (.5 + u_kick)));
}`}
];

NEW.forEach(g => {
  g.flv = { psy: g.flv[0], techno: g.flv[1], peak: g.flv[2] };
  if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff;
  AEIOU.GENS.push(g);
});
})();
