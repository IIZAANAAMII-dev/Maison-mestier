// node art/lookdev/measure.mjs <serve-root> [stand.glb]
// Measures the v3 ribbon in stand.glb and prints the width and
// twist knots baked into RIBBON (components/trace/hero/stand-v4.ts), expressed on the faired v4 centreline.
// The strip is 216 × 6 quads: its boundary loop splits into two long sides at the four sharp corners;
// paired points give the centreline, the width and the width direction; the front-face normals give the
// sign (front = lacquer, back = satin underside).
// The GLB left the site in v4 (nothing loads it); take it from history to re-measure:
//   git show 99f516b:public/trace/stand.glb > /tmp/stand.glb && node art/lookdev/measure.mjs serve /tmp/stand.glb
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(process.argv[2] || "serve");
const T = await import(path.join(root, "three/build/three.module.js"));
const { GLTFLoader } = await import(path.join(root, "three/examples/jsm/loaders/GLTFLoader.js"));
const S = await import(path.join(root, "gen/stand-v4.js"));
const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const buf = fs.readFileSync(process.argv[3] ? path.resolve(process.argv[3]) : path.join(repo, "public/trace/stand.glb"));
const gltf = await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "");
let mesh; gltf.scene.traverse(o => { if (o.isMesh && /Vermillon/.test(o.material.name)) mesh = o; });
const pos = mesh.geometry.attributes.position, nrm = mesh.geometry.attributes.normal, idx = mesh.geometry.index.array;
// weld, keep the big component (the ribbon face)
const key = new Map(), vid = new Int32Array(pos.count), P = [];
for (let i = 0; i < pos.count; i++) { const k = [pos.getX(i), pos.getY(i), pos.getZ(i)].map(v => Math.round(v * 2000)).join(","); let id = key.get(k); if (id === undefined) { id = key.size; key.set(k, id); P.push(new T.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i))); } vid[i] = id; }
const parent = new Int32Array(key.size).map((_, i) => i); const find = x => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
for (let t = 0; t < idx.length; t += 3) { const a = find(vid[idx[t]]); parent[find(vid[idx[t + 1]])] = a; parent[find(vid[idx[t + 2]])] = a; }
const cnt = new Map(); for (let t = 0; t < idx.length; t += 3) { const r = find(vid[idx[t]]); cnt.set(r, (cnt.get(r) || 0) + 1); }
const big = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0][0];
const tris = []; for (let t = 0; t < idx.length; t += 3) if (find(vid[idx[t]]) === big) tris.push([vid[idx[t]], vid[idx[t + 1]], vid[idx[t + 2]]]);
const E = new Map(), ek = (a, b) => (a < b ? a + "_" + b : b + "_" + a);
for (const [a, b, c] of tris) for (const [u, v] of [[a, b], [b, c], [c, a]]) E.set(ek(u, v), (E.get(ek(u, v)) || 0) + 1);
const adj = new Map();
for (const [k, n] of E) if (n === 1) { const [a, b] = k.split("_").map(Number); (adj.get(a) || adj.set(a, []).get(a)).push(b); (adj.get(b) || adj.set(b, []).get(b)).push(a); }
const start = adj.keys().next().value, loop = [start]; let prev = -1, cur = start;
for (;;) { const n = adj.get(cur).find(x => x !== prev); if (n === undefined || n === start) break; loop.push(n); prev = cur; cur = n; }
// corners = the four sharpest turns
const L = loop.length;
const turn = loop.map((v, i) => { const a = P[loop[(i - 1 + L) % L]], b = P[v], c = P[loop[(i + 1) % L]]; return [i, a.clone().sub(b).angleTo(c.clone().sub(b))]; });
const corners = turn.slice().sort((a, b) => a[1] - b[1]).slice(0, 4).map(c => c[0]).sort((a, b) => a - b);
const seg = (i, j) => { const out = []; for (let k = i; k !== j; k = (k + 1) % L) out.push(P[loop[k]]); out.push(P[loop[j]]); return out; };
const sides = [seg(corners[0], corners[1]), seg(corners[1], corners[2]), seg(corners[2], corners[3]), seg(corners[3], corners[0])].sort((a, b) => b.length - a.length);
const A = sides[0], B = sides[1].slice().reverse();
const n = Math.min(A.length, B.length);
// vertex normals of the face near a point
const nearN = p => { const o = new T.Vector3(); for (let j = 0; j < pos.count; j++) { if (Math.abs(pos.getX(j) - p.x) + Math.abs(pos.getY(j) - p.y) + Math.abs(pos.getZ(j) - p.z) < .15) o.add(new T.Vector3(nrm.getX(j), nrm.getY(j), nrm.getZ(j))); } return o.normalize(); };
const rows = [];
for (let i = 0; i < n; i++) { const a = A[Math.round(i * (A.length - 1) / (n - 1))], b = B[Math.round(i * (B.length - 1) / (n - 1))]; const c = a.clone().add(b).multiplyScalar(.5); rows.push({ c, b: a.clone().sub(b), n: nearN(c) }); }
// make A→B start at the foot (lowest end)
if (rows[0].c.y > rows[rows.length - 1].c.y) rows.reverse();
const F = S.ribbonFrames(T, S.RIBBON);
const N = F.points.length - 1;
const data = rows.map(r => {
  let best = 0, bd = 1e9; F.points.forEach((p, i) => { const d = p.distanceTo(r.c); if (d < bd) { bd = d; best = i; } });
  const t = F.tangents[best], n0 = F.normals[best], m0 = new T.Vector3().crossVectors(t, n0);
  const bdir = r.b.clone().sub(t.clone().multiplyScalar(r.b.dot(t))).normalize();
  let th = Math.atan2(bdir.dot(m0), bdir.dot(n0));
  const nn = new T.Vector3().crossVectors(t, bdir);
  if (r.n.lengthSq() > 0 && nn.dot(r.n) < 0) th += Math.PI;
  return { u: best / N, th, w: r.b.length(), dist: bd };
});
data.sort((a, b) => a.u - b.u);
for (let i = 1; i < data.length; i++) { while (data[i].th - data[i - 1].th > Math.PI) data[i].th -= 2 * Math.PI; while (data[i].th - data[i - 1].th < -Math.PI) data[i].th += 2 * Math.PI; }
const K = Number(process.argv[3] || 25);
const sample = (key, u, sig) => { let s = 0, ws = 0; for (const d of data) { const w = Math.exp(-((d.u - u) ** 2) / (2 * sig * sig)); s += d[key] * w; ws += w; } return s / ws; };
const twist = [], width = [];
for (let k = 0; k < K; k++) { const u = k / (K - 1); twist.push(+sample("th", u, .022).toFixed(4)); width.push(+sample("w", u, .03).toFixed(3)); }
console.log("max centre distance", Math.max(...data.map(d => d.dist)).toFixed(3), "m");
console.log("twist:", JSON.stringify(twist));
console.log("width:", JSON.stringify(width));
