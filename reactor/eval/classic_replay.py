"""Replay recorded RAW readings (factory/stems_log, recorded by stems.py: per 10 ms band dB, centroid, flux - numbers only)
through the EXACT live code (reactor.classic_drop.ClassicDrop.step), as ONE continuous stream like the live reactor hears it
(songs back to back; a gap in the recording = silence -> on_gap). usage: classic_replay.py LOG"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from reactor.classic_drop import ClassicDrop
rows = [json.loads(l) for l in open(sys.argv[1], encoding='utf-8')]
d = ClassicDrop(44100); t = 0.0; prev_wall = None
for i, r in enumerate(rows):
    if 'raw' not in r: continue
    if prev_wall is not None and r['t'] - prev_wall > 1.5:                 # the recorder pauses in silence: feed real (digital) silence
        g = r['t'] - prev_wall; print(f'{t:8.2f} s  (gap {g:.1f} s)')
        for _ in range(int(min(g, 30) * 100)): d.step(dict(sub=-120., kick=-120., mid=-120., high=-120., air=-120., centroid=0., flux=0.), t, []); t += .01
        d.on_gap(g)
    prev_wall = r['t']; R = r['raw']
    for j in range(len(R['sub'])):
        ev = []
        d.step({k: R[k][j] for k in ('sub', 'kick', 'mid', 'high', 'air', 'centroid', 'flux')}, t, ev); t += .01
        for e in ev:
            if e['type'] in ('classic_drop', 'classic_build'): print(f"{e['t']:8.2f} s  row {i}  {e['type']:13s} {e.get('depth', '')} {e.get('down', '')} {e.get('why', '')}")
