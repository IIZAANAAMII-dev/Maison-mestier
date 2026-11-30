// node geometrie.mjs <serve-root> <out.ts>
// « Les dessins de la Maison »: the stand in plan, in elevation and in axonometry, measured on the real
// model (components/trace/hero/stand-v4.ts, transpiled by art/lookdev/transpile.mjs into <serve-root>/gen).
// A hidden-line drawing done in software, the draftsman's way (as art/lookdev/render.js « trait »):
//   lines = open boundaries + creases (> 32°) + view-dependent silhouettes of every piece,
//   kept only where a depth buffer (orthographic, 420 px per metre) says they are seen;
//   the counter keeps one reed in four (the convention of the « trait » plate);
//   the monograms are drawn from their own outline (M_PATH), not from their bevels;
//   the plan is a horizontal section at 0,90 m above the stand floor: cut outlines + a light wash,
//   everything below seen from above, and the portique overhead as a dashed projection.
// Output: plain path strings in viewBox units, grouped by part and by line weight.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2]);
const out = path.resolve(process.argv[3]);
const T = await import(path.join(root, "three/build/three.module.js"));
const { mergeVertices } = await import(path.join(root, "node_modules/three/examples/jsm/utils/BufferGeometryUtils.js"));
const S = await import(path.join(root, "gen/stand-v4.js"));
const { M_PATH } = await import(path.join(root, "gen/paths.js"));

const stand = S.buildStand(T, null, { mPath: M_PATH });
stand.group.updateMatrixWorld(true);
// the draftsman's convention for the reeds: one in four
const body = stand.group.getObjectByName("comptoir-corps");
body.geometry = S.counterBodyGeometry(T, 4);
stand.group.updateMatrixWorld(true);

const Y0 = S.Y0, C = S.COUNTER, W = S.WALL, P = S.PLINTH;
const CUT = Y0 + 0.9;

// ───────── meshes as world triangles + edge lists ─────────
const SKIP_EDGES = /^(portique-filet|comptoir-monogramme|mur-monogramme)/;
const partOf = name => name.startsWith("socle") ? "socle" : name.startsWith("comptoir") ? "comptoir" : name.startsWith("mur") ? "mur" : "portique";
const DETAIL = /^(comptoir-corps|mur-cadre|socle-creux|comptoir-retrait)/;
const meshes = [];
stand.group.traverse(o => {
  if (!o.isMesh) return;
  const g0 = o.geometry.clone();
  for (const k of Object.keys(g0.attributes)) if (k !== "position") g0.deleteAttribute(k);
  const g = mergeVertices(g0, 1e-5);
  g.applyMatrix4(o.matrixWorld);
  const pos = g.attributes.position.array, idx = g.index.array;
  const faceN = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    faceN.push(l > 0 ? [nx / l, ny / l, nz / l] : null);
  }
  const edges = new Map();
  for (let t = 0; t < idx.length; t += 3) for (const [u, v] of [[idx[t], idx[t + 1]], [idx[t + 1], idx[t + 2]], [idx[t + 2], idx[t]]]) {
    const k = u < v ? u * 1e7 + v : v * 1e7 + u;
    const e = edges.get(k); if (e) e.push(t / 3); else edges.set(k, [t / 3]);
  }
  meshes.push({ name: o.name, part: partOf(o.name), detail: DETAIL.test(o.name), skip: SKIP_EDGES.test(o.name), pos, idx, faceN, edges });
});

// the two monograms, from their outline (same placement maths as monogramGeometry + buildCounter/buildWall)
function monogramLoops(height, cx, cy, zFace, step = 6) {
  const shapes = S.svgShapes(T, M_PATH);
  const pts = shapes.map(s => s.getPoints(step));
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const s of shapes) for (const p of s.getPoints(12)) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  const k = height / (y1 - y0), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  return pts.map(loop => loop.map(p => [cx + (p.x - mx) * k, cy - (p.y - my) * k, zFace]));
}
const yb = Y0 + C.toe, yt = Y0 + C.h - C.top;
const panelY = (yb + yt) / 2 + 0.03;
const counterFront = C.cz + C.d / 2;
const wallFront = W.cz + W.t / 2;
const M_LOOPS = [
  ...monogramLoops(C.panel.m, C.cx, panelY, counterFront - 0.0004 + 0.008),
  ...monogramLoops(W.m.h, W.m.x, W.m.y, wallFront + W.m.depth),
];

// ───────── views ─────────
const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function basis(dir) {
  dir = norm(dir);
  let right = cross([0, 1, 0], dir);
  if (Math.hypot(...right) < 1e-6) right = [1, 0, 0];
  right = norm(right);
  return { dir, right, up: cross(dir, right) };
}
const deg = Math.PI / 180;
const AZ = 34 * deg, EL = 27 * deg;
const VIEWS = {
  plan: { ...basis([0, 1, 0]), cut: CUT, scale: 80 },
  elevation: { ...basis([0, 0, 1]), scale: 80 },
  axo: { ...basis([Math.sin(AZ) * Math.cos(EL), Math.sin(EL), Math.cos(AZ) * Math.cos(EL)]), scale: 76 },
};

const RS = 420; // raster px per metre
const EPS = 0.006;

function runView(key) {
  const V = VIEWS[key];
  const proj = p => [dot(p, V.right), dot(p, V.up), dot(p, V.dir)];
  // bounds over everything (below the cut in plan)
  let X0 = 1e9, X1 = -1e9, Ya = 1e9, Yb = -1e9;
  for (const m of meshes) for (let i = 0; i < m.pos.length; i += 3) {
    const p = [m.pos[i], m.pos[i + 1], m.pos[i + 2]];
    const [x, y] = proj(p);
    X0 = Math.min(X0, x); X1 = Math.max(X1, x); Ya = Math.min(Ya, y); Yb = Math.max(Yb, y);
  }
  const pad = 8;
  const RW = Math.ceil((X1 - X0) * RS) + 2 * pad, RH = Math.ceil((Yb - Ya) * RS) + 2 * pad;
  const Z = new Float32Array(RW * RH).fill(-Infinity);
  const toR = (x, y) => [(x - X0) * RS + pad, (Yb - y) * RS + pad];
  const cut = V.cut;
  const groups = {};
  const add = (k, seg) => (groups[k] ||= []).push(seg);
  // rasterise
  for (const m of meshes) {
    const { pos, idx } = m;
    for (let t = 0; t < idx.length; t += 3) {
      const P3 = [idx[t], idx[t + 1], idx[t + 2]].map(i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]);
      if (cut !== undefined && P3.every(p => p[1] > cut)) continue;
      const q = P3.map(p => { const [x, y, z] = proj(p); const [rx, ry] = toR(x, y); return [rx, ry, z, p[1]]; });
      const minx = Math.max(0, Math.floor(Math.min(q[0][0], q[1][0], q[2][0]))), maxx = Math.min(RW - 1, Math.ceil(Math.max(q[0][0], q[1][0], q[2][0])));
      const miny = Math.max(0, Math.floor(Math.min(q[0][1], q[1][1], q[2][1]))), maxy = Math.min(RH - 1, Math.ceil(Math.max(q[0][1], q[1][1], q[2][1])));
      const [a, b, c] = q;
      const den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
      if (Math.abs(den) < 1e-12) continue;
      for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
        const px = x + 0.5, py = y + 0.5;
        const w1 = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (py - c[1])) / den;
        const w2 = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (py - c[1])) / den;
        const w3 = 1 - w1 - w2;
        if (w1 < -1e-6 || w2 < -1e-6 || w3 < -1e-6) continue;
        if (cut !== undefined && w1 * a[3] + w2 * b[3] + w3 * c[3] > cut) continue;
        const z = w1 * a[2] + w2 * b[2] + w3 * c[2];
        const i = y * RW + x;
        if (z > Z[i]) Z[i] = z;
      }
    }
  }
  // plan: the section. Cut outlines per mesh; closed loops are filled into the depth buffer at the cut
  // (a cut solid hides what lies inside it, as poché), and the counter and wall loops get a light wash.
  const secByMesh = new Map();
  if (cut !== undefined) {
    const s0 = V.scale;
    for (const m of meshes) {
      const { pos, idx } = m;
      const segs = [];
      for (let t = 0; t < idx.length; t += 3) {
        const P3 = [idx[t], idx[t + 1], idx[t + 2]].map(i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]);
        const hits = [];
        for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
          const p = P3[a], q = P3[b];
          if ((p[1] - cut) * (q[1] - cut) < 0) { const tt = (cut - p[1]) / (q[1] - p[1]); hits.push([p[0] + (q[0] - p[0]) * tt, p[2] + (q[2] - p[2]) * tt]); }
        }
        if (hits.length === 2) segs.push([(hits[0][0] - X0) * s0, (Yb + hits[0][1]) * s0, (hits[1][0] - X0) * s0, (Yb + hits[1][1]) * s0]);
      }
      if (segs.length) secByMesh.set(m, segs);
    }
    const k = RS / s0;
    for (const [m, segs] of secByMesh) {
      const loops = chain(segs, 0.02).filter(l => l.length > 3 && Math.hypot(l[0][0] - l.at(-1)[0], l[0][1] - l.at(-1)[1]) < 0.05);
      if (!loops.length) continue;
      const edgesR = [];
      for (const l of loops) for (let i = 0; i < l.length - 1; i++) edgesR.push([l[i][0] * k + pad, l[i][1] * k + pad, l[i + 1][0] * k + pad, l[i + 1][1] * k + pad]);
      let ymin = Infinity, ymax = -Infinity;
      for (const e of edgesR) { ymin = Math.min(ymin, e[1], e[3]); ymax = Math.max(ymax, e[1], e[3]); }
      for (let y = Math.max(0, Math.floor(ymin)); y <= Math.min(RH - 1, Math.ceil(ymax)); y++) {
        const yc = y + 0.5, xs = [];
        for (const [x1, y1, x2, y2] of edgesR) if ((y1 <= yc) !== (y2 <= yc)) xs.push(x1 + ((yc - y1) / (y2 - y1)) * (x2 - x1));
        xs.sort((u, v) => u - v);
        for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i] - 0.5)); x <= Math.min(RW - 1, Math.floor(xs[i + 1] - 0.5)); x++) {
          const j = y * RW + x; if (cut > Z[j]) Z[j] = cut;
        }
      }
      if (/^(comptoir-corps|mur-toile)$/.test(m.name)) (groups.lavis ||= []).push(...loops);
    }
  }
  const seen = (rx, ry, z) => {
    const ix = Math.floor(rx), iy = Math.floor(ry);
    let m = Infinity;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = ix + dx, y = iy + dy;
      if (x < 0 || y < 0 || x >= RW || y >= RH) { m = -Infinity; continue; }
      m = Math.min(m, Z[y * RW + x]);
    }
    return z >= m - EPS;
  };
  // output units
  const s = V.scale;
  const OX = 0, OY = 0;
  const toO = (x, y) => [(x - X0) * s + OX, (Yb - y) * s + OY];
  // visible sub-segments of a 3D segment
  const visibleRuns = (p, q, k) => {
    const [px, py, pz] = proj(p), [qx, qy, qz] = proj(q);
    const [prx, pry] = toR(px, py), [qrx, qry] = toR(qx, qy);
    const L = Math.hypot(qrx - prx, qry - pry);
    const n = Math.max(1, Math.ceil(L / 0.7));
    const vis = new Uint8Array(n + 1);
    for (let i = 0; i <= n; i++) { const t = i / n; vis[i] = seen(prx + (qrx - prx) * t, pry + (qry - pry) * t, pz + (qz - pz) * t) ? 1 : 0; }
    // close hidden gaps shorter than 4 samples (depth-buffer flicker at grazing angles), then drop specks
    for (let i = 0; i <= n;) {
      if (vis[i]) { i++; continue; }
      let j = i; while (j <= n && !vis[j]) j++;
      if (i > 0 && j <= n && j - i < 4) for (let m = i; m < j; m++) vis[m] = 1;
      i = j;
    }
    for (let i = 0; i <= n;) {
      if (!vis[i]) { i++; continue; }
      let j = i; while (j <= n && vis[j]) j++;
      const isWhole = i === 0 && j === n + 1;
      if (!isWhole && j - i < 3) for (let m = i; m < j; m++) vis[m] = 0;
      else {
        const t0 = i / n, t1 = (j - 1) / n;
        if (t1 > t0) {
          const a = toO(px + (qx - px) * t0, py + (qy - py) * t0), b = toO(px + (qx - px) * t1, py + (qy - py) * t1);
          add(k, [a[0], a[1], b[0], b[1]]);
        }
      }
      i = j;
    }
  };
  const clipBelow = (p, q) => {
    if (cut === undefined) return [p, q];
    if (p[1] > cut && q[1] > cut) return null;
    if (p[1] <= cut && q[1] <= cut) return [p, q];
    const t = (cut - p[1]) / (q[1] - p[1]);
    const r = [p[0] + (q[0] - p[0]) * t, cut, p[2] + (q[2] - p[2]) * t];
    return p[1] <= cut ? [p, r] : [r, q];
  };
  const crease = Math.cos(25 * deg);
  for (const m of meshes) {
    if (m.skip) continue;
    const { pos, faceN, edges } = m;
    const facing = faceN.map(n => (n ? dot(n, V.dir) : 0));
    const k = `${m.part}${m.detail ? "-detail" : ""}`;
    for (const [key, fs] of edges) {
      let draw = false;
      if (fs.length === 1) draw = true;
      else if (fs.length === 2) {
        const n1 = faceN[fs[0]], n2 = faceN[fs[1]];
        if (!n1 || !n2) continue;
        if (dot(n1, n2) < crease) draw = true;
        else {
          const s1 = facing[fs[0]] > 1e-6, s2 = facing[fs[1]] > 1e-6;
          if (s1 !== s2) draw = true;
        }
      }
      if (!draw) continue;
      const u = Math.floor(key / 1e7), v = key % 1e7;
      const p = [pos[u * 3], pos[u * 3 + 1], pos[u * 3 + 2]], q = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]];
      const c = clipBelow(p, q);
      if (c) visibleRuns(c[0], c[1], k);
    }
  }
  if (key !== "plan") for (const loop of M_LOOPS) for (let i = 0; i < loop.length; i++) {
    const p = loop[i], q = loop[(i + 1) % loop.length];
    visibleRuns(p, q, "monogramme");
  }
  // plan: the section (cut outlines) and the portique overhead
  if (cut !== undefined) {
    for (const [m, segs] of secByMesh) for (const seg of segs) add(`coupe-${m.part}`, seg);
    // overhead: the boundaries of the lacquer face above the cut, projected
    const face = meshes.find(m => m.name === "portique-laque");
    const over = [];
    for (const [key, fs] of face.edges) {
      if (fs.length !== 1) continue;
      const u = Math.floor(key / 1e7), v = key % 1e7;
      const p = [face.pos[u * 3], face.pos[u * 3 + 1], face.pos[u * 3 + 2]], q = [face.pos[v * 3], face.pos[v * 3 + 1], face.pos[v * 3 + 2]];
      if (p[1] <= cut && q[1] <= cut) continue;
      let a = p, b = q;
      if (p[1] <= cut || q[1] <= cut) { const tt = (cut - p[1]) / (q[1] - p[1]); const r = [p[0] + (q[0] - p[0]) * tt, cut, p[2] + (q[2] - p[2]) * tt]; if (p[1] <= cut) a = r; else b = r; }
      const A = toO(...proj(a)), B = toO(...proj(b));
      over.push([A[0], A[1], B[0], B[1]]);
    }
    groups["surplomb"] = over;
  }
  // anchors (output units)
  const O3 = p => { const [x, y] = proj(p); return toO(x, y).map(v => +v.toFixed(1)); };
  const A = stand.measures.anchors;
  const v3 = v => [v.x, v.y, v.z];
  const anchors = {
    crownTop: O3(v3(A.crownTop)), counterTop: O3(v3(A.counterTop)), wallM: O3(v3(A.wallM)), counter: O3(v3(A.counter)), center: O3(v3(A.center)),
    // plinth corners on the top face (the straight edges: the squircle's tangents) and the floor
    plinthFrontLeft: O3([P.cx - P.w / 2, Y0, P.cz + P.d / 2]), plinthFrontRight: O3([P.cx + P.w / 2, Y0, P.cz + P.d / 2]),
    plinthBackLeft: O3([P.cx - P.w / 2, Y0, P.cz - P.d / 2]), plinthBackRight: O3([P.cx + P.w / 2, Y0, P.cz - P.d / 2]),
    plinthFrontLeftFloor: O3([P.cx - P.w / 2, 0, P.cz + P.d / 2]), plinthFrontRightFloor: O3([P.cx + P.w / 2, 0, P.cz + P.d / 2]),
    portiqueFoot: O3(v3(A.cotes[1].from)), portiqueTop: O3(v3(A.cotes[1].to)),
    counterLeftFront: O3([C.cx - C.w / 2, Y0, counterFront]), counterRightFront: O3([C.cx + C.w / 2, Y0, counterFront]),
    counterTopLeftFront: O3([C.cx - C.w / 2, Y0 + C.h, counterFront]),
    wallTopLeft: O3([W.cx - W.w / 2, W.top, wallFront]), wallTopRight: O3([W.cx + W.w / 2, W.top, wallFront]),
  };
  const box = [Math.round((X1 - X0) * s * 10) / 10, Math.round((Yb - Ya) * s * 10) / 10];
  return { groups, anchors, box, scale: s };
}

// ───────── chain, simplify, format ─────────
function chain(segs, tol = 0.02) {
  const key = (x, y) => `${Math.round(x / tol)}_${Math.round(y / tol)}`;
  const ends = new Map();
  const used = new Uint8Array(segs.length);
  segs.forEach((s, i) => {
    for (const [x, y] of [[s[0], s[1]], [s[2], s[3]]]) { const k = key(x, y); const e = ends.get(k); if (e) e.push(i); else ends.set(k, [i]); }
  });
  const lines = [];
  const walk = (line, x, y) => {
    for (;;) {
      const e = ends.get(key(x, y));
      const i = e?.find(j => !used[j]);
      if (i === undefined) return;
      used[i] = 1;
      const s = segs[i];
      const fwd = key(s[0], s[1]) === key(x, y);
      x = fwd ? s[2] : s[0]; y = fwd ? s[3] : s[1];
      line.push([x, y]);
    }
  };
  segs.forEach((s, i) => {
    if (used[i]) return;
    used[i] = 1;
    const line = [[s[0], s[1]], [s[2], s[3]]];
    walk(line, s[2], s[3]);
    const back = [[s[0], s[1]]];
    walk(back, s[0], s[1]);
    lines.push([...back.slice(1).reverse(), ...line]);
  });
  return lines;
}
function rdp(pts, eps) {
  if (pts.length < 3) return pts;
  const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1];
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-9;
  let imax = 0, dmax = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = L > 1e-9 ? Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / L : Math.hypot(pts[i][0] - ax, pts[i][1] - ay);
    if (d > dmax) { dmax = d; imax = i; }
  }
  if (dmax <= eps) return [pts[0], pts[pts.length - 1]];
  return [...rdp(pts.slice(0, imax + 1), eps).slice(0, -1), ...rdp(pts.slice(imax), eps)];
}
const lenOf = pts => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
const f1 = v => (Math.round(v * 10) / 10).toString();
function toPath(lines, ox, oy) {
  return lines.map(pts => "M" + pts.map(([x, y]) => `${f1(x + ox)} ${f1(y + oy)}`).join("L")).join("");
}
function dashed(lines, dash = 5, gap = 3.5) {
  const outL = [];
  for (const pts of lines) {
    let on = true, left = dash, cur = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      let [ax, ay] = pts[i - 1]; const [bx, by] = pts[i];
      let seg = Math.hypot(bx - ax, by - ay);
      while (seg > 1e-9) {
        const step = Math.min(seg, left);
        const t = step / seg;
        const nx = ax + (bx - ax) * t, ny = ay + (by - ay) * t;
        if (on) cur.push([nx, ny]);
        seg -= step; left -= step; ax = nx; ay = ny;
        if (left <= 1e-9) {
          if (on && cur.length > 1) outL.push(cur);
          on = !on; left = on ? dash : gap; cur = on ? [[ax, ay]] : [];
        }
      }
    }
    if (on && cur.length > 1) outL.push(cur);
  }
  return outL;
}
// sort lines so a stroke-order draw sweeps left → right (then top → bottom)
const sortLines = lines => lines.sort((a, b) => Math.min(...a.map(p => p[0])) - Math.min(...b.map(p => p[0])));

const result = {};
for (const key of Object.keys(VIEWS)) {
  const t0 = Date.now();
  const { groups, anchors, box, scale } = runView(key);
  // margins: room for the dimension lines and labels around the drawing
  const M = key === "plan" ? { l: 64, r: 92, t: 44, b: 72 } : key === "elevation" ? { l: 84, r: 60, t: 40, b: 70 } : { l: 70, r: 70, t: 40, b: 66 };
  const paths = {};
  let segCount = 0, lineCount = 0;
  // merge groups into drawable layers, then remove lines that another (earlier) line already covers:
  // rounded and chamfered edges give several creases a few millimetres apart; the drawing keeps one.
  const LAYERS = [
    ["coupe", k => k.startsWith("coupe-")],
    ["socle", k => k === "socle"], ["mur", k => k === "mur"], ["comptoir", k => k === "comptoir"], ["portique", k => k === "portique"],
    ["detail", k => k.endsWith("-detail")], ["monogramme", k => k === "monogramme"],
  ];
  const CELL = 0.45;
  const covered = new Set();
  const ck = (x, y) => `${Math.floor(x / CELL)}_${Math.floor(y / CELL)}`;
  const isCovered = (x, y) => {
    const cx0 = Math.floor(x / CELL), cy0 = Math.floor(y / CELL);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (covered.has(`${cx0 + dx}_${cy0 + dy}`)) return true;
    return false;
  };
  const resample = (pts, step) => {
    const outP = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
      const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L / step));
      for (let j = 1; j <= n; j++) outP.push([ax + ((bx - ax) * j) / n, ay + ((by - ay) * j) / n]);
    }
    return outP;
  };
  for (const [layer, test] of LAYERS) {
    const segs = Object.entries(groups).filter(([k]) => test(k)).flatMap(([, v]) => v);
    if (!segs.length) continue;
    segCount += segs.length;
    let lines = chain(segs).map(l => rdp(l, 0.12)).filter(l => lenOf(l) > 0.6);
    lines.sort((u, v) => lenOf(v) - lenOf(u));
    const kept = [];
    for (const l of lines) {
      const pts = resample(l, 0.3);
      const flags = pts.map(([x, y]) => isCovered(x, y));
      // keep the uncovered runs (a line partly drawn already keeps only its new part)
      let run = [];
      const flush = () => { if (run.length > 1 && lenOf(run) > 1.2) kept.push(rdp(run, 0.12)); run = []; };
      pts.forEach((pt, i) => { if (!flags[i]) run.push(pt); else flush(); });
      flush();
      for (const [x, y] of pts) covered.add(ck(x, y));
    }
    sortLines(kept);
    lineCount += kept.length;
    paths[layer] = toPath(kept, M.l, M.t);
  }
  if (groups.surplomb) {
    const lines = dashed(chain(groups.surplomb).map(l => rdp(l, 0.25)).filter(l => lenOf(l) > 2));
    sortLines(lines);
    paths.surplomb = toPath(lines, M.l, M.t);
  }
  if (groups.lavis) paths.lavis = groups.lavis.map(l => toPath([rdp(l, 0.12)], M.l, M.t) + "Z").join("");
  // the plan's section as closed loops, for a light wash (poché)
  const shift = ([x, y]) => [+(x + M.l).toFixed(1), +(y + M.t).toFixed(1)];
  const anc = Object.fromEntries(Object.entries(anchors).map(([k, v]) => [k, shift(v)]));
  result[key] = { w: Math.round(box[0] + M.l + M.r), h: Math.round(box[1] + M.t + M.b), scale, paths, anchors: anc };
  console.log(key, "segments", segCount, "lines", lineCount, "chars", Object.values(paths).reduce((s, p) => s + p.length, 0), `${Date.now() - t0} ms`);
}

const meas = stand.measures;
const header = `// Generated by components/dessins/outils/geometrie.mjs from components/trace/hero/stand-v4.ts (do not edit by hand).
// The stand seen in plan (a section at 0,90 m above the stand floor), in front elevation and in axonometry
// (azimuth 34°, elevation 27°), orthographic. Hidden lines removed with a depth buffer at 420 px per metre;
// counter: one reed in four (the draftsman's convention of the « trait » plate). Units: viewBox units,
// \`scale\` units per metre. Groups: <part> (profile lines), <part>-detail (reeds, frame, shadow gaps),
// monogramme (the two M outlines), coupe-<part> (plan: cut outlines), surplomb (plan: the portique overhead, dashed).
`;
const body2 = `export type StandVue = {
  w: number; h: number; scale: number;
  paths: Readonly<Record<string, string>>;
  anchors: Readonly<Record<string, readonly [number, number]>>;
};

/** Measures of the model (metres), as stand-v4.ts reports them. */
export const STAND_MESURES = ${JSON.stringify({
  plinthWidth: meas.plinthWidth, plinthDepth: meas.plinthDepth, portiqueHeight: meas.portiqueHeight,
  counterWidth: C.w, counterDepth: C.d, counterHeight: C.h, reedPitch: C.reed.pitch, reedRadius: C.reed.r,
  wallWidth: W.w, wallHeight: Math.round((W.top - Y0) * 100) / 100, cut: Math.round((CUT - Y0) * 100) / 100,
})} as const;

/** The counter (COUNTER of stand-v4.ts, metres): for the counter detail drawn by hand in the library. */
export const STAND_COMPTOIR = ${JSON.stringify(C)} as const;

export const STAND_VUES: Readonly<Record<"plan" | "elevation" | "axo", StandVue>> = ${JSON.stringify(result, null, 0)
  .replace(/"paths":\{/g, '\n  "paths":{').replace(/","/g, '",\n    "')};
`;
fs.writeFileSync(out, header + "\n" + body2);
console.log("wrote", out, (fs.statSync(out).size / 1024).toFixed(1), "KB");
