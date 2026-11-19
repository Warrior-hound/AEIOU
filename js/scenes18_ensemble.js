// aeiou visualizer - generator expansion XVIII: INSTRUMENT ENSEMBLES (names prefixed EN_)
// Each scene is a BAND: every tracked layer of the music has its own visual voice in one composition -
// u_kick (punch), u_snare, u_hat, u_bass (body), u_mid (pads / flow) - so when a layer drops out its element calms
// (but stays faintly alive) and when it returns the element lights up again: the crowd watches the arrangement.
// Orchestra rings, star clusters, a machine, a reef, a skyline, a totem, oscilloscopes, an alien garden, a circuit board
// and a storm. Each entry is a family: u_gene picks the variant (>= 3 axes), u_seed is never used for discrete choices.
// Motion on u_mtime; per-beat changes only while u_hype is high.
window.AEIOU = window.AEIOU || {};

(function(){
const NEW = [
// ------------------------------------------------------------------ EN_ORCHESTRA: concentric band - kick core ring, bass braid wave, snare shards, hat rim sparks, mid aurora veil
{ name: 'EN_ORCHESTRA', style: 'psy', energy: .55, cost: 1, prim: 1.0, sec: .5, xf: [4, 1, 0, 0, 0, 1, 0], fb: .3, zoom: 1.0,
  flv: [1.1, 1, 1.1], aff: [.6, .6, .3, .6, .7, .4, .3, .5], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float gl1(float d, float px, float w){ return smoothstep(px * 1.5 + w, 0., d) + .0015 / (d + .0015) * .08; }
float sdTri(vec2 p, float r){ const float k = 1.7320508; p.x = abs(p.x) - r; p.y = p.y + r / k; if(p.x + k * p.y > 0.) p = vec2(p.x - k * p.y, -k * p.x - p.y) / 2.; p.x -= clamp(p.x, -2. * r, 0.); return -length(p) * sign(p.y); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float r = length(p), a = atan(p.y, p.x);
  vec2 dir = p / max(r, 1e-4);
  float hue = hS(1.), nSh = 5. + floor(hS(2.) * 5.), lobes = 3. + floor(hS(3.) * 5.), veil = floor(hS(4.) * 3.), ringSty = floor(hS(5.) * 3.);
  float nSp = 28. + 8. * floor(hS(6.) * 4.), NR = 70. + 10. * floor(hS(7.) * 5.);
  float aK = .2 + .8 * u_kick, aS = .12 + .88 * u_snare, aH = .15 + .85 * u_hat, aB = .2 + .8 * u_bass, aM = .2 + .8 * u_mid, dr = 1. + .6 * u_drop;
  float hK = hue, hB = hue + .2, hN = hue + .42, hH = hue + .62, hM = hue + .8;
  vec3 col = vec3(0.);
  // MIDS: an aurora veil of fine rays behind everything (rising outward / hanging inward / spiralling)
  float Rv = .5 + .04 * sin(a * 2. + t * .1) + .07 * (noise(dir * 1.8 + vec2(t * .05, -t * .04)) - .5);
  float tw = veil > .5 && veil < 1.5 ? 7. : 0.;
  float s = a / TAU * NR + 2.2 * noise(dir * 2.4 + vec2(t * .07, t * .03)) + r * tw;
  float g = abs(fract(s) - .5), ls = NR / TAU * px / max(r, .02) + tw * px;
  float rid = mod(floor(s), NR);
  float rb = .35 + .65 * (.5 + .5 * sin(t * (.3 + .6 * hash11(rid * 1.7)) + rid * 2.3));
  float ray = smoothstep(ls * 1.5 + .06, 0., g);
  float dv = r - Rv;
  float L = (.22 + .3 * noise(dir * 3. + t * .1)) * (1. + .6 * u_mid);
  float fall = step(0., dv) * exp(-dv / L * 1.7);
  if(veil > 1.5){ float dv2 = r - Rv * 1.85; fall += step(0., dv2) * exp(-dv2 / L * 1.7) * .8; }   // a second curtain further out
  col += pal(hM + dv * .8 + .1 * sin(a)) * (ray * rb * fall * .6 + smoothstep(px * 1.5 + .002, 0., abs(r - Rv)) * .3) * aM;
  // HATS: sparks on the rim
  float Rr = .455;
  float u = (a + t * .02) / TAU * nSp, id = mod(floor(u), nSp), fu = fract(u) - .5;
  float h1 = hash11(id * 1.37 + floor(u_gene * 30.)), h2 = hash11(id * 2.71 + 5.);
  float twk = pow(.5 + .5 * sin(t * (1.5 + 3. * h1) + h2 * 30.), 4.);
  float slen = .004 + (.01 + .05 * h2) * u_hat;
  vec2 sq = vec2(fu * TAU / nSp * r, r - Rr - .012 * h1);
  float sd = length(vec2(sq.x, max(abs(sq.y) - slen, 0.)));
  col += pal(hH + h1 * .2) * (smoothstep(px * 1.5 + .0012, 0., sd) * 1.2 + .00006 / (sd * sd + .0002)) * aH * (.35 + twk) * dr;
  col += pal(hH + .1) * smoothstep(px * 1.5, 0., abs(r - Rr + .02)) * (.12 + .3 * aH) * smoothstep(.1, .3, abs(fu));
  // SNARE: shards bursting at mid radius
  float us = (a - t * .03) / TAU * nSh, ids = mod(floor(us), nSh);
  float ca = (floor(us) + .5) / nSh * TAU + t * .03;
  vec2 q = rot(ca) * p;
  float hs = hash11(ids * 3.1 + floor(u_gene * 20.));
  float Rs = .31 + .012 * sin(t * .4 + ids) + .1 * u_snare * (.6 + .4 * hs);
  float sz = .028 + .022 * hs;
  vec2 sp2 = rot(u_snare * 1.4 * (hs - .5) + .25 * sin(t * .2 + ids)) * (q - vec2(Rs, 0.));
  float dt = sdTri(vec2(sp2.y, sp2.x * .55), sz);
  col += pal(hN + hs * .25) * (gl1(abs(dt), px, .0007) + smoothstep(px * 1.5, 0., abs(dt + sz * .3)) * .45) * aS * dr;
  vec2 q2 = rot(ca + PI / nSh) * p;
  float bl = .02 + .09 * u_snare;
  float db = length(vec2(max(abs(q2.x - .27 - bl) - bl, 0.), q2.y));
  col += pal(hN + .15) * gl1(db, px, .0005) * u_snare * dr;
  // BASS: a rolling braid wave around the core
  float amp = .012 + .05 * u_bass;
  for(int k = 0; k < 2; k++){
    float fk = float(k);
    float ph = a * lobes - t * (.6 + .2 * fk) * (fk > .5 ? -1. : 1.) + fk * PI;
    float rw = .205 + amp * sin(ph);
    float dw = abs(r - rw) / sqrt(1. + pow(amp * lobes * cos(ph) / max(r, .05), 2.));
    col += pal(hB + .1 * sin(ph) + fk * .1) * gl1(dw, px, .001 + .002 * u_bass) * aB * (1. - .35 * fk);
  }
  // KICK: the pulsing core ring + a shock ring thrown out on each hit
  float Rk = .11 + .03 * u_kick, dk = abs(r - Rk), ringL;
  if(ringSty < .5) ringL = gl1(dk, px, .001 + .005 * u_kick);
  else if(ringSty < 1.5) ringL = gl1(dk, px, .001 + .003 * u_kick) + gl1(abs(r - Rk * .72), px, .0006) * .6;
  else ringL = gl1(dk, px, .001 + .004 * u_kick) * (.25 + .75 * smoothstep(.12, .22, abs(fract(a / TAU * 16. + t * .1) - .5)));
  col += pal(hK) * ringL * aK * 1.2 * dr;
  float Rw = Rk + .4 * (1. - u_kick);
  col += pal(hK + .1) * gl1(abs(r - Rw), px, .002) * u_kick * u_kick * .9;
  col += pal(hK + .05) * .003 / (r + .003) * .22 * aK;
  return col;
}`},
// ------------------------------------------------------------------ EN_CONSTELLATION: five star clusters, each wired to one instrument - its figure draws itself while that layer plays
{ name: 'EN_CONSTELLATION', style: 'psy', energy: .45, cost: 2, prim: 1.0, sec: .6, xf: [4, 1, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0,
  flv: [1.2, .9, 1], aff: [.5, .5, .2, .4, .6, .3, .4, .4], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float gl1(float d, float px, float w){ return smoothstep(px * 1.5 + w, 0., d) + .0015 / (d + .0015) * .08; }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
vec2 cenOf(float fc, float arr, float hw, float t){
  float xs = ((fc + .5) / 5. - .5) * 2. * hw * .84;
  vec2 c;
  if(arr < .5) c = vec2(xs, (hS(fc + 10.) - .5) * .36);
  else if(arr < 1.5) c = vec2(xs, (mod(fc, 2.) - .5) * .3);
  else c = vec2(xs, .16 - .34 * pow(xs / hw, 2.));
  return c + .02 * vec2(sin(t * .1 + fc), cos(t * .13 + fc * 2.));
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p)), hw = u_aspect * .5;
  float hue = hS(1.), topo = floor(hS(2.) * 3.), arr = floor(hS(3.) * 3.), perm = floor(hS(4.) * 5.), spread = .14 + .08 * hS(5.);
  float dr = 1.5 + .75 * u_drop;
  vec3 col = vec3(0.);
  // faint dust of background stars
  vec2 g = p * 48. + vec2(t * .05, 0.);
  vec2 gi = floor(g), go = fract(g) - .5 - (hash22(gi + 3.) - .5) * .6;
  float hd = hash21(gi + 1.7);
  col += pal(hue + .5 + hd * .3) * smoothstep(.08 + px * 70., 0., length(go)) * step(.92, hd) * (.1 + .08 * sin(t * (.5 + hd) + hd * 50.));
  float sc = min(1., hw / 1.4);
  for(int c = 0; c < 5; c++){
    float fc = float(c), ins = mod(fc + perm, 5.);
    float lvl = ins < .5 ? u_kick : ins < 1.5 ? u_snare : ins < 2.5 ? u_hat : ins < 3.5 ? u_bass : u_mid;
    float act = .12 + .88 * lvl, hc = hue + ins * spread;
    vec2 cen = cenOf(fc, arr, hw, t);
    float R = (.13 + .06 * hS(fc + 20.)) * (ins > 2.5 && ins < 3.5 ? 1.25 : 1.) * sc;
    vec2 v = p - cen;
    float rv = length(v);
    if(rv > R * 2.2 + .1) continue;
    float n = 5. + floor(hS(fc + 30.) * 3.);
    mat2 rm = rot(t * (.03 + .03 * hS(fc + 40.)) * (hS(fc + 41.) < .5 ? -1. : 1.));
    vec2 prev = vec2(0.), first = vec2(0.);
    for(int j = 0; j < 7; j++){
      float fj = float(j); if(fj >= n) break;
      float aj = fj / n * TAU + (hS(fc * 7. + fj) - .5) * 1.4;
      float rj = R * (.3 + .7 * hS(fc * 11. + fj * 3.));
      vec2 sp = rm * vec2(cos(aj), sin(aj)) * rj * (1. + (ins < .5 ? .12 * u_kick : 0.));
      vec2 d = v - sp; float ds = length(d);
      float mag = .5 + .5 * hS(fc * 13. + fj);
      float tw = .8 + .2 * sin(t * (1. + 2. * hS(fc * 17. + fj)) + fj * 3.);
      if(ins > 1.5 && ins < 2.5) tw *= .6 + .9 * u_hat * pow(.5 + .5 * sin(t * 5. + fj * 2.1 + fc), 3.);
      col += pal(hc + fj * .03) * (smoothstep(.004 + px * 1.5 + .003 * lvl, 0., ds) * 1.3 + .00005 / (ds * ds + .00005) * .8) * mag * tw * (.75 + .8 * act) * dr;
      if(ins > .5 && ins < 1.5){                                          // snare stars throw diffraction spikes
        float sl = .006 + .07 * u_snare * mag;
        float spk = smoothstep(px * 1.2 + .0004, 0., min(abs(d.x), abs(d.y))) * smoothstep(sl, 0., max(abs(d.x), abs(d.y)));
        col += pal(hc + .1) * spk * (.2 + 1.2 * u_snare) * dr;
      }
      if(j == 0) first = sp;
      else {
        vec2 A = (topo > .5 && topo < 1.5) ? first : prev;
        float grow = clamp(lvl * 1.7 - (fj - 1.) / n * .7, 0., 1.);
        vec2 B = mix(A, sp, grow);
        float dl = sdSeg(v, A, B), dg = sdSeg(v, A, sp);
        vec2 ab = sp - A; float al = dot(v - A, ab) / max(dot(ab, ab), 1e-6) * length(ab);
        float dots = smoothstep(.25, .05, abs(fract(al * 70.) - .5));
        float lit = gl1(dl, px, .0005 + .0014 * lvl) * (.25 + 1.1 * lvl);
        if(ins > 3.5) lit *= .5 + 1.5 * pow(.5 + .5 * sin(al * 45. - t * 4.), 6.);    // mids: pulses flowing along the lines
        float echo = 0.;                                                  // the figure rings outward in echoes while its layer plays
        for(int e = 1; e <= 2; e++){
          float fe = float(e), se = 1. + fe * (.22 + .3 * lvl);
          vec2 ve = rot(fe * .12 * lvl) * v / se;
          echo += smoothstep(px * 1.5 / se + .0005, 0., sdSeg(ve, A, B)) * (.55 - .2 * fe);
        }
        col += pal(hc + al * .5) * (lit + smoothstep(px * 1.5, 0., dg) * dots * .4) * dr + pal(hc + .25 + al * .3) * echo * lvl * .8 * dr;
        if(topo > 1.5 && j == int(n) - 1){
          float dc = sdSeg(v, sp, mix(sp, first, grow));
          col += pal(hc + .2) * gl1(dc, px, .0004) * (.2 + 1.1 * lvl) * dr;
        }
      }
      prev = sp;
    }
    col += pal(hc + .4) * exp(-rv * rv / (R * R) * 2.5) * .035 * act * dr;      // a faint nebula behind each cluster
    if(ins < .5){                                                       // kick: a shock ring around its cluster
      float Rw = .02 + R * 1.6 * (1. - u_kick);
      col += pal(hc + .15) * gl1(abs(rv - Rw), px, .0015) * u_kick * u_kick;
    }
    if(ins > 2.5 && ins < 3.5){                                         // bass: a slow dashed halo
      float ah = atan(v.y, v.x) + t * .1;
      col += pal(hc + .3) * smoothstep(px * 1.5 + .001 * lvl, 0., abs(rv - R * 1.2)) * smoothstep(.1, .25, abs(fract(ah / TAU * 24.) - .5)) * (.08 + .7 * lvl);
    }
    if(ins > 1.5 && ins < 2.5){                                         // hats: glitter inside its cluster
      vec2 hg = v * 90. / sc;
      vec2 hi = floor(hg); float hh = hash21(hi + fc * 9.);
      float on = step(.9, hh) * smoothstep(R, R * .3, rv);
      col += pal(hc + hh * .2) * smoothstep(.2, 0., length(fract(hg) - .5)) * on * u_hat * pow(.5 + .5 * sin(t * 6. + hh * 40.), 3.) * 1.4;
    }
  }
  if(u_drop > .01){                                                     // at the drop the clusters link up into one figure
    for(int c = 0; c < 4; c++){
      float fc = float(c);
      vec2 A = cenOf(fc, arr, hw, t), B = cenOf(fc + 1., arr, hw, t);
      float dl = sdSeg(p, A, B);
      vec2 ab = B - A; float al = dot(p - A, ab) / dot(ab, ab);
      col += pal(hue + fc * spread + al * spread) * gl1(dl, px, .0006) * u_drop * .8 * (.5 + .5 * pow(.5 + .5 * sin(al * 30. - t * 5.), 4.));
    }
  }
  return col;
}`},
// ------------------------------------------------------------------ EN_MACHINE: an abstract machine - bass flywheel, kick pistons, snare shutters, hat gears ticking, mid flow through pipes
{ name: 'EN_MACHINE', style: 'graphic', energy: .65, cost: 1, prim: 1.0, sec: .4, xf: [4, 0, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0, orient: true,
  flv: [.8, 1.3, 1.1], aff: [.7, .5, .5, .5, .9, .4, .5, .1], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float gl1(float d, float px, float w){ return smoothstep(px * 1.5 + w, 0., d) + .0015 / (d + .0015) * .08; }
float sdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float gearD(vec2 q, float R, float N, float th, float ang){
  float r = length(q), a = atan(q.y, q.x) - ang;
  float u = fract(a / TAU * N) - .5, k = 6.;
  float s0 = (abs(u) - .25) * k, s = clamp(s0, -.5, .5);
  float slope = abs(s0) < .5 ? th * k * N / TAU : 0.;
  return (r - R - th * s) / sqrt(1. + pow(slope / max(r, 1e-3), 2.));
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p)), hw = u_aspect * .5;
  float flip = hS(1.) < .5 ? 1. : -1.;
  vec2 q = vec2(p.x * flip, p.y);
  float hue = hS(2.), nSpk = 3. + floor(hS(3.) * 6.), nP = 3. + floor(hS(4.) * 3.), nT = 8. + floor(hS(5.) * 5.), nBl = 4. + floor(hS(6.) * 4.);
  float sdir = hS(8.) < .5 ? 1. : -1., fdir = hS(9.) < .5 ? 1. : -1.;
  float aK = .2 + .8 * u_kick, aS = .15 + .85 * u_snare, aH = .15 + .85 * u_hat, aB = .2 + .8 * u_bass, aM = .2 + .8 * u_mid, dr = 1. + .5 * u_drop;
  float hB = hue, hK = hue + .2, hN = hue + .4, hH = hue + .6, hM = hue + .8;
  vec3 col = vec3(0.);
  // MIDS: two pipes carrying the flow between the parts
  vec2 fc = vec2(-hw * .52, .02);
  float FR = .3, wx = hw * .76, wW = min(.16, hw * .18), wH = .27;
  for(int k = 0; k < 2; k++){
    float fk = float(k), yc = fk < .5 ? -.4 : .25;
    float x0 = fc.x + (fk < .5 ? .05 : .2), x1 = wx - wW;
    if(q.x < x0 - .02 || q.x > x1 + .02) continue;
    float dy = abs(q.y - yc), on = step(x0, q.x) * step(q.x, x1);
    float flow = pow(.5 + .5 * sin(q.x * fdir * 22. - t * 3.5 + fk * 2.), 3.);
    col += pal(hM + q.x * .1) * (gl1(abs(dy - .014), px, 0.) * (.18 + .25 * aM) + gl1(dy, px, .002 + .003 * u_mid) * flow * aM * 1.1) * on * dr;
    float fl = abs(fract(q.x * 4. + .5) - .5) / 4.;
    col += pal(hM + .3) * smoothstep(px * 1.5 + .002, 0., fl) * step(dy, .024) * on * .3;
  }
  // BASS: the big flywheel, motion-blurred spokes trailing longer the harder the bass
  {
    vec2 v = q - fc; float r = length(v), a = atan(v.y, v.x);
    float ang = t * .35 * sdir, cell = TAU / nSpk;
    float de = mod(sdir * (ang - a), cell), dsp = min(de, cell - de) * r;
    float inW = step(.045, r) * step(r, FR - .028);
    float trail = exp(-de / (.03 + .5 * u_bass)) * inW;
    col += pal(hB + r) * (gl1(dsp, px, .0015 + .002 * u_bass) * inW * (.4 + .8 * aB) + trail * .22 * aB) * dr;
    col += pal(hB + .1) * (gl1(abs(r - FR), px, .0015 + .004 * u_bass) * (.4 + .8 * aB) + gl1(abs(r - FR + .028), px, 0.) * .5 + gl1(abs(r - .04), px, .001) * .8) * dr;
    float tk = abs(fract((a - ang) / TAU * 48.) - .5) / 48. * TAU * r;
    col += pal(hB + .3) * smoothstep(px * 1.5 + .0007, 0., tk) * step(abs(r - FR - .018), .01) * (.15 + .4 * aB);
    col += pal(hB + .5) * gl1(abs(r - FR - .06 - .03 * u_bass), px, .0005) * u_bass * .5;
  }
  // KICK: a row of pistons, rods shooting up with every kick
  {
    float x0 = -hw * .02, spc = min(.16, hw * .44 / max(nP - 1., 1.));
    float i = clamp(floor((q.x - x0) / spc + .5), 0., nP - 1.), cx = x0 + i * spc;
    float ext = .025 * sin(t * .6 + i * 1.7) + .17 * u_kick * (mod(i, 2.) < .5 ? 1. : .6);
    float yh = -.02 + ext;
    float dhs = sdBox(q - vec2(cx, -.2), vec2(.042, .11));
    float chamber = step(dhs, 0.) * smoothstep(-.31, -.09, q.y) * .15 * aK;
    float drod = abs(q.x - cx) + max(0., max(-.09 - q.y, q.y - yh)) * 9.;
    float dhd = sdBox(q - vec2(cx, yh), vec2(.052, .02));
    vec3 ck = pal(hK + i * .07);
    col += ck * (gl1(abs(dhs), px, .0008) * .6 + chamber + gl1(abs(drod), px, .0012) * .7 * (.4 + .6 * aK) + gl1(abs(dhd), px, .001 + .003 * u_kick) * aK * 1.3) * dr;
    vec2 ev = q - vec2(cx, yh + .05 + .05 * u_kick);
    col += ck * .0006 / (dot(ev, ev) + .003) * u_kick * u_kick;
    col += pal(hK + .3) * gl1(abs(q.y - .25 + .02), px, 0.) * step(x0 - .06, q.x) * step(q.x, x0 + (nP - 1.) * spc + .06) * .2;
  }
  // SNARE: a window of louvre shutters that snap open on the snare, light pouring through
  {
    vec2 v = q - vec2(wx, 0.);
    float dfr = sdBox(v, vec2(wW, wH));
    float bh = 2. * wH / nBl, bi = clamp(floor((v.y + wH) / bh), 0., nBl - 1.), yb = -wH + (bi + .5) * bh;
    float open = .12 + 1.3 * u_snare;
    float hb = bh * .5 * cos(open);
    float dbl = sdBox(v - vec2(0., yb), vec2(wW - .006, hb));
    float inner = step(dfr, 0.) * step(0., dbl);
    float rays = smoothstep(.3, .5, abs(fract(v.x * 30.) - .5)) * .2 + .8 * smoothstep(px * 30. + .05, 0., abs(abs(fract(sdBox(v, vec2(.0)) * 18.) - .5) - .5));
    col += pal(hN + v.y * .4) * (gl1(abs(dfr), px, .001) * .8 + gl1(abs(dbl), px, .0006) * step(dfr, 0.) * (.3 + .8 * aS)) * dr;
    col += pal(hN + .2 + length(v) * .8) * inner * rays * sin(open) * (.08 + .5 * u_snare) * dr;
  }
  // HATS: small gears along the top, ticking
  {
    float GR = .045, gsp = GR * 2.05, gx0 = -hw * .22;
    float nG = floor((hw * .62 - gx0) / gsp);
    float i = clamp(floor((q.x - gx0) / gsp + .5), 0., nG), cx = gx0 + i * gsp, gy = .38 + (mod(i, 2.) < .5 ? 0. : -.012);
    float tk = t * 1.6, tick = floor(tk) + smoothstep(0., .3, fract(tk));
    float dirg = mod(i, 2.) < .5 ? 1. : -1.;
    float ang = dirg * tick * TAU / nT + (dirg < 0. ? PI / nT : 0.);
    vec2 v = q - vec2(cx, gy);
    float dg = gearD(v, GR, nT, .009, ang);
    col += pal(hH + i * .05) * (gl1(abs(dg), px, .0006) * (.35 + .9 * aH) + gl1(abs(length(v) - .012), px, 0.) * .4) * dr;
    float tw = pow(.5 + .5 * sin(t * 4. + i * 2.3), 6.);
    vec2 cv = q - vec2(cx + gsp * .5, .38 - .006);
    col += pal(hH + .3) * .00012 / (dot(cv, cv) + .0003) * u_hat * (.3 + tw) * step(i, nG - 1.);
  }
  return col;
}`},
// ------------------------------------------------------------------ EN_REEF: an abstract reef - bass tides sway the fronds, kick anemones pulse, hat plankton glints, a snare school of light, mid caustics
{ name: 'EN_REEF', style: 'psy', energy: .45, cost: 2, prim: 1.0, sec: .5, xf: [4, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0, orient: true,
  flv: [1.2, .8, .9], aff: [.4, .5, .2, .6, .5, .3, .3, .9], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float gl1(float d, float px, float w){ return smoothstep(px * 1.5 + w, 0., d) + .0015 / (d + .0015) * .08; }
float gY(float x){ return -.43 + .025 * sin(x * 1.7 + hS(7.) * 6.) + .015 * sin(x * 4.3); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p)), hw = u_aspect * .5;
  float hue = hS(1.), nF = 6. + floor(hS(2.) * 5.), fSty = floor(hS(3.) * 2.), nA = 2. + floor(hS(4.) * 2.), cSc = 4. + 3. * hS(5.), path = floor(hS(6.) * 2.);
  float aK = .2 + .8 * u_kick, aS = .12 + .88 * u_snare, aH = .15 + .85 * u_hat, aB = .2 + .8 * u_bass, aM = .2 + .8 * u_mid, dr = 1. + .5 * u_drop;
  float hB = hue, hK = hue + .5, hH = hue + .25, hN = hue + .7, hM = hue + .12;
  vec3 col = vec3(0.);
  float yg = gY(p.x);
  col += pal(hM + .3) * gl1(abs(p.y - yg), px, .0008) * .3;
  // MIDS: a caustic web from the surface, fading with depth
  {
    vec2 u = vec2(p.x, p.y * 1.3) * cSc + vec2(t * .05, hS(9.) * 6.);   // two meandering wave nets: bright where they cross
    float f1 = sin(u.x * 1.3 + t * .5 + 1.4 * sin(u.y * 1.1 - t * .3)) + sin(u.y * 1.7 - t * .4 + 1.2 * sin(u.x * .9 + t * .35));
    float f2 = sin(u.x * 1.1 - u.y * .8 - t * .45 + 1.3 * sin(u.y * 1.4 + t * .25)) + sin(u.x * .7 + u.y * 1.5 + t * .3 + 1.1 * sin(u.x * 1.6 - t * .4));
    float l1 = smoothstep(fwidth(f1) * 1.5 + .012, 0., abs(f1)), l2 = smoothstep(fwidth(f2) * 1.5 + .012, 0., abs(f2));
    float depth = smoothstep(-.3, .5, p.y);
    col += pal(hM + f2 * .08 + p.x * .05) * (l1 * .55 + l2 * .45 + l1 * l2 * 2.) * depth * depth * .55 * aM * dr;
    float gr = p.x + p.y * .4;
    float rays = pow(.5 + .5 * sin(gr * 9. + 2. * noise(vec2(gr * 2., t * .1))), 12.);
    col += pal(hM + .2) * rays * depth * .06 * aM;
  }
  // HATS: drifting plankton glints
  {
    vec2 g = (p + vec2(t * .01, -t * .015)) * 26.;
    vec2 id = floor(g), fr = fract(g) - .5, o = (hash22(id + 2.) - .5) * .6;
    float hh = hash21(id + 3.1), tw = .5 + .5 * sin(t * (1. + 2. * hh) + hh * 40.);
    float on = step(.93 - .13 * u_hat, hh), dd = length(fr - o);
    col += pal(hH + hh * .3) * (smoothstep(.05 + px * 40., 0., dd) + .002 / (dd * dd + .01) * .3) * on * tw * tw * (.2 + 1.3 * aH);
  }
  // BASS: fronds swaying in the tide
  for(int k = 0; k < 11; k++){
    float fk = float(k); if(fk >= nF) break;
    float xb =((fk + .5) / nF - .5) * 2. * hw * .95 + (hS(fk + 10.) - .5) * .15;
    if(abs(p.x - xb) > .32) continue;
    float yb = gY(xb), H = .33 + .4 * hS(fk + 20.);
    float s = (p.y - yb) / H;
    if(s < -.02 || s > 1.05) continue;
    s = clamp(s, 0., 1.);
    float sw = .025 + .13 * u_bass, ph = t * .7 + fk * 1.3 + s * 2.2;
    float xs = xb + sw * pow(s, 1.6) * sin(ph) + .02 * s * sin(t * .3 + fk);
    float dxdy = (sw * (1.6 * pow(s, .6) * sin(ph) + pow(s, 1.6) * 2.2 * cos(ph)) + .02 * sin(t * .3 + fk)) / H;
    float nrm = sqrt(1. + dxdy * dxdy), dx = p.x - xs;
    vec3 cf = pal(hB + s * .35 + fk * .04);
    float b = .35 + .7 * aB;
    col += cf * gl1(abs(dx) / nrm, px, .0006) * b * .8 * dr;
    float xs2 = xb + .012 + sw * .8 * pow(s, 1.4) * sin(ph + .9) + .02 * s * sin(t * .3 + fk);   // a second, lagging strand
    col += pal(hB + s * .35 + .15) * gl1(abs(p.x - xs2) / nrm, px, 0.) * b * .45 * step(s, .85) * dr;
    if(fSty < .5){
      float w = (.004 + .02 * pow(abs(sin(s * (7. + 4. * hS(fk + 30.)) * PI)), .7)) * (1. - .55 * s);
      col += cf * smoothstep(px * 1.5 + .0006, 0., abs(abs(dx) - w) / nrm) * b * .8 * dr;
    } else {
      float sn = s * 11., bd = length(vec2(dx, (fract(sn) - .5) * H / 11.));
      col += cf * gl1(abs(bd - .009 * (1. - .4 * s)), px, 0.) * b * step(.04, s) * dr;
    }
    vec2 tv = p - vec2(xs, yb + H);
    col += pal(hB + .4) * .00008 / (dot(tv, tv) + .0002) * b;
  }
  // KICK: anemones on the floor, tentacles flaring with each kick
  for(int k = 0; k < 3; k++){
    float fk = float(k); if(fk >= nA) break;
    float xa = ((fk + .5) / nA - .5) * 2. * hw * .72 + (hS(fk + 40.) - .5) * .3;
    vec2 v = p - vec2(xa, gY(xa) + .015);
    float r = length(v);
    if(r > .3) continue;
    float an = atan(v.x, v.y);
    float nt = 11. + floor(hS(fk + 50.) * 6.);
    float L = (.075 + .035 * hS(fk + 60.)) * (1. + 1.1 * u_kick);
    float ua = an / 2.6 * nt, cl = floor(ua + .5);
    float wav = .14 * sin(r * 35. - t * 2. + cl) * r / L;
    float dl = abs(ua - cl - wav) * 2.6 / nt * r;
    float on = step(abs(an), 1.35) * smoothstep(.025, .035, r) * step(r, L);
    vec3 ca = pal(hK + r * 2. + fk * .1);
    col += ca * gl1(dl, px, .0005 + .001 * u_kick) * on * (.35 + .9 * aK) * dr;
    float ta = (cl / nt * 2.6) * step(abs(cl / nt * 2.6), 1.35);
    vec2 tp = v - L * vec2(sin(ta + .14 * sin(L * 35. - t * 2. + cl) * 2.6 / nt), cos(ta));
    col += ca * .00005 / (dot(tp, tp) + .00008) * (.3 + aK) * step(abs(cl / nt * 2.6), 1.35);
    float body = abs(length(v * vec2(1., 1.6)) - .03);
    col += pal(hK + .2) * gl1(body, px, .001) * step(-.005, v.y) * (.4 + .6 * aK);
  }
  // SNARE: a school of light that flashes and scatters on the snare
  {
    float sp = 1. + 1.8 * u_snare;
    vec2 c0 = vec2(sin(t * .11 + hS(8.) * 6.) * hw * .55, .12 + .1 * sin(t * .17));
    if(length(p - c0) < .3 * sp + .1){
      for(int k = 0; k < 16; k++){
        float fk = float(k);
        float s = t * .11 - fk * .022 * (path < .5 ? 1. : .5);
        vec2 c = vec2(sin(s + hS(8.) * 6.) * hw * .55, .12 + .1 * sin(s * 1.55));
        c += (path < .5 ? .035 : .06) * vec2(sin(fk * 2.3 + t * .5), cos(fk * 1.7 + t * .4)) * sp;
        vec2 dv = normalize(vec2(cos(s + hS(8.) * 6.) * hw * .55, .155 * cos(s * 1.55)) + 1e-4);
        vec2 l = vec2(dot(p - c, dv), dot(p - c, vec2(-dv.y, dv.x)));
        float body = length(vec2(max(abs(l.x) - .008, 0.), l.y)), tail = length(vec2(l.x + .011, max(abs(l.y) - .004, 0.)));
        float d = min(body, tail);
        col += pal(hN + fk * .015) * (smoothstep(px * 1.5 + .0012, 0., d) + .00003 / (d * d + .00006) * u_snare) * (.2 + 1.4 * aS) * dr;
      }
    }
  }
  return col;
}`},
// ------------------------------------------------------------------ EN_SKYLINE: neon city over water - bass lights the windows, kick the waterfront, hats the antenna beacons, snare the abstract billboards, mids the searchlights
{ name: 'EN_SKYLINE', style: 'graphic', energy: .6, cost: 2, prim: 1.0, sec: .4, xf: [4, 0, 1, 0, 0, 0, 0], fb: .25, zoom: 1.0, orient: true,
  flv: [.9, 1.2, 1.1], aff: [.6, .6, .3, .6, .7, .4, .4, .1], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float gl1(float d, float px, float w){ return smoothstep(px * 1.5 + w, 0., d) + .0015 / (d + .0015) * .08; }
float sdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float gWL, gW, gH, gBill, gSeed, gNS, hue;
vec3 city(vec2 q, float px){
  float t = u_mtime;
  float aK = .2 + .8 * u_kick, aS = .12 + .88 * u_snare, aH = .15 + .85 * u_hat, aB = .2 + .8 * u_bass, aM = .2 + .8 * u_mid, dr = 1. + .5 * u_drop;
  float hB = hue, hK = hue + .5, hH = hue + .3, hN = hue + .7, hM = hue + .15;
  vec3 col = vec3(0.);
  // near row
  float W = gW, cx = floor(q.x / W);
  float hb = hash11(cx * 1.73 + gSeed), hb2 = hash11(cx * 3.17 + gSeed + 1.);
  float bw = W * (.3 + .15 * hb2), H = .07 + gH * pow(hb, 1.3);
  vec2 c = vec2((cx + .5) * W + (hb2 - .5) * W * .1, gWL + H * .5);
  vec2 lq = q - c;
  float db = sdBox(lq, vec2(bw, H * .5)), inN = step(db, 0.);
  // far row (only between the near towers)
  float W2 = W * .62, cx2 = floor((q.x + W * .31) / W2);
  float hf = hash11(cx2 * 2.37 + gSeed + 5.), H2 = .1 + gH * 1.15 * pow(hf, 1.1);
  float db2 = sdBox(q - vec2((cx2 + .5) * W2 - W * .31, gWL + H2 * .5), vec2(W2 * .42, H2 * .5)), inF = step(db2, 0.) * (1. - inN);
  // MIDS: searchlights sweeping the sky from behind the towers
  for(int k = 0; k < 3; k++){
    float fk = float(k); if(fk >= gNS) break;
    vec2 o = vec2((fk - (gNS - 1.) * .5) * .9 + .2 * sin(fk * 3.1 + gSeed), gWL + .05);
    float ang = PI * .5 + .55 * sin(t * (.21 + .07 * fk) + fk * 2.1 + gSeed);
    vec2 d = vec2(cos(ang), sin(ang)), v = q - o;
    float al = dot(v, d), pr = abs(v.x * d.y - v.y * d.x), w = .006 + al * .07;
    float cone = smoothstep(w, w * .2, pr) * step(0., al) * exp(-al * .9);
    float edge = gl1(abs(pr - w), px, 0.) * step(0., al) * exp(-al * 1.2);
    col += pal(hM + fk * .12 + al * .2) * (cone * .1 + edge * .7) * aM * (1. - inN) * (1. - inF) * dr;
  }
  // far towers: dim outlines and a few lights
  col += pal(hB + .55) * gl1(abs(db2), px, 0.) * (1. - inN) * step(gWL, q.y) * .16;
  vec2 wf2 = (q - vec2(0., gWL)) / vec2(.02, .03);
  col += pal(hB + .6) * smoothstep(.22, .12, length(fract(wf2) - .5)) * inF * step(hash21(floor(wf2) + 9.), .06 + .2 * u_bass) * .25;
  // near towers: outline, windows (bass)
  col += pal(hB + hb * .15) * gl1(abs(db), px, .0006) * step(gWL - .001, q.y) * .55 * dr;
  vec2 wg = (lq + vec2(bw, H * .5) - vec2(.012, .014)) / vec2(.024, .032);
  vec2 wid = floor(wg);
  float inWin = step(0., wid.x) * step(wid.x, floor((bw * 2. - .024) / .024) - 1.) * step(0., wid.y) * step(wid.y, floor((H - .03) / .032) - 1.);
  float lit = step(hash21(wid + cx * 17.31 + gSeed), .1 + .6 * u_bass);
  float wd = sdBox(fract(wg) - .5, vec2(.24, .28));
  col += pal(hB + .25 + hash21(wid + cx) * .2) * (smoothstep(.05, -.05, wd) * .3 + smoothstep(.06, 0., abs(wd)) * .35) * lit * inWin * inN * aB * dr;
  // HATS: antenna beacons on the tall towers
  if(hb > .55){
    float ax = c.x + (hb2 - .5) * bw, top = gWL + H, ah = .05 + .07 * hb2;
    float dA = length(vec2(q.x - ax, max(max(top - q.y, q.y - top - ah), 0.)));
    col += pal(hH) * gl1(dA, px, 0.) * .4;
    vec2 bv = q - vec2(ax, top + ah);
    float blink = pow(.5 + .5 * sin(t * 2.2 + cx * 1.9), 6.);
    col += pal(hH + .1) * .00006 / (dot(bv, bv) + .00008) * aH * (.4 + .6 * blink + .8 * u_hat);
  }
  // SNARE: abstract billboards flashing on the facades
  if(hb2 > .55 && H > .16){
    vec2 bc = vec2(c.x, gWL + H - .06), bs = vec2(bw * .78, .038);
    vec2 bq = q - bc;
    float dB = sdBox(bq, bs), inB = step(dB, 0.);
    vec2 u = bq / bs.y;
    float sh;
    if(gBill < .5) sh = abs(fract(length(u - vec2(sin(t * .5 + cx) * .6, 0.)) * 2. - t * .3) - .5);
    else if(gBill < 1.5) sh = abs(fract((abs(u.x) * .7 + u.y) * 1.5 + t * .4 + cx) - .5);
    else sh = abs(fract(max(abs(u.x) * .6, abs(u.y)) * 2.5 - t * .5) - .5);
    float pat = smoothstep(.12, .3, sh) * inB;
    col += pal(hN + hb * .3 + u.x * .05) * (gl1(abs(dB), px, .0006) * (.3 + .9 * aS) + pat * (.05 + .65 * u_snare)) * dr;
  }
  // KICK: the waterfront glows
  float ab = q.y - gWL;
  col += pal(hK + q.x * .05) * (gl1(abs(ab), px, .001 + .002 * u_kick) * (.3 + 1.1 * aK) + step(0., ab) * exp(-ab * 30.) * .12 * aK * (1. - inN * .6)) * dr;
  return col;
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p)), hw = u_aspect * .5;
  hue = hS(1.); gW = .09 + .07 * hS(2.); gH = .28 + .17 * hS(3.); gBill = floor(hS(4.) * 3.); gSeed = floor(hS(5.) * 50.); gNS = 2. + floor(hS(6.) * 2.);
  float refl = hS(7.) < .7 ? 1. : 0.;
  gWL = refl > .5 ? -.2 : -.44;
  vec3 col;
  if(p.y >= gWL) col = city(p, px);
  else {
    float dpt = gWL - p.y;
    vec2 q = vec2(p.x + (.004 + .006 * u_bass) * sin(p.y * 70. + t * 1.6) * smoothstep(0., .05, dpt), gWL + dpt * 1.15);
    col = city(q, px) * .35 * exp(-dpt * 2.5) * refl;
    float rl = abs(fract(dpt * 22. - t * .4) - .5) / 22.;
    col += pal(hue + .5) * smoothstep(px * 1.5, 0., rl) * exp(-dpt * 5.) * (.05 + .25 * u_kick) * smoothstep(.5, 0., abs(p.x) / hw) * refl;
  }
  // the sky: a halo-ringed moon, very faint
  vec2 mv = p - vec2(hw * (hS(8.) < .5 ? -.6 : .6), .32);
  float mr = length(mv);
  col += pal(hue + .85) * (smoothstep(px * 1.5, 0., abs(mr - .055)) * .5 + smoothstep(px * 1.5, 0., abs(mr - .085 - .01 * sin(t * .3))) * .15) * (.4 + .6 * u_mid) * step(gWL, p.y);
  return col;
}`},
// ------------------------------------------------------------------ EN_TOTEM: a stack of turning glyph discs, one tier per instrument, each tier sending its own waveform out to the sides
{ name: 'EN_TOTEM', style: 'psy', energy: .55, cost: 2, prim: 1.0, sec: .4, xf: [4, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [1.2, 1, 1], aff: [.6, .6, .3, .6, .6, .5, .6, .4], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float gl1(float d, float px, float w){ return smoothstep(px * 1.5 + w, 0., d) + .0015 / (d + .0015) * .08; }
float gTilt, gN, gSty, hue, gDir;
float lvlOf(float i){ return i < .5 ? u_bass : i < 1.5 ? u_kick : i < 2.5 ? u_snare : i < 3.5 ? u_mid : u_hat; }
float rxOf(float i){ return (i < .5 ? .25 : i < 1.5 ? .21 : i < 2.5 ? .225 : i < 3.5 ? .19 : .15); }
float wv(float i, float x, float t, float A){
  if(i < .5) return A * sin(x * 5. - t * 1.4);
  if(i < 1.5){ float f = fract(x * 1.1 - t * .7); return A * 1.6 * exp(-pow((f - .5) * 9., 2.)); }
  if(i < 2.5) return A * (noise(vec2(x * 26., t * 3.)) - .5) * 2.4 * exp(-fract(x * .8 - t * .9) * 2.);
  if(i < 3.5) return A * sin(x * 7. - t * .9) * sin(x * 2.1 + t * .3);
  return A * .7 * sin(x * 45. - t * 7.) * (.6 + .4 * sin(x * 3. - t * 2.));
}
vec3 tier(vec2 v, float i, float sc, float px, float t){
  float lvl = lvlOf(i), act = .15 + .85 * lvl, dr = 1. + .5 * u_drop;
  float rx = rxOf(i) * sc * (1. + .1 * lvl + (i > .5 && i < 1.5 ? .06 * u_kick : 0.)), ry = rx * gTilt;
  vec2 e = vec2(v.x / rx, v.y / ry);
  float rho = length(e);
  if(rho > 2.2) return vec3(0.);
  float gr = length(vec2(e.x / rx, e.y / ry)) / max(rho, 1e-3);
  float th = atan(e.y, e.x), back = e.y > 0. ? .4 : 1.;
  float hc = hue + i * .19;
  vec3 col = vec3(0.);
  col += pal(hc) * (gl1(abs(rho - 1.) / gr, px, .0008 + .002 * lvl) * (.5 + .8 * act) + gl1(abs(rho - .62) / gr, px, 0.) * .45) * back * dr;
  float spd = (i < .5 ? .05 : i < 1.5 ? .12 : i < 2.5 ? -.09 : i < 3.5 ? .07 : -.2) * gDir;
  float u = (th + t * spd) / TAU * gN, id = mod(floor(u), gN), fu = fract(u) - .5;
  float w = (rho - .66) / .3, gy = w - .5;
  float hh = hash11(id * 3.7 + i * 31. + gSty * 7.), kind = floor(hh * 5.);
  vec2 gq = vec2(fu * 1.1, gy);
  float d;
  if(kind < .5) d = abs(max(abs(gq.x) - .07, abs(gq.y) - .32));
  else if(kind < 1.5) d = abs(length(gq) - .2);
  else if(kind < 2.5) d = abs(abs(gq.x) * 1.3 + gq.y * .8 - .1) + step(.33, abs(gq.y)) * 9.;
  else if(kind < 3.5) d = abs(abs(gq.x) - .18) + step(.3, abs(gq.y)) * 9.;
  else d = abs(abs(gq.x) + abs(gq.y) - .28);
  float cellPx = max(px * gr * 3.5, .02);
  float gl = smoothstep(cellPx * 1.5 + .03, 0., d) * step(abs(gy), .5);
  float twk = i > 3.5 ? (.3 + 1.5 * u_hat * pow(.5 + .5 * sin(t * 4. + id * 7.1), 3.)) : 1.;
  col += pal(hc + .15 + hh * .1) * gl * (.25 + 1. * act) * back * twk * dr;
  if(i > 1.5 && i < 2.5){                                               // snare tier: rays shoot out of the rim
    float rl = .06 + .9 * u_snare;
    float m = length(vec2(sin(th) * rx, cos(th) * ry));
    float rd = abs(fu) / gN * TAU * rho * m;
    col += pal(hc + .3 + rho * .2) * smoothstep(px * 1.5 + .0006, 0., rd) * step(1.04, rho) * step(rho, 1.04 + rl) * (1.1 - (rho - 1.) / max(rl, .01)) * (.08 + 1.2 * u_snare) * back * step(.5, hh) * dr;
  }
  if(i > .5 && i < 1.5){                                                // kick tier: a shock ellipse
    float Rw = 1. + 1.1 * (1. - u_kick);
    col += pal(hc + .2) * gl1(abs(rho - Rw) / gr, px, .0015) * u_kick * u_kick * back;
  }
  if(i < .5){                                                           // bass tier: ripples on the disc
    float rp = abs(fract(rho * 5. - t * .5) - .5) / 5. / gr;
    col += pal(hc + .4) * smoothstep(px * 1.5, 0., rp) * step(rho, .58) * (.05 + .45 * u_bass) * back;
  }
  if(i > 2.5 && i < 3.5){                                               // mid tier: a turning rose inside
    float rr = .5 * abs(cos(2.5 * (th - t * .15)));
    col += pal(hc + .5) * smoothstep(px * 2. * gr + .02, 0., abs(rho - rr)) * step(rho, .6) * (.08 + .6 * u_mid) * back;
  }
  return col;
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p)), hw = u_aspect * .5;
  hue = hS(1.); gTilt = .3 + .14 * hS(2.); gN = 12. + 2. * floor(hS(3.) * 6.); gSty = floor(hS(4.) * 4.); gDir = hS(5.) < .5 ? 1. : -1.;
  float three = (hS(6.) < .5 && hw > 1.2) ? 1. : 0., waveSty = floor(hS(7.) * 2.);
  float sp = .19, y0 = -.38;
  float cxs = hw * .62, cx = 0., sc = 1.;
  if(three > .5 && abs(p.x) > cxs * .5){ cx = sign(p.x) * cxs; sc = .62; }
  vec2 v = vec2(p.x - cx, p.y);
  vec3 col = vec3(0.);
  float spS = sp * sc, y0S = y0 * sc;
  float ic = clamp(floor((v.y - y0S) / spS + .5), 0., 4.);
  for(int k = -1; k <= 1; k++){
    float i = ic + float(k);
    if(i < 0. || i > 4.) continue;
    col += tier(v - vec2(0., y0S + i * spS), i, sc, px, t);
  }
  // the pole and the crown
  float top = y0S + 4. * spS;
  col += pal(hue + .9) * smoothstep(px * 1.5, 0., abs(abs(v.x) - .006 * sc)) * step(y0S, v.y) * step(v.y, top) * .25;
  vec2 cv = v - vec2(0., top + .07 * sc);
  col += pal(hue + .95) * gl1(abs(abs(cv.x) + abs(cv.y) * .6 - .025 * sc), px, 0.) * (.3 + .8 * u_high);
  // each tier sends its waveform out to the sides
  float i = clamp(floor((p.y - y0) / sp + .5), 0., 4.), lvl = lvlOf(i);
  float yc = y0 + i * sp, A = (.004 + .05 * lvl) * (1. + .5 * u_drop);
  float dx = abs(p.x), rx = rxOf(i) * (1. + .1 * lvl);
  float env = smoothstep(rx * .95, rx * 1.15, dx) * exp(-(dx - rx) * (waveSty < .5 ? .6 : 1.4));
  if(three > .5) env *= smoothstep(.02, .1, abs(dx - cxs) - rxOf(i) * .62);
  float f0 = wv(i, dx, t, A), f1 = wv(i, dx + .003, t, A), sl = (f1 - f0) / .003;
  float dw = abs(p.y - yc - f0) / sqrt(1. + sl * sl);
  col += pal(hue + i * .19 + dx * .1) * gl1(dw, px, .0006 + .0012 * lvl) * env * (.25 + 1. * lvl);
  if(waveSty > .5){
    float dw2 = abs(p.y - yc + f0) / sqrt(1. + sl * sl);
    col += pal(hue + i * .19 + .3) * gl1(dw2, px, 0.) * env * (.12 + .6 * lvl);
  }
  return col;
}`},
// ------------------------------------------------------------------ EN_SCOPES: oscilloscope band - square kick pulses, fat bass sine, snare noise bursts, hat jitter, a mid lissajous eye
{ name: 'EN_SCOPES', style: 'graphic', energy: .6, cost: 2, prim: 1.0, sec: .5, xf: [4, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [.9, 1.3, 1], aff: [.6, .6, .3, .4, .8, .5, .4, .1], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float gl1(float d, float px, float w){ return smoothstep(px * 1.5 + w, 0., d) + .0015 / (d + .0015) * .08; }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
float sdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float lvlOf(float k){ return k < .5 ? u_kick : k < 1.5 ? u_snare : k < 2.5 ? u_hat : u_bass; }
float wave(float k, float x, float t){
  float A = (k < .5 ? .02 + .07 * u_kick : k < 1.5 ? .008 + .085 * u_snare : k < 2.5 ? .006 + .06 * u_hat : .015 + .07 * u_bass) * (1. + .3 * u_drop);
  if(k < .5){ float f = fract(x * 2.6 - t * 1.3); return A * (smoothstep(0., .02, f) * smoothstep(.3, .28, f) * 1.6 - .5); }
  if(k < 1.5) return A * (noise(vec2(x * 30., t * 4.)) - .5) * 2.6 * exp(-fract(x * 1.1 - t * .9) * 4.);
  if(k < 2.5) return A * (noise(vec2(x * 60., t * 9.)) - .5) * 2.2 * (.6 + .4 * sin(x * 4. - t * 3.));
  return A * (sin(x * 2.2 - t * 1.1) + .25 * sin(x * 4.4 - t * 2.2));
}
vec3 trace(vec2 lq, float k, float px, float t, float hue, float sty){
  float lvl = lvlOf(k), dr = 1. + .5 * u_drop;
  float f0 = wave(k, lq.x, t), fa = wave(k, lq.x - .0025, t), fb = wave(k, lq.x + .0025, t), sl = (fb - fa) / .005;
  float nr = sqrt(1. + sl * sl);
  vec3 c = pal(hue + k * .2);
  float w = (k > 2.5 ? .0015 : .0006) + .001 * lvl;
  vec3 col = c * gl1(abs(lq.y - f0) / nr, px, w) * (.5 + 1.1 * lvl) * dr;
  if(sty > .5 && sty < 1.5) col += c * gl1(abs(lq.y + f0) / nr, px, 0.) * (.15 + .5 * lvl) * dr;
  for(int g = 1; g <= 3; g++){                                          // phosphor afterimages climbing off the trace
    float fg = float(g), tg = t - fg * .11, yg = fg * (.012 + .01 * lvl);
    float g0 = wave(k, lq.x - fg * .02, tg), ga = wave(k, lq.x - fg * .02 - .0025, tg), gb = wave(k, lq.x - fg * .02 + .0025, tg);
    float gs = (gb - ga) / .005;
    col += pal(hue + k * .2 + fg * .07) * smoothstep(px * 1.5, 0., abs(lq.y - yg - g0 * (1. - .15 * fg)) / sqrt(1. + gs * gs)) * (.4 - .1 * fg) * (.3 + lvl) * dr;
  }
  if(sty > 1.5){                                                        // filled to the baseline with a fine hatch
    float inside = step(0., f0 * lq.y) * step(abs(lq.y), abs(f0));
    col += c * smoothstep(.42, .5, abs(fract(lq.x * 60.) - .5)) * inside * (.08 + .3 * lvl) * dr;
  }
  return col;
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p)), hw = u_aspect * .5;
  float hue = hS(1.), lay = hS(2.) < .5 ? 0. : 1., sty = floor(hS(3.) * 3.), ratio = floor(hS(4.) * 4.), grid = floor(hS(5.) * 2.);
  float dr = 1. + .5 * u_drop;
  vec3 col = vec3(0.);
  float Rl = lay < .5 ? .4 : .44;
  // the lanes
  if(lay < .5){
    if(abs(p.x) > .47){
      float k = clamp(floor((.4 - p.y) / .2 + .5), 0., 3.), yc = .3 - k * .2;
      float ax = abs(p.x);
      vec2 lc = vec2((hw - .02 + .5) * .5, yc);
      float dB = sdBox(vec2(ax, p.y) - lc, vec2((hw - .02 - .5) * .5, .072)) - .012;
      col += pal(hue + k * .2 + .5) * smoothstep(px * 1.5, 0., abs(dB)) * .22;
      float gx = abs(fract(ax * 10.) - .5) / 10., gy = abs(fract((p.y - yc) * 20. + .5) - .5) / 20.;
      if(grid < .5) col += pal(hue + .6) * smoothstep(px * 1.5, 0., min(gx, gy)) * step(dB, 0.) * .05;
      else col += pal(hue + .6) * smoothstep(px * 2. + .002, 0., length(vec2(gx, gy))) * step(dB, 0.) * .2;
      col += trace(vec2(ax - .5, p.y - yc), k, px, t, hue, sty) * step(dB, 0.);
    }
  } else {
    for(int j = 0; j < 4; j++){
      float k = float(j), yo = (k - 1.5) * .1;
      col += trace(vec2(p.x * .6, p.y - yo), k, px, t, hue, sty) * .85;
    }
    float gx = abs(fract(p.x * 5.) - .5) / 5., gy = abs(fract(p.y * 5. + .5) - .5) / 5.;
    if(grid < .5) col += pal(hue + .6) * smoothstep(px * 1.5, 0., min(gx, gy)) * .05;
    else col += pal(hue + .6) * smoothstep(px * 2. + .002, 0., length(vec2(gx, gy))) * .25;
  }
  // MIDS: the lissajous eye in the middle
  float r = length(p);
  col += pal(hue + .8) * (gl1(abs(r - Rl), px, .001) * .5 + smoothstep(px * 1.5, 0., abs(r - Rl + .014)) * .2) * (lay < .5 ? 1. : .5);
  if(r < Rl){
    float fa = ratio < .5 ? 1. : ratio < 1.5 ? 2. : ratio < 2.5 ? 3. : 3.;
    float fb = ratio < .5 ? 2. : ratio < 1.5 ? 3. : ratio < 2.5 ? 4. : 5.;
    float R = Rl * (.42 + .42 * u_mid) * (1. + .1 * u_drop), dl = t * .23, wob = .07 * u_mid;
    float dm = 9., tm = 0., dg = 9.;
    vec2 pr = vec2(0.), pg = vec2(0.);
    for(int i = 0; i <= 60; i++){
      float s = float(i) / 60. * TAU;
      vec2 pt = R * vec2(sin(fa * s + dl), sin(fb * s)) * (1. + wob * sin(7. * s + t * 1.3));
      vec2 gt = R * 1.12 * vec2(sin(fa * s + dl - .45), sin(fb * s)) * (1. + wob * sin(7. * s + t * 1.3 - 1.));   // the phosphor ghost a moment behind
      if(i > 0){ float d = sdSeg(p, pr, pt); if(d < dm){ dm = d; tm = s; } dg = min(dg, sdSeg(p, pg, gt)); }
      pr = pt; pg = gt;
    }
    float aM = .25 + .75 * u_mid;
    col += pal(hue + .8 + tm / TAU * .4) * gl1(dm, px, .0008 + .0015 * u_mid) * aM * 1.2 * dr;
    col += pal(hue + .95) * gl1(dg, px, 0.) * aM * .3;
    if(lay < .5) col += pal(hue + .6) * smoothstep(px * 1.5, 0., min(abs(p.x), abs(p.y))) * .08;
  }
  return col;
}`},
// ------------------------------------------------------------------ EN_GARDEN: an alien garden - kick bulbs swell, hat grass shimmers, bass leaves sway, snare pods pop their seeds, mid vines grow
{ name: 'EN_GARDEN', style: 'psy', energy: .45, cost: 2, prim: 1.0, sec: .4, xf: [4, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [1.2, .8, .9], aff: [.4, .6, .2, .5, .5, .5, .3, 1.], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float gl1(float d, float px, float w){ return smoothstep(px * 1.5 + w, 0., d) + .0015 / (d + .0015) * .08; }
float gHill, hue;
float gY(float x){ return -.42 + gHill * (.04 * sin(x * 1.3 + hS(9.) * 6.) + .02 * sin(x * 3.1)); }
vec3 plant(vec2 p, float k, float sp, float xb, float px, float t){
  float aK = .2 + .8 * u_kick, aS = .12 + .88 * u_snare, aB = .2 + .8 * u_bass, aM = .2 + .8 * u_mid, dr = 1. + .5 * u_drop;
  float yb = gY(xb), h = hash11(k * 3.31 + floor(u_gene * 40.));
  vec2 v = p - vec2(xb, yb);
  vec3 col = vec3(0.);
  if(sp < .5){                                                          // KICK: bulbs on stems, swelling with the kick
    float H = .22 + .18 * h, rb = (.045 + .025 * h) * (1. + .55 * u_kick);
    float xs = .02 * sin(v.y * 8. + k);
    float dS = abs(v.x - xs) + max(0., max(-v.y, v.y - H)) * 9.;
    vec2 bv = v - vec2(.02 * sin(H * 8. + k), H + rb);
    bv.x *= 1. + max(bv.y, 0.) / rb * .55;
    float db = length(bv) - rb;
    vec3 c = pal(hue + h * .1);
    col += c * gl1(dS, px, .0006) * .5;
    col += c * (gl1(abs(db), px, .001 + .002 * u_kick) * (.5 + .9 * aK) + gl1(abs(db + rb * .35), px, 0.) * .5 * aK + gl1(abs(db + rb * .7), px, 0.) * .4 * aK) * dr;
    col += c * .00012 / (dot(bv, bv) + .0012) * u_kick * 1.2;
  } else if(sp < 1.5){                                                  // BASS: big leaves swaying
    float H = .26 + .2 * h, sw = (.05 + .32 * u_bass) * sin(t * .8 + k * 1.7);
    float dS = abs(v.x - sw * .3 * v.y / H) + max(0., max(-v.y, v.y - H)) * 9.;
    vec3 c = pal(hue + .2 + h * .1);
    col += c * gl1(dS, px, .0007) * .5;
    for(int j = 0; j < 3; j++){
      float fj = float(j), side = mod(fj + k, 2.) < .5 ? 1. : -1.;
      float ay = H * (.35 + .3 * fj), Ll = (.22 - .04 * fj) * (.8 + .4 * h);
      float ang = side * (.75 + .15 * sin(t * .5 + fj)) + sw * (1.2 - .3 * fj);
      vec2 o = vec2(sw * .3 * ay / H, ay);
      vec2 d = vec2(sin(ang), cos(ang)), lv = v - o;
      float u = dot(lv, d), w = dot(lv, vec2(-d.y, d.x));
      float uc = clamp(u / Ll, 0., 1.), hwl = Ll * .3 * sin(PI * uc), dh = Ll * .3 * PI * cos(PI * uc) / Ll;
      float dl = abs(abs(w) - hwl) / sqrt(1. + dh * dh) + max(0., max(-u, u - Ll));
      float mr = abs(w) + max(0., max(-u, u - Ll));
      float vein = abs(fract(u / Ll * 6.) - .5) < .08 ? 1. : 0.;
      col += c * (gl1(dl, px, .0008 + .001 * u_bass) * (.4 + .9 * aB) + smoothstep(px * 1.5, 0., mr) * .4 * aB) * dr;
    }
  } else if(sp < 2.5){                                                  // SNARE: seed pods popping
    float H = .36 + .18 * h;
    float bend = .05 * sin(t * .3 + k);
    float xs = bend * pow(clamp(v.y / H, 0., 1.), 2.);
    float dS = abs(v.x - xs) + max(0., max(-v.y, v.y - H)) * 9.;
    vec3 c = pal(hue + .45 + h * .1);
    col += c * gl1(dS, px, .0004) * .4;
    vec2 pc = vec2(bend, H + .05);
    vec2 pv = v - pc;
    float dp = length(pv * vec2(1.7, 1.)) / 1.35 - .045;
    float open = u_snare;
    col += c * (gl1(abs(dp), px, .0008) * (.4 + .9 * aS) + smoothstep(px * 1.5 + .001, 0., abs(pv.x) * (1. - open * .5)) * step(abs(pv.y), .03) * .4 * aS) * dr;
    for(int j = 0; j < 8; j++){
      float fj = float(j), a = fj / 8. * TAU + h * 6.;
      float rs = .02 + .17 * (1. - u_snare) * (.7 + .3 * hash11(fj + k));
      vec2 sp2 = pc + rs * vec2(cos(a), sin(a)) - vec2(0., .1 * (1. - u_snare) * (1. - u_snare));
      vec2 sd = v - sp2;
      col += pal(hue + .55 + fj * .03) * (smoothstep(.004 + px * 1.5, 0., length(sd)) + .00002 / (dot(sd, sd) + .00004)) * u_snare * 1.3 * dr;
    }
  } else {                                                              // MIDS: vines curling upward as the pads swell
    float Hv = .42 + .18 * h, grow = Hv * (.25 + .75 * u_mid);
    float ph = v.y * 15. + t * .4 + k * 2.;
    float A = .035 * (.4 + .6 * smoothstep(0., .1, v.y));
    float xs = A * sin(ph), dxdy = A * 15. * cos(ph);
    float dV = abs(v.x - xs) / sqrt(1. + dxdy * dxdy) + max(0., max(-v.y, v.y - grow)) * 9.;
    vec3 c = pal(hue + .7 + v.y * .5);
    col += c * gl1(dV, px, .0006 + .0008 * u_mid) * (.35 + .9 * aM) * dr;
    float ph2 = v.y * 15. + t * .4 + k * 2. + PI;
    float dV2 = abs(v.x - A * .7 * sin(ph2)) / sqrt(1. + pow(A * .7 * 15. * cos(ph2), 2.)) + max(0., max(-v.y, v.y - grow * .8)) * 9.;
    col += c * gl1(dV2, px, 0.) * (.2 + .5 * aM) * dr;
    vec2 tv = v - vec2(A * sin(grow * 15. + t * .4 + k * 2.), grow);
    float tr = length(tv), ta = atan(tv.y, tv.x);
    float spi = abs(fract((tr * 250. - ta / TAU)) - .5) / 250.;
    col += pal(hue + .8) * (smoothstep(px * 1.5 + .0005, 0., spi) * step(tr, .022) + .00004 / (tr * tr + .0001)) * (.3 + aM) * dr;
  }
  return col;
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p)), hw = u_aspect * .5;
  hue = hS(1.); gHill = hS(2.) < .5 ? 0. : 1.;
  float perm = floor(hS(3.) * 4.), planet = floor(hS(4.) * 3.);
  float aH = .15 + .85 * u_hat, dr = 1. + .5 * u_drop;
  vec3 col = vec3(0.);
  float yg = gY(p.x);
  col += pal(hue + .9) * gl1(abs(p.y - yg), px, .0008) * .35;
  // the sky: a ringed planet / twin moons, outlines only
  if(planet < 1.5){
    vec2 pc = vec2(hw * (planet < .5 ? .55 : -.5), .28 + .02 * sin(t * .05));
    vec2 v = p - pc, rv = rot(.3) * v; float r = length(v);
    float ring = length(rv * vec2(1., 4.2)), vis = max(step(.1, r), step(rv.y, 0.));
    col += pal(hue + .35) * (smoothstep(px * 1.5, 0., abs(r - .1)) * .25 + (smoothstep(px * 4.2 + .002, 0., abs(ring - .22)) * .2 + smoothstep(px * 4.2 + .002, 0., abs(ring - .26)) * .1) * vis) * (.6 + .4 * u_high);
  } else {
    for(int j = 0; j < 2; j++){ float fj = float(j); vec2 v = p - vec2(hw * (.3 + .3 * fj) * (fj < .5 ? 1. : -1.), .3 - fj * .06); col += pal(hue + .3 + fj * .2) * smoothstep(px * 1.5, 0., abs(length(v) - .04 + fj * .015)) * .3; }
  }
  // spores drifting up (air)
  vec2 sg = (p + vec2(0., -t * .02)) * 16.;
  vec2 si = floor(sg); float sh = hash21(si + 4.);
  vec2 so = fract(sg) - .5 - (hash22(si) - .5) * .6 - vec2(.15 * sin(t * .3 + sh * 9.), 0.);
  col += pal(hue + .6 + sh * .3) * (smoothstep(.05 + px * 24., 0., length(so)) + .002 / (dot(so, so) + .01) * .2) * step(.86, sh) * step(yg + .05, p.y) * (.15 + .6 * u_high);
  // the plants: one slot each, species cycle so all four play
  float nS = max(4., floor(2. * hw / .3)), slotW = 2. * hw / nS;
  float kc = floor((p.x + hw) / slotW);
  for(int j = -1; j <= 1; j++){
    float k = kc + float(j);
    float xb = -hw + (k + .5) * slotW + (hash11(k * 7.7 + floor(u_gene * 30.)) - .5) * slotW * .3;
    float sp = mod(k * 3. + perm, 4.);
    col += plant(p, k, sp, xb, px, t);
  }
  // HATS: spiky grass along the ground, a shimmer running through it
  float gsp = .018, gi = floor(p.x / gsp), gh = hash11(gi * 1.3 + 7.);
  float bh = .015 + .045 * gh * gh, lean = (gh - .5) * .5 + .25 * sin(t * .6 + p.x * 2.);
  float ly = p.y - yg;
  float bx = (gi + .5) * gsp + lean * ly;
  float dG = abs(p.x - bx) + max(0., max(-ly, ly - bh)) * 9.;
  float shim = pow(.5 + .5 * sin(p.x * 5. - t * 2.5 + gh * 2.), 3.);
  col += pal(hue + .1 + gh * .2) * smoothstep(px * 1.5 + .0005 * clamp(1. - ly / bh, 0., 1.), 0., dG) * (.15 + aH * (.25 + 1.3 * shim)) * dr;
  vec2 tipv = p - vec2((gi + .5) * gsp + lean * bh, yg + bh);
  col += pal(hue + .15) * .00002 / (dot(tipv, tipv) + .00003) * u_hat * shim;
  return col;
}`},
// ------------------------------------------------------------------ EN_CIRCUIT: a circuit board - each instrument owns a bundle of traces; kick and snare fire pulse fronts out of the chip
{ name: 'EN_CIRCUIT', style: 'graphic', energy: .65, cost: 1, prim: 1.0, sec: .5, xf: [3, 1, 1, 0, 1, 0, 0], fb: .25, zoom: 1.0,
  flv: [.8, 1.3, 1.1], aff: [.7, .6, .3, .6, .8, .5, .4, 0.], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float gl1(float d, float px, float w){ return smoothstep(px * 1.5 + w, 0., d) + .0015 / (d + .0015) * .08; }
float sdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float lvAt(float b, float s, float side, float A){ return s < .5 ? 0. : (floor(hash11(b * 7.3 + s * 3.1 + side * 11. + floor(u_gene * 50.)) * 5.) - 2.) * A * .5; }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p)), hw = u_aspect * .5;
  float hue = hS(1.), nt = 2. + floor(hS(2.) * 2.), sym = hS(3.) < .5 ? 1. : 0., perm = floor(hS(4.) * 5.), chipSty = floor(hS(5.) * 2.);
  float A = .03, Ls = .2 + .14 * hS(6.), tsp = .017, bs = .135;
  float dr = 1. + .5 * u_drop;
  float ax = abs(p.x), side = sym > .5 ? 0. : sign(p.x);
  float cw = .17, ch = .46;
  vec3 col = vec3(0.);
  vec2 dg = abs(fract(p * 40.) - .5) / 40.;                             // a faint field of solder dots
  col += pal(hue + .6) * smoothstep(px * 1.5 + .0008, 0., length(dg)) * .07 * step(cw, ax);
  float b = clamp(floor(p.y / bs + 3.5), 0., 6.), yb = (b - 3.) * bs;
  float ins = mod(b + perm, 5.);
  float lvl = ins < .5 ? u_kick : ins < 1.5 ? u_snare : ins < 2.5 ? u_hat : ins < 3.5 ? u_bass : u_mid;
  float hc = hue + ins * .2;
  // jog of this bundle at this x: 45-degree steps between levels
  float xr = max(ax - cw, 0.), s = floor(xr / Ls), x0 = s * Ls;
  float lprev = lvAt(b, s - 1., side, A), l1 = lvAt(b, s, side, A);
  float dlt = l1 - lprev;
  float ramp = clamp(xr - x0, 0., abs(dlt));
  float J = lprev + sign(dlt) * ramp, slope = (xr - x0 < abs(dlt)) ? 1. : 0.;
  float nrm = slope > .5 ? 1.4142 : 1.;
  float yy0 = p.y - yb - J;
  float j = clamp(floor(yy0 / tsp + (nt - 1.) * .5 + .5), 0., nt - 1.);
  float yy = yy0 - (j - (nt - 1.) * .5) * tsp;
  float d = abs(yy) / nrm;
  float onT = step(cw, ax) * step(ax, hw + .1);
  float alng = xr + (xr > x0 + abs(dlt) ? abs(dlt) * .4142 : ramp * .4142);
  // the trace itself: always faintly there
  float wide = ins > 2.5 && ins < 3.5 ? .002 + .003 * u_bass : .0006;
  float base = gl1(d, px, wide) * onT;
  col += pal(hc + j * .03) * base * .2;
  // pulses
  float pl = 0.;
  if(ins < .5){                                                          // KICK: a front races out of the chip on every hit
    float fr = (1. - u_kick) * 2. + j * .04;
    pl = (exp(-abs(alng - fr) * 40.) * 1.6 + exp(-max(fr - alng, 0.) * 6.) * step(alng, fr) * .4) * u_kick;
  } else if(ins < 1.5){                                                  // SNARE: a front of its own, staggered over the traces
    float fr = pow(1. - u_snare, .7) * 2.2 + j * .1;
    pl = (exp(-abs(alng - fr) * 30.) * 1.6 + exp(-max(fr - alng, 0.) * 5.) * step(alng, fr) * .35) * u_snare;
  } else if(ins < 2.5){                                                  // HATS: little packets ticking along
    pl = pow(.5 + .5 * sin(alng * 40. - t * 6. + j * 2.), 10.) * (.1 + 1.3 * u_hat);
  } else if(ins < 3.5){                                                  // BASS: the power rails breathe
    pl = (.15 + .6 * u_bass) * (.5 + .5 * sin(alng * 4. - t * 1.2 + j));
  } else {                                                               // MIDS: smooth flowing pulses
    pl = pow(.5 + .5 * sin(alng * 9. - t * 2. + j * 1.3), 5.) * (.1 + 1.1 * u_mid);
  }
  col += pal(hc + j * .03 + alng * .1) * gl1(d, px, wide + .0008 * pl) * onT * pl * dr;
  // vias where a trace jogs
  vec2 vv = vec2(xr - x0, yy0 - lprev - (j - (nt - 1.) * .5) * tsp);
  float hasV = step(.6, hash11(b * 5.1 + s * 2.3 + j * 1.7 + side * 3.)) * step(.5, s);
  float dvia = abs(length(vv) - .006);
  col += pal(hc + .2) * gl1(dvia, px, 0.) * hasV * onT * (.3 + 1.2 * lvl) * dr;
  // the chip
  vec2 cq = p;
  float dc = sdBox(cq, vec2(cw - .02, ch));
  float pinY = abs(fract(p.y / tsp + .5) - .5) * tsp;
  float pins = smoothstep(px * 1.5 + .002, 0., pinY) * step(cw - .02, ax) * step(ax, cw) * step(abs(p.y), ch - .01);
  col += pal(hue + .9) * (gl1(abs(dc), px, .001) * .7 + pins * .5);
  float core = 0.;
  if(chipSty < .5){
    float dn = sdBox(cq, vec2(cw * .6, ch * .8));
    core = smoothstep(px * 1.5 + .001, 0., abs(fract(dn * 25. - t * .3) - .5) / 25.) * step(dn, 0.);
  } else {
    float r = length(cq * vec2(1., cw / ch * 1.6));
    core = smoothstep(px * 1.5 + .001, 0., abs(fract(r * 18. - t * .4) - .5) / 18.) * step(r, cw * .85);
  }
  col += pal(hue + .9 + .2 * sin(p.y * 3.)) * core * (.12 + .5 * u_kick + .6 * u_drop) * dr;
  return col;
}`},
// ------------------------------------------------------------------ EN_STORM: an abstract storm - bass rolls the thunderhead glow, kick strikes lightning, hats rain, snare gusts sweep through, mids aurora above
{ name: 'EN_STORM', style: 'psy', energy: .7, cost: 2, prim: 1.0, sec: .4, xf: [4, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [1.1, 1.1, 1.2], aff: [.8, .6, .7, .6, .7, .5, .8, .5], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float gl1(float d, float px, float w){ return smoothstep(px * 1.5 + w, 0., d) + .0015 / (d + .0015) * .08; }
float jag(float x, float s){ return (noise(vec2(x, s)) - .5) + (noise(vec2(x * 2.3, s + 3.1)) - .5) * .5 + (noise(vec2(x * 5.3, s + 7.7)) - .5) * .25 + (noise(vec2(x * 11.7, s + 1.9)) - .5) * .13; }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p)), hw = u_aspect * .5;
  float hue = hS(1.), nL = 1. + floor(hS(2.) * 3.), slant = (hS(3.) < .5 ? -1. : 1.) * (.12 + .15 * hS(4.)), cSc = 2. + 1.5 * hS(5.), aur = floor(hS(6.) * 2.);
  float aK = .2 + .8 * u_kick, aS = .12 + .88 * u_snare, aH = .15 + .85 * u_hat, aB = .2 + .8 * u_bass, aM = .2 + .8 * u_mid, dr = 1. + .5 * u_drop;
  float hB = hue, hK = hue + .5, hH = hue + .3, hN = hue + .7, hM = hue + .15;
  vec3 col = vec3(0.);
  float gy = -.44 + .03 * (noise(vec2(p.x * 2. + hS(7.) * 9., 0.)) - .5) + .02 * sin(p.x * 1.3);
  col += pal(hB + .6) * gl1(abs(p.y - gy), px, .0008) * .3;
  // BASS: the thunderhead - a flat dark base, banks of cauliflower billows piled above it, rolling along
  float cb = -.02 + .025 * sin(p.x * .9 + t * .05) + .02 * (noise(vec2(p.x * 1.5 + hS(8.) * 9., t * .05)) - .5);
  float ct = gl1(abs(p.y - cb), px, .001 + .002 * u_bass) * .9, yE0 = cb;
  for(int i = 0; i < 3; i++){
    float fi = float(i);
    float k = (3. + 2.5 * hS(fi + 20.)) * cSc * .5 / (1. + .25 * fi);
    float xx = p.x * k - t * (.1 + .04 * fi) * (hS(fi + 25.) < .5 ? 1. : -1.) + fi * 1.7;
    float Ab = (.03 + .015 * fi) * (1. + .5 * u_bass) * (.5 + hash11(floor(xx / PI) * 1.7 + fi * 13. + floor(u_gene * 30.)));
    float base = cb + .035 + fi * .06;
    float yE = base + Ab * abs(sin(xx)) + .01 * noise(vec2(p.x * 4., fi * 3. + t * .1));
    float sl = Ab * k * cos(xx) * sign(sin(xx));
    ct += gl1(abs(p.y - yE) / sqrt(1. + sl * sl), px, .0006 + .0012 * u_bass) * (1. - .25 * fi) * step(cb, p.y);
  }
  float inC = smoothstep(cb - .005, cb + .02, p.y) * smoothstep(.26, .18, p.y);
  float cf = noise(vec2(p.x * 3. - t * .05, p.y * 6.));
  // KICK: lightning from the cloud base to the ground
  float bolt = 0., near = 9.;
  for(int k = 0; k < 3; k++){
    float fk = float(k); if(fk >= nL) break;
    float sid = floor(t * .09 + hS(fk * 3.3));
    float sd = hash11(sid * 3.7 + fk * 1.3 + floor(u_gene * 50.));
    float x0 = ((fk + .5) / nL - .5) * 2. * hw * .7 + (sd - .5) * .4;
    float down = cb - p.y;
    float xb = x0 + .25 * jag(down * 4., sd * 70.) * min(down * 2., 1.);
    float on = step(gy, p.y) * step(p.y, cb + .01);
    float dB = abs(p.x - xb);
    near = min(near, abs(p.x - x0));
    bolt += gl1(dB, px, .0015 * u_kick) * on;
    for(int j = 0; j < 2; j++){
      float fj = float(j);
      float y1 = cb - .1 - fj * .14 - .06 * hash11(sd * 4.3 + fj), d1 = cb - y1;
      float x1 = x0 + .25 * jag(d1 * 4., sd * 70.) * min(d1 * 2., 1.);
      float sg = hash11(sd * 6.1 + fj) < .5 ? -1. : 1., u = y1 - p.y;
      float xr = x1 + sg * u * (.5 + .5 * hash11(sd + fj * 2.)) + .1 * jag(u * 6. + fj * 9., sd * 30.) * u;
      bolt += gl1(abs(p.x - xr), px, 0.) * step(0., u) * smoothstep(.2, .04, u) * .6;
    }
  }
  float strike = u_kick * u_kick;
  col += pal(hK + p.y * .3) * bolt * (.03 + 1.5 * strike) * dr;
  float cloudLight = (.06 + .3 * aB + .9 * strike * exp(-near * 3.)) * dr;
  col += pal(hB + p.y * 1.5 + .1 * cf) * ct * (.3 + .8 * aB) * dr;
  col += pal(hB + .2) * inC * exp(-(p.y - yE0) * 14.) * cloudLight * (.5 + .5 * cf);
  // MIDS: aurora curtains over the cloud
  {
    float yh = .27 + .05 * sin(p.x * 1.1 + t * .1) + .06 * (noise(vec2(p.x * 1.3, t * .07)) - .5);
    float dens = aur < .5 ? 60. : 38.;
    float s = p.x * dens + 4. * noise(vec2(p.x * 2.5, t * .15)) + (p.y - yh) * dens * .3 * sin(p.x * .7 + t * .05);
    float g = abs(fract(s) - .5), ls = dens * px * 1.3;
    float dv = p.y - yh;
    float cur = .25 + .75 * smoothstep(.2, .65, noise(vec2(p.x * .9 + t * .04, 3.3)));
    float rn = hash11(floor(s) * 1.31 + 7.);
    float ray = smoothstep(ls * 1.5 + .04, 0., g) * step(0., dv) * exp(-dv * 6. / (.4 + rn)) * (.15 + .85 * rn * rn);
    float body = step(0., dv) * exp(-dv * 7.) * noise(vec2(p.x * 6. + t * .2, dv * 3.));
    col += pal(hM + dv * 2. + rn * .1) * (ray * .8 + body * .1 + smoothstep(px * 1.5 + .002, 0., abs(dv)) * .4) * cur * aM * dr;
  }
  // HATS: rain streaks
  {
    float cwid = .014;
    float sx = p.x - p.y * slant, cx = floor(sx / cwid);
    float hh = hash11(cx * 1.37 + floor(u_gene * 40.)), hh2 = hash11(cx * 2.91);
    float yy = fract(p.y * .9 + t * (.7 + .4 * hh) + hh2);
    float streak = smoothstep(px * 1.2, 0., abs(fract(sx / cwid) - .5) * cwid) * smoothstep(0., .03, yy) * smoothstep(.16, .05, yy);
    float on = step(.8 - .3 * u_hat, hh) * step(gy, p.y) * step(p.y, cb + .02);
    col += pal(hH + hh * .2) * streak * on * (.15 + .9 * aH) * dr;
  }
  // SNARE: wind gusts sweeping across - each snare hit throws one through
  for(int k = 0; k < 4; k++){
    float fk = float(k);
    float y0 = -.3 + fk * .085 + .03 * sin(t * .2 + fk);
    float yc = y0 + .035 * sin(p.x * 3. + t * .8 + fk * 2.) + .015 * sin(p.x * 7.1 - t + fk);
    float xg = -hw - .3 + (1. - u_snare) * (2. * hw + .6) * (.8 + .2 * hash11(fk + 3.)) + fk * .1;
    float env = exp(-pow((p.x - xg) / (.35 + .2 * u_snare), 2.)) * u_snare + .08 * (.5 + .5 * sin(p.x * 1.5 - t * .6 + fk * 2.));
    float dy = abs(p.y - yc);
    col += pal(hN + fk * .06 + p.x * .05) * gl1(dy, px, .0005) * env * (.4 + 1.2 * aS) * step(gy, p.y) * dr;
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
