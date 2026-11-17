// aeiou visualizer - WAVEFORM generators: crisp single neon lines from the real (trigger-aligned) waveform
// waveAt(x, k): x 0..1 across the window, k rows back in history; .r mono, .g left, .b right, .a stereo width
window.AEIOU = window.AEIOU || {};

(function(){
const Wv = (name, o, src) => Object.assign({ name, style: 'graphic', wave: true, energy: o.e, cost: o.cost || 1, prim: o.prim || 1.0, sec: o.sec || 1.0,
  xf: o.xf || [10, 0, 1, 0, 0, 0, 0], fb: o.fb === undefined ? .2 : o.fb, zoom: o.zoom || 1.0, orient: o.orient !== false,
  flv: { psy: o.flv[0], techno: o.flv[1], peak: o.flv[2] }, aff: o.aff, src });
const NEW = [
Wv('WAVELINE', { e: .45, flv: [.8, 1.3, .6], aff: [.4, .5, .3, .1, .5, .4, .4, .2] }, `
float wy(float x){ return waveAt(x, 0.).r * (.3 + .08 * u_bass); }
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float x = p.x / (2. * W) + .5;
  float e = 1. / 1024.;
  float y = wy(x);
  float slope = (wy(x + e) - wy(x - e)) / (2. * e * 2. * W);
  float d = abs(p.y - y) / sqrt(1. + slope * slope);
  float fw = fwidth(p.y) * 1.2;
  float th = .0016 + .0035 * u_kick;
  float fade = smoothstep(.0, .03, x) * smoothstep(1., .97, x);
  vec3 c = mix(pal(.0), vec3(1.), .25 * u_kick);
  vec3 col = c * ((1. - smoothstep(th, th + fw, d)) * 1.5 + exp(-d * 140.) * .35) * fade;
  float dr = abs(p.y + y * .5 + .0);                                                       // faint mirrored reflection
  col += pal(.5) * exp(-dr * 220.) * .12 * step(.5, u_seed) * fade;
  return col;
}`),
Wv('WAVECIRCLE', { e: .45, flv: [1.0, 1.1, .6], aff: [.4, .6, .3, .2, .5, .5, .3, .4], xf: [8, 2, 0, 0, 0, 0, 0] }, `
vec3 gen(vec2 p){
  float r = length(p), a = atan(p.y, p.x) + u_mtime * .05;
  float x = fract(a / TAU + .5);
  float taper = sin(x * PI);                                       // closes the seam
  float fw = fwidth(r) * 1.2;
  vec3 col = vec3(0.);
  for(int k = 0; k < 4; k++){
    float fk = float(k);
    float R = (.22 + fk * .055) * (1. + .05 * u_kick * step(fk, .5));
    float rr = R + waveAt(x, fk * 6.).r * .07 * taper;
    float d = abs(r - rr);
    float b = k == 0 ? 1.5 : .45 / fk;
    col += pal(fk * .5) * ((1. - smoothstep(.0016, .0016 + fw, d)) * b + exp(-d * 150.) * .25 * b);
  }
  return col;
}`),
Wv('WAVESTACK', { e: .5, flv: [.9, 1.2, .7], aff: [.5, .5, .3, .5, .5, .4, .5, .3], cost: 2, fb: .1 }, `
vec3 gen(vec2 p){
  vec3 col = vec3(0.);
  float W = u_aspect * .5;
  float fw = fwidth(p.y) * 1.2;
  for(int i = 31; i >= 0; i--){
    float fi = float(i);
    float z = 1. + fi * .18;
    float base = -.36 + (1. - 1. / z) * .9;
    float x = (p.x / (2. * W)) * z * .9 + .5;
    if(x < 0. || x > 1.) continue;
    float y = base + waveAt(x, fi * 2.).r * .16 / z;
    float d = p.y - y;
    if(d < 0.) col *= .0;                                         // front rows occlude the ones behind
    float k = exp(-fi * .07);
    col += pal(fi * .03) * (1. - smoothstep(.0012, .0012 + fw, abs(d))) * k * (fi < .5 ? 1.6 : 1.) + pal(.5) * exp(-abs(d) * 160.) * .08 * k;
  }
  return col;
}`),
Wv('WAVEMIRROR', { e: .5, flv: [1.1, 1.0, .7], aff: [.5, .6, .3, .3, .5, .5, .4, .5], xf: [6, 3, 1, 0, 0, 1, 0] }, `
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float x = 1. - abs(p.x) / W;                                    // centre = newest end of the window
  float y = abs(waveAt(clamp(x, 0., 1.), 0.).r) * (.28 + .1 * u_bass);
  float d = abs(abs(p.y) - y);
  float fw = fwidth(p.y) * 1.2;
  float th = .0016 + .003 * u_kick;
  float fade = smoothstep(.0, .04, x);
  vec3 col = pal(.0) * ((1. - smoothstep(th, th + fw, d)) * 1.4 + exp(-d * 130.) * .3) * fade;
  col += pal(.5) * (1. - smoothstep(.0, fw * 2., abs(p.y))) * .15 * fade;               // centre axis
  return col;
}`),
Wv('WAVESPLIT', { e: .45, flv: [.7, 1.3, .6], aff: [.4, .5, .3, .2, .6, .3, .5, .1] }, `
vec3 gen(vec2 p){
  float W = u_aspect * .5;
  float x = p.x / (2. * W) + .5;
  float fw = fwidth(p.y) * 1.2;
  float th = .0015 + .003 * u_kick;
  float fade = smoothstep(.0, .03, x) * smoothstep(1., .97, x);
  vec4 w = waveAt(x, 0.);
  float dl = abs(p.y - .16 - w.g * .14), dr = abs(p.y + .16 - w.b * .14);
  vec3 col = pal(.0) * ((1. - smoothstep(th, th + fw, dl)) * 1.4 + exp(-dl * 140.) * .3);
  col += pal(.5) * ((1. - smoothstep(th, th + fw, dr)) * 1.4 + exp(-dr * 140.) * .3);
  return col * fade;
}`),
Wv('WAVEXY', { e: .5, flv: [1.1, 1.0, .7], aff: [.5, .6, .3, .4, .4, .6, .4, .5], cost: 2, fb: .55, zoom: 1.0 }, `
vec2 xy(float x){
  vec4 w = waveAt(x, 0.);
  float mono = 1. - smoothstep(.0, .15, w.a);                       // mono signal: delay embedding instead of L/R
  vec2 v = vec2(w.g, mix(w.b, waveAt(x + .12, 0.).g, mono));
  return rot(.7853982) * v * .42 * (1. + .1 * u_bass);
}
vec3 gen(vec2 p){
  if(length(p) > .95) return vec3(0.);                              // the scope figure never leaves this disc
  float d = 1e9;
  vec2 prev = xy(0.);
  for(int i = 1; i <= 150; i++){
    vec2 c = xy(float(i) / 150.);
    vec2 pa = p - prev, ba = c - prev;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0., 1.);
    d = min(d, length(pa - ba * h));
    prev = c;
  }
  float fw = fwidth(p.x) * 1.2;
  return pal(.0) * ((1. - smoothstep(.0014, .0014 + fw, d)) * 1.4 + exp(-d * 120.) * .3) * (.8 + .6 * u_kick);
}`)
];
NEW.forEach(g => { if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff; AEIOU.GENS.push(g); });
})();
