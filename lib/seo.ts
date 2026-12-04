import { reperes } from "./reperes";
import { offres } from "./offres";
import type { Metadata } from "next";
import { basePath, studies } from "./maison";
import { atelierFamilies, atelierPlate, plates, studioEmail } from "./pavillon";
import { atelierView, contexteMetier } from "../app/ateliers/[slug]/data";

/* ════════════════════════════════════════════════════════════════════════════════════════════════════════
   SEO of Maison Mestier (owner: add-seo · direction §9.6, v4/ideas/seo.md). One module for every page:
   - the titles and descriptions of §9.6, byte for byte (French typography: U+202F before « : ; ! ? »);
   - `routeMetadata(route)`: canonical, fr-FR alternates, robots, Open Graph and Twitter with the designed card;
   - `identity`: the facts only the Maison can supply. null = not supplied: omitted from JSON-LD, never guessed;
   - the JSON-LD graph of each route (`routeGraph`), mounted once by components/seo/JsonLd.tsx in the layout.
   ════════════════════════════════════════════════════════════════════════════════════════════════════════ */

/** The production origin. Set NEXT_PUBLIC_SITE_URL in Vercel (Production) the day the domain is live. */
export const siteOrigin = "https://maisonmestier.fr";
// Only a build explicitly intended for the live domain may be indexed.
const intendedOrigin = (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim().replace(/\/+$/, "");
export const noindexAll = process.env.VERCEL_ENV === "preview" || intendedOrigin !== siteOrigin ||
  /^(1|true|yes)$/i.test(process.env.NEXT_PUBLIC_NOINDEX ?? "");
export const siteName = "Maison Mestier";
const SUFFIX = " · " + siteName;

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
  areaServed: [] as string[],                  // only what the Maison confirms
  sameAs: [] as string[],                      // LinkedIn, Instagram… profile URLs that exist
  publicationDirector: null as string | null,
  logo: "/og/logo-512.png",                    // until the Maison names its official logo for search
};
/** The cahier pages are indexed (and listed in the sitemap) only once the legal facts are supplied. */
export const identityComplete = () => Boolean(identity.legalName && identity.siren && identity.publicationDirector);

/* ── Titles and descriptions (direction §9.6, byte for byte) ──────────────────────────────────────────── */
type Seo = { title: string; description: string };
export const SEO: Record<string, Seo> = {
  // (the H1 ends with a period; the <title> does not: « … art de vivre · Maison Mestier », never « …. · »)
  ...Object.fromEntries(reperes.map(r => ["/" + r.slug + "/", { title: r.title.replace(/\.$/, ""), description: r.intro }])),
  "/": { title: "Maison Mestier · Salons, sites, lieux et lancements, de A à Z", description: "Maison de communication : stands de salon sur mesure, événements, pop-up stores, identité visuelle, sites web et applications, du croquis au jour J." },
  "/marque/": { title: "Identité de marque, packaging, photo et vidéo · Maison Mestier", description: "De l’invitation au stand et à l’écran, découvrez comment la Maison travaille les signes, les images et les supports de votre projet." },
  "/comment-nous-travaillons/": { title: "Comment nous travaillons · Une extension de vos équipes · Maison Mestier", description: "Un premier échange de vingt minutes, trois options de budget et une interlocutrice pour suivre les décisions et les livrables de votre projet." },
  "/ateliers/": { title: "Salons, digital, lieux et lancements", description: "Comparez quatre ateliers pour exposer sur un salon, créer un service en ligne, ouvrir un lieu ou préparer un lancement. Découvrez ce que votre équipe reçoit." },
  "/ateliers/stands-salons/": { title: "Stand de salon sur mesure, en France et à l’étranger · Maison Mestier", description: "Conception, fabrication et montage de stands sur mesure, en France et à l’étranger. Plan 3D, dossier exposant, chef de projet sur place, contacts relancés." },
  "/ateliers/evenement/": { title: "Lancements, soirées et relations presse", description: "Lancements de produit, soirées clients, conventions et journées presse. Un objectif, des invités et une feuille de régie pour coordonner l’accueil, les interventions et les suites presse." },
  "/ateliers/ephemere/": { title: "Ouvrir ou rénover une boutique, un showroom, un hôtel, un pop-up · Maison Mestier", description: "Ouverture et réouverture de boutiques, showrooms, hôtels et pop-up : façade, circulation, équipe et expérience de service." },
  "/ateliers/intendance/": { title: "Coordination de vos ateliers et calendrier de projet", description: "Une interlocutrice pour préparer vos décisions, le calendrier et les passages entre équipes. Découvrez la méthode de Maison Mestier pour un atelier ou plusieurs." },
  "/ateliers/identite/": { title: "Identité visuelle, du carton d’invitation à l’écran", description: "Du carton d’invitation au stand et au site, découvrez comment la Maison décline votre identité et prépare les fichiers avec les partenaires du projet." },
  "/ateliers/contenu/": { title: "Photo et film pour votre projet de marque", description: "Préparer les prises de vue d’un stand, d’un produit ou d’un lancement avec les partenaires image. Les formats, les usages et les dates se décident avant le tournage." },
  "/ateliers/digital/": { title: "Création de sites, applications, SEO et GEO", description: "Sites vitrines, boutiques en ligne et applications web ou mobiles sur mesure, reliés à votre CRM ou à vos outils métier, du parcours à la mise en ligne." },
  "/ateliers/visibilite/": { title: "Référencement et visibilité de votre site", description: "Le référencement dans l’atelier Digital. Questions des acheteurs, fiches produits, liens utiles et mesure des demandes à partir des données disponibles." },
  "/recherches/": { title: "Trois études de création · Maison Mestier", description: "Le portique, L’entracte, L’empreinte : trois études de création de la Maison, en architecture de stand, scénographie et identité imprimée." },
  "/recherches/le-portique/": { title: "Le portique, étude de stand en papier et laiton", description: "Une feuille devient architecture : un toit de papier ivoire plié sur de fines tiges de laiton, posé sur un socle de pierre. Une étude de création." },
  "/recherches/lentracte/": { title: "L’entracte, étude de scénographie événementielle", description: "Une tenture vert sombre s’écarte sur une architecture de papier et de laiton : une étude sur le moment où un lieu devient un rendez-vous." },
  "/recherches/lempreinte/": { title: "L’empreinte, étude d’identité imprimée et gaufrage", description: "Un monogramme gaufré, une matrice de laiton, un papier au grain sensible : une étude d’identité imprimée où la marque se découvre par la matière." },
  "/laboratoire/": { title: "Le laboratoire, la maquette 3D du stand · Maison Mestier", description: "La maquette du stand de la Maison, à tourner du bout des doigts : le portique laqué, le comptoir d’accueil et le mur d’image, en 3D dans le navigateur." },
  "/la-maison/": { title: "La Maison, du premier croquis au jour J · Maison Mestier", description: "Une maison de communication où la même personne suit votre projet du croquis au montage : direction artistique, développement, direction de projet." },
  "/projet/": { title: "Parlons de votre projet · Maison Mestier", description: "Choisissez les ateliers qui vous concernent et décrivez votre projet en deux lignes : votre messagerie s’ouvre avec le message prêt." },
  "/reperages/": { title: "Crédits et références · Maison Mestier", description: "Les références qui ont nourri le site de Maison Mestier, avec leurs auteurs." },
  "/mentions-legales/": { title: "Mentions légales · Maison Mestier", description: "Ce que la loi demande d’afficher, et qui fait ce site : éditeur, directeur de la publication, hébergeur et contact de Maison Mestier." },
  "/confidentialite/": { title: "Politique de confidentialité · Maison Mestier", description: "Ce que ce site fait de vos données, et ce qu’il ne fait pas : aucune mesure d’audience, aucun envoi à un serveur, un brouillon gardé le temps de la visite." },
  "/cgv/": { title: "Conditions générales de vente · Maison Mestier", description: "Les conditions générales de vente des prestations de Maison Mestier." },
  "/cookies/": { title: "Cookies et stockage du navigateur · Maison Mestier", description: "Ce que ce site garde dans votre navigateur : aucun cookie de suivi, seulement un brouillon de formulaire et quelques repères de visite, listés un par un." },
};
SEO["/maison/"] = SEO["/la-maison/"]; // the lead’s brief names /maison/, the direction /la-maison/: whichever ships
/** The 404’s title, without the suffix (the layout’s template adds « · Maison Mestier »). */
export const notFoundTitle = "Rien n’est monté à cette adresse";

export const siteTitle = SEO["/"].title;
export const siteDescription = SEO["/"].description;

/** Routes never indexed: the credits (other studios’ work), the 404, the kit; the cahier until identityComplete(). */
const CAHIER_ROUTES = ["/mentions-legales/", "/confidentialite/", "/cgv/", "/cookies/"];
export const isIndexable = (route: string) =>
  !noindexAll && route !== "/reperages/" && (!CAHIER_ROUTES.includes(route) || identityComplete());

/* ── The share cards (public/og/, 1200 × 630 JPEG, made by components/seo/og-cards.mjs) ─────────────── */
const nbsp = " ";
const atelierName = (slug: string) => atelierPlate[slug]?.name ?? slug;
const CARD_ALT: Record<string, string> = {
  accueil: `Le stand de la Maison dans son studio rouge, sous le titre «${nbsp}Faire impression.${nbsp}»`,
  ateliers: "Quatre ateliers Maison Mestier : Salons, Digital, Lieux et Lancements.",
  recherches: "Trois études. La maquette de papier du portique sur son socle de pierre, Maison Mestier",
  laboratoire: `Le laboratoire de Maison Mestier${nbsp}: la maquette du stand dans son studio de jour`,
  "la-maison": `La Maison, Maison Mestier${nbsp}: le monogramme gaufré dans un papier ivoire`,
  projet: "Parlons de votre projet, Maison Mestier",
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
const ogTitle = (title: string) => (title.endsWith(SUFFIX) ? title.slice(0, -SUFFIX.length) : title);
/** The suffix rule: « · Maison Mestier » only when the brand is absent and the whole stays ≤ 60 characters. */
export const withSuffix = (title: string) => (title.includes(siteName) || (title + SUFFIX).length > 60 ? title : title + SUFFIX);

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
  const fullTitle = withSuffix(title);
  const artwork = image && !card ? { ...image, url: siteUrl(image.url) } : cardImage(card ?? cardOf(route));
  return {
    title: { absolute: fullTitle },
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
      title: ogTitle(fullTitle),
      description,
      url: canonical,
      images: [artwork],
    },
    twitter: { card: "summary_large_image", title: ogTitle(fullTitle), description, images: [artwork] },
  };
}

/** Every page’s metadata from the table: `export const metadata = routeMetadata("/laboratoire/")`. */
export function routeMetadata(route: string): Metadata {
  const seo = SEO[route];
  if (!seo) throw new Error(`lib/seo: no title and description for ${route} (add it to SEO)`);
  return pageMetadata({ route, title: seo.title, description: seo.description, index: isIndexable(route) });
}

/** Site-wide defaults (app/layout.tsx): the template, the default card, verification tokens from the env. */
export const layoutMetadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: { default: siteTitle, template: "%s" + SUFFIX },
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
  legalName: identity.legalName ?? undefined,
  vatID: identity.vatId ?? undefined,
  iso6523Code: identity.siren ? "0002:" + identity.siren : undefined,
  telephone: identity.telephone ?? undefined,
  address: identity.address ? { "@type": "PostalAddress", ...identity.address } : undefined,
  areaServed: identity.areaServed.length ? identity.areaServed : undefined,
  sameAs: identity.sameAs.length ? identity.sameAs : undefined,
  knowsAbout: ["Stands de salon", "Scénographie événementielle", "Boutiques éphémères", "Identité visuelle",
    "Création de sites web", "Applications web et mobiles", "Référencement naturel", "Photographie et film de marque"],
});

export const websiteNode = (): Node => ({
  "@type": "WebSite", "@id": SITE, url: siteUrl("/"), name: siteName, inLanguage: "fr-FR", publisher: { "@id": ORG },
});

type PageType = "WebPage" | "CollectionPage" | "AboutPage" | "ContactPage";
const pageNode = (route: string, type: PageType = "WebPage", extra: Node = {}): Node => {
  const seo = SEO[route];
  return clean({
    "@type": type, "@id": siteUrl(route) + "#page", url: siteUrl(route),
    name: seo ? ogTitle(seo.title) : undefined, description: seo?.description, inLanguage: "fr-FR",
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
  const view = atelierView(slug);
  return clean({
    "@type": "Service", "@id": serviceId(slug), name: atelierName(slug), serviceType: atelierPlate[slug]?.family,
    description: SEO[`/ateliers/${slug}/`]?.description, url: siteUrl(`/ateliers/${slug}/`),
    image: cardImage("atelier-" + slug).url, provider: { "@id": ORG }, inLanguage: "fr-FR",
    areaServed: identity.areaServed.length ? identity.areaServed : undefined,
    serviceOutput: view?.receive?.length ? view.receive.join(" · ") : undefined,
    hasOfferCatalog: view?.receive?.length ? {
      "@type": "OfferCatalog",
      name: `Livrables — ${atelierName(slug)}`,
      itemListElement: view.receive.map(r => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: r } })),
    } : undefined,
  });
};
const faqNode = (slug: string): Node | null => {
  if (slug !== "stands-salons") return null;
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
  return clean({
    "@type": "CreativeWork", "@id": studyId(slug), name: s.name, description: s.intro, url: siteUrl(`/recherches/${slug}/`),
    genre: plates.find(p => p.slug === slug)?.category, material: s.material, inLanguage: "fr-FR",
    image: cardImage("etude-" + slug).url, creator: { "@id": ORG }, publisher: { "@id": ORG },
    about: { "@id": serviceId(s.workshop) }, mainEntityOfPage: { "@id": siteUrl(`/recherches/${slug}/`) + "#page" },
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
    graph.push(...withCrumb(pageNode(route, "WebPage", { about: { "@id": serviceId("stands-salons") } }), [["Le laboratoire", route]]));
  } else if ((route === "/la-maison/" || route === "/maison/") && routes.maison === route) {
    graph.push(...withCrumb(pageNode(route, "AboutPage", {
      about: { "@id": ORG }, mainEntity: { "@id": ORG }, mentions: [
        { "@type": "Person", name: "Anne-Laure", jobTitle: "Fondatrice" },
        { "@type": "Person", name: "Léa Nicaise", jobTitle: "Direction artistique et conception en volume" },
      ],
    }), [["La Maison", route]]));
  } else if (route === "/projet/" && routes.projet) {
    graph.push(...withCrumb(pageNode(route, "ContactPage", { about: { "@id": ORG } }), [["Votre projet", route]]));
  } else if (route === "/reperages/") {
    graph.push(...withCrumb(pageNode(route), [["Crédits", route]]));
  } else if (reperes.some(repere => route === "/" + repere.slug + "/")) {
    graph.push(...withCrumb(pageNode(route), [[SEO[route].title, route]]));
  } else if (CAHIER_ROUTES.includes(route)) {
    graph.push(...withCrumb(pageNode(route), [[ogTitle(SEO[route].title), route]]));
  }
  return graph;
}

/** The script body: `<` escaped, as the Next JSON-LD guide asks. */
export const graphJson = (graph: Node[]) =>
  JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");

/** @deprecated The graph is now mounted once in the layout (components/seo/JsonLd.tsx). This empty graph keeps
 * app/page.tsx’s inline script valid until seuil removes it; the integrator deletes this export afterwards. */
export const siteJsonLd = graphJson([]);
