// AEIOU 3D (web) - music features. Sources, best first:
//   1. the aeiou REACTOR (ws://localhost:8766, reactor\run_reactor.bat) - predicted beats, drops, changes
//   2. the browser's own analysis of shared tab / system audio (or a microphone)
//   3. a built-in DEMO song (so the show always runs)
import { clamp } from './util.js';

export const SPEC_N = 48;
export const now = () => performance.now() / 1000;

export function blankFeatures() {
  return { t: 0, bpm: 128, beat_phase: 0, beat_count: 0, bar_beat: 0, bar_count: 0, bar_in_phrase: 0, level: 0, energy: 0,
    sub: 0, bass: 0, lowmid: 0, mid: 0, high: 0, kick_env: 0, snare_env: 0, hat_env: 0, acid: 0, build: 0, novelty: 0,
    state: 'normal', flavor: 'psy', silence: false, spectrum: new Array(SPEC_N).fill(0), source: 'demo' };
}

// ------------------------------------------------------------------------------------------------ demo song
export class DemoSong {
  // 32-bar phrases = 16 groove, 8 breakdown, 8 build, then DROP; flavor rotates psy -> techno -> peak every 2 phrases
  constructor() { this.t0 = now(); this.lastBeat = -1; this.track = -1; this.events = []; }
  static FLAVORS = [['psy', 142], ['techno', 128], ['peak', 134]];
  step(t) {
    const F = blankFeatures(); F.source = 'demo';
    const el = t - this.t0;
    let track = 0, tt = el;
    for (;;) { const bpm = DemoSong.FLAVORS[track % 3][1]; const dur = 64 * 4 * 60 / bpm; if (tt < dur) break; tt -= dur; track++; }
    const [fl, bpm] = DemoSong.FLAVORS[track % 3];
    const b = tt * bpm / 60, beat = Math.floor(b), ph = b - beat, bar = Math.floor(beat / 4), bib = bar % 32;
    if (track !== this.track) { if (this.track >= 0) this.events.push(['track_change', t, {}]); this.track = track; }
    const state = bib >= 16 && bib < 24 ? 'breakdown' : bib >= 24 ? 'build' : bib < 8 ? 'drop' : 'normal';
    const kickOn = !(state === 'breakdown' || state === 'build') || (state === 'build' && bib >= 28);
    const spb = 60 / bpm;
    if (beat !== this.lastBeat) {
      if (this.lastBeat >= 0) {
        if (beat % 4 === 0 && bib === 0) this.events.push(['drop', t, { how: 'kick' }]);
        if (beat % 4 === 0 && bib === 16) this.events.push(['change', t, { kind: 'kick_out' }]);
        if (beat % 4 === 0 && bib === 24) this.events.push(['build_start', t, {}]);
        if (beat % 4 === 0 && bib === 8) this.events.push(['change', t, { kind: 'timbre_change' }]);
        if (beat % 4 === 0 && bib % 8 === 0) this.events.push(['phrase', t, { bars: 8 }]);
      }
      this.lastBeat = beat;
    }
    let kick = kickOn ? Math.exp(-ph * spb / 0.12) : 0;
    if (state === 'build') { const roll = bib < 28 ? 2 : 4; kick = Math.max(kick, .6 * Math.exp(-((b * roll) % 1) * spb / roll / .05) * (bib - 23) / 8); }
    const snare = state !== 'breakdown' ? Math.exp(-(((b - 1) % 2 + 2) % 2) * spb / 0.14) : 0;
    const hat = Math.exp(-(((b - .5) % 1 + 1) % 1) * spb / 0.05) * (state === 'breakdown' ? .3 : 1);
    let bass;
    if (fl === 'psy') { const s = (b * 4) % 4; bass = s < 1 ? 0 : Math.exp(-((s % 1) * spb / 4) / 0.06); } else bass = Math.exp(-(((b - .5) % 1 + 1) % 1) * spb / 0.18);
    bass *= state === 'breakdown' ? .25 : 1;
    const build = state === 'build' ? clamp((bib - 24) / 8) : 0;
    const energy = { drop: 1, normal: .75, breakdown: .3, build: .45 + .5 * build }[state];
    const acid = (0.5 + 0.5 * Math.sin(el * 0.7)) * (fl === 'psy' ? 1 : .2);
    for (let i = 0; i < SPEC_N; i++) {
      const x = i / (SPEC_N - 1);
      let v = kick * Math.exp(-(((x - .06) / .06) ** 2)) + bass * .9 * Math.exp(-(((x - .15) / .08) ** 2));
      v += snare * .7 * Math.exp(-(((x - .5) / .2) ** 2)) + hat * .6 * Math.exp(-(((x - .88) / .1) ** 2));
      v += (.25 + .15 * Math.sin(el * 2 + i * .7)) * energy * (1 - x * .5) + acid * .4 * Math.exp(-(((x - .45 - .2 * Math.sin(el)) / .07) ** 2));
      F.spectrum[i] = clamp(v);
    }
    Object.assign(F, { t, bpm, beat_phase: ph, beat_count: beat, bar_beat: beat % 4, bar_count: bar, bar_in_phrase: bib % 8,
      level: energy * (.6 + .4 * kick), energy, sub: kick * .9, bass: Math.max(kick * .8, bass), lowmid: .4 * energy + .3 * snare,
      mid: .35 * energy + .4 * acid, high: .3 * energy + .6 * hat, kick_env: kick, snare_env: snare, hat_env: hat, acid, build, state, flavor: fl });
    const ev = this.events; this.events = [];
    return [F, ev];
  }
}

// ------------------------------------------------------------------------------------------------ reactor
export class Reactor {
  constructor(url = 'ws://localhost:8766') {
    this.url = url; this.frame = null; this.rx = 0; this.events = []; this.offset = null; this.bestRtt = 1e9; this.connected = false;
    this.connect();
  }
  connect() {
    let ws;
    try { ws = new WebSocket(this.url); } catch (e) { setTimeout(() => this.connect(), 3000); return; }
    this.ws = ws;
    ws.onopen = () => { this.connected = true; this.pingN = 0; this.ping(); };
    ws.onclose = () => { this.connected = false; setTimeout(() => this.connect(), 3000); };
    ws.onerror = () => {};
    ws.onmessage = (m) => {
      let msg; try { msg = JSON.parse(m.data); } catch (e) { return; }
      const ty = msg.type;
      if (ty === 'pong') {
        const recv = now(), rtt = recv - msg.t0;
        if (rtt < this.bestRtt) { this.bestRtt = rtt; this.offset = msg.server_t - (msg.t0 + recv) / 2; }
      } else if (ty === 'frame') { this.frame = msg; this.rx = now(); }
      else if (['kick', 'snare', 'hat', 'drop', 'change', 'phrase', 'build_start', 'breakdown', 'track_change', 'silence', 'lift'].includes(ty)) {
        this.events.push(msg); if (this.events.length > 200) this.events.splice(0, this.events.length - 200);
      }
    };
  }
  ping() {
    if (!this.connected) return;
    try { this.ws.send(JSON.stringify({ type: 'ping', id: ++this.pingN, t0: now() })); } catch (e) {}
    setTimeout(() => this.ping(), this.pingN < 20 ? 100 : 2000);
  }
  take(t) {
    const fr = this.frame;
    if (!fr || t - this.rx > 0.5 || this.offset === null) return [null, []];
    const F = blankFeatures(); F.source = 'reactor';
    for (const k of ['level', 'energy', 'sub', 'bass', 'lowmid', 'mid', 'high', 'kick_env', 'snare_env', 'hat_env', 'acid', 'build', 'novelty', 'bar_beat', 'bar_count', 'bar_in_phrase', 'beat_count'])
      if (fr[k] != null) F[k] = fr[k];
    F.bpm = fr.bpm > 40 ? fr.bpm : 120;
    F.state = fr.state || 'normal'; F.silence = !!fr.silence;
    const fl = fr.flavor || 'other';
    F.flavor = fl === 'psy' || fl === 'techno' ? fl : (F.bpm >= 138 ? 'psy' : 'techno');
    const sp = fr.spectrum || []; for (let i = 0; i < SPEC_N; i++) F.spectrum[i] = sp[i] || 0;
    const tsLocal = (fr.ts || 0) - this.offset;
    const ph = (fr.beat_phase || 0) + Math.max(0, t - tsLocal) * F.bpm / 60;
    const carry = Math.floor(ph);
    F.beat_phase = ph - carry; F.beat_count = (F.beat_count | 0) + carry; F.bar_beat = ((F.bar_beat | 0) + carry) % 4; F.t = t;
    const ev = this.events.map((m) => [m.type, (m.at ?? m.t ?? 0) - this.offset, m]); this.events = [];
    return [F, ev];
  }
}

// ------------------------------------------------------------------------------------------------ browser audio
export class BrowserAudio {
  // Analyses a MediaStream (shared tab / system audio, or a mic) with WebAudio: AGC'd bands, kick/snare/hat onsets
  // (spectral flux), tempo from the onset envelope's autocorrelation, a beat clock phase-locked to the kicks,
  // kick-out / kick-return (breakdown / drop) detection.
  constructor(stream) {
    this.ctx = new AudioContext();
    const src = this.ctx.createMediaStreamSource(stream);
    this.an = this.ctx.createAnalyser(); this.an.fftSize = 2048; this.an.smoothingTimeConstant = 0;
    src.connect(this.an);
    this.bins = new Float32Array(this.an.frequencyBinCount); this.prev = new Float32Array(this.bins.length);
    this.hz = this.ctx.sampleRate / this.an.fftSize;
    this.agc = { sub: 1e-3, bass: 1e-3, lowmid: 1e-3, mid: 1e-3, high: 1e-3, spec: 1e-3, kick: 1e-3, snare: 1e-3, hat: 1e-3 };
    this.env = { kick: 0, snare: 0, hat: 0, energy: 0 };
    this.onsets = []; this.bpm = 125; this.phase = 0; this.beat = 0; this.lastT = null; this.lastKick = -9;
    this.kickBeats = 0; this.noKickBeats = 0; this.events = []; this.state = 'normal'; this.lastBeatInt = 0;
    this.specEdges = Array.from({ length: SPEC_N + 1 }, (_, i) => 30 * Math.pow(16000 / 30, i / SPEC_N));
    this.slowE = 0; this.longE = 0;
  }
  band(lo, hi) { let s = 0, n = 0; const a = Math.max(1, Math.floor(lo / this.hz)), b = Math.min(this.bins.length - 1, Math.ceil(hi / this.hz)); for (let i = a; i <= b; i++) { s += this.bins[i]; n++; } return n ? s / n : 0; }
  flux(lo, hi) { let s = 0; const a = Math.max(1, Math.floor(lo / this.hz)), b = Math.min(this.bins.length - 1, Math.ceil(hi / this.hz)); for (let i = a; i <= b; i++) { const d = this.bins[i] - this.prev[i]; if (d > 0) s += d; } return s / Math.max(1, b - a + 1); }
  norm(k, v, decay) { this.agc[k] = Math.max(v, this.agc[k] * decay); return clamp(v / (this.agc[k] + 1e-9)); }
  step(t) {
    const dt = this.lastT === null ? 1 / 60 : clamp(t - this.lastT, 0, .1); this.lastT = t;
    const db = new Float32Array(this.bins.length); this.an.getFloatFrequencyData(db);
    this.prev.set(this.bins);
    for (let i = 0; i < db.length; i++) this.bins[i] = Math.pow(10, Math.max(-100, db[i]) / 20);
    const dec = Math.pow(0.5, dt / 8);
    const F = blankFeatures(); F.source = 'browser'; F.t = t;
    F.sub = this.norm('sub', this.band(20, 60), dec); F.bass = this.norm('bass', this.band(20, 200), dec);
    F.lowmid = this.norm('lowmid', this.band(200, 800), dec); F.mid = this.norm('mid', this.band(800, 3500), dec); F.high = this.norm('high', this.band(3500, 16000), dec);
    for (let i = 0; i < SPEC_N; i++) F.spectrum[i] = this.band(this.specEdges[i], this.specEdges[i + 1]);
    const smax = Math.max(...F.spectrum); this.agc.spec = Math.max(smax, this.agc.spec * dec);
    for (let i = 0; i < SPEC_N; i++) F.spectrum[i] = clamp(Math.sqrt(F.spectrum[i] / (this.agc.spec + 1e-9)));
    // onsets (spectral flux per band, adaptive)
    const fk = this.norm('kick', this.flux(40, 130), Math.pow(.5, dt / 4)), fs = this.norm('snare', this.flux(300, 4000), Math.pow(.5, dt / 4)), fh = this.norm('hat', this.flux(7000, 16000), Math.pow(.5, dt / 4));
    const tau = (x) => Math.exp(-dt / x);
    this.env.kick = Math.max(fk > .55 ? fk : 0, this.env.kick * tau(.12));
    this.env.snare = Math.max(fs > .6 ? fs : 0, this.env.snare * tau(.14));
    this.env.hat = Math.max(fh > .6 ? fh : 0, this.env.hat * tau(.06));
    const level = (F.bass + F.lowmid + F.mid + F.high) / 4;
    this.env.energy += (level - this.env.energy) * (1 - tau(.6));
    // tempo: autocorrelation of the kick-flux envelope (~8 s), 90..180 BPM
    this.onsets.push(fk); if (this.onsets.length > 480) this.onsets.shift();
    if (this.onsets.length > 240 && Math.random() < .05) {
      const x = this.onsets, n = x.length, fps = 1 / Math.max(dt, 1e-3);
      let best = 0, bl = 0;
      for (let bpm = 90; bpm <= 180; bpm += .5) {
        const lag = 60 / bpm * fps; let s = 0;
        for (let i = Math.ceil(lag); i < n; i++) { const j = i - lag, j0 = Math.floor(j), f = j - j0; s += x[i] * (x[j0] * (1 - f) + (x[j0 + 1] || 0) * f); }
        s /= (n - lag);
        if (s > best) { best = s; bl = bpm; }
      }
      if (bl) this.bpm += (bl - this.bpm) * .3;
    }
    // beat clock, phase-locked to kicks
    this.phase += dt * this.bpm / 60;
    if (fk > .55 && t - this.lastKick > 60 / this.bpm * .5) {
      this.lastKick = t;
      let e = this.phase - Math.round(this.phase); this.phase -= e * .35;
    }
    if (this.phase >= 1) { this.phase -= 1; this.beat++; this.onBeat(t); }
    F.beat_phase = this.phase; F.beat_count = this.beat; F.bar_beat = this.beat % 4; F.bar_count = Math.floor(this.beat / 4);
    F.bpm = this.bpm; F.kick_env = this.env.kick; F.snare_env = this.env.snare; F.hat_env = this.env.hat;
    F.level = clamp(level * 1.3); F.energy = clamp(this.env.energy * 1.4); F.state = this.state; F.flavor = this.bpm > 138 ? 'psy' : 'techno';
    F.silence = level < .01;
    const ev = this.events; this.events = [];
    return [F, ev];
  }
  onBeat(t) {
    const kicked = t - this.lastKick < 60 / this.bpm * .6;
    if (this.beat % 32 === 0) this.events.push(['phrase', t, { bars: 8 }]);
    if (kicked) { this.kickBeats++; if (this.noKickBeats >= 16) { this.events.push(['drop', t, { how: 'kick' }]); this.state = 'drop'; } this.noKickBeats = 0; }
    else { this.noKickBeats++; if (this.noKickBeats === 4) { this.events.push(['change', t, { kind: 'kick_out' }]); this.state = 'breakdown'; } }
    if (this.state === 'drop' && this.kickBeats % 64 === 0) this.state = 'normal';
  }
}

export class Music {
  constructor(useReactor = true) { this.demo = new DemoSong(); this.reactor = useReactor ? new Reactor() : { take: () => [null, []], connected: false }; this.browser = null; this.source = 'demo'; }
  async capture(kind) {
    let stream;
    if (kind === 'mic') stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    else stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, systemAudio: 'include', selfBrowserSurface: 'exclude' });
    if (!stream.getAudioTracks().length) throw new Error('No audio was shared - tick "Share tab audio" / "Also share system audio".');
    this.browser = new BrowserAudio(stream);
  }
  tick(t) {
    let [F, ev] = this.reactor.take(t);
    if (!F && this.browser) [F, ev] = this.browser.step(t);
    if (!F) [F, ev] = this.demo.step(t);
    this.source = F.source;
    return [F, ev];
  }
}
