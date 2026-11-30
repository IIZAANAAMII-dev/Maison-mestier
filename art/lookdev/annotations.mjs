// node art/lookdev/annotations.mjs <serve-root> <out-dir>
// Writes annotations-l.json and annotations-p.json (direction §6.3) in FOND pixel space (the overscan
// plate: 3168 × 1980 landscape, 1264 × 2734 portrait; the useful frame is its centred 1/1.1, 1/1.08).
// Every value is measured on the rebuilt stand (stand-v4.ts) and projected with the hero cameras.
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(process.argv[2] || "serve");
const out = path.resolve(process.argv[3] || ".");
const T = await import(path.join(root, "three/build/three.module.js"));
const S = await import(path.join(root, "gen/stand-v4.js"));
const { M_PATH } = await import(path.join(root, "gen/paths.js"));
const stand = S.buildStand(T, null, { mPath: M_PATH });
stand.group.updateMatrixWorld(true);
const m = stand.measures, A = m.anchors;
const cam = new T.PerspectiveCamera();
const LABELS = { crown: "Portique laqué", counterTop: "Comptoir d’accueil", wallM: "Mur d’image" };
// silhouette points for the stand box and the plinth outline
const sil = [];
stand.group.traverse(o => { if (o.isMesh) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 5) sil.push(new T.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); } });
const outline = S.squircleRect(S.PLINTH.w, S.PLINTH.d, S.PLINTH.r, S.PLINTH.n, 10).map(([x, y]) => new T.Vector3(x + S.PLINTH.cx, S.Y0, -y + S.PLINTH.cz));
for (const [ori, shotName, ov, fw, fh, capCss, dpr] of [["l", "heroL", 1.1, 3168, 1980, 150 * 0.64, 2], ["p", "heroP", 1.08, 1264, 2734, 64 * 0.64, 3]]) {
  const shot = S.overscan(S.CAMERAS[shotName], ov);
  S.placeCamera(cam, shot, fw, fh);
  const px = v => { const p = v.clone().project(cam); return [Math.round(((p.x + 1) / 2) * fw * 10) / 10, Math.round(((1 - p.y) / 2) * fh * 10) / 10]; };
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const v of sil) { const [x, y] = px(v); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const crownTop = y0;
  const capPx = capCss * dpr; // cap height of « Faire impression. » in fond pixels (.t-hero, Newsreader cap ≈ .64 em)
  const json = {
    frame: [fw, fh],
    useful: { x: (fw - fw / ov) / 2, y: (fh - fh / ov) / 2, w: fw / ov, h: fh / ov },
    cotes: m.anchors.cotes.map(c => {
      // phones: the width line is drawn on the plinth top where its straight sides begin (its ends keep the gutter)
      const from = c.from.clone(), to = c.to.clone();
      if (ori === "p" && c.key === "plinthWidth") { from.z = to.z = S.PLINTH.cz + S.PLINTH.d / 2 - S.PLINTH.r; from.y = to.y = S.Y0 + 0.002; }
      return { from: px(from), to: px(to), label: c.label, part: c.key === "plinthWidth" ? "socle" : "portique" };
    }),
    reperes: Object.entries(LABELS).map(([k, label]) => ({ at: px(A[k]), label })),
    counter: px(A.counter),
    standCenter: px(A.center),
    crownTop,
    masthead: ori === "l" ? {
      // one line: cap top such that the crown covers 16 % of the cap height (12–20 % allowed)
      top: Math.round(crownTop - capPx * 0.84),
      baseline: Math.round(crownTop + capPx * 0.16),
      coverMax: Math.round(capPx * 0.2),
      capHeight: Math.round(capPx),
    } : {
      // two lines (« Faire / impression. »): the crown touches only the descenders of line 2
      // (Newsreader p descender ≈ .22 em); baseline of line 2 in fond pixels
      baseline: Math.round(crownTop - 64 * 0.22 * dpr * 0.85),
      lines: 2,
      capHeight: Math.round(capPx),
    },
    standBox: [x0, y0, x1, y1].map(v => Math.round(v)),
    plinth: outline.map(px),
    measures: { plinthWidth: m.plinthWidth, plinthDepth: m.plinthDepth, portiqueHeight: m.portiqueHeight, unit: "m" },
  };
  if (ori === "p") delete json.reperes; // mobile: two dimension lines only (direction §4.2.4)
  fs.writeFileSync(path.join(out, `annotations-${ori}.json`), JSON.stringify(json, null, 1));
  console.log(ori, "crownTop", crownTop, "standBox", json.standBox, json.masthead, json.cotes.map(c => c.label));
}
