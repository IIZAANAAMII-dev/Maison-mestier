import { reperes } from "../lib/reperes";
import type { MetadataRoute } from "next";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { atelierPlate } from "../lib/pavillon";
import { atelierOrder, isIndexable, siteUrl, studyOrder } from "../lib/seo";

export const dynamic = "force-static";

/* Every public, indexable route (owner: add-seo · direction §9.6, seo.md §1.6), in the home order.
   Never listed: /reperages/ (credits of other studios’ work, noindex), /kit/ (dev only), the 404, and the four
   cahier pages until the Maison supplies the legal facts (lib/seo identityComplete()). The hubs, La Maison and
   /projet/ appear by themselves the day their page.tsx exists. Google ignores priority and changefreq. */

// The last real change of each page’s content (Europe/Paris). Update with the copy or the pictures, never with
// a deploy: a lastmod that moves on every build is ignored.
const UPDATED = {
  home: "2026-11-30", ateliers: "2026-11-30", etudes: "2026-11-30", laboratoire: "2026-11-30",
  maison: "2026-11-30", projet: "2026-11-30", cahier: "2026-11-30",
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
/** The picture an atelier page shows: its window, the same 3:2 view as the home (« La fenêtre reste »). */
const windowOf = (slug: string) => atelierPlate[slug]?.window?.webp ?? `/metiers/v4/${slug}.webp`;

export default function sitemap(): MetadataRoute.Sitemap {
  const maison = page("la-maison") ? "/la-maison/" : page("maison") ? "/maison/" : null;
  const entries = [
    ...reperes.map(r => at("/" + r.slug + "/", "2026-12-03", 0.6, "monthly")),
    at("/", UPDATED.home, 1, "monthly", ["/og/accueil.jpg", "/seuil/v4/rouge-sujet-l.webp"]),
    ...(page("ateliers") ? [at("/ateliers/", UPDATED.ateliers, 0.8, "monthly", ["/og/ateliers.jpg"])] : []),
    ...atelierOrder.map(slug => at(`/ateliers/${slug}/`, UPDATED.ateliers, slug === "stands-salons" ? 0.9 : 0.8, "monthly",
      [windowOf(slug)])),
    ...(page("recherches") ? [at("/recherches/", UPDATED.etudes, 0.6, "yearly", ["/og/recherches.jpg"])] : []),
    ...studyOrder.map(s => at(`/recherches/${s.slug}/`, UPDATED.etudes, 0.6, "yearly", [`/images/v4/${STUDY_FILE[s.slug]}.webp`])),
    at("/laboratoire/", UPDATED.laboratoire, 0.5, "yearly", ["/laboratoire/labo-ensemble.webp"]),
    ...(maison ? [at(maison, UPDATED.maison, 0.6, "yearly")] : []),
    ...(page("projet") ? [at("/projet/", UPDATED.projet, 0.5, "yearly")] : []),
    ...["/mentions-legales/", "/confidentialite/", "/cgv/", "/cookies/"].map(r => at(r, UPDATED.cahier, 0.2, "yearly")),
  ];
  return entries.filter(e => isIndexable(new URL(e.url).pathname));
}
