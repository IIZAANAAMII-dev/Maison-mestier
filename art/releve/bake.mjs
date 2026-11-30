// « Le relevé » (direction §9.13.1): bakes the stand's survey from the shared stand module, read only.
//   node art/releve/bake.mjs
// Reads components/trace/hero/stand-v4.ts and components/graphics/paths.ts (transpiled into a temporary folder, never
// edited) and writes public/releve/:
//   releve-core.bin   phones, and the first half of every desktop load: the first 24 k survey points, 6 k condense
//                     pairs and the whole line drawing (main edges, detail edges, the two hero silhouettes)
//   releve-plus.bin   desktop only: survey points 24 k → 62 k and condense pairs 6 k → 14 k
//   releve.json       offsets, counts, the quantisation box, the measured cotes and anchors (world, metres)
// Re-run after any change to stand-v4.ts: the survey is registered with the plates by construction (same geometry,
// same cameras).
//
// The cloud is area-weighted per part (reeds and monograms denser, faces looking down dropped) and globally shuffled,
// so any prefix is a uniform sub-sample. The drawing is « one line per silhouette » (§9.13.1): the portique is drawn
// from its two band edges and its two clean end cuts (not from every face of its 36 mm section), and near-parallel
// duplicates closer than 4.5 cm (a chamfer, a shadow gap, the two faces of a slab) are merged into one line.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const require = createRequire(path.join(repo, "package.json"));
const ts = require("typescript");
const out = path.join(repo, "public/releve");
fs.mkdirSync(out, { recursive: true });

// ── the stand module, transpiled to a temporary folder (imports rewritten to the repository's three) ──────────────
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "releve-"));
const threeMain = pathToFileURL(path.join(repo, "node_modules/three/build/three.module.js")).href;
const threeJsm = pathToFileURL(path.join(repo, "node_modules/three/examples/jsm/")).href;
const compile = (src, name) => {
  let js = ts.transpileModule(fs.readFileSync(path.join(repo, src), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  js = js.split('"three/examples/jsm/').join(`"${threeJsm}`).split('"three"').join(`"${threeMain}"`);
  fs.writeFileSync(path.join(tmp, name), js);
};
compile("components/trace/hero/stand-v4.ts", "stand-v4.mjs");
compile("components/graphics/paths.ts", "paths.mjs");
const T = await import(threeMain);
const { MeshSurfaceSampler } = await import(threeJsm + "math/MeshSurfaceSampler.js");
const { mergeVertices } = await import(threeJsm + "utils/BufferGeometryUtils.js");
const S = await import(pathToFileURL(path.join(tmp, "stand-v4.mjs")).href);
const { M_PATH } = await import(pathToFileURL(path.join(tmp, "paths.mjs")).href);
fs.rmSync(tmp, { recursive: true, force: true });

const N = 62000, N_CORE = 24000;     // survey points: desktop, phones (any prefix is uniform)
const NC = 14000, NC_CORE = 6000;    // points that condense onto the drawing
let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const st = S.buildStand(T, null, { mPath: M_PATH });
st.group.updateMatrixWorld(true);

// parts: [name, id, density weight, drop faces looking down, drawing class]
// ids: 0 slab, 1 shadow and toe, 2 counter body (reeds), 3 counter top (lacquer), 4 counter panel, 5 counter M,
//      6 wall fabric, 7 wall frame, 8 wall M, 9 portique lacquer, 10 portique fillet
const PART = [
  [/^socle-dalle/, 0, 0.62, true, "main"], [/^socle-creux/, 1, 0.12, true, "main"], [/^comptoir-corps/, 2, 2.6, false, "detail"],
  [/^comptoir-retrait/, 1, 0.3, false, "main"], [/^comptoir-plateau/, 3, 1.6, false, "main"], [/^comptoir-panneau/, 4, 2.2, false, "main"],
  [/^comptoir-monogramme/, 5, 14, false, "detail"], [/^mur-toile/, 6, 0.95, false, "main"], [/^mur-cadre/, 7, 3.2, false, "main"],
  [/^mur-socle/, 1, 0.3, false, "main"], [/^mur-monogramme/, 8, 7, false, "detail"], [/^portique-(laque|revers)/, 9, 1.35, false, "portique"],
  [/^portique-filet/, 10, 3.4, false, "portique"],
];
const meshes = [];
st.group.traverse(o => {
  if (!o.isMesh) return;
  const spec = PART.find(([re]) => re.test(o.name));
  if (!spec) { console.log("skip", o.name); return; }
  const g = o.geometry, p = g.attributes.position, idx = g.index;
  let area = 0; const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3();
  const cnt = idx ? idx.count : p.count;
  for (let i = 0; i < cnt; i += 3) {
    A.fromBufferAttribute(p, idx ? idx.getX(i) : i).applyMatrix4(o.matrixWorld);
    B.fromBufferAttribute(p, idx ? idx.getX(i + 1) : i + 1).applyMatrix4(o.matrixWorld);
    C.fromBufferAttribute(p, idx ? idx.getX(i + 2) : i + 2).applyMatrix4(o.matrixWorld);
    area += B.sub(A).cross(C.sub(A)).length() / 2;
  }
  meshes.push({ mesh: o, part: spec[1], w: spec[2], down: spec[3], cls: spec[4], area });
});

// ── the survey cloud ──────────────────────────────────────────────────────────────────────────────────────────────
const total = meshes.reduce((s, m) => s + m.w * m.area * (m.down ? 0.5 : 1), 0);
const pts = [];
const pos = new T.Vector3(), nor = new T.Vector3(), nm = new T.Matrix3();
for (const m of meshes) {
  const want = Math.round((N * 1.01 * m.w * m.area * (m.down ? 0.5 : 1)) / total);
  const sampler = new MeshSurfaceSampler(m.mesh).setRandomGenerator(rnd).build();
  nm.getNormalMatrix(m.mesh.matrixWorld);
  let got = 0, tries = 0;
  while (got < want && tries < want * 6) {
    tries++;
    sampler.sample(pos, nor);
    pos.applyMatrix4(m.mesh.matrixWorld); nor.applyMatrix3(nm).normalize();
    if (m.down && nor.y < -0.5) continue;
    pts.push([pos.x, pos.y, pos.z, nor.x, nor.y, nor.z, m.part]); got++;
  }
}
for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
pts.length = Math.min(pts.length, N);
console.log("cloud", pts.length);

// ── the drawing ──────────────────────────────────────────────────────────────────────────────────────────────────
// The portique: its two band edges (the outer line of the champagne fillets) and its two end cuts, from the same
// frames and profiles as stand-v4.ts buildRibbon (ribbonFrames, knots and the twist of RIBBON; bandAxes is private
// there, so it is restated here in four lines).
const R = S.RIBBON, F = S.ribbonFrames(T, R), NR = F.points.length - 1;
const axes = F.points.map((_, i) => {
  const th = S.knots(R.twist, i / NR), t = F.tangents[i], n0 = F.normals[i], m0 = new T.Vector3().crossVectors(t, n0);
  return n0.clone().multiplyScalar(Math.cos(th)).addScaledVector(m0, Math.sin(th));
});
const half = F.points.map((_, i) => S.knots(R.width, i / NR) / 2);
const edgeAt = (i, s) => F.points[i].clone().addScaledVector(axes[i], s * half[i]);
const portique = [];
const STEP = 2; // 200 segments a side: smooth at any size, half the instances
for (const s of [-1, 1]) for (let i = 0; i < NR; i += STEP) {
  const a = edgeAt(i, s), b = edgeAt(Math.min(NR, i + STEP), s);
  portique.push([a.x, a.y, a.z, b.x, b.y, b.z, 9]);
}
for (const i of [0, NR]) { const a = edgeAt(i, -1), b = edgeAt(i, 1); portique.push([a.x, a.y, a.z, b.x, b.y, b.z, 9]); }

function meshEdges(eyes) {
  const main = [], detail = [], sil = eyes.map(() => []);
  for (const m of meshes) {
    if (m.cls === "portique") continue;
    const o = m.mesh;
    const g0 = o.geometry.clone();
    for (const k of Object.keys(g0.attributes)) if (k !== "position") g0.deleteAttribute(k);
    const g = mergeVertices(g0, 1e-5); g.applyMatrix4(o.matrixWorld);
    const P = g.attributes.position, idx = g.index.array;
    const fN = [], fC = [];
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
    for (let t = 0; t < idx.length; t += 3) {
      a.fromBufferAttribute(P, idx[t]); b.fromBufferAttribute(P, idx[t + 1]); c.fromBufferAttribute(P, idx[t + 2]);
      const n = new T.Vector3().subVectors(b, a).cross(new T.Vector3().subVectors(c, a));
      fN.push(n.lengthSq() > 0 ? n.normalize() : n); fC.push(a.clone().add(b).add(c).multiplyScalar(1 / 3));
    }
    const E = new Map();
    for (let t = 0; t < idx.length; t += 3) for (const [u, v] of [[idx[t], idx[t + 1]], [idx[t + 1], idx[t + 2]], [idx[t + 2], idx[t]]]) {
      const k = u < v ? u * 4194304 + v : v * 4194304 + u;
      const e = E.get(k); if (e) e.push(t / 3); else E.set(k, [t / 3]);
    }
    const crease = Math.cos(T.MathUtils.degToRad(30));
    const det = m.cls === "detail";
    for (const [k, fs] of E) {
      const u = Math.floor(k / 4194304), v = k % 4194304;
      const seg = [P.getX(u), P.getY(u), P.getZ(u), P.getX(v), P.getY(v), P.getZ(v), m.part];
      if (fs.length === 1) { (det ? detail : main).push(seg); continue; }
      if (fs.length !== 2) continue;
      const n1 = fN[fs[0]], n2 = fN[fs[1]];
      if (!n1.lengthSq() || !n2.lengthSq()) continue;
      if (n1.dot(n2) < crease) { (det ? detail : main).push(seg); continue; }
      eyes.forEach((eye, i) => {
        const s1 = n1.dot(eye.clone().sub(fC[fs[0]])), s2 = n2.dot(eye.clone().sub(fC[fs[1]]));
        if (s1 * s2 < 0) (det ? detail : sil[i]).push(seg);
      });
    }
    g0.dispose(); g.dispose();
  }
  return { main, detail, sil };
}
const eyes = [new T.Vector3(...S.CAMERAS.heroL.eye), new T.Vector3(...S.CAMERAS.heroP.eye)];
const ed = meshEdges(eyes);

/** Keeps one line where several near-parallel segments run within `tol` metres of each other (chamfers, the two
 *  faces of a slab, the shadow gap): the drawing reads as single lines. Segments are tested by samples every 2 cm. */
function dedupe(lists, tol, against = []) {
  const cell = tol;
  const grid = new Map();
  const kept = [];
  const key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  const samples = (s) => {
    const L = Math.hypot(s[3] - s[0], s[4] - s[1], s[5] - s[2]);
    const n = Math.max(1, Math.ceil(L / 0.02));
    const out = [];
    for (let i = 0; i <= n; i++) { const t = i / n; out.push([s[0] + (s[3] - s[0]) * t, s[1] + (s[4] - s[1]) * t, s[2] + (s[5] - s[2]) * t]); }
    return { out, L, d: L > 0 ? [(s[3] - s[0]) / L, (s[4] - s[1]) / L, (s[5] - s[2]) / L] : [0, 0, 0] };
  };
  const insert = (s) => {
    const id = kept.length; kept.push(s);
    const { out, L, d } = samples(s); s._L = L; s._d = d;
    for (const q of out) { const k = key(...q); const l = grid.get(k); if (l) { if (l[l.length - 1] !== id) l.push(id); } else grid.set(k, [id]); }
  };
  const distSeg = (q, s) => {
    const ax = s[0], ay = s[1], az = s[2];
    const vx = s[3] - ax, vy = s[4] - ay, vz = s[5] - az, L2 = vx * vx + vy * vy + vz * vz || 1e-12;
    // beside the kept segment only: a segment that continues it (a shared end, the same curve) is not a duplicate
    const t = ((q[0] - ax) * vx + (q[1] - ay) * vy + (q[2] - az) * vz) / L2;
    if (t < 0.02 || t > 0.98) return Infinity;
    return Math.hypot(q[0] - ax - vx * t, q[1] - ay - vy * t, q[2] - az - vz * t);
  };
  for (const s of against) insert(s);
  const base = kept.length;
  const result = lists.map(() => []);
  lists.forEach((list, li) => {
    for (const s of list) {
      const { out, L, d } = samples(s);
      if (L < 1e-4) continue;
      let hit = 0;
      for (const q of out) {
        const [cx, cy, cz] = [Math.floor(q[0] / cell), Math.floor(q[1] / cell), Math.floor(q[2] / cell)];
        let found = false;
        for (let dx = -1; dx <= 1 && !found; dx++) for (let dy = -1; dy <= 1 && !found; dy++) for (let dz = -1; dz <= 1 && !found; dz++) {
          const l = grid.get(`${cx + dx},${cy + dy},${cz + dz}`);
          if (!l) continue;
          for (const id of l) {
            const o = kept[id];
            if (Math.abs(o._d[0] * d[0] + o._d[1] * d[1] + o._d[2] * d[2]) < 0.94) continue;
            if (distSeg(q, o) < tol) { found = true; break; }
          }
        }
        if (found) hit++;
      }
      if (hit / out.length >= 0.6) continue;
      insert(s);
      result[li].push(s);
    }
  });
  void base;
  return result;
}
// priority: the portique, then the hero silhouettes, then creases and boundaries
const [mainP, silL0, mainE] = dedupe([portique, ed.sil[0], ed.main], 0.045);
const [silP0] = dedupe([ed.sil[1]], 0.045, [...mainP, ...mainE]);
const main = [...mainP, ...mainE];
const [detail] = dedupe([ed.detail], 0.012, main);
// pen order: from the floor up (a light jitter so the pen never reads as a scanline)
const order = s => Math.min(s[1], s[4]) + rnd() * 0.12;
for (const list of [main, detail, silL0, silP0]) list.sort((a, b) => order(a) - order(b));
console.log("edges main", main.length, "(portique", mainP.length + ")", "detail", detail.length, "silL", silL0.length, "silP", silP0.length,
  "· before", portique.length + ed.main.length, ed.detail.length, ed.sil[0].length, ed.sil[1].length);

// ── points that condense onto the drawing: uniform along the main lines and the landscape silhouettes ─────────────
const lines = [...main, ...silL0];
const len = lines.map(s => Math.hypot(s[3] - s[0], s[4] - s[1], s[5] - s[2]));
const cum = []; let L = 0; for (const l of len) { L += l; cum.push(L); }
const byPart = new Map(); pts.forEach((p, i) => { if (!byPart.has(p[6])) byPart.set(p[6], []); byPart.get(p[6]).push(i); });
const cond = [];
for (let i = 0; i < NC; i++) {
  const r = rnd() * L; let lo = 0, hi = cum.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < r) lo = mid + 1; else hi = mid; }
  const s = lines[lo], t = rnd();
  const x = s[0] + (s[3] - s[0]) * t, y = s[1] + (s[4] - s[1]) * t, z = s[2] + (s[5] - s[2]) * t;
  const pool = byPart.get(s[6]) ?? byPart.get(9);
  let best = -1, bd = 1e9;
  for (let k = 0; k < 10; k++) { const j = pool[Math.floor(rnd() * pool.length)], q = pts[j]; const d = (q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2; if (d < bd) { bd = d; best = j; } }
  const q = pts[best];
  cond.push([q[0], q[1], q[2], x, y, z, s[6]]);
}
for (let i = cond.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cond[i], cond[j]] = [cond[j], cond[i]]; }

// ── write: positions int16 over the stand's box (0.12 mm steps), normals int8, parts uint8 ────────────────────────
const BOX = { min: [-4, -0.2, -3.2], max: [4, 3.8, 2.6] };
const q16 = arr => Int16Array.from(arr, (v, i) => { const k = i % 3; return Math.max(-32767, Math.min(32767, Math.round(((v - BOX.min[k]) / (BOX.max[k] - BOX.min[k])) * 65534 - 32767))); });
function pack(entries) {
  const chunks = [], offsets = {};
  let off = 0;
  for (const [name, arr] of entries) {
    const pad = (4 - (off % 4)) % 4;   // every view starts 4-byte aligned
    if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; }
    offsets[name] = [off, arr.length, arr.constructor.name];
    chunks.push(Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength)); off += arr.byteLength;
  }
  return { buf: Buffer.concat(chunks), offsets };
}
const P3 = (list, a, b) => q16(list.slice(a, b).flatMap(p => [p[0], p[1], p[2]]));
const NOR = (list, a, b) => Int8Array.from(list.slice(a, b).flatMap(p => [p[3], p[4], p[5]].map(v => Math.round(v * 127))));
const PARTS = (list, a, b) => Uint8Array.from(list.slice(a, b).map(p => p[6]));
const SEG = list => q16(list.flatMap(s => s.slice(0, 6)));
const C3 = (a, b, o) => q16(cond.slice(a, b).flatMap(c => [c[o], c[o + 1], c[o + 2]]));
const core = pack([
  ["cloudPos", P3(pts, 0, N_CORE)], ["condStart", C3(0, NC_CORE, 0)], ["condEnd", C3(0, NC_CORE, 3)],
  ["linesMain", SEG(main)], ["linesDetail", SEG(detail)], ["linesSilL", SEG(silL0)], ["linesSilP", SEG(silP0)],
  ["cloudNor", NOR(pts, 0, N_CORE)], ["cloudPart", PARTS(pts, 0, N_CORE)], ["condPart", Uint8Array.from(cond.slice(0, NC_CORE).map(c => c[6]))],
]);
const plus = pack([
  ["cloudPos", P3(pts, N_CORE, N)], ["condStart", C3(NC_CORE, NC, 0)], ["condEnd", C3(NC_CORE, NC, 3)],
  ["cloudNor", NOR(pts, N_CORE, N)], ["cloudPart", PARTS(pts, N_CORE, N)], ["condPart", Uint8Array.from(cond.slice(NC_CORE).map(c => c[6]))],
]);
const A = st.measures.anchors;
const meta = {
  version: 1,
  note: "Baked by art/releve/bake.mjs from components/trace/hero/stand-v4.ts. Positions are int16 over box (min, max), normals int8 / 127.",
  box: BOX,
  count: {
    cloud: pts.length, cloudCore: N_CORE, cond: cond.length, condCore: NC_CORE,
    linesMain: main.length, linesDetail: detail.length, linesSilL: silL0.length, linesSilP: silP0.length,
  },
  core: core.offsets, plus: plus.offsets,
  bytes: { core: core.buf.length, plus: plus.buf.length },
  measures: st.measures.labels,
  cotes: A.cotes.map(c => ({ from: c.from.toArray().map(v => +v.toFixed(4)), to: c.to.toArray().map(v => +v.toFixed(4)), label: c.label, key: c.key })),
  anchors: { center: A.center.toArray(), counter: A.counter.toArray(), crownTop: A.crownTop.toArray() },
  plinth: { cx: S.PLINTH.cx, cz: S.PLINTH.cz, w: S.PLINTH.w, d: S.PLINTH.d, y: S.Y0 },
};
fs.writeFileSync(path.join(out, "releve-core.bin"), core.buf);
fs.writeFileSync(path.join(out, "releve-plus.bin"), plus.buf);
fs.writeFileSync(path.join(out, "releve.json"), JSON.stringify(meta, null, 1) + "\n");
const gz = b => require("node:zlib").gzipSync(b, { level: 9 }).length;
console.log("core", core.buf.length, "gzip", gz(core.buf), "· plus", plus.buf.length, "gzip", gz(plus.buf));
st.dispose();
