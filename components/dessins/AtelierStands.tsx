// Atelier « Stands de salon »: a hall plan. Plots between two aisles, the Maison's stand at the corner (its real
// plan, 6,60 m × 4,00 m, from the 3D model), and the visitor's path from the aisle to the reception counter
// (« attirer depuis l’allée, accueillir », lib/ateliers.json) as the accent line. Neighbouring plots carry no figures.
import { Dessin } from "./Dessin";
import { STAND_MESURES as M, STAND_VUES } from "./geometrie-stand";
import { courbe, ligne, metres, Planche, pointilles, poly, rect, type Pt } from "./outils";
import { planDans } from "./stand";
import type { DessinProps, PlanDessin } from "./types";

function plan(): PlanDessin {
  const p = new Planche();
  // aisles: horizontal y 236 → 286, vertical x 296 → 340
  const hy0 = 236, hy1 = 286, vx0 = 296, vx1 = 340;
  // blocks and their plots
  p.t(rect(20, 20, vx0 - 20, hy0 - 20, 4) + rect(vx1, 20, 580 - vx1, hy0 - 20, 4) + rect(20, hy1, 560, 380 - hy1, 4), "fin", 0);
  p.t(
    ligne([158, 20], [158, hy0]) + ligne([20, 128], [vx0, 128]) +
    ligne([vx1, 116], [580, 116]) + ligne([460, 20], [460, 116]) + ligne([540, 116], [540, hy0]) +
    ligne([160, hy1], [160, 380]) + ligne([300, hy1], [300, 380]) + ligne([440, hy1], [440, 380]),
    "guide", 0,
  );
  // aisle centre lines
  p.t(pointilles([[20, (hy0 + hy1) / 2], [580, (hy0 + hy1) / 2]], 6, 5) + pointilles([[(vx0 + vx1) / 2, 20], [(vx0 + vx1) / 2, hy0]], 6, 5), "guide", 1);
  // the Maison's plot and stand (its real plan)
  p.t(rect(vx1, 116, 540 - vx1, hy0 - 116, 0), "trait", 1);
  const s = planDans(355, 124, 170, ["socle", "coupe", "comptoir", "portique"]);
  p.t(s.d.socle ?? "", "trait", 2);
  p.t((s.d.coupe ?? "") + (s.d.comptoir ?? ""), "coupe", 2);
  p.t(s.d.portique ?? "", "fin", 3);
  const A = STAND_VUES.plan.anchors;
  const fl = s.point(A.plinthFrontLeft), fr = s.point(A.plinthFrontRight), bl = s.point(A.plinthBackLeft);
  // the visitor: along the aisle, into the stand, to the counter
  const comptoir = s.point([A.counter[0], A.counter[1] + 4]);
  const fin: Pt = [comptoir[0], comptoir[1] + 3];
  const chemin = courbe([[28, 274], [150, 274], [262, 270], [330, 262], [fin[0] - 22, fr[1] + 18], fin]);
  const u: Pt = [0.3, -1];
  const fleche = poly([[fin[0] - 4 + u[0], fin[1] + 6], fin, [fin[0] + 4 + u[0], fin[1] + 6.5]]);
  p.t(chemin + fleche, "accent", 4, true);
  // the stand's measures
  p.mesure(fl, fr, hy0 - fl[1] + 14, metres(M.plinthWidth), 5);
  p.mesure(fl, bl, -6, metres(M.plinthDepth), 5);
  p.l(90, hy0 + 14, "Allée", 5, "middle", "milieu");
  p.l((vx0 + vx1) / 2, 74, "Allée", 5, "middle", "milieu", -90);
  p.repere([476, 126], [492, 66], "Votre stand", 6);
  p.repere([comptoir[0] + 4, comptoir[1] - 2], [comptoir[0] + 26, comptoir[1] - 28], "Accueil", 6);
  return {
    id: "atelier-stands", w: 600, h: 400,
    label: `Plan d’un hall de salon : votre stand de ${metres(M.plinthWidth)} sur ${metres(M.plinthDepth)} à l’angle de deux allées, et le parcours du visiteur depuis l’allée jusqu’au comptoir d’accueil.`,
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_ATELIER_STANDS = plan();

export function AtelierStands(props: DessinProps) {
  return <Dessin plan={PLAN_ATELIER_STANDS} {...props} />;
}
