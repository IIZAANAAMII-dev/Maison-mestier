"use client";

/* ════════════════════════════════════════════════════════════════════
   /recherches/ « Trois études. » (owner: finesse-pages · direction §9.3 P1, §4.4, §9.4 night gallery).
   « Les études sont des salles. » The night gallery as a page: graphite, one warm light from the upper left
   held in screen space (it stays where the viewer is, the works pass under it), and the three studies hung
   one by one, each with its cartel beside it on P0 (under it on phones): « Étude n sur 3 », the name, the
   discipline and the materials, the study’s first sentence, « Voir l’étude ». Inside each fixed frame the
   picture drifts a few pixels against the scroll (P−1, §9.9). Hover a work: it settles 3 % closer and the
   other two step back to .45. A click opens the study through R1 (the picture becomes its cover).
   Then « les croquis » (direction §9.11, placement P6): the three studies’ sketches in a row (columns 1–3, 5–7,
   9–11; three columns of a third on phones), ivory hairlines without labels, each named under it; they draw
   themselves left to right (0, .35, .7 s) as the row enters, and the honest line under them reads as their
   caption. Then the door to « Les ateliers » (the window of the next room, columns 7–12).
   Reduced motion: still pictures and finished drawings, nothing hidden.
   ════════════════════════════════════════════════════════════════════ */

import { useRef } from "react";
import { path, studies } from "../../lib/maison";
import { DESSINS_ETUDES, type Pilote } from "../../components/dessins";
import { useMotion } from "../../lib/motion";
import { plates, studyPath } from "../../lib/pavillon";
import { Media } from "../../components/graphics";
import { TextLink } from "../../components/global/ui";
import { Crumbs, Porte, useArrival, useLines } from "../_salles/Salle";
import { firstSentence } from "../_salles/text";
import { ETUDE_ORDER } from "./[slug]/data";
import "./hub.css";

const KEY: Record<string, string> = { "le-portique": "portique", lentracte: "entracte", lempreinte: "empreinte" };
const img = (name: string, ext = "webp") => path(`/images/v4/${name}.${ext}`);
const CHAPEAU = "Ces recherches internes de la Maison posent trois questions. Que voit-on depuis l’allée ? Où le visiteur marque-t-il une pause ? Comment reconnaît-on un signe au toucher ?";

/** The desktop picture of each work: Le portique and L’empreinte in 4:3, L’entracte in 4:5 (its own card crop). */
const CARD: Record<string, { src: string; width: number; height: number; ratio: string }> = {
  "le-portique": { src: img("portique"), width: 2560, height: 1920, ratio: "4 / 3" },
  lentracte: { src: img("entracte-carte"), width: 1200, height: 1500, ratio: "4 / 5" },
  lempreinte: { src: img("empreinte-carte"), width: 1600, height: 1200, ratio: "4 / 3" },
};

export default function EtudesHub() {
  const root = useRef<HTMLElement>(null);
  const opening = useRef<HTMLElement>(null);
  const croquis = useRef<HTMLUListElement>(null);
  const pilotes = [useRef<Pilote | null>(null), useRef<Pilote | null>(null), useRef<Pilote | null>(null)];
  useArrival(opening);
  useLines(root);

  // « Les croquis »: one trigger for the row; the three sketches draw left to right (one set, placement R1).
  useMotion(croquis, ({ reduce, scope }) => {
    if (reduce) return;
    const timers: number[] = [];
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      io.disconnect();
      pilotes.forEach((p, i) => {
        timers.push(window.setTimeout(() => p.current?.rejouer(), i * 350));
        // A resize in the middle of a stroke can leave a scrubbed drawing blank: settle each one once it is due.
        timers.push(window.setTimeout(() => p.current?.progression(1), i * 350 + 3200));
      });
    }, { threshold: 0.35 });
    io.observe(scope);
    return () => { io.disconnect(); timers.forEach(t => window.clearTimeout(t)); };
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

      <ol className="eh-list" role="list">
        {ETUDE_ORDER.map((slug, i) => {
          const s = studies.find(x => x.slug === slug)!;
          const card = CARD[slug];
          const id = "etude-" + slug;
          const shared = "tirage-" + slug;
          const discipline = plates.find(p => p.slug === slug)?.category ?? "";
          return <li key={slug} className={"eh-study eh-study--" + KEY[slug]} data-depth-scene="">
            <div className="salle-grid eh-study__grid">
              <a className="eh-card" href={studyPath(slug)} tabIndex={-1} aria-hidden="true"
                style={{ ["--eh-ar" as string]: card.ratio }}>
                <Media src={card.src} avif srcMobile={img(KEY[slug] + "-p")} width={card.width} height={card.height}
                  mobileWidth={1170} mobileHeight={1950} ratio={false} alt={s.alt}
                  sizes="(max-width: 767px) 90vw, 52vw" depth={-1} overscan={10} shared={shared} />
              </a>
              <div className="eh-cartel">
                <p className="t-caption eh-count">Étude {i + 1} sur 3</p>
                <h2 className="t-index eh-name" id={id} data-shared-title={shared}>{s.name}</h2>
                <p className="t-ui eh-disc">{discipline}</p>
                <p className="t-caption eh-matter">{s.material}</p>
                <p className="t-body eh-intro">{firstSentence(s.intro)}</p>
                <div className="eh-go">
                  <TextLink kind="go" href={studyPath(slug)} aria-describedby={id}>Voir l’étude</TextLink>
                </div>
              </div>
            </div>
          </li>;
        })}
      </ol>

      <div className="salle-grid eh-honest-wrap">
        <ul ref={croquis} className="eh-croquis" role="list" data-dessin-set="">
          {ETUDE_ORDER.map((slug, i) => {
            const Croquis = DESSINS_ETUDES[slug];
            const s = studies.find(x => x.slug === slug)!;
            return <li key={slug} className={"eh-croquis__item eh-croquis__item--" + KEY[slug]}>
              <figure className="eh-croquis__fig">
                {Croquis && <Croquis tone="ivory" labels={false} progress={0} pilote={pilotes[i]} />}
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
