// Atelier « Visibilité »: a search results page (the field, three results, the first marked by the accent line:
// « remonter sur Google », lib/ateliers.json) and a social grid of nine posts drawn from the house's own drawings.
import { Dessin } from "./Dessin";
import { comptoirFace } from "./comptoir";
import { mDans } from "./monogramme";
import { cercle, courbe, ligne, Planche, rect } from "./outils";
import { elevationDans, planDans } from "./stand";
import type { DessinProps, PlanDessin } from "./types";

function plan(): PlanDessin {
  const p = new Planche();
  // search
  p.t(rect(28, 44, 300, 30, 15), "trait", 0);
  p.t(ligne([48, 52], [48, 66]) + ligne([56, 59], [150, 59]), "fin", 1);
  let titres = "", urls = "", textes = "";
  [100, 176, 252].forEach((y, i) => {
    urls += ligne([40, y], [118, y]);
    titres += ligne([40, y + 14], [i ? 232 : 262, y + 14]);
    textes += ligne([40, y + 28], [306, y + 28]) + ligne([40, y + 38], [238, y + 38]);
  });
  p.t(titres, "trait", 2);
  p.t(urls + textes, "guide", 3);
  p.t(ligne([28, 94], [28, 144]), "accent", 4, true);
  // social: a profile line and nine posts
  p.t(cercle(388, 62, 15), "fin", 0);
  p.t(mDans(388, 62, 10).contour, "fin", 2);
  p.t(ligne([414, 56], [500, 56]), "fin", 1);
  p.t(ligne([414, 68], [466, 68]), "guide", 1);
  const x0 = 368, y0 = 96, c = 64, g = 7;
  let cases = "";
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) cases += rect(x0 + i * (c + g), y0 + j * (c + g), c, c, 6);
  p.t(cases, "fin", 1);
  const at = (i: number, j: number) => [x0 + i * (c + g), y0 + j * (c + g)] as const;
  let posts = "";
  { const [x, y] = at(0, 0); const s = elevationDans(x + 8, y + 18, c - 16); posts += (s.d.socle ?? "") + (s.d.mur ?? "") + (s.d.comptoir ?? "") + (s.d.portique ?? ""); }
  { const [x, y] = at(1, 0); posts += mDans(x + c / 2, y + c / 2, 30).contour; }
  { const [x, y] = at(2, 0); const f = comptoirFace(x + c / 2, y + c - 10, 30, 2); posts += f.plateau + f.corps + f.cannelures.gauche + f.cannelures.droite + f.bande; }
  { const [x, y] = at(0, 1); posts += cercle(x + c / 2, y + c / 2, 12); for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; posts += cercle(x + c / 2 + 20 * Math.cos(a), y + c / 2 + 20 * Math.sin(a), 3); } }
  { const [x, y] = at(1, 1); posts += rect(x + 22, y + 8, 20, 48, 5); }
  { const [x, y] = at(2, 1); posts += rect(x + 10, y + 16, 44, 30, 3) + mDans(x + c / 2, y + 31, 10).contour; }
  { const [x, y] = at(0, 2); const s = planDans(x + 8, y + 15, c - 16, ["socle", "coupe", "comptoir"]); posts += (s.d.socle ?? "") + (s.d.coupe ?? "") + (s.d.comptoir ?? ""); }
  { const [x, y] = at(1, 2); posts += courbe([[x + 8, y + 44], [x + 20, y + 30], [x + 32, y + 40], [x + 44, y + 24], [x + 56, y + 32]]); }
  { const [x, y] = at(2, 2); posts += ligne([x + 10, y + 22], [x + 54, y + 22]) + ligne([x + 10, y + 32], [x + 48, y + 32]) + ligne([x + 10, y + 42], [x + 40, y + 42]); }
  p.t(posts, "fin", 3);
  p.l(28, 312, "Recherche", 5, "start", "haut");
  p.l(x0, 312, "Réseaux sociaux", 5, "start", "haut");
  return {
    id: "atelier-visibilite", w: 600, h: 340,
    label: "Visibilité : une page de résultats de recherche, le premier résultat marqué d’un trait, et une grille de publications sur les réseaux sociaux.",
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_ATELIER_VISIBILITE = plan();

export function AtelierVisibilite(props: DessinProps) {
  return <Dessin plan={PLAN_ATELIER_VISIBILITE} {...props} />;
}
