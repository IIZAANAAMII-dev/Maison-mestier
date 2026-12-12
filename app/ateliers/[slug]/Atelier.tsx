"use client";

import { useId, useRef, type CSSProperties, type ReactNode } from "react";
import { Annotation, Media } from "../../../components/graphics";
import { Pill, PillButton, TextLink, UiIcon } from "../../../components/global/ui";
import WorkshopChapters from "../../../components/pavillon/WorkshopChapters";
import Epreuve from "./Epreuve";
import "./editions.css";
import DigitalShowcase, { DigitalWindow, DigitalWire, WINDOW_REST, WINDOW_STEPS, type Mode } from "../../../components/pavillon/DigitalShowcase";
import { installVueEclatee } from "../../../components/pavillon/vue-eclatee";
import { addToBrief, siteAddress, siteLine } from "../../../components/pavillon/Project";
import Expertises from "../../../components/pavillon/Expertises";
import Reassurances from "../../../components/pavillon/Reassurances";
import Fil, { type Chapter } from "../../../components/pavillon/Fil";
import { DESSINS_ATELIERS, type Pilote } from "../../../components/dessins";
import { Crumbs } from "../../_salles/Salle";
import { path } from "../../../lib/maison";
import {
  EASE, MQ, ScrollTrigger, armPoints, gsap, lineDelays, litWords, pointsEntry, revealLines, splitText, useMotion,
  type PointsReveal,
} from "../../../lib/motion";
import { atelierView, contexteMetier, details, nextOf, partnerBadges, pic, standFrame, traitCaption, windowViews, type AtelierView, type WindowView } from "./data";
import { Grille, Passage, Seam, Veil, Vignette, ambianceOf, entree, installAmbiance, installTrame } from "../ambiances";
import "../ambiances/ambiances.css";

/*
 * Atelier page « Un atelier, une manière de faire » (owner: intérieurs · direction §4.13, §9.2.3, §9.7, §9.11, §9.14).
 *   1 La fenêtre reste  The cover is the home’s 3:2 window at the home’s rect (columns 7–12, vertically centred,
 *                       data-shared="atelier-<slug>"): the picture never leaves the place the visitor saw it in.
 *                       Crumbs, the family, the name and the headline on columns 1–5, bottom-aligned with it.
 *                       The window stays (sticky, same rect) through « Ce que nous faisons », « Comment ça se
 *                       passe » and « Questions fréquentes »: it is never absent beside a text chapter. Its picture
 *                       pushes in 1 → 1.05 over the stay. Stands de salon follows its chapters (dock → trait with
 *                       its cotes → built → evening → dock) by wipes when a step reaches the reading line.
 *   Digital (retours du 10 déc. 2026: « la héros… un peu vide », « l’animation est un peu bizarre »): the window is
 *                       the prototypes themselves (DigitalWindow: the browser and the phone on a sheet of points), one
 *                       state per step (site vitrine and boutique → espace client → a finish chosen → the site online),
 *                       their pages scrolling with the reading; it lies over the window’s picture, which is the same
 *                       scene at rest (the flight lands on it). No drawing in this window: it draws in the red room.
 *                       The cover’s action is « un premier regard » on the visitor’s own site (brief, 1 déc. 2026), and
 *                       a few claims of the reassurance band are seen at once under it, in place of the counts.
 *   « Le trait de l’atelier » (§9.11, §9.14; placement I1): the steps read as points → traits → matière. Step 01
 *                       is the photograph; from step 02 the window wipes down to the atelier’s own drawing on paper,
 *                       which draws a little further at each step and finishes on the last chapter of the room: the
 *                       last step where there are no questions (Lieux, Lancements: k / (n − 1)), else as
 *                       « Questions fréquentes » begins (.8 × k / (n − 1) through the steps, the rest there).
 *                       Stands de salon keeps its photographed steps and wipes to the drawing as « Questions
 *                       fréquentes » begins. Scrolling back mirrors every beat. Its accent is the page’s one red until the
 *                       red pill arrives, then it fades to ink (the red changes hands). (« Ce que vous recevez » was
 *                       removed on 6 Dec. 2026: no Trello card lists deliverables.) Digital has no drawing in its window.
 *   2 Ce que nous faisons  the intro, the page’s one lit paragraph (litWords under the scroll); where the atelier has
 *                       its expertises (Digital), a link down to « En détail ».
 *   3 Comment ça se passe  the chapters as steps 01 · 02 · 03, a 2 px ink line filling along their rail.
 *   4 Questions fréquentes (Salons only; details/summary: find-in-page opens them), beside the window.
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
const proofLinks: Partial<Record<string, [string, string]>> = {
  salons: ["#epreuve-titre", "Voir le plan du stand"],
  digital: ["#prototypes", "Explorer les prototypes"],
  lieux: ["#epreuve-titre", "Suivre le parcours en showroom"],
  lancements: ["#epreuve-titre", "Lire le conducteur de régie"],
  identite: ["#epreuve-titre", "Voir l’épreuve de support"],
  contenu: ["#epreuve-titre", "Voir la planche de prise de vue"],
  visibilite: ["#epreuve-titre", "Ouvrir le carnet de recherche"],
  intendance: ["#epreuve-titre", "Lire la feuille de route"],
};

// « Quatre matières » (4 déc. 2026) : chaque offre arrive dans sa propre matière, prise dans la charte. `dark` marque
// les deux couvertures sombres (Encre pour Digital, Nuit & Laiton pour Lancements) : l’en-tête y lit la nuit, puis
// retrouve le jour dès « Ce que nous faisons ». Les styles sont dans editions.css.
// No cover carries a number (6 Dec. 2026: they read like the Trello cards' numbering). The four savoir-faire pages keep their edition but
// read « En appui » instead of 05–08: they explain a part of a project, not a fifth to eighth atelier (audit A3).
const atelierEditions: Partial<Record<string, { key: string; appui?: boolean; title: string; dark?: boolean }>> = {
  salons: { key: "stand", title: "Plan d’implantation" },
  digital: { key: "digital", title: "Laboratoire d’écrans", dark: true },
  lieux: { key: "lieux", title: "Le passage du seuil" },
  lancements: { key: "launch", title: "Avant le top départ", dark: true },
  identite: { key: "print", appui: true, title: "Papier, signe, relief" },
  contenu: { key: "film", appui: true, title: "Deux côtés du cadre" },
  visibilite: { key: "search", appui: true, title: "Carnet de recherche" },
  intendance: { key: "score", appui: true, title: "Feuille de route" },
};

function EditionIndex({ edition }: { edition?: { appui?: boolean; title: string } }) {
  return edition ? <p className="ws-edition-index" aria-hidden="true">{edition.appui && <b>En appui</b>}<span className="t-caption">{edition.title}</span></p> : null;
}

function pointsOnEntry(frame: HTMLElement, img: HTMLImageElement) {
  let reveal: PointsReveal | null = null, done = false, live = true;
  const entry = pointsEntry();
  const out = () => { const r = frame.getBoundingClientRect(); return r.top >= window.innerHeight || r.bottom <= 0; };
  const arm = () => { if (live && !done && !reveal && out()) reveal = armPoints(frame, img, { ground: "jour", duration: entry.duration, onDone: () => { done = true; } }); };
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
      else if (e.intersectionRatio >= entry.share) done = true;
    }
  }, { threshold: [entry.share] });
  near.observe(frame); seen.observe(frame);
  return () => { live = false; near.disconnect(); seen.disconnect(); img.removeEventListener("load", decoded); reveal?.cancel(); };
}

const PAPER = { "--d-fond": "var(--paper)" } as CSSProperties;
const LACQUER = { "--d-fond": "var(--maison)" } as CSSProperties;

function Picture({ v, priority, souffle }: { v: WindowView; priority?: boolean; souffle?: boolean }) {
  if (v.ambiance) return <picture className="ws-ambiance">
    <img src={v.webp} srcSet={v.webpM + " 768w, " + v.webp + " 1536w"} sizes="(max-width: 767px) 94vw, 52vw"
      width={v.width} height={v.height} alt={v.alt} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} />
  </picture>;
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
 * picture of the frame stays the one the route’s flight lands on. `veil` is the cover’s entrance (ambiances).
 */
function Window({ views, shared, priority, className, trait, veil, stage }: { views: WindowView[]; shared?: string; priority?: boolean; className?: string; trait?: ReactNode; veil?: ReactNode; stage?: ReactNode }) {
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
      {/* the cover’s entrance, in the atelier’s own gesture (ambiances/entrees.ts); hidden otherwise */}
      {veil}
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
  const edition = atelierEditions[slug];
  const nextEdition = atelierEditions[next.slug];
  const nextHref = path("/ateliers/" + next.slug + "/");
  const brief = path("/projet/?atelier=" + slug);
  const guide = contexteMetier(slug)?.guide;
  const [proofHref, proofLabel] = proofLinks[slug] ?? (guide ? [path(guide.route), guide.name] : ["#atelier-etapes", "Voir les étapes"]);
  const perStep = windowViews(slug, item.steps.length);
  const unique = perStep.filter((v, i) => perStep.findIndex(w => w.webp === v.webp) === i);
  const viewOf = perStep.map(v => unique.findIndex(w => w.webp === v.webp));
  const nextViews = windowViews(next.slug, 1);
  const d = details(slug);
  const Trait = DESSINS_ATELIERS[slug];
  const traitCap = traitCaption(slug);
  const crumbs = (name: string) => [{ label: "Accueil", href: path("/") }, { label: "Les ateliers", href: path("/ateliers/") }, { label: name }];
  // « Quatre ambiances » (app/ateliers/ambiances): the atelier’s own gestures, from its métier
  const ambiance = ambianceOf(slug);
  // Digital (brief, 1 déc. 2026): the cover’s action is « un premier regard » on the visitor’s site, and the window
  // shows the prototypes themselves (DigitalWindow)
  const regard = slug === "digital";
  const badges = item.band?.badges ?? [];
  // « Le fil » (the developer, 10 déc. 2026: « un guidage UX ultra clair »): the Digital page’s chapters in their
  // order, each with what it holds (counts from the data, so they stay true). The FAQ stays beside the window
  // (§9.10 #17: never a text chapter without its image); the fil reaches it from anywhere.
  const fil: Chapter[] = !regard ? [] : [
    { id: "atelier-faire", label: "Ce qu’on fait", note: "L’atelier en quelques lignes" },
    { id: "atelier-etapes", label: "Comment ça se passe", note: `Les ${item.steps.length} étapes de l’atelier` },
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
    // « La trame » (Digital, ambiances/trame.ts): the cover’s ink is a screen; it switches on with the arrival (from the
    // caret of the title), else it is simply there (after the door, in reduced motion)
    const trameEl = q(".ws-trame"), coverEl = q(".ws-cover");
    const trame = trameEl instanceof HTMLCanvasElement && coverEl ? installTrame(trameEl, coverEl, { reduce }) : null;
    if (trame) cleanups.push(() => trame.destroy());
    if (trame && (reduce || doorLanding)) trame.still();
    if (!reduce && !doorLanding) {
      const mobile = window.matchMedia(MQ.mobile).matches;
      const soft = qa(".ws-cover [data-entree='soft']");
      const title = q(".ws-cover__title");
      const lead = qa(".ws-cover [data-entree='lead'], .ws-aside .ws-window__cap");
      const settle = q(".ws-aside .ws-window__settle");
      const flown = html.getAttribute("data-route") === "shared";
      let tl: gsap.core.Timeline | null = null, safety = 0, played = false, cancelled = false;
      let undoEntree = () => {};
      const go = () => { if (played || cancelled) return; played = true; window.clearTimeout(safety); tl?.play(0); };
      const start = () => {
        if (cancelled) return;
        const covered = html.hasAttribute("data-curtain") || html.hasAttribute("data-vt");
        tl = gsap.timeline({ paused: true });
        if (settle && !flown) tl.fromTo(settle, { scale: 1.04 }, { scale: 1, duration: 1.2, ease: EASE.out, clearProps: "transform" }, 0);
        if (soft.length) tl.fromTo(soft, { y: 6, opacity: covered ? 0 : .82 }, { y: 0, opacity: 1, duration: .55, ease: EASE.out, stagger: .045, clearProps: "transform,opacity" }, 0);
        if (title && covered) {
          const split = splitText(title);
          const delays = lineDelays(split, mobile ? 0.055 : 0.065);
          // Leave space for Newsreader’s accents to clear the line mask.
          tl.fromTo(split.inners, { yPercent: 150 }, { yPercent: 0, duration: mobile ? .72 : .85, ease: EASE.out, stagger: (i: number) => delays(i) }, .05);
        } else if (title) {
          // A direct visit has no curtain to hide behind: keep the offer
          // readable from first paint, even if scripts or fonts arrive late.
          tl.fromTo(title, { y: 5 }, { y: 0, duration: .58, ease: EASE.out, clearProps: "transform" }, 0);
        }
        if (lead.length) tl.fromTo(lead, { y: 6, opacity: covered ? 0 : .88 }, { y: 0, opacity: 1, duration: .55, ease: EASE.out, stagger: .06, clearProps: "transform,opacity" }, covered ? .22 : .03);
        // Digital: the « premier regard » follows the headline, then the claims (their paper with them, never empty);
        // like the lead, readable from the first paint on a direct visit
        const more = qa(".ws-cover .ws-regard, .ws-cover .ws-badges");
        if (more.length) tl.fromTo(more, { y: 6, opacity: covered ? 0 : .88 }, { y: 0, opacity: 1, duration: .55, ease: EASE.out, stagger: .06, clearProps: "transform,opacity" }, covered ? .32 : .06);
        // the atelier’s own entrance: its window and its rules (panels, render, door, follow spot), only while
        // nothing has been seen as is yet (under a route cover, or within a hard load’s html[data-arrive])
        undoEntree = entree(ambiance, tl, { scope, flown, mobile, covered, early: covered || html.hasAttribute("data-arrive") });
        if (trame) tl.call(() => trame.boot(), [], covered ? .16 : .06);
        tl.progress(0);
        if (covered) { window.addEventListener("mm:curtain-lift", go, { once: true }); safety = window.setTimeout(go, 2600); }
        else safety = window.setTimeout(go, 40);
      };
      const fonts = document.fonts;
      if (!fonts || fonts.status === "loaded") start();
      else Promise.race([fonts.ready, new Promise(r => setTimeout(r, 700))]).then(start);
      cleanups.push(() => { cancelled = true; window.clearTimeout(safety); window.removeEventListener("mm:curtain-lift", go); tl?.progress(1).kill(); undoEntree(); });
    }

    /* ── The atelier’s beats (ambiances/install.ts): titles, rows, the quote, the story, the seams that fire ── */
    cleanups.push(installAmbiance(scope, ambiance, reduce));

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
        // the rail also carries the progress (--p): Digital rides a data packet on the head of the line
        const rail = fill.parentElement;
        const st = ScrollTrigger.create({ trigger: list, start: "top 55%", end: "bottom 55%", invalidateOnRefresh: true,
          onUpdate: s => {
            fill.style.transform = `scaleY(${s.progress.toFixed(4)})`;
            rail?.style.setProperty("--p", s.progress.toFixed(4));
            rail?.style.setProperty("--p-on", s.progress > 0 && s.progress < 1 ? "1" : "0");
          } });
        cleanups.push(() => { st.kill(); fill.style.removeProperty("transform"); rail?.style.removeProperty("--p"); rail?.style.removeProperty("--p-on"); });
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
      // a wipe’s leading edge keeps the system’s small radius (6 Dec. 2026: no square corner, even mid-wipe)
      const rs = parseFloat(getComputedStyle(win).getPropertyValue("--r-s")) || 16;
      const feet = `round 0px 0px ${rs}px ${rs}px`, heads = `round ${rs}px ${rs}px 0px 0px`;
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
          const edge = dir === "down" ? feet : heads;
          const hidden = dir === "down" ? `inset(0% 0% 100% 0% ${edge})` : `inset(100% 0% 0% 0% ${edge})`;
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
              .fromTo(inc, { clipPath: hidden }, { clipPath: `inset(0% 0% 0% 0% ${edge})`, duration: dir === "up" ? 0.8 : 0.7, ease: EASE.out }, 0)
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
        // « L’adresse en direct » (12 déc. 2026): at rest, the browser’s bar shows the address typed for a premier
        // regard as it is typed (no fade per key), the house’s red caret after it while the field has the focus
        const field = scope.querySelector<HTMLInputElement>(".ws-cover .ws-regard__field");
        const typedAddress = () => {
          const v = (field?.value ?? "").trim().replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/+$/, "");
          return v.length > 28 ? v.slice(0, 27) + "…" : v;
        };
        const restLabel = () => typedAddress() || WINDOW_REST.label;
        const onTyped = () => {
          if (!label || at >= 0) return;
          const text = restLabel();
          const typed = text !== WINDOW_REST.label;
          label.toggleAttribute("data-typed", typed && document.activeElement === field);
          if (!typed) { labelTo(text); return; }
          gsap.killTweensOf(label); gsap.set(label, { clearProps: "opacity" });
          label.textContent = labelWanted = text;
        };
        const onBlur = () => label?.removeAttribute("data-typed");
        field?.addEventListener("input", onTyped);
        field?.addEventListener("focus", onTyped);
        field?.addEventListener("blur", onBlur);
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
          label?.removeAttribute("data-typed");
          labelTo(k < 0 ? restLabel() : s.label);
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
        // « La vue éclatée » (vue-eclatee.ts): the window is a camera on the designer’s desk, one shot per step (the
        // scroll carries it from one to the next), a little lean towards a fine pointer. It comes alive once its
        // pages are decoded, after the cover’s entrance when there is one (≈ 1.4 s: the wire, then the render).
        const vue = installVueEclatee(stage, {
          anchors: () => reads.map(st => st.start),
          delay: html.hasAttribute("data-arrive") || html.hasAttribute("data-curtain") || html.hasAttribute("data-vt") ? 1.45 : 0,
        });
        local.push(() => {
          vue.destroy();
          field?.removeEventListener("input", onTyped);
          field?.removeEventListener("focus", onTyped);
          field?.removeEventListener("blur", onBlur);
          label?.removeAttribute("data-typed");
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

      // « Le trait de l’atelier »: the reading is the number of beats (the steps, then the chapter « Questions
      // fréquentes » where there is one) whose top has crossed the reading line (55 %), minus one. Each beat sets
      // where the drawing stands; the last beat of the room always finishes it: the questions’ chapter, else the last
      // step. (The chapter, not its two short rows: they reach the line only as the window starts to leave.) The pen
      // travels there at an even pace (each stroke keeps its own mm-out inside the drawing’s timeline): 1.4 s after
      // a .2 s breath, so the step completes once the visitor has stopped (§9.11, R4); .64 s going back (leaving
      // ≈ 1.4 × faster). Never through React state. (Digital has no drawing in its window: no layer, nothing runs.)
      if (layer && svg) {
        const stands = slug === "salons";
        const rows = qa(".ws-pair--faq");
        const n = steps.length, R = rows.length;
        // the drawing from step 02 (Stands de salon: with the questions’ chapter; a one-step page: at once)
        const shows = (k: number) => (stands && R ? k >= n : k >= Math.min(1, n - 1));
        const target = (k: number) => {
          if (k >= n) return 1;
          const top = R ? 0.8 : 1;   // without questions, the last step finishes the drawing
          return n > 1 ? (top * k) / (n - 1) : top;
        };
        const proxy = { p: 0 };
        let wipe: gsap.core.Tween | null = null, draw: gsap.core.Tween | null = null;
        const drawTo = (p: number) => {
          const back = p < proxy.p;
          draw = gsap.to(proxy, { p, duration: back ? 0.64 : 1.4, delay: back ? 0 : 0.2, ease: back ? EASE.out : "none", overwrite: true,
            onUpdate: () => trait.current?.progression(proxy.p) });
        };
        const hideNow = () => { layer.removeAttribute("data-on"); win.removeAttribute("data-trait"); layer.style.removeProperty("clip-path"); proxy.p = 0; trait.current?.progression(0); };
        const reveal = (on: boolean, at: number, instant: boolean) => {
          if (on !== traitOn) {
            traitOn = on;
            wipe?.kill(); wipe = null;
            if (on) {
              settleViews();   // one clip-path layer at a time
              layer.setAttribute("data-on", "");
              win.setAttribute("data-trait", "");   // (Lieux: the arch becomes a straight sheet; no :has(), which re-styles the whole page)
              capTo(traitCap);
              if (instant) layer.style.removeProperty("clip-path");
              // the wipe of a drawing (from the top, .7 s), as the stand’s plan arrives in its steps
              else wipe = gsap.fromTo(layer, { clipPath: `inset(0% 0% 100% 0% ${feet})` }, { clipPath: `inset(0% 0% 0% 0% ${feet})`, duration: 0.7, ease: EASE.out, clearProps: "clipPath" });
            } else {
              draw?.kill();
              capTo(views.length > 1 ? perStep[shownStep].caption : perStep[0].caption);
              // the mirror, faster (leaving ≈ 1.4 × arriving): the paper rolls back up and the photograph is there
              wipe = gsap.fromTo(layer, { clipPath: `inset(0% 0% 0% 0% ${feet})` }, { clipPath: `inset(0% 0% 100% 0% ${feet})`, duration: 0.5, ease: EASE.out, onComplete: hideNow });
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

    return () => cleanups.forEach(c => c());
  }, [slug]);

  /* Phones: the pictures that the window shows beside the steps on larger screens, in the flow. */
  const mobileView = (i: number) => {
    if (slug === "salons") {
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

  // « Par exemple » : beside the cover on desktop, after the window on phones (one of the two is displayed)
  const usages = (className: string, entree?: boolean) => item.usages.length > 0 && <div className={className} data-entree={entree ? "more" : undefined}>
    <p className="t-caption ws-usages__k">Par exemple</p>
    <ul className="ws-usages__list" role="list">
      {item.usages.map((usage, k) => <li key={usage} className="t-ui" style={{ ["--i" as string]: k }}>{usage}</li>)}
    </ul>
  </div>;

  const overview = (className: string, entree?: boolean) =>
  <nav className={className + " gaufrage-papier"} aria-label="Repères de l’atelier" data-entree={entree ? "more" : undefined}>
    <a href="#atelier-etapes" className="ws-overview__cell">
      <span className="t-caption ws-overview__k">Étapes</span>
      <strong className="t-ui ws-overview__v">{String(item.steps.length).padStart(2, "0")}</strong>
    </a>
    {item.faq.length > 0 && <a href="#atelier-faq" className="ws-overview__cell">
      <span className="t-caption ws-overview__k">Questions</span>
      <strong className="t-ui ws-overview__v">{String(item.faq.length).padStart(2, "0")}</strong>
    </a>}
  </nav>;

  return <main ref={root} id="contenu" className="ws" tabIndex={-1} data-atelier={slug} data-ambiance={ambiance}>
    {/* 0 · The fil: the chapters at hand (first in the keyboard’s order, shown when focused) */}
    {fil.length > 0 && <Fil chapters={fil} />}
    {/* 1–4 · The room: the window stays beside the cover, the lit paragraph, the steps and the questions. */}
    <div className="ws-room" data-hour="jour" data-room={edition?.key}>
      <div className="ws-grid" data-workshop-edition={edition?.key}>
        <Grille ambiance={ambiance} />
        <header className="ws-cover ws-frame__copy" data-hour={edition?.dark ? "nuit" : undefined}>
          {/* Digital: « la trame », the screen of points under the cover’s text (ambiances/trame.ts) */}
          {ambiance === "digital" && <canvas className="ws-trame" aria-hidden="true" />}
          <div data-entree="soft"><Crumbs items={crumbs(item.name)} className="ws-crumbs" /></div>
          <div className="ws-cover__text">
            {edition && <div data-entree="soft"><EditionIndex edition={edition}/></div>}
            <p className="t-caption ws-family" data-entree="soft">{item.family}</p>
            <h1 className="t-statement ws-cover__title" id="atelier-titre" data-shared-title={shared}>{item.h1}{ambiance === "digital" && <span className="ws-caret" aria-hidden="true" />}</h1>
            <p className="t-lead ws-cover__headline" data-entree="lead">{item.headline}</p>
            {/* Digital: « un premier regard » (the visitor’s site joins the brief, which opens), in place of the pill */}
            {regard
              ? <div className="ws-cover__actions ws-cover__actions--regard" data-entree="more"><Regard slug={slug} action="Demander un premier regard" /></div>
              : <div className="ws-cover__actions" data-entree="more">
                <Pill variant="red" icon="fleche" sceau href={brief} magnetic data-brief-open="" data-brief-atelier={slug} aria-haspopup="dialog">
                  {item.action}
                </Pill>
                <a className="t-ui link ws-cover__jump" href={proofHref}>{proofLabel}</a>
              </div>}
            {/* What a client can expect, seen at once (retours du 10 déc. 2026: « des badges… vus directement dans la
                héros »): a few claims of the reassurance band, right under the action and in place of the counts; the
                band follows the prototypes. */}
            {badges.length > 0 && <ul className="ws-badges gaufrage-papier" role="list" aria-label={item.band!.title.replace(/[.\s]+$/, "")} data-entree="more">
              {badges.map(b => <li key={b} className="ws-badge">
                <span className="ws-badge__tick" aria-hidden="true"><UiIcon name="valider" size={12} /></span>
                <span className="t-ui ws-badge__label">{b}</span>
              </li>)}
            </ul>}
            {/* « Par exemple » : trois situations d’usage pour se reconnaître, marquées du signe de l’atelier (une cote,
                un curseur, un seuil, un top de régie : app/interieur.css). Des cas de figure, jamais des réalisations. */}
            {usages("ws-usages", true)}
            {badges.length === 0 && overview("ws-overview", true)}
          </div>
        </header>

        <div className="ws-aside">
          <div className="ws-sticky">
            {/* Digital: the window is the prototypes themselves, one per step (its drawing stays in the red room) */}
            <Window views={unique} shared={shared} priority veil={<Veil ambiance={ambiance} wire={regard ? <DigitalWire /> : undefined} />}
              stage={regard ? <DigitalWindow /> : undefined}
              trait={!regard && Trait && <Trait size="100%" tone="red-accent" progress={0} pilote={trait} style={PAPER} />} />
          </div>
        </div>

        <section className="ws-faire" aria-labelledby="atelier-faire" data-hour={edition?.dark ? "jour" : undefined}>
          <Seam ambiance={ambiance} index={0} />
          <h2 className="t-index ws-h2" id="atelier-faire">Ce qu’on fait</h2>
          <p className="t-lead ws-faire__text">{item.intro}</p>
          {/* La citation de la page, mot pour mot (Trello), signée par la Maison, mise en valeur : retrait, serif italique. */}
          {item.citation && <figure className="ws-citation">
            <blockquote className="ws-citation__texte"><p>«&#8239;{item.citation.texte}&#8239;»</p></blockquote>
            <figcaption className="t-caption ws-citation__auteur">{item.citation.auteur}</figcaption>
          </figure>}
          {/* phones: the situations follow the window, so the photograph keeps the first screen (Digital keeps its
              claims in the cover, in place of the counts) */}
          {edition && badges.length === 0 && overview("ws-overview ws-overview--suite")}
          {usages("ws-usages ws-usages--suite")}
          {/* Digital: the way down to « En détail », the expertises one by one */}
          {item.tags.length > 0 && <p className="ws-faire__more">
            <TextLink kind="go" href="#expertises">{`Nos ${item.tags.length} expertises, en détail`}</TextLink>
          </p>}
        </section>

        <section className="ws-steps" aria-labelledby="atelier-etapes">
          <Seam ambiance={ambiance} index={1} />
          <h2 className="t-index ws-h2" id="atelier-etapes">Comment ça se passe</h2>
          <WorkshopChapters steps={item.steps} after={mobileView} />
          {/* « Sur le terrain » (data.ts, recit) : une histoire vraie sous le déroulé, comme une note de chantier.
              Ni photo, ni citation, ni nom de client ; attribuée comme le dossier l’attribue. */}
          {item.recit && <aside className="ws-recit" aria-labelledby="atelier-recit">
            <h2 className="t-index ws-recit__k" id="atelier-recit">Sur le terrain<span className="ws-recit__lieu">&nbsp;· {item.recit.lieu}</span></h2>
            <p className="ws-recit__titre">{item.recit.titre}</p>
            <Vignette ambiance={ambiance} />
            <p className="t-body ws-recit__texte">{item.recit.texte}</p>
            {item.recit.lecon && <p className="t-body ws-recit__lecon">{item.recit.lecon}</p>}
            {item.recit.credit && <p className="t-caption ws-recit__credit">{item.recit.credit}</p>}
          </aside>}
          {item.references && <p className="t-caption ws-references">{item.references}</p>}
        </section>

        {item.faq.length > 0 && <section className="ws-pair ws-pair--faq" aria-labelledby="atelier-faq">
          <Seam ambiance={ambiance} index={2} />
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
      {/* « Le passage »: the atelier’s seam, large, between the room and its study (a cut, a ruler, a threshold) */}
      <Passage ambiance={ambiance} index={2 + (item.faq.length > 0 ? 1 : 0)} />
    </div>

    {/* « En détail » (Anne-Laure, 9–10 Dec 2026): the services explained one by one, in the page’s night room. */}
    {item.tags.length > 0 && <Expertises items={item.tags} />}

    {/* The digital atelier: after the drawing, the live prototypes are its matter (§9.14). */}
    <Epreuve slug={slug}>{slug === "digital" ? <div className="ws-grid ws-prototypes ws-lab">
      <p className="ws-lab__index t-caption"><span aria-hidden="true">⌑</span> Laboratoire d’écrans <span>Trois prototypes de la Maison</span></p>
      <DigitalShowcase />
    </div> : undefined}</Epreuve>

    {/* What the atelier promises and what it works with (Anne-Laure, 9 Dec 2026): two marquees, then the red room. */}
    {item.band && <Reassurances band={item.band} partners={partnerBadges} />}

    {/* 5 · The one action, in the atelier’s red room (§9.17). */}
    <section className="ws-action" aria-labelledby="atelier-action" data-hour={item.laque ? "laque" : "jour"}>
      <div className={"ws-action__room" + (item.laque ? " lacquer on-red sq" : "")}>
        {item.laque && <span className="ws-action__sheen" aria-hidden="true"><b><i /></b></span>}
        <div className="ws-grid ws-action__grid">
          <p className="t-statement ws-action__lead" id="atelier-action">{item.cta}</p>
          <div className="ws-action__pill" data-reveal="rise">
            <Pill variant={item.laque ? "on-red" : "red"} icon="fleche" sceau href={brief} magnetic data-brief-open="" data-brief-atelier={slug} aria-haspopup="dialog">
              {item.action}
            </Pill>
          </div>
          {guide && <p className="ws-ateliers-guide"><TextLink kind="go" href={path(guide.route)}>{guide.name}</TextLink></p>}
          {item.related.length > 0 && <nav className="ws-related" aria-labelledby="atelier-lies" data-reveal="rise">
            <p className="t-caption ws-related__label" id="atelier-lies">Pour prolonger le projet</p>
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
    <nav className="ws-door" data-hour={nextEdition?.dark ? "nuit" : "jour"} data-door-edition={nextEdition?.key} aria-label="Atelier suivant" data-door={nextHref} data-next={next.slug}>
      <div className="ws-door__track">
        <div className="ws-door__stage ws-grid" data-workshop-edition={nextEdition?.key}>
          <div className="ws-frame__copy ws-door__copy">
            <div className="ws-door__top">
              <p className="t-caption ws-door__label">Atelier suivant</p>
              {/* the next page’s crumbs, as a picture of them (the links live on that page) */}
              <div className="salle-crumbs t-caption ws-crumbs ws-door__crumbs" aria-hidden="true">
                <ol role="list">{crumbs(next.name).map(c => <li key={c.label}>{c.href ? <span className="salle-crumbs__link">{c.label}</span> : <span aria-current="page">{c.label}</span>}</li>)}</ol>
              </div>
            </div>
            <div className="ws-cover__text">
              <EditionIndex edition={nextEdition}/>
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
