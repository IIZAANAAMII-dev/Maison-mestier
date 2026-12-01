// Cahier « Confidentialité »: « Le formulaire ne transmet rien à un serveur. Il prépare un message que votre messagerie
// ouvre » (app/confidentialite). A quiet browser frame holding the form, one line, and a mail window: nothing in
// between, no envelope, no seal. The line from the form to the message is the accent.
import { Dessin } from "./Dessin";
import { courbe, ligne, Planche, rect } from "./outils";
import type { DessinProps, PlanDessin } from "./types";

function plan(): PlanDessin {
  const p = new Planche();
  // 0 · the browser and the mail window
  p.t(rect(10, 30, 132, 98, 9) + ligne([10, 45], [142, 45]), "trait", 0);
  p.t(rect(156, 92, 94, 88, 9) + ligne([156, 107], [250, 107]), "trait", 0);
  // 1 · the form: two fields, the project's field and its button
  p.t(rect(22, 56, 84, 10, 4) + rect(22, 72, 84, 10, 4) + rect(22, 88, 104, 14, 4), "fin", 1);
  p.t(rect(22, 108, 40, 11, 5.5), "trait", 1);
  // 2 · the message: its two header lines and its body
  p.t(ligne([168, 118], [206, 118]) + ligne([168, 127], [222, 127]), "fin", 2);
  p.t(ligne([168, 141], [238, 141]) + ligne([168, 149], [232, 149]) + ligne([168, 157], [216, 157]), "guide", 2);
  // 3 · the one line: from the button straight to the message, nothing between
  p.t(courbe([[62, 113.5], [96, 113.5], [126, 122], [156, 134]]), "accent", 3, true);
  // 4 · names
  p.l(10, 20, "Votre navigateur", 4, "start", "bas");
  p.l(250, 192, "Votre messagerie", 4, "end", "haut");
  return {
    id: "cahier-confidentialite", w: 260, h: 208, petit: 0.8,
    label: "Le formulaire, dans votre navigateur, prépare un message que votre messagerie ouvre : rien ne passe par un serveur.",
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_CAHIER_CONFIDENTIALITE = plan();

export function CahierConfidentialite(props: DessinProps) {
  return <Dessin plan={PLAN_CAHIER_CONFIDENTIALITE} {...props} />;
}
