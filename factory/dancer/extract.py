"""Turn a dance clip into a NEON DANCER outline animation (motion reference only).

Keeps ONLY the outer silhouette edge of the moving figure: no image, no face, no inner details. Frames are read in memory and
never written to disk. Output: assets/dancers/<name>.json = {fps, frames: [[x0, y0, x1, y1, ...], ...]} with N points per frame,
in figure units (height ~1.8, feet near y=-0.9), each outline starting at its top point and running the same direction so frames
interpolate smoothly.

    ai\\.venv\\Scripts\\python factory\\dancer\\extract.py dance.mp4 dance1
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
import torch
from torchvision.models.segmentation import deeplabv3_mobilenet_v3_large, DeepLabV3_MobileNet_V3_Large_Weights

N = 200                      # outline points per frame
PERSON = 15                  # VOC class index for "person"
ROOT = Path(__file__).resolve().parents[2]


def resample(c, n):
    """Resample a closed contour (k,2) to n points evenly spaced by arc length."""
    c = np.vstack([c, c[:1]]).astype(np.float64)
    seg = np.linalg.norm(np.diff(c, axis=0), axis=1)
    s = np.concatenate([[0], np.cumsum(seg)])
    t = np.linspace(0, s[-1], n, endpoint=False)
    return np.stack([np.interp(t, s, c[:, 0]), np.interp(t, s, c[:, 1])], 1)


def main(src, name):
    dev = "cuda" if torch.cuda.is_available() else "cpu"
    w = DeepLabV3_MobileNet_V3_Large_Weights.DEFAULT
    model = deeplabv3_mobilenet_v3_large(weights=w).to(dev).eval()
    tf = w.transforms()
    cap = cv2.VideoCapture(str(src))
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    prob_ema, outlines = None, []
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        rgb = torch.from_numpy(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)).permute(2, 0, 1)
        with torch.no_grad():
            out = model(tf(rgb).unsqueeze(0).to(dev))["out"][0]
        p = torch.softmax(out, 0)[PERSON].cpu().numpy()
        p = cv2.resize(p, (frame.shape[1], frame.shape[0]), interpolation=cv2.INTER_LINEAR)
        prob_ema = p if prob_ema is None else .55 * p + .45 * prob_ema          # temporal smoothing: no jitter
        m = (prob_ema > .5).astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
        cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)   # OUTER edge only
        if not cs:
            outlines.append(outlines[-1] if outlines else None)
            continue
        c = max(cs, key=cv2.contourArea)[:, 0, :].astype(np.float64)
        c = cv2.GaussianBlur(c.reshape(-1, 1, 2), (1, 9), 0).reshape(-1, 2)       # smooth the line itself
        r = resample(c, N)
        area = .5 * np.sum(r[:, 0] * np.roll(r[:, 1], -1) - np.roll(r[:, 0], -1) * r[:, 1])
        if area < 0:
            r = r[::-1]                                                          # same winding every frame
        top = int(np.argmin(r[:, 1]))
        outlines.append(np.roll(r, -top, axis=0))                                # start at the head every frame
    cap.release()
    outlines = [o for o in outlines if o is not None]
    if not outlines:
        sys.exit("no figure found")
    allp = np.vstack(outlines)
    x0, x1 = allp[:, 0].min(), allp[:, 0].max()
    y0, y1 = allp[:, 1].min(), allp[:, 1].max()
    sc = 1.8 / max(y1 - y0, 1e-6)
    cx = (x0 + x1) / 2
    frames = []
    for o in outlines:
        x = (o[:, 0] - cx) * sc
        y = -(o[:, 1] - y0) * sc + .9                                           # image y down -> up, head at +0.9
        frames.append([round(float(v), 4) for v in np.stack([x, y], 1).ravel()])
    dst = ROOT / "assets" / "dancers" / f"{name}.json"
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(json.dumps({"fps": fps, "points": N, "frames": frames}))
    print(f"{len(frames)} frames, {N} points each -> {dst}  (figure width {(x1 - x0) * sc:.2f})")


if __name__ == "__main__":
    main(Path(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else "dancer")
