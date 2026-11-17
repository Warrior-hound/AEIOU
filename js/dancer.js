// aeiou visualizer - NEON DANCERS: outline-only dance animations (assets/dancers/*.json, made by factory/dancer/extract.py).
// The outline points live in a small float texture (points x frames); the generator draws the outline as a neon tube with
// two trailing echoes. The dance is locked to the beat (one pass per 8 beats, ping-pong so it loops without a jump).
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
    const n = d.points, f = d.frames.length, buf = new Float32Array(n * f * 2);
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
uniform vec2 u_tdim;        // x = points per outline, y = frames (0 = not loaded yet)
vec2 dpt(int i, int f){ return texelFetch(u_tex, ivec2(i, f), 0).xy; }
float dseg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0., 1.); return length(pa - ba * h); }
// distance from p (figure units) to the outline at a continuous frame position
float dOutline(vec2 p, float fr){
  int N = int(u_tdim.x), F = int(u_tdim.y);
  int f0 = int(floor(fr)); float t = fr - float(f0); int f1 = min(f0 + 1, F - 1);
  float d = 1e9;
  vec2 prev = mix(dpt(0, f0), dpt(0, f1), t);
  for(int i = 2; i <= 200; i += 2){                       // every 2nd point: smooth enough, half the cost
    if(i > N) break;
    int k = i == N ? 0 : i;
    vec2 q = mix(dpt(k, f0), dpt(k, f1), t);
    d = min(d, dseg(p, prev, q)); prev = q;
  }
  return d;
}
float framePos(float beats){                              // ping-pong through the clip, locked to the beat
  float ph = fract(beats / 8.);
  return (1. - abs(1. - 2. * ph)) * (u_tdim.y - 1.);
}
vec3 dancerAt(vec2 q, float beatsOff, float hue){
  if(abs(q.x) > 1.25 || q.y > 1.15 || q.y < -1.1) return vec3(0.);   // outside the figure's box: nothing to draw
  float d = dOutline(q, framePos(u_beatPos + beatsOff));
  float fade = smoothstep(-.95, -.55, q.y);                // the clip is cropped at the thighs: the figure rises out of the dark
  float core = smoothstep(.022, .0, d), glow = .03 / (d + .03);
  vec3 c = pal(hue);
  return (c * core * (1.1 + .5 * u_kick) + c * glow * glow * .35) * fade;
}
vec3 gen(vec2 p){
  if(u_tdim.y < 1.) return vec3(0.);
  float s = 2.1;                                           // screen y -0.5..0.5 -> figure units (head +0.9, crop -0.9)
  vec2 q = p * s;
  float hue = .15 + .1 * sin(u_time * .2);
  vec3 col = dancerAt(q, 0., hue);
  col += .45 * dancerAt(q, -.5, hue + .33);                // echoes: where the dancer was half a beat / a beat ago
  col += .22 * dancerAt(q, -1., hue + .66);
  if(fract(u_gene * 7.31) > .55){                          // sometimes a trio: two mirrored dancers either side, a beat behind
    vec2 l = vec2(-(q.x + 1.55), q.y) * 1.25, r = vec2(-(q.x - 1.55), q.y) * 1.25;
    col += .7 * dancerAt(l, -1., hue + .5) + .7 * dancerAt(r, -1., hue + .5);
  }
  return col;
}`;
// one generator per dancer file; showpiece = rare special moment, always alone on stage
['dance1'].forEach(nm => {
  DN.load(nm);
  A.GENS.push({ name: 'DANCER_' + nm.toUpperCase(), style: 'graphic', energy: .7, cost: 2, prim: .4, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0],
    fb: .25, zoom: 1.0, orient: true, showpiece: true, dancer: nm, flv: { psy: .6, techno: .8, peak: .8 }, src: SRC });
});
})();
