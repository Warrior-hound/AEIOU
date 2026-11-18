// aeiou visualizer - generator expansion XV: TECHNO GEOMETRY (names prefixed TG_)
// Oscilloscope phosphor, circuit traces, Molnar disorder squares, node-grid scanners, shifting tile grids, laser hyperboloid cages,
// a blueprint plotter, recursive Swiss-grid subdivision, stage LED tubes in perspective, rotating pivot-line constructions.
// Every entry is a FAMILY: u_gene decodes into >= 3 discrete variant axes; u_seed only for continuous phase.
// Things step on u_beatPos boundaries; fast per-beat switching / colour flips only while u_hype > .45 (drop peaks).
// Neon on black, fwidth AA, colour only via pal().
window.AEIOU = window.AEIOU || {};

(function(){
const NEW = [
// ------------------------------------------------------------------ TG_PHOSPHOR: oscilloscope phosphor traces from the real waveform; variant = multi-channel CRT / ridgeline history / polar scopes
{ name: 'TG_PHOSPHOR', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .25, zoom: 1.0,
  flv: [.6, 1.3, .8], aff: [.55, .45, .4, .5, .6, .6, .5, .2], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float ph_sig(float x, float k, float z){
  float w = waveAt(.5 + (x - .5) * z, k).r * 2. - 1.;
  float s = sin(TAU * (x * z * 2. + u_seed) + k * .21) * (.25 + .35 * u_bass) + .12 * sin(TAU * x * z * 9. - u_mtime * 1.3 + k * .5);
  return w * .65 + s * .5;
}
float ph_box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float mode = floor(hS(1.) * 3.), nS = 1. + 2. * floor(hS(2.) * 2.), nC = 1. + floor(hS(3.) * 3.), grat = floor(hS(4.) * 3.), c0 = hS(5.);
  float bper = 1. + floor(hS(6.) * 2.);
  float fast = step(.45, u_hype);
  float zm = 1. / (1. + mod(floor(u_beatPos / mix(4., 1., fast)), 3.));   // timebase steps every bar (every beat at peaks)
  float hshift = fast * floor(u_beatPos) * .31;
  vec3 col = vec3(0.);
  float lw = .0021 + .0016 * u_kick;
  if(mode < .5){
    // ---- CRT screens with stacked channels, a beam sweeps each beat and leaves phosphor decay
    float sw = 2. * W / nS;
    float si = floor((p.x + W) / sw);
    vec2 q = vec2(mod(p.x + W, sw) - sw * .5, p.y);
    vec2 hs = vec2(sw * .5 - .045, .42);
    float fd = ph_box(q, hs, .035);
    col += pal(c0 + .5) * (1. - smoothstep(0., px * 1.5, abs(fd) - .0012)) * .3;
    if(fd > 0.) return col;
    float dg = .084;
    vec2 g = q / dg;
    vec2 m = abs(fract(g + .5) - .5) * dg, n = abs(fract(g * 5. + .5) - .5) * dg * .2;
    float gd;
    if(grat < .5) gd = min(length(vec2(m.x, n.y)), length(vec2(n.x, m.y))) - .0012;
    else if(grat < 1.5) gd = min(m.x, m.y) - .0004;
    else gd = min(max(abs(q.y) - .007, n.x), max(abs(q.x) - .007, n.y)) - .0005;
    col += pal(c0 + .55) * (1. - smoothstep(0., px, gd)) * .16;
    col += pal(c0 + .55) * (1. - smoothstep(0., px, min(abs(q.x), abs(q.y)) - .0004)) * .1;
    float bh = 2. * hs.y / nC;
    float ci = clamp(floor((q.y + hs.y) / bh), 0., nC - 1.);
    float cy = -hs.y + (ci + .5) * bh;
    float x01 = q.x / hs.x * .5 + .5;
    float k = ci * 5. + si * 11.;
    float amp = bh * .36 * (.75 + .45 * u_kick);
    float y = cy + amp * ph_sig(x01, k, zm);
    float y2 = cy + amp * ph_sig(x01 + .002, k, zm);
    float sl = (y2 - y) / (.004 * hs.x);
    float d = abs(q.y - y) / sqrt(1. + sl * sl);
    float bx = fract(u_beatPos / bper);
    float age = fract(bx - x01);
    float I = .28 + .95 * exp(-age * 4.);
    vec3 tc = pal(c0 + ci * .17 + si * .08 + hshift);
    col += tc * ((1. - smoothstep(lw - px, lw + px, d)) + exp(-d * 160.) * .2) * I;
    // ghost of an older sweep (drop)
    float yg = cy + amp * ph_sig(x01, k + 9., zm);
    col += tc * (1. - smoothstep(lw - px, lw + px, abs(q.y - yg))) * .4 * u_drop;
    // the beam head
    vec2 bh2 = vec2((bx * 2. - 1.) * hs.x, cy + amp * ph_sig(bx, k, zm));
    float hd = length(q - bh2);
    col += mix(tc, vec3(1.), .3) * (1. - smoothstep(.004 - px, .004 + px, hd) + exp(-hd * 70.) * .35) * (.8 + .6 * u_kick);
  } else if(mode < 1.5){
    // ---- ridgeline of waveform history rows (hidden lines removed), a highlight chases back on the 8ths
    float pw = 2. * W / nS;
    float pi = floor((p.x + W) / pw);
    vec2 q = vec2(mod(p.x + W, pw) - pw * .5, p.y);
    float hw = pw * .5 - .06;
    if(abs(q.x) > hw) return col;
    float N = 14. + 8. * floor(hS(7.) * 2.);
    float x01 = q.x / hw * .5 + .5;
    float u = x01 * 2. - 1., u2 = u + .006;
    float sharp = nS > 1.5 ? 6. : 14.;
    float env = .05 + exp(-u * u * sharp), env2 = .05 + exp(-u2 * u2 * sharp);
    float sp = .72 / N;
    float A = sp * 3.2 * (.8 + .5 * u_kick + .4 * u_drop);
    float hit = 0., hi = 0.;
    for(int i = 0; i < 22; i++){
      float fi = float(i); if(fi >= N) break;
      float k = fi * 2. + pi * 9.;
      float yb = -.40 + fi * sp;
      float y = yb + A * env * (ph_sig(x01, k, zm) * .6 + .5);
      float y2 = yb + A * env2 * (ph_sig(x01 + .003, k, zm) * .6 + .5);
      float sl = (y2 - y) / (.003 * 2. * hw);
      float d = (q.y - y) / sqrt(1. + sl * sl);
      if(abs(d) < lw + 2. * px){ hit = 1. - smoothstep(lw - px, lw + px, abs(d)); hi = fi; break; }
      if(d < 0.) break;
    }
    float ch = mod(hi - floor(u_beatPos * 2.), N);
    float br = (.45 + .9 * exp(-ch * .7)) * (1. - hi / N * .45);
    col += pal(c0 + hi / N * .4 + hshift) * hit * br;
  } else {
    // ---- round polar scopes: the trace wraps a circle, a radial beam sweeps round each beat
    float n = nS + 2.;
    float sw = 2. * W / n;
    float si = floor((p.x + W) / sw);
    vec2 q = vec2(mod(p.x + W, sw) - sw * .5, p.y);
    float R = min(sw * .42, .4);
    float r = length(q), a01 = fract(atan(q.y, q.x) / TAU + .5 + si * .17 + (floor(u_beatPos / 4.) + smoothstep(0., .3, fract(u_beatPos / 4.))) * .125);
    float gd = min(abs(r - R), abs(r - R * .5));
    gd = min(gd, r < R ? min(abs(q.x), abs(q.y)) + .0008 : 1.);
    col += pal(c0 + .5) * (1. - smoothstep(.0008 - px, .0008 + px, gd)) * .22;
    float k = si * 7.;
    float win = sin(PI * a01), win2 = sin(PI * (a01 + .002));
    float ta = R * .3 * (.7 + .5 * u_kick);
    float tr = R * .62 + ta * ph_sig(a01, k, zm) * win;
    float tr2 = R * .62 + ta * ph_sig(a01 + .002, k, zm) * win2;
    float sl = (tr2 - tr) / (.002 * TAU * max(r, .02));
    float d = abs(r - tr) / sqrt(1. + sl * sl);
    float bx = fract(u_beatPos / bper);
    float age = fract(bx - a01);
    float I = .3 + .95 * exp(-age * 4.);
    vec3 tc = pal(c0 + si * .13 + hshift);
    col += tc * ((1. - smoothstep(lw - px, lw + px, d)) + exp(-d * 160.) * .2) * I;
    // beam arm
    float ba = (bx - .5 - si * .17 - (floor(u_beatPos / 4.) + smoothstep(0., .3, fract(u_beatPos / 4.))) * .125) * TAU;
    vec2 bd = vec2(cos(ba), sin(ba));
    float al = dot(q, bd);
    float ad = abs(dot(q, vec2(-bd.y, bd.x)));
    col += tc * (1. - smoothstep(.001 - px, .001 + px, ad)) * step(0., al) * step(al, R) * .35;
  }
  return col;
}`},
// ------------------------------------------------------------------ TG_PCB: schematic circuit board, traces jog at 45 deg between vias, pulses race along them on the beat
{ name: 'TG_PCB', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 1, 1, 1, 1, 0, 0], fb: .2, zoom: 1.0,
  flv: [.5, 1.3, .7], aff: [.55, .45, .3, .7, .7, .4, .5, .1], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float pcb_lv(float ix, float li, float amp, float jog){
  if(jog > 1.5) return 0.;
  return (floor(hash21(vec2(ix, li) + floor(u_gene * 61.) + .5) * 3.) - 1.) * amp;
}
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float L = 6. + 3. * floor(hS(1.) * 3.);
  float jog = floor(hS(2.) * 3.);            // 0: 45 deg jogs, 1: shallow jogs, 2: straight with stitching vias
  float rule = floor(hS(3.) * 3.);           // 0: synced sweep, 1: alternating directions, 2: lanes fire like a sequencer
  float pair = floor(hS(4.) * 2.);           // single trace or differential pair
  float c0 = hS(5.);
  float lh = .86 / L;
  float li = floor((p.y + .43) / lh);
  vec3 col = vec3(0.);
  // faint blueprint dots
  vec2 gg = abs(fract(p / (lh * .5) + .5) - .5) * lh * .5;
  col += pal(c0 + .5) * (1. - smoothstep(.0011 - px, .0011 + px, length(gg))) * .1;
  if(li < 0. || li >= L) return col;
  float yc = -.43 + (li + .5) * lh;
  float cw = lh * (1.3 + .9 * hS(6.));
  float x = p.x + W;
  float ix = floor(x / cw), fx = x - ix * cw;
  float amp = lh * .26;
  float lc = pcb_lv(ix, li, amp, jog), lp = pcb_lv(ix - 1., li, amp, jog);
  float rl = min(abs(lc - lp) * (jog < .5 ? 1. : 2.5), cw * .45);
  float tt = rl > 0. ? clamp(fx / rl, 0., 1.) : 1.;
  float y = yc + mix(lp, lc, tt);
  float sl = (rl > 0. && fx < rl) ? (lc - lp) / rl : 0.;
  float sd = (p.y - y) / sqrt(1. + sl * sl);
  float d = pair > .5 ? abs(abs(sd) - lh * .07) : abs(sd);
  // pulses
  float fast = step(.45, u_hype);
  float dir = rule > .5 && rule < 1.5 ? mod(li, 2.) * 2. - 1. : 1.;
  float ph = fract(u_beatPos / 2. - (rule < .5 ? li * .03 : hash11(li + 3.7) * .5 * step(.5, rule)));
  float ep = floor(u_beatPos / 2. - (rule < .5 ? li * .03 : hash11(li + 3.7) * .5 * step(.5, rule)));
  float fire = rule > 1.5 ? step(hash21(vec2(li, ep) + floor(u_gene * 23.)), .35 + .35 * fast + .3 * u_build) : 1.;
  fire = max(fire, u_drop);
  float xx = dir > 0. ? x : 2. * W - x;
  float xp = ph * (2. * W + .8) - .4;
  float dx = xp - xx;
  float tail = (dx >= 0. ? exp(-dx * 4.) : exp(dx * 150.)) * fire;
  float lw = .0019 + .0012 * u_kick;
  float ln = 1. - smoothstep(lw - px, lw + px, d);
  vec3 tcol = pal(c0 + li / L * .3);
  col += tcol * ln * (.26 + 1.5 * tail * (.8 + .4 * u_kick));
  col += tcol * exp(-d * 200.) * tail * .3;
  // stitching vias: vertical links between neighbouring lanes, with pads at both ends
  float xc = (ix + .75) * cw;
  for(int s = 0; s < 2; s++){
    float lo = li - float(s);                      // link from lane lo up to lo + 1
    if(lo < 0. || lo + 1. >= L) continue;
    if(hash21(vec2(ix, lo) + 5.3 + floor(u_gene * 13.)) < .78) continue;
    float ya = -.43 + (lo + .5) * lh + pcb_lv(ix, lo, amp, jog), yb = -.43 + (lo + 1.5) * lh + pcb_lv(ix, lo + 1., amp, jog);
    float vd = abs(x - xc);
    float vy = max(max(ya - p.y, p.y - yb), 0.);
    float dv = length(vec2(vd, vy));
    float pd = min(length(vec2(x - xc, p.y - ya)), length(vec2(x - xc, p.y - yb)));
    float lit = .25 + .9 * exp(-fract(u_beatPos) * 5.) * step(hash21(vec2(ix, floor(u_beatPos))), .3 + .4 * u_snare);
    col += pal(c0 + .3) * (1. - smoothstep(lw - px, lw + px, dv)) * lit;
    col += pal(c0 + .3) * (1. - smoothstep(.0016 - px, .0016 + px, abs(pd - lh * .09))) * (lit + .2);
  }
  // pads on the lane (single traces only)
  if(pair < .5 && hash21(vec2(ix, li) + 9.1 + floor(u_gene * 7.)) > .72){
    vec2 pc = vec2((ix + .5) * cw, yc + lc);
    if(rl > cw * .5) pc.x = ix * cw + rl;
    float r = length(vec2(x, p.y) - pc);
    float pt = (xp - (dir > 0. ? pc.x : 2. * W - pc.x));
    float pl = .3 + 1.4 * fire * (pt >= 0. ? exp(-pt * 3.) : 0.) + .4 * u_hat * step(.6, hash21(vec2(ix, li) + floor(u_beatPos * 4.)));
    col += pal(c0 + .15) * (1. - smoothstep(.0018 - px, .0018 + px, abs(r - lh * .13))) * pl;
    col += pal(c0 + .15) * (1. - smoothstep(.002 - px, .002 + px, r - lh * .035)) * pl * .7;
  }
  return col * (1. + .5 * u_drop);
}`},
// ------------------------------------------------------------------ TG_MOLNAR: Vera-Molnar grid of concentric squares; the disorder re-rolls on the beat and morphs into place
{ name: 'TG_MOLNAR', style: 'graphic', orient: true, energy: .45, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 1, 1, 0, 0, 0, 1], fb: .15, zoom: 1.0,
  flv: [.5, 1.2, .5], aff: [.45, .4, .5, .6, .6, .2, .3, .3], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float mo_seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
vec2 mo_j(vec2 id, float i, float j, float ep, float e){
  vec2 a = hash22(id * 7.13 + vec2(i * 13.1 + j * 3.7, ep * 1.37 + u_gene * 9.));
  vec2 b = hash22(id * 7.13 + vec2(i * 13.1 + j * 3.7, ep * 1.37 + 1.37 + u_gene * 9.));
  return mix(a, b, e) - .5;
}
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float R = 2. + floor(hS(1.) * 3.);
  float K = 3. + floor(hS(2.) * 3.);
  float kind = floor(hS(3.) * 3.);           // 0: corner jitter, 1: tilted squares, 2: jitter with missing sides
  float field = floor(hS(4.) * 3.);          // disorder field: random / grows to the edges / travelling wave
  float c0 = hS(5.);
  float cs = .9 / R;
  float C = floor(2. * W * .96 / cs);
  vec2 g = vec2(p.x / cs + C * .5, p.y / cs + R * .5);
  vec2 id = floor(g);
  if(id.x < 0. || id.x >= C || id.y < 0. || id.y >= R) return vec3(0.);
  vec2 q = (fract(g) - .5) * cs;
  float fast = step(.45, u_hype);
  float bp = u_beatPos / mix(2., 1., fast);
  float ep = floor(bp) - 1., e = smoothstep(0., .4, fract(bp));
  float cx = (id.x + .5) / C * 2. - 1.;
  float amt;
  if(field < .5) amt = hash21(id + floor(u_gene * 53.) + floor(u_beatPos / 16.));
  else if(field < 1.5) amt = pow(abs(cx), 1.5) + .1;
  else amt = .5 + .5 * cos(TAU * (cx * .5 - (floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos))) * .125));
  amt = amt * (.7 + .6 * u_build) + .15 * u_kick;
  float hl = mod(floor(u_beatPos * (1. + fast)), K);
  float am2 = clamp(amt, 0., 1.); am2 *= am2;
  vec3 col = vec3(0.);
  float lw = .0015 + .001 * u_kick;
  for(int i = 0; i < 7; i++){
    float fi = float(i); if(fi >= K) break;
    float s = cs * .4 * (K - fi) / K;
    float d;
    if(kind > .5 && kind < 1.5){
      float a = mo_j(id, fi, 0., ep, e).x * amt * .7;
      vec2 r = rot(a) * (q - mo_j(id, fi, 1., ep, e) * cs * .05 * amt);
      vec2 b = abs(r) - s;
      d = abs(length(max(b, 0.)) + min(max(b.x, b.y), 0.));
    } else {
      float J = cs * .11 * amt;
      vec2 v0 = vec2(-s, -s) + mo_j(id, fi, 0., ep, e) * J;
      vec2 v1 = vec2( s, -s) + mo_j(id, fi, 1., ep, e) * J;
      vec2 v2 = vec2( s,  s) + mo_j(id, fi, 2., ep, e) * J;
      vec2 v3 = vec2(-s,  s) + mo_j(id, fi, 3., ep, e) * J;
      float d0 = mo_seg(q, v0, v1), d1 = mo_seg(q, v1, v2), d2 = mo_seg(q, v2, v3), d3 = mo_seg(q, v3, v0);
      if(kind > 1.5){
        vec4 m = step(hash22(id + fi * 3.1 + ep * .01).xyxy * vec4(1., 1., .7, .7) + vec4(0., 0., .15, .15), vec4(amt * .3));
        d0 += m.x; d1 += m.y; d2 += m.z; d3 += m.w;
      }
      d = min(min(d0, d1), min(d2, d3));
    }
    float ln = 1. - smoothstep(lw - px, lw + px, d);
    float lit = step(abs(fi - hl), .5);
    col += pal(c0 + fi / K * .3 + .5 * lit + fast * floor(u_beatPos) * .17) * ln * ((.12 + .6 * am2) * (1. - .4 * fi / K) + .8 * lit) * (1. + .5 * u_drop);
  }
  return col;
}`},
// ------------------------------------------------------------------ TG_SWEEPGRID: scanner lines / wavefronts cross a node grid; nodes light and ring as the scan passes
{ name: 'TG_SWEEPGRID', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.0, sec: 1.1, xf: [8, 1, 1, 0, 1, 0, 1], fb: .25, zoom: 1.0,
  flv: [.5, 1.3, .8], aff: [.5, .4, .3, .6, .7, .3, .5, .1], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
// beats since the scanner passed point x, and the distance from x to the scanner
vec2 sw_age(vec2 x, float sc, float W){
  float T = u_beatPos;
  if(sc < .5){
    float f1 = fract(T / 4.), u = (x.x + W) / (2. * W);
    float a1 = fract(f1 - u) * 4., a2 = fract(f1 - (1. - u)) * 4.;
    float xs1 = -W + 2. * W * f1;
    return vec2(min(a1, a2), min(abs(x.x - xs1), abs(x.x + xs1)));
  } else if(sc < 1.5){
    float ys = .5 - fract(T);
    return vec2(fract(T - (.5 - x.y)), abs(x.y - ys));
  } else if(sc < 2.5){
    float ep = floor(T / 4.);
    vec2 o = (hash22(vec2(ep, u_gene * 31.)) - .5) * vec2(2. * W * .7, .5);
    float Rm = W * 1.6;
    float rr = length(x - o);
    float ff = fract(T / 2.);
    return vec2(fract(ff - rr / Rm) * 2., abs(rr - ff * Rm));
  }
  vec2 dv = normalize(vec2(1., .55));
  float s = dot(x, dv), sm = W * .95 + .3;
  float ff = fract(T / 2.);
  return vec2(fract(ff - (s + sm) / (2. * sm)) * 2., abs(s - (-sm + 2. * sm * ff)));
}
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float sc = floor(hS(1.) * 4.);
  float pitch = .06 + .022 * floor(hS(2.) * 3.);
  float glyph = floor(hS(3.) * 3.);
  float link = floor(hS(4.) * 2.);
  float c0 = hS(5.);
  vec2 g = p / pitch;
  vec2 id = floor(g + .5);
  vec2 f = (g - id) * pitch;
  vec2 n = id * pitch;
  float fast = step(.45, u_hype);
  float act = step(hash21(id + floor(u_beatPos / mix(16., 4., fast)) * 7.31 + floor(u_gene * 41.)), .3 + .3 * u_build + .3 * u_drop);
  vec2 an = sw_age(n, sc, W), ap = sw_age(p, sc, W);
  float lit = act * exp(-an.x * 2.2);
  vec3 col = vec3(0.);
  float gs = pitch * (.13 + .08 * lit);
  float gd;
  if(glyph < .5) gd = max(min(abs(f.x), abs(f.y)), max(abs(f.x), abs(f.y)) - gs);
  else if(glyph < 1.5) gd = abs(length(f) - gs * .8);
  else gd = abs(max(abs(f.x), abs(f.y)) - gs * .7);
  float lw = .0015 + .001 * u_kick;
  float gl = 1. - smoothstep(lw - px, lw + px, gd);
  float dotn = 1. - smoothstep(.0014 - px, .0014 + px, length(f));
  vec3 nc = pal(c0 + hash21(id) * .2 + fast * floor(u_beatPos) * .29);
  col += nc * gl * act * (.22 + 1.4 * lit);
  col += pal(c0 + .5) * dotn * (1. - act) * .2;
  // hit ring expanding from lit nodes
  float ring = abs(length(f) - gs - an.x * pitch * .9);
  col += nc * (1. - smoothstep(.0012 - px, .0012 + px, ring)) * act * exp(-an.x * 4.) * .9 * step(length(f), pitch * .5);
  // lattice links lit right behind the scan
  if(link > .5){
    float ld = min(abs(f.x), abs(f.y));
    col += nc * (1. - smoothstep(.0008 - px, .0008 + px, ld)) * exp(-ap.x * 3.) * .45 * act;
  }
  // the scanner itself
  float sl = 1. - smoothstep(.0016 + .002 * u_kick - px, .0016 + .002 * u_kick + px, ap.y);
  col += pal(c0 + .25) * (sl * (1.1 + .6 * u_kick) + exp(-ap.y * 90.) * .18);
  col += pal(c0 + .25) * exp(-ap.x * 8.) * .05;
  return col;
}`},
// ------------------------------------------------------------------ TG_SHIFTGRID: tile grid whose rows / columns slide one cell per beat, an 8-beat palindrome that scrambles and solves itself
{ name: 'TG_SHIFTGRID', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 1, 1, 0, 0, 0, 0], fb: .12, zoom: 1.0,
  flv: [.5, 1.3, .6], aff: [.5, .45, .2, .6, .8, .2, .2, .2], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float sg_h(float a, float b){ return fract(sin(a * 12.9898 + b * 78.233 + u_gene * 37.7) * 43758.5453); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float R = 3. + floor(hS(1.) * 3.);
  float mset = floor(hS(2.) * 3.);          // rows only / columns only / both
  float motif = floor(hS(3.) * 3.);         // quarter arcs / bauhaus mix / diagonal hatch
  float c0 = hS(4.);
  float cs = .88 / R;
  float C = floor(2. * W * .96 / cs);
  vec2 g = vec2(p.x / cs + C * .5, p.y / cs + R * .5);
  float pc = px / cs;
  vec3 col = vec3(0.);
  // static registration crosses at the grid nodes
  vec2 nd = abs(fract(g + .5) - .5);
  float cr = max(min(nd.x, nd.y), max(nd.x, nd.y) - .06);
  vec2 gc = clamp(g, vec2(-.1), vec2(C, R) + .1);
  col += pal(c0 + .5) * (1. - smoothstep(.006 - pc, .006 + pc, cr)) * .3 * step(length(g - gc), .001);
  if(g.x < 0. || g.x >= C || g.y < 0. || g.y >= R) return col;
  float fast = step(.45, u_hype);
  float cyc = floor(u_beatPos / 8.), b = mod(u_beatPos, 8.);
  float j = floor(b);
  float e = smoothstep(0., mix(.4, .22, fast), fract(b));
  vec2 t = g;
  float moving = 0.;
  for(int k = 7; k >= 0; k--){
    float fk = float(k);
    if(fk > j) continue;
    float m = fk < 4. ? fk : 7. - fk;
    float typ = mset < .5 ? 0. : (mset < 1.5 ? 1. : step(.5, sg_h(cyc, m * 3. + 1.)));
    float idx = floor(sg_h(cyc, m * 3. + 2.) * (typ < .5 ? R : C));
    float dir = (sg_h(cyc, m * 3. + 3.) < .5 ? -1. : 1.) * (fk < 4. ? 1. : -1.);
    float amt = fk == j ? e : 1.;
    if(typ < .5){ if(floor(t.y) == idx){ t.x = mod(t.x - dir * amt, C); if(fk == j) moving = 1. - e * .5; } }
    else { if(floor(t.x) == idx){ t.y = mod(t.y - dir * amt, R); if(fk == j) moving = 1. - e * .5; } }
  }
  vec2 tid = floor(t), f = fract(t) - .5;
  float h = hash21(tid + floor(u_gene * 71.));
  float o = floor(h * 4.);
  vec2 r = f;
  if(o > .5) r = vec2(-f.y, f.x);
  if(o > 1.5) r = -f;
  if(o > 2.5) r = vec2(f.y, -f.x);
  float d;
  if(motif < .5){
    d = min(abs(length(r - .5) - .5), abs(length(r + .5) - .5));
  } else if(motif < 1.5){
    float s = floor(hash21(tid * 1.7 + 4.4 + floor(u_gene * 19.)) * 5.);
    if(s < .5) d = abs(length(r) - .3);
    else if(s < 1.5) d = max(abs(length(r + vec2(0., .2)) - .32), -(r.y + .2));
    else if(s < 2.5) d = abs(max(abs(r.x), abs(r.y)) - .28);
    else if(s < 3.5) d = max(min(abs(r.x), abs(r.y)), max(abs(r.x), abs(r.y)) - .3);
    else d = abs(length(r + .5) - .82);
    d = max(d, max(abs(r.x), abs(r.y)) - .47);
  } else {
    float u = (r.x + r.y) * .7071, nl = floor(hash21(tid * 2.3 + 1.1 + floor(u_gene * 29.)) * 3.);
    d = nl < .5 ? abs(u) : (nl < 1.5 ? abs(abs(u) - .17) : min(abs(u), abs(abs(u) - .3)));
    d = max(d, max(abs(r.x), abs(r.y)) - .5);
  }
  float lw = (motif > 1.5 ? .011 : .015) * (1. + .5 * u_kick);
  float ln = 1. - smoothstep(lw - pc, lw + pc, d);
  float par = mod(tid.x + tid.y, 2.);
  vec3 c = pal(c0 + .3 * par + fast * floor(u_beatPos) * .21);
  col += c * ln * (.6 + .9 * moving) * (1. + .5 * u_drop);
  // moving lane gets a thin frame
  float fr = abs(max(abs(f.x), abs(f.y)) - .5);
  col += pal(c0 + .15) * (1. - smoothstep(.008 - pc, .008 + pc, fr)) * moving * .35;
  return col;
}`},
// ------------------------------------------------------------------ TG_LASERCAGE: hyperboloids of straight laser lines between two rings; the twist snaps on the beat
{ name: 'TG_LASERCAGE', style: 'graphic', orient: true, energy: .6, cost: 2, prim: 1.0, sec: .9, xf: [8, 1, 1, 0, 0, 0, 0], fb: .3, zoom: 1.0,
  flv: [.7, 1.3, 1.0], aff: [.6, .55, .2, .6, .6, .4, .5, .2], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float lc_seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float lay = floor(hS(1.) * 3.);            // 3 standing cages / 5 standing cages / one lying laser tunnel
  float N = 12. + 6. * floor(hS(2.) * 3.);   // 12, 18, 24 beams
  float tw = floor(hS(3.) * 3.);             // twist program
  float c0 = hS(4.);
  float nC = lay < .5 ? 3. : (lay < 1.5 ? 5. : 1.);
  float cw = 2. * W / nC;
  float ci = floor((p.x + W) / cw);
  vec2 q = vec2(mod(p.x + W, cw) - cw * .5, p.y);
  float R = min(cw * .3, .28), H = .34;
  if(lay > 1.5){ q = vec2(p.y, -p.x); R = .3; H = W * .9; }
  float s = floor(u_beatPos) + smoothstep(0., .28, fract(u_beatPos));
  float twist, spin = u_mtime * .12 + ci * .9 + u_seed * 6.;
  if(tw < .5) twist = PI * (.5 + .45 * sin(s * PI * .5 + ci));
  else if(tw < 1.5){ twist = PI * .62; spin += s * TAU / N * 2. * (mod(ci, 2.) * 2. - 1.); }
  else { float s2 = floor(u_beatPos / 2.) + smoothstep(0., .3, fract(u_beatPos / 2.)); twist = PI * (.2 + .65 * (.5 - .5 * cos(s2 * PI))); }
  float tilt = lay > 1.5 ? .5 : .32;
  mat2 Rt = rot(tilt);
  float cd = 2.6, fs = lay > 1.5 ? 1.0 : 1.15;
  float fast = step(.45, u_hype);
  float cnt = N * (1. + step(.5, u_drop));
  float lw = .0014 + .0012 * u_kick;
  float acc = 0., hue = 0., dots = 0.;
  for(int i = 0; i < 48; i++){
    float fi = float(i); if(fi >= cnt) break;
    float sg = fi < N ? 1. : -1.;
    float th = mod(fi, N) / N * TAU + spin * sg;
    vec3 A = vec3(R * cos(th), H, R * sin(th));
    vec3 B = vec3(R * cos(th + twist * sg), -H, R * sin(th + twist * sg));
    A.yz = Rt * A.yz; B.yz = Rt * B.yz;
    vec2 a = A.xy * cd / (cd + A.z) * fs, b = B.xy * cd / (cd + B.z) * fs;
    float d = lc_seg(q, a, b);
    float depth = .55 + .45 * clamp(-(A.z + B.z) / (2. * R) * .5 + .5, 0., 1.);
    float ln = (1. - smoothstep(lw - px, lw + px, d)) * depth;
    acc += ln; hue += ln * (fi / cnt);
    dots = max(dots, (1. - smoothstep(.0035 - px, .0035 + px, min(length(q - a), length(q - b)))) * depth);
  }
  vec3 col = pal(c0 + hue / max(acc, 1e-3) * .35 + fast * floor(u_beatPos) * .37) * acc / (1. + .4 * acc) * (1.2 + .5 * u_kick + .4 * u_drop);
  col += pal(c0 + .5) * dots * (.8 + .5 * u_kick);
  return col;
}`},
// ------------------------------------------------------------------ TG_BLUEPRINT: a pen plotter draws a belt-drive schematic (pulleys, tangents, dimension lines), runs it, erases it
{ name: 'TG_BLUEPRINT', style: 'graphic', orient: true, energy: .4, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 0, 1, 0, 0, 0, 0], fb: .15, zoom: 1.0,
  flv: [.4, 1.2, .5], aff: [.4, .4, .2, .5, .5, .2, .3, .2], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec2 bp_seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return vec2(length(pa - ba * h), h); }
float bp_ln(float d, float w, float px){ return 1. - smoothstep(w - px, w + px, d); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float n = 3. + floor(hS(1.) * 3.);
  float lay = floor(hS(2.) * 3.);
  float deco = floor(hS(3.) * 3.);
  float c0 = hS(4.);
  float fast = step(.45, u_hype);
  float P = fract(u_beatPos / mix(16., 8., fast));
  float fade = 1. - smoothstep(.92, 1., P);
  float lw = .0016 + .001 * u_kick;
  vec3 col = vec3(0.);
  // blueprint dot grid + dash-dot centre line
  vec2 gg = abs(fract(p / .05 + .5) - .5) * .05;
  col += pal(c0 + .55) * bp_ln(length(gg), .0011, px) * .2;
  float s = floor(u_beatPos) + smoothstep(0., .3, fract(u_beatPos));
  float r0 = .12;
  vec2 cPrev = vec2(0.); float rPrev = 0.;
  for(int i = 0; i < 5; i++){
    float fi = float(i); if(fi >= n) break;
    float u = fi / (n - 1.);
    vec2 c = vec2((u - .5) * 2. * W * .8, 0.);
    if(lay < .5) c.y = (mod(fi, 2.) * 2. - 1.) * .1;
    else if(lay < 1.5) c.y = -.02;
    else c.y = -.14 + .24 * sin(u * PI);
    float r = (n > 4.5 ? .08 + .12 * hS(10. + fi) : .1 + .16 * hS(10. + fi));
    float pr = clamp((P - fi * .3 / n) / (.3 / n), 0., 1.);
    vec2 q = p - c;
    float rr = length(q);
    float a01 = fract(atan(q.x, q.y) / TAU + 1.);
    float rev = clamp((pr - a01) * TAU * rr / px + .5, 0., 1.);
    vec3 pc = pal(c0 + fi * .09);
    col += pc * bp_ln(abs(rr - r), lw, px) * rev * fade;
    float pr2 = clamp(pr * 2. - 1., 0., 1.);
    col += pc * bp_ln(abs(rr - r * .64), lw * .8, px) * clamp((pr2 - a01) * TAU * rr / px + .5, 0., 1.) * .7 * fade;
    // pen head
    if(pr > 0. && pr < 1.){
      vec2 hp = c + r * vec2(sin(pr * TAU), cos(pr * TAU));
      float hd = length(p - hp);
      col += pal(c0 + .25) * (bp_ln(hd, .004, px) + exp(-hd * 60.) * .4);
    }
    float done = step(1., pr) * fade;
    // construction cross through the centre
    float cx = min(max(abs(q.x), abs(q.y) - r * 1.3), max(abs(q.y), abs(q.x) - r * 1.3));
    float dash = step(.35, fract(dot(abs(q), vec2(1.)) / .03));
    col += pal(c0 + .5) * bp_ln(cx, .0008, px) * dash * .35 * step(0., pr) * fade;
    // hub and rotating decoration (belt ratio: big pulleys turn slower)
    float ang = s * PI / 4. * r0 / r;
    vec2 qq = rot(ang) * q;
    float hub = abs(rr - r * .13);
    float dd;
    if(deco < .5){
      float ns = 3. + mod(fi, 3.);
      float sec = TAU / ns, aa = atan(qq.y, qq.x);
      aa = mod(aa + sec * .5, sec) - sec * .5;
      dd = max(abs(sin(aa)) * rr, max(r * .13 - rr, rr - r * .64));
    } else if(deco < 1.5){
      float aa = atan(qq.y, qq.x) / TAU;
      dd = max(abs(rr - r * .82), -(.25 - abs(fract(aa * 16.) - .5)) * rr * TAU / 16.);
    } else {
      float aa = atan(qq.y, qq.x) / TAU * 36.;
      float tk = abs(fract(aa + .5) - .5) * TAU / 36. * rr;
      float big = step(abs(mod(floor(aa + .5), 9.)), .5);
      dd = max(tk, max(r - rr, rr - r * (1.07 + .06 * big)));
    }
    col += pc * bp_ln(min(hub, dd), lw * .8, px) * done * (.6 + .5 * u_kick);
    // diameter dimension under the pulley
    float dy = c.y - r - .05;
    float dm = max(abs(p.y - dy), abs(q.x) - r);
    float ticks = max(abs(abs(q.x) - r), abs(p.y - dy) - .012);
    float ext = max(abs(abs(q.x) - r), max(p.y - c.y, dy - .012 - p.y));
    col += pal(c0 + .5) * (bp_ln(min(dm, ticks), .0008, px) + bp_ln(ext, .0006, px) * step(.5, fract(p.y / .012)) * .6) * done * .55;
    // belt tangents to the previous pulley, drawn after the pulleys
    if(fi > .5){
      vec2 dvv = c - cPrev;
      float dl = length(dvv), aB = atan(dvv.y, dvv.x), phi = acos(clamp((rPrev - r) / dl, -1., 1.));
      float pb = clamp((P - .3 - (fi - 1.) * .15 / (n - 1.)) / (.15 / (n - 1.)), 0., 1.);
      for(int k = 0; k < 2; k++){
        float sgn = float(k) * 2. - 1.;
        vec2 nn = vec2(cos(aB + sgn * phi), sin(aB + sgn * phi));
        vec2 sh = bp_seg(p, cPrev + rPrev * nn, c + r * nn);
        float run = step(.45, fract(sh.y * dl / .03 - u_mtime * .8 * sgn));
        col += pal(c0 + .3) * bp_ln(sh.x, lw, px) * step(sh.y, pb) * mix(1., .4 + .6 * run, step(1., pb)) * fade;
      }
    }
    cPrev = c; rPrev = r;
  }
  return col * (1. + .5 * u_drop);
}`},
// ------------------------------------------------------------------ TG_SUBDIV: recursive Swiss-grid subdivision; one split level re-rolls per beat and slides into place; leaves carry Bauhaus motifs
{ name: 'TG_SUBDIV', style: 'graphic', orient: true, energy: .5, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 1, 1, 0, 0, 0, 0], fb: .12, zoom: 1.0,
  flv: [.4, 1.3, .6], aff: [.5, .45, .2, .6, .7, .2, .3, .2], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
float sd_h(float a, float b){ return fract(sin(a * 12.9898 + b * 78.233 + u_gene * 41.3) * 43758.5453); }
float sd_ratio(float id, float ep, float set){
  float h = sd_h(id, ep * 3.17 + 1.);
  if(set < .5) return (1. + floor(h * 3.)) / 4.;
  return h < .33 ? .382 : (h < .66 ? .5 : .618);
}
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float D = 4. + floor(hS(1.) * 3.);
  float rset = floor(hS(2.) * 2.);
  float fill = floor(hS(3.) * 3.);           // leaf motifs: bauhaus arcs / hatching / sequencer cells
  float c0 = hS(4.);
  vec2 lo = vec2(-W * .97, -.45), hi = vec2(W * .97, .45);
  vec2 bq = abs(p) - hi;
  float frame = abs(max(bq.x, bq.y));
  vec3 col = pal(c0) * (1. - smoothstep(.0028 - px, .0028 + px, frame)) * .8;
  if(bq.x > 0. || bq.y > 0.) return col;
  float fast = step(.45, u_hype);
  float bp = u_beatPos / mix(2., 1., fast);
  float ep = floor(bp), e = smoothstep(0., .3, fract(bp));
  float id = 1., line = 0., hot = 0.;
  for(int i = 0; i < 6; i++){
    float fi = float(i); if(fi >= D) break;
    vec2 sz = hi - lo;
    bool vert = fi < 1.5 ? true : sd_h(id, 9.) < (sz.x > sz.y ? .7 : .3);
    float k = ep - fi;
    float eN = floor(k / D), act = step(mod(k, D), .5);
    float r = mix(sd_ratio(id, eN - act, rset), sd_ratio(id, eN, rset), act > .5 ? e : 1.);
    float lwl = .0026 - fi * .00035 + .001 * u_kick;
    float sp, dd;
    if(vert){ sp = lo.x + sz.x * r; dd = abs(p.x - sp); if(p.x < sp){ hi.x = sp; id = id * 2.; } else { lo.x = sp; id = id * 2. + 1.; } }
    else    { sp = lo.y + sz.y * r; dd = abs(p.y - sp); if(p.y < sp){ hi.y = sp; id = id * 2.; } else { lo.y = sp; id = id * 2. + 1.; } }
    float l = 1. - smoothstep(lwl - px, lwl + px, dd);
    if(l > line){ line = l; hot = act * (1. - e); }
  }
  col += pal(c0 + .08 * hot) * line * (.75 + 1.2 * hot);
  // leaf motif
  vec2 lc = (lo + hi) * .5, lh = (hi - lo) * .5;
  vec2 q = p - lc;
  float hl = sd_h(id, 77.);
  float ins = .012;
  vec2 bb = abs(q) - (lh - ins);
  float box = length(max(bb, 0.)) + min(max(bb.x, bb.y), 0.);
  float inside = step(box, 0.);
  vec3 mc = pal(c0 + .35 + .25 * sd_h(id, 5.));
  float beat = floor(u_beatPos * (1. + fast));
  float seq = step(sd_h(id, beat * 1.31 + 3.), .14 + .1 * u_build + .2 * u_drop);
  if(fill < .5){
    float cn = floor(hl * 4.);
    vec2 corner = vec2(cn < 1.5 ? -1. : 1., mod(cn, 2.) < .5 ? -1. : 1.) * (lh - ins);
    float m = min(lh.x, lh.y) - ins;
    float rr = length(q - corner);
    float arc = min(abs(rr - m * 1.6), abs(rr - m * 1.2));
    arc = max(arc, box);
    col += mc * (1. - smoothstep(.0016 - px, .0016 + px, arc)) * step(hl, .6) * (.55 + .8 * seq);
  } else if(fill < 1.5){
    float ang = hl < .5 ? .7071 : -.7071;
    float u = (q.x + q.y * ang / .7071) * .7071;
    float hd = abs(fract(u / .022 + .5) - .5) * .022;
    col += mc * (1. - smoothstep(.0011 - px, .0011 + px, hd)) * inside * step(hl, .35 + .3 * seq) * (.35 + .6 * seq);
  } else {
    float nest = abs(fract(-box / .016) - .5) * .016;
    float lv = floor(-box / .016);
    float run = step(lv, 3.) * step(mod(lv - floor(u_beatPos * 4.), 4.), .5);
    col += mc * (1. - smoothstep(.0012 - px, .0012 + px, nest)) * inside * step(lv, 3.) * seq * (.35 + .9 * run);
  }
  col += mc * (1. - smoothstep(.0014 - px, .0014 + px, abs(box))) * seq * (.9 + .5 * u_kick);
  return col * (1. + .4 * u_drop);
}`},
// ------------------------------------------------------------------ TG_TUBES: stage LED tubes standing in a 3D room (corridor / curved wall / field), pixel-mapped chase programs step on the beat
{ name: 'TG_TUBES', style: 'graphic', orient: true, energy: .65, cost: 2, prim: 1.0, sec: .8, xf: [8, 0, 1, 0, 0, 0, 0], fb: .25, zoom: 1.0,
  flv: [.5, 1.4, 1.0], aff: [.65, .5, .3, .6, .8, .3, .4, .1], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float lay = floor(hS(1.) * 3.);
  float prog = floor(hS(2.) * 4.);
  float segN = 6. + 4. * floor(hS(3.) * 3.);
  float c0 = hS(4.);
  float fast = step(.45, u_hype);
  float pg = mod(prog + floor(u_beatPos / mix(8., 1., fast)), 4.);
  float f = 1.05, camY = .12;
  float yaw = .12 * sin(u_mtime * .05 + u_seed * 6.);
  float b = floor(u_beatPos), bf = fract(u_beatPos);
  vec3 col = vec3(0.);
  for(int i = 0; i < 40; i++){
    float fi = float(i);
    vec3 P; float idx;
    if(lay < .5){
      float rw = mod(fi, 4.), k = floor(fi / 4.);
      float zz = k * 1.2 + .6 * mod(rw, 2.) - u_mtime * .35;
      P = vec3((rw < 1.5 ? -1. : 1.) * (mod(rw, 3.) < .5 ? 1.8 : .7), 0., mod(zz, 12.) + .25); idx = k - floor(zz / 12.) * 10. + rw * .5;
    } else if(lay < 1.5){
      if(fi >= 26.) break;
      float a = (fi / 25. - .5) * 2.5;
      P = vec3(sin(a) * 2.4, 0., cos(a) * 2.4 - .6); idx = fi;
    } else {
      float cx = mod(fi, 8.), rz = floor(fi / 8.);
      P = vec3((cx - 3.5 + .5 * mod(rz, 2.)) * .62, 0., 1.5 + rz * .85); idx = cx + rz * 3.;
    }
    P.xz = rot(yaw) * P.xz;
    if(P.z < .2) continue;
    float sx = P.x / P.z * f;
    float hw = .014 / P.z * f;
    float dx = abs(p.x - sx);
    if(dx > hw * 6. + .01) continue;
    float yb = (-.55 - camY) / P.z * f, yt = (.55 - camY) / P.z * f;
    float v = (p.y - yb) / (yt - yb);
    float fog = exp(-P.z * .16) * smoothstep(.2, .8, P.z);
    float sI = floor(v * segN);
    float lit;
    if(pg < .5){ float hd = segN - 1. - mod(floor(u_beatPos * 4.) + idx, segN); lit = step(0., sI - hd) * exp(-(sI - hd) * .35); }
    else if(pg < 1.5) lit = step(sI, segN * (1. - .5 * bf) * (.45 + .55 * hash11(idx * 1.7 + b)) - .5);
    else if(pg < 2.5) lit = step(.5, mod(floor(v * 2.) + idx + b, 2.));
    else lit = exp(-abs(sI + .5 - (.5 + .42 * sin(idx * .7 + floor(u_beatPos * 2.) * .8)) * segN) * .4);
    lit = clamp(lit + .25 * u_kick, 0., 1.);
    float sv = fract(v * segN), dv = px / (yt - yb) * segN;
    float gap = smoothstep(.06, .06 + dv + .02, sv) * smoothstep(.94, .94 - dv - .02, sv);
    float core = 1. - smoothstep(hw * .55, hw * .55 + px, dx);
    float halo = exp(-dx / max(hw, px) * 1.2) * .22;
    float ins = smoothstep(yb - px, yb + px, p.y) * (1. - smoothstep(yt - px, yt + px, p.y));
    vec3 tc = pal(c0 + idx * .025 + sI / segN * .2 + fast * b * .29);
    col += tc * (core + halo) * ins * gap * (lit * 1.25 + .18) * fog;
    // floor reflection
    float vr = (yb - p.y) / (yt - yb);
    float rf = step(0., vr) * (1. - smoothstep(0., .35, vr));
    float sIr = floor(vr * segN);
    col += tc * core * rf * .14 * fog * step(sIr, segN * .5) * lit;
  }
  return col * (1. + .3 * u_drop);
}`},
// ------------------------------------------------------------------ TG_PIVOTS: long laser lines / rods rotating about pivots in 22.5 degree beat steps; crossings glint
{ name: 'TG_PIVOTS', style: 'graphic', orient: true, energy: .55, cost: 1, prim: 1.0, sec: 1.0, xf: [8, 1, 1, 0, 0, 0, 0], fb: .2, zoom: 1.0,
  flv: [.5, 1.3, .8], aff: [.55, .5, .2, .5, .7, .3, .4, .1], src: `
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
vec3 gen(vec2 p){
  float px = length(fwidth(p));
  float W = u_aspect * .5;
  float lay = floor(hS(1.) * 3.);            // a row on the horizon / two staggered rows / two star hubs
  float kind = floor(hS(2.) * 3.);           // infinite lines / short rods / long rays
  float rule = floor(hS(3.) * 3.);           // unison / alternating / canon over the 16ths
  float c0 = hS(4.);
  float N = lay < 1.5 ? 7. + 2. * floor(hS(5.) * 3.) : 12.;
  float fast = step(.45, u_hype);
  float acc = 0., hue = 0., piv = 0.;
  float lw = .0016 + .0014 * u_kick;
  for(int i = 0; i < 12; i++){
    float fi = float(i); if(fi >= N) break;
    vec2 c;
    float base = hash11(fi * 3.7 + floor(u_gene * 97.)) * PI;
    if(lay < .5) c = vec2((fi / (N - 1.) - .5) * 2. * W * .86, 0.);
    else if(lay < 1.5) c = vec2((fi / (N - 1.) - .5) * 2. * W * .86, mod(fi, 2.) < .5 ? -.24 : .24);
    else { c = vec2(mod(fi, 2.) < .5 ? -W * .48 : W * .48, 0.); base = floor(fi / 2.) * PI / 6.; }
    float bt = rule > 1.5 ? u_beatPos - fi / N : u_beatPos;
    float st = floor(bt) + smoothstep(0., .25, fract(bt));
    float dir = rule > .5 && rule < 1.5 ? mod(fi, 2.) * 2. - 1. : 1.;
    if(lay > 1.5) dir = mod(fi, 2.) * 2. - 1.;
    float a = base + dir * st * PI / 8. * (1. + fast);
    vec2 dv = vec2(cos(a), sin(a));
    vec2 q = p - c;
    float al = dot(q, dv), sd = dot(q, vec2(-dv.y, dv.x));
    float d = abs(sd);
    float L = kind < .5 ? 99. : (kind < 1.5 ? .24 + .16 * hash11(fi + 5.) : W * 1.2);
    if(kind > 1.5){ if(al < 0.) d = length(q); else if(al > L) d = length(q - dv * L); }
    else if(abs(al) > L) d = length(q - dv * clamp(al, -L, L));
    d = min(d, abs(d - .012 * u_drop) + (1. - u_drop));
    float ln = 1. - smoothstep(lw - px, lw + px, d);
    float fall = kind < .5 ? exp(-abs(al) * .45) : (kind > 1.5 ? exp(-max(al, 0.) * .6) : 1.);
    ln *= fall;
    float ext = (1. - smoothstep(.0007 - px, .0007 + px, abs(sd))) * exp(-abs(al) * .7) * .14 * step(.5, kind);
    acc += ln + ext; hue += (ln + ext) * fi / N;
    piv = max(piv, 1. - smoothstep(.0014 - px, .0014 + px, abs(length(q) - .013 - .007 * u_kick)));
  }
  vec3 col = pal(c0 + hue / max(acc, 1e-3) * .4 + fast * floor(u_beatPos) * .23) * min(acc, 1.) * (.9 + .4 * u_kick);
  col += pal(c0 + .5) * max(acc - 1., 0.) * 1.4;
  col += pal(c0 + .25) * piv;
  return col;
}`},
];

NEW.forEach(g => {
  g.flv = { psy: g.flv[0], techno: g.flv[1], peak: g.flv[2] };
  if(AEIOU.SMART) AEIOU.SMART.GEN[g.name] = g.aff;
  AEIOU.GENS.push(g);
});
})();
