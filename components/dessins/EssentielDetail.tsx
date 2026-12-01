// Essentiel « Le soin du dernier détail, sur place. »: the corner of the counter, and the same corner enlarged in
// a detail circle: the lacquer top's 8 mm rounded edge and its 12 mm overhang (STAND_COMPTOIR), drawn to scale.
// The enlarged profile is the accent.
import { Dessin } from "./Dessin";
import { STAND_COMPTOIR as C } from "./geometrie-stand";
import { cercle, ligne, Planche } from "./outils";
import type { DessinProps, PlanDessin } from "./types";

function plan(): PlanDessin {
  const p = new Planche();
  // the counter, small: lacquer top, body, a few reeds
  p.t(`M8 60H64A2 2 0 0 1 66 62V65A2 2 0 0 1 64 67H8` + ligne([10, 67], [10, 112]) + ligne([62, 67], [62, 112]), "trait", 0);
  let reeds = "";
  for (let x = 18; x <= 54; x += 6) reeds += ligne([x, 72], [x, 106]);
  p.t(reeds, "fin", 1);
  // the callout and its leader
  const c = [64, 63.5] as const, R = [94, 30] as const, r = 22;
  p.t(cercle(c[0], c[1], 7), "cote", 2);
  const L = Math.hypot(R[0] - c[0], R[1] - c[1]), u = [(R[0] - c[0]) / L, (R[1] - c[1]) / L];
  p.t(ligne([c[0] + u[0] * 7, c[1] + u[1] * 7], [R[0] - u[0] * r, R[1] - u[1] * r]) + cercle(R[0], R[1], r), "cote", 2);
  // inside: the true profile, slab 30 mm, edge 8 mm, overhang 12 mm (k units per metre)
  const k = 16 / C.top, top = 22, bot = top + C.top * k, xe = 106, re = C.edge * k, face = xe - C.overhang * k;
  const prof = `M78 ${top}H${(xe - re).toFixed(1)}A${re.toFixed(1)} ${re.toFixed(1)} 0 0 1 ${xe} ${(top + re).toFixed(1)}V${(bot - re).toFixed(1)}A${re.toFixed(1)} ${re.toFixed(1)} 0 0 1 ${(xe - re).toFixed(1)} ${bot.toFixed(1)}H${face.toFixed(1)}V50`;
  p.t(prof, "accent", 3, true);
  return {
    id: "essentiel-detail", w: 120, h: 120,
    label: "Le dernier détail : l’angle du comptoir et son arrondi, agrandis.",
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_ESSENTIEL_DETAIL = plan();

export function EssentielDetail(props: DessinProps) {
  return <Dessin plan={PLAN_ESSENTIEL_DETAIL} {...props} />;
}
