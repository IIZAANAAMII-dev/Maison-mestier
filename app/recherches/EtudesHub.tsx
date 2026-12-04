"use client";

/* ════════════════════════════════════════════════════════════════════
   /recherches/ « Trois études de création. » (owner: finesse-pages · direction §9.3 P1, §4.4).
   The night gallery as a page: graphite, one warm light from the upper left held in screen space, then « La salle »
   (components/trace/theatre): the same room as the home's études, one photograph at a time in a real perspective,
   each print flown out while the next comes out of the dark onto its mark, with its quiet line (count, name, one
   sentence of its own text, « Voir l’étude »). No grid of thumbnails.
   Then « les croquis »: the three studies' sketches in a row, ivory hairlines, each named under it; they draw
   themselves left to right as the row enters. Then the door to « Les ateliers ».
   Reduced motion: still pictures in flow and finished drawings, nothing hidden.
   ════════════════════════════════════════════════════════════════════ */

import { useRef } from "react";
import { path, studies } from "../../lib/maison";
import { DESSINS_ETUDES, type Pilote } from "../../components/dessins";
import { useMotion } from "../../lib/motion";
import Theatre from "../../components/trace/theatre/Theatre";
import { TIRAGES } from "../../components/trace/theatre/tirages";
import { Crumbs, Porte, useArrival, useLines } from "../_salles/Salle";
import { ETUDE_ORDER } from "./[slug]/data";
import "./hub.css";

const KEY: Record<string, string> = { "le-portique": "portique", lentracte: "entracte", lempreinte: "empreinte" };
const CHAPEAU = "Ces recherches internes de la Maison posent trois questions. Que voit-on depuis l’allée ? Où le visiteur marque-t-il une pause ? Comment reconnaît-on un signe au toucher ?";

export default function EtudesHub() {
  const root = useRef<HTMLElement>(null);
  const opening = useRef<HTMLElement>(null);
  const croquis = useRef<HTMLUListElement>(null);
  const pilotes = [useRef<Pilote | null>(null), useRef<Pilote | null>(null), useRef<Pilote | null>(null)];
  useArrival(opening);
  useLines(root);

  // The actual three sketches are the final chapter. Their strokes are seekable,
  // not started by three independent timers, and already present in HTML.
  useMotion(croquis, ({ gsap, reduce, scope }) => {
    if (reduce) return;
    const score = gsap.timeline({
      scrollTrigger: { trigger: scope, start: "top 92%", end: "top 46%", scrub: true },
      defaults: { ease: "none", duration: 1 },
    });
    pilotes.forEach((p, i) => {
      const cursor = { v: 0 };
      score.to(cursor, { v: 1, onUpdate: () => p.current?.progression(cursor.v) }, i * .24);
      p.current?.progression(0);
    });
    return () => { score.scrollTrigger?.kill(); score.kill(); pilotes.forEach(p => p.current?.progression(1)); };
  }, []);

  return <main ref={root} id="contenu" className="salle salle--nuit salle--etudes" tabIndex={-1}>
    <section className="eh" data-hour="nuit" aria-labelledby="etudes-titre">
      {/* One warm light from the upper left, held in screen space (≤ 6 % lift on night, §2.1). */}
      <span className="eh-light" aria-hidden="true" />
      <header ref={opening} className="salle-entree salle-grid eh-head">
        <Crumbs className="eh-crumbs" items={[{ label: "Accueil", href: path("/") }, { label: "Laboratoire", href: path("/laboratoire/") }, { label: "Les études" }]} />
        <h1 className="t-statement salle-entree__title eh-title" id="etudes-titre" data-entree="title">Trois études de création.</h1>
        <p className="t-lead eh-lead" data-entree="lead">{CHAPEAU}</p>
      </header>

      <Theatre tirages={TIRAGES} nameAs="h2" lamp={false} eager className="eh-salle" />

      <div className="salle-grid eh-honest-wrap">
        <ul ref={croquis} className="eh-croquis" role="list" data-dessin-set="">
          {ETUDE_ORDER.map((slug, i) => {
            const Croquis = DESSINS_ETUDES[slug];
            const s = studies.find(x => x.slug === slug)!;
            return <li key={slug} className={"eh-croquis__item eh-croquis__item--" + KEY[slug]}>
              <figure className="eh-croquis__fig">
                {Croquis && <Croquis tone="ivory" labels={false} progress={1} pilote={pilotes[i]} />}
                <figcaption className="t-caption eh-croquis__nom">{s.name}</figcaption>
              </figure>
            </li>;
          })}
        </ul>
        <p className="t-body eh-honest">Ces croquis reprennent les volumes et les matières des trois compositions.</p>
      </div>
    </section>

    <Porte id="porte-ateliers" tone="nuit" href={path("/ateliers/")} title="Les ateliers" line="Salons, Digital, Lieux et Lancements."
      action="Voir les ateliers" ratio="3 / 2" ratioMobile="4 / 5"
      picture={{ src: path("/metiers/v4/stands.webp"), width: 1280, height: 853 }} />
  </main>;
}
