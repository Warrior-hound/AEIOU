// aeiou visualizer - FIERY OM (ॐ): the sacred Om symbol as a neon outline with flames rising off its edges and embers drifting up.
// The glyph comes from the system's Devanagari font, turned into a signed distance field (texture) once at load.
// A showpiece (rare, alone on stage: some drops / the ` key), only while the music is psychedelic (psy flavour).
window.AEIOU = window.AEIOU || {};
(function(){
const A = AEIOU, N = 256;
// 1D squared distance transform (Felzenszwalb) used for an exact Euclidean distance field
function edt1d(f, n){
  const d = new Float32Array(n), v = new Int32Array(n), z = new Float32Array(n + 1); let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for(let q = 1; q < n; q++){
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while(s <= z[k]){ k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  k = 0; for(let q = 0; q < n; q++){ while(z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
  return d;
}
function edt(inside){                                   // squared distance to the nearest 'inside' pixel
  const g = new Float32Array(N * N), col = new Float32Array(N);
  for(let i = 0; i < N * N; i++) g[i] = inside[i] ? 0 : 1e20;
  for(let x = 0; x < N; x++){ for(let y = 0; y < N; y++) col[y] = g[y * N + x]; const d = edt1d(col, N); for(let y = 0; y < N; y++) g[y * N + x] = d[y]; }
  for(let y = 0; y < N; y++){ const d = edt1d(g.subarray(y * N, y * N + N), N); g.set(d, y * N); }
  return g;
}
const OM = {
  sdf: null, t: null, ok: false,
  build(){
    try {
      const c = document.createElement('canvas'); c.width = c.height = N;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = `${Math.round(N * .7)}px "Nirmala UI", "Mangal", "Kokila", "Aparajita", sans-serif`;
      x.fillText('ॐ', N / 2, N * .54);
      const px = x.getImageData(0, 0, N, N).data, ins = new Uint8Array(N * N); let ink = 0;
      for(let i = 0; i < N * N; i++){ ins[i] = px[i * 4] > 127 ? 1 : 0; ink += ins[i]; }
      if(ink < N * N * .03) return;                      // no Devanagari font: skip rather than draw a box
      const out = edt(ins), inn = edt(ins.map(v => 1 - v));
      const s = new Float32Array(N * N);
      for(let i = 0; i < N * N; i++) s[i] = (Math.sqrt(out[i]) - Math.sqrt(inn[i])) / N;   // signed, in glyph-square units (< 0 inside)
      this.sdf = s; this.ok = true;
    } catch(e){ console.error('om', e); }
  },
  tex(gl){
    if(this.t) return this.t;
    if(!this.sdf) this.build();
    if(!this.ok) return null;
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, N, N, 0, gl.RED, gl.FLOAT, this.sdf);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return (this.t = { t, w: N, h: N });
  },
  ready(){ if(!this.sdf && !this.tried){ this.tried = true; this.build(); } return this.ok; }
};
A.OM = OM;

A.GENS.push({ name: 'OM_FIRE', style: 'psy', energy: .8, cost: 2, prim: .4, sec: 0, xf: [1, 0, 0, 0, 0, 0, 0], fb: .12, zoom: 1.0, orient: true,
  showpiece: true, glyph: 'om', flv: { psy: 1.2, techno: .7, peak: 1 }, src: `
uniform sampler2D u_tex;
uniform vec2 u_tdim;                       // 0 until the glyph field exists
float hS(float k){ return fract(sin(k * 91.37 + u_gene * 17.13) * 43758.5453); }
// signed distance to the Om glyph (glyph-square units, < 0 inside), bilinear from the field texture
float omD(vec2 q){
  vec2 uv = vec2(q.x, -q.y) + .5;
  if(any(lessThan(uv, vec2(0.))) || any(greaterThan(uv, vec2(1.)))) return .5;
  vec2 f = uv * 256. - .5, i = floor(f), w = f - i;
  ivec2 a = ivec2(clamp(i, vec2(0.), vec2(255.))), b = ivec2(clamp(i + 1., vec2(0.), vec2(255.)));
  float s00 = texelFetch(u_tex, a, 0).r, s10 = texelFetch(u_tex, ivec2(b.x, a.y), 0).r, s01 = texelFetch(u_tex, ivec2(a.x, b.y), 0).r, s11 = texelFetch(u_tex, b, 0).r;
  return mix(mix(s00, s10, w.x), mix(s01, s11, w.x), w.y);
}
vec3 fireRamp(float v){ return mix(mix(vec3(.55, .02, 0.), vec3(1., .32, 0.), smoothstep(.0, .5, v)), vec3(1., .85, .3), smoothstep(.55, 1., v)); }
vec3 gen(vec2 p){
  if(u_tdim.x < 1.) return vec3(0.);
  float t = u_mtime, px = length(fwidth(p));
  float sc = .74 + .03 * sin(t * .3) + .03 * u_kick;
  float a = .45 * sin(t * .13 + hS(1.) * 6.);              // a slow 3D turn (the glyph narrows as it turns)
  vec2 q = vec2(p.x / max(cos(a), .35), p.y + .03) / sc;
  q.x *= 1. + .12 * q.x * sin(a);                         // a touch of perspective
  float d = omD(q);
  // flames: sample the glyph BELOW this point through turbulence - points above an edge catch fire
  float heat = 0.;
  float roar = .85 + .5 * u_kick + 1.2 * u_drop + .6 * u_build;
  for(int i = 1; i <= 5; i++){
    float fi = float(i), off = fi * .028 * roar;
    vec2 w = vec2((fbm(vec2(q.x * 7., q.y * 4. - t * 2.2 + fi)) - .5) * .06 * fi, -off);
    float inside = 1. - smoothstep(-.004, .012, omD(q + w));
    float n = fbm(vec2(q.x * 11. + fi * 1.7, q.y * 5. - t * 3.8));
    float tongue = smoothstep(.4 + fi * .045, .64 + fi * .03, n + .18 - abs(fract(q.x * 9. + .3 * sin(t + fi)) - .5) * .35);   // separate licking tongues
    heat += inside * tongue * (1. - fi / 6.5);
  }
  vec3 col = fireRamp(clamp(heat * .8, 0., 1.)) * heat * 1.25;
  // the neon outline (palette colour) + a faint inner glow
  vec3 c = pal(.05 + .1 * sin(t * .2));
  col += c * (smoothstep(px * 2. + .002, 0., abs(d)) * 1.3 + .004 / (abs(d) + .004) * .25) * (1. + .5 * u_kick);
  col += vec3(1., .4, .05) * smoothstep(.0, -.03, d) * .06;
  // embers drifting up around the symbol
  vec2 e = vec2(p.x * 18., p.y * 18. - t * 2.5);
  vec2 ci = floor(e), cf = fract(e) - .5;
  float r = hash21(ci + 7.);
  if(r > .955){ vec2 o = (hash22(ci) - .5) * .6; float ed = length(cf - o); col += vec3(1., .5, .1) * smoothstep(.12, 0., ed) * smoothstep(.75, .1, abs(p.x) / max(u_aspect * .5, .1)) * .8; }
  return col;
}` });
})();
