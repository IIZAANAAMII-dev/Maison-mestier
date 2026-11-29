import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ReactNode } from "react";
import { atelierPath, path } from "../../lib/maison";
import SequenceMotion from "./SequenceMotion";
import "./sequence.css";

const portrait = "(max-width: 760px) and (orientation: portrait)";
const boot = readFileSync(join(process.cwd(), "components/trace/sequence-fragment.js"), "utf8");

/** A line of display type inside its mask. */
function Line({ children }: { children: ReactNode }) {
  return <span className="seq-line"><span className="seq-line-in">{children}</span></span>;
}

export default function Sequence() {
  return <div className="sequence" id="seuil" data-header="dark" data-sequence-tone="film" suppressHydrationWarning>
    <script dangerouslySetInnerHTML={{ __html: boot }}/>
    <div className="seq-stage">
      <div className="seq-media">
        <picture className="seq-poster">
          <source media={portrait} srcSet={path("/hero/poster-mobile.webp")} width="780" height="1328"/>
          <img data-intro-poster src={path("/hero/poster.webp")} width="1920" height="1200" fetchPriority="high" decoding="sync"
            alt="Le stand de la Maison Mestier dans la pénombre d’un studio : un ruban de laque rouge, un comptoir blanc et une enseigne Mestier."/>
        </picture>
        <div className="seq-gl" aria-hidden="true"/>
        <div className="seq-vignette" aria-hidden="true"/>
      </div>

      <header className="seq-hero">
        <p className="seq-kicker"><span className="seq-dot" aria-hidden="true"/>Maison de communication</p>
        <h1 className="seq-title"><Line>Faire</Line> <Line><i>impression.</i></Line></h1>
        <div className="seq-hero-foot">
          <p className="seq-offer">Stands de salon, événements, identités visuelles, sites web et applications.</p>
          <nav aria-label="Découvrir la Maison" className="seq-actions">
            <a className="mm-btn mm-btn--paper" href="#ateliers" data-magnetic="0.25">
              <span data-magnetic-inner><span className="mm-roll" data-text="Explorer nos ateliers"><span>Explorer nos ateliers</span></span></span>
            </a>
            <a className="seq-link" href="#projet">Parlons projet</a>
          </nav>
        </div>
        <a className="seq-cue" href="#maison" aria-label="Traverser le stand">
          <span className="seq-cue-track" aria-hidden="true"><span/></span>
          <span className="seq-cue-label" aria-hidden="true">Traverser le stand</span>
        </a>
      </header>

      <section className="seq-chapter seq-ch1" aria-labelledby="sequence-method-title">
        <p className="seq-num" aria-hidden="true">01</p>
        <div className="seq-chapter-head">
          <p className="seq-byline">La conception</p>
          <h2 id="sequence-method-title"><Line>Du premier</Line> <Line><i>trait.</i></Line></h2>
        </div>
        <p className="seq-copy">Un croquis, un plan 3D et un budget. Avec vous, nous dessinons le stand et préparons son dossier exposant.</p>
      </section>

      <section className="seq-chapter seq-ch2" aria-labelledby="sequence-build-title">
        <p className="seq-num" aria-hidden="true">02</p>
        <div className="seq-chapter-head">
          <p className="seq-byline">La fabrication</p>
          <h2 id="sequence-build-title"><Line>Au jour <i>J.</i></Line></h2>
        </div>
        <div className="seq-copy">
          <p>Mobilier, signalétique et montage sur place. Votre interlocuteur suit chaque pièce jusqu’à l’ouverture des portes.</p>
          <a className="seq-link" href={atelierPath("stands-salons")}>Découvrir l’atelier Stands</a>
        </div>
      </section>

      <p className="seq-coda" aria-hidden="true">
        <span className="seq-coda-rule"/>
        <span className="seq-line"><span className="seq-coda-in">Maison <i>Mestier</i></span></span>
        <span className="seq-line"><span className="seq-coda-in seq-coda-sub">Maison de communication</span></span>
      </p>

      <div className="seq-progress" aria-hidden="true">
        <span className="seq-progress-label"><i>01</i> La conception</span>
        <span className="seq-progress-bar"><span/></span>
        <span className="seq-progress-label"><i>02</i> La fabrication</span>
      </div>
    </div>
    <span className="seq-anchor seq-anchor-1" id="maison" aria-hidden="true"/>
    <span className="seq-anchor seq-anchor-2" id="montage" aria-hidden="true"/>
    <SequenceMotion/>
  </div>;
}
