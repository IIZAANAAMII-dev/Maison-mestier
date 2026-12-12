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

const offerOrder = ["salons", "digital", "lieux", "lancements"] as const;
type OfferSlug = (typeof offerOrder)[number];
const marque = { name: "Votre marque", route: "/marque/", rubric: "La marque dans chaque projet" };
const digital = { name: "L’atelier Digital", route: "/ateliers/digital/", rubric: "Dans l’atelier Digital" };
const methode = { name: "Notre méthode", route: "/comment-nous-travaillons/", rubric: "La coordination du projet" };
type SavoirFaire = { guide: typeof marque; suivant: OfferSlug; invitation: string };
const savoirFaire: Partial<Record<string, SavoirFaire>> = {
  identite: { guide: marque, suivant: "salons", invitation: "Sur quel support votre marque doit-elle être reconnue ?" },
  contenu: { guide: marque, suivant: "lancements", invitation: "Quel geste ou quel rendez-vous voulez-vous montrer ?" },
  visibilite: { guide: digital, suivant: "digital", invitation: "Envoyez-nous une page et la question à laquelle elle doit répondre." },
  intendance: { guide: methode, suivant: "salons", invitation: "Quelles décisions faut-il prendre avant votre prochaine échéance ?" },
};
export function contexteMetier(slug: string) { return savoirFaire[slug]; }

/**
 * « Sur le terrain » : une histoire vraie du dossier Trello (cartes du 1er décembre 2026), racontée avec les mots du
 * dossier, sans photo, sans logo ni nom de client, et attribuée comme le dossier l'attribue (jamais durcie en
 * « réalisation de la Maison » quand le dossier ne le dit pas). Les autres offres n'en ont pas tant qu'aucun récit
 * n'est validé. Pas de morale ajoutée en fin de récit (règles d'écriture du Trello : « pas de chute »).
 */
export type Recit = { lieu: string; titre: string; texte: string; lecon?: string; credit?: string };
/** La citation de la page, mot pour mot (carte Trello de l'atelier, version validée), signée par la Maison. */
export type Citation = { texte: string; auteur: string };
type Edition = {
  label: string; h1: string; intro: string; argument: string; cta: string; image: string; alt: string;
  steps: [string, string][];
  related: (OfferSlug | "marque")[];
  recit?: Recit;
  citation?: Citation;
  /** « Emplacement réalisation » du Trello : tant qu'aucune réalisation n'est publiable. */
  references?: string;
};
const isOffer = (slug: string): slug is OfferSlug => offerOrder.some(offer => offer === slug);

const editions: Record<OfferSlug, Edition> = {
  // Texte validé « Stand de salon sur mesure » (carte Trello « Page 1 · Salons », 1er décembre 2026), découpé dans
  // la structure de la page sans changer les mots ; les intertitres des étapes sont de simples repères. La Maison
  // parle en son nom (retour client du 6 décembre 2026) : la citation est signée « Maison Mestier » et « on est sur
  // place » remplace le prénom. Les deux questions sont celles de la carte, mot pour mot ; leurs délais (six et trois
  // mois) et le stand modulaire restent cochés « À valider » sur le Trello.
  salons: {
    label: "Salons", h1: "Stand de salon sur mesure", image: "salons", alt: "Mise en situation d’un stand de salon.",
    argument: "Un salon dure trois jours, et pour beaucoup de nos clients, c’est une bonne partie du budget de l’année. On prend en charge tout ce qui l’entoure, pour que votre équipe n’ait plus qu’à faire ses rendez-vous.",
    intro: "Avant de parler du stand, on vous pose des questions sur ce que vous vendez et sur les gens qui viendront vous voir. Le dessin part de là.",
    cta: "Dites-nous sur quel salon vous exposez, et quand.",
    citation: {
      texte: "Sur un salon, le plus important, c’est l’organisation. Il faut anticiper ce qui va coincer alors que tout est réglé, et avoir un plan A, mais aussi un B, un C et un D. Quand un imprévu arrive quand même, on trouve une solution dans le temps le plus court.",
      auteur: "Maison Mestier",
    },
    steps: [
      ["Le stand en 3D", "Notre équipe modélise ensuite le stand en 3D. Vous en faites le tour à l’écran avant que la moindre pièce soit fabriquée. On dessine aussi le mobilier, que notre standiste partenaire fabrique dans sa menuiserie en région parisienne. Si vous voulez voir les pièces avant leur départ, vous pouvez y passer."],
      ["Le dossier et le montage", "Le dossier exposant, le règlement technique, les commandes d’électricité et les badges, c’est pour nous, et on est sur place à chaque montage."],
      ["Les contacts", "Après le salon, ce qui compte, ce sont les contacts. Les badges sont scannés avec le lecteur de l’organisateur. Quand c’est possible, on y ajoute des questions sur vos produits, en plus du nom et de la société. Sinon, votre équipe remplit une fiche imprimée à vos couleurs à chaque échange. La semaine suivante, les contacts sont relancés et vous recevez la liste des rendez-vous obtenus."],
      ["Avant et après le salon", "Si vous le souhaitez, on prépare aussi les invitations, les publications avant le salon et une campagne vers les entreprises que vous voulez voir passer. Le stand est photographié et filmé, et ces images servent ensuite pendant des mois."],
      ["Un premier salon à l’étranger", "Pour un premier salon à l’étranger, on conseille souvent le pavillon France, monté avec la Chambre de commerce. Les démarches sont plus simples et c’est moins cher qu’un stand isolé, même si vous avez déjà une antenne sur place."],
    ],
    related: ["digital", "lancements", "marque"],
    recit: {
      lieu: "Euronaval",
      titre: "Une console arrivée à la mauvaise taille, reprise sur place en deux heures.",
      texte: "Sur Euronaval, il a fallu des semaines de papiers, puis un montage sur des créneaux très serrés. Le jour J, une console est arrivée à la mauvaise taille. Notre standiste l’a reprise sur place en deux heures, et le stand a ouvert à l’heure.",
      // (carte « À confirmer » : Euronaval a été mené sous Nexora Strategy, dont Maison Mestier est née)
      credit: "Salon mené sous Nexora Strategy, dont Maison Mestier est née.",
    },
    references: "Références présentées en rendez-vous.",
  },
  // Texte validé « Création de sites, applications et référencement » (carte « Page 2 · Digital », 1er décembre 2026),
  // découpé comme Salons sans changer les mots. « Ce qu’on fait » est la dernière phrase du premier paragraphe de la
  // carte, seule (retour client du 6 décembre 2026 : l’intro doit se lire d’une traite ; plus d’étape qui la répète).
  // Le site relié au stock est raconté dans « Sur le terrain », sous les étapes : l’étape 01 dit donc « Pour un
  // client », et « outils standards » reprend le mot de la carte « Page · La Maison » à la place de « solutions »
  // (règles d’écriture). L’appel reprend la fin de la carte (« envoyez-nous l’adresse du vôtre, on vous dira ce
  // qu’on y voit »).
  // 6 décembre 2026 (soir) : l’utilisateur, auteur de la carte, a demandé de corriger et préciser les étapes et le récit.
  // Mêmes faits, aucune prestation, aucun chiffre ni client ajoutés ; le référencement nomme ce qui manque (titres,
  // descriptions, données structurées) et l’étape IA ne vise plus le lecteur.
  digital: {
    label: "Digital", h1: "Création de sites, applications et référencement", image: "digital", alt: "Mise en situation du travail sur une interface numérique.",
    argument: "Quand on découvre le site d’un client, on voit souvent les mêmes choses : des erreurs dans le parcours des visiteurs, des mentions obligatoires absentes ou fausses, une direction artistique qui ne lui ressemble pas, une interface qui ne fonctionne pas.",
    intro: "On rentre dans votre produit tout en gardant un regard extérieur, presque sous forme d’audit, pour répondre à l’objectif que vous vous fixez avec votre site.",
    cta: "Envoyez-nous l’adresse de votre site, on vous dira ce qu’on y voit.",
    steps: [
      ["Conçu en interne", "Le site est ensuite conçu en interne, par notre équipe. Quand votre activité ne rentre pas dans un outil standard, on construit ce qui manque."],
      ["Boutiques et applications", "On réalise aussi les boutiques en ligne, les espaces réservés à vos distributeurs et les applications. C’est la même équipe que pour le site, avec un budget que vous validez à chaque étape."],
      ["Le référencement", "Si on ne vous trouve pas sur Google, c’est souvent que le site a été mal construit : certaines pages n’y apparaissent pas, le vocabulaire n’est pas celui que vos clients tapent dans la recherche, ou il manque les informations que Google et les IA lisent en coulisses (titres, descriptions, données structurées). On corrige, puis on suit chaque mois le nombre de demandes reçues et ce qu’elles vous ont coûté. Un référencement se juge sur plusieurs mois."],
      ["Avec l’IA", "Une IA peut faire un site en quelques minutes, et il ressemblera à tous les autres. Le vôtre doit dire ce que vous êtes seul à faire, avec vos mots et vos preuves. C’est aussi ce qui aide les assistants IA à vous citer quand on leur demande à qui s’adresser."],
    ],
    related: ["salons", "marque", "lieux"],
    // (6 décembre 2026, soir, demande de l'utilisateur) l'histoire de la carte (le site marchand relié au logiciel de
    // stock) et l'exemple des sites par métier sont retirés : aucun projet de notre développeur ne doit le faire reconnaître.
  },
  // Texte validé « Ouvrir ou rouvrir une boutique, un showroom, un hôtel » (carte « Page 3 · Lieux », 1er décembre
  // 2026), découpé comme Salons sans changer les mots, sauf « cela » à la place de « ça » dans l’argument et l’intro
  // (retour client du 6 décembre 2026, ces deux-là seulement). Du paragraphe de l’architecte d’intérieur, seule la phrase de la
  // 3D et du mobilier est en ligne (étape « Le lieu en 3D ») : elle ne dépend pas du recrutement (carte « À confirmer » :
  // la directrice artistique fait la 3D, Léa, « chargée de création » sur le site depuis le 6 déc. 2026 ; carte « Page · La Maison » : la menuiserie du standiste partenaire).
  // L’architecte (plans, suivi de chantier), les garanties des entreprises du bâtiment et la coordination du chantier
  // restent hors ligne : la checklist « À régler avant de publier » de la carte (recrutement, assurances) n’est pas
  // cochée. La carte n’a ni citation ni histoire vraie, et le lien vers la vidéo sur Alix Earle n’est pas fourni.
  lieux: {
    label: "Lieux", h1: "Ouvrir ou rouvrir une boutique, un showroom, un hôtel", image: "lieux", alt: "Mise en situation d’un espace d’accueil.",
    argument: "Dans les lieux haut de gamme, ce qui rate le plus souvent, c’est le service, qui n’est pas à la hauteur des prétentions du lieu. Pour que cela fonctionne, l’équipe doit être intégrée au projet et impliquée dans la direction artistique qu’on veut donner au lieu. On l’associe dès les premiers choix, et on la forme avant l’ouverture.",
    intro: "C’est pour cela qu’on aime mener un lieu de A à Z : on peut lui donner une âme, une vie, et mesurer dans le temps ce qu’il devient après l’ouverture.",
    cta: "Dites-nous où vous voulez ouvrir, ou rouvrir, et quand.",
    steps: [
      ["Le lieu en 3D", "Notre équipe modélise le lieu en 3D avant les travaux et dessine le mobilier, que nos partenaires fabriquent en menuiserie."],
      ["En dehors de ses murs", "On s’occupe aussi de tout ce qui fait exister le lieu en dehors de ses murs : son identité, son site, sa fiche Google et ses réseaux. Tout est prêt le jour où il ouvre."],
      ["Les habitués", "Quand un lieu rouvre, il ne faut pas perdre ses habitués. On les engage comme une communauté : on leur montre les coulisses des travaux, on les fait participer à certains choix, et ils sont les premiers invités à la réouverture. Ils deviennent les témoins du nouveau lieu avant même qu’il ouvre."],
      ["Les pop-up", "On fait aussi des pop-up de quelques semaines. On trouve l’emplacement, on négocie un bail court, et à la fin on rend le lieu en l’état, avec les chiffres de fréquentation et de ventes."],
      ["La presse et le suivi", "Avant l’ouverture, on s’occupe nous-mêmes de la presse. Après, on suit les résultats avec vous, mois après mois : la fréquentation, les ventes, les avis et ce qui se passe en ligne."],
    ],
    related: ["digital", "marque", "lancements"],
    // (carte « Page 3 · Lieux » : « Premier lieu à montrer, en attendant : Références présentées en rendez-vous »)
    references: "Références présentées en rendez-vous.",
  },
  // Texte validé « Lancements, soirées et relations presse » (carte « Page 4 · Lancements », 1er décembre 2026), découpé
  // comme Salons sans changer les mots. La soirée où le parc informatique s’est éteint est racontée dans « Sur le
  // terrain », sans nom de client ni de lieu ; sa première phrase de la carte (« Ça n’empêche pas les imprévus. ») en est
  // le titre, et rien n’est ajouté après la dernière. La Maison parle en son nom (retour client du 6 décembre 2026) :
  // la citation de la carte, un souvenir personnel (la première soirée à 18 ans, les études), n’est plus en ligne, et
  // la presse passe au « on ».
  lancements: {
    label: "Lancements", h1: "Lancements, soirées et relations presse", image: "lancements", alt: "Mise en situation de la préparation d’un lancement.",
    argument: "Avant de chercher un lieu, on se met d’accord avec vous sur ce que la soirée doit apporter : présenter un produit, remercier vos meilleurs clients, faire venir la presse. Selon la réponse, on n’invite pas les mêmes personnes et on ne choisit pas le même endroit.",
    intro: "On visite ensuite les lieux avec des questions de montage : par où entre le matériel, où est le courant, à quelle heure on peut commencer à installer. Si un très bel endroit ne laisse que deux heures d’installation, on préfère le savoir avant de signer.",
    cta: "Envoyez-nous la date et le nombre d’invités, et on commence à chercher.",
    steps: [
      ["Le jour J", "Le jour même, on est là du montage au départ du dernier invité. La lumière, le son, le traiteur et l’accueil passent par nous, et l’équipe d’accueil connaît le nom de vos invités importants avant qu’ils arrivent. S’il y a une démonstration ou une régie en direct, tout est installé quand vos équipes techniques arrivent."],
      ["La presse", "On s’occupe nous-mêmes de la presse : on écrit les communiqués, on appelle les journalistes de votre secteur avant le lancement et on revient vers eux après. Pour la mode et l’art de vivre, on travaille aussi avec des créateurs de contenu."],
      ["Après la soirée", "Le lendemain, les premières photos sont dans une galerie privée. Dans la semaine, vous recevez le bilan, les retombées presse et les contacts à relancer."],
    ],
    related: ["lieux", "marque", "salons"],
    recit: {
      lieu: "Une soirée",
      titre: "Ça n’empêche pas les imprévus.",
      texte: "Lors d’une soirée, des intervenants devaient prendre la parole à distance. En plein milieu, tout le parc informatique s’est éteint d’un coup, et les interventions se sont arrêtées. On a lancé une animation sur place le temps que le technicien trouve la solution. Tout s’est rallumé, et la soirée a repris dans une atmosphère détendue.",
    },
  },
};

/**
 * Ce qui aide à se reconnaître dès le premier écran d’une offre : l’action propre à l’atelier (celle du cahier
 * éditorial du 1er décembre 2026) et trois situations d’usage. Ce sont des cas de figure, jamais des réalisations :
 * rien n’y est attribué à un client, aucun résultat, aucun chiffre.
 */
const decision: Record<OfferSlug, { action: string; usages: [string, string, string] }> = {
  salons: { action: "Parler de mon salon", usages: ["Vous exposez pour la première fois.", "Vous changez de stand ou d’emplacement.", "Vous voulez préparer la relance avant l’ouverture."] },
  digital: { action: "Montrer mon site", usages: ["Votre site ne dit plus ce que vous vendez.", "Les commandes arrivent encore par e-mail.", "Votre équipe recopie d’un outil à l’autre."] },
  lieux: { action: "Parler de mon lieu", usages: ["Vous ouvrez une première boutique.", "Vous rouvrez après des travaux.", "Vous installez un pop-up pour quelques semaines."] },
  lancements: { action: "Donner ma date", usages: ["Vous dévoilez un produit.", "Vous recevez la presse.", "Vous réunissez vos clients pour une soirée."] },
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

/** The files of public/interieurs/ keep the stems of the offers' former addresses (new slugs on 6 Dec. 2026, same files). */
const STEM: Record<string, string> = { salons: "stands-salons", lieux: "ephemere", lancements: "evenement" };
export const pic = (slug: string, suffix: string, ext: "webp" | "avif" = "webp") => path(`/interieurs/${STEM[slug] ?? slug}${suffix}.${ext}`);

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
// (6 Dec 2026, « la même revient plusieurs fois ») The window’s stand has its own cameras (public/seuil/vues), not the
// home’s view under the red arch: from above, drawn then built (one camera, so the matter develops on its drawing),
// and the evening seen from below, in the Maison’s red room.
const vue = (stem: string) => path("/seuil/vues/" + stem);
const standView = (name: string, alt: string, caption: string, wipe: "down" | "up", cotes?: WindowView["cotes"], points?: boolean): WindowView => ({
  webp: vue(name + ".webp"), avif: vue(name + ".avif"),
  webpM: vue(name + "-m.webp"), avifM: vue(name + "-m.avif"),
  width: 1600, height: 1067, alt: fr(alt), caption, wipe, cotes, points,
});

/** An offer’s « mise en situation », without its extension (WebP only, with a 768 px copy for phones). */
const ambiance = (image: string) => "/ambiances/maison-mestier-" + image;
/** The picture an offer’s page opens on (public path, before basePath): its « mise en situation »; Digital, the capture
 *  of its prototypes at rest (windowViews). The sitemap lists it. */
export const openingPicture = (slug: string) => slug === "digital" ? atelierPlate.digital.window.webp
  : isOffer(slug) ? ambiance(editions[slug].image) + ".webp" : undefined;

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
  // Digital opens on its prototypes (DigitalWindow, ≥ 768 px) laid over their capture at rest: the same picture on the
  // first paint, on phones and under the route’s flight. A real screen of the Maison, so no « Mise en situation ».
  if (slug === "digital") base.caption = plate.caption;
  else if (edition) {
    const stem = path(ambiance(edition.image));
    // (the credits of the mentions légales say what « Mise en situation » pictures are)
    Object.assign(base, { ambiance: true, webp: stem + ".webp", webpM: stem + "-768.webp", width: 1536, height: 1024,
      alt: edition.alt, caption: "Mise en situation" });
  }
  if (slug !== "salons") return Array.from({ length: steps }, () => base);
  const trait = standView("survol-trait-fenetre", "Le stand de la Maison dessiné au trait, vu d’en haut, coté : un socle de 6,60 m et un portique de 3,14 m.", "Le plan coté", "down", [
    // the model’s measures (socle 6,60 m, portique 3,14 m), projected by the render’s camera into the view’s frame
    { from: [948.9, 1543.2], to: [2281.1, 974.7], label: "6,60\u00a0m", side: "below" },
    { from: [567.9, 1116.5], to: [567.9, 342.9], label: "3,14\u00a0m", side: "left" },
  ]);
  // after the plan, the built stand: the drawing becomes matter (points → matière, the house’s reveal)
  const jour = standView("survol-jour-fenetre", "Le stand monté en studio de jour, vu d’en haut : le portique laqué, le comptoir d’accueil cannelé et le mur d’image au monogramme, sur leur socle de pierre claire.", "Le stand monté", "up", undefined, true);
  const rouge = standView("portique-rouge-fenetre", "Le même stand le soir, dans la salle rouge de la Maison, vu d’en bas : le portique laqué au-dessus du mur d’image au monogramme et du comptoir d’accueil cannelé.", "Le stand, le soir", "down");
  const back: WindowView = { ...base, wipe: "up" };
  // the window follows the validated text: the stand in its hall (3D), the measured plan (the dossier and the set-up),
  // the built stand (the contacts), the stand lit (photographed and filmed), then back to the hall
  const views = [base, trait, jour, rouge, back];
  return Array.from({ length: Math.max(steps, 1) }, (_, i) => views[Math.min(i, views.length - 1)]);
}

/**
 * Answers cover a decision a client can make before or during the first conversation. Among the four offers, only
 * Salons shows questions (carte Trello « Contenu de chaque page », 1er décembre 2026 : « Questions fréquentes
 * seulement sur Salons ») : les deux de la carte « Page 1 · Salons », mot pour mot. Digital, Lieux et Lancements
 * n’en ont pas. « Ce que vous recevez » n’existe plus (retour client du 6 décembre 2026 : aucune carte ne liste de
 * livrables).
 */
const FAQ: Record<string, { q: string; a: string }[]> = {
  salons: [
    { q: "Combien de temps à l’avance faut-il s’y prendre ?", a: "Environ six mois pour un stand sur mesure, trois au minimum pour un modulaire. Plus tôt, c’est aussi un meilleur emplacement." },
    { q: "Acheter ou louer ?", a: "Si vous exposez plusieurs fois par an, un stand modulaire réutilisable revient souvent moins cher. Pour un salon unique, on compare les deux avec vous." },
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
  visibilite: [
    { q: "Peut-on viser une citation dans les réponses des IA ?", a: "On écrit une réponse précise et on la rend accessible sur le site public. Les moteurs et les assistants choisissent eux-mêmes leurs sources et leur ordre d’affichage." },
    { q: "Faut-il un CRM pour commencer ?", a: "Une liste des demandes reçues peut déjà éclairer le parcours. S’il existe un outil commercial, on examine avec vous ce qu’il permet de rapprocher des visites et avec quelles autorisations." },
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
  salons: "Le stand dans son hall",
  lancements: "Le plan de la soirée",
  lieux: "La boutique, côté rue",
  intendance: "Le parcours du stand",
  identite: "Le monogramme et sa grille",
  contenu: "Le storyboard",
  digital: "Le site et l’application",
  visibilite: "La recherche et les réseaux",
};
export const traitCaption = (slug: string) => TRAIT_CAPTION[slug] ?? "";

/** The one action’s label (§9.7: « Parler de mon projet de stand »; the others say their own project). */
const ACTION: Record<string, string> = {
  salons: "Parler de mon projet de stand",
};

/**
 * « La salle rouge de l’atelier » (§9.17: an interior page may open one chapter on the Maison’s red lacquer, never
 * more than one red ground per page). The action is that chapter: on the home the project starts in the red room
 * (« Votre projet »), in the brief dialog it is sent from the lacquer, and on an atelier page the same invitation
 * sits on the same ground. Remove a slug here and its action returns to porcelain, with the red pill.
 */
const LAQUE = new Set(["salons", "lancements", "lieux", "intendance", "identite", "contenu", "digital", "visibilite"]);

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
  /** « Sur le terrain » : une histoire vraie, attribuée comme le dossier l’attribue (Salons, Digital, Lancements). */
  recit: Recit | null;
  /** La citation de la page (Salons), mise en valeur, signée par la Maison. */
  citation: Citation | null;
  /** « Références présentées en rendez-vous » tant qu’aucune réalisation n’est publiable. */
  references: string | null;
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
    recit: recit ? { lieu: fr(recit.lieu), titre: fr(recit.titre), texte: fr(recit.texte),
      lecon: recit.lecon ? fr(recit.lecon) : undefined, credit: recit.credit ? fr(recit.credit) : undefined } : null,
    citation: edition?.citation ? { texte: fr(edition.citation.texte), auteur: edition.citation.auteur } : null,
    references: edition?.references ?? null,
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
  const metier = contexteMetier(slug);
  if (metier) return metier.suivant;
  const order: readonly string[] = isOffer(slug) ? offerOrder : atelierOrder;
  const i = order.indexOf(slug);
  return order[(i + 1) % order.length];
}
