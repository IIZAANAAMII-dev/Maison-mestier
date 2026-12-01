# « La galerie, un monde »: the depth maps of the eight atelier photographs (spec §8, assets.md §1). Offline, never shipped.
#
#   python3 -I art/galerie/profondeur.py [model.onnx] [review_dir]
#
# model.onnx: Depth Anything V2 Small, depth_anything_v2_vits_dynamic.onnx (fabio-sim/Depth-Anything-ONNX, release v2.0.0,
# Apache-2.0), default art/galerie/.cache/depth_anything_v2_vits_dynamic.onnx (git-ignored). Needs numpy, Pillow, onnxruntime.
# review_dir (optional): also writes the parallax test frames and GIF there.
#
# Writes art/galerie/<slug>-z.png (16-bit, 756 × 504, plane removed, normalised; <slug>-m-z.png for a phone picture that
# differs), the lossless masters art/galerie/atlas-l.png / atlas-m.png, art/galerie/profondeur-revue.jpg,
# public/galerie/profondeur/atlas-l.webp, atlas-m.webp (phones, only if a phone picture differs; encoded by encode.cjs
# with the repository's sharp) and profondeur.json.
import hashlib, json, os, re, subprocess, sys, time
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
PUBLIC = os.path.join(REPO, "public")
OUT = os.path.join(PUBLIC, "galerie", "profondeur")
MODEL = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, ".cache", "depth_anything_v2_vits_dynamic.onnx")
REVIEW = sys.argv[2] if len(sys.argv) > 2 else None

W, H = 756, 504              # model input: 54 × 36 patches of 14 px (3:2)
CW, CH = 312, 208            # the atlas cell (3:2, unpadded); atlas 2 × 4 cells = 624 × 832
FLOOR = 2.5                  # model units: a picture flatter than this stays flat
SIGMA = 1.2 * CW / 320       # σ 1.2 px at 320 px wide
SIGMA_PLANS = 2.0            # hand-made planes: soft edges

SET = json.load(open(os.path.join(HERE, "sujets.json")))["cards"]

# ── the exact pictures the ring draws (lib/pavillon.ts: atelierPlate[slug].window / .windowMobile) ──────────────────
src = open(os.path.join(REPO, "lib", "pavillon.ts"), encoding="utf-8").read()
art_of = dict((s, a) for a, s in re.findall(r'plate\("([\w-]+)",\s*"([\w-]+)"', src))
def pictures(slug):
    l = m = "/metiers/v4/" + art_of[slug] + ".webp"
    if slug == "stands-salons":                      # the dock renders (the « Replier » hand-off)
        l = re.search(r'stands\.window\s*=\s*\{\s*webp:\s*"([^"]+)"', src).group(1)
        m = re.search(r'stands\.windowMobile\s*=\s*\{\s*webp:\s*"([^"]+)"', src).group(1)
    return l, m

def cover32(im):
    """The 3:2 cover crop exactly as drawTile() makes it (float source rectangle)."""
    iw, ih = im.size; ta = 1.5
    if iw / ih > ta: sw = ih * ta; return (iw - sw) / 2, 0, (iw - sw) / 2 + sw, ih
    sh = iw / ta; return 0, (ih - sh) / 2, iw, (ih - sh) / 2 + sh

def photo(url, w, h):
    im = Image.open(os.path.join(PUBLIC, url.lstrip("/"))).convert("RGB")
    return im.resize((w, h), Image.LANCZOS, box=cover32(im))

# ── the model ──────────────────────────────────────────────────────────────────────────────────────────────────
import onnxruntime as ort
so = ort.SessionOptions(); so.intra_op_num_threads = 2          # the machine is shared
sess = ort.InferenceSession(MODEL, so, providers=["CPUExecutionProvider"])
SHA = hashlib.sha256(open(MODEL, "rb").read()).hexdigest()
MEAN = np.array([0.485, 0.456, 0.406], np.float32); STD = np.array([0.229, 0.224, 0.225], np.float32)

def model_depth(im):
    x = ((np.asarray(im, np.float32) / 255 - MEAN) / STD).transpose(2, 0, 1)[None].astype(np.float32)
    return np.squeeze(sess.run(None, {sess.get_inputs()[0].name: x})[0]).astype(np.float64)  # inverse depth: large = near

def remove_plane(d):
    """Fit z = a·x + b·y + c over the whole map, subtract it, add back its mean (ruling 4)."""
    h, w = d.shape
    yy, xx = np.mgrid[0:h, 0:w]; xx = xx / (w - 1) - .5; yy = yy / (h - 1) - .5
    A = np.stack([xx.ravel(), yy.ravel(), np.ones(xx.size)], 1)
    coef, *_ = np.linalg.lstsq(A, d.ravel(), rcond=None)
    plane = (A @ coef).reshape(h, w)
    return d - plane + plane.mean(), coef

def normalise(d):
    p1, p99 = np.percentile(d, 1), np.percentile(d, 99)
    return np.clip((d - p1) / max(p99 - p1, FLOOR), 0, 1), p99 - p1

def gauss(a, sigma):
    """Gaussian blur of a float map (Pillow's blur on 16-bit-equivalent precision via two 8-bit halves is lossy; do it here)."""
    r = int(np.ceil(3 * sigma)); k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2); k /= k.sum()
    p = np.pad(a, r, mode="edge")
    p = np.apply_along_axis(lambda v: np.convolve(v, k, "valid"), 1, p)
    return np.apply_along_axis(lambda v: np.convolve(v, k, "valid"), 0, p)

def resize_f(a, w, h):
    return np.asarray(Image.fromarray(a.astype(np.float32), "F").resize((w, h), Image.LANCZOS, reducing_gap=None), np.float64)

def plans_digital():
    """The hand-made planes of « Sites et applications » (digital-plans.svg), at the model's size."""
    svg = open(os.path.join(HERE, "digital-plans.svg"), encoding="utf-8").read()
    vb = [float(v) for v in re.search(r'viewBox="([^"]+)"', svg).group(1).split()]
    S = 4; im = Image.new("L", (W * S, H * S), 0); dr = ImageDraw.Draw(im)
    sx, sy = W * S / vb[2], H * S / vb[3]
    for tag in re.findall(r"<rect\b[^>]*>", svg):
        a = dict(re.findall(r'([\w-]+)="([^"]*)"', tag))
        if "data-z" not in a: continue
        x, y, w, h, rx = (float(a.get(k, 0)) for k in ("x", "y", "width", "height", "rx"))
        dr.rounded_rectangle([x * sx, y * sy, (x + w) * sx - 1, (y + h) * sy - 1], radius=rx * sx, fill=round(float(a["data-z"]) * 255))
    return np.asarray(im.resize((W, H), Image.BOX), np.float64) / 255

def bake(slug, url, cfg):
    im = photo(url, W, H)
    if slug == "digital":
        n = plans_digital(); rng = None; coef = None
        cell = gauss(resize_f(n, CW, CH), SIGMA_PLANS * CW / 320)
    else:
        t = time.time(); d = model_depth(im)
        d, coef = remove_plane(d)
        n, rng = normalise(d)
        cell = gauss(resize_f(n, CW, CH), SIGMA)
        print(f"  {slug:14s} {os.path.basename(url):18s} {time.time() - t:.1f}s  plane a={coef[0]:+.2f} b={coef[1]:+.2f}  range {rng:.2f}")
    cell = np.clip(cell, 0, 1)
    q = np.round(cell * 255).astype(np.uint8)
    if "pivot" in cfg: pivot = cfg["pivot"]
    else:
        x0, y0, x1, y1 = cfg["box"]
        pivot = float(np.median(q[int(y0 * CH):int(y1 * CH), int(x0 * CW):int(x1 * CW)])) / 255
    return {"slug": slug, "url": url, "n16": n, "cell": q, "pivot": round(pivot, 3), "photo": im, "range": rng, "coef": coef}

# ── parallax simulation (the shader of spec §8.2, horizontal pointer term, two look-ups, 5 % overscan) ────────────
def bilinear(img, u, v):
    h, w = img.shape[:2]
    x = np.clip(u * w - .5, 0, w - 1); y = np.clip(v * h - .5, 0, h - 1)
    x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); x1 = np.minimum(x0 + 1, w - 1); y1 = np.minimum(y0 + 1, h - 1)
    fx = (x - x0)[..., None] if img.ndim == 3 else x - x0; fy = (y - y0)[..., None] if img.ndim == 3 else y - y0
    return (img[y0, x0] * (1 - fx) + img[y0, x1] * fx) * (1 - fy) + (img[y1, x0] * (1 - fx) + img[y1, x1] * fx) * fy

def parallax(ph, cell, pivot, gain, par, w=624, h=416):
    rgb = np.asarray(ph.resize((w, h), Image.LANCZOS), np.float64)
    z = cell.astype(np.float64) / 255
    v, u = np.mgrid[0:h, 0:w]; u = (u + .5) / w; v = (v + .5) / h
    u = .025 + .95 * u; v = .025 + .95 * v                       # vZoom .95
    up = u - par * (bilinear(z, u, v) - pivot) * gain
    up = u - par * (bilinear(z, up, v) - pivot) * gain
    return np.clip(bilinear(rgb, up, v), 0, 255).astype(np.uint8)

# ── run ─────────────────────────────────────────────────────────────────────────────────────────────────────────
print("model", os.path.basename(MODEL), "sha256", SHA)
os.makedirs(OUT, exist_ok=True)
L, M = [], []
for cfg in SET:
    slug = cfg["slug"]; ul, um = pictures(slug)
    L.append(bake(slug, ul, cfg))
    M.append(bake(slug, um, cfg) if um != ul else L[-1])
    Image.fromarray(np.round(L[-1]["n16"] * 65535).astype(np.uint16)).save(os.path.join(HERE, slug + "-z.png"))
    if M[-1] is not L[-1]:
        Image.fromarray(np.round(M[-1]["n16"] * 65535).astype(np.uint16)).save(os.path.join(HERE, slug + "-m-z.png"))

def atlas(cards, name):
    a = Image.new("L", (2 * CW, 4 * CH), 0)
    for k, c in enumerate(cards): a.paste(Image.fromarray(c["cell"], "L"), ((k % 2) * CW, (k // 2) * CH))
    master = os.path.join(HERE, name.replace(".webp", ".png")); a.save(master, optimize=True)   # lossless master, kept
    p = os.path.join(OUT, name)
    subprocess.run(["node", os.path.join(HERE, "encode.cjs"), master, p], check=True, cwd=REPO)
    # the review reads what ships: the decoded lossy cells
    D = np.asarray(Image.open(p).convert("RGB"))[..., 0]
    err = np.abs(D.astype(int) - np.asarray(a, int))
    print(f"  {name}: encode error mean {err.mean():.2f}, max {err.max()} /255")
    for k, c in enumerate(cards): c.setdefault("shipped", D[(k // 2) * CH:(k // 2 + 1) * CH, (k % 2) * CW:(k % 2 + 1) * CW].copy())
    return p, os.path.getsize(p)

files = [atlas(L, "atlas-l.webp")]
has_m = any(m is not l for m, l in zip(M, L))
if has_m: files.append(atlas(M, "atlas-m.webp"))
else:
    p = os.path.join(OUT, "atlas-m.webp")
    if os.path.exists(p): os.remove(p)
meta = {"version": 1, "atlas": {"l": "atlas-l.webp", "m": "atlas-m.webp" if has_m else "atlas-l.webp"},
        "cell": [CW, CH], "cards": {}}
for cfg, l, m in zip(SET, L, M):
    e = {"pivot": l["pivot"], "gain": cfg["gain"], "cap": cfg["cap"]}
    if m is not l: e["pivotM"] = m["pivot"]
    meta["cards"][cfg["slug"]] = e
jp = os.path.join(OUT, "profondeur.json")
json.dump(meta, open(jp, "w"), separators=(",", ":"))
files.append((jp, os.path.getsize(jp)))
for p, s in files: print(f"  {os.path.relpath(p, REPO)}  {s} B")

# ── review sheet: photo · map · |+cap − −cap| (×4) per picture ──────────────────────────────────────────────────
rows = [(c, cfg) for c, cfg in zip(L, SET)] + [(m, cfg) for m, l, cfg in zip(M, L, SET) if m is not l]
TW, TH = 312, 208
sheet = Image.new("RGB", (3 * TW + 4 * 6, len(rows) * (TH + 6) + 6), (246, 243, 237))
frames = {}
for i, (c, cfg) in enumerate(rows):
    c["cell"] = c["shipped"]                          # review what ships
    a = parallax(c["photo"], c["cell"], c["pivot"], cfg["gain"], +cfg["cap"])
    b = parallax(c["photo"], c["cell"], c["pivot"], cfg["gain"], -cfg["cap"])
    o = parallax(c["photo"], c["cell"], c["pivot"], cfg["gain"], 0)
    frames[c["slug"] + ("-m" if c is not L[[x["slug"] for x in L].index(c["slug"])] else "")] = (b, o, a)
    diff = np.clip(np.abs(a.astype(int) - b.astype(int)).mean(2) * 4, 0, 255).astype(np.uint8)
    y = 6 + i * (TH + 6)
    sheet.paste(c["photo"].resize((TW, TH), Image.LANCZOS), (6, y))
    mp = Image.fromarray(c["cell"]).convert("RGB"); dr = ImageDraw.Draw(mp)
    if "box" in cfg:
        x0, y0, x1, y1 = cfg["box"]; dr.rectangle([x0 * CW, y0 * CH, x1 * CW, y1 * CH], outline=(200, 30, 40))
    dr.text((6, 4), f'{c["slug"]}  pivot {c["pivot"]:.2f}  gain {cfg["gain"]}  cap {cfg["cap"]}', fill=(200, 30, 40))
    sheet.paste(mp, (12 + TW, y))
    sheet.paste(Image.fromarray(diff).resize((TW, TH)).convert("RGB"), (18 + 2 * TW, y))
sheet.save(os.path.join(HERE, "profondeur-revue.jpg"), quality=84)

if REVIEW:
    os.makedirs(REVIEW, exist_ok=True)
    for name, (b, o, a) in frames.items():
        seq = [Image.fromarray(f) for f in (b, o, a, o)]
        seq[0].save(os.path.join(REVIEW, name + ".gif"), save_all=True, append_images=seq[1:], duration=[500, 250, 500, 250], loop=0)
        Image.fromarray(np.concatenate([b, a], 1)).save(os.path.join(REVIEW, name + "-gauche-droite.jpg"), quality=90)
print("done")
