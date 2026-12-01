# Maison Mestier · the logo as vectors, rebuilt from the client's sheet (art/logo/charte-logo.webp, « logo sur les
# couleurs de la marque », 1600 × 1177). Run from anywhere:  python3 art/logo/build.py   (numpy, scipy, scikit-image,
# Pillow, potracer, fonttools, cairosvg). Writes art/logo/logo.json (every path, in the logo's units) and the SVGs of
# public/logo/. components/graphics/paths.ts carries the same geometry (copied by hand from logo.json, block LOGO).
#
# Method
#  1. The sheet shows the same lockup four times (ink on vergé, ivory on encre, sauge, cachet). Each instance is turned
#     into a coverage map (0 = ground, 1 = ink, projected on its own ground → ink colour axis), the three others are
#     registered on the first one to 1/20 px (phase correlation) and the four are averaged: the compression noise of
#     the webp falls by half and the anti-aliasing of four renders gives a better edge.
#  2. The brush M and the script « aison / estier » are separated (connected components), upsampled × 8 (bicubic),
#     softened (Gaussian, .4 sheet px) and traced with potrace (alphamax 1.2, opttolerance .5): the M at coverage .5, the
#     script at .30 (its strokes are 1.5–2 sheet px wide: a lower level keeps their measured ink, 2 240 sheet px²).
#  3. The vertical rule is measured (centre, width, ends) and set as a rectangle.
#  4. The tagline « MAISON DE MARKETING & ÉVÉNEMENTIEL 360 » is Poppins Regular (OFL, art/logo/OFL-poppins.txt), set
#     from the font's outlines at the measured cap height (12.56 sheet px) and each glyph centred on its own run of ink
#     in the sheet (the tracking of the sheet is not uniform).
#  5. The pen's line of the M (for the intro and every written state): the skeleton of the traced outline (Zhang),
#     walked foot → first crown → first valley → second crown → bowl → tail by shortest paths (each crown and the
#     valley is a hairpin: the pen goes up and returns on its own line), smoothed along its length (σ 6 units at the
#     turns, 40 elsewhere), resampled and fitted with centripetal Catmull–Rom cubics (M and C only).
#  6. Units: 1 sheet px = 6.25 units, origin at sheet (190, 225): the M is ≈ 1 937 × 1 488 units, like the old M.
import io, json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
import potrace, cairosvg
from skimage.registration import phase_cross_correlation
from skimage.morphology import skeletonize

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
SHEET = os.path.join(HERE, "charte-logo.webp")
K, OX, OY = 6.25, 190.0, 225.0          # sheet px → logo units
UP = 8                                   # trace upsampling

im = np.asarray(Image.open(SHEET).convert("RGB")).astype(float)

# ── 1. four instances → one coverage map
X0, Y0, X1, Y1 = 175, 210, 665, 525
PANELS = {  # offset of the panel, ground, ink (medians measured on the sheet)
    "verge": (0, 0, (0xF4, 0xF1, 0xEB), (0x17, 0x1C, 0x26)),
    "encre": (762, 0, (0x1D, 0x23, 0x33), (0xF2, 0xEE, 0xE9)),
    "sauge": (0, 513, (0x5E, 0x6B, 0x62), (0xF7, 0xF6, 0xF0)),
    "cachet": (762, 513, (0x8D, 0x2A, 0x25), (0xF4, 0xF0, 0xEB)),
}
maps = []
for ox, oy, bg, ink in PANELS.values():
    r = im[Y0 + oy:Y1 + oy, X0 + ox:X1 + ox]
    v = np.array(ink, float) - bg
    maps.append(((r - bg) @ v) / (v @ v))
ref = maps[0]
aligned = [ref] + [ndi.shift(m, phase_cross_correlation(ref, m, upsample_factor=20)[0], order=3) for m in maps[1:]]
cov = np.mean(aligned, 0)

# ── 2. components
lab, n = ndi.label(cov > 0.35)
sizes = ndi.sum(np.ones_like(cov), lab, range(1, n + 1))
objs = ndi.find_objects(lab)
m_lab = int(np.argmax(sizes)) + 1
rule_lab = next(i + 1 for i, o in enumerate(objs) if o[0].stop - o[0].start > 80 and o[1].stop - o[1].start < 6)
Mmask = ndi.binary_dilation(lab == m_lab, iterations=3)
Rmask = ndi.binary_dilation(lab == rule_lab, iterations=2)
up0 = ndi.zoom(cov, UP, order=3)
upM = ndi.gaussian_filter(up0, 0.4 * UP)
upS = ndi.gaussian_filter(up0, 0.4 * UP)
Mup = ndi.zoom(Mmask.astype(float), UP, order=0) > 0.5
Rup = ndi.zoom(Rmask.astype(float), UP, order=0) > 0.5
Tup = np.zeros_like(Mup); Tup[int((480 - Y0) * UP):] = True     # the tagline band (set from the font instead)


def trace(bits, turd):
    # potracer traces the False pixels as the shape (its bitmap is « white = 1 »): hand it the ground
    return potrace.Bitmap(~bits).trace(turdsize=turd, turnpolicy=potrace.POTRACE_TURNPOLICY_MINORITY,
                                      alphamax=1.2, opticurve=True, opttolerance=0.5)


def unit(x, y):  # trace pixel → logo units
    return ((x / UP + X0 - OX) * K, (y / UP + Y0 - OY) * K)


def fmt(v):
    s = f"{v:.1f}"
    return s[:-2] if s.endswith(".0") else s


def to_d(plist):
    out = []
    for c in plist:
        P = lambda p: " ".join(fmt(v) for v in unit(p.x, p.y))
        d = ["M" + P(c.start_point)]
        for s in c.segments:
            if s.is_corner: d.append("L" + P(s.c) + "L" + P(s.end_point))
            else: d.append("C" + P(s.c1) + " " + P(s.c2) + " " + P(s.end_point))
        out.append("".join(d) + "Z")
    return "".join(out)


M_D = to_d(trace(upM * Mup > 0.5, UP * UP * 4))
S_D = to_d(trace(upS * ~Mup * ~Rup * ~Tup > 0.30, UP * UP))

# ── 3. the rule
rc = cov * Rmask
prof = rc.sum(1); ys = np.where(prof > 0.5)[0]; cs = rc.sum(0)
rx = (cs * (np.arange(cov.shape[1]) + 0.5)).sum() / cs.sum() + X0
rw = cs.sum() / len(ys)
ry0 = ys[0] + Y0 + (1 - min(1, prof[ys[0] - 1] / prof[ys[0] + 2]))
ry1 = ys[-1] + Y0 + 1 - (1 - min(1, prof[ys[-1] + 1] / prof[ys[-1] - 2]))
RULE = {"x": round((rx - rw / 2 - OX) * K, 1), "y": round((ry0 - OY) * K, 1), "w": round(rw * K, 1), "h": round((ry1 - ry0) * K, 1)}

# ── 4. the tagline (Poppins Regular outlines)
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
TXT = "MAISON DE MARKETING & ÉVÉNEMENTIEL 360"
font = TTFont(os.path.join(HERE, "poppins-latin-400-normal.woff")); gs = font.getGlyphSet(); cmap = font.getBestCmap()
BASE, CAPY = 510.18, 497.62               # measured baseline and cap line of the tagline (sheet px, panel « vergé »)
k = (BASE - CAPY) / font["OS/2"].sCapHeight
band = np.asarray(Image.open(SHEET).convert("L")).astype(float)[495:512, 180:660]
bgv = np.median(band); tink = np.clip((bgv - band) / (bgv - band.min()), 0, 1); cols = tink.sum(0)
runs, i = [], 0
while i < len(cols):
    if cols[i] > 0.25:
        j = i
        while j < len(cols) and cols[j] > 0.25: j += 1
        wv = cols[i:j]; runs.append((wv * (np.arange(i, j) + 0.5)).sum() / wv.sum() + 180); i = j
    else: i += 1
chars = [c for c in TXT if c != " "]
assert len(runs) == len(chars), (len(runs), len(chars))
tag_pen = SVGPathPen(gs, fmt)
for c, cxr in zip(chars, runs):
    name = cmap[ord(c)]
    gp = SVGPathPen(gs); gs[name].draw(TransformPen(gp, (k * 10, 0, 0, -k * 10, 20, 300)))
    png = cairosvg.svg2png(bytestring=f'<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><path d="{gp.getCommands()}"/></svg>'.encode())
    al = np.asarray(Image.open(io.BytesIO(png)).convert("RGBA"))[..., 3].astype(float).sum(0)
    gx = ((al * (np.arange(400) + 0.5)).sum() / al.sum() - 20) / (k * 10)
    # sheet px → units, folded into the glyph's transform
    gs[name].draw(TransformPen(tag_pen, (k * K, 0, 0, -k * K, (cxr - gx * k - OX) * K, (BASE - OY) * K)))
TAG_D = tag_pen.getCommands()

# ── 5. the pen's line of the M
def raster(d, scale=1.0, pad=40):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{int(3000*scale)}" height="{int(1900*scale)}"><path transform="scale({scale})" d="{d}"/></svg>'
    a = np.asarray(Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode()))).convert("RGBA"))[..., 3]
    return a > 127

mask = raster(M_D)
skel = skeletonize(mask)
sy, sx = np.nonzero(skel)
pts = set(zip(sx.tolist(), sy.tolist()))
nbrs = lambda p: [(p[0] + dx, p[1] + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if (dx or dy) and (p[0] + dx, p[1] + dy) in pts]
ends = [p for p in pts if len(nbrs(p)) == 1]

def snap(x, y):  # the skeleton end nearest a sheet point
    ux, uy = (x - OX) * K, (y - OY) * K
    return min(ends, key=lambda p: (p[0] - ux) ** 2 + (p[1] - uy) ** 2)

import heapq
def route(a, b):
    dist = {a: 0.0}; prev = {}; h = [(0.0, a)]
    while h:
        dd, p = heapq.heappop(h)
        if p == b: break
        if dd > dist[p]: continue
        for q in nbrs(p):
            nd = dd + (1.4142 if q[0] != p[0] and q[1] != p[1] else 1.0)
            if nd < dist.get(q, 1e18): dist[q] = nd; prev[q] = p; heapq.heappush(h, (nd, q))
    out = [b]
    while out[-1] != a: out.append(prev[out[-1]])
    return out[::-1]

WAY_SHEET = [(197, 461), (392, 232), (288, 428), (497, 230), (441, 381)]   # foot, crown, valley, crown, tail
ways = [snap(*p) for p in WAY_SHEET]
edt = ndi.distance_transform_edt(mask)
E = lambda p: float(ndi.map_coordinates(edt, [[p[1]], [p[0]]], order=1)[0])
def arc(a):
    return np.r_[0, np.cumsum(np.hypot(*np.diff(a, axis=0).T))]
def cut(a, head, tail):  # drop `head` units at the start and `tail` at the end of a polyline
    s = arc(a); return a[(s >= head) & (s <= s[-1] - tail)]
def direction(a, at_end, n=300):  # the mean direction of the first / last n units, pointing outward
    s = arc(a)
    seg = a[s >= s[-1] - n] if at_end else a[s <= n][::-1]
    d = seg[-1] - seg[0]; return d / np.linalg.norm(d)
def march(p, d, keep):  # from p along d while the ink is at least `keep` × the radius at p deep
    r0 = E(p); q = p.copy()
    for _ in range(600):
        if r0 <= 0 or E(q + d * 2) < keep * r0: break
        q = q + d * 2
    return q
# the five strokes on the skeleton, their ends cut where the skeleton bends into the joins (spurs)
segs = [np.array(route(a, b), float) + 0.5 for a, b in zip(ways, ways[1:])]
s1 = cut(segs[0], 90, 460); s2 = cut(segs[1], 460, 340); s3 = cut(segs[2], 340, 460); s4 = cut(segs[3], 460, 0)
start = march(s1[0], direction(s1, False), 0.45)
def hairpin(a, b):  # the tip between stroke a (arriving) and stroke b (leaving): up the bisector of the two directions
    # each stroke runs on along its own centre line to where its ink thins; the tip is between the two
    ta = march(a[-1], direction(a, True), 0.42); tb = march(b[0], direction(b, False), 0.42)
    m = (ta + tb) / 2
    return m, (m if E(m) > 0.3 * min(E(ta), E(tb)) else ta)
j1, t1 = hairpin(s1, s2); j2, t2 = hairpin(s2, s3); j3, t3 = hairpin(s3, s4)
end = march(s4[-1], direction(s4, True), 0.5)
P = np.vstack([start[None], s1, t1[None], s2, t2[None], s3, t3[None], s4, end[None]])
tips = [t1, t2, t3]
# resample at 2 units, then smooth along the length with a σ that is small at the three hairpins and at the ends
seglen = arc(P)
S = np.arange(0, seglen[-1], 2.0)
R = np.c_[np.interp(S, seglen, P[:, 0]), np.interp(S, seglen, P[:, 1])]
turn_s = [S[int(np.argmin(np.hypot(*(R - t).T)))] for t in tips]
sig = np.full(len(S), 55.0)
for ts in turn_s + [0.0, S[-1]]:
    sig = np.minimum(sig, 5 + 50 * np.clip(np.abs(S - ts) / 240, 0, 1) ** 1.5)
Rs = np.empty_like(R)
for i in range(len(S)):
    w = np.exp(-0.5 * ((S - S[i]) / sig[i]) ** 2); w[np.abs(S - S[i]) > 3 * sig[i]] = 0
    Rs[i] = (w[:, None] * R).sum(0) / w.sum()
Rs[0], Rs[-1] = R[0], R[-1]
for ts, t in zip(turn_s, tips): Rs[int(np.argmin(np.abs(S - ts)))] = t   # the hairpins reach their tips
# Douglas–Peucker then centripetal Catmull–Rom → cubic Béziers
def dp(pts, eps):
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]; ab = b - a; n = np.linalg.norm(ab) + 1e-9
    v = pts - a; d = np.abs(ab[0] * v[:, 1] - ab[1] * v[:, 0]) / n
    i = int(np.argmax(d))
    if d[i] > eps: return np.vstack([dp(pts[:i + 1], eps)[:-1], dp(pts[i:], eps)])
    return np.vstack([a, b])
Q = dp(Rs, 1.2)
def crom(Q):
    out = [f"M{fmt(Q[0][0])} {fmt(Q[0][1])}"]
    E = np.vstack([2 * Q[0] - Q[1], Q, 2 * Q[-1] - Q[-2]])
    for i in range(1, len(E) - 2):
        p0, p1, p2, p3 = E[i - 1], E[i], E[i + 1], E[i + 2]
        t01 = np.linalg.norm(p1 - p0) ** 0.5 + 1e-6; t12 = np.linalg.norm(p2 - p1) ** 0.5 + 1e-6; t23 = np.linalg.norm(p3 - p2) ** 0.5 + 1e-6
        m1 = (p2 - p1 + t12 * ((p1 - p0) / t01 - (p2 - p0) / (t01 + t12)))
        m2 = (p2 - p1 + t12 * ((p3 - p2) / t23 - (p3 - p1) / (t12 + t23)))
        c1 = p1 + m1 / 3; c2 = p2 - m2 / 3
        out.append("C" + " ".join(fmt(v) for v in (*c1, *c2, *p2)))
    return "".join(out)
TRAIT_D = crom(Q)
trait_len = float(np.hypot(*np.diff(Rs, axis=0).T).sum())

# how wide the pen must be to cover the whole outline: the farthest ink pixel from the line, ×2, + margin
line_mask = np.ones_like(mask)
for x, y in Rs.astype(int): line_mask[np.clip(y, 0, mask.shape[0] - 1), np.clip(x, 0, mask.shape[1] - 1)] = 0
dl = ndi.distance_transform_edt(line_mask)
trait_w = int(np.ceil(2 * dl[mask].max())) + 6
# the widest point of the ink: the largest inscribed circle
wy, wx = np.unravel_index(np.argmax(edt), edt.shape)
WIDE = {"x": float(wx) + 0.5, "y": float(wy) + 0.5, "r": round(float(edt.max()), 1)}

ys_, xs_ = np.nonzero(mask)
BOX = {"x": int(xs_.min()), "y": int(ys_.min()), "w": int(xs_.max() - xs_.min() + 1), "h": int(ys_.max() - ys_.min() + 1)}
sm = raster(S_D); sy_, sx_ = np.nonzero(sm)
SBOX = {"x": int(sx_.min()), "y": int(sy_.min()), "w": int(sx_.max() - sx_.min() + 1), "h": int(sy_.max() - sy_.min() + 1)}
tm = raster(TAG_D); ty_, tx_ = np.nonzero(tm)
TBOX = {"x": int(tx_.min()), "y": int(ty_.min()), "w": int(tx_.max() - tx_.min() + 1), "h": int(ty_.max() - ty_.min() + 1)}

# the script split in its two lines (« aison » above y = 330 sheet px, « estier » below): for staging
def split_lines(d):
    subs = ["M" + s for s in d.split("M") if s]
    top, bot = [], []
    for s in subs:
        ys = [float(v) for v in s.replace("C", " ").replace("L", " ").replace("M", " ").replace("Z", " ").split()[1::2]]
        (top if np.mean(ys) < (330 - OY) * K else bot).append(s)
    return "".join(top), "".join(bot)
AISON, ESTIER = split_lines(S_D)

out = {
    "units": "1 sheet px = 6.25 units; origin sheet (190, 225)",
    "m": M_D, "trait": TRAIT_D, "traitWidth": trait_w, "traitLength": round(trait_len), "wide": WIDE, "box": BOX,
    "aison": AISON, "estier": ESTIER, "scriptBox": SBOX, "rule": RULE, "tagline": TAG_D, "taglineBox": TBOX,
    "turns": [[round(float(v), 1) for v in p] for p in [Rs[0], *tips, Rs[-1]]],
}
json.dump(out, open(os.path.join(HERE, "logo.json"), "w"), indent=1)

# ── 6. the SVGs (single colour, currentColor)
def svg(vb, body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" role="img" aria-label="{title}">'
            f'<title>{title}</title><g fill="currentColor">{body}</g></svg>\n')
pad = 24
mvb = f"{BOX['x'] - pad} {BOX['y'] - pad} {BOX['w'] + 2 * pad} {BOX['h'] + 2 * pad}"
rule = f'<rect x="{RULE["x"]}" y="{RULE["y"]}" width="{RULE["w"]}" height="{RULE["h"]}"/>'
lx1 = max(BOX["x"] + BOX["w"], SBOX["x"] + SBOX["w"])
lvb = f"{BOX['x'] - pad} {BOX['y'] - pad} {lx1 - BOX['x'] + 2 * pad} {BOX['h'] + 2 * pad}"
tx1 = max(lx1, TBOX["x"] + TBOX["w"]); ty1 = TBOX["y"] + TBOX["h"]
tvb = f"{BOX['x'] - pad} {BOX['y'] - pad} {tx1 - BOX['x'] + 2 * pad} {ty1 - BOX['y'] + 2 * pad}"
os.makedirs(os.path.join(ROOT, "public/logo"), exist_ok=True)
files = {
    "maison-mestier-monogramme.svg": svg(mvb, f'<path d="{M_D}"/>', "Maison Mestier"),
    "maison-mestier-logo.svg": svg(lvb, f'<path d="{M_D}"/>{rule}<path d="{S_D}"/>', "Maison Mestier"),
    "maison-mestier-logo-signature.svg": svg(tvb, f'<path d="{M_D}"/>{rule}<path d="{S_D}"/><path d="{TAG_D}"/>',
                                             "Maison Mestier, maison de marketing et événementiel 360"),
}
for name, body in files.items():
    open(os.path.join(ROOT, "public/logo", name), "w").write(body)
print(json.dumps({k: v for k, v in out.items() if k in ("traitWidth", "traitLength", "wide", "box", "scriptBox", "rule", "taglineBox", "turns")}))
print({k: len(v) for k, v in files.items()})

# ── 7. components/graphics/paths.ts: the block between the LOGO markers is rewritten from logo.json
TS = os.path.join(ROOT, "components/graphics/paths.ts")
B = BOX; H = round(B["w"] * 1512 / 1938, 2); VY = round(B["y"] + B["h"] / 2 - H / 2, 2)
lock_x1 = max(B["x"] + B["w"], SBOX["x"] + SBOX["w"])
sig_x1 = max(lock_x1, TBOX["x"] + TBOX["w"]); sig_y1 = TBOX["y"] + TBOX["h"]
block = f'''// <LOGO> generated by art/logo/build.py from the client's sheet (art/logo/charte-logo.webp): do not edit by hand.
/** The logo's units: 1 px of the sheet = 6.25 units. The brush M is {B["w"]} × {B["h"]} units. */
/** viewBox of the brush M: its box, padded top and bottom to the house ratio 1938 / 1512 (every M box of the site). */
export const LOGO_M_VIEWBOX = "{B["x"]} {VY} {B["w"]} {H}";
export const LOGO_M_BOX = {{ x: {B["x"]}, y: {VY}, w: {B["w"]}, h: {H} }} as const;
export const LOGO_M_RATIO = {B["w"]} / {H};
/** The brush M, one filled outline (two counters). */
export const LOGO_M_PATH = "{M_D}";
/** The pen's line of the brush M, in writing order: foot → first crown (hairpin) → valley (hairpin) → second crown
 *  (hairpin) → bowl → tail. M and C only (the intro samples it). Length ≈ {round(trait_len)} units. */
export const LOGO_M_TRAIT = "{TRAIT_D}";
/** Stroke width at which LOGO_M_TRAIT covers the whole outline (measured {trait_w - 6}, +6 of margin). */
export const LOGO_M_TRAIT_WIDTH = {trait_w};
/** The widest point of the ink (centre and radius of the largest inscribed circle): the door grows about it. */
export const LOGO_M_WIDE = {{ x: {WIDE["x"]}, y: {WIDE["y"]}, r: {WIDE["r"]} }} as const;
/** The fine rule right of the M, and the script « aison » / « estier » (fills). */
export const LOGO_RULE = {{ x: {RULE["x"]}, y: {RULE["y"]}, w: {RULE["w"]}, h: {RULE["h"]} }} as const;
export const LOGO_AISON = "{AISON}";
export const LOGO_ESTIER = "{ESTIER}";
export const LOGO_SCRIPT_BOX = {{ x: {SBOX["x"]}, y: {SBOX["y"]}, w: {SBOX["w"]}, h: {SBOX["h"]} }} as const;
/** « MAISON DE MARKETING & ÉVÉNEMENTIEL 360 » (Poppins Regular outlines, OFL). */
export const LOGO_TAGLINE = "{TAG_D}";
/** The lockup (M + rule + script) and the signature (+ tagline), as viewBoxes with 24 units of air. */
export const LOGO_LOCKUP_VIEWBOX = "{B["x"] - 24} {B["y"] - 24} {lock_x1 - B["x"] + 48} {B["h"] + 48}";
export const LOGO_SIGNATURE_VIEWBOX = "{B["x"] - 24} {B["y"] - 24} {sig_x1 - B["x"] + 48} {sig_y1 - B["y"] + 48}";
// </LOGO>'''
src = open(TS).read()
a, b = src.find("// <LOGO>"), src.find("// </LOGO>")
if a >= 0 and b >= 0: src = src[:a] + block + src[b + len("// </LOGO>"):]
else: src = src.rstrip("\n") + "\n\n" + block + "\n"
open(TS, "w").write(src)

# ── 8. the brand files that carry the mark as pictures
#   public/charte/monogramme-{encre,ivoire}.svg  the brush M, in the old box « 141 69 1938 1512 » (same ratio): every
#                                                reader of these files (menu window, showcase, og-cards) keeps working
#   public/charte/signature-{encre,ivoire}.svg   the lockup
#   public/graphics/monogramme.svg               the M as the mask of Monogram « fenetre » (LOGO_M_VIEWBOX)
#   app/icon.svg, public/charte/favicon.svg      the ivory M on the Maison red squircle (art/logo/icon-ground.svg)
#   app/apple-icon.png                           180 px, full-bleed red with the room's soft key light
import re as _re
INK, IVORY, RED = "#1C2333", "#EDE6D8", "#8E2A23"
def shift_d(d, dx, dy):  # absolute M/L/C/H/V/Z path → translated
    out, cmd, i = [], None, 0
    toks = _re.findall(r"[MLCHVZ]|-?\d*\.?\d+", d)
    nums = []
    def flush():
        if cmd is None: return
        if cmd in "MLC":
            for j in range(0, len(nums), 2): nums[j] = nums[j] + dx; nums[j + 1] = nums[j + 1] + dy
        elif cmd == "H": nums[:] = [v + dx for v in nums]
        elif cmd == "V": nums[:] = [v + dy for v in nums]
        out.append(cmd + " ".join(fmt(v) for v in nums))
    for t in toks:
        if t in "MLCHVZ":
            flush(); cmd = t; nums = []
            if t == "Z": out.append("Z"); cmd = None
        else: nums.append(float(t))
    flush()
    return "".join(out)
DX, DY = 141 - B["x"], 69 - VY
m_old_box = shift_d(M_D, DX, DY)
for tone, col in (("encre", INK), ("ivoire", IVORY)):
    open(os.path.join(ROOT, f"public/charte/monogramme-{tone}.svg"), "w").write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="141 69 1938 1512" width="646" height="504"><path fill="{col}" d="{m_old_box}"/></svg>\n')
    lvb = f"{B['x'] - 24} {B['y'] - 24} {lock_x1 - B['x'] + 48} {B['h'] + 48}"
    w_, h_ = lock_x1 - B["x"] + 48, B["h"] + 48
    open(os.path.join(ROOT, f"public/charte/signature-{tone}.svg"), "w").write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{lvb}" width="{w_}" height="{h_}"><g fill="{col}"><path d="{M_D}"/>{rule}<path d="{S_D}"/></g></svg>\n')
os.makedirs(os.path.join(ROOT, "public/graphics"), exist_ok=True)
open(os.path.join(ROOT, "public/graphics/monogramme.svg"), "w").write(
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{B["x"]} {VY} {B["w"]} {H}" width="{B["w"]}" height="{round(H)}"><path d="{M_D}"/></svg>\n')
# the icon: the M 46 / 64 wide, centred on its box (a breath lower: the crowns carry the eye up)
ground = open(os.path.join(HERE, "icon-ground.svg")).read()
ground = _re.search(r'<path fill="#8E2A23" d="[^"]+"/>', ground).group(0)
sc = 46 / B["w"]; tx = 32 - (B["x"] + B["w"] / 2) * sc; ty = 32.6 - (B["y"] + B["h"] / 2) * sc
icon = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><title>Maison Mestier</title>{ground}'
        f'<style>@media (max-width:24px){{.m{{stroke:{IVORY};stroke-width:40px;stroke-linejoin:round}}}}</style>'
        f'<path class="m" fill="{IVORY}" transform="translate({tx:.2f} {ty:.2f}) scale({sc:.5f})" d="{M_D}"/></svg>\n')
open(os.path.join(ROOT, "app/icon.svg"), "w").write(icon)
open(os.path.join(ROOT, "public/charte/favicon.svg"), "w").write(icon)
sa = 116 / B["w"]; atx = 90 - (B["x"] + B["w"] / 2) * sa; aty = 91.5 - (B["y"] + B["h"] / 2) * sa
apple = (f'<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180"><defs>'
         f'<radialGradient id="k" cx="14%" cy="-6%" r="110%"><stop offset="0" stop-color="#FFC8B4" stop-opacity=".16"/>'
         f'<stop offset=".62" stop-color="#FFC8B4" stop-opacity="0"/></radialGradient>'
         f'<radialGradient id="f" cx="50%" cy="128%" r="95%"><stop offset="0" stop-color="#3F110E" stop-opacity=".5"/>'
         f'<stop offset=".64" stop-color="#3F110E" stop-opacity="0"/></radialGradient></defs>'
         f'<rect width="180" height="180" fill="{RED}"/><rect width="180" height="180" fill="url(#f)"/><rect width="180" height="180" fill="url(#k)"/>'
         f'<path fill="{IVORY}" transform="translate({atx:.2f} {aty:.2f}) scale({sa:.5f})" d="{M_D}"/></svg>')
png = cairosvg.svg2png(bytestring=apple.encode())
Image.open(io.BytesIO(png)).convert("RGB").save(os.path.join(ROOT, "app/apple-icon.png"), optimize=True)
