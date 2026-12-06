import type { Viewport } from "next";
import HomeReel from "../components/trace/HomeReel";
import HologrammeRelais from "../components/trace/HologrammeRelais";
import Sequence from "../components/trace/Sequence";
import Impression from "../components/trace/Impression";
import Gallery from "../components/trace/Gallery";
import Project from "../components/pavillon/Project";
import Galerie from "../components/trace/galerie/Galerie";
import Essentiels from "../components/trace/Essentiels";
import { OffreDigitale } from "../components/trace/Offre";
import CinemaBars from "../components/trace/passages/CinemaBars";
import Fil from "../components/trace/Fil";
import { routeMetadata } from "../lib/seo";

export const metadata = routeMetadata("/");
// The opening and the browser chrome use the same lacquer-low ground.
export const viewport: Viewport = { themeColor: "#3F110E" };

// The home as a film in acts (direction §1.2, §9.16): the intro « Le trait » opens onto the stand film (« Le seuil » →
// « Un projet, trois gestes » → « Replier »), which folds into the gallery of the eight ateliers (the curved ring of
// the one WebGL world); « Nos essentiels » closes the ateliers, and its fil becomes the horizon of the night gallery
// « Trois études » rising over it; the embossed card flies into « Du papier à l’écran »; the red room « Votre projet »
// rises, then lifts off the colophon (in the layout). Impression comes first: its inline script must run before the
// first paint. The JSON-LD graph (WebPage, Organization, WebSite) is mounted once by the layout.
// The film's letterbox (§9.18) is mounted last: two bars above every section and under the header, asked for by the
// sequences themselves (components/trace/passages: the acts, the bars, the README with the passages of the home).
// « Le fil » (components/trace/Fil): the chapters as a thread in the left margin, on wide screens.
export default function Home() {
  return <main id="contenu" className="trace-home" suppressHydrationWarning tabIndex={-1}>
    <Impression/>
    <HomeReel>
      <Sequence/>
      <Galerie/>
      <Essentiels/>
    </HomeReel>
    <Gallery/>
    <HologrammeRelais/>
    <OffreDigitale/>
    <Project home/>
    <Fil/>
    <CinemaBars/>
  </main>;
}
