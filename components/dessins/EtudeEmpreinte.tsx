// Étude « L’empreinte »: the sketch traced on its photograph (releve.ts: public/images/v4/empreinte.webp, in its own
// 480 × 360 frame, so the photograph lines up over it). « Monogramme M gaufré sur un papier ivoire texturé, à côté
// d’une matrice de laiton portant le même signe en relief » (lib/maison.ts): the deckled card, the brass matrix, and
// the house M on both, laid by an affine fit of its five pen turns (M_TOURS) onto the same turns measured on the
// photograph. The tool and its imprint answer each other along two faint guides. The words are the materials
// (Papier, Laiton). The accent is the pen stroke (M_TRAIT) of the imprint, written in the hand's order.
import { M_PATH, M_TRAIT } from "../graphics/paths";
import { Dessin } from "./Dessin";
import { M_TOURS } from "./monogramme";
import { affine, ajuster, ligne, parMatrice, Planche, pointilles, type Pt } from "./outils";
import { barbes, RELEVE } from "./releve";
import type { DessinProps, PlanDessin } from "./types";

// the M's five pen turns (start, top, bottom, top, bottom) measured on the photograph
const SUR_PAPIER: Pt[] = [[90, 254], [177, 155], [131, 238], [231, 152], [173, 238]];
const SUR_LAITON: Pt[] = [[287, 124], [374, 78], [319, 122], [411, 89], [352, 133]];

/** A rounded quadrilateral through four corners (clockwise), each corner turned with radius `r`. */
function plaque(c: readonly Pt[], r: number) {
  const n1 = (v: number) => Math.round(v * 10) / 10;
  let d = "";
  c.forEach((q, i) => {
    const a = c[(i + 3) % 4], b = c[(i + 1) % 4];
    const ua = Math.hypot(a[0] - q[0], a[1] - q[1]), ub = Math.hypot(b[0] - q[0], b[1] - q[1]);
    const p0: Pt = [q[0] + ((a[0] - q[0]) / ua) * r, q[1] + ((a[1] - q[1]) / ua) * r];
    const p1: Pt = [q[0] + ((b[0] - q[0]) / ub) * r, q[1] + ((b[1] - q[1]) / ub) * r];
    d += `${i ? "L" : "M"}${n1(p0[0])} ${n1(p0[1])}Q${n1(q[0])} ${n1(q[1])} ${n1(p1[0])} ${n1(p1[1])}`;
  });
  return d + "Z";
}

function plan(): PlanDessin {
  const p = new Planche();
  const papier = ajuster(M_TOURS, SUR_PAPIER), laiton = ajuster(M_TOURS, SUR_LAITON);
  // 0 · the deckled card (its right edge comes out from under the matrix), and the sheet below it
  p.t(barbes([4, 87], [268, 79]) + barbes([357, 172], [367, 301]) + barbes([367, 302], [4, 321]) + ligne([4, 321], [4, 87]), "trait", 0);
  p.t(ligne([357, 304], [357, 318]) + barbes([357, 318], [228, 321], 0.4), "fin", 0);
  // 1 · the brass matrix: its face, and its thickness below the near edges
  const A: Pt = [289, 47], B: Pt = [441, 84], C: Pt = [410, 177], D: Pt = [259, 129];
  p.t(plaque([A, B, C, D], 7), "trait", 1);
  p.t(`M258.6 133.5L401 181.6Q409 184.2 412 177L442 90`, "fin", 1);
  // 2 · the pen stroke of the imprint (accent), in the hand's order
  p.t(affine(M_TRAIT, papier), "accent", 2, true);
  // 3 · the imprint's outline on the paper, and the relief on the brass
  p.t(affine(M_PATH, papier), "fin", 3);
  p.t(affine(M_PATH, laiton), "trait", 3);
  // 4 · the tool answers its imprint: two guides from turn to turn
  const g = (i: number) => pointilles([parMatrice(M_TOURS[i], laiton), parMatrice(M_TOURS[i], papier)], 3, 4);
  p.t(g(1) + g(3), "guide", 4);
  // 5 · the materials
  p.repere([82, 112], [102, 46], "Papier", 5);
  p.repere([302, 64], [270, 22], "Laiton", 5);
  return {
    id: "etude-empreinte", w: RELEVE.w, h: RELEVE.h,
    label: "Croquis de L’empreinte relevé sur la photographie : le monogramme gaufré sur le papier, tracé dans l’ordre de la plume, et la matrice de laiton qui porte le même signe en relief.",
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_ETUDE_EMPREINTE = plan();

export function EtudeEmpreinte(props: DessinProps) {
  return <Dessin plan={PLAN_ETUDE_EMPREINTE} {...props} />;
}
