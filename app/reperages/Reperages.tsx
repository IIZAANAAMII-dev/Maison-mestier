"use client";

import { useEffect } from "react";
import { path } from "../../lib/maison";
import { TextLink } from "../../components/global/ui";
import { signalReady } from "../../lib/motion/route";

/*
 * « Crédits et références » (owner: études · direction §4.16, §9.1, §9.3 P1, ideas/pages §7; finesse/etudes.md #25).
 * A document on porcelain, set like the cahier: the title and one line, then three groups, each a hanging label on
 * columns 1–3 and rows on columns 4–12 separated by hairlines.
 *   Références  the five third-party references, as credited (name, studio · year when known, the Maison’s note,
 *               the source in a new tab). Nothing here is Maison work and no third-party image is reproduced.
 *   Caractères  the two type families and their authors, as their OFL files name them; the licences ship in
 *               public/licences/.
 *   Outils      the libraries the site ships, with the licence each package declares.
 * No image box, no dialog, nothing hover-only. Arrival: the title lines only (reveals), the text never moves.
 */

const NNBSP = " ";

type Row = { name: string; by: string; note?: { lead: string; text: string }; links: { label: string; href: string }[] };

const REFERENCES: Row[] = [
  {
    name: "Lusion v3", by: "Lusion · 2023",
    note: { lead: "Une image qui devient un lieu.", text: "Sur le site du studio, une vignette de film grandit jusqu’à occuper le champ. Ici, la carte du portique s’ouvre de la même façon, jusqu’à devenir la salle de l’étude." },
    links: [{ label: "Voir la référence", href: "https://lusion.co/" }],
  },
  {
    name: "Hearst Exhibit", by: "OSMOS · 2026",
    note: { lead: "Du mur à la page.", text: "L’exposition de photographies de Hearst se prolonge dans une galerie éditoriale. Pour la Maison, nous avons cherché comment passer d’un signe accroché au mur à son empreinte sur le papier." },
    links: [{ label: "Voir la référence", href: "https://www.osmos.co/project/hearst-exhibit-2026" }],
  },
  {
    name: "Paper Play", by: "Moooi · Build in Amsterdam",
    note: { lead: "Le mouvement d’une matière.", text: "Les plis d’un abat-jour ont donné à l’équipe le mouvement de tout un chapitre. Ici, le passage du dessin à la matière raconte la fabrication du stand." },
    links: [{ label: "Voir la référence", href: "https://www.webbyawards.com/crafted-with-code/moooi-paper-play/" }],
  },
  {
    name: "Office Chair Finder", by: "Vitra · Build in Amsterdam",
    note: { lead: "La question qui guide le choix.", text: `Vitra commence par demander à quoi doit servir la chaise. Nos ateliers se présentent de la même façon${NNBSP}: par ce que le client peut commander, du plan de stand à la boutique en ligne.` },
    links: [{ label: "Voir la référence", href: "https://www.buildinamsterdam.com/case/vitra" }],
  },
  {
    name: "Siena Film Foundation", by: "G–NS Studio",
    note: { lead: "Un tirage, une légende.", text: `Une affiche de film se reconnaît en un regard. Nos études reprennent cette attention à l’image${NNBSP}: un nom et une discipline sous chaque tirage.` },
    links: [{ label: "Voir la référence", href: "https://siena.film/work" }],
  },
];

const CARACTERES: Row[] = [
  {
    name: "Newsreader", by: "The Newsreader Project Authors · SIL Open Font License 1.1",
    links: [{ label: "Lire la licence", href: path("/licences/newsreader-OFL.txt") }, { label: "Source", href: "https://github.com/productiontype/Newsreader" }],
  },
  {
    name: "Inter", by: "The Inter Project Authors · SIL Open Font License 1.1",
    links: [{ label: "Lire la licence", href: path("/licences/inter-OFL.txt") }, { label: "Source", href: "https://github.com/rsms/inter" }],
  },
];

const OUTILS: Row[] = [
  { name: "Next.js", by: "Vercel · licence MIT", links: [{ label: "Site", href: "https://nextjs.org/" }] },
  { name: "React", by: "Meta · licence MIT", links: [{ label: "Site", href: "https://react.dev/" }] },
  { name: "GSAP", by: "GreenSock · licence standard sans frais", links: [{ label: "Lire la licence", href: "https://gsap.com/standard-license" }] },
  { name: "three.js", by: "mrdoob et les auteurs de three.js · licence MIT", links: [{ label: "Site", href: "https://threejs.org/" }] },
];

function Group({ id, title, rows }: { id: string; title: string; rows: Row[] }) {
  return <section className="credits-group" aria-labelledby={id}>
    <h2 className="t-caption credits-group__title" id={id}>{title}</h2>
    <ul className="credits-list" role="list">
      {rows.map(r => <li key={r.name} className="credits-row">
        <div className="credits-row__id">
          <h3 className="t-title credits-row__name">{r.name}</h3>
          <p className="t-caption credits-row__by">{r.by}</p>
        </div>
        <div className="credits-row__body">
          {r.note && <p className="t-body credits-row__note"><span className="credits-row__lead">{r.note.lead}</span> {r.note.text}</p>}
          <p className="credits-row__links">
            {r.links.map(l => <TextLink key={l.href} kind="out" href={l.href}>{l.label}</TextLink>)}
          </p>
        </div>
      </li>)}
    </ul>
  </section>;
}

export default function Reperages() {
  // R7: the panel waits for our first meaningful frame (the fonts of the document).
  useEffect(() => {
    let live = true;
    const ready = () => requestAnimationFrame(() => requestAnimationFrame(() => { if (live) signalReady("reperages"); }));
    (document.fonts?.ready ?? Promise.resolve()).then(ready, ready);
    return () => { live = false; };
  }, []);

  return <main id="contenu" tabIndex={-1} className="credits" data-hour="jour">
    <header className="credits-head">
      <h1 className="t-statement credits-head__title" data-reveal="lines">Crédits et références</h1>
      <p className="t-lead credits-head__lead">Les références qui ont nourri ce travail, avec leurs auteurs.</p>
    </header>
    <Group id="credits-references" title="Références" rows={REFERENCES} />
    <Group id="credits-caracteres" title="Caractères" rows={CARACTERES} />
    <Group id="credits-outils" title="Outils" rows={OUTILS} />
  </main>;
}
