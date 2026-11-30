// What the régisseur and the menu know about a destination (direction §5.3, §9.1). Owner: chrome.
//  - destinationOf(url): the page name (V03 wait label), the ground it arrives on, its depth, the shared-element
//    name a morph can use, the colour of the V03 panel, and whether the panel waits for the page (R7).
//  - The menu « La fenêtre » (§9.1): the rooms, their sub-index (chapters, the eight ateliers by family with their
//    delivery lines, the studies, the laboratoire views), the window compositions built from the home’s own
//    planes, and the search vocabulary (the words of ateliers.json; nothing invented).
import { basePath, carnetAteliers, studies } from "../maison";
import { atelierFamilies, atelierPlate, studioEmail } from "../pavillon";
import type { Ground } from "./light";

export type PageKind = "accueil" | "atelier" | "ateliers" | "etude" | "etudes" | "laboratoire" | "maison" | "projet" | "reperages" | "cahier" | "perdu" | "kit";

export type Destination = {
  /** The page name (V03 wait label, R7). */
  name: string;
  /** The ground the page arrives on (header tone at the landing, R9 veil colour). */
  hour: Ground;
  depth: 0 | 1;
  /** data-shared name of the destination cover, when one exists (R1, R2). */
  shared?: string;
  page: PageKind;
  /** V03 panel colour: porcelain (R6, R8) or night (R7). */
  panel: "jour" | "nuit";
  /** R7: the panel holds until mm:ready { page } (max 1.2 s), then shows the name and a hairline. */
  wait: boolean;
};

/** Home anchors (§3.1 sequence anchors) and the ground each lands on. */
export const HOME_ANCHORS: Record<string, { title: string; hour: Ground }> = {
  seuil: { title: "Le seuil", hour: "laque" },
  ecouter: { title: "Écouter", hour: "jour" },
  maison: { title: "Donner forme", hour: "jour" },
  montage: { title: "Faire vivre", hour: "jour" },
  ateliers: { title: "Huit ateliers", hour: "jour" },
  etudes: { title: "Trois études", hour: "nuit" },
  "offre-web": { title: "Du papier à l’écran", hour: "jour" },
  projet: { title: "Votre projet", hour: "laque" },
  contact: { title: "Votre projet", hour: "laque" },
};

export const LEGAL: Record<string, string> = {
  "mentions-legales": "Mentions légales",
  confidentialite: "Confidentialité",
  cgv: "Conditions générales de vente",
  cookies: "Cookies",
};

export function stripBase(pathname: string) {
  const p = basePath && pathname.startsWith(basePath) ? pathname.slice(basePath.length) : pathname;
  return p || "/";
}

export function destinationOf(url: URL): Destination {
  const route = stripBase(url.pathname).replace(/\/+$/, "/");
  const [, section = "", slug = ""] = route.split("/");
  if (section === "") {
    const anchor = HOME_ANCHORS[decodeURIComponent(url.hash.slice(1))];
    return { name: "Maison Mestier", hour: anchor?.hour ?? "laque", depth: 0, page: "accueil", panel: "jour", wait: false };
  }
  if (section === "ateliers") {
    const atelier = carnetAteliers.find(a => a?.slug === slug);
    if (!atelier) return { name: "Les ateliers", hour: "jour", depth: 1, page: "ateliers", panel: "jour", wait: false };
    return {
      // « La fenêtre reste »: the atelier page arrives on porcelain (its window sits on the page’s ground).
      name: atelierName(atelier.slug, atelier.name),
      hour: "jour", depth: 1, page: "atelier", panel: "jour", wait: false,
      shared: "atelier-" + atelier.slug,
    };
  }
  if (section === "recherches") {
    const study = studies.find(s => s.slug === slug);
    return {
      name: study?.name ?? "Les études", hour: "nuit", depth: 1, page: study ? "etude" : "etudes", panel: "jour", wait: false,
      shared: study ? "tirage-" + study.slug : undefined,
    };
  }
  // The laboratoire and the crédits now arrive on porcelain (the studio by day; a plain document): their V03 panel is
  // porcelain too, so the route never holds a black screen (§9.10 #1: no frame > 40 % night) and the ground never
  // jumps from night to ivory as the panel lifts. R7 keeps its wait (name and hairline after 600 ms).
  if (section === "laboratoire") return { name: "Le laboratoire", hour: "jour", depth: 1, page: "laboratoire", panel: "jour", wait: true };
  if (section === "la-maison") return { name: "La Maison", hour: "jour", depth: 1, page: "maison", panel: "jour", wait: false };
  if (section === "projet") return { name: "Votre projet", hour: "jour", depth: 1, page: "projet", panel: "jour", wait: false };
  if (section === "reperages") return { name: "Crédits", hour: "jour", depth: 1, page: "reperages", panel: "jour", wait: false };
  if (LEGAL[section]) return { name: LEGAL[section], hour: "jour", depth: 1, page: "cahier", panel: "jour", wait: false };
  if (section === "kit") return { name: "Le kit", hour: "jour", depth: 1, page: "kit", panel: "jour", wait: false };
  return { name: "Maison Mestier", hour: "jour", depth: 1, page: "perdu", panel: "jour", wait: false };
}

/**
 * The eight ateliers as the Maison names them on the home index (direction §4.3, §9.3: `atelierPlate[slug].name`
 * and the order of `atelierFamilies`), in their three families, with their delivery lines.
 * Used by the menu, the brief (Project.tsx) and the régisseur.
 */
export const ATELIER_FAMILIES: { name: string; ateliers: { slug: string; name: string; delivery: string; art: string }[] }[] =
  atelierFamilies.map(f => ({
    name: f.name,
    ateliers: f.slugs.map(slug => ({
      slug,
      name: atelierPlate[slug]?.name ?? slug,
      delivery: atelierPlate[slug]?.delivery ?? "",
      // the 3:2 view of the ateliers window (public/metiers/v4/<art>), without its extension
      art: (atelierPlate[slug]?.window.webp ?? "").replace(/\.webp$/, ""),
    })),
  }));

function atelierName(slug: string, fallback: string) {
  for (const f of ATELIER_FAMILIES) for (const a of f.ateliers) if (a.slug === slug) return a.name;
  return fallback;
}

/* ════════════════════════════════════════════════════════════════════
   « La fenêtre » (§9.1): the window compositions. Each is the destination’s own cover, built from planes:
   the stand’s fond (P−2) and sujet (P−1), or one photograph (P−1), or the lacquer field and the ivory M.
   Two framings: « tall » for the desktop 4:5 window (portrait plates: the whole stand with air), « wide » for
   the 5:3 window on phones and tablets and for every full-bleed flight (landscape plates).
   ════════════════════════════════════════════════════════════════════ */

export type PlaneRole = "back" | "subject" | "flat" | "laque" | "m";
/** One plate: its images (no extension: AVIF then WebP), its pixel size, and the box that must stay whole. */
export type Plate = {
  layers: { role: PlaneRole; src?: string }[];
  size: [number, number];
  /** Region (image px) kept whole with air in the window; absent = the whole image covers. */
  box?: [number, number, number, number];
  /** Where the centre of the box (or the image) sits in the frame, 0–1. */
  at?: [number, number];
};
export type Comp = { tall: Plate; wide: Plate; red?: boolean };

const STAND_TALL: [number, number, number, number] = [117, 975, 1147, 1596]; // annotations-p.json standBox (fond px)
const STAND_WIDE: [number, number, number, number] = [678, 567, 2543, 1559]; // annotations-l.json standBox
const stand = (back: string, subject: string): Comp => ({
  tall: { layers: [{ role: "back", src: `/seuil/v4/${back}-p` }, { role: "subject", src: `/seuil/v4/${subject}-p` }], size: [1264, 2734], box: STAND_TALL, at: [0.5, 0.55] },
  wide: { layers: [{ role: "back", src: `/seuil/v4/${back}-l` }, { role: "subject", src: `/seuil/v4/${subject}-l` }], size: [3168, 1980], box: STAND_WIDE, at: [0.5, 0.55] },
});
const photo = (src: string, size: [number, number], at: [number, number] = [0.5, 0.5]): Comp => {
  const plate: Plate = { layers: [{ role: "flat", src }], size, at };
  return { tall: plate, wide: plate };
};
const LAQUE: Plate = { layers: [{ role: "laque" }, { role: "m" }], size: [1600, 1000] };

export const MENU_COMPS = {
  rouge: stand("rouge-fond", "rouge-sujet"),
  trait: stand("jour-fond", "trait"),
  bati: stand("jour-fond", "bati-sujet"),
  jour: stand("jour-fond", "jour-sujet"),
  /** The morning key of the film (kept for a page whose first screen takes it). */
  matin: stand("matin-fond", "matin-sujet"),
  portique: photo("/images/v4/portique", [2560, 1920], [0.5, 0.56]),
  entracte: photo("/images/v4/entracte", [2560, 1920]),
  empreinte: photo("/images/v4/empreinte", [2560, 1920]),
  ensemble: photo("/laboratoire/labo-ensemble", [1600, 1000]),
  matieres: photo("/laboratoire/labo-matieres", [1600, 1000]),
  accueil: photo("/laboratoire/labo-accueil", [1600, 1000]),
  laque: { tall: LAQUE, wide: LAQUE, red: true } as Comp,
  ...Object.fromEntries(ATELIER_FAMILIES.flatMap(f => f.ateliers).filter(a => a.slug !== "stands-salons")
    .map(a => ["atelier-" + a.slug, photo(a.art, a.art.includes("intendance") || a.art.includes("visibilite") ? [1080, 720] : [1280, 853])])),
} as Record<string, Comp>;

export type MenuRoomKey = "accueil" | "ateliers" | "etudes" | "laboratoire" | "maison" | "contact";
export type MenuEntry = {
  label: string;
  href: string;
  comp: string;
  /** One line after the bold label under the window. */
  caption: string;
  /** For search results. */
  kind: string;
  /** The delivery line shown under an atelier’s name. */
  line?: string;
  family?: string;
  /** Home chapter id (aria-current="location" when you are in it). */
  chapter?: string;
  slug?: string;
};
export type MenuRoom = {
  key: MenuRoomKey;
  label: string;
  href: string;
  comp: string;
  caption: string;
  /** The sub-index: chapters, the eight ateliers, studies, views; or one honest line. */
  subsTitle?: string;
  subs: MenuEntry[];
  note?: string;
  families?: boolean;
};

/** The pages that exist in this build (Header.tsx reads the app folder on the server). */
export type BuiltPages = { ateliers: boolean; recherches?: boolean; maison: boolean; projet: boolean };

/** The home’s chapters, each a deep link to an anchor that exists (« Le chapitrage », menu §3.3). */
export const HOME_CHAPTERS: MenuEntry[] = [
  { label: "Le seuil", chapter: "seuil", href: "/#seuil", comp: "rouge", caption: "Faire impression.", kind: "Chapitre de l’accueil" },
  // « Un projet, trois gestes. » (§9.8): the three gestures of the film, named as the visitor reads them (no numerals
  // in the chapter index, §9.10 rulings); their thread lines as captions.
  { label: "Écouter", chapter: "ecouter", href: "/#ecouter", comp: "matin", caption: "Tout commence par une conversation.", kind: "Chapitre de l’accueil" },
  { label: "Donner forme", chapter: "maison", href: "/#maison", comp: "trait", caption: "Puis vient le premier trait.", kind: "Chapitre de l’accueil" },
  { label: "Faire vivre", chapter: "montage", href: "/#montage", comp: "bati", caption: "Le jour\u00a0J, tout est en place.", kind: "Chapitre de l’accueil" },
  { label: "Huit ateliers", chapter: "ateliers", href: "/#ateliers", comp: "jour", caption: "Un métier pour un besoin précis.", kind: "Chapitre de l’accueil" },
  { label: "Trois études", chapter: "etudes", href: "/#etudes", comp: "portique", caption: "Une empreinte, une architecture, une mise en scène.", kind: "Chapitre de l’accueil" },
  { label: "Du papier à l’écran", chapter: "offre-web", href: "/#offre-web", comp: "empreinte", caption: "Le carton gaufré devient une fiche produit.", kind: "Chapitre de l’accueil" },
  { label: "Votre projet", chapter: "projet", href: "/#projet", comp: "laque", caption: "Quel est votre projet\u202f?", kind: "Chapitre de l’accueil" },
];

const STUDY_LINE: Record<string, string> = {
  "le-portique": "Architecture de stand",
  lentracte: "Scénographie",
  lempreinte: "Identité imprimée",
};

export function menuRooms(built: BuiltPages, onHome: boolean): MenuRoom[] {
  const ateliers: MenuEntry[] = ATELIER_FAMILIES.flatMap(f => f.ateliers.map(a => ({
    label: a.name, href: `/ateliers/${a.slug}/`, comp: a.slug === "stands-salons" ? "jour" : "atelier-" + a.slug,
    caption: a.delivery + ".", line: a.delivery, family: f.name, kind: "Atelier", slug: a.slug,
  })));
  const order = ["le-portique", "lentracte", "lempreinte"];
  const etudes: MenuEntry[] = order.map(slug => studies.find(s => s.slug === slug)).filter(Boolean).map(s => ({
    label: s!.name, href: `/recherches/${s!.slug}/`, comp: s!.slug === "le-portique" ? "portique" : s!.slug === "lentracte" ? "entracte" : "empreinte",
    caption: s!.material + ".", line: STUDY_LINE[s!.slug] ?? "", kind: "Étude", slug: s!.slug,
  }));
  const rooms: MenuRoom[] = [
    { key: "accueil", label: "Accueil", href: "/", comp: "rouge", caption: "Le stand de la Maison.", subsTitle: "Chapitres", subs: HOME_CHAPTERS },
    { key: "ateliers", label: "Les ateliers", href: built.ateliers ? "/ateliers/" : "/#ateliers", comp: "jour", caption: "Huit ateliers, un interlocuteur.", subs: ateliers, families: true },
    { key: "etudes", label: "Les études", href: built.recherches ? "/recherches/" : "/#etudes", comp: "portique", caption: "Trois études de création.", subsTitle: "Trois études", subs: etudes },
    { key: "laboratoire", label: "Le laboratoire", href: "/laboratoire/", comp: "ensemble", caption: "La maquette à manipuler.", subsTitle: "Trois vues", subs: [
      { label: "Ensemble", href: "/laboratoire/#ensemble", comp: "ensemble", caption: "Le stand entier, à tourner du bout des doigts.", kind: "Laboratoire" },
      { label: "Matières", href: "/laboratoire/#matieres", comp: "matieres", caption: "Laque rouge, porcelaine ivoire et laiton.", kind: "Laboratoire" },
      { label: "Accueil", href: "/laboratoire/#accueil", comp: "accueil", caption: "Le comptoir d’accueil.", kind: "Laboratoire" },
    ] },
  ];
  if (built.maison) rooms.push({ key: "maison", label: "La Maison", href: "/la-maison/", comp: "jour", caption: "Du premier croquis au jour J.", subs: [],
    note: "Du premier croquis au jour J, une seule maison dessine, fabrique et suit votre projet." });
  rooms.push({ key: "contact", label: "Contact", href: !onHome && built.projet ? "/projet/" : "/#projet", comp: "laque", caption: "Quel est votre projet\u202f?", subs: [],
    note: "Votre messagerie s’ouvre avec le message prêt. Rien n’est envoyé avant votre relecture." });
  return rooms;
}

/** Search vocabulary per atelier: the words of ateliers.json (titles and descriptions), folded. Nothing invented. */
export const MENU_SYNONYMS: Record<string, string> = {
  "stands-salons": "salon salons stand stands exposant dossier exposant plan 3d fabrication montage france etranger foire",
  evenement: "evenement evenements evenementiel soiree soirees lancement lancements convention conventions journee presse invites",
  ephemere: "pop-up popup pop up boutique ephemere corner corners showroom showrooms grand magasin hotel temporaire",
  intendance: "intendance logistique coordination chef de projet calendrier budget prestataires retroplanning",
  identite: "identite logo charte marque packaging papeterie imprimes carton invitation plateforme de marque",
  contenu: "photo photographie video film captation interviews montage linkedin instagram reseaux contenus",
  digital: "site sites web site vitrine e-commerce boutique en ligne application app applications crm outils metier",
  visibilite: "seo geo referencement google ads linkedin ads chatgpt perplexity ia visibilite campagnes mesure",
};

/** Fold for matching: no case, no accents, apostrophes as spaces. */
export const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[’']/g, " ");

export type SearchItem = { label: string; kind: string; href?: string; action?: "copy" | "cookies"; room: number; sub: number; words: string };

/** One index: rooms, the eight ateliers, three studies, the chapters, the cahier, and two actions. */
export function searchIndex(rooms: MenuRoom[]): SearchItem[] {
  const out: SearchItem[] = [];
  rooms.forEach((r, i) => {
    out.push({ label: r.label, kind: "Page", href: r.href, room: i, sub: -1, words: fold(r.label + " " + r.caption + " " + (r.note ?? "")) });
    r.subs.forEach((s, k) => out.push({
      label: s.label, kind: s.kind, href: s.href, room: i, sub: k,
      words: fold(s.label + " " + s.caption + " " + (s.line ?? "") + " " + (s.slug ? MENU_SYNONYMS[s.slug] ?? "" : "")),
    }));
  });
  Object.entries(LEGAL).forEach(([slug, title]) => out.push({ label: title, kind: "Le cahier", href: `/${slug}/`, room: -1, sub: -1,
    words: fold(title + (slug === "cgv" ? " cgv conditions vente" : "") + (slug === "mentions-legales" ? " editeur hebergeur siret" : "") + (slug === "confidentialite" ? " donnees rgpd vie privee" : "") + (slug === "cookies" ? " traceurs stockage" : "")) }));
  out.push({ label: "Crédits", kind: "Page", href: "/reperages/", room: -1, sub: -1, words: fold("credits references reperages auteurs") });
  const contact = rooms.findIndex(r => r.key === "contact");
  out.push({ label: "Copier l’adresse", kind: "Action", action: "copy", room: contact, sub: -1, words: fold("copier adresse e-mail mail courriel contact ecrire " + studioEmail) });
  out.push({ label: "Gérer les cookies", kind: "Action", action: "cookies", room: -1, sub: -1, words: fold("gerer cookies consentement traceurs") });
  return out;
}
