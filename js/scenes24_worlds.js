// aeiou visualizer - generator expansion XXIV: WORLDS - code-only pieces with real light and materials (names prefixed WD_)
// Not lines on black: small worlds with reflections, refraction, fog and light, each with its own journey and a beat language -
// liquid chrome that merges and tears, a dispersive glass gem, a deep-sea dive past glowing jellyfish, a cosmic eye with a galaxy
// for a pupil, a flight down a cathedral nave through coloured light, a night ocean under a ringed moon. Colour via pal().
// Joins the pool with ?try=new / ?try=classic (A/B).
window.AEIOU = window.AEIOU || {};

(function(){
const NEW = [
// ------------------------------------------------------------------ WD_CHROME: liquid chrome blobs merge and tear apart, reflecting a neon studio
{ name: 'WD_CHROME', style: 'psy', energy: .75, cost: 2, prim: 1.0, sec: 0, xf: [10, 1, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [1.2, 1.0, 1.2], aff: [.7, .6, .5, .5, .7, .5, .6, .5], src: `
float smin(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
float wdMap(vec3 p){
  float t = u_mtime * .55, sw = .22 * u_kick * bpulse(4.), split = clamp(u_hype, 0., 1.);
  float d = 1e3;
  for(int i = 0; i < 6; i++){
    float fi = float(i);
    vec3 c = vec3(sin(t * .9 + fi * 1.7), sin(t * .7 + fi * 2.3) * .7, cos(t * .8 + fi * 1.1)) * (.7 + .55 * split);
    d = smin(d, length(p - c) - (.4 + sw + .05 * sin(t * 2. + fi)), .6 - .4 * split);
  }
  return d;
}
vec3 wdEnv(vec3 r){
  float a = atan(r.z, r.x), y = r.y;
  float strips = pow(max(0., sin(a * 5. + u_mtime * .3)), 30.) * smoothstep(-.3, .6, y);
  float ring = exp(-abs(y - .1) * 16.);
  float floorG = smoothstep(.0, -.6, y) * (.5 + .5 * sin(r.x * 9. + u_mtime) * sin(r.z * 9.));
  return pal(a * .16 + .1) * strips * 2.2 + pal(.55 + y * .3) * ring * 1.2 + pal(.3 + a * .1) * floorG * .5 + pal(.85 + y * .2) * .12 * smoothstep(-.2, 1., y);
}
vec3 gen(vec2 p){
  float ca = u_mtime * .22;
  vec3 ro = vec3(sin(ca) * 3., .7 * sin(u_mtime * .15), cos(ca) * 3.);
  vec3 fw = normalize(-ro), rt = normalize(cross(vec3(0., 1., 0.), fw)), up = cross(fw, rt);
  vec3 rd = normalize(fw * 1.25 + rt * p.x + up * p.y);
  float t = 0., d = 1.; bool hit = false;
  for(int i = 0; i < 80; i++){ d = wdMap(ro + rd * t); if(d < .002){ hit = true; break; } t += d * .9; if(t > 9.) break; }
  if(!hit) return wdEnv(rd) * .07;
  vec3 pos = ro + rd * t; vec2 e = vec2(.002, 0.);
  vec3 n = normalize(vec3(wdMap(pos + e.xyy) - wdMap(pos - e.xyy), wdMap(pos + e.yxy) - wdMap(pos - e.yxy), wdMap(pos + e.yyx) - wdMap(pos - e.yyx)));
  vec3 rf = reflect(rd, n); float fr = pow(1. - max(0., dot(-rd, n)), 3.);
  vec3 col = wdEnv(rf) * (.55 + .9 * fr);
  col += vec3(1.) * pow(max(0., dot(rf, normalize(vec3(.5, .8, .3)))), 70.) * 1.4;
  return col * (1. + .5 * u_kick * bpulse(5.));
}`},
// ------------------------------------------------------------------ WD_PRISM: a glass gem - reflection + refraction with rainbow dispersion, snapping to a new angle on the beat
{ name: 'WD_PRISM', style: 'psy', energy: .7, cost: 2, prim: 1.0, sec: 0, xf: [10, 2, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [1.2, 1.0, 1.1], aff: [.6, .7, .5, .4, .6, .6, .5, .5], src: `
mat3 wdRot(float a, float b){ float ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b); return mat3(ca, 0., -sa, 0., 1., 0., sa, 0., ca) * mat3(1., 0., 0., 0., cb, sb, 0., -sb, cb); }
float wdGem(vec3 p){
  float g = fract(u_gene * 3.7);
  vec3 a = abs(p);
  float oct = dot(a, vec3(.57735)) - .9;
  float cube = max(a.x, max(a.y, a.z)) - (g < .5 ? .72 : .8);
  float dode = max(max(dot(a, normalize(vec3(1., 1.618, 0.))), dot(a, normalize(vec3(0., 1., 1.618)))), dot(a, normalize(vec3(1.618, 0., 1.)))) - .82;
  return g < .5 ? max(oct, cube) : max(dode, oct + .08);
}
vec3 wdEnv(vec3 r){
  float a = atan(r.z, r.x);
  float beams = pow(max(0., sin(a * 7. + u_mtime * .2)), 18.) * smoothstep(-.4, .4, r.y);
  return pal(a * .2 + r.y * .3) * (beams * 2.2 + .18) + pal(.7) * exp(-abs(r.y) * 6.) * .9 + pal(.3 + r.x * .3) * smoothstep(.3, 1., r.y) * .5;
}
vec3 gen(vec2 p){
  float bs = floor(u_beatPos) + smoothstep(0., .18, fract(u_beatPos));
  mat3 R = wdRot(bs * .785 + u_mtime * .1, .5 + .3 * sin(bs * .5));
  vec3 ro = vec3(0., 0., 3.4), rd = normalize(vec3(p, -1.6));
  float t = 0., d = 1., glow = 0.; bool hit = false;
  for(int i = 0; i < 70; i++){ d = wdGem(R * (ro + rd * t)); glow += .012 / (1. + d * d * 60.); if(d < .002){ hit = true; break; } t += d; if(t > 7.) break; }
  float k = bpulse(4.) * u_kick;
  vec3 halo = pal(.15 + .1 * sin(u_mtime * .3)) * glow * (.6 + 1.2 * k);
  vec2 q = p; float ang = atan(q.y, q.x), rr = length(q);
  halo += pal(ang * .159 + .5) * pow(max(0., sin(ang * 12. + u_mtime * .5)), 30.) * exp(-rr * 2.2) * .35 * (.5 + k);
  if(!hit) return halo;
  vec3 pos = R * (ro + rd * t), rdl = R * rd; vec2 e = vec2(.002, 0.);
  vec3 n = normalize(vec3(wdGem(pos + e.xyy) - wdGem(pos - e.xyy), wdGem(pos + e.yxy) - wdGem(pos - e.yxy), wdGem(pos + e.yyx) - wdGem(pos - e.yyx)));
  float fr = .08 + .92 * pow(1. - max(0., dot(-rdl, n)), 4.);
  vec3 refl = wdEnv(reflect(rdl, n));
  vec3 refr = vec3(wdEnv(refract(rdl, n, 1. / 1.42)).r, wdEnv(refract(rdl, n, 1. / 1.5)).g, wdEnv(refract(rdl, n, 1. / 1.58)).b);
  vec3 inner = pal(dot(pos, vec3(1.3)) + u_mtime * .2) * pow(max(0., 1. - abs(wdGem(pos * 1.6))), 8.) * .6;
  return mix(refr * 1.4 + inner, refl, fr) * (1. + .6 * k) + halo * .5;
}`},
// ------------------------------------------------------------------ WD_ABYSS: a dive through the deep sea past glowing jellyfish that pulse on the kick; marine snow drifts
{ name: 'WD_ABYSS', style: 'psy', energy: .5, cost: 2, prim: 1.0, sec: 0, xf: [10, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.3, .7, .9], aff: [.4, .5, .7, .6, .4, .5, .6, .6], src: `
float wdJelly(vec3 p, out float id){
  vec3 c = floor(p / 3.); id = hash21(c.xy + c.z * 7.13);
  vec3 q = mod(p, 3.) - 1.5 - (vec3(hash21(c.xz), hash21(c.yz + 3.), hash21(c.xy + 9.)) - .5) * 1.2;
  float pl = .5 + .5 * sin(u_mtime * 2. + id * 6.28);
  float r = .35 + .06 * pl + .08 * u_kick * bpulse(4.);
  float bell = max(abs(length(q) - r) - .03, -q.y - .05 * sin(atan(q.z, q.x) * 8.));
  vec2 tq = q.xz; float tl = -q.y;
  float tent = max(abs(length(tq + .04 * vec2(sin(tl * 6. + u_mtime * 2.), cos(tl * 5. + u_mtime * 1.7))) - .14) - .012, max(-tl, tl - 1.3));
  return min(bell, tent);
}
vec3 gen(vec2 p){
  float z0 = u_mtime * .9;
  vec3 ro = vec3(.4 * sin(z0 * .2), .3 * cos(z0 * .17), z0);
  vec3 rd = normalize(vec3(p, 1.3));
  rd.xy *= rot(.1 * sin(z0 * .1));
  vec3 col = vec3(0.); float t = .2;
  for(int i = 0; i < 64; i++){
    vec3 pos = ro + rd * t; float id;
    float d = wdJelly(pos, id);
    float fog = exp(-t * .22);
    col += pal(id * .6 + .1 + pos.y * .1) * .016 / (.02 + d * d * 30.) * fog * (.6 + .6 * sin(u_mtime * 2. + id * 6.28));
    t += max(abs(d) * .7, .04);
    if(t > 14.) break;
  }
  col *= .5 + .7 * u_kick * bpulse(4.) + .3;
  vec2 sp = p * 9. + vec2(0., u_mtime * .4);
  vec2 ip = floor(sp), fp = fract(sp) - .5 - (hash22(ip) - .5) * .6;
  col += pal(.55) * smoothstep(.06, 0., length(fp)) * step(.82, hash21(ip)) * .5;
  col += pal(.6) * .012 * (1. - length(p));
  return col;
}`},
// ------------------------------------------------------------------ WD_EYE: a cosmic eye - living iris fibres, a galaxy for a pupil; it blinks, glances on the beat, dilates on the drop
{ name: 'WD_EYE', style: 'psy', energy: .65, cost: 1, prim: 1.0, sec: 0, xf: [10, 1, 2, 0, 0, 0, 1], fb: .2, zoom: 1.0, orient: true,
  flv: [1.4, .7, 1.1], aff: [.6, .6, .6, .5, .6, .7, .6, .6], src: `
vec3 gen(vec2 p){
  float t = u_mtime;
  p *= 1. - .35 * clamp(u_hype, 0., 1.);
  float gi = floor(u_beatPos / 2.), ge = smoothstep(0., .15, fract(u_beatPos / 2.) * 2.);
  vec2 g0 = (vec2(hash11(gi - 1.), hash11(gi + 40.)) - .5) * vec2(.16, .07), g1 = (vec2(hash11(gi), hash11(gi + 41.)) - .5) * vec2(.16, .07);
  vec2 gaze = mix(g0, g1, ge);
  float blink = smoothstep(.0, .06, abs(fract(u_beatPos / 32.) - .5) * 2. - .9 + .06);
  float open = mix(.04, 1., 1. - blink) * (.75 + .25 * (1. - u_calm));
  float lx = p.x / .95, lid = open * .44 * max(0., 1. - lx * lx);
  float inEye = smoothstep(.006, -.006, abs(p.y) - lid);
  vec2 q = p - gaze; float r = length(q), a = atan(q.y, q.x);
  float pr = .1 + .05 * u_kick * bpulse(4.) + .1 * clamp(u_hype, 0., 1.);
  float ir = .33;
  vec3 col = vec3(0.);
  float fib = fbm(vec2(a * 4., r * 9. - t * .15)), strands = pow(abs(sin(a * 70. + fib * 7.)), 4.);
  vec3 iris = pal(r * 1.6 + fib * .5 + t * .03) * (.25 + .9 * strands) * smoothstep(ir, ir - .03, r) * smoothstep(pr - .01, pr + .04, r);
  iris *= .7 + .6 * smoothstep(ir * .5, ir, r);
  iris += pal(.1 + t * .02) * exp(-abs(r - ir) * 60.) * .9;
  col += iris;
  if(r < pr){
    vec2 gq = q / pr; float gr = length(gq), ga = atan(gq.y, gq.x) - t * .4;
    float arms = pow(.5 + .5 * sin(ga * 2. + log(gr + .05) * 6.), 3.) * exp(-gr * 1.5);
    vec2 sp = rot(t * .2) * gq * 22.; float star = step(.94, hash21(floor(sp))) * smoothstep(.3, 0., length(fract(sp) - .5));
    col = pal(.75 + gr * .3) * arms * .8 + vec3(1.) * star * .9 + pal(.95) * exp(-gr * 8.) * .6;
    col *= smoothstep(1., .85, gr);
  }
  float vein = pow(1. - abs(fbm(p * 7. + 3.) * 2. - 1.), 12.) * smoothstep(ir, ir + .25, r);
  col += pal(.02) * vein * .35;
  col *= inEye;
  col += pal(.6 + p.x * .2) * exp(-abs(abs(p.y) - lid) * 140.) * step(abs(lx), 1.) * (.5 + .8 * u_kick * bpulse(4.));
  return col;
}`},
// ------------------------------------------------------------------ WD_NAVE: a flight down a dark cathedral nave, coloured light pouring through the windows into the haze
{ name: 'WD_NAVE', style: 'graphic', energy: .6, cost: 2, prim: 1.0, sec: 0, xf: [10, 0, 1, 0, 0, 0, 0], fb: .25, zoom: 1.0, orient: true,
  flv: [1.1, 1.1, 1.0], aff: [.5, .6, .6, .5, .5, .6, .6, .5], src: `
float wdNave(vec3 p){
  vec3 q = p; q.z = mod(q.z, 2.) - 1.; q.x = abs(q.x);
  float colm = length(q.xz - vec2(1.55, 0.)) - .13;
  float ar = length(vec2(q.x, q.y - 1.1));
  float arch = max(max(1.45 - ar, ar - 1.62), max(abs(q.z) - .1, 1.1 - q.y));
  float vault = 2.25 - length(vec2(q.x * .85, q.y - .9));
  float flo = p.y + 1.25;
  float win = max(abs(q.z) - .32, abs(q.y - .7) - .75);
  float wall = max(2.35 - q.x, -win);
  return min(min(colm, arch), min(min(vault, flo), wall));
}
vec3 gen(vec2 p){
  float z0 = u_mtime * 1.1;
  vec3 ro = vec3(.25 * sin(z0 * .23), -.2 + .1 * sin(z0 * .31), z0), rd = normalize(vec3(p, .95));
  rd.xy *= rot(.06 * sin(z0 * .17));
  float t = .05, d = 1.; vec3 haze = vec3(0.); bool hit = false;
  for(int i = 0; i < 90; i++){
    vec3 pos = ro + rd * t; d = wdNave(pos);
    vec3 q = pos; float bay = floor(q.z / 2.); q.z = mod(q.z, 2.) - 1.;
    float beam = exp(-abs(q.z + (q.y - .7) * .35) * 6.) * smoothstep(2.4, .3, abs(q.x)) * smoothstep(-1.2, 1.4, q.y);
    haze += pal(hash11(bay * 1.7 + sign(pos.x)) * .8) * beam * .022 * exp(-t * .09) * (1. + 1.5 * u_kick * bpulse(4.));
    if(d < .003){ hit = true; break; }
    t += d * .8; if(t > 30.) break;
  }
  vec3 col = haze;
  if(hit){
    vec3 pos = ro + rd * t; vec2 e = vec2(.003, 0.);
    vec3 n = normalize(vec3(wdNave(pos + e.xyy) - wdNave(pos - e.xyy), wdNave(pos + e.yxy) - wdNave(pos - e.yxy), wdNave(pos + e.yyx) - wdNave(pos - e.yyx)));
    vec3 q = pos; float bay = floor(q.z / 2.); q.z = mod(q.z, 2.) - 1.;
    float isWin = step(abs(q.x), 2.45) * step(2.3, abs(q.x)) * step(abs(q.z), .32) * step(abs(q.y - .7), .75);
    vec2 wp = vec2(q.z, q.y - .7) * 8.; float lead = smoothstep(.06, .0, min(abs(fract(wp.x) - .5), abs(fract(wp.y + wp.x * .5) - .5)));
    vec3 glass = pal(hash21(floor(wp) + bay) * .9 + hash11(bay)) * (1.2 - lead) * 1.3;
    float ao = clamp(wdNave(pos + n * .2) / .2, 0., 1.);
    float wl = exp(-abs(abs(q.z) - .0) * 1.5) * smoothstep(-1.3, 1., q.y);
    vec3 lit = pal(hash11(bay * 1.7 - sign(pos.x)) * .8) * (.12 + .5 * wl) * ao * (.5 + .5 * max(0., n.y)) + pal(.6) * .06 * ao * smoothstep(.0, -1., -n.y);
    col += mix(lit, glass, isWin) * exp(-t * .07);
  }
  return col * (1. + .4 * u_kick * bpulse(5.));
}`},
// ------------------------------------------------------------------ WD_TIDE: a night ocean under a giant ringed moon - swells ride the bass, lightning on the snare
{ name: 'WD_TIDE', style: 'graphic', energy: .55, cost: 2, prim: 1.0, sec: 0, xf: [10, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0, orient: true,
  flv: [1.1, 1.0, 1.0], aff: [.5, .5, .7, .6, .5, .5, .6, .6], src: `
float wdSea(vec2 x){
  float h = 0., a = .32 * (.6 + .8 * u_bass), f = .55, t = u_mtime * .8;
  for(int i = 0; i < 5; i++){
    float fi = float(i); vec2 dir = vec2(cos(fi * 1.9 + .3), sin(fi * 1.9 + .3));
    h += a * (1. - abs(sin(dot(x, dir) * f + t * (1. + fi * .35))));
    a *= .5; f *= 2.;
  }
  return h - .4;
}
vec3 wdSky(vec3 rd){
  vec3 mp = normalize(vec3(.0, .28, 1.));
  float md = acos(clamp(dot(rd, mp), -1., 1.));
  vec3 c = pal(.62) * .03 * (1. - rd.y);
  c += pal(.08 + rd.y * .5) * smoothstep(.2, .19, md) * (.6 + .4 * fbm(rd.xy * 30.));
  c += pal(.1) * exp(-md * 6.) * .25;
  vec3 rl = rd - mp; float ring = abs(length(vec2(rl.x, rl.y * 3.2 + rl.x * .6)) - .34);
  c += pal(.4) * smoothstep(.012, 0., ring) * step(.19, md) * .9;
  vec2 sp = rd.xy * 90.; c += vec3(.8) * step(.985, hash21(floor(sp))) * smoothstep(.4, 0., length(fract(sp) - .5)) * step(.05, rd.y);
  return c;
}
vec3 gen(vec2 p){
  vec3 ro = vec3(0., .55 + .1 * sin(u_mtime * .3), u_mtime * 1.2), rd = normalize(vec3(p.x, p.y + .05, 1.4));
  float fl = u_snare * bpulse(10.) * step(.6, hash11(floor(u_beatPos)));
  if(rd.y > 0.) return wdSky(rd) + pal(.65) * fl * .5;
  float t = 0., tp = 0.;
  for(int i = 0; i < 70; i++){
    vec3 pos = ro + rd * t; float h = pos.y - wdSea(pos.xz);
    if(h < .002 * t){ break; }
    tp = t; t += max(h * .6, .01 * t + .002);
    if(t > 40.) break;
  }
  vec3 pos = ro + rd * t; vec2 e = vec2(.02, 0.);
  vec3 n = normalize(vec3(wdSea(pos.xz - e.xy) - wdSea(pos.xz + e.xy), 2. * e.x, wdSea(pos.xz - e.yx) - wdSea(pos.xz + e.yx)));
  float fr = .04 + .96 * pow(1. - max(0., dot(-rd, n)), 5.);
  vec3 col = wdSky(reflect(rd, n)) * fr * 1.5 + pal(.6) * .015 * (pos.y + .5);
  col += pal(.62) * fl * fr;
  return col * exp(-t * .03) + wdSky(rd * vec3(1., -1., 1.)) * (1. - exp(-t * .03)) * .2;
}`},
// ------------------------------------------------------------------ WD_BUDDHA: a 3D laughing Buddha mask - sculpted, smooth; the laugh comes in natural waves (cheeks rise,
// eyes squeeze, the mouth opens, the head tips back and bounces on each "ha"), the kick adds a "ha", the drop is a full belly laugh
{ name: 'WD_BUDDHA', style: 'psy', energy: .6, cost: 2, prim: 1.0, sec: 0, xf: [10, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0, orient: true,
  flv: [1.4, .8, 1.2], aff: [.6, .6, .6, .5, .6, .7, .6, .6], src: `
float bdL = 0., bdH = 0.;
float smin(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
float smax(float a, float b, float k){ return -smin(-a, -b, k); }
float sdE(vec3 p, vec3 r){ float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.) / max(k1, 1e-4); }
vec3 bdLocal(vec3 p){
  p.y += .035 * bdH;                                                     // bounces on each "ha"
  p.yz *= rot(-.14 * bdL - .05 * bdH);                                   // tips back while laughing
  p.xz *= rot(.28 * sin(u_mtime * .27) + .06 * sin(u_mtime * .61));     // turns slowly to look around
  p.xy *= rot(.05 * sin(u_mtime * .4));
  return p;
}
vec2 bdMouth(vec3 p){                                                    // x: 2D mouth shape (<0 inside), y: upper lip line
  float w = .36 + .05 * bdL;
  float up = -.42 + .03 * bdL + (.85 + .3 * bdL) * p.x * p.x;          // the smile curves up at the corners
  float open = .03 + .17 * bdL + .07 * bdH;
  float xr = clamp(p.x / w, -1., 1.);
  float lo = up - open * (1. - xr * xr);
  return vec2(max(max(p.y - up, lo - p.y), abs(p.x) - w), up);
}
float bdMap(vec3 p){
  p = bdLocal(p);
  float L = bdL;
  float d = sdE(p - vec3(0., .12, 0.), vec3(.95, 1.05, .88));                          // bald dome
  d = smin(d, sdE(p - vec3(0., -.52 - .03 * L, .14), vec3(.82, .56, .72)), .3);          // full jowls
  d = smin(d, sdE(p - vec3(0., -.95 - .02 * L, .12), vec3(.56, .3, .52)), .25);          // double chin
  vec3 q = p; q.x = abs(q.x);
  d = smin(d, sdE(q - vec3(.4, -.12 + .08 * L, .6 - .02 * L), vec3(.3, .26 + .02 * L, .25)), .18);   // cheeks rise when he laughs
  d = smin(d, sdE(q - vec3(.93, -.33, 0.), vec3(.12, .44, .18)), .12);                 // long earlobes
  d = smin(d, sdE(p - vec3(0., -.08, .88), vec3(.15, .13, .14)), .1);                  // round nose
  d = smin(d, sdE(p - vec3(0., .1, .78), vec3(.09, .18, .1)), .2);
  d = smin(d, sdE(q - vec3(.32, .28 + .02 * L, .68), vec3(.25, .07, .12)), .12);       // brows lift
  vec2 e = vec2(q.x - .31, q.y - .13 + .035 * L);                                       // closed, laughing crescent eyes
  float arc = e.y + (4.5 + 2.5 * L) * e.x * e.x - .03 - .02 * L;
  float eye = max(abs(arc) - (.012 + .006 * L), abs(e.x) - (.12 + .02 * L));
  d = smax(d, -max(eye, .5 - q.z), .02);
  vec2 n = vec2(q.x - .2 - .12 * (-.2 - q.y), q.y + .25);                               // smile lines from the nose to the mouth corners
  float fold = max(abs(n.x + .25 * n.y * n.y) - .008, abs(n.y) - .18);
  d = smax(d, -max(fold, .5 - q.z) + .004, .03);
  vec2 m = bdMouth(p);
  d = smax(d, -max(m.x, .4 - p.z), .035);                                               // the open smile
  return d;
}
vec3 gen(vec2 p){
  float tt = u_mtime;
  float wave = sin(tt * .33) + .5 * sin(tt * .79 + 1.3) + .3 * sin(tt * 1.37);         // laughter comes in waves
  float g = max(smoothstep(-.3, .7, wave), clamp(u_hype, 0., 1.));
  float ha = pow(.5 + .5 * sin(tt * 7.2 + 1.5 * sin(tt * 1.1)), 2.5);                    // the "ha - ha - ha" rhythm (not metronomic)
  bdH = g * (.55 * ha + .6 * u_kick * bpulse(5.));
  bdL = g * (.7 + .3 * bdH);
  vec3 ro = vec3(0., -.12, 4.7), rd = normalize(vec3(p, -1.55));
  float t = 0., d = 1., dmin = 9.; bool hit = false;
  for(int i = 0; i < 90; i++){ d = bdMap(ro + rd * t); dmin = min(dmin, d); if(d < .0015){ hit = true; break; } t += d * .85; if(t > 8.) break; }
  // NEON LINE ART (like the other masks): everything below is computed for every pixel (screen derivatives need uniform flow)
  float H = float(hit);
  vec3 pos = ro + rd * min(t, 8.); vec2 ee = vec2(.0015, 0.);
  vec3 nn = normalize(vec3(bdMap(pos + ee.xyy) - bdMap(pos - ee.xyy), bdMap(pos + ee.yxy) - bdMap(pos - ee.yxy), bdMap(pos + ee.yyx) - bdMap(pos - ee.yyx)));
  vec3 lp = bdLocal(pos), q = lp; q.x = abs(q.x);
  float px = length(fwidth(p)) + 1e-4;
  float k = u_kick * bpulse(5.);
  float line = smoothstep(.35, 1., length(fwidth(nn)) / (px * 26.));                          // creases / folds: where the surface turns sharply
  float rimv = 1. - abs(dot(-rd, nn));
  float rim = smoothstep(.78, .97, rimv);                                                       // the silhouette, from the front
  vec2 m = bdMouth(lp);
  float mouth = 1. - smoothstep(0., fwidth(m.x) * 1.8 + .004, abs(m.x));
  vec2 e = vec2(q.x - .31, q.y - .13 + .035 * bdL);
  float arc = e.y + (4.5 + 2.5 * bdL) * e.x * e.x - .03 - .02 * bdL;
  float eye = (1. - smoothstep(0., fwidth(arc) * 2.2 + .006, abs(arc))) * step(abs(e.x), .12 + .02 * bdL) * step(.45, q.z);
  float iso = lp.y * 6. - lp.z * 1.2;                                                            // faint contour lines show the 3D form
  float contour = 1. - smoothstep(fwidth(iso) * .8, fwidth(iso) * 2.2, min(fract(iso), 1. - fract(iso)));
  vec3 col = vec3(0.);
  col += pal(.6 + .1 * sin(u_mtime * .2)) * max(rim, line * .8) * (1. + .5 * k);
  col += pal(.12) * eye * (1.4 + .6 * bdH);
  col += pal(.95) * mouth * (1.3 + .8 * bdH);
  col += pal(.3 + lp.y * .25) * contour * .22 * (1. - rim);
  col *= H;
  col += pal(.6) * exp(-max(dmin, 0.) * 55.) * (1. - H) * (.8 + .6 * bdH);                       // soft neon glow just outside the outline
  float r = length(p);
  col += pal(.12 + .05 * sin(u_mtime * .2)) * exp(-abs(r - .58 - .02 * bdH) * 45.) * (.25 + .6 * bdH) * (1. - H);   // a thin aura ring that laughs along
  return col * (1. + .25 * k);
}`},
];

NEW.forEach(g => {
  if(g.name === 'WD_BUDDHA') return;                                               // parked: replaced by the mask traced from a real statue (M_BUDDHA)
  g.flv = { psy: g.flv[0], techno: g.flv[1], peak: g.flv[2] };
  if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff;
  if(/[?&]try=[^&]*\b(new|classic)\b/.test(location.search)) AEIOU.GENS.push(g);   // A/B: new patterns join the pool only with ?try=new / classic
});
})();
