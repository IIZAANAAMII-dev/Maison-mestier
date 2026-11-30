// Geste 01 « Écouter. »: two voices, two lines that come from each side, meet, and leave as one straight line
// (« chaque projet commence par une conversation, puis une direction claire »). The joined line is the accent.
import { Dessin } from "./Dessin";
import { cercle, courbe, ligne, Planche } from "./outils";
import type { DessinProps, PlanDessin } from "./types";

function plan(): PlanDessin {
  const p = new Planche();
  p.t(cercle(10, 34, 2.2) + cercle(150, 34, 2.2), "fin", 0);
  p.t(courbe([[13, 35], [26, 29], [38, 41], [50, 34], [63, 47], [80, 62]]), "trait", 0);
  p.t(courbe([[147, 35], [134, 29], [122, 41], [110, 34], [97, 47], [80, 62]]), "trait", 0);
  p.t(ligne([80, 62], [80, 110]), "accent", 1, true);
  return {
    id: "geste-ecouter", w: 160, h: 120,
    label: "Écouter : deux voix se rejoignent et repartent en une seule ligne.",
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_GESTE_ECOUTER = plan();

export function GesteEcouter(props: DessinProps) {
  return <Dessin plan={PLAN_GESTE_ECOUTER} {...props} />;
}
