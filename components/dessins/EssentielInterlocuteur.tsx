// Essentiel « Un seul interlocuteur, du premier échange au dernier détail. »: one point at the centre, the eight
// ateliers around it, each linked to it. The centre is the accent.
import { Dessin } from "./Dessin";
import { cercle, ligne, Planche } from "./outils";
import type { DessinProps, PlanDessin } from "./types";

function plan(): PlanDessin {
  const p = new Planche();
  const c = 60, R = 40;
  p.t(cercle(c, c, 9), "accent", 0, true);
  let rayons = "", points = "";
  for (let i = 0; i < 8; i++) {
    const a = ((i * 45 - 90) * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
    rayons += ligne([c + ca * 13, c + sa * 13], [c + ca * (R - 7), c + sa * (R - 7)]);
    points += cercle(c + ca * R, c + sa * R, 3.5);
  }
  p.t(rayons, "fin", 1);
  p.t(points, "trait", 2);
  return {
    id: "essentiel-interlocuteur", w: 120, h: 120,
    label: "Un seul interlocuteur, relié aux quatre ateliers et à leurs appuis.",
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_ESSENTIEL_INTERLOCUTEUR = plan();

export function EssentielInterlocuteur(props: DessinProps) {
  return <Dessin plan={PLAN_ESSENTIEL_INTERLOCUTEUR} {...props} />;
}
