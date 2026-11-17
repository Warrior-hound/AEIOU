"""aeiou offline texture library generator.

Stages (run in order; every stage is resumable / skips finished work):
  python generate.py gen      [--only name1,name2] [--seeds 3]  # FLUX.1-schnell candidates -> work/raw
  python generate.py post     [--only ...]                      # Real-ESRGAN x4 -> 2048px, metrics -> work/up
  python generate.py sheets                                     # candidate contact sheets -> sheets/candidates_*.jpg
  python generate.py publish                                    # curation.json -> assets/tex + manifest + sheets

Curation: after `sheets`, edit curation.json  {"accept": {"<name>_<seed>": "optional note"}, "reject": {...}}
Only accepted candidates that also pass the automatic gate get published.
"""
import os, sys, json, time, argparse, glob, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

ROOT = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(ROOT, "work")
RAW = os.path.join(WORK, "raw")
UP = os.path.join(WORK, "up")
SHEETS = os.path.join(ROOT, "sheets")
OUT = r"D:\aeiou\assets\tex"
MODEL_ID = "FLUX.1-schnell (unsloth/FLUX.1-schnell mirror, Apache-2.0), transformer NF4, 4 steps; Real-ESRGAN x4 (ai-forever) upscale"

SIZES = {"wide": (1536, 864), "square": (1280, 1280), "tall": (864, 1536)}
FINAL_LONG = 2048
SEED_BASE = 1000

# ---------------------------------------------------------------- auto gate
GATE = dict(sharp_min=60.0, hf_min=18.0, contrast_min=120.0, seam_max=1.6, dark_max_party=0.97)


def load_prompts():
    d = json.load(open(os.path.join(ROOT, "prompts.json"), encoding="utf-8"))
    items = []
    for it in d["items"]:
        it = dict(it)
        it.setdefault("tileable", False); it.setdefault("radial", False)
        it.setdefault("phase", "party"); it.setdefault("aspect", "wide")
        style = d["styles"].get(it.get("style", ""), "")
        it["full_prompt"] = it["prompt"] + (", " + style if style else "")
        items.append(it)
    return items


def select(items, only):
    if not only:
        return items
    keys = set(only.split(","))
    return [i for i in items if i["name"] in keys or i["category"] in keys]


def cand_id(it, seed):
    return f"{it['name']}_{seed}"


# ---------------------------------------------------------------- stage: gen
def stage_gen(items, nseeds):
    import torch
    from diffusers import FluxPipeline, FluxInpaintPipeline
    import texlib
    os.makedirs(RAW, exist_ok=True)
    todo = [(it, SEED_BASE + k) for it in items for k in range(nseeds)
            if not os.path.exists(os.path.join(RAW, cand_id(it, SEED_BASE + k) + ".png"))]
    if not todo:
        print("gen: nothing to do"); return
    prompts = sorted({it["full_prompt"] for it, _ in todo})
    t0 = time.time()
    # Phase A: text encoders only (T5-XXL bf16 ~9.5 GB), encode every prompt once, then free.
    pipe = FluxPipeline.from_pretrained(texlib.FLUX_REPO, transformer=None, vae=None,
                                        cache_dir=texlib.CACHE, torch_dtype=torch.bfloat16)
    pipe.text_encoder.to("cuda"); pipe.text_encoder_2.to("cuda")
    emb = {}
    with torch.inference_mode():
        for p in prompts:
            pe, pp, _ = pipe.encode_prompt(prompt=p, prompt_2=None, device="cuda", max_sequence_length=256)
            emb[p] = (pe.cpu(), pp.cpu())
    del pipe; texlib.free()
    print(f"encoded {len(prompts)} prompts in {time.time()-t0:.0f}s", flush=True)
    # Phase B: NF4 transformer + VAE on GPU (~8-10 GB peak at 1.3 MP).
    tr = texlib._flux_transformer_nf4()
    pipe = FluxPipeline.from_pretrained(texlib.FLUX_REPO, transformer=tr, text_encoder=None,
                                        text_encoder_2=None, tokenizer=None, tokenizer_2=None,
                                        cache_dir=texlib.CACHE, torch_dtype=torch.bfloat16).to("cuda")
    pipe.set_progress_bar_config(disable=True)
    inp = FluxInpaintPipeline(**pipe.components) if any(it["tileable"] for it, _ in todo) else None
    if inp: inp.set_progress_bar_config(disable=True)
    for n, (it, seed) in enumerate(todo):
        w, h = SIZES[it["aspect"]]
        pe, pp = emb[it["full_prompt"]]
        t = time.time()
        g = torch.Generator("cpu").manual_seed(seed)
        img = pipe(prompt_embeds=pe.cuda(), pooled_prompt_embeds=pp.cuda(), width=w, height=h,
                   num_inference_steps=4, guidance_scale=0.0, generator=g).images[0]
        if it["tileable"]:
            img = make_seamless(inp, img, pe, pp, seed)
        cid = cand_id(it, seed)
        img.save(os.path.join(RAW, cid + ".png"))
        json.dump({"name": it["name"], "seed": seed, "prompt": it["full_prompt"], "w": w, "h": h},
                  open(os.path.join(RAW, cid + ".json"), "w"))
        print(f"[{n+1}/{len(todo)}] {cid} {time.time()-t:.1f}s", flush=True)
    print(f"gen total {time.time()-t0:.0f}s", flush=True)


def make_seamless(inp, img, pe, pp, seed, band=0.16):
    """Offset-and-inpaint: roll by half so the wrap seams sit on a central cross,
    repaint that cross with FLUX inpainting, composite with a feathered mask so the
    new outer edges are untouched original pixels (=> exact wrap continuity)."""
    import numpy as np, torch
    from PIL import Image, ImageFilter
    a = np.asarray(img)
    H, W = a.shape[:2]
    rolled = Image.fromarray(np.roll(np.roll(a, H // 2, 0), W // 2, 1))
    m = np.zeros((H, W), np.uint8)
    bw, bh = int(W * band / 2), int(H * band / 2)
    m[:, W // 2 - bw:W // 2 + bw] = 255
    m[H // 2 - bh:H // 2 + bh, :] = 255
    mask = Image.fromarray(m)
    g = torch.Generator("cpu").manual_seed(seed + 7)
    out = inp(prompt_embeds=pe.cuda(), pooled_prompt_embeds=pp.cuda(), image=rolled, mask_image=mask,
              width=W, height=H, strength=0.92, num_inference_steps=8, guidance_scale=0.0,
              generator=g).images[0]
    soft = mask.filter(ImageFilter.GaussianBlur(max(bw, bh) // 3))
    return Image.composite(out, rolled, soft)


# ---------------------------------------------------------------- stage: post
def final_size(w, h):
    s = FINAL_LONG / max(w, h)
    return round(w * s), round(h * s)


def stage_post(items):
    from PIL import Image
    import texlib, qc
    os.makedirs(UP, exist_ok=True)
    names = {it["name"]: it for it in items}
    for p in sorted(glob.glob(os.path.join(RAW, "*.png"))):
        cid = os.path.basename(p)[:-4]
        meta = json.load(open(p[:-4] + ".json"))
        it = names.get(meta["name"])
        if it is None:
            continue
        outp = os.path.join(UP, cid + ".png")
        if os.path.exists(outp) and os.path.exists(outp[:-4] + ".json"):
            continue
        t = time.time()
        img = Image.open(p).convert("RGB")
        big = texlib.upscale4x(img, wrap=it["tileable"])
        fin = big.resize(final_size(*img.size), Image.LANCZOS)
        fin.save(outp)
        m = qc.metrics(fin, tileable=it["tileable"])
        m["palette"] = qc.palette(fin)
        meta.update(m)
        json.dump(meta, open(outp[:-4] + ".json", "w"), indent=1)
        print(f"post {cid} {time.time()-t:.1f}s sharp={m['sharp']:.0f} hf={m['hf']:.1f} con={m['contrast']:.0f} "
              f"dark={m['dark']:.2f} ocr={len(m['ocr'])} seam={m.get('seam','-')}", flush=True)


def auto_gate(m, it):
    why = []
    if m["sharp"] < GATE["sharp_min"]: why.append("blur")
    if m["hf"] < GATE["hf_min"]: why.append("soft")
    if m["contrast"] < GATE["contrast_min"]: why.append("lowcontrast")
    if m["ocr"]: why.append("text:" + "|".join(t for t, _ in m["ocr"])[:30])
    if it["tileable"] and m.get("seam", 0) > GATE["seam_max"]: why.append("seam")
    if m["dark"] > GATE["dark_max_party"]: why.append("empty")
    return why


# ---------------------------------------------------------------- stage: sheets (candidates)
def stage_sheets(items):
    import qc
    by_cat = {}
    for it in items:
        for p in sorted(glob.glob(os.path.join(UP, it["name"] + "_*.png"))):
            m = json.load(open(p[:-4] + ".json"))
            why = auto_gate(m, it)
            lab = os.path.basename(p)[:-4] + ("  X " + ",".join(why) if why else "")
            by_cat.setdefault(it["category"], []).append((p, lab))
    for cat, lst in by_cat.items():
        for k in range(0, len(lst), 24):
            out = os.path.join(SHEETS, "candidates", f"{cat}_{k//24}.jpg")
            qc.contact_sheet(lst[k:k + 24], out, cols=6, cell=300, title=f"{cat} candidates {k//24}")
            print(out)


# ---------------------------------------------------------------- stage: publish
def stage_publish(items):
    from PIL import Image
    import qc
    cur = json.load(open(os.path.join(ROOT, "curation.json")))
    accept = cur.get("accept", {})
    names = {it["name"]: it for it in items}
    os.makedirs(os.path.join(OUT, "_1k"), exist_ok=True)
    manifest, per_cat = [], {}
    for cid in sorted(accept):
        name = cid.rsplit("_", 1)[0]
        it = names[name]
        src = os.path.join(UP, cid + ".png")
        m = json.load(open(src[:-4] + ".json"))
        why = auto_gate(m, it)
        if why:
            print("auto-gate blocks", cid, why); continue
        img = Image.open(src).convert("RGB")
        cat = it["category"]
        os.makedirs(os.path.join(OUT, cat), exist_ok=True)
        rel = f"{cat}/{cid}.webp"; rel1 = f"_1k/{cat}__{cid}.webp"
        img.save(os.path.join(OUT, rel), "WEBP", quality=90, method=6)
        s = 1024 / max(img.size)
        img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS).save(
            os.path.join(OUT, rel1), "WEBP", quality=90, method=6)
        lum = 1 - m["dark"]
        manifest.append({
            "id": cid, "path": rel, "path_1k": rel1, "category": cat, "tags": it.get("tags", []),
            "flavor": it.get("flavor", "both"),
            "mood": {"light": "bright" if lum > 0.45 else "dark",
                     "energy": it.get("energy") or ("intense" if m["sat"] > 0.55 and m["hf"] > 30 else "calm")},
            "palette": m["palette"], "tileable": it["tileable"], "radial": it["radial"],
            "phase": it["phase"], "width": img.width, "height": img.height,
            "prompt": m["prompt"], "seed": m["seed"], "model": MODEL_ID,
            "gen_size": [m["w"], m["h"]], "note": accept[cid] or "",
            "qc": {k: round(m[k], 3) for k in ("sharp", "hf", "contrast", "dark", "sat")} |
                  ({"seam": round(m["seam"], 3)} if "seam" in m else {}),
        })
        per_cat.setdefault(cat, []).append((img, cid))
    json.dump({"version": 1, "generated": time.strftime("%Y-%m-%d %H:%M"), "base": "assets/tex/",
               "count": len(manifest), "images": manifest},
              open(os.path.join(OUT, "manifest.json"), "w"), indent=1)
    for cat, lst in per_cat.items():
        print(qc.contact_sheet(lst, os.path.join(SHEETS, f"{cat}.jpg"), cols=5, cell=360,
                               title=f"aeiou textures - {cat} ({len(lst)})"))
    print("published", len(manifest), {k: len(v) for k, v in per_cat.items()})


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("stage", choices=["gen", "post", "sheets", "publish"])
    ap.add_argument("--only", default="")
    ap.add_argument("--seeds", type=int, default=3)
    a = ap.parse_args()
    items = select(load_prompts(), a.only)
    {"gen": lambda: stage_gen(items, a.seeds), "post": lambda: stage_post(items),
     "sheets": lambda: stage_sheets(items), "publish": lambda: stage_publish(load_prompts())}[a.stage]()
