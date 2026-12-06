"use client";

/* ════════════════════════════════════════════════════════════════════
   /la-maison/ « La Maison » (owner: page-maison · direction §9.3 P1, §9.7–§9.10).
   The copy is the Trello card « Page · La Maison » (1 December 2026), word for word: only the French typography is
   set (’, U+202F before : ; ! ? and inside « »); the card’s italic notes stay off the page (a portrait only from a
   real photo). Two lines come from the card « Accueil »: where the Maison is based, and the four ateliers in
   one line each. The site speaks of the Maison, never of one person (client’s feedback, 6 December 2026): the
   founder’s first-person section is now the Maison’s history, told with the card’s facts only, in the « on ».
     1 L’entrée       the stand in daylight, in its room (planes P−2 fond, P−1 sujet, a lacquer sheen tied to
                      the scroll); the card’s H1, its accroche, one action. The room’s floor becomes the page.
     2 Ceux qui la font where the Maison is based (the lit paragraph, beside a working document from the
                      atelier), then the Maison’s history and the card’s two other members in its words. On
                      desktop each heading holds beside its text while it is read, under its typographic portrait
                      (ambiance/: the initials on a sheet, the member's embossed M; for the history, the M alone;
                      no photograph is invented).
     2 bis Nos partenaires as the card presents them: partners the Maison coordinates, never its members (no M:
                      a number, a hairline drawn as they come, inked on hover and focus).
     3 Trois gestes   « Un projet, trois gestes. »: a sticky window where the same stand is heard (out of
                      focus), drawn, then built, as the visitor reads 01 · 02 · 03; a 2 px line fills.
                      Each gesture carries its house drawing (placement P4, §9.14 « traits »): on desktop the
                      step on the reading line draws its sign .3 s after the window changes state (one sign
                      in view); phones draw each sign as it enters. Phones and reduced motion: each gesture
                      keeps its own still; reduced motion, every sign finished.
     4 Quatre ateliers  each row leads to one of the four offers, with its line from the card « Accueil ».
     5 L’action       the card’s call (« Vous voulez savoir qui travaillera sur votre projet ? ») and the brief
                      (data-brief-open); beside it, the atelier drawing in axonometry, drawn once as it enters
                      (ink: the red pill is the page’s one red accent).
   Spacing (§9.19, owner: resp-pages): the tokens of app/globals.css only (--section, --s-*, --gap-*): every
   calm section keeps 160 px (phones 96) above and below, nothing sits closer than 24 px to an unrelated thing.
   ════════════════════════════════════════════════════════════════════ */

import { useRef, type ComponentType, type CSSProperties, type MutableRefObject, type ReactNode } from "react";
import { atelierPath, path } from "../../lib/maison";
import { atelierPlate } from "../../lib/pavillon";
import { offres } from "../../lib/offres";
import { MQ, ScrollTrigger, gsap, litWords, useMotion } from "../../lib/motion";
import { Media } from "../../components/graphics";
// The house drawings, by file (direction §9.11, placement §0.3): only the four this page shows.
import type { Pilote } from "../../components/dessins/anime";
import type { DessinProps } from "../../components/dessins/types";
import { GesteEcouter } from "../../components/dessins/GesteEcouter";
import { GesteDonnerForme } from "../../components/dessins/GesteDonnerForme";
import { GesteFaireVivre } from "../../components/dessins/GesteFaireVivre";
import { StandEnAxonometrie } from "../../components/dessins/StandEnAxonometrie";
import { Pill, TextLink, UiIcon } from "../../components/global/ui";
import { Crumbs, useArrival, useLines, useStickyFade } from "../_salles/Salle";
import { NNBSP } from "../_salles/text";
import { Portrait } from "./ambiance/Portrait";
import { Monogram } from "../../components/graphics/Monogram";
import { personnes } from "./ambiance/personnes";
import "./maison.css";
import "./ambiance/personnes.css";

/** The accroche under the H1: the founder’s own words, signed with her name (user, 6 December 2026, evening). The
 *  signature is the one place, with the legal pages, where the site names her. */
const ACCROCHE = "Maison Mestier n’est pas sortie de nulle part. Elle vient de mes années dans une entreprise du broadcast, sur les ventes et les salons. Puis de ceux que j’ai montés seule, et enfin d’une équipe réunie autour des mêmes exigences. Sur le stand comme en ligne, une seule image : la vôtre.";
const SIGNATURE = "Anne-Laure Pageault, fondatrice de Maison Mestier";

/**
 * The Maison’s history, then its two other members as the card names and tells them (the headings are their names).
 * The history is the founder’s own text, sent by the user on 6 December 2026 (evening) in place of the card’s version
 * in the « on »: « je » for the years before the Maison, « on » for the Maison today; the founder is named once, in
 * the signature of the accroche above. The card’s personal facts (school, first party, the channel, the founder’s own training) stay out (client’s
 * feedback, 6 December 2026), and nothing the founder did before the Maison reads as a client of the Maison. Its title is the card’s own words (« l’histoire
 * d’une maison née sur les salons », its meta description). Strings, never run through fr(): « C!Print » keeps its
 * own « ! ».
 */
const EQUIPE: { id: string; nom: string; textes: string[] }[] = [
  {
    id: "histoire", nom: "Une maison née sur les salons",
    textes: [
      "Tout commence dans une entreprise du broadcast. J’y ai travaillé sur les ventes en Asie, depuis Singapour, et sur les salons et les événements : BroadcastAsia à Singapour et, à deux reprises, l’IBC à Amsterdam. C’est là que sont nés mes questionnaires pour la badgeuse et mes fiches de rendez-vous. J’ai été de l’autre côté du stand, et j’y ai appris ce dont une équipe commerciale a besoin en rentrant d’un salon.",
      "Puis est venue Nexora Strategy. C’est sous ce nom que j’ai monté, seule, mes premiers salons et mes premières soirées pour des clients : le JFR, SantExpo, Euronaval, C!Print, le Salon de la Photo, les Tech Days. Maison Mestier est née de Nexora, avec une équipe et bien plus de métiers. Nexora se consacre désormais au conseil, à l’audit et à la formation.",
      "Quand on vous propose un salon, un site ou une campagne digitale, on sait aussi vous dire ce que ça coûte vraiment et ce que ça doit vous rapporter. Et le jour du montage, on est toujours sur place.",
    ],
  },
  {
    id: "lea", nom: "Léa Nicaise, chargée de création",
    textes: [
      "Léa s’est formée au design de mobilier et d’espace à KEDGE, puis à l’École polytechnique de Milan. Elle travaille d’abord en volumes. Sur un stand ou dans un pop-up, elle modélise l’espace en 3D, puis dessine elle-même le comptoir, les présentoirs et les assises, qui partent ensuite à la menuiserie.",
      "Elle signe aussi les identités et le graphisme. Le logo d’une marque, son carton d’invitation et le meuble sur lequel il sera posé sortent donc de la même main.",
    ],
  },
  {
    // (6 Dec. 2026, late evening, the user's request) no name, no face, no past and no client of his: nothing on the
    // site may let anyone recognise him. What he does, in his own words, stays.
    id: "developpeur", nom: "Notre développeur web, mobile et 3D",
    textes: [
      // his own words (6 Dec. 2026): what he does, set in the page's voice
      "Il conçoit et développe des sites et des applications mobiles, du design à la mise en ligne. Il maîtrise les CMS, pour que vous modifiiez votre site vous-même, et sait aussi tout développer sur mesure. Sa spécialité, ce sont les animations 3D : elles donnent du mouvement et de la vie à un site, pour qu’il ne reste pas une page figée. Il s’occupe aussi du référencement et de la conversion : qu’on vous trouve sur Google, puis qu’une visite devienne une demande.",
    ],
  },
];

/** Each person's portrait (ambiance/Portrait.tsx): a real photograph where one exists, otherwise their initials (the
 *  developer: neither, the screen of points). The history carries the founder's photograph (sent by the user on
 *  6 Dec. 2026, late evening): it is her story, in her « je », signed above. */
const INITIALES: Record<string, readonly [string, string] | undefined> = { lea: ["L", "N"] };
const PHOTOS: Record<string, string | undefined> = { histoire: path("/images/equipe/fondatrice") };
/** Photographs taken against a light wall (personnes.css: the sheet takes the wall's tone, the M is pressed into it). */
const CLAIRES = new Set(["histoire"]);

/**
 * The history's sheet: the same sheet as the members' portraits (moved by ambiance/personnes.ts), with no initials,
 * since it is no one's: the house M alone, dry-embossed large in its middle (maison.css). Decorative.
 */
function FeuilleMaison() {
  return <span className="lm-portrait" aria-hidden="true" data-portrait="maison">
    <span className="lm-portrait__feuille sq">
      <span className="lm-portrait__m"><Monogram state="gaufrage" size="100%" /></span>
    </span>
  </span>;
}

/** « Nos partenaires », in the card’s order and its bold: partners, never members of the Maison. */
const PARTENAIRES: { id: string; texte: ReactNode }[] = [
  { id: "standiste", texte: <><strong>Un standiste.</strong> Il s’occupe de l’aménagement complet des stands et nous accompagne sur chaque salon. Sa société a sa propre menuiserie, en région parisienne{NNBSP}: les meubles dessinés par Léa y sont fabriqués, et on peut aller les voir avant leur départ.</> },
  { id: "galeriste", texte: <><strong>Morgane Goulot</strong>, galeriste et fondatrice de <a className="link" href="https://tglgallery.com" rel="noopener">TGL gallery</a>. Elle choisit des œuvres d’art contemporaines en lien avec votre marque et les installe pour vos soirées, vos showrooms et vos pop-up. Sa dernière exposition s’est tenue à l’Hôtel &amp; Spa du Castellet, cinq-étoiles Relais &amp; Châteaux dans le Var.</> },
  { id: "photographe", texte: <><strong>Un photographe</strong>, sur vos salons et vos soirées, et pour vos photos de marque.</> },
  { id: "impression", texte: <><strong>Un atelier d’impression</strong>, où sont fabriqués les supports{NNBSP}: cartons d’invitation, plaquettes, coffrets, signalétique.</> },
  { id: "broderie", texte: <><strong>Un atelier de broderie</strong>, pour les tenues d’équipe et les pièces de lancement.</> },
  { id: "textile", texte: <><strong>Une créatrice textile.</strong> Elle a lancé sa propre marque et possède sa presse. Formée au graphisme, elle dessine avec nous les tenues d’équipe et les pièces de lancement.</> },
  { id: "renfort", texte: <><strong>Des équipes de renfort</strong>, en développement comme en production, quand un projet grossit.</> },
  { id: "techniciens", texte: <><strong>Des techniciens</strong> lumière, son et vidéo, qu’on choisit selon le lieu et le projet.</> },
];

/** Each atelier in one line, as the card « Accueil » says it (1 December 2026). */
const DESCRIPTION_OFFRE: Record<(typeof offres)[number]["slug"], string> = {
  salons: "Du dossier exposant au dernier contact relancé.",
  digital: "Des sites et des applications reliés à vos outils, qu’on trouve sur Google comme dans les IA.",
  lieux: "Ouvrir ou rouvrir une boutique, un showroom, un hôtel, ou un pop-up de quelques semaines.",
  lancements: "Soirées, lancements de produit et relations presse.",
};

// « Un projet, trois gestes. » (§9.8.1, the Maison’s earlier site, word for word). Each gesture is a state of the
// same stand, seen from the same camera: out of focus (the conversation), drawn, then built in daylight. That camera
// looks down on the stand (6 Dec 2026, public/seuil/vues/plan-*): the home already shows it under the red arch.
const GESTES = [
  { n: "01", title: "Écouter.", name: "Écouter", state: "plan-flou-sujet",
    text: "On regarde comment votre produit se vend et qui vient le découvrir. Ensemble, on fixe ce que cette personne doit pouvoir voir, comprendre ou essayer.",
    alt: "Le stand de la Maison vu d’en haut, encore flou, dans un atelier baigné de lumière." },
  { n: "02", title: "Donner forme.", name: "Donner forme", state: "plan-trait",
    text: "On met le parcours en images. Un plan de stand permet de discuter d’une circulation, une maquette de site de tester le chemin jusqu’à la fiche produit.",
    alt: "Le même stand dessiné au trait, vu d’en haut : le socle, le portique, le comptoir et le mur d’image." },
  { n: "03", title: "Faire vivre.", name: "Faire vivre", state: "plan-jour-sujet",
    text: "On partage les plans validés avec le menuisier avant le montage. Sur le site, le développeur vérifie que le parcours et ses raccordements fonctionnent avant la mise en ligne.",
    alt: "Le rendu du stand vu d’en haut : le portique laqué, le comptoir d’accueil cannelé et le mur d’image au monogramme, sur leur socle de pierre claire." },
];

// (6 Dec 2026, « la même revient plusieurs fois ») The Maison has its own views of the stand, rendered from the home’s
// scene (public/seuil/vues): from the aisle at a visitor’s height for the hero, from above for the gestures.
const PLATES = path("/seuil/vues/");
const SIZES: Record<string, { l: [number, number]; p: [number, number] }> = {
  "allee-jour-fond": { l: [3168, 1980], p: [1264, 2734] },
  "allee-jour-sujet": { l: [3600, 2250], p: [1460, 3160] },
  "plan-jour-fond": { l: [3168, 1980], p: [1264, 2734] },
  "plan-jour-sujet": { l: [3600, 2250], p: [1460, 3160] },
  "plan-flou-sujet": { l: [3600, 2250], p: [1460, 3160] },
  "plan-trait": { l: [3600, 2250], p: [1460, 3160] },
};

/**
 * One plate of the stand (public/seuil/vues): AVIF then WebP, a portrait render of the same scene (its own camera,
 * never a crop) when `portrait` matches. Fond and sujet share one geometry, so stacked with the same object-fit
 * and object-position they register exactly.
 */
function Plate({ name, portrait, eager, alt = "" }: { name: string; portrait: string; eager?: boolean; alt?: string }) {
  const s = SIZES[name];
  const b = PLATES + name;
  return <picture>
    <source media={portrait} type="image/avif" srcSet={b + "-p.avif"} width={s.p[0]} height={s.p[1]} />
    <source media={portrait} srcSet={b + "-p.webp"} width={s.p[0]} height={s.p[1]} />
    <source type="image/avif" srcSet={b + "-l.avif"} />
    <img className="lm-plate" src={b + "-l.webp"} alt={alt} width={s.l[0]} height={s.l[1]}
      loading={eager ? "eager" : "lazy"} decoding={eager ? "sync" : "async"} fetchPriority={eager ? "high" : undefined} draggable={false} />
  </picture>;
}

/** The hero follows the screen’s shape (portrait renders from 4:5 down, as the home); the windows follow phones. */
const HERO_PORTRAIT = "(max-aspect-ratio: 4/5)";
const WINDOW_PORTRAIT = "(max-width: 767px)";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** The gestures’ signs, in order (the library’s DESSINS_GESTES). */
const SIGNES_GESTES: ComponentType<DessinProps>[] = [GesteEcouter, GesteDonnerForme, GesteFaireVivre];
type Pilotes = MutableRefObject<Pilote | null>[];

/**
 * A sign traced by its pilot without React renders (placement §0.3): a proxy carries the progress, so a resize in the
 * middle of a stroke rebuilds the drawing where it stands. Arriving: `duree` s, linear (each stroke keeps its own
 * mm-out); leaving ≈ 1.4 × faster (§2.10).
 */
function traceur(pilote: MutableRefObject<Pilote | null>, duree = 1.4) {
  const proxy = { p: 0 };
  let tw: gsap.core.Tween | null = null;
  const set = (p: number) => { proxy.p = p; tw?.kill(); tw = null; pilote.current?.progression(p); };
  const to = (p: number) => {
    if (Math.abs(proxy.p - p) < 1e-3) return;
    tw?.kill();
    const d = (p > proxy.p ? duree : duree / 1.4) * Math.abs(p - proxy.p);
    tw = gsap.to(proxy, { p, duration: Math.max(0.2, d), ease: "none", onUpdate: () => pilote.current?.progression(proxy.p) });
  };
  return { set, to, get p() { return proxy.p; }, kill: () => { tw?.kill(); tw = null; } };
}

export default function Maison() {
  const root = useRef<HTMLElement>(null);
  const opening = useRef<HTMLDivElement>(null);
  // the pilots of the three gestures’ signs: filled by each drawing once it is armed
  const pGestes: Pilotes = [useRef<Pilote | null>(null), useRef<Pilote | null>(null), useRef<Pilote | null>(null)];
  useArrival(opening);
  useLines(root);
  useStickyFade(root, ".lm-ateliers__head");

  // « Les personnes » (ambiance/personnes.ts): the portraits, the person being read, the partners.
  useMotion(root, ({ reduce, scope }) => personnes(scope, {
    reduce, mobile: window.matchMedia(MQ.mobile).matches, fine: window.matchMedia(MQ.fine).matches,
  }), []);

  useMotion(root, ({ gsap, reduce, scope }) => {
    const cleanups: (() => void)[] = [];
    const desk = window.matchMedia(MQ.mobile).matches === false;
    // While ScrollTrigger refreshes (a late picture, the fonts, a resize) it measures the page from the top: the scroll
    // callbacks then see a progress of 0 for an instant. Nothing here reacts to that (a sign would unwind and redraw
    // under the reader's eyes); each part re-reads its real state once the refresh is over.
    let refait = false;
    const apres: (() => void)[] = [];
    const debutRefait = () => { refait = true; };
    const finRefait = () => { refait = false; apres.forEach(f => f()); };
    ScrollTrigger.addEventListener("refreshInit", debutRefait);
    ScrollTrigger.addEventListener("refresh", finRefait);
    cleanups.push(() => { ScrollTrigger.removeEventListener("refreshInit", debutRefait); ScrollTrigger.removeEventListener("refresh", finRefait); });

    /* ── 1 · The lacquer sheen: one soft band crosses the portique as the page leaves the room ─────── */
    const hero = scope.querySelector<HTMLElement>(".lm-hero");
    const band = scope.querySelector<HTMLElement>(".lm-sheen i");
    if (hero && band && !reduce) {
      const st = ScrollTrigger.create({
        trigger: hero, start: "top top", end: "bottom top", invalidateOnRefresh: true,
        onUpdate: self => gsap.set(band, { xPercent: -18 + self.progress * 44 }),
      });
      gsap.set(band, { xPercent: -18 + st.progress * 44 });
      cleanups.push(() => { st.kill(); gsap.set(band, { clearProps: "transform" }); });
    }

    /* ── 2 · The lit paragraph (litWords): the only text that scrubs ───────────────────────────────── */
    const lit = scope.querySelector<HTMLElement>(".lm-lit");
    if (lit) {
      const words = litWords(lit);
      cleanups.push(() => words.revert());
      if (!reduce) {
        const st = ScrollTrigger.create({
          trigger: lit, start: "top 86%", end: "bottom 52%", invalidateOnRefresh: true,
          onUpdate: self => words.set(self.progress),
        });
        words.set(st.progress);
        cleanups.push(() => st.kill());
      } else words.set(1);
    }

    /* ── 3 · Trois gestes: the step on the reading line sets the window; the line fills with the scroll ── */
    const steps = Array.from(scope.querySelectorAll<HTMLElement>(".lm-geste"));
    const stage = scope.querySelector<HTMLElement>(".lm-stage");
    const list = scope.querySelector<HTMLElement>(".lm-gestes__steps");
    if (steps.length && stage && list) {
      let active = -1;
      const setActive = (i: number) => {
        if (i === active) return;
        active = i;
        stage.setAttribute("data-step", String(i));
        steps.forEach((s, k) => s.toggleAttribute("data-active", k === i));
      };
      const fills = Array.from(stage.querySelectorAll<HTMLElement>(".lm-legend__bar i"));
      const fill = (p: number) => fills.forEach((f, k) => { f.style.transform = `scaleX(${clamp01(p * fills.length - k).toFixed(4)})`; });
      // The window follows the reading, scrubbed (same camera, so the states register): around each boundary
      // between two gestures (±.07 of the list) the blur resolves into the drawing, then the drawing into the
      // built stand. Reduced motion: the states snap (CSS, .3 s).
      const states = Array.from(stage.querySelectorAll<HTMLElement>(".lm-window__state"));
      const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
      const blend = (p: number) => {
        const n = states.length;
        const t = states.map((_, k) => (k === 0 ? 1 : smooth(k / n - 0.07, k / n + 0.07, p)));
        states.forEach((el, k) => { el.style.opacity = (t[k] * (k < n - 1 ? 1 - t[k + 1] : 1)).toFixed(3); });
      };
      if (!reduce && desk) stage.setAttribute("data-scrub", "");
      // The gestures’ signs (placement P4), one in view at a time (R1). Desktop: the step that has reached the reading
      // line shows its sign, drawn .3 s after the window changes state (never with it); the one before it fades
      // (.32 s). Phones (no window): the sign that has risen above 72 % of the screen. Each draws over 1.6 s, so the
      // screen completes after the visitor stops. Reduced motion: the same one sign in view, finished and still (the
      // library never draws under reduced motion), shown without a fade.
      const signes = pGestes.map(p => traceur(p, 1.6));
      const marques = steps.map(s => s.querySelector<HTMLElement>(".lm-geste__signe"));
      let trace = -1, attente = 0;
      const tracer = (k: number) => {
        if (k === trace) return;
        trace = k;
        steps.forEach((s, j) => s.toggleAttribute("data-trace", j === k));
        window.clearTimeout(attente);
        if (k < 0) return;
        signes[k].set(0);
        attente = window.setTimeout(() => signes[k].to(1), 300);
      };
      list.setAttribute("data-pas", "");
      if (!reduce) signes.forEach(t => t.set(0));
      const pick = () => {
        const line = window.innerHeight * 0.5;
        let best = 0, reached = -1;
        steps.forEach((s, k) => { if (s.getBoundingClientRect().top <= line) { best = k; reached = k; } });
        setActive(best);
        if (desk) tracer(reached);
        else {
          let vu = -1;
          marques.forEach((m, k) => { if (m && m.getBoundingClientRect().top <= window.innerHeight * 0.72) vu = k; });
          tracer(vu);
        }
      };
      const st = ScrollTrigger.create({
        trigger: list, start: "top 50%", end: "bottom 50%", invalidateOnRefresh: true,
        onUpdate: self => { if (refait) return; fill(self.progress); pick(); if (stage.hasAttribute("data-scrub")) blend(self.progress); },
      });
      const lire = () => { fill(st.progress); pick(); if (stage.hasAttribute("data-scrub")) blend(st.progress); };
      lire();
      apres.push(lire);
      if (!desk) setActive(0);
      cleanups.push(() => {
        st.kill();
        window.clearTimeout(attente);
        signes.forEach(t => { t.kill(); t.set(1); });
        list.removeAttribute("data-pas");
        steps.forEach(s => s.removeAttribute("data-trace"));
        stage.removeAttribute("data-step");
        stage.removeAttribute("data-scrub");
        states.forEach(el => el.style.removeProperty("opacity"));
        steps.forEach(s => s.removeAttribute("data-active"));
        fills.forEach(f => f.style.removeProperty("transform"));
      });
    }

    return () => cleanups.forEach(c => c());
  }, []);

  return <main ref={root} id="contenu" className="salle salle--maison" tabIndex={-1}>

    {/* 1 · L’entrée: the stand in daylight. Planes: fond P−2, sujet P−1 (the engine moves them, anchored at the top:
        the first frame is the designed still); text on P0. The room’s floor fades into the page’s porcelain. */}
    <section className="lm-hero" data-hour="jour" aria-labelledby="maison-titre" data-depth-scene="pointer" data-depth-anchor="top"
      style={{ "--laque-l": `url(${PLATES}allee-laque-l.webp)`, "--laque-p": `url(${PLATES}allee-laque-p.webp)` } as CSSProperties}>
      <div className="lm-hero__room" aria-hidden="true">
        <div className="lm-hero__plane" data-depth="-2"><Plate name="allee-jour-fond" portrait={HERO_PORTRAIT} eager /></div>
        <div className="lm-hero__plane" data-depth="-1">
          <div className="lm-hero__stand">
            <Plate name="allee-jour-sujet" portrait={HERO_PORTRAIT} eager />
            <span className="lm-sheen"><i /></span>
          </div>
        </div>
        <span className="lm-hero__floor" />
      </div>
      <div ref={opening} className="salle-grid lm-hero__grid">
        <Crumbs className="lm-crumbs" items={[{ label: "Accueil", href: path("/") }, { label: "La Maison" }]} />
        <h1 className="t-statement lm-title" id="maison-titre" data-entree="title">
          <span className="lm-title__line">La Maison,</span> <span className="lm-title__line">et ceux qui la font</span>
        </h1>
        <div className="t-lead lm-lead" data-entree="lead">
          <p>{ACCROCHE}</p>
          <p className="t-caption lm-signature">{SIGNATURE}</p>
        </div>
        <div className="lm-hero__actions" data-entree="more">
          <Pill variant="ink" icon="fleche" sceau href={path("/projet/")} magnetic data-brief-open="" aria-haspopup="dialog">Écrire à la Maison</Pill>
          <TextLink kind="go" href="#ateliers">Voir les ateliers</TextLink>
        </div>
      </div>
    </section>

    {/* 2 · Ceux qui la font: where the Maison is based (card « Accueil »), then the Maison’s history and the card’s
        two other members. Each heading holds beside its text on desktop while it is read (maison.css). Real
        photographs only (the founder's, 6 Dec. 2026); none is invented. */}
    <section className="lm-qui" data-hour="jour" data-depth-scene="">
      <div className="salle-grid lm-qui__grid">
        <figure className="lm-qui__figure">
          <Media src={path("/metiers/v4/intendance.webp")} avif width={1080} height={720} depth={-1} overscan={10}
            alt={atelierPlate.intendance.alt} sizes="(max-width: 767px) 90vw, 40vw" />
          {/* a synthetic image: captioned « Mise en situation » as everywhere else (the mentions légales say what they are) */}
          <figcaption className="t-caption">Mise en situation · {atelierPlate.intendance.caption}</figcaption>
        </figure>
        <p className="t-lead lm-lit lm-qui__lieu">On est basés entre Provence et Côte d’Azur, et on travaille partout en France et à l’étranger.</p>
        <div className="lm-equipe">
          {EQUIPE.map(({ id, nom, textes }) => <div key={id} className="lm-personne">
            <div className="lm-personne__tete">
              {id === "histoire" && !PHOTOS[id] ? <FeuilleMaison /> : <Portrait initiales={INITIALES[id]} photo={PHOTOS[id]} clair={CLAIRES.has(id)} />}
              <h2 className="t-index lm-personne__nom" id={"maison-" + id}>{nom}</h2>
            </div>
            <div className="lm-personne__texte">
              {/* read in line by line as the page goes down (ScrollReveals, « lecture »: the user, 6 Dec. 2026, night) */}
              {textes.map((texte, i) => <p key={i} className="t-body" data-reveal="lecture">{texte}</p>)}
            </div>
          </div>)}
        </div>
      </div>
    </section>

    {/* 2 bis · Nos partenaires: as the card presents them, partners the Maison coordinates, never its members */}
    {/* « pose » (the wheel's tempo, lib/motion/partition.ts): the partners are read like the people before them, so
        the pace does not quicken between « Les personnes » (pose) and « Un projet, trois gestes » (lent) */}
    <section className="lm-partenaires" data-hour="jour" aria-labelledby="maison-partenaires" data-tempo="pose">
      <div className="salle-grid lm-partenaires__grid">
        <h2 className="t-statement lm-partenaires__title" id="maison-partenaires" data-lines="">Nos partenaires</h2>
        <p className="t-lead lm-partenaires__lead" data-reveal="rise">Ils ne font pas partie de la Maison, mais on travaille avec eux sur chaque projet et on les connaît bien. C’est la Maison qui les coordonne{NNBSP}: vous n’avez pas à les gérer.</p>
        <ul className="lm-partenaires__liste" role="list">
          {PARTENAIRES.map(({ id, texte }) => <li key={id} className="lm-partenaire">
            <p className="t-body">{texte}</p>
          </li>)}
        </ul>
      </div>
    </section>

    {/* 3 · Un projet, trois gestes */}
    <section className="lm-gestes" data-hour="jour" aria-labelledby="maison-gestes" data-depth-scene="">
      <div className="salle-grid lm-gestes__grid">
        <header className="lm-gestes__head">
          <p className="t-caption lm-thread" data-reveal="rise">Tout commence par une conversation.</p>
          <h2 className="t-statement lm-gestes__title" id="maison-gestes" data-lines="">Un projet, trois gestes.</h2>
          <p className="t-lead lm-gestes__lead" data-reveal="rise">D’un stand à son prolongement en ligne, on vérifie ensemble les choix avant la fabrication ou le développement.</p>
        </header>
        <ol className="lm-gestes__steps" role="list">
          {GESTES.map((g, i) => <li key={g.n} className="lm-geste" data-active={i === 0 ? "" : undefined}>
            {/* Phones (and the reading order): each gesture keeps its own still */}
            <figure className="lm-geste__still lm-window sq" data-depth-frame="">
              <span className="lm-window__plane" data-depth="-2"><Plate name="plan-jour-fond" portrait={WINDOW_PORTRAIT} /></span>
              <span className="lm-window__plane" data-depth="-1"><Plate name={g.state} portrait={WINDOW_PORTRAIT} alt={g.alt} /></span>
            </figure>
            <span className="lm-geste__signe" aria-hidden="true">
              {(() => { const Signe = SIGNES_GESTES[i]; return <Signe size="100%" tone="ink" decorative progress={0} pilote={pGestes[i]} />; })()}
            </span>
            <h3 className="t-index lm-geste__title">{g.title}</h3>
            <p className="t-body lm-geste__text">{g.text}</p>
          </li>)}
        </ol>
        {/* Desktop: one window that stays; the gesture on the reading line sets its state */}
        <div className="lm-stage" data-step="0" aria-hidden="true">
          <figure className="lm-window lm-stage__window sq" data-depth-frame="">
            <span className="lm-window__plane" data-depth="-2"><Plate name="plan-jour-fond" portrait={WINDOW_PORTRAIT} /></span>
            <span className="lm-window__plane" data-depth="-1">
              {GESTES.map((g, i) => <span key={g.n} className="lm-window__state" data-k={i}><Plate name={g.state} portrait={WINDOW_PORTRAIT} /></span>)}
            </span>
          </figure>
          <div className="lm-legend">
            {GESTES.map((g, i) => <span key={g.n} className="lm-legend__item" data-k={i}>
              <span className="lm-legend__bar"><i /></span>
              <span className="t-caption lm-legend__name">{g.name}</span>
            </span>)}
          </div>
        </div>
      </div>
    </section>

    {/* 4 · Les quatre ateliers */}
    <section className="lm-ateliers" id="ateliers" data-hour="jour" aria-labelledby="maison-ateliers">
      <div className="salle-grid lm-ateliers__grid">
        <header className="lm-ateliers__head">
          <h2 className="t-statement lm-ateliers__title" id="maison-ateliers" data-lines="">Nos quatre ateliers.</h2>
          {/* card « Accueil »: the Marque is the common ground of every project, not a fifth atelier */}
          <p className="t-body lm-ateliers__lead" data-reveal="rise">Dans chaque projet, on s’occupe aussi de <a className="link" href={path("/marque/")}>votre marque</a>{NNBSP}: identité, images, réputation.</p>
          <p className="lm-ateliers__go" data-reveal="rise"><TextLink kind="go" href={path("/ateliers/")}>Tous les ateliers</TextLink></p>
        </header>
        <div className="lm-index">
          <ul className="lm-rows" role="list">
            {offres.map(({ slug, label }) => {
              const { thumb } = atelierPlate[slug];
              return <li key={slug}>
                <a className="lm-row" href={atelierPath(slug)}>
                  <span className="lm-row__thumb" aria-hidden="true">
                    <picture>
                      <source type="image/avif" srcSet={path(thumb.avif)} />
                      <img src={path(thumb.webp)} alt="" width={192} height={192} loading="lazy" decoding="async" />
                    </picture>
                  </span>
                  <span className="lm-row__words">
                    <span className="t-index lm-row__name">{label}</span>
                    <span className="t-ui lm-row__line">{DESCRIPTION_OFFRE[slug]}</span>
                  </span>
                  <span className="lm-row__go" aria-hidden="true"><UiIcon name="suite" /></span>
                </a>
              </li>;
            })}
          </ul>
        </div>
      </div>
    </section>

    {/* 5 · L’action: the card’s call, and the brief (« Écrire à la Maison »); beside it, the atelier drawing */}
    <section className="lm-action" data-hour="jour" aria-labelledby="maison-action">
      <div className="salle-grid lm-action__grid">
        <h2 className="t-statement lm-action__title" id="maison-action" data-lines="">Vous voulez savoir qui travaillera sur votre projet{NNBSP}?</h2>
        {/* (the card names a person here; the site speaks of the Maison and promises nothing more: 6 Dec. 2026) */}
        <p className="t-lead lm-action__lead" data-reveal="rise">Écrivez à la Maison, on vous répond directement.</p>
        <div className="lm-action__pill" data-reveal="rise">
          <Pill variant="red" icon="fleche" sceau href={path("/projet/")} magnetic data-brief-open="" aria-haspopup="dialog">Écrire à la Maison</Pill>
        </div>
        <div className="lm-action__dessin">
          <StandEnAxonometrie tone="ink" decorative />
        </div>
      </div>
    </section>
  </main>;
}
