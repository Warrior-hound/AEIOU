## Latency (measured on this laptop, RTX 5080 / Win 11, default output = Bluetooth AirPods)

| stage | measured | how |
|---|---|---|
| capture callback size | 128 frames = 2.7 ms @ 48 kHz (WASAPI shared-mode loopback) | `--frames 128` default |
| analysis per 10 ms audio block | p50 0.4–0.7 ms, p99 1.5–3 ms (live, idle machine) | server `stats.proc_*` |
| kick detection (algorithmic) | median 8.5–9 ms after true onset, p90 ~12 ms | synthetic, exact GT |
| hat detection | median ~2 ms | synthetic |
| snare/clap | onset found ~3.5 ms, event sent after a 3-hop (8 ms) confirmation, about 11 ms total | synthetic |
| capture timestamp → event received by a WS client | **4.4 ms** (128 frames) / 9.8 ms (256 frames) | `tools/latency_probe.py` |
| test thump handed to Windows → kick event at client | median 50 ms (44–53) | latency_probe; mostly the Windows render path before the loopback tap, which delays the heard sound too |
| WebSocket send → receive (localhost, TCP_NODELAY) | 0.3–0.5 ms; ping RTT 0.2–0.3 ms | `tools/ws_probe.py` |
| beat messages | **predicted**: committed 60 ms (+offset) ahead, sent by a high-resolution timer at `at` (send→recv < 1 ms) | |
| cost of predicting 200 ms ahead | synthetic beat F 0.920 → 0.893, error mean +2.4 → +2.6 ms | eval `beat_F_lead200` |

The remaining lag (DAC/Bluetooth, projector) is display-chain dependent and is removed with `offset_ms`
(monitor calibration, or the phone slow-motion method in README.md).
