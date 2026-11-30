// Étude « L’entracte »: the sketch traced on its photograph (releve.ts: public/images/v4/entracte.webp, in its own
// 480 × 360 frame, so the photograph lines up over it). After the study's alt text (lib/maison.ts): the paper walls,
// the curved brass portique and its points of light, the golden arch, the curtain drawn aside, the plinth; no seat,
// no figures. The words are the materials both sources name (Papier, Tenture, Lumière). The accent is the curtain's edge.
import { Dessin } from "./Dessin";
import { courbe, ligne, Planche, poly, rect } from "./outils";
import { RELEVE } from "./releve";
import type { DessinProps, PlanDessin } from "./types";

// the brass ring: its upper and lower edges, measured on the photograph
const ANNEAU_HAUT = [[90, 125], [140, 111], [190, 104.5], [250, 97], [300, 94], [350, 95], [384, 100], [395, 107], [397, 118]] as const;
const ANNEAU_BAS = [[95, 130], [140, 117], [190, 110.5], [250, 102.5], [300, 99.5], [350, 100.5], [380, 105], [389, 111], [392, 118]] as const;

/** A spot hanging under the ring at (x, y): a short stem and a small rounded body. */
const projecteur = (x: number, y: number) => ligne([x, y], [x, y + 2]) + rect(x - 2.2, y + 2, 4.4, 6.5, 1.6);

/** The embossed leaf of the left wall: a stem and its leaflets, in a light hand. */
function feuille(): string {
  const tige = courbe([[127, 252], [104, 230], [80, 203], [57, 172]]);
  let folioles = "";
  const pas = [[121, 246], [111, 236], [101, 225], [91, 214], [81, 203], [72, 192], [64, 182]] as const;
  pas.forEach(([x, y], i) => {
    const l = 24 - i * 2.2;
    folioles += courbe([[x, y], [x - l * 0.45, y - l * 0.1], [x - l, y - l * 0.05]]);
    folioles += courbe([[x, y], [x - l * 0.2, y - l * 0.5], [x - l * 0.25, y - l * 0.95]]);
  });
  return tige + folioles;
}

function plan(): PlanDessin {
  const p = new Planche();
  // 0 · the plinth
  p.t(ligne([0, 280], [446, 276]) + ligne([446, 276], [446, 290]) + ligne([55, 300], [446, 290]) + ligne([400, 266], [440, 265]) + ligne([440, 265], [446, 276]), "trait", 0);
  // 1 · the paper: the left wall (sail), the right sail, the curved wall, the back wall and its arch
  p.t(courbe([[58, 102], [100, 124], [150, 155], [190, 178], [196, 186]]) + courbe([[196, 186], [170, 215], [150, 240], [128, 277]]) + ligne([24, 122], [24, 276]) + ligne([24, 276], [128, 277]), "trait", 1);
  p.t(courbe([[342, 96], [400, 72], [460, 57]]) + courbe([[460, 57], [440, 110], [420, 162], [404, 205], [397, 226]]), "trait", 1);
  p.t(courbe([[289, 150], [295, 130], [306, 115], [321, 107]]) + ligne([289, 150], [289, 268]), "trait", 1);
  p.t(ligne([162, 166], [289, 141]) + "M241 268V176C241 165 251 158 264 158C276 158 285 163 289 170" + ligne([271, 172], [271, 264]), "fin", 1);
  // 2 · the curtain drawn aside: its edge (accent) and its folds
  p.t(courbe([[252, 4], [225, 22], [190, 41], [160, 54], [130, 65], [100, 75], [75, 79], [60, 82], [51, 86], [44, 93], [30, 105], [17, 118], [7, 132], [1, 146]]), "accent", 2, true);
  p.t(courbe([[200, 2], [160, 22], [120, 42], [85, 62], [56, 82]]) + courbe([[140, 2], [110, 20], [85, 40], [62, 64], [52, 83]]) + courbe([[78, 2], [60, 22], [50, 45], [48, 70], [50, 84]]) + courbe([[49, 89], [33, 101], [18, 113], [5, 124]]), "fin", 2);
  // 3 · the brass: the curved portique, its two posts, the points of light
  p.t(courbe(ANNEAU_HAUT) + courbe(ANNEAU_BAS) + ligne([392, 118], [392, 278]) + ligne([397, 118], [397, 277]) + ligne([20, 128], [20, 268]), "trait", 3);
  p.t(projecteur(101, 129) + projecteur(126, 116.5) + projecteur(164, 111.5) + projecteur(322, 100), "fin", 3);
  // 4 · the stone pedestal, the vase and its branches, the embossed leaf
  p.t(rect(148, 232, 76, 38), "trait", 4);
  p.t(rect(192.5, 221, 10, 11, 4) + rect(196, 216, 3, 5, 1) + courbe([[197.5, 216], [195, 200], [190, 188], [184, 178]]) + courbe([[198, 214], [203, 199], [210, 187]]) + courbe([[196, 205], [188, 197], [181, 194]]) + courbe([[202, 202], [210, 197], [216, 196]]), "fin", 4);
  p.t(feuille(), "guide", 4);
  // 5 · the light: a wash under the spot on the curved wall, and in the golden arch
  p.t(poly([[319, 109], [325, 109], [372, 268], [292, 268]], true), "lavis", 5);
  p.t("M241 268V176C241 165 251 158 264 158C276 158 285 163 289 170V268Z", "lavis", 5);
  // 6 · the materials
  p.repere([215, 12], [262, 34], "Tenture", 6);
  p.repere([80, 240], [92, 332], "Papier", 6);
  p.repere([312, 246], [264, 332], "Lumière", 6);
  return {
    id: "etude-entracte", w: RELEVE.w, h: RELEVE.h,
    label: "Croquis de L’entracte relevé sur la maquette : la tenture écartée, les parois de papier, le portique courbe en laiton et ses points de lumière, l’arche dorée, le socle.",
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_ETUDE_ENTRACTE = plan();

export function EtudeEntracte(props: DessinProps) {
  return <Dessin plan={PLAN_ETUDE_ENTRACTE} {...props} />;
}
