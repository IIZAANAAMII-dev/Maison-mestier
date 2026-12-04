import { path } from "./maison";

export const studyPath = (slug: string) => path("/recherches/" + slug + "/");
const configuredEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim();
export const studioEmail = configuredEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuredEmail) ? configuredEmail : "discutons@maisonmestier.fr";

export const mainLinks = [
  { title: "La conception", hash: "maison" },
  { title: "La fabrication", hash: "montage" },
  { title: "Les études", hash: "etudes" },
  { title: "Nos ateliers", hash: "ateliers" },
];

export const plates = [
  { name: "Le portique", slug: "le-portique", category: "Architecture de stand", file: "atelier", material: "Papier, laiton et pierre" },
  { name: "L’empreinte", slug: "lempreinte", category: "Identité imprimée", file: "empreinte", material: "Papier gaufré et laiton" },
  { name: "L’entracte", slug: "lentracte", category: "Scénographie", file: "entracte", material: "Tenture, papier et lumière" },
];

type AtelierPicture = { webp: string; avif: string; width: number; height: number; alt: string };
type AtelierPlate = {
  alt: string;
  caption: string;
  title: [string, string];
  family: string;
  action: string;
  /** The home index name and delivery line (« Huit ateliers », direction §4.3, §8 A-4). */
  name: string;
  delivery: string;
  /** The view of the ateliers window: 3:2, graded (public/metiers/v4/), AVIF + WebP. For Stands de salon,
   * the dock render of the stand film (public/seuil/v4/dock-l), so the « replier » hand-off is pixel-identical.
   * The atelier page cover uses the same picture (direction §4.13). */
  window: AtelierPicture;
  /** Phones: the first card of the list for Stands de salon (dock-m), else the window picture. */
  windowMobile: AtelierPicture;
  /** The 64 px rounded thumbnail of a row on phones (192² for DPR 3). */
  thumb: { webp: string; avif: string };
};

function plate(art: string, slug: string, name: string, delivery: string, title: [string, string], family: string, action: string, caption: string, alt: string): AtelierPlate {
  const v4 = "/metiers/v4/" + art;
  const native = art === "intendance" || art === "visibilite" ? [1080, 720] : [1280, 853];
  const window = { webp: v4 + ".webp", avif: v4 + ".avif", width: native[0], height: native[1], alt };
  const thumb = slug === "stands-salons"
    ? { webp: "/metiers/v4/stands-salons-thumb.webp", avif: "/metiers/v4/stands-salons-thumb.avif" }
    : { webp: v4 + "-thumb.webp", avif: v4 + "-thumb.avif" };
  return { title, family, action, caption, alt, name, delivery, window, windowMobile: window, thumb };
}

const standAlt = "Le stand de la Maison : un portique en laque rouge, un comptoir d’accueil et un mur d’image sur une estrade ivoire.";
const stands = plate("stands", "stands-salons", "Stands de salon", "Plans 3D, fabrication et montage", ["Stands", "de salon"], "Architecture d’exposition", "Discuter de mon stand", "Le portique d’accueil", "Stand en laque rouge et pierre, ouvert sur une allée de salon.");
stands.window = { webp: "/seuil/v4/dock-l.webp", avif: "/seuil/v4/dock-l.avif", width: 1600, height: 1066, alt: standAlt };
stands.windowMobile = { webp: "/seuil/v4/dock-m.webp", avif: "/seuil/v4/dock-m.avif", width: 1050, height: 700, alt: standAlt };

export const atelierPlate: Record<string, AtelierPlate> = {
  "stands-salons": stands,
  evenement: plate("evenements", "evenement", "Événements", "Lancements, soirées et conventions", ["Soirées et", "événements"], "Scénographie", "Préparer un événement", "Le décor de réception", "Une tenture bordeaux descend au-dessus de la table dressée dans un lieu de réception."),
  ephemere: plate("ephemere", "ephemere", "Espaces éphémères", "Pop-up stores, corners et showrooms", ["Boutiques", "éphémères"], "Espaces de vente", "Préparer un pop-up", "Le comptoir du pop-up", "Comptoir rouge d’une boutique temporaire et étagères de présentation en pierre claire."),
  identite: plate("identite", "identite", "Identité visuelle", "Logo, charte, papeterie et packaging", ["Identité", "de marque"], "Direction artistique", "Parler de mon identité", "Le jeu de papeterie", "Cartes de visite gaufrées sur un support en acier brossé, posées sur un carton rouge."),
  digital: plate("digital", "digital", "Sites et applications", "Sites vitrines, boutiques et outils métier", ["Sites web et", "applications"], "Design et développement", "Parler de mon site ou de mon app", "Une interface, deux formats", "Le prototype de site vitrine de la Maison, dans une fenêtre de navigateur et sur un téléphone."),
  visibilite: plate("visibilite", "visibilite", "Visibilité", "Référencement, campagnes et mesure", ["Référencement", "et visibilité"], "Acquisition", "Travailler ma visibilité", "L’intention derrière la recherche", "Carnet de recherche imprimé de l’atelier Visibilité, sur une reliure en toile rouge."),
  contenu: plate("contenu", "contenu", "Photo et film", "Prises de vue, interviews et montage", ["Photographie", "et film"], "Production de contenu", "Préparer une production", "La prise de vue", "Un photographe cadre une nature morte sur une table d’atelier."),
  intendance: plate("intendance", "intendance", "Intendance", "Dossiers exposants, logistique et coordination", ["L’intendance", "de projet"], "Coordination", "Parler de mon calendrier", "La feuille de route", "Feuille de route imprimée détaillant les phases de préparation, de production et de montage d’un projet."),
};

/** « Huit ateliers » in their three families (direction §4.3, §8 A-3). Not a sequence: no numbers. */
export const atelierFamilies: { name: string; slugs: string[] }[] = [
  // « Le terrain » (cahier Trello du 1er déc. 2026 : stands, lancements, lieux). L’ancien nom « Les lieux » se
  // confondait avec l’atelier Lieux sur les couvertures Salons et Lancements.
  { name: "Le terrain", slugs: ["stands-salons", "evenement", "ephemere", "intendance"] },
  { name: "L’image", slugs: ["identite", "contenu"] },
  { name: "Le numérique", slugs: ["digital", "visibilite"] },
];
