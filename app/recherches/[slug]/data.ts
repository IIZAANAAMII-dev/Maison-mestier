// The études as pages (owner: études · direction §4.14). Shared by the server shell (metadata) and the page.
import { path } from "../../../lib/maison";

/** The house order: « Étude 1 sur 3 » is Le portique; the last, L’empreinte, leads to the ateliers. */
export const ETUDE_ORDER = ["le-portique", "lentracte", "lempreinte"] as const;
export type EtudeSlug = (typeof ETUDE_ORDER)[number];

const KEY: Record<EtudeSlug, string> = { "le-portique": "portique", lentracte: "entracte", lempreinte: "empreinte" };

/** public/images/v4/<key><suffix>.<ext>: "" = 2560 × 1920 full frame, "-p" = 1170 × 1950 portrait master,
 * "-geste" = 1000 × 1250 detail, "-usage" = 1200 × 900 detail. */
export const etudeImage = (slug: string, suffix = "", ext: "webp" | "avif" = "webp") =>
  path(`/images/v4/${KEY[slug as EtudeSlug] ?? "portique"}${suffix}.${ext}`);

/** Details visible in the two existing image crops of each study. */
export const notes: Record<EtudeSlug, { gesture: string; use: string; action: string }> = {
  "le-portique": {
    gesture: "Sur le comptoir arrondi, les échantillons se détachent devant le panneau blanc.",
    use: "La silhouette donne l’échelle du passage entre la console et le comptoir.",
    action: "Parler de mon stand",
  },
  lentracte: {
    gesture: "La lumière dessine chaque nervure de la branche en relief sur la cloison de papier.",
    use: "Le siège rouge marque une halte entre l’arche éclairée et la paroi courbe.",
    action: "Préparer mon lancement",
  },
  lempreinte: {
    gesture: "Le M est du même ivoire que le papier. Son ombre en dessine les contours.",
    use: "La matrice en laiton porte le tracé du M qui apparaît sur le papier.",
    action: "Parler de mes imprimés",
  },
};

/** Titles and closing reading are grounded in the materials pictured here, not in completed client work. */
export const studyStories: Record<EtudeSlug, {
  folio: string; title: string; labels: [string, string, string]; cue: [string, string, string]; close: string;
}> = {
  "le-portique": {
    folio: "Coupe 01 / Architecture", title: "Construire un seuil",
    labels: ["Le pli devient un toit", "À hauteur de visiteur", "Une architecture à parcourir"],
    cue: ["Pli · couverture", "Allée · comptoir", "Maquette · vue d’ensemble"],
    close: "Revenir à la vue d’ensemble permet de lire ce que les détails ne disent pas seuls : la couverture donne une adresse au stand, mais c’est l’espace laissé libre sous le toit qui dessine l’accueil.",
  },
  lentracte: {
    folio: "Régie 02 / Scénographie", title: "Quand la salle s’ouvre",
    labels: ["La lumière avant les mots", "Le temps d’une halte", "Le lieu devient rendez-vous"],
    cue: ["Relief · lumière", "Arche · assise", "Seuil · scène"],
    close: "Le vert de la tenture, l’ivoire du décor et le rouge de l’assise n’arrivent pas au même moment dans le regard. La vue d’ensemble rend lisible cette progression : approcher, regarder, s’arrêter.",
  },
  lempreinte: {
    folio: "Épreuve 03 / Identité", title: "Du métal au papier",
    labels: ["Lire un signe en relief", "Le geste avant l’invitation", "L’outil et son empreinte"],
    cue: ["Grain · gaufrage", "Laiton · matrice", "Signe · épreuve finale"],
    close: "La matrice et la feuille portent le même M, sans se ressembler. L’une montre l’outil ; l’autre révèle le relief par l’ombre. C’est le passage entre les deux qui donne au signe son caractère.",
  },
};
