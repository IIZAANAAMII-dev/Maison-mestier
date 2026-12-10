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
 * « Expertises, en détail » (Anne-Laure, 9 déc. 2026; the developer, 10 déc.: « l’explication en détails »): the
 * services in plain search words, each explained for someone who does not know the trade, with a drawn scene and
 * what it covers in practice (components/pavillon/Expertises.tsx, the night room under the cover).
 * Indexable text that says what the atelier does. Every tag, sentence and point restates what the site already
 * writes (ateliers.json: Digital’s chapters, and Visibilité’s for SEO, GEO and ads, which the four-offer brief
 * folds into Digital; the prototypes’ lists in DigitalShowcase): nothing is promised that the pages do not
 * already say, no ranking, no figure. `href` leads to the page that explains it in full.
 */
export type Expertise = { label: string; title: string; text: string; points: string[]; art: string; href?: string; hrefLabel?: string };
const TAGS: Record<string, Expertise[]> = {
  digital: [
    { art: "vitrine", label: "Sites vitrines", title: "Votre offre, claire en quelques secondes",
      text: "Quelques pages qui disent ce que vous faites, pour qui, et comment vous joindre. Vous changez vous-même vos textes et vos réalisations.",
      points: ["Site et direction artistique sur mesure", "Gestion des contenus", "Formulaires et connexion CRM"] },
    { art: "boutique", label: "E-commerce", title: "Une boutique ouverte jour et nuit",
      text: "Un catalogue, un panier, le paiement. Vos clients commandent ou demandent un devis quand ils veulent ; vous gérez vos produits depuis l’administration.",
      points: ["Catalogue, variantes et stock", "Panier et paiement en ligne", "Gestion des commandes et des livraisons"] },
    { art: "app", label: "Applications web et mobiles", title: "Un outil taillé pour votre façon de travailler",
      text: "Suivre des commandes, partager des documents, coordonner un événement. On construit d’abord un prototype autour de votre travail réel, puis l’application.",
      points: ["Un prototype autour de votre travail réel", "Application web ou mobile", "Tableaux de bord et intégrations métier"] },
    { art: "extranet", label: "Espaces clients et extranets", title: "Un espace privé pour chaque client",
      text: "Chacun se connecte et retrouve ses documents, ses commandes, son suivi. Les droits d’accès décident de qui voit quoi.",
      points: ["Comptes et droits d’accès", "Documents, commandes et suivi", "Tableaux de bord"] },
    { art: "crm", label: "Intégration CRM et logiciels métier", title: "Votre site parle à vos outils",
      text: "Une demande arrive dans votre CRM, une commande dans votre logiciel de gestion, selon les interfaces disponibles. Moins de ressaisie à la main.",
      points: ["Les demandes du site dans votre CRM", "Les commandes dans votre logiciel de gestion", "Vos outils internes, selon les interfaces"] },
    { art: "trois-d", label: "Configurateurs et modèles 3D", title: "Faire tourner le produit avant de l’acheter",
      text: "Vos clients font pivoter une machine, choisissent une finition ou visitent un showroom, depuis leur écran.",
      points: ["Faire tourner une machine", "Configurer un produit, choisir une finition", "Faire visiter un showroom"] },
    { art: "seo", label: "Référencement naturel (SEO)", title: "Être trouvé par ceux qui cherchent déjà",
      text: "On corrige ce qui freine votre site, on choisit les recherches qui comptent dans votre métier et on écrit les pages qui y répondent.",
      points: ["Ce qui freine votre site, corrigé", "Les recherches qui comptent dans votre métier", "Dans votre région comme à l’international"],
      href: "visibilite", hrefLabel: "L’atelier Visibilité" },
    { art: "geo", label: "Visibilité dans les IA (GEO)", title: "Que les IA citent votre nom",
      text: "ChatGPT, Perplexity ou Gemini répondent en s’appuyant sur des sources. On travaille vos contenus pour que votre nom en fasse partie, et on suit ces mentions.",
      points: ["Vos contenus retravaillés", "Votre présence sur d’autres sites", "Le suivi des mentions"],
      href: "visibilite", hrefLabel: "L’atelier Visibilité" },
    { art: "ads", label: "Google Ads et LinkedIn Ads", title: "Des annonces qui visent juste",
      text: "Google Ads pour ceux qui cherchent, LinkedIn Ads pour les décideurs des entreprises visées. Un rapport mensuel clair : demandes reçues, coût par contact.",
      points: ["Google Ads pour ceux qui cherchent", "LinkedIn Ads pour les décideurs visés", "Avant un salon, des campagnes vers les visiteurs attendus"],
      href: "visibilite", hrefLabel: "L’atelier Visibilité" },
    { art: "suivi", label: "Maintenance et évolutions", title: "Un site qui reste en forme",
      text: "On teste sur mobile, ordinateur et au clavier, on met en ligne et on vous le confie. Maintenance et évolutions peuvent être prévues ensuite.",
      points: ["Tests sur mobile, ordinateur et clavier", "Temps de chargement vérifiés", "Mise en ligne et prise en main"] },
  ],
};

/**
 * « Réassurances » (Anne-Laure, 9 déc. 2026: « des petits macarons de crédibilité », « des réassurances », en attendant
 * de pouvoir montrer deux ou trois projets). Two bands under the prototypes, before the action:
 *   claims  what a client can expect, one plain sentence each. Every one restates a sentence the site already says
 *           (ateliers.json: Digital’s chapters, Visibilité’s deliverables; the intendance FAQ; the cookie note):
 *           nothing new is promised, nothing is borrowed from a third party, no figure, no client, no review.
 *   tools   the tools the atelier works with. « Next.js, React, TypeScript, GSAP, Three.js » are this very site
 *           (package.json). « WordPress », « Shopify » and « No code »: the developer confirms mastering them
 *           (10 déc. 2026: « je maîtrise tous les outils, le no code… »). Delete a line here and it leaves the band.
 * A partner’s badge is NOT in these lists: see `partnerBadges`.
 */
export type Assurance = { label: string; text: string };
export type Tool = { label: string; note: string; accent?: boolean };
export type AssuranceBand = {
  title: string; claims: Assurance[]; toolsTitle: string; toolsLead: string; tools: Tool[];
  /** The few claims shown at once on the cover, under the action (labels of `claims`: a label that is not one is dropped). */
  badges: string[];
};

const BANDS: Record<string, AssuranceBand> = {
  digital: {
    title: "Ce que vous pouvez attendre",
    claims: [
      { label: "Un seul interlocuteur", text: "Du premier échange au dernier détail." },
      { label: "Design et code, même équipe", text: "Direction artistique et développement travaillent ensemble." },
      { label: "Un prototype avant de coder", text: "On le prépare autour de votre travail réel." },
      { label: "Vous gardez la main", text: "Textes, produits, réalisations : tout se modifie depuis l’administration." },
      { label: "Testé avant la mise en ligne", text: "Mobile, ordinateur, clavier et temps de chargement." },
      { label: "Relié à vos outils", text: "CRM, logiciel de gestion, selon les interfaces disponibles." },
      { label: "Écrit pour être trouvé", text: "Des pages pensées pour les recherches qui comptent dans votre métier." },
      { label: "Un rapport chaque mois", text: "Pour la visibilité : demandes reçues, coût par contact, ventes." },
      { label: "Mise en ligne accompagnée", text: "On prépare la mise en ligne et la prise en main." },
      { label: "Un site qui évolue", text: "Maintenance et évolutions peuvent être prévues ensuite." },
      { label: "Aucun cookie de suivi", text: "Ce site n’en dépose aucun." },
    ],
    toolsTitle: "Avec vos outils",
    toolsLead: "Du no code au sur mesure, on construit avec ce que vous utilisez déjà, ou on vous conseille le bon. Ce site, par exemple, est fait avec Next.js, React, TypeScript, GSAP et Three.js.",
    // `note`: what the tool is for, said plainly (a category, not a claim)
    tools: [
      { label: "WordPress", note: "Gestion de contenu" }, { label: "Shopify", note: "Boutique en ligne" },
      { label: "No code", note: "Sans développement" }, { label: "Next.js", note: "Sites et applications" }, { label: "React", note: "Interfaces" },
      { label: "TypeScript", note: "Langage" }, { label: "GSAP", note: "Animations" }, { label: "Three.js", note: "3D" },
      { label: "Sur mesure", note: "Développé pour vous" }, { label: "Et le vôtre", note: "Ce que vous utilisez déjà", accent: true },
    ],
    // two columns on the cover: the short labels on the left (they hold on one line from 1 280 px)
    badges: ["Un seul interlocuteur", "Un prototype avant de coder", "Vous gardez la main", "Testé avant la mise en ligne"],
  },
};

/**
 * Official partner badges (Shopify Partner, Google Partner…). EMPTY ON PURPOSE.
 * A badge goes here only when ALL of these are true: the partner account exists and the partner has confirmed the
 * status; the official asset (downloaded from the partner’s own resources) is in public/partenaires/; it is shown
 * exactly as supplied (no recolour, crop, border, shadow or animation) and never worded as the partner’s endorsement.
 * Shopify’s own rules say the same (help.shopify.com/partners/partner-program/shopify-branding). Never draw a lookalike.
 *   { name: "Shopify Partner", src: "/partenaires/shopify-partner.svg", width: 160, height: 48, href: "<the link the partner gives>" }
 */
export type PartnerBadge = { name: string; src: string; width: number; height: number; href?: string };
export const partnerBadges: PartnerBadge[] = [];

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
  delivery: string;
  family: string;
  headline: string;
  intro: string;
  cta: string;
  action: string;
  steps: { title: string; body: string }[];
  receive: string[];
  /** « Expertises, en clair »: the services as search words, each explained (tags under the intro). */
  tags: Expertise[];
  /** The reassurance band and the tools band (Digital only for now), null elsewhere. */
  band: AssuranceBand | null;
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
  return {
    slug,
    name: plate.name,
    delivery: plate.delivery,
    family: atelierFamilies.find(f => f.slugs.includes(slug))?.name ?? "",
    headline: fr(item.headline),
    intro: fr(item.intro),
    cta: fr(item.cta),
    action: ACTION[slug] ?? plate.action,
    steps: item.chapters.map(c => ({ title: fr(c.title), body: fr(c.body) })),
    receive: (RECEIVE[slug] ?? []).map(fr),
    tags: (TAGS[slug] ?? []).map(t => ({ ...t, label: fr(t.label), title: fr(t.title), text: fr(t.text), points: t.points.map(fr), href: t.href && atelierPath(t.href) })),
    band: BANDS[slug] ? {
      title: fr(BANDS[slug].title), toolsTitle: fr(BANDS[slug].toolsTitle), toolsLead: fr(BANDS[slug].toolsLead),
      claims: BANDS[slug].claims.map(c => ({ ...c, label: fr(c.label), text: fr(c.text) })),
      tools: BANDS[slug].tools.map(t => ({ ...t, label: fr(t.label), note: fr(t.note) })),
      badges: BANDS[slug].badges.filter(b => BANDS[slug].claims.some(c => c.label === b)).map(fr),
    } : null,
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
