"""aeiou reactor - real-time music analysis engine.

Pure numpy/scipy, causal, deterministic.  Feed it mono float32 blocks of any size with
`process(block)`; it returns a list of event dicts and keeps a continuously updated state
that `frame()` turns into a ~100 Hz visual frame.

Time base: engine time  t = samples_seen / sr + self.clock_offset.  In live mode the
capture layer sets clock_offset so that t is the server clock (time.perf_counter()) of the
moment the sample was captured from the loopback/input device.  In file mode it is 0, so
t is simply the position in the file.

Pipeline (see RESEARCH.md for the reasoning):
  * 128-sample "onset hop" (2.7 ms @48k): time-domain IIR band filters for kick (35-130 Hz),
    snare/clap (1-5 kHz) and hats (>7 kHz), sliding-window band energy, energy-ratio onset
    function with hysteresis + refractory -> kick / snare / hat events, ~3-6 ms algorithmic
    delay.
  * 256-sample "frame hop" (5.3 ms): 2048-pt FFT -> band envelopes with long-term auto gain,
    48-bin log spectrum, centroid, SuperFlux-style log-filtered spectral flux (the beat
    onset-strength function).
  * Tempo: autocorrelation of the last 8 s of onset strength, harmonic comb with octave
    (half/double) penalty and a broad tempo prior, hysteresis against octave flips.
  * Phase: comb-filter phase estimate over the last ~6 s fed into a 2nd-order PLL that
    owns the beat clock.  Beats are *predicted* (committed `lead` seconds ahead) so
    downstream latency can be cancelled.
  * Bar / downbeat: per-beat evidence (harmonic novelty, crash, kick, backbeat snare)
    accumulated per beat position mod 4, with hysteresis; drops force the downbeat.
  * Structure: per-beat features (sustained bass vs loudness, kick density, riser slope,
    snare-roll density) -> intro / normal / breakdown / build / drop state machine, build
    progress, drop events, silence / track-change detection.
"""
from __future__ import annotations

import math
from collections import deque

import numpy as np
from scipy import signal

EPS = 1e-12


def db(x):
    return 10.0 * math.log10(x + EPS)


class OnsetBand:
    """Band onset detector evaluated every onset hop.

    Two complementary onset functions on the band's sliding-window energy:
      d   = level rise in dB versus the preceding window (good when the band was quiet)
      inc = linear energy increase relative to the band's long-term ceiling (good when the
            band already carries energy - bass under a kick, a snare roll's tails)
    A candidate fires on (d > thr_db) or (inc > thr_inc and d > min_db), with hysteresis,
    a refractory period and a level gate relative to the adaptive ceiling."""

    def __init__(self, sos, win_hops, ref_hops, thr_db, thr_inc, refractory, gate_db=30.0, min_db=2.0,
                 ref_max=False):
        self.sos = sos
        self.zi = np.zeros((sos.shape[0], 2))
        self.win, self.ref = win_hops, ref_hops
        self.N = 32
        self.h = np.zeros(self.N)   # ring of per-hop energies
        self.wm = np.zeros(self.N)  # ring of window means (for max-reference mode)
        self.ref_max = ref_max
        self.i = 0
        self.thr, self.thr_inc, self.min_db = thr_db, thr_inc, min_db
        self.refractory = refractory
        self.gate = gate_db
        self.armed = True
        self.last_t = -1e9
        self.peak_db = -60.0
        self.peak_lin = 1e-6
        self.d = 0.0
        self.inc = 0.0
        self.cur = 0.0
        self.refv = 0.0
        self.level_db = -120.0

    def filter_block(self, x):
        y, self.zi = signal.sosfilt(self.sos, x, zi=self.zi)
        return y

    def mean_last(self, a, b):
        """mean energy of hops [now-b+1 .. now-a] (a<b), 0 = current hop."""
        s = 0.0
        for k in range(a, b):
            s += self.h[(self.i - 1 - k) % self.N]
        return s / (b - a)

    def step(self, e_hop, t, dt):
        self.h[self.i % self.N] = e_hop
        w = self.win
        cur = (self.h[(self.i - np.arange(w)) % self.N]).sum() / w
        self.wm[self.i % self.N] = cur
        self.i += 1
        if self.ref_max:
            # max of the window energies that ended before the current window started:
            # robust against bass waveform ripple / beating (window < bass period)
            ref = float(self.wm[(self.i - 1 - w - np.arange(self.ref)) % self.N].max())
        else:
            ref = self.mean_last(w, w + self.ref)
        self.cur, self.refv = cur, ref
        self.level_db = db(cur)
        d = self.level_db - db(ref)
        self.d = d
        if self.level_db > self.peak_db:
            self.peak_db = self.level_db
        else:
            self.peak_db -= 0.4 * dt
        self.peak_lin = 10 ** (self.peak_db / 10)
        self.inc = (cur - ref) / (self.peak_lin + EPS)
        if not self.armed and d < self.min_db and self.inc < self.thr_inc * 0.3:
            self.armed = True
        if (self.armed and t - self.last_t > self.refractory and self.level_db > self.peak_db - self.gate
                and self.level_db > -78 and (d > self.thr or (self.inc > self.thr_inc and d > self.min_db))):
            return True
        return False

    def fire(self, t):
        self.armed = False
        self.last_t = t
        s = min(1.0, max(0.0, 1.0 + (self.level_db - self.peak_db) / 24.0))
        return round(s * min(1.0, 0.6 + max(self.d, 10 * self.inc) / 25.0), 3)


class AGC:
    """Long-term adaptive normaliser in the dB domain: ceiling follows peaks instantly and
    decays slowly; output maps [ceiling-range, ceiling] -> [0, 1]."""

    def __init__(self, range_db=24.0, decay_db_s=0.6, init=-30.0, floor_db=-70.0):
        self.range = range_db
        self.decay = decay_db_s
        self.ceil = init
        self.floor = floor_db

    def __call__(self, x_db, dt, adapt=True):
        if adapt:
            if x_db > self.ceil:
                self.ceil += (x_db - self.ceil) * 0.5  # fast but not instant
            else:
                self.ceil = max(self.floor + self.range, self.ceil - self.decay * dt)
        v = (x_db - (self.ceil - self.range)) / self.range
        return 0.0 if v < 0 else (1.0 if v > 1 else v)


class Env:
    """Fast-attack / slow-release envelope on linear power."""

    def __init__(self, attack_s, release_s, frame_dt):
        self.a = 1 - math.exp(-frame_dt / attack_s) if attack_s > 0 else 1.0
        self.r = 1 - math.exp(-frame_dt / release_s)
        self.v = 0.0

    def __call__(self, x):
        c = self.a if x > self.v else self.r
        self.v += (x - self.v) * c
        return self.v


def _log_filterbank(nfft, sr, nb, fmin, fmax):
    freqs = np.fft.rfftfreq(nfft, 1 / sr)
    edges = np.geomspace(fmin, fmax, nb + 2)
    fb = np.zeros((len(freqs), nb))
    for i in range(nb):
        lo, c, hi = edges[i], edges[i + 1], edges[i + 2]
        up = (freqs - lo) / (c - lo)
        dn = (hi - freqs) / (hi - c)
        w = np.maximum(0, np.minimum(up, dn))
        if w.sum() == 0:  # band narrower than a bin: nearest bin
            w[np.argmin(np.abs(freqs - c))] = 1.0
        fb[:, i] = w / w.sum()
    return fb, edges[1:-1]


class Engine:
    DEFAULTS = dict(
        hop=128,                # onset hop (samples)
        frame_hops=2,           # FFT frame every frame_hops onset hops
        nfft=2048,
        spectrum_bins=48,
        lead=0.05,              # seconds: beats are committed this long before they happen
        odf_delay=0.017,        # seconds: measured delay of the beat ODF (calibrated on synthetic)
        tempo_min=60.0, tempo_max=200.0,
        tempo_window=8.0,       # s of onset strength for tempo
        phase_window=6.0,       # s for the comb phase estimate
        kick_thr=9.0, snare_thr=9.0, hat_thr=9.0,       # dB rise
        kick_inc=0.15, snare_inc=0.15, hat_inc=0.15,
        kick_min_db=2.5, kick_gate=12.0,
        snare_flatness=0.25,
        kick_body_ratio=0.5,
        change_thr=0.55,
        ext_odf_weight=0.8,
        nn_delay=0.008,
        kick_delay=0.0085,      # measured median kick detection delay (synthetic, exact GT)     # rise relative to band ceiling
        silence_db=-60.0,
        meter=4,
    )

    def __init__(self, sr, **cfg):
        c = dict(self.DEFAULTS)
        c.update({k: v for k, v in cfg.items() if v is not None})
        self.cfg = c
        self.sr = sr
        from .classic_drop import ClassicDrop
        self.classic = ClassicDrop(sr)          # classical raw-mix drop detector (events classic_build / classic_drop / classic_reset)
        self.classic.twin = ClassicDrop(sr, fakeout=True)   # A/B twin (?try=classic,fakeout): events classicb_*
        self.hop = c["hop"]
        self.fhop = self.hop * c["frame_hops"]
        self.nfft = c["nfft"]
        self.hop_dt = self.hop / sr
        self.fdt = self.fhop / sr
        self.fps = sr / self.fhop
        self.clock_offset = 0.0
        self.n = 0  # samples processed
        self._pending = np.zeros(0, np.float32)
        self._ring = np.zeros(self.nfft, np.float32)
        self._hopcount = 0
        self.lead = c["lead"]
        self.ext_odf = None
        self.P_avg = np.zeros(self.nfft // 2 + 1)
        self.desc_norm = {}

        # ---------------- onset bands (time-domain)
        bp = lambda lo, hi, o=2: signal.butter(o, [lo, hi], "bandpass", fs=sr, output="sos")
        hp = lambda f, o=4: signal.butter(o, f, "highpass", fs=sr, output="sos")
        hop_ms = 1000 * self.hop_dt
        w = lambda ms: max(1, int(round(ms / hop_ms)))
        self.kick = OnsetBand(bp(35, 130), w(10.7), w(26.0), c["kick_thr"], c["kick_inc"], 0.07, gate_db=c["kick_gate"],
                              min_db=c["kick_min_db"], ref_max=True)
        self.snare = OnsetBand(bp(1000, 5000), w(5.3), w(10.7), c["snare_thr"], c["snare_inc"], 0.045, gate_db=26)
        self.hat = OnsetBand(hp(7000), w(2.7), w(10.7), c["hat_thr"], c["hat_inc"], 0.035, gate_db=26)
        self.body = OnsetBand(bp(160, 400), w(10.7), w(26.0), 9.0, 0.2, 0.07, ref_max=True)
        self._snare_pending = None
        self._snare_confirm = 3 * self.hop_dt
        self._sn_win = np.hanning(1024).astype(np.float32)
        _f = np.fft.rfftfreq(1024, 1 / sr)
        self._sn_band = (_f >= 1000) & (_f < 5000)

        # ---------------- FFT features
        self.win = np.hanning(self.nfft).astype(np.float32)
        self.freqs = np.fft.rfftfreq(self.nfft, 1 / sr)
        f = self.freqs
        self.bmask = {
            "sub": (f >= 20) & (f < 60),
            "bass": (f >= 20) & (f < 200),
            "lowmid": (f >= 200) & (f < 800),
            "mid": (f >= 800) & (f < 3500),
            "high": (f >= 3500) & (f < 16000),
            "low150": (f >= 30) & (f < 150),
            "hi4k": (f >= 4000) & (f < 16000),
            "all": (f >= 20) & (f < 16000),
        }
        self.spec_fb, self.spec_freqs = _log_filterbank(self.nfft, sr, c["spectrum_bins"], 30, 16000)
        self.flux_fb, flux_f = _log_filterbank(self.nfft, sr, 64, 30, 16000)
        self.flux_low_w = np.where(flux_f < 180, 2.0, 1.0)
        self.chroma_fb, _ = _log_filterbank(self.nfft, sr, 36, 80, 2000)  # harmonic novelty
        self.win_norm = (self.win ** 2).sum()
        self.prev_ls = deque(maxlen=3)
        self.mag_agc = 1e-3

        fdt = self.fdt
        self.env = {k: Env(0.004, 0.14 if k in ("bass", "sub") else 0.10, fdt) for k in
                    ("sub", "bass", "lowmid", "mid", "high", "all")}
        self.agc = {k: AGC(24.0, 0.6) for k in ("sub", "bass", "lowmid", "mid", "high", "all")}
        self.energy_agc = AGC(30.0, 0.25)
        self.energy_env = Env(0.25, 0.8, fdt)
        self.spec_env = np.zeros(c["spectrum_bins"])
        self._acid_bins = (self.spec_freqs >= 300) & (self.spec_freqs < 3500)
        self.acid_env = 0.0
        self.spec_ceil = -20.0
        self.cent_env = Env(0.02, 0.15, fdt)

        # ---------------- onset strength history (beat ODF), one value per FFT frame
        self.odf_len = int(max(c["tempo_window"], c["phase_window"]) * self.fps) + 8
        self.odf = np.zeros(self.odf_len)
        self.odf_i = 0  # total frames written
        self.odf_t = np.zeros(self.odf_len)
        self.nn_t = deque(maxlen=1200)   # neural activation (time, value), ~12 s at 100 fps
        self.nn_a = deque(maxlen=1200)
        self.odf_mean = 1e-3

        # ---------------- rhythm state
        self.bpm = 0.0
        self.period = 0.0
        self.tempo_conf = 0.0
        self.tempo_cand = None
        self.tempo_cand_n = 0
        self.t_next = None      # predicted time of next (uncommitted) beat
        self.next_index = 0
        self.beat_count = -1    # index of last committed beat
        self.last_beat_t = None
        self.committed = deque(maxlen=64)  # (index, t)
        self.phase_err_hist = deque(maxlen=8)
        self.big_err = 0
        self.kick_locked = False
        self.kick_bias = 0.0
        self.last_kick_lock_t = -1e9
        self.kick_bias_hist = deque(maxlen=200)
        self.locked_manual_until = -1e9
        self.taps = deque(maxlen=8)
        self.since_tempo = 0
        self.last_tempo_t = -1e9

        # ---------------- bar / downbeat
        M = c["meter"]
        self.meter = M
        self.db_scores = {k: np.zeros(M) for k in ("nov", "crash", "kick", "snare", "low")}
        self.downbeat_pos = 0      # beat index mod M that is a downbeat
        self.teacher_votes = deque(maxlen=6)
        self.teacher_fixes = 0
        self.teacher_last_t = -1e9
        self.db_conf = 0.0
        self.db_pending = deque()  # beats waiting for after-beat evidence
        self.bar_count = -1
        self.phrase_anchor = 0     # bar index of last phrase anchor
        self.beat_feats = deque(maxlen=512)  # per committed beat feature dicts
        self.frame_hist = deque(maxlen=int(self.fps * 3))  # (t, low_db, all_db, hi_db, cent, chroma)

        # ---------------- events seen (for per-beat features)
        self.kick_times = deque(maxlen=128)
        self.snare_times = deque(maxlen=256)
        self.hat_times = deque(maxlen=256)
        self.flash = {"kick": 0.0, "snare": 0.0, "hat": 0.0, "beat": 0.0}

        # ---------------- structure
        self.state = "silence"
        self.state_since = 0.0
        self.build = 0.0
        self.build_start_beat = None
        self.silent_since = None
        self.silence = True
        self.sound_since = None
        self.last_drop_t = -1e9
        self.struct_ref = deque(maxlen=400)  # per-beat sus_ratio history for reference
        self.loud_ref = deque(maxlen=400)
        self.track_start_t = None
        self.drop_eta = None
        self.kick_on_beat = deque(maxlen=64)
        self.drop_pending = None
        self.full_beats = 0
        self.no_kick_beats = 0
        self.kickless_run = 0
        self.last_lift_t = -1e9
        self.kick_out_flag = False
        self._last_fast_kick_out_bar_t = None
        self.bar_fps = deque(maxlen=64)
        self.bar_i = 0
        self.seg_start_bar = 0
        self.bar_raw = deque(maxlen=64)
        self.nov_hist = deque(maxlen=64)
        self.novelty = 0.0
        self.last_change_t = -1e9
        self.tempo_jump_t = None
        self.flavor, self.flavor_conf = "other", 0.0
        self.fl = dict(kick4=0.0, offbass=0.0, acid=0.0)

        # live values
        self.cur = dict(level=0.0, energy=0.0, sub=0.0, bass=0.0, lowmid=0.0, mid=0.0, high=0.0,
                        centroid=0.0, brightness=0.0, loudness_db=-120.0, rms=0.0, flatness=0.0)
        self.spectrum = np.zeros(c["spectrum_bins"])
        self.wave = np.zeros(64)
        self.proc_time = 0.0

    # ======================================================================== public API
    @property
    def t(self):
        return self.n / self.sr + self.clock_offset

    def process(self, x):
        """x: mono float32 block. Returns list of event dicts."""
        events = []
        if len(self._pending):
            x = np.concatenate([self._pending, x])
        H = self.hop
        nh = len(x) // H
        if nh == 0:
            self._pending = x
            return events
        body = x[:nh * H]
        self._pending = x[nh * H:].copy()
        # band filters over the whole block at once, then per-hop energy
        ek = (self.kick.filter_block(body) ** 2).reshape(nh, H).mean(1)
        es = (self.snare.filter_block(body) ** 2).reshape(nh, H).mean(1)
        eh = (self.hat.filter_block(body) ** 2).reshape(nh, H).mean(1)
        eb = (self.body.filter_block(body) ** 2).reshape(nh, H).mean(1)
        for i in range(nh):
            seg = body[i * H:(i + 1) * H]
            self.n += H
            t = self.t
            self._ring = np.roll(self._ring, -H)
            self._ring[-H:] = seg
            self._onsets(ek[i], es[i], eh[i], t, events, eb[i])
            self._hopcount += 1
            if self._hopcount % self.cfg["frame_hops"] == 0:
                self._frame(t, events)
        events += self.classic.process(body, self.t)
        return events

    # ======================================================================== onsets
    def _onsets(self, ek, es, eh, t, events, eb=0.0):
        K, S, Hh = self.kick, self.snare, self.hat
        ck = K.step(ek, t, self.hop_dt)
        self.body.step(eb, t, self.hop_dt)
        if ck:
            # a kick's energy rise is concentrated below ~130 Hz; a snare body / tom / low
            # synth stab rises mostly in 160-400 Hz and only leaks into the kick band
            dK = K.cur - K.refv
            dB = self.body.cur - self.body.refv
            if dK < self.cfg["kick_body_ratio"] * dB:
                ck = False
        cs = S.step(es, t, self.hop_dt)
        ch = Hh.step(eh, t, self.hop_dt)
        if self.silence:
            return
        # ---- kick: immediate
        if ck:
            k = K.fire(t)
            self.kick_times.append((t, k))
            self.flash["kick"] = max(self.flash["kick"], k)
            events.append(dict(type="kick", t=t, strength=k))
            self._on_kick(t, k, events)
        # ---- snare candidates are confirmed a few hops later (rejects kick clicks / hats)
        if cs and self._snare_pending is None:
            self._snare_pending = (t, S.refv, Hh.refv, K.refv, S.cur)
            S.armed = False
            S.last_t = t
        if self._snare_pending is not None and t - self._snare_pending[0] >= self._snare_confirm - 1e-9:
            t0, rs, rh, rk, s0 = self._snare_pending
            self._snare_pending = None
            dS = max(S.cur - rs, 0.0)
            dH = max(Hh.cur - rh, 0.0)
            dK = max(K.cur - rk, 0.0)
            kick_near = abs(K.last_t - t0) < 0.02
            ok = dS > 0.25 * dH                          # spectral shape: not a hat
            ok = ok and S.cur > 0.35 * s0                 # sustained: not a click
            if ok:  # noise-like (snare/clap) rather than tonal (synth chord, vocal)
                X = np.abs(np.fft.rfft(self._ring[-1024:] * self._sn_win)[self._sn_band]) ** 2 + 1e-20
                flat = float(np.exp(np.mean(np.log(X))) / np.mean(X))
                ok = flat > self.cfg["snare_flatness"]
            if kick_near:
                ok = ok and dS > 0.1 * dK                # loud enough versus the kick
            if ok:
                s = S.fire(t0)
                self.snare_times.append((t0, s))
                self.flash["snare"] = max(self.flash["snare"], s)
                events.append(dict(type="snare", t=t0, strength=s, t_detect=t))
            else:
                S.armed = True
                S.last_t = -1e9
        # ---- hat: immediate, but only if the snare band did not rise with it
        if ch:
            dS = max(S.cur - S.refv, 0.0)
            dH = max(Hh.cur - Hh.refv, 0.0)
            if dS < 0.25 * dH:
                h = Hh.fire(t)
                self.hat_times.append((t, h))
                self.flash["hat"] = max(self.flash["hat"], h)
                events.append(dict(type="hat", t=t, strength=h))
            else:
                Hh.armed = False  # part of a snare/clap; wait for re-arm

    # ======================================================================== frames
    def _frame(self, t, events):
        fdt = self.fdt
        buf = self._ring
        X = np.fft.rfft(buf * self.win)
        P = (X.real ** 2 + X.imag ** 2) / self.win_norm  # power ~ mean square per bin
        mag = np.sqrt(P)
        if not self.silence:
            self.P_avg += (P - self.P_avg) * (fdt / 8.0)
        bm = self.bmask
        bands = {k: float(P[m].sum()) for k, m in bm.items()}
        total = bands["all"]
        rms = math.sqrt(max(float(np.mean(buf[-self.fhop * 2:] ** 2)), 0.0))
        loud_db = db(rms * rms)
        self.cur["rms"] = rms
        self.cur["loudness_db"] = loud_db

        # ---- silence detection
        self._silence_update(t, loud_db, events)
        adapt = not self.silence

        # ---- band envelopes with auto gain
        for k in ("sub", "bass", "lowmid", "mid", "high", "all"):
            v = self.env[k](bands[k])
            self.cur["level" if k == "all" else k] = self.agc[k](db(v), fdt, adapt) if adapt else 0.0
        e = self.energy_env(total)
        self.cur["energy"] = self.energy_agc(db(e), fdt, adapt) if adapt else 0.0
        # ---- centroid / brightness / flatness
        if total > EPS:
            cen = float((self.freqs * P).sum() / (P.sum() + EPS))
            cn = (math.log2(max(cen, 50)) - math.log2(100)) / (math.log2(10000) - math.log2(100))
            self.cur["centroid"] = min(1.0, max(0.0, self.cent_env(cn)))
            self.cur["centroid_hz"] = cen
            self.cur["brightness"] = min(1.0, bands["high"] / (total + EPS) * 4)
            hb = P[bm["hi4k"]] + 1e-20
            self.cur["flatness"] = float(np.exp(np.mean(np.log(hb))) / (np.mean(hb)))
        # ---- spectrum (48 log bins) with global AGC
        sp = 10 * np.log10(self.spec_fb.T @ P + 1e-14)
        mx = float(sp.max())
        if adapt:
            self.spec_ceil = mx if mx > self.spec_ceil else self.spec_ceil - 0.5 * fdt
        v = np.clip((sp - (self.spec_ceil - 50.0)) / 50.0, 0, 1)
        a = np.where(v > self.spec_env, 0.7, 1 - math.exp(-fdt / 0.08))
        self.spec_env += (v - self.spec_env) * a
        self.spectrum = self.spec_env if adapt else self.spec_env * 0
        self.wave = buf[-1024::16]

        # ---- beat onset-strength (SuperFlux-style: log filtered mag, max filter, lag 2)
        if adapt:
            self.mag_agc = max(self.mag_agc * (1 - fdt / 10.0), float(mag.max()) * 0.5, 1e-6)
        lf = np.log10(1 + 100.0 * (self.flux_fb.T @ (mag / self.mag_agc)))
        if len(self.prev_ls) >= 2:
            ref = self.prev_ls[-2]
            refm = np.maximum(ref, np.maximum(np.r_[ref[1:], ref[-1]], np.r_[ref[0], ref[:-1]]))
            diff = np.maximum(lf - refm, 0) * self.flux_low_w
            flux = float(diff.sum())
        else:
            flux = 0.0
        self.prev_ls.append(lf)
        if self.silence:
            flux = 0.0
        self.odf_mean += (flux - self.odf_mean) * (fdt / 4.0)
        self.odf[self.odf_i % self.odf_len] = flux
        self.odf_t[self.odf_i % self.odf_len] = t
        self.odf_i += 1
        # chroma-ish harmonic profile for downbeat novelty
        ch = self.chroma_fb.T @ mag
        # acid / resonance: how peaky the 300 Hz - 3.5 kHz region is (a resonant filter
        # sweep makes one narrow region stand out), weighted by its share of the energy
        seg = sp[self._acid_bins]
        peak = float(seg.max() - np.median(seg))
        share = (bands["lowmid"] + bands["mid"]) / (total + EPS)
        acid = max(0.0, min(1.0, (peak - 12.0) / 18.0)) * min(1.0, share * 2.0) if adapt else 0.0
        self.acid_env += (acid - self.acid_env) * (0.3 if acid > self.acid_env else 0.02)
        self.cur["acid"] = self.acid_env
        self.frame_hist.append((t, db(bands["low150"]), db(total), db(bands["hi4k"]),
                                self.cur.get("centroid", 0.0), ch, self.cur.get("flatness", 0.0), sp, acid))

        # ---- rhythm
        if not self.silence:
            if self.odf_i % 32 == 0:
                self._tempo_update(t)
            if self.period > 0 and self.odf_i % 4 == 0:
                self._phase_update(t)
        self._beat_clock(t, events)
        self._downbeat_eval(t, events)
        # ---- decay flashes
        dec = math.exp(-fdt / 0.12)
        for k in self.flash:
            self.flash[k] *= dec
        # ---- structure (continuous part)
        self._structure_frame(t, events)

    # ======================================================================== silence
    def _silence_update(self, t, loud_db, events):
        thr = self.cfg["silence_db"]
        if loud_db < thr:
            if self.silent_since is None:
                self.silent_since = t
            if not self.silence and t - self.silent_since > 0.4:
                self.silence = True
                self._set_state("silence", t, events)
                events.append(dict(type="silence", t=t))
            self.sound_since = None
        else:
            if self.sound_since is None:
                self.sound_since = t
            if self.silence and t - self.sound_since > 0.03:
                gap = t - (self.silent_since if self.silent_since is not None else t)
                self.silence = False
                self.classic.on_gap(gap)
                if gap > 1.5 or self.track_start_t is None:
                    self._reset_track(t)
                    events.append(dict(type="track_change", t=t, gap=round(gap, 2)))
                    events.append(dict(type="state", t=t, state="intro"))
                else:
                    self._set_state(getattr(self, "_prev_state", "normal"), t, events)
            self.silent_since = None

    def _reset_track(self, t):
        self.track_start_t = t
        self.last_kick_lock_t = -1e9
        self.kick_bias = 0.0
        self.kick_bias_hist.clear()
        self.bpm = 0.0
        self.period = 0.0
        self.tempo_conf = 0.0
        self.tempo_cand = None
        self.t_next = None
        self.odf[:] = 0
        self.odf_i = 0
        self.prev_ls.clear()
        for k in self.db_scores:
            self.db_scores[k][:] = 0
        self.db_pending.clear()
        self.db_conf = 0.0
        self.beat_feats.clear()
        self.struct_ref.clear()
        self.loud_ref.clear()
        self.build = 0.0
        self.build_start_beat = None
        self.full_beats = 0
        self.kickless_run = 0
        self.phrase_anchor = self.bar_count + 1
        self._prev_state = "intro"
        self.state = "intro"
        self.state_since = t

    def _set_state(self, s, t, events):
        if s != self.state:
            if s in ("breakdown", "build") and self.state not in ("breakdown", "build"):
                self.kickless_run = 0
            if self.state != "silence":
                self._prev_state = self.state
            self.state = s
            self.state_since = t
            events.append(dict(type="state", t=t, state=s))

    # ======================================================================== tempo
    def push_nn(self, times, acts):
        """Neural beat activation samples (engine time, 0..1); may arrive late/out of band."""
        self.nn_t.extend(times)
        self.nn_a.extend(acts)

    def _odf_recent(self, seconds):
        n = min(int(seconds * self.fps), self.odf_i, self.odf_len)
        i = self.odf_i
        idx = (np.arange(i - n, i)) % self.odf_len
        o = self.odf[idx]
        if len(self.nn_t) > 50 and n > 0:
            ts = self.odf_t[idx] - self.cfg["nn_delay"]
            nt = np.fromiter(self.nn_t, float)
            na = np.fromiter(self.nn_a, float)
            a = np.interp(ts, nt, na, left=0.0, right=0.0)
            a[ts > nt[-1]] = 0.0  # not arrived yet
            w = self.cfg["ext_odf_weight"]
            fn = o / (float(np.mean(o)) * 4 + 1e-6)
            o = (1 - w) * fn + w * a * 3.0
        return o

    def _tempo_update(self, t):
        o = self._odf_recent(self.cfg["tempo_window"])
        if len(o) < self.fps * 2.5:
            return
        o = o - signal.lfilter(np.ones(16) / 16, 1, o)  # remove slow trend (~85 ms)
        o = np.maximum(o, 0)
        o = o - o.mean()
        n = len(o)
        F = np.fft.rfft(o, 2 * n)
        r = np.fft.irfft(F * np.conj(F))[:n]
        if r[0] <= 0:
            return
        r = r / r[0]
        r = r / (n - np.arange(n)) * n  # unbiased
        fps = self.fps
        bpms = np.arange(self.cfg["tempo_min"], self.cfg["tempo_max"] + 0.01, 0.5)
        lags = 60.0 * fps / bpms

        def R(L):
            L = np.asarray(L)
            ok = L < n - 2
            Li = np.clip(L, 0, n - 3)
            i0 = np.floor(Li).astype(int)
            fr = Li - i0
            # small max-window (+-1) for robustness against jitter
            v = np.maximum.reduce([r[np.clip(i0 + d, 0, n - 1)] * (1 - fr) + r[np.clip(i0 + d + 1, 0, n - 1)] * fr
                                   for d in (-1, 0, 1)])
            return np.where(ok, v, 0.0)

        score = np.zeros_like(bpms)
        for k, wk in ((1, 1.0), (2, 0.8), (3, 0.5), (4, 0.6)):
            score += wk * R(lags * k)
        # octave penalty: strong periodicity at half the candidate period means the
        # candidate is too slow; at 1.5x / 0.5x positions too
        score -= 0.55 * (R(lags * 0.5) + R(lags * 1.5)) * 0.5
        prior = np.exp(-0.5 * (np.log2(bpms / 125.0) / 0.9) ** 2)
        score = np.maximum(score, 0) * prior
        bi = int(np.argmax(score))
        best = bpms[bi]
        # parabolic refinement
        if 0 < bi < len(score) - 1:
            a, b_, c = score[bi - 1], score[bi], score[bi + 1]
            den = a - 2 * b_ + c
            if den < 0:
                best = best + 0.5 * 0.5 * (a - c) / den
        conf = float((score[bi] - np.median(score)) / (score[bi] + 1e-9))
        best = self._metrical_choice(best, score, bpms, o)
        self._tempo_decide(best, conf, score, bpms, t)

    def _pulse_salience(self, o, bpm):
        """Mean onset strength on the best-aligned pulse train / mean onset strength.
        Unlike autocorrelation it is not biased towards slower or faster pulse levels:
        a too-fast level puts pulses on weak off-beats, a 3:2 level wanders through them."""
        L = 60.0 * self.fps / bpm
        n = len(o)
        K = int((n - 2) // L)
        if K < 4:
            return 0.0
        phis = np.arange(int(math.ceil(L)))
        pos = (n - 1) - phis[:, None] - np.arange(K)[None, :] * L
        i0 = np.floor(pos).astype(int)
        fr = pos - i0
        v = o[np.clip(i0, 0, n - 1)] * (1 - fr) + o[np.clip(i0 + 1, 0, n - 1)] * fr
        return float(v.mean(1).max() / (o.mean() + 1e-9))

    def _metrical_choice(self, best, score, bpms, o_raw):
        o = self._odf_recent(self.cfg["tempo_window"])
        o = np.convolve(o, [0.25, 0.5, 1.0, 0.5, 0.25], mode="same")
        smax = score.max() + 1e-9

        def total(c):
            i = int(np.argmin(np.abs(bpms - c)))
            sc = score[max(0, i - 2):i + 3].max() / smax
            ps = self._pulse_salience(o, c)
            return sc ** 0.5 * ps, sc, ps

        cands = []
        # metrical relatives of the ACF winner + the other strong ACF peaks (a rolling 16th
        # bass can make 4:5 or 3:4 related periods win the raw autocorrelation)
        pk = [bpms[i] for i in range(1, len(score) - 1)
              if score[i] >= score[i - 1] and score[i] > score[i + 1] and score[i] > 0.35 * smax]
        pk = sorted(pk, key=lambda b: -score[int(np.argmin(np.abs(bpms - b)))])[:4]
        seen = []
        for c0, q in [(best, q) for q in (1.0, 2.0, 0.5, 1.5, 2 / 3.0, 1.25, 0.8, 4 / 3.0, 0.75)] + [(b, 1.0) for b in pk]:
            c = c0 * q
            if not (self.cfg["tempo_min"] <= c <= self.cfg["tempo_max"]) or any(abs(c / v - 1) < 0.02 for v in seen):
                continue
            seen.append(c)
            tot, sc, ps = total(c)
            if q != 1.0 and sc < 0.15:
                continue
            cands.append((tot, c, q, sc, ps))
        cands.sort(reverse=True)
        self._last_cands = cands
        self._total = total
        if not cands:
            return best
        c = cands[0][1]
        # DnB convention: at ~85-95 BPM with a snare on every beat (= snare on 2 and 4 at
        # double tempo) the music is counted at double tempo (170-190).  Hip-hop at 90 has
        # snares on every other beat and stays at 90.
        # sub-80 BPM is almost never the counted tempo of dance music (half-time dubstep,
        # trap): count at double tempo if that level is supported at all.
        if c < 80 and 2 * c <= self.cfg["tempo_max"] and total(2 * c)[0] >= 0.45 * total(c)[0]:
            c = 2 * c
        if 80 <= c <= 96 and self.cfg["tempo_max"] >= 2 * c:
            span = self.cfg["tempo_window"]
            n_sn = sum(1 for (tt, st) in self.snare_times if self.t - tt < span)
            if n_sn / (span * c / 60.0) >= 0.8:
                c = 2 * c
        return c

    def _tempo_decide(self, best, conf, score, bpms, t):
        if t < self.locked_manual_until:
            return
        cur = self.bpm
        self.tempo_conf = 0.8 * self.tempo_conf + 0.2 * max(0.0, min(1.0, conf))
        if cur <= 0:
            if conf > 0.25:
                self._set_tempo(best, t, relock=True)
            return
        if abs(best / cur - 1) < 0.04:
            self.tempo_cand_n = 0
            if self.kick_locked or t - self.last_kick_lock_t > 90.0:
                self._set_tempo(cur + 0.15 * (best - cur), t, relock=False)
            return
        if self.kick_locked:
            ks = [tt for (tt, st) in self.kick_times if t - tt < 6.0]
            if len(ks) >= 6:
                ioi = float(np.median(np.diff(ks)))
                if abs(60.0 / ioi / cur - 1) < 0.03 and abs(60.0 / ioi / best - 1) > 0.03:
                    self.tempo_cand_n = 0
                    return  # the kicks confirm the current tempo
        tot_new = self._total(best)[0]
        tot_cur = self._total(cur)[0]
        need = 1.25 if (self.kick_locked or t - self.last_kick_lock_t > 60.0) else 1.8
        if tot_new > need * tot_cur:
            if self.tempo_cand is not None and abs(self.tempo_cand / best - 1) < 0.04:
                self.tempo_cand_n += 1
            else:
                self.tempo_cand, self.tempo_cand_n = best, 1
            ratio = best / cur
            octave = any(abs(ratio - q) < 0.04 for q in (2.0, 0.5, 1.5, 2 / 3.0, 0.75, 4 / 3.0, 1.25, 0.8))
            hold = 8 if octave else 4
            if not self.kick_locked and t - self.last_kick_lock_t < 60.0:
                hold = 40  # breakdown of a four-on-the-floor track: keep the groove's tempo
            if self.tempo_cand_n >= hold:
                self._set_tempo(best, t, relock=True)
                self.tempo_cand_n = 0
        else:
            self.tempo_cand_n = max(0, self.tempo_cand_n - 1)

    def _set_tempo(self, bpm, t, relock):
        if self.bpm > 0 and abs(bpm / self.bpm - 1) > 0.04:
            self.tempo_jump_t = t
        self.bpm = float(bpm)
        self.period = 60.0 / self.bpm
        self.last_tempo_t = t
        if relock or self.t_next is None:
            ph = self._comb_phase(t)
            if ph is not None:
                tb, _ = ph
                k = math.ceil((t + self.lead - tb) / self.period + 1e-6)
                cand = tb + k * self.period
                if self.last_beat_t is not None and cand - self.last_beat_t < 0.5 * self.period:
                    cand += self.period
                self.t_next = cand
            elif self.t_next is None:
                self.t_next = t + self.period

    # ======================================================================== phase
    def _comb_phase(self, t):
        """Return (time of most recent beat-grid point, salience) for the current period."""
        P = self.period
        if P <= 0:
            return None
        o = self._odf_recent(self.cfg["phase_window"])
        n = len(o)
        L = P * self.fps
        if n < 2 * L + 4:
            return None
        o = np.convolve(o, [0.25, 0.5, 1.0, 0.5, 0.25], mode="same")
        K = int((n - 3) // L)
        nphi = int(math.ceil(L))
        phis = np.arange(nphi)
        ks = np.arange(K)
        pos = (n - 1) - phis[:, None] - ks[None, :] * L  # fractional frame positions
        i0 = np.floor(pos).astype(int)
        fr = pos - i0
        v = o[np.clip(i0, 0, n - 1)] * (1 - fr) + o[np.clip(i0 + 1, 0, n - 1)] * fr
        wk = 0.85 ** ks  # recent beats count more
        sal = (v * wk).sum(1)
        bi = int(np.argmax(sal))
        # sub-frame refinement
        if 0 < bi < nphi - 1:
            a, b, c = sal[bi - 1], sal[bi], sal[bi + 1]
            den = a - 2 * b + c
            off = 0.5 * (a - c) / den if den < 0 else 0.0
        else:
            off = 0.0
        phi = (bi + off) / self.fps
        tb = t - phi - self.cfg["odf_delay"]
        s = float((sal[bi] - sal.mean()) / (sal.std() + 1e-9))
        return tb, s

    def _phase_update(self, t):
        if self.t_next is None:
            return
        ph = self._comb_phase(t)
        if ph is None:
            return
        tb, s = ph
        P = self.period
        # error between measured grid and the predicted grid
        e = (tb - self.t_next) / P
        e = (e + 0.5) % 1.0 - 0.5  # fraction of a beat, in [-0.5, 0.5)
        manual = t < self.locked_manual_until
        # Four-on-the-floor (psy / techno / house): the kick IS the beat.  When nearly every
        # recent beat carried a kick, phase-lock to the kick onsets themselves (corrected
        # for the detector's measured delay) - sharper than any onset-strength comb.
        kd = self.cfg["kick_delay"] + self.kick_bias
        ks = [tt - kd for (tt, st) in self.kick_times if t - tt < 4 * P and st > 0.3]
        self.kick_locked = False
        if len(ks) >= 3 and self.four_floor() >= 0.75:
            errs = np.array([((k - self.t_next) / P + 0.5) % 1.0 - 0.5 for k in ks])
            near = errs[np.abs(errs) < 0.2]
            if len(near) >= 3:
                ek = float(np.median(near))
                # self-calibrate the kick timing against the onset-strength comb: real kicks
                # with a slow sub attack are detected later than the perceived beat
                if s > 2.0 and abs(e - ek) < 0.15:
                    self.kick_bias_hist.append((ek - e) * P)
                    if len(self.kick_bias_hist) >= 20:
                        self.kick_bias += 0.1 * (float(np.median(self.kick_bias_hist)) - 0.0) 
                        self.kick_bias = max(-0.02, min(0.06, self.kick_bias))
                        self.kick_bias_hist.clear()
                e = ek
                s = max(s, 3.0)
                self.kick_locked = True
                self.last_kick_lock_t = t
        if s < 1.0:
            return
        if abs(e) < 0.18:
            self.big_err = 0
            g = 0.02 if manual else 0.06
            gf = 0.004 if manual else 0.012
            if not self.kick_locked and t - self.last_kick_lock_t < 90.0:
                # flywheel through the breakdown of a four-on-the-floor track: the off-beat
                # hats / acid line must not drag tempo or phase
                g, gf = 0.01, 0.0
            self.t_next += g * e * P
            # 2nd-order: period follows persistent phase drift
            self.period += gf * e * P
            self.period = min(max(self.period, 60.0 / self.cfg["tempo_max"]), 60.0 / self.cfg["tempo_min"])
            self.bpm = 60.0 / self.period
        else:
            # Large disagreement.  Jumping the beat clock is only allowed when the evidence is
            # strong and persistent: with kicks present ~1 bar, without kicks (breakdowns with
            # off-beat hats, ambient intros) ~8 bars - the flywheel keeps the groove.
            self.big_err += 1
            kicks = [tt for (tt, st) in self.kick_times if t - tt < 8 * P]
            kick_active = len(kicks) >= 4
            frames_per_upd = 4 * self.fdt
            need = (4 * P if kick_active else 32 * P) / frames_per_upd
            if manual:
                need *= 3
            if not kick_active and t - self.last_kick_lock_t < 90.0:
                need = 1e9  # breakdown of a four-on-the-floor track: hold the groove until the kick returns
            if kick_active:
                # kick evidence: if the recent kicks agree on a shifted grid, trust them
                errs = [((k - self.t_next) / P + 0.5) % 1.0 - 0.5 for k in kicks[-6:]]
                if len(errs) >= 4 and np.std(errs) < 0.06 and abs(np.median(errs)) > 0.2:
                    need = min(need, 1.2 * P / frames_per_upd)
                    e = float(np.median(errs)) - self.cfg["odf_delay"] / P * 0
            if self.big_err > need and s > 2.0:
                self.t_next += e * P
                if self.last_beat_t is not None and self.t_next - self.last_beat_t < 0.5 * P:
                    self.t_next += P
                self.big_err = 0
        self.phase_err_hist.append(abs(e))

    def _beat_clock(self, t, events):
        if self.t_next is None or self.period <= 0 or self.silence:
            return
        P = self.period
        # if we fell behind (e.g. a dropout), skip forward
        while self.t_next < t - 0.5 * P:
            self.t_next += P
        if t >= self.t_next - self.lead:
            tb = self.t_next
            self.beat_count += 1
            idx = self.beat_count
            self.last_beat_t = tb
            self.committed.append((idx, tb))
            pos = idx % self.meter
            down = pos == self.downbeat_pos
            bar_beat = (idx - self.downbeat_pos) % self.meter
            if down:
                self.bar_count += 1
            ev = dict(type="beat_commit", t=t, t_beat=tb, index=idx, bar_beat=bar_beat, downbeat=down,
                      bpm=round(self.bpm, 2), conf=round(self.confidence(), 3), bar=self.bar_count)
            if down:
                bip = self.bar_count - self.phrase_anchor
                ev["bar_in_phrase"] = bip % 32
                if bip % 8 == 0:
                    events.append(dict(type="phrase", t=t, t_beat=tb, bars=32 if bip % 32 == 0 else
                                       (16 if bip % 16 == 0 else 8), bar=self.bar_count))
            events.append(ev)
            self.db_pending.append((idx, tb))
            self.t_next = tb + P
            self.next_index = idx + 1

    def four_floor(self):
        """fraction of the last 16 committed beats that had a kick within 50 ms"""
        cm = list(self.committed)[-17:-1]
        if len(cm) < 8:
            return 0.0
        ks = np.array([tt for (tt, st) in self.kick_times])
        if len(ks) == 0:
            return 0.0
        kd = self.cfg["kick_delay"]
        return float(np.mean([np.min(np.abs(ks - kd - tb)) < 0.05 for (_, tb) in cm]))

    def confidence(self):
        if self.period <= 0:
            return 0.0
        pe = (sum(self.phase_err_hist) / len(self.phase_err_hist)) if self.phase_err_hist else 0.5
        return max(0.0, min(1.0, self.tempo_conf * 1.3)) * max(0.0, 1.0 - pe * 4)

    # ======================================================================== downbeats
    def _downbeat_eval(self, t, events):
        """Evaluate beats one period after they happened (needs after-beat audio)."""
        P = self.period
        while self.db_pending and P > 0 and t > self.db_pending[0][1] + P * 0.95:
            idx, tb = self.db_pending.popleft()
            f = self._beat_features(idx, tb, P)
            if f is None:
                continue
            self.beat_feats.append(f)
            M = self.meter
            p = idx % M
            lam = 0.9
            for k in self.db_scores:
                self.db_scores[k] *= lam
            sc = self.db_scores
            sc["nov"][p] += f["nov"]
            sc["crash"][p] += f["crash"]
            sc["kick"][p] += f["kick"]
            sc["snare"][p] += f["snare"]
            sc["low"][p] += f["low_change"]
            self._downbeat_decide()
            self._structure_beat(f, events)
            self._kick_pattern(f, events)
            if (idx - self.downbeat_pos) % self.meter == self.meter - 1:
                self._bar_novelty(events)
            self._flavor_update(f)

    def _beat_features(self, idx, tb, P):
        fh = self.frame_hist
        if len(fh) < 10:
            return None
        ts = np.array([x[0] for x in fh])
        after = (ts >= tb) & (ts < tb + P)
        before = (ts >= tb - P) & (ts < tb)
        if after.sum() < 3 or before.sum() < 3:
            return None
        A = [fh[i] for i in np.nonzero(after)[0]]
        B = [fh[i] for i in np.nonzero(before)[0]]
        ca = np.mean([x[5] for x in A], 0)
        cb = np.mean([x[5] for x in B], 0)
        la, lb = np.log1p(ca * 1000), np.log1p(cb * 1000)
        nov = float(np.maximum(la - lb, 0).sum() / (la.sum() + 1e-9))
        low = np.array([x[1] for x in A])
        alld = np.array([x[2] for x in A])
        hi = np.array([x[3] for x in A])
        low_b = np.array([x[1] for x in B])
        low_change = float(max(0.0, np.percentile(low, 30) - np.percentile(low_b, 30)) / 12.0)
        win = 0.045
        kick = max([s for (tt, s) in self.kick_times if abs(tt - tb) < win] or [0.0])
        snare = max([s for (tt, s) in self.snare_times if abs(tt - tb) < win] or [0.0])
        crash = float(max(0.0, np.mean(hi[:max(2, len(hi) // 2)]) - np.mean([x[3] for x in B])) / 10.0)
        n_snare = sum(1 for (tt, s) in self.snare_times if tb - 0.01 <= tt < tb + P - 0.01)
        n_kick = sum(1 for (tt, s) in self.kick_times if tb - 0.02 <= tt < tb + P - 0.02)
        n_hat = sum(1 for (tt, s) in self.hat_times if tb - 0.01 <= tt < tb + P - 0.01)
        loud = float(np.mean(alld))
        sus = float(np.percentile(low, 10))  # trough between kicks: kicks alone don't count as bass
        spec = np.mean([x[7] for x in A], 0)
        acid = float(np.mean([x[8] for x in A]))
        ta = np.array([x[0] for x in A])
        ph = (ta - tb) / P
        w = low[(ph >= 0.2) & (ph < 0.97)]
        # count low-band pulses between the beats (rolling 16th bass = ~3 per beat)
        offbass = 0.0
        if len(w) >= 5:
            pk = (w[1:-1] > w[:-2]) & (w[1:-1] >= w[2:])
            mins = np.minimum.accumulate(w)
            offbass = float(sum(1 for i in np.nonzero(pk)[0] if w[i + 1] - w[:i + 1].min() > 4.0))
        return dict(idx=idx, t=tb, nov=min(nov, 1.0), crash=min(crash, 1.0), kick=kick, snare=snare,
                    spec=spec, acid=acid, offbass=offbass,
                    low_change=min(low_change, 1.0), loud=loud, sus=sus, sus_ratio=sus - loud,
                    low_peak=float(low.max()), hi=float(np.mean(hi)), cent=float(np.mean([x[4] for x in A])),
                    flat=float(np.mean([x[6] for x in A])), n_snare=n_snare, n_kick=n_kick, n_hat=n_hat)

    def _downbeat_decide(self):
        M = self.meter
        sc = self.db_scores

        def nz(v):
            s = v.sum()
            return v / s * M if s > 1e-9 else v * 0

        nov, crash, kick, snare, low = (nz(sc[k]) for k in ("nov", "crash", "kick", "snare", "low"))
        D = np.zeros(M)
        for p in range(M):
            back = (snare[(p + 1) % M] + snare[(p + 3) % M] - snare[p] - snare[(p + 2) % M]) if M == 4 else 0
            D[p] = 1.0 * nov[p] + 0.6 * crash[p] + 0.25 * kick[p] + 0.8 * low[p] + 0.3 * back
        best = int(np.argmax(D))
        cur = self.downbeat_pos
        srt = np.sort(D)
        self.db_conf = float((srt[-1] - srt[-2]) / (abs(srt[-1]) + 1e-9))
        if self.t - self.teacher_last_t < 30.0:
            return  # a (delayed, non-causal) teacher is aligning the bar: it is authoritative
        if best != cur and D[best] > D[cur] + 0.35:
            self.downbeat_pos = best

    def teacher_downbeats(self, downs, beats=None):
        """Bar alignment from a delayed non-causal teacher (Beat This! on the last ~24 s,
        finalised >= 4 s in the past).  Causal: only past audio is used.  Each teacher
        downbeat votes for the beat position (index mod meter) of the reactor beat it
        coincides with; a clear majority over the recent votes re-aligns the bar."""
        cm = list(self.committed)
        if not cm or not downs:
            return None
        ts = np.array([t for (_, t) in cm])
        P = self.period if self.period > 0 else 0.5
        for d in downs:
            j = int(np.argmin(np.abs(ts - d)))
            if abs(ts[j] - d) < min(0.1, 0.3 * P):
                self.teacher_votes.append(cm[j][0] % self.meter)
        if len(self.teacher_votes) < 3:
            return None
        self.teacher_last_t = self.t
        v = np.bincount(np.array(self.teacher_votes), minlength=self.meter)
        best = int(np.argmax(v))
        if v[best] >= 0.7 * v.sum() and best != self.downbeat_pos:
            self.set_downbeat(best)
            self.teacher_fixes += 1
            return best
        return None

    def set_downbeat(self, beat_index):
        self.downbeat_pos = beat_index % self.meter
        # make the accumulated evidence agree so it does not flip straight back
        for k in self.db_scores:
            self.db_scores[k][:] *= 0.2
        self.db_scores["nov"][self.downbeat_pos] += 3.0

    # ======================================================================== structure
    def _on_kick(self, t, strength, events):
        """Fast drop detection on the kick itself (zero extra latency)."""
        P = self.period if self.period > 0 else 0.5
        if self.drop_pending is not None:
            dtk = t - self.drop_pending
            if 0.4 * P < dtk < 2.75 * P and self.state == "build":
                self._drop(self.drop_pending, events, how="kick+1")
                self.drop_pending = None
                return
            if dtk >= 2.75 * P:
                self.drop_pending = None
        prev_k = [tt for (tt, s_) in list(self.kick_times)[:-1] if t - tt < 8 * P]
        if self.kick_out_flag and not prev_k and strength >= 0.8:
            self.kick_out_flag = False
            events.append(dict(type="change", t=t, kind="kick_return", kinds=["kick_return"], magnitude=0.9,
                               fast=True))
        bars_in_state = (t - self.state_since) / (4 * P)
        # instant (kick) drops only at the end of a recognised build; a kick re-entering
        # after a plain breakdown is reported as change:kick_return (and a beat-level drop
        # if the bass returns too)
        ok_state = (self.state == "build" and (bars_in_state >= 5 or t - self.state_since > 9.0)
                    and self.build >= 0.4)
        if ok_state:
            recent_kicks = [tt for (tt, s) in list(self.kick_times)[:-1] if t - tt < 4 * P]
            if len(recent_kicks) == 0 and self.kick.level_db > self.kick.peak_db - 12:
                if strength >= 0.85 and self.kick.level_db > self.kick.peak_db - 4:
                    self._drop(t, events, how="kick")
                else:
                    # ambiguous: confirm with the next kick about one beat later
                    self.drop_pending = t

    def _drop(self, t, events, how):
        if t - self.last_drop_t < 8:
            return
        self.last_drop_t = t
        self.build = 0.0
        self.build_start_beat = None
        self._set_state("drop", t, events)
        events.append(dict(type="drop", t=t, how=how))
        # the drop lands on a downbeat and starts a phrase
        if self.committed and self.period > 0:
            idx, tb = min(self.committed, key=lambda it: abs(it[1] - t))
            if abs(tb - t) > 0.5 * self.period and self.t_next is not None and abs(self.t_next - t) < abs(tb - t):
                idx, tb = self.next_index, self.t_next
            old = self.downbeat_pos
            self.set_downbeat(idx)
            if self.downbeat_pos != old:
                events.append(dict(type="downbeat_fix", t=t, index=idx))
            # bar counter: this bar is a phrase start
            self.phrase_anchor = self.bar_count + (0 if idx <= self.beat_count else 1)
        self.drop_eta = None

    def _structure_frame(self, t, events):
        if self.silence:
            return
        # build progress decays slowly outside a build
        if self.state != "build":
            self.build = max(0.0, self.build - self.fdt * 0.5)

    def _structure_beat(self, f, events):
        t = f["t"]
        self.struct_ref.append(f["sus_ratio"])
        self.loud_ref.append(f["loud"])
        feats = list(self.beat_feats)
        if len(feats) < 8:
            return
        bar = feats[-4:]
        two = feats[-8:]
        ref_sus = float(np.percentile(self.struct_ref, 85))
        ref_loud = float(np.percentile(self.loud_ref, 85))
        sus_ratio = float(np.mean([x["sus_ratio"] for x in bar]))
        loud = float(np.mean([x["loud"] for x in bar]))
        kicks_bar = sum(x["n_kick"] for x in bar)
        kicks_two = sum(x["n_kick"] for x in two)
        snares_bar = sum(x["n_snare"] for x in bar)
        bass_present = sus_ratio > max(ref_sus - 8.0, -26.0)
        kick_present = kicks_bar >= 2
        loud_rel = loud - ref_loud
        P = self.period
        bars_in_state = (t - self.state_since) / (4 * P) if P > 0 else 0
        # riser / tension slope over the last 2 bars (hi band and centroid)
        hs = np.array([x["hi"] for x in two])
        cs = np.array([x["cent"] for x in two])
        xs = np.arange(len(two))
        hi_slope = float(np.polyfit(xs, hs, 1)[0]) * 4  # dB per bar
        cent_slope = float(np.polyfit(xs, cs, 1)[0]) * 4
        roll = snares_bar >= 6 or (snares_bar >= 4 and sum(x["n_snare"] for x in feats[-8:-4]) < snares_bar)
        rising = hi_slope > 1.2 or cent_slope > 0.03 or (roll and snares_bar >= 6)
        st = self.state
        full = bass_present and kick_present and loud_rel > -6.0
        if full:
            self.full_beats += 1
        # kick gap of the current low section: beats since the last kick
        self.no_kick_beats = 0 if f["n_kick"] else self.no_kick_beats + 1
        # a drop needs an EDM-style set-up: a real build (>= 4 bars, progress >= 0.4), or a
        # breakdown >= 4 bars with the kick gone for >= 2 bars after an established groove.
        # Anything else that gets louder is a "lift" (pop chorus, orchestral swell).
        drop_ok = ((st == "build" and (bars_in_state >= 5 or t - self.state_since > 9.0) and self.build >= 0.4) or
                   (st == "breakdown" and bars_in_state >= 4 and self.kickless_run >= 8 and self.full_beats >= 32))
        prev2 = feats[-12:-4] if len(feats) >= 12 else feats[:-4]
        jump = loud - float(np.mean([x["loud"] for x in prev2])) if prev2 else 0.0
        if st == "lift" and (bars_in_state > 16 or loud_rel < -5.0):
            self._set_state("normal", t, events)
            st = "normal"
        if st == "intro":
            if full and bars_in_state >= 1:
                self._set_state("normal", t, events)
            elif not kick_present and not bass_present and bars_in_state > 2 and rising:
                self._enter_build(f, events)
        elif st in ("normal", "drop", "lift"):
            if st == "drop" and bars_in_state > 32:
                self._set_state("normal", t, events)
            if not bass_present and kicks_two <= 1 and (bars_in_state >= 1):
                # bass + kick gone for >= 1 bar -> breakdown (or straight into a build)
                if rising:
                    self._enter_build(f, events)
                else:
                    self._set_state("breakdown", t, events)
                    events.append(dict(type="breakdown", t=t))
            elif (not bass_present) and rising and roll:
                self._enter_build(f, events)
            elif jump > 4.0 and loud_rel > -2.0 and bars_in_state >= 2 and t - self.last_lift_t > 16 * P:
                self._lift(t, events, jump)
        elif st == "breakdown":
            self.kickless_run = max(self.kickless_run, self.no_kick_beats)
            if full and bars_in_state >= 1:
                if drop_ok and jump > 3.0:
                    self._drop(t, events, how="bass")
                else:
                    self._lift(t, events, jump)
            elif rising and (roll or hi_slope > 2.0) and bars_in_state >= 0.5:
                self._enter_build(f, events)
        elif st == "build":
            self.kickless_run = max(self.kickless_run, self.no_kick_beats)
            if full and drop_ok and jump > 3.0:
                self._drop(t, events, how="bass")
            elif bass_present and kick_present and bars_in_state > 4 and not rising:
                self._set_state("normal", t, events)
            elif not rising and bars_in_state > 24:
                self._set_state("breakdown", t, events)
        if self.state == "build":
            self._build_progress(f, feats, snares_bar)

    def _lift(self, t, events, jump):
        """energy lift without an EDM drop set-up (chorus, swell, layer stack)"""
        self.last_lift_t = t
        self._set_state("lift", t, events)
        events.append(dict(type="lift", t=t, jump_db=round(float(jump), 1)))

    def _enter_build(self, f, events):
        P = self.period if self.period > 0 else 0.5
        if f["t"] - self.last_drop_t < 16 * P:  # no build right after a drop
            return
        self._set_state("build", f["t"], events)
        self.build_start_beat = len(self.beat_feats) - 1
        self.build_ref = dict(hi=f["hi"], cent=f["cent"])
        events.append(dict(type="build_start", t=f["t"]))
        self.build = max(self.build, 0.05)

    def _build_progress(self, f, feats, snares_bar):
        r = self.build_ref
        riser = max(0.0, min(1.0, (f["hi"] - r["hi"]) / 20.0))
        cent = max(0.0, min(1.0, (f["cent"] - r["cent"]) / 0.35))
        roll = max(0.0, min(1.0, math.log2(max(snares_bar, 1)) / 5.0))  # 1/bar..32/bar
        # phrase position: builds are usually 8 or 16 bars, ending on a phrase boundary
        P = self.period
        bars = (f["t"] - self.state_since) / (4 * P) if P > 0 else 0
        expect = 16 if bars > 6 else 8
        phr = min(1.0, bars / expect)
        p = max(riser, cent, roll) * 0.6 + phr * 0.4
        self.build = max(self.build * 0.98, min(1.0, p))
        # predicted drop: next 8/16-bar phrase boundary
        if P > 0 and self.bar_count >= 0:
            bip = (self.bar_count - self.phrase_anchor) % 8
            bars_left = 8 - bip
            self.drop_eta = (self.last_beat_t or f["t"]) + (bars_left * 4 - ((self.beat_count - self.downbeat_pos) % 4)) * P

    # ======================================================================== novelty / changes
    def _kick_pattern(self, f, events):
        """Beat-level kick_out (fires ~1 beat after the first missing kick); kick_return is
        emitted immediately on the returning kick in _on_kick."""
        self.kick_on_beat.append(1 if f["kick"] > 0 else 0)
        h = list(self.kick_on_beat)
        if len(h) >= 10 and sum(h[-10:-2]) >= 7 and h[-1] == 0 and h[-2] == 0 and not self.kick_out_flag:
            self.kick_out_flag = True
            events.append(dict(type="change", t=f["t"] - self.period, kind="kick_out", kinds=["kick_out"],
                               magnitude=0.8, fast=True))

    def _bar_novelty(self, events):
        feats = list(self.beat_feats)
        if len(feats) < 8:
            return
        bar = feats[-4:]
        spec = np.mean([b["spec"] for b in bar], 0)
        spec16 = spec[: (len(spec) // 16) * 16].reshape(16, -1).mean(1)
        fp = np.r_[np.mean([b["loud"] for b in bar]), np.mean([b["sus_ratio"] for b in bar]),
                   np.mean([b["hi"] for b in bar]), 20 * np.mean([b["cent"] for b in bar]),
                   10 * np.mean([b["flat"] for b in bar]), 2.0 * sum(b["n_kick"] for b in bar),
                   1.5 * sum(b["n_snare"] for b in bar), 0.5 * sum(b["n_hat"] for b in bar),
                   np.mean([b["offbass"] for b in bar]), 20 * np.mean([b["acid"] for b in bar]), spec16]
        raw = dict(kick=sum(b["n_kick"] for b in bar), snare=sum(b["n_snare"] for b in bar),
                   hat=sum(b["n_hat"] for b in bar), bass=float(np.mean([b["sus_ratio"] for b in bar])),
                   acid=float(np.mean([b["acid"] for b in bar])), loud=float(np.mean([b["loud"] for b in bar])))
        hist = list(self.bar_fps)
        self.bar_fps.append(fp)
        self.bar_raw.append(raw)
        self.bar_i += 1
        if len(hist) < 2:
            return
        # compare with the bars of the current segment only (since the last change)
        nseg = max(1, min(6, self.bar_i - 1 - self.seg_start_bar))
        prev = np.array(hist[-nseg:])
        allv = np.array(hist[-32:] + [fp])
        sd = np.maximum(allv.std(0), np.r_[1.5, 1.5, 1.5, 0.5, 0.3, 2.0, 1.5, 1.0, 1.0, 0.5, np.full(16, 1.5)])
        d = (fp - prev.mean(0)) / sd
        nov = float(np.sqrt(np.mean(d ** 2)))
        self.nov_hist.append(nov)
        med = float(np.median(self.nov_hist))
        mad = float(np.median(np.abs(np.array(self.nov_hist) - med))) + 0.05
        mag = max(0.0, min(1.0, (nov - med) / (6 * mad)))
        self.novelty = mag
        prev_raw = list(self.bar_raw)[-1 - nseg:-1]
        kinds = []
        k_prev = np.mean([r["kick"] for r in prev_raw])
        if raw["kick"] <= 1 and k_prev >= 3:
            kinds.append("kick_out")
        elif raw["kick"] >= 3 and k_prev <= 1:
            kinds.append("kick_in")
        hp = np.mean([r["hat"] for r in prev_raw])
        if raw["hat"] - hp >= 3 and raw["hat"] >= 1.5 * hp:
            kinds.append("layer_in")
        elif hp - raw["hat"] >= 3 and raw["hat"] <= 0.6 * hp:
            kinds.append("layer_out")
        sp_ = np.mean([r["snare"] for r in prev_raw])
        if raw["snare"] - sp_ >= 2:
            kinds.append("layer_in")
        elif sp_ - raw["snare"] >= 2:
            kinds.append("layer_out")
        bp_ = np.mean([r["bass"] for r in prev_raw])
        if abs(raw["bass"] - bp_) > 6:
            kinds.append("bass_change")
        ap_ = np.mean([r["acid"] for r in prev_raw])
        if raw["acid"] - ap_ > 0.15:
            kinds.append("layer_in")
        elif ap_ - raw["acid"] > 0.15:
            kinds.append("layer_out")
        if self.tempo_jump_t is not None and bar[0]["t"] - self.tempo_jump_t < 8 * self.period and mag > 0.5:
            kinds.append("track_change")
        kinds = list(dict.fromkeys(kinds))
        if "kick_in" in kinds and self.kick_out_flag:
            kinds[kinds.index("kick_in")] = "kick_return"
        if "kick_in" in kinds or "kick_return" in kinds:
            self.kick_out_flag = False
        if "kick_out" in kinds and self.kick_out_flag and self._last_fast_kick_out_bar_t is not None:
            pass
        if (mag >= self.cfg["change_thr"] or (kinds and mag >= 0.25)) and bar[0]["t"] - self.last_change_t > 2 * self.period:
            if not kinds:
                kinds = ["timbre_change"]
            self.last_change_t = bar[0]["t"]
            self.seg_start_bar = self.bar_i - 1
            events.append(dict(type="change", t=bar[0]["t"], kind=kinds[0], kinds=kinds,
                               magnitude=round(max(mag, 0.4), 3), bar=self.bar_count))

    def _flavor_update(self, f):
        """psy / techno / other hint, smoothed over ~16 bars."""
        bpm = self.bpm
        kick = f["n_kick"] >= 1 and f["kick"] > 0
        a = 1.0 / 64
        self.fl["kick4"] += ((1.0 if kick else 0.0) - self.fl["kick4"]) * a
        self.fl["offbass"] += (min(1.0, f["offbass"] / 3.0) - self.fl["offbass"]) * a
        self.fl["acid"] += (f["acid"] - self.fl["acid"]) * a
        k4, ob, ac = self.fl["kick4"], self.fl["offbass"], self.fl["acid"]
        obn = max(0.0, min(1.0, (ob - 0.2) / 0.5))
        psy = ((1.0 if 136 <= bpm <= 152 else 0.3 if 132 <= bpm <= 156 else 0.0) * (0.4 + 0.6 * min(1, k4 / 0.8))
               * (0.5 + 0.5 * obn) * (0.8 + 0.2 * min(1.0, ac * 3)))
        tech = ((1.0 if 120 <= bpm <= 140 else 0.4 if 115 <= bpm <= 150 else 0.0) * min(1, k4 / 0.8)
                * ((1.0 - 0.6 * obn) if bpm > 136 else 1.0))
        if psy >= tech and psy > 0.45:
            self.flavor, self.flavor_conf = "psy", round(min(1.0, psy), 2)
        elif tech > 0.45:
            self.flavor, self.flavor_conf = "techno", round(min(1.0, tech), 2)
        else:
            self.flavor, self.flavor_conf = "other", round(1.0 - max(psy, tech), 2)

    # ======================================================================== descriptors
    _MAJ = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
    _MIN = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
    _KEYS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]

    def _dnorm(self, k, v, lo=None, hi=None):
        """adaptive 0..1 normalisation: running min/max with slow relaxation (~2 min)."""
        st = self.desc_norm.get(k)
        if st is None:
            st = self.desc_norm[k] = [v - 1e-3 if lo is None else lo, v + 1e-3 if hi is None else hi]
        st[0] = min(st[0] + (v - st[0]) * 0.01, v)
        st[1] = max(st[1] + (v - st[1]) * 0.01, v)
        return float(max(0.0, min(1.0, (v - st[0]) / (st[1] - st[0] + 1e-9))))

    def descriptors(self):
        """Slow (~1-2 Hz) music descriptors, smoothed over several bars."""
        fh = list(self.frame_hist)
        if self.silence or len(fh) < 50:
            return dict(silence=True)
        S = np.array([x[7] for x in fh[-400:]])            # (frames, 48) dB spectra, last ~2 s
        from scipy.ndimage import median_filter
        lin = 10 ** (S / 10)
        Hm = median_filter(lin, size=(17, 1))
        Pm = median_filter(lin, size=(1, 7))
        harm = float(Hm.sum() / (Hm.sum() + Pm.sum() + 1e-12))
        # chroma from the 8 s average spectrum -> Krumhansl key/mode
        f = self.freqs
        ok = (f > 55) & (f < 4000)
        pc = np.round(12 * np.log2(f[ok] / 261.63)).astype(int) % 12
        chroma = np.bincount(pc, weights=np.sqrt(self.P_avg[ok]), minlength=12)
        chroma = chroma / (chroma.sum() + 1e-12)
        best = (-2.0, 0, "major")
        cm = []
        for k in range(12):
            a = np.corrcoef(chroma, np.roll(self._MAJ, k))[0, 1]
            b = np.corrcoef(chroma, np.roll(self._MIN, k))[0, 1]
            cm.append((a, b))
            if a > best[0]:
                best = (a, k, "major")
            if b > best[0]:
                best = (b, k, "minor")
        maj = max(c[0] for c in cm)
        mnr = max(c[1] for c in cm)
        mood_conf = float(min(1.0, abs(maj - mnr) * 4))
        bf = list(self.beat_feats)[-32:]
        dur = (bf[-1]["t"] - bf[0]["t"] + 1e-6) if len(bf) > 2 else 1.0
        n_on = sum(b["n_kick"] + b["n_snare"] + b["n_hat"] for b in bf) if bf else 0
        onset_rate = n_on / dur
        full = float(np.mean(S[-50:] > (S[-50:].max(1, keepdims=True) - 30)))
        bpm = self.bpm
        tclass = ("none" if bpm <= 0 else "slow" if bpm < 100 else "mid" if bpm < 122 else
                  "fast" if bpm < 137 else "psy-fast" if bpm < 155 else "very-fast")
        flat = float(np.mean([x[6] for x in fh[-400:]]))
        cent = float(np.mean([x[4] for x in fh[-400:]]))
        return dict(
            energy=round(self.energy_env and self.cur["energy"], 3),
            intensity=round(self._dnorm("int", self.cur["loudness_db"]) * 0.5 + 0.5 * self.cur["energy"], 3),
            brightness=round(self._dnorm("bright", cent), 3),
            roughness=round(self._dnorm("rough", flat), 3),
            density=round(0.6 * self._dnorm("dens", onset_rate) + 0.4 * full, 3),
            melodic=round(self._dnorm("harm", harm), 3), harmonic_ratio=round(harm, 3),
            percussive=round(1.0 - self._dnorm("harm", harm), 3),
            darkness=round(0.6 * (1.0 - self._dnorm("bright", cent)) + 0.4 * (mood_conf if mnr > maj else 0.0), 3),
            organic=round(self._dnorm("harm", harm) * (1.0 - self._dnorm("rough", flat)), 3),
            acid=round(self.cur.get("acid", 0.0), 3),
            mood="major" if maj >= mnr else "minor", mood_conf=round(mood_conf, 2),
            key=self._KEYS[best[1]] + ("" if best[2] == "major" else "m"),
            tempo_class=tclass, bpm=round(bpm, 1), flavor=self.flavor, flavor_conf=self.flavor_conf,
            onset_rate=round(onset_rate, 2), state=self.state, novelty=round(self.novelty, 3))

    # ======================================================================== controls
    def nudge(self, ms):
        if self.t_next is not None:
            self.t_next += ms / 1000.0

    def tap(self, t):
        """t: engine-time of a manual tap (on the beat)."""
        if self.taps and t - self.taps[-1] > 2.0:
            self.taps.clear()
        self.taps.append(t)
        if len(self.taps) >= 4:
            iv = np.diff(np.array(self.taps))
            P = float(np.median(iv))
            if 60.0 / 220 < P < 60.0 / 50:
                self.period = P
                self.bpm = 60.0 / P
                # phase: least squares grid through the taps
                k = np.round((np.array(self.taps) - self.taps[-1]) / P)
                tb = float(np.mean(np.array(self.taps) - k * P))
                n = math.ceil((self.t + self.lead - tb) / P + 1e-6)
                self.t_next = tb + n * P
                self.locked_manual_until = self.t + 20.0
                self.tempo_conf = 1.0

    def scale_tempo(self, f):
        if self.period > 0:
            self.period /= f
            self.bpm = 60.0 / self.period
            self.locked_manual_until = self.t + 15.0
            self._set_tempo(self.bpm, self.t, relock=True)

    def unlock(self):
        self.locked_manual_until = -1e9

    # ======================================================================== frame output
    def phase_at(self, t):
        """Beat phase/count at engine time t (may be in the future)."""
        if self.t_next is None or self.period <= 0:
            return 0.0, max(self.beat_count, 0), 0
        P = self.period
        last = self.t_next - P
        k = math.floor((t - last) / P)
        ph = (t - last) / P - k
        idx = self.next_index - 1 + k
        return ph, idx, (idx - self.downbeat_pos) % self.meter

    def frame(self, t_display):
        """State snapshot; rhythm fields evaluated at t_display (engine clock)."""
        c = self.cur
        ph, idx, bb = self.phase_at(t_display)
        bar_phase = (bb + ph) / self.meter
        bars = self.bar_count
        if bb < ((self.beat_count - self.downbeat_pos) % self.meter if self.beat_count >= 0 else 0):
            pass
        bip = (bars - self.phrase_anchor) if bars >= 0 else 0
        return dict(
            level=c["level"], energy=c["energy"], sub=c["sub"], bass=c["bass"], lowmid=c["lowmid"],
            mid=c["mid"], high=c["high"], centroid=c["centroid"], brightness=c["brightness"],
            loudness_db=c["loudness_db"], flatness=c.get("flatness", 0.0),
            kick=self.flash["kick"], snare=self.flash["snare"], hat=self.flash["hat"],
            bpm=self.bpm, beat_phase=ph, beat_count=idx, bar_beat=bb, bar_phase=bar_phase,
            bar_count=max(bars, 0), bar_in_phrase=bip % 32 if bip >= 0 else 0,
            downbeat=(bb == 0 and ph < 0.25),
            tempo_conf=self.confidence(), downbeat_conf=self.db_conf,
            next_beat=self.t_next, next_beat_index=self.next_index,
            next_downbeat=(None if self.t_next is None else
                           self.t_next + ((self.downbeat_pos - self.next_index) % self.meter) * self.period),
            state=self.state, build=self.build, silence=self.silence,
            drop_eta=self.drop_eta if self.state == "build" else None,
            novelty=self.novelty, acid=self.cur.get("acid", 0.0), flavor=self.flavor, flavor_conf=self.flavor_conf,
        )
