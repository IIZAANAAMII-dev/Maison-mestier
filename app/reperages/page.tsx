import { path } from "../../lib/maison";
import { pageMetadata } from "../../lib/seo";
import "../interieur.css";
import "./reperages.css";

export const metadata = pageMetadata({
  route: "/reperages/", title: "Les repérages · Maison Mestier",
  description: "Les choix de cadrage, de matière et de navigation derrière le site de Maison Mestier.", index: false,
});

const notes = [
  {
    name: "Lusion v3", studio: "Lusion", source: "https://lusion.co/",
    theme: "Une image qui devient un lieu", image: "/sequence/entree.webp",
    text: "Sur le site du studio, une vignette de film grandit jusqu’à occuper le champ. Ici, le visiteur reconnaît le portique pendant que le cadre s’ouvre, puis le traverse jusqu’à l’affiche.",
  },
  {
    name: "Hearst Exhibit", studio: "OSMOS", source: "https://www.osmos.co/project/hearst-exhibit-2026",
    theme: "Du mur à la page", image: "/images/empreinte.webp",
    text: "L’exposition de photographies de Hearst se prolonge dans une galerie éditoriale. Pour la Maison, nous avons cherché comment passer d’un signe accroché au mur à son empreinte sur le papier.",
  },
  {
    name: "Paper Play", studio: "Moooi · Build in Amsterdam", source: "https://www.webbyawards.com/crafted-with-code/moooi-paper-play/",
    theme: "Le mouvement d’une matière", image: "/trace/pli.webp",
    text: "Les plis d’un abat-jour ont donné à l’équipe le mouvement de tout un chapitre. Ici, le passage du dessin à la matière accompagne les études de fabrication.",
  },
  {
    name: "Office Chair Finder", studio: "Vitra · Build in Amsterdam", source: "https://www.buildinamsterdam.com/case/vitra",
    theme: "La question qui guide le choix", image: "/metiers/stands-mobile.webp",
    text: "Vitra commence par demander à quoi doit servir la chaise. Notre registre présente chaque métier par ce que le client peut commander, du plan de stand à la boutique en ligne.",
  },
  {
    name: "Siena Film Foundation", studio: "G–NS Studio", source: "https://siena.film/work",
    theme: "Un tirage, une légende", image: "/galerie-metiers/contenu.webp",
    text: "Une affiche de film se reconnaît en un regard. Notre table de tirages reprend cette attention à l’image et place le titre et la matière à portée du pouce.",
  },
];

const pad = (n: number) => String(n).padStart(2, "0");

export default function Reperages() {
  return <main id="contenu" tabIndex={-1} className="inside note-book">
    <header className="note-hero shell">
      <nav className="crumb" aria-label="Fil d’Ariane"><a href={path("/")}>Maison Mestier</a><span aria-hidden="true">/</span>Les repérages</nav>
      <p className="t-label note-kicker" data-reveal="label">Carnet de réalisation <span>( {pad(notes.length)} )</span></p>
      <h1 className="note-title" data-reveal="title">Les <i>repérages.</i></h1>
      <p className="note-deck" data-reveal="copy">Les cadrages, les gestes et les matières qui ont guidé la visite de la Maison.</p>
    </header>
    <ol className="note-list shell">
      {notes.map((note, i) => <li key={note.name} className="note">
        <figure className="note-figure" data-reveal="figure" data-reveal-from={i % 2 ? "left" : "bottom"}>
          <img src={path(note.image)} alt="" width="900" height="680" loading="lazy" decoding="async"/>
        </figure>
        <div className="note-body">
          <p className="note-meta"><span className="note-num">{pad(i + 1)}</span><span className="t-label">{note.studio}</span></p>
          <h2 className="note-name" data-reveal="title">{note.name}</h2>
          <h3 className="note-theme">{note.theme}</h3>
          <p className="note-text">{note.text}</p>
          <a className="note-link" href={note.source} target="_blank" rel="noopener noreferrer" data-transition="none"
            aria-label={"Voir la référence " + note.name + " (nouvel onglet)"}>
            <span className="mm-link">Voir la référence</span>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>
          </a>
        </div>
      </li>)}
    </ol>
    <div className="note-end shell">
      <a className="mm-btn" href={path("/#etudes")} data-magnetic="0.3">
        <span data-magnetic-inner=""><span className="mm-roll" data-text="Voir nos études de création"><span>Voir nos études de création</span></span></span>
      </a>
    </div>
  </main>;
}
