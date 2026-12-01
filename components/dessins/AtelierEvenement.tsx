// Atelier « Événements »: a dinner plan. The room and its door, the reception desk, a long table of sixteen
// places and two round tables, the caterer's service, and one guest's path from the reception to a place
// (« vos invités sont attendus, reconnus et placés », lib/ateliers.json) as the accent line. No figures.
import { Dessin } from "./Dessin";
import { arc, cercle, courbe, ligne, Planche, poly, rect, type Pt } from "./outils";
import type { DessinProps, PlanDessin } from "./types";

function plan(): PlanDessin {
  const p = new Planche();
  // the room, open at the door (x 60 → 112 on the bottom wall)
  const r = 12;
  p.t(`M60 376H${36}A${r} ${r} 0 0 1 24 364V36A${r} ${r} 0 0 1 36 24H564A${r} ${r} 0 0 1 576 36V364A${r} ${r} 0 0 1 564 376H112`, "trait", 0);
  p.t(ligne([60, 376], [60, 326]) + arc(60, 376, 52, 0, -90), "fin", 0);
  // long table: 7 places a side and one at each end
  const tx = 150, ty = 150, tw = 300, th = 44;
  p.t(rect(tx, ty, tw, th, 8), "trait", 1);
  let chaises = "", assiettes = "", verres = "";
  for (let i = 0; i < 7; i++) {
    const cx = tx + tw / 14 + (i * tw) / 7;
    chaises += rect(cx - 9, ty - 20, 18, 12, 3) + rect(cx - 9, ty + th + 8, 18, 12, 3);
    assiettes += cercle(cx, ty + 10, 6.5) + cercle(cx, ty + th - 10, 6.5);
    verres += cercle(cx + 11, ty + 6, 1.8) + cercle(cx - 11, ty + th - 6, 1.8);
  }
  chaises += rect(tx - 20, ty + th / 2 - 9, 12, 18, 3) + rect(tx + tw + 8, ty + th / 2 - 9, 12, 18, 3);
  assiettes += cercle(tx + 10, ty + th / 2, 6.5) + cercle(tx + tw - 10, ty + th / 2, 6.5);
  // two round tables of six
  for (const [cx, cy] of [[236, 300], [380, 300]] as Pt[]) {
    p.t(cercle(cx, cy, 24), "trait", 1);
    for (let k = 0; k < 6; k++) {
      const a = k * 60 - 90;
      chaises += arc(cx, cy, 37, a - 13, a + 13);
      const rad = (a * Math.PI) / 180;
      assiettes += cercle(cx + 15 * Math.cos(rad), cy + 15 * Math.sin(rad), 4.5);
    }
  }
  p.t(chaises, "fin", 2);
  p.t(assiettes, "fin", 3);
  p.t(verres, "fin", 3);
  // reception desk by the door, the caterer's counter at the back
  p.t(rect(130, 330, 66, 16, 5), "trait", 1);
  p.t(rect(470, 44, 90, 22, 5) + ligne([470, 78], [560, 78]), "trait", 1);
  // a guest: through the door, by the reception, to a place at the long table
  const chaise: Pt = [tx + tw / 14 + (3 * tw) / 7, ty + th + 24];
  const chemin = courbe([[86, 396], [94, 356], [160, 318], [232, 262], [chaise[0] - 8, chaise[1] + 14], chaise]);
  p.t(chemin + poly([[chaise[0] - 4.5, chaise[1] + 6], chaise, [chaise[0] + 3.5, chaise[1] + 6.8]]), "accent", 4, true);
  p.l(163, 362, "Accueil", 5, "middle", "haut");
  p.l(tx + tw / 2, ty - 34, "Table", 5, "middle", "bas");
  p.l(515, 92, "Traiteur", 5, "middle", "haut");
  return {
    id: "atelier-evenement", w: 600, h: 400,
    label: "Plan d’une soirée : l’entrée, l’accueil, une grande table et deux tables rondes, le service du traiteur, et le parcours d’un invité de l’accueil jusqu’à sa place.",
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_ATELIER_EVENEMENT = plan();

export function AtelierEvenement(props: DessinProps) {
  return <Dessin plan={PLAN_ATELIER_EVENEMENT} {...props} />;
}
