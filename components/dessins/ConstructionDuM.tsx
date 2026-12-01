// « La construction du M »: the brush-script M with its guides. The head and base lines through the turns of the
// pen, the four strokes' chords (the ductus) in their order, the circle of its widest ink (M_WIDE), the outline,
// and the pen stroke (M_TRAIT) as the accent line, drawn first, as the hand wrote it. No numbers but the stroke order.
import { Dessin } from "./Dessin";
import { M_TOURS as TOURS, mDans } from "./monogramme";
import { cercle, ligne, Planche, type Pt } from "./outils";
import type { DessinProps, PlanDessin } from "./types";

function plan(): PlanDessin {
  const p = new Planche();
  const m = mDans(320, 250, 360);
  const q = TOURS.map(m.point);
  const tete = (q[1][1] + q[3][1]) / 2, base = (q[2][1] + q[4][1]) / 2;
  p.t(ligne([24, tete], [616, tete]) + ligne([24, base], [616, base]), "guide", 0);
  // the four chords, prolonged a little at both ends
  let ductus = "";
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[i + 1], e = 0.07;
    ductus += ligne([a[0] - (b[0] - a[0]) * e, a[1] - (b[1] - a[1]) * e], [b[0] + (b[0] - a[0]) * e, b[1] + (b[1] - a[1]) * e]);
  }
  p.t(ductus, "guide", 1);
  p.t(m.trait, "accent", 2, true);
  p.t(m.contour, "trait", 3);
  p.t(cercle(m.large.c[0], m.large.c[1], m.large.r), "fin", 4);
  // stroke order
  const n: [Pt, "start" | "middle" | "end", "bas" | "haut" | "milieu"][] = [
    [[q[0][0] - 10, q[0][1] + 4], "end", "milieu"], [[q[1][0], q[1][1] - 12], "middle", "bas"],
    [[q[2][0], q[2][1] + 14], "middle", "haut"], [[q[3][0] + 6, q[3][1] - 12], "middle", "bas"],
  ];
  n.forEach(([at, a, v], i) => p.l(at[0], at[1], String(i + 1), 5, a, v));
  p.l(24, tete - 8, "Ligne de tête", 5, "start", "bas");
  p.l(616, base - 8, "Ligne de base", 5, "end", "bas");
  const mid: Pt = [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2];
  p.repere(mid, [mid[0] - 96, mid[1] - 52], "Trait de plume", 6);
  p.repere([m.large.c[0] + m.large.r * 0.7, m.large.c[1] - m.large.r * 0.7], [m.large.c[0] + 70, 30], "Épaisseur maximale", 6);
  return {
    id: "construction-m", w: 640, h: 470,
    label: "La construction du monogramme : la ligne de tête et la ligne de base, les quatre traits de plume dans leur ordre, le cercle de l’épaisseur maximale, puis le contour du M.",
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_CONSTRUCTION_M = plan();

export function ConstructionDuM(props: DessinProps) {
  return <Dessin plan={PLAN_CONSTRUCTION_M} {...props} />;
}
