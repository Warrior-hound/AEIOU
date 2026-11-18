// aeiou visualizer - generator expansion XVI: LIGHT & MATTER (names prefixed LM_)
// Material effects rendered as neon on black: aurora curtains, plasma arcs / lightning, ferrofluid spikes, ink in water,
// rain ripples / droplets on glass, a dispersing glass prism, lasers through haze with lit dust, soap films / foam,
// ripple-tank interference and growing frost crystals. Each entry is a family: u_gene picks the variant (>= 3 axes),
// u_seed is never used for discrete choices. Motion on u_mtime; per-beat changes only while u_hype is high.
window.AEIOU = window.AEIOU || {};

(function(){
const NEW = [
// ------------------------------------------------------------------ LM_AURORA: aurora curtains - folded ribbons with fine rays rising (or hanging) from a glowing hem
{ name: 'LM_AURORA', style: 'psy', energy: .35, cost: 1, prim: 1.0, sec: .7, xf: [3, 0, 1, 0, 0, 1, 0], fb: .4, zoom: 1.0, orient: true,
  flv: [1.2, .7, .8], aff: [.3, .5, .2, .5, .2, .3, .3, .8], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float auW(float x, float t, float fold, float fk){
  if(fold < .5) return .07 * sin(x * 2.1 + t * .17 + fk * 2.) + .035 * sin(x * 4.7 - t * .23 + fk);
  if(fold < 1.5) return .2 * (noise(vec2(x * 1.4 + fk * 7., t * .07)) - .5) + .03 * sin(x * 3.3 + t * .2);
  return .09 * sin(x * 1.3 + t * .11 + fk) * sin(x * 5.2 - t * .27);
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float nC = 1. + floor(hS(1.) * 3.), dens = mix(18., 40., hS(2.)), dirV = hS(3.) < .7 ? 1. : -1., fold = floor(hS(4.) * 3.);
  float slant = (hS(5.) - .5) * .4, fast = step(.45, u_hype) * floor(u_beatPos);
  vec3 col = vec3(0.);
  for(int k = 0; k < 3; k++){
    float fk = float(k); if(fk >= nC) break;
    float x = p.x + t * (.025 + .015 * fk) * (hS(fk + 6.) < .5 ? 1. : -1.);
    float w0 = auW(x, t, fold, fk), w1 = auW(x + .01, t, fold, fk);
    float y0 = dirV * (-.3 + fk * .13 + .04 * sin(t * .05 + fk)) + w0;
    float edgeOn = 1. + 1.2 * min(abs(w1 - w0) / .01, 2.);                 // folds seen edge-on glow brighter
    float d = (p.y - y0) * dirV;
    float s = x * dens + 2.5 * noise(vec2(x * 3.5 + fk * 9., t * .18)) + d * dens * slant;
    float id = floor(s), g = abs(fract(s) - .5), ls = fwidth(s);
    float ray = smoothstep(ls * 1.3 + .1, 0., g) + .45 * pow(max(1. - 2. * g, 0.), 2.);
    float rb = (.3 + .7 * hash11(id * 1.31 + fk * 17.)) * (.65 + .35 * sin(t * (.4 + .6 * hash11(id * .73)) + id));
    float L = (.16 + .3 * noise(vec2(x * 2.3 + fk * 3., t * .12))) * (.6 + .5 * hash11(id * 2.1 + fk)) * (1. + .35 * u_bass + .6 * u_drop);
    float fall = step(0., d) * exp(-d / L * 2.3);
    float e = smoothstep(px * 1.5 + .0015, 0., abs(d)) + .0025 / (abs(d) + .0025) * .1 * step(d, 0.);
    vec3 c = pal(hS(fk + 11.) + fk * .25 + d * 1.1 + .04 * sin(x * .8) + .17 * fast);
    col += c * (ray * rb * fall * .85 * edgeOn + e * .8 + fall * .07 * edgeOn * noise(vec2(x * 7. + fk * 5., t * .25))) * (1. + .6 * u_kick);
  }
  return col;
}`},
// ------------------------------------------------------------------ LM_PLASMA: plasma globe / Jacob's ladder / forked lightning - jagged arcs with branching
{ name: 'LM_PLASMA', style: 'graphic', energy: .7, cost: 2, prim: 1.0, sec: .5, xf: [3, 1, 0, 0, 0, 0, 0], fb: .25, zoom: 1.0, orient: true,
  flv: [1, 1.1, 1.2], aff: [.8, .7, .8, .4, .7, .6, .6, .4], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float jag(float x, float s){
  return (noise(vec2(x, s)) - .5) + (noise(vec2(x * 2.3, s + 3.1)) - .5) * .5 + (noise(vec2(x * 5.3, s + 7.7)) - .5) * .25 + (noise(vec2(x * 11.7, s + 1.9)) - .5) * .13;
}
float arcL(float d, float px, float w){ float dd = d / max(fwidth(d) / px, 1.); return smoothstep(px * 1.5 + w, 0., dd) + .003 / (dd + .003) * .12; }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float mode = floor(hS(1.) * 3.), hue = hS(20.);
  float amp = 1. + .6 * u_bass + .8 * u_drop, bright = 1. + .7 * u_kick + .5 * u_drop;
  vec3 col = vec3(0.);
  if(mode < .5){                                                          // plasma globe: arcs from the core to the glass
    float r = length(p), a = atan(p.y, p.x), R = .41 + .015 * u_bass;
    float n = 5. + floor(hS(2.) * 4.) + floor(u_drop * 3.);
    for(int k = 0; k < 11; k++){
      float fk = float(k); if(fk >= n) break;
      float a0 = hS(fk * 3.1) * TAU + t * (.12 + .2 * hS(fk * 5.3)) * (hS(fk * 7.) < .5 ? -1. : 1.);
      float aa = a0 + .8 * amp * jag(r * 4.5 + fk * 11., t * .7 + fk) * smoothstep(.03, .2, r);
      float on = step(r, R) * smoothstep(.03, .07, r);
      vec3 c = pal(hue + hS(fk) * .25 + r * .7);
      col += c * on * arcL(abs(mod(a - aa + PI, TAU) - PI) * r, px, .0008 + .003 * (1. - r / R)) * bright;
      float rb = .1 + .18 * hS(fk * 9.1);                                  // a fork leaving the arc
      float ab = aa + (r - rb) * (hS(fk * 4.4) < .5 ? -2.5 : 2.5) + .4 * jag(r * 9. + fk * 5., t * 1.1);
      float onb = on * smoothstep(rb, rb + .02, r) * smoothstep(rb + .17, rb + .05, r);
      col += c * onb * arcL(abs(mod(a - ab + PI, TAU) - PI) * r, px, 0.) * .7 * bright;
      float at = a0 + .8 * amp * jag(R * 4.5 + fk * 11., t * .7 + fk);   // where it touches the glass
      vec2 tp = R * vec2(cos(at), sin(at)) - p;
      col += c * .00025 / (dot(tp, tp) + .0008) * bright;
    }
    col += pal(hue + .55) * (smoothstep(px * 1.5, 0., abs(r - R)) * .6 + smoothstep(px * 1.5, 0., abs(r - R + .012)) * .25);
    col += pal(hue) * (smoothstep(px * 1.5 + .002, 0., abs(r - .045)) + .006 / (r + .006) * .35) * bright;
  } else if(mode < 1.5){                                                  // Jacob's ladder: arcs climbing between two rails
    float sp = .45 + .2 * hS(2.);
    float hwy = .12 + sp * (p.y + .5);
    col += pal(hue + .5) * (smoothstep(px * 1.5 + .002, 0., abs(abs(p.x) - hwy) / sqrt(1. + sp * sp)) * .7) * step(p.y, .52);
    float n = 3. + floor(hS(3.) * 2.);
    for(int k = 0; k < 4; k++){
      float fk = float(k); if(fk >= n) break;
      float ph = fract(t * .06 + fk / n), ya = -.45 + ph * .95, hw = .12 + sp * (ya + .5);
      float s = (p.x + hw) / (2. * hw);
      if(s < 0. || s > 1.) continue;
      float fade = smoothstep(0., .08, ph) * smoothstep(1., .75, ph);
      vec3 c = pal(hue + fk * .13 + ph * .3);
      for(int j = 0; j < 2; j++){
        float fj = float(j);
        float disp = sin(PI * s) * (.07 * amp * jag(s * 6. * (1. + hw) + fk * 13. + fj * 31., t * 1.3 + fk + fj * 4.) + .05 * ph);
        col += c * arcL(abs(p.y - ya - disp), px, .0015 - fj * .001) * fade * (1. - .45 * fj) * bright;
      }
    }
  } else {                                                                // forked lightning from the top, re-striking now and then
    float n = 1. + floor(hS(2.) * 3.);
    for(int k = 0; k < 3; k++){
      float fk = float(k); if(fk >= n) break;
      float cyc = t * .2 + hS(fk * 2.7), sid = floor(cyc), f = fract(cyc);
      float env = .3 + .7 * smoothstep(0., .03, f) * exp(-f * 3.);
      float sd = hash11(sid * 3.7 + fk * 1.3 + u_gene * 5.);
      float x0 = ((fk + .5) / n - .5) * u_aspect * .75 + (sd - .5) * .4;
      float yb = -.5 + .3 * hash11(sd * 9.1);
      float down = .55 - p.y;
      float xb = x0 + .3 * amp * jag(down * 3., sd * 70. + t * .04) * min(down, 1.) + .02 * sin(t * .3 + fk);
      vec3 c = pal(hue + fk * .2 + down * .3);
      col += c * arcL(abs(p.x - xb), px, .002) * step(yb, p.y) * env * bright;
      for(int j = 0; j < 2; j++){
        float fj = float(j);
        float y1 = .3 - fj * .28 - .1 * hash11(sd * 4.3 + fj), d1 = .55 - y1;
        float x1 = x0 + .3 * amp * jag(d1 * 3., sd * 70. + t * .04) * min(d1, 1.) + .02 * sin(t * .3 + fk);
        float sg = hash11(sd * 6.1 + fj) < .5 ? -1. : 1., u = y1 - p.y;
        float xr = x1 + sg * u * (.6 + .5 * hash11(sd + fj * 2.)) + .12 * jag(u * 6. + fj * 9., sd * 30.) * u;
        float onb = step(0., u) * smoothstep(.24, .05, u);
        col += c * arcL(abs(p.x - xr), px, .0005) * onb * env * .7 * bright;
      }
      vec2 gp2 = p - vec2(x0 + .3 * amp * jag((.55 - yb) * 3., sd * 70. + t * .04) * min(.55 - yb, 1.) + .02 * sin(t * .3 + fk), yb);
      col += c * .0004 / (dot(gp2, gp2) + .001) * env * bright;            // the strike point glows
    }
  }
  return col;
}`},
// ------------------------------------------------------------------ LM_FERRO: ferrofluid spikes rising with the bass - a blob, a puddle row over its reflection, or a hex spike field from above
{ name: 'LM_FERRO', style: 'graphic', energy: .55, cost: 1, prim: 1.0, sec: .4, xf: [3, 1, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0, orient: true,
  flv: [.9, 1.2, 1], aff: [.6, .5, .5, .4, .8, .4, .8, .5], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float spk(float u, float sh){ float f = abs(fract(u) - .5) * 2.; return pow(1. - f, sh); }
float spkD(float u, float sh){ float f = abs(fract(u) - .5) * 2.; return 2. * sh * pow(max(1. - f, 1e-4), sh - 1.); }   // |d spk / du|
float lnD(float d, float g, float px, float w){ return smoothstep(px * 1.5 + w, 0., abs(d) / sqrt(1. + g * g)); }   // g = slope of the surface: true distance
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float mode = floor(hS(1.) * 3.), sh = 2. + 2.5 * hS(2.), hue = hS(3.);
  float pump = .05 + .07 * u_bass + .05 * u_kick + .06 * u_drop;
  vec3 col = vec3(0.);
  if(mode < .5){                                                          // a blob of ferrofluid, spikes all round
    float r = length(p), a = atan(p.y, p.x);
    float N = 10. + 2. * floor(hS(4.) * 6.);
    float u = (a + t * .05) / TAU * N, id = mod(floor(u), N);
    float hgt = pump * (.6 + .5 * hash11(id + u_gene * 7.)) * (.75 + .25 * sin(t * .7 + id * 1.7)) * 1.6;
    float R0 = .16 + .015 * sin(t * .3);
    float rs = R0 + hgt * spk(u, sh) + .012 * sin(a * 3. + t * .4);
    float d = r - rs;
    vec3 c1 = pal(hue), c2 = pal(hue + .4);
    float gs = hgt * spkD(u, sh) * N / TAU / max(r, 1e-3);
    col += c1 * (lnD(d, gs, px, .001) * 1.2 + lnD(d + .012, gs, px, 0.) * .3 * smoothstep(R0, R0 + .02, r)) * smoothstep(R0 * .4, R0 * .7, r);
    float axl = abs(fract(u) - .5) / N * TAU * r;
    float lit = max(0., dot(p / max(r, 1e-3), vec2(-.6, .8)));
    col += c2 * smoothstep(px * 1.5 + .001, 0., abs(r - R0 * .62)) * lit * lit * .7;
    float fl = smoothstep(px * 1.5 + .0005, 0., axl) * step(0., d) * exp(-d * 6.) * (.4 + .6 * pow(.5 + .5 * sin(r * 30. - t * 2.), 4.));
    col += c2 * fl * .4;                                                 // magnetic field lines flowing off the tips
  } else if(mode < 1.5){                                                  // a puddle on a floor, a magnet sliding underneath; reflection below
    float fy = -.12, N = 14. + floor(hS(4.) * 10.);
    float yy = p.y >= fy ? p.y : 2. * fy - p.y, refl = p.y >= fy ? 1. : .3 * smoothstep(-.5, fy, p.y);
    float m = .55 * sin(t * .07 + hS(5.) * 6.) * u_aspect * .5;
    float env = exp(-pow((p.x - m) / (.35 + .15 * hS(6.)), 2.)) + .5 * exp(-pow((p.x + m * .8) / .2, 2.));
    float u = p.x * N, id = floor(u);
    float hgt = pump * 3. * env * (.7 + .3 * hash11(id + u_gene * 3.)) * (.85 + .15 * sin(t * .9 + id));
    float ys = fy + .02 * env + hgt * spk(u, sh);
    float d = yy - ys;
    vec3 c1 = pal(hue + .05 * p.x), c2 = pal(hue + .45);
    float gs = hgt * spkD(u, sh) * N;
    col += (c1 * (lnD(d, gs, px, .001) * 1.1 + lnD(d + .012, gs, px, 0.) * .3)) * refl * step(.002, env * hgt + .02 * env);
    col += c2 * smoothstep(px * 1.5, 0., abs(p.y - fy)) * .25 * smoothstep(1.6, 0., abs(p.x - m));
    col += c2 * smoothstep(px * 1.5, 0., abs(fract(u) - .5) / N) * step(d, -.008) * step(fy + .02 * env + .01, yy) * refl * .4;
  } else {                                                                // the Rosensweig hex field from above: topographic rings on every cone
    float sc = 4.5 + floor(hS(4.) * 3.);
    vec2 q = p * sc + vec2(t * .05, 0.);
    vec2 r2 = vec2(1., 1.732), h2 = r2 * .5;
    vec2 a1 = mod(q, r2) - h2, b1 = mod(q - h2, r2) - h2;
    vec2 g = dot(a1, a1) < dot(b1, b1) ? a1 : b1;
    vec2 cp = (q - g) / sc - vec2(t * .05, 0.) / sc;
    vec2 m = vec2(.6 * sin(t * .09 + hS(5.) * 6.) * u_aspect * .5, .18 * cos(t * .13));
    float H = smoothstep(.6, .0, length(cp - m)) * (pump * 14.) + .4 * smoothstep(.5, 0., length(cp + m * .7)) * pump * 10.;
    float dc = length(g);
    float z = H * pow(max(1. - dc / .5, 0.), sh * .7);
    float lv = z * 4.;
    float rg = abs(fract(lv) - .5);
    float ring = smoothstep(fwidth(lv) * 1.5, 0., .5 - rg) * step(.02, z);
    float lit = .45 + .55 * max(0., dot(g / max(dc, 1e-3), vec2(-.7, .7)));
    col += pal(hue + z * .25) * ring * lit * 1.3;
    col += pal(hue + .15) * smoothstep(fwidth(dc) * 1.5, 0., abs(dc - .47)) * smoothstep(.15, .5, H) * .5;
    col += pal(hue + .5) * .0012 / (dc * dc / (sc * sc) * 300. + .0012) * smoothstep(.15, .5, H) * .12;
  }
  return col;
}`},
// ------------------------------------------------------------------ LM_INK: ink in water - warped clouds drawn as glowing iso-lines (falling drops / blooming rings / a drifting stream)
{ name: 'LM_INK', style: 'psy', energy: .4, cost: 2, prim: 1.0, sec: .7, xf: [3, 1, 1, 0, 0, 1, 0], fb: .4, zoom: 1.002, orient: true,
  flv: [1.2, .8, .9], aff: [.3, .4, .3, .6, .2, .4, .4, .9], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float n3(vec2 x){ float v = 0., a = .5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for(int i = 0; i < 3; i++){ v += a * noise(x); x = m * x; a *= .5; } return v / .875; }
vec3 gen(vec2 p){
  float t = u_mtime, mode = floor(hS(1.) * 3.), nl = 3. + floor(hS(2.) * 3.), sc = mix(2.2, 3.6, hS(3.)), hue = hS(5.);
  vec2 q = p * sc;
  vec2 w1 = vec2(n3(q + vec2(0., t * .1) + hS(4.) * 9.), n3(q * 1.1 + vec2(5.2, 1.3) - vec2(t * .08, 0.)));
  vec2 w = vec2(n3(q * .8 + 1.5 * w1 + vec2(1.7, 9.2) + t * .04), n3(q * .8 + 1.5 * w1 + vec2(8.3, 2.8) - t * .03));   // warped twice: the ink curls
  vec2 qw = p + (w - .5) * (.3 + .1 * u_bass + .12 * u_drop);           // warped position: the edges tear into tendrils
  float m = 0.;
  if(mode < .5){                                                          // drops of ink falling through the water
    float n = 2. + floor(hS(6.) * 3.);
    for(int k = 0; k < 4; k++){
      float fk = float(k); if(fk >= n) break;
      float ph = fract(t * .03 + hS(fk * 3.3)), x0 = ((fk + .5) / n - .5) * u_aspect * .8 + (hS(fk * 5.) - .5) * .2;
      vec2 c = vec2(x0 + .05 * sin(t * .2 + fk), .75 - ph * 1.45);
      float R = .08 + .22 * ph;
      vec2 dv = qw - c; dv.y *= 1.4;
      float head = smoothstep(R * 1.3, R * .1, length(dv - vec2(R * .45, 0.))) + smoothstep(R * 1.3, R * .1, length(dv + vec2(R * .45, 0.)));
      float trail = smoothstep(.025 + .08 * (qw.y - c.y), 0., abs(qw.x - x0 - .05 * sin(t * .2 + fk) * (1. - (qw.y - c.y)))) * smoothstep(c.y - .04, c.y + .04, qw.y);
      m = max(m, max(min(head, 1.), trail * .85) * smoothstep(1., .8, ph) * smoothstep(0., .08, ph));
    }
  } else if(mode < 1.5){                                                  // ink drops seen from above, blooming outward in rings
    for(int k = 0; k < 3; k++){
      float fk = float(k);
      float ph = fract(t * .025 + fk / 3. + hS(fk * 2.2) * .2);
      vec2 c = vec2((fk - 1.) * u_aspect * .3 + (hS(fk * 7.) - .5) * .2, (hS(fk * 8.) - .5) * .3);
      vec2 dv = qw - c; float pet = 3. + floor(hS(fk * 9.) * 4.);
      float R = (.04 + .3 * sqrt(ph)) * (1. + .22 * sin(atan(dv.y, dv.x) * pet + t * .1 + fk)), rr = length(dv);
      m = max(m, smoothstep(R + .08, R - .16, rr) * smoothstep(1., .7, ph) * smoothstep(0., .1, ph));
    }
  } else {                                                                // a stream of ink drifting across
    float n = 1. + floor(hS(6.) * 2.);
    for(int k = 0; k < 2; k++){
      float fk = float(k); if(fk >= n) break;
      float yc = .14 * sin(qw.x * 1.7 + t * .15 + fk * 2.) + (fk - (n - 1.) * .5) * .3;
      float wd = .05 + .07 * (.5 + .5 * sin(qw.x * .9 - t * .1 + fk * 3.));
      m = max(m, smoothstep(wd * 1.6, 0., abs(qw.y - yc)));
    }
  }
  float f = n3(q * 1.1 + w * 1.8 + vec2(t * .03, 0.));
  float den = m * .6 + (f - .5) * .7;                                   // the plume lifts the swirling field through the levels
  vec3 col = vec3(0.);
  float fw = fwidth(den);
  for(int i = 0; i < 5; i++){
    float fi = float(i); if(fi >= nl) break;
    float L = .3 + fi * .1;
    col += pal(hue + fi * .17 + f * .5) * smoothstep(fw * 1.4, 0., abs(den - L)) * (1. - .2 * fi);
  }
  return col * smoothstep(0., .25, m) * (1. + .6 * u_kick + .3 * u_drop);
}`},
// ------------------------------------------------------------------ LM_RAIN: rain - ripple rings on a pond (top-down / perspective lake with falling streaks) or beads sliding down glass
{ name: 'LM_RAIN', style: 'psy', energy: .35, cost: 2, prim: 1.0, sec: .8, xf: [3, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [1, 1, .8], aff: [.3, .4, .2, .5, .6, .2, .4, .7], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float rings(vec2 u, float t, float fw, float rate){
  vec2 iu = floor(u); float acc = 0., gs = floor(u_gene * 50.);
  for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
    vec2 c = iu + vec2(float(i), float(j));
    vec2 h = hash22(c + gs);
    float cyc = t * rate * (.7 + .6 * h.x) + h.y, ph = fract(cyc), cid = floor(cyc);
    vec2 o = c + .15 + .7 * hash22(c * 1.7 + cid * 3.1);
    float amp = (1. - ph) * (1. - ph) * step(.3, hash21(c + cid * .31));
    float r = length(u - o), R = ph * 1.05;
    for(int k = 0; k < 3; k++){
      float rr = R - float(k) * .11;
      acc += smoothstep(fw * 1.5 + .012, 0., abs(r - rr)) * step(0., rr) * amp * (1. - .3 * float(k));
    }
    acc += smoothstep(.07, 0., r) * exp(-ph * 25.) * step(.3, hash21(c + cid * .31)) * 1.5;
  }
  return acc;
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float mode = floor(hS(1.) * 3.), hue = hS(2.), rate = (.25 + .2 * hS(3.)) * (1. + .5 * u_drop);
  vec3 col = vec3(0.);
  if(mode < .5){                                                          // the pond from above
    float sc = 4. + 2. * hS(4.);
    vec2 u = p * sc + vec2(t * .03, t * .02);
    col = pal(hue + .1 * sin(u.x * .3 + t * .05)) * rings(u, t, px * sc, rate) * .8;
  } else if(mode < 1.5){                                                  // a lake in perspective, rain falling into it
    float hz = .08 + .06 * hS(4.), ay = hz - p.y;
    if(ay > .004){
      float z = .2 / ay;
      vec2 u = vec2(p.x * z, z) * 2.4 + vec2(0., t * .05);
      float fog = exp(-z * .6) * smoothstep(.02, .2, ay);
      col += pal(hue + z * .05) * rings(u, t, length(fwidth(u)), rate) * fog;
    }
    col += pal(hue + .5) * smoothstep(px * 1.5, 0., abs(ay)) * .3;
    float cw = .011, sx = p.x + p.y * .08, cx = floor(sx / cw);
    float hh = hash11(cx * 1.37 + floor(u_gene * 40.)), hh2 = hash11(cx * 2.91);
    float yy = fract(p.y * .7 + t * (.35 + .3 * hh) + hh2);
    float streak = smoothstep(px * 1.2, 0., abs(fract(sx / cw) - .5) * cw) * smoothstep(0., .02, yy) * smoothstep(.1, .03, yy) * step(.72, hh);
    col += pal(hue + .3 + hh * .2) * streak * .5 * (1. + .5 * u_kick);
  } else {                                                                // droplets on a window pane, some sliding down with a trail
    float sc = 5. + 2. * hS(4.);
    vec2 u = p * sc;
    vec2 iu = floor(u);
    float fw = px * sc;
    for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
      vec2 c = iu + vec2(float(i), float(j)), h = hash22(c + floor(u_gene * 30.));
      vec2 o = c + .2 + .6 * h;
      float rad = .08 + .25 * pow(hash21(c * 1.9 + 3.), 3.);
      vec2 v = u - o; float r = length(v), d = r - rad;
      float rim = smoothstep(fw * 1.5, 0., abs(d)) * (.35 + .65 * smoothstep(.2, -.9, v.y / rad));
      float cres = smoothstep(fw * 1.5 + .01, 0., abs(length(v - vec2(0., rad * .25)) - rad * .62)) * step(d, 0.) * smoothstep(-.1, -.6, v.y / rad);
      float spec = smoothstep(rad * .16 + fw, rad * .05, length(v - rad * vec2(-.35, .4)));
      col += pal(hue + h.x * .3) * (rim * .7 + cres * .8 + spec * .9) * step(.5, hash21(c * 2.3 + 1.));
    }
    float cwid = 1.7, cx = floor(u.x / cwid);
    float hh = hash11(cx * 3.7 + floor(u_gene * 20.)), hh2 = hash11(cx * 5.3 + 1.);
    if(hh > .35){
      float yd = sc * .5 + 1. - fract(t * (.03 + .04 * hh) + hh2) * (sc + 3.);
      float xd = (cx + .5) * cwid + .25 * sin(yd * 1.3 + hh * 6.) * (hh - .35);
      vec2 v = (u - vec2(xd, yd)) * vec2(1., .8);
      float d = length(v) - .3 - .1 * hh;
      float above = u.y - yd;
      float xt = (cx + .5) * cwid + .25 * sin(u.y * 1.3 + hh * 6.) * (hh - .35);
      float trail = smoothstep(fw * 1.5 + .02, 0., abs(u.x - xt)) * step(0., above) * smoothstep(3.5, .3, above);
      float beads = smoothstep(.13, .04, length(vec2(u.x - xt, fract(u.y * 1.6 + hh) - .5))) * step(.3, above) * smoothstep(3., .5, above);
      vec3 c = pal(hue + .45 + hh * .2);
      col += c * (smoothstep(fw * 1.5, 0., abs(d)) * 1.1 + smoothstep(.2, -.5, d) * step(d, 0.) * .15 + trail * .4 + beads * .5);
    }
  }
  return col * (1. + .6 * u_kick);
}`},
// ------------------------------------------------------------------ LM_PRISM: a glass prism splits a beam into a fan of palette light (real 2D refraction, dispersion, total internal reflection)
{ name: 'LM_PRISM', style: 'graphic', energy: .55, cost: 1, prim: 1.1, sec: .3, xf: [4, 1, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0, orient: true,
  flv: [1.1, 1, 1.1], aff: [.6, .7, .2, .3, .5, .4, .3, .3], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
vec2 vtx(vec2 c, float R, float th, float i, float N){ float a = th + i * TAU / N; return c + R * vec2(cos(a), sin(a)); }
float hitPoly(vec2 o, vec2 d, vec2 c, float R, float th, float N, out vec2 nrm){
  float best = 1e9; nrm = vec2(0., 1.);
  for(int i = 0; i < 6; i++){
    float fi = float(i); if(fi >= N) break;
    vec2 a = vtx(c, R, th, fi, N), b = vtx(c, R, th, fi + 1., N), e = b - a;
    vec2 n = normalize(vec2(e.y, -e.x));
    float den = dot(d, n); if(abs(den) < 1e-5) continue;
    float tt = dot(a - o, n) / den; if(tt < 1e-4) continue;
    float s = dot(o + d * tt - a, e) / dot(e, e); if(s < 0. || s > 1.) continue;
    if(tt < best){ best = tt; nrm = n; }
  }
  return best;
}
float beam(vec2 p, float d, float px, float w){ return smoothstep(px * 1.5 + w, 0., d) + .002 / (d + .002) * .1; }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p)), hw = u_aspect * .5;
  float N = hS(1.) < .7 ? 3. : 5.;
  float nBeam = hS(2.) < .6 ? 1. : 2., spin = floor(hS(3.) * 2.), hue = hS(4.);
  float R = N < 3.5 ? .24 : .2;
  vec2 c = vec2(nBeam > 1.5 ? 0. : -.35, .03 * sin(t * .13));
  float th = spin < .5 ? hS(5.) * TAU + t * .07 * (1. + u_drop) : PI * .5 + .45 * sin(t * .11) + (N > 3.5 ? .4 : 0.);
  float disp = (.2 + .15 * hS(6.)) * (1. + .9 * u_drop + .3 * u_bass);
  float bw = .0008 + .0012 * u_kick;
  vec3 white = (pal(hue) + pal(hue + .33) + pal(hue + .67)) * .45;
  vec3 col = vec3(0.);
  for(int b = 0; b < 2; b++){
    float fb = float(b); if(fb >= nBeam) break;
    float sd = fb > .5 ? -1. : 1.;
    vec2 O = vec2(-sd * (hw + .05), (fb > .5 ? -.22 : .18) + .05 * sin(t * .17 + fb));
    vec2 D = normalize(c + vec2(0., .07 * sin(t * .09 + fb * 2.) - .02) - O);
    vec2 n1; float t1 = hitPoly(O, D, c, R, th, N, n1);
    if(t1 > 1e8){ col += white * beam(p, sdSeg(p, O, O + D * 5.), px, bw); continue; }
    vec2 h1 = O + D * t1;
    col += white * beam(p, sdSeg(p, O, h1), px, bw) * 1.1;
    for(int i = 0; i < 7; i++){
      float fi = float(i) / 6.;
      float ior = 1.42 + disp * fi;
      vec3 cc = pal(hue + fi * .8);
      vec2 d2 = refract(D, n1, 1. / ior), n2;
      vec2 o2 = h1 + d2 * 1e-3;
      vec2 h2 = o2 + d2 * hitPoly(o2, d2, c, R, th, N, n2);
      col += cc * beam(p, sdSeg(p, h1, h2), px, 0.) * .22;
      vec2 d3 = refract(d2, -n2, ior);
      vec2 ho = h2;
      if(dot(d3, d3) < .5){                                               // total internal reflection: one more bounce inside
        vec2 dr = reflect(d2, -n2), n3, o3 = h2 + dr * 1e-3;
        vec2 h3 = o3 + dr * hitPoly(o3, dr, c, R, th, N, n3);
        col += cc * beam(p, sdSeg(p, h2, h3), px, 0.) * .3;
        d3 = refract(dr, -n3, ior); ho = h3;
        if(dot(d3, d3) < .5) continue;
      }
      vec2 v = p - ho; float al = max(dot(v, d3), 0.);
      col += cc * beam(p, sdSeg(p, ho, ho + d3 * 5.), px, bw + al * .003) * .6 * (1. + .6 * u_kick) * exp(-al * .25);
    }
  }
  float dp = 1e9, dpi = 1e9;
  for(int i = 0; i < 6; i++){
    float fi = float(i); if(fi >= N) break;
    dp = min(dp, sdSeg(p, vtx(c, R, th, fi, N), vtx(c, R, th, fi + 1., N)));
    dpi = min(dpi, sdSeg(p, vtx(c, R * .86, th, fi, N), vtx(c, R * .86, th, fi + 1., N)));
  }
  col += pal(hue + .55) * (smoothstep(px * 1.5 + .001, 0., dp) * .9 + .0015 / (dp + .0015) * .06 + smoothstep(px * 1.5, 0., dpi) * .2);
  return col;
}`},
// ------------------------------------------------------------------ LM_LASERHAZE: laser beams cutting through haze, dust motes sparkling only where the light hits them
{ name: 'LM_LASERHAZE', style: 'graphic', energy: .75, cost: 1, prim: 1.0, sec: .8, xf: [4, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0, orient: true,
  flv: [.9, 1.2, 1.2], aff: [.8, .7, .3, .4, .7, .5, .5, .2], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p)), hw = u_aspect * .5;
  float mode = floor(hS(1.) * 3.), hue = hS(3.), cspread = .04 + .12 * hS(4.);
  float nB = 5. + floor(hS(2.) * 6.) + floor(u_drop * 4.);
  float fast = step(.45, u_hype) * floor(u_beatPos);
  vec3 col = vec3(0.), litC = vec3(0.);
  for(int k = 0; k < 15; k++){
    float fk = float(k); if(fk >= nB) break;
    float f = fk / max(nB - 1., 1.);
    vec2 O; float ang;
    if(mode < .5){                                                        // one emitter at the bottom: a scissoring fan
      O = vec2(0., -.56);
      ang = PI * .5 + (f - .5) * 1.7 * (.65 + .35 * sin(t * .23)) + .2 * sin(t * .31 + fk * .9);
    } else if(mode < 1.5){                                                // two emitters in the top corners, beams crossing
      float side = mod(fk, 2.) * 2. - 1., g = .12 + .55 * f + .12 * sin(t * .27 + fk * 1.3);
      O = vec2(side * (hw + .02), .56);
      ang = side > 0. ? PI + g : -g;
    } else {                                                              // a forest of beams swaying up from the floor
      O = vec2((f - .5) * 2. * hw * .9, -.56);
      ang = PI * .5 + .45 * sin(t * .37 + fk * 1.3 + hS(5.) * 6.);
    }
    vec2 d = vec2(cos(ang), sin(ang)), v = p - O;
    float al = dot(v, d), dist = abs(v.x * d.y - v.y * d.x), on = step(0., al), att = exp(-al * .3);
    vec3 c = pal(hue + fk * cspread + .13 * mod(fast + fk, 3.));
    float core = smoothstep(px * 1.5 + .0007 * (1. + u_kick), 0., dist);
    float haze = .002 / (dist + .002) * .13;
    col += c * on * (core * 1.1 + haze) * att * (1. + .6 * u_kick);
    litC += c * on * exp(-dist / .016) * att;
    col += c * .0002 / (dot(v, v) + .0006);                               // the emitter
  }
  float sc = 75.;
  vec2 g = (p + vec2(t * .012, .006 * sin(t * .2))) * sc;
  vec2 id = floor(g), fr = fract(g) - .5, o = (hash22(id) - .5) * .5;
  float hd = hash21(id + 7.3);
  float tw = .5 + .5 * sin(t * (1.5 + 3. * hd) + id.x * 1.7);
  float mote = smoothstep(.2 + px * sc, .02, length(fr - o)) * step(.62, hd) * tw;
  col += min(litC, vec3(1.4)) * mote * (1.6 + 1.2 * u_high + u_drop);
  return col;
}`},
// ------------------------------------------------------------------ LM_BUBBLES: soap films - drifting bubbles, one giant swirling bubble, or a foam of Plateau borders
{ name: 'LM_BUBBLES', style: 'psy', energy: .35, cost: 2, prim: 1.0, sec: .7, xf: [3, 0, 0, 0, 1, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [1.2, .7, .8], aff: [.3, .5, .2, .5, .3, .4, .2, .8], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float mode = floor(hS(1.) * 3.), hue = hS(2.), bandK = 10. + 10. * hS(3.);
  vec3 col = vec3(0.);
  if(mode < .5){                                                          // a drift of bubbles rising and wobbling
    float n = 12. + floor(hS(4.) * 9.);
    for(int k = 0; k < 21; k++){
      float fk = float(k); if(fk >= n) break;
      float h1 = hS(fk * 1.7), h2 = hS(fk * 2.9), h3 = hS(fk * 4.3);
      float R = .045 + .11 * h3 * h3;
      float ph = fract(t * (.02 + .025 * h1) + h2);
      vec2 c = vec2((h1 - .5) * u_aspect * .95 + .05 * sin(t * .5 + fk * 2.), -.62 - R + ph * (1.24 + 2. * R));
      vec2 v = p - c; float r = length(v);
      if(r > R * 1.2 + .01) continue;
      float wob = 1. + .025 * sin(atan(v.y, v.x) * 3. + t * 2. + fk) * (1. + 1.5 * u_bass);
      float d = r - R * wob;
      vec2 lv = v / R; float pxl = px / R;
      float th = lv.y * .8 + .7 * noise(lv * 1.2 + vec2(t * .3, fk * 3.)) + t * .04;   // film thickness: drains downward, swirls
      vec3 film = pal(hue + th * 1.2);
      float fres = pow(clamp(r / R, 0., 1.), 7.) * step(d, 0.);
      float bands = smoothstep(.35, .5, abs(fract(th * bandK * .25) - .5) * 2.);
      float hl = smoothstep(pxl * 1.5 + .03, 0., abs(length(lv) - .72)) * smoothstep(.8, .97, dot(lv / max(length(lv), 1e-3), vec2(-.6, .8)));
      col += film * (smoothstep(px * 1.5, 0., abs(d)) * (1. + .5 * u_kick) + fres * (.3 + .6 * bands) + hl * .8);
    }
  } else if(mode < 1.5){                                                  // one giant bubble: thin-film bands swirl across it like weather
    float R = .4 + .015 * u_bass;
    vec2 c = vec2(.25 * sin(t * .05) * u_aspect * .3, .02 * sin(t * .1));
    vec2 v = p - c; float r = length(v);
    float d = r - R * (1. + .02 * sin(atan(v.y, v.x) * 2. + t * .7) * (1. + u_bass));
    vec2 lv = rot(.9 * sin(t * .08) * (1. - r / R)) * (v / R);
    float th = lv.y * .9 + .6 * fbm(lv * 1.6 + vec2(fbm(lv * 1.3 + t * .06), t * .05) * 1.5);
    float lv2 = th * (5. + 3. * hS(4.));
    float iso = smoothstep(fwidth(lv2) * 1.5, 0., .5 - abs(fract(lv2) - .5));
    float inside = step(d, 0.), fres = pow(clamp(r / R, 0., 1.), 4.);
    col += pal(hue + th) * (iso * inside * (.25 + .6 * fres) + smoothstep(px * 1.5, 0., abs(d)) * 1.1 + fres * inside * .08);
    vec2 lu = v / R;
    float hl = smoothstep(px / R * 1.5 + .015, 0., abs(length(lu) - .78)) * smoothstep(.85, .98, dot(lu / max(length(lu), 1e-3), vec2(-.6, .8)));
    col += pal(hue + .5) * hl * inside;
  } else {                                                                // foam: films meet in glowing Plateau borders
    float sc = 4. + 3. * hS(4.);
    vec2 u = p * sc + vec2(0., t * .04);
    vec2 iu = floor(u); float F1 = 9., F2 = 9.; vec2 cid = vec2(0.);
    for(int j = -1; j <= 1; j++) for(int i = -1; i <= 1; i++){
      vec2 c = iu + vec2(float(i), float(j));
      vec2 h = hash22(c + floor(u_gene * 40.));
      vec2 o = c + .5 + .38 * sin(t * .25 * (.5 + h) + h * 6.28);
      float dd = length(u - o);
      if(dd < F1){ F2 = F1; F1 = dd; cid = c; } else if(dd < F2) F2 = dd;
    }
    float e = F2 - F1;
    float film = hash21(cid) + .15 * sin(t * .3 + F1 * 4.);
    vec3 cc = pal(hue + film * .6 + e * .5);
    col += cc * (smoothstep(fwidth(e) * 1.5 + .025, 0., e) * (1. + .6 * u_kick) + .06 * exp(-e * 9.));
    float hl = smoothstep(fwidth(F1) * 1.5 + .02, 0., abs(F1 - .2)) * smoothstep(.3, .9, hash21(cid + 3.));
    col += pal(hue + .5) * hl * .15 * step(.6, hash21(cid + 5.));
  }
  return col * (1. + .3 * u_drop);
}`},
// ------------------------------------------------------------------ LM_FRINGE: ripple-tank interference - wavefronts from moving sources, dark nodal lines between them
{ name: 'LM_FRINGE', style: 'psy', energy: .5, cost: 1, prim: 1.0, sec: .8, xf: [3, 1, 1, 0, 0, 1, 0], fb: .25, zoom: 1.0,
  flv: [1.2, 1, .9], aff: [.5, .5, .2, .7, .4, .6, .4, .5], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float ns = 2. + floor(hS(1.) * 3.), lay = floor(hS(2.) * 3.), sty = floor(hS(3.) * 3.), hue = hS(5.);
  float k = mix(50., 85., hS(4.)) * (1. - .12 * u_bass);
  vec2 A = vec2(0.);
  float wallX = -.75;
  for(int i = 0; i < 4; i++){
    float fi = float(i); if(fi >= ns) break;
    vec2 S;
    if(lay < .5){ float a = fi / ns * TAU + t * .07; S = vec2(cos(a) * .42, sin(a) * .22) * (.75 + .25 * sin(t * .11)); }
    else if(lay < 1.5) S = vec2((fi / (ns - 1.) - .5) * 1.1 * (1. + .3 * sin(t * .09)), .12 * sin(t * .13 + fi * 2.));
    else S = vec2(wallX, (fi / (ns - 1.) - .5) * .3 * (1. + .3 * sin(t * .1)));
    float r = length(p - S), ph = k * r;
    float amp = 1. / sqrt(1. + r * 5.);
    A += amp * vec2(cos(ph), sin(ph));
  }
  float M = length(A) / (ns * .5);
  float om = t * 3. * (1. + .5 * u_drop);
  if(lay > 1.5 && p.x < wallX){ A = vec2(cos(k * p.x), sin(k * p.x)); M = .7; }   // a plane wave hits the slit wall
  float psi = atan(A.y, A.x) - om;
  float g = abs(mod(psi + PI, TAU) - PI);
  float gw = k * px * .9;
  vec3 col = vec3(0.);
  float b = pow(clamp(M, 0., 1.4), 1.5);
  float crest = smoothstep(gw * 1.5, 0., g);
  if(sty < .5) col += pal(hue + M * .3 + length(p) * .2) * crest * b;
  else if(sty < 1.5){
    float trough = smoothstep(gw * 1.5, 0., PI - g);
    col += (pal(hue + M * .2) * crest + pal(hue + .45 + M * .2) * trough * .7) * b;
  } else {
    float iso = smoothstep(fwidth(M) * 1.5, 0., abs(M - 1.1));                // only the brightest fringes: wave segments and their outlines
    col += pal(hue + M * .3) * crest * smoothstep(.55, 1.1, M) * 1.2 + pal(hue + .5) * iso * .45;
  }
  if(lay > 1.5){
    float slit = 1.;
    for(int i = 0; i < 4; i++){ float fi = float(i); if(fi >= ns) break; slit *= step(.025, abs(p.y - (fi / (ns - 1.) - .5) * .3 * (1. + .3 * sin(t * .1)))); }
    col += pal(hue + .6) * smoothstep(px * 1.5 + .002, 0., abs(p.x - wallX)) * slit;
  }
  return col * (1. + .6 * u_kick);
}`},
// ------------------------------------------------------------------ LM_FROST: frost crystals growing - stellar dendrites / sectored plates, sprouting side branches as they grow
{ name: 'LM_FROST', style: 'graphic', energy: .4, cost: 2, prim: 1.0, sec: .6, xf: [3, 1, 1, 0, 1, 0, 0], fb: .3, zoom: 1.0,
  flv: [1, 1, .9], aff: [.4, .5, .3, .5, .4, .3, .4, .5], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
float flake(vec2 q, float L, float nb, float kind, float sd, out float rr){
  float r = length(q), a = atan(q.y, q.x), s = PI / 3.;
  a = abs(mod(a + s * .5, s) - s * .5);                                   // fold into a 30-degree wedge, arm along +x
  vec2 w = r * vec2(cos(a), sin(a));
  rr = r;
  float d = sdSeg(w, vec2(0.), vec2(L, 0.));
  if(kind < .5){                                                          // stellar dendrite: side branches parallel to the next arm
    for(int i = 0; i < 6; i++){
      float fi = float(i); if(fi >= nb) break;
      float x = L * (.2 + .75 * (fi + .5) / nb);
      float lmax = (.5 - .3 * fi / nb) * (.6 + .4 * hash11(fi * 3.1 + sd)) * .55;
      float l = min(max(L - x, 0.) * .8, lmax);
      l = min(l, x * .95);
      d = min(d, sdSeg(w, vec2(x, 0.), vec2(x, 0.) + l * vec2(.5, .866)));
    }
  } else {                                                                // stellar plate: nested hexagons, the arms run on past the plate and branch
    float hx = dot(w, vec2(.866, .5));
    d = sdSeg(w, vec2(0.), vec2(L * 1.35, 0.));
    for(int i = 0; i < 2; i++){ float x = L * (1.08 + .14 * float(i)); d = min(d, sdSeg(w, vec2(x, 0.), vec2(x, 0.) + L * (.16 - .06 * float(i)) * vec2(.5, .866))); }
    for(int i = 0; i < 4; i++){
      float fi = float(i); if(fi >= nb) break;
      float R = L * (.3 + .7 * (fi + 1.) / nb) * .866;
      d = min(d, abs(hx - R));
    }
  }
  return d;
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float cnt = hS(1.) < .4 ? 1. : 3. + floor(hS(2.) * 3.), kind = hS(3.) < .65 ? 0. : 1., outl = floor(hS(4.) * 2.), hue = hS(5.);
  float nb = kind < .5 ? 3. + floor(hS(6.) * 3.) : 2. + floor(hS(6.) * 3.);
  vec3 col = vec3(0.);
  for(int k = 0; k < 6; k++){
    float fk = float(k); if(fk >= cnt) break;
    float big = cnt < 1.5 ? 1. : 0.;
    float g = fract(t * .03 + hS(fk * 2.3)), env = smoothstep(0., .05, g) * smoothstep(1., .85, g);
    vec2 c = big > .5 ? vec2(0.) : vec2(((fk + .5) / cnt - .5) * u_aspect * .85 + (hS(fk * 4.1) - .5) * .2, (hS(fk * 5.7) - .5) * .4);
    float Lm = big > .5 ? (kind > .5 ? .34 : .44) : .17 + .14 * hS(fk * 6.6);
    float L = Lm * (.5 + .5 * smoothstep(0., .6, g)) * (1. + .12 * u_bass + .1 * u_drop);
    vec2 q = rot(t * .04 * (hS(fk * 8.8) < .5 ? -1. : 1.) + hS(fk * 9.9)) * (p - c);
    if(length(q) > L * 1.4 + .03) continue;
    float rr; float d = flake(q, L, nb, kind, fk * 7. + floor(u_gene * 9.), rr);
    float th = (.003 + .006 * big) * (1. - .6 * rr / max(L, 1e-3));
    float e = outl > .5 && kind < .5 ? abs(d - th) : d;                    // hollow ice outline or a solid neon core
    vec3 cc = pal(hue + rr / max(L, 1e-3) * .5 + fk * .11);
    col += cc * (smoothstep(px * 1.5 + .0006, 0., e) + .0015 / (e + .0015) * .08) * env * (1. + 1.1 * u_kick);
    col += pal(hue + .5) * smoothstep(px * 1.5 + .001, 0., abs(rr - L * .14)) * .5 * env;    // the hexagonal heart
    float tip = abs(rr - L * (kind > .5 ? 1.35 : 1.));
    col += pal(hue + .6) * .00015 / (tip * tip + .0004) * env * smoothstep(.02, 0., d) * (1. + u_drop);
  }
  return col;
}`},
];
NEW.forEach(g => {
  g.flv = { psy: g.flv[0], techno: g.flv[1], peak: g.flv[2] };
  if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff;
  AEIOU.GENS.push(g);
});
})();
