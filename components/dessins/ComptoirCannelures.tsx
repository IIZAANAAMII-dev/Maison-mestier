// « Le comptoir et ses cannelures »: the counter in front elevation (1,60 m × 1,05 m, every reed) and, beside it,
// a plan detail of three reeds (half-rounds of 14 mm at a 32 mm pitch). All values from STAND_COMPTOIR.
// The lacquer top is the accent line (it is the red of the stand).
import { Dessin } from "./Dessin";
import { comptoirFace } from "./comptoir";
import { STAND_COMPTOIR as C } from "./geometrie-stand";
import { cercle, ligne, metres, millimetres, Planche, poly, type Pt } from "./outils";
import type { DessinProps, PlanDessin } from "./types";

function plan(): PlanDessin {
  const p = new Planche();
  const s = 230, cx = 268, sol = 322;
  const f = comptoirFace(cx, sol, s);
  const P = f.p;
  // floor line, extended beyond the counter
  p.t(ligne([P.gauche - 22, sol], [P.droite + 10, sol]), "fin", 0);
  p.t(f.plateau, "accent", 0, true);
  p.t(f.corps + f.retrait, "trait", 0);
  p.t(f.bande + f.niche, "trait", 1);
  p.t(f.cannelures.gauche, "fin", 2);
  p.t(f.cannelures.droite, "fin", 2);
  p.t(f.m.contour, "fin", 3);
  // dimensions: width below, height at the left (floor of the stand to the top of the lacquer)
  p.mesure([P.gauche, sol], [P.droite, sol], 28, metres(C.w), 4);
  p.mesure([P.gauche - 3, sol], [P.gauche - 3, P.dessus], -22, metres(C.h), 4);
  // part names
  p.repere([P.droite - 40, P.dessus + 1], [P.droite + 34, P.dessus - 30], "Plateau laqué", 5);
  p.repere([cx - 6, P.panneau - 4], [cx - 60, 46], "Monogramme en relief", 5);
  const reed = P.droite - 34;
  p.repere([reed, (P.haut + P.bas) / 2 - 30], [P.droite + 34, (P.haut + P.bas) / 2 - 30], "Cannelures", 5);

  // detail: three reeds in plan (section), 1 250 units per metre
  const k = 1250, face = 260, x0 = 500;
  const pitch = C.reed.pitch * k, r = C.reed.r * k;
  const axes = [0, 1, 2].map(i => x0 + 20 + r + pitch * i);
  let prof = `M${x0} ${face}`;
  for (const a of axes) prof += `L${(a - r).toFixed(1)} ${face}A${r} ${r} 0 0 0 ${(a + r).toFixed(1)} ${face}`;
  const x1 = axes[2] + r + 20;
  prof += `L${x1.toFixed(1)} ${face}`;
  const back = face - 40;
  p.t(prof, "coupe", 6);
  p.t(prof + `L${x1.toFixed(1)} ${back}L${x0} ${back}Z`, "lavis", 6);
  p.t(ligne([x0, face], [x0, back]) + ligne([x1, face], [x1, back]), "fin", 6);
  // the reeds' axes, as centre lines
  for (const a of axes) p.t(ligne([a, back + 6], [a, face + r + 6]), "guide", 6);
  p.mesure([axes[0], face], [axes[1], face], r + 18, millimetres(C.reed.pitch), 7);
  const a3 = axes[2];
  p.repere([a3 + r * Math.SQRT1_2, face + r * Math.SQRT1_2], [a3 - 10, face + r + 64], `Demi-rond, rayon ${millimetres(C.reed.r)}`, 7);
  p.l(x0, back - 14, "Détail en plan", 7, "start", "bas");
  // the callout in the elevation, and its leader to the detail
  const c: Pt = [P.droite - 22, P.bas - 14];
  p.t(cercle(c[0], c[1], 13), "cote", 7);
  p.t(poly([[c[0] + 10, c[1] - 8], [x0 - 10, back + 6]]), "cote", 7);
  return {
    id: "comptoir-cannelures", w: 660, h: 400,
    label: `Le comptoir d’accueil en élévation, ${metres(C.w)} de large et ${metres(C.h)} de haut : plateau laqué, monogramme en relief dans sa niche, cannelures en demi-rond de ${millimetres(C.reed.r)} de rayon au pas de ${millimetres(C.reed.pitch)}.`,
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_COMPTOIR_CANNELURES = plan();

export function ComptoirCannelures(props: DessinProps) {
  return <Dessin plan={PLAN_COMPTOIR_CANNELURES} {...props} />;
}
