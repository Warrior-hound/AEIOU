"""Benchmark faster-whisper models: load VRAM, inference time for 4 s / 8 s windows (greedy,
word timestamps), on the TTS test lines.  Usage: python tools/bench_asr.py model[:compute] ..."""
import os
import subprocess
import sys
import time

import numpy as np
import soundfile as sf

from common import TESTDATA, lowprio
lowprio()


def vram():
    o = subprocess.run(["nvidia-smi", "--query-gpu=memory.used,utilization.gpu", "--format=csv,noheader,nounits"],
                       capture_output=True, text=True).stdout.strip().split(",")
    return int(o[0]), int(o[1])


def main():
    import torch
    os.add_dll_directory(os.path.join(os.path.dirname(torch.__file__), "lib"))
    from faster_whisper import WhisperModel
    x, sr = sf.read(os.path.join(TESTDATA, "tts", "theme_00_m.wav"), dtype="float32")
    x8 = np.concatenate([x, x, x])[: 8 * sr]
    x4 = x8[: 4 * sr]
    for spec in sys.argv[1:]:
        name, _, ct = spec.partition(":")
        ct = ct or "int8_float16"
        v0, _ = vram()
        t0 = time.perf_counter()
        m = WhisperModel(name, device="cuda", compute_type=ct, cpu_threads=2, num_workers=1)
        list(m.transcribe(x4, language="en", beam_size=1)[0])
        load = time.perf_counter() - t0
        v1, _ = vram()
        res = {}
        for lab, a in (("4s", x4), ("8s", x8)):
            ts = []
            for _ in range(5):
                t = time.perf_counter()
                segs, _ = m.transcribe(a, language="en", beam_size=1, word_timestamps=True,
                                       condition_on_previous_text=False)
                txt = " ".join(s.text for s in segs)
                ts.append((time.perf_counter() - t) * 1000)
            res[lab] = (np.median(ts), np.max(ts))
        v2, util = vram()
        print(f"{name:22s} {ct:13s} load {load:5.1f}s  vram +{v1 - v0} MB (peak +{v2 - v0})  "
              f"4s: {res['4s'][0]:.0f} ms (max {res['4s'][1]:.0f})  8s: {res['8s'][0]:.0f} ms (max {res['8s'][1]:.0f})  "
              f"gpu_util_now {util}%  | {txt[:50]}")
        del m
        import gc
        gc.collect()


if __name__ == "__main__":
    main()
