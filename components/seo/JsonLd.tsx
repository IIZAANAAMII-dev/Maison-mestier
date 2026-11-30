import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Routes } from "../../lib/seo";
import RouteGraph from "./RouteGraph";

/* ════════════════════════════════════════════════════════════════════
   « Le registre » (owner: add-seo · direction §9.6, seo.md §1.5): the JSON-LD of every page, mounted once at
   the end of <body> in app/layout.tsx. This server half only says which optional routes exist (so a
   breadcrumb never points at a 404); RouteGraph builds the page’s graph from lib/seo for the current path,
   so the static HTML of each route carries its own Organization, WebSite, WebPage, BreadcrumbList,
   Service or CreativeWork nodes. Nothing invented: unknown facts (address, phone…) are omitted.
   ════════════════════════════════════════════════════════════════════ */
const exists = (dir: string) => existsSync(join(process.cwd(), "app", dir, "page.tsx"));

export default function JsonLd() {
  const routes: Routes = {
    ateliers: exists("ateliers"),
    recherches: exists("recherches"),
    maison: exists("la-maison") ? "/la-maison/" : exists("maison") ? "/maison/" : null,
    projet: exists("projet"),
  };
  return <RouteGraph routes={routes}/>;
}
