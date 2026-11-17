// aeiou visualizer - ABSTRACT DESIGN family: composed, intentional "posters in motion"
// Deliberate 2-3 colour use (pal(0) / pal(.5) / white), negative space, a focal point, crisp music-driven rhythm.
window.AEIOU = window.AEIOU || {};

(function(){
const D = (name, o, src) => Object.assign({ name, style: 'graphic', design: true, energy: o.e, cost: o.cost || 1, prim: o.prim || 1.1, sec: o.sec || .8,
  xf: o.xf || [10, 0, 1, 0, 0, 0, 0], fb: o.fb === undefined ? .15 : o.fb, zoom: 1.0, orient: o.orient !== false,
  flv: { psy: o.flv[0], techno: o.flv[1], peak: o.flv[2] }, aff: o.aff, src });
const AA = `
float aa(float d, float w){ float f = fwidth(d) * .8; return 1. - smoothstep(w - f, w + f, d); }      // crisp anti-aliased band
`;
const NEW = [
D('MOIRE', { e: .45, flv: [.8, 1.0, .5], aff: [.4, .5, .3, .6, .5, .3, .4, .2] }, AA + `
vec3 gen(vec2 p){
  vec2 c1 = vec2(-.18 - .06 * sin(u_mtime * .3), 0.), c2 = vec2(.18 + .06 * sin(u_mtime * .23), .04 * sin(u_mtime * .4));
  float f = 70. + 20. * u_bass;
  float a = .5 + .5 * sin(length(p - c1) * f), b = .5 + .5 * sin(length(p - c2) * f + u_beatPos * PI);
  float m = smoothstep(.45, .55, a) * smoothstep(.45, .55, b) + (1. - smoothstep(.45, .55, a)) * (1. - smoothstep(.45, .55, b));
  float frame = aa(abs(max(abs(p.x) * .62, abs(p.y)) - .42), .002);
  float mask = step(max(abs(p.x) * .62, abs(p.y)), .42);
  return pal(.0) * m * mask * (.55 + .5 * bpulse(3.)) + pal(.5) * frame;
}`),
D('OPBULGE', { e: .55, flv: [.6, 1.1, .6], aff: [.5, .5, .4, .7, .7, .2, .5, 0] }, AA + `
vec3 gen(vec2 p){
  vec2 c = vec2(.15 * sin(u_mtime * .2), .08 * cos(u_mtime * .17));
  float r = length(p - c);
  float bulge = (.18 + .1 * u_bass + .06 * u_kick) * exp(-r * r * 9.);
  vec2 q = p + normalize(p - c + 1e-5) * bulge * .6;
  float x = q.x * 18.;
  float stripe = step(.5, fract(x + .5 * step(.5, fract(q.y * 9.))));
  return mix(vec3(0.), pal(.0), stripe) * (.75 + .3 * smoothstep(.0, .3, bulge * 4.)) * step(abs(p.y), .45);
}`),
D('SWISSGRID', { e: .6, flv: [.4, 1.2, .5], aff: [.6, .6, .4, .5, .9, .2, .4, 0] }, AA + `
vec3 gen(vec2 p){
  vec2 g = (p + vec2(u_aspect * .5, .5)) * 5.;
  vec2 id = floor(g), f = fract(g);
  float bar = floor(u_beatCount / 2.);
  float h = hash21(id + bar * 1.3);
  vec3 col = vec3(0.);
  float shape;
  if(h < .22){ vec2 q = f - vec2(step(.5, hash21(id + bar)), step(.5, hash21(id * 2. + bar))); shape = aa(length(q), 1.) ; }     // quarter circle
  else if(h < .38) shape = aa(length(f - .5), .38);                                                                            // circle
  else if(h < .5) shape = step(abs(f.y - .5), .12);                                                                             // bar
  else shape = 0.;
  float accent = step(.9, hash21(id * 3.7 + bar));
  col = mix(pal(.0), pal(.5), accent) * shape * (.7 + .5 * bpulse(4.) * accent);
  float grid = aa(min(abs(f.x - .5), abs(f.y - .5)) * 2., .0) * 0.;
  return col + vec3(1.) * aa(abs(f.x), .008) * .06 + vec3(1.) * aa(abs(f.y), .008) * .06 + grid;
}`),
D('MOLNAR', { e: .45, flv: [.5, 1.0, .5], aff: [.4, .5, .5, .5, .7, .2, .5, .1] }, AA + `
vec3 gen(vec2 p){
  vec2 g = p * 7.;
  vec2 id = floor(g), f = fract(g) - .5;
  float pert = .03 + .2 * u_energy + .15 * u_kick;
  vec3 col = vec3(0.);
  for(int k = 0; k < 3; k++){
    float fk = float(k);
    vec2 o = (hash22(id + fk * 9.1 + floor(u_beatCount / 2.)) - .5) * pert;
    float s = .38 - fk * .1;
    vec2 q = rot((hash21(id + fk) - .5) * pert * 3.) * (f - o);
    float d = abs(max(abs(q.x), abs(q.y)) - s);
    col += pal(fk == 2. ? .5 : .0) * aa(d, .006) * (.7 + .5 * step(.92, hash21(id + floor(u_beatCount))) * bpulse(3.));
  }
  return col * step(abs(p.y), .44);
}`),
D('TRUCHET', { e: .5, flv: [.7, 1.1, .5], aff: [.5, .5, .4, .6, .8, .2, .4, .3] }, AA + `
vec3 gen(vec2 p){
  vec2 g = p * 9.;
  vec2 id = floor(g), f = fract(g);
  float flip = step(.5, hash21(id + floor(u_beatCount / 2.) * step(.75, hash21(id * 1.9 + floor(u_beatCount)))));
  if(flip > .5) f.x = 1. - f.x;
  float d = min(abs(length(f) - .5), abs(length(f - 1.) - .5));
  float travel = .5 + .5 * sin((atan(f.y, f.x) + id.x + id.y) * 3. - u_mtime * 2.);
  float sn = step(.85, hash21(id + floor(u_time * 10.))) * u_snare;
  return pal(.0) * aa(d, .06 + .03 * u_bass) * (.35 + .5 * travel) + pal(.5) * aa(d, .015) * (.6 + 1.5 * sn);
}`),
D('GIRIH', { e: .45, flv: [1.2, .6, .5], aff: [.4, .6, .2, .7, .5, .3, .3, .3] }, AA + `
vec3 gen(vec2 p){
  vec2 g = p * 3.2;
  vec2 id = floor(g + .5), f = g - id;
  float r = length(f), a = atan(f.y, f.x);
  float n = 8.;
  float sa = TAU / n;
  float ak = abs(mod(a + u_mtime * .05 * (mod(id.x + id.y, 2.) * 2. - 1.), sa) - sa * .5);
  float star = r * cos(ak) - .32 * (1. - .35 * cos(ak * n * .0));
  vec2 q = vec2(r * cos(ak), r * sin(ak));
  float l1 = abs(dot(q, normalize(vec2(sin(.6), cos(.6)))) - .17);
  float l2 = abs(q.y - .0) ;
  float web = min(l1, abs(r - .42));
  float lit = step(.75, hash21(id + floor(u_beatCount)));
  return pal(.0) * aa(web, .012) * (.6 + .3 * u_mid) + pal(.5) * aa(abs(r - .2 - .03 * u_kick), .008) * (.4 + 1.2 * lit * bpulse(3.));
}`),
D('FLOWFIELD', { e: .45, flv: [1.0, .7, .5], aff: [.4, .6, .2, .6, .3, .4, .3, .7] }, AA + `
vec3 gen(vec2 p){
  vec2 q = p;
  float ang = .4 + .6 * (noise(q * 1.5 + u_mtime * .05) - .5) * 2.;
  for(int i = 0; i < 4; i++) q += vec2(cos(ang), sin(ang)) * .03, ang = .4 + 1.2 * (noise(q * 1.5 + u_mtime * .05) - .5);
  float lines = q.y * 40. - q.x * 4.;
  float d = abs(fract(lines) - .5);
  float lane = floor(lines);
  float run = smoothstep(.0, .3, fract(q.x * .6 - u_mtime * .2 + hash11(lane) * 3.));
  return mix(pal(.0), pal(.5), step(.8, hash11(lane))) * aa(d, .08) * run * (.6 + .6 * bpulse(3.) * step(.9, hash11(lane + floor(u_beatCount))));
}`),
D('PHYLLOTAXIS', { e: .4, flv: [1.2, .5, .6], aff: [.4, .7, .1, .7, .4, .3, .2, .7] }, AA + `
vec3 gen(vec2 p){
  float ga = 2.39996323;
  float sc = .022 * (1. + .08 * u_bass);
  vec3 col = vec3(0.);
  float r = length(p);
  float nApprox = (r / sc) * (r / sc);
  for(int k = -12; k <= 12; k++){
    float n = floor(nApprox) + float(k);
    if(n < 1.) continue;
    float rr = sc * sqrt(n), aa_ = n * ga + u_mtime * .1;
    vec2 c = rr * vec2(cos(aa_), sin(aa_));
    float rad = (.006 + .004 * sin(n * .1 - u_mtime)) * (1. + .6 * u_kick * step(mod(n, 21.), .5));
    col += mix(pal(.0), pal(.5), step(mod(n + floor(u_beatCount) * 8., 34.), 3.)) * aa(length(p - c), rad);
  }
  return col * step(r, .46);
}`),
D('MONOFORM', { e: .5, flv: [.7, 1.1, .7], aff: [.5, .5, .3, .2, .7, .2, .5, .2] }, AA + `
vec3 gen(vec2 p){
  float R = .28 * (1. + .05 * u_kick);
  float r = length(p), a = atan(p.y, p.x);
  float arc = step(abs(mod(a - u_mtime * .2, TAU) - PI), PI * (.55 + .4 * u_bass));
  vec3 col = pal(.0) * aa(abs(r - R), .012) * arc + pal(.0) * aa(abs(r - R), .002) * .4;
  for(int i = 0; i < 5; i++){
    float fi = float(i);
    float an = fi / 5. * TAU + u_mtime * (.3 + fi * .05) + floor(u_beatCount) * .3;
    vec2 c = (R + .07 + .03 * fi) * vec2(cos(an), sin(an));
    col += pal(.5) * aa(length(p - c), .008 + .01 * step(abs(mod(u_beatCount, 5.) - fi), .5) * bpulse(2.));
  }
  return col;
}`),
D('CONTOUR', { e: .35, flv: [1.0, .8, .4], aff: [.3, .5, .3, .6, .4, .3, .5, .7] }, AA + `
vec3 gen(vec2 p){
  float h = fbm(p * 2.2 + vec2(u_mtime * .03, 0.)) + .25 * exp(-dot(p, p) * 6.) * (1. + u_bass);
  float lv = h * 18.;
  float d = abs(fract(lv) - .5) / max(fwidth(lv), 1e-4);
  float line = 1. - clamp(d - 1.1, 0., 1.);
  float major = step(.9, fract(floor(lv) * .2 + .05));
  float scan = exp(-abs(fract(h * 3. - (u_beatCount + u_beat) * .125) - .5) * 25.);
  return mix(pal(.0) * .95, pal(.5) * 1.3, major) * line * (.75 + 1.1 * scan);
}`),
D('LISSAGALLERY', { e: .45, flv: [.7, 1.0, .5], aff: [.4, .6, .3, .5, .6, .4, .3, .3] }, AA + `
vec3 gen(vec2 p){
  vec2 g = (p + vec2(u_aspect * .5, .5)) * vec2(3., 2.);
  vec2 id = floor(g), f = fract(g) - .5;
  float a = 1. + mod(id.x, 3.), b = 2. + mod(id.y + id.x, 3.);
  float d = 1e9;
  vec2 prev = vec2(0.);
  for(int i = 0; i <= 48; i++){
    float t = float(i) / 48. * TAU;
    vec2 c = .36 * vec2(sin(a * t + u_mtime * .3 + id.x), sin(b * t));
    if(i > 0){ vec2 pa = f - prev, ba = c - prev; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); d = min(d, length(pa - ba * h)); }
    prev = c;
  }
  float hit = step(abs(mod(u_beatCount, 6.) - (id.x + id.y * 3.)), .5);
  return mix(pal(.0), pal(.5), hit) * aa(d, .006 + .006 * hit * u_kick) * (.6 + .8 * hit * bpulse(2.));
}`),
D('CONSTRUCT', { e: .6, flv: [.4, 1.2, .6], aff: [.6, .5, .5, .3, .8, .2, .6, 0] }, AA + `
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float bar = floor(u_beatCount / 4.);
  for(int i = 0; i < 5; i++){
    float fi = float(i);
    float ang = (hash11(fi + bar) > .5 ? 1. : -1.) * (.5 + .3 * hash11(fi * 2. + bar));
    vec2 q = rot(ang) * (p - vec2((hash11(fi * 3. + bar) - .5) * u_aspect * .7, (hash11(fi * 5. + bar) - .5) * .6));
    float w = .01 + .05 * hash11(fi * 7. + bar) + .02 * u_kick * step(fi, 1.);
    float len = .3 + .5 * hash11(fi * 11. + bar);
    float d = max(abs(q.y) - w, abs(q.x) - len);
    col += (fi < 1. ? pal(.5) : pal(.0)) * aa(d, 0.) * (fi < 1. ? 1. : .55);
  }
  vec2 cc = vec2(u_aspect * .22, -.12);
  col += vec3(1.) * aa(abs(length(p - cc) - .09), .004) * (.6 + .6 * bpulse(3.));
  return col;
}`),
D('HALFTONE', { e: .5, flv: [.7, 1.0, .6], aff: [.5, .5, .4, .6, .6, .2, .4, .3] }, AA + `
vec3 gen(vec2 p){
  vec2 q = rot(.785) * p * 38.;
  vec2 id = floor(q), f = fract(q) - .5;
  vec2 cp = rot(-.785) * ((id + .5) / 38.);
  float form = .5 + .5 * sin(length(cp - vec2(.1 * sin(u_mtime * .3), 0.)) * 9. - u_mtime) ;
  form *= exp(-dot(cp, cp) * 3.) * (1. + .5 * u_bass);
  float r = .48 * sqrt(clamp(form, 0., 1.)) * (1. + .2 * u_kick);
  return mix(pal(.0), pal(.5), step(.85, form)) * aa(length(f), r);
}`),
D('GEARS', { e: .55, flv: [.6, 1.1, .6], aff: [.6, .5, .4, .5, .8, .2, .5, 0] }, AA + `
float gear(vec2 p, float R, float teeth, float ang){
  float r = length(p), a = atan(p.y, p.x) + ang;
  float tooth = smoothstep(-.2, .2, sin(a * teeth)) * .035;
  return r - (R + tooth);
}
vec3 gen(vec2 p){
  float step_ = floor(u_beatCount) + smoothstep(.0, .25, u_beat);
  float a1 = step_ * .2618;
  float g1 = gear(p - vec2(-.16, 0.), .2, 12., a1);
  float g2 = gear(p - vec2(.2, .1), .13, 8., -a1 * 1.5 + .2);
  float g3 = gear(p - vec2(.18, -.21), .09, 6., -a1 * 2. + .5);
  vec3 col = pal(.0) * (aa(abs(g1), .004) + aa(abs(length(p - vec2(-.16, 0.)) - .05), .004));
  col += pal(.0) * (aa(abs(g2), .004) + aa(abs(length(p - vec2(.2, .1)) - .03), .004));
  col += pal(.5) * aa(abs(g3), .004) * (.7 + 1.2 * u_kick);
  col += pal(.5) * aa(abs(length(p) - .42), .002) * .4;
  return col;
}`),
D('ARCS', { e: .5, flv: [.7, 1.1, .5], aff: [.5, .6, .3, .4, .8, .2, .4, .1] }, AA + `
vec3 gen(vec2 p){
  float r = length(p), a = atan(p.y, p.x);
  vec3 col = vec3(0.);
  for(int i = 0; i < 7; i++){
    float fi = float(i);
    float R = .07 + fi * .055;
    float rotA = floor(u_beatCount + fi) * (1.5708 / (1. + mod(fi, 3.))) * (mod(fi, 2.) * 2. - 1.) + smoothstep(.0, .3, u_beat) * .3;
    float span = PI * (.25 + .5 * hash11(fi + floor(u_beatCount / 4.)));
    float on = step(abs(mod(a - rotA, TAU) - PI), span);
    col += (fi == 3. ? pal(.5) : pal(.0)) * aa(abs(r - R), .012 + .006 * (fi == 3. ? u_kick : 0.)) * on;
  }
  return col;
}`),
D('SLITBANDS', { e: .55, flv: [.6, 1.1, .7], aff: [.6, .5, .5, .5, .7, .3, .5, .2] }, AA + `
vec3 gen(vec2 p){
  float n = 16.;
  float id = floor((p.y + .5) * n);
  float off = sin(u_mtime * (.3 + hash11(id) * .7) + id) * .22 * (1. + u_bass) + (hash11(id + floor(u_beatCount)) - .5) * .3 * u_snare;
  float x = p.x + off;
  float W = min(u_aspect, 3.2) * .5;
  float form = 0.;
  for(int k = 0; k < 3; k++){
    float fk = float(k);
    vec2 c = vec2((fk - 1.) * W * .62, 0.);
    float R = (k == 1 ? .34 : .22) * (1. + .05 * u_kick);
    form = max(form, aa(abs(length(vec2(x, p.y) - c) - R), .035 + .015 * u_bass));
  }
  float gap = smoothstep(.0, .08, .5 - abs(fract((p.y + .5) * n) - .5) - .04);
  return mix(pal(.0), pal(.5), step(.82, hash11(id))) * form * gap * (.9 + .6 * bpulse(3.));
}`)
];
NEW.forEach(g => { if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff; AEIOU.GENS.push(g); });
})();
