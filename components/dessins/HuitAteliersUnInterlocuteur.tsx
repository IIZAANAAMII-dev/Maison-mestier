// « Huit ateliers autour d’un seul interlocuteur »: one point at the centre, « Un interlocuteur unique » (the title of
// an intendance chapter, lib/ateliers.json), and the eight ateliers around it, each with its small mark in the house
// hand and its name (atelierPlate[slug].name, in the home order and its three families, lib/pavillon.ts): « Les lieux »
// above, « L’image » and « Le numérique » below. Each line leaves the centre upward or downward, so the centre's
// label keeps a clear line. The marks are the ateliers' own drawings in miniature. The centre is the accent.
import { atelierFamilies, atelierPlate } from "../../lib/pavillon";
import { Dessin } from "./Dessin";
import { mDans } from "./monogramme";
import { cercle, courbe, ligne, Planche, rect, type Pt } from "./outils";
import type { DessinProps, PlanDessin } from "./types";

const C: Pt = [300, 200];
const RX = 150, RY = 135;
/** Angles (degrees, clockwise from +x) by slug: the four places above, the two pairs below. */
const ANGLES: Record<string, number> = {
  "stands-salons": 205, evenement: 245, ephemere: 295, intendance: 335,
  identite: 155, contenu: 120, digital: 60, visibilite: 25,
};

/** Each atelier's mark, about 32 units across, centred on (x, y): its drawing in miniature. */
const MARQUES: Record<string, (x: number, y: number) => string> = {
  // the stand from the front: the plinth, the portique's rounded frame, the image wall and the counter
  "stands-salons": (x, y) => rect(x - 16, y + 8, 32, 4, 1.5) + `M${x - 13} ${y + 8}V${y - 7}Q${x - 13} ${y - 12} ${x - 8} ${y - 12}H${x + 8}Q${x + 13} ${y - 12} ${x + 13} ${y - 7}V${y + 8}`
    + rect(x - 7, y - 6, 14, 8, 1) + rect(x - 5, y + 3, 10, 5, 1),
  evenement: (x, y) => cercle(x, y, 6.5) + [0, 60, 120, 180, 240, 300].map(a => {
    const r = (a * Math.PI) / 180;
    return cercle(x + Math.cos(r) * 11.5, y + Math.sin(r) * 11.5, 2.4);
  }).join(""),
  ephemere: (x, y) => rect(x - 15, y - 12, 30, 24, 2) + ligne([x - 15, y - 5], [x + 15, y - 5]) + rect(x - 11, y - 1, 10, 8, 1) + rect(x + 3, y - 1, 8, 13, 1),
  intendance: (x, y) => courbe([[x - 15, y + 8], [x - 6, y - 5], [x + 4, y + 4], [x + 15, y - 8]]) + cercle(x - 15, y + 8, 2.2) + cercle(x + 15, y - 8, 2.2),
  identite: (x, y) => mDans(x, y, 20).trait,
  contenu: (x, y) => rect(x - 16, y - 7, 9.5, 14, 1.5) + rect(x - 4.75, y - 7, 9.5, 14, 1.5) + rect(x + 6.5, y - 7, 9.5, 14, 1.5),
  digital: (x, y) => rect(x - 16, y - 11, 24, 18, 2) + ligne([x - 16, y - 6], [x + 8, y - 6]) + rect(x + 4, y - 3, 11, 16, 2.5),
  visibilite: (x, y) => cercle(x - 3, y - 3, 8.5) + ligne([x + 3.2, y + 3.2], [x + 12, y + 12]),
};

function plan(): PlanDessin {
  const p = new Planche();
  // 0 · the centre
  p.t(cercle(C[0], C[1], 7) + cercle(C[0], C[1], 1.6), "accent", 0, true);
  // the eight, in the home order, family after family
  const ordre = atelierFamilies.flatMap(f => f.slugs);
  ordre.forEach((slug, i) => {
    const a = ((ANGLES[slug] ?? 0) * Math.PI) / 180;
    const m: Pt = [C[0] + RX * Math.cos(a), C[1] + RY * Math.sin(a)];
    const haut = m[1] < C[1];
    // 1 · the line: it leaves the centre vertically, then turns to arrive along the radius
    const u: Pt = [C[0] - m[0], C[1] - m[1]], L = Math.hypot(u[0], u[1]);
    const depart: Pt = [C[0], C[1] + (haut ? -9 : 9)];
    const arrivee: Pt = [m[0] + (u[0] / L) * 22, m[1] + (u[1] / L) * 22];
    const c1: Pt = [C[0], C[1] + (m[1] - C[1]) * 0.5];
    const c2: Pt = [m[0] + u[0] * 0.38, m[1] + u[1] * 0.38];
    p.t(`M${depart.join(" ")}C${c1.map(v => Math.round(v * 10) / 10).join(" ")} ${c2.map(v => Math.round(v * 10) / 10).join(" ")} ${arrivee.map(v => Math.round(v * 10) / 10).join(" ")}`, "fin", 1 + i * 0.25);
    // 2 · the mark
    p.t(MARQUES[slug]?.(m[0], m[1]) ?? cercle(m[0], m[1], 4), "trait", 2 + i * 0.25);
    // 3 · the name: outside the ring, beside the marks on the sides, above or below the marks at the top and bottom
    const nom = atelierPlate[slug]?.name ?? slug;
    const cote = Math.abs(Math.cos(a)) > 0.7;
    if (cote) p.l(m[0] + (Math.cos(a) > 0 ? 24 : -24), m[1], nom, 4 + i * 0.1, Math.cos(a) > 0 ? "start" : "end", "milieu");
    else p.l(m[0], m[1] + (haut ? -25 : 25), nom, 4 + i * 0.1, "middle", haut ? "bas" : "haut");
  });
  p.l(C[0] + 16, C[1], "Un interlocuteur unique", 5, "start", "milieu");
  const noms = ordre.map(s => atelierPlate[s]?.name ?? s).join(", ");
  return {
    id: "huit-ateliers", w: 600, h: 400, petit: 0.8,
    label: `Un interlocuteur unique au centre, relié aux huit ateliers : ${noms}.`,
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_HUIT_ATELIERS = plan();

export function HuitAteliersUnInterlocuteur(props: DessinProps) {
  return <Dessin plan={PLAN_HUIT_ATELIERS} {...props} />;
}
