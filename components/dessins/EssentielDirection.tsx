// Essentiel « Une direction de création commune à chaque atelier. »: a card, a phone and a stand, three
// different things, each carrying the same mark, aligned on one line (the accent).
import { Dessin } from "./Dessin";
import { cercle, courbe, ligne, Planche, rect } from "./outils";
import type { DessinProps, PlanDessin } from "./types";

function plan(): PlanDessin {
  const p = new Planche();
  const y = 64;
  p.t(rect(10, 54, 30, 20, 2.5), "trait", 0);
  p.t(rect(50, 42, 20, 42, 4.5), "trait", 0);
  p.t(rect(80, 86, 32, 4, 1.5) + courbe([[84, 86], [85, 58], [94, 45], [104, 52], [108, 72], [104, 86]]), "trait", 0);
  p.t(cercle(25, y, 2.4) + cercle(60, y, 2.4) + cercle(95, y, 2.4), "fin", 1);
  p.t(ligne([4, y], [116, y]), "accent", 2, true);
  return {
    id: "essentiel-direction", w: 120, h: 120,
    label: "Une direction commune : une carte, un écran et un stand portent la même marque, sur une même ligne.",
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_ESSENTIEL_DIRECTION = plan();

export function EssentielDirection(props: DessinProps) {
  return <Dessin plan={PLAN_ESSENTIEL_DIRECTION} {...props} />;
}
