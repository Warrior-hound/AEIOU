// aeiou visualizer - SHAPE EFFECT LIBRARY (part 1: core set)
// def(id, category, suits, [psy, techno], energy, profile[energy,bright,rough,dense,perc,acid,sinister,organic], cost, glsl, options)
// Variables available in every body: see js/shapefx.js PRELUDE (C UV HW R ANG Q E SD DV TRX ACR TRS TRL NSEG SEGI SEGT WP WS
// kk bb sn hh ac bu dr en bp bt T SEED VAR DIR AAc LW) and helpers (pal tube lightUp ln fl vor fbm vn specAt ...).
// Effects return the colour inside the shape (masked + anti-aliased by the engine); tube()/lightUp() add outside glow.
(function(){
const def = AEIOU.SHAPEFX_DEF;
if(!def) return;

// ============================================================ EDGE / BORDER (strips, frames, outlines)
def('comet', 'edge', 'EDGE PANEL:.35 ROUND:.4 IRREGULAR:.4', [1, 1], .55, [.6, .6, .3, .3, .6, .3, .4, .3], 1, `
  float d = fract(DIR * (bp * .25 + SEED - TRX));
  float I = exp(-d * 7.) * (1. + .8 * kk) + exp(-d * TRL / (u_bw * 3.)) * 1.3 + .03;
  return tube(mix(u_c2, u_c1, exp(-d * 5.)), I);`);
def('multicomet', 'edge', 'EDGE PANEL:.3 ROUND:.5 IRREGULAR:.4', [1, .8], .65, [.7, .6, .3, .6, .6, .3, .3, .4], 1, `
  float n = 2. + floor(VAR * 3.);
  float x = DIR * (bp * .125 + SEED - TRX) * n;
  float d = fract(x), id = floor(x);
  float I = exp(-d * 6.) * (.9 + .9 * kk) + exp(-d * TRL / (n * u_bw * 3.)) * 1.2 + .03;
  return tube(pal(id * .5 + .25), I);`);
def('segstep', 'edge', 'EDGE IRREGULAR:.5 PANEL:.3', [.5, 1], .6, [.6, .5, .5, .3, .9, .2, .5, 0], 1, `
  float lit = mod(floor(bp) + floor(SEED * 7.), NSEG);
  float on = step(abs(SEGI - lit), .5);
  float I = on * (.35 + 1.3 * pls(3.)) + .04;
  return tube(pal(lit * .5 / max(NSEG, 1.)), I);`);
def('segrandom', 'edge', 'EDGE IRREGULAR:.5', [.4, 1], .7, [.7, .5, .6, .4, .9, .2, .6, 0], 1, `
  float b = floor(bp);
  float a1 = floor(h11(b * 1.37 + SEED) * NSEG), a2 = floor(h11(b * 2.11 + SEED + 4.) * NSEG);
  float on = max(step(abs(SEGI - a1), .5), step(abs(SEGI - a2), .5) * step(.5, en));
  float I = on * (.3 + 1.4 * pls(4.)) + .03;
  return tube(on > .5 && abs(SEGI - a2) < .5 ? u_ca : u_c1, I);`);
def('neon', 'edge', 'EDGE PANEL:.4 ROUND:.6 IRREGULAR:.5 ACCENT:.8', [.8, .9], .35, [.4, .6, .3, .3, .5, .2, .4, .2], 1, `
  float fl_ = mix(1., step(.22, h11(floor(T * 18.) + SEGI * 13.1 + SEED * 9.)), clamp(.12 + .7 * sn, 0., 1.));
  float buzz = .9 + .1 * sin(T * 120. + SEGI);
  float I = (.55 + .55 * kk) * fl_ * buzz;
  return tube(pal(SEGI * .21 + SEED), I);`, { gath: 1 });
def('arc', 'edge', 'EDGE PANEL:.25 ROUND:.3', [.6, 1], .85, [.85, .6, .9, .5, .7, .5, .7, .2], 2, `
  float j = (fbm(vec2(TRX * TRL / (u_bw * 22.), T * 7.)) - .5) * 1.6 * (.35 + kk + sn);
  float fl_ = .6 + .4 * h11(floor(T * 30.) + SEGI);
  vec3 c = mix(u_c1, vec3(.85, .9, 1.), .35);
  if(u_edge == 1){
    float d = abs((u_quad == 1 && u_nh < 3 ? TRS : ACR) - j);
    float I = (exp(-d * d * 120.) * 1.8 + exp(-d * 3.5) * .3) * fl_;
    GLOW += c * exp(-max(SD, 0.) / (u_bw * 3.)) * .35 * fl_ * (1. - COV);
    return c * I;
  }
  float e2 = abs(SD - j * u_bw * 4.);
  float I = ((1. - smoothstep(u_bw * .3, u_bw * .3 + 1., e2)) * 1.6 + exp(-e2 / u_bw) * .45) * fl_;
  GLOW += c * I * (1. - COV);
  return c * I;`);
def('laser', 'edge', 'EDGE PANEL:.4 ROUND:.5 IRREGULAR:.5', [.5, 1], .6, [.6, .6, .3, .2, .7, .2, .5, 0], 1, `
  float pr = fract(bp * .25), cyc = mod(floor(bp * .25), 2.);
  float x = DIR > 0. ? TRX : 1. - TRX;
  float drawn = cyc < .5 ? step(x, pr) : step(pr, x);
  float head = exp(-abs(x - pr) * TRL / (u_bw * 2.5)) * 2.2;
  float I = drawn * (.45 + .4 * kk) + head;
  return tube(mix(u_c1, u_ca, head * .3), I);`);
def('dash', 'edge', 'EDGE PANEL:.35 ROUND:.5 IRREGULAR:.5', [.6, 1], .5, [.5, .5, .4, .3, .8, .2, .5, 0], 1, `
  float sp = u_bw * (10. + 8. * VAR);
  float f = fract(TRX * TRL / sp - bp * DIR);
  float aa = 1.5 / sp * TRL / max(TRL, 1.);
  float on = smoothstep(0., .06, f) * (1. - smoothstep(.45 + .2 * kk, .51 + .2 * kk, f));
  return tube(pal(floor(bp) * .5), on * (.7 + .7 * kk) + .03);`);
def('dash2', 'edge', 'EDGE', [.5, 1], .6, [.6, .5, .4, .4, .8, .2, .5, 0], 1, `
  float sp = u_bw * 12.;
  float f1 = fract(TRX * TRL / sp - bp), f2 = fract(TRX * TRL / sp * .5 + bp * .5);
  float a = smoothstep(0., .08, f1) * (1. - smoothstep(.3, .38, f1));
  float b = smoothstep(0., .05, f2) * (1. - smoothstep(.15, .2, f2));
  return tube(u_c1, a * (.6 + .6 * kk)) + tube(u_c2, b * (.8 + .8 * sn));`);
def('pingpong', 'edge', 'EDGE PANEL:.3 ROUND:.3 IRREGULAR:.4', [.9, .9], .5, [.5, .6, .2, .3, .6, .3, .3, .3], 1, `
  float pos = abs(fract(bp * .125 + SEED) * 2. - 1.);
  float d = abs(TRX - pos);
  float I = exp(-d * TRL / (u_bw * 9.)) * (1.4 + kk) + exp(-d * 5.) * .25 + .03;
  return tube(mix(u_c2, u_c1, exp(-d * 8.)), I);`);
def('ripple', 'edge', 'EDGE PANEL:.3 ROUND:.5 IRREGULAR:.5', [1, .7], .5, [.5, .6, .2, .5, .6, .3, .3, .5], 1, `
  float b = floor(bp), f = fract(bp);
  float o_ = h11(b * 1.71 + SEED);
  float d = abs(TRX - o_); d = min(d, 1. - d);
  float I = exp(-abs(d - f * .5) * TRL / (u_bw * 6.)) * (1. - f) * 1.8 + exp(-d * 30.) * pls(6.) * 1.5 + .04;
  return tube(pal(b * .37), I);`);
def('cornerburst', 'edge', 'FRAME IRREGULAR:.8 PANEL:.6 STRIP:.6 ACCENT:.6', [.6, 1], .7, [.7, .6, .5, .3, .9, .2, .5, 0], 1, `
  float I = exp(-DV / (u_bw * (3. + 9. * kk))) * (.5 + 1.6 * pls(4.)) + .05;
  return tube(mix(u_c1, u_ca, pls(5.) * .5), I);`);
def('drip', 'edge', 'EDGE PANEL:.25', [1, .5], .45, [.4, .4, .4, .5, .3, .5, .6, .8], 1, `
  float cell = floor(P.x / (u_bw * 5.));
  float y = P.y / (u_bw * 40.) + bp * .4 * (.5 + h11(cell)) + h11(cell * 3.1) * 9.;
  float f = fract(y);
  float drop_ = step(.6, h11(cell + floor(y) * 7.3 + SEED)) * exp(-f * 6.) * smoothstep(0., .03, f);
  float I = .12 + drop_ * 1.6 + .25 * bb;
  return tube(mix(u_c1, u_c2, drop_), I);`);
def('flame', 'edge', 'EDGE PANEL:.3 ROUND:.3', [1, .6], .65, [.7, .6, .6, .7, .4, .5, .6, .9], 2, `
  float n = fbm(vec2(TRX * TRL / (u_bw * 14.), T * 2.6 - ACR * 1.2 + SEED * 5.));
  float I = pow(n, 2.2) * 2.6 * (.55 + .7 * bb + .4 * kk);
  vec3 c = mix(u_c2, u_c1, smoothstep(.3, .7, n)) + u_ca * pow(n, 6.) * 2.;
  return tube(c, I);`);
def('plasmaedge', 'edge', 'EDGE PANEL:.35 ROUND:.5 IRREGULAR:.5', [1, .4], .45, [.5, .7, .2, .6, .3, .5, .3, .7], 1, `
  float v = sin(TRX * TAU * 3. + T * 2.) + sin(TRX * TAU * 7. - T * 3.1 + ac * 4.) * .6;
  return tube(pal(v * .25 + T * .05), .55 + .3 * v + .5 * kk);`, { gath: 1 });
def('scanbar', 'edge', 'EDGE PANEL:.4 ROUND:.4 IRREGULAR:.4', [.5, 1], .55, [.6, .5, .4, .2, .7, .2, .6, 0], 1, `
  float pos = fract(bp / 16. * DIR + SEED) * u_rperim;
  float d = abs(WS - pos); d = min(d, u_rperim - d);
  return tube(u_c1, exp(-d * 3.) * 1.7 + exp(-d * .7) * .15 + .03);`);
def('morse', 'edge', 'EDGE IRREGULAR:.6', [.4, 1], .7, [.7, .4, .6, .4, .9, .2, .7, 0], 1, `
  float q = floor(bp * 4.);
  float on = step(.48, h11(q + SEGI * 11.3 + SEED * 3.));
  float I = on * (.3 + 1.1 * exp(-fract(bp * 4.) * 3.)) * (.6 + .6 * hh) + .03;
  return tube(mix(u_c1, u_c2, step(.5, h11(SEGI + floor(bp * .25)))), I);`);
def('rainbow', 'edge', 'EDGE PANEL:.4 ROUND:.6 IRREGULAR:.5', [1, .4], .5, [.6, .8, .2, .6, .4, .4, .2, .5], 1, `
  return tube(pal(TRX * 2. * DIR - bp * .125), .7 + .6 * kk);`, { gath: 1 });
def('waveform', 'edge', 'EDGE PANEL:.45 ROUND:.6 IRREGULAR:.5', [.8, 1], .6, [.6, .6, .4, .5, .6, .4, .4, .3], 1, `
  float xx = abs(fract(TRX * 2.) * 2. - 1.);
  float lv = specAt(xx);
  if(u_edge == 1 && u_quad == 1 && u_nh < 3){
    float y = clamp(lv * 1.4, 0., 1.) * sin(TRX * TRL / (u_bw * 4.) - T * 12.) * .85;
    float d = abs(TRS - y);
    return tube(mix(u_c1, u_ca, lv), exp(-d * d * 60.) * 1.6 + .04);
  }
  float bar_ = step(ACR, .25 + lv * .75) * (.4 + 1.1 * lv);
  return tube(mix(u_c1, u_c2, xx), bar_ + .03);`);
def('breathe', 'edge', 'EDGE PANEL:.5 ROUND:.7 IRREGULAR:.6 ACCENT:.8', [1, .7], .15, [.2, .5, .1, .2, .2, .2, .3, .7], 1, `
  float b_ = .5 - .5 * cos(bp / 8. * TAU);
  return tube(pal(TRX * .5 + T * .02), .18 + .8 * b_);`, { gath: 1 });
def('fillup', 'edge', 'EDGE PANEL:.3 ROUND:.4', [.7, 1], .65, [.7, .6, .4, .4, .8, .2, .4, .1], 1, `
  float pr = fract(bp * .25);
  float x = DIR > 0. ? TRX : 1. - TRX;
  float I = x < pr ? .55 + .9 * exp(-(pr - x) * 18.) : .03;
  I += exp(-fract(bp * .25) * 16.) * 1.2;
  return tube(mix(u_c1, u_c2, x), I);`);
def('sparkle', 'edge', 'EDGE PANEL:.4 ROUND:.6 IRREGULAR:.6 ACCENT:.7', [.8, .8], .45, [.5, .7, .4, .6, .6, .3, .3, .5], 1, `
  float cell = floor(TRX * TRL / (u_bw * 3.));
  float tw = step(.92 - .12 * hh, h21(vec2(cell, floor(T * 20.))));
  return tube(mix(u_c1, u_ca, tw), tw * 2. + .07 + .25 * kk);`);
def('kickflash', 'edge', 'EDGE PANEL:.4 ROUND:.5 IRREGULAR:.5 ACCENT:1', [.4, 1], .8, [.8, .6, .6, .3, 1, .2, .5, 0], 1, `
  return tube(pal(floor(bp) * .5), .06 + 1.5 * kk + .6 * sn);`);

// ============================================================ FILL (panels, surfaces)
def('insidegrow', 'fill', 'FILLS FRAME:.3', [.8, 1], .6, [.6, .6, .3, .4, .8, .2, .4, .2], 1, `
  float f = fract(bp), d = Q - f;
  return pal(floor(bp) * .5) * (exp(-abs(d) * 14.) * 1.4 * (1. - f * .4) + step(Q, f) * .1);`);
def('outsidegrow', 'fill', 'FILLS', [.8, 1], .6, [.6, .6, .3, .4, .8, .2, .4, .2], 1, `
  float f = fract(bp), d = (1. - Q) - f;
  return pal(floor(bp) * .5 + .25) * (exp(-abs(d) * 14.) * 1.4 * (1. - f * .4) + step(1. - Q, f) * .1);`);
def('cornergrow', 'fill', 'PANEL IRREGULAR:1 LARGE:.7', [.6, 1], .65, [.6, .5, .4, .3, .9, .2, .5, 0], 1, `
  float v = DV / max(u_inset * 2.4, 1.), f = fract(bp);
  return pal(floor(bp) * .5) * (exp(-abs(v - f) * 12.) * 1.4 + step(v, f) * .08);`);
def('swipe', 'fill', 'FILLS', [.6, 1], .6, [.6, .6, .3, .3, .9, .2, .4, 0], 1, `
  float a = floor(VAR * 4.) * PI * .5 + floor(bp * .5) * PI * step(.5, SEED);
  vec2 dd = vec2(cos(a), sin(a));
  float w = dot(C / HW, dd) * .5 + .5, f = fract(bp * .5);
  return pal(floor(bp * .5) * .5) * (exp(-abs(w - f) * 10.) * 1.5 + step(w, f) * .12);`);
def('stripes', 'fill', 'FILLS STRIP:.4', [.6, 1], .55, [.6, .5, .5, .4, .8, .2, .5, 0], 1, `
  float v = (C.x + C.y * DIR) / (.32 + .16 * VAR) - bp * .5;
  float d = abs(fract(v) - .5), w = .2 + .1 * bb, aa = fwidth(v);
  return pal(floor(v) * .5) * (1. - smoothstep(w - aa, w + aa, d)) * (.5 + .7 * kk);`);
def('vbars', 'fill', 'FILLS', [.5, 1], .65, [.65, .5, .5, .3, .9, .2, .5, 0], 1, `
  float n = max(3., floor(HW.x * 3.5));
  float x = (C.x / HW.x * .5 + .5) * n, id = floor(x);
  float on = step(.5, h11(id + floor(bp) * 7.1 + SEED * 3.));
  float e_ = min(fract(x), 1. - fract(x)) * u_cpx * 2. * HW.x / n;
  return mix(u_c1, u_c2, step(.5, h11(id * 3.3))) * on * smoothstep(1., 3., e_) * (.25 + 1.1 * pls(3.));`);
def('checker', 'fill', 'PANEL LARGE:1 IRREGULAR:.6 ROUND:.5', [.5, 1], .6, [.6, .5, .5, .5, .9, .2, .5, 0], 1, `
  float cs = 1. / (1. + floor(VAR * 3.));
  vec2 g = (C + HW) / cs, id = floor(g), f = fract(g);
  float flip = mod(id.x + id.y + floor(bp), 2.);
  float e_ = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)) * cs / AAc;
  return mix(u_c1, u_c2, mod(floor(bp * .25), 2.)) * flip * smoothstep(1., 2.5, e_) * (.2 + 1.1 * pls(3.));`);
def('radialpulse', 'fill', 'FILLS', [.8, 1], .65, [.7, .6, .3, .4, .8, .3, .4, .3], 1, `
  float mr = length(HW) + .2, f = fract(bp), d = R - f * mr;
  return pal(floor(bp) * .5) * (exp(-abs(d) * 9.) * 1.5 * (1. - f * .6) + exp(-R * 2.) * .3 * kk);`);
def('ripples', 'fill', 'FILLS', [1, .5], .35, [.35, .6, .1, .5, .3, .3, .3, .8], 1, `
  vec2 a = vec2(sin(T * .3), cos(T * .23)) * HW * .5, b = -a.yx;
  float s = sin(length(C - a) * 14. - T * 3.) + sin(length(C - b) * 14. - T * 3.3);
  float v = pow(.5 + .25 * s, 4.);
  return mix(u_c1, u_c2, .5 + .5 * sin(T * .2 + R)) * v * (1.1 + .8 * bb) + u_ca * pow(v, 6.) * .6;`, { gath: 1 });
def('scanlines', 'fill', 'FILLS', [.4, 1], .5, [.5, .4, .5, .3, .8, .2, .6, 0], 1, `
  float nl = 4. * HW.y, v = (C.y / HW.y * .5 + .5) * nl + bp * DIR;
  float f = fract(v);
  return pal(floor(v) * .3) * exp(-f * 7.) * (.35 + .9 * kk) + u_c2 * exp(-(1. - f) * 40.) * .4;`);
def('rain', 'fill', 'FILLS STRIP:.3', [.8, .8], .45, [.45, .4, .4, .6, .5, .3, .6, .6], 1, `
  float x = C.x * 9., cid = floor(x);
  float sp = 1. + h11(cid);
  float y = C.y * .7 + T * sp * (1. + bu) + h11(cid * 3.1) * 10.;
  float f = fract(y);
  float on = step(.35, h11(cid * 7.7 + floor(y)));
  float lc = 1. - smoothstep(.06, .06 + fwidth(x) * 1.5, abs(fract(x) - .5));
  return mix(u_c1, u_c2, h11(cid)) * on * lc * (exp(-f * 7.) * 1.5 + exp(-f * 1.5) * .15);`);
def('dotrain', 'fill', 'FILLS', [.6, 1], .5, [.5, .4, .5, .5, .7, .2, .6, .1], 1, `
  float cs = .16; vec2 g = C / cs, id = floor(g), f = fract(g) - .5;
  float sp = 2. + 3. * h11(id.x);
  float head = fract(-bp * sp * .125 + h11(id.x * 5.) );
  float y = fract(id.y * .045 + head);
  float on = exp(-y * 9.) * step(.25, h11(id.x * 1.3));
  float blk = 1. - smoothstep(.32, .32 + AAc / cs, max(abs(f.x), abs(f.y)));
  return mix(u_c2, u_c1, on) * on * blk * 1.4;`);
def('fluid', 'fill', 'FILLS FRAME:.2', [1, .3], .4, [.45, .5, .3, .8, .2, .5, .5, 1], 2, `
  vec2 p = C * .9;
  vec2 q = vec2(fbm(p + T * .08), fbm(p + vec2(5.2, 1.3) - T * .07));
  float n = fbm(p * 1.3 + q * 2.2 + ac * .8 + SEED * 7.);
  vec3 c = mix(u_c1, u_c2, smoothstep(.3, .75, q.x)) * pow(n, 2.2) * 2.1 + u_ca * pow(max(q.y - .55, 0.) * 2.5, 3.) * .8;
  return c * (.8 + .5 * bb);`, { gath: 1 });
def('voronoi', 'fill', 'FILLS', [.8, .8], .55, [.55, .5, .5, .6, .6, .3, .5, .5], 2, `
  vec3 v = vor(C * 2.2 + SEED * 9.);
  float edge = 1. - smoothstep(.0, .05 + AAc * 2.2, v.y - v.x);
  float fl_ = step(.7, h11(v.z * 91. + floor(bp))) * pls(3.);
  return pal(v.z) * (edge * (.7 + .5 * kk) + fl_ * .8 * (1. - v.x));`);
def('hexgrid', 'fill', 'FILLS', [.8, .9], .5, [.55, .5, .4, .6, .7, .2, .4, .2], 1, `
  vec2 p = C * 2.6; vec2 r = vec2(1., 1.732), h = r * .5;
  vec2 a = mod(p, r) - h, b = mod(p - h, r) - h;
  vec2 g = dot(a, a) < dot(b, b) ? a : b; vec2 id = p - g;
  float d = .5 - max(abs(g.x) * .5 + abs(g.y) * .866, abs(g.x));
  float w = exp(-abs(fract(length(id) * .12 - bp * .25) - .5) * 9.);
  return pal(length(id) * .1 + T * .02) * ((1. - smoothstep(.02, .02 + AAc * 2.6, d)) * (.5 + .5 * w) + w * .25 * smoothstep(.1, .3, d) * kk);`);
def('kaleido', 'fill', 'SQUARE:1 ROUND:1 PANEL_WIDE:.7 PANEL_TALL:.6 LARGE:.6', [1, .4], .55, [.55, .7, .2, .7, .3, .5, .3, .8], 2, `
  float N = 6. + 2. * floor(VAR * 3.);
  float a = mod(ANG + T * .1 * DIR, TAU / N); a = abs(a - PI / N);
  vec2 p = vec2(cos(a), sin(a)) * R;
  float n = fbm(p * 2.5 - vec2(T * .2, 0.) + SEED * 3.);
  float l = abs(fract(n * 6. - bp * .25) - .5);
  return pal(n + R * .2) * (1. - smoothstep(.06, .12, l)) * (.7 + .6 * kk) + u_ca * exp(-R * 4.) * .4 * bb;`);
def('fractal', 'fill', 'SQUARE:1 ROUND:1 PANEL:.7 LARGE:.7 IRREGULAR:.6', [1, .3], .6, [.5, .4, .4, .9, .3, .6, .6, .8], 2, `
  vec2 p = C * .55 * rot(T * .05);
  float acc_ = 0.; vec2 k = vec2(.8 + .1 * sin(T * .1), .55 + .05 * ac);
  for(int i = 0; i < 9; i++){ p = abs(p) / dot(p, p) - k; acc_ += exp(-abs(length(p) - .8) * 6.); }
  return pal(acc_ * .08 + T * .02) * pow(acc_ * .13, 1.6) * (.7 + .5 * bb);`);
def('tunnel', 'fill', 'FILLS FRAME:.3', [1, .9], .6, [.7, .5, .4, .6, .6, .4, .5, .3], 1, `
  float z = -log(1. - Q * .96 + .001);
  float ph = z * 2.2 - bp * .5;
  float l = abs(fract(ph) - .5), aa = fwidth(ph) * 1.2;
  float line = 1. - smoothstep(.05 - aa, .05 + aa, l);
  return pal(floor(ph) * .25) * line * exp(-z * .35) * (1.1 + .6 * kk) + u_ca * pow(Q, 8.) * (.4 + .8 * bb);`);
def('rectunnel', 'fill', 'PANEL LARGE:.8', [.6, 1], .6, [.65, .5, .4, .4, .8, .2, .5, 0], 1, `
  float d = max(abs(C.x) / HW.x, abs(C.y) / HW.y);
  float z = 1. / (d + .05);
  float ph = z * .6 + bp * .5;
  float l = abs(fract(ph) - .5), aa = fwidth(ph);
  return pal(floor(ph) * .5) * (1. - smoothstep(.07 - aa, .07 + aa, l)) * smoothstep(.05, .3, d) * smoothstep(1., .82, d) * (1. + .6 * kk);`);
def('mandala', 'fill', 'SQUARE:1 ROUND:1.2 PANEL:.5 IRREGULAR:.5', [1, .3], .5, [.5, .7, .1, .6, .3, .4, .2, .7], 1, `
  float N = 8. + 4. * floor(VAR * 2.);
  float a = ANG + T * .08 * DIR;
  float pet = abs(cos(a * N * .5));
  float r1 = R * (1.4 - .1 * bb);
  float petal = ln(r1 - (.35 + .35 * pet), .02 + LW * .5) + ln(r1 - (.75 + .2 * pow(abs(cos(a * N)), 3.)), .02);
  float rings = ln(fract(r1 * 3. - bp * .25) - .5, .03) * .5;
  float core = exp(-R * 6.) * (.6 + 1.2 * kk);
  return pal(r1 * .4 + T * .03) * (petal + rings) + u_ca * core;`, { gath: 1 });
def('eqbars', 'fill', 'PANEL LARGE:1 IRREGULAR:.5 STRIP:.4', [.6, 1], .7, [.7, .6, .4, .5, .8, .3, .3, .1], 1, `
  float n = max(4., floor(HW.x * 5. + 2.));
  float x = (C.x / HW.x * .5 + .5) * n, id = floor(x);
  float lv = specAt((id + .5) / n);
  float y = C.y / HW.y * .5 + .5;
  float seg = 1. - smoothstep(.72, .8, fract(y * 14. * HW.y));
  float gap = smoothstep(.08, .14, abs(fract(x) - .5) * -1. + .5);
  float on = step(y, lv) * seg * gap;
  float cap = exp(-abs(y - lv - .03) * 60.) * gap;
  return mix(u_c1, u_c2, y) * on * 1.1 + u_ca * cap;`);
def('starfield', 'fill', 'FILLS', [.8, .8], .55, [.6, .6, .2, .6, .4, .3, .3, .4], 2, `
  vec3 c = vec3(0.);
  for(int i = 0; i < 4; i++){
    float z = fract(T * (.12 + .25 * bu) + float(i) * .25);
    vec2 p = C / (z * 2.2 + .05) + float(i) * 7.;
    vec2 id = floor(p * 2.), f = fract(p * 2.) - .5;
    vec2 o_ = h22(id) - .5;
    float d = length(f - o_ * .7);
    c += mix(u_c1, u_c2, h21(id)) * exp(-d * d * 400. * z) * smoothstep(1., .6, z) * smoothstep(0., .2, z) * 2.;
  }
  return c * (.8 + .6 * kk);`);
def('fire', 'fill', 'FILLS', [.8, .7], .7, [.75, .6, .6, .7, .4, .4, .6, .9], 2, `
  float y = C.y / HW.y * .5 + .5;
  float n = fbm(vec2(C.x * 1.6, C.y * 1.2 - T * 2.2) + SEED * 4.);
  float heat = n * 1.7 - y * 1.25 + .25 * bb + .2 * kk;
  float I = smoothstep(.1, .9, heat);
  return mix(u_c2 * .7, u_c1, I) * I * 1.3 + u_ca * pow(I, 5.) * .9;`);
def('liquid', 'fill', 'PANEL LARGE:1 ROUND:1 IRREGULAR:.7', [.8, .8], .55, [.55, .6, .2, .5, .4, .3, .4, .7], 1, `
  float y = C.y / HW.y * .5 + .5;
  float lvl = .08 + .84 * max(bu, .35 + .2 * sin(bp * .0625 * PI));
  float surf = lvl + .025 * sin(C.x * 5. + T * 3.) * (1. + 3. * kk) + .015 * sin(C.x * 11. - T * 4.);
  float below = 1. - smoothstep(surf - .004, surf + .004, y);
  vec2 bq = vec2(C.x * 5., y * 6. - T * 1.5); vec2 bid = floor(bq);
  float bub = step(.86, h21(bid)) * (1. - smoothstep(.12, .16, length(fract(bq) - .5)));
  return (mix(u_c1, u_c2, y / max(lvl, .01)) * (.25 + .45 * y / max(lvl, .01)) + u_ca * bub * .5) * below + u_ca * exp(-abs(y - surf) * 120.) * 1.4;`, { moment: 'build' });
def('glitch', 'fill', 'FILLS STRIP:.5', [.4, 1], .8, [.8, .5, .9, .6, .8, .3, .8, 0], 1, `
  float q = floor(bp * 2. + floor(sn * 3.));
  vec2 bs = vec2(.25 + .5 * h11(q), .08 + .2 * h11(q + 3.));
  vec2 id = floor((C + vec2(h11(floor(C.y / bs.y) + q) * .6, 0.)) / bs);
  float on = step(.72 - .25 * sn, h21(id + q));
  vec3 c = h21(id * 1.7 + q) < .33 ? u_c1 : h21(id * 1.7 + q) < .66 ? u_c2 : u_ca;
  float sl = .5 + .5 * sin(C.y * 140.);
  return c * on * (.35 + 1.2 * pls(5.)) * (.8 + .2 * sl);`);
def('vhs', 'fill', 'PANEL LARGE:1 IRREGULAR:.5', [.5, .8], .5, [.5, .5, .8, .5, .6, .3, .7, .2], 1, `
  float y = C.y / HW.y * .5 + .5;
  float band = smoothstep(.0, .04, abs(fract(y - T * .17) - .5) - .44);
  float tear = (n1(y * 30. + T * 8.) - .5) * .25 * (.3 + sn);
  float v = sin((C.x + tear) * 4. + T) * .5 + .5;
  vec3 c = vec3(pal(v).r, pal(v + .04 + tear).g, pal(v + .08).b) * (.25 + .3 * v);
  c += u_ca * band * .9 + vec3(h21(P + floor(T * 30.))) * .05;
  return c * (.8 + .6 * kk);`);
def('shatter', 'fill', 'FILLS', [.7, 1], .9, [.9, .6, .8, .6, .8, .3, .6, .2], 2, `
  float age = max(bp - u_t0, 0.);
  vec3 v = vor(C * 2.4 + SEED * 13.);
  float edge = 1. - smoothstep(0., .04 + AAc * 2.4, v.y - v.x);
  float lit = exp(-age * (.6 + 1.4 * v.z)) ;
  float hold = .25 + .75 * pls(4.);
  return pal(v.z * .7) * (edge * (1.6 * lit + .35) + (1. - v.x) * lit * .9 * hold);`, { moment: 'drop' });
def('breathglow', 'fill', 'FILLS', [1, .7], .12, [.15, .5, .1, .2, .2, .2, .3, .7], 1, `
  float b_ = .5 - .5 * cos(bp / 8. * TAU);
  return pal(T * .02 + Q * .3) * (.06 + .7 * b_) * (.25 + .9 * exp(-Q * 3.));`, { gath: 1 });
def('kicksolid', 'fill', 'FILLS STRIP:.5 FRAME:.4', [.3, 1], .85, [.85, .6, .6, .3, 1, .2, .5, 0], 1, `
  return pal(floor(bp) * .5) * (.08 + 1.1 * pls(4.) * (.5 + .6 * kk));`);
def('concsq', 'fill', 'PANEL LARGE:.8 IRREGULAR:.4', [.6, 1], .55, [.6, .5, .4, .4, .8, .2, .5, 0], 1, `
  float d = max(abs(C.x) / HW.x, abs(C.y) / HW.y);
  float ph = d * 6. - bp * DIR;
  float l = abs(fract(ph) - .5), aa = fwidth(ph);
  return pal(floor(ph) * .5) * (1. - smoothstep(.12 - aa, .12 + aa, l)) * (.6 + .7 * kk);`);
def('spiral', 'fill', 'SQUARE:1 ROUND:1.2 PANEL:.5 LARGE:.5', [1, .4], .6, [.6, .6, .3, .6, .4, .5, .4, .7], 1, `
  float arms = 3. + floor(VAR * 3.);
  float v = ANG * arms / TAU + log(R + .05) * 1.6 - bp * .25 * DIR;
  float l = abs(fract(v) - .5), aa = fwidth(v);
  return pal(floor(v) * .33 + R * .2) * (1. - smoothstep(.18 - aa, .18 + aa, l)) * smoothstep(0., .25, R) * (.7 + .6 * bb) + u_ca * exp(-R * 7.) * kk;`);
def('synthgrid', 'fill', 'PANEL_WIDE:1.2 LARGE:1 SQUARE:.6', [.6, .9], .55, [.6, .6, .3, .4, .6, .2, .3, 0], 1, `
  float y = C.y / HW.y;
  float hz = .15;
  vec3 c = vec3(0.);
  if(y < hz){
    float z = 1. / (hz - y + .02);
    vec2 g = vec2(C.x * z * .5, z + bp * .5);
    vec2 f = abs(fract(g) - .5); vec2 aa = fwidth(g);
    float l = max(1. - smoothstep(.02, .02 + aa.x * 1.5, .5 - f.x), 1. - smoothstep(.02, .02 + aa.y * 1.5, .5 - f.y));
    c = mix(u_c1, u_c2, clamp((hz - y), 0., 1.)) * l * smoothstep(0., .4, hz - y) * (.8 + .5 * kk);
  } else {
    vec2 sp = vec2(C.x, (y - hz - .45) * HW.y);
    float sun = fl(length(sp) - .55) * step(.04, fract(sp.y * 8. + T * .3) * smoothstep(.3, -.4, sp.y) + step(0., sp.y));
    c = mix(u_ca, u_c1, smoothstep(-.4, .5, sp.y)) * sun * .9;
  }
  return c;`);

// ============================================================ COMPOSED ABSTRACT (designed, balanced, aspect-aware)
def('bauhaus', 'abstract', 'SQUARE:1.2 PANEL:1 LARGE:1 IRREGULAR:.5', [.6, .9], .5, [.5, .7, .2, .3, .7, .2, .3, .2], 1, `
  // grid of cells sized to the short side: tall door -> stacked column, wide window -> row, square -> 2x2
  float s = min(HW.x, HW.y) * .96;                                 // 2 cells across the short side
  vec2 n = max(floor(2. * HW / s + .01), vec2(1.));
  vec2 g = (C + n * s * .5) / s, id = floor(g), l = (fract(g) - .5) * 2.;
  if(id.x < 0. || id.y < 0. || id.x >= n.x || id.y >= n.y) return u_c2 * .03;
  float aa = AAc * 2. / s;
  float bar_ = floor(bp * .25);
  float r0 = floor(h21(id * 3.1 + bar_ - 1.) * 4.), r1 = floor(h21(id * 3.1 + bar_) * 4.);
  float ang = mix(r0, r1 + (r1 < r0 ? 4. : 0.), smoothstep(0., .35, fract(bp * .25) * 4.)) * PI * .5;
  vec2 q = rot(ang) * l;
  float t = floor(h21(id + floor(bp / 16.) * vec2(1.7, 3.1) + SEED) * 5.);
  float d;
  if(t < 1.) d = length(q) - .78;
  else if(t < 2.) d = max(length(q) - .82, -q.y);
  else if(t < 3.) d = max(length(q + 1.) - 1.75, max(abs(q.x), abs(q.y)) - 1.);
  else if(t < 4.) d = sdBox(q, vec2(.88, .26));
  else d = abs(length(q) - .58) - .16;
  float focal = step(abs(dot(id, vec2(1., n.x)) - floor(h11(floor(bp / 8.) + SEED) * n.x * n.y)), .5);
  vec3 c = focal > .5 ? u_ca : (h21(id * 7.7 + SEED) < .5 ? u_c1 : u_c2);
  float sh = 1. - smoothstep(-aa, aa, d);
  return c * sh * (.75 + .35 * focal * kk + .15 * q.y) + c * .04;`);
def('opart', 'abstract', 'PANEL LARGE:1 ROUND:.8 IRREGULAR:.6', [.7, .8], .5, [.5, .5, .3, .5, .5, .3, .5, .4], 1, `
  vec2 f = (vec2(.618, .618) * 2. - 1.) * HW * .55 * vec2(DIR, 1.);
  vec2 d = C - f; float r = length(d);
  float bulge = (.45 + .9 * bb) * exp(-r * r / (.5 * min(HW.x, HW.y) + .2));
  vec2 p = C - d * bulge * .55;
  float v = p.y * 7. / max(HW.y, 1.) * HW.y;
  float s = sin(v * PI + T * .3);
  float aa = fwidth(s) * 1.5;
  float band = smoothstep(-aa, aa, s);
  return mix(u_c1, u_c2, p.x / HW.x * .5 + .5) * band * (.7 + .4 * bulge);`);
def('schotter', 'abstract', 'PANEL_TALL:1.2 PANEL LARGE:1 SQUARE:1', [.5, .9], .45, [.45, .5, .5, .4, .5, .2, .5, .2], 1, `
  float cs = min(HW.x, HW.y) / 3.;
  vec2 g = (C + HW) / cs, id = floor(g);
  float rows = floor(2. * HW.y / cs);
  float depth = clamp((rows - id.y) / max(rows, 1.), 0., 1.);       // top rows ordered, chaos grows downward
  float amp = depth * (.15 + 1.1 * en);
  float b = floor(bp * .25), f = smoothstep(0., .5, fract(bp * .25));
  float a = mix(h21(id + b), h21(id + b + 1.), f) - .5, o1 = mix(h21(id * 1.3 + b), h21(id * 1.3 + b + 1.), f) - .5;
  vec2 l = (fract(g) - .5 - vec2(o1, a) * amp * .25) ;
  l = rot(a * amp * 1.6) * l;
  float d = abs(max(abs(l.x), abs(l.y)) - .36);
  float line = 1. - smoothstep(.02, .02 + AAc / cs * 1.5, d);
  return mix(u_c1, u_c2, depth) * line * (.8 + .5 * kk * depth);`);
def('truchet', 'abstract', 'PANEL LARGE:1 SQUARE:1 IRREGULAR:.7 ROUND:.6', [.8, .9], .5, [.5, .5, .4, .6, .7, .3, .4, .4], 1, `
  float cs = min(HW.x, HW.y) / 2.5;
  vec2 g = C / cs, id = floor(g);
  float k = floor((u_hitc + h21(id) * 4.) / 4.);                      // a quarter of the tiles re-route on every snare
  float flip = step(.5, h21(id * 1.31 + k + SEED));
  vec2 l = fract(g) - .5; if(flip > .5) l.x = -l.x;
  float d = min(abs(length(l - .5) - .5), abs(length(l + .5) - .5));
  float aa = AAc / cs;
  float line = 1. - smoothstep(.06 - aa, .06 + aa, d);
  float flow = .4 + .9 * exp(-abs(fract((id.x + id.y) * .08 - bp * .25) - .5) * 8.);
  return pal((id.x - id.y) * .05 + T * .02) * line * flow;`);
def('girih', 'abstract', 'SQUARE:1.2 ROUND:1 PANEL:.8 LARGE:1', [1, .5], .45, [.45, .7, .2, .6, .4, .3, .3, .5], 1, `
  float cs = min(HW.x, HW.y) * (HW.x / HW.y > .8 && HW.x / HW.y < 1.25 ? 2. : 1.);
  vec2 g = C / cs; vec2 id = floor(g + .5), l = (g - id) * 2.;
  float a = atan(l.y, l.x), r = length(l);
  a = mod(a + PI / 8., PI / 4.) - PI / 8.;
  vec2 q = r * vec2(cos(a), abs(sin(a)));
  float d1 = abs(dot(q, vec2(cos(3. * PI / 8.), sin(3. * PI / 8.))) - .38);
  float d2 = abs(dot(q, vec2(cos(PI / 8.), sin(PI / 8.))) - .7);
  float aa = AAc / cs * 2.;
  float lines = max(1. - smoothstep(.025 - aa, .025 + aa, d1), (1. - smoothstep(.02 - aa, .02 + aa, d2)) * .7);
  float star = (1. - smoothstep(-aa, aa, dot(q, vec2(cos(3. * PI / 8.), sin(3. * PI / 8.))) - .38)) * (.12 + .5 * pls(3.));
  return pal(r * .3 + floor(bp * .25) * .25) * lines + u_ca * star;`, { gath: 1 });
def('moire', 'abstract', 'ROUND:1.2 SQUARE:1 PANEL:.8 LARGE:.9', [1, .7], .4, [.4, .5, .2, .5, .4, .4, .4, .5], 1, `
  vec2 o_ = rot(T * .1) * vec2(.12 + .35 * bb, 0.);
  float r1 = length(C - o_), r2 = length(C + o_);
  float f = 13.;
  float s1 = .5 + .5 * cos(r1 * f * TAU / 2.), s2 = .5 + .5 * cos(r2 * f * TAU / 2.);
  float w1 = smoothstep(.55, .75, s1), w2 = smoothstep(.55, .75, s2);
  return u_c1 * w1 * .7 + u_c2 * w2 * .7 + u_ca * w1 * w2 * .5;`, { gath: 1 });
def('phyllotaxis', 'abstract', 'ROUND:1.3 SQUARE:1.1 PANEL:.6 IRREGULAR:.6', [1, .4], .45, [.45, .7, .1, .6, .4, .3, .2, .9], 2, `
  float N = 220.;
  float sc = min(HW.x, HW.y) * .95 / sqrt(N);
  float n0 = floor(dot(C, C) / (sc * sc));
  float best = 1e9, bi = 0.;
  for(int k = -24; k <= 24; k++){
    float n = n0 + float(k); if(n < 1. || n > N) continue;
    float a = n * 2.39996323 + T * .05 * DIR;
    vec2 p = sqrt(n) * sc * vec2(cos(a), sin(a));
    float d = length(C - p) - sc * (.25 + .18 * n / N);
    if(d < best){ best = d; bi = n; }
  }
  float lit = exp(-mod(bp * 6. - bi, N) * .06);
  float dot_ = 1. - smoothstep(-AAc, AAc, best);
  return mix(u_c1, u_c2, bi / N) * dot_ * (.35 + 1.1 * lit) + u_ca * dot_ * lit * kk * .6;`);
def('contours', 'abstract', 'LARGE:1.2 PANEL:1 IRREGULAR:1 ROUND:.8', [1, .6], .35, [.35, .5, .2, .5, .3, .4, .4, .9], 2, `
  float v = fbm(C * .55 + vec2(T * .025, SEED * 9.)) * 9. + bb * .6;
  float d = abs(fract(v) - .5), aa = fwidth(v) * 1.2;
  float line = 1. - smoothstep(.06 - aa, .06 + aa, .5 - d);
  float idx = floor(v + .5);
  float hi = exp(-abs(mod(idx - floor(bp * .5), 9.)) * 1.2);
  return pal(idx * .11) * line * (.3 + 1.2 * hi);`, { gath: 1 });
def('halftone', 'abstract', 'PANEL LARGE:1 SQUARE:1 ROUND:.8', [.6, .9], .45, [.45, .6, .3, .5, .6, .2, .3, .3], 1, `
  float cs = min(HW.x, HW.y) / 7.;
  vec2 g = C / cs, id = floor(g) + .5, l = g - id;
  vec2 cp = id * cs;
  vec2 fc = vec2(HW.x * .32 * DIR, HW.y * .18) + .15 * vec2(sin(bp * .0625 * PI), cos(bp * .05 * PI));
  float disk = 1. - smoothstep(-.1, .6, length(cp - fc) - min(HW.x, HW.y) * .55);
  float band = smoothstep(.9, 0., abs(dot(cp, normalize(vec2(1., -1.2))) + .3) / max(HW.x, HW.y));
  float sz = max(disk, band * .7) * (.45 + .1 * kk);
  float d = length(l) - sz;
  return mix(u_c2, u_c1, disk) * (1. - smoothstep(-AAc / cs, AAc / cs, d)) * (.6 + .5 * disk);`);
def('mondrian', 'abstract', 'PANEL LARGE:1.2 SQUARE:1', [.4, .9], .45, [.45, .7, .3, .3, .6, .2, .3, .1], 1, `
  vec2 lo = -HW, hi = HW; float idv = 1.;
  float ph = floor(bp / 16.) + SEED * 10.;
  float dline = 1e9;
  for(int i = 0; i < 5; i++){
    vec2 sz = hi - lo; float r = mix(.3, .7, h11(idv * 1.7 + ph));
    if(sz.x > sz.y){ float x = lo.x + sz.x * r; dline = min(dline, abs(C.x - x)); if(C.x < x){ hi.x = x; idv = idv * 2.; } else { lo.x = x; idv = idv * 2. + 1.; } }
    else { float y = lo.y + sz.y * r; dline = min(dline, abs(C.y - y)); if(C.y < y){ hi.y = y; idv = idv * 2.; } else { lo.y = y; idv = idv * 2. + 1.; } }
  }
  float hsh = h11(idv + ph * 3.);
  vec3 c = hsh < .16 ? u_c1 : hsh < .28 ? u_c2 : hsh < .34 ? u_ca : vec3(0.);
  float flash = step(.5, abs(mod(idv, 7.) - mod(floor(bp), 7.)) < .5 ? 1. : 0.) * pls(3.);
  float line = 1. - smoothstep(LW * .8 - AAc, LW * .8 + AAc, dline);
  return c * (.7 + .3 * kk) + pal(.5) * flash * .4 + vec3(.55, .58, .62) * line * .55 * (.6 + .4 * pls(2.));`);
def('albers', 'abstract', 'SQUARE:1.2 PANEL:1 LARGE:.8', [.6, .8], .3, [.3, .6, .1, .2, .4, .2, .3, .3], 1, `
  vec3 c = vec3(0.);
  for(int i = 0; i < 4; i++){
    float fi = float(i);
    vec2 hs = HW * (1. - fi * .21) * (1. + .03 * bb);
    vec2 cen = vec2(0., -HW.y * fi * .07);
    float d = sdBox(C - cen, hs);
    float m = 1. - smoothstep(-AAc, AAc, d);
    c = mix(c, pal(fi * .22 + floor(bp / 16.) * .25) * (.18 + fi * .2), m);
  }
  return c * (.9 + .3 * pls(3.));`, { gath: 1 });
def('rileywaves', 'abstract', 'PANEL LARGE:1.2 IRREGULAR:.6', [.8, .7], .45, [.45, .5, .2, .5, .4, .4, .4, .7], 1, `
  float sp = .16;
  float y = C.y + .18 * sin(C.x * 2.2 + T * .6 + C.y * .8) * (.6 + .6 * bb);
  float v = y / sp, d = abs(fract(v) - .5);
  float w = .14 + .12 * sin(C.x * 1.3 - T * .4 + floor(v) * .7);
  float aa = fwidth(v) * 1.3;
  return mix(u_c1, u_c2, .5 + .5 * sin(floor(v) * .5)) * (1. - smoothstep(w - aa, w + aa, d)) * .95;`, { gath: 1 });
def('suprematist', 'abstract', 'PANEL LARGE:1 SQUARE:1', [.5, .8], .4, [.4, .6, .2, .3, .5, .2, .4, .2], 1, `
  float t = bp * .03125;
  vec2 c1 = vec2(-HW.x * .35, HW.y * .3) + .05 * vec2(sin(t * 3.), cos(t * 2.));
  float a1 = .45 + .1 * sin(t);
  float b1 = sdBox(rot(a1) * (C - vec2(HW.x * .1, -HW.y * .05)), vec2(HW.x * .7, .1 * min(HW.x, HW.y)));
  float b2 = sdBox(rot(a1 + 1.45) * (C - vec2(HW.x * .35, -HW.y * .35)), vec2(.06, HW.y * .35));
  float cir = length(C - c1) - min(HW.x, HW.y) * .28;
  vec3 col = u_c1 * fl(b1) * .85 + u_c2 * fl(b2) * .8 + u_ca * fl(cir) * (.7 + .5 * kk);
  return col;`);

// ============================================================ SHAPE-SPECIFIC
def('portal', 'special', 'PANEL_TALL SQUARE:.6 ROUND:.8', [1, .5], .65, [.65, .5, .3, .7, .4, .6, .6, .8], 1, `
  vec2 p = C - vec2(0., -HW.y * .08);
  float r = length(p), a = atan(p.y, p.x);
  float sw = a + 2.2 / (r + .25) * (1. + .5 * ac) - T * 1.4 * DIR;
  float arms = .5 + .5 * sin(sw * 4. + log(r + .05) * 5.);
  float rings = exp(-abs(fract(log(r + .05) * 2.5 - T * 1.2) - .5) * 10.);
  vec3 c = u_c1 * pow(arms, 3.) * .9 + u_c2 * rings * .6;
  return c * smoothstep(1.4, .1, r / max(HW.y, 1.) * 1.4) * (.8 + .6 * bb) + u_ca * exp(-r * 4.) * (.7 + kk);`, { kinds: 'door' });
def('doorcrack', 'special', 'PANEL_TALL', [.8, .8], .35, [.35, .5, .2, .3, .4, .3, .6, .4], 1, `
  float y = C.y / HW.y * .5 + .5;
  float crack = exp(-y * 55.) * 2.2 + exp(-E / (u_bw * 1.5)) * .25;
  float rays = pow(vn(vec2(C.x * 7. + SEED * 5., T * .4)), 3.) * exp(-y * (4. - 3.2 * bu)) * 1.4;
  float flick = .85 + .15 * n1(T * 9.) + .4 * sn;
  return mix(u_c1, u_ca, .3) * (crack + rays) * flick;`, { kinds: 'door', gath: 1 });
def('space', 'special', 'PANEL SQUARE ROUND:.8 LARGE:.5', [1, .6], .35, [.35, .6, .2, .6, .2, .3, .4, .7], 2, `
  vec2 p = C + vec2(T * .015, 0.);
  float n = fbm(p * .7 + SEED * 9.), n2 = fbm(p * 1.4 + 3.);
  vec3 c = mix(u_c1, u_c2, n2) * pow(n, 3.) * 1.4;
  vec2 g = p * 9., id = floor(g); vec2 o_ = h22(id) - .5;
  float st_ = exp(-length(fract(g) - .5 - o_ * .6) * 30.) * step(.75, h21(id)) * (.6 + .4 * sin(T * 3. + h21(id) * 40.));
  c += vec3(.9, .93, 1.) * st_ * .9;
  if(VAR > .5){ vec2 pc = C - vec2(HW.x * .7, -HW.y * .95); float pr = length(pc) - HW.y * .75;
    c = mix(c, u_c2 * .05, fl(pr)) + u_ca * exp(-abs(pr) * 18.) * .8 * step(0., -pc.x - pc.y * .3 + .2); }
  return c * (.9 + .3 * bb);`, { kinds: 'window pane', gath: 1 });
def('aurora', 'special', 'PANEL SQUARE LARGE:.6', [1, .4], .3, [.3, .7, .1, .5, .2, .3, .2, .9], 2, `
  float y = C.y / HW.y * .5 + .5;
  vec3 c = vec3(0.);
  for(int i = 0; i < 3; i++){
    float fi = float(i);
    float band = .45 + .22 * (fbm(vec2(C.x * .5 + T * .04 + fi * 3., T * .05)) - .5) * 2. + fi * .08;
    float curtain = pow(vn(vec2(C.x * 6. + fi * 7., T * .3)), 2.);
    float I = exp(-max(y - band, 0.) * 6.) * smoothstep(band - .25, band, y) * curtain;
    c += mix(u_c1, u_c2, fi * .5) * I * .9;
  }
  vec2 g = C * 11., id = floor(g);
  c += vec3(.8, .85, 1.) * exp(-length(fract(g) - .5) * 26.) * step(.85, h21(id)) * .5;
  return c * (.85 + .4 * bb);`, { kinds: 'window pane', gath: 1 });
def('storm', 'special', 'PANEL SQUARE LARGE:.6', [.6, .9], .65, [.65, .3, .7, .7, .6, .3, .8, .6], 2, `
  float cl = fbm(C * .8 + vec2(T * .1, 0.));
  vec3 c = u_c2 * pow(cl, 3.) * .25;
  float fl_ = sn * (.6 + .4 * h11(floor(T * 20.)));
  float bx = (fbm(vec2(C.y * 2.5, floor(u_hitc) * 1.7)) - .5) * 1.4 + (h11(floor(u_hitc)) - .5) * HW.x;
  float bolt = exp(-abs(C.x - bx) * 60.) * smoothstep(-HW.y, HW.y * .8, -C.y + HW.y * .6) * fl_;
  c += mix(u_c1, vec3(.9, .9, 1.), .4) * (bolt * 2.5 + cl * fl_ * .5);
  float rx = C.x * 14. + C.y * 3.; float rid = floor(rx);
  c += u_c1 * step(.6, h11(rid)) * exp(-fract(C.y * .5 + T * 2. + h11(rid * 3.)) * 10.) * (1. - smoothstep(.05, .1, abs(fract(rx) - .5))) * .25;
  return c;`, { kinds: 'window pane' });
def('paneseq', 'special', 'PANEL SQUARE', [.7, 1], .6, [.6, .6, .3, .3, .9, .2, .4, .1], 1, `
  float n = max(u_gn, 1.);
  float act = mod(floor(bp), n);
  float on = step(abs(act - u_gi), .5);
  float a = on * (.35 + 1.1 * pls(3.)) + .04;
  return lightUp(pal(u_gi / n * .5), a);`, { kinds: 'pane window' });
def('pond', 'special', 'PANEL_WIDE SQUARE ROUND LARGE:.6', [1, .6], .45, [.45, .5, .2, .5, .5, .3, .4, .9], 2, `
  float h = 0.;
  for(int i = 0; i < 4; i++){
    float fi = float(i), ph = bp * .25 + fi * .25;
    float age = fract(ph), id = floor(ph);
    vec2 o_ = (h22(vec2(id, fi + SEED * 9.)) - .5) * HW * 1.5;
    float r = length(C - o_), rad = age * 2.2;
    h += sin((r - rad) * 22.) * exp(-abs(r - rad) * 6.) * (1. - age) * (.6 + .6 * kk);
  }
  vec3 c = u_c2 * .05 + mix(u_c1, u_c2, .5 + .5 * h) * max(h, 0.) * .9 + u_ca * pow(max(h, 0.), 4.) * .8;
  return c;`, { kinds: 'table' });
def('iris', 'special', 'ROUND', [1, .6], .5, [.5, .6, .2, .6, .4, .4, .5, .8], 1, `
  float r = R / min(HW.x, HW.y);
  float pup = .26 + .16 * bb + .1 * kk;
  float fib = vn(vec2(ANG * 22. / TAU * 6.283, r * 4. - T * .2)) * .6 + vn(vec2(ANG * 60. / TAU * 6.283, r * 9.)) * .4;
  float irisM = smoothstep(pup, pup + .03, r) * (1. - smoothstep(.86, .9, r));
  vec3 c = mix(u_c1, u_c2, smoothstep(pup, .85, r)) * irisM * (.35 + .9 * fib);
  c += u_ca * exp(-abs(r - pup) * 40.) * .8;
  c += vec3(.9, .95, 1.) * exp(-length(C / min(HW.x, HW.y) - vec2(-.25, .28)) * 25.) * .7;
  float blink = pow(max(0., 1. - abs(fract(bp / 32.) * 32. - .5) * 2.), 1.) ;
  c *= step(blink * 1.05, 1. - abs(C.y / min(HW.x, HW.y)));
  return c;`, { kinds: 'round' });
def('radar', 'special', 'ROUND SQUARE:.6', [.5, 1], .45, [.45, .4, .3, .3, .6, .2, .6, .1], 1, `
  float r = R / min(HW.x, HW.y);
  float a0 = mod(bp * .25 * TAU * DIR, TAU);
  float dl = mod((a0 - ANG) * DIR, TAU);
  float sweep = exp(-dl * 2.5) * step(r, 1.);
  float rings = ln(fract(r * 4.) - .5, .02) * .35 + ln(C.x, .004) * .2 + ln(C.y, .004) * .2;
  vec2 g = floor(C * 3.); float blip = step(.8, h21(g + floor(bp * .25))) * exp(-dl * .8) * exp(-length(fract(C * 3.) - .5) * 14.);
  return u_c1 * (sweep * .9 + rings) + u_ca * blip * 2.;`, { kinds: 'round' });
def('planet', 'special', 'ROUND', [1, .5], .4, [.4, .6, .2, .5, .3, .3, .3, .7], 2, `
  float rr = R / min(HW.x, HW.y) * 1.08;
  vec3 c = vec3(0.);
  if(rr < 1.){
    vec3 n = vec3(C / min(HW.x, HW.y) * 1.08, sqrt(1. - rr * rr));
    float lon = atan(n.x, n.z) + T * .08, lat = asin(n.y);
    float bands = fbm(vec2(lon * 1.5, lat * 6.) + SEED * 7.);
    float lt = max(dot(n, normalize(vec3(-.6, .4, .7))), 0.);
    c = mix(u_c1, u_c2, bands) * (.08 + .9 * lt) * (.7 + .4 * bands);
  }
  c += u_ca * exp(-abs(rr - 1.) * 18.) * .7 * (.6 + .5 * bb);
  return c;`, { kinds: 'round', gath: 1 });
def('elevator', 'special', 'STRIP PANEL_TALL:.8', [.6, 1], .6, [.6, .5, .4, .4, .8, .2, .5, .1], 1, `
  float y = UV.y;
  if(u_asp > 1.) y = UV.x;
  float cols = u_edge == 1 ? 1. : max(1., floor(HW.x * 2.));
  float cid = floor((C.x / HW.x * .5 + .5) * cols);
  float dirc = mod(cid, 2.) < .5 ? 1. : -1.;
  float v = y * 3. + bp * .5 * dirc * DIR + h11(cid) * 3.;
  float f = fract(v);
  float blk = smoothstep(0., .03, f) * (1. - smoothstep(.22, .25, f));
  float tr = exp(-(f - .25) * 6.) * step(.25, f) * .3;
  return mix(u_c1, u_c2, h11(floor(v) + cid)) * (blk * (.8 + .7 * kk) + tr);`, { kinds: 'pillar edge door' });

// ============================================================ TRAVELLING / MULTI-SHAPE (room order, world space)
def('seqchase', 'travel', 'ALL', [.8, 1], .65, [.65, .6, .4, .4, .8, .2, .4, .2], 1, `
  float k = mod(floor(bp), max(u_N, 1.));
  float dist = mod(k - u_ord + u_N * 8., max(u_N, 1.));
  float a = dist < .5 ? .4 + 1.2 * pls(3.) : exp(-dist * 1.1) * .45 + .03;
  return lightUp(pal(u_ord / max(u_N, 1.) * .5), a);`);
def('worldwave', 'travel', 'ALL', [1, .8], .55, [.55, .6, .3, .4, .6, .3, .3, .4], 1, `
  float pos = fract(bp / 8. * DIR) * u_rperim;
  float d = WS - pos; d = mod(d + u_rperim * .5, u_rperim) - u_rperim * .5;
  float tr = max(-d * DIR, 0.);
  float a = exp(-abs(d) * 2.5) * 1.5 + exp(-tr * .9) * step(0., tr) * .35 + .03;
  return lightUp(pal(WS * .15 + bp * .03), a);`);
def('pingpair', 'travel', 'ALL', [.6, 1], .6, [.6, .6, .3, .3, .8, .2, .4, .1], 1, `
  float tgt = mod(floor(bp), 2.) < .5 ? u_tv.x : u_tv.y;
  float on = step(abs(u_ord - tgt), .5);
  float a = on * (.4 + 1.3 * pls(3.)) + .025;
  return lightUp(on > .5 && tgt == u_tv.y ? u_c2 : u_c1, a);`);
def('virus', 'travel', 'ALL', [1, .6], .55, [.55, .4, .6, .6, .5, .5, .7, .9], 2, `
  float df = length(WP - u_focus);
  float front = max(bp - u_t0, 0.) * .55;
  float inf = 1. - smoothstep(front - .15, front, df);
  float tex = fbm(C * 2.5 + T * .3 + SEED * 7.);
  float edge = exp(-abs(df - front) * 9.) * 1.6;
  vec3 c = mix(u_c2, u_c1, tex) * inf * (.25 + .9 * pow(tex, 2.) * (.7 + .8 * kk)) + u_ca * edge * smoothstep(0., .2, front);
  if(u_edge == 1) return tube(c, 1.);
  return c;`);
def('ignite', 'travel', 'ALL', [.8, 1], .75, [.75, .6, .4, .5, .7, .3, .4, .3], 1, `
  float n = floor(bu * u_N * 1.05 + .5);
  float lit = step(u_ord, n - .5);
  float rate = bu > .66 ? 4. : bu > .33 ? 2. : 1.;
  float fl_ = exp(-fract(bp * rate) * 4.);
  float a = lit * (.3 + .9 * fl_) + .02;
  return lightUp(pal(u_ord / max(u_N, 1.) * .5 + bu * .5), a);`, { moment: 'build', momentOnly: 1 });
def('shockwave', 'travel', 'ALL', [1, 1], 1, [.95, .7, .6, .6, .8, .3, .4, .3], 1, `
  float age = max(bp - u_t0, 0.);
  float df = length(WP - u_focus);
  float front = age * 3.2;
  float ring = exp(-abs(df - front) * 3.5) * 2.2 * exp(-age * .25);
  float hold = step(df, front) * (.35 + 1.1 * pls(4.) * (.6 + .5 * kk));
  vec3 c = u_ca * ring + pal(df * .2 + floor(bp) * .5) * hold;
  if(u_edge == 1) return tube(c, 1.);
  return c * (.45 + .8 * exp(-E / max(u_inset * .5, 1.)));`, { moment: 'drop', momentOnly: 1 });
def('spotlight', 'travel', 'ALL', [1, .8], .15, [.15, .5, .1, .2, .2, .2, .4, .6], 1, `
  float df = length(WP - u_focus);
  float a = exp(-df * df * 1.6) * (.9 + .25 * sin(bp / 8. * TAU)) + .015;
  return lightUp(mix(u_c1, u_c2, exp(-df * 2.)), a);`, { moment: 'breakdown', momentOnly: 1, wander: 1 });
def('groupalt', 'travel', 'ALL', [.5, 1], .7, [.7, .5, .5, .4, .9, .2, .5, 0], 1, `
  float g = mod(u_ord, 2.);
  float a = .04 + 1.25 * (g < .5 ? kk : max(sn, kk * .15));
  return lightUp(g < .5 ? u_c1 : u_c2, a);`);
def('waterlevel', 'travel', 'ALL', [1, .6], .55, [.55, .6, .2, .5, .4, .3, .3, .8], 1, `
  float lvl = .05 + 2.7 * max(bu, .2 + .15 * sin(bp * .0625 * PI));
  float surf = lvl + .05 * sin(WS * 3. + T * 2.) * (1. + 2. * kk) + .025 * sin(WS * 7. - T * 3.);
  float below = 1. - smoothstep(surf - .01, surf + .01, WP.y);
  vec3 c = mix(u_c1, u_c2, clamp(WP.y / max(lvl, .1), 0., 1.)) * below * (.2 + .5 * WP.y / max(lvl, .1)) + u_ca * exp(-abs(WP.y - surf) * 40.) * 1.4;
  if(u_edge == 1) return tube(c, 1.);
  return c;`, { moment: 'build' });
def('scanner', 'travel', 'ALL', [.6, 1], .6, [.6, .5, .4, .3, .7, .2, .6, 0], 1, `
  float pos = abs(fract(bp / 8. + SEED) * 2. - 1.) * u_rperim;
  float d = abs(WS - pos);
  float a = exp(-d * 4.) * 1.7 + exp(-d * 1.) * .12 + .02;
  return lightUp(mix(u_c1, u_ca, exp(-d * 10.)), a);`);
})();
