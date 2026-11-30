#!/usr/bin/env python3
"""Plate assembly for the v4 stand (direction §6.3).
  plates.py sujet --bg bg.png --bgs bgshadow.png --stand stand.png --out sujet.png [--comp comp.png]
      The stand plate plus its exact contact shadow (lookdev §10): the shadow is a black layer whose
      alpha is 1 − lum(bgshadow)/lum(bg) (sRGB values), so over the fond it reproduces the full render.
  plates.py resize in.png out.png W H           Lanczos resize
  plates.py encode in.png out_base [--q 62] [--lossless]   writes out_base.avif (10-bit) and out_base.webp
  plates.py crop0 --sujet plate.png --crop x,y,w,h --fond W,H --size w,h --out frame.png
      The first frame of « Le stand tourne » cut from the built sujet plate itself (crop given in fond pixels; the sujet
      has the fond's field of view), resampled on premultiplied alpha (no halo): the turn starts on the very plate.
  plates.py hue in.png out.png [--k .25]       hue-lock of the red studio (design « La laque vraie » §2.4): in OKLCH,
      pixels with C > .03 and H in 18–60° are pulled 75 % toward the brand hue 28.1°, and the dark ones keep
      C ≥ .055 (oxblood, never brown). Ivory (C < .03) and champagne (H ≈ 80°) are untouched. Alpha is kept.
"""
import sys, subprocess, json, os
import numpy as np
from PIL import Image

def load(p, mode='RGBA'): return np.asarray(Image.open(p).convert(mode)).astype(np.float64) / 255.0
def save(a, p):
    a = np.clip(a * 255.0 + 0.5, 0, 255).astype(np.uint8)
    Image.fromarray(a).save(p)

def lin(c): return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def srgb(c): return np.where(c <= 0.0031308, 12.92 * c, 1.055 * np.power(np.clip(c, 0, None), 1 / 2.4) - 0.055)

def gauss(a, sx, sy=None):
    """Gaussian blur of a (H, W[, C]) float array by its transfer function (edges reflected)."""
    sy = sx if sy is None else sy
    if sx <= 0 and sy <= 0: return a
    py, px = int(3 * sy) + 2, int(3 * sx) + 2
    pad = ((py, py), (px, px)) + ((0, 0),) * (a.ndim - 2)
    A = np.pad(a, pad, mode='reflect' if min(a.shape[:2]) > max(py, px) else 'edge')
    H, W = A.shape[:2]
    fy = np.fft.fftfreq(H)[:, None]; fx = np.fft.rfftfreq(W)[None, :]
    k = np.exp(-2 * np.pi ** 2 * (sy ** 2 * fy ** 2 + sx ** 2 * fx ** 2))
    if a.ndim == 3: k = k[..., None]
    out = np.fft.irfft2(np.fft.rfft2(A, axes=(0, 1)) * k, s=(H, W), axes=(0, 1))
    return out[py:H - py, px:W - px]

def rs(a, w, h, box=None, how=Image.BILINEAR):
    """Resize a float (H, W[, C]) array."""
    if a.ndim == 2: return np.asarray(Image.fromarray(a.astype(np.float32), 'F').resize((w, h), how, box=box)).astype(np.float64)
    return np.stack([rs(a[..., c], w, h, box, how) for c in range(a.shape[-1])], -1)

def grain_field(w, h, seed, size=0.62):
    """Unit-variance monochrome grain, about 1.3 px across (a sensor's noise seen through a lens)."""
    g = np.random.default_rng(seed).standard_normal((h, w))
    g = gauss(g, size)
    return g / g.std()

def grain_weight(v):
    """Grain shows in the mid-tones and the shadows' shoulder, less in deep blacks and in the whites."""
    return 0.45 + 0.55 * np.clip(4 * v * (1 - v), 0, 1) ** 0.6

def window_mask(w, h, win):
    """1 inside the rectangle (x0, y0, x1, y1), a smooth fall to 0 over fl, ft, fr, fb px before its left, top, right
    and bottom edges (one value: the same on the four sides)."""
    x0, y0, x1, y1 = win[:4]; f = list(win[4:]) + [win[4]] * 3
    fl, ft, fr, fb = f[:4]
    xs = np.arange(w)[None, :] + 0.5; ys = np.arange(h)[:, None] + 0.5
    sm = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
    return sm((xs - x0) / fl) * sm((x1 - xs) / fr) * sm((ys - y0) / ft) * sm((y1 - ys) / fb)

def floor_mirror(o, w, h):
    """The studio floor's soft mirror of the stand (render.js « refl » and « reflh »), as a premultiplied sRGB layer:
    faint (sheen at the contact, fading with the height of what is mirrored over `fade` metres), blurred with that
    height (a honed floor: 0.22 m of blur per metre, stretched 1.9 × along the view), never a sharp mirror."""
    R = load(o['--refl']); Hm = np.asarray(Image.open(o['--reflh']).convert('RGB')).astype(np.float64)
    hh, ww = R.shape[:2]
    Hm = (Hm[..., 0] + Hm[..., 1] / 255.0) / 255.0 * 4.0
    if Hm.shape != (hh, ww): Hm = rs(Hm, ww, hh)
    sheen = float(o.get('--sheen', 0.06)); fade = float(o.get('--fade', 0.55)); ppm = float(o.get('--ppm', 250)) * ww / w
    a = R[..., 3]
    wgt = sheen * np.exp(-Hm / fade) * a
    layer = np.concatenate([R[..., :3] * wgt[..., None], wgt[..., None]], -1)
    sig = [0.0, 1.2, 3.0, 7.0, 15.0, 30.0]
    sig = [v * ww / 1800 for v in sig]
    levels = [layer if v == 0 else gauss(layer, v, v * 1.9) for v in sig]
    # the blur each pixel wants: from the mirrored height, spread to where the blurred layer lands
    n = gauss(a, 14 * ww / 1800); hs = gauss(Hm * a, 14 * ww / 1800) / np.maximum(n, 1e-4)
    want = np.clip(hs * ppm * 0.22, 0.6 * ww / 1800, sig[-1])
    want = np.where(n > 1e-3, want, sig[-1])
    out = np.zeros_like(layer)
    for i in range(len(sig) - 1):
        lo, hi = max(sig[i], 0.3 * ww / 1800), sig[i + 1]
        t = np.clip((np.log(want) - np.log(lo)) / (np.log(hi) - np.log(lo)), 0, 1)
        m = ((want >= (sig[i] if i else 0)) & (want < hi)) if i < len(sig) - 2 else (want >= sig[i])
        out += np.where(m[..., None], levels[i] * (1 - t[..., None]) + levels[i + 1] * t[..., None], 0)
    return np.clip(rs(out, w, h), 0, 1) if (ww, hh) != (w, h) else np.clip(out, 0, 1)

def sujet(args):
    """Options (pass 2, « photographié »):
      --refl r.png --reflh h.png [--sheen .06 --fade .55 --ppm 250]   the floor's soft mirror, under the stand
      --window x0,y0,x1,y1,fl[,ft,fr,fb]  the floor shadow and the mirror fade out before this rectangle's edges (the turn's crop)
      --halo k[,sigma px]        halation: the stand's highlights bloom k (≈ .03) into a warm veil round them
      --grain s[,seed[,x,y,w,h,W,H]]   grain of σ = s/255 on the stand, from the plate's own field (seed; the box of a
                                 W × H plate this picture is cut from, so a frame carries its plate's grain)
      --soft s                   the lens: a Gaussian of s px on the finished plate
      --red k,c0,c1              the lacquer's daylight grade (red_grade) on the stand"""
    o = dict(zip(args[::2], args[1::2]))
    bg = load(o['--bg'], 'RGB'); bgs = load(o['--bgs'], 'RGB'); st = load(o['--stand'])
    if st.shape[:2] != bg.shape[:2]:
        raise SystemExit('size mismatch %s %s' % (st.shape, bg.shape))
    h, w = st.shape[:2]
    lw = np.array([0.2126, 0.7152, 0.0722])
    # the two room renders are 8-bit and dithered: their ratio is taken on lightly smoothed copies (the shadows are
    # soft), or a dark room's ±1 level would print noise in the shadow's alpha and colour
    sg = max(0.7, 1.5 * w / 3600)
    bgf, bgsf = gauss(bg, sg), gauss(bgs, sg)
    lb, ls = lin(bgf) @ lw, lin(bgsf) @ lw
    a = np.clip(1.0 - ls / np.maximum(lb, 1e-5), 0.0, 1.0)
    a[a < 0.012] = 0.0
    win = window_mask(w, h, [float(v) for v in o['--window'].split(',')]) if '--window' in o else None
    if win is not None: a = a * win
    # The shadow's colour (pass 2). A black layer of alpha a darkens every channel alike: in the red room, where the
    # stand hides the key's neutral spill but not the red washes, that printed a brown-grey shadow. The layer now aims
    # at the true shadow's colour (bgshadow) at that same depth: T = bgshadow scaled to the luminance of bg × (1 − a);
    # its alpha is the least that reaches T in every channel, a' = 1 − min(T / bg), its colour (T − bg (1 − a')) / a'.
    # In a neutral room T = bg (1 − a): the layer is the black one, unchanged.
    lumS = lambda c: c @ lw
    old = bgf * (1 - a[..., None])
    T = bgsf * (lumS(old) / np.maximum(lumS(bgsf), 1e-4))[..., None]
    if win is not None: T = old + (T - old) * win[..., None]
    T = np.where(a[..., None] > 0, np.clip(T, 0, 1), bgf)
    a2 = np.clip(1.0 - (T / np.maximum(bgf, 1e-4)).min(-1), 0.0, 1.0)
    a2 = np.where(a > 0, np.maximum(a2, 1e-4), 0.0)
    shadow_pm = np.clip(T - bgf * (1 - a2[..., None]), 0, 1) * (a2 > 0)[..., None]   # premultiplied colour of the layer
    a = a2
    sa = st[..., 3:4]
    srgb_st = st[..., :3]
    if '--red' in o:
        k, c0, c1 = [float(v) for v in o['--red'].split(',')]
        srgb_st = red_grade(srgb_st, k, c0, c1)
    if '--grain' in o:
        g = o['--grain'].split(','); sgm = float(g[0]) / 255.0; seed = int(g[1]) if len(g) > 1 else 11
        if len(g) > 2:
            x, y, cw, ch, PW, PH = [float(v) for v in g[2:8]]
            G = rs(grain_field(int(PW), int(PH), seed), w, h, box=(x, y, x + cw, y + ch), how=Image.LANCZOS)
        else: G = grain_field(w, h, seed)
        v = srgb_st @ lw
        srgb_st = np.clip(srgb_st + (sgm * G * grain_weight(v))[..., None], 0, 1)
    # under the stand: the floor's mirror over the shadow (black), premultiplied sRGB
    under_rgb = shadow_pm; under_a = a[..., None]
    if '--refl' in o:
        m = floor_mirror(o, w, h)
        if win is not None: m = m * win[..., None]
        under_rgb = m[..., :3] + under_rgb * (1 - m[..., 3:4]); under_a = m[..., 3:4] + under_a * (1 - m[..., 3:4])
    if '--halo' in o:
        hv = [float(v) for v in str(o['--halo']).split(',')]; k = hv[0]
        L = lin(st[..., :3]) @ lw * st[..., 3]
        glow = gauss(np.clip(L - 0.55, 0, None), hv[1] if len(hv) > 1 else 0.004 * w) * k / 0.45
        ha = np.clip(glow, 0, 0.2)[..., None]
        tint = np.array([1.0, 0.86, 0.74])
        under_rgb = tint * ha + under_rgb * (1 - ha); under_a = ha + under_a * (1 - ha)
    out_a = sa + under_a * (1 - sa)
    pm = srgb_st * sa + under_rgb * (1 - sa)
    if '--soft' in o:
        both = gauss(np.concatenate([pm, out_a], -1), float(o['--soft']))
        pm, out_a = np.clip(both[..., :3], 0, 1), np.clip(both[..., 3:4], 0, 1)
    # nothing is left under an alpha that rounds to zero (hidden colour costs bytes and can halo)
    out_a = np.where(out_a < 0.6 / 255.0, 0.0, out_a); pm = np.where(out_a > 0, pm, 0.0)
    rgb = np.where(out_a > 1e-6, pm / np.maximum(out_a, 1e-6), 0.0)
    # under a faint alpha (below 6 %; mixing back by 20 %) the colour is the neighbourhood's: a colour divided by a
    # near-zero alpha is noise, costly to encode and of no use
    smo = gauss(np.concatenate([pm, out_a], -1), max(1.5, 4.0 * w / 3600))
    col = np.where(smo[..., 3:4] > 1e-5, smo[..., :3] / np.maximum(smo[..., 3:4], 1e-5), 0.0)
    tmix = np.clip((out_a - 0.06) / 0.14, 0, 1)
    rgb = np.where(out_a > 0, col * (1 - tmix) + rgb * tmix, 0.0); pm = rgb * out_a
    out = np.concatenate([np.clip(rgb, 0, 1), out_a], -1)
    # ±½ level of dither on the soft alpha (the shadow's ramps and the mirror never band)
    rng = np.random.default_rng(5)
    soft_a = (out_a[..., 0] > 0.004) & (out_a[..., 0] < 0.996)
    out[..., 3] = np.clip(out[..., 3] + np.where(soft_a, (rng.random((h, w)) - 0.5) / 255.0, 0), 0, 1)
    out[..., :3] = np.where(np.round(out[..., 3:4] * 255) > 0, out[..., :3], 0.0)
    save(out, o['--out'])
    if '--comp' in o:
        comp = bg * (1 - out_a) + pm
        save(comp, o['--comp'])
    print('sujet', o['--out'], 'shadow max %.2f' % a.max())

def defocus(args):
    """plates.py defocus sujet.png depth.png out.png --pupil 0.7 --focus 34.7 --pxrad 7550 [--near 18 --far 50]
    The « flou » plate: the sharp sujet seen through a wide pupil focused behind the stand. Each pixel's circle of
    confusion comes from its depth (render.js « depth »): diameter = pupil × |1/d − 1/focus| × pxrad. The plate is
    convolved with discs (premultiplied, linear light: highlights bloom into discs and keep their energy) at a ladder of
    radii, and each pixel takes the level its own circle asks for: no stepped copies, no hard edge."""
    src, dep, dst = args[0], args[1], args[2]
    o = dict(zip(args[3::2], args[4::2]))
    pupil = float(o.get('--pupil', 0.7)); focus = float(o.get('--focus', 34.7)); pxrad = float(o.get('--pxrad', 7550))
    near = float(o.get('--near', 18)); far = float(o.get('--far', 50))
    a = load(src); H0, W0 = a.shape[:2]
    pm = np.concatenate([lin(a[..., :3]) * a[..., 3:4], a[..., 3:4]], -1)
    # the plate is soft by nature: it is computed at half size (--half 1), then enlarged
    half = o.get('--half', '0') == '1'
    if half: pm = rs(pm, W0 // 2, H0 // 2, how=Image.BOX); pxrad *= 0.5
    h, w = pm.shape[:2]
    a = np.concatenate([pm[..., :3], pm[..., 3:4]], -1)
    D = np.asarray(Image.open(dep).convert('RGB')).astype(np.float64)
    D = near + (D[..., 0] + D[..., 1] / 255.0) / 255.0 * (far - near)
    if D.shape != (h, w): D = rs(D, w, h)
    rad = 0.5 * pupil * np.abs(1 / D - 1 / focus) * pxrad
    # the circle each pixel asks for, spread to where its blur lands (weighted by coverage)
    cov = a[..., 3]
    n = gauss(cov, rad.mean()); want = gauss(rad * cov, rad.mean()) / np.maximum(n, 1e-4)
    want = np.where(n > 1e-3, want, np.median(rad[cov > 0.5]) if (cov > 0.5).any() else rad.mean())
    r0, r1 = max(1.0, np.percentile(want[n > 1e-3], 1) * 0.95), np.percentile(want[n > 1e-3], 99) * 1.05
    radii = np.linspace(r0, r1, 7)
    def disc(img, r):
        pad = int(r) + 3
        P = np.pad(img, ((pad, pad), (pad, pad), (0, 0)), mode='constant')
        H, W = P.shape[:2]
        yy, xx = np.mgrid[-pad:pad + 1, -pad:pad + 1]
        k = np.clip(r + 0.5 - np.hypot(xx, yy), 0, 1); k /= k.sum()
        K = np.zeros((H, W)); K[:k.shape[0], :k.shape[1]] = k; K = np.roll(K, (-pad, -pad), (0, 1))
        out = np.fft.irfft2(np.fft.rfft2(P, axes=(0, 1)) * np.fft.rfft2(K)[..., None], s=(H, W), axes=(0, 1))
        return out[pad:H - pad, pad:W - pad]
    levels = [disc(pm, r) for r in radii]
    out = np.zeros_like(pm)
    pos = np.clip((want - radii[0]) / (radii[-1] - radii[0]) * (len(radii) - 1), 0, len(radii) - 1 - 1e-6)
    i0 = np.floor(pos).astype(int); t = (pos - i0)[..., None]
    for i in range(len(radii) - 1):
        m = (i0 == i)[..., None]
        out += np.where(m, levels[i] * (1 - t) + levels[i + 1] * t, 0)
    out = np.clip(out, 0, None)
    if half: out = np.clip(rs(out, W0, H0, how=Image.BICUBIC), 0, None); h, w = H0, W0
    al = np.clip(out[..., 3:4], 0, 1)
    rgb = srgb(np.clip(np.where(al > 1e-6, out[..., :3] / np.maximum(al, 1e-6), 0), 0, 1))
    rng = np.random.default_rng(7)
    noise = (rng.random((h, w, 1)) + rng.random((h, w, 1)) - 1) / 255.0
    save(np.concatenate([np.clip(rgb + noise, 0, 1), np.clip(al + noise * (al > 0.003) * (al < 0.997), 0, 1)], -1), dst)
    print('defocus', dst, 'radii %.1f–%.1f px' % (radii[0], radii[-1]))

def finish(args):
    """plates.py finish in.png out.png [--grain s[,seed[,x,y,w,h,W,H]]] [--soft s] [--halo k]
    The room plates and the flat composites (fond, dock, poster): halation, the lens' softness, grain, dither."""
    src, dst = args[0], args[1]
    o = dict(zip(args[2::2], args[3::2]))
    im = Image.open(src); has_a = im.mode == 'RGBA'
    a = np.asarray(im.convert('RGBA')).astype(np.float64) / 255.0
    rgb = a[..., :3]; h, w = rgb.shape[:2]
    lw = np.array([0.2126, 0.7152, 0.0722])
    if '--halo' in o:
        k = float(o['--halo'])
        L = lin(rgb) @ lw
        glow = gauss(np.clip(L - 0.55, 0, None), 0.004 * w) * k / 0.45
        ha = np.clip(glow, 0, 0.2)[..., None]
        rgb = np.array([1.0, 0.86, 0.74]) * ha + rgb * (1 - ha)
    if '--red' in o:
        k, c0, c1 = [float(v) for v in o['--red'].split(',')]
        rgb = red_grade(rgb, k, c0, c1)
    if '--soft' in o: rgb = np.clip(gauss(rgb, float(o['--soft'])), 0, 1)
    if '--grain' in o:
        g = o['--grain'].split(','); sgm = float(g[0]) / 255.0; seed = int(g[1]) if len(g) > 1 else 23
        if len(g) > 2:
            x, y, cw, ch, PW, PH = [float(v) for v in g[2:8]]
            G = rs(grain_field(int(PW), int(PH), seed), w, h, box=(x, y, x + cw, y + ch), how=Image.LANCZOS)
        else: G = grain_field(w, h, seed)
        rgb = rgb + (sgm * G * grain_weight(rgb @ lw))[..., None]
    out = np.clip(rgb, 0, 1)
    save(np.concatenate([out, a[..., 3:4]], -1) if has_a else out, dst)
    print('finish', dst)

def resize(args):
    src, dst, W, H = args[0], args[1], int(args[2]), int(args[3])
    im = Image.open(src)
    im = im.resize((W, H), Image.LANCZOS)
    im.save(dst)

def encode(args):
    src, base = args[0], args[1]
    q = int(args[args.index('--q') + 1]) if '--q' in args else 62
    wq = int(args[args.index('--wq') + 1]) if '--wq' in args else 88
    lossless = '--lossless' in args
    here = os.path.dirname(os.path.abspath(__file__))
    subprocess.run(['node', os.path.join(here, 'encode.cjs'), src, base, str(q), str(wq), '1' if lossless else '0'], check=True)

def _oklab(rgb):
    l = lin(rgb)
    M1 = np.array([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]])
    M2 = np.array([[0.2104542553, 0.7936177850, -0.0040720468], [1.9779984951, -2.4285922050, 0.4505937099], [0.0259040371, 0.7827717662, -0.8086757660]])
    return np.cbrt(l @ M1.T) @ M2.T

def _from_oklab(lab):
    M2i = np.array([[1.0, 0.3963377774, 0.2158037573], [1.0, -0.1055613458, -0.0638541728], [1.0, -0.0894841775, -1.2914855480]])
    M1i = np.array([[4.0767416621, -3.3077115913, 0.2309699292], [-1.2684380046, 2.6097574011, -0.3413193965], [-0.0041960863, -0.7034186147, 1.7076147010]])
    l = (lab @ M2i.T) ** 3 @ M1i.T
    l = np.clip(l, 0, 1)
    return np.where(l <= 0.0031308, 12.92 * l, 1.055 * np.power(l, 1 / 2.4) - 0.055)

def red_grade(rgb, k, c0, c1):
    """The lacquer in daylight (pass 2): in OKLCH, reds (C > .05, H 12–60°) are pulled toward the brand hue 28.1° (k of the
    distance is kept) and their chroma rolls off from c0 to at most c1: oxblood, never tomato, no clipped channel."""
    lab = _oklab(rgb)
    L, A, B = lab[..., 0], lab[..., 1], lab[..., 2]
    C = np.hypot(A, B); H = np.degrees(np.arctan2(B, A))
    w = np.clip((C - 0.05) / 0.03, 0, 1) * np.clip((H - 8) / 6, 0, 1) * np.clip((62 - H) / 6, 0, 1)
    Hn = H + (28.1 + (H - 28.1) * k - H) * w
    t = np.clip(C - c0, 0, None) / (c1 - c0)
    Cn = np.where(C > c0, c0 + (c1 - c0) * t / (1 + t), C)
    Cn = C + (Cn - C) * w
    r = np.radians(Hn)
    return _from_oklab(np.stack([L, Cn * np.cos(r), Cn * np.sin(r)], -1))

def hue(args):
    src, dst = args[0], args[1]
    k = float(args[args.index('--k') + 1]) if '--k' in args else 0.25
    im = Image.open(src)
    has_a = im.mode in ('RGBA', 'LA')
    a = np.asarray(im.convert('RGBA')).astype(np.float64) / 255.0
    lab = _oklab(a[..., :3])
    L, A, B = lab[..., 0], lab[..., 1], lab[..., 2]
    C = np.hypot(A, B); H = np.degrees(np.arctan2(B, A))
    BR = 28.1
    # weights: chroma above .03 (soft from .02), hue in 18–60° (soft over 6° at both ends)
    wc = np.clip((C - 0.02) / 0.015, 0, 1)
    wh = np.clip((H - 12) / 6, 0, 1) * np.clip((66 - H) / 6, 0, 1)
    w = wc * wh
    H2 = BR + (H - BR) * k
    Hn = H + (H2 - H) * w
    # the dark reds keep their chroma (oxblood, not brown)
    floor = np.where(L < 0.30, 0.055, 0.0) * w
    C2 = np.maximum(C, np.minimum(floor, C * 1.8))
    r = np.radians(Hn)
    out = _from_oklab(np.stack([L, C2 * np.cos(r), C2 * np.sin(r)], -1))
    res = np.concatenate([out, a[..., 3:4]], -1) if has_a else out
    save(res, dst)
    print('hue', dst, 'pixels moved %.1f%%' % (100 * (w > 0.05).mean()))

def crop0(args):
    o = dict(zip(args[::2], args[1::2]))
    im = Image.open(o['--sujet']).convert('RGBA')
    x, y, w, h = map(float, o['--crop'].split(','))
    FW, FH = map(float, o['--fond'].split(','))
    ow, oh = map(int, o['--size'].split(','))
    k = im.size[0] / FW
    a = np.asarray(im).astype(np.float64) / 255.0
    pm = np.concatenate([a[..., :3] * a[..., 3:4], a[..., 3:4]], -1)
    box = (x * k, y * k, (x + w) * k, (y + h) * k)
    ch = [np.asarray(Image.fromarray(pm[..., c].astype(np.float32), 'F').resize((ow, oh), Image.LANCZOS, box=box)) for c in range(4)]
    out = np.clip(np.stack(ch, -1), 0, 1)
    al = out[..., 3:4]
    rgb = np.where(al > 1e-5, out[..., :3] / np.maximum(al, 1e-5), 0)
    save(np.concatenate([np.clip(rgb, 0, 1), al], -1), o['--out'])
    print('crop0', o['--out'], ow, oh)

if __name__ == '__main__':
    cmd, rest = sys.argv[1], sys.argv[2:]
    {'sujet': sujet, 'resize': resize, 'encode': encode, 'hue': hue, 'crop0': crop0, 'finish': finish, 'defocus': defocus}[cmd](rest)
