// Atelier « L’Intendance »: the route of a stand, from the workshop to the opening, as one line through four
// checkpoints (« fabrication, transport, montage et démontage sont suivis par la Maison. Un chef de projet est
// présent sur place, du montage à la fermeture », lib/ateliers.json). The route is the accent line.
import { Dessin } from "./Dessin";
import { cercle, courbe, ligne, Planche, poly, rect, type Pt } from "./outils";
import { elevationDans } from "./stand";
import type { DessinProps, PlanDessin } from "./types";

function plan(): PlanDessin {
  const p = new Planche();
  const C: Pt[] = [[76, 300], [232, 214], [392, 268], [532, 160]];
  // the workshop (saw-tooth roof)
  p.t(poly([[42, 282], [42, 248], [58, 236], [58, 248], [74, 236], [74, 248], [90, 236], [90, 248], [106, 236], [106, 282]], false) + ligne([36, 282], [112, 282]), "trait", 0);
  p.t(rect(68, 262, 14, 20, 1), "fin", 1);
  // the truck
  p.t(rect(196, 160, 48, 30, 2) + poly([[244, 190], [244, 168], [258, 168], [267, 179], [267, 190]], true), "trait", 0);
  p.t(cercle(209, 194, 5) + cercle(255, 194, 5), "fin", 1);
  // the set-up: the stand without its portique yet
  const montage = elevationDans(352, 214, 80, ["socle", "mur", "comptoir"]);
  p.t((montage.d.socle ?? "") + (montage.d.mur ?? "") + (montage.d.comptoir ?? ""), "trait", 0);
  // the opening: the whole stand
  const ouvert = elevationDans(494, 100, 76);
  p.t((ouvert.d.socle ?? "") + (ouvert.d.mur ?? "") + (ouvert.d.comptoir ?? ""), "trait", 0);
  p.t(ouvert.d.portique ?? "", "fin", 1);
  // the route, through the four checkpoints
  const route = courbe([[22, 330], C[0], [150, 236], C[1], [312, 256], C[2], [466, 230], C[3], [580, 130]]);
  p.t(route, "accent", 2, true);
  p.t(C.map(([x, y]) => cercle(x, y, 4.5)).join(""), "trait", 3);
  // the project manager on site, from the set-up onwards
  const y = 322;
  p.t(ligne([C[2][0], y], [584, y]) + ligne([C[2][0], y - 5], [C[2][0], y + 5]) + poly([[578, y - 4], [584, y], [578, y + 4]]), "cote", 4);
  p.l(C[0][0] + 12, C[0][1] + 8, "Fabrication", 4, "start", "haut");
  p.l(C[1][0], C[1][1] + 14, "Transport", 4, "middle", "haut");
  p.l(C[2][0] + 8, C[2][1] + 16, "Montage", 4, "middle", "haut");
  p.l(C[3][0] + 12, C[3][1] + 10, "Ouverture", 4, "start", "haut");
  p.l(C[2][0] + 6, y + 12, "Un chef de projet sur place", 5, "start", "haut");
  return {
    id: "atelier-intendance", w: 600, h: 400,
    label: "Le parcours d’un stand : la fabrication à l’atelier, le transport, le montage sur le salon, puis l’ouverture ; un chef de projet est sur place dès le montage.",
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_ATELIER_INTENDANCE = plan();

export function AtelierIntendance(props: DessinProps) {
  return <Dessin plan={PLAN_ATELIER_INTENDANCE} {...props} />;
}
