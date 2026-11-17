// aeiou visualizer - CLAUDE VJ client (browser side). Optional: ws://localhost:8769 (factory/live_server.py holds the key).
// - sends musical context every phrase (>= every 30 s)
// - hot-adds generators: parallel compile, offscreen validation (not blank, dark-dominant, GPU budget), then joins the show
// - showcases a fresh generator on the next phrase boundary / drop for 1-2 phrases
// - applies 'direction' messages as BIASES only; the local director keeps beat timing
// Never blocks rendering; any error drops the generator.
window.AEIOU = window.AEIOU || {};

(function(){
const A = AEIOU;
// ?cvj=ws://localhost:8869 points a test page at a test server (never run test servers on the live port 8769)
const URL_ = (() => { try { const u = new URLSearchParams(location.search).get('cvj'); if(u && /^wss?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(u)) return u; } catch(e){} return 'ws://localhost:8769'; })();
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

const CVJ = {
  ws: null, connected: false, enabled: true, status: null, lastGen: '', lastCtx: 0, retryT: null, compiling: [], showcase: null,
  dir: null, log: [], cues: [], cueHoldUntil: -1, lastNote: '',
  init(){ this.connect(); setInterval(() => this.tick(), 250); },
  connect(){
    clearTimeout(this.retryT);
    let ws; try { ws = new WebSocket(URL_); } catch(e){ return this.retry(); }
    this.ws = ws;
    ws.onopen = () => { this.connected = true; this.send({ type: 'hello', role: 'visualizer' }); this.sendCatalog(); this.sendContext(true); this.ui(); };
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch(err){ return; } this.onMsg(m); };
    ws.onclose = () => { this.connected = false; if(this.ws === ws) this.ws = null; this.ui(); this.retry(); };
    ws.onerror = () => {};
  },
  retry(){ clearTimeout(this.retryT); this.retryT = setTimeout(() => this.connect(), 10000); },   // quiet 10 s retry
  send(o){ if(this.ws && this.ws.readyState === 1) try { this.ws.send(JSON.stringify(o)); } catch(e){} },
  on(){ return this.connected && this.enabled; },

  onMsg(m){
    if(m.type === 'status'){ this.status = m; this.ui(); }
    else if(m.type === 'generator' && m.gen){ if(this.enabled) this.receive(m.gen); }
    else if(m.type === 'direction'){ if(this.enabled) this.direction(m); }
    else if(m.type === 'cues'){ if(this.enabled) this.onCues(m); }
    else if(m.type === 'song'){ this.onSong(m); }
    else if(m.type === 'plan'){ if(this.enabled && A.ctl && A.ctl.setPlan) A.ctl.setPlan(m); }
    else if(m.type === 'songpos'){ if(A.ctl && A.ctl.setSongPos) A.ctl.setSongPos(m.pos, m.playing); }
    else if(m.type === 'plan_clear'){ if(A.ctl && A.ctl.clearPlan) A.ctl.clearPlan(); }
  },

  // ------------------------------------------------------------ context
  sendContext(force){
    const C = A.ctl; if(!C || !this.connected) return;
    const now = performance.now() / 1000;
    const b = C.audio.lastBeatInt, phraseEdge = b % C.S.phrase === 0 && b !== this.lastCtxBeat;
    if(!force && !(phraseEdge && now - this.lastCtx > 4) && now - this.lastCtx < 30) return;   // every phrase, at least every 30 s
    this.lastCtx = now; this.lastCtxBeat = b;
    const F = C.audio.F, S = C.S, sm = A.SMART;
    const desc = {}; sm.AX.forEach((k, i) => desc[k] = +sm.D.v[i].toFixed(3));
    const recent = C.D.back.slice(-7).concat(C.D.A ? [C.D.A] : []).map(c => C.D.describe(c));
    const lag = (A.lagNew || []).splice(0);
    // variety info for the conductor (it decides; nothing is overridden): what played tonight + a sample of fresh options
    const G = A.GENS, pl = C.D.played || {}, fl = C.FL.cur;
    const played = Object.entries(pl).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([i, n]) => G[i] ? G[i].name + ' x' + Math.round(n) : '').filter(Boolean);
    const freshPool = G.map((g, i) => i).filter(i => !pl[i] && !G[i].text && !G[i].world && !G[i].tex && !G[i].neonOf && !G[i].strokes && C.R.genOk(i))
      .sort((a, b) => (((G[b].flv || {})[fl] || .5) + Math.random() * .8) - (((G[a].flv || {})[fl] || .5) + Math.random() * .8)).slice(0, 24).map(i => G[i].name);
    this.send({ type: 'context', lag, played, fresh: freshPool, silent: !!F.silent, quiet: +(F.quiet || 0).toFixed(1), demo: F.source === 'demo',
      bpm: +F.bpm.toFixed(1), flavor: C.FL.cur, energy: +F.energy.toFixed(3), build: +F.build.toFixed(3),
      calm: +(C.state ? C.state.calm : 0).toFixed(3), breakdown: !!F.breakdown, desc, tags: (sm.D.tags || []).slice(0, 5),
      voice: A.VOICE && A.VOICE.themes ? { themes: A.VOICE.themes } : undefined, show: S.show, recent, nightMinutes: Math.round(C.nightMinutes()),
      scene: C.D.A ? { desc: C.D.describe(C.D.B || C.D.A), gens: (C.D.B || C.D.A).L.filter(Boolean).map(L => C.G[L.g].name) } : null,
      beatsToPhrase: (() => { const nd = b + (C.toDownbeat(b) || 4); let k = 0; while(C.barOf(nd + 4 * k) % 8 !== 0 && k < 8) k++; return nd + 4 * k - b; })(), beatInBar: b % 4, phraseLen: S.phrase,
      secondsSinceDrop: C.lastDropT ? Math.round(now - C.lastDropT) : null, dropsTonight: C.dropsTonight,
      cues: this.cues.map(q => ({ id: q.id, at: q.at, scene: q.scene })),
      song: this.songInfo ? this.songInfo.id : null, songTitle: this.songInfo ? this.songInfo.title : null,
      lastMoments: C.momentsLast(), moments: C.momentsAvailable() });
  },
  // ------------------------------------------------------------ conductor: catalog + cue queue
  sendCatalog(){
    const C = A.ctl; if(!C || !this.connected) return;
    this.send({ type: 'catalog', gens: C.G.map(g => ({ name: g.name, style: g.style, energy: g.energy, flv: g.flv, aff: g.aff, world: !!g.world, strokes: !!g.strokes,
      tex: !!g.tex, text: !!g.text, live: !!g.live, factory: !!g.factory, monster: !!g.monster, showpiece: !!g.showpiece })), xfs: C.XF_NAMES,
      moments: C.momentsAvailable(), palettes: C.PALETTES.map(p => p.name), transitions: C.TRANS_NAMES,
      blends: C.BLEND_NAMES, cueAt: ['next_phrase', 'next_drop', 'next_breakdown', 'after_bars:N'] });
  },
  onCues(m){
    const C = A.ctl, b = C.audio.lastBeatInt, now = performance.now() / 1000;
    if(m.replace){ this.cues.forEach(q => this.cueDone(q, false, 'replaced')); this.cues = []; }
    for(const q of (Array.isArray(m.cues) ? m.cues : [])){
      const at = String(q.at || '');
      let due = null;
      const ab = /^after_bars:(\d+)$/.exec(at);
      if(ab){
        // N bars from now on the music's REAL downbeat grid, snapped to an 8-bar phrase boundary within 2 bars
        // (the song plan gives roughly WHEN; the music's phrasing gives exactly when)
        const C = A.ctl, nd = b + (C.toDownbeat(b) || 4);
        due = nd + (Math.max(1, +ab[1]) - 1) * 4;
        const bi = C.barOf(due) % 8, d = bi === 0 ? 0 : bi >= 6 ? 8 - bi : bi <= 2 ? -bi : 0;
        if(due + d * 4 > b) due += d * 4;
      }
      else if(!/^(next_phrase|next_drop|next_breakdown)$/.test(at)){ this.send({ type: 'cue_done', id: q.id, ok: false, reason: 'unknown at: ' + at }); continue; }
      const hasScene = q.scene && typeof q.scene === 'object' && Object.keys(q.scene).length > 0;
      if(!hasScene && !q.moment){ this.send({ type: 'cue_done', id: q.id, ok: false, reason: 'cue needs a scene and/or a moment' }); continue; }
      this.cues.push({ id: q.id, at: ab ? 'after_bars' : at, due, scene: hasScene ? q.scene : null, moment: q.moment ? String(q.moment) : null, bars: +q.bars || 0, hold: Math.max(0, Math.min(64, +q.hold_bars || 0)), note: String(q.note || ''), t: now });
      if(q.note) this.lastNote = String(q.note).slice(0, 160);
    }
    while(this.cues.length > 4) this.cueDone(this.cues.shift(), false, 'queue full (max 4)');
    this.ui();
  },
  // per-song profile (title / artist are operator-only: panel, never outputs)
  onSong(m){
    const C = A.ctl; if(!C) return;
    if(this.songInfo && this.songInfo.id === m.id) return;
    const idx = this.enabled ? C.setSongPalette(m.palette, m.palettes) : -1;
    this.songInfo = { id: m.id, title: String(m.title || '').slice(0, 80), artist: String(m.artist || '').slice(0, 80), mood: String(m.mood || '').slice(0, 40),
      flavor: /^(psy|techno|peak)$/.test(m.flavor) ? m.flavor : '', energy: +m.energy || 0, palette: (m.palette || []).slice(0, 4), palIdx: idx, palettes: m.palettes || null };
    this.sendCatalog();
    this.ui();
  },
  cueDone(q, ok, reason){ this.send({ type: 'cue_done', id: q.id, ok, reason }); },
  _expire(){
    const now = performance.now() / 1000;
    this.cues = this.cues.filter(q => { if(now - q.t > 180){ this.cueDone(q, false, 'expired (3 min)'); return false; } return true; });
  },
  _apply(q, mood){
    const C = A.ctl;
    let mres = null;
    if(q.moment) mres = C.triggerMoment(q.moment, q.bars);
    const c = q.scene ? C.buildCue(q.scene, mood) : null;
    const info = c ? (c._cueInfo || { used: [], ignored: [] }) : null;
    const parts = [];
    if(c) parts.push('scene: ' + (info.used.join(', ') || 'director choice') + (info.ignored.length ? ' | ignored: ' + info.ignored.join(', ') : ''));
    if(mres) parts.push('moment ' + q.moment + ': ' + mres.reason);
    this.cueDone(q, !!c || !!(mres && mres.ok), parts.join(' || ') + ' @ beat ' + C.audio.lastBeatInt);
    if(!c){ if(q.hold) this.cueHoldUntil = Math.max(this.cueHoldUntil, C.audio.lastBeatInt + q.hold * 4); if(q.note) this.lastNote = q.note; return null; }
    if(q.hold) this.cueHoldUntil = Math.max(this.cueHoldUntil, C.audio.lastBeatInt + q.hold * 4);
    if(q.note) this.lastNote = q.note;
    C.toast('Claude cue: ' + C.D.describe(c) + (q.note ? ' - ' + q.note : ''));
    return c;
  },
  // drop / breakdown moments ask for their cue
  take(kind, mood){
    if(!this.on()) return null;
    this._expire();
    const i = this.cues.findIndex(q => q.at === kind);
    if(i < 0) return null;
    const q = this.cues.splice(i, 1)[0];
    this.ui();
    return this._apply(q, mood);
  },
  // downbeat check for next_phrase / after_bars cues (only when the director is free to change)
  dueCue(b, phrase){
    if(!this.on()) return null;
    this._expire();
    const C = A.ctl;
    if(C.blocked() || b < this.cueHoldUntil) return null;
    const i = this.cues.findIndex(q => (q.at === 'next_phrase' && b % phrase === 0) || (q.at === 'after_bars' && b >= q.due));
    if(i < 0) return null;
    const q = this.cues.splice(i, 1)[0];
    const F = C.audio.F, mood = F.breakdown ? 'calm' : (F.energy > .55 ? 'hard' : 'mid');
    this.ui();
    return this._apply(q, mood);       // null for moment-only cues (the moment already fired on this downbeat)
  },
  request(reason){
    if(!this.connected){ A.ctl && A.ctl.toast('Claude VJ: server not connected (ws://localhost:8769)'); return; }
    this.send({ type: 'gen_request', reason: reason || 'manual' });
    A.ctl && A.ctl.toast('Claude VJ: new generator requested');
  },

  // ------------------------------------------------------------ hot-add generators
  sanitize(g){
    const num = (v, d, a, b) => (typeof v === 'number' && isFinite(v)) ? clamp(v, a, b) : d;
    let name = String(g.name || 'CLAUDE').toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 24) || 'CLAUDE';
    while(A.GENS.some(x => x.name === name)) name = name.replace(/_\d+$/, '') + '_' + ((Math.random() * 900 + 100) | 0);
    const xf = Array.isArray(g.xf) && g.xf.length === 7 ? g.xf.map(v => num(v, 0, 0, 20)) : [8, 1, 1, 0, 0, 1, 0];
    const aff = Array.isArray(g.aff) && g.aff.length === 8 ? g.aff.map(v => num(v, .5, 0, 1)) : [.5, .5, .5, .5, .5, .5, .5, .5];
    const f = g.flv || {};
    if(typeof g.src !== 'string' || !/vec3\s+gen\s*\(\s*vec2/.test(g.src) || g.src.length > 20000) return null;
    return { name, style: g.style === 'psy' ? 'psy' : 'graphic', energy: num(g.energy, .5, 0, 1), cost: Math.round(num(g.cost, 1, 1, 3)), prim: num(g.prim, 1, 0, 2),
      sec: num(g.sec, .6, 0, 2), xf, fb: num(g.fb, .3, 0, .9), zoom: num(g.zoom, 1, .98, 1.03), orient: !!g.orient, live: true, concept: String(g.concept || '').slice(0, 200),
      flv: { psy: num(f.psy, .8, 0, 2), techno: num(f.techno, .8, 0, 2), peak: num(f.peak, .8, 0, 2) }, aff, src: g.src };
  },
  receive(raw){
    const g = this.sanitize(raw);
    if(!g){ this.send({ type: 'gen_result', name: raw && raw.name, ok: false, reason: 'invalid fields or src (needs vec3 gen(vec2))' }); return; }
    try {
      const R = A.ctl.R;
      const P = R._program('#version 300 es\n' + A.COMMON + g.src + A.GEN_MAIN, g.name);   // async if KHR_parallel_shader_compile
      this.compiling.push({ g, P, t0: performance.now() });
    } catch(e){ this.send({ type: 'gen_result', name: g.name, ok: false, reason: 'compile threw: ' + e.message }); }
  },
  tick(){
    if(!A.ctl) return;
    this.sendContext(false);
    const R = A.ctl.R, gl = R.gl, ext = gl.getExtension('KHR_parallel_shader_compile');
    for(let i = this.compiling.length - 1; i >= 0; i--){
      const c = this.compiling[i];
      if(ext && !gl.getProgramParameter(c.P.p, ext.COMPLETION_STATUS_KHR) && performance.now() - c.t0 < 20000) continue;   // not ready yet: never stall
      this.compiling.splice(i, 1);
      this.validate(c.g, c.P);
    }
    // showcase timing: next phrase boundary
    const S = A.ctl.S, b = A.ctl.audio.lastBeatInt;
    if(this.showcase && !this.showcase.shown && S.auto && b % S.phrase === 0 && b !== this.showcase.lastTry){
      this.showcase.lastTry = b;
      A.ctl.showcaseNow();
    }
    if(this.dir && b > this.dir.untilBeat) this.dir = null;
    this.ui();
  },
  validate(g, P){
    const R = A.ctl.R, gl = R.gl;
    let reason = '';
    try {
      const linked = gl.getProgramParameter(P.p, gl.LINK_STATUS);
      if(!linked){ reason = 'compile: ' + ((gl.getShaderInfoLog(P.fs) || '') + (gl.getProgramInfoLog(P.p) || '')).slice(0, 400); throw 0; }
      P.checked = true; P.ok = true;
      // offscreen test renders at 480x270 under a 'kick' state
      const T = R._target(480, 270);
      const st0 = A.ctl.state || AEIOU.blankState();
      const idx = R.gens.length;
      R.gens.push(P);
      const L = { g: idx, seed: .37, speed: 1, xf: 0, xn: 6, xrot: 0, xzoom: 1, punch: .6, kick: 1, bass: .8, mid: .5, high: .5, tex: null };
      const px = new Float32Array(480 * 270 * 4), pb = new Uint8Array(480 * 270 * 4);
      let maxL = 0, sumL = 0, black = 0, nan = false, n = 0;
      const t0 = performance.now();
      for(let k = 0; k < 3; k++){
        const st = Object.assign({}, st0, { t: (st0.t || 0) + k * .37, mt: (st0.mt || 0) + k * .5, kick: 1, beat: k * .3 });
        R._gen(L, st, [0, 0, 1, 1], 480 / 270 * 2, T);
      }
      gl.finish();
      const ms = (performance.now() - t0) / 3;
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.f);
      if(R.hdr){ gl.readPixels(0, 0, 480, 270, gl.RGBA, gl.FLOAT, px); }
      else { gl.readPixels(0, 0, 480, 270, gl.RGBA, gl.UNSIGNED_BYTE, pb); for(let i = 0; i < pb.length; i++) px[i] = pb[i] / 255; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      for(let i = 0; i < px.length; i += 16){                        // every 4th pixel
        const r = px[i], gg = px[i + 1], bb = px[i + 2];
        if(!isFinite(r) || !isFinite(gg) || !isFinite(bb)){ nan = true; break; }
        const l = .299 * r + .587 * gg + .114 * bb, lt = l / (1 + Math.max(l, 0));
        maxL = Math.max(maxL, l); sumL += lt; if(lt < .03) black++; n++;
      }
      gl.deleteTexture(T.t); gl.deleteFramebuffer(T.f);
      R.gens.pop();
      const mean = sumL / Math.max(1, n), blackFrac = black / Math.max(1, n), est4k = ms * (3840 * 1080) / (480 * 270);
      if(nan) reason = 'NaN/Inf in output';
      else if(maxL < .02) reason = 'blank output';
      else if(mean > .3) reason = 'too bright (mean ' + mean.toFixed(2) + ')';
      else if(blackFrac < .25) reason = 'not enough black (' + (blackFrac * 100).toFixed(0) + '%)';
      else if(est4k > 12) reason = 'too slow (~' + est4k.toFixed(1) + ' ms at 4K)';
      if(reason) throw 0;
      // accepted: join the show
      const gi = A.ctl.addGen(g, P);
      this.lastGen = g.name + (g.concept ? ' - ' + g.concept : '');
      this.showcase = { g: gi, shown: false, lastTry: -1 };
      this.send({ type: 'gen_result', name: g.name, ok: true, reason: 'mean ' + mean.toFixed(2) + ', black ' + (blackFrac * 100).toFixed(0) + '%, ~' + est4k.toFixed(1) + ' ms @4K' });
      A.ctl.toast('Claude: ' + g.name + (g.concept ? ' - ' + g.concept : ''));
    } catch(e){
      if(!reason) reason = 'error: ' + (e && e.message ? e.message : String(e));
      try { gl.bindFramebuffer(gl.FRAMEBUFFER, null); } catch(err){}
      if(R.gens[R.gens.length - 1] === P) R.gens.pop();
      try { gl.deleteProgram(P.p); } catch(err){}
      this.send({ type: 'gen_result', name: g.name, ok: false, reason });
      this.log.push(g.name + ': ' + reason); if(this.log.length > 5) this.log.shift();
    }
    this.ui();
  },
  // the director asks for the showcase generator when it builds the next combo
  takeShowcase(){
    const s = this.showcase;
    if(!s || s.shown || !this.on()) return -1;
    s.shown = true;
    return s.g;
  },

  // ------------------------------------------------------------ direction (biases only)
  direction(m){
    const C = A.ctl, b = C.audio.lastBeatInt;
    const bars = clamp(+m.ttl_bars || 16, 1, 128);
    this.dir = { flavor: /^(psy|techno|peak)$/.test(m.flavor) ? m.flavor : null, mood: String(m.mood || ''), bias: clamp(+m.energy_bias || 0, -1, 1),
      pal: this.palFromHint(m.palette_hint), hold: !!m.hold_back, untilBeat: b + bars * 4, note: String(m.note || '') };
    if(m.journey_now) C.maybeWorld('claude direction');
    C.toast('Claude direction: ' + [this.dir.flavor, this.dir.mood, m.palette_hint, this.dir.hold ? 'hold back' : ''].filter(Boolean).join(' / '));
  },
  palFromHint(h){
    if(!h) return -1;
    const s = String(h).toLowerCase(), P = A.ctl.PALETTES;
    const KW = { 'UV': ['violet', 'purple', 'uv', 'ultraviolet'], 'BLACKLIGHT': ['blacklight', 'violet', 'lime', 'magenta'], 'UV/LIME': ['violet', 'lime', 'acid green', 'green'],
      'ACID': ['acid', 'green', 'yellow'], 'TOXIC': ['toxic', 'green', 'violet', 'forest'], 'TECHNO RED': ['red', 'blood', 'crimson'], 'FIRE': ['fire', 'orange', 'red', 'lava'],
      'TECHNO WHITE': ['white', 'mono', 'monochrome', 'silver'], 'ICE': ['ice', 'blue', 'cold', 'cyan'], 'TECHNO ICE': ['ice', 'cyan', 'steel'],
      'GOLD': ['gold', 'amber', 'warm'], 'TECHNO AMBER': ['amber', 'orange'], 'MAGENTA/CYAN': ['magenta', 'pink', 'cyan'], 'NEON': ['neon', 'rainbow'],
      'RAVE': ['rave', 'rainbow'], 'SUNSET': ['sunset', 'pink', 'orange', 'peach'] };
    let best = -1, bs = 0;
    P.forEach((p, i) => { const k = KW[p.name] || []; const sc = k.filter(w => s.includes(w)).length; if(sc > bs){ bs = sc; best = i; } });
    return best;
  },
  bias(){ return this.on() && this.dir ? this.dir : null; },
  holding(){ const d = this.bias(); return !!(d && d.hold) || (this.on() && A.ctl && A.ctl.audio.lastBeatInt < this.cueHoldUntil); },
  clearHold(){ if(this.dir) this.dir.hold = false; },

  // ------------------------------------------------------------ operator UI
  ui(){
    const se = document.getElementById('cvjSong');
    if(se){
      const s = this.songInfo;
      se.textContent = '';
      if(s){
        const sec = C2 => (A.ctl && A.ctl.songSection) ? A.ctl.songSection() : '';
        const t = document.createElement('span'); t.textContent = '♪ ' + s.title + (s.artist ? ' — ' + s.artist : '') + (s.mood ? ' · ' + s.mood : '') + (sec() ? ' · [' + sec() + ']' : '') + ' ';
        se.appendChild(t);
        ((s.palettes && s.palettes[(A.ctl && A.ctl.songSection && A.ctl.songSection()) || 'main']) || s.palette || []).forEach(h => { if(/^#[0-9a-f]{6}$/i.test(h)){ const w = document.createElement('span'); w.style.cssText = 'display:inline-block;width:12px;height:12px;margin-left:3px;border-radius:2px;vertical-align:middle;background:' + h; se.appendChild(w); } });
      }
    }
    const qe = document.getElementById('cvjCues');
    if(qe) qe.textContent = this.connected && (this.cues.length || this.lastNote) ? 'cues: ' + (this.cues.slice(0, 2).map(q => q.at + (q.due ? '@' + q.due : '') + ' ' + ((q.scene && q.scene.gens || []).join('+') || (q.scene ? 'auto' : '')) + (q.moment ? ' +' + q.moment : '')).join('  |  ') || '-') + (this.lastNote ? '  · ' + this.lastNote.slice(0, 80) : '') : '';
    const el = document.getElementById('cvjSt'); if(!el) return;
    const s = this.status;
    el.textContent = !this.connected ? 'not connected' :
      (this.enabled ? 'on' : 'off') + (s ? ` · $${(+s.spent_usd || 0).toFixed(2)} spent / $${(+s.remaining_usd || 0).toFixed(2)} left` : '') +
      (this.compiling.length ? ' · compiling…' : '') + (this.lastGen ? ' · last: ' + this.lastGen.slice(0, 40) : '') + (this.dir ? ' · dir: ' + (this.dir.mood || this.dir.flavor || 'bias') : '');
  }
};
A.CVJ = CVJ;
})();
