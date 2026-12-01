"""Paints the monsters: each a small round creature (Animagine XL 4.0) on a flat colour that is easy to cut away,
two takes apiece (a and b) to choose from, then cuts them to sprites with soft edges.

    C:/sdenv/Scripts/python tools/paint.py [ids|all] [paint|cut|both] [takes]
        art/raw/<id>_<take>.png       the paintings (832 x 832)
        assets/mon/<id>_<take>.png    the sprites, at most 256 px, transparent

Work already on disk is skipped, so a run can be stopped and resumed.
"""
import os, sys, time
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from roster import M
import ai_cut as C

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW, OUT, MODELS = os.path.join(ROOT, 'art', 'raw'), os.path.join(ROOT, 'assets', 'mon'), 'C:/sdmodels'
GREENISH = ('green', 'leaf', 'leaves', 'moss', 'bamboo', 'cactus', 'vine', 'sprout', 'clover', 'frog', 'lotus', 'tree', 'jade', 'azure', 'toxic')
SIZE = 256


def prompt(m):
    """The background first (CLIP drops what follows the 77th token), then the creature, then the style."""
    mid, zh, en, el, ra, tags = m
    green = el == 'grass' or any(w in tags for w in GREENISH)
    bg = ('light blue' if 'pink' in tags else 'pink') if green else 'green'
    grand = ', majestic, glowing aura' if ra in ('SSR', 'UR') else ''
    pos = f'no humans, {bg} background, simple background, full body, {tags}, chibi creature, cute, round, big eyes{grand}, solo, masterpiece, best quality'
    neg = 'circle, emblem, badge, icon frame, border, ring, background pattern, human, 1girl, 1boy, person, text, watermark, multiple views, shadow, scenery, realistic, scary, horror, lowres, blurry, bad anatomy, cropped'
    return pos, neg


def pipe():
    import torch
    from diffusers import StableDiffusionXLPipeline, AutoencoderKL, EulerAncestralDiscreteScheduler
    vae = AutoencoderKL.from_single_file(f'{MODELS}/sdxl-vae-fp16-fix.safetensors', torch_dtype=torch.float16)
    p = StableDiffusionXLPipeline.from_single_file(f'{MODELS}/animagine-xl-4.0-opt.safetensors', vae=vae, torch_dtype=torch.float16, use_safetensors=True)
    p.scheduler = EulerAncestralDiscreteScheduler.from_config(p.scheduler.config)
    p.enable_model_cpu_offload(); p.vae.enable_slicing()
    return p


def cut(img):
    """The creature off its flat background (the largest piece, holes of background inside it taken out too), shrunk."""
    img = img.convert('RGB')
    a = np.asarray(img.resize((img.width // 4, img.height // 4), Image.BOX)).astype(np.int16)
    bg = C.flood_bg(a, 42)
    found, label = C.figures(~bg)
    if not found:
        return None
    m = label == max(found, key=lambda f: (label == f[2]).sum())[2]
    ref = np.median(np.array([a[0, 0], a[0, -1], a[-1, 0], a[-1, -1]]), axis=0)
    near = (np.abs(a - ref).sum(axis=2) <= 30) & m
    hf, hl = C.figures(near)
    for _, _, k in hf:
        if (hl == k).sum() >= 10:
            m &= hl != k
    m = m & np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)
    mask = Image.fromarray((m * 255).astype(np.uint8)).resize(img.size, Image.BILINEAR).filter(ImageFilter.GaussianBlur(1.6))
    box = mask.point(lambda v: 255 if v > 128 else 0).getbbox()
    if not box:
        return None
    col, mask = img.crop(box), mask.crop(box)
    s = SIZE / max(col.width, col.height)
    w, h = max(1, round(col.width * s)), max(1, round(col.height * s))
    out = col.resize((w, h), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 50, 2)).convert('RGBA')
    out.putalpha(mask.resize((w, h), Image.LANCZOS))
    return out


def main():
    sel = sys.argv[1] if len(sys.argv) > 1 else 'all'
    what = sys.argv[2] if len(sys.argv) > 2 else 'both'
    takes = sys.argv[3] if len(sys.argv) > 3 else 'ab'
    ms = [m for m in M if sel == 'all' or m[0] in sel.split(',')]
    os.makedirs(RAW, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    if what in ('paint', 'both'):
        import torch
        P, t0, n = None, time.time(), 0
        for i, m in enumerate(ms):
            for k, tk in enumerate(takes):
                f = os.path.join(RAW, f'{m[0]}_{tk}.png')
                if os.path.exists(f):
                    continue
                if P is None:
                    P = pipe()
                pos, neg = prompt(m)
                seed = 1000 + M.index(m) * 7 + ord(tk) * 131
                img = P(prompt=pos, negative_prompt=neg, width=832, height=832, num_inference_steps=26, guidance_scale=6.0, generator=torch.Generator('cpu').manual_seed(seed)).images[0]
                img.save(f); n += 1
                print(f'{i + 1}/{len(ms)} {m[0]}_{tk}  {(time.time() - t0) / n:.1f}s each', flush=True)
    if what in ('cut', 'both'):
        bad = []
        for m in ms:
            for tk in takes:
                f, o = os.path.join(RAW, f'{m[0]}_{tk}.png'), os.path.join(OUT, f'{m[0]}_{tk}.png')
                if not os.path.exists(f) or (os.path.exists(o) and os.path.getmtime(o) > os.path.getmtime(f)):
                    continue
                c = cut(Image.open(f))
                if c is None:
                    bad.append(f'{m[0]}_{tk}'); continue
                c.save(o, optimize=True)
        print('cut; failed:', bad)


if __name__ == '__main__':
    main()
