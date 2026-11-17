// aeiou visualizer - TEXTURE-ANIMATOR generators (optional; excluded when no textures are loaded)
// Sampling rules: u_tdens >= 1 means minified (never magnified); textureGrad with unwrapped derivatives
// keeps mipmaps sharp across wrap seams; grade() keys the image to neon-on-black.
window.AEIOU = window.AEIOU || {};

(function(){
const H = `
uniform sampler2D u_tex;
uniform float u_tdens;
uniform float u_ttile;
vec3 Tg(vec2 uv, vec2 dx, vec2 dy){ vec2 w = u_ttile > .5 ? fract(uv) : abs(fract(uv * .5) * 2. - 1.); return textureGrad(u_tex, w, dx, dy).rgb; }
vec3 T(vec2 uv){ return Tg(uv, dFdx(uv), dFdy(uv)); }
vec3 Ta(vec2 uv){                                         // seam-safe for angular x coordinates
  vec2 u2 = vec2(fract(uv.x + .5), uv.y);
  vec2 dx = dFdx(uv), dy = dFdy(uv), dx2 = dFdx(u2), dy2 = dFdy(u2);
  if(abs(dx2.x) + abs(dy2.x) < abs(dx.x) + abs(dy.x)){ dx.x = dx2.x; dy.x = dy2.x; }
  return Tg(uv, dx, dy);
}
vec3 grade(vec3 c){ float l = dot(c, vec3(.299, .587, .114)); return c * smoothstep(.06, .5, l) * 1.2; }
float Dn(){ return max(1., u_tdens); }
`;
const G = (name, o, src) => Object.assign({ name, tex: true, style: o.style || 'graphic', energy: o.e, cost: o.cost || 1, prim: o.prim || 1, sec: o.sec || .4,
  xf: o.xf || [8, 0, 0, 0, 0, 0, 0], fb: o.fb === undefined ? .3 : o.fb, zoom: o.zoom || 1.002, need: o.need || '', orient: !!o.orient,
  flv: { psy: o.flv[0], techno: o.flv[1], peak: o.flv[2] }, aff: o.aff, src: H + src });

const NEW = [
G('TX_KALEIDO', { e: .55, flv: [1.4, .3, .8], aff: [.6, .7, .3, .7, .4, .4, .4, .7], fb: .35 }, `
vec3 gen(vec2 p){
  float N = 6. + 2. * floor(mod(u_seed * 7., 4.));
  float r = length(p), a = atan(p.y, p.x) + u_mtime * .08, sa = TAU / N;
  a = abs(mod(a, sa) - sa * .5);
  vec2 q = r * vec2(cos(a), sin(a)) * (1. - .12 * u_kick) + vec2(u_mtime * .03, u_seed);
  vec3 c = grade(T(q * Dn() * 1.2));
  return c * (.75 + .5 * u_bass) + pal(.5) * exp(-abs(a) * r * 400.) * .4 * bpulse(3.);
}`),
G('TX_TUNNEL', { e: .8, flv: [1.1, .7, 1.2], aff: [.8, .6, .4, .7, .6, .3, .5, .5], need: 'tile', fb: .4, zoom: 1.01 }, `
vec3 gen(vec2 p){
  float r = length(p), a = atan(p.y, p.x);
  vec2 uv = vec2(a / TAU * 3. + u_mtime * .02, .35 / (r + .02) + u_mtime * (.5 + u_bass * .3));
  vec3 c = grade(Ta(uv));
  float ring = exp(-abs(fract(uv.y - u_beatPos * .5) - .5) * 30.) * (.3 + u_kick);
  return (c * (1. + ring) ) * smoothstep(.0, .25, r);
}`),
G('TX_VORTEX', { e: .6, flv: [1.2, .4, .8], aff: [.6, .6, .3, .6, .4, .6, .5, .8], fb: .45 }, `
vec3 gen(vec2 p){
  float r = length(p);
  vec2 q = rot(r * (3. + 4. * u_mid) - u_mtime * .3) * p;
  return grade(T(q * Dn() * 1.3 + u_seed)) * smoothstep(.0, .05, r) * (.8 + .4 * u_bass);
}`),
G('TX_LIQUID', { e: .45, flv: [1.2, .3, .6], aff: [.4, .6, .2, .6, .3, .5, .4, .9], fb: .3 }, `
vec3 gen(vec2 p){
  vec2 w = vec2(fbm(p * 2.5 + u_mtime * .1), fbm(p * 2.5 + 7. - u_mtime * .1)) - .5;
  vec2 q = p * Dn() * 1.1 + w * (.08 + .25 * u_bass) + u_seed;
  return grade(T(q)) * (.85 + .4 * u_kick);
}`),
G('TX_SLICE', { e: .75, flv: [.4, 1.2, .9], aff: [.7, .5, .8, .5, .9, .2, .7, .2], orient: true, fb: .15 }, `
vec3 gen(vec2 p){
  float n = 12. + 12. * floor(hash11(floor(u_beatCount / 4.)) * 2.);
  float sl = floor((p.y + .5) * n);
  float off = (hash11(sl + floor(u_beatCount) * 1.7) - .5) * (.08 + .5 * u_snare) * step(.4, hash11(sl * 3.1 + floor(u_beatCount)));
  vec3 c = grade(T(vec2(p.x + off + u_mtime * .02 * (mod(sl, 2.) * 2. - 1.), p.y) * Dn() * 1.2 + u_seed));
  float gap = smoothstep(.0, .06, abs(fract((p.y + .5) * n) - .5) - .45 + .05);
  return c * (.7 + .5 * bpulse(4.)) * (1. - .8 * (1. - gap) * u_snare);
}`),
G('TX_MIRRORZOOM', { e: .6, flv: [1.1, .6, .8], aff: [.6, .6, .3, .6, .5, .4, .4, .6], fb: .3, zoom: 1.006 }, `
vec3 gen(vec2 p){
  float z = fract(u_mtime * .08), s = exp2(z);
  vec2 q = abs(p) * 2. * Dn();
  vec3 a = grade(T(q * s + u_seed)), b = grade(T(q * s * 2. + u_seed));
  return mix(a, b, z * z * (3. - 2. * z)) * (.8 + .5 * u_kick);
}`),
G('TX_DROSTE', { e: .6, flv: [1.3, .4, .8], aff: [.6, .6, .3, .7, .4, .5, .5, .7], need: 'tile', fb: .35, zoom: 1.008 }, `
vec3 gen(vec2 p){
  float r = length(p), a = atan(p.y, p.x);
  float l = log(r + 1e-4) / .6931;
  vec2 uv = vec2(a / TAU + l * .25, l * .5 - u_mtime * .15);
  return grade(Ta(uv * vec2(2., 1.))) * smoothstep(.0, .04, r) * (.8 + .5 * bpulse(3.));
}`),
G('TX_SMEAR', { e: .5, flv: [1.0, .6, .7], aff: [.5, .5, .4, .6, .4, .5, .5, .7], fb: .75, zoom: 1.004 }, `
vec3 gen(vec2 p){
  vec2 dir = vec2(cos(u_mtime * .2), sin(u_mtime * .2)) * (.004 + .01 * u_bass);
  vec2 q = p * Dn() * 1.2 + u_seed;
  vec3 c = vec3(0.);
  for(int i = 0; i < 8; i++) c += Tg(q + dir * float(i) * 3., dFdx(q), dFdy(q));
  return grade(c / 8.) * (.8 + .5 * u_kick);
}`),
G('TX_CELLS', { e: .6, flv: [.8, .8, .7], aff: [.6, .6, .5, .7, .6, .3, .5, .4], fb: .25 }, `
vec3 gen(vec2 p){
  vec2 x = p * 4.;
  vec2 n = floor(x), f = fract(x);
  float md = 8., md2 = 8.; vec2 mg = vec2(0.);
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 g = vec2(float(i), float(j)), o = hash22(n + g);
    float d = length(g + o - f);
    if(d < md){ md2 = md; md = d; mg = g; } else if(d < md2) md2 = d;
  }
  vec2 id = n + mg;
  float h = hash21(id);
  vec2 q = rot(h * TAU + floor(u_beatCount) * .4 * step(.7, h)) * p * Dn() * 1.3 + h * 7.;
  float lit = .35 + .9 * step(.7 - .2 * u_energy, hash21(id + floor(u_beatCount))) * bpulse(3.);
  float edge = 1. - smoothstep(.0, .03, md2 - md);
  return grade(T(q)) * lit * smoothstep(.02, .05, md2 - md) + pal(.5) * edge * (.6 + u_snare);
}`),
G('TX_SPHERE', { e: .55, flv: [1.0, .7, 1.0], aff: [.6, .6, .3, .4, .5, .3, .4, .5], fb: .3 }, `
vec3 gen(vec2 p){
  float R = .32 * (1. + .08 * u_kick);
  float r2 = dot(p, p);
  if(r2 > R * R) return pal(.6) * exp(-(sqrt(r2) - R) * 40.) * .3;
  vec3 n = vec3(p, sqrt(R * R - r2)) / R;
  n.xz *= rot(u_mtime * .3); n.yz *= rot(.4);
  vec2 uv = vec2(atan(n.z, n.x) / TAU, acos(clamp(n.y, -1., 1.)) / PI);
  float lam = .35 + .65 * max(dot(vec3(p / R, sqrt(max(1. - r2 / (R * R), 0.))), normalize(vec3(-.4, .5, .8))), 0.);
  return grade(Ta(uv * vec2(2., 1.))) * lam * 1.3;
}`),
G('TX_PARALLAX', { e: .5, flv: [1.0, .6, .8], aff: [.5, .6, .3, .7, .4, .4, .4, .6], orient: true, fb: .2 }, `
vec3 gen(vec2 p){
  vec3 c = vec3(0.);
  for(int i = 0; i < 3; i++){
    float fi = float(i), s = 1. + fi * .7;
    vec3 t = grade(T((p + vec2(u_mtime * (.03 + fi * .04), 0.)) * Dn() * s + fi * 3.1 + u_seed));
    float l = dot(t, vec3(.3, .6, .1));
    c = mix(c, t * (.5 + fi * .3), smoothstep(.3 - fi * .05, .45, l) * (fi == 0. ? 1. : .8));
  }
  return c * (.8 + .4 * bpulse(3.));
}`),
G('TX_LINES', { e: .65, flv: [.6, 1.1, .8], aff: [.6, .5, .4, .4, .8, .3, .5, .2], fb: .2 }, `
vec3 gen(vec2 p){
  float bar = floor(u_beatCount / 4.);
  vec2 q = rot((hash11(bar + u_seed) - .5) * 3.1416) * p;
  float x = q.x * (10. + 10. * hash11(bar * 1.3)) + u_mtime;
  float fw = fwidth(x);
  float w = .18 + .25 * u_kick + .1 * u_bass;
  float m = 1. - smoothstep(w - fw, w + fw, abs(fract(x) - .5) * 2.);
  return grade(T(p * Dn() * 1.2 + u_seed)) * m * 1.3 + pal(.5) * m * .05;
}`),
G('TX_TILEFLIP', { e: .65, flv: [.5, 1.2, .7], aff: [.6, .5, .5, .6, .9, .2, .5, .1], fb: .1 }, `
vec3 gen(vec2 p){
  vec2 g = p * 3.;
  vec2 id = floor(g), f = fract(g) - .5;
  float h = hash21(id + floor(u_beatCount));
  vec2 ff = h < .25 ? f : h < .5 ? vec2(-f.x, f.y) : h < .75 ? vec2(f.y, -f.x) : -f;
  vec2 fw = fwidth(g);
  vec2 m = 1. - smoothstep(vec2(.46) - fw, vec2(.46) + fw, abs(f));
  vec2 q = (id + .5 + ff) / 3.;
  return grade(T(q * Dn() + u_seed)) * m.x * m.y * (.6 + .6 * bpulse(4.));
}`),
G('TX_RIPPLE', { e: .55, flv: [1.0, .8, .8], aff: [.5, .6, .3, .5, .6, .3, .4, .6], fb: .3 }, `
vec3 gen(vec2 p){
  float r = length(p);
  float w = sin(r * 40. - u_beat * 25.) * exp(-abs(r - u_beat * .9) * 8.) * (.004 + .02 * u_kick);
  vec2 q = p + normalize(p + 1e-5) * w;
  return grade(T(q * Dn() * 1.2 + u_seed)) * (.8 + .4 * exp(-abs(r - u_beat * .9) * 12.));
}`),
G('TX_POLAR', { e: .5, flv: [1.1, .5, .7], aff: [.5, .6, .3, .6, .4, .4, .4, .5], need: 'tile', fb: .3 }, `
vec3 gen(vec2 p){
  float r = length(p), a = atan(p.y, p.x);
  vec2 uv = vec2(a / TAU * 2. + u_mtime * .03, r * 1.6 - u_mtime * .05);
  return grade(Ta(uv)) * smoothstep(.0, .08, r) * (.8 + .4 * u_bass);
}`),
G('TX_HEX', { e: .55, flv: [.8, .9, .6], aff: [.5, .5, .5, .7, .7, .2, .4, .2], fb: .15 }, `
vec4 hexc(vec2 p){
  vec2 s = vec2(1., 1.7320508);
  vec4 hc = floor(vec4(p, p - vec2(.5, 1.)) / s.xyxy) + .5;
  vec4 h = vec4(p - hc.xy * s, p - (hc.zw + .5) * s);
  return dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, hc.xy) : vec4(h.zw, hc.zw + .5);
}
vec3 gen(vec2 p){
  float sc = 22. - 8. * u_bass;
  vec4 h = hexc(p * sc);
  vec2 ctr = h.zw * vec2(1., 1.7320508) / sc;
  vec2 a = abs(h.xy);
  float e = .5 - max(dot(a, normalize(vec2(1., 1.7320508))), a.x);
  vec3 c = grade(textureLod(u_tex, abs(fract((ctr * Dn() + u_seed) * .5) * 2. - 1.), 3.).rgb);
  return c * smoothstep(.02, .06, e) * (.7 + .6 * step(.85, hash21(h.zw + floor(u_beatCount))) * bpulse(3.));
}`),
G('TX_SLITSCAN', { e: .6, flv: [.7, 1.0, .7], aff: [.6, .5, .4, .5, .6, .4, .5, .3], orient: true, fb: .25 }, `
vec3 gen(vec2 p){
  float n = 24.;
  float id = floor((p.x / max(u_aspect, 1.) + .5) * n);
  float sp = (hash11(id) - .5) * .4 * (1. + u_bass);
  return grade(T(vec2(p.x, p.y + u_mtime * sp) * Dn() * 1.2 + u_seed)) * (.6 + .6 * step(.6, hash11(id + floor(u_beatCount))) * bpulse(3.));
}`),
G('TX_PRISM', { e: .6, flv: [.9, .7, .9], aff: [.6, .7, .5, .6, .5, .4, .4, .3], fb: .25 }, `
vec3 gen(vec2 p){
  vec2 q = p * 3.;
  vec2 id = floor(q), f = fract(q);
  float tri = step(f.x, f.y);
  float h = hash21(id + tri * 7.);
  vec2 off = (vec2(h, hash11(h * 9.)) - .5) * .1 * (1. + 2. * u_snare);
  vec2 uv = p * Dn() * 1.2 + u_seed + off;
  float s = .006 + .01 * u_kick;
  vec3 c = vec3(T(uv + vec2(s, 0.)).r, T(uv).g, T(uv - vec2(s, 0.)).b);
  float edge = 1. - smoothstep(.0, .02, min(min(f.x, f.y), abs(f.x - f.y)));
  return grade(c) * (.7 + .5 * step(.6, hash11(h * 31. + floor(u_beatCount)))) + pal(.5) * edge * .3;
}`),
G('TX_ZOOMPULSE', { e: .7, flv: [.7, 1.0, 1.0], aff: [.8, .6, .4, .6, .8, .3, .4, .3], fb: .3 }, `
vec3 gen(vec2 p){
  float z = 1.5 - .3 * u_kick - .1 * bpulse(4.);
  return grade(T(p * Dn() * z + vec2(floor(u_beatCount / 4.) * .37, 0.) + u_seed)) * (.8 + .5 * u_kick);
}`),
G('TX_CUBE', { e: .6, flv: [.8, .9, 1.0], aff: [.6, .6, .4, .4, .6, .3, .5, .2], fb: .3 }, `
vec3 gen(vec2 p){
  vec3 ro = vec3(0., 0., -2.6), rd = normalize(vec3(p, 1.3));
  mat2 r1 = rot(u_mtime * .35), r2 = rot(u_mtime * .23 + .5);
  ro.xz *= r1; rd.xz *= r1; ro.yz *= r2; rd.yz *= r2;
  float s = .7 * (1. + .08 * u_kick);
  vec3 m = 1. / rd, n = m * ro, k = abs(m) * s;
  vec3 t1 = -n - k, t2 = -n + k;
  float tN = max(max(t1.x, t1.y), t1.z), tF = min(min(t2.x, t2.y), t2.z);
  if(tN > tF || tF < 0.) return vec3(0.);
  vec3 q = (ro + rd * tN) / s;
  vec3 aq = abs(q);
  vec2 uv = aq.x > .999 ? q.yz : aq.y > .999 ? q.xz : q.xy;
  float edge = 1. - smoothstep(.94, .985, max(min(aq.x, aq.y), max(min(aq.y, aq.z), min(aq.x, aq.z))));
  return grade(T(uv * .5 * Dn() + u_seed)) * (.6 + .5 * (1. - edge) + .0) + pal(.5) * (1. - edge) * (.8 + u_kick);
}`)
];
NEW.forEach(g => { if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff; AEIOU.GENS.push(g); });
})();
