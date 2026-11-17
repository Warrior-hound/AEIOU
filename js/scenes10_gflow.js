// aeiou visualizer - generator expansion X: TRAVELLING / FLOW / SPACE GENOMES (all text-free)
// Things that journey across the 32:9 panorama: comet streams, wave trains, curtains, wireframe land, side-warps,
// braids, doppler wakes, flow fields ... Every generator is a FAMILY: u_gene (fixed per appearance) is decoded into
// >= 4 independent genome axes (direction, element, count, path, style, palette mapping, perspective).
// u_seed is only used for continuous phase offsets. Neon on black, fwidth AA, colour only via pal().
// Each entry carries flavor weights (flv: psy, techno, peak) and SMART affinity
// (aff: energy, bright, rough, dense, perc, acid, sinister, organic).
window.AEIOU = window.AEIOU || {};

(function(){
const NEW = [
// =================================================================== COMET STREAMS
{ name: 'G_FCOMET', style: 'graphic', orient: true, energy: .65, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [.8, 1.0, 1.0], aff: [.65, .6, .2, .5, .6, .3, .3, .3], src: `
float f01_h(float k){ return hash21(vec2(u_gene * 911.7 + k * 1.618, k * 37.13 + u_gene * 17.3)); }
float f01_y(float x, float fi, float kind, float W){
  float y0 = (hash11(fi * 7.31 + 2.) - .5) * .8;
  float f = 1.5 + 3. * hash11(fi * 3.7);
  float ph = hash11(fi * 1.9) * 6.283 + u_seed * 3.;
  if(kind < 1.) return y0 * .95;
  if(kind < 2.) return y0 * .7 + .12 * sin(x * f + ph + u_time * .3);
  if(kind < 3.) return y0 * .7 + .1 * asin(.96 * sin(x * f * .8 + ph)) / 1.29;
  float xx = x / W; return -.46 + (.5 + .4 * hash11(fi * 5.1)) * (1. - xx * xx);
}
vec3 gen(vec2 p){
  float W = u_aspect * .5 + .1;
  float dirM = floor(f01_h(1.) * 4.), kind = floor(f01_h(2.) * 4.), head = floor(f01_h(3.) * 3.), tail = floor(f01_h(4.) * 3.);
  float N = 7. + floor(f01_h(5.) * 6.);
  float surge = step(.5, f01_h(6.));
  float L = (.45 + 1.1 * f01_h(7.)) * (1. + .4 * u_drop + .3 * u_build);
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float B = u_beatPos * .5;
  float T = mix(u_mtime * .35, (floor(B) + smoothstep(0., .55, fract(B))) * .8, surge);
  for(int i = 0; i < 13; i++){
    float fi = float(i);
    if(fi >= N) break;
    float dir = dirM < 1. ? 1. : dirM < 2. ? -1. : dirM < 3. ? (mod(fi, 2.) * 2. - 1.) : (hash11(fi * 9.1) < .5 ? -1. : 1.);
    float spd = .6 + .8 * hash11(fi * 4.3);
    float span = dirM > 2.5 ? W + L : 2. * W + L;
    float s = mod(T * spd + hash11(fi * 2.2) * span + u_seed, span);
    float xh = dirM > 2.5 ? dir * s : dir * (s - W);
    float u = (xh - p.x) * dir;
    float ci = fi / N * .6 + f01_h(8.);
    float y = f01_y(p.x, fi, kind, W);
    float dy = (f01_y(p.x + .01, fi, kind, W) - f01_y(p.x - .01, fi, kind, W)) * 50.;
    float d = abs(p.y - y) / sqrt(1. + dy * dy);
    col += pal(ci) * (1. - smoothstep(.001, .001 + px, d)) * (.03 + .35 * u_kick * bpulse(5.)) * step(-.08, u);
    if(u > -.08 && u < L){
      float tt = clamp(u / L, 0., 1.);
      float fade = (1. - tt) * (1. - tt) * step(0., u);
      float w = (.002 + .0025 * u_bass + .003 * u_kick) * (1. - tt * .7);
      float m;
      if(tail < 1.) m = 1. - smoothstep(w, w + px * 1.3, d);
      else if(tail < 2.) m = (1. - smoothstep(w, w + px * 1.3, d)) * smoothstep(-.25, .25, sin(u * 70. - fi));
      else { vec2 q = vec2((fract(u * 24.) - .5) / 24., d); float r = .006 * (1. - tt * .6) * (1. + .6 * u_hat * step(.6, hash11(floor(u * 24.) + fi * 13. + floor(u_time * 9.))));
        m = 1. - smoothstep(r, r + px * 1.3, length(q)); }
      col += pal(ci + tt * .35) * m * fade * (1.1 + .9 * u_kick);
      col += pal(ci) * exp(-d * 90.) * fade * .12;
    }
    // head
    float yh = f01_y(xh, fi, kind, W);
    vec2 q = p - vec2(xh, yh);
    if(dot(q, q) < .04){
      float dyh = (f01_y(xh + .01, fi, kind, W) - f01_y(xh - .01, fi, kind, W)) * 50.;
      vec2 fw = normalize(vec2(1., dyh)) * dir, nv = vec2(-fw.y, fw.x);
      float a = dot(q, fw), b = dot(q, nv);
      float sz = (1. + .5 * u_kick) * (1. + .3 * u_drop);
      float dh;
      if(head < 1.) dh = length(q) - .009 * sz;
      else if(head < 2.) dh = max(abs(a + abs(b) * 1.1 - .01) - .004, abs(b) - .03 * sz);
      else dh = abs(length(q) - .022 * sz) - .003;
      col += pal(ci + .1) * (1. - smoothstep(0., px * 1.3, dh)) * 1.6;
      col += pal(ci) * exp(-length(q) * 45.) * (.35 + .9 * u_kick);
    }
  }
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== WAVE TRAINS
{ name: 'G_FWAVETRAIN', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 2, 0, 0, 0, 0], fb: .25, zoom: 1.0,
  flv: [.7, 1.2, .8], aff: [.55, .55, .2, .6, .7, .3, .3, .3], src: `
float f02_h(float k){ return hash21(vec2(u_gene * 733.1 + k * 1.618, k * 41.7 + u_gene * 17.3)); }
float f02_car(float x, float wf){
  float s = sin(x);
  if(wf < 1.) return s;
  if(wf < 2.) return tanh(4. * s);
  if(wf < 3.) return atan(.85 * sin(x) / (1. - .85 * cos(x))) * 1.15;
  return exp(-pow(fract(x / 6.2832) - .5, 2.) * 60.) * 2. - .5;
}
float f02_wave(float x, float fi, float wf, float trav, float W){
  float B = u_beatPos * .5 + fi * .06 * trav;
  float env = 0.;
  for(int k = 0; k < 3; k++){
    float age = fract(B) + float(k);
    float c;
    if(trav < 1.) c = -W + age * W * .75;
    else if(trav < 2.) c = W - age * W * .75;
    else c = sign(x) * age * W * .5;
    float lx = x - c;
    env += exp(-lx * lx * 9.) * exp(-age * .55) * (1. + 1.4 * u_kick * step(float(k), .5));
  }
  return env * f02_car(x * 26. - u_mtime * 4. * (trav == 1. ? -1. : 1.), wf);
}
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float lay = floor(f02_h(1.) * 3.), wf = floor(f02_h(2.) * 4.), trav = floor(f02_h(3.) * 3.), rnd = floor(f02_h(4.) * 3.);
  float M = 6. + floor(f02_h(5.) * 9.);
  float cmap = step(.5, f02_h(6.));
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float A = (.035 + .03 * u_bass) * (1. + .5 * u_drop);
  for(int i = 0; i < 15; i++){
    float fi = float(i);
    if(fi >= M) break;
    float t = (fi + .5) / M;
    float base, amp, xs, dim = 1.;
    if(lay < 1.){ base = (t - .5) * .84; amp = A * 10. / M; xs = p.x; }
    else if(lay < 2.){ float z = 1. + fi * .45; base = .22 - .9 / z; amp = A * 1.6 / z; xs = p.x * z * .5; dim = 1.2 / sqrt(z); }
    else { float fan = .12 + .88 * (p.x / W * .5 + .5); base = (t - .5) * .9 * fan; amp = A * 11. / M * fan; xs = p.x; }
    float ci = cmap > .5 ? t * .6 : p.x * .15 + u_time * .02;
    if(rnd < 1.){
      float y = base + amp * f02_wave(xs, fi, wf, trav, W);
      float y2 = base + amp * f02_wave(xs + .004, fi, wf, trav, W);
      float sl = (y2 - y) / .004;
      float d = abs(p.y - y) / sqrt(1. + sl * sl);
      float w = .0018 + .0018 * u_kick;
      col += pal(ci) * ((1. - smoothstep(w, w + px * 1.3, d)) * 1.1 + exp(-d * 120.) * .15) * dim;
    } else if(rnd < 2.){
      float sp = .022;
      float xc = (floor(p.x / sp) + .5) * sp;
      float xsc = lay > .5 && lay < 1.5 ? xc * (1. + fi * .45) * .5 : xc;
      float y = base + amp * f02_wave(xsc, fi, wf, trav, W);
      float r = .0045 * dim * (1. + .7 * u_hat * step(.7, hash11(floor(p.x / sp) + fi * 31. + floor(u_time * 8.))));
      col += pal(ci) * (1. - smoothstep(r, r + px * 1.3, length(p - vec2(xc, y)))) * 1.2 * dim;
    } else {
      float y = base + amp * f02_wave(xs, fi, wf, trav, W);
      float lo = min(base, y), hi = max(base, y);
      float inside = smoothstep(lo - px, lo, p.y) * (1. - smoothstep(hi, hi + px, p.y));
      float st = 1. - smoothstep(.12, .12 + px * 65., abs(fract(p.x * 50.) - .5));
      col += pal(ci) * inside * st * .9 * dim;
      col += pal(ci + .1) * (1. - smoothstep(.0015, .0015 + px * 1.3, abs(p.y - y))) * dim;
    }
  }
  return col * (1. + .4 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== AURORA STRAND CURTAINS
{ name: 'G_FCURTAIN', style: 'psy', orient: true, energy: .4, cost: 1, prim: 1.1, sec: .9, xf: [9, 0, 2, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.1, .5, .8], aff: [.35, .6, .1, .6, .3, .3, .3, .8], src: `
float f03_h(float k){ return hash21(vec2(u_gene * 517.9 + k * 1.618, k * 29.3 + u_gene * 17.3)); }
vec3 gen(vec2 p){
  float nC = 1. + floor(f03_h(1.) * 3.);
  float sty = floor(f03_h(2.) * 3.);
  float trav = f03_h(3.) < .5 ? 1. : -1.;
  float grad = floor(f03_h(4.) * 3.);
  float refl = step(.6, f03_h(5.));
  float foldF = 1.5 + 3. * f03_h(6.);
  float NS = 70. + 90. * f03_h(7.);
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  vec2 q = p;
  float hor = -.36;
  float mir = 1.;
  if(refl > .5 && q.y < hor){ q.y = 2. * hor - q.y; mir = .35 * smoothstep(-.5, hor, p.y); }
  float t = u_mtime * .25 * trav;
  for(int c = 0; c < 3; c++){
    float fc = float(c);
    if(fc >= nC) break;
    float y0 = hor + .06 + fc * .09 + .04 * sin(q.x * .7 + t + fc * 2.);
    float H = (.36 + .2 * f03_h(10. + fc)) * (1. + .25 * u_bass);
    // fold: strands parametrised by s, displaced in x
    float k = foldF * (1. + .3 * fc);
    float fold = .17 * sin(q.x * k - t * 3. + fc * 1.7 + u_seed * 4.) + .05 * sin(q.x * k * 2.3 + t * 2.1);
    float dfold = .17 * k * cos(q.x * k - t * 3. + fc * 1.7 + u_seed * 4.) + .05 * k * 2.3 * cos(q.x * k * 2.3 + t * 2.1);
    float s = q.x + fold;
    float dens = clamp(1. / max(abs(1. + dfold), .15), .5, 3.);
    float yb = y0 + .07 * sin(s * 1.9 - t * 2.) + .03 * sin(s * 4.3 + t);
    float hh = H * (.55 + .45 * noise(vec2(s * 2. + fc * 7., t * .5)));
    float v = (q.y - yb) / hh;
    if(v < -.05 || v > 1.1) continue;
    float body = smoothstep(-.02, .03, v) * exp(-v * 2.6) * (1. - smoothstep(.8, 1.05, v));
    float beat = exp(-abs(v - fract(u_beatPos)) * 9.) * (.3 + u_kick);
    float g = grad < 1. ? v * .5 + fc * .2 : grad < 2. ? s * .12 + fc * .15 : .3 + fc * .25 - v * .3;
    float sn = s * NS / (1. + fc * .3);
    float dsn = abs(1. + dfold) * NS / (1. + fc * .3);
    float m;
    if(sty < 1.) m = 1. - smoothstep(.12, .12 + dsn * px * 1.2, abs(fract(sn) - .5));
    else if(sty < 2.){ vec2 cq = vec2((fract(sn) - .5) / dsn * 1.0, (fract(v * 18. - u_mtime * .5) - .5) * hh / 18.);
      m = 1. - smoothstep(.0035, .0035 + px * 1.3, length(cq)); m *= 1. + 2. * u_hat * step(.75, hash21(floor(vec2(sn, v * 18. - u_mtime * .5)) + floor(u_time * 8.))); }
    else m = .25 + .75 * (1. - smoothstep(.0, .002 * 1. + px, abs(q.y - yb))) / max(body, .05) * .2 + (1. - smoothstep(.1, .1 + dsn * px * 1.2, abs(fract(sn * .25) - .5))) * .5;
    col += pal(g) * m * body * dens * (.55 + beat) * mir;
    col += pal(g + .1) * (1. - smoothstep(.0012, .0012 + px * 1.5, abs(q.y - yb))) * .5 * dens * mir;
  }
  // sparse stars
  vec2 sp = p * 70.; vec2 id = floor(sp);
  float hs = hash21(id + 3.);
  col += pal(.6) * step(.985, hs) * (1. - smoothstep(.04, .14, length(fract(sp) - .5))) * smoothstep(-.1, .3, p.y) * (.3 + .7 * u_hat);
  return col * (1. + .6 * u_drop);
}`},
// =================================================================== WIREFRAME LAND (lines only)
{ name: 'G_FHORIZON', style: 'graphic', orient: true, energy: .55, cost: 2, prim: 1.2, sec: .7, xf: [9, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.7, 1.2, .9], aff: [.55, .5, .3, .6, .5, .3, .5, .3], src: `
float f04_h(float k){ return hash21(vec2(u_gene * 613.3 + k * 1.618, k * 23.9 + u_gene * 17.3)); }
float f04_land(vec2 w, vec2 rel, float ty){
  float h;
  if(ty < 1.) h = .2 * (sin(w.x * 1.1 + w.y * .6) * sin(w.y * .8 - w.x * .35) + 1.);
  else if(ty < 2.){ float n = noise(w * .7) * .65 + noise(w * 1.6 + 5.) * .35; float r = 1. - sqrt((n * 2. - 1.) * (n * 2. - 1.) + .02); h = .6 * r * r; }
  else if(ty < 3.) h = .04 * sin(w.y * 1.3) + .7 * smoothstep(.4, 3., abs(rel.x)) * (.55 + .45 * noise(w * .9));
  else { float r = length(rel - vec2(0., 3.5)); float ag = fract(u_beatPos); float rr = r - ag * 5.; h = .3 * exp(-rr * rr * 4.) * exp(-ag * 1.2) + .04 * sin(w.x * 2.) * sin(w.y * 1.7); }
  return h * (1. + .35 * u_bass);
}
vec3 gen(vec2 p){
  float ty = floor(f04_h(1.) * 4.), lm = floor(f04_h(2.) * 4.), trav = floor(f04_h(3.) * 3.), sky = floor(f04_h(4.) * 3.);
  float hor = .12;
  vec3 col = vec3(0.);
  float px = fwidth(p.y);
  vec2 q = p;
  float mirror = 1.;
  if(sky > 1.5 && q.y > hor){ q.y = 2. * hor - q.y; mirror = .5; }
  float T = u_mtime * .8;
  vec2 scroll = trav < 1. ? vec2(0., T) : trav < 2. ? vec2(T * .5, T * .15) : vec2(T * .35, T * .5);
  float dz = .3;
  float fz = fract(scroll.y / dz);
  float zb = floor(scroll.y / dz) * dz;
  float F = .5, camH = .75;
  float ymax = -9., yprev = -9., zprev = .3, zs = -1.;
  float lineAcc = 0., ci = 0.;
  for(int k = 0; k < 32; k++){
    float zk = .3 + (float(k) - fz) * dz;
    float zw = zb + float(k) * dz;
    float xw = q.x * zk / F;
    float yk = hor + (f04_land(vec2(xw + scroll.x, zw), vec2(xw, zk), ty) - camH) / zk * F;
    float fade = exp(-zk * .22) * smoothstep(.3, .9, zk);
    if(zs < 0. && yk >= q.y && yprev > -8.){
      float a = clamp((q.y - yprev) / max(yk - yprev, 1e-4), 0., 1.);
      zs = mix(zprev, zk, a);
    }
    float vis = step(ymax, yk + px * .5);
    float dl = abs(q.y - yk);
    float w = px * (.4 + 1.1 * fade) * (1. + .6 * u_kick);
    if(lm < 2.5){
      float mline = (1. - smoothstep(w, w + px, dl)) * vis * fade;
      if(lm != 1.){ if(mline > lineAcc) ci = zw * .06; lineAcc = max(lineAcc, mline); }
    } else {
      float xg = xw + scroll.x;
      vec2 dq = vec2((fract(xg * 2.) - .5) * .5 * F / zk, dl);
      float r = .0045 * (fade + .25) * (1. + 1.2 * u_hat * step(.7, hash21(vec2(floor(xg * 2.), zw * 7.) + floor(u_time * 6.))));
      float md = (1. - smoothstep(r, r + px, length(dq))) * vis * (fade + .2);
      if(md > lineAcc) ci = zw * .06;
      lineAcc = max(lineAcc, md);
    }
    ymax = max(ymax, yk);
    yprev = yk; zprev = zk;
  }
  float gridAcc = 0.;
  if(lm > .5 && lm < 2.5){
    float z = max(zs, .3);
    float xg = (q.x * z / F + scroll.x) * 2.;
    float g = abs(fract(xg) - .5) / max(fwidth(xg), 1e-4);
    gridAcc = (1. - smoothstep(.5, 1.5, g)) * exp(-z * .3) * smoothstep(.3, .9, z) * step(0., zs);
  }
  float pulse = .8 + .7 * u_kick;
  col += pal(ci + .04 * q.x) * lineAcc * 1.6 * pulse;
  col += pal(.5 + .06 * q.x) * gridAcc * .9 * pulse;
  col *= mirror;
  if(p.y > hor && sky < 1.){
    vec2 c = vec2(0., hor + .18);
    float r = length(p - c);
    for(int i = 0; i < 5; i++){ float rr = .05 + float(i) * .035 + .02 * u_kick * float(i == 0); col += pal(float(i) * .06) * (1. - smoothstep(.0015, .0015 + px, abs(r - rr))) * (.9 - float(i) * .12); }
  } else if(p.y > hor && sky < 2.){
    vec2 sp = p * 60. + vec2(u_mtime * .5, 0.); vec2 id = floor(sp);
    col += pal(.6) * step(.982, hash21(id)) * (1. - smoothstep(.05, .15, length(fract(sp) - .5))) * (.4 + u_hat);
  }
  return col * (1. + .25 * u_drop);
}`},
// =================================================================== SIDE-WINDOW HYPERSPACE
{ name: 'G_FSIDEWARP', style: 'graphic', orient: true, energy: .85, cost: 1, prim: 1.0, sec: 1.1, xf: [9, 0, 1, 0, 0, 0, 0], fb: .5, zoom: 1.0,
  flv: [.8, .9, 1.4], aff: [.85, .7, .3, .7, .6, .3, .3, .2], src: `
float f05_h(float k){ return hash21(vec2(u_gene * 389.3 + k * 1.618, k * 53.1 + u_gene * 17.3)); }
vec3 gen(vec2 p){
  float W = u_aspect * .5 + .1;
  float dirM = floor(f05_h(1.) * 4.), el = floor(f05_h(2.) * 4.), vd = floor(f05_h(3.) * 3.), cm = floor(f05_h(4.) * 3.);
  float dens = .7 + .7 * f05_h(5.);
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  vec2 q = p;
  if(dirM > 1.5) q.x = abs(p.x);
  float trv = (dirM < 1. || dirM > 2.5 && dirM < 3.5 && false) ? 1. : (dirM < 2. ? -1. : (dirM < 3. ? 1. : -1.));
  if(dirM < 1.) trv = 1.;
  if(vd > 1.5) q.y -= .08 * sin(q.x * 2.2 + u_seed * 3.) + .04 * sin(q.x * 4.7 - u_time * .4);
  float stretch = 1. + .8 * u_kick + 1.5 * u_build + 1.5 * u_drop;
  for(int j = 0; j < 5; j++){
    float fj = float(j);
    float z = 1. + fj * .8;
    float rows = (5. + fj * 3.) * dens;
    float spd = 2.4 / z;
    float yy = q.y * rows + fj * 3.7;
    float id = floor(yy);
    float fy = fract(yy) - .5;
    float h1 = hash11(id * 1.37 + fj * 17.1), h2 = hash11(id * 3.1 + fj * 7.7), h3 = hash11(id * 5.9 + fj * 2.3);
    float keep = step(.25, h2);
    if(vd > .5 && vd < 1.5) keep *= step(.1, sin((id / rows) * 11. + fj * .7));
    float len = (.18 + .7 / z) * stretch * (.6 + .8 * h3);
    float span = (dirM > 1.5 ? W : 2. * W) + len + .3;
    float s = mod(h1 * span + u_mtime * spd * (.7 + .6 * h2) + u_seed, span);
    float xs = dirM > 1.5 ? (trv > 0. ? s : W + len - s) : (trv > 0. ? -W + s : W - s);
    float u = (xs - q.x) * trv;
    float yo = (h3 - .5) * .5 / rows;
    float dy = abs(fy / rows - yo);
    float th = (.0012 + .0028 / z) * (1. + .6 * u_bass);
    float a = clamp(u / len, 0., 1.);
    float on = step(0., u) * (1. - step(len, u)) * keep;
    float m;
    if(el < 1.) m = 1. - smoothstep(th, th + px, dy);
    else if(el < 2.) m = (1. - smoothstep(th, th + px, dy)) * smoothstep(-.3, .3, sin(u * 90. / z));
    else if(el < 3.){ float sp = .035 / z; vec2 dq = vec2((fract(u / sp) - .5) * sp, dy); m = 1. - smoothstep(th * 1.6, th * 1.6 + px, length(dq)); }
    else m = (1. - smoothstep(th * .6, th * .6 + px, abs(dy - .0035 / z - th))) ;
    float ci = cm < 1. ? fj * .13 : cm < 2. ? q.y * .6 + .5 : h2 * .6;
    float bri = (1. - a) * (1. - a * .5) * on * (1.6 / sqrt(z));
    col += pal(ci + a * .15) * m * bri;
    vec2 hq = vec2(u * .5, dy);
    col += mix(pal(ci), vec3(1.), .3) * exp(-length(hq) * 260. * z) * keep * (.8 + 1.2 * u_kick) / z;
  }
  return col * (1. + .4 * u_drop) * (1. - .35 * u_calm);
}`},
// =================================================================== SINE-RIBBON BRAIDS
{ name: 'G_FBRAID', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 2, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.0, .9, .8], aff: [.5, .6, .2, .5, .5, .3, .3, .6], src: `
float f06_h(float k){ return hash21(vec2(u_gene * 271.7 + k * 1.618, k * 61.3 + u_gene * 17.3)); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float N = 2. + floor(f06_h(1.) * 4.);
  float sty = floor(f06_h(2.) * 4.);
  float trav = f06_h(3.) < .5 ? 1. : -1.;
  float lay = floor(f06_h(4.) * 3.);
  float om = 3. + 5. * f06_h(5.);
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float nb = lay < 2. ? 1. : 2.;
  for(int b = 0; b < 2; b++){
    float fb = float(b);
    if(fb >= nb) break;
    float cy = nb > 1. ? (fb - .5) * .5 : 0.;
    float meander = lay > .5 && lay < 1.5 ? .16 * sin(p.x * 1.3 - u_mtime * .4 * trav + u_seed * 2.) : 0.;
    float x = p.x;
    float env = (.72 + .28 * sin(x * .9 - u_mtime * .7 * trav)) * (.13 + .04 * u_bass) * (nb > 1. ? .6 : 1.);
    float ph0 = x * om - u_mtime * 2.2 * trav + fb * 1.3;
    float cov[5]; float zz[5]; float cc[5];
    for(int k = 0; k < 5; k++){
      float fk = float(k);
      cov[k] = 0.; zz[k] = -9.; cc[k] = 0.;
      if(fk >= N) continue;
      float ph = ph0 + fk * 6.2832 / N;
      float y = cy + meander + env * sin(ph);
      float sl = env * om * cos(ph);
      float d = abs(p.y - y) / sqrt(1. + sl * sl);
      float z = cos(ph);
      float wd = (.01 + .006 * z) * (1. + .5 * u_kick) * (nb > 1. ? .8 : 1.);
      float m;
      if(sty < 1.) m = (1. - smoothstep(wd * .35, wd * .35 + px, d)) + .4 * exp(-d * 140.);
      else if(sty < 2.){ float w2 = wd * (1.2 + .8 * abs(sin(ph * .5 + x * 2.))); m = (1. - smoothstep(.0012, .0012 + px, abs(d - w2))) + (1. - smoothstep(w2, w2 + px, d)) * .25; }
      else if(sty < 2.99){ float sp = 6.2832 / 3.; float pp = (fract(ph / sp) - .5) * sp / om; vec2 bq = vec2(pp, d); float r = wd * .9 * (1. + u_hat * step(.7, hash11(floor(ph / sp) + fk * 9. + floor(u_time * 8.)))); m = (1. - smoothstep(r, r + px, length(bq))) * 1.2; }
      else { float w2 = wd * 1.6 * abs(cos(ph * .5 - u_mtime)); m = (1. - smoothstep(w2, w2 + px, d)) * (.5 + .5 * smoothstep(-.3, .3, sin(ph * 6.))) + (1. - smoothstep(.001, .001 + px, abs(d - w2))) ; }
      cov[k] = clamp(m, 0., 1.5);
      zz[k] = z;
      cc[k] = fk / N * .7 + fb * .3 + f06_h(6.);
    }
    for(int k = 0; k < 5; k++){
      if(cov[k] <= 0.) continue;
      float occ = 1.;
      for(int j = 0; j < 5; j++) if(j != k && zz[j] > zz[k]) occ *= 1. - clamp(cov[j], 0., 1.) * .95;
      col += pal(cc[k]) * cov[k] * occ * (.65 + .45 * zz[k]) * 1.1;
    }
  }
  return col * (1. + .5 * u_drop);
}`},
// =================================================================== DOPPLER WAKES
{ name: 'G_FDOPPLER', style: 'graphic', orient: true, energy: .6, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.9, 1.1, 1.0], aff: [.6, .5, .2, .5, .8, .3, .4, .4], src: `
float f07_h(float k){ return hash21(vec2(u_gene * 157.9 + k * 1.618, k * 71.3 + u_gene * 17.3)); }
vec2 f07_pos(float tb, float fe, float path, float v, float W){
  float A = W * .85;
  float ph = tb * v / A + hash11(fe * 5.3) * 6.2832 + u_seed * .2;
  float x = A * sin(ph);
  float y0 = (fe - 1.) * .25;
  if(path < 1.) return vec2(x, y0 * .9);
  if(path < 2.) return vec2(x, y0 * .6 + .14 * sin(tb * .45 + fe * 2.));
  if(path < 3.){ float a = tb * v * 1.2 + fe * 2.1; return vec2((fe - 1.) * 1.05 + .5 * cos(a), .25 * sin(a)); }
  return vec2(x, y0 * .6 + .12 * asin(.95 * sin(tb * .7 + fe)) / 1.25);
}
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float mach = floor(f07_h(1.) * 3.);
  float path = floor(f07_h(2.) * 4.);
  float NE = 1. + floor(f07_h(3.) * 3.);
  float sty = floor(f07_h(4.) * 3.);
  float rate = f07_h(5.) < .4 ? .5 : f07_h(5.) < .8 ? 1. : 2.;
  float c = .22;
  float v = c * (mach < 1. ? .55 : mach < 2. ? 1. : 1.7);
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float B = u_beatPos / rate;
  for(int e = 0; e < 3; e++){
    float fe = float(e);
    if(fe >= NE) break;
    float ce = fe / NE * .6 + f07_h(6.);
    for(int j = 0; j < 12; j++){
      float tau = floor(B) - float(j);
      float age = (B - tau) * rate;
      vec2 cpos = f07_pos(tau * rate, fe, path, v, W);
      float R = c * age;
      float d = abs(length(p - cpos) - R);
      float w = .0024 + .003 * exp(-age * 2.) * (1. + 2. * u_kick);
      float m;
      if(sty < 1.) m = 1. - smoothstep(w, w + px, d);
      else if(sty < 2.){ float a = atan(p.y - cpos.y, p.x - cpos.x); m = (1. - smoothstep(w, w + px, d)) * smoothstep(-.2, .2, sin(a * R * 90.)); }
      else m = (1. - smoothstep(w, w + px, d)) + (1. - smoothstep(w * .6, w * .6 + px, abs(d - .012)));
      float fade = 1.4 * exp(-age * .2) * (j == 0 ? 1. + 1.5 * u_kick : 1.);
      col += pal(ce + age * .04) * m * fade;
    }
    vec2 ep = f07_pos(u_beatPos, fe, path, v, W);
    float de = length(p - ep);
    col += pal(ce + .15) * ((1. - smoothstep(.007, .007 + px, de)) * 1.5 + exp(-de * 30.) * (.3 + .8 * u_kick));
  }
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== POTENTIAL FLOW STREAMLINES
{ name: 'G_FSTREAM', style: 'graphic', orient: true, energy: .45, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.0, .9, .7], aff: [.45, .5, .1, .7, .4, .3, .3, .7], src: `
float f08_h(float k){ return hash21(vec2(u_gene * 433.7 + k * 1.618, k * 19.9 + u_gene * 17.3)); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float dir = f08_h(1.) < .5 ? 1. : -1.;
  float lay = floor(f08_h(2.) * 4.);
  float sty = floor(f08_h(3.) * 3.);
  float dpsi = .03 + .025 * f08_h(4.);
  float obsS = floor(f08_h(5.) * 3.);
  float px = fwidth(p.y);
  vec2 q = p; q.x *= dir;
  float psi = q.y, phi = q.x;
  float minr = 9., minR = 0.;
  float NO = lay < 1. ? 1. : lay < 2. ? 3. : lay < 3. ? 5. : 4.;
  for(int k = 0; k < 5; k++){
    float fk = float(k);
    if(fk >= NO) break;
    vec2 c; float R;
    if(lay < 1.){ c = vec2(.15 * sin(u_mtime * .1), 0.); R = .2; }
    else if(lay < 2.){ c = vec2((fk - 1.) * 1.1, (fk - 1.) * .08 * sin(u_mtime * .2)); R = .12; }
    else if(lay < 3.){ c = vec2((fk - 2.) * .68 + .1 * sin(fk * 4.), (hash11(fk * 3.7) - .5) * .5); R = .05 + .04 * hash11(fk * 1.3); }
    else { c = vec2((fk - 1.5) * .85, mod(fk, 2.) < 1. ? .14 : -.14); R = .08; }
    R *= 1. + .18 * u_bass + .1 * u_kick;
    vec2 d = q - c;
    float r2 = max(dot(d, d), 1e-4);
    float k2 = R * R / r2;
    psi -= d.y * k2;
    phi += d.x * k2;
    float r = sqrt(r2);
    if(r / R < minr){ minr = r / R; minR = R; }
    if(lay > 2.5){ float g = (mod(fk, 2.) < 1. ? 1. : -1.) * .02; psi += g * log(r2) ; }
  }
  float inside = smoothstep(.98, 1.02, minr);
  float sl = psi / dpsi;
  float fw = max(fwidth(sl), 1e-4);
  float ln = 1. - smoothstep(.06, .06 + fw * 1.3, abs(fract(sl) - .5) - .38);
  ln = 1. - smoothstep(0., fw * 1.3, abs(fract(sl + .5) - .5) - fw * .4);
  float idl = floor(sl + .5);
  float T = u_mtime * .5;
  float along = phi * 2.5 - T * 2. + hash11(idl * 3.1) * 7.;
  vec3 col = vec3(0.);
  float ci = idl * .018 + f08_h(6.) + .2 * step(.5, fract(idl * .5));
  if(sty < 1.){
    float pulse = pow(.5 + .5 * sin(along * 1.3), 6.);
    col += pal(ci) * ln * (.18 + 1.2 * pulse * (.7 + .6 * u_kick));
  } else if(sty < 2.){
    float da = fract(along * 1.5);
    col += pal(ci + da * .2) * ln * smoothstep(.0, .03, da) * max(1. - da / .35, 0.) * 1.6 + pal(ci) * ln * .08;
  } else {
    float af = along * 2.;
    float fa = max(fwidth(af), 1e-4);
    vec2 bq = vec2((fract(af) - .5) / fa, (fract(sl + .5) - .5) / fw);
    float bead = 1. - smoothstep(1.6, 2.6, length(bq));
    col += pal(ci) * bead * 1.3 * (1. + u_hat * step(.7, hash21(vec2(floor(af), idl) + floor(u_time * 8.))));
    col += pal(ci) * ln * .12;
  }
  col *= inside;
  if(obsS < 1.) col += pal(.5) * (1. - smoothstep(0., fwidth(minr) * 1.5, abs(minr - 1.) - .015)) * (.7 + .8 * u_kick);
  else if(obsS < 2.) col += pal(.0) * exp(-max(minr - 1., 0.) * minR * 40.) * (.5 + 1.2 * u_kick) * inside;
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== SNAKE CHASES
{ name: 'G_FSNAKE', style: 'graphic', orient: true, energy: .6, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [.8, 1.1, .9], aff: [.6, .6, .2, .4, .7, .4, .4, .5], src: `
float f09_h(float k){ return hash21(vec2(u_gene * 829.1 + k * 1.618, k * 17.7 + u_gene * 17.3)); }
vec2 f09_path(float s, float fi, float pth, float lane, float dir, float W){
  float span = 2. * W + .8;
  float om = 5.5 + 4. * hash11(fi * 4.1 + 1.);
  float xs = s, y = lane;
  if(pth < 1.) y += .1 * sin(s * om);
  else if(pth < 2.){ xs += .04 * sin(s * om * 2.); y += .1 * sin(s * om); }
  else if(pth < 3.){ xs += .07 * cos(s * om * .8); y += .07 * sin(s * om * .8); }
  else y += .11 * asin(.85 * sin(s * om)) / 1.02;
  float x = (mod(xs + W + .4, span) - W - .4) * dir;
  return vec2(x, y);
}
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float NS = 2. + floor(f09_h(1.) * 3.);
  float seg = floor(f09_h(2.) * 4.);
  float pth = floor(f09_h(3.) * 4.);
  float stp = step(.5, f09_h(4.));
  float chase = step(.6, f09_h(5.));
  float dirM = floor(f09_h(6.) * 3.);
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float B = u_beatPos;
  float T = mix(u_mtime * .5, (floor(B) + smoothstep(0., .45, fract(B))) * .4, stp);
  for(int k = 0; k < 4; k++){
    float fk = float(k);
    if(fk >= NS) break;
    float dir = dirM < 1. ? 1. : dirM < 2. ? -1. : (mod(fk, 2.) * 2. - 1.);
    if(chase > .5) dir = dirM < 1.5 ? dir : 1.;
    float lane = chase > .5 ? 0. : (NS > 1. ? (fk / (NS - 1.) - .5) * .62 : 0.);
    float fi = chase > .5 ? 0. : fk;
    float sh = T * (1. + .15 * fk * (1. - chase)) + (chase > .5 ? fk * (2. * W + .8) / NS : hash11(fk * 3.3) * 3.) + u_seed * .2;
    float ci = fk / NS * .5 + f09_h(7.);
    float gap = .036;
    for(int j = 0; j < 30; j++){
      float fj = float(j);
      float s = sh - fj * gap;
      vec2 c = f09_path(s, fi, pth, lane, dir, W);
      vec2 q = p - c;
      if(abs(q.x) > .08 || abs(q.y) > .08) continue;
      float tj = fj / 30.;
      float r = (.03 - .017 * tj) * (1. + .35 * u_bass + .4 * u_kick * exp(-fj * .3));
      float d;
      if(seg < 1.) d = length(q) - r;
      else if(seg < 2.) d = abs(length(q) - r) - .0035;
      else if(seg < 3.){ vec2 c2 = f09_path(s - gap, fi, pth, lane, dir, W); vec2 ba = c2 - c; float h = clamp(dot(q, ba) / dot(ba, ba), 0., 1.); if(length(ba) > .2) h = 0.; d = length(q - ba * h) - r * .75; }
      else { vec2 c2 = f09_path(s - .004, fi, pth, lane, dir, W); vec2 t = normalize(c - c2); vec2 lq = vec2(dot(q, t), dot(q, vec2(-t.y, t.x))); d = (abs(lq.x) * .8 + abs(lq.y)) - r; d = abs(d) - .003; }
      float m = 1. - smoothstep(0., px * 1.3, d);
      float hl = j == 0 ? 1.6 + 1.5 * u_kick : 1.;
      float sp = 1. + 1.5 * u_hat * step(.8, hash11(fj + fk * 31. + floor(u_time * 10.)));
      col = max(col, pal(ci + tj * .4) * m * (1. - tj * .55) * hl * sp);
      col += pal(ci) * exp(-max(d, 0.) * 120.) * .05 * (1. - tj);
    }
  }
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== SCANNING SWEEPS
{ name: 'G_FSWEEP', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.6, 1.3, .8], aff: [.5, .5, .3, .5, .6, .3, .6, .2], src: `
float f10_h(float k){ return hash21(vec2(u_gene * 557.3 + k * 1.618, k * 47.1 + u_gene * 17.3)); }
float f10_content(vec2 p, float ct, float px){
  if(ct < 1.){ vec2 g = p * 22.; vec2 f = fract(g) - .5; float h = hash21(floor(g)); return (1. - smoothstep(.06, .06 + px * 22., length(f) - .04 * h)) * (.4 + .6 * h); }
  if(ct < 2.){ float y = p.y * 30.; float id = floor(y); float hy = (fract(y) - .5) / 30.; float bump = .5 * noise(vec2(p.x * 3., id * 1.7)) * smoothstep(.0, .6, noise(vec2(p.x * 1.3, id))); float d = abs(hy + bump / 30. * 1.4); return 1. - smoothstep(.0011, .0011 + px, d); }
  if(ct < 3.){ float n = fbm(p * 1.6 + 3.) * 9.; float fw = max(fwidth(n), 1e-4); return 1. - smoothstep(.0, fw * 1.3, .5 - abs(fract(n) - .5) - fw * .7); }
  vec2 g = p * 14.; vec2 id = floor(g); vec2 o = hash22(id) - .5; vec2 dv = (fract(g) - .5 - o * .6) / 14.; float d = length(dv);
  float hs = hash21(id + 7.);
  float cr = (1. - smoothstep(.0008, .0008 + px, min(abs(dv.x), abs(dv.y)))) * (1. - smoothstep(.006, .014, d)) * step(.75, hs);
  return ((1. - smoothstep(.003, .003 + px, d - .002 * hs)) + exp(-d * 200.) * .5 + cr) * step(.2, hs);
}
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float sw = floor(f10_h(1.) * 4.), ct = floor(f10_h(2.) * 4.);
  float decay = 1.5 + 5. * f10_h(3.);
  float cmode = step(.5, f10_h(4.));
  float px = fwidth(p.y);
  float B = u_beatPos;
  float age = 9., line = 0.;
  float cont = f10_content(p, ct, px);
  if(sw < 1.){
    float ph = B / 4.; float tri = abs(fract(ph) - .5) * 2.; float e = tri * tri * (3. - 2. * tri);
    float xs = (e * 2. - 1.) * W * 1.02; float dir = fract(ph) < .5 ? -1. : 1.;
    float dd = (xs - p.x) * dir; age = dd >= 0. ? dd : 9.; line = exp(-abs(p.x - xs) * 250.);
  } else if(sw < 2.){
    for(int i = 0; i < 3; i++){ float xs = mod(B * .35 + float(i) * (2. * W + .3) / 3., 2. * W + .3) - W - .15; float dd = xs - p.x; if(dd >= 0.) age = min(age, dd); line += exp(-abs(dd) * 250.); }
  } else if(sw < 3.){
    for(int i = 0; i < 3; i++){ vec2 c = vec2((float(i) - 1.) * W * .66, 0.); vec2 q = p - c; float sg = mod(float(i), 2.) * 2. - 1.; float a = atan(q.y, q.x) / 6.2832; float ang = fract(B * .25 * sg + float(i) * .3);
      float da = fract((ang - a) * sg); float rad = length(q); if(rad < W * .36){ age = min(age, da * 2.); line += exp(-da * rad * 300.) + exp(-(1. - da) * rad * 900.); } }
  } else {
    float ph = fract(B / 2.); float R = ph * (W + .3); float r = length(p); float dd = R - r; age = dd >= 0. ? dd : 9.; line = exp(-abs(dd) * 220.);
  }
  float glow = exp(-age * decay);
  vec3 cc = cmode > .5 ? pal(.5 + p.x * .12) : pal(.6 - age * .3);
  vec3 col = cc * cont * glow * (1.8 + .8 * u_kick);
  col += cc * cont * .07;
  col += pal(.0) * line * (.9 + .8 * u_kick + .5 * u_snare);
  col += vec3(1.) * line * line * .3 * u_drop;
  return col * (1. + .4 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== SPIRAL GALAXIES ADRIFT
{ name: 'G_FGALAXY', style: 'psy', orient: true, energy: .45, cost: 1, prim: 1.1, sec: .9, xf: [9, 0, 1, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [1.2, .6, 1.0], aff: [.45, .6, .1, .7, .3, .4, .4, .6], src: `
float f11_h(float k){ return hash21(vec2(u_gene * 641.9 + k * 1.618, k * 13.3 + u_gene * 17.3)); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float lay = floor(f11_h(1.) * 4.);
  float arms = 2. + floor(f11_h(2.) * 4.);
  float pitch = .25 + .45 * f11_h(3.);
  float rend = floor(f11_h(4.) * 3.);
  float tiltG = f11_h(5.);
  vec3 col = vec3(0.);
  float NG = lay < 1. ? 1. : lay < 2. ? 2. : lay < 3. ? 4. : 5.;
  for(int g = 0; g < 5; g++){
    float fg = float(g);
    if(fg >= NG) break;
    vec2 c; float S;
    float drift = u_mtime * .03;
    if(lay < 1.){ c = vec2(.35 * sin(drift * 3.), 0.); S = .62; }
    else if(lay < 2.){ float a = drift * 2. + fg * 3.1416; c = vec2(cos(a) * .75, sin(a) * .12); S = .45; }
    else if(lay < 3.){ float span = 2. * W + 1.; c = vec2(mod(fg * span / 4. + drift * 4., span) - W - .5, .07 * sin(fg * 2.)); S = .4 - .04 * fg; }
    else { float span = 2. * W + .6; c = vec2(mod(fg * span / 5. + drift * 3., span) - W - .3, (hash11(fg * 3.) - .5) * .5); S = .17 + .1 * hash11(fg * 7.); }
    S *= 1. + .06 * u_bass;
    vec2 q = p - c;
    float tilt = .35 + .55 * fract(tiltG + fg * .37);
    float ta = (hash11(fg + 4.) - .5) * 1.2;
    q = rot(ta) * q; q.y /= tilt;
    float r = length(q) / S;
    float a = atan(q.y, q.x);
    float spin = u_mtime * .15 * (mod(fg, 2.) < 1. ? 1. : -1.);
    float lr = log(max(r, .02));
    float ph = (a - spin) * arms / 6.2832 - lr / pitch * arms / 6.2832;
    float armd = abs(fract(ph) - .5);
    float env = smoothstep(1.2, .3, r) * smoothstep(.0, .12, r);
    float ci = fg * .21 + r * .35 + f11_h(6.);
    float m;
    vec2 g2 = vec2(ph * 9., lr * 9.);
    float fwg = fwidth(g2.y);
    float fw = max(fwidth(ph), 1e-4);
    if(rend < 1.){
      vec2 id = floor(g2), f = fract(g2) - .5;
      vec2 o = (hash22(id + fg * 13.) - .5) * .6;
      float h = hash21(id + fg * 7.);
      float rs = .1 + .2 * h;
      m = (1. - smoothstep(rs, rs + fwg * 1.5, length(f - o))) * step(armd, .12 + .2 * h) * step(.25, h);
      m *= 1. + 1.5 * u_hat * step(.85, hash21(id + floor(u_time * 8.)));
    } else if(rend < 2.){
      m = (1. - smoothstep(.0, fw * 1.5, armd - .015));
      m += (1. - smoothstep(.0, fw * 1.5, abs(armd - .1) - .006)) * .5;
    } else {
      float dash = smoothstep(-.2, .2, sin(lr * 40. - u_mtime * 2.));
      m = (1. - smoothstep(.0, fw * 1.5, armd - .025)) * dash;
    }
    col += pal(ci) * m * env * 1.8;
    col += pal(ci + .3) * exp(-r * 9.) * (.5 + 1.2 * u_kick) * (S / .5 + .4);
  }
  vec2 sp = p * 55.; vec2 id = floor(sp);
  col += pal(.6) * step(.987, hash21(id)) * (1. - smoothstep(.05, .14, length(fract(sp) - .5))) * (.25 + .6 * u_hat);
  return col * (1. + .5 * u_drop) * (1. - .2 * u_calm);
}`},
// =================================================================== SNAKING PORTAL GATES
{ name: 'G_FGATES', style: 'graphic', orient: true, energy: .75, cost: 1, prim: 1.0, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .5, zoom: 1.01,
  flv: [.9, 1.0, 1.3], aff: [.75, .6, .3, .5, .6, .3, .4, .2], src: `
float f12_h(float k){ return hash21(vec2(u_gene * 373.9 + k * 1.618, k * 59.3 + u_gene * 17.3)); }
vec2 f12_path(float z, float pth){
  if(pth < 1.) return vec2(.0);
  if(pth < 2.) return vec2(4. * sin(z * .2), .35 * sin(z * .17));
  return vec2(1.8 * cos(z * .45), .5 * sin(z * .45));
}
float f12_shape(vec2 q, float sh){
  if(sh < 1.) return length(q);
  if(sh < 2.){ vec2 a = abs(q); return pow(pow(a.x, 4.) + pow(a.y, 4.), .25); }
  if(sh < 3.){ float a = atan(q.y, q.x); float k = cos(3.1416 / 6.) / cos(mod(a, 1.0472) - .5236); return length(q) / mix(1., k, .85); }
  return length(q * vec2(.55, 1.));
}
vec3 gen(vec2 p){
  float sh = floor(f12_h(1.) * 4.), sty = floor(f12_h(2.) * 3.), pth = floor(f12_h(3.) * 3.);
  float gap = 1.2 + 1.6 * f12_h(4.);
  float twist = (f12_h(5.) - .5) * 1.2;
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float zc = u_mtime * 2.2;
  vec2 cam = f12_path(zc, pth);
  float n0 = floor(zc / gap);
  for(int i = 1; i < 15; i++){
    float zi = (n0 + float(i)) * gap;
    float dz = zi - zc;
    if(dz < .25) continue;
    vec2 c = (f12_path(zi, pth) - cam) / dz * .9;
    float R = 1. / dz * .9 * (1. + .08 * u_bass);
    vec2 q = rot(twist * zi) * (p - c);
    float d0 = f12_shape(q / R * vec2(.7, 1.), sh) - 1.;
    float d = abs(d0) * R;
    float fade = smoothstep(14. * gap / 2., 0., dz) * smoothstep(.25, 1., dz);
    float w = (.004 + .006 / dz) * (1. + .6 * u_kick);
    float m;
    if(sty < 1.) m = 1. - smoothstep(w, w + px, d);
    else if(sty < 2.){ float a = atan(q.y, q.x); m = (1. - smoothstep(w, w + px, d)) * smoothstep(-.3, .3, sin(a * 24. + zi)); }
    else m = (1. - smoothstep(w * .5, w * .5 + px, abs(d0 * R + .012 / dz))) + (1. - smoothstep(w * .5, w * .5 + px, abs(d0 * R - .012 / dz)));
    float ci = zi * .07 + f12_h(6.);
    col += pal(ci) * m * fade * 1.3;
    col += pal(ci) * exp(-d * 60. * dz) * fade * .08;
  }
  float vp = length(p - (f12_path(zc + 30., pth) - cam) / 30.);
  col += pal(.5) * exp(-vp * 25.) * (.2 + .6 * u_kick);
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== MIGRATING FORMATIONS
{ name: 'G_FMIGRATE', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [.9, 1.0, .8], aff: [.5, .5, .2, .5, .5, .3, .3, .7], src: `
float f13_h(float k){ return hash21(vec2(u_gene * 997.3 + k * 1.618, k * 11.9 + u_gene * 17.3)); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float NF = 2. + floor(f13_h(1.) * 3.);
  float form = floor(f13_h(2.) * 4.);
  float el = floor(f13_h(3.) * 3.);
  float dirM = floor(f13_h(4.) * 3.);
  float NM = 7. + floor(f13_h(5.) * 9.);
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float flap = sin(u_beatPos * 3.1416);
  for(int f = 0; f < 4; f++){
    float ff = float(f);
    if(ff >= NF) break;
    float dir = dirM < 1. ? 1. : dirM < 2. ? -1. : (mod(ff, 2.) * 2. - 1.);
    float span = 2. * W + 1.;
    float spd = .16 + .08 * hash11(ff * 2.7);
    float xc = (mod(u_mtime * spd + hash11(ff * 5.1) * span + u_seed * .1, span) - W - .5) * dir;
    float yc = (NF > 1. ? (ff / (NF - 1.) - .5) * .55 : 0.) + .08 * sin(u_mtime * .3 + ff * 2.);
    if(abs(p.x - xc) > 1.3) continue;
    float ci = ff * .23 + f13_h(6.);
    for(int m = 0; m < 16; m++){
      float fm = float(m);
      if(fm >= NM) break;
      vec2 o;
      float side = mod(fm, 2.) * 2. - 1.;
      float rk = floor((fm + 1.) * .5);
      if(form < 1.) o = vec2(-rk * .085, side * rk * .05);
      else if(form < 2.) o = vec2(-rk * .035 * (1. + .2 * sin(fm)), side * rk * .05);
      else if(form < 3.) o = vec2(-fm * .09, .05 * sin(fm * .9 + u_mtime * 1.5));
      else { vec2 hv = hash22(vec2(fm, ff)) - .5; o = hv * vec2(.9, .3) + .03 * vec2(sin(u_mtime * .7 + fm * 2.), cos(u_mtime * .9 + fm)); }
      o.x *= dir;
      vec2 q = p - vec2(xc, yc) - o;
      if(q.x * dir > .04 || q.x * dir < -.5 || abs(q.y) > .05) continue;
      q.x *= dir;
      col += pal(ci + .1) * exp(-abs(q.y) * 700.) * step(q.x, 0.) * exp(-max(-q.x, 0.) * 9.) * .35;
      float fl = flap * (.5 + .5 * hash11(fm * 3.)) + .3 * u_kick;
      float sz = .026 * (1. + .25 * u_bass);
      float d;
      if(el < 1.){ vec2 a = vec2(q.x, abs(q.y)); float k = .9 - .5 * fl; d = abs(a.x + a.y * k) / sqrt(1. + k * k); d = max(d, a.y - sz); d -= .0035; }
      else if(el < 2.){ d = length(q) - .009; float tr = max(-q.x, 0.); col += pal(ci + .2) * exp(-abs(q.y) * 900.) * step(q.x, 0.) * exp(-tr * 40.) * .6; }
      else { vec2 a = vec2(q.x, abs(q.y)); d = max(a.x * .6 + a.y - sz * (.7 + .3 * fl), -a.x - sz * .4); d = abs(d) - .002; }
      float hm = 1. + 1.5 * u_hat * step(.8, hash11(fm + ff * 17. + floor(u_time * 8.)));
      col += pal(ci + fm * .02) * (1. - smoothstep(0., px * 1.3, d)) * 1.3 * hm;
    }
  }
  return col * (1. + .5 * u_drop) * (1. - .2 * u_calm);
}`},
// =================================================================== SLINKY RING TUBES
{ name: 'G_FSLINKY', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.9, 1.0, .9], aff: [.55, .6, .2, .6, .6, .3, .3, .4], src: `
float f14_h(float k){ return hash21(vec2(u_gene * 263.3 + k * 1.618, k * 83.9 + u_gene * 17.3)); }
vec2 f14_axis(float s, float pth, float W){
  if(pth < 1.) return vec2(s, 0.);
  if(pth < 2.) return vec2(s, .14 * sin(s * 2.1 + u_seed));
  if(pth < 3.) return vec2(s, -.25 + .5 * (1. - s * s / (W * W)) * .9);
  return vec2(s + .05 * sin(s * 7.), .18 * sin(s * 3.5 + u_seed) * cos(s * .7));
}
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float pth = floor(f14_h(1.) * 4.), shp = floor(f14_h(2.) * 3.), sty = floor(f14_h(3.) * 3.);
  float gap = .06 + .055 * f14_h(4.);
  float yaw = .2 + .5 * f14_h(5.);
  float trav = f14_h(6.) < .5 ? 1. : -1.;
  float comp = step(.4, f14_h(7.));
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float R = .14 * (1. + .15 * u_bass);
  float flow = u_mtime * .25 * trav;
  float i0 = floor((p.x - flow) / gap);
  for(int j = -4; j <= 4; j++){
    float fi = i0 + float(j);
    float s = fi * gap + flow;
    s += comp * gap * .45 * sin(fi * .35 - u_beatPos * 1.5708 * trav);
    vec2 c = f14_axis(s, pth, W);
    vec2 c2 = f14_axis(s + .01, pth, W);
    vec2 t = normalize(c2 - c);
    vec2 n = vec2(-t.y, t.x);
    vec2 q = p - c;
    vec2 lq = vec2(dot(q, t), dot(q, n));
    float Rr = R * (1. + .25 * u_kick * exp(-abs(fract(fi * .125 - u_beatPos * .25) - .5) * 8.));
    vec2 ab = vec2(Rr * yaw, Rr);
    float k0 = length(lq / ab), k1 = length(lq / (ab * ab));
    float d;
    if(shp < 1.) d = abs(k0 * (k0 - 1.) / max(k1, 1e-4));
    else if(shp < 2.){ vec2 u = lq / ab; float k4 = pow(pow(abs(u.x), 4.) + pow(abs(u.y), 4.), .25); d = abs(k4 - 1.) * min(ab.x, ab.y) * 1.2; }
    else { d = abs(k0 * (k0 - 1.) / max(k1, 1e-4)); d = abs(d - .012); }
    float back = step(0., lq.x);
    float w = .0022 * (1. + .5 * u_kick);
    float m = 1. - smoothstep(w, w + px, d);
    if(sty > .5 && sty < 1.5){ float a = atan(lq.y / ab.y, lq.x / ab.x); m *= smoothstep(-.2, .2, sin(a * 18.)); }
    float ci = fi * .03 + f14_h(8.);
    float br = mix(1.2, .35, back);
    col += pal(ci + back * .1) * m * br;
    if(sty > 1.5) col += pal(ci) * (1. - smoothstep(.98, 1.0, k0)) * .05;
  }
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== NIGHT HIGHWAY LIGHT TRAILS
{ name: 'G_FLANES', style: 'graphic', orient: true, energy: .7, cost: 1, prim: 1.1, sec: .9, xf: [9, 0, 1, 0, 0, 0, 0], fb: .45, zoom: 1.0,
  flv: [.5, 1.2, 1.1], aff: [.7, .6, .3, .6, .6, .2, .5, .1], src: `
float f15_h(float k){ return hash21(vec2(u_gene * 151.3 + k * 1.618, k * 97.1 + u_gene * 17.3)); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float view = floor(f15_h(1.) * 3.), veh = floor(f15_h(2.) * 3.);
  float nL = 3. + floor(f15_h(3.) * 4.);
  float curve = (f15_h(4.) - .5) * .8;
  float two = step(.5, f15_h(5.));
  vec3 col = vec3(0.);
  float hor = .08;
  vec2 q = p;
  float side = 1.;
  if(view > .5 && view < 1.5){ side = sign(q.x); q.x = abs(q.x) - W * .55; }
  if(view > 1.5) q.y = -abs(q.y - hor) + hor;
  float below = step(q.y, hor - .004);
  float z = .2 / max(hor - q.y, .004);
  float X = q.x * z - curve * z * z * .05 * (1. + .3 * sin(u_mtime * .2));
  float L = X / .32 + nL * .5;
  float fX = max(fwidth(L), 1e-4);
  float li = floor(L);
  float lf = fract(L) - .5;
  float fade = exp(-z * .05) * below * (view > .5 && view < 1.5 ? smoothstep(.0, .12, abs(p.x)) : 1.);
  float inRoad = step(0., li) * step(li, nL - 1.);
  float mark = (1. - smoothstep(0., fX * 1.5, abs(abs(lf) - .5) - .012)) * step(-.5, li) * step(li, nL - .5);
  float isEdge = (li < .5 && lf < 0.) || (li > nL - 1.5 && lf > 0.) ? 1. : 0.;
  col += pal(.5) * mark * fade * mix(smoothstep(-.2, .2, sin(z * 1.2 - u_mtime * 6.)), 1., isEdge) * .5;
  float dirL = (two > .5 ? (li < nL * .5 ? 1. : -1.) : 1.) * side;
  float spd = 5. + 3. * hash11(li * 3.1);
  float zz = z + u_mtime * spd * dirL;
  float per = 7. + 6. * hash11(li * 7.9);
  float cz = fract(zz / per + hash11(li));
  float id = floor(zz / per + hash11(li));
  float pres = step(.25, hash11(id * 1.7 + li * 13.)) * inRoad;
  float sl = 3.5 * (1. + .6 * u_kick + .8 * u_drop);
  float tz = cz * per;
  float ci = (dirL > 0. ? .0 : .5) + li * .03 + f15_h(6.);
  float lat = abs(lf);
  float tw = .03;
  float tr;
  float twin = 1. - smoothstep(tw, tw + fX * 1.5, abs(lat - .2));
  if(veh < 1.) tr = twin * step(tz, sl) * pow(1. - tz / sl, 1.5);
  else if(veh < 2.) tr = (1. - smoothstep(tw * 1.3, tw * 1.3 + fX * 1.5, lat)) * step(tz, sl * 1.6) * (1. - tz / (sl * 1.6));
  else tr = twin * step(tz, sl) * smoothstep(-.3, .3, sin(tz * 9. - u_mtime * 3.)) * (1. - tz / sl);
  float head = exp(-tz * 5.) * (1. - smoothstep(.05, .2, abs(lat - (veh > .5 && veh < 1.5 ? 0. : .2))));
  col += pal(ci) * tr * pres * fade * 1.5;
  col += mix(pal(ci), vec3(1.), .35) * head * pres * fade * (.8 + u_kick);
  col += pal(.6) * exp(-abs(p.y - hor) * 200.) * .15;
  return col * (1. + .4 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== SIGNAL CABLES
{ name: 'G_FCABLES', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.6, 1.2, .9], aff: [.55, .5, .2, .5, .7, .3, .5, .2], src: `
float f16_h(float k){ return hash21(vec2(u_gene * 709.3 + k * 1.618, k * 31.7 + u_gene * 17.3)); }
float f16_y(float x, float fi, float N, float shp, float W){
  float t = (fi + .5) / N - .5;
  if(shp < 1.){ float sp = .55 + .3 * hash11(fi * 3.); float xm = (floor(x / sp) + .5) * sp; float u = (x - xm) / (sp * .5); return t * .7 + .2 - .12 * (1. - u * u) * (.6 + .4 * hash11(fi)); }
  if(shp < 2.) return t * .75 + .06 * sin(x * (2. + fi * .4) + fi * 1.3 + u_seed);
  if(shp < 3.){ float u = x / W * .5 + .5; return t * .9 * mix(.04, 1., u * u); }
  float xx = x / (W * 1.05); return -.48 + (.45 + t * .9) * (1. - xx * xx) * 1.3;
}
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float shp = floor(f16_h(1.) * 4.), pul = floor(f16_h(2.) * 3.), dirM = floor(f16_h(3.) * 4.);
  float N = 3. + floor(f16_h(4.) * 7.);
  float beatL = step(.4, f16_h(5.));
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  for(int i = 0; i < 10; i++){
    float fi = float(i);
    if(fi >= N) break;
    float y = f16_y(p.x, fi, N, shp, W);
    float dy = (f16_y(p.x + .005, fi, N, shp, W) - y) / .005;
    float d = abs(p.y - y) / sqrt(1. + dy * dy);
    float ci = fi / N * .6 + f16_h(6.);
    col += pal(ci) * (1. - smoothstep(.0008, .0008 + px, d)) * .3;
    float dir = dirM < 1. ? 1. : dirM < 2. ? -1. : dirM < 3. ? (mod(fi, 2.) * 2. - 1.) : 0.;
    float xs = dir == 0. ? abs(p.x) : p.x * dir;
    float span = dir == 0. ? (W + .3) : (2. * W + .6);
    float org = dir == 0. ? 0. : -W - .3;
    float T = beatL > .5 ? (u_beatPos + hash11(fi * 2.)) * .55 : u_mtime * .3 + hash11(fi * 2.) * 4.;
    float per = span * .5;
    float u = mod(T * (dir == 0. ? .5 : 1.) - (xs - org), per);
    float m;
    if(pul < 1.) m = exp(-u * 30.) + exp(-(per - u) * 300.);
    else if(pul < 2.) m = step(u, .25) * smoothstep(-.3, .3, sin(u * 120.)) * (1. - u * 4.);
    else m = exp(-u * 4.) * .6 + exp(-(per - u) * 400.) * 1.5;
    float w = .0016 + .003 * u_bass;
    float lm = 1. - smoothstep(w, w + px, d);
    col += pal(ci + .1) * lm * m * (1.3 + 1.2 * u_kick);
    col += pal(ci) * exp(-d * 160.) * m * .2;
    if(shp < 1.){ float sp2 = .55 + .3 * hash11(fi * 3.); float xm = floor(p.x / sp2) * sp2; float dx = abs(p.x - xm); col += pal(.5) * (1. - smoothstep(.0012, .0012 + px, dx)) * step(p.y, y + .01) * step(y - .06, p.y) * .25; }
  }
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== BEAT FIREWORKS MARCHING ACROSS
{ name: 'G_FFIREWORK', style: 'graphic', orient: true, energy: .8, cost: 2, prim: 1.1, sec: .9, xf: [9, 0, 1, 0, 0, 0, 0], fb: .5, zoom: 1.0,
  flv: [.9, .8, 1.5], aff: [.8, .7, .3, .6, .9, .3, .2, .4], src: `
float f17_h(float k){ return hash21(vec2(u_gene * 487.3 + k * 1.618, k * 67.1 + u_gene * 17.3)); }
float f17_seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.); return length(pa - ba * h); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float typ = floor(f17_h(1.) * 4.), lay = floor(f17_h(2.) * 3.), rend = floor(f17_h(3.) * 2.), cm = step(.5, f17_h(4.));
  float rate = f17_h(5.) < .5 ? .5 : 1.;
  float NP = typ < 1. ? 20. : typ < 2. ? 16. : typ < 3. ? 8. : 24.;
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float B = u_beatPos / rate;
  for(int j = 0; j < 8; j++){
    float n = floor(B) - float(j);
    float age = (B - n) * rate;
    float gk = floor(u_gene * 97.);
    float hx = hash11(n * 1.31 + 7. + gk);
    float x0;
    if(lay < 1.) x0 = (hx - .5) * 2. * W * .9;
    else if(lay < 2.) x0 = (fract(n * .1618 * 1.) * 2. - 1.) * 0. + (mod(n, 7.) / 6. - .5) * 2. * W * .85;
    else x0 = (mod(n, 2.) * 2. - 1.) * (W * .85 - mod(floor(n * .5), 4.) * W * .2);
    float apexY = .05 + .25 * hash11(n * 3.7);
    float tUp = .45;
    vec2 base = vec2(x0, -.55);
    vec2 apex = vec2(x0 + (hx - .5) * .1, apexY);
    float ci = cm > .5 ? hash11(n * 9.1) : f17_h(6.);
    if(age < tUp){
      float k = age / tUp; float e = 1. - (1. - k) * (1. - k);
      vec2 hp = mix(base, apex, e), tp = mix(base, apex, max(e - .25, 0.));
      float d = f17_seg(p, hp, tp);
      col += pal(ci + .1) * (1. - smoothstep(.0015, .0015 + px, d)) * .8 + pal(ci) * exp(-length(p - hp) * 80.) * .8;
      continue;
    }
    float tau = age - tUp;
    if(tau > 3.5) continue;
    float R = (.3 + .14 * hash11(n * 5.3)) * (1. + .3 * u_drop);
    if(length(p - apex) > R * 1.3 + .25) continue;
    float fade = 1.6 * exp(-tau * .8) * (1. + 1.5 * u_kick * step(tau, .6));
    float spread = 1. - exp(-tau * 2.5);
    float grav = .06 * tau * tau * (typ > .5 && typ < 1.5 ? 1.6 : 1.);
    float trail = typ > .5 && typ < 1.5 ? .55 : .3;
    for(int k = 0; k < 24; k++){
      float fk = float(k);
      if(fk >= NP) break;
      float a = fk / NP * 6.2832 + n;
      float sp = R * (typ > 2.5 ? (mod(fk, 2.) < 1. ? 1. : .55) : 1.) * (.92 + .16 * hash11(fk + n));
      vec2 dv = vec2(cos(a), sin(a));
      vec2 hp = apex + dv * sp * spread - vec2(0., grav);
      float s2 = max(spread - trail * exp(-tau * .6), 0.);
      vec2 tp = apex + dv * sp * s2 - vec2(0., .06 * max(tau - .25, 0.) * max(tau - .25, 0.));
      float d = f17_seg(p, hp, tp);
      float m;
      if(rend < 1.) m = (1. - smoothstep(.0022, .0022 + px, d)) * 1.2;
      else { vec2 ba = hp - tp; float h = clamp(dot(p - tp, ba) / max(dot(ba, ba), 1e-6), 0., 1.); m = (1. - smoothstep(.0035, .0035 + px, d)) * smoothstep(-.1, .3, sin(h * 26. - tau * 12.)) * (.4 + .9 * h) * 1.3; }
      float tw = 1. + 2. * u_hat * step(.75, hash11(fk + n * 7. + floor(u_time * 12.)));
      col += pal(ci + (cm > .5 ? fk / NP * .2 : fk / NP * .6)) * m * fade * tw;
      col += pal(ci) * exp(-length(p - hp) * 300.) * fade * .7;
    }
    col += pal(ci) * exp(-length(p - apex) * 18.) * exp(-tau * 6.) * .8;
  }
  return col * (1. + .3 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== SLIT-SCAN STARGATE PLANES
{ name: 'G_FSTARGATE', style: 'psy', orient: true, energy: .85, cost: 1, prim: 1.0, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .45, zoom: 1.01,
  flv: [1.2, .8, 1.3], aff: [.85, .7, .3, .8, .5, .5, .4, .4], src: `
float f18_h(float k){ return hash21(vec2(u_gene * 223.9 + k * 1.618, k * 89.3 + u_gene * 17.3)); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float pat = floor(f18_h(1.) * 4.), cfg = floor(f18_h(2.) * 3.), vpm = floor(f18_h(3.) * 3.), cm = step(.5, f18_h(4.));
  float lanes = 3. + floor(f18_h(5.) * 4.);
  vec3 col = vec3(0.);
  vec2 vp = vec2(vpm < 1. ? 0. : vpm < 2. ? W * .55 * sin(u_mtime * .08 + u_seed) : W * .45 * sin(u_mtime * .05 + u_seed) + .1 * sin(u_mtime * .13), vpm > 1.5 ? .08 * sin(u_mtime * .1) : 0.);
  vec2 q = p - vp;
  float side, lat, dist;
  bool wall = cfg > .5 && cfg < 1.5 || (cfg > 1.5 && abs(q.x) * .3 > abs(q.y));
  if(!wall){ side = sign(q.y); dist = abs(q.y); lat = q.x; }
  else { side = 2. + sign(q.x); dist = abs(q.x) * .3; lat = q.y * 3.3; }
  dist = max(dist, .002);
  float z = .1 / dist;
  float X = lat * z * lanes;
  float Z = z + u_mtime * 4.;
  float fade = smoothstep(70., 6., z) * smoothstep(.0, .3, dist * 3.);
  float li = floor(X);
  float lf = fract(X) - .5;
  float hl = hash11(li * 1.7 + side * 13.);
  float fX = max(fwidth(X), 1e-4);
  float ci = cm > .5 ? hl * .7 : li * .05 + side * .12;
  float m;
  float lineM = 1. - smoothstep(.0, fX * 1.5, abs(lf) - .035);
  if(pat < 1.){ float sl = Z * (.12 + .15 * hl) + hl * 9.; float on = smoothstep(.0, .05, fract(sl)) * (1. - smoothstep(.4, .7, fract(sl))); m = lineM * (.15 + 1.2 * on); }
  else if(pat < 2.){ m = lineM * (.25 + .9 * pow(.5 + .5 * sin(Z * .5 * (1. + hl) + hl * 20.), 4.)); }
  else if(pat < 3.){ float zf = Z * .6 + hl; float fz = max(fwidth(zf), 1e-4); vec2 dq = vec2(lf / fX, (fract(zf) - .5) / fz); m = (1. - smoothstep(2., 3.2, length(dq) * .5)) * step(.3, hl) * 1.3 + lineM * .12; }
  else { float ch = Z * .5 - abs(lf) * 1.5 * z * .02 + hl; float fc = max(fwidth(ch), 1e-4); m = (1. - smoothstep(.0, fc * 1.5, abs(fract(ch) - .5) - .02)) * step(abs(lf), .45) * step(.4, hl) + lineM * .1; }
  col += pal(ci + Z * .006) * m * fade * (1.1 + .9 * u_kick);
  col += pal(.5) * exp(-length(q) * 12.) * (.25 + .7 * u_bass) * .5;
  col += vec3(1.) * exp(-length(q) * 30.) * u_drop * .5;
  return col * (1. + .3 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== SPACETIME FABRIC (gravity wells crossing)
{ name: 'G_FWARPGRID', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.0, 1.0, 1.0], aff: [.55, .55, .2, .6, .6, .4, .5, .4], src: `
float f19_h(float k){ return hash21(vec2(u_gene * 761.3 + k * 1.618, k * 43.7 + u_gene * 17.3)); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float gt = floor(f19_h(1.) * 4.), NM = 1. + floor(f19_h(2.) * 4.), mot = floor(f19_h(3.) * 3.), sgn = f19_h(4.) < .7 ? 1. : -1.;
  float tilt = step(.5, f19_h(5.));
  float dens = 9. + 8. * f19_h(6.);
  vec2 q = p;
  if(tilt > .5){ float z = 1. / max(.62 - q.y * .9, .05); q = vec2(q.x * z * .6, z * .4); }
  vec2 disp = vec2(0.);
  float well = 0.;
  vec2 mpos[4];
  for(int i = 0; i < 4; i++){
    float fi = float(i);
    mpos[i] = vec2(9.);
    if(fi >= NM) break;
    vec2 c;
    float span = 2. * W + 1.;
    if(mot < 1.) c = vec2(mod(u_mtime * .18 + fi * span / NM + u_seed * .2, span) - W - .5, (hash11(fi * 3.) - .5) * .4);
    else if(mot < 2.){ float a = u_mtime * .35 + fi * 6.2832 / NM; c = vec2((mod(fi, 2.) - .5) * W * .9 + .3 * cos(a), .18 * sin(a)); }
    else { float b = fract(u_beatPos * .25 + fi * .25); c = vec2((fi / max(NM - 1., 1.) - .5) * W * 1.4, -.3 + .6 * abs(sin(b * 3.1416))); }
    if(tilt > .5){ float z = 1. / max(.62 - c.y * .9, .05); c = vec2(c.x * z * .6, z * .4); }
    mpos[i] = c;
    vec2 d = q - c;
    float r2 = dot(d, d);
    float m = (.012 + .006 * u_bass) * (1. + .8 * u_kick);
    disp += sgn * d * m / (r2 + .01);
    well += m / (r2 + .02);
  }
  vec2 g = (q - disp) * dens;
  vec2 fw = max(fwidth(g), vec2(1e-4));
  vec2 gd = abs(fract(g) - .5) / fw;
  float lx = 1. - smoothstep(.5, 1.5, gd.x), ly = 1. - smoothstep(.5, 1.5, gd.y);
  float m;
  if(gt < 1.) m = max(lx, ly);
  else if(gt < 2.) m = ly;
  else if(gt < 3.) m = lx;
  else { vec2 f = (fract(g) - .5) / fw; m = 1. - smoothstep(1., 2.2, length(f) * .5); }
  float ci = well * .35 + f19_h(7.);
  vec3 col = pal(ci) * m * (.45 + 1.2 * smoothstep(.0, 2.5, well));
  float fade = tilt > .5 ? smoothstep(.5, -.3, p.y) : 1.;
  col *= fade;
  for(int i = 0; i < 4; i++){
    if(float(i) >= NM) break;
    vec2 d = q - mpos[i];
    col += pal(ci + .4) * exp(-length(d) * (sgn > 0. ? 60. : 30.)) * (.6 + 1.2 * u_kick) * fade;
  }
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== MAGNETOSPHERES IN SOLAR WIND
{ name: 'G_FSOLARWIND', style: 'psy', orient: true, energy: .5, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.1, .8, .9], aff: [.5, .6, .2, .6, .5, .4, .5, .5], src: `
float f20_h(float k){ return hash21(vec2(u_gene * 349.7 + k * 1.618, k * 27.3 + u_gene * 17.3)); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float NPl = 1. + floor(f20_h(1.) * 3.), dir = f20_h(2.) < .5 ? 1. : -1.;
  float nL = 3. + floor(f20_h(3.) * 3.);
  float wst = floor(f20_h(4.) * 3.);
  float tiltA = (f20_h(5.) - .5) * 1.2;
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  vec2 q = p; q.x *= dir;
  float psi = q.y, phi = q.x;
  float inside = 1.;
  float fieldAcc = 0., fci = 0., bestR = 99., bestLk = 0., bestValid = 0., bestPuls = 0.;
  for(int i = 0; i < 3; i++){
    float fi = float(i);
    if(fi >= NPl) break;
    vec2 c = NPl < 1.5 ? vec2(.35, 0.) : NPl < 2.5 ? vec2((fi - .5) * W * .9, (fi - .5) * .1) : vec2((fi - 1.) * W * .66, .08 * sin(fi * 2.));
    c.y += .03 * sin(u_mtime * .3 + fi);
    float Rm = (.26 - .03 * NPl) * (1. + .12 * u_bass);
    vec2 d = q - c;
    float r2 = max(dot(d, d), 1e-4);
    psi -= d.y * Rm * Rm / r2;
    phi += d.x * Rm * Rm / r2;
    float r = sqrt(r2);
    inside *= smoothstep(Rm * .98, Rm * 1.03, r);
    // dipole field lines inside magnetosphere: r = L sin^2(theta)
    vec2 dd = rot(tiltA + fi * .4) * d;
    float st = abs(dd.x) / max(r, 1e-4);
    float L = r / max(st * st, 1e-3);
    float Rp = Rm * .14;
    float lk = log(L / Rp) / log(Rm * 1.2 / Rp) * nL;
    float valid = step(L, Rm * 1.2) * step(Rp, r);
    float puls = .35 + 1.3 * exp(-abs(fract(atan(dd.y, abs(dd.x)) / 3.1416 + .5 - u_beatPos * .5 + floor(lk) * .13) - .5) * 9.) * (.5 + u_kick);
    if(r / Rm < bestR){ bestR = r / Rm; bestLk = lk; bestValid = valid; bestPuls = puls; fci = fi * .25; }
    col += pal(.0 + fi * .25) * ((1. - smoothstep(Rp - px, Rp, r)) * .25 + (1. - smoothstep(.0, px * 1.3, abs(r - Rp) - .002)) * 1.2);
  }
  float fl = max(fwidth(bestLk), 1e-4);
  fieldAcc = (1. - smoothstep(.0, fl * 1.4, .5 - abs(fract(bestLk) - .5) - fl * .6)) * bestValid * bestPuls * step(fl, .45);
  col += pal(.1 + fci) * fieldAcc;
  float sl = psi / .04;
  float fw = max(fwidth(sl), 1e-4);
  float ln = 1. - smoothstep(0., fw * 1.3, abs(fract(sl + .5) - .5) - fw * .4);
  float idl = floor(sl + .5);
  float along = phi * 3. - u_mtime * 1.6 + hash11(idl * 3.1) * 7.;
  float ci = .55 + idl * .01;
  float wm;
  if(wst < 1.){ float da = fract(along * .5 + hash11(idl) ); wm = smoothstep(.0, .02, da) * max(1. - da / .45, 0.) * 1.4 + .06; }
  else if(wst < 2.) wm = .15 + pow(.5 + .5 * sin(along * 1.3), 8.) * 1.2;
  else { float af = along * 2.; float fa = max(fwidth(af), 1e-4); vec2 bq = vec2((fract(af) - .5) / fa, (fract(sl + .5) - .5) / fw); wm = (1. - smoothstep(1.4, 2.4, length(bq))) * 1.3 * step(.5, hash21(vec2(floor(af), idl))); }
  col += pal(ci) * ln * wm * inside * (1. + .5 * u_kick);
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== TRAVELLING TROCHOID PENS
{ name: 'G_FTROCHOID', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [1.0, .9, .9], aff: [.55, .6, .2, .5, .5, .4, .3, .5], src: `
float f21_h(float k){ return hash21(vec2(u_gene * 919.1 + k * 1.618, k * 7.9 + u_gene * 17.3)); }
vec2 f21_c(float s, float typ, float fk, float NP){
  float ph = fk / NP * 6.2832;
  if(typ < 1.) return vec2(s * .16 + .13 * cos(s * 2.4 + ph), .17 * sin(s * 2.4 + ph));
  if(typ < 2.) return vec2(s * .16 + .04 * cos(s * 2.2 + ph), .22 * sin(s * 2.2 + ph) + .07 * sin(s * 6.6));
  if(typ < 3.) return vec2(s * .16 + .11 * cos(s * 1.8 + ph) + .045 * cos(s * 5.4), .12 * sin(s * 1.8 + ph) - .05 * sin(s * 5.4));
  return vec2(s * .16 + .07 * sin(s * 2. + ph), .24 * sin(s * 3. + ph * 1.5));
}
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float typ = floor(f21_h(1.) * 4.), NP = 1. + floor(f21_h(2.) * 3.), trl = f21_h(3.), sty = floor(f21_h(4.) * 3.);
  float dir = f21_h(5.) < .5 ? 1. : -1.;
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float span = (2. * W + 1.) / .16;
  float Ltr = mix(12., span * .9, trl);
  float sc = 1. + .15 * u_bass;
  vec2 q = vec2(p.x * dir, p.y / sc);
  for(int k = 0; k < 3; k++){
    float fk = float(k);
    if(fk >= NP) break;
    float sh = mod(u_mtime * 1.3 + hash11(fk * 3.) * 0. + u_seed, span + Ltr);
    float yoff = NP > 1.5 ? 0. : 0.;
    float s0 = q.x / .16 + (W + .5) / .16;
    float sa = max(s0 - 1.9, sh - Ltr), sb = min(s0 + 1.9, sh);
    if(sb <= sa) continue;
    float best = 9., bt = 0.;
    vec2 prev = f21_c(sa - (W + .5) / .16, typ, fk, NP);
    for(int i = 1; i <= 32; i++){
      float s = mix(sa, sb, float(i) / 32.);
      vec2 cur = f21_c(s - (W + .5) / .16, typ, fk, NP);
      vec2 pa = q - prev, ba = cur - prev;
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-7), 0., 1.);
      float d = length(pa - ba * h);
      if(d < best){ best = d; bt = s - (1. - h) * (sb - sa) / 32.; }
      prev = cur;
    }
    float age = (sh - bt) / Ltr;
    float fade = pow(1. - clamp(age, 0., 1.), 1.5);
    float w = .003 + .003 * u_kick * exp(-age * 6.);
    float m = 1. - smoothstep(w, w + px, best);
    if(sty > .5 && sty < 1.5) m *= smoothstep(-.3, .3, sin(bt * 14.));
    float ci = sty > 1.5 ? bt * .05 : fk / NP * .5 + f21_h(6.) + age * .3;
    col += pal(ci) * m * fade * 1.3;
    col += pal(ci) * exp(-best * 150.) * fade * .1;
    vec2 hp = f21_c(sh - (W + .5) / .16, typ, fk, NP);
    col += pal(ci + .2) * exp(-length(q - hp) * 60.) * (.6 + 1.2 * u_kick);
  }
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== RAIN OF LIGHT
{ name: 'G_FRAIN', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [.9, 1.0, .9], aff: [.55, .55, .2, .7, .6, .3, .5, .4], src: `
float f22_h(float k){ return hash21(vec2(u_gene * 587.9 + k * 1.618, k * 33.1 + u_gene * 17.3)); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float dirM = floor(f22_h(1.) * 3.), spl = floor(f22_h(2.) * 3.), cm = floor(f22_h(3.) * 3.);
  float slant = (f22_h(4.) - .5) * .9;
  float len = .06 + .2 * f22_h(5.);
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float floorY = -.38;
  float up = dirM > 1.5 ? -1. : 1.;
  float wind = dirM > .5 && dirM < 1.5 ? .5 * sin(u_mtime * .2 + u_seed) : slant;
  for(int j = 0; j < 4; j++){
    float fj = float(j);
    float z = 1. + fj * .6;
    float cols = 26. * z;
    vec2 q = p;
    q.x -= wind * (q.y - floorY);
    float cx = q.x * cols;
    float id = floor(cx);
    float fx = (fract(cx) - .5) / cols;
    float h1 = hash11(id * 1.3 + fj * 31.), h2 = hash11(id * 7.7 + fj * 3.);
    float spd = (1.1 + .6 * h2) / z;
    float per = 1.3 + .6 * h1;
    float yy = up > 0. ? q.y - floorY : .56 - q.y;
    float ph = fract(u_mtime * spd / per + h1);
    float yh = (1. - ph) * per;
    float u = (yy - yh) ;
    float L = len / z * (1. + .8 * u_kick);
    float on = step(0., u) * step(u, L) * step(.0, yy);
    float dx = abs(fx);
    float th = (.0012 + .0012 / z) * (1. + .5 * u_bass);
    float m = (1. - smoothstep(th, th + px, dx)) * on * pow(1. - u / L, 1.5);
    float ci = cm < 1. ? fj * .15 : cm < 2. ? h1 * .6 : p.x * .12 + .5;
    col += pal(ci) * m * 1.4 / sqrt(z);
    col += pal(ci + .15) * exp(-length(vec2(dx, max(u, 0.) * .3 + max(-u, 0.))) * 500.) * step(.0, yy) * .8 / z;
    // splash at the floor when the drop lands
    float land = ph * per - per + .0;
    float sa = fract(u_mtime * spd / per + h1 + 1. - (per - .0) / per);
    float age = (u_mtime * spd / per + h1) - floor(u_mtime * spd / per + h1);
    float ta = age * per / spd * .7;
    if(up > 0. && spl < 2. && ta < .6){
      float cxs = (id + .5) / cols + wind * 0.;
      vec2 sp = vec2(p.x - cxs - wind * 0., (p.y - floorY) * (3. + fj));
      float r = ta * .25 / z;
      float d = abs(length(sp) - r);
      float sm = spl < 1. ? (1. - smoothstep(.0015, .0015 + px * 2., d)) : (1. - smoothstep(.0015, .0015 + px * 2., d)) * smoothstep(-.2, .2, sin(atan(sp.y, sp.x) * 8.));
      col += pal(ci) * sm * (1. - ta / .6) * .9 / z;
    }
  }
  if(up > 0.) col += pal(.5) * (1. - smoothstep(px, px * 2., abs(p.y - floorY))) * .25;
  return col * (1. + .5 * u_drop) * (1. - .2 * u_calm);
}`},
// =================================================================== BEAT RIPPLE SOURCES
{ name: 'G_FRIPPLE', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.9, 1.1, .9], aff: [.55, .55, .2, .5, .8, .3, .4, .5], src: `
float f23_h(float k){ return hash21(vec2(u_gene * 467.7 + k * 1.618, k * 21.1 + u_gene * 17.3)); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float place = floor(f23_h(1.) * 4.), prof = floor(f23_h(2.) * 3.), shp = floor(f23_h(3.) * 3.), comb = step(.6, f23_h(4.));
  float NS = 4. + floor(f23_h(5.) * 4.);
  float rate = f23_h(6.) < .5 ? 1. : 2.;
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float B = u_beatPos / rate;
  float field = 0.;
  for(int j = 0; j < 8; j++){
    float fj = float(j);
    if(fj >= NS) break;
    float n = floor(B) - fj;
    float age = (B - n) * rate;
    vec2 c;
    if(place < 1.) c = (hash22(vec2(n, 3.1)) - .5) * vec2(2. * W * .9, .7);
    else if(place < 2.) c = vec2((mod(n, 9.) / 8. - .5) * 2. * W * .9, .18 * sin(n * 1.3));
    else if(place < 3.) c = vec2((mod(n, 2.) * 2. - 1.) * W * (.25 + .55 * hash11(n)), (hash11(n * 3.) - .5) * .5);
    else { float t = n * .55; c = vec2(W * .85 * sin(t * .5), .25 * sin(t * 1.1)); }
    vec2 d = p - c;
    float r;
    if(shp < 1.) r = length(d);
    else if(shp < 2.) r = length(d * vec2(.45, 1.));
    else { vec2 a = abs(d * vec2(.7, 1.)); r = pow(pow(a.x, 3.) + pow(a.y, 3.), 1. / 3.); }
    float R = age * (.18 + .1 * hash11(n * 5.));
    float fade = exp(-age * .5) * (j == 0 ? 1. + 1.5 * u_kick : 1.);
    float ci = hash11(n * 9.3) * .5 + f23_h(7.);
    if(comb > .5){ field += sin((r - R) * 80.) * exp(-pow((r - R) * 12., 2.)) * fade; continue; }
    float dd = r - R;
    float m;
    if(prof < 1.) m = 1. - smoothstep(.002, .002 + px, abs(dd));
    else if(prof < 2.) m = (1. - smoothstep(.0018, .0018 + px, abs(dd))) + .6 * (1. - smoothstep(.0014, .0014 + px, abs(dd + .025))) + .35 * (1. - smoothstep(.001, .001 + px, abs(dd + .05)));
    else m = (1. - smoothstep(.0016, .0016 + px, abs(dd))) + exp(-max(-dd, 0.) * 25.) * step(dd, 0.) * .18;
    col += pal(ci + age * .05) * m * fade * 1.2;
    col += pal(ci) * exp(-length(d) * 50.) * exp(-age * 3.) * .8;
  }
  if(comb > .5){ float fw = max(fwidth(field), 1e-4); float ln = 1. - smoothstep(0., fw * 1.5, abs(fract(field * 2.) - .5) - .3); col += pal(.3 + field * .2) * ln * clamp(abs(field), 0., 1.) * 1.6; }
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== TWISTING SILK RIBBONS (ruled surfaces)
{ name: 'G_FTWISTRIBBON', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.0, 1.0, .9], aff: [.5, .6, .2, .5, .5, .3, .3, .6], src: `
float f24_h(float k){ return hash21(vec2(u_gene * 131.7 + k * 1.618, k * 77.3 + u_gene * 17.3)); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float NR = 1. + floor(f24_h(1.) * 3.), rul = floor(f24_h(2.) * 4.), pth = floor(f24_h(3.) * 3.);
  float tw = 1.5 + 3. * f24_h(4.);
  float dir = f24_h(5.) < .5 ? 1. : -1.;
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  for(int r = 0; r < 3; r++){
    float fr = float(r);
    if(fr >= NR) break;
    float y0 = NR > 1. ? (fr / (NR - 1.) - .5) * .5 : 0.;
    float x = p.x;
    float cy = y0;
    if(pth < 1.) cy += .12 * sin(x * 1.4 + fr * 2. - u_mtime * .3 * dir);
    else if(pth < 2.) cy += .08 * sin(x * 3. + fr - u_mtime * .5 * dir) * (.6 + .4 * sin(x * .5));
    float wdt = (.09 + .03 * u_bass) * (NR > 2. ? .7 : 1.);
    float ang = x * tw - u_mtime * 1.4 * dir + fr * 1.7 + u_seed;
    float c = cos(ang), sn = sin(ang);
    float hh = wdt * c;
    float v = (p.y - cy) / max(abs(hh), 1e-3);
    float ah = abs(hh);
    float inR = 1. - smoothstep(ah - px, ah + px, abs(p.y - cy));
    float front = step(0., c);
    float ci = fr * .3 + f24_h(6.) + front * .15;
    float edge = 1. - smoothstep(.0015, .0015 + px, abs(abs(p.y - cy) - ah));
    col += pal(ci) * edge * 1.3;
    float rr;
    float u = x * 60. / (1. + .5 * fr);
    float fu = max(fwidth(u), 1e-4);
    if(rul < 1.) rr = 1. - smoothstep(.0, fu * 1.4, abs(fract(u) - .5) - .38);
    else if(rul < 2.){ float dg = u + v * 1.5 * sign(c); float fd = max(fwidth(dg), 1e-4); rr = 1. - smoothstep(.0, fd * 1.4, abs(fract(dg) - .5) - .4); }
    else if(rul < 3.){ float vv = v * 4.; float fv = max(fwidth(vv), 1e-4); rr = (1. - smoothstep(.0, fv * 1.4, abs(fract(vv) - .5) - .4)) * .8; }
    else rr = .2;
    float shade = mix(.3, .85, front) * (.35 + .65 * abs(sn));
    col += pal(ci + v * .05) * rr * inR * shade * (1. + .8 * u_kick);
    col += pal(ci) * inR * .05 * front;
  }
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== PLANET LIMB + ORBITAL TRAFFIC
{ name: 'G_FLIMB', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.1, sec: .9, xf: [9, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.0, .9, 1.1], aff: [.5, .6, .2, .5, .5, .3, .5, .3], src: `
float f25_h(float k){ return hash21(vec2(u_gene * 557.1 + k * 1.618, k * 29.9 + u_gene * 17.3)); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float flip = f25_h(1.) < .5 ? 1. : -1.;
  float NO = 2. + floor(f25_h(2.) * 4.);
  float wire = floor(f25_h(3.) * 4.);
  float trs = floor(f25_h(4.) * 3.);
  float rings = step(.55, f25_h(5.));
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  vec2 q = vec2(p.x, p.y * flip);
  float R = 4.6;
  vec2 C = vec2(.4 * sin(u_mtime * .02 + u_seed), -R + .02);
  vec2 d = q - C;
  float r = length(d);
  float inP = 1. - smoothstep(R - px, R + px, r);
  // limb + atmosphere
  col += pal(.55) * (1. - smoothstep(.0, px * 1.5, abs(r - R) - .002)) * 1.3;
  col += pal(.6) * exp(-max(r - R, 0.) * 30.) * .35 * (1. - inP) * (1. + u_bass);
  // planet wireframe: sphere projection (view from above the limb)
  if(inP > 0.){
    vec2 s = d / R;
    float zz = sqrt(max(1. - dot(s, s), 0.));
    vec3 n = vec3(s, zz);
    float tl = .5;
    n = vec3(n.x, n.y * cos(tl) - n.z * sin(tl), n.y * sin(tl) + n.z * cos(tl));
    float lat = asin(clamp(n.y, -1., 1.)) * 40. / 3.1416;
    float lon = (atan(n.x, n.z) + u_mtime * .02) * 90. / 6.2832;
    float fl = max(fwidth(lat), 1e-4), fo = max(fwidth(lon), 1e-4);
    float ml = 1. - smoothstep(.0, fl * 1.5, .5 - abs(fract(lat) - .5) - fl * .6);
    float mo = 1. - smoothstep(.0, fo * 1.5, .5 - abs(fract(lon) - .5) - fo * .6);
    float m = (wire < 1. ? ml : wire < 2. ? mo : wire < 3. ? max(ml, mo) : 0.) * (1. - smoothstep(.12, .4, max(fl, fo)));
    float dots = 0.;
    if(wire > 2.5){ vec2 g = vec2(lon, lat * 1.5); vec2 f = (fract(g) - .5) / vec2(fo, fl * 1.5); dots = (1. - smoothstep(1., 2., length(f) * .5)) * step(.6, hash21(floor(g))) * (1. - smoothstep(.1, .3, max(fl, fo))) * (1. + 2. * u_hat * step(.8, hash21(floor(g) + floor(u_time * 6.)))); }
    col *= 1. - inP * .9;
    col += pal(.5 + lat * .02) * (m * .8 + dots) * inP * (.5 + .5 * zz);
  }
  // orbital tracks: wide arcs over the limb, satellites travel the panorama
  for(int i = 0; i < 5; i++){
    float fi = float(i);
    if(fi >= NO) break;
    float rr = R + .09 + fi * .085 + .03 * hash11(fi * 3.);
    float ang = (hash11(fi * 7.1) - .5) * .06;
    vec2 o = rot(ang) * d;
    vec2 ab = vec2(rr * (1.03 + .04 * hash11(fi * 5.7)), rr);
    float k0 = length(o / ab), k1 = length(o / (ab * ab));
    float de = abs(k0 * (k0 - 1.) / max(k1, 1e-4));
    float th = atan(o.x / ab.x, o.y / ab.y);
    float spd = (.5 + .5 * hash11(fi * 2.3)) * (mod(fi, 2.) < 1. ? 1. : -1.) * .03;
    float ts = mod(u_mtime * spd + hash11(fi * 9.) * .8 + .4, .8) - .4;
    float lag = (ts - th) * sign(spd);
    float trl = .05 + .1 * hash11(fi * 4.4);
    float tr = lag > 0. && lag < trl ? 1. - lag / trl : 0.;
    float ci = fi * .17 + f25_h(6.);
    float w = .0016 + .0012 * u_kick;
    float ln = 1. - smoothstep(w, w + px, de);
    float tm = trs < 1. ? 1. : trs < 2. ? smoothstep(-.3, .3, sin(th * 900.)) : smoothstep(.6, .9, sin(th * 1500.)) * 2.;
    col += pal(ci) * ln * (.12 + 1.4 * tr * tm);
    vec2 sp = C + rot(-ang) * (vec2(sin(ts), cos(ts)) * ab);
    float sd = length(q - sp);
    col += pal(ci + .2) * ((1. - smoothstep(.006, .006 + px, sd)) * 1.6 + exp(-sd * 50.) * (.5 + u_kick));
  }
  if(rings > .5){
    vec2 mc = vec2(mod(u_mtime * .02 + u_seed * .1 + W, 2. * W + .6) - W - .3, .33);
    float mr = length(q - mc);
    col += pal(.15) * (1. - smoothstep(.0015, .0015 + px, abs(mr - .09))) * (1. + .5 * u_bass);
    vec2 tq = q - mc - vec2(.035, 0.);
    col += pal(.15) * (1. - smoothstep(.0012, .0012 + px, abs(length(tq * vec2(1.6, 1.)) - .1))) * step(mr, .09) * .6;
  }
  vec2 sp2 = p * 60.; vec2 id = floor(sp2);
  col += pal(.6) * step(.985, hash21(id)) * (1. - smoothstep(.05, .14, length(fract(sp2) - .5))) * (.3 + .6 * u_hat) * (1. - inP);
  return col * (1. + .5 * u_drop) * (1. - .2 * u_calm);
}`},
// =================================================================== TRAIN-WINDOW PARALLAX LINES
{ name: 'G_FPARALLAX', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.1, sec: .9, xf: [9, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.8, 1.0, .8], aff: [.5, .5, .2, .5, .5, .2, .4, .5], src: `
float f26_h(float k){ return hash21(vec2(u_gene * 311.9 + k * 1.618, k * 71.3 + u_gene * 17.3)); }
float f26_prof(float x, float ty, float j){
  if(ty < 1.){ float n = noise(vec2(x * 1.3, j * 7.)) * .7 + noise(vec2(x * 3.1, j * 3.)) * .3; return n; }
  if(ty < 2.) return .5 + .3 * sin(x * 1.7 + j) + .2 * sin(x * 3.9 - j * 2.);
  return smoothstep(.0, 1., abs(fract(x * .6 + j * .3) - .5) * 2.) * .9 + .1 * sin(x * 5.);
}
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float NLy = 2. + floor(f26_h(1.) * 3.);
  float ty = floor(f26_h(2.) * 3.);
  float near = floor(f26_h(3.) * 3.);
  float dir = f26_h(4.) < .5 ? 1. : -1.;
  float sky = floor(f26_h(5.) * 2.);
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float T = u_mtime * dir;
  float cover = -9.;
  // nearest element: poles + catenary wires (fast)
  float gY = -.38;
  if(near < 2.){
    float sp = near < 1. ? .9 : .28;
    float xs = p.x + T * .9;
    float id = floor(xs / sp);
    float u = fract(xs / sp);
    float topY = near < 1. ? .3 : -.27;
    float pole = 1. - smoothstep(.002, .002 + px, abs((u - .02) * sp));
    col += pal(.0) * pole * step(gY, p.y) * step(p.y, topY + .01) * .9;
    if(near < 1.){
      for(int w = 0; w < 3; w++){ float fw = float(w); float yw = topY - fw * .05 - .17 * (1. - pow(2. * u - 1., 2.)) * (1. + .2 * u_bass);
        col += pal(.05 + fw * .05) * (1. - smoothstep(.0012, .0012 + px, abs(p.y - yw))) * .9 * (1. + .8 * u_kick * exp(-abs(u - fract(u_beatPos)) * 6.)); }
    } else {
      float yw = topY - .02;
      col += pal(.05) * (1. - smoothstep(.0012, .0012 + px, abs(p.y - yw))) * .8;
      vec2 dq = vec2((u - .02) * sp, p.y - topY);
      col += pal(.1) * exp(-length(dq) * 120.) * (.6 + 1.5 * u_hat);
    }
  }
  col += pal(.5) * (1. - smoothstep(.0015, .0015 + px, abs(p.y - gY))) * .8;
  cover = gY;
  for(int j = 0; j < 4; j++){
    float fj = float(j);
    if(fj >= NLy) break;
    float sp = .55 / (1. + fj * 1.2);
    float base = gY + .08 + fj * .1;
    float amp = (.22 - fj * .03) * (1. + .2 * u_bass);
    float x = p.x + T * sp + fj * 9.;
    float y = base + amp * f26_prof(x * (1. + fj * .3), ty, fj);
    float dy = (base + amp * f26_prof((x + .01) * (1. + fj * .3), ty, fj) - y) / .01;
    float d = abs(p.y - y) / sqrt(1. + dy * dy);
    float vis = step(cover, p.y);
    float fade = 1. / (1. + fj * .5);
    float ci = .3 + fj * .15 + f26_h(6.);
    col += pal(ci) * (1. - smoothstep(.0016, .0016 + px, d)) * vis * fade * 1.2;
    col += pal(ci) * smoothstep(y, y - .08, p.y) * step(p.y, y) * vis * .04 * fade;
    cover = max(cover, y);
  }
  if(p.y > cover){
    if(sky < 1.){ vec2 mc = vec2(W * .5 - T * .01, .3); float r = length(p - mc); col += pal(.6) * (1. - smoothstep(.0015, .0015 + px, abs(r - .07))) + pal(.6) * exp(-r * 12.) * .15; }
    vec2 s2 = (p + vec2(T * .02, 0.)) * 70.; vec2 id = floor(s2);
    col += pal(.7) * step(.986, hash21(id)) * (1. - smoothstep(.05, .14, length(fract(s2) - .5))) * (.3 + .7 * u_hat);
  }
  return col * (1. + .5 * u_drop) * (1. - .2 * u_calm);
}`},
// =================================================================== OSCILLOSCOPE PEN SWEEPS
{ name: 'G_FSCOPE', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.6, 1.3, .8], aff: [.55, .5, .3, .4, .8, .4, .5, .3], src: `
float f27_h(float k){ return hash21(vec2(u_gene * 853.7 + k * 1.618, k * 13.9 + u_gene * 17.3)); }
float f27_ecg(float ph){
  return .12 * exp(-pow((ph - .18) * 22., 2.)) - .15 * exp(-pow((ph - .3) * 70., 2.)) + 1. * exp(-pow((ph - .33) * 60., 2.)) - .3 * exp(-pow((ph - .37) * 60., 2.)) + .25 * exp(-pow((ph - .6) * 12., 2.));
}
float f27_wave(float xb, float x01, float ty, float ch){
  float ph = fract(xb);
  if(ty < 1.) return f27_ecg(ph) * .9;
  if(ty < 2.) return tanh(6. * sin(xb * 6.2832 * (1. + ch))) * .35;
  if(ty < 3.) return sin(x01 * x01 * 60. + ch * 2.) * .35 * (.4 + .6 * x01);
  return (fftAt(x01 * .7) - .3) * .9;
}
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float NC = 1. + floor(f27_h(1.) * 3.);
  float ty = floor(f27_h(2.) * 4.);
  float bars = f27_h(3.) < .5 ? 4. : 8.;
  float pers = 1.5 + 4. * f27_h(4.);
  float grat = floor(f27_h(5.) * 3.);
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float x01 = p.x / (2. * W) + .5;
  float sw = fract(u_beatPos / bars);
  float age = fract(sw - x01);
  float xb = x01 * bars;
  for(int c = 0; c < 3; c++){
    float fc = float(c);
    if(fc >= NC) break;
    float y0 = NC > 1. ? (fc / (NC - 1.) - .5) * .62 : 0.;
    float A = (.75 / NC) * (1. + .5 * u_kick * exp(-age * 30.));
    float y = y0 + A * f27_wave(xb + fc * .25, x01, ty, fc);
    float y2 = y0 + A * f27_wave(xb + fc * .25 + .003 * bars, x01 + .003, ty, fc);
    float sl = (y2 - y) / (.003 * 2. * W);
    float d = abs(p.y - y) / sqrt(1. + sl * sl);
    float bri = exp(-age * pers) * 1.4 + .06;
    float ci = fc * .3 + f27_h(6.);
    float w = .0018 + .0015 * exp(-age * 20.);
    col += pal(ci) * (1. - smoothstep(w, w + px, d)) * bri;
    col += pal(ci) * exp(-d * 120.) * bri * .2;
    float xp = (sw - .5) * 2. * W;
    float yp = y0 + A * f27_wave(sw * bars + fc * .25, sw, ty, fc);
    col += mix(pal(ci), vec3(1.), .3) * exp(-length(p - vec2(xp, yp)) * 70.) * (.8 + 1.2 * u_kick);
  }
  if(grat < 2.){
    vec2 g = vec2(xb, p.y * 10.);
    vec2 fg = max(fwidth(g), vec2(1e-4));
    vec2 gd = abs(fract(g) - .5) / fg;
    float gl = grat < 1. ? max(1. - smoothstep(.5, 1.5, gd.x), (1. - smoothstep(.5, 1.5, gd.y)) * .4) : (1. - smoothstep(1., 2., length(gd * vec2(.5, .5)))) ;
    col += pal(.55) * gl * .1 * (1. + 1.5 * u_snare * exp(-age * 4.));
  }
  return col * (1. + .4 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== BEAT BOUNCERS
{ name: 'G_FBOUNCE', style: 'graphic', orient: true, energy: .6, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.7, 1.2, .9], aff: [.6, .55, .2, .4, .9, .3, .3, .4], src: `
float f28_h(float k){ return hash21(vec2(u_gene * 977.3 + k * 1.618, k * 57.1 + u_gene * 17.3)); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float NB = 2. + floor(f28_h(1.) * 4.);
  float hst = floor(f28_h(2.) * 3.);
  float trl = floor(f28_h(3.) * 3.);
  float flo = floor(f28_h(4.) * 3.);
  float dirM = floor(f28_h(5.) * 3.);
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float span = 2. * W + .4;
  for(int b = 0; b < 5; b++){
    float fb = float(b);
    if(fb >= NB) break;
    float dir = dirM < 1. ? 1. : dirM < 2. ? -1. : (mod(fb, 2.) * 2. - 1.);
    float fy = flo < 1. ? -.4 : -.4 + (NB > 1. ? fb / (NB - 1.) : 0.) * .0;
    if(flo > 1.5) fy = -.42 + fb * .17 * (NB > 3. ? .7 : 1.);
    float rate = fb < 1. ? 1. : (mod(fb, 2.) < 1. ? 1. : .5);
    float B = u_beatPos * rate + hash11(fb * 3.) * 0.;
    float stp = (.3 + .15 * hash11(fb * 5.)) * (hst > 1.5 ? 1.3 : 1.);
    float n = floor(B);
    float ci = fb * .2 + f28_h(6.);
    for(int k = 0; k < 4; k++){
      float nk = n - float(k);
      float xa = mod(nk * stp + hash11(fb * 7.) * span, span) - W - .2;
      float H = hst < 1. ? .22 : hst < 2. ? .55 + .2 * hash11(nk + fb) : .65 * pow(.8, mod(nk, 6.));
      if(flo > 1.5) H *= .45;
      float f = (p.x * dir - xa) / stp;
      if(f < 0. || f > 1.) continue;
      if(k == 0 && f > fract(B)) continue;
      float y = fy + H * 4. * f * (1. - f);
      float sl = H * 4. * (1. - 2. * f) / stp;
      float d = abs(p.y - y) / sqrt(1. + sl * sl);
      float fade = k == 0 ? 1. : exp(-float(k) * .8);
      float m;
      if(trl < 1.){ float sp = .045; float s = f * stp * sqrt(1. + 4. * H * H / (stp * stp)); float u = fract(s / sp) - .5; m = 1. - smoothstep(.0035, .0035 + px, length(vec2(u * sp, d))); }
      else if(trl < 2.) m = 1. - smoothstep(.0015, .0015 + px, d);
      else { float fs = (floor(f * 8.) + .5) / 8.; vec2 gp2 = vec2((xa + fs * stp) * dir, fy + H * 4. * fs * (1. - fs)); m = 1. - smoothstep(.0018, .0018 + px, abs(length(p - gp2) - .016)); }
      col += pal(ci + f * .2) * m * fade * 1.2;
    }
    float fB = fract(B);
    float xa = mod(n * stp + hash11(fb * 7.) * span, span) - W - .2;
    float H = hst < 1. ? .22 : hst < 2. ? .55 + .2 * hash11(n + fb) : .65 * pow(.8, mod(n, 6.));
    if(flo > 1.5) H *= .45;
    vec2 bp = vec2((xa + fB * stp) * dir, fy + H * 4. * fB * (1. - fB));
    float sq = 1. + .35 * exp(-fB * 12.) * u_kick;
    vec2 bq = (p - bp) * vec2(1. / sq, sq);
    float bd = length(bq) - .026 * (1. + .3 * u_bass);
    col += pal(ci + .1) * ((1. - smoothstep(0., px, bd)) * 1.5 + exp(-max(bd, 0.) * 60.) * .4);
    float ia = fB * rate;
    vec2 lp = vec2(xa * dir, fy);
    vec2 rq = (p - lp) * vec2(1., 4.);
    float rr = abs(length(rq) - ia * .35);
    col += pal(ci) * (1. - smoothstep(.003, .003 + px * 4., rr)) * exp(-ia * 4.) * (1. + u_kick);
    if(flo < 1.5) col += pal(.5) * (1. - smoothstep(.0012, .0012 + px, abs(p.y - fy))) * .25 * (flo < .5 ? 1. : smoothstep(-.2, .2, sin(p.x * 120.)));
  }
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== PULSING RIVER
{ name: 'G_FRIVER', style: 'psy', orient: true, energy: .5, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.1, .8, .9], aff: [.5, .55, .2, .6, .6, .3, .3, .8], src: `
float f30_h(float k){ return hash21(vec2(u_gene * 173.9 + k * 1.618, k * 37.3 + u_gene * 17.3)); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float chans = floor(f30_h(1.) * 3.), part = floor(f30_h(2.) * 3.), bank = floor(f30_h(3.) * 3.);
  float dir = f30_h(4.) < .5 ? 1. : -1.;
  float mA = .08 + .14 * f30_h(5.);
  float NLn = 3. + floor(f30_h(6.) * 4.);
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float x = p.x;
  float nCh = chans < 1. ? 1. : 2.;
  for(int c = 0; c < 2; c++){
    float fc = float(c);
    if(fc >= nCh) break;
    float yc = mA * sin(x * 1.6 + u_seed + fc * 2.5) + .05 * sin(x * 3.7 - fc);
    float w = .11 + .04 * sin(x * 2.3 + fc);
    if(chans > .5 && chans < 1.5){ float split = smoothstep(.3, 1., sin(x * 1.1 + u_seed)); yc += (fc - .5) * .3 * split; w *= mix(1., .6, split); }
    if(chans > 1.5){ float fan = clamp((x * dir + W) / (2. * W), 0., 1.); yc = yc * (1. - fan) + (fc - .5) * .55 * fan * fan; w *= .6 + .4 * fan; }
    w *= 1. + .2 * u_bass;
    float dyc = mA * 1.6 * cos(x * 1.6 + u_seed + fc * 2.5);
    float v = (p.y - yc) / w;
    float nrm = sqrt(1. + dyc * dyc);
    float ci = fc * .3 + f30_h(7.);
    float bd = abs(abs(p.y - yc) - w) / nrm;
    float bm = bank < 1. ? 1. - smoothstep(.0016, .0016 + px, bd) : bank < 2. ? (1. - smoothstep(.0016, .0016 + px, bd)) * smoothstep(-.2, .2, sin(x * 140.)) : exp(-bd * 160.) * .7;
    col += pal(ci + .5) * bm * .8;
    if(abs(v) > 1.) continue;
    float spd = 1. - v * v * .7;
    float lane = floor((v + 1.) * .5 * NLn);
    float lv = ((v + 1.) * .5 * NLn - lane - .5) * 2. * w / NLn / nrm;
    float along = x * dir * 9. - u_mtime * 4. * spd + hash11(lane * 3.7 + fc) * 5.;
    float m;
    if(part < 1.){ float da = fract(along * .5); m = (1. - smoothstep(.0025, .0025 + px, abs(lv))) * smoothstep(.0, .05, da) * max(1. - da / .6, 0.) * 1.3; }
    else if(part < 2.){ float da = fract(along * .25 + hash11(lane * 5.1)); m = (1. - smoothstep(.0018, .0018 + px, abs(lv))) * pow(1. - da, 4.) * 1.5 + exp(-length(vec2(da * .44, lv)) * 400.) * 1.2; }
    else { float a = fract(along * .5) - .5; m = 1. - smoothstep(.006, .006 + px, length(vec2(a * .11, lv))); m *= step(.3, hash21(vec2(floor(along * .5), lane + fc * 9.))) * 1.3; }
    float front = exp(-abs(fract((x * dir + W) / (2. * W + .4) - u_beatPos * .5) - .0) * 14.) + exp(-abs(fract((x * dir + W) / (2. * W + .4) - u_beatPos * .5) - 1.) * 14.);
    col += pal(ci + v * .1) * m * (.8 + 1.5 * front * (.5 + u_kick)) * 1.1;
    col += pal(ci) * (1. - abs(v)) * .03;
  }
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== METEOR SHOWER FROM A RADIANT
{ name: 'G_FMETEOR', style: 'graphic', orient: true, energy: .75, cost: 1, prim: 1.0, sec: 1.1, xf: [9, 0, 1, 0, 0, 0, 0], fb: .5, zoom: 1.0,
  flv: [.9, .9, 1.3], aff: [.75, .65, .3, .6, .6, .3, .4, .3], src: `
float f31_h(float k){ return hash21(vec2(u_gene * 293.3 + k * 1.618, k * 49.7 + u_gene * 17.3)); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float rad = floor(f31_h(1.) * 4.), el = floor(f31_h(2.) * 3.), cm = floor(f31_h(3.) * 3.);
  float dens = .6 + .8 * f31_h(4.);
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  vec2 R;
  if(rad < 1.) R = vec2(-W - .9, .9);
  else if(rad < 2.) R = vec2(W + .9, .9);
  else if(rad < 3.) R = vec2(.3 * sin(u_mtime * .03 + u_seed), 1.6);
  else R = vec2(.5 * sin(u_mtime * .03 + u_seed), -.75);
  vec2 d = p - R;
  float r = length(d);
  float a = atan(d.y, d.x);
  for(int j = 0; j < 3; j++){
    float fj = float(j);
    float N = (220. + fj * 140.) * dens;
    float ab = a / 6.2832 * N + fj * .37;
    float id = floor(ab);
    float fa = (fract(ab) - .5) * 6.2832 / N * r;
    float h1 = hash11(id * 1.37 + fj * 11.), h2 = hash11(id * 4.1 + fj * 3.3), h3 = hash11(id * 7.9 + fj * 5.);
    float act = step(.55 - .25 * u_drop - .15 * u_build, h2);
    float span = 4.5;
    float spd = (1.2 + 1.3 * h1) / (1. + fj * .5);
    float hr = mod(u_mtime * spd + h3 * span + u_seed, span) + .2;
    float L = (.25 + .5 * h1) * (1. + .7 * u_kick) / (1. + fj * .4);
    float u = hr - r;
    float on = step(0., u) * step(u, L) * act;
    float tt = clamp(u / L, 0., 1.);
    float th = (.0012 + .0012 / (1. + fj)) * (1. - .6 * tt) * (1. + .5 * u_bass);
    float m;
    if(el < 1.) m = 1. - smoothstep(th, th + px, abs(fa));
    else if(el < 2.) m = (1. - smoothstep(th, th + px, abs(fa))) * smoothstep(-.3, .3, sin(u * 120.));
    else m = (1. - smoothstep(th, th + px, abs(abs(fa) - .004 * tt))) ;
    float ci = cm < 1. ? h1 * .5 + f31_h(5.) : cm < 2. ? fj * .2 + tt * .3 : r * .15;
    float fade = pow(1. - tt, 1.6) * (1.3 / (1. + fj * .4));
    col += pal(ci) * m * on * fade;
    float hd = length(vec2(fa, u * .4));
    col += mix(pal(ci), vec3(1.), .4) * exp(-hd * 600.) * act * step(-.02, u) * (.9 + 1.5 * u_kick) / (1. + fj);
  }
  vec2 s2 = p * 60.; vec2 sid = floor(s2);
  col += pal(.6) * step(.987, hash21(sid)) * (1. - smoothstep(.05, .14, length(fract(s2) - .5))) * (.25 + .6 * u_hat);
  return col * (1. + .4 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== WORMHOLE EMBEDDING DIAGRAMS
{ name: 'G_FWORMHOLE', style: 'psy', orient: true, energy: .6, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [1.2, .8, 1.1], aff: [.6, .6, .2, .6, .5, .4, .6, .4], src: `
float f32_h(float k){ return hash21(vec2(u_gene * 409.1 + k * 1.618, k * 63.7 + u_gene * 17.3)); }
float f32_ell(vec2 o, vec2 ab){ float k0 = length(o / ab), k1 = length(o / (ab * ab)); return abs(k0 * (k0 - 1.) / max(k1, 1e-4)); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float NW = floor(f32_h(1.) * 3.);
  float dbl = step(.45, f32_h(2.));
  float sty = floor(f32_h(3.) * 3.);
  float flow = f32_h(4.) < .65 ? 1. : -1.;
  float tilt = .22 + .2 * f32_h(5.);
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float nW = NW < 1. ? 1. : NW < 2. ? 2. : 3.;
  for(int w = 0; w < 3; w++){
    float fw = float(w);
    if(fw >= nW) break;
    vec2 c; float S;
    if(nW < 1.5){ c = vec2(.3 * sin(u_mtime * .05 + u_seed), dbl > .5 ? 0. : .2); S = 1.; }
    else if(nW < 2.5){ c = vec2((fw - .5) * W * 1.05, dbl > .5 ? 0. : .2); S = .75; }
    else { float span = 2. * W + 1.2; c = vec2(mod(fw * span / 3. + u_mtime * .06, span) - W - .6, dbl > .5 ? 0. : .2); S = .6; }
    float ci0 = fw * .3 + f32_h(6.);
    for(int s = 0; s < 2; s++){
      float sg = s == 0 ? 1. : -1.;
      if(s == 1 && dbl < .5) break;
      for(int i = 0; i < 12; i++){
        float fi = float(i) - fract(u_mtime * .35 * flow);
        float rr = .035 * exp(fi * .3) * S;
        float hgt = (dbl > .5 ? .07 : .0) + .055 * S / (rr / S + .06) * .1 * 3.;
        float dep = dbl > .5 ? sg * .24 * S * (1. - exp(-rr / S * 3.5)) : -.42 * S * exp(-rr / S * 4.);
        vec2 ec = c + vec2(0., dep);
        vec2 ab = vec2(rr * 1.0, rr * tilt);
        vec2 o = p - ec;
        float de = f32_ell(o, ab);
        float fade = smoothstep(12., 8., fi) * smoothstep(-1., .5, fi);
        float m;
        float wdt = .0014 + .0015 * u_kick * exp(-abs(fi - 6. + 6. * fract(u_beatPos)) * .8);
        if(sty < 1.) m = 1. - smoothstep(wdt, wdt + px, de);
        else if(sty < 2.){ float an = atan(o.y / ab.y, o.x / ab.x); m = (1. - smoothstep(wdt, wdt + px, de)) * smoothstep(-.3, .3, sin(an * 24. + u_mtime * flow)); }
        else { float an = atan(o.y / ab.y, o.x / ab.x); float k = fract(an / 6.2832 * 24.) - .5; vec2 dq = vec2(k * 6.2832 / 24. * rr, de); m = 1. - smoothstep(.0035, .0035 + px, length(dq)); }
        float front = step(0., o.y * sg);
        col += pal(ci0 + fi * .04 + sg * .1) * m * fade * mix(.45, 1.2, front);
      }
    }
    // in-falling particles on spirals
    for(int k = 0; k < 6; k++){
      float fk = float(k);
      float ph = fract(u_mtime * .12 * flow + fk / 6.);
      float rr = .035 * exp((1. - ph) * 11. * .3) * S;
      float an = fk * 2.1 + ph * 9.;
      float dep = dbl > .5 ? .24 * S * (1. - exp(-rr / S * 3.5)) : -.42 * S * exp(-rr / S * 4.);
      vec2 pp = c + vec2(cos(an) * rr, sin(an) * rr * tilt + dep);
      float dd = length(p - pp);
      col += pal(ci0 + .4) * ((1. - smoothstep(.005, .005 + px, dd)) * 1.4 + exp(-dd * 70.) * (.4 + u_kick)) * smoothstep(1., .85, ph);
    }
    col += pal(ci0 + .5) * exp(-length((p - c) * vec2(1., 2.)) * 40. / S) * (.4 + 1.2 * u_bass);
  }
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== STADIUM WAVE THROUGH REEDS
{ name: 'G_FREEDS', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.9, 1.1, .9], aff: [.55, .55, .2, .6, .8, .3, .3, .6], src: `
float f33_h(float k){ return hash21(vec2(u_gene * 677.7 + k * 1.618, k * 19.1 + u_gene * 17.3)); }
float f33_D(float x, float wv, float W){
  float B = u_beatPos;
  if(wv < 1.){ float c = -W - .3 + fract(B * .5) * (2. * W + .6); return .16 * exp(-pow((x - c) * 4., 2.)) * (1. + .6 * u_kick); }
  if(wv < 2.) return .07 * sin(x * 3. - u_mtime * 2.5) + .04 * sin(x * 7.1 - u_mtime * 3.7);
  float c = fract(B * .5) * (W + .3); return .14 * (exp(-pow((x + W + .3 - c) * 4., 2.)) - exp(-pow((x - W - .3 + c) * 4., 2.))) * (1. + .6 * u_kick);
}
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float el = floor(f33_h(1.) * 3.), wv = floor(f33_h(2.) * 3.), base = floor(f33_h(3.) * 2.);
  float sp = .022 + .025 * f33_h(4.);
  float cm = step(.5, f33_h(5.));
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float by = base < 1. ? -.46 : 0.;
  float ys = base < 1. ? p.y - by : abs(p.y);
  float i0 = floor(p.x / sp);
  for(int j = -3; j <= 3; j++){
    float id = i0 + float(j);
    float xi = (id + .5) * sp;
    float H = (base < 1. ? .45 : .3) * (.55 + .45 * hash11(id * 1.7)) * (1. + .2 * u_bass) * (.7 + .3 * noise(vec2(id * .15, u_mtime * .2)));
    float D = f33_D(xi, wv, W) * (base < 1. ? 1. : .6);
    float s = clamp(ys / H, 0., 1.);
    float xx = xi + D * s * s;
    float slope = 2. * D * s / H;
    float dl = abs(p.x - xx) / sqrt(1. + slope * slope);
    float inside = step(0., ys) * step(ys, H);
    float ci = cm > .5 ? s * .5 + f33_h(6.) : id * .01 + f33_h(6.);
    float bend = abs(D) * 8.;
    float m;
    if(el < 1.) m = (1. - smoothstep(.0013, .0013 + px, dl)) * inside * (.35 + .65 * s);
    else if(el < 2.){ float bs = H / 9.; float k = (floor(ys / bs) + .5) * bs; float sk = k / H; vec2 bp = vec2(xi + D * sk * sk, k); vec2 qq = vec2(p.x, ys); m = (1. - smoothstep(.0035, .0035 + px, length(qq - bp))) * step(k, H); }
    else { m = (1. - smoothstep(.001, .001 + px, dl)) * inside * .5; vec2 tp = vec2(xi + D, H); m += 1. - smoothstep(.006, .006 + px, length(vec2(p.x, ys) - tp)); }
    col += pal(ci + bend * .1) * m * (1. + 1.2 * bend);
  }
  if(base < 1.) col += pal(.5) * (1. - smoothstep(.0015, .0015 + px, abs(p.y - by))) * .4;
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== KICK ECHO FRONTS
{ name: 'G_FECHO', style: 'graphic', orient: true, energy: .65, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.7, 1.3, 1.0], aff: [.65, .6, .3, .5, .9, .3, .5, .2], src: `
float f34_h(float k){ return hash21(vec2(u_gene * 829.9 + k * 1.618, k * 23.3 + u_gene * 17.3)); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float el = floor(f34_h(1.) * 4.), em = floor(f34_h(2.) * 3.), rows = floor(f34_h(3.) * 3.), cm = step(.5, f34_h(4.));
  float rate = f34_h(5.) < .5 ? 1. : 2.;
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  float nr = rows < 1. ? 1. : 3.;
  float rh = rows < 1. ? .42 : .14;
  float ri = rows < 1. ? 0. : clamp(floor((p.y + .5) * 3.), 0., 2.);
  float yc = rows < 1. ? 0. : (ri - 1.) / 3. * 1.;
  float ly = p.y - yc;
  if(rows > 1.5) ly = p.y - yc - (p.x / W) * .0;
  float B = u_beatPos * rate;
  for(int e = 0; e < 3; e++){
    float fe = float(e);
    float ex, dirs;
    if(em < 1.){ if(e > 0) break; ex = 0.; }
    else if(em < 2.){ if(e > 1) break; ex = (fe * 2. - 1.) * (W + .05); }
    else ex = (fe - 1.) * W * .67;
    float dx = p.x - ex;
    float ax = abs(dx);
    if(em > .5 && em < 1.5 && dx * (fe * 2. - 1.) > 0.) continue;
    float shift = rows > 1.5 ? ri * .25 : 0.;
    for(int j = 0; j < 8; j++){
      float n = floor(B - shift) - float(j);
      float age = (B - shift - n) / rate;
      float R = age * .38 * (em > 1.5 ? .7 : 1.);
      float fade = exp(-age * .55) * (j == 0 ? 1. + 1.5 * u_kick : 1.);
      float ci = cm > .5 ? age * .12 + f34_h(6.) : ri * .2 + fe * .15 + f34_h(6.);
      float d, m;
      float wd = .0022 + .002 * exp(-age * 3.);
      if(el < 1.){ float cr = rh * 1.05; d = abs(length(vec2(ax - R + cr, ly)) - cr); m = (1. - smoothstep(wd, wd + px, d)) * step(abs(ly), rh * .8) * step(cr - R, ax); }
      else if(el < 2.){ float k = .9; d = abs(ax - R + abs(ly) * k) / sqrt(1. + k * k); m = (1. - smoothstep(wd, wd + px, d)) * step(abs(ly), rh * .9); }
      else if(el < 3.){ float cr = rh * 1.05; vec2 o = vec2(ax - R + cr, ly); float a = atan(o.y, o.x); float k = fract(a * cr / .02) - .5; d = length(vec2(abs(length(o) - cr), k * .02)); m = (1. - smoothstep(.003, .003 + px, d)) * step(abs(ly), rh * .8) * step(cr - R, ax); }
      else { d = abs(ax - R); m = (1. - smoothstep(wd * 1.6, wd * 1.6 + px, d)) * step(abs(ly), rh * (.4 + .6 * exp(-age))) ; }
      col += pal(ci) * m * fade * 1.2;
    }
    col += pal(f34_h(6.) + .3) * exp(-length(vec2(dx, ly)) * 40.) * (.4 + 1.4 * u_kick * bpulse(4.));
  }
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
// =================================================================== RACETRACK RUNNERS
{ name: 'G_FRACETRACK', style: 'graphic', orient: true, energy: .65, cost: 1, prim: 1.1, sec: 1.0, xf: [9, 0, 1, 0, 0, 0, 0], fb: .45, zoom: 1.0,
  flv: [.7, 1.2, 1.1], aff: [.65, .6, .3, .5, .7, .3, .4, .2], src: `
float f35_h(float k){ return hash21(vec2(u_gene * 743.1 + k * 1.618, k * 87.1 + u_gene * 17.3)); }
vec2 f35_track(float t, float shp, float lane, float W){
  float a = t * 6.2832;
  vec2 q;
  if(shp < 1.){ float c = cos(a), s = sin(a); q = vec2(sign(c) * pow(abs(c), .55), sign(s) * pow(abs(s), .55)) * vec2(W * .85, .32); }
  else if(shp < 2.){ q = vec2(sin(a) * W * .85, sin(a * 2.) * .3); }
  else q = vec2(sin(a) * W * .85, .25 * sin(a * 3.) * cos(a));
  return q * (1. + lane * .07);
}
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float shp = floor(f35_h(1.) * 3.), NLn = 1. + floor(f35_h(2.) * 3.), NRn = 2. + floor(f35_h(3.) * 4.);
  float tilt = step(.5, f35_h(4.));
  float trl = .06 + .2 * f35_h(5.);
  float px = fwidth(p.y);
  vec3 col = vec3(0.);
  vec2 q = p;
  if(tilt > .5) q.y = (q.y + .05) / .55;
  float lap = u_beatPos / 8.;
  for(int l = 0; l < 3; l++){
    float fl = float(l);
    if(fl >= NLn) break;
    float lane = fl - (NLn - 1.) * .5;
    // closest point on the track by sampling + refinement
    float bt = 0., bd = 9.;
    for(int i = 0; i < 48; i++){
      float t = float(i) / 48.;
      float d = length(q - f35_track(t, shp, lane, W));
      if(d < bd){ bd = d; bt = t; }
    }
    for(int i = 0; i < 2; i++){
      float st = 1. / (48. * (2. + float(i) * 6.));
      float d1 = length(q - f35_track(bt - st, shp, lane, W)), d2 = length(q - f35_track(bt + st, shp, lane, W));
      if(d1 < bd){ bd = d1; bt -= st; } if(d2 < bd){ bd = d2; bt += st; }
    }
    vec2 tp = f35_track(bt, shp, lane, W);
    float depth = tilt > .5 ? smoothstep(-.3, .3, -tp.y) : 1.;
    float dd = bd * (tilt > .5 ? mix(1., .55, smoothstep(-1., 1., q.y)) : 1.);
    col += pal(.55 + fl * .1) * (1. - smoothstep(.0012, .0012 + px, dd)) * .25 * (.5 + .5 * depth);
    for(int r = 0; r < 5; r++){
      float fr = float(r);
      if(fr >= NRn) break;
      float sp = (1. + .15 * hash11(fr * 3. + fl)) * (mod(fr + fl, 2.) < 1. ? 1. : -1.) * (.8 + .4 * fl / max(NLn - 1., 1.));
      float rt = fract(lap * sp + fr / NRn + fl * .13);
      float lag = fract((rt - bt) * sign(sp));
      float on = lag < trl ? pow(1. - lag / trl, 2.) : 0.;
      float ci = fr / NRn * .6 + f35_h(6.) + fl * .1;
      float w = .002 + .0035 * on * (1. + u_bass);
      col += pal(ci) * (1. - smoothstep(w, w + px, dd)) * on * (.6 + .8 * depth) * 1.4;
      vec2 hp = f35_track(rt, shp, lane, W);
      float hd = length(q - hp);
      col += mix(pal(ci), vec3(1.), .3) * exp(-hd * 70.) * (.6 + 1.4 * u_kick) * (.5 + .5 * depth);
    }
  }
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`}
];

NEW.forEach(g => {
  g.flv = { psy: g.flv[0], techno: g.flv[1], peak: g.flv[2] };
  if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff;
  AEIOU.GENS.push(g);
});
})();
