// The atelier pages (owner: intérieurs · direction §4.13, §9.2.3, §9.7). Shared by the server shell (metadata)
// and the page. The four offers follow docs/atelier/BRIEF-TRELLO-SITE-2026-12-01.md.
// The other four pages explain how a savoir-faire fits into one of those projects.
// Pictures:
//   the window    atelierPlate[slug].window (the home’s window picture, 3:2; Stands de salon: the dock render)
//   <slug>-a / -b two art-directed details of the same picture (phones, in the flow of the steps)
//   stands-salons-{trait,jour,rouge}[-m]  the stand’s chapter views, composited from lookdev’s plates
//                 (v4/build/finesse-interieurs/tools/views.py), 1 600 / 1 050 px, 3:2
//   <slug>-cover / -cover-p  the v3 full-bleed covers: no longer shown, kept for the sitemap’s image entries
import { atelierPath, carnetAteliers, path } from "../../../lib/maison";
import { atelierFamilies, atelierPlate } from "../../../lib/pavillon";

const offerOrder = ["stands-salons", "digital", "ephemere", "evenement"] as const;
type OfferSlug = (typeof offerOrder)[number];
const marque = { name: "Votre marque", route: "/marque/", rubric: "La marque dans chaque projet" };
const digital = { name: "L’atelier Digital", route: "/ateliers/digital/", rubric: "Dans l’atelier Digital" };
const methode = { name: "Notre méthode", route: "/comment-nous-travaillons/", rubric: "La coordination du projet" };
type SavoirFaire = { guide: typeof marque; suivant: OfferSlug; invitation: string };
const savoirFaire: Partial<Record<string, SavoirFaire>> = {
  identite: { guide: marque, suivant: "stands-salons", invitation: "Sur quel support votre marque doit-elle être reconnue ?" },
  contenu: { guide: marque, suivant: "evenement", invitation: "Quel geste ou quel rendez-vous voulez-vous montrer ?" },
  visibilite: { guide: digital, suivant: "digital", invitation: "Envoyez-nous une page et la question à laquelle elle doit répondre." },
  intendance: { guide: methode, suivant: "stands-salons", invitation: "Quelles décisions faut-il prendre avant votre prochaine échéance ?" },
};
export function contexteMetier(slug: string) { return savoirFaire[slug]; }

/**
 * « Sur le terrain » : une histoire vraie du dossier Trello (cahier du 1er décembre 2026), racontée sans citation,
 * sans photo, sans logo ni nom de client, et attribuée comme le dossier l'attribue (jamais durcie en « réalisation
 * de la Maison » quand le dossier ne le dit pas). Les autres offres n'en ont pas tant qu'aucun récit n'est validé.
 */
export type Recit = { lieu: string; titre: string; texte: string; lecon: string; credit: string };
type Edition = {
  label: string; h1: string; intro: string; argument: string; cta: string; image: string; alt: string;
  steps: [string, string][];
  related: (OfferSlug | "marque")[];
  recit?: Recit;
};
const isOffer = (slug: string): slug is OfferSlug => offerOrder.some(offer => offer === slug);

const editions: Record<OfferSlug, Edition> = {
  "stands-salons": {
    label: "Salons", h1: "Stand de salon sur mesure", image: "salons", alt: "Mise en situation d’un stand de salon.",
    argument: "Depuis l’allée, quel produit donne envie de s’arrêter ? Sur le stand, où peut-on l’essayer et en parler au calme ?",
    intro: "On choisit le salon et l’emplacement en fonction des visiteurs que vous voulez rencontrer. Avec vos équipes, on trace le parcours entre l’allée, la démonstration et la table de rendez-vous.",
    cta: "Dites-nous sur quel salon vous exposez, et quand.",
    steps: [
      ["Implanter", "Sur le plan coté, on place le produit à montrer, l’espace pour le manipuler et les branchements. On garde un passage libre autour de la démonstration."],
      ["Valider en 3D", "Vous voyez le stand à hauteur de visiteur. On vérifie la lecture de l’enseigne depuis l’allée et on choisit les matières avec le partenaire menuisier."],
      ["Monter", "On prépare le dossier exposant et on cale la livraison et le montage sur les créneaux de l’organisateur. Sur place, on vérifie les accès et la démonstration avec votre équipe."],
      ["Préparer la relance", "Si l’organisateur fournit une badgeuse, on prépare la collecte. Votre équipe commerciale décide qui reprend chaque contact et quelle suite donner au rendez-vous."],
    ],
    related: ["digital", "evenement", "marque"],
    recit: {
      lieu: "Euronaval",
      titre: "Une console de stand, redimensionnée sur place en deux heures.",
      texte: "Sur le salon, une console du stand a dû changer de dimensions. Elle a été reprise sur place, en deux heures.",
      lecon: "Un stand se dessine sur plan, puis se règle dans le hall : c’est pour cela qu’on vérifie sur place les accès et la démonstration avec votre équipe.",
      credit: "Intervention menée par Nexora.",
    },
  },
  digital: {
    label: "Digital", h1: "Création de sites, applications et référencement", image: "digital", alt: "Mise en situation du travail sur une interface numérique.",
    argument: "Demander un devis, commander une pièce ou retrouver un dossier : l’écran change avec le geste à accomplir.",
    intro: "On suit l’une de ces demandes avec la personne qui la traite. On repère l’information qui manque au client et celle que votre équipe doit encore recopier. C’est à cet endroit que commence le prototype.",
    cta: "Envoyez-nous l’URL de votre site.",
    steps: [
      ["Suivre une demande", "On regarde comment un visiteur trouve le bon produit et comment sa demande arrive chez vous. Pour un espace client, on part plutôt d’une tâche et des personnes autorisées à l’effectuer."],
      ["Essayer le prototype", "Dans le site vitrine, on passe d’une fiche à la demande de devis. Dans la boutique, on choisit une variante avant de commander. Dans l’application, on retrouve un dossier et son état."],
      ["Relier vos outils", "Pour une boutique, on identifie le logiciel qui tient le stock et celui qui reçoit la commande. On vérifie les échanges possibles avant de définir l’intégration."],
      ["Rendre l’offre trouvable", "Sur les pages publiques, on répond aux questions que les acheteurs posent dans leurs mots. On relie les fiches et les explications utiles, jusqu’à la demande de contact."],
    ],
    related: ["stands-salons", "marque", "ephemere"],
    recit: {
      lieu: "Une boutique en ligne",
      titre: "Une boutique sur mesure, reliée au logiciel de stock du client.",
      texte: "Le stock vivait dans le logiciel du client, pour lequel aucun connecteur n’existait. La boutique a été construite sur mesure, puis reliée à ce logiciel.",
      lecon: "C’est pour cela qu’on commence par vos outils : ce qu’ils savent transmettre décide de l’intégration.",
      credit: "Le client n’est pas nommé.",
    },
  },
  ephemere: {
    label: "Lieux", h1: "Ouvrir ou rouvrir une boutique, un showroom, un hôtel", image: "lieux", alt: "Mise en situation d’un espace d’accueil.",
    argument: "Passer de la rue à une cabine d’essayage, à une démonstration ou à la remise des clés : le lieu se dessine à partir du service.",
    intro: "Pour une ouverture, on observe le quartier et la clientèle attendue. Pour une réouverture, on demande aussi à l’équipe ce que les habitués viennent retrouver. Ces usages guident le dessin de la façade, de l’accueil et du parcours à l’intérieur.",
    cta: "Dites-nous où vous voulez ouvrir, ou rouvrir, et quand.",
    steps: [
      ["La façade", "On part du trottoir. Que peut-on reconnaître depuis la rue ? Où voit-on l’entrée ? L’enseigne et la vitrine donnent ces premiers repères."],
      ["L’accueil", "On place le premier point de contact avec l’équipe. Le visiteur doit pouvoir poser une question, attendre ou poursuivre seul sa découverte."],
      ["Le service", "On parcourt les lieux avec la personne qui accueille. Où prépare-t-elle une commande, fait-elle essayer un produit ou remet-elle une clé ? On vérifie les allers-retours que cela lui demande."],
      ["L’ouverture", "On prépare les supports, le calendrier et la prise en main par l’équipe. Pour un pop-up, le démontage et la restitution entrent aussi dans ce calendrier."],
    ],
    related: ["digital", "marque", "evenement"],
  },
  evenement: {
    label: "Lancements", h1: "Lancements, soirées et relations presse", image: "lancements", alt: "Mise en situation de la préparation d’un lancement.",
    argument: "Quand un produit se dévoile, le son, la lumière et la prise de parole doivent tomber au même moment.",
    intro: "On fixe ce que les invités doivent découvrir et à qui ils pourront en parler. Une démonstration pour des acheteurs et une présentation à la presse appellent des lieux, des temps d’échange et des suites différents.",
    cta: "Donnez-nous la date et le nombre d’invités.",
    steps: [
      ["Objectif", "On choisit avec vous le public, le message et la personne qui le porte. Le format et le lieu se décident sur cette base."],
      ["Arrivée", "On déroule le trajet d’un invité de l’invitation à sa place. On organise les accès, le vestiaire et, si la presse est conviée, le temps réservé aux entretiens."],
      ["Moment clé", "Le conducteur de régie indique qui donne le signal, à quel moment le son baisse et quand le produit apparaît. Accueil, technique et intervenants travaillent sur la même version."],
      ["Bilan", "On rapproche les présences connues des demandes de suivi. Avec l’équipe commerciale ou presse, on attribue les relances et on rassemble les retombées déjà parues."],
    ],
    related: ["ephemere", "marque", "stands-salons"],
  },
};

/**
 * Ce qui aide à se reconnaître dès le premier écran d’une offre : l’action propre à l’atelier (celle du cahier
 * éditorial du 1er décembre 2026) et trois situations d’usage. Ce sont des cas de figure, jamais des réalisations :
 * rien n’y est attribué à un client, aucun résultat, aucun chiffre.
 */
const decision: Record<OfferSlug, { action: string; usages: [string, string, string] }> = {
  "stands-salons": { action: "Parler de mon salon", usages: ["Vous exposez pour la première fois.", "Vous changez de stand ou d’emplacement.", "Vous voulez préparer la relance avant l’ouverture."] },
  digital: { action: "Montrer mon site", usages: ["Votre site ne dit plus ce que vous vendez.", "Les commandes arrivent encore par e-mail.", "Votre équipe recopie d’un outil à l’autre."] },
  ephemere: { action: "Parler de mon lieu", usages: ["Vous ouvrez une première boutique.", "Vous rouvrez après des travaux.", "Vous installez un pop-up pour quelques semaines."] },
  evenement: { action: "Donner ma date", usages: ["Vous dévoilez un produit.", "Vous recevez la presse.", "Vous réunissez vos clients pour une soirée."] },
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
    width: plate.window.width, height: plate.window.height, alt: plate.window.alt, caption: savoirFaire[slug] ? "Mise en situation · " + plate.caption : plate.caption, wipe: "down",
  };
  const edition = isOffer(slug) ? editions[slug] : undefined;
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

/** Deliverables are scoped to the service, including temporary and permanent places. */
const RECEIVE: Record<string, string[]> = {
  "stands-salons": [
    "Le plan coté et les vues 3D à valider avant fabrication",
    "Le dossier exposant et le calendrier de montage",
    "Après le salon, la liste des contacts recueillis et des suites convenues avec votre équipe",
  ],
  evenement: [
    "Le format retenu, un budget et un calendrier à valider ensemble",
    "Le conducteur de régie partagé avec les intervenants et les prestataires",
    "Un bilan des présences et des demandes de suivi à partir des informations recueillies",
  ],
  ephemere: [
    "Le parcours d’accueil et de service dessiné avec votre équipe",
    "Les repères de façade et de signalétique retenus pour le lieu",
    "Le calendrier d’ouverture ou de réouverture, avec les dates de montage et de restitution pour un pop-up",
  ],
  intendance: [
    "Le périmètre et le calendrier du projet validé",
    "Les échéances de décision et les personnes à solliciter",
    "Les documents de passage de relais retenus avec les partenaires",
  ],
  identite: [
    "Les essais du signe sur les supports retenus",
    "Les fichiers de production et d’écran convenus",
    "Les règles de taille, de couleur et d’espacement utiles à votre équipe",
  ],
  contenu: [
    "La liste des vues et des usages à valider avant la prise de vue",
    "La sélection photo ou le montage prévu dans la proposition",
    "Les fichiers retenus, dans les formats et au calendrier convenus",
  ],
  digital: [
    "Un prototype du parcours choisi, à essayer avant le développement",
    "Les écrans et les échanges de données définis avec votre équipe",
    "La prise en main des contenus, du catalogue ou des comptes selon l’outil livré",
  ],
  visibilite: [
    "Les questions auxquelles vos pages publiques doivent répondre",
    "Les corrections de contenu, de navigation et d’accès retenues",
    "Les indicateurs lisibles avec les données dont vous disposez",
  ],
};

/** Answers cover a decision a client can make before or during the first conversation. */
const FAQ: Record<string, { q: string; a: string }[]> = {
  "stands-salons": [
    { q: "Que préparer pour le premier échange ?", a: "Le nom du salon et sa date suffisent pour commencer. Si vous les avez, ajoutez le plan de l’emplacement, le règlement exposant et le produit que vous voulez montrer." },
    { q: "Quand faut-il commencer ?", a: "On part des dates imposées par l’organisateur pour le dossier technique et l’accès au hall. Le temps de validation de la 3D, les matières et les disponibilités du menuisier permettent ensuite de caler le calendrier." },
    { q: "Faut-il acheter ou louer le stand ?", a: "On regarde combien de fois vous comptez exposer, si les surfaces changent et où les éléments pourront être stockés. On compare ensuite les possibilités et les conditions avec les partenaires." },
    { q: "Qui prépare le dossier exposant ?", a: "On rassemble avec votre équipe les données demandées par l’organisateur. Le plan, les besoins électriques, les accès et les dates de montage doivent correspondre au règlement du salon." },
  ],
  evenement: [
    { q: "Que préparer pour le premier échange ?", a: "Donnez-nous la date, même provisoire, le nombre d’invités envisagé et ce que vous voulez leur faire découvrir. Si vous avez déjà un lieu ou une contrainte horaire, signalez-le." },
    { q: "Comment suit-on le budget si le programme évolue ?", a: "On chiffre le format et les prestations retenues. Si le nombre d’invités ou les besoins techniques évoluent, on reprend les postes concernés avec vous avant de confirmer la modification." },
    { q: "Que peut-on reprendre après la soirée ?", a: "Le bilan rassemble les demandes de suivi et, si la presse était invitée, les publications repérées. Si vous souhaitez des photos ou un film, on définit avant la soirée les formats, les usages et les conditions de diffusion." },
  ],
  ephemere: [
    { q: "Que préparer pour le premier échange ?", a: "Une adresse ou un quartier, le type de lieu et la date visée nous donnent un point de départ. En cas de réouverture, dites-nous ce que votre équipe et vos habitués tiennent à conserver." },
    { q: "Peut-on travailler dans un lieu qui existe déjà ?", a: "Oui. On parcourt le lieu avec les personnes qui y travaillent. On repère ce qui fonctionne, puis on cale avec elles les changements de signalétique, d’accueil ou de circulation à préparer avant la réouverture." },
    { q: "Qu’est-ce qui change pour un pop-up ?", a: "La durée d’occupation fixe le temps disponible pour monter, accueillir et démonter. On vérifie les conditions d’accès et de restitution avec le lieu avant d’arrêter le calendrier." },
  ],
  intendance: [
    { q: "Qui arbitre une modification ?", a: "Votre interlocutrice rassemble les conséquences sur le budget, les livraisons et le calendrier. Votre équipe valide l’arbitrage avant qu’il soit transmis aux personnes concernées." },
    { q: "Qui sera là au montage ?", a: "On convient des présences avec le lieu et les partenaires selon le périmètre retenu. Le planning précise qui intervient et qui joindre sur place." },
  ],
  identite: [
    { q: "Qui dessine et qui fabrique ?", a: "L’équipe de la Maison dessine l’identité. Pour un imprimé ou un textile, on prépare les fichiers avec le partenaire qui réalisera le support." },
    { q: "Faut-il changer notre logo ?", a: "On commence par votre identité existante. Un ajustement de taille, de contraste ou de placement peut suffire pour qu’elle reste reconnaissable sur un nouveau support." },
  ],
  contenu: [
    { q: "Quand faut-il préparer les images ?", a: "Avant le salon ou le lancement, lorsque l’accès au lieu, les personnes disponibles et les moments de démonstration peuvent encore être organisés." },
    { q: "Quand peut-on publier ?", a: "On fixe avec vous la date de sélection, le temps de validation et la remise des fichiers. Si une image doit partir pendant l’événement, prévenez-nous au moment du cadrage." },
  ],
  digital: [
    { q: "Que préparer pour le premier échange ?", a: "Si vous avez un site, envoyez son adresse et une page où le parcours se complique. Pour une création, décrivez un geste à faciliter et les outils que votre équipe utilise déjà." },
    { q: "Peut-on conserver notre logiciel de gestion ?", a: "On vérifie quelles informations il peut transmettre ou recevoir, par exemple le stock disponible ou les commandes. On définit avec vous les échanges utiles et ceux qui demandent un développement particulier." },
    { q: "Où intervient le référencement, y compris dans les réponses des IA ?", a: "On travaille sur les pages ouvertes au public. Des fiches précises, des titres explicites et des liens entre vos contenus aident les moteurs à comprendre votre offre. Les moteurs et les assistants choisissent les sources qu’ils affichent ou citent. Pour un extranet privé, la priorité va aux accès et à la recherche interne." },
  ],
  visibilite: [
    { q: "Peut-on viser une citation dans les réponses des IA ?", a: "On écrit une réponse précise et on la rend accessible sur le site public. Les moteurs et les assistants choisissent eux-mêmes leurs sources et leur ordre d’affichage." },
    { q: "Faut-il un CRM pour commencer ?", a: "Une liste des demandes reçues peut déjà éclairer le parcours. S’il existe un outil commercial, on examine avec vous ce qu’il permet de rapprocher des visites et avec quelles autorisations." },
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
  /** Trois situations d’usage (les quatre offres) : des cas de figure, pas des réalisations. */
  usages: string[];
  steps: { title: string; body: string }[];
  /** « Sur le terrain » : une histoire vraie, attribuée comme le dossier l’attribue (Salons, Digital). */
  recit: Recit | null;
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
  const edition = isOffer(slug) ? editions[slug] : undefined;
  const metier = contexteMetier(slug);
  const related = edition
    ? edition.related.map(key => key === "marque"
      ? { slug: key, name: "Votre marque", href: path("/marque/") }
      : { slug: key, name: editions[key].label, href: atelierPath(key) })
    : item.related
      .map(name => carnetAteliers.find(a => a.name === name))
      .filter((a): a is (typeof carnetAteliers)[number] => Boolean(a) && a!.slug !== slug)
      .map(a => ({ slug: a.slug, name: isOffer(a.slug) ? editions[a.slug].label : a.name, href: atelierPath(a.slug) }));
  if (metier) related.unshift({ slug: metier.guide.route, name: metier.guide.name, href: path(metier.guide.route) });
  const recit = edition?.recit;
  return {
    slug,
    name: edition?.label ?? plate.name,
    h1: edition?.h1 ?? plate.name,
    delivery: plate.delivery,
    family: metier?.guide.rubric ?? atelierFamilies.find(f => f.slugs.includes(slug))?.name ?? "",
    headline: fr(edition?.argument ?? item.headline),
    intro: fr(edition?.intro ?? item.intro),
    cta: edition?.cta ?? fr(metier?.invitation ?? item.cta),
    action: isOffer(slug) ? decision[slug].action : ACTION[slug] ?? plate.action,
    usages: isOffer(slug) ? decision[slug].usages.map(fr) : [],
    steps: edition?.steps.map(([title, body]) => ({ title: fr(title), body: fr(body) })) ?? item.chapters.map(c => ({ title: fr(c.title), body: fr(c.body) })),
    recit: recit ? { lieu: fr(recit.lieu), titre: fr(recit.titre), texte: fr(recit.texte), lecon: fr(recit.lecon), credit: fr(recit.credit) } : null,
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
  const metier = contexteMetier(slug);
  if (metier) return metier.suivant;
  const order: readonly string[] = isOffer(slug) ? offerOrder : atelierOrder;
  const i = order.indexOf(slug);
  return order[(i + 1) % order.length];
}
