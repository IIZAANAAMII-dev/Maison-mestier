#!/usr/bin/env python3
"""Hand-off checks for « Replier » (lead note 1, direction §2.9.5):
  1. frame 0 vs the jour plates zoomed about the counter point (the stand region must match);
  2. the last frame, cover-cropped to 3:2, vs dock-l / dock-m (target mean difference ≤ 8/255).
usage: verify.py <work-dir>  (expects final/raw/jour-{l,p}-comp.png and seq/raw/*.png)"""
import json, os, sys
import numpy as np
from PIL import Image
REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
V4 = os.path.join(REPO, 'public', 'seuil', 'v4')
work = sys.argv[1]
man = json.load(open(os.path.join(V4, 'replier.json')))

def decode(path):
    import subprocess
    out = path + '.png'
    subprocess.run(['node', '-e', f"require('{REPO}/node_modules/sharp')('{path}').png().toFile('{out}')"], check=True)
    return Image.open(out).convert('RGB')

for ori, ov in (('l', 1.1), ('p', 1.08)):
    m = man[ori]; W, H = m['size']; n = m['frames']
    A = json.load(open(os.path.join(V4, f'annotations-{ori}.json')))
    comp = Image.open(os.path.join(work, 'final', 'raw', f'jour-{ori}-comp.png')).convert('RGB')
    sujet = Image.open(os.path.join(work, 'final', 'raw', f'jour-{ori}-sujet.png')).convert('RGBA')
    cw, ch = comp.size
    box = (round((cw - cw / ov) / 2), round((ch - ch / ov) / 2), round((cw + cw / ov) / 2), round((ch + ch / ov) / 2))
    useful = comp.crop(box).resize((W, H), Image.LANCZOS)
    alpha = sujet.crop(box).resize((W, H), Image.LANCZOS).split()[3]
    # counter point: fond px → useful-frame px at W × H
    fw, fh = A['frame']; ux, uy, uw, uh = A['useful']['x'], A['useful']['y'], A['useful']['w'], A['useful']['h']
    cx = (A['counter'][0] - ux) / uw * W; cy = (A['counter'][1] - uy) / uh * H
    k = m['start']['sujetScale']
    # zoom about (cx, cy): out(x) = c + k (in − c)  ⇒ in = c + (out − c)/k
    zoom = lambda im: im.transform((W, H), Image.AFFINE, (1 / k, 0, cx - cx / k, 0, 1 / k, cy - cy / k), Image.BICUBIC)
    zu, za = np.asarray(zoom(useful)).astype(float), np.asarray(zoom(alpha)).astype(float) / 255
    f0 = np.asarray(Image.open(os.path.join(work, 'seq', 'raw', f'{ori}-00.png')).convert('RGB')).astype(float)
    d = np.abs(zu - f0).mean(-1)
    stand = za > 0.5
    print(f'{ori}: frame 0 vs jour plates ×{k} about the counter: stand region mean |Δ| = {d[stand].mean():.1f}/255, whole frame {d.mean():.1f}/255')
    last = Image.open(os.path.join(work, 'seq', 'raw', f'{ori}-{n - 1:02d}.png')).convert('RGB')
    dock_name = m['end']['dock']
    dw, dh = (1600, 1066) if dock_name == 'dock-l' else (1050, 700)
    if W / H > dw / dh:
        cwid = H * dw / dh; crop = last.crop((round((W - cwid) / 2), 0, round((W + cwid) / 2), H))
    else:
        chei = W * dh / dw; crop = last.crop((0, round((H - chei) / 2), W, round((H + chei) / 2)))
    crop = np.asarray(crop.resize((dw, dh), Image.LANCZOS)).astype(float)
    dock = np.asarray(decode(os.path.join(V4, dock_name + '.avif'))).astype(float)
    print(f'{ori}: last frame (3:2 cover crop) vs {dock_name}: mean |Δ| = {np.abs(crop - dock).mean():.1f}/255 (target ≤ 8)')
