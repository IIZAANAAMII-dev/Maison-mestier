import type { MetadataRoute } from "next";
import { path } from "../lib/maison";
import { siteDescription, siteName } from "../lib/seo";

export const dynamic = "force-static";

// Owner: add-seo (direction §9.6, seo.md §1.4). A site, not an app: display "browser". The icons are made from
// app/icon.svg by components/seo/og-cards.mjs; the maskable one keeps the M inside the central safe circle.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: siteName,
    short_name: siteName,
    description: siteDescription,
    lang: "fr-FR",
    dir: "ltr",
    id: path("/"),
    start_url: path("/"),
    scope: path("/"),
    display: "browser",
    background_color: "#F6F3ED",
    theme_color: "#F6F3ED",
    categories: ["business", "design"],
    icons: [
      { src: path("/icon.svg"), sizes: "any", type: "image/svg+xml" },
      { src: path("/og/icon-192.png"), sizes: "192x192", type: "image/png" },
      { src: path("/og/icon-512.png"), sizes: "512x512", type: "image/png" },
      { src: path("/og/icon-maskable-512.png"), sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
