// The three views of the stand as drawings (plan, elevation, axonometry), from the hidden-line geometry measured
// on stand-v4.ts (geometrie-stand.ts). Values and part names come only from the model and from
// public/seuil/v4/annotations-*.json (« Portique laqué », « Comptoir d’accueil », « Mur d’image », 6,60 m, 3,14 m).
import { STAND_MESURES, STAND_VUES } from "./geometrie-stand";
import { ligne, metres, Planche, transformer, type Pt } from "./outils";
import type { PlanDessin } from "./types";

const M = STAND_MESURES;
type Couche = "socle" | "mur" | "comptoir" | "portique" | "detail" | "monogramme" | "coupe" | "lavis" | "surplomb";

/** The stand's own layers, in stroke order; the portique is the accent (it is the lacquered red of the stand). */
function couches(p: Planche, vue: keyof typeof STAND_VUES, ordre: Partial<Record<Couche, [number, "trait" | "fin" | "coupe" | "accent" | "lavis" | "guide"]>>) {
  const paths = STAND_VUES[vue].paths as Record<string, string>;
  for (const [k, [o, nature]] of Object.entries(ordre)) {
    const d = paths[k];
    if (d) p.t(d, nature, o, nature === "accent");
  }
}

export function standPlan(): PlanDessin {
  const V = STAND_VUES.plan, A = V.anchors;
  const p = new Planche();
  couches(p, "plan", {
    socle: [0, "trait"], lavis: [1, "lavis"], coupe: [1, "coupe"], comptoir: [2, "trait"], detail: [2, "fin"],
    portique: [3, "accent"], surplomb: [4, "accent"],
  });
  p.mesure(A.plinthFrontLeft, A.plinthFrontRight, 30, metres(M.plinthWidth), 5);
  p.mesure(A.plinthFrontRight, A.plinthBackRight, 30, metres(M.plinthDepth), 5);
  p.repere([392, A.wallTopLeft[1]], [420, 22], "Mur d’image", 6);
  p.repere([A.counter[0] + 20, A.counter[1] + 1], [A.counter[0] + 56, 330], "Comptoir d’accueil", 6);
  p.repere([107, 300], [140, 336], "Portique laqué", 6);
  p.l(A.plinthBackLeft[0], 24, `Plan coupé à ${metres(M.cut)}`, 6, "start", "milieu");
  return {
    id: "stand-plan", w: V.w, h: V.h,
    label: `Plan du stand : un socle de ${metres(M.plinthWidth)} sur ${metres(M.plinthDepth)}, le mur d’image au fond, le comptoir d’accueil devant, le portique laqué en surplomb.`,
    traits: p.traits, legendes: p.legendes,
  };
}

export function standElevation(): PlanDessin {
  const V = STAND_VUES.elevation, A = V.anchors;
  const p = new Planche();
  const sol = A.plinthFrontLeftFloor[1];
  p.t(ligne([24, sol], [A.plinthFrontLeftFloor[0], sol]) + ligne([A.plinthFrontRightFloor[0], sol], [V.w - 24, sol]), "fin", 0);
  couches(p, "elevation", {
    socle: [0, "trait"], mur: [1, "trait"], comptoir: [2, "trait"], detail: [3, "fin"], monogramme: [3, "fin"], portique: [4, "accent"],
  });
  p.mesure(A.plinthFrontLeftFloor, A.plinthFrontRightFloor, 30, metres(M.plinthWidth), 5);
  const foot: Pt = [A.plinthFrontLeft[0], A.portiqueFoot[1]];
  const top: Pt = [A.plinthFrontLeft[0], A.crownTop[1]];
  p.mesure(foot, top, -12, metres(M.portiqueHeight), 5);
  p.t(ligne([A.crownTop[0] - 4, A.crownTop[1]], [top[0] - 3, top[1]]), "cote", 5);
  p.repere([A.crownTop[0] + 30, A.crownTop[1] + 1.5], [A.crownTop[0] + 64, 16], "Portique laqué", 6);
  p.repere([A.counterTop[0] + 40, A.counterTop[1]], [A.counterTop[0] + 70, A.counterTop[1] - 22], "Comptoir d’accueil", 6);
  p.repere([A.wallTopLeft[0] + 18, A.wallTopLeft[1] + 20], [A.wallTopLeft[0] + 46, A.wallTopLeft[1] + 20], "Mur d’image", 6);
  return {
    id: "stand-elevation", w: V.w, h: V.h,
    label: `Élévation du stand : ${metres(M.plinthWidth)} de socle, le portique laqué culmine à ${metres(M.portiqueHeight)} ; devant le mur d’image, le comptoir d’accueil.`,
    traits: p.traits, legendes: p.legendes,
  };
}

export function standAxonometrie(): PlanDessin {
  const V = STAND_VUES.axo, A = V.anchors;
  const p = new Planche();
  couches(p, "axo", {
    socle: [0, "trait"], mur: [1, "trait"], comptoir: [2, "trait"], detail: [3, "fin"], monogramme: [3, "fin"], portique: [4, "accent"],
  });
  p.mesure(A.plinthFrontLeftFloor, A.plinthFrontRightFloor, 24, metres(M.plinthWidth), 5);
  p.mesure(A.portiqueFoot, A.portiqueTop, -16, metres(M.portiqueHeight), 5);
  p.repere([A.crownTop[0] + 36, A.crownTop[1] + 3], [A.crownTop[0] + 66, 20], "Portique laqué", 6);
  p.repere([455, 140], [560, 64], "Mur d’image", 6);
  p.repere([A.counterRightFront[0] - 30, A.counterRightFront[1] - 6], [A.counterRightFront[0] + 22, 372], "Comptoir d’accueil", 6);
  return {
    id: "stand-axonometrie", w: V.w, h: V.h,
    label: `Axonométrie du stand : le socle de ${metres(M.plinthWidth)}, le portique laqué de ${metres(M.portiqueHeight)}, le mur d’image et le comptoir d’accueil.`,
    traits: p.traits, legendes: p.legendes,
  };
}

/** The stand's front elevation fitted into a box of width `w` whose top-left corner is (x, y), for small drawings
 *  (gestures, storyboard, route). Returns the chosen layers, scaled, and the box height. */
export function elevationDans(x: number, y: number, w: number, voulues: Couche[] = ["socle", "mur", "comptoir", "portique"]) {
  const V = STAND_VUES.elevation, A = V.anchors;
  const x0 = A.plinthFrontLeftFloor[0], x1 = A.plinthFrontRightFloor[0], y0 = A.crownTop[1], y1 = A.plinthFrontLeftFloor[1];
  const k = w / (x1 - x0);
  const d = Object.fromEntries(voulues.map(c => [c, transformer((V.paths as Record<string, string>)[c] ?? "", k, x - x0 * k, y - y0 * k)])) as Partial<Record<Couche, string>>;
  return { d, h: (y1 - y0) * k, k, point: (q: Pt): Pt => [x + (q[0] - x0) * k, y + (q[1] - y0) * k] };
}

/** The stand's plan fitted into a box of width `w` at (x, y) (the plinth's outline is the box). */
export function planDans(x: number, y: number, w: number, voulues: Couche[] = ["socle", "coupe", "comptoir", "portique"]) {
  const V = STAND_VUES.plan, A = V.anchors;
  const x0 = A.plinthFrontLeft[0], x1 = A.plinthFrontRight[0], y0 = A.plinthBackLeft[1], y1 = A.plinthFrontLeft[1];
  const k = w / (x1 - x0);
  const d = Object.fromEntries(voulues.map(c => [c, transformer((V.paths as Record<string, string>)[c] ?? "", k, x - x0 * k, y - y0 * k)])) as Partial<Record<Couche, string>>;
  return { d, h: (y1 - y0) * k, k, point: (q: Pt): Pt => [x + (q[0] - x0) * k, y + (q[1] - y0) * k] };
}
