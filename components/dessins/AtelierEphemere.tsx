// Atelier « Espaces éphémères »: a pop-up shop in elevation, on a street front. The façade and its upper floor,
// the shopfront: sign band with the M (the accent line), display window with its furniture, door, and a
// projecting sign (« design, vitrine, mobilier, signalétique », lib/ateliers.json). No figures.
import { Dessin } from "./Dessin";
import { mDans } from "./monogramme";
import { ligne, Planche, rect } from "./outils";
import type { DessinProps, PlanDessin } from "./types";

function plan(): PlanDessin {
  const p = new Planche();
  const sol = 356;
  p.t(ligne([12, sol], [608, sol]), "fin", 0);
  // the building: piers, storey line, two windows above
  p.t(ligne([40, sol], [40, 20]) + ligne([470, sol], [470, 20]) + ligne([40, 116], [470, 116]), "trait", 0);
  p.t(ligne([40, 122], [470, 122]), "fin", 0);
  let fen = "";
  for (const x of [120, 326]) fen += rect(x, 34, 64, 70, 2) + ligne([x + 32, 34], [x + 32, 104]) + ligne([x, 60], [x + 64, 60]) + ligne([x - 6, 104], [x + 70, 104]);
  p.t(fen, "fin", 1);
  let joints = "";
  for (let y = 160; y < sol; y += 40) joints += ligne([40, y], [74, y]) + ligne([436, y], [470, y]);
  p.t(joints, "guide", 1);
  // the shopfront
  p.t(rect(74, 136, 362, sol - 136, 0), "trait", 1);
  p.t(rect(74, 136, 362, 34, 0), "accent", 2, true);
  const m = mDans(255, 153, 20);
  p.t(m.contour, "fin", 3);
  // display window: glass, reflection, a podium with one object, two shelves
  p.t(rect(86, 180, 222, 168, 2), "trait", 2);
  p.t(ligne([250, 196], [286, 232]) + ligne([266, 196], [292, 222]), "guide", 3);
  p.t(rect(112, 300, 86, 48, 4) + rect(140, 268, 26, 32, 8) + ligne([214, 232], [296, 232]) + ligne([214, 262], [296, 262]) + ligne([222, 232], [222, 244]) + ligne([288, 232], [288, 244]), "fin", 3);
  // door, side light
  p.t(rect(320, 180, 70, sol - 180, 2) + rect(330, 192, 50, 120, 2), "trait", 2);
  p.t(ligne([384, 250], [384, 282]) + rect(402, 180, 22, 168, 2), "fin", 3);
  // the projecting sign
  p.t(ligne([470, 150], [512, 150]) + ligne([478, 150], [478, 158]) + ligne([506, 150], [506, 158]) + rect(474, 158, 36, 50, 5), "trait", 3);
  const m2 = mDans(492, 183, 14);
  p.t(m2.contour, "fin", 4);
  p.repere([430, 148], [528, 118], "Enseigne", 5);
  p.repere([510, 190], [528, 222], "Signalétique", 5);
  p.repere([150, 330], [150, 382], "Mobilier", 5);
  p.repere([270, 300], [300, 382], "Vitrine", 5);
  return {
    id: "atelier-ephemere", w: 620, h: 400,
    label: "Élévation d’une boutique éphémère sur rue : l’enseigne au monogramme, la vitrine et son mobilier, la porte, et l’enseigne en drapeau.",
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_ATELIER_EPHEMERE = plan();

export function AtelierEphemere(props: DessinProps) {
  return <Dessin plan={PLAN_ATELIER_EPHEMERE} {...props} />;
}

