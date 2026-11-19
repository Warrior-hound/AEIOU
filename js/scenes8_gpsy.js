// aeiou visualizer - generator expansion VIII: PSYCHEDELIC GENOMES (G_P*).
// Every entry is a FAMILY: u_gene (fixed per appearance) is decoded into >= 4 independent discrete genome axes
// (symmetry, base shape, layout, render style, motion mode, palette stride ...), so each appearance is a new cousin.
// u_seed (slowly drifting) is only used for continuous phase offsets. Neon on black, analytic curves, fwidth AA.
// aff = SMART affinity (energy, bright, rough, dense, perc, acid, sinister, organic); flv = [psy, techno, peak].
window.AEIOU = window.AEIOU || {};

(function(){
const NEW = [
// ------------------------------------------------------------------ G_PROSETTE: petal-ring mandalas; genome = symmetry, petal shape, render, motion, layout
{ name: 'G_PROSETTE', style: 'psy', energy: .45, cost: 1, prim: 1.1, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.002,
  flv: [1.4, .3, .8], aff: [.45, .6, .1, .7, .5, .3, .2, .7], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
vec3 gen(vec2 p){
  float N = 3. + floor(G(1.) * 9.99);
  float shape = floor(G(2.) * 3.99);
  float rmode = floor(G(3.) * 3.99);
  float mmode = floor(G(4.) * 3.99);
  float lay = floor(G(5.) * 2.99);
  float W = mix(.1, .16, G(6.));
  float stride = mix(.07, .23, G(7.));
  float dbl = step(.5, G(8.));
  vec2 q = p; float lim = 9.;
  if(lay > .5){
    float S = lay > 1.5 ? .64 : 1.18;
    if(lay > 1.5){
      vec2 L = vec2(S, S * .8660254);
      vec2 a1 = vec2(floor(p.x / L.x + .5) * L.x, floor(p.y / (2. * L.y) + .5) * 2. * L.y);
      vec2 a2 = vec2((floor(p.x / L.x) + .5) * L.x, (floor((p.y - L.y) / (2. * L.y) + .5) * 2. + 1.) * L.y);
      q = length(p - a1) < length(p - a2) ? p - a1 : p - a2;
    } else q.x = p.x - floor(p.x / S + .5) * S;
    lim = S * .5; W *= lay > 1.5 ? .55 : .8;
  }
  q *= 1. - .01 * u_kick * bpulse(4.);
  float t = u_mtime * (1. + 1.5 * u_build);
  float r = length(q), a = atan(q.y, q.x);
  float Wd = W * (1. + (mmode == 1. ? .18 * sin(u_beatPos * PI * .5) : 0.) + .08 * u_bass - .2 * u_build);
  float rs = r;
  if(mmode == 2. && lay > .5) rs -= t * .06 + u_seed;
  float k = floor(rs / Wd), v = fract(rs / Wd);
  float logz = (lay < .5 && mmode == 2.) ? 1. : 0.;
  if(logz > .5){ float Wl = TAU / (N * 2.) * 1.4; float lr = log(max(r, 1e-4)) / Wl - t * .35 - u_seed * 3.; k = floor(lr); v = fract(lr); rs = r; Wd = r * Wl; }
  if(mmode == 0.) a += (mod(k, 2.) * 2. - 1.) * t * .25 / (1. + k * .25);
  if(mmode == 3.) a += r * 2.5 + t * .15;
  if(mmode == 1.) a += t * .05;
  float n = N * (dbl > .5 ? 1. + mod(k, 2.) : 1.) * (logz > .5 ? 2. : (lay < .5 ? 1. + floor(max(k, 0.) * .3) : 1.));
  float u = fract(a * n / TAU + .5 * mod(k, 2.)) - .5;
  float w;
  if(shape == 0.) w = .5 * pow(sin(PI * v), .8) * (1. - .3 * v);
  else if(shape == 1.) w = .5 * (1. - pow(v, 1.6)) * smoothstep(0., .25, v);
  else if(shape == 2.) w = .5 * sqrt(max(1. - (2. * v - 1.) * (2. * v - 1.), 0.));
  else w = .48 * pow(1. - v, 2.2) + .02;
  float f = abs(u) - w;
  float th = .36 + .1 * u_kick * bpulse(3.);
  float ln = aal(f, th);
  float inside = 1. - smoothstep(-fwidth(f), fwidth(f), f);
  float c = 0.;
  if(rmode == 0.) c = ln;
  else if(rmode == 1.) c = ln + inside * (.02 + .1 * v * v);
  else if(rmode == 2.) c = ln * smoothstep(.32, .12, abs(fract(v * 7. - t * .5) - .5)) * 1.4 + inside * exp(-abs(u) * 30.) * .25;
  else c = ln + aal(f + .12, th * .7) * .6;
  float bandLine = aal((fract(v + .5) - .5) * Wd, .4) * .2;
  float kk = mod(floor(u_beatPos), 8.);
  float hi = .55 + (.5 * u_kick + .3) * exp(-abs(mod(k, 8.) - kk) * 1.3) * bpulse(2.) + .15 * u_mid;
  vec3 col = pal(k * stride + v * .12 + shape * .1) * c * hi;
  col += pal(.5 + k * stride) * bandLine;
  float tip = exp(-(u * u * 300. + (v - .9) * (v - .9) * 200.));
  col += vec3(1.) * tip * u_hat * step(.6, hash21(vec2(k, floor(a * n / TAU + .5)) + floor(u_time * 10.)));
  col += pal(.3 + k * stride) * inside * u_drop * bpulse(2.) * .22;
  col *= 1. + u_snare * .3 * step(.5, fract(k * .5));
  col *= (1. - smoothstep(lim - .015, lim, r)) * smoothstep(.0, .02, r);
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PHALFPLANE: hyperbolic Hecke-group tilings in the upper half-plane, cusps cascading to the wall edge
{ name: 'G_PHALFPLANE', style: 'psy', energy: .45, cost: 2, prim: 1.0, sec: .8, xf: [8, 0, 0, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.4, .4, .8], aff: [.45, .6, .1, .8, .4, .4, .4, .3], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
vec3 gen(vec2 p){
  float qi = floor(G(1.) * 5.99);
  float lam = qi < 4.5 ? 2. * cos(PI / (3. + qi)) : 2.;
  float orient = floor(G(2.) * 3.99);
  float rmode = floor(G(3.) * 3.99);
  float mmode = floor(G(4.) * 2.99);
  float K = mix(2.2, 4.5, G(5.));
  float stride = mix(.05, .16, G(6.));
  float y0;
  if(orient == 0.) y0 = p.y + .5;
  else if(orient == 1.) y0 = .5 - p.y;
  else if(orient == 2.) y0 = abs(p.y);
  else y0 = .5 - abs(p.y);
  y0 = max(y0, 1e-4);
  float t = u_mtime * (1. + 2. * u_build);
  vec2 z = vec2(p.x, y0) * K;
  if(mmode == 0.) z.x += t * .25 + u_seed * 3.;
  else if(mmode == 1.) z *= exp(.5 * sin(t * .2 + u_seed * 6.));
  else { z.x += .5 * sin(t * .15 + u_seed * 6.); z *= exp(.3 * sin(t * .11)); }
  float sc = 1., n = 0.;
  for(int i = 0; i < 40; i++){
    z.x -= lam * floor(z.x / lam + .5);
    if(z.x < 0.){ z.x = -z.x; n += 1.; }
    float r2 = dot(z, z);
    if(r2 >= 1.) break;
    z /= r2; sc *= r2; n += 1.;
  }
  // z lies in the fundamental triangle 0<=x<=lam/2, |z|>=1 ; distances in hyperbolic units -> screen
  float dh1 = (lam * .5 - z.x) / z.y;
  float dh2 = (length(z) - 1.) / z.y;
  float dh3 = z.x / z.y;
  float pix = fwidth(p.x) * 1.2;
  float toS = y0;
  float dE = min(dh1, dh2) * toS;
  float dM = dh3 * toS;
  float th = pix * (.5 + .3 * u_kick * bpulse(3.));
  float edge = 1. - smoothstep(th * .5, th * .5 + pix, dE);
  float mid = 1. - smoothstep(th * .3, th * .3 + pix, dM);
  float par = mod(n, 2.);
  float depth = n;
  float ax = smoothstep(0., .14, y0) * smoothstep(.02, .3, toS * 4. / max(depth * .3 + 1., 1.));
  float wave = exp(-abs(fract(p.x * .3 - u_beatPos * .25) - .5) * 10.);
  vec3 lc = pal(depth * stride + .1 * sin(p.x));
  vec3 col = vec3(0.);
  float lit = .5 + .6 * wave * (.2 + .5 * u_kick * bpulse(3.)) + .2 * u_mid;
  if(rmode == 0.) col = lc * edge * lit + pal(.5 + depth * stride) * mid * .25;
  else if(rmode == 1.) col = lc * edge * lit + pal(.6 + depth * stride) * par * (.02 + .04 * bpulse(2.) * u_kick) * exp(-dE / max(toS, 1e-3) * 2.);
  else if(rmode == 2.){
    float ic = abs(length(z - vec2(lam * .25, 1.7)) - .35) / z.y * toS;
    col = lc * edge * .45 * lit + pal(.3 + depth * stride * 1.5) * (1. - smoothstep(th, th + pix, ic)) * (.6 + .5 * wave * u_kick * bpulse(3.));
  } else {
    float dv = length(z - vec2(lam * .5, sqrt(max(1. - lam * lam * .25, 0.)))) / z.y * toS;
    col = lc * edge * .5 * lit + pal(.8 + depth * stride) * exp(-dv / (pix * 2.)) * (.8 + .6 * wave * u_kick * bpulse(3.));
  }
  col += vec3(1.) * edge * u_hat * step(.85, hash11(depth + floor(u_time * 12.))) * .6;
  col += pal(.2 + depth * stride) * par * u_drop * bpulse(2.) * .12;
  col *= mix(1., step(.4, hash11(floor(p.x * 9.) + floor(u_time * 14.))), u_snare * .5);
  return col * ax * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PGYROID: slices through triply-periodic minimal surfaces - drifting neon labyrinths
{ name: 'G_PGYROID', style: 'psy', energy: .5, cost: 1, prim: 1.0, sec: .8, xf: [6, 1, 1, 0, 0, 1, 1], fb: .35, zoom: 1.002,
  flv: [1.4, .5, .9], aff: [.5, .6, .2, .8, .5, .5, .4, .8], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
float gsurf(vec3 q, float s){
  if(s < .5) return sin(q.x) * cos(q.y) + sin(q.y) * cos(q.z) + sin(q.z) * cos(q.x);
  if(s < 1.5) return cos(q.x) + cos(q.y) + cos(q.z);
  if(s < 2.5) return sin(q.x) * sin(q.y) * sin(q.z) + sin(q.x) * cos(q.y) * cos(q.z) + cos(q.x) * sin(q.y) * cos(q.z) + cos(q.x) * cos(q.y) * sin(q.z);
  return 3. * (cos(q.x) + cos(q.y) + cos(q.z)) + 4. * cos(q.x) * cos(q.y) * cos(q.z);
}
vec3 gen(vec2 p){
  float surf = floor(G(1.) * 3.99);
  float rmode = floor(G(2.) * 3.99);
  float mmode = floor(G(3.) * 2.99);
  float S = mix(13., 24., G(4.));
  float layers = step(.55, G(5.));
  float tilt = .45 + G(6.) * .9;
  float stride = mix(.15, .45, G(7.));
  float t = u_mtime * (.25 + .6 * u_build);
  vec2 pp = p;
  if(mmode == 1.) pp = rot(t * .1) * pp;
  vec3 q = vec3(pp * S, t + u_seed * 10.);
  q.yz = rot(tilt) * q.yz;
  q.xz = rot(.5 + G(8.) * .8) * q.xz;
  q.xy = rot(.6) * q.xy;
  if(mmode == 2.) q.xz = rot(.15 * sin(t * .3)) * q.xz;
  float g = gsurf(q, surf) / (surf > 2.5 ? 6. : 1.5);
  float iso = .05 * sin(u_beatPos * PI * .5);
  float th = .45 + .1 * u_kick * bpulse(3.);
  vec3 col = vec3(0.);
  float hue = q.z * .05 + p.x * .15;
  if(rmode == 0.){
    col = pal(hue) * aal(g - iso, th) + pal(hue + .5) * aal(g - iso - .5, th * .6) * .4;
  } else if(rmode == 1.){
    float lv = (g + 1.) * 1.1;
    float k = floor(lv);
    col = pal(k * stride + hue) * aal((fract(lv) - .5) / 1.1, th) * (.4 + .6 * exp(-abs(k - mod(u_beatPos * 2., 5.)) * .8));
  } else if(rmode == 2.){
    col = pal(hue) * (aal(g - iso - .12, th) + aal(g - iso + .12, th)) + pal(hue + .4) * aal(g - iso, th * .5) * .2;
  } else {
    float ln = aal(g - iso, th);
    float dots = smoothstep(.35, .15, abs(fract((q.x + q.y) * .8 - t * 2.) - .5));
    col = pal(hue) * ln * (.15 + 1.2 * dots);
  }
  if(layers > .5){
    float g2 = gsurf(vec3(pp * S * .45, t * .6 + 3.), surf);
    col += pal(hue + .6) * aal(g2, .3) * .3;
  }
  col *= .75 + .2 * u_mid + .22 * bpulse(3.) * u_kick;
  col += vec3(1.) * aal(g - iso, th) * u_hat * step(.8, hash21(floor(q.xy * .5) + floor(u_time * 10.))) * .7;
  col += vec3(.8) * aal(g - iso, th * .6) * u_drop * bpulse(2.);
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PGUILLOCHE: banknote-engraving rosettes and borders of phase-shifted wave families
{ name: 'G_PGUILLOCHE', style: 'psy', energy: .4, cost: 2, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.3, .4, .7], aff: [.4, .6, .1, .8, .4, .3, .3, .4], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float gwave(float x, float mt){
  if(mt < .5) return sin(x);
  if(mt < 1.5) return abs(sin(x * .5)) * 2. - 1.;
  if(mt < 2.5) return sin(x + .6 * sin(2. * x));
  return .65 * sin(x) + .35 * sin(3. * x + 1.);
}
vec3 gen(vec2 p){
  float m = 3. + floor(G(1.) * 13.99);
  float L = 3. + floor(G(2.) * 4.99);
  float mt = floor(G(3.) * 3.99);
  float lay = floor(G(4.) * 2.99);
  float cmode = floor(G(5.) * 1.99);
  float A = mix(.04, .07, G(6.));
  float t = u_mtime * (.3 + .8 * u_build);
  float pix = fwidth(p.x);
  vec2 q = p;
  float x, y, scl, base;
  float env = 1.;
  if(lay == 0.){
    q.x = q.x - floor(q.x / 1.19 + .5) * 1.19;
    float r = length(q);
    float mr = 4. + floor(m * .35);
    float inner = step(r, .3);
    mr = inner > .5 ? floor(mr * .5) : mr;
    x = atan(q.y, q.x) * mr; y = r; scl = r / mr;
    base = inner > .5 ? .17 : .42; A *= inner > .5 ? .7 : 1.1; L = min(L, 5.);
  } else if(lay == 1.){
    float r = length(p);
    x = atan(p.y, p.x) * m * 2.; y = r; scl = r / (m * 2.);
    y = fract(r / .36) * .36; base = .18;
  } else {
    float mb = 1.5 + m * .25;
    x = q.x * mb * 2.; scl = 1. / (mb * 2.);
    y = mod(q.y + .5, 1. / 3.); base = 1. / 6.; A *= 1.5;
    env = .7 + .3 * sin(q.x * 1.3 + floor((q.y + .5) * 3.) * 2. + t * .4);
  }
  float Aa = A * env * (1. + .08 * u_kick * bpulse(3.) + .12 * u_bass);
  vec3 col = vec3(0.);
  for(int i = 0; i < 18; i++){
    float fi = float(i);
    if(fi >= L) break;
    float ph = fi / L * TAU + t * (mod(fi, 2.) * 2. - 1.) * .5 + u_seed * 3.;
    float w = gwave(x + ph, mt);
    float h = .01;
    float dw = (gwave(x + ph + h, mt) - w) / h;
    float f = y - base - Aa * w;
    float grad = sqrt(1. + (Aa * dw / scl) * (Aa * dw / scl));
    float d = abs(f) / grad;
    float th = pix * (.25 + .1 * u_kick * bpulse(3.));
    float ln = 1. - smoothstep(th, th + pix * 1.2, d);
    vec3 c = cmode < .5 ? pal(fi / L + y * .5) : pal(.15 * sin(x / m * 2. + fi) + y);
    float beatSel = exp(-abs(mod(fi - floor(u_beatPos * 2.), L)) * 1.2) * bpulse(2.);
    col += c * ln * (.5 + .5 * beatSel * (.2 + .5 * u_kick) + .15 * u_mid + u_hat * step(.9, hash11(fi + floor(u_time * 12.))));
  }
  float bound = lay == 0. ? 1. - smoothstep(.56, .58, length(q)) : (lay == 1. ? smoothstep(.34, .37, length(p)) : 1.);
  col += pal(.5) * exp(-abs(y - base) * 60.) * .12 * u_drop * bpulse(2.);
  return col * bound * (1. - .4 * u_calm) * .8;
}`},
// ------------------------------------------------------------------ G_PINTERF: wave sources interfering - moire rings, nodal lines, constructive lattices
{ name: 'G_PINTERF', style: 'psy', energy: .5, cost: 1, prim: 1.0, sec: .8, xf: [8, 1, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.2, .7, .8], aff: [.5, .6, .2, .7, .6, .5, .3, .4], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
vec2 isrc(float i, float N, float arr, float t){
  float f = i / N;
  if(arr < .5) return vec2((f - .5 + .5 / N) * 3.2, .22 * sin(t * .4 + i * 2.));
  if(arr < 1.5){ float a = f * TAU + t * .15; return vec2(cos(a) * .9, sin(a) * .38); }
  if(arr < 2.5) return vec2((mod(i, 2.) * 2. - 1.) * (1.1 + .25 * sin(t * .3 + i)), (floor(i * .5) / max(floor(N * .5), 1.) - .4) * .7);
  return (vec2(hash11(i * 7.1), hash11(i * 3.7 + 1.)) - .5) * vec2(3., .8) + .1 * vec2(sin(t * .3 + i), cos(t * .27 + i * 2.));
}
vec3 gen(vec2 p){
  float N = 2. + floor(G(1.) * 4.99);
  float arr = floor(G(2.) * 3.99);
  float rmode = floor(G(3.) * 3.99);
  float k = mix(20., 48., G(4.));
  float cmode = floor(G(5.) * 2.99);
  float t = u_mtime * (1. + 1.5 * u_build) + u_seed * 20.;
  float ph = TAU * u_beatPos * .5 + t;
  float F = 0., nearest = 1e9, ni = 0., ring = 0.;
  for(int i = 0; i < 6; i++){
    float fi = float(i);
    float on = step(fi, N - .5);
    vec2 c = isrc(fi, N, arr, t * .3);
    float r = length(p - c);
    float s = sin(k * r - ph + fi * 1.3);
    F += s * on;
    ring += aal(s / k, .3) * exp(-r * .5) * on;
    if(r < nearest && on > .5){ nearest = r; ni = fi; }
  }
  F /= N;
  float pulse = .6 + .45 * bpulse(3.) * u_kick + .15 * u_bass;
  vec3 col = vec3(0.);
  float hue = cmode < .5 ? nearest * .7 + .05 * t : (cmode < 1.5 ? ni / N : p.x * .25 + .1 * t);
  if(rmode == 0.) col = pal(hue) * aal(F / k, .4) * pulse;
  else if(rmode == 1.) col = pal(hue) * smoothstep(.38, .72, F) * pulse + pal(hue + .5) * aal(F / k, .3) * .2;
  else if(rmode == 2.){
    col = (pal(hue) * aal((F - .5) / k, .4) + pal(hue + .4) * aal((F + .5) / k, .4) * .6) * pulse;
  } else col = pal(hue) * min(ring, 1.2) * .5 * pulse + pal(hue + .3) * smoothstep(.9, 1., F) * .4;
  col += vec3(1.) * smoothstep(.95, 1., F) * u_hat * .6;
  col += pal(hue + .2) * smoothstep(.7, 1., F) * u_drop * bpulse(2.) * .3;
  col *= mix(1., step(.35, hash11(floor(nearest * 20.) + floor(u_time * 15.))), u_snare * .4);
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PCYTO: living cell tissue - membranes, foam, organelles; genome = metric, render, scale, nucleus, colour
{ name: 'G_PCYTO', style: 'psy', energy: .45, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 1, 0, 1], fb: .3, zoom: 1.0,
  flv: [1.3, .3, .7], aff: [.45, .5, .2, .8, .5, .3, .3, 1.], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float cdist(vec2 v, float m){
  if(m < .5) return length(v);
  if(m < 1.5) return pow(pow(abs(v.x), 3.) + pow(abs(v.y), 3.), 1. / 3.);
  if(m < 2.5) return length(v * vec2(.75, 1.25));
  return length(v) * (1. + .06 * sin(atan(v.y, v.x) * 5.));
}
vec3 gen(vec2 p){
  float metric = floor(G(1.) * 3.99);
  float rmode = floor(G(2.) * 3.99);
  float S = mix(2.6, 4.6, G(3.));
  float nuc = floor(G(4.) * 3.99);
  float cmode = floor(G(5.) * 1.99);
  float t = u_mtime * (.4 + 1. * u_build) + u_seed * 10.;
  vec2 x = p * S;
  vec2 b = floor(x);
  float f1 = 1e9, f2 = 1e9; vec2 id1 = vec2(0.), c1 = vec2(0.);
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 id = b + vec2(float(i), float(j));
    vec2 h = hash22(id);
    vec2 c = id + .5 + .3 * sin(t * (.4 + h) + h * TAU);
    float d = cdist(x - c, metric);
    if(d < f1){ f2 = f1; f1 = d; id1 = id; c1 = c; } else if(d < f2) f2 = d;
  }
  float e = f2 - f1;
  float pix = fwidth(x.x);
  float hc = hash21(id1);
  vec3 cc = cmode < .5 ? pal(hc) : pal(length(c1) / S * 1.5 + t * .03);
  float swell = 1. + .15 * u_bass + .08 * bpulse(3.) * u_kick;
  float th = pix * (.36 + .12 * u_kick * bpulse(3.));
  vec3 col = vec3(0.);
  if(rmode == 0.) col = cc * (1. - smoothstep(th, th + pix * 1.2, e));
  else if(rmode == 1.){
    float br = abs(f1 - .32 * swell * (.6 + .5 * hc));
    col = cc * (1. - smoothstep(th, th + pix * 1.2, br));
    col += pal(hc + .5) * (1. - smoothstep(th * .5, th * .5 + pix, e)) * .25;
  } else if(rmode == 2.){
    col = cc * (1. - smoothstep(th, th + pix, abs(e - .05))) * .9 + pal(hc + .25) * (1. - smoothstep(th, th + pix, abs(f1 - .5 * e - .18 * swell))) * .5 * step(.1, e);
  } else {
    col = cc * (1. - smoothstep(th, th + pix, abs(e - .04))) * .9 + pal(hc + .3) * (1. - smoothstep(th, th + pix, abs(e - .12))) * .45;
  }
  float nr = .09 * swell * (.7 + .6 * hc);
  if(nuc == 0.) col += pal(hc + .5) * (1. - smoothstep(nr * .5 - pix, nr * .5 + pix, f1)) * .7;
  else if(nuc == 1.) col += pal(hc + .5) * (1. - smoothstep(th, th + pix, abs(f1 - nr))) ;
  else if(nuc == 2.){
    vec2 v = x - c1;
    float o = 1e9;
    for(int k = 0; k < 3; k++){ float a = float(k) * 2.094 + t * (.5 + hc); o = min(o, length(v - .17 * vec2(cos(a), sin(a)))); }
    col += pal(hc + .6) * (1. - smoothstep(.035 - pix, .035 + pix, o)) * (.7 + 2. * u_hat);
  }
  float beatCell = step(.85, hash21(id1 + floor(u_beatPos)));
  col += cc * beatCell * bpulse(2.5) * (.3 + .5 * u_kick) * (1. - smoothstep(th, th + pix, abs(e - .025)));
  col += vec3(1.) * u_snare * step(.92, hash21(id1 + floor(u_time * 12.))) * (1. - smoothstep(th, th + pix, abs(e - .025))) * .5;
  col += cc * (1. - smoothstep(th, th + pix, abs(f1 - .3 * (1. - u_beat)))) * u_drop * .6;
  return col * (.85 + .15 * u_mid) * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PMARBLE: ebru paper marbling - ink stripes dragged by combs and pierced by drops
{ name: 'G_PMARBLE', style: 'psy', energy: .4, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.3, .2, .6], aff: [.4, .6, .1, .6, .4, .4, .3, .9], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
vec3 gen(vec2 p){
  float comb = floor(G(1.) * 3.99);
  float dens = mix(6., 11., G(2.));
  float rmode = floor(G(3.) * 2.99);
  float drops = floor(G(4.) * 3.99);
  float orient = step(.5, G(5.));
  float stride = mix(.08, .3, G(6.));
  float t = u_mtime * (.25 + .8 * u_build) + u_seed * 5.;
  vec2 q = p;
  float ink = -1., inr = 0.;
  // drops (inverse of the marbling drop map): p -> c + (p-c) * sqrt(1 - R^2/|p-c|^2)
  for(int i = 0; i < 4; i++){
    float fi = float(i);
    if(fi >= drops) break;
    vec2 c = vec2((fi - (drops - 1.) * .5) * 1.25 + .2 * sin(t * .3 + fi), .12 * sin(t * .4 + fi * 2.));
    float R = (.16 + .05 * fi) * (1. + .06 * bpulse(3.) * u_kick + .1 * u_bass);
    vec2 v = q - c; float l2 = dot(v, v);
    if(l2 < R * R && ink < 0.){ ink = fi; inr = sqrt(l2) / R; }
    q = c + v * sqrt(max(1. - R * R / max(l2, 1e-5), 0.));
  }
  float Am = .07 * (1. + .6 * u_build);
  if(comb == 0.) q.y += Am * sin(q.x * 9. + t);
  else if(comb == 1.){ q.y += Am * sin(q.x * 7. + t); q.x += Am * .8 * sin(q.y * 25. - t * .7); }
  else if(comb == 2.){ q.y += Am * 1.3 * (abs(fract(q.x * 2. + t * .1) - .5) * 4. - 1.); q.x += .05 * sin(q.y * 18. + t); }
  else { float r = length(q); q = rot(.9 * sin(t * .2) * exp(-r * 2.) * 3.) * q; q.y += Am * .7 * sin(q.x * 12. - t); }
  float s = (orient > .5 ? q.y : q.x * .5 + q.y * .3) * dens;
  float k = floor(s), f = fract(s);
  vec3 c = pal(k * stride + .05 * t);
  float th = .36 + .1 * u_kick * bpulse(3.);
  vec3 col;
  if(rmode == 0.) col = c * aal((f - .5) / dens, th);
  else if(rmode == 1.){
    float on = step(.5, fract(k * .5));
    col = c * on * (aal((f - .35) / dens, th) + aal((f - .65) / dens, th)) + pal(k * stride + .5) * (1. - on) * aal((f - .5) / dens, th * .6) * .5;
  } else {
    col = c * aal((f - .5) / dens, th) + pal(k * stride + .3) * aal((f - .25) / dens, th * .6) * .4 + pal(k * stride + .6) * aal((f - .75) / dens, th * .6) * .4;
  }
  if(ink >= 0.){
    float rv = inr * 4. - t * .5;
    col = pal(ink * .3 + floor(rv) * stride + .5) * aal((fract(rv) - .5) / 4., th) * (.7 + .3 * bpulse(3.) * u_kick);
    k = floor(rv) + ink * 7.;
  }
  float hi = exp(-abs(mod(k, 12.) - mod(floor(u_beatPos * 2.), 12.)) * 1.5) * bpulse(2.);
  col *= .65 + .6 * hi * (.3 + .6 * u_kick) + .15 * u_mid;
  col += vec3(1.) * u_hat * aal((f - .5) / dens, .6) * step(.85, hash11(k + floor(u_time * 10.))) * .7;
  col += c * aal((f - .5) / dens, 2.) * u_drop * bpulse(2.) * .5;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PDIATOM: a row of glowing diatom shells - ribs, pores and raphe, each a different shell
{ name: 'G_PDIATOM', style: 'psy', energy: .4, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.3, .2, .6], aff: [.4, .6, .1, .7, .4, .3, .2, .9], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
vec3 gen(vec2 p){
  float M = 3. + 2. * floor(G(1.) * 2.99);
  float shape = floor(G(2.) * 3.99);
  float pmode = floor(G(3.) * 3.99);
  float ns = 3. + floor(G(4.) * 5.99);
  float rays = 18. + 6. * floor(G(5.) * 5.99);
  float stride = mix(.1, .3, G(6.));
  float t = u_mtime * (.4 + 1. * u_build);
  float S = 3.6 / M;
  float id = floor(p.x / S + .5);
  vec2 q = vec2(p.x - id * S, p.y);
  float R = min(S * .44, .44) * (1. + .01 * u_kick * bpulse(4.));
  float hs = hash11(id * 3.7 + 1.);
  q = rot(t * .15 * (mod(id, 2.) * 2. - 1.) + hs * 6.) * q;
  float pix = fwidth(p.x);
  float a = atan(q.y, q.x), r = length(q);
  float rho;
  if(shape == 0.) rho = r / R;
  else if(shape == 1.) rho = length(q / vec2(1., .38)) / R;
  else { float n = shape == 2. ? 3. : ns; float sa = TAU / n; float aa = mod(a, sa) - sa * .5;
         rho = r * cos(PI / n) / cos(aa) / R; rho = mix(rho, r / R, .35) / (.65 * cos(PI / n) + .35); }
  float edge = abs(rho - 1.) * R;
  float inside = step(rho, 1.);
  float th = pix * (.5 + .2 * u_kick * bpulse(3.));
  vec3 c0 = pal(id * stride + hs * .3);
  vec3 col = c0 * (1. - smoothstep(th, th + pix, edge));
  col += c0 * (1. - smoothstep(th, th + pix, abs(rho - .93) * R)) * .5;
  float rr = rho * 9.;
  float ring = floor(rr);
  float wave = exp(-abs(ring - mod(u_beatPos * 2., 10.)) * 1.2) * bpulse(1.5);
  float pores;
  if(shape == 1.){
    float yb = q.x / R * 14.;
    float rib = abs(fract(yb) - .5) / 14. * R;
    float raphe = abs(q.y);
    pores = (1. - smoothstep(th * .7, th * .7 + pix, rib)) * smoothstep(.02, .03, raphe) * .7 + (1. - smoothstep(th, th + pix, raphe)) * step(abs(q.x), R * .9);
    float dd = length(vec2((fract(yb) - .5) / 14. * R, mod(q.y + .5, .03) - .015));
    pores += (1. - smoothstep(.006 - pix, .006 + pix, dd)) * step(.5, mod(pmode, 2.)) * smoothstep(.02, .03, raphe);
    ring = floor(abs(q.x) / R * 7.); wave = exp(-abs(ring - mod(u_beatPos, 7.)) * 1.2) * bpulse(1.5);
  } else {
    float na = rays * (pmode == 2. ? max(1., floor(rho * 3.)) : 1.);
    float u = fract(a * na / TAU + (pmode == 3. ? rho * 1.5 : 0.)) - .5;
    vec2 cell = vec2(u * r * TAU / na, (fract(rr) - .5) * R / 9.);
    if(pmode == 0. || pmode == 2.) pores = 1. - smoothstep(.007 - pix, .007 + pix, length(cell) - .0025 * (1. + u_bass));
    else pores = 1. - smoothstep(th * .6, th * .6 + pix, abs(cell.x));
    pores *= step(.12, rho);
    pores += (1. - smoothstep(th, th + pix, abs(rho - .12) * R)) + (1. - smoothstep(th, th + pix, abs(rho - .45) * R)) * .6;
  }
  col += pal(id * stride + ring * .05 + .4) * pores * inside * step(rho, .9) * (.4 + .7 * wave * (.3 + .6 * u_kick) + .15 * u_mid);
  col += pal(id * stride + .2) * inside * .1 * u_drop * bpulse(2.) * smoothstep(1., .3, rho);
  col += vec3(1.) * pores * inside * u_hat * step(.8, hash21(floor(q * 50.) + floor(u_time * 10.))) * .7;
  col *= 1. + .5 * u_snare * step(.5, hash11(id + floor(u_time * 8.)));
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PNFRACTAL: neon twin of FRACTAL - the same Kali kaleido-fractal, drawn as fine filament lines on black
{ name: 'G_PNFRACTAL', neonOf: 'FRACTAL', style: 'psy', energy: .45, cost: 2, prim: 1.0, sec: .5, xf: [3, 3, 1, 1, 1, 1, 1], fb: .45, zoom: .995,
  flv: [1.4, .4, .7], aff: [.45, .5, .3, .7, .4, .6, .5, .5], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
vec3 gen(vec2 p){
  p *= 2.2;
  float t = u_mtime * .25;
  p *= rot(t * .3);
  float N = 5. + floor(G(1.) * 3.99);
  float r = length(p), a = atan(p.y, p.x), sa = TAU / N;
  a = mod(a, sa); a = abs(a - sa * .5);
  p = r * vec2(cos(a), sin(a));
  p *= 1. - .03 * u_kick * bpulse(4.);
  vec2 z = p;
  vec3 col = vec3(0.);
  vec2 c = vec2(.78 + .06 * sin(t * .7) + u_seed * .05, .62 + .06 * cos(t * .53)) + vec2(u_bass, u_mid) * .03;
  float pw = fwidth(p.x);
  for(int i = 0; i < 9; i++){
    z = abs(z) / clamp(dot(z, z), .05, 10.) - c;
    z *= rot(.15 * sin(t * .2));
    float m = min(abs(z.x), abs(z.y));
    col += pal(float(i) * .07 + length(z) * .05 + u_time * .02) * exp(-m * 14.);
  }
  col *= .33;
  float lum = max(col.r, max(col.g, col.b));
  float thr = .4 - .015 * bpulse(3.) * u_kick;
  float core = smoothstep(thr, thr + .25, lum);
  col = col / max(lum, 1e-3) * core * (.9 + .3 * bpulse(3.) * u_kick);
  col += pal(.5) * (1. - smoothstep(.0, pw * 1.5, abs(r - .18 - .03 * u_bass))) * .5;
  col += vec3(1.) * u_drop * bpulse(2.) * .15 * exp(-r * 2.);
  return col;
}`},
// ------------------------------------------------------------------ G_PNFLUID: neon twin of FLUID - the same domain-warped ink, as glowing contour lines of the flow
{ name: 'G_PNFLUID', neonOf: 'FLUID', style: 'psy', energy: .3, cost: 2, prim: 1.1, sec: .35, xf: [5, 2, 2, 1, 1, 2, 1], fb: .35, zoom: 1.003,
  flv: [1.3, .2, .6], aff: [.3, .4, .1, .6, .3, .4, .4, .9], src: `
float fbm3(vec2 p){
  float v = 0., a = .5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for(int i = 0; i < 3; i++){ v += a * noise(p); p = m * p; a *= .5; }
  return v / .875;
}
vec3 gen(vec2 p){
  p *= 1.7;
  float t = u_mtime * .15;
  vec2 q = vec2(fbm3(p + vec2(0., t)), fbm3(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm3(p + 3. * q + vec2(1.7, 9.2) + t * 1.5 + u_bass * .4),
                fbm3(p + 3. * q + vec2(8.3, 2.8) - t));
  float f = fbm3(p + 3. * r * (1. + u_mid * .2));
  float fw = fwidth(f) + 1e-5;
  float sh = .02 * sin(u_beatPos * PI * .5);
  float l1 = clamp(1.2 - abs(f - .5 - sh) / fw, 0., 1.);
  float l2 = clamp(.9 - abs(f - .64 - sh) / fw, 0., 1.);
  float l3 = clamp(.9 - abs(f - .36 - sh) / fw, 0., 1.);
  float cl = 1. / (1. + fw * 40.);
  float ln = (l1 + l2 + l3) * cl;
  vec3 col = pal(.0 + length(q) * .5 + u_time * .02 + u_seed) * l1 * cl + pal(.33 + length(q) * .5 + u_seed) * l2 * cl * .8 + pal(.66 + r.x + u_seed) * l3 * cl * .6;
  col *= .8 + .35 * bpulse(3.) * u_kick;
  col += pal(.1) * ln * step(.75, f) * (.3 + u_high * .8);
  col += pal(.5 + r.x) * ln * u_drop * bpulse(2.) * .5;
  return col;
}`},
// ------------------------------------------------------------------ G_PNPLASMA: neon twin of PLASMA - the same interfering plasma field, iso-lines only
{ name: 'G_PNPLASMA', neonOf: 'PLASMA', style: 'psy', energy: .3, cost: 1, prim: .9, sec: .4, xf: [4, 3, 2, 2, 1, 2, 1], fb: .3, zoom: 1.004,
  flv: [1.2, .4, .6], aff: [.3, .4, .1, .5, .4, .5, .3, .6], src: `
vec3 gen(vec2 p){
  p *= 3.;
  float t = u_mtime * .6;
  vec2 c1 = vec2(sin(t * .31), cos(t * .47)) * 1.5;
  vec2 c2 = vec2(cos(t * .23), sin(t * .37)) * 1.7;
  float v = sin(p.x * 1.3 + t) + sin(p.y * 1.7 - t * .8) + sin((p.x + p.y) * .9 + t * .6)
          + sin(length(p - c1) * 3. - t * 1.5) + sin(length(p - c2) * 2.6 + t * 1.1);
  v += u_bass * .8 * sin(length(p) * 4. - u_time * 6.);
  float f = v * .2;
  float lv = v * 1.2;
  float d = abs(fract(lv) - .5);
  float fw = fwidth(lv) + 1e-5;
  float ln = clamp(.9 - d / fw, 0., 1.);
  float k = floor(lv);
  vec3 col = pal(f + u_time * .03 + u_seed) * ln * (.55 + .45 * smoothstep(-2., 4., v));
  float hot = 1. - smoothstep(0., .6, abs(lv - 4.5 * sin(u_beatPos * PI * .25)));
  col += pal(f + .5) * ln * hot * (.4 + .5 * bpulse(3.) * u_kick);
  col += vec3(1.) * ln * u_hat * step(.8, hash11(k + floor(u_time * 10.))) * .4;
  col += pal(f) * ln * u_drop * bpulse(2.) * .6;
  return col * (.75 + .3 * u_level);
}`},
// ------------------------------------------------------------------ G_PNDMT: neon twin of DMT - the same diamond-lattice hyperspace tunnel, single fine rings and outlined eyes
{ name: 'G_PNDMT', neonOf: 'DMT', style: 'psy', energy: .6, cost: 1, prim: 1.1, sec: .5, xf: [8, 2, 1, 0, 0, 1, 0], fb: .45, zoom: 1.01,
  flv: [1.4, .4, .9], aff: [.6, .5, .3, .7, .5, .6, .6, .5], src: `
vec3 gen(vec2 p){
  float r = length(p), a = atan(p.y, p.x);
  float z = .3 / (r + .02) + u_mtime * 1.5;
  float aa = a / TAU * 8. + sin(z * .5 + u_time * .3) * .5 + u_mid * .35 * sin(z * 2.);
  vec2 uv = vec2(aa, z * .7);
  vec2 g = fract(uv) - .5, id = floor(uv);
  float d = abs(g.x) + abs(g.y);
  float hs = hash21(id);
  float k = d * 2. - u_mtime * .5 + hs * 2.;
  float fk = fwidth(k) + 1e-5;
  float ln = clamp(1. - abs(fract(k) - .5) / fk, 0., 1.);
  float edge = clamp(.8 - abs(.5 - d) / max(fwidth(d), 1e-5), 0., 1.);
  float fade = clamp(r * 4. - .1, 0., 1.) / (1. + max(fk - .8, 0.) * .4);
  vec3 col = pal(hs * .5 + z * .02) * ln * (.75 + .35 * bpulse(3.) * u_kick);
  col += pal(.3 + z * .02) * edge * .35;
  float eyeOn = step(.86 - .1 * u_energy, hash21(id + floor(u_beatCount)));
  float er = abs(d - .2) / max(fwidth(d), 1e-5);
  col += pal(.5 + d) * eyeOn * clamp(1.2 - er, 0., 1.) * (.7 + .4 * u_kick);
  col += pal(.6) * eyeOn * (1. - smoothstep(.04, .06, d)) * .8;
  col += vec3(1.) * ln * u_drop * bpulse(2.) * .3;
  return col * fade;
}`},
// ------------------------------------------------------------------ G_PQUASI: quasicrystal interference of N plane waves - 5/7/8/9/12-fold aperiodic lace
{ name: 'G_PQUASI', style: 'psy', energy: .45, cost: 1, prim: 1.0, sec: .8, xf: [8, 1, 1, 0, 0, 0, 1], fb: .3, zoom: 1.0,
  flv: [1.4, .5, .8], aff: [.45, .5, .2, .8, .5, .5, .3, .5], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
vec3 gen(vec2 p){
  float ni = floor(G(1.) * 5.99);
  float N = ni < .5 ? 5. : (ni < 1.5 ? 7. : (ni < 2.5 ? 8. : (ni < 3.5 ? 9. : (ni < 4.5 ? 12. : 6.))));
  float rmode = floor(G(2.) * 3.99);
  float F = mix(36., 60., G(3.));
  float mmode = floor(G(4.) * 2.99);
  float cmode = floor(G(5.) * 2.99);
  float t = u_mtime * (.5 + 1.2 * u_build) + u_seed * 7.;
  float Q = 0.;
  for(int i = 0; i < 12; i++){
    float fi = float(i);
    if(fi >= N) break;
    float a = fi * PI / N;
    vec2 k = vec2(cos(a), sin(a));
    float ph = mmode < .5 ? t : (mmode < 1.5 ? t * (mod(fi, 2.) * 2. - 1.) * (1. + fi * .1) : TAU * u_beatPos * .25 + t * .3 * sin(fi));
    Q += cos(dot(p, k) * F + ph);
  }
  Q /= N;
  vec3 hc = cmode < .5 ? pal(atan(p.y, p.x) / TAU + length(p) * .3) : (cmode < 1.5 ? pal(Q * 1.5 + p.x * .18 + .1 * t) : pal(p.x * .2 + .05 * t));
  float th = .4 + .1 * u_kick * bpulse(3.);
  vec3 col;
  if(rmode == 0.) col = hc * aal(Q, th);
  else if(rmode == 1.) col = hc * smoothstep(.52, .62, Q) * .9 + pal(.5) * aal(Q - .3, .4) * .3;
  else if(rmode == 2.) col = hc * aal(Q - .25, th) + pal(.4 + Q) * aal(Q + .25, th * .7) * .6;
  else col = hc * aal(Q - .3, th) + pal(.6) * aal(Q + .1, th * .6) * .35;
  float ring = exp(-abs(fract(length(p) * .8 - u_beatPos * .25) - .5) * 9.);
  col *= .6 + .5 * ring * (.3 + .5 * u_kick * bpulse(2.)) + .15 * u_mid;
  col += vec3(1.) * smoothstep(.8, .9, Q) * u_hat * .5;
  col += hc * aal(Q - .1, 1.5) * u_drop * bpulse(2.) * .5;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PSUPER: Gielis superformula shells nested to infinity - stars, gears, flowers, pinched polygons
{ name: 'G_PSUPER', style: 'psy', energy: .45, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.003,
  flv: [1.4, .4, .8], aff: [.45, .5, .2, .6, .5, .4, .3, .7], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
float sfR(float th, float m, vec3 n){
  float a = pow(abs(cos(m * th * .25)), n.y) + pow(abs(sin(m * th * .25)), n.z);
  return pow(max(a, 1e-4), -.5 / n.x);
}
vec3 gen(vec2 p){
  float m = 2. * (2. + floor(G(1.) * 3.99));
  float ps = floor(G(2.) * 4.99);
  vec3 n = ps < .5 ? vec3(.7, .9, .9) : (ps < 1.5 ? vec3(2., 4., 4.) : (ps < 2.5 ? vec3(1., 1., 1.) : (ps < 3.5 ? vec3(.6, 2.5, 1.2) : vec3(8., 3., 3.))));
  float lay = floor(G(3.) * 2.99);
  float twist = (G(4.) - .5) * .5;
  float rmode = floor(G(5.) * 2.99);
  float ratio = mix(1.18, 1.45, G(6.));
  float t = u_mtime * (.4 + 1. * u_build);
  vec2 q = p;
  if(lay == 1.) q.x -= floor(q.x / 1.19 + .5) * 1.19;
  if(lay == 2.){ q.x -= floor(q.x / .72 + .5) * .72; q *= 1.6; }
  float r = length(q), a = atan(q.y, q.x);
  float lr = log(max(r, 1e-4)) / log(ratio);
  float zoom = t * .35 + u_seed * 3.;
  float best = 1e9, bk = 0.;
  float k0 = floor(lr + zoom - log(.14) / log(ratio));
  for(int j = -2; j <= 2; j++){
    float k = k0 + float(j);
    float rot0 = k * twist + t * .05 * (mod(k, 2.) * 2. - 1.);
    float R = sfR(a + rot0, m, n);
    float sc = pow(ratio, k - zoom) * .14;
    float f = log(max(r, 1e-5) / (R * sc));
    if(abs(f) < abs(best)){ best = f; bk = k; }
  }
  float pw = fwidth(q.x);
  float th = pw * (.38 + .1 * u_kick * bpulse(3.));
  float fwb = fwidth(best) + 1e-5;
  float ln = clamp(.4 + .1 * u_kick * bpulse(3.) + .5 - abs(best) / fwb, 0., 1.);
  if(rmode == 1.) ln *= smoothstep(.15, .35, abs(fract(a * m * 1.5 / TAU + t * .2) - .5)) * 1.3;
  vec3 col = pal(bk * .09 + a * .05) * ln;
  if(rmode == 2.) col += pal(bk * .09 + .5) * clamp(.9 - abs(best - fwb * 5.) / fwb, 0., 1.) * .3;
  float hi = exp(-abs(mod(bk, 8.) - mod(floor(u_beatPos), 8.)) * 1.2) * bpulse(2.);
  col *= .65 + .5 * hi * (.3 + .6 * u_kick) + .15 * u_mid;
  col *= smoothstep(.02, .14, r) * (lay > .5 ? 1. - smoothstep(lay > 1.5 ? .52 : .55, lay > 1.5 ? .58 : .6, r) : 1.);
  col += vec3(1.) * ln * u_hat * step(.85, hash11(bk + floor(u_time * 10.))) * .5;
  col += pal(bk * .09) * ln * u_drop * bpulse(2.) * .5;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PWHIRL: pursuit-polygon whirls - nested rotating squares / hexagons tiled with alternating chirality
{ name: 'G_PWHIRL', style: 'psy', energy: .45, cost: 2, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.3, .6, .7], aff: [.45, .5, .2, .7, .5, .4, .3, .3], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
vec3 gen(vec2 p){
  float hex = step(.5, G(1.));
  float lam = mix(.12, .3, G(2.));
  float alt = step(.4, G(3.));
  float rmode = floor(G(4.) * 2.99);
  float S = mix(1.5, 2.4, G(5.));
  float stride = mix(.03, .09, G(6.));
  float n = hex > .5 ? 6. : 4.;
  lam *= hex > .5 ? 1.5 : 1.;
  float t = u_mtime * (.5 + 1.2 * u_build) + u_seed * 4.;
  vec2 x = p * S;
  vec2 q; vec2 id;
  if(hex > .5){
    vec2 rr = vec2(1., 1.7320508), h = rr * .5;
    vec2 a = mod(x, rr) - h, b = mod(x - h, rr) - h;
    q = dot(a, a) < dot(b, b) ? a : b;
    id = floor((x - q) * 2. + .5);
  } else { q = fract(x) - .5; id = floor(x); }
  float chir = alt > .5 ? mod(id.x + id.y, 2.) * 2. - 1. : 1.;
  q.x *= chir;
  float sa = TAU / n;
  float ap = .5;
  float s = sqrt((1. - lam) * (1. - lam) + lam * lam + 2. * lam * (1. - lam) * cos(sa));
  float beta = atan(lam * sin(sa), (1. - lam) + lam * cos(sa));
  if(hex > .5){ s *= s; beta *= 2.; }
  float r = length(q), ang = atan(q.y, q.x);
  float best = 1e9, bk = 0.;
  float ph = fract(t * .25);
  for(int i = 0; i < 28; i++){
    float k = float(i) - ph;
    float sc = ap * pow(s, k);
    if(sc < .07 || i > 6) break;
    float th = ang - k * beta;
    float rho = r * cos(mod(th + sa * .5, sa) - sa * .5);
    float d = abs(rho - sc);
    if(d < best){ best = d; bk = float(i) + floor(t * .25); }
  }
  float pw = fwidth(x.x);
  float th = pw * (.28 + .08 * u_kick * bpulse(3.));
  float ln = 1. - smoothstep(th, th + pw, best);
  if(rmode == 1.) ln *= .35 + .65 * step(mod(bk, 4.), .5);
  vec3 col = pal(bk * stride + hash21(id) * .2) * ln;
  if(rmode == 2.) col *= .5 + .5 * step(.5, fract(bk * .5));
  float wave = exp(-abs(fract(length(p) * .4 - u_beatPos * .25) - .5) * 8.);
  col *= .7 + .35 * wave * (.3 + .5 * u_kick * bpulse(2.)) + .1 * u_mid;
  col += vec3(1.) * ln * u_hat * step(.88, hash21(id + floor(u_time * 9.))) * .5;
  col += pal(bk * stride + .5) * ln * u_drop * bpulse(2.) * .5;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PGIRIH: Islamic star patterns by Hankin's method - square (8-fold) or hex (12-fold), morphing contact angle
{ name: 'G_PGIRIH', style: 'psy', energy: .4, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.4, .4, .7], aff: [.4, .6, .1, .7, .4, .3, .3, .4], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
vec3 gen(vec2 p){
  float hex = step(.5, G(1.));
  float th0 = mix(.6, 1.25, G(2.));
  float rmode = floor(G(3.) * 3.99);
  float S = mix(1.6, 2.8, G(4.));
  float mmode = floor(G(5.) * 2.99);
  float t = u_mtime * (.3 + .8 * u_build) + u_seed * 5.;
  float cang = th0 + (mmode < .5 ? .25 * sin(t * .3) : (mmode < 1.5 ? .12 * sin(u_beatPos * PI * .25) : 0.));
  vec2 x = p * S;
  if(mmode == 2.) x = rot(t * .04) * x;
  vec2 q, id; float ap, phi;
  if(hex > .5){
    vec2 rr = vec2(1., 1.7320508), h = rr * .5;
    vec2 a = mod(x, rr) - h, b = mod(x - h, rr) - h;
    q = dot(a, a) < dot(b, b) ? a : b; id = floor((x - q) * 2. + .5);
    ap = .5; phi = PI / 6.;
    float r = length(q), an = atan(q.y, q.x);
    an = mod(an, PI / 3.); an = abs(an - PI / 6.);
    q = r * vec2(cos(an), sin(an));
  } else {
    q = fract(x) - .5; id = floor(x);
    q = abs(q); if(q.y > q.x) q = q.yx;
    ap = .5; phi = PI * .25;
  }
  float s = ap / (sin(cang) + cos(cang) / tan(phi));
  vec2 A = vec2(ap, 0.), B = vec2(ap - s * sin(cang), s * cos(cang));
  float d = sdSeg(q, A, B);
  float pw = fwidth(x.x);
  float th = pw * (.3 + .08 * u_kick * bpulse(3.));
  vec3 c0 = pal(length(id) * .05 + t * .01);
  float ln;
  vec3 col;
  if(rmode == 0.){ ln = 1. - smoothstep(th, th + pw, d); col = c0 * ln; }
  else if(rmode == 1.){ ln = 1. - smoothstep(th, th + pw, abs(d - .035)); col = c0 * ln + pal(.5 + length(id) * .05) * (1. - smoothstep(th * .6, th * .6 + pw, d)) * .2; }
  else if(rmode == 2.){
    ln = 1. - smoothstep(th, th + pw, d);
    float rc = length(B);
    col = c0 * ln + pal(.3 + length(id) * .05) * (1. - smoothstep(th, th + pw, abs(length(q) - rc * .55))) * .4;
  } else {
    ln = 1. - smoothstep(th, th + pw, d);
    float along = dot(q - A, normalize(B - A));
    col = c0 * ln * (.3 + .9 * smoothstep(.3, .1, abs(fract(along * 9. - t) - .5)));
  }
  float wave = exp(-abs(fract(length(id) * .12 - u_beatPos * .25) - .5) * 8.);
  col *= .65 + .5 * wave * (.3 + .6 * u_kick * bpulse(2.)) + .15 * u_mid;
  col += vec3(1.) * ln * u_hat * step(.9, hash21(id + floor(u_time * 9.))) * .5;
  col += c0 * (1. - smoothstep(th * 2., th * 2. + pw, d)) * u_drop * bpulse(2.) * .5;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PBZ: Belousov-Zhabotinsky reaction - spiral chemical waves from several pacemakers colliding
{ name: 'G_PBZ', style: 'psy', energy: .45, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.4, .3, .7], aff: [.45, .5, .2, .7, .5, .5, .4, .9], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
vec3 gen(vec2 p){
  float N = 3. + floor(G(1.) * 4.99);
  float arms = 1. + floor(G(2.) * 2.99);
  float chi = floor(G(3.) * 2.99);
  float lam = mix(.06, .1, G(4.));
  float rmode = floor(G(5.) * 2.99);
  float gs = floor(G(6.) * 50.);
  float t = u_mtime * (.5 + 1.2 * u_build) + u_seed * 6.;
  float best = 1e9, sec = 1e9; float ph = 0., ci = 0.;
  for(int i = 0; i < 7; i++){
    float fi = float(i);
    if(fi >= N) break;
    vec2 c = vec2((fi + .5) / N * 3.4 - 1.7 + .15 * sin(fi * 7.1 + t * .1), (hash11(fi * 3.3 + gs) - .5) * .7 + .05 * cos(t * .13 + fi));
    vec2 v = p - c;
    float r = length(v);
    float sgn = chi < .5 ? 1. : (chi < 1.5 ? mod(fi, 2.) * 2. - 1. : (hash11(fi + 9. + gs) > .5 ? 1. : -1.));
    if(r < best){ sec = best; best = r; ci = fi; ph = r / lam - sgn * arms * atan(v.y, v.x) / TAU - t; }
    else if(r < sec) sec = r;
  }
  float w = fract(ph);
  float fw = min(fwidth(ph), fwidth(fract(ph + .5))) + 1e-5;
  float th = .4 + .1 * u_kick * bpulse(3.);
  float d = min(w, 1. - w);
  float ln = clamp(th + .5 - d / fw, 0., 1.);
  vec3 c0 = pal(ci * .17 + best * .3);
  vec3 col;
  if(rmode == 0.) col = c0 * ln;
  else if(rmode == 1.){ float d2 = abs(w - .5); col = c0 * ln + pal(ci * .17 + .5) * clamp(.9 - d2 / fw, 0., 1.) * .4; }
  else col = c0 * ln * (.4 + .8 * smoothstep(.3, .1, abs(fract(atan(p.y - .0, p.x) * 0. + best * 6. - t * .5) - .5)));
  float seam = 1. - smoothstep(0., fwidth(sec - best) * 1.5, sec - best);
  col += pal(.5) * seam * .25;
  col *= .7 + .25 * bpulse(3.) * u_kick + .15 * u_mid;
  col *= smoothstep(.0, .03, best);
  col += vec3(1.) * ln * u_hat * step(.88, hash11(floor(ph) + ci * 9. + floor(u_time * 10.))) * .5;
  col += c0 * clamp(1.5 - d / fw, 0., 1.) * u_drop * bpulse(2.) * .5;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PFIELD: complex phase portrait - field lines and equipotentials of drifting charges
{ name: 'G_PFIELD', style: 'psy', energy: .45, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.2, .6, .7], aff: [.45, .5, .2, .6, .5, .5, .4, .4], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
vec3 gen(vec2 p){
  float N = 2. + floor(G(1.) * 4.99);
  float sgnM = floor(G(2.) * 2.99);
  float lay = floor(G(3.) * 2.99);
  float rmode = floor(G(4.) * 2.99);
  float K = 6. + 2. * floor(G(5.) * 4.99);
  float gs = floor(G(6.) * 40.);
  float t = u_mtime * (.4 + 1. * u_build) + u_seed * 5.;
  float arg = 0., lmag = 0., dmin = 1e9;
  for(int i = 0; i < 6; i++){
    float fi = float(i);
    if(fi >= N) break;
    vec2 c;
    if(lay < .5) c = vec2((fi + .5) / N * 3. - 1.5, .18 * sin(t * .4 + fi * 2.));
    else if(lay < 1.5){ float a = fi / N * TAU + t * .15; c = vec2(cos(a) * .95, sin(a) * .32); }
    else c = vec2(sin(t * .21 + fi * 2.4) * 1.4, sin(t * .17 + fi * 1.7) * .32);
    float q = sgnM < .5 ? (mod(fi, 2.) * 2. - 1.) : (sgnM < 1.5 ? 1. : (hash11(fi + gs) > .5 ? 1. : -2.));
    vec2 v = p - c;
    arg += q * atan(v.y, v.x);
    lmag += q * log(length(v));
    dmin = min(dmin, length(v));
  }
  float A = arg / TAU * K;
  float fa = min(fwidth(A), fwidth(fract(A + .5))) + 1e-5;
  float da = min(fract(A), 1. - fract(A));
  float E = lmag * 1.6 - t * .5;
  float fe = fwidth(E) + 1e-5;
  float de = min(fract(E), 1. - fract(E));
  float th = .5 + .15 * u_kick * bpulse(3.);
  float lnA = clamp(th + .5 - da / fa, 0., 1.) / (1. + fa * 2.);
  float lnE = clamp(th + .5 - de / fe, 0., 1.) / (1. + fe * 2.);
  vec3 cA = pal(floor(A) / K * .5 + t * .01);
  vec3 cE = pal(.5 + floor(E) * .08);
  vec3 col;
  if(rmode < .5) col = cA * lnA + cE * lnE * .35;
  else if(rmode < 1.5) col = cE * lnE + cA * lnA * .3;
  else col = (cA + cE) * lnA * lnE + cA * lnA * .25 + cE * lnE * .25;
  col *= .7 + .4 * exp(-abs(fract(E * .25 - u_beatPos * .25) - .5) * 8.) * (.3 + .6 * u_kick * bpulse(2.)) + .15 * u_mid;
  col += pal(.2) * (1. - smoothstep(.012, .016, dmin)) * (.6 + .5 * bpulse(3.) * u_kick);
  col += vec3(1.) * lnA * u_hat * step(.9, hash11(floor(A) + floor(u_time * 10.))) * .4;
  col += cA * lnA * u_drop * bpulse(2.) * .5;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PKIFS: kaleidoscopic iterated function system - folded fractal crystals with orbit-trap neon
{ name: 'G_PKIFS', style: 'psy', energy: .5, cost: 2, prim: 1.0, sec: .7, xf: [8, 1, 1, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [1.5, .5, .9], aff: [.5, .5, .3, .8, .5, .6, .5, .5], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
float kmet(vec2 z, float m){
  if(m < .5) return length(z);
  if(m < 1.5) return max(abs(z.x), abs(z.y)) * 1.2;
  if(m < 2.5) return (abs(z.x) + abs(z.y)) * .85;
  return length(z) * (1. + .3 * cos(atan(z.y, z.x) * 4.));
}
vec3 gen(vec2 p){
  float fo = 3. + floor(G(1.) * 4.99);
  float IT = 2. + floor(G(2.) * 1.99) + (1. - floor(G(5.) * 1.99)) * step(.5, G(7.));
  float sc = mix(1.6, 2.4, G(3.));
  float trap = floor(G(4.) * 3.99);
  float lay = floor(G(5.) * 1.99);
  float twist = (G(6.) - .5) * 1.2;
  float t = u_mtime * (.3 + .8 * u_build) + u_seed * 5.;
  vec2 z = p;
  float zs = lay > .5 ? 2.5 : .8;
  if(lay > .5) z.x -= floor(z.x / 1.19 + .5) * 1.19;
  z *= zs;
  z = rot(t * .07) * z;
  vec2 off = vec2(.9 + .1 * sin(t * .23), .35 + .15 * cos(t * .17));
  float pw = fwidth(p.x) * zs;
  float th = pw * (.28 + .08 * u_kick * bpulse(3.));
  vec3 col = vec3(0.);
  float dd = 1.;
  for(int i = 0; i < 5; i++){
    float fi = float(i);
    if(fi >= IT) break;
    float r = length(z), a = atan(z.y, z.x), sa = TAU / fo;
    a = mod(a, sa); a = abs(a - sa * .5);
    z = r * vec2(cos(a), sin(a));
    z = z * sc - off * (sc - 1.);
    z = rot(twist + .1 * sin(t * .3)) * z;
    dd *= sc;
    if(length(z) > 6.) break;
    float tr;
    if(trap < .5) tr = abs(length(z) - .5);
    else if(trap < 1.5) tr = abs(abs(z.y) - .25);
    else if(trap < 2.5) tr = min(abs(z.x), abs(z.y));
    else tr = abs(max(abs(z.x), abs(z.y)) - .4);
    tr /= dd;
    float ln = 1. - smoothstep(th, th + pw, tr);
    float hi = exp(-abs(fi - mod(floor(u_beatPos), IT)) * 1.5) * bpulse(2.);
    col += pal(fi * .17 + length(p) * .15 + t * .02) * ln * (.5 - fi * .13) * (1. + .5 * hi * (.3 + .6 * u_kick));
    col += vec3(1.) * ln * u_hat * step(.85, hash11(fi + floor(u_time * 10.))) * .3;
    col += pal(fi * .17 + .5) * (1. - smoothstep(th * 2., th * 2. + pw, tr)) * u_drop * bpulse(2.) * .2;
  }
  return col * (.85 + .15 * u_mid) * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PHEXTRU: hexagonal Truchet knots - closed loops of arcs, flowing light along the paths
{ name: 'G_PHEXTRU', style: 'psy', energy: .45, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 1], fb: .3, zoom: 1.0,
  flv: [1.3, .5, .7], aff: [.45, .5, .2, .7, .5, .4, .3, .6], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
vec3 gen(vec2 p){
  float S = mix(2.4, 3.8, G(1.));
  float rmode = floor(G(2.) * 3.99);
  float eye = step(.5, G(3.));
  float mmode = floor(G(4.) * 2.99);
  float stride = mix(.05, .25, G(5.));
  float gs = floor(G(6.) * 97.);
  float t = u_mtime * (.5 + 1.2 * u_build) + u_seed * 4.;
  vec2 x = p * S;
  vec2 rr = vec2(1., 1.7320508), h = rr * .5;
  vec2 a = mod(x, rr) - h, b = mod(x - h, rr) - h;
  vec2 q = dot(a, a) < dot(b, b) ? a : b;
  vec2 id = floor((x - q) * 2. + .5);
  float hs = hash21(id + gs);
  float flip = step(.5, hs);
  if(mmode == 1.){
    float fN = step(.5, hash21(id + gs + floor(u_beatPos / 4.))), fP = step(.5, hash21(id + gs + floor(u_beatPos / 4.) - 1.));
    flip = mix(fP, fN, u_tryMotion > .5 ? smoothstep(0., .25, fract(u_beatPos / 4.)) : 1.);   // try=motion: tiles turn over a beat
  }
  q = rot(flip * PI / 3.) * q;
  float best = 1e9, along = 0., ci = 0.;
  float Rc = .57735;
  for(int k = 0; k < 3; k++){
    float an = float(k) * TAU / 3. + PI / 6.;
    vec2 cn = Rc * vec2(cos(an), sin(an));
    float dist = abs(length(q - cn) - Rc * .5);
    if(dist < best){ best = dist; along = atan(q.y - cn.y, q.x - cn.x); ci = float(k); }
  }
  float pw = fwidth(x.x);
  float th = pw * (.38 + .1 * u_kick * bpulse(3.));
  float ln;
  if(rmode == 0.) ln = 1. - smoothstep(th, th + pw, best);
  else if(rmode == 1.) ln = 1. - smoothstep(th, th + pw, abs(best - .07));
  else if(rmode == 2.) ln = (1. - smoothstep(th, th + pw, best)) * (.25 + .9 * smoothstep(.3, .1, abs(fract(along * 3. / PI - t * (mmode == 2. ? 2. : .6)) - .5)));
  else ln = (1. - smoothstep(th, th + pw, abs(best - .08))) * .8 + (1. - smoothstep(th, th + pw, best)) * .4;
  if(eye > .5) ln += (1. - smoothstep(th, th + pw, abs(length(q) - .06))) * .4;
  vec3 col = pal(hs * .3 + length(id) * stride * .2 + ci * stride) * ln;
  float wave = exp(-abs(fract(p.x * .2 - u_beatPos * .25) - .5) * 9.);
  col *= .65 + .5 * wave * (.3 + .6 * u_kick * bpulse(2.)) + .15 * u_mid;
  col += vec3(1.) * ln * u_hat * step(.9, hash21(id + floor(u_time * 9.))) * .5;
  col += pal(hs + .5) * (1. - smoothstep(th * 2.5, th * 2.5 + pw, best)) * u_drop * bpulse(2.) * .5;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PORBS: a row of perfectly smooth glass spheres engraved with turning line patterns (grid / loxodrome / dots / rings)
{ name: 'G_PORBS', style: 'psy', energy: .45, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.3, .5, .8], aff: [.45, .5, .2, .5, .5, .4, .3, .4], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
float lnf(float f, float th){ float w = min(fwidth(f), fwidth(fract(f + .5))) + 1e-5; float d = min(fract(f), 1. - fract(f)); return clamp(th + .5 - d / w, 0., 1.); }
float opat(vec3 n, float pat, float dens, float th){
  float lat = asin(clamp(n.y, -1., 1.)), lon = atan(n.x, n.z);
  if(pat < .5) return max(lnf(lat / PI * dens, th), lnf(lon / TAU * dens * 2., th));
  if(pat < 1.5){ float m = log(tan(PI * .25 + clamp(lat, -1.45, 1.45) * .5)); return max(lnf((lon + m * 1.4) / TAU * dens, th), lnf((lon - m * 1.4) / TAU * dens, th) * .5); }
  if(pat < 2.5){ vec2 g = vec2(lon / TAU * dens * 2., lat / PI * dens); vec2 c = fract(g) - .5; c.x *= cos(lat); float d = length(c); return clamp(1. - (d - .12) / (fwidth(g.y) * 1.5 + 1e-4), 0., 1.); }
  return lnf((n.x * .6 + n.y * .8) * dens * .6, th);
}
vec3 gen(vec2 p){
  float M = 3. + 2. * floor(G(1.) * 2.99);
  float pat = floor(G(2.) * 3.99);
  float tilt = (G(3.) - .5) * 1.4;
  float dens = 6. + 2. * floor(G(4.) * 3.99);
  float back = step(.5, G(5.));
  float stride = mix(.1, .3, G(6.));
  float t = u_mtime * (.4 + 1. * u_build) + u_seed * 5.;
  float S = 3.56 / M;
  float id = floor(p.x / S + .5);
  vec2 q = vec2(p.x - id * S, p.y - .05 * sin(t * .5 + id * 1.3));
  float R = min(S * .42, .42) * (1. + .02 * u_bass + .01 * bpulse(3.) * u_kick);
  float r = length(q);
  float pw = fwidth(p.x);
  float th = .4 + .1 * u_kick * bpulse(3.);
  vec3 c0 = pal(id * stride + .1 * t * .1);
  vec3 col = c0 * (1. - smoothstep(pw * .5, pw * 1.5, abs(r - R)));
  {
    float z = sqrt(max(R * R - r * r, 1e-6));
    float sp = (mod(id, 2.) * 2. - 1.) * (.4 + .2 * hash11(id)) * t + id;
    for(int s = 0; s < 2; s++){
      float zz = s == 0 ? z : -z;
      float bon = s == 0 ? 1. : back;
      vec3 n = vec3(q, zz) / R;
      n.yz = rot(tilt) * n.yz;
      n.xz = rot(sp) * n.xz;
      float v = opat(n, pat, dens, th);
      float fade = smoothstep(0., .3, z / R) * step(r, R);
      col += pal(id * stride + n.y * .3 + float(s) * .5) * v * fade * (s == 0 ? .85 : .25) * bon;
    }
  }
  float wave = exp(-abs(mod(id - floor(u_beatPos), M)) * 1.2) * bpulse(2.);
  col *= .75 + .5 * wave * (.3 + .6 * u_kick) + .15 * u_mid;
  col += c0 * (1. - smoothstep(pw, pw * 3., abs(r - R))) * u_drop * bpulse(2.) * .6;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PMITOSIS: a tissue of cells dividing in time with the music - membranes pinch, nuclei split
{ name: 'G_PMITOSIS', style: 'psy', energy: .45, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 1, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.3, .3, .7], aff: [.45, .5, .2, .6, .6, .3, .3, 1.], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
vec3 gen(vec2 p){
  float S = 2. + floor(G(1.) * 2.99) * .5;
  float geo = floor(G(2.) * 2.99);
  float rmode = floor(G(3.) * 2.99);
  float sync = step(.5, G(4.));
  float nuc = floor(G(5.) * 2.99);
  float t = u_mtime * (.4 + u_build) + u_seed * 3.;
  vec2 x = p * S;
  vec2 id = floor(x);
  vec2 q = fract(x) - .5;
  float h = hash21(id + floor(u_gene * 61.));
  float cyc = u_beatPos / 8. + (sync > .5 ? 0. : h);
  float ph = fract(cyc);
  float sep = smoothstep(.15, .85, ph) * .22;
  float ax = h * PI + floor(cyc) * 1.3;
  float nd = geo < .5 ? 2. : (geo < 1.5 ? 3. : 4.);
  float F = 0., dn = 1e9;
  float r0 = .25 / sqrt(nd) * (1. + .06 * u_bass);
  for(int k = 0; k < 4; k++){
    float fk = float(k);
    if(fk >= nd) break;
    float a = ax + fk * TAU / nd;
    vec2 c = sep * vec2(cos(a), sin(a)) + .04 * vec2(sin(t + fk + h * 9.), cos(t * 1.3 + fk));
    vec2 v = q - c;
    F += r0 * r0 / max(dot(v, v), 1e-5);
    dn = min(dn, length(v));
  }
  float f = F - 1.;
  float th = .7 + .15 * u_kick * bpulse(3.);
  vec3 c0 = pal(h * .4 + floor(cyc) * .07);
  vec3 col;
  if(rmode < .5) col = c0 * aal(f, th);
  else if(rmode < 1.5) col = c0 * aal(f, th) + pal(h * .4 + .5) * aal(F - 1.6, th * .7) * .5;
  else col = c0 * aal(f, th) * (.35 + .9 * smoothstep(.3, .1, abs(fract(atan(q.y, q.x) / TAU * 18. + t * .3) - .5)));
  float pw = fwidth(x.x);
  float nr = .035 * (1. - .5 * smoothstep(.3, .6, ph) * (1. - smoothstep(.6, .9, ph)));
  if(nuc < .5) col += pal(h * .4 + .3) * (1. - smoothstep(nr - pw, nr + pw, dn)) * .9;
  else if(nuc < 1.5) col += pal(h * .4 + .3) * (1. - smoothstep(pw * .5, pw * 1.5, abs(dn - nr * 1.4))) ;
  else {
    float meta = smoothstep(.3, .45, ph) * (1. - smoothstep(.55, .7, ph));
    vec2 rq = rot(ax) * q;
    float plate = abs(rq.x) - .0;
    col += pal(h * .4 + .3) * (1. - smoothstep(pw * .5, pw * 1.5, plate)) * step(abs(rq.y), .09) * meta;
    col += pal(h * .4 + .3) * (1. - smoothstep(nr - pw, nr + pw, dn)) * (1. - meta) * .8;
  }
  col *= .7 + .5 * exp(-ph * 6.) * (.3 + .6 * u_kick) + .15 * u_mid;
  col += vec3(1.) * u_hat * aal(f, .5) * step(.9, hash21(id + floor(u_time * 9.))) * .5;
  col += c0 * aal(f, 1.5) * u_drop * bpulse(2.) * .5;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PLIQUID: 60s liquid-light-show oil blobs as neon topographic contours, two coloured oil layers
{ name: 'G_PLIQUID', style: 'psy', energy: .35, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 1, 0], fb: .4, zoom: 1.002,
  flv: [1.4, .2, .6], aff: [.35, .5, .1, .5, .4, .4, .3, .9], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
float lqf(vec2 p, float N, float mo, float t, float sd){
  float F = 0.;
  for(int i = 0; i < 8; i++){
    float fi = float(i);
    if(fi >= N) break;
    float h = hash11(fi * 7.3 + sd);
    vec2 c;
    if(mo < .5) c = vec2(sin(t * (.21 + .1 * h) + fi * 2.1) * 1.5, sin(t * (.33 + .1 * h) + fi * 1.3) * .32);
    else if(mo < 1.5){ float a = t * .2 * (mod(fi, 2.) * 2. - 1.) + fi * 2.4; c = vec2(cos(a) * (.4 + h * 1.2), sin(a) * (.15 + h * .2)); }
    else c = vec2(mod(fi / N * 3.8 + t * .08 * (.5 + h), 3.8) - 1.9, .25 * sin(t * .3 + fi * 2.));
    float R = .17 + .12 * h;
    F += exp(-dot(p - c, p - c) / (R * R));
  }
  return F;
}
vec3 gen(vec2 p){
  float N = 5. + floor(G(1.) * 3.99);
  float mo = floor(G(2.) * 2.99);
  float NC = 1. + floor(G(3.) * 2.99);
  float layers = step(.45, G(4.));
  float cmode = step(.5, G(5.));
  float t = u_mtime * (.5 + 1.2 * u_build) + u_seed * 6.;
  float th = .75 + .15 * u_kick * bpulse(3.);
  float F1 = lqf(p, N, mo, t, floor(u_gene * 30.)) * (1. + .1 * u_bass);
  float fwF = max(fwidth(F1), 1e-5);
  vec3 col = vec3(0.);
  for(int k = 0; k < 3; k++){
    float fk = float(k);
    if(fk >= NC) break;
    float lv = .35 + fk * .3;
    vec3 c = cmode < .5 ? pal(fk * .2 + .05 * t) : pal(p.x * .15 + fk * .1);
    col += c * clamp(th + .5 - abs(F1 - lv) / fwF, 0., 1.) * (1. - fk * .2);
  }
  if(layers > .5){
    float F2 = lqf(p * vec2(1., 1.2) + vec2(.3, 0.), N - 1., mod(mo + 1., 3.), t * .8 + 4., floor(u_gene * 30.) + 11.);
    col += pal(.55 + .05 * t) * aal(F2 - .5, th * .8) * .7;
  }
  float pul = exp(-abs(fract(length(p) * .5 - u_beatPos * .25) - .5) * 7.);
  col *= .75 + .4 * pul * (.3 + .6 * u_kick * bpulse(2.)) + .15 * u_mid;
  col += vec3(1.) * u_hat * aal(F1 - .35, .5) * step(.9, hash11(floor(p.x * 8.) + floor(u_time * 10.))) * .5;
  col += pal(.3) * aal(F1 - .35, 2.) * u_drop * bpulse(2.) * .5;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PROSEWINDOW: gothic rose-window tracery - lancets, mullions, foils; light sweeps the sectors on the beat
{ name: 'G_PROSEWINDOW', style: 'psy', energy: .4, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.3, .3, .7], aff: [.4, .6, .1, .6, .4, .3, .5, .3], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
vec3 gen(vec2 p){
  float n = 6. + 2. * floor(G(1.) * 5.99);
  float foil = 3. + floor(G(2.) * 3.99);
  float lay = floor(G(3.) * 2.99);
  float dbl = step(.5, G(4.));
  float rond = step(.4, G(5.));
  float stride = mix(.05, .2, G(6.));
  float t = u_mtime * (.2 + .6 * u_build) + u_seed * 3.;
  vec2 q = p; float Rw = .47, wid = 0.;
  if(lay > .5){
    float S = lay > 1.5 ? .98 : 1.19;
    wid = floor(p.x / S + .5);
    q.x = p.x - wid * S;
    if(abs(wid) > .5) Rw = lay > 1.5 ? .4 : .44;
  }
  q = rot(t * .05 * (mod(wid, 2.) * 2. - 1.)) * q;
  float r = length(q), a = atan(q.y, q.x);
  float sa = TAU / n;
  float si = floor(a / sa + .5);
  float ac = a - si * sa;
  vec2 s = r * vec2(sin(ac), cos(ac));
  float pw = fwidth(p.x);
  float d = abs(r - Rw);
  d = min(d, abs(r - Rw * .93));
  d = min(d, abs(r - Rw * .3));
  float spoke = r * abs(sin(abs(ac) - sa * .5));
  if(r > Rw * .3 && r < Rw * .93) d = min(d, spoke);
  float w = Rw * .62 * sin(sa * .5) * .72;
  float v0 = Rw * .5;
  vec2 u = vec2(abs(s.x), s.y);
  float arch = abs(length(u - vec2(-w, v0)) - 2. * w);
  if(u.y > v0 && u.y < v0 + w * 1.732) d = min(d, arch);
  if(u.y > Rw * .34 && u.y < v0) d = min(d, abs(u.x - w));
  float fr = Rw * .15, fa = TAU / foil;
  float af = mod(a + t * .1, fa) - fa * .5;
  vec2 fq = r * vec2(cos(af), sin(af));
  float fd = abs(length(fq - vec2(fr * .55, 0.)) - fr * .45);
  if(r < Rw * .3) d = min(d, fd);
  if(rond > .5){
    float sc2 = fract(a / sa * 2. + .5) - .5;
    float cusp = abs(r - Rw * (.965 - .035 * cos(sc2 * PI * 2.)));
    d = min(d, cusp);
  }
  float th = pw * (.3 + .08 * u_kick * bpulse(3.));
  float ln = 1. - smoothstep(th, th + pw, d);
  if(dbl > .5) ln = max(1. - smoothstep(th * .6, th * .6 + pw, abs(d - pw * 3.)), ln * .35);
  ln *= step(r, Rw + pw * 4.);
  if(lay < .5){
    float rr = r - Rw;
    float halo = abs(fract(log(max(rr, 1e-3) + .05) * 2.2 - t * .4) - .5);
    float hw = fwidth(log(max(rr, 1e-3) + .05) * 2.2) + 1e-5;
    float rays = abs(fract(a / sa) - .5) * r * sa;
    ln += step(Rw, r) * (clamp(.7 - halo / hw, 0., 1.) * .45 + (1. - smoothstep(th, th + pw, rays)) * .25) * exp(-rr * 1.2);
  }
  float lit = exp(-abs(mod(si - floor(u_beatPos) + 100., n)) * 1.) * bpulse(1.5);
  vec3 c0 = pal(si * stride + r * .6 + wid * .2);
  vec3 col = c0 * ln * (.65 + .6 * lit * (.3 + .6 * u_kick) + .15 * u_mid);
  col += vec3(1.) * ln * u_hat * step(.88, hash11(si + wid * 13. + floor(u_time * 10.))) * .4;
  col += c0 * (1. - smoothstep(th * 3., th * 3. + pw, d)) * step(r, Rw) * u_drop * bpulse(2.) * .4;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PRORSCHACH: mirror-symmetric inkblots drawn as neon ink-edge contours, slowly bleeding and folding
{ name: 'G_PRORSCHACH', style: 'psy', energy: .3, cost: 1, prim: 1.0, sec: .7, xf: [8, 0, 0, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [1.3, .2, .5], aff: [.3, .4, .2, .4, .3, .4, .7, .8], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
float rfbm(vec2 p){ float v = 0., a = .5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for(int i = 0; i < 4; i++){ v += a * noise(p); p = m * p; a *= .5; } return v / .9375; }
vec3 gen(vec2 p){
  float sym = floor(G(1.) * 2.99);
  float NC = 1. + floor(G(2.) * 2.99);
  float sc = mix(2.2, 4., G(3.));
  float lay = step(.5, G(4.));
  float warp = mix(.2, .6, G(5.));
  float t = u_mtime * (.12 + .4 * u_build) + u_seed * 4. + floor(u_gene * 40.) * 7.;
  vec2 q = p; float id = 0.;
  if(lay > .5){ id = floor(p.x / 1.19 + .5); q.x = p.x - id * 1.19; q *= 1.35; }
  else q.x *= .55;
  if(sym < .5) q.x = abs(q.x);
  else if(sym < 1.5) q = abs(q);
  else { float r = length(q), a = atan(q.y, q.x), s6 = TAU / 6.; a = mod(a, s6); a = abs(a - s6 * .5); q = r * vec2(cos(a), sin(a)); }
  vec2 w = vec2(rfbm(q * sc * .5 + vec2(t, id * 3.)), rfbm(q * sc * .5 + vec2(5.2, t * .8)));
  float f = rfbm(q * sc + warp * 3. * w + id * 5.);
  float blob = f * 1.4 - .25 - length(q * vec2(1.25, 1.)) * 1.25 - .05 * u_bass;
  float th = .75 + .15 * u_kick * bpulse(3.);
  vec3 col = vec3(0.);
  for(int k = 0; k < 3; k++){
    float fk = float(k);
    float lv = .0 + fk * .07;
    col += pal(fk * .25 + f * .4 + id * .15) * aal(blob - lv, th) * (1. - fk * .25) * step(fk, NC - .5);
  }
  float core = aal(blob - .2 - .03 * sin(u_beatPos * PI * .5), th * .8);
  col += pal(.6 + id * .15) * core * .6;
  col *= .75 + .4 * bpulse(3.) * u_kick * .7 + .15 * u_mid;
  col += vec3(1.) * u_hat * aal(blob, .5) * step(.85, hash11(floor(q.y * 20.) + floor(u_time * 10.))) * .4;
  col += pal(.3) * aal(blob, 1.8) * u_drop * bpulse(2.) * .5;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PSPIROGYRA: algae filaments drifting across the wall - tube walls, helical chloroplast ribbons, cell septa
{ name: 'G_PSPIROGYRA', style: 'psy', orient: true, energy: .4, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.3, .3, .6], aff: [.4, .5, .1, .5, .4, .3, .3, 1.], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
vec3 gen(vec2 p){
  float Nt = 2. + floor(G(1.) * 2.99);
  float H = 1. + floor(G(2.) * 2.99);
  float pitch = mix(4., 12., G(3.));
  float seg = mix(.18, .45, G(4.));
  float wob = mix(.02, .09, G(5.));
  float dots = step(.5, G(6.));
  float t = u_mtime * (.4 + 1. * u_build) + u_seed * 5.;
  float pw = fwidth(p.x);
  float th = pw * (.38 + .1 * u_kick * bpulse(3.));
  float sp = 1. / Nt;
  float ti = clamp(floor((p.y + .5) / sp), 0., Nt - 1.);
  float yc = -.5 + (ti + .5) * sp;
  float rt = sp * .28;
  float dir = mod(ti, 2.) * 2. - 1.;
  float xx = p.x + dir * t * .08;
  float cy = yc + wob * sin(xx * 2.3 + ti * 1.7 + t * .3);
  float slope = wob * 2.3 * cos(xx * 2.3 + ti * 1.7 + t * .3);
  float nrm = 1. / sqrt(1. + slope * slope);
  float v = (p.y - cy) * nrm;
  vec3 c0 = pal(ti * .23 + .1);
  vec3 col = c0 * (1. - smoothstep(th, th + pw, abs(abs(v) - rt)));
  float inside = step(abs(v), rt);
  float cx = fract(xx / seg);
  float wall = abs(cx - .5) * seg;
  wall = abs(min(cx, 1. - cx) * seg);
  col += c0 * (1. - smoothstep(th, th + pw, wall)) * inside * .6;
  for(int j = 0; j < 3; j++){
    float fj = float(j);
    if(fj >= H) break;
    float ph = xx * pitch * TAU / 3. - t * 1.2 * dir + fj * TAU / H;
    float vs = sin(ph) * rt * .85;
    float dvs = cos(ph) * rt * .85 * pitch * TAU / 3.;
    float front = step(0., cos(ph));
    float dd = abs(v - vs) / sqrt(1. + dvs * dvs);
    float ln = 1. - smoothstep(th * .9, th * .9 + pw, dd);
    float dt = dots > .5 ? smoothstep(.35, .15, abs(fract(ph / PI * 2.) - .5)) * .7 + .3 : 1.;
    col += pal(ti * .23 + .35 + fj * .1) * ln * inside * mix(.25, 1., front) * dt;
  }
  float nuc = length(vec2((cx - .5) * seg, v)) ;
  col += pal(ti * .23 + .6) * (1. - smoothstep(pw * .5, pw * 1.5, abs(nuc - rt * .22))) * inside * .7;
  float wave = exp(-abs(fract(xx * .25 - u_beatPos * .25 * dir) - .5) * 9.);
  col *= .7 + .5 * wave * (.3 + .6 * u_kick * bpulse(2.)) + .15 * u_mid;
  col += vec3(1.) * u_hat * (1. - smoothstep(th, th + pw, abs(abs(v) - rt))) * step(.8, hash11(floor(xx / seg) + ti * 17. + floor(u_time * 10.))) * .5;
  col += c0 * (1. - smoothstep(th * 3., th * 3. + pw, abs(abs(v) - rt))) * u_drop * bpulse(2.) * .5;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PORBITAL: atomic-orbital clouds - probability lobes as nested neon contours, superposed states rotating
{ name: 'G_PORBITAL', style: 'psy', energy: .4, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.4, .4, .7], aff: [.4, .5, .1, .5, .4, .5, .4, .5], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
float orbw(vec2 q, float m, float k, float ph){
  float r = length(q), a = atan(q.y, q.x);
  float x = r / .32;
  return pow(x, m) * exp(m * (1. - x)) * cos(m * a + ph) * cos(k * x * 2.2);
}
vec3 gen(vec2 p){
  float m = 1. + floor(G(1.) * 5.99);
  float k = floor(G(2.) * 2.99);
  float sup = step(.45, G(3.));
  float lay = floor(G(4.) * 2.99);
  float NC = 2. + floor(G(5.) * 2.99);
  float t = u_mtime * (.4 + u_build) + u_seed * 5.;
  vec2 q = p; float id = 0.;
  float sc = 1.;
  if(lay > .5){ float S = lay > 1.5 ? .89 : 1.19; id = floor(p.x / S + .5); q.x = p.x - id * S; sc = lay > 1.5 ? 1.9 : 1.45; }
  else sc = .62;
  q *= sc * (1. - .015 * u_kick * bpulse(4.));
  float psi = orbw(q, m, k, t * .3 + id);
  if(sup > .5) psi += .7 * orbw(q, m + 1., k, -t * .4 + id * 2.);
  float P = psi * psi;
  float th = .5 + .15 * u_kick * bpulse(3.);
  vec3 col = vec3(0.);
  for(int i = 0; i < 4; i++){
    float fi = float(i);
    float lv = .15 + fi * .75 / NC;
    col += pal(fi * .15 + sign(psi) * .25 + id * .2) * aal(P - lv, th) * (.6 + fi * .2) * step(fi, NC - .5);
  }
  col += pal(.5 + id * .2) * aal(psi * 20., th * .6) * .3 * smoothstep(.02, .1, length(q)) * (1. - smoothstep(.8, 1.2, length(q)));
  float wav = exp(-abs(fract(length(q) * 2. - u_beatPos * .5) - .5) * 8.);
  col *= .7 + .5 * wav * (.3 + .6 * u_kick * bpulse(2.)) + .15 * u_mid;
  col += vec3(1.) * u_hat * aal(P - .15, th) * step(.85, hash11(floor(atan(q.y, q.x) * 3.) + floor(u_time * 10.))) * .4;
  col += pal(.2 + id * .2) * aal(P - .5, 2.) * u_drop * bpulse(2.) * .5;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PSNOWFLAKE: a row of hexagonal ice crystals - dendrites, plates, sectored branches growing on the beat
{ name: 'G_PSNOWFLAKE', style: 'psy', energy: .4, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.3, .4, .7], aff: [.4, .6, .1, .6, .4, .3, .3, .5], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
vec3 gen(vec2 p){
  float M = 3. + 2. * floor(G(1.) * 2.99);
  float nb = 2. + floor(G(2.) * 3.99);
  float bl = mix(.35, .9, G(3.));
  float plate = floor(G(4.) * 2.99);
  float tip = floor(G(5.) * 2.99);
  float dbl = step(.55, G(6.));
  float ang = mix(.8, 1.2, G(7.));
  float t = u_mtime * (.3 + .8 * u_build) + u_seed * 4.;
  float S = 3.56 / M;
  float id = floor(p.x / S + .5);
  vec2 q = vec2(p.x - id * S, p.y);
  float hs = hash11(id * 5.3 + 2.);
  float R = min(S * .45, .46) * (.75 + .25 * hs);
  q = rot(t * .08 * (mod(id, 2.) * 2. - 1.) + hs * 3.) * q;
  float r = length(q), a = atan(q.y, q.x);
  a = abs(mod(a + PI / 6., PI / 3.) - PI / 6.);
  vec2 f = r * vec2(cos(a), sin(a));
  float grow = .75 + .25 * smoothstep(0., 1., fract(u_beatPos / 8.)) + .1 * u_build;
  float Rg = R * min(grow, 1.);
  float d = sdSeg(f, vec2(0.), vec2(Rg, 0.));
  vec2 bd = vec2(cos(ang), sin(ang));
  float tipd = 1e9;
  for(int k = 0; k < 5; k++){
    float fk = float(k);
    float on = step(fk, nb - .5);
    float xk = Rg * (fk + 1.) / (nb + 1.);
    float Lk = (Rg - xk) * bl * (1. - .15 * fk / nb);
    vec2 e = vec2(xk, 0.) + bd * Lk;
    float db = sdSeg(f, vec2(xk, 0.), e);
    d = min(d, on > .5 ? db : 1e9);
    tipd = min(tipd, on > .5 ? length(f - e) : 1e9);
  }
  if(plate > .5){
    float pr = Rg * (plate > 1.5 ? .42 : .22);
    float hx = f.x - pr;
    d = min(d, abs(hx) + step(abs(f.y), pr * .58) * 0. + max(abs(f.y) - pr * .58, 0.));
    d = min(d, abs(f.x - pr * .6) + max(abs(f.y) - pr * .35, 0.));
  }
  tipd = min(tipd, length(f - vec2(Rg, 0.)));
  float pw = fwidth(p.x);
  float th = pw * (.38 + .1 * u_kick * bpulse(3.));
  float ln = dbl > .5 ? 1. - smoothstep(th, th + pw, abs(d - pw * 2.5)) : 1. - smoothstep(th, th + pw, d);
  vec3 c0 = pal(id * .17 + r * 1.2);
  vec3 col = c0 * ln;
  if(tip < .5) col += pal(id * .17 + .5) * (1. - smoothstep(.006, .006 + pw, tipd)) * .9;
  else if(tip < 1.5) col += pal(id * .17 + .5) * (1. - smoothstep(th, th + pw, abs(tipd - .012))) * .8;
  float wave = exp(-abs(fract(r / R * 1.5 - u_beatPos * .5) - .5) * 8.);
  col *= .7 + .5 * wave * (.3 + .6 * u_kick * bpulse(2.)) + .15 * u_mid;
  col += vec3(1.) * (1. - smoothstep(.004, .004 + pw, tipd)) * u_hat * step(.6, hash11(id + floor(u_time * 10.)));
  col += c0 * (1. - smoothstep(th * 3., th * 3. + pw, d)) * u_drop * bpulse(2.) * .5;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PCIRCLEGRID: overlapping circle lattices - square, hex or triangle lattice; radius ratio breathes the petals
{ name: 'G_PCIRCLEGRID', style: 'psy', energy: .4, cost: 1, prim: 1.0, sec: .8, xf: [8, 1, 1, 0, 0, 0, 1], fb: .3, zoom: 1.0,
  flv: [1.3, .5, .7], aff: [.4, .5, .1, .7, .5, .3, .2, .4], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
vec3 gen(vec2 p){
  float lat = floor(G(1.) * 2.99);
  float ratio = mix(.52, .8, G(2.));
  float S = mix(2., 3.4, G(3.));
  float rmode = floor(G(4.) * 2.99);
  float two = step(.55, G(5.));
  float stride = mix(.05, .2, G(6.));
  float t = u_mtime * (.3 + .8 * u_build) + u_seed * 4.;
  vec2 x = rot(t * .02) * p * S;
  vec2 A = lat < .5 ? vec2(1., 0.) : vec2(1., 0.);
  vec2 B = lat < .5 ? vec2(0., 1.) : vec2(.5, .8660254);
  mat2 L = mat2(A, B);
  mat2 Li = inverse(L);
  vec2 g = Li * x;
  vec2 b = floor(g);
  float R = ratio * (1. + .05 * sin(u_beatPos * PI * .5) + .03 * u_bass);
  float R2 = R * .5;
  float d = 1e9, d2 = 1e9, cnt = 0.; vec2 bid = vec2(0.);
  for(int j = -1; j <= 2; j++) for(int i = -1; i <= 2; i++){
    vec2 id = b + vec2(float(i), float(j));
    vec2 c = L * id;
    if(lat > 1.5) c += (L * vec2(1. / 3., 1. / 3.)) * mod(id.x + id.y, 2.);
    float l = length(x - c);
    float dd = abs(l - R);
    if(dd < d){ d = dd; bid = id; }
    d2 = min(d2, abs(l - R2));
    cnt += step(l, R);
  }
  float pw = fwidth(x.x);
  float th = pw * (.3 + .08 * u_kick * bpulse(3.));
  float ln = 1. - smoothstep(th, th + pw, d);
  vec3 col;
  if(rmode < .5) col = pal(cnt * stride + bid.x * .03) * ln;
  else if(rmode < 1.5) col = pal(cnt * stride) * ln * (.3 + .9 * step(.5, fract(cnt * .5)));
  else col = pal(bid.y * stride + .1 * t) * ln * (.35 + .9 * smoothstep(.3, .1, abs(fract(atan(x.y - (L * bid).y, x.x - (L * bid).x) / TAU * 12. - t) - .5)));
  if(two > .5) col += pal(.5 + cnt * stride) * (1. - smoothstep(th, th + pw, d2)) * .3;
  float wave = exp(-abs(fract(length(p) * .5 - u_beatPos * .25) - .5) * 8.);
  col *= .65 + .5 * wave * (.3 + .6 * u_kick * bpulse(2.)) + .15 * u_mid;
  col += vec3(1.) * ln * u_hat * step(.9, hash21(bid + floor(u_time * 9.))) * .5;
  col += pal(cnt * stride + .3) * (1. - smoothstep(th * 3., th * 3. + pw, d)) * u_drop * bpulse(2.) * .4;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PZENTANGLE: big organic cells, each filled with its own hand-drawn-style line pattern
{ name: 'G_PZENTANGLE', style: 'psy', energy: .4, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.3, .4, .7], aff: [.4, .5, .2, .7, .4, .4, .3, .6], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
vec3 gen(vec2 p){
  float S = mix(1.6, 2.8, G(1.));
  float set = floor(G(2.) * 3.99);
  float dens = mix(20., 36., G(3.));
  float border = floor(G(4.) * 2.99);
  float cmode = step(.5, G(5.));
  float gs = floor(G(6.) * 71.);
  float t = u_mtime * (.25 + .7 * u_build) + u_seed * 4.;
  vec2 x = p * S;
  vec2 b = floor(x);
  float f1 = 1e9, f2 = 1e9; vec2 id1 = vec2(0.), c1 = vec2(0.);
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 id = b + vec2(float(i), float(j));
    vec2 h = hash22(id + gs);
    vec2 c = id + .5 + .35 * sin(t * .3 * (.5 + h) + h * TAU);
    float d = length(x - c);
    if(d < f1){ f2 = f1; f1 = d; id1 = id; c1 = c; } else if(d < f2) f2 = d;
  }
  float e = f2 - f1;
  float hc = hash21(id1 + gs);
  float kind = floor(hash21(id1 + gs + 3.1) * 4.) + set;
  kind = mod(kind, 5.);
  vec2 v = x - c1;
  float fld;
  if(kind < .5){ float a = hc * PI; fld = dot(v, vec2(cos(a), sin(a))) * dens * .25 + t; }
  else if(kind < 1.5) fld = length(v) * dens * .25 - t * 1.5;
  else if(kind < 2.5) fld = length(v) * dens * .2 + atan(v.y, v.x) / TAU * 3. - t;
  else if(kind < 3.5) fld = (abs(v.x) + abs(v.y)) * dens * .25 - t;
  else fld = v.x * dens * .25 + .8 * sin(v.y * dens * .25 + t);
  float th = .32 + .08 * u_kick * bpulse(3.);
  float ff = (kind > 1.5 && kind < 2.5 ? fwidth(length(v) * dens * .2) * 1.3 : fwidth(fld)) + 1e-5;
  float pat = clamp(th + .5 - min(fract(fld), 1. - fract(fld)) / ff, 0., 1.);
  float inner = smoothstep(.06, .1, e);
  float pw = fwidth(x.x);
  float bd;
  if(border < .5) bd = 1. - smoothstep(pw * .5, pw * 1.5, e);
  else if(border < 1.5) bd = 1. - smoothstep(pw * .5, pw * 1.5, abs(e - .05));
  else bd = (1. - smoothstep(pw * .5, pw * 1.5, e)) + (1. - smoothstep(pw * .4, pw * 1.4, abs(e - .07))) * .6;
  vec3 cc = cmode < .5 ? pal(hc) : pal(kind * .2 + .05 * t);
  float lit = step(.82, hash21(id1 + floor(u_beatPos)));
  vec3 col = cc * pat * inner * (.5 + .5 * lit * bpulse(2.) * (.4 + .6 * u_kick)) + pal(hc + .5) * bd * .8;
  col *= .85 + .15 * u_mid;
  col += vec3(1.) * pat * inner * u_hat * step(.92, hash21(id1 + floor(u_time * 9.))) * .4;
  col += cc * pat * inner * u_drop * bpulse(2.) * .4;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PCAUSTIC: bioluminescent pool - light caustic filaments tangled on the floor of a dark sea
{ name: 'G_PCAUSTIC', style: 'psy', energy: .4, cost: 1, prim: 1.0, sec: .8, xf: [6, 1, 1, 0, 1, 0, 0], fb: .4, zoom: 1.0,
  flv: [1.3, .3, .6], aff: [.4, .5, .2, .6, .4, .4, .3, .9], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
vec3 gen(vec2 p){
  float IT = 4.;
  float rmode = floor(G(1.) * 2.99);
  float sc = mix(2.6, 3.8, G(2.));
  float sym = floor(G(3.) * 2.99);
  float inten = .005;
  float lvl = mix(.05, .09, G(4.));
  float cmode = floor(G(5.) * 2.99);
  float t = u_mtime * (.25 + .7 * u_build) + u_seed * 6. + 23.;
  vec2 q = p;
  if(sym > .5 && sym < 1.5) q.x = abs(q.x);
  else if(sym > 1.5){ float r = length(q), a = atan(q.y, q.x), s6 = TAU / 6.; a = mod(a, s6); a = abs(a - s6 * .5); q = r * vec2(cos(a), sin(a)); }
  vec2 P = mod(q * sc, TAU) - 250.;
  vec2 i = P;
  float c = 1.;
  for(int n = 0; n < 5; n++){
    float fn = float(n);
    float on = step(fn, IT - .5);
    float tt = t * (1. - 3.5 / (fn + 1.));
    i = P + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += on / length(vec2(P.x / (sin(i.x + tt) / inten), P.y / (cos(i.y + tt) / inten)));
  }
  c /= IT;
  c = 1.17 - pow(c, 1.4);
  float v = pow(abs(c), 10.);
  v = clamp(v, 0., 1.4);
  vec3 cc = cmode < .5 ? pal(p.x * .2 + .05 * t) : (cmode < 1.5 ? pal(v * .5 + .2) : pal(length(p) * .6 - .05 * t));
  float th = .6 + .12 * u_kick * bpulse(3.);
  vec3 col;
  if(rmode < .5) col = cc * aal(v - lvl, th);
  else if(rmode < 1.5) col = cc * (aal(v - lvl, th) + aal(v - lvl * 2., th) * .7);
  else col = cc * aal(v - lvl, th) * .6 + pal(.5 + lvl * 3.) * aal(v - lvl * 2.5, th) * .8 + pal(.8) * aal(v - lvl * 5., th) * .7;
  col *= .8 + .3 * u_mid;
  float wave = exp(-abs(fract(p.x * .25 - u_beatPos * .25) - .5) * 8.);
  col *= .75 + .5 * wave * (.3 + .5 * u_kick * bpulse(2.));
  col += vec3(1.) * smoothstep(1.1, 1.4, v) * u_hat * .4;
  col += cc * aal(v - lvl * .5, 1.) * u_drop * bpulse(2.) * .5;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PAGATE: sliced agate geodes - concentric banded walls around a crystal-spiked core
{ name: 'G_PAGATE', style: 'psy', energy: .35, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.3, .2, .6], aff: [.35, .5, .1, .6, .3, .3, .3, .8], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
vec3 gen(vec2 p){
  float M = 3. + floor(G(1.) * 2.99);
  float shape = floor(G(2.) * 2.99);
  float bands = mix(10., 20., G(3.));
  float rmode = floor(G(4.) * 2.99);
  float spikes = step(.4, G(5.));
  float gs = floor(G(6.) * 41.);
  float t = u_mtime * (.2 + .6 * u_build) + u_seed * 4.;
  float S = 3.56 / M;
  float id = floor(p.x / S + .5);
  vec2 q = vec2(p.x - id * S, p.y);
  float hs = hash11(id + gs);
  q = rot(hs * 6. + t * .03 * (mod(id, 2.) * 2. - 1.)) * q;
  float R = min(S * .44, .46);
  float r = length(q), a = atan(q.y, q.x);
  float rho;
  if(shape < .5) rho = r / R * (1. + .12 * sin(a * 3. + hs * 6.) + .06 * sin(a * 5. + hs * 3.));
  else if(shape < 1.5){ float n = 5. + floor(hs * 3.); float sa = TAU / n; float aa = mod(a, sa) - sa * .5; rho = mix(r * cos(PI / n) / cos(aa), r, .4) / R; }
  else rho = length(q / vec2(1., .72)) / R * (1. + .1 * sin(a * 2. + hs * 9.));
  rho += .05 * (noise(q * 7. + hs * 10.) - .5);
  float pwx = fwidth(p.x);
  float pw = min(fwidth(rho), pwx / R * 2.) + 1e-5;
  float th = .4 + .1 * u_kick * bpulse(3.);
  float bfld = rho * bands + .6 * sin(rho * 13. + hs * 5.) - t * .4;
  float bfw = min(fwidth(bfld), pwx / R * bands * 3.) + 1e-5;
  float bd = min(fract(bfld), 1. - fract(bfld));
  float k = floor(bfld + .5);
  float shell = step(.32, rho) * step(rho, 1.);
  float ln;
  if(rmode < .5) ln = clamp(th + .5 - bd / bfw, 0., 1.);
  else if(rmode < 1.5) ln = clamp(th + .5 - bd / bfw, 0., 1.) * (.4 + .8 * step(.5, fract(k * .5)));
  else ln = clamp(th + .5 - bd / bfw, 0., 1.) * smoothstep(.35, .15, abs(fract(a / TAU * 60. + k * .37) - .5)) * 1.3;
  vec3 col = pal(k * .07 + id * .2 + hs) * ln * shell;
  col += pal(id * .2 + .5) * clamp(th + .5 - abs(rho - 1.) / pw, 0., 1.);
  if(spikes > .5){
    float ns = 18. + floor(hs * 14.);
    float u = abs(fract(a / TAU * ns) - .5);
    float len = .32 * (.6 + .4 * hash11(floor(a / TAU * ns) + id * 7.));
    float sp = u * r * TAU / ns - (len - r / R * R) * .0;
    float tri = abs(u - (1. - rho / len * 1.) * .25 * step(rho, len));
    col += pal(id * .2 + .8) * clamp(.8 - tri * r * TAU / ns / pwx, 0., 1.) * step(rho, len) * step(.04, rho) * .7;
  }
  float wave = exp(-abs(mod(k, 12.) - mod(floor(u_beatPos * 2.), 12.)) * 1.2) * bpulse(2.);
  col *= .7 + .5 * wave * (.3 + .6 * u_kick) + .15 * u_mid;
  col += vec3(1.) * ln * shell * u_hat * step(.9, hash11(k + id * 9. + floor(u_time * 10.))) * .5;
  col += pal(id * .2) * ln * shell * u_drop * bpulse(2.) * .4;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PCILIA: sea anemones / radiolarian crowns - rings of waving tentacles with glowing tips
{ name: 'G_PCILIA', style: 'psy', energy: .4, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.3, .3, .7], aff: [.4, .5, .1, .5, .5, .3, .3, 1.], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
vec3 gen(vec2 p){
  float M = 2. + floor(G(1.) * 3.99);
  float N = 14. + 4. * floor(G(2.) * 5.99);
  float bend = floor(G(3.) * 2.99);
  float L = mix(.55, .95, G(4.));
  float tip = floor(G(5.) * 2.99);
  float two = step(.5, G(6.));
  float t = u_mtime * (.5 + 1.2 * u_build) + u_seed * 5.;
  float S = 3.56 / M;
  float id = floor(p.x / S + .5);
  vec2 q = vec2(p.x - id * S, p.y + .04 * sin(t * .4 + id));
  float hs = hash11(id * 3.1 + 1.);
  float R = min(S * .46, .48);
  float R0 = R * .2;
  float r = length(q), a = atan(q.y, q.x);
  float x = clamp((r - R0) / (R * L - R0), 0., 1.);
  float b;
  if(bend < .5) b = .25 * sin(x * 5. - t * 2. + id) * x;
  else if(bend < 1.5) b = .6 * x * x * sin(t * .7 + id * 2.);
  else b = .35 * x * sin(x * 3. - t * 1.5 + a * 2.);
  float pw = fwidth(p.x);
  float th = pw * (.5 + .15 * u_kick * bpulse(3.));
  vec3 col = vec3(0.);
  for(int ring = 0; ring < 2; ring++){
    float fr = float(ring);
    float on = fr < .5 ? 1. : two;
    float Nr = N * (fr < .5 ? 1. : .5);
    float Lr = fr < .5 ? 1. : .55;
    float aa = a - b * (fr < .5 ? 1. : -1.2) + fr * PI / Nr;
    float u = (fract(aa * Nr / TAU) - .5) * r * TAU / Nr;
    float rend = R0 + (R * L - R0) * Lr * (.85 + .15 * hash11(floor(aa * Nr / TAU + .5) + id * 13. + fr * 7.));
    float inl = step(R0, r) * smoothstep(rend + pw, rend - pw, r);
    float lnT = (1. - smoothstep(th, th + pw, abs(u))) * inl * (1. - .5 * x);
    vec3 cc = pal(id * .23 + x * .4 + fr * .3);
    col += cc * lnT * on;
    vec2 tp = vec2(u, r - rend);
    float td = length(tp);
    if(tip < .5) col += pal(id * .23 + .6 + fr * .2) * (1. - smoothstep(.005, .005 + pw, td)) * on;
    else if(tip < 1.5) col += pal(id * .23 + .6 + fr * .2) * (1. - smoothstep(th, th + pw, abs(td - .008))) * on;
    col += vec3(1.) * (1. - smoothstep(.004, .004 + pw, td)) * u_hat * step(.7, hash11(floor(aa * Nr / TAU + .5) + floor(u_time * 10.))) * on * .7;
  }
  col += pal(id * .23 + .1) * (1. - smoothstep(th, th + pw, abs(r - R0))) ;
  col += pal(id * .23 + .4) * (1. - smoothstep(th, th + pw, abs(r - R0 * .55 * (1. + .2 * u_bass))));
  float wave = exp(-abs(mod(id - floor(u_beatPos), M)) * 1.3) * bpulse(2.);
  col *= .7 + .5 * wave * (.3 + .6 * u_kick) + .15 * u_mid;
  col += pal(id * .23) * (1. - smoothstep(th * 3., th * 3. + pw, abs(r - R0))) * u_drop * bpulse(2.) * .5;
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ G_PFFTROSE: spectrum mandala - the live FFT drawn as symmetric polar rose rings, each ring a frequency band
{ name: 'G_PFFTROSE', style: 'psy', energy: .55, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .4, zoom: 1.003,
  flv: [1.3, .6, .9], aff: [.55, .5, .3, .5, .7, .5, .3, .4], src: `
float G(float k){ return hash21(vec2(u_gene * 157.31 + k * 3.17, k * 11.7 + u_gene * 19.3)); }
float aal(float f, float th){ float w = max(fwidth(f), 1e-5); float tt = max(th, .7); return clamp(tt + .5 - abs(f) / w, 0., 1.) * min(th / tt, 1.); }
vec3 gen(vec2 p){
  float sym = 4. + 2. * floor(G(1.) * 4.99);
  float NR = 2. + floor(G(2.) * 2.99);
  float rmode = floor(G(3.) * 2.99);
  float lay = floor(G(4.) * 2.99);
  float mir = step(.5, G(5.));
  float t = u_mtime * (.2 + .6 * u_build) + u_seed * 4.;
  vec2 q = p; float id = 0., sc = 1.;
  if(lay > .5){ float S = lay > 1.5 ? .89 : 1.19; id = floor(p.x / S + .5); q.x = p.x - id * S; sc = lay > 1.5 ? 1.7 : 1.3; }
  q *= sc;
  float r = length(q), a = atan(q.y, q.x) + t * .1 * (mod(id, 2.) * 2. - 1.);
  float sa = TAU / sym;
  float u = fract(a / sa);
  if(mir > .5) u = abs(u - .5) * 2.;
  float pw = fwidth(q.x);
  float th = pw * (.7 + .15 * u_kick * bpulse(3.));
  vec3 col = vec3(0.);
  for(int k = 0; k < 4; k++){
    float fk = float(k);
    float on = step(fk, NR - .5);
    float band = (fk + id * .3) / (NR + 1.);
    float fx = band * .6 + u * .08 + .02;
    float amp = (fftAt(fx - .012) + fftAt(fx) + fftAt(fx + .012)) / 3.;
    float base = .14 + fk * .1;
    float rr = base + amp * .09 * (1. + .5 * u_kick * bpulse(3.));
    float d;
    if(rmode < .5) d = abs(r - rr);
    else if(rmode < 1.5) d = min(abs(r - rr), abs(r - base) + 1.) ;
    else d = abs(r - rr) + step(.5, fract(u * 6.)) * 1.;
    if(rmode > .5 && rmode < 1.5){
      float sp = abs(fract(u * 3.) - .5) * r * sa / 3.;
      d = min(d, sp + max(0., max(base - r, r - rr)));
    }
    float ln = 1. - smoothstep(th, th + pw, d);
    col += pal(fk * .2 + id * .15 + amp * .3) * ln * on * (.6 + .5 * amp);
    col += pal(fk * .2 + .5) * (1. - smoothstep(th * .5, th * .5 + pw, abs(r - base))) * on * .2;
  }
  col += pal(.5 + id * .15) * (1. - smoothstep(th, th + pw, abs(r - .07 * (1. + .3 * u_bass))));
  col *= .8 + .4 * bpulse(3.) * u_kick * .5 + .15 * u_mid;
  col += pal(.7) * u_hat * u_hat * (1. - smoothstep(th, th + pw, abs(r - .5 - .02 * sin(a * sym)))) * .6;
  col += pal(.3 + id * .15) * (1. - smoothstep(th * 3., th * 3. + pw, abs(r - .07))) * u_drop * bpulse(2.) * .6;
  return col * step(r, .62) * (1. - .4 * u_calm);
}`},
];

NEW.forEach(g => {
  g.flv = { psy: g.flv[0], techno: g.flv[1], peak: g.flv[2] };
  if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff;
  AEIOU.GENS.push(g);
});
})();
