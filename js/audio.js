// aeiou visualizer - audio input + analysis -> single FEATURES object (audio.F)
// Sources: in-browser analysis (mic/line-in, tab/system capture, file, demo) and the optional
// external reactor (ws://localhost:8766), which overrides any field it provides.
// Latency rules: envelopes are attack-instant / release-smoothed, events fire immediately,
// nothing is queued - each frame reads the newest analyser window / newest reactor message.
window.AEIOU = window.AEIOU || {};

(function(){
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const pnow = () => performance.now() / 1000;
const BANDS = { bass: [25, 150], lowmid: [150, 500], mid: [500, 2000], high: [2000, 12000] };
const RELEASE = { bass: 0.14, lowmid: 0.16, mid: 0.12, high: 0.09, level: 0.2 };
const ANALYSIS_LAG = 0.021;   // ~half an FFT window (2048 @ 48k): transients are seen this late

// spectral-flux onset detector with adaptive threshold (mean + k*std over ~1 s)
class Onset {
  constructor(k, floor, minGap){ this.k = k; this.floor = floor; this.minGap = minGap; this.h = []; this.last = -10; this.thr = 0; this.lastFlux = 0; }
  push(t, flux, gap){
    const H = this.h; H.push([t, flux]);
    while(H.length && t - H[0][0] > 1.2) H.shift();
    let m = 0; for(const x of H) m += x[1]; m /= H.length;
    let v = 0; for(const x of H) v += (x[1] - m) * (x[1] - m); v /= H.length;
    this.thr = m + this.k * Math.sqrt(v) + this.floor;
    // fire on threshold crossing; a much stronger hit may override the refractory window
    if(flux > this.thr && (t - this.last > (gap || this.minGap) || (t - this.last > 0.05 && flux > this.lastFlux * 2.5))){
      this.last = t; this.lastFlux = flux;
      return clamp(0.55 + (flux - this.thr) / (this.thr + 1e-3), 0.55, 1);
    }
    return 0;
  }
}

class AudioEngine {
  constructor(){
    this.ctx = null; this.analyser = null; this.gain = null;
    this.src = null; this.stream = null; this.mediaEl = null;
    this.mode = 'demo'; this.label = 'DEMO'; this.gainValue = 1;
    this.inputLatency = 0.01;
    this.visualLatency = 0.03;          // seconds; user slider ("visual latency offset")
    this.env = { bass: 0, lowmid: 0, mid: 0, high: 0, level: 0 };
    this.kick = 0; this.snare = 0; this.hat = 0; this.drop = 0; this.build = 0; this.energy = 0.5;
    this.fft8 = new Uint8Array(256); this.fftSm = new Float32Array(256);
    this.events = []; this.silent = true; this.silentTime = 10;
    this.ceil = { bass: -50, lowmid: -50, mid: -50, high: -50, level: -50, spec: -40 };
    this.prevDb = null;
    this.okick = new Onset(1.5, 2.0, 0.17); this.osnare = new Onset(1.8, 3.0, 0.12); this.ohat = new Onset(1.6, 2.0, 0.06);
    this.onsets = [];
    this.bpm = 120; this.bpmConf = 0; this.beatPos = 0; this.lastBeatInt = 0;
    this.pendingBpm = 0; this.pendingCount = 0; this.lastEst = 0;
    this.tapTimes = []; this.tapLock = false;
    this.eShort = null; this.eLong = null; this.hShort = null; this.hLong = null; this.lastEdb = -100;
    this.lowTime = 0; this.breakdown = false; this.bassRef = -80; this.breakdownAt = 0; this.lastDrop = -100; this.onsetRate = 0;
    this.reactor = null; this.reactorActive = false; this.reactorHasKicks = 0;
    this.cent = .5; this.flat = .3; this.onRate = 4;
    this.wave = new Float32Array(1024 * 4); this.wavePeak = .3; this.waveSeq = 0; this.waveWidth = 0;
    this.levelAvg = -40; this.levelInit = 0; this.quiet = 0; this.lastQuietDur = 0; this.loud = 1;
    this.onB = .3; this.offB = .1; this.acid = 0; this.flavorHint = null;
    this.bar = null; this.bars = []; this.novHist = []; this.lastChange = null; this.changeLog = []; this.pendingChanges = []; this.lastBarIdx = -1;
    this.F = this._emptyF();
  }
  _emptyF(){ return { bass: 0, lowmid: 0, mid: 0, high: 0, level: 0, kick: 0, snare: 0, hat: 0, beatPos: 0, beat: 0, beatCount: 0,
    bpm: 120, bpmConf: 0, tapLock: false, energy: .5, drop: 0, build: 0, breakdown: false, silent: true, fft: this.fft8, events: [], source: 'demo' }; }

  async _ensure(){
    if(!this.ctx){
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC({ latencyHint: 'interactive' });
      this.gain = this.ctx.createGain(); this.gain.gain.value = this.gainValue;
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048; this.analyser.smoothingTimeConstant = 0;
      this.analyser.minDecibels = -140; this.analyser.maxDecibels = 0;
      this.gain.connect(this.analyser);
      // stereo waveform taps (oscilloscope): splitter -> L / R analysers
      this.split = this.ctx.createChannelSplitter(2);
      this.gain.connect(this.split);
      this.anL = this.ctx.createAnalyser(); this.anR = this.ctx.createAnalyser();
      this.anL.fftSize = this.anR.fftSize = 2048;
      this.split.connect(this.anL, 0); this.split.connect(this.anR, 1);
      this.tdM = new Float32Array(2048); this.tdL = new Float32Array(2048); this.tdR = new Float32Array(2048);
      this.freq = new Float32Array(this.analyser.frequencyBinCount);
      this.pw = new Float32Array(this.analyser.frequencyBinCount);
    }
    if(this.ctx.state === 'suspended') await this.ctx.resume();
  }
  stop(){
    try { if(this.src) this.src.disconnect(); } catch(e){}
    if(this.stream) this.stream.getTracks().forEach(t => t.stop());
    if(this.mediaEl){ this.mediaEl.pause(); URL.revokeObjectURL(this.mediaEl.src); }
    this.src = null; this.stream = null; this.mediaEl = null;
    this.mode = 'demo'; this.label = 'DEMO'; this.prevDb = null;
  }
  setGain(g){ this.gainValue = g; if(this.gain) this.gain.gain.value = g; }
  async listInputs(){
    if(!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return [];
    return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput');
  }
  _trackLatency(tr){
    try { const s = tr.getSettings(); this.inputLatency = typeof s.latency === 'number' ? s.latency : 0.01; } catch(e){ this.inputLatency = 0.01; }
  }
  async useMic(deviceId){
    if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
      throw new Error('getUserMedia unavailable - open via http://localhost (start.bat), not file://');
    await this._ensure();
    const audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 }, latency: { ideal: 0 } };
    if(deviceId) audio.deviceId = { exact: deviceId };
    const stream = await navigator.mediaDevices.getUserMedia({ audio, video: false });
    this.stop();
    this.stream = stream;
    this.src = this.ctx.createMediaStreamSource(stream); this.src.connect(this.gain);
    const tr = stream.getAudioTracks()[0];
    this._trackLatency(tr);
    this.mode = 'mic'; this.label = 'IN: ' + (tr && tr.label ? tr.label : 'input');
    tr && tr.addEventListener('ended', () => { if(this.stream === stream) this.stop(); });
    return this.label;
  }
  async useDisplay(){
    if(!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia)
      throw new Error('getDisplayMedia unavailable in this browser/context');
    await this._ensure();
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: { displaySurface: 'monitor', frameRate: 1, width: 320 },
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, suppressLocalAudioPlayback: false },
      systemAudio: 'include', windowAudio: 'system', selfBrowserSurface: 'include', surfaceSwitching: 'include', monitorTypeSurfaces: 'include'
    });
    const at = stream.getAudioTracks();
    if(!at.length){
      stream.getTracks().forEach(t => t.stop());
      const e = new Error('No audio was shared. Pick "Entire screen" and switch ON "Also share system audio".');
      e.noAudio = true; throw e;
    }
    this.stop();
    this.stream = stream;   // video track kept alive (some Chrome builds end capture otherwise), at 1 fps
    this.src = this.ctx.createMediaStreamSource(new MediaStream(at)); this.src.connect(this.gain);
    this._trackLatency(at[0]);
    this.mode = 'display'; this.label = 'CAPTURE: ' + (at[0].label || 'system audio');
    at[0].addEventListener('ended', () => { if(this.stream === stream) this.stop(); });
    return this.label;
  }
  async useFile(file){
    await this._ensure();
    this.stop();
    const el = new Audio(); el.src = URL.createObjectURL(file); el.loop = true;
    this.mediaEl = el;
    this.src = this.ctx.createMediaElementSource(el);
    this.src.connect(this.gain); this.src.connect(this.ctx.destination);
    await el.play();
    this.inputLatency = -(this.ctx.outputLatency || this.ctx.baseLatency || 0.02);  // we analyse BEFORE it is heard
    this.mode = 'file'; this.label = 'FILE: ' + file.name;
    return this.label;
  }

  // ------------------------------------------------------------ tempo control
  tap(){
    const now = pnow();
    if(this.tapTimes.length && now - this.tapTimes[this.tapTimes.length - 1] > 2.0) this.tapTimes = [];
    this.tapTimes.push(now);
    if(this.tapTimes.length > 8) this.tapTimes.shift();
    this.beatPos = Math.round(this.beatPos);          // the tap IS a beat (acoustic time)
    if(this.tapTimes.length >= 2){
      const n = this.tapTimes.length, iv = (this.tapTimes[n - 1] - this.tapTimes[0]) / (n - 1);
      if(iv > 0.25 && iv < 1.5){ this.bpm = 60 / iv; this.tapLock = true; this.bpmConf = 1; }
    }
    return this.bpm;
  }
  unlockTempo(){ this.tapLock = false; this.tapTimes = []; }
  nudge(beats){ this.beatPos += beats; }

  // ------------------------------------------------------------ per frame
  update(dt){
    const now = pnow();
    this.events.length = 0;
    const R = this.reactor;
    const ra = !!(R && R.fresh(now));
    if(ra !== this.reactorActive){ this.reactorActive = ra; this.events.push(ra ? 'reactor-on' : 'reactor-off'); }
    if(this.mode === 'demo' || !this.analyser) this._demo(dt, now, ra);
    else this._analyze(dt, now, ra);
    if(ra) this._applyReactor(dt, now);
    // beat clock (beatPos = ACOUSTIC beat position "now"); display leads by visual latency
    this.beatPos += dt * this.bpm / 60;
    const disp = this.beatPos + this.visualLatency * this.bpm / 60;
    const bi = Math.floor(disp);
    if(bi > this.lastBeatInt){
      this.lastBeatInt = bi; this.events.push('beat');
      if(this.mode === 'demo' && !ra){ this.kick = 1; this.events.push('kick'); if(bi % 2 === 1){ this.snare = 1; this.events.push('snare'); } }
    }
    this._barAccumulate(dt, now, ra);
    const k = Math.exp(-dt * 7.5);
    this.kick *= k; this.snare *= Math.exp(-dt * 9); this.hat *= Math.exp(-dt * 14);
    this.drop *= Math.exp(-dt / 2.8);
    const F = this.F;
    F.bass = this.env.bass; F.lowmid = this.env.lowmid; F.mid = this.env.mid; F.high = this.env.high; F.level = this.env.level;
    F.kick = this.kick; F.snare = this.snare; F.hat = this.hat;
    F.beatPos = disp; F.beat = disp - Math.floor(disp); F.beatCount = Math.floor(disp);
    F.bpm = this.bpm; F.bpmConf = this.bpmConf; F.tapLock = this.tapLock;
    F.energy = this.energy; F.drop = this.drop; F.build = this.build; F.breakdown = this.breakdown; F.silent = this.silent;
    F.fft = this.fft8; F.events = this.events; F.source = ra ? 'reactor' : this.mode;
    this._wave(dt, ra);
    F.wave = this.wave; F.waveSeq = this.waveSeq;
    F.offbass = clamp(this.offB / (this.onB + 1e-3), 0, 2); F.acid = this.acid;
    { let c = 0; for(const e of this.events) if(e === 'kick' || e === 'snare' || e === 'hat') c++; this.onRate += (c / Math.max(dt, 1e-3) - this.onRate) * (1 - Math.exp(-dt / 3)); }
    F.bright = this.mode === 'demo' && !ra ? .5 : this.cent; F.rough = this.mode === 'demo' && !ra ? .3 : this.flat; F.dense = clamp(this.onRate / 10, 0, 1);
    F.downAnchor = ra ? this.downAnchor : undefined; F.phraseAnchor = ra ? this.phraseAnchor : undefined; F.dbConf = ra ? this.dbConf : 0;
    F.loud = this.mode === 'demo' && !ra ? 1 : this.loud; F.quiet = this.mode === 'demo' && !ra ? 0 : this.quiet; F.lastQuietDur = this.lastQuietDur;
    F.flavorHint = ra && this.reactor.latest ? (this.reactor.latest.flavor || null) : null;
  }

  _demo(dt, now, ra){
    const ph = this.beatPos % 1, k = Math.exp(-ph * 6);
    const s = (f, o) => 0.5 + 0.5 * Math.sin(now * f + o);
    this._env({ bass: 0.25 + 0.6 * k, lowmid: 0.3 + 0.3 * s(0.7, 1), mid: 0.3 + 0.35 * s(1.1, 2),
      high: 0.2 + 0.3 * s(2.3, 0) * (ph > 0.45 && ph < 0.6 ? 1.5 : 0.7), level: 0.45 + 0.2 * k }, dt);
    this.energy = 0.5 + 0.1 * Math.sin(now * 0.1);
    this.silent = false;
    for(let i = 0; i < 256; i++){
      const x = i / 255;
      const v = (0.85 - 0.6 * x) * (0.55 + 0.45 * Math.sin(i * 0.37 + now * 3.1) * Math.sin(i * 0.11 - now * 1.3)) + (x < 0.15 ? 0.4 * k : 0);
      this.fft8[i] = clamp(v, 0, 1) * 255;
    }
    if(!this.tapLock && !ra) this.bpm += (120 - this.bpm) * Math.min(1, dt);
    if(!ra && ph > 0.5 && ph < 0.5 + dt * 2.1 && Math.random() < 0.8){ this.hat = 0.8; this.events.push('hat'); }
  }

  // attack-instant, release-smoothed
  _env(tgt, dt){
    for(const b in tgt){
      const cur = this.env[b], v = tgt[b];
      this.env[b] = v >= cur ? v : cur + (v - cur) * (1 - Math.exp(-dt / RELEASE[b]));
    }
  }

  _analyze(dt, now, ra){
    const an = this.analyser, f = this.freq, pw = this.pw, n = f.length;
    an.getFloatFrequencyData(f);
    const binHz = this.ctx.sampleRate / an.fftSize;
    let total = 0;
    for(let i = 0; i < n; i++){ const db = f[i]; const p = (db > -160 && isFinite(db)) ? Math.pow(10, db / 10) : 0; pw[i] = p; total += p; }
    const bandPow = (lo, hi) => {
      const a = Math.max(1, Math.floor(lo / binHz)), b = Math.min(n - 1, Math.ceil(hi / binHz));
      let s = 0; for(let i = a; i <= b; i++) s += pw[i]; return s / (b - a + 1);
    };
    const dbs = {};
    for(const b in BANDS) dbs[b] = 10 * Math.log10(bandPow(BANDS[b][0], BANDS[b][1]) + 1e-20);
    dbs.level = 10 * Math.log10(total / n + 1e-20);
    // adaptive silence (relative to the recent music level, works with noisy DJ inputs) + loudness envelope
    if(dbs.level > -92 && this.levelInit < 2){ this.levelAvg = this.levelInit ? Math.max(this.levelAvg, dbs.level) : dbs.level; this.levelInit += dt; }
    const qThr = Math.max(-100, Math.min(-52, this.levelAvg - 38));
    const isQ = dbs.level < qThr;
    if(isQ) this.quiet += dt;
    else { if(this.quiet > 0.4){ this.lastQuietDur = this.quiet; this.events.push('return'); } this.quiet = 0;
           this.levelAvg += (dbs.level - this.levelAvg) * (1 - Math.exp(-dt / (this.levelInit < 20 ? 8 : 45))); this.levelInit += dt; }
    const lt = Math.max(0, Math.min(1, (dbs.level - (this.levelAvg - 26)) / 22));
    this.loud += (lt - this.loud) * (1 - Math.exp(-dt / (lt > this.loud ? 0.6 : 3.0)));
    this.silent = this.quiet > 0.25 || dbs.level < -100;
    this.silentTime = this.silent ? this.silentTime + dt : 0;
    const tgt = {};
    for(const b in dbs){
      const c = this.ceil;
      c[b] = dbs[b] > c[b] ? dbs[b] : Math.max(-75, c[b] - 0.8 * dt);
      tgt[b] = Math.pow(clamp((dbs[b] - (c[b] - 30)) / 30, 0, 1), 1.7);
    }
    this._env(tgt, dt);
    // flavor features: bass between the kicks (rolling psy bassline) vs on the kick; acid resonance
    { const ph = (this.beatPos % 1 + 1) % 1, k = 1 - Math.exp(-dt / 4);
      if(ph < 0.15) this.onB += (tgt.bass - this.onB) * k; else if(ph > 0.3 && ph < 0.95) this.offB += (tgt.bass - this.offB) * k;
      const a0 = Math.floor(400 / binHz), a1 = Math.min(n - 1, Math.ceil(3000 / binHz)); let mx = 0, sm = 0;
      for(let i = a0; i <= a1; i++){ mx = Math.max(mx, pw[i]); sm += pw[i]; }
      const peaky = clamp((Math.log10(mx / (sm / (a1 - a0 + 1) + 1e-20) + 1e-9) - 0.8) / 1.0, 0, 1) * clamp(tgt.mid * 2, 0, 1);
      this.acid += (peaky - this.acid) * (1 - Math.exp(-dt / 2)); }
    this.bassRef = dbs.bass > this.bassRef ? dbs.bass : Math.max(-80, this.bassRef - 0.25 * dt);

    // timbre descriptors for SMART mode: brightness (centroid) and roughness (spectral flatness)
    { let sp = 0, sf = 0, lnS = 0, ar = 0, cnt = 0;
      const a0 = Math.floor(200 / binHz), a1 = Math.min(n - 1, Math.ceil(8000 / binHz));
      for(let i = 1; i < n; i++){ sp += pw[i]; sf += pw[i] * i * binHz; if(i >= a0 && i <= a1){ lnS += Math.log(pw[i] + 1e-20); ar += pw[i]; cnt++; } }
      const cHz = sp > 0 ? sf / sp : 500;
      const b = clamp((Math.log2(Math.max(cHz, 50)) - Math.log2(400)) / (Math.log2(5000) - Math.log2(400)), 0, 1);
      const fl = cnt && ar > 0 ? Math.exp(lnS / cnt) / (ar / cnt) : 0;
      const k = 1 - Math.exp(-dt / 2);
      if(!this.silent){ this.cent += (b - this.cent) * k; this.flat += (clamp((fl - .03) / .3, 0, 1) - this.flat) * k; } }
    // log spectrum 30 Hz..16 kHz (attack-instant)
    let specMax = -200;
    for(let i = 0; i < 256; i++){
      const f0 = 30 * Math.pow(16000 / 30, i / 256), f1 = 30 * Math.pow(16000 / 30, (i + 1) / 256);
      const a = Math.max(1, Math.floor(f0 / binHz)), b = Math.max(a, Math.min(n - 1, Math.floor(f1 / binHz)));
      let s = 0; for(let k = a; k <= b; k++) s += pw[k];
      const db = 10 * Math.log10(s / (b - a + 1) + 1e-20) + 3 * Math.log2(1 + i / 32);
      if(db > specMax) specMax = db;
      const v = clamp((db - (this.ceil.spec - 50)) / 50, 0, 1), sm = this.fftSm[i];
      this.fftSm[i] = v > sm ? v : sm + (v - sm) * (1 - Math.exp(-dt / 0.12));
      this.fft8[i] = this.fftSm[i] * 255;
    }
    this.ceil.spec = specMax > this.ceil.spec ? specMax : Math.max(-80, this.ceil.spec - dt);

    // spectral flux per region (dB domain -> independent of input gain)
    const bin = hz => Math.min(n - 1, Math.max(1, Math.round(hz / binHz)));
    const kA = bin(30), kB = bin(150), bA = bin(160), bB = bin(400), sA = bin(1500), sB = bin(5000), hA = bin(7000), hB = bin(15000);
    if(!this.prevDb) this.prevDb = new Float32Array(n).fill(-120);
    const floorDb = this.ceil.level - 70;
    let fk = 0, fs = 0, fh = 0, fb = 0;
    for(let i = 1; i <= hB; i++){
      const db = Math.max(isFinite(f[i]) ? f[i] : -200, floorDb);
      const d = db - this.prevDb[i]; this.prevDb[i] = db;
      if(d <= 0) continue;
      if(i >= kA && i <= kB) fk += d;
      else if(i >= bA && i <= bB) fb += d;
      else if(i >= sA && i <= sB) fs += d;
      else if(i >= hA) fh += d;
    }
    fs /= Math.max(1, (sB - sA) / 8); fh /= Math.max(1, (hB - hA) / 8); fb /= Math.max(1, (bB - bA) / 8);
    const ibi = 60 / this.bpm;
    const useLocalBeats = !(ra && this.reactor.latest && (this.reactor.latest.nextBeat !== undefined || this.reactor.latest.beatPhase !== undefined));
    const useLocalKicks = !(ra && now - this.reactorHasKicks < 5);
    if(!this.silent){
      const ks = this.okick.push(now, fk, Math.max(0.17, ibi * 0.4));
      if(ks && this.env.bass > 0.08){
        if(useLocalKicks){ this.kick = Math.max(this.kick, ks); this.events.push('kick'); }
        if(!this.breakdown) this.onsets.push(now);
        this.onsetRate = this.onsetRate * 0.9 + 0.1;
        if(useLocalBeats && !this.breakdown && !(this.tapLock && this.tapTimes.length && now - this.tapTimes[this.tapTimes.length - 1] < 1)){
          // PLL toward the onset's ACOUSTIC time (it happened inputLatency+analysis lag ago)
          const lag = (this.inputLatency + ANALYSIS_LAG) * this.bpm / 60;
          const pos = this.beatPos - lag, ph = pos - Math.floor(pos);
          const err = ph < 0.5 ? ph : ph - 1;
          if(Math.abs(err) < 0.3) this.beatPos -= err * (this.tapLock ? 0.08 : 0.2);
        }
        // fast drop: a big kick right after a breakdown == the drop, on the beat
        if(this.breakdown && now - this.breakdownAt > 4) this.dropArm = now;
      }
      const ss = this.osnare.push(now, fs);
      if(ss && useLocalKicks && fs > fh * 1.1 && fb > 1.5){ this.snare = Math.max(this.snare, ss); this.events.push('snare'); }
      const hs = this.ohat.push(now, fh);
      if(hs && useLocalKicks){ this.hat = Math.max(this.hat, hs); this.events.push('hat'); }
    }
    this._dbgBass = dbs.bass;
    // fast drop: within 150 ms of a kick after a breakdown, bass jumps far above the breakdown level
    if(this.breakdown && now - this.breakdownAt > 4 && this.eLong !== null && dbs.bass - this.eLong > 11 && now - this.lastDrop > 12) this._drop(now);
    if(this.dropArm && now - this.dropArm < 0.15 && this.breakdown && this.eLong !== null && dbs.bass - this.eLong > 8 && now - this.lastDrop > 12){ this.dropArm = 0; this._drop(now); }
    if(useLocalBeats && !this.breakdown && now - this.lastEst > 0.5){ this.lastEst = now; this._estimateBpm(now); }

    // energy surge / breakdown / build - averaged in POWER (dB of mean, not mean of dB)
    const eP = bandPow(25, 150), hP = bandPow(2000, 12000);
    if(this.eShort === null || this.silentTime > 2){ this.eShortP = this.eLongP = eP; this.hShortP = this.hLongP = hP; this.eShort = 0; }
    this.eShortP += (eP - this.eShortP) * (1 - Math.exp(-dt / 0.4));
    this.eLongP  += (eP - this.eLongP)  * (1 - Math.exp(-dt / 6));
    this.hShortP += (hP - this.hShortP) * (1 - Math.exp(-dt / 1.0));
    this.hLongP  += (hP - this.hLongP)  * (1 - Math.exp(-dt / 10));
    this.eShort = 10 * Math.log10(this.eShortP + 1e-20); this.eLong = 10 * Math.log10(this.eLongP + 1e-20);
    this.hShort = 10 * Math.log10(this.hShortP + 1e-20); this.hLong = 10 * Math.log10(this.hLongP + 1e-20);
    const diff = this.eShort - this.eLong;
    this.energy = clamp((diff + 10) / 20, 0, 1);
    if(diff < -5 && !this.silent) this.lowTime += dt; else this.lowTime = Math.max(0, this.lowTime - dt * 0.5);
    if(this.lowTime > 2 && !this.breakdown){ this.breakdown = true; this.breakdownAt = now; this.events.push('breakdown'); }
    // build progress: rising highs + time in breakdown + onset density (snare rolls)
    const bt = this.breakdown ? clamp(0.5 * clamp((this.hShort - this.hLong) / 6, 0, 1) + 0.5 * clamp((now - this.breakdownAt - 4) / 20, 0, 1), 0, 1) : 0;
    this.build += (bt - this.build) * (1 - Math.exp(-dt / 0.6));
    if(diff > 5 && this.env.bass > 0.4 && now - this.lastDrop > 12 && (this.breakdown || diff > 9)) this._drop(now);
    if(this.silentTime > 3) this.kick *= 0.5;
  }

  // ---------------------------------------------------------------- novelty / musical change detection
  // Per bar (4 beats, evaluated on the downbeat): fingerprint = 8 log bands + centroid + kick/snare/hat presence +
  // offbeat bass + acid. Novelty = distance to the mean of the previous 6 bars, normalised by its own running stats.
  _barAccumulate(dt, now, ra){
    if(!this.bar) this.bar = { n: 0, bands: new Float32Array(8), cen: 0, kick: 0, snare: 0, hat: 0, lvl: 0, sil: 0, onb: 0, onn: 0 };
    const B = this.bar, f = this.fft8;
    let tot = 0, cw = 0;
    for(let i = 0; i < 8; i++){ let s = 0; for(let k = i * 32; k < i * 32 + 32; k++) s += f[k]; s /= 32 * 255; B.bands[i] += s; }
    for(let k = 0; k < 256; k += 4){ tot += f[k]; cw += f[k] * k; }
    B.cen += tot > 0 ? cw / tot / 255 : 0; B.lvl += this.env.level; B.n++;
    if(this.silent) B.sil++;
    { const ph = (this.beatPos % 1 + 1) % 1; if(ph < 0.15){ B.onb += this.env.bass; B.onn++; } }
    for(const e of this.events){ if(e === 'kick') B.kick++; else if(e === 'snare') B.snare++; else if(e === 'hat') B.hat++; }
    // fire pending (scheduled) reactor changes at their downbeat
    for(let i = this.pendingChanges.length - 1; i >= 0; i--){
      const c = this.pendingChanges[i];
      if(now >= c.fire){ this.pendingChanges.splice(i, 1); this._change(c.kind, c.mag, 'reactor'); }
    }
    const barIdx = Math.floor(this.lastBeatInt / 4);
    if(barIdx === this.lastBarIdx || !this.events.includes('beat') || this.lastBeatInt % 4 !== 0) return;
    this.lastBarIdx = barIdx;
    if(B.n < 10){ this.bar = null; return; }
    const v = Array.from(B.bands, x => x / B.n);
    const fp = { v, cen: B.cen / B.n, kick: B.onn ? B.onb / B.onn : 0, snare: Math.min(1, B.snare / 2), hat: Math.min(1, B.hat / 8),
                 off: Math.min(1.5, this.offB / (this.onB + 1e-3)), acid: this.acid, lvl: B.lvl / B.n, sil: B.sil / B.n };
    this.bar = null;
    const H = this.bars;
    if(H.length >= 4 && fp.sil < .5){
      const prev = H.slice(-6);
      const mean = k => prev.reduce((a, b) => a + (k === 'v' ? 0 : b[k]), 0) / prev.length;
      const mv = v.map((_, i) => prev.reduce((a, b) => a + b.v[i], 0) / prev.length);
      const dBand = Math.sqrt(v.reduce((a, x, i) => a + (x - mv[i]) * (x - mv[i]), 0)) * 4;
      const dLow = (Math.abs(v[0] - mv[0]) + Math.abs(v[1] - mv[1])) * 3;
      const dTim = (Math.abs(fp.cen - mean('cen')) * 6 + Math.abs(v[4] - mv[4]) + Math.abs(v[5] - mv[5]) + Math.abs(v[6] - mv[6])) * 2 + Math.abs(fp.acid - mean('acid')) * 2;
      const dKick = fp.kick - mean('kick'), dHat = fp.hat - mean('hat'), dSn = fp.snare - mean('snare');
      const raw = dBand + Math.abs(dKick) * 1.5 + (Math.abs(dHat) + Math.abs(dSn)) * .6 + Math.abs(fp.off - mean('off')) * .5;
      const N = this.novHist; N.push(raw); if(N.length > 24) N.shift();
      const nm = N.reduce((a, b) => a + b, 0) / N.length, ns = Math.sqrt(N.reduce((a, b) => a + (b - nm) * (b - nm), 0) / N.length) + .02;
      const z = (raw - nm) / ns;
      this.novelty = z;
      const gap = this.bars.length && this.bars[this.bars.length - 1].sil > .5;
      let kind = null;
      if(gap || (z > 4 && dBand > .5)) kind = 'track_change';
      else if(mean('kick') > .4 && fp.kick < mean('kick') * .45) kind = 'kick_out';
      else if(mean('kick') < .3 && fp.kick > Math.max(.4, mean('kick') * 2.2)) kind = 'kick_return';
      else if(z > 1.4){
        if(dLow > dTim && dLow > .25) kind = 'bass_change';
        else if(dTim > .3 && z > 2) kind = 'timbre_change';
        else if(Math.abs(dHat) > .3 || Math.abs(dSn) > .3) kind = dHat + dSn > 0 ? 'layer_in' : 'layer_out';
        else if(z > 2.2) kind = 'timbre_change';
      }
      const reactorDrives = ra && this.reactor && now - this.reactor.lastChangeAt < 90;
      if(kind && !reactorDrives) this._change(kind, Math.max(1, z), 'local');
    }
    H.push(fp); if(H.length > 16) H.shift();
  }
  _change(kind, mag, src){
    const c = { kind, mag: Math.round(mag * 10) / 10, src, t: performance.now() / 1000, beat: this.lastBeatInt };
    this.lastChange = c; this.changeLog.push(c); if(this.changeLog.length > 6) this.changeLog.shift();
    this.events.push('change');
  }

  // ---------------------------------------------------------------- oscilloscope waveform
  // 1024 samples, aligned on a rising zero crossing (stands still like a scope trigger), 3-tap smoothed,
  // auto-gained to a common level. Layout per texel: R mono, G left, B right, A stereo width.
  _wave(dt, ra){
    const W = this.wave, N = 1024;
    let src = null, L = null, Rr = null;
    if(this.analyser && this.mode !== 'demo'){
      this.analyser.getFloatTimeDomainData(this.tdM); this.anL.getFloatTimeDomainData(this.tdL); this.anR.getFloatTimeDomainData(this.tdR);
      src = this.tdM; L = this.tdL; Rr = this.tdR;
    } else if(ra && this.reactor.latest && Array.isArray(this.reactor.latest.waveform) && this.reactor.latest.waveform.length > 32){
      const w = this.reactor.latest.waveform, n = w.length;
      src = new Float32Array(2048); for(let i = 0; i < 2048; i++) src[i] = w[Math.floor(i * n / 2048)] || 0;
      L = Rr = src;
    } else {
      // demo: a kick-shaped wave + a little harmony, locked to the beat clock
      const ph = this.beatPos % 1, t = performance.now() / 1000;
      src = new Float32Array(2048); L = src; Rr = new Float32Array(2048);
      for(let i = 0; i < 2048; i++){
        const s = i / 48000;
        src[i] = Math.sin((s * 55 + ph * 3) * 6.283) * Math.exp(-ph * 4) * .8 + .25 * Math.sin((s * 220 + t * .3) * 6.283) + .12 * Math.sin((s * 660 - t) * 6.283);
        Rr[i] = .8 * src[i] + .2 * Math.sin((s * 330 + t * .7) * 6.283);
      }
    }
    // trigger: first rising zero crossing in the first half (after light smoothing)
    let start = 0;
    for(let i = 1; i < 1024; i++){
      const a = src[i - 1] + src[i], b = src[i] + src[i + 1];
      if(a <= 0 && b > 0){ start = i; break; }
    }
    let pk = 0, wsum = 0, eL = 0, eR = 0;
    for(let i = 0; i < N; i++){ const v = Math.abs(src[start + i]); if(v > pk) pk = v; eL += Math.abs(L[start + i]); eR += Math.abs(Rr[start + i]); }
    if(eR < eL * .08) Rr = L; else if(eL < eR * .08) L = Rr;          // mono source on a stereo tap: one channel is silent
    this.wavePeak = pk > this.wavePeak ? this.wavePeak + (pk - this.wavePeak) * .5 : this.wavePeak + (pk - this.wavePeak) * (1 - Math.exp(-dt / 1.5));
    const g = .85 / Math.max(this.wavePeak, .02);
    for(let i = 0; i < N; i++){
      const j = start + i;
      const sm = (k, a) => (a[Math.max(0, k - 1)] + 2 * a[k] + a[Math.min(2047, k + 1)]) * .25;
      const m = sm(j, src) * g, l = sm(j, L) * g, r = sm(j, Rr) * g;
      W[i * 4] = clamp(m, -1.5, 1.5); W[i * 4 + 1] = clamp(l, -1.5, 1.5); W[i * 4 + 2] = clamp(r, -1.5, 1.5);
      wsum += Math.abs(l - r);
    }
    this.waveWidth += (Math.min(1, wsum / N * 4) - this.waveWidth) * (1 - Math.exp(-dt / .5));
    for(let i = 0; i < N; i++) W[i * 4 + 3] = this.waveWidth;
    this.waveSeq++;
  }

  // the music just hit a bar "1" (the drop's first kick, the music coming back): anchor the bar + phrase grid on the nearest beat
  anchorBar(){
    const disp = this.beatPos + this.visualLatency * this.bpm / 60, ph = disp - Math.floor(disp);
    const b = ph < .5 ? this.lastBeatInt : this.lastBeatInt + 1;
    this.downAnchor = b; this.phraseAnchor = b; this.gridConf = .95; this.dbConf = .95;
    this.F.downAnchor = b; this.F.phraseAnchor = b; this.F.dbConf = .95;
  }

  _drop(now){
    this.lastDrop = now; this.drop = 1; this.kick = 1; this.events.push('kick'); this.breakdown = false; this.lowTime = 0; this.build = 0;
    if(this.eShortP) this.eLongP = Math.max(this.eLongP, this.eShortP * 0.8);
    this.events.push('drop');
  }

  // Override features with whatever the reactor provides (see reactor.js mapping).
  _applyReactor(dt, now){
    const R = this.reactor, L = R.latest;
    const tgt = {};
    for(const b of ['bass', 'lowmid', 'mid', 'high', 'level']) if(L[b] !== undefined) tgt[b] = clamp(L[b], 0, 1.5);
    this._env(tgt, dt);
    // the reactor's energy is normalised per song (~0.96 nearly always): derive a RELATIVE energy from the level instead -
    // the music now vs the last ~20 s (breakdowns read low, drops high, a steady groove sits in the middle)
    if(L.level !== undefined){
      const lv = L.silence ? 0 : clamp(L.level, 0, 1.5);
      if(this.lvSlow === undefined){ this.lvSlow = lv; this.lvFast = lv; }
      this.lvFast += (lv - this.lvFast) * (1 - Math.exp(-dt / 1.2));
      this.lvSlow += (lv - this.lvSlow) * (1 - Math.exp(-dt / 20));
      if(!isFinite(this.lvFast) || !isFinite(this.lvSlow)){ this.lvFast = this.lvSlow = lv; }
      this.energy = clamp(this.lvFast * (.7 + 2.2 * (this.lvFast - this.lvSlow)), 0, 1);   // how loud it is now x how much louder than the last 20 s; silence = 0
      if(!isFinite(this.energy)) this.energy = .55;
    }
    if(isFinite(L.build)) this.build = clamp((L.build - .45) / .4, 0, 1);   // the reactor's build sits ~.4-.6 half the song: only a strong build counts
    if(L.bpm !== undefined && L.bpm > 40 && L.bpm < 220 && !this.tapLock){ this.bpm = L.bpm; this.bpmConf = 1; }
    // real bar grid from the reactor: anchor beat indices of a downbeat and of a phrase start
    // The grid we act on is HELD: the reactor's estimate replaces it only when the reactor is at least as sure as what we
    // hold. A drop / the music coming back is near-certain evidence of a bar "1" (anchorBar) and its certainty fades slowly.
    this.gridConf = (this.gridConf || 0) * Math.exp(-dt / 40);
    if(L.barBeat !== undefined && L.beatCount !== undefined){
      const da = L.beatCount + (this.beatOff || 0) - L.barBeat, conf = L.dbConf !== undefined ? L.dbConf : .5;
      if(this.downAnchor === undefined || conf >= this.gridConf){
        this.downAnchor = da; if(L.barInPhrase !== undefined) this.phraseAnchor = da - 4 * L.barInPhrase;
        this.gridConf = Math.max(this.gridConf, conf);
      }
      this.dbConf = this.gridConf;
    }
    if(Array.isArray(L.fft)){
      const a = L.fft, m = a.length;
      for(let i = 0; i < 256; i++){ const v = a[Math.min(m - 1, Math.floor(i * m / 256))]; this.fft8[i] = clamp(v, 0, 1) * 255; }
    }
    // beat clock: predicted next-beat time (server clock) is best; phase is second best
    const ibi = 60 / this.bpm;
    let target = null;
    if(L.nextBeat !== undefined && R.offset !== null){
      const T = R.toLocal(L.nextBeat);                       // local seconds of the next acoustic beat
      // the reactor's own beat index restarts on track changes: map it onto OUR monotonic counter with an offset
      let k;
      if(L.nextBeatIndex !== undefined){
        k = L.nextBeatIndex + (this.beatOff || 0);
        const guess = this.beatPos + (T - now) / ibi;
        if(k < guess - 4){ const j = Math.round(guess - k); this.beatOff = (this.beatOff || 0) + j; k += j; }
      } else k = Math.round(this.beatPos + (T - now) / ibi);
      target = k - (T - now) / ibi;
    } else if(L.beatPhase !== undefined){
      const ph = L.beatPhase + (now - L.recvAt + (L.latency || 0)) / ibi;
      target = Math.round(this.beatPos - ph) + ph;
    }
    if(target !== null && isFinite(target)){
      const err = target - this.beatPos;
      if(Math.abs(err) > 0.5) this.beatPos = target; else this.beatPos += err * Math.min(1, dt * 12);
      if(Math.floor(this.beatPos + this.visualLatency * this.bpm / 60) < this.lastBeatInt - 1) this.lastBeatInt = Math.floor(this.beatPos);
    }
    if(L.state){
      const bd = L.state === 'breakdown';                     // a build is NOT a breakdown (the reactor reports 'build' ~half the time)
      if(bd && !this.breakdown){ this.breakdown = true; this.breakdownAt = now; this.events.push('breakdown'); }
      else if(!bd && this.breakdown && L.state !== 'silence') this.breakdown = false;
    }
    while(R.changes.length){
      const c = R.changes.shift();
      let fire = now;
      if(c.at !== undefined && R.offset !== null){ fire = R.toLocal(c.at) - this.visualLatency; if(fire - now > 4) fire = now; }
      this.pendingChanges.push({ kind: c.kind, mag: c.mag, fire });
    }
    const ks = clamp(R.lastStrength === undefined ? 1 : R.lastStrength, .4, 1);
    for(const ev of R.takeEvents()){
      if(ev === 'phrase'){ this.events.push('phrase'); continue; }
      if(ev === 'kick'){ this.kick = Math.max(this.kick, ks); this.reactorHasKicks = now; this.events.push('kick'); }
      else if(ev === 'snare'){ this.snare = 1; this.reactorHasKicks = now; this.events.push('snare'); }
      else if(ev === 'hat'){ this.hat = 1; this.events.push('hat'); }
      else if(ev === 'drop'){ if(now - this.lastDrop > 4) this._drop(now); }
      else if(/^classicb?_/.test(ev)) this.events.push(ev);          // classical drop detector (+ its A/B twin) -> main.js, ?try=classic only
      else if(ev === 'breakdown'){ if(!this.breakdown){ this.breakdown = true; this.breakdownAt = now; this.events.push('breakdown'); } }
    }
    this.silent = L.silence === true;
    if(this.silent) this.quiet += dt; else { if(this.quiet > 0.4){ this.lastQuietDur = this.quiet; this.events.push('return'); } this.quiet = 0; }
    // loudness for the master level: the reactor's SLOW energy (not the per-hit level), smoothed over seconds so the room never pumps
    { const src = L.energy !== undefined ? L.energy * 1.6 : (L.level !== undefined ? L.level * 2.5 : undefined);
      if(src !== undefined){ const t = Math.min(1, src); this.loud += (t - this.loud) * (1 - Math.exp(-dt / (t > this.loud ? 0.6 : 3.0))); } }
  }

  _estimateBpm(now){
    this.onsets = this.onsets.filter(t => now - t < 10);
    const on = this.onsets;
    if(on.length < 6){ this.bpmConf *= 0.9; return; }
    const LO = 88, HI = 176, STEP = 0.5, NB = Math.round((HI - LO) / STEP);
    const hist = new Float32Array(NB);
    let tot = 0;
    for(let i = 0; i < on.length; i++) for(let j = i + 1; j < Math.min(on.length, i + 9); j++){
      const ioi = on[j] - on[i];
      if(ioi < 0.2 || ioi > 3) continue;
      let b = 60 / ioi;
      while(b < LO) b *= 2;
      while(b >= HI) b /= 2;
      const w = Math.exp(-(now - on[j]) / 6), c = (b - LO) / STEP;
      for(let k = Math.max(0, Math.floor(c - 4)); k <= Math.min(NB - 1, Math.ceil(c + 4)); k++){
        const g = w * Math.exp(-0.5 * Math.pow((k - c) * STEP, 2)); hist[k] += g; tot += g;
      }
    }
    let best = 0, bi = 0;
    for(let k = 0; k < NB; k++){
      const v = hist[k] * (1 + 0.15 * Math.exp(-Math.pow((LO + k * STEP - this.bpm) / 2, 2)));
      if(v > best){ best = v; bi = k; }
    }
    if(best <= 0) return;
    const y0 = hist[Math.max(0, bi - 1)], y1 = hist[bi], y2 = hist[Math.min(NB - 1, bi + 1)], den = y0 - 2 * y1 + y2;
    const cand = LO + (bi + (Math.abs(den) > 1e-6 ? clamp(0.5 * (y0 - y2) / den, -0.5, 0.5) : 0)) * STEP;
    this.bpmConf = clamp(best / (tot / NB * 6 + 1e-6), 0, 1);
    if(this.tapLock) return;
    if(Math.abs(cand - this.bpm) < 2.5){ this.bpm += (cand - this.bpm) * 0.25; this.pendingCount = 0; }
    else {
      if(Math.abs(cand - this.pendingBpm) < 2.5) this.pendingCount++; else { this.pendingBpm = cand; this.pendingCount = 1; }
      if(this.pendingCount >= 3){
        this.bpm = cand; this.pendingCount = 0;
        const lag = this.inputLatency + ANALYSIS_LAG;
        const ph = ((now - lag - on[on.length - 1]) * this.bpm / 60) % 1;
        this.beatPos = Math.floor(this.beatPos) + ph;
      }
    }
  }
}

AEIOU.AudioEngine = AudioEngine;
})();
