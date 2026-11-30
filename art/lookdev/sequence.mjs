// node art/lookdev/sequence.mjs <serve-root> <work-dir> [render] [encode] [dock]
//   env: SPP (samples per frame), OUT (staging folder), PLATES (make.py's raw folder: frame 0 is cut from jour-{l,p}-sujet.png)
// « Le stand tourne » (lead note 1, direction §4.2.5–§4.2.6, §9.8): the rebuilt stand turns on its plinth while the
// camera, the room and the lights stay where the plates were rendered: a turntable, scroll-scrubbed.
// Every frame is a SUJET (the stand plus its exact contact shadow, on alpha, lookdev §10 method) cropped to the
// region the turning stand sweeps, in the plates' own pixel space. So the film draws it in the sujet plane, under
// the sujet's transform: frame 0 is pixel-registered with jour-sujet at any screen size, the fond keeps its own
// parallax behind, and nothing has to converge before the move (no whip-pan).
// The turn: 0 → PHI about the plinth's centre; the front comes round towards the visitor and the last view sees
// the image wall and its M square on (yaw ≤ 35°, camera at a visitor's height, design « Du mobilier » §3.4).
// The last frame, with the jour fond, at the landing framing (the stand box with 8 % air in a 3:2 window), is the
// dock image of the ateliers window (dock-l, dock-m); dock-xl is the same view, full bleed 16:10.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
const root = path.resolve(process.argv[2] || "serve");
const work = path.resolve(process.argv[3] || "seq");
const steps = process.argv.slice(4);
const here = path.dirname(new URL(import.meta.url).pathname);
const repo = path.resolve(here, "../..");
const OUT = process.env.OUT || path.join(repo, "public/seuil/v4");
const T = await import(path.join(root, "three/build/three.module.js"));
const S = await import(path.join(root, "gen/stand-v4.js"));
const { M_PATH } = await import(path.join(root, "gen/paths.js"));
const stand = S.buildStand(T, null, { mPath: M_PATH });
stand.group.updateMatrixWorld(true);
const pts = [];
stand.group.traverse(o => { if (o.isMesh) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 7) pts.push(new T.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); } });
const cam = new T.PerspectiveCamera();
const PIVOT = [S.PLINTH.cx, 0, S.PLINTH.cz];
const PHI = (34 * Math.PI) / 180;
const SPP = +(process.env.SPP || 24), DSPP = +(process.env.DSPP || 96);
// Registration is locked (the site, the relevé and the ateliers window are built on these rectangles): the crop, the
// boxes and the landing frame are read from the live manifest when there is one (LOCK=<replier.json>, default the
// repository's), and only computed for a first delivery.
const LOCKED = (() => { const f = process.env.LOCK || path.join(repo, "public/seuil/v4/replier.json"); try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } })();
// The photographic finish of the jour key (make.py LOOK, GRAIN, PPM, SEED: keep in step)
const FINISH = { sheen: 0.07, grain: 2.3, flat: 1.5, halo: 0.03, soft: 0.5, ppm: { l: 250, p: 150 }, seed: { l: 11, p: 13 }, sujet: { l: [3600, 2250], p: [1460, 3160] } };
/** plates.py sujet options for a picture that shows the rectangle R (fond pixels) of the plate at w pixels wide. */
function finishArgs(ori, m, fond, R, w, raw, grain) {
  const k = w / R.w, ks = FINISH.sujet[ori][0] / fond[0];
  const c = m.crop, s = m.start, e = m.end, u = m.union;
  const ml = Math.min(s.x, e.x, u.x) - c.x, mt = u.y - c.y;
  const mr = c.x + c.w - Math.max(s.x + s.w, e.x + e.w, u.x + u.w), mb = c.y + c.h - (u.y + u.h);
  const win = [(c.x - R.x) * k, (c.y - R.y) * k, (c.x + c.w - R.x) * k, (c.y + c.h - R.y) * k, 0.85 * ml * k, 0.85 * mt * k, 0.85 * mr * k, 0.85 * mb * k].map(v => v.toFixed(2)).join(",");
  const args = ["--refl", `${raw}-refl.png`, "--reflh", `${raw}-reflh.png`, "--sheen", String(FINISH.sheen), "--ppm", String((FINISH.ppm[ori] / ks) * k),
    "--window", win, "--halo", `${FINISH.halo},${(0.004 * FINISH.sujet[ori][0] * k / ks).toFixed(2)}`, "--soft", (FINISH.soft * k / ks).toFixed(3)];
  if (grain) args.push("--grain", [FINISH.grain, FINISH.seed[ori], R.x * ks, R.y * ks, R.w * ks, R.h * ks, ...FINISH.sujet[ori]].join(","));
  return args;
}

const CFG = {
  l: { frames: 64, base: S.CAMERAS.heroL, ov: 1.1, fond: [3168, 1980], width: 1800, margin: [0.03, 0.03, 0.07, 0.08], dock: [1600, 1066, "dock-l"] },
  p: { frames: 44, base: S.CAMERAS.heroP, ov: 1.08, fond: [1264, 2734], width: 900, margin: [0.03, 0.03, 0.05, 0.06], dock: [1050, 700, "dock-m"] },
};

const rotate = (v, a) => {
  const x = v.x - PIVOT[0], z = v.z - PIVOT[2];
  return new T.Vector3(PIVOT[0] + x * Math.cos(a) + z * Math.sin(a), v.y, PIVOT[2] - x * Math.sin(a) + z * Math.cos(a));
};
/** Box of the turned stand in fond pixels. */
function boxAt(shot, fw, fh, a) {
  S.placeCamera(cam, shot, fw, fh);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of pts) {
    const v = rotate(p, a).project(cam);
    const x = ((v.x + 1) / 2) * fw, y = ((1 - v.y) / 2) * fh;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
/** The camera that renders the sub-rectangle `c` (fond pixels) of the full frame `shot` (fw × fh): same eye and
 *  target, a narrower field and a lens shift (pixel-registered with the plates). */
function cropShot(shot, fw, fh, c) {
  const t = Math.tan((shot.fov * Math.PI) / 360) * (c.h / fh);
  return {
    ...shot, fov: (2 * Math.atan(t) * 180) / Math.PI,
    sx: (shot.sx * fw) / c.w + (fw - 2 * c.x - c.w) / c.w,
    sy: (shot.sy * fh) / c.h + (c.h - fh + 2 * c.y) / c.h,
  };
}
/** Coarse-to-fine loading order: ends first, then midpoints. */
function order(n) {
  const seen = new Set(), out = [];
  const push = i => { if (!seen.has(i)) { seen.add(i); out.push(i); } };
  push(0); push(n - 1);
  for (let step = n - 1; step >= 1; step = Math.floor(step / 2)) for (let i = 0; i < n; i += step) push(i);
  for (let i = 0; i < n; i++) push(i);
  return out;
}
const round = r => ({ x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) });

fs.mkdirSync(path.join(work, "raw"), { recursive: true });
fs.mkdirSync(path.join(OUT, "replier"), { recursive: true });
const manifest = {
  note: "« Le stand tourne »: a turntable of the stand (camera, room and lights fixed), as SUJET frames on alpha, cropped to `crop` (fond pixels). Draw frame round(t·(frames−1)) into the crop rect of the sujet plane; t = mm-glide over the turn span. `end` is the stand box (fond pixels) of the last frame, for the landing fit.",
  l: null, p: null,
};
const jobsBy = {};
for (const [ori, c] of Object.entries(CFG)) {
  const [fw, fh] = c.fond;
  const full = S.overscan(c.base, c.ov);
  // the union of the turning stand's boxes, plus margins for its contact shadow (falls back right)
  let u = null;
  for (let k = 0; k <= 34; k++) {
    const b = boxAt(full, fw, fh, (PHI * k) / 34);
    u = u ? { x: Math.min(u.x, b.x), y: Math.min(u.y, b.y), r: Math.max(u.r, b.x + b.w), b: Math.max(u.b, b.y + b.h) } : { x: b.x, y: b.y, r: b.x + b.w, b: b.y + b.h };
  }
  const bw = u.r - u.x, bh = u.b - u.y;
  const [ml, mt, mr, mb] = c.margin;
  let crop = { x: u.x - ml * bw, y: u.y - mt * bh, w: bw * (1 + ml + mr), h: bh * (1 + mt + mb) };
  // inside the fond frame
  crop.x = Math.max(0, crop.x); crop.y = Math.max(0, crop.y);
  crop.w = Math.min(fw - crop.x, crop.w); crop.h = Math.min(fh - crop.y, crop.h);
  crop = round(crop);
  const lock = LOCKED?.[ori];
  if (lock) { if (JSON.stringify(lock.crop) !== JSON.stringify(crop)) console.log(ori, "crop computed", JSON.stringify(crop), "→ locked", JSON.stringify(lock.crop)); crop = lock.crop; }
  const w = c.width, h = lock ? lock.size[1] : Math.round((w * crop.h) / crop.w);
  const shot = cropShot(full, fw, fh, crop);
  const start = lock ? lock.start : round(boxAt(full, fw, fh, 0)), end = lock ? lock.end : round(boxAt(full, fw, fh, PHI));
  const jobs = [{ out: path.join(work, "raw", `${ori}-bg.png`), rig: "jour", layer: "bg", shot, w, h, samples: SPP * 2 }];
  for (let i = 0; i < c.frames; i++) {
    const turn = (PHI * i) / (c.frames - 1), id = String(i).padStart(2, "0");
    jobs.push({ out: path.join(work, "raw", `${ori}-${id}-bgs.png`), rig: "jour", layer: "bgshadow", shot, w, h, samples: SPP, turn, pivot: PIVOT });
    jobs.push({ out: path.join(work, "raw", `${ori}-${id}-st.png`), rig: "jour", layer: "stand", shot, w, h, samples: SPP, turn, pivot: PIVOT });
    // the floor's mirror of the stand (plates.py blurs it: half size, few samples) and the height of what it shows
    const hw = Math.round(w / 2), hh = Math.round(h / 2);
    jobs.push({ out: path.join(work, "raw", `${ori}-${id}-refl.png`), rig: "jour", layer: "refl", shot, w: hw, h: hh, samples: 10, turn, pivot: PIVOT });
    jobs.push({ out: path.join(work, "raw", `${ori}-${id}-reflh.png`), rig: "jour", layer: "reflh", shot, w: hw, h: hh, samples: 1, turn, pivot: PIVOT });
  }
  // the dock: the last view with its room, at the landing framing (the end box with 8 % air, 3:2, centred)
  const [dw, dh, name] = c.dock;
  const lw = end.w / (1 - 2 * 0.08), lh = lw / 1.5;
  const land = lock ? lock.land : round({ x: end.x + end.w / 2 - lw / 2, y: end.y + end.h / 2 - lh / 2, w: lw, h: lh });
  // rendered as the plates are (room, room with the stand's shadow, stand), then composited: the dock is the last frame
  // of the turn over the jour fond, light for light
  const passes = (out, shot, w, h) => [...["bg", "bgshadow", "stand"].map(layer => ({ out: out.replace(/\.png$/, `-${layer}.png`), rig: "jour", layer, shot, w, h, samples: DSPP, turn: PHI, pivot: PIVOT })),
    ...["refl", "reflh"].map(layer => ({ out: out.replace(/\.png$/, `-${layer}.png`), rig: "jour", layer, shot, w: Math.round(w / 2), h: Math.round(h / 2), samples: 12, turn: PHI, pivot: PIVOT }))];
  const docks = passes(path.join(work, "raw", `${name}.png`), cropShot(full, fw, fh, land), dw * 2, dh * 2);
  if (ori === "l") docks.push(...passes(path.join(work, "raw", "dock-xl.png"), c.base, 2880, 1800));
  jobsBy[ori] = { jobs, docks, land, useful: { x: (fw - fw / c.ov) / 2, y: (fh - fh / c.ov) / 2, w: fw / c.ov, h: fh / c.ov } };
  fs.writeFileSync(path.join(work, `seq-${ori}.json`), JSON.stringify(jobs));
  fs.writeFileSync(path.join(work, `dock-${ori}.json`), JSON.stringify(docks));
  manifest[ori] = {
    frames: c.frames, size: [w, h], alpha: true, avif: `replier/${ori}-{i}.avif`, webp: `replier/${ori}-{i}.webp`, pad: 2, order: order(c.frames),
    crop, turn: { degrees: 34, pivot: PIVOT }, start, end, land, union: lock ? lock.union : round({ x: u.x, y: u.y, w: bw, h: bh }),
    dock: c.dock[2],
  };
  console.log(ori, "crop", JSON.stringify(crop), "frame", w + "x" + h, "start box", JSON.stringify(start), "end box", JSON.stringify(end), "land", JSON.stringify(land));
}
fs.writeFileSync(path.join(work, "replier.json"), JSON.stringify(manifest, null, 1));
const node = (args) => execFileSync("node", args, { stdio: "inherit" });
if (steps.includes("render")) for (const ori of ["l", "p"]) node([path.join(here, "render.cjs"), path.join(work, `seq-${ori}.json`)]);
if (steps.includes("dock")) for (const ori of ["l", "p"]) {
  node([path.join(here, "render.cjs"), path.join(work, `dock-${ori}.json`)]);
  for (const name of ori === "l" ? ["dock-l", "dock-xl"] : ["dock-m"]) {
    const r = path.join(work, "raw", name);
    // as the plates are finished: the floor's mirror, the windowed shadow, the lacquer's daylight grade; then the lens and the grain on the whole picture
    const R = name === "dock-xl" ? jobsBy[ori].useful : jobsBy[ori].land, dw = name === "dock-xl" ? 2880 : CFG[ori].dock[0] * 2;
    execFileSync("python3", [path.join(here, "plates.py"), "sujet", "--bg", `${r}-bg.png`, "--bgs", `${r}-bgshadow.png`, "--stand", `${r}-stand.png`, "--out", `${r}-sujet.png`, "--comp", `${r}.png`,
      ...finishArgs(ori, manifest[ori], CFG[ori].fond, R, dw, r, false)], { stdio: "inherit" });
    execFileSync("python3", [path.join(here, "plates.py"), "finish", `${r}.png`, `${r}.png`, "--grain", `${FINISH.flat * (name === "dock-xl" ? 1 : 1.35)},${FINISH.seed[ori] + 20}`], { stdio: "inherit" });
  }
}
if (steps.includes("encode")) {
  const { createRequire } = await import("node:module");
  const sharp = createRequire(path.join(repo, "package.json"))("sharp");
  const total = { l: [0, 0], p: [0, 0] };
  // FRAMES=0,1,40 and ORIS=l restrict the frames built (look development)
  const only = process.env.FRAMES ? new Set(process.env.FRAMES.split(",").map(Number)) : null, oris = (process.env.ORIS || "l,p").split(",");
  for (const [ori, c] of Object.entries(CFG)) for (let i = 0; i < c.frames; i++) {
    if ((only && !only.has(i)) || !oris.includes(ori)) continue;
    const id = String(i).padStart(2, "0"), raw = path.join(work, "raw");
    const out = path.join(raw, `${ori}-${id}-sujet.png`);
    execFileSync("python3", [path.join(here, "plates.py"), "sujet", "--bg", path.join(raw, `${ori}-bg.png`), "--bgs", path.join(raw, `${ori}-${id}-bgs.png`),
      "--stand", path.join(raw, `${ori}-${id}-st.png`), "--out", out, ...finishArgs(ori, manifest[ori], c.fond, manifest[ori].crop, c.width, path.join(raw, `${ori}-${id}`), true)]);
    // frame 0 IS the built plate: cut from the jour sujet (PLATES=<make.py raw dir>), so the hand-off from bati is exact
    const plate = process.env.PLATES && path.join(process.env.PLATES, `jour-${ori}-sujet.png`);
    if (i === 0 && plate && fs.existsSync(plate)) {
      const m = manifest[ori];
      execFileSync("python3", [path.join(here, "plates.py"), "crop0", "--sujet", plate, "--crop", [m.crop.x, m.crop.y, m.crop.w, m.crop.h].join(","),
        "--fond", c.fond.join(","), "--size", m.size.join(","), "--out", out]);
    }
    const base = path.join(OUT, "replier", `${ori}-${id}`);
    const img = sharp(out);
    const av = await img.clone().avif({ quality: +(process.env.QT || (ori === "l" ? 46 : 52)), bitdepth: 10, effort: 5 }).toFile(base + ".avif"); // ≈ 1.6 MB / 0.7 MB
    const wb = await img.clone().webp({ quality: 84, alphaQuality: 90, effort: 5 }).toFile(base + ".webp");
    total[ori][0] += av.size; total[ori][1] += wb.size;
  }
  for (const [name, dw, dh] of [["dock-l", 1600, 1066], ["dock-m", 1050, 700], ["dock-xl", 2880, 1800]]) {
    const src = path.join(work, "raw", `${name}.png`);
    if (!fs.existsSync(src)) continue;
    const img = sharp(src).removeAlpha().resize(dw, dh, { kernel: "lanczos3" });
    await img.clone().avif({ quality: 66, bitdepth: 10, effort: 6 }).toFile(path.join(OUT, name + ".avif"));
    await img.clone().webp({ quality: 90, effort: 6 }).toFile(path.join(OUT, name + ".webp"));
  }
  // the old frames beyond the new counts are removed, then the manifest goes live (same file name)
  for (const f of fs.readdirSync(path.join(OUT, "replier"))) {
    const m = /^([lp])-(\d+)\.(avif|webp)$/.exec(f);
    if (m && +m[2] >= CFG[m[1]].frames) fs.unlinkSync(path.join(OUT, "replier", f));
  }
  fs.copyFileSync(path.join(work, "replier.json"), path.join(OUT, "replier.json"));
  console.log("sequence bytes (avif, webp):", JSON.stringify(total));
}
