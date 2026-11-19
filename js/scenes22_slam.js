// aeiou visualizer - generator expansion XXII: SLAM - drop-grade patterns (names prefixed SL_)
// Made for the DROP: rated hard, they fill a real part of the screen, and every one of them HITS ON EVERY BEAT - a snap, a jump,
// a burst on the kick - instead of pulsing in place. A grid that lunges forward a tile per beat, shockwave rings born on each
// beat, a hex tunnel that snaps 1/6 turn per beat, a wall of tiles blown out by the kick, laser fans stepping per beat, slamming
// spectrum pistons, a kaleidoscope that re-folds every bar, a spiral that jumps forward, a folding checkerboard that flips its
// colours on the beat and a ring of lightning blades. Each entry is a FAMILY: u_gene picks the variant. Neon on black, colour only
// via pal(); no fwidth inside loops. Joins the pool only with ?try=new (A/B).
window.AEIOU = window.AEIOU || {};

(function(){
const NEW = [
// ------------------------------------------------------------------ SL_GRIDRUSH: a neon floor grid that LUNGES one tile toward you on every beat; the horizon flashes on the kick
{ name: 'SL_GRIDRUSH', style: 'graphic', energy: .85, cost: 1, prim: 1.0, sec: .4, xf: [8, 0, 0, 0, 0, 0, 0], fb: .25, zoom: 1.0, orient: true,
  flv: [1.0, 1.2, 1.2], aff: [.8, .7, .3, .6, .7, .3, .6, .3], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 7.31), ceil_ = step(.5, g);                         // gene: floor only / floor + ceiling
  float bs = floor(u_beatPos) + smoothstep(0., .25, fract(u_beatPos));          // one tile per beat, a quick lunge
  float hz = .04 + .02 * sin(u_mtime * .3);
  float y = hz - p.y;                                                          // below the horizon = floor
  if(ceil_ > .5) y = abs(p.y - hz);
  float d = .35 / max(y, 1e-3);                                                // depth
  vec2 w = vec2(p.x * d * 1.6, d + bs);
  vec2 gw = abs(fract(w) - .5);
  float e = .5 - max(gw.x, gw.y);                                              // distance to the nearest grid line (cell units)
  float px = fwidth(w.x) + fwidth(w.y);
  float line = 1. - smoothstep(0., px * 1.2 + .015 + .02 * u_kick * bpulse(3.), e);
  float fog = exp(-d * .12) * step(.004, y) * smoothstep(0., .6 / max(px, 1e-3) * .02, 1.);   // far away: fade (no grey mush)
  fog *= 1. - smoothstep(.15, .6, px);
  vec3 col = pal(fract(w.y * .07) + .1 * g) * line * fog * (.55 + .9 * bpulse(4.));
  col += pal(.6) * exp(-abs(p.y - hz) * 70.) * (.2 + 1.3 * u_kick * bpulse(3.));     // horizon flash on the kick
  return col;
}`},
// ------------------------------------------------------------------ SL_SHOCKRINGS: a shockwave ring is born on every beat and races out; the kick fattens it, chromatic split on the edge
{ name: 'SL_SHOCKRINGS', style: 'graphic', energy: .85, cost: 1, prim: 1.0, sec: .7, xf: [8, 0, 0, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.1, 1.1, 1.3], aff: [.8, .6, .3, .5, .7, .3, .5, .3], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 5.13);
  float sides = g < .33 ? 0. : g < .66 ? 6. : 4.;                             // gene: circles / hexagons / squares
  float a = atan(p.y, p.x), r = length(p);
  float rr = r;
  if(sides > 0.){ float s = TAU / sides; rr = r * cos(mod(a + u_beatCount * s * .5, s) - s * .5) / cos(s * .5); }
  vec3 col = vec3(0.);
  float px = fwidth(rr);
  for(int i = 0; i < 6; i++){
    float age = u_beat + float(i);                                            // ring i was born i beats ago
    float R = age * .32;
    float w = .006 + .03 * exp(-age * 1.2) * (.5 + u_kick);
    float fade = exp(-age * .55);
    float k = fract((u_beatCount - float(i)) * .37);
    for(int c = 0; c < 3; c++){
      float off = (float(c) - 1.) * .012 * fade;
      float ring = 1. - smoothstep(w, w + px * 1.5, abs(rr - R - off));
      col[c] += pal(k)[c] * ring * fade * 1.4;
    }
  }
  col += pal(.5) * exp(-r * 12.) * bpulse(5.) * .8;                            // core flash on the beat
  return col;
}`},
// ------------------------------------------------------------------ SL_HEXSNAP: a hexagonal tunnel rushing at you, every ring SNAPS 1/6 turn on the beat (alternating), lit segments march
{ name: 'SL_HEXSNAP', style: 'graphic', energy: .85, cost: 1, prim: 1.0, sec: .3, xf: [8, 0, 0, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.2, 1.1, 1.2], aff: [.8, .7, .3, .6, .7, .4, .5, .3], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 3.71);
  float N = g < .5 ? 6. : 8.;                                                  // gene: hex / octagon
  float s = TAU / N;
  float bs = floor(u_beatPos) + smoothstep(0., .2, fract(u_beatPos));
  float r0 = length(p) + 1e-4, a0 = atan(p.y, p.x);
  float z = .25 / r0 + u_mtime * .6;                                           // depth (rushing in)
  float ring = floor(z * 2.);
  float a = a0 + (mod(ring, 2.) * 2. - 1.) * bs * s;                            // each ring snaps 1/N turn per beat, alternating
  float rp = r0 * cos(mod(a, s) - s * .5) / cos(s * .5);
  float zz = .25 / rp + u_mtime * .6;
  float f = fract(zz * 2.);
  float px = fwidth(zz * 2.);
  float edge = 1. - smoothstep(0., 2. * px + .02, min(f, 1. - f));
  float seg = floor(mod(a, TAU) / s);
  float lit = step(.45, hash21(vec2(seg, ring + floor(u_beatPos))));
  float spoke = (1. - smoothstep(0., 2. * fwidth(a0) + .004, (s * .5 - abs(mod(a, s) - s * .5)) * r0)) * .8;   // the corner lines
  float fog = smoothstep(0., .25, r0);
  vec3 col = pal(fract(ring * .13) + .2 * g) * (edge * (.4 + .9 * lit * bpulse(3.)) + spoke * .35) * fog;
  return col * (.8 + .6 * u_kick * bpulse(3.));
}`},
// ------------------------------------------------------------------ SL_BLOWOUT: a wall of glowing tiles that the KICK blows outward from the centre, then they fall back in place
{ name: 'SL_BLOWOUT', style: 'graphic', energy: .8, cost: 1, prim: 1.0, sec: .5, xf: [8, 0, 0, 0, 0, 0, 0], fb: .25, zoom: 1.0,
  flv: [1.0, 1.2, 1.2], aff: [.7, .6, .3, .6, .7, .3, .6, .3], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 9.17);
  float n = g < .5 ? 9. : 14.;                                                 // gene: tile size
  float blast = (.18 + .25 * u_kick) * bpulse(2.2);
  vec2 q = p / (1. + blast * .6);                                              // the whole wall bursts outward
  vec2 c = floor(q * n) + .5, f = fract(q * n) - .5;
  float h = hash21(c + floor(u_beatCount / 4.));
  vec2 dirv = normalize(c + 1e-3);
  f -= dirv * blast * (1. + 2. * h) * n * .02;                                 // each tile flies on its own, then falls back
  f = rot((h - .5) * blast * 6.) * f;
  float sz = .36 - .1 * blast;
  vec2 d = abs(f) - sz;
  float box = length(max(d, 0.)) + min(max(d.x, d.y), 0.);
  float px = fwidth(q.x * n) * 1.5;
  float rim = 1. - smoothstep(0., px + .02, abs(box));
  float fill = (1. - smoothstep(-px, px, box)) * step(.7, h) * bpulse(3.);
  return pal(h + .15 * floor(u_beatCount / 8.)) * (rim * (.55 + .8 * bpulse(4.)) + fill * .5);
}`},
// ------------------------------------------------------------------ SL_LASERFANS: laser fans from the corners and the floor; every beat they jump to a new angle, the kick fires them white-hot
{ name: 'SL_LASERFANS', style: 'graphic', energy: .9, cost: 1, prim: 1.0, sec: .6, xf: [1, 0, 0, 0, 0, 0, 0], fb: .45, zoom: 1.0, orient: true,
  flv: [1.0, 1.3, 1.3], aff: [.9, .7, .2, .6, .8, .3, .6, .2], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 4.37);
  float nb = g < .5 ? 7. : 11.;                                                // gene: beams per fan
  vec3 col = vec3(0.);
  float px = fwidth(p.x) * 1.5;
  for(int k = 0; k < 3; k++){
    float fk = float(k);
    vec2 o = k == 0 ? vec2(-u_aspect * .5, -.5) : k == 1 ? vec2(u_aspect * .5, -.5) : vec2(0., -.55);
    float base = k == 0 ? .25 : k == 1 ? 2.9 : 1.5708;
    float jump = (hash11(floor(u_beatPos) + fk * 7.) - .5) * .9;               // a new angle on every beat
    float sweep = .25 * sin(u_mtime * .7 + fk * 2.);
    vec2 v = p - o; float ang = atan(v.y, v.x), dist = length(v);
    for(int i = 0; i < 11; i++){
      if(float(i) >= nb) break;
      float spread = (float(i) / (nb - 1.) - .5) * 1.1;
      float bang = base + spread + jump * (1. - smoothstep(0., .35, u_beat)) + sweep;
      float d = abs(sin(ang - bang)) * dist;
      float beam = exp(-d / (px + .0025)) * exp(-dist * .35);
      col += pal(fk * .33 + float(i) * .03) * beam * (.6 + 1.6 * u_kick * bpulse(3.));
    }
  }
  return col + vec3(1.) * dot(col, vec3(.33)) * .4 * u_kick * bpulse(5.);       // white-hot core on the kick
}`},
// ------------------------------------------------------------------ SL_PISTONS: mirrored spectrum pistons that SLAM up on the beat and fall slowly, caps flying above them
{ name: 'SL_PISTONS', style: 'graphic', energy: .85, cost: 1, prim: 1.0, sec: .5, xf: [8, 0, 0, 0, 0, 0, 0], fb: .2, zoom: 1.0, orient: true,
  flv: [.9, 1.3, 1.2], aff: [.7, .7, .2, .6, .8, .3, .6, .2], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 6.29);
  float N = g < .5 ? 24. : 40.;                                                // gene: number of pistons
  float x = (p.x / u_aspect + .5) * N, i = floor(x), fx = fract(x) - .5;
  float band = abs(i / N - .5) * 2.;                                           // mirrored: bass in the middle
  float e = fftAt(.02 + band * .6);
  float slam = bpulse(3.) * (.35 + .65 * u_kick);
  float h = .08 + .5 * e + .25 * slam * (1. - band * .6);
  float y = abs(p.y);                                                           // mirrored up and down
  float bar = step(abs(fx), .38) * step(y, h);
  float cap = step(abs(fx), .42) * (1. - smoothstep(0., .012, abs(y - h - .025 - .06 * slam)));
  float px = fwidth(p.y);
  float edge = step(abs(fx), .38) * (1. - smoothstep(0., px * 2., abs(y - h)));
  vec3 c = pal(band * .5 + .1 * floor(u_beatCount / 8.));
  return c * (bar * (.07 + .16 * y / max(h, 1e-3)) + edge * 1.2 + cap * (1. + slam));
}`},
// ------------------------------------------------------------------ SL_KALEIBURST: a kaleidoscope of sharp shards that RE-FOLDS on every bar (new symmetry) and turns a notch on every beat
{ name: 'SL_KALEIBURST', style: 'psy', energy: .85, cost: 1, prim: 1.0, sec: .6, xf: [1, 0, 0, 0, 0, 0, 0], fb: .4, zoom: 1.0,
  flv: [1.3, 1.0, 1.3], aff: [.8, .6, .4, .7, .7, .4, .5, .4], src: `
vec3 gen(vec2 p){
  float bar = floor(u_beatCount / 4.);
  float N = 4. + 2. * floor(hash11(bar + u_gene * 13.) * 4.);                  // 4..10 folds, a new fold every bar
  float bs = floor(u_beatPos) + smoothstep(0., .25, fract(u_beatPos));
  float r = length(p), a = atan(p.y, p.x) + bs * TAU / (N * 2.);
  float s = TAU / N; a = abs(mod(a, s) - s * .5);
  vec2 q = vec2(cos(a), sin(a)) * r;
  q *= 3. + .5 * sin(u_mtime * .4);
  q -= vec2(u_mtime * .3, 0.);
  vec2 c = floor(q), f = fract(q) - .5;
  float h = hash21(c);
  float tri = abs(f.x + f.y * (h < .5 ? 1. : -1.));                            // diagonal shards
  float px = fwidth(q.x) * 1.5;
  float line = 1. - smoothstep(0., px + .03, tri);
  float lit = step(.6, hash21(c + floor(u_beatPos)));
  vec3 col = pal(h * .6 + r * .3) * line * (.35 + 1.1 * lit * bpulse(3.));
  return col * smoothstep(.0, .08, r) * (1. + .6 * u_kick * bpulse(4.));
}`},
// ------------------------------------------------------------------ SL_SPIRALJUMP: a logarithmic spiral that JUMPS forward an arm on every beat and zoom-punches on the kick
{ name: 'SL_SPIRALJUMP', style: 'psy', energy: .8, cost: 1, prim: 1.0, sec: .7, xf: [1, 0, 0, 0, 0, 0, 0], fb: .45, zoom: 1.0,
  flv: [1.3, 1.0, 1.2], aff: [.7, .6, .5, .7, .6, .5, .4, .5], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 8.53);
  float arms = g < .33 ? 3. : g < .66 ? 5. : 8.;                               // gene: arm count
  float bs = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  p /= 1. + .15 * u_kick * bpulse(3.);                                         // zoom punch
  float r = length(p) + 1e-4, a = atan(p.y, p.x);
  float sp = (log(r) * 2.2 - a / TAU) * arms - bs - u_mtime * .15 * arms;    // arms of a log spiral; jumps one arm per beat
  float f = fract(sp);
  float px = fwidth(sp) * 1.5;
  float e = min(f, 1. - f);                                                    // distance to an arm's edge line
  float edge = 1. - smoothstep(0., px + .03, e);
  float core = exp(-abs(f - .5) * 14.) * .18;                                  // a faint glow inside each arm
  vec3 col = pal(fract(log(r) * .45 + .1 * g + .05 * floor(u_beatCount / 4.))) * (edge * (.6 + .9 * bpulse(3.)) + core);   // colour flows outward (no seam)
  return col * smoothstep(.0, .06, r) * smoothstep(1.2, .2, r * .8);
}`},
// ------------------------------------------------------------------ SL_FOLDCHECK: a checkerboard folding through 3D waves; it FLIPS its colours on every beat and the folds deepen on the kick
{ name: 'SL_FOLDCHECK', style: 'graphic', energy: .8, cost: 1, prim: 1.0, sec: .4, xf: [8, 0, 0, 0, 0, 0, 0], fb: .2, zoom: 1.0, orient: true,
  flv: [1.0, 1.2, 1.2], aff: [.7, .7, .3, .6, .7, .3, .6, .3], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 2.97);
  float n = g < .5 ? 7. : 11.;
  float fold = .12 + .18 * u_kick * bpulse(2.5);
  vec2 q = p;
  q.y += fold * sin(q.x * 4. + u_mtime * .8);                                  // folding waves
  q.x += fold * .6 * sin(q.y * 5. - u_mtime * .6);
  vec2 c = floor(q * n), f = fract(q * n);
  float chk = mod(c.x + c.y + floor(u_beatCount), 2.);                         // flips on every beat
  float shade = .5 + .5 * cos(q.x * 4. + u_mtime * .8);                        // the fold's light
  vec2 e = min(f, 1. - f);
  float px = fwidth(q.x * n) * 1.5;
  float edge = 1. - smoothstep(0., px + .02, min(e.x, e.y));
  vec3 col = pal(chk * .5 + .1 * g) * (edge * (.6 + .6 * bpulse(3.)) + chk * .12 * shade);
  return col;
}`},
// ------------------------------------------------------------------ SL_BLADES: a ring of lightning blades around the centre - a new set strikes out on every beat, jagged and white-hot on the kick
{ name: 'SL_BLADES', style: 'psy', energy: .9, cost: 1, prim: 1.0, sec: .6, xf: [1, 0, 0, 0, 0, 0, 0], fb: .5, zoom: 1.0,
  flv: [1.3, 1.1, 1.3], aff: [.9, .6, .3, .6, .8, .4, .5, .3], src: `
vec3 gen(vec2 p){
  float g = fract(u_gene * 7.77);
  float N = g < .5 ? 9. : 14.;                                                 // gene: blades
  float r = length(p), a = atan(p.y, p.x);
  float seed = floor(u_beatPos);                                               // a new set of blades every beat
  float s = TAU / N, sector = floor((a + PI) / s);
  float ac = (sector + .5) * s - PI + (hash11(sector + seed * 3.) - .5) * s * .6;
  float reach = (.25 + .4 * hash11(sector * 1.7 + seed)) * (1. - smoothstep(.0, .9, u_beat) * .4) * (.8 + .5 * u_kick);
  float jag = (noise(vec2(r * 22., sector + seed * 5.)) - .5) * .06 * (r / max(reach, .05));
  float d = abs(sin(a - ac)) * r - jag;
  float px = fwidth(a) * r + .002;
  float blade = (1. - smoothstep(0., px + .004 * (1. - r / max(reach, .05)), abs(d))) * step(r, reach) * smoothstep(.04, .08, r);
  float tip = exp(-length(p - vec2(cos(ac), sin(ac)) * reach) * 40.) * bpulse(3.);
  vec3 col = pal(hash11(sector + seed) * .7) * blade * (.7 + 1.2 * bpulse(3.)) + pal(.5) * tip;
  col += vec3(1.) * blade * .5 * u_kick * bpulse(6.);                           // white-hot on the kick
  return col;
}`},
];

NEW.forEach(g => {
  g.flv = { psy: g.flv[0], techno: g.flv[1], peak: g.flv[2] };
  if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff;
  if(/[?&]try=[^&]*\b(new|classic)\b/.test(location.search)) AEIOU.GENS.push(g);   // A/B: new patterns join the pool only with ?try=new
});
})();
