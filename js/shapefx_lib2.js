// aeiou visualizer - SHAPE EFFECT LIBRARY (part 2: extended set)
(function(){
const def = AEIOU.SHAPEFX_DEF;
if(!def) return;

// ============================================================ EDGE / BORDER
def('heartbeat', 'edge', 'EDGE PANEL:.4 ROUND:.6 IRREGULAR:.5 ACCENT:.9', [.8, .8], .5, [.5, .5, .3, .3, .8, .2, .5, .4], 1, `
  float f = fract(bp);
  float I = exp(-f * 9.) * 1.3 + exp(-max(f - .22, 0.) * 9.) * step(.22, f) * .8 + .06;
  return tube(mix(u_c1, u_c2, f), I * (.7 + .5 * bb));`);
def('halfalt', 'edge', 'EDGE IRREGULAR:.6 PANEL:.3', [.5, 1], .65, [.65, .5, .5, .3, .9, .2, .5, 0], 1, `
  float h = step(.5, fract(TRX + SEED));
  float on = abs(h - mod(floor(bp), 2.)) < .5 ? 1. : 0.;
  return tube(h > .5 ? u_c1 : u_c2, on * (.3 + 1.2 * pls(3.)) + .04);`);
def('quarter', 'edge', 'EDGE IRREGULAR:.6 PANEL:.3', [.5, 1], .6, [.6, .5, .5, .3, .9, .2, .5, 0], 1, `
  float qd = floor(fract(TRX + SEED) * 4.);
  float on = step(abs(qd - mod(floor(bp) * DIR + 8., 4.)), .5);
  return tube(pal(qd * .25), on * (.35 + 1.2 * pls(3.)) + .04);`);
def('boomerang', 'edge', 'EDGE PANEL:.3 ROUND:.4', [.9, .8], .55, [.55, .6, .3, .4, .6, .3, .3, .4], 1, `
  float tri = abs(fract(bp * .25) * 2. - 1.);
  float x = abs(TRX - .5) * 2.;
  float d = abs(x - tri);
  return tube(mix(u_c2, u_c1, exp(-d * 6.)), exp(-d * TRL / (u_bw * 16.)) * (1.3 + .7 * kk) + .03);`);
def('converge', 'edge', 'EDGE PANEL:.3', [.6, 1], .7, [.7, .6, .4, .4, .8, .2, .4, .1], 1, `
  float pr = fract(bp * .25);
  float x = abs(TRX - .5) * 2.;
  float head = exp(-abs(x - (1. - pr)) * TRL / (u_bw * 8.)) * 1.6;
  float burst = exp(-fract(bp * .25 + .25 / 4.) * 10.) * exp(-x * 4.) * step(.75, fract(bp * .25 - .01)) ;
  float lit = step(1. - pr, x) * .35;
  return tube(mix(u_c1, u_ca, head * .3), head + lit + burst * 2. + exp(-fract(bp * .25) * 12.) * exp(-x * 3.) * 1.5);`);
def('stutter', 'edge', 'EDGE PANEL:.3', [.4, 1], .8, [.8, .4, .9, .5, .8, .3, .8, 0], 1, `
  float q = floor(bp * 4.);
  float blk = floor(TRX * (6. + 10. * h11(q)));
  float on = step(.4 - .3 * sn, h11(blk * 3.7 + q));
  float sh = h11(blk + q * 1.3);
  return tube(sh < .5 ? u_c1 : sh < .85 ? u_c2 : u_ca, on * (.4 + 1.1 * exp(-fract(bp * 4.) * 4.)) + .03);`);
def('bounce', 'edge', 'EDGE PANEL:.3', [.7, .9], .6, [.6, .6, .3, .3, .8, .2, .3, .3], 1, `
  float b = floor(bp), f = fract(bp);
  float a0 = h11(b + SEED), a1 = h11(b + 1. + SEED);
  float pos = mix(a0, a1, f * f * (3. - 2. * f));
  float d = abs(TRX - pos); d = min(d, 1. - d);
  float sq = 1. + 2. * pls(8.);
  return tube(mix(u_c1, u_ca, pls(6.)), exp(-d * TRL / (u_bw * 3. * sq)) * 1.9 + exp(-d * 8.) * .15 + .03);`);
def('snake', 'edge', 'EDGE PANEL:.35 ROUND:.5 IRREGULAR:.5', [1, .5], .6, [.6, .6, .3, .5, .4, .5, .4, .8], 1, `
  float len = .2 + .5 * bu + .1 * bb;
  float d = fract(DIR * (bp * .1875 + SEED - TRX));
  float body = smoothstep(len, len * .7, d) * (.5 + .5 * sin(d * 60. - T * 8.));
  float head = exp(-d * TRL / (u_bw * 2.5)) * 2.;
  return tube(pal(d * 2. + T * .05), body * (.8 + .4 * kk) + head + .025);`);
def('dna', 'edge', 'EDGE PANEL:.25', [1, .4], .5, [.5, .6, .2, .6, .4, .5, .3, .9], 1, `
  float ph = TRX * TRL / (u_bw * 9.) - T * 2.5 * DIR;
  float y1 = sin(ph) * .75, y2 = -y1;
  float x = u_edge == 1 && u_quad == 1 && u_nh < 3 ? TRS : (ACR * 2. - 1.);
  float d1 = abs(x - y1), d2 = abs(x - y2);
  float rung = step(.8, fract(ph / PI * 2.)) * step(abs(x), abs(y1)) * .35;
  vec3 c = u_c1 * exp(-d1 * d1 * 50.) * (1. + .6 * step(0., cos(ph))) + u_c2 * exp(-d2 * d2 * 50.) * (1. + .6 * step(0., -cos(ph))) + u_ca * rung;
  if(u_edge == 1){ GLOW += c * exp(-max(SD, 0.) / (u_bw * 2.5)) * .3 * (1. - COV); return c * (.8 + .4 * kk); }
  return tube(u_c1, exp(-abs(sin(ph)) * 3.) * 1.2 + .05);`);
def('bitblocks', 'edge', 'EDGE', [.4, 1], .7, [.7, .4, .7, .6, .8, .2, .7, 0], 1, `
  float sp = u_bw * 5.;
  float cell = floor(TRX * TRL / sp + bp * 2. * DIR);
  float on = step(.5, h11(cell * 1.7 + floor(cell / 8.) * SEED));
  float f = fract(TRX * TRL / sp + bp * 2. * DIR);
  float blk = smoothstep(0., .12, f) * (1. - smoothstep(.78, .9, f));
  return tube(mix(u_c1, u_c2, step(.8, h11(cell))), on * blk * (.6 + .7 * hh + .4 * kk) + .02);`);
def('standing', 'edge', 'EDGE PANEL:.35 ROUND:.5 IRREGULAR:.5', [1, .6], .45, [.45, .6, .2, .4, .3, .4, .3, .6], 1, `
  float k = 3. + floor(VAR * 4.);
  float v = abs(sin(TRX * PI * k * 2. + bb * 2.)) * abs(sin(T * 2. + bp * .5 * PI));
  return tube(pal(v * .4 + TRX), .1 + 1.2 * v * (.7 + .5 * kk));`, { gath: 1 });
def('acidwiggle', 'edge', 'EDGE PANEL:.4', [1, .8], .7, [.7, .6, .5, .5, .5, 1, .5, .6], 1, `
  float amp = .15 + .85 * ac;
  float w = sin(TRX * TRL / (u_bw * (2. + 4. * (1. - ac))) - T * 18.) * amp;
  float x = u_edge == 1 && u_quad == 1 && u_nh < 3 ? TRS : (ACR * 2. - 1.);
  if(u_edge == 1){ float d = abs(x - w); vec3 c = mix(u_c1, u_ca, ac) * (exp(-d * d * 70.) * 1.6 + .05); GLOW += c * exp(-max(SD, 0.) / (u_bw * 2.5)) * .3 * (1. - COV); return c; }
  float e2 = abs(SD - w * u_bw * 3.);
  float I = (1. - smoothstep(u_bw * .35, u_bw * .35 + 1., e2)) * 1.5 + exp(-e2 / u_bw) * .35;
  GLOW += mix(u_c1, u_ca, ac) * I * (1. - COV);
  return mix(u_c1, u_ca, ac) * I;`, { route: { warp: 'acid' } });
def('metronome', 'edge', 'FRAME IRREGULAR:.7 PANEL:.4 STRIP:.6', [.5, 1], .5, [.5, .5, .3, .2, .9, .2, .5, 0], 1, `
  float b = mod(floor(bp), 4.);
  float pos = (b + .5) / 4.;
  float d = abs(fract(TRX + SEED) - pos); d = min(d, 1. - d);
  float on = exp(-d * TRL / (u_bw * 5.)) * (.4 + 1.4 * pls(4.)) * (b < .5 ? 1.4 : 1.);
  return tube(b < .5 ? u_ca : u_c1, on + .04);`);
def('doppler', 'edge', 'EDGE PANEL:.3 ROUND:.4', [.9, .9], .6, [.6, .6, .3, .4, .6, .3, .4, .4], 1, `
  float x = DIR * (bp * .375 + SEED - TRX);
  float d = fract(x), dd = min(d, 1. - d);
  vec3 c = d < .5 ? u_c1 : u_c2;
  return tube(c, exp(-dd * 9.) * (1.2 + kk) + exp(-dd * TRL / (u_bw * 2.)) * 1.2 + .03);`);
def('gradpivot', 'edge', 'EDGE PANEL:.4 ROUND:.6 IRREGULAR:.6', [.9, .7], .3, [.3, .6, .1, .3, .3, .3, .3, .5], 1, `
  float v = .5 + .5 * sin((TRX - T * .03) * TAU + sin(T * .2) * 2.);
  return tube(mix(u_c1, u_c2, v), .35 + .5 * v + .35 * kk);`, { gath: 1 });
def('strobeseg', 'edge', 'EDGE IRREGULAR:.5', [.3, 1], .95, [.95, .6, .8, .5, 1, .2, .7, 0], 1, `
  float q = floor(bp * 2.);
  float on = mod(SEGI + q, 2.);
  return tube(mix(u_c1, vec3(1.), .2), on * exp(-fract(bp * 2.) * 5.) * 1.7 + .03);`, { moment: 'drop' });
def('trace2', 'edge', 'EDGE PANEL:.35 ROUND:.5 IRREGULAR:.5', [.7, 1], .6, [.6, .6, .3, .3, .7, .2, .4, .1], 1, `
  float pr = fract(bp * .125) * 1.1;
  float o_ = fract(TRX - SEED); float d1 = o_, d2 = 1. - o_;
  float drawn = step(d1, pr * .5) + step(d2, pr * .5);
  float heads = exp(-abs(d1 - pr * .5) * TRL / (u_bw * 2.)) + exp(-abs(d2 - pr * .5) * TRL / (u_bw * 2.));
  return tube(mix(u_c1, u_c2, step(.5, o_)), min(drawn, 1.) * (.45 + .4 * kk) + heads * 1.8 + .02);`);
def('ruler', 'edge', 'EDGE', [.4, 1], .5, [.5, .5, .4, .4, .8, .2, .5, 0], 1, `
  float sp = u_bw * 4.;
  float s = TRX * TRL / sp; float k = floor(s);
  float tick = 1. - smoothstep(.1, .2, abs(fract(s) - .5) * -1. + .5);
  float major = step(mod(k, 4.), .5);
  float tw = .3 + .7 * step(.6 - .4 * hh, h11(k + floor(T * 16.)));
  return tube(major > .5 ? u_c1 : u_c2, tick * tw * (major > .5 ? 1.3 : .6) * (.6 + .6 * kk) + .02);`);
def('runlightning', 'edge', 'EDGE PANEL:.35 ROUND:.4 IRREGULAR:.5', [.5, 1], .85, [.85, .5, .8, .5, .8, .3, .8, .1], 1, `
  float age = fract(bp * .5);
  float f = step(.5, mod(floor(bp), 2.)) * 0. + exp(-age * 7.);
  float jag = step(.45, n1(TRX * TRL / (u_bw * 6.) + floor(bp) * 3.));
  return tube(mix(u_c1, vec3(.9, .92, 1.), .3), (.15 + 1.8 * jag * f) * (.6 + .6 * sn) + .03);`);
def('kickstep', 'edge', 'EDGE PANEL:.3 ROUND:.4', [.6, 1], .7, [.7, .5, .5, .4, .9, .2, .5, 0], 1, `
  float pos = fract((floor(bp) + smoothstep(0., .25, bt)) * (.125 + .125 * floor(VAR * 2.)) * DIR + SEED);
  float d = abs(TRX - pos); d = min(d, 1. - d);
  return tube(pal(floor(bp) * .25), exp(-d * TRL / (u_bw * 6.)) * (1.2 + .8 * kk) + exp(-d * 10.) * .2 + .03);`);
def('glowrim', 'edge', 'EDGE PANEL:.5 ROUND:.7 IRREGULAR:.6 LARGE:.5 ACCENT:.8', [.8, .9], .2, [.2, .5, .1, .2, .3, .2, .4, .3], 1, `
  return tube(pal(T * .03 + TRX * .2), .45 + .25 * sin(T * .7) + .3 * kk);`, { gath: 1 });

// ============================================================ FILL
def('caustics', 'fill', 'FILLS', [1, .5], .4, [.4, .6, .2, .6, .3, .3, .3, .9], 2, `
  vec2 p = C * 2.2; float c = 0.;
  for(int i = 0; i < 3; i++){ float fi = float(i); p += vec2(sin(p.y * 1.3 + T * (.6 + fi * .2)), cos(p.x * 1.1 - T * (.5 + fi * .15))) * .45; c += .9 / (1. + 9. * abs(sin(p.x + p.y))); }
  c = pow(c * .55, 2.2) * 1.6;
  return mix(u_c1 * .25, u_c2, clamp(c, 0., 1.)) * c * (.9 + .5 * bb) + u_ca * pow(c, 3.) * .3;`, { gath: 1 });
def('metaballs', 'fill', 'FILLS', [1, .5], .45, [.45, .6, .1, .5, .3, .4, .3, 1], 1, `
  float f = 0.;
  for(int i = 0; i < 6; i++){ float fi = float(i); vec2 o_ = vec2(sin(T * (.3 + fi * .07) + fi * 2.), cos(T * (.25 + fi * .05) + fi * 1.3)) * HW * .7; f += (.08 + .05 * bb) / dot(C - o_, C - o_); }
  float iso = smoothstep(.9, 1.05, f);
  float rim = exp(-abs(f - 1.) * 4.) ;
  return mix(u_c1, u_c2, clamp(f * .3, 0., 1.)) * (iso * .55 + rim * .8) * (.8 + .4 * kk);`, { gath: 1 });
def('bolt', 'fill', 'FILLS', [.6, 1], .8, [.8, .5, .8, .5, .7, .3, .8, .2], 1, `
  float k = floor(u_hitc);
  float x0 = (h11(k + SEED) - .5) * HW.x * 1.2;
  float y = C.y / HW.y;
  float x = x0 + (fbm(vec2(y * 3., k * 1.7)) - .5) * .9 + (fbm(vec2(y * 12., k)) - .5) * .25;
  float age = fract(bp * 2.);
  float b = exp(-abs(C.x - x) * 45.) * sn * 2. + exp(-abs(C.x - x) * 6.) * sn * .3;
  return mix(u_c1, vec3(.92, .93, 1.), .35) * b + u_c2 * .03;`);
def('strobeblocks', 'fill', 'PANEL LARGE:1 IRREGULAR:.6', [.4, 1], .85, [.85, .5, .7, .6, .9, .2, .6, 0], 1, `
  vec2 n = max(floor(HW * 2.5), vec2(1.));
  vec2 g = (C + HW) / (2. * HW) * n, id = floor(g), f = fract(g);
  float q = floor(bp * 4.);
  float on = step(.78, h21(id + q * 1.37));
  float e_ = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y));
  return mix(u_c1, u_c2, step(.5, h21(id * 2.1))) * on * smoothstep(.02, .06, e_) * exp(-fract(bp * 4.) * 3.) * (.7 + .7 * hh);`);
def('laserbars', 'fill', 'FILLS', [.5, 1], .8, [.8, .6, .5, .4, .8, .2, .4, 0], 1, `
  float a = (h11(floor(bp * .5) + SEED) - .5) * 1.2;
  vec2 p = rot(a) * C;
  float v = p.y * 2.5 + bp * DIR;
  float d = abs(fract(v) - .5), aa = fwidth(v);
  float l = 1. - smoothstep(.03 - aa, .03 + aa, d);
  return pal(floor(v) * .5) * (l * 1.4 + exp(-d * 12.) * .15) * (.6 + .7 * kk);`);
def('crosshatch', 'fill', 'FILLS', [.5, .9], .45, [.45, .5, .5, .5, .6, .2, .5, .1], 1, `
  vec2 p1 = rot(T * .05) * C, p2 = rot(-T * .07 + 1.) * C;
  float v1 = p1.x * 6., v2 = p2.x * 6.;
  float l1 = 1. - smoothstep(.04, .04 + fwidth(v1) * 1.2, abs(fract(v1) - .5) * -1. + .5);
  float l2 = 1. - smoothstep(.04, .04 + fwidth(v2) * 1.2, abs(fract(v2) - .5) * -1. + .5);
  return u_c1 * l1 * .7 + u_c2 * l2 * .7 + u_ca * l1 * l2 * (.6 + kk);`);
def('godrays', 'fill', 'FILLS', [1, .6], .45, [.45, .6, .2, .4, .3, .3, .4, .6], 1, `
  vec2 o_ = vec2(0., -HW.y * 1.05);
  vec2 d = C - o_;
  float a = atan(d.x, d.y);
  float r = pow(vn(vec2(a * 9. + T * .3, T * .2)), 2.) + .3 * pow(vn(vec2(a * 23. - T * .4, 3.)), 3.);
  return mix(u_c1, u_c2, length(d) / (2. * HW.y)) * r * exp(-length(d) * .5) * (1. + .6 * bb);`, { gath: 1 });
def('sunburst', 'fill', 'SQUARE:1 ROUND:1.2 PANEL:.6 LARGE:.6', [.8, .8], .6, [.6, .7, .3, .4, .6, .3, .3, .3], 1, `
  float N = 12. + 4. * floor(VAR * 3.);
  float v = ANG / TAU * N + bp * .25 * DIR;
  float w = abs(fract(v) - .5), aa = fwidth(v);
  float wedge = 1. - smoothstep(.25 - aa, .25 + aa, w);
  return pal(floor(v) * .5 / N * 2.) * wedge * smoothstep(.0, .3, R) * (.45 + .7 * kk) + u_ca * exp(-R * 8.);`);
def('dotgrid', 'fill', 'FILLS', [.6, .9], .45, [.45, .5, .3, .5, .7, .2, .4, .2], 1, `
  float cs = .22;
  vec2 g = C / cs, id = floor(g), l = fract(g) - .5;
  float w = exp(-abs(fract(length(id * cs) * .5 - bp * .25) - .5) * 6.);
  float rad = .12 + .22 * w * (.6 + .6 * kk);
  return pal(length(id) * .05 + bp * .02) * (1. - smoothstep(rad - AAc / cs, rad + AAc / cs, length(l))) * (.4 + .8 * w);`);
def('flowlines', 'fill', 'FILLS', [1, .4], .4, [.4, .5, .2, .7, .2, .4, .4, 1], 2, `
  float a = fbm(C * .8 + T * .05) * TAU * 1.5;
  vec2 dir_ = vec2(cos(a), sin(a));
  float v = dot(C, vec2(-dir_.y, dir_.x)) * 5. + fbm(C * 1.5 - T * .1) * 2.;
  float l = 1. - smoothstep(.06, .06 + fwidth(v) * 1.5, abs(fract(v) - .5) * -1. + .5);
  float pulse_ = .5 + .5 * sin(dot(C, dir_) * 6. - T * 4.);
  return pal(a * .1) * l * (.4 + .7 * pulse_) * (.8 + .4 * bb);`);
def('mosaic', 'fill', 'FILLS', [.6, .8], .55, [.55, .6, .4, .6, .7, .2, .4, .3], 1, `
  vec2 n = max(floor(HW * 4.), vec2(2.));
  vec2 g = (C + HW) / (2. * HW) * n, id = floor(g), f = fract(g);
  float h = h21(id + floor(bp * .5) * 3.3);
  float e_ = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y));
  vec3 c = h < .4 ? u_c1 : h < .75 ? u_c2 : h < .82 ? u_ca : vec3(0.);
  return c * smoothstep(.03, .08, e_) * (.35 + .7 * pls(2.5) * step(.5, h21(id + floor(bp))));`);
def('cornerrings', 'fill', 'PANEL LARGE:1 IRREGULAR:.8', [.8, .9], .55, [.55, .6, .3, .4, .7, .3, .4, .3], 1, `
  float r = DV / max(u_cpx, 1.);
  float v = r * 4. - bp * .5 * DIR;
  float l = 1. - smoothstep(.08, .08 + fwidth(v) * 1.3, abs(fract(v) - .5) * -1. + .5);
  return pal(floor(v) * .25) * l * (.6 + .6 * kk);`);
def('zoomgrid', 'fill', 'FILLS', [.5, 1], .65, [.65, .5, .4, .4, .8, .2, .5, 0], 1, `
  float z = 3. + 1.5 * exp(-bt * 4.) * kk;
  vec2 g = C * z; vec2 f = abs(fract(g) - .5); vec2 aa = fwidth(g) * 1.3;
  float l = max(smoothstep(.47 - aa.x, .47, f.x), smoothstep(.47 - aa.y, .47, f.y));
  float cell = step(.85, h21(floor(g) + floor(bp))) * pls(3.);
  return u_c1 * l * .8 + u_c2 * cell * .7;`);
def('wormhole', 'fill', 'SQUARE:1 ROUND:1.2 PANEL:.8 LARGE:.6', [1, .5], .7, [.7, .5, .4, .7, .4, .6, .6, .7], 1, `
  float z = 1. / (R + .08);
  float a = ANG + z * .3 * (1. + ac) + T * .3 * DIR;
  float v = sin(a * 6.) * .5 + .5;
  float rings = .5 + .5 * sin(z * 3. - T * 6. - bp);
  return mix(u_c1, u_c2, v) * pow(v * rings, 2.) * smoothstep(0., .5, R) * 1.5 * (.7 + .5 * bb) + u_ca * exp(-R * 10.) * .8;`);
def('heatmap', 'fill', 'FILLS', [.8, .6], .5, [.5, .6, .4, .6, .4, .4, .5, .7], 2, `
  float n = fbm(C * 1.2 + vec2(T * .2, -T * .15)) + .3 * bb;
  float k_ = smoothstep(.45, .9, n);
  return mix(u_c2, u_c1, k_) * pow(k_, 2.5) * .9 + u_ca * pow(smoothstep(.75, 1., n), 3.) * .6;`);
def('sparkfield', 'fill', 'FILLS', [.8, .9], .5, [.5, .7, .4, .7, .7, .3, .3, .5], 1, `
  vec2 g = C * 7., id = floor(g); vec2 o_ = h22(id) - .5;
  float tw = step(.86 - .14 * hh, h21(id + floor(T * 12.)));
  float d = length(fract(g) - .5 - o_ * .6);
  return mix(u_c1, u_ca, h21(id)) * tw * exp(-d * 18.) * 2.2 + u_c2 * .02;`);
def('ribbons', 'fill', 'FILLS', [1, .4], .45, [.45, .6, .1, .5, .2, .4, .2, .9], 1, `
  vec3 c = vec3(0.);
  for(int i = 0; i < 4; i++){
    float fi = float(i);
    float y = sin(C.x * (1.2 + fi * .3) + T * (.5 + fi * .1) + fi * 2.) * HW.y * .6 + cos(C.x * .7 - T * .3 + fi) * .2;
    float d = abs(C.y - y);
    c += pal(fi * .25 + T * .02) * (exp(-d * 28.) * .9 + exp(-d * 5.) * .12);
  }
  return c * (.8 + .5 * bb);`, { gath: 1 });
def('laserfan', 'fill', 'PANEL LARGE:1 SQUARE:.8', [.5, 1], .8, [.8, .6, .4, .4, .8, .2, .4, 0], 1, `
  vec2 o_ = vec2(0., -HW.y);
  vec2 d = C - o_;
  float a = atan(d.x, d.y);
  float n = 7. + 2. * floor(VAR * 3.);
  float sw = sin(T * .8 + bp * .125 * PI) * .6;
  float v = (a - sw) / 1.6 * n;
  float l = exp(-(.5 - abs(fract(v) - .5)) * (12. + 8. * kk)) * 1.2;
  return pal(floor(v) * .2) * l * smoothstep(0., .3, length(d)) * 1.3 * (.6 + .6 * kk);`);
def('strata', 'fill', 'FILLS', [.6, .9], .45, [.45, .5, .4, .5, .6, .2, .5, .3], 1, `
  float n = 5. + floor(VAR * 5.);
  float y = (C.y / HW.y * .5 + .5) * n, id = floor(y);
  float off = sin(T * .3 * (h11(id) - .5) * 4. + id) * .5 + bp * .25 * (h11(id * 3.) - .5);
  float v = fract(C.x * .6 + off);
  float e_ = min(fract(y), 1. - fract(y));
  return pal(id * .2 + v * .3) * smoothstep(.04, .12, e_) * (.15 + .7 * v * v) * (.7 + .5 * pls(3.) * step(.5, h11(id + floor(bp))));`);
def('plasma', 'fill', 'FILLS', [1, .4], .45, [.45, .7, .2, .7, .2, .5, .2, .8], 1, `
  float v = sin(C.x * 3. + T) + sin(C.y * 3.3 - T * 1.2) + sin((C.x + C.y) * 2.4 + T * .7) + sin(R * 4. - T * 1.5);
  return pal(v * .18 + T * .03) * (.35 + .25 * v) * (.8 + .5 * bb);`, { gath: 1 });
def('oscillo', 'fill', 'PANEL_WIDE:1.2 LARGE:1 SQUARE:.8 PANEL_TALL:.5 STRIP:.6', [.7, .9], .55, [.55, .6, .3, .4, .6, .3, .4, .3], 1, `
  float x = C.x / HW.x * .5 + .5;
  float a = specAt(x) * .9;
  float y = sin(C.x * 9. - T * 9.) * a * HW.y * .6 + sin(C.x * 23. + T * 13.) * a * HW.y * .2;
  float d = abs(C.y - y);
  return mix(u_c1, u_ca, a) * (exp(-d * 40.) * 1.6 + exp(-d * 6.) * .2) + u_c2 * ln(C.y, .006) * .25;`);
def('waves', 'fill', 'FILLS', [.9, .6], .45, [.45, .6, .2, .5, .4, .4, .3, .6], 1, `
  float n = 6.;
  float y = (C.y / HW.y * .5 + .5) * n, id = floor(y);
  float w = sin(C.x * (2. + id * .4) + T * 2. + id) * (.25 + .25 * bb);
  float d = abs(fract(y) - .5 - w);
  return pal(id / n) * exp(-d * 30.) * 1.3;`);
def('smoke', 'fill', 'FILLS', [1, .5], .2, [.2, .4, .2, .5, .1, .3, .5, .9], 2, `
  vec2 p = C * .9 + vec2(0., -T * .15);
  float n = fbm(p + fbm(p * 1.3 + T * .05) * 1.5);
  float y = C.y / HW.y * .5 + .5;
  return mix(u_c1, u_c2, n) * pow(n, 3.) * 1.4 * (1.1 - y * .5);`, { gath: 1 });
def('kaltunnel', 'fill', 'SQUARE:1 ROUND:1.2 PANEL:.7 LARGE:.6', [1, .5], .7, [.7, .6, .3, .7, .4, .6, .5, .6], 2, `
  float z = .6 / (R + .05) + T * .8;
  float N = 6.;
  float a = abs(mod(ANG + T * .1, TAU / N) - PI / N) * N;
  vec2 tp = vec2(a, z);
  float g = abs(sin(tp.x * 3. + sin(tp.y * 2.))) * abs(sin(tp.y * 3.));
  return pal(z * .1 + a * .2) * pow(g, 1.5) * smoothstep(0., .4, R) * 1.4 * (.7 + .6 * kk);`);
def('interference', 'fill', 'FILLS', [.8, .7], .45, [.45, .5, .3, .5, .5, .4, .4, .5], 1, `
  vec2 a = vec2(-HW.x * .7, 0.), b = vec2(HW.x * .7, 0.);
  float v = sin(length(C - a) * 18. - T * 4.) * sin(length(C - b) * 18. - T * 4. * DIR);
  return mix(u_c1, u_c2, step(0., v)) * smoothstep(.2, .9, abs(v)) * .8 * (.8 + .5 * bb);`);

// ============================================================ ABSTRACT (composed)
def('kandinsky', 'abstract', 'PANEL LARGE:1 SQUARE:1.2', [.8, .7], .45, [.45, .7, .2, .5, .5, .3, .3, .5], 1, `
  float s = min(HW.x, HW.y) * .98;
  vec2 n = max(floor(2. * HW / s + .01), vec2(1.));
  vec2 g = (C + n * s * .5) / s, id = floor(g), l = (fract(g) - .5) * 2.;
  if(id.x < 0. || id.y < 0. || id.x >= n.x || id.y >= n.y) return vec3(0.);
  float r = length(l);
  float k = floor(r * 4.);
  float hsh = h21(id * 1.7 + k * 3.1 + floor(bp / 16.));
  vec3 c = hsh < .33 ? u_c1 : hsh < .66 ? u_c2 : u_ca;
  float ring = step(r, .95) * smoothstep(.0, .06, abs(fract(r * 4.) - .5) * -1. + .5 + .0);
  float pulse_ = .5 + .5 * sin(r * 6. - bp * PI * .5);
  return c * step(r, .95) * (.25 + .55 * pulse_) * (1. - smoothstep(.9 - AAc * 2., .95, r));`);
def('vasarely', 'abstract', 'SQUARE:1.2 PANEL:1 LARGE:1 ROUND:.8', [.7, .8], .5, [.5, .6, .3, .5, .6, .3, .4, .3], 1, `
  vec2 fc = vec2(sin(T * .2) * HW.x * .3, cos(T * .17) * HW.y * .3);
  vec2 d = C - fc; float r = length(d);
  float sph = .9 * min(HW.x, HW.y) * (.9 + .15 * bb);
  vec2 p = r < sph ? fc + d * (r / sph) * .55 + d * .45 * (1. - sqrt(max(0., 1. - r * r / (sph * sph)))) : C;
  float cs = min(HW.x, HW.y) / 4.;
  vec2 g = p / cs, l = fract(g) - .5;
  float sz = r < sph ? .36 : .28;
  float sh = mod(floor(g.x) + floor(g.y), 2.) < .5 ? length(l) - sz : max(abs(l.x), abs(l.y)) - sz;
  return mix(u_c2, u_c1, smoothstep(sph, 0., r)) * (1. - smoothstep(-AAc / cs * 2., AAc / cs * 2., sh)) * .9;`);
def('lewittarcs', 'abstract', 'SQUARE:1.2 PANEL:1 LARGE:1', [.6, .8], .4, [.4, .6, .2, .5, .5, .2, .3, .3], 1, `
  vec3 c = vec3(0.);
  for(int i = 0; i < 4; i++){
    vec2 cn = vec2(i == 0 || i == 3 ? -HW.x : HW.x, i < 2 ? -HW.y : HW.y);
    float r = length(C - cn);
    float v = r * 7. - bp * .25 * (mod(float(i), 2.) < .5 ? 1. : -1.);
    float l = 1. - smoothstep(.06, .06 + fwidth(v) * 1.2, abs(fract(v) - .5) * -1. + .5);
    c += pal(float(i) * .25) * l * .35;
  }
  return c * (.8 + .5 * kk);`);
def('linefield', 'abstract', 'PANEL LARGE:1.2 SQUARE:1', [.5, .9], .45, [.45, .5, .3, .4, .6, .2, .4, .1], 1, `
  vec2 qd = step(vec2(0.), C);
  float a = (qd.x + qd.y * 2.) * PI * .25;
  vec2 p = rot(a) * C;
  float dens = 8. + 18. * bu + 4. * floor(VAR * 2.);
  float v = p.x * dens;
  float l = 1. - smoothstep(.1, .1 + fwidth(v) * 1.2, abs(fract(v) - .5) * -1. + .5);
  float gap = LW * 2.;
  float edge = step(gap, abs(C.x)) * step(gap, abs(C.y));
  return pal((qd.x + qd.y * 2.) * .25) * l * edge * (.5 + .4 * pls(3.) * step(abs(qd.x + qd.y * 2. - mod(floor(bp), 4.)), .5));`);

// ============================================================ SHAPE-SPECIFIC
def('hyperspace', 'special', 'PANEL_TALL SQUARE:.8 PANEL_WIDE:.6 ROUND:.7', [.8, .9], .85, [.85, .6, .4, .7, .5, .4, .4, .3], 1, `
  float a = ANG, z = R;
  float id = floor(a * 40. / TAU);
  float sp = h11(id + SEED * 9.);
  float f = fract(z * .35 - T * (1. + 2. * bu + sp) );
  float streak = (1. - smoothstep(.0, .05 + .2 * sp, f)) * step(.55, sp) * smoothstep(0., .3, R);
  float lw = 1. - smoothstep(.15, .45, abs(fract(a * 40. / TAU) - .5));
  return mix(u_c1, u_c2, sp) * streak * lw * 1.8 + u_ca * exp(-R * 4.) * (.4 + kk);`, { kinds: 'door' });
def('dooropen', 'special', 'PANEL_TALL', [.8, .8], .6, [.6, .6, .3, .4, .5, .3, .4, .4], 1, `
  float open_ = .08 + .8 * max(bu, .5 + .5 * sin(bp / 32. * TAU - PI * .5)) * (.8 + .2 * kk);
  float x = (C.x / HW.x * .5 + .5);
  float hinge = DIR > 0. ? x : 1. - x;
  float slit = smoothstep(open_, open_ - .02, hinge);
  float rays = pow(vn(vec2(C.y * 5., T * .5)), 2.);
  return mix(u_ca, u_c1, hinge / max(open_, .01)) * slit * (.6 + .6 * rays) * 1.3 + u_c2 * exp(-abs(hinge - open_) * 40.) * .8;`, { kinds: 'door' });
def('synthsun', 'special', 'PANEL_WIDE SQUARE PANEL_TALL:.6', [.8, .9], .5, [.5, .8, .2, .4, .5, .2, .2, .2], 1, `
  vec2 sp = vec2(C.x, C.y - HW.y * .05);
  float r = length(sp) - min(HW.x, HW.y) * .62;
  float cuts = step(.0, sp.y) + step(.3, fract(sp.y * 7. + T * .4)) * step(sp.y, 0.);
  float sun = fl(r) * cuts;
  vec3 c = mix(u_c1, u_ca, smoothstep(-.6, .7, sp.y / min(HW.x, HW.y))) * sun;
  c += u_c2 * exp(-max(r, 0.) * 4.) * .25 * (1. + bb);
  float hz = -HW.y * .45;
  if(C.y < hz){ float z = 1. / (hz - C.y + .05); vec2 g = vec2(C.x * z * .4, z + bp * .5); vec2 f = abs(fract(g) - .5); vec2 aa = fwidth(g);
    c = u_c2 * max(1. - smoothstep(.02, .02 + aa.x * 1.5, .5 - f.x), 1. - smoothstep(.02, .02 + aa.y * 1.5, .5 - f.y)) * .9; }
  return c;`, { kinds: 'window pane' });
def('underwater', 'special', 'PANEL SQUARE ROUND:.7 LARGE:.6', [1, .5], .35, [.35, .5, .1, .5, .2, .3, .3, .9], 2, `
  vec2 p = C * 2.; float c = 0.;
  for(int i = 0; i < 3; i++){ p += vec2(sin(p.y + T * .7), cos(p.x - T * .6)) * .4; c += .7 / (1. + 8. * abs(sin(p.x + p.y))); }
  c = pow(c * .45, 3.);
  float y = C.y / HW.y * .5 + .5;
  float shafts = pow(vn(vec2(C.x * 4. + C.y * 1.5, T * .3)), 3.) * y;
  vec2 bq = vec2(C.x * 6., C.y * 3. - T * 1.2), bid = floor(bq);
  float bub = step(.9, h21(bid)) * (1. - smoothstep(.1, .14, abs(length(fract(bq) - .5) - .12)));
  return mix(u_c2 * .15, u_c1, y) * (.15 + c) + u_c2 * shafts * .7 + u_ca * bub * .7;`, { kinds: 'window pane', gath: 1 });
def('glassrain', 'special', 'PANEL SQUARE', [.8, .7], .35, [.35, .5, .3, .6, .4, .3, .5, .7], 2, `
  vec3 c = vec3(0.);
  vec2 g = C * 3., id = floor(g);
  for(int i = 0; i < 6; i++){ vec2 o_ = (h22(id + float(i) * 13.) - .5) * HW; float d = length(C - o_ * 1.3); c += pal(float(i) * .17) * exp(-d * 2.2) * .18; }
  vec2 dg = vec2(C.x * 9., C.y * 3. + T * .6 * (.5 + h11(floor(C.x * 9.)))); vec2 did = floor(dg);
  vec2 l = fract(dg) - .5;
  float drop_ = step(.6, h21(did)) * (1. - smoothstep(.12, .2, length(l * vec2(1., 2.4))));
  float trail = step(.6, h21(did)) * (1. - smoothstep(.04, .07, abs(l.x))) * step(0., l.y) * .3;
  return c + u_ca * drop_ * .9 + u_c1 * trail;`, { kinds: 'window pane', gath: 1 });
def('skyline', 'special', 'PANEL_WIDE PANEL SQUARE:.8', [.4, .9], .45, [.45, .5, .3, .5, .6, .2, .5, 0], 1, `
  float x = C.x * 3.;
  float bid = floor(x + T * .1);
  float h = .2 + .6 * h11(bid + SEED * 7.);
  float y = C.y / HW.y * .5 + .5;
  vec3 c = mix(u_c2 * .12, u_c1 * .05, y);
  if(y < h){ vec2 wg = vec2(fract(x + T * .1) * 5., y * 18.), wid = floor(wg);
    float win = step(.55, h21(wid + bid * 7. + floor(bp * .25))) * step(.2, fract(wg.x)) * step(.3, fract(wg.y));
    c = u_c2 * .02 + mix(u_c1, u_ca, step(.9, h21(wid + bid))) * win * (.5 + .5 * kk * step(.8, h21(wid))); }
  return c;`, { kinds: 'window pane' });
def('tableorbit', 'special', 'PANEL_WIDE SQUARE ROUND LARGE:.5', [1, .8], .5, [.5, .6, .2, .4, .5, .3, .3, .6], 1, `
  vec3 c = vec3(0.);
  for(int k = 0; k < 8; k++){
    float fk = float(k);
    float a = bp * .25 * PI * DIR - fk * .08;
    vec2 p = vec2(cos(a) * HW.x * .7, sin(a) * HW.y * .7);
    float d = length(C - p);
    c += pal(fk * .05) * exp(-d * (6. + 10. * (k == 0 ? 1. : 0.))) * (k == 0 ? 1.4 : .5 * (1. - fk / 8.));
  }
  return c * (.8 + .6 * kk) + u_c2 * .02;`, { kinds: 'table' });
def('dancefloor', 'special', 'PANEL_WIDE SQUARE LARGE:.8', [.6, 1], .8, [.8, .7, .4, .6, .9, .2, .3, 0], 1, `
  vec2 n = max(floor(HW * 3.), vec2(2.));
  vec2 g = (C + HW) / (2. * HW) * n, id = floor(g), f = fract(g);
  float lv = specAt((id.x + .5) / n.x);
  float on = step(h21(id + floor(bp)), lv * 1.1);
  float e_ = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y));
  return pal(h21(id) * .5 + floor(bp) * .25) * on * smoothstep(.04, .1, e_) * (.4 + .8 * pls(3.));`, { kinds: 'table' });
def('billiard', 'special', 'PANEL_WIDE SQUARE ROUND:.6', [.7, .8], .55, [.55, .6, .3, .3, .7, .2, .3, .3], 1, `
  vec3 c = u_c2 * .03;
  for(int i = 0; i < 3; i++){
    float fi = float(i);
    vec2 v = vec2(.37 + fi * .11, .29 + fi * .07) * (1. + fi * .2);
    vec2 p = abs(fract(v * bp * .25 + h22(vec2(fi, SEED)) ) * 2. - 1.) * 2. - 1.;
    p *= HW * .85;
    float d = length(C - p) - min(HW.x, HW.y) * .12;
    c += pal(fi * .33) * (fl(d) * .9 + exp(-max(d, 0.) * 9.) * .3);
  }
  return c * (.8 + .4 * kk);`, { kinds: 'table' });
def('dropripple', 'special', 'ROUND SQUARE:.7', [1, .6], .5, [.5, .6, .2, .4, .6, .3, .3, .8], 1, `
  float r = R / min(HW.x, HW.y);
  float age = fract(bp * .25);
  float c_ = 0.;
  for(int i = 0; i < 3; i++){ float ra = age * 1.4 - float(i) * .18; c_ += exp(-abs(r - ra) * 30.) * step(0., ra) * (1. - age); }
  float drop_ = exp(-r * 18.) * exp(-age * 8.) * 2.;
  return mix(u_c1, u_c2, r) * c_ * 1.3 + u_ca * drop_;`, { kinds: 'round' });
def('clockface', 'special', 'ROUND SQUARE:.6', [.4, .9], .4, [.4, .5, .2, .2, .8, .2, .4, .1], 1, `
  float r = R / min(HW.x, HW.y);
  float a = mod(PI * .5 - ANG, TAU);
  float ticks = step(.82, r) * step(r, .92) * (1. - smoothstep(.04, .07, abs(fract(a / TAU * 16.) - .5) * -1. + .5));
  float pos = floor(mod(bp, 16.)) / 16. * TAU;
  vec2 hd = vec2(sin(pos), cos(pos));
  float hand = (1. - smoothstep(.015, .03, sdSeg(C / min(HW.x, HW.y), vec2(0.), hd * .78)));
  float hand2 = (1. - smoothstep(.02, .035, sdSeg(C / min(HW.x, HW.y), vec2(0.), vec2(sin(bp / 64. * TAU), cos(bp / 64. * TAU)) * .5)));
  float lit = exp(-mod(a - pos, TAU) * 1.5) * step(r, .8) * .25;
  return u_c1 * ticks * (.5 + .9 * pls(4.)) + u_ca * hand * (1. + kk) + u_c2 * (hand2 * .8 + lit);`, { kinds: 'round' });
def('corona', 'special', 'ROUND', [1, .6], .6, [.6, .7, .4, .6, .4, .4, .3, .8], 2, `
  float r = R / min(HW.x, HW.y);
  float n = fbm(vec2(ANG * 3., r * 4. - T * 1.5)) ;
  float core = fl(r - .55);
  float flare = exp(-(r - .55) * (6. - 3. * n - 2. * bb)) * step(.55, r) * n * 1.5;
  float surf = fbm(C * 5. + T * .3);
  return u_ca * core * (.5 + .6 * surf) + mix(u_c1, u_c2, r) * flare;`, { kinds: 'round' });
def('vinyl', 'special', 'ROUND', [.5, .9], .5, [.5, .5, .3, .4, .7, .2, .4, .3], 1, `
  float r = R / min(HW.x, HW.y);
  float a = ANG - bp * .25 * PI;
  float groove = .5 + .5 * sin(r * 120.);
  float sheen = pow(abs(cos(a)), 12.) * .8;
  float label = fl(r - .3);
  vec3 c = vec3(.04) * groove + mix(u_c1, u_c2, .5 + .5 * sin(a)) * sheen * step(.3, r) * step(r, .97) * (.4 + .6 * groove);
  return mix(c, pal(floor(bp * .25) * .5) * (.6 + .5 * kk), label);`, { kinds: 'round' });
def('column', 'special', 'STRIP PANEL_TALL', [.8, .9], .7, [.7, .6, .3, .4, .6, .3, .4, .3], 1, `
  float y = u_asp > 1. ? UV.x : UV.y;
  float lvl = max(bu, .25 + .55 * bb) + .08 * kk;
  float fill_ = 1. - smoothstep(lvl - .01, lvl + .01, y);
  float bands = .7 + .3 * sin(y * 40. - T * 6.);
  return mix(u_c1, u_c2, y) * fill_ * bands + u_ca * exp(-abs(y - lvl) * 60.) * 1.6;`, { kinds: 'pillar edge' });
def('shelfvu', 'special', 'STRIP', [.5, 1], .7, [.7, .6, .4, .4, .8, .2, .4, 0], 1, `
  float x = abs(TRX - .5) * 2.;
  float lvl = clamp(.15 + .9 * max(bb, kk * .9), 0., 1.);
  float seg = step(.25, fract(x * 16.));
  float on = step(x, lvl) * seg;
  vec3 c = x < .6 ? u_c1 : x < .85 ? u_c2 : u_ca;
  return tube(c, on * 1.2 + .03);`, { kinds: 'shelf edge' });
def('helix', 'special', 'STRIP PANEL_TALL:.6', [1, .5], .55, [.55, .6, .2, .5, .4, .5, .3, .8], 1, `
  float y = (u_asp > 1. ? UV.x : UV.y);
  float x = (u_asp > 1. ? UV.y : UV.x) * 2. - 1.;
  float ph = y * 18. - T * 3. * DIR;
  float s1 = sin(ph), s2 = -s1;
  float d1 = abs(x - s1 * .8), d2 = abs(x - s2 * .8);
  float front1 = step(0., cos(ph));
  return u_c1 * exp(-d1 * d1 * 40.) * (.4 + .8 * front1) + u_c2 * exp(-d2 * d2 * 40.) * (.4 + .8 * (1. - front1)) + u_ca * step(.85, fract(ph / PI)) * step(abs(x), abs(s1) * .8) * .5;`, { kinds: 'pillar' });

// ============================================================ TRAVELLING / MULTI-SHAPE
def('cometpath', 'travel', 'ALL', [1, .9], .65, [.65, .6, .3, .4, .6, .3, .3, .4], 1, `
  float N = max(u_N, 1.);
  float head = mod(bp * .5, N);
  float d = mod(head - u_ord + N * 4., N);
  float a = d < 1. ? (1. - d) * 1.4 + .4 : exp(-(d - 1.) * 1.5) * .5;
  float sweep = fract(head);
  float w = u_edge == 1 ? TRX : (C.x / HW.x * .5 + .5);
  float inside_ = step(abs(d - .5), .5) * exp(-abs(w - sweep) * 5.) * 1.2;
  return lightUp(pal(u_ord / N * .5 + .2), a * .6 + inside_ + .02);`);
def('randomhop', 'travel', 'ALL', [.6, 1], .65, [.65, .5, .5, .4, .9, .2, .5, .1], 1, `
  float N = max(u_N, 1.);
  float k = floor(h11(floor(bp) * 1.31 + SEED) * N);
  float kp = floor(h11((floor(bp) - 1.) * 1.31 + SEED) * N);
  float a = step(abs(u_ord - k), .5) * (.4 + 1.3 * pls(3.)) + step(abs(u_ord - kp), .5) * .25 * exp(-bt * 2.) + .02;
  return lightUp(step(abs(u_ord - k), .5) > .5 ? u_c1 : u_c2, a);`);
def('domino', 'travel', 'ALL', [.7, 1], .7, [.7, .6, .4, .4, .8, .2, .4, .2], 1, `
  float N = max(u_N, 1.);
  float t = mod(bp * 2., N + 4.) - u_ord;
  float w = u_edge == 1 ? TRX : (C.x / HW.x * .5 + .5);
  float on = step(w, t) * step(t, N + 3.5 - u_ord + .0);
  float edge = exp(-abs(w - t) * 12.) * step(0., t) * step(t, 1.2) * 1.5;
  return lightUp(mix(u_c1, u_c2, u_ord / N), on * .5 + edge + .02);`);
def('heartroom', 'travel', 'ALL', [.8, .8], .5, [.5, .5, .3, .3, .8, .2, .5, .4], 1, `
  float df = length(WP - u_focus);
  float f = fract(bp - df * .15);
  float a = exp(-f * 9.) * 1.2 + exp(-max(f - .22, 0.) * 9.) * step(.22, f) * .7 + .03;
  return lightUp(mix(u_c1, u_c2, f), a);`);
def('cornerworld', 'travel', 'ALL', [.8, .9], .6, [.6, .5, .4, .4, .7, .3, .5, .2], 1, `
  float r = length(WP - vec3(0., 1.5, 0.));
  float v = r * 1.4 - bp * .5 * DIR;
  float ring = exp(-abs(fract(v) - .5) * 14.) * 1.3;
  return lightUp(pal(floor(v) * .3), ring * (.6 + .6 * kk) + .02);`);
def('altstrobe', 'travel', 'ALL', [.3, 1], .95, [.95, .6, .7, .5, 1, .2, .6, 0], 1, `
  float on = mod(u_ord + floor(bp * 2.), 2.);
  return lightUp(on > .5 ? u_c1 : u_c2, on * exp(-fract(bp * 2.) * 4.) * 1.5 + .03);`, { moment: 'drop' });
def('callresp', 'travel', 'ALL', [.7, 1], .6, [.6, .5, .4, .3, .8, .2, .4, .2], 1, `
  float grp = step(.5, fract(u_ss * .17 + .3)) ;
  float half_ = mod(floor(bp * .5), 2.);
  float on = 1. - abs(grp - half_);
  return lightUp(grp > .5 ? u_c1 : u_c2, on * (.3 + 1.1 * pls(3.)) + .03);`);
def('cascade', 'travel', 'ALL', [.8, .9], .6, [.6, .6, .3, .4, .6, .3, .4, .4], 1, `
  float h = 3.2 - WP.y;
  float pos = fract(bp * .125) * 4.;
  float a = exp(-abs(h - pos) * 3.) * 1.5 + exp(-max(pos - h, 0.) * 1.5) * step(h, pos) * .25 + .02;
  return lightUp(pal(WP.y * .2), a);`);
def('converge2', 'travel', 'ALL', [.6, 1], .7, [.7, .6, .4, .4, .8, .2, .4, .2], 1, `
  float N = max(u_N, 1.);
  float m = (N - 1.) * .5;
  float dist = abs(u_ord - m) / max(m, 1.);
  float pr = fract(bp * .25);
  float a = exp(-abs(dist - (1. - pr)) * 6.) * 1.3 + exp(-fract(bp * .25) * 8.) * step(dist, .2) * 1.5 + .03;
  return lightUp(mix(u_c1, u_ca, step(dist, .2)), a);`);
def('lightjump', 'travel', 'ALL', [.6, 1], .8, [.8, .5, .8, .5, .7, .3, .8, .2], 1, `
  float N = max(u_N, 1.);
  float k = floor(u_hitc);
  float a1 = floor(h11(k + SEED) * N), a2 = floor(h11(k * 1.7 + SEED + 3.) * N);
  float hit = max(step(abs(u_ord - a1), .5), step(abs(u_ord - a2), .5));
  float fl_ = hit * (.3 + 1.6 * sn * (.6 + .4 * h11(floor(T * 25.))));
  return lightUp(mix(u_c1, vec3(.9, .92, 1.), .3), fl_ + .03);`);
def('fireflies', 'travel', 'ALL', [1, .5], .35, [.35, .6, .2, .6, .3, .4, .3, .9], 2, `
  vec3 c = vec3(0.);
  for(int i = 0; i < 24; i++){
    float fi = float(i);
    float py = 1.5 + 1.2 * sin(T * (.17 + .04 * h11(fi * 3.)) + fi);
    float ps = mod(h11(fi) * u_rperim + T * .25 * (h11(fi * 7.) - .5) + .3 * sin(T * .3 + fi), u_rperim);
    float d = length(vec2(WS - ps, WP.y - py));
    c += pal(h11(fi)) * exp(-d * d * 60.) * (.6 + .6 * sin(T * 3. + fi)) * 1.5;
  }
  if(u_edge == 1) return tube(c, 1.);
  return c + lightUp(u_c2, .02);`, { flood: 1 });
def('orbitlight', 'travel', 'ALL', [1, .8], .5, [.5, .6, .3, .4, .4, .4, .3, .6], 1, `
  float s0 = fract(bp / 16. * DIR) * u_rperim;
  vec2 o_ = vec2(s0, 1.5 + .9 * sin(bp / 8. * PI));
  vec2 d = vec2(WS, WP.y) - o_; d.x = mod(d.x + u_rperim * .5, u_rperim) - u_rperim * .5;
  float a = exp(-dot(d, d) * 1.2) * 1.6 + .02;
  return lightUp(mix(u_c1, u_ca, exp(-dot(d, d) * 6.)), a * (.8 + .4 * kk));`);
def('rainworld', 'travel', 'ALL', [.8, .8], .5, [.5, .4, .4, .6, .5, .3, .6, .6], 1, `
  float col = floor(WS * 6.);
  float sp = 1. + h11(col);
  float y = WP.y * .5 + T * sp * .8 + h11(col * 3.) * 9.;
  float f = fract(y);
  float on = step(.5, h11(col * 7.7 + floor(y)));
  float a = on * exp(-f * 8.) * 1.6 + .02;
  return lightUp(mix(u_c1, u_c2, h11(col)), a);`);
def('perimframes', 'travel', 'ALL', [.8, 1], .6, [.6, .6, .3, .3, .7, .2, .4, .2], 1, `
  float pos = fract(bp / 8. * DIR) * u_rperim;
  float d = u_ss - pos; d = mod(d + u_rperim * .5, u_rperim) - u_rperim * .5;
  float a = exp(-abs(d) * 1.5) * 1.5;
  float edgeOnly = u_edge == 1 ? 1. : .35;
  return lightUp(pal(u_ss * .1), a * edgeOnly + .02);`);

// ============================================================ AI-TEXTURE FILLS (only when js/texlib.js has loaded textures)
def('texpan', 'tex', 'FILLS', [.8, .7], .4, [.4, .6, .3, .6, .3, .4, .4, .7], 1, `
  vec2 uv = C / (2. * max(HW.x, HW.y)) * (.8 + .1 * sin(T * .1)) + vec2(T * .01 * DIR, T * .006);
  vec3 c = texS(uv + .5).rgb;
  return c * (.55 + .5 * bb + .2 * kk);`, { tex: 1, gath: 1 });
def('texkaleido', 'tex', 'SQUARE:1.2 ROUND:1.2 PANEL:.8 LARGE:.8', [1, .4], .55, [.55, .7, .3, .7, .3, .5, .3, .8], 1, `
  float N = 6. + 2. * floor(VAR * 2.);
  float a = abs(mod(ANG + T * .05 * DIR, TAU / N) - PI / N);
  vec2 p = vec2(cos(a), sin(a)) * R * .35;
  vec3 c = texS(p + vec2(.5 + T * .01, .5)).rgb;
  return c * (.6 + .5 * kk) * smoothstep(1.2, .2, R / max(HW.x, HW.y));`, { tex: 1 });
def('texzoom', 'tex', 'FILLS', [.7, .8], .6, [.6, .6, .4, .6, .6, .3, .4, .5], 1, `
  float z = 1. - .12 * exp(-bt * 5.) * kk - .2 * fract(bp * .125);
  vec3 c = texS(C / (2. * max(HW.x, HW.y)) * z + .5).rgb;
  return c * (.5 + .7 * pls(3.));`, { tex: 1 });
def('textunnel', 'tex', 'FILLS', [1, .6], .7, [.7, .6, .4, .7, .4, .5, .5, .6], 1, `
  float z = .5 / (R + .1) + T * .3;
  vec2 uv = vec2(ANG / TAU * 2., z);
  vec3 c = texS(uv).rgb;
  return c * smoothstep(0., .5, R) * (.6 + .5 * bb);`, { tex: 1 });
def('texmirror', 'tex', 'PANEL LARGE:1 IRREGULAR:.6', [.8, .8], .45, [.45, .6, .3, .5, .4, .4, .4, .6], 1, `
  vec2 p = abs(C) / (2. * max(HW.x, HW.y));
  vec3 c = texS(p + vec2(.2 + .1 * sin(T * .05), .3)).rgb;
  return c * (.55 + .45 * bb + .25 * kk);`, { tex: 1 });
})();
