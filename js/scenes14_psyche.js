// aeiou visualizer - generator expansion XIV: PSYCHEDELIC ORGANIC (names prefixed PS_)
// Rose-curve blooms, flower-of-life lace, ink marbling, Turing growth, hypnotic vortex spirals, mycelium networks,
// DMT fold geometry, multibrot Julia blooms, sunflower phyllotaxis, Chladni sand figures.
// Every entry is a FAMILY: u_gene picks >= 3 discrete variant axes; u_seed only for continuous phase.
// Neon contour lines on black (fwidth AA), colour only through pal(); motion on u_mtime, faster changes only when u_hype is high.
// aff = SMART affinity (energy, bright, rough, dense, perc, acid, sinister, organic); flv = [psy, techno, peak].
window.AEIOU = window.AEIOU || {};

(function(){
const NEW = [
// ------------------------------------------------------------------ PS_BLOOM: nested rhodonea (rose) curves, woven petals breathing and counter-rotating
{ name: 'PS_BLOOM', style: 'psy', energy: .45, cost: 1, prim: 1.1, sec: .8, xf: [8, 1, 1, 0, 1, 1, 0], fb: .3, zoom: 1.002,
  flv: [1.4, .4, .9], aff: [.45, .55, .1, .5, .4, .3, .2, .9], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec2 rk(float i){
  if(i < .5) return vec2(5., 2.); if(i < 1.5) return vec2(7., 4.); if(i < 2.5) return vec2(4., 3.);
  if(i < 3.5) return vec2(8., 3.); if(i < 4.5) return vec2(7., 3.); if(i < 5.5) return vec2(6., 5.);
  if(i < 6.5) return vec2(9., 4.); return vec2(5., 3.);
}
vec3 gen(vec2 p){
  float t = u_mtime;
  float lay = hS(1.) < .3 ? 0. : (hS(1.) < .7 ? 1. : 2.); // 0 one big bloom, 1 three blooms, 2 five small blooms
  float nb = lay < .5 ? 1. : (lay < 1.5 ? 3. : 5.);
  float S = lay < .5 ? 9. : (lay < 1.5 ? 1.15 : .7);
  float ci = clamp(floor(p.x / S + .5), -(nb - 1.) * .5, (nb - 1.) * .5);
  vec2 q = p - vec2(ci * S, 0.);
  float Rmax = lay < .5 ? .47 : (lay < 1.5 ? .44 : .33);
  float nL = lay > 1.5 ? 2. : 2. + floor(hS(2.) * 2.);   // 2..3 nested roses
  float rmode = floor(hS(3.) * 3.);                      // 0 single line, 1 ribbon, 2 inner echoes
  float r = length(q), a = atan(q.y, q.x);
  float breathe = 1. + .05 * sin(t * .45 + ci) + .05 * u_bass + .08 * u_kick * bpulse(4.);
  float px = length(fwidth(p)) * .75;
  vec3 col = vec3(0.);
  for(int l = 0; l < 3; l++){
    float fl = float(l); if(fl >= nL) break;
    vec2 nd = rk(floor(hS(4. + fl * 1.7 + ci * 3.1) * 8.));
    float k = nd.x / nd.y;
    float R = Rmax * breathe * (1. - fl * .3);
    float ang = a + (mod(fl + ci, 2.) * 2. - 1.) * t * (.05 + .025 * fl) + hS(9. + fl) * 6.;
    float best = 0., echo = 0.;
    for(int j = 0; j < 10; j++){
      float fj = float(j), on = step(fj, 2. * nd.y - .5);
      float sg = mod(fj, 2.) < .5 ? 1. : -1., ph = k * (ang + PI * fj);
      float g = r - sg * R * cos(ph);
      float fw = px * sqrt(1. + pow(R * k * sin(ph) / max(r, 1e-3), 2.));   // analytic |grad g| (no derivatives inside loops)
      float d = rmode > .5 && rmode < 1.5 ? abs(abs(g) - .006 - .004 * u_drop) : abs(g);
      best = max(best, on * (1. - smoothstep(.5, 1.7, d / fw)));
      if(rmode > 1.5){                                   // echoes: faint inner outlines of each petal
        float e = g / (R * .09);
        echo = max(echo, on * step(g, 0.) * step(-R * .4, g) * (1. - smoothstep(.4, 1.4, abs(fract(e + .5) - .5) / (fw / (R * .09)))) * exp(g / (R * .2)));
      }
    }
    vec3 c = pal(fl * .23 + ci * .13 + r * .7 + t * .02 + hS(5.));
    col += c * (best * (.72 + .5 * u_kick * bpulse(3.)) + echo * .25);
  }
  col *= smoothstep(.0, .05, r) * (.45 + .55 * smoothstep(0., Rmax * .45, r));   // the centre knot would be one bright blob
  col += pal(.5 + ci * .13) * (1. - smoothstep(px * .6, px * 1.8, abs(r - .022 * breathe))) * .8;
  return col * (1. + .4 * u_drop) * (1. - .3 * u_calm);
}`},
// ------------------------------------------------------------------ PS_MANDALA: flower-of-life lace whose circles breathe through their sacred ratios, star polygons turning over it
{ name: 'PS_MANDALA', style: 'psy', energy: .4, cost: 1, prim: 1.1, sec: .8, xf: [8, 1, 1, 0, 1, 1, 1], fb: .3, zoom: 1.0,
  flv: [1.4, .5, .8], aff: [.4, .5, .1, .6, .4, .3, .3, .7], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float ngon(vec2 p, float r, float n){ float an = PI / n; float a = mod(atan(p.y, p.x) + an, 2. * an) - an; return length(p) * cos(a) - r * cos(an); }
vec3 gen(vec2 p){
  float t = u_mtime;
  float ext = floor(hS(1.) * 3.);                      // 0 seed of life, 1 flower of life, 2 a triptych: flower of life between two seeds of life
  float ov = floor(hS(2.) * 3.);                       // overlay: 0 none, 1 counter-turning star triangles, 2 nested breathing hexagons
  float morph = floor(hS(3.) * 3.);                    // circle radius motion: 0 breathe, 1 slow sweep through ratios, 2 steps every 2 bars
  float ci = ext > 1.5 ? clamp(floor(p.x / 1.12 + .5), -1., 1.) : 0.;
  float R = ext < .5 ? .175 : (ext < 1.5 ? .115 : (ci == 0. ? .1 : .13));
  float Mx = ext < .5 ? 1. : (ext < 1.5 ? 2. : (ci == 0. ? 2. : 1.));
  float px = length(fwidth(p));
  vec2 q = rot((ci == 0. ? 1. : -1.) * t * .025 + hS(4.) * 6.) * (p - vec2(ci * 1.12, 0.));
  float cr;
  if(morph < .5) cr = 1. + .12 * sin(t * .35);
  else if(morph < 1.5) cr = 1. + .32 * sin(t * .11);
  else { float b = u_beatPos / 8.; cr = 1. + .25 * sin(PI * .5 * (floor(b) + smoothstep(.6, 1., fract(b)))); }
  cr = clamp(cr + .06 * u_kick * bpulse(4.) + .03 * u_bass, .6, 1.4);
  float v = q.y / (.8660254 * R), u = q.x / R - .5 * v;
  vec2 f0 = floor(vec2(u, v));
  float dm = 1e9, idn = 0.;
  for(int i = -2; i <= 2; i++) for(int j = -2; j <= 2; j++){
    vec2 ij = f0 + vec2(float(i), float(j));
    float hd = (abs(ij.x) + abs(ij.y) + abs(ij.x + ij.y)) * .5;
    vec2 c = vec2(ij.x * R + ij.y * .5 * R, ij.y * .8660254 * R);
    float d = abs(length(q - c) - R * cr) + step(Mx + .5, hd) * 9.;
    if(d < dm){ dm = d; idn = hd; }
  }
  float rq = length(q), Rout = (Mx + 1.) * R;
  float lw = 1. - smoothstep(px * .5, px * 1.6, dm);
  vec3 col = pal(idn * .14 + t * .015 + hS(5.) + abs(ci) * .2) * lw * (.75 + .35 * u_kick * bpulse(3.) * step(mod(idn + floor(u_beatPos), 3.), .5) + .2 * u_mid);
  col *= 1. - smoothstep(Rout - .005, Rout + .005, rq);                                   // clipped by the outer circle
  col += pal(.6 + hS(5.)) * (1. - smoothstep(px * .5, px * 1.8, abs(rq - Rout))) + pal(.7 + hS(5.)) * (1. - smoothstep(px * .5, px * 1.6, abs(rq - Rout - .018))) * .6;
  if(ov > .5 && ov < 1.5){                                                                 // star triangles turning against each other (sri-yantra breath)
    float Ro = Rout * .5;
    for(int k = 0; k < 4; k++){
      float fk = float(k);
      vec2 s = rot((mod(fk, 2.) * 2. - 1.) * t * .07 + mod(fk, 2.) * PI) * q;
      float d = abs(ngon(s, Ro * (1. - .22 * floor(fk * .5)) * (1. + .05 * u_bass), 3.));
      col += pal(.35 + fk * .1 + hS(6.)) * (1. - smoothstep(px * .5, px * 1.7, d)) * .9;
    }
  } else if(ov > 1.5){
    for(int k = 0; k < 4; k++){
      float fk = float(k);
      vec2 s = rot((mod(fk, 2.) * 2. - 1.) * t * (.04 + .02 * fk)) * q;
      float d = abs(ngon(s, R * (.6 + fk * .75) * (1. + .08 * sin(t * .5 - fk)), 6.));
      col += pal(.45 + fk * .12 + hS(6.)) * (1. - smoothstep(px * .5, px * 1.6, d)) * .65;
    }
  }
  return col * (1. + .4 * u_drop) * (1. - .3 * u_calm);
}`},
// ------------------------------------------------------------------ PS_MARBLE: ebru ink marbling - combed feathers, pushed ink-drop stones, vortex swirls
{ name: 'PS_MARBLE', style: 'psy', energy: .35, cost: 1, prim: 1.0, sec: .9, xf: [8, 1, 1, 1, 1, 1, 1], fb: .35, zoom: 1.0,
  flv: [1.3, .5, .7], aff: [.35, .45, .2, .6, .2, .4, .3, .9], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime * .4;
  float mode = floor(hS(1.) * 3.);                     // 0 flowing ink (warped + combed), 1 ink-drop stones, 2 vortex swirls
  float dens = 5.5 + floor(hS(2.) * 3.) * 1.5;           // ink stripes per unit
  float dbl = floor(hS(3.) * 3.);                      // 0 single contour, 1 doubled contour, 2 contour + faint mid-line
  vec2 q = p + .04 * vec2(noise(p * 3. + t * .3) - .5, noise(p * 3. - t * .27 + 9.) - .5);
  float v;
  if(mode < .5){
    float f2 = 9. + floor(hS(5.) * 6.);
    for(int k = 0; k < 4; k++){                                                                     // smooth ink currents folding the stripes
      float fk = float(k), fq = 1.6 + .7 * fk + hS(6. + fk);
      q += (.16 + .04 * u_bass) / (1. + fk * .5) * vec2(sin(q.y * fq * 1.3 + t * (.5 + .1 * fk) + fk * 2.), cos(q.x * fq - t * (.4 + .12 * fk) + fk * 1.3));
    }
    float sn = sin(q.x * f2 + t * .5);
    q.y -= (.03 + .025 * u_kick * bpulse(4.)) * sn * sn * sn;                                       // a fine comb leaves feathered ripples
    v = q.y * dens;
  } else if(mode < 1.5){
    float alive = 1.; v = 0.;
    q = rot(.9 * sin(t * .2) * exp(-dot(q, q) * 1.5)) * q;                                     // a stylus swirl through the stones
    for(int i = 0; i < 9; i++){
      float fi = float(i);
      vec2 c = vec2((hS(fi * 3.3 + 1.) - .5) * u_aspect * .9 + .08 * sin(t * .3 + fi), (hS(fi * 5.1 + 2.) - .5) * .8 + .05 * cos(t * .25 + fi * 2.));
      float R = (.08 + .12 * hS(fi * 7.7)) * (1. + .07 * sin(t * .5 + fi) + .08 * u_bass);
      vec2 d = q - c; float L = length(d);
      float ins = step(L, R) * alive;
      v += ins * (L / R * 3. + fi * 5. + .001);
      alive *= 1. - step(L, R);
      q = c + d * sqrt(max(1. - R * R / max(L * L, 1e-6), 0.));                               // undo the push of this drop
    }
    v += alive * q.y * dens;
  } else {
    for(int i = 0; i < 4; i++){
      float fi = float(i);
      vec2 c = vec2((fi - 1.5) * .48 * u_aspect * .5 + .1 * sin(t * .21 + fi), .18 * sin(t * .17 + fi * 2.1));
      vec2 d = q - c;
      float s = (mod(fi, 2.) * 2. - 1.) * (2.2 + .8 * sin(t * .3 + fi) + .6 * u_kick * bpulse(4.)) * (.6 + .6 * hS(fi + 20.));
      q = c + rot(s * exp(-dot(d, d) * 14.)) * d;
    }
    v = (q.y + .25 * q.x) * dens;
  }
  float fw = max(fwidth(v), 1e-5);
  float e = abs(fract(v + .5) - .5);
  float ln = dbl > .5 && dbl < 1.5 ? 1. - smoothstep(.3, 1.3, abs(e - .06) / fw) : 1. - smoothstep(.4, 1.4, e / fw);
  float mid = dbl > 1.5 ? (1. - smoothstep(.3, 1.1, abs(e - .5) / fw)) * .25 : 0.;
  ln *= 1. - smoothstep(.25, .5, fw);                                                         // compressed ink turns to mush: fade
  vec3 col = pal(floor(v) * .11 + hS(6.) + .03 * t) * ln * (.85 + .3 * u_mid) + pal(floor(v) * .11 + .5) * mid;
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
// ------------------------------------------------------------------ PS_TURING: reaction-diffusion membranes: labyrinths, spots and quasicrystals morphing into each other
{ name: 'PS_TURING', style: 'psy', energy: .4, cost: 1, prim: 1.0, sec: .9, xf: [8, 1, 1, 1, 1, 1, 1], fb: .3, zoom: 1.0,
  flv: [1.3, .6, .8], aff: [.4, .45, .3, .7, .3, .5, .4, .9], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime * .3;
  float dm = floor(hS(1.) * 3.);                       // 0 random labyrinth, 1 ten-fold quasicrystal, 2 fourteen-fold quasicrystal
  float thm = floor(hS(2.) * 3.);                      // 0 labyrinth, 1 spots, 2 holes (all drift regionally)
  float rm = floor(hS(3.) * 3.);                       // 0 membrane, 1 double membrane, 2 membrane + glowing nuclei
  float K = (24. + hS(4.) * 10.) * (1. - .04 * u_kick * bpulse(4.));
  float n = dm < .5 ? 9. : (dm < 1.5 ? 5. : 7.);
  vec2 q = p + .06 * vec2(noise(p * 2. + t), noise(p * 2. - t + 7.)) - .03;
  float F = 0.;
  for(int i = 0; i < 9; i++){
    float fi = float(i); if(fi >= n) break;
    float an = dm < .5 ? hS(10. + fi) * TAU : fi * PI / n + t * .02;
    vec2 k = vec2(cos(an), sin(an)) * K * (dm < .5 ? .85 + .3 * hS(20. + fi) : 1.);
    F += cos(dot(k, q) + t * (hS(30. + fi) - .5) * 3. + hS(40. + fi) * 6. + u_seed * 3.);
  }
  F /= sqrt(n * .5);
  float th = (thm < .5 ? 0. : (thm < 1.5 ? .75 : -.75)) + 1.1 * (fbm(p * 1.3 + vec2(t * .15, 0.)) - .5);
  float g = F - th;
  float fw = max(fwidth(g), 1e-5);
  float ln = 1. - smoothstep(.5, 1.6, abs(g) / fw);
  if(rm > .5 && rm < 1.5) ln = max(ln * .9, (1. - smoothstep(.5, 1.5, abs(g - .45 - .2 * u_drop) / fw)) * .55);
  float nuc = rm > 1.5 ? (1. - smoothstep(.5, 1.5, abs(g - 1.6) / fw)) * .6 + smoothstep(2.4, 2.9, g) * .15 : 0.;
  vec3 col = pal(.25 * F + .3 * th + hS(5.) + .02 * t) * ln * (.9 + .3 * u_bass) + pal(.6 + hS(5.)) * nuc * (1. + u_kick * bpulse(3.));
  col *= .75 + .4 * smoothstep(1.2, 0., abs(length(p) - mod(u_mtime * .25, 2.2)));      // a slow growth wave rolls outward
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
// ------------------------------------------------------------------ PS_SPIRAL: hypnotic spirals - log / archimedean / fermat, single, vortex pair or triple, optional counter-spiral moire
{ name: 'PS_SPIRAL', style: 'psy', energy: .5, cost: 1, prim: 1.1, sec: .8, xf: [8, 1, 1, 0, 1, 0, 1], fb: .3, zoom: 1.0,
  flv: [1.4, .7, 1.0], aff: [.5, .5, .1, .5, .5, .5, .4, .6], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec2 cmul(vec2 a, vec2 b){ return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
vec2 cdiv(vec2 a, vec2 b){ return vec2(a.x * b.x + a.y * b.y, a.y * b.x - a.x * b.y) / max(dot(b, b), 1e-8); }
vec3 gen(vec2 p){
  float t = u_mtime;
  float typ = floor(hS(1.) * 3.);                      // 0 logarithmic, 1 archimedean, 2 fermat
  float lay = floor(hS(2.) * 3.);                      // 0 single centre, 1 vortex pair, 2 three vortices
  float moire = step(.5, hS(3.));                      // counter-turning second spiral family
  float arms = 1. + floor(hS(4.) * 4.);
  vec2 Z = p;
  if(lay > .5 && lay < 1.5){ vec2 c = vec2(.6 + .08 * sin(t * .13), .05 * sin(t * .17)); Z = cdiv(p - c, p + c); typ = 0.; }
  else if(lay > 1.5){
    vec2 c1 = vec2(-.85, -.08) + .06 * vec2(sin(t * .2), cos(t * .23)), c2 = vec2(0., .1), c3 = vec2(.85, -.1) + .06 * vec2(cos(t * .19), sin(t * .21));
    Z = cmul(cmul(p - c1, p - c2), p - c3) * 3.; typ = 0.;
  }
  float r = length(Z), a = atan(Z.y, Z.x), a2 = atan(-Z.y, -Z.x) + PI;
  float s = typ < .5 ? log(max(r, 1e-6)) * (lay > .5 ? 2. : 3.2) : (typ < 1.5 ? length(p) * 9. : sqrt(length(p)) * 9.);
  float flow = t * (.35 + .25 * u_build) + u_seed * 4.;
  float v = arms * a / TAU + s - flow, vb = arms * a2 / TAU + s - flow;
  float fw = max(min(fwidth(v), fwidth(vb)), 1e-5);
  float e = abs(fract(v + .5) - .5);
  float w = .7 + .5 * u_kick * bpulse(3.);
  float dens = 1. - smoothstep(.12, .35, fw);
  float ln = (1. - smoothstep(w - .5, w + .9, e / fw)) * dens;
  float pulse = .7 + .6 * pow(.5 + .5 * sin(s * 1.3 - t * 1.6), 6.) * (.5 + u_kick);       // light running down the arms
  vec3 col = pal(s * .06 + hS(6.) + .02 * t) * ln * pulse;
  if(moire > .5){
    float arms2 = arms + 1. + floor(hS(7.) * 3.);
    float u = arms2 * a / TAU - s * .9 + flow * .7, ub = arms2 * a2 / TAU - s * .9 + flow * .7;
    float fu = max(min(fwidth(u), fwidth(ub)), 1e-5);
    float lu = (1. - smoothstep(.2, 1.3, abs(fract(u + .5) - .5) / fu)) * (1. - smoothstep(.12, .35, fu));
    col += pal(.5 + s * .06 + hS(6.)) * lu * .6;
    col += pal(.25 + hS(6.)) * ln * lu * .8;                                                 // the weave knots
  }
  return col * (1. + .4 * u_drop) * (1. - .3 * u_calm);
}`},
// ------------------------------------------------------------------ PS_MYCELIUM: a living cellular / fungal network: warped veins, junction nodes, nutrient pulses
{ name: 'PS_MYCELIUM', style: 'psy', energy: .35, cost: 2, prim: 1.0, sec: .7, xf: [8, 1, 1, 1, 1, 1, 1], fb: .35, zoom: 1.0,
  flv: [1.3, .6, .7], aff: [.35, .4, .3, .7, .3, .3, .6, 1.], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec2 cpt(vec2 c, float t){ vec2 o = hash22(c + floor(u_gene * 97.) * 1.37); return .5 + .38 * sin(t * (.5 + o.yx) + TAU * o); }
vec3 gen(vec2 p){
  float t = u_mtime * .25;
  float sc = 3. + floor(hS(1.) * 3.);           // cell density
  float rm = floor(hS(2.) * 3.);                       // 0 veins, 1 double-walled membranes, 2 veins + fine hyphae
  float pm = floor(hS(3.) * 3.);                       // pulses: 0 rings from the centre, 1 flow along the network, 2 cells light up in turn
  vec2 w = vec2(fbm(p * 1.8 + t * .3), fbm(p * 1.8 + vec2(5.2, 1.3) - t * .25)) - .5;
  vec2 q = p * sc + w * (1.4 + .5 * u_bass);
  vec2 ip = floor(q), fp = fract(q);
  vec2 mr = vec2(0.), mg = vec2(0.); float md = 8.;
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 g = vec2(float(i), float(j)), r = g + cpt(ip + g, t) - fp;
    float d = dot(r, r); if(d < md){ md = d; mr = r; mg = g; }
  }
  float e1 = 8., e2 = 8.;
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 g = mg + vec2(float(i), float(j)), r = g + cpt(ip + g, t) - fp;
    vec2 dd = r - mr;
    if(dot(dd, dd) > 1e-5){
      float e = dot(.5 * (mr + r), normalize(dd));
      if(e < e1){ e2 = e1; e1 = e; } else if(e < e2) e2 = e;
    }
  }
  float pq = length(fwidth(q));
  vec2 cid = ip + mg;
  float thick = .35 + .6 * noise(q * 2.3 + 4.);
  float d = rm > .5 && rm < 1.5 ? abs(e1 - .07) : e1;
  float vein = 1. - smoothstep(pq * thick * .5, pq * (thick * .5 + .8), d);
  float node = smoothstep(.1, 0., e2) * smoothstep(.06, 0., e1);
  float h = noise(q * 2.7 + 11.) - .5, fh = max(fwidth(h), 1e-5);
  float hy = step(1.5, rm) * (1. - smoothstep(.3, 1.2, abs(h) / fh)) * smoothstep(.06, .25, e1) * .3;
  float pulse;
  if(pm < .5) pulse = pow(.5 + .5 * sin(length(p) * 12. - u_mtime * 1.5), 6.);
  else if(pm < 1.5) pulse = pow(.5 + .5 * sin(q.x * .9 + q.y * 1.3 - u_mtime * 1.2 + hash21(cid) * 2.), 8.);
  else { float rate = mix(1. / 8., .5, step(.45, u_hype)); float k = u_beatPos * rate; pulse = smoothstep(.75, 1., hash21(cid + floor(k))) * (.5 + .5 * cos(fract(k) * TAU)); }
  vec3 c = pal(hash21(cid) * .25 + w.x * .8 + hS(4.) + .02 * u_mtime);
  vec3 col = c * vein * (.35 + 1. * pulse + .3 * u_kick * bpulse(3.)) + pal(.55 + hS(4.)) * node * (.5 + .9 * u_kick * bpulse(3.) + .5 * pulse) + c * hy;
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
// ------------------------------------------------------------------ PS_DMT: hyperspace fold geometry - kaleidoscopic IFS with orbit-trap lines, jewel-like and endlessly re-folding
{ name: 'PS_DMT', style: 'psy', energy: .6, cost: 1, prim: 1.1, sec: .7, xf: [8, 0, 1, 0, 1, 1, 1], fb: .3, zoom: 1.003,
  flv: [1.5, .6, 1.1], aff: [.6, .55, .3, .8, .4, .6, .5, .6], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime * .2;
  float N = 6. + 2. * floor(hS(1.) * 3.);              // 6 / 8 / 10-fold
  float trap = floor(hS(2.) * 3.);                     // 0 rings, 1 crosses, 2 diamonds
  float it = 4. + floor(hS(3.) * 2.);                  // fold depth
  float px = length(fwidth(p));
  float br = 1. + .04 * sin(t * 2.) - .05 * u_kick * bpulse(4.);
  float r = length(p) * br, a = atan(p.y, p.x);
  float sa = TAU / N; a = mod(a + t * .25, sa); a = abs(a - sa * .5);
  vec2 q = r * vec2(cos(a), sin(a)) * 1.8;
  vec2 off = vec2(.42 + .12 * hS(4.), .2 + .12 * hS(5.)) + .06 * vec2(sin(t * .7), cos(t * .53));
  float sw = step(.45, u_hype), bp = floor(u_beatPos);
  float ang0 = .45 + .4 * hS(6.) + .15 * sin(t * .9) + sw * .25 * (floor(bp * .5) + smoothstep(.0, .3, fract(u_beatPos * .5)));
  float sc = 1.8;
  vec3 col = vec3(0.);
  for(int i = 0; i < 5; i++){
    float fi = float(i); if(fi >= it) break;
    q = abs(q) - off;
    q = rot(ang0 + fi * .17) * q;
    q *= 1.5; sc *= 1.5;
    float d;
    if(trap < .5) d = abs(length(q) - .45);
    else if(trap < 1.5) d = max(min(abs(q.x), abs(q.y)), length(q) - .7);
    else d = abs(abs(q.x) + abs(q.y) - .5) * .7071;
    d /= sc;
    float l = 1. - smoothstep(px * .4, px * 1.5, d);
    col += pal(fi * .13 + length(q) * .05 + hS(7.) + .02 * u_mtime) * l * pow(.78, fi) * (1. + .5 * u_kick * bpulse(3.) * step(mod(fi + bp, 3.), .5));
  }
  col *= smoothstep(.9, .45, r) * .75 + .25;            // a glowing mandala that dissolves into black at the wall ends
  col *= smoothstep(1.8, .6, length(p)) * .85;
  return col * (1. + .4 * u_drop) * (1. - .3 * u_calm);
}`},
// ------------------------------------------------------------------ PS_JULIA: multibrot Julia blooms - equipotential ripples flowing out of an n-fold fractal flower
{ name: 'PS_JULIA', style: 'psy', energy: .45, cost: 2, prim: 1.0, sec: .7, xf: [8, 1, 1, 0, 1, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.4, .5, .9], aff: [.45, .5, .2, .7, .3, .5, .4, .8], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime * .12;
  float n = 2. + floor(hS(1.) * 4.);                   // degree 2..5: 2..5-fold flowers
  float rm = floor(hS(2.) * 3.);                       // 0 filament + ripples, 1 + Koenigs rings echoing the outline inside, 2 filament + dense ripples
  float lay = step(.55, hS(3.));                       // one bloom / three blooms
  float ci = 0.;
  vec2 q = p;
  if(lay > .5){ ci = clamp(floor(p.x / 1.15 + .5), -1., 1.); q.x -= ci * 1.15; }
  float ph = t * (1. + .15 * ci) + ci * 2.1 + hS(4.) * 6.;
  float zr = pow(.93 / n, 1. / (n - 1.)), za = ph / (n - 1.);               // c rides just inside the main bulb: always a connected flower
  vec2 c = zr * vec2(cos(za), sin(za)) - pow(zr, n) * vec2(cos(n * za), sin(n * za));
  vec2 z = rot(t * .3 + ci) * q * (lay > .5 ? 3.1 : 2.7) * (1. - .05 * u_kick * bpulse(4.) - .03 * u_bass);
  float pz = length(fwidth(p)) * (lay > .5 ? 3.1 : 2.7);
  vec2 dz = vec2(1., 0.);
  float k = 0., esc = 0.;
  for(int i = 0; i < 32; i++){
    float r2 = dot(z, z);
    if(r2 > 1e4){ esc = 1.; break; }
    float a = atan(z.y, z.x), rn1 = pow(r2, .5 * (n - 1.));
    vec2 zn1 = rn1 * vec2(cos(a * (n - 1.)), sin(a * (n - 1.)));               // z^(n-1)
    dz = n * vec2(zn1.x * dz.x - zn1.y * dz.y, zn1.x * dz.y + zn1.y * dz.x);
    z = vec2(zn1.x * z.x - zn1.y * z.y, zn1.x * z.y + zn1.y * z.x) + c;
    k += 1.;
  }
  float lz = log(max(length(z), 1.0001));
  float de = esc * .5 * lz * length(z) / max(length(dz), 1e-6) / max(pz, 1e-6);   // distance to the fractal edge in pixels
  float fil = esc * (1. - smoothstep(.5, 1.6, de)) + esc * .12 * exp(-de * .4);
  float mu = k - log(lz / log(100.)) / log(n);
  float v = mu * (rm > 1.5 ? 3. : 1.5) - u_mtime * .3;
  float fw = max(fwidth(v), 1e-5);
  float ln = (1. - smoothstep(.5, 1.5, abs(fract(v + .5) - .5) / fw)) * (1. - smoothstep(.1, .25, fw)) * esc * smoothstep(3., 8., de);
  float beat = .85 + .5 * u_kick * bpulse(3.) * step(fract(floor(v) * .25 + floor(u_beatPos) * .25), .2);
  vec3 col = pal(mu * .07 + hS(6.) + ci * .15) * ln * beat * .8 + pal(.45 + hS(6.) + ci * .15) * fil * (1. + .6 * u_kick * bpulse(3.));
  float kin = log(max(length(z - zr * vec2(cos(za), sin(za))), 1e-9)) / log(.93) * .25 - u_mtime * .25;   // Koenigs rings: the outline echoed inward
  float tf = max(fwidth(kin), 1e-5);
  col += step(.5, rm) * step(rm, 1.5) * pal(.7 + hS(6.) + ci * .15) * (1. - smoothstep(.5, 1.5, abs(fract(kin + .5) - .5) / tf)) * (1. - smoothstep(.1, .25, tf)) * (1. - esc) * .5;
  return col * (1. + .4 * u_drop) * (1. - .3 * u_calm);
}`},
// ------------------------------------------------------------------ PS_PHYLLO: sunflower phyllotaxis - golden seed spirals growing outward forever
{ name: 'PS_PHYLLO', style: 'psy', energy: .4, cost: 1, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 1, 1, 0], fb: .3, zoom: 1.0,
  flv: [1.4, .6, .8], aff: [.4, .5, .1, .7, .4, .3, .2, 1.], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime;
  float fi = floor(hS(1.) * 4.);
  vec2 m = fi < .5 ? vec2(8., 13.) : (fi < 1.5 ? vec2(13., 21.) : (fi < 2.5 ? vec2(21., 34.) : vec2(11., 18.)));
  float rm = floor(hS(2.) * 3.);                       // 0 seed rings, 1 parastichy lattice, 2 rings + spiral lines
  float shp = floor(hS(3.) * 3.);                      // seed: 0 round, 1 petal, 2 hexagonal
  if(hS(4.) < .5) m = m.yx;                            // handedness
  float r = length(p);
  float s = log(max(r, 1e-5)) - t * .08 - u_seed;
  float a = atan(p.y, p.x) + t * .015, a2 = atan(-p.y, -p.x) + PI + t * .015;
  vec2 uv = vec2(m.x * a + m.y * s, m.y * a - m.x * s) / TAU;
  vec2 ub = vec2(m.x * a2 + m.y * s, m.y * a2 - m.x * s) / TAU;
  vec2 fwv = min(fwidth(uv), fwidth(ub));
  float fw = max(max(fwv.x, fwv.y), 1e-5);
  vec2 f = fract(uv) - .5;
  vec2 er = normalize(vec2(m.y, -m.x)), et = vec2(-er.y, er.x);
  float d;
  if(shp < .5) d = length(f);
  else if(shp < 1.5) d = length(vec2(dot(f, er) * .75, dot(f, et) * 1.45));
  else { vec2 h = abs(f); d = max(h.x * .866 + h.y * .5, h.y) * 1.08; }
  float R0 = .3 + .06 * u_kick * bpulse(4.) + .03 * u_bass;
  float ring = 1. - smoothstep(.5, 1.6, abs(d - R0) / fw);
  float core = (1. - smoothstep(.4, 1.4, abs(d - R0 * .35) / fw)) * .4;
  float lat = 0.;
  if(rm > .5){ vec2 e = abs(fract(uv + .5) - .5); lat = (1. - smoothstep(.4, 1.4, e.x / fwv.x)) + (rm < 1.5 ? (1. - smoothstep(.4, 1.4, e.y / fwv.y)) * .7 : 0.); }
  float seeds = rm > .5 && rm < 1.5 ? core * 1.4 : ring + core;
  float fade = (1. - smoothstep(.12, .3, fw)) * smoothstep(1.9, .7, r);
  float ripple = .7 + .6 * pow(.5 + .5 * sin(s * 6. - t * .5), 4.);
  vec3 col = (pal(s * .18 + hS(5.)) * seeds * ripple * .85 + pal(s * .18 + .45 + hS(5.)) * lat * .5) * fade;
  return col * (1. + .4 * u_drop) * (1. - .3 * u_calm);
}`},
// ------------------------------------------------------------------ PS_CHLADNI: Chladni sand figures - nodal lines of vibrating plates morphing from mode to mode
{ name: 'PS_CHLADNI', style: 'psy', energy: .45, cost: 1, prim: 1.0, sec: .9, xf: [8, 1, 1, 0, 1, 1, 0], fb: .3, zoom: 1.0,
  flv: [1.3, .8, .9], aff: [.45, .5, .1, .6, .5, .4, .3, .7], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float plate(vec2 x, float k, float shp){
  float n = 1. + floor(hash11(k * 1.37 + u_gene * 7.1) * 5.), m = n + 1. + floor(hash11(k * 2.11 + u_gene * 3.3) * 4.);
  float sg = hash11(k * .77 + u_gene) < .5 ? 1. : -1.;
  if(shp < .5) return cos(n * PI * x.x) * cos(m * PI * x.y) + sg * cos(m * PI * x.x) * cos(n * PI * x.y);
  if(shp < 1.5){ float r = length(x), a = atan(x.y, x.x); return cos((n - 1.) * a) * cos((m * .55 + 1.) * PI * r) + sg * .5 * cos((m - 1.) * a + 1.) * cos((n * .6 + 1.) * PI * r); }
  float f = 0.;
  for(int i = 0; i < 3; i++){ float an = float(i) * TAU / 3.; vec2 e = vec2(cos(an), sin(an)); f += cos(n * PI * dot(e, x)) + sg * cos(m * PI * dot(vec2(-e.y, e.x), x) * .577); }
  return f / 3.;
}
vec3 gen(vec2 p){
  float shp = floor(hS(1.) * 3.);                      // plate: 0 square, 1 circular, 2 hexagonal
  float lay = hS(2.) < .25 ? 0. : (hS(2.) < .75 ? 1. : 2.); // 0 one plate, 1 three plates, 2 the whole wall vibrating
  float rm = floor(hS(3.) * 3.);                       // 0 nodal lines, 1 + sand contours, 2 doubled nodal lines
  float ci = 0.; vec2 x;
  if(lay < .5) x = p * 2.3;
  else if(lay < 1.5){ ci = clamp(floor(p.x / 1.15 + .5), -1., 1.); x = (p - vec2(ci * 1.15, 0.)) * 2.3; }
  else x = p * 1.4;
  float per = step(.45, u_hype) > .5 ? 4. : 16.;
  float P = u_beatPos / per + ci * .37;
  float k0 = floor(P), e = smoothstep(.7, 1., fract(P));
  float f = mix(plate(x, k0 + ci * 11., shp), plate(x, k0 + 1. + ci * 11., shp), e);
  f += .12 * u_kick * bpulse(5.) * sin(x.x * 9. + u_mtime * 3.) * sin(x.y * 9. - u_mtime * 2.);
  float fw = max(fwidth(f), 1e-5);
  float ln = rm > 1.5 ? 1. - smoothstep(.3, 1.2, abs(abs(f) - .04) / fw) : 1. - smoothstep(.4, 1.4, abs(f) / fw);
  float sand = 0.;
  if(rm > .5 && rm < 1.5) sand = (1. - smoothstep(.4, 1.3, abs(abs(f) - .4) / fw)) * (.3 + .3 * u_drop);
  float inside = 1., border = 0.;
  float px = length(fwidth(p)) * 2.3;
  if(lay < 1.5){
    float bd = shp < .5 ? max(abs(x.x), abs(x.y)) - 1. : (shp < 1.5 ? length(x) - 1. : max(abs(x.y), abs(x.x) * .866 + abs(x.y) * .5) - 1.);
    inside = 1. - smoothstep(-px, px, bd);
    border = (1. - smoothstep(px * .5, px * 1.6, abs(bd - .04))) * .5;
  } else inside = smoothstep(2.6, 1.2, abs(x.x));
  vec3 col = pal(hS(4.) + ci * .17 + .1 * k0 + length(x) * .12) * (ln + sand) * inside * (.9 + .3 * u_mid) + pal(.5 + hS(4.) + ci * .17) * border;
  return col * (1. + .5 * u_drop) * (1. - .3 * u_calm);
}`},
];

NEW.forEach(g => {
  g.flv = { psy: g.flv[0], techno: g.flv[1], peak: g.flv[2] };
  if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff;
  AEIOU.GENS.push(g);
});
})();
