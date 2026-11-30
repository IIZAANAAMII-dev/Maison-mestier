// Atelier « Identité visuelle »: the monogram set on its construction grid on a business card (thirds, axes,
// diagonals, the circle that holds it), the pen stroke as the accent line; beside it, the letterhead.
// (« logo, monogramme, typographies, couleurs », « papeterie », lib/ateliers.json.) No envelope: retired (§3.3).
import { Dessin } from "./Dessin";
import { mDans } from "./monogramme";
import { cercle, ligne, Planche, rect } from "./outils";
import type { DessinProps, PlanDessin } from "./types";

function plan(): PlanDessin {
  const p = new Planche();
  // the card, 85 × 55 in proportion
  const x = 36, y = 112, w = 254, h = Math.round((254 * 55) / 85);
  p.t(rect(x, y, w, h, 6), "trait", 0);
  const cx = x + w / 2, cy = y + h / 2;
  let grille = "";
  for (const t of [1 / 3, 2 / 3]) grille += ligne([x + w * t, y], [x + w * t, y + h]) + ligne([x, y + h * t], [x + w, y + h * t]);
  grille += ligne([cx, y - 10], [cx, y + h + 10]) + ligne([x - 10, cy], [x + w + 10, cy]);
  grille += ligne([x, y], [x + w, y + h]) + ligne([x + w, y], [x, y + h]);
  p.t(grille, "guide", 1);
  p.t(cercle(cx, cy, h * 0.33), "guide", 1);
  const m = mDans(cx, cy, h * 0.36);
  p.t(m.trait, "accent", 2, true);
  p.t(m.contour, "trait", 3);
  // the letterhead (A4 in proportion)
  const lx = 336, ly = 40, lw = 220, lh = Math.round(220 * 1.4142);
  p.t(rect(lx, ly, lw, lh, 3), "trait", 0);
  const m2 = mDans(lx + 34, ly + 34, 16);
  p.t(m2.contour, "fin", 3);
  let lignes = ligne([lx + 140, ly + 26], [lx + 198, ly + 26]) + ligne([lx + 152, ly + 35], [lx + 198, ly + 35]) + ligne([lx + 160, ly + 44], [lx + 198, ly + 44]);
  for (let i = 0; i < 12; i++) {
    const yy = ly + 104 + i * 11;
    const fin = i === 11 ? lx + 120 : i % 4 === 3 ? lx + 170 : lx + lw - 26;
    lignes += ligne([lx + 26, yy], [fin, yy]);
  }
  lignes += ligne([lx + 26, ly + lh - 46], [lx + 96, ly + lh - 46]);
  p.t(lignes, "guide", 4);
  p.l(cx, y + h + 22, "Carte de visite", 5, "middle", "haut");
  p.l(lx + lw / 2, ly + lh + 18, "Papier à en-tête", 5, "middle", "haut");
  p.repere([x + w / 3, y + 14], [x + w / 3 + 12, y - 40], "Grille de construction", 5);
  return {
    id: "atelier-identite", w: 600, h: 400,
    label: "Identité visuelle : le monogramme construit sur sa grille, posé sur une carte de visite, et le papier à en-tête.",
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_ATELIER_IDENTITE = plan();

export function AtelierIdentite(props: DessinProps) {
  return <Dessin plan={PLAN_ATELIER_IDENTITE} {...props} />;
}
