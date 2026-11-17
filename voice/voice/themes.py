"""Words -> theme vector with bar-based decay.

Two kinds of evidence, both from CONFIDENT committed ASR words only:
  * keyword hits: a content word (or its simple stem) is in a theme's keyword list;
  * semantic hits: a sentence-transformer (all-MiniLM-L6-v2, CPU, ~5 ms per call) embeds each
    content word and the committed phrase; cosine similarity to the theme's keyword/description
    embeddings above a threshold adds a weaker hit.
Scores decay exponentially with an e-folding time of `decay_bars` bars (tempo from --bpm, or set
live with set_bpm), so a theme fades over ~16-32 bars unless it is reinforced.
No words are stored beyond the last call or emitted; only theme names and scores leave this class.
"""
from __future__ import annotations

import math
import os
import re
import threading
import time

import numpy as np
import yaml

STOP = set("""a an the and or but if then so of to in on at by for with from up down out over under again
i me my we our you your he him his she her it its they them their this that these those is am are was were be
been being have has had do does did not no yes oh ah ooh yeah hey la na da just all any some more most very can
will would should could may might must shall let lets go going gonna wanna got get gets make made like know feel
see say said come came want need take give one two three now here there when where what who how why ever never
always still only also too into onto through about around away back off tonight today tomorrow""".split())


def stems(w):
    """Candidate base forms of a sung word (matched against the exact keyword list)."""
    out = {w}
    for suf in ("ing", "ed", "es", "s", "er"):
        if w.endswith(suf) and len(w) - len(suf) >= 3:
            b = w[: -len(suf)]
            out.add(b)
            out.add(b + "e")                      # burned->burn, shining->shine
            if len(b) > 3 and b[-1] == b[-2]:
                out.add(b[:-1])                   # running->run
    if w.endswith("in") and len(w) > 4:          # burnin' -> burning
        out.add(w + "g")
    return out


class ThemeEngine:
    def __init__(self, path, log=print, bpm=140.0, embed=True, device="cpu"):
        cfg = yaml.safe_load(open(path, encoding="utf8"))
        st = cfg.get("settings", {}) or {}
        self.decay_bars = float(st.get("decay_bars", 12))
        self.kw_strength = float(st.get("keyword_strength", 0.55))
        self.sem_min = float(st.get("semantic_min_sim", 0.50))
        self.phrase_min = float(st.get("phrase_min_sim", 0.42))
        self.sem_strength = float(st.get("semantic_strength", 0.35))
        self.min_prob = float(st.get("min_word_prob", 0.5))
        self.themes = cfg["themes"]
        self.names = list(self.themes.keys())
        self.hints = {k: v.get("hint", "") for k, v in self.themes.items()}
        self.kw = {}
        for i, (k, v) in enumerate(self.themes.items()):
            for w in v.get("keywords", []):
                self.kw.setdefault(w.lower(), set()).add(i)
        self.scores = np.zeros(len(self.names))
        self.bpm = bpm
        self.t_last = time.perf_counter()
        self.lock = threading.Lock()
        self.last_hits = []
        self.hit_log = []        # (time, theme index, strength, kind) - no words
        self.conf = 0.0
        self.log = log
        self.model = None
        self.cache = {}
        self.err = None
        if embed:
            try:
                t0 = time.perf_counter()
                import torch
                torch.set_num_threads(2)
                from sentence_transformers import SentenceTransformer
                self.model = SentenceTransformer("sentence-transformers/all-MiniLM-L6-v2", device=device)
                self.kw_emb = []
                for k, v in self.themes.items():
                    texts = [v.get("description", k)] + list(v.get("keywords", []))
                    e = self.model.encode(texts, normalize_embeddings=True)
                    self.kw_emb.append(e)
                self.desc_emb = np.stack([e[0] for e in self.kw_emb])
                log(f"[themes] embedding model ready in {(time.perf_counter() - t0) * 1000:.0f} ms ({len(self.names)} themes)")
            except Exception as e:
                self.err = f"{type(e).__name__}: {e}"
                self.model = None
                log("[themes] embeddings unavailable, keyword matching only:", self.err)

    # -------------------------------------------------------------- scoring
    def set_bpm(self, bpm):
        if bpm and 60 <= bpm <= 220:
            self.bpm = float(bpm)

    def _decay(self, now=None):
        now = now or time.perf_counter()
        dt = now - self.t_last
        self.t_last = now
        tau = self.decay_bars * 4 * 60.0 / self.bpm
        self.scores *= math.exp(-dt / tau)
        self.conf *= math.exp(-dt / tau)

    def _embed(self, text):
        e = self.cache.get(text)
        if e is None:
            e = self.model.encode([text], normalize_embeddings=True)[0]
            if len(self.cache) > 5000:
                self.cache.clear()
            self.cache[text] = e
        return e

    def analyse(self, words):
        """words: [(word, prob, ...)] -> list of (theme index, strength, kind)."""
        hits = []
        content = []
        for item in words:
            w, p = item[0], item[1]
            n = re.sub(r"[^a-z']", "", w.lower()).strip("'")
            if p < self.min_prob or len(n) < 3 or n in STOP:
                continue
            content.append((n, p))
            ks = set()
            for s in stems(n):
                ks |= self.kw.get(s, set())
            for i in ks:
                hits.append((i, self.kw_strength * p, "kw"))
            if not ks and self.model is not None:
                e = self._embed(n)
                sims = np.array([float(np.max(E @ e)) for E in self.kw_emb])
                i = int(np.argmax(sims))
                if sims[i] >= self.sem_min:
                    s = min(1.0, (sims[i] - self.sem_min) / 0.25 + 0.3)
                    hits.append((i, self.sem_strength * s * p, "sem"))
        if self.model is not None and len(content) >= 3:
            phrase = " ".join(n for n, _ in content)
            e = self._embed(phrase)
            sims = self.desc_emb @ e
            i = int(np.argmax(sims))
            if sims[i] >= self.phrase_min and (sims[i] - np.partition(sims, -2)[-2]) > 0.04:
                hits.append((i, self.sem_strength * 0.8, "phrase"))
        return hits

    def add_words(self, words, info=None):
        if not words:
            return []
        hits = self.analyse(words)
        with self.lock:
            self._decay()
            for i, s, kind in hits:
                self.scores[i] = 1.0 - (1.0 - self.scores[i]) * (1.0 - min(0.95, s))
                self.hit_log.append((time.perf_counter(), i, s, kind))
            if hits:
                mp = float(np.mean([w[1] for w in words]))
                self.conf = 1.0 - (1.0 - self.conf) * (1.0 - 0.5 * mp)
        self.hit_log = self.hit_log[-200:]
        self.last_hits = sorted({self.names[i] for i, _, _ in hits})
        return hits

    def theme_msg(self):
        with self.lock:
            self._decay()
            sc = self.scores.copy()
            conf = self.conf
        order = np.argsort(-sc)
        top = [self.names[i] for i in order[:3] if sc[i] >= 0.15]
        now = time.perf_counter()
        recent = sorted({self.names[i] for t, i, s, k in self.hit_log if now - t < 1.05})
        return dict(type="theme", ts=round(now, 3), scores={n: round(float(s), 3) for n, s in zip(self.names, sc)},
                    top=top, confidence=round(float(conf), 3), hits=recent, decay_bars=self.decay_bars,
                    bpm=self.bpm)
