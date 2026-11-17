// aeiou visualizer - VOICE reactor client (optional): ws://localhost:8768 (see voice/PROTOCOL.md)
// Consumes only the voice / theme / status streams. Never the operator-only `asr` stream: no text, ever.
// Test servers: ?voice=ws://localhost:8868 (localhost only). Silently reconnects; if absent nothing changes.
window.AEIOU = window.AEIOU || {};

(function(){
const A = AEIOU;
const URL_ = (() => { try { const u = new URLSearchParams(location.search).get('voice'); if(u && /^wss?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(u)) return u; } catch(e){} return 'ws://localhost:8768'; })();
const VOW = ['A', 'E', 'I', 'O', 'U'];

const V = {
  ws: null, connected: false, retryT: null, lastMsg: -1e9, lastBpmSent: 0, bpmSent: 0,
  feat: { presence: 0, loud: 0, pitch: .5, voiced: false, vowel: -1, vowels: [.2, .2, .2, .2, .2], phrase: false, phraseOnset: false, syllable: false },
  themes: {}, top: [], hits: [], onsetPending: false, syllPending: false, status: null,
  init(){ this.connect(); },
  connect(){
    clearTimeout(this.retryT);
    let ws; try { ws = new WebSocket(URL_); } catch(e){ return this.retry(); }
    this.ws = ws;
    ws.onopen = () => { this.connected = true; this.send({ type: 'subscribe', streams: ['voice', 'theme', 'status'] }); };   // never 'asr'
    ws.onmessage = e => { if(typeof e.data !== 'string') return; let m; try { m = JSON.parse(e.data); } catch(err){ return; } this.onMsg(m); };
    ws.onclose = () => { this.connected = false; if(this.ws === ws) this.ws = null; this.retry(); };
    ws.onerror = () => {};
  },
  retry(){ clearTimeout(this.retryT); this.retryT = setTimeout(() => this.connect(), 5000); },
  send(o){ if(this.ws && this.ws.readyState === 1) try { this.ws.send(JSON.stringify(o)); } catch(e){} },
  onMsg(m){
    if(m.type === 'asr') return;                                     // operator-only text stream: never consumed
    if(m.type === 'voice'){
      const f = this.feat;
      f.presence = +m.presence || 0; f.loud = +m.loudness || 0; f.voiced = !!m.voiced; f.phrase = !!m.phrase;
      if(typeof m.pitch === 'number') f.pitch = m.pitch;
      if(m.vowels) f.vowels = VOW.map(k => +m.vowels[k] || 0);
      f.vowel = m.vowel ? VOW.indexOf(m.vowel) : -1;
      if(m.onset) this.onsetPending = true;
      if(m.syllable) this.syllPending = true;
      this.lastMsg = performance.now() / 1000;
    } else if(m.type === 'phrase'){ this.onsetPending = true; this.lastMsg = performance.now() / 1000; }
    else if(m.type === 'theme'){ this.themes = m.scores || {}; this.top = (m.top || []).slice(0, 3); this.hits = m.hits || []; }
    else if(m.type === 'status'){ this.status = m; }
  },
  fresh(){ return this.connected && performance.now() / 1000 - this.lastMsg < 1; },
  // called once per frame by the director: returns the features (or null) and consumes one-shot events
  frame(bpm){
    if(this.connected && bpm && Math.abs(bpm - this.bpmSent) > 1 && performance.now() / 1000 - this.lastBpmSent > 8){
      this.bpmSent = bpm; this.lastBpmSent = performance.now() / 1000; this.send({ type: 'set', bpm: +bpm.toFixed(1) });   // theme decay is in bars
    }
    if(!this.fresh()) return null;
    const f = this.feat;
    f.phraseOnset = this.onsetPending; this.onsetPending = false;
    f.syllableOnset = this.syllPending; this.syllPending = false;
    return f;
  },
  statusText(){
    if(!this.connected) return 'voice: not connected';
    const f = this.feat;
    return 'voice: ' + (this.fresh() ? 'live' : 'idle') + ' · presence ' + f.presence.toFixed(2) + (f.vowel >= 0 ? ' · ' + VOW[f.vowel] : '') + (this.top.length ? ' · themes ' + this.top.join(', ') : '');
  }
};
A.VOICE = V;
})();
