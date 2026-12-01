// The draftsman's tools: plain functions that return SVG path data in viewBox units. No React, no DOM.
// Every drawing of the library is built from these, so the whole set shares one hand: round caps,
// open arrowheads of 6 units at ±18°, 3-unit gaps at extension lines, leaders from a 1.8-unit ring.
import type { Legende, Nature, PlanDessin, Trait } from "./types";

export type Pt = readonly [number, number];

const n1 = (v: number) => {
  const r = Math.round(v * 10) / 10;
  return Object.is(r, -0) ? "0" : String(r);
};
const pt = ([x, y]: Pt) => `${n1(x)} ${n1(y)}`;

/** A straight line. */
export const ligne = (a: Pt, b: Pt) => `M${pt(a)}L${pt(b)}`;

/** An open or closed polyline. */
export const poly = (pts: readonly Pt[], ferme = false) => `M${pts.map(pt).join("L")}${ferme ? "Z" : ""}`;

/** A rounded rectangle, drawn clockwise from the top edge (so it draws like a pen going round). */
export function rect(x: number, y: number, w: number, h: number, r = 0) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  if (!r) return `M${pt([x, y])}H${n1(x + w)}V${n1(y + h)}H${n1(x)}Z`;
  const a = (ex: number, ey: number) => `A${n1(r)} ${n1(r)} 0 0 1 ${n1(ex)} ${n1(ey)}`;
  return `M${pt([x + r, y])}H${n1(x + w - r)}${a(x + w, y + r)}V${n1(y + h - r)}${a(x + w - r, y + h)}H${n1(x + r)}${a(x, y + h - r)}V${n1(y + r)}${a(x + r, y)}Z`;
}

/** A circle as two arcs, starting at its leftmost point, clockwise. */
export function cercle(cx: number, cy: number, r: number) {
  return `M${pt([cx - r, cy])}A${n1(r)} ${n1(r)} 0 1 1 ${pt([cx + r, cy])}A${n1(r)} ${n1(r)} 0 1 1 ${pt([cx - r, cy])}`;
}

/** An ellipse as two arcs, from its leftmost point, clockwise (a circle in perspective: a table top, a cylinder). */
export function ellipse(cx: number, cy: number, rx: number, ry: number) {
  return `M${pt([cx - rx, cy])}A${n1(rx)} ${n1(ry)} 0 1 1 ${pt([cx + rx, cy])}A${n1(rx)} ${n1(ry)} 0 1 1 ${pt([cx - rx, cy])}`;
}

/** The near half of an ellipse (its lower arc), from left to right: the front edge of a cylinder's base. */
export function demiEllipse(cx: number, cy: number, rx: number, ry: number) {
  return `M${pt([cx - rx, cy])}A${n1(rx)} ${n1(ry)} 0 0 0 ${pt([cx + rx, cy])}`;
}

/** An arc of a circle from angle a0 to a1 (degrees, 0 = +x, positive = clockwise on screen). */
export function arc(cx: number, cy: number, r: number, a0: number, a1: number) {
  const p = (a: number): Pt => [cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180)];
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  const sweep = a1 > a0 ? 1 : 0;
  return `M${pt(p(a0))}A${n1(r)} ${n1(r)} 0 ${large} ${sweep} ${pt(p(a1))}`;
}

/** A smooth curve through the points (centripetal-ish Catmull-Rom → cubic Béziers, tension .5). */
export function courbe(pts: readonly Pt[], ferme = false) {
  if (pts.length < 3) return poly(pts, ferme);
  const P = ferme ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
  let d = `M${pt(P[1])}`;
  for (let i = 1; i < P.length - 2; i++) {
    const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]];
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${pt(c1)} ${pt(c2)} ${pt(p2)}`;
  }
  return d + (ferme ? "Z" : "");
}

/** A dashed polyline, as separate dashes (so the pen draws it dash after dash; DrawSVG owns the dasharray). */
export function pointilles(pts: readonly Pt[], tiret = 4, blanc = 3) {
  let d = "";
  let on = true, reste = tiret;
  let cur: Pt[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    let [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    let seg = Math.hypot(bx - ax, by - ay);
    while (seg > 1e-9) {
      const pas = Math.min(seg, reste), t = pas / seg;
      const nx = ax + (bx - ax) * t, ny = ay + (by - ay) * t;
      if (on) cur.push([nx, ny]);
      seg -= pas; reste -= pas; ax = nx; ay = ny;
      if (reste <= 1e-9) {
        if (on && cur.length > 1) d += poly(cur);
        on = !on; reste = on ? tiret : blanc; cur = on ? [[ax, ay]] : [];
      }
    }
  }
  if (on && cur.length > 1) d += poly(cur);
  return d;
}

/** Points along a circle arc (for dashed arcs and curves). */
export function pointsArc(cx: number, cy: number, r: number, a0: number, a1: number, n = 24): Pt[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as Pt;
  });
}

/** Scale (uniform) and move any SVG path data: absolute and relative M L H V C S Q T A Z. */
export function transformer(d: string, k: number, tx = 0, ty = 0) {
  const tokens = d.match(/[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? [];
  const arity: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
  const r2 = (v: number) => String(Math.round(v * 100) / 100);
  let out = "", cmd = "", i = 0;
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) { cmd = tokens[i++]; out += cmd; if (cmd.toUpperCase() === "Z") continue; }
    const U = cmd.toUpperCase(), rel = cmd !== U && !(U === "M" && out.length === 1), n = arity[U];
    const v = tokens.slice(i, i + n).map(Number);
    i += n;
    const X = (x: number) => r2(rel ? x * k : x * k + tx);
    const Y = (y: number) => r2(rel ? y * k : y * k + ty);
    let seg: string[];
    if (U === "H") seg = [X(v[0])];
    else if (U === "V") seg = [Y(v[0])];
    else if (U === "A") seg = [r2(v[0] * k), r2(v[1] * k), String(v[2]), String(v[3]), String(v[4]), X(v[5]), Y(v[6])];
    else seg = v.map((c, j) => (j % 2 ? Y(c) : X(c)));
    out += seg.join(" ").replace(/ -/g, "-") + " ";
    // after M, implicit pairs are L
    if (U === "M") cmd = rel ? "l" : "L";
  }
  return out.replace(/ ([A-Za-z])/g, "$1").trim();
}

/** A 2D affine map [a, b, c, d, e, f]: x' = a·x + c·y + e, y' = b·x + d·y + f (the SVG matrix order). */
export type Matrice = readonly [number, number, number, number, number, number];

/** Applies an affine map to path data: absolute and relative M L H V C S Q T Z (no arcs). Relative segments get the
 *  linear part only; H and V become L, since a slanted map no longer keeps them horizontal or vertical. */
export function affine(d: string, [a, b, c, dd, e, f]: Matrice) {
  const tokens = d.match(/[MmLlHhVvCcSsQqTtZz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? [];
  const arity: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, Z: 0 };
  const P = (x: number, y: number) => `${n1(a * x + c * y + e)} ${n1(b * x + dd * y + f)}`;
  const V = (x: number, y: number) => `${n1(a * x + c * y)} ${n1(b * x + dd * y)}`;
  let out = "", cmd = "", i = 0, cx = 0, cy = 0, sx = 0, sy = 0;
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) {
      cmd = tokens[i++];
      if (cmd.toUpperCase() === "Z") { out += "Z"; cx = sx; cy = sy; continue; }
    }
    const U = cmd.toUpperCase(), rel = cmd !== U && out !== "", n = arity[U];
    const v = tokens.slice(i, i + n).map(Number);
    i += n;
    if (U === "H" || U === "V") {
      const x = U === "H" ? (rel ? cx + v[0] : v[0]) : cx, y = U === "V" ? (rel ? cy + v[0] : v[0]) : cy;
      out += `L${P(x, y)}`; cx = x; cy = y; continue;
    }
    const pairs: string[] = [];
    for (let j = 0; j < n; j += 2) pairs.push(rel ? V(v[j], v[j + 1]) : P(v[j], v[j + 1]));
    out += (rel ? U.toLowerCase() : U) + pairs.join(" ");
    const lx = v[n - 2], ly = v[n - 1];
    cx = rel ? cx + lx : lx; cy = rel ? cy + ly : ly;
    if (U === "M") { sx = cx; sy = cy; cmd = rel ? "l" : "L"; }
  }
  return out.replace(/ -/g, "-");
}

/** The affine map that best carries the points `de` onto `vers` (least squares; three pairs or more). Used to lay
 *  a drawing's own geometry (the M) onto the same thing measured on a photograph. */
export function ajuster(de: readonly Pt[], vers: readonly Pt[]): Matrice {
  // normal equations of [x y 1]·[a c e]ᵀ = x' and [x y 1]·[b d f]ᵀ = y'
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], X = [0, 0, 0], Y = [0, 0, 0];
  de.forEach(([x, y], k) => {
    const r = [x, y, 1];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) S[i][j] += r[i] * r[j];
      X[i] += r[i] * vers[k][0]; Y[i] += r[i] * vers[k][1];
    }
  });
  const det3 = (m: number[][]) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det3(S) || 1;
  const resoudre = (B: number[]) => [0, 1, 2].map(c => det3(S.map((row, i) => row.map((v, j) => (j === c ? B[i] : v)))) / D);
  const [a, c, e] = resoudre(X), [b, d, f] = resoudre(Y);
  return [a, b, c, d, e, f];
}

/** A point through an affine map. */
export const parMatrice = ([x, y]: Pt, [a, b, c, d, e, f]: Matrice): Pt => [a * x + c * y + e, b * x + d * y + f];

/** A drawing of one stroke, for an owner's own line (a dock line, a device outline): the same ink, weight and motion
 *  as the library. Decorative by nature: give it `decorative`, or a `label`. */
export function planTrait({ d, w, h, k = "fin", id = "trait" }: { d: string; w: number; h: number; k?: Nature; id?: string }): PlanDessin {
  return { id, w, h, label: "", traits: [{ d, k, o: 0 }], legendes: [] };
}

/** « 6,60 m »: metres with a French decimal comma and a no-break space (as the annotations json). */
export const metres = (v: number) => `${v.toFixed(2).replace(".", ",")} m`;
/** « 32 mm ». */
export const millimetres = (v: number) => `${Math.round(v * 1000)} mm`;

/**
 * A measured dimension line (« cote »): extension lines from the object (3-unit gap, 4-unit overshoot),
 * the dimension line offset by `decal` (positive = to the right of a → b on screen), open arrowheads,
 * and its value beside the middle. Returns one stroke (it redraws on hover) and one label.
 */
export function mesure(a: Pt, b: Pt, decal: number, valeur: string, o: number, opts: { ext?: boolean; texte?: number } = {}): { trait: Trait; legende: Legende } {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const u: Pt = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  const nrm: Pt = [-u[1], u[0]];
  const s = Math.sign(decal) || 1;
  const off = (p: Pt, k: number): Pt => [p[0] + nrm[0] * k, p[1] + nrm[1] * k];
  const A = off(a, decal), B = off(b, decal);
  let d = "";
  if (opts.ext !== false && Math.abs(decal) > 4) {
    d += ligne(off(a, s * 3), off(a, decal + s * 4));
    d += ligne(off(b, s * 3), off(b, decal + s * 4));
  }
  d += ligne(A, B);
  const fl = (p: Pt, dir: Pt) => {
    const c = Math.cos((18 * Math.PI) / 180), sn = Math.sin((18 * Math.PI) / 180), len = 6;
    const w1: Pt = [p[0] + len * (dir[0] * c - dir[1] * sn), p[1] + len * (dir[0] * sn + dir[1] * c)];
    const w2: Pt = [p[0] + len * (dir[0] * c + dir[1] * sn), p[1] + len * (-dir[0] * sn + dir[1] * c)];
    return poly([w1, p, w2]);
  };
  d += fl(A, u) + fl(B, [-u[0], -u[1]]);
  const m: Pt = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
  const t = opts.texte ?? 7;
  const out: Pt = [nrm[0] * s, nrm[1] * s];
  let legende: Legende;
  if (Math.abs(u[0]) >= Math.abs(u[1])) {
    legende = { x: m[0] + out[0] * t, y: m[1] + out[1] * t, t: valeur, o, a: "middle", v: out[1] > 0 ? "haut" : "bas" };
  } else {
    legende = { x: m[0] + out[0] * t, y: m[1], t: valeur, o, a: out[0] > 0 ? "start" : "end", v: "milieu" };
  }
  return { trait: { d, k: "cote", o, r: true }, legende };
}

/** A part name: a 1.8-unit ring at the point, a leader to the label. */
export function repere(at: Pt, to: Pt, texte: string, o: number): { trait: Trait; legende: Legende } {
  const L = Math.hypot(to[0] - at[0], to[1] - at[1]) || 1;
  const u: Pt = [(to[0] - at[0]) / L, (to[1] - at[1]) / L];
  const d = cercle(at[0], at[1], 1.8) + ligne([at[0] + u[0] * 1.8, at[1] + u[1] * 1.8], to);
  const right = u[0] >= -0.2;
  const legende: Legende = { x: to[0] + (right ? 4 : -4), y: to[1], t: texte, o, a: right ? "start" : "end", v: "milieu" };
  return { trait: { d, k: "cote", o, l: true }, legende };
}

const r2l = (v: number) => { const r = Math.round(v * 100) / 100; return Object.is(r, -0) ? 0 : r; };
const stable = (g: Legende): Legende => ({ ...g, x: r2l(g.x), y: r2l(g.y), ...(g.rot ? { rot: r2l(g.rot) } : {}) });

/** Collects strokes and labels while a drawing is built. */
export class Planche {
  traits: Trait[] = [];
  legendes: Legende[] = [];
  t(d: string, k: Trait["k"], o: number, r?: boolean) { if (d) this.traits.push(r ? { d, k, o, r } : { d, k, o }); return this; }
  /** A label. Its place is rounded to .01 unit like every label of the library (stable markup: a place computed with
      sin/cos differs in its last digit between the server and the browser, which React reports at hydration). */
  l(x: number, y: number, t: string, o: number, a?: Legende["a"], v?: Legende["v"], rot?: number) {
    const g: Legende = { x: r2l(x), y: r2l(y), t, o };
    if (a) g.a = a; if (v) g.v = v; if (rot) g.rot = r2l(rot);
    this.legendes.push(g);
    return this;
  }
  mesure(...args: Parameters<typeof mesure>) { const m = mesure(...args); this.traits.push(m.trait); this.legendes.push(stable(m.legende)); return this; }
  repere(...args: Parameters<typeof repere>) { const m = repere(...args); this.traits.push(m.trait); this.legendes.push(stable(m.legende)); return this; }
}
