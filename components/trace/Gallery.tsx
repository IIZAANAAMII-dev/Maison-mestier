"use client";

import { useRef } from "react";
import { path } from "../../lib/maison";
import { EASE, MQ, ScrollTrigger, emit, flight, gsap, lerpRect, stageLight, useMotion } from "../../lib/motion";
import { homeReelMedia, readHomeReel, subscribeHomeReel, usesHomeReel } from "../../lib/motion/homeReel";
import { printFlight, type PrintFlight } from "./passages/empreinte";
import Theatre from "./theatre/Theatre";
import { TIRAGES } from "./theatre/tirages";
import "./gallery.css";

/*
 * « Études de création » on the home: « La salle » (theatre/Theatre.tsx), one photograph at a time in a real
 * perspective, instead of a card that opens and a grid of thumbnails.
 *   In    « Nos essentiels » flies Le portique's own photograph (.etudes-relais, Essentiels.tsx) from its film
 *         column into the first print's frame ([data-relais-cible]), at the zoom the frame shows it; the hairline
 *         edge of the plan lands on the frame's top edge (--etudes-edge), then the room holds.
 *   Room  Le portique → L’entracte → L’empreinte: each flown up and out while the next comes out of the dark.
 *   Out   L’empreinte flies into the boutique screen ([data-dock-target="ecran-produit"], Offre.tsx) while the ground
 *         mixes night → porcelain around [data-boundary="etudes-numerique"] (stageLight), under a daylight beam.
 * Reduced motion: the prints in flow, no relay, no flight; the ground switches at the boundary.
 */

const NNBSP = " ";
const HONEST = `Des études de création${NNBSP}: elles montrent une manière de faire, pas un projet livré.`;
const img = (name: string, ext: "webp" | "avif" = "webp") => path(`/images/v4/${name}.${ext}`);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const glide = (t: number) => (gsap.parseEase(EASE.glide) as (v: number) => number)(clamp01(t));
/** Distance between two rects (0 when they overlap). */
const gap = (a: DOMRect, b: DOMRect) => Math.max(0, a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);

export default function Gallery() {
  const root = useRef<HTMLElement>(null);

  useMotion(root, ({ mm, reduce, scope }) => {
    const boundary = scope.querySelector<HTMLElement>("[data-boundary='etudes-numerique']")!;
    const honest = scope.querySelector<HTMLElement>(".etudes-honest")!;
    const first = scope.querySelector<HTMLElement>("[data-relais-cible]");
    const last = scope.querySelector<HTMLElement>(".th-item:last-child .th-frame")!;
    const cleanups: (() => void)[] = [];

    /* ── T03: the ground mixes night → porcelain around the boundary; the header flips at the midpoint. The
       midpoint is lamp-lit stone, not a neutral grey (night is given porcelain's hue: warm greys only). ── */
    cleanups.push(stageLight(boundary, "oklch(from var(--night) l c 85)", "var(--porcelain)", { tone: ["light", "dark"], via: "oklch(0.61 0.02 74)" }));
    // The honest line is on-dark copy: it leaves with the night, and steps aside while the print flies past it.
    let lightE = 0, honestFly = 1;
    const honestState = () => {
      const night = reduce ? (lightE >= .5 ? 0 : 1) : 1 - clamp01((lightE - .04) / .11);
      const v = Math.min(honestFly, night);
      honest.style.opacity = v >= .999 ? "" : v.toFixed(3);
    };
    const light = (e: number) => {
      lightE = reduce ? (e >= .5 ? 1 : 0) : e;
      honestState();
      scope.setAttribute("data-ground", lightE >= .5 ? "jour" : "nuit");
    };
    const lightST = ScrollTrigger.create({
      trigger: boundary, start: "top 75%", end: "top 25%", invalidateOnRefresh: true,
      onUpdate: self => light(self.progress), onLeave: () => light(1), onLeaveBack: () => light(0),
      onRefresh: self => light(self.progress),
    });
    cleanups.push(() => { lightST.kill(); honest.style.removeProperty("opacity"); scope.setAttribute("data-ground", "nuit"); });
    if (reduce) return () => cleanups.forEach(c => c());

    /* ── « L’empreinte devient écran »: the last print of the room flies into the boutique screen; its surface
       turns print → screen on the way (passages/empreinte.ts; the plain flight without WebGL and on phones).
       A daylight from the window upper left comes up over the night before the ground turns. ───────────── */
    let fl: ReturnType<typeof flight> | PrintFlight | null = null;
    const jour = document.createElement("div");
    jour.className = "etudes-jour";
    jour.setAttribute("aria-hidden", "true");
    document.body.append(jour);
    cleanups.push(() => jour.remove());
    const smooth = (t: number) => { const v = clamp01(t); return v * v * (3 - 2 * v); };
    let jourA = -1;
    const jourAt = (p: number) => {
      const k = Math.round(smooth((p - .06) / .4) * (1 - smooth((p - .5) / .3)) * 1000) / 1000;
      if (k === jourA) return;
      jourA = k;
      jour.style.visibility = k > .002 ? "visible" : "hidden";
      jour.style.opacity = k.toFixed(3);
      jour.style.transform = `scale(${(.72 + .6 * smooth((p - .06) / .55)).toFixed(4)})`;
    };
    let started = false;
    let dock: HTMLElement | null = null;
    const target = () => Array.from(document.querySelectorAll<HTMLElement>('[data-dock-target="ecran-produit"]'))
      .find(el => { const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4; }) ?? null;
    const release = () => {
      fl?.kill(); fl = null; dock = null;
      if (started) emit("mm:dock", { target: "ecran-produit", phase: "land" });
      started = false;
      scope.removeAttribute("data-flying");
      scope.removeAttribute("data-vol-matiere");
    };
    const build = (t: HTMLElement) => {
      if (!last.querySelector("img")?.naturalWidth) return;
      dock = t;
      const rS = parseFloat(getComputedStyle(scope).getPropertyValue("--r-s")) || 16;
      const R = parseFloat(getComputedStyle(last).borderTopLeftRadius) || 24;
      const onLand = () => emit("mm:dock", { target: "ecran-produit", phase: "land" });
      const onLeave = () => emit("mm:dock", { target: "ecran-produit", phase: "leave" });
      const rect = () => t.getBoundingClientRect();
      // the decoded photograph on phones: a newly exposed WebGL canvas can paint transparent in WebKit
      fl = window.matchMedia(MQ.mobile).matches ? null : printFlight(last, rect, { ease: glide, radius: [R, rS], onLand, onLeave });
      if (fl) return;
      fl = flight(last, rect, { radius: [R, rS], onLand, onLeave });
      // The plain flight (phones, no WebGL) has no print → screen shader: HologrammeRelais lends it the survey's
      // points instead, the paper turning into the screen's pixels on the way. The layer was just appended.
      const layer = document.body.lastElementChild;
      if (layer instanceof HTMLElement && layer.classList.contains("mm-flight")) layer.dataset.vol = "empreinte";
      scope.setAttribute("data-vol-matiere", "");
    };
    const fly = (progress: number) => {
      const t = progress > 0 ? target() : null;
      if (dock && dock !== t) release();
      const p = t ? progress : 0;
      if (t && !fl) build(t);
      honestFly = 1;
      if (p > 0 && p < 1 && t && fl) {
        const r = lerpRect(last.getBoundingClientRect(), t.getBoundingClientRect(), glide(p));
        honestFly = clamp01((gap(r, honest.getBoundingClientRect()) - 8) / 32);
        if (!started) { started = true; emit("mm:dock", { target: "ecran-produit", phase: "start" }); }
        emit("mm:dock", { target: "ecran-produit", phase: "fly", p, top: r.top, bottom: r.bottom, left: r.left, right: r.right });
      }
      // its line leaves with the photograph
      scope.toggleAttribute("data-flying", p > 0);
      honestState();
      fl?.set(p);
      jourAt(progress);
    };
    // Without the home reel: the boundary's own travel from the bottom to the top of the viewport.
    const syncFlight = () => {
      const top = boundary.getBoundingClientRect().top;
      fly(top <= 1 ? 1 : top >= innerHeight - 1 ? 0 : clamp01(1 - top / Math.max(1, innerHeight)));
    };
    const print = last.querySelector("img");
    mm.add({ shared: homeReelMedia, all: "all" }, () => {
      if (usesHomeReel(scope)) {
        let previousPaper = -1, previousEdge = -1;
        const stop = subscribeHomeReel(frame => {
          // the plan's hairline edge lands on the first frame with the relay
          const edge = clamp01((frame.studyEntry - .68) / .32);
          if (first && edge !== previousEdge) { previousEdge = edge; first.style.setProperty("--etudes-edge", edge.toFixed(4)); }
          const p = frame.paper < .001 ? 0 : frame.paper > .999 ? 1 : frame.paper;
          if (p === previousPaper && (p === 0 || p === 1)) return;
          previousPaper = p;
          fly(p);
        });
        const loaded = () => fly(readHomeReel()?.paper ?? 0);
        print?.addEventListener("load", loaded);
        return () => {
          stop(); print?.removeEventListener("load", loaded);
          first?.style.removeProperty("--etudes-edge"); release();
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

  return <section ref={root} id="etudes" className="etudes sheet-rise" data-section="etudes" data-hour="nuit"
    data-chrome-ground="" data-ground="nuit" aria-labelledby="etudes-titre">
    {/* The relay from « Nos essentiels » (Essentiels.tsx, home reel only): Le portique's own photograph, developed
        in the film column, travels to the exact box of the first print, which it hides until it lands.
        Decorative and hidden without the reel (no script, reduced motion, short windows). */}
    <div className="etudes-relais" aria-hidden="true">
      <picture>
        <source media="(max-width: 767px)" type="image/avif" srcSet={img("portique-p", "avif")}/>
        <source media="(max-width: 767px)" srcSet={img("portique-p")}/>
        <source type="image/avif" srcSet={img("portique", "avif")}/>
        <img src={img("portique")} alt="" width={2560} height={1920} loading="lazy" decoding="async"/>
      </picture>
      <i/>
    </div>

    <Theatre tirages={TIRAGES} relais head={<>
      <h2 className="th-head__title" id="etudes-titre"><span className="th-head__no" aria-hidden="true">03</span>Études de création</h2>
      <p className="t-caption th-head__line">Des recherches de la Maison, avant tout projet de fabrication.</p>
    </>}/>

    <div className="etudes-honest"><p className="t-body">{HONEST}</p></div>
    <div className="etudes-boundary" data-boundary="etudes-numerique" aria-hidden="true"/>
  </section>;
}
