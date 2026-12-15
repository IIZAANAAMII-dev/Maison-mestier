import { crumbOf, reperes } from "./reperes";
import { offres } from "./offres";
import type { Metadata } from "next";
import { basePath, studies } from "./maison";
import { atelierFamilies, atelierPlate, plates, studioEmail } from "./pavillon";
import { atelierView, contexteMetier } from "../app/ateliers/[slug]/data";

/* ════════════════════════════════════════════════════════════════════════════════════════════════════════
   SEO of Maison Mestier (owner: add-seo · direction §9.6, v4/ideas/seo.md). One module for every page:
   - one editorial title per page for browser tabs, social cards and structured data;
   - `routeMetadata(route)`: canonical, fr-FR alternates, robots, Open Graph and Twitter with the designed card;
   - `identity`: the facts only the Maison can supply. null = not supplied: omitted from JSON-LD, never guessed;
   - the JSON-LD graph of each route (`routeGraph`), mounted once by components/seo/JsonLd.tsx in the layout.
   ════════════════════════════════════════════════════════════════════════════════════════════════════════ */

/** The production origin: maisonmestier.fr is live (verified on the Vercel project, 9 Dec 2026). NEXT_PUBLIC_SITE_URL
 * overrides it; without it, a build from Git must still never advertise the vercel.app copy as canonical. */
export const siteOrigin = (process.env.NEXT_PUBLIC_SITE_URL || "https://maisonmestier.fr").trim().replace(/\/+$/, "");
/** A Vercel preview, or any mirror (a basePath copy, a staging host) that sets NEXT_PUBLIC_NOINDEX=1: every page then
 * says noindex (vercel.json also sends X-Robots-Tag: noindex on every *.vercel.app host). */
export const noindexAll = process.env.VERCEL_ENV === "preview" ||
  /^(1|true|yes)$/i.test(process.env.NEXT_PUBLIC_NOINDEX ?? "");
export const siteName = "Maison Mestier";

/** Absolute URL on the primary origin. A basePath mirror canonicalises to the primary site. */
export function siteUrl(route: string) {
  const publicRoute = basePath && route.startsWith(basePath + "/") ? route.slice(basePath.length) : route;
  return new URL(publicRoute, siteOrigin).href;
}

/* ── Identity: supplied by the Maison, in writing. Never fill with a guess. ──────────────────────────────── */
export const identity = {
  legalName: null as string | null,            // raison sociale
  legalForm: null as string | null,            // SAS, SARL…
  siren: null as string | null,                // 9 digits → iso6523Code "0002:<siren>" (ICD 0002 = SIRENE)
  vatId: null as string | null,                // FR…
  address: null as null | { streetAddress: string; postalCode: string; addressLocality: string; addressCountry: "FR" },
  receivesVisitors: false,                     // true only if clients come to the address (then ProfessionalService)
  telephone: null as string | null,            // E.164, optional
  areaServed: ["France"],                     // /la-maison/ also mentions work abroad without naming countries
  sameAs: [] as string[],                      // LinkedIn, Instagram… profile URLs that exist
  publicationDirector: null as string | null,
  logo: "/og/logo-512.png",                    // until the Maison names its official logo for search
};
/** The cahier pages are indexed (and listed in the sitemap) only once the legal facts are supplied. */
export const identityComplete = () => Boolean(identity.legalName && identity.siren && identity.publicationDirector);

/* ── Titres et descriptions propres à chaque page ──────────────────────────────────────────── */
type Seo = { title: string; description: string };
export const SEO: Record<string, Seo> = {
  "/": { title: "Maison Mestier, agence de marketing et d’événementiel", description: "Basée en Provence, Maison Mestier conçoit vos stands de salon, crée vos sites web et organise vos ouvertures de boutiques et lancements de produits." },
  "/marque/": { title: "Identité visuelle et création de marque", description: "Du logo brodé sur une veste au décor du stand, Maison Mestier décline votre identité sur vos emballages, vos photos, vos vidéos et votre site." },
  "/comment-nous-travaillons/": { title: "Comment Maison Mestier accompagne votre projet", description: "Après un premier échange, vous recevez un calendrier et trois options de budget. La même personne suit votre projet et coordonne les partenaires." },
  "/industrie-sante-hardware-software/": { title: "Salons et sites web pour l’industrie et la santé", description: "Maison Mestier prépare vos démonstrations de matériel et de logiciels sur les salons professionnels, puis prolonge la présentation sur votre site." },
  "/luxe-mode-art-de-vivre/": { title: "Showrooms et lancements pour la mode et le luxe", description: "Pour présenter votre collection, Maison Mestier organise les journées presse, aménage le showroom et crée votre boutique en ligne." },
  "/ateliers/": { title: "Les quatre ateliers de Maison Mestier", description: "Vous préparez un salon, une boutique en ligne, une ouverture ou un lancement ? Découvrez comment les quatre ateliers de Maison Mestier travaillent ensemble." },
  "/ateliers/salons/": { title: "Conception et montage de stands de salon sur mesure", description: "Du plan 3D au montage sur place, Maison Mestier conçoit votre stand et son mobilier, prépare le dossier exposant et organise le suivi des contacts." },
  "/ateliers/lancements/": { title: "Lancements de produits et relations presse", description: "Maison Mestier organise vos soirées de lancement, de la visite des lieux à la régie le jour J, et suit les échanges avec les journalistes." },
  "/ateliers/lieux/": { title: "Ouverture de boutiques, de showrooms et d’hôtels", description: "Maison Mestier dessine le mobilier, modélise votre espace en 3D et prépare avec vos équipes l’ouverture de votre boutique, showroom ou hôtel." },
  "/ateliers/intendance/": { title: "Coordination de vos ateliers et calendrier de projet", description: "Une interlocutrice pour préparer vos décisions, le calendrier et les passages entre équipes. Découvrez la méthode de Maison Mestier pour un atelier ou plusieurs." },
  "/ateliers/identite/": { title: "Identité visuelle, du carton d’invitation à l’écran", description: "Du carton d’invitation au stand et au site, découvrez comment la Maison décline votre identité et prépare les fichiers avec les partenaires du projet." },
  "/ateliers/contenu/": { title: "Photo et film pour votre projet de marque", description: "Préparer les prises de vue d’un stand, d’un produit ou d’un lancement avec les partenaires image. Les formats, les usages et les dates se décident avant le tournage." },
  "/ateliers/digital/": { title: "Création de sites web et d’applications sur mesure", description: "Maison Mestier crée des sites vitrines, boutiques en ligne et applications reliés à vos logiciels. L’équipe s’occupe aussi de votre référencement sur Google." },
  "/ateliers/visibilite/": { title: "Référencement et visibilité de votre site", description: "Le référencement dans l’atelier Digital. Questions des acheteurs, fiches produits, liens utiles et mesure des demandes à partir des données disponibles." },
  "/recherches/": { title: "Études de création de Maison Mestier", description: "Trois études en papier, laiton et tissu pour découvrir comment la Maison dessine un stand, met en scène un lieu et imprime un monogramme." },
  "/recherches/le-portique/": { title: "Le portique, maquette de stand en papier", description: "Une feuille de papier ivoire pliée repose sur de fines tiges de laiton. Cette maquette explore la place de l’accueil sur un stand de salon." },
  "/recherches/lentracte/": { title: "L’entracte, étude de scénographie", description: "Une tenture vert sombre s’ouvre sur une maquette de papier et de laiton. L’étude montre comment guider le regard des invités à leur arrivée." },
  "/recherches/lempreinte/": { title: "L’empreinte, étude de gaufrage sur papier", description: "Une matrice de laiton donne du relief au monogramme de Maison Mestier. Observez le grain du papier ivoire et les ombres du gaufrage." },
  "/laboratoire/": { title: "La maquette 3D du stand de Maison Mestier", description: "Explorez le stand en trois dimensions dans votre navigateur. Faites tourner la maquette pour voir le portique, le comptoir et le mur d’image." },
  "/la-maison/": { title: "L’équipe de Maison Mestier", description: "Anne-Laure, fondatrice de Maison Mestier, raconte ses premiers salons. Découvrez le travail de Léa, chargée de création, et de notre développeur web." },
  "/projet/": { title: "Parler de votre projet à Maison Mestier", description: "Indiquez le lieu, la date et ce que vous préparez, ou écrivez directement à Maison Mestier. L’équipe vous répond sous 24 à 48 heures." },
  "/reperages/": { title: "Crédits et références du site", description: "Les références qui ont nourri le site de Maison Mestier et les noms de leurs auteurs." },
  "/mentions-legales/": { title: "Mentions légales de Maison Mestier", description: "Retrouvez les coordonnées de l’éditeur du site Maison Mestier, de la directrice de la publication et de l’hébergeur." },
  "/confidentialite/": { title: "Politique de confidentialité", description: "Comment Maison Mestier traite vos données quand vous consultez le site ou contactez l’équipe, et comment exercer vos droits." },
  "/cgv/": { title: "Conditions générales de vente", description: "Les conditions générales de vente des prestations de Maison Mestier." },
  "/cookies/": { title: "Gestion des cookies", description: "Consultez les informations stockées dans votre navigateur et modifiez votre choix concernant la mesure d’audience." },
};
SEO["/maison/"] = SEO["/la-maison/"]; // the lead’s brief names /maison/, the direction /la-maison/: whichever ships
export const notFoundTitle = "Rien n’est monté à cette adresse";

export const siteTitle = SEO["/"].title;
export const siteDescription = SEO["/"].description;

/** Routes never indexed: the credits (other studios’ work), the 404, the kit; the cahier until identityComplete();
 *  and (8 Dec. 2026) the pages the plan keeps out of the menus and of the sitemap (app/sitemap.ts): /laboratoire/
 *  answered « index, follow » with no link pointing to it, a page a search engine could list though the site hides
 *  it. Remove it from HIDDEN_ROUTES the day it is linked again (and list it in the sitemap). */
const CAHIER_ROUTES = ["/mentions-legales/", "/confidentialite/", "/cgv/", "/cookies/"];
const HIDDEN_ROUTES = ["/laboratoire/"];
export const isIndexable = (route: string) =>
  !noindexAll && route !== "/reperages/" && !HIDDEN_ROUTES.includes(route) &&
  (!CAHIER_ROUTES.includes(route) || identityComplete());

/* ── The share cards (public/og/, 1200 × 630 JPEG, made by components/seo/og-cards.mjs) ─────────────── */
const nbsp = " ";
const atelierName = (slug: string) => atelierPlate[slug]?.name ?? slug;
const CARD_ALT: Record<string, string> = {
  accueil: `Le stand de la Maison dans son studio rouge, sous le titre «${nbsp}L’art du bien fait.${nbsp}»`,
  ateliers: "Quatre ateliers Maison Mestier : Salons, Digital, Lieux et Lancements.",
  recherches: "Trois études. La maquette de papier du portique sur son socle de pierre, Maison Mestier",
  laboratoire: `Le laboratoire de Maison Mestier${nbsp}: la maquette du stand dans son studio de jour`,
  "la-maison": `La Maison, Maison Mestier${nbsp}: le monogramme gaufré dans un papier ivoire`,
  projet: `«${nbsp}Quel est votre projet${nbsp}?${nbsp}», Maison Mestier`,
  reperages: "Crédits et références, Maison Mestier",
  perdu: "Rien n’est monté à cette adresse, Maison Mestier",
  "cahier-mentions-legales": "Mentions légales, Maison Mestier",
  "cahier-confidentialite": "Politique de confidentialité, Maison Mestier",
  "cahier-cgv": "Conditions générales de vente, Maison Mestier",
  "cahier-cookies": "Cookies et stockage du navigateur, Maison Mestier",
};
const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1); // after « : », French takes a lowercase
for (const slug of Object.keys(atelierPlate)) CARD_ALT["atelier-" + slug] = `${atelierName(slug)}, l’atelier de Maison Mestier${nbsp}: ${lower(atelierPlate[slug].window.alt)}`;
for (const s of studies) CARD_ALT["etude-" + s.slug] = `${s.name}, étude de création de Maison Mestier${nbsp}: ${lower(s.alt)}`;

/** The card of a route (one per page type, the v4 look: porcelain, lacquer, night, Newsreader). */
export function cardOf(route: string) {
  const [, a, b] = route.split("/");
  if (route === "/") return "accueil";
  if (a === "ateliers") return b ? "atelier-" + b : "ateliers";
  if (a === "recherches") return b ? "etude-" + b : "recherches";
  if (a === "maison" || a === "la-maison") return "la-maison";
  if (CAHIER_ROUTES.includes(route)) return "cahier-" + a;
  if (a === "laboratoire" || a === "projet" || a === "reperages") return a;
  return "accueil";
}
export function cardImage(card: string) {
  return { url: siteUrl(`/og/${card}.jpg`), width: 1200, height: 630, type: "image/jpeg", alt: CARD_ALT[card] ?? CARD_ALT.accueil };
}

/* ── Metadata ───────────────────────────────────────────────────────────────────────────────────────── */
// Le nom du site figure déjà dans og:site_name. Chaque titre se lit tel quel.
type PageMetadata = {
  route: string;
  title: string;
  description: string;
  /** A card name of public/og/ (defaults to the route’s card). */
  card?: string;
  /** Legacy: an explicit image. Prefer `card` (a designed 1200 × 630 JPEG). */
  image?: { url: string; alt: string; width?: number; height?: number };
  index?: boolean;
};

export function pageMetadata({ route, title, description, card, image, index = true }: PageMetadata): Metadata {
  const canonical = siteUrl(route);
  const indexed = index && !noindexAll;
  const artwork = image && !card ? { ...image, url: siteUrl(image.url) } : cardImage(card ?? cardOf(route));
  return {
    title: { absolute: title },
    description,
    alternates: { canonical, languages: { "fr-FR": canonical, "x-default": canonical } },
    robots: {
      index: indexed,
      follow: true,
      googleBot: { index: indexed, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
    },
    openGraph: {
      type: "website",
      locale: "fr_FR",
      siteName,
      title,
      description,
      url: canonical,
      images: [artwork],
    },
    twitter: { card: "summary_large_image", title, description, images: [artwork] },
  };
}

/** Every page’s metadata from the table: `export const metadata = routeMetadata("/laboratoire/")`. */
export function routeMetadata(route: string): Metadata {
  const seo = SEO[route];
  if (!seo) throw new Error(`lib/seo: no title and description for ${route} (add it to SEO)`);
  return pageMetadata({ route, title: seo.title, description: seo.description, index: isIndexable(route) });
}

/** Site-wide defaults (app/layout.tsx): the default title, the default card, verification tokens from the env. */
export const layoutMetadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: siteTitle,
  description: siteDescription,
  applicationName: siteName,
  publisher: siteName,
  formatDetection: { telephone: false, email: false, address: false },
  robots: noindexAll ? { index: false, follow: true } : { index: true, follow: true },
  openGraph: { type: "website", locale: "fr_FR", siteName, images: [cardImage("accueil")] },
  twitter: { card: "summary_large_image", images: [cardImage("accueil")] },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION } : undefined,
  },
};

/* ── JSON-LD: one graph per page, nodes linked by @id. Nothing invented: unknown facts are omitted. ────── */
type Node = Record<string, unknown>;
const ORG = siteUrl("/#organisation");
const SITE = siteUrl("/#site");
const clean = <T,>(o: T): T => JSON.parse(JSON.stringify(o)); // drops undefined

export const organizationNode = (): Node => clean({
  "@type": identity.address && identity.receivesVisitors ? ["Organization", "ProfessionalService"] : "Organization",
  "@id": ORG,
  name: siteName,
  url: siteUrl("/"),
  logo: { "@type": "ImageObject", "@id": siteUrl("/#logo"), url: siteUrl(identity.logo), contentUrl: siteUrl(identity.logo), width: 512, height: 512, caption: siteName },
  image: { "@id": siteUrl("/#logo") },
  description: siteDescription,
  email: studioEmail,
  founder: {
    "@type": "Person", "@id": siteUrl("/la-maison/#maison-histoire"),
    name: "Anne-Laure Pageault", givenName: "Anne-Laure", familyName: "Pageault", jobTitle: "Fondatrice",
  },
  legalName: identity.legalName ?? undefined,
  vatID: identity.vatId ?? undefined,
  iso6523Code: identity.siren ? "0002:" + identity.siren : undefined,
  telephone: identity.telephone ?? undefined,
  address: identity.address ? { "@type": "PostalAddress", ...identity.address } : undefined,
  areaServed: identity.areaServed.length ? identity.areaServed : undefined,
  sameAs: identity.sameAs.length ? identity.sameAs : undefined,
  knowsAbout: ["Stands de salon sur mesure", "Création de sites et d’applications", "Référencement naturel",
    "Ouverture de boutiques, de showrooms et d’hôtels", "Pop-up stores", "Lancements de produit et soirées", "Relations presse", "Identité de marque"],
});

export const websiteNode = (): Node => ({
  "@type": "WebSite", "@id": SITE, url: siteUrl("/"), name: siteName, inLanguage: "fr-FR", publisher: { "@id": ORG },
});

type PageType = "WebPage" | "CollectionPage" | "AboutPage" | "ContactPage";
const pageNode = (route: string, type: PageType = "WebPage", extra: Node = {}): Node => {
  const seo = SEO[route];
  return clean({
    "@type": type, "@id": siteUrl(route) + "#page", url: siteUrl(route),
    name: seo?.title, description: seo?.description, inLanguage: "fr-FR",
    isPartOf: { "@id": SITE }, publisher: { "@id": ORG },
    primaryImageOfPage: { "@type": "ImageObject", url: cardImage(cardOf(route)).url, width: 1200, height: 630 },
    ...extra,
  });
};
const breadcrumbNode = (route: string, trail: [string, string][]): Node => ({
  "@type": "BreadcrumbList", "@id": siteUrl(route) + "#fil",
  itemListElement: trail.map(([name, r], i) => ({ "@type": "ListItem", position: i + 1, name, item: siteUrl(r) })),
});
const serviceId = (slug: string) => siteUrl(`/ateliers/${slug}/`) + "#service";
const serviceNode = (slug: string): Node => {
  const route = `/ateliers/${slug}/`;
  return clean({
    "@type": "Service", "@id": serviceId(slug), name: SEO[route]?.title ?? atelierName(slug),
    alternateName: atelierName(slug), serviceType: atelierPlate[slug]?.family,
    description: SEO[route]?.description, url: siteUrl(route), mainEntityOfPage: { "@id": siteUrl(route) + "#page" },
    image: cardImage("atelier-" + slug).url, provider: { "@id": ORG },
    areaServed: identity.areaServed.length ? identity.areaServed : undefined,
  });
};
const faqNode = (slug: string): Node | null => {
  if (slug !== "salons") return null;
  const view = atelierView(slug);
  if (!view?.faq?.length) return null;
  return {
    "@type": "FAQPage",
    "@id": siteUrl(`/ateliers/${slug}/`) + "#faq",
    inLanguage: "fr-FR",
    mainEntity: view.faq.map(f => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
};
const studyId = (slug: string) => siteUrl(`/recherches/${slug}/`) + "#etude";
const studyNode = (slug: string): Node | null => {
  const s = studies.find(x => x.slug === slug);
  if (!s) return null;
  const guide = contexteMetier(s.workshop)?.guide; // a former atelier (identite…) now lives on its guide page, as in Etude.tsx
  return clean({
    "@type": "CreativeWork", "@id": studyId(slug), name: s.name, description: s.intro, url: siteUrl(`/recherches/${slug}/`),
    genre: plates.find(p => p.slug === slug)?.category, material: s.material, inLanguage: "fr-FR",
    image: cardImage("etude-" + slug).url, creator: { "@id": ORG }, publisher: { "@id": ORG },
    about: { "@id": guide ? siteUrl(guide.route) + "#page" : serviceId(s.workshop) }, mainEntityOfPage: { "@id": siteUrl(`/recherches/${slug}/`) + "#page" },
  });
};

/** Which optional routes exist (the server wrapper of JsonLd reads the app folder and passes this down). */
export type Routes = { ateliers: boolean; recherches: boolean; maison: string | null; projet: boolean };
export const atelierOrder = atelierFamilies.flatMap(f => f.slugs); // the home order, everywhere
/** The house order of the études (app/recherches/[slug]/data.ts ETUDE_ORDER: « Étude 1 sur 3 » is Le portique). */
export const studyOrder = ["le-portique", "lentracte", "lempreinte"].map(slug => studies.find(s => s.slug === slug)!).filter(Boolean);

const normalise = (pathname: string) => {
  const p = (pathname || "/").split(/[?#]/)[0];
  return p.endsWith("/") ? p : p + "/";
};

/** The JSON-LD graph of one route: Organization + WebSite everywhere, then the page’s own nodes. */
export function routeGraph(pathname: string, routes: Routes): Node[] {
  const route = normalise(pathname);
  const graph: Node[] = [organizationNode(), websiteNode()];
  const home: [string, string] = ["Accueil", "/"];
  const [, a, b] = route.split("/");
  const crumb = (trail: [string, string][]) => breadcrumbNode(route, [home, ...trail]);
  const withCrumb = (page: Node, trail: [string, string][]) => [{ ...page, breadcrumb: { "@id": siteUrl(route) + "#fil" } }, crumb(trail)];

  if (route === "/") {
    graph.push(pageNode("/", "WebPage", { about: { "@id": ORG }, mainEntity: { "@id": ORG } }));
  } else if (a === "ateliers" && !b) {
    graph.push(...withCrumb(pageNode(route, "CollectionPage", { mainEntity: { "@id": siteUrl(route) + "#liste" } }), [["Les ateliers", route]]));
    graph.push({ "@type": "ItemList", "@id": siteUrl(route) + "#liste", numberOfItems: offres.length,
      itemListElement: offres.map(({ slug, label }, i) => ({ "@type": "ListItem", position: i + 1, url: siteUrl(`/ateliers/${slug}/`), name: label })) });
    graph.push(...offres.map(({ slug }) => serviceNode(slug)));
  } else if (a === "ateliers" && atelierPlate[b]) {
    const parent: [string, string][] = routes.ateliers ? [["Les ateliers", "/ateliers/"]] : [];
    const guide = contexteMetier(b)?.guide;
    const subject = guide ? { about: { "@id": siteUrl(guide.route) + "#page" } } : { mainEntity: { "@id": serviceId(b) } };
    graph.push(...withCrumb(pageNode(route, "WebPage", subject), [...parent, [atelierName(b), route]]));
    if (!guide) graph.push(serviceNode(b));
    const faq = faqNode(b);
    if (faq) graph.push(faq);
  } else if (a === "recherches" && !b) {
    graph.push(...withCrumb(pageNode(route, "CollectionPage", { mainEntity: { "@id": siteUrl(route) + "#liste" } }), [["Les études", route]]));
    graph.push({ "@type": "ItemList", "@id": siteUrl(route) + "#liste", numberOfItems: studyOrder.length,
      itemListElement: studyOrder.map((s, i) => ({ "@type": "ListItem", position: i + 1, url: siteUrl(`/recherches/${s.slug}/`), name: s.name })) });
  } else if (a === "recherches" && studies.some(s => s.slug === b)) {
    const s = studies.find(x => x.slug === b)!;
    const parent: [string, string][] = routes.recherches ? [["Les études", "/recherches/"]] : [];
    graph.push(...withCrumb(pageNode(route, "WebPage", { mainEntity: { "@id": studyId(b) } }), [...parent, [s.name, route]]));
    const study = studyNode(b);
    if (study) graph.push(study);
  } else if (route === "/laboratoire/") {
    graph.push(...withCrumb(pageNode(route, "WebPage", { about: { "@id": serviceId("salons") } }), [["Le laboratoire", route]]));
  } else if ((route === "/la-maison/" || route === "/maison/") && routes.maison === route) {
    graph.push(...withCrumb(pageNode(route, "AboutPage", {
      about: { "@id": ORG }, mainEntity: { "@id": ORG }, mentions: [
        { "@id": siteUrl("/la-maison/#maison-histoire") },
        { "@type": "Person", "@id": siteUrl("/la-maison/#maison-lea"), name: "Léa Nicaise", jobTitle: "Chargée de création" },
      ],
    }), [["La Maison", route]]));
  } else if (route === "/projet/" && routes.projet) {
    graph.push(...withCrumb(pageNode(route, "ContactPage", { about: { "@id": ORG } }), [["Votre projet", route]]));
  } else if (route === "/reperages/") {
    graph.push(...withCrumb(pageNode(route), [["Crédits", route]]));
  } else if (reperes.some(repere => route === "/" + repere.slug + "/")) {
    const repere = reperes.find(r => route === "/" + r.slug + "/")!;
    graph.push(...withCrumb(pageNode(route), [[crumbOf(repere), route]]));
  } else if (CAHIER_ROUTES.includes(route)) {
    graph.push(...withCrumb(pageNode(route), [[SEO[route].title, route]]));
  }
  return graph;
}

/** The script body: `<` escaped, as the Next JSON-LD guide asks. */
export const graphJson = (graph: Node[]) =>
  JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");

/** @deprecated The graph is now mounted once in the layout (components/seo/JsonLd.tsx). This empty graph keeps
 * app/page.tsx’s inline script valid until seuil removes it; the integrator deletes this export afterwards. */
export const siteJsonLd = graphJson([]);
