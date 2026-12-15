import { reperes } from "../lib/reperes";
import type { MetadataRoute } from "next";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { openingPicture } from "./ateliers/[slug]/data";
import { isIndexable, siteUrl, studyOrder } from "../lib/seo";
import { offres } from "../lib/offres";

export const dynamic = "force-static";

/* Every public, indexable route (owner: add-seo · direction §9.6, seo.md §1.6), in the home order.
   Never listed: /reperages/ (credits of other studios’ work, noindex), /kit/ (dev only), the 404, the cahier pages
   until lib/seo identityComplete(), and what the Trello plan of 1 Dec 2026 leaves out: the four former savoir-faire
   (redirected, vercel.json), /laboratoire/ (« Les études » stays hidden until a project is publishable), /cgv/
   (removed: the CGV stay in the quotes) and /cookies/ (not in the plan). The hubs, La Maison and
   /projet/ appear by themselves the day their page.tsx exists. Google ignores priority and changefreq. */

// The last real change of each page’s content (Europe/Paris). Update with the copy or the pictures, never with
// a deploy: a lastmod that moves on every build is ignored.
const UPDATED = {
  home: "2026-12-15", ateliers: "2026-12-06", etudes: "2026-12-03",
  marque: "2026-12-15", ateliersIndex: "2026-12-15",
  maison: "2026-12-15", projet: "2026-12-06", cahier: "2026-12-05",
};

// Keep page-specific content dates independent from the shared atelier date and from deployment time.
const ATELIER_UPDATED: Partial<Record<(typeof offres)[number]["slug"], string>> = {
  digital: "2026-12-15",
};

const root = process.cwd();
const page = (dir: string) => existsSync(join(root, "app", dir, "page.tsx"));
/** Only pictures that exist (the probe also checks each answers 200). */
const pictures = (files: string[]) => files.filter(f => existsSync(join(root, "public", f))).map(f => siteUrl(f));

type Freq = MetadataRoute.Sitemap[number]["changeFrequency"];
const at = (route: string, lastModified: string, priority: number, changeFrequency: Freq, images: string[] = []) => ({
  url: siteUrl(route), lastModified, priority, changeFrequency, ...(images.length ? { images: pictures(images) } : {}),
});

const STUDY_FILE: Record<string, string> = { "le-portique": "portique", lentracte: "entracte", lempreinte: "empreinte" };
/** The pictures an offer page shows (6 Dec. 2026): the picture it opens on (a « mise en situation »; Digital, the capture
    of its prototypes) and, for Salons, the house’s own stand seen from above (its second step). */
const picturesOf = (slug: string) => [openingPicture(slug), slug === "salons" ? "/seuil/vues/survol-jour-fenetre.webp" : undefined]
  .filter((f): f is string => Boolean(f));

export default function sitemap(): MetadataRoute.Sitemap {
  const maison = page("la-maison") ? "/la-maison/" : page("maison") ? "/maison/" : null;
  const entries = [
    ...reperes.map(r => at("/" + r.slug + "/", r.slug === "marque" ? UPDATED.marque : "2026-12-03", 0.6, "monthly")),
    at("/", UPDATED.home, 1, "monthly", ["/og/accueil.jpg", "/seuil/v4/rouge-sujet-l.webp"]),
    ...(page("ateliers") ? [at("/ateliers/", UPDATED.ateliersIndex, 0.8, "monthly", ["/og/ateliers.jpg"])] : []),
    ...offres.map(({ slug }) => at(`/ateliers/${slug}/`, ATELIER_UPDATED[slug] ?? UPDATED.ateliers, slug === "salons" ? 0.9 : 0.8, "monthly",
      picturesOf(slug))),
    ...(page("recherches") ? [at("/recherches/", UPDATED.etudes, 0.6, "yearly", ["/og/recherches.jpg"])] : []),
    ...studyOrder.map(s => at(`/recherches/${s.slug}/`, UPDATED.etudes, 0.6, "yearly", [`/images/v4/${STUDY_FILE[s.slug]}.webp`])),
    ...(maison ? [at(maison, UPDATED.maison, 0.6, "yearly")] : []),
    ...(page("projet") ? [at("/projet/", UPDATED.projet, 0.5, "yearly")] : []),
    ...["/mentions-legales/", "/confidentialite/"].map(r => at(r, UPDATED.cahier, 0.2, "yearly")),
  ];
  return entries.filter(e => isIndexable(new URL(e.url).pathname));
}
