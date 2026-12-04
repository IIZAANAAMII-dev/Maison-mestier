"use client";

import { useRef } from "react";
import { atelierPath, path } from "../../lib/maison";
import { offres } from "../../lib/offres";
import { windowViews } from "./[slug]/data";
import { MQ, isRouteRunning, useMotion } from "../../lib/motion";
import { Pill, TextLink, UiIcon } from "../../components/global/ui";
import { Crumbs, useArrival } from "../_salles/Salle";
import "./hub.css";

const ALL = offres.map(o => o.slug);
// Chaque rangée montre la photo qui ouvre la page de l’atelier (sa couverture) : le clic la fait grandir, puis
// elle se cale dans ce même cadre à l’arrivée (lib/motion/photo). Sa légende dit ce qu’elle est.
const COVERS = Object.fromEntries(ALL.map(slug => [slug, windowViews(slug, 1)[0]]));
const doors = {
  "stands-salons": {
    situation: "Vous exposez sur un salon.",
    delivery: "Un plan coté et une vue 3D du stand à valider avant fabrication.",
  },
  digital: {
    situation: "Vous créez un site ou une application.",
    delivery: "Un prototype à tester avec votre équipe, puis une interface reliée à vos outils métier.",
  },
  ephemere: {
    situation: "Vous ouvrez une boutique ou repensez un showroom.",
    delivery: "Un plan du parcours de visite, de la façade au comptoir.",
  },
  evenement: {
    situation: "Vous présentez un produit à la presse ou à vos clients.",
    delivery: "Un conducteur qui cale l’accueil, les démonstrations et les prises de parole.",
  },
} satisfies Record<(typeof offres)[number]["slug"], { situation: string; delivery: string }>;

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
    const capName = q("[data-cap-name]")[0];
    const capLine = q("[data-cap-line]")[0];
    const capLink = q<HTMLAnchorElement>(".hub-cap a")[0];
    const aside = q(".hub-aside")[0];
    if (!index || !win || !views.length) return;

    /* ── The window: one view at a time ───────────────────────────────────────────────────────── */
    // Start from a clean, known state (a remount or a route can leave a view half-wiped): view 0, nothing moving.
    const reset = () => {
      gsap.killTweensOf(views);
      views.forEach((v, k) => {
        v.toggleAttribute("data-on", k === 0);
        v.style.zIndex = k === 0 ? "2" : "0";
        gsap.set(v, { clearProps: "transform,opacity,clipPath" });
      });
      links.forEach((a, k) => a.toggleAttribute("data-active", k === 0));
      win.removeAttribute("data-changing");
    };
    reset();
    let current = 0, requested = 0, pointed = -1, scrolled = 0, live = true;
    const show = (i: number) => {
      if (i === requested || i < 0 || i >= views.length) return;
      requested = i;
      if (i === current) return;
      const next = views[i];
      const img = next.querySelector("img");
      if (!img) return;
      const go = () => {
        if (!live || requested !== i || !img.naturalWidth) return;
        const prev = views[current], dir = i > current ? 1 : -1;
        const { slug, label } = offres[i];
        current = i;
        gsap.killTweensOf(views);
        win.setAttribute("data-changing", "");
        views.forEach(v => {
          gsap.set(v, { clearProps: "transform,opacity,clipPath" });
          v.style.zIndex = v === next ? "2" : v === prev ? "1" : "0";
          v.toggleAttribute("data-on", v === next || v === prev);
        });
        // While two photographs share the frame, keep the old link and mark
        // the frame busy. Each row remains independently clickable.
        const settle = () => {
          prev.removeAttribute("data-on");
          win.href = atelierPath(slug);
          win.removeAttribute("data-changing");
          if (capLink) { capLink.href = atelierPath(slug); capLink.setAttribute("aria-label", "Ouvrir l’atelier " + label); }
          if (capName) capName.textContent = label;
          if (capLine) capLine.textContent = COVERS[slug].caption;
          links.forEach((a, k) => a.toggleAttribute("data-active", k === i));
          gsap.set([next, prev], { clearProps: "transform,opacity,clipPath" });
        };
        if (reduce) { settle(); return; }
        gsap.to(prev, { yPercent: -3 * dir, scale: .978, duration: .52, ease: "mm-out", overwrite: true });
        gsap.fromTo(next, {
          yPercent: 6 * dir, rotationX: -4 * dir, scale: 1.035,
          clipPath: dir > 0 ? "inset(100% 0% 0% 0%)" : "inset(0% 0% 100% 0%)",
        }, {
          yPercent: 0, rotationX: 0, scale: 1, clipPath: "inset(0% 0% 0% 0%)",
          duration: .52, ease: "mm-out", force3D: true, overwrite: true,
          onComplete: settle,
        });
      };
      if (img.complete) go();
      else { img.loading = "eager"; img.decode().then(go, go); }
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
    const blockChangingCaption = (event: Event) => {
      if (!win.hasAttribute("data-changing")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    // Capture on the hub to run before document-level photo flight handling.
    cap?.addEventListener("click", blockChangingCaption, true);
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

    let frame = 0;
    const update = () => { frame = 0; pick(); };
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
      cap?.removeEventListener("click", blockChangingCaption, true);
      reset();
    };
  }, []);

  return <main ref={root} id="contenu" className="salle salle--ateliers" tabIndex={-1}>
    <section className="hub" data-hour="jour" aria-labelledby="ateliers-titre">
      <div className="salle-grid hub-grid">
        <header ref={opening} className="salle-entree hub-head">
          <Crumbs items={[{ label: "Accueil", href: path("/") }, { label: "Les ateliers" }]} />
          <h1 className="t-statement salle-entree__title" id="ateliers-titre" data-entree="title">Quatre ateliers.</h1>
          <p className="t-lead salle-entree__lead" data-entree="lead">Exposer, vendre en ligne, ouvrir un lieu ou réunir vos invités. Par où commence votre projet ?</p>
        </header>

        <nav className="hub-index" aria-label="Les quatre ateliers">
          <ul className="hub-rows" role="list">
            {offres.map(({ slug, label }, i) => {
              return <li key={slug} className="hub-row">
                <a className="hub-link" href={atelierPath(slug)} data-active={i === 0 ? "" : undefined}>
                  <span className="t-caption hub-number" aria-hidden="true">0{i + 1} / 04</span>
                  <span className="t-index hub-name">{label}</span>
                  <span className="t-body hub-situation">{doors[slug].situation}</span>
                  <span className="t-ui hub-delivery">{doors[slug].delivery}</span>
                  <span className="hub-go" aria-hidden="true"><UiIcon name="suite" size={20} /></span>
                  <span className="hub-thumb sq" aria-hidden="true">
                    <img src={COVERS[slug].webpM} alt="" width={192} height={192} loading="eager" decoding="async" style={{ objectFit: "cover" }}
                      data-shared={"atelier-" + slug} data-flight={COVERS[slug].webp} />
                  </span>
                </a>
              </li>;
            })}
          </ul>
        </nav>

        <div className="hub-aside">
          <div className="hub-sticky">
            <a className="hub-window sq" href={atelierPath(ALL[0])} tabIndex={-1} aria-hidden="true" data-cursor-label="Ouvrir l’atelier">
              {ALL.map((slug, i) => {
                const pic = COVERS[slug];
                return <div key={slug} className="hub-view" data-on={i === 0 ? "" : undefined} style={{ zIndex: i === 0 ? 2 : 0 }}>
                  <picture>
                    <source media="(max-width: 767px)" srcSet={pic.webpM} />
                    <img src={pic.webp} alt="" width={pic.width} height={pic.height}
                      loading={i === 0 ? "eager" : "lazy"} fetchPriority={i === 0 ? "high" : undefined} decoding="async" data-shared={"atelier-" + slug} />
                  </picture>
                </div>;
              })}
            </a>
            <div className="hub-cap">
              <p className="hub-cap__text">
                <span className="t-caption hub-cap__name" data-cap-name="">{offres[0].label}</span>
                <span className="t-caption hub-cap__line" data-cap-line="">{COVERS[ALL[0]].caption}</span>
              </p>
              <TextLink kind="go" href={atelierPath(ALL[0])} aria-label={"Ouvrir l’atelier " + offres[0].label}>Ouvrir l’atelier</TextLink>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section className="hub-compagnons" data-hour="jour" aria-labelledby="hub-compagnons-title">
      <div className="salle-grid hub-compagnons__grid">
        <h2 className="t-index" id="hub-compagnons-title">Autour du projet.</h2>
        <nav aria-label="Autres savoir-faire de la Maison">
          <ul role="list">
            <li><TextLink href={atelierPath("identite")} kind="go">Identité visuelle</TextLink></li>
            <li><TextLink href={atelierPath("contenu")} kind="go">Photo et film</TextLink></li>
            <li><TextLink href={atelierPath("visibilite")} kind="go">Visibilité</TextLink></li>
            <li><TextLink href={atelierPath("intendance")} kind="go">Intendance</TextLink></li>
          </ul>
        </nav>
      </div>
    </section>

    <section className="hub-parcours" data-hour="jour" aria-labelledby="hub-parcours-title">
      <div className="salle-grid hub-parcours__grid">
        <div className="hub-parcours__intro">
          <h2 className="t-index" id="hub-parcours-title">Ce qui relie les ateliers.</h2>
          <p className="t-body">Sur une façade, une invitation ou un écran, on reconnaît <TextLink href={path("/marque/")}>votre marque</TextLink>. Une interlocutrice coordonne les équipes et tient le calendrier.</p>
        </div>
        <div className="hub-parcours__example">
          <h3 className="t-title">Par exemple, pour ouvrir un showroom</h3>
          <ol className="hub-parcours__steps" role="list">
            <li><strong>Lieux</strong><span>Dessiner le parcours jusqu’à la démonstration.</span></li>
            <li><strong>Digital</strong><span>Mettre en ligne les créneaux de visite.</span></li>
            <li><strong>Lancements</strong><span>Préparer l’accueil des invités le soir de l’ouverture.</span></li>
          </ol>
        </div>
        <div className="hub-parcours__actions">
          <Pill variant="ink" icon="fleche" sceau href={path("/projet/")} data-brief-open="" aria-haspopup="dialog">Parlons de votre projet</Pill>
          <TextLink kind="go" href={path("/comment-nous-travaillons/")}>Découvrir notre méthode</TextLink>
        </div>
      </div>
    </section>
  </main>;
}
