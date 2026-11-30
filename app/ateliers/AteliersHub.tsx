"use client";

/* ════════════════════════════════════════════════════════════════════
   /ateliers/ « Huit ateliers. » (owner: finesse-pages · direction §9.3 P0, §4.3, §9.7).
   « Une seule fenêtre, huit vues. » The home’s section becomes the room it names: the index in three families
   (Newsreader rows, 104 px, hairlines) beside one sticky 3:2 window (columns 7–12, ≤ 640 px: the 1 280 px
   sources at DPR 2). The row crossing the middle of the screen is active and the window changes view by a
   vertical wipe (.7 s mm-out, the picture settling 1.04 → 1 and 8 % against the wipe); hover and keyboard
   focus take over. Under the window, the atelier’s own headline and « Ouvrir l’atelier ». The window breathes
   under the scroll (a 1.5 % push-in, §9.4). Phones: the rows carry their 64 px thumbnails (the shared
   element of the route), nothing depends on hover.
   Then one sentence and one pill (the Intendance atelier’s own invitation), beside them the eight ateliers drawn
   around their one interlocutor (placement P1, direction §9.11: it draws itself once as it enters; phones: under
   the pill), then the door to « Les études ».
   Reduced motion: the window swaps instantly; nothing breathes; copy is visible by default.
   ════════════════════════════════════════════════════════════════════ */

import { useRef } from "react";
import { atelierPath, path } from "../../lib/maison";
import { atelierFamilies, atelierPlate } from "../../lib/pavillon";
import { MQ, isRouteRunning, useMotion } from "../../lib/motion";
import { Pill, TextLink, UiIcon } from "../../components/global/ui";
import { Dessin } from "../../components/dessins/Dessin";
import { PLAN_HUIT_ATELIERS } from "../../components/dessins/HuitAteliersUnInterlocuteur";
import { planStable } from "../la-maison/plan-stable";
import { Crumbs, Porte, useArrival } from "../_salles/Salle";
import { atelierCopy } from "../_salles/text";
import "./hub.css";

const ALL = atelierFamilies.flatMap(f => f.slugs);
const HEADLINE: Record<string, string> = Object.fromEntries(ALL.map(slug => [slug, atelierCopy(slug).headline]));
// The Intendance atelier’s own invitation (ateliers.json « cta »): the right sentence for « plusieurs ateliers ».
const INVITATION = atelierCopy("intendance").cta;
/** « Un interlocuteur unique » and the eight ateliers (HuitAteliersUnInterlocuteur), its labels rounded (plan-stable.ts). */
const HUIT_ATELIERS = planStable(PLAN_HUIT_ATELIERS);

export default function AteliersHub() {
  const root = useRef<HTMLElement>(null);
  const opening = useRef<HTMLElement>(null);
  useArrival(opening);

  useMotion(root, ({ gsap, ScrollTrigger, reduce, scope }) => {
    const q = <T extends HTMLElement = HTMLElement>(s: string) => Array.from(scope.querySelectorAll<T>(s));
    const index = q(".hub-index")[0];
    const links = q<HTMLAnchorElement>(".hub-link");
    const win = q<HTMLAnchorElement>(".hub-window")[0];
    const views = q(".hub-view");
    const dolly = q(".hub-dolly")[0];
    const capName = q("[data-cap-name]")[0];
    const capLine = q("[data-cap-line]")[0];
    const capLink = q<HTMLAnchorElement>(".hub-cap a")[0];
    const aside = q(".hub-aside")[0];
    const section = q(".hub")[0];
    if (!index || !win || !views.length || !section) return;

    /* ── The window: one view at a time ───────────────────────────────────────────────────────── */
    // Start from a clean, known state (a remount or a route can leave a view half-wiped): view 0, nothing moving.
    const viewImgs = views.map(v => v.querySelector("img")).filter((x): x is HTMLImageElement => Boolean(x));
    const reset = () => {
      gsap.killTweensOf(views); gsap.killTweensOf(viewImgs);
      views.forEach((v, k) => { v.toggleAttribute("data-on", k === 0); v.style.zIndex = k === 0 ? "2" : "0"; v.style.removeProperty("clip-path"); });
      viewImgs.forEach(img => img.style.removeProperty("transform"));
      links.forEach((a, k) => a.toggleAttribute("data-active", k === 0));
    };
    reset();
    let current = 0, pointed = -1, scrolled = 0, live = true;
    const show = (i: number) => {
      if (i === current || i < 0 || i >= views.length) return;
      const dir = i > current ? 1 : -1;
      const prev = views[current], next = views[i];
      current = i;
      const slug = ALL[i];
      links.forEach((a, k) => a.toggleAttribute("data-active", k === i));
      win.href = atelierPath(slug);
      if (capLink) { capLink.href = atelierPath(slug); capLink.setAttribute("aria-label", "Ouvrir l’atelier " + atelierPlate[slug].name); }
      if (capName) capName.textContent = atelierPlate[slug].name;
      if (capLine) capLine.textContent = HEADLINE[slug];
      views.forEach(v => { v.style.zIndex = v === next ? "2" : v === prev ? "1" : "0"; });
      const img = next.querySelector("img");
      const go = () => {
        if (!live || views[current] !== next) return;
        next.setAttribute("data-on", "");
        // A wipe that ends after a newer one began settles on the current view, never on its own.
        const settle = () => { if (live) views.forEach(v => { if (v !== views[current]) v.removeAttribute("data-on"); }); };
        gsap.killTweensOf(next);
        if (reduce) { gsap.set(next, { clearProps: "clipPath" }); settle(); return; }
        gsap.fromTo(next, { clipPath: dir > 0 ? "inset(100% 0% 0% 0%)" : "inset(0% 0% 100% 0%)" }, {
          clipPath: "inset(0% 0% 0% 0%)", duration: 0.7, ease: "mm-out", overwrite: true,
          onComplete: () => { gsap.set(next, { clearProps: "clipPath" }); settle(); },
        });
        if (img) gsap.fromTo(img, { yPercent: 8 * dir, scale: 1.04 }, { yPercent: 0, scale: 1, duration: 0.9, ease: "mm-out", overwrite: true });
      };
      // Never wipe in a picture that is not decoded yet.
      if (img && !(img.complete && img.naturalWidth)) { img.loading = "eager"; img.decode().then(go, go); }
      else go();
    };

    /* ── Active by scroll: the row whose centre is nearest the middle of the screen ─────────────── */
    const desk = window.matchMedia("(min-width: 768px)");
    // Under a route cover the scroll still belongs to the page we left: never choose a row from it (it would
    // wipe a stranger in, then wipe back on landing). Choose once the cover lifts.
    let settled = !isRouteRunning();
    const onLift = () => { settled = true; onScrollEvt(); };
    window.addEventListener("mm:curtain-lift", onLift);
    const settleTimer = window.setTimeout(onLift, 2600);
    const pick = () => {
      if (!settled || !desk.matches || !index.offsetParent) return;
      const mid = window.innerHeight * 0.5;
      let best = 0, bd = Infinity;
      links.forEach((a, k) => {
        const r = a.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - mid);
        if (d < bd) { bd = d; best = k; }
      });
      scrolled = best;
      if (pointed < 0) show(best);
    };
    const at = (e: Event) => {
      const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>(".hub-link");
      return a ? links.indexOf(a) : -1;
    };
    const fine = window.matchMedia(MQ.fine);
    const over = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !fine.matches) return;
      const k = at(e);
      if (k < 0) return;
      pointed = k; index.setAttribute("data-pointing", ""); show(k);
    };
    const leave = () => { pointed = -1; index.removeAttribute("data-pointing"); show(scrolled); };
    // From a row to the window (to click it), the pointed atelier stays; elsewhere the scroll takes over again.
    const leaveIndex = (e: PointerEvent) => { if (!(aside && aside.contains(e.relatedTarget as Node | null))) leave(); };
    const leaveAside = (e: PointerEvent) => { if (pointed >= 0 && !index.contains(e.relatedTarget as Node | null)) leave(); };
    const focus = (e: FocusEvent) => { const k = at(e); if (k >= 0) { pointed = k; show(k); } };
    const cap = capLink?.closest<HTMLElement>(".hub-cap") ?? null;
    const blur = (e: FocusEvent) => {
      const to = e.relatedTarget as Node | null;
      if (index.contains(to) || (cap && cap.contains(to))) return;
      leave();
    };
    const capBlur = (e: FocusEvent) => { if (!index.contains(e.relatedTarget as Node | null)) leave(); };
    index.addEventListener("pointerover", over);
    index.addEventListener("pointerleave", leaveIndex);
    aside?.addEventListener("pointerleave", leaveAside);
    index.addEventListener("focusin", focus);
    index.addEventListener("focusout", blur);
    cap?.addEventListener("focusout", capBlur);

    /* ── The window breathes: a slow push-in under the scroll (P−1 inside the fixed frame) ─────── */
    const breathe = () => {
      if (!dolly || reduce || !desk.matches) return;
      const r = section.getBoundingClientRect();
      const span = Math.max(1, r.height - window.innerHeight);
      const t = Math.min(1, Math.max(0, -r.top / span));
      dolly.style.transform = t > 0 ? `translate3d(0, ${(-1.5 * t).toFixed(3)}%, 0) scale(${(1 + 0.04 * t).toFixed(4)})` : "";
    };

    let frame = 0;
    const update = () => { frame = 0; pick(); breathe(); };
    const onScrollEvt = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener("scroll", onScrollEvt, { passive: true });
    window.addEventListener("resize", onScrollEvt, { passive: true });
    ScrollTrigger.addEventListener("refresh", onScrollEvt);

    // Decode every view early, in order (a wipe never shows an empty frame).
    const imgs = q<HTMLImageElement>(window.matchMedia(MQ.mobile).matches ? ".hub-thumb img" : ".hub-view img");
    const warm = window.setTimeout(() => {
      imgs.reduce((p, img) => p.then(() => { img.loading = "eager"; return img.decode().catch(() => undefined); }), Promise.resolve());
    }, 900);
    update();

    return () => {
      live = false;
      window.removeEventListener("mm:curtain-lift", onLift);
      window.clearTimeout(settleTimer);
      cancelAnimationFrame(frame);
      window.clearTimeout(warm);
      window.removeEventListener("scroll", onScrollEvt);
      window.removeEventListener("resize", onScrollEvt);
      ScrollTrigger.removeEventListener("refresh", onScrollEvt);
      index.removeEventListener("pointerover", over);
      index.removeEventListener("pointerleave", leaveIndex);
      aside?.removeEventListener("pointerleave", leaveAside);
      index.removeEventListener("focusin", focus);
      index.removeEventListener("focusout", blur);
      cap?.removeEventListener("focusout", capBlur);
      reset();
      if (dolly) dolly.style.transform = "";
    };
  }, []);

  const first = atelierPlate[ALL[0]];
  let n = 0;
  return <main ref={root} id="contenu" className="salle salle--ateliers" tabIndex={-1}>
    <section className="hub" data-hour="jour" aria-labelledby="ateliers-titre">
      <div className="salle-grid hub-grid">
        <header ref={opening} className="salle-entree hub-head">
          <Crumbs items={[{ label: "Accueil", href: path("/") }, { label: "Les ateliers" }]} />
          <h1 className="t-statement salle-entree__title" id="ateliers-titre" data-entree="title">Huit ateliers.</h1>
          <p className="t-lead salle-entree__lead" data-entree="lead">Un métier pour un besoin précis, ou plusieurs ateliers pour porter votre projet du premier croquis au jour&nbsp;J.</p>
        </header>

        <nav className="hub-index" aria-label="Les huit ateliers">
          {atelierFamilies.map(family => {
            const id = "hub-famille-" + family.slugs[0];
            return <div key={family.name} className="hub-family" role="group" aria-labelledby={id}>
              <h2 id={id} className="t-caption hub-family__name">{family.name}</h2>
              <ul className="hub-rows" role="list">
                {family.slugs.map(slug => {
                  const i = n++;
                  const plate = atelierPlate[slug];
                  return <li key={slug} className="hub-row">
                    <a className="hub-link" href={atelierPath(slug)} data-active={i === 0 ? "" : undefined}>
                      <span className="t-index hub-name">{plate.name}</span>
                      <span className="t-ui hub-delivery">{plate.delivery}</span>
                      <span className="hub-go" aria-hidden="true"><UiIcon name="suite" size={20} /></span>
                      <span className="hub-thumb sq" aria-hidden="true">
                        <picture>
                          <source type="image/avif" srcSet={path(plate.thumb.avif)} />
                          <img src={path(plate.thumb.webp)} alt="" width={192} height={192} loading={i < 4 ? "eager" : "lazy"} decoding="async" data-shared={"atelier-" + slug} />
                        </picture>
                      </span>
                    </a>
                  </li>;
                })}
              </ul>
            </div>;
          })}
        </nav>

        <div className="hub-aside">
          <div className="hub-sticky">
            <a className="hub-window sq" href={atelierPath(ALL[0])} tabIndex={-1} aria-hidden="true" data-cursor-label="Ouvrir l’atelier">
              <div className="hub-dolly">
                {ALL.map((slug, i) => {
                  const pic = atelierPlate[slug].window;
                  return <div key={slug} className="hub-view" data-on={i === 0 ? "" : undefined} style={{ zIndex: i === 0 ? 2 : 0 }}>
                    <picture>
                      <source type="image/avif" srcSet={path(pic.avif)} />
                      <img src={path(pic.webp)} alt="" width={pic.width} height={pic.height}
                        loading={i === 0 ? "eager" : "lazy"} fetchPriority={i === 0 ? "high" : undefined} decoding="async" data-shared={"atelier-" + slug} />
                    </picture>
                  </div>;
                })}
              </div>
            </a>
            <div className="hub-cap">
              <p className="hub-cap__text">
                <span className="t-caption hub-cap__name" data-cap-name="">{first.name}</span>
                <span className="t-caption hub-cap__line" data-cap-line="">{HEADLINE[ALL[0]]}</span>
              </p>
              <TextLink kind="go" href={atelierPath(ALL[0])} aria-label={"Ouvrir l’atelier " + first.name}>Ouvrir l’atelier</TextLink>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section className="salle-action hub-action" data-hour="jour" aria-label="Parlons projet">
      <div className="salle-grid hub-action__grid">
        <p className="t-lead salle-action__lead" data-reveal="rise">{INVITATION}</p>
        <div className="salle-action__pill" data-reveal="rise">
          <Pill variant="ink" icon="fleche" href={path("/projet/")} magnetic data-brief-open="" aria-haspopup="dialog">Parlons projet</Pill>
        </div>
        <div className="hub-action__dessin">
          <Dessin plan={HUIT_ATELIERS} tone="ink" />
        </div>
      </div>
    </section>

    <Porte id="porte-etudes" href={path("/recherches/")} title="Les études" line="Trois études de création."
      action="Voir les études" ratio="3 / 2" ratioMobile="4 / 5"
      picture={{ src: path("/images/v4/portique.webp"), srcMobile: path("/images/v4/portique-p.webp"), width: 2560, height: 1920, mobileWidth: 1170, mobileHeight: 1950 }} />
  </main>;
}
