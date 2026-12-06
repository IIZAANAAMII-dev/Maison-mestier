"use client";

import { useRef } from "react";
import { DESSINS_ATELIERS, DESSINS_ETUDES, type Pilote } from "../../../components/dessins";
import { atelierPath, path, studies } from "../../../lib/maison";
import { offres } from "../../../lib/offres";
import { studyPath } from "../../../lib/pavillon";
import { crumbOf, reperes } from "../../../lib/reperes";
import { Media } from "../../../components/graphics";
import { Pill, TextLink } from "../../../components/global/ui";
import { EASE, ScrollTrigger, coverFit, gsap, insetFromRect, lerpRect, useMotion } from "../../../lib/motion";
import { ETUDE_ORDER, etudeImage, notes, type EtudeSlug } from "./data";
import { atelierView } from "../../ateliers/[slug]/data";
import EtudeRecit from "./EtudeRecit";

/*
 * Study page « Entrer dans l’étude, c’est rester dans la salle » (owner: études · direction §4.14, §5.3 R1, R3).
 *   1 Cover    exactly the full-bleed room of the home (data-shared="tirage-<slug>": the R1 morph lands here),
 *              « Étude de création, n sur 3 », the name (.t-display, data-shared-title), the materials.
 *   2 Sheet    an ivory reading sheet rises (« monter »); the cover stays (sticky), lags as the far plane and
 *              darkens under a night veil.
 *   3 Chapters Three subject-specific readings in a sticky photographic plate (EtudeRecit.tsx), or an
 *              ordinary sequence of illustrated chapters without motion.
 *   Fiche      the fact card (sticky, columns 10–12, from « Le geste » to the action) holds the study’s sketch
 *              under « Matières » (direction §9.11, placement E4): traced on the study’s photograph, labelled with
 *              its materials, it draws itself as it enters. When the action arrives, the sketch hands over to the
 *              drawing of the study’s atelier in the same place (E5, a link to the atelier that redraws its
 *              cotes on hover), which lands bottom-aligned with the action row: one drawing on screen at a time
 *              (placement R1). Below 1024 px the card is in flow under the chapters and keeps the sketch only.
 *   4 Action   Pill red « Parler d’un projet » (opens the brief with the study’s atelier ticked).
 *   5 Door     the next study’s card peeks 40 vh; scrolling on opens it to full bleed (T01) and the next image is available
 *              as a link there (R3). Scrolling never navigates away on its own.
 *              The last study leads to « Les ateliers » (a card, by click).
 * Reduced motion: no veil, no lag, no planes; the door is a card; the drawings are finished and the hand-over is a
 * fade. Copy is visible by default.
 */

const NNBSP = " ";
/** The atelier’s own invitation: the call of its page, word for word from its Trello card (app/ateliers/[slug]/data.ts;
 *  6 Dec. 2026: ateliers.json had drifted from the card for Lancements). */
const ctaOf = (slug: string) => atelierView(slug)?.cta ?? "";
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
  // The last study leads to the ateliers: a detail of the stand, its reception counter up close (6 Dec 2026,
  // public/seuil/vues), since the whole stand is already the home’s film and gallery. No shared morph lands here.
  const vue = (ext: "webp" | "avif", m = "") => path(`/seuil/vues/cannelures-jour-fenetre${m}.${ext}`);
  return {
    href: path("/ateliers/"), kind: "ateliers", label: "Voir les ateliers", title: "Les ateliers",
    alt: "Le comptoir d’accueil du stand de la Maison vu de près : ses cannelures, son plateau rouge et le monogramme.",
    src: vue("webp"), avif: vue("avif"), srcMobile: vue("webp", "-m"), avifMobile: vue("avif", "-m"),
    width: 1600, height: 1067, mobileWidth: 1050, mobileHeight: 700,
  };
}

export default function Etude({ slug }: { slug: EtudeSlug }) {
  const root = useRef<HTMLElement>(null);
  const item = studies.find(s => s.slug === slug)!;
  const index = ETUDE_ORDER.indexOf(slug);
  const shared = "tirage-" + slug;
  const note = notes[slug];
  const offer = offres.find(o => o.slug === item.workshop);
  // Only the four offers are ateliers (Trello, 1 Dec 2026). The printed identity belongs to the common ground,
  // « votre marque » (/marque/): the old /ateliers/identite/ is no page any more (Vercel only redirects it).
  const marque = reperes.find(r => r.slug === "marque")!;
  const discipline = offer?.label ?? crumbOf(marque);
  const disciplineHref = offer ? atelierPath(item.workshop) : path("/marque/");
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

    /* ── The door (R3): the next study’s card opens to full bleed, then remains an explicit link ── */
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
        if (nowOpen !== open) {
          open = nowOpen;
          stage.toggleAttribute("data-open", open);
          win.toggleAttribute("inert", !open);
        }
        const e = glide(p / OPEN);
        // The door’s label leaves on its own clock as the card starts to open (never a half-faded line on a still),
        // capped by the opening so the growing window never meets it.
        headWant(p < 0.02);
        headCap = 1 - clamp01((p - 0.02) / 0.16);
        headRender();
        scrim.style.opacity = clamp01((p - 0.7) / 0.2).toFixed(3);
        show(p >= 0.86);
        if (open) {
          // (jury, 6 Dec: square corners and a 2–7 px rim at the end of the opening) The window reaches full bleed a
          // little before the end of the glide, whose long tail kept a thin rim for a quarter of the scroll; the image’s
          // zoom keeps the whole curve. The radius follows the widest margin the window still leaves, never less than
          // twice it, so the window stays visibly rounded until it is full bleed.
          const er = Math.min(1, e / 0.985);
          const rect = lerpRect(card, new DOMRect(0, 0, W, H), er);
          const m = Math.max(0, rect.left, rect.top, W - rect.right, H - rect.bottom);
          const rad = Math.min(R, Math.max(R * (1 - er), 2 * m));
          const z = ZOOM + (1 - ZOOM) * e;
          win.style.clipPath = er >= 0.9999 ? "inset(0px round 0px)" : insetFromRect(rect, rad, W, H);
          const fit = coverFit(w0, h0, rect);
          const s = fit.scale * z;
          img.style.transform = `translate3d(${(rect.left + (rect.width - w0 * s) / 2).toFixed(2)}px, ${(rect.top + (rect.height - h0 * s) / 2).toFixed(2)}px, 0) scale(${s.toFixed(5)})`;
        }
      };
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
        st.kill(); reveal.kill(); img.removeEventListener("load", onLoad);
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
        <div className="etude-cover__orientation">
          <a className="t-caption etude-cover__index" href={path("/recherches/")}><span aria-hidden="true">↖</span> Toutes les études</a>
          <p className="t-caption etude-cover__count">Étude de création, {index + 1} sur 3</p>
        </div>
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
          <EtudeRecit key={slug} slug={slug} gesture={item.gesture} usage={item.use} overview={item.alt} />

          <aside className="etude-facts" aria-label={"Fiche de l’étude " + item.name}>
            <div className="etude-facts__sticky">
              {/* The same cartel as the gallery’s (design §5.1): a hairline and stacked labels, no panel. */}
              <dl className="etude-cartel">
                <div><dt className="t-caption">Matières</dt><dd className="t-ui">{item.material}</dd></div>
                <div><dt className="t-caption">{offer ? "Atelier" : "Dans chaque projet"}</dt><dd className="t-ui"><a className="link" href={disciplineHref}>{discipline}</a></dd></div>
                <div><dt className="t-caption">Statut</dt><dd className="t-ui">Étude de création de Maison Mestier</dd></div>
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
            <p className="t-index etude-action__line">{offer ? ctaOf(item.workshop) : "Quel support souhaitez-vous imprimer, et pour quelle occasion ?"}</p>
            <div className="etude-action__row">
              <Pill variant="red" icon="fleche" sceau href={path("/projet/" + (offer ? "?atelier=" + item.workshop : ""))} magnetic
                data-brief-open="" data-brief-atelier={offer ? item.workshop : undefined} aria-haspopup="dialog">{note.action}</Pill>
              <TextLink kind="go" href={disciplineHref}>{offer ? "Voir l’atelier " + discipline : marque.label}</TextLink>
            </div>
          </section>
        </div>
      </div>
    </article>

    {/* 5 · The door: show the next study at full size; the choice to enter is explicit. */}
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
            <a className="etude-door__window" href={door.href} inert tabIndex={-1}
              aria-label={`Ouvrir l’étude : ${door.title}`} data-shared={door.shared} data-chrome-ground="" data-ground="nuit">
              <picture>
                <source media="(max-width: 767px)" type="image/avif" srcSet={door.avifMobile} />
                <source media="(max-width: 767px)" srcSet={door.srcMobile} />
                <source type="image/avif" srcSet={door.avif} />
                {/* data-souffle: at rest the opened picture breathes (globals « le repos »: 1.2 % on `scale`, from its own origin, so no edge shows) */}
                <img className="etude-door__img" src={door.src} alt="" width={door.width} height={door.height} loading="lazy" decoding="async" data-souffle="" />
              </picture>
              <span className="etude-door__scrim" />
            </a>
            {/* The landing frame: the next cover’s own copy, so the route is a cut on the same picture. */}
            <div className="etude-door__land" aria-hidden="true">
              <p className="t-caption"><span className="etude-mask"><span>{door.count}</span></span></p>
              <p className="t-display"><span className="etude-mask"><span>{door.title}</span></span></p>
              <p className="t-ui"><span className="etude-mask"><span>{door.material}</span></span></p>
              <p className="t-caption etude-door__enter">Ouvrir l’étude <span>↗</span></p>
            </div>
          </>}
        </div>
      </div>
    </nav>
  </main>;
}
