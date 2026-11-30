import Project from "../../components/pavillon/Project";
import { routeMetadata } from "../../lib/seo";
import ProjetEntree from "./ProjetEntree";
import "../_salles/salles.css";
import "./projet.css";

// /projet/ « Parlons de votre projet. » (owner: finesse-pages · direction §9.3 P1, §9.1 « Contact → /projet/
// off the home »): the opening, then the red room as on the home (its h2 « Quel est votre projet ? »), then
// the colophon it lifts off. ?atelier=<slug> ticks that atelier (Project.tsx). JSON-LD: ContactPage (lib/seo).
export const metadata = routeMetadata("/projet/");

export default function Page() {
  return <main id="contenu" className="salle salle--projet" tabIndex={-1}>
    <ProjetEntree />
    <Project />
  </main>;
}
