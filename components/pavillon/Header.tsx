import { existsSync } from "node:fs";
import { join } from "node:path";
import HeaderClient from "./HeaderClient";
import FenetrePoints from "../global/FenetrePoints";

/* ════════════════════════════════════════════════════════════════════
   The header (direction §4.8) and the menu « La fenêtre » (§9.1). Owner: chrome.
   This server part only asks the app folder which rooms exist in this build (« Les ateliers » goes to the
   /ateliers/ hub once it is built, « La Maison » appears once /la-maison/ is built, « Contact » goes to /projet/
   off the home once it is built), so the menu never links to a page that is not there. Everything else is
   HeaderClient.tsx. The menu markup is server-rendered (the links are in the HTML for crawlers).
   FenetrePoints lays the §9.17 reveal over the menu window: a floor that appears is first its points, then matter.
   ════════════════════════════════════════════════════════════════════ */

function built(route: string) {
  try {
    const dir = join(process.cwd(), "app", route);
    return ["page.tsx", "page.ts", "page.jsx", "page.js", "page.mdx"].some(f => existsSync(join(dir, f)));
  } catch {
    return false;
  }
}

export default function Header() {
  return <>
    <HeaderClient built={{ ateliers: built("ateliers"), recherches: built("recherches"), maison: built("la-maison"), projet: built("projet") }} />
    <FenetrePoints />
  </>;
}
