// aeiou visualizer - generator expansion XX: DEEP SEA & ALIEN LIFE (names prefixed DS_)
// Bioluminescent creatures and alien organisms glowing in total darkness: comb jellies with rainbow cilia rows, a siphonophore
// chain colony, plankton wakes, chromatophore skin, a hydrothermal tube-worm garden, a gliding manta of light, spore-puffing
// mushrooms, breathing fractal fronds, a tentacle forest and alien eye-flowers. Each entry is a family: u_gene picks the variant
// (>= 3 axes), u_seed is never used for discrete choices. Motion on u_mtime; per-beat changes only while u_hype is high.
window.AEIOU = window.AEIOU || {};

(function(){
const NEW = [
// ------------------------------------------------------------------ DS_COMBJELLY: ctenophores drifting - eight comb rows of beaded cilia with rainbow light running along them
{ name: 'DS_COMBJELLY', style: 'psy', energy: .35, cost: 2, prim: 1.0, sec: .7, xf: [4, 0, 1, 0, 0, 0, 0], fb: .4, zoom: 1.0, orient: true,
  flv: [1.2, .7, .8], aff: [.3, .5, .2, .5, .2, .4, .3, .9], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float prof(float y, float shp){
  if(shp < .5) return .6 * (1. + .14 * y);                                // egg (sea gooseberry)
  if(shp < 1.5) return .5 * (1. + .3 * smoothstep(.3, -1., y));          // thimble (beroe)
  return .52 * (1. + .5 * smoothstep(-.1, -1., y));                      // lobate
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float n = 2. + floor(hS(1.) * 3.), shp = floor(hS(2.) * 3.), tent = step(.4, hS(3.)), hue = hS(4.), pk = mix(9., 17., hS(5.));
  float spd = mix(.15, .35, hS(6.)), sweep = hS(8.) < .5 ? -1. : 1.;
  vec3 col = vec3(0.);
  for(int k = 0; k < 4; k++){
    float fk = float(k); if(fk >= n) break;
    float S = (n < 2.5 ? .3 : (n < 3.5 ? .25 : .21)) * (1. - .15 * fk / n) * (1. + .04 * u_bass);
    float cx = (fract((fk + .5) / n + hS(fk * 3.1) * .12 + t * .008 * sweep) - .5) * (u_aspect + .9);
    vec2 c = vec2(cx, .08 * sin(t * .07 + fk * 2.1) + (hS(fk * 7.3) - .5) * .14 + (tent > .5 ? .06 : .1));
    float tilt = .3 * sin(t * .05 + fk * 1.7) + (hS(fk * 2.3) - .5) * .9;
    vec2 q = rot(tilt) * (p - c) / S;
    if(q.y > 1.5 || abs(q.x) > 2.6 || q.y < (tent > .5 ? -4.6 : -3.4)) continue;
    float pxs = px / S;
    float A = prof(q.y, shp) * (1. + .035 * sin(q.y * 6. - t * 1.6));
    float el = length(vec2(q.x / A, q.y));
    float dB = (el - 1.) / max(length(vec2(q.x / (A * A), q.y)) / max(el, 1e-3), 1e-3);
    vec3 cb = pal(hue + .55 + fk * .2);
    col += cb * (smoothstep(pxs * 1.5 + .006, 0., abs(dB)) * .45 + .012 / (abs(dB) + .012) * .04 + step(dB, 0.) * .02) * (1. + .3 * u_drop);
    vec2 sp = q - vec2(0., .94);                                           // the statocyst at the top
    col += pal(hue + .25) * .0008 / (dot(sp, sp) + .0016) * (1. + u_kick);
    col += cb * smoothstep(pxs * 1.5 + .01, 0., abs(q.x)) * step(q.y, .35) * step(-.92, q.y) * .12;   // the gut
    float spin = t * spd * (hS(fk * 4.4) < .5 ? -1. : 1.) + fk;
    float sy = sqrt(max(1. - q.y * q.y, 0.)) * A;
    float yr = smoothstep(.93, .8, q.y) * smoothstep(-.92, -.75, q.y);    // rows stop short of the poles
    float plate = smoothstep(.34, .08, abs(fract(q.y * pk) - .5));
    float ex = -.8 - q.y, trail = (1. - tent) * step(0., ex) * step(ex, 2.5);   // without tentacles the rows shed their light in a rainbow wake
    float sye = .6 * prof(-.8, shp);
    if((abs(q.x) < A + .1 && abs(q.y) < 1.) || (trail > .5 && abs(q.x) < 2.)){
      for(int j = 0; j < 8; j++){
        float fj = float(j), th = fj * TAU / 8. + spin;
        float z = cos(th), dr = abs(q.x - sy * sin(th));
        float w = .005 + .022 * plate;
        float vis = .25 + .75 * smoothstep(-.2, .35, z);
        float wave = pow(.5 + .5 * sin(q.y * 7. - t * (3. + 3. * u_drop) + fj * .8 + fk), 3.);
        vec3 cr = pal(hue + q.y * .7 - t * .15 + fj * .125 + wave * .25);
        col += cr * (smoothstep(pxs * 1.5 + w, 0., dr) * (.3 + 1.1 * wave) + .01 / (dr + .01) * .06 * wave) * vis * yr * (1. + .8 * u_kick + .5 * u_drop);
        if(trail > .5){
          float xt = sye * sin(th) * (1. + .6 * ex) + .12 * sin(ex * 3.5 - t * 1.4 + fj * 1.7) * ex;
          float dt = abs(q.x - xt), dash = pow(.5 + .5 * sin(ex * 9. - t * 3. + fj), 4.);
          col += pal(hue + ex * .4 - t * .15 + fj * .125) * smoothstep(pxs * 1.5 + .006, 0., dt) * exp(-ex * 1.2) * smoothstep(0., .25, ex) * (.3 + 1.1 * dash) * vis * (1. + .6 * u_kick);
        }
      }
    }
    if(tent > .5){                                                         // two long tentacles with feathery side filaments
      float sv = .05 - q.y;
      if(sv > 0. && sv < 3.9){
        for(int s2 = 0; s2 < 2; s2++){
          float sg = float(s2) * 2. - 1.;
          float ph = sv * 1.8 - t * .9 + fk + sg;
          float xt = sg * (.4 + .22 * sv) + .3 * sin(ph) * min(sv, 1.);
          float sl = sg * .22 + .54 * cos(ph) * min(sv, 1.);
          float dx = q.x - xt, dt = abs(dx) / sqrt(1. + sl * sl);
          float fade = smoothstep(3.9, 1., sv) * smoothstep(0., .3, sv);
          float bead = smoothstep(.3, .0, abs(fract(sv * 5. - t * .3) - .5));
          float hair = smoothstep(pxs * 1.5 + .01, 0., abs(fract(sv * 7. - abs(dx) * 2.5) - .5) / 7.) * smoothstep(.22, .03, abs(dx));
          vec3 ct = pal(hue + .3 + sv * .1);
          col += ct * (smoothstep(pxs * 1.5 + .006 + .02 * bead, 0., dt) * .55 + hair * .16) * fade * (1. + .6 * u_kick);
        }
      }
    }
  }
  return col;
}`},
// ------------------------------------------------------------------ DS_SIPHON: a siphonophore - a long chain colony of glowing bells looping through the dark behind its float, light running down it on every beat
{ name: 'DS_SIPHON', style: 'psy', energy: .4, cost: 2, prim: 1.0, sec: .7, xf: [3, 1, 1, 0, 0, 1, 0], fb: .4, zoom: 1.0,
  flv: [1.2, .8, .8], aff: [.4, .5, .2, .5, .4, .4, .4, .9], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p)), hw = u_aspect * .5;
  float nC = 1. + step(.55, hS(1.)), bell = floor(hS(2.) * 3.), coil = mix(.55, 1.5, hS(3.)), fil = step(.3, hS(4.)), hue = hS(5.);
  float kc = 3. + floor(hS(6.) * 4.), dirX = hS(7.) < .5 ? -1. : 1.;
  vec3 col = vec3(0.);
  for(int k = 0; k < 2; k++){
    float fk = float(k); if(fk >= nC) break;
    float L = u_aspect * (nC > 1.5 ? .5 : .64), A = .14 + .08 * hS(fk + 11.), Rl = coil * .1 * (nC > 1.5 ? .8 : 1.);
    float sz = nC > 1.5 ? .85 : 1.;
    vec2 H = vec2(L * .5 * dirX + .1 * hw * sin(t * .045 + fk * 2.), .08 * sin(t * .06 + fk * 1.3) + (nC > 1.5 ? (fk - .5) * .34 : 0.));
    mat2 B = rot(.1 * sin(t * .05 + fk) + (hS(fk + 13.) - .5) * .25);
    vec2 hv = p - H;                                                       // the gas float leading the colony
    float hd = length(hv / vec2(1.7, 1.)) - .02 * sz;
    vec3 ch = pal(hue + fk * .3);
    col += ch * (smoothstep(px * 1.5 + .001, 0., abs(hd)) * 1.2 + .00008 / (hd * hd + .00008) * .3 + step(hd, 0.) * .12) * (1. + .6 * u_kick);
    float N = nC > 1.5 ? 36. : 56., pulse = u_beat * (N + 6.) - 2., pamp = pow(1. - u_beat, .7) * (.4 + 1.4 * u_kick);
    float pul2 = fract(t * .04 + fk * .5) * (N + 10.) - 5.;
    vec2 Q = H;
    for(int j = 0; j < 56; j++){
      float fj = float(j); if(fj >= N) break;
      float s = (fj + 1.) / N;
      float ph = s * kc * TAU - t * .5 * (1. + .5 * u_drop) + fk * 3.;
      vec2 off = vec2(-s * L * dirX, A * sin(s * 4. - t * .35 + fk * 2.) * sqrt(s)) + Rl * smoothstep(0., .3, s) * vec2(cos(ph) * dirX, sin(ph));
      vec2 R2 = H + B * off;
      vec2 pa = p - Q, ba = R2 - Q;
      float hh = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-7), 0., 1.), ds = length(pa - ba * hh);
      float lit = exp(-pow(fj - pulse, 2.) * .12) * pamp + .5 * exp(-pow(fj - pul2, 2.) * .15);
      vec3 cc = pal(hue + s * .5 + fk * .3 + lit * .15);
      col += cc * smoothstep(px * 1.5, 0., ds) * .3 * (1. + lit);           // the stem
      vec2 dv = normalize(ba + vec2(1e-6, 0.)), nv = vec2(-dv.y, dv.x);
      float br = (s < .15 ? .02 : .014) * sz * (1. - .35 * s) * (1. + .3 * lit + .08 * u_bass);
      vec2 bv = p - R2;
      float al = dot(bv, dv), d;
      if(bell < .5) d = abs(length(bv) - br);
      else if(bell < 1.5) d = abs(length(bv) - br) + step(br * .25, al);  // cups opening toward the tail
      else d = min(abs(length(bv - nv * br * .8) - br * .6), abs(length(bv + nv * br * .8) - br * .6));   // paired swimming bells
      col += cc * (smoothstep(px * 1.5 + .0008, 0., d) + .00003 / (d * d + .00003) * .2) * (.6 + 2. * lit);
      col += cc * .000015 / (dot(bv, bv) + .00003) * (.15 + lit);           // each bell's light organ
      if(fil > .5 && s > .12 && mod(fj, 3.) > 1.5){                         // stinging filaments hanging from the stem, a lure at each end
        float Lf = (.07 + .1 * hash11(fj * 3.7 + fk * 11. + floor(u_gene * 20.))) * sz;
        float yy = R2.y - p.y;
        if(yy > -.01 && yy < Lf + .01){
          float xf = R2.x + .012 * sin(yy * 45. - t * 1.3 + fj) * yy / Lf;
          float bead = smoothstep(.3, 0., abs(fract(yy / .011 - t * .5) - .5));
          col += cc * smoothstep(px * 1.5 + .0012 * bead, 0., abs(p.x - xf)) * step(0., yy) * step(yy, Lf) * (1. - .6 * yy / Lf) * .5 * (1. + lit);
          vec2 lu = p - vec2(R2.x + .012 * sin(Lf * 45. - t * 1.3 + fj), R2.y - Lf);
          col += pal(hue + .5 + s * .3) * .000012 / (dot(lu, lu) + .00002) * (.5 + lit);
        }
      }
      Q = R2;
    }
  }
  return col * (1. + .3 * u_drop);
}`},
// ------------------------------------------------------------------ DS_PLANKTON: dark water full of plankton - unseen swimmers leave long glowing wakes that drift on the current; snares burst, hats twinkle
{ name: 'DS_PLANKTON', style: 'psy', energy: .35, cost: 2, prim: 1.0, sec: .8, xf: [3, 0, 1, 0, 1, 1, 0], fb: .45, zoom: 1.0,
  flv: [1.2, .8, .8], aff: [.3, .4, .3, .6, .4, .3, .4, .9], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec2 mover(float tau, float typ, float fk, float hw){
  float h1 = hS(fk * 3.7 + 1.), h2 = hS(fk * 5.1 + 2.);
  if(typ < .5) return vec2(.85 * hw * sin(tau * (.09 + .05 * h1) + h2 * 6.), .36 * sin(tau * (.13 + .06 * h2) + h1 * 6.));
  if(typ < 1.5){
    vec2 c = vec2((h1 - .5) * hw * 1.4 + .3 * hw * sin(tau * .03 + fk), (h2 - .5) * .4);
    float a = tau * (.45 + .3 * h1) * (h2 < .5 ? -1. : 1.);
    return c + (.13 + .07 * sin(tau * .21 + fk)) * vec2(cos(a) * 1.3, sin(a));
  }
  return vec2(.85 * hw * sin(tau * (.1 + .04 * h1) + h2 * 6.), .3 * sin(tau * (.5 + .3 * h2) + h1 * 6.) * cos(tau * .07 + fk));
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p)), hw = u_aspect * .5;
  float nM = 3. + floor(hS(1.) * 2.) + step(.5, u_drop), typ = floor(hS(2.) * 3.), sc = mix(34., 50., hS(3.)), hue = hS(4.);
  vec2 cur = vec2(.035 + .03 * hS(5.), .02 * (hS(6.) - .5)) * (hS(7.) < .5 ? -1. : 1.);
  float L = 0., Lc = 0., hueL = 0.;
  for(int m = 0; m < 6; m++){
    float fm = float(m); if(fm >= nM) break;
    vec2 a = mover(t, typ, fm, hw);
    for(int i = 1; i < 19; i++){
      float fi = float(i), dt = .3;
      vec2 b = mover(t - fi * dt, typ, fm, hw) + cur * fi * dt;
      vec2 pa = p - a, ba = b - a;
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.);
      float d = length(pa - ba * h), age = (fi - 1. + h) / 18.;
      float w = .01 + .055 * age;
      float l = exp(-d * d / (w * w)) * (1. - age);
      if(l > L){ L = l; hueL = fm * .21 + age * .4; }
      Lc = max(Lc, exp(-d * d / (.003 * .003 + .0001 * age)) * pow(1. - age, 3.));
      a = b;
    }
  }
  float burst = 0.;                                                       // snare: rings of light flare out through the plankton
  for(int j = 0; j < 2; j++){
    float fj = float(j);
    vec2 B = vec2(.75 * hw * sin(t * .05 + fj * 2.3 + hS(8.) * 6.), .28 * cos(t * .07 + fj * 1.7 + hS(9.) * 6.));
    float rb = length(p - B), Rb = .06 + .4 * (1. - u_snare);
    burst += exp(-pow((rb - Rb) / (.02 + .05 * (1. - u_snare)), 2.)) * u_snare;
  }
  vec3 col = pal(hue + hueL + .5) * (L * L * .04 + Lc * .35 * (1. + u_kick));   // the luminous wake and its bright core
  for(int l = 0; l < 2; l++){
    float fl = float(l), s = sc * (1. + .7 * fl);
    vec2 g = (p - cur * t * (.6 + .4 * fl) + .02 * vec2(sin(p.y * 4. + t * .2), cos(p.x * 3. - t * .15))) * s;
    vec2 id = floor(g), f = fract(g) - .5;
    vec2 h = hash22(id + fl * 37. + floor(u_gene * 60.));
    float dd = length(f - (h - .5) * .6);
    float on = step(.4, hash21(id * 1.3 + fl));
    float tw = pow(.5 + .5 * sin(t * (1.5 + 2. * h.x) + h.y * 40.), 6.) * step(.8, h.x);
    float rr = .08 + .07 * h.y;
    float dotv = smoothstep(rr + px * s, rr * .2, dd) * on;
    float lit = L * (1.6 + 1.2 * u_kick + u_drop) + .015 + u_hat * .8 * tw + burst * 1.2;
    col += pal(hue + hueL + h.x * .15 + fl * .1) * dotv * lit * (1. - .35 * fl);
  }
  return col;
}`},
// ------------------------------------------------------------------ DS_SQUIDSKIN: chromatophore skin - pigment sacs swell into star-rimmed discs and shrink to dots as waves of colour pass over
{ name: 'DS_SQUIDSKIN', style: 'psy', energy: .5, cost: 1, prim: 1.0, sec: .7, xf: [3, 1, 1, 0, 0, 1, 1], fb: .25, zoom: 1.0,
  flv: [1.2, 1, .9], aff: [.5, .5, .3, .8, .5, .5, .5, .9], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float skinW(vec2 p, float t, float mode){
  if(mode < .5){ float a = hS(9.) * 6.28; return sin(dot(p, vec2(cos(a), sin(a))) * 8. - t * 1.5 + 2.5 * noise(p * 1.6 + t * .08)); }   // passing clouds
  if(mode < 1.5){ vec2 c = vec2(.2 * u_aspect * sin(t * .07), .1 * cos(t * .09)); return sin(length(p - c) * 14. - t * 1.8 + 1.5 * noise(p * 2. - t * .1)); }
  float r = length(p), a = atan(p.y, p.x);
  return sin(a * (2. + floor(hS(10.) * 3.)) + log(r + .05) * 5. - t * 1.4 + 1.5 * noise(p * 2.));
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float mode = floor(hS(1.) * 3.), sc0 = mix(8., 13., hS(2.)), nArm = 6. + floor(hS(3.) * 7.), nCls = 2. + floor(hS(4.) * 3.), hue = hS(5.), sty = floor(hS(6.) * 2.);
  vec2 drift = vec2(t * .04, t * .025);
  vec3 col = vec3(0.);
  float cover = 0.;
  for(int l = 0; l < 2; l++){
    float fl = float(l), sc = sc0 * (1. + 1.1 * fl);
    vec2 g = (p + drift * (1. - .3 * fl)) * sc;
    float row = floor(g.y), sh = .5 * mod(row, 2.);
    g.x += sh;
    vec2 id = floor(g), f = fract(g) - .5;
    vec2 h = hash22(id + fl * 31. + floor(u_gene * 50.));
    vec2 o = (h - .5) * .2;
    vec2 v = f - o; float r = length(v), a = atan(v.y, v.x);
    vec2 cp = (id + .5 + o - vec2(sh, 0.)) / sc - drift * (1. - .3 * fl);
    float w = skinW(cp, t, mode) * (.8 + .3 * u_bass) + .35 * u_drop + .3 * (h.x - .5);
    float W = smoothstep(.05, .95, w);
    W *= .85 + .15 * sin(t * (.8 + h.y) + h.x * 30.);
    float rad = mix(.04, .36, W) * (1. + .1 * u_kick);
    float dE = r - rad * (1. + .08 * W * sin(a * nArm + h.x * 6.28 + t * .3));
    float pxc = px * sc;
    vec3 cc = pal(hue + floor(h.y * nCls) * (.6 / nCls) + W * .15 + fl * .07);
    float vis = (1. - cover) * (1. - .45 * fl) * (fl < .5 ? 1. : step(.45, hash21(id + 7.7)));
    float rim = smoothstep(pxc * 1.5 + .012, 0., abs(dE));
    float ins = step(dE, 0.);
    float stri = sty > .5 ? smoothstep(pxc * 1.5 + .01, 0., abs(fract(a / TAU * nArm + .5) - .5) * TAU / nArm * r) * step(rad * .3, r) * W : 0.;
    float fill = sty < .5 ? .015 + .045 * W : .012;
    float core = smoothstep(.06 + pxc, .015, r) * (.2 + .5 * (1. - W)) * step(.4, h.x);
    col += cc * (rim * (.25 + .8 * W) + ins * (fill + stri * .45) + core) * vis * (1. + .5 * u_kick);
    cover = max(cover, ins * step(fl, .5));                               // small cells only show between the big ones
  }
  return col;
}`},
// ------------------------------------------------------------------ DS_TUBEWORMS: a hydrothermal vent garden - tall ringed tubes topped by feathery plumes swaying in the current, heat shimmer rising
{ name: 'DS_TUBEWORMS', style: 'psy', energy: .4, cost: 2, prim: 1.0, sec: .6, xf: [4, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [1.2, .8, .8], aff: [.4, .4, .4, .6, .4, .4, .6, .9], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float dens = mix(.11, .19, hS(1.)), sty = floor(hS(2.) * 3.), swayA = mix(.5, 1.1, hS(3.)), hue = hS(4.), xv = (hS(5.) - .5) * u_aspect * .7;
  float cur = .5 * sin(t * .09) + .3 * sin(t * .23 + 1.);
  float yb = -.48;
  vec3 col = vec3(0.);
  {                                                                       // the vent: a chimney breathing shimmering hot water
    float y = p.y - yb - .12, wid = .04 + .2 * max(y, 0.);
    float xx = p.x - xv - cur * .06 * y * y;
    float env = exp(-pow(xx / wid, 2.)) * smoothstep(-.02, .08, y) * smoothstep(.95, .15, y);
    float iso = (noise(vec2(xx * 16., y * 2.2 - t * .9)) + .5 * noise(vec2(xx * 31., y * 4. - t * 1.6))) * 3. + xx * 12.;
    float fw = fwidth(iso);
    col += pal(hue + .6 + y * .4) * smoothstep(fw * 1.5, 0., abs(fract(iso + .5) - .5)) * env * .3 * (1. + .6 * u_bass + .5 * u_drop);
    float cy = p.y - yb;
    float cwid = .05 - .12 * cy;
    col += pal(hue + .15) * smoothstep(px * 1.5, 0., abs(abs(p.x - xv) - cwid)) * step(cy, .12) * step(0., cy) * .5;
    vec2 mv = p - vec2(xv, yb + .12);
    col += pal(hue + .7) * .0006 / (dot(mv, mv) + .0015) * (1. + u_kick);
    vec2 g = vec2(xx * 40., (y - t * .12) * 40.);
    vec2 gi = floor(g), gf = fract(g) - .5;
    col += pal(hue + .65) * smoothstep(.2, .05, length(gf - (hash22(gi) - .5) * .5)) * step(.7, hash21(gi + 3.)) * env * 1.2;
  }
  col += pal(hue + .75) * smoothstep(px * 1.5, 0., abs(p.y - yb - .008 * sin(p.x * 13.))) * .25;   // the sea floor
  for(int R = 0; R < 2; R++){
    float fr = float(R), sc = fr < .5 ? .6 : 1., dim = fr < .5 ? .35 : 1.;
    float cw = dens * (fr < .5 ? .7 : 1.), off = fr * .37, ybR = yb + (fr < .5 ? .06 : 0.);
    float cx0 = floor((p.x + off) / cw);
    for(int i = -1; i <= 1; i++){
      float ci = cx0 + float(i), id = ci + fr * 71. + floor(u_gene * 40.);
      float h1 = hash11(id * 1.37), h2 = hash11(id * 2.71 + 5.), h3 = hash11(id * 4.13 + 1.);
      if(h1 < .22) continue;
      float x0 = (ci + .5 + (h2 - .5) * .45) * cw - off;
      float H = (.22 + .48 * h3) * (fr < .5 ? .8 : 1.);
      float y = p.y - ybR;
      if(y < -.01 || y > H + .16) continue;
      float sw = swayA * (.035 + .03 * h2) * (cur + .35 * sin(t * .4 + id * 1.3));
      float u = clamp(y / H, 0., 1.);
      float xc = x0 + sw * u * u, sl = 2. * sw * u / H;
      float w = (.011 + .006 * h1) * sc * (1.15 - .3 * u);
      float dx = p.x - xc;
      vec3 c1 = pal(hue + h2 * .25 + fr * .1);
      if(y < H){
        float dw = abs(abs(dx) - w) / sqrt(1. + sl * sl);
        float ring = smoothstep(.3, .12, abs(fract(y / (.017 * sc) + h1) - .5)) * step(abs(dx), w);
        col += c1 * (smoothstep(px * 1.5, 0., dw) * .75 + ring * .14 + step(abs(dx), w) * .025) * dim;
      }
      vec2 T = vec2(x0 + sw, ybR + H);
      vec2 v = p - T; float r = length(v);
      float open = (.75 + .25 * sin(t * .3 + id)) * (1. + .3 * u_drop);
      float Lp = (.05 + .05 * h3) * sc * open * (1. + .15 * u_kick);
      if(r > Lp * 1.3 + .01) continue;
      float tilt = atan(sl) + .25 * cur;
      vec2 lv = rot(-tilt) * v;                                            // plume frame: y along the tube's top direction
      vec3 c2 = pal(hue + .4 + r / Lp * .3 + h1 * .1);
      float pl = 0.;
      if(sty < .5){                                                        // a fan of beaded filaments
        float a = atan(lv.x, lv.y), da = .21 * open;
        float j = clamp(floor(a / da + .5), -6., 6.);
        float aj = j * da + .35 * sin(t * .7 + id + j) * r / Lp;
        float d = abs(a - aj) * r;
        float bead = smoothstep(.3, 0., abs(fract(r / (.006 * sc) - t * .4) - .5));
        pl = smoothstep(px * 1.5 + .0008 * bead, 0., d) * step(r, Lp * (1. - .3 * abs(j) / 6.)) * step(abs(a), 1.45);
      } else if(sty < 1.5){                                                // two feathers curling outward, barbs like a herringbone
        for(int s2 = 0; s2 < 2; s2++){
          float sg = float(s2) * 2. - 1.;
          float yy = lv.y / Lp;
          float xcv = sg * .55 * yy * yy * Lp + .04 * Lp * sin(t * .8 + id + sg);
          float dxf = lv.x - xcv;
          float barb = abs(fract((lv.y - abs(dxf) * .9) / (.11 * Lp) + .5) - .5) * .11 * Lp * .75;
          float onF = step(0., yy) * step(yy, 1.1) * smoothstep(.3 * Lp, .05 * Lp, abs(dxf)) * smoothstep(1.1, .8, yy);
          pl += (smoothstep(px * 1.5 + .0006, 0., abs(dxf)) + smoothstep(px * 1.5, 0., barb) * .7) * onF;
        }
      } else {                                                             // spiral cones (Christmas-tree worm)
        for(int s2 = 0; s2 < 2; s2++){
          float sg = float(s2) * 2. - 1.;
          vec2 sv = lv - vec2(sg * .35 * Lp, 0.);
          float yy = sv.y / Lp;
          float rc = .38 * Lp * (1. - yy);
          float ph = yy * 22. - t * 1.3 * sg + id;
          float d = abs(sv.x - rc * sin(ph)) / sqrt(1. + pow(rc * cos(ph) * 22. / Lp, 2.));
          pl += smoothstep(px * 1.5 + .0004, 0., d) * step(0., yy) * step(yy, 1.) * (.45 + .55 * step(0., cos(ph)));
        }
      }
      col += c2 * pl * dim * (.9 + .9 * u_kick + .5 * u_drop);
      col += c2 * .00006 / (r * r + .00025) * dim * open;                 // the crown glows where the plume meets the tube
    }
  }
  return col;
}`},
// ------------------------------------------------------------------ DS_MANTA: a manta of light gliding and banking, veined wings flapping slowly, ribbons of light trailing from the wings through lit marine snow
{ name: 'DS_MANTA', style: 'psy', energy: .35, cost: 2, prim: 1.1, sec: .5, xf: [4, 0, 1, 0, 0, 0, 0], fb: .45, zoom: 1.0, orient: true,
  flv: [1.2, .8, .9], aff: [.3, .5, .1, .3, .2, .3, .3, .8], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0., 1.)); }
float leE(float x){ return .4 - .7 * pow(x, 1.6) + .05 * sin(PI * x); }
float teE(float x){ return -.32 + .02 * x + .14 * sin(PI * pow(x, .8)); }
vec2 mC(float tau){ return vec2(.24 * u_aspect * sin(tau * .055 + hS(7.) * 6.), .12 * sin(tau * .09 + hS(8.) * 6.)); }
vec2 mV(float tau){ return vec2(.24 * u_aspect * .055 * cos(tau * .055 + hS(7.) * 6.), .12 * .09 * cos(tau * .09 + hS(8.) * 6.)) + vec2(1e-4, 0.); }
vec2 anc(float s2, float f){
  float sg = mod(s2, 2.) < .5 ? -1. : 1.;
  if(s2 < 1.5) return vec2(sg * (1. - .12 * f * f), -.3 - .07 * f);   // wing tips
  if(s2 < 3.5) return vec2(sg * .55 * (1. - .12 * f * f), -.19 - .03 * f);   // mid trailing edge
  return vec2(.02 * sin(f * 3.), -.95);                                  // tail
}
vec2 wpt(vec2 b, float tau, float S){ vec2 C = mC(tau), D = normalize(mV(tau)); return C + (D * b.y + vec2(-D.y, D.x) * b.x) * S; }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float vein = floor(hS(2.) * 3.), nRib = floor(hS(3.) * 3.), fs = mix(.5, .9, hS(4.)), hue = hS(5.), snow = step(.35, hS(6.));
  float S = mix(.34, .42, hS(1.)) * (1. + .03 * u_bass);
  vec3 col = vec3(0.);
  vec2 C = mC(t), V = mV(t), dir = normalize(V), dir1 = normalize(mV(t + 1.));
  for(int s2 = 0; s2 < 5; s2++){                                           // ribbons: the recent path of points on the wings
    float fs2 = float(s2);
    if(nRib < .5 && s2 > 1) break;
    if(nRib < 1.5 && (s2 == 2 || s2 == 3)) continue;
    vec2 A = wpt(anc(fs2, sin(t * fs * 3.)), t, S);
    for(int i = 1; i < 19; i++){
      float fi = float(i), tb = t - fi * .4;
      vec2 Db = normalize(mV(tb)), ag = vec2(fi / 18.);
      vec2 B = wpt(anc(fs2, 0.), tb, S) - Db * S * 1.6 * ag.x + vec2(-Db.y, Db.x) * S * .14 * ag.x * sin(ag.x * 9. - t * 1.7 + fs2 * 1.3);
      float d = sdSeg(p, A, B), age = (fi - .5) / 18., fade = (1. - age) * (1. - age);
      float w = .0012 + .005 * age;
      vec3 cr = pal(hue + .5 + age * .5 + fs2 * .07);
      col += cr * (smoothstep(px * 1.5 + w, 0., d) * .85 + .00006 / (d * d + .00006) * .15) * fade * (s2 < 2 ? 1. : .6) * (1. + .6 * u_kick + .4 * u_drop);
      A = B;
    }
  }
  if(snow > .5){                                                           // marine snow, lit up near the manta
    vec2 g = (p + vec2(t * .01, t * .02)) * 30., gi = floor(g);
    vec2 h = hash22(gi + floor(u_gene * 40.));
    float sp = smoothstep(.12 + px * 30., .03, length(fract(g) - .5 - (h - .5) * .6)) * step(.6, h.x);
    col += pal(hue + .6 + h.y * .2) * sp * (.08 + .9 * exp(-length(p - C) * 5.)) * (1. + .5 * u_high);
  }
  float bank = clamp((dir.x * dir1.y - dir.y * dir1.x) * 8., -.7, .7);
  vec2 q = p - C;
  float v = dot(q, dir) / S, u = dot(q, vec2(-dir.y, dir.x)) / S;
  if(abs(v) > 1.1 || abs(u) > 1.5) return col;
  u *= 1. + .12 * max(bank * sign(u), 0.);                               // banking: the inner wing foreshortens
  float f = sin(t * fs * 3.), span = 1. - .12 * f * f;
  float x = abs(u) / span, xc = min(x, 1.);
  float vv = v + .07 * f * xc * xc;
  float le = leE(xc), te = teE(xc);
  float x2 = max(xc - .01, 0.), dle = (le - leE(x2)) / max(xc - x2, 1e-3) / span, dte = (te - teE(x2)) / max(xc - x2, 1e-3) / span;
  float pxb = px / S;
  float dL = abs(vv - le) / sqrt(1. + dle * dle), dT = abs(vv - te) / sqrt(1. + dte * dte);
  float edge = x < 1. ? min(dL, dT) : length(vec2((x - 1.) * span, vv + .3));
  float ins = step(x, 1.) * step(vv, le) * step(te, vv);
  vec3 c1 = pal(hue + xc * .3 + .1 * f);
  col += c1 * (smoothstep(pxb * 1.5 + .005, 0., edge) * 1.2 + .0003 / (edge * edge + .0003) * .08 + ins * .025) * (1. + .4 * u_kick + .4 * u_drop);
  vec2 au = vec2(abs(u), v);
  float horn = min(sdSeg(au, vec2(.09, .36), vec2(.075, .47)), sdSeg(au, vec2(.075, .47), vec2(.04, .52)));
  float tailx = abs(u - .02 * sin(v * 12. - t * 2.)) + step(-.3, v) + step(v, -1.);
  float body = abs(length(vec2(u / .14, (v - .04) / .34)) - 1.) * .14;
  col += c1 * (smoothstep(pxb * 1.5 + .007, 0., horn) + smoothstep(pxb * 1.5 + .004, 0., tailx) * smoothstep(-1., -.35, v) * .8 + smoothstep(pxb * 1.5, 0., body) * .45);
  float rr = length(au), pulse = pow(.5 + .5 * sin(rr * 16. - t * 3.), 4.) * (.5 + u_kick + u_drop);
  float wing = ins * smoothstep(.12, .2, abs(u));
  vec3 c3 = pal(hue + .45 + rr * .4);
  if(vein < .5){                                                           // radial wing rays with light pulsing out along them
    float dr = abs(fract(atan(abs(u), v + .05) * 7. + .5) - .5) / 7. * rr;
    col += c3 * smoothstep(pxb * 1.5 + .003, 0., dr) * wing * (.25 + .9 * pulse);
  } else if(vein < 1.5){                                                   // nested chevrons echoing the leading edge
    float lv = (vv - te) / max(le - te, 1e-3) * 5.;
    col += c3 * smoothstep(pxb * 1.5 + .01, 0., abs(fract(lv - t * .3) - .5) * (le - te) / 5.) * wing * (.3 + .8 * pulse) * step(.6, lv);
  } else {                                                                 // a starry dorsal pattern of photophores
    vec2 sg = au * 14., si = floor(sg);
    float sp = smoothstep(.25, .08, length(fract(sg) - .5 - (hash22(si) - .5) * .4)) * step(.5, hash21(si + 4.1));
    col += c3 * sp * ins * (.4 + .9 * pulse);
  }
  return col;
}`},
// ------------------------------------------------------------------ DS_SPORES: alien mushroom caps glowing on the ground, puffing a ring and a cloud of spores on every kick that drift and fade upward
{ name: 'DS_SPORES', style: 'psy', energy: .45, cost: 2, prim: 1.0, sec: .7, xf: [4, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0, orient: true,
  flv: [1.2, .8, .9], aff: [.5, .5, .3, .5, .6, .5, .5, .9], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float capTop(float x, float shp){
  float ax = min(abs(x), 1.);
  if(shp < .5) return .75 * sqrt(1. - ax * ax);                          // dome
  if(shp < 1.5) return 1.1 * pow(1. - ax, 1.3);                          // pointed witch hat
  return .35 * (1. - ax * ax) + .05 * sin(x * 9.);                       // flat, wavy rim
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float n = 3. + floor(hS(1.) * 3.), shp = floor(hS(2.) * 3.), spS = floor(hS(3.) * 3.), wind = (hS(4.) - .5) * .5, hue = hS(5.);
  vec3 col = vec3(0.);
  float env = 0., envY = 1.;
  for(int m = 0; m < 5; m++){
    float fm = float(m); if(fm >= n) break;
    float h1 = hS(fm * 3.3 + 1.), h2 = hS(fm * 5.7 + 2.), h3 = hS(fm * 7.9 + 3.);
    float xm = ((fm + .5) / n - .5) * u_aspect * .88 + (h1 - .5) * .2;
    float Rc = (.1 + .08 * h2) * (1. + .08 * u_kick + .04 * u_bass) * (n > 4.5 ? .85 : 1.);
    float Hs = .08 + .16 * h3;
    float lean = .025 * sin(t * .2 + fm * 1.7);
    float ygm = -.44 + .03 * sin(xm * 2.3 + hS(6.) * 6.);
    vec2 cc = vec2(xm + lean, ygm + Hs);
    vec3 c1 = pal(hue + h1 * .3), c2 = pal(hue + .45 + h2 * .2);
    float top0 = capTop(0., shp) * Rc;
    float yy = p.y - (cc.y + top0);
    if(yy > -.03){                                                        // this cap's spore plume
      float pc = xm + lean + wind * yy + .05 * sin(yy * 5. - t * .4 + fm * 2.);
      float wd = Rc * .55 + yy * .3;
      float e = exp(-pow((p.x - pc) / wd, 2.)) * exp(-max(yy, 0.) * 1.7) * (.45 + .55 * h2);
      if(e > env){ env = e; envY = max(yy, 0.); }
    }
    float pb = u_beat, ry = top0 + pb * (.16 + .1 * h3);   // every beat a smoke ring of spores leaves the cap
    vec2 rc = vec2(xm + lean + wind * (ry - top0) + .05 * sin((ry - top0) * 5. - t * .4 + fm * 2.), cc.y + ry);
    float rx = Rc * (.5 + 1. * pb), rz = rx * .28;
    float dr = abs(length((p - rc) / vec2(rx, rz)) - 1.) * rz;
    col += c2 * (smoothstep(px * 1.5 + .0015, 0., dr) + .00003 / (dr * dr + .00003) * .12) * pow(1. - pb, 1.5) * (.2 + 1.1 * u_kick + .5 * u_drop);
    if(abs(p.x - xm) > Rc * 1.3 + .05 || p.y > cc.y + Rc * 1.3 + .04) continue;
    vec2 q = (p - cc) / Rc;
    float pxr = px / Rc;
    float tp = capTop(q.x, shp), sl = (capTop(q.x + .02, shp) - tp) / .02;
    float under = -.15 * (1. - q.x * q.x);
    float onX = step(abs(q.x), 1.);
    float dTop = abs(q.y - tp) / sqrt(1. + sl * sl);
    col += c1 * onX * (smoothstep(pxr * 1.5 + .02, 0., dTop) * 1.1 + .0025 / (dTop * dTop + .0025) * .06 * (1. + 3. * u_kick));
    col += c1 * onX * smoothstep(pxr * 1.5 + .01, 0., abs(q.y - under)) * .5;
    vec2 gq = q - vec2(0., -.45);
    float gl2 = abs(fract(atan(gq.x, gq.y) * 2.6 + .5) - .5) / 2.6 * length(gq);
    float gz = step(q.y, under) * step(under - .3 * (1. - abs(q.x)), q.y) * onX;
    col += c2 * smoothstep(pxr * 1.5 + .01, 0., gl2) * gz * (.5 + .8 * u_kick);   // gills glowing under the cap
    float inCap = step(under, q.y) * step(q.y, tp - .1) * onX;
    vec2 sg = q * 4. + vec2(fm * 3.1, 0.), si = floor(sg);
    col += c2 * smoothstep(.24, .1, length(fract(sg) - .5 - (hash22(si + fm) - .5) * .3)) * step(.5, hash21(si + fm * 7.)) * inCap * .7 * (1. + u_kick);
    float sy = (p.y - ygm) / Hs;
    if(sy > 0. && sy < 1.){
      float xs = xm + lean * sy * sy + .008 * sin(sy * 5. + fm);
      float ws = (.013 + .008 * h1) * (1.3 - .4 * sy);
      col += c1 * smoothstep(px * 1.5, 0., abs(abs(p.x - xs) - ws)) * .55;
      col += c1 * smoothstep(.3, .1, abs(fract(sy * 6.) - .5)) * step(abs(p.x - xs), ws) * .08;
    }
  }
  float puff = 1. + 3.5 * u_kick * exp(-envY * 4.) + u_drop;               // the kick puffs a bright fresh cloud out of the caps
  for(int l = 0; l < 2; l++){
    float fl = float(l), s = 34. + 20. * fl;
    vec2 g = vec2(p.x + .03 * sin(p.y * 6. + t * .3 + fl) - wind * t * .03, p.y - t * (.05 + .03 * fl)) * s;
    vec2 id = floor(g), f = fract(g) - .5;
    vec2 h = hash22(id + fl * 19. + floor(u_gene * 40.));
    vec2 dv = f - (h - .5) * .55; float dd = length(dv);
    float on = step(.4, hash21(id * 1.7 + fl));
    float rr = .1 + .07 * h.x, sp;
    if(spS < .5) sp = smoothstep(rr + px * s, rr * .2, dd);
    else if(spS < 1.5) sp = smoothstep(px * s * 1.5, 0., abs(dd - rr * 1.7));
    else sp = smoothstep(px * s * 1.2 + .015, 0., min(abs(dv.x), abs(dv.y))) * smoothstep(rr * 3., 0., dd) + smoothstep(rr * .7 + px * s, 0., dd);
    float tw = .6 + .4 * sin(t * (1. + 2. * h.y) + h.x * 30.);
    col += pal(hue + .3 + h.y * .25 + envY * .5) * sp * on * env * tw * puff * (1. - .4 * fl) * 1.2;
  }
  float yg = -.44 + .03 * sin(p.x * 2.3 + hS(6.) * 6.);
  col += pal(hue + .7) * smoothstep(px * 1.5, 0., abs(p.y - yg)) * .3;
  return col;
}`},
// ------------------------------------------------------------------ DS_FLORA: breathing alien ferns - fiddlehead fronds coiled into a log-spiral that unroll with the bass, two levels of leaflets, veins pulsing
{ name: 'DS_FLORA', style: 'psy', energy: .4, cost: 1, prim: 1.0, sec: .7, xf: [3, 1, 1, 0, 0, 1, 0], fb: .3, zoom: 1.0,
  flv: [1.2, .8, .8], aff: [.4, .6, .2, .7, .3, .5, .3, 1], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float np = 1. + floor(hS(1.) * 3.), K = 3. + floor(hS(2.) * 4.), sty = floor(hS(3.) * 3.), sub = step(.4, hS(4.)), chir = hS(5.) < .5 ? -1. : 1., hue = hS(6.);
  vec3 col = vec3(0.);
  for(int k = 0; k < 3; k++){
    float fk = float(k); if(fk >= np) break;
    vec2 c = np < 1.5 ? vec2(.08 * u_aspect * sin(t * .03), 0.) : vec2(((fk + .5) / np - .5) * u_aspect * .8, (hS(fk * 3.) - .5) * .2);
    float Rm = (np < 1.5 ? .5 : (np < 2.5 ? .44 : .36)) * (1. + .08 * u_bass + .1 * u_drop);
    vec2 q = p - c; float r = length(q);
    if(r > Rm * 1.05) continue;
    float a = (atan(q.y, q.x) + t * .02 * (hS(fk * 5.) - .5)) * chir;
    float open = clamp(.4 + .2 * sin(t * .25 + fk * 2.) + .35 * u_bass + .45 * u_drop, 0., 1.2);
    float m = mix(2.6, .45, open);                                         // curl per log-radius: tight fiddlehead .. open frond
    float u = log(max(r, 1e-4) / Rm);
    float P = TAU / K, sq = sqrt(1. + m * m);
    float nn = mod(a - m * u + fk * 1.3 + .5 * P, P) - .5 * P;            // log-polar offset from the nearest frond
    float ac = nn / sq, al = (u * (1. + m * m) + m * nn) / sq;            // across / along the frond (conformal units)
    float hg = .5 * P / sq;
    float fadeR = smoothstep(Rm, Rm * .75, r);
    float pulse = pow(.5 + .5 * sin(al * 4. + t * 2.2 + fk), 6.) * (.6 + u_kick + u_drop);
    vec3 c1 = pal(hue + al * .06 + fk * .2), c2 = pal(hue + .3 + abs(ac) / hg * .3 + al * .05);
    float dm = abs(ac) * r;
    float f0 = smoothstep(px * 1.5, px * 5., hg * r);
    col += c1 * (smoothstep(px * 1.5, 0., dm) * (.8 + 1.2 * pulse) + .002 / (dm + .002) * .07 * (1. + pulse)) * f0 * fadeR;
    float L1 = hg * .86, Dl = hg * .4;
    float s2 = al + abs(ac) * .7;
    float sd = (fract(s2 / Dl + .5) - .5) * Dl;
    float d1 = abs(sd) / 1.22;
    float onL = step(abs(ac), L1) * smoothstep(L1, L1 * .6, abs(ac));
    float dl;
    if(sty < .5) dl = d1;
    else if(sty < 1.5) dl = abs(d1 - .24 * Dl * sin(PI * clamp(abs(ac) / L1, 0., 1.)));   // leaf outlines
    else dl = length(vec2(d1, (fract(abs(ac) / (Dl * .5)) - .5) * Dl * .5)) - Dl * .07;  // beads of light
    float f1 = smoothstep(px * 2., px * 6., Dl * r);
    col += c2 * smoothstep(px * 1.5, 0., abs(dl) * r) * onL * f1 * fadeR * (.6 + .8 * pulse);
    if(sub > .5){                                                          // the leaflets carry leaflets of their own
      float s3 = abs(ac) - abs(sd) * .8, D2 = Dl * .3;
      float d2 = abs(fract(s3 / D2 + .5) - .5) * D2 * .78 * r;
      float on2 = step(abs(sd), Dl * .4) * onL * step(D2, abs(ac));
      col += pal(hue + .55 + abs(sd) / Dl) * smoothstep(px * 1.5, 0., d2) * on2 * smoothstep(px * 2., px * 6., D2 * r) * fadeR * .45 * (1. + pulse);
    }
    col += pal(hue + .6) * .0004 / (r * r + .0012) * (1. + u_kick);      // the seed of light at the heart of the coil
  }
  return col * (1. + .5 * u_kick);
}`},
// ------------------------------------------------------------------ DS_TENTACLES: a forest of tentacles curling and uncurling, glowing suckers along the inside of each curl, reaching out straight on the drop
{ name: 'DS_TENTACLES', style: 'psy', energy: .5, cost: 3, prim: 1.0, sec: .6, xf: [4, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [1.1, 1, 1], aff: [.5, .4, .3, .6, .5, .4, .8, .9], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float sp = mix(.22, .32, hS(1.)), curlA = mix(7., 13., hS(2.)), suck = floor(hS(3.) * 3.), dir = hS(4.) < .7 ? 1. : -1., back = step(.45, hS(5.)), hue = hS(6.);
  vec3 col = vec3(0.);
  vec2 pp = vec2(p.x, p.y * dir);                                          // grow up from the floor (or hang from the ceiling)
  for(int R = 0; R < 2; R++){
    float fr = float(R); if(fr > back) break;
    float sc = R == 0 ? 1. : .6, dimR = R == 0 ? 1. : .35;
    float spr = sp * sc, off = fr * .5 * spr, yb = -.56 + fr * .1;
    float cx = floor((pp.x - off) / spr);
    for(int i = -1; i <= 1; i++){
      float ci = cx + float(i), id = ci + fr * 57. + floor(u_gene * 30.);
      float h1 = hash11(id * 1.31), h2 = hash11(id * 2.17 + 3.), h3 = hash11(id * 3.73 + 1.);
      vec2 P = vec2((ci + .5 + (h1 - .5) * .3) * spr + off, yb);
      float Lt = (.5 + .35 * h2) * sc * (1. + .22 * u_drop + .04 * u_bass);
      float win = smoothstep(1.3 * spr, 1.05 * spr, abs(pp.x - P.x));
      if(win <= 0. || pp.y > yb + Lt + .05) continue;
      float N = 16.;
      float ang = PI * .5 + .2 * sin(t * .21 + id * 1.9) + .15 * u_bass * sin(t * .9 + id);
      float Th = curlA * sin(t * (.22 + .12 * h3) + id * 2.3) * (1. - .8 * u_drop);   // total curl of the tip (sign = side)
      float sgn = Th < 0. ? -1. : 1.;
      float best = 1e9, bs = 0., ring = 1e9;
      vec2 Q = P;
      for(int j = 0; j < 16; j++){
        float fj = float(j), x0 = fj / N, x1 = (fj + 1.) / N;
        float s0 = 1. - pow(1. - x0, 1.8), s1 = 1. - pow(1. - x1, 1.8), s = .5 * (s0 + s1), ds = (s1 - s0) * Lt;   // finer steps toward the tip
        ang += (Th * 7. * pow(s, 6.) + .5 * sin(s * 5. - t * .7 + id) * (1. - .7 * u_drop)) * (s1 - s0);
        vec2 dv = vec2(cos(ang), sin(ang));
        vec2 Q2 = Q + ds * dv;
        vec2 pa = pp - Q, ba = Q2 - Q;
        float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.);
        float sh = s0 + (s1 - s0) * h, rad = .021 * sc * (1. - .85 * sh) + .0015;
        float sdv = length(pa - ba * h) - rad;
        if(sdv < best){ best = sdv; bs = sh; }
        float rn = .021 * sc * (1. - .85 * s1) + .0015;
        vec2 nrm = vec2(-dv.y, dv.x) * sgn;
        float dS = abs(length(pp - Q2 - nrm * rn * .5) - rn * .3);
        if(suck > 1.5) dS = min(dS, abs(length(pp - Q2 + nrm * rn * .5) - rn * .3));
        if(suck > .5 && suck < 1.5) dS = max(length(pp - Q2 - nrm * rn * .5) - rn * .25, 0.);
        ring = min(ring, dS);
        Q = Q2;
      }
      vec3 c1 = pal(hue + bs * .55 + h1 * .35 + fr * .15);
      col += c1 * (smoothstep(px * 1.5, 0., abs(best)) + step(best, 0.) * .035 + .003 / (abs(best) + .003) * .06) * dimR * win * (1. + .3 * u_kick);
      col += pal(hue + .5 + bs * .3) * smoothstep(px * 1.5, 0., ring) * .9 * dimR * win * (1. + 1.2 * u_kick + .5 * u_drop);
      vec2 tq = pp - Q;
      col += pal(hue + .6) * .00008 / (dot(tq, tq) + .0002) * (1. + u_kick + u_drop) * dimR * win;   // a photophore at every tip
    }
  }
  return col;
}`},
// ------------------------------------------------------------------ DS_EYEBLOOM: alien eye-flowers - petalled blossoms around striated irises that all stare at the same wandering point, opening wide on the drop
{ name: 'DS_EYEBLOOM', style: 'psy', energy: .45, cost: 2, prim: 1.0, sec: .6, xf: [3, 1, 1, 0, 0, 0, 1], fb: .3, zoom: 1.0,
  flv: [1.1, .9, 1], aff: [.4, .5, .2, .5, .4, .5, .7, .8], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float petR(float ph, float pt){ float c = max(cos(ph * PI), 0.); return pt < .5 ? .3 + .7 * sqrt(c) : .25 + .75 * pow(1. - abs(ph) * 2., .7); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p)), hw = u_aspect * .5;
  float n = hS(1.) < .25 ? 1. : (hS(1.) < .65 ? 3. : 5.), np = 5. + floor(hS(2.) * 5.), pup = floor(hS(3.) * 3.), lay = 1. + step(.4, hS(4.)), hue = hS(5.);
  float nSt = 24. + floor(hS(6.) * 3.) * 12., pt = step(.5, hS(9.));
  vec2 G = vec2(.7 * hw * sin(t * .11 + hS(7.) * 6.), .25 * sin(t * .17 + hS(8.) * 6.));   // the point they all stare at
  vec3 col = vec3(0.);
  for(int k = 0; k < 5; k++){
    float fk = float(k); if(fk >= n) break;
    vec2 c; float R;
    if(n < 1.5){ c = vec2(.1 * sin(t * .05), 0.); R = .44; }
    else { c = vec2(((fk + .5) / n - .5) * u_aspect * .85, (mod(fk, 2.) - .5) * .16 + .04 * sin(t * .1 + fk)); R = (n < 3.5 ? .32 : .24) * (.85 + .25 * hS(fk * 3.7)); }
    vec2 q = p - c; float r = length(q);
    if(r > R * 1.3) continue;
    float a = atan(q.y, q.x);
    float open = clamp(.6 + .18 * sin(t * .13 + fk * 1.9) + .4 * u_drop, 0., 1.2);
    float spin = t * .02 * (mod(fk, 2.) < .5 ? 1. : -1.) + hS(fk * 2.1) * 6.;
    float Ri = R * .28 * (.85 + .2 * open);
    float back = smoothstep(Ri * 1.25, Ri * 1.5, r);                      // petals sit behind the eye
    for(int L = 0; L < 2; L++){
      float fl = float(L); if(fl >= lay) break;
      float aa = a + spin + fl * PI / np;
      float ph = fract(aa * np / TAU) - .5;
      float ol = R * (fl < .5 ? 1. : .72) * (.55 + .45 * open);
      float re = ol * petR(ph, pt), re2 = ol * petR(ph + .004, pt);
      float g = (re2 - re) / .004 * np / TAU / max(r, 1e-3);
      float d = abs(r - re) / sqrt(1. + g * g);
      vec3 cp = pal(hue + fl * .17 + r / R * .3);
      float dimL = fl < .5 ? 1. : .6;
      col += cp * (smoothstep(px * 1.5 + .001, 0., d) * 1.1 + .004 / (d + .004) * .06) * back * dimL;
      float dv = min(abs(ph), abs(abs(ph) - .2 * r / ol)) * TAU / np * r;   // a midvein and two side veins, light running out along them
      float run = pow(.5 + .5 * sin(r / R * 14. - t * 2. + fk), 4.);
      col += cp * smoothstep(px * 1.5, 0., dv) * step(r, re * .97) * back * (.2 + .6 * run) * dimL;
      float ec = fract(t * .15 + fl * .5 + fk * .3), de = abs(r - re * (.4 + .55 * ec)) / sqrt(1. + g * g);   // echoes of the outline swelling outward
      col += pal(hue + fl * .17 + .3 + ec * .3) * smoothstep(px * 1.5, 0., de) * back * dimL * sin(PI * ec) * (.35 + .5 * u_kick);
      col += cp * step(r, re) * back * .02 * dimL;
    }
    float lj = floor((a + spin) * np / TAU) + .5, lp = (a + spin) * np / TAU - lj;   // lashes in the gaps between the petals
    float Lr = R * 1.14 * (.6 + .4 * open), bend = .05 * sin(t * .5 + lj * 2.1 + fk) * r / R;
    float dlash = abs(lp - bend) * TAU / np * r;
    col += pal(hue + .65 + r / R * .2) * smoothstep(px * 1.5, 0., dlash) * step(r, Lr) * smoothstep(Ri * 1.3, Ri * 1.8, r) * .55;
    float ta = (lj + .05 * sin(t * .5 + lj * 2.1 + fk) * Lr / R) * TAU / np - spin;
    vec2 tl = q - Lr * vec2(cos(ta), sin(ta));
    col += pal(hue + .7) * .00006 / (dot(tl, tl) + .0001) * (1. + u_kick + u_drop);
    vec2 look = G - c; float lk = length(look);
    look = look / max(lk, 1e-3) * min(lk * .3, Ri * .38);
    vec2 iq = q - look * .45;
    float ir = length(iq), ia = atan(iq.y, iq.x);
    float blink = pow(max(sin(t * .19 + fk * 2.3), 0.), 60.);
    float lx = iq.x / (Ri * 1.35), lidY = Ri * 1.2 * (1. - blink) * max(1. - lx * lx, 0.);
    float inLid = step(abs(iq.y), lidY) * step(abs(lx), 1.);
    vec3 cl = pal(hue + .1);
    col += cl * smoothstep(px * 1.5 + .001, 0., abs(abs(iq.y) - lidY)) * step(abs(lx), 1.) * .9;   // the almond lids
    vec3 ci = pal(hue + .5 + ir / Ri * .3);
    col += ci * smoothstep(px * 1.5 + .001, 0., abs(ir - Ri)) * inLid * (1. + .5 * u_drop);
    vec2 pq = iq - look * .55;
    float Rp = Ri * (.34 + .14 * u_kick + .12 * u_drop), dp;
    if(pup < .5) dp = length(pq) - Rp;
    else if(pup < 1.5) dp = (length(pq / vec2(.35, 1.1)) - Rp) * .35;      // a cat's slit
    else dp = (length(pq / vec2(1.35, .4)) - Rp) * .4;                     // a goat's bar
    float stri = smoothstep(px * 1.5, 0., abs(fract(ia / TAU * nSt + .5) - .5) * TAU / nSt * ir);
    float iris = step(0., dp) * step(ir, Ri) * inLid;
    float col2 = smoothstep(px * 1.5 + .001, 0., abs(ir - Ri * (.66 + .04 * sin(ia * 9. + t * .3))));
    col += ci * (stri * (.25 + .4 * ir / Ri) + col2 * .7 + .05) * iris * (1. + .6 * u_kick);
    col += pal(hue + .8) * (smoothstep(px * 1.5 + .0015, 0., abs(dp)) * 1.3 + .003 / (abs(dp) + .003) * .1) * inLid * (1. + .8 * u_kick);
    vec2 hl = pq - vec2(-.4, .45) * Ri * .5;
    col += pal(hue + .3) * smoothstep(Ri * .09 + px, Ri * .04, length(hl)) * inLid * .8;   // a catch-light
  }
  return col;
}`},
];
NEW.forEach(g => {
  g.flv = { psy: g.flv[0], techno: g.flv[1], peak: g.flv[2] };
  if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff;
  if(/[?&]try=[^&]*\b(new|classic)\b/.test(location.search)) AEIOU.GENS.push(g);   // A/B: the 50 new patterns join the pool only with ?try=new
});
})();
