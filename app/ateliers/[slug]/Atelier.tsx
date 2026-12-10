"use client";

import { useId, useRef, type CSSProperties, type ReactNode } from "react";
import { Annotation, Media } from "../../../components/graphics";
import { Pill, PillButton, TextLink, UiIcon } from "../../../components/global/ui";
import WorkshopChapters from "../../../components/pavillon/WorkshopChapters";
import DigitalShowcase, { DigitalWindow, WINDOW_REST, WINDOW_STEPS, type Mode } from "../../../components/pavillon/DigitalShowcase";
import { addToBrief, siteAddress, siteLine } from "../../../components/pavillon/Project";
import Expertises from "../../../components/pavillon/Expertises";
import Reassurances from "../../../components/pavillon/Reassurances";
import Fil, { type Chapter } from "../../../components/pavillon/Fil";
import { DESSINS_ATELIERS, type Pilote } from "../../../components/dessins";
import { Crumbs } from "../../_salles/Salle";
import { path } from "../../../lib/maison";
import {
  EASE, MQ, ScrollTrigger, armPoints, gsap, lineDelays, litWords, lockScroll, revealLines, splitText, unlockScroll, useMotion,
  type PointsReveal,
} from "../../../lib/motion";
import { navigate } from "../../../lib/motion/route";
import { atelierView, details, nextOf, partnerBadges, pic, standFrame, traitCaption, windowViews, type AtelierView, type WindowView } from "./data";

/*
 * Atelier page « Un atelier, une manière de faire » (owner: intérieurs · direction §4.13, §9.2.3, §9.7, §9.11, §9.14).
 *   1 La fenêtre reste  The cover is the home’s 3:2 window at the home’s rect (columns 7–12, vertically centred,
 *                       data-shared="atelier-<slug>"): the picture never leaves the place the visitor saw it in.
 *                       Crumbs, the family, the name and the headline on columns 1–5, bottom-aligned with it.
 *                       The window stays (sticky, same rect) through « Ce que nous faisons », « Comment ça se
 *                       passe », « Ce que vous recevez » and « Questions fréquentes »: it is never absent beside a
 *                       text chapter. Its picture pushes in 1 → 1.05 over the stay. Stands de salon follows its
 *                       chapters (dock → trait with its cotes → built → evening → dock) by wipes when a step
 *                       reaches the reading line.
 *   Digital (retours du 10 déc. 2026: « la héros… un peu vide », « l’animation est un peu bizarre »): the window is
 *                       the prototypes themselves (DigitalWindow: the browser and the phone on a sheet of points), one
 *                       state per step (site vitrine and boutique → espace client → a finish chosen → the site online),
 *                       their pages scrolling with the reading; it lies over the window’s picture, which is the same
 *                       scene at rest (the flight lands on it). No drawing in this window: it draws in the red room.
 *                       The cover’s action is « un premier regard » on the visitor’s own site (brief, 1 déc. 2026), and
 *                       a few claims of the reassurance band are seen at once under it, in place of the counts.
 *   « Le trait de l’atelier » (§9.11, §9.14; placement I1): the steps read as points → traits → matière. Step 01
 *                       is the photograph; from step 02 the window wipes down to the atelier’s own drawing on paper,
 *                       which draws a little further at each step (the setting, then the parts: .8 × k / (n − 1)),
 *                       and finishes row by row through « Ce que vous recevez »; « Questions fréquentes » keeps it
 *                       finished and still. Stands de salon keeps its photographed steps and wipes to the drawing at
 *                       « Ce que vous recevez ». Scrolling back mirrors every beat. Its accent is the page’s one red
 *                       until the red pill arrives, then it fades to ink (the red changes hands).
 *   2 Ce que nous faisons  the intro, the page’s one lit paragraph (litWords under the scroll); where the atelier has
 *                       its expertises (Digital), a link down to « En détail ».
 *   3 Comment ça se passe  the chapters as steps 01 · 02 · 03, a 2 px ink line filling along their rail.
 *   4 Ce que vous recevez · Questions fréquentes (details/summary: find-in-page opens them), beside the window.
 *   4a En détail  (Digital) the expertises one by one in the page’s night room, under the two columns: an index of
 *                 large lines beside one sticky sheet that explains the line the scroll is reading (an accordion
 *                 on phones; components/pavillon/Expertises.tsx). Then the prototypes.
 *   4b Réassurances (the Digital atelier only, after its prototypes): « Ce que vous pouvez attendre » and « Avec vos
 *                 outils » (components/pavillon/Reassurances.tsx).
 *   5 L’action    « la salle rouge de l’atelier » (§9.17, the page’s one red ground): a lacquer panel with the cta
 *                 sentence set big in ivory, the ivory pill (the brief opens with this atelier ticked; the room
 *                 is the red, the pill never is), the atelier’s drawing in ivory beside the sentence (placement
 *                 I2: it draws once as the room arrives, after the window has left, and rolls back when the room
 *                 leaves downward), and the related ateliers as one credit line. A specular band crosses the
 *                 lacquer with the scroll and glides at rest. Spacing: the one scale of §9.19 (app/interieur.css).
 *   6 La porte    « la porte se range dans le cadre »: a sticky stage laid out exactly like the next cover. While it
 *                 holds, « Atelier suivant » becomes the next crumbs and the picture settles; at the end of a real
 *                 scroll the route fires as a crossfade onto an identical frame, and the next page skips its arrival.
 *                 Nothing is fixed or overlaid: past its track the stage scrolls away and the colophon is free.
 * « Les points deviennent matière » (§9.17, lib/motion/points): where a picture appears it is first its survey,
 *                 then the wave passes in the points and the matter develops: the next atelier’s picture in the
 *                 door, the stand’s views in the flow on phones (armed out of view, played once 30 % is seen), and
 *                 in the window of Stands de salon the built stand after its plan (traits → matière).
 * Phones: one column, the window full width under the title, the stand’s views (or two details) in the flow of the
 * steps. Reduced motion: nothing moves, the paragraph is lit, the first view stays, the drawing is inline and
 * finished, the door is a card.
 */

const NNBSP = " ";
const DOOR_FLAG = "mm:atelier-door";
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const glide = (t: number) => (gsap.parseEase(EASE.glide) as (v: number) => number)(clamp01(t));
/**
 * « Les points deviennent matière » for a framed picture that is not a <Media/> (the door’s window, the stand’s views
 * on phones): armed while the frame is still out of view (within 60 % of a viewport), played when 30 % of it is seen;
 * a picture already in view when first met is simply there. Returns its cleanup.
 */
function pointsOnEntry(frame: HTMLElement, img: HTMLImageElement) {
  let reveal: PointsReveal | null = null, done = false, live = true;
  const out = () => { const r = frame.getBoundingClientRect(); return r.top >= window.innerHeight || r.bottom <= 0; };
  const arm = () => { if (live && !done && !reveal && out()) reveal = armPoints(frame, img, { ground: "jour", onDone: () => { done = true; } }); };
  const decoded = () => (img.decode ? img.decode() : Promise.resolve()).then(arm, () => undefined);
  const near = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting || done || reveal) continue;
      if (!out()) { done = true; continue; }
      if (img.complete && img.naturalWidth) decoded();
      else img.addEventListener("load", decoded, { once: true });
    }
  }, { rootMargin: "60% 0px 60% 0px" });
  const seen = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      if (reveal) reveal.play();
      else if (e.intersectionRatio >= 0.3) done = true;
    }
  }, { threshold: [0.3] });
  near.observe(frame); seen.observe(frame);
  return () => { live = false; near.disconnect(); seen.disconnect(); img.removeEventListener("load", decoded); reveal?.cancel(); };
}

const PAPER = { "--d-fond": "var(--paper)" } as CSSProperties;
const LACQUER = { "--d-fond": "var(--maison)" } as CSSProperties;

function Picture({ v, priority, souffle }: { v: WindowView; priority?: boolean; souffle?: boolean }) {
  return <picture>
    <source media="(max-width: 767px)" type="image/avif" srcSet={v.avifM} />
    <source media="(max-width: 767px)" srcSet={v.webpM} />
    <source type="image/avif" srcSet={v.avif} />
    <img src={v.webp} alt={v.alt} width={v.width} height={v.height} loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"} decoding={priority ? "sync" : "async"} data-souffle={souffle ? "" : undefined} />
  </picture>;
}

/**
 * The window: one frame, its views stacked inside a plane, the atelier’s drawing on paper above them, a caption under
 * it. `stage` is a live scene over the views (the digital atelier’s prototypes): after them in the flow, so the first
 * picture of the frame stays the one the route’s flight lands on.
 */
function Window({ views, shared, priority, className, trait, stage }: { views: WindowView[]; shared?: string; priority?: boolean; className?: string; trait?: ReactNode; stage?: ReactNode }) {
  // « Le repos » (lib/motion/repos) leaves a whole frame alone when one of its views carries cotes (the drawn stand):
  // the other views of that window (the photographs) are marked here, so the Stands de salon window breathes too.
  const cotes = views.some(v => v.cotes);
  return <div className={"ws-win" + (className ? " " + className : "")}>
    <figure className="ws-window sq" data-shared={shared}>
      <div className="ws-window__plane">
        <div className="ws-window__dolly">
          <div className="ws-window__settle">
            {views.map((v, k) => <div key={v.webp} className="ws-view" data-view={k} data-on={k === 0 || undefined}>
              <div className="ws-view__box">
                <Picture v={v} priority={priority && k === 0} souffle={cotes && !v.cotes} />
                {v.cotes && <div className="ws-cotes" style={{ ["--plate-w" as string]: standFrame[0], ["--plate-h" as string]: standFrame[1] }} aria-hidden="true">
                  {v.cotes.map(c => <Annotation key={c.label} kind="cote" from={c.from} to={c.to} label={c.label} side={c.side} drawn={false} />)}
                </div>}
              </div>
            </div>)}
            {stage}
          </div>
        </div>
      </div>
      {/* « Le trait de l’atelier »: outside the push-in (a drawing’s labels never scale), hidden until a step calls it */}
      {trait && <div className="ws-trait">{trait}</div>}
    </figure>
    <p className="t-caption ws-window__cap"><span>{views[0].caption}</span></p>
  </div>;
}

/**
 * « Un premier regard » (brief, Digital: the action is the visitor’s own site). The address joins the brief’s message,
 * then the brief opens with the atelier ticked, grown from the pill like every other action (its click runs before
 * the dialog’s delegation on the document; Enter in the field clicks it). Without script the form goes to the project
 * page with the atelier and the address. Empty is fine: the brief opens all the same.
 */
function Regard({ slug, action }: { slug: string; action: string }) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const keep = () => {
    const address = siteAddress(field.current?.value);
    if (address) addToBrief(siteLine(address), slug);
  };
  return <form className="ws-regard" action={path("/projet/")} method="get">
    <input type="hidden" name="atelier" value={slug} />
    <label className="field__label ws-regard__label" htmlFor={id}>Votre site actuel, pour un premier regard <span className="ws-regard__opt">(facultatif)</span></label>
    <div className="ws-regard__row">
      <input ref={field} id={id} name="site" className="field__control ws-regard__field" type="text" inputMode="url" autoComplete="url"
        autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="votre-site.fr" enterKeyHint="go" />
      <PillButton type="submit" variant="red" icon="fleche" magnetic onClick={keep} data-brief-open="" data-brief-atelier={slug} aria-haspopup="dialog">
        {action}
      </PillButton>
    </div>
  </form>;
}

export default function Atelier({ slug }: { slug: string }) {
  const root = useRef<HTMLElement>(null);
  const trait = useRef<Pilote | null>(null);
  const roomTrait = useRef<Pilote | null>(null);
  const item = atelierView(slug) as AtelierView;
  const next = atelierView(nextOf(slug)) as AtelierView;
  const shared = "atelier-" + slug;
  const nextHref = path("/ateliers/" + next.slug + "/");
  const brief = path("/projet/?atelier=" + slug);
  const perStep = windowViews(slug, item.steps.length);
  const unique = perStep.filter((v, i) => perStep.findIndex(w => w.webp === v.webp) === i);
  const viewOf = perStep.map(v => unique.findIndex(w => w.webp === v.webp));
  const nextViews = windowViews(next.slug, 1);
  const d = details(slug);
  const Trait = DESSINS_ATELIERS[slug];
  const traitCap = traitCaption(slug);
  const crumbs = (name: string) => [{ label: "Accueil", href: path("/") }, { label: "Les ateliers", href: path("/ateliers/") }, { label: name }];
  // Digital (brief, 1 déc. 2026): the cover’s action is « un premier regard » on the visitor’s site, and the window
  // shows the prototypes themselves (DigitalWindow)
  const regard = slug === "digital";
  const badges = item.band?.badges ?? [];
  // « Le fil » (the developer, 10 déc. 2026: « un guidage UX ultra clair »): the Digital page’s chapters in their
  // order, each with what it holds (counts from the data, so they stay true). The FAQ stays beside the window
  // (§9.10 #17: never a text chapter without its image); the fil reaches it from anywhere.
  const fil: Chapter[] = !regard ? [] : [
    { id: "atelier-faire", label: "Ce que nous faisons", note: "L’atelier en quelques lignes" },
    { id: "atelier-etapes", label: "Comment ça se passe", note: `Les ${item.steps.length} étapes de l’atelier` },
    ...(item.receive.length ? [{ id: "atelier-recevez", label: "Ce que vous recevez", note: `${item.receive.length} livrables` }] : []),
    ...(item.faq.length ? [{ id: "atelier-faq", label: "Questions fréquentes", note: `${item.faq.length} questions et leurs réponses` }] : []),
    ...(item.tags.length ? [{ id: "expertises", label: "En détail", note: `Les ${item.tags.length} expertises, une par une` }] : []),
    { id: "prototypes", label: "Les prototypes", note: "Une boutique, un site vitrine, une application" },
    ...(item.band ? [
      { id: "atelier-attendre", label: item.band.title, note: `${item.band.claims.length} points, dits simplement` },
      { id: "atelier-outils", label: item.band.toolsTitle, note: "Les outils de l’atelier, et le vôtre" },
    ] : []),
    { id: "atelier-action", label: "Votre projet", note: item.action },
  ];

  useMotion(root, ({ reduce, scope, mm }) => {
    const html = document.documentElement;
    const q = <T extends HTMLElement>(sel: string) => scope.querySelector<T>(sel);
    const qa = <T extends HTMLElement>(sel: string) => Array.from(scope.querySelectorAll<T>(sel));
    const cleanups: (() => void)[] = [];

    /* ── The arrival: crumbs fade up 8 px, the name rises by masked lines, the headline and the caption follow;
          the picture settles 1.04 → 1 inside its fixed frame. Under a route cover it waits for mm:curtain-lift.
          After the door (an identical frame) and after a shared flight (the picture is already in place) the
          picture does not move; after the door nothing moves at all. ── */
    let doorLanding = false;
    // (only when the régisseur crossfaded onto the identical frame; under its panel the arrival plays as usual)
    try { doorLanding = sessionStorage.getItem(DOOR_FLAG) === slug && html.getAttribute("data-route") === "fade"; sessionStorage.removeItem(DOOR_FLAG); } catch { /* private mode */ }
    if (!reduce && !doorLanding) {
      const mobile = window.matchMedia(MQ.mobile).matches;
      const soft = qa(".ws-cover [data-entree='soft']");
      const title = q(".ws-cover__title");
      const lead = qa(".ws-cover [data-entree='lead'], .ws-aside .ws-window__cap");
      const settle = q(".ws-aside .ws-window__settle");
      const flown = html.getAttribute("data-route") === "shared";
      let tl: gsap.core.Timeline | null = null, safety = 0, played = false, cancelled = false;
      const go = () => { if (played || cancelled) return; played = true; window.clearTimeout(safety); tl?.play(0); };
      const start = () => {
        if (cancelled) return;
        tl = gsap.timeline({ paused: true });
        if (settle && !flown) tl.fromTo(settle, { scale: 1.04 }, { scale: 1, duration: 1.2, ease: EASE.out, clearProps: "transform" }, 0);
        if (soft.length) tl.fromTo(soft, { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, ease: EASE.out, stagger: 0.06, clearProps: "transform,opacity" }, 0);
        if (title) {
          const split = splitText(title);
          const delays = lineDelays(split, mobile ? 0.07 : 0.08);
          // 150 %: Newsreader’s accents overhang a line-height of 1 (the hubs use the same)
          tl.fromTo(split.inners, { yPercent: 150 }, { yPercent: 0, duration: mobile ? 1 : 1.1, ease: EASE.out, stagger: (i: number) => delays(i) }, 0.15);
        }
        if (lead.length) tl.fromTo(lead, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: EASE.out, stagger: 0.12, clearProps: "transform,opacity" }, 0.5);
        // Digital: the « premier regard » follows the headline, then the claims (their paper with them, never empty)
        const more = qa(".ws-cover .ws-regard, .ws-cover .ws-badges");
        if (more.length) tl.fromTo(more, { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, ease: EASE.out, stagger: 0.1, clearProps: "transform,opacity" }, 0.64);
        tl.progress(0);
        const covered = html.hasAttribute("data-curtain") || html.hasAttribute("data-vt");
        if (covered) { window.addEventListener("mm:curtain-lift", go, { once: true }); safety = window.setTimeout(go, 2600); }
        else safety = window.setTimeout(go, 40);
      };
      const fonts = document.fonts;
      if (!fonts || fonts.status === "loaded") start();
      else Promise.race([fonts.ready, new Promise(r => setTimeout(r, 700))]).then(start);
      cleanups.push(() => { cancelled = true; window.clearTimeout(safety); window.removeEventListener("mm:curtain-lift", go); tl?.progress(1).kill(); });
    }

    /* ── « Ce que nous faisons »: the one lit paragraph ── */
    const litEl = q(".ws-faire__text");
    if (litEl && !reduce) {
      const lit = litWords(litEl);
      const st = ScrollTrigger.create({ trigger: litEl, start: "top 92%", end: "top 56%", invalidateOnRefresh: true, onUpdate: s => lit.set(s.progress), onRefresh: s => lit.set(s.progress) });
      cleanups.push(() => { st.kill(); lit.revert(); });
    }

    /* ── The steps: the one on the reading line (45 %) is marked; the 2 px line fills along the rail ── */
    const steps = qa(".ws-step");
    const fill = q(".ws-steps__rail i");
    let current = -1;
    const listeners = new Set<(i: number) => void>();
    const mark = (i: number) => {
      if (i === current) return;
      current = i;
      steps.forEach((s, k) => s.toggleAttribute("data-active", k === i));
      listeners.forEach(f => f(i));
    };
    if (!reduce) {
      steps.forEach((s, i) => {
        const st = ScrollTrigger.create({ trigger: s, start: "top 55%", end: "bottom 55%", invalidateOnRefresh: true,
          onToggle: self => { if (self.isActive) mark(i); else if (i === 0 && self.direction < 0) mark(-1); } });
        cleanups.push(() => st.kill());
      });
      const list = q(".ws-steps__ol");
      if (fill && list) {
        const st = ScrollTrigger.create({ trigger: list, start: "top 55%", end: "bottom 55%", invalidateOnRefresh: true,
          onUpdate: s => { fill.style.transform = `scaleY(${s.progress.toFixed(4)})`; } });
        cleanups.push(() => { st.kill(); fill.style.removeProperty("transform"); });
      }
    }
    cleanups.push(() => steps.forEach(s => s.removeAttribute("data-active")));

    /* ── An answer that opens or closes moves everything under it (the door’s track): measure again once it has settled ── */
    const faq = q(".ws-faq");
    if (faq) {
      let later = 0;
      const onToggle = () => { window.clearTimeout(later); later = window.setTimeout(() => ScrollTrigger.refresh(), 480); };
      faq.addEventListener("toggle", onToggle, true);
      cleanups.push(() => { window.clearTimeout(later); faq.removeEventListener("toggle", onToggle, true); });
    }

    /* ── The window beside the reading (tablets and desktops): push-in, views, the atelier’s drawing ── */
    mm.add("(min-width: 768px)", () => {
      const aside = q(".ws-aside");
      const win = q(".ws-aside .ws-window");
      const dolly = q(".ws-aside .ws-window__dolly");
      const cap = q(".ws-aside .ws-window__cap span");
      const views = qa(".ws-aside .ws-view");
      const layer = q(".ws-aside .ws-trait");
      const svg = layer?.querySelector<SVGSVGElement>("svg.dessin") ?? null;
      if (!aside || !win || !dolly || reduce) return;
      const local: (() => void)[] = [];
      // The picture breathes inside its fixed frame (P−1, felt not seen): at rest it is exactly the home’s picture
      // (the shared flight lands on it without a jump); over the stay it pushes in 1 → 1.05 (1.035 for the stand’s
      // views) and rises within the room that push makes (≤ 35 % of it: an edge never shows).
      const push = unique.length === 1 ? 0.05 : 0.035;
      let h = win.clientHeight;
      const stay = ScrollTrigger.create({ trigger: aside, start: "top top", end: "bottom bottom", invalidateOnRefresh: true,
        onRefresh: () => { h = win.clientHeight; },
        onUpdate: st => {
          const s = 1 + push * glide(st.progress);
          dolly.style.transform = st.progress > 0 ? `translate3d(0, ${(-(s - 1) * h * 0.35).toFixed(2)}px, 0) scale(${s.toFixed(4)})` : "";
        } });
      local.push(() => { stay.kill(); dolly.style.removeProperty("transform"); });

      // The caption under the frame says what the window shows, one line at a time.
      // (the line wanted last wins: a quick there-and-back never leaves the caption of the view just left)
      let capWanted = cap?.textContent ?? "";
      const capTo = (text: string) => {
        if (!cap || capWanted === text) return;
        capWanted = text;
        gsap.to(cap, { opacity: 0, y: -4, duration: 0.16, ease: EASE.ui, overwrite: true, onComplete: () => {
          cap.textContent = capWanted;
          gsap.fromTo(cap, { opacity: 0, y: 4 }, { opacity: 1, y: 0, duration: 0.32, ease: EASE.out, clearProps: "transform,opacity" });
        } });
      };
      let traitOn = false;   // the drawing covers the photographs
      let shownStep = 0;     // the photograph’s step (Stands de salon)
      let settleViews = () => {};

      // Stands de salon: one view per step, by wipes; scrolling back mirrors.
      if (views.length > 1) {
        let tween: gsap.core.Timeline | null = null;
        let survey: PointsReveal | null = null, surveyCall: gsap.core.Tween | null = null;
        const shownView = () => viewOf[shownStep];
        const cotes = (k: number, on: boolean) => views[k]?.querySelectorAll(".mmg-annot").forEach(a => a.setAttribute("data-annot", on ? "on" : "off"));
        const settleAll = () => {
          surveyCall?.kill(); surveyCall = null; survey?.cancel(); survey = null;
          tween?.progress(1).kill(); tween = null;
          views.forEach((v, k) => { v.toggleAttribute("data-on", k === shownView()); v.style.removeProperty("clip-path"); v.style.removeProperty("z-index"); });
        };
        settleViews = settleAll;
        const show = (step: number) => {
          const to = Math.max(0, step);
          if (to === shownStep) return;
          const fromStep = shownStep;
          settleAll();
          const a = viewOf[fromStep], b = viewOf[to];
          shownStep = to;
          if (!traitOn) capTo(perStep[to].caption);
          if (a === b) return;
          // forward: the step’s own wipe; backward: the mirror of the step we leave
          const dir = to > fromStep ? perStep[to].wipe : perStep[fromStep].wipe === "down" ? "up" : "down";
          const inc = views[b], img = inc.querySelector("img");
          cotes(a, false);
          inc.setAttribute("data-on", "");
          inc.style.zIndex = "2";
          const hidden = dir === "down" ? "inset(0% 0% 100% 0%)" : "inset(100% 0% 0% 0%)";
          inc.style.clipPath = hidden;
          const run = () => {
            if (shownStep !== to) return;
            // « Les points deviennent matière »: reading forward, the built stand first covers the plan as its survey
            // (the points fade in over the drawing, .35 s), then the wave passes and the matter develops. No wipe.
            if (to > fromStep && perStep[to].points && img) {
              inc.removeAttribute("data-on");
              const points = armPoints(win, img, { ground: "jour", fade: 0.35, onDone: () => { survey = null; } });
              if (points) {
                survey = points;
                surveyCall = gsap.delayedCall(0.35, () => {
                  surveyCall = null;
                  views.forEach((v, k) => v.toggleAttribute("data-on", k === b));
                  inc.style.removeProperty("clip-path"); inc.style.removeProperty("z-index");
                  points.play();
                });
                return;
              }
              inc.setAttribute("data-on", "");
            }
            tween = gsap.timeline({ onComplete: () => { views.forEach((v, k) => { if (k !== b) v.removeAttribute("data-on"); }); inc.style.removeProperty("clip-path"); inc.style.removeProperty("z-index"); if (views[b].querySelector(".mmg-annot")) cotes(b, true); tween = null; } })
              .fromTo(inc, { clipPath: hidden }, { clipPath: "inset(0% 0% 0% 0%)", duration: dir === "up" ? 0.8 : 0.7, ease: EASE.out }, 0)
              .fromTo(inc.querySelector(".ws-view__box"), { scale: 1.04 }, { scale: 1, duration: 1.1, ease: EASE.out, clearProps: "transform" }, 0);
          };
          // never wipe in a picture that is not decoded yet (≤ 250 ms of patience, then go)
          if (img && !(img.complete && img.naturalWidth)) Promise.race([img.decode().catch(() => undefined), new Promise(r => setTimeout(r, 250))]).then(run);
          else run();
        };
        const onStep = (i: number) => show(i);
        listeners.add(onStep);
        if (current >= 0) show(current);
        local.push(() => {
          listeners.delete(onStep); tween?.kill();
          views.forEach((v, k) => { v.toggleAttribute("data-on", k === 0); v.style.removeProperty("clip-path"); v.style.removeProperty("z-index"); cotes(k, false); });
          shownStep = 0;
          if (cap) { gsap.killTweensOf(cap); gsap.set(cap, { clearProps: "transform,opacity" }); cap.textContent = capWanted = perStep[0].caption; }
        });
      }

      // Digital: the window is the prototypes themselves (DigitalWindow). Each step shows its own pages (a wipe in each
      // frame, from the floor reading forward and from the top going back, the phone .08 s after the browser: the
      // home’s « Du papier à l’écran »), the browser’s bar says where we are, and the pages scroll with the reading of
      // their step (they hold at their top, then at their bottom). Scrolling back mirrors every beat.
      const stage = q(".ws-aside .ds-window");
      if (stage) {
        type Frame = "browser" | "phone";
        const FRAMES: Frame[] = ["browser", "phone"];
        const frameEl: Record<Frame, HTMLElement | null> = {
          browser: stage.querySelector<HTMLElement>(".ds-browser__screen"),
          phone: stage.querySelector<HTMLElement>(".ds-phone__screen"),
        };
        const label = stage.querySelector<HTMLElement>("[data-browser-label]");
        const screensOf = (f: Frame) => Array.from(frameEl[f]?.querySelectorAll<HTMLElement>(":scope > .ds-screen") ?? []);
        const screenOf = (f: Frame, m: Mode) => screensOf(f).find(s => s.dataset.screen === m) ?? null;
        const pageOf = (s: HTMLElement | null) => s?.querySelector<HTMLElement>(":scope > .ds-page") ?? null;
        const want: Record<Frame, Mode> = { browser: WINDOW_REST.browser, phone: WINDOW_REST.phone };
        let at = -1;
        // how far each page can travel under its screen (layout, measured again on every refresh)
        const travel = new Map<HTMLElement, number>();
        const measure = () => FRAMES.forEach(f => screensOf(f).forEach(s => {
          const page = pageOf(s);
          if (page) travel.set(s, Math.max(0, page.offsetHeight - s.clientHeight));
        }));
        const prog = steps.map(() => 0);
        const scrollPages = () => {
          const t = at < 0 ? 0 : glide(((prog[at] ?? 1) - 0.15) / 0.7);
          FRAMES.forEach(f => {
            const s = screenOf(f, want[f]), page = pageOf(s);
            if (s && page) page.style.transform = t > 0 ? `translate3d(0, ${(-t * (travel.get(s) ?? 0)).toFixed(1)}px, 0)` : "";
          });
        };
        const swapFrame = (f: Frame, from: Mode, to: Mode, dir: 1 | -1, delay: number) => {
          const prev = screenOf(f, from), next = screenOf(f, to);
          if (from === to || !next) return;
          screensOf(f).forEach(s => {
            if (s === next || s === prev) return;
            gsap.killTweensOf(s); s.removeAttribute("data-on"); s.style.removeProperty("z-index"); s.style.removeProperty("clip-path");
          });
          if (prev) { gsap.killTweensOf(prev); prev.style.removeProperty("clip-path"); prev.style.zIndex = "1"; }
          next.setAttribute("data-on", ""); next.style.zIndex = "2";
          gsap.fromTo(next, { clipPath: dir > 0 ? "inset(100% 0% 0% 0%)" : "inset(0% 0% 100% 0%)" }, {
            clipPath: "inset(0% 0% 0% 0%)", duration: 0.7, delay, ease: EASE.out, overwrite: true,
            onComplete: () => {
              screensOf(f).forEach(s => { if (s.dataset.screen !== want[f]) s.removeAttribute("data-on"); s.style.removeProperty("z-index"); });
              next.style.removeProperty("clip-path");
            },
          });
        };
        let labelWanted = label?.textContent ?? "";
        const labelTo = (text: string) => {
          if (!label || labelWanted === text) return;
          labelWanted = text;
          gsap.to(label, { opacity: 0, duration: 0.16, ease: EASE.ui, overwrite: true, onComplete: () => {
            label.textContent = labelWanted;
            gsap.fromTo(label, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: EASE.out, clearProps: "opacity" });
          } });
        };
        const show = (i: number) => {
          const k = i < 0 ? -1 : Math.min(i, WINDOW_STEPS.length - 1);
          if (k === at) return;
          const dir: 1 | -1 = k > at ? 1 : -1;
          at = k;
          const s = k < 0 ? WINDOW_REST : WINDOW_STEPS[k];
          const from = { ...want };
          want.browser = s.browser; want.phone = s.phone;
          stage.setAttribute("data-step", String(k));
          scrollPages();   // the pages that arrive start where the reading of their step stands
          swapFrame("browser", from.browser, s.browser, dir, 0);
          swapFrame("phone", from.phone, s.phone, dir, from.browser !== s.browser ? 0.08 : 0);
          labelTo(s.label);
          capTo(s.caption);
        };
        const reads = steps.map((el, i) => ScrollTrigger.create({ trigger: el, start: "top 55%", end: "bottom 55%", invalidateOnRefresh: true,
          onUpdate: st => { prog[i] = st.progress; if (at === i) scrollPages(); },
          onRefresh: st => { prog[i] = st.progress; } }));
        const onRefresh = () => { measure(); scrollPages(); };
        measure();
        ScrollTrigger.addEventListener("refresh", onRefresh);
        const onStep = (i: number) => show(i);
        listeners.add(onStep);
        if (current >= 0) show(current);
        local.push(() => {
          listeners.delete(onStep);
          ScrollTrigger.removeEventListener("refresh", onRefresh);
          reads.forEach(st => st.kill());
          FRAMES.forEach(f => screensOf(f).forEach(s => {
            gsap.killTweensOf(s);
            s.toggleAttribute("data-on", s.dataset.screen === WINDOW_REST[f]);
            s.style.removeProperty("z-index"); s.style.removeProperty("clip-path");
            pageOf(s)?.style.removeProperty("transform");
          }));
          stage.removeAttribute("data-step");
          if (label) { gsap.killTweensOf(label); gsap.set(label, { clearProps: "opacity" }); label.textContent = WINDOW_REST.label; }
          if (cap) { gsap.killTweensOf(cap); gsap.set(cap, { clearProps: "transform,opacity" }); cap.textContent = capWanted = perStep[0].caption; }
        });
      }

      // « Le trait de l’atelier »: the reading is the number of beats (steps, then the rows of « Ce que vous
      // recevez ») whose top has crossed the reading line (55 %), minus one. Each beat sets where the drawing stands;
      // the pen travels there at an even pace (each stroke keeps its own mm-out inside the drawing’s timeline):
      // 1.4 s after a .2 s breath, so the step completes once the visitor has stopped (§9.11, R4); .64 s going
      // back (leaving ≈ 1.4 × faster). Never through React state.
      if (layer && svg) {
        const stands = slug === "stands-salons";
        const rows = qa(".ws-receive__item");
        const n = steps.length, R = Math.max(rows.length, 1);
        const shows = (k: number) => (stands ? k >= n : k >= 1);
        const target = (k: number) => k >= n
          ? (stands ? (k - n + 1) / R : 0.8 + (0.2 * (k - n + 1)) / R)
          : n > 1 ? (0.8 * k) / (n - 1) : 0.8;
        const proxy = { p: 0 };
        let wipe: gsap.core.Tween | null = null, draw: gsap.core.Tween | null = null;
        const drawTo = (p: number) => {
          const back = p < proxy.p;
          draw = gsap.to(proxy, { p, duration: back ? 0.64 : 1.4, delay: back ? 0 : 0.2, ease: back ? EASE.out : "none", overwrite: true,
            onUpdate: () => trait.current?.progression(proxy.p) });
        };
        const hideNow = () => { layer.removeAttribute("data-on"); layer.style.removeProperty("clip-path"); proxy.p = 0; trait.current?.progression(0); };
        const reveal = (on: boolean, at: number, instant: boolean) => {
          if (on !== traitOn) {
            traitOn = on;
            wipe?.kill(); wipe = null;
            if (on) {
              settleViews();   // one clip-path layer at a time
              layer.setAttribute("data-on", "");
              capTo(traitCap);
              if (instant) layer.style.removeProperty("clip-path");
              // the wipe of a drawing (from the top, .7 s), as the stand’s plan arrives in its steps
              else wipe = gsap.fromTo(layer, { clipPath: "inset(0% 0% 100% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.7, ease: EASE.out, clearProps: "clipPath" });
            } else {
              draw?.kill();
              capTo(views.length > 1 ? perStep[shownStep].caption : perStep[0].caption);
              // the mirror, faster (leaving ≈ 1.4 × arriving): the paper rolls back up and the photograph is there
              wipe = gsap.fromTo(layer, { clipPath: "inset(0% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 100% 0%)", duration: 0.5, ease: EASE.out, onComplete: hideNow });
              return;
            }
          }
          if (on) drawTo(at);
        };
        let reading = -2, ready = false, first = true;
        const beats: ScrollTrigger[] = [];
        const sync = () => {
          if (!ready) return;
          // crossed = the scroll is past the beat’s start (isActive turns false again at the very end of the page)
          const k = beats.reduce((c, st) => c + (st.scroll() >= st.start ? 1 : 0), 0) - 1;
          const instant = first;
          first = false;
          if (k === reading) return;
          reading = k;
          reveal(shows(k), target(k), instant);
        };
        [...steps, ...rows].forEach(el => beats.push(ScrollTrigger.create({ trigger: el, start: "top 55%", end: "max", invalidateOnRefresh: true, onToggle: sync })));
        ready = true;
        sync();
        ScrollTrigger.addEventListener("refresh", sync);

        // The one red: the accent while the red room is away; it fades to ink as the room comes in (and back as the
        // room leaves downward): the page’s one red changes hands.
        const pill = scope.querySelector(".ws-action__room");
        let io: IntersectionObserver | null = null;
        if (pill) {
          io = new IntersectionObserver(([e]) => {
            svg.setAttribute("data-ton", e.isIntersecting || e.boundingClientRect.top < 0 ? "ink" : "red-accent");
          });
          io.observe(pill);
        }
        local.push(() => {
          ScrollTrigger.removeEventListener("refresh", sync);
          beats.forEach(st => st.kill());
          wipe?.kill(); draw?.kill(); io?.disconnect();
          traitOn = false; hideNow();
          if (cap) { gsap.killTweensOf(cap); gsap.set(cap, { clearProps: "transform,opacity" }); cap.textContent = capWanted = perStep[0].caption; }
          svg.setAttribute("data-ton", "red-accent");
        });
      }
      return () => local.forEach(c => c());
    });

    /* ── The red room’s sentence rises by masked lines as the room arrives, once (measured in the real faces). It
          is armed here, after this component has hydrated, never by the page-wide data-reveal scan. ── */
    const say = q(".ws-action__lead");
    if (say && !reduce) {
      let rise: gsap.core.Tween | null = null, off = false;
      const arm = () => { if (!off) rise = revealLines(say); };
      const fonts = document.fonts;
      if (!fonts || fonts.status === "loaded") arm();
      else Promise.race([fonts.ready, new Promise(r => setTimeout(r, 1200))]).then(arm);
      cleanups.push(() => { off = true; rise?.scrollTrigger?.kill(); rise?.progress(1).kill(); });
    }

    /* ── The red room’s drawing (placement I2): one pen, drawn once the room is the subject. Beside the window
          (≥ 768 px) it waits until the window’s own drawing has all but left (its top at 42 % of the screen: one
          drawing per screen); on phones it starts as it enters. Scrolling back above it rolls it back at once
          (.3 s), so it draws again on the way down. Hidden while undrawn. ── */
    const roomLayer = q(".ws-action__trait");
    if (roomLayer && !reduce) {
      const proxy = { p: 0 };
      let pen: gsap.core.Tween | null = null;
      const draw = (on: boolean) => {
        if (on) roomLayer.setAttribute("data-on", "");
        pen = gsap.to(proxy, { p: on ? 1 : 0, duration: on ? 1.8 : 0.3, delay: on ? 0.15 : 0, ease: on ? "none" : EASE.out, overwrite: true,
          onUpdate: () => roomTrait.current?.progression(proxy.p),
          onComplete: () => { if (!on) roomLayer.removeAttribute("data-on"); } });
      };
      root.current?.setAttribute("data-trait-room", "");
      roomTrait.current?.progression(0);
      const beside = window.matchMedia("(min-width: 768px)").matches;
      const st = ScrollTrigger.create({ trigger: roomLayer, start: beside ? "top 42%" : "top 78%", end: "max", invalidateOnRefresh: true,
        onEnter: () => draw(true), onLeaveBack: () => draw(false) });
      cleanups.push(() => {
        st.kill(); pen?.kill();
        root.current?.removeAttribute("data-trait-room"); roomLayer.removeAttribute("data-on");
        roomTrait.current?.progression(1);
      });
    }

    /* ── Phones: the pictures in the flow breathe on P−1 (their own small scenes); the cotes draw on entry ── */
    mm.add(MQ.mobile, () => {
      if (reduce) return;
      const ios: IntersectionObserver[] = [];
      qa(".ws-mview").forEach(fig => {
        const annots = fig.querySelectorAll(".mmg-annot");
        if (!annots.length) return;
        const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { annots.forEach(a => a.setAttribute("data-annot", "on")); io.disconnect(); } }, { rootMargin: "0px 0px -30% 0px" });
        io.observe(fig);
        ios.push(io);
      });
      return () => ios.forEach(io => io.disconnect());
    });
    if (reduce) qa(".mmg-annot").forEach(a => a.setAttribute("data-annot", "on"));

    /* ── « Les points deviennent matière »: the next atelier’s picture in the door, the stand’s views in the flow ── */
    if (!reduce && typeof IntersectionObserver !== "undefined") {
      qa(".ws-door .ws-window, .ws-mview").forEach(frame => {
        const img = frame.querySelector<HTMLImageElement>(".ws-view[data-on] img, :scope > .ws-mview__plane img");
        if (img && frame.getClientRects().length) cleanups.push(pointsOnEntry(frame, img));
      });
    }

    /* ── The door: « la porte se range dans le cadre » ── */
    const door = q(".ws-door[data-door]");
    if (door && !reduce) {
      const track = door.querySelector<HTMLElement>(".ws-door__track")!;
      const label = door.querySelector<HTMLElement>(".ws-door__label")!;
      const crumbsEl = door.querySelector<HTMLElement>(".ws-door__crumbs")!;
      const go = door.querySelector<HTMLElement>(".ws-door__go")!;
      const settle = door.querySelector<HTMLElement>(".ws-window__settle")!;
      const frame = door.querySelector<HTMLElement>(".ws-window")!;
      const href = door.getAttribute("data-door")!;
      door.setAttribute("data-scene", "");
      // The route fires only at the end of a real scroll through the hold (wheel or touch, continuous from .62),
      // never on End, a scrollbar drag or a restored position.
      let armed = false, fired = false, run = 0, prev = 0;
      const arm = () => { armed = true; };
      const armTimer = window.setTimeout(() => {
        window.addEventListener("wheel", arm, { passive: true });
        window.addEventListener("touchmove", arm, { passive: true });
      }, 600);
      const paint = (p: number) => {
        // one text at a time: « Atelier suivant » leaves, then the next crumbs arrive (never a double exposure)
        label.style.opacity = (1 - clamp01((p - 0.28) / 0.2)).toFixed(3);
        go.style.opacity = (1 - clamp01((p - 0.2) / 0.35)).toFixed(3);
        go.style.visibility = p > 0.55 ? "hidden" : "";
        crumbsEl.style.opacity = clamp01((p - 0.52) / 0.2).toFixed(3);
        settle.style.transform = `scale(${(1.04 - 0.04 * glide(p / 0.9)).toFixed(4)})`;
        // continuity: small forward steps add up, a jump (End, a scrollbar drag) starts over
        const dp = p - prev;
        run = dp > 0.12 ? 0 : dp >= 0 ? run + dp : Math.max(0, run + dp);
        if (armed && !fired && p >= 0.995 && prev < 0.995 && run > 0.3) {
          fired = true;
          lockScroll();
          let held = true;
          const release = () => { if (!held) return; held = false; unlockScroll(); window.clearTimeout(safety); };
          const safety = window.setTimeout(release, 2400);
          window.addEventListener("mm:curtain-done", () => window.setTimeout(release, 300), { once: true });
          try { sessionStorage.setItem(DOOR_FLAG, door.getAttribute("data-next") || ""); } catch { /* private mode */ }
          // the frame is identical to the next cover: a plain crossfade, never a flight
          frame.removeAttribute("data-shared");
          navigate(href, { transition: "fade" });
        }
        if (p < 0.6) { fired = false; run = 0; }
        prev = p;
        // a click once the door has settled into the next cover's frame lands the same way (a crossfade); before,
        // the régisseur's flight carries the window
        if (doorLink) { if (p >= 0.9) doorLink.dataset.transition = "fade"; else delete doorLink.dataset.transition; }
      };
      const doorLink = door.querySelector<HTMLAnchorElement>(".ws-door__link");
      const onDoorClick = () => {
        if (doorLink?.dataset.transition !== "fade") return;
        try { sessionStorage.setItem(DOOR_FLAG, door.getAttribute("data-next") || ""); } catch { /* private mode */ }
      };
      doorLink?.addEventListener("click", onDoorClick);
      cleanups.push(() => doorLink?.removeEventListener("click", onDoorClick));
      const st = ScrollTrigger.create({ trigger: track, start: "top top", end: "bottom bottom", invalidateOnRefresh: true,
        onUpdate: s => paint(s.progress), onRefresh: s => { prev = s.progress; paint(s.progress); } });
      cleanups.push(() => {
        st.kill(); window.clearTimeout(armTimer);
        window.removeEventListener("wheel", arm); window.removeEventListener("touchmove", arm);
        door.removeAttribute("data-scene");
        [label, go, crumbsEl, settle].forEach(el => { el.style.removeProperty("opacity"); el.style.removeProperty("transform"); el.style.removeProperty("visibility"); });
      });
    }
    return () => cleanups.forEach(c => c());
  }, [slug]);

  /* Phones: the pictures that the window shows beside the steps on larger screens, in the flow. */
  const mobileView = (i: number) => {
    if (slug === "stands-salons") {
      const k = viewOf[i];
      if (k <= 0 || viewOf.indexOf(k) !== i) return null;
      const v = unique[k];
      // still: its cotes sit near the frame’s edge (a plane’s overscan would crop « 3,14 m »)
      return <figure className="ws-mview media sq">
        <div className="ws-mview__plane">
          <div className="ws-view__box">
            <Picture v={v} />
            {v.cotes && <div className="ws-cotes" style={{ ["--plate-w" as string]: standFrame[0], ["--plate-h" as string]: standFrame[1] }} aria-hidden="true">
              {v.cotes.map(c => <Annotation key={c.label} kind="cote" from={c.from} to={c.to} label={c.label} side={c.side} drawn={false} />)}
            </div>}
          </div>
        </div>
        <figcaption className="t-caption ws-mview__cap">{v.caption}</figcaption>
      </figure>;
    }
    const which = i === 0 ? "a" : i === 2 ? "b" : null;
    if (!which) return null;
    const size = d[which];
    return <div className={"ws-mdetail ws-mdetail--" + which} data-depth-scene="">
      <Media src={pic(slug, "-" + which)} avif width={size[0]} height={size[1]} alt="" sizes="90vw" depth={-1} overscan={8} />
    </div>;
  };

  return <main ref={root} id="contenu" className="ws" tabIndex={-1} data-atelier={slug}>
    {/* 0 · The fil: the chapters at hand (first in the keyboard’s order, shown when focused) */}
    {fil.length > 0 && <Fil chapters={fil} />}
    {/* 1–4 · The room: the window stays beside the cover, the lit paragraph, the steps, what you receive and the questions. */}
    <div className="ws-room" data-hour="jour">
      <div className="ws-grid">
        <header className="ws-cover ws-frame__copy">
          <div data-entree="soft"><Crumbs items={crumbs(item.name)} className="ws-crumbs" /></div>
          <div className="ws-cover__text">
            <p className="t-caption ws-family" data-entree="soft">{item.family}</p>
            <h1 className="t-statement ws-cover__title" id="atelier-titre" data-shared-title={shared}>{item.name}</h1>
            <p className="t-lead ws-cover__headline" data-entree="lead">{item.headline}</p>
            {regard
              ? <div className="ws-cover__actions ws-cover__actions--regard" data-entree="more"><Regard slug={slug} action="Demander un premier regard" /></div>
              : <div className="ws-cover__actions" data-entree="more">
                <Pill variant="red" icon="fleche" href={brief} magnetic data-brief-open="" data-brief-atelier={slug} aria-haspopup="dialog">
                  {item.action}
                </Pill>
                <a className="t-ui link ws-cover__jump" href="#atelier-etapes">Voir les étapes</a>
              </div>}
            {/* What a client can expect, seen at once (retours du 10 déc. 2026: « des badges… vus directement dans la
                héros »): a few claims of the reassurance band, in place of the counts; the band follows the prototypes. */}
            {badges.length > 0 ? <ul className="ws-badges gaufrage-papier" role="list" aria-label={item.band!.title.replace(/[.\s]+$/, "")} data-entree="more">
              {badges.map(b => <li key={b} className="ws-badge">
                <span className="ws-badge__tick" aria-hidden="true"><UiIcon name="valider" size={12} /></span>
                <span className="t-ui ws-badge__label">{b}</span>
              </li>)}
            </ul> : <nav className="ws-overview gaufrage-papier" aria-label="Repères de l’atelier" data-entree="more">
              <a href="#atelier-etapes" className="ws-overview__cell">
                <span className="t-caption ws-overview__k">Étapes</span>
                <strong className="t-ui ws-overview__v">{String(item.steps.length).padStart(2, "0")}</strong>
              </a>
              {item.receive.length > 0 && <a href="#atelier-recevez" className="ws-overview__cell">
                <span className="t-caption ws-overview__k">Livrables</span>
                <strong className="t-ui ws-overview__v">{String(item.receive.length).padStart(2, "0")}</strong>
              </a>}
              {item.faq.length > 0 && <a href="#atelier-faq" className="ws-overview__cell">
                <span className="t-caption ws-overview__k">Questions</span>
                <strong className="t-ui ws-overview__v">{String(item.faq.length).padStart(2, "0")}</strong>
              </a>}
            </nav>}
          </div>
        </header>

        <div className="ws-aside">
          <div className="ws-sticky">
            {/* Digital: the window is the prototypes themselves, one per step (its drawing stays in the red room) */}
            <Window views={unique} shared={shared} priority
              stage={regard ? <DigitalWindow /> : undefined}
              trait={!regard && Trait && <Trait size="100%" tone="red-accent" progress={0} pilote={trait} style={PAPER} />} />
          </div>
        </div>

        <section className="ws-faire" aria-labelledby="atelier-faire">
          <h2 className="t-index ws-h2" id="atelier-faire">Ce que nous faisons</h2>
          <p className="t-lead ws-faire__text">{item.intro}</p>
          {item.tags.length > 0 && <p className="ws-faire__more">
            <TextLink kind="go" href="#expertises">{`Nos ${item.tags.length} expertises, en détail`}</TextLink>
          </p>}
        </section>

        <section className="ws-steps" aria-labelledby="atelier-etapes">
          <h2 className="t-index ws-h2" id="atelier-etapes">Comment ça se passe</h2>
          <WorkshopChapters steps={item.steps} after={mobileView} />
        </section>

        {item.receive.length > 0 && <section className="ws-pair ws-pair--receive" aria-labelledby="atelier-recevez">
          <h2 className="t-index ws-h2 ws-pair__title" id="atelier-recevez">Ce que vous recevez</h2>
          <ul className="ws-receive" role="list">
            {item.receive.map((r, idx) => <li key={r} className="t-lead ws-receive__item" data-reveal="rise">
              <span className="t-caption ws-receive__num" aria-hidden="true">{String(idx + 1).padStart(2, "0")}</span>
              <span>{r}</span>
            </li>)}
          </ul>
        </section>}

        {item.faq.length > 0 && <section className="ws-pair ws-pair--faq" aria-labelledby="atelier-faq">
          <h2 className="t-index ws-h2 ws-pair__title" id="atelier-faq">Questions fréquentes</h2>
          <div className="ws-faq">
            {item.faq.map(f => <details key={f.q} className="ws-faq__item">
              <summary className="ws-faq__q">
                <span className="t-lead ws-faq__text">{f.q}</span>
                <span className="ws-faq__icon" aria-hidden="true"><UiIcon name="deplier" /></span>
              </summary>
              <p className="t-body ws-faq__a">{f.a}</p>
            </details>)}
          </div>
        </section>}
      </div>
    </div>

    {/* « En détail » (Anne-Laure, 9–10 Dec 2026): the services explained one by one, in the page’s night room. */}
    {item.tags.length > 0 && <Expertises items={item.tags} />}

    {/* The digital atelier: after the drawing, the live prototypes are its matter (§9.14). */}
    {slug === "digital" && <div className="ws-grid ws-prototypes"><DigitalShowcase /></div>}

    {/* What the atelier promises and what it works with (Anne-Laure, 9 Dec 2026): two marquees, then the red room. */}
    {item.band && <Reassurances band={item.band} partners={partnerBadges} />}

    {/* 5 · The one action, in the atelier’s red room (§9.17). */}
    <section className="ws-action" aria-labelledby="atelier-action" data-hour={item.laque ? "laque" : "jour"}>
      <div className={"ws-action__room" + (item.laque ? " lacquer on-red sq" : "")}>
        {item.laque && <span className="ws-action__sheen" aria-hidden="true"><b><i /></b></span>}
        <div className="ws-grid ws-action__grid">
          <p className="t-statement ws-action__lead" id="atelier-action">{item.cta}</p>
          <div className="ws-action__pill" data-reveal="rise">
            <Pill variant={item.laque ? "on-red" : "red"} icon="fleche" href={brief} magnetic data-brief-open="" data-brief-atelier={slug} aria-haspopup="dialog">
              {item.action}
            </Pill>
          </div>
          {item.related.length > 0 && <nav className="ws-related" aria-labelledby="atelier-lies" data-reveal="rise">
            <p className="t-caption ws-related__label" id="atelier-lies">Ateliers liés</p>
            <ul className="ws-related__list" role="list">
              {item.related.map(r => <li key={r.slug}><TextLink kind="go" href={r.href}>{r.name}</TextLink></li>)}
            </ul>
          </nav>}
          {/* the atelier’s drawing, drawn once in the room (reduced motion and no script: finished); the room is the
              red. Last in the flow: on phones it sits between « Ateliers liés » and « Atelier suivant ». */}
          {Trait && <div className="ws-action__trait">
            <Trait tone={item.laque ? "ivory" : "ink"} progress={0} pilote={roomTrait} style={item.laque ? LACQUER : undefined} />
          </div>}
        </div>
      </div>
    </section>

    {/* 6 · The door: the next atelier lands in the same frame. */}
    <nav className="ws-door" data-hour="jour" aria-label="Atelier suivant" data-door={nextHref} data-next={next.slug}>
      <div className="ws-door__track">
        <div className="ws-door__stage ws-grid">
          <div className="ws-frame__copy ws-door__copy">
            <div className="ws-door__top">
              <p className="t-caption ws-door__label">Atelier suivant</p>
              {/* the next page’s crumbs, as a picture of them (the links live on that page) */}
              <div className="salle-crumbs t-caption ws-crumbs ws-door__crumbs" aria-hidden="true">
                <ol role="list">{crumbs(next.name).map(c => <li key={c.label}>{c.href ? <span className="salle-crumbs__link">{c.label}</span> : <span aria-current="page">{c.label}</span>}</li>)}</ol>
              </div>
            </div>
            <div className="ws-cover__text">
              <p className="t-caption ws-family">{next.family}</p>
              <p className="t-statement ws-cover__title">{next.name}</p>
              <p className="t-lead ws-cover__headline">{next.headline}</p>
              <div className="ws-door__go"><TextLink kind="go" href={nextHref} tabIndex={-1} aria-hidden="true">Découvrir l’atelier</TextLink></div>
            </div>
          </div>
          <div className="ws-door__aside">
            <a className="ws-door__link" href={nextHref} aria-label={`Atelier suivant${NNBSP}: ${next.name}`} data-cursor-label="Ouvrir l’atelier">
              <Window views={nextViews} shared={"atelier-" + next.slug} />
            </a>
          </div>
        </div>
      </div>
    </nav>
  </main>;
}
