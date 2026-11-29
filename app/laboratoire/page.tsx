import { atelierPath, path } from "../../lib/maison";
import { pageMetadata } from "../../lib/seo";
import ModelViewer from "../../components/pavillon/ModelViewer";
import { WorkshopMotion } from "../../components/pavillon/WorkshopChapters";
import "../interieur.css";
import "./laboratoire.css";

export const metadata = pageMetadata({
  route: "/laboratoire/",
  title: "Le Trait — Maquette 3D de stand · Maison Mestier",
  description: "Inspectez Le Trait, une étude de stand en trois points de vue. Portiques en laque vermillon, comptoir cannelé et nuancier en laiton.",
});

export default function Laboratoire() {
  return <main id="contenu" tabIndex={-1} className="inside lab-page">
    <WorkshopMotion/>
    <div className="mm-container">
      <nav className="crumb ws-crumb lab-crumb" aria-label="Fil d’Ariane"><a href={path("/")}>Maison Mestier</a><span aria-hidden="true">/</span>Le laboratoire</nav>
      <header className="lab-heading">
        <div className="ws-hero-meta lab-meta">
          <p className="t-label">Laboratoire de scénographie</p>
          <p className="lab-meta-note">Maquette d’étude · trois points de vue</p>
        </div>
        <h1 className="ws-title lab-title">Le <i>Trait.</i></h1>
        <p className="ws-hero-aside lab-lead">Une maquette d’étude pour un stand de salon. Du portique au nuancier mural, trois points de vue pour entrer dans le dessin.</p>
      </header>
      <ModelViewer/>
    </div>
    <div className="mm-container lab-making">
      <section aria-labelledby="lab-process">
        <p className="t-label lab-label" data-reveal="label">Du geste au stand</p>
        <h2 id="lab-process" data-reveal="title">La courbe <i>avant le lieu.</i></h2>
        <p data-reveal="copy">Au départ, une bande de métal dessinée d’un seul geste. Son revers clair attrape la lumière. Une fois dépliée, la même courbe dessine l’entrée du stand.</p>
      </section>
      <figure className="lab-fold" data-reveal="figure" data-reveal-from="right">
        <img src={path("/trace/pli.webp")} loading="lazy" decoding="async" width="1050" height="816" alt="Gros plan sur le revers abricot et l’arête fine de la feuille laquée rouge."/>
        <figcaption>Détail du pli · Laque vermillon, revers abricot.</figcaption>
      </figure>
    </div>
    <nav className="lab-next" aria-label="Poursuivre la visite" data-header="dark">
      <a href={atelierPath("stands-salons")} data-cursor="Ouvrir" data-cursor-tone="paper">
        <span className="lab-next-media" aria-hidden="true"><img src={path("/metiers/stands.webp")} width="1280" height="853" alt="" loading="lazy" decoding="async"/></span>
        <span className="mm-container lab-next-text">
          <span className="t-label">L’atelier</span>
          <span className="lab-next-name">Stands <i>&amp; Salons</i></span>
          <span className="lab-next-cta"><span>Découvrir l’atelier Stands &amp; Salons</span><span className="lab-next-arrow" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
          </span></span>
        </span>
      </a>
    </nav>
  </main>;
}
