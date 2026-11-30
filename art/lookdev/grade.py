#!/usr/bin/env python3
"""Grade checks of direction §2.9.4 on rendered passes.
usage: grade.py rouge|jour <bg.png> [<stand.png>] [--overscan 1.1] [--plinth x,y (useful-frame fractions)]
Zones are measured on the useful frame (the central 1/overscan of the plate), in sRGB, with CIELAB."""
import sys, json
import numpy as np
from PIL import Image

def srgb_to_lab(rgb):
    c = np.asarray(rgb, dtype=np.float64) / 255.0
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    M = np.array([[0.4124564, 0.3575761, 0.1804375], [0.2126729, 0.7151522, 0.0721750], [0.0193339, 0.1191920, 0.9503041]])
    xyz = lin @ M.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 216 / 24389, np.cbrt(xyz), (24389 / 27 * xyz + 16) / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)

def lum(rgb):
    c = np.asarray(rgb, dtype=np.float64) / 255.0
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return lin @ np.array([0.2126, 0.7152, 0.0722])

def zone(img, fx, fy, r, ov):
    h, w = img.shape[:2]
    uw, uh = w / ov, h / ov
    x0, y0 = (w - uw) / 2, (h - uh) / 2
    cx, cy = x0 + fx * uw, y0 + fy * uh
    rr = max(2, int(r * uw))
    patch = img[int(cy - rr):int(cy + rr), int(cx - rr):int(cx + rr), :3].reshape(-1, 3)
    return patch.mean(0)

def hexc(c): return '#%02X%02X%02X' % tuple(int(round(v)) for v in c)

def main():
    args = sys.argv[1:]
    key, bgp = args[0], args[1]
    ov = 1.1
    if '--overscan' in args: ov = float(args[args.index('--overscan') + 1])
    bg = np.asarray(Image.open(bgp).convert('RGB')).astype(np.float64)
    out = {}
    Z = {
        'behind': (0.5, 0.36, .025), 'behind_low': (0.42, 0.45, .02),
        'edge_l': (0.03, 0.45, .015), 'edge_r': (0.97, 0.45, .015),
        'corner_tl': (0.02, 0.025, .012), 'corner_tr': (0.98, 0.025, .012),
        'corner_bl': (0.02, 0.975, .012), 'corner_br': (0.98, 0.975, .012),
        'top': (0.5, 0.04, .02), 'floor_front': (0.5, 0.95, .02),
        'arch': (0.15, 0.32, .02), 'arch_side': (0.3, 0.32, .015),
    }
    for k, (fx, fy, r) in Z.items():
        c = zone(bg, fx, fy, r, ov)
        L = srgb_to_lab(c)
        out[k] = {'hex': hexc(c), 'L': round(float(L[0]), 1), 'a': round(float(L[1]), 1), 'b': round(float(L[2]), 1), 'lum': round(float(lum(c)) * 100, 1)}
    if len(args) > 2 and not args[2].startswith('--'):
        st = np.asarray(Image.open(args[2]).convert('RGBA')).astype(np.float64)
        if '--plinth' in args:
            fx, fy = map(float, args[args.index('--plinth') + 1].split(','))
            c = zone(st, fx, fy, .006, ov)
            L = srgb_to_lab(c)
            out['plinth'] = {'hex': hexc(c), 'L': round(float(L[0]), 1), 'a': round(float(L[1]), 1), 'b': round(float(L[2]), 1)}
    for k, v in out.items(): print(f"{k:12s} {v['hex']}  L* {v['L']:5.1f}  a* {v['a']:5.1f}  b* {v['b']:5.1f}" + (f"  lum {v['lum']}%" if 'lum' in v else ''))
    targets = {'rouge': {'behind': '#6A1E18', 'edge_l': '#3F110E', 'edge_r': '#3F110E', 'corner_tl': '#1E0807..#2A0C0A', 'corner_tr': '#1E0807..#2A0C0A', 'floor_front': '#4A1512', 'plinth': 'L*>=85 a*<=6 b*<=14'},
               'jour': {'behind': '#F0ECE5', 'top': '#E6E1DA', 'corner_*': '>= #D8D3CB, lum >= 78%', 'arch': '+5..7% lum over arch_side'}}
    print('targets', json.dumps(targets.get(key, {}), ensure_ascii=False))
    if key == 'jour': print('arch lift %.1f%%' % (out['arch']['lum'] - out['arch_side']['lum']))

main()
