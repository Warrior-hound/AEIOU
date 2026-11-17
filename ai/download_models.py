"""Download model weights into ./models (HF cache).  python download_models.py [--sdxl]"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
os.environ.setdefault("HF_HOME", os.path.join(HERE, "models"))
os.environ.pop("HF_HUB_OFFLINE", None)
from huggingface_hub import snapshot_download  # noqa: E402

FP16_SD = ["*.json", "*.txt", "tokenizer/*", "scheduler/*",
           "unet/diffusion_pytorch_model.fp16.safetensors",
           "vae/diffusion_pytorch_model.fp16.safetensors",
           "text_encoder/model.fp16.safetensors"]
FP16_SDXL = FP16_SD + ["tokenizer_2/*", "text_encoder_2/model.fp16.safetensors"]

jobs = [("stabilityai/sd-turbo", FP16_SD),
        ("madebyollin/taesd", ["*.json", "diffusion_pytorch_model.safetensors"])]
if "--sdxl" in sys.argv:
    jobs += [("stabilityai/sdxl-turbo", FP16_SDXL),
             ("madebyollin/taesdxl", ["*.json", "diffusion_pytorch_model.safetensors"])]

for repo, pats in jobs:
    print(f"[download] {repo}")
    print("  ->", snapshot_download(repo, allow_patterns=pats))
print("[download] all models present")
