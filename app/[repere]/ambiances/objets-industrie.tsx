/*
 * Industrie, santé, hardware et software · « L'éclaté »: beside the founder's words (« tout reste en surface »), a
 * device drawn at the line in isometric projection, its four layers (the case, the board, the screen, the glass) and
 * their axes, decorative (aria-hidden), no text in the drawing. Every corner is rounded, as a device's are (and as
 * the site's are, 6 Dec.). The ink band draws it exploded (the state without JavaScript and under reduced motion);
 * ambiances/industrie.ts closes it as the band comes and opens it as the band passes, scrubbed by the native scroll
 * (one CSS variable, --eclate, on the drawing).
 */
import type { CSSProperties } from "react";

const C = Math.cos(Math.PI / 6);
const f = (n: number) => Math.round(n * 10) / 10;
/** Isometric projection: plan x (to the right), plan y (to the left), height z (up). */
const P = (x: number, y: number, z: number) => `${f((x - y) * C)} ${f((x + y) / 2 - z)}`;
const ligne = (...pts: [number, number, number][]) => "M" + pts.map(p => P(...p)).join("L");

/** A plane of the drawing, (u, v) → (x, y, z). The projection is affine: an arc drawn as Béziers in a plane stays
 *  exact once projected, its control points projected with it. */
type Plan = (u: number, v: number) => [number, number, number];
const aPlat = (z: number): Plan => (u, v) => [u, v, z];
const deFlanc = (x: number): Plan => (u, v) => [x, u, v];
const au = (m: Plan, u: number, v: number) => P(...m(u, v));
const Q = Math.PI / 4, H = Math.PI / 2, S = Math.SQRT1_2;
/** An arc of centre (cu, cv) and radius r from angle a0 to a1 (radians), in cubic Béziers of a quarter at most. */
const arc = (m: Plan, cu: number, cv: number, r: number, a0: number, a1: number) => {
  const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / H - 1e-9));
  const d = (a1 - a0) / n, k = (4 / 3) * Math.tan(Math.abs(d) / 4) * r * Math.sign(d);
  let s = "";
  for (let i = 0; i < n; i++) {
    const t0 = a0 + i * d, t1 = t0 + d;
    const u0 = cu + r * Math.cos(t0), v0 = cv + r * Math.sin(t0), u1 = cu + r * Math.cos(t1), v1 = cv + r * Math.sin(t1);
    s += `C${au(m, u0 - k * Math.sin(t0), v0 + k * Math.cos(t0))} ${au(m, u1 + k * Math.sin(t1), v1 - k * Math.cos(t1))} ${au(m, u1, v1)}`;
  }
  return s;
};
/** A rectangle with rounded corners in a plane, closed. */
const rond = (m: Plan, u0: number, v0: number, u1: number, v1: number, r: number) =>
  `M${au(m, u0 + r, v0)}L${au(m, u1 - r, v0)}${arc(m, u1 - r, v0 + r, r, -H, 0)}`
  + `L${au(m, u1, v1 - r)}${arc(m, u1 - r, v1 - r, r, 0, H)}`
  + `L${au(m, u0 + r, v1)}${arc(m, u0 + r, v1 - r, r, H, 2 * H)}`
  + `L${au(m, u0, v0 + r)}${arc(m, u0 + r, v0 + r, r, 2 * H, 3 * H)}Z`;

/* The points of a rounded rectangle of the plan that the eye reads: the leftmost and the rightmost on screen (where
   the outline of its volume turns), the middle of its front corner. */
const gauche = (x0: number, y1: number, r: number): [number, number] => [x0 + r - r * S, y1 - r + r * S];
const droite = (x1: number, y0: number, r: number): [number, number] => [x1 - r + r * S, y0 + r - r * S];
const pointe = (x1: number, y1: number, r: number): [number, number] => [x1 - r + r * S, y1 - r + r * S];
/** The half of a rounded rectangle turned to the viewer, from its leftmost point on screen to its rightmost, or back. */
const devant = (z: number, x0: number, y0: number, x1: number, y1: number, r: number, retour = false) => {
  const m = aPlat(z);
  return retour
    ? arc(m, x1 - r, y0 + r, r, -Q, 0) + `L${au(m, x1, y1 - r)}` + arc(m, x1 - r, y1 - r, r, 0, H)
      + `L${au(m, x0 + r, y1)}` + arc(m, x0 + r, y1 - r, r, H, 3 * Q)
    : arc(m, x0 + r, y1 - r, r, 3 * Q, H) + `L${au(m, x1 - r, y1)}` + arc(m, x1 - r, y1 - r, r, H, 0)
      + `L${au(m, x1, y0 + r)}` + arc(m, x1 - r, y0 + r, r, 0, -Q);
};
/** A rounded box on a layer: its top, the two faces turned to the viewer, the line down its front corner. */
const boite = (x0: number, y0: number, x1: number, y1: number, z: number, h: number, r: number) => {
  const [lx, ly] = gauche(x0, y1, r), [rx, ry] = droite(x1, y0, r), [px, py] = pointe(x1, y1, r);
  return {
    dessus: rond(aPlat(z + h), x0, y0, x1, y1, r),
    faces: `M${P(lx, ly, z)}${devant(z, x0, y0, x1, y1, r)}L${P(rx, ry, z + h)}${devant(z + h, x0, y0, x1, y1, r, true)}Z`,
    arete: ligne([px, py, z], [px, py, z + h]),
  };
};

const W = 200, D = 124, R = 12;
/** How far each layer stands above its place in the case, exploded (drawing units). */
const ECART = [0, 50, 100, 150];

const z1 = 5 + ECART[1], z2 = 10 + ECART[2], z3 = 16 + ECART[3];
const boitier = boite(0, 0, W, D, 0, 16, R);
const puce = boite(44, 32, 88, 68, z1, 4, 2);
const connecteur = boite(150, 72, 176, 96, z1, 6, 2);
/* inside the case: its inner wall going down from the rim at its leftmost point, then along its floor */
const [il, jl] = gauche(8, D - 8, R - 8);
const fond = `M${P(il, jl, 16)}L${P(il, jl, 4)}${arc(aPlat(4), 8 + (R - 8), D - 8 - (R - 8), R - 8, 3 * Q, H)}L${P(W - 8 - (R - 8), D - 8, 4)}`;
/* the board's edge, from its leftmost point to its rightmost */
const [bl, cl] = gauche(12, D - 12, 3), [br, cr] = droite(W - 12, 12, 3);
const tranche = `M${P(bl, cl, z1)}L${P(bl, cl, z1 - 2)}${devant(z1 - 2, 12, 12, W - 12, D - 12, 3)}L${P(br, cr, z1)}`;
/* the screen's flex tab, out of its front edge */
const nappe = `M${P(84, D - 6, z2)}L${P(84, D + 4, z2)}${arc(aPlat(z2), 86, D + 4, 2, 2 * H, H)}L${P(114, D + 6, z2)}${arc(aPlat(z2), 114, D + 4, 2, H, 0)}L${P(116, D - 6, z2)}`;
/* the axes through the middle of the case's four corners */
const c45 = R * (1 - S);
const AXES = [[c45, D - c45], [W - c45, D - c45], [W - c45, c45], [c45, c45]] as const;

const style = (d: number) => ({ "--d": d } as CSSProperties);

export function Eclate() {
  return <div className="industrie-eclate" aria-hidden="true">
    <svg viewBox="-114 -174 294 344" focusable="false">
      {/* the case: its two faces turned to us, its rim, its port */}
      <g className="eclate-plaque" style={style(0)}>
        <path className="eclate-face" d={boitier.faces} />
        <path className="eclate-dessus" d={boitier.dessus} />
        <path className="eclate-fin" d={boitier.arete} />
        <path className="eclate-fin" d={rond(aPlat(16), 8, 8, W - 8, D - 8, R - 8)} />
        <path className="eclate-fin" d={fond} />
        <path className="eclate-fin" d={rond(deFlanc(W), 46, 5, 70, 10, 2.5)} />
      </g>
      {/* the board: its chip (the one line in brass), a connector, its traces */}
      <g className="eclate-plaque" style={style(ECART[1])}>
        <path className="eclate-dessus" d={rond(aPlat(z1), 12, 12, W - 12, D - 12, 3)} />
        <path className="eclate-fin" d={tranche} />
        <path className="eclate-fin" d={ligne([92, 44, z1], [116, 44, z1], [126, 34, z1])} />
        <path className="eclate-fin" d={ligne([92, 56, z1], [132, 56, z1], [150, 78, z1])} />
        <path className="eclate-fin" d={ligne([66, 68, z1], [66, 92, z1], [150, 92, z1])} />
        <path className="eclate-fin" d={rond(aPlat(z1), 118, 24, 150, 46, 2)} />
        <path className="eclate-face" d={connecteur.faces} />
        <path className="eclate-dessus" d={connecteur.dessus} />
        <path d={connecteur.arete} />
        <path className="eclate-face" d={puce.faces} />
        <path className="eclate-dessus eclate-laiton" d={puce.dessus} />
        <path className="eclate-laiton" d={puce.arete} />
      </g>
      {/* the screen: its frame and its active area */}
      <g className="eclate-plaque" style={style(ECART[2])}>
        <path className="eclate-dessus" d={rond(aPlat(z2), 6, 6, W - 6, D - 6, R - 6)} />
        <path className="eclate-fin" d={rond(aPlat(z2), 14, 12, W - 14, D - 12, 3)} />
        <path className="eclate-fin" d={nappe} />
      </g>
      {/* the glass: its edge, a sensor, a glint */}
      <g className="eclate-plaque" style={style(ECART[3])}>
        <path className="eclate-dessus eclate-verre" d={rond(aPlat(z3), 0, 0, W, D, R)} />
        <path className="eclate-fin" d={rond(aPlat(z3), 97, 4, 103, 9, 2.5)} />
        <path className="eclate-fin" d={ligne([148, 0, z3], [W, 44, z3])} />
        <path className="eclate-fin" d={ligne([164, 0, z3], [W, 30, z3])} />
      </g>
      {/* the axes the layers come back along */}
      <g className="eclate-axes">
        {AXES.map(([x, y]) => <path key={`${x}-${y}`} d={ligne([x, y, 16], [x, y, z3])} />)}
      </g>
    </svg>
  </div>;
}
