import type { MetadataRoute } from "next";
import { path } from "../lib/maison";
import { noindexAll, siteUrl } from "../lib/seo";

export const dynamic = "force-static";

/* Owner: add-seo (direction §9.6, seo.md §1.6). Everything is public; never disallow /_next/ (Google renders the
   film with its scripts and styles). The dev-only kit is notFound() in production; the disallow is a guard.

   AI crawlers: allowed by default (the Maison has not decided yet). The Visibilité atelier sells « être cité par
   les IA », so the house’s own site stays citable by the search-side bots (OAI-SearchBot, ChatGPT-User,
   PerplexityBot, Claude-SearchBot…). The training crawlers are listed explicitly so the decision is one edit:
   to keep them out, change their group to `disallow: "/"`. That does not affect ChatGPT or Perplexity search
   (each vendor documents the two as independent). Previews and mirrors rely on NEXT_PUBLIC_NOINDEX, not this file. */
const AI_SEARCH = ["OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Perplexity-User", "Claude-SearchBot", "Claude-User"];
const AI_TRAINING = ["GPTBot", "ClaudeBot", "Google-Extended", "Applebot-Extended", "CCBot", "meta-externalagent"];

export default function robots(): MetadataRoute.Robots {
  if (noindexAll) return { rules: { userAgent: "*", allow: "/" } }; // Allow crawlers to read the noindex metadata.
  const disallow = [path("/kit/")];
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow },
      { userAgent: AI_SEARCH, allow: "/", disallow },
      { userAgent: AI_TRAINING, allow: "/", disallow },
    ],
    sitemap: siteUrl("/sitemap.xml"),
  };
}
