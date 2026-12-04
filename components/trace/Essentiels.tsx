"use client";

import { useRef } from "react";
import { TextLink } from "../global/ui";
import { atelierPath, path } from "../../lib/maison";
import { atelierPlate } from "../../lib/pavillon";
import { useMotion } from "../../lib/motion";
import { homePlanY, homeReelMedia, subscribeHomeReel, usesHomeReel, type HomeReelFrame } from "../../lib/motion/homeReel";
import { PLAN_STOPS, PLAN_TURNS, clampPlan, planFrame, planReveals, planSheets, printPresence, ramp, type PlanRect } from "./monde/plan-cadrage";
import "./essentiels.css";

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

/* « Nos essentiels » is one object: a frame of the contact sheet.
   The last photograph of the rotonde settles into it; the red hem of that
   card becomes the foot of the frame and its sides are drawn from it while the
   heading composes around it. A line of light then passes twice and develops
   the next print in place (plateaus of the plan progress hold each reading
   mark: nothing is locked). Its last pass develops the first study's own
   photograph, and that frame leaves for the exact place of the study's card. */
export default function Essentiels() {
  const root = useRef<HTMLElement>(null);
  useMotion(root, ({ mm, scope }) => {
    const stage = scope.closest<HTMLElement>(".home-reel-stage");
    if (!stage) return;
    const gallery = stage.querySelector<HTMLElement>("#ateliers");
    const etudes = document.querySelector<HTMLElement>("#etudes");
    const relais = etudes?.querySelector<HTMLElement>(".etudes-relais") ?? null;
    const relaisImg = relais?.querySelector<HTMLImageElement>("img") ?? null;
    const target = etudes?.querySelector<HTMLElement>(".etude-card--portique .media") ?? null;
    const entries = Array.from(scope.querySelectorAll<HTMLElement>(".ne-step"));
    const photos = Array.from(scope.querySelectorAll<HTMLImageElement>(".ne-flat-photo"));
    const sides = Array.from(scope.querySelectorAll<SVGPathElement>(".ne-frame"));
    const register = scope.querySelector<SVGPathElement>(".ne-print-register")!;
    const hem = scope.querySelector<SVGPathElement>(".ne-hem")!;
    const light = scope.querySelector<HTMLElement>(".ne-light")!;
    const legend = scope.querySelector<HTMLElement>(".ne-legend")!;
    const legendText = scope.querySelector<HTMLElement>(".ne-legend__text")!;
    mm.add(homeReelMedia, () => {
      if (!usesHomeReel(scope)) return;
      let last: HomeReelFrame | null = null;
      let current = -1, drawn = "", relayed = false, missedRelay = false;
      let width = stage.clientWidth, height = stage.clientHeight;
      const marks = new Map<string, string>();
      const set = (name: string, value: number) => {
        const next = value.toFixed(4);
        if (marks.get(name) === next) return;
        marks.set(name, next);
        scope.style.setProperty(name, next);
      };
      function clear() {
        scope.removeAttribute("data-ne-flat");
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
        let source: PlanRect | undefined;
        const lastCard = fallback && gallery?.dataset.gx === "folio"
          ? gallery.querySelector<HTMLElement>('.gx-folio-media[href$="/visibilite/"]') : null;
        if (lastCard && exit < .85) {
          const r = lastCard.getBoundingClientRect();
          source = { x: r.left, y: r.top - stageTop, w: r.width, h: r.height };
        }
        const rect = planFrame(width, height, exit, source);
        const reveals = planReveals(plan);
        const index = plan < PLAN_TURNS[0] ? 0 : plan < PLAN_TURNS[1] ? 1 : 2;
        if (index !== current) {
          current = index;
          scope.dataset.neStep = String(index + 1);
          scope.style.setProperty("--ne-progress", String(index + 1));
          entries.forEach((el, i) => el.toggleAttribute("data-current", i === index));
          legendText.textContent = atelierPlate[notes[index].photo].caption;
        }
        // A note leaves in the first half of a pass, the next one enters in
        // the second half: two notes are never read through each other.
        const half = (i: number) => reveals[i] <= 0 ? 0 : reveals[i] >= 1 ? 1 : ramp(.5, 1, reveals[i]);
        const gone = (i: number) => reveals[i] <= 0 ? 0 : reveals[i] >= 1 ? 1 : ramp(0, .5, reveals[i]);
        [1 - gone(1), half(1) * (1 - gone(2)), half(2)].forEach((value, i) => {
          entries[i].style.opacity = value.toFixed(3);
        });
        const leave = 1 - ramp(.02, .5, studyEntry);
        const reading = ramp(.70, .84, exit) * (1 - gone(3)) * leave;
        set("--ne-ground-in", ramp(.14, .43, exit));
        set("--ne-compose", ramp(.20, .80, exit));
        set("--ne-letter-in", ramp(.22, .44, exit));
        set("--ne-letter-rest", ramp(.60, .84, exit));
        set("--ne-read", reading);
        set("--ne-leave", leave);
        set("--ne-frame", ramp(.14, .62, exit));
        scope.toggleAttribute("data-ne-reading", reading > .75);

        if (fallback) {
          const sheets = planSheets(plan, width, height, exit, source);
          let ready = false;
          sheets.forEach((sheet, i) => {
            const img = photos[i], visible = sheet.alpha > 0 && !!img.naturalWidth && print > .002;
            img.toggleAttribute("data-visible", visible);
            if (i === 0) ready = !!img.naturalWidth;
            if (!visible) return;
            img.style.opacity = print.toFixed(3);
            img.style.width = sheet.w + "px"; img.style.height = sheet.h + "px";
            img.style.transform = `translate3d(${sheet.x}px,${sheet.y}px,0)`;
            img.style.clipPath = sheet.reveal < 1 ? `inset(0 0 ${((1 - sheet.reveal) * 100).toFixed(2)}% 0)` : "none";
            img.style.filter = sheet.shade > .004 ? `grayscale(${sheet.shade.toFixed(3)}) brightness(${(1 - .42 * sheet.shade).toFixed(3)})` : "none";
          });
          scope.toggleAttribute("data-ne-flat", ready);
        } else scope.removeAttribute("data-ne-flat");

        // The frame of the contact sheet. Its foot is the red hem of the
        // photograph; the sides leave that hem and close over the print.
        const gap = (width < 768 ? 7 : 9) * ramp(.30, .70, exit);
        const x0 = rect.x - gap, x1 = rect.x + rect.w + gap, y0 = rect.y - gap, y1 = rect.y + rect.h;
        const key = [x0, x1, y0, y1].map(n => n.toFixed(1)).join(" ");
        if (key !== drawn) {
          drawn = key;
          const middle = (x0 + x1) / 2;
          sides[0]?.setAttribute("d", `M${x0} ${y1}V${y0}H${middle}`);
          sides[1]?.setAttribute("d", `M${x1} ${y1}V${y0}H${middle}`);
          hem.setAttribute("d", `M${x0} ${y1}H${x1}`);
          // Crop marks, outside the four corners.
          register.setAttribute("d", [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => {
            const x = (u ? x1 : x0) + (u ? 7 : -7), y = (v ? y1 : y0) + (v ? 7 : -7);
            return `M${x + (u ? 10 : -10)} ${y}H${x}v${v ? 10 : -10}`;
          }).join(" "));
          legend.style.transform = `translate3d(${x0}px,${y1 + 14}px,0)`;
          legend.style.maxWidth = (x1 - x0) + "px";
        }
        // The frame goes with its print: its lines do not stay behind as an empty box.
        const lift = relayReady ? 1 - ramp(.03, .14, studyEntry) : print;
        set("--ne-lift", lift);
        hem.style.opacity = (ramp(.02, .14, exit) * lift).toFixed(3);
        register.style.opacity = (ramp(.62, .84, exit) * lift).toFixed(3);

        // The line of light of the pass in progress (the last one is drawn
        // on the study's photograph itself, see below).
        const pass = reveals[1] > 0 && reveals[1] < 1 ? reveals[1] : reveals[2] > 0 && reveals[2] < 1 ? reveals[2] : -1;
        if (pass >= 0) {
          light.style.transform = `translate3d(${rect.x}px,${rect.y + rect.h * pass}px,0)`;
          light.style.width = rect.w + "px";
          light.style.opacity = Math.min(1, 2.4 * Math.sin(Math.PI * pass)).toFixed(3);
        } else light.style.opacity = "0";

        // The relay. The study's own photograph is developed in the frame,
        // then travels with it to the exact box of its card: the picture
        // holds on screen while the carnet leaves and the night sheet rises.
        const relay = !!relais && !!etudes && relayReady && (reveals[3] > 0 || studyEntry > 0) && studyEntry < .999;
        if (relay) {
          const host = etudes!.getBoundingClientRect();
          let x = rect.x, y = rect.y + stageTop, w = rect.w, h = rect.h, t = 0;
          const to = studyEntry > 0 ? target?.getBoundingClientRect() : undefined;
          if (to && to.width > 4) {
            t = travel(studyEntry);
            x += (to.left - x) * t; y += (to.top - y) * t; w += (to.width - w) * t; h += (to.height - h) * t;
          }
          const el = relais!;
          el.style.transform = `translate3d(${(x - host.left).toFixed(2)}px,${(y - host.top).toFixed(2)}px,0)`;
          el.style.width = w.toFixed(2) + "px"; el.style.height = h.toFixed(2) + "px";
          el.style.setProperty("--relais-t", t.toFixed(4));
          el.style.setProperty("--relais-reveal", reveals[3].toFixed(4));
          el.style.setProperty("--relais-pass", Math.min(1, 2.4 * Math.sin(Math.PI * reveals[3])).toFixed(3));
          el.style.setProperty("--relais-edge", clampPlan((studyEntry - .68) / .32).toFixed(3));
        }
        if (relay !== relayed) { relayed = relay; etudes?.toggleAttribute("data-relais", relay); }
      }
      const repaint = () => { if (last) paint(last); };
      const resize = () => { width = stage.clientWidth; height = stage.clientHeight; drawn = ""; repaint(); };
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
        for (const name of ["ground-in", "compose", "letter-in", "letter-rest", "read", "leave", "lift", "frame", "progress"]) scope.style.removeProperty("--ne-" + name);
      };
    });
  }, []);
  return <section ref={root} id="essentiels" className="ne on-dark" data-section="essentiels"
    data-hour="nuit" data-chrome-ground="" data-ground="nuit" aria-labelledby="ne-title">
    <div className="reel-room">
      <div className="ne-archive" aria-hidden="true">
        <span className="ne-archive__rule" />
        <span className="ne-archive__stamp t-caption">Carnet d’atelier <span>03 gestes · 01 étude</span></span>
      </div>
      <div className="ne-stage-art" aria-hidden="true">
        <div className="ne-map"><svg className="ne-source" viewBox="0 0 703 489" focusable="false"/></div>
        {notes.map(note => <img className="ne-flat-photo" key={note.photo} alt="" width="600" height="400"
          src={path(atelierPlate[note.photo].window.webp)} decoding="async" fetchPriority="low"/>)}
        <svg className="ne-construction" focusable="false">
          <path className="ne-frame" pathLength={1}/><path className="ne-frame" pathLength={1}/>
          <path className="ne-print-register"/><path className="ne-hem"/>
        </svg>
        <i className="ne-light"/>
        <p className="ne-legend t-caption"><span className="ne-legend__no"/><span className="ne-legend__text"/></p>
      </div>
      <div className="ne-spread">
        <header className="ne-letter">
          <p className="ne-kicker t-caption"><span aria-hidden="true">02</span> Le carnet de la Maison</p>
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
