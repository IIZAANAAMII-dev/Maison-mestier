import { atelierPath, path } from "../../lib/maison";
import { atelierPlate } from "../../lib/pavillon";
import { routeMetadata } from "../../lib/seo";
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
    <nav className="lab-next" data-hour="jour" aria-label="L’atelier du stand">
      <div className="lab-next__text">
        <p className="t-index lab-next__name">{stands.name}</p>
        <p className="t-ui lab-next__delivery">{stands.delivery}</p>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "16px 24px", marginTop: "20px" }}>
          <Pill variant="red" icon="fleche" href={path("/projet/?atelier=stands-salons")} magnetic data-brief-open="" data-brief-atelier="stands-salons" aria-haspopup="dialog">
            Parler d’un stand
          </Pill>
          <TextLink kind="go" href={atelierPath("stands-salons")} className="lab-next__go">Découvrir l’atelier</TextLink>
          <TextLink kind="go" href={path("/recherches/")}>Explorer les études de création</TextLink>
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
