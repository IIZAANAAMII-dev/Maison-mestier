/**
 * The four pages beside the ateliers (Trello « Pages sources · Plan du site · Navigation », 1er décembre 2026): the
 * Marque (the common ground of every project, not a fifth atelier), the two univers and the method. Their copy, word
 * for word from their cards, lives in app/[repere]/dossiers.tsx. Here:
 *   label  the page’s name in the menu and the crumbs (the card’s menu entry);
 *   title  the page’s H1, exactly as in the card’s « Pour le développeur » box;
 *   intro  its one line under the menu’s window (lib/motion/destinations.ts), from the cards (Accueil, the atelier
 *          index, the method), never written for the menu.
 */
export const reperes = [
  { slug: "marque", label: "Dans chaque projet : votre marque", title: "Identité de marque, packaging, photo et vidéo",
    intro: "Identité, images, réputation." },
  { slug: "industrie-sante-hardware-software", label: "Industrie, santé, hardware et software", title: "Industrie, santé, hardware et software",
    intro: "Vous développez un logiciel ou fabriquez du matériel ?" },
  { slug: "luxe-mode-art-de-vivre", label: "Luxe, mode et art de vivre", title: "Luxe, mode et art de vivre",
    intro: "Vous lancez une collection ou ouvrez une adresse ?" },
  { slug: "comment-nous-travaillons", label: "Comment nous travaillons", title: "Comment nous travaillons",
    intro: "On travaille comme une extension de vos équipes." },
] as const;

/** The page’s name in its crumbs, visible and JSON-LD alike: short, as the menu says it. */
export const crumbOf = (repere: (typeof reperes)[number]) => repere.slug === "marque" ? "Votre marque" : repere.label;
