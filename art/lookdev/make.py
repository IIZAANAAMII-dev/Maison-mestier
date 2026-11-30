#!/usr/bin/env python3
"""Renders and assembles the v4 stand plates (direction §6.3) into public/seuil/v4/.
usage: make.py <work-dir> <step> [<step>…]
  steps: keys:rouge,aube,matin,jour  flou  trait  bati  avant  poster  labo
Outputs go to public/seuil/v4/ (or $OUT, to stage a whole delivery before it goes live).
Needs the renderer served on :4321 (transpile.mjs root, python3 -m http.server 4321 --directory <root>).
Landscape: fond 3168×1980 (overscan 10 %), sujet 3600×2250, same field of view.
Portrait:  fond 1264×2734 (overscan 8 %),  sujet 1460×3160, same field of view.
Pass 2 (« photographié »): a sujet is the stand over the floor's soft mirror of it, over its shadow (coloured: the true
shadow's hue), with halation, grain and the lens' softness (plates.py sujet); the shadow and the mirror fade out before
the edges of the turn's crop (replier.json), so « bâti » hands off to frame 0 of the turn without a cut. flou is the
jour sujet defocused by depth (plates.py defocus; run it after keys:jour). NORENDER=1 redoes the assembly only.
env: SPP, ORIENTS, OUT, LABO_OUT, QS / QF / QL / QP (AVIF qualities: sujet, fond, laboratoire, poster), NORENDER."""
import json, os, subprocess, sys, shutil
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.environ.get('OUT') or os.path.join(REPO, 'public', 'seuil', 'v4')
ORIENT = {
    'l': dict(shot='heroL', ov=1.1, fond=(3168, 1980), sujet=(3600, 2250), useful=(2880, 1800)),
    'p': dict(shot='heroP', ov=1.08, fond=(1264, 2734), sujet=(1460, 3160), useful=(1170, 2532)),
}
SPP = int(os.environ.get('SPP', 64))
if os.environ.get('ORIENTS'):  # e.g. ORIENTS=p to redo the portrait plates only
    ORIENT = {k: v for k, v in ORIENT.items() if k in os.environ['ORIENTS'].split(',')}

def run(cmd, **kw):
    print('$', ' '.join(map(str, cmd)), flush=True)
    subprocess.run(list(map(str, cmd)), check=True, **kw)

def render(jobs, work, name):
    path = os.path.join(work, name + '.json')
    json.dump(jobs, open(path, 'w'))
    # NORENDER=1: keep the passes already rendered and only redo the assembly (a new finish on the same renders)
    if os.environ.get('NORENDER') and all(os.path.exists(j['out']) for j in jobs if 'out' in j):
        print('kept', name, flush=True); return
    run(['node', os.path.join(HERE, 'render.cjs'), path])

def encode(src, base, q=60, lossless=False):
    run(['node', os.path.join(HERE, 'encode.cjs'), src, base, q, 88, 1 if lossless else 0])

# The photographic finish (stand-photo pass 2), per light key: how much of the stand the studio floor mirrors (the
# lacquer's daylight tone is in the rig itself: stand-v4 Rig.lacquerTint). Grain in 8-bit levels at plate size.
LOOK = {'rouge': dict(sheen=0.045), 'aube': dict(sheen=0.05), 'matin': dict(sheen=0.065), 'jour': dict(sheen=0.07)}
GRAIN = dict(sujet=2.3, fond=1.7, flat=1.5)
PPM = {'l': 250, 'p': 150}   # plate pixels per metre at the stand
SEED = {'l': 11, 'p': 13}

def window(ori, o, w):
    """The turn's crop (replier.json, fond pixels) in a plate of width w: the floor shadow and the floor's mirror fade
    out before its edges, in the plates as in the turn's frames, so « bâti » hands off to frame 0 without a cut."""
    m = json.load(open(os.path.join(REPO, 'public', 'seuil', 'v4', 'replier.json')))[ori]
    c, s, e, u = m['crop'], m['start'], m['end'], m['union']
    k = w / o['fond'][0]
    ml = min(s['x'], e['x'], u['x']) - c['x']; mt = u['y'] - c['y']
    mr = c['x'] + c['w'] - max(s['x'] + s['w'], e['x'] + e['w'], u['x'] + u['w']); mb = c['y'] + c['h'] - (u['y'] + u['h'])
    return ','.join('%.2f' % (v * k) for v in (c['x'], c['y'], c['x'] + c['w'], c['y'] + c['h'], 0.85 * ml, 0.85 * mt, 0.85 * mr, 0.85 * mb))

def passes(work, tag, o, rig, extra=None, ori='l', depth=False, hue=None):
    w, h = o['sujet']
    base = dict(rig=rig, shot=o['shot'], w=w, h=h, overscan=o['ov'], samples=SPP)
    base.update(extra or {})
    raw = os.path.join(work, 'raw')
    os.makedirs(raw, exist_ok=True)
    half = dict(base, w=w // 2, h=h // 2)
    jobs = [dict(base, out=f'{raw}/{tag}-bg.png', layer='bg', samples=max(32, SPP * 2 // 3)), dict(base, out=f'{raw}/{tag}-bgs.png', layer='bgshadow'),
            dict(base, out=f'{raw}/{tag}-st.png', layer='stand'),
            # the floor's mirror of the stand (blurred afterwards: half size, few samples) and the height of what it shows
            dict(half, out=f'{raw}/{tag}-refl.png', layer='refl', samples=12), dict(half, out=f'{raw}/{tag}-reflh.png', layer='reflh')]
    if depth: jobs.append(dict(half, out=f'{raw}/{tag}-depth.png', layer='depth', aperture=0))
    if not (os.environ.get('NORENDER') and all(os.path.exists(j['out']) for j in jobs)) and os.path.exists(f'{raw}/{tag}.hue'): os.remove(f'{raw}/{tag}.hue')
    render(jobs, work, tag)
    # the evening rooms are hue-locked before the plates are cut, so the fond and the shadow's colour agree
    if hue is not None and not os.path.exists(f'{raw}/{tag}.hue'):   # once per render (NORENDER keeps the locked passes)
        for layer in ('bg', 'bgs'):
            run(['python3', os.path.join(HERE, 'plates.py'), 'hue', f'{raw}/{tag}-{layer}.png', f'{raw}/{tag}-{layer}.png', '--k', hue])
        open(f'{raw}/{tag}.hue', 'w').write(str(hue))
    look = LOOK[rig]
    cmd = ['python3', os.path.join(HERE, 'plates.py'), 'sujet', '--bg', f'{raw}/{tag}-bg.png', '--bgs', f'{raw}/{tag}-bgs.png',
           '--stand', f'{raw}/{tag}-st.png', '--out', f'{raw}/{tag}-sujet.png', '--comp', f'{raw}/{tag}-comp.png',
           '--refl', f'{raw}/{tag}-refl.png', '--reflh', f'{raw}/{tag}-reflh.png', '--sheen', look['sheen'], '--ppm', PPM[ori] * w / o['sujet'][0],
           '--halo', 0.03, '--grain', f"{GRAIN['sujet']},{SEED[ori]}", '--soft', 0.5]
    # only the built stand (jour = « bâti ») hands off to the turn: its floor shadow and mirror fade out before the turn's
    # crop; the other keys keep their whole shadow
    if rig == 'jour': cmd += ['--window', window(ori, o, w)]
    run(cmd)
    return raw

# the evening keys are hue-locked on the brand red (design « La laque vraie » §2.4: oxblood, never brown)
HUE = {'rouge': 0.25, 'aube': 0.25}

def keys(work, names):
    for k in names:
        for ori, o in ORIENT.items():
            tag = f'{k}-{ori}'
            raw = passes(work, tag, o, k, ori=ori, depth=(k == 'jour'), hue=HUE.get(k))
            fw, fh = o['fond']
            run(['python3', os.path.join(HERE, 'plates.py'), 'resize', f'{raw}/{tag}-bg.png', f'{raw}/{tag}-fond.png', fw, fh])
            if k in HUE:  # the room is locked already (passes); the poster's composite keeps its lock on the stand too, as before
                run(['python3', os.path.join(HERE, 'plates.py'), 'hue', f'{raw}/{tag}-comp.png', f'{raw}/{tag}-comp.png', '--k', HUE[k]])
            # the room's finish: the lens' softness and its own grain (the sujet carries the stand's)
            run(['python3', os.path.join(HERE, 'plates.py'), 'finish', f'{raw}/{tag}-fond.png', f'{raw}/{tag}-fond.png', '--soft', 0.5,
                 '--grain', f"{GRAIN['fond']},{SEED[ori] + 12}"])
            # smooth studio gradients: a high quality keeps them free of blocks and steps
            encode(f'{raw}/{tag}-fond.png', f'{OUT}/{k}-fond-{ori}', q=int(os.environ.get('QF', 66)))
            encode(f'{raw}/{tag}-sujet.png', f'{OUT}/{k}-sujet-{ori}', q=int(os.environ.get('QS', 68)))
            run(['python3', os.path.join(HERE, 'grade.py'), k, f'{raw}/{tag}-fond.png', '--overscan', o['ov']])

def flou(work):
    # « Mettre au point »: the jour sujet seen through a 0.7 m pupil focused 8 m behind the stand. Pass 2: not an
    # accumulation of lens samples (160 of them still printed stepped copies along the edges) but the sharp plate
    # convolved, in linear light on premultiplied alpha, with discs sized by each pixel's depth (plates.py defocus;
    # the depth comes from keys:jour). Run after keys:jour.
    raw = os.path.join(work, 'raw')
    for ori, o in ORIENT.items():
        w, h = o['sujet']
        dist = 26.7 if ori == 'l' else 30.0
        pxrad = 7547 if ori == 'l' else 4606
        run(['python3', os.path.join(HERE, 'plates.py'), 'defocus', f'{raw}/jour-{ori}-sujet.png', f'{raw}/jour-{ori}-depth.png',
             f'{raw}/flou-{ori}-sujet-full.png', '--pupil', 0.7, '--focus', dist + 8, '--pxrad', pxrad, '--half', 1])
        encode(f'{raw}/flou-{ori}-sujet-full.png', f'{OUT}/flou-sujet-{ori}', q=70)

def trait(work):
    raw = os.path.join(work, 'raw'); os.makedirs(raw, exist_ok=True)
    jobs = []
    for ori, o in ORIENT.items():
        w, h = o['sujet']
        # the niche's back plane and the portique's shoes are not drawn (a plane's outline 2 mm from the panel's would double it)
        jobs.append(dict(out=f'{raw}/trait-{ori}.png', rig='jour', layer='trait', shot=o['shot'], w=w, h=h, overscan=o['ov'], samples=16, line=1.6 if ori == 'l' else 2.1,
                         hide=['comptoir-niche', 'portique-pied']))
    render(jobs, work, 'trait')
    for ori in ORIENT:
        encode(f'{raw}/trait-{ori}.png', f'{OUT}/trait-{ori}', q=70, lossless=True)

def bati():
    for ori in ORIENT:
        for ext in ('avif', 'webp'):
            shutil.copyfile(f'{OUT}/jour-sujet-{ori}.{ext}', f'{OUT}/bati-sujet-{ori}.{ext}')

def avant(work):
    # P+2: the brushed-champagne handrail (Ø 40 mm) crossing the lower frame 1.6 m from the lens. The rail lies at
    # one distance from the lens, so its true defocus is one disc: it is rendered sharp (anti-aliased, lit by the
    # rouge rig), then convolved with the circle of confusion of a 0.06 m pupil (diameter) focused on the stand, on
    # premultiplied alpha, in floating point, then dithered. (The accumulated render striped: 512 lens samples
    # spread over a 470 px disc leave visible steps.)
    raw = os.path.join(work, 'raw'); os.makedirs(raw, exist_ok=True)
    W, H = 1600, 1000
    render([dict(out=f'{raw}/avant-sharp.png', rig='rouge', layer='avant', shot='heroL', w=W, h=H, overscan=1.1,
                 samples=32, aperture=0, railDistance=1.6, railY=-0.62)], work, 'avant')
    from PIL import Image
    import numpy as np
    import math
    src = np.asarray(Image.open(f'{raw}/avant-sharp.png').convert('RGBA')).astype(np.float64) / 255.0
    lin = np.where(src[..., :3] <= 0.04045, src[..., :3] / 12.92, ((src[..., :3] + 0.055) / 1.055) ** 2.4)
    pm = np.concatenate([lin * src[..., 3:4], src[..., 3:4]], -1)
    # circle of confusion (diameter, in frame heights): pupil diameter × (1/d − 1/focus) / (2 tan(fov/2))
    fov = 2 * math.atan(math.tan(math.radians(15.434 / 2)) * 1.1)
    # pass 2: a 0.06 m pupil (it was 0.12: the rail dissolved into a brown veil); the disc is now about the rail's own
    # thickness, so it reads as a soft cylinder that keeps its line of light
    coc = 0.06 * (1 / 1.6 - 1 / 26.6) / (2 * math.tan(fov / 2)) * H
    r = coc / 2
    pad = int(r) + 4
    P = np.pad(pm, ((pad, pad), (pad, pad), (0, 0)))
    yy, xx = np.mgrid[-pad:pad + 1, -pad:pad + 1]
    disc = np.clip(r + 0.5 - np.hypot(xx, yy), 0, 1)          # anti-aliased disc
    disc /= disc.sum()
    K = np.zeros(P.shape[:2]); K[:disc.shape[0], :disc.shape[1]] = disc
    K = np.roll(K, (-pad, -pad), (0, 1))
    FK = np.fft.rfft2(K)
    out = np.stack([np.fft.irfft2(np.fft.rfft2(P[..., c]) * FK, s=P.shape[:2]) for c in range(4)], -1)[pad:-pad, pad:-pad]
    out = np.clip(out, 0, None)
    a = np.clip(out[..., 3:4], 0, 1)
    rgb = np.where(a > 1e-6, out[..., :3] / np.maximum(a, 1e-6), 0)
    rgb = np.where(rgb <= 0.0031308, 12.92 * rgb, 1.055 * np.power(np.clip(rgb, 0, 1), 1 / 2.4) - 0.055)
    # the rail keeps the presence it had over the hero (a veil of about 45 %): a soft cylinder now, not a denser one
    a = a * float(os.environ.get('AVANT_GAIN', 0.56))
    rng = np.random.default_rng(7)
    noise = (rng.random(a.shape) + rng.random(a.shape) - 1) / 255
    img = np.concatenate([np.clip(rgb + noise, 0, 1), np.clip(a + noise, 0, 1)], -1)
    im = Image.fromarray((img * 255 + 0.5).astype(np.uint8), 'RGBA').resize((3200, 2000), Image.LANCZOS)
    print('avant coc diameter %.0f px of %d' % (coc, H))
    a = np.asarray(im)[..., 3].astype(float)
    rows = a.sum(1); cy = int((rows * np.arange(len(rows))).sum() / max(rows.sum(), 1))
    y0 = max(0, min(2000 - 700, cy - 350))
    im.crop((0, y0, 3200, y0 + 700)).save(f'{raw}/avant-l.png')
    encode(f'{raw}/avant-l.png', f'{OUT}/avant-l', q=80)
    print('avant band rows', y0, y0 + 700, 'of 2000 (frame at 1.1 overscan)')

LABO = {  # mirrors CAMERAS.labo and orbitShot() of components/trace/hero/stage.ts
    'ensemble': dict(target=[0, 1.35, -0.45], az=0.5, polar=1.36, dist=23, fov=18),
    'matieres': dict(target=[1.45, 2.0, -0.6], az=0.95, polar=1.42, dist=9.5, fov=18),
    'accueil': dict(target=[-0.72, 1.0, 0.3], az=0.15, polar=1.4, dist=9.6, fov=18),
}

def labo(work):
    import math
    raw = os.path.join(work, 'raw'); os.makedirs(raw, exist_ok=True)
    dst = os.environ.get('LABO_OUT') or os.path.join(REPO, 'public', 'laboratoire')
    os.makedirs(dst, exist_ok=True)
    jobs = []
    for name, c in LABO.items():
        for ori, (w, h), k in (('', (1600, 1000), 1), ('-p', (1170, 2532), 1.55)):
            d = c['dist'] * k; sp = math.sin(c['polar'])
            eye = [c['target'][0] + d * sp * math.sin(c['az']), c['target'][1] + d * math.cos(c['polar']), c['target'][2] + d * sp * math.cos(c['az'])]
            shot = dict(eye=eye, target=c['target'], fov=c['fov'] * (1.35 if ori else 1), sx=0, sy=0, aperture=0.012)
            jobs.append(dict(out=f'{raw}/labo-{name}{ori}.png', rig='jour', layer='all', shot=shot, w=w, h=h, samples=SPP))
    render(jobs, work, 'labo')
    for name in LABO:
        for ori in ('', '-p'):
            run(['python3', os.path.join(HERE, 'plates.py'), 'finish', f'{raw}/labo-{name}{ori}.png', f'{raw}/labo-{name}{ori}-f.png',
                 '--halo', 0.03, '--soft', 0.45, '--grain', f"{GRAIN['flat']},31"])
            encode(f'{raw}/labo-{name}{ori}-f.png', f'{dst}/labo-{name}{ori}', q=int(os.environ.get('QL', 66)))

def poster(work):
    # the rouge composite at p = 0 (fond and sujet at rest), cropped to the useful frame: no-JS, reduced
    # motion and the LCP
    from PIL import Image
    raw = os.path.join(work, 'raw')
    for ori, size in (('l', (2880, 1800)), ('p', (780, 1688))):
        if ori not in ORIENT: continue
        o = ORIENT[ori]
        comp = Image.open(f'{raw}/rouge-{ori}-comp.png').convert('RGB')
        W, H = comp.size; ov = o['ov']
        crop = comp.crop((round((W - W / ov) / 2), round((H - H / ov) / 2), round((W + W / ov) / 2), round((H + H / ov) / 2)))
        crop.resize(size, Image.LANCZOS).save(f'{raw}/poster-{ori}.png')
        # the room's grain (the comp's room is bare; its stand already carries the plate's)
        run(['python3', os.path.join(HERE, 'plates.py'), 'finish', f'{raw}/poster-{ori}.png', f'{raw}/poster-{ori}.png', '--grain', f'1.1,{SEED[ori] + 12}'])
        encode(f'{raw}/poster-{ori}.png', f'{OUT}/poster-{ori}', q=int(os.environ.get('QP', 62)))

if __name__ == '__main__':
    work = os.path.abspath(sys.argv[1]); os.makedirs(work, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    for step in sys.argv[2:]:
        if step.startswith('keys:'): keys(work, step[5:].split(','))
        elif step == 'flou': flou(work)
        elif step == 'trait': trait(work)
        elif step == 'bati': bati()
        elif step == 'avant': avant(work)
        elif step == 'poster': poster(work)
        elif step == 'labo': labo(work)
        else: raise SystemExit('unknown step ' + step)
