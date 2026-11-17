"""Benchmark img2img configs: python bench.py [--compile] [--size 512] [--frames 40]"""
import argparse
import os
import time

os.environ.setdefault("TORCHINDUCTOR_CACHE_DIR", os.path.join(os.path.dirname(os.path.abspath(__file__)), "models", "inductor_cache"))
os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("HF_HOME", os.path.join(os.path.dirname(os.path.abspath(__file__)), "models"))

import numpy as np
import torch

from engine.pipeline import TurboPipeline


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default="stabilityai/sd-turbo")
    ap.add_argument("--size", type=int, default=512)
    ap.add_argument("--frames", type=int, default=40)
    ap.add_argument("--vae", default="taesd", choices=["taesd", "full"])
    ap.add_argument("--compile", nargs="?", const="max-autotune-no-cudagraphs", default=False)
    ap.add_argument("--steps", type=int, default=1)
    ap.add_argument("--strength", type=float, default=0.7)
    ap.add_argument("--cfg", type=float, default=0.0)
    a = ap.parse_args()
    p = TurboPipeline(a.model, size=a.size, vae=a.vae, compile=a.compile, cfg=a.cfg)
    p.set_prompt("liquid chrome sculpture, neon reflections", "blurry")
    img = (np.random.rand(a.size, a.size, 3) * 255).astype(np.uint8)
    tw = time.perf_counter()
    for _ in range(5):
        p.generate(img, strength=a.strength, steps=a.steps, seed=1)
    print(f"warmup/compile took {time.perf_counter()-tw:.0f}s")
    torch.cuda.synchronize()
    t = time.perf_counter()
    for i in range(a.frames):
        p.generate(img, strength=a.strength, steps=a.steps, seed=i)
    torch.cuda.synchronize()
    dt = time.perf_counter() - t
    print(f"RESULT model={a.model} size={a.size} vae={a.vae} compile={a.compile} cfg={a.cfg} steps={a.steps} "
          f"strength={a.strength}: {a.frames/dt:.1f} fps ({dt/a.frames*1000:.1f} ms/frame), "
          f"peak VRAM {torch.cuda.max_memory_allocated()/2**30:.2f} GB")


if __name__ == "__main__":
    main()
