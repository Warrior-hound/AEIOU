// aeiou visualizer - generator expansion XXI: COSMIC FLIGHTS & IMPOSSIBLE ARCHITECTURE (names prefixed CO_)
// Space phenomena seen up close and architecture that cannot exist: a flight through a neon nebula, a pulsar sweeping its
// lighthouse beams on the beat grid, a grazing glide over a ring system, a stellar limb with prominence loops (a flare on the
// drop), an edge-on quasar with lensed disk and knotted jets, a protostellar disk with outflow cones, an endless temple of
// pillars and arches, an impossible looping staircase, an infinite hall of misaligned mirrors and a city that folds up like a
// closing book around the camera. Each entry is a FAMILY: u_gene picks the variant (>= 3 axes), u_seed is never used for
// discrete choices. Motion on u_mtime (fly-throughs move at a steady u_mtime pace; the music only drives light);
// per-beat switching only while u_hype is high. Neon on black, colour only via pal(), depth fog to black.
window.AEIOU = window.AEIOU || {};

(function(){
const NEW = [
// ------------------------------------------------------------------ CO_NEBULA: FLY-THROUGH a neon nebula - layered glowing gas filaments, dust lanes with lit rims, newborn stars with spikes
{ name: 'CO_NEBULA', style: 'psy', energy: .45, cost: 2, prim: 1.0, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [1.3, .7, 1.0], aff: [.45, .4, .3, .6, .3, .4, .4, .7], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float n3(vec2 x){ return noise(x) * .57 + noise(x * 2.1 + 7.3) * .29 + noise(x * 4.3 + 3.1) * .14; }
vec3 gen(vec2 p){
  float t = u_mtime;
  float hue = hS(1.), mode = floor(hS(2.) * 3.), sdens = .1 + .25 * hS(3.), rollD = hS(4.) < .5 ? -1. : 1.;
  float spread = .04 + .06 * hS(5.), dust = .5 + .4 * hS(6.), th = .62 + .04 * hS(7.), K = 9. + 9. * hS(8.);
  p = rot(t * .015 * rollD + .12 * sin(t * .027)) * p;
  float zc = t * .42, D = .8;
  float z0 = floor(zc / D);
  float glowK = 1. + .4 * u_bass + .8 * u_kick + .7 * u_drop;
  vec3 col = vec3(0.);
  float T = 1.;
  for(int i = 0; i < 8; i++){
    float fi = float(i), li = z0 + 1. + fi, zw = li * D, z = zw - zc;
    float fade = smoothstep(.25, 1.3, z) * smoothstep(8. * D, 4.5 * D, z);
    float sd = li * 1.731;
    float sc = z * 1.6;                                                   // world units per screen unit at this depth
    vec2 q = p * sc + vec2(hash11(sd), hash11(sd + 3.1)) * 60.;
    vec2 w = q + 1.6 * vec2(noise(q * .18 + sd), noise(q * .18 - sd + 4.));
    float la = hash11(sd + 5.) * 6.28;
    vec2 dl = vec2(cos(la), sin(la)), dp = vec2(-dl.y, dl.x);
    vec2 wm = mode > .5 && mode < 1.5 ? vec2(dot(w, dl) * .45, dot(w, dp)) : w;   // pillars: clouds stretched along the layer's direction
    float m = fbm(wm * .2 + 3.);                                           // ragged, cauliflower cloud edges
    float ins = m - th;
    float edge = smoothstep(.012, 0., abs(ins));
    float fringe = step(0., ins) * exp(-ins * 22.);                        // the lit skin of the cloud, darker inside
    float psi = dot(w, dl) * K * .12 + n3(w * .2 + 9.) * 2.2;
    float strand = smoothstep(.1, 0., abs(fract(psi) - .5)) * (.25 + .75 * noise(w * vec2(.4, 1.6) + 2.));
    float veil = mode > 1.5 ? 1. : .25;
    vec3 c = pal(hue + zw * spread + m * .7);
    col += c * (edge * .6 + fringe * .1 + step(0., ins) * .008 + strand * smoothstep(-.06, .04, ins) * .18 * veil) * fade * T * glowK;
    float cloud = smoothstep(th - .02, th + .1, m);
    float dn = noise(q * .3 + 20. + sd);
    float lane = smoothstep(.6, .72, dn) * dust * cloud;
    vec2 sq = q * .7, cid = floor(sq), hh = hash22(cid + sd * 7.);
    if(hh.x < sdens){
      vec2 ds = (sq - cid - .2 - .6 * hh) / (.7 * sc);                      // screen-space offset from the star
      float tw = .65 + .35 * sin(t * 1.1 + hh.y * 40.);
      float rr = .0014 + .0012 * u_drop;
      float star = rr * rr / (dot(ds, ds) + rr * rr) + .5 * (exp(-abs(ds.x) / .001 - abs(ds.y) / .03) + exp(-abs(ds.y) / .001 - abs(ds.x) / .03));
      col += pal(hue + .3 + hh.y * .4) * star * tw * fade * T * .6 * (1. + 1.2 * u_kick + .8 * u_drop);
    }
    T *= 1. - lane * fade * .85;
    if(T < .03) break;
  }
  return col;
}`},
// ------------------------------------------------------------------ CO_PULSAR: a spinning neutron star - two lighthouse beams sweeping on the beat grid, dipole field loops with flowing charges, remnant rings
{ name: 'CO_PULSAR', style: 'graphic', energy: .7, cost: 1, prim: 1.0, sec: .5, xf: [4, 1, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [1, 1.2, 1.2], aff: [.7, .5, .3, .4, .8, .4, .5, .2], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float rate = hS(1.) < .5 ? .25 : .5, inc = .25 + .55 * hS(2.), alpha = .5 + .5 * hS(3.);
  float nf = 4. + floor(hS(4.) * 4.), neb = floor(hS(5.) * 3.), hue = hS(6.), dir = hS(7.) < .5 ? -1. : 1.;
  float tb0 = .07 + .07 * hS(9.);
  vec2 q = rot((hS(8.) - .5) * .9) * p;
  float ph = u_beatPos * TAU * rate * dir;                                // the beams turn smoothly with the beat grid
  vec3 S = vec3(0., cos(inc), sin(inc)), e1 = vec3(1., 0., 0.), e2 = vec3(0., -sin(inc), cos(inc));
  vec3 m = cos(alpha) * S + sin(alpha) * (cos(ph) * e1 + sin(ph) * e2);
  float ml = max(length(m.xy), 1e-3);
  vec2 mn = m.xy / ml, mp = vec2(-mn.y, mn.x);
  float r = length(q), R0 = .026;
  float kb = 1. + .8 * u_kick + .6 * u_drop;
  vec3 col = vec3(0.);
  // dipole field loops: lines r = L sin^2(theta) around the magnetic axis
  float a = dot(q, mn) / max(ml, .35), b = dot(q, mp);
  float rr = max(length(vec2(a, b)), 1e-4), s2 = b * b / (rr * rr);
  float L = rr / max(s2, 1e-4);
  float fl = log(L / .045) / log(1.5);
  float fw = fwidth(fl);
  float lineF = smoothstep(fw * 1.5, 0., abs(fract(fl + .5) - .5)) * (1. - smoothstep(.3, .6, fw)) * step(.5, fl) * step(fl, nf + .5);
  float th = atan(b, a);
  float flow = .3 + .7 * pow(.5 + .5 * sin(abs(th) * 8. - t * 2.2 + floor(fl + .5) * 1.7), 6.);
  col += pal(hue + .12 + fl * .07) * (lineF * flow + lineF * .25) * smoothstep(R0, R0 * 1.8, r) * (1.2 - fl / (nf + 1.5)) * (1. + .5 * u_bass + .6 * u_kick);
  // the two beams
  for(int k = 0; k < 2; k++){
    float sg = k == 0 ? 1. : -1.;
    vec2 bd = mn * sg;
    float al = dot(q, bd), pe = abs(dot(q, mp));
    float tb = tb0 * (1. + .5 * u_drop) / max(ml, .3);
    float hw = .003 + max(al, 0.) * tb;
    float on = step(0., al) * smoothstep(R0 * .6, R0 * 2.2, al);
    float facing = max(sg * m.z, 0.);
    float att = exp(-al * (.55 + .4 * facing));
    float edge = smoothstep(px * 1.5 + .0012, 0., abs(pe - hw));
    float spine = smoothstep(px * 1.5 + .0018, 0., pe);
    float fill = smoothstep(hw, 0., pe);
    float stri = smoothstep(.35, .5, abs(fract(pe / max(hw, 1e-4) * 2. - al * 3. + t * .4) - .5)) * fill;
    vec3 bc = pal(hue + .5 + .08 * sg);
    col += bc * on * att * (edge * .75 + spine * .55 + fill * fill * .1 + stri * .12) * kb * (1. + 1.2 * facing);
    col += bc * pow(facing, 6.) * .0025 / (r * r + .0035) * kb;           // flash as a beam points at us
  }
  // the star: coloured core, hot polar caps
  float core = smoothstep(R0, R0 * .85, r);
  col = col * (1. - core) + pal(hue + .05) * core * (.18 + .15 * u_kick);
  col += pal(hue) * smoothstep(px * 1.5 + .001, 0., abs(r - R0)) * kb;
  for(int k = 0; k < 2; k++){
    vec2 cp = q - mn * (k == 0 ? 1. : -1.) * R0 * .75 * ml;
    col += pal(hue + .55) * .00002 / (dot(cp, cp) + .00002) * .45 * kb;
  }
  col += pal(hue + .1) * .0006 / (r * r + .0006) * .1 * kb;
  // remnant: equatorial torus rings + wisps / beat-driven shock shells / bare star field
  float si = max(sin(inc), .2);
  if(neb < .5){
    vec2 eq = vec2(q.x, q.y / si);
    float er = length(eq);
    for(int k = 0; k < 3; k++){
      float Rr = .18 + .1 * float(k) + .02 * sin(t * .1 + float(k));
      float dd = abs(er - Rr) * si;
      float wisp = .4 + .6 * noise(vec2(atan(eq.y, eq.x) * 3. + float(k) * 5., t * .15));
      col += pal(hue + .3 + .1 * float(k)) * smoothstep(px * 1.5 + .001, 0., dd) * wisp * .45 * (1. + .5 * u_bass);
    }
  } else if(neb < 1.5){
    for(int k = 0; k < 3; k++){
      float g = fract(u_beatPos * .25 + float(k) / 3.);
      float Rr = .06 + g * 1.1;
      float dd = abs(r - Rr) / (1. + 6. * noise(q * 4. + float(k)) * .0);
      col += pal(hue + .35 + g * .3) * smoothstep(px * 1.5 + .0015, 0., dd) * (1. - g) * (1. - g) * .55 * kb;
    }
  }
  vec2 sc = p * 26., ci = floor(sc); vec2 h2 = hash22(ci + 3.7);
  float st = step(.88, h2.x) * smoothstep(.06, 0., length(sc - ci - .5 - (h2 - .5) * .6));
  col += pal(hue + h2.y) * st * .35;
  return col;
}`},
// ------------------------------------------------------------------ CO_RINGWORLD: grazing glide over a planet's ring system - thousands of ringlets, gaps, shepherd moons, the planet's shadow across the rings
{ name: 'CO_RINGWORLD', style: 'graphic', energy: .4, cost: 2, prim: 1.0, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .25, zoom: 1.0, orient: true,
  flv: [1.1, .8, .9], aff: [.4, .4, .2, .6, .3, .3, .4, .3], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float camH = .03 + .11 * hS(1.), nMoon = 1. + floor(hS(3.) * 3.), hue = hS(4.), sR = floor(hS(5.) * 40.);
  float side = hS(6.) < .5 ? -1. : 1., look = .35 + .45 * hS(7.);
  float az = t * .01 * side, camR = 2.3 + .22 * sin(t * .02);
  vec3 ro = vec3(cos(az) * camR, camH, sin(az) * camR);
  vec3 f0 = normalize(-ro), s0 = normalize(cross(vec3(0., 1., 0.), f0));
  vec3 ta = ro + f0 + s0 * look * side + vec3(0., -.06 - camH * .6, 0.);
  vec3 fw = normalize(ta - ro), rt = normalize(cross(vec3(0., 1., 0.), fw)), up = cross(fw, rt);
  vec2 pr = rot((hS(8.) - .5) * .22 + .03 * sin(t * .05)) * p;
  vec3 rd = normalize(fw * 1.25 + rt * pr.x + up * pr.y);
  float sa = hS(9.) * 6.28;
  vec3 sun = normalize(vec3(cos(sa), .3, sin(sa)));
  float kb = 1. + .6 * u_kick + .5 * u_drop;
  // ring plane
  float tr = -ro.y / min(rd.y, -1e-4);
  vec3 hp = ro + rd * tr;
  float R = length(hp.xz), fwR = fwidth(R);
  // planet (radius 1)
  float b = dot(ro, rd), c = dot(ro, ro) - 1., h = b * b - c;
  float tp = h > 0. ? -b - sqrt(h) : 1e9;
  float dmin = sqrt(max(dot(ro, ro) - b * b, 0.)), fwd = fwidth(dmin);
  vec3 N = normalize(ro + rd * max(tp, 0.) * step(tp, 1e8));
  float lat = N.y * 9. + .35 * sin(N.x * 4. + N.z * 3.), fwl = fwidth(lat);
  vec3 col = vec3(0.);
  // moons + their wakes
  float ang = atan(hp.z, hp.x), Rw = R;
  vec3 moonC = vec3(0.);
  for(int k = 0; k < 3; k++){
    float fk = float(k); if(fk >= nMoon) break;
    float Rm = fk < .5 ? 1.96 : fk < 1.5 ? 2.52 : 1.3;
    float am = t * .14 / pow(Rm, 1.5) + hS(fk + 10.) * 6.28;
    float da = mod(ang - am + PI, TAU) - PI;
    Rw += .004 * sin(da * 70.) * exp(-abs(da) * 3.) * exp(-abs(R - Rm) * 18.);
    vec3 mc = vec3(cos(am), 0., sin(am)) * Rm;
    float mr = .018 + .01 * hS(fk + 12.);
    vec3 oc = ro - mc; float mb = dot(oc, rd), mh = mb * mb - dot(oc, oc) + mr * mr;
    float md = sqrt(max(dot(oc, oc) - mb * mb, 0.)), mt = -mb;
    if(mt > 0.){
      float pw = mt * px / 1.25;
      vec3 mcol = pal(hue + .6 + fk * .1);
      float lit = mh > 0. ? .25 + .75 * max(dot(normalize(oc + rd * (-mb - sqrt(mh))), sun), 0.) : 0.;
      moonC += mcol * (smoothstep(pw * 1.5, 0., abs(md - mr)) * .9 + step(md, mr) * lit * .3 + .25 * exp(-max(md - mr, 0.) / (mr * 1.5 + pw)) ) * kb;
    }
  }
  // rings
  float ringOn = step(rd.y, 0.) * step(tr, tp) * step(1.22, R) * step(R, 2.78);
  float x1 = Rw * 9. + sR, id1 = floor(x1), f1 = fract(x1);
  float band = hash11(id1 * 1.37 + 3.); band = band < .22 ? 0. : band;
  band *= 1. - step(1.92, Rw) * step(Rw, 2.0);                          // the big division
  band *= 1. - step(2.505, Rw) * step(Rw, 2.53);                        // a narrow gap with its moon
  float x2 = Rw * 120., lw2 = fwR * 120.;
  float rl = smoothstep(lw2 * 1.5 + .07, 0., abs(fract(x2) - .5)) * step(.3, hash11(floor(x2) + sR)) * (1. - smoothstep(.2, .45, lw2));
  float bw = fwR * 9.;
  float be = smoothstep(bw * 1.5, 0., min(f1, 1. - f1)) * (1. - smoothstep(.15, .4, bw)) * step(.05, abs(band - hash11((id1 - 1.) * 1.37 + 3.)));
  float clump = .55 + .45 * noise(vec2(ang * Rw * 24., Rw * 30.));
  float inSh = step(dot(hp, sun), 0.) * step(length(hp - sun * dot(hp, sun)), 1.);
  float spokes = pow(.5 + .5 * sin(ang * 34. + Rw * 5. - t * .15), 14.) * (.5 * u_kick + .8 * u_drop);
  float dwave = pow(.5 + .5 * sin(Rw * 70. - t * 1.2), 10.) * (.25 * u_bass + .3 * u_kick);
  float fog = exp(-tr * .22);
  float rv = band * (.035 + .07 * clump) + rl * band * .6 + be * .55 + (spokes + dwave) * band * .45;
  vec3 ringC = pal(hue + R * .32 + band * .08) * rv * ringOn * (1. - .85 * inSh) * fog * kb;
  float ringOp = ringOn * min(band * 1.2 + rl * .5, 1.) * .7;
  // planet: dark night side, neon limb, cloud bands on the lit side, rings' shadow
  vec3 pc = vec3(0.);
  if(tp < 1e8 || abs(dmin - 1.) < .05){
    float lit = dot(N, sun);
    float day = smoothstep(-.15, .45, lit) * step(tp, 1e8);
    float lb = smoothstep(fwl * 1.5 + .03, 0., abs(fract(lat) - .5)) * (1. - smoothstep(.25, .5, fwl));
    vec3 sp = N - sun * (N.y / sun.y);
    float Rs = length(sp.xz);
    float rsh = step(1.22, Rs) * step(Rs, 2.78) * step(N.y * sun.y, 0.);   // the rings' shadow on the far hemisphere
    pc += pal(hue + .45 + N.y * .2) * lb * day * .6 * (1. - .7 * rsh);
    pc += pal(hue + .4) * smoothstep(fwd * 1.5, 0., abs(dmin - 1.)) * (.35 + .65 * smoothstep(-.3, .4, dot(normalize(ro + rd * (-b)), sun)));
    pc += pal(hue + .5) * smoothstep(.04, 0., abs(lit)) * step(tp, 1e8) * .12;
    pc += pal(hue + .2) * smoothstep(.02, 0., abs(abs(N.y) - .93)) * step(tp, 1e8) * (.15 + .9 * u_drop);   // auroral ovals
    pc *= 1. - ringOp;
  }
  col = pc + ringC + moonC;
  float sky = step(1e8, tp) * (1. - ringOn);
  vec2 sg = vec2(atan(rd.z, rd.x), rd.y) * 140.; vec2 ci = floor(sg), hh = hash22(ci);
  col += pal(hue + hh.y) * step(.93, hh.x) * smoothstep(.12, 0., length(fract(sg) - .5 - (hh - .5) * .5)) * sky * .3;
  return col;
}`},
// ------------------------------------------------------------------ CO_FLARE: a star's limb up close - spicule fringe, granulation, prominence loops rising and draining; on the drop a flare erupts
{ name: 'CO_FLARE', style: 'psy', energy: .55, cost: 2, prim: 1.0, sec: .4, xf: [4, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0, orient: true,
  flv: [1.2, .9, 1.1], aff: [.55, .5, .4, .5, .5, .4, .5, .6], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float R = 3.5 + 5. * hS(1.), nl = 5. + floor(hS(2.) * 4.), arcade = step(.5, hS(3.)), hue = hS(4.), rope = step(.5, hS(5.));
  float tilt = (hS(6.) - .5) * .25, spd = .6 + .6 * hS(7.), ue = (hS(8.) - .5) * 1.4;
  vec2 q = rot(tilt) * p, C = vec2(0., -.33 - R);
  vec2 d = q - C;
  float r = length(d), u = atan(d.x, d.y) * R, v = r - R;               // limb space: u along the limb, v height above it
  float kb = 1. + .7 * u_kick + .5 * u_drop;
  vec3 col = vec3(0.);
  // limb + thin corona
  col += pal(hue) * (smoothstep(px * 1.5 + .002, 0., abs(v)) * .9 + step(0., v) * exp(-v / .03) * .09) * kb;
  col += pal(hue + .1) * step(0., v) * exp(-v / .25) * .03 * (.6 + .4 * noise(vec2(u * 6., t * .1)));
  float cu = u * 5. + .35 * sin(v * 2.5 + t * .05) + .2 * noise(vec2(u * 2., v * 1.5 - t * .03));       // coronal streamers fanning out
  col += pal(hue + .3 + v * .3) * smoothstep(.04, 0., .5 - abs(fract(cu) - .5)) * step(0., v) * exp(-v * 2.5) * smoothstep(0., .1, v) * .14 * step(.45, hash11(floor(cu + .5) + 3.));
  // granulation below the limb (cell edges), limb-darkened
  if(v < 0.){
    vec2 g = vec2(u, v) * 22. + vec2(0., t * .02), gi = floor(g), gf = fract(g);
    float f1 = 9., f2 = 9.;
    for(int j = 0; j < 9; j++){
      vec2 o = vec2(float(j % 3) - 1., float(j / 3) - 1.);
      vec2 pnt = o + .5 + .4 * sin(t * .15 + 6.28 * hash22(gi + o));
      float dd = length(pnt - gf);
      if(dd < f1){ f2 = f1; f1 = dd; } else if(dd < f2) f2 = dd;
    }
    col += pal(hue + .08) * smoothstep(.1, 0., f2 - f1) * .22 * exp(v * 4.) * (1. + .5 * u_bass);
  }
  // spicules: a fringe of fine jets along the limb
  float su = u * 70., sid = floor(su);
  float sl = (.012 + .03 * hash11(sid + 1.3)) * (.8 + .3 * sin(t * .7 + sid));
  float lean = (hash11(sid * 2.1) - .5) * .5;
  float sxx = (fract(su) - .5) / 70. - lean * v;
  col += pal(hue + .05) * smoothstep(px * 1.5 + .0006, 0., abs(sxx)) * step(0., v) * smoothstep(sl, sl * .3, v) * .45 * kb;
  // prominence loops: nested strands rising and draining
  for(int k = 0; k < 8; k++){
    float fk = float(k); if(fk >= nl) break;
    float uc = arcade > .5 ? (fk - (nl - 1.) * .5) * .26 + .1 * sin(t * .03) : (hS(fk * 3.1 + 20.) - .5) * 3.3;
    float w = arcade > .5 ? .08 + .06 * hS(fk + 30.) : .06 + .14 * hS(fk * 1.7 + 40.);
    float cyc = fract(t * .03 * spd * (.7 + .6 * hS(fk + 50.)) + hS(fk + 60.));
    float H = (.1 + .28 * hS(fk + 70.)) * smoothstep(0., .4, cyc) * (1. + .2 * u_bass);
    float fade = smoothstep(0., .08, cyc) * smoothstep(1., .72, cyc);
    vec3 lc = pal(hue + .12 + fk * .07);
    for(int j = 0; j < 4; j++){
      float fj = float(j), s = 1. - .075 * fj + .02 * sin(t * .2 + fk + fj);
      vec2 e = vec2((u - uc) / (w * s), v / max(H * s, 1e-3));
      float dl = (length(e) - 1.) * min(w, H) * s;
      float along = atan(e.y, e.x);
      float ln = smoothstep(px * 1.5 + .0008, 0., abs(dl)) * (.55 + .45 * sin(along * 5. + fj * 2.3 + fk)) + .003 / (abs(dl) + .003) * .07;
      col += pal(hue + .12 + fk * .07 + fj * .05) * ln * step(0., v) * fade * (1. - .15 * fj) * kb;
      float thb = fract(t * .22 + fj * .29 + fk * .21) * 1.45;           // plasma draining down both legs
      for(int sdi = 0; sdi < 2; sdi++){
        float sgn = sdi == 0 ? 1. : -1.;
        vec2 bp = vec2(uc + sgn * w * s * sin(thb), H * s * cos(thb));
        vec2 dd = vec2(u, v) - bp;
        col += lc * .00003 / (dot(dd, dd) + .00003) * fade * .5 * (1. + u_kick);
      }
    }
    for(int sdi = 0; sdi < 2; sdi++){
      vec2 fpp = vec2(u - uc - (sdi == 0 ? w : -w), v);
      col += pal(hue + .5) * .00006 / (dot(fpp, fpp) + .00006) * fade * .6 * kb;
    }
  }
  // a twisted hedgerow prominence: two strands winding round a big arch
  if(rope > .5){
    float wr = .32, Hr = .26 + .03 * sin(t * .07);
    vec2 e = vec2((u + ue * .5 - .5) / wr, v / Hr);
    float phi = atan(e.y, e.x);
    for(int j = 0; j < 2; j++){
      float off = .03 * sin(phi * 16. + t * .6 + float(j) * PI);
      float dl = (length(e) - 1.) * min(wr, Hr) - off;
      col += pal(hue + .22 + float(j) * .1) * (smoothstep(px * 1.5 + .0015, 0., abs(dl)) * .8 + .004 / (abs(dl) + .004) * .08) * step(0., v) * kb;
    }
  }
  // the flare on the drop: a plasmoid bursting out, a shock front ahead of it, bright ribbons at its feet
  float er = smoothstep(0., .12, u_drop);
  if(er > 0.){
    float Rr = .22 + .7 * (1. - u_drop);
    vec2 e = vec2((u - ue) / (Rr * .75), (v - Rr * .55) / Rr);
    float ph2 = atan(e.y, e.x);
    for(int j = 0; j < 3; j++){
      float dl = (length(e) - 1. + .03 * sin(ph2 * 10. + float(j) * 2.1 + t)) * Rr * .75;
      col += pal(hue + .45 + float(j) * .08) * smoothstep(px * 1.5 + .002, 0., abs(dl + float(j) * .02)) * er * step(0., v) * 1.1;
    }
    float sh = (length(e * vec2(.9, 1.)) - 1.35) * Rr;
    col += pal(hue + .6) * smoothstep(px * 1.5 + .003, 0., abs(sh)) * er * step(0., v) * .5;
    float rib = smoothstep(.2, .06, abs(abs(u - ue) - .12)) * smoothstep(px * 1.5 + .004, 0., abs(v - .004));
    col += pal(hue + .35) * rib * er * 1.2;
    col += pal(hue + .4) * .0015 / (dot(vec2(u - ue, v), vec2(u - ue, v)) + .006) * er * .4;
  }
  return col;
}`},
// ------------------------------------------------------------------ CO_QUASAR: edge-on accretion disk with its lensed far side arching over the shadow, two helical jets with knots launched on the beat, radio lobes
{ name: 'CO_QUASAR', style: 'graphic', energy: .75, cost: 1, prim: 1.0, sec: .4, xf: [4, 0, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [.9, 1.2, 1.3], aff: [.75, .5, .3, .4, .7, .5, .6, .2], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 diskC(vec2 s, float ci, float ds, float lr, float w, float t, float hue, float spin, out float op){
  vec2 dd = vec2(s.x, s.y / ci) / ds;
  float r = length(dd);
  op = smoothstep(.07, .095, r) * smoothstep(.8, .62, r);
  float x = lr * 7.;
  float ring = smoothstep(w * 7. * 1.5 + .05, 0., abs(fract(x) - .5)) * (1. - smoothstep(.2, .45, w * 7.));
  float Om = .3 * spin / pow(max(r, .05), 1.5);
  float cl = mix(smoothstep(.48, .8, noise(rot(t * Om) * dd * 9.)), .25, smoothstep(.06, .2, w * 9.));
  float dop = 1. + .75 * spin * dd.x / max(r, 1e-3);
  float em = pow(.1 / max(r, .1), .5);
  float inner = smoothstep(.03, 0., abs(r - .095));
  op *= .4 + .6 * em;
  return pal(hue + .12 * (dop - 1.) + r * .35) * (ring * .6 + cl * .45 + inner * .9 + .1) * em * dop * op;
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float og = hS(1.), ori = og < .45 ? 0. : og < .85 ? 1.5708 : 1.05;     // the disk across the wide wall (jets upright) / jets across the wall / diagonal
  float ds = ori < .5 ? 2. : ori > 1.2 ? .65 : 1.1;                    // disk scale on screen
  float ci = .1 + .2 * hS(2.), hk = 16. + 16. * hS(3.), lobes = step(.35, hS(4.)), hue = hS(5.), spin = hS(6.) < .5 ? -1. : 1.;
  float Lj = ori > 1.2 ? 1.45 : ori > .5 ? .62 : .44;
  vec2 q = rot(ori + .05 * sin(t * .04)) * p;                            // local frame: jets along q.y, disk along q.x
  float rs = .04 * ds + .015, tE = rs * 1.55;
  float kb = 1. + .7 * u_kick + .5 * u_drop;
  float qq = max(dot(q, q), 1e-6), rq = sqrt(qq);
  vec2 be = q * (1. - tE * tE / qq);                                     // point-lens map: where the far disk is seen
  float lN = log(max(length(vec2(q.x, q.y / ci)) / ds, 1e-3)), lF = log(max(length(vec2(be.x, be.y / ci)) / ds, 1e-3));
  float wN = fwidth(lN), wF = fwidth(lF);
  vec3 col = vec3(0.);
  float opF, opN;
  vec3 cF = diskC(be, ci, ds, lF, wF, t, hue, spin, opF);
  col += cF * step(0., be.y) * smoothstep(rs, rs + px * 2., rq) * 1.1;
  col += pal(hue + .3) * smoothstep(px * 1.5 + .0008, 0., abs(rq - tE * 1.04)) * .7 * kb;          // photon ring
  // jets
  float ay = abs(q.y), sgy = q.y > 0. ? 1. : -1.;
  float cj = sgy * spin > 0. ? 1. : .55;                                 // the receding jet is dimmer
  float w = .006 + .04 * pow(ay, .85);
  float jon = smoothstep(rs * .8, rs * 2.2, ay) * smoothstep(Lj, Lj * .6, ay);
  vec3 jc = pal(hue + .55 + ay * .15);
  for(int j = 0; j < 2; j++){
    float phs = ay * hk - t * 3.5 + float(j) * PI;
    float xs = w * .75 * sin(phs), front = .5 + .5 * cos(phs);
    col += jc * smoothstep(px * 1.5 + .001, 0., abs(q.x - xs)) * (.3 + .7 * front) * jon * cj * .75 * kb;
  }
  col += jc * (smoothstep(px * 1.5, 0., abs(abs(q.x) - w)) * .2 + exp(-abs(q.x) / (w * .25 + .0015)) * .12) * jon * cj * kb;
  for(int k = 0; k < 6; k++){                                            // knots: one launched every two beats, racing out
    float yk = rs * 2. + (float(k) + fract(u_beatPos * .5)) * Lj / 6.;
    vec2 kd = vec2(q.x, (ay - yk) * .3);
    float fresh = exp(-float(k) * .6);
    col += jc * .00004 / (dot(kd, kd) + .00004) * smoothstep(Lj, Lj * .7, yk) * cj * (.5 + 1.4 * u_kick * fresh + .5 * u_drop);
  }
  if(lobes > .5){
    vec2 lq = q - vec2(0., Lj * .95 * sgy);
    float lr = length(vec2(lq.x * .8, lq.y));
    float front = smoothstep(-.7, .3, lq.y * sgy / (.2 * Lj));
    float bow = 0.;
    for(int k = 0; k < 3; k++){                                          // nested bow shocks where the jet rams the intergalactic gas
      float rk = (.2 - .045 * float(k)) * Lj * (1. + .03 * sin(t * .4 + float(k) * 2.));
      bow += smoothstep(px * 1.5 + .0012, 0., abs(lr - rk + .02 * Lj * noise(lq * 9. / Lj + float(k)))) * (1. - .3 * float(k));
    }
    bow *= front;
    float lm = smoothstep(.21 * Lj, .12 * Lj, lr);
    float fil = pow(1. - abs(2. * noise(lq * 40. / Lj + vec2(t * .15, 0.)) - 1.), 24.) * lm * .6;
    vec2 hsq = lq + vec2(0., .1 * Lj * sgy);
    col += pal(hue + .7 + lr) * (bow * .7 + fil * .45 + lm * .02 + .00012 / (dot(hsq, hsq) + .00012) * .5) * cj * kb;
  }
  // near half of the disk in front of everything
  vec3 cN = diskC(q, ci, ds, lN, wN, t, hue, spin, opN);
  float nearH = step(q.y, 0.);
  col = col * (1. - opN * nearH * .85) + cN * nearH * 1.1;
  col *= smoothstep(rs * .9, rs * 1.05, rq) * (1. - nearH) + nearH;
  return col;
}`},
// ------------------------------------------------------------------ CO_STARFORGE: a protostellar disk - spiral streamers feeding a newborn star, dust-gap rings, an hourglass outflow with bow shocks
{ name: 'CO_STARFORGE', style: 'psy', energy: .5, cost: 1, prim: 1.0, sec: .5, xf: [4, 0, 1, 0, 0, 0, 0], fb: .35, zoom: 1.0, orient: true,
  flv: [1.2, .8, 1.0], aff: [.5, .45, .3, .5, .4, .45, .35, .7], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float ci = cos(.55 + .5 * hS(1.)), arms = 2. + floor(hS(2.) * 3.), stt = floor(hS(3.) * 3.), hue = hS(4.);
  float pa = (hS(5.) - .5) * 1.1, spin = hS(6.) < .5 ? -1. : 1., ofw = .6 + .6 * hS(7.), pitch = .3 + .3 * hS(8.);
  vec2 q = rot(pa) * p;
  vec2 d = vec2(q.x, q.y / ci) * .72;
  float r = length(d), a = atan(d.y, d.x), lr = log(max(r, 1e-3));
  float ph = arms * (a - spin * lr / pitch - spin * t * .05) / TAU;
  float wph = min(fwidth(ph), fwidth(fract(ph + .5)));
  float r9 = r * 12., wr = fwidth(r9);
  float kb = 1. + .7 * u_kick + .5 * u_drop;
  vec3 col = vec3(0.);
  float dm = smoothstep(.04, .08, r) * smoothstep(.95, .6, r);
  float am = stt < .5 ? dm : stt < 1.5 ? dm * .7 : smoothstep(.38, .55, r) * smoothstep(1.6, 1., r);
  // spiral streamers with clumps falling inward along them
  float sd = .5 - abs(fract(ph) - .5);
  float arm = smoothstep(wph * 1.5 + .012, 0., sd) * (1. - smoothstep(.2, .45, wph));
  arm += (smoothstep(wph * 1.5 + .006, 0., abs(sd - .07)) + smoothstep(wph * 1.5 + .006, 0., abs(sd - .13)) * .6) * .45 * (1. - smoothstep(.1, .3, wph));   // finer streamers alongside
  float soft = pow(max(1. - sd * 3.2, 0.), 3.), tight = pow(max(1. - sd * 7., 0.), 2.);
  float clump = pow(fract(lr * 1.7 + t * .2 + floor(ph) * .37), 10.);
  col += pal(hue + .15 + r * .5) * (arm * .8 + soft * .04 + clump * tight * .9) * am * kb;
  // dust-gap rings
  if(stt > .5){
    float on = step(.55, hash11(floor(r9 + .5) + floor(u_gene * 17.)));
    float ring = smoothstep(wr * 1.5 + .05, 0., .5 - abs(fract(r9) - .5)) * (1. - smoothstep(.25, .5, wr)) * on;
    col += pal(hue + .4 + r * .3) * ring * dm * .32 * (1. + .4 * u_bass);
  }
  // the newborn star: a coloured glow, never white
  float q2 = dot(q, q);
  col += pal(hue + .05) * (.0009 / (q2 + .0009) * .55 + smoothstep(px * 1.5 + .001, 0., abs(sqrt(q2) - .018)) * .8) * kb;
  // bipolar outflow: hourglass cavity walls, streamlines with outflowing gas, Herbig-Haro bow shocks
  float ay = abs(q.y), ax = abs(q.x);
  float hw = .012 + .42 * ofw * pow(ay, .65);
  float slope = .273 * ofw * pow(max(ay, 1e-3), -.35);
  float wall = abs(ax - hw) / sqrt(1. + slope * slope);
  float behind = q.y > 0. ? 1. - .65 * smoothstep(.75, .45, r) : 1.;
  float cfill = smoothstep(hw, hw * .3, ax) * .025;
  float cone = smoothstep(.02, .07, ay) * smoothstep(.75, .3, ay) * behind;
  vec3 oc = pal(hue + .6 + ay * .4);
  float flowL = smoothstep(px * 1.5 + .001, 0., abs(ax - hw * .5)) * (.25 + .75 * pow(fract(ay * 7. - t * .45), 6.));
  col += oc * (cfill + smoothstep(px * 1.5 + .0014, 0., wall) * .7 + smoothstep(px * 1.5 + .001, 0., abs(ax - hw * 1.18) / sqrt(1. + slope * slope)) * .2 + flowL * .35) * cone * (1. + .6 * u_bass + .8 * u_drop);
  for(int k = 0; k < 3; k++){
    float g = fract(t * .05 + float(k) / 3.);
    float yk = .06 + g * .62;
    float bow = abs(ay - yk + ax * ax * 4.);
    col += oc * smoothstep(px * 1.5 + .0015, 0., bow) * step(ax, hw * 1.1) * smoothstep(0., .1, g) * (1. - g) * cone * 1.1 * (1. + u_kick * .6 + u_drop);
  }
  return col;
}`},
// ------------------------------------------------------------------ CO_TEMPLE: FLY-THROUGH an endless neon temple - fluted pillars, arches (round / pointed / horseshoe / pediment), a twisting nave, a glowing gate at the end
{ name: 'CO_TEMPLE', style: 'graphic', energy: .6, cost: 2, prim: 1.0, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .25, zoom: 1.0, orient: true,
  flv: [1.0, 1.1, 1.0], aff: [.6, .45, .2, .55, .6, .3, .55, .2], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float segD(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
float archD(vec2 q, float ty, float W, float SY){
  vec2 a = vec2(abs(q.x), q.y);
  if(ty < .5) return a.y < SY ? 1e3 : abs(length(a - vec2(0., SY)) - W);
  if(ty < 1.5){ float e = .5 * W; return a.y < SY ? 1e3 : abs(length(a - vec2(-e, SY)) - (W + e)); }
  if(ty < 2.5) return a.y < SY - .16 * W ? 1e3 : abs(length(a - vec2(0., SY + .3 * W)) - 1.1 * W);
  float d = a.x < W + .14 ? abs(a.y - SY - .1) : 1e3;
  return min(d, segD(a, vec2(W + .16, SY + .1), vec2(0., SY + .1 + .5 * W)));
}
float sliceL(vec2 q, float lw, float ty, float fl, float aisle){
  const float W = .9, FY = -.42, SY = .3, cw = .07;
  float ax = abs(q.x), inY = step(FY, q.y) * step(q.y, SY);
  float L = 0.;
  for(int k = 0; k < 2; k++){
    if(k == 1 && aisle < .5) break;
    float xc = W * (1. + float(k));
    float px0 = ax - xc;
    float pe = abs(abs(px0) - cw);
    L += smoothstep(lw * 1.5, 0., pe) * inY;
    float fx = (px0 + cw) / (2. * cw) * fl;
    float fd = abs(fract(fx + .5) - .5) * 2. * cw / fl;                    // flutes
    L += smoothstep(lw * 1.5, 0., fd) * step(abs(px0), cw * .9) * inY * .35;
    float cap = min(abs(q.y - SY), abs(q.y - SY + .04));
    L += smoothstep(lw * 1.5, 0., cap) * step(abs(px0), cw * 1.7) * .8;
    L += smoothstep(lw * 1.5, 0., abs(q.y - FY - .035)) * step(abs(px0), cw * 1.5) * .7;
    float ad = k == 0 ? archD(q, ty, W, SY) : archD(vec2(ax - W * 1.5, q.y), ty, W * .5, SY);   // nave arch / side-aisle arch
    L += smoothstep(lw * 1.5, 0., ad);
  }
  L += smoothstep(lw * 1.5, 0., archD(q, ty, W - .08, SY)) * .45;
  L += smoothstep(lw * 1.5, 0., abs(q.y - FY)) * step(ax, W * (1. + aisle) + .4) * .5;
  L += smoothstep(lw * 1.5, 0., abs(q.y - (SY + W * 1.25 + .12))) * step(ax, W + .25) * .45;
  vec2 ro = vec2(ax - W, q.y - SY - W * .78);
  L += smoothstep(lw * 1.5, 0., abs(length(ro) - .06)) * .5;
  return L;
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float ty = floor(hS(1.) * 4.), D = 1.1 + .7 * hS(2.), tw = hS(3.) < .5 ? 0. : (.02 + .035 * hS(9.)) * (hS(10.) < .5 ? -1. : 1.);
  float water = step(.5, hS(4.)), hue = hS(5.), aisle = step(.65, hS(6.)), fl = 2. + floor(hS(7.) * 3.);
  const float W = .9, FY = -.42, SY = .3;
  float zc = t * .8, sway = .05 * sin(t * .11);
  float kb = 1. + .6 * u_kick + .4 * u_drop;
  vec3 col = vec3(0.);
  float rho = length(p), pang = atan(p.y, p.x);
  // the gate at the vanishing point: a glowing doorway with rays
  vec2 g = p / .065;
  float gd = min(archD(g, ty, 1., 0.), step(g.y, 0.) * step(-1.6, g.y) * abs(abs(g.x) - 1.) + step(0., g.y) * 1e3 + step(g.y, -1.6) * 1e3);
  float inside = step(abs(g.x), 1.) * step(-1.6, g.y) * step(g.y, 1.) * step(length(vec2(g.x, max(g.y, 0.))), 1.);
  vec3 gc = pal(hue + .5);
  col += gc * (smoothstep(px / .065 * 1.5 + .05, 0., gd) * .9 + inside * (.06 + .35 * u_drop) + .0015 / (rho * rho + .0015) * .14) * kb;
  col += gc * pow(noise(vec2(pang * 7., t * .12)), 4.) * exp(-rho * 2.2) * (.25 + .6 * u_drop);
  // longitudinal rails (they spiral when the nave twists)
  for(int j = 0; j < 4; j++){
    vec2 Wp = vec2(j % 2 == 0 ? W : -W, j < 2 ? FY : SY);
    float zr = length(Wp) / max(rho, 1e-4);
    float ea = atan(Wp.y, Wp.x) + (zc + zr) * tw + sway;
    float dg = mod(pang - ea + PI, TAU) - PI;
    col += pal(hue + .25 + (zc + zr) * .02) * smoothstep(px * 1.5 + .0006, 0., rho * abs(dg)) * smoothstep(.3, 1.2, zr) * exp(-zr * .12) * .3;
  }
  float z0 = floor(zc / D);
  for(int i = 0; i < 16; i++){
    float fi = float(i), zi = z0 + 1. + fi, zw = zi * D, z = zw - zc;
    float fog = smoothstep(.25, 1.1, z) * exp(-z * .1);
    if(fog < .01) continue;
    vec2 q = rot(zw * tw + sway) * p * z;
    float lw = .004 + px * z;
    float chase = .55 + .45 * pow(.5 + .5 * cos(TAU * (zi * .125 - u_beatPos * .25)), 4.);
    float L = sliceL(q, lw, ty, fl, aisle);
    if(water > .5 && q.y < FY){
      vec2 qr = vec2(q.x + .015 * sin(q.y * 28. + t * 1.3), 2. * FY - q.y);
      L += sliceL(qr, lw * 1.5, ty, fl, aisle) * .28 * smoothstep(FY - 1., FY, q.y);
    }
    col += pal(hue + zi * .045 + .1) * (L * chase) * fog * kb;
  }
  return col;
}`},
// ------------------------------------------------------------------ CO_ESCHER: impossible looping staircases - closed stair rings that climb forever (iso z-buffer of an open spiral), endless climbers, chase lights
{ name: 'CO_ESCHER', style: 'graphic', energy: .45, cost: 2, prim: 1.0, sec: .4, xf: [4, 0, 1, 0, 0, 0, 0], fb: .25, zoom: 1.0, orient: true,
  flv: [1.1, 1.0, .8], aff: [.45, .45, .2, .5, .5, .3, .5, .2], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float gN1, gN2, gDh, gSlab;
void stepBox(float k, out vec3 mn, out vec3 mx){
  vec2 lo;
  if(k < gN1) lo = vec2(k, 0.);
  else if(k < 2. * gN1) lo = vec2(gN1, k - gN1);
  else if(k < 2. * gN1 + gN2) lo = vec2(gN1 - (k - 2. * gN1), gN1);
  else lo = vec2(gN1 - gN2, gN1 - (k - 2. * gN1 - gN2));
  float yt = k * gDh;
  mn = vec3(lo.x, yt - gSlab, lo.y); mx = vec3(lo.x + 1., yt, lo.y + 1.);
}
vec2 iso(vec3 w){ return vec2((w.x - w.z) * .866, w.y - (w.x + w.z) * .5); }
// depth (x+y+z, larger = nearer) of the visible face of a box under screen point P (iso units), its face id and edge distance
float boxHit(vec2 P, vec3 mn, vec3 mx, out float fid, out float ed){
  float best = -1e9; fid = -1.; ed = 0.;
  float X = P.x / .866;
  float s = 2. * (mx.y - P.y), x = (X + s) * .5, z = (s - X) * .5;
  if(x > mn.x && x < mx.x && z > mn.z && z < mx.z){ best = x + mx.y + z; fid = 0.; ed = min(min(x - mn.x, mx.x - x), min(z - mn.z, mx.z - z)); }
  z = mx.x - X; float y = P.y + (mx.x + z) * .5;
  if(z > mn.z && z < mx.z && y > mn.y && y < mx.y){ float dd = mx.x + y + z; if(dd > best){ best = dd; fid = 1.; ed = min(min(z - mn.z, mx.z - z), min(y - mn.y, mx.y - y)); } }
  x = X + mx.z; y = P.y + (x + mx.z) * .5;
  if(x > mn.x && x < mx.x && y > mn.y && y < mx.y){ float dd = x + y + mx.z; if(dd > best){ best = dd; fid = 2.; ed = min(min(x - mn.x, mx.x - x), min(y - mn.y, mx.y - y)); } }
  return best;
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float cfg = floor(hS(1.) * 3.), nr = hS(2.) < .45 ? 1. : 3., hue = hS(3.), spinD = hS(4.) < .5 ? -1. : 1., nw = 2. + floor(hS(5.) * 4.);
  float climbD = hS(6.) < .5 ? -1. : 1.;
  gN1 = cfg < .5 ? 6. : cfg < 1.5 ? 5. : 7.; gN2 = cfg < .5 ? 3. : cfg < 1.5 ? 2. : 3.;
  float N = 2. * (gN1 + gN2);
  gDh = (gN1 - gN2) / N; gSlab = 1.2;
  float kb = 1. + .6 * u_kick + .5 * u_drop;
  vec3 col = vec3(0.);
  // the faint iso lattice behind, scrolling upward forever
  vec2 bp = p * 9. + vec2(0., t * .12);
  float gl = 0.;
  for(int k = 0; k < 3; k++){
    vec2 dv = k == 0 ? vec2(1., 0.) : k == 1 ? vec2(.5, .866) : vec2(-.5, .866);
    float v = dot(bp, vec2(-dv.y, dv.x)) * 1.1547;
    gl += smoothstep(px * 9. * 1.5, 0., abs(fract(v) - .5) - .49) ;
  }
  float fade = smoothstep(1.9, .3, length(p * vec2(.6, 1.)));
  col += pal(hue + .6) * min(gl, 1.) * .07 * fade;
  // centre of the ring (screen, iso units)
  vec3 a0, a1; vec2 cen = vec2(0.);
  for(int c = 0; c < 20; c++){
    float kc = float(c); if(kc >= N) break;
    stepBox(kc, a0, a1); cen += iso(vec3((a0.x + a1.x) * .5, a1.y, (a0.z + a1.z) * .5)) / N;
  }
  cen.y -= gSlab * .35;
  for(int ri = 0; ri < 3; ri++){
    float fr = 2. - float(ri);                                           // layers 2, 1 first, the main ring last (on top)
    float scl = .95 / (gN1 + 1.), al = 1.; vec2 off = vec2(0.);
    if(fr > .5 && nr > 1.5){ scl = .48 / (gN1 + 1.); off = vec2(fr < 1.5 ? -1.3 : 1.3, 0.); }
    else if(fr > .5){ scl *= fr < 1.5 ? 2.4 : 5.6; al = fr < 1.5 ? .3 : .14; }  // echoes of the loop, ever larger, behind it
    float ang = t * .025 * spinD * (fr == 1. ? -1. : 1.) * (1. + fr * .4) + .12 * sin(t * .05 + fr);
    vec2 P = rot(ang) * (p - off) / scl + cen;
    float pxi = px / scl;
    if(length(P - cen) > (gN1 + 3.) * 1.2) continue;
    float best = -1e9, bfid = -1., bed = 0., bk = 0.;
    for(int k = 0; k < 20; k++){
      float fk = float(k); if(fk >= N) break;
      vec3 mn, mx; stepBox(fk, mn, mx);
      float fid, ed;
      float dd = boxHit(P, mn, mx, fid, ed);
      if(dd > best){ best = dd; bfid = fid; bed = ed; bk = fk; }
    }
    vec3 rc = vec3(0.);
    if(bfid > -.5){
      float chase = pow(.5 + .5 * cos(TAU * (bk / N - t * .07 * climbD)), 10.);
      vec3 ec = pal(hue + bk / N * .5 + fr * .2);
      float edge = smoothstep(pxi * 1.5 + .03, 0., bed) + .25 * exp(-bed / (pxi * 3. + .04));
      float face = bfid < .5 ? .05 + .35 * chase * (1. + u_kick) : bfid < 1.5 ? .025 : .012;
      rc = ec * (edge * (.85 + .5 * chase) * kb + face * (1. + .8 * u_drop)) * al;
    }
    // climbers walking up the endless loop, hidden where steps are in front of them
    for(int w = 0; w < 5; w++){
      float fw = float(w); if(fw >= nw || al < .5) break;
      float sp = fract(t * .018 * climbD + fw / nw + hS(fw + 20.) * .1) * N;
      float k0 = floor(sp), fs = fract(sp);
      vec3 mn, mx; stepBox(k0, mn, mx);
      vec3 mn2, mx2; stepBox(mod(k0 + 1., N), mn2, mx2);
      vec3 c0 = vec3((mn.x + mx.x) * .5, mx.y, (mn.z + mx.z) * .5), c1 = vec3((mn2.x + mx2.x) * .5, mx2.y, (mn2.z + mx2.z) * .5);
      if(k0 + 1. >= N) c1 -= vec3(gN1 - gN2);                             // the step after the last is the first one, seen through the loop
      float hop = smoothstep(.3, .7, fs);
      vec3 wp = mix(c0, c1, hop) + vec3(0., .25 * sin(PI * hop), 0.);
      vec2 ws = iso(wp);
      float dep = wp.x + wp.y + wp.z;
      vec2 dq = P - ws;
      float body = length(vec2(dq.x, max(abs(dq.y - .3) - .25, 0.)));
      float vis = step(best - .05, dep);
      rc = mix(rc, vec3(0.), smoothstep(.12, .08, body) * vis);
      rc += pal(hue + .55 + fw * .1) * (smoothstep(pxi * 1.5 + .02, 0., abs(body - .09)) + .3 * exp(-body * 8.)) * vis * kb;
    }
    col = bfid > -.5 ? rc : col + rc;
  }
  return col;
}`},
// ------------------------------------------------------------------ CO_MIRRORHALL: an infinite hall of mirrors - frames reflected to infinity, each reflection offset and turned, the tunnel coiling hypnotically
{ name: 'CO_MIRRORHALL', style: 'psy', energy: .5, cost: 1, prim: 1.0, sec: .5, xf: [1, 0, 0, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [1.2, .9, 1.0], aff: [.5, .45, .2, .6, .5, .4, .5, .3], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float frD(vec2 q, float shp, vec2 hs){
  if(shp < .5){ vec2 d = abs(q) - hs + .1; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .1; }
  if(shp < 1.5){
    float rw = hs.x * .72;
    vec2 d = abs(q - vec2(0., -rw * .5)) - vec2(rw, hs.y - rw * .5);
    float bx = length(max(d, 0.)) + min(max(d.x, d.y), 0.);
    return min(bx, length(q - vec2(0., hs.y - rw)) - rw);
  }
  if(shp < 2.5) return (length(q / hs) - 1.) * min(hs.x, hs.y);
  vec2 a = abs(q) * vec2(hs.y / hs.x * 1.3, 1.);
  return (max(dot(a, vec2(.866, .5)), a.y) - hs.y) * .9;
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  float shp = floor(hS(1.) * 4.), curl = .07 + .09 * hS(2.), rotK = (hS(3.) - .5) * .22, flip = step(.45, hS(4.)), hue = hS(5.), hst = .02 + .035 * hS(6.);
  float wk = .25 + .35 * hS(7.);
  vec2 hs = vec2(.78, .47);
  float zc = t * .32;
  float z0 = floor(zc);
  float kb = 1. + .6 * u_kick + .5 * u_drop;
  vec3 col = vec3(0.);
  for(int i = 0; i < 20; i++){
    float n = z0 + 1. + float(i), z = (n - zc) * .55 + .2;
    float fog = smoothstep(.2, .55, z) * exp(-z * .38);
    if(fog < .01) continue;
    float th = n * rotK * (1. + .4 * sin(t * .045)) + .15 * sin(t * .03);
    vec2 off = curl * n * vec2(cos(n * wk + t * .04), sin(n * wk * 1.13 + t * .03));
    vec2 q = rot(th) * (p * z - off * .55);
    if(flip > .5 && mod(n, 2.) > .5) q.x = -q.x;
    float lw = px * z;
    float d = frD(q, shp, hs);
    float L = smoothstep(lw * 1.5 + .004, 0., abs(d)) + .07 * exp(-abs(d) / (lw * 3. + .01));
    L += smoothstep(lw * 1.5 + .002, 0., abs(d + .035)) * .45 + smoothstep(lw * 1.5 + .002, 0., abs(d - .03)) * .3;
    vec2 o = q - vec2(-hs.x * .6, hs.y * .62);
    L += smoothstep(lw * 1.5 + .002, 0., abs(abs(o.x) + abs(o.y) - .05)) * .8 * step(shp, 1.5);
    float ba = atan(q.y, q.x) / TAU * 28.;                                // a bead moulding round the frame
    vec2 bq = vec2((abs(fract(ba) - .5)) * length(q) * TAU / 28., d - .055);
    L += smoothstep(lw * 1.5 + .002, 0., abs(length(bq) - .009)) * .55;
    vec2 lp = q - vec2(hs.x * .36, -hs.y * .34);
    float lr = length(lp);
    float lamp = smoothstep(lw * 1.5 + .002, 0., abs(lr - .028)) * .8 + .0004 / (lr * lr + .0004) * .1 * smoothstep(4., 1.5, z);
    float pulse = .55 + .45 * pow(.5 + .5 * cos(TAU * (n * .125 - u_beatPos * .25)), 6.);
    float sheen = smoothstep(0., -.25, d) * smoothstep(.03, 0., abs(fract(q.x * .6 + q.y * .9 - t * .05) - .5) - .47) * .25;
    col += pal(hue + n * hst) * (L * pulse * kb + sheen * (.15 + .25 * u_drop)) * fog;
    col += pal(hue + n * hst + .5) * lamp * fog * (1. + .8 * u_kick + u_drop);
  }
  return col;
}`},
// ------------------------------------------------------------------ CO_FOLDCITY: FLY-THROUGH a city that folds up over itself like a closing book - streets climb the walls and run across the ceiling
{ name: 'CO_FOLDCITY', style: 'graphic', energy: .65, cost: 3, prim: 1.0, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .2, zoom: 1.0, orient: true,
  flv: [.8, 1.3, 1.1], aff: [.65, .45, .4, .7, .6, .3, .5, .1], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float gMode, gT, gSeed;
const float FY = -.85, W0 = 1.2, W1 = 2.05, W2 = 1.2, CS = .6;
float lotH(vec2 cell){
  float st = step(mod(cell.x, 3.), .5) + step(mod(cell.y, 5.), .5);
  float hh = hash21(cell + gSeed);
  return st > .5 ? 0. : .08 + .5 * hh * hh;
}
float cityD(vec3 c){
  vec2 cell = floor(c.xz / CS), lc = c.xz - (cell + .5) * CS;
  float h = lotH(cell);
  float d = c.y;
  if(h > 0.){ vec3 b = vec3(abs(lc.x) - .19, abs(c.y - h * .5) - h * .5, abs(lc.y) - .19); d = min(d, length(max(b, 0.)) + min(max(b.x, max(b.y, b.z)), 0.)); }
  return min(d, min(CS * .5 - abs(lc.x), CS * .5 - abs(lc.y)) + .1);
}
vec2 foldA(float z, float sx){
  float a;
  if(gMode < .5) a = .5 - .5 * cos(gT * .06);
  else if(gMode < 1.5) a = .5 - .5 * cos(z * .11 + gT * .02);
  else a = .5 - .5 * cos(gT * .05 + sx * 1.3);
  a = mix(.2, 1.5708, a);
  return vec2(a, a * (.85 + .15 * sx));
}
float mapC(vec3 P, out vec3 fc, out float pg){
  if(gMode > 1.5) P.xy = rot(P.z * .05) * P.xy;
  float sx = P.x < 0. ? -1. : 1.;
  vec2 fa = foldA(P.z, sx);
  vec2 q = vec2(abs(P.x), P.y - FY);
  vec3 c0 = vec3(q.x, q.y, P.z);
  float d0 = max(cityD(c0), c0.x - W0);
  vec2 d1 = vec2(cos(fa.x), sin(fa.x)), n1 = vec2(-d1.y, d1.x), r1 = q - vec2(W0, 0.);
  vec3 c1 = vec3(W0 + dot(r1, d1), dot(r1, n1), P.z);
  float dd1 = max(cityD(c1), max(W0 - c1.x, c1.x - W0 - W1));
  float b2 = fa.x + fa.y;
  vec2 d2 = vec2(cos(b2), sin(b2)), n2 = vec2(-d2.y, d2.x), r2 = q - vec2(W0, 0.) - d1 * W1;
  vec3 c2 = vec3(W0 + W1 + dot(r2, d2), dot(r2, n2), P.z);
  float dd2 = max(cityD(c2), max(W0 + W1 - c2.x, c2.x - W0 - W1 - W2));
  fc = c0; pg = 0.;
  float d = d0;
  if(dd1 < d){ d = dd1; fc = c1; pg = 1.; }
  if(dd2 < d){ d = dd2; fc = c2; pg = 2.; }
  return d;
}
vec3 gen(vec2 p){
  float t = u_mtime, px = length(fwidth(p));
  gT = t; gMode = floor(hS(1.) * 3.); gSeed = floor(hS(2.) * 50.) * 1.7;
  float hue = hS(3.), win = step(.35, hS(4.)), rollM = floor(hS(5.) * 3.);
  float roll = rollM < .5 ? .12 * sin(t * .05) : rollM < 1.5 ? t * .02 : .35 * sin(t * .03);
  vec3 ro = vec3(.06 * sin(t * .21), .05 * sin(t * .16), t * 1.1);
  const float FL = 1.1;
  vec3 rd = normalize(vec3(rot(roll) * p, FL));
  rd.xz = rot(.07 * sin(t * .07)) * rd.xz;
  float tt = .05, d = 1.;
  vec3 fc; float pg;
  for(int i = 0; i < 64; i++){
    d = mapC(ro + rd * tt, fc, pg);
    if(d < .001 * tt + .0005) break;
    tt += d * .8;
    if(tt > 18.) break;
  }
  if(tt > 18. || d > .03) return vec3(0.);
  vec3 hp = ro + rd * tt;
  mapC(hp, fc, pg);
  float pw = tt * px / FL, fog = exp(-tt * .19), far = smoothstep(.012, .05, pw);
  float kb = 1. + .6 * u_kick + .4 * u_drop;
  vec2 cell = floor(fc.xz / CS), lc = fc.xz - (cell + .5) * CS;
  float h = lotH(cell), hh = hash21(cell * 1.3 + gSeed);
  vec3 c = pal(hue + pg * .17 + hh * .12);
  vec3 col = vec3(0.);
  float lw = .006 + .004 * u_kick;
  if(h > 0. && fc.y > .004){
    vec3 a = vec3(.19 - abs(lc.x), h * .5 - abs(fc.y - h * .5), .19 - abs(lc.y));
    float ed = a.x + a.y + a.z - min(a.x, min(a.y, a.z)) - max(a.x, max(a.y, a.z));
    float edge = 1. - smoothstep(lw, lw + pw * 1.5, ed);
    float glow = exp(-ed / (.025 + pw)) * .18;
    float wl = 0.;
    if(win > .5 && a.y > .02 && min(a.x, a.z) < .004){
      float uu = a.x < a.z ? fc.z : fc.x;
      vec2 wq = vec2(uu * 22., fc.y * 18.), wi = floor(wq), wf = fract(wq) - .5;
      float k = u_hype > .45 ? floor(u_beatPos) : floor(u_beatPos / 16. + hash21(wi + cell));
      float lit = step(.6, hash21(wi * 1.7 + cell * 3.1 + k * .37));
      wl = lit * (1. - smoothstep(.22, .22 + pw * 30., max(abs(wf.x), abs(wf.y)))) * (1. - smoothstep(.01, .03, pw));
    }
    col = c * ((edge * 1.15 + glow) * (1. - far) + .07 * far) * kb + pal(hue + .5 + pg * .17) * wl * (.45 + .8 * u_drop) + c * .01;
  } else {
    float curb = abs(max(abs(lc.x), abs(lc.y)) - .23);
    float l1 = (1. - smoothstep(.008, .008 + pw * 1.5, curb)) * step(.5, h * 10.);
    float sU = step(mod(cell.x, 3.), .5), sZ = step(mod(cell.y, 5.), .5);
    float dash = (1. - smoothstep(.006, .006 + pw * 1.5, abs(lc.x))) * step(.5, fract(fc.z * 2.)) * sU * (1. - sZ)
               + (1. - smoothstep(.006, .006 + pw * 1.5, abs(lc.y))) * step(.5, fract(fc.x * 2.)) * sZ * (1. - sU);
    float seam = 1. - smoothstep(.012, .012 + pw * 1.5, min(abs(fc.x - W0), abs(fc.x - W0 - W1)));
    float pulse = exp(-abs(fract(fc.z * .05 - u_beatPos * .25) - .5) * 24.);
    col = (c * l1 * .55 * kb + pal(hue + .4) * dash * .45 * (1. + pulse * (.6 + 1.4 * u_drop))) * (1. - far) + c * .03 * far + pal(hue + .6) * seam * (.7 + .6 * u_kick + u_drop);
  }
  return col * fog;
}`},
];
NEW.forEach(g => {
  g.flv = { psy: g.flv[0], techno: g.flv[1], peak: g.flv[2] };
  if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff;
  if(/[?&]try=[^&]*\b(new|classic)\b/.test(location.search)) AEIOU.GENS.push(g);   // A/B: the 50 new patterns join the pool only with ?try=new
});
})();
