// aeiou visualizer - generator expansion V: PSY family (sacred geometry, fractals, organic neon, visionary).
// All names start with P_. Each entry carries flavor weights (flv) and SMART affinity
// (aff: energy, bright, rough, dense, perc, acid, sinister, organic). Text-free, neon on black, analytic curves.
window.AEIOU = window.AEIOU || {};

(function(){
const NEW = [
// ------------------------------------------------------------------ P_SEEDLIFE: genesis - the flower of life is drawn circle by circle over a phrase
{ name: 'P_SEEDLIFE', style: 'psy', energy: .4, cost: 1, prim: 1.1, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.002,
  flv: [1.4, .2, .7], aff: [.4, .6, .1, .6, .4, .3, .2, .7], src: `
vec3 gen(vec2 p){
  float R = .1;
  p *= 1. - .03 * u_kick * bpulse(4.);
  float s3 = .8660254;
  vec2 g = vec2(p.x / R - p.y / (R * s3) * .5, p.y / (R * s3));
  vec2 b0 = floor(g);
  float fw = fwidth(p.x) * 1.5;
  float phase = mod(u_beatPos, 32.);
  float grow = phase * 1.25 + 12. * u_drop + 3. * u_build;     // circles born so far (hex rings outward)
  float lw = .0011 + .0012 * u_kick * bpulse(3.) + .0006 * u_bass;
  vec3 col = vec3(0.);
  float cnt = 0., dpt = 1e9;
  for(int j = -2; j <= 2; j++) for(int i = -2; i <= 2; i++){
    vec2 id = b0 + vec2(float(i), float(j));
    vec2 c = vec2((id.x + id.y * .5) * R, id.y * R * s3);
    float l = length(p - c);
    cnt += step(l, R);
    dpt = min(dpt, l);
    // which medallion does this circle belong to, and its birth order inside it
    float mx = clamp(floor(c.x / 1.2 + .5), -1., 1.) * 1.2;
    vec2 lc = (c - vec2(mx, 0.)) / R;
    float ring = max(abs(lc.y / s3), (abs(lc.x) + abs(lc.y / s3) * .5));   // hex ring index 0,1,2,3..
    ring = floor(ring + .5);
    float order = ring * ring * 3. + hash21(id) * max(ring * 6., 1.) * .999;
    float born = smoothstep(order, order + 1.5, grow);
    float inMed = step(ring, 2.5);
    float d = abs(l - R);
    float core = 1. - smoothstep(lw, lw + fw, d);
    float fresh = exp(-max(grow - order, 0.) * .6);                    // newborn circles flash
    float lit = inMed * born * (.55 + 1.6 * fresh) + (1. - inMed) * (.07 + .12 * u_drop * bpulse(2.));
    float glitch = step(.88, hash21(id + floor(u_time * 14.))) * u_snare;
    col += pal(ring * .12 + .05 * id.y) * core * (lit + glitch * .7) + pal(.5) * exp(-d * 160.) * .12 * inMed * born;
  }
  // petals: vesica regions inside the medallions
  vec2 mc = vec2(clamp(floor(p.x / 1.2 + .5), -1., 1.) * 1.2, 0.);
  float md = length(p - mc);
  float wave = pow(.5 + .5 * cos(TAU * (md * (2.5 + 3. * u_build) - u_beatPos * .5)), 8.);
  float petal = step(3.5, cnt) * smoothstep(.31, .29, md) * smoothstep(1., 4., grow);
  col += pal(.55 + md) * petal * (.05 + .3 * wave * (.4 + u_mid) + .35 * u_drop * bpulse(2.));
  // bounding double ring of each medallion
  float br = min(abs(md - .3), abs(md - .325));
  col += pal(.0) * (1. - smoothstep(lw, lw + fw, br)) * (.6 + 1.2 * bpulse(3.) * u_kick);
  // hat sparkle on lattice nodes
  col += vec3(1.) * (1. - smoothstep(.003, .003 + fw, dpt)) * u_hat * step(.75, hash21(floor(g + .5) + floor(u_time * 10.)));
  return col * (1. - .45 * u_calm);
}`},
// ------------------------------------------------------------------ P_APOLLO: an endless Apollonian band of tangent circles scrolling across the wall; one depth level lights per beat
{ name: 'P_APOLLO', style: 'psy', energy: .5, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.002,
  flv: [1.4, .4, .8], aff: [.5, .6, .1, .8, .4, .4, .3, .4], src: `
vec3 gen(vec2 p){
  float H = .44 * (1. + .03 * u_kick * bpulse(4.));
  vec2 z = p / H + vec2(u_mtime * .12 * (1. + u_build * 2.), 0.);
  float pz = fwidth(p.x) / H * 1.5;
  vec2 z0 = vec2(mod(z.x + 1., 2.) - 1., z.y);
  float big = length(z0);
  float s = 1., n = 0.;
  for(int i = 0; i < 24; i++){
    z.x = mod(z.x + 1., 2.) - 1.;
    z = abs(z);
    vec2 v = z - vec2(1., 1.);
    float r2 = dot(v, v);
    if(r2 >= 1.) break;
    z = vec2(1., 1.) + v / r2;
    s /= r2; n += 1.;
  }
  float d = min(abs(length(z) - 1.), abs(z.y - 1.)) / s;
  float fade = 1. / (1. + n * .1);
  float lw = pz * (.3 + .7 * u_kick * bpulse(3.));
  float wave = exp(-abs(fract(p.x * .25 - u_beatPos * .25) - .5) * 14.);
  float inside = max(step(length(z), 1.), step(1., z.y));
  vec3 lc = pal(abs(p.y) * 1.1 + .15 * sin(p.x * .7 + u_mtime * .1));
  vec3 col = lc * (1. - smoothstep(lw, lw + pz, d)) * (.5 + 1.2 * wave * (.4 + u_kick)) * fade;
  col += lc * exp(-d / pz * .3) * .06 * fade;
  float bigIn = smoothstep(1., 1. - pz, big);
  col += pal(.5) * bigIn * (.02 + .1 * pow(big, 6.) * (1. + 2. * bpulse(3.) * u_kick)) * (1. - u_calm);
  float bring = 1. - smoothstep(lw, lw + pz, abs(big - .82 - .06 * u_bass));
  col += pal(.6) * bring * bigIn * (.25 + .5 * u_mid);
  col += pal(.3) * inside * (1. - bigIn) * (.1 * u_drop * bpulse(1.5) + .03 * u_build) * fade;
  col += vec3(1.) * step(d, pz * 3.) * step(5., n) * step(.7, hash11(n + floor(u_time * 12.))) * u_hat * .5;
  float glitch = mix(1., step(.3, hash11(floor(p.x * 24.) + floor(u_time * 16.))), u_snare * .7);
  return col * glitch * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_PHYLLO: three growing sunflower heads, parastichy spirals light up
{ name: 'P_PHYLLO', style: 'psy', energy: .45, cost: 2, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.003,
  flv: [1.3, .3, .7], aff: [.5, .6, .1, .8, .5, .3, .2, .9], src: `
vec3 p03_head(vec2 p, float Rh, float spin, float hue){
  float NS = 360.;
  float c = Rh / sqrt(NS);
  float ga = 2.39996323 + .0012 * u_snare * sin(u_time * 40.);
  float gt = u_mtime * (.5 + 1.5 * u_build) + 30. * u_drop;
  float f = fract(gt), base = floor(gt);
  vec2 q = rot(spin) * p;
  float r = length(q);
  float nc = (r / c) * (r / c) - f;
  float n0 = floor(nc);
  float best = 1e9, bm = 0.;
  for(int k = -18; k < 18; k++){
    float m = n0 + float(k);
    if(m < 0.) continue;
    float n = m + f;
    float a = n * ga;
    float dd = length(q - c * sqrt(n) * vec2(cos(a), sin(a)));
    if(dd < best){ best = dd; bm = m; }
  }
  float n = bm + f, id = bm - base;
  float rn = sqrt(n / NS);
  float fade = smoothstep(1.05, .92, rn);
  float fw = fwidth(p.x) * 1.5;
  float rs = c * (.36 + .1 * rn) * (1. + .25 * u_kick * bpulse(3.) * step(abs(rn - fract(u_beatPos * .5)), .12));
  float F = mod(floor(u_beatCount / 8.), 2.) < 1. ? 21. : 34.;
  float arm = step(mod(mod(id, F) - floor(u_beatCount), 7.), .5);
  float wave = exp(-abs(rn - fract(u_beatPos * .5)) * 14.);
  float ring = 1. - smoothstep(.0009, .0009 + fw, abs(best - rs));
  float fill = 1. - smoothstep(rs * .55 - fw, rs * .55, best);
  vec3 col = pal(hue + rn * .35) * ring * (.45 + .9 * wave * (.4 + u_kick));
  col += pal(hue + .5) * fill * arm * (.5 + .8 * bpulse(2.)) * (.6 + u_mid);
  col += vec3(1.) * fill * u_hat * step(.93, hash11(id * 1.37 + floor(u_time * 10.)));
  // petal crown
  float ang = atan(q.y, q.x);
  float pr = Rh * (1.04 + (.16 + .06 * u_bass + .05 * u_kick) * pow(abs(cos(ang * 10.5 + u_mtime * .1)), .7));
  float pf = r - pr;
  float pe = 1. - smoothstep(.0, 1.5, abs(pf) / max(fwidth(pf), 1e-4));
  col *= fade;
  col += pal(hue + .25) * pe * step(Rh, r) * (.5 + .5 * wave);
  return col;
}
vec3 gen(vec2 p){
  float side = abs(p.x) > .72 ? sign(p.x) : 0.;
  vec2 c = vec2(side * 1.25, 0.);
  float Rh = side == 0. ? .33 : .27;
  return p03_head(p - c, Rh, u_mtime * .03 * (side == 0. ? 1. : -1.), side * .15) * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_CHLADNI: cymatic plate - the build raises the mode (tension), the drop collapses to a low mode
{ name: 'P_CHLADNI', style: 'psy', energy: .5, cost: 1, prim: 1.0, sec: .8, xf: [8, 1, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.2, .7, .9], aff: [.5, .5, .3, .7, .6, .5, .4, .3], src: `
float p05_ch(vec2 x, vec2 nm){ return cos(nm.x * PI * x.x) * cos(nm.y * PI * x.y) - cos(nm.y * PI * x.x) * cos(nm.x * PI * x.y); }
vec2 p05_mode(float b){ return vec2(1. + mod(b * 3., 4.), 2. + mod(b * 5., 5.)) + floor(u_build * 4.) * (1. - u_drop); }
vec3 gen(vec2 p){
  float bar = floor(u_beatCount / 8.);
  float band = floor(p.y * 9.);
  vec2 q = p * 2.1;
  q.x += (hash11(band + floor(u_time * 12.)) - .5) * .08 * u_snare;
  q += .025 * u_mid * sin(q.yx * 4. + u_mtime * .7);
  float m = smoothstep(.7, 1., fract(u_beatPos / 8.));
  float f = mix(p05_ch(q, p05_mode(bar)), p05_ch(q, p05_mode(bar + 1.)), m);
  float fw = max(fwidth(f), 1e-4);
  float eps = .22 * u_kick * bpulse(3.);
  float aa = abs(abs(f) - eps) / fw;
  float core = 1. - smoothstep(.6, 1.8 + u_bass, aa);
  float glow = exp(-abs(f) / fw * .12);
  vec3 c = pal(f * .2 + length(p) * .15 + bar * .13);
  vec3 col = c * (core * .95 + glow * .18);
  float grain = step(.9, hash21(floor(p * 300.) + floor(u_time * 15.))) * exp(-abs(f) / fw * .35);
  col += vec3(1.) * grain * u_hat * .8;
  col += pal(.5) * step(0., f) * (.02 + .12 * u_drop * bpulse(2.)) * (1. - u_calm);
  return col * (1. - .45 * u_calm);
}`},
// ------------------------------------------------------------------ P_DOYLE: Doyle-like spiral of circles, infinite zoom; the drop reverses the flow
{ name: 'P_DOYLE', style: 'psy', energy: .55, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .4, zoom: 1.006,
  flv: [1.3, .4, 1.], aff: [.6, .6, .1, .8, .4, .4, .3, .5], src: `
vec3 gen(vec2 p){
  float N = 11.;
  float k = N / TAU;
  float tw = .5;
  float zoom = u_mtime * (.25 + .6 * u_build) * (1. - 2. * step(.5, u_drop));
  float r = length(p), th = atan(p.y, p.x);
  float u = log(max(r, 1e-4)) * k - zoom;
  float vv = th / TAU * N + u * tw;
  vec2 cell = floor(vec2(u, vv));
  float fw = fwidth(p.x) * 1.5;
  float lw = .0012 + .0012 * u_kick * bpulse(3.);
  vec3 col = vec3(0.);
  float brad = 0., best = 1e9;
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 id = cell + vec2(float(i), float(j));
    float uc = id.x + .5, vc = id.y + .5;
    float rc = exp((uc + zoom) / k);
    float tc = (vc - uc * tw) * TAU / N;
    vec2 c = rc * vec2(cos(tc), sin(tc));
    float rad = .36 * rc * TAU / N * (1. + .12 * u_kick * bpulse(3.) + .05 * u_bass);
    float bd = length(p - c) - rad;
    if(abs(bd) < best){ best = abs(bd); brad = rad; }
    float tiny = smoothstep(fw * 3., fw * 10., rad);
    float ring = 1. - smoothstep(lw, lw + fw, abs(bd));
    float inner = 1. - smoothstep(lw, lw + fw, abs(bd + rad * .45));
    vec2 hid = vec2(id.x, mod(id.y, N));
    float arm = step(mod(hid.y - floor(u_beatCount), 4.), .5);
    float lit = step(.8 - .25 * u_drop, hash21(hid + floor(u_beatCount)));
    float fill = smoothstep(fw, -fw, bd) * smoothstep(-rad * .45 - fw, -rad * .45 + fw, bd);
    vec3 cc = pal(id.x * .07 + hid.y * .02) * ring * (.6 + .6 * u_mid);
    cc += pal(id.x * .07 + .5) * inner * (.15 + .9 * arm * bpulse(2.));
    cc += pal(id.x * .07 + .5) * fill * lit * (.12 + .35 * bpulse(3.)) * smoothstep(.16, .08, rad);
    cc += vec3(1.) * (1. - smoothstep(rad * .08, rad * .08 + fw, bd + rad)) * u_hat * step(.6, hash21(hid * 3. + floor(u_time * 8.)));
    col = max(col, cc * tiny);
  }
  return col * smoothstep(.0, .06, r) * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_BIPOLAR: Moebius grid between two poles; the build pulls the poles together, the drop flings them apart
{ name: 'P_BIPOLAR', style: 'psy', energy: .5, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [1.2, .6, .9], aff: [.5, .5, .2, .6, .4, .5, .5, .3], src: `
vec2 p07_cdiv(vec2 a, vec2 b){ return vec2(a.x * b.x + a.y * b.y, a.y * b.x - a.x * b.y) / dot(b, b); }
vec3 gen(vec2 p){
  float d = (1.0 + .08 * sin(u_mtime * .1)) * (1. - .45 * u_build) * (1. + .25 * u_drop);
  vec2 a = vec2(-d, 0.), b = vec2(d, 0.);
  vec2 w = p07_cdiv(p - a, p - b);
  float lu = log(length(w)), lv = atan(w.y, w.x);
  float K = 12. / TAU;
  float tw = .25 * sin(u_mtime * .04) + .35 * u_snare;
  vec2 g = vec2(lu * K * 1.3 - u_mtime * .45, lv * K + lu * K * tw);
  vec2 fg = max(fwidth(g), vec2(1e-4));
  vec2 dist = (.5 - abs(fract(g) - .5)) / fg;
  float lw = .5 + 1.2 * u_kick * bpulse(3.);
  vec2 core = 1. - smoothstep(vec2(lw), vec2(lw + 1.3), dist);
  float fade = smoothstep(.45, .12, max(fg.x, fg.y));
  float small = smoothstep(1.1, 1.5, abs(lu));
  float hot = step(mod(floor(g.x) - floor(u_beatCount) * 2., 8.), .5);
  vec3 col = pal(.0 + floor(g.x) * .03) * core.x * (.45 + 1.4 * hot * bpulse(2.) * (.5 + u_kick));
  col += pal(.5) * core.y * (.3 + .4 * u_mid);
  vec2 cid = floor(g);
  float cf = step(.86 - .3 * u_drop, hash21(cid + floor(u_beatCount)));
  col += pal(.5 + hash21(cid) * .3) * cf * small * (.05 + .16 * bpulse(3.)) * smoothstep(1.5, 3., min(dist.x, dist.y));
  col += vec3(1.) * core.x * core.y * u_hat * .5;
  col *= fade;
  float fw = fwidth(p.x) * 1.5;
  float pr = .02 + .015 * u_bass;
  float pd = min(abs(length(p - a) - pr), abs(length(p - b) - pr));
  col += pal(.25) * ((1. - smoothstep(.0015, .0015 + fw, pd)) * 1.2 + exp(-pd * 60.) * .3);
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_JELLY: a bioluminescent jellyfish fleet drifting across the wall; every kick is a swim stroke
{ name: 'P_JELLY', style: 'psy', energy: .35, cost: 2, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .5, zoom: 1.0,
  flv: [1.3, .2, .6], aff: [.4, .5, .1, .5, .5, .4, .3, 1.], src: `
float p08_ell(vec2 q, vec2 r){ float l = length(q / r); return (l - 1.) * l / max(length(q / (r * r)), 1e-4); }
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float fw = fwidth(p.x) * 1.5;
  float W = u_aspect + .8;
  float stroke = u_kick * bpulse(3.);
  for(int i = 0; i < 5; i++){
    float fi = float(i);
    float s = .17 + .06 * hash11(fi * 7.3);
    float x = mod(fi * W / 5. + u_mtime * .03 * (1. + .3 * hash11(fi)), W) - W * .5;
    float y = .12 + .12 * sin(u_mtime * .13 + fi * 2.1) - .06 * fi * (mod(fi, 2.) * 2. - 1.) * .5 + .03 * stroke;
    vec2 q = (p - vec2(x, y)) / s;
    if(abs(q.x) > 1.6 || q.y > 1.3 || q.y < -3.6) continue;
    vec3 c1 = pal(fi * .17), c2 = pal(fi * .17 + .45);
    float con = .16 * stroke + .05 * sin(u_mtime * 1.3 + fi);
    vec2 br = vec2(1. - con, .78 + con * .6);
    // bell: upper half ellipse, scalloped rim
    float de = p08_ell(q, br);
    float up = smoothstep(-.12, -.02, q.y);
    float bell = (1. - smoothstep(.012, .012 + fw / s, abs(de))) * up;
    float de2 = p08_ell(q - vec2(0., .05), br * vec2(.62, .58));
    float bell2 = (1. - smoothstep(.01, .01 + fw / s, abs(de2))) * smoothstep(.0, .06, q.y);
    float inside = smoothstep(.0, -.02, de) * up;
    float ang = atan(q.x, q.y + .4);
    float canal = (1. - smoothstep(.0, 1.5, abs(fract(ang * 2.2 + .5) - .5) / max(fwidth(ang * 2.2), 1e-4))) * inside * smoothstep(-.02, .3, q.y);
    float rimx = q.x / br.x;
    float scal = .045 * abs(sin(rimx * 7.85));
    float rim = (1. - smoothstep(.012, .012 + fw / s, abs(q.y + .06 + scal))) * step(abs(rimx), 1.);
    col += c1 * (bell + rim * .8) * (.8 + .4 * u_bass + .8 * stroke) + c2 * (bell2 * .5 + canal * .35 * (.4 + u_mid));
    col += c1 * inside * (.04 + .35 * u_drop * bpulse(2.) + .1 * stroke);
    // tentacles
    for(int k = 0; k < 7; k++){
      float fk = float(k);
      float x0 = (fk / 6. - .5) * 1.7 * br.x;
      float yy = -q.y - .06;
      float len = 2.2 + 1.1 * hash11(fi * 3. + fk);
      if(yy < 0. || yy > len) continue;
      float wv = x0 * (1. + .25 * yy * stroke) + sin(yy * 3.2 - u_mtime * 2. + fk * 1.7 + fi) * .12 * yy * (.6 + .5 * u_mid);
      float dd = abs(q.x - wv) * s;
      float taper = 1. - yy / len;
      float flick = mix(1., step(.4, hash11(fk + fi * 9. + floor(u_time * 20.))), u_snare);
      col += c2 * (1. - smoothstep(.0007 * taper + .0003, .0007 * taper + .0003 + fw, dd)) * taper * .9 * flick;
      float bead = fract(yy * 2. - u_mtime * .5 + fk * .3);
      col += vec3(1.) * (1. - smoothstep(.002, .002 + fw, length(vec2(dd, (bead - .5) * s * .5)))) * u_hat * taper * step(.6, hash11(fk + fi + floor(u_time * 8.)));
    }
  }
  return col * (1. - .35 * u_calm);
}`},
// ------------------------------------------------------------------ P_EYEWALL: a honeycomb wall of almond eyes that all follow one wandering light; snare = blinks
{ name: 'P_EYEWALL', style: 'psy', orient: true, energy: .45, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.3, .4, .8], aff: [.5, .5, .2, .7, .6, .4, .8, .7], src: `
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  float W = u_aspect * .5;
  vec2 tgt = vec2(sin(u_mtime * .23) * W * .85, sin(u_mtime * .31 + 1.) * .32);
  tgt += (hash22(vec2(floor(u_beatCount / 4.), 3.)) - .5) * vec2(.5, .2) * u_build;
  float RH = .34, CW = .44;
  float row = floor(p.y / RH + .5);
  float off = mod(row, 2.) * CW * .5;
  float col_i = floor((p.x - off) / CW + .5);
  vec2 ec = vec2(col_i * CW + off, row * RH);
  vec2 q = p - ec;
  vec2 id = vec2(col_i, row);
  float w = .17;
  float blink = step(.82, hash21(id + floor(u_time * 6.))) * u_snare;
  float open = clamp(.62 - .35 * u_calm + .25 * u_drop - blink + .08 * sin(u_mtime * .5 + hash21(id) * 6.), .02, .9);
  float h = open * w * .62;
  float c = (w * w - h * h) / (2. * h);
  float R = c + h;
  float dAl = max(length(q - vec2(0., -c)) - R, length(q - vec2(0., c)) - R);
  float lid = 1. - smoothstep(.0012, .0012 + fw, abs(dAl));
  float inEye = smoothstep(fw, -fw, dAl);
  vec2 look = tgt - ec;
  vec2 g = look / (length(look) + .4) * .07;
  float ri = .065 * (1. + .08 * u_bass);
  vec2 iq = q - g;
  float ir = length(iq);
  float pup = ri * (.38 + .18 * u_kick * bpulse(3.) - .1 * u_drop + .12 * u_calm);
  float fib = .5 + .5 * sin(atan(iq.y, iq.x) * 26. + hash21(id) * 9.);
  vec3 cc = pal(hash21(id) * .3 + .1);
  vec3 col = pal(.0) * lid * (.7 + .6 * bpulse(3.) * u_kick);
  col += pal(.0) * exp(-abs(dAl) * 120.) * .12;
  float iris = smoothstep(ri + fw, ri - fw, ir) * smoothstep(pup - fw, pup + fw, ir);
  col += cc * inEye * iris * (.15 + .5 * fib * (.4 + .6 * u_mid)) * (1. + u_drop);
  col += pal(.5) * inEye * (1. - smoothstep(.001, .001 + fw, abs(ir - ri))) * 1.1;
  col += pal(.5) * inEye * (1. - smoothstep(.001, .001 + fw, abs(ir - pup))) * .8;
  col += vec3(1.) * inEye * (1. - smoothstep(.006, .006 + fw, length(iq - vec2(-.015, .015)))) * (.4 + .6 * u_hat);
  // the light they all watch
  float td = length(p - tgt);
  col += pal(.3) * ((1. - smoothstep(.012, .012 + fw, td)) * 1.2 + exp(-td * 25.) * .35 * (1. + u_kick + u_drop));
  return col;
}`},
// ------------------------------------------------------------------ P_MERKABA: counter-rotating star tetrahedra; the build spins them up, the drop ignites the light body
{ name: 'P_MERKABA', style: 'psy', energy: .55, cost: 2, prim: 1.0, sec: .9, xf: [8, 1, 0, 0, 0, 0, 0], fb: .5, zoom: 1.004,
  flv: [1.3, .5, 1.], aff: [.6, .6, .2, .5, .5, .4, .4, .2], src: `
float p09_seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
float p09_ell(vec2 q, vec2 r){ float l = length(q / r); return abs((l - 1.) * l / max(length(q / (r * r)), 1e-4)); }
vec3 p09_v(int i){
  if(i == 0) return vec3(0., 1.732, 0.);
  float a = float(i) * 2.0944;
  return vec3(cos(a) * 1.633, -.577, sin(a) * 1.633);
}
vec3 p09_one(vec2 p, float S, float ph, float hue, float fw){
  float spin = u_mtime * (.25 + 1.6 * u_build) + ph;
  float sep = .25 * u_drop * bpulse(1.);
  float dA = 1e9, dB = 1e9, dv = 1e9;
  mat2 tilt = rot(.3 + .1 * sin(u_mtime * .2 + ph));
  for(int t = 0; t < 2; t++){
    float sg = t == 0 ? 1. : -1.;
    for(int e = 0; e < 6; e++){
      int a = e < 3 ? 0 : (e < 5 ? 1 : 2);
      int b = e < 3 ? e + 1 : (e < 5 ? e - 1 : 3);
      vec3 va = p09_v(a) * sg, vb = p09_v(b) * sg;
      va.xz *= rot(spin * sg + ph); vb.xz *= rot(spin * sg + ph);
      va.yz *= tilt; vb.yz *= tilt;
      vec2 A = va.xy * S / 1.732 + vec2(0., sg * sep * S), B = vb.xy * S / 1.732 + vec2(0., sg * sep * S);
      float d = p09_seg(p, A, B);
      if(t == 0) dA = min(dA, d); else dB = min(dB, d);
      dv = min(dv, length(p - A));
    }
  }
  float lw = .0013 + .0015 * u_kick * bpulse(3.);
  vec3 col = pal(hue) * ((1. - smoothstep(lw, lw + fw, dA)) + exp(-dA * 90.) * .15);
  col += pal(hue + .5) * ((1. - smoothstep(lw, lw + fw, dB)) + exp(-dB * 90.) * .15);
  col += vec3(1.) * (1. - smoothstep(.004, .004 + fw, dv)) * (.4 + .8 * u_hat + bpulse(3.) * u_kick);
  float r = length(p);
  col += pal(hue + .25) * (1. - smoothstep(.001, .001 + fw, abs(r - S))) * (.5 + .5 * u_bass);
  // two tilted great circles = exact ellipses
  float e1 = p09_ell(rot(spin * .5) * p, vec2(S, S * abs(sin(u_mtime * .2 + ph)) + .002));
  float e2 = p09_ell(rot(-spin * .5 + 1.) * p, vec2(S, S * abs(cos(u_mtime * .17 + ph)) + .002));
  col += pal(hue + .25) * (1. - smoothstep(.0008, .0008 + fw, min(e1, e2))) * (.25 + .5 * bpulse(2.));
  col += pal(hue + .5) * smoothstep(S, 0., r) * (.04 + .4 * u_drop * bpulse(1.5) + .08 * u_build);
  return col;
}
vec3 gen(vec2 p){
  float side = abs(p.x) > .75 ? sign(p.x) : 0.;
  vec2 c = vec2(side * 1.28, 0.);
  float S = (side == 0. ? .4 : .3) * (1. + .05 * u_kick * bpulse(3.));
  float tick = mix(1., step(.35, hash11(floor(u_time * 16.) + side)), u_snare * .7);
  return p09_one(p - c, S, side * 1.3, side * .12, fwidth(p.x) * 1.5) * tick * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_FRACTREE: a grove of neon fractal trees that grow over the phrase and blossom on the drop
{ name: 'P_FRACTREE', style: 'psy', orient: true, energy: .4, cost: 2, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [1.3, .2, .7], aff: [.4, .5, .2, .6, .4, .4, .3, .9], src: `
vec2 p10_tree(vec2 p, float L, float sway, out float lvl){
  vec2 q = p;
  float sc = 1., d = 1e9; lvl = 0.;
  float ang = .52 + .12 * sin(u_mtime * .3) + .06 * u_mid;
  for(int i = 0; i < 9; i++){
    float fi = float(i);
    float h = clamp(q.y / L, 0., 1.);
    float ds = length(q - vec2(0., h * L)) * sc;
    ds -= .0016 * pow(.78, fi) * (1. + u_bass);
    if(ds < d){ d = ds; lvl = fi + h; }
    q.y -= L;
    q.x = abs(q.x);
    q = rot(-ang - sway * (fi + 1.) * .03) * q;
    q /= .74; sc *= .74;
  }
  return vec2(d, length(q - vec2(0., L * .3)) * sc);
}
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float fw = fwidth(p.x) * 1.5;
  float grow = 4. + mod(u_beatPos, 32.) / 32. * 6. + 8. * u_drop + 3. * u_build;
  for(int t = 0; t < 3; t++){
    float ft = float(t);
    float xc = (ft - 1.) * 1.22;
    float L = ft == 1. ? .25 : .2;
    float lv;
    vec2 r = p10_tree(p - vec2(xc, -.52), L, sin(u_mtime * .4 + ft * 2.) * (1. + u_mid), lv);
    float d = max(r.x, 0.);
    float vis = smoothstep(grow, grow - .6, lv);
    float sap = exp(-abs(lv - fract(u_beatPos * .5) * 10.) * 2.) * (.4 + u_kick);
    vec3 c = pal(lv * .07 + ft * .1);
    col += c * ((1. - smoothstep(.0, fw, d)) * (.55 + 1.3 * sap) + exp(-d * 120.) * .12) * vis;
    float blos = smoothstep(.9, .0, (grow - 9.)) ;
    float bd = r.y;
    float bl = step(8.5, grow) * (1. - smoothstep(.003 + .004 * u_drop, .003 + .004 * u_drop + fw, bd));
    col += pal(.5 + ft * .1) * bl * (.6 + 1.2 * bpulse(3.) + u_hat * step(.5, hash21(floor(p * 90.) + floor(u_time * 9.))));
  }
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_KOCH: snowflakes crystallise one Koch iteration every bar; each new level flashes
{ name: 'P_KOCH', style: 'psy', energy: .45, cost: 2, prim: 1.0, sec: .8, xf: [8, 1, 1, 0, 0, 0, 0], fb: .35, zoom: 1.002,
  flv: [1.2, .6, .8], aff: [.5, .6, .3, .6, .5, .3, .4, .2], src: `
float p11_koch(vec2 uv, float lvl){
  uv.x = abs(uv.x);
  vec2 n = vec2(sin(PI * 5. / 6.), cos(PI * 5. / 6.));
  uv.y += tan(PI * 5. / 6.) * .5;
  float d = dot(uv - vec2(.5, 0.), n);
  uv -= max(0., d) * n * 2.;
  n = vec2(sin(PI * 2. / 3.), cos(PI * 2. / 3.));
  float sc = 1.;
  uv.x += .5;
  for(int i = 0; i < 5; i++){
    if(float(i) >= lvl) break;
    uv *= 3.; sc *= 3.;
    uv.x -= 1.5;
    uv.x = abs(uv.x);
    uv.x -= .5;
    d = dot(uv, n);
    uv -= min(0., d) * n * 2.;
  }
  return length(uv - vec2(clamp(uv.x, -1., 1.), 0.)) / sc;
}
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  float ph = mod(u_beatCount, 24.);
  float lvl = min(floor(ph / 4.), 5.);
  lvl = max(lvl, 4. * step(.5, u_drop));
  float fresh = exp(-mod(u_beatPos, 4.) * 1.5) * step(ph, 23.5);
  vec3 col = vec3(0.);
  for(int i = 0; i < 5; i++){
    float fi = float(i);
    float x = (fi - 2.) * .72;
    float S = (i == 2 ? .27 : (abs(fi - 2.) < 1.5 ? .17 : .21)) * (1. + .05 * u_kick * bpulse(3.));
    vec2 q = p - vec2(x, (abs(fi - 2.) < 1.5 && i != 2) ? .14 * (fi - 2.) : 0.);
    if(length(q) > S * 1.3) continue;
    q = rot(u_mtime * .05 * (mod(fi, 2.) * 2. - 1.) + u_drop * .5) * q;
    float d = p11_koch(q / S * .62 * vec2(1., -1.) + vec2(0., -.17), lvl) * S / .62;
    float dp = p11_koch(q / S * .62 * vec2(1., -1.) + vec2(0., -.17), max(lvl - 1., 0.)) * S / .62;
    vec3 c = pal(fi * .12 + lvl * .06);
    float lw = .0011 + .001 * u_bass;
    col += c * ((1. - smoothstep(lw, lw + fw, d)) * (.7 + 1.4 * fresh * (.5 + u_kick)) + exp(-d * 150.) * .15);
    col += pal(fi * .12 + .5) * (1. - smoothstep(.0006, .0006 + fw, dp)) * .2 * (.3 + u_mid);
    col += pal(.5) * (1. - smoothstep(.0008, .0008 + fw, abs(length(q) - S * 1.18))) * (.15 + .5 * bpulse(2.)) * (.5 + u_hat);
  }
  float flick = mix(1., .4 + .6 * step(.3, hash11(floor(u_time * 20.))), u_snare);
  return col * flick * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_NEURONS: a neural net; each beat one neuron fires and the thought ripples through the dendrites
{ name: 'P_NEURONS', style: 'psy', energy: .5, cost: 2, prim: 1.0, sec: .9, xf: [8, 0, 1, 0, 1, 0, 0], fb: .45, zoom: 1.0,
  flv: [1.1, .8, .8], aff: [.5, .5, .3, .7, .7, .5, .6, .8], src: `
vec2 p12_node(vec2 id){ return (id + .5 + .3 * sin(TAU * hash22(id) + u_mtime * .15 * (hash22(id + 3.) - .5))) * .3; }
vec3 gen(vec2 p){
  vec2 cell = floor(p / .3);
  float fw = fwidth(p.x) * 1.5;
  float b = floor(u_beatCount);
  vec2 org = p12_node(floor((hash22(vec2(b, 1.7)) - .5) * vec2(u_aspect, 1.) / .3));
  float front = fract(u_beatPos * .5) * (1.2 + 1.2 * u_build) + .02;
  vec3 col = vec3(0.);
  float dn = 1e9; vec2 nid = vec2(0.);
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 id = cell + vec2(float(i), float(j));
    vec2 a = p12_node(id);
    float da = length(p - a);
    if(da < dn){ dn = da; nid = id; }
    for(int e = 0; e < 3; e++){
      vec2 o = e == 0 ? vec2(1., 0.) : (e == 1 ? vec2(0., 1.) : vec2(1., 1.));
      vec2 bid = id + o;
      if(e == 2 && hash21(id * 1.3) < .75) continue;
      vec2 bb = p12_node(bid);
      vec2 ba = bb - a, pa = p - a;
      float L = length(ba);
      float hu = dot(pa, ba) / (L * L);
      float h = clamp(hu, 0., 1.);
      vec2 nr = vec2(-ba.y, ba.x) / L;
      float bend = (hash21(id + o * 7.) - .5) * .5 * L;
      float off = sin(h * PI) * bend * (1. + .3 * sin(u_mtime * .5 + hash21(id) * 6.) * u_mid);
      float d = abs(dot(pa, nr) - off);
      d = max(d, max(-hu, hu - 1.) * L);
      float thick = .0009 + .0006 * u_bass;
      float sig = exp(-abs(length(a + ba * h - org) - front) * 14.) * step(.001, front);
      vec3 c = pal(.0 + hash21(id + o) * .2);
      col += c * ((1. - smoothstep(thick, thick + fw, d)) * (.13 + 1.8 * sig * (.5 + u_kick)) + exp(-d * 140.) * .25 * sig);
    }
  }
  float rs = (.012 + .005 * hash21(nid)) * (1. + .35 * u_kick * bpulse(3.));
  float fired = exp(-abs(length(p12_node(nid) - org) - front) * 20.);
  col += pal(.5) * (1. - smoothstep(rs - fw, rs, dn)) * (.25 + 1.2 * fired + .7 * u_drop * bpulse(2.));
  col += pal(.5) * (1. - smoothstep(.001, .001 + fw, abs(dn - rs * 1.8))) * (.3 + .6 * u_hat);
  col *= mix(1., step(.25, hash21(nid + floor(u_time * 15.))), u_snare * .6);
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_DNA: a hatched 3D double-helix ribbon spanning the wall; a replication fork unzips it every phrase
{ name: 'P_DNA', style: 'psy', orient: true, energy: .5, cost: 1, prim: 1.0, sec: .9, xf: [8, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.1, .7, .8], aff: [.5, .6, .2, .5, .6, .4, .3, .8], src: `
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  float k = 4.2 + 2. * u_build;
  float t = u_mtime * .8;
  float ph = p.x * k + t;
  float fork = (fract(u_beatPos / 32.) * 2. - 1.) * (u_aspect * .5 + .4);
  float open = max(smoothstep(fork + .05, fork - .45, p.x), u_drop * bpulse(1.));
  float A = .21 * (1. + .08 * u_bass);
  float sepY = open * .13;
  vec3 sc[2]; float sz[2], sin_[2];
  for(int s = 0; s < 2; s++){
    float fs = float(s), sg = s == 0 ? 1. : -1.;
    float ang = ph + fs * PI;
    float y = A * sin(ang) + sg * sepY;
    float dy = A * k * cos(ang);
    float z = cos(ang);
    float d = abs(p.y - y) / sqrt(1. + dy * dy);
    float hw = .007 + .014 * (z * .5 + .5) + .004 * u_kick * bpulse(3.);
    float inside = 1. - smoothstep(hw - fw * .5, hw + fw * .5, d);
    float edge = 1. - smoothstep(.0011, .0011 + fw, abs(d - hw));
    float hv = ph * 3. + fs;
    float hatch = 1. - smoothstep(.0, 1.3, (.5 - abs(fract(hv) - .5)) / max(fwidth(hv), 1e-4));
    float lum = .3 + .7 * (z * .5 + .5);
    vec3 c = pal(fs * .5);
    sc[s] = c * (edge * 1.1 + inside * (.06 + .5 * hatch * (.5 + u_mid))) * lum;
    sz[s] = z; sin_[s] = inside;
  }
  int fi = sz[0] > sz[1] ? 0 : 1;
  int bi = 1 - fi;
  // base-pair rungs (behind the front strand)
  float rx = (floor(ph / (PI * .2)) + .5) * PI * .2;
  float xr = (rx - t) / k;
  float y1 = A * sin(rx) + sepY, y2 = -A * sin(rx) - sepY;
  float lo = min(y1, y2), hi = max(y1, y2), mid = (y1 + y2) * .5;
  float gap = open * .12 + .007;
  float inR = smoothstep(lo, lo + .01, p.y) * smoothstep(hi, hi - .01, p.y) * step(gap, abs(p.y - mid));
  float idr = floor(ph / (PI * .2));
  float wave = exp(-abs(fract(idr / 30. - u_beatPos * .25) - .5) * 16.);
  vec3 rc = pal(step(.5, hash11(idr + step(mid, p.y) * 7.)) * .5 + .25);
  float rung = (1. - smoothstep(.0022, .0022 + fw, abs(p.x - xr))) * inR * (.35 + .65 * abs(sin(rx)));
  vec3 col = sc[bi] * (1. - sin_[fi]);
  col += rc * rung * (.45 + 1.5 * wave * (.4 + u_kick)) * (1. - sin_[fi]) * (1. - sin_[bi]);
  col += sc[fi];
  // loose nucleotides drifting out of the open fork
  vec2 g = p * vec2(16., 11.) + vec2(u_mtime * .2, u_mtime * .35);
  vec2 gi = floor(g);
  float fl = step(.88, hash21(gi)) * open * smoothstep(.22, .32, abs(p.y));
  col += pal(.25 + hash21(gi) * .3) * (1. - smoothstep(.06, .06 + fwidth(g.x) * 1.5, length(fract(g) - .5))) * fl * (.4 + u_mid + u_hat);
  col *= mix(1., step(.3, hash11(floor(p.x * 30.) + floor(u_time * 18.))), u_snare * .5);
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_ORNATUNNEL: twin breathing tunnels of ornament (one per projector), each ring a different motif
{ name: 'P_ORNATUNNEL', style: 'psy', energy: .6, cost: 1, prim: 1.1, sec: .8, xf: [8, 0, 0, 0, 0, 0, 0], fb: .45, zoom: 1.008,
  flv: [1.3, .4, 1.1], aff: [.6, .6, .2, .8, .5, .4, .4, .5], src: `
vec3 gen(vec2 p){
  float side = p.x < 0. ? -1. : 1.;
  vec2 q = p - vec2(side * u_aspect * .25, 0.);
  float r = length(q), a = atan(q.y, q.x) * side;
  float N = 20.;
  float K = N / TAU;
  float breath = 1. + .07 * sin(u_beatPos * PI / 4.) + .08 * u_bass;
  float trav = u_mtime * (.6 + 1.6 * u_build) + 1.5 * u_drop + .6 * (1. - u_beat) * u_kick * .3;
  float U = -log(max(r / breath, 1e-4)) * K + trav;
  float ri = floor(U * .5);
  float spin = (mod(ri, 2.) * 2. - 1.) * u_mtime * .15;
  float V = a / TAU * N + spin + ri * .5;
  vec2 f = vec2(fract(V) - .5, (fract(U * .5) - .5) * 2.);
  float px = max(fwidth(U), 1e-4) * 1.2;
  float typ = floor(hash11(ri * 3.7 + 1.) * 4.);
  typ = mod(typ + step(.5, u_snare) * step(.6, hash11(ri + floor(u_time * 10.))), 4.);
  float d = 1e9, fillD = 1e9;
  if(typ < .5){                 // scallop arcs + dots
    float da = length(f - vec2(0., -.9)) - .75;
    d = abs(da); fillD = da;
    d = min(d, abs(length(f - vec2(0., .62)) - .14));
  } else if(typ < 1.5){         // vesica petals
    float vd = max(length(f - vec2(.42, 0.)), length(f + vec2(.42, 0.))) - .62;
    d = abs(vd); fillD = vd;
  } else if(typ < 2.5){         // beaded double line
    d = min(abs(abs(f.y) - .55), abs(length(f) - .24));
    fillD = length(f) - .24;
  } else {                      // chevrons
    float cv = f.y - (abs(f.x) * 1.6 - .4);
    d = min(abs(cv), abs(cv - .55));
    fillD = max(cv, -(cv - .55));
  }
  d = min(d, abs(abs(f.y) - 1.) * 1.);
  float depth = smoothstep(.0, .25, r) * smoothstep(.9, .62, r);
  float near = fract(U * .5 - trav * .5);
  float flash = exp(-abs(ri - floor(trav * .5) + 2.) * 1.) * bpulse(3.) * u_kick;
  float core = 1. - smoothstep(.06, .06 + px, d);
  vec3 c = pal(typ * .18 + ri * .03);
  vec3 col = c * core * (.6 + .5 * u_mid + 1.5 * flash);
  col += c * exp(-d / px * .4) * .1;
  float lit = step(.6 - .35 * u_drop, hash11(ri + floor(u_beatCount) * .7));
  col += pal(typ * .18 + .5) * smoothstep(px, -px, fillD) * lit * (.1 + .4 * bpulse(2.) + .3 * u_drop);
  col += vec3(1.) * (1. - smoothstep(.1, .1 + px, length(f - vec2(0., .62)))) * u_hat * step(.7, hash21(vec2(floor(V), ri) + floor(u_time * 9.)));
  return col * depth * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_FRASER: the Fraser spiral illusion in neon - concentric rings of tilted cords look like a spiral; the drop makes it a real spiral
{ name: 'P_FRASER', style: 'psy', energy: .5, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.004,
  flv: [1.2, .7, .9], aff: [.5, .6, .2, .8, .5, .4, .5, .2], src: `
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  float r = length(p), th = atan(p.y, p.x);
  float sp = .075 * (1. + .04 * u_bass);
  float spiral = smoothstep(.0, 1., u_drop) + .3 * u_build;
  float flow = u_mtime * .25 + .6 * (1. - u_beat) * u_kick * .2;
  float rr = r / sp + spiral * th / TAU - flow;
  float i = floor(rr + .5);
  float tr = (rr - i) * sp;
  float ri = (i + flow) * sp;
  float nseg = max(floor(TAU * max(ri, sp) / (sp * .8)), 6.);
  float u = th / TAU * nseg;
  float si = floor(u);
  float sl = (fract(u) - .5) * TAU * r / nseg;
  float tilt = .55 * (1. - 2. * mod(floor(u_beatCount / 8.), 2.) * 0.) * (1. - spiral * .7);
  vec2 q = rot(tilt) * vec2(sl, tr);
  float hw = sp * (.085 + .05 * u_kick * bpulse(3.));
  float len = TAU * r / nseg * .33;
  float d = max(abs(q.y) - hw, abs(q.x) - len);
  float seg = smoothstep(fw * .5, -fw * .5, d);
  float alt = mod(si + i, 2.);
  float wave = exp(-abs(fract(i / 12. - u_beatPos * .25) - .5) * 14.);
  vec3 c = mix(pal(.0), pal(.5), alt);
  vec3 col = c * seg * (.35 + .5 * alt + 1.2 * wave * (.4 + u_kick)) ;
  col += c * exp(-max(d, 0.) * 160.) * .08;
  // faint spiral checker background (feeds the illusion)
  float bg = mod(floor(log(r + .01) * 6. + th / TAU * 12.) + floor(th / TAU * 24.), 2.);
  col += pal(.75) * bg * .025 * (1. - seg) * (1. - u_calm);
  col += vec3(1.) * seg * u_hat * step(.92, hash21(vec2(si, i) + floor(u_time * 10.))) * .8;
  col *= mix(1., step(.25, hash11(i + floor(u_time * 15.))), u_snare * .6);
  return col * smoothstep(.02, .1, r) * (.4 + .6 * smoothstep(1.9, .4, r)) * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_CHAKRAS: seven chakra mandalas across the wall, each fed by its own spectrum band; the build raises the kundalini
{ name: 'P_CHAKRAS', style: 'psy', orient: true, energy: .5, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 0, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [1.4, .3, .9], aff: [.5, .6, .1, .6, .5, .4, .2, .6], src: `
float p17_poly(vec2 q, float k, float R){ float a = atan(q.x, q.y); float s = TAU / k; return length(q) * cos(mod(a + s * .5, s) - s * .5) - R; }
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  float SP = min(u_aspect * .5, 1.75) * 2. / 7.;
  float ci = clamp(floor(p.x / SP + 3.5), 0., 6.);
  float cx = (ci - 3.) * SP;
  float dir = mod(ci, 2.) * 2. - 1.;                                       // neighbours turn opposite ways
  float bstep = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));    // a snap forward on every beat
  float bob = u_tryMotion * SP * .12 * sin(u_mtime * .6 + ci * .9) * (.5 + .5 * u_energy); // try=motion: the balls float in a slow wave
  vec2 q = rot(u_tryMotion * dir * (u_mtime * .25 + bstep * TAU / 12.)) * (p - vec2(cx, bob));   // try=motion: each ball's symbol + petals rotate
  float r = length(q), a = atan(q.y, q.x);
  float e = fftAt(.02 + ci * .09);
  float rise = (u_build > .01 ? fract(u_beatPos / 16.) * 7.5 : -1.) ;
  float awake = max(max(step(ci, rise), u_drop), .0);
  float R = SP * .36 * (1. + .1 * e + .05 * u_kick * bpulse(3.));
  float npet = ci < .5 ? 4. : ci < 1.5 ? 6. : ci < 2.5 ? 10. : ci < 3.5 ? 12. : ci < 4.5 ? 16. : ci < 5.5 ? 2. : 32.;
  float pr = R * (1. + (.22 + .12 * e + .1 * awake) * pow(abs(cos(a * npet * .5 + u_mtime * .05 * (mod(ci, 2.) * 2. - 1.))), .6));
  float pf = r - pr;
  float pet = 1. - smoothstep(.0, 1.4, abs(pf) / max(fwidth(pf), 1e-5));
  float ring = 1. - smoothstep(.0012, .0012 + fw, abs(r - R));
  float ring2 = 1. - smoothstep(.0009, .0009 + fw, abs(r - R * .78));
  float ins = 1e9;
  if(ci < .5) ins = abs(p17_poly(q, 4., R * .5));
  else if(ci < 1.5) ins = abs(length(q - vec2(0., -R * .12)) - R * .38);
  else if(ci < 2.5) ins = abs(p17_poly(-q, 3., R * .32));
  else if(ci < 3.5) ins = min(abs(p17_poly(q, 3., R * .3)), abs(p17_poly(-q, 3., R * .3)));
  else if(ci < 4.5) ins = min(abs(p17_poly(-q, 3., R * .32)), abs(r - R * .2));
  else if(ci < 5.5) ins = min(abs(length(q * vec2(.6, 1.)) - R * .3), abs(r - R * .1));
  else ins = abs(r - R * .5 * (1. + .1 * sin(a * 16.)));
  float inl = 1. - smoothstep(.0011, .0011 + fw, ins);
  vec3 c = pal(ci / 7.);
  float glow = .35 + 1.3 * e * (.5 + u_bass) + .8 * awake;
  vec3 col = c * (pet * .8 + ring + ring2 * .5) * glow + pal(ci / 7. + .5) * inl * (.5 + .8 * awake + .5 * u_mid);
  col += c * smoothstep(R * .78, 0., r) * (.03 + .25 * awake * bpulse(2.)) ;
  // ida & pingala: two channels weaving through every chakra
  float ph = p.x / SP * PI;
  float A = SP * .5;
  for(int s = 0; s < 2; s++){
    float sg = s == 0 ? 1. : -1.;
    float y = sg * A * sin(ph + PI * .5 * 0.) * .9;
    float dy = sg * A * .9 * cos(ph) * PI / SP;
    float d = abs(p.y - y) / sqrt(1. + dy * dy);
    float onC = smoothstep(R * 1.25, R * 1.45, r);
    float kund = smoothstep(rise * SP - 3. * SP + .1, rise * SP - 3. * SP - .1, p.x) * step(0., rise);
    col += pal(sg * .25 + .5) * (1. - smoothstep(.0008, .0008 + fw, d)) * onC * (.25 + .9 * kund + .4 * u_hat);
  }
  col *= mix(1., step(.3, hash11(ci + floor(u_time * 14.))), u_snare * .5);
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_LOTUS: a lotus opens over the phrase above an ever-rippling pond; the drop is full bloom
{ name: 'P_LOTUS', style: 'psy', orient: true, energy: .35, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 0, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [1.4, .1, .7], aff: [.4, .6, .1, .5, .4, .3, .1, 1.], src: `
float p18_lens(vec2 q, float L, float W){
  q.y -= L * .5;
  float a = L * .5, b = W * .5;
  float R = (a * a + b * b) / (2. * b), c = R - b;
  return max(length(q - vec2(c, 0.)), length(q + vec2(c, 0.))) - R;
}
float p18_ell(vec2 q, vec2 r){ float l = length(q / r); return (l - 1.) * l / max(length(q / (r * r)), 1e-4); }
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  float ph = mod(u_beatPos, 32.) / 32.;
  float open = clamp(.25 + .75 * smoothstep(.0, .85, ph) + u_drop - .5 * u_calm, .1, 1.15);
  vec2 base = vec2(0., -.3);
  vec3 col = vec3(0.);
  // pond ripples: concentric ellipses expanding from the stem
  for(int i = 0; i < 10; i++){
    float fi = float(i);
    float rx = (fract((fi + u_beatPos * .25) / 10.)) * u_aspect * .62 + .05;
    float e = abs(p18_ell(p - base - vec2(0., -.04), vec2(rx, rx * .13)));
    float fade = (1. - fract((fi + u_beatPos * .25) / 10.));
    col += pal(.55) * (1. - smoothstep(.001, .001 + fw, e)) * step(p.y, base.y - .04) * fade * (.5 + .7 * u_bass + .6 * bpulse(3.) * u_kick);
  }
  // lily pads drifting across the pond
  for(int i = 0; i < 6; i++){
    float fi = float(i);
    float px = mod(fi * .61 * u_aspect + u_mtime * .02 * (1. + fi * .2), u_aspect) - u_aspect * .5;
    if(abs(px) < .45) px += sign(px + .001) * .45;
    vec2 pc = vec2(px, -.36 - .09 * hash11(fi));
    float pr = .07 + .04 * hash11(fi + 3.) + .01 * u_bass;
    vec2 pq = p - pc;
    float pe = abs(p18_ell(pq, vec2(pr, pr * .28)));
    float notch = smoothstep(.0, .02, abs(atan(pq.y / .28, pq.x) - (fi - 2.5) * .9 + .0) );
    col += pal(.4 + fi * .04) * (1. - smoothstep(.001, .001 + fw, pe)) * notch * (.5 + .4 * u_mid);
  }
  // petals: three rows painted back to front
  for(int row = 0; row < 3; row++){
    float fr = float(row);
    float n = 7. - fr * 2.;
    float L = (.58 - fr * .1) * (1. + .06 * u_kick * bpulse(3.));
    float W = L * (.42 - fr * .03);
    float spread = (1.45 - fr * .35) * open;
    for(int k = 0; k < 7; k++){
      float fk = float(k);
      if(fk >= n) break;
      float ang = (fk / (n - 1.) - .5) * spread;
      vec2 q = rot(ang) * (p - base);
      q.y *= 1.;
      float d = p18_lens(q, L, W);
      float inside = smoothstep(fw * .5, -fw * .5, d);
      float edge = 1. - smoothstep(.0012, .0012 + fw, abs(d));
      float vein = (1. - smoothstep(.0008, .0008 + fw, abs(q.x))) * step(0., q.y) * step(q.y, L * .8);
      vec3 pc = pal(fr * .14 + .05);
      float lit = .06 + .1 * fr + .3 * u_drop * bpulse(2.) + .15 * u_mid * smoothstep(0., L, q.y);
      col = mix(col, pc * (lit * smoothstep(-.0, L, q.y) + vein * .35), inside);
      col += pc * edge * (.75 + .7 * bpulse(3.) * u_kick);
    }
  }
  // the jewel at the heart + rising seeds
  float jd = length(p - base - vec2(0., .07));
  col += pal(.5) * ((1. - smoothstep(.016, .016 + fw, jd)) * (.6 + u_kick) + exp(-jd * 30.) * .3 * (.5 + u_drop));
  vec2 g = (p - base) * vec2(14., 9.) - vec2(0., u_mtime * .8);
  vec2 gi = floor(g);
  float sd = length(fract(g) - .5 - (hash22(gi) - .5) * .5);
  col += pal(.3) * (1. - smoothstep(.05, .05 + fwidth(g.x) * 1.5, sd)) * step(.93, hash21(gi)) * step(base.y + .1, p.y) * (.25 + u_hat) * open;
  return col;
}`},
// ------------------------------------------------------------------ P_DANDELION: three seed heads; over the phrase (and all at once on the drop) the seeds blow away
{ name: 'P_DANDELION', style: 'psy', orient: true, energy: .35, cost: 2, prim: 1.0, sec: .8, xf: [8, 0, 0, 0, 0, 0, 0], fb: .5, zoom: 1.0,
  flv: [1.2, .3, .9], aff: [.4, .5, .2, .6, .4, .3, .2, .9], src: `
float p19_fan(vec2 q, float ang, float L){
  // seed: thin stalk plus a fan of pappus hairs at the tip, along direction ang
  q = rot(ang) * q;
  float st = length(vec2(q.x, q.y - clamp(q.y, 0., L)));
  vec2 t = q - vec2(0., L);
  float ta = atan(t.x, t.y);
  float tr = length(t);
  float stp = .32;
  float fa = ta - floor(ta / stp + .5) * stp;
  float hair = (abs(ta) < .8 && tr < L * .2) ? tr * abs(sin(fa)) : 1e9;
  st = q.y < L * .3 ? 1e9 : st;
  return min(st, hair);
}
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  vec3 col = vec3(0.);
  float rel = clamp(pow(mod(u_beatPos, 32.) / 32., 1.6) + u_drop, 0., 1.);
  float relB = mod(u_beatPos, 32.);
  for(int h = 0; h < 3; h++){
    float fh = float(h);
    vec2 hc = vec2((fh - 1.) * 1.15, .08 + .06 * sin(fh * 2.));
    float R = (h == 1 ? .25 : .19) * (1. + .05 * u_kick * bpulse(3.));
    vec3 c = pal(fh * .15);
    // stem
    float sx = hc.x + .04 * sin((p.y - hc.y) * 3. + fh);
    float sd = p.y < hc.y ? abs(p.x - sx) : 1e9;
    col += pal(fh * .15 + .4) * (1. - smoothstep(.0015, .0015 + fw, sd)) * .5;
    vec2 q = p - hc;
    float r = length(q), a = atan(q.y, q.x);
    float N = 28.;
    float kk = floor(a / TAU * N + .5);
    float fa = kk * TAU / N;
    float hk = hash11(kk + fh * 31.);
    float gone = step(mod(kk, 3.), .5) * step(hk, rel);
    // attached seeds (polar trick, nearest filament)
    vec2 lq = rot(-fa) * q;
    float dd = 1e9;
    if(gone < .5) dd = p19_fan(q, fa - PI * .5, R * .8);
    float ripple = exp(-abs(r / R - fract(u_beatPos * .5)) * 10.);
    col += c * (1. - smoothstep(.0008, .0008 + fw, dd)) * (.45 + .9 * ripple * (.5 + u_kick) + .4 * u_bass);
    col += pal(fh * .15 + .5) * (1. - smoothstep(.012, .012 + fw, r)) * (.6 + .5 * u_kick);
    // flying seeds: every third filament can detach
    for(int j = 0; j < 16; j++){
      float fj = float(j);
      float kj = fj * 3.;
      float hj = hash11(kj + fh * 31.);
      if(hj > rel) continue;
      float tau = max(relB - hj * 32., 0.) + 8. * u_drop * (1. - hj);
      float aj = kj * TAU / N;
      vec2 dir = vec2(cos(aj), sin(aj));
      vec2 pos = hc + dir * tau * .025 + vec2(.06, .05) * tau * (1. + u_mid) + vec2(.0, .01 * sin(tau * 1.3 + fj));
      float spin = aj - PI * .5 + .3 * sin(tau * .7 + fj) * min(tau, 1.);
      spin = mix(spin, .0, min(tau * .15, .8));
      vec2 sq = p - pos;
      if(dot(sq, sq) > R * R) continue;
      float df = p19_fan(sq, spin, R * .8);
      float fade = exp(-tau * .06);
      col += mix(c, pal(.5), .5) * (1. - smoothstep(.0008, .0008 + fw, df)) * fade * (.7 + u_hat * step(.5, hash11(fj + floor(u_time * 8.))));
    }
  }
  col *= mix(1., step(.3, hash11(floor(p.y * 30.) + floor(u_time * 16.))), u_snare * .5);
  return col * (1. - .35 * u_calm);
}`},
// ------------------------------------------------------------------ P_PEARLS: Indra's net - four mirror pearls reflect each other (and three stars) infinitely
{ name: 'P_PEARLS', style: 'psy', energy: .45, cost: 2, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.002,
  flv: [1.4, .3, .8], aff: [.5, .6, .1, .7, .4, .4, .4, .4], src: `
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  float SPC = min(u_aspect * .5, 1.75) * .46;
  float R = SPC * .485 * (1. + .04 * u_kick * bpulse(3.) + .03 * u_bass + .05 * u_drop + .02 * sin(u_mtime * .3));
  vec2 z = p;
  float s = 1., n = 0., last = -1.;
  for(int i = 0; i < 20; i++){
    bool hit = false;
    for(int k = 0; k < 4; k++){
      float fk = float(k);
      vec2 c = vec2((fk - 1.5) * SPC, (mod(fk, 2.) * 2. - 1.) * .05 + .05 * sin(u_mtime * .2 + fk * 1.7));
      vec2 v = z - c;
      float r2 = dot(v, v);
      if(r2 < R * R && fk != last){
        float f = R * R / r2;
        z = c + v * f; s *= f; n += 1.; last = fk; hit = true;
        break;
      }
    }
    if(!hit) break;
  }
  float d = 1e9;
  for(int k = 0; k < 4; k++){
    float fk = float(k);
    vec2 c = vec2((fk - 1.5) * SPC, (mod(fk, 2.) * 2. - 1.) * .05 + .05 * sin(u_mtime * .2 + fk * 1.7));
    d = min(d, abs(length(z - c) - R));
  }
  float pz = fw * s;
  float lw = pz * (.4 + .6 * u_kick * bpulse(3.));
  float hot = step(abs(n - mod(floor(u_beatCount), 5.) - 1.), .5);
  vec3 lc = pal(n * .11 + last * .05);
  vec3 col = lc * (1. - smoothstep(lw, lw + pz, d)) * (.6 + 1.2 * hot * bpulse(2.)) / (1. + n * .15);
  col += lc * exp(-d / pz * .35) * .06;
  col += pal(n * .11 + .5) * step(.5, n) * (.025 + .12 * hot * bpulse(3.) * (.5 + u_mid) + .12 * u_drop) / (1. + n * .3);
  // three stars (and all their reflections)
  for(int j = 0; j < 5; j++){
    float fj = float(j);
    vec2 sp = vec2((fj - 2.) * SPC * 1.1, (mod(fj, 2.) * 2. - 1.) * .44 + .03 * sin(u_mtime * .4 + fj));
    float sd = length(z - sp);
    float sr = .016 * (1. + .8 * u_hat * step(.5, hash11(fj + floor(u_time * 8.))));
    col += pal(.25 + fj * .1) * ((1. - smoothstep(sr, sr + pz, sd)) * 1.3 + exp(-sd / sr * .7) * .25);
  }
  col *= mix(1., step(.3, hash11(n + floor(u_time * 14.))), u_snare * .6);
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_NAUTILUS: two facing nautilus shells; chambers light one per beat as the shell grows
{ name: 'P_NAUTILUS', style: 'psy', orient: true, energy: .4, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 0, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.3, .3, .7], aff: [.4, .6, .1, .6, .4, .3, .3, .8], src: `
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  float side = p.x < 0. ? -1. : 1.;
  vec2 q = p - vec2(side * min(u_aspect * .25, .95), 0.);
  q.x *= side;
  q = rot(.4 + .05 * sin(u_mtime * .2)) * q;
  q.y = -q.y * side * side;
  float b = .175;
  float Tmax = 3.35 + .2 * sin(u_mtime * .05) + .25 * u_build;
  float a = .48 / exp(b * TAU * (Tmax + 1.)) * (1. + .04 * u_kick * bpulse(3.) + .03 * u_bass);
  float r = length(q);
  float th = mod(atan(q.y, q.x), TAU);
  float nc = (log(max(r, 1e-5) / a) / b - th) / TAU;
  float m = floor(nc);
  float fr = nc - m;
  float pitch = 1. / sqrt(1. + b * b);
  float r0 = a * exp(b * (th + TAU * m)), r1 = r0 * exp(b * TAU);
  float Tc = m + th / TAU;
  float dW = min(abs(r - r0) * (Tc <= Tmax + 1. ? 1. : 1e3), abs(r - r1) * (Tc + 1. <= Tmax + 1. ? 1. : 1e3)) * pitch;
  float inShell = step(Tc, Tmax) * step(0., m);
  // septa: 12 per whorl, gently curved
  float K = 12.;
  float sv = Tc * K + .45 * sin(PI * fr) ;
  float ci = floor(sv);
  float dS = abs(fract(sv) - .5);
  dS = (.5 - dS) * TAU / K * r * .9;
  dS = dS + (1. - inShell) * 1e3;
  float lastC = floor(Tmax * K);
  float chamber = ci;
  float lit = step(abs(mod(lastC - chamber, 24.) - mod(floor(u_beatCount), 24.)), .5);
  float lw = .0012 + .001 * u_kick * bpulse(3.);
  vec3 c = pal(chamber * .02 + side * .05);
  vec3 col = c * (1. - smoothstep(lw, lw + fw, dW)) * (.8 + .4 * u_bass);
  col += pal(chamber * .02 + .5) * (1. - smoothstep(lw * .7, lw * .7 + fw, dS)) * .65;
  col += c * exp(-dW * 150.) * .12;
  col += pal(chamber * .02 + .5) * inShell * lit * (.08 + .4 * bpulse(2.) * (.5 + u_kick)) * smoothstep(.0, .2, fr) * smoothstep(1., .8, fr);
  col += pal(.3) * inShell * (.015 + .2 * u_drop * bpulse(1.5)) * fr;
  // siphuncle beads through the middle of each chamber
  float bead = length(vec2((fract(sv + .5) - .5) * TAU / K * r, (fr - .5) * (r1 - r0)));
  col += vec3(1.) * (1. - smoothstep(.15, .15 + fw / max(r * .3, 1e-4), bead / max(r * .25, 1e-4))) * inShell * (.2 + .8 * u_hat) * .6;
  col *= mix(1., step(.3, hash11(chamber + floor(u_time * 15.))), u_snare * .6);
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_TENDRIL: neon vines along both edges unfurl fiddlehead curls over the phrase
{ name: 'P_TENDRIL', style: 'psy', orient: true, energy: .35, cost: 1, prim: 1.0, sec: .9, xf: [8, 0, 1, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [1.3, .2, .6], aff: [.4, .5, .1, .5, .4, .4, .3, 1.], src: `
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  float grow = clamp(mod(u_beatPos, 32.) / 32. + u_drop + .3 * u_build, 0., 1.);
  vec3 col = vec3(0.);
  float CW = .3;
  for(int v = 0; v < 2; v++){
    float sg = v == 0 ? 1. : -1.;
    float yv = sg * (.4 + .025 * sin(p.x * 3. + u_mtime * .3 * sg));
    float dyv = sg * .075 * cos(p.x * 3. + u_mtime * .3 * sg);
    float dv = abs(p.y - yv) / sqrt(1. + dyv * dyv);
    col += pal(.1 + .1 * float(v)) * (1. - smoothstep(.0015, .0015 + fw, dv)) * (.6 + .4 * u_bass);
    float cell = floor(p.x / CW);
    for(int k = -1; k <= 1; k++){
      float ck = cell + float(k);
      float h = hash11(ck * 1.7 + float(v) * 9.);
      float ax = (ck + .5) * CW + (h - .5) * .08;
      float ay = sg * (.4 + .025 * sin(ax * 3. + u_mtime * .3 * sg));
      float R0 = (.06 + .05 * h) * (1. + .08 * u_kick * bpulse(3.)) * (.75 + .25 * grow);
      float wind = mod(ck, 2.) * 2. - 1.;
      vec2 c = vec2(ax + wind * R0 * .35, ay - sg * R0);
      vec2 d0 = vec2(ax, ay) - c;
      vec2 q = p - c;
      float r = length(q);
      float phi = atan(q.y, q.x) - atan(d0.y, d0.x);
      phi = mod(phi * wind, TAU);
      float tmax = TAU * (2.6 - 1.6 * grow) * (.9 + .2 * h);
      float rs0 = length(d0);
      float dmin = 1e9, tb = 0.;
      for(int w = 0; w < 3; w++){
        float th = phi + TAU * float(w);
        if(th > tmax) break;
        float rs = rs0 * (1. - th / tmax * .92);
        float dd = abs(r - rs);
        if(dd < dmin){ dmin = dd; tb = th / tmax; }
      }
      float thick = (.0018 * (1. - tb * .7)) * (1. + .6 * u_kick * bpulse(3.));
      vec3 cc = pal(.15 + h * .3 + tb * .2);
      float sap = exp(-abs(tb - fract(u_beatPos * .25 + h)) * 12.);
      col += cc * ((1. - smoothstep(thick, thick + fw, dmin)) * (.6 + 1.1 * sap * (.4 + u_mid)) + exp(-dmin * 140.) * .1);
      // curl tip bud
      float tipA = tmax / wind;
      vec2 tip = c + rot(-tipA) * d0 * (1. - .92);
      float td = length(p - tip);
      col += pal(.55 + h * .2) * (1. - smoothstep(.005, .005 + fw, td)) * (.5 + 1.5 * u_hat * step(.4, hash11(ck + floor(u_time * 9.))));
    }
  }
  col *= mix(1., step(.3, hash11(floor(p.x * 12.) + floor(u_time * 16.))), u_snare * .5);
  return col * (1. - .35 * u_calm);
}`},
// ------------------------------------------------------------------ P_HOPF: linked Villarceau circles of the Hopf fibration on nested tori, with light flowing along each fibre
{ name: 'P_HOPF', style: 'psy', energy: .5, cost: 2, prim: 1.0, sec: .8, xf: [8, 0, 0, 0, 0, 0, 0], fb: .45, zoom: 1.003,
  flv: [1.3, .5, .9], aff: [.5, .6, .1, .7, .4, .5, .4, .4], src: `
float p25_ell(vec2 q, vec2 r){ float l = length(q / r); return abs((l - 1.) * l / max(length(q / (r * r)), 1e-5)); }
vec3 p25_obj(vec2 p, float Rt, float sp, float hue, float fw){
  vec3 col = vec3(0.);
  float ty = 1.05 + .15 * sin(u_mtime * .11 + sp), tz = u_mtime * (.12 + .3 * u_build) + sp;
  mat2 my = rot(ty), mz = rot(tz);
  for(int t = 0; t < 2; t++){
    float ft = float(t);
    float rt = Rt * (.55 + .2 * u_drop);
    float al = asin(clamp(rt / Rt, 0., .99));
    float M = 16.;
    if(t == 1) break;
    for(int k = 0; k < 16; k++){
      float fk = float(k);
      float ph = fk / M * TAU + ft * .2;
      vec3 e1 = vec3(0., 1., 0.), e2 = vec3(cos(al), 0., sin(al));
      vec3 C = rt * e1;
      vec3 nn = cross(e1, e2);
      mat2 rz = rot(ph);
      C.xy = rz * C.xy; nn.xy = rz * nn.xy; e1.xy = rz * e1.xy; e2.xy = rz * e2.xy;
      C.xz = mz * C.xz; nn.xz = mz * nn.xz; e1.xz = mz * e1.xz; e2.xz = mz * e2.xz;
      C.yz = my * C.yz; nn.yz = my * nn.yz; e1.yz = my * e1.yz; e2.yz = my * e2.yz;
      vec2 u = length(nn.xy) > 1e-4 ? normalize(vec2(-nn.y, nn.x)) : vec2(1., 0.);
      vec2 v = vec2(-u.y, u.x);
      vec2 q = p - C.xy;
      float d = p25_ell(vec2(dot(q, u), dot(q, v)), vec2(Rt, Rt * abs(nn.z) + .002));
      float lit = .45 + .9 * step(abs(mod(fk - floor(u_beatCount), M)), .5) * bpulse(2.);
      vec3 c = pal(hue + fk / M * .5);
      col += c * ((1. - smoothstep(.0009, .0009 + fw, d)) * lit + exp(-d * 200.) * .06);
      // a bead of light travelling along the fibre
      float tt = u_mtime * .8 + fk * 1.3;
      vec3 bp = C + Rt * (cos(tt) * e1 + sin(tt) * e2);
      float bd = length(p - bp.xy);
      col += pal(hue + .5) * (1. - smoothstep(.004, .004 + fw, bd)) * (.4 + u_hat + .6 * u_kick) * (.6 + .4 * bp.z / Rt);
    }
  }
  return col;
}
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  float side = abs(p.x) > .8 ? sign(p.x) : 0.;
  vec2 c = vec2(side * min(u_aspect * .5 - .45, 1.3), 0.);
  float Rt = (side == 0. ? .27 : .19) * (1. + .05 * u_kick * bpulse(3.) + .03 * u_bass);
  vec3 col = p25_obj(p - c, Rt, side * 2., side * .1, fw);
  col *= mix(1., step(.3, hash11(side + floor(u_time * 15.))), u_snare * .5);
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_CROPCIRCLE: a triple-Julia crop formation appears circle by circle over the phrase, flanked by two seed formations
{ name: 'P_CROPCIRCLE', style: 'psy', orient: true, energy: .4, cost: 2, prim: 1.0, sec: .8, xf: [8, 0, 0, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.3, .4, .8], aff: [.4, .6, .1, .6, .5, .3, .4, .3], src: `
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  float made = mod(u_beatPos, 32.) * 1.2 + 14. + 60. * u_drop + 10. * u_build;
  vec3 col = vec3(0.);
  // tramlines across the whole field
  vec2 tq = rot(.35) * p;
  float tl = abs(fract(tq.x * 2.2) - .5) / 2.2;
  col += pal(.6) * (1. - smoothstep(.0007, .0007 + fw, tl)) * .1;
  vec2 q = rot(u_mtime * .02) * p;
  float r = length(q);
  float dmin = 1e9, fillv = 0., ring = 1e9;
  for(int j = 0; j < 3; j++){
    float fj = float(j);
    for(int i = 0; i < 16; i++){
      float fi = float(i);
      float order = fi * 3. + fj;
      if(order > made) break;
      float rho = .12 + fi * .022 * (1. + fi * .03);
      float ang = fj * TAU / 3. + fi * .24;
      vec2 c = rho * vec2(cos(ang), sin(ang));
      float s = .06 * exp(-fi * .11) * (1. + .15 * u_kick * bpulse(3.) * step(abs(fi - mod(u_beatCount, 16.)), .5));
      float l = length(q - c);
      float dd = abs(l - s);
      dmin = min(dmin, dd);
      ring = min(ring, abs(l - s * .55));
      float fresh = exp(-(made - order) * .5);
      fillv = max(fillv, smoothstep(s, s - fw, l) * (.14 + .5 * fresh));
    }
  }
  float cd = min(abs(r - .1), abs(r - .075));
  dmin = min(dmin, cd);
  vec3 col2 = pal(.05 + r * .8) * (1. - smoothstep(.0012, .0012 + fw, dmin)) * (.8 + .4 * u_bass);
  col2 += pal(.5) * (1. - smoothstep(.0008, .0008 + fw, ring)) * .4 * (.5 + u_mid);
  col2 += pal(.05 + r) * fillv;
  col += col2;
  // two flanking double-spiral formations
  float sx = min(u_aspect * .5 - .42, 1.28);
  vec2 sq = vec2(abs(p.x) - sx, p.y);
  sq = rot(u_mtime * .03 * sign(p.x)) * sq;
  sq.x *= sign(p.x);
  float sd = 1e9, sfill = 0.;
  for(int j = 0; j < 2; j++){
    for(int i = 0; i < 12; i++){
      float fi = float(i);
      float order = fi * 2. + float(j);
      if(order > made * .8) break;
      float ang = float(j) * PI + fi * .42;
      float rho = .07 + fi * .021;
      vec2 cc = rho * vec2(cos(ang), sin(ang));
      float s = .04 * exp(-fi * .09);
      float l = length(sq - cc);
      sd = min(sd, abs(l - s));
      sfill = max(sfill, smoothstep(s, s - fw, l) * (.1 + .5 * exp(-(made * .8 - order) * .5)));
    }
  }
  sd = min(sd, abs(length(sq) - .05));
  col += pal(.3 + length(sq)) * ((1. - smoothstep(.0012, .0012 + fw, sd)) * (.7 + .8 * bpulse(3.) * u_kick) + sfill);
  col += vec3(1.) * step(.995, hash21(floor(p * 140.) + floor(u_time * 6.))) * u_hat * .6;
  col *= mix(1., step(.3, hash11(floor(p.x * 16.) + floor(u_time * 16.))), u_snare * .5);
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_THEODORUS: twin spirals of Theodorus; one right triangle (sqrt n) is laid per beat until the drop completes them
{ name: 'P_THEODORUS', style: 'psy', energy: .4, cost: 2, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.2, .6, .7], aff: [.4, .6, .2, .5, .6, .2, .3, .3], src: `
float p26_seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
float p26_cr(vec2 a, vec2 b){ return a.x * b.y - a.y * b.x; }
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  float side = p.x < 0. ? -1. : 1.;
  vec2 q = p - vec2(side * min(u_aspect * .25, .92), 0.);
  q.x *= side;
  q = rot(u_mtime * .03 + floor(u_beatCount) * .0) * q;
  float sc = .074 * (1. + .03 * u_bass);
  float count = 14. + mod(u_beatPos, 28.) + 40. * u_drop + 8. * u_build;
  float fresh = bpulse(2.5);
  float dS = 1e9, dE = 1e9, tri = -1.;
  vec2 P = vec2(sc, 0.);
  float ang = 0.;
  for(int i = 1; i <= 40; i++){
    float n = float(i);
    if(n > count) break;
    float a2 = ang + atan(1. / sqrt(n));
    vec2 P2 = sqrt(n + 1.) * sc * vec2(cos(a2), sin(a2));
    float ds = p26_seg(q, vec2(0.), P2);
    float de = p26_seg(q, P, P2);
    float w = n > count - 1. ? 1. : 0.;
    dS = min(dS, ds);
    if(de < dE){ dE = de; }
    if(p26_cr(P, q) >= 0. && p26_cr(P2 - P, q - P) >= 0. && p26_cr(-P2, q - P2) >= 0.) tri = n;
    P = P2; ang = a2;
  }
  float lastN = floor(min(count, 40.));
  float lw = .0012 + .0012 * u_kick * bpulse(3.);
  vec3 col = pal(.6 + side * .05) * (1. - smoothstep(lw * .7, lw * .7 + fw, dS)) * .45;
  col += pal(.0 + side * .05) * ((1. - smoothstep(lw, lw + fw, dE)) * (.9 + .4 * u_mid) + exp(-dE * 140.) * .12);
  if(tri > 0.){
    float isNew = step(lastN - .5, tri) * (1. - u_drop);
    float alt = mod(tri, 2.);
    col += pal(tri * .025 + .2) * (.03 + .05 * alt + isNew * (.08 + .3 * fresh * (.5 + u_kick)) + .08 * u_drop * bpulse(2.));
  }
  col += pal(.3) * (1. - smoothstep(.006, .006 + fw, length(q))) * (1. + u_kick);
  col += vec3(1.) * step(.5, u_hat) * (1. - smoothstep(.003, .003 + fw, abs(length(q) - sqrt(lastN + 1.) * sc))) * .4;
  col *= mix(1., step(.3, hash11(tri + floor(u_time * 15.))), u_snare * .5);
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_RADIOLAR: three glassy radiolarian skeletons - porous spheres with spines - turning in the dark
{ name: 'P_RADIOLAR', style: 'psy', energy: .4, cost: 2, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.3, .4, .7], aff: [.4, .6, .2, .7, .4, .3, .4, .9], src: `
vec3 p27_ico(int i){
  float g = 1.618034;
  int k = i / 4, j = i - k * 4;
  float a = j < 2 ? 1. : -1., b = (j == 0 || j == 2) ? g : -g;
  vec3 v = k == 0 ? vec3(0., a, b) : (k == 1 ? vec3(a, b, 0.) : vec3(b, 0., a));
  return normalize(v);
}
float p27_pores(vec3 n, out float id){
  float lat = asin(clamp(n.y, -1., 1.));
  float lon = atan(n.z, n.x);
  float NB = 9.;
  float bi = floor((lat / PI + .5) * NB);
  float best = 1e9; id = 0.;
  for(int k = -1; k <= 1; k++){
    float b = clamp(bi + float(k), 0., NB - 1.);
    float lc = ((b + .5) / NB - .5) * PI;
    float nb = max(floor(18. * cos(lc) + .5), 1.);
    float ix = floor(lon / TAU * nb + .5);
    float lo = ix / nb * TAU;
    vec3 pc = vec3(cos(lc) * cos(lo), sin(lc), cos(lc) * sin(lo));
    float d = length(n - pc);
    if(d < best){ best = d; id = b * 40. + mod(ix, nb); }
  }
  return best;
}
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  float side = abs(p.x) > .75 ? sign(p.x) : 0.;
  vec2 c = vec2(side * min(u_aspect * .5 - .42, 1.25), side * .04);
  float R = (side == 0. ? .27 : .2) * (1. + .04 * u_kick * bpulse(3.) + .03 * u_bass);
  vec2 q = (p - c) / R;
  float r = length(q);
  float t = u_mtime * (.15 + .1 * u_mid) + side * 2.;
  mat2 ra = rot(t), rb = rot(t * .7 + 1.);
  vec3 col = vec3(0.);
  float pfw = fw / R;
  if(r < 1.){
    float zz = sqrt(1. - r * r);
    for(int h = 0; h < 2; h++){
      vec3 n = vec3(q, h == 0 ? zz : -zz);
      n.xz = ra * n.xz; n.yz = rb * n.yz;
      float id;
      float d = p27_pores(n, id);
      float pr = .11 * (1. + .15 * sin(u_mtime + id));
      float fd = max(fwidth(d), 1e-4);
      float rim = 1. - smoothstep(.0, 1.6, abs(d - pr) / fd);
      float lit = step(.93 - .3 * u_drop, hash11(id + floor(u_beatCount)));
      vec3 cc = pal(.45 + float(h) * .15 + side * .08);
      float facing = h == 0 ? (.45 + .55 * zz) : .22;
      col += cc * rim * facing * (.8 + .4 * u_bass);
      col += pal(.1) * smoothstep(pr, pr * .6, d) * lit * facing * (.2 + .9 * bpulse(2.));
      col += vec3(1.) * smoothstep(pr * .35, 0., d) * u_hat * step(.9, hash11(id * 1.7 + floor(u_time * 10.))) * facing;
    }
    col += pal(.3) * smoothstep(.0, 1., 1. - r) * (.03 + .25 * u_drop * bpulse(2.));
  }
  col += pal(.45 + side * .08) * (1. - smoothstep(.0, 1.6, abs(r - 1.) / pfw * 1.)) * 1.1;
  // spines along the 12 icosahedral axes
  float L = .55 + .35 * u_kick * bpulse(3.) + .2 * u_drop;
  for(int i = 0; i < 12; i++){
    vec3 v = p27_ico(i);
    v.xz = ra * v.xz; v.yz = rb * v.yz;
    vec2 a = v.xy, b = v.xy * (1. + L);
    vec2 pa = q - a, ba = b - a;
    float hh = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0., 1.);
    float d = length(pa - ba * hh) * R;
    float vis = v.z > 0. ? 1. : step(1., r) * .6;
    col += pal(.0 + side * .08) * (1. - smoothstep(.0008 + .0012 * (1. - hh), .0008 + .0012 * (1. - hh) + fw, d)) * vis * (1. - hh * .6);
  }
  col *= mix(1., step(.3, hash11(side + floor(u_time * 15.))), u_snare * .5);
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_SEIGAIHA: an ocean of overlapping wave-scales; the swell rolls with the bass and every kick sends a ring of light through each scale
{ name: 'P_SEIGAIHA', style: 'psy', orient: true, energy: .4, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.1, .6, .6], aff: [.4, .5, .1, .8, .5, .3, .3, .7], src: `
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  float R = .2;
  vec2 q = p + vec2(u_mtime * .03, 0.);
  float best = -1e9; vec2 bc = vec2(0.); vec2 bid = vec2(0.);
  float j0 = floor(q.y / (R * .5));
  for(int j = -1; j <= 3; j++){
    float jj = j0 + float(j);
    float off = mod(jj, 2.) * R;
    float i0 = floor((q.x - off) / (2. * R) + .5);
    for(int i = -1; i <= 1; i++){
      float ii = i0 + float(i);
      vec2 c = vec2(ii * 2. * R + off, jj * R * .5);
      c.y += .025 * sin(c.x * 2.2 - u_mtime * .8) * (1. + 1.5 * u_bass);
      float l = length(q - c);
      if(l < R && -c.y > best){ best = -c.y; bc = c; bid = vec2(ii, jj); }
    }
  }
  if(best < -1e8) return vec3(0.);
  float l = length(q - bc) / R;
  float k = l * 4.;
  float ringd = (.5 - abs(fract(k) - .5)) / 4. * R;
  float wave = exp(-abs(l - fract(u_beatPos * .5 + hash21(bid) * .2)) * 9.);
  float outer = 1. - smoothstep(.0012, .0012 + fw, abs(l - 1.) * R);
  float rl = (1. - smoothstep(.0009, .0009 + fw, ringd)) * step(.18, l);
  vec3 c = pal(.5 + .12 * sin(bc.x * 1.3 + bc.y * 3.) + .05 * floor(k));
  vec3 col = c * (rl * (.09 + 1.1 * wave * (.4 + u_kick)) + outer * (.9 + .3 * u_mid));
  float alt = mod(floor(k), 2.);
  col += c * alt * step(.18, l) * (.01 + .12 * u_drop * bpulse(2.));
  col += pal(.0) * (1. - smoothstep(.04, .04 + fw / R, l)) * (.6 + u_kick);
  col += vec3(1.) * outer * step(.8, hash21(bid + floor(u_time * 9.))) * u_hat * .8;
  col *= mix(1., step(.3, hash21(bid + floor(u_time * 15.))), u_snare * .6);
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_PEACOCK: a peacock tail of neon eyespots fans open across the wall; the drop is the full display
{ name: 'P_PEACOCK', style: 'psy', orient: true, energy: .45, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 0, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.3, .2, 1.], aff: [.5, .7, .1, .7, .4, .4, .3, .9], src: `
float p29_ell(vec2 q, vec2 r){ float l = length(q / r); return (l - 1.) * l / max(length(q / (r * r)), 1e-5); }
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  vec2 base = vec2(0., -.62);
  float open = clamp(.55 + .35 * mod(u_beatPos, 32.) / 32. + .45 * u_drop - .25 * u_calm + .1 * u_build, .3, 1.);
  vec2 q = p - base;
  float r = length(q), a = atan(q.x, q.y);
  float spread = 1.5 * open;
  vec3 col = vec3(0.);
  // rachis lines (barbs) fanning from the base
  float nb = 70.;
  float av = a / spread * nb;
  float barb = 1. - smoothstep(.0, 1.3, (.5 - abs(fract(av) - .5)) / max(fwidth(av), 1e-4));
  float infan = step(abs(a), spread) * smoothstep(.15, .3, r);
  col += pal(.35) * barb * infan * .18 * (.6 + .4 * sin(r * 18. - u_mtime * 2.) * u_mid);
  // eyespots on rings
  for(int ring = 0; ring < 4; ring++){
    float fr = float(ring);
    float rr = .42 + fr * .3;
    float ne = 5. + fr * 4.;
    float sa = spread * 2. / ne;
    float ai = floor(a / sa + .5 * mod(fr + 1., 2.)) + .5 * mod(fr, 2.) * 0.;
    float ac = (floor(a / sa) + .5) * sa;
    if(abs(ac) > spread) continue;
    vec2 ec = rr * vec2(sin(ac), cos(ac)) * (1. + .03 * sin(u_mtime * .5 + ac * 3.));
    vec2 eq = rot(ac) * (q - ec);
    float s = (.055 + fr * .015) * (1. + .12 * u_kick * bpulse(3.)) * open;
    float hue = fr * .07;
    float ph = fract(u_beatPos * .5 - fr * .15);
    float d1 = p29_ell(eq - vec2(0., s * .15), vec2(s * 1.05, s * 1.5));
    float d2 = p29_ell(eq - vec2(0., s * .05), vec2(s * .78, s * 1.08));
    float d3 = p29_ell(eq, vec2(s * .52, s * .66));
    float d4 = p29_ell(eq + vec2(0., s * .06), vec2(s * .3, s * .34));
    vec3 c1 = pal(hue + .0), c2 = pal(hue + .3), c3 = pal(hue + .55);
    float lw = .0011;
    col += c1 * (1. - smoothstep(lw, lw + fw, abs(d1))) * (.7 + .8 * exp(-abs(ph - .8) * 12.));
    col += c2 * (1. - smoothstep(lw, lw + fw, abs(d2))) * (.7 + .8 * exp(-abs(ph - .55) * 12.));
    col += c3 * (1. - smoothstep(lw, lw + fw, abs(d3))) * (.7 + .8 * exp(-abs(ph - .3) * 12.));
    col += c3 * smoothstep(fw, -fw, d4) * (.35 + .9 * bpulse(3.) * u_kick + .4 * u_drop);
    col += c2 * smoothstep(fw, -fw, d2) * smoothstep(-fw, fw, d3) * (.05 + .15 * u_mid);
    col += vec3(1.) * (1. - smoothstep(.004, .004 + fw, length(eq - vec2(-s * .1, s * .12)))) * (.3 + u_hat);
  }
  col += pal(.1) * (1. - smoothstep(.0015, .0015 + fw, abs(r - .2))) * step(abs(a), spread) * .6;
  col *= mix(1., step(.3, hash11(floor(a * 20.) + floor(u_time * 15.))), u_snare * .5);
  return col * (1. - .35 * u_calm);
}`},
// ------------------------------------------------------------------ P_BREATH: a breathing mandala of dotted rings - four beats in, four beats out; the drop exhales everything outward as light streaks
{ name: 'P_BREATH', style: 'psy', energy: .25, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .5, zoom: 1.004,
  flv: [1.3, .3, .6], aff: [.2, .5, .1, .5, .3, .2, .1, .6], src: `
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  float per = 8. * (1. + u_calm);
  float ph = mod(u_beatPos, per) / per;
  float br = .5 - .5 * cos(ph * TAU);
  float sc = .62 + .38 * br + .5 * u_drop;
  float r = length(p), a = atan(p.y, p.x);
  float sp = .075 * sc;
  float ri = floor(r / sp + .5);
  vec3 col = vec3(0.);
  if(ri >= 1. && ri <= 24.){
    float R = ri * sp;
    float n = ri * 6.;
    float rotd = (mod(ri, 2.) * 2. - 1.) * u_mtime * .03 / ri * 4.;
    float av = (a + rotd) / TAU * n;
    float ai = floor(av + .5);
    float aa = (ai / n) * TAU - rotd;
    vec2 dc = R * vec2(cos(aa), sin(aa));
    float streak = u_drop * bpulse(1.) * .06;
    vec2 dq = p - dc;
    vec2 rdir = vec2(cos(aa), sin(aa));
    float along = dot(dq, rdir);
    float perp = abs(dot(dq, vec2(-rdir.y, rdir.x)));
    float dd = length(vec2(perp, max(abs(along + streak * .5) - streak * .5, 0.)));
    float dr = (.0045 + .0015 * sin(ri * .9 + u_mtime)) * (1. + .5 * u_kick * bpulse(3.)) * (.7 + .3 * sc);
    float wave = exp(-abs(ri - mod(u_beatPos * 2., 24.)) * .7);
    float tw = step(.93, hash21(vec2(ai, ri) + floor(u_time * 8.))) * u_hat;
    vec3 c = pal(ri * .035 + br * .2);
    col += c * (1. - smoothstep(dr, dr + fw, dd)) * (.45 + .9 * wave * (.4 + u_kick) + 1.5 * tw);
    col += c * exp(-dd * 220.) * .12;
    col += pal(ri * .035 + .5) * (1. - smoothstep(.0006, .0006 + fw, abs(r - R - sp * .5))) * .12 * (.5 + br);
  }
  col += pal(.0) * ((1. - smoothstep(.02 * sc, .02 * sc + fw, r)) * (.4 + .6 * br) + exp(-r * 25.) * .2 * br);
  col *= mix(1., step(.3, hash11(ri + floor(u_time * 15.))), u_snare * .5);
  return col * smoothstep(1.85, 1.2, r);
}`},
// ------------------------------------------------------------------ P_ORRERY: three planetary dances - lines between two orbiting planets weave the Venus rose and the great-conjunction trigon
{ name: 'P_ORRERY', style: 'psy', energy: .4, cost: 2, prim: 1.0, sec: .8, xf: [8, 1, 0, 0, 0, 0, 0], fb: .45, zoom: 1.0,
  flv: [1.3, .5, .7], aff: [.4, .6, .1, .6, .4, .3, .3, .3], src: `
float p30_seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  float side = abs(p.x) > .78 ? sign(p.x) : 0.;
  vec2 c = vec2(side * min(u_aspect * .5 - .42, 1.28), 0.);
  float S = side == 0. ? .45 : .34;
  // (inner radius ratio, inner period ratio) for each system: Venus/Earth, Earth/Mars, Saturn/Jupiter
  vec2 sys = side == 0. ? vec2(.723, .615) : (side < 0. ? vec2(.656, .532) : vec2(.545, .403));
  vec2 q = p - c;
  float Ro = S * (1. + .03 * u_bass), Ri = Ro * sys.x;
  float T = u_beatPos * (.06 + .1 * u_build) + side * 3.;
  float dt = side == 0. ? .167 : .21;
  vec3 col = vec3(0.);
  float dmin = 1e9, age = 0.;
  for(int i = 0; i < 48; i++){
    float fi = float(i);
    float t = T - fi * dt;
    vec2 E = Ro * vec2(cos(t * TAU), sin(t * TAU));
    vec2 V = Ri * vec2(cos(t * TAU / sys.y), sin(t * TAU / sys.y));
    float d = p30_seg(q, E, V);
    float w = exp(-fi * .045);
    col += pal(fi * .012 + side * .1) * (1. - smoothstep(.0007, .0007 + fw, d)) * w * (.45 + .3 * u_mid);
    if(i == 0) dmin = d;
  }
  float lw = .0013 + .0015 * u_kick * bpulse(3.);
  col += pal(.5) * ((1. - smoothstep(lw * .7, lw * .7 + fw, dmin)) * (.35 + .8 * bpulse(2.5) * (.4 + u_kick)) + exp(-dmin * 120.) * .1 * bpulse(3.));
  float r = length(q);
  col += pal(.25) * (1. - smoothstep(.0008, .0008 + fw, min(abs(r - Ro), abs(r - Ri)))) * .5;
  vec2 E0 = Ro * vec2(cos(T * TAU), sin(T * TAU)), V0 = Ri * vec2(cos(T * TAU / sys.y), sin(T * TAU / sys.y));
  float pd = min(length(q - E0), length(q - V0));
  col += pal(.75) * ((1. - smoothstep(.009, .009 + fw, pd)) * (1. + u_hat) + exp(-pd * 50.) * .3);
  col += pal(.1) * ((1. - smoothstep(.016, .016 + fw, r)) + exp(-r * 30.) * .4) * (.5 + u_kick * .8 + u_drop);
  col *= 1. + .8 * u_drop * bpulse(1.5);
  col *= mix(1., step(.3, hash11(side + floor(u_time * 15.))), u_snare * .5);
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_TESSERACT: rotating 4D hypercubes that turn themselves inside out one step per beat
{ name: 'P_TESSERACT', style: 'psy', energy: .6, cost: 2, prim: 1.0, sec: .9, xf: [8, 1, 0, 0, 0, 0, 0], fb: .45, zoom: 1.004,
  flv: [1.2, .8, 1.], aff: [.6, .6, .3, .6, .7, .4, .5, .1], src: `
float p31_seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
vec2 p31_proj(int idx, float a1, float a2, float a3){
  vec4 v = vec4(float(idx & 1), float((idx >> 1) & 1), float((idx >> 2) & 1), float((idx >> 3) & 1)) * 2. - 1.;
  v.xw = rot(a1) * v.xw;
  v.zw = rot(a2) * v.zw;
  v.xy = rot(a3) * v.xy;
  float s4 = 1. / (2.6 - v.w);
  vec3 q = v.xyz * s4;
  q.yz = rot(.45) * q.yz;
  q.xz = rot(.3) * q.xz;
  return q.xy / (2.4 - q.z) * 2.4;
}
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  float side = abs(p.x) > .8 ? sign(p.x) : 0.;
  vec2 c = vec2(side * min(u_aspect * .5 - .45, 1.3), 0.);
  float S = (side == 0. ? .36 : .25) * (1. + .05 * u_kick * bpulse(3.) + .1 * u_drop);
  vec2 q = (p - c) / S;
  float bp = u_beatPos * (1. + side * .0);
  float stp = floor(bp) + smoothstep(.0, .45, fract(bp));
  stp = mix(stp, bp, u_calm);
  float a1 = stp * PI / 8. * (side == 0. ? 1. : -1.) + u_mtime * .05;
  float a2 = u_mtime * (.13 + .2 * u_build) + side;
  float a3 = u_mtime * .04;
  vec3 col = vec3(0.);
  float dv = 1e9;
  for(int e = 0; e < 32; e++){
    int d = e >> 3, j = e & 7;
    int lo = j & ((1 << d) - 1);
    int hi = (j >> d) << (d + 1);
    int i0 = hi | lo;
    int i1 = i0 | (1 << d);
    vec2 A = p31_proj(i0, a1, a2, a3), B = p31_proj(i1, a1, a2, a3);
    float dd = p31_seg(q, A, B) * S;
    float lw = .0011 + .0012 * u_kick * bpulse(3.);
    col += pal(float(d) * .22 + side * .08) * ((1. - smoothstep(lw, lw + fw, dd)) * (.75 + .3 * u_mid) + exp(-dd * 120.) * .07);
    dv = min(dv, length(q - A) * S);
  }
  col += vec3(1.) * (1. - smoothstep(.004, .004 + fw, dv)) * (.4 + .9 * u_hat + bpulse(3.) * u_kick);
  col += pal(.5) * exp(-dv * 60.) * .15 * (.5 + u_drop);
  col *= mix(1., step(.3, hash11(side + floor(u_time * 15.))), u_snare * .6);
  return col * (1. - .4 * u_calm);
}`},
// ------------------------------------------------------------------ P_PHENAKI: twin phenakistoscope discs - the disc steps one frame per half beat so the figures animate in place
{ name: 'P_PHENAKI', style: 'psy', energy: .5, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 0, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [1.1, .8, .8], aff: [.5, .6, .2, .5, .8, .3, .4, .4], src: `
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  float side = p.x < 0. ? -1. : 1.;
  vec2 c = vec2(side * min(u_aspect * .25, .9), 0.);
  vec2 q = p - c;
  float R = .46 * (1. + .02 * u_bass);
  float N = 12.;
  float fr = u_beatPos * 2.;
  float st = floor(fr) + smoothstep(.75, 1., fract(fr));
  st = mix(st, fr, u_calm);
  float r = length(q);
  float a = atan(q.y, q.x) * side + st * TAU / N + PI * .5;
  float k = floor(mod(a / TAU * N, N));
  float ac = (k + .5) / N * TAU;
  float da = a - ac;
  vec2 lq = r * vec2(cos(da), sin(da));
  vec3 col = vec3(0.);
  float ph = k / N;
  // figure 1 (outer band): a ball bouncing on a line, squashing at the bottom
  float h = abs(sin(ph * PI * 2.));
  float sq = 1. + .5 * smoothstep(.25, 0., h) ;
  vec2 bc = vec2(R * .62 + R * .2 * h, 0.);
  vec2 bq = (lq - bc) * vec2(sq, 1. / sq);
  float bd = abs(length(bq) - R * .1) / max(sq, 1.);
  col += pal(.0) * (1. - smoothstep(.0013, .0013 + fw, bd)) * (1. + u_kick);
  col += pal(.0) * smoothstep(R * .1 + fw, R * .1, length(bq)) * .25 * (.3 + u_mid);
  float floorL = abs(lq.x - R * .55) + max(abs(lq.y) - R * .1, 0.);
  col += pal(.5) * (1. - smoothstep(.0012, .0012 + fw, floorL)) * .7;
  // figure 2 (inner band): a flower opening and closing
  vec2 fc = vec2(R * .33, 0.);
  vec2 fq = lq - fc;
  float fa = atan(fq.y, fq.x), frr = length(fq);
  float open = .5 + .5 * sin(ph * TAU);
  float pr = R * (.04 + .09 * open) * (.55 + .45 * pow(abs(cos(fa * 2.5)), .7));
  float pf = frr - pr;
  col += pal(.3) * (1. - smoothstep(.0, 1.5, abs(pf) / max(fwidth(pf), 1e-5))) * (.8 + .5 * u_hat);
  // disc: rims, sector spokes and viewing slits
  float rim = min(abs(r - R), abs(r - R * .2));
  float sa = abs(fract(a / TAU * N) - .5) * TAU / N * r;
  float slit = step(R * .88, r) * step(r, R) * smoothstep(.006 + fw, .006, (TAU / N * .5 - sa));
  col += pal(.6) * (1. - smoothstep(.0012, .0012 + fw, rim)) * (.7 + 1.2 * bpulse(4.) * u_kick);
  col += pal(.6) * (1. - smoothstep(.0007, .0007 + fw, TAU / N * .5 * r - sa)) * step(R * .2, r) * step(r, R) * .25;
  col *= 1. - slit;
  col += pal(.6) * slit * 0.;
  col *= step(r, R + .01);
  col += pal(.0) * (1. - smoothstep(.0012, .0012 + fw, abs(r - R * 1.06))) * .4 * (1. + u_drop * 2.);
  col *= mix(1., step(.3, hash11(k + side + floor(u_time * 15.))), u_snare * .5);
  return col * (1. - .3 * u_calm);
}`},
// ------------------------------------------------------------------ P_SPIDERWEB: a dew-covered orb web spans the wall; kicks make it tremble, hats glint in the dew
{ name: 'P_SPIDERWEB', style: 'psy', orient: true, energy: .35, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 0, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.2, .5, .6], aff: [.4, .5, .3, .5, .5, .3, .7, .9], src: `
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  vec2 cen = vec2(.08 * sin(u_mtime * .05), .02);
  vec2 q = p - cen;
  float trem = u_kick * bpulse(4.) * .006 + .002 * u_bass;
  q += trem * sin(length(q) * 40. - u_time * 30.) * normalize(q + 1e-4);
  q.x += .01 * sin(q.y * 4. + u_mtime * .7) * u_mid;
  float r = length(q), th = atan(q.y, q.x);
  float N = 26.;
  float ka = floor((th + PI) / TAU * N);
  vec3 col = vec3(0.);
  // radial threads (slightly irregular angles)
  float dr = 1e9;
  for(int k = 0; k <= 1; k++){
    float kk = ka + float(k);
    float ang = (kk + .3 * (hash11(mod(kk, N)) - .5)) / N * TAU - PI;
    vec2 dir = vec2(cos(ang), sin(ang));
    dr = min(dr, abs(q.x * dir.y - q.y * dir.x) + step(dot(q, dir), 0.) * 1e3);
  }
  col += pal(.55) * (1. - smoothstep(.0007, .0007 + fw, dr)) * smoothstep(.02, .06, r) * .55;
  // spiral capture thread: straight chords between neighbouring radials
  float a0 = (ka + .3 * (hash11(mod(ka, N)) - .5)) / N * TAU - PI;
  float a1 = (ka + 1. + .3 * (hash11(mod(ka + 1., N)) - .5)) / N * TAU - PI;
  vec2 d0 = vec2(cos(a0), sin(a0)), d1 = vec2(cos(a1), sin(a1));
  float pitch = .024;
  float r0 = .07;
  float tf = (th + PI) / TAU;
  float n0 = floor((r - r0) / pitch - tf);
  float dc = 1e9, bestN = 0.;
  for(int j = -1; j <= 1; j++){
    float n = n0 + float(j);
    if(n < 0. || n > 17.) continue;
    vec2 A = d0 * (r0 + pitch * (n + (a0 + PI) / TAU));
    vec2 B = d1 * (r0 + pitch * (n + (a1 + PI) / TAU));
    vec2 pa = q - A, ba = B - A;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.);
    vec2 sag = vec2(-ba.y, ba.x) * .06 * sin(h * PI);
    float d = length(pa - ba * h + sag);
    if(d < dc){ dc = d; bestN = n; }
  }
  float broken = step(.97, hash21(vec2(ka, bestN))) + step(.8, hash21(vec2(ka, bestN) + floor(u_time * 10.))) * u_snare;
  float wave = exp(-abs(bestN - mod(u_beatPos * 2., 20.)) * .8);
  col += pal(.1 + bestN * .02) * (1. - smoothstep(.0008, .0008 + fw, dc)) * (1. - min(broken, 1.)) * (.55 + 1.2 * wave * (.4 + u_kick));
  col += pal(.1) * exp(-dc * 200.) * .08;
  // dew drops along the chords
  vec2 dq = vec2(fract((th + PI) / TAU * N * 3.) - .5, (r - r0) / pitch - tf - .5);
  float drop = step(.82 - .3 * u_drop, hash21(vec2(floor((th + PI) / TAU * N * 3.), floor((r - r0) / pitch - tf))));
  float dd = abs(dc - .0) + length(vec2(fract((th + PI) / TAU * N * 3.) - .5, 0.)) * r * TAU / N / 3.;
  col += mix(pal(.4), vec3(1.), .4) * (1. - smoothstep(.0035, .0035 + fw, dd)) * drop * (.35 + 1.4 * u_hat * step(.5, hash21(dq + floor(u_time * 9.))) + .5 * u_drop);
  // hub
  col += pal(.0) * (1. - smoothstep(.0008, .0008 + fw, min(abs(r - .03), abs(r - .05)))) * .7;
  col *= smoothstep(.0, .015, r) * (1. - .45 * u_calm);
  return col;
}`},
// ------------------------------------------------------------------ P_LABYRINTH: three Chartres-style labyrinths; a pilgrim light walks every lane to the rosette at the centre over the phrase
{ name: 'P_LABYRINTH', style: 'psy', energy: .35, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 0, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.2, .5, .6], aff: [.3, .5, .1, .7, .4, .2, .5, .3], src: `
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  float side = abs(p.x) > .75 ? sign(p.x) : 0.;
  vec2 c = vec2(side * min(u_aspect * .5 - .4, 1.28), 0.);
  float R = side == 0. ? .44 : .32;
  vec2 q = rot(u_mtime * .01 * (side == 0. ? 1. : -side)) * (p - c);
  float r = length(q) / R, th = atan(q.y, q.x);
  float NL = 7.;
  float r0 = .26, lw = (1. - r0) / NL;
  float lane = floor((r - r0) / lw);
  float lf = fract((r - r0) / lw);
  float seed = side * 1.7 + 3.;
  float prog = mod(u_beatPos, 32.) / 32. * (NL + 1.) + (NL + 1.) * u_drop;
  vec3 col = vec3(0.);
  // walls with doorways
  float wi = floor((r - r0) / lw + .5);
  float wr = r0 + wi * lw;
  float wd = abs(r - wr) * R;
  float dA = wi * 2.39 + seed;
  float gap = abs(atan(sin(th - dA), cos(th - dA))) * r * R;
  float isWall = step(-.5, wi) * step(wi, NL + .5) * smoothstep(.04 * R, .045 * R, gap);
  vec3 wc = pal(.55 + side * .08);
  col += wc * (1. - smoothstep(.0012, .0012 + fw, wd)) * isWall * (.7 + .4 * u_bass);
  // blocking spokes beside each door force the path around the circuit
  if(lane >= 0. && lane < NL){
    float L = NL - 1. - lane;
    float dIn = (lane + 1.) * 2.39 + seed;
    float dirn = mod(lane, 2.) * 2. - 1.;
    float span = mod((lane * 2.39 + seed - dIn) * dirn, TAU);
    span = span < .5 ? span + TAU : span;
    float bA = dIn - dirn * .22;
    float sd = abs(sin(th - bA)) * r * R + step(cos(th - bA), 0.) * 1e3;
    col += wc * (1. - smoothstep(.0012, .0012 + fw, sd)) * .7;
    // pilgrim light: lane L (outer first) fills from its door around the circuit
    float trav = mod((th - dIn) * dirn, TAU);
    float pl = clamp(prog - L, 0., 1.) * span;
    float lit = step(trav, pl) * step(.22, trav);
    float head = exp(-abs(trav - pl) * 8.) * step(prog - L, 1.) * step(0., prog - L);
    float laneMask = smoothstep(.1, .3, lf) * smoothstep(.9, .7, lf);
    vec3 lc = pal(L * .06 + side * .08);
    col += lc * laneMask * (lit * (.07 + .25 * bpulse(3.) * u_kick + .1 * u_mid) + head * 1.2);
    col += lc * (1. - smoothstep(.0009, .0009 + fw, abs(lf - .5) * lw * R)) * lit * (.35 + .4 * u_hat);
  }
  // centre rosette (six petals) blooms when the pilgrim arrives
  float arrive = smoothstep(NL, NL + .3, prog);
  vec2 cq = q / R;
  float ca = atan(cq.y, cq.x);
  float pr = r0 * .82 * (.55 + .45 * abs(cos(ca * 3.)));
  float pf = r - pr;
  col += pal(.0) * (1. - smoothstep(.0, 1.5, abs(pf) / max(fwidth(pf), 1e-5))) * step(r, r0) * (.35 + 1.2 * arrive);
  col += pal(.0) * step(pf, 0.) * arrive * (.12 + .3 * bpulse(2.));
  // lunations around the rim
  float NLu = 48.;
  float lua = fract(th / TAU * NLu) - .5;
  float lr = 1.06 + .04 * (1. - 4. * lua * lua);
  col += wc * (1. - smoothstep(.0011, .0011 + fw, abs(r - lr) * R)) * .6;
  col *= mix(1., step(.3, hash11(lane + side + floor(u_time * 15.))), u_snare * .5);
  return col * (1. - .35 * u_calm);
}`},
// ------------------------------------------------------------------ P_JULIATOPO: the Julia set as a contour map - its outline radiates neon iso-distance rings like an aura
{ name: 'P_JULIATOPO', style: 'psy', energy: .5, cost: 2, prim: 1.0, sec: .6, xf: [8, 1, 0, 0, 0, 1, 0], fb: .4, zoom: 1.003,
  flv: [1.4, .3, .9], aff: [.5, .6, .2, .7, .4, .6, .5, .6], src: `
vec3 gen(vec2 p){
  float fw = fwidth(p.x) * 1.5;
  float Z = 1.22 * (1. - .05 * u_kick * bpulse(3.));
  vec2 z = p * Z;
  float ang = u_mtime * .05 + u_seed * 6.;
  vec2 c = mix(.7885 * vec2(cos(ang), sin(ang)), vec2(-.12, .75), .5 + .5 * sin(u_mtime * .023));
  c = mix(c, vec2(-.8, .156), smoothstep(.0, 1., u_drop) * .7);
  vec2 dz = vec2(1., 0.);
  float esc = 0.;
  for(int i = 0; i < 48; i++){
    dz = 2. * vec2(z.x * dz.x - z.y * dz.y, z.x * dz.y + z.y * dz.x);
    z = vec2(z.x * z.x - z.y * z.y, 2. * z.x * z.y) + c;
    if(dot(z, z) > 1e4){ esc = 1.; break; }
  }
  float lz = length(z);
  float d = esc > .5 ? .5 * lz * log(lz) / max(length(dz), 1e-6) / Z : 0.;
  float W = .028 * (1. + .2 * u_bass);
  float flow = u_beatPos * .5;
  float kf = d / W - flow;
  float ring = abs(fract(kf) - .5) * W;
  float kidx = floor(d / W - flow + .5) + floor(flow);
  float fade = exp(-d * 5.) * esc;
  vec3 col = pal(kidx * .06 + d * 2.) * (1. - smoothstep(.0009, .0009 + fw, ring)) * fade * (.6 + .5 * u_mid);
  col += pal(.5) * (1. - smoothstep(.0012, .0012 + fw, d)) * esc * (1. + 1.5 * bpulse(3.) * u_kick);
  col += pal(.5) * exp(-d * 90.) * .15 * esc;
  col += pal(.2) * (1. - esc) * (.03 + .15 * u_drop * bpulse(2.));
  col += vec3(1.) * (1. - smoothstep(.0009, .0009 + fw, ring)) * fade * step(.85, hash11(kidx + floor(u_time * 10.))) * u_hat * .6;
  col *= mix(1., step(.3, hash11(kidx + floor(u_time * 15.))), u_snare * .5);
  return col * (1. - .4 * u_calm);
}`}
];

NEW.forEach(g => {
  g.flv = { psy: g.flv[0], techno: g.flv[1], peak: g.flv[2] };
  if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff;
  AEIOU.GENS.push(g);
});
})();
