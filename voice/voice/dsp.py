"""Low-latency vocal DSP: centre/harmonic vocal isolation, YIN pitch, formants, vowels.

Everything runs at 16 kHz with a 10 ms hop (160 samples).  All state is causal: a frame
only uses the past, so the vocal signal lags the input by NFFT - HOP = 480 samples (30 ms)
and the features computed on it by roughly another 10-15 ms (half the analysis window).
No audio leaves memory.
"""
from __future__ import annotations

import math

import numpy as np
from scipy.ndimage import median_filter

SR = 16000
HOP = 160
NFFT = 640                      # 40 ms, 4x overlap -> sqrt-hann is COLA with constant gain
NB = NFFT // 2 + 1
FREQS = np.fft.rfftfreq(NFFT, 1.0 / SR)
_WIN = np.sqrt(np.hanning(NFFT + 1)[:-1]).astype(np.float64)   # periodic sqrt-hann
_OLA_GAIN = 1.0 / (np.sum(_WIN ** 2) / HOP)                    # = 1/2 for 4x overlap
EPS = 1e-12


def _band(lo, hi):
    return (FREQS >= lo) & (FREQS < hi)


B_VOCAL = _band(200, 4000)
B_ALL = _band(40, 7800)
B_LOW = _band(40, 200)
B_AIR = _band(4000, 7800)
# soft vocal band weight: rolls off below 150 Hz and above 6 kHz
_VOC_W = (1.0 / (1.0 + (130.0 / np.maximum(FREQS, 1.0)) ** 6)) * (1.0 / (1.0 + (FREQS / 6500.0) ** 4))


class VocalFrontEnd:
    """Streaming centre + harmonic vocal mask with overlap-add resynthesis.

    mask = similarity(L,R)^2 * harmonic/(harmonic+percussive) (causal medians) * vocal band.
    Mono input (L == R) makes the similarity term 1, so it degrades gracefully to HPSS only.
    """

    H_FRAMES = 9      # causal time median (90 ms of history) -> harmonic estimate
    P_BINS = 9        # frequency median (225 Hz) -> percussive estimate

    def __init__(self):
        self.buf = np.zeros((NFFT, 2), np.float64)
        self.hist = np.zeros((self.H_FRAMES, NB))
        self.hi = 0
        self.ola = np.zeros(NFFT)
        self.ola_v = np.zeros(NFFT)
        self.last = {}
        self.vowel_out = np.zeros(HOP)

    def process_hop(self, hop_lr):
        """hop_lr: [HOP, 2] float.  Returns HOP samples of the isolated vocal (delayed 30 ms)."""
        self.buf[:-HOP] = self.buf[HOP:]
        self.buf[-HOP:] = hop_lr
        L = np.fft.rfft(self.buf[:, 0] * _WIN)
        R = np.fft.rfft(self.buf[:, 1] * _WIN)
        M = 0.5 * (L + R)
        aL, aR = np.abs(L) ** 2, np.abs(R) ** 2
        sim = 2.0 * np.abs(L * np.conj(R)) / (aL + aR + EPS)      # Avendano similarity, 1 = centred
        # inter-channel phase matters too: anti-phase / decorrelated content is not "centre"
        coh = np.clip(np.real(L * np.conj(R)) / (np.sqrt(aL * aR) + EPS), 0.0, 1.0)
        centre = (sim * coh) ** 2
        mag = np.abs(M)
        self.hist[self.hi] = mag
        self.hi = (self.hi + 1) % self.H_FRAMES
        Hm = np.median(self.hist, axis=0)
        Pm = median_filter(mag, size=self.P_BINS, mode="nearest")
        harm = Hm * Hm / (Hm * Hm + Pm * Pm + EPS)
        mask = centre * harm * _VOC_W
        V = M * mask
        # resynthesis
        y = np.fft.irfft(V, NFFT) * _WIN * _OLA_GAIN
        self.ola[:-HOP] = self.ola[HOP:]
        self.ola[-HOP:] = 0.0
        self.ola += y
        out = self.ola[:HOP].copy()
        # gentler mask for the vowel/formant path (the full HPSS mask colours the envelope)
        yv = np.fft.irfft(M * (centre * np.sqrt(harm) * _VOC_W), NFFT) * _WIN * _OLA_GAIN
        self.ola_v[:-HOP] = self.ola_v[HOP:]
        self.ola_v[-HOP:] = 0.0
        self.ola_v += yv
        self.vowel_out = self.ola_v[:HOP].copy()
        pm = mag * mag
        pv = np.abs(V) ** 2
        e_all = pm[B_ALL].sum() + EPS
        self.last = dict(
            e_mix=e_all,
            e_voc=pv[B_VOCAL].sum(),
            voc_ratio=pv[B_VOCAL].sum() / e_all,
            centre_ratio=(pm * centre)[B_VOCAL].sum() / (pm[B_VOCAL].sum() + EPS),
            harm_ratio=(pm * harm)[B_VOCAL].sum() / (pm[B_VOCAL].sum() + EPS),
            band_ratio=pm[B_VOCAL].sum() / e_all,
            low_ratio=pm[B_LOW].sum() / e_all,
            air_ratio=pm[B_AIR].sum() / e_all,
            pv=pv,
        )
        return out


# ----------------------------------------------------------------------------- pitch
class Yin:
    """YIN on a 25 ms window, 65-1100 Hz.  Returns (f0 or 0, aperiodicity 0..1)."""

    def __init__(self, fmin=65.0, fmax=1100.0, W=400, thresh=0.18):
        self.tmin = int(SR / fmax)
        self.tmax = int(math.ceil(SR / fmin))
        self.W = W
        self.n = W + self.tmax
        self.N = 1 << int(math.ceil(math.log2(self.n + W)))
        self.thresh = thresh

    def __call__(self, x):
        x = np.asarray(x[-self.n:], np.float64)
        W, tmax = self.W, self.tmax
        if x.std() < 1e-5:
            return 0.0, 1.0
        X = np.fft.rfft(x, self.N)
        K = np.fft.rfft(x[:W][::-1], self.N)
        r = np.fft.irfft(X * K, self.N)[W - 1:W + tmax]
        cs = np.concatenate([[0.0], np.cumsum(x * x)])
        tau = np.arange(tmax + 1)
        d = cs[W] + (cs[tau + W] - cs[tau]) - 2.0 * r
        d[0] = 0.0
        d = np.maximum(d, 0.0)
        cm = np.cumsum(d[1:])
        dn = np.ones_like(d)
        dn[1:] = d[1:] * tau[1:] / (cm + EPS)
        seg = dn[self.tmin:]
        below = np.nonzero(seg < self.thresh)[0]
        if len(below):
            i = below[0]
            while i + 1 < len(seg) and seg[i + 1] < seg[i]:
                i += 1
        else:
            i = int(np.argmin(seg))
        t = i + self.tmin
        ap = float(dn[t])
        if 1 <= t < tmax:
            a, b, c = dn[t - 1], dn[t], dn[t + 1]
            den = a - 2 * b + c
            off = 0.5 * (a - c) / den if abs(den) > 1e-12 else 0.0
            off = max(-0.5, min(0.5, off))
        else:
            off = 0.0
        return SR / (t + off), min(1.0, max(0.0, ap))


# ----------------------------------------------------------------------------- formants
_FW = np.hanning(512)
_NF = 1024
_FF = np.fft.rfftfreq(_NF, 1.0 / SR)
_B4K = _FF <= 4000.0


def _levinson(r, order):
    a = np.zeros(order + 1)
    a[0] = 1.0
    e = r[0]
    for i in range(1, order + 1):
        acc = r[i] + np.dot(a[1:i], r[i - 1:0:-1])
        k = -acc / (e + EPS)
        a[1:i + 1] = a[1:i + 1] + k * a[i - 1::-1][:i]
        e *= (1.0 - k * k)
        if e <= 0:
            break
    return a


def spectral_envelope(x, f0):
    """Pitch-adaptive cepstrally smoothed log-power envelope (dB) on _FF, from the last 512 samples."""
    seg = np.asarray(x[-512:], np.float64)
    seg = np.append(seg[0], seg[1:] - 0.6 * seg[:-1])   # light pre-emphasis
    P = np.abs(np.fft.rfft(seg * _FW, _NF)) ** 2 + 1e-10
    c = np.fft.irfft(np.log(P), _NF)
    q = int(0.75 * SR / f0) if f0 > 0 else 40
    q = max(12, min(60, q))
    lift = np.zeros(_NF)
    lift[:q] = 1.0
    lift[-q + 1:] = 1.0
    lift[q - 1] = lift[-q + 1] = 0.5
    env = np.fft.rfft(c * lift, _NF).real          # natural-log power
    return env * (10.0 / math.log(10.0)), P


def formants_lpc(env_db, order=10):
    """LPC fit to the smoothed envelope restricted to 0-4 kHz (treated as an 8 kHz signal).
    Returns sorted list of (freq Hz, bandwidth Hz)."""
    Pb = 10.0 ** (env_db[_B4K] / 10.0)
    r = np.fft.irfft(Pb)[:order + 1]
    a = _levinson(r, order)
    roots = np.roots(a)
    roots = roots[np.imag(roots) > 0.01]
    fs = 8000.0
    f = np.angle(roots) * fs / (2 * np.pi)
    bw = -np.log(np.abs(roots) + EPS) * fs / np.pi
    keep = (f > 180) & (f < 3800) & (bw < 700)
    out = sorted(zip(f[keep], bw[keep]))
    return out


# ----------------------------------------------------------------------------- vowels
VOWELS = ("A", "E", "I", "O", "U")
# Reference formants (Hz), averaged male/female/sung values (Peterson & Barney, Hillenbrand,
# Sundberg singing data), F1, F2, F3.  Sung vowels have lower F2 for front vowels and raised F1.
VOWEL_REF = {
    "A": (780.0, 1250.0, 2650.0),
    "E": (520.0, 1900.0, 2650.0),
    "I": (320.0, 2350.0, 3000.0),
    "O": (500.0, 900.0, 2600.0),
    "U": (340.0, 850.0, 2450.0),
}
_LOGREF = {v: (math.log(a), math.log(b)) for v, (a, b, _) in VOWEL_REF.items()}
_SIG1, _SIG2 = 0.20, 0.17


def _bw_for(f):
    return 60.0 + 0.06 * f


def _template_db(fmts, scale):
    """Log-magnitude envelope (dB) of a cascade formant filter on _FF."""
    s = 2j * np.pi * _FF
    H = np.ones_like(s)
    for f in fmts:
        f = f * scale
        bw = _bw_for(f)
        p = -np.pi * bw + 2j * np.pi * f
        H = H * (p * np.conj(p)) / ((s - p) * (s - np.conj(p)))
    return 20.0 * np.log10(np.abs(H) + 1e-9)


_TB = (_FF >= 200.0) & (_FF <= 3600.0)
_SCALES = (0.86, 0.95, 1.05, 1.16, 1.28)
_TEMPLATES = {v: [(_template_db(VOWEL_REF[v], s) + 6.0 * np.log2(np.maximum(_FF, 50) / 1000.0))[_TB]
                  for s in _SCALES] for v in VOWELS}   # +6 dB/oct ~ undo glottal tilt after pre-emphasis


def _zn(v):
    v = v - v.mean()
    return v / (np.linalg.norm(v) + EPS)


_TEMPLATES_N = {v: [_zn(t) for t in ts] for v, ts in _TEMPLATES.items()}
# tilt basis to project out (overall spectral slope differs a lot between singers / mixes)
_LX = np.log2(_FF[_TB] / 1000.0)
_TILT = np.stack([np.ones_like(_LX), _LX, _LX ** 2], 1)
_TILT_PINV = np.linalg.pinv(_TILT)


def _detilt(v):
    return v - _TILT @ (_TILT_PINV @ v)


_TEMPLATES_D = {v: [_zn(_detilt(t)) for t in ts] for v, ts in _TEMPLATES.items()}


def vowel_scores(env_db, fmts):
    """Returns (probabilities dict, F1, F2).  Combines formant-position likelihood (LPC) with
    envelope template correlation, which survives formant merging (O/U) and high pitch."""
    e = _zn(_detilt(env_db[_TB]))
    corr = np.array([max(float(np.dot(e, t)) for t in _TEMPLATES_D[v]) for v in VOWELS])
    F1 = F2 = 0.0
    ll = np.zeros(5)
    cand = [f for f, b in fmts]
    if cand:
        f1s = [f for f in cand if 220 <= f <= 1100]
        if f1s:
            F1 = f1s[0]
            f2s = [f for f in cand if f > F1 * 1.25 and 650 <= f <= 3000]
            if f2s:
                F2 = f2s[0]
    if F1 > 0 and F2 > 0:
        l1, l2 = math.log(F1), math.log(F2)
        for k, v in enumerate(VOWELS):
            r1, r2 = _LOGREF[v]
            best = -1e9
            for sc in (-0.12, 0.0, 0.12, 0.24):
                d = -0.5 * (((l1 - r1 - sc) / _SIG1) ** 2 + ((l2 - r2 - sc) / _SIG2) ** 2)
                best = max(best, d)
            ll[k] = best
        logit = 6.0 * corr + 0.6 * ll
    else:
        logit = 6.0 * corr
    logit = logit - logit.max()
    p = np.exp(logit)
    p /= p.sum()
    return p, F1, F2, corr


# ----------------------------------------------------------------------------- learned vowel model
_NCEP = 12
_DCT = np.cos(np.pi / _TB.sum() * (np.arange(_TB.sum())[None, :] + 0.5) * np.arange(1, _NCEP + 1)[:, None])


def vowel_features(env_db, fmts):
    """LPC formants (log F1, F2, F3) + 12 DCT-cepstral coefficients of the 200-3600 Hz envelope."""
    cand = [f for f, b in fmts]
    F1 = next((f for f in cand if 220 <= f <= 1100), 0.0)
    F2 = next((f for f in cand if F1 and f > F1 * 1.25 and 650 <= f <= 3000), 0.0)
    F3 = next((f for f in cand if F2 and f > F2 * 1.1 and f <= 3800), 0.0)
    e = env_db[_TB]
    e = e - e.mean()
    cep = _DCT @ e / len(e)
    has = 1.0 if (F1 and F2) else 0.0
    return np.concatenate([[math.log(F1) if F1 else 6.2, math.log(F2) if F2 else 7.2,
                            math.log(F3) if F3 else 7.9, has], cep]), F1, F2


class VowelModel:
    """Multinomial logistic regression on vowel_features, fitted on VocalSet training singers
    by tools/fit_vowels.py.  Falls back to the formant/template rule (vowel_scores)."""

    def __init__(self, path=None):
        import json
        import os
        path = path or os.path.join(os.path.dirname(os.path.abspath(__file__)), "vowel_model.json")
        self.ok = False
        self.mode = os.environ.get("VOICE_VOWEL_MODE", "learned")     # learned | rule | blend
        try:
            m = json.load(open(path))
            self.kind = m.get("kind", "logreg")
            if self.kind == "mlp":
                self.W1, self.b1 = np.array(m["W1"]), np.array(m["b1"])
                self.W2, self.b2 = np.array(m["W2"]), np.array(m["b2"])
            else:
                self.W = np.array(m["W"])
                self.b = np.array(m["b"])
            self.mu = np.array(m["mu"])
            self.sd = np.array(m["sd"])
            self.ok = True
        except Exception:
            pass

    def __call__(self, env_db, fmts):
        f, F1, F2 = vowel_features(env_db, fmts)
        if not self.ok or self.mode == "rule":
            p, F1, F2, _ = vowel_scores(env_db, fmts)
            return p, F1, F2, f
        z = (f - self.mu) / self.sd
        if self.kind == "mlp":
            lg = np.tanh(z @ self.W1 + self.b1) @ self.W2 + self.b2
        else:
            lg = self.W @ z + self.b
        lg -= lg.max()
        p = np.exp(lg)
        p /= p.sum()
        if self.mode == "blend":     # geometric mean with the formant/template rule
            pr, _, _, _ = vowel_scores(env_db, fmts)
            p = np.sqrt(p * pr)
            p /= p.sum()
        return p, F1, F2, f
