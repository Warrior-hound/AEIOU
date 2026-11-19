r"""LAUGHING BUDDHA mask from clean line art: refs/budai/buddha_grok.jpg (a front-on drawing the user made with Grok).
Every ink line becomes its centre line (thinned, followed, lightly smoothed) - the drawing itself, nothing redrawn - and each line
goes to a rig part by where it sits on the face (landmarks measured on this image), so the show can animate it: the jaw (lower lip
+ tongue) opens on the laugh, the eyes squint, the brows lift, the ears sway. Writes js/monster_budai.js (AEIOU.MONSTER_ART.MASKS.BUDDHA)
and refs/budai/lineart_debug.png.
    ai\.venv\Scripts\python factory\budai_lineart.py
"""
import json
from pathlib import Path
import cv2
import numpy as np
from budai_trace import zhang_suen, trace

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'refs' / 'budai' / 'buddha_grok.jpg'
CX, TOP, CHIN = 391., 194., 908.          # face centre line, head top, lowest chin line (px)
S = 2.05 / (CHIN - TOP)                   # mask units: head top +1.0, chin -1.05 (like the other masks)
U = lambda p: [round(float(p[0] - CX) * S, 4), round(float(TOP - p[1]) * S + 1.0, 4)]

def region(p):
    x, y = p[:, 0].mean(), p[:, 1].mean(); dx = abs(x - CX); w = np.ptp(p[:, 0]); h = np.ptp(p[:, 1])
    if (w > 250 or h > 250) and 600 < y < 800 and dx < 150: return 'mouthloop'   # the lips' outer edge (split below)
    if w > 250 or h > 250 or y < 235: return 'outline'                    # the head outline pieces (and the crown)
    if dx > 255 and 440 < y < 770 and (x < 135 or x > 645): return 'ear'
    if dx > 255: return 'outline'                                          # joints of the outline
    if y < 440: return 'brow'                                              # brows + forehead lines
    if h > 90 and dx > 70 and 540 <= y < 760: return 'cheek'              # the smile folds (nose wing down past the mouth corner)
    if y < 540 and dx > 60: return 'eye'                                   # lids, lashes, crow's feet
    if y < 610 and dx <= 90: return 'nose'
    if y < 700 and dx > 120: return 'cheek'                                # smile folds, cheek creases
    if 630 < y < 666: return 'mouth'                                       # upper lip / top teeth line
    if 666 <= y < 700: return 'teeth'
    if y < 790: return 'jaw'                                               # lower lip, tongue, under-lip crease
    return 'chin'

def smooth_open(c, sigma=2.0, step=3.0):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]; t = np.arange(0, d[-1] + 1e-6, 1.0)
    c = np.stack([np.interp(t, d, c[:, 0]), np.interp(t, d, c[:, 1])], 1)
    k = int(3 * sigma); w = np.exp(-0.5 * (np.arange(-k, k + 1) / sigma) ** 2); w /= w.sum()
    pad = np.concatenate([np.repeat(c[:1], k, 0), c, np.repeat(c[-1:], k, 0)])
    c = np.stack([np.convolve(pad[:, i], w, 'valid') for i in (0, 1)], 1)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]; t = np.r_[np.arange(0, d[-1], step), d[-1]]
    return np.stack([np.interp(t, d, c[:, 0]), np.interp(t, d, c[:, 1])], 1)

UP, SMOOTH = 4, .8                        # trace at 4x; smoothing along each outline (original px)
THICK = 5.0                               # px: a stroke whose MEDIAN width is this or more is a filled shape (the lids)

def smooth_closed(c, sigma=1.5, step=3.0):
    q = np.vstack([c, c[:1]]); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    if d[-1] < 12: return None
    t = np.arange(0, d[-1], 1.0); c = np.stack([np.interp(t, d, q[:, 0]), np.interp(t, d, q[:, 1])], 1)
    k = int(3 * sigma); w = np.exp(-0.5 * (np.arange(-k, k + 1) / sigma) ** 2); w /= w.sum()
    pad = np.concatenate([c[-k:], c, c[:k]]); c = np.stack([np.convolve(pad[:, i], w, 'valid') for i in (0, 1)], 1)
    q = np.vstack([c, c[:1]]); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; t = np.r_[np.arange(0, d[-1], step), d[-1]]
    return np.stack([np.interp(t, d, q[:, 0]), np.interp(t, d, q[:, 1])], 1)      # ends where it starts: closed

def join(pls, gap=3.0):
    """Chain pieces whose ends touch (a thinned diagonal line can come out as a staircase of short runs)."""
    pls = [list(map(tuple, p)) for p in pls]
    while len(pls) > 1:
        E = np.array([[p[0], p[-1]] for p in pls], float)                  # (n, 2 ends, xy)
        P = E.reshape(-1, 2); D = np.linalg.norm(P[:, None] - P[None], axis=2)
        idx = np.arange(len(P)); D[idx[:, None] // 2 == idx[None] // 2] = np.inf   # never join a piece to itself
        k = int(np.argmin(D)); u, v = divmod(k, len(P))
        if D[u, v] > gap: break
        i, ei, j, ej = u // 2, u % 2, v // 2, v % 2
        a = pls[i] if ei == 1 else pls[i][::-1]                               # a ends at the touching end
        b = pls[j] if ej == 0 else pls[j][::-1]                               # b starts at it
        pls[i] = a + b; pls.pop(j)
    return pls

def main():
    g = cv2.imread(str(SRC), 0)
    # trace at UP x: the drawing's anti-aliased edges, upscaled smoothly, carry sub-pixel position - no pixel staircases
    gu = cv2.resize(cv2.GaussianBlur(g, (0, 0), .8), None, fx=UP, fy=UP, interpolation=cv2.INTER_CUBIC)
    ink = (gu < 140).astype(np.uint8)
    ink = cv2.morphologyEx(ink, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (UP * 2 + 1, UP * 2 + 1)))
    # EVERY black area, exactly: the closed outline of each ink shape (outer edges and inner edges / holes), traced at UP x on the
    # smoothly upscaled drawing (sub-pixel), lightly smoothed along its length. Nothing guessed, no centre lines.
    cs, _ = cv2.findContours(ink, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    lines = []
    for c in cs:
        if abs(cv2.contourArea(c)) < 6 * UP * UP: continue                # specks of JPEG noise
        c = smooth_closed(c[:, 0, :].astype(float), SMOOTH * UP, 1.5 * UP)
        if c is not None: lines.append(c / UP)
    shapes = []
    print('closed outlines:', len(lines))
    groups = {}
    for p in lines:
        r = region(p)
        if r != 'mouthloop': groups.setdefault(r, []).append(p); continue
        up = p[:, 1] < 656                                                   # upper lip stays, the lower lip opens with the jaw
        for k, sel in (('mouth', up), ('jaw', ~up)):
            idx = np.flatnonzero(sel)
            for run in np.split(idx, np.flatnonzero(np.diff(idx) > 1) + 1):
                if len(run) >= 4: groups.setdefault(k, []).append(p[run])
    print({k: len(v) for k, v in groups.items()})
    COL = {'outline': (255, 255, 255), 'ear': (255, 160, 0), 'brow': (255, 255, 0), 'eye': (0, 255, 0), 'nose': (255, 0, 255),
           'cheek': (200, 200, 200), 'mouth': (0, 140, 255), 'teeth': (0, 255, 255), 'jaw': (0, 0, 255), 'chin': (160, 160, 255)}
    dbg = cv2.cvtColor(cv2.resize((g * .3).astype(np.uint8), None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC), cv2.COLOR_GRAY2BGR)
    for k, v in groups.items():                                               # sub-pixel drawing (2x, 1/16 px precision)
        for p in v: cv2.polylines(dbg, [np.round(p * 2 * 16).astype(np.int32)], False, COL[k], 2, cv2.LINE_AA, shift=4)
    cv2.imwrite(str(ROOT / 'refs' / 'budai' / 'lineart_debug.png'), dbg[300:1900])
    R = lambda ps: json.dumps([[U(q) for q in p] for p in ps], separators=(',', ':'))
    G = lambda k: groups.get(k, [])
    earL, earR = [p for p in G('ear') if p[:, 0].mean() < CX], [p for p in G('ear') if p[:, 0].mean() >= CX]
    pv = lambda x, y: json.dumps(U((x, y)))
    js = f"""// aeiou visualizer - LAUGHING BUDDHA mask from clean line art: refs/budai/buddha_grok.jpg (front-on drawing the user made with Grok).
// Generated by factory/budai_lineart.py - the drawing's own lines (centre lines, lightly smoothed), sorted into rig parts. Do not edit by hand.
window.AEIOU = window.AEIOU || {{}};
(function(){{
const A = AEIOU.MONSTER_ART; if(!A) return;
const part = A.part;
A.MASKS.BUDDHA = () => ({{ name: 'BUDDHA', accent: .12, laugh: true, parts: [
  part('aura', 0, 0, {R(G('outline'))}, {{ mirror: false, pivot: [0, 0] }}),
  part('head', 0, 0, {R(G('outline'))}, {{ mirror: false, order: 0 }}),
  part('horn', 1, 1, {R(earL)}, {{ mirror: false, pivot: {pv(CX - 270, 470)}, order: .1 }}),
  part('horn', 1, 1, {R(earR)}, {{ mirror: false, pivot: {pv(CX + 270, 470)}, order: .1, ph: 1.7 }}),
  part('brow', 1, 1, {R(G('brow'))}, {{ mirror: false, pivot: {pv(CX, 400)}, order: .2 }}),
  part('eye', 1, 2, {R(G('eye'))}, {{ mirror: false, pivot: {pv(CX, 480)}, order: .3 }}),
  part('nose', 1, 1, {R(G('nose'))}, {{ mirror: false, pivot: {pv(CX, 560)}, order: .4 }}),
  part('cheek', 2, 1, {R(G('cheek'))}, {{ mirror: false, pivot: {pv(CX, 640)}, order: .45 }}),
  part('chin', 2, 1, {R(G('chin'))}, {{ mirror: false, pivot: {pv(CX, 860)}, order: .46 }}),
  part('mouth', 1, 2, {R(G('mouth'))}, {{ mirror: false, pivot: {pv(CX, 645)}, order: .5 }}),
  part('teeth', 2, 2, {R(G('teeth'))}, {{ mirror: false, pivot: {pv(CX, 670)}, order: .55 }}),
  part('jaw', 1, 1, {R(G('jaw'))}, {{ mirror: false, pivot: {pv(CX, 650)}, order: .6 }}),
].filter(p => p.strokes.length) }});
}})();
"""
    (ROOT / 'js' / 'monster_budai.js').write_text(js, encoding='utf-8')
    print('wrote js/monster_budai.js', sum(len(v) for v in groups.values()), 'lines')

if __name__ == '__main__':
    main()
