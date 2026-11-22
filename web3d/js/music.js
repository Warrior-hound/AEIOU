// AEIOU 3D (web) - music features, from the SAME analysis engine as the 2D show (main branch):
//   js/aeiou2d/audio.js    AudioEngine: bands, kick/snare/hat onsets, BPM + beat clock, visual latency, drop / breakdown /
//                          return / silence, bar fingerprints -> musical 'change' events (timbre, bass, kick_out, track...)
//   js/aeiou2d/reactor.js  the optional external reactor (ws://localhost:8766): predicted beats, downbeat + phrase anchors
// Both are loaded as classic scripts (window.AEIOU) and used unchanged, so the 3D show hears the music exactly like the 2D one.
// This module only translates audio.F into the feature names the 3D worlds read.
import { clamp } from './util.js';

export const SPEC_N = 48;
export const PZ_N = 128;                    // pressure history: 128 frames (~2 s at 60 fps), newest at pzIdx
export const now = () => performance.now() / 1000;
const A = window.AEIOU;

export function blankFeatures() {
  return { t: 0, bpm: 128, beat_phase: 0, beat_count: 0, bar_beat: 0, bar_count: 0, bar_in_phrase: 0, level: 0, energy: 0,
    sub: 0, bass: 0, lowmid: 0, mid: 0, high: 0, kick_env: 0, snare_env: 0, hat_env: 0, acid: 0, build: 0, novelty: 0,
    state: 'normal', flavor: 'techno', silence: false, spectrum: new Array(SPEC_N).fill(0), source: 'demo',
    pressure: 0, vacuum: 0, pzHist: new Float32Array(PZ_N), pzIdx: 0, pzEvents: [] };
}

export class Music {
  constructor() {
    this.audio = new A.AudioEngine();
    this.reactor = new A.ReactorClient('ws://localhost:8766');
    this.audio.reactor = this.reactor;
    this.F = blankFeatures(); this.lastT = null;
    this.pz = { slow: .3, fast: 0, vac: 0, inVac: false, vacT: 0, vacPeak: 0, surgeT: 0, acc: 0 };
  }
  // index of the bar's "1" relative to a beat (the reactor's downbeat anchor when it has one, else every 4 beats)
  toDown(b) { const a = this.audio.F.downAnchor; return a !== undefined ? (((a - b) % 4) + 4) % 4 : (4 - b % 4) % 4; }
  tick(t) {
    const dt = this.lastT === null ? 1 / 60 : clamp(t - this.lastT, 0, .1); this.lastT = t;
    const au = this.audio;
    // VR headset: when the PC page relays its analysis (and nothing is captured here), use the PC's music data
    if (this.relay && !this.relaySend && au.mode === 'demo' && this.relay.live()) this.relay.apply(au, dt, this.lead || 0); else au.update(dt);
    const a = au.F, F = this.F, down = a.downAnchor !== undefined ? a.downAnchor : 0;
    F.t = t; F.bpm = a.bpm; F.beat_phase = a.beat; F.beat_count = a.beatCount;
    const rel = a.beatCount - down;
    F.bar_beat = ((rel % 4) + 4) % 4; F.bar_count = Math.floor(rel / 4); F.bar_in_phrase = ((F.bar_count % 8) + 8) % 8;
    F.level = a.level; F.energy = a.energy; F.sub = a.bass; F.bass = a.bass; F.lowmid = a.lowmid; F.mid = a.mid; F.high = a.high;
    F.kick_env = a.kick; F.snare_env = a.snare; F.hat_env = a.hat; F.acid = a.acid || 0; F.build = a.build;
    F.state = a.breakdown ? 'breakdown' : a.build > .35 ? 'build' : a.drop > .3 ? 'drop' : 'normal';
    F.silence = !!a.silent;
    F.source = a.source;
    const fft = a.fft, n = fft.length;                                     // 256 log bins (30 Hz..16 kHz) -> 48
    for (let i = 0; i < SPEC_N; i++) {
      const i0 = Math.floor(i * n / SPEC_N), i1 = Math.max(i0 + 1, Math.floor((i + 1) * n / SPEC_N));
      let s = 0; for (let k = i0; k < i1; k++) s += fft[k]; F.spectrum[i] = s / (i1 - i0) / 255;
    }
    this.pressure(F, dt);
    return F;
  }
  // AIR PRESSURE of the music: the loudness against its own recent average.
  //   pressure  -1..1   > 0 = the sound is pushing (swell, kick, surge), < 0 = it is pulling away (sidechain dip, gap)
  //   vacuum     0..1   a sudden hole in the sound: drop-out, kick removed, pre-drop silence, stop
  //   pzHist             the pressure of the last ~2 s, so worlds can show it travelling outward as a wave
  //   pzEvents           'vacuum' (a hole opens), 'refill' (the sound rushes back in: {depth, dur}), 'surge' (sudden swell)
  pressure(F, dt) {
    const P = this.pz, lv = clamp(F.level + .35 * F.kick_env * F.level);
    P.fast += (lv - P.fast) * (1 - Math.exp(-dt / (lv > P.fast ? .015 : .06)));
    P.slow += (P.fast - P.slow) * (1 - Math.exp(-dt / 2.5));
    const ref = Math.max(P.slow, .08), raw = clamp((P.fast - ref) / ref, -1, 1);
    F.pressure += (raw - F.pressure) * (1 - Math.exp(-dt / .03));
    // vacuum: the level collapses well below where it was (or the engine reports silence)
    const hole = P.slow > .06 ? clamp((ref * .6 - P.fast) / (ref * .6)) : 0;
    const vT = Math.max(hole, F.silence ? 1 : 0);
    P.vac += (vT - P.vac) * (1 - Math.exp(-dt / (vT > P.vac ? .05 : .25)));
    F.vacuum = P.vac;
    F.pzEvents.length = 0;
    if (!P.inVac && P.vac > .55) { P.inVac = true; P.vacT = 0; P.vacPeak = 0; F.pzEvents.push({ type: 'vacuum' }); }
    if (P.inVac) { P.vacT += dt; P.vacPeak = Math.max(P.vacPeak, P.vac);
      if (P.vac < .2) { P.inVac = false; F.pzEvents.push({ type: 'refill', depth: P.vacPeak, dur: P.vacT }); } }
    if (raw > .55 && !P.inVac) { P.surgeT += dt; if (P.surgeT > .12 && P.surgeT - dt <= .12) F.pzEvents.push({ type: 'surge' }); } else P.surgeT = 0;
    // history at a fixed 60 Hz so the wave travels at the same speed at any frame rate
    P.acc += dt;
    while (P.acc >= 1 / 60) { P.acc -= 1 / 60; F.pzIdx = (F.pzIdx + 1) % PZ_N; F.pzHist[F.pzIdx] = F.pressure - .8 * F.vacuum; }
  }
}
