"use client";

/* /projet/ « Parlons de votre projet. » (owner: finesse-pages · direction §9.3 P1, ideas/pages §10.4): the
   opening on porcelain, then the red room rises over it (Project.tsx, « monter »: it recedes this section) and
   lifts off the colophon. The URL every « Parlons projet » falls back to without JavaScript, and the room
   « Contact » of the menu off the home. Plain words first (§9.7): what happens, and the address to copy.
   Desktop and tablets (page-maison): the first screen is composed, never a blank band over the title: on the
   right, a window where the Maison’s stand is still a drawing (« trait » over the daylight room, planes P−2 and
   P−1): every project starts as a line. Phones (placement P5, audit #15): the same idea as a drawing that draws
   itself on arrival, the stand in axonometry in the top half, above the title; the red room right under the copy.
   Reduced motion, no script: the drawing finished. */

import { useRef } from "react";
import { path } from "../../lib/maison";
import { gsap, MQ, useMotion } from "../../lib/motion";
import type { Pilote } from "../../components/dessins/anime";
import { StandEnAxonometrie } from "../../components/dessins/StandEnAxonometrie";
import { studioEmail } from "../../lib/pavillon";
import { CopyButton, Pill } from "../../components/global/ui";
import { Crumbs, useArrival } from "../_salles/Salle";

const PLATES = path("/seuil/vues/");
/** A plate of the stand (public/seuil/vues, 6 Dec 2026): the stand seen from below, under its portique, a camera of
 *  its own (the home shows the stand under the red arch). The portrait render (not a crop) fills the window.
 *  Lazy: phones never show the window, so they never fetch it. */
function Plate({ name, w, h }: { name: string; w: number; h: number }) {
  return <picture>
    <source type="image/avif" srcSet={PLATES + name + "-p.avif"} />
    <img className="pj-plate" src={PLATES + name + "-p.webp"} alt="" width={w} height={h} loading="lazy" decoding="async" draggable={false} />
  </picture>;
}

export default function ProjetEntree() {
  const root = useRef<HTMLElement>(null);
  const axo = useRef<Pilote | null>(null);
  useArrival(root);

  // Placement P5, arrival (§0.3): never under a route cover; on mm:curtain-lift (a « fade » leaves it finished), or
  // 250 ms after the fonts on a hard load. A proxy carries the progress, so a resize mid-stroke keeps its place.
  useMotion(root, ({ reduce, scope }) => {
    const svg = scope.querySelector<SVGSVGElement>(".pj-axo .dessin");
    if (reduce || !svg || !window.matchMedia(MQ.mobile).matches) { axo.current?.progression(1); return; }
    const proxy = { p: 0 };
    let tw: gsap.core.Tween | null = null, t = 0, done = false;
    axo.current?.progression(0);
    const draw = (kind?: string) => {
      if (done) return;
      done = true;
      window.clearTimeout(t);
      if (kind === "fade") { axo.current?.progression(1); return; }
      tw = gsap.to(proxy, { p: 1, duration: 2.2, ease: "none", onUpdate: () => axo.current?.progression(proxy.p) });
    };
    const onLift = (e: Event) => draw((e as CustomEvent<{ kind?: string }>).detail?.kind);
    const h = document.documentElement;
    if (h.hasAttribute("data-curtain") || h.hasAttribute("data-vt")) {
      window.addEventListener("mm:curtain-lift", onLift, { once: true });
      t = window.setTimeout(() => draw(), 2600);
    } else {
      const fonts = document.fonts;
      Promise.race([fonts ? fonts.ready : Promise.resolve(), new Promise(r => setTimeout(r, 900))])
        .then(() => { if (!done) t = window.setTimeout(() => draw(), 250); });
    }
    return () => {
      done = true;
      window.clearTimeout(t);
      window.removeEventListener("mm:curtain-lift", onLift);
      tw?.kill();
      axo.current?.progression(1);
    };
  }, []);
  const [local, domain] = studioEmail.split("@");
  return <section ref={root} className="pj-entree" data-hour="jour" aria-labelledby="projet-page-titre" data-depth-scene="" data-depth-anchor="top">
    <div className="salle-entree salle-grid pj-entree__grid">
      <Crumbs className="pj-crumbs" items={[{ label: "Accueil", href: path("/") }, { label: "Votre projet" }]} />
      {/* phones only (placement P5): every project starts as a line */}
      <div className="pj-axo" aria-hidden="true">
        <StandEnAxonometrie tone="ink" labels={false} decorative progress={0} pilote={axo} />
      </div>
      <h1 className="t-statement salle-entree__title pj-title" id="projet-page-titre" data-entree="title">Votre projet.</h1>
      <p className="t-lead salle-entree__lead pj-lead" data-entree="lead">
        {/* la fin de la carte Trello « Accueil » (« Dites-nous ce que vous préparez, même si ce n’est encore qu’une
            idée »), sans prénom ; le délai est celui de la carte « Contenu de chaque page » (6 déc. 2026) */}
        Dites-nous ce que vous préparez, même si ce n’est encore qu’une idée. On vous répond sous 24 à 48 heures.
      </p>
      {/* the page's one action, on a sheet of paper: the invitation signed with the house's brush M (the kit's seal),
          then the address to write to by hand, and its copy */}
      <div className="pj-ecrire gaufrage-papier sq" data-entree="more">
        <p className="t-caption pj-ecrire__label">Écrire à la Maison</p>
        <Pill href="#projet-lettre" variant="red" icon="fleche" sceau className="pj-decrire">Décrire mon projet</Pill>
        <a className="link t-ui pj-ecrire__mail" href={`mailto:${studioEmail}?subject=${encodeURIComponent("Un projet avec Maison Mestier")}`}>{local}<wbr />@{domain}</a>
        <noscript>
          <p className="t-ui pj-sans-script">Ouvrez cette adresse dans votre messagerie pour préparer votre e-mail.</p>
          <style>{".salle--projet #projet, .salle--projet .pj-ecrire__copy, .salle--projet .pj-decrire { display: none }"}</style>
        </noscript>
        <CopyButton text={studioEmail} toast="Adresse copiée." size="sm" className="pj-ecrire__copy">Copier l’adresse</CopyButton>
      </div>
      <figure className="pj-window sq" data-depth-frame="" data-holo="" aria-hidden="true">
        <span className="pj-window__plane" data-depth="-2"><Plate name="portique-jour-fond" w={1264} h={2734} /></span>
        <span className="pj-window__plane" data-depth="-1"><Plate name="portique-trait" w={1460} h={3160} /></span>
      </figure>
    </div>
  </section>;
}
