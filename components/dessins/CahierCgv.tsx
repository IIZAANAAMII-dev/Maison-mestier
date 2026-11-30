// Cahier « Conditions générales de vente »: four articles that follow a project, in the page's own order and words
// (app/cgv: « Devis et commande », « Conception et validations », « Stands, événements et montage », « Délais »), as
// four points on one line, each with the faint lines of its article. No legal content is drawn. The line is the accent.
import { Dessin } from "./Dessin";
import { cercle, ligne, Planche } from "./outils";
import type { DessinProps, PlanDessin } from "./types";

const ARTICLES = ["Devis et commande", "Conception et validations", "Stands, événements et montage", "Délais"] as const;

function plan(): PlanDessin {
  const p = new Planche();
  const x = 12, y0 = 18, pas = 54;
  // 0 · the line through the four articles (accent)
  p.t(ligne([x, y0], [x, y0 + pas * 3]), "accent", 0, true);
  ARTICLES.forEach((titre, i) => {
    const y = y0 + pas * i;
    // 1 · the article's point, 2 · its lines (the text it holds, unwritten)
    p.t(cercle(x, y, 4.5), "trait", 1 + i * 0.5);
    p.t(ligne([x + 16, y + 19], [x + 16 + 132 - i * 14, y + 19]) + ligne([x + 16, y + 26], [x + 16 + 104 - i * 10, y + 26]), "guide", 1.25 + i * 0.5);
    p.l(x + 16, y, titre, 3 + i * 0.25, "start", "milieu");
  });
  return {
    id: "cahier-cgv", w: 260, h: 204, petit: 0.8,
    label: "Les étapes d’un projet dans les conditions générales : devis et commande, conception et validations, stands, événements et montage, délais.",
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_CAHIER_CGV = plan();

export function CahierCgv(props: DessinProps) {
  return <Dessin plan={PLAN_CAHIER_CGV} {...props} />;
}
