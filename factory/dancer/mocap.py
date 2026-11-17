"""Dance motion from the CMU Graphics Lab Motion Capture Database (ASF skeleton + AMC motion).

Lab-recorded adult performers; CMU terms: free to use (incl. in commercial products), the data itself may not be resold.
Source: http://mocap.cs.cmu.edu  (cite: "The data used in this project was obtained from mocap.cs.cmu.edu.")

Forward kinematics -> 3D joint positions -> front view -> the 17-joint layout js/dancer.js draws (COCO order).
Output: assets/dancers/<name>_pose.json = {fps, points: 17, dims: 3, frames: [x,y,z per joint], source}; mid-hip near y=-0.1, torso length 0.55.

    ai\\.venv\\Scripts\\python factory\\dancer\\mocap.py refs\\mocap\\05.asf refs\\mocap\\05_02.amc cmu05
"""
import json
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]


def rotm(ax, ay, az):
    """Static-frame XYZ Euler (degrees) -> Rz @ Ry @ Rx (the ASF/AMC convention)."""
    x, y, z = np.deg2rad([ax, ay, az])
    Rx = np.array([[1, 0, 0], [0, np.cos(x), -np.sin(x)], [0, np.sin(x), np.cos(x)]])
    Ry = np.array([[np.cos(y), 0, np.sin(y)], [0, 1, 0], [-np.sin(y), 0, np.cos(y)]])
    Rz = np.array([[np.cos(z), -np.sin(z), 0], [np.sin(z), np.cos(z), 0], [0, 0, 1]])
    return Rz @ Ry @ Rx


def parse_asf(path):
    lines = [l.strip() for l in open(path) if l.strip() and not l.strip().startswith('#')]
    bones, hier, i = {}, {}, 0
    while i < len(lines):
        l = lines[i]
        if l == ':bonedata':
            i += 1
            while i < len(lines) and not lines[i].startswith(':'):
                if lines[i] == 'begin':
                    b, i = {'dof': []}, i + 1
                    while lines[i] != 'end':
                        t = lines[i].split()
                        if t[0] == 'name': b['name'] = t[1]
                        elif t[0] == 'direction': b['dir'] = np.array(list(map(float, t[1:4])))
                        elif t[0] == 'length': b['len'] = float(t[1])
                        elif t[0] == 'axis': b['axis'] = list(map(float, t[1:4]))
                        elif t[0] == 'dof': b['dof'] = t[1:]
                        i += 1
                    bones[b['name']] = b
                i += 1
            continue
        if l == ':hierarchy':
            i += 1
            while i < len(lines) and lines[i] != 'end':
                if lines[i] != 'begin':
                    t = lines[i].split(); hier[t[0]] = t[1:]
                i += 1
        i += 1
    for b in bones.values():
        b['C'] = rotm(*b['axis']); b['Ci'] = b['C'].T
    return bones, hier


def parse_amc(path):
    frames, cur = [], None
    for l in open(path):
        l = l.strip()
        if not l or l.startswith('#') or l.startswith(':'): continue
        if l.isdigit():
            cur = {}; frames.append(cur); continue
        t = l.split(); cur[t[0]] = list(map(float, t[1:]))
    return frames


def fk(bones, hier, fr):
    pos, mat = {}, {}
    r = fr['root']
    mat['root'] = rotm(*r[3:6]); pos['root'] = np.array(r[0:3])
    stack = ['root']
    while stack:
        p = stack.pop()
        for c in hier.get(p, []):
            b = bones[c]
            ang = [0., 0., 0.]
            for k, d in enumerate(b['dof']):
                ang['xyz'.index(d[1])] = fr.get(c, [0.] * 3)[k]
            M = mat[p] @ b['C'] @ rotm(*ang) @ b['Ci']
            mat[c] = M; pos[c] = pos[p] + b['len'] * (M @ b['dir'])
            stack.append(c)
    return pos


def main(asf, amc, name):
    bones, hier = parse_asf(asf)
    raw = parse_amc(amc)[::4]                                     # 120 fps -> 30 fps
    J = []
    for fr in raw:
        p = fk(bones, hier, fr)
        head = (p['upperneck'] + p['head']) / 2
        j = [head] * 5 + [p['lclavicle'], p['rclavicle'], p['lhumerus'], p['rhumerus'], p['lradius'], p['rradius'],
                          p['lhipjoint'], p['rhipjoint'], p['lfemur'], p['rfemur'], p['ltibia'], p['rtibia']]
        J.append(np.array(j))
    J = np.stack(J)                                               # (F, 17, 3), Y up
    # face the camera: rotate about Y so the average facing direction (hips' normal) points at the viewer
    hipv = (J[:, 11] - J[:, 12]).mean(0)
    face = np.cross(hipv, [0, 1, 0]); ang = np.arctan2(face[0], face[2])
    c, s = np.cos(-ang), np.sin(-ang)
    Ry = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    J = J @ Ry.T
    hip = (J[:, 11] + J[:, 12]) / 2; sho = (J[:, 5] + J[:, 6]) / 2
    sc = .55 / float(np.median(np.linalg.norm(sho - hip, axis=1)))
    k = 45                                                        # keep travelling, but re-centre slowly (1.5 s window)
    hx = np.convolve(np.pad(hip[:, 0], k, mode='edge'), np.ones(2 * k + 1) / (2 * k + 1), 'valid')
    hy0 = float(np.median(hip[:, 1]))
    frames = []
    for f in range(len(J)):
        x = (J[f, :, 0] - hx[f]) * sc
        y = (J[f, :, 1] - hy0) * sc - .1
        z = (J[f, :, 2] - J[f, [11, 12], 2].mean()) * sc                # depth (towards the viewer = +z)
        frames.append([round(float(v), 4) for v in np.stack([x, y, z], 1).ravel()])
    dst = ROOT / 'assets' / 'dancers' / f'{name}_pose.json'
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(json.dumps({'fps': 30, 'points': 17, 'dims': 3, 'frames': frames,
                               'source': 'CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu (' + Path(amc).name + ')'}))
    print(f'{len(frames)} frames ({len(frames) / 30:.1f} s) -> {dst}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else 'mocap')
