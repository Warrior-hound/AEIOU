"""aeiou AI art engine - real-time, music-driven img2img.

    python aeiou_ai.py --source test --audio synthetic
    python aeiou_ai.py --list-devices
    python aeiou_ai.py --help
"""
from __future__ import annotations

import argparse
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
os.environ.setdefault("HF_HOME", os.path.join(HERE, "models"))
os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
os.environ.setdefault("TORCHINDUCTOR_CACHE_DIR", os.path.join(HERE, "models", "inductor_cache"))
# Use cached models offline when they are already downloaded (no network needed at the party)
if os.path.isdir(os.path.join(os.environ["HF_HOME"], "hub", "models--stabilityai--sd-turbo")):
    os.environ.setdefault("HF_HUB_OFFLINE", "1")


def parse_args(argv=None):
    ap = argparse.ArgumentParser(description="aeiou real-time AI art engine",
                                 formatter_class=argparse.ArgumentDefaultsHelpFormatter)
    ap.add_argument("--source", default="ws", choices=["ws", "webcam", "screen", "test", "video"],
                    help="input: ws = frames pushed from the browser visualizer (falls back to test "
                         "pattern until frames arrive)")
    ap.add_argument("--pattern", default="neon", choices=["neon", "crowd", "dark", "rainbow"],
                    help="built-in test input for --source test (and the ws fallback)")
    ap.add_argument("--camera", type=int, default=0, help="webcam index (phone apps show up as cameras)")
    ap.add_argument("--video", default=None, help="video file for --source video")
    ap.add_argument("--region", default=None, help="screen capture region x,y,w,h (default: whole monitor)")
    ap.add_argument("--monitor", type=int, default=1, help="monitor number for --source screen")
    ap.add_argument("--audio", default="default",
                    help="audio input: 'default', device index, device name substring, 'synthetic', "
                         "'browser' (only features pushed over WS) or 'none'")
    ap.add_argument("--samplerate", type=int, default=None)
    ap.add_argument("--model", default="stabilityai/sd-turbo",
                    help="HF model id (sd-turbo fast path; *xl* models use the diffusers fallback)")
    ap.add_argument("--size", type=int, default=512, help="model width (multiple of 64)")
    ap.add_argument("--height", type=int, default=None, help="model height (default = size)")
    ap.add_argument("--vae", default="taesd", choices=["taesd", "full"], help="taesd = tiny fast VAE")
    ap.add_argument("--compile", default="reduce-overhead",
                    choices=["reduce-overhead", "default", "max-autotune-no-cudagraphs", "max-autotune", "off"],
                    help="torch.compile mode for UNet+VAE (needs triton-windows). reduce-overhead = CUDA graphs, "
                         "fastest. The very first start compiles for ~1-2 min, later starts ~20 s (cached). "
                         "Falls back to eager automatically if compilation fails.")
    ap.add_argument("--no-compile", dest="compile", action="store_const", const="off",
                    help="skip torch.compile (fast start, ~25%% lower fps)")
    ap.add_argument("--steps", type=int, default=1, help="UNet calls per frame (1 fastest, 2 cleaner)")
    ap.add_argument("--dominance", type=float, default=0.35,
                    help="base style dominance 0..1 (how much the style overrides the input: strength, "
                         "palette recolouring). Bass adds up to +0.25, drops +0.45 decaying over 8 bars")
    ap.add_argument("--layer-mode", default="always", choices=["always", "triggered"],
                    help="triggered = AI layer idle until a drop / 'burst' command fades it in for N bars")
    ap.add_argument("--burst-bars", type=float, default=8.0)
    ap.add_argument("--phase", default="party", choices=["gathering", "party"],
                    help="gathering = letter/typography styles allowed; party = no text styles")
    ap.add_argument("--cfg", type=float, default=0.0,
                    help="classifier-free guidance scale. 0 = off (fastest, negatives ignored). "
                         ">1 (e.g. 1.5) makes negative prompts (no text etc.) work, ~1.3-2x slower")
    ap.add_argument("--bpm", type=float, default=128.0, help="fallback BPM for bar lengths")
    ap.add_argument("--feedback", type=float, default=0.1)
    ap.add_argument("--prompts", default=os.path.join(HERE, "prompts.yaml"))
    ap.add_argument("--host", default="0.0.0.0")
    ap.add_argument("--port", type=int, default=9765)
    ap.add_argument("--no-preview", action="store_true", help="do not open the preview window")
    ap.add_argument("--fullscreen", action="store_true", help="start the preview fullscreen")
    ap.add_argument("--window-x", type=int, default=None,
                    help="move the preview window to this x (e.g. 1920 = second display) before fullscreen")
    ap.add_argument("--window-y", type=int, default=0)
    ap.add_argument("--blend", type=float, default=0.35,
                    help="preview temporal smoothing 0..0.95 (0 = off, higher = smoother/laggier)")
    ap.add_argument("--display-size", default=None, help="preview render size WxH (default: window size)")
    ap.add_argument("--hud", action="store_true", help="show the status overlay in the preview")
    ap.add_argument("--list-devices", action="store_true", help="list audio inputs and cameras, then exit")
    ap.add_argument("--duration", type=float, default=0, help="exit after N seconds (testing)")
    ap.add_argument("--save-every", type=float, default=0, help="save an output frame every N s to samples/")
    return ap.parse_args(argv)


def make_audio(spec, state, samplerate=None):
    from engine.audio import LiveAudio, SyntheticAudio
    if spec in ("none", "browser"):
        state.source = spec
        print(f"[audio] {spec}: waiting for features pushed over WebSocket")
        return None
    if spec == "synthetic":
        a = SyntheticAudio(state)
        a.start()
        return a
    dev = None if spec == "default" else spec
    if isinstance(dev, str) and not dev.isdigit():
        import sounddevice as sd
        matches = [i for i, d in enumerate(sd.query_devices())
                   if dev.lower() in d["name"].lower() and d["max_input_channels"] > 0]
        if not matches:
            print(f"[audio] no input device matches '{dev}'")
            dev = -1
        else:
            dev = matches[0]
    try:
        if dev == -1:
            raise RuntimeError("device not found")
        a = LiveAudio(state, dev, samplerate)
        a.start()
        return a
    except Exception as e:
        print(f"[audio] could not open input ({e}); falling back to browser/WS features only. "
              f"Run with --list-devices to see inputs, or --audio synthetic for a test signal.")
        state.source = "none"
        return None


def run_preview(engine, args):
    import cv2
    import numpy as np
    win = "aeiou AI"
    cv2.namedWindow(win, cv2.WINDOW_NORMAL | cv2.WINDOW_KEEPRATIO)
    cv2.resizeWindow(win, 960, 960 * engine.h // engine.w)
    if args.window_x is not None:
        cv2.moveWindow(win, args.window_x, args.window_y)
    fullscreen = args.fullscreen
    if fullscreen:
        cv2.setWindowProperty(win, cv2.WND_PROP_FULLSCREEN, cv2.WINDOW_FULLSCREEN)
    hud = args.hud
    blend = max(0.0, min(0.95, args.blend))
    disp = None
    dsize = None
    if args.display_size:
        w, h = args.display_size.lower().split("x")
        dsize = (int(w), int(h))
    print("[preview] keys: n/p next/prev style, r random, space freeze, a AI on/off, +/- dominance, "
          "b burst, t layer mode always/triggered, m audio-react on/off, f fullscreen, h HUD, "
          "s save frame, l reload prompts, q/Esc quit")
    t_end = time.time() + args.duration if args.duration else None
    while True:
        with engine.lock:
            frame = engine.out_rgb
        if frame is not None:
            f = frame.astype(np.float32) * engine.opacity     # triggered mode fades to black
            if disp is None or disp.shape != f.shape or blend <= 0:
                disp = f
            else:
                # exponential approach at ~60 Hz hides AI-frame flicker and low fps
                disp += (f - disp) * (1.0 - blend)
            img = cv2.cvtColor(disp.astype(np.uint8), cv2.COLOR_RGB2BGR)
            if dsize:
                img = cv2.resize(img, dsize, interpolation=cv2.INTER_CUBIC)
            if hud:
                st = engine.status()
                a = st["audio"]
                lines = [f"{st['fps']:.1f} fps  {st['gen_ms']:.0f} ms  dom {st['dominance']:.2f} str {st['strength']:.2f}"
                         f"  {st['layer_mode']} {st['opacity']:.2f}",
                         f"{st['style']}{'  [FROZEN]' if st['frozen'] else ''}{'' if st['ai'] else '  [AI OFF]'}",
                         f"bass {a['bass']:.2f} mid {a['mid']:.2f} high {a['high']:.2f}  {a.get('source','')}"]
                sc = img.shape[1] / 900
                for i, ln in enumerate(lines):
                    y = int((24 + i * 24) * sc)
                    cv2.putText(img, ln, (int(10 * sc), y), cv2.FONT_HERSHEY_SIMPLEX, 0.6 * sc, (0, 0, 0), int(4 * sc) + 1, cv2.LINE_AA)
                    cv2.putText(img, ln, (int(10 * sc), y), cv2.FONT_HERSHEY_SIMPLEX, 0.6 * sc, (255, 255, 255), max(1, int(1.5 * sc)), cv2.LINE_AA)
            cv2.imshow(win, img)
        k = cv2.waitKey(16) & 0xFF
        try:
            if cv2.getWindowProperty(win, cv2.WND_PROP_VISIBLE) < 1:
                break
        except cv2.error:
            break
        if k in (ord("q"), 27):
            break
        cmd = {ord("n"): "next", ord("p"): "prev", ord("r"): "random", ord(" "): "toggle_freeze",
               ord("a"): "toggle_ai", ord("+"): "strength_up", ord("="): "strength_up",
               ord("-"): "strength_down", ord("m"): "toggle_audio", ord("l"): "reload",
               ord("b"): "burst", ord("t"): "layer"}.get(k)
        if cmd:
            engine.command({"type": "control", "cmd": cmd})
        elif k == ord("f"):
            fullscreen = not fullscreen
            cv2.setWindowProperty(win, cv2.WND_PROP_FULLSCREEN,
                                  cv2.WINDOW_FULLSCREEN if fullscreen else cv2.WINDOW_NORMAL)
        elif k == ord("h"):
            hud = not hud
        elif k == ord("s") and frame is not None:
            save_frame(engine, frame)
        if t_end and time.time() > t_end:
            break
    cv2.destroyAllWindows()


def save_frame(engine, frame, tag=""):
    import cv2
    os.makedirs(os.path.join(HERE, "samples"), exist_ok=True)
    name = engine.styles.current["name"].replace(" ", "_").replace("/", "-")
    path = os.path.join(HERE, "samples", f"{time.strftime('%H%M%S')}_{name}{tag}.jpg")
    cv2.imwrite(path, cv2.cvtColor(frame, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 92])
    print(f"[save] {path}")


def main(argv=None):
    args = parse_args(argv)
    sys.path.insert(0, HERE)
    if args.list_devices:
        from engine.audio import list_devices
        from engine.sources import list_cameras
        print(list_devices())
        cams = list_cameras()
        print("Cameras (OpenCV indices that returned a frame):", cams or "none found")
        return

    import torch
    from engine.audio import AudioState
    from engine.core import Engine, Params
    from engine.pipeline import TurboPipeline
    from engine.server import WSServer
    from engine.sources import PushedFrames, make_source
    from engine.testinputs import make_test_input
    from engine.styles import StyleBook

    print(f"[init] torch {torch.__version__} CUDA {torch.version.cuda} "
          f"GPU {torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'NONE'}")
    if torch.cuda.is_available():
        cap = torch.cuda.get_device_capability(0)
        arch = f"sm_{cap[0]}{cap[1]}"
        if arch not in torch.cuda.get_arch_list():
            print(f"[init] WARNING: this torch build has no kernels for {arch} "
                  f"(supports {torch.cuda.get_arch_list()}). Reinstall torch with the cu128 index (see README).")
    size = (args.size, args.height or args.size)
    styles = StyleBook(args.prompts)
    if styles.set_phase(args.phase):
        styles.next("main")
    t0 = time.time()
    pipe = TurboPipeline(args.model, size=args.size, height=args.height, vae=args.vae,
                         compile=False if args.compile == "off" else args.compile, cfg=args.cfg)
    print(f"[init] model {args.model} loaded in {time.time() - t0:.1f}s ({pipe.backend} backend)")

    audio = AudioState()
    audio_src = make_audio(args.audio, audio, args.samplerate)

    if args.source == "ws":
        pushed = PushedFrames(fallback=make_test_input(args.pattern, size))
        source = pushed
    else:
        pushed = PushedFrames()
        source = make_source(args.source, size, camera=args.camera, video=args.video,
                             region=args.region, monitor=args.monitor, pattern=args.pattern)
    params = Params(dominance=args.dominance, steps=args.steps, feedback=args.feedback,
                    layer_mode=args.layer_mode, burst_bars=args.burst_bars, bpm=args.bpm)
    engine = Engine(pipe, source, audio, styles, params, pushed)

    server = WSServer(engine, args.host, args.port)
    server.start()

    engine.start()   # warms up / compiles in the engine thread first
    print(f"[init] warming up (compiling)... viewer.html / ws://localhost:{server.port} are already live")
    while not engine.ready:
        time.sleep(0.2)
    print(f"[init] running. Viewer: open viewer.html  |  WS: ws://localhost:{server.port}")

    last_save = time.time()
    try:
        if args.no_preview:
            t_end = time.time() + args.duration if args.duration else None
            last_print = 0
            while not t_end or time.time() < t_end:
                time.sleep(0.25)
                if time.time() - last_print > 5:
                    last_print = time.time()
                    st = engine.status()
                    print(f"[status] {st['fps']} fps | {st['style']} | dom {st['dominance']} str {st['strength']} | "
                          f"layer {st['layer_mode']} {st['opacity']} | bass {st['audio']['bass']} | src {st['source']}")
                if args.save_every and time.time() - last_save > args.save_every and engine.out_rgb is not None:
                    last_save = time.time()
                    save_frame(engine, engine.out_rgb)
        else:
            run_preview(engine, args)
    except KeyboardInterrupt:
        pass
    finally:
        engine.stop()
        if audio_src:
            audio_src.stop()
        print("[exit] bye")


if __name__ == "__main__":
    main()
