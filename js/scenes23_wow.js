// aeiou visualizer - generator expansion XXIII: WOW - 30 new forms (names prefixed WW_)
// 3D raymarched objects (a gyroid-carved sphere, a twisted square torus, a folded crystal fractal, a gimballed gyroscope, a Moebius
// strip, a spiked urchin), curve art (a 3D lissajous ribbon, a decaying harmonograph, rose curves, superformula shapes, a ruled
// hyperboloid, an endless Hilbert curve), op-art (counter-wound spiral moire, an XOR field, a zooming Sierpinski flake), machines
// (dials, a neural net firing per bar, a laser bouncing in a box, a light cone, a plasma globe) and places (a dot ocean, a top-down
// neon city, a pipe maze, a DNA helix tunnel, a waveform wall). Every one moves continuously AND hits on the beat. Each entry is a
// FAMILY: u_gene picks the variant. Neon on black, colour only via pal(); no fwidth inside loops. Joins the pool only with ?try=new/classic.
window.AEIOU = window.AEIOU || {};

(function(){
const NEW = [
// ------------------------------------------------------------------ WW_GYROSPHERE: a ball carved out of a gyroid lattice, turning; the kick fattens the lattice, a shell of light leaves the core each beat
{ name: 'WW_GYROSPHERE', style: 'psy', energy: .7, cost: 3, prim: 1.0, sec: .5, xf: [1, 0, 0, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.3, 1.0, 1.2], aff: [.7, .6, .4, .7, .6, .4, .5, .5], src: `
float wgS = 4.5, wgT = .3;
mat2 wgA, wgB;
float wgMap(vec3 q){
  q.xz = wgA * q.xz; q.yz = wgB * q.yz;
  float sph = length(q) - 1.;
  float gy = (abs(dot(sin(q * wgS), cos(q.yzx * wgS))) - wgT) / wgS * .6;
  return max(sph, gy);
}
vec3 gen(vec2 p){
  float g = fract(u_gene * 5.71);
  wgS = g < .5 ? 4.5 : 6.5;                                                    // gene: lattice density
  float bs = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  wgT = .3 + .12 * sin(u_mtime * .4) + .35 * u_kick * bpulse(3.);
  wgA = rot(u_mtime * .25 + bs * .35); wgB = rot(.5 + .3 * sin(u_mtime * .13));
  vec3 ro = vec3(0., 0., -3.1), rd = normalize(vec3(p, 1.3));
  float b = dot(ro, rd), h = b * b - dot(ro, ro) + 1.04;                       // bounding sphere
  vec3 col = pal(.5 + g) * exp(-abs(length(p) - .44) * 40.) * (.06 + .3 * u_kick * bpulse(3.));
  if(h > 0.){
    h = sqrt(h);
    float t = -b - h, tmax = -b + h, d = 1., glw = 0., hit = 0.;
    for(int i = 0; i < 56; i++){
      d = wgMap(ro + rd * t);
      glw += exp(-max(d, 0.) * 50.);
      if(d < .0015){ hit = 1.; break; }
      t += max(d, .004);
      if(t > tmax) break;
    }
    if(hit > .5){
      vec3 q = ro + rd * t;
      vec2 e = vec2(.002, -.002);
      vec3 n = normalize(e.xyy * wgMap(q + e.xyy) + e.yyx * wgMap(q + e.yyx) + e.yxy * wgMap(q + e.yxy) + e.xxx * wgMap(q + e.xxx));
      float rim = pow(1. - abs(dot(n, rd)), 2.5);
      float rr = length(q);
      float wave = exp(-abs(rr - u_beat * 1.1) * 14.) * (.3 + u_kick);
      float depth = exp(-(t - 2.1) * 1.3);
      col += pal(rr * .6 + .15 * g + .1 * floor(u_beatCount / 4.)) * (rim * 1.3 + .04 + wave) * depth;
    }
    col += pal(.6 + g) * glw * .006;
  }
  return col;
}`},
// ------------------------------------------------------------------ WW_TWISTTORUS: a torus with a square cross-section twisted along its ring; the section snaps a quarter turn per beat, light stripes run round it
{ name: 'WW_TWISTTORUS', style: 'graphic', energy: .7, cost: 3, prim: 1.0, sec: .4, xf: [1, 0, 0, 0, 0, 0, 0], fb: .25, zoom: 1.0,
  flv: [1.1, 1.2, 1.2], aff: [.7, .7, .3, .6, .7, .4, .5, .4], src: `
float wtK = .75, wtP = 0.;
mat2 wtA, wtB;
vec2 wtCS; float wtAng;
float wtMap(vec3 q){
  q.yz = wtA * q.yz; q.xz = wtB * q.xz;
  float a = atan(q.z, q.x);
  vec2 cs = rot(a * wtK + wtP) * vec2(length(q.xz) - 1., q.y);
  wtCS = cs; wtAng = a;
  vec2 d = abs(cs) - .25;
  return (min(max(d.x, d.y), 0.) + length(max(d, 0.))) * .6;
}
vec3 gen(vec2 p){
  float g = fract(u_gene * 3.37);
  wtK = g < .5 ? .75 : 1.25;                                                   // gene: 3 or 5 quarter twists
  float bs = floor(u_beatPos) + smoothstep(0., .25, fract(u_beatPos));
  wtP = bs * 1.5708 + u_mtime * .3;
  wtA = rot(1. + .25 * sin(u_mtime * .21)); wtB = rot(u_mtime * .2);
  vec3 ro = vec3(0., 0., -3.6), rd = normalize(vec3(p, 1.1));
  float b = dot(ro, rd), h = b * b - dot(ro, ro) + 2.02;
  vec3 col = vec3(0.);
  if(h > 0.){
    h = sqrt(h);
    float t = -b - h, tmax = -b + h, d = 1., glw = 0., hit = 0.;
    for(int i = 0; i < 56; i++){
      d = wtMap(ro + rd * t);
      glw += exp(-max(d, 0.) * 40.);
      if(d < .0015){ hit = 1.; break; }
      t += max(d, .003);
      if(t > tmax) break;
    }
    if(hit > .5){
      vec3 q = ro + rd * t;
      vec2 e = vec2(.002, -.002);
      vec3 n = normalize(e.xyy * wtMap(q + e.xyy) + e.yyx * wtMap(q + e.yyx) + e.yxy * wtMap(q + e.yxy) + e.xxx * wtMap(q + e.xxx));
      wtMap(q);
      vec2 cs = wtCS; float a = wtAng;
      float ed = .25 - min(abs(cs.x), abs(cs.y));                              // 0 on the twisted edges
      float edge = exp(-max(ed, 0.) * 70.);
      float stripe = 1. - smoothstep(.04, .1, abs(fract(a * 16. / TAU - u_mtime * .6) - .5));
      float rim = pow(1. - abs(dot(n, rd)), 2.);
      float depth = exp(-(t - 2.2) * .7);
      vec3 c = pal(.5 + .25 * sin(a * 2. + u_mtime * .2) + .2 * g);
      col += c * (edge * (.9 + 1.2 * u_kick * bpulse(3.)) + stripe * .45 + rim * .3 + .03) * depth;
    }
    col += pal(.2 + g) * glw * .004;
  }
  return col;
}`},
// ------------------------------------------------------------------ WW_KIFS3D: a folded crystal fractal (kaleidoscopic IFS) tumbling; its folds breathe and the kick pushes them open
{ name: 'WW_KIFS3D', style: 'psy', energy: .7, cost: 3, prim: 1.0, sec: .5, xf: [1, 0, 0, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.3, 1.0, 1.2], aff: [.7, .6, .4, .7, .6, .5, .5, .5], src: `
mat2 wkR, wkR2, wkA, wkB; vec3 wkO; float wkTrap;
float wkMap(vec3 q){
  q.xz = wkA * q.xz; q.yz = wkB * q.yz;
  float s = 1.; wkTrap = 9.;
  for(int i = 0; i < 5; i++){                                                  // twisted Sierpinski-tetrahedron folds
    q.xy = wkR * q.xy;
    if(q.x + q.y < 0.) q.xy = -q.yx;
    if(q.x + q.z < 0.) q.xz = -q.zx;
    if(q.y + q.z < 0.) q.zy = -q.yz;
    q.xz = wkR2 * q.xz;
    q = q * 2. - wkO;
    s *= 2.;
    wkTrap = min(wkTrap, dot(q, q));
  }
  return (length(q) - 1.6) / s;
}
vec3 gen(vec2 p){
  float g = fract(u_gene * 6.67);
  float bs = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  wkR = rot(.07 * sin(u_mtime * .23) + .1 * g);                                // gene: fold twist
  wkR2 = rot(.05 + .06 * sin(u_mtime * .17) + .06 * u_kick * bpulse(2.5));
  wkO = vec3(1., 1., 1.) * (1. + .08 * sin(u_mtime * .31));
  wkA = rot(u_mtime * .15 + bs * .4); wkB = rot(.6 + .2 * sin(u_mtime * .1));
  vec3 ro = vec3(0., 0., -4.), rd = normalize(vec3(p, 1.15));
  float t = 1.5, d = 1., hit = 0., stp = 0., glw = 0.;
  for(int i = 0; i < 56; i++){
    d = wkMap(ro + rd * t);
    glw += exp(-d * 30.);
    if(d < .001 * t){ hit = 1.; break; }
    t += d; stp += 1.;
    if(t > 7.) break;
  }
  vec3 col = pal(.6 + g) * glw * .004;
  if(hit > .5){
    vec3 q = ro + rd * t;
    vec2 e = vec2(.0015, -.0015);
    vec3 n = normalize(e.xyy * wkMap(q + e.xyy) + e.yyx * wkMap(q + e.yyx) + e.yxy * wkMap(q + e.yxy) + e.xxx * wkMap(q + e.xxx));
    wkMap(q);
    float rim = pow(1. - abs(dot(n, rd)), 2.);
    float dif = max(dot(n, normalize(vec3(.5, .8, -.6))), 0.);
    float ao = 1. - stp / 56.;
    float wave = exp(-abs(length(q) - u_beat * 2.) * 8.) * (.3 + u_kick);
    float band = 1. - smoothstep(.0, .12, abs(fract(sqrt(wkTrap) * 1.5 - u_mtime * .3) - .5));
    vec3 c = pal(sqrt(wkTrap) * .15 + length(q) * .35 + n.y * .15 + g + .1 * floor(u_beatCount / 4.));
    col += c * (rim * 1.2 + dif * .6 + .12 + band * .5 + wave) * ao * exp(-(t - 2.5) * .3);
  }
  return col;
}`},
// ------------------------------------------------------------------ WW_GYROSCOPE: three nested gimbal rings around a glowing core; on each beat one ring flips a quarter turn
{ name: 'WW_GYROSCOPE', style: 'graphic', energy: .7, cost: 2, prim: 1.0, sec: .5, xf: [1, 0, 0, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.1, 1.2, 1.2], aff: [.7, .6, .3, .6, .7, .4, .5, .4], src: `
vec3 wyAng; vec3 wyD; float wyC;
float wyTor(vec3 q, float R){ return length(vec2(length(q.xz) - R, q.y)) - .035; }
float wyMap(vec3 q){
  q.xz = rot(u_mtime * .2) * q.xz;
  q.yz = rot(wyAng.x) * q.yz;
  float d0 = wyTor(q, 1.);
  q.xy = rot(wyAng.y) * q.xy;
  float d1 = wyTor(q, .8);
  q.yz = rot(wyAng.z) * q.yz;
  float d2 = wyTor(q, .6);
  float core = length(q) - .14;
  float rod = length(vec2(length(q.xz), max(abs(q.y) - .6, 0.))) - .015;
  wyD = vec3(d0, d1, d2); wyC = min(core, rod);
  return min(min(min(d0, d1), d2), wyC);
}
vec3 gen(vec2 p){
  float g = fract(u_gene * 4.19);
  vec3 f = (u_beatPos - vec3(0., 1., 2.)) / 3.;
  vec3 flips = floor(f) + smoothstep(0., .15, fract(f));                       // each ring flips on every third beat, in turn
  wyAng = flips * 1.5708 + u_mtime * vec3(.31, -.23, .41) * (g < .5 ? 1. : 1.6);
  vec3 ro = vec3(0., 0., -3.4), rd = normalize(vec3(p, 1.4));
  float t = 1.8, d = 1., hit = 0.;
  vec3 gv = vec3(0.); float gc = 0.;
  for(int i = 0; i < 48; i++){
    d = wyMap(ro + rd * t);
    gv += exp(-max(wyD, 0.) * 35.); gc += exp(-max(wyC, 0.) * 25.);
    if(d < .0015){ hit = 1.; break; }
    t += d;
    if(t > 5.) break;
  }
  float kb = 1. + 1.2 * u_kick * bpulse(3.);
  vec3 col = (pal(g) * gv.x + pal(g + .33) * gv.y + pal(g + .66) * gv.z) * .035 * kb + pal(.5 + g) * gc * .03 * kb;
  if(hit > .5){
    vec3 q = ro + rd * t;
    vec2 e = vec2(.002, -.002);
    vec3 n = normalize(e.xyy * wyMap(q + e.xyy) + e.yyx * wyMap(q + e.yyx) + e.yxy * wyMap(q + e.yxy) + e.xxx * wyMap(q + e.xxx));
    wyMap(q);
    float rim = pow(1. - abs(dot(n, rd)), 2.);
    float k = wyD.x < min(wyD.y, wyD.z) ? 0. : wyD.y < wyD.z ? .33 : .66;
    vec3 c = wyC < min(wyD.x, min(wyD.y, wyD.z)) ? pal(.5 + g) * kb : pal(g + k);
    col += c * (rim * 1.2 + .25) * exp(-(t - 2.4) * .5);
  }
  return col;
}`},
// ------------------------------------------------------------------ WW_MOEBIUS: a Moebius strip of light turning in space, lanes with pulses running round its single side; it rolls a notch per beat
{ name: 'WW_MOEBIUS', style: 'psy', energy: .65, cost: 3, prim: 1.0, sec: .5, xf: [1, 0, 0, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.3, 1.0, 1.1], aff: [.6, .6, .4, .7, .6, .4, .5, .5], src: `
mat2 wmA, wmB; float wmP; vec2 wmCS; float wmAng;
float wmMap(vec3 q){
  q.yz = wmA * q.yz; q.xz = wmB * q.xz;
  float a = atan(q.z, q.x);
  vec2 cs = rot(a * .5 + wmP) * vec2(length(q.xz) - 1., q.y);                 // half twist -> one-sided strip
  wmCS = cs; wmAng = a;
  vec2 d = abs(cs) - vec2(.36, .015);
  return (min(max(d.x, d.y), 0.) + length(max(d, 0.))) * .7;
}
vec3 gen(vec2 p){
  float g = fract(u_gene * 2.39);
  float bs = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  wmP = bs * .785 + u_mtime * .15;
  wmA = rot(.95 + .2 * sin(u_mtime * .17)); wmB = rot(u_mtime * .22);
  vec3 ro = vec3(0., 0., -3.3), rd = normalize(vec3(p, 1.12));
  float b = dot(ro, rd), h = b * b - dot(ro, ro) + 1.96;
  vec3 col = vec3(0.);
  if(h > 0.){
    h = sqrt(h);
    float t = -b - h, tmax = -b + h, d = 1., hit = 0., glw = 0.;
    for(int i = 0; i < 56; i++){
      d = wmMap(ro + rd * t);
      glw += exp(-max(d, 0.) * 40.);
      if(d < .001){ hit = 1.; break; }
      t += max(d, .002);
      if(t > tmax) break;
    }
    if(hit > .5){
      vec3 q = ro + rd * t;
      vec2 e = vec2(.0015, -.0015);
      vec3 n = normalize(e.xyy * wmMap(q + e.xyy) + e.yyx * wmMap(q + e.yyx) + e.yxy * wmMap(q + e.yxy) + e.xxx * wmMap(q + e.xxx));
      wmMap(q);
      vec2 cs = wmCS; float a = wmAng;
      float lanes = 1. - smoothstep(0., .025, abs(abs(cs.x) - .18));
      float mid = 1. - smoothstep(0., .02, abs(cs.x));
      float rimE = 1. - smoothstep(0., .03, .36 - abs(cs.x));
      float run = pow(fract(a * 3. / TAU - u_mtime * .5), 6.);                  // pulses running round (seamless: 3 per lap)
      float rim = pow(1. - abs(dot(n, rd)), 2.);
      float depth = exp(-(t - 2.) * .6);
      vec3 c = pal(.3 * sin(a) + g + .1 * floor(u_beatCount / 4.));
      col += c * (rimE + (lanes + mid * .6) * (.3 + 1.2 * run) * (1. + .8 * u_kick * bpulse(3.)) + rim * .2 + .03) * depth;
    }
    col += pal(.5 + g) * glw * .003;
  }
  return col;
}`},
// ------------------------------------------------------------------ WW_DOTOCEAN: a sea of glowing dots in perspective rolling toward you; the kick drops a ripple ring into it
{ name: 'WW_DOTOCEAN', style: 'graphic', energy: .65, cost: 2, prim: 1.0, sec: .5, xf: [8, 0, 0, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [1.0, 1.2, 1.1], aff: [.6, .7, .4, .6, .6, .4, .6, .4], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 4.91);
  float dx = g < .5 ? .32 : .22, dz = .3;                                      // gene: dot spacing
  float zs = u_mtime * 1.1;
  float zoff = fract(zs / dz) * dz, r0 = floor(zs / dz);
  vec3 col = vec3(0.);
  for(int k = 0; k < 34; k++){
    float z = .5 + float(k) * dz - zoff;
    float Z = (float(k) + r0) * dz;
    float X = floor(p.x * z / dx + .5) * dx;
    float H = .16 * sin(X * 1.7 + Z * .9 - u_mtime * 1.5) + .1 * sin(X * .6 - Z * 1.3 + u_mtime * .8);
    float rr = length(vec2(X, Z - zs - 3.5));
    H += (.1 + .3 * u_kick) * bpulse(2.) * sin(rr * 3.5 - u_beat * 10.) * exp(-rr * .35);
    vec2 s = vec2(X, H - .8) / z + vec2(0., .22);
    float rad = .028 / z;
    float dd = length(p - s);
    float fog = exp(-z * .17) * smoothstep(.5, .9, z);
    col += pal(H * .9 + Z * .015 + .3 * g) * (smoothstep(rad, rad * .35, dd) + exp(-dd / rad * 1.5) * .25) * fog;
  }
  return col * (.75 + .7 * bpulse(3.));
}`},
// ------------------------------------------------------------------ WW_SPIRALMOIRE: two counter-wound fine spirals whose interference makes broad moire arms that wheel round; zoom punch on the kick
{ name: 'WW_SPIRALMOIRE', style: 'psy', energy: .65, cost: 1, prim: 1.0, sec: .6, xf: [8, 0, 0, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.3, 1.0, 1.1], aff: [.6, .6, .5, .8, .5, .5, .4, .5], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 6.13);
  float N = g < .5 ? 24. : 32.;                                                // gene: line count
  float bs = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  p /= 1. + .12 * u_kick * bpulse(3.);
  float px = fwidth(p.x);
  float r = length(p) + 1e-4, a = atan(p.y, p.x), lr = log(r);
  float phA = N * a / TAU + 7. * lr - u_mtime * .35 - bs * .25;
  float phB = (N + 3.) * a / TAU + 6. * lr + u_mtime * .2;
  float wA = px * length(vec2(N / TAU, 7.)) / r, wB = px * length(vec2((N + 3.) / TAU, 6.)) / r;   // analytic widths (no seam)
  float lA = 1. - smoothstep(0., wA * 1.2 + .035, abs(fract(phA) - .5));
  float lB = 1. - smoothstep(0., wB * 1.2 + .035, abs(fract(phB) - .5));
  float fade = (1. - smoothstep(.12, .4, max(wA, wB))) * smoothstep(1.4, .5, r);
  float F = smoothstep(.3, 1., .5 + .5 * cos(TAU * (phA - phB)));              // the moire arms
  vec3 col = (pal(.1 + g) * lA + pal(.6 + g) * lB) * (.18 + 1.1 * F * (.6 + .7 * bpulse(3.))) * fade;
  return col + pal(.35 + g) * lA * lB * .8 * fade;
}`},
// ------------------------------------------------------------------ WW_HYPERBOLOID: string art in 3D - straight threads between two turning rings make a hyperboloid waist that twists and untwists; a thread steps per beat
{ name: 'WW_HYPERBOLOID', style: 'graphic', energy: .65, cost: 2, prim: 1.0, sec: .5, xf: [8, 0, 0, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.1, 1.2, 1.1], aff: [.6, .6, .4, .7, .6, .4, .5, .4], src: `
float wwSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0., 1.); return length(pa - ba * h); }
vec2 whP(vec3 A){ return A.xy / (A.z + 2.6) * 1.6; }
vec3 gen(vec2 p){
  float g = fract(u_gene * 8.11);
  float N = 28.;
  float bs = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  float tw = 1.3 + .6 * sin(u_mtime * .3) + .6 * u_kick * bpulse(2.);
  float spin = u_mtime * .3 + bs * TAU / N;
  float R = .6, Y = .46;
  mat2 tilt = rot(.38 + .1 * sin(u_mtime * .2));
  float px = fwidth(p.x);
  float fam2 = step(.5, g);                                                    // gene: one or two thread families (a full net)
  vec3 col = vec3(0.);
  for(int i = 0; i < 28; i++){
    float th = float(i) / N * TAU + spin;
    vec3 A = vec3(cos(th) * R, Y, sin(th) * R), A2 = vec3(cos(th + TAU / N) * R, Y, sin(th + TAU / N) * R);
    vec3 B = vec3(cos(th + tw) * R, -Y, sin(th + tw) * R), B2 = vec3(cos(th + tw + TAU / N) * R, -Y, sin(th + tw + TAU / N) * R);
    A.yz = tilt * A.yz; A2.yz = tilt * A2.yz; B.yz = tilt * B.yz; B2.yz = tilt * B2.yz;
    vec2 a = whP(A), b = whP(B);
    float shade = .4 + .6 * smoothstep(.7, -.7, (A.z + B.z) * .5);
    vec3 c = pal(.25 * sin(th) + g + .1 * floor(u_beatCount / 8.));
    col += c * exp(-wwSeg(p, a, b) / (px * 1.2 + .0012)) * shade * (.45 + .6 * bpulse(3.));
    col += pal(.5 + g) * (exp(-wwSeg(p, a, whP(A2)) / (px + .0015)) + exp(-wwSeg(p, b, whP(B2)) / (px + .0015))) * .5;
    if(fam2 > .5){
      vec3 C = vec3(cos(th - tw) * R, -Y, sin(th - tw) * R); C.yz = tilt * C.yz;
      col += pal(.25 * sin(th) + g + .5) * exp(-wwSeg(p, a, whP(C)) / (px * 1.2 + .0012)) * (.4 + .6 * smoothstep(.7, -.7, (A.z + C.z) * .5)) * .7;
    }
  }
  return col * .8;
}`},
// ------------------------------------------------------------------ WW_BILLIARD: a laser snake bouncing round a box forever (unfolded mirror images); a pulse runs down it every beat, a new shot every 2 bars
{ name: 'WW_BILLIARD', style: 'graphic', energy: .7, cost: 2, prim: 1.0, sec: .5, xf: [8, 0, 0, 0, 0, 0, 0], fb: .4, zoom: 1.0, orient: true,
  flv: [.9, 1.3, 1.2], aff: [.8, .7, .3, .6, .7, .3, .6, .3], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 2.71);
  vec2 B = vec2(u_aspect * .46, .44), W = 2. * B;
  vec2 u = p + B;
  float px = fwidth(p.x);
  float fe = min(B.x - abs(p.x), B.y - abs(p.y));
  vec3 col = pal(.5 + g) * (1. - smoothstep(0., px * 2. + .002, abs(fe))) * (.2 + .6 * u_kick * bpulse(4.));
  float nb = g < .5 ? 1. : 2.;                                                 // gene: one or two lasers
  for(int k = 0; k < 2; k++){
    if(float(k) >= nb) break;
    float bar = floor(u_beatCount / 8.) + float(k) * 17.;
    float th = .3 + 1.0 * hash11(bar * 1.3 + 3.1);
    vec2 dir = vec2(cos(th), sin(th)), nrm = vec2(-dir.y, dir.x);
    float L = 5.5;
    vec2 S = W * vec2(hash11(bar + .3), hash11(bar + .7)) + dir * (u_mtime * .5 + (floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos))) * .25);
    vec2 c0 = floor(S / W);
    for(int i = 0; i < 6; i++){
      for(int j = 0; j < 9; j++){
        vec2 cell = c0 + vec2(float(i), float(j));
        if(abs(dot((cell + .5) * W - S, nrm)) > length(W) * .6) continue;      // the path never comes near this cell
        vec2 U = cell * W + mix(u, W - u, mod(cell, 2.));                      // this pixel's mirror image in that cell
        vec2 pa = U - S;
        float tt = clamp(dot(pa, dir), 0., L);
        float d = length(pa - dir * tt);
        float bri = pow(tt / L, 1.5) * .8 + exp(-abs(tt - u_beat * L) * 3.) * (.3 + u_kick);
        col += pal(tt * .12 + bar * .13 + g) * (exp(-d / (px + .002)) + exp(-d * 40.) * .12) * bri;
      }
    }
    vec2 H = S + dir * L, hm = mod(H, 2. * W);
    hm = mix(hm, 2. * W - hm, step(W, hm));                                    // fold the head back into the box
    col += pal(.1 + g) * exp(-length(u - hm) * 35.) * (.8 + u_kick);
  }
  return col;
}`},
// ------------------------------------------------------------------ WW_LISSARIBBON: a 3D lissajous knot of light turning in perspective, comets running along it; it lurches a step per beat
{ name: 'WW_LISSARIBBON', style: 'psy', energy: .65, cost: 2, prim: 1.0, sec: .6, xf: [1, 0, 0, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [1.3, 1.0, 1.1], aff: [.6, .6, .5, .7, .5, .5, .4, .5], src: `
float wwSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0., 1.); return length(pa - ba * h); }
vec3 gen(vec2 p){
  float g = fract(u_gene * 7.7);
  vec3 F = g < .33 ? vec3(3., 2., 5.) : g < .66 ? vec3(5., 4., 3.) : vec3(2., 3., 7.);   // gene: knot frequencies
  float bs = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  mat2 ry = rot(u_mtime * .2 + bs * .35), rx = rot(.45 + .25 * sin(u_mtime * .17));
  float ph = u_mtime * .13;
  float px = fwidth(p.x);
  vec3 col = vec3(0.);
  vec2 prev = vec2(0.); float pz = 0.;
  for(int i = 0; i <= 180; i++){
    float t = float(i) / 180. * TAU;
    vec3 q = vec3(sin(F.x * t + ph), sin(F.y * t + 1.3), sin(F.z * t + ph * 1.4 + .5)) * .85;
    q.xz = ry * q.xz; q.yz = rx * q.yz;
    float z = q.z + 2.8;
    vec2 s = q.xy / z * .95;
    if(i > 0){
      float d = wwSeg(p, prev, s);
      float zz = (z + pz) * .5;
      float w = .011 / zz * (1. + .5 * u_kick * bpulse(3.));
      float run = pow(fract(t / TAU * 5. - u_mtime * .25), 5.);
      vec3 c = pal(.5 + .35 * sin(t + u_mtime * .1) + g) * (smoothstep(w + px, w * .5, d) * .9 + exp(-d / (w * 3.)) * .25) * (.4 + 1.3 * run) * exp(-(zz - 2.) * .5);
      col = max(col, c);
    }
    prev = s; pz = z;
  }
  return col * (.8 + .6 * bpulse(3.));
}`},
// ------------------------------------------------------------------ WW_STARPOLY: nested star polygons {n/k} turning against each other, snapping a point per beat; every bar they re-star (new k)
{ name: 'WW_STARPOLY', style: 'psy', energy: .65, cost: 1, prim: 1.0, sec: .6, xf: [8, 0, 0, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.3, 1.0, 1.1], aff: [.6, .6, .5, .8, .5, .5, .4, .5], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 9.3);
  float n = g < .5 ? 7. : 9.;                                                  // gene: heptagram / enneagram family
  float bar = floor(u_beatCount / 4.);
  float bs = floor(u_beatPos) + smoothstep(0., .25, fract(u_beatPos));
  float px = fwidth(p.x) * 1.5;
  float R = .44 * (1. + .06 * sin(u_mtime * .7)) * (1. + .08 * u_kick * bpulse(3.));
  float sA = TAU / n;
  vec3 col = vec3(0.);
  for(int l = 0; l < 4; l++){
    float fl = float(l);
    float k = 2. + floor(hash11(bar * 3.1 + fl * 7. + g) * (n < 8. ? 2. : 3.));
    float rotA = (mod(fl, 2.) * 2. - 1.) * (u_mtime * .15 + bs * PI / n) + fl * .3;
    vec2 q = rot(rotA) * p;
    float h = R * cos(PI * k / n), hw = R * sin(PI * k / n);
    float d = 1e9;
    for(int j = 0; j < 9; j++){
      if(float(j) >= n) break;
      float th = float(j) * sA;
      vec2 nn = vec2(cos(th), sin(th));
      d = min(d, length(vec2(dot(q, nn) - h, max(abs(dot(q, vec2(-nn.y, nn.x))) - hw, 0.))));
    }
    float qa = atan(q.y, q.x) - PI * k / n;
    float va = floor(qa / sA + .5) * sA + PI * k / n;                          // nearest star point
    float vd = length(q - R * vec2(cos(va), sin(va)));
    col += pal(fl * .2 + g + .05 * bar) * ((1. - smoothstep(0., px + .002, d)) * (.8 + .7 * bpulse(3.)) + exp(-d * 60.) * .12 + exp(-vd * 80.) * .8 * bpulse(2.));
    R *= .58 + .05 * sin(u_mtime * .3 + fl);
  }
  return col;
}`},
// ------------------------------------------------------------------ WW_LIGHTCONE: a projector overhead throws a turning cone of beams onto the floor, spots skating round; the kick widens the cone
{ name: 'WW_LIGHTCONE', style: 'graphic', energy: .75, cost: 2, prim: 1.0, sec: .5, xf: [8, 0, 0, 0, 0, 0, 0], fb: .4, zoom: 1.0, orient: true,
  flv: [1.0, 1.3, 1.2], aff: [.8, .7, .3, .6, .7, .3, .6, .3], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 3.93);
  float N = g < .5 ? 10. : 16.;                                                // gene: beam count
  float bs = floor(u_beatPos) + smoothstep(0., .25, fract(u_beatPos));
  float px = fwidth(p.x);
  vec3 A = vec3(0., .95, 4.);
  vec3 ax = normalize(vec3(.4 * sin(u_mtime * .37), -1., .35 * cos(u_mtime * .29)));
  vec3 e1 = normalize(cross(ax, vec3(0., 0., 1.))), e2 = cross(ax, e1);
  float al = .42 + .08 * sin(u_mtime * .5) + .18 * u_kick * bpulse(2.);
  float spin = u_mtime * .4 + bs * PI / N;
  vec2 a2 = A.xy / A.z * 1.5;
  vec3 col = vec3(0.);
  for(int i = 0; i < 16; i++){
    if(float(i) >= N) break;
    float ph = float(i) / N * TAU + spin;
    vec3 d = cos(al) * ax + sin(al) * (cos(ph) * e1 + sin(ph) * e2);
    float t = (-1. - A.y) / min(d.y, -.05);
    vec3 E = A + d * t;
    vec2 es = E.xy / max(E.z, .5) * 1.5;
    vec2 pa = p - a2, ba = es - a2;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.);
    float dd = length(pa - ba * h);
    float w = .0015 + .006 * h;
    vec3 c = pal(float(i) / N * .5 + g + .1 * floor(u_beatCount / 4.));
    float flick = .6 + .4 * hash11(float(i) + floor(u_beatPos * 2.));
    col += c * (exp(-dd / (w + px)) * (1. - .55 * h) * flick * (.55 + 1.2 * u_kick * bpulse(3.)) + exp(-dd / (w * 6. + .01)) * .06);
    col += c * exp(-length((p - es) * vec2(1., 3.)) * 45.) * (.7 + .8 * bpulse(3.));
  }
  col += pal(.5 + g) * exp(-length(p - a2) * 50.) * (1. + u_kick);
  return col;
}`},
// ------------------------------------------------------------------ WW_SWARM: a swarm of light motes on tilted orbits round a core, each with a short trail; the kick blasts the swarm outward
{ name: 'WW_SWARM', style: 'psy', energy: .7, cost: 2, prim: 1.0, sec: .6, xf: [1, 0, 0, 0, 0, 0, 0], fb: .5, zoom: 1.0,
  flv: [1.3, 1.1, 1.2], aff: [.7, .6, .5, .7, .6, .5, .4, .5], src: `
vec3 wsPos(float fi, float ang, float R){
  vec3 q = vec3(cos(ang), sin(ang), 0.) * R;
  q.yz = rot(hash11(fi * 2.71 + .3) * PI) * q.yz;
  q.xz = rot(hash11(fi * 1.37 + .1) * TAU) * q.xz;
  return q;
}
vec3 gen(vec2 p){
  float g = fract(u_gene * 5.29);
  float burst = 1. + .45 * u_kick * bpulse(2.);
  float bs = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  mat2 W = rot(u_mtime * .12);
  float px = fwidth(p.x);
  vec3 col = vec3(0.);
  for(int i = 0; i < 48; i++){
    float fi = float(i);
    float h3 = hash11(fi * 3.17 + g), h4 = hash11(fi * 5.3 + .7);
    float R = (.45 + .5 * h3) * burst;
    float sp = (.35 + .6 * h4) * (h3 < .5 ? 1. : -1.);
    float ang = u_mtime * sp + h4 * TAU + bs * .4 * sp;                         // they lurch on every beat
    vec3 q1 = wsPos(fi, ang, R), q0 = wsPos(fi, ang - .45 * sign(sp), R);
    q1.xz = W * q1.xz; q0.xz = W * q0.xz;
    vec2 s1 = q1.xy / (q1.z + 2.6) * 1.3, s0 = q0.xy / (q0.z + 2.6) * 1.3;
    vec2 pa = p - s0, ba = s1 - s0;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.);
    float d = length(pa - ba * h);
    float zf = smoothstep(1.2, -1., q1.z);
    col += pal(h3 * .6 + g) * (exp(-d / (px + .0018)) * h * h + exp(-length(p - s1) / (px + .004)) * 1.2) * (.35 + .65 * zf);
  }
  col += pal(.5 + g) * exp(-length(p) * 9.) * (.15 + .5 * u_kick * bpulse(3.));
  return col;
}`},
// ------------------------------------------------------------------ WW_WAVEWALL: the live waveform's history as a wall of ridge lines receding into the dark, hidden lines removed; the front ridge slams on the kick
{ name: 'WW_WAVEWALL', style: 'graphic', energy: .7, cost: 2, prim: 1.0, sec: .5, xf: [8, 0, 0, 0, 0, 0, 0], fb: .25, zoom: 1.0, orient: true,
  flv: [1.0, 1.3, 1.1], aff: [.7, .8, .3, .6, .8, .3, .6, .3], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 2.23);
  float px = fwidth(p.y);
  float amp = .18 + .25 * u_kick * bpulse(3.);
  vec3 col = vec3(0.);
  float occ = -9.;
  for(int k = 0; k < 28; k++){
    float fk = float(k);
    float z = 1. + fk * .22;
    float x01 = p.x * z / 2.6 + .5;
    if(x01 < 0. || x01 > 1.) continue;
    float w = waveAt(x01, fk * 2.).r * 2. - 1.;
    float env = sin(x01 * PI);
    float y = -.75 + amp * w * env + .03 * sin(p.x * z * 7. + u_mtime * 2. + fk * .7) * env;
    float sy = y / z + .3;
    float vis = smoothstep(occ - px, occ + px, p.y);                           // hidden behind a nearer ridge?
    float line = 1. - smoothstep(0., px * 1.5 + .0012, abs(p.y - sy));
    vec3 c = pal(fk * .035 + g + .1 * floor(u_beatCount / 8.));
    col += c * (line * (.6 + .9 * bpulse(3.) * exp(-fk * .15)) + .04 * step(p.y, sy)) * vis * exp(-fk * .06);
    occ = max(occ, sy);
  }
  return col;
}`},
// ------------------------------------------------------------------ WW_NEURALNET: a layered network - a signal front crosses it once per bar, firing pulses down the active links; new weights every bar
{ name: 'WW_NEURALNET', style: 'graphic', energy: .65, cost: 2, prim: 1.0, sec: .5, xf: [8, 0, 0, 0, 0, 0, 0], fb: .35, zoom: 1.0, orient: true,
  flv: [.9, 1.3, 1.1], aff: [.6, .7, .3, .6, .7, .3, .6, .3], src: `
vec2 wnNode(float l, float j){ return vec2((l / 4. - .5) * u_aspect * .82, (j - 2.5) * .15 + .025 * sin(u_mtime * .9 + l * 1.3 + j * 2.1)); }
vec3 gen(vec2 p){
  float g = fract(u_gene * 7.07);
  float px = fwidth(p.x);
  float gapW = u_aspect * .82 / 4.;
  float gi = clamp(floor((p.x + u_aspect * .41) / gapW), 0., 3.);
  float fr = fract(u_beatPos / 4.) * 4.;                                       // the signal front crosses the net once per bar
  float bar = floor(u_beatCount / 4.);
  float u = clamp(fr - gi, 0., 1.);
  float act = step(gi, fr) * step(fr, gi + 1.);
  float kb = 1. + 1.5 * u_kick * bpulse(3.);
  vec3 col = vec3(0.);
  for(int a = 0; a < 6; a++){
    vec2 A = wnNode(gi, float(a));
    for(int b = 0; b < 6; b++){
      vec2 B = wnNode(gi + 1., float(b));
      float wgt = hash21(vec2(gi * 7. + float(a), float(b) + bar * 13. + g * 31.));
      vec2 pa = p - A, ba = B - A;
      float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.);
      float d = length(pa - ba * h);
      float on = max(step(.55, wgt), u_drop);
      vec3 c = pal(wgt * .5 + g + gi * .08);
      col += c * exp(-d / (px + .0012)) * (.08 + .25 * on);
      col += c * exp(-d / (px + .003)) * exp(-abs(h - u) * 25.) * act * on * kb;
    }
  }
  for(int l = 0; l < 2; l++){
    float L = gi + float(l);
    float lit = exp(-abs(fr - L) * 3.);
    for(int j = 0; j < 6; j++){
      float dd = length(p - wnNode(L, float(j)));
      float ring = 1. - smoothstep(0., px * 1.5 + .001, abs(dd - .022));
      col += pal(L * .2 + g) * (ring * (.6 + 1.2 * lit) + exp(-dd * 70.) * lit * 1.2);
    }
  }
  return col;
}`},
// ------------------------------------------------------------------ WW_TOPCITY: a neon city seen from straight above - rooftop outlines, flickering roof lights, traffic streaks; a pulse races down the streets on every beat
{ name: 'WW_TOPCITY', style: 'graphic', energy: .65, cost: 1, prim: 1.0, sec: .5, xf: [8, 0, 0, 0, 0, 0, 0], fb: .25, zoom: 1.0,
  flv: [.8, 1.3, 1.1], aff: [.6, .7, .3, .6, .7, .3, .6, .3], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 8.83);
  float zoom = (g < .5 ? 2.6 : 3.6) * (1. - .12 * u_kick * bpulse(3.));       // gene: altitude
  vec2 qc = vec2(u_mtime * .22, u_mtime * .09);
  vec2 q = rot(u_mtime * .04 + .35) * p * zoom + qc;
  float px = fwidth(q.x);
  float st = .1;
  float sy = floor(q.y + .5), oy = q.y - sy, sx = floor(q.x + .5), ox = q.x - sx;
  float onH = 1. - step(st, abs(oy)), onV = 1. - step(st, abs(ox));
  float curb = max((1. - smoothstep(0., px * 1.5, abs(abs(oy) - st))) * step(st, abs(ox)), (1. - smoothstep(0., px * 1.5, abs(abs(ox) - st))) * step(st, abs(oy)));
  float dH = sign(oy + 1e-4), hH = hash11(sy * 1.7 + g);
  float phH = fract(q.x * 2.5 - dH * u_mtime * (1.2 + hH) + hH * 9.);
  float carH = smoothstep(0., .1, phH) * (1. - smoothstep(.1, .45, phH)) * (1. - smoothstep(.012, .02 + px, abs(abs(oy) - .05))) * onH;
  float dV = sign(ox + 1e-4), hV = hash11(sx * 2.3 + g);
  float phV = fract(q.y * 2.5 - dV * u_mtime * (1.2 + hV) + hV * 9.);
  float carV = smoothstep(0., .1, phV) * (1. - smoothstep(.1, .45, phV)) * (1. - smoothstep(.012, .02 + px, abs(abs(ox) - .05))) * onV;
  float inB = step(st, abs(oy)) * step(st, abs(ox));
  vec2 bf = (fract(q) - st) / (1. - 2. * st);
  vec2 sub = floor(bf * 2.), sf = fract(bf * 2.) - .5;
  vec2 bid = floor(q) * 2. + sub;
  float hb = hash21(bid + g * 7.);
  float bd = max(abs(sf.x), abs(sf.y)) - .38 + .06 * hb;
  float pxs = px * 2. / (1. - 2. * st);
  float outline = 1. - smoothstep(0., pxs * 1.5 + .01, abs(bd));
  float win = step(max(abs(fract(sf.x * 5.) - .5), abs(fract(sf.y * 5.) - .5)), .22) * step(bd, -.04)
            * step(.62, hash21(bid * 3. + floor(sf * 5.) + floor(u_beatPos)));    // roof lights flicker per beat
  vec3 col = pal(hb * .4 + .5 + g) * (outline * (.35 + .5 * hb) + win * .35) * inB;
  col += pal(.3 + g) * curb * .25;
  col += (dH > 0. ? pal(.1 + g) : pal(.6 + g)) * carH * 1.2 + (dV > 0. ? pal(.1 + g) : pal(.6 + g)) * carV * 1.2;
  float onS = max(onH, onV);
  col += pal(.8 + g) * exp(-abs(length(q - qc) - u_beat * 4.) * 2.5) * onS * (.15 + .6 * u_kick);
  return col;
}`},
// ------------------------------------------------------------------ WW_ROSE: three rose curves (rhodonea, petal ratios n/d) turning against each other; every bar they bloom into new ratios
{ name: 'WW_ROSE', style: 'psy', energy: .6, cost: 2, prim: 1.0, sec: .6, xf: [8, 0, 0, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [1.3, .9, 1.0], aff: [.5, .6, .5, .8, .5, .5, .4, .5], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 4.47);
  float bar = floor(u_beatCount / 4.);
  float bs = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  float r = length(p), a = atan(p.y, p.x);
  float px = fwidth(p.x);
  float bloom = .3 + .7 * smoothstep(0., 1., u_beatPos - bar * 4.);           // grows in at the start of each bar
  vec3 col = vec3(0.);
  for(int l = 0; l < 3; l++){
    float fl = float(l);
    float pick = floor(hash11(bar * 1.9 + fl * 5.3 + g * 3.) * 8.);
    vec2 nd = pick < 1. ? vec2(2., 1.) : pick < 2. ? vec2(3., 1.) : pick < 3. ? vec2(5., 2.) : pick < 4. ? vec2(7., 3.) : pick < 5. ? vec2(4., 3.) : pick < 6. ? vec2(5., 3.) : pick < 7. ? vec2(6., 1.) : vec2(3., 2.);
    float k = nd.x / nd.y;
    float R = (.43 - fl * .1) * (1. + .1 * u_kick * bpulse(3.)) * bloom;
    float aa = a - ((fl - 1.) * u_mtime * .2 + bs * .2 * (mod(fl, 2.) * 2. - 1.));
    float d = 1e9;
    for(int j = 0; j < 6; j++){
      if(float(j) >= 2. * nd.y) break;
      float th = aa + TAU * float(j);
      float gr = R * k * sin(k * th) / max(r, .03);
      d = min(d, abs(r - R * cos(k * th)) / sqrt(1. + gr * gr));
      float gr2 = R * k * sin(k * (th + PI)) / max(r, .03);
      d = min(d, abs(r + R * cos(k * (th + PI))) / sqrt(1. + gr2 * gr2));      // the negative-radius half of the curve
    }
    col += pal(fl * .25 + g + .1 * bar) * (exp(-d / (px + .0015)) * (.6 + .7 * bpulse(3.)) + exp(-d * 30.) * .08);
  }
  return col + pal(.5 + g) * exp(-r * 30.) * (.2 + .6 * u_kick * bpulse(3.));
}`},
// ------------------------------------------------------------------ WW_HARMONOGRAPH: a decaying two-pendulum harmonograph drawing whose phases drift so the figure keeps re-weaving; the pen head runs in per two bars
{ name: 'WW_HARMONOGRAPH', style: 'psy', energy: .6, cost: 2, prim: 1.0, sec: .6, xf: [8, 0, 0, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [1.3, .9, 1.0], aff: [.5, .6, .5, .8, .5, .5, .4, .5], src: `
float wwSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0., 1.); return length(pa - ba * h); }
vec3 gen(vec2 p){
  float g = fract(u_gene * 3.03);
  float px = fwidth(p.x);
  vec4 fr = g < .5 ? vec4(2., 3.01, 3., 2.02) : vec4(3., 4.02, 2., 3.01);     // gene: frequency ratio
  float dt = .075, ph = u_mtime * .12;
  mat2 R1 = rot(fr.x * dt), R2 = rot(fr.y * dt), R3 = rot(fr.z * dt), R4 = rot(fr.w * dt);
  vec2 o1 = vec2(1., 0.), o2 = vec2(cos(ph), sin(ph)), o3 = vec2(cos(1.57 + ph * .7), sin(1.57 + ph * .7)), o4 = vec2(cos(.9), sin(.9));
  float amp = 1.;
  float S = .23 * (1. + .08 * u_kick * bpulse(3.));
  mat2 Wr = rot(.3 * sin(u_mtime * .05));
  float head = fract(u_beatPos / 8.) * 320.;
  float kb = .8 + .8 * bpulse(3.);
  vec2 prev = vec2(0.);
  vec3 col = vec3(0.);
  for(int i = 0; i < 320; i++){
    vec2 pt = Wr * (vec2(o1.y + o2.y, o3.y + o4.y) * amp * S * vec2(1.7, 1.));
    if(i > 0){
      float d = wwSeg(p, prev, pt);
      float fi = float(i);
      float b = .5 + .9 * exp(-abs(fi - head) * .05) * kb;
      col = max(col, pal(fi / 320. * .6 + g) * (exp(-d / (px + .0014)) + exp(-d * 60.) * .08) * b);
    }
    prev = pt;
    o1 = R1 * o1; o2 = R2 * o2; o3 = R3 * o3; o4 = R4 * o4;
    amp *= .9945;
  }
  return col;
}`},
// ------------------------------------------------------------------ WW_PLASMAGLOBE: a plasma ball - jagged filaments from the electrode to the glass, wandering; each beat they re-strike
{ name: 'WW_PLASMAGLOBE', style: 'psy', energy: .75, cost: 2, prim: 1.0, sec: .6, xf: [1, 0, 0, 0, 0, 0, 0], fb: .45, zoom: 1.0,
  flv: [1.3, 1.1, 1.3], aff: [.8, .6, .4, .6, .7, .4, .5, .4], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 2.97);
  float R = .42 * (1. + .03 * u_kick * bpulse(3.));
  float r = length(p);
  float px = fwidth(p.x);
  vec3 col = pal(.6 + g) * (exp(-abs(r - R) / (px + .002)) * .4 + exp(-abs(r - R) * 20.) * .05);   // the glass
  col += pal(.1 + g) * (exp(-r * 25.) * 1.2 + smoothstep(.07, .06, r) * .3);  // the electrode
  float N = g < .5 ? 6. : 9.;                                                  // gene: filament count
  float strike = .6 + 1.2 * u_kick * bpulse(3.);
  for(int i = 0; i < 9; i++){
    if(float(i) >= N) break;
    float fi = float(i);
    float ang = hash11(fi * 7.1 + g) * TAU + .6 * sin(u_mtime * (.3 + .2 * hash11(fi)) + fi * 2.) + .5 * (hash11(fi * 1.7 + floor(u_beatPos)) - .5);
    vec2 dir = vec2(cos(ang), sin(ang));
    float t = dot(p, dir) / R;
    float s = dot(p, vec2(-dir.y, dir.x));
    float env = sin(PI * clamp(t, 0., 1.));
    float seed = floor(u_beatPos) * 3.1;
    float off = ((noise(vec2(t * 7. + fi * 13., u_mtime * 2.5 + seed)) - .5) * .14 + (noise(vec2(t * 23. + fi * 5., u_mtime * 4. + seed)) - .5) * .04) * env;
    float d = abs(s - off);
    float m = smoothstep(-.02, .05, t) * (1. - smoothstep(.97, 1.01, t));
    col += pal(.75 + fi * .04 + g) * (exp(-d / (px + .0012)) * 1.1 + exp(-d * 60.) * .2) * m * strike;
    col += pal(.8 + g) * exp(-length(p - dir * R) * 60.) * .7 * strike;       // the contact spot on the glass
  }
  return col;
}`},
// ------------------------------------------------------------------ WW_LOXODROME: a turning globe wrapped in two families of loxodromes (rhumb spirals pole to pole); the net steps per beat, a band of light climbs it
{ name: 'WW_LOXODROME', style: 'psy', energy: .6, cost: 1, prim: 1.0, sec: .6, xf: [8, 0, 0, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.3, 1.0, 1.0], aff: [.6, .6, .5, .8, .5, .5, .4, .5], src: `
vec2 wlLines(vec3 s, float k, float N, float ofs){
  float lat = asin(clamp(s.y, -.999, .999)), lon = atan(s.x, s.z);
  float mer = log(tan(PI * .25 + lat * .5));                                   // Mercator latitude: loxodromes are straight there
  float v1 = (lon - k * mer) * N / TAU + ofs, v2 = (lon + k * mer) * N / TAU - ofs * .7;
  float w1 = min(fwidth(fract(v1)), fwidth(fract(v1 + .5))), w2 = min(fwidth(fract(v2)), fwidth(fract(v2 + .5)));
  float l1 = (1. - smoothstep(w1 * .7, w1 * 1.8 + .03, abs(fract(v1) - .5))) * (1. - smoothstep(.12, .3, w1));
  float l2 = (1. - smoothstep(w2 * .7, w2 * 1.8 + .03, abs(fract(v2) - .5))) * (1. - smoothstep(.12, .3, w2));
  return vec2(l1, l2);
}
vec3 gen(vec2 p){
  float g = fract(u_gene * 6.61);
  float bs = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  float R = .43 * (1. + .06 * u_kick * bpulse(3.));
  float r = length(p);
  float px = fwidth(p.x);
  float zz = sqrt(max(R * R - r * r, 0.));
  vec3 sf = vec3(p, zz) / R, sb = vec3(p, -zz) / R;
  mat2 spin = rot(u_mtime * .3), tilt = rot(.45 + .15 * sin(u_mtime * .2));
  sf.yz = tilt * sf.yz; sf.xz = spin * sf.xz;
  sb.yz = tilt * sb.yz; sb.xz = spin * sb.xz;
  float k = .9 + .3 * sin(u_mtime * .15);
  float N = g < .5 ? 10. : 14.;                                                // gene: spiral count
  vec2 Lf = wlLines(sf, k, N, bs * .5), Lb = wlLines(sb, k, N, bs * .5);
  float inside = 1. - smoothstep(R - px, R, r);
  float limb = zz / R;
  vec3 c1 = pal(.15 + g), c2 = pal(.6 + g);
  vec3 col = (c1 * Lf.x + c2 * Lf.y) * (.35 + .65 * limb) * inside * (.7 + .7 * bpulse(3.));
  col += (c1 * Lb.x + c2 * Lb.y) * .12 * inside;
  float lat = asin(clamp(sf.y, -1., 1.));
  col += pal(.35 + g) * (Lf.x + Lf.y) * exp(-abs(lat - (u_beat * 2. - 1.) * 1.5) * 6.) * (.4 + u_kick) * inside;
  col += pal(.5 + g) * exp(-abs(r - R) * 70.) * .35;
  return col;
}`},
// ------------------------------------------------------------------ WW_URCHIN: a spiky sea-urchin ball turning slowly; its spines shoot out on the kick and sway between beats, tips glowing
{ name: 'WW_URCHIN', style: 'psy', energy: .7, cost: 3, prim: 1.0, sec: .5, xf: [1, 0, 0, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.3, 1.0, 1.2], aff: [.7, .6, .4, .7, .6, .4, .5, .4], src: `
mat2 wuA, wuB; float wuH, wuTip;
float wuMap(vec3 q){
  q.xz = wuA * q.xz; q.yz = wuB * q.yz;
  float r = length(q);
  vec3 n = q / max(r, 1e-4), a = abs(n);
  vec2 uv = a.x > a.y && a.x > a.z ? n.yz / a.x : a.y > a.z ? n.xz / a.y : n.xy / a.z;   // cube-sphere face coordinates
  vec2 cu = uv * 2.;
  vec2 cid = floor(cu), lc = fract(cu) - .5;
  float hh = wuH * (.8 + .2 * sin(u_mtime * 3. + cid.x * 1.7 + cid.y * 2.3));
  float sp = pow(max(0., 1. - length(lc) * 1.7), 1.5) * hh;
  wuTip = sp / max(wuH, .01);
  return (r - .6 - sp) * .3;
}
vec3 gen(vec2 p){
  float g = fract(u_gene * 1.93);
  float bs = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  wuH = (g < .5 ? .35 : .5) + .12 * sin(u_mtime * .6) + .3 * u_kick * bpulse(2.5);   // gene: spine length
  wuA = rot(u_mtime * .2 + bs * .25); wuB = rot(.4 + .25 * sin(u_mtime * .13));
  vec3 ro = vec3(0., 0., -3.6), rd = normalize(vec3(p, 1.25));
  float b = dot(ro, rd), h = b * b - dot(ro, ro) + 2.1;
  vec3 col = vec3(0.);
  if(h > 0.){
    h = sqrt(h);
    float t = -b - h, tmax = -b + h, d = 1., hit = 0., glw = 0.;
    for(int i = 0; i < 72; i++){
      d = wuMap(ro + rd * t);
      glw += exp(-max(d, 0.) * 60.);
      if(d < .0012){ hit = 1.; break; }
      t += max(d, .002);
      if(t > tmax) break;
    }
    if(hit > .5){
      vec3 q = ro + rd * t;
      vec2 e = vec2(.002, -.002);
      vec3 n = normalize(e.xyy * wuMap(q + e.xyy) + e.yyx * wuMap(q + e.yyx) + e.yxy * wuMap(q + e.yxy) + e.xxx * wuMap(q + e.xxx));
      wuMap(q);
      float rim = pow(1. - abs(dot(n, rd)), 2.);
      vec3 c = pal(wuTip * .5 + g + .1 * floor(u_beatCount / 4.));
      col += c * (rim * .9 + .03 + wuTip * wuTip * (1. + 1.2 * u_kick * bpulse(3.))) * exp(-(t - 2.3) * .6);
    }
    col += pal(.4 + g) * glw * .004;
  }
  return col;
}`},
// ------------------------------------------------------------------ WW_HEXFLIP: a wall of hex tiles flipping over in 3D, a wave of flips rolling out from the centre on every beat; two-coloured sides
{ name: 'WW_HEXFLIP', style: 'graphic', energy: .7, cost: 1, prim: 1.0, sec: .4, xf: [8, 0, 0, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [1.0, 1.2, 1.2], aff: [.7, .7, .3, .6, .7, .3, .6, .3], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 9.41);
  float sc = g < .5 ? 5.5 : 8.;                                                // gene: tile size
  vec2 q = p * sc;
  float pxq = fwidth(q.x);
  const vec2 sH = vec2(1., 1.7320508);
  vec4 hc = floor(vec4(q, q - vec2(.5, 1.)) / sH.xyxy) + .5;
  vec4 hh = vec4(q - hc.xy * sH, q - (hc.zw + .5) * sH);
  vec4 h = dot(hh.xy, hh.xy) < dot(hh.zw, hh.zw) ? vec4(hh.xy, hc.xy) : vec4(hh.zw, hc.zw + .5);
  vec2 lc = h.xy, id = h.zw;
  float ph = u_beatPos - length(id * sH) * .15 - hash21(id) * .1;              // a wave of flips rolls outward, one per beat
  float fl = floor(ph) + smoothstep(0., .4, fract(ph));
  float cs = cos(fl * PI);
  float side = mod(floor(fl + .5), 2.);
  vec2 l2 = vec2(lc.x, lc.y / max(abs(cs), .03));
  float hd = max(dot(abs(l2), vec2(.5, .8660254)), abs(l2.x));
  float d = hd - .44 * (1. + .05 * u_kick * bpulse(3.));
  float px = pxq * 1.5 / max(abs(cs), .2);
  float edge = 1. - smoothstep(0., px + .02, abs(d));
  float fill = 1. - smoothstep(-px, 0., d);
  float inner = 1. - smoothstep(0., px + .02, abs(d + .14));
  vec3 c = pal(side * .5 + hash21(id) * .15 + g);
  return c * (edge * (.7 + .6 * bpulse(3.)) + fill * .05 + inner * .3 * side) * (.25 + .75 * abs(cs)) * step(.03, abs(cs));
}`},
// ------------------------------------------------------------------ WW_STRINGS: a harp of vibrating strings in standing-wave modes, the spectrum driving them; random strings are plucked hard on each beat
{ name: 'WW_STRINGS', style: 'graphic', energy: .65, cost: 1, prim: 1.0, sec: .6, xf: [8, 0, 0, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [.9, 1.3, 1.1], aff: [.6, .8, .3, .6, .8, .3, .6, .3], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 5.57);
  float N = g < .5 ? 9. : 14.;                                                 // gene: string count
  float px = fwidth(p.y);
  float xl = u_aspect * .46;
  float x01 = (p.x + xl) / (2. * xl);
  float inX = step(0., x01) * step(x01, 1.);
  vec3 col = vec3(0.);
  for(int i = 0; i < 14; i++){
    if(float(i) >= N) break;
    float fi = float(i);
    float y0 = ((fi + .5) / N - .5) * .82;
    float n = 1. + floor(hash11(fi * 3.1 + g * 7.) * 4.);
    float pl = step(.5, hash11(fi * 1.9 + floor(u_beatPos)));                  // plucked on this beat?
    float A = (.012 + .05 * fftAt(.03 + fi / N * .5) + .07 * pl * u_kick * bpulse(2.5)) * (.82 / N) * 3.;
    float sw = sin(n * PI * x01);
    float y = y0 + A * sw * cos(u_time * (9. + 4. * n) + fi);
    vec3 c = pal(fi / N * .6 + g);
    float env = step(abs(p.y - y0), A * abs(sw)) * .05;                        // the blur of the swing
    col += c * (exp(-abs(p.y - y) / (px * 1.2 + .001)) * (.5 + .8 * pl * bpulse(3.)) + env) * inX;
    float nx = abs(fract(x01 * n + .5) - .5) / n * 2. * xl;
    col += c * exp(-length(vec2(nx, p.y - y0)) * 120.) * .6 * inX;             // the nodes
  }
  col += pal(.5 + g) * (1. - smoothstep(0., px * 2. + .002, abs(abs(p.x) - xl))) * step(abs(p.y), .43) * .5;
  return col;
}`},
// ------------------------------------------------------------------ WW_XORSCAPE: the x XOR y field - lit cells where (x^y) mod M hits the beat's residue, scrolling (flat or as a floor); M changes every bar
{ name: 'WW_XORSCAPE', style: 'graphic', energy: .7, cost: 1, prim: 1.0, sec: .4, xf: [8, 0, 0, 0, 0, 0, 0], fb: .2, zoom: 1.0, orient: true,
  flv: [.9, 1.3, 1.2], aff: [.7, .7, .3, .6, .8, .3, .6, .3], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 4.03);
  float bar = floor(u_beatCount / 4.);
  vec2 q = p;
  float fade = 1.;
  if(g > .5){                                                                  // gene: flat wall / perspective floor
    float y = .3 - p.y;
    float z = .5 / max(y, .02);
    q = vec2(p.x * z, z);
    fade = smoothstep(0., .1, y) * exp(-z * .08);
  }
  q = q * 18. + vec2(u_mtime * 2.5, u_mtime * 1.7 + (floor(u_beatPos) + smoothstep(0., .25, fract(u_beatPos))) * 2.);
  float px = fwidth(q.x) + fwidth(q.y);
  ivec2 c = ivec2(floor(q)) + 8192;
  int v = c.x ^ c.y;
  int M = 5 + 2 * int(mod(bar, 5.));
  int ph = int(mod(u_beatCount, float(M)));
  int vm = v % M;
  float lit = vm == ph ? 1. : vm == (ph + 1) % M ? .35 : 0.;
  vec2 f = fract(q) - .5;
  vec2 dd = abs(f) - .36;
  float box = length(max(dd, 0.)) + min(max(dd.x, dd.y), 0.);
  float rim = 1. - smoothstep(0., px + .03, abs(box));
  float fill = 1. - smoothstep(-px, px, box);
  vec3 col = pal(float(v % 32) / 32. * .5 + g + .1 * bar) * lit * (rim * (.7 + .7 * bpulse(3.)) + fill * .22);
  return col * fade * (1. - smoothstep(.3, .8, px));
}`},
// ------------------------------------------------------------------ WW_SIERPFLAKE: six Sierpinski triangles round the centre (a hexagon) zooming in forever, seamlessly; the zoom lurches on the beat
{ name: 'WW_SIERPFLAKE', style: 'psy', energy: .65, cost: 2, prim: 1.0, sec: .6, xf: [8, 0, 0, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.3, 1.0, 1.1], aff: [.6, .6, .5, .8, .5, .5, .4, .5], src: `
float wzTri(vec2 p){ const float k = 1.7320508; p.x = abs(p.x) - 1.; p.y = p.y + 1. / k; if(p.x + k * p.y > 0.) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.; p.x -= clamp(p.x, -2., 0.); return -length(p) * sign(p.y); }
vec3 gen(vec2 p){
  float g = fract(u_gene * 3.61);
  float bs = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  float px = fwidth(p.x);
  vec2 pp = rot(u_mtime * .05 + (g < .5 ? 0. : .5236)) * p;                    // gene: flake orientation
  float a = atan(pp.y, pp.x), r = length(pp);
  float sec = PI / 3.;
  float af = abs(mod(a + PI * .5 + sec * .5, sec) - sec * .5);
  vec2 fp = r * vec2(sin(af), -cos(af));                                       // folded into the wedge below the apex
  float zt = fract(u_mtime * .07 + bs * .125);
  float s = exp2(-zt);                                                         // zoom by 2 per cycle about the apex: self-similar
  float K = 4.1239;                                                            // outer triangle height .42 on screen (hexagon fits)
  vec2 A = vec2(0., 1.1547005), B = vec2(-1., -.5773503), C = vec2(1., -.5773503);
  vec2 q = A + fp * s * K;
  float sc = s * K;
  float mask = smoothstep(-.42 - px, -.42 + px, fp.y);                          // inside the hexagon
  float kb = .55 + .8 * bpulse(3.) * (.4 + .6 * u_kick);
  vec3 col = pal(g) * exp(-abs(wzTri(q)) / sc / (px + .001)) * .6;
  for(int i = 0; i < 11; i++){
    float hole = abs(wzTri(-q * 2.) * .5) / sc;
    float size = 2. / sc;
    float vis = smoothstep(px * 4., px * 16., size);
    col += pal(log2(size) * .18 + g + u_mtime * .05) * exp(-hole / (px * .9 + .0008)) * vis * kb;
    vec2 V = A; float dm = length(q - A);
    float db = length(q - B); if(db < dm){ dm = db; V = B; }
    float dc = length(q - C); if(dc < dm){ V = C; }
    q = 2. * q - V; sc *= 2.;
  }
  col *= mask;
  col += pal(.5 + g) * exp(-abs(fp.y + .42) / (px + .0015)) * .5;              // the hexagon's rim
  return col;
}`},
// ------------------------------------------------------------------ WW_HILBERT: an endless Hilbert curve (mirrored copies chained) scrolling sideways, comets of light running along it
{ name: 'WW_HILBERT', style: 'graphic', energy: .6, cost: 2, prim: 1.0, sec: .5, xf: [8, 0, 0, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [.9, 1.3, 1.0], aff: [.6, .7, .3, .6, .8, .3, .6, .3], src: `
int whXY2D(int n, int x, int y){
  int d = 0;
  for(int s = n / 2; s > 0; s /= 2){
    int rx = (x & s) > 0 ? 1 : 0, ry = (y & s) > 0 ? 1 : 0;
    d += s * s * ((3 * rx) ^ ry);
    if(ry == 0){ if(rx == 1){ x = n - 1 - x; y = n - 1 - y; } int t = x; x = y; y = t; }
  }
  return d;
}
ivec2 whD2XY(int n, int d){
  int x = 0, y = 0, t = d;
  for(int s = 1; s < n; s *= 2){
    int rx = 1 & (t / 2), ry = 1 & (t ^ rx);
    if(ry == 0){ if(rx == 1){ x = s - 1 - x; y = s - 1 - y; } int tt = x; x = y; y = tt; }
    x += s * rx; y += s * ry; t /= 4;
  }
  return ivec2(x, y);
}
vec3 gen(vec2 p){
  float g = fract(u_gene * 2.83);
  int n = g < .5 ? 16 : 32;                                                    // gene: curve order
  float fn = float(n);
  vec2 q = p * fn / .92 + vec2(u_mtime * 1.2 + (floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos))) * 2., fn * .5);
  float px = fwidth(q.x);
  vec2 cf = floor(q);
  vec3 col = vec3(0.);
  if(cf.y < 0. || cf.y >= fn) return col;
  float copyI = floor(cf.x / fn);
  float lx = cf.x - copyI * fn;
  float mir = mod(copyI, 2.);                                                  // every other copy mirrored: the copies chain end to end
  int x = int(mir > .5 ? fn - 1. - lx : lx), y = int(cf.y);
  int d = whXY2D(n, x, y);
  int last = n * n - 1;
  vec2 f = fract(q) - .5;
  if(mir > .5) f.x = -f.x;
  float dist = 1e9;
  for(int k = 0; k < 2; k++){
    int dn = k == 0 ? d - 1 : d + 1;
    vec2 o;
    if(dn < 0) o = vec2(-1., 0.);
    else if(dn > last) o = vec2(1., 0.);
    else { ivec2 c2 = whD2XY(n, dn); o = vec2(c2 - ivec2(x, y)); }
    vec2 e = o * .5;
    float h = clamp(dot(f, e) / dot(e, e), 0., 1.);
    dist = min(dist, length(f - e * h));
  }
  float gpar = copyI * fn * fn + (mir > .5 ? float(last - d) : float(d));
  float line = 1. - smoothstep(.06, .06 + px * 1.5, dist);
  float run = pow(fract(gpar / 48. - u_mtime * .6), 4.);
  vec3 c = pal(.5 + .3 * sin(gpar / (fn * fn) * TAU + u_mtime * .1) + g);
  return c * (line * (.13 + 1.4 * run) + exp(-dist * 6.) * .05) * (.8 + .5 * bpulse(3.));
}`},
// ------------------------------------------------------------------ WW_DIALS: concentric dials of ticks counter-rotating, each ring stepping on the beat, light sweeping round them; a pointer jumps per beat
{ name: 'WW_DIALS', style: 'graphic', energy: .65, cost: 1, prim: 1.0, sec: .5, xf: [8, 0, 0, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.9, 1.3, 1.1], aff: [.6, .7, .3, .6, .7, .3, .6, .3], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 7.37);
  float r = length(p), a = atan(p.y, p.x);
  float px = fwidth(p.x);
  float stp = floor(u_beatPos) + smoothstep(0., .2, fract(u_beatPos));
  vec3 col = vec3(0.);
  for(int i = 0; i < 6; i++){
    float fi = float(i);
    float r0 = .07 + fi * .068;
    float n = 12. * (fi + 1.);
    float dir = mod(fi, 2.) * 2. - 1.;
    float phi = dir * (u_mtime * .05 * (1. + fi * .3) + stp * TAU / n * (1. + mod(fi + g * 3., 3.)));
    float ta = (a - phi) * n / TAU;
    float ti = floor(ta + .5);
    float major = 1. - step(.5, mod(ti, 4.));
    float ld = abs(ta - ti) * TAU / n * r;
    float len = major > .5 ? .045 : .022;
    float tick = (1. - smoothstep(px * .5, px * 1.5 + .0015, ld)) * smoothstep(r0 - px, r0, r) * (1. - smoothstep(r0 + len - px, r0 + len, r));
    float ring = 1. - smoothstep(0., px * 1.5, abs(r - r0));
    float hl = fract((a - phi * 3. - u_mtime * .4 * dir) / TAU);
    float lit = .3 + 1.2 * pow(hl, 6.) + .8 * u_kick * bpulse(3.) * major;
    col += pal(fi * .13 + g + .1 * floor(u_beatCount / 8.)) * (tick * lit + ring * .25);
  }
  col += pal(.5 + g) * (1. - smoothstep(0., px * 2., abs(r - .48))) * .3;
  float pa = stp * TAU / 16.;
  vec2 pd = vec2(cos(pa), sin(pa));
  col += pal(.1 + g) * exp(-length(p - pd * clamp(dot(p, pd), 0., .46)) / (px + .0015)) * (.8 + .8 * bpulse(3.));
  return col;
}`},
// ------------------------------------------------------------------ WW_PIPES: a maze of neon pipes with light flowing through; a pressure wave rings out on every beat, the maze re-routes every 2 bars
{ name: 'WW_PIPES', style: 'graphic', energy: .65, cost: 1, prim: 1.0, sec: .5, xf: [8, 0, 0, 0, 0, 0, 0], fb: .25, zoom: 1.0,
  flv: [.9, 1.3, 1.1], aff: [.6, .7, .3, .6, .7, .3, .6, .3], src: `
float wpR(vec2 c, float s){ return step(.42, hash21(c * 1.31 + s)); }
float wpU(vec2 c, float s){ return step(.42, hash21(c * 1.77 + s + 31.7)); }
vec3 gen(vec2 p){
  float g = fract(u_gene * 6.97);
  float sc = g < .5 ? 8. : 12.;                                                // gene: pipe scale
  vec2 qc = vec2(u_mtime * .3, -u_mtime * .2);
  vec2 q = p * sc + qc;
  float px = fwidth(q.x);
  vec2 c = floor(q), f = fract(q) - .5;
  float seed = floor(u_beatCount / 8.) * 7.3;
  float cR = wpR(c, seed), cL = wpR(c - vec2(1., 0.), seed), cU = wpU(c, seed), cD = wpU(c - vec2(0., 1.), seed);
  float d = 9.;
  if(cR > .5) d = min(d, length(vec2(f.x - clamp(f.x, 0., .5), f.y)));
  if(cL > .5) d = min(d, length(vec2(f.x - clamp(f.x, -.5, 0.), f.y)));
  if(cU > .5) d = min(d, length(vec2(f.x, f.y - clamp(f.y, 0., .5))));
  if(cD > .5) d = min(d, length(vec2(f.x, f.y - clamp(f.y, -.5, 0.))));
  float nc = cR + cL + cU + cD;
  float w = .13;
  float wall = 1. - smoothstep(0., px * 1.5 + .01, abs(d - w));
  float core = 1. - smoothstep(0., w, d);
  float flow = pow(fract((q.x + q.y) * .35 - u_mtime * .6), 6.);
  float wave = exp(-abs(length(q - qc) - u_beat * sc * .6) * 1.2) * (.3 + u_kick);
  float node = step(2.5, nc) * (1. - smoothstep(0., px * 1.5 + .01, abs(length(f) - .2)));
  vec3 colr = pal(.3 * sin((q.x - q.y) * .2) + g);
  vec3 col = colr * (wall * (.45 + .4 * bpulse(3.)) + core * (flow * .9 + wave * .8 + .04) + node * .6);
  return col + pal(.7 + g) * exp(-length(f) * 20.) * .1 * step(nc, .5);
}`},
// ------------------------------------------------------------------ WW_HELIXTUNNEL: flying down the inside of a double helix - two beaded strands spiralling past, base-pair rungs flashing; a rush forward per beat
{ name: 'WW_HELIXTUNNEL', style: 'psy', energy: .7, cost: 1, prim: 1.0, sec: .6, xf: [8, 0, 0, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [1.3, 1.1, 1.2], aff: [.7, .6, .5, .7, .6, .5, .4, .5], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 8.27);
  float bs = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  p /= 1. + .1 * u_kick * bpulse(3.);
  float px = fwidth(p.x);
  float r = length(p) + 1e-4, a = atan(p.y, p.x);
  float z = .32 / r + u_mtime * .9 + bs * .5;
  float tw = g < .5 ? .35 : .5;                                                // gene: helix pitch
  float x = fract(a / TAU - z * tw);                                           // 0 = strand one, .5 = strand two
  float zw = px * .32 / (r * r);                                               // analytic pixel widths (no atan seam)
  float xw = length(vec2(px / r / TAU, tw * zw));
  float d1 = min(x, 1. - x), d2 = abs(x - .5);
  float sw = .012;
  float strand = (1. - smoothstep(sw, sw + xw * 1.5, d1)) + (1. - smoothstep(sw, sw + xw * 1.5, d2));
  float bead = 1. - smoothstep(.1, .2, abs(fract(z * 3.) - .5));
  float Nr = 4.;
  float rid = floor(z * Nr);
  float rung = (1. - smoothstep(.06, .06 + zw * Nr * 1.5, abs(fract(z * Nr) - .5))) * step(sw, min(d1, d2));
  float side = step(.5, x);
  rung *= step(abs(side - mod(rid, 2.)), .5);                                  // each rung on its own half
  float base = step(.25, mod(x, .5));
  float rh = hash11(rid + g * 13.);
  float flash = step(fract(rh * 7.3 + floor(u_beatPos) * .37), .35);
  vec3 col = pal(.1 + g + .2 * sin(z * .2)) * strand * (.6 + .5 * bpulse(3.)) * (1. + .6 * bead);
  col += pal(rh * .5 + base * .25 + g) * rung * (.35 + flash * (.6 + 1.2 * u_kick * bpulse(3.)));
  float fog = smoothstep(.0, .12, r) * exp(-max(.32 / r - 1., 0.) * .25) * (1. - smoothstep(.3, .9, xw * 20.)) * (1. - smoothstep(.45, .8, r));
  return col * fog;
}`},
// ------------------------------------------------------------------ WW_SUPERSHAPE: nested superformula outlines (Gielis) counter-rotating, their curvature morphing into new shapes at each bar
{ name: 'WW_SUPERSHAPE', style: 'psy', energy: .6, cost: 1, prim: 1.0, sec: .6, xf: [8, 0, 0, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [1.3, 1.0, 1.0], aff: [.5, .6, .5, .8, .5, .5, .4, .5], src: `
float wsF(float th, float m, float n1, float n2){ float t1 = pow(abs(cos(m * th * .25)), n2), t2 = pow(abs(sin(m * th * .25)), n2); return pow(max(t1 + t2, 1e-3), -1. / n1); }
vec3 gen(vec2 p){
  float g = fract(u_gene * 5.03);
  float m0 = g < .25 ? 4. : g < .5 ? 6. : g < .75 ? 8. : 10.;                  // gene: symmetry (even: seamless)
  float r = length(p), a = atan(p.y, p.x);
  float px = fwidth(p.x);
  float bar = floor(u_beatCount / 4.);
  float mb = smoothstep(0., 1.5, u_beatPos - bar * 4.);                        // morph during the first beats of the bar
  float R = .44 * (1. + .07 * u_kick * bpulse(3.));
  vec3 col = vec3(0.);
  for(int l = 0; l < 5; l++){
    float fl = float(l);
    float m = m0 + 2. * mod(fl, 2.);
    float n1 = mix(mix(.4, 2.2, hash11((bar - 1.) * 1.1 + fl * 3.7 + g)), mix(.4, 2.2, hash11(bar * 1.1 + fl * 3.7 + g)), mb) + .15 * sin(u_mtime * .4 + fl);
    float n2 = mix(mix(.6, 3., hash11((bar - 1.) * 2.3 + fl * 1.3 + g)), mix(.6, 3., hash11(bar * 2.3 + fl * 1.3 + g)), mb);
    float ang = a - (mod(fl, 2.) * 2. - 1.) * (u_mtime * .12 + fl * .4);
    float norm = max(1., wsF(PI / m, m, n1, n2));
    float rs = R * wsF(ang, m, n1, n2) / norm;
    float dr = (R * wsF(ang + .01, m, n1, n2) / norm - rs) / .01;
    float d = abs(r - rs) / sqrt(1. + dr * dr / max(r * r, 1e-3));
    col += pal(fl * .18 + g + .08 * bar) * (exp(-d / (px + .0015)) * (.6 + .7 * bpulse(3.)) + exp(-d * 25.) * .07);
    R *= .74;
  }
  return col;
}`},
];

NEW.forEach(g => {
  g.flv = { psy: g.flv[0], techno: g.flv[1], peak: g.flv[2] };
  if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff;
  if(/[?&]try=[^&]*\b(new|classic)\b/.test(location.search)) AEIOU.GENS.push(g);   // A/B: new patterns join the pool only with ?try=new / classic
});
})();
