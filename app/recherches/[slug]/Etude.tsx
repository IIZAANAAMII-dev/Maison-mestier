"use client";

import { useRef } from "react";
import { DESSINS_ATELIERS, DESSINS_ETUDES, type Pilote } from "../../../components/dessins";
import { atelierPath, carnetAteliers, path, studies } from "../../../lib/maison";
import { offres } from "../../../lib/offres";
import { atelierPlate, studyPath } from "../../../lib/pavillon";
import { Media } from "../../../components/graphics";
import { Pill, TextLink } from "../../../components/global/ui";
import { EASE, ScrollTrigger, coverFit, gsap, insetFromRect, lerpRect, lockScroll, unlockScroll, useMotion } from "../../../lib/motion";
import { navigate } from "../../../lib/motion/route";
import { ETUDE_ORDER, etudeImage, notes, type EtudeSlug } from "./data";

/*
 * Study page « Entrer dans l’étude, c’est rester dans la salle » (owner: études · direction §4.14, §5.3 R1, R3).
 *   1 Cover    exactly the full-bleed room of the home (data-shared="tirage-<slug>": the R1 morph lands here),
 *              « Étude de création, n sur 3 », the name (.t-display, data-shared-title), the materials.
 *   2 Sheet    an ivory reading sheet rises (« monter »); the cover stays (sticky), lags as the far plane and
 *              darkens under a night veil.
 *   3 Chapters « Le geste », « L’usage »: subhead sticky on the left, text on columns 4–9, the fact card on
 *              10–12; two details of the same study on 5 of the 6 reading columns (≥ 526 px at 1440: never a
 *              small photograph in a wide sheet), 64 px under their text and a column clear of the fact card
 *              (§9.19), at two depths: the first drifts inside its fixed frame (P−1), the second is a near plane
 *              (P+1.5) that only ever moves away from the text above it. Both develop from their points (§9.17).
 *   Fiche      the fact card (sticky, columns 10–12, from « Le geste » to the action) holds the study’s sketch
 *              under « Matières » (direction §9.11, placement E4): traced on the study’s photograph, labelled with
 *              its materials, it draws itself as it enters. When the action arrives, the sketch hands over to the
 *              drawing of the study’s atelier in the same place (E5, a link to the atelier that redraws its
 *              cotes on hover), which lands bottom-aligned with the action row: one drawing on screen at a time
 *              (placement R1). Below 1024 px the card is in flow under the chapters and keeps the sketch only.
 *   4 Action   Pill red « Parler d’un projet » (opens the brief with the study’s atelier ticked).
 *   5 Door     the next study’s card peeks 40 vh; scrolling on opens it to full bleed (T01) and the route fires
 *              there (R3 « door »: a .25 s fade-through onto the same picture); back above .8 nothing fires.
 *              The last study leads to « Les ateliers » (a card, by click).
 * Reduced motion: no veil, no lag, no planes; the door is a card; the drawings are finished and the hand-over is a
 * fade. Copy is visible by default.
 */

const NNBSP = " ";
/** The atelier’s own invitation (ateliers.json « cta »), French typography applied (’, U+202F before ; : ! ?). */
const ctaOf = (slug: string) => (carnetAteliers.find(a => a.slug === slug)?.cta ?? "")
  .replace(/'/g, "’").replace(/[   ]*([;:!?])/g, NNBSP + "$1");
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const glide = (t: number) => (gsap.parseEase(EASE.glide) as (v: number) => number)(clamp01(t));

type Door = {
  href: string;
  /** The next study, or the ateliers. */
  kind: "etude" | "ateliers";
  label: string;
  title: string;
  material?: string;
  count?: string;
  shared?: string;
  alt: string;
  src: string; avif: string; srcMobile: string; avifMobile: string;
  width: number; height: number; mobileWidth: number; mobileHeight: number;
};

function doorOf(index: number): Door {
  const nextSlug = ETUDE_ORDER[index + 1];
  if (nextSlug) {
    const next = studies.find(s => s.slug === nextSlug)!;
    return {
      href: studyPath(next.slug), kind: "etude", label: "Étude suivante", title: next.name, material: next.material,
      count: `Étude de création, ${index + 2} sur 3`, shared: "tirage-" + next.slug, alt: next.alt,
      src: etudeImage(next.slug), avif: etudeImage(next.slug, "", "avif"),
      srcMobile: etudeImage(next.slug, "-p"), avifMobile: etudeImage(next.slug, "-p", "avif"),
      width: 2560, height: 1920, mobileWidth: 1170, mobileHeight: 1950,
    };
  }
  // The last study leads to the ateliers: their window’s first view (the stand docked as « Stands de salon »).
  const stands = atelierPlate["stands-salons"];
  return {
    href: path("/ateliers/"), kind: "ateliers", label: "Voir les ateliers", title: "Les ateliers", alt: stands.window.alt,
    src: path(stands.window.webp), avif: path(stands.window.avif),
    srcMobile: path(stands.windowMobile.webp), avifMobile: path(stands.windowMobile.avif),
    width: stands.window.width, height: stands.window.height,
    mobileWidth: stands.windowMobile.width, mobileHeight: stands.windowMobile.height,
  };
}

export default function Etude({ slug }: { slug: EtudeSlug }) {
  const root = useRef<HTMLElement>(null);
  const item = studies.find(s => s.slug === slug)!;
  const index = ETUDE_ORDER.indexOf(slug);
  const shared = "tirage-" + slug;
  const note = notes[slug];
  const offer = offres.find(o => o.slug === item.workshop);
  const discipline = offer?.label ?? "Identité de marque";
  const disciplineHref = offer ? atelierPath(offer.slug) : path("/marque/");
  const door = doorOf(index);
  const Croquis = DESSINS_ETUDES[slug];
  const DessinAtelier = DESSINS_ATELIERS[item.workshop];
  const croquis = useRef<Pilote | null>(null);
  const dessinAtelier = useRef<Pilote | null>(null);

  useMotion(root, ({ mm, reduce, scope }) => {
    const cover = scope.querySelector<HTMLElement>(".etude-cover")!;
    const plane = scope.querySelector<HTMLElement>(".etude-cover__plane")!;
    const veil = scope.querySelector<HTMLElement>(".etude-cover__veil")!;
    const copy = scope.querySelector<HTMLElement>(".etude-cover__copy")!;
    const sheet = scope.querySelector<HTMLElement>(".etude-sheet")!;
    const cleanups: (() => void)[] = [];

    /* ── The fact card’s drawing hands over to the atelier’s as the action arrives (desktop: the card is sticky
       beside the reading; one drawing on screen at a time). Reduced motion: a fade between finished drawings. ── */
    mm.add("(min-width: 1024px)", () => {
      const releve = scope.querySelector<HTMLElement>(".etude-releve[data-atelier]");
      const action = scope.querySelector<HTMLElement>(".etude-action");
      if (!releve || !action) return;
      let vue: "etude" | "atelier" = "etude";
      const montrer = (v: "etude" | "atelier") => {
        if (v === vue) return;
        vue = v;
        releve.setAttribute("data-vue", v);
        (v === "atelier" ? dessinAtelier : croquis).current?.rejouer();   // no-op under reduced motion
      };
      const st = ScrollTrigger.create({
        trigger: action, start: "top 62%", end: "max", invalidateOnRefresh: true,
        onToggle: self => montrer(self.isActive ? "atelier" : "etude"),
        onRefresh: self => montrer(self.isActive ? "atelier" : "etude"),
      });
      return () => { st.kill(); releve.setAttribute("data-vue", "etude"); };
    });
    if (reduce) return;

    /* ── The cover recedes into depth while the reading sheet rises over it ── */
    const coverST = ScrollTrigger.create({
      trigger: sheet, start: "top bottom", end: "top top", invalidateOnRefresh: true,
      onUpdate(self) {
        const p = self.progress;
        // P−2: the far plane lags (≈ 64 px while the sheet travels a full screen); the night comes late.
        // … with the residual push of a held camera (motion §1.4): 1 → 1.03, from the top centre.
        plane.style.transform = `translate3d(0, ${(-64 * p).toFixed(2)}px, 0) scale(${(1 + 0.03 * p).toFixed(4)})`;
        veil.style.opacity = (0.42 * p * p).toFixed(3);
        copy.style.transform = `translate3d(0, ${(-28 * p).toFixed(2)}px, 0)`;
        cover.toggleAttribute("data-covered", p >= 0.999);
      },
    });
    cleanups.push(() => { coverST.kill(); [plane, copy, veil].forEach(el => { el.style.removeProperty("transform"); el.style.removeProperty("opacity"); }); });

    /* ── The door (R3): the next study’s card opens to full bleed, then the route fires ── */
    const doorEl = scope.querySelector<HTMLElement>(".etude-door[data-door-open]");
    if (doorEl) {
      const track = doorEl.querySelector<HTMLElement>(".etude-door__track")!;
      const stage = doorEl.querySelector<HTMLElement>(".etude-door__stage")!;
      const head = doorEl.querySelector<HTMLElement>(".etude-door__head")!;
      const fig = doorEl.querySelector<HTMLElement>(".etude-door__card .media")!;
      const win = doorEl.querySelector<HTMLElement>(".etude-door__window")!;
      const img = doorEl.querySelector<HTMLImageElement>(".etude-door__img")!;
      const scrim = doorEl.querySelector<HTMLElement>(".etude-door__scrim")!;
      const land = doorEl.querySelector<HTMLElement>(".etude-door__land")!;
      const lines = Array.from(land.querySelectorAll<HTMLElement>(".etude-mask > span"));
      const href = doorEl.getAttribute("data-door-open")!;
      doorEl.setAttribute("data-scene", "");
      const ZOOM = 1.12, OPEN = 0.9;
      let card = new DOMRect(), W = 1, H = 1, R = 34, w0 = 1, h0 = 1, open = false, ready = false;
      const measure = () => {
        const box = stage.getBoundingClientRect();
        const r = fig.getBoundingClientRect();
        card = new DOMRect(r.left - box.left, r.top - box.top, r.width, r.height);
        W = stage.clientWidth || innerWidth; H = stage.clientHeight || innerHeight;
        R = parseFloat(getComputedStyle(fig).borderTopLeftRadius) / (parseFloat(getComputedStyle(doorEl).getPropertyValue("--k")) || 1) || 34;
        const a = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 4 / 3;
        if (W / H > a) { w0 = W; h0 = W / a; } else { h0 = H; w0 = H * a; }
        img.style.width = w0 + "px"; img.style.height = h0 + "px";
      };
      gsap.set(lines, { yPercent: 112 });
      const reveal = gsap.timeline({ paused: true, onReverseComplete: () => land.removeAttribute("data-on") })
        .fromTo(lines, { yPercent: 112 }, { yPercent: 0, duration: 1.1, stagger: 0.08, ease: EASE.out, immediateRender: false });
      let shown = false;
      const show = (v: boolean) => {
        if (v === shown) return;
        shown = v;
        if (v) { land.setAttribute("data-on", ""); reveal.timeScale(1).play(); } else reveal.timeScale(1.6).reverse();
      };
      // The route fires only when the visitor scrolls the door open (never on a restored scroll position).
      let armed = false, fired = false, prev = 0;
      const arm = () => { armed = true; };
      const armTimer = window.setTimeout(() => {
        window.addEventListener("wheel", arm, { passive: true });
        window.addEventListener("touchmove", arm, { passive: true });
        window.addEventListener("keydown", arm);
      }, 600);
      const hs = { v: 1 };
      let headCap = 1, headTarget = 1;
      let headTween: gsap.core.Tween | null = null;
      const headRender = () => {
        const v = Math.min(hs.v, headCap);
        head.style.opacity = v >= 0.999 ? "" : v.toFixed(3);
        head.style.transform = hs.v >= 0.999 ? "" : `translate3d(0, ${(-12 * (1 - hs.v)).toFixed(2)}px, 0)`;
      };
      const headWant = (w: boolean) => {
        const t = w ? 1 : 0;
        if (t === headTarget) return;
        headTarget = t;
        headTween?.kill();
        headTween = gsap.to(hs, { v: t, duration: w ? 0.6 : 0.4, ease: w ? EASE.out : EASE.in, onUpdate: headRender });
      };
      cleanups.push(() => headTween?.kill());
      const paint = (p: number) => {
        const nowOpen = p > 0.0005 && ready;
        if (nowOpen !== open) { open = nowOpen; stage.toggleAttribute("data-open", open); }
        const e = glide(p / OPEN);
        // The door’s label leaves on its own clock as the card starts to open (never a half-faded line on a still),
        // capped by the opening so the growing window never meets it.
        headWant(p < 0.02);
        headCap = 1 - clamp01((p - 0.02) / 0.16);
        headRender();
        scrim.style.opacity = clamp01((p - 0.7) / 0.2).toFixed(3);
        show(p >= 0.86);
        if (open) {
          const rect = lerpRect(card, new DOMRect(0, 0, W, H), e);
          const rad = R * (1 - e);
          const z = ZOOM + (1 - ZOOM) * e;
          win.style.clipPath = e >= 0.9999 ? "inset(0px round 0px)" : insetFromRect(rect, rad, W, H);
          const fit = coverFit(w0, h0, rect);
          const s = fit.scale * z;
          img.style.transform = `translate3d(${(rect.left + (rect.width - w0 * s) / 2).toFixed(2)}px, ${(rect.top + (rect.height - h0 * s) / 2).toFixed(2)}px, 0) scale(${s.toFixed(5)})`;
        }
        if (armed && !fired && prev < 0.995 && p >= 0.995) {
          fired = true;
          win.style.pointerEvents = "none";   // the room no longer takes clicks once the route is on its way
          // The wheel’s momentum must not scroll the next cover away: hold the scroll until the cut has landed.
          lockScroll();
          let held = true;
          const release = () => { if (!held) return; held = false; unlockScroll(); window.clearTimeout(safety); };
          const safety = window.setTimeout(release, 2400);
          window.addEventListener("mm:curtain-done", () => window.setTimeout(release, 450), { once: true });
          navigate(href, { transition: "door" });
        }
        if (p < 0.8 && fired) { fired = false; win.style.removeProperty("pointer-events"); }
        prev = p;
        lastP = p;
      };
      // The opening window is the door too: a click on it goes on (a fade-through once it is the next cover, at full
      // bleed with its copy; before that the régisseur's flight carries the picture). Never a dead click.
      let lastP = 0;
      const onWin = () => {
        if (fired) return;
        fired = true;
        win.style.pointerEvents = "none";
        navigate(href, lastP >= 0.86 ? { transition: "door" } : {});
      };
      win.addEventListener("click", onWin);
      win.style.cursor = "pointer";
      cleanups.push(() => win.removeEventListener("click", onWin));
      const st = ScrollTrigger.create({
        trigger: track, start: "top top", end: "bottom bottom", invalidateOnRefresh: true,
        onRefresh: self => { measure(); paint(self.progress); },
        onUpdate: self => paint(self.progress),
      });
      // Lazy in the markup (the cover is the LCP); fetched once the page has settled, so the door opens decoded.
      const warm = window.setTimeout(() => { img.loading = "eager"; }, 1200);
      cleanups.push(() => window.clearTimeout(warm));
      const onLoad = () => { (img.decode ? img.decode() : Promise.resolve()).catch(() => {}).then(() => { ready = true; measure(); paint(st.progress); }); };
      if (img.complete && img.naturalWidth) onLoad(); else img.addEventListener("load", onLoad);
      cleanups.push(() => {
        st.kill(); reveal.kill(); window.clearTimeout(armTimer); img.removeEventListener("load", onLoad);
        window.removeEventListener("wheel", arm); window.removeEventListener("touchmove", arm); window.removeEventListener("keydown", arm);
        doorEl.removeAttribute("data-scene"); stage.removeAttribute("data-open"); land.removeAttribute("data-on");
        gsap.set(lines, { clearProps: "all" });
        [head, win, img, scrim].forEach(el => { el.style.removeProperty("opacity"); el.style.removeProperty("transform"); el.style.removeProperty("clip-path"); });
      });
    }
    return () => cleanups.forEach(c => c());
  }, [slug]);

  return <main ref={root} id="contenu" className="etude" tabIndex={-1}>
    {/* 1 · The cover: the room of the home, full bleed. */}
    <section className="etude-cover" data-hour="nuit" aria-labelledby="etude-titre">
      <div className="etude-cover__frame" data-shared={shared}>
        <picture className="etude-cover__plane">
          <source media="(max-width: 767px)" type="image/avif" srcSet={etudeImage(slug, "-p", "avif")} width={1170} height={1950} />
          <source media="(max-width: 767px)" srcSet={etudeImage(slug, "-p")} width={1170} height={1950} />
          <source type="image/avif" srcSet={etudeImage(slug, "", "avif")} />
          <img className="etude-cover__img" src={etudeImage(slug)} alt={item.alt} width={2560} height={1920}
            loading="eager" fetchPriority="high" decoding="async" />
        </picture>
      </div>
      <span className="etude-cover__scrim" aria-hidden="true" />
      <span className="etude-cover__veil" aria-hidden="true" />
      <div className="etude-cover__copy">
        <p className="t-caption etude-cover__count">Étude de création, {index + 1} sur 3</p>
        <h1 className="t-display etude-cover__title" id="etude-titre" data-shared-title={shared}>{item.name}</h1>
        <p className="t-ui etude-cover__matter">{item.material}</p>
      </div>
    </section>

    {/* 2–4 · The reading sheet. */}
    <article className="etude-sheet sheet-rise" data-hour="jour" aria-labelledby="etude-titre">
      <div className="etude-wrap">
        <p className="t-lead etude-intro" data-reveal="rise">{item.intro}</p>

        {/* Each chapter is its own depth scene: its planes rest in place when it is read (p = 0 at its centre). */}
        <div className="etude-body">
          <div className="etude-chapters">
            <section className="etude-chapter" aria-labelledby="etude-geste" data-reveal="stagger" data-depth-scene="pointer">
              <h2 className="t-title etude-chapter__title" id="etude-geste">Le geste</h2>
              <div className="etude-chapter__body">
                <p className="t-body etude-chapter__text">{item.gesture}</p>
                {/* A fixed frame 64 px under its text; the photograph drifts inside it (P−1), so the gap never
                    changes with the scroll (§9.19). It develops from its points (§9.17) after its sketch has
                    started to draw in the fact card. */}
                <figure className="etude-plane etude-plane--geste">
                  <div data-reveal="image" data-reveal-delay="0.3">
                    <Media src={etudeImage(slug, "-geste")} avif width={1000} height={1250} alt=""
                      sizes="(max-width: 767px) 90vw, 37vw" className="etude-detail" depth={-1} />
                  </div>
                  <figcaption className="t-caption">{note.gesture}</figcaption>
                </figure>
              </div>
            </section>
            <section className="etude-chapter" aria-labelledby="etude-usage" data-reveal="stagger" data-depth-scene="pointer">
              <h2 className="t-title etude-chapter__title" id="etude-usage">L’usage</h2>
              <div className="etude-chapter__body">
                <p className="t-body etude-chapter__text">{item.use}</p>
                <figure className="etude-plane etude-plane--usage" data-depth="1.5">
                  <Media src={etudeImage(slug, "-usage")} avif width={1200} height={900} alt=""
                    sizes="(max-width: 767px) 90vw, 34vw" className="etude-detail" />
                  <figcaption className="t-caption">{note.use}</figcaption>
                </figure>
              </div>
            </section>
          </div>

          <aside className="etude-facts" aria-label={"Fiche de l’étude " + item.name}>
            <div className="etude-facts__sticky">
              {/* The same cartel as the gallery’s (design §5.1): a hairline and stacked labels, no panel. */}
              <dl className="etude-cartel">
                <div><dt className="t-caption">Matières</dt><dd className="t-ui">{item.material}</dd></div>
                <div><dt className="t-caption">{offer ? "Atelier" : "Dans chaque projet"}</dt><dd className="t-ui"><a className="link" href={disciplineHref}>{discipline}</a></dd></div>
                <div><dt className="t-caption">Statut</dt><dd className="t-ui">Étude de création du <a className="link" href={path("/laboratoire/")}>Laboratoire de Maison Mestier</a></dd></div>
              </dl>
              {/* E4 + E5: the study’s sketch (its labels are the materials), then its atelier’s drawing. */}
              <div className="etude-releve" data-vue="etude" data-atelier={DessinAtelier ? "" : undefined}>
                {Croquis && <div className="etude-releve__etude"><Croquis tone="ink" pilote={croquis} /></div>}
                {DessinAtelier && <a className="etude-releve__atelier" href={disciplineHref} tabIndex={-1} aria-hidden="true">
                  <DessinAtelier tone="ink" decorative hover animate={false} pilote={dessinAtelier} />
                </a>}
              </div>
            </div>
          </aside>

          {/* 4 · The action: the atelier’s own invitation, then the one red thing of the page. */}
          <section className="etude-action" aria-label="Parler d’un projet">
            <p className="t-index etude-action__line">{offer ? ctaOf(item.workshop) : "Quel support souhaitez-vous imprimer, et pour quelle occasion ?"}</p>
            <div className="etude-action__row">
              <Pill variant="red" icon="fleche" href={path("/projet/?atelier=" + item.workshop)} magnetic
                data-brief-open="" data-brief-atelier={item.workshop} aria-haspopup="dialog">{note.action}</Pill>
              <TextLink kind="go" href={disciplineHref}>{offer ? "Voir l’atelier " + discipline : "Découvrir le travail de marque"}</TextLink>
            </div>
          </section>
        </div>
      </div>
    </article>

    {/* 5 · The door: the next study (opens on scroll), or the ateliers (a card). */}
    <nav className="etude-door" data-hour="jour" aria-label={door.kind === "etude" ? "Étude suivante" : "Les ateliers"}
      data-door-open={door.kind === "etude" ? door.href : undefined}>
      <div className="etude-door__track">
        <div className="etude-door__stage">
          <div className="etude-door__head">
            {door.kind === "etude"
              ? <p className="t-caption etude-door__label">{door.label}</p>
              : null}
            <p className="t-index etude-door__title">{door.title}</p>
            {door.kind === "etude"
              ? <p className="t-ui etude-door__matter">{door.material}</p>
              : <TextLink kind="go" href={door.href} className="etude-door__go">{door.label}</TextLink>}
          </div>
          <a className="etude-door__card" href={door.href} data-transition={door.kind === "ateliers" ? "retour" : undefined}
            aria-label={door.kind === "etude" ? `${door.label}${NNBSP}: ${door.title}` : door.title}
            tabIndex={door.kind === "ateliers" ? -1 : undefined}>
            <Media src={door.src} avif={door.avif} srcMobile={door.srcMobile} avifMobile={door.avifMobile}
              width={door.width} height={door.height} mobileWidth={door.mobileWidth} mobileHeight={door.mobileHeight}
              ratio={false} alt="" sizes="(max-width: 767px) 90vw, 70vw" shared={door.shared}
              label={door.kind === "etude" ? "Voir l’étude" : "Voir les ateliers"} />
          </a>
          {door.kind === "etude" && <>
            <div className="etude-door__window" aria-hidden="true" data-shared={door.shared} data-chrome-ground="" data-ground="nuit">
              <picture>
                <source media="(max-width: 767px)" type="image/avif" srcSet={door.avifMobile} />
                <source media="(max-width: 767px)" srcSet={door.srcMobile} />
                <source type="image/avif" srcSet={door.avif} />
                {/* data-souffle: at rest the opened picture breathes (globals « le repos »: 1.2 % on `scale`, from its own origin, so no edge shows) */}
                <img className="etude-door__img" src={door.src} alt="" width={door.width} height={door.height} loading="lazy" decoding="async" data-souffle="" />
              </picture>
              <span className="etude-door__scrim" />
            </div>
            {/* The landing frame: the next cover’s own copy, so the route is a cut on the same picture. */}
            <div className="etude-door__land" aria-hidden="true">
              <p className="t-caption"><span className="etude-mask"><span>{door.count}</span></span></p>
              <p className="t-display"><span className="etude-mask"><span>{door.title}</span></span></p>
              <p className="t-ui"><span className="etude-mask"><span>{door.material}</span></span></p>
            </div>
          </>}
        </div>
      </div>
    </nav>
  </main>;
}
