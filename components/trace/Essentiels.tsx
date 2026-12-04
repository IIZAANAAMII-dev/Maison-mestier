"use client";

import { useRef } from "react";
import { TextLink } from "../global/ui";
import { atelierPath, path } from "../../lib/maison";
import { atelierFamilies, atelierPlate } from "../../lib/pavillon";
import { useMotion } from "../../lib/motion";
import { homePlanY, homeReelMedia, subscribeHomeReel, usesHomeReel, type HomeReelFrame } from "../../lib/motion/homeReel";
import { PLAN_STOPS, PLAN_TURNS, clampPlan, planCursor, planCorner, planFrame, planReveals, planSheets, printPose, printPresence, ramp, rememberRelayEnds, type PlanRect } from "./monde/plan-cadrage";
import "./essentiels.css";

/** The carousel's last card: its photograph is the first print of the chapter, as in the world (galerie.ts, tile N − 1). */
const PLAN_SOURCE = atelierFamilies.flatMap(f => f.slugs).at(-1)!;

const notes = [
  { photo: "visibilite", title: "Partir de l’intention",
    detail: "Que cherche la personne qui vous découvre ? On le note avant de dessiner le premier écran ou l’entrée du stand : ce qu’elle doit voir, puis le chemin qu’elle peut suivre.",
    offers: [{ name: "Salons", slug: "stands-salons" }, { name: "Digital", slug: "digital" }] },
  { photo: "digital", title: "Montrer le produit",
    detail: "Sur le stand, on choisit le détail qui se lit de loin. Sur le site, on le montre de près, avec les vues et les informations utiles pour choisir.",
    offers: [{ name: "Digital", slug: "digital" }] },
  { photo: "evenement", title: "Préparer l’ouverture",
    detail: "Qui accueille les invités ? Qui lance la présentation ? La feuille de régie donne à chacun son horaire, son emplacement et son rôle.",
    offers: [{ name: "Lancements", slug: "evenement" }] },
];

// The frame keeps still on screen while the two rooms change around it: a
// straight run with soft ends, landed before the studies' own reading stop.
function travel(studyEntry: number) {
  const t = clampPlan((studyEntry - .05) / .87), e = .18;
  if (t < e) return t * t / (2 * e * (1 - e));
  if (t > 1 - e) return 1 - (1 - t) * (1 - t) / (2 * e * (1 - e));
  return (t - e / 2) / (1 - e);
}

// The last orbit print leads a vertical column of photographs. A fixed
// reading area changes only as another print takes its turn in the foreground.
export default function Essentiels() {
  const root = useRef<HTMLElement>(null);
  useMotion(root, ({ mm, scope }) => {
    const stage = scope.closest<HTMLElement>(".home-reel-stage");
    if (!stage) return;
    const gallery = stage.querySelector<HTMLElement>("#ateliers");
    const etudes = document.querySelector<HTMLElement>("#etudes");
    const relais = etudes?.querySelector<HTMLElement>(".etudes-relais") ?? null;
    const relaisImg = relais?.querySelector<HTMLImageElement>("img") ?? null;
    const target = etudes?.querySelector<HTMLElement>("[data-relais-cible], .etude-card--portique .media") ?? null;
    // The room's running title and its line sit just above the first frame. The photograph in flight comes down onto
    // that frame while the room rises under it (z 400 over the stage): each line steps aside while the print crosses
    // it and is back, whole, as the print settles, never a subtitle sliding under the photograph's top edge.
    const headTitle = etudes?.querySelector<HTMLElement>(".th-head__title") ?? null;
    const headLine = etudes?.querySelector<HTMLElement>(".th-head__line") ?? null;
    const clearOf = (el: HTMLElement | null, x: number, y: number, w: number, h: number) => {
      if (!el) return 1;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1 || x >= r.right || x + w <= r.left) return 1;
      return clampPlan((Math.max(y - r.bottom, r.top - (y + h)) - 2) / 14);
    };
    const entries = Array.from(scope.querySelectorAll<HTMLElement>(".ne-step"));
    const photos = Array.from(scope.querySelectorAll<HTMLImageElement>(".ne-flat-photo"));
    mm.add(homeReelMedia, () => {
      if (!usesHomeReel(scope)) return;
      let last: HomeReelFrame | null = null;
      let current = -1, relayed = false, missedRelay = false;
      let width = stage.clientWidth, height = stage.clientHeight;
      const marks = new Map<string, string>();
      const set = (name: string, value: number) => {
        const next = value.toFixed(4);
        if (marks.get(name) === next) return;
        marks.set(name, next);
        scope.style.setProperty(name, next);
      };
      let headMarks = "", nightMark = "";
      const headClear = (title: number | null, line: number | null) => {
        if (!etudes) return;
        const next = title === null || line === null ? "" : title.toFixed(3) + " " + line.toFixed(3);
        if (next === headMarks) return;
        headMarks = next;
        if (!next) { etudes.style.removeProperty("--etudes-titre"); etudes.style.removeProperty("--etudes-ligne"); return; }
        etudes.style.setProperty("--etudes-titre", title!.toFixed(3));
        etudes.style.setProperty("--etudes-ligne", line!.toFixed(3));
      };
      // The plates' last card, measured while it is the carousel's subject (kept: it is where the first print leaves
      // from, with the card's own corners).
      let held: PlanRect | null = null, heldRadius = 0;
      function clear() {
        scope.removeAttribute("data-ne-flat");
        headClear(null, null);
        rememberRelayEnds(null);
        held = null;
        if (relayed) { relayed = false; etudes?.removeAttribute("data-relais"); }
        missedRelay = false;
        scope.removeAttribute("data-ne-cold");
      }
      function paint(frame: HomeReelFrame) {
        last = frame;
        if (frame.exit <= 0 || frame.phase === "after" || !width || !height) { clear(); return; }
        const { exit, plan, studyEntry, stageTop } = frame;
        const fallback = !scope.hasAttribute("data-plan-world");
        // Request the plate as soon as the carousel opens onto the folio. If
        // the visitor overtakes a cold load, never flash it in mid-flight.
        if (relaisImg?.loading === "lazy") relaisImg.loading = "eager";
        if (studyEntry === 0) missedRelay = false;
        else if (studyEntry > .18 && !(relaisImg?.naturalWidth)) missedRelay = true;
        const relayReady = !!relaisImg?.naturalWidth && !missedRelay;
        scope.toggleAttribute("data-ne-cold", !relayReady);
        const print = printPresence(studyEntry, relayReady);
        // Without the shared world, the flat rotonde hands over its own card.
        // Once the frame has settled its source no longer matters: no layout read.
        // The source is the carousel's real last card (Folio marks it data-plan-source), taken only while it is the
        // subject: a neighbour is turned away in perspective and its box is not the photograph's place.
        const folio = fallback && gallery?.dataset.gx === "folio";
        const lastCard = folio ? gallery!.querySelector<HTMLElement>(".gx-folio-slide[data-plan-source][data-subject] .gx-folio-media") : null;
        if (lastCard && (exit < .85 || !held)) {
          const r = lastCard.getBoundingClientRect();
          if (r.width > 4) {
            held = { x: r.left, y: r.top - stageTop, w: r.width, h: r.height };
            heldRadius = parseFloat(getComputedStyle(lastCard).borderTopLeftRadius) || 0;
          }
        }
        const source = folio && held ? held : undefined;
        const phone = width < 768;
        // the corners: the first print leaves the carousel with its card's own radius and takes the plan's as the
        // chapter composes (same ramp as planFrame), so no corner jumps at the handover
        const settle = ramp(.21, .83, exit);
        const corner = (w: number, h: number) => source && heldRadius
          ? heldRadius + (planCorner(w, h, phone) - heldRadius) * settle : planCorner(w, h, phone);
        // (with the world, the card is the one the world remembered on its last frame)
        const rect = planFrame(width, height, exit, source);
        const reveals = planReveals(plan);
        const index = plan < PLAN_TURNS[0] ? 0 : plan < PLAN_TURNS[1] ? 1 : 2;
        if (index !== current) {
          current = index;
          scope.dataset.neStep = String(index + 1);
          entries.forEach((el, i) => el.toggleAttribute("data-current", i === index));

        }
        const cursor = planCursor(plan, relayReady);
        const leave = 1 - ramp(.02, .44, studyEntry);
        const reading = ramp(.59, .85, exit) * leave;
        entries.forEach((entry, i) => {
          entry.style.opacity = (1 - ramp(.17, .50, Math.abs(cursor - i))).toFixed(3);
        });
        set("--ne-ground-in", ramp(.1, .61, exit));
        // « La chambre noire » (plates, 4 Dec): the chapter's night is not faded over the carousel (paper and lacquer
        // went grey under it). It is born behind the print, with the print's own corners, and grows to the screen's
        // edges; the paper and the red stay whole until it reaches them. A pure function of exit: reverse replays it.
        if (fallback) {
          const g = ramp(.1, .61, exit), k = 1 - g;
          const night = g >= .999 ? "none" : `inset(${(rect.y * k).toFixed(1)}px ${((width - rect.x - rect.w) * k).toFixed(1)}px ${((height - rect.y - rect.h) * k).toFixed(1)}px ${(rect.x * k).toFixed(1)}px round ${(corner(rect.w, rect.h) * k).toFixed(1)}px)`;
          if (night !== nightMark) { nightMark = night; scope.style.setProperty("--ne-nuit", night); }
        } else if (nightMark) { nightMark = ""; scope.style.removeProperty("--ne-nuit"); }
        set("--ne-compose", ramp(.25, .79, exit));
        set("--ne-letter-in", ramp(.16, .43, exit));
        set("--ne-read", reading);
        set("--ne-leave", leave);
        scope.toggleAttribute("data-ne-reading", reading > .75 && Math.abs(cursor - index) < .32);

        if (fallback) {
          const sheets = planSheets(plan, width, height, exit, source, relayReady);
          const ready = !!photos[0].naturalWidth;
          sheets.forEach((sheet, i) => {
            const img = photos[i], visible = sheet.alpha * print > .002 && !!img.naturalWidth;
            img.toggleAttribute("data-visible", visible);
            if (!visible) return;
            img.style.opacity = `calc(${(sheet.alpha * print).toFixed(3)} * var(--relais-hologramme, 1))`;
            img.style.zIndex = String(Math.round(12 * (1 - sheet.shade)) + (sheet.lift ? 14 : 0));
            img.style.width = sheet.w + "px"; img.style.height = sheet.h + "px";
            img.style.borderRadius = corner(sheet.w, sheet.h) + "px";
            img.style.transform = `translate3d(${sheet.x.toFixed(2)}px,${sheet.y.toFixed(2)}px,0) perspective(${Math.round(sheet.w * 1.25)}px) rotateX(${sheet.tilt.toFixed(4)}rad) rotate(${(-(sheet.turn ?? 0)).toFixed(4)}rad)`;
            img.style.filter = sheet.shade > .004 ? `grayscale(${sheet.shade.toFixed(3)}) brightness(${(1 - .54 * sheet.shade).toFixed(3)})` : "none";
          });
          scope.toggleAttribute("data-ne-flat", ready);
        } else scope.removeAttribute("data-ne-flat");

        // Portique enters beneath the live column before the boundary. After
        // reaching the lens, that very same photo lands in its real crop.
        const pickup = reveals[3] > 0;
        const relay = !!relais && !!etudes && relayReady && (pickup || studyEntry > 0) && studyEntry < .999;
        if (relay) {
          const host = etudes!.getBoundingClientRect();
          const next = printPose(rect, 3 - cursor, exit, phone);
          const from = { x: next.x, y: next.y + stageTop, w: next.w, h: next.h };
          let x = from.x, y = from.y, w = from.w, h = from.h, t = 0;
          const to = studyEntry > 0 ? target?.getBoundingClientRect() : undefined;
          if (to && to.width > 4) {
            t = travel(studyEntry);
            x += (to.left - x) * t; y += (to.top - y) * t; w += (to.width - w) * t; h += (to.height - h) * t;
          }
          // the hologram's matter rides between the two ends with its own delays (HologrammeRelais.tsx)
          rememberRelayEnds(to && to.width > 4 ? { from, to: { x: to.left, y: to.top, w: to.width, h: to.height }, t } : null);
          // (reads before the writes below) each line follows only its real clearance from the print, scaled by the
          // clearance it will have once the print is seated: whole exactly at the handover (no pop, whatever the gap
          // the layout leaves above the frame) and never back while the print still covers it (Opus, 4 Dec: the old
          // « seated » floor brought the title back at half strength through the photograph during the echo, r5).
          // A layout whose seated print would still touch the line keeps that floor.
          const seated = ramp(.86, 1, t);
          const seatedAt = to && to.width > 4 ? to : null;
          const lineAlpha = (el: HTMLElement | null) => {
            const now = clearOf(el, x, y, w, h);
            const end = seatedAt ? clearOf(el, seatedAt.left, seatedAt.top, seatedAt.width, seatedAt.height) : 1;
            return end >= 1 ? now : end > .02 ? Math.min(1, now / end) : Math.max(seated, now);
          };
          headClear(lineAlpha(headTitle), lineAlpha(headLine));
          const el = relais!;
          el.style.transform = `translate3d(${(x - host.left).toFixed(2)}px,${(y - host.top).toFixed(2)}px,0)`;
          el.style.width = w.toFixed(2) + "px"; el.style.height = h.toFixed(2) + "px";
          el.style.setProperty("--relais-t", t.toFixed(4));
          el.style.setProperty("--relais-rayon", planCorner(next.w, next.h, phone) + "px");
          el.style.opacity = (1 - (1 - ramp(0, .66, reveals[3])) * (1 - t)).toFixed(4);
          el.style.setProperty("--relais-edge", clampPlan((studyEntry - .68) / .32).toFixed(3));
        }
        else { headClear(null, null); rememberRelayEnds(null); }
        if (relay !== relayed) { relayed = relay; etudes?.toggleAttribute("data-relais", relay); }
      }
      const repaint = () => { if (last) paint(last); };
      const resize = () => { width = stage.clientWidth; height = stage.clientHeight; repaint(); };
      function focus(event: FocusEvent) {
        const a = (event.target as HTMLElement).closest("a");
        if (!a) return;
        const i = entries.indexOf(a.closest<HTMLElement>(".ne-step")!);
        if (i < 0 || (i === current && last && last.exit >= .81 && last.studyEntry < .02)) return;
        const y = homePlanY(PLAN_STOPS[i]);
        if (y !== null) window.scrollTo({ top: y, behavior: "instant" });
      }
      scope.dataset.neReel = "";
      const stop = subscribeHomeReel(paint);
      const size = new ResizeObserver(resize); size.observe(stage);
      const mode = new MutationObserver(repaint); mode.observe(scope, { attributes: true, attributeFilter: ["data-plan-world"] });
      photos.forEach(img => img.addEventListener("load", repaint));
      relaisImg?.addEventListener("load", repaint);
      scope.addEventListener("focusin", focus);
      return () => {
        stop(); size.disconnect(); mode.disconnect(); clear();
        relaisImg?.removeEventListener("load", repaint);
        photos.forEach(img => { img.removeEventListener("load", repaint); img.removeAttribute("data-visible"); });
        scope.removeEventListener("focusin", focus);
        delete scope.dataset.neReel; delete scope.dataset.neStep; delete scope.dataset.neReading;
        entries.forEach(el => { el.removeAttribute("data-current"); el.style.removeProperty("opacity"); });
        for (const name of ["ground-in", "compose", "letter-in", "read", "leave", "nuit"]) scope.style.removeProperty("--ne-" + name);
      };
    });
  }, []);
  return <section ref={root} id="essentiels" className="ne on-dark" data-section="essentiels"
    data-hour="nuit" data-chrome-ground="" data-ground="nuit" aria-labelledby="ne-title">
    <div className="reel-room">
      <div className="ne-stage-art" aria-hidden="true">
        <div className="ne-map"><svg className="ne-source" viewBox="0 0 703 489" focusable="false"/></div>
        {notes.map((note, i) => <img className="ne-flat-photo" key={note.photo} alt="" width="600" height="400"
          src={path(atelierPlate[i ? note.photo : PLAN_SOURCE].window.webp)} decoding="async" fetchPriority="low"/>)}
      </div>
      <div className="ne-spread">
        <header className="ne-letter">
          <p className="ne-kicker t-caption"><span aria-hidden="true">02</span> La méthode</p>
          <h2 id="ne-title" className="t-statement"><span className="ne-w ne-w--a">Nos</span>{" "}<span className="ne-w ne-w--b">essentiels<span className="ne-dot">.</span></span></h2>
        </header>
        <ol className="ne-notes" aria-labelledby="ne-title">
          {notes.map(({ photo, title, detail, offers }, i) => {
            const image = atelierPlate[photo].window;
            return <li key={photo} className="ne-step">
              <img className="ne-still" src={path(image.webp)} alt={image.alt} width={image.width} height={image.height} loading="lazy" decoding="async"/>
              <div className="ne-reading">
                <span className="ne-folio-no t-caption" aria-hidden="true">0{i+1} / 03</span>
                <h3>{title}</h3><p className="ne-detail">{detail}</p>
                <div className="ne-offers">{offers.map(({ name, slug }) =>
                  <TextLink key={slug} kind="go" href={atelierPath(slug)}>{name}</TextLink>)}
                  {i === 2 && <TextLink className="ne-methode" kind="go" href={path("/comment-nous-travaillons/")}>Notre méthode de travail</TextLink>}
                </div>
              </div>
            </li>;
          })}
        </ol>
      </div>
    </div>
  </section>;
}
