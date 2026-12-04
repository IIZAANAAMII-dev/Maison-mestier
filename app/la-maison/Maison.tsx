"use client";

/* ════════════════════════════════════════════════════════════════════
   /la-maison/ « La Maison » (owner: page-maison · direction §9.3 P1, §9.7–§9.10).
   The team, workshops and partners follow docs/atelier/BRIEF-TRELLO-SITE-2026-12-01.md.
     1 L’entrée       the stand in daylight, in its room (planes P−2 fond, P−1 sujet, a lacquer sheen tied to
                      the scroll); the h1, one plain line, one action. The room’s floor becomes the page.
     2 Qui nous sommes the project team and the production partners, with a working document from the atelier.
     3 Trois gestes   « Un projet, trois gestes. »: a sticky window where the same stand is heard (out of
                      focus), drawn, then built, as the visitor reads 01 · 02 · 03; a 2 px line fills.
                      Each gesture carries its house drawing (placement P4, §9.14 « traits »): on desktop the
                      step on the reading line draws its sign .3 s after the window changes state (one sign
                      in view); phones draw each sign as it enters. Phones and reduced motion: each gesture
                      keeps its own still; reduced motion, every sign finished.
     4 Quatre ateliers  each row leads to one of the four current offers.
     5 Nos essentiels the page’s one chapter on deep red lacquer (§9.17: ivory type, ivory signs, the fil in
                      ivory), as on the home. Three items on one thread: « le fil » leaves each numeral toward
                      the next; each item’s sign (DESSINS_ESSENTIELS, placement P2) draws itself as the fil
                      passes its numeral, and unwinds when the visitor scrolls back (leaving ≈ 1.4 × faster).
                      The lacquer is a sheet: it arrives under the house fold (§9.15), holds for a beat
                      (sticky, 48 svh; phones 32) while a light travels along the fil, then its foot lifts
                      like a sheet of paper and the night shows behind it (≥ 70 svh). Never glued to the night.
     6 Le portique    one study, full bleed, on night; the honest line under its name.
     7 L’action       « Quel est votre projet ? » and the brief (data-brief-open); beside it, the atelier drawing
                      in axonometry, drawn once as it enters (ink: the
                      red pill is the page’s one red accent). A porcelain sheet that rises over the study
                      (« monter », §5.1).
   Spacing (§9.19, owner: resp-pages): the tokens of app/globals.css only (--section, --s-*, --gap-*): every
   calm section keeps 160 px (phones 96) above and below, nothing sits closer than 24 px to an unrelated thing.
   ════════════════════════════════════════════════════════════════════ */

import { useRef, type ComponentType, type CSSProperties, type MutableRefObject } from "react";
import { atelierPath, path, studies } from "../../lib/maison";
import { atelierPlate, studyPath } from "../../lib/pavillon";
import { offres } from "../../lib/offres";
import { MQ, ScrollTrigger, gsap, litWords, recede, useMotion } from "../../lib/motion";
import { Media } from "../../components/graphics";
// The house drawings, by file (direction §9.11, placement §0.3): only the seven this page shows.
import type { Pilote } from "../../components/dessins/anime";
import type { DessinProps } from "../../components/dessins/types";
import { GesteEcouter } from "../../components/dessins/GesteEcouter";
import { GesteDonnerForme } from "../../components/dessins/GesteDonnerForme";
import { GesteFaireVivre } from "../../components/dessins/GesteFaireVivre";
import { EssentielInterlocuteur } from "../../components/dessins/EssentielInterlocuteur";
import { EssentielDirection } from "../../components/dessins/EssentielDirection";
import { EssentielDetail } from "../../components/dessins/EssentielDetail";
import { StandEnAxonometrie } from "../../components/dessins/StandEnAxonometrie";
import { Pill, TextLink, UiIcon } from "../../components/global/ui";
import { Crumbs, useArrival, useLines, useStickyFade } from "../_salles/Salle";
import { NNBSP } from "../_salles/text";
import "./maison.css";

const EQUIPE = [
  {
    name: "Anne-Laure", role: "Fondatrice",
    text: "Avec Anne-Laure, on commence par ce que vous vendez, à qui et pourquoi on vous choisit. À partir de cet échange, on détermine les ateliers à réunir et les décisions à prendre avant le jour J.",
  },
  {
    name: "Léa Nicaise", role: "Direction artistique et modélisation 3D",
    text: "Léa dessine l’identité et la traduit en volumes. Sur son plan de stand, on peut déjà vérifier ce qu’un visiteur aperçoit depuis l’allée et où il pourra essayer le produit.",
  },
  {
    name: "Le développeur", role: "Sites, boutiques et applications",
    text: "Il construit le parcours en ligne avec Léa. Pour une boutique, cela va de la fiche produit à la commande, avec les raccordements nécessaires aux outils de vente ou de stock.",
  },
];

const DESCRIPTION_OFFRE: Record<(typeof offres)[number]["slug"], string> = {
  "stands-salons": "Choisir l’emplacement, dessiner le stand et préparer le montage.",
  digital: "Concevoir le site, la boutique ou l’application autour du produit et de vos outils.",
  ephemere: "Organiser l’accueil et le parcours d’une boutique, d’un showroom ou d’un hôtel.",
  evenement: "Préparer les invitations, la régie et l’accueil le jour du lancement.",
};

// « Un projet, trois gestes. » (§9.8.1, the Maison’s earlier site, word for word). Each gesture is a state of the
// same stand, seen from the same camera: out of focus (the conversation), drawn, then built in daylight.
const GESTES = [
  { n: "01", title: "Écouter.", name: "Écouter", state: "flou-sujet",
    text: "On regarde comment votre produit se vend et qui vient le découvrir. Ensemble, on fixe ce que cette personne doit pouvoir voir, comprendre ou essayer.",
    alt: "Le stand de la Maison, encore flou, dans un atelier baigné de lumière." },
  { n: "02", title: "Donner forme.", name: "Donner forme", state: "trait",
    text: "Léa met le parcours en images. Un plan de stand permet de discuter d’une circulation, une maquette de site de tester le chemin jusqu’à la fiche produit.",
    alt: "Le même stand dessiné au trait : le portique, le comptoir et le mur d’image." },
  { n: "03", title: "Faire vivre.", name: "Faire vivre", state: "jour-sujet",
    text: "On partage les plans validés avec le menuisier avant le montage. Sur le site, le développeur vérifie que le parcours et ses raccordements fonctionnent avant la mise en ligne.",
    alt: "Le rendu du stand : un portique en laque rouge, un comptoir d’accueil et un mur d’image sur une estrade ivoire." },
];

/** « Nos essentiels » (§9.8.2): existing copy. */
const ESSENTIELS = [
  "Une interlocutrice suit vos décisions du premier échange jusqu’à la livraison.",
  "Une direction de création commune à chaque atelier.",
  "Un dernier contrôle sur place ou à l’écran, selon le projet.",
];

const PLATES = path("/seuil/v4/");
const SIZES: Record<string, { l: [number, number]; p: [number, number] }> = {
  "jour-fond": { l: [3168, 1980], p: [1264, 2734] },
  "jour-sujet": { l: [3600, 2250], p: [1460, 3160] },
  "flou-sujet": { l: [3600, 2250], p: [1460, 3160] },
  trait: { l: [3600, 2250], p: [1460, 3160] },
};

/**
 * One plate of the stand (public/seuil/v4): AVIF then WebP, a portrait render of the same scene (its own camera,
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

/** The gestures’ and the essentials’ signs, in order (the library’s DESSINS_GESTES and DESSINS_ESSENTIELS). */
const SIGNES_GESTES: ComponentType<DessinProps>[] = [GesteEcouter, GesteDonnerForme, GesteFaireVivre];
const SIGNES_ESSENTIELS: ComponentType<DessinProps>[] = [EssentielInterlocuteur, EssentielDirection, EssentielDetail];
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
  // the pilots of the six signs (three gestures, three essentials): filled by each drawing once it is armed
  const pGestes: Pilotes = [useRef<Pilote | null>(null), useRef<Pilote | null>(null), useRef<Pilote | null>(null)];
  const pEssentiels: Pilotes = [useRef<Pilote | null>(null), useRef<Pilote | null>(null), useRef<Pilote | null>(null)];
  useArrival(opening);
  useLines(root);
  useStickyFade(root, ".lm-ateliers__head");

  useMotion(root, ({ gsap, reduce, scope }) => {
    const cleanups: (() => void)[] = [];
    const desk = window.matchMedia(MQ.mobile).matches === false;
    // While ScrollTrigger refreshes (a late picture, the fonts, a resize) it measures the page from the top: the scroll
    // callbacks then see a progress of 0 for an instant. Nothing here reacts to that (a sign would unwind and redraw
    // under the reader's eyes); each part re-reads its real state once the refresh is over.
    let refait = false;
    const apres: (() => void)[] = [];
    // « Nos essentiels » stands in one column on tablets and phones: its fil then runs down (read at each refresh)
    let colonne = false;
    const rang = scope.querySelector<HTMLElement>(".lm-ess__rang");
    const orienter = () => { colonne = !!rang && getComputedStyle(rang).flexDirection === "column"; };
    orienter();
    const debutRefait = () => { refait = true; orienter(); };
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

    /* ── 5 · « Le fil »: a hairline draws across the numerals over 40 svh (vertical on phones) ───────── */
    // Each item’s sign (placement P2) draws a beat after the fil passes its numeral (1.6 s, so the screen completes
    // once the visitor stops) and unwinds when the fil runs back above it. Reduced motion: all drawn (the library).
    // The fil is three segments, one leaving each numeral (never behind a numeral: the lacquer is not a flat colour).
    const fils = Array.from(scope.querySelectorAll<HTMLElement>(".lm-ess__fil i"));
    const ess = scope.querySelector<HTMLElement>(".lm-ess__list");
    if (fils.length && ess) {
      // Reduced motion: the fil is whole (its default in maison.css) and every sign is drawn (the library).
      if (!reduce) {
        const tirer = (p: number) => fils.forEach((f, k) => { f.style.transform = `${colonne ? "scaleY" : "scaleX"}(${clamp01(p * fils.length - k).toFixed(4)})`; });
        const signes = pEssentiels.map(p => traceur(p, 1.6));
        const dessine = [false, false, false];
        const attentes = [0, 0, 0];
        const passer = (p: number, net = false) => signes.forEach((t, i) => {
          const seuil = i / 3 + 0.03;
          const voulu = dessine[i] ? p > seuil - 0.02 : p > seuil;   // a little hysteresis at the numeral
          if (voulu === dessine[i] && !net) return;
          dessine[i] = voulu;
          window.clearTimeout(attentes[i]);
          if (net) t.set(voulu ? 1 : 0);
          else if (voulu) attentes[i] = window.setTimeout(() => t.to(1), 250); // the pen follows the fil, a beat after it
          else t.to(0);
        });
        const st = ScrollTrigger.create({
          trigger: ess, start: "top 82%", end: () => "+=" + Math.round(window.innerHeight * 0.4), invalidateOnRefresh: true,
          onUpdate: self => { if (refait) return; tirer(self.progress); passer(self.progress); },
        });
        tirer(st.progress);
        passer(st.progress, true);
        apres.push(() => { tirer(st.progress); passer(st.progress); });
        cleanups.push(() => { st.kill(); attentes.forEach(a => window.clearTimeout(a)); signes.forEach(t => { t.kill(); t.set(1); }); fils.forEach(f => f.style.removeProperty("transform")); });
      }
    }

    /* ── 5 bis · The lacquer sheet (§9.17, §9.15): the house fold on both edges, and a held beat ───────── */
    // In: the sheet's top edge is the fold, a pen-stroke arc whose left side leads; it flattens as the sheet reaches
    // the top of the screen (scrubbed over its 100 svh of arrival). The porcelain shows above it.
    // Tenue: the sheet then holds (sticky) for 48 svh (phones 32): nothing new arrives; the signs finish, a light
    // travels along the fil, the lacquer's band of light follows the scroll.
    // Out: the sheet's foot lifts like a sheet of paper, the left corner first (scrubbed over 70 svh); the night is
    // behind it, and its lit lip is the night's horizon. Never a dark sheet sliding over red content.
    // Reduced motion, no script: a sheet with round corners, in flow (maison.css).
    const salle = scope.querySelector<HTMLElement>(".lm-ess");
    const feuille = salle?.querySelector<HTMLElement>(".lm-ess__feuille") ?? null;
    if (salle && feuille && !reduce) {
      const tete = feuille.querySelector<HTMLElement>(".lm-ess__head");
      const liste = feuille.querySelector<HTMLElement>(".lm-ess__list");
      const haut = feuille.querySelector<SVGPathElement>(".lm-ess__pli-haut");
      const bas = feuille.querySelector<SVGPathElement>(".lm-ess__pli-bas");
      const bande = feuille.querySelector<HTMLElement>(".lm-ess__laque i");
      const lueurs = Array.from(feuille.querySelectorAll<HTMLElement>(".lm-ess__fil b"));
      const f1 = (v: number) => v.toFixed(1);
      // The house fold (the same curve as the home's « Nos essentiels »): the edge from (0, y0) to (W, y1), the
      // middle lifted by `bow`; and the same edge drawn back.
      const pli = (W: number, y0: number, y1: number, bow: number) =>
        `C ${f1(W * 0.3)} ${f1(y0 + (y1 - y0) * 0.08 - bow)} ${f1(W * 0.62)} ${f1(y0 + (y1 - y0) * 0.82 - bow * 0.55)} ${f1(W)} ${f1(y1)}`;
      const pliRetour = (W: number, y0: number, y1: number, bow: number) =>
        `C ${f1(W * 0.62)} ${f1(y0 + (y1 - y0) * 0.82 - bow * 0.55)} ${f1(W * 0.3)} ${f1(y0 + (y1 - y0) * 0.08 - bow)} 0 ${f1(y0)}`;
      let W = 0, H = 0, vh = 0, tenue = 0, levre = 0, clip = "";
      const mesurer = () => {
        vh = window.innerHeight;
        const sauf = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--head")) + 24 || 96;
        salle.setAttribute("data-pli", "");
        salle.setAttribute("data-tenue", "");
        salle.style.removeProperty("--lm-pied");
        H = feuille.offsetHeight;
        // Where the sheet holds: with its copy on screen. Its top may leave the screen by « o » (only padding when
        // the chapter fits), so that the list's foot is in view; the header's safe area must then fall on air: a
        // block it would touch (the head, the plain line) leaves wholly by the top instead, and the foot grows by
        // what is missing under the list (« pied »). If the list itself would be cut, there is no hold: in flow.
        let o = 0;
        if (liste) {
          const top = feuille.getBoundingClientRect().top;
          const boite = (el: Element | null) => { if (!el) return null; const r = el.getBoundingClientRect(); return r.height > 0 ? [r.top - top, r.bottom - top] as const : null; };
          const avant = [boite(tete), boite(feuille.querySelector(".lm-ess__lead"))].filter((x): x is readonly [number, number] => x !== null);
          const [l0, l1] = boite(liste) ?? [0, H];
          o = Math.max(0, l1 + 16 - vh);
          for (const [b0, b1] of avant) if (o + sauf > b0 && o < b1) o = b1;
          const pied = Math.max(0, o + vh - H);
          if (o + sauf > l0 || pied > vh * 0.25) { salle.removeAttribute("data-tenue"); o = 0; }
          else if (pied > 0) salle.style.setProperty("--lm-pied", Math.ceil(pied) + "px");
          H = feuille.offsetHeight;
        }
        W = feuille.offsetWidth;
        tenue = salle.hasAttribute("data-tenue") ? salle.offsetHeight - H : 0;
        salle.style.setProperty("--lm-colle", (-Math.round(o)) + "px");
        // the lip never reaches the copy: it lifts at most what the foot's padding allows (the curve peaks at 1.03 ×)
        const pad = parseFloat(getComputedStyle(feuille).paddingBottom) || 0;
        levre = Math.max(0, Math.min(0.17 * vh, (pad - 32) / 1.03));
        clip = "?";
      };
      const peindre = () => {
        const r = feuille.getBoundingClientRect();
        if (r.bottom < -80 || r.top > vh + 80) return;
        const a = clamp01((vh - r.top) / vh);                       // the arrival
        const t = clamp01((vh - r.bottom) / (vh * 0.7));            // the passage into the night
        const dip = a >= 0.999 ? 0 : 0.3 * vh * Math.pow(1 - a, 0.9);
        const B = levre * (1 - Math.pow(1 - t, 3));                 // the lip opens, then settles (mm-out)
        const y0 = H - B, y1 = H - 0.14 * B, bow = 0.25 * B;
        const v = dip > 0.5 || B > 0.5 ? `path("M 0 0 ${pli(W, 0, dip, 0)} V ${f1(y1)} ${pliRetour(W, y0, y1, bow)} Z")` : "none";
        if (v !== clip) {
          clip = v;
          feuille.style.clipPath = v; feuille.style.setProperty("-webkit-clip-path", v);
          if (haut) { haut.setAttribute("d", dip > 0.5 ? `M 0 0 ${pli(W, 0, dip, 0)}` : ""); haut.style.opacity = Math.min(1, dip / 48).toFixed(3); }
          if (bas) { bas.setAttribute("d", B > 0.5 ? `M 0 ${f1(y0)} ${pli(W, y0, y1, bow)}` : ""); bas.style.opacity = Math.min(1, B / 24).toFixed(3); }
        }
        const s = salle.getBoundingClientRect();
        // the band of light on the lacquer follows the scroll across the whole chapter
        if (bande) bande.style.transform = `translate3d(${(-20 + 46 * clamp01((vh - s.top) / (s.height + vh))).toFixed(2)}%, 0, 0)`;
        // the held beat: one light travels along the fil, segment after segment
        const h = tenue > 0 ? clamp01((r.top - s.top) / tenue) : 0;
        lueurs.forEach((b, k) => {
          const x = h * lueurs.length - k;
          const on = h > 0 && h < 1 && x > 0 && x < 1;
          b.style.opacity = on ? Math.sin(Math.PI * x).toFixed(3) : "0";
          if (on) b.style.transform = colonne ? `translate3d(0, ${(x * 233).toFixed(1)}%, 0)` : `translate3d(${(x * 233).toFixed(1)}%, 0, 0)`;
        });
      };
      mesurer();
      ScrollTrigger.addEventListener("refreshInit", mesurer);
      const st = ScrollTrigger.create({
        trigger: salle, start: "top bottom", end: "bottom top", invalidateOnRefresh: true,
        onRefresh: peindre, onUpdate: peindre,
      });
      peindre();
      apres.push(peindre);
      cleanups.push(() => {
        st.kill();
        ScrollTrigger.removeEventListener("refreshInit", mesurer);
        salle.removeAttribute("data-pli"); salle.removeAttribute("data-tenue");
        salle.style.removeProperty("--lm-pied"); salle.style.removeProperty("--lm-colle");
        feuille.style.removeProperty("clip-path"); feuille.style.removeProperty("-webkit-clip-path");
        haut?.removeAttribute("d"); bas?.removeAttribute("d");
        bande?.style.removeProperty("transform");
        lueurs.forEach(b => { b.style.removeProperty("opacity"); b.style.removeProperty("transform"); });
      });
    }

    /* ── 7 · « Monter » (§5.1): the porcelain sheet of the action rises over the study, which recedes ──── */
    const etude = scope.querySelector<HTMLElement>(".lm-etude");
    const action = scope.querySelector<HTMLElement>(".lm-action");
    if (etude && action) cleanups.push(recede(etude, action));

    return () => cleanups.forEach(c => c());
  }, []);

  const portique = studies.find(s => s.slug === "le-portique")!;
  return <main ref={root} id="contenu" className="salle salle--maison" tabIndex={-1}>

    {/* 1 · L’entrée: the stand in daylight. Planes: fond P−2, sujet P−1 (the engine moves them, anchored at the top:
        the first frame is the designed still); text on P0. The room’s floor fades into the page’s porcelain. */}
    <section className="lm-hero" data-hour="jour" aria-labelledby="maison-titre" data-depth-scene="pointer" data-depth-anchor="top"
      style={{ "--laque-l": `url(${PLATES}laque-l.webp)`, "--laque-p": `url(${PLATES}laque-p.webp)` } as CSSProperties}>
      <div className="lm-hero__room" aria-hidden="true">
        <div className="lm-hero__plane" data-depth="-2"><Plate name="jour-fond" portrait={HERO_PORTRAIT} eager /></div>
        <div className="lm-hero__plane" data-depth="-1">
          <div className="lm-hero__stand">
            <Plate name="jour-sujet" portrait={HERO_PORTRAIT} eager />
            <span className="lm-sheen"><i /></span>
          </div>
        </div>
        <span className="lm-hero__floor" />
      </div>
      <div ref={opening} className="salle-grid lm-hero__grid">
        <Crumbs className="lm-crumbs" items={[{ label: "Accueil", href: path("/") }, { label: "La Maison" }]} />
        <h1 className="t-statement lm-title" id="maison-titre" data-entree="title">
          <span className="lm-title__line">L’équipe de</span> <span className="lm-title__line">Maison Mestier.</span>
        </h1>
        <p className="t-lead lm-lead" data-entree="lead">
          On prépare avec vous les lieux où votre marque rencontre son public, sur un stand comme sur un site.
        </p>
        <div className="lm-hero__actions" data-entree="more">
          <Pill variant="ink" icon="fleche" sceau href={path("/projet/")} magnetic data-brief-open="" aria-haspopup="dialog">Parlons projet</Pill>
          <TextLink kind="go" href="#ateliers">Voir les ateliers</TextLink>
        </div>
      </div>
    </section>

    {/* 2 · Qui nous sommes */}
    <section className="lm-qui" data-hour="jour" aria-labelledby="maison-qui" data-depth-scene="">
      <div className="salle-grid lm-qui__grid">
        <h2 className="t-statement lm-qui__title" id="maison-qui" data-lines="">
          Qui travaille avec vous{NNBSP}?
        </h2>
        <figure className="lm-qui__figure">
          <Media src={path("/metiers/v4/intendance.webp")} avif width={1080} height={720} depth={-1} overscan={10}
            alt={atelierPlate.intendance.alt} sizes="(max-width: 767px) 90vw, 40vw" />
          <figcaption className="t-caption">{atelierPlate.intendance.caption}</figcaption>
        </figure>
        <div className="lm-qui__text">
          <p className="t-lead lm-lit">Depuis le Var et les Bouches-du-Rhône, on accompagne vos projets en France et à l’international. Une interlocutrice suit le calendrier, du premier appel à l’ouverture des portes ou à la mise en ligne.</p>
          <h3 className="t-caption lm-roles__title">L’équipe</h3>
          <dl className="lm-roles">
            {EQUIPE.map(r => <div key={r.name} className="lm-role" data-reveal="rise">
              <dt className="lm-role__name">{r.name}<span className="lm-role__discipline">{r.role}</span></dt>
              <dd className="t-body lm-role__text">{r.text}</dd>
            </div>)}
          </dl>
          <section className="lm-partners" aria-labelledby="maison-partenaires">
            <h3 className="t-caption lm-roles__title" id="maison-partenaires">Nos partenaires de production</h3>
            <p className="t-body lm-role__text">On confie la fabrication du stand au menuisier partenaire à partir des plans validés avec vous. Pour les imprimés, les textiles ou les prises de vue, on fait appel aux spécialistes du projet. La Maison coordonne leurs interventions.</p>
          </section>
        </div>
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
              <span className="lm-window__plane" data-depth="-2"><Plate name="jour-fond" portrait={WINDOW_PORTRAIT} /></span>
              <span className="lm-window__plane" data-depth="-1"><Plate name={g.state} portrait={WINDOW_PORTRAIT} alt={g.alt} /></span>
            </figure>
            <span className="lm-geste__signe" aria-hidden="true">
              {(() => { const Signe = SIGNES_GESTES[i]; return <Signe size="100%" tone="ink" decorative progress={0} pilote={pGestes[i]} />; })()}
            </span>
            <p className="lm-geste__n" aria-hidden="true">{g.n}</p>
            <h3 className="t-index lm-geste__title">{g.title}</h3>
            <p className="t-body lm-geste__text">{g.text}</p>
          </li>)}
        </ol>
        {/* Desktop: one window that stays; the gesture on the reading line sets its state */}
        <div className="lm-stage" data-step="0" aria-hidden="true">
          <figure className="lm-window lm-stage__window sq" data-depth-frame="">
            <span className="lm-window__plane" data-depth="-2"><Plate name="jour-fond" portrait={WINDOW_PORTRAIT} /></span>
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
          <p className="t-body lm-ateliers__lead" data-reveal="rise">On peut préparer un salon et sa démonstration en ligne, ou associer l’ouverture d’un lieu au lancement d’une collection. Votre marque guide chaque choix.</p>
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

    {/* 5 · Nos essentiels: what every project includes, whatever the atelier. The page's one chapter on deep red
        lacquer (§9.17), as on the home: a sheet of lacquer (the section itself paints nothing, so the house fold can
        cut the sheet and show the porcelain above it, the night under it). */}
    <section className="lm-ess on-red" data-hour="laque" aria-labelledby="maison-ess">
      <span className="lm-ess__nuit" aria-hidden="true" />
      <div className="lm-ess__feuille">
        <span className="lm-ess__laque" aria-hidden="true"><i data-lumiere="" /></span>
        <svg className="lm-ess__plis" aria-hidden="true" focusable="false"><path className="lm-ess__pli-haut" /><path className="lm-ess__pli-bas" /></svg>
        <div className="salle-grid lm-ess__grid">
          <header className="lm-ess__head">
            <p className="t-caption lm-thread">Garder le fil, du début à la suite.</p>
            <h2 className="t-statement lm-ess__title" id="maison-ess" data-lines="">Nos essentiels.</h2>
          </header>
          <p className="t-lead lm-ess__lead" data-reveal="rise">Ce que comprend chaque projet, quel que soit l’atelier.</p>
          <ol className="lm-ess__list" role="list" data-dessin-set="">
            {ESSENTIELS.map((text, i) => <li key={i} className="lm-ess__item">
              <span className="lm-ess__signe" aria-hidden="true">
                {(() => { const Signe = SIGNES_ESSENTIELS[i]; return <Signe size="100%" tone="ivory" decorative progress={0} pilote={pEssentiels[i]} />; })()}
              </span>
              {/* the numeral, and « le fil » leaving it toward the next one */}
              <span className="lm-ess__rang" aria-hidden="true">
                <span className="t-index lm-ess__n">{String(i + 1).padStart(2, "0")}</span>
                <span className="lm-ess__fil"><i /><b /></span>
              </span>
              <p className="t-lead lm-ess__text" data-reveal="rise">{text}</p>
            </li>)}
          </ol>
        </div>
      </div>
      {/* the held beat: the sheet stays while this passes (set only with motion, Maison.tsx) */}
      <span className="lm-ess__tenue" aria-hidden="true" />
    </section>

    {/* 6 · Le portique: one study on night. Its name first, then the picture full bleed (P−1 inside the bleed
        frame): no text ever sits on the maquette. */}
    <section className="lm-etude on-dark" data-hour="nuit" aria-labelledby="maison-etude" data-depth-scene="">
      <div className="salle-grid lm-etude__grid">
        <div className="lm-etude__name">
          <p className="t-caption lm-thread lm-etude__thread" data-reveal="rise">Du Laboratoire de la Maison</p>
          <h2 className="t-display lm-etude__title" id="maison-etude" data-lines="">{portique.name}</h2>
        </div>
        <div className="lm-etude__cartel">
          <p className="t-ui lm-etude__line" data-reveal="rise">Étude de création · {portique.material}</p>
          <p className="t-caption lm-etude__honest" data-reveal="rise">Cette recherche interne explore la façon dont un toit de papier peut délimiter un espace de rencontre.</p>
          <div className="lm-etude__go" data-reveal="rise">
            <TextLink kind="go" href={studyPath(portique.slug)}>Voir l’étude</TextLink>
            <TextLink kind="go" href={path("/laboratoire/")}>Le Laboratoire</TextLink>
          </div>
        </div>
      </div>
      <a className="lm-etude__picture" href={studyPath(portique.slug)} tabIndex={-1} aria-hidden="true">
        <Media src={path("/images/v4/portique.webp")} avif srcMobile={path("/images/v4/portique-p.webp")} width={2560} height={1920}
          mobileWidth={1170} mobileHeight={1950} ratio={false} radius={0} depth={-1} overscan={8} alt=""
          sizes="100vw" label="Voir l’étude" className="lm-etude__media" />
      </a>
    </section>

    {/* 7 · L’action: a porcelain sheet that rises over the study (« monter », §5.1), which recedes under it */}
    <section className="lm-action sheet-rise" data-hour="jour" aria-labelledby="maison-action">
      <div className="salle-grid lm-action__grid">
        <p className="t-caption lm-thread lm-action__thread" data-reveal="rise">Votre projet</p>
        <h2 className="t-statement lm-action__title" id="maison-action" data-lines="">Quel est votre projet{NNBSP}?</h2>
        <p className="t-lead lm-action__lead" data-reveal="rise">Parlez-nous de votre produit, des personnes que vous voulez toucher et de la date que vous préparez.</p>
        <div className="lm-action__pill" data-reveal="rise">
          <Pill variant="red" icon="fleche" sceau href={path("/projet/")} magnetic data-brief-open="" aria-haspopup="dialog">Parlons projet</Pill>
        </div>
        <div className="lm-action__dessin">
          <StandEnAxonometrie tone="ink" decorative />
        </div>
      </div>
    </section>
  </main>;
}
