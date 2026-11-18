// aeiou visualizer - optional EXTERNAL REACTOR input (ws://localhost:8766)
// A separate music-analysis service streams JSON (~100 Hz). Its protocol is not final,
// so everything protocol-specific lives in the MAPPING section below.
// If the socket is closed / silent (>0.5 s), the visualizer automatically falls back to
// the in-browser analysis.
window.AEIOU = window.AEIOU || {};

(function(){

// =====================================================================================
// ===  MAPPING SECTION - ADJUST THIS WHEN THE REACTOR PROTOCOL IS FINAL  ==============
// ===  (see d:\aeiou\reactor\PROTOCOL.md once it exists)                 ==============
// =====================================================================================
// mapReactorMessage(msg, out): fill `out` from one parsed JSON message.
// Only set what the message actually provides; undefined fields keep coming from the
// in-browser analysis.
//   continuous 0..1 : bass lowmid mid high level energy build
//   tempo           : bpm, beatPhase (0..1 at message time), beatCount (int)
//   timing (server clock, seconds, e.g. Python time.monotonic()):
//                     ts (message time), nextBeat (predicted next beat time),
//                     nextBeatIndex (beat number of that predicted beat, optional)
//   events          : out.events.push('kick'|'snare'|'hat'|'beat'|'drop'|'breakdown')
//   spectrum (opt)  : out.fft = array of values 0..1 (low->high)
//   flavor (opt)    : out.flavor = 'psy' | 'techno' | 'peak'  (from a genre / flavor hint)
// Aligned with the reactor's protocol v1 as implemented in reactor/reactor/server.py:
//   {type:'frame', ts, bass, lowmid, mid, high, level, energy, bpm, beat_phase, beat_count, next_beat, next_beat_index,
//    state:'intro|normal|build|breakdown|drop|silence', build, silence, spectrum[]}
//   {type:'kick'|'snare'|'hat', ts, t, strength}  {type:'drop'|'breakdown'|'build_start'|'phrase'|'beat', ts, ...}
//   ping {type:'ping', id, t0} -> {type:'pong', id, t0, server_t}  (clock = time.perf_counter)
// Also tolerant of other plausible shapes.
AEIOU.mapReactorMessage = function(msg, out){
  const P = (...paths) => { for(const p of paths){ const v = get(msg, p); if(typeof v === 'number' && isFinite(v)) return v; } return undefined; };
  const T = (...paths) => paths.some(p => get(msg, p) === true);

  out.bass   = P('bass', 'bands.bass', 'features.bass', 'low', 'bands.low', 'sub');
  out.lowmid = P('lowmid', 'low_mid', 'lowMid', 'bands.lowmid', 'bands.low_mid', 'features.lowmid');
  out.mid    = P('mid', 'bands.mid', 'features.mid');
  out.high   = P('high', 'treble', 'bands.high', 'bands.treble', 'features.high');
  out.level  = P('level', 'rms', 'loudness', 'volume', 'features.level');
  out.energy = P('energy', 'features.energy', 'intensity');
  out.build  = P('build', 'buildup', 'build_up', 'riser', 'features.build');
  out.bpm    = P('bpm', 'tempo', 'beat.bpm', 'tempo.bpm');
  out.beatPhase = P('beat_phase', 'beatPhase', 'phase', 'beat.phase', 'tempo.phase');
  out.beatCount = P('beat_count', 'beatCount', 'beat.count', 'beat.index', 'beat_index');
  out.ts        = P('ts', 't', 'time', 'timestamp', 'mono', 'monotonic');
  out.nextBeat  = P('next_beat', 'nextBeat', 'next_beat_time', 'beat.next', 'beat.next_time', 'predicted_beat', 'tempo.next_beat');
  out.nextBeatIndex = P('next_beat_index', 'nextBeatIndex', 'beat.next_index');
  out.barBeat = P('bar_beat'); out.barInPhrase = P('bar_in_phrase'); out.dbConf = P('downbeat_conf');   // the music's real bar grid

  out.strength = P('strength');
  if(typeof msg.state === 'string') out.state = msg.state.toLowerCase();
  if(typeof msg.silence === 'boolean') out.silence = msg.silence;
  if(T('kick', 'events.kick', 'onsets.kick', 'onset')) out.events.push('kick');
  if(T('snare', 'events.snare', 'onsets.snare')) out.events.push('snare');
  if(T('hat', 'hihat', 'events.hat', 'onsets.hat', 'onsets.hihat')) out.events.push('hat');
  if(T('drop', 'events.drop')) out.events.push('drop');
  if(T('breakdown', 'events.breakdown')) out.events.push('breakdown');
  if(get(msg, 'beat') === true || T('events.beat')) out.events.push('beat');

  const ev = msg.events || msg.event || (typeof msg.type === 'string' ? msg.type : undefined);
  const list = Array.isArray(ev) ? ev : (ev !== undefined && typeof ev !== 'object' ? [ev] : []);
  for(const e of list){
    const name = String(typeof e === 'object' && e ? (e.type || e.name || e.event || '') : e).toLowerCase();
    if(/^classicb?_/.test(name)){ out.events.push(name); if(/^classicb_/.test(name)) out.classicb = msg; else out.classic = msg; continue; }   // classical detector (classicb_ = its A/B twin, ?try=fakeout)
    if(/kick|onset/.test(name)) out.events.push('kick');
    else if(/snare|clap/.test(name)) out.events.push('snare');
    else if(/hat/.test(name)) out.events.push('hat');
    else if(/drop/.test(name)) out.events.push('drop');
    else if(/breakdown/.test(name)) out.events.push('breakdown');
    else if(name === 'beat' || name === 'downbeat') out.events.push('beat');
    else if(name === 'phrase') out.events.push('phrase');
    else if(name === 'build_start') out.events.push('build');
  }
  // SMART descriptors: {type:'descriptors', energy, brightness, roughness, density, percussive, acid, sinister|darkness, organic,
  //                     tags: [{tag|label, score|p}] or {tag: score} or ['tag', ...] (CLAP semantic tags)}
  if(msg.type === 'descriptors' || msg.descriptors || msg.tags){
    const src = msg.descriptors && typeof msg.descriptors === 'object' ? msg.descriptors : msg;
    const g = (...k) => { for(const x of k){ const v = src[x]; if(typeof v === 'number' && isFinite(v)) return v; } return undefined; };
    const d = { energy: g('energy'), bright: g('brightness', 'bright'), rough: g('roughness', 'rough', 'grit'), dense: g('density', 'dense'),
                perc: g('percussive', 'percussiveness', 'perc'), acid: g('acid', 'acidity'), sinister: g('sinister', 'darkness', 'dark'), organic: g('organic', 'organicness') };
    for(const k in d) if(d[k] === undefined) delete d[k];
    if(Object.keys(d).length) out.desc = d;
    const tg = src.tags || msg.tags || msg.clap;
    if(Array.isArray(tg)) out.tags = tg.map(x => typeof x === 'string' ? { tag: x, score: 1 } : { tag: x.tag || x.label || x.name, score: +(x.score ?? x.p ?? x.prob ?? 1) }).filter(x => x.tag);
    else if(tg && typeof tg === 'object') out.tags = Object.keys(tg).map(k => ({ tag: k, score: +tg[k] }));
  }
  const fl = get(msg, 'flavor') || get(msg, 'genre') || get(msg, 'style') || get(msg, 'features.genre');
  if(typeof fl === 'string'){ const f = fl.toLowerCase(); out.flavor = /psy|goa|trance/.test(f) ? 'psy' : /techno|minimal|industrial|house/.test(f) ? 'techno' : /peak|hybrid/.test(f) ? 'peak' : undefined; }
  // musical CHANGE events: {type:'change', kind|change|what, magnitude|mag|strength, at (server time of the downbeat)}
  // or the kind as the type itself ('kick_out', 'kick_return', 'layer_in', ... ).
  const CHG = /^(kick_out|kick_in|kick_return|layer_in|layer_out|bass_change|timbre_change|track_change|hats_in|hats_out|change)$/;
  const ctype = typeof msg.type === 'string' ? msg.type.toLowerCase() : '';
  if(CHG.test(ctype)){
    const kind = String(ctype === 'change' ? (msg.kind || msg.change || msg.what || msg.subtype || 'change') : ctype).toLowerCase();
    const mag = P('magnitude', 'mag', 'strength', 'score', 'novelty');
    // the reactor sends magnitude 0..1; the director's thresholds are z-score-like (small < 2.2 <= medium), so rescale
    out.change = { kind, mag: mag === undefined ? 2.5 : (mag <= 1 ? mag * 4.5 : mag), at: P('at', 't_beat', 'downbeat_t') };
  }
  // 'lift' (chorus / energy rise without a real build) = a softer drop -> treat as a medium musical change
  if(!out.change && (ctype === 'lift' || list.some(e => /lift/.test(String(typeof e === 'object' && e ? (e.type || e.name || '') : e).toLowerCase())))){
    out.change = { kind: 'lift', mag: 3, at: P('at', 't_beat') };     // main.js turns this into a soft drop
  }
  const wf = get(msg, 'waveform') || get(msg, 'wave');
  if(Array.isArray(wf) && wf.length) out.waveform = wf;
  const fft = get(msg, 'fft') || get(msg, 'spectrum') || get(msg, 'features.spectrum');
  if(Array.isArray(fft) && fft.length) out.fft = fft;
  return out;
};

// Clock sync: what we send, and how to recognise the reply.
// Ping carries our performance.now() (seconds); the reply must contain the server
// monotonic time. Offset = server - local, estimated from the min-RTT sample.
AEIOU.reactorPing = (id, t0) => ({ type: 'ping', id, t0 });
AEIOU.reactorPong = (msg) => {
  if(!msg || (msg.type !== 'pong' && msg.pong === undefined)) return null;
  const src = typeof msg.pong === 'object' && msg.pong ? msg.pong : msg;
  const t0 = src.t0 !== undefined ? src.t0 : src.client_t;
  const ts = [src.server_t, src.t_server, src.ts, src.t, src.time, src.mono].find(v => typeof v === 'number');
  return (typeof t0 === 'number' && typeof ts === 'number') ? { t0, ts } : null;
};
// =====================================================================================

function get(o, path){
  let v = o;
  for(const k of path.split('.')){ if(v == null || typeof v !== 'object') return undefined; v = v[k]; }
  return v;
}
const pnow = () => performance.now() / 1000;

class ReactorClient {
  constructor(url){
    this.url = url || 'ws://localhost:8766';
    this.ws = null; this.enabled = false; this.connected = false;
    this.lastMsgAt = -1e9; this.latest = null; this.events = []; this.msgCount = 0;
    this.retryT = null; this.pingT = null; this.onStatus = null; this.status = 'off';
    // clock sync: server_time = local_time + offset
    this.offset = null; this.offsetSrc = 'none'; this.rtt = null; this.samples = []; this.pingId = 0;
    this.tsOffsetMax = -Infinity;   // fallback estimate from message timestamps
    this.rate = 0; this._rc = 0; this._rt = pnow();
    this.changes = []; this.lastChangeAt = -1e9;
  }
  setStatus(s){ if(s !== this.status){ this.status = s; this.onStatus && this.onStatus(s); } }
  enable(on){
    this.enabled = on;
    if(on) this._connect();
    else {
      clearTimeout(this.retryT); clearInterval(this.pingT);
      if(this.ws){ try { this.ws.close(); } catch(e){} }
      this.ws = null; this.connected = false; this.setStatus('off');
    }
  }
  _connect(){
    if(!this.enabled) return;
    clearTimeout(this.retryT);
    let ws;
    try { ws = new WebSocket(this.url); } catch(e){ this._retry(); return; }
    this.ws = ws;
    this.setStatus('connecting');
    ws.onopen = () => {
      this.connected = true; this.setStatus('connected');
      this.samples = []; this.tsOffsetMax = -Infinity;
      clearInterval(this.pingT);
      const ping = () => { if(ws.readyState === 1){ try { ws.send(JSON.stringify(AEIOU.reactorPing(++this.pingId, pnow()))); } catch(e){} } };
      ping(); setTimeout(ping, 200); setTimeout(ping, 500);
      this.pingT = setInterval(ping, 2000);
    };
    ws.onmessage = (e) => {
      const recv = pnow();
      if(typeof e.data !== 'string') return;
      let m; try { m = JSON.parse(e.data); } catch(err){ return; }
      const arr = Array.isArray(m) ? m : [m];
      for(const msg of arr){
        if(!msg || typeof msg !== 'object') continue;
        const pong = AEIOU.reactorPong(msg);
        if(pong){ this._pong(pong, recv); continue; }
        const out = { events: [] };
        try { AEIOU.mapReactorMessage(msg, out); } catch(err){ console.warn('reactor mapping error', err); continue; }
        if(out.ts !== undefined){
          // fallback offset: the least-delayed message gives the best estimate
          this.tsOffsetMax = Math.max(this.tsOffsetMax - 0.00001, out.ts - recv);
          if(this.offsetSrc !== 'ping'){ this.offset = this.tsOffsetMax; this.offsetSrc = 'timestamps'; }
        }
        if(out.strength !== undefined && out.events.length) this.lastStrength = out.strength;
        delete out.strength;
        this.latest = Object.assign(this.latest || {}, stripUndef(out));
        this.latest.recvAt = recv;
        for(const ev of out.events) this.events.push(ev);
        if(out.change){ out.change.recv = recv; this.changes.push(out.change); this.lastChangeAt = recv; }
        delete out.change;
        this.lastMsgAt = recv; this.msgCount++; this._rc++;
      }
      if(recv - this._rt > 1){ this.rate = this._rc / (recv - this._rt); this._rc = 0; this._rt = recv; }
    };
    ws.onclose = () => { this.connected = false; clearInterval(this.pingT); if(this.ws === ws) this.ws = null; this._retry(); };
    ws.onerror = () => { /* onclose follows */ };
  }
  _pong(p, recv){
    const rtt = recv - p.t0;
    if(rtt < 0 || rtt > 1) return;
    this.samples.push({ rtt, off: p.ts - (p.t0 + recv) / 2 });
    if(this.samples.length > 12) this.samples.shift();
    const best = this.samples.reduce((a, b) => (b.rtt < a.rtt ? b : a));
    this.offset = best.off; this.rtt = best.rtt; this.offsetSrc = 'ping';
  }
  _retry(){ if(!this.enabled) return; this.setStatus('retrying'); this.retryT = setTimeout(() => this._connect(), 3000); }
  toLocal(serverT){ return this.offset === null ? null : serverT - this.offset; }
  fresh(now){ return this.enabled && this.connected && (now - this.lastMsgAt) < 0.5; }
  takeEvents(){ const e = this.events; this.events = []; return e; }
}
function stripUndef(o){ const r = {}; for(const k in o) if(o[k] !== undefined && k !== 'events') r[k] = o[k]; return r; }

AEIOU.ReactorClient = ReactorClient;
})();
