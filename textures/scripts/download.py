import sys, time
from huggingface_hub import snapshot_download
which = sys.argv[1]
cache = r"D:\aeiou\textures\models"
t = time.time()
if which == "flux":
    p = snapshot_download("unsloth/FLUX.1-schnell", cache_dir=cache,
        allow_patterns=["model_index.json","scheduler/*","text_encoder/*","text_encoder_2/*","tokenizer/*","tokenizer_2/*","transformer/*","vae/*"])
elif which == "sdxl":
    p = snapshot_download("stabilityai/stable-diffusion-xl-base-1.0", cache_dir=cache,
        allow_patterns=["model_index.json","scheduler/*","text_encoder/*.json","text_encoder/model.fp16.safetensors","text_encoder_2/*.json","text_encoder_2/model.fp16.safetensors","tokenizer/*","tokenizer_2/*","unet/*.json","unet/diffusion_pytorch_model.fp16.safetensors","vae/*.json","vae/diffusion_pytorch_model.fp16.safetensors"])
    print(p)
    p = snapshot_download("madebyollin/sdxl-vae-fp16-fix", cache_dir=cache, allow_patterns=["*.json","diffusion_pytorch_model.safetensors"])
elif which == "esrgan":
    from huggingface_hub import hf_hub_download
    p = hf_hub_download("ai-forever/Real-ESRGAN", "RealESRGAN_x4.pth", cache_dir=cache)
else:
    p = snapshot_download(which, cache_dir=cache)
print(p, "done in", time.time()-t, flush=True)
