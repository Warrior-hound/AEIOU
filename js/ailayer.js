// aeiou visualizer - optional AI img2img layer (ws://localhost:9765, see ai/PROTOCOL.md)
// Never blocks rendering: frames are latest-wins, uploads happen only when a new bitmap arrived,
// input frames are pushed (512x512 JPEG, ~22 fps) only while a burst is active.
window.AEIOU = window.AEIOU || {};

(function(){
const A = AEIOU;
const FS = `#version 300 es
precision highp float;
uniform sampler2D u_tex;
uniform vec4 u_rect;      // dest rect px
uniform float u_alpha;
out vec4 o;
void main(){
  vec2 uv = (gl_FragCoord.xy - u_rect.xy) / u_rect.zw;
  float asp = u_rect.z / u_rect.w;                     // cover-crop the square AI frame
  vec2 c = uv - .5;
  if(asp > 1.) c.y /= asp; else c.x *= asp;
  vec3 col = texture(u_tex, vec2(c.x + .5, .5 - c.y)).rgb;
  o = vec4(col, u_alpha);
}`;

const AI = {
  url: 'ws://localhost:9765', ws: null, enabled: false, viewer: false, connected: false, status: 'off',
  opacity: 0, bitmap: null, dirty: false, tex: null, prog: null, style: '', fps: 0,
  sendBusy: false, lastSend: 0, small: null, sctx: null, burstUntil: 0, dropCount: 0, retryT: null, lastAudio: 0,
  init(gl, R, viewerOnly){
    this.gl = gl; this.R = R; this.viewer = !!viewerOnly;
    this.prog = R._program(FS, 'ai:blend'); R.check(this.prog);
    this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); R._params();
    this.small = document.createElement('canvas'); this.small.width = 512; this.small.height = 512;
    this.sctx = this.small.getContext('2d');
  },
  enable(on){
    this.enabled = on;
    if(on) this.connect();
    else { clearTimeout(this.retryT); if(this.ws) try { this.ws.close(); } catch(e){} this.ws = null; this.connected = false; this.opacity = 0; this.status = 'off'; }
  },
  connect(){
    if(!this.enabled) return;
    let ws; try { ws = new WebSocket(this.url); } catch(e){ return this.retry(); }
    ws.binaryType = 'blob'; this.ws = ws; this.status = 'connecting';
    ws.onopen = () => { this.connected = true; this.status = 'connected'; };
    ws.onmessage = e => {
      if(typeof e.data !== 'string'){
        createImageBitmap(e.data).then(b => { if(this.bitmap) this.bitmap.close(); this.bitmap = b; this.dirty = true; }).catch(() => {});
        return;
      }
      let m; try { m = JSON.parse(e.data); } catch(err){ return; }
      if(m.type === 'hello'){
        if(m.server !== 'aeiou-ai'){ this.status = 'wrong server on ' + this.url; ws.close(); this.enabled = false; return; }
        this.send({ type: 'subscribe', frames: true, status: true, max_fps: 0 });
        if(!this.viewer){ this.send({ type: 'control', cmd: 'layer', mode: 'triggered' }); this.phase(A.ctl && A.ctl.S ? A.ctl.S.show : 'gathering'); }
      } else if(m.type === 'layer'){ this.opacity = +m.opacity || 0; }
      else if(m.type === 'status'){ this.fps = m.fps || 0; this.style = m.style || ''; if(typeof m.opacity === 'number') this.opacity = m.opacity; }
      else if(m.type === 'event' && m.event === 'style'){ this.style = m.style || this.style; }
    };
    ws.onclose = () => { this.connected = false; this.opacity = 0; if(this.ws === ws) this.ws = null; this.retry(); };
    ws.onerror = () => {};
  },
  retry(){ if(!this.enabled) return; this.status = 'retrying'; clearTimeout(this.retryT); this.retryT = setTimeout(() => this.connect(), 3000); },
  send(o){ if(this.ws && this.ws.readyState === 1) try { this.ws.send(JSON.stringify(o)); } catch(e){} },
  phase(p){ this.send({ type: 'control', cmd: 'phase', value: p === 'party' ? 'party' : 'gathering' }); },
  burst(bars){ if(!this.connected) return false; this.send({ type: 'control', cmd: 'burst', bars: bars || 8, next_style: true }); this.burstUntil = performance.now() + (bars || 8) * 4 * 60000 / 120 + 4000; return true; },
  onBigDrop(every){ this.dropCount++; if(this.connected && this.dropCount % Math.max(1, every) === 0) this.burst(8); },
  // share the visualizer's analysis (20-30 Hz)
  pushAudio(F){
    const now = performance.now();
    if(!this.connected || this.viewer || now - this.lastAudio < 40) return;
    this.lastAudio = now;
    this.send({ type: 'audio', bass: +F.bass.toFixed(3), mid: +F.mid.toFixed(3), high: +F.high.toFixed(3), level: +F.level.toFixed(3),
      beat: F.events.includes('beat'), drop: F.events.includes('drop'), quiet: (F.quiet || 0) > .5, bpm: +F.bpm.toFixed(1) });
  },
  // called right after rendering (drawing buffer still valid): downscale + async JPEG encode, only during bursts
  pushFrame(canvas){
    if(!this.connected || this.viewer || this.sendBusy) return;
    const now = performance.now();
    if(now - this.lastSend < 45 || !(this.opacity > 0.001 || now < this.burstUntil)) return;
    if(this.ws.bufferedAmount > 1e6) return;
    this.lastSend = now; this.sendBusy = true;
    const s = Math.min(canvas.width, canvas.height);
    this.sctx.drawImage(canvas, (canvas.width - s) / 2, (canvas.height - s) / 2, s, s, 0, 0, 512, 512);
    this.small.toBlob(b => { this.sendBusy = false; if(b && this.ws && this.ws.readyState === 1) this.ws.send(b); }, 'image/jpeg', 0.8);
  },
  // blend the newest AI frame over rects of the current framebuffer
  draw(target, rects, k){
    const a = this.opacity * (k === undefined ? 1 : k);
    if(!this.enabled || a < .003 || !this.bitmap) return;
    const gl = this.gl, R = this.R, P = this.prog;
    if(this.dirty){ gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, this.bitmap); this.dirty = false; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.f : null);
    gl.useProgram(P.p);
    R._bind(0, this.tex); gl.uniform1i(R._loc(P, 'u_tex'), 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    for(const r of rects){
      gl.viewport(r[0], r[1], r[2], r[3]);
      gl.uniform4f(R._loc(P, 'u_rect'), r[0], r[1], r[2], r[3]);
      gl.uniform1f(R._loc(P, 'u_alpha'), Math.min(1, a));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);
  }
};
A.AI = AI;
})();
