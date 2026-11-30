// Geste 03 « Faire vivre. »: the stand on its opening day, lit: a projector, its rays as lines, a light wash on the
// stand. The stand is the real elevation (stand-v4.ts); its portique is the accent line.
import { Dessin } from "./Dessin";
import { cercle, ligne, Planche, poly } from "./outils";
import { elevationDans } from "./stand";
import type { DessinProps, PlanDessin } from "./types";

function plan(): PlanDessin {
  const p = new Planche();
  const s = elevationDans(36, 46, 108);
  const sol = 46 + s.h;
  p.t(ligne([10, sol], [152, sol]), "fin", 0);
  p.t((s.d.socle ?? "") + (s.d.mur ?? "") + (s.d.comptoir ?? ""), "trait", 0);
  p.t(s.d.portique ?? "", "accent", 1, true);
  // the projector and its light
  p.t(cercle(16, 14, 5) + ligne([12, 6], [8, 2]), "trait", 1);
  p.t(poly([[20, 18], [44, sol], [150, sol]], true), "lavis", 2);
  p.t(ligne([21, 19], [58, 60]) + ligne([21, 19], [82, 54]) + ligne([21, 19], [106, 58]) + ligne([21, 19], [130, 70]), "guide", 2);
  return {
    id: "geste-faire-vivre", w: 160, h: 120,
    label: "Faire vivre : le stand le jour J, éclairé.",
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_GESTE_FAIRE_VIVRE = plan();

export function GesteFaireVivre(props: DessinProps) {
  return <Dessin plan={PLAN_GESTE_FAIRE_VIVRE} {...props} />;
}
