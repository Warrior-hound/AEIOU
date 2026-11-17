# aeiou AI layer: real-time, music-driven img2img

A local, free, open-source AI restyling engine for the aeiou party. It takes frames from the browser
visualizer (or a camera, a screen region, a video file or a built-in test input), repaints them with
**stabilityai/sd-turbo** in one diffusion step per frame, and drives the look from the music:
- bass sets how strongly the style takes over;
- drops switch style and can trigger a burst of the AI layer;
- breakdowns switch to calm styles.

It streams JPEG frames plus status over WebSocket and has its own fullscreen projector window.

Art direction: HeavyM-style. The look is mostly black, with crisp neon lines and solid shapes in 1–2 colours.
The AI is a **special-moment layer**: in `--layer-mode triggered` it stays idle (GPU free for the visualizer)
until a drop or a `burst` command fades it in for N bars.

## Measured performance (this laptop: RTX 5080 Laptop 16 GB, driver 621.14, torch 2.11 cu128)

| config | fps | notes |
|---|---|---|
| sd-turbo 512², 1 step, TAESD, `torch.compile reduce-overhead` (default) | **~25 fps** pipeline / **~22–24 fps** end-to-end over WS | 2.5 GB VRAM |
| same, eager (`--no-compile`) | 15–18 fps | starts ~20 s faster |
| same, `--cfg 1.5` (negative prompts active, batched UNet) | ~15 fps | first compile ~3 min |
| sd-turbo 448², eager | ~22 fps | |
| sd-turbo 640², eager | ~12 fps | |
| sd-turbo 512², full VAE instead of TAESD | ~5.5 fps | 11.6 GB VRAM peak, not worth it |
| sdxl-turbo 512², diffusers fallback, TAESDXL | ~8 fps | 7 GB VRAM; nicer detail, optional |

Laptop GPU clocks vary (thermals, power mode), so expect ±20 %. Plug the laptop in and use the
"Best performance" power mode. The palette grading and desaturation add no measurable cost.
`python bench.py --help` measures your own configs.

## Setup (once)

```
cd d:\aeiou\ai
setup.bat              REM venv (Python 3.12), torch cu128, deps, ~2.5 GB of models
setup.bat --sdxl       REM optional: also sdxl-turbo (~6.5 GB)
```
The models are stored in `d:\aeiou\ai\models` (HF cache). After setup no internet is needed:
when the models are present the engine runs with `HF_HUB_OFFLINE=1`.

## Run

```
run_ai.bat                                   REM frames from the visualizer over WS (default), default audio input
run_ai.bat --source test --audio synthetic   REM no hardware needed: neon test visuals + fake 128 BPM track
run_ai.bat --layer-mode triggered            REM AI only on drops / burst commands (HeavyM style)
run_ai.bat --source webcam --camera 1
run_ai.bat --source screen --region 0,0,1280,720 --monitor 1
run_ai.bat --source video --video D:\clips\loop.mp4
run_ai.bat --audio 13          REM or --audio "Focusrite" (name substring); see --list-devices
run_ai.bat --list-devices      REM audio inputs + working camera indices
run_ai.bat --fullscreen --window-x 1920      REM preview fullscreen on the 2nd display
run_ai.bat --phase gathering   REM opening phase: letter/typography styles allowed
run_ai.bat --help              REM everything else
```
The first start compiles the model with torch.compile, which takes 1–2 minutes. Later starts take
about 20–40 s because the compiled kernels are cached in `models\inductor_cache`. Use `--no-compile`
for a fast start at about 25 % lower fps. If compilation fails, the engine falls back to eager mode
automatically.

**Outputs**
1. WebSocket `ws://localhost:9765`: JPEG frames plus status JSON. See **PROTOCOL.md**.
   Port 8765 is already used on this machine by another program, so 9765 is the default.
   If 9765 is taken, the engine moves to the next free port and prints a loud notice.
2. **Preview window** (OpenCV): drag it to a projector and press `f` for fullscreen. It blends
   between AI frames at 60 Hz (`--blend 0.35`) to hide flicker.
   Keys:
   - `n`/`p` style, `r` random, `space` freeze, `a` AI on/off;
   - `+`/`-` dominance, `b` burst, `t` layer mode, `m` audio-reactivity;
   - `h` HUD, `s` save frame, `l` reload prompts, `q` quit.
3. **viewer.html**: open it in any browser (double-click the file or serve it). It shows the
   frames fullscreen with temporal blending and has a control panel. Keys: `h` panel, `f` fullscreen,
   `n`/`p`, `b` burst, `t` layer mode. Options: `viewer.html?ws=ws://192.168.1.20:9765&blend=0.4&hud=0`.
   Open one per projector, or use it from a phone on the same Wi-Fi as a remote.

## Inputs

| `--source` | what | notes |
|---|---|---|
| `ws` (default) | frames pushed by the browser visualizer (binary JPEG) | falls back to the `--pattern` test input if no frame arrives for 3 s |
| `webcam` | OpenCV camera `--camera N` | fails over to the test input if the camera is missing |
| `screen` | screen region via mss | works with any app (e.g. HeavyM, Resolume, the browser) |
| `video` | looping video file | |
| `test` | `--pattern neon` (dark HeavyM-like generative lines), `crowd` (dim room with silhouettes), `dark` (near-black), `rainbow` (old pattern) | |

### Phone as a webcam
- **DroidCam** (Android/iOS): install the phone app and the Windows client, connect over Wi-Fi or USB.
  "DroidCam Source" then shows up as a camera.
- **Windows Phone Link** (Android): Settings → Bluetooth & devices → Mobile devices → enable
  "use as a connected camera".
- **OBS Virtual Camera**: any OBS scene becomes a webcam.

Then run `run_ai.bat --list-devices` to find the index, and `run_ai.bat --source webcam --camera <index>`.

## Audio routing
- Send the DJ mixer's **booth or rec out** into a USB audio interface or the laptop line-in.
  Pick it with `--audio <index|name>`. Avoid the mic: room sound has a weak low end and feedback.
- To analyse what this PC plays, use "Stereo Mix" (if your driver has it) or the VB-Audio Cable
  (both are present on this machine; see `--list-devices`).
- **Shared analysis**: the visualizer can push its own features as
  `{"type":"audio","bass":..,"mid":..,"high":..,"beat":true,"drop":false}`.
  While those arrive they override the local input, so both systems react to exactly the same beat.
  Use `--audio browser` to rely on them only.
- The analysis computes:
  - bass/mid/high band energy with automatic gain;
  - onsets from spectral flux;
  - a BPM estimate;
  - a **drop detector**: bass energy over the last 1.5 s versus the 2–8 s before, ≥ 3× and above the long-term level, with a 6 s warm-up and an 8 s cooldown;
  - a **quiet** flag after more than 2 s of low bass.

## Music → image mapping
- **Dominance** (0..1) is the main knob for how much the style overrides the input. It sets three things together:
  - the img2img strength (0.55 → 0.92);
  - how much the input is recoloured with the style's palette before diffusion;
  - the output grade and the desaturation of the input's own hues.

  Base 0.35, bass adds up to +0.25, a drop adds +0.45 that decays over 8 bars, and calm styles sit 0.2 lower.
  Breakdowns stay close to the input; drops let the style take over.
- **Drop** → next style plus a new seed (every 3rd drop picks a wild `peak` style). In triggered mode it
  also starts an 8-bar burst.
- **Beat** → a small slerp of the noise towards a new seed, which gives subtle motion on the beat.
- **Quiet** for more than 2 s → a `calm` style with a slow crossfade. Energy back for 6 s → the next main style.
- No drop for 75 s → auto-advance.

## Styles (`prompts.yaml`)
There are 29 styles, edited without code changes and hot-reloaded on save:
- 16 core HeavyM-language styles (neon line art, laser wireframe, minimal geometric neon, chrome on black,
  mono cyan/magenta, ink on black, blueprint lines, ...);
- 6 `peak` styles for big drops;
- 4 `calm` styles;
- 3 `phase: gathering` styles with letters/AEIOU typography.

Each style has a `palette` of 1–3 colours. A black→c1→c2 gradient map recolours the input before
diffusion, so the model paints in those colours, and grades the output. Black stays black, which is
what a projector shows as "off".

**Phases**: the organisers' rule is no letters or text during the party. Gathering-only styles are excluded
from rotation and from manual selection in the `party` phase (the default). Switch with `--phase` or
`{"type":"control","cmd":"phase","value":"gathering"|"party"}`. Party styles automatically get
"text, letters, words, typography, watermark, signature" appended to their negative prompt.
**Caveat**: sd-turbo runs without classifier-free guidance, so negative prompts only take effect with
`--cfg 1.5` (slower). Without it, text is avoided by keeping text-inducing words out of the party prompts
and through the dark, graphic inputs.

`samples\contact_neon.jpg`, `contact_crowd.jpg` and `contact_dark.jpg` show every style at dominance
0.2 / 0.55 / 0.9 on the three test inputs. Regenerate them with `python make_samples.py`, or run
`python make_samples.py --input-image my_visualizer_screenshot.png` on your own frame.

## Tuning: FPS vs quality
- Faster: `--size 448` or `--size 384`, keep `--steps 1`, keep compile on, use `--layer-mode triggered`
  so the GPU idles between bursts.
- Nicer: `--steps 2` (about half the fps), `--model stabilityai/sdxl-turbo` (about 8 fps), `--vae full` (slow).
- Widescreen: `--size 640 --height 384` (multiples of 64).
- Live params over WS: `{"type":"control","cmd":"set","params":{"dominance":0.5,"bass_gain":0.3,"feedback":0.2}}`.
  See PROTOCOL.md for all parameters.
- The visualizer and the AI share the GPU. If the visualizer stutters, use triggered mode or a smaller `--size`.

## Troubleshooting
- **`no kernel image is available` / CUDA arch errors**: Blackwell (sm_120) needs PyTorch built for
  CUDA ≥ 12.8. Reinstall with:
  `.venv\Scripts\python -m pip install --force-reinstall torch torchvision --index-url https://download.pytorch.org/whl/cu128`.
  The engine prints a warning at start if your GPU arch is missing from `torch.cuda.get_arch_list()`.
- **`CUDA not available`**: update the NVIDIA driver and check `nvidia-smi`.
- **Out of VRAM**: sd-turbo needs about 2.5 GB. Close other GPU apps, avoid `--vae full`, use a smaller `--size`.
- **torch.compile errors / slow first start**: run with `--no-compile`. If the compile cache seems broken,
  delete `models\inductor_cache`.
- **Viewer says "not reachable"**: check the port printed at start. On another PC, use
  `viewer.html?ws=ws://<this-pc-ip>:9765` and allow Python through Windows Firewall
  (a prompt appears on first run; allow "Private networks").
- **Another program answers on the port**: the test client checks `"server":"aeiou-ai"` in the hello
  message. Choose a different port with `--port`.
- **No audio reaction**: run `--list-devices` and pick the interface. Status shows `audio.source`.
  Try `--audio synthetic` to confirm that the mapping works.
- **Camera not found**: the engine falls back to the test input. Close other apps that use the camera.

## Files
| file | purpose |
|---|---|
| `aeiou_ai.py` | entry point (CLI, preview window) |
| `engine/pipeline.py` | sd-turbo fast img2img loop (TAESD, fixed-noise temporal stability, prompt crossfade, palette LUT, CFG option, torch.compile) |
| `engine/core.py` | render loop, dominance and music mapping, bursts / layer modes, controls |
| `engine/audio.py` | live / synthetic audio analysis, drop detector |
| `engine/server.py` | WebSocket server |
| `engine/sources.py`, `engine/testinputs.py` | inputs |
| `engine/styles.py`, `prompts.yaml` | style playlist, pools, phases |
| `viewer.html` | standalone fullscreen viewer + remote control |
| `PROTOCOL.md` | WebSocket protocol for the visualizer integration |
| `setup.bat`, `run_ai.bat`, `download_models.py`, `requirements.txt` | install / launch |
| `bench.py`, `make_samples.py`, `test_ws_client.py` | benchmark, sample sheets, WS smoke test |

## Why not StreamDiffusion / TensorRT?
StreamDiffusion pins old diffusers/torch versions and its TensorRT path needs a matching TensorRT
build for Blackwell, which is a fragile chain on Windows. `engine/pipeline.py` implements the parts of it
that matter for one-step img2img: cached text embeddings, no CFG, a fixed per-seed noise tensor, TAESD and
CUDA graphs via torch.compile. On current torch 2.11 + cu128 this gives about 25 fps without extra
dependencies. TensorRT might add 20–40 % and is the next step if more fps is ever needed.
