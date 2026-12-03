import { atelierPath, path } from "../../lib/maison";
import { atelierPlate, plates, studyPath } from "../../lib/pavillon";
import { routeMetadata } from "../../lib/seo";
import { ETUDE_ORDER } from "../recherches/[slug]/data";
import ModelViewer from "../../components/pavillon/ModelViewer";
import { Media } from "../../components/graphics";
import { Pill, TextLink } from "../../components/global/ui";
import { StandEnPlan } from "../../components/dessins/StandEnPlan";
import "./laboratoire.css";

export const metadata = routeMetadata("/laboratoire/");

// « Le stand, à manipuler » (owner: intérieurs · direction §4.15, §9.11; placement I3). The live stage, then one
// quiet way on: the same stand, first as its plan cut at 0,90 m (the next view of the object the visitor has just
// turned, drawing itself once as it enters), then as the first atelier, whose window picture sits at the atelier
// cover’s rect (columns 7–12) so the R2 morph lands without moving. The card’s lacquer is the page’s one red: the
// plan stays in ink.
export default function Laboratoire() {
  const stands = atelierPlate["stands-salons"];
  return <main id="contenu" tabIndex={-1} className="lab">
    <ModelViewer />
    <nav className="lab-studies" aria-labelledby="lab-studies-title">
      <div>
        <h2 className="t-title" id="lab-studies-title">Les études de création</h2>
        <p className="t-body">Dans ses recherches internes, la Maison explore un stand en papier, une scène derrière un rideau et un signe imprimé en relief.</p>
        <TextLink kind="go" href={path("/recherches/")}>Parcourir les trois études</TextLink>
      </div>
      <ul role="list">{ETUDE_ORDER.map(slug => {
        const study = plates.find(item => item.slug === slug)!;
        return <li key={slug}>
          <a href={studyPath(slug)}><span className="t-ui">{study.name}</span><span className="t-caption">{study.category}</span></a>
        </li>;
      })}</ul>
    </nav>
    <nav className="lab-next" data-hour="jour" aria-label="L’atelier du stand">
      <div className="lab-next__text">
        <h2 className="t-index lab-next__name">L’atelier Salons</h2>
        <p className="t-ui lab-next__delivery">{stands.delivery}</p>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "16px 24px", marginTop: "20px" }}>
          <Pill variant="red" icon="fleche" href={path("/projet/?atelier=stands-salons")} magnetic data-brief-open="" data-brief-atelier="stands-salons" aria-haspopup="dialog">
            Parler d’un stand
          </Pill>
          <TextLink kind="go" href={atelierPath("stands-salons")} className="lab-next__go">Découvrir l’atelier</TextLink>
        </div>
      </div>
      <div className="lab-next__plan">
        <StandEnPlan tone="ink" />
      </div>
      <a className="lab-next__card" href={atelierPath("stands-salons")} tabIndex={-1} aria-hidden="true">
        <Media src={path(stands.window.webp)} avif={path(stands.window.avif)} srcMobile={path(stands.windowMobile.webp)}
          avifMobile={path(stands.windowMobile.avif)} width={stands.window.width} height={stands.window.height}
          mobileWidth={stands.windowMobile.width} mobileHeight={stands.windowMobile.height}
          alt="" sizes="(max-width: 767px) 90vw, 44vw" shared="atelier-stands-salons" label="Ouvrir l’atelier" />
      </a>
    </nav>
  </main>;
}
