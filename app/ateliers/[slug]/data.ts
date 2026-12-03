// The atelier pages (owner: intérieurs · direction §4.13, §9.2.3, §9.7). Shared by the server shell (metadata)
// and the page. Nothing here invents a fact: every sentence comes from lib/ateliers.json or lib/pavillon.ts;
// the short deliverables and the FAQ questions are assembled from one sentence each (« nouveau », to validate).
// Pictures:
//   the window    atelierPlate[slug].window (the home’s window picture, 3:2; Stands de salon: the dock render)
//   <slug>-a / -b two art-directed details of the same picture (phones, in the flow of the steps)
//   stands-salons-{trait,jour,rouge}[-m]  the stand’s chapter views, composited from lookdev’s plates
//                 (v4/build/finesse-interieurs/tools/views.py), 1 600 / 1 050 px, 3:2
//   <slug>-cover / -cover-p  the v3 full-bleed covers: no longer shown, kept for the sitemap’s image entries
import { atelierPath, carnetAteliers, path } from "../../../lib/maison";
import { atelierFamilies, atelierPlate } from "../../../lib/pavillon";

const editions: Record<string, { label: string; h1: string; intro: string; argument: string; cta: string; image: string; alt: string; steps: [string, string][] }> = {
  "stands-salons": {
    label: "Salons", h1: "Stand de salon sur mesure", image: "salons", alt: "Mise en situation d’un stand de salon.",
    argument: "Avant de choisir un comptoir, on décide ce qu’un visiteur doit pouvoir voir, essayer et retenir.",
    intro: "On examine le salon, l’emplacement et les flux avec votre équipe. Le plan relie le produit, la démonstration et la place nécessaire pour parler au calme.",
    cta: "Dites-nous sur quel salon vous exposez, et quand.",
    steps: [["Implanter", "On place les entrées, les branchements et les démonstrations sur le plan coté."], ["Valider en 3D", "On vérifie ensemble les volumes, les lignes de vue et les matières avant fabrication."], ["Monter", "On coordonne le partenaire menuisier, le dossier exposant et le montage sur place."], ["Relancer", "On prépare la collecte avec la badgeuse de l’organisateur et la transmission des contacts à votre équipe commerciale."]]
  },
  digital: {
    label: "Digital", h1: "Création de sites, applications et référencement", image: "digital", alt: "Mise en situation du travail sur une interface numérique.",
    argument: "Votre client doit pouvoir passer de la découverte à la commande sans que votre équipe ressaisisse les mêmes données.",
    intro: "On suit une demande de bout en bout dans vos outils actuels. On distingue ce que le site doit expliquer, ce que la boutique doit vendre et ce que l’application doit permettre de faire.",
    cta: "Envoyez-nous l’URL de votre site.",
    steps: [["Observer le parcours", "On repère les étapes inutiles et les informations qui manquent au moment de choisir."], ["Essayer le prototype", "On teste les écrans avec un scénario concret : trouver une fiche, composer un panier ou suivre un dossier."], ["Relier les outils", "On définit avec vos équipes les échanges de commandes, de stocks et de données métier."], ["Préparer la recherche", "On structure les pages, les liens et les descriptions pour que moteurs et lecteurs comprennent votre offre."]]
  },
  ephemere: {
    label: "Lieux", h1: "Ouvrir ou rouvrir une boutique, un showroom, un hôtel", image: "lieux", alt: "Mise en situation d’un espace d’accueil.",
    argument: "Un lieu commence sur la façade et se joue dès le premier échange avec votre équipe.",
    intro: "Pour une ouverture, une réouverture ou un pop-up, on observe le quartier, les habitudes de la clientèle et les gestes du service avant de dessiner le parcours.",
    cta: "Dites-nous où vous voulez ouvrir, ou rouvrir, et quand.",
    steps: [["La façade", "On vérifie ce que le passant comprend depuis la rue et comment il trouve l’entrée."], ["L’accueil", "On prépare le premier contact, les repères et la circulation avec les personnes qui feront vivre le lieu."], ["Le service", "On déroule une visite réelle, du premier regard à l’essayage, à la démonstration ou à la remise des clés."], ["L’ouverture", "On coordonne les supports, l’équipe et le calendrier pour accueillir les premiers visiteurs."]]
  },
  evenement: {
    label: "Lancements", h1: "Lancements, soirées et relations presse", image: "lancements", alt: "Mise en situation de la préparation d’un lancement.",
    argument: "On construit la soirée autour de ce que les invités doivent découvrir et pouvoir raconter le lendemain.",
    intro: "On fixe l’objectif et la liste des invités avant de réserver le lieu. Le déroulé sert ensuite de document commun à l’accueil, à la régie et aux relations presse.",
    cta: "Donnez-nous la date et le nombre d’invités.",
    steps: [["Objectif", "On choisit le public, le format et la personne qui porte le message."], ["Arrivée", "On prévoit l’invitation, les accès, le vestiaire et l’accueil des journalistes."], ["Moment clé", "La régie cale montage, son, lumière et prises de parole sur le même conducteur."], ["Bilan", "On rassemble les présences, les demandes de suivi et les retombées disponibles."]]
  }
};

export type AtelierSlug = string;
type Size = [number, number];

const NNBSP = "\u202f";
/** French typography on the copy of ateliers.json: ’ for ', U+202F before ; : ! ? and inside « ». */
export function fr(text: string) {
  return text
    .replace(/'/g, "\u2019")
    .replace(/[ \u00a0\u202f]*([;:!?])/g, NNBSP + "$1")
    .replace(/«[ \u00a0\u202f]*/g, "«" + NNBSP)
    .replace(/[ \u00a0\u202f]*»/g, NNBSP + "»");
}

export const pic = (slug: string, suffix: string, ext: "webp" | "avif" = "webp") => path(`/interieurs/${slug}${suffix}.${ext}`);

/** The two details of the photographs (phones): a portrait (4:5) and a landscape (4:3). Decorative. */
export function details(slug: string): { a: Size; b: Size } {
  return { a: slug === "intendance" || slug === "visibilite" ? [520, 650] : [560, 700], b: [720, 540] };
}

/** One view of the window: its picture (3:2), its caption under the frame, and how it arrives. */
export type WindowView = {
  webp: string; avif: string; webpM: string; avifM: string; width: number; height: number;
  ambiance?: boolean;
  alt: string; caption: string;
  /** How this view replaces the previous one: from the top (a drawing, the evening) or from the floor (built). */
  wipe: "down" | "up";
  /** « Les points deviennent matière » (§9.17): reading forward, this view arrives as its survey and develops. */
  points?: boolean;
  /** The measured dimension lines (crop pixels of a 2 650 × 1 767 frame), drawn on the trait view only. */
  cotes?: { from: [number, number]; to: [number, number]; label: string; side: "above" | "below" | "left" | "right" }[];
};

const STAND_FRAME: Size = [2650, 1767];
export const standFrame = STAND_FRAME;
const standView = (name: string, alt: string, caption: string, wipe: "down" | "up", cotes?: WindowView["cotes"], points?: boolean): WindowView => ({
  webp: pic("stands-salons", "-" + name), avif: pic("stands-salons", "-" + name, "avif"),
  webpM: pic("stands-salons", "-" + name + "-m"), avifM: pic("stands-salons", "-" + name + "-m", "avif"),
  width: 1600, height: 1067, alt: fr(alt), caption, wipe, cotes, points,
});

/**
 * The window’s views, one per step (index = step). Every atelier opens on its plate picture. Stands de salon
 * follows its chapters with the same stand: the plan (trait, measured), built (jour), the evening (rouge), and
 * back to the photographed stand for « Prolonger le salon ».
 */
export function windowViews(slug: string, steps: number): WindowView[] {
  const plate = atelierPlate[slug];
  const base: WindowView = {
    webp: path(plate.window.webp), avif: path(plate.window.avif),
    webpM: path(plate.windowMobile.webp), avifM: path(plate.windowMobile.avif),
    width: plate.window.width, height: plate.window.height, alt: plate.window.alt, caption: plate.caption, wipe: "down",
  };
  const edition = editions[slug];
  if (edition) {
    const stem = path("/ambiances/maison-mestier-" + edition.image);
    Object.assign(base, { ambiance: true, webp: stem + ".webp", webpM: stem + "-768.webp", width: 1536, height: 1024,
      alt: edition.alt, caption: "Mise en situation · image générée" });
  }
  if (slug !== "stands-salons") return Array.from({ length: steps }, () => base);
  const trait = standView("trait", "Le stand de la Maison dessiné au trait, coté : un socle de 6,60 m et un portique de 3,14 m.", "Le plan coté", "down", [
    // lookdev’s measures (annotations-l.json), moved into the view’s crop by tools/views.py
    { from: [294.7, 1248.8], to: [1840.8, 1415.9], label: "6,60\u00a0m", side: "below" },
    { from: [513.7, 1197.0], to: [513.7, 429.5], label: "3,14\u00a0m", side: "left" },
  ]);
  // after the plan, the built stand: the drawing becomes matter (points → matière, the house’s reveal)
  const jour = standView("jour", "Le stand monté en studio de jour : le portique laqué, le comptoir d’accueil et le mur d’image.", "Le stand monté", "up", undefined, true);
  const rouge = standView("rouge", "Le même stand le soir, éclairé dans la salle rouge de la Maison.", "Le stand, le soir", "down");
  const back: WindowView = { ...base, wipe: "up" };
  return [base, trait, jour, rouge, back].slice(0, Math.max(steps, 1));
}

/** What the visitor receives, in plain words (§9.7). Each item comes from one sentence of ateliers.json (nouveau). */
const RECEIVE: Record<string, string[]> = {
  "stands-salons": [
    "Votre stand en 3D, avant toute fabrication",
    "Le dossier exposant, rempli pour vous",
    "Un chef de projet sur place, du montage à la fermeture",
    "Un rapport après le salon : rendez-vous obtenus, contacts, suites à donner",
  ],
  evenement: [
    "Un concept, un lieu et un déroulé minute par minute",
    "Un budget et un calendrier validés dès le départ",
    "Un bilan chiffré, la liste des contacts à relancer et une galerie privée",
  ],
  ephemere: [
    "Le lieu, le bail de courte durée et les autorisations",
    "Un espace à votre identité, monté en quelques jours",
    "Un bilan : fréquentation, ventes, contacts",
  ],
  intendance: [
    "Un interlocuteur unique pour tous les ateliers et tous les prestataires",
    "Un budget consolidé et un rétroplanning partagé",
    "Des décisions prises en comité et consignées par écrit",
  ],
  identite: [
    "Une plateforme de marque : ce que vous faites, pour qui, et pourquoi on vous choisit",
    "Une charte simple à appliquer, avec des fichiers prêts pour l’imprimeur, le web et le salon",
    "Des imprimés suivis jusqu’à la livraison",
  ],
  contenu: [
    "Des images produites pour vous, jamais tirées d’une banque d’images",
    "Les premières images dès le lendemain, puis un film complet",
    "Un calendrier éditorial, rédigé et publié pour vous",
  ],
  digital: [
    "Un prototype pensé autour du travail réel",
    "Une administration pour gérer vos textes, produits et réalisations",
    "Des parcours testés sur mobile, sur ordinateur et au clavier",
    "La mise en ligne et la prise en main",
  ],
  visibilite: [
    "Des pages écrites pour les recherches qui comptent dans votre métier",
    "Le suivi de vos mentions dans les réponses des IA",
    "Un rapport mensuel clair : demandes reçues, coût par contact, ventes",
  ],
};

/** « Questions fréquentes » (§9.7, pages §4.5): the question is nouveau, the answer a sentence of ateliers.json. */
const FAQ: Record<string, { q: string; a: string }[]> = {
  "stands-salons": [
    { q: "Qu’est-ce que le dossier exposant ?", a: "C’est le dossier que demande l’organisateur du salon : formulaires, emplacement, règlement technique et délais. Nous remplissons le dossier exposant et respectons le règlement technique de l’organisateur." },
    { q: "Peut-on voir le stand avant sa fabrication ?", a: "Vous voyez votre stand en 3D avant toute fabrication. Sur mesure ou modulaire, il est pensé pour vos usages : attirer depuis l’allée, accueillir, faire une démonstration, recevoir un client à l’écart." },
    { q: "Qui s’occupe du montage ?", a: "Fabrication, transport, montage et démontage sont suivis par la Maison. Un chef de projet est présent sur place, du montage à la fermeture." },
    { q: "Travaillez-vous hors de France ?", a: "Conception, fabrication et montage de stands sur mesure, en France et à l’étranger." },
  ],
  evenement: [
    { q: "Le budget peut-il changer en cours de route ?", a: "Vous validez un budget et un calendrier dès le départ, sans surprise en cours de route." },
    { q: "Qui est sur place le jour J ?", a: "Lumière, son, traiteur, accueil, sécurité : un chef de projet coordonne tous les prestataires et reste sur place jusqu’au départ du dernier invité." },
    { q: "Que recevons-nous après l’événement ?", a: "Vous recevez un bilan chiffré, la liste des contacts à relancer et une galerie privée. Les images et les films alimentent ensuite votre site et vos réseaux." },
  ],
  ephemere: [
    { q: "Quels lieux cherchez-vous ?", a: "Boutique en rue, corner en grand magasin, hôtel ou galerie." },
    { q: "Que devient le lieu après ?", a: "Le lieu est démonté et rendu en l’état. Vous recevez un bilan : fréquentation, ventes, contacts." },
  ],
  intendance: [
    { q: "Qui suit nos projets ?", a: "Chez Maison Mestier, la même personne suit l’ensemble, et elle est sur place à chaque montage." },
    { q: "Peut-on travailler avec vous toute l’année ?", a: "Une résidence : la Maison vous accompagne toute l’année." },
  ],
  identite: [
    { q: "Qui dessine l’identité ?", a: "Chez nous, elle est dessinée en interne, par notre directrice artistique, formée au design à KEDGE puis à Milan." },
    { q: "Recevons-nous des fichiers prêts à l’emploi ?", a: "Vous recevez une charte simple à appliquer, avec des fichiers prêts pour l’imprimeur, le web et le salon." },
  ],
  contenu: [
    { q: "Utilisez-vous des banques d’images ?", a: "Des images produites pour vous, jamais tirées d’une banque d’images." },
    { q: "Quand recevons-nous les images d’un salon ?", a: "Vous recevez des premières images dès le lendemain pour vos réseaux, puis un film complet." },
  ],
  digital: [
    { q: "Pourrons-nous modifier le site nous-mêmes ?", a: "Vous gérez vos textes, produits et réalisations depuis l’administration." },
    { q: "Le site peut-il se relier à nos outils ?", a: "Côté gestion, nous relions le site ou l’application à votre CRM, à votre logiciel de gestion ou à vos outils internes selon les interfaces disponibles." },
  ],
  visibilite: [
    { q: "Comment mesurez-vous les résultats ?", a: "Un rapport mensuel clair : demandes reçues, coût par contact, ventes. Les données sont reliées à votre CRM." },
    { q: "Que veut dire « être cité par les IA » ?", a: "ChatGPT, Perplexity, Gemini et les réponses IA de Google s’appuient sur des sources. Nous travaillons vos contenus et votre présence sur d’autres sites pour que votre nom en fasse partie, et nous suivons ces mentions." },
  ],
};

/**
 * The caption under the window while it shows the atelier’s drawing (« Le trait de l’atelier », §9.11, placement
 * I1): what the drawing is, in plain words, in the style of the stand’s « Le plan coté » (nouveau, to validate).
 */
const TRAIT_CAPTION: Record<string, string> = {
  "stands-salons": "Le stand dans son hall",
  evenement: "Le plan de la soirée",
  ephemere: "La boutique, côté rue",
  intendance: "Le parcours du stand",
  identite: "Le monogramme et sa grille",
  contenu: "Le storyboard",
  digital: "Le site et l’application",
  visibilite: "La recherche et les réseaux",
};
export const traitCaption = (slug: string) => TRAIT_CAPTION[slug] ?? "";

/** The one action’s label (§9.7: « Parler de mon projet de stand »; the others say their own project). */
const ACTION: Record<string, string> = {
  "stands-salons": "Parler de mon projet de stand",
};

/**
 * « La salle rouge de l’atelier » (§9.17: an interior page may open one chapter on the Maison’s red lacquer, never
 * more than one red ground per page). The action is that chapter: on the home the project starts in the red room
 * (« Votre projet »), in the brief dialog it is sent from the lacquer, and on an atelier page the same invitation
 * sits on the same ground. Remove a slug here and its action returns to porcelain, with the red pill.
 */
const LAQUE = new Set(["stands-salons", "evenement", "ephemere", "intendance", "identite", "contenu", "digital", "visibilite"]);

export type AtelierView = {
  slug: string;
  /** The home index name (« Stands de salon »). */
  name: string;
  h1: string;
  delivery: string;
  family: string;
  headline: string;
  intro: string;
  cta: string;
  action: string;
  steps: { title: string; body: string }[];
  receive: string[];
  faq: { q: string; a: string }[];
  related: { slug: string; name: string; href: string }[];
  alt: string;
  /** The action sits in the atelier’s red room (a lacquer panel) rather than on porcelain. */
  laque: boolean;
};

export function atelierView(slug: string): AtelierView | null {
  const item = carnetAteliers.find(a => a.slug === slug);
  const plate = atelierPlate[slug];
  if (!item || !plate) return null;
  const related = item.related
    .map(name => carnetAteliers.find(a => a.name === name))
    .filter((a): a is (typeof carnetAteliers)[number] => Boolean(a) && a!.slug !== slug)
    .map(a => ({ slug: a.slug, name: atelierPlate[a.slug]?.name ?? a.name, href: atelierPath(a.slug) }));
  const edition = editions[slug];
  return {
    slug,
    name: edition?.label ?? plate.name,
    h1: edition?.h1 ?? plate.name,
    delivery: plate.delivery,
    family: atelierFamilies.find(f => f.slugs.includes(slug))?.name ?? "",
    headline: edition?.argument ?? fr(item.headline),
    intro: edition?.intro ?? fr(item.intro),
    cta: edition?.cta ?? fr(item.cta),
    action: edition ? "Votre projet" : ACTION[slug] ?? plate.action,
    steps: edition?.steps.map(([title, body]) => ({ title, body })) ?? item.chapters.map(c => ({ title: fr(c.title), body: fr(c.body) })),
    receive: (RECEIVE[slug] ?? []).map(fr),
    faq: (FAQ[slug] ?? []).map(({ q, a }) => ({ q: fr(q), a: fr(a) })),
    related,
    alt: plate.window.alt,
    laque: LAQUE.has(slug),
  };
}

/** The house order (§9.3 P0: the home index, by family), the last leading back to Stands de salon. */
export const atelierOrder = atelierFamilies.flatMap(f => f.slugs);
export function nextOf(slug: string) {
  const i = atelierOrder.indexOf(slug);
  return atelierOrder[(i + 1) % atelierOrder.length];
}
