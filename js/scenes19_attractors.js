// aeiou visualizer - generator expansion XIX: STRANGE ATTRACTORS & 3D CREATURES (names prefixed SA_)
// Pure-maths sculptures floating in black space: the Lorenz, Aizawa, Thomas and Halvorsen attractors integrated per pixel
// (RK2, <= 120 steps) and drawn as glowing 3D trails in perspective (their symmetries give the extra loops for free), the
// Clifford / de Jong map as silk filigree ribbons, and raymarched living forms: a gyroid cathedral and a Menger sponge to fly
// through, glossy neon metaballs, a writhing torus-knot creature and a coral that sprouts and unfurls. Each entry is a family:
// u_gene picks the variant (>= 3 axes), u_seed is never used for discrete choices. Motion on u_mtime only.
window.AEIOU = window.AEIOU || {};

(function(){
const NEW = [
// ------------------------------------------------------------------ SA_LORENZ: the Lorenz butterfly as glowing comet trails (trajectory + its mirror twin), turning slowly in perspective
{ name: 'SA_LORENZ', style: 'psy', energy: .5, cost: 3, prim: 1.0, sec: .5, xf: [4, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0, orient: true,
  flv: [1.2, .9, 1], aff: [.5, .6, .3, .4, .3, .5, .4, .6], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float sgD(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0., 1.)); }
vec3 cRot(vec3 w, float ay, float el, float rl){ w.xz = rot(ay) * w.xz; w.yz = rot(el) * w.yz; w.xy = rot(rl) * w.xy; return w; }
mat3 cMat(float ay, float el, float rl){ return mat3(cRot(vec3(1., 0., 0.), ay, el, rl), cRot(vec3(0., 1., 0.), ay, el, rl), cRot(vec3(0., 0., 1.), ay, el, rl)); }
float trl(vec2 p, vec2 a, vec2 b, float w, float px, float sty){
  float d = sgD(p, a, b), c;
  if(sty > 1.5){ c = 1. - smoothstep(w * .45, w * .45 + px * 1.5, abs(d - w * 1.6)); }          // hollow tube outline
  else c = 1. - smoothstep(w, w + px * 1.5, d);
  if(sty > .5 && sty < 1.5){ float e = length(p - b); c = c * .3 + (1. - smoothstep(w * 2.2, w * 2.2 + px * 1.5, e)); }   // beads
  return c + .00025 / (d * d + .00025) * .035;
}
vec3 tSeg(vec2 p, vec3 w, inout vec2 pa, float on, float fl, float hue, float dz, float lw, float px, float sty, float hd){
  float z = 2.2 + w.z; vec2 b = w.xy * 2.2 / z;
  vec3 o = vec3(0.);
  if(on > .5) o = pal(hue + w.z * dz) * trl(p, pa, b, lw * 2.2 / z, px, sty) * (.28 + 1.3 * pow(fl, 10.) * hd) * exp(-max(w.z + .2, 0.) * 1.6);
  pa = b; return o;
}
vec3 lzF(vec3 v, float r){ return vec3(10. * (v.y - v.x), v.x * (r - v.z) - v.y, v.x * v.y - 2.6667 * v.z); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  if(abs(p.x) > .95 || abs(p.y) > .62) return vec3(0.);
  float rho = 28. + 3. * floor(hS(1.) * 3.), sty = floor(hS(2.) * 3.), cm = floor(hS(3.) * 3.), nC = 1. + floor(hS(4.) * 3.), hue = hS(5.), sd = floor(hS(6.) * 4.);
  vec3 v = sd < .5 ? vec3(2.43, 3.03, 17.98) : sd < 1.5 ? vec3(8.34, .74, 34.54) : sd < 2.5 ? vec3(-1.55, -2.67, 16.27) : vec3(3.12, 1.58, 23.72);
  v += vec3(sin(t * .043), cos(t * .037), sin(t * .029)) * .7;              // the seed drifts: the trail slowly writhes
  float ay = hS(7.) * TAU + t * .06 * (hS(8.) < .5 ? -1. : 1.), el = mix(-.15, .45, hS(9.)) + .12 * sin(t * .041);
  float k = .019 * 28. / rho;
  mat3 M = cMat(ay, el, .1 * sin(t * .03)) * mat3(k, 0., 0., 0., 0., k, 0., k, 0.);   // lorenz (x, y, z) -> world (x, z, y)
  vec3 c = vec3(0., 0., rho - 3.);
  const float DT = .032;
  float lw = .0014 + .0016 * u_bass + .0015 * u_drop, hd = 1. + 1.6 * u_kick, dz = cm > .5 && cm < 1.5 ? .6 : 0.;
  vec3 col = vec3(0.); vec2 a1 = vec2(0.), a2 = vec2(0.);
  for(int i = 0; i < 120; i++){
    vec3 f1 = lzF(v, rho); v += lzF(v + f1 * (DT * .5), rho) * DT;
    float fi = float(i) / 120., on = float(i > 1);
    float fl = fract(fi * nC - t * .1);                                    // comets flowing along the trail
    float h1 = cm < .5 ? fi * .45 : cm < 1.5 ? 0. : .3 * step(0., v.x), h2 = cm < .5 ? fi * .45 + .12 : cm < 1.5 ? .12 : .3 * step(0., -v.x);
    vec3 w = M * (v - c);
    col += tSeg(p, w, a1, on, fl, hue + h1, dz, lw, px, sty, hd);
    col += tSeg(p, M * ((v - c) * vec3(-1., -1., 1.)), a2, on, fract(fl + .5), hue + h2, dz, lw, px, sty, hd);   // the mirror twin (the system's symmetry)
    if(u_drop > .01 && mod(float(i), 3.) < .5){                            // the drop scatters sparks off the trail
      vec2 q = p - a1 - (hash22(vec2(float(i), sd + 7.)) - .5) * u_drop * .3;
      col += pal(hue + .5 + fi) * .00002 / (dot(q, q) + .00002) * u_drop;
    }
  }
  return col * (1. + .4 * u_drop);
}`},
// ------------------------------------------------------------------ SA_AIZAWA: the Aizawa attractor (apple core with a tube through it), three-fold dense trails, slow tumble
{ name: 'SA_AIZAWA', style: 'psy', energy: .45, cost: 3, prim: 1.0, sec: .5, xf: [4, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0, orient: true,
  flv: [1.2, .9, 1], aff: [.45, .6, .2, .5, .3, .5, .4, .7], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float sgD(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0., 1.)); }
vec3 cRot(vec3 w, float ay, float el, float rl){ w.xz = rot(ay) * w.xz; w.yz = rot(el) * w.yz; w.xy = rot(rl) * w.xy; return w; }
mat3 cMat(float ay, float el, float rl){ return mat3(cRot(vec3(1., 0., 0.), ay, el, rl), cRot(vec3(0., 1., 0.), ay, el, rl), cRot(vec3(0., 0., 1.), ay, el, rl)); }
float trl(vec2 p, vec2 a, vec2 b, float w, float px, float sty){
  float d = sgD(p, a, b), c;
  if(sty > 1.5){ c = 1. - smoothstep(w * .45, w * .45 + px * 1.5, abs(d - w * 1.6)); }
  else c = 1. - smoothstep(w, w + px * 1.5, d);
  if(sty > .5 && sty < 1.5){ float e = length(p - b); c = c * .3 + (1. - smoothstep(w * 2.2, w * 2.2 + px * 1.5, e)); }
  return c + .00025 / (d * d + .00025) * .035;
}
vec3 tSeg(vec2 p, vec3 w, inout vec2 pa, float on, float fl, float hue, float dz, float lw, float px, float sty, float hd){
  float z = 2.2 + w.z; vec2 b = w.xy * 2.2 / z;
  vec3 o = vec3(0.);
  if(on > .5) o = pal(hue + w.z * dz) * trl(p, pa, b, lw * 2.2 / z, px, sty) * (.28 + 1.3 * pow(fl, 10.) * hd) * exp(-max(w.z + .2, 0.) * 1.6);
  pa = b; return o;
}
vec3 azF(vec3 v, float cc, float ee){ return vec3((v.z - .7) * v.x - 3.5 * v.y, 3.5 * v.x + (v.z - .7) * v.y, cc + .95 * v.z - v.z * v.z * v.z / 3. - (v.x * v.x + v.y * v.y) * (1. + ee * v.z) + .1 * v.z * v.x * v.x * v.x); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  if(abs(p.x) > .95 || abs(p.y) > .62) return vec3(0.);
  float cc = hS(1.) < .5 ? .6 : .5, ee = hS(2.) < .6 ? .25 : .4, sty = floor(hS(3.) * 3.), cm = floor(hS(4.) * 3.), nC = 1. + floor(hS(5.) * 3.), hue = hS(6.), sd = floor(hS(7.) * 4.);
  vec3 v = sd < .5 ? vec3(-1.23, -.51, .08) : sd < 1.5 ? vec3(-.09, .14, .78) : sd < 2.5 ? vec3(.93, .9, .23) : vec3(1.19, -.83, .93);
  v += vec3(sin(t * .041), cos(t * .033), 0.) * .05;
  float ay = hS(8.) * TAU + t * .05 * (hS(9.) < .5 ? -1. : 1.), el = .3 + .35 * sin(t * .03 + hS(10.) * 6.);      // slow tumble
  mat3 M = cMat(ay, el, .25 * sin(t * .021)) * mat3(.29, 0., 0., 0., 0., .29, 0., .29, 0.);
  vec3 c = vec3(0., 0., .74);
  const float DT = .09;
  float lw = .0012 + .0014 * u_bass + .0015 * u_drop, hd = 1. + 1.6 * u_kick, dz = cm > .5 ? .5 : 0.;
  vec3 col = vec3(0.); vec2 a1 = vec2(0.), a2 = vec2(0.), a3 = vec2(0.);
  mat2 R1 = rot(2.0944), R2 = rot(4.1888);
  for(int i = 0; i < 80; i++){
    vec3 f1 = azF(v, cc, ee); v += azF(v + f1 * (DT * .5), cc, ee) * DT;
    float fi = float(i) / 80., on = float(i > 1);
    float fl = fract(fi * nC - t * .1), ha = cm < .5 ? fi * .4 : cm < 1.5 ? 0. : (v.z - .7) * .35;
    vec3 u = v - c;
    col += tSeg(p, M * u, a1, on, fl, hue + ha, dz, lw, px, sty, hd);
    col += tSeg(p, M * vec3(R1 * u.xy, u.z), a2, on, fract(fl + .33), hue + ha + .1, dz, lw, px, sty, hd);   // the near-rotational symmetry: two turned copies
    col += tSeg(p, M * vec3(R2 * u.xy, u.z), a3, on, fract(fl + .66), hue + ha + .2, dz, lw, px, sty, hd);
    if(u_drop > .01 && mod(float(i), 3.) < .5){
      vec2 q = p - a1 - (hash22(vec2(float(i), sd + 3.)) - .5) * u_drop * .3;
      col += pal(hue + .5 + fi) * .00002 / (dot(q, q) + .00002) * u_drop;
    }
  }
  return col * (1. + .4 * u_drop);
}`},
// ------------------------------------------------------------------ SA_THOMAS: Thomas' cyclically symmetric attractor - braided luminous loops seen down (or across) its 3-fold axis
{ name: 'SA_THOMAS', style: 'psy', energy: .4, cost: 3, prim: 1.0, sec: .5, xf: [4, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0, orient: true,
  flv: [1.3, .8, 1], aff: [.4, .6, .2, .5, .3, .5, .3, .8], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float sgD(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0., 1.)); }
vec3 cRot(vec3 w, float ay, float el, float rl){ w.xz = rot(ay) * w.xz; w.yz = rot(el) * w.yz; w.xy = rot(rl) * w.xy; return w; }
mat3 cMat(float ay, float el, float rl){ return mat3(cRot(vec3(1., 0., 0.), ay, el, rl), cRot(vec3(0., 1., 0.), ay, el, rl), cRot(vec3(0., 0., 1.), ay, el, rl)); }
float trl(vec2 p, vec2 a, vec2 b, float w, float px, float sty){
  float d = sgD(p, a, b), c;
  if(sty > 1.5){ c = 1. - smoothstep(w * .45, w * .45 + px * 1.5, abs(d - w * 1.6)); }
  else c = 1. - smoothstep(w, w + px * 1.5, d);
  if(sty > .5 && sty < 1.5){ float e = length(p - b); c = c * .3 + (1. - smoothstep(w * 2.2, w * 2.2 + px * 1.5, e)); }
  return c + .00025 / (d * d + .00025) * .035;
}
vec3 tSeg(vec2 p, vec3 w, inout vec2 pa, float on, float fl, float hue, float dz, float lw, float px, float sty, float hd){
  float z = 2.2 + w.z; vec2 b = w.xy * 2.2 / z;
  vec3 o = vec3(0.);
  if(on > .5) o = pal(hue + w.z * dz) * trl(p, pa, b, lw * 2.2 / z, px, sty) * (.28 + 1.3 * pow(fl, 10.) * hd) * exp(-max(w.z + .2, 0.) * 1.6);
  pa = b; return o;
}
vec3 thF(vec3 v, float b){ return sin(v.yzx) - b * v; }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  if(abs(p.x) > .95 || abs(p.y) > .62) return vec3(0.);
  float b = hS(1.) < .25 ? .2 : hS(1.) < .65 ? .208186 : hS(1.) < .85 ? .214 : .22;
  float sty = floor(hS(2.) * 3.), cm = floor(hS(3.) * 3.), nC = 1. + floor(hS(4.) * 3.), hue = hS(5.), sd = floor(hS(6.) * 4.), vw = step(.7, hS(7.));
  vec3 v = sd < .5 ? vec3(3.11, 1.19, 2.76) : sd < 1.5 ? vec3(2.15, 3.31, 2.06) : sd < 2.5 ? vec3(2.68, .83, 3.39) : vec3(2.48, 2.68, 2.);
  v += vec3(sin(t * .037), cos(t * .031), sin(t * .027)) * .08;
  float sp = t * .045 * (hS(8.) < .5 ? -1. : 1.);
  mat3 M = vw < .5 ? cMat(-.7854 + .3 * sin(t * .023), -.6155 + .3 * sin(t * .031), sp + hS(9.) * 6.)       // down the 3-fold axis: a spinning braided star
                   : cMat(sp * 1.3 + hS(9.) * 6., .25 * sin(t * .029), .1 * sin(t * .02));                    // tumbling around it
  M = M * .095;
  vec3 c = vec3(1.4);
  const float DT = .4;
  float lw = .0013 + .0015 * u_bass + .0015 * u_drop, hd = 1. + 1.6 * u_kick, dz = cm > .5 ? .5 : 0.;
  vec3 col = vec3(0.); vec2 a1 = vec2(0.), a2 = vec2(0.), a3 = vec2(0.);
  for(int i = 0; i < 80; i++){
    vec3 f1 = thF(v, b); v += thF(v + f1 * (DT * .5), b) * DT;
    float fi = float(i) / 80., on = float(i > 1);
    vec3 u = v - c;
    float fl = fract(fi * nC - t * .1), ha = cm < .5 ? fi * .45 : cm < 1.5 ? 0. : length(u) * .12;
    col += tSeg(p, M * u, a1, on, fl, hue + ha, dz, lw, px, sty, hd);
    col += tSeg(p, M * u.yzx, a2, on, fract(fl + .33), hue + ha + .13, dz, lw, px, sty, hd);   // the cyclic symmetry x -> y -> z
    col += tSeg(p, M * u.zxy, a3, on, fract(fl + .66), hue + ha + .26, dz, lw, px, sty, hd);
    if(u_drop > .01 && mod(float(i), 3.) < .5){
      vec2 q = p - a1 - (hash22(vec2(float(i), sd + 5.)) - .5) * u_drop * .3;
      col += pal(hue + .5 + fi) * .00002 / (dot(q, q) + .00002) * u_drop;
    }
  }
  return col * (1. + .4 * u_drop);
}`},
// ------------------------------------------------------------------ SA_HALVORSEN: the three-lobed Halvorsen attractor - swirling glowing threads around its symmetry axis
{ name: 'SA_HALVORSEN', style: 'psy', energy: .5, cost: 3, prim: 1.0, sec: .5, xf: [4, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0, orient: true,
  flv: [1.2, .9, 1], aff: [.5, .6, .3, .5, .3, .5, .5, .6], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float sgD(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0., 1.)); }
vec3 cRot(vec3 w, float ay, float el, float rl){ w.xz = rot(ay) * w.xz; w.yz = rot(el) * w.yz; w.xy = rot(rl) * w.xy; return w; }
mat3 cMat(float ay, float el, float rl){ return mat3(cRot(vec3(1., 0., 0.), ay, el, rl), cRot(vec3(0., 1., 0.), ay, el, rl), cRot(vec3(0., 0., 1.), ay, el, rl)); }
float trl(vec2 p, vec2 a, vec2 b, float w, float px, float sty){
  float d = sgD(p, a, b), c;
  if(sty > 1.5){ c = 1. - smoothstep(w * .45, w * .45 + px * 1.5, abs(d - w * 1.6)); }
  else c = 1. - smoothstep(w, w + px * 1.5, d);
  if(sty > .5 && sty < 1.5){ float e = length(p - b); c = c * .3 + (1. - smoothstep(w * 2.2, w * 2.2 + px * 1.5, e)); }
  return c + .00025 / (d * d + .00025) * .035;
}
vec3 tSeg(vec2 p, vec3 w, inout vec2 pa, float on, float fl, float hue, float dz, float lw, float px, float sty, float hd){
  float z = 2.2 + w.z; vec2 b = w.xy * 2.2 / z;
  vec3 o = vec3(0.);
  if(on > .5) o = pal(hue + w.z * dz) * trl(p, pa, b, lw * 2.2 / z, px, sty) * (.28 + 1.3 * pow(fl, 10.) * hd) * exp(-max(w.z + .2, 0.) * 1.6);
  pa = b; return o;
}
vec3 hvF(vec3 v, float a){ return -a * v - 4. * v.yzx - 4. * v.zxy - v.yzx * v.yzx; }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  if(abs(p.x) > .95 || abs(p.y) > .62) return vec3(0.);
  float a = hS(1.) < .25 ? 1.4 : hS(1.) < .5 ? 1.6 : hS(1.) < .8 ? 1.89 : 2.1;
  float sty = floor(hS(2.) * 3.), cm = floor(hS(3.) * 3.), nC = 1. + floor(hS(4.) * 3.), hue = hS(5.), sd = floor(hS(6.) * 4.), vw = step(.7, hS(7.));
  vec3 v = sd < .5 ? vec3(-9.17, 5.6, -9.84) : sd < 1.5 ? vec3(-2.96, -3.31, -10.72) : sd < 2.5 ? vec3(.5, -6.24, -5.25) : vec3(.82, -4.93, -1.6);
  v += vec3(sin(t * .039), cos(t * .033), sin(t * .025)) * .25;
  float sp = t * .05 * (hS(8.) < .5 ? -1. : 1.);
  mat3 M = vw < .5 ? cMat(-.7854 + .35 * sin(t * .027), -.6155 + .35 * sin(t * .035), sp + hS(9.) * 6.)
                   : cMat(sp * 1.2 + hS(9.) * 6., .45 + .3 * sin(t * .03), .1 * sin(t * .02));
  M = M * .03;
  vec3 c = vec3(-2.9);
  const float DT = .034;
  float lw = .0013 + .0015 * u_bass + .0015 * u_drop, hd = 1. + 1.6 * u_kick, dz = cm > .5 ? .5 : 0.;
  vec3 col = vec3(0.); vec2 a1 = vec2(0.), a2 = vec2(0.), a3 = vec2(0.);
  for(int i = 0; i < 92; i++){
    vec3 f1 = hvF(v, a); v += hvF(v + f1 * (DT * .5), a) * DT;
    float fi = float(i) / 92., on = float(i > 1);
    vec3 u = v - c;
    float fl = fract(fi * nC - t * .1), ha = cm < .5 ? fi * .45 : cm < 1.5 ? 0. : length(u) * .04;
    col += tSeg(p, M * u, a1, on, fl, hue + ha, dz, lw, px, sty, hd);
    col += tSeg(p, M * u.yzx, a2, on, fract(fl + .33), hue + ha + .13, dz, lw, px, sty, hd);   // the cyclic symmetry x -> y -> z
    col += tSeg(p, M * u.zxy, a3, on, fract(fl + .66), hue + ha + .26, dz, lw, px, sty, hd);
    if(u_drop > .01 && mod(float(i), 3.) < .5){
      vec2 q = p - a1 - (hash22(vec2(float(i), sd + 9.)) - .5) * u_drop * .3;
      col += pal(hue + .5 + fi) * .00002 / (dot(q, q) + .00002) * u_drop;
    }
  }
  return col * (1. + .4 * u_drop);
}`},
// ------------------------------------------------------------------ SA_CLIFFORD: Clifford / de Jong map attractors as silk filigree - fans of hair-fine strands along f(f(seed lines)), parameters drifting
{ name: 'SA_CLIFFORD', style: 'psy', energy: .4, cost: 3, prim: 1.0, sec: .6, xf: [4, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [1.3, .8, 1], aff: [.4, .6, .1, .6, .2, .5, .3, .8], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec2 clf(vec2 q, vec4 k, float dj){
  return dj < .5 ? vec2(sin(k.x * q.y) + k.z * cos(k.x * q.x), sin(k.y * q.x) + k.w * cos(k.y * q.y))
                 : vec2(sin(k.x * q.y) - cos(k.y * q.x), sin(k.z * q.x) - cos(k.w * q.y));
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float fam = floor(hS(1.) * 6.), nS = 3. + floor(hS(2.) * 5.), cm = floor(hS(3.) * 3.), hue = hS(4.), sk = hS(5.);
  vec4 k = fam < .5 ? vec4(-1.4, 1.6, 1., .7) : fam < 1.5 ? vec4(1.7, 1.7, .6, 1.2) : fam < 2.5 ? vec4(-1.7, 1.3, -.1, -1.21)
         : fam < 3.5 ? vec4(1.5, -1.8, 1.6, .9) : fam < 4.5 ? vec4(1.4, -2.3, 2.4, -2.1) : vec4(2.01, -2.53, 1.61, -.33);
  float dj = step(3.5, fam);
  k += .09 * vec4(sin(t * .031), sin(t * .023 + 1.), sin(t * .027 + 2.), sin(t * .019 + 3.));      // the shape morphs slowly
  float S = dj > .5 ? 2. : 1. + max(abs(k.z), abs(k.w)), sc = S / .43;
  vec2 q = rot(.1 * sin(t * .017) + (hS(6.) - .5) * .8) * p * sc;
  float pxa = px * sc;
  if(abs(q.x) > S * 1.3 || abs(q.y) > S * 1.3) return vec3(0.);
  float dmin = 1e5, sMin = 0., sgn = 1., halo = 0., dust = 0.;
  vec2 pv = vec2(0.);
  float y0 = (-.45 + .3 * hS(7.)) * S + .08 * S * sin(t * .05), x0 = (.2 + .3 * hS(8.)) * S + .08 * S * sin(t * .043 + 2.);
  for(int i = 0; i < 120; i++){                                            // a horizontal and a vertical seed line, each mapped three times: their images hug the attractor's sheets
    float fi = float(i), ln = step(59.5, fi), m = fi - ln * 60.;
    float u = -S + 2. * S * m / 59.;
    vec2 z = clf(clf(clf(ln < .5 ? vec2(u, y0) : vec2(x0, u), k, dj), k, dj), k, dj);
    if(m > .5){
      vec2 pa = q - pv, ba = z - pv; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0., 1.);
      float d = length(pa - ba * h), ds = d / sc;
      halo += .0002 / (ds * ds + .0002);
      if(d < dmin){ dmin = d; sMin = (m - 1. + h) / 59. + ln * 1.7; sgn = sign(ba.x * pa.y - ba.y * pa.x); }
    }
    if(mod(m, 3.) < .5){                                                     // star dust: the same seeds mapped further land all over the attractor
      vec2 z4 = clf(z, k, dj), z5 = clf(z4, k, dj);
      vec2 e4 = (q - z4) / sc, e5 = (q - z5) / sc;
      dust += .000004 / (dot(e4, e4) + .000004) + .000004 / (dot(e5, e5) + .000004);
    }
    pv = z;
  }
  // a fan of hair-fine parallel strands along the nearest curve, widening and narrowing along it like the attractor's sheets
  float Wr = S * (.004 + .022 * pow(.5 + .5 * sin(sMin * 9. + t * .13 + sk * 6.), 2.)) * (1. + .4 * u_bass + .8 * u_drop);
  float spc = 2. * Wr / nS, u = (dmin * sgn + Wr) / spc, j = floor(u);
  float inF = step(0., u) * step(u, nS);
  float dl = abs(fract(u) - .5) * spc;
  float strand = (1. - smoothstep(pxa * .35, pxa * 1.6, dl)) * inF;
  strand = mix(.35 * inF, strand, smoothstep(pxa * 2.5, pxa * 5., spc));   // strands closer than a few pixels merge into a sheen
  float edge = smoothstep(0., 1., min(u, nS - u));                          // the fan's outer strands fade out
  float core = 1. - smoothstep(pxa * .5, pxa * 2., dmin);
  float hh = cm < .5 ? sMin * .5 : cm < 1.5 ? j / nS * .35 : sMin * .2 + j / nS * .2;
  vec3 col = pal(hue + hh) * strand * (.35 + .65 * edge) * (.75 + .25 * sin(sMin * 40. - t * .7)) * (1. + .8 * u_kick);
  col += pal(hue + hh + .1) * core * .7 * (1. + u_kick);
  col += pal(hue + .3) * halo * .02 * (1. + u_drop);
  col += pal(hue + .55) * dust * (.5 + .8 * u_high + 1.2 * u_drop);
  return col * (1. + .3 * u_drop);
}`},
// ------------------------------------------------------------------ SA_GYROID: flying through a breathing gyroid cathedral - a corridor carved through the lattice, its cut edges as neon tracery, light waves on the beat
{ name: 'SA_GYROID', style: 'psy', energy: .55, cost: 3, prim: 1.0, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .2, zoom: 1.0, orient: true,
  flv: [1.2, 1, 1.1], aff: [.55, .5, .3, .8, .4, .5, .5, .8], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float gS = 2.5, gTh = .15, gR = .6, gPk = 0.;
float gyr(vec3 q){ return dot(sin(q), cos(q.yzx)); }
vec2 gPath(float z){ return gPk < .5 ? vec2(sin(z * .15) * .9 + sin(z * .067) * .5, cos(z * .11) * .55) : vec2(sin(z * .21) * .5, sin(z * .13) * .8); }
float mapG(vec3 p, out float cut){
  float sh = (abs(gyr(p * gS)) - gTh) / gS * .6;                          // the gyroid sheet
  float tun = gR - length(p.xy - gPath(p.z));                              // the flight corridor carved through it
  cut = sh - tun;
  return max(sh, tun);
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  gS = mix(2.1, 3.3, hS(1.)); gPk = step(.5, hS(7.));
  float lm = floor(hS(2.) * 3.), cmv = floor(hS(3.) * 3.), hue = hS(4.), sideC = step(.5, hS(5.));
  gTh = (.14 + .14 * hS(6.)) * (1. + .3 * sin(t * .13)) + .05 * u_bass;   // the walls breathe
  gR = .5 + .08 * sin(t * .07);
  float zc = t * .8;
  vec3 ro = vec3(gPath(zc), zc), ta = vec3(gPath(zc + 1.6), zc + 1.6);
  vec3 fw = normalize(ta - ro), rt = normalize(cross(vec3(0., 1., 0.), fw)), up = cross(fw, rt);
  float roll = cmv < .5 ? .25 * sin(t * .05) : cmv < 1.5 ? t * .04 : .6 * sin(t * .03);
  vec2 q = rot(roll) * p;
  const float FL = .9;
  vec3 rd = normalize(fw * FL + rt * q.x + up * q.y);
  float tt = .02, d = 1., gl = 0., cut;
  for(int i = 0; i < 64; i++){
    d = mapG(ro + rd * tt, cut);
    gl += exp(-d * 60.) * exp(-tt * .4);
    if(d < .0008 * tt + .0003) break;
    tt += d;
    if(tt > 8.) break;
  }
  vec3 col = pal(hue + .5) * gl * .0015;
  float hit = step(tt, 8.);
  tt = min(tt, 8.);
  vec3 hp = ro + rd * tt;
  vec2 e = vec2(.002, -.002); float cd;
  vec3 n = normalize(e.xyy * mapG(hp + e.xyy, cd) + e.yyx * mapG(hp + e.yyx, cd) + e.yxy * mapG(hp + e.yxy, cd) + e.xxx * mapG(hp + e.xxx, cd));
  mapG(hp, cut);
  vec3 Q = hp * gS;
  float g = gyr(Q), fog = exp(-tt * .38);
  float rim = pow(1. - abs(dot(n, rd)), 3.);
  float carved = step(cut, 0.);                                            // on the cut face of the sheet (else on the lattice itself)
  float ew = fwidth(cut);                                                  // (all derivatives outside loops and branches)
  float edge = 1. - smoothstep(.003, .003 + ew * 1.5, abs(cut));
  float dl = lm < .5 ? abs(fract(hp.z * .9 + .5) - .5) : lm < 1.5 ? abs(gyr(Q * 2. + vec3(1.3, .7, 2.1))) * .2 : abs(fract(atan(hp.y - gPath(hp.z).y, hp.x - gPath(hp.z).x) * 1.91) - .5);
  float aa = fwidth(dl);
  float ln = (1. - smoothstep(.02, .02 + aa * 1.5, dl)) * (1. - smoothstep(.15, .4, aa));   // ribs / seams / spokes
  float wave = exp(-abs(tt - u_beat * 7.) * 1.4) * (.3 + .9 * u_kick);    // a ring of light rushes away on every beat
  vec3 c = pal(hue + (sideC > .5 ? .5 * step(0., g) : 0.) + tt * .06);
  float L = (1. - carved) * (rim * .35 + .012) + carved * (.09 + ln * .8) + edge * (1.1 + 1.6 * wave) + ln * (1. - carved) * .25;
  col += c * L * fog * hit * (1. + .5 * u_drop);
  return col;
}`},
// ------------------------------------------------------------------ SA_MENGER: flying down the main tunnel of an infinite Menger sponge - neon edges on every square hole, bass breathing the scale
{ name: 'SA_MENGER', style: 'graphic', energy: .65, cost: 3, prim: 1.0, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .2, zoom: 1.0, orient: true,
  flv: [.9, 1.3, 1.1], aff: [.7, .5, .4, .8, .6, .3, .6, .2], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 mC = vec3(0.); float mK = 1., mTw = 0.;
float mapM(vec3 p, out float lev){
  p = mC + (p - mC) * mK;
  p.xy = rot(p.z * mTw) * p.xy;
  float d = -1e5, s = 1.; lev = 0.;
  for(int m = 0; m < 3; m++){
    vec3 a = mod(p * s, 2.) - 1.;
    s *= 3.;
    vec3 r = abs(1. - 3. * abs(a));
    float c = (min(max(r.x, r.y), min(max(r.y, r.z), max(r.z, r.x))) - 1.) / s;
    if(c > d){ d = c; lev = float(m); }
  }
  return d / mK * .8;
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float tw = floor(hS(1.) * 3.), cmv = floor(hS(2.) * 3.), hue = hS(3.), cmap = floor(hS(4.) * 3.);
  mTw = tw < .5 ? 0. : tw < 1.5 ? .12 : -.25;
  float zc = t * .55;
  vec3 ro = vec3(.09 * sin(t * .13), .09 * sin(t * .1 + 1.), zc);
  mC = vec3(0., 0., zc); mK = 1. + .05 * u_bass + .03 * sin(t * .1);       // bass breathes the scale around the camera
  vec3 fw = normalize(vec3(.12 * sin(t * .07), .1 * sin(t * .05), 1.)), rt = normalize(cross(vec3(0., 1., 0.), fw)), up = cross(fw, rt);
  float roll = cmv < .5 ? .15 * sin(t * .05) : cmv < 1.5 ? t * .05 : 1.5708 * floor(t * .02) + 1.5708 * smoothstep(.8, 1., fract(t * .02));
  vec2 q = rot(roll) * p;
  const float FL = 1.1;
  vec3 rd = normalize(fw * FL + rt * q.x + up * q.y);
  float tt = .01, d = 1., lv;
  for(int i = 0; i < 64; i++){
    d = mapM(ro + rd * tt, lv);
    if(d < .0007 * tt + .0002) break;
    tt += d;
    if(tt > 10.) break;
  }
  if(tt > 10.) return vec3(0.);
  vec3 hp = ro + rd * tt;
  float lev; mapM(hp, lev);
  vec2 e = vec2(.0012, -.0012); float dm;
  vec3 n = normalize(e.xyy * mapM(hp + e.xyy, dm) + e.yyx * mapM(hp + e.yyx, dm) + e.yxy * mapM(hp + e.yxy, dm) + e.xxx * mapM(hp + e.xxx, dm));
  float pw = tt * px / FL, fog = exp(-tt * .5);
  vec2 E = vec2(max(.006, pw * 1.6), -max(.006, pw * 1.6));               // a wide-footprint normal: it bends only near edges
  vec3 nB = normalize(E.xyy * mapM(hp + E.xyy, dm) + E.yyx * mapM(hp + E.yyx, dm) + E.yxy * mapM(hp + E.yxy, dm) + E.xxx * mapM(hp + E.xxx, dm));
  float edge = smoothstep(.05, .3, 1. - dot(n, nB)) * (1. - smoothstep(.02, .06, pw));   // fine holes fade out before they alias
  float rim = pow(1. - abs(dot(n, rd)), 3.);
  float wave = exp(-abs(tt - u_beat * 9.) * 1.3) * (.25 + .9 * u_kick);
  vec3 c = pal(hue + (cmap < .5 ? lev * .17 : cmap < 1.5 ? hp.z * .06 : tt * .08));
  return c * (edge * (1.1 + 1.6 * wave) + rim * .03 + .008) * fog * (1. + .4 * u_drop);
}`},
// ------------------------------------------------------------------ SA_METABALLS: glossy neon metaballs merging and splitting with the beat - rim light + reflected strip lights on black
{ name: 'SA_METABALLS', style: 'psy', energy: .5, cost: 2, prim: 1.0, sec: .4, xf: [4, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [1.2, 1, 1], aff: [.5, .6, .1, .4, .5, .4, .2, .8], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 bc[7]; float bR[7]; float nB = 5., gK = .25;
float mapB(vec3 p, out float hw){
  float d = 1e5; hw = 0.;
  for(int i = 0; i < 7; i++){
    if(float(i) >= nB) break;
    float di = length(p - bc[i]) - bR[i];
    float h = clamp(.5 + .5 * (di - d) / gK, 0., 1.);
    d = mix(di, d, h) - gK * h * (1. - h);
    hw = mix(float(i), hw, h);
  }
  return d;
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  nB = 5. + floor(hS(1.) * 3.);
  float lay = floor(hS(2.) * 3.), em = floor(hS(3.) * 3.), hue = hS(4.), hsp = .06 + .1 * hS(5.);
  float mg = smoothstep(0., 1., abs(fract(u_beatPos * .5) * 2. - 1.));     // merged on the downbeat, apart on the offbeat
  float spr = mix(.3, .62, mg) * (1. + .15 * u_drop);
  gK = .22 + .1 * u_bass;
  for(int i = 0; i < 7; i++){
    float fi = float(i), ph = hS(fi * 3.1 + 10.) * TAU;
    vec3 c;
    if(lay < .5){ float a = fi / nB * TAU + t * .15; c = vec3(cos(a), .35 * sin(a * 2. + t * .2), sin(a)) * vec3(1., 1., .6); }          // a ring
    else if(lay < 1.5) c = vec3(sin(t * (.21 + .05 * fi) + ph), sin(t * (.17 + .04 * fi) + ph * 1.7), sin(t * (.13 + .03 * fi) + ph * 2.3));   // a swarm
    else c = vec3(.35 * sin(t * .19 + ph), (fi / max(nB - 1., 1.) - .5) * 2.2 + .25 * sin(t * .23 + ph), .3 * cos(t * .17 + ph));       // a lava-lamp column
    bc[i] = c * spr * (lay > 1.5 ? .75 : 1.);
    bR[i] = (.15 + .09 * hS(fi * 5.7 + 2.)) * (1. + .12 * u_kick);
  }
  vec3 ro = vec3(0., 0., -3.), rd = normalize(vec3(p, 2.1));
  float ay = t * .05, ax = .25 * sin(t * .04);
  ro.yz = rot(ax) * ro.yz; rd.yz = rot(ax) * rd.yz; ro.xz = rot(ay) * ro.xz; rd.xz = rot(ay) * rd.xz;
  float tt = 2., d = 1., hw = 0., gl = 0.;
  for(int i = 0; i < 48; i++){
    d = mapB(ro + rd * tt, hw);
    gl += exp(-d * 18.);
    if(d < .001) break;
    tt += d;
    if(tt > 4.6) break;
  }
  vec3 col = pal(hue + .4) * gl * .004 * (1. + u_kick);
  if(d > .001) return col;
  vec3 hp = ro + rd * tt;
  vec2 e = vec2(.002, -.002); float dh;
  vec3 n = normalize(e.xyy * mapB(hp + e.xyy, dh) + e.yyx * mapB(hp + e.yyx, dh) + e.yxy * mapB(hp + e.yxy, dh) + e.xxx * mapB(hp + e.xxx, dh));
  float rim = 1. - max(dot(n, -rd), 0.);
  vec3 r = reflect(rd, n);
  float s;
  if(em < .5) s = abs(fract(r.y * 1.6 + t * .03) - .5);                    // horizontal strip lights
  else if(em < 1.5) s = abs(fract(atan(r.x, r.z) * .955 + t * .02) - .5) * 1.4;   // vertical light bars
  else s = min(abs(r.y - .55), abs(r.y + .35)) * 2.5;                       // two ring lights
  float env = (1. - smoothstep(.02, .05 + .1 * rim, s)) * (.4 + .6 * smoothstep(-.6, .4, r.y));
  float spec = pow(max(dot(r, normalize(vec3(.5, .7, -.4))), 0.), 60.);
  vec3 c = pal(hue + hw * hsp + rim * .15);
  float film = (1. - smoothstep(.05, .14, abs(fract(rim * 4. + hw * .3 - t * .12) - .5))) * smoothstep(.95, .5, rim) * rim;   // oil-slick contour rings
  col += c * (pow(rim, 2.5) * 1.1 + env * .75 + .012) + pal(hue + .33 + rim * .6 + hw * hsp) * film * .45 * (1. + u_kick) + pal(hue + .5 + hw * hsp) * spec * .8;
  return col * (1. + .4 * u_kick + .4 * u_drop);
}`},
// ------------------------------------------------------------------ SA_KNOTBEAST: a torus-knot creature - a thick knotted body writhing and twisting, neon rim + segment bands that pulse with the kick
{ name: 'SA_KNOTBEAST', style: 'psy', energy: .55, cost: 3, prim: 1.0, sec: .3, xf: [4, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [1.2, 1, 1.1], aff: [.6, .5, .4, .5, .6, .5, .6, .7], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float kP = 2., kQ = 3., kR = .48, kr = .22, kTh = .1, kPr = 0., kSeg = 24.;
float mapK(vec3 p, out float tk, out float ang){
  float a = atan(p.z, p.x), rr = length(p.xz), best = 1e5, t = u_mtime;
  tk = 0.; ang = 0.;
  for(int m = 0; m < 3; m++){
    float fm = float(m); if(fm >= kP) break;
    float s = (a + TAU * fm) / kP;                                         // the knot parameter of this strand
    float th = kQ * s + .45 * sin(2. * s + t * .3);                        // twisting
    float R = kR + .06 * sin(3. * s - t * .4), rk = kr * (1. + .2 * sin(2. * s + t * .25));   // writhing
    vec2 dq = vec2(rr, p.y) - vec2(R + rk * cos(th), rk * sin(th));
    float pr = kPr < .5 ? .15 * sin(s * 3. + t * .2) : kPr < 1.5 ? .3 * (.5 + .5 * cos(s * kSeg)) - .1 : .18 * pow(.5 + .5 * cos(s * kSeg * 2.), 6.);
    float dd = length(dq) - kTh * (1. + pr) * (1. + .15 * u_bass);
    if(dd < best){ best = dd; tk = s; ang = atan(dq.y, dq.x); }
  }
  return best * .6;
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float kn = floor(hS(1.) * 5.);
  kP = kn < .5 ? 2. : kn < 1.5 ? 3. : kn < 2.5 ? 2. : kn < 3.5 ? 3. : 2.;
  kQ = kn < .5 ? 3. : kn < 1.5 ? 2. : kn < 2.5 ? 5. : kn < 3.5 ? 4. : 7.;
  kr = kn > 1.5 ? .2 : .25; kTh = kn > 3.5 ? .075 : kn > 1.5 ? .085 : .105;
  kPr = floor(hS(2.) * 3.); kSeg = 2. * floor(9. + hS(3.) * 8.);
  float mk = floor(hS(4.) * 3.), hue = hS(5.), dir = hS(6.) < .5 ? -1. : 1., tw = 1. + floor(hS(7.) * 3.);
  vec3 ro = vec3(0., 0., -3.3), rd = normalize(vec3(p, 1.8));
  float a1 = t * .06 * dir + hS(8.) * 6., a2 = .9 + .35 * sin(t * .045);
  ro.yz = rot(a2) * ro.yz; rd.yz = rot(a2) * rd.yz; ro.xz = rot(a1) * ro.xz; rd.xz = rot(a1) * rd.xz;
  float tt = 2.1, d = 1., tk, ang, gl = 0.;
  for(int i = 0; i < 64; i++){
    d = mapK(ro + rd * tt, tk, ang);
    gl += exp(-d * 25.);
    if(d < .0008) break;
    tt += d;
    if(tt > 4.6) break;
  }
  vec3 col = pal(hue + .5) * gl * .003 * (1. + u_kick);
  if(d > .0008) return col;
  vec3 hp = ro + rd * tt;
  vec2 e = vec2(.002, -.002); float d1, d2;
  vec3 n = normalize(e.xyy * mapK(hp + e.xyy, d1, d2) + e.yyx * mapK(hp + e.yyx, d1, d2) + e.yxy * mapK(hp + e.yxy, d1, d2) + e.xxx * mapK(hp + e.xxx, d1, d2));
  float rim = pow(1. - abs(dot(n, rd)), 2.5);
  float u = fract(tk * kSeg / TAU - t * .12 * dir), bd = min(u, 1. - u);    // segment joints crawl along the body
  float band = (1. - smoothstep(.025, .06, bd)) * (.6 + 1.6 * u_kick);
  float sa = abs(mod(ang - tk * tw * 2. + t * .2 + PI, TAU) - PI);          // a spiral stripe of lights along the spine
  float spine = mk < .5 ? 0. : (1. - smoothstep(.06, .14, sa)) * (mk < 1.5 ? 1. : .5 + .5 * sin(tk * kSeg - t * 2.));
  float fog = exp(-max(tt - 2.6, 0.) * 1.2);
  vec3 c = pal(hue + tk / TAU * .5 + (hp.y) * .2);
  col += (c * (rim * 1.05 + band + .015) + pal(hue + .5 + tk / TAU * .5) * spine * .9) * fog;
  return col * (1. + .35 * u_drop);
}`},
// ------------------------------------------------------------------ SA_CORAL: a branching coral that sprouts and unfurls over time (folded / domain-repeated branches), bioluminescent tips pulsing with hats + kicks
{ name: 'SA_CORAL', style: 'psy', energy: .4, cost: 3, prim: 1.0, sec: .3, xf: [4, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [1.3, .8, 1], aff: [.4, .5, .3, .7, .3, .4, .3, 1], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float cG = .8, cA = .6, cN = 4., cTw = 0.;
float mapC(vec3 p, out float lev, out float al, out float tip){
  float d = 1e5, t = u_mtime; lev = 0.; al = 0.;
  float id = clamp(floor(p.x / 1.25 + .5), -1., 1.);                       // a small reef: three colonies (clamped domain repetition)
  p.x -= id * 1.25; p.z += id * .35;
  float sc = 1. + .3 * abs(id); p *= sc;
  p.xz = rot(id * 1.7) * p.xz;
  float gC = cG - .18 * abs(id) * (.5 + .5 * sin(t * .05 + id));           // the side colonies grow on their own clock
  for(int i = 0; i < 6; i++){
    float fi = float(i);
    float gi = smoothstep(fi, fi + 1.6, gC * 6.6);                         // each generation sprouts after the previous one
    float L = .34 * gi, r = .066 * (.35 + .65 * gi) * (1. + .12 * u_bass);
    vec3 q = p; q.y -= clamp(q.y, 0., L);
    float dc = (length(q) - r) / sc;
    if(dc < d){ d = dc; lev = fi; al = clamp(p.y / max(L, 1e-3), 0., 1.); }
    p.y -= L;
    if(cN < 2.5){ p.xz = rot(cTw) * p.xz; p.x = abs(p.x); }                 // forks, each generation in a turned plane
    else if(cN < 3.5){ float a = atan(p.z, p.x), sa = TAU / 3.; a = mod(a + sa * .5, sa) - sa * .5; p.xz = length(p.xz) * vec2(cos(a), sin(a)); }
    else p.xz = abs(p.xz);
    p.xy = rot(-cA * (.3 + .7 * gi) - .07 * sin(t * .4 + fi * 1.3)) * p.xy; // unfurling (tilting out into the folded half), swaying in the current
    p *= 1.42; sc *= 1.42;
  }
  tip = length(p) / sc;
  return d * .85;
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float kind = floor(hS(1.) * 3.);
  cN = kind < .5 ? 2. : kind < 1.5 ? 3. : 4.;
  cTw = 1.5708 + (hS(2.) - .5) * .8;
  cA = mix(.5, .85, hS(3.));
  cG = .8 + .2 * sin(t * .035 + hS(4.) * 6.);                              // sprouting and unfurling, then slowly folding back
  float hue = hS(5.), tipK = floor(hS(6.) * 2.), pul = floor(hS(7.) * 2.);
  vec3 ro = vec3(0., .05, -2.9), rd = normalize(vec3(p, 2.2));
  float ay = (hS(8.) - .5) * 1.2 + .55 * sin(t * .037), ax = -.18 + .1 * sin(t * .04);
  ro.yz = rot(ax) * ro.yz; rd.yz = rot(ax) * rd.yz; ro.xz = rot(ay) * ro.xz; rd.xz = rot(ay) * rd.xz;
  ro.y += .52;
  float tt = 1.4, d = 1., lev, al, tip, tg = 0., gb = 0.;
  for(int i = 0; i < 64; i++){
    d = mapC(ro + rd * tt, lev, al, tip);
    tg += exp(-tip * 45.);
    gb += exp(-d * 40.);
    if(d < .0008) break;
    tt += d;
    if(tt > 4.8) break;
  }
  float glow = .6 + 1.3 * u_hat + 1.2 * u_kick;
  vec3 col = pal(hue + .5) * tg * .045 * glow + pal(hue + .15) * gb * .004;   // bioluminescent tips + a soft aura (also where the ray misses)
  if(d > .0008) return col;
  vec3 hp = ro + rd * tt;
  vec2 e = vec2(.002, -.002); float x1, x2, x3;
  vec3 n = normalize(e.xyy * mapC(hp + e.xyy, x1, x2, x3) + e.yyx * mapC(hp + e.yyx, x1, x2, x3) + e.yxy * mapC(hp + e.yxy, x1, x2, x3) + e.xxx * mapC(hp + e.xxx, x1, x2, x3));
  float rim = pow(1. - abs(dot(n, rd)), 2.5);
  float gp = lev + al;                                                     // position along the branch tree (root 0 .. tips 6)
  float pu = pul < .5 ? exp(-abs(fract(gp * .25 - t * .12) - .5) * 14.) : (1. - smoothstep(.01, .03, abs(fract(gp * 2.) - .5) * .5)) * .6;
  float fog = exp(-max(tt - 2.3, 0.) * 1.1);
  float bud = tipK < .5 ? exp(-tip * 60.) * 2. : (1. - smoothstep(.005, .01, abs(tip - .025))) * 1.5;   // glowing bulbs or anemone rings at the tips
  vec3 c = pal(hue + lev * .08);
  col += (c * (rim * 1.5 + pu * .8 * (1. + u_kick) + .05) + pal(hue + .5) * bud * glow) * fog;
  return col * (1. + .3 * u_drop);
}`},
];
NEW.forEach(g => {
  g.flv = { psy: g.flv[0], techno: g.flv[1], peak: g.flv[2] };
  if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff;
  if(/[?&]try=[^&]*\b(new|classic)\b/.test(location.search)) AEIOU.GENS.push(g);   // A/B: the 50 new patterns join the pool only with ?try=new
});
})();
