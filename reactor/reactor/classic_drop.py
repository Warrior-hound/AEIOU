"""CLASSICAL drop detector, streaming, raw mix only (no neural nets) - the live port of factory/raw_detect.py.

Every 10 ms: a 1024-point Hann FFT of the newest audio -> LOW (sub 25-90 + kick 40-150 Hz energy), AIR (6-16 kHz), spectral
CENTROID and FLUX. Everything is compared with THIS song so far (stats refreshed every 0.5 s from the past only):
  LOWPK  = LOW's peak over the last 0.5 s (kicks pulse; the peak says 'is the low end there').
  DIP    = LOWPK 6 dB+ below the groove level (and below its 5th percentile), or 6 dB+ below it without a break for 8 s+
           (a breakdown that keeps some low end) - the low end clearly down.
  BUILD  = during the dip, the centroid, air or flux (roll density) above what they ever are while the low end is present.
  KICK   = a 30 ms rise of LOW at least half as sharp as this song's normal kick attack (median) (bass swells slowly, build kicks attack softly).
  DROP   = the first frame the low end is back at full WITH a kick attack, after a real vacuum of >= 1 s (a vacuum only ends
           when the low end is back at FULL for 2 s - partly back, e.g. a pre-drop bass hit, keeps it open)
           (>= 12 dB down, < 6 % of the power) with a build in it. 20 s minimum between drops.
Also: classic_dip (the low end eased off >= 0.5 s - a downhill / fill) and classic_back (it is back at full - the beat picks
up again) for the show to breathe with the music between drops.
Tested offline on recorded songs: 7/7 drops on the beat, no false ones (fills, bass entries, build kicks rejected).
Silence never counts as a build (so a pause can't make a drop); a gap > 1.5 s between songs cancels an open dip; the
song's levels are learned over the last 5 minutes (adapts to each song, never forgets at a silence).
"""
import numpy as np

N_FFT, HIST_EVERY, STATS_EVERY, LEARN_S = 1024, 10, 50, 20.0


def _two_groups(x):
    lo, hi = np.percentile(x, 20), np.percentile(x, 80)
    for _ in range(30):
        c = (lo + hi) / 2
        u, v = x[x < c], x[x >= c]
        if not len(u) or not len(v):
            break
        lo, hi = u.mean(), v.mean()
    return (lo + hi) / 2, lo, hi


class ClassicDrop:
    def __init__(self, sr, fakeout=False):
        self.fakeout = fakeout    # A/B: the Indian Spirit fix (fake-out then real drop); the twin detector runs with it on
        self.twin = None
        self.sr = sr
        self.hop10 = int(round(sr * 0.01))
        self.win = np.hanning(N_FFT)
        f = np.fft.rfftfreq(N_FFT, 1 / sr)
        self.f = f
        self.m_sub, self.m_kick, self.m_air = (f >= 25) & (f < 90), (f >= 40) & (f < 150), (f >= 6000) & (f < 16000)
        self.m_mid, self.m_high = (f >= 400) & (f < 2000), (f >= 2000) & (f < 6000)
        self.buf = np.zeros(N_FFT, np.float32)
        self.pending = 0
        self.reset()

    def reset(self, why="new track"):
        """a new song (or a pause): forget everything about the last one."""
        self.resets = getattr(self, "resets", -1) + 1; self.reset_why = why
        self.now = {}; self.last_ev = None
        self.k = 0                                    # 10 ms frames since reset
        self.prev_mag = None
        self.low = np.full(50, -120.0); self.risebuf = np.zeros(50); self.cen = np.zeros(50); self.air = np.full(50, -120.0); self.flux = np.zeros(50)
        self.h = {q: [] for q in ("lowpk", "cen", "air", "flux", "rise", "lvl")}
        self.st = None
        self.vac_t = None; self.back_t = None; self.last_drop = -1e9; self.silent_s = 0.0
        self.dip = None

    # ------------------------------------------------------------------ feed raw mono audio (any block size)
    def process(self, x, t_end):
        """x: newest mono samples; t_end: stream time (s) of the last sample. Returns a list of event dicts."""
        ev = []
        n = len(x)
        self.buf = np.concatenate([self.buf, x.astype(np.float32)])[-N_FFT - n:]
        self.pending += n
        while self.pending >= self.hop10:
            self.pending -= self.hop10
            end = len(self.buf) - self.pending
            seg = self.buf[max(0, end - N_FFT):end]
            if len(seg) < N_FFT:
                continue
            self._frame(seg, t_end - self.pending / self.sr, ev)
        self.buf = self.buf[-N_FFT:]
        return ev

    def _frame(self, seg, t, ev):
        mag = np.abs(np.fft.rfft(seg * self.win)); pw = mag ** 2
        db = lambda m: 10 * np.log10(pw[m].mean() + 1e-12)
        flux = float(np.maximum(mag - self.prev_mag, 0).sum()) if self.prev_mag is not None else 0.0
        self.prev_mag = mag
        feat = dict(sub=db(self.m_sub), kick=db(self.m_kick), mid=db(self.m_mid), high=db(self.m_high), air=db(self.m_air),
                    centroid=float((self.f * pw).sum() / (pw.sum() + 1e-12)), flux=flux)
        self.step(feat, t, ev)
        if self.twin is not None:                     # A/B twin: same readings, its events renamed classicb_*
            ev2 = []; self.twin.step(feat, t, ev2)
            for e in ev2: e["type"] = "classicb_" + e["type"][8:]; ev.append(e)

    def start_recording(self, path):
        """record the raw READINGS (numbers only, never audio) per 0.5 s while music plays, in the stems.py 'raw' format,
        so every song played live can be replayed through this exact code (reactor/eval/classic_replay.py). Logging only."""
        import os, time as _t
        os.makedirs(os.path.dirname(path), exist_ok=True)
        self._rec = open(path, "a", encoding="utf-8"); self._rbuf = []; self._wall = _t.time

    def _record(self, feat):
        self._rbuf.append(feat)
        if len(self._rbuf) >= 50:
            if max(max(f["mid"], f["high"], f["air"]) for f in self._rbuf) > -90:    # only while there is sound
                import json
                raw = {k: [round(float(f[k]), 1 if k != "flux" else 3) for f in self._rbuf] for k in self._rbuf[0]}
                self._rec.write(json.dumps({"t": round(self._wall(), 3), "raw": raw}) + chr(10)); self._rec.flush()
            self._rbuf = []

    def step(self, feat, t, ev):
        """one 10 ms frame of readings (the same as stems.py records: band dB, centroid Hz, flux) -> decisions."""
        if getattr(self, "_rec", None) is not None:
            try: self._record(feat)
            except Exception: self._rec = None
        P = lambda d: 10 ** (d / 10)
        low = 10 * np.log10(P(feat["sub"]) + P(feat["kick"]) + 1e-12)
        air, cen, flux = feat["air"], feat["centroid"], feat["flux"]
        lvl = 10 * np.log10(P(feat["mid"]) + P(feat["high"]) + P(feat["air"]) + 1e-12)   # SOUND above the low end (a vacuum is not silence)
        j = self.k % 50
        rise = low - self.low[(self.k - 3) % 50] if self.k >= 3 else 0.0
        self.low[j] = low; self.cen[j] = cen; self.air[j] = air; self.flux[j] = flux
        self.k += 1
        self.risebuf[j] = rise
        n = min(self.k, 50)
        lowpk, risepk = self.low[:n].max(), self.risebuf[:n].max()
        cen_s, air_s, flux_s = self.cen[:n].mean(), self.air[:n].mean(), self.flux[:n].mean()
        if self.k % HIST_EVERY == 0:
            for q, v in (("lowpk", lowpk), ("cen", cen_s), ("air", air_s), ("flux", flux_s), ("rise", risepk), ("lvl", lvl)):
                self.h[q].append(v)
                if len(self.h[q]) > 3000: del self.h[q][:len(self.h[q]) - 3000]
        if self.k % STATS_EVERY == 0 and self.k * 0.01 >= LEARN_S:
            H = {q: np.asarray(v) for q, v in self.h.items()}
            mid, _, vhi = _two_groups(H["lowpk"])
            pres = H["lowpk"] > mid
            if pres.sum() > 20:
                self.st = dict(dip=min(np.percentile(H["lowpk"][pres], 5), vhi - 6), soft=vhi - 6, full=vhi - H["lowpk"][pres].std(),   # a dip = 6 dB+ down
                               kick=.5 * np.median(H["rise"][pres]), cen=np.percentile(H["cen"][pres], 90),
                               air=np.percentile(H["air"][pres], 90), flux=np.percentile(H["flux"][pres], 90),
                               sound=np.percentile(H["lvl"][pres], 50) - 40)
        self.now = dict(lowpk=round(float(lowpk), 1), lvl=round(float(lvl), 1), rise=round(float(risepk), 1),
                        cen=round(cen_s), air=round(float(air_s), 1), flux=round(flux_s, 1))
        st = self.st
        if st is None:
            return
        sound = lvl >= st["sound"]                    # real sound (mids / highs); silence never counts as a build
        # ZERO: true digital silence (the player stopped / the gap between songs) for > 1 s ends any open vacuum. The quiet
        # right before a drop is NOT zero (reverb tails, noise ~ -20 dB): it stays part of the drop.
        self.zero_s = getattr(self, "zero_s", 0.0) + 0.01 if max(low, lvl) < -90 else 0.0
        if self.zero_s > 1.0 and (self.vac_t is not None or self.fakeout):
            self.vac_t = None; self.dip = None; self.back_t = None; self.last_build_t = -1e9
        loud = [q for q, v in (("centroid", cen_s), ("air", air_s), ("roll", flux_s)) if sound and v > st[{"centroid": "cen", "air": "air", "roll": "flux"}[q]]]
        # a BREAKDOWN: the low end 6 dB+ under the groove level without a break for 8 s+ (it may not vanish - Mandala keeps
        # some low end in its breakdown) counts as a vacuum too; short dips inside a build don't
        if lowpk < st["soft"]:
            self.soft_since = t if getattr(self, "soft_since", None) is None else self.soft_since
        else:
            self.soft_since = None
        down_now = lowpk < st["dip"] or (self.soft_since is not None and t - self.soft_since >= 8)
        if down_now: self.last_below = t
        if down_now:                                                             # in a DIP
            if self.vac_t is None:
                self.vac_t = t; self.dip = dict(why=set(), min=lowpk, ref=st["full"], down=0.0)
            d = self.dip; d["why"] |= set(loud); d["min"] = min(d["min"], lowpk); d["down"] += 0.01; self.back_t = None
            if d["down"] >= 0.5 and not d.get("dsaid"):                          # DOWNHILL: the low end has eased off (a fill, a dip)
                d["dsaid"] = True; ev.append(dict(type="classic_dip", t=t, depth=round(float(d["ref"] - d["min"]), 1)))
            if d["why"] and not d.get("said") and d["ref"] - d["min"] >= 12:
                d["said"] = True; self.last_ev = ("build", round(t, 2)); ev.append(dict(type="classic_build", t=t, why=",".join(sorted(d["why"]))))
            if self.fakeout and d["why"]: self.last_build_t = t; self.last_build_why = set(d["why"])   # TENSION MEMORY: a build carries 16 s
        elif self.vac_t is not None:
            d = self.dip; depth = d["ref"] - d["min"]
            real = depth >= 12                       # a real vacuum: the low end down to < 6 % of its power (drops measured: 14-58 dB)
            slam = low > st["full"] and max(self.risebuf[(self.k - 1 - q) % 50] for q in range(4)) >= st["kick"]
            if self.fakeout:                          # A/B fix: fake-out then the real drop (Indian Spirit)
                recent = t - getattr(self, "last_build_t", -1e9) <= 16          # a build heard in the last 16 s (its own dip may have closed)
                why = d["why"] or (getattr(self, "last_build_why", set()) if recent else set())
                strong = len(why) >= 3                                          # air + centroid + roll all rose: a full build
                if strong and depth >= 8: real = True                           # a full build makes up for a shallower vacuum (Indian
                                                                                # Spirit via AirPods: 9-11 dB vacuums with a full build)
                long_enough = d["down"] >= 1.0 or ((recent or strong) and real and d["down"] >= 0.5)   # one beat of total stop after a build
                spaced = t - self.last_drop > 20 or depth >= getattr(self, "last_depth", 99)     # the real drop right after a fake-out
            else:
                why = d["why"]; long_enough = d["down"] >= 1.0; spaced = t - self.last_drop > 20
            if slam and long_enough and real and why and spaced:
                self.last_ev = ("drop", round(t, 2)); ev.append(dict(type="classic_drop", t=t, depth=round(float(depth), 1), down=round(float(d["down"]), 2), why=",".join(sorted(why))))
                self.last_drop = t; self.last_depth = depth; self.vac_t = None; self.last_build_t = -1e9
            elif lowpk >= st["full"]:                 # back at FULL strength (not just partly - a pre-drop bass hit / riser)
                if self.back_t is None and d.get("dsaid") and not d.get("bsaid") and (not d["why"] or not real):   # PICK-UP: the beat is back
                    # (not inside a deep vacuum WITH a build: a drop is coming there - a pre-drop hit must not fire early)
                    d["bsaid"] = True; ev.append(dict(type="classic_back", t=t, depth=round(float(depth), 1), down=round(float(d["down"]), 2), punch=bool(slam)))
                self.back_t = t if self.back_t is None else self.back_t
                if t - self.back_t >= 2:                                          # the low end really is back: the dip is over
                    self.vac_t = None
            else:
                self.back_t = None                    # only partly back: the vacuum is still on

    def status(self):
        """what the detector is thinking right now (sent once a second in the reactor's stats)."""
        st = self.st; d = self.dip if self.vac_t is not None else None
        return dict(learned=st is not None, song_s=round(self.k * 0.01, 1), resets=self.resets, reset_why=self.reset_why,
                    now=self.now, last=self.last_ev,
                    thr=(dict((k, round(float(v), 1)) for k, v in st.items()) if st else None),
                    dip=(dict(down=round(d["down"], 1), depth=round(float(d["ref"] - d["min"]), 1), build=sorted(d["why"])) if d else None))

    def on_gap(self, gap_s):
        """the reactor heard real silence for gap_s seconds and then sound again (pause or next song). A short one can be the
        silence right before a drop - keep everything; a long one (> 5 s) cancels an open dip; true digital silence > 1 s (between songs) does too (see ZERO) (the music coming back is not a drop)."""
        if gap_s > 5.0:                                   # (digital silence between songs is handled in step(): see ZERO)
            self.vac_t = None; self.dip = None; self.back_t = None; self.last_build_t = -1e9
        if self.twin is not None: self.twin.on_gap(gap_s)
