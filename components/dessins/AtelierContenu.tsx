// Atelier « Photo et film »: a storyboard strip of three frames: the stand in the hall still empty before the
// opening (« souvent juste avant l’ouverture, quand le hall est encore vide », lib/ateliers.json), the counter in
// a closer shot, the M of the wall in detail. A numbered timeline above, its arrow the accent line.
import { Dessin } from "./Dessin";
import { comptoirFace } from "./comptoir";
import { mDans } from "./monogramme";
import { ligne, Planche, poly, rect } from "./outils";
import { elevationDans } from "./stand";
import type { DessinProps, PlanDessin } from "./types";

function plan(): PlanDessin {
  const p = new Planche();
  const fy = 126, fh = 98, fw = Math.round((fh * 16) / 9), gap = 22;
  const X = [20, 20 + fw + gap, 20 + 2 * (fw + gap)];
  p.t(X.map(x => rect(x, fy, fw, fh, 4)).join(""), "trait", 0);
  // the timeline
  const ty = 96, end = X[2] + fw;
  p.t(ligne([X[0], ty], [end, ty]) + poly([[end - 7, ty - 3.5], [end, ty], [end - 7, ty + 3.5]]), "accent", 0, true);
  p.t(X.map(x => ligne([x, ty - 5], [x, ty + 5])).join(""), "cote", 1);
  X.forEach((x, i) => p.l(x + 6, ty - 8, String(i + 1), 1, "start", "bas"));
  // 1 · the hall before the opening: floor and ceiling lines towards one vanishing point, the stand
  const vp = [X[0] + fw / 2, fy + 52] as const;
  let hall = ligne([X[0], fy + 52], [X[0] + fw, fy + 52]);
  for (const q of [[X[0], fy + 86], [X[0] + 24, fy + fh], [X[0] + fw - 24, fy + fh], [X[0] + fw, fy + 86]] as const) hall += ligne([vp[0], vp[1]], q);
  hall += ligne([X[0], fy + 12], [X[0] + fw, fy + 12]) + ligne([X[0] + 22, fy], [X[0] + 44, fy + 12]) + ligne([X[0] + fw - 22, fy], [X[0] + fw - 44, fy + 12]);
  p.t(hall, "guide", 2);
  const st = elevationDans(X[0] + fw / 2 - 40, fy + 26, 80);
  p.t((st.d.socle ?? "") + (st.d.mur ?? "") + (st.d.comptoir ?? "") + (st.d.portique ?? ""), "fin", 3);
  // 2 · the counter, closer
  const c = comptoirFace(X[1] + fw / 2, fy + fh - 8, 72, 2);
  p.t(c.plateau + c.corps + c.retrait + c.bande + c.niche, "fin", 3);
  p.t(c.cannelures.gauche + c.cannelures.droite + c.m.contour, "fin", 4);
  p.t(ligne([X[1], fy + fh - 8], [X[1] + fw, fy + fh - 8]), "guide", 3);
  // 3 · the M of the wall, in detail
  const m = mDans(X[2] + fw / 2, fy + fh / 2 + 2, 64);
  p.t(ligne([X[2], fy + 10], [X[2] + fw, fy + 10]), "guide", 3);
  p.t(m.contour, "fin", 4);
  ["Plan large", "Plan rapproché", "Détail"].forEach((t, i) => p.l(X[i], fy + fh + 14, t, 5, "start", "haut"));
  return {
    id: "atelier-contenu", w: 600, h: 300,
    label: "Storyboard en trois plans : le stand dans le hall encore vide, le comptoir en plan rapproché, le monogramme du mur en détail.",
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_ATELIER_CONTENU = plan();

export function AtelierContenu(props: DessinProps) {
  return <Dessin plan={PLAN_ATELIER_CONTENU} {...props} />;
}
