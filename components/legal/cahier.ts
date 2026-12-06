// « Le cahier » (direction §4.17): the documents, in the order of the colophon and the menu. Owner: cahier.
// (Trello « Navigation », 1 Dec 2026: the footer shows « Mentions légales, Confidentialité »; no CGV online, they
// stay in the quotes. /cookies/ stays reachable from the consent dialog only.)
export type CahierSlug = "mentions-legales" | "confidentialite" | "cookies";

export const CAHIER: { slug: CahierSlug; href: string; short: string; title: string }[] = [
  { slug: "mentions-legales", href: "/mentions-legales/", short: "Mentions légales", title: "Mentions légales" },
  { slug: "confidentialite", href: "/confidentialite/", short: "Confidentialité", title: "Confidentialité" },
];

/** One article of a cahier page: an anchor id (shareable), its title, an optional shorter name for the index. */
export type LegalArticle = { id: string; title: string; short?: string; body: React.ReactNode };
