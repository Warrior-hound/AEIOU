"""Shared helpers for the offline evaluation tools."""
import os
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
TESTDATA = os.path.join(ROOT, "testdata")


def lowprio(threads=2):
    os.environ.setdefault("OMP_NUM_THREADS", str(threads))
    os.environ.setdefault("MKL_NUM_THREADS", str(threads))
    try:
        import psutil
        psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
    except Exception:
        pass


def run_engine(stereo, sr, block=480, model=None):
    """Run the VoiceEngine offline on a stereo array; returns the per-hop frames."""
    from voice.engine import VoiceEngine
    eng = VoiceEngine(sr, presence_model=model)
    out = []
    for i in range(0, len(stereo), block):
        out.extend(eng.push(stereo[i:i + block]))
    return out, eng


def to_stereo(x):
    x = np.asarray(x, np.float32)
    return np.stack([x, x], 1) if x.ndim == 1 else x
