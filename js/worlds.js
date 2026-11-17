// aeiou visualizer - JOURNEY WORLDS: raymarched neon-on-black fly-through generators
// Load AFTER scenes.js (and smart.js if present). Appends generators to AEIOU.GENS and their
// affinity profiles to AEIOU.SMART.GEN. Every world is tagged  world: true  (rare "journey" moments),
// has a low prim weight, sec: 0 (never a secondary layer) and cost: 3 (never layered with another heavy one).
//
// Look: black void, glowing neon outlines (SDF silhouettes + crease detection), contour / wire lines,
// dim neon fills. Travel is beat-locked: the camera advances exactly one world segment per beat
// (plus a small energy-driven drift), with a soft surge on each beat.
// Everything is parametric from u_seed (continuous params morph slowly with the director's seed drift).
window.AEIOU = window.AEIOU || {};

(function(){
const A = window.AEIOU;
if(!A.GENS || !A.COMMON) return;          // scenes.js missing: do nothing

// ======================================================================= ENGINE HEAD (helpers)
const WH = `
#define WZERO min(int(u_beatCount), 0)
float WL = 1024.;
float wZ = 0., wPix = .001, wQs = 1., wF = .9;
float gId = 0.; vec3 gLoc = vec3(0.); vec4 gPar = vec4(0.);
vec3 C1 = vec3(1.), C2 = vec3(1.), C3 = vec3(1.);
vec3 wRo = vec3(0.), wFw = vec3(0., 0., 1.), wRt = vec3(1., 0., 0.), wUp = vec3(0., 1., 0.);
float wBp = 0., wKick = 0., wAcid = 0., wRollX = 0., wSnr = 0., wHat = 0.;

vec3 hash33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float hash31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
// seed parameters: continuous (morph slowly as the seed drifts) and discrete (fixed per visit)
float wS(float k){ float s = u_seed * 40. + k * 17.31; float i = floor(s), f = fract(s); f = f * f * (3. - 2. * f);
  return mix(hash11(i * .731 + k * 3.17 + .1), hash11((i + 1.) * .731 + k * 3.17 + .1), f); }
float wSd(float k){ return hash11(floor(u_seed * 8.) * 1.37 + k * 9.71 + .5); }
float wSeedI(){ return floor(u_seed * 8.); }
// palette colour pushed to saturated neon (brightness-normalised)
vec3 neon(float t){ vec3 c = max(pal(t), vec3(0.)); float m = max(max(c.r, c.g), max(c.b, .04)); return pow(c / m, vec3(1.6)); }
// periodic-in-world-loop sine (z must only ever enter through wsin / wcosz / cells mod 256)
float wsin(float z, float m, float ph){ return sin(z * TAU * m / WL + ph); }
float wcell(float z, float s){ return mod(floor(z / s), 256.); }

float sdBox(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
float sdBox2(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
float sdTorus(vec3 p, vec2 t){ return length(vec2(length(p.xz) - t.x, p.y)) - t.y; }
float sdEll(vec3 p, vec3 r){ float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.) / max(k1, 1e-5); }
float sdOcta(vec3 p, float s){ p = abs(p); return (p.x + p.y + p.z - s) * .57735027; }
float sdCylY(vec3 p, float r, float h){ vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h); return min(max(d.x, d.y), 0.) + length(max(d, 0.)); }
float sdSeg(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h) - r; }
float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float sdPyr(vec3 p, float h){   // square pyramid, base half-size .5 on y=0, apex at y=h
  float m2 = h * h + .25;
  p.xz = abs(p.xz); p.xz = (p.z > p.x) ? p.zx : p.xz; p.xz -= .5;
  vec3 q = vec3(p.z, h * p.y - .5 * p.x, h * p.x + .5 * p.y);
  float s = max(-q.x, 0.), t = clamp((q.y - .5 * p.z) / (m2 + .25), 0., 1.);
  float a = m2 * (q.x + s) * (q.x + s) + q.y * q.y, b = m2 * (q.x + .5 * t) * (q.x + .5 * t) + (q.y - m2 * t) * (q.y - m2 * t);
  float d2 = min(q.y, -q.x * m2 - q.y * .5) > 0. ? 0. : min(a, b);
  return sqrt((d2 + q.z * q.z) / m2) * sign(max(q.z, -p.y));
}
// faceted crystal along +y: n facets, radius r, half-length h, pointed ends of length tip
float sdCrystal(vec3 p, float n, float r, float h, float tip){
  float s = TAU / n, a = atan(p.z, p.x), ai = (floor(a / s) + .5) * s;
  float rho = dot(p.xz, vec2(cos(ai), sin(ai)));
  float y = abs(p.y) - h;
  float side = rho - r, end = (max(rho, 0.) * tip + y * r - r * tip) / sqrt(tip * tip + r * r);
  return max(max(side, end), -p.y - h - tip);
}

// ---------------------------------------------------------------- neon line helpers (fp = world size of one pixel)
// crisp core of wpx reference pixels + soft halo; resolution independent
float wGlow(float d, float fp, float wpx){
  float w = wpx * .5 * fp / wQs;
  return (1. - smoothstep(max(w - fp * .6, 0.), w + fp * .6, d)) + .3 * exp(-d * wQs / (fp * 3.5));
}
float wCore(float d, float fp, float wpx){ float w = wpx * .5 * fp / wQs; return 1. - smoothstep(max(w - fp * .6, 0.), w + fp * .6, d); }
// periodic lines with level-of-detail (fades to the average coverage when lines get denser than ~3 px)
float wGrid(float x, float per, float fp, float wpx){
  float d = abs(fract(x / per + .5) - .5) * per;
  float l = wGlow(d, fp, wpx);
  float avg = clamp((wpx / wQs + 2.) * fp / per, 0., 1.) * .8;
  return mix(l, avg, smoothstep(.1, .35, fp / per));
}
// 3D neon dust: DDA through a grid of cells, one glowing point per occupied cell (crisp, no flicker)
vec3 wDust(vec3 ro, vec3 rd, float tmax, float cs, float dens, float rad, vec3 off, float twk){
  vec3 acc = vec3(0.);
  vec3 g = (ro + off) / cs, pos = floor(g), rs = sign(rd) + vec3(equal(rd, vec3(0.)));
  vec3 ri = 1. / max(abs(rd), vec3(1e-5)) * rs;
  vec3 dis = (pos - g + .5 + rs * .5) * ri;
  for(int i = WZERO; i < 16; i++){
    vec3 h = hash33(mod(pos, 256.) + 17.13);
    if(h.x < dens){
      vec3 c = (pos + .15 + .7 * hash33(pos.zxy + 3.7)) * cs - off;
      float tp = dot(c - ro, rd);
      if(tp > .15 && tp < tmax){
        float d = length(c - ro - rd * tp), px = tp * wPix;
        float rp = max(rad / px, .75 * wQs);
        float e = min(1., rad / px / (.75 * wQs)); e *= e;
        float b = (1. - smoothstep(rp * .5, rp + 1., d / px)) + .25 * exp(-d / px / (2.5 * wQs));
        float tw = .6 + .4 * sin(u_time * (1.5 + 2. * h.y) + h.z * 40.);
        acc += mix(C3, C1, step(.7, h.y)) * b * e * mix(1., tw, twk) * exp(-tp * .06) * smoothstep(.15, .8, tp);
      }
    }
    vec3 m = step(dis.xyz, dis.yzx) * step(dis.xyz, dis.zxy);
    dis += m * ri * rs; pos += m * rs;
  }
  return acc;
}
// starfield on the sky sphere
vec3 wStars(vec3 rd, float dens, float K){
  vec2 uv = vec2(atan(rd.x, rd.z), asin(clamp(rd.y, -1., 1.))) * K;
  vec3 acc = vec3(0.);
  for(int l = WZERO; l < 2; l++){
    vec2 q = uv * (1. + float(l) * .73) + float(l) * 17.3, id = floor(q), f = fract(q) - .5;
    vec2 h = hash22(id + 31.7);
    if(hash21(id + 7.1) < dens){
      vec2 o = (h - .5) * .7; vec2 dd = f - o; dd.x *= cos(asin(clamp(rd.y, -1., 1.)));
      float px = length(dd) / (K * (1. + float(l) * .73)) / wPix;
      float b = (1. - smoothstep(.4 * wQs, 1.6 * wQs, px)) * (.25 + .75 * h.x * h.x) + .05 * exp(-px / (2. * wQs));
      acc += mix(vec3(.8, .85, 1.), C3, .35) * b * (.75 + .25 * sin(u_time * (.7 + h.y) + h.x * 30.));
    }
  }
  return acc;
}
`;

// ======================================================================= ENGINE TAIL (camera, march, outlines, fx)
const WT = `
#ifndef W_SEG
#define W_SEG 4.
#endif
#ifndef W_STEPS
#define W_STEPS 90
#endif
#ifndef W_FAR
#define W_FAR 80.
#endif
#ifndef W_FOG
#define W_FOG .03
#endif
#ifndef W_LOOK
#define W_LOOK 4.
#endif
#ifndef W_BANK
#define W_BANK 5.
#endif
#ifndef W_FOV
#define W_FOV .9
#endif
#ifndef W_STEPK
#define W_STEPK .85
#endif
#ifndef W_CREASE
#define W_CREASE 1.
#endif
#ifndef W_DRIFT
#define W_DRIFT .15
#endif
#ifndef W_TMIN
#define W_TMIN .05
#endif
vec3 wStreaks(vec3 rd, float amt){
  if(amt < .01) return vec3(0.);
  vec3 c = vec3(dot(rd, wRt), dot(rd, wUp), dot(rd, wFw));
  float rad = acos(clamp(c.z, -1., 1.)), an = atan(c.y, c.x);
  float N = 110., ai = floor(an / TAU * N), af = fract(an / TAU * N) - .5;
  float hh = hash11(ai + 7.);
  float dpx = abs(af) * TAU / N * sin(rad) / wPix;
  float core = 1. - smoothstep(.4 * wQs, 1.4 * wQs, dpx);
  float sg = fract(log(rad + .05) * 1.3 - u_time * (1.5 + 2.5 * hh) + hh * 10.);
  float m = smoothstep(0., .08, sg) * smoothstep(.55, .25, sg) * step(.5, hh) * smoothstep(.06, .35, rad);
  return mix(C1, vec3(1.), .35) * core * m * amt;
}
vec3 gen(vec2 p){
  WL = 256. * W_SEG;
  wQs = clamp(u_res.y / (u_view.w * 1080.), .25, 2.);
  wBp = exp(-u_beat * 6.);
  wKick = clamp(u_kick, 0., 1.5); wAcid = clamp(u_mid, 0., 1.5); wSnr = clamp(u_snare, 0., 1.5); wHat = clamp(u_hat, 0., 1.5);
  float hs = wS(1.) + .06 * sin(u_time * .05) + .045 * wAcid * sin(u_time * 1.7) + .2 * u_drop;
  C1 = neon(hs); C2 = neon(hs + .3 + .12 * wS(2.)); C3 = neon(hs + .6 + .1 * wS(3.));
  // beat-locked travel: one segment per beat, soft surge after each beat, small energy drift
  float bc = mod(u_beatCount, 256.), f = clamp(u_beat, 0., 1.);
  float a = .1 * (1. - u_calm) * (.4 + .6 * clamp(u_energy, 0., 1.));
  float e = (1. - a) * f + a * (1. - exp(-f * 5.)) / (1. - exp(-5.));
  wZ = W_SEG * mod(bc + e + mod(W_DRIFT * u_mtime, 256.), 256.);
  wSetup();
  vec3 ro = wPath(wZ), ta = wPath(wZ + W_LOOK), pb = wPath(wZ - W_LOOK);
  wFw = normalize(ta - ro);
  float lat = (ta.x + pb.x - 2. * ro.x) / (W_LOOK * W_LOOK);
  float roll = clamp(-lat * W_BANK, -.45, .45) + wRollX + .04 * sin(u_time * .21) * (1. + 2. * u_calm);
  vec3 rt = normalize(cross(vec3(0., 1., 0.), wFw)), up = cross(wFw, rt);
  float cr = cos(roll), sr = sin(roll);
  wRt = rt * cr + up * sr; wUp = up * cr - rt * sr;
  ro += wUp * .1 * u_calm * sin(u_time * .37);
  wRo = ro;
  wF = W_FOV * (1. + .28 * u_drop + .07 * u_calm);
  float yaw = p.x * wF, pit = p.y * wF;
  vec3 rd = normalize(wRt * sin(yaw) + wFw * cos(yaw) + wUp * pit);
  wPix = wF * u_view.w / u_res.y * u_xzoom * (1. - .16 * u_punch);

  // single wMap call site (keeps D3D compile small): march, then 4 extra iterations sample the tetrahedral normal
  float t = W_TMIN, ph = 1e10, eMin = 1e10, eId = 0., eT = 0., pid = 0., h = 1., ee = 0., crs = 0.;
  float id = 0.; vec3 loc = vec3(0.); vec4 par = vec4(0.);
  vec3 pos = ro, n = vec3(0.);
  bool hit = false; int ns = 0;
  for(int i = WZERO; i < W_STEPS + 4; i++){
    vec3 kk = .5773 * (2. * vec3(float(((ns + 3) >> 1) & 1), float((ns >> 1) & 1), float(ns & 1)) - 1.);
    float dm = wMap(hit ? pos + kk * ee : ro + rd * t);
    if(hit){ n += kk * dm; crs += dm; ns++; if(ns == 4) break; continue; }
    h = dm;
    if(h > ph){ float y = h * h / (2. * ph); float dd = y < h ? sqrt(h * h - y * y) : ph; y = min(y, h); float r = dd / max(t - y, 1e-3);
      if(r < eMin){ eMin = r; eId = pid; eT = t; } }
    if(h < t * wPix * .7){ hit = true; id = gId; loc = gLoc; par = gPar; pos = ro + rd * t; ee = max(t * wPix * 1.5, 4e-4); crs = -4. * h; continue; }
    if(i >= W_STEPS) break;
    ph = h; pid = gId;
    t += h * W_STEPK;
    if(t > W_FAR) break;
  }
  if(hit && ns < 4) n = -rd;
  float fogK = W_FOG * (1. + .45 * clamp(u_bass, 0., 1.5) - .3 * u_calm);
  vec3 col;
  if(hit){
    float fp = t * wPix;
    n = normalize(n); crs /= ee;
    gId = id; gLoc = loc; gPar = par;
    float ndv = abs(dot(n, rd));
    float fps = fp / max(ndv, .15);
    col = wSurf(pos, n, rd, t, id, fps);
#ifdef W_IDS
    col = vec3(fract(id * .37), fract(id * .71), fract(id * .13)) * .3;
#endif
    vec3 ec = wEdgeCol(id);
    float ce = smoothstep(.1, .45, abs(crs)) * W_CREASE;
    col = mix(col, ec, clamp(ce, 0., 1.));
    col += ec * pow(1. - ndv, 5.) * .3;
    col *= exp(-t * fogK);
  } else {
    t = 1e4;
    col = wSky(rd);
  }
  // silhouettes: rays that passed close to a surface (outside its outline) glow in its edge colour
  float rpx = eMin / wPix;
  float core = 1. - smoothstep(max(1.1 * wQs - .7, 0.), 1.1 * wQs + .7, rpx);
  float halo = .3 * exp(-rpx / (3. * wQs));
  vec3 ecol = wEdgeCol(eId) * exp(-eT * fogK);
#ifndef W_NOSIL
  col = col * (1. - core * .75) + ecol * (core + halo);
#endif
  col += wFx(ro, rd, t);
  col += wStreaks(rd, u_drop * (.5 + .5 * u_energy));
  col *= 1. - .2 * u_calm;
  col += (hash21(gl_FragCoord.xy + fract(u_time * 3.1) * 97.) - .5) / 400.;
  return max(col, 0.);
}
`;

// ======================================================================= WORLDS
// add(name, style, energy, flv {psy, techno, peak}, smart affinity [energy, bright, rough, dense, perc, acid, sinister, organic], glsl)
const W = [];
const add = (name, style, energy, flv, aff, src) => W.push({ name, style, energy, flv, aff, src });

// shared: parametric mushroom (base at origin, y up)
const MUSH = `
float mushroom(vec3 q, vec3 h, float MS, float shp, out float part, out vec3 lc, out vec4 pr){
  float H = (1.5 + 2.4 * h.z) * MS;
  float R = min((.75 + .85 * h.x) * MS, 2.1);
  float CH = R * (.28 + .5 * fract(h.x * 7.31 + shp));
  float bend = (h.y - .5) * 1.1 * MS;
  float yy = clamp(q.y / H, 0., 1.);
  vec3 sq = q; sq.x -= bend * yy * yy;
  float sr = (.13 + .1 * h.y) * MS * (1.3 - .5 * yy);
  float ds = max(length(sq.xz) - sr, abs(q.y - H * .5) - H * .5) * .8;
  vec3 cq = q - vec3(bend, H, 0.);
  cq.y *= 1. + .12 * wKick * wBp;
  float dc = sdEll(cq + vec3(0., CH * .1, 0.), vec3(R, CH, R));
  float du = sdEll(cq + vec3(0., CH * .55, 0.), vec3(R * .97, CH * .78, R * .97));
  dc = max(dc, -du);
  part = dc < ds ? 1. : 0.;
  lc = part > .5 ? cq : vec3(sq.x, q.y, sq.z);
  pr = vec4(R, CH, H, h.x);
  return min(dc, ds);
}
`;

// ----------------------------------------------------------------- MUSHROOM ROAD
add('W:MUSHROOM ROAD', 'psy', .55, { psy: 1.4, techno: .1, peak: .6 }, [.55, .45, .25, .7, .4, .7, .45, 1], MUSH + `
#define W_SEG 6.
#define W_FAR 80.
#define W_FOG .03
#define W_LOOK 6.
#define W_STEPK .9
float RW, PA, MS, MD, GST, CAPS, SHP;
void wSetup(){
  RW = 1.5 + .7 * wS(10.); PA = 3. + 6. * wS(11.); MS = .8 + .45 * wS(12.); MD = .55 + .4 * wS(13.);
  GST = wSd(14.); CAPS = wSd(15.); SHP = wS(17.);
}
vec3 wPath(float z){ return vec3(PA * wsin(z, 3., 0.) + PA * .4 * wsin(z, 8., 1.3), 1.25 + .15 * wsin(z, 17., 2.), z); }
float groundH(float x, float z, float xr){
  float off = smoothstep(RW + 3.5, RW + 10., abs(xr));
  return off * (.9 + .6 * sin(x * .27 + 1.9 * wsin(z, 37., 0.)) + .5 * wsin(z, 61., x * .19)) - .02;
}
float wMap(vec3 p){
  vec3 c = wPath(p.z);
  float xr = p.x - c.x, ax = abs(xr);
  float gh = groundH(p.x, p.z, xr);
  float d = (p.y - gh) * (ax < RW + 3.5 ? 1. : .7); gId = 1.; gLoc = vec3(xr, gh, 0.);
  float side = xr < 0. ? -1. : 1.;
  float pt; vec3 lc; vec4 pr;
  { // near mushrooms (flat ground)
    float zz = p.z + (side > 0. ? W_SEG * .5 : 0.);
    vec3 h = hash33(vec3(wcell(zz, W_SEG), side, wSeedI()));
    float ox = RW + 1.7 + h.y * 3.2;
    vec3 q = vec3(ax - ox, p.y + .2, mod(zz, W_SEG) - W_SEG * .5 - (h.z - .5) * .9);
    if(h.x < MD && sdBox(q - vec3(0., 3.4, 0.), vec3(2.9, 3.6, 2.3)) < d){
      float dm = mushroom(q, hash33(h * 91.7), MS, SHP, pt, lc, pr);
      if(dm < d){ d = dm; gId = 2. + pt; gLoc = lc; gPar = pr; }
    }
  }
  if(ax > RW + 4.){ // giant mushrooms in the hills
    const float sc = 2.6, sg = W_SEG * 2.;
    float zz = p.z + (side > 0. ? sg * .5 : 0.);
    vec3 h = hash33(vec3(wcell(zz, sg), side + 5., wSeedI()));
    float ox = RW + 11. + h.y * 9.;
    float by = groundH(c.x + side * ox, p.z, side * ox) - .4;
    vec3 q = vec3(ax - ox, p.y - by, mod(zz, sg) - sg * .5) / sc;
    if(h.x < MD + .2 && sdBox(q - vec3(0., 3.4, 0.), vec3(2.9, 3.6, 2.3)) * sc < d){
      float dm = mushroom(q, hash33(h * 91.7), MS, SHP, pt, lc, pr) * sc;
      if(dm < d){ d = dm; gId = 2. + pt; gLoc = lc; gPar = pr; }
    }
  }
  return d;
}
vec3 wSurf(vec3 p, vec3 n, vec3 rd, float t, float id, float fp){
  if(id < 1.5){
    float ax = abs(gLoc.x);
    float road = 1. - smoothstep(RW - fp, RW + fp, ax);
    vec3 col = mix(vec3(.002, .002, .004), C2 * .03, road);
    col += C2 * wGlow(abs(ax - RW), fp, 2.2) * .9;
    float dl = W_SEG * .5, g = fract(p.z / dl) - .25; g -= floor(g + .5);
    float dash = clamp((.22 - abs(g)) * dl / fp + .5, 0., 1.);
    dash = mix(dash, .44, smoothstep(.1, .4, fp / dl));
    col += C1 * wGlow(ax, fp, 1.8) * dash * (.6 + .8 * wKick * wBp);
    float off = smoothstep(RW + .2, RW + 1.2, ax);
    float slope = sqrt(max(1. - n.y * n.y, 0.)) / max(n.y, .2);
    float lines = GST < .5 ? max(wGrid(gLoc.y, .3, fp * max(slope, .03), 1.2), .5 * wGrid(p.z, W_SEG * .5, fp, 1.) * (1. - smoothstep(.0, .1, gLoc.y)))
                           : max(wGrid(gLoc.x, 1.5, fp, 1.), wGrid(p.z, W_SEG * .25, fp, 1.));
    float wave = exp(-abs(fract((p.z - wRo.z) / 24. - u_beat) - .5) * 14.) * (.3 + clamp(u_bass, 0., 1.));
    col += C3 * lines * off * (.2 + .45 * wave);
    return col;
  }
  float hv = gPar.w;
  if(id < 2.5){   // stem: contour rings + acid pulse travelling up
    float band = exp(-abs(fract(gLoc.y * .35 - u_time * .6 - hv * 3.) - .5) * 18.) * (.2 + wAcid);
    return C2 * (.025 + wGrid(gLoc.y, .2, fp, 1.) * .3 + band * .5);
  }
  vec3 q = gLoc; float R = gPar.x, CH = gPar.y;
  float rr = length(q.xz) / R;
  float pulse = .5 + 1.2 * wKick * wBp;
  vec3 cc = mix(C1, C3, step(.75, hv) * .7);
  if(n.y < -.1 || q.y < -CH * .2){     // underside: radial gills
    float ng = floor(36. + 30. * hv), an = atan(q.z, q.x), rl = length(q.xz);
    float dg = abs(fract(an / TAU * ng) - .5) * TAU / ng * rl;
    float lod = smoothstep(.15, .45, fp / (TAU / ng * rl + 1e-4));
    return cc * (.02 + mix(wGlow(dg, fp, 1.), .3, lod) * .4 * smoothstep(.15, .5, rr));
  }
  vec3 col = cc * (.06 + .09 * pulse) * (1. - .5 * rr);
  if(CAPS < .5) col += cc * wGrid(q.y / CH, .14, fp / CH * 1.5, 1.2) * (.22 + .3 * pulse);
  else {
    vec2 sp = vec2(atan(q.z, q.x) * 3., q.y / CH * 5.); vec2 si = floor(sp), sf = fract(sp) - .5;
    float hs = hash21(si + hv * 13.);
    float ds = length(sf * vec2(R * .33, CH * .2)) - .07 * R * hs;
    col += C3 * wGlow(max(ds, 0.), fp, 1.) * step(.45, hs) * pulse * .7;
  }
  return col;
}
vec3 wEdgeCol(float id){ return id < 1.5 ? C3 * .5 : id < 2.5 ? C2 * .85 : mix(C1, vec3(1.), .1) * (1. + .6 * wKick * wBp); }
vec3 wSky(vec3 rd){ return wStars(rd, .12, 70.) * smoothstep(-.02, .15, rd.y) + C1 * .025 * exp(-abs(rd.y) * 22.); }
vec3 wFx(vec3 ro, vec3 rd, float tmax){ return wDust(ro, rd, tmax, 1.9, .3, .025, vec3(0., -u_time * .25, 0.), 1.) * (.45 + .8 * wHat); }
`);

// ----------------------------------------------------------------- CRYSTAL CAVE
add('W:CRYSTAL CAVE', 'psy', .6, { psy: 1.1, techno: .4, peak: 1.0 }, [.6, .55, .5, .7, .5, .4, .5, .5], `
#define W_SEG 4.
#define W_FAR 55.
#define W_FOG .05
#define W_LOOK 5.
float CR, CD, CNF, WST;
void wSetup(){ CR = 3.3 + 1.1 * wS(10.); CD = .55 + .4 * wS(11.); CNF = floor(5. + 3.99 * wSd(12.)); WST = wSd(13.); wRollX = .25 * sin(u_time * .07); }
vec3 wPath(float z){ return vec3(3. * wsin(z, 4., 0.) + 1.4 * wsin(z, 9., 1.), 1.6 * wsin(z, 5., 2.), z); }
float wMap(vec3 p){
  vec3 c = wPath(p.z);
  vec2 q = p.xy - c.xy;
  float r = length(q), a = atan(q.y, q.x);
  float wall = CR + .45 * sin(a * 3. + 2. * wsin(p.z, 23., 0.)) + .3 * wsin(p.z, 31., a * 2.);
  float d = (wall - r) * .75; gId = 1.; gLoc = vec3(a, r, wall - CR);
  const float NS = 7.; float sa = TAU / NS;
  float cz = wcell(p.z, W_SEG), lz = mod(p.z, W_SEG) - W_SEG * .5;
  float off = mod(cz, 2.) * .5;
  float si = floor(a / sa + off), ac = (si + .5 - off) * sa;
  vec3 h = hash33(vec3(cz, mod(si + NS, NS), wSeedI() + 3.));
  if(h.x < CD){
    vec2 dir = vec2(cos(ac), sin(ac));
    float u = dot(q, dir), v = dot(q, vec2(-dir.y, dir.x));
    vec3 pc = vec3(v, CR - .2 - u, lz - (h.z - .5) * 1.2);
    pc.yz = rot((h.y - .5) * .8) * pc.yz;
    float L = (.45 + .55 * h.z) * (CR - 1.5) * .5;
    float rr = .2 + .22 * h.y;
    if(length(pc - vec3(0., L, 0.)) - L - 1. < d){
      float dc = sdCrystal(pc - vec3(0., L * .7, 0.), CNF, rr, L, rr * 1.8);
      if(dc < d){ d = dc; gId = 2.; gLoc = pc; gPar = vec4(L, rr, h.z, hash11(h.x * 71. + cz)); }
    }
  }
  return d;
}
vec3 wSurf(vec3 p, vec3 n, vec3 rd, float t, float id, float fp){
  if(id < 1.5){
    float l = WST < .5 ? wGrid(gLoc.z, .16, fp * .6, 1.) : max(wGrid(gLoc.x * CR, TAU * CR / 18., fp, 1.), wGrid(p.z, W_SEG * .5, fp, 1.));
    return C3 * (.012 + l * .22);
  }
  float pulse = wKick * wBp, fl = step(.72, hash11(gPar.w * 13. + mod(u_beatCount, 64.))) * wSnr;
  vec3 cc = mix(C1, C2, step(.6, gPar.w));
  return cc * (.07 + .2 * pulse + .5 * fl + wGrid(gLoc.y, .3, fp, 1.) * .18);
}
vec3 wEdgeCol(float id){ return id < 1.5 ? C3 * .45 : mix(C1, vec3(1.), .15) * (1. + .7 * wKick * wBp); }
vec3 wSky(vec3 rd){ return vec3(0.); }
vec3 wFx(vec3 ro, vec3 rd, float tmax){ return wDust(ro, rd, tmax, 1.6, .25, .018, vec3(0.), 1.) * (.4 + 1.1 * wHat); }
`);

// ----------------------------------------------------------------- SYNTHWAVE HIGHWAY
add('W:NEON HIGHWAY', 'graphic', .75, { psy: .3, techno: .8, peak: 1.4 }, [.75, .6, .3, .6, .6, .3, .3, .1], `
#define W_SEG 4.
#define W_FAR 120.
#define W_FOG .016
#define W_FOV .95
float BH, GSP;
void wSetup(){ BH = .6 + .8 * wS(10.); GSP = 1.5 + .5 * floor(wSd(11.) * 3.); }
vec3 wPath(float z){ return vec3(2.5 * wsin(z, 2., 0.), 1.05, z); }
float wMap(vec3 p){
  float d = p.y; gId = 1.;
  vec3 c = wPath(p.z); float xr = p.x - c.x, ax = abs(xr); gLoc = vec3(xr, 0., 0.);
  if(ax < 6.) return min(d, 7.4 - ax);
  float side = sign(xr);
  { float zz = p.z + side; vec3 h = hash33(vec3(wcell(zz, 4.), side, wSeedI()));
    float bx = 9. + h.x * 2.4, hw = .8 + .5 * h.y, ht = (2. + 9. * h.z * h.z) * BH, hz = 1.3 + .4 * h.y;
    vec3 q = vec3(ax - bx, p.y - ht * .5, mod(zz, 4.) - 2.);
    float db = sdBox(q, vec3(hw, ht * .5, hz));
    if(db < d){ d = db; gId = 2.; gLoc = q + vec3(0., ht * .5, 0.); gPar = vec4(hw, ht, hz, h.x); } }
  if(ax > 12.){ float zz = p.z + side * 3.; vec3 h = hash33(vec3(wcell(zz, 8.), side + 3., wSeedI()));
    float bx = 16. + h.x * 5., hw = 1.5 + 1. * h.y, ht = (6. + 22. * h.z * h.z) * BH, hz = 2.4 + .9 * h.y;
    vec3 q = vec3(ax - bx, p.y - ht * .5, mod(zz, 8.) - 4.);
    float db = sdBox(q, vec3(hw, ht * .5, hz));
    if(db < d){ d = db; gId = 3.; gLoc = q + vec3(0., ht * .5, 0.); gPar = vec4(hw, ht, hz, h.x); } }
  return d;
}
vec3 wSurf(vec3 p, vec3 n, vec3 rd, float t, float id, float fp){
  if(id < 1.5){
    float ax = abs(gLoc.x);
    vec3 col = ax < 3.6 ? C2 * .02 : vec3(.002);
    col += C1 * wGlow(abs(ax - 3.6), fp, 2.4);
    float dl = W_SEG * .5, g = fract(p.z / dl) - .25; g -= floor(g + .5);
    float dash = mix(clamp((.18 - abs(g)) * dl / fp + .5, 0., 1.), .36, smoothstep(.1, .4, fp / dl));
    col += C2 * wGlow(abs(ax - 1.2), fp, 1.6) * dash * .8;
    float wave = exp(-abs(fract((p.z - wRo.z) / 30. - u_beat) - .5) * 12.) * (.25 + clamp(u_bass, 0., 1.));
    float grid = max(wGrid(gLoc.x, GSP, fp, 1.2), wGrid(p.z, W_SEG * .5, fp, 1.2));
    col += C3 * grid * smoothstep(3.9, 5., ax) * (.28 + .5 * wave);
    return col;
  }
  vec3 col = vec3(.003);
  if(abs(n.y) < .5){
    vec2 w = vec2(abs(n.x) > .5 ? gLoc.z : gLoc.x, gLoc.y);
    vec2 cs = vec2(.5, .62), ci = floor(w / cs), cf = (fract(w / cs) - .5) * cs;
    float hs = hash21(ci + gPar.w * 77. + id);
    float lit = step(.7, hs) * step(.6, gLoc.y) * step(gLoc.y, gPar.y - .4);
    float dw = sdBox2(cf, vec2(.09, .13));
    float lod = smoothstep(.04, .14, fp);
    float flick = .6 + .4 * step(.2, fract(hs * 9.3 + floor(u_beatCount * .25) * .37));
    col += mix(C2, C1, step(.85, hs)) * lit * mix(wCore(max(dw, 0.), fp, 1.) * .5 + .08 * exp(-max(dw, 0.) / (fp * 3.)), .1, lod) * flick * (id > 2.5 ? .7 : 1.);
  }
  return col;
}
vec3 wEdgeCol(float id){ return id < 1.5 ? C3 * .5 : id < 2.5 ? C2 * .9 : C3 * .7; }
vec3 wSky(vec3 rd){
  float az = atan(rd.x, rd.z), el = rd.y;
  vec3 col = wStars(rd, .1, 60.) * smoothstep(.05, .3, el);
  col += mix(C1, C2, .5) * .07 * exp(-max(el, 0.) * 14.);
  vec3 sd = normalize(vec3(0., .1, 1.));
  float ang = acos(clamp(dot(rd, sd), -1., 1.)), SR = .3 * (1. + .03 * wKick * wBp);
  float sy = (el - sd.y) / SR;
  float gap = step(.5 + .45 * clamp(-sy, 0., 1.) * 1.2, fract(sy * 7. - u_time * .25)) * step(sy, 0.) ;
  float inside = (1. - smoothstep(-wPix, wPix, ang - SR)) * (1. - gap);
  col += mix(C1, C2, clamp(.5 + .6 * sy, 0., 1.)) * inside * .55 + C1 * .12 * exp(-max(ang - SR, 0.) * 9.);
  float m = .025 + .06 * abs(sin(az * 3.1 + 1.)) * (.6 + .4 * sin(az * 11.7)) + .03 * abs(sin(az * 23.));
  float below = 1. - smoothstep(-wPix, wPix, el - m);
  col *= 1. - below;
  col += C3 * (wCore(abs(el - m), wPix, 1.6) + .25 * exp(-abs(el - m) / (wPix * 4.))) * .8;
  col += C3 * below * .2 * wGrid(az, .05, wPix, 1.) * smoothstep(0., m, el);
  return col;
}
vec3 wFx(vec3 ro, vec3 rd, float tmax){ return vec3(0.); }
`);

// ----------------------------------------------------------------- BRUTALIST CORRIDOR
add('W:CONCRETE CORRIDOR', 'graphic', .8, { psy: .1, techno: 1.5, peak: .6 }, [.8, .4, .7, .4, .9, .2, .8, 0], `
#define W_SEG 4.
#define W_FAR 70.
#define W_FOG .035
float CW, CH, RB;
void wSetup(){ CW = 2. + .9 * wS(10.); CH = 3.4 + 1.4 * wS(11.); RB = wSd(12.); }
vec3 wPath(float z){ return vec3(1.2 * wsin(z, 2., 0.), CH * .42, z); }
float wMap(vec3 p){
  vec3 c = wPath(p.z);
  vec2 q = vec2(p.x - c.x, p.y - CH * .5);
  float lz = mod(p.z, W_SEG) - W_SEG * .5, lz2 = mod(p.z + W_SEG * .5, W_SEG) - W_SEG * .5;
  gLoc = vec3(q, lz2);
  float d = -sdBox2(q, vec2(CW, CH * .5)); gId = 1.;
  float fr = max(sdBox(vec3(q, lz), vec3(CW + 1., CH * .5 + 1., .3)), -sdBox2(q, vec2(CW - .34, CH * .5 - .3)));
  if(fr < d){ d = fr; gId = 2.; }
  float pil = sdBox(vec3(abs(q.x) - CW, q.y, lz2), vec3(.12, CH * .5 + 1., .4));
  if(pil < d){ d = pil; gId = 3.; }
  float lb = sdBox(vec3(q.x, q.y - CH * .5 + .06, lz2), vec3(.1, .07, W_SEG * .3));
  if(lb < d){ d = lb; gId = 4.; }
  return d;
}
float barOn(float z){
  float idx = wcell(z + W_SEG * .5, W_SEG);
  float chase = step(mod(idx - u_beatCount * 2. + 256., 4.), .5);
  float alt = mod(idx, 2.);
  return RB < .5 ? (alt < .5 ? wKick * wBp * 1.6 + .15 : wSnr * 1.4 + .1) : chase * (.4 + 1.2 * wKick) + .08;
}
vec3 wSurf(vec3 p, vec3 n, vec3 rd, float t, float id, float fp){
  float bo = barOn(p.z);
  if(id < 1.5){
    vec3 col = vec3(.003);
    float panel = abs(n.x) > .5 ? max(wGrid(p.z, W_SEG * .5, fp, 1.), wGrid(gLoc.y, 1.1, fp, 1.)) : max(wGrid(gLoc.x, 1., fp, 1.), wGrid(p.z, W_SEG * .25, fp, 1.));
    col += C3 * panel * .1;
    if(n.y > .5){
      col += C2 * wGlow(abs(abs(gLoc.x) - CW + .3), fp, 1.6) * .7;
      col += C1 * .07 * bo * exp(-abs(gLoc.x) * 1.5) * exp(-abs(gLoc.z) * .6);
    }
    return col;
  }
  if(id < 2.5) return vec3(.004) + C2 * wGrid(gLoc.y, .55, fp, 1.) * .05;
  if(id < 3.5) return vec3(.004) + C3 * wGlow(abs(gLoc.z), fp, 2.) * (.15 + 1.2 * wSnr) * step(abs(n.x), .5);
  return mix(C1, vec3(1.), .25) * (.1 + bo);
}
vec3 wEdgeCol(float id){ return id < 1.5 ? C3 * .3 : id < 2.5 ? C2 * .85 : id < 3.5 ? C2 * .5 : C1; }
vec3 wSky(vec3 rd){ return vec3(0.); }
vec3 wFx(vec3 ro, vec3 rd, float tmax){ return vec3(0.); }
`);

// ----------------------------------------------------------------- INDUSTRIAL TUNNEL (fans + laser gates)
add('W:FAN TUNNEL', 'graphic', .85, { psy: .2, techno: 1.4, peak: 1.0 }, [.85, .45, .75, .5, .85, .3, .8, .05], `
#define W_SEG 4.
#define W_FAR 60.
#define W_FOG .04
float TR, NB;
void wSetup(){ TR = 2.8 + .8 * wS(10.); NB = floor(4. + 4. * wSd(11.)); wRollX = .3 * wsin(wZ, 3., 0.); }
vec3 wPath(float z){ return vec3(2. * wsin(z, 3., 0.), 1.2 * wsin(z, 5., 1.), z); }
float wMap(vec3 p){
  vec3 c = wPath(p.z);
  vec2 q = p.xy - c.xy;
  float r = length(q), a = atan(q.y, q.x);
  float d = (TR - r) * .8; gId = 1.; gLoc = vec3(a, r, 0.);
  float lz = mod(p.z, W_SEG) - W_SEG * .5;
  float rib = length(vec2(r - TR + .05, lz)) - .13;
  if(rib < d){ d = rib; gId = 2.; }
  float lz4 = mod(p.z, W_SEG * 4.) - W_SEG * 2.;
  if(abs(lz4) < 1.){
    float fi = wcell(p.z, W_SEG * 4.);
    float ang = u_time * (.8 + .6 * hash11(fi)) * (mod(fi, 2.) * 2. - 1.) + fi;
    float sa = TAU / NB, aa = mod(a - ang, sa) - sa * .5;
    vec3 bq = vec3(r * cos(aa) - TR * .7, r * sin(aa), lz4);
    bq.yz = rot(.6) * bq.yz;
    float fb = sdBox(bq, vec3(TR * .28, .36, .02)) - .02;
    fb = min(fb, length(vec2(r - TR * .42, lz4)) - .05);
    if(fb < d){ d = fb; gId = 3.; gLoc = bq; }
  } else d = min(d, abs(lz4) - .9);
  return d;
}
vec3 wSurf(vec3 p, vec3 n, vec3 rd, float t, float id, float fp){
  if(id < 1.5){
    float l = max(wGrid(gLoc.x * TR, TAU * TR / 16., fp, 1.), wGrid(p.z, W_SEG * .25, fp, 1.));
    return vec3(.003) + C3 * l * .26;
  }
  if(id < 2.5){
    float idx = wcell(p.z + W_SEG * .5, W_SEG);
    float lit = step(mod(idx - u_beatCount + 256., 4.), .5);
    return C2 * (.14 + lit * (.4 + 1.2 * wKick * wBp));
  }
  return C1 * .03 + C1 * wGrid(gLoc.x, .25, fp, 1.) * .25;
}
vec3 wEdgeCol(float id){ return id < 1.5 ? C3 * .5 : id < 2.5 ? C2 : C1; }
vec3 wSky(vec3 rd){ return vec3(0.); }
vec3 wFx(vec3 ro, vec3 rd, float tmax){
  vec3 acc = vec3(0.);
  if(rd.z < .05) return acc;
  const float GS = 8.;
  float z0 = (floor(ro.z / GS) + 1.) * GS - GS * .25;
  for(int k = WZERO; k < 4; k++){
    float zg = z0 + float(k) * GS;
    float tp = (zg - ro.z) / rd.z;
    if(tp > tmax || tp < .1) continue;
    vec3 P = ro + rd * tp;
    vec2 l = P.xy - wPath(zg).xy;
    if(length(l) > TR) continue;
    float gi = wcell(zg, GS), px = tp * wPix;
    float on = (.12 + 1.5 * wSnr + .5 * wKick * wBp) * step(.25, hash11(gi * 1.7));
    for(int j = 0; j < 3; j++){
      float th = hash11(gi * 3.1 + float(j)) * PI + .4 * sin(u_time * .3 + float(j));
      vec2 nn = vec2(cos(th), sin(th));
      float dl = abs(dot(l, nn) - (hash11(gi + float(j) * 7.) - .5) * TR);
      acc += mix(C1, vec3(1.), .2) * (wCore(dl, px, 1.4) + .25 * exp(-dl / (px * 4.))) * on * exp(-tp * .04);
    }
  }
  return acc;
}
`);

// ----------------------------------------------------------------- SERVER AISLE
add('W:SERVER AISLE', 'graphic', .7, { psy: .1, techno: 1.5, peak: .5 }, [.7, .45, .5, .8, .85, .3, .6, 0], `
#define W_SEG 2.
#define W_FAR 45.
#define W_FOG .05
#define W_LOOK 3.
float AW, RH;
void wSetup(){ AW = 1.05 + .35 * wS(10.); RH = 2.2 + .4 * wS(11.); }
vec3 wPath(float z){ return vec3(.18 * wsin(z, 3., 0.), 1.5, z); }
float wMap(vec3 p){
  vec3 c = wPath(p.z);
  float x = p.x - c.x, ax = abs(x);
  float lz = mod(p.z, W_SEG) - W_SEG * .5;
  gLoc = vec3(x, p.y, lz);
  float d = min(p.y, RH + 1. - p.y); gId = 1.;
  float rk = sdBox(vec3(ax - AW - .55, p.y - RH * .5, lz), vec3(.55, RH * .5, W_SEG * .5 - .035));
  if(rk < d){ d = rk; gId = 2.; }
  float tr = max(sdBox(vec3(ax - AW * .55, p.y - RH - .45, 0.), vec3(.22, .05, 1e3)), -sdBox(vec3(ax - AW * .55, p.y - RH - .5, 0.), vec3(.19, .05, 1e3)));
  if(tr < d){ d = tr; gId = 3.; }
  return d;
}
vec3 wSurf(vec3 p, vec3 n, vec3 rd, float t, float id, float fp){
  if(id < 1.5){
    float l = max(wGrid(gLoc.x, .6, fp, 1.), wGrid(p.z, .5, fp, 1.));
    vec3 col = vec3(.002) + C3 * l * .07;
    if(n.y > .5) col += C2 * wGlow(abs(abs(gLoc.x) - AW + .12), fp, 1.4) * .5;
    return col;
  }
  if(id > 2.5) return vec3(.004);
  vec3 col = vec3(.003);
  if(abs(n.x) > .7 && abs(gLoc.x) < AW + .05){
    col += C3 * wGrid(gLoc.y, .25, fp, 1.) * .16;
    float rack = wcell(p.z, W_SEG);
    vec2 cs = vec2(.11, .25), w = vec2(gLoc.z, gLoc.y);
    vec2 ci = floor(w / cs), cf = fract(w / cs) * cs - vec2(.055, .2);
    float hs = hash31(vec3(ci, rack));
    float bl = hash31(vec3(ci, rack + floor(u_beatCount * 2. + u_beat * 2.) * 3.1));
    float on = step(.25, hs) * step(.25 + .35 * (1. - wHat * .5), bl) * step(.12, gLoc.y) * step(gLoc.y, RH - .1);
    float rad = .02, e = min(1., rad / fp); e *= e;
    float dd = length(cf);
    float led = (1. - smoothstep(max(rad, fp * .7) - fp * .5, max(rad, fp * .7) + fp * .5, dd)) * e + .2 * exp(-dd / (fp * 2.5)) * e;
    vec3 lc = hs < .7 ? C1 : hs < .9 ? C2 : C3;
    float fl = step(.8, hash11(rack + mod(u_beatCount, 64.) * 1.7)) * wSnr;
    col += lc * led * on * (1. + 1. * wKick * wBp) + C1 * fl * .12;
  }
  return col;
}
vec3 wEdgeCol(float id){ return id < 1.5 ? C3 * .3 : id < 2.5 ? C2 * .6 : C3 * .5; }
vec3 wSky(vec3 rd){ return vec3(0.); }
vec3 wFx(vec3 ro, vec3 rd, float tmax){ return vec3(0.); }
`);

// ----------------------------------------------------------------- FRACTAL TEMPLE (Menger sponge interior)
add('W:FRACTAL TEMPLE', 'psy', .6, { psy: 1.4, techno: .6, peak: .8 }, [.6, .5, .5, .9, .5, .5, .6, .3], `
#define W_SEG 6.
#define W_FAR 50.
#define W_FOG .05
#define W_STEPS 90
#define W_BANK 0.
float SC, TW;
void wSetup(){ SC = 2.7 + .7 * wS(10.); TW = (wSd(11.) - .5) * .8; wRollX = .3 * sin(u_time * .05); }
vec3 wPath(float z){ return vec3(.35 * SC / 3. * wsin(z, 5., 0.), .35 * SC / 3. * wsin(z, 7., 1.), z); }
float wMap(vec3 p){
  p.xy = rot(TW * wsin(p.z, 2., 0.)) * p.xy;
  vec3 q = p / SC;
  float d = -1e5, s = 1., lv = 0.;
  for(int m = WZERO; m < 4; m++){
    vec3 a = mod(q * s, 2.) - 1.;
    s *= 3.;
    vec3 r = abs(1. - 3. * abs(a));
    float cc = (min(max(r.x, r.y), min(max(r.y, r.z), max(r.z, r.x))) - 1.) / s;
    if(cc > d){ d = cc; lv = float(m); }
  }
  gId = 1. + lv; gLoc = q;
  return d * SC * .9;
}
vec3 lvc(float id){ return id < 1.5 ? C1 : id < 2.5 ? C2 : id < 3.5 ? C3 : C1; }
vec3 wSurf(vec3 p, vec3 n, vec3 rd, float t, float id, float fp){
  vec3 col = lvc(id) * (.006 + .006 * (4. - id));
  if(id > 3.5) col += C3 * (.02 + .35 * wKick * wBp);
  float wv = exp(-abs(fract((p.z - wRo.z) / 18. - u_beat) - .5) * 16.) * (.2 + clamp(u_bass, 0., 1.));
  return col * (1. + 2. * wv);
}
vec3 wEdgeCol(float id){ return lvc(id) * (id < 1.5 ? .9 : id < 2.5 ? .6 : id < 3.5 ? .4 : .22) * (1. + .3 * wAcid * sin(u_time * 2. + id)); }
vec3 wSky(vec3 rd){ return vec3(0.); }
vec3 wFx(vec3 ro, vec3 rd, float tmax){ return wDust(ro, rd, tmax, 1.3, .2, .012, vec3(0.), 1.) * (.3 + .9 * wHat); }
`);

// ----------------------------------------------------------------- MANDALA TUNNEL
add('W:MANDALA TUNNEL', 'psy', .6, { psy: 1.5, techno: .2, peak: .9 }, [.6, .65, .15, .7, .4, .5, .3, .6], `
#define W_SEG 3.
#define W_FAR 42.
#define W_FOG .055
#define W_STEPK .95
#define W_CREASE .6
float MN;
void wSetup(){ MN = floor(5. + 5.99 * wSd(10.)); wRollX = .15 * sin(u_time * .1); }
vec3 wPath(float z){ return vec3(1.1 * wsin(z, 3., 0.), .8 * wsin(z, 4., 1.), z); }
float mand(vec2 q, float N, float h, float k){
  float r = length(q), a = atan(q.y, q.x);
  float sa = TAU / N, fa = mod(a, sa) - sa * .5;
  vec2 f = r * vec2(cos(fa), sin(fa));
  float R1 = 2. + 1.4 * h, w = .03;
  float d = abs(r - R1) - w;
  d = min(d, abs(r - R1 * (1.3 + .2 * k)) - w * .8);
  d = min(d, abs(length(f - vec2(R1 * (.8 + .1 * h), 0.)) - R1 * (.3 + .18 * k)) - w);
  float Rg = R1 * (.52 + .1 * h);
  d = min(d, max(abs(f.x - Rg) - w, abs(f.y) - Rg * tan(sa * .5)));
  d = min(d, max(abs(f.y) - w * .7, abs(f.x - R1 * 1.15) - R1 * .4));
  return max(d, 1.1 - r);
}
float wMap(vec3 p){
  vec3 c = wPath(p.z);
  float ci = wcell(p.z, W_SEG), lz = mod(p.z, W_SEG) - W_SEG * .5;
  vec3 h = hash33(vec3(ci, wSeedI(), 1.));
  float N = MN + floor(h.x * 2.) * 2.;
  float dir = mod(ci, 2.) * 2. - 1.;
  float bt = mod(u_beatCount, 2. * N) + 1. - exp(-u_beat * 6.);
  vec2 q = rot(dir * bt * PI / N + ci) * (p.xy - c.xy);
  float d = max(mand(q, N, h.y, h.z), abs(lz) - .035);
  gId = 1. + mod(ci, 3.); gLoc = vec3(q, lz); gPar = vec4(h, ci);
  float r = length(q);
  return min(d, max(W_SEG * .5 - abs(lz), max(r - 5.6, 1.05 - r)) + .03);
}
vec3 mc(float id){ return id < 1.5 ? C1 : id < 2.5 ? C2 : C3; }
vec3 wSurf(vec3 p, vec3 n, vec3 rd, float t, float id, float fp){
  float ahead = mod(gPar.w - mod(u_beatCount, 256.) + 256., 256.);
  float flash = exp(-abs(ahead - 4.) * 1.5) * (.3 + wKick * wBp);
  float ndv = abs(dot(n, rd));
  return mc(id) * (.1 + .7 * flash + .12 * wAcid) * smoothstep(.05, .5, ndv);
}
vec3 wEdgeCol(float id){ return mc(id) * .75; }
vec3 wSky(vec3 rd){ return wStars(rd, .06, 50.) * .6 + C1 * .04 * exp(-acos(clamp(dot(rd, wFw), -1., 1.)) * 4.); }
vec3 wFx(vec3 ro, vec3 rd, float tmax){ return wDust(ro, rd, tmax, 2.2, .2, .02, vec3(0.), 1.) * (.3 + .9 * wHat); }
`);

// ----------------------------------------------------------------- WORMHOLE
add('W:WORMHOLE', 'graphic', .9, { psy: .8, techno: .5, peak: 1.6 }, [.9, .6, .3, .6, .5, .5, .4, .4], `
#define W_SEG 4.
#define W_FAR 70.
#define W_FOG .028
#define W_STEPK .7
#define W_LOOK 3.
#define W_BANK 2.
#define W_CREASE 0.
float WR, NL;
void wSetup(){ WR = 2.2 + .5 * wS(10.); NL = floor(14. + 16. * wS(12.)); wRollX = u_time * .12 * (wSd(11.) < .5 ? 1. : -1.) + .6 * u_drop; }
vec3 wPath(float z){ return vec3(6. * wsin(z, 5., 0.) + 2.5 * wsin(z, 11., 1.), 4. * wsin(z, 7., 2.) + 1.5 * wsin(z, 13., .5), z); }
float wMap(vec3 p){
  vec3 c = wPath(p.z); vec2 q = p.xy - c.xy;
  float R = WR * (1. + .25 * wsin(p.z, 19., 0.) + .1 * wKick * wBp);
  gId = 1.; gLoc = vec3(atan(q.y, q.x), length(q), R);
  return (R - length(q)) * .7;
}
vec3 wSurf(vec3 p, vec3 n, vec3 rd, float t, float id, float fp){
  float R = gLoc.z;
  float u = gLoc.x * R + p.z * .35 * sign(wRollX + 1e-3);
  float l1 = wGrid(u, TAU * R / NL, fp, 1.1);
  float l2 = wGrid(p.z, W_SEG * .5, fp, 1.1);
  float k = fract((p.z - wZ) / 16. + u_beat * .25);
  float band = exp(-abs(k - .5) * 30.) * (.4 + wKick);
  vec3 cc = mix(C1, C2, .5 + .5 * wsin(p.z, 29., 0.));
  return vec3(.003) + cc * (l1 * .45 + l2 * .25) + C3 * band * .5 * (l1 + .15);
}
vec3 wEdgeCol(float id){ return C1 * .9; }
vec3 wSky(vec3 rd){ return vec3(0.); }
vec3 wFx(vec3 ro, vec3 rd, float tmax){ return wDust(ro, rd, tmax, 1.5, .2, .015, vec3(0.), 1.) * (.4 + 1. * wHat); }
`);

// ----------------------------------------------------------------- ASTEROID FIELD
add('W:ASTEROID FIELD', 'graphic', .85, { psy: .5, techno: .6, peak: 1.5 }, [.85, .5, .6, .7, .6, .3, .6, .3], `
#define W_SEG 4.
#define W_FAR 72.
#define W_FOG .028
#define W_STEPK .9
#define W_STEPS 72
float AD, AS, AST;
void wSetup(){ AD = .18 + .2 * wS(10.); AS = .9 + .4 * wS(11.); AST = wSd(12.); }
vec3 wPath(float z){ return vec3(6. * wsin(z, 3., 0.) + 3. * wsin(z, 7., 1.), 3. * wsin(z, 4., 2.), z); }
float wMap(vec3 p){
  const float CS = 8.;
  vec3 cid = floor(p / CS), lp = p - (cid + .5) * CS;
  vec3 h = hash33(vec3(cid.xy, mod(cid.z, 128.)) + wSeedI() * 7.);
  float d = CS * .5 - max(abs(lp.x), max(abs(lp.y), abs(lp.z))) + .5; gId = 0.;
  vec3 cc = (cid + .5) * CS + (h - .5) * 2.;
  if(h.z < AD && length(cc.xy - wPath(cc.z).xy) > 4.5){
    vec3 q = lp - (h - .5) * 2.;
    q.xz = rot(h.x * 6.28 + u_time * (.1 + .3 * h.y)) * q.xz; q.xy = rot(h.y * 6.28) * q.xy;
    float r = min((.7 + 1.3 * h.x) * AS, 1.9);
    vec3 sq = q / vec3(1., .65 + .35 * h.y, .8 + .2 * h.z);
    float dr = max(sdOcta(sq, r * 1.25), sdBox(sq, vec3(r * .74))) * .65;
    dr = max(dr, dot(q, normalize(h - .45)) - r * .5);
    if(dr < d){ d = dr; gId = 1.; gLoc = q; gPar = vec4(r, h); }
  }
  return d;
}
vec3 wSurf(vec3 p, vec3 n, vec3 rd, float t, float id, float fp){
  vec3 col = C2 * .015;
  if(AST < .5) col += C2 * wGrid(gLoc.y, .28, fp, 1.) * .2;
  float fl = step(.75, hash11(gPar.y * 31. + mod(u_beatCount, 64.))) * wSnr;
  return col + C1 * fl * .3;
}
vec3 wEdgeCol(float id){ return id < .5 ? vec3(0.) : mix(C1, vec3(1.), .1) * (1. + .5 * wKick * wBp); }
vec3 wSky(vec3 rd){
  vec3 col = wStars(rd, .14, 60.);
  vec3 pd = normalize(vec3(.8, .25, 1.)); float ang = acos(clamp(dot(rd, pd), -1., 1.)), PR = .32;
  float inside = 1. - smoothstep(-wPix, wPix, ang - PR);
  col *= 1. - inside;
  vec3 lq = rd - pd * dot(rd, pd);
  col += C3 * inside * (.02 + .15 * wGrid(dot(lq, vec3(0., 1., 0.)), .05, wPix, 1.));
  col += C3 * (wCore(abs(ang - PR), wPix, 1.8) + .3 * exp(-abs(ang - PR) / (wPix * 5.))) * .8;
  return col;
}
vec3 wFx(vec3 ro, vec3 rd, float tmax){ return wDust(ro, rd, tmax, 2.5, .35, .03, vec3(0.), .5) * (.4 + .8 * wHat); }
`);

// ----------------------------------------------------------------- MONOLITHS OVER THE OCEAN
add('W:MONOLITH OCEAN', 'graphic', .45, { psy: .8, techno: 1.0, peak: .6 }, [.45, .45, .3, .3, .5, .3, .6, .3], `
#define W_SEG 4.
#define W_FAR 110.
#define W_FOG .02
#define W_STEPK .8
float MH;
void wSetup(){ MH = .7 + .5 * wS(10.); }
vec3 wPath(float z){ return vec3(3. * wsin(z, 2., 0.), 2.3 + .4 * wsin(z, 6., 1.), z); }
float ocean(vec3 p){ return .22 * sin(p.x * .35 + u_time * .9 + 1.5 * wsin(p.z, 37., 0.)) + .16 * wsin(p.z, 90., p.x * .2 - u_time * 1.3) + .08 * clamp(u_bass, 0., 1.5) * wsin(p.z, 160., u_time * 2.); }
float wMap(vec3 p){
  float oh = ocean(p);
  float d = (p.y - oh) * .8; gId = 1.; gLoc = vec3(oh, 0., 0.);
  const float CS = 16.;
  vec2 cid = floor(p.xz / CS), lp = p.xz - (cid + .5) * CS;
  vec3 h = hash33(vec3(cid.x, mod(cid.y, 64.), wSeedI()));
  d = min(d, CS * .5 - max(abs(lp.x), abs(lp.y)) + .4);
  float px = (cid.x + .5) * CS + (h.y - .5) * 6.;
  if(h.x < .6 && abs(px - wPath((cid.y + .5) * CS).x) > 5.){
    vec3 bs = vec3(.45, 2.2 + 1.6 * h.y, 1.) * MH;
    vec3 q = vec3(lp.x - (h.y - .5) * 6., p.y - bs.y - .8 - .3 * sin(u_time * .5 + h.x * 9.), lp.y - (h.z - .5) * 6.);
    q.xz = rot(h.x * 6.28 + u_time * .05) * q.xz;
    float dm = sdBox(q, bs);
    if(dm < d){ d = dm; gId = 2.; gLoc = q; gPar = vec4(bs, h.x); }
  }
  return d;
}
vec3 wSurf(vec3 p, vec3 n, vec3 rd, float t, float id, float fp){
  if(id < 1.5){
    float l = max(wGrid(p.x, 1.2, fp, 1.), wGrid(p.z, 1., fp, 1.));
    return vec3(.002) + C3 * l * (.12 + .4 * smoothstep(-.15, .35, gLoc.x));
  }
  vec3 col = C1 * .05;
  float scan = exp(-abs(gLoc.y / gPar.y - (fract(u_beat) * 2. - 1.)) * 20.) * (.15 + wKick);
  col += C1 * scan * .4;
  if(abs(n.y) < .5) col += C2 * wGlow(abs(abs(n.x) > .5 ? gLoc.z : gLoc.x), fp, 1.2) * .25 * (.4 + wSnr);
  return col;
}
vec3 wEdgeCol(float id){ return id < 1.5 ? C3 * .5 : mix(C1, vec3(1.), .1); }
vec3 wSky(vec3 rd){
  vec3 col = wStars(rd, .14, 70.) * smoothstep(.0, .15, rd.y) + C3 * .04 * exp(-abs(rd.y) * 25.);
  vec3 md = normalize(vec3(-.5, .3, 1.)); float ang = acos(clamp(dot(rd, md), -1., 1.)), MR = .09;
  col *= smoothstep(-wPix, wPix, ang - MR);
  col += C2 * (wCore(abs(ang - MR), wPix, 1.6) + .3 * exp(-abs(ang - MR) / (wPix * 6.))) * (.6 + .4 * wKick * wBp);
  return col;
}
vec3 wFx(vec3 ro, vec3 rd, float tmax){ return vec3(0.); }
`);

// ----------------------------------------------------------------- STAIRCASE OF LIGHT
add('W:LIGHT STAIRS', 'graphic', .5, { psy: .9, techno: .8, peak: .9 }, [.5, .6, .2, .3, .6, .3, .3, .1], `
#define W_SEG 2.
#define W_FAR 70.
#define W_FOG .03
#define W_DRIFT 0.
#define W_LOOK 4.
float RS, SW;
void wSetup(){ RS = .55 + .35 * wS(10.); SW = 1.3 + .8 * wS(11.); }
vec3 wPath(float z){ return vec3(.6 * wsin(z, 3., 0.), z / W_SEG * RS + 1.5, z); }
float flight(vec3 p, float ox, float oy, float w, out float idx){
  vec3 q = vec3(p.x - ox, p.y - oy, p.z);
  float s = floor(q.z / W_SEG);
  float i0 = s, i1 = s + 1.;
  float d0 = sdBox(vec3(q.x, q.y - i0 * RS + .06, q.z - (i0 + .5) * W_SEG), vec3(w, .06, W_SEG * .5 - .05));
  float d1 = sdBox(vec3(q.x, q.y - i1 * RS + .06, q.z - (i1 + .5) * W_SEG), vec3(w, .06, W_SEG * .5 - .05));
  idx = mod(d0 < d1 ? i0 : i1, 256.);
  return min(d0, d1);
}
float wMap(vec3 p){
  float ix;
  float d = flight(p, 0., 0., SW, ix) * .8; gId = 1.; gLoc = vec3(ix, 0., 0.);
  float sx = sign(p.x);
  float ds = flight(vec3(abs(p.x), p.y, p.z), 7. + SW, sx > 0. ? -3.5 : 2.5, SW * .8, ix) * .8;
  if(ds < d){ d = ds; gId = 2. + step(0., sx); gLoc = vec3(ix, 0., 0.); }
  return d;
}
vec3 wSurf(vec3 p, vec3 n, vec3 rd, float t, float id, float fp){
  float ch = step(mod(gLoc.x - 2. * u_beatCount + 512., 8.), .5);
  vec3 cc = id < 1.5 ? C1 : id < 2.5 ? C2 : C3;
  vec3 col = cc * (.03 + ch * (.25 + .8 * wKick * wBp) * step(.5, n.y));
  return col;
}
vec3 wEdgeCol(float id){ return (id < 1.5 ? C1 : id < 2.5 ? C2 * .7 : C3 * .7) * (1. + .4 * wKick * wBp); }
vec3 wSky(vec3 rd){
  vec3 col = wStars(rd, .12, 60.);
  vec3 pd = normalize(vec3(0., .55, 1.)); float ang = acos(clamp(dot(rd, pd), -1., 1.)), PR = .16;
  col += C1 * (wCore(abs(ang - PR), wPix, 2.) + .35 * exp(-abs(ang - PR) / (wPix * 8.))) * (.5 + .8 * wKick * wBp);
  col += C2 * (wCore(abs(ang - PR * 1.35), wPix, 1.) + .2 * exp(-abs(ang - PR * 1.35) / (wPix * 5.))) * .4;
  return col;
}
vec3 wFx(vec3 ro, vec3 rd, float tmax){ return vec3(0.); }
`);

// ----------------------------------------------------------------- WORLD MIX: generative grammar
// path type (per generator) x side-object family x sky x render style, all chosen from the seed.
const MIXCORE = MUSH + `
#define W_SEG 6.
#if MXP == 2
#define W_FAR 62.
#define W_FOG .035
#define W_STEPS 72
#else
#define W_FAR 78.
#define W_FOG .03
#endif
#define W_STEPK .9
#define W_LOOK 6.
float FAM, SKY, STY, RW, MS, MD, PA, SHP, ARCH;
float wSx(float k){ return hash11(floor(u_seed * 24.) * 1.91 + k * 5.37 + .2); }
void wSetup(){
  FAM = floor(wSx(20.) * 7.); SKY = floor(wSx(21.) * 4.); STY = floor(wSx(22.) * 3.); ARCH = step(.5, wSx(23.));
  RW = 1.5 + .8 * wS(23.); MS = .8 + .45 * wS(24.); MD = .5 + .45 * wS(25.); PA = 2. + 6. * wS(26.); SHP = wS(27.);
#if MXP == 2
  wRollX = .25 * sin(u_time * .06);
#endif
}
vec3 wPath(float z){
#if MXP == 2
  return vec3(PA * wsin(z, 3., 0.) + 2. * wsin(z, 7., 1.), 2.5 * wsin(z, 4., 2.), z);
#else
  return vec3(PA * wsin(z, 3., 0.) + PA * .4 * wsin(z, 8., 1.3), 1.3, z);
#endif
}
// family object, base at origin, y up; part 0/1; local coords out
float famObj(vec3 q, vec3 h, out float part, out vec3 lc){
  part = 0.; lc = q;
  if(FAM < .5){ vec4 pr; return mushroom(q, h, MS, SHP, part, lc, pr); }
  if(FAM < 1.5){
    float L1 = 1.2 * MS * (.7 + .6 * h.y);
    vec3 a = q; a.xy = rot((h.x - .5) * .5) * a.xy;
    float d1 = sdCrystal(a - vec3(0., L1, 0.), 6., .38 * MS, L1, .55 * MS);
    vec3 b = q - vec3(.7, 0., .3) * MS; b.xy = rot(-.45 - h.z * .4) * b.xy;
    float d2 = sdCrystal(b - vec3(0., L1 * .6, 0.), 5., .26 * MS, L1 * .6, .38 * MS);
    part = step(d2, d1); lc = part > .5 ? b : a; return min(d1, d2);
  }
  if(FAM < 2.5){ float H = 2.1 * MS * (.7 + .6 * h.y); lc = q - vec3(0., H, 0.); return sdBox(lc, vec3(.35 * MS, H, .9 * MS)); }
  if(FAM < 3.5){
    float H = (2.6 + 2.6 * h.y) * MS;
    float dp = sdCylY(q - vec3(0., H * .5, 0.), .32 * MS, H * .5);
    vec3 rq = q; rq.y = mod(q.y, .9 * MS) - .45 * MS;
    float dr = max(sdTorus(rq, vec2(.55 * MS, .05 * MS)), q.y - H + .2);
    part = step(dr, dp); return min(dp, dr);
  }
  if(FAM < 4.5){
    float H = (3. + 2.5 * h.y) * MS, rb = 1.3 * MS;
    float dc = max(length(q.xz) - rb * (1. - q.y / H), max(-q.y, q.y - H)) * .8;
    vec3 rq = q; rq.y = mod(q.y, H / 4.) - H / 8.;
    float dr = max(sdTorus(rq, vec2(rb * (1. - q.y / H) + .15, .04)), max(-q.y, q.y - H * .9));
    part = step(dr, dc); return min(dc, dr);
  }
  if(FAM < 5.5){ float S = 3.2 * MS * (.7 + .5 * h.y); lc = q / S; return sdPyr(q / S, .8 + .4 * h.z) * S; }
  vec3 eq = q - vec3(0., 1.1 * MS, 0.); lc = eq;
  return sdEll(eq, vec3(1.4, 1.1, 1.3) * MS * (.7 + .4 * h.y));
}
float wMap(vec3 p){
  vec3 c = wPath(p.z);
  float xr = p.x - c.x, ax = abs(xr);
  float d = 1e5; gId = 0.; gLoc = vec3(xr, 0., 0.);
  float pt; vec3 lc;
#if MXP == 2
  { const float CS = 12.;
    vec3 cid = floor(vec3(p.xy, p.z) / vec3(CS, CS, 6.)), lp = p - (cid + .5) * vec3(CS, CS, 6.);
    vec3 h = hash33(vec3(cid.xy, mod(cid.z, 256.)) + floor(u_seed * 24.) * 3.);
    d = min(CS * .5 - max(abs(lp.x), abs(lp.y)), 3. - abs(lp.z)) + .3;
    vec3 cc = (cid + .5) * vec3(CS, CS, 6.);
    if(h.z < MD * .35 && length(cc.xy - wPath(cc.z).xy) > 4.){
      vec3 q = lp - vec3((h.x - .5) * 1.5, -3., 0.);
      q.xz = rot(h.x * 6.28 + u_time * .1) * q.xz;
      float dm = famObj(q, h, pt, lc);
      if(dm < d){ d = dm; gId = 2. + pt; gLoc = lc; gPar = vec4(h, 0.); }
    }
  }
#else
  d = p.y * .9; gId = 1.;
#if MXP == 1
  { float TR = RW + 8.; float dv = TR - length(vec2(xr, p.y + 1.));
    if(dv < d){ d = dv; gId = 4.; gLoc = vec3(atan(p.y + 1., xr), 0., 0.); } }
#endif
  float side = xr < 0. ? -1. : 1.;
  { float zz = p.z + (side > 0. ? W_SEG * .5 : 0.);
    vec3 h = hash33(vec3(wcell(zz, W_SEG), side, floor(u_seed * 24.)));
    float ox = RW + 1.8 + h.y * 2.8;
    vec3 q = vec3(ax - ox, p.y, mod(zz, W_SEG) - W_SEG * .5 - (h.z - .5) * .8);
    if(h.x < MD && sdBox(q - vec3(0., 3.4, 0.), vec3(2.9, 3.8, 2.4)) < d){
      float dm = famObj(q, hash33(h * 91.7), pt, lc);
      if(dm < d){ d = dm; gId = 2. + pt; gLoc = lc; gPar = vec4(hash33(h * 91.7), 0.); }
    }
  }
#if MXP == 0
  if(ax > RW + 6.){ const float sc = 2.6, sg = W_SEG * 2.;
    float zz = p.z + (side > 0. ? sg * .5 : 0.);
    vec3 h = hash33(vec3(wcell(zz, sg), side + 5., floor(u_seed * 24.)));
    float ox = RW + 12. + h.y * 9.;
    vec3 q = vec3(ax - ox, p.y, mod(zz, sg) - sg * .5) / sc;
    if(h.x < MD + .15 && sdBox(q - vec3(0., 3.4, 0.), vec3(2.9, 3.8, 2.4)) * sc < d){
      float dm = famObj(q, hash33(h * 91.7), pt, lc) * sc;
      if(dm < d){ d = dm; gId = 2. + pt; gLoc = lc; gPar = vec4(hash33(h * 91.7), 0.); }
    }
  }
#endif
  if(ARCH > .5){
    float lz = mod(p.z, W_SEG * 2.) - W_SEG;
    float da = length(vec2(length(vec2(xr, p.y)) - RW - 2.2, lz)) - .09;
    if(da < d){ d = da; gId = 5.; }
  }
#endif
  return d;
}
vec3 wSurf(vec3 p, vec3 n, vec3 rd, float t, float id, float fp){
  if(id < 1.5){
    float ax = abs(gLoc.x);
    vec3 col = ax < RW ? C2 * .02 : vec3(.002);
    col += C2 * wGlow(abs(ax - RW), fp, 2.) * .85;
    float dl = W_SEG * .5, g = fract(p.z / dl) - .25; g -= floor(g + .5);
    col += C1 * wGlow(ax, fp, 1.6) * mix(clamp((.2 - abs(g)) * dl / fp + .5, 0., 1.), .4, smoothstep(.1, .4, fp / dl)) * (.6 + .8 * wKick * wBp);
    float wave = exp(-abs(fract((p.z - wRo.z) / 24. - u_beat) - .5) * 14.) * (.3 + clamp(u_bass, 0., 1.));
    float l = STY < .5 ? max(wGrid(gLoc.x, 1.5, fp, 1.), wGrid(p.z, W_SEG * .25, fp, 1.)) : STY < 1.5 ? wGrid(length(vec2(gLoc.x, mod(p.z, 12.) - 6.)), .6, fp, 1.) : 0.;
    return col + C3 * l * smoothstep(RW + .3, RW + 1.3, ax) * (.18 + .4 * wave);
  }
  if(id > 3.5) return vec3(.003) + C3 * max(wGrid(gLoc.x * (RW + 8.), 1.6, fp, 1.), wGrid(p.z, W_SEG * .5, fp, 1.)) * .2;
  vec3 cc = id < 2.5 ? C1 : C2;
  if(gPar.x > .8) cc = C3;
  float pulse = wKick * wBp;
  vec3 q = gLoc;
  if(STY < .5) return cc * (.02 + max(max(wGrid(q.x, .45, fp, 1.), wGrid(q.y, .45, fp, 1.)), wGrid(q.z, .45, fp, 1.)) * (.3 + .4 * pulse));
  if(STY < 1.5) return cc * (.025 + wGrid(q.y, .22, fp, 1.) * (.3 + .4 * pulse));
  return cc * (.08 + .14 * pulse + .2 * wAcid * (.5 + .5 * sin(q.y * 3. - u_time * 3.)));
}
vec3 wEdgeCol(float id){ return id < .5 ? vec3(0.) : id < 1.5 ? C3 * .45 : id < 2.5 ? C1 * (1. + .5 * wKick * wBp) : id < 3.5 ? C2 : id < 4.5 ? C3 * .4 : C1 * (.5 + 1.2 * wKick * wBp); }
vec3 wSky(vec3 rd){
  vec3 col = wStars(rd, SKY < .5 ? .16 : .08, 65.);
#if MXP != 2
  col *= smoothstep(-.02, .12, rd.y);
#endif
  if(SKY > .5 && SKY < 1.5){   // ringed planet
    vec3 pd = normalize(vec3(-.6, .35, 1.)); float ang = acos(clamp(dot(rd, pd), -1., 1.)), PR = .22;
    float ins = 1. - smoothstep(-wPix, wPix, ang - PR);
    col *= 1. - ins;
    col += C2 * (ins * .03 + wCore(abs(ang - PR), wPix, 1.6) * .8 + .25 * exp(-abs(ang - PR) / (wPix * 5.)));
    vec3 ax = normalize(vec3(.25, 1., -.3)), lq = rd - pd;
    float rr = length(lq - ax * dot(lq, ax)) / PR, el = abs(dot(lq, ax)) / PR;
    float ring = wGrid(rr, .12, wPix / PR, 1.) * step(1.25, rr) * step(rr, 2.1) * (1. - smoothstep(.0, .06, el)) * (1. - ins * step(0., dot(lq, ax)));
    col += C3 * ring * .5;
  } else if(SKY > 1.5 && SKY < 2.5 && rd.y > 0.){   // grid ceiling
    float tp = 22. / rd.y; vec2 g = wRo.xz + rd.xz * tp;
    float fp = tp * wPix / max(rd.y, .15);
    col += C3 * max(wGrid(g.x, 4., fp, 1.), wGrid(g.y, W_SEG, fp, 1.)) * .25 * exp(-tp * .012);
  } else if(SKY > 2.5){            // aurora lines
    float az = atan(rd.x, rd.z);
    for(int k = 0; k < 4; k++){
      float fk = float(k), y = .18 + .05 * fk + .04 * sin(az * (3. + fk) + u_time * (.2 + .05 * fk) + fk * 2.) + .02 * sin(az * 11. - u_time * .4);
      float dd = abs(rd.y - y);
      col += mix(C1, C3, fk / 3.) * (wCore(dd, wPix, 1.2) + .3 * exp(-dd / (wPix * 6.))) * .5 * (.6 + .5 * wAcid);
    }
  }
  return col;
}
vec3 wFx(vec3 ro, vec3 rd, float tmax){ return wDust(ro, rd, tmax, 2., .25, .022, vec3(0., -u_time * .2, 0.), 1.) * (.35 + .8 * wHat); }
`;
add('W:MIX ROAD', 'psy', .6, { psy: 1.2, techno: .5, peak: .9 }, [.6, .5, .3, .6, .5, .5, .45, .6], '#define MXP 0\n' + MIXCORE);
add('W:MIX TUNNEL', 'graphic', .7, { psy: .7, techno: 1.1, peak: 1.0 }, [.7, .45, .45, .6, .6, .4, .55, .4], '#define MXP 1\n' + MIXCORE);
add('W:MIX VOID', 'psy', .65, { psy: 1.1, techno: .5, peak: 1.2 }, [.65, .5, .3, .6, .5, .5, .45, .5], '#define MXP 2\n' + MIXCORE);

// ======================================================================= REGISTER
// world generators: rare journey moments. Low prim weight, never secondary (sec 0), cost 3 (never layered with another heavy one).
const PROGS = W.map(w => ({
  name: w.name, style: w.style, energy: w.energy, cost: 3, prim: .12, sec: 0, world: true, orient: true,
  xf: [10, 0, 0, 0, 0, 0, 0], fb: .14, zoom: 1.003, flv: w.flv, aff: w.aff,
  src: (A.WORLD_DEBUG || '') + WH + w.src + WT
}));
const have = new Set(A.GENS.map(g => g.name));
PROGS.forEach(g => {
  if(have.has(g.name)) return;
  A.GENS.push(g);
  if(A.SMART && A.SMART.GEN) A.SMART.GEN[g.name] = g.aff;
});
A.WORLDS = PROGS.map(g => g.name);
})();
