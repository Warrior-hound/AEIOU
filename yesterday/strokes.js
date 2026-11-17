// aeiou visualizer - NEON DRAWINGS: stroke library + instanced capsule renderer + animated drawing generators
// Library: assets/drawings/library.json (+ optional assets/drawings/claude/library.json), format in assets/drawings/FORMAT.md
// Renderer: one instanced quad per segment; the fragment shader computes the distance to its segment ->
// crisp anti-aliased neon core + tight halo, MAX blending (no bright beads at joints), arc-length reveal window.
window.AEIOU = window.AEIOU || {};

(function(){
const A = AEIOU;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const hash = x => { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

const VS = `#version 300 es
layout(location = 0) in vec2 a_corner;
layout(location = 1) in vec4 i_ab;
layout(location = 2) in vec4 i_s;            // s_a, s_b, stroke index, visible
uniform mat3 u_m;
uniform float u_aspect;
uniform vec4 u_view;
uniform vec2 u_res;
uniform float u_rad;
uniform float u_shatter;
uniform float u_seed;
out vec2 v_px;
flat out vec2 v_a;
flat out vec2 v_b;
flat out vec4 v_s;
vec2 toPx(vec2 w){ vec2 uv = w / vec2(u_aspect, 1.) + .5; uv = (uv - u_view.xy) / u_view.zw; return uv * u_res; }
float h(float n){ return fract(sin(n * 12.9898 + u_seed * 78.233) * 43758.5453); }
void main(){
  vec2 a = i_ab.xy, b = i_ab.zw;
  if(u_shatter > 0.){
    float id = float(gl_InstanceID);
    vec2 mid = (a + b) * .5;
    vec2 dir = normalize(mid + (vec2(h(id), h(id + 7.)) - .5) * 1.2 + 1e-4);
    float ang = (h(id + 3.) - .5) * 7. * u_shatter;
    vec2 off = dir * u_shatter * (.3 + h(id + 11.) * 1.4);
    mat2 r = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
    a = mid + r * (a - mid) + off; b = mid + r * (b - mid) + off;
  }
  vec2 A = toPx((u_m * vec3(a, 1.)).xy), B = toPx((u_m * vec3(b, 1.)).xy);
  vec2 d = B - A; float L = length(d);
  vec2 t = L > 1e-4 ? d / L : vec2(1., 0.), n = vec2(-t.y, t.x);
  vec2 P = mix(A, B, a_corner.x * .5 + .5) + t * a_corner.x * u_rad + n * a_corner.y * u_rad;
  v_px = P; v_a = A; v_b = B; v_s = i_s;
  gl_Position = vec4(P / u_res * 2. - 1., 0., 1.);
}`;
const FS = `#version 300 es
precision highp float;
in vec2 v_px;
flat in vec2 v_a;
flat in vec2 v_b;
flat in vec4 v_s;
uniform vec3 u_col;
uniform float u_core;
uniform float u_glow;
uniform float u_alpha;
uniform vec3 u_rev;          // reveal window: s0, s1, softness
uniform float u_head;
uniform float u_fail;
uniform float u_failAmt;
out vec4 o;
void main(){
  vec2 pa = v_px - v_a, ba = v_b - v_a;
  float hh = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.);
  float d = length(pa - ba * hh);
  float s = mix(v_s.x, v_s.y, hh);
  float rev = smoothstep(u_rev.x - u_rev.z, u_rev.x, s) * (1. - smoothstep(u_rev.y, u_rev.y + u_rev.z, s));
  float vis = v_s.w * rev * (abs(v_s.z - u_fail) < .5 ? u_failAmt : 1.);
  if(vis <= 0.001) discard;
  float core = 1. - smoothstep(u_core * .5 - .6, u_core * .5 + .6, d);
  float halo = exp(-d / u_glow) * .5;
  float head = u_head * exp(-abs(s - u_rev.y) * 70.);
  vec3 c = u_col * (core * 1.25 + halo) + vec3(1.) * core * (.25 + head * 1.5);
  o = vec4(c * vis * u_alpha, 1.);
}`;

const ST = {
  gl: null, P: null, U: {}, ready_: false, lib: [], byTag: {}, recent: [], cornerBuf: null, cache: new Map(), morph: null,
  init(gl){
    this.gl = gl;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if(!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error('strokes', gl.getShaderInfoLog(x)); return x; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
    if(!gl.getProgramParameter(p, gl.LINK_STATUS)){ console.error('strokes link', gl.getProgramInfoLog(p)); return; }
    this.P = p;
    ['u_m', 'u_aspect', 'u_view', 'u_res', 'u_rad', 'u_shatter', 'u_seed', 'u_col', 'u_core', 'u_glow', 'u_alpha', 'u_rev', 'u_head', 'u_fail', 'u_failAmt'].forEach(n => this.U[n] = gl.getUniformLocation(p, n));
    this.cornerBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.cornerBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const load = url => fetch(url, { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
    Promise.all([load('assets/drawings/library.json'), load('assets/drawings/claude/library.json')]).then(([a, b]) => {
      [a, b].forEach(L => { if(L && Array.isArray(L.drawings)) L.drawings.forEach(d => this._add(d)); });
      this.ready_ = this.lib.length > 0;
    });
  },
  ready(){ return this.ready_ && !!this.P; },
  _add(d){
    if(!d || !Array.isArray(d.strokes) || !d.strokes.length) return;
    if(/[^a-z0-9-]/.test(String(d.name || '')) || /(^|-)[a-z0-9](-|$)/.test(String(d.name || ''))) return;   // no-text rule on names
    const segs = [];
    d.strokes.forEach((st, si) => { for(let k = 0; k + 5 < st.length; k += 3) segs.push(st[k], st[k + 1], st[k + 3], st[k + 4], st[k + 2], st[k + 5], si, 1); });
    if(segs.length < 16 || segs.length > 8 * 900) return;
    const idx = this.lib.length;
    this.lib.push({ id: d.id || ('d' + idx), name: d.name, tags: d.tags || [], segs: new Float32Array(segs), n: segs.length / 8, nStrokes: d.strokes.length, strokes: d.strokes });
    (d.tags || []).forEach(t => (this.byTag[t] = this.byTag[t] || []).push(idx));
  },
  _vao(i){
    let e = this.cache.get(i); if(e) return e;
    const gl = this.gl, d = this.lib[i];
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cornerBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, d.segs, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(2, 1);
    gl.bindVertexArray(null);
    e = { vao, vb, n: d.n }; this.cache.set(i, e);
    if(this.cache.size > 160){ const k = this.cache.keys().next().value; const o = this.cache.get(k); gl.deleteVertexArray(o.vao); gl.deleteBuffer(o.vb); this.cache.delete(k); }
    return e;
  },
  // pool of drawings for a layer, by flavor tags, avoiding recently used ones
  pickPool(flavor, n){
    const tagsFor = { psy: ['organic', 'cosmic', 'creature', 'psy'], techno: ['techno', 'object', 'symbol'], peak: null, gathering: ['cosmic', 'organic', 'symbol'] }[flavor || 'peak'];
    let cand = tagsFor ? [...new Set(tagsFor.flatMap(t => this.byTag[t] || []))] : this.lib.map((_, i) => i);
    if(!cand.length) cand = this.lib.map((_, i) => i);
    const fresh = cand.filter(i => this.recent.indexOf(i) < 0);
    const src = fresh.length >= n ? fresh : cand;
    const out = [];
    for(let k = 0; k < n && src.length; k++){ const j = (Math.random() * src.length) | 0; out.push(src.splice(j, 1)[0]); }
    out.forEach(i => { this.recent.push(i); }); while(this.recent.length > 120) this.recent.shift();
    return out;
  },

  // ------------------------------------------------------------ public drawing API (also for the mapping layer)
  // begin(target or null, w, h, view, aspect) ... draw(...) ... end(R)
  begin(fbo, w, h, view, aspect, clear){
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h);
    if(clear){ gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    gl.useProgram(this.P);
    gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform1f(this.U.u_aspect, aspect); gl.uniform4fv(this.U.u_view, view); gl.uniform2f(this.U.u_res, w, h);
    this._h = h;
  },
  // drawing index, opts: {x, y, sx, sy, rot, col:[r,g,b], core (px@1080), glow (px@1080), alpha, rev:[s0,s1,soft], head, fail, failAmt, shatter, seed}
  draw(i, o){
    const gl = this.gl, e = this._vao(i), k = this._h / 1080;
    const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0), sx = o.sx === undefined ? o.s : o.sx, sy = o.sy === undefined ? o.s : o.sy;
    gl.uniformMatrix3fv(this.U.u_m, false, new Float32Array([c * sx, s * sx, 0, -s * sy, c * sy, 0, o.x || 0, o.y || 0, 1]));
    const core = (o.core || 2.4) * k, glow = (o.glow || 5) * k;
    gl.uniform1f(this.U.u_core, core); gl.uniform1f(this.U.u_glow, glow); gl.uniform1f(this.U.u_rad, core * .5 + glow * 3.2);
    gl.uniform3fv(this.U.u_col, o.col || [0, 1, 1]); gl.uniform1f(this.U.u_alpha, o.alpha === undefined ? 1 : o.alpha);
    const r = o.rev || [0, 1, .002]; gl.uniform3f(this.U.u_rev, r[0], r[1], r[2] || .002);
    gl.uniform1f(this.U.u_head, o.head || 0); gl.uniform1f(this.U.u_fail, o.fail === undefined ? -1 : o.fail); gl.uniform1f(this.U.u_failAmt, o.failAmt === undefined ? 1 : o.failAmt);
    gl.uniform1f(this.U.u_shatter, o.shatter || 0); gl.uniform1f(this.U.u_seed, o.seed || 0);
    gl.bindVertexArray(e.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, e.n);
  },
  // morph between two drawings (same point count), m = 0..1
  drawMorph(ia, ib, m, o){
    const gl = this.gl, N = 360;
    const pa = this._resampled(ia, N), pb = this._resampled(ib, N);
    if(!this.morph){
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cornerBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, N * 32, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(1, 1);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(2, 1);
      gl.bindVertexArray(null);
      this.morph = { vao, vb, data: new Float32Array(N * 8) };
    }
    const D = this.morph.data, e = ease(m);
    for(let k = 0; k < N; k++){
      const a0 = k * 3, a1 = (k + 1) * 3;
      const x0 = pa[a0] + (pb[a0] - pa[a0]) * e, y0 = pa[a0 + 1] + (pb[a0 + 1] - pa[a0 + 1]) * e;
      const x1 = pa[a1] + (pb[a1] - pa[a1]) * e, y1 = pa[a1 + 1] + (pb[a1 + 1] - pa[a1 + 1]) * e;
      const visA = pa[a1 + 2], visB = pb[a1 + 2];               // pen-down flags
      D.set([x0, y0, x1, y1, k / N, (k + 1) / N, 0, visA + (visB - visA) * e], k * 8);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.morph.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D);
    const saved = this.cache; const fake = { vao: this.morph.vao, n: N };
    this.cache = new Map([[-1, fake]]); try { this.draw(-1, o); } finally { this.cache = saved; }
  },
  _resampled(i, N){
    const d = this.lib[i]; if(d._rs && d._rs.N === N) return d._rs.p;
    // walk all strokes as one path with invisible pen-up jumps; N+1 points as [x, y, penDownToHere]
    const pts = [];
    d.strokes.forEach(st => { for(let k = 0; k < st.length; k += 3) pts.push([st[k], st[k + 1], k > 0 ? 1 : 0]); });
    const cum = [0]; for(let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]) * (pts[k][2] ? 1 : .15));
    const T = cum[cum.length - 1] || 1, out = new Float32Array((N + 1) * 3);
    let j = 0;
    for(let k = 0; k <= N; k++){
      const t = k / N * T; while(j < cum.length - 2 && cum[j + 1] < t) j++;
      const f = clamp((t - cum[j]) / Math.max(cum[j + 1] - cum[j], 1e-6), 0, 1), p0 = pts[j], p1 = pts[Math.min(j + 1, pts.length - 1)];
      out[k * 3] = p0[0] + (p1[0] - p0[0]) * f; out[k * 3 + 1] = p0[1] + (p1[1] - p0[1]) * f; out[k * 3 + 2] = p1[2];
    }
    d._rs = { N, p: out }; return out;
  },
  end(R){ const gl = this.gl; gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.bindVertexArray(R ? R.vao : null); },

  // ------------------------------------------------------------ generators
  drawGen(R, gdef, L, st, view, aspect, target){
    if(!this.ready()){ const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); gl.viewport(0, 0, target.w, target.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return; }
    const pool = L.pool && L.pool.length ? L.pool : (L._pool || (L._pool = this.pickPool(st.flavor || 'peak', 12)));
    const pal = st.pal, P = t => [0, 1, 2].map(c => Math.max(0, pal[0][c] + pal[1][c] * Math.cos(6.2831853 * (pal[2][c] * t + pal[3][c]))));
    const bp = st.beatCount + st.beat, t = st.t, W = aspect * .5, k = st.L && st.L[0] ? (st.L[0].kick || 0) : (st.kick || 0);
    const pk = j => pool[((j % pool.length) + pool.length) % pool.length];
    const core = 2.3 + 2.2 * k, glow = 4.5 + 3 * k;
    this.begin(target.f, target.w, target.h, view, aspect, true);
    const D = (i, o) => this.draw(i, Object.assign({ core, glow, seed: L.seed || 0 }, o));
    switch(gdef.mode){
      case 'drawon': {
        const bar = Math.floor(bp / 4), ph = (bp % 4) / 4;
        const flick = ph > .8 ? (.55 + .45 * (hash(Math.floor(t * 24)) > .3 ? 1 : 0)) : 1;
        D(pk(bar), { x: 0, y: 0, s: .46, col: P(.0), rev: [0, ease(ph * 1.7), .004], head: ph < .6 ? 1 : 0, alpha: flick * (1 - ease((ph - .9) * 10)) });
        D(pk(bar - 1), { x: -W * .62, y: 0, s: .2, col: P(.5), alpha: .35 });
        D(pk(bar + 1), { x: W * .62, y: 0, s: .2, col: P(.5), alpha: .35 * ease(ph * 4) });
        break;
      }
      case 'sign': {
        const n = aspect > 2.6 ? 5 : 3;
        for(let i = 0; i < n; i++){
          const x = (i / (n - 1) - .5) * W * 1.55, id = pk(Math.floor(bp / 16) + i), d = this.lib[id];
          const buzz = .82 + .18 * hash(Math.floor(t * 60) + i * 7);
          const failing = hash(Math.floor(t * .5) + i * 13) > .72;
          D(id, { x, y: 0, s: .26, col: P(i % 2 ? .5 : 0), alpha: buzz, fail: failing ? Math.floor(hash(Math.floor(t * .5) + i) * d.nStrokes) : -1,
                  failAmt: hash(Math.floor(t * 18) + i) > .5 ? .15 : 1, core: core * (1 + .6 * k), glow: glow * (1 + .8 * k) });
        }
        break;
      }
      case 'morph': {
        const bar = Math.floor(bp / 4), ph = (bp % 4) / 4, m = ease((ph - .75) * 4);
        this.drawMorph(pk(bar), pk(bar + 1), m, { x: 0, y: 0, s: .46, col: P(.0), core, glow, seed: L.seed || 0 });
        this.drawMorph(pk(bar), pk(bar + 1), m, { x: -W * .62, y: 0, s: .2, col: P(.5), alpha: .45, core, glow });
        this.drawMorph(pk(bar), pk(bar + 1), m, { x: W * .62, y: 0, s: .2, col: P(.5), alpha: .45, core, glow });
        break;
      }
      case 'parade': {
        const per = 2.2 * W / 9;
        for(let j = 0; j < 10; j++){
          const kb = Math.floor(bp) - j, x = W * 1.1 - (bp - kb) * per;
          if(x < -W * 1.15) continue;
          const hop = .06 * Math.exp(-st.beat * 6) * (j === 0 ? 0 : 1);
          D(pk(kb), { x, y: -.05 + hop, s: .15, col: P(kb % 2 ? .5 : 0), rot: Math.sin(bp * .5 + j) * .08 });
        }
        break;
      }
      case 'rain': {
        const swarm = (L.seed || 0) > .5;
        for(let i = 0; i < 34; i++){
          const h1 = hash(i * 1.7 + 3), h2 = hash(i * 2.3 + 9), h3 = hash(i * 3.1 + 1);
          let x, y;
          if(swarm){ const a = t * (.15 + .2 * h3) + i * 2.39996; const r = .12 + .33 * h2; x = Math.cos(a) * r * W * 1.6; y = Math.sin(a) * r; }
          else { x = (h1 - .5) * 2 * W; y = .58 - ((h2 + t * (.05 + .07 * h3) * (1 + st.energy)) % 1) * 1.16; }
          D(pk(i), { x, y, s: .04 + .04 * h3, rot: t * (h1 - .5) * 1.5, col: P(h1 * .5), alpha: .55 + .45 * k * (i % 3 === 0 ? 1 : .3), core: core * .8, glow: glow * .8 });
        }
        break;
      }
      case 'coin': {
        const ang = Math.PI * (Math.floor(bp) + ease(st.beat * 2.5));
        const c = Math.cos(ang), id = pk(Math.floor((bp + .3) / 4));
        D(id, { x: 0, y: 0, sx: .44 * c, sy: .44 * (.94 + .06 * Math.abs(c)), col: P(c > 0 ? 0 : .5) });
        [-1, 1].forEach((sgn, j) => { const c2 = Math.cos(ang + 1.2 * sgn); D(pk(Math.floor(bp / 4) + 3 + j), { x: sgn * W * .62, y: 0, sx: .18 * c2, sy: .18, col: P(.5), alpha: .5 }); });
        break;
      }
      case 'kaleido': {
        const N = 8 + 2 * Math.floor((L.seed || 0) * 3), id = pk(Math.floor(bp / 8)), R1 = .3 * (1 + .06 * k);
        for(let i = 0; i < N; i++){
          const a = i / N * 6.2831853 + t * .1;
          D(id, { x: Math.cos(a) * R1, y: Math.sin(a) * R1, s: .075, rot: a - Math.PI / 2, col: P(i % 2 ? .5 : 0) });
        }
        for(let i = 0; i < N / 2; i++){
          const a = i / (N / 2) * 6.2831853 - t * .17;
          D(pk(Math.floor(bp / 8) + 1), { x: Math.cos(a) * .14, y: Math.sin(a) * .14, s: .05, rot: a + Math.PI / 2, col: P(.5), alpha: .8 });
        }
        break;
      }
      case 'shatter': {
        const sh = Math.max(st.drop || 0, .12 * (st.snare || 0)) * 1.4;
        D(pk(Math.floor(bp / 8)), { x: 0, y: 0, s: .46, col: P(0), shatter: sh, seed: Math.floor(bp / 8) * .37 });
        D(pk(Math.floor(bp / 8) + 1), { x: -W * .62, y: 0, s: .2, col: P(.5), alpha: .45, shatter: sh * .8, seed: 3.1 });
        D(pk(Math.floor(bp / 8) + 2), { x: W * .62, y: 0, s: .2, col: P(.5), alpha: .45, shatter: sh * .8, seed: 5.7 });
        break;
      }
      case 'giant': {
        const id = pk(Math.floor(bp / 32)), tr = (bp % 16) / 16;
        const o = { x: 0, y: 0, sx: W * .9, sy: .46, col: P(0), core: core * 1.2, glow: glow * 1.3 };
        D(id, Object.assign({}, o, { alpha: .14 }));
        D(id, Object.assign({}, o, { rev: [tr - .22, tr, .06], head: 1, alpha: 1 }));
        break;
      }
    }
    this.end(R);
  }
};

// ------------------------------------------------------------ generator definitions (cheap: layer happily over patterns)
const G = (name, mode, o) => ({ name, strokes: true, mode, style: o.style || 'graphic', energy: o.e, cost: 1, prim: o.prim || .9, sec: o.sec || 1.3,
  xf: [1, 0, 0, 0, 0, 0, 0], fb: o.fb === undefined ? .3 : o.fb, zoom: o.zoom || 1.0, orient: true, flv: { psy: o.flv[0], techno: o.flv[1], peak: o.flv[2] }, aff: o.aff });
const NEW = [
  G('DRAW_ON', 'drawon', { e: .5, flv: [1, 1, .8], aff: [.5, .6, .2, .3, .5, .3, .4, .6], fb: .35 }),
  G('NEON_SIGN', 'sign', { e: .55, flv: [.8, 1.1, .9], aff: [.5, .6, .4, .4, .7, .2, .4, .4], fb: .2 }),
  G('MORPH', 'morph', { e: .5, flv: [1.2, .9, .8], aff: [.5, .6, .2, .4, .5, .4, .4, .7], fb: .4 }),
  G('PARADE', 'parade', { e: .65, flv: [.9, 1, 1], aff: [.6, .7, .3, .5, .8, .2, .3, .5], fb: .25 }),
  G('DRAW_RAIN', 'rain', { e: .55, flv: [1.1, .8, 1], aff: [.5, .6, .3, .8, .5, .3, .4, .6], fb: .45 }),
  G('COIN_SPIN', 'coin', { e: .6, flv: [.8, 1.1, 1], aff: [.6, .6, .3, .3, .8, .2, .4, .3], fb: .3 }),
  G('DRAW_KALEIDO', 'kaleido', { e: .5, flv: [1.3, .8, .9], aff: [.5, .6, .2, .6, .5, .4, .3, .7], fb: .4 }),
  G('SHATTER', 'shatter', { e: .8, flv: [1, 1, 1.3], aff: [.8, .6, .5, .5, .7, .3, .5, .4], fb: .35 }),
  G('GIANT', 'giant', { e: .25, flv: [1.2, .9, .5], aff: [.25, .5, .2, .2, .3, .3, .5, .6], fb: .4, prim: 1.0, sec: .9 })
];
NEW.forEach(g => { if(A.SMART) A.SMART.GEN[g.name] = g.aff; A.GENS.push(g); });
A.STROKES = ST;
})();
