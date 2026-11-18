// aeiou visualizer - generator expansion XII: RIBBONS & TRAVELLERS (names prefixed R_)
// Flowing ribbons / streamers, comets with trails, neon snakes, light-cycle trails, swooshes, particle rivers,
// jellyfish, helices, flocks and highway light trails: things that ENTER the frame, cross it and EXIT (wrapping with time,
// re-spawned with a new hashed path each pass). Every entry is a FAMILY: u_gene (fixed per appearance) picks counts /
// shapes / directions / styles; u_seed only shifts continuous phase. Neon on black, fwidth AA, colour only via pal().
// Fast per-beat colour switching only while the drop hype is high (u_hype > .45); calm in the groove.
// Each entry carries flavor weights (flv: psy, techno, peak) and SMART affinity
// (aff: energy, bright, rough, dense, perc, acid, sinister, organic).
window.AEIOU = window.AEIOU || {};

(function(){
const NEW = [
// ------------------------------------------------------------------ R_STREAMERS: gymnastics ribbons flying across, fluttering and twisting
{ name: 'R_STREAMERS', style: 'psy', energy: .5, cost: 1, prim: 1.0, sec: .8, xf: [6, 1, 1, 0, 0, 1, 0], fb: .35, zoom: 1.0,
  flv: [1.2, .8, 1], aff: [.5, .5, .2, .4, .4, .3, .2, .8], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float px = length(fwidth(p)), t = u_mtime, W = u_aspect * .5;
  float n = 3. + floor(hS(1.) * 4.);                 // 3..6 ribbons
  float dm = floor(hS(2.) * 4.);                     // 0 left->right, 1 right->left, 2 alternating, 3 rising diagonal
  float sty = floor(hS(3.) * 3.);                    // 0 edges + two-sided fill, 1 hairline bundle, 2 striped satin
  float tw = mix(5., 13., hS(4.));                   // twist rate along the ribbon
  float hy = step(.45, u_hype) * floor(u_beatPos);
  vec3 col = vec3(0.);
  for(int i = 0; i < 6; i++){
    float fi = float(i); if(fi >= n) break;
    float dir = dm < .5 ? 1. : dm < 1.5 ? -1. : (mod(fi, 2.) < .5 ? 1. : -1.);
    vec2 q = dm > 2.5 ? rot(.3) * p : p;
    q.x *= dir;
    float L = .9 + .7 * hS(fi * 3.7);
    float sp = .16 + .12 * hS(fi * 5.1);
    float span = 2. * W + L + .8;
    float head = -W - .4 + mod(t * sp + hS(fi * 7.3) * span + u_seed * 2., span);
    float s = head - q.x;                            // distance behind the wand
    if(s < -.04 || s > L) continue;
    float sc = max(s, 0.);
    float yc = ((fi + .5) / n - .5) * .78 + .07 * sin(t * .23 + fi * 2.1);
    float k = 6. + 6. * hS(fi * 2.9), om = 2. + 1.5 * hS(fi * 4.4);
    float amp = (.012 + .1 * sc / L) * (1. + .4 * u_drop);
    float ph = k * sc - om * t + fi * 1.7;           // waves run from the wand down to the free end
    float vc = yc + amp * sin(ph);
    float dv = amp * k * cos(ph) + .1 / L * sin(ph);
    float g = inversesqrt(1. + dv * dv);
    float hw = (.011 + .01 * hS(fi * 6.1)) * (1. + .5 * u_kick) * cos(tw * sc - t * 1.1 + fi);
    float d0 = (q.y - vc) * g, aw = abs(hw) * g;
    float fade = smoothstep(L, L * .45, sc);
    vec3 c = pal(hS(fi * 9.1) + sc * .3 + .17 * hy);
    float e = smoothstep(px * 1.4, 0., abs(abs(d0) - aw));
    float ins = smoothstep(px, -px, abs(d0) - aw);
    float face = hw > 0. ? 1. : .35;                 // the two faces of the satin read differently -> visible twist
    vec3 rc;
    if(sty < .5) rc = c * (e + ins * .16 * face);
    else if(sty < 1.5){
      float st = aw * .5;
      float hl = abs(d0 - st * floor(d0 / max(st, 1e-5) + .5));
      rc = c * (e + ins * smoothstep(px * 1.2, 0., hl) * .8 * smoothstep(px, px * 3., st) * face);
    } else {
      float f = abs(fract(sc * 34. + d0 * 10. * face) - .5);
      float fw = px * 34.;
      rc = c * (e + ins * smoothstep(.22 + fw, .22 - fw, f) * .45 * face);
    }
    col += rc * fade * (1. + .4 * u_kick);
    float dw = length(vec2(s, q.y - yc));            // the gymnast's wand tip leading the ribbon
    col += c * (smoothstep(.006 + px, .006 - px, dw) + .00004 / (dw * dw + .0006));
  }
  return col * (1. + .3 * u_drop);
}`},
// ------------------------------------------------------------------ R_COMETS: comets streaking through the frame, enter and exit, new path every pass
{ name: 'R_COMETS', style: 'graphic', energy: .65, cost: 1, prim: 1.0, sec: .9, xf: [6, 1, 1, 1, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [1, 1, 1.1], aff: [.6, .5, .2, .4, .5, .3, .3, .4], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float px = length(fwidth(p)), t = u_mtime, W = u_aspect * .5;
  float n = 12. + floor(hS(1.) * 9.);                // 12..20 comets
  float dm = floor(hS(2.) * 4.);                     // 0 meteor shower (parallel), 1 crossfire (both ways), 2 all through the centre, 3 any direction
  float ts = floor(hS(3.) * 3.);                     // tail: 0 smooth taper, 1 split ion + dust tails, 2 sparkling fragments
  float ang0 = -.35 - .5 * hS(4.) + (hS(5.) < .5 ? 0. : PI);
  float R0 = sqrt(W * W + .25) + .15;
  float hy = step(.45, u_hype) * floor(u_beatPos);
  vec3 col = vec3(0.);
  for(int i = 0; i < 20; i++){
    float fi = float(i); if(fi >= n) break;
    float P = 2.2 + 2.8 * hS(fi * 1.3);
    float ft = t / P + hS(fi * 2.7) + u_seed;
    float cyc = floor(ft), f = fract(ft);
    float r1 = hash11(cyc * 7.13 + fi * 3.1 + u_gene * 11.), r2 = hash11(cyc * 3.71 + fi * 9.7 + u_gene * 5.);
    float a;
    if(dm < .5) a = ang0 + (r2 - .5) * .12;
    else if(dm < 1.5) a = (mod(fi, 2.) < .5 ? 0. : PI) + (r2 - .5) * .5;
    else a = r2 * TAU;
    vec2 D = vec2(cos(a), sin(a)), N = vec2(-D.y, D.x);
    float ext = abs(N.x) * W + abs(N.y) * .5;
    float o = dm > 1.5 && dm < 2.5 ? (r1 - .5) * .3 : (r1 * 2. - 1.) * ext;
    float TL = (.3 + .45 * hash11(cyc * 1.9 + fi * 4.3 + u_gene)) * (1. + .6 * u_drop + .3 * u_build);
    vec2 head = N * o + D * (-R0 + f * (2. * R0 + TL));
    vec2 pa = p - head;
    float along = -dot(pa, D), perp = dot(pa, N);
    if(along < -.06 || along > TL + .06 || abs(perp) > .08) continue;
    vec3 c = pal(hS(fi * 5.3) + .12 * r1 + .21 * hy);
    float h = clamp(along / TL, 0., 1.);
    float on = step(0., along) * step(along, TL);
    float w = .0055 * (1. - h) * (1. + .8 * u_kick);
    float core = smoothstep(w + px * 1.2, w * .3, abs(perp)) * on * pow(1. - h, 1.4);
    float halo = smoothstep(.022 * (1. - h) + px, 0., abs(perp)) * on * pow(1. - h, 2.) * (.12 + .25 * u_kick);
    vec3 tc = c * (core * (1. + .4 * u_kick) + halo);
    if(ts > .5 && ts < 1.5){                          // the ion tail splits off and bends away
      float p2 = perp - .35 * h * h * TL;
      tc += pal(hS(fi * 5.3) + .45) * smoothstep(px * 1.2 + .002, 0., abs(p2)) * on * (1. - h) * .7;
    } else if(ts > 1.5){                              // fragments shed along the tail
      float cs = .018, m = floor(along / cs);
      float hh = hash11(m * 3.7 + fi * 11.1 + cyc * 5.3);
      vec2 dp = vec2(along - (m + .5) * cs, perp - (hh - .5) * .03 * h);
      float sp = smoothstep(.0035 + px, .0015, length(dp)) * step(.35, hh) * on * (1. - h);
      tc = c * (core * .6 + halo + sp);
    }
    float dh = length(pa);
    tc += c * (smoothstep(.007 + px, .004, dh) * 1.3 + .00007 * (1. + 3. * u_kick) / (dh * dh + .0005));
    col += tc;
  }
  return col * (1. + .3 * u_drop);
}`},
// ------------------------------------------------------------------ R_SNAKES: neon snakes slithering along a fixed serpentine path across the frame
{ name: 'R_SNAKES', style: 'psy', energy: .45, cost: 1, prim: .9, sec: .5, xf: [6, 1, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [1.1, .9, .9], aff: [.4, .5, .4, .4, .4, .5, .6, .8], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float px = length(fwidth(p)), t = u_mtime, W = u_aspect * .5;
  float n = 2. + floor(hS(1.) * 4.);                 // 2..5 snakes
  float dm = floor(hS(2.) * 3.);                     // 0 all one way, 1 alternating, 2 tilted & alternating
  float bs = floor(hS(3.) * 4.);                     // body: 0 beads, 1 banded tube, 2 chevron scales, 3 zigzag back
  float k0 = mix(9., 17., hS(4.)), A0 = mix(.03, .065, hS(5.));
  float d1 = hS(6.) < .5 ? 1. : -1.;
  float hy = step(.45, u_hype) * floor(u_beatPos);
  vec3 col = vec3(0.);
  for(int i = 0; i < 5; i++){
    float fi = float(i); if(fi >= n) break;
    float dir = dm < .5 ? d1 : (mod(fi, 2.) < .5 ? 1. : -1.);
    vec2 q = dm > 1.5 ? rot(.22) * p : p;
    q.x *= dir;
    float L = .65 + .5 * hS(fi * 3.3);
    float sp = .11 + .09 * hS(fi * 4.1);
    float span = 2. * W + L + .4;
    float x0 = t * sp + hS(fi * 5.5) * span + u_seed;
    float cyc = floor(x0 / span);
    float head = -W - .2 + mod(x0, span);
    float s = head - q.x;
    if(s < -.05 || s > L) continue;
    float yl = ((fi + .5) / n - .5) * .78 + (hash11(cyc * 3.1 + fi + u_gene * 7.) - .5) * .08;
    float A = A0 * (.7 + .6 * hS(fi * 6.6)) * (1. + .25 * u_bass), kk = k0 * (.8 + .4 * hS(fi * 7.7));
    float pp = kk * q.x + fi * 2.3 + cyc * 1.7;      // the path is fixed in the world: the body follows it
    float yc = yl + A * sin(pp);
    float g = inversesqrt(1. + pow(A * kk * cos(pp), 2.));
    float d = (q.y - yc) * g;
    if(abs(d) > .05) continue;
    float sc = clamp(s, 0., L), u = sc / L;
    float r = (.014 + .006 * hS(fi * 8.8)) * (1. - .8 * pow(u, 1.4)) * (1. + .25 * u_kick);
    vec3 c = pal(hS(fi * 2.2) + u * .45 + .19 * hy);
    float ad = abs(d);
    float edge = smoothstep(px * 1.3, 0., abs(ad - r));
    float ins = smoothstep(px, -px, ad - r);
    float body = 0.;
    if(bs < .5){                                      // beads
      float bsp = .026, m = floor(sc / bsp);
      float rb = (.014 + .006 * hS(fi * 8.8)) * (1. - .8 * pow((m + .5) * bsp / L, 1.4));
      float bd = length(vec2((sc - (m + .5) * bsp) * 1.2, d)) - rb * .95;
      body = smoothstep(px * 1.3, 0., abs(bd)) + smoothstep(px, -px, bd) * .12;
    } else if(bs < 1.5){                              // tube with rings
      float rg = abs(fract(sc / .022) - .5) * .022;
      body = edge + ins * (smoothstep(px * 1.2, 0., rg) * .7 + .06);
    } else if(bs < 2.5){                              // chevron scales pointing to the head
      float cv = abs(fract(sc / .024 + ad / max(r, 1e-4) * .45) - .5) * .024;
      body = edge + ins * smoothstep(px * 1.2, 0., cv) * .75;
    } else {                                          // zigzag down the back
      float tri = abs(fract(sc / .03) - .5) * 4. - 1.;
      body = edge + ins * smoothstep(px * 1.3, 0., abs(d - tri * r * .6)) * .9;
    }
    body *= step(.02, s) * smoothstep(L, L * .8, sc);
    float hd = length(vec2((s - .006) / 1.5, d)) - r * 1.25;   // the head
    float head2 = smoothstep(px * 1.3, 0., abs(hd)) * step(s, .02) + smoothstep(px, -px, hd) * .1;
    float eyes = smoothstep(.0028 + px, .0018, length(vec2(s - .004, ad - r * .55)));
    float tg = .012 + .02 * u_kick, tq = -s - .01;    // the tongue flicks out on the kick, forked at the tip
    float tng = smoothstep(px * 1.2 + .0005, .0002, abs(ad - max(0., tq - tg * .6) * .6)) * step(0., tq) * step(tq, tg) * u_kick;
    col += c * (body + head2 + eyes * 1.5) * (1. + .3 * u_kick) + pal(hS(fi * 2.2) + .5) * tng;
  }
  return col * (1. + .3 * u_drop);
}`},
// ------------------------------------------------------------------ R_LIGHTCYCLE: light cycles race across the arena, turning 90 degrees, leaving fading trails
{ name: 'R_LIGHTCYCLE', style: 'graphic', energy: .6, cost: 1, prim: 1.0, sec: .6, xf: [6, 0, 1, 1, 0, 0, 0], fb: .2, zoom: 1.0, orient: true,
  flv: [.6, 1.3, 1], aff: [.6, .5, .3, .4, .6, .4, .5, .1], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float hk(float a, float b){ return fract(sin(a * 12.9898 + b * 78.233 + u_gene * 37.719) * 43758.5453); }
float Yk(float id, float k, float lane, float G, float m, float lim){
  return clamp(lane + (floor(hk(id, k) * 3.) - 1.) * G * m, -lim, lim);
}
float sdV(vec2 q, float x, float ya, float yb){ return length(vec2(q.x - x, max(0., abs(q.y - (ya + yb) * .5) - abs(yb - ya) * .5))); }
vec3 gen(vec2 p){
  float px = length(fwidth(p)), t = u_mtime, W = u_aspect * .5;
  float n = 3. + floor(hS(1.) * 5.);                 // 3..7 riders
  float dm = floor(hS(2.) * 3.);                     // 0 all left->right, 1 both ways, 2 some ride vertically
  float G = mix(.05, .085, hS(3.));                  // arena grid
  float mG = 1. + step(.6, hS(4.));                  // jog size in grid steps
  float Sx = G * (3. * mG + 1. + floor(hS(5.) * 3.));
  float TL = mix(.9, 2.6, hS(6.));                   // trail length
  float grid = step(.35, hS(7.));
  vec3 col = vec3(0.);
  if(grid > .5){                                      // the dim arena floor
    vec2 gq = abs(fract(p / G + .5) - .5) * G;
    col += pal(.6) * smoothstep(px, 0., min(gq.x, gq.y)) * (.035 + .05 * u_kick);
  }
  for(int i = 0; i < 7; i++){
    float fi = float(i); if(fi >= n) break;
    bool vert = dm > 1.5 && mod(fi, 3.) > 1.5;
    float dir = dm < .5 ? 1. : (mod(fi, 2.) < .5 ? 1. : -1.);
    vec2 q = vert ? vec2(p.y, p.x) : p;
    float HW = vert ? .5 : W, HH = vert ? W : .5;
    q.x *= dir;
    float sp = (.32 + .25 * hS(fi * 3.1)) * (1. + .3 * u_drop);
    float span = 2. * HW + TL + .5;
    float x0 = t * sp + hS(fi * 4.7) * span + u_seed * 3.;
    float cyc = floor(x0 / span);
    float H = -HW - .25 + mod(x0, span);
    if(q.x > H + .04 || q.x < H - TL - .02) continue;
    float id = fi * 17.3 + cyc * 131.7, lim = HH - G;
    float lane = clamp(floor(((hS(fi * 5.9) - .5) * 1.5 * HH) / G + .5) * G, -lim, lim);
    // head: in H-space every run is [kSx, (k+1)Sx): first the vertical jog, then the straight (compressed)
    float jH = floor(H / Sx), tau = H - jH * Sx;
    float yA = Yk(id, jH - 1., lane, G, mG, lim), yB = Yk(id, jH, lane, G, mG, lim);
    float dj = abs(yB - yA);
    vec2 hp = tau < dj ? vec2(jH * Sx, yA + sign(yB - yA) * tau) : vec2(jH * Sx + (tau - dj) * Sx / (Sx - dj), yB);
    // trail around this pixel
    float k = floor(q.x / Sx);
    float y0 = Yk(id, k - 1., lane, G, mG, lim), y1 = Yk(id, k, lane, G, mG, lim), y2 = Yk(id, k + 1., lane, G, mG, lim);
    float d = 1e3;
    if(k < jH) d = min(d, sdV(q, k * Sx, y0, y1));
    else if(k == jH) d = min(d, sdV(q, k * Sx, y0, tau < dj ? hp.y : y1));
    if(k < jH || (k == jH && tau >= dj)){
      float xe = k < jH ? (k + 1.) * Sx : hp.x;
      d = min(d, length(vec2(max(0., q.x - xe), q.y - y1)));
    }
    if(k + 1. < jH) d = min(d, sdV(q, (k + 1.) * Sx, y1, y2));
    else if(k + 1. == jH) d = min(d, sdV(q, (k + 1.) * Sx, y1, tau < dj ? hp.y : y2));
    float along = clamp((H - q.x) / TL, 0., 1.);
    vec3 c = pal(hS(fi * 2.9) + .08 * u_snare);
    float w = .0022 * (1. + .6 * u_kick);
    float tr = (smoothstep(w + px * 1.2, w, d) + .25 * smoothstep(.012, 0., d)) * pow(1. - along, 1.3) * step(q.x, H + .01);
    vec2 hd = abs(q - hp) - vec2(.011, .005);
    float hb = length(max(hd, 0.)) + min(max(hd.x, hd.y), 0.);
    float bike = smoothstep(px, -px, hb) + .00003 * (1. + 2. * u_kick) / (dot(q - hp, q - hp) + .0004);
    col += c * (tr + bike);
  }
  return col * (1. + .25 * u_drop);
}`},
// ------------------------------------------------------------------ R_SWOOSH: light-painting swooshes: bundles of hairlines sweeping through the frame on the bar
{ name: 'R_SWOOSH', style: 'psy', energy: .6, cost: 1, prim: 1.0, sec: .9, xf: [6, 1, 0, 0, 0, 1, 0], fb: .4, zoom: 1.0,
  flv: [1.2, .9, 1.1], aff: [.6, .5, .2, .4, .5, .4, .2, .6], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float px = length(fwidth(p)), W = u_aspect * .5;
  float nl = 3. + floor(hS(1.) * 5.);                // hairlines per swoosh 3..7
  float per = hS(2.) < .5 ? 4. : 8.;                 // beats per swoosh
  float ns = 3. + floor(hS(3.) * 2.);                // swooshes in flight 3..4
  float sty = floor(hS(4.) * 3.);                    // 0 solid, 1 dotted light painting, 2 fanned with bead heads
  float gap = mix(.011, .022, hS(5.));
  float hs = mix(.2, .6, hS(7.));                    // hue spread across the bundle
  float ease = mix(1.6, 2.6, hS(6.));
  float hy = step(.45, u_hype) * floor(u_beatPos);
  float Rd = sqrt(W * W + .25);
  vec3 col = vec3(0.);
  for(int i = 0; i < 4; i++){
    float fi = float(i); if(fi >= ns) break;
    float bp = u_beatPos / per + fi / ns + u_seed;
    float cyc = floor(bp), f = fract(bp);
    float h1 = hash11(cyc * 5.1 + fi * 1.7 + u_gene * 7.), h2 = hash11(cyc * 2.3 + fi * 8.1 + u_gene * 3.), h3 = hash11(cyc * 9.7 + fi * 4.9 + u_gene);
    float b = h1 * TAU, Dc = mix(1., 2.2, h2);
    vec2 C = vec2(cos(b), sin(b)) * Dc;
    float R = Dc + (h3 - .5) * .5;
    float sg = h3 < .5 ? 1. : -1.;
    float TLn = 1.3 + 1.1 * h2;
    float span = min((Rd + .35) * 2. / R, 4.6);
    float ah = -span * .5 + mix(f, 1. - pow(1. - f, ease), .55) * (span + TLn / R + .2);
    vec2 v = vec2(dot(p - C, -vec2(cos(b), sin(b))), dot(p - C, vec2(sin(b), -cos(b))));
    float rel = atan(v.y, v.x) * sg;
    float r = length(p - C);
    float fan = sty > 1.5 ? 1.8 : 1.;
    float jc = (nl - 1.) * .5;
    vec3 c0 = pal(h1 + .23 * hy);
    for(int j = 0; j < 7; j++){
      float fj = float(j); if(fj >= nl) break;
      float lag = (abs(fj - jc)) * .02;
      float aj = ah - lag;
      float along = (aj - rel) * R;
      if(along < -.02 || along > TLn) continue;
      float hh = clamp(along / TLn, 0., 1.);
      float Rj = R + (fj - jc) * gap * (1. + (fan - 1.) * hh * 2.);
      float dr = abs(r - Rj);
      float w = .004 * (1. - .6 * hh) * (1. + .6 * u_kick);
      float ln = smoothstep(w + px * 1.2, w * .4, dr) * step(0., along);
      ln += smoothstep(gap * .9, 0., dr) * step(0., along) * (.08 + .15 * u_kick) * (1. - hh);
      if(sty > .5 && sty < 1.5){
        float ds = .014, m = floor(along / ds);
        ln = smoothstep(.0028 * (1. - .6 * hh) + px, .001, length(vec2(along - (m + .5) * ds, r - Rj))) * step(0., along);
      }
      vec3 c = pal(h1 + fj / nl * hs + .23 * hy);
      col += c * ln * pow(1. - hh, 1.1) * 1.5;
      if(sty > 1.5){ float db = length(vec2(along, r - Rj)); col += c * smoothstep(.005 + px, .003, db); }
    }
    float dh = length(vec2(ah * R - rel * R, r - R));
    col += c0 * .00008 * (1. + 2.5 * u_kick) / (dh * dh + .0008);
  }
  return col * (1. + .35 * u_drop);
}`},
// ------------------------------------------------------------------ R_STREAM: a river of particles flowing through on lanes, three layers of depth
{ name: 'R_STREAM', style: 'graphic', energy: .55, cost: 1, prim: 1.0, sec: 1.0, xf: [6, 2, 1, 1, 0, 1, 0], fb: .3, zoom: 1.0,
  flv: [1, 1.1, 1], aff: [.5, .4, .3, .6, .5, .4, .3, .5], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float px = length(fwidth(p)), t = u_mtime, W = u_aspect * .5;
  float fm = floor(hS(1.) * 4.);                     // flow: 0 meandering river, 1 funnel (lanes converge), 2 slanted rain, 3 spiral drain
  float ps = floor(hS(2.) * 3.);                     // particle: 0 dots, 1 streaks, 2 chevrons
  float dens = mix(.2, .4, hS(3.)) + .2 * u_drop;
  float c0 = hS(7.), lanes = mix(.35, .65, hS(8.));
  float sg = hS(4.) < .5 ? 1. : -1.;
  float hy = step(.45, u_hype) * floor(u_beatPos);
  vec2 q; float jac = 1.;
  if(fm < .5) q = vec2(p.x * sg, p.y - .09 * sin(p.x * 2.6 + t * .25) - .04 * sin(p.x * 6.3 - t * .2));
  else if(fm < 1.5){ float sc = 1. + 1.4 * smoothstep(-W, W, p.x * sg); q = vec2(p.x * sg, p.y * sc); jac = sc; }
  else if(fm < 2.5){ q = rot(.55 * sg) * p; q.y += .04 * sin(q.x * 3. + t * .2); }
  else { float r = max(length(p), .02); float a = atan(p.y, p.x); q = vec2(-log(r) * .8, (a / TAU + log(r) * .25 * sg) * 1.6); jac = .8 / r; }
  float pq = px * jac;
  vec3 col = vec3(0.);
  for(int L = 0; L < 3; L++){
    float fl = float(L), sc = 1. + fl * .8;
    float ch = .07 / sc, cw = .26 / sc;
    if(fm > 2.5) ch = 1.6 / floor(1.6 / ch + .5);    // whole number of lanes around the drain: no seam
    float lane = floor(q.y / ch);
    if(fm > 2.5) lane = mod(lane, floor(1.6 / ch + .5));
    float spd = (.22 + .3 * hash11(lane * 1.7 + fl * 9.1 + u_gene * 3.)) * (1.2 - fl * .3);
    float ux = q.x - t * spd - hash11(lane * 3.3 + fl) * 9.;
    float ci = floor(ux / cw);
    float br = 1. - fl * .3;
    if(hash11(lane * 9.7 + fl * 2.1 + u_gene * 1.3) > lanes) continue;   // only some lanes carry a stream
    for(int nb = 0; nb < 2; nb++){
      float cell = ci + float(nb);
      float hh = hash11(cell * 7.1 + lane * 13.7 + fl * 3.3 + u_gene * 5.);
      if(hh > dens) continue;
      float h2 = hash11(cell * 3.9 + lane * 5.1 + fl * 1.1);
      float hu = (cell + .2 + .6 * h2) * cw;
      float vl = (floor(q.y / ch) + .5 + (hash11(cell * 1.3 + lane) - .5) * .4) * ch;
      float du = hu - ux, dv = q.y - vl;
      float rad = .0048 / sc * (1. + .4 * u_kick);
      float I;
      if(ps < .5) I = smoothstep(rad + pq, rad - pq, length(vec2(du, dv)));
      else if(ps < 1.5){
        float ln = cw * (.35 + .25 * u_kick);
        float dd = length(vec2(du - clamp(du, 0., ln), dv));
        I = smoothstep(rad * .6 + pq, rad * .2, dd) * (1. - clamp(du / ln, 0., 1.));
        I += smoothstep(rad + pq, rad * .5, length(vec2(du, dv))) * .6;
      } else {
        float s2 = .016 / sc;
        float cv = abs(du - abs(dv) * 1.1 - s2 * .3);
        I = smoothstep(pq * 1.3 + .0008, 0., cv) * step(abs(dv), s2) * step(-s2 * .2, du) * step(du, s2 * 1.6);
      }
      col += pal(c0 + fract(lane * .37) * .3 + fl * .15 + h2 * .08 + .2 * hy) * I * br * (1. + .4 * u_kick);
    }
  }
  if(fm > 2.5) col *= smoothstep(.02, .12, length(p)) * smoothstep(1.4, .6, length(p));
  return col * (1. + .3 * u_drop);
}`},
// ------------------------------------------------------------------ R_JELLY: neon jellyfish drifting through, the bell pulsing on the beat, tentacles trailing
{ name: 'R_JELLY', style: 'psy', energy: .3, cost: 1, prim: .9, sec: .4, xf: [8, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0, orient: true,
  flv: [1.3, .6, .8], aff: [.3, .4, .2, .4, .3, .3, .4, 1.], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float px = length(fwidth(p)), t = u_mtime, W = u_aspect * .5;
  float n = 4. + floor(hS(1.) * 4.);                 // 4..7 jellies
  float nt = 3. + floor(hS(2.) * 5.);                // 3..7 tentacles
  float bt = floor(hS(3.) * 3.);                     // bell: 0 dome, 1 tall bell, 2 flat saucer
  float dm = floor(hS(4.) * 3.);                     // 0 rising, 1 rising on a slant, 2 swimming sideways
  float arms = step(.5, hS(5.));                     // frilly oral arms
  float dx = hS(6.) < .5 ? 1. : -1.;
  float hy = step(.45, u_hype) * floor(u_beatPos);
  vec2 q = p;
  if(dm > .5 && dm < 1.5) q = rot(.35 * dx) * p;
  if(dm > 1.5) q = vec2(p.y, p.x * dx);
  float HT = dm > 1.5 ? W : .5, HX = dm > 1.5 ? .5 : W;
  float con = exp(-u_beat * 4.) * (.5 + .5 * u_kick);
  vec3 col = vec3(0.);
  for(int i = 0; i < 7; i++){
    float fi = float(i); if(fi >= n) break;
    float sz = (.065 + .055 * hS(fi * 3.1)) * (dm > 1.5 ? .8 : 1.);
    float Lt = sz * (2.2 + 1.8 * hS(fi * 4.4));
    float span = 2. * HT + sz * 2. + Lt + .2;
    float tp = t * (.045 + .035 * hS(fi * 5.)) + hS(fi * 6.6) * span + u_seed;
    float cyc = floor(tp / span);
    float cy = -HT - sz * 1.2 + mod(tp, span);
    float cx = ((fi + .5) / n - .5) * 2. * HX * .85 + (hash11(cyc * 3. + fi + u_gene * 9.) - .5) * .12 + .03 * sin(t * .4 + fi);
    vec2 r = q - vec2(cx, cy);
    if(r.y > sz * 1.4 || r.y < -Lt - .04 || abs(r.x) > sz * 1.7) continue;
    float bw = sz * (1. - .2 * con), bh = sz * (bt < .5 ? .85 : bt < 1.5 ? 1.25 : .5) * (1. + .15 * con);
    vec3 c = pal(hS(fi * 7.) + .21 * hy);
    vec2 e = r / vec2(bw, bh);
    float er = length(e);
    float de = (er - 1.) * min(bw, bh);
    float top = step(0., r.y);
    float bell = smoothstep(px * 1.3, 0., abs(de)) * top;
    float ins = smoothstep(px, -px, de) * top;
    float ribs = smoothstep(px * 1.5 / bw * 5., 0., abs(fract(atan(e.x, e.y + .15) * 2.2 + .5) - .5) / 5.) * ins * er * .35;
    float sc = .006 * abs(sin(r.x / bw * PI * 3.)) * (1. - abs(r.x / bw));
    float rim = smoothstep(px * 1.3, 0., abs(r.y + sc)) * step(abs(r.x), bw);
    float glow = ins * (.06 + .14 * con) * (1. - er * .6) + smoothstep(.03, 0., abs(de)) * top * (.08 + .15 * con);
    float tn = 0.;
    float s = -r.y;
    if(s > 0. && s < Lt){
      float u = s / Lt;
      for(int j = 0; j < 7; j++){
        float fj = float(j); if(fj >= nt) break;
        float bx = ((fj + .5) / nt * 2. - 1.) * bw * .85;
        float xj = bx * (1. - .25 * u) + (.012 + .03 * u) * sin(s * 22. - t * 2.5 + fj * 1.3 + fi) * (1. + .5 * con);
        tn += smoothstep(px * 1.2 + .0012, 0., abs(r.x - xj)) * pow(1. - u, 1.2);
      }
      if(arms > .5 && u < .55){
        float au = u / .55;
        float ax = .012 * sin(s * 50. - t * 3. + fi) * (1. - au);
        tn += smoothstep(px * 1.3, 0., abs(abs(r.x) - .006 - abs(ax))) * (1. - au) * .9;
      }
    }
    col += c * (bell * 1.2 + ribs + rim + glow) + pal(hS(fi * 7.) + .25) * tn;
  }
  return col * (1. + .3 * u_drop);
}`},
// ------------------------------------------------------------------ R_HELIX: braided helices (DNA ladders / 3-4 strand braids) gliding through, spinning in depth
{ name: 'R_HELIX', style: 'graphic', energy: .55, cost: 1, prim: 1.0, sec: .7, xf: [6, 1, 1, 1, 0, 0, 0], fb: .25, zoom: 1.0,
  flv: [1, 1.1, 1], aff: [.5, .5, .2, .4, .5, .4, .3, .5], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float px = length(fwidth(p)), t = u_mtime, W = u_aspect * .5;
  float m = 2. + floor(hS(1.) * 3.);                 // strands 2..4
  float nh = 2. + floor(hS(2.) * 3.);                // helices 2..4
  float rung = step(.4, hS(3.));                     // ladder rungs between strands
  float env = floor(hS(4.) * 3.);                    // 0 tube, 1 spindle, 2 breathing beads
  float d1 = hS(5.) < .5 ? 1. : -1.;
  float kk = mix(13., 24., hS(6.));
  float hy = step(.45, u_hype) * floor(u_beatPos);
  vec3 col = vec3(0.);
  for(int h = 0; h < 4; h++){
    float fh = float(h); if(fh >= nh) break;
    float dir = mod(fh, 2.) < .5 ? d1 : -d1;
    vec2 q = vec2(p.x * dir, p.y);
    float L = 1.8 + 1.4 * hS(fh * 3.3);
    float sp = .1 + .1 * hS(fh * 4.4);
    float span = 2. * W + L + .4;
    float x0 = t * sp + hS(fh * 5.5) * span + u_seed * 2.;
    float cyc = floor(x0 / span);
    float head = -W - .2 + mod(x0, span);
    float s = head - q.x;
    if(s < 0. || s > L) continue;
    float yc = ((fh + .5) / nh - .5) * .75 + (hash11(cyc * 2.7 + fh + u_gene * 3.) - .5) * .3 / nh + .04 * sin(q.x * 1.6 + t * .2 + fh);
    float u = s / L;
    float e0 = smoothstep(0., .12, u) * smoothstep(1., .82, u);
    float R = (.04 + .05 * hS(fh * 6.6)) * (2.5 / (nh + .5)) * (env < .5 ? e0 : env < 1.5 ? pow(sin(PI * u), .7) : e0 * (.75 + .25 * sin(s * 9. - t * 1.5))) * (1. + .2 * u_bass);
    if(abs(q.y - yc) > R + .02) continue;
    float k = kk * (.85 + .3 * hS(fh * 7.7)), ph = k * q.x - t * (1.2 + .6 * hS(fh)) * dir;
    vec3 cb = vec3(0.);
    for(int j = 0; j < 4; j++){
      float fj = float(j); if(fj >= m) break;
      float th = ph + fj * TAU / m;
      float y = yc + R * cos(th), z = sin(th);
      float sl = R * k * sin(th);
      float dd = abs(q.y - y) * inversesqrt(1. + sl * sl);
      float dep = .5 + .5 * z;
      float w = (.0014 + .0024 * dep) * (1. + .5 * u_kick);
      cb += pal(hS(fh * 2.) + fj / m * .5 + .2 * hy) * (smoothstep(w + px * 1.2, w * .3, dd) * (.25 + .85 * dep) + smoothstep(.012, 0., dd) * .1 * dep * (1. + u_kick));
    }
    if(rung > .5){
      float rs = TAU / (m < 2.5 ? 8. : 6.);
      float ri = floor((ph + rs * .5) / rs);
      float xr = (ri * rs + t * (1.2 + .6 * hS(fh)) * dir) / k;
      float ya = yc + R * cos(ri * rs), yb = yc + R * cos(ri * rs + PI);
      float dr = length(vec2(q.x - xr, max(0., abs(q.y - (ya + yb) * .5) - abs(yb - ya) * .5)));
      float dot2 = abs(fract((q.y - yc) / .008) - .5);
      cb += pal(hS(fh * 2.) + .25) * smoothstep(px * 1.2 + .0008, 0., dr) * (.35 + .25 * step(dot2, .3));
    }
    col += cb * e0;
  }
  return col * (1. + .3 * u_drop);
}`},
// ------------------------------------------------------------------ R_FLOCK: a flock migrating across: V formation / swarm / strings, wings flapping
{ name: 'R_FLOCK', style: 'graphic', energy: .4, cost: 1, prim: .8, sec: .6, xf: [8, 0, 1, 0, 0, 0, 0], fb: .25, zoom: 1.0, orient: true,
  flv: [.9, .9, .8], aff: [.4, .4, .2, .4, .4, .2, .4, .8], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
vec3 gen(vec2 p){
  float px = length(fwidth(p)), t = u_mtime, W = u_aspect * .5;
  float n = 7. + floor(hS(1.) * 9.);                 // 7..15 birds
  float fm = floor(hS(2.) * 3.);                     // formation: 0 V, 1 loose swarm, 2 long wavy string
  float sh = floor(hS(3.) * 3.);                     // 0 chevrons, 1 gulls (bent wings), 2 paper planes with contrails
  float nf = 2. + step(.5, hS(4.));                  // 2..3 flocks (the later ones further away)
  float FL = (fm < .5 ? floor((n + 1.) * .5) * .075 : fm < 1.5 ? .95 : n * .068) * 1.3 + .07;
  float dir = hS(5.) < .5 ? 1. : -1.;
  float hy = step(.45, u_hype) * floor(u_beatPos);
  vec3 col = vec3(0.);
  for(int f = 0; f < 3; f++){
    float ff = float(f); if(ff >= nf) break;
    float sc = 1. - ff * .25;
    float sp = (.1 + .05 * hS(ff * 3. + 8.)) * sc;
    float span = 2. * W + FL * sc + .3;
    float x0 = t * sp + (hS(2.5) + ff / nf) * span + u_seed;
    float cyc = floor(x0 / span);
    vec2 lead = vec2(-W - .05 + mod(x0, span), (hash11(cyc * 4.1 + ff * 7. + u_gene * 3.) - .5) * .5 + .05 * sin(t * .3 + ff * 2.));
    vec2 q = vec2(p.x * dir, p.y) - lead;
    if(q.x > .06 || q.x < -(FL + .3) * sc || abs(q.y) > .5) continue;
    float bs = .04 * sc * (1. + .15 * u_kick);
    for(int b = 0; b < 15; b++){
      float fb = float(b); if(fb >= n) break;
      vec2 off;
      if(fm < .5){ float kq = floor((fb + 1.) * .5), sd = mod(fb, 2.) < .5 ? 1. : -1.; off = vec2(-kq * .075, sd * kq * .045); }
      else if(fm < 1.5) off = vec2(-hS(fb * 3.3 + ff) * .95, (hS(fb * 5.1 + ff) - .5) * .42) + .025 * vec2(sin(t * .7 + fb), cos(t * .9 + fb * 1.3));
      else off = vec2(-fb * .068, .05 * sin(fb * .7 + t * .8));
      off *= sc * 1.3 * (1. + .35 * u_drop);
      vec2 r = q - off;
      float rr = sh > 1.5 ? .26 : bs * 1.6;
      if(r.x > bs * 1.6 || r.x < -rr || abs(r.y) > bs * 1.6) continue;
      float fl = clamp(sin(t * 5. + fb * .9 + ff) + .7 * u_kick, -1., 1.);
      float d;
      vec2 ry = vec2(r.x, abs(r.y));
      if(sh < .5){
        d = sdSeg(vec2(r.x, r.y), vec2(.0), vec2(-bs * .55, bs * (.35 + .65 * fl)));
        d = min(d, sdSeg(r, vec2(.0), vec2(bs * .55, bs * (.35 + .65 * fl))));
      } else if(sh < 1.5){
        vec2 el = vec2(bs * .45, bs * (.25 + .25 * fl)), tp = vec2(bs, bs * (.1 + .7 * fl));
        vec2 ra = vec2(abs(r.x), r.y);
        d = min(sdSeg(ra, vec2(0.), el), sdSeg(ra, el, tp));
      } else {
        float roll = .55 + .45 * abs(fl);
        vec2 rp = vec2(r.x, ry.y / roll);
        d = min(sdSeg(rp, vec2(bs, 0.), vec2(-bs, bs * .7)), sdSeg(rp, vec2(-bs, bs * .7), vec2(-bs * .6, 0.)));
        d = min(d, sdSeg(r, vec2(bs, 0.), vec2(-bs * .6, 0.)));
        float ct = smoothstep(px * 1.2, 0., abs(r.y)) * step(r.x, -bs) * (1. - clamp(-r.x / .26, 0., 1.)) * step(.5, fract(r.x / .016));
        col += pal(hS(ff * 4.) + .5) * ct * (.5 + .5 * u_kick) * (1. - .35 * ff);
      }
      vec3 c = pal(hS(ff * 4.) + fb * .025 + .19 * hy);
      col += c * (smoothstep(.0019 + px * 1.2 + .001 * u_kick, .0004, d) * (1. + .8 * u_kick) + smoothstep(.014, 0., d) * (.06 + .35 * u_kick)) * (1. - .3 * ff);
    }
  }
  return col * (1. + .3 * u_drop);
}`},
// ------------------------------------------------------------------ R_HIGHWAY: long-exposure light trails of traffic on a road into the distance
{ name: 'R_HIGHWAY', style: 'graphic', energy: .7, cost: 1, prim: 1.0, sec: .3, xf: [8, 0, 0, 0, 0, 0, 0], fb: .15, zoom: 1.0, orient: true,
  flv: [.6, 1.2, 1.1], aff: [.7, .5, .2, .5, .5, .3, .5, .1], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float px = length(fwidth(p)), t = u_mtime, W = u_aspect * .5;
  float nl = 2. + floor(hS(1.) * 3.);                // lanes per direction 2..4
  float cv = floor(hS(2.) * 3.);                     // road: 0 straight, 1 sweeping curve, 2 winding
  float mir = step(.55, hS(3.));                     // a mirrored road overhead (a tunnel of light)
  float sty = floor(hS(4.) * 2.);                    // 0 continuous long-exposure trails, 1 separate cars (light pairs)
  float hz = mir > .5 ? 0. : .1 + .12 * hS(5.);
  float hy = step(.45, u_hype) * floor(u_beatPos);
  float y = p.y, top = 0.;
  if(mir > .5 && y > hz){ y = 2. * hz - y; top = 1.; }
  float dy = hz - y;
  vec3 col = pal(.55) * .012 / (abs(p.y - hz) * 30. + .5) * (1. + 1.2 * u_kick) * (1. - top * .5);   // the glow on the horizon
  if(dy < .003) return col;
  float z = .17 / dy;                                // camera height .17 over the road
  float ph = hS(6.) * 6.;
  float cx = cv < .5 ? 0. : cv < 1.5 ? .012 * sin(t * .05 + ph) * z * z : .35 * sin(z * .16 - t * .08 + ph) * z * .12;
  float xw = p.x * z - cx;
  float lw = .22, rw = nl * lw;
  float li = floor(xw / lw), xc = (li + .5) * lw;
  float fog = exp(-z * .085);
  float pxw = px * z;                                // a screen pixel in world units at this depth
  float vis = smoothstep(4., 12., lw / pxw);         // fade where the lanes shrink to a few pixels (horizon)
  float vc = 1.2;                                    // the camera drives forward too
  float zm = z + t * vc;
  float ed = abs(abs(xw) - rw);                      // road edges, the median, lane dashes
  float lines = smoothstep(pxw * 1.2, 0., ed) * .3 + smoothstep(pxw * 1.2, 0., abs(xw)) * .2;
  lines += step(.55, fract(zm * .6)) * smoothstep(pxw * 1.2, 0., abs(xw - li * lw)) * step(.5, abs(li)) * step(abs(li), nl - .5) * .14;
  col += pal(.62) * lines * fog * vis;
  if(abs(li + .5) < nl){
    float on = li < 0. ? 1. : -1.;                   // left lanes come at us, right lanes drive away
    float v = (2. + 1.3 * hash11(li * 3.7 + u_gene * 9.)) * (1. + .4 * u_drop);
    float zz = z + t * (vc + on * v) + hash11(li * 1.3) * 20.;
    float spc = 1.3 + 1.3 * hash11(li * 5.1 + u_gene);
    float cid = floor(zz / spc), fz = fract(zz / spc);
    float has = step(hash11(cid * 3.3 + li * 7.7 + u_gene), .72 + .25 * u_drop);
    float len = sty < .5 ? .7 : .1;
    float fwz = fwidth(zz / spc) + 1e-4;
    float seg = smoothstep(-fwz, fwz, fz) * smoothstep(len + fwz, len - fwz, fz);
    float tail = sty < .5 ? mix(.2, 1., on > 0. ? 1. - fz / len : fz / len) : 1.;
    float dx = abs(xw - xc);
    float lx = sty < .5 ? abs(dx - .02) : abs(dx - .055);
    float ww = .005 + pxw * .2;
    float core = smoothstep(ww + pxw * 1.2, ww * .2, lx);
    float halo = .16 * smoothstep(.05, 0., lx);
    vec3 c = pal((on > 0. ? .02 : .5) + .07 * hash11(cid + li * 3.) + .25 * hy);
    col += c * (core + halo) * seg * has * tail * fog * vis * (1. + .8 * u_kick) * (1. - .4 * top);
  }
  return col * (1. + .25 * u_drop);
}`},
];

NEW.forEach(g => {
  g.flv = { psy: g.flv[0], techno: g.flv[1], peak: g.flv[2] };
  if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff;
  AEIOU.GENS.push(g);
});
})();
