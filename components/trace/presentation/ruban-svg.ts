import type { Route } from "./route";

/*
 * The ribbon's still drawing (presentation/route.ts): what « La Maison » shows without the live ribbon (reduced motion,
 * no WebGL, ?monde=0, a page in flow). The same route, fully laid, drawn once as flat-shaded SVG: the lacquer lit from
 * the upper left like the live one, its champagne edges, a soft shadow on the paper, the slits where it goes through
 * the sheet; masked by the paper cards it passes under. It stops where the signature begins: the official M
 * (LOGO_M_PATH, in the page) is the end of the ribbon.
 */

const NS = "http://www.w3.org/2000/svg";
const el = <K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string | number>) => {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
};
const f1 = (v: number) => v.toFixed(1);
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = (c: number[]) => `rgb(${c[0]} ${c[1]} ${c[2]})`;

export function drawRubanSVG(host: HTMLElement, R: Route) {
  const svg = el("svg", { width: R.sheet.w, height: R.sheet.h, viewBox: `0 0 ${R.sheet.w} ${R.sheet.h}`, "aria-hidden": "true", focusable: "false" });
  const end = Math.max(2, R.mStart);
  // frames in the sheet (x right, y down, z toward the reader)
  const ex: number[][] = [], shade: number[] = [];
  const L = [-.4, -.62, .68], Ll = Math.hypot(L[0], L[1], L[2]);
  const Hh = [L[0] / Ll, L[1] / Ll, L[2] / Ll + 1], Hl = Math.hypot(Hh[0], Hh[1], Hh[2]);
  let pbx = 0, pby = 1;
  for (let i = 0; i < end; i++) {
    const a = Math.max(0, i - 1), b = Math.min(end - 1, i + 1);
    let tx = R.x[b] - R.x[a], ty = R.y[b] - R.y[a], tz = R.z[b] - R.z[a];
    const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    let bx = -ty, by = tx; const bl = Math.hypot(bx, by);
    if (bl < 1e-4) { bx = pbx; by = pby; } else { bx /= bl; by /= bl; }
    pbx = bx; pby = by;
    const n0x = -tz * by, n0y = tz * bx, n0z = tx * by - ty * bx;
    const c = Math.cos(R.tw[i]), s = Math.sin(R.tw[i]);
    const Bx = c * bx + s * n0x, By = c * by + s * n0y;
    let Nx = c * n0x - s * bx, Ny = c * n0y - s * by, Nz = c * n0z;
    if (Nz < 0) { Nx = -Nx; Ny = -Ny; Nz = -Nz; }
    const h = R.hw[i];
    ex.push([R.x[i] - Bx * h, R.y[i] - By * h, R.x[i] + Bx * h, R.y[i] + By * h]);
    const d = Math.max(0, (Nx * L[0] + Ny * L[1] + Nz * L[2]) / Ll);
    const sp = Math.pow(Math.max(0, (Nx * Hh[0] + Ny * Hh[1] + Nz * Hh[2]) / Hl), 60);
    shade.push(Math.min(1.4, .28 + .62 * d + .9 * sp));
  }
  // runs of the band in the open (above the paper)
  const runs: [number, number][] = [];
  let start = -1;
  for (let i = 0; i < end; i++) {
    const up = R.z[i] > 0;
    if (up && start < 0) start = i;
    if ((!up || i === end - 1) && start >= 0) { runs.push([start, up ? i : i - 1]); start = -1; }
  }
  const defs = el("defs", {});
  const mask = el("mask", { id: "pr-ruban-cartes", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: R.sheet.w, height: R.sheet.h });
  mask.append(el("rect", { x: 0, y: 0, width: R.sheet.w, height: R.sheet.h, fill: "#fff" }));
  for (const c of R.cards) mask.append(el("rect", { x: c.x, y: c.y, width: c.w, height: c.h, rx: c.r, fill: "#000" }));
  defs.append(mask);
  svg.append(defs);

  const outline = (a: number, b: number, grow: number, ox: (i: number) => number, oy: (i: number) => number) => {
    const left: string[] = [], right: string[] = [];
    for (let i = a; i <= b; i++) {
      const [lx, ly, rx, ry] = ex[i];
      const cx = (lx + rx) / 2, cy = (ly + ry) / 2, k = 1 + grow / Math.max(.5, Math.hypot(rx - lx, ry - ly) / 2);
      left.push(`${f1(cx + (lx - cx) * k + ox(i))},${f1(cy + (ly - cy) * k + oy(i))}`);
      right.push(`${f1(cx + (rx - cx) * k + ox(i))},${f1(cy + (ry - cy) * k + oy(i))}`);
    }
    return left.concat(right.reverse()).join(" ");
  };
  // the shadow: a soft wide layer and a closer one, offset by the band's height
  const shadow = el("g", { mask: "url(#pr-ruban-cartes)" });
  for (const [a, b] of runs) {
    shadow.append(el("polygon", { points: outline(a, b, 4, i => .6 + R.z[i] * .2, i => .9 + R.z[i] * .34), fill: "rgb(40 22 14 / .07)" }));
    shadow.append(el("polygon", { points: outline(a, b, .5, i => .4 + R.z[i] * .14, i => .6 + R.z[i] * .24), fill: "rgb(40 22 14 / .12)" }));
  }
  svg.append(shadow);
  // the band: a base, then the shaded lengths, the champagne edges and the coat's highlight
  const band = el("g", { mask: "url(#pr-ruban-cartes)" });
  const dark = [78, 10, 6], mid = [165, 30, 18], light = [214, 74, 52];
  for (const [a, b] of runs) {
    band.append(el("polygon", { points: outline(a, b, 0, () => 0, () => 0), fill: rgb(mid) }));
    for (let i = a; i < b; i += 2) {
      const j = Math.min(b, i + 3), t = shade[Math.min(b, i + 1)];
      const c = t < .7 ? mix(dark, mid, t / .7) : mix(mid, light, Math.min(1, (t - .7) / .7));
      band.append(el("polygon", { points: outline(i, j, 0, () => 0, () => 0), fill: rgb(c) }));
    }
    const edge = (k: 0 | 2) => {
      const pts: string[] = [];
      for (let i = a; i <= b; i++) pts.push(`${f1(ex[i][k])},${f1(ex[i][k + 1])}`);
      return el("polyline", { points: pts.join(" "), fill: "none", stroke: "#D9BE8C", "stroke-width": 1, "stroke-linejoin": "round", opacity: .95 });
    };
    band.append(edge(0), edge(2));
  }
  svg.append(band);
  // the slits
  const cuts = el("g", {});
  for (const s of R.slits) {
    const ax = -s.dy, ay = s.dx;
    const line = (off: number, w: number, color: string) => el("line", {
      x1: f1(s.x - ax * s.half + s.dx * off), y1: f1(s.y - ay * s.half + s.dy * off),
      x2: f1(s.x + ax * s.half + s.dx * off), y2: f1(s.y + ay * s.half + s.dy * off),
      stroke: color, "stroke-width": w, "stroke-linecap": "round",
    });
    cuts.append(line(0, 1.3, "rgb(31 23 18 / .55)"), line(1.35, 1, "rgb(255 255 255 / .75)"));
  }
  svg.append(cuts);
  host.append(svg);
  return svg;
}
