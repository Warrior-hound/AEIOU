// aeiou visualizer - generator expansion XVII: BUILD & RELEASE (names prefixed BR_)
// Patterns written around song STRUCTURE: tension gathers with u_build (0 -> 1 through a build-up) and is RELEASED on
// u_drop (1 at the drop, decaying over a few seconds); u_calm is 1 in breakdowns. Release motion uses (1 - u_drop) as
// the explosion clock (fast at first, then slowing, like real debris), gated by smoothstep(0, .06, u_drop) so it is
// invisible at rest. Every pattern also lives on its own at rest and in the groove (u_kick / u_bass).
// An energy core charging and shattering, a compressing spring that snaps, a total eclipse whose corona erupts, ice that
// freezes in breakdowns and bursts, burning fuses, a magnetic field, a closing bud that blossoms, gravity slingshots, a
// dam of light bars and an endless riser. Each entry is a family: u_gene picks the variant (>= 3 axes); u_seed is never
// used for discrete choices. Motion on u_mtime; per-beat changes only while u_hype is high.
window.AEIOU = window.AEIOU || {};

(function(){
const NEW = [
// ------------------------------------------------------------------ BR_CHARGE: an energy core gathering light - rings tighten and heat up through the build, shatter into flying arc shards on the drop
{ name: 'BR_CHARGE', style: 'graphic', energy: .65, cost: 2, prim: 1.0, sec: .5, xf: [4, 1, 0, 0, 0, 1, 0], fb: .3, zoom: 1.0,
  flv: [1, 1.1, 1.3], aff: [.7, .6, .4, .5, .7, .4, .5, .3], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float polyR(vec2 q, float n){
  float r = length(q);
  if(n < 2.5) return r;
  float s = TAU / n;
  return r * cos(mod(atan(q.y, q.x), s) - s * .5);
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float b = u_build, d = u_drop, dg = smoothstep(0., .06, d), fly = dg * (.1 + 1.1 * (1. - d));
  float N = 4. + floor(hS(1.) * 4.), sides = hS(2.) < .45 ? 0. : 3. + floor(hS(3.) * 4.);
  float dash = floor(hS(4.) * 3.), hue = hS(5.), alt = hS(6.) < .5 ? 1. : -1., nseg = 5. + floor(hS(7.) * 7.);
  float K = 24. + floor(hS(8.) * 4.) * 8.;
  float r = length(p), a = atan(p.y, p.x);
  float sq = 1. - .55 * b;                                                // the rings tighten toward the core
  vec3 col = vec3(0.);
  for(int i = 0; i < 8; i++){
    float fi = float(i); if(fi >= N) break;
    float dir = mod(fi, 2.) < .5 ? 1. : alt, fr = (fi + 1.) / N;
    vec2 q = rot(t * (.06 + .09 * hS(fi + 10.)) * dir + b * b * 3. * dir * fr + hS(fi + 20.) * TAU) * p;
    float sc = (atan(q.y, q.x) / TAU + .5) * nseg, sid = floor(sc), sf = fract(sc);
    float hr = hash11(sid * 7.31 + fi * 3.7 + floor(u_gene * 50.));
    float R = (.06 + .36 * fr) * sq * (1. + .06 * u_kick * (1. - fr));
    R += fly * (.25 + .75 * hr) * (.6 + .6 * fr) + dg * (sf - .5) * .08 * (hr - .5);     // shards fly off, each tilted
    float dd = abs(polyR(q, sides) - R);
    float m = 1., sty = mod(fi + dash, 3.);                              // each ring its own style: solid / dashed / ticked
    if(sty > .5 && sty < 1.5) m = smoothstep(0., .05, abs(fract(sc * (2. + fr * 3.)) - .5) - .1);
    float gp = .12 * dg;
    m *= mix(1., smoothstep(gp, gp + .02, sf) * smoothstep(1. - gp, 1. - gp - .02, sf), dg);
    float w = .0008 + .0016 * (1. - fr);
    vec3 c = pal(hue + fr * .35 + .3 * b + .15 * d + .12 * hr * dg);
    float br = (.55 + .45 * fr) * (1. + .6 * u_kick + 1.1 * b + .8 * d);
    col += c * m * (smoothstep(px * 1.5 + w, 0., dd) + .002 / (dd + .002) * .1) * br;
    if(sty > 1.5){                                                        // ticks around the outside of the ring
      float tk = abs(fract(sc * 6.) - .5) / (nseg * 6.) * TAU * r;
      float rr = polyR(q, sides) - R;
      col += c * smoothstep(px * 1.5, 0., tk) * step(0., rr) * step(rr, .014 + .008 * fr) * .7 * br * m;
    }
  }
  // light streaming in from the surroundings (flung back out on the drop)
  float lr = log(max(r, 1e-3));
  float cs = (a / TAU + .5) * K, cid = floor(cs), hc = hash11(cid * 1.7 + floor(u_gene * 30.));
  float on = step(.45 - .35 * b, hc);
  float ph = fract(lr * 1.3 + t * (.25 + .3 * hc) + b * b * 4. - fly * 5. + hc * 7.);
  float len = .22 + .25 * b + .4 * d;
  float da = abs(fract(cs) - .5) * TAU / K * r;
  float st = on * smoothstep(len, 0., ph) * smoothstep(px * 1.5 + .0006, 0., da) * smoothstep(.05, .14, r) * smoothstep(1.6, .45, r);
  col += pal(hue + .55 + .3 * b + ph * .3) * st * (.7 + .6 * b + .8 * d);
  // the core and the drop's shockwave
  float cg = .006 / (r + .006) * (.35 + .7 * b + .5 * u_kick + 1.4 * d);
  col += pal(hue + .3 * b + .05) * cg;
  col += pal(hue + .5) * smoothstep(px * 1.5 + .0015, 0., abs(r - .028 * sq * (1. + .3 * u_kick))) * (.6 + b);
  float rw = .22 + 1.5 * (1. - d);
  col += pal(hue + .65) * dg * d * (smoothstep(px * 2. + .004, 0., abs(r - rw)) + .01 / (abs(r - rw) + .01) * .2);
  return col;
}`},
// ------------------------------------------------------------------ BR_COIL: a helical spring of light compressing through the build (same turns in less length), snapping in two on the drop
{ name: 'BR_COIL', style: 'graphic', energy: .6, cost: 2, prim: 1.0, sec: .5, xf: [4, 1, 1, 0, 0, 1, 0], fb: .3, zoom: 1.0,
  flv: [1, 1.2, 1.1], aff: [.6, .6, .3, .4, .7, .5, .4, .3], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float segD(vec2 p, vec2 a, vec2 b, out float h){ vec2 pa = p - a, ba = b - a; h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0., 1.); return length(pa - ba * h); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float b = u_build, d = u_drop, dg = smoothstep(0., .06, d), rel = dg * (.12 + (1. - d));
  float mode = floor(hS(1.) * 3.), ns = 1. + step(.5, hS(2.)), deco = floor(hS(3.) * 3.), hue = hS(4.), spin = hS(5.) < .5 ? 1. : -1.;
  vec2 c; float L0;
  if(mode < .5){ c = p; L0 = 1.75; }                                     // a straight spring across the wall
  else if(mode < 1.5){ float R0 = .3; c = vec2(abs(atan(p.y, p.x)) * R0, length(p) - R0); c.x -= PI * R0 * .5; L0 = PI * R0 * .5; }   // a ring coil
  else { c = vec2(p.x, p.y - .1 * sin(p.x * 2.2 + t * .3)); L0 = 1.75; } // supercoil: the axis itself waves
  float Lc = L0 * (1. - .55 * b);                                         // compressed: the same turns in less length
  float k0 = 30. + 16. * hS(6.), k = k0 * L0 / max(Lc, .01) * (1. - .5 * dg);
  float A0 = .085 + .04 * hS(7.), A = A0 * (1. + .12 * u_kick + .1 * u_bass) * (1. + 1.2 * rel);
  float lp = min(A0 * k0 * (.55 + .3 * hS(8.)), 3.4) * (1. - .45 * dg);    // the view tilt that opens the helix into round loops
  // the drop snaps it in the middle: the halves recoil apart
  float gap = rel * .45, xs = abs(c.x);
  float xl = (xs - gap) * sign(c.x);
  float alive = smoothstep(Lc + gap + .02, Lc + gap - .04, xs) * smoothstep(gap - .01, gap + .03, xs);
  vec3 col = vec3(0.);
  float br = (1. + .7 * u_kick + .9 * b + .9 * d);
  for(int s = 0; s < 2; s++){
    float fs = float(s); if(fs >= ns) break;
    float ph = t * .9 * spin + fs * PI;
    float th0 = xl * k + ph, span = lp + .9;
    float dm = 9., tm = 0.;
    vec2 pa = vec2(0.);
    for(int j = 0; j <= 24; j++){                                         // the projected helix as a fine polyline
      float th = th0 - span + 2. * span * float(j) / 24.;
      vec2 P = vec2((th - ph + lp * sin(th)) / k, A * cos(th));
      if(j > 0){ float h; float dd = segD(vec2(xl, c.y), pa, P, h); if(dd < dm){ dm = dd; tm = th - 2. * span / 24. * (1. - h); } }
      pa = P;
    }
    float front = .5 + .5 * sin(tm);
    float w = .0006 + .002 * front;
    vec3 cc = pal(hue + fs * .2 + front * .15 + .3 * b + .04 * xl);
    float e = (smoothstep(px * 1.5 + w, 0., dm) + .0025 / (dm + .0025) * .08) * (.3 + .7 * front);
    if(deco > .5 && deco < 1.5) e *= .5 + 1.2 * smoothstep(.3, .48, abs(fract(tm / TAU * 4.) - .5));     // beads of light
    if(deco > 1.5) e += smoothstep(.014, 0., dm) * .1 * front;                                         // a soft neon tube
    col += cc * e * alive * br;
  }
  col += pal(hue + .35) * smoothstep(px * 1.5, 0., abs(c.y)) * alive * .1;                     // the axis
  vec2 ends = vec2(Lc + gap, gap);
  for(int j = 0; j < 2; j++){                                             // glowing end caps / the broken ends
    float ex = j == 0 ? ends.x : ends.y;
    float on = j == 0 ? 1. : dg;
    float dd = length(vec2(xs - ex, c.y));
    col += pal(hue + .6) * on * (.0003 / (dd * dd + .0003) * (.25 + .5 * b + .8 * d) + smoothstep(px * 1.5 + .0015, 0., abs(dd - A * .35)) * .4);
  }
  return col;
}`},
// ------------------------------------------------------------------ BR_ECLIPSE: a dark moon slides across a glowing star through the build; the corona erupts into streamers and shock arcs on the drop
{ name: 'BR_ECLIPSE', style: 'psy', energy: .55, cost: 2, prim: 1.0, sec: .6, xf: [4, 1, 0, 0, 0, 1, 0], fb: .35, zoom: 1.0,
  flv: [1.2, .9, 1.2], aff: [.5, .5, .3, .4, .4, .4, .7, .5], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float b = u_build, d = u_drop, dg = smoothstep(0., .06, d), burst = dg * (.15 + (1. - d));
  float Rs = .19 + .05 * hS(1.), Rm = Rs * (1.01 + .05 * hS(2.)), cmode = floor(hS(3.) * 3.), hue = hS(4.);
  float ang = hS(5.) * TAU + .1 * sin(t * .05), nst = 36. + floor(hS(6.) * 3.) * 12., tw = (hS(7.) - .5) * 8.;
  float cov = max(.5 + .5 * b, dg);                                       // partial at rest, total at the top of the build and at the drop
  vec2 md = vec2(cos(ang), sin(ang));
  vec2 mc = md * (Rs + Rm) * (1. - cov);
  float r = length(p), a = atan(p.y, p.x), rm = length(p - mc);
  float moon = smoothstep(Rm - px * 1.5, Rm, rm);                         // 0 inside the moon
  float tot = smoothstep(.6, 1., cov);
  vec3 col = vec3(0.);
  // the star: limb ring + contour lines of its boiling surface (hidden by the moon)
  float lim = abs(r - Rs);
  col += pal(hue + .1) * (smoothstep(px * 1.5 + .002, 0., lim) + .004 / (lim + .004) * .15) * moon * (1. + .5 * u_kick);
  if(r < Rs){
    float g = noise(p * 14. + vec2(t * .15, -t * .1)) + .5 * noise(p * 31. - t * .2);
    float fg = fract(g * 4.), gw = fwidth(g * 4.);
    col += pal(hue + .05 + g * .2) * smoothstep(gw * 1.5, 0., min(fg, 1. - fg)) * .5 * moon * (1. - .6 * r / Rs);
  }
  // corona: brightens as the star is covered, erupts on the drop
  float ca = (.6 + .9 * tot + 2.2 * burst) * (1. + .3 * u_bass);
  float ro = r - Rs;
  if(ro > 0.){
    if(cmode < 1.5){                                                      // streamers (straight or swept into a spiral)
      float sw = cmode > .5 ? tw * (1. + 1.5 * burst) : 0.;
      float s = a / TAU * nst + sw * ro + .9 * noise(vec2(cos(a), sin(a)) * 2.5 + ro * 2. - t * .05);
      float id = floor(s), f = abs(fract(s) - .5);
      float ds = f * TAU * r / nst;
      float h = hash11(id + floor(u_gene * 40.) + nst);
      float L = Rs * (.25 + .9 * h * h) * (1. + .9 * tot + 3.5 * burst);
      float w = .0007 + .004 * exp(-ro / (L * .4));
      col += pal(hue + .2 + h * .3 + ro * .8) * smoothstep(px * 1.5 + w, 0., ds) * exp(-ro / L) * ca * (.4 + .6 * h) * moon;
    } else {                                                              // magnetic arches standing on the limb
      for(int k = 0; k < 9; k++){
        float fk = float(k);
        float ak = hS(fk + 11.) * TAU + .15 * sin(t * .07 + fk), rk = Rs * (.12 + .3 * hS(fk + 21.)) * (1. + .5 * tot + 1.6 * burst);
        vec2 ck = Rs * vec2(cos(ak), sin(ak));
        for(int j = 0; j < 2; j++){
          float dd = abs(length(p - ck) - rk * (1. + .35 * float(j)));
          col += pal(hue + .25 + fk * .07 + float(j) * .1) * (smoothstep(px * 1.5 + .001, 0., dd) + .002 / (dd + .002) * .12) * ca * .6 * moon * (1. - .4 * float(j));
        }
      }
      float s = a / TAU * nst * .5 + .7 * noise(vec2(cos(a), sin(a)) * 2. - t * .04);
      float ds = abs(fract(s) - .5) * TAU * r / (nst * .5);
      col += pal(hue + .4) * smoothstep(px * 1.5, 0., ds) * exp(-ro / (Rs * (.3 + .5 * tot + 2. * burst))) * ca * .5 * moon;
    }
  }
  // ice halos around the sun, a spectrum each (hue swept along the ring)
  for(int j = 0; j < 2; j++){
    float Rh = Rs * (2.1 + 1.1 * float(j) + .3 * hS(float(j) + 30.)) * (1. + .5 * burst), dh = abs(r - Rh);
    col += pal(hue + abs(a) / PI * .5 + float(j) * .3 + t * .02) * (smoothstep(px * 1.5 + .001, 0., dh) + .003 / (dh + .003) * .06) * (.12 + .15 * tot + .5 * burst) * (.6 + .4 * sin(a * 3. + t * .1 + float(j)));
  }
  // the moon's rim catches a little light; the diamond ring flashes just before totality
  col += pal(hue + .55) * smoothstep(px * 1.5 + .001, 0., abs(rm - Rm)) * (.25 + .5 * tot) * step(r, Rs * 1.6);
  vec2 dp = p + md * Rs;
  float dia = smoothstep(.75, .93, cov) * smoothstep(1., .97, cov);
  col += pal(hue + .15) * dia * (.0008 / (dot(dp, dp) + .0008) + .006 / (abs(dp.y * md.x - dp.x * md.y) + .006) * .15 * exp(-length(dp) * 8.));
  // the drop: CME shock arcs racing outward
  float rw = Rs + .04 + 1.4 * (1. - d);
  float arc = smoothstep(.35, .6, noise(vec2(cos(a), sin(a)) * 3. + 7.));
  col += pal(hue + .7) * dg * d * arc * (smoothstep(px * 2. + .003, 0., abs(r - rw)) + .008 / (abs(r - rw) + .008) * .15);
  return col;
}`},
// ------------------------------------------------------------------ BR_FREEZE: an ice sheet - jagged cracked plates with crystal stars; frost grows in the breakdown, the sheet bursts apart on the drop
{ name: 'BR_FREEZE', style: 'graphic', energy: .45, cost: 2, prim: 1.0, sec: .6, xf: [4, 1, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [1.1, 1, 1.1], aff: [.4, .6, .4, .6, .4, .3, .5, .4], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float c = u_calm, d = u_drop, dg = smoothstep(0., .06, d), ex = dg * (.2 + 1.1 * (1. - d));
  float sc = 2.1 + floor(hS(1.) * 3.) * .55, arms = hS(2.) < .6 ? 6. : (hS(2.) < .8 ? 4. : 8.);
  float fz = .35 + .65 * c;                                               // frost reach: grows in breakdowns
  float hue = hS(3.), fern = 11. + floor(hS(4.) * 3.) * 4., jag = .15 + .2 * hS(5.), dens = .45 + .35 * hS(6.);
  float zs = sc / (1. + ex), pxc = px * zs;
  vec2 q = p * zs + hS(7.) * 20.;
  q += jag * (vec2(noise(q * 2.3 + 3.1), noise(q * 2.3 + 7.7)) - .5);   // jagged crack lines
  vec2 ip = floor(q), fp = fract(q), mg = vec2(0.), mr = vec2(0.);
  float md = 8.;
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 g = vec2(float(i), float(j)), o = .1 + .8 * hash22(ip + g), rr = g + o - fp;
    float dd = dot(rr, rr);
    if(dd < md){ md = dd; mr = rr; mg = g; }
  }
  md = 8.;
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 g = mg + vec2(float(i), float(j)), o = .1 + .8 * hash22(ip + g), rr = g + o - fp;
    if(dot(mr - rr, mr - rr) > 1e-5) md = min(md, dot(.5 * (mr + rr), normalize(rr - mr)));
  }
  vec2 id = ip + mg;
  float hc = hash21(id + 17.);
  float gw = dg * (.12 + .2 * hc);                                       // plates pull apart on the drop
  vec3 col = vec3(0.);
  float edge = abs(md - gw);
  float lit = .55 + .45 * sin(t * .2 + hc * 6.3);
  col += pal(hue + .5 + hc * .15 + .2 * d) * (smoothstep(pxc * 1.5 + .004, 0., edge) + .01 / (edge + .01) * .05) * (.35 + .3 * lit + .9 * d) * (1. + .5 * u_kick);
  col += pal(hue + .75) * dg * d * (smoothstep(pxc * 2. + .004, 0., md) * 1.3 + .01 / (md + .01) * .06) * step(md, gw);   // light seams in the opened cracks
  float inP = smoothstep(gw, gw + .015, md);
  // a frost dendrite grows from the heart of most plates (turning as the plate flies)
  float has = step(1. - dens, fract(hc * 7.3));
  vec2 v = rot(hc * TAU + dg * (hc - .5) * (1. - d) * 3.) * (-mr);
  float rv = length(v), sa = TAU / arms, av = mod(atan(v.y, v.x), sa) - sa * .5;
  float u = rv * cos(av), w = abs(rv * sin(av));
  float La = (.14 + .5 * fz) * (.65 + .35 * hc) * (1. + .08 * u_bass);
  float onA = step(u, La) * has;
  float arm = (smoothstep(pxc * 1.5 + .002, 0., w) + .004 / (w + .004) * .05) * onA;
  float sb = (u - w * .577) * fern, fb2 = abs(fract(sb + .5) - .5) / fern * .866;
  float bl = (La - u) * (.4 + .25 * fz);
  float br = smoothstep(pxc * 1.5 + .0015, 0., fb2) * step(w, bl) * step(.025, u) * onA;
  float tip = .00015 / ((u - La) * (u - La) + w * w + .00015) * has;
  vec3 cc = pal(hue + rv * .9 + hc * .2);
  col += cc * (arm + br * .55 + tip * .3 * step(u, La + .1)) * inP * (.55 + .45 * fz + .4 * u_kick + .8 * d);
  // light moving slowly under the ice
  float n = noise(p * 2.6 + vec2(t * .04, -t * .03)) + .4 * noise(p * 6. - t * .05);
  float fn = fract(n * 4.), nw = fwidth(n * 4.);
  col += pal(hue + .2 + n * .3) * smoothstep(nw * 1.5, 0., min(fn, 1. - fn)) * .09 * inP * (1. - .6 * c);
  // glints on the frost (slow twinkle, never a strobe)
  vec2 gq = p * 30.; vec2 gi = floor(gq), gf = fract(gq) - .5;
  float gh = hash21(gi + floor(u_gene * 13.));
  float gl = step(.95 - .1 * c, gh) * (.5 + .5 * sin(t * (.5 + gh) + gh * 30.));
  col += pal(hue + .6) * gl * .002 / (dot(gf, gf) + .002) * .2 * inP;
  return col;
}`},
// ------------------------------------------------------------------ BR_FUSE: burning fuses winding in to a charge - the sparks creep closer through the build, the charge detonates on the drop
{ name: 'BR_FUSE', style: 'graphic', energy: .6, cost: 2, prim: 1.0, sec: .5, xf: [4, 1, 0, 0, 0, 1, 0], fb: .3, zoom: 1.0,
  flv: [1, 1.1, 1.2], aff: [.6, .5, .6, .4, .6, .4, .6, .3], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float b = u_build, d = u_drop, dg = smoothstep(0., .06, d), fl = dg * (.3 + 1.3 * (1. - d));
  float nf = 5. + floor(hS(1.) * 3.), tw = (hS(2.) < .5 ? 0. : 1.5 + 3. * hS(3.)) * (hS(4.) < .5 ? -1. : 1.);
  float wa = .03 + .05 * hS(5.), wf = 6. + 8. * hS(6.), hue = hS(7.), rope = hS(8.) < .5 ? 1. : 0.;
  float r = length(p), a = atan(p.y, p.x), Rc = .085, Ro = 1.3;
  vec3 col = vec3(0.);
  float heat = 0.;
  for(int k = 0; k < 7; k++){
    float fk = float(k); if(fk >= nf) break;
    float a0 = fk / nf * TAU + hS(fk + 10.) * .6 + t * .015;
    float env = smoothstep(Rc, Rc + .15, r);
    float rq = max(r, .05), wv = r * wf + fk * 2.1 + t * .1;             // a constant sideways wiggle (angle = offset / r)
    float ak = a0 + tw * r + wa / rq * sin(wv) * env;
    float dak = tw + wa * (wf * cos(wv) / rq - sin(wv) / (rq * rq)) * env;
    float da = mod(a - ak + PI, TAU) - PI;
    float dist = abs(da) * r / sqrt(1. + r * r * dak * dak);
    if(dist > .08) continue;
    float pr = fract(t * (.035 + .025 * hS(fk + 20.)) + hS(fk + 30.));
    float prog = mix(pr, .84 + .12 * pr, b);
    float rs = Ro - (Ro - Rc) * prog;
    vec3 c = pal(hue + fk * .1 + .25 * b);
    float ln = smoothstep(px * 1.5 + .0016, 0., dist);
    float burnt = step(rs, r), ahead = 1. - burnt;
    float cool = exp(-(r - rs) * 4.);
    float ember = burnt * (.16 + .8 * cool * (.6 + .4 * noise(vec2(r * 40. - t * 2., fk))));
    float cord = ahead * .45 * (rope > .5 ? .5 + .5 * smoothstep(.2, .45, abs(fract(r * 70. + da * 20.) - .5)) : smoothstep(.15, .3, abs(fract(r * 45.) - .5)));
    col += c * ln * (ember * (1. + d) + cord * (1. - dg)) * smoothstep(Rc, Rc + .03, r);
    col += pal(hue + .08) * ember * (.003 / (dist + .003)) * .06;
    // the spark and its spray
    float as = a0 + tw * rs + wa / max(rs, .05) * sin(rs * wf + fk * 2.1 + t * .1) * smoothstep(Rc, Rc + .15, rs);
    vec2 sp = rs * vec2(cos(as), sin(as));
    vec2 dv = p - sp;
    float vis = (1. - dg) * smoothstep(1., .96, prog) * (1. + .6 * u_kick + .6 * b);
    float glint = exp(-abs(dv.y) * 500.) * exp(-abs(dv.x) * 22.) + exp(-abs(dv.x) * 500.) * exp(-abs(dv.y) * 22.);
    col += pal(hue + .12) * vis * (.0005 / (dot(dv, dv) + .0005) * .9 + .00004 / (dot(dv, dv) + .00004) * .6 + glint * .7);
    for(int j = 0; j < 5; j++){
      float fj = float(j), hj = hash11(fj * 3.7 + fk * 11.3), ph = fract(t * (1.1 + .5 * hj) + hj * 9.);
      vec2 dir = vec2(cos(hj * TAU + t * .3), sin(hj * TAU + t * .3));
      vec2 pp = sp + dir * ph * (.04 + .04 * b) - vec2(0., ph * ph * .02);
      vec2 dq = p - pp;
      col += pal(hue + .2 + hj * .2) * vis * (1. - ph) * .00002 / (dot(dq, dq) + .00002) * .5;
    }
    heat += smoothstep(.75, 1., prog);
  }
  // the charge: a glowing polygon that charges as the sparks close in
  float ns = 5. + floor(hS(9.) * 3.), sa = TAU / ns;
  float pc = r * cos(mod(a + t * .2, sa) - sa * .5);
  float ch = .35 + .4 * b + .25 * heat + .4 * u_kick;
  col += pal(hue + .45) * (smoothstep(px * 1.5 + .002, 0., abs(pc - Rc * .7)) + smoothstep(px * 1.5 + .001, 0., abs(pc - Rc * .45)) * .6) * ch * (1. - dg);
  col += pal(hue + .1 + .2 * b) * .005 / (r + .005) * (ch * .6 + 3. * d);
  // detonation: a double shock and sparks scattering on ballistic arcs
  for(int j = 0; j < 2; j++){
    float rw = .1 + fl * (1. - .3 * float(j));
    col += pal(hue + .6 + .1 * float(j)) * dg * d * (smoothstep(px * 2. + .003, 0., abs(r - rw)) + .008 / (abs(r - rw) + .008) * .2);
  }
  if(dg > 0.){
    for(int j = 0; j < 32; j++){
      float fj = float(j), h1 = hash11(fj * 1.31 + floor(u_gene * 20.)), h2 = hash11(fj * 7.7 + 3.);
      vec2 dir = vec2(cos(fj / 32. * TAU + h1), sin(fj / 32. * TAU + h1));
      float s = fl * (.4 + .9 * h2);
      vec2 hd = dir * s - vec2(0., s * s * .12), tl = dir * s * .5 - vec2(0., s * s * .03);
      vec2 pa = p - tl, ba = hd - tl;
      float hh = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.);
      float dd = length(pa - ba * hh);
      col += pal(hue + .15 + h2 * .3) * dg * (.4 + .6 * d) * hh * (smoothstep(px * 1.5 + .0015, 0., dd) + .002 / (dd + .002) * .08);
    }
  }
  return col;
}`},
// ------------------------------------------------------------------ BR_MAGNET: magnetic field lines between poles with particles streaming into them; the poles close in through the build, the field is blown outward on the drop
{ name: 'BR_MAGNET', style: 'psy', energy: .55, cost: 2, prim: 1.0, sec: .6, xf: [4, 1, 1, 0, 0, 1, 0], fb: .35, zoom: 1.0,
  flv: [1.2, 1, 1.1], aff: [.5, .5, .3, .6, .5, .5, .5, .5], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec2 P0, P1, P2, P3; vec4 Q;
void poles(float cfg, float sep){
  P2 = vec2(9.); P3 = vec2(9.); Q = vec4(1., -1., 0., 0.);
  if(cfg < .5){ P0 = vec2(-sep, 0.); P1 = vec2(sep, 0.); }
  else if(cfg < 1.5){ P0 = vec2(-sep, -sep * .6); P1 = vec2(sep, -sep * .6); P2 = vec2(sep, sep * .6); P3 = vec2(-sep, sep * .6); Q = vec4(1., -1., 1., -1.); }
  else { P0 = vec2(0.); P1 = vec2(-sep * 1.5, 0.); P2 = vec2(sep * 1.5, 0.); Q = vec4(2., -1., -1., 0.); }
}
void fld(vec2 q, out float psi, out float phi, out vec2 E){
  psi = 0.; phi = 0.; E = vec2(0.);
  for(int i = 0; i < 4; i++){
    vec2 c = i == 0 ? P0 : (i == 1 ? P1 : (i == 2 ? P2 : P3));
    float qi = i == 0 ? Q.x : (i == 1 ? Q.y : (i == 2 ? Q.z : Q.w));
    if(qi == 0.) continue;
    vec2 v = q - c; float r2 = max(dot(v, v), 1e-5);
    psi += qi * atan(v.y, v.x); phi += qi * .5 * log(r2); E += qi * v / r2;
  }
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float b = u_build, d = u_drop, dg = smoothstep(0., .06, d), fl = dg * (.25 + 1.4 * (1. - d));
  float cfg = floor(hS(1.) * 3.), nl = 10. + floor(hS(2.) * 3.) * 4., look = floor(hS(3.) * 3.), hue = hS(4.);
  float sep = (.2 + .12 * hS(5.)) * (1. - .55 * b) * (1. + .03 * u_bass);
  poles(cfg, sep);
  float zs = 1. + fl;
  vec2 q = rot(t * .04 + hS(6.) * TAU) * p / zs;
  float pxq = px / zs;
  float psi, phi; vec2 E;
  fld(q, psi, phi, E);
  float Em = max(length(E), 1e-3);
  float pd = min(min(length(q - P0), length(q - P1)), min(length(q - P2), length(q - P3)));
  float near = smoothstep(.015, .07, pd);
  vec3 col = vec3(0.);
  // field lines (spacing from the analytic gradient: no fwidth across the atan seam)
  float f = psi * nl / TAU + b * b * 1.5 * sin(phi * .5);
  float g = abs(fract(f) - .5), dist = g / (Em * nl / TAU);
  float ln = smoothstep(pxq * 1.5 + .0006, 0., dist) + .002 / (dist + .002) * .08;
  float fade = smoothstep(2.2, .3, length(q)) * near;
  // particles flowing along the lines into the poles (flung back out on the drop)
  float ph = fract(phi * 2.2 - t * (.5 + .3 * hS(7.)) - b * b * 5. + fl * 6. + hash11(floor(f) + 3.) * 5.);
  float dash = smoothstep(0., .04, ph) * smoothstep(.22 + .2 * b, .04, ph);
  vec3 cl = pal(hue + phi * .08 + .25 * b + .1 * d);
  if(look < 1.5){
    col += cl * ln * fade * (.35 + .25 * b + .3 * d);
    col += pal(hue + .4 + ph * .2) * dash * smoothstep(pxq * 1.5 + .0025, 0., dist) * fade * (1. + .7 * u_kick + 1.2 * b + d);
    if(look > .5){                                                        // equipotential rings, faint
      float fe = phi * 2.5, ge = abs(fract(fe) - .5) / (Em * 2.5);
      col += pal(hue + .65) * smoothstep(pxq * 1.5, 0., ge) * fade * .14;
    }
  } else {                                                                // iron filings snapping into line as the build rises
    float cs = .032;
    vec2 ci = floor(q / cs), cf = fract(q / cs) - .5;
    float hc = hash21(ci + floor(u_gene * 23.));
    vec2 cc = (ci + .5) * cs;
    float ps2, ph2; vec2 E2; fld(cc, ps2, ph2, E2);
    vec2 dr = rot((hc - .5) * (.7 - .65 * b)) * normalize(E2 + 1e-5);
    vec2 rad = normalize(cc + 1e-5); dr *= dot(dr, rad) < 0. ? -1. : 1.;
    dr = normalize(mix(dr, rad, .85 * dg * d));                         // the drop throws every filing outward
    float Lf = (.32 * smoothstep(.5, 4., length(E2) * cs * 40.) + .06) * (1. + .5 * dg * d);
    float pj = clamp(dot(cf, dr), -Lf, Lf);
    float dd = length(cf - dr * pj) * cs;
    float onf = step(.4, hc) * (.55 + .9 * smoothstep(.02, .003, dist) + .8 * dg * d);   // filings crowd along the field lines
    col += pal(hue + ph2 * .08 + hc * .15 + .25 * b) * onf * (smoothstep(pxq * 1.5 + .0006, 0., dd) + .0012 / (dd + .0012) * .06) * fade * (.6 + .4 * b + .5 * u_kick) * smoothstep(.3, 3., length(E2) * cs * 40.);
    col += pal(hue + .4 + ph * .2) * dash * smoothstep(pxq * 1.5 + .002, 0., dist) * fade * (.5 + b + d);
  }
  float rw = .1 + fl * .8, rq = length(p);
  col += pal(hue + .7) * dg * d * (smoothstep(px * 2. + .003, 0., abs(rq - rw)) + .008 / (abs(rq - rw) + .008) * .15);
  // the poles
  for(int i = 0; i < 4; i++){
    vec2 c = i == 0 ? P0 : (i == 1 ? P1 : (i == 2 ? P2 : P3));
    float qi = i == 0 ? Q.x : (i == 1 ? Q.y : (i == 2 ? Q.z : Q.w));
    if(qi == 0.) continue;
    float rr = length(q - c);
    col += pal(hue + (qi > 0. ? 0. : .5)) * (.0035 / (rr + .0035) * (.3 + .6 * b + .4 * u_kick + 1.5 * d) + smoothstep(pxq * 1.5 + .0015, 0., abs(rr - .022 * (1. + .3 * u_kick))) * .8);
  }
  return col;
}`},
// ------------------------------------------------------------------ BR_BUD: a geometric bud of petals - wrapping tighter through the build, blossoming into a huge flower on the drop
{ name: 'BR_BUD', style: 'psy', energy: .5, cost: 2, prim: 1.0, sec: .6, xf: [4, 1, 0, 0, 0, 1, 0], fb: .35, zoom: 1.0,
  flv: [1.3, .9, 1.1], aff: [.5, .6, .2, .5, .4, .4, .3, .8], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float b = u_build, d = u_drop, dg = smoothstep(0., .06, d), bl = dg * (.8 + 1.6 * (1. - d));
  float NL = 3. + floor(hS(1.) * 3.), np = 5. + floor(hS(2.) * 8.), sh = .5 + .9 * hS(3.), vein = floor(hS(4.) * 3.), hue = hS(5.);
  float open = (1. - .6 * b) * (1. + .04 * sin(t * .4)) * (1. + .07 * u_kick) * (1. + bl);
  float wrap = .9 * b - .25 * dg;                                         // petals wrap into a spiral as the bud closes
  vec2 pr = rot(t * .04) * p;
  float r = length(pr), a = atan(pr.y, pr.x);
  vec3 col = vec3(0.);
  float cov = 0.;
  float sec = TAU / np;
  for(int j = 0; j < 5; j++){                                             // inner (top) layer first: it hides the ones below
    float fj = float(j); if(fj >= NL) break;
    float L = (.14 + .11 * fj) * open * (1. + .15 * hS(fj + 7.)), W = L * (.24 + .1 * hS(fj + 8.)) * (1.1 - .25 * b);
    float off = fj * .5 * sec + t * .03 * (mod(fj, 2.) < .5 ? 1. : -1.) + wrap * .4 * fj;
    float k0 = floor((a - off) / sec + .5);
    float lc = 0.;
    vec3 lcol = vec3(0.);
    for(int m = -1; m <= 1; m++){
      float ak = off + (k0 + float(m)) * sec;
      vec2 v = rot(ak) * pr;
      v.x -= .012 * open;
      v = rot(-wrap) * v;
      float u = v.x / L;
      if(u < 0. || u > 1.) continue;
      float h = W * pow(max(sin(PI * u), 0.), sh) * (1. - .25 * u);
      float ay = abs(v.y);
      float hp = W * PI / L * sh * cos(PI * u) * pow(max(sin(PI * u), 1e-3), sh - 1.);
      float dd = abs(ay - h) / sqrt(1. + hp * hp);
      float ins = step(ay, h);
      vec3 c = pal(hue + fj * .17 + u * .3 + .25 * b + .1 * d);
      float e = smoothstep(px * 1.5 + .0012, 0., dd) + .002 / (dd + .002) * .07;
      if(vein < .5){                                                      // echo outlines nested inside the petal
        float d1 = abs(ay - h * .62) / sqrt(1. + hp * hp * .4), d2 = abs(ay - h * .3);
        e += (smoothstep(px * 1.5, 0., d1) * .5 + smoothstep(px * 1.5, 0., d2) * .3) * step(.06, u) * step(u, .94) * ins;
      } else {
        float dv = abs(v.y); e += smoothstep(px * 1.5, 0., dv) * step(.08, u) * step(u, .85) * .55 * ins;
        if(vein > 1.5){ float s = fract(u * 7. - ay / max(W, 1e-3) * 1.2); e += smoothstep(.42, .48, abs(s - .5)) * .3 * ins * step(.1, u); }
      }
      lcol += c * (e + ins * .035 * u * u);
      lc = max(lc, ins);
    }
    col += lcol * (1. - cov) * (1. - .15 * fj) * (1. + .5 * u_kick + .6 * b + .6 * d);
    cov = max(cov, lc);
  }
  // the heart: a ring of stamens; pollen thrown out on the drop
  float ns = np * 2., sa = TAU / ns;
  float rs = .022 * open / (1. + bl * .7);
  vec2 sq = vec2(r - rs, (mod(a + t * .1, sa) - sa * .5) * r);
  col += pal(hue + .6) * (.00004 / (dot(sq, sq) + .00004)) * (.5 + .8 * b + .3 * u_kick) * (1. - cov * .7);
  col += pal(hue + .5) * .004 / (r + .004) * (.25 + .5 * b + 1.2 * d);
  float ca = (a / TAU + .5) * 40., cid = floor(ca), hc = hash11(cid + floor(u_gene * 17.));
  float pp = (.03 + 1.2 * (1. - d) * (.5 + .5 * hc)) * dg;
  vec2 pq = vec2(r - pp, (fract(ca) - .5) * TAU / 40. * r);
  col += pal(hue + .3 + hc * .3) * dg * d * step(.4, hc) * .00006 / (dot(pq, pq) + .00006) * .8;
  return col;
}`},
// ------------------------------------------------------------------ BR_SLINGSHOT: bodies swinging around a mass on conic paths with long trails - captured into tightening spirals through the build, slingshot out on the drop
{ name: 'BR_SLINGSHOT', style: 'graphic', energy: .6, cost: 2, prim: 1.0, sec: .5, xf: [4, 1, 0, 0, 0, 1, 0], fb: .4, zoom: 1.0,
  flv: [1.1, 1.1, 1.2], aff: [.6, .5, .3, .4, .5, .4, .5, .4], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float b = u_build, d = u_drop, dg = smoothstep(0., .06, d), fl = dg * (.08 + 1.6 * (1. - d));
  float nb = 5. + floor(hS(1.) * 4.), sym = hS(2.) < .6 ? 1. : 0., beads = hS(3.) < .4 ? 1. : 0., hue = hS(4.);
  float TL = 1.3 + 1.6 * hS(5.);
  float e0 = mix(.72 + .22 * hS(6.), .3, b) + 1.2 * dg;                   // long comet orbits at rest, circling in through the build, flung onto open paths on the drop
  float pp0 = (.1 + .06 * hS(7.)) * (1. - .4 * b) * (1. + .08 * u_bass);
  float r = length(p), a = atan(p.y, p.x);
  vec3 col = vec3(0.);
  for(int i = 0; i < 8; i++){
    float fi = float(i); if(fi >= nb) break;
    float om = sym > .5 ? fi / nb * TAU + t * .03 : hS(fi + 10.) * TAU + t * .03 * (hS(fi + 40.) - .5);
    float pi = pp0 * (.7 + .6 * hS(fi + 20.)), ei = min(e0 * (.88 + .24 * hS(fi + 30.)), .96 + 2. * dg);
    float fm = ei > 1. ? acos(-1. / ei) * .97 : PI;
    float x = fract(t * (.03 + .03 * hS(fi + 50.)) + hS(fi + 60.)) * 2. - 1.;
    float phb = fm * sign(x) * pow(abs(x), .55);                          // fast through periapsis, slow far out
    float fp = mod(a - om + PI, TAU) - PI;
    float lag = mod(phb - fp, TAU);
    float den = 1. + ei * cos(fp);
    vec3 c = pal(hue + fi / nb * .5 + .25 * b);
    float br = (1. + .6 * u_kick + .8 * b + .6 * d);
    if(den > .03){
      float rc = pi / den * (1. + .22 * b * lag);                         // captured: the trail spirals in
      float drc = pi * ei * sin(fp) / (den * den);
      float dist = abs(r - rc) / sqrt(1. + drc * drc / max(r * r, 1e-4));
      float tr = smoothstep(TL, 0., lag);
      tr *= tr;
      float ln = smoothstep(px * 1.5 + .0005 + .0018 * tr, 0., dist);
      if(beads > .5) tr *= .3 + .7 * smoothstep(.25, .45, abs(fract(lag * 9.) - .5));
      col += c * (ln * (tr * 1.1 + .09) + .002 / (dist + .002) * .08 * tr) * br;
    }
    float rb = pi / max(1. + ei * cos(phb), .03);
    vec2 bp = rb * vec2(cos(phb + om), sin(phb + om)) - p;
    col += pal(hue + fi / nb * .5 + .1) * (.00025 / (dot(bp, bp) + .00025) + .00003 / (dot(bp, bp) + .00003)) * .6 * br * (1. - .7 * dg);
    // the slingshot: each body thrown out along its own line with a long streak
    float ad = om + phb + PI * .5 * (hS(fi + 70.) - .5);
    vec2 dv = vec2(cos(ad), sin(ad));
    float hd = .06 + fl * (.6 + .5 * hS(fi + 80.)), tl = hd * .3;
    float al = dot(p, dv), pe = abs(dot(p, vec2(-dv.y, dv.x)));
    float onS = smoothstep(tl, hd, al) * step(al, hd);
    col += c * dg * (.5 + .5 * d) * onS * (smoothstep(px * 1.5 + .0015, 0., pe) + .002 / (pe + .002) * .1) * 1.2;
    vec2 hp = p - dv * hd;
    col += pal(hue + .6) * dg * .0003 / (dot(hp, hp) + .0003);
  }
  // the gravity well: faint rings crowding in toward the mass, deeper as the build pulls everything in
  float wf = sqrt(r) * (6. + 5. * b) - t * .08 - fl * 3., wg = abs(fract(wf) - .5), ww = fwidth(wf);
  col += pal(hue + .6 + floor(wf) * .05) * smoothstep(ww * 1.5, 0., wg) * smoothstep(.04, .12, r) * smoothstep(1.3, .2, r) * (.07 + .05 * u_bass + .08 * b);
  // the mass in the middle
  col += pal(hue + .55) * (smoothstep(px * 1.5 + .0015, 0., abs(r - .03 * (1. + .2 * u_kick))) * (.6 + .6 * b) + .004 / (r + .004) * (.3 + .6 * b + 1.5 * d));
  float rw = .08 + fl * .9;
  col += pal(hue + .75) * dg * d * (smoothstep(px * 2. + .003, 0., abs(r - rw)) + .006 / (abs(r - rw) + .006) * .15);
  return col;
}`},
// ------------------------------------------------------------------ BR_DAM: a wall of light bars bulging under pressure, light leaking through gaps and spreading cracks; it bursts on the drop
{ name: 'BR_DAM', style: 'graphic', energy: .65, cost: 1, prim: 1.0, sec: .5, xf: [4, 0, 1, 0, 0, 0, 0], fb: .25, zoom: 1.0, orient: true,
  flv: [.9, 1.2, 1.2], aff: [.7, .5, .6, .6, .8, .3, .6, .2], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float b = u_build, d = u_drop, dg = smoothstep(0., .06, d), bu = dg * (.06 + 1.1 * (1. - d));
  float nbar = 9. + floor(hS(1.) * 8.), bst = floor(hS(2.) * 3.), nband = 3. + floor(hS(3.) * 4.), hue = hS(4.), fdir = hS(5.) < .5 ? 1. : -1.;
  float rr = dot(p, p);
  float bul = .06 + .22 * b + .05 * u_bass;
  vec2 q = p * (1. - bul * exp(-rr * 2.5));                               // pressure swells the wall toward us
  q /= 1. + bu;                                                           // the burst throws the pieces outward
  float W = u_aspect * .94, H = .42;
  float bx = q.x / W * nbar + nbar * .5, id = floor(bx), fx = fract(bx);
  float by = (q.y / H * .5 + .5) * nband, iy = floor(by), fy = fract(by);
  float hb = hash21(vec2(id, iy) + floor(u_gene * 29.));
  float cw = W / nbar;                                                    // screen width of one bar cell
  float g = .14 + .1 * b * exp(-rr * 3.) + dg * (.1 + .2 * hb);           // the gap between bars
  float gy = dg * (.06 + .14 * hb);                                       // and the fragments split apart
  float inside = step(abs(q.y), H) * step(abs(q.x), W * .5);
  vec3 col = vec3(0.);
  // bar outlines (one bar per cell, a fragment per band once the dam has burst)
  float ch = 2. * H / nband;
  vec2 lv = rot(dg * (hb - .5) * (1. - d) * 2.5) * vec2((fx - .5) * cw, (fy - .5) * ch);   // the burst pieces tumble
  float sdx = abs(lv.x) - (.5 - g) * cw, sdy = (abs(lv.y) - (.5 - gy) * ch) * mix(1e3, 1., dg);
  float box = max(sdx, sdy);
  float ol = abs(box);
  float lw = smoothstep(px * 1.5 + .001, 0., ol) + (bst > 1.5 ? smoothstep(px * 1.5, 0., abs(box + .007)) * .6 : 0.);
  vec3 cb = pal(hue + id * .04 + iy * .05 + .2 * b + .15 * d);
  float br = (.45 + .25 * hb + .5 * b + .7 * d) * (1. + .5 * u_kick);
  col += cb * (lw + .002 / (ol + .002) * .06) * br * inside;
  if(bst > .5 && bst < 1.5) col += cb * step(box, 0.) * .05 * inside;     // a faint glow inside each bar
  // bands / rivets across the bars
  float bd = abs(fy - .5) * (2. * H / nband);
  col += cb * smoothstep(px * 1.5, 0., abs(bd - (H / nband) * .8)) * step(box, -.003) * .35 * inside * (1. - dg);
  // light leaking through the gaps between bars (stronger as the pressure rises)
  float gapM = step(0., sdx) * inside;
  float gxl = abs(fx - (fx < .5 ? 0. : 1.)) * cw;
  float flow = .5 + .5 * sin(q.y * 30. * fdir - t * 3. + id * 1.7) * noise(vec2(q.y * 6. - t * .8 * fdir, id));
  float leak = (.12 + 1.1 * b) * (.4 + .6 * flow) * (1. + .5 * u_bass);
  col += pal(hue + .55 + .2 * b) * gapM * (smoothstep(px * 1.5 + .0006, 0., gxl) + .0015 / (gxl + .0015) * .12) * leak * (1. - dg);
  // cracks spreading across the bars as the build rises, light pouring through them
  float cm = smoothstep(.02, .12, b * 1.3 - noise(q * 2.2 + hS(6.) * 9.));
  float n = .65 * noise(q * vec2(7., 11.) + id * 3.1 + 2.) + .35 * noise(q * vec2(19., 23.) + id * 1.7), cn = abs(n - .5), cwid = fwidth(n);
  col += pal(hue + .1 + .2 * b) * smoothstep(cwid * 1.5, 0., cn) * cm * step(box, 0.) * inside * (.6 + 1.4 * b) * (1. - dg);
  // the burst: a flood of light-waves surging out between the flying pieces
  float rp = length(p);
  float wf = rp * 9. - (1. - d) * 6. + .6 * noise(p * 3. + 4.), wv = abs(fract(wf) - .5), ww = fwidth(wf);
  col += pal(hue + .65 + rp * .3 + floor(wf) * .1) * dg * d * step(0., box) * smoothstep(ww * 1.5 + .02, 0., wv) * smoothstep(1.4, .1, rp) * .9;
  // the top and bottom rails
  float ry = abs(abs(q.y) - H - .02);
  col += pal(hue + .3) * smoothstep(px * 1.5 + .001, 0., ry) * step(abs(q.x), W * .5) * .5 * (1. - dg);
  return col;
}`},
// ------------------------------------------------------------------ BR_RISER: perspective lines rushing toward a vanishing point that climbs with the build, rung colours rising like an endless riser; a starburst on the drop
{ name: 'BR_RISER', style: 'graphic', energy: .75, cost: 1, prim: 1.0, sec: .6, xf: [4, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [.9, 1.2, 1.3], aff: [.8, .6, .4, .5, .7, .5, .4, .2], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float b = u_build, d = u_drop, dg = smoothstep(0., .06, d), fl = dg * (.1 + 1.2 * (1. - d));
  float shape = floor(hS(1.) * 4.), nr = 10. + floor(hS(2.) * 4.) * 4., chev = 1. + floor(hS(3.) * 2.), hue = hS(4.), dens = 1.1 + .8 * hS(5.);
  float tw = (hS(6.) - .5) * 1.4;
  vec2 vp = vec2(.03 * sin(t * .13), .1 + .28 * b) + vec2(0., .02 * sin(t * .11));    // the vanishing point climbs with the build
  vec2 q = p - vp;
  float r = length(q), a = atan(q.y, q.x);
  float s, u, rd;
  if(shape < .5){ s = r; u = a / TAU; rd = abs(fract(u * nr + tw * log(max(s, 1e-3))) - .5) / nr * TAU * r; }        // round shaft
  else if(shape < 2.5){ float sa = TAU / (shape < 1.5 ? 6. : 3.); s = r * cos(mod(a + PI * .5 + tw * .3, sa) - sa * .5); u = a / TAU; rd = abs(fract(u * nr) - .5) / nr * TAU * r; }   // hex / triangle shaft
  else { s = abs(q.y) + 1e-4; u = q.x / s; rd = abs(fract(u * nr * .12) - .5) / (nr * .12) * s; }  // floor + ceiling
  // rungs rushing toward the vanishing point: denser (higher pitch) as the build climbs, flung back out on the drop
  float c = dens * (1. + 1.2 * b);
  float f0 = c / s - t * .9 - b * b * 6. + fl * 8.;
  float f = f0 + (shape > 2.5 ? chev * .3 * abs(u) : chev * (u + .5));   // chevron arrows in the corridor, a 1-2 start spiral stair in a shaft
  float fwA = fwidth(f), fwB = fwidth(f0) + chev * px / (TAU * max(r, 1e-3));
  float fw = shape > 2.5 ? fwA : fwB, g = abs(fract(f) - .5);       // in a shaft: the derivative of the continuous part (no seam line)
  float near = smoothstep(.0, .06, s), crisp = smoothstep(.4, .12, fw);
  float rung = smoothstep(fw * 1.5, 0., g) * near * crisp;
  vec3 cr = pal(hue + f0 * .07 + .3 * b);                                 // each rung a step further round the palette: the endless climb
  float br = (.75 + .6 * u_kick * exp(-fract(f) * 2.) + .8 * b + .6 * d) * smoothstep(1.6, .4, s);
  vec3 col = cr * (rung + smoothstep(.5, 0., g) * .025 * near * crisp) * br;
  col += pal(hue + .5) * smoothstep(px * 1.5 + .0006, 0., rd) * near * .3 * smoothstep(.02, .3, s) * smoothstep(1.8, .2, s);
  // the vanishing point glows, brighter as it climbs
  col += pal(hue + .2 + .3 * b) * .004 / (r + .004) * (.25 + .8 * b + .5 * u_kick + 2. * d);
  // the drop: a starburst out of the vanishing point and a shock ring
  float K = 72., ca = (a / TAU + .5) * K, cid = floor(ca), hc = hash11(cid * 1.3 + floor(u_gene * 31.));
  float L = (.15 + 1.4 * hc * hc) * (.3 + fl);
  float sd = abs(fract(ca) - .5) * TAU / K * r;
  float sp = smoothstep(px * 1.5 + .003 * (1. - r / L), 0., sd) * smoothstep(L, 0., r) * step(.45, hc);
  col += pal(hue + .1 + hc * .4) * sp * dg * (.5 + .7 * d) * 1.3;
  float rw = .05 + fl * .9;
  col += pal(hue + .7) * dg * d * (smoothstep(px * 2. + .003, 0., abs(r - rw)) + .008 / (abs(r - rw) + .008) * .15);
  return col;
}`},
];
NEW.forEach(g => {
  g.flv = { psy: g.flv[0], techno: g.flv[1], peak: g.flv[2] };
  if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff;
  if(/[?&]try=[^&]*\b(new|classic)\b/.test(location.search)) AEIOU.GENS.push(g);   // A/B: the 50 new patterns join the pool only with ?try=new
});
})();
