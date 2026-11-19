"""Trace the LAUGHING BUDDHA mask from a real sculpture photo (no hand drawing): The Met, "Buddhist monk Budai", China 17th-18th c.,
Dehua porcelain, object 42545, Open Access / public domain (CC0) - refs/budai/met42545_full.jpg.
Lines = the statue's own silhouette + its sculpted creases (thin shadows, found with a difference-of-Gaussians), thinned to 1 px,
followed into polylines, smoothed, then sorted into rig parts by where they sit on the face (eyes, brows, nose, mouth / teeth, jaw,
ears, head outline, folds). Writes js/monster_budai.js (AEIOU.MONSTER_ART.MASKS.BUDDHA) and refs/budai/trace_debug.png.
    ai\\.venv\\Scripts\\python factory\\budai_trace.py
"""
import json
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'refs' / 'budai' / 'met42545_full.jpg'
CROP = (1780, 560, 2620, 1560)            # x0, y0, x1, y1 - the head (face, ears, chin) in the full photo
# landmarks in crop pixels (measured on refs/budai/face.jpg): face centre line, head top, chin
CX, TOP, CHIN = 410., 65., 765.

def zhang_suen(img):
    """1 px skeleton of a binary image (0/1 uint8)."""
    sk = img.copy().astype(np.uint8)
    while True:
        changed = False
        for step in (0, 1):
            P = np.pad(sk, 1)
            p2, p3, p4, p5 = P[:-2, 1:-1], P[:-2, 2:], P[1:-1, 2:], P[2:, 2:]
            p6, p7, p8, p9 = P[2:, 1:-1], P[2:, :-2], P[1:-1, :-2], P[:-2, :-2]
            nb = [p2, p3, p4, p5, p6, p7, p8, p9]
            B = sum(n.astype(np.int32) for n in nb)
            A = sum(((nb[i] == 0) & (nb[(i + 1) % 8] == 1)).astype(np.int32) for i in range(8))
            if step == 0: c = (p2 * p4 * p6 == 0) & (p4 * p6 * p8 == 0)
            else: c = (p2 * p4 * p8 == 0) & (p2 * p6 * p8 == 0)
            rm = (sk == 1) & (B >= 2) & (B <= 6) & (A == 1) & c
            if rm.any(): sk[rm] = 0; changed = True
        if not changed: return sk

def trace(sk):
    """Follow a skeleton into polylines (from end points first, then loops)."""
    sk = sk.copy(); H, W = sk.shape; lines = []
    N8 = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
    def nbrs(y, x): return [(y + dy, x + dx) for dy, dx in N8 if 0 <= y + dy < H and 0 <= x + dx < W and sk[y + dy, x + dx]]
    def walk(y, x):
        pl = [(x, y)]; sk[y, x] = 0
        while True:
            n = nbrs(y, x)
            if not n: break
            # prefer the straightest continuation
            if len(pl) >= 3:
                dx0, dy0 = pl[-1][0] - pl[-3][0], pl[-1][1] - pl[-3][1]
                n.sort(key=lambda q: -((q[1] - x) * dx0 + (q[0] - y) * dy0))
            y, x = n[0]; pl.append((x, y)); sk[y, x] = 0
        return pl
    ys, xs = np.nonzero(sk)
    ends = [(y, x) for y, x in zip(ys, xs) if len(nbrs(y, x)) == 1]
    for y, x in ends:
        if sk[y, x]: lines.append(walk(y, x))
    ys, xs = np.nonzero(sk)
    for y, x in zip(ys, xs):
        if sk[y, x]: lines.append(walk(y, x))
    return lines

def chaikin(pl, it=2):
    for _ in range(it):
        q = [pl[0]]
        for a, b in zip(pl[:-1], pl[1:]):
            q += [(.75 * a[0] + .25 * b[0], .75 * a[1] + .25 * b[1]), (.25 * a[0] + .75 * b[0], .25 * a[1] + .75 * b[1])]
        q.append(pl[-1]); pl = q
    return pl

def plen(pl): return sum(np.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(pl[:-1], pl[1:]))

def main():
    im = cv2.imread(str(SRC))
    x0, y0, x1, y1 = CROP
    face = im[y0:y1, x0:x1]
    g = cv2.cvtColor(face, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255.
    H, W = g.shape
    # 1. silhouette: porcelain vs the dark background
    fg = (cv2.GaussianBlur(g, (0, 0), 3) > .42).astype(np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    cs, _ = cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    sil = max(cs, key=cv2.contourArea)[:, 0, :].astype(np.float32)
    # 2. creases: thin shadows on the porcelain (dark relative to their surroundings)
    gs = cv2.bilateralFilter(g, 9, .08, 6)
    dog = cv2.GaussianBlur(gs, (0, 0), 7) - cv2.GaussianBlur(gs, (0, 0), 1.6)
    inner = cv2.erode(fg, np.ones((25, 25), np.uint8))
    lines_m = ((dog > .017) & (inner > 0)).astype(np.uint8)
    lines_m = cv2.morphologyEx(lines_m, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(lines_m, 8)
    keep = np.zeros_like(lines_m)
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] >= 60: keep[lab == i] = 1
    sk = zhang_suen(keep)
    pls = [pl for pl in trace(sk) if len(pl) >= 18]
    # simplify + smooth
    def clean(pl, eps=1.4):
        a = cv2.approxPolyDP(np.array(pl, np.float32).reshape(-1, 1, 2), eps, False)[:, 0, :]
        return chaikin([tuple(p) for p in a], 2)
    pls = [clean(pl) for pl in pls]
    pls = [pl for pl in pls if plen(pl) > 22]
    i0 = int(np.argmax(sil[:, 1])); sil = np.roll(sil, -i0, axis=0)          # start at the bottom so the head is one run
    s_pl = clean([tuple(p) for p in sil[::2]], 2.)
    # 3. mask units: y up, head top -> +1.0, chin -> -1.05; x from the face centre line
    S = 2.05 / (CHIN - TOP)
    U = lambda p: [round(float(p[0] - CX) * S, 4), round(float(TOP - p[1]) * S + 1.0, 4)]
    # 4. parts by region (mask units)
    def region(pl):                                            # by pixel landmarks measured on refs/budai/face.jpg
        q = np.array(pl, np.float32); x, y = q[:, 0].mean(), q[:, 1].mean(); dx = abs(x - CX)
        if y > 800 or (y > 700 and dx > 260): return None      # robe / shoulders
        if dx > 255 and y > 330: return 'ear'
        if 330 <= y < 405 and 40 < dx < 240: return 'brow'     # upper lid folds / brows
        if 405 <= y < 450 and 30 < dx < 240: return 'eye'      # the laughing eye slits
        if 450 <= y < 525 and dx < 110: return 'nose'
        if 515 <= y < 565 and dx < 130: return 'mouth'         # upper lip
        if 565 <= y < 650 and dx < 140: return 'jaw'           # lower lip, chin
        return 'fold'
    groups = {}
    for pl in pls:
        r = region(pl)
        if r: groups.setdefault(r, []).append([U(p) for p in pl])
    # the open mouth: the dark cavity's outline - top edge = teeth line (mouth), bottom edge = the lower lip (jaw, opens on the 'ha')
    mz = np.zeros_like(fg); mz[540:620, int(CX) - 120:int(CX) + 120] = 1
    cav = ((cv2.GaussianBlur(g, (0, 0), 2) < .45) & (mz > 0)).astype(np.uint8)
    cc, _ = cv2.findContours(cav, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if cc:
        c = max(cc, key=cv2.contourArea)[:, 0, :].astype(np.float32); my = c[:, 1].mean()
        top = sorted([tuple(p) for p in c if p[1] <= my], key=lambda p: p[0]); bot = sorted([tuple(p) for p in c if p[1] > my], key=lambda p: p[0])
        if len(top) > 5: groups.setdefault('mouthin', []).append([U(p) for p in chaikin(clean(top[::4], 2.5), 2)])
        if len(bot) > 5: groups.setdefault('jaw', []).append([U(p) for p in chaikin(clean(bot[::4], 2.5), 2)])
    # the head outline: drop the bottom (shoulders / robe) - keep the silhouette above the chin
    keep_s = [p for p in s_pl if p[1] < 700]
    # split where the outline leaves the head (big jumps) and keep the longest run (the head and ears)
    runs, cur = [], [keep_s[0]]
    for a_, b_ in zip(keep_s[:-1], keep_s[1:]):
        if np.hypot(b_[0] - a_[0], b_[1] - a_[1]) > 80: runs.append(cur); cur = []
        cur.append(b_)
    runs.append(cur)
    sil_u = [U(p) for p in max(runs, key=len)]
    print({k: len(v) for k, v in groups.items()}, 'silhouette pts', len(sil_u))
    # 5. debug overlay
    dbg = (face * .35).astype(np.uint8)
    colors = {'ear': (255, 160, 0), 'mouthin': (0, 255, 255), 'mouth': (0, 140, 255), 'jaw': (0, 0, 255), 'nose': (255, 0, 255),
              'eye': (0, 255, 0), 'brow': (255, 255, 0), 'fold': (200, 200, 200)}
    for k, v in groups.items():
        for pl in v:
            pts = np.array([[(p[0]) / S + CX, TOP - (p[1] - 1.0) / S] for p in pl], np.int32)
            cv2.polylines(dbg, [pts], False, colors[k], 2, cv2.LINE_AA)
    pts = np.array([[(p[0]) / S + CX, TOP - (p[1] - 1.0) / S] for p in sil_u], np.int32)
    cv2.polylines(dbg, [pts], False, (255, 255, 255), 2, cv2.LINE_AA)
    cv2.imwrite(str(ROOT / 'refs' / 'budai' / 'trace_debug.png'), dbg)
    # 6. js
    R = lambda lst: json.dumps(lst, separators=(',', ':'))
    js = f"""// aeiou visualizer - LAUGHING BUDDHA mask, TRACED from a real sculpture (not drawn by hand): The Metropolitan Museum of Art,
// "Buddhist monk Budai", China, 17th-18th century, Dehua porcelain, object 42545 (Open Access, public domain / CC0).
// Generated by factory/budai_trace.py - the statue's silhouette and its sculpted creases, sorted into rig parts. Do not edit by hand.
window.AEIOU = window.AEIOU || {{}};
(function(){{
const A = AEIOU.MONSTER_ART; if(!A) return;
const part = A.part;
A.MASKS.BUDDHA = () => ({{ name: 'BUDDHA', accent: .12, parts: [
  part('aura', 0, 0, [{R(sil_u)}], {{ mirror: false, pivot: [0, 0] }}),
  part('head', 0, 0, [{R(sil_u)}], {{ mirror: false, order: 0 }}),
  part('horn', 1, 1, {R([pl for pl in groups.get('ear', []) if np.mean([q[0] for q in pl]) < 0])}, {{ mirror: false, pivot: [{U((CX - 300, 350))[0]}, {U((0, 350))[1]}], order: .1 }}),
  part('horn', 1, 1, {R([pl for pl in groups.get('ear', []) if np.mean([q[0] for q in pl]) >= 0])}, {{ mirror: false, pivot: [{U((CX + 280, 350))[0]}, {U((0, 350))[1]}], order: .1, ph: 1.7 }}),
  part('brow', 1, 1, {R(groups.get('brow', []))}, {{ mirror: false, pivot: [0, .5], order: .2 }}),
  part('eye', 1, 2, {R(groups.get('eye', []))}, {{ mirror: false, pivot: [0, .32], order: .3 }}),
  part('nose', 1, 1, {R(groups.get('nose', []))}, {{ mirror: false, pivot: [0, .15], order: .4 }}),
  part('head', 2, 1, {R(groups.get('fold', []))}, {{ mirror: false, pivot: [0, 0], order: .45 }}),
  part('mouth', 1, 2, {R(groups.get('mouth', []))}, {{ mirror: false, pivot: [0, -.05], order: .5 }}),
  part('teeth', 2, 2, {R(groups.get('mouthin', []))}, {{ mirror: false, pivot: [0, -.25], order: .55 }}),
  part('jaw', 1, 1, {R(groups.get('jaw', []))}, {{ mirror: false, pivot: [0, -.5], order: .6 }}),
].filter(p => p.strokes.length) }});
}})();
"""
    (ROOT / 'js' / 'monster_budai.js').write_text(js, encoding='utf-8')
    print('wrote js/monster_budai.js', sum(len(v) for v in groups.values()), 'strokes')

if __name__ == '__main__':
    main()
