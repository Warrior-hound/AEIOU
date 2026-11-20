// aeiou visualizer - WebGL2 renderer
// per view: gen layers (A1 full-res, A2 half-res, B1, B2) -> comp (blend + transition + feedback)
//           -> fx (glitch/sort/edge/sparkle/invert) -> bloom (1/4, 1/8) -> final (to a canvas rect)
window.AEIOU = window.AEIOU || {};

(function(){
const A = AEIOU;

function makeTextImage(text){
  const W = 2048, H = 512, letters = text.split('');
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const font = '900 360px "Arial Black", "Segoe UI Black", Impact, "Helvetica Neue", Arial, sans-serif';
  const draw = (mode) => {
    const c = mk(), x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
    x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineJoin = 'round';
    if(mode === 'glow') x.filter = 'blur(26px)';
    for(let i = 0; i < letters.length; i++){
      const cx = (i + 0.5) / letters.length * W, cy = H * 0.53;
      if(mode === 'stroke'){ x.lineWidth = 9; x.strokeText(letters[i], cx, cy); }
      else { x.fillText(letters[i], cx, cy); if(mode === 'glow') x.fillText(letters[i], cx, cy); }
    }
    return x.getImageData(0, 0, W, H).data;
  };
  const f = draw('fill'), g = draw('glow'), s = draw('stroke');
  const out = new ImageData(W, H);
  for(let i = 0; i < W * H; i++){
    out.data[i * 4] = f[i * 4]; out.data[i * 4 + 1] = g[i * 4]; out.data[i * 4 + 2] = s[i * 4]; out.data[i * 4 + 3] = 255;
  }
  return out;
}

class Renderer {
  constructor(canvas){
    this.canvas = canvas;
    const attrs = { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false,
      preserveDrawingBuffer: false, powerPreference: 'high-performance', desynchronized: true };
    const gl = canvas.getContext('webgl2', attrs);
    if(!gl) throw new Error('WebGL2 is not available in this browser.');
    this.gl = gl;
    this.errors = [];
    this.hdr = !!gl.getExtension('EXT_color_buffer_float');
    this.timerExt = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.queries = []; this.gpuMs = null;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    this.vs = this._shader(gl.VERTEX_SHADER, A.VS);
    this.post = {};
    for(const k in A.POST) this.post[k] = this._program(A.POST[k], 'post:' + k);
    // LAZY + BACKGROUND shader compiles (start-up used to compile all ~500 pattern programs at once and then force every one with a
    // draw - the page froze for many seconds, again in every output window / Studio). Now a pattern program is created when it is
    // first wanted or by the background queue (tick(), a few per frame), and readiness is polled WITHOUT blocking via
    // KHR_parallel_shader_compile (COMPLETION_STATUS_KHR, Khronos extension; MDN WebGL best practices: don't query compile/link status
    // before it completes). genOk() is true only for finished programs, so the director never waits on a shader.
    this.par = gl.getExtension('KHR_parallel_shader_compile');
    this.gens = A.GENS.map(g => g.strokes ? { stroke: true, ok: true, checked: true, name: g.name, u: {} } : { lazy: true, p: null, name: g.name, checked: false, ok: false, u: {} });
    this.compQ = []; this.compNext = 0; this.compMs = 100;
    { const C = A.COMPILE_COST || {}, k = 543 / 2035;            // background order: cheapest first (js/compile_cost.js; missing = source length x median ms/char)
      const cost = i => { const g = A.GENS[i]; return C[g.name] !== undefined ? C[g.name] : (g.src || '').length * k; };
      this.order = A.GENS.map((g, i) => i).filter(i => this.gens[i].lazy).sort((a, b) => cost(a) - cost(b)); }
    this.fftTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.fftTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(256));
    this._params();
    this.textTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.textTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, makeTextImage('AEIOU'));
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    this._params();
    this.waveTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.waveTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 1024, 64, 0, gl.RGBA, gl.FLOAT, new Float32Array(1024 * 64 * 4));
    this._params(); this.waveRow = 0; this.waveSeq = -1;
    this.pipes = [{}, {}];
    this.lost = false;
    this.info = '';
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; this.errors.push('WebGL context lost - reload the page (F5)'); });
  }

  _params(){
    const gl = this.gl;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  _shader(type, src){ const gl = this.gl, s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  _program(fsSrc, name){
    const gl = this.gl, fs = this._shader(gl.FRAGMENT_SHADER, fsSrc), p = gl.createProgram();
    gl.attachShader(p, this.vs); gl.attachShader(p, fs); gl.linkProgram(p);
    return { p, fs, name, checked: false, ok: false, u: {} };
  }
  check(P){
    if(P.checked) return P.ok;
    const gl = this.gl;
    P.checked = true;
    P.ok = !!gl.getProgramParameter(P.p, gl.LINK_STATUS);
    if(!P.ok){
      const msg = 'Shader "' + P.name + '" failed: ' + (gl.getShaderInfoLog(P.fs) || '') + (gl.getProgramInfoLog(P.p) || '');
      this.errors.push(msg); console.error(msg);
    }
    return P.ok;
  }
  checkAll(){ let ok = true; for(const k in this.post) ok = this.check(this.post[k]) && ok; this.gens.forEach(P => { if(P.p && !P.lazy) ok = this.check(P) && ok; }); return ok; }
  // ---- lazy pattern programs
  _start(i){ const P = this.gens[i]; if(!P || !P.lazy || P.p) return; const g = A.GENS[i]; const Q = this._program('#version 300 es\n' + A.COMMON + g.src + A.GEN_MAIN, g.name); P.p = Q.p; P.fs = Q.fs; }
  ready(P){
    if(!P) return false; if(P.stroke) return true; if(!P.p) return false; if(P.checked) return P.ok;
    if(this.par && !this.gl.getProgramParameter(P.p, this.par.COMPLETION_STATUS_KHR)) return false;   // still compiling: never block
    if(P.t0 !== undefined) this.compMs += ((performance.now() - P.t0) - this.compMs) * .2;   // learn how long a compile takes (tick: cache hits -> go fast)
    return this.check(P);
  }
  want(i){ const P = this.gens[i]; if(P && P.lazy && !P.p && !P.q){ P.q = 1; this.compQ.push(i); } }
  prioritize(idx){ idx.forEach(i => this.want(i)); }
  prime(idx){ idx.forEach(i => this._start(i)); idx.forEach(i => { const P = this.gens[i]; if(P && P.p) this.check(P); }); }   // start-up set: compiled now (blocking, small)
  tick(){                                                       // background queue, gentle: the CPU-heavy part (ANGLE -> HLSL -> D3D compiler) must never be felt
    const now = performance.now(), dt = now - (this.lastTick || now); this.lastTick = now;
    if(dt > 25) this.calmUntil = now + 600;                     // a slow frame (< 40 fps): back off for a moment
    const calm = now < (this.calmUntil || 0) && now - (this.lastStart || 0) < 2000;   // ...but never stall: on a machine that is always slow, one every 2 s
    let pend = 0;
    if(this.par){ for(const P of this.gens) if(P.lazy && P.p && !P.checked){ if(!this.ready(P)) pend++; } }   // poll first (non-blocking), so finished ones free their slot
    else { const P = this.gens.find(P => P.lazy && P.p && !P.checked); if(P){ if(!calm){ this.check(P); this.lastStart = now; } return; } }   // no extension: finish one (blocking) when frames are smooth
    const cheap = this.par && this.compMs < 30;                // compiles finishing within ~2 frames = Chrome's shader cache is serving them: go fast
    const capR = window.AE_COMPCAP || 16;                      // measured on the RTX 5080 laptop, idle GPU: 2 -> all in 170 s, 8 -> 66 s, 16 -> 51 s with 1 slow frame in 21k, 32 -> 54 s with 46 stutters (AE_COMPCAP: test override)
    let n = cheap ? 6 : 1; const cap = cheap ? Math.max(12, capR) : capR;   // one new start per frame
    if(pend >= cap || calm) return; n = Math.min(n, cap - pend);
    while(n > 0){
      let i = this.compQ.length ? this.compQ.shift() : -1;
      if(i < 0){ while(this.compNext < this.order.length && this.gens[this.order[this.compNext]].p) this.compNext++; if(this.compNext >= this.order.length) return; i = this.order[this.compNext]; }
      const P = this.gens[i]; if(P && P.lazy && !P.p){ this._start(i); P.t0 = now; this.lastStart = now; n--; }
    }
  }
  compiledCount(){ let c = 0, t = 0; for(const P of this.gens){ if(P.stroke) continue; t++; if(P.checked && P.ok) c++; } return [c, t]; }
  genOk(i){ const P = this.gens[i]; if(!P) return false; if(P.lazy && !P.p){ this.want(i); return false; } return this.ready(P); }

  _loc(P, n){ let l = P.u[n]; if(l === undefined) l = P.u[n] = this.gl.getUniformLocation(P.p, n); return l; }
  _f(P, n, v){ this.gl.uniform1f(this._loc(P, n), v); }
  _i(P, n, v){ this.gl.uniform1i(this._loc(P, n), v); }
  _v2(P, n, a, b){ this.gl.uniform2f(this._loc(P, n), a, b); }
  _v3(P, n, a){ this.gl.uniform3f(this._loc(P, n), a[0], a[1], a[2]); }
  _v4(P, n, a){ this.gl.uniform4f(this._loc(P, n), a[0], a[1], a[2], a[3]); }

  _target(w, h){
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    const mk = hdr => hdr ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null)
                          : gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    mk(this.hdr); this._params();
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && this.hdr){ this.hdr = false; mk(false); }
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { t, f, w, h };
  }
  _ensurePipe(pipe, rw, rh){
    rw = Math.max(16, Math.round(rw)); rh = Math.max(16, Math.round(rh));
    if(pipe.key === rw + 'x' + rh) return;
    const gl = this.gl;
    if(pipe.T) for(const k in pipe.T){ gl.deleteTexture(pipe.T[k].t); gl.deleteFramebuffer(pipe.T[k].f); }
    const h2w = Math.round(rw / 2), h2h = Math.round(rh / 2);
    pipe.T = {
      a1: this._target(rw, rh), a2: this._target(h2w, h2h), b1: this._target(rw, rh), b2: this._target(h2w, h2h),
      f0: this._target(rw, rh), f1: this._target(rw, rh), fx: this._target(rw, rh),
      q4a: this._target(Math.max(4, Math.round(rw / 4)), Math.max(4, Math.round(rh / 4))),
      q4b: this._target(Math.max(4, Math.round(rw / 4)), Math.max(4, Math.round(rh / 4))),
      q8a: this._target(Math.max(2, Math.round(rw / 8)), Math.max(2, Math.round(rh / 8))),
      q8b: this._target(Math.max(2, Math.round(rw / 8)), Math.max(2, Math.round(rh / 8))),
      lum: this._target(64, 32)
    };
    gl.bindTexture(gl.TEXTURE_2D, pipe.T.lum.t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    pipe.key = rw + 'x' + rh; pipe.cur = 0; pipe.rw = rw; pipe.rh = rh;
  }
  _bind(unit, tex){ const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); }
  _draw(target, rect){
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.f : null);
    if(rect) gl.viewport(rect[0], rect[1], rect[2], rect[3]);
    else if(target) gl.viewport(0, 0, target.w, target.h);
    else gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  _gen(L, st, view, aspect, target){
    if(L && A.GENS[L.g] && A.GENS[L.g].strokes){                  // neon drawing generators (instanced strokes)
      if(A.STROKES && A.STROKES.P) A.STROKES.drawGen(this, A.GENS[L.g], L, st, view, aspect, target);
      else { const g2 = this.gl; g2.bindFramebuffer(g2.FRAMEBUFFER, target.f); g2.viewport(0, 0, target.w, target.h); g2.clearColor(0, 0, 0, 1); g2.clear(g2.COLOR_BUFFER_BIT); }
      return;
    }
    const gl = this.gl, P = L ? this.gens[L.g] : null;
    if(P && P.lazy && !P.p) this.want(L.g);                        // forced pick of a pattern not compiled yet: queue it, black meanwhile
    if(!P || !this.ready(P)){
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); gl.viewport(0, 0, target.w, target.h);
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); return;
    }
    gl.useProgram(P.p);
    this._bind(0, this.fftTex); this._bind(1, this.textTex);
    this._i(P, 'u_fft', 0); this._i(P, 'u_text', 1);
    this._bind(3, this.waveTex); this._i(P, 'u_wave', 3); this._f(P, 'u_waveRow', this.waveRow);
    this._v2(P, 'u_res', target.w, target.h);
    this._v4(P, 'u_view', view);
    this._f(P, 'u_aspect', aspect);
    this._f(P, 'u_time', st.t);
    this._f(P, 'u_mtime', st.mt * L.speed + L.seed * 100 + (L.tOff || 0));
    this._f(P, 'u_beat', st.beat);
    this._f(P, 'u_beatCount', st.beatCount);
    this._f(P, 'u_beatPos', st.beatCount + st.beat);
    this._f(P, 'u_tryMotion', st.tryMotion || 0);
    this._f(P, 'u_kick', L.kick); this._f(P, 'u_bass', L.bass); this._f(P, 'u_mid', L.mid); this._f(P, 'u_high', L.high);
    this._f(P, 'u_snare', st.snare); this._f(P, 'u_hat', st.hat);
    { const vo = st.voice; this._f(P, 'u_voice', vo ? vo.p : 0); this._f(P, 'u_vowel', vo ? vo.v : -1); this._v4(P, 'u_vowelMix', vo ? vo.mix : [.2, .2, .2, .2]); this._f(P, 'u_vowelU', vo ? vo.u : .2); }
    this._f(P, 'u_level', st.level); this._f(P, 'u_energy', st.energy);
    this._f(P, 'u_drop', st.drop); this._f(P, 'u_build', st.build); this._f(P, 'u_calm', st.calm); this._f(P, 'u_hype', st.hype || 0);
    this._f(P, 'u_seed', L.seed); this._f(P, 'u_gene', L.gene != null ? L.gene : L.seed); this._f(P, 'u_neon', L.neon || 0); this._f(P, 'u_neonAmt', L.neonAmt != null ? L.neonAmt : 1); this._f(P, 'u_bpm', st.bpm);
    const pl = L.pal || st.pal;
    this._v3(P, 'u_palA', pl[0]); this._v3(P, 'u_palB', pl[1]); this._v3(P, 'u_palC', pl[2]); this._v3(P, 'u_palD', pl[3]);
    this._i(P, 'u_xf', L.xf); this._f(P, 'u_xn', L.xn); this._f(P, 'u_xrot', L.xrot); this._f(P, 'u_xzoom', L.xzoom); this._v2(P, 'u_xoff', L.xoff ? L.xoff[0] : 0, L.xoff ? L.xoff[1] : 0); this._v4(P, 'u_warp', L.warp || [0, 0, 0, 0]); this._f(P, 'u_bulge', L.bulge || 0);
    this._f(P, 'u_punch', L.punch);
    const gd = A.GENS[L.g];
    if(gd && gd.tex){                       // texture animators: sharp, never magnified
      const e = L.tex && A.TEX ? A.TEX.get(L.tex) : null;
      this._bind(2, e ? e.tex : (A.TEX && A.TEX.fallback ? A.TEX.fallback : this.fftTex));
      this._i(P, 'u_tex', 2); this._f(P, 'u_tdens', e ? target.h / e.h : 1); this._f(P, 'u_ttile', e && e.item.tileable ? 1 : 0);
    }
    if(gd && gd.crowd){                     // neon dancers: motion-capture joints texture (js/crowd.js)
      const t = A.CROWD ? A.CROWD.tex(this.gl) : null;
      this._bind(2, t ? t.t : this.fftTex); this._i(P, 'u_tex', 2); this._v2(P, 'u_tdim', t ? t.w : 0, t ? t.h : 0);
    }
    if(gd && gd.glyph){                     // glyph distance field (js/om.js)
      const t = A.OM ? A.OM.tex(this.gl) : null;
      this._bind(2, t ? t.t : this.fftTex); this._i(P, 'u_tex', 2); this._v2(P, 'u_tdim', t ? t.w : 0, t ? t.h : 0);
    }
    if(gd && gd.dancer){                    // neon dancers: outline points texture (js/dancer.js)
      const t = A.DANCERS ? A.DANCERS.tex(this.gl, gd.dancer) : null;
      this._bind(2, t ? t.t : this.fftTex); this._i(P, 'u_tex', 2); this._v2(P, 'u_tdim', t ? t.w : 0, t ? t.h : 0);
    }
    this._draw(target);
  }

  warm(st){
    const T = this._target(8, 8);
    const L = { g: 0, seed: 0, speed: 1, xf: 0, xn: 4, xrot: 0, xzoom: 1, punch: 0, kick: 0, bass: 0, mid: 0, high: 0 };
    this.gens.forEach((P, i) => { if(P.p && this.ready(P)){ L.g = i; this._gen(L, st, [0, 0, 1, 1], 1, T); } });   // only the compiled ones
    const gl = this.gl;
    for(const k of ['comp', 'fx', 'bright', 'blur', 'final']){ const P = this.post[k]; if(this.check(P)){ gl.useProgram(P.p); this._draw(T); } }
    gl.deleteTexture(T.t); gl.deleteFramebuffer(T.f);
  }

  _timerBegin(){
    const gl = this.gl, ext = this.timerExt;
    if(!ext) return null;
    for(let i = this.queries.length - 1; i >= 0; i--){
      const q = this.queries[i];
      if(gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)){
        const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
        if(!disjoint){ const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; this.gpuMs = this.gpuMs === null ? ms : this.gpuMs * .9 + ms * .1; }
        gl.deleteQuery(q); this.queries.splice(i, 1);
      }
    }
    if(this.queries.length > 4) return null;
    const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); return q;
  }

  // frames: [{ st, rect:[x,y,w,h] (canvas px, GL origin bottom-left), split, flip, view, aspect, scale, trails }]
  render(frames){
    if(this.lost) return;
    const gl = this.gl;
    this.uploadWave(frames[0] && frames[0].st);
    const q = this._timerBegin();
    let info = [];
    frames.forEach((fr, i) => { this._renderView(this.pipes[i] || (this.pipes[i] = {}), fr); info.push(this.pipes[i].rw + 'x' + this.pipes[i].rh); });
    if(q){ gl.endQuery(this.timerExt.TIME_ELAPSED_EXT); this.queries.push(q); }
    this.info = info.join(' + ');
  }

  // one new waveform row per analysis frame (also used by the mapping layer: this.waveTex / this.waveRow)
  uploadWave(st){
    if(!st || !st.wave || st.waveSeq === this.waveSeq) return;
    const gl = this.gl;
    this.waveSeq = st.waveSeq; this.waveRow = (this.waveRow + 1) % 64;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.waveTex);
    const w = st.wave instanceof Float32Array ? st.wave : new Float32Array(st.wave);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, this.waveRow, 1024, 1, gl.RGBA, gl.FLOAT, w);
  }
  _renderView(pipe, fr){
    const gl = this.gl, st = fr.st;
    const viewW = fr.split ? fr.rect[2] / 2 : fr.rect[2], viewH = fr.rect[3];
    // yesterday's cap: 2400 px wide max (full 3840-wide rendering cost ~2.5x the pixels and caused stutters)
    const cap = Math.min(1, 1080 / viewH, 2400 / viewW);
    const s = fr.scale * Math.max(cap, 0.25);
    this._ensurePipe(pipe, viewW * s, viewH * s);
    const T = pipe.T;

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.fftTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RED, gl.UNSIGNED_BYTE, st.fft);

    const Ls = st.L;
    this._gen(Ls[0], st, fr.view, fr.aspect, T.a1);
    const amtA = Ls[1] ? st.amtA : 0;
    if(amtA > 0) this._gen(Ls[1], st, fr.view, fr.aspect, T.a2);
    const fading = Ls[2] && st.mix > 0;
    const amtB = fading && Ls[3] ? st.amtB : 0;
    if(fading) this._gen(Ls[2], st, fr.view, fr.aspect, T.b1);
    if(amtB > 0) this._gen(Ls[3], st, fr.view, fr.aspect, T.b2);

    const src = pipe.cur ? T.f1 : T.f0, dst = pipe.cur ? T.f0 : T.f1;
    pipe.cur ^= 1;
    // MORPH (transition 9): register pattern A onto pattern B at low resolution - brightness maps + 8 "demons" steps per frame on
    // a smooth warp field that carries over between frames (it keeps tracking the animated patterns); the comp shader warps by it
    const morph = fading && (st.trans | 0) === 9 && this.post.mlum && this.post.demons && this.check(this.post.mlum) && this.check(this.post.demons);
    if(morph){
      const MW = 160, MH = 90;
      if(!pipe.M) pipe.M = { la: this._target(MW, MH), lb: this._target(MW, MH), f0: this._target(MW, MH), f1: this._target(MW, MH), cur: 0 };
      const M = pipe.M;
      if(pipe.mLast === undefined || st.mix < pipe.mLast - .02){                 // a new transition: start from "no warp"
        for(const f of [M.f0, M.f1]){ gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.clearColor(.5, .5, .5, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
        gl.clearColor(0, 0, 0, 1);
      }
      const Pm = this.post.mlum; gl.useProgram(Pm.p); this._v2(Pm, 'u_tx', 1 / MW, 1 / MH); this._i(Pm, 'u_src', 0);
      this._bind(0, T.a1.t); this._draw(M.la);
      this._bind(0, T.b1.t); this._draw(M.lb);
      const Pd = this.post.demons; gl.useProgram(Pd.p); this._v2(Pd, 'u_tx', 1 / MW, 1 / MH);
      this._i(Pd, 'u_fld', 0); this._i(Pd, 'u_la', 1); this._i(Pd, 'u_lb', 2); this._bind(1, M.la.t); this._bind(2, M.lb.t);
      for(let k = 0; k < 8; k++){ const a = M.cur ? M.f1 : M.f0, b = M.cur ? M.f0 : M.f1; this._bind(0, a.t); this._draw(b); M.cur ^= 1; }
    }
    pipe.mLast = fading ? st.mix : undefined;
    let P = this.post.comp;
    if(!this.check(P)) return;
    gl.useProgram(P.p);
    this._bind(0, T.a1.t); this._bind(1, amtA > 0 ? T.a2.t : T.a1.t);
    this._bind(2, fading ? T.b1.t : T.a1.t); this._bind(3, amtB > 0 ? T.b2.t : T.a1.t); this._bind(4, src.t);
    this._i(P, 'u_a1', 0); this._i(P, 'u_a2', 1); this._i(P, 'u_b1', 2); this._i(P, 'u_b2', 3); this._i(P, 'u_prev', 4);
    this._bind(5, morph ? (pipe.M.cur ? pipe.M.f1.t : pipe.M.f0.t) : T.a1.t); this._i(P, 'u_fld', 5);   // MORPH field (unit 5)
    this._i(P, 'u_blendA', st.blendA | 0); this._i(P, 'u_blendB', st.blendB | 0);
    this._f(P, 'u_amtA', amtA); this._f(P, 'u_amtB', amtB);
    this._f(P, 'u_mix', fading ? st.mix : 0);
    this._i(P, 'u_trans', st.trans | 0);
    this._f(P, 'u_tlin', fading ? (st.tlin || 0) : 0); this._f(P, 'u_tb', st.tb || 4); this._f(P, 'u_tseed', st.tseed || 0);
    this._f(P, 'u_fb', fr.trails ? st.fb : 0);
    this._f(P, 'u_zoom', st.fbZoom); this._f(P, 'u_rot', st.fbRot); this._f(P, 'u_hue', st.fbHue);
    this._f(P, 'u_aspect', fr.aspect);
    this._v4(P, 'u_view', fr.view);
    this._v2(P, 'u_texel', 1 / dst.w, 1 / dst.h);
    this._draw(dst);

    P = this.post.fx; this.check(P);
    gl.useProgram(P.p);
    this._bind(0, dst.t); this._i(P, 'u_src', 0);
    this._v2(P, 'u_texel', 1 / dst.w, 1 / dst.h);
    const fx = st.fx;
    this._f(P, 'u_time', st.t);
    this._f(P, 'u_glitch', fx.glitch); this._f(P, 'u_sort', fx.sort); this._v2(P, 'u_sortDir', fx.sortDir[0], fx.sortDir[1]);
    this._f(P, 'u_edge', fx.edge); this._f(P, 'u_sparkle', fx.sparkle); this._f(P, 'u_invert', fx.invert);
    this._v3(P, 'u_sparkCol', fx.sparkCol || [1, 1, 1]);
    { const vf = st.vf; this._f(P, 'u_vf', vf ? vf.amt : 0);
      if(vf){ this._v2(P, 'u_vfR', vf.rx, vf.ry); this._f(P, 'u_vfTilt', vf.tilt); this._v3(P, 'u_vfCol', vf.col); this._f(P, 'u_vfAspect', fr.aspect); this._v4(P, 'u_vfView', fr.view); this._f(P, 'u_vfInner', vf.inner); } }
    this._draw(T.fx);

    P = this.post.bright; this.check(P);
    gl.useProgram(P.p); this._i(P, 'u_src', 0);
    this._bind(0, T.fx.t); this._v2(P, 'u_texel', 1 / T.fx.w, 1 / T.fx.h); this._f(P, 'u_thresh', 0.0);
    this._draw(T.lum);
    gl.bindTexture(gl.TEXTURE_2D, T.lum.t); gl.generateMipmap(gl.TEXTURE_2D);
    this._bind(0, T.fx.t); this._f(P, 'u_thresh', 0.55);
    this._draw(T.q4a);
    P = this.post.blur; this.check(P);
    gl.useProgram(P.p); this._i(P, 'u_src', 0);
    this._bind(0, T.q4a.t); this._v2(P, 'u_dir', 1 / T.q4a.w, 0); this._draw(T.q4b);
    this._bind(0, T.q4b.t); this._v2(P, 'u_dir', 0, 1 / T.q4a.h); this._draw(T.q4a);
    P = this.post.bright; gl.useProgram(P.p);
    this._bind(0, T.q4a.t); this._v2(P, 'u_texel', 0.5 / T.q4a.w, 0.5 / T.q4a.h); this._f(P, 'u_thresh', 0.0);
    this._draw(T.q8a);
    P = this.post.blur; gl.useProgram(P.p);
    this._bind(0, T.q8a.t); this._v2(P, 'u_dir', 1 / T.q8a.w, 0); this._draw(T.q8b);
    this._bind(0, T.q8b.t); this._v2(P, 'u_dir', 0, 1 / T.q8a.h); this._draw(T.q8a);

    P = this.post.final; this.check(P);
    gl.useProgram(P.p);
    this._bind(0, T.fx.t); this._bind(1, T.q4a.t); this._bind(2, T.q8a.t); this._bind(3, T.lum.t);
    this._i(P, 'u_img', 0); this._i(P, 'u_bl1', 1); this._i(P, 'u_bl2', 2); this._i(P, 'u_lum', 3);
    this._f(P, 'u_lumCap', st.lumCap === undefined ? 50 : st.lumCap);
    this._f(P, 'u_vib', st.vib === undefined ? 1 : st.vib); this._f(P, 'u_proj', st.proj || 0);
    this._i(P, 'u_split', fr.split | 0);
    this._i(P, 'u_flip', fr.flip ? 1 : 0);
    this._f(P, 'u_ca', st.ca); this._f(P, 'u_bloom', st.bloom);
    this._f(P, 'u_flash', st.flash); this._v3(P, 'u_flashCol', st.flashCol);
    this._f(P, 'u_strobe', st.strobe); this._f(P, 'u_master', st.master);
    this._f(P, 'u_time', st.t); this._f(P, 'u_exposure', st.exposure); this._f(P, 'u_hueKeep', st.hueKeep === undefined ? 0 : st.hueKeep);
    this._draw(fr.target || null, fr.rect);
  }
}

AEIOU.Renderer = Renderer;
})();
