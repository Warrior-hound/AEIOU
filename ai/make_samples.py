"""Render every style in prompts.yaml on realistic test inputs at 3 dominance levels.

    python make_samples.py                       # inputs: neon (primary), crowd, dark
    python make_samples.py --inputs neon --levels 0.2 0.55 0.9
    python make_samples.py --input-image my.jpg  # your own frame (e.g. a visualizer screenshot)

Output: samples/<input>/<nn>_<style>_d<level>.jpg and samples/contact_<input>.jpg
(each row: input | low | mid | high dominance, two styles per row).
"""
import argparse
import os
import time

HERE = os.path.dirname(os.path.abspath(__file__))
os.environ.setdefault("HF_HOME", os.path.join(HERE, "models"))
os.environ.setdefault("HF_HUB_OFFLINE", "1")

import cv2
import numpy as np

from engine.core import Params
from engine.pipeline import TurboPipeline
from engine.styles import StyleBook
from engine.testinputs import CrowdFrame, DarkFrame, NeonFrames


def label(img, text, scale=0.5):
    img = img.copy()
    for col, th in (((0, 0, 0), 3), ((255, 255, 255), 1)):
        cv2.putText(img, text, (6, img.shape[0] - 8), cv2.FONT_HERSHEY_SIMPLEX, scale, col, th, cv2.LINE_AA)
    return img


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--inputs", nargs="+", default=["neon", "crowd", "dark"])
    ap.add_argument("--input-image", default=None)
    ap.add_argument("--levels", nargs="+", type=float, default=[0.2, 0.55, 0.9])
    ap.add_argument("--size", type=int, default=512)
    ap.add_argument("--tile", type=int, default=192)
    ap.add_argument("--model", default="stabilityai/sd-turbo")
    a = ap.parse_args()
    book = StyleBook(os.path.join(HERE, "prompts.yaml"))
    pipe = TurboPipeline(a.model, size=a.size)
    P = Params()
    size = (a.size, a.size)
    neon = NeonFrames(size)

    def inputs_for(kind, i):
        if kind == "neon":       # rotate through tunnel / grid / wireframe scenes and palettes
            return neon.frame_at(1.0 + 8.0 * (i % 4) + 0.3 * i, scene=i % 3)
        if kind == "crowd":
            return CrowdFrame(size).frame_at(1.0 + i * 0.4)
        if kind == "dark":
            return DarkFrame(size).frame_at(i * 0.5)
        img = cv2.cvtColor(cv2.imread(kind), cv2.COLOR_BGR2RGB)
        return cv2.resize(img, size)

    kinds = [a.input_image] if a.input_image else a.inputs
    timings = []
    for kind in kinds:
        tag = "custom" if kind == a.input_image else kind
        out_dir = os.path.join(HERE, "samples", tag)
        os.makedirs(out_dir, exist_ok=True)
        rows = []
        for i, s in enumerate(book.styles):
            src = inputs_for(kind, i)
            prompt, neg = book.prompt_of(s)
            pipe.set_prompt(prompt, neg)
            pipe.set_palette(s.get("palette"))
            tiles = [label(cv2.resize(src, (a.tile, a.tile)), "input")]
            for d in a.levels:
                strength = P.strength_lo + (P.strength_hi - P.strength_lo) * d + float(s.get("strength", 0) or 0)
                pipe.set_grade(pre=d, post=P.post_grade * d, desat=P.desat * d, black=P.black)
                t = time.perf_counter()
                out = pipe.generate(src, strength=strength, steps=1, seed=42 + i)
                timings.append(time.perf_counter() - t)
                name = f"{i + 1:02d}_{s['name'].replace(' ', '_')}_d{d:.2f}.jpg"
                cv2.imwrite(os.path.join(out_dir, name), cv2.cvtColor(out, cv2.COLOR_RGB2BGR),
                            [cv2.IMWRITE_JPEG_QUALITY, 90])
                tiles.append(label(cv2.resize(out, (a.tile, a.tile), interpolation=cv2.INTER_AREA),
                                   f"{s['name'][:18]} d={d:.2f}", 0.4))
            rows.append(np.hstack(tiles))
            print(f"[{tag}] {s['name']}")
        if len(rows) % 2:
            rows.append(np.zeros_like(rows[0]))
        half = len(rows) // 2
        sep = np.full((rows[0].shape[0] * half, 8, 3), 40, np.uint8)
        sheet = np.hstack([np.vstack(rows[:half]), sep, np.vstack(rows[half:])])
        path = os.path.join(HERE, "samples", f"contact_{tag}.jpg")
        cv2.imwrite(path, cv2.cvtColor(sheet, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 88])
        print("saved", path)
    tm = np.array(timings[5:]) * 1000
    print(f"generate() incl. grading: median {np.median(tm):.1f} ms (eager, no compile)")


if __name__ == "__main__":
    main()
