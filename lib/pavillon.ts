import { path } from "./maison";
import { offres } from "./offres";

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
// The four offers carry their public names everywhere (cahier Trello du 1er déc. 2026 : Salons, Digital, Lieux,
// Lancements, as in lib/offres.ts); their delivery lines follow the brief, without a promise it does not make.
const stands = plate("stands", "stands-salons", "Salons", "Stands sur mesure, de la 3D au montage", ["Stands", "de salon"], "Architecture d’exposition", "Discuter de mon stand", "Le portique d’accueil", "Stand en laque rouge et pierre, ouvert sur une allée de salon.");
stands.window = { webp: "/seuil/v4/dock-l.webp", avif: "/seuil/v4/dock-l.avif", width: 1600, height: 1066, alt: standAlt };
stands.windowMobile = { webp: "/seuil/v4/dock-m.webp", avif: "/seuil/v4/dock-m.avif", width: 1050, height: 700, alt: standAlt };

export const atelierPlate: Record<string, AtelierPlate> = {
  "stands-salons": stands,
  evenement: plate("evenements", "evenement", "Lancements", "Soirées, produits et relations presse", ["Soirées et", "événements"], "Scénographie", "Préparer un événement", "Le décor de réception", "Une tenture bordeaux descend au-dessus de la table dressée dans un lieu de réception."),
  ephemere: plate("ephemere", "ephemere", "Lieux", "Boutiques, showrooms, hôtels et pop-up", ["Boutiques", "éphémères"], "Espaces de vente", "Préparer un pop-up", "Le comptoir du pop-up", "Comptoir rouge d’une boutique temporaire et étagères de présentation en pierre claire."),
  identite: plate("identite", "identite", "Identité visuelle", "Logo, charte, papeterie et packaging", ["Identité", "de marque"], "Direction artistique", "Parler de mon identité", "Le jeu de papeterie", "Cartes de visite gaufrées sur un support en acier brossé, posées sur un carton rouge."),
  digital: plate("digital", "digital", "Digital", "Sites, applications, e-commerce et référencement", ["Sites web et", "applications"], "Design et développement", "Parler de mon site ou de mon app", "Une interface, deux formats", "Le prototype de site vitrine de la Maison, dans une fenêtre de navigateur et sur un téléphone."),
  visibilite: plate("visibilite", "visibilite", "Visibilité", "Référencement, campagnes et mesure", ["Référencement", "et visibilité"], "Acquisition", "Travailler ma visibilité", "L’intention derrière la recherche", "Carnet de recherche imprimé de l’atelier Visibilité, sur une reliure en toile rouge."),
  contenu: plate("contenu", "contenu", "Photo et film", "Prises de vue, interviews et montage", ["Photographie", "et film"], "Production de contenu", "Préparer une production", "La prise de vue", "Un photographe cadre une nature morte sur une table d’atelier."),
  intendance: plate("intendance", "intendance", "Intendance", "Dossiers exposants, logistique et coordination", ["L’intendance", "de projet"], "Coordination", "Parler de mon calendrier", "La feuille de route", "Feuille de route imprimée détaillant les phases de préparation, de production et de montage d’un projet."),
};

/** The home order (carousel, index, menu brief, SEO lists): the four ateliers in the brief's order (Salons → Digital →
 *  Lieux → Lancements; Salons stays first, the hero's stand lands in its card), then the four savoir-faire that support
 *  every project (cahier Trello du 1er déc. 2026 : marque et coordination forment le socle, pas des ateliers vendus seuls). */
export const atelierFamilies: { name: string; slugs: string[] }[] = [
  { name: "Les quatre ateliers", slugs: ["stands-salons", "digital", "ephemere", "evenement"] },
  { name: "En appui de chaque projet", slugs: ["identite", "contenu", "visibilite", "intendance"] },
];
/** What each savoir-faire supports (the same guides as the atelier pages, app/ateliers/[slug]/data.ts). */
export const atelierAppui: Record<string, string> = {
  identite: "la marque", contenu: "la marque", visibilite: "l’atelier Digital", intendance: "la coordination",
};
export const isOffre = (slug: string) => offres.some(o => o.slug === slug);
/** A card's caption or announcement: « Atelier 2 sur 4 » for an offer, « En appui de la marque » for a savoir-faire. */
export function atelierThread(slug: string) {
  const i = offres.findIndex(o => o.slug === slug);
  return i >= 0 ? `Atelier ${i + 1} sur ${offres.length}` : `En appui de ${atelierAppui[slug] ?? "chaque projet"}`;
}
/** The action of a card: an offer opens its atelier; a savoir-faire is explained inside a project. */
export const atelierAction = (slug: string) => isOffre(slug) ? "Ouvrir l’atelier" : "Voir ce savoir-faire";
