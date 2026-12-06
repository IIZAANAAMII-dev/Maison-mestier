"use client";

import { useRef } from "react";
import { atelierPath, path } from "../../lib/maison";
import { offres } from "../../lib/offres";
import { windowViews } from "./[slug]/data";
import { MQ, isRouteRunning, useMotion } from "../../lib/motion";
import { Pill, TextLink, UiIcon } from "../../components/global/ui";
import { Crumbs, useArrival } from "../_salles/Salle";
import { ambianceOf } from "./ambiances";
import "./hub.css";

const ALL = offres.map(o => o.slug);
// Chaque rangée montre la photo qui ouvre la page de l’atelier (sa couverture) : le clic la fait grandir, puis
// elle se cale dans ce même cadre à l’arrivée (lib/motion/photo). Sa légende dit ce qu’elle est.
const COVERS = Object.fromEntries(ALL.map(slug => [slug, windowViews(slug, 1)[0]]));
// Une phrase par atelier, celle de la carte Trello « La règle retenue · Index des ateliers » (1er décembre 2026),
// mot pour mot. Plus de ligne de livrable (retour client du 6 décembre 2026 : aucune carte n’en promet).
const doors = {
  "stands-salons": "Du dossier exposant au dernier contact relancé.",
  digital: "Sites, boutiques en ligne et applications reliés à vos outils, et trouvés sur Google comme dans les IA.",
  ephemere: "Ouvrir ou rouvrir une boutique, un showroom, un hôtel, ou un pop-up de quelques semaines.",
  evenement: "Soirées, lancements de produit et relations presse.",
} satisfies Record<(typeof offres)[number]["slug"], string>;

/*
 * « La pile » (5 déc. 2026) : la fenêtre du hub est une pile de tirages. L’atelier lu (survol, focus ou défilement) se
 * pose à plat sur le dessus ; les autres restent dessous, un peu de travers, comme des épreuves posées sur une
 * table. Le tirage du dessus est toujours droit : c’est lui qui s’envole vers la page de l’atelier (lib/motion/photo).
 * Chaque nom porte le petit geste de son atelier quand il est lu : une cote (Salons), un curseur (Digital), une arche
 * qui s’éclaire (Lieux), la poursuite de laiton (Lancements). « Dans chaque projet » : les quatre fils se rejoignent
 * en un point, la personne qui suit tout.
 */
const PILE = [
  { rot: -2.2, dx: -12, dy: 8 },
  { rot: 1.9, dx: 10, dy: -6 },
  { rot: -1.1, dx: -6, dy: -10 },
  { rot: 2.6, dx: 12, dy: 10 },
];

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
    const capCount = q("[data-cap-count]")[0];
    const aside = q(".hub-aside")[0];
    if (!index || !win || !views.length) return;

    /* ── The window: a pile of prints, the one read lies flat on top ─────────────────────────────────── */
    // Start from a clean, known state (a remount or a route can leave a print half-laid): print 0 on top, nothing moving.
    let z = views.length + 1;
    const reset = () => {
      gsap.killTweensOf(views);
      z = views.length + 1;
      views.forEach((v, k) => {
        v.toggleAttribute("data-on", k === 0);
        v.style.zIndex = k === 0 ? String(z) : String(views.length - k);
        gsap.set(v, { clearProps: "transform,opacity,clipPath" });
      });
      links.forEach((a, k) => { a.toggleAttribute("data-active", k === 0); a.parentElement?.toggleAttribute("data-active", k === 0); });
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
        const prev = views[current];
        const { slug, label } = offres[i];
        current = i;
        gsap.killTweensOf(views);
        win.setAttribute("data-changing", "");
        views.forEach(v => { if (v !== next) gsap.set(v, { clearProps: "transform,opacity" }); });
        // the print we leave slides back to its place in the pile (CSS transition); the new one comes on top
        prev.removeAttribute("data-on");
        next.setAttribute("data-on", "");
        next.style.zIndex = String(++z);
        // the row’s own gesture plays at once; the caption follows when the print has landed
        // (the row carries the mark too: a :has() on the link would make every change re-style the whole page)
        links.forEach((a, k) => { a.toggleAttribute("data-active", k === i); a.parentElement?.toggleAttribute("data-active", k === i); });
        // While a print is landing, keep the old link and mark the frame busy. Each row remains independently clickable.
        const settle = () => {
          win.href = atelierPath(slug);
          win.removeAttribute("data-changing");
          if (capLink) { capLink.href = atelierPath(slug); capLink.setAttribute("aria-label", "Ouvrir l’atelier " + label); }
          if (capName) capName.textContent = label;
          if (capLine) capLine.textContent = COVERS[slug].caption;
          if (capCount) capCount.textContent = "0" + (i + 1) + " / 04";
          gsap.set(next, { clearProps: "transform,opacity" });
        };
        if (reduce) { settle(); return; }
        // laid from a hand’s height: a little larger, at its pile angle doubled, then flat on the others
        const { rot } = PILE[i] ?? PILE[0];
        gsap.fromTo(next, { y: -34, x: rot * 6, rotation: rot * 2.2, scale: 1.045 }, {
          y: 0, x: 0, rotation: 0, scale: 1, duration: .66, ease: "mm-out", force3D: true, overwrite: "auto", onComplete: settle,
        });
        gsap.fromTo(next, { opacity: 0 }, { opacity: 1, duration: .22, ease: "mm-ui", overwrite: "auto" });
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
              return <li key={slug} className="hub-row" data-active={i === 0 ? "" : undefined}>
                <a className="hub-link" href={atelierPath(slug)} data-active={i === 0 ? "" : undefined} data-amb={ambianceOf(slug)}>
                  <span className="t-caption hub-number" aria-hidden="true">0{i + 1} / 04</span>
                  <span className="t-index hub-name">{label}<i className="hub-sig" aria-hidden="true" /></span>
                  <span className="t-body hub-situation">{doors[slug]}</span>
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
                const p = PILE[i] ?? PILE[0];
                return <div key={slug} className="hub-view sq" data-on={i === 0 ? "" : undefined}
                  style={{ zIndex: i === 0 ? ALL.length + 1 : ALL.length - i, ["--rot" as string]: p.rot + "deg", ["--dx" as string]: p.dx + "px", ["--dy" as string]: p.dy + "px" }}>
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
                <span className="t-caption hub-cap__count" data-cap-count="" aria-hidden="true">01 / 04</span>
                <span className="t-caption hub-cap__name" data-cap-name="">{offres[0].label}</span>
                <span className="t-caption hub-cap__line" data-cap-line="">{COVERS[ALL[0]].caption}</span>
              </p>
              <TextLink kind="go" href={atelierPath(ALL[0])} aria-label={"Ouvrir l’atelier " + offres[0].label}>Ouvrir l’atelier</TextLink>
            </div>
          </div>
        </div>
      </div>
    </section>

    {/* The common base of every project, in the words of the Trello card « La règle retenue · Index des ateliers »
        (the former savoir-faire are no longer ateliers: the brand and the coordination come with every project) */}
    <section className="hub-parcours" data-hour="jour" aria-labelledby="hub-parcours-title">
      <div className="salle-grid hub-parcours__grid">
        <div className="hub-parcours__intro">
          <h2 className="t-index" id="hub-parcours-title">Dans chaque projet.</h2>
          <p className="t-body">Et dans chaque projet, <TextLink href={path("/marque/")}>votre marque</TextLink>&#8239;: identité, images, réputation.</p>
          <p className="t-body"><TextLink href={path("/comment-nous-travaillons/")}>Avec une seule personne qui suit tout.</TextLink></p>
        </div>
        <figure className="hub-fils" aria-hidden="true">
          <svg viewBox="0 0 640 280" focusable="false">
            {offres.map(({ slug, label }, i) => {
              const y = 40 + i * 66;
              return <g key={slug} className="hub-fil" style={{ ["--i" as string]: i }}>
                <text x="0" y={y + 4}>{label}</text>
                <path d={`M130 ${y}C276 ${y} 334 139 452 139`} pathLength={1} />
              </g>;
            })}
            <path className="hub-fil__suite" d="M452 139H632" pathLength={1} />
            <circle className="hub-fil__point" cx="452" cy="139" r="5.5" />
            <path className="hub-fil__fin" d="M632 131V147" />
          </svg>
        </figure>
        <div className="hub-parcours__actions">
          {/* the page’s last call, in Cachet like every other page’s (jury, 6 Dec: ink here, Cachet on /marque/) */}
          <Pill variant="red" icon="fleche" sceau href={path("/projet/")} data-brief-open="" aria-haspopup="dialog">Écrire à la Maison</Pill>
          <TextLink kind="go" href={path("/comment-nous-travaillons/")}>Comment nous travaillons</TextLink>
        </div>
      </div>
    </section>
  </main>;
}
