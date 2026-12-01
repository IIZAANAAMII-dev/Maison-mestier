// Étude « Le portique »: the sketch traced on its photograph (releve.ts: public/images/v4/portique.webp, in its own
// 480 × 360 frame, so the photograph lines up over it). « Un toit de papier ivoire plié soutenu par de fines tiges
// dorées, comptoir central […] sur un socle de pierre » (lib/maison.ts). No figures. The words are the study's
// materials (Papier, Laiton, Pierre). The accent is the fold: the paper sheet's profile from wall to wall.
import { Dessin } from "./Dessin";
import { courbe, demiEllipse, ellipse, ligne, Planche, poly, rect } from "./outils";
import { RELEVE } from "./releve";
import type { DessinProps, PlanDessin } from "./types";

function plan(): PlanDessin {
  const p = new Planche();
  // 0 · the stone plinth: front face, right face, the top's edges where they show
  const pierre = poly([[12, 231], [380, 249], [381, 302], [14, 268]], true);
  p.t(poly([[12, 231], [380, 249], [381, 302], [14, 268]], true), "lavis", 0);
  p.t(pierre + poly([[380, 249], [452, 194], [446, 247], [381, 302]]), "trait", 0);
  p.t(ligne([12, 231], [58, 209]) + ligne([417, 193], [452, 194]), "fin", 0);
  // 1 · the paper floor and the two paper walls
  p.t(ligne([56, 226], [375, 244]) + ligne([375, 244], [414, 208]), "fin", 1);
  p.t(ligne([59, 100], [59, 205]) + ligne([414, 100], [414, 208]), "trait", 1);
  p.t(ligne([140, 203], [204, 205]) + ligne([325, 206], [409, 208]), "guide", 1);
  // 2 · the roof: the fold (accent), the near slope seen from above and its light
  p.t(poly([[133, 52], [404, 88], [377, 105]], true), "lavis", 2);
  p.t("M59 100C59 92 63 87 70 84L133 52L404 88C409 89 413 93 414 100", "accent", 2, true);
  p.t(ligne([133, 52], [377, 105]) + ligne([377, 105], [404, 88]), "trait", 2);
  // 3 · the brass rods
  p.t(ligne([149, 75], [149, 206]) + ligne([367, 104], [367, 222]), "trait", 3);
  // 4 · the travertine panel, the console and its ball
  p.t(poly([[75, 220], [75, 113], [140, 104], [140, 203]]), "trait", 4);
  p.t(ligne([80, 112], [80, 220]), "fin", 4);
  p.t(ellipse(113, 188, 25, 5.5) + ligne([88, 188], [88, 220]) + ligne([98, 193], [98, 223]) + courbe([[88, 220], [92, 222.4], [98, 223]]), "trait", 4);
  p.t(ellipse(112.5, 182.6, 5.4, 5.4), "fin", 4);
  // 5 · the central counter and the samples set on it
  p.t(ellipse(264.5, 177.5, 60.5, 5) + ligne([204, 177.5], [204, 208]) + ligne([325, 177.5], [325, 208]) + demiEllipse(264.5, 208, 60.5, 8), "trait", 5);
  p.t(poly([[239, 163], [239, 153], [221, 153], [221, 177]]) + rect(239, 163, 28, 14) + poly([[255, 177], [255, 116], [299, 116], [299, 174]]) + rect(281, 174, 32, 4.5), "fin", 5);
  p.t(courbe([[266, 118], [271, 133], [268, 150], [264, 172]]) + courbe([[278, 119], [275, 136], [276, 152], [271, 172]]) + courbe([[297, 132], [287, 146], [283, 160], [281, 171]]), "guide", 5);
  // 6 · the materials
  p.repere([262, 75], [240, 24], "Papier", 6);
  p.repere([367, 140], [398, 44], "Laiton", 6);
  p.repere([300, 276], [322, 330], "Pierre", 6);
  return {
    id: "etude-portique", w: RELEVE.w, h: RELEVE.h,
    label: "Croquis du portique relevé sur la maquette : le toit de papier plié, ses deux fines tiges de laiton, le comptoir central et le socle de pierre.",
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_ETUDE_PORTIQUE = plan();

export function EtudePortique(props: DessinProps) {
  return <Dessin plan={PLAN_ETUDE_PORTIQUE} {...props} />;
}
