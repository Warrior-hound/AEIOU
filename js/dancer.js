// aeiou visualizer - NEON DANCERS: an ORIGINAL 3D neon figure (bikini, no face) dancing real MOTION CAPTURE from the CMU
// Graphics Lab Motion Capture Database (17 joints per frame: assets/dancers/*_pose.json, made by factory/dancer/mocap.py). The joints live in a
// small float texture (joints x frames). The dance is locked to the beat (one pass per 8 beats, ping-pong: loops without a jump).
window.AEIOU = window.AEIOU || {};
(function(){
const A = AEIOU;
const DN = {
  data: {}, texs: {},
  load(name){
    if(this.data[name] !== undefined) return;
    this.data[name] = null;
    fetch('assets/dancers/' + name + '.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(d => { if(d && d.frames && d.frames.length) this.data[name] = d; }).catch(() => {});
  },
  // float texture: x = point index, y = frame; RG = outline x / y (figure units)
  tex(gl, name){
    if(this.texs[name]) return this.texs[name];
    const d = this.data[name]; if(!d) return null;
    const n = d.points, f = d.frames.length, k = d.dims || 2, buf = new Float32Array(n * f * 3);   // 17 joints x frames, RGB = x y z
    d.frames.forEach((fr, j) => { for(let i = 0; i < n; i++) for(let c = 0; c < 3; c++) buf[(j * n + i) * 3 + c] = c < k ? fr[i * k + c] : 0; });
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB32F, n, f, 0, gl.RGB, gl.FLOAT, buf);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return (this.texs[name] = { t, w: n, h: f });
  },
  ready(name){ return !!this.data[name]; }
};
A.DANCERS = DN;

const SRC = `
uniform sampler2D u_tex;
uniform vec2 u_tdim;        // x = 17 joints, y = frames (0 = not loaded yet); texel RGB = joint x y z
// An ORIGINAL 3D neon dancer: a sculpted body (rounded 3D forms, real proportions) posed by motion capture, ray-marched and
// drawn as neon light where the surface turns away from the eye (silhouettes + inner edges), bikini drawn onto the 3D surface.
vec3 J(int j, float fr){ int F = int(u_tdim.y), f0 = int(floor(fr)), f1 = min(f0 + 1, F - 1); float t = fr - float(f0);
  return mix(texelFetch(u_tex, ivec2(j, f0), 0).xyz, texelFetch(u_tex, ivec2(j, f1), 0).xyz, t); }
float framePos(float beats){ return mod(beats * 15., u_tdim.y - 1.); }      // the captured dance at its natural pace, locked to the tempo
float smin(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
float sdCap(vec3 p, vec3 a, vec3 b, float ra, float rb){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0., 1.); return length(pa - ba * h) - mix(ra, rb, h); }
float sdEll(vec3 p, vec3 r){ float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.) / max(k1, 1e-6); }
// the pose for this pixel
vec3 P0, LS, RS, LE, RE, LW, RW, LH, RH, LK, RK, LA, RA, MS, MH, UP, SD, FW, HC;
bool TRIO;
void setPose(float fr){
  P0 = J(0, fr); LS = J(5, fr); RS = J(6, fr); LE = J(7, fr); RE = J(8, fr); LW = J(9, fr); RW = J(10, fr);
  LH = J(11, fr); RH = J(12, fr); LK = J(13, fr); RK = J(14, fr); LA = J(15, fr); RA = J(16, fr);
  MS = (LS + RS) * .5; MH = (LH + RH) * .5;
  UP = normalize(MS - MH + vec3(0., 1e-4, 0.));
  FW = normalize(cross(LS - RS + vec3(1e-4, 0., 0.), UP)); SD = cross(UP, FW);
  HC = P0 + UP * .05;
}
vec3 loc(vec3 p, vec3 c){ vec3 q = p - c; return vec3(dot(q, SD), dot(q, UP), dot(q, FW)); }
// Body dimensions: ANSUR II (US Army 2012 anthropometric survey, 1,986 women) MEAN values, scaled so shoulder-to-hip = 0.55
// (chest 0.151x0.139, navel-level waist 0.168x0.12, hips 0.199x0.131 half-breadth x half-depth; limb radii from circumferences)
float body(vec3 p){
  if(TRIO) p.x -= 1.35 * clamp(floor(p.x / 1.35 + .5), -1., 1.);          // a trio: the same dancer either side
  vec3 hc = HC + UP * .02;
  float d = sdEll(loc(p, hc), vec3(0.083, 0.126, 0.107));            // head (no face)
  d = smin(d, sdCap(p, MS + UP * .02, hc - UP * .09, 0.059, 0.059), .03);   // neck
  float tor = sdEll(loc(p, MH + UP * 0.365), vec3(0.151, 0.12, 0.139));      // chest (bust level)
  tor = smin(tor, sdEll(loc(p, MH + UP * 0.151), vec3(0.168, 0.11, 0.12)), .08);   // waist (navel level)
  tor = smin(tor, sdEll(loc(p, MH + UP * 0.0), vec3(0.199, 0.11, 0.131)), .08);    // hips (trochanter level)
  tor = smin(tor, sdEll(loc(p, MS - UP * .03), vec3(0.151, .07, 0.111)), .08);    // upper chest under the shoulders
  d = smin(d, tor, .05);
  d = smin(d, sdCap(p, LS, RS, 0.052, 0.052), .06);                     // shoulders
  d = smin(d, sdCap(p, LS, LE, 0.052, 0.044649999999999995), .03); d = smin(d, sdCap(p, LE, LW, 0.044649999999999995, 0.028), .02);
  d = smin(d, sdCap(p, RS, RE, 0.052, 0.044649999999999995), .03); d = smin(d, sdCap(p, RE, RW, 0.044649999999999995, 0.028), .02);
  d = smin(d, length(p - (LW + (LW - LE) * .16)) - 0.031, .02); d = smin(d, length(p - (RW + (RW - RE) * .16)) - 0.031, .02);
  d = smin(d, sdCap(p, LH, LK, 0.11, 0.072), .06); d = smin(d, sdCap(p, LK, LA, 0.067, 0.039), .03);   // thighs, calves
  d = smin(d, sdCap(p, RH, RK, 0.11, 0.072), .06); d = smin(d, sdCap(p, RK, RA, 0.067, 0.039), .03);
  d = smin(d, sdCap(p, LA, LA + FW * 0.207 - UP * .04, 0.039, 0.023), .02);
  d = smin(d, sdCap(p, RA, RA + FW * 0.207 - UP * .04, 0.039, 0.023), .02);
  return d;
}
vec3 nrm(vec3 p){ const vec2 e = vec2(.002, -.002);
  return normalize(e.xyy * body(p + e.xyy) + e.yyx * body(p + e.yyx) + e.yxy * body(p + e.yxy) + e.xxx * body(p + e.xxx)); }
// bikini on the 3D surface: > 0 inside the piece (signed, so its edge can be drawn as a line)
float topF(vec3 p){ vec3 q = loc(p, MH + UP * 0.365); return min(.05 - abs(q.y + .01), .24 - length(q.xz)); }
float botF(vec3 p){ vec3 q = loc(p, MH); return min(min(.05 - q.y, q.y - -0.071 + .02 - .55 * abs(q.x)), .27 - length(q.xz)); }
vec3 gen(vec2 p){
  if(u_tdim.y < 1.) return vec3(0.);
  setPose(framePos(u_beatPos));
  TRIO = fract(u_gene * 7.31) > .6;
  float a = .65 * sin(u_time * .09 + u_gene * 6.28);                      // the camera slowly orbits the dancer
  vec3 ro = vec3(p * 2.35 + vec2(0., -.02), 3.), rd = vec3(0., 0., -1.);
  mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a)); ro.xz = R * ro.xz; rd.xz = R * rd.xz;
  float t = 1.6, dm = 9., hit = 0.;
  for(int i = 0; i < 72; i++){
    vec3 q = ro + rd * t; float d = body(q);
    dm = min(dm, d);
    if(d < .0015){ hit = 1.; break; }
    t += d * .92; if(t > 4.6) break;
  }
  float hue = .1 + .08 * sin(u_time * .17);
  vec3 cB = pal(hue), cO = pal(hue + .42);
  float pulse = 1. + .45 * u_kick;
  vec3 col = cB * .9 * pow(.022 / (max(dm, 0.) + .022), 2.) * (1. - hit);   // neon halo just outside the silhouette
  if(hit > 0.){
    vec3 q = ro + rd * t, n = nrm(q);
    float rim = 1. - abs(dot(n, rd));
    float edge = smoothstep(.45, .85, rim);                                // neon where the surface turns away: outline + inner edges
    vec3 qq = q; if(TRIO) qq.x -= 1.35 * clamp(floor(q.x / 1.35 + .5), -1., 1.);
    float ft = topF(qq), fb = botF(qq), inO = max(step(0., ft), step(0., fb));
    float oEdge = max(smoothstep(.009, 0., abs(ft)) * step(-.01, ft) * step(0., .24 - length(loc(qq, MH + UP * 0.365).xz)),
                      smoothstep(.009, 0., abs(fb)) * step(0., .27 - length(loc(qq, MH).xz)));
    col = cB * (edge * 1.5 + .03) * (1. - inO) + cO * (edge * 1.5 + .12) * inO + cO * oEdge * 1.3;
  }
  return col * pulse;
}`;
// one generator per dancer file; showpiece = rare special moment, always alone on stage
['cmu05_06_pose', 'cmu05_10_pose'].forEach(nm => {   // CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), lab-recorded dance
  DN.load(nm);
  A.GENS.push({ name: 'DANCER_' + nm.replace('_pose', '').replace('cmu05_', '').toUpperCase(), style: 'graphic', energy: .7, cost: 2, prim: .4, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0],
    fb: .25, zoom: 1.0, orient: true, showpiece: true, dancer: nm, flv: { psy: .6, techno: .8, peak: .8 }, src: SRC });
});
})();
