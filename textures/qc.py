"""Automatic quality metrics for generated textures + contact sheets.

Metrics (computed on a 1024px-long-side copy so they are resolution independent):
  sharp     : variance of Laplacian of luminance (focus / mush measure)
  hf        : mean gradient magnitude in the brightest 30% of pixels (detail where it matters)
  contrast  : 2nd..98th percentile luminance spread (0..255)
  dark      : fraction of pixels with luminance < 40 (projector "black = off")
  sat       : mean HSV saturation of pixels brighter than 40
  ocr       : rapidocr detections with confidence (text / glyph detector)
  seam      : for tileables, edge discontinuity across the wrap vs. interior baseline (ratio)
"""
import os, json, math
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFont

_OCR = None


def _ocr():
    global _OCR
    if _OCR is None:
        from rapidocr_onnxruntime import RapidOCR
        _OCR = RapidOCR()
    return _OCR


def _small(img, long=1024):
    w, h = img.size
    s = long / max(w, h)
    return img.convert("RGB").resize((round(w * s), round(h * s)), Image.LANCZOS)


def seam_ratio(img):
    """Discontinuity across the wrap-around edges relative to typical
    neighbouring-row/col differences. ~1.0 = seamless, >1.6 = visible seam."""
    a = np.asarray(img.convert("RGB")).astype(np.float32)
    def d(x, y):
        return np.abs(x - y).mean()
    wrap_v = d(a[0], a[-1])
    wrap_h = d(a[:, 0], a[:, -1])
    inner_v = np.mean([d(a[i], a[i + 1]) for i in range(0, a.shape[0] - 1, max(1, a.shape[0] // 64))])
    inner_h = np.mean([d(a[:, i], a[:, i + 1]) for i in range(0, a.shape[1] - 1, max(1, a.shape[1] // 64))])
    return float(max(wrap_v / (inner_v + 1e-6), wrap_h / (inner_h + 1e-6)))


def metrics(img, tileable=False, ocr=True):
    s = _small(img)
    rgb = np.asarray(s)
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32)
    lap = cv2.Laplacian(gray, cv2.CV_32F)
    gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0); gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1)
    gm = np.sqrt(gx * gx + gy * gy)
    bright = gray > np.percentile(gray, 70)
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    lit = gray > 40
    m = {
        "sharp": float(lap.var()),
        "hf": float(gm[bright].mean()) if bright.any() else 0.0,
        "contrast": float(np.percentile(gray, 98) - np.percentile(gray, 2)),
        "dark": float((gray < 40).mean()),
        "sat": float(hsv[..., 1][lit].mean() / 255) if lit.any() else 0.0,
    }
    if ocr:
        res, _ = _ocr()(rgb)
        hits = [(r[1], float(r[2])) for r in (res or []) if float(r[2]) > 0.5 and len(r[1].strip()) >= 2]
        m["ocr"] = hits
    if tileable:
        m["seam"] = seam_ratio(img)
    return m


def palette(img, k=5):
    """Dominant palette (hex), weighted toward lit pixels so black bg doesn't dominate."""
    a = np.asarray(_small(img, 256)).reshape(-1, 3).astype(np.float32)
    lum = a @ np.array([0.299, 0.587, 0.114], np.float32)
    lit = a[lum > 35]
    if len(lit) < 200:
        lit = a
    crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 1.0)
    _, lab, cen = cv2.kmeans(lit, k, None, crit, 3, cv2.KMEANS_PP_CENTERS)
    cnt = np.bincount(lab.ravel(), minlength=k)
    order = np.argsort(-cnt)
    return ["#%02x%02x%02x" % tuple(int(v) for v in cen[i]) for i in order]


def contact_sheet(items, out_path, cols=6, cell=320, title=None):
    """items: list of (PIL image or path, label)."""
    cw, ch = cell if isinstance(cell, (tuple, list)) else (cell, cell)
    rows = math.ceil(len(items) / cols) or 1
    top = 36 if title else 0
    lab_h = 22
    sheet = Image.new("RGB", (cols * cw, top + rows * (ch + lab_h)), (16, 16, 16))
    dr = ImageDraw.Draw(sheet)
    try:
        f = ImageFont.truetype("arial.ttf", 14); ft = ImageFont.truetype("arial.ttf", 22)
    except Exception:
        f = ft = ImageFont.load_default()
    if title:
        dr.text((8, 6), title, fill=(230, 230, 230), font=ft)
    for i, (im, label) in enumerate(items):
        if isinstance(im, str):
            im = Image.open(im)
        im = im.convert("RGB"); im.thumbnail((cw - 4, ch - 4), Image.LANCZOS)
        r, c = divmod(i, cols)
        x = c * cw + (cw - im.width) // 2
        y = top + r * (ch + lab_h) + (ch - im.height) // 2
        sheet.paste(im, (x, y))
        dr.text((c * cw + 4, top + r * (ch + lab_h) + ch + 2), str(label)[:44], fill=(200, 200, 200), font=f)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    sheet.save(out_path, quality=88)
    return out_path
