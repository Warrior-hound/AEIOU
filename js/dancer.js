// aeiou visualizer - NEON DANCERS: an ORIGINAL stylised neon figure (crop top + shorts, no face) whose MOVEMENT comes from a
// reference clip (17 joint positions per frame: assets/dancers/*_pose.json, made by factory/dancer/pose.py). The joints live in a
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
    const n = d.points, f = d.frames.length, buf = new Float32Array(n * f * 2);   // n = 17 joints (pose data)
    d.frames.forEach((fr, j) => buf.set(fr.slice(0, n * 2), j * n * 2));
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, n, f, 0, gl.RG, gl.FLOAT, buf);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return (this.texs[name] = { t, w: n, h: f });
  },
  ready(name){ return !!this.data[name]; }
};
A.DANCERS = DN;

const SRC = `
uniform sampler2D u_tex;
uniform vec2 u_tdim;        // x = 17 joints, y = frames (0 = not loaded yet)
// an ORIGINAL stylised neon dancer (crop top + shorts); only the MOVEMENT comes from the reference clip
vec2 J(int j, float fr){ int F = int(u_tdim.y), f0 = int(floor(fr)), f1 = min(f0 + 1, F - 1); float t = fr - float(f0);
  return mix(texelFetch(u_tex, ivec2(j, f0), 0).xy, texelFetch(u_tex, ivec2(j, f1), 0).xy, t); }
float sdCap(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0., 1.); return length(pa - ba * h) - mix(ra, rb, h); }
float smin(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
float framePos(float beats){ float ph = fract(beats / 8.); return (1. - abs(1. - 2. * ph)) * (u_tdim.y - 1.); }
// body / crop top / shorts as distance fields
void figure(vec2 p, float beats, out float body, out float top, out float shorts){
  float fr = framePos(beats);
  float bp = exp(-fract(beats) * 4.), sd = mod(floor(beats), 2.) * 2. - 1.;
  p.y -= .025 * bp;                                                       // a little bounce on every beat
  vec2 ls = J(5, fr), rs = J(6, fr), le = J(7, fr), re = J(8, fr), lw = J(9, fr), rw = J(10, fr), lh = J(11, fr), rh = J(12, fr), no = J(0, fr);
  vec2 ms = (ls + rs) * .5, mh = (lh + rh) * .5;
  // legs (the clip has none): weight shifts side to side, the knee of the stepping leg bends on the beat
  vec2 lk = lh + vec2(.02 + .04 * sd, -.37 + .05 * bp * max(sd, 0.)), rk = rh + vec2(-.02 + .04 * sd, -.37 + .05 * bp * max(-sd, 0.));
  vec2 la = lk + vec2(-.01 - .02 * sd, -.37), ra = rk + vec2(.01 - .02 * sd, -.37);
  vec2 hc = no + vec2(0., .05);
  float d = length(p - hc) - .115;                                         // head (no face: a neon figure, not a person)
  d = smin(d, sdCap(p, ms, hc - vec2(0., .1), .04, .035), .03);            // neck
  d = smin(d, sdCap(p, ls, rs, .055, .055), .05);                          // shoulders
  d = smin(d, sdCap(p, ms, mh, .13, .115), .06);                           // torso
  d = smin(d, sdCap(p, lh, rh, .09, .09), .05);                            // hips
  d = smin(d, sdCap(p, ls, le, .05, .04), .03); d = smin(d, sdCap(p, le, lw, .04, .03), .02); d = smin(d, length(p - lw) - .04, .02);
  d = smin(d, sdCap(p, rs, re, .05, .04), .03); d = smin(d, sdCap(p, re, rw, .04, .03), .02); d = smin(d, length(p - rw) - .04, .02);
  d = smin(d, sdCap(p, lh, lk, .08, .055), .04); d = smin(d, sdCap(p, lk, la, .055, .035), .03);
  d = smin(d, sdCap(p, rh, rk, .08, .055), .04); d = smin(d, sdCap(p, rk, ra, .055, .035), .03);
  body = d;
  // loose crop top with short sleeves (ends above the waist)
  float t = sdCap(p, ms + vec2(0., .01), mix(ms, mh, .55), .155, .14);
  t = smin(t, sdCap(p, ls, rs, .07, .07), .04);
  t = smin(t, sdCap(p, ls, mix(ls, le, .4), .07, .062), .03); t = smin(t, sdCap(p, rs, mix(rs, re, .4), .07, .062), .03);
  top = t;
  // shorts
  float s = sdCap(p, lh + vec2(0., .03), rh + vec2(0., .03), .105, .105);
  s = smin(s, sdCap(p, lh, mix(lh, lk, .42), .1, .085), .03); s = smin(s, sdCap(p, rh, mix(rh, rk, .42), .1, .085), .03);
  shorts = s;
}
float nline(float d, float w){ return smoothstep(w, 0., abs(d)); }
float nglow(float d){ float g = .025 / (abs(d) + .025); return g * g; }
vec3 dancer(vec2 q, float beats, float hue, float amt){
  if(abs(q.x) > .85 || q.y > 1. || q.y < -1.05) return vec3(0.);
  float b, t, s; figure(q, beats, b, t, s);
  float skin = step(0., t - .004) * step(0., s - .004);                    // the body's outline only where the clothes don't cover it
  vec3 cB = pal(hue), cT = pal(hue + .33), cS = pal(hue + .62);
  vec3 col = cB * (nline(b, .011) * 1.1 + nglow(b) * .25) * skin;
  col += cT * (nline(t, .012) * 1.2 + nglow(t) * .3) + cT * .05 * step(t, 0.);   // top: outline + a faint fill
  col += cS * (nline(s, .012) * 1.2 + nglow(s) * .3) + cS * .05 * step(s, 0.);
  return col * amt * (1. + .4 * u_kick);
}
vec3 echoOf(vec2 q, float beats, float hue, float amt){                    // a trailing ghost: just the silhouette
  if(abs(q.x) > .85 || q.y > 1. || q.y < -1.05) return vec3(0.);
  float b, t, s; figure(q, beats, b, t, s);
  return pal(hue) * nline(min(b, min(t, s)), .01) * amt;
}
vec3 gen(vec2 p){
  if(u_tdim.y < 1.) return vec3(0.);
  vec2 q = p * 1.9;
  float hue = .12 + .1 * sin(u_time * .2);
  vec3 col = dancer(q, u_beatPos, hue, 1.);
  col += echoOf(q, u_beatPos - .5, hue + .5, .35) + echoOf(q, u_beatPos - 1., hue + .75, .18);
  if(fract(u_gene * 7.31) > .55){                                          // sometimes a trio, the side dancers a beat behind
    col += .75 * dancer(vec2(-(q.x + 1.25), q.y) * 1.15, u_beatPos - 1., hue + .5, 1.);
    col += .75 * dancer(vec2(-(q.x - 1.25), q.y) * 1.15, u_beatPos - 1., hue + .5, 1.);
  }
  return col;
}`;
// one generator per dancer file; showpiece = rare special moment, always alone on stage
[].forEach(nm => {                      // motion files go here, e.g. 'stock1_pose' (from a clip cleared for reuse)
  DN.load(nm);
  A.GENS.push({ name: 'DANCER_' + nm.replace('_pose', '').toUpperCase(), style: 'graphic', energy: .7, cost: 2, prim: .4, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0],
    fb: .25, zoom: 1.0, orient: true, showpiece: true, dancer: nm, flv: { psy: .6, techno: .8, peak: .8 }, src: SRC });
});
})();
