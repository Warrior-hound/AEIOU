"""Finer instrument readings from the separated stems (pure numpy, used by stems.py; numbers only, never audio).

parts(y, a, b, sources, sr) -> {name: [dB per 10 ms]} for the slice [a, b) of the separated window y (S, 2, n). The samples
before a (the rest of the 6 s window) give the context the slow measures need (sustain = running minimum, riser = 2 s slope).

  drums : perc (150-600 Hz), clap (600-5000 Hz), hats (6-16 kHz, the HIT part), cymbals (6-16 kHz, the SUSTAINED part)
  bass  : sub (< 60 Hz), bass (60-300 Hz)
  other : lead (tonal 800-6000 Hz), pad (sustained 200-4000 Hz), pluck (short notes 200-6000 Hz),
          acid (a sharp resonant peak 200-3000 Hz that keeps moving), riser (spectral centre climbing over 2 s),
          noise (noise-like 2-16 kHz: white-noise sweeps / FX)
"""
import numpy as np

MSEC = .01
EPS = 1e-12

def _spec(x, end, n, N, sr):
    """Power spectra of n 10 ms frames of mono x, the last one ending at sample `end` (Hann window of N)."""
    step = int(sr * MSEC); ends = end - (n - 1 - np.arange(n)) * step; starts = ends - N
    pad = max(0, -int(starts.min())); xp = np.pad(x, (pad, 0)) if pad else x
    fr = xp[(starts + pad)[:, None] + np.arange(N)] * np.hanning(N)
    _band.k = 2 / (N * (np.hanning(N) ** 2).sum())              # Parseval for a one-sided spectrum of a Hann-windowed frame
    return np.abs(np.fft.rfft(fr, axis=1)) ** 2, np.fft.rfftfreq(N, 1 / sr)

def _band(P, f, lo, hi):              # band POWER in waveform units (mean square of the band-limited signal, Parseval), so every
    m = (f >= lo) & (f < hi); return P[:, m].sum(1) * _band.k   # part is on the same dB scale as the stems' own levels

def _runmin(v, k):   # causal running minimum over k frames
    w = np.lib.stride_tricks.sliding_window_view(np.pad(v, (k - 1, 0), mode="edge"), k); return w.min(1)

def _flat(P, f, lo, hi):   # spectral flatness 0 (pure tone) .. 1 (white noise)
    m = (f >= lo) & (f < hi); q = P[:, m] + EPS; return np.exp(np.log(q).mean(1)) / q.mean(1)

def _db(v): return np.round(10 * np.log10(np.maximum(v, 0) + EPS), 1)

def parts(y, a, b, sources, sr):
    step = int(sr * MSEC); k = (b - a) // step; end = a + k * step; out = {}
    mono = lambda s: y[sources.index(s)].mean(0)
    C = 300                                                     # 3 s of context frames before the slice
    # ---- drums
    P, f = _spec(mono("drums"), end, k + C, 1024, sr)
    hi = _band(P, f, 6000, 16000); sus = _runmin(hi, 25)
    out["perc"] = _band(P, f, 150, 600); out["clap"] = _band(P, f, 600, 5000)
    out["hats"] = hi - sus; out["cymbals"] = sus
    # ---- bass (long FFT for the low end)
    P, f = _spec(mono("bass"), end, k, 4096, sr)
    out["sub"] = _band(P, f, 20, 60); out["bass"] = _band(P, f, 60, 300)
    # ---- other (synths)
    P, f = _spec(mono("other"), end, k + C, 2048, sr)
    wide = _band(P, f, 200, 6000)
    out["lead"] = _band(P, f, 800, 6000) * (1 - _flat(P, f, 800, 6000)) ** 2
    out["pad"] = _runmin(_band(P, f, 200, 4000), 50)
    out["pluck"] = wide - _runmin(wide, 25)
    m = (f >= 200) & (f < 3000); Q = P[:, m]; pk = Q.max(1) / (Q.mean(1) + EPS); pf = np.log2(f[m][Q.argmax(1)])
    move = np.abs(pf - np.concatenate([pf[:5], pf[:-5]]))       # octaves the peak moved in the last 50 ms
    out["acid"] = _band(P, f, 200, 3000) * np.clip((pk - 15) / 40, .01, 1) * np.clip(move / .3, .1, 1)   # gates floor at -20 dB, not silence: a smooth target
    cen = np.log2((f * P).sum(1) / (P.sum(1) + EPS) + 1)
    W = 200; t = np.arange(W) * MSEC; t -= t.mean()
    def climb(i):                                               # octaves / s, only for a STEADY climb (r > .8: not a section change)
        if i < W - 1: return 0.
        c = cen[i - W + 1: i + 1] - cen[i - W + 1: i + 1].mean(); sc = np.sqrt((c * c).sum() * (t * t).sum()) + EPS
        return (c * t).sum() / (t * t).sum() if (c * t).sum() / sc > .8 else 0.
    slope = np.array([climb(i) for i in range(len(cen))])
    out["riser"] = wide * np.clip(slope / .3, .01, 1)
    out["noise"] = _band(P, f, 2000, 16000) * _flat(P, f, 2000, 16000) ** 2
    return {n: _db(v[-k:]).tolist() for n, v in out.items()}

if __name__ == "__main__":                                      # self-test on synthetic stems (no audio files involved)
    sr = 44100; n = int(sr * 6); t = np.arange(n) / sr; rng = np.random.default_rng(1)
    beat = (t * 140 / 60) % 1
    drums = np.sin(2 * np.pi * 55 * t) * np.exp(-beat * 12) + .2 * rng.standard_normal(n) * np.exp(-((beat * 2) % 1) * 30)
    bass = .5 * np.sin(2 * np.pi * 45 * t) + .5 * np.sin(2 * np.pi * 110 * t) * (beat > .25)
    sweep = 300 * 2 ** (t / 2)                                  # a riser: +0.5 octave / s
    other = .3 * np.sin(2 * np.pi * np.cumsum(sweep) / sr) + (.05 * rng.standard_normal(n) if True else 0)
    voc = np.zeros(n)
    y = np.stack([np.stack([s, s]) for s in (drums, bass, other, voc)])
    o = parts(y, n - int(sr * 1.5), n - int(sr * 1.0), ["drums", "bass", "other", "vocals"], sr)
    for k, v in o.items(): print(f"{k:8s} n={len(v)} mean {np.mean(v):7.1f} dB  min {min(v):7.1f}  max {max(v):7.1f}")
