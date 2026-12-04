"use client";

import { useRef, type CSSProperties } from "react";
import { path, studies } from "../../lib/maison";
import { plates, studyPath } from "../../lib/pavillon";
import { Media } from "../graphics";
import { Pill } from "../global/ui";
import {
  EASE, MQ, ScrollTrigger, coverFit, emit, flight, gsap, insetFromRect, lerpRect, paintPoints, refreshDepth, revealLines,
  revealRise, scrollToTarget, stageLight, surveyPoints, useMotion, type PointsField,
} from "../../lib/motion";
import { homeReelMedia, readHomeReel, subscribeHomeReel, usesHomeReel } from "../../lib/motion/homeReel";
import { printFlight, type PrintFlight } from "./passages/empreinte";
// The études' sketches (direction §9.11, placement E1–E3), imported by file on the home (never through index.ts).
import { EtudePortique } from "../dessins/EtudePortique";
import { EtudeEntracte } from "../dessins/EtudeEntracte";
import { ConstructionDuM } from "../dessins/ConstructionDuM";
import type { Pilote } from "../dessins/anime";
import "./gallery.css";

/*
 * « Trois études »: the night gallery (owner: études · direction §4.4, §5.2 H9–H11, §9.4, §9.10 #18, §9.17, §9.19).
 *   In       the night arrives as a sheet (--r-xl top corners) into the room’s lamp: one warm wall-washer held in
 *            screen space (the sheet and the works pass under it, §9.4 « lightStays »), which warms up with the
 *            entrance. The section no longer recedes its neighbour: « Nos essentiels » stands before it now, and the
 *            passage between the two belongs to the home’s cinematographer (§9.17: never a black sheet sliding over
 *            red content), who can drive the entrance through the hook below.
 *   Tirages  « les points deviennent matière » (§9.17): each photograph is first its survey, luminous points in its
 *            own colours on the night (one 2D canvas per card, lib/motion/points: the look of the home’s WebGL
 *            points), and develops as it rises into the screen. No scanning bar: the wave lives in the points (they
 *            brighten, swell and warm as it passes), from the top edge down, scrubbed by the card’s own place in the
 *            scroll, so scrolling back mirrors it; if the visitor stops on a half-developed photograph, the wave
 *            finishes its pass on its own (the matter is the payoff, never left half-read). Le portique develops with
 *            the entrance of the night. Reduced motion: no points, each photograph fades in once (a crossfade).
 *   Portique « tenir → ouvrir → tenir → replier » in a sticky stage (track 300 svh desktop, 270 svh phones): a held
 *            beat first (the card, its sketch drawing itself, its cartel: 12 % of the height free above and below,
 *            §9.19), then the card (columns 1–7, 4:3; 4:5 on phones), its cartel beside it (column 8; under it on
 *            phones), opens to full bleed through a clip-path inset written from four numbers per frame (mm-glide),
 *            the picture counter-zooms 1.12 → 1, holds with a 1 → 1.02 push and its copy (outside the clipped layer,
 *            on its own clock), then folds back into the same slot; on the landing frame the static .sq card takes
 *            over. Text near a moving edge leaves on its own clock and is capped by the edge’s distance: paused
 *            anywhere, a line is whole or gone, and no edge ever slices a word.
 *   Z grid   the portique’s quote right under it, then L’entracte (its card on P+1.5) and L’empreinte (P−0.5), each
 *            work its own depth scene; what is stacked in one column (the quote, the sketch, the cartel) shares P0,
 *            so the gaps between them never change with the scroll (§9.19 « nothing touches »); the honest line.
 *   Hover    « mettre au point »: the hovered work stays sharp (1 → 1.03), the others defocus through pre-blurred
 *            twins and dim to .45 with their cartels (CSS; fine pointers; no filter is ever animated).
 *   Croquis  each work’s sketch draws itself in the graphite beside it, in ivory (§9.11, placement E1–E3), inside a
 *            48 px quiet zone: the portique’s section on column 8 between the chapeau and the cartel (it leaves with
 *            the cartel as the room opens and draws itself again as the room folds back into its card); L’entracte’s
 *            elevation under the quote; the M’s construction in pen order above L’empreinte’s cartel, which stays
 *            through the flight and leaves with the night. « Un dessin à la fois » (placement R1): only the sketch
 *            of the work that fills most of the screen is shown (once it fills ≥ 30 % of it, with 40 px of
 *            hysteresis); it draws itself as its work arrives, and the one before rests (opacity). Reduced motion:
 *            finished drawings, the same relay as a fade.
 *   Out      L’empreinte flies into the boutique screen ([data-dock-target="ecran-produit"], owner ateliers) over
 *            the 100 svh before the numérique pins, while the ground mixes night → porcelain (stageLight, 50 vh
 *            centred on [data-boundary="etudes-numerique"]) under the same lamp, which fades as the night leaves.
 * Reduced motion: the portique as a card, then the grid in flow; no planes, no flight, the lamp is still; the ground
 * switches at the boundary. Copy is visible by default: the scene only arms once JS runs (data-scene).
 *
 * « L’entrée de la nuit »: the hook (for the home’s cinematographer, §9.16–§9.18).
 *   Out  section#etudes  data-nuit = "auto" | "pilote" · data-nuit-phase = avant | entree | portique | grille | sortie
 *                        style --nuit-entree (0 → 1: the night’s arrival)
 *        window « mm:etudes »  detail { mode, entree, phase, portique }   (portique: 0 → 1 over the pinned track)
 *   In   window « mm:nuit »    detail { p?: number; pilote?: boolean; recouvre?: number | string }
 *          { p }                0 → 1: the entrance, driven (implies pilote). It warms the lamp (.05 → .65), raises
 *                               the title (once, on its own clock: at ≥ .16 when driven, as its zone is uncovered;
 *                               at ≥ .28 from the scroll) and develops Le portique from its points (.42 → .92,
 *                               scrubbed).
 *          { pilote: true }     the section hands its entrance over: no sheet edge (flat top, no shadow, no overlap);
 *                               it waits at the last p received (0 at first).
 *          { recouvre }         with pilote: the section slides under its neighbour by that much (px, or a CSS length
 *                               such as "100svh"); its pinned stage holds still that long before the room opens, so
 *                               the night can be revealed in place by a fold or a mask above it (the neighbour
 *                               stands above: z-index). Declined on phones, where the opening is in flow.
 *          { pilote: false }    back to the scroll (auto: p is the section’s top from the viewport’s bottom to its top).
 *        Reduced motion: the hook declines (the section stays « auto »): a passage must then be self-contained.
 *        e.g. window.dispatchEvent(new CustomEvent("mm:nuit", { detail: { p: 0.4 } }))
 */

const NNBSP = " ";
const NBSP = " ";
const img = (name: string) => path(`/images/v4/${name}.webp`);
const discipline = (slug: string) => plates.find(p => p.slug === slug)?.category ?? "";
const bySlug = (slug: string) => studies.find(s => s.slug === slug)!;

const PORTIQUE = bySlug("le-portique");
const ENTRACTE = bySlug("lentracte");
const EMPREINTE = bySlug("lempreinte");
const CHAPEAU = "Une empreinte, une architecture, une mise en scène. Des recherches de la Maison, avant tout projet de fabrication.";
const HONEST = `Des études de création${NNBSP}: elles montrent une manière de faire, pas un projet livré.`;
const count = (n: number) => `Étude${NBSP}${n}${NBSP}sur${NBSP}3`;

/* The scene’s numbers (direction §4.4; phones: jury r1, a flick keeps the name on screen). */
const SCENE = {
  // rest: the held beat before the room opens (the card, its sketch and its cartel, composed and still: §9.19)
  desktop: { rest: 0.07, open: 0.45, hold: 0.70, copyIn: 0.43, copyOut: 0.68, scrimIn: [0.41, 0.45], reveal: 1.1, stagger: 0.08 },
  phone: { rest: 0.06, open: 0.34, hold: 0.75, copyIn: 0.23, copyOut: 0.73, scrimIn: [0.17, 0.27], reveal: 0.6, stagger: 0.05 },
};
/* The entrance of the night (the hook): where each beat sits on p, 0 → 1. */
// (driven by « L'horizon », Essentiels.tsx: p reaches .5 as the bars have reopened from the horizon, then 1 as its
// stage has left; the title waits for the top bar to uncover its zone, the pools switch on just before it, and the
// first photograph forms from its points while the stage leaves)
const ENTREE = { lamp: [0.05, 0.65], title: 0.28, titlePilote: 0.34, points: [0.42, 0.92], pointsPilote: [0.42, 0.97], pools: 0.45, poolsPilote: 0.3 };
type Nuit = { p?: number; pilote?: boolean; recouvre?: number | string };
type Phase = "avant" | "entree" | "portique" | "grille" | "sortie";
const ZOOM = 1.12;          // counter-zoom at the card (the soft upscaled source, §2.8)
const PUSH = 1.02;          // the residual push inside the hold (motion §1.4)

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const glide = (t: number) => (gsap.parseEase(EASE.glide) as (v: number) => number)(clamp01(t));
/** Distance between two rects (0 when they overlap). */
const gap = (a: DOMRect, b: DOMRect) => Math.max(0, a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);

/**
 * « Présence »: a text block that leaves or returns on its own clock (arrive .6 s mm-out, leave .4 s mm-in, y −12 px)
 * and whose opacity is capped by a geometric bound written every frame (an edge or a light coming close).
 */
function presence(els: HTMLElement[], o: { y?: number; arrive?: number; leave?: number; instant?: boolean } = {}) {
  const y = o.y ?? -12;
  const s = { v: 1 };
  let cap = 1, target = 1;
  let tween: gsap.core.Tween | null = null;
  const render = () => {
    const op = Math.min(s.v, cap);
    for (const el of els) {
      el.style.opacity = op >= 0.999 ? "" : op.toFixed(3);
      el.style.transform = s.v >= 0.999 || !y ? "" : `translate3d(0, ${(y * (1 - s.v)).toFixed(2)}px, 0)`;
    }
  };
  return {
    want(v: boolean) {
      const t = v ? 1 : 0;
      if (t === target) return;
      target = t;
      tween?.kill();
      if (o.instant) { s.v = t; render(); return; }
      tween = gsap.to(s, { v: t, duration: v ? (o.arrive ?? 0.6) : (o.leave ?? 0.4), ease: v ? EASE.out : EASE.in, onUpdate: render });
    },
    cap(c: number) {
      const n = clamp01(c);
      if (Math.abs(n - cap) < 0.002) return;
      cap = n;
      render();
    },
    kill() { tween?.kill(); for (const el of els) { el.style.removeProperty("opacity"); el.style.removeProperty("transform"); } },
  };
}

type Work = "portique" | "entracte" | "empreinte";

/** The museum label beside a work (under it on phones): count, name, discipline, materials (design §5.1). */
function Cartel({ work, n, slug, name, material, shared }: { work: Work; n: number; slug: string; name: string; material: string; shared: string }) {
  const id = "etude-" + slug;
  return <div className={"etude-cartel etude-cartel--" + work}>
    <p className="t-caption etude-cartel__count">{count(n)}</p>
    <p className="t-title etude-cartel__name" id={id + "-nom"} data-shared-title={shared}>{name}</p>
    <p className="t-ui etude-cartel__disc" id={id + "-disc"}>{discipline(slug)}</p>
    <p className="t-caption etude-cartel__matter" id={id + "-matiere"}>{material}</p>
  </div>;
}

/** The pre-blurred twin of a card’s picture (hover « mettre au point »; fetched only where hover exists). */
const Flou = ({ name }: { name: string }) =>
  <span className="etude-card__flou" aria-hidden="true" style={{ "--flou": `url("${img(name + "-flou")}")` } as CSSProperties}>
    <span className="etude-card__flou-img" />
  </span>;

export default function Gallery() {
  const root = useRef<HTMLElement>(null);
  const croquisPortique = useRef<Pilote | null>(null);
  const croquisEntracte = useRef<Pilote | null>(null);
  const croquisEmpreinte = useRef<Pilote | null>(null);

  useMotion(root, ({ mm, reduce, scope }) => {
    const q = <T extends Element = HTMLElement>(s: string) => scope.querySelector(s) as T;
    const track = q<HTMLElement>(".etudes-track");
    const stage = q<HTMLElement>(".etudes-stage");
    const head = q<HTMLElement>(".etudes-head");
    const slot = q<HTMLElement>(".etudes-slot");
    const card = q<HTMLAnchorElement>(".etude-card--portique");
    const cardFig = card.querySelector<HTMLElement>(".media")!;
    const cartel = q<HTMLElement>(".etude-cartel--portique");
    const cartelName = cartel.querySelector<HTMLElement>(".etude-cartel__name")!;
    const win = q<HTMLElement>(".etudes-window");
    const winImg = q<HTMLImageElement>(".etudes-window__img");
    const scrim = q<HTMLElement>(".etudes-window__scrim");
    const hold = q<HTMLElement>(".etudes-hold");
    const holdTitle = q<HTMLElement>(".etudes-hold__title");
    const holdLines = Array.from(scope.querySelectorAll<HTMLElement>(".etudes-hold .etudes-mask > span"));
    const holdPill = q<HTMLElement>(".etudes-hold__pill");
    const boundary = q<HTMLElement>("[data-boundary='etudes-numerique']");
    const lamp = q<HTMLElement>(".etudes-light__lamp");
    const entFig = q<HTMLElement>(".etude-card--entracte .media");
    const empFig = q<HTMLElement>(".etude-card--empreinte .media");
    const grid = q<HTMLElement>(".etudes-grid");
    const empCartel = q<HTMLElement>(".etude-cartel--empreinte");
    const honest = q<HTMLElement>(".etudes-honest");
    const croquisPort = q<HTMLElement>(".etudes-croquis--portique");
    const croquisEnt = q<HTMLElement>(".etudes-croquis--entracte");
    const croquisEmp = q<HTMLElement>(".etudes-croquis--empreinte");
    const poolsEl = q<HTMLElement>(".etudes-pools");
    const pools = Array.from(poolsEl.querySelectorAll<HTMLElement>("span"));
    const shared = "tirage-" + PORTIQUE.slug;
    const cleanups: (() => void)[] = [];

    /* ── « L’entrée de la nuit »: the hook. p comes from the scroll (auto) or from the cinematographer (pilote).
       The section no longer recedes the one before it: that passage is the cinematographer’s (§9.17). ────────── */
    let pilote = false;
    let entree = -1;
    let phase: Phase = "avant";
    let trackP = 0;                       // the pinned track, 0 → 1 (written by the portique scene)
    let lightE = 0;                       // the night → day turn at the boundary, 0 → 1
    const beats: ((e: number) => void)[] = [];
    const unbeat = (beat: (e: number) => void) => { const i = beats.indexOf(beat); if (i >= 0) beats.splice(i, 1); };
    let said = "";
    const annoncer = () => {
      const ph: Phase = lightE > 0.02 ? "sortie" : entree <= 0 ? "avant" : entree < 1 ? "entree" : trackP < 0.9995 ? "portique" : "grille";
      if (ph !== phase) { phase = ph; scope.setAttribute("data-nuit-phase", ph); }
      const d = { mode: pilote ? "pilote" : "auto", entree: +Math.max(0, entree).toFixed(4), phase, portique: +trackP.toFixed(4) };
      const key = `${d.mode} ${d.entree} ${d.phase} ${d.portique}`;
      if (key === said) return;
      said = key;
      emit("mm:etudes", d);
    };
    const setEntree = (v: number) => {
      const e = clamp01(v);
      if (Math.abs(e - entree) < 0.0004) return;
      entree = e;
      scope.style.setProperty("--nuit-entree", e.toFixed(4));
      beats.forEach(beat => beat(e));
      annoncer();
    };
    // Auto: the section’s top from the viewport’s bottom (0) to its top (1).
    const entreeST = ScrollTrigger.create({
      trigger: scope, start: "top bottom", end: "top top", invalidateOnRefresh: true,
      onUpdate: self => { if (!pilote) setEntree(self.progress); },
      onRefresh: self => { if (!pilote) setEntree(self.progress); },
    });
    let relayout: gsap.core.Tween | null = null;
    const onNuit = (ev: Event) => {
      // Reduced motion: the section keeps its own entrance (nothing is pinned, so nothing may slide under a
      // neighbour); it stays « auto », which tells the asker to keep its passage self-contained.
      if (reduce) return;
      const d = (ev as CustomEvent<Nuit>).detail ?? {};
      const want = d.pilote ?? (typeof d.p === "number" || d.recouvre !== undefined ? true : pilote);
      let layout = false;
      if (want !== pilote) {
        pilote = want;
        scope.setAttribute("data-nuit", pilote ? "pilote" : "auto");
        if (!pilote) scope.style.removeProperty("--nuit-recouvre");
        layout = true;
      }
      // The overlap needs the stage pinned at the section’s very top: not on phones, where the opening is in flow.
      if (pilote && d.recouvre !== undefined && !window.matchMedia(MQ.mobile).matches) {
        const v = typeof d.recouvre === "number" ? `${Math.max(0, d.recouvre)}px` : String(d.recouvre);
        if (scope.style.getPropertyValue("--nuit-recouvre") !== v) { scope.style.setProperty("--nuit-recouvre", v); layout = true; }
      }
      // The sheet edge and the overlap change the page’s length: measure again, once.
      if (layout) { relayout?.kill(); relayout = gsap.delayedCall(0.05, () => ScrollTrigger.refresh()); }
      if (pilote) setEntree(typeof d.p === "number" ? d.p : Math.max(0, entree));
      else setEntree(entreeST.progress);
      annoncer();
    };
    window.addEventListener("mm:nuit", onNuit);
    cleanups.push(() => {
      window.removeEventListener("mm:nuit", onNuit); entreeST.kill(); relayout?.kill();
      scope.setAttribute("data-nuit", "auto"); scope.setAttribute("data-nuit-phase", "avant");
      scope.style.removeProperty("--nuit-entree"); scope.style.removeProperty("--nuit-recouvre");
    });

    /* ── T03: the ground mixes night → porcelain around the boundary; the header flips at the midpoint. ── */
    // Night carries a trace of blue (hue 286) and porcelain a trace of warmth (hue 85): mixed in OKLCH, the short
    // hue arc passes through mauve. Night is given porcelain’s hue (same L and C: the same graphite), so the light
    // rises through warm greys only.
    // The midpoint is lamp-lit stone, not a neutral grey: the lamp's warmth carries through the turn (rule 4).
    cleanups.push(stageLight(boundary, "oklch(from var(--night) l c 85)", "var(--porcelain)", { tone: ["light", "dark"], via: "oklch(0.61 0.02 74)" }));
    // What is still ours above the boundary leaves with the night (on-dark text never sits on a lighter ground):
    // on its own clock as the light starts to turn, capped so it can never be drawn over a ground above L .28.
    const honestP = presence([honest], { instant: reduce, y: 0 });
    const empP = presence([empCartel], { instant: reduce, y: 0, leave: 0.3 });
    // The M’s construction is ivory on the night: it stays through the flight (a photograph may pass over a
    // drawing) and leaves with the night, a little after the copy (hairlines, not text: the ground may lift to
    // L ≈ .3 under them before they go).
    const croquisEmpP = presence([croquisEmp], { instant: reduce, y: 0 });
    let honestFly = 1;
    const honestState = () => {
      const night = reduce ? (lightE >= 0.5 ? 0 : 1) : 1 - clamp01((lightE - 0.04) / 0.11);
      honestP.want(honestFly >= 1 && lightE < 0.04);
      honestP.cap(Math.min(honestFly, night));
      croquisEmpP.want(lightE < 0.15);
      croquisEmpP.cap(reduce ? night : 1 - clamp01((lightE - 0.15) / 0.15));
    };
    const light = (e: number) => {
      lightE = reduce ? (e >= 0.5 ? 1 : 0) : e;
      honestState();
      if (reduce) empP.want(lightE < 0.5);
      scope.setAttribute("data-ground", lightE >= 0.5 ? "jour" : "nuit");
      annoncer();
    };
    const lightST = ScrollTrigger.create({
      trigger: boundary, start: "top 75%", end: "top 25%", invalidateOnRefresh: true,
      onUpdate: self => light(self.progress), onLeave: () => light(1), onLeaveBack: () => light(0),
      onRefresh: self => light(self.progress),
    });
    cleanups.push(() => { lightST.kill(); honestP.kill(); empP.kill(); croquisEmpP.kill(); scope.setAttribute("data-ground", "nuit"); });

    /* ── « Un dessin à la fois » (R1): the sketch of the work that fills the screen draws; the others rest. ── */
    const relais = [
      { el: croquisPort, zone: q<HTMLElement>(".etudes-slot"), pilote: croquisPortique },
      { el: croquisEnt, zone: q<HTMLElement>(".etudes-work--entracte"), pilote: croquisEntracte },
      { el: croquisEmp, zone: q<HTMLElement>(".etudes-work--empreinte"), pilote: croquisEmpreinte },
    ];
    let courant = -1;
    const choisir = () => {
      const vh = window.innerHeight;
      const vu = relais.map(r => { const b = r.zone.getBoundingClientRect(); return b.height ? Math.max(0, Math.min(b.bottom, vh) - Math.max(b.top, 0)) : 0; });
      let k = courant, best = courant >= 0 ? vu[courant] + 40 : vh * 0.3 - 1;
      vu.forEach((v, i) => { if (i !== courant && v > best) { k = i; best = v; } });
      if (k === courant) return;
      if (courant >= 0) relais[courant].el.setAttribute("data-repos", "");
      courant = k;
      relais[k].el.removeAttribute("data-repos");
      relais[k].pilote.current?.rejouer();      // a no-op under reduced motion: the drawing is simply there
    };
    relais.forEach(r => r.el.setAttribute("data-repos", ""));
    const relaisST = ScrollTrigger.create({
      trigger: scope, start: "top bottom", end: "bottom top", invalidateOnRefresh: true,
      onUpdate: choisir, onRefresh: choisir, onToggle: choisir,
    });
    cleanups.push(() => { relaisST.kill(); relais.forEach(r => r.el.removeAttribute("data-repos")); });

    if (reduce) {
      // Reduced motion: no points. A photograph still under the fold fades in once as it arrives (a crossfade,
      // written by GSAP: the global rule shortens every CSS transition).
      const figs = [cardFig, entFig, empFig];
      const picture = (fig: Element) => fig.querySelector<HTMLElement>("img.mmg-media__img");
      const io = new IntersectionObserver(entries => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          io.unobserve(e.target);
          const im = picture(e.target);
          if (im) gsap.to(im, { opacity: 1, duration: 0.7, ease: EASE.ui, clearProps: "opacity", overwrite: true });
        }
      }, { threshold: 0.15 });
      figs.forEach(fig => {
        const im = picture(fig);
        if (!im || fig.getBoundingClientRect().top < window.innerHeight) return;   // already on screen: simply there
        gsap.set(im, { opacity: 0 });
        io.observe(fig);
      });
      // In flow, the portique has no track: the grid’s arrival ends its phase.
      const gridST = ScrollTrigger.create({
        trigger: grid, start: "top 60%", end: "max",
        onToggle: self => { trackP = self.isActive ? 1 : 0; annoncer(); },
        onRefresh: self => { trackP = self.isActive ? 1 : 0; annoncer(); },
      });
      cleanups.push(() => {
        io.disconnect(); gridST.kill();
        figs.forEach(fig => { const im = picture(fig); if (im) gsap.set(im, { clearProps: "opacity" }); });
      });
      return () => cleanups.forEach(c => c());
    }

    scope.setAttribute("data-scene", "");
    cleanups.push(() => scope.removeAttribute("data-scene"));

    /* ── The lamp, held in screen space (§9.4 P0): one transform from the scroll, clipped to the sheet. ──── */
    let secTop = 0, secH = 1, vh = 1, lampScroll = 0;
    const lampIn = () => { const t = clamp01((entree - ENTREE.lamp[0]) / (ENTREE.lamp[1] - ENTREE.lamp[0])); return t * t * (3 - 2 * t); };
    const lampAt = (scroll: number) => {
      lampScroll = scroll;
      const top = secTop - scroll;                          // the section’s top in the viewport
      const y = Math.min(Math.max(-top, -vh), secH);
      const bottom = top + secH;                            // = the boundary: the night leaves with it
      lamp.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
      // It lights the night and the dark half of the mix only (e ≲ .45): on lighter greys a .055 lamp would band.
      // … and it warms up as the night arrives (the hook’s p).
      lamp.style.opacity = (clamp01((bottom / vh - 0.46) / 0.12) * lampIn()).toFixed(3);
    };
    const lampBeat = () => lampAt(lampScroll);
    beats.push(lampBeat);
    const lampST = ScrollTrigger.create({
      trigger: scope, start: "top bottom", end: "bottom top", invalidateOnRefresh: true,
      onRefresh: self => {
        secTop = scope.getBoundingClientRect().top + window.scrollY; secH = scope.offsetHeight; vh = window.innerHeight;
        lampAt(self.scroll());
      },
      onUpdate: self => lampAt(self.scroll()),
    });
    cleanups.push(() => { lampST.kill(); unbeat(lampBeat); lamp.style.removeProperty("transform"); lamp.style.removeProperty("opacity"); });

    /* ── Le portique: ouvrir → tenir → replier ─────────────────────────────────────────────────────── */
    let S = SCENE.desktop;
    let phone = false;
    let cardRect = new DOMRect();
    let W = 1, H = 1, R = 34, w0 = 1, h0 = 1;
    let headBottom = 0;
    let cartelBox = new DOMRect();
    let ready = false;
    let open = false;
    const headP = presence([head], { leave: 0.4, arrive: 0.6 });
    const cartelP = presence([cartel], { y: 0, leave: 0.32, arrive: 0.6 });
    // The portique’s sketch leaves and returns on the cartel’s clock, capped by its own distance to the edge.
    const croquisP = presence([croquisPort], { y: 0, leave: 0.32, arrive: 0.6 });
    let croquisLeft = 0;
    let croquisAway = false;
    const measure = () => {
      phone = window.matchMedia(MQ.mobile).matches;
      S = phone ? SCENE.phone : SCENE.desktop;
      const box = stage.getBoundingClientRect();
      const r = cardFig.getBoundingClientRect();
      cardRect = new DOMRect(r.left - box.left, r.top - box.top, r.width, r.height);
      // Bring the print to its caption on entry without changing its resting
      // position in the sticky camera once the heading has scrolled away.
      if (phone) scope.style.setProperty("--etudes-card-inset", Math.max(0, cardRect.top).toFixed(2) + "px");
      W = stage.clientWidth || innerWidth;
      H = stage.clientHeight || innerHeight;
      R = parseFloat(getComputedStyle(cardFig).borderTopLeftRadius) / (parseFloat(getComputedStyle(scope).getPropertyValue("--k")) || 1) || 34;
      // Untransformed boxes (offsets ignore the presence transforms).
      headBottom = head.offsetTop + head.offsetHeight;
      cartelBox = new DOMRect(slot.offsetLeft + cartel.offsetLeft, slot.offsetTop + cartel.offsetTop, cartel.offsetWidth, cartel.offsetHeight);
      croquisLeft = slot.offsetLeft + croquisPort.offsetLeft;
      const a = winImg.naturalWidth && winImg.naturalHeight ? winImg.naturalWidth / winImg.naturalHeight : 4 / 3;
      // Base box: the picture at its natural aspect, covering the stage; every frame is one transform of it.
      if (W / H > a) { w0 = W; h0 = W / a; } else { h0 = H; w0 = H * a; }
      winImg.style.width = w0 + "px";
      winImg.style.height = h0 + "px";
      placePools();
    };
    const setOpen = (v: boolean) => {
      if (v === open) return;
      open = v;
      stage.toggleAttribute("data-open", v);
    };
    /* « L'horizon »: three wall-washers switch on one after the other (120 ms apart, CSS) as the night is revealed,
       each one a warm pool falling from above onto what it lights: the title, Le portique, its sketch and cartel. */
    const placePools = () => {
      const box = stage.getBoundingClientRect();
      const lit = [head.querySelector<HTMLElement>(".etudes-head__title"), cardFig, slot.querySelector<HTMLElement>(".etudes-croquis--portique") ?? cartel];
      pools.forEach((el, i) => {
        const t = lit[i], r = t?.getBoundingClientRect();
        if (!t || !r || r.width < 8 || !t.offsetParent) { el.style.display = "none"; return; }
        el.style.removeProperty("display");
        const w = Math.max(r.width * 1.25, 220), top = Math.max(0, r.top - box.top - H * 0.22);
        el.style.left = (r.left - box.left + r.width / 2 - w / 2).toFixed(1) + "px";
        el.style.width = w.toFixed(1) + "px";
        el.style.top = top.toFixed(1) + "px";
        el.style.height = (r.bottom - box.top + H * 0.08 - top).toFixed(1) + "px";
      });
    };
    let poolsOn = false;
    const poolsBeat = (e: number) => {
      const v = e >= (pilote ? ENTREE.poolsPilote : ENTREE.pools);
      if (v === poolsOn) return;
      poolsOn = v;
      poolsEl.toggleAttribute("data-on", v);
    };
    beats.push(poolsBeat);
    cleanups.push(() => { unbeat(poolsBeat); poolsEl.removeAttribute("data-on"); pools.forEach(el => el.removeAttribute("style")); });

    /* ── No copy under the cinema bars (§9.18): while the letterbox is in (« L'horizon » reopens from the horizon), a
       line that a bar covers or comes within 24 px of waits, hidden, and arrives on its own clock once clear (CSS:
       the lines themselves, so the presence clocks above keep their own containers). Never a word sliced by a bar's edge. ── */
    const cineEl = document.querySelector<HTMLElement>(".cine");
    const barHaut = cineEl?.querySelector<HTMLElement>(".cine-bar--haut"), barBas = cineEl?.querySelector<HTMLElement>(".cine-bar--bas");
    const gardes = [head.querySelector<HTMLElement>(".etudes-head__title"), head.querySelector<HTMLElement>(".etudes-head__lead"),
      ...Array.from(cartel.querySelectorAll<HTMLElement>("p"))].filter((el): el is HTMLElement => !!el);
    gardes.forEach(el => el.setAttribute("data-garde", ""));
    let gardeVu = false;
    const garder = () => {
      if (!gardeVu || !cineEl || !barHaut || !barBas) return;
      const on = cineEl.hasAttribute("data-on");
      const top = on ? barHaut.getBoundingClientRect().bottom : -1e4, bot = on ? barBas.getBoundingClientRect().top : 1e4;
      for (const el of gardes) {
        const r = el.getBoundingClientRect();
        const sous = on && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight && (r.top < top + 24 || r.bottom > bot - 24);
        if (el.hasAttribute("data-sous-barre") !== sous) el.toggleAttribute("data-sous-barre", sous);
      }
    };
    const gardeST = ScrollTrigger.create({
      trigger: scope, start: "top bottom", end: "bottom top",
      onToggle: self => { gardeVu = self.isActive; if (gardeVu) gsap.ticker.add(garder); else { gsap.ticker.remove(garder); gardes.forEach(el => el.removeAttribute("data-sous-barre")); } },
    });
    if (gardeST.isActive) { gardeVu = true; gsap.ticker.add(garder); }
    cleanups.push(() => { gardeST.kill(); gsap.ticker.remove(garder); gardes.forEach(el => { el.removeAttribute("data-garde"); el.removeAttribute("data-sous-barre"); }); });

    // The copy over the full-bleed room: masked lines (desktop 1.1 s, phones .6 s, mm-out), the pill after; ×1.6 out.
    gsap.set(holdLines, { yPercent: 112 });
    gsap.set(holdPill, { autoAlpha: 0, y: 12 });
    let copy: gsap.core.Timeline | null = null;
    const buildCopy = () => {
      copy?.kill();
      copy = gsap.timeline({ paused: true, onReverseComplete: () => { hold.removeAttribute("data-on"); } })
        .fromTo(holdLines, { yPercent: 112 }, { yPercent: 0, duration: S.reveal, stagger: S.stagger, ease: EASE.out, immediateRender: false })
        .fromTo(holdPill, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: phone ? 0.5 : 0.8, ease: EASE.out, immediateRender: false }, phone ? 0.2 : 0.3);
    };
    let copyOn = false;
    const showCopy = (v: boolean) => {
      if (v === copyOn) return;
      copyOn = v;
      if (!copy) buildCopy();
      if (v) { hold.setAttribute("data-on", ""); copy!.timeScale(1).play(); } else copy!.timeScale(1.6).reverse();
      // The name that morphs into the study title (R1) is the one on screen.
      if (v) { cartelName.removeAttribute("data-shared-title"); holdTitle.setAttribute("data-shared-title", shared); }
      else { holdTitle.removeAttribute("data-shared-title"); cartelName.setAttribute("data-shared-title", shared); }
      // The pill says « Voir l’étude »: the cursor label must not say it twice (§5.6).
      if (v) win.removeAttribute("data-cursor-label"); else win.setAttribute("data-cursor-label", "Voir l’étude");
    };

    const paint = (p: number) => {
      trackP = p;
      annoncer();
      const rest = p <= S.rest + 0.0005 || p >= 0.9995;
      setOpen(!rest && ready);
      // The window’s rect for this frame (the card’s rect at rest).
      let rect = cardRect, rad = R, z = ZOOM;
      const full = new DOMRect(0, 0, W, H);
      if (!rest) {
        if (p <= S.open) {
          const e = glide((p - S.rest) / (S.open - S.rest));
          rect = lerpRect(cardRect, full, e); rad = R * (1 - e); z = ZOOM + (1 - ZOOM) * e;
        } else if (p <= S.hold) {
          rect = full; rad = 0; z = 1 + (PUSH - 1) * ((p - S.open) / (S.hold - S.open));
        } else {
          const e = glide((p - S.hold) / (1 - S.hold));
          rect = lerpRect(full, cardRect, e); rad = R * e; z = PUSH + (ZOOM - PUSH) * e;
        }
      }
      const opening = p < 0.5;
      // The heading leaves as soon as the room starts to open and returns once the folding edge has cleared it.
      // Every cap reaches 1 where its « want » turns true: whenever a block is wanted, it is whole.
      const dHead = rect.top - headBottom;
      headP.want(opening ? cardRect.top - rect.top < 24 : dHead > 24);
      headP.cap((dHead - 4) / 16);
      // The cartel: beside the card (desktop) the right edge comes to it; under it (phones) the bottom edge does.
      if (phone) {
        const d = cartelBox.top - rect.bottom;
        cartelP.want(d > 12);
        cartelP.cap((d - 2) / 10);
      } else {
        const d = cartelBox.left - rect.right;
        const back = opening ? rect.right - cardRect.right < 24 : d > 36;
        cartelP.want(back);
        cartelP.cap((d - 4) / 32);
        // The sketch sits one gutter from the card: it is whole at rest and gone once the edge has passed it by 8 px.
        const cap = (croquisLeft - rect.right + 8) / 32;
        croquisP.want(back);
        croquisP.cap(cap);
        // It draws itself again each time it comes back beside its card (never while it is away).
        if (!back) croquisAway = true;
        else if (croquisAway && cap > 0) { croquisAway = false; if (courant === 0) croquisPortique.current?.rejouer(); }
      }
      scrim.style.opacity = (clamp01((p - S.scrimIn[0]) / (S.scrimIn[1] - S.scrimIn[0])) * clamp01((S.hold + 0.02 - p) / 0.04)).toFixed(3);
      showCopy(open && p >= S.copyIn && p < S.copyOut);
      if (!open) {
        // A fast jump can skip the whole closing phase. The static card now
        // owns the name and link, so finish the departing caption immediately.
        if (hold.hasAttribute("data-on")) { copy?.pause(0); hold.removeAttribute("data-on"); }
        return;
      }
      win.style.clipPath = rad < 0.01 && rect.width >= W - 0.5 && rect.height >= H - 0.5 ? "inset(0px round 0px)" : insetFromRect(rect, rad, W, H);
      const fit = coverFit(w0, h0, rect);
      const s = fit.scale * z;
      const x = rect.left + (rect.width - w0 * s) / 2;
      const y = rect.top + (rect.height - h0 * s) / 2;
      winImg.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${s.toFixed(5)})`;
    };

    // Driven with an overlap (the hook’s « recouvre »), the stage holds still that long before the scene starts.
    const recouvre = () => (pilote ? Math.max(0, -parseFloat(getComputedStyle(scope).marginTop) || 0) : 0);
    // Read the sticky track itself: an upstream pin can settle after hydration.
    // A cached start would otherwise leave the room's link behind the visible stage.
    const trackProgress = () => {
      const overlap = recouvre();
      return clamp01((-track.getBoundingClientRect().top - overlap) / Math.max(1, track.offsetHeight - stage.offsetHeight - overlap));
    };
    const syncPortique = () => {
      const p = trackProgress();
      if (p !== trackP) paint(p);
    };
    const refreshPortique = () => {
      const was = phone;
      measure();
      if (was !== phone || !copy) buildCopy();
      paint(trackProgress());
    };
    const portique = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) window.addEventListener("scroll", syncPortique, { passive: true });
      else window.removeEventListener("scroll", syncPortique);
      syncPortique();
    }, { rootMargin: "60% 0px" });
    portique.observe(track);
    ScrollTrigger.addEventListener("refresh", refreshPortique);
    refreshPortique();
    // The room opens only once its picture is decoded (never painted half-loaded).
    const onWinLoad = () => {
      (winImg.decode ? winImg.decode() : Promise.resolve()).catch(() => {}).then(() => {
        ready = true; measure(); paint(trackProgress());
      });
    };
    if (winImg.complete && winImg.naturalWidth) onWinLoad(); else winImg.addEventListener("load", onWinLoad);
    cleanups.push(() => {
      portique.disconnect(); window.removeEventListener("scroll", syncPortique);
      ScrollTrigger.removeEventListener("refresh", refreshPortique);
      copy?.kill(); winImg.removeEventListener("load", onWinLoad);
      headP.kill(); cartelP.kill(); croquisP.kill();
      stage.removeAttribute("data-open"); hold.removeAttribute("data-on");
      scope.style.removeProperty("--etudes-card-inset");
      gsap.set([...holdLines, holdPill], { clearProps: "all" });
      [win, winImg, scrim].forEach(el => { el.style.removeProperty("clip-path"); el.style.removeProperty("transform"); el.style.removeProperty("opacity"); });
      cartelName.setAttribute("data-shared-title", shared); holdTitle.removeAttribute("data-shared-title");
      win.setAttribute("data-cursor-label", "Voir l’étude");
    });

    // A keyboard visit to the portique card brings the card back to rest first.
    const onFocus = () => {
      if (!open) return;
      scrollToTarget(track, { offset: 0, focus: false, duration: 0.9 });
    };
    card.addEventListener("focus", onFocus);
    cleanups.push(() => card.removeEventListener("focus", onFocus));

    /* ── « Les tirages se relèvent » (§9.17): points → matière, one 2D canvas per card (lib/motion/points). ──
       A photograph is surveyed once it is read and near the screen; its development follows its own place in the
       scroll (Le portique: the entrance of the night when it is driven), the wave descending from the edge that
       enters first. No bar, no band: the wave is in the points. ───────────────────────────────────────────────── */
    type Tirage = {
      fig: HTMLElement; img: HTMLImageElement;
      canvas: HTMLCanvasElement | null; ctx: CanvasRenderingContext2D | null; field: PointsField | null;
      /** The picture rides a plane inside its frame (parallax): surveyed whole, the field follows the plane. */
      plane: boolean;
      w: number; h: number; dead: boolean;
      /** The scrubbed development · what the wave has finished on its own · what is painted. */
      q: number; floor: number; shown: number;
      tween: gsap.core.Tween | null;
    };
    const tirages: Tirage[] = [cardFig, entFig, empFig].map(fig => ({
      fig, img: fig.querySelector<HTMLImageElement>("img.mmg-media__img")!, canvas: null, ctx: null, field: null,
      plane: false, w: 0, h: 0, dead: false, q: 0, floor: 0, shown: -1, tween: null,
    }));
    const boxOf = (t: Tirage) => {
      const f = t.fig.getBoundingClientRect(), b = t.img.getBoundingClientRect();
      return { x: b.left - f.left, y: b.top - f.top, w: b.width, h: b.height };
    };
    const lacher = (t: Tirage) => {
      t.tween?.kill(); t.tween = null;
      t.canvas?.remove();
      t.canvas = null; t.ctx = null; t.field = null; t.shown = -1; t.floor = 0;
    };
    const armer = (t: Tirage) => {
      if (t.field || t.dead) return;
      const { img, fig } = t;
      if (!img || !img.complete || !img.naturalWidth) return;   // not read yet: tried again once it is
      const w = fig.clientWidth, h = fig.clientHeight;
      if (w < 96 || h < 96) return;
      const b = boxOf(t);
      // The picture as its frame shows it: object-fit cover in its own box, which may overscan the frame.
      const k = Math.max(b.w / img.naturalWidth, b.h / img.naturalHeight);
      const dw = img.naturalWidth * k, dh = img.naturalHeight * k;
      t.plane = b.h > h + 2 && Math.abs(b.x) < 1 && Math.abs(b.w - w) < 2;
      const ox = t.plane ? 0 : b.x, oy = t.plane ? 0 : b.y;
      // Fine pointers: a finer survey than the default (≈ 7 px pitch), nearer the grain of the home’s WebGL points.
      const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
      const fh = t.plane ? b.h : h;
      const px = ox + (b.w - dw) / 2, py = oy + (b.h - dh) / 2;
      // A hologram reads the light: the survey is taken on the picture’s light cubed (its hue kept), on a night
      // backdrop, so the points gather on what is lit (the work) and thin out in the shadows, instead of drawing
      // the photograph’s own backdrop. The shared survey (lib/motion/points) does the rest.
      let lum: HTMLCanvasElement | null = document.createElement("canvas");
      lum.width = 192; lum.height = Math.max(1, Math.round(192 * dh / dw));
      const lc = lum.getContext("2d");
      if (lc) {
        lc.drawImage(img, 0, 0, lum.width, lum.height);
        lc.globalCompositeOperation = "saturation";      // a grey source: the backdrop keeps its light, loses its hue
        lc.fillStyle = "#808080"; lc.fillRect(0, 0, lum.width, lum.height);
      } else lum = null;
      const night = getComputedStyle(scope).getPropertyValue("--night").trim() || "#0E0E10";
      const field = surveyPoints(c => {
        c.drawImage(img, px, py, dw, dh);
        if (lum) {
          c.globalCompositeOperation = "multiply";
          c.drawImage(lum, px, py, dw, dh); c.drawImage(lum, px, py, dw, dh);
          c.globalCompositeOperation = "source-over";
        }
        // the outer ring is the survey’s backdrop: night
        const m = Math.min(w, fh) * 0.09;
        const side = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
          const g = c.createLinearGradient(x0, y0, x1, y1);
          g.addColorStop(0, night); g.addColorStop(0.6, night); g.addColorStop(1, "rgb(14 14 16 / 0)");
          c.fillStyle = g; c.fillRect(rx, ry, rw, rh);
        };
        side(0, 0, m, 0, 0, 0, m, fh); side(w, 0, w - m, 0, w - m, 0, m, fh);
        side(0, 0, 0, m, 0, 0, w, m); side(0, fh, 0, fh - m, 0, fh - m, w, m);
      }, w, fh, { ground: "nuit", dpr: w * h > 500_000 ? 1 : undefined, count: fine ? Math.min(7000, Math.round((w * h) / 46)) : undefined });
      const canvas = field ? document.createElement("canvas") : null;
      const ctx = canvas?.getContext("2d") ?? null;
      if (!field || !canvas || !ctx) { t.dead = true; return; }   // unreadable: the photograph is simply there
      canvas.className = "mm-releve etude-points";
      canvas.setAttribute("aria-hidden", "true");
      canvas.width = Math.max(1, Math.round(w * field.dpr)); canvas.height = Math.max(1, Math.round(h * field.dpr));
      fig.appendChild(canvas);
      Object.assign(t, { field, canvas, ctx, w, h, shown: -1 });
    };
    const peindre = (t: Tirage) => {
      if (!t.ctx || !t.canvas || !t.field) return;
      const v = Math.max(t.q, t.floor);
      if (Math.abs(v - t.shown) < 0.0012 && (v < 1 || t.shown >= 1)) return;
      t.shown = v;
      if (v >= 1) { t.canvas.style.display = "none"; return; }
      t.canvas.style.removeProperty("display");
      t.ctx.setTransform(t.field.dpr, 0, 0, t.field.dpr, 0, 0);
      t.ctx.clearRect(0, 0, t.w, t.h);
      paintPoints(t.ctx, t.field, { t: v, dir: -1, oy: t.plane ? boxOf(t).y : 0, w: t.w, h: t.h });
    };
    // At rest on a half-developed photograph, the wave finishes its pass on its own (never a work left half-read).
    const finir = gsap.delayedCall(0.65, () => {
      const vhNow = window.innerHeight;
      tirages.forEach(t => {
        const v = Math.max(t.q, t.floor);
        if (!t.field || t.tween || v <= 0.03 || v >= 1) return;
        const r = t.fig.getBoundingClientRect();
        if ((Math.min(r.bottom, vhNow) - Math.max(r.top, 0)) / Math.max(1, r.height) < 0.35) return;
        const s = { v };
        t.tween = gsap.to(s, {
          v: 1, duration: 0.5 + 1.1 * (1 - v), ease: "none",
          onUpdate: () => { t.floor = s.v; peindre(t); }, onComplete: () => { t.tween = null; },
        });
      });
    }).pause();
    const developper = () => {
      const vhNow = window.innerHeight;
      tirages.forEach((t, i) => {
        const r = t.fig.getBoundingClientRect();
        // Its own place in the screen: all points until its top edge has risen a fifth of the screen, then the wave
        // descends through it and stays in view (near the lower third of the screen) while the card rises; all
        // matter before the card is whole on screen.
        let u = clamp01((vhNow * 0.8 - r.top) / Math.max(1, Math.min(r.height * 0.75, vhNow * 0.5)));
        if (i === 0) {
          if (pilote) u = clamp01((entree - ENTREE.pointsPilote[0]) / (ENTREE.pointsPilote[1] - ENTREE.pointsPilote[0]));
          if (trackP > S.rest * 0.5) u = 1;                      // the room never opens on a survey
        }
        // paintPoints eases its front (quick in, gentle out): undo it, so the front follows the scroll evenly.
        const dev = 1 - Math.pow(1 - u, 0.625);
        if (!t.field && !t.dead && dev < 0.999 && r.top < vhNow * 2.2 && r.bottom > -vhNow * 0.5) armer(t);
        if (dev <= 0 && t.floor > 0) { t.tween?.kill(); t.tween = null; t.floor = 0; }   // back under the fold: armed again
        t.q = dev;
        peindre(t);
      });
      finir.restart(true);
    };
    const tiragesST = ScrollTrigger.create({
      trigger: scope, start: "top bottom", end: "bottom top", invalidateOnRefresh: true,
      onUpdate: developper,
      // a resize changes the frames: the surveys are taken again at the new size
      onRefresh: () => { tirages.forEach(t => { if (t.field && (t.fig.clientWidth !== t.w || t.fig.clientHeight !== t.h)) lacher(t); }); developper(); },
    });
    beats.push(developper);
    const onRead = () => developper();
    tirages.forEach(t => { if (t.img && !(t.img.complete && t.img.naturalWidth)) t.img.addEventListener("load", onRead, { once: true }); });
    cleanups.push(() => {
      tiragesST.kill(); finir.kill(); unbeat(developper);
      tirages.forEach(t => { t.img?.removeEventListener("load", onRead); lacher(t); });
    });

    /* ── Text resolves on its own clock (masked lines, once): the opening as the sheet rises, the quote. ── */
    mm.add("(min-width: 768px)", () => {
      const t = q<HTMLElement>(".etudes-head__title"), l = q<HTMLElement>(".etudes-head__lead");
      // As soon as the night shows it (the entrance at .28: the sheet’s top at 72 % of the viewport, or the
      // cinematographer’s p): no dark band waiting for the title. Once, on its own clock.
      const lines = revealLines(t, { scrollTrigger: false }), rise = revealRise(l, { delay: 0.25, scrollTrigger: false });
      lines?.pause(0); rise?.pause(0);
      let done = false;
      // Driven, the night is uncovered in place (a lacquer parting above it): the title rises as its zone clears.
      const beat = (e: number) => { if (done || e < (pilote ? ENTREE.titlePilote : ENTREE.title)) return; done = true; lines?.restart(true); rise?.restart(true); };
      beats.push(beat);
      beat(entree);
      return () => unbeat(beat);
    });
    const quote = q<HTMLElement>(".etudes-quote p");
    revealLines(quote, { scrollTrigger: { trigger: quote, start: "top 86%", once: true } });

    /* ── The Z grid on phones: two planes (cards +1; text and drawings stay on 0), half amplitude (engine tokens). ── */
    mm.add(MQ.mobile, () => {
      const layers = Array.from(scope.querySelectorAll<HTMLElement>(".etudes-grid .etudes-plane[data-depth]"));
      const before = layers.map(l => l.getAttribute("data-depth"));
      layers.forEach(l => l.setAttribute("data-depth", "1"));
      refreshDepth();
      return () => { layers.forEach((l, i) => l.setAttribute("data-depth", before[i] ?? "0")); refreshDepth(); };
    });

    /* ── « L’empreinte devient écran » (direction §9.23, catalogue n°6): L’empreinte → the boutique screen (owner of
       the target: ateliers). In flight its surface turns from the photograph into a print (halftone screens on
       vergé), into a screen (RGB subpixels whose pitch shrinks as it nears) and into the crisp picture it lands on
       (passages/empreinte.ts; the plain flight without WebGL). Meanwhile the night becomes the white table by
       light: a daylight from the window upper left comes up over the night (a screen-blended beam that spreads),
       before the ground itself turns (stageLight above), and leaves once the table is white. ──────────────── */
    let fl: ReturnType<typeof flight> | PrintFlight | null = null;
    const jour = document.createElement("div");
    jour.className = "etudes-jour";
    jour.setAttribute("aria-hidden", "true");
    document.body.append(jour);
    const smooth = (t: number) => { const v = clamp01(t); return v * v * (3 - 2 * v); };
    let jourA = -1;
    const jourAt = (p: number) => {
      const a = smooth((p - 0.06) / 0.4) * (1 - smooth((p - 0.5) / 0.3));
      const k = Math.round(a * 1000) / 1000;
      if (k === jourA) return;
      jourA = k;
      jour.style.visibility = k > 0.002 ? "visible" : "hidden";
      jour.style.opacity = k.toFixed(3);
      jour.style.transform = `scale(${(0.72 + 0.6 * smooth((p - 0.06) / 0.55)).toFixed(4)})`;
    };
    cleanups.push(() => jour.remove());
    let started = false;
    const target = () => Array.from(document.querySelectorAll<HTMLElement>('[data-dock-target="ecran-produit"]'))
      .find(el => { const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4; }) ?? null;
    let rS = 16;
    let dock: HTMLElement | null = null;
    const release = () => {
      fl?.kill(); fl = null; dock = null;
      if (started) emit("mm:dock", { target: "ecran-produit", phase: "land" });
      started = false;
    };
    const build = (t: HTMLElement) => {
      const pic = empFig.querySelector("img");
      if (!pic?.naturalWidth) return;
      dock = t;
      rS = parseFloat(getComputedStyle(scope).getPropertyValue("--r-s")) || 16;
      const onLand = () => emit("mm:dock", { target: "ecran-produit", phase: "land" });
      const onLeave = () => emit("mm:dock", { target: "ecran-produit", phase: "leave" });
      const rect = () => t.getBoundingClientRect();
      // Use the decoded photograph on phones: a newly exposed WebGL canvas can
      // paint transparent on its first frame in WebKit.
      fl = window.matchMedia(MQ.mobile).matches ? null : printFlight(empFig, rect, { ease: glide, radius: [R, rS], onLand, onLeave });
      fl ??= flight(empFig, rect, { radius: [R, rS], onLand, onLeave });
    };
    const fly = (progress: number) => {
      const t = progress > 0 ? target() : null;
      if (dock && dock !== t) release();
      // The other two prototypes have no product photograph to receive this print.
      const p = t ? progress : 0;
      if (t && !fl) build(t);
      // L’empreinte’s label leaves with its picture; the honest line stays until the flying card comes near it.
      empP.want(p <= 0.002);
      empP.cap(1 - clamp01((p - 0.002) / 0.1));
      honestFly = 1;
      if (p > 0 && p < 1 && t && fl) {
        const r = lerpRect(empFig.getBoundingClientRect(), t.getBoundingClientRect(), glide(p));
        honestFly = clamp01((gap(r, honest.getBoundingClientRect()) - 8) / 32);
        if (!started) { started = true; emit("mm:dock", { target: "ecran-produit", phase: "start" }); }
        emit("mm:dock", { target: "ecran-produit", phase: "fly", p, top: r.top, bottom: r.bottom, left: r.left, right: r.right });
      }
      honestState();
      fl?.set(p);
      jourAt(progress);
    };
    // The original boundary still travels from the bottom to the top of the
    // viewport. Measure it in place after upstream scenes settle or resize.
    const syncFlight = () => {
      const top = boundary.getBoundingClientRect().top;
      fly(top <= 1 ? 1 : top >= innerHeight - 1 ? 0 : clamp01(1 - top / Math.max(1, innerHeight)));
    };
    const print = empFig.querySelector("img");
    mm.add({ shared: homeReelMedia, all: "all" }, () => {
      if (usesHomeReel(scope)) {
        let previousPaper = -1, previousEdge = -1;
        const stop = subscribeHomeReel(frame => {
          const edge = clamp01((frame.studyEntry - .68) / .32);
          if (edge !== previousEdge) {
            previousEdge = edge; card.style.setProperty("--etudes-edge", edge.toFixed(4));
          }
          const p = frame.paper < .001 ? 0 : frame.paper > .999 ? 1 : frame.paper;
          if (p === previousPaper && (p === 0 || p === 1)) return;
          previousPaper = p;
          fly(p);
        });
        const loaded = () => fly(readHomeReel()?.paper ?? 0);
        print?.addEventListener("load", loaded);
        return () => {
          stop(); print?.removeEventListener("load", loaded);
          card.style.removeProperty("--etudes-edge"); release();
        };
      }
      const near = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) window.addEventListener("scroll", syncFlight, { passive: true });
        else window.removeEventListener("scroll", syncFlight);
        syncFlight();
      }, { rootMargin: "100% 0px" });
      near.observe(boundary);
      print?.addEventListener("load", syncFlight);
      ScrollTrigger.addEventListener("refresh", syncFlight);
      return () => {
        near.disconnect(); window.removeEventListener("scroll", syncFlight);
        ScrollTrigger.removeEventListener("refresh", syncFlight);
        print?.removeEventListener("load", syncFlight); release();
      };
    });

    return () => cleanups.forEach(c => c());
  }, []);

  const pId = "etude-" + PORTIQUE.slug;
  const eId = "etude-" + ENTRACTE.slug;
  const mId = "etude-" + EMPREINTE.slug;
  return <section ref={root} id="etudes" className="etudes sheet-rise" data-section="etudes" data-hour="nuit"
    data-chrome-ground="" data-ground="nuit" data-nuit="auto" data-nuit-phase="avant" aria-label="Trois études de création">
    {/* The room’s lamp: one warm wall-washer, clipped to the sheet, held in screen space (≤ 6 % lift). */}
    <div className="etudes-light" aria-hidden="true"><span className="etudes-light__lamp" /></div>
    {/* The relay from « Nos essentiels » (Essentiels.tsx, home reel only): Le portique's own photograph is developed
        in the frame of the carnet, then travels to the exact box of its card below, which it hides until it lands.
        Decorative and hidden without the reel (no script, reduced motion, short windows). */}
    <div className="etudes-relais" aria-hidden="true">
      <picture>
        <source media="(max-width: 767px)" type="image/avif" srcSet={path("/images/v4/portique-p.avif")} />
        <source media="(max-width: 767px)" srcSet={img("portique-p")} />
        <source type="image/avif" srcSet={path("/images/v4/portique.avif")} />
        <img src={img("portique")} alt="" width={2560} height={1920} loading="lazy" decoding="async" />
      </picture>
      <i />
    </div>
    {/* « La lettrine » (4 déc. 2026) : la grande initiale du chapitre déborde au-dessus de la feuille de nuit avant
        que le décor bascule, puis se range en filigrane. Décorative, portée par le défilement natif (gallery.css). */}
    <span className="etudes-lettrine" aria-hidden="true">É</span>

    {/* The opening: in flow on phones (the one h2), in the stage on larger screens (one of the two is display:
        none, so readers meet one heading at every width). */}
    <header className="etudes-open">
      <h2 className="t-statement etudes-open__title">Études de création.</h2>
      <p className="t-lead etudes-open__lead">{CHAPEAU}</p>
    </header>

    <div className="etudes-track">
      <div className="etudes-stage">
        {/* « L'horizon »: the three wall-washers that switch on as the night is revealed (decorative) */}
        <div className="etudes-pools" aria-hidden="true"><span/><span/><span/></div>
        <header className="etudes-head">
          <p className="t-statement etudes-head__title" role="heading" aria-level={2}>Études de création.</p>
          <p className="t-lead etudes-head__lead">{CHAPEAU}</p>
        </header>
        <div className="etudes-slot">
          <a className="etude-card etude-card--portique" href={studyPath(PORTIQUE.slug)} data-points="0"
            aria-labelledby={pId + "-nom"} aria-describedby={pId + "-disc " + pId + "-matiere"}>
            <Media src={img("portique")} avif srcMobile={img("portique-p")} width={2560} height={1920}
              mobileWidth={1170} mobileHeight={1950} ratio={false} alt={PORTIQUE.alt}
              sizes="(max-width: 767px) 88vw, 52vw" shared={"tirage-" + PORTIQUE.slug} label="Voir l’étude" />
            <Flou name="portique" />
          </a>
          <Cartel work="portique" n={1} slug={PORTIQUE.slug} name={PORTIQUE.name} material={PORTIQUE.material} shared={"tirage-" + PORTIQUE.slug} />
          {/* E1: the section of the portique, traced on the card’s own photograph (desktop; ivory on the night). */}
          <div className="etudes-croquis etudes-croquis--portique">
            <div className="etudes-croquis__cadre"><EtudePortique tone="ivory" animate={false} pilote={croquisPortique} /></div>
          </div>
        </div>
        {/* The window and the pill open the same study; keyboard users reach the pill. */}
        <a className="etudes-window" href={studyPath(PORTIQUE.slug)} tabIndex={-1} aria-hidden="true" data-shared={"tirage-" + PORTIQUE.slug}
          data-chrome-ground="" data-ground="nuit" data-cursor-label="Voir l’étude">
          <picture>
            <source media="(max-width: 767px)" type="image/avif" srcSet={path("/images/v4/portique-p.avif")} />
            <source media="(max-width: 767px)" srcSet={img("portique-p")} />
            <source type="image/avif" srcSet={path("/images/v4/portique.avif")} />
            <img className="etudes-window__img" src={img("portique")} alt="" width={2560} height={1920} loading="lazy" decoding="async" />
          </picture>
          <span className="etudes-window__scrim" />
        </a>
        <div className="etudes-hold">
          <div className="etudes-hold__copy" aria-hidden="true">
            <p className="t-caption etudes-hold__count"><span className="etudes-mask"><span>{count(1)}</span></span></p>
            <p className="t-display etudes-hold__title"><span className="etudes-mask"><span>{PORTIQUE.name}</span></span></p>
            <p className="t-ui etudes-hold__matter"><span className="etudes-mask"><span>{PORTIQUE.material}</span></span></p>
          </div>
          <Pill className="etudes-hold__pill" variant="glass" icon="fleche" href={studyPath(PORTIQUE.slug)}
            aria-label={"Voir l’étude " + PORTIQUE.name}>Voir l’étude</Pill>
        </div>
      </div>
    </div>

    <div className="etudes-grid">
      {/* L’entracte’s row also carries the portique’s quote, right under Le portique (read before L’entracte). */}
      <div className="etudes-work etudes-work--entracte" data-depth-scene="pointer">
        <figure className="etudes-quote">
          <blockquote className="t-quote"><p>Une feuille devient architecture.</p></blockquote>
          <figcaption className="t-caption etudes-quote__source">{PORTIQUE.name}, étude de création</figcaption>
        </figure>
        <div className="etudes-plane etudes-plane--entracte" data-depth="1.5">
          <a className="etude-card etude-card--entracte" href={studyPath(ENTRACTE.slug)} data-points="0"
            aria-labelledby={eId + "-nom"} aria-describedby={eId + "-disc " + eId + "-matiere"}>
            <Media src={img("entracte-carte")} avif width={1200} height={1500} alt={ENTRACTE.alt}
              sizes="(max-width: 767px) 90vw, 36vw" depth={-1} shared={"tirage-" + ENTRACTE.slug} label="Voir l’étude" />
            <Flou name="entracte-carte" />
          </a>
        </div>
        <Cartel work="entracte" n={2} slug={ENTRACTE.slug} name={ENTRACTE.name} material={ENTRACTE.material} shared={"tirage-" + ENTRACTE.slug} />
        {/* E2: L’entracte’s elevation under the quote, on the quote’s own plane (desktop). */}
        <div className="etudes-croquis etudes-croquis--entracte">
          <div className="etudes-croquis__cadre"><EtudeEntracte tone="ivory" animate={false} pilote={croquisEntracte} /></div>
        </div>
      </div>
      <div className="etudes-work etudes-work--empreinte" data-depth-scene="pointer">
        <div className="etudes-plane etudes-plane--empreinte" data-depth="-0.5">
          <a className="etude-card etude-card--empreinte" href={studyPath(EMPREINTE.slug)} data-points="0"
            aria-labelledby={mId + "-nom"} aria-describedby={mId + "-disc " + mId + "-matiere"}>
            <Media src={img("empreinte-carte")} avif width={1600} height={1200} alt={EMPREINTE.alt}
              sizes="(max-width: 767px) 90vw, 44vw" depth={-1} shared={"tirage-" + EMPREINTE.slug} label="Voir l’étude" />
            <Flou name="empreinte-carte" />
          </a>
        </div>
        <Cartel work="empreinte" n={3} slug={EMPREINTE.slug} name={EMPREINTE.name} material={EMPREINTE.material} shared={"tirage-" + EMPREINTE.slug} />
        {/* E3: the M written in pen order (its stroke first, then the contour), above the cartel; under the card on
            tablets and phones. */}
        <div className="etudes-croquis etudes-croquis--empreinte">
          <div className="etudes-croquis__cadre"><ConstructionDuM tone="ivory" labels={false} animate={false} pilote={croquisEmpreinte} /></div>
        </div>
      </div>
      <p className="t-body etudes-honest">{HONEST}</p>
    </div>
    <div className="etudes-boundary" data-boundary="etudes-numerique" aria-hidden="true" />
  </section>;
}
