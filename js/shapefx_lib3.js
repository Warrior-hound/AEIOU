// aeiou visualizer - SHAPE EFFECT LIBRARY (part 3: the SHAPE ITSELF as the protagonist)
// The outline is an object: it echoes onto the wall, extrudes into depth, clones, morphs, shatters, spins, connects to other
// shapes, leaves ghost trails, glitches, gets scanned, breathes, and hosts neon drawings.
// Options: g = motion grammar, ext = how far beyond the object it draws (x object size, 'region' = whole output, 'link' = to the
// next shape), stroke = 'inside' | 'peek' (a neon drawing from js/strokes.js hosted by the shape).
// Helpers (js/shapefx.js): sdPoly(p) signed distance to the outline, sdCopy(centre, scale, angle), neon(sd, w), silh(sd),
// everywhere(col) for colour that also lands on the wall around the object, u_samp[32] outline samples, u_vp sweet-spot foot,
// u_link (next shape: xy, valid, inset).
(function(){
const def = AEIOU.SHAPEFX_DEF;
if(!def) return;
const SZ = 'float sz = max(u_bbox.z - u_bbox.x, u_bbox.w - u_bbox.y);';

// ============================================================ ECHO: outline ripples in its own form
def('echoout', 'object', 'ALL', [.9, 1], .7, [.7, .6, .3, .4, .8, .3, .4, .4], 2, `
  vec3 c = u_c1 * neon(SD, u_bw) * .7;
  for(int k = 0; k < 4; k++){
    float age = fract(bp) + float(k);
    float s = 1. + age * (.07 + .03 * VAR);
    c += pal(float(k) * .2 + floor(bp) * .5) * neon(sdCopy(u_pole, s, 0.), u_bw * (1. + .6 * kk * step(float(k), .5))) * exp(-age * .85) * (k == 0 ? 1. + kk : .8);
  }
  return everywhere(c);`, { g: 'echo', ext: .45 });
def('droste', 'object', 'FILLS FRAME:.6', [1, .6], .6, [.6, .6, .3, .6, .4, .5, .4, .6], 2, `
  vec3 c = u_c1 * neon(SD, u_bw) * .8;
  for(int k = 0; k < 6; k++){
    float f = fract(float(k) / 6. + T * (.12 + .25 * bu));
    float s = pow(.1, f);
    c += pal(f + float(k) * .17) * neon(sdCopy(u_pole, s, f * .7 * DIR), u_bw * max(s * 1.4, .45)) * smoothstep(0., .12, f) * (1.1 - f * .6);
  }
  return c * (.8 + .5 * kk);`, { g: 'echo', moment: 'build any' });
def('echobreath', 'object', 'ALL', [1, .6], .25, [.25, .6, .1, .3, .3, .3, .3, .7], 2, `
  float b_ = .5 - .5 * cos(bp / 8. * TAU);
  vec3 c = u_c1 * neon(SD, u_bw) * (.4 + .5 * b_);
  for(int k = 1; k < 4; k++){ float fk = float(k);
    c += pal(fk * .25) * neon(sdCopy(u_pole, 1. + fk * .12 * b_, 0.), u_bw * .8) * (.5 - fk * .1) * b_;
    c += pal(fk * .25 + .5) * neon(sdCopy(u_pole, 1. - fk * .16 * b_, 0.), u_bw * .8) * (.5 - fk * .1) * b_; }
  return everywhere(c);`, { g: 'echo', ext: .5, gath: 1 });

// ============================================================ EXTRUDE: depth from the sweet spot
def('corridor', 'object', 'FILLS FRAME:.7', [.9, .9], .6, [.6, .5, .3, .5, .5, .3, .5, .2], 2, `
  vec2 pv = u_pole + (u_pole - u_vp) * .3;
  float sfar = .28;
  vec3 c = vec3(0.);
  for(int k = 0; k < 7; k++){
    float z = fract(float(k) / 7. - T * (.12 + .3 * bu) * DIR);
    float s = mix(1., sfar, z);
    vec2 cen = mix(u_pole, pv, (1. - s) / (1. - sfar));
    c += pal(z * .6) * neon(sdCopy(cen, s, 0.), u_bw * mix(1., .45, z)) * (1. - z * .8) * (.6 + .6 * kk);
  }
  for(int i = 0; i < 48; i++){
    if(i >= u_n) break;
    vec2 v = u_pts[i], vf = pv + (v - u_pole) * sfar;
    c += u_c2 * (1. - smoothstep(u_bw * .3, u_bw * .3 + 1., sdSeg(P, v, vf))) * .55;
  }
  c += u_c2 * silh(sdCopy(pv, sfar, 0.)) * (.1 + .25 * bb);
  return c;`, { g: 'depth', kinds: 'window pane door' });
def('popout', 'object', 'ALL', [.7, 1], .7, [.7, .6, .4, .4, .7, .2, .4, .1], 2, `
  float z = .5 + .5 * sin(bp * .125 * PI) ;
  z = z * .7 + .3 * exp(-bt * 5.) * kk;
  vec2 dir_ = (u_pole - u_vp) * .12 * z;
  float sF = 1. + .16 * z;
  vec2 cf = u_pole + dir_;
  vec3 c = u_c2 * neon(SD, u_bw * .7) * .6;
  float front = sdCopy(cf, sF, 0.);
  c += u_c1 * neon(front, u_bw * 1.1) * 1.1 + u_c1 * silh(front) * .08;
  for(int i = 0; i < 48; i++){
    if(i >= u_n) break;
    vec2 v = u_pts[i], vf = cf + (v - u_pole) * sF;
    c += mix(u_c2, u_ca, .3) * (1. - smoothstep(u_bw * .35, u_bw * .35 + 1., sdSeg(P, v, vf))) * .8;
  }
  return everywhere(c);`, { g: 'depth', ext: .35 });

// ============================================================ CLONES: silhouettes spawn, orbit, tile, flock
def('cloneorbit', 'object', 'ALL', [1, .8], .55, [.55, .6, .3, .5, .5, .4, .3, .6], 2, SZ + `
  vec3 c = u_c1 * neon(SD, u_bw) * .7;
  float n = 3. + floor(VAR * 3.);
  for(int k = 0; k < 6; k++){
    if(float(k) >= n) break;
    float a = TAU * float(k) / n + bp * .125 * PI * DIR;
    vec2 cen = u_pole + vec2(cos(a), sin(a)) * sz * .8;
    float sd = sdCopy(cen, .34 + .06 * kk, a * .5);
    c += pal(float(k) / n) * (neon(sd, u_bw * .7) + silh(sd) * .1) * (.6 + .5 * kk);
  }
  return everywhere(c);`, { g: 'clone', ext: 1.3 });
def('clonetile', 'object', 'ALL', [.7, .9], .55, [.55, .5, .4, .8, .6, .3, .4, .3], 2, SZ + `
  float cell = sz * 1.5;
  vec2 q = P - u_pole; vec2 id = floor(q / cell + .5); vec2 l = q - id * cell;
  float s = .42 + .1 * sin(bp * .5 * PI - length(id) * 1.3);
  float sd = sdPoly(u_pole + l / s) * s;
  float wave = exp(-abs(fract(length(id) * .15 - bp * .25) - .5) * 6.);
  float on = step(.3, h21(id + floor(bp * .25))) * step(.5, length(id));
  vec3 c = pal(h21(id) * .4 + length(id) * .05) * neon(sd, u_bw * .6) * on * (.2 + .9 * wave) + u_c1 * neon(SD, u_bw);
  return everywhere(c * .85);`, { g: 'clone', ext: 'region', flood: 1 });
def('clonefly', 'object', 'ALL', [.8, 1], .75, [.75, .6, .4, .5, .8, .3, .4, .3], 2, SZ + `
  vec3 c = u_c1 * neon(SD, u_bw) * .6;
  for(int k = 0; k < 4; k++){
    float b = floor(bp) - float(k), age = bp - b;
    vec2 dir_ = normalize(h22(vec2(b, SEED * 9.)) - .5 + 1e-3);
    vec2 cen = u_pole + dir_ * age * sz * .55;
    float sd = sdCopy(cen, .7 - age * .1, age * (h11(b) - .5) * 1.4);
    c += pal(h11(b)) * neon(sd, u_bw * .8) * exp(-age * .7) * (k == 0 ? 1. + kk : 1.);
  }
  return everywhere(c);`, { g: 'clone', ext: 'region', flood: 1 });
def('cloneflock', 'object', 'ALL', [1, .6], .5, [.5, .6, .3, .6, .4, .4, .3, .8], 2, SZ + `
  vec3 c = u_c1 * neon(SD, u_bw) * .5;
  for(int k = 0; k < 7; k++){
    float fk = float(k), t = T * (.25 + .05 * fk);
    vec2 cen = u_pole + vec2(n1(t + fk * 3.1) - .5, n1(t * 1.1 + fk * 5.3 + 9.) - .5) * sz * 2.6;
    vec2 vel = vec2(n1(t + .05 + fk * 3.1) - n1(t + fk * 3.1), n1(t * 1.1 + .055 + fk * 5.3 + 9.) - n1(t * 1.1 + fk * 5.3 + 9.));
    float sd = sdCopy(cen, .2, atan(vel.y, vel.x));
    c += pal(fk / 7.) * (neon(sd, u_bw * .6) + silh(sd) * .2) * (.7 + .5 * hh);
  }
  return everywhere(c);`, { g: 'clone', ext: 1.4, flood: 1 });

// ============================================================ MORPH: liquefy, become a circle / star, snap back on the beat
def('liquefy', 'object', 'ALL', [1, .6], .55, [.55, .6, .3, .6, .4, .7, .5, .9], 2, `
  float w = (fbm(P / (u_cpx * .55) + vec2(T * .6, -T * .45)) - .5) * u_cpx * (.22 + .5 * bb + .4 * ac);
  float sd = SD + w;
  float body = silh(sd);
  vec3 c = mix(u_c2, u_c1, smoothstep(-u_cpx, 0., sd)) * body * .3 + mix(u_c1, u_ca, .3) * neon(sd, u_bw * 1.1);
  return everywhere(c);`, { g: 'morph', ext: .35, route: { warp: 'acid' } });
def('morphshape', 'object', 'ALL', [.8, .9], .6, [.6, .6, .3, .4, .6, .3, .4, .5], 1, `
  float m = smoothstep(0., 1., fract(bp * .25) * 1.15);
  m = m * m * (1. - exp(-fract(bp * .25) * 30.) * 0.);
  vec2 q = P - u_pole; float r = length(q), a = atan(q.y, q.x) + T * .2 * DIR;
  float rad = u_inset * 1.1;
  float tsd = VAR < .33 ? r - rad : VAR < .66 ? r - rad * (1. + .4 * cos(5. * a)) * .9 : max(abs(q.x), abs(q.y)) * .9 + min(abs(q.x), abs(q.y)) * .45 - rad;
  float sd = mix(SD, tsd, m);
  vec3 c = u_c1 * silh(sd) * (.12 + .2 * m) + mix(u_c1, u_c2, m) * neon(sd, u_bw * (1. + .5 * kk));
  c += u_ca * neon(SD, u_bw * .5) * .35 * m;
  return everywhere(c);`, { g: 'morph', ext: .45 });
def('melt', 'object', 'ALL', [1, .5], .45, [.45, .5, .4, .6, .3, .5, .6, .9], 2, `
  float drip = max(0., u_bbox.w - P.y) / max(u_bbox.w - u_bbox.y, 1.);
  float col_ = floor(P.x / (u_bw * 7.));
  float run = (.2 + .8 * h11(col_ + SEED)) * (.5 + .5 * sin(T * .7 + h11(col_) * 6.)) * u_cpx * .7 * (.4 + bb);
  float sd = min(SD, sdPoly(P + vec2(0., run * smoothstep(0., .3, drip))) + 0.);
  vec3 c = mix(u_c2, u_c1, drip) * silh(sd) * .35 + u_c1 * neon(sd, u_bw);
  return everywhere(c);`, { g: 'morph', ext: .6 });

// ============================================================ SHATTER / ASSEMBLE
def('shatterout', 'object', 'ALL', [.7, 1], .9, [.9, .6, .8, .5, .8, .3, .6, .2], 3, SZ + `
  float age = mod(bp - u_t0, 8.);
  float e = (1. - exp(-age * 6.)) * exp(-age * .55);
  vec3 c = vec3(0.);
  for(int i = 0; i < 32; i++){
    vec2 a = u_samp[i], b = u_samp[(i + 1) % 32], mid = (a + b) * .5;
    vec2 dir_ = normalize(mid - u_pole + 1e-3);
    float rnd = h11(float(i) + SEED * 7.);
    vec2 off = dir_ * e * sz * (.25 + .55 * rnd) + vec2(0., -1.) * e * e * sz * .25;
    vec2 q = rot(-e * (rnd - .5) * 5.) * (P - mid - off) + mid;
    float d = sdSeg(q, a, b);
    c += pal(rnd * .6) * ((1. - smoothstep(u_bw * .5, u_bw * .5 + 1.2, d)) * 1.2 + exp(-d / (u_bw * 2.5)) * .25);
  }
  return everywhere(c * (1. + 1.2 * exp(-age * 3.)));`, { g: 'shatter', ext: .9, moment: 'drop any' });
def('assemble', 'object', 'ALL', [.9, .9], .6, [.6, .6, .3, .5, .6, .3, .4, .5], 2, SZ + `
  float ph = mod(bp - u_t0, 16.);
  float f = clamp(ph / 6., 0., 1.); f = 1. - pow(1. - f, 3.);
  vec3 c = vec3(0.);
  for(int i = 0; i < 32; i++){
    vec2 st0 = u_pole + (h22(vec2(float(i), SEED * 13. + floor((bp - u_t0) / 16.))) - .5) * sz * 3.2;
    vec2 p = mix(st0, u_samp[i], f);
    float d = length(P - p);
    c += pal(float(i) / 32.) * (exp(-d * d / (u_bw * u_bw * 3.)) * 1.6 + exp(-d / (u_bw * 4.)) * .12);
  }
  c += u_c1 * neon(SD, u_bw) * smoothstep(.9, 1., f) * (.6 + .7 * kk);
  return everywhere(c);`, { g: 'shatter', ext: 1.2, flood: 1 });

// ============================================================ SPIN: the outline rotates in 3D around its own axis
def('coinflip', 'object', 'ALL', [.7, 1], .65, [.65, .6, .3, .3, .8, .2, .4, .2], 1, `
  float fl_ = smoothstep(0., .3, fract(bp * .25) * 4.);
  float th = (floor(bp * .25) + min(fl_, 1.)) * PI;
  float cs = cos(th), sn_ = sin(th);
  vec2 q = P - u_pole;
  float sx = max(abs(cs), .03);
  float persp = 1. + .3 * sn_ * q.x / max(u_cpx * 2., 1.);
  float sd = sdPoly(u_pole + vec2(q.x / sx, q.y * persp)) * min(sx, 1.);
  vec3 face = cs > 0. ? u_c1 : u_c2;
  vec3 c = face * silh(sd) * (.1 + .25 * abs(cs)) + mix(face, u_ca, .25) * neon(sd, u_bw);
  return everywhere(c);`, { g: 'spin', ext: .2 });
def('tumble', 'object', 'ALL', [1, .7], .55, [.55, .6, .3, .4, .5, .4, .4, .5], 1, `
  float a = T * .5 * DIR, b = T * .8;
  vec2 q = rot(a) * (P - u_pole);
  float cy = max(abs(cos(b)), .05);
  q.y /= cy;
  float sd = sdPoly(u_pole + q) * min(cy, 1.);
  vec3 c = mix(u_c1, u_c2, step(0., cos(b))) * silh(sd) * .2 + pal(T * .05) * neon(sd, u_bw * (1. + .4 * kk));
  c += u_ca * neon(SD, u_bw * .5) * .25;
  return everywhere(c);`, { g: 'spin', ext: .35 });

// ============================================================ CONNECT: energy bridges between shapes
def('linkbolt', 'object', 'ALL', [.6, 1], .8, [.8, .5, .8, .5, .7, .3, .7, .2], 2, `
  vec3 c = u_c1 * neon(SD, u_bw) * .5;
  if(u_link.z > .5){
    vec2 a = u_pole, b = u_link.xy, ab = b - a; float L = max(length(ab), 1.); vec2 dir_ = ab / L, nrm = vec2(-dir_.y, dir_.x);
    float t = dot(P - a, dir_) / L;
    float k = floor(u_hitc) * 1.7 + floor(bp * 2.);
    float j = ((fbm(vec2(t * 5., k)) - .5) * .2 + (fbm(vec2(t * 21., k * 1.3)) - .5) * .05) * L * sin(clamp(t, 0., 1.) * PI);
    float d = abs(dot(P - a, nrm) - j) + max(-t, 0.) * L + max(t - 1., 0.) * L;
    float fl_ = (.2 + 1.4 * sn + .5 * kk) * (.6 + .4 * h11(floor(T * 24.)));
    c += mix(u_c1, vec3(.9, .92, 1.), .3) * ((1. - smoothstep(u_bw * .35, u_bw * .35 + 1.2, d)) * 1.3 + exp(-d / (u_bw * 3.)) * .3) * fl_;
    c += u_ca * exp(-length(P - b) / (u_bw * 4.)) * fl_ * .5;
  }
  return everywhere(c);`, { g: 'connect', ext: 'link' });
def('linkbeam', 'object', 'ALL', [.8, 1], .65, [.65, .6, .4, .4, .7, .3, .4, .2], 2, `
  vec3 c = u_c2 * neon(SD, u_bw) * .5;
  if(u_link.z > .5){
    vec2 a = u_pole, b = u_link.xy, ab = b - a; float L = max(length(ab), 1.);
    float t = clamp(dot(P - a, ab) / (L * L), 0., 1.);
    float d = length(P - a - ab * t);
    float pk = exp(-abs(fract(t * L / (u_cpx * 1.5) - bp * DIR) - .5) * 10.);
    c += u_c1 * ((1. - smoothstep(u_bw * .25, u_bw * .25 + 1., d)) * (.5 + .9 * pk) + exp(-d / (u_bw * 2.)) * .2 * (1. + kk));
    c += u_ca * exp(-d / (u_bw * 1.2)) * pk * .6;
  }
  return everywhere(c);`, { g: 'connect', ext: 'link' });
def('linkrope', 'object', 'ALL', [1, .6], .5, [.5, .6, .2, .5, .4, .4, .3, .8], 2, `
  vec3 c = u_c1 * neon(SD, u_bw) * .5;
  if(u_link.z > .5){
    vec2 a = u_pole, b = u_link.xy, ab = b - a; float L = max(length(ab), 1.);
    float t = clamp(dot(P - a, ab) / (L * L), 0., 1.);
    float sag = L * (.12 + .05 * sin(T * 1.3)) * (1. + .5 * bb);
    vec2 pt = a + ab * t - vec2(0., sag * 4. * t * (1. - t));
    float d = length(P - pt);
    float flow = exp(-abs(fract(t * 6. - T * .8 * DIR) - .5) * 14.);
    c += pal(t * .5) * ((1. - smoothstep(u_bw * .4, u_bw * .4 + 1., d)) * (.45 + .9 * flow) + exp(-d / (u_bw * 2.5)) * .2);
  }
  return everywhere(c);`, { g: 'connect', ext: 'link', gath: 1 });

// ============================================================ GHOST TRAILS
def('ghostjitter', 'object', 'ALL', [.6, 1], .7, [.7, .5, .7, .5, .7, .3, .6, .3], 2, `
  vec3 c = vec3(0.);
  for(int k = 0; k < 6; k++){
    float tk = T - float(k) * .045;
    vec2 off = (vec2(n1(tk * 7. + SEED * 9.), n1(tk * 7. + 31.)) - .5) * u_cpx * (.12 + .45 * kk + .35 * sn);
    c += pal(float(k) * .12) * neon(sdPoly(P - off), u_bw * .9) * (k == 0 ? 1.2 : .55 * exp(-float(k) * .4));
  }
  return everywhere(c);`, { g: 'ghost', ext: .3 });
def('ghostpulse', 'object', 'ALL', [.9, .9], .6, [.6, .6, .3, .4, .7, .3, .4, .5], 2, `
  vec3 c = vec3(0.);
  for(int k = 0; k < 5; k++){
    float ph = bt - float(k) * .07;
    float pul = ph < 0. ? 0. : exp(-ph * 5.);
    float s = 1. + .22 * pul * (.5 + kk);
    c += mix(u_c1, u_c2, float(k) / 5.) * neon(sdCopy(u_pole, s, 0.), u_bw * .8) * (1. - float(k) * .17);
  }
  return everywhere(c);`, { g: 'ghost', ext: .4 });

// ============================================================ GLITCH (of the silhouette itself)
def('rgbsplit', 'object', 'ALL', [.5, 1], .75, [.75, .5, .9, .5, .7, .3, .8, .1], 2, `
  float g = .3 * sn + .15 * kk + .06;
  vec2 o1 = vec2(u_cpx * .12 * g * (1. + sin(T * 13.)), 0.), o2 = vec2(0., u_cpx * .06 * g);
  float row = floor(P.y / (u_bw * 5.)), q = floor(T * 12.);
  float dx = (h11(row + q) - .5) * u_cpx * .5 * step(.78, h11(row * 3.1 + q)) * (sn + .2);
  float r = sdPoly(P + o1 + vec2(dx, 0.)), gg = sdPoly(P + vec2(dx * .5, 0.)), b = sdPoly(P - o1 + o2);
  vec3 c = u_c1 * (silh(r) * .12 + neon(r, u_bw)) + u_c2 * (silh(gg) * .12 + neon(gg, u_bw)) + u_ca * (silh(b) * .1 + neon(b, u_bw)) * .8;
  return everywhere(c * .85);`, { g: 'glitch', ext: .25 });
def('tearrows', 'object', 'ALL', [.4, 1], .8, [.8, .5, .9, .6, .8, .3, .8, 0], 2, `
  float band = floor(P.y / (u_bw * (3. + 6. * h11(floor(bp * 4.)))));
  float q = floor(bp * 4.);
  float dx = (h11(band * 1.7 + q) - .5) * u_cpx * 1.2 * step(.55, h11(band + q * 3.)) * (.3 + sn + kk * .5);
  float sd = sdPoly(P + vec2(dx, 0.));
  float scan = .6 + .4 * step(.5, fract(P.y / (u_bw * 2.)));
  vec3 c = mix(u_c1, u_c2, h11(band)) * (silh(sd) * .3 * scan + neon(sd, u_bw));
  return everywhere(c);`, { g: 'glitch', ext: .45 });
def('pixelsort', 'object', 'ALL', [.5, 1], .7, [.7, .5, .8, .6, .6, .3, .7, .2], 2, SZ + `
  float colm = floor(P.x / (u_bw * 2.5));
  float L = h11(colm + floor(bp)) * sz * .9 * (.25 + sn + .5 * kk);
  float s = 0.;
  for(int k = 1; k <= 4; k++){ float f = float(k) / 4.; s = max(s, silh(sdPoly(P + vec2(0., L * f))) * (1. - f * .75)); }
  vec3 c = pal(h11(colm) * .5 + P.y * .002) * s * (1. - COV) * .9 + u_c1 * neon(SD, u_bw) + u_c1 * silh(SD) * .1;
  return everywhere(c);`, { g: 'glitch', ext: .9 });

// ============================================================ SCAN: a laser plane sweeps the room and reveals contours
def('laserscan', 'object', 'ALL', [.6, 1], .55, [.55, .5, .3, .3, .6, .2, .6, 0], 2, `
  float pos = fract(bp / 16. * DIR + SEED) * u_rperim;
  float d = WS - pos; d = mod(d + u_rperim * .5, u_rperim) - u_rperim * .5;
  float lag = -d * DIR;
  float after = step(0., lag) * exp(-lag * 1.3);
  float plane = exp(-abs(d) * 90.) * 1.3;
  float iso = INS * (1. - smoothstep(.06, .14, abs(fract(SD / (u_bw * 7.)) - .5) * -1. + .5));
  vec3 c = u_ca * plane + pal(WS * .1) * neon(SD, u_bw) * (exp(-abs(d) * 7.) * 1.7 + after * .5) + u_c2 * iso * exp(-abs(d) * 5.) * .8;
  return everywhere(c);`, { g: 'scan', ext: .3 });
def('contourscan', 'object', 'ALL', [.9, .8], .5, [.5, .5, .3, .5, .5, .3, .5, .5], 2, `
  float v = SD / (u_cpx * .14) - bp * DIR;
  float l = 1. - smoothstep(.06, .06 + fwidth(v) * 1.2, abs(fract(v) - .5) * -1. + .5);
  float mask = exp(-abs(SD) / (u_cpx * .55));
  vec3 c = pal(floor(v) * .2) * l * mask * (.6 + .6 * kk) + u_c1 * neon(SD, u_bw) * .6;
  return everywhere(c);`, { g: 'scan', ext: .6 });

// ============================================================ BREATH / HEARTBEAT: a living organ
def('organ', 'object', 'ALL', [.9, .8], .5, [.5, .5, .3, .5, .6, .3, .5, .9], 2, `
  float f = fract(bp);
  float hb = exp(-f * 9.) + exp(-max(f - .22, 0.) * 9.) * step(.22, f) * .7;
  float s = 1. + .045 * sin(bp * .25 * PI) + .07 * hb * (.6 + .6 * kk);
  float sd = sdCopy(u_pole, s, 0.);
  float body = silh(sd);
  float dpt = clamp(-sd / (u_cpx * .6), 0., 1.);
  vec3 c = mix(u_c1, u_c2 * .25, dpt) * body * (.22 + .45 * hb) + u_ca * neon(sd, u_bw) * (.4 + .8 * hb);
  c += u_c1 * exp(-max(sd, 0.) / (u_cpx * .2)) * .25 * hb * (1. - body);
  c += u_c2 * (1. - smoothstep(0., .07, abs(fbm(C * 2.5 + 3.) - .5))) * body * .35;
  return everywhere(c);`, { g: 'pulse', ext: .3 });
def('irisdilate', 'object', 'FILLS FRAME:.4', [1, .7], .45, [.45, .6, .2, .5, .4, .4, .5, .8], 2, `
  float ps = clamp(.25 + .3 * bb + .12 * kk, .15, .7);
  float sp = sdCopy(u_pole, ps, 0.);
  float fib = vn(vec2(ANG * 9.55, R * 3. - T * .2)) * .6 + vn(vec2(ANG * 26., R * 7.)) * .4;
  vec3 c = mix(u_c1, u_c2, clamp(Q * 1.5, 0., 1.)) * (1. - silh(sp)) * (.25 + .8 * fib) * INS;
  c += u_ca * neon(sp, u_bw * 1.2) + u_c1 * neon(SD, u_bw) * .6;
  return c;`, { g: 'pulse', kinds: 'round window pane' });

// ============================================================ STUDIO PATTERN WINDOWS (used through the shape's content type, never auto-picked)
// shared world: the main director scene seen through the shape; own pattern: an independent generator rendered for this window
// 4-corner shapes sample the window's pattern through the quad HOMOGRAPHY (UV, perspective-correct on an angled wall; the pattern is
// rendered at the wall's real width/height, js/mapping.js surfAspect) - other shapes keep the flat bounding-box mapping
const WIN = `vec3 c = u_genOk > .5 ? texture(u_gen, clamp(u_quad == 1 ? UV : (P - u_bbox.xy) / max(u_bbox.zw - u_bbox.xy, vec2(1.)), 0., 1.)).rgb : texture(u_room, gl_FragCoord.xy / u_tsize).rgb;`;
def('patternwindow', 'window', 'ALL', [1, 1], .5, [.5, .5, .5, .5, .5, .5, .5, .5], 1, WIN + `
  return c;`, { g: 'window', manual: 1, window: 1 });
def('patternedge', 'window', 'ALL', [1, 1], .55, [.55, .5, .5, .5, .6, .5, .5, .5], 1, WIN + `
  float d = fract(DIR * (bp * .25 + SEED - TRX));
  float I = exp(-d * 6.) * (1.2 + .8 * kk) + .22;
  vec3 ec = mix(u_c2, u_c1, exp(-d * 5.));
  float l = 1. - smoothstep(u_bw * .8, u_bw * .8 + 1.2, E);
  GLOW += ec * I * exp(-E / (u_bw * 3.)) * .4 * (1. - COV);
  return c * (1. - l * .85) + ec * I * l;`, { g: 'window', manual: 1, window: 1 });

// ============================================================ MONSTER FACE (room-wide moment; roles assigned by the director)
// Detailed neon LINE ART on black (no flat fills): 2-3 line weights, tight glow, smooth analytic curves.
// u_mon = (mode 0 awake / 1 roar / 2 sleepy / 3 assembling, gaze x, gaze y, expression -1 curious .. +1 angry)
// u_mon2 = (ignite 0..1, roar envelope, blink 0..1, side -1 left / +1 right)
const MON = `float mode = u_mon.x, roar = u_mon2.y, ign = u_mon2.x, side = u_mon2.w; vec2 gz = u_mon.yz;
  float sleepy = step(1.5, mode) * step(mode, 2.5);`;
// line helper in any unit: d = distance, w = half width, aa = pixel size in the same unit
const LINE = `
float lw_(float d, float w, float aa){ return (1. - smoothstep(w - aa, w + aa, abs(d))) * 1.3 + exp(-abs(d) / (w * 4. + aa * 3.)) * .4; }`;
def('m_eye', 'monster', 'ALL', [1, 1], .6, [.6, .5, .5, .5, .5, .5, .7, .7], 2, MON + `
  // both eyes are drawn at the same size (the pair's smaller inscribed radius, u_tv.z = scale for this shape)
  float es = clamp(u_tv.z, .2, 1.), r0 = min(HW.x, HW.y) * es;
  vec2 c = C / r0, hw = min(HW / r0, vec2(1.3, 1.)) ;
  float aa = max(fwidth(c.x), fwidth(c.y)) * .9;
  float wH = max(.035, aa * 1.6), wM = wH * .6, wF = wH * .35;      // three line weights
  // socket ornament where the host shape is larger than the eye: concentric rings + radial filigree out to the shape edge
  float rr = length(c);
  vec3 sock = vec3(0.);
  if(es < .95){ float ring = lw_(fract(rr * 2.2 - .2) - .5, wF * 2.2, aa * 2.2) * step(1.25, rr) * INS;
    float rad_ = lw_((fract(atan(c.y, c.x) / TAU * 24.) - .5) * rr * .26, wF, aa) * step(1.3, rr) * step(fract(rr * 2.2 - .2), .5) * INS;
    sock = u_c2 * (ring * .8 + rad_ * .55) * (1. - smoothstep(.0, .25, -SD / u_cpx * 0. )); }
  float open = 1. - u_mon2.z;
  open *= mix(1., .22 + .1 * sin(bp * .125 * PI), sleepy);
  open = max(open, roar);
  float xe = c.x / hw.x, env = sqrt(max(0., 1. - xe * xe));
  float upY = open * hw.y * .92 * env, loY = -open * hw.y * .78 * env;
  float inEye = smoothstep(loY - aa, loY + aa, c.y) * (1. - smoothstep(upY - aa, upY + aa, c.y));
  float vis = step(abs(xe), 1.);
  vec3 lc = mix(u_c1, u_ca, roar);
  vec3 col = vec3(0.);
  // eyelid contours: heavy upper lid, mid lower lid, fine crease and wrinkle lines above / below
  col += lc * lw_(c.y - upY, wH, aa) * vis * 1.2;
  col += lc * lw_(c.y - loY, wM, aa) * vis;
  float crease = upY + (.16 + .1 * open) * hw.y * env;
  col += u_c2 * lw_(c.y - crease, wF, aa) * vis * .9;
  for(int k = 1; k <= 2; k++){ float fk = float(k); col += u_c2 * lw_(c.y - (loY - fk * .14 * hw.y * env), wF, aa) * vis * (.6 - fk * .15); }
  // lashes: short fine ticks along the upper lid
  float lu = fract(xe * 7. + .5) - .5;
  col += lc * (1. - smoothstep(wF - aa, wF + aa, abs(lu) * .3)) * step(upY, c.y) * step(c.y, upY + .1 * hw.y * env) * vis * step(.15, env) * .8;
  // iris: layered rings, radial fibres, slit pupil outline, highlight ring
  vec2 ic = gz * vec2(max(hw.x - .7, .1), max(hw.y - .7, .1)) * (1. - roar * .6);
  vec2 q = c - ic; float d = length(q), a = atan(q.y, q.x);
  float rI = .6 + .12 * roar;
  vec3 ir = vec3(0.);
  ir += lc * lw_(d - rI, wH, aa);
  ir += u_c2 * lw_(d - rI * .8, wM, aa) * .9;
  ir += u_c1 * lw_(d - rI * .62, wF, aa) * .8;
  float fN = 36.;
  float fib = 1. - smoothstep(.08, .16, abs(fract(a / TAU * fN) - .5) * 2. * d * 1.2 / max(rI, .01));
  float flen = .35 + .5 * h11(floor(a / TAU * fN) + 3.);
  ir += mix(u_c2, u_c1, .4) * fib * step(rI * .3, d) * step(d, rI * (.4 + .5 * flen)) * .55;
  float pw = clamp(.1 + .22 * bb - .07 * roar, .05, .4);
  vec2 pq = q / vec2(pw, .5 + .1 * roar);
  float pd = (length(pq) - 1.) * min(pw, .5);
  ir += lc * lw_(pd, wM, aa) * 1.1;
  ir += u_ca * lw_(length(q - vec2(-.2, .22)) - .06, wF, aa) * .9;
  col += ir * inEye * step(d, rI + wH * 3.) * (1. + .8 * roar);
  col = col * 1.35 + sock;
  GLOW += lc * roar * exp(-max(SD, 0.) / (u_cpx * .3)) * .35 * (1. - COV) * ign;
  return col * ign;`, { g: 'monster', manual: 1, monster: 'eye', ext: .3, helpers: LINE });
def('m_mouth', 'monster', 'ALL', [1, 1], .7, [.7, .5, .6, .5, .6, .6, .8, .7], 2, MON + `
  vec2 c = C / HW;
  float aa = max(fwidth(c.x), fwidth(c.y)) * .9;
  float wH = max(.03, aa * 1.6), wM = wH * .6, wF = wH * .35;
  float chomp = exp(-bt * 6.) * kk;
  float open = mix(clamp(.3 + .45 * bb + .7 * roar - .28 * chomp, .1, .95), .1 + .04 * sin(bp * .125 * PI), sleepy);
  vec3 lc = mix(u_c1, u_ca, roar);
  vec3 col = vec3(0.);
  float xe = abs(c.x);
  float lipU = open * (1. - .25 * xe * xe), lipL = -open * (1. - .2 * xe * xe);
  // lips: heavy inner contour, fine outer contour
  col += lc * lw_(c.y - lipU, wH, aa) * 1.1 + lc * lw_(c.y - lipL, wH, aa);
  col += u_c2 * lw_(c.y - lipU - .1, wF, aa) * .8 + u_c2 * lw_(c.y - lipL + .1, wF, aa) * .8;
  // teeth: outlined sawtooth with fangs, plus an inner contour line in every tooth
  float n = clamp(floor(HW.x / HW.y * 7.), 5., 14.);
  float u = (c.x * .5 + .5) * n, tri = 1. - abs(fract(u) - .5) * 2.;
  float fang = exp(-pow((xe - .55) / .09, 2.));
  float tl = (.18 + .32 * fang) * (.5 + .5 * open) * 2.;
  float sl = tl * n;
  float yT = lipU - tl * tri * open * 1.3, yB = lipL + tl * tri * open * .9;
  float dT = (c.y - yT) / sqrt(1. + sl * sl), dB = (c.y - yB) / sqrt(1. + sl * sl);
  float between = step(lipL - wH, c.y) * step(c.y, lipU + wH);
  vec3 tc = mix(mix(u_c1, u_ca, .45), vec3(.95), .3 * roar);
  col += tc * lw_(dT, wM, aa) * step(yT, lipU) * between;
  col += tc * lw_(dB, wM, aa) * step(lipL, yB) * between;
  col += u_c2 * lw_((c.y - (lipU - (lipU - yT) * .55)) / sqrt(1. + sl * sl * .3), wF, aa) * step(.35, tri) * between * .7;
  col += u_c2 * lw_((c.y - (lipL + (yB - lipL) * .55)) / sqrt(1. + sl * sl * .3), wF, aa) * step(.35, tri) * between * .7;
  float gap = 1. - smoothstep(.0, .06, abs(fract(u) - .5) * 2.);
  col += tc * gap * step(yT, c.y) * step(c.y, lipU) * .5 + tc * gap * step(c.y, yB) * step(lipL, c.y) * .5;
  // tongue: outline + groove (acid wobble), throat contour rings
  float ty = lipL * .45 + .1 * open * sin(c.x * 5. + T * 4. + ac * 6.) * (.4 + 1.2 * ac);
  float tw = .55 + .05 * sin(T * 2.);
  float tongue = lw_(c.y - ty, wM, aa) * (1. - smoothstep(tw - .05, tw, xe)) * step(lipL, c.y);
  col += mix(u_c1, u_c2, .5) * tongue + u_c2 * lw_(c.x - .03 * sin(T * 3.), wF, aa) * step(lipL * .8, c.y) * step(c.y, ty) * .7;
  float ring = length(vec2(c.x * .9, c.y / max(open, .05) * .6));
  col += u_c2 * lw_(fract(ring * 3. - T * .4) - .5, wF * 3., aa * 3.) * step(lipL, c.y) * step(c.y, lipU) * .25;
  GLOW += lc * roar * exp(-max(SD, 0.) / (u_cpx * .25)) * .3 * (1. - COV) * ign;
  return col * 1.3 * ign;`, { g: 'monster', manual: 1, monster: 'mouth', ext: .3, route: { warp: 'acid' }, helpers: LINE });
def('m_teeth', 'monster', 'ALL', [1, 1], .6, [.6, .5, .6, .4, .7, .3, .7, .4], 1, MON + `
  float chomp = 1. - .55 * exp(-bt * 6.) * kk;
  float n = max(6., floor(TRL / (u_bw * 14.)));
  float tri = 1. - abs(fract(TRX * n) - .5) * 2.;
  vec3 tc = mix(mix(u_c1, u_ca, .45), vec3(.95), .3 * roar);
  if(u_edge == 1){
    float y = (u_quad == 1 && u_nh < 3) ? TRS * .5 + .5 : ACR;
    float aa = fwidth(y) * 1.2 + 1e-3;
    float yt = tri * chomp * (.8 + .2 * roar);
    float l = lw_(y - yt, .05, aa) + lw_(y - yt * .55, .025, aa) * .6 * step(.3, tri);
    return tc * l * (.9 + .6 * roar) * ign;
  }
  vec2 c = C / HW; float aa = max(fwidth(c.x), fwidth(c.y)) * .9;
  float yt = .3 - tri * .6 * chomp;
  float l = lw_((c.y - yt) / sqrt(1. + pow(.6 * n, 2.) * .2), .03, aa) + lw_(c.y - (yt + .3) * .5, .015, aa) * .6;
  return tc * l * ign + u_c1 * neon(SD, u_bw * .7) * .4 * ign;`, { g: 'monster', manual: 1, monster: 'teeth', helpers: LINE });
def('m_brow', 'monster', 'ALL', [1, 1], .6, [.6, .5, .6, .4, .6, .3, .8, .5], 1, MON + `
  float ex = u_mon.w;
  float xn = C.x / HW.x;
  float inner = -side * xn;
  float aa = AAc;
  float base = HW.y * (.9 + .12 * roar) - ex * inner * HW.y * .32 + (ex < 0. && side > 0. ? HW.y * .2 : 0.) - (1. - xn * xn) * HW.y * .06 * (1. - sleepy);
  float wv = .03 * HW.y * sin(xn * 3. + T) * (1. - sleepy);
  vec3 lc = mix(u_c1, u_ca, roar), col = vec3(0.);
  float taper = 1. - .55 * abs(xn);
  float ws[3] = float[3](LW * 1.6, LW, LW * .55);
  for(int k = 0; k < 3; k++){
    float fk = float(k);
    float y = base + wv + fk * HW.y * (.11 + .03 * fk) * (1. + .2 * inner);
    col += (k == 0 ? lc : u_c2) * lw_(C.y - y, ws[k] * taper, aa) * step(abs(xn), 1.02 - fk * .12) * (1. - fk * .2);
  }
  // scale hatching between the ridge lines
  float hx = fract(xn * 9. + side * .5) - .5;
  float hat = lw_(length(vec2(hx * HW.x / 9. * 2., C.y - base - HW.y * .07)) - HW.y * .05, LW * .4, aa);
  col += u_c2 * hat * step(abs(xn), .9) * .5;
  return everywhere(col * 1.35 * ign);`, { g: 'monster', manual: 1, monster: 'brow', ext: .35, helpers: LINE });
def('m_nostril', 'monster', 'ALL', [1, 1], .5, [.5, .4, .5, .4, .6, .3, .7, .6], 1, MON + `
  vec2 c = C / min(HW.x, HW.y);
  float aa = max(fwidth(c.x), fwidth(c.y)) * .9;
  float fl = 1. + .35 * exp(-bt * 5.) * kk + .5 * roar;
  vec3 col = vec3(0.);
  for(int k = 0; k < 2; k++){
    float sx = k == 0 ? -1. : 1.;
    vec2 q = rot(.35 * sx) * (c - vec2(.38 * sx, 0.)) / vec2(.14 * fl, .3 * fl);
    float d = (length(q) - 1.) * .14 * fl;
    col += mix(u_c1, u_ca, roar) * lw_(d, max(.025, aa * 1.5), aa) + u_c2 * lw_(d + .06, max(.012, aa), aa) * .7;
    col += u_c2 * lw_((length(c - vec2(.38 * sx, .05)) - .45 * fl) * 1., max(.01, aa), aa) * step(c.y, .2) * .4;
  }
  return col * 1.3 * ign;`, { g: 'monster', manual: 1, monster: 'nostril', helpers: LINE });
def('m_mark', 'monster', 'ALL', [1, 1], .55, [.55, .4, .6, .5, .6, .3, .8, .7], 1, MON + `
  // ornamental filigree: contour hatching that follows the object, with curls, fading onto the wall
  float s = max(u_cpx * .13, 3.);
  float wob = .25 * sin(TRX * TAU * 5. + side * 2. + T * .3);
  float v = SD / s + wob;
  float aa = fwidth(v) * 1.1 + 1e-3;
  float band = step(-.5, v) * step(v, 3.5);
  float l = lw_(fract(v) - .5, .045, aa) * band * exp(-max(v, 0.) * .45);
  float curl = lw_(length(vec2(fract(TRX * 10.) - .5, v - 1.5) * vec2(2.2, 1.)) - .32, .05, aa * 2.) * step(.5, fract(TRX * 5.));
  vec3 col = u_c2 * l * .55 + u_c1 * curl * .45 * band;
  float df = length(WP - u_focus), ring = (1. - roar) * 9.;
  col += mix(u_c1, u_ca, .6) * roar * lw_(df - ring, .05, .02) * 1.4;
  return everywhere(col * (.7 + .3 * exp(-bt * 4.) * kk) * ign);`, { g: 'monster', manual: 1, monster: 'mark', ext: .3, helpers: LINE });

// ============================================================ DRAWING HOST: a neon drawing lives in / peeks out of the shape
def('drawhost', 'object', 'FILLS', [1, .8], .4, [.4, .6, .2, .4, .4, .3, .3, .8], 1, `
  float b_ = .5 - .5 * cos(bp / 8. * TAU);
  return u_c2 * (.03 + .05 * b_) * (1. - Q * .5) + u_c1 * neon(SD, u_bw * .6) * .35;`, { g: 'drawing', stroke: 'inside', kinds: 'window pane round table door' });
def('drawpeek', 'object', 'PANEL SQUARE ROUND LARGE IRREGULAR:.6', [1, .8], .45, [.45, .6, .2, .4, .4, .3, .3, .8], 1, `
  return u_c1 * neon(SD, u_bw * .8) * .6 + u_c2 * .02;`, { g: 'drawing', stroke: 'peek', ext: .6, kinds: 'window pane table door' });
})();
