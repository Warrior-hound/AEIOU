// aeiou visualizer - generator expansion XI: TRIPPY 3D (names prefixed T3_)
// Glass shards, neon smoke, neon cigarettes, liquid metal, a wormhole flight, liquid-light caustics.
// 3D camera motion on the music-driven clock (u_mtime). "Fast pattern changes" (a new surface graphic EVERY BEAT) only while
// the drop hype is high (u_hype); in the normal groove they change slowly. Each entry is a family: u_gene picks the variant.
window.AEIOU = window.AEIOU || {};

(function(){
const HS = `float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }\n`;
const NEW = [
// ------------------------------------------------------------------ T3_SHARDS: glass shards scattering through 3D space
{ name: 'T3_SHARDS', style: 'graphic', energy: .75, cost: 2, prim: 1.0, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .2, zoom: 1.0, orient: true,
  flv: [1, 1, 1.1], aff: [.7, .6, .4, .6, .6, .4, .5, .2], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec2 prj(vec3 q, float d){ return q.xy / (d - q.z) * d; }
float sdTri(vec2 p, vec2 a, vec2 b, vec2 c){
  vec2 e0 = b - a, e1 = c - b, e2 = a - c, v0 = p - a, v1 = p - b, v2 = p - c;
  vec2 q0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0., 1.);
  vec2 q1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0., 1.);
  vec2 q2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0., 1.);
  float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 d = min(min(vec2(dot(q0, q0), s * (v0.x * e0.y - v0.y * e0.x)), vec2(dot(q1, q1), s * (v1.x * e1.y - v1.y * e1.x))), vec2(dot(q2, q2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(d.x) * sign(d.y);
}
vec3 gen(vec2 p){
  float px = length(fwidth(p)), t = u_mtime, cd = 3.2;
  float N = 26. + floor(hS(1.) * 18.);
  float bstep = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  mat2 Ra = rot(t * .06 + u_tryMotion * bstep * TAU / 24. + hS(2.) * 6.28), Rb = rot(.35 * sin(t * .043));   // try=motion: snaps on every beat
  float blast = 1. + 1.5 * u_drop + .25 * u_build + u_tryMotion * .18 * u_kick * bpulse(3.);   // the drop blows them out; try=motion: every kick too
  float sw = floor(u_beatPos), fast = step(.45, u_hype);
  vec3 col = vec3(0.);
  for(int i = 0; i < 44; i++){
    float fi = float(i); if(fi >= N) break;
    vec3 dir = normalize(vec3(hS(fi * 3.1) - .5, hS(fi * 5.7) - .5, hS(fi * 7.3) - .5) + 1e-3);
    vec3 c = dir * (.25 + .95 * hS(fi * 11.1)) * blast + .06 * vec3(sin(t * .3 + fi), cos(t * .27 + fi * 1.3), sin(t * .21 + fi * .7));
    float sz = .07 + .11 * hS(fi * 13.7);
    vec3 A = vec3(sz, 0., 0.), B = vec3(-.5 * sz, .9 * sz * (.6 + .6 * hS(fi * 2.3)), 0.), C = vec3(-.4 * sz, -.8 * sz * (.6 + .6 * hS(fi * 4.1)), 0.);
    mat2 S1 = rot(t * (.4 + .8 * hS(fi * 6.6)) + fi), S2 = rot(t * (.3 + .6 * hS(fi * 8.8)));
    A.xy = S1 * A.xy; B.xy = S1 * B.xy; C.xy = S1 * C.xy; A.yz = S2 * A.yz; B.yz = S2 * B.yz; C.yz = S2 * C.yz;
    A += c; B += c; C += c;
    A.xz = Ra * A.xz; B.xz = Ra * B.xz; C.xz = Ra * C.xz; A.yz = Rb * A.yz; B.yz = Rb * B.yz; C.yz = Rb * C.yz;
    if(max(A.z, max(B.z, C.z)) > cd - .3) continue;
    vec2 a2 = prj(A, cd) * .42, b2 = prj(B, cd) * .42, c2 = prj(C, cd) * .42;
    vec2 mn = min(a2, min(b2, c2)) - .03, mx = max(a2, max(b2, c2)) + .03;
    if(p.x < mn.x || p.y < mn.y || p.x > mx.x || p.y > mx.y) continue;
    float near = clamp(((A.z + B.z + C.z) / 3. + 1.5) / 3., 0., 1.);
    vec3 hue = pal(hS(fi * 9.9) + .13 * sw * fast);
    float d = sdTri(p, a2, b2, c2), off = .004 + .004 * u_drop;          // glass: the edge splits into rainbow fringes
    vec3 edge = vec3(smoothstep(px * 1.5, 0., abs(sdTri(p + vec2(off, 0.), a2, b2, c2))), smoothstep(px * 1.5, 0., abs(d)),
                     smoothstep(px * 1.5, 0., abs(sdTri(p - vec2(off, 0.), a2, b2, c2))));
    vec2 q = p - (a2 + b2 + c2) / 3.;
    float sheen = .5 + .5 * sin(dot(q, vec2(cos(fi), sin(fi))) * 60. + t * 2.);
    float pid = mod(sw + fi, 3.);
    float pat = pid < .5 ? step(.5, fract(dot(q, vec2(1., .6)) * 40.)) : pid < 1.5 ? step(length(fract(q * 30.) - .5), .25) : 1.;
    float fill = mix(.05 + .06 * sheen, .3 * pat, fast);               // at peaks the glass fills flip pattern every beat
    col += hue * step(d, 0.) * fill * (.5 + .5 * near) + (edge * (.55 + .45 * hue) + hue * edge.g * .4) * (.6 + .6 * near) * (1. + .4 * u_kick);
  }
  return col;
}`},
// ------------------------------------------------------------------ T3_SMOKE: neon cigarette smoke rising and curling, camera panning through
{ name: 'T3_SMOKE', style: 'psy', energy: .35, cost: 2, prim: 1.0, sec: .6, xf: [1, 0, 0, 0, 0, 0, 0], fb: .45, zoom: 1.002, orient: true,
  flv: [1.2, .8, .9], aff: [.3, .4, .3, .4, .2, .3, .6, .9], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  vec2 q = p + vec2(.2 * sin(t * .03 + hS(1.) * 6.), .1 * cos(t * .021));     // the camera drifts through the smoke
  float ns = 2. + floor(hS(2.) * 3.);
  vec3 col = vec3(0.);
  for(int k = 0; k < 4; k++){
    float fk = float(k); if(fk >= ns) break;
    vec2 r = q - vec2(((fk + .5) / ns - .5) * u_aspect * .85 + (hS(fk * 3.3) - .5) * .15, -.52);
    float h = r.y; if(h < -.03) continue;
    // a stream of smoke: each strand is a curve x = f(h) that wanders more the higher it rises
    float wob = (fbm(vec2(h * 2.2 - t * .3, fk * 4.1)) - .5) * (.1 + .9 * h) + .05 * sin(h * 7. - t * .9 + fk) * h;
    vec3 c = pal(hS(fk) + h * .3 + .04 * sin(t * .1));
    float fade = smoothstep(-.03, .05, h) * smoothstep(1.15, .35, h);
    for(int s2 = 0; s2 < 4; s2++){                                              // 4 strands per plume, splitting as they rise
      float fs = float(s2);
      float spread = (fs - 1.5) * .018 * (.3 + 2.2 * h * h) + (fbm(vec2(h * 3. - t * .25, fs * 3. + fk)) - .5) * .12 * h;
      float x = r.x - wob - spread;
      float w = px * 1.2 + .002 + .004 * h;
      col += c * smoothstep(w, 0., abs(x)) * fade * (.8 - .12 * fs);
    }
    col += c * .006 / (abs(r.x - wob) + .006) * .08 * fade;                     // faint haze around the stream
    col += vec3(1., .35, .06) * .008 / (length(r) + .008) * .5 * (1. + .6 * u_kick);   // the ember
  }
  return col * (1. + .5 * u_drop);
}`},
// ------------------------------------------------------------------ T3_CIGS: neon cigarettes floating in 3D, embers pulsing, smoke curling off the tips
{ name: 'T3_CIGS', style: 'graphic', energy: .45, cost: 2, prim: .9, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [.9, 1, .9], aff: [.4, .5, .3, .4, .4, .3, .6, .5], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec2 prj(vec3 q, float d){ return q.xy / (d - q.z) * d; }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
float segH(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); }
vec3 gen(vec2 p){
  float px = length(fwidth(p)), t = u_mtime, cd = 3.;
  mat2 Ra = rot(t * .05 + hS(1.) * 6.);
  float n = 5. + floor(hS(2.) * 4.);
  vec3 col = vec3(0.);
  for(int i = 0; i < 9; i++){
    float fi = float(i); if(fi >= n) break;
    vec3 c = vec3(((fi + .5) / n - .5) * 2.6 + (hS(fi * 3.) - .5) * .3, (hS(fi * 5.) - .5) * .9 + .05 * sin(t * .4 + fi * 2.), (hS(fi * 7.) - .5) * 1.2);
    float a = t * (.15 + .25 * hS(fi * 9.)) + fi, b = .6 * sin(t * .11 + fi);
    vec3 ax = vec3(cos(a) * cos(b), sin(b), sin(a) * cos(b));
    vec3 E1 = c - ax * .16, E2 = c + ax * .16;                          // E1 filter end, E2 ember end
    E1.xz = Ra * E1.xz; E2.xz = Ra * E2.xz;
    if(max(E1.z, E2.z) > cd - .4) continue;
    vec2 a2 = prj(E1, cd) * .62, b2 = prj(E2, cd) * .62;
    float R = .026 * cd / (cd - (E1.z + E2.z) * .5);
    float d = sdSeg(p, a2, b2) - R, h = segH(p, a2, b2);
    vec3 paper = pal(hS(fi) * .2), filt = pal(.12 + hS(fi) * .2);
    vec3 cc = h < .28 ? filt : paper;
    float seam = smoothstep(px * 1.5, 0., abs(h - .28) * length(b2 - a2)) * step(d, 0.);
    col += cc * smoothstep(px * 1.5, 0., abs(d)) * 1.2 + filt * seam * .9 + cc * step(d, 0.) * .04;
    float ed = length(p - b2), pulse = .7 + .6 * u_kick + .3 * sin(t * 3. + fi);
    col += vec3(1., .35, .05) * (smoothstep(R * 1.2, 0., ed) * 1.2 + .00025 / (ed * ed + .0015) * pulse);
    vec2 sp = p - b2;                                                   // smoke rising from the tip
    if(sp.y > 0. && sp.y < .5 && abs(sp.x) < .2){
      float wx = sp.x - .05 * sin(sp.y * 14. - t * 1.5 + fi) * sp.y * 2. - (fbm(vec2(sp.y * 4. - t * .4, fi)) - .5) * .45 * sp.y;
      col += pal(.5 + hS(fi) * .3) * smoothstep(.006 + .03 * sp.y, 0., abs(wx)) * smoothstep(.5, .05, sp.y) * .6;
    }
  }
  return col * (1. + .4 * u_drop);
}`},
// ------------------------------------------------------------------ T3_LIQUID: 3D liquid metal; its surface graphic switches EVERY BEAT at peaks
{ name: 'T3_LIQUID', style: 'psy', energy: .6, cost: 3, prim: 1.0, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .15, zoom: 1.0, orient: true,
  flv: [1.2, 1, 1.1], aff: [.6, .6, .3, .5, .5, .5, .5, .7], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float smn(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
vec3 bpos(float i, float t){ return vec3(sin(t * .31 + i * 1.7) * .55, sin(t * .23 + i * 2.3) * .35, cos(t * .27 + i * 1.1) * .45); }
float mapL(vec3 q, float t){
  float d = 1e9;
  for(int i = 0; i < 5; i++){ float fi = float(i); d = smn(d, length(q - bpos(fi, t)) - (.22 + .07 * sin(t * .5 + fi * 2.) + .06 * u_bass), .28); }
  return d;
}
vec3 gen(vec2 p){
  float t = u_mtime * .8, a = t * .12 + hS(1.) * 6.;
  vec3 ro = vec3(sin(a) * 2.4, .3 * sin(t * .07), cos(a) * 2.4);              // the camera circles the liquid
  vec3 fw = normalize(-ro), rt = normalize(cross(vec3(0., 1., 0.), fw)), up = cross(fw, rt);
  vec3 rd = normalize(fw * 1.6 + rt * p.x + up * p.y);
  float b = dot(ro, rd), disc = b * b - (dot(ro, ro) - 1.96);
  vec3 c1 = pal(hS(2.)), c2 = pal(hS(2.) + .4);
  if(disc < 0.) return vec3(0.);
  float tt = max(0., -b - sqrt(disc)), hit = 0., dm = 9.;
  for(int i = 0; i < 56; i++){ vec3 q = ro + rd * tt; float d = mapL(q, t); dm = min(dm, d); if(d < .002){ hit = 1.; break; } tt += d; if(tt > 5.) break; }
  vec3 col = c1 * .4 * pow(.03 / (max(dm, 0.) + .03), 2.) * (1. - hit);
  if(hit > 0.){
    vec3 q = ro + rd * tt; vec2 e = vec2(.002, 0.);
    vec3 n = normalize(vec3(mapL(q + e.xyy, t) - mapL(q - e.xyy, t), mapL(q + e.yxy, t) - mapL(q - e.yxy, t), mapL(q + e.yyx, t) - mapL(q - e.yyx, t)));
    float fr = pow(1. - abs(dot(n, -rd)), 3.);
    float env = smoothstep(.85, 1., abs(sin(reflect(rd, n).y * 8. + t * .5)));
    float rate = mix(1. / 32., 1., step(.45, u_hype));                     // groove: new graphic every 8 bars; peaks: every beat
    float ph = u_beatPos * rate, sel = mod(floor(ph) + floor(hS(3.) * 5.), 5.), selP = mod(sel + 4., 5.);
    vec3 qq = q * 6.; vec3 f3 = abs(fract(qq) - .5);
    float G0 = abs(fract(qq.y + t * .3) - .5), G1 = abs(fract(length(qq.xz) - t * .4) - .5), G2 = abs(length(fract(qq.xy) - .5) - .25),
          G3 = min(f3.x, min(f3.y, f3.z)), G5 = abs(fract((qq.x + qq.y + qq.z) * .6 + t * .5) - .5);
    float g = sel < .5 ? G0 : sel < 1.5 ? G1 : sel < 2.5 ? G2 : sel < 3.5 ? G3 : G5;
    float gp = selP < .5 ? G0 : selP < 1.5 ? G1 : selP < 2.5 ? G2 : selP < 3.5 ? G3 : G5;
    float lw = length(fwidth(qq)) * .5 + .01;
    float line = mix(smoothstep(lw, 0., gp), smoothstep(lw, 0., g), u_tryMotion > .5 ? smoothstep(0., rate < .5 ? .0625 : .5, fract(ph)) : 1.);   // try=motion: crossfade
    col = c1 * fr * 1.4 + c2 * env * .5 * fr + c2 * line * (.5 + .5 * (1. - fr)) * (1. + .5 * u_kick) + c1 * .03;
  }
  return col;
}`},
// ------------------------------------------------------------------ T3_WORMHOLE: flying through a curving neon tube; wall graphic switches every beat at peaks
{ name: 'T3_WORMHOLE', style: 'graphic', energy: .8, cost: 2, prim: 1.1, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [1.1, 1.1, 1.1], aff: [.8, .6, .4, .6, .6, .5, .5, .3], src: `
vec2 pth(float z){ return vec2(sin(z * .21) * .5 + sin(z * .13) * .3, cos(z * .17) * .4); }
vec3 gen(vec2 p){
  float t = u_mtime * 1.2;
  vec3 ro = vec3(pth(t), t), ta = vec3(pth(t + 1.), t + 1.);
  vec3 fw = normalize(ta - ro), rt = normalize(cross(vec3(0., 1., 0.), fw)), up = cross(fw, rt);
  vec2 pr = rot(.3 * sin(t * .11)) * p;
  vec3 rd = normalize(fw + rt * pr.x + up * pr.y);
  float tt = 0.;
  for(int i = 0; i < 40; i++){ vec3 q = ro + rd * tt; float d = 1. - length(q.xy - pth(q.z)); if(d < .005) break; tt += d * .8; if(tt > 30.) break; }
  vec3 q = ro + rd * tt; vec2 w = q.xy - pth(q.z);
  float ang = atan(w.y, w.x) / TAU, z = q.z;
  float rate = mix(1. / 16., 1., step(.45, u_hype));
  float ph = u_beatPos * rate, g0off = floor(fract(u_gene * 7.) * 4.);
  float sel = mod(floor(ph) + g0off, 4.), selP = mod(floor(ph) - 1. + g0off, 4.);   // this wall graphic and the one before it
  float gr = abs(fract(z * 1.5) - .5), gl = abs(fract(ang * 12.) - .5);               // rings (the hole) / long lines (the star)
  vec4 G4 = vec4(gr, gl, min(gr, gl), abs(fract(ang * 6. + z * .8) - .5));            // rings / lines / grid / spiral
  float g = sel < .5 ? G4.x : sel < 1.5 ? G4.y : sel < 2.5 ? G4.z : G4.w;
  float gp = selP < .5 ? G4.x : selP < 1.5 ? G4.y : selP < 2.5 ? G4.z : G4.w;
  float px = fwidth(z * 1.5) + fwidth(ang * 12.);
  float lineN = smoothstep(px * .6 + .005, 0., g), lineP = smoothstep(px * .6 + .005, 0., gp);
  float k = u_tryMotion > .5 ? smoothstep(0., rate < .5 ? .125 : .5, fract(ph)) : 1.;   // try=motion (classic): the switch CROSSFADES
  float line = mix(lineP, lineN, k), fog = exp(-tt * .09);                            // (2 beats normally, half a beat at peaks)
  vec3 c = pal(fract(z * .05));
  return c * line * fog * (1.1 + .5 * u_kick) + c * .02 * fog;
}`},
// ------------------------------------------------------------------ T3_CAUSTICS: liquid-light caustics, camera panning and zooming
{ name: 'T3_CAUSTICS', style: 'psy', energy: .4, cost: 1, prim: 1.0, sec: .6, xf: [3, 1, 0, 0, 0, 1, 0], fb: .35, zoom: 1.0,
  flv: [1.2, .8, 1], aff: [.4, .5, .3, .6, .3, .4, .3, .9], src: `
vec3 gen(vec2 p){
  float t = u_mtime * .5, px = length(fwidth(p));
  float z = (2.2 + .5 * sin(t * .03)) * 3.;
  vec2 q = (p + vec2(t * .05, .2 * sin(t * .07))) * z;                          // the camera pans and zooms over the water
  for(int n = 0; n < 4; n++){ float fn = float(n); q += .55 * vec2(sin(q.y * 1.3 + t * (.8 + .2 * fn) + fn), cos(q.x * 1.1 - t * (.7 + .15 * fn) + fn * 1.7)); }
  float g = abs(sin(q.x) + sin(q.y));                                           // zero along a web of curves: the caustic lines
  float w = fwidth(g) * 1.3 + .02;
  float ln = smoothstep(w, 0., g) + .35 * smoothstep(w * 4., 0., g);
  return pal(.15 * q.x * .1 + length(p) * .25 + t * .02) * ln * (1. + .4 * u_kick);
}`},
];
NEW.forEach(g => {
  g.flv = { psy: g.flv[0], techno: g.flv[1], peak: g.flv[2] };
  if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff;
  AEIOU.GENS.push(g);
});
})();
