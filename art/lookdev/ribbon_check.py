#!/usr/bin/env python3
"""Ribbon separation (direction §2.9.4, rouge): along the ribbon silhouette, the brightest lacquer within
k px inside vs the mean of the room within k px outside; reports the share of silhouette pixels where
ΔL* ≥ 25. Works at half resolution. usage: ribbon_check.py <composite.png> <mask.png>"""
import sys
import numpy as np
from PIL import Image

def lab_L(rgb):
    c = rgb / 255.0
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    Y = lin @ np.array([0.2126, 0.7152, 0.0722])
    f = np.where(Y > 216 / 24389, np.cbrt(Y), (24389 / 27 * Y + 16) / 116)
    return 116 * f - 16

def shift(a, dy, dx, fill):
    out = np.full_like(a, fill)
    H, W = a.shape
    out[max(0, dy):H + min(0, dy), max(0, dx):W + min(0, dx)] = a[max(0, -dy):H + min(0, -dy), max(0, -dx):W + min(0, -dx)]
    return out

comp = Image.open(sys.argv[1]).convert('RGB'); mask = Image.open(sys.argv[2]).convert('RGBA')
size = (comp.width // 2, comp.height // 2)
comp = np.asarray(comp.resize(size, Image.BILINEAR)).astype(float)
m = np.asarray(mask.resize(size, Image.NEAREST)).astype(int)
rib = (m[..., 0] > 200) & (m[..., 2] < 40) & (m[..., 1] < 160) & (m[..., 3] > 128)
anything = m[..., 3] > 128
L = lab_L(comp)
k = 5
edge = rib & ~(shift(rib, 1, 0, False) & shift(rib, -1, 0, False) & shift(rib, 0, 1, False) & shift(rib, 0, -1, False))
maxin = np.full(L.shape, -1.0); bgsum = np.zeros(L.shape); bgcnt = np.zeros(L.shape)
Lr = np.where(rib, L, -1.0); Lb = np.where(~anything, L, 0.0); B = (~anything).astype(float)
for dy in range(-k, k + 1):
    for dx in range(-k, k + 1):
        maxin = np.maximum(maxin, shift(Lr, dy, dx, -1.0))
        bgsum += shift(Lb, dy, dx, 0.0); bgcnt += shift(B, dy, dx, 0.0)
sel = edge & (bgcnt > 3)
d = maxin[sel] - bgsum[sel] / bgcnt[sel]
print('silhouette px next to the room: %d · share with ΔL* ≥ 25: %.1f %% · median ΔL* %.1f' % (sel.sum(), 100 * (d >= 25).mean(), np.median(d)))
if len(sys.argv) > 3:
    vis = comp.copy() * 0.6
    ys, xs = np.nonzero(sel)
    ok = d >= 25
    for (y, x, g) in zip(ys, xs, ok):
        vis[max(0, y - 1):y + 2, max(0, x - 1):x + 2] = (40, 230, 90) if g else (255, 40, 200)
    Image.fromarray(vis.astype(np.uint8)).save(sys.argv[3])
