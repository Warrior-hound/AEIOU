"""Neural beat activation (madmom RNNBeatProcessor, online = causal unidirectional LSTMs).

Offline helper for evaluation: computes the causal activation for a whole file at 100 fps
(identical to what streaming produces, up to framing) and returns a lookup function
t -> activation of the latest frame at or before t.
"""
import numpy as np


def activation(x, sr):
    from madmom.audio.signal import Signal
    from madmom.features.beats import RNNBeatProcessor
    from scipy.signal import resample_poly
    if sr != 44100:
        from math import gcd
        g = gcd(44100, sr)
        x = resample_poly(x, 44100 // g, sr // g).astype(np.float32)
    act = RNNBeatProcessor(online=True)(Signal(x, sample_rate=44100, num_channels=1))
    return np.asarray(act, dtype=np.float32)


def lookup(act, fps=100.0, delay=0.0):
    def f(t):
        i = int(np.floor((t - delay) * fps))
        if i < 0:
            return 0.0
        if i >= len(act):
            return None
        return float(act[i])
    return f
