// aeiou visualizer - generator expansion XIII: 3D FLIGHTS & SPACES (names prefixed F3_)
// Flying through neon spaces: a grid city, a beam lattice, a hyperspace warp, wireframe polyhedra, a wireframe landscape,
// a polygon corridor of gates, portals into other worlds, a helix, a voxel cave and a rotating tesseract.
// Strong camera motion on the music clock (u_mtime). Each entry is a FAMILY: u_gene picks discrete variants (camera mode,
// structure, line style ...); u_seed is not needed. Fast per-beat changes only while u_hype is high. Neon on black, depth fog,
// colour only via pal(), anti-aliased lines (world-space pixel size = depth * px / focal length).
window.AEIOU = window.AEIOU || {};

(function(){
const NEW = [
// ------------------------------------------------------------------ F3_GRIDCITY: flying through a neon grid city (2D DDA over building lots); genome = altitude, windows, density, equalizer heights
{ name: 'F3_GRIDCITY', style: 'graphic', energy: .6, cost: 2, prim: 1.0, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .2, zoom: 1.0, orient: true,
  flv: [.6, 1.3, 1], aff: [.6, .5, .4, .6, .5, .3, .5, .1], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float bH(vec2 c, float dens, float eq){
  if(mod(c.x, 4.) < .5 || mod(c.y, 7.) < .5) return 0.;            // avenues every 4 columns, cross streets every 7 rows
  if(hash21(c + 17.3 * floor(u_gene * 9.)) > dens) return 0.;
  float h = .3 + 2.4 * pow(hash21(c * 1.37 + 5.1), 2.5);
  if(eq > .5) h *= .5 + .75 * fftAt(.04 + .4 * hash21(c + 3.3));   // equalizer city: towers follow the spectrum
  return h;
}
vec3 gen(vec2 p){
  float px = length(fwidth(p)), t = u_mtime;
  float alt = floor(hS(1.) * 3.), win = floor(hS(2.) * 3.), eq = step(.6, hS(3.)), dens = .6 + .3 * hS(4.), c0 = hS(5.);
  float z = t * 2.;
  vec3 ro, ta;
  if(alt < .5){ ro = vec3(.5 + .1 * sin(t * .23), .3 + .12 * sin(t * .17), z); ta = ro + vec3(.3 * sin(t * .11), .12, 1.); }      // street level
  else if(alt < 1.5){ ro = vec3(.5 + .12 * sin(t * .19), 1.5 + .4 * sin(t * .13), z); ta = ro + vec3(.4 * sin(t * .09), -.25, 1.); } // between the towers
  else { ro = vec3(2. + 4. * sin(t * .04), 4.6 + .4 * sin(t * .1), z); ta = ro + vec3(.6 * sin(t * .07), -1.3, 1.); }               // high flyover
  const float FL = 1.1;
  vec3 fw = normalize(ta - ro), rt = normalize(cross(vec3(0., 1., 0.), fw)), up = cross(fw, rt);
  vec2 q2 = rot(.1 * sin(t * .21)) * p;
  vec3 rd = normalize(fw * FL + rt * q2.x + up * q2.y) + 1e-5;
  vec2 cell = floor(ro.xz), st = sign(rd.xz), dt = abs(1. / rd.xz);
  vec2 tm = (cell + max(st, 0.) - ro.xz) / rd.xz;
  float th = -1., hb = 0.; vec2 hc = vec2(0.); vec3 hn = vec3(0.);
  for(int i = 0; i < 48; i++){
    float h = bH(cell, dens, eq);
    if(h > 0.){
      vec3 mn = vec3(cell.x + .13, 0., cell.y + .13), mx = vec3(cell.x + .87, h, cell.y + .87);
      vec3 t0 = (mn - ro) / rd, t1 = (mx - ro) / rd, tn = min(t0, t1), tf = max(t0, t1);
      float tN = max(max(tn.x, tn.y), tn.z), tF = min(min(tf.x, tf.y), tf.z);
      if(tN < tF && tN > 0.){ th = tN; hb = h; hc = cell; hn = step(tn.yzx, tn) * step(tn.zxy, tn); break; }
    }
    float tx = min(tm.x, tm.y);
    if(tx > 45. || (rd.y > 0. && ro.y + rd.y * tx > 3.5)) break;
    if(tm.x < tm.y){ tm.x += dt.x; cell.x += st.x; } else { tm.y += dt.y; cell.y += st.y; }
  }
  vec3 col = vec3(0.), cB = pal(c0 + .5);
  if(th > 0.){
    vec3 hp = ro + rd * th;
    vec3 q = hp - vec3(hc.x + .5, hb * .5, hc.y + .5);
    vec3 d3 = vec3(.37, hb * .5, .37) - abs(q) + hn * 9.;
    float ed = min(d3.x, min(d3.y, d3.z));
    float pw = th * px / FL, fog = exp(-th * .06);
    vec3 c = pal(c0 + hash21(hc) * .3 + hp.y * .06);
    float lw = .007 + .005 * u_kick;
    float edge = 1. - smoothstep(lw, lw + pw * 1.5, ed);
    float glow = exp(-ed / (.03 + pw)) * .22;
    float wl = 0.;
    if(hn.y < .5 && win > .5 && ed > .04){
      float u = dot(q.xz, hn.zx);
      vec2 wq = vec2(u * (win > 1.5 ? 5. : 9.) + 10., hp.y * 7.);
      vec2 wi = floor(wq), wf = fract(wq) - .5;
      float hw = hash21(wi * vec2(1.3, 7.1) + hc * 3.7 + hn.x * 11.);
      float k = u_hype > .45 ? floor(u_beatPos) : floor(u_beatPos / 16. + hw);    // groove: windows change slowly, staggered; peaks: every beat
      float lit = step(.55, hash21(vec2(hw * 91.7, k)));
      float wpw = pw * 7.;
      float shp = win < 1.5 ? max(abs(wf.x) * 1.4, abs(wf.y)) : abs(wf.y) * 1.6;
      wl = lit * (1. - smoothstep(.25, .25 + wpw * 1.5, shp)) * step(hp.y, hb - .08) * (1. - smoothstep(.15, .4, wpw));
    }
    col = c * (edge * 1.2 + glow) * (1. + .6 * u_kick) + cB * wl * (.5 + .9 * u_drop) + c * .012;
    if(hn.y > .5) col += c * (1. - smoothstep(lw, lw + pw * 1.5, abs(ed - .07))) * .6;   // roof parapet
    col *= fog;
  } else if(rd.y < 0.){
    float tg = -ro.y / rd.y; vec3 g = ro + rd * tg; float pw = tg * px / FL, fog = exp(-tg * .06);
    float ax = abs(mod(g.x + 1.5, 4.) - 2.), az = abs(mod(g.z + 3., 7.) - 3.5);
    float lw = .012;
    float l1 = (1. - smoothstep(lw, lw + pw * 1.5, ax)) * step(.45, fract(g.z * 1.5)) + (1. - smoothstep(lw, lw + pw * 1.5, az)) * step(.45, fract(g.x * 1.5));
    float l2 = 1. - smoothstep(lw * .6, lw * .6 + pw * 1.5, min(abs(ax - .63), abs(az - .63)));
    float pulse = exp(-abs(fract(g.z * .04 - u_beatPos * .25) - .5) * 30.);
    col = (cB * l1 * .55 + pal(c0) * l2 * .3) * fog * (1. + .8 * u_kick + pulse * (.5 + 1.5 * u_drop));
  }
  return col * (1. + .4 * u_drop);
}`},
// ------------------------------------------------------------------ F3_LATTICE: flying through an infinite neon beam lattice with data packets racing along the beams; genome = lattice kind, camera move, colour mapping
{ name: 'F3_LATTICE', style: 'graphic', energy: .7, cost: 2, prim: 1.0, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .2, zoom: 1.0, orient: true,
  flv: [.9, 1.2, 1.1], aff: [.7, .5, .4, .7, .6, .5, .5, .1], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float gTy = 0.;
float mapL(vec3 q){
  vec3 c = fract(q) - .5;
  float r = .013 + .009 * u_kick;
  if(gTy < .5) return min(length(c.xy), min(length(c.yz), length(c.xz))) - r;                            // cubic
  if(gTy < 1.5) return (mod(floor(q.z), 2.) < .5 ? length(c.yz) : length(c.xz)) - r * 1.4;               // woodpile crystal
  if(gTy < 2.5) return min(min(length(c.xy), min(length(c.yz), length(c.xz))) - r * .45, length(c) - .07 - .04 * u_bass);   // nodes + thin struts
  vec3 a = abs(c); return length(a - dot(a, vec3(.57735)) * vec3(.57735)) - r;                            // diagonal (diamond-like) web
}
vec3 gen(vec2 p){
  float t = u_mtime;
  gTy = floor(hS(1.) * 4.);
  float cm = floor(hS(2.) * 3.), cmap = step(.5, hS(3.)), c0 = hS(4.);
  float zc = t * 1.6;
  vec3 ro = vec3(gTy > 2.5 ? .5 : 0., 0., zc) + vec3(.06 * sin(t * .3), .06 * cos(t * .23), 0.);
  float per = u_hype > .45 ? 1. : 8.;
  float bq = u_beatPos / per, snap = floor(bq) + smoothstep(0., .3, fract(bq));
  float roll = cm < .5 ? t * .07 : cm < 1.5 ? snap * PI * .5 : .25 * sin(t * .1);
  vec3 rd = normalize(vec3(rot(roll) * p, 1.2));
  if(cm > 1.5){ rd.xz = rot(.55 * sin(t * .07)) * rd.xz; rd.yz = rot(.3 * sin(t * .05)) * rd.yz; }     // looking around while flying
  else rd.xz = rot(.15 * sin(t * .09)) * rd.xz;
  float tt = 0., d = 1.;
  for(int i = 0; i < 60; i++){ d = mapL(ro + rd * tt); if(d < .0015 * (1. + tt)) break; tt += d * .95; if(tt > 14.) break; }
  if(tt > 14.) return vec3(0.);
  vec3 hp = ro + rd * tt;
  vec2 e = vec2(.002, -.002);
  vec3 n = normalize(e.xyy * mapL(hp + e.xyy) + e.yyx * mapL(hp + e.yyx) + e.yxy * mapL(hp + e.yxy) + e.xxx * mapL(hp + e.xxx));
  vec3 c = hp - (fract(hp) - .5), a = abs(fract(hp) - .5);
  float ax = a.x > a.y && a.x > a.z ? 0. : a.y > a.z ? 1. : 2.;                // which beam direction we hit
  float along = ax < .5 ? hp.x : ax < 1.5 ? hp.y : hp.z;
  vec2 bid = ax < .5 ? c.yz : ax < 1.5 ? c.xz : c.xy;
  float hb = hash21(bid + ax * 7.3);
  float pk = smoothstep(.93, 1., fract(along * .2 * (hb < .5 ? 1. : -1.) + hb - t * (.5 + .4 * hb)));   // data packets
  pk *= step(.35, hash21(bid * 1.7 + 2.)) * (1. + 2. * u_drop);
  float rim = 1. - abs(dot(n, rd));
  vec3 cc = pal(c0 + (cmap < .5 ? ax * .17 : hp.z * .02 + hb * .1));
  float fog = exp(-tt * .42), core = pow(1. - rim, 3.);               // neon tube: bright core, dim body
  return cc * (.05 + 1.2 * core + 2.2 * pk) * fog * (1. + .5 * u_kick);
}`},
// ------------------------------------------------------------------ F3_WARP: hyperspace flight through a field of stars / rings / polygons / crosses, tunnel can bend; genome = object kind, bend, density, roll
{ name: 'F3_WARP', style: 'graphic', energy: .8, cost: 1, prim: 1.0, sec: .5, xf: [1, 0, 0, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [1, 1.1, 1.3], aff: [.8, .5, .3, .5, .7, .4, .3, .2], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec2 wpth(float z){ return vec2(sin(z * .07) * 2.5 + sin(z * .031) * 3., cos(z * .053) * 1.8); }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0., 1.)); }
vec3 gen(vec2 p){
  float px = length(fwidth(p)), t = u_mtime;
  float kind = floor(hS(1.) * 4.), bend = step(.45, hS(2.)), M = 18. + 8. * floor(hS(3.) * 3.), c0 = hS(4.);
  float zc = t * 4.;
  p = rot(t * .05 * (hS(5.) < .5 ? -1. : 1.) + .2 * sin(t * .13)) * p;
  float slen = .3 + 1.4 * u_kick + 3. * u_drop + 1.5 * u_build;          // streak length = apparent speed
  float dens = kind < .5 ? .75 : .4;
  float hb = u_hype > .45 ? floor(u_beatPos) * .25 : 0.;                 // peaks: the field re-colours every beat
  vec3 col = vec3(0.);
  float z0 = floor(zc);
  for(int i = 0; i < 26; i++){
    float zw = z0 + 1. + float(i), z = zw - zc;
    float fade = smoothstep(.2, 1.5, z) * smoothstep(26., 16., z);
    vec2 o = bend > .5 ? (wpth(zw) - wpth(zc)) / z * .5 : vec2(0.);
    vec2 c = p - o;
    float ang = atan(c.y, c.x) / TAU * M;
    float sb = floor(ang);
    for(int j = 0; j < 2; j++){
      float sm = mod(sb + (j == 0 ? 0. : (fract(ang) > .5 ? 1. : -1.)), M);
      vec2 hh = hash22(vec2(sm, zw) * vec2(1.31, .77) + floor(u_gene * 13.));
      if(hh.x > dens) continue;
      float as = (sm + .5 + (hh.y - .5) * .5) / M * TAU;
      float R = .5 + 3. * fract(hh.x * 7.31 + hh.y * 3.1);
      vec2 dir = vec2(cos(as), sin(as));
      vec2 s1 = o + dir * R / z;
      vec3 cc = pal(c0 + fract(hh.y * 5.7) * .35 + zw * .004 + hb);
      float v;
      if(kind < .5){
        vec2 s2 = (o * z + dir * R) / (z + slen);
        float d = sdSeg(p, s1, s2), w = .0012 + .005 / z;
        v = 1. - smoothstep(w, w + px * 1.5, d) + .25 * exp(-d / (w * 3.));
      } else {
        float rr = min(.25 * R / z * TAU / M, .15);
        vec2 q = p - s1;
        float d;
        if(kind < 1.5) d = abs(length(q) - rr);
        else if(kind < 2.5){ q = rot(t * .7 + hh.y * 6.) * q; float n = hh.y < .5 ? 3. : 4., s = TAU / n; d = abs(length(q) * cos(mod(atan(q.y, q.x), s) - .5 * s) - rr * .7); }
        else { q = rot(hh.y * 6. + t * .3) * q; vec2 aq = abs(q); d = min(length(vec2(max(aq.x - rr, 0.), aq.y)), length(vec2(aq.x, max(aq.y - rr, 0.)))); }
        float w = .0008 + .02 * rr * (1. + .6 * u_kick);
        v = 1. - smoothstep(w, w + px * 1.5, d);
      }
      col += cc * v * fade * (.9 + .4 * u_kick);
    }
  }
  return col * (1. + .5 * u_drop);
}`},
// ------------------------------------------------------------------ F3_POLY: wireframe polyhedra - nested and tumbling / a procession the camera flies through / a carousel orbiting the camera; genome = scene, solids, line style, rotation
{ name: 'F3_POLY', style: 'graphic', energy: .5, cost: 2, prim: 1.0, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .25, zoom: 1.0, orient: true,
  flv: [1, 1, .9], aff: [.5, .5, .2, .4, .5, .4, .4, .1], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float sdSegH(vec2 p, vec2 a, vec2 b, out float h){ vec2 pa = p - a, ba = b - a; h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0., 1.); return length(pa - ba * h); }
vec3 vP(int ty, int i){
  if(ty == 0 || (ty == 3 && i < 8)) return (vec3(float(i & 1), float((i >> 1) & 1), float((i >> 2) & 1)) * 2. - 1.) * .57735;
  if(ty == 1){ int a = i >> 1; float s = (i & 1) == 0 ? 1. : -1.; return a == 0 ? vec3(s, 0., 0.) : a == 1 ? vec3(0., s, 0.) : vec3(0., 0., s); }
  int k = ty == 2 ? i : i - 8, a = k >> 2;
  float s1 = (k & 1) == 0 ? 1. : -1., s2 = (k & 2) == 0 ? 1. : -1.;
  vec3 v = ty == 2 ? vec3(0., s1, s2 * 1.618034) * .525731 : vec3(0., s1 * .618034, s2 * 1.618034) * .57735;
  return a == 0 ? v : a == 1 ? v.yzx : v.zxy;
}
mat3 rotM(float a, float b, float c){
  float ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c);
  return mat3(ca, sa, 0., -sa, ca, 0., 0., 0., 1.) * mat3(1., 0., 0., 0., cb, sb, 0., -sb, cb) * mat3(cc, 0., -sc, 0., 1., 0., sc, 0., cc);
}
vec3 solid(vec2 p, int ty, mat3 R, vec3 C, float sc, float hue, float px, float sty, float t){
  const float NR = .12, FL = 1.3;
  if(C.z - sc > NR && length(p - C.xy / C.z * FL) > sc * 1.05 / (C.z - sc) * FL + .03) return vec3(0.);   // screen bound
  int n = ty == 0 ? 8 : ty == 1 ? 6 : ty == 2 ? 12 : 20;
  float el = (ty == 0 ? 1.1547 : ty == 1 ? 1.41421 : ty == 2 ? 1.05146 : .71364) * sc;
  vec3 W[20];
  for(int i = 0; i < 20; i++){ if(i >= n) break; W[i] = R * vP(ty, i) * sc + C; }
  vec3 col = vec3(0.);
  for(int i = 0; i < 20; i++){
    if(i >= n) break;
    vec3 A0 = W[i];
    if(A0.z > NR){ float dv = length(p - A0.xy / A0.z * FL), rv = (.012 + .01 * u_kick) / A0.z; col += pal(hue + .5) * (1. - smoothstep(rv, rv + px * 1.5, dv)) * 1.4 / (.5 + A0.z); }
    for(int j = 1; j < 20; j++){
      if(j >= n) break;
      if(j <= i || abs(length(W[i] - W[j]) - el) > .02 * sc) continue;
      vec3 A = A0, B = W[j];
      if(A.z < NR && B.z < NR) continue;
      if(A.z < NR) A = mix(A, B, (NR - A.z) / (B.z - A.z));
      if(B.z < NR) B = mix(B, A, (NR - B.z) / (A.z - B.z));
      float h, d = sdSegH(p, A.xy / A.z * FL, B.xy / B.z * FL, h);
      float z = mix(A.z, B.z, h), w = min((.005 + .004 * u_kick) / z, .012), v;
      if(sty < .5) v = 1. - smoothstep(w, w + px * 1.5, d);
      else if(sty < 1.5) v = (1. - smoothstep(w, w + px * 1.5, d)) * (.25 + smoothstep(.15, .05, abs(fract(h * 3. - t * .8) - .5) - .25));   // racing dashes
      else v = 1. - smoothstep(w * .5, w * .5 + px * 1.5, abs(d - w * 2.2));                       // double rails
      v += .2 * exp(-d / (w * 4.));
      col += pal(hue + z * .04) * v * 1.6 / (.6 + z);
    }
  }
  return col;
}
vec3 gen(vec2 p){
  float px = length(fwidth(p)), t = u_mtime;
  float mode = floor(hS(1.) * 3.), sty = floor(hS(2.) * 3.), rm = step(.5, hS(3.)), c0 = hS(4.);
  float per = u_hype > .45 ? 1. : 4.;
  float bq = u_beatPos / per, snap = floor(bq) + smoothstep(0., .35, fract(bq));
  float ang = rm < .5 ? t * .25 : snap * PI * .5 + t * .04;
  vec3 col = vec3(0.);
  if(mode < .5){                                         // nested solids tumbling, the camera orbiting
    int t0 = int(hS(5.) * 4.);
    mat3 G = rotM(t * .05, .35 * sin(t * .07), t * .1);
    for(int k = 0; k < 3; k++){
      float fk = float(k);
      int ty = (t0 + k * (1 + int(hS(6.) * 2.))) % 4;
      float sc = (.42 + .36 * fk) * (1. + .07 * u_kick) * (1. + .25 * u_drop * fk);
      col += solid(p, ty, G * rotM(ang * (1. + .3 * fk) * (mod(fk, 2.) < .5 ? 1. : -1.), ang * .6 + fk, t * .07 * fk), vec3(0., 0., 3.4), sc, c0 + fk * .18, px, sty, t);
    }
  } else if(mode < 1.5){                                 // a procession of solids the camera flies straight through
    float zc = t * 1.4, k0 = floor(zc / 3.);
    vec2 sw = vec2(.15 * sin(t * .3), .1 * cos(t * .23));
    for(int k = 0; k < 5; k++){
      float kz = k0 + float(k), hk = hash11(kz * .37 + floor(u_gene * 11.));
      col += solid(p, int(hk * 3.), rotM(ang + kz, ang * .7 + kz * 2., kz), vec3(-sw, kz * 3. - zc + 1.), 1.1 * (1. + .06 * u_kick), c0 + hk * .4, px, sty, t);
    }
  } else {                                               // carousel: solids circling around the camera
    float spin = t * .15;
    for(int k = 0; k < 6; k++){
      float fk = float(k), a = fk * TAU / 6. + spin;
      vec3 C = vec3(sin(a) * 2.4, .35 * sin(t * .2 + fk * 2.), cos(a) * 2.4);
      if(C.z < -.4) continue;
      col += solid(p, int(hash11(fk * .73 + floor(u_gene * 7.)) * 3.), rotM(ang + fk, ang * .5 + fk, t * .1), C, .55 * (1. + .08 * u_kick), c0 + fk * .1, px, sty, t);
    }
  }
  return col * (1. + .4 * u_drop);
}`},
// ------------------------------------------------------------------ F3_TERRAIN: wireframe landscape flyover along a winding valley; genome = terrain kind, grid kind, sky
{ name: 'F3_TERRAIN', style: 'graphic', energy: .5, cost: 2, prim: 1.0, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .2, zoom: 1.0, orient: true,
  flv: [.8, 1.1, .9], aff: [.5, .5, .3, .5, .4, .4, .4, .4], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float tpx(float z){ return sin(z * .05) * 6. + sin(z * .023) * 9.; }
float hT(vec2 q, float ty, float amp){
  float v = abs(q.x - tpx(q.y)), val = smoothstep(1., 4.5, v), h;
  if(ty < .5){ h = (1. - abs(sin(q.x * .31 + sin(q.y * .19) * 1.4))) * 1.3 + (1. - abs(sin(q.y * .43 + q.x * .21 + sin(q.x * .11) * 2.))) * .9 + .25 * sin(q.x * 1.3 + q.y * .9); h = h * h * .5; }
  else if(ty < 1.5) h = .6 * sin(q.x * .35 + sin(q.y * .2)) + .45 * sin(q.y * .27 + q.x * .12) + .9;
  else { h = 2.2 * smoothstep(1.5, 2.6, v) + .3 * sin(q.y * .9 + q.x * .7) * smoothstep(1.8, 3., v); val = 1.; }
  return h * val * amp;
}
float gl1(float x, float k){ float w = fwidth(x), d = abs(fract(x + .5) - .5); return (1. - smoothstep(w * k, w * (k + 1.2), d)) * (1. - smoothstep(.1, .3, w)); }
vec3 gen(vec2 p){
  float px = length(fwidth(p)), t = u_mtime;
  float ty = floor(hS(1.) * 3.), gty = floor(hS(2.) * 4.), sky = floor(hS(3.) * 3.), c0 = hS(4.);
  float amp = 1. + .12 * u_bass;
  float zc = t * 3.;
  vec3 ro = vec3(tpx(zc), .95 + .3 * sin(t * .1), zc), ta = vec3(tpx(zc + 6.), .45, zc + 6.);
  const float FL = 1.2;
  vec3 fw = normalize(ta - ro), rt = normalize(cross(vec3(0., 1., 0.), fw)), up = cross(fw, rt);
  vec2 q2 = rot((tpx(zc + 4.) - tpx(zc)) * -.06) * p;                  // bank into the turns
  vec3 rd = normalize(fw * FL + rt * q2.x + up * q2.y);
  float tt = .2, hit = 0., tp = .2;
  for(int i = 0; i < 64; i++){
    vec3 q = ro + rd * tt; float d = q.y - hT(q.xz, ty, amp);
    if(d < .002 * tt){ hit = 1.; break; }
    tp = tt; tt += max(d * (ty > 1.5 ? .35 : .45), .01 * tt);
    if(tt > 38.) break;
  }
  if(hit > .5) for(int i = 0; i < 5; i++){                           // bisection: exact hit -> clean lines
    float tm = .5 * (tp + tt); vec3 q = ro + rd * tm;
    if(q.y - hT(q.xz, ty, amp) < 0.) tt = tm; else tp = tm;
  }
  vec3 col = vec3(0.);
  if(hit > .5){
    vec3 hp = ro + rd * tt;
    float k = 1. + .7 * u_kick, g;
    vec2 gq = hp.xz * .9;
    if(gty < .5) g = max(gl1(gq.x, k), gl1(gq.y, k));
    else if(gty < 1.5) g = gl1(hp.z * .8, k * 1.2);                                         // ridge lines across the flight
    else if(gty < 2.5) g = mix(gl1(hp.z * .8, k), gl1(hp.y * 3.5, k), smoothstep(.03, .08, hp.y));   // contour lines (flat valley floor: cross lines)
    else g = max(gl1(gq.y * 1.1547, k), max(gl1(gq.x + gq.y * .57735, k), gl1(gq.x - gq.y * .57735, k)));   // triangles
    float fog = exp(-tt * .075);
    float pulse = smoothstep(.85, 1., 1. - abs(fract((hp.z - zc) * .06 - u_beatPos * .5) - .5) * 2.);
    vec3 c = pal(c0 + hp.y * .12 + hp.z * .005);
    col = c * (g * (1. + pulse * (.4 + 1.4 * u_drop)) + .015) * fog * (1. + .4 * u_kick);
  } else {
    vec2 sp = rd.xy / max(rd.z, .05) - vec2(0., .14);
    if(sky < .5){                                                       // striped neon sun
      float r = length(sp), R = .3;
      float ring = 1. - smoothstep(.003, .003 + px * 1.5, abs(r - R));
      float sl = step(r, R) * step(sp.y, .06) * step(.5, fract(sp.y * 22. - t * .3)) * (1. - smoothstep(R - .02, R, r));
      col = pal(c0 + .6 - sp.y * .8) * (ring * 1.1 + sl * .3 + .12 * exp(-abs(r - R) * 25.)) * (1. + .3 * u_kick);
    } else if(sky < 1.5){                                               // stars
      vec2 sq = sp * 70.; vec2 id = floor(sq), f = fract(sq) - .5;
      float h = hash21(id);
      col = pal(c0 + h * .4) * step(.9, h) * (1. - smoothstep(.05, .05 + px * 70. * 1.5, length(f))) * (.6 + .4 * sin(t * 2. + h * 30.));
    }
    col += pal(c0 + .3) * exp(-abs(rd.y) * 60.) * .25;                 // horizon haze line
  }
  return col * (1. + .4 * u_drop);
}`},
// ------------------------------------------------------------------ F3_GATES: polygon corridor with floating twisted gate frames; genome = cross-section (3/4/6/8 sides), wall graphic, roll mode
{ name: 'F3_GATES', style: 'graphic', energy: .8, cost: 2, prim: 1.0, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .25, zoom: 1.0, orient: true,
  flv: [.8, 1.3, 1.2], aff: [.8, .6, .4, .6, .8, .4, .5, .1], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float sdNg(vec2 q, float N, float ap){ float s = TAU / N, a = mod(atan(q.y, q.x), s) - .5 * s; return length(q) * cos(a) - ap; }
float lnW(float d, float lw, float pw){ return 1. - smoothstep(lw, lw + pw * 1.5, d); }
vec3 gen(vec2 p){
  float px = length(fwidth(p)), t = u_mtime;
  float Ni = floor(hS(1.) * 4.), N = Ni < .5 ? 3. : Ni < 1.5 ? 4. : Ni < 2.5 ? 6. : 8.;
  float ws = floor(hS(2.) * 3.), rmode = floor(hS(3.) * 3.), c0 = hS(4.);
  float zc = t * 2.6, L = 3.;
  float per = u_hype > .45 ? 1. : 8.;
  float bq = u_beatPos / per, snap = floor(bq) + smoothstep(0., .3, fract(bq));
  float roll = rmode < .5 ? t * .1 : rmode < 1.5 ? snap * TAU / N : .5 * sin(t * .17);
  vec3 ro = vec3(.16 * sin(t * .31), .13 * cos(t * .23), zc);
  const float FL = 1.;
  vec3 rd = normalize(vec3(rot(roll) * p, FL));
  rd.xz = rot(.12 * sin(t * .13)) * rd.xz; rd.yz = rot(.08 * sin(t * .11)) * rd.yz;
  float tw = 60., kh = 0.;
  for(int k = 0; k < 8; k++){
    float fk = float(k); if(fk >= N) break;
    float a = (fk + .5) * TAU / N; vec2 n = vec2(cos(a), sin(a));
    float dn = dot(rd.xy, n);
    if(dn > 1e-4){ float tk = (1. - dot(ro.xy, n)) / dn; if(tk < tw){ tw = tk; kh = fk; } }
  }
  vec3 hp = ro + rd * tw;
  float a = (kh + .5) * TAU / N, u = dot(hp.xy, vec2(-sin(a), cos(a))), hs = tan(PI / N);
  float pw = tw * px / FL, fog = exp(-tw * .075);
  vec3 c = pal(c0 + kh / N * .25 + hp.z * .01);
  float lw = .012 + .01 * u_kick;
  float rail = lnW(hs - abs(u), lw, pw);
  float ring = lnW(abs(fract(hp.z / L + .5) - .5) * L, lw, pw);
  float pat;
  if(ws < .5){ float v = hp.z * .6 + abs(u) * .8; pat = lnW(abs(fract(v + .5) - .5) / .6, lw * .7, pw) * .6; }                        // chevrons
  else if(ws < 1.5){                                                                                                                  // lit panels
    vec2 pq = vec2(u / hs * 2., hp.z / L * 3.), pi = floor(pq), pf = abs(fract(pq) - .5);
    float hp2 = hash21(pi + kh * 13.1);
    float k = u_hype > .45 ? floor(u_beatPos) : floor(u_beatPos / 8. + hp2);
    float lit = step(.6, hash21(vec2(hp2 * 77.1, k)));
    float ed = (.5 - max(pf.x, pf.y)) * min(hs * .5, L / 3.);
    pat = (lnW(ed, lw * .5, pw) * .2 + lit * (lnW(abs(ed - .07), lw * .4, pw) * .5 + step(.07, ed) * .02) * (1. + u_kick)) * (1. - smoothstep(.04, .2, pw));
  } else {                                                                                                                            // data lanes
    float lq = u / hs * 2.5, li = floor(lq + .5);
    float dash = step(.6, fract(hp.z * .35 - t * (1.5 + hash11(li + kh * 5.)) + hash11(li * 3.1 + kh)));
    pat = lnW(abs(lq - li) * hs / 2.5, lw * .6, pw) * dash * .8;
  }
  vec3 col = c * (rail * 1.2 + ring * (.7 + .8 * u_kick) + pat) * fog + c * .01 * fog;
  float Lg = 2. * L, zg0 = floor(zc / Lg) + 1.;
  for(int i = 0; i < 6; i++){                                           // floating gate frames, each one twisted further
    float gi = zg0 + float(i), tg = (gi * Lg - ro.z) / rd.z;
    if(tg <= 0. || tg > tw) continue;
    vec2 q = rot(gi * .4 + snap * .3 * step(1.5, rmode)) * (ro + rd * tg).xy;
    float gpw = tg * px / FL, fr = abs(sdNg(q, N, .8) + .04) - .04;
    float ol = lnW(abs(fr), .006, gpw);
    col += pal(c0 + .5 + gi * .07) * (ol * (1. + .7 * u_kick) + step(fr, 0.) * .06) * exp(-tg * .075);
  }
  return col * (1. + .5 * u_drop);
}`},
// ------------------------------------------------------------------ F3_PORTAL: fly through portals - each one opens onto a different neon world; genome = portal shape, world order, speed
{ name: 'F3_PORTAL', style: 'graphic', energy: .65, cost: 2, prim: 1.0, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .2, zoom: 1.0, orient: true,
  flv: [1.2, 1, 1.1], aff: [.6, .5, .3, .5, .5, .5, .5, .2], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float sdNg(vec2 q, float N, float ap){ float s = TAU / N, a = mod(atan(q.y, q.x) + PI * .5, s) - .5 * s; return length(q) * cos(a) - ap; }
float shp(vec2 q, float sh){ return sh < .5 ? length(q) - .78 : sh < 1.5 ? sdNg(rot(PI * .25) * q, 4., .66) : sh < 2.5 ? sdNg(q, 3., .48) : sdNg(q, 6., .72); }
float lnW(float d, float lw, float pw){ return 1. - smoothstep(lw, lw + pw * 1.5, d); }
// one world, seen along the ray only between t0 and t1
vec3 wld(float w, vec3 ro, vec3 rd, float t0, float t1, float pk, float hue){
  float tp = 1e9, d = 1.;
  if(w < .5){                                                       // floor + ceiling grids
    if(abs(rd.y) > 1e-4){ tp = ((rd.y < 0. ? -1. : 1.) - ro.y) / rd.y; vec2 g = ro.xz + rd.xz * tp; vec2 f = abs(fract(g * .5 + .5) - .5) * 2.; d = min(f.x, f.y); }
  } else if(w < 1.5 || w > 2.5){                                    // tube: rings + longitudinal lines / helix stripes
    float R = w < 1.5 ? 1.7 : 2.3, A = dot(rd.xy, rd.xy), B = dot(ro.xy, rd.xy), C = dot(ro.xy, ro.xy) - R * R;
    tp = (-B + sqrt(max(B * B - A * C, 0.))) / max(A, 1e-6);
    vec3 q = ro + rd * tp; float an = atan(q.y, q.x) / TAU;
    if(w < 1.5) d = min(abs(fract(q.z * .8 + .5) - .5) / .8, abs(fract(an * 14. + .5) - .5) * TAU * R / 14.);
    else d = abs(fract(an * 4. + q.z * .2 + .5) - .5) * 1.3;
  } else {                                                          // side walls of light columns + floor rails
    float tx = abs(rd.x) > 1e-4 ? ((rd.x < 0. ? -2.2 : 2.2) - ro.x) / rd.x : 1e9, ty = rd.y < -1e-4 ? (-1.2 - ro.y) / rd.y : 1e9;
    tp = min(tx, ty); vec3 q = ro + rd * tp;
    d = tx < ty ? abs(fract(q.z * .7 + .5) - .5) / .7 : abs(fract(q.x * 1.2 + .5) - .5) / 1.2;
  }
  if(tp < t0 || tp > t1) return vec3(0.);
  float pw = tp * pk;
  return pal(hue + tp * .01) * (lnW(d, .018, pw) + .15 * exp(-d * 20.)) * exp(-tp * .085) * (1. - smoothstep(.08, .3, pw));
}
vec3 gen(vec2 p){
  float px = length(fwidth(p)), t = u_mtime;
  float sh = floor(hS(1.) * 4.), off = floor(hS(2.) * 4.), stride = hS(3.) < .5 ? 1. : 3., c0 = hS(4.);
  float L = 14., zc = t * (1.6 + .6 * hS(5.));
  float k = floor(zc / L);
  vec3 ro = vec3(.12 * sin(t * .3), .1 * cos(t * .37), zc);
  const float FL = 1.1;
  vec3 rd = normalize(vec3(rot(.2 * sin(t * .09)) * p, FL));
  rd.xz = rot(.1 * sin(t * .07)) * rd.xz;
  float spin = u_hype > .45 ? floor(u_beatPos) + smoothstep(0., .25, fract(u_beatPos)) : t * .1;
  float t0 = 0.;
  vec3 col = vec3(0.);
  for(int l = 0; l < 3; l++){
    float w = mod(k * stride + off, 4.);
    float tP = ((k + 1.) * L - ro.z) / rd.z;
    vec3 hp = ro + rd * tP;
    float d = shp(rot(k * .7 + spin * .25) * hp.xy, sh), pw = tP * px / FL;
    bool through = d < 0.;
    col += wld(w, ro, rd, t0, through ? tP : 1e9, px / FL, c0 + w * .22);
    float near = exp(-tP * .085);
    col += pal(c0 + (w + 1.) * .22) * (lnW(abs(d), .02 + .015 * u_kick, pw) * 1.3 + .3 * exp(-abs(d) / (.06 + pw))) * near * (1. + .6 * u_kick);
    if(!through) break;
    col += pal(c0 + .5) * .04 * (.5 + .5 * sin(length(hp.xy) * 30. - t * 4.)) * near;    // the membrane shimmer
    t0 = tP; k += 1.;
  }
  return col * (1. + .4 * u_drop);
}`},
// ------------------------------------------------------------------ F3_HELIX: flying along neon helices (DNA / spiral staircase); genome = strands, camera (inside / orbiting outside / corkscrew), bead style
{ name: 'F3_HELIX', style: 'psy', energy: .55, cost: 2, prim: 1.0, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [1.2, .9, 1], aff: [.5, .5, .2, .5, .4, .4, .3, .7], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0., 1.)); }
vec3 gen(vec2 p){
  float px = length(fwidth(p)), t = u_mtime;
  float S = 2. + floor(hS(1.) * 3.), cm = floor(hS(2.) * 3.), bs = step(.5, hS(3.)), c0 = hS(4.);
  float tw = .55 + .3 * hS(5.), dz = .32, zc = t * 2.;
  float spin = t * .25;
  vec3 ro, ta; float roll;
  if(cm < .5){ ro = vec3(0., 0., zc); ta = vec3(.3 * sin(t * .1), .3 * cos(t * .13), zc + 4.); roll = .2 * sin(t * .2); }
  else if(cm < 1.5){ float a = t * .12; ro = vec3(cos(a), sin(a), 0.) * 2.2 + vec3(0., 0., zc); ta = vec3(0., 0., zc + 2.5); roll = .15 * sin(t * .2); S = 2.; }
  else { float a = t * .3; ro = vec3(cos(a), sin(a), 0.) * .45 + vec3(0., 0., zc); ta = vec3(0., 0., zc + 4.); roll = -t * .3; }
  const float FL = 1.1;
  vec3 fw = normalize(ta - ro), rt = normalize(cross(vec3(0., 1., 0.), fw)), up = cross(fw, rt);
  vec2 pp = rot(roll) * p;
  float Rr = 1. + .1 * u_bass + .25 * u_drop;
  float j0 = floor(zc / dz) - 8.;
  vec3 col = vec3(0.);
  for(int s = 0; s < 4; s++){
    float fs = float(s); if(fs >= S) break;
    vec2 prev = vec2(0.); float pz = -1.;
    vec3 cs = pal(c0 + fs / S * .5);
    for(int j = 0; j < 44; j++){
      float jj = j0 + float(j), zj = jj * dz;
      float a = zj * tw + fs * TAU / S + spin;
      vec3 W = vec3(cos(a) * Rr, sin(a) * Rr, zj) - ro;
      float z = dot(W, fw);
      vec2 s2 = vec2(dot(W, rt), dot(W, up)) / max(z, .05) * FL;
      if(z > .15){
        float br = exp(-z * .13) * smoothstep(.15, .7, z);
        float r = .065 * FL / z * (1. + .5 * u_kick), d = length(pp - s2);
        float v = bs < .5 ? 1. - smoothstep(r, r + px * 1.5, d) : 1. - smoothstep(r * .25, r * .25 + px * 1.5, abs(d - r));
        if(pz > .15){ float w = .012 * FL / z; v += .8 * (1. - smoothstep(w, w + px * 1.5, sdSeg(pp, prev, s2))); }
        if(cm > .5 && cm < 1.5 && fs < .5 && mod(jj, 2.) < .5){        // DNA rungs (orbiting camera only), with a gap in the middle
          vec3 W2 = vec3(-cos(a) * Rr, -sin(a) * Rr, zj) - ro;
          float z2 = dot(W2, fw);
          if(z2 > .15){
            vec2 s3 = vec2(dot(W2, rt), dot(W2, up)) / z2 * FL, m = (s2 + s3) * .5;
            float w = .006 * FL / z;
            v += .7 * (1. - smoothstep(w, w + px * 1.5, min(sdSeg(pp, s2, mix(s2, m, .85)), sdSeg(pp, s3, mix(s3, m, .85)))));
          }
        }
        col += mix(cs, pal(c0 + .5 + fs / S * .5), .5 + .5 * sin(jj * .3 + t)) * v * br;
      }
      prev = s2; pz = z;
    }
  }
  return col * (1. + .4 * u_kick + .4 * u_drop);
}`},
// ------------------------------------------------------------------ F3_VOXELS: flying through a voxel world (3D DDA) with neon cell edges and a light wave on every beat; genome = world (floating cubes / cave / column hall), face motif
{ name: 'F3_VOXELS', style: 'graphic', energy: .65, cost: 2, prim: 1.0, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .2, zoom: 1.0, orient: true,
  flv: [.8, 1.3, 1.1], aff: [.7, .5, .5, .7, .6, .4, .6, .1], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec2 vpth(float z){ return vec2(sin(z * .11) * 2.5 + sin(z * .047) * 2., cos(z * .09) * 1.6); }
float occ(vec3 c, float md){
  vec3 m = c + .5;
  vec2 d = m.xy - vpth(m.z);
  if(dot(d, d) < 3.2) return 0.;                                       // the flight tunnel stays clear
  if(md < .5) return step(hash21(c.xy + c.z * vec2(17.3, 31.7) + 3.), .1);
  if(md < 1.5) return step(.55, sin(m.x * .5) + sin(m.y * .55 + m.z * .2) + sin(m.z * .31 + m.x * .27));
  return max(step(hash21(c.xz * vec2(1.3, .7) + 5.), .12), step(3.5, abs(d.y)));
}
vec3 gen(vec2 p){
  float px = length(fwidth(p)), t = u_mtime;
  float md = floor(hS(1.) * 3.), fp = floor(hS(2.) * 3.), c0 = hS(3.);
  float zc = t * 2.2;
  vec3 ro = vec3(vpth(zc), zc), ta = vec3(vpth(zc + 2.5), zc + 2.5);
  const float FL = 1.1;
  vec3 fw = normalize(ta - ro), rt = normalize(cross(vec3(0., 1., 0.), fw)), up = cross(fw, rt);
  vec2 q2 = rot((vpth(zc + 2.).x - ro.x) * -.15 + .3 * sin(t * .05 + hS(4.) * 6.)) * p;
  vec3 rd = normalize(fw * FL + rt * q2.x + up * q2.y);
  rd += 1e-5 * step(abs(rd), vec3(1e-5));
  vec3 cell = floor(ro), st = sign(rd), dt = abs(1. / rd), tm = (cell + max(st, 0.) - ro) / rd, nm = vec3(0.);
  float tc = 0., hit = 0.;
  for(int i = 0; i < 48; i++){
    if(occ(cell, md) > .5){ hit = 1.; break; }
    if(tm.x < tm.y && tm.x < tm.z){ tc = tm.x; tm.x += dt.x; cell.x += st.x; nm = vec3(1., 0., 0.); }
    else if(tm.y < tm.z){ tc = tm.y; tm.y += dt.y; cell.y += st.y; nm = vec3(0., 1., 0.); }
    else { tc = tm.z; tm.z += dt.z; cell.z += st.z; nm = vec3(0., 0., 1.); }
    if(tc > 30.) break;
  }
  if(hit < .5) return vec3(0.);
  vec3 hp = ro + rd * tc, f = fract(hp);
  vec2 uv = nm.x > .5 ? f.yz : nm.y > .5 ? f.xz : f.xy;
  vec2 e2 = min(uv, 1. - uv);
  float ed = min(e2.x, e2.y), pw = tc * px / FL, fog = exp(-tc * .1);
  float hc = hash21(cell.xy + cell.z * vec2(7.1, 3.3));
  float lw = .018 + .012 * u_kick;
  float edge = 1. - smoothstep(lw, lw + pw * 1.5, ed);
  float mo = u_hype > .45 ? mod(floor(hc * 3.) + floor(u_beatPos), 3.) : fp;      // peaks: the face motif flips every beat
  float dm = mo < .5 ? abs(ed - .2) : mo < 1.5 ? length(uv - .5) - .1 : min(abs(uv.x - uv.y), abs(uv.x + uv.y - 1.)) * .7071;
  float motif = (1. - smoothstep(lw * .6, lw * .6 + pw * 1.5, abs(dm))) * step(.4, hc);
  float wave = exp(-abs(tc - u_beat * 16.) * .8) * (.4 + .8 * u_kick);               // a light wave rushes out on every beat
  vec3 c = pal(c0 + hc * .25 + cell.z * .008);
  return c * (edge * (1.1 + wave * 2.) + motif * (.35 + wave) + .015 + .25 * exp(-ed / (.03 + pw)) * edge) * fog * (1. + .5 * u_drop);
}`},
// ------------------------------------------------------------------ F3_TESSERACT: a 4D hypercube / 16-cell turning through the 4th dimension, camera orbiting; genome = object, 4D rotation, line style
{ name: 'F3_TESSERACT', style: 'graphic', energy: .5, cost: 2, prim: 1.0, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .3, zoom: 1.0, orient: true,
  flv: [1.2, 1, 1], aff: [.5, .5, .2, .4, .4, .5, .5, .2], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float sdSegH(vec2 p, vec2 a, vec2 b, out float h){ vec2 pa = p - a, ba = b - a; h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0., 1.); return length(pa - ba * h); }
vec4 v4(int ty, int i){
  if(ty == 0) return vec4(float(i & 1), float((i >> 1) & 1), float((i >> 2) & 1), float((i >> 3) & 1)) - .5;
  int a = i >> 1; float s = (i & 1) == 0 ? 1. : -1.;
  return a == 0 ? vec4(s, 0., 0., 0.) : a == 1 ? vec4(0., s, 0., 0.) : a == 2 ? vec4(0., 0., s, 0.) : vec4(0., 0., 0., s);
}
vec3 edg(vec2 p, vec3 A, vec3 B, float wa, float wb, float px, float sty, float hue, float br){
  const float NR = .12, FL = 1.7;
  if(A.z < NR && B.z < NR) return vec3(0.);
  if(A.z < NR) A = mix(A, B, (NR - A.z) / (B.z - A.z));
  if(B.z < NR) B = mix(B, A, (NR - B.z) / (A.z - B.z));
  float h, d = sdSegH(p, A.xy / A.z * FL, B.xy / B.z * FL, h);
  float z = mix(A.z, B.z, h), w = (.006 + .004 * u_kick) / z, v;
  if(sty < 1.5) v = 1. - smoothstep(w, w + px * 1.5, d);
  else v = 1. - smoothstep(w * .5, w * .5 + px * 1.5, abs(d - w * 2.));
  v += .2 * exp(-d / (w * 4.));
  float wv = mix(wa, wb, h);
  return pal(hue + wv * .4) * v * br * (1.3 - .4 * wv) * 2. / (.8 + z);
}
vec3 obj(vec2 p, int ty, vec4 A, float sc, mat2 Ry, mat2 Rx, float cd, float dw, float px, float sty, float hue, float br){
  vec3 Q[16]; float WW[16];
  int n = ty == 0 ? 16 : 8;
  for(int i = 0; i < 16; i++){
    if(i >= n) break;
    vec4 v = v4(ty, i) * sc;                                          // |v| = sc: turned in 4D, then seen in 4D perspective
    v.xw = rot(A.x) * v.xw; v.yw = rot(A.y) * v.yw; v.zw = rot(A.z) * v.zw; v.xy = rot(A.w) * v.xy;
    vec3 x = v.xyz * dw / (dw - v.w) * .9;
    x.xz = Ry * x.xz; x.yz = Rx * x.yz; x.z += cd;
    Q[i] = x; WW[i] = v.w / sc;
  }
  vec3 col = vec3(0.);
  if(ty == 0){
    for(int i = 0; i < 16; i++) for(int b = 0; b < 4; b++){ if(((i >> b) & 1) == 0){ int j = i | (1 << b); col += edg(p, Q[i], Q[j], WW[i], WW[j], px, sty, hue, br); } }
  } else {
    for(int i = 0; i < 8; i++) for(int j = 0; j < 8; j++){ if(j > i && j != (i ^ 1)) col += edg(p, Q[i], Q[j], WW[i], WW[j], px, sty, hue, br); }
  }
  if(sty < .5){                                                       // glowing vertices
    for(int i = 0; i < 16; i++){ if(i >= n) break; if(Q[i].z > .12){ float r = (.014 + .012 * u_kick) / Q[i].z, d = length(p - Q[i].xy / Q[i].z * 1.7); col += pal(hue + .5) * (1. - smoothstep(r, r + px * 1.5, d)) * br * 1.2; } }
  }
  return col;
}
vec3 gen(vec2 p){
  float px = length(fwidth(p)), t = u_mtime;
  float ob = floor(hS(1.) * 3.), rm = floor(hS(2.) * 3.), sty = floor(hS(3.) * 3.), c0 = hS(4.);
  float per = u_hype > .45 ? 1. : 4.;
  float bq = u_beatPos / per, snap = floor(bq) + smoothstep(0., .4, fract(bq));
  vec4 A = rm < .5 ? vec4(t * .3, 0., t * .21, t * .1) : rm < 1.5 ? vec4(snap * PI * .5, t * .05, 0., t * .07) : vec4(0., t * .08, t * .35, 0.);
  mat2 Ry = rot(t * .1 + hS(5.) * 6.), Rx = rot(.35 * sin(t * .07));
  float cd = 3. + .8 * sin(t * .05), dw = 2.4 - .4 * u_drop;          // the drop deepens the 4D perspective
  float sc = .95 * (1. + .05 * u_kick);
  vec3 col = obj(p, ob > 1.5 ? 0 : int(ob), A, sc, Ry, Rx, cd, dw, px, sty, c0, 1.);
  if(ob > 1.5) col += obj(p, 1, A.wzyx * vec4(-1., 1., -1., 1.), sc * .55, Ry, Rx, cd, dw, px, sty, c0 + .33, .8);  // a 16-cell nested inside
  if(sty > .5 && sty < 1.5){                                          // motion echo: a lagging ghost of the rotation
    vec4 A2 = rm < .5 ? vec4((t - .9) * .3, 0., (t - .9) * .21, (t - .9) * .1) : rm < 1.5 ? vec4((snap - .25) * PI * .5, t * .05, 0., t * .07) : vec4(0., t * .08, (t - .9) * .35, 0.);
    col += obj(p, ob > 1.5 ? 0 : int(ob), A2, sc, Ry, Rx, cd, dw, px, sty, c0 + .15, .3);
  }
  return col * (1. + .4 * u_drop);
}`},
];

NEW.forEach(g => {
  g.flv = { psy: g.flv[0], techno: g.flv[1], peak: g.flv[2] };
  if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff;
  AEIOU.GENS.push(g);
});
})();
