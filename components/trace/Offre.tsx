"use client";

// « Du papier à l’écran » (§4.5). Owner: ateliers. (« Huit ateliers » is the curved gallery of
// components/trace/galerie/Galerie.tsx, direction §9.16.)
//
// Du papier à l’écran: « Le carton gaufré devient écran. » A pinned scene in three thirds: a browser window
// (P−1) and a phone over its lower-left corner (P+1.5) show the three prototypes; inside the screens the real
// page scrolls under the scroll. The segmented control follows the scroll and a click glides to its third.
// L’empreinte flies into the boutique’s product image (`[data-dock-target="ecran-produit"]`, études’ flight).
//
// Reduced motion: the numérique shows its three stills in flow.
import { useEffect, useRef, useState } from "react";
import { path } from "../../lib/maison";
import { MQ, depthScene, lineDelays, scrollToTarget, splitText, useMotion } from "../../lib/motion";
import { Pill, Segmented } from "../global/ui";
import { Devices, MODES, examples, type Mode } from "../pavillon/DigitalShowcase";
import { TRAIT_SVH } from "./passages/dernier-trait";
import "../pavillon/digital-showcase.css";
import "./offre.css";

// « Huit ateliers » now lives in components/trace/galerie/Galerie.tsx (direction §9.16, the curved 3D gallery).

type DockDetail = {
  target?: string; phase?: "start" | "clear" | "cover" | "land" | "leave" | "fly";
  /** "fly" (Gallery.tsx, every frame of L’empreinte’s flight): the card's rect in viewport px. */
  top?: number; bottom?: number; left?: number; right?: number;
};

/* ───────────────────────────────────── « Du papier à l’écran » ───────────────────────────────────── */

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function OffreDigitale() {
  const root = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<Mode>("store");
  const [dock, setDock] = useState<"browser" | "phone">("browser");
  const go = useRef<((m: Mode) => void) | null>(null);
  const prototypes = path("/ateliers/digital/#prototypes");

  // The boutique’s product image that receives L’empreinte: the browser’s on desktop and tablets, the phone’s on phones.
  useEffect(() => {
    const m = window.matchMedia(MQ.mobile);
    const set = () => setDock(m.matches ? "phone" : "browser");
    set();
    m.addEventListener("change", set);
    return () => m.removeEventListener("change", set);
  }, []);

  useMotion(root, ({ gsap, ScrollTrigger, mm, reduce, scope }) => {
    const q = (s: string) => Array.from(scope.querySelectorAll<HTMLElement>(s));

    /* ── L’empreinte lands on the product image: hidden while the clone flies, shown on the landing frame ── */
    let flying = false, inside = false;
    const target = () => scope.querySelector<HTMLElement>('[data-dock-target="ecran-produit"]');
    // The flight ends when this section's top meets the viewport top: from there on the image is always shown.
    const applyFlight = () => {
      const t = target();
      if (t) t.style.visibility = flying && !inside ? "hidden" : "";
    };
    // Nothing covers the copy (phones, tablets: the card flies down through the column): while the flying card's
    // rect comes within 16 px of the thread line or the title, they step aside (.12 s) and come back (.32 s).
    const guarded = q(".numerique-thread, .numerique-title");
    const veil = (d: DockDetail) => {
      const near = d.phase === "fly" && d.top !== undefined && guarded.some(el => {
        const r = el.getBoundingClientRect();
        return d.top! < r.bottom + 16 && d.bottom! > r.top - 16 && d.left! < r.right && d.right! > r.left;
      });
      guarded.forEach(el => el.toggleAttribute("data-veil", near));
    };
    const onDock = (e: Event) => {
      const d = (e as CustomEvent<DockDetail>).detail;
      if (d?.target !== "ecran-produit") return;
      veil(d);
      if (d.phase === "fly") return;
      flying = d.phase !== "land";
      applyFlight();
    };
    window.addEventListener("mm:dock", onDock);
    const past = ScrollTrigger.create({
      trigger: scope, start: "top top+=1", end: "max",
      onToggle: self => { inside = self.isActive; applyFlight(); },
    });
    inside = past.isActive;

    // Hovering a device scrolls its page by 24 px (.6 s mm-out, CSS).
    const frames = q(".numerique-stage .ds-browser, .numerique-stage .ds-phone");
    const peekOn = (e: Event) => { if (window.matchMedia(MQ.fine).matches) (e.currentTarget as HTMLElement).setAttribute("data-peek", ""); };
    const peekOff = (e: Event) => (e.currentTarget as HTMLElement).removeAttribute("data-peek");
    frames.forEach(f => { f.addEventListener("pointerenter", peekOn); f.addEventListener("pointerleave", peekOff); });

    let fadeIo: IntersectionObserver | null = null;
    if (reduce) {
      // Reduced motion (direction §9.23): no flight, no pin; the chapter's copy crossfades in once as it arrives
      // (.6 s, Web Animations), after the night's clean edge
      const copy = scope.querySelector<HTMLElement>(".numerique-copy");
      if (copy && copy.getBoundingClientRect().top > window.innerHeight) {
        copy.style.opacity = "0";
        fadeIo = new IntersectionObserver(entries => {
          if (!entries.some(e => e.isIntersecting)) return;
          fadeIo?.disconnect();
          copy.style.removeProperty("opacity");
          copy.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: "cubic-bezier(.2,.7,.2,1)" });
        }, { rootMargin: "0px 0px -15% 0px" });
        fadeIo.observe(copy);
      }
    }
    if (!reduce) {
      /* ── Copy: resolves as the ground passes 50 % on its way to day (T03), so the title is legible through
         the flight instead of a dead grey band; the thread line rises in the title’s mask, 60 ms ahead ── */
      const thread = q(".numerique-thread")[0];
      const title = q(".numerique-title")[0];
      const rest = q(".numerique-copy > :not(.numerique-title):not(.numerique-thread)");
      const splitThread = thread ? splitText(thread) : null;
      const split = title ? splitText(title) : null;
      const tl = gsap.timeline({ paused: true });
      if (splitThread) tl.fromTo(splitThread.inners, { yPercent: 125 }, { yPercent: 0, duration: 1.1, ease: "mm-out" }, 0);
      if (split) tl.fromTo(split.inners, { yPercent: 125 }, { yPercent: 0, duration: 1.1, ease: "mm-out", stagger: lineDelays(split, 0.08) }, 0.06);
      const restTl = gsap.timeline({ paused: true })
        .fromTo(rest, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: "mm-out", stagger: 0.08 }, 0.2);
      const tablet = () => window.matchMedia(MQ.tablet).matches;
      const st = ScrollTrigger.create({
        // desktop: on the light's midpoint (the header flips on the same frame), never ink over a ground still dark
        trigger: scope, start: "top 50%", end: "max",
        onEnter: () => { tl.timeScale(1).play(); if (!tablet()) restTl.timeScale(1).play(); },
        onLeaveBack: () => { tl.timeScale(1.6).reverse(); if (!tablet()) restTl.timeScale(1.6).reverse(); },
      });
      // phones and tablets: the copy is in flow above the pin and L’empreinte flies down through it, so the
      // chapeau and the link wait until the card has landed below them (the title alone shows the light turn)
      const stRest = ScrollTrigger.create({
        trigger: scope, start: () => (tablet() ? "top 22%" : "top 56%"), end: "max",
        onEnter: () => { if (tablet()) restTl.timeScale(1).play(); },
        onLeaveBack: () => { if (tablet()) restTl.timeScale(1.6).reverse(); },
      });
      if (st.isActive) { tl.progress(1); if (!tablet()) restTl.progress(1); }
      if (stRest.isActive && tablet()) restTl.progress(1);

      /* ── The pin: three thirds; the screens scroll; the segmented control follows ── */
      mm.add("(min-width: 0px)", () => {
        const track = q(".numerique-track")[0];
        const stage = q(".numerique-stage")[0];
        if (!track || !stage) return;
        const depth = depthScene(stage, { mode: "pin", pointer: true });
        const bar = q(".numerique-seg-bar")[0];
        const frameScreens = (m: Mode) => q(`.numerique-stage .ds-screen[data-screen="${m}"]`);
        const pages = new Map<HTMLElement, { page: HTMLElement; max: number }>();
        const measure = () => {
          q(".numerique-stage .ds-screen").forEach(s => {
            const page = s.querySelector<HTMLElement>(".ds-page");
            if (!page) return;
            const prev = page.style.transform;
            page.style.transform = "";
            pages.set(s, { page, max: Math.max(0, page.scrollHeight - s.clientHeight) });
            page.style.transform = prev;
          });
        };
        let idx = 0;
        const swap = (to: number) => {
          const from = idx;
          idx = to;
          setMode(MODES[to]);
          const dir = to > from ? 1 : -1;
          for (const frame of q(".numerique-stage .ds-browser__screen, .numerique-stage .ds-phone__screen")) {
            const screens = Array.from(frame.querySelectorAll<HTMLElement>(".ds-screen"));
            const prev = screens.find(s => s.dataset.screen === MODES[from]);
            const next = screens.find(s => s.dataset.screen === MODES[to]);
            if (!next) continue;
            screens.forEach(s => { if (s !== next && s !== prev) { gsap.killTweensOf(s); s.removeAttribute("data-on"); s.style.zIndex = "0"; s.style.removeProperty("clip-path"); } });
            if (prev) prev.style.zIndex = "1";
            next.setAttribute("data-on", ""); next.style.zIndex = "2";
            gsap.fromTo(next, { clipPath: dir > 0 ? "inset(100% 0% 0% 0%)" : "inset(0% 0% 100% 0%)" }, {
              clipPath: "inset(0% 0% 0% 0%)", duration: 0.7, ease: "mm-out", overwrite: true,
              onComplete: () => { if (prev && idx !== from) prev.removeAttribute("data-on"); gsap.set(next, { clearProps: "clipPath" }); },
            });
          }
        };
        // « Le dernier trait »: the pin's last --np-fin of travel holds the table still (the prototypes have ended)
        const fin = () => scope.hasAttribute("data-trait-suite") ? ((window.matchMedia(MQ.mobile).matches ? TRAIT_SVH.phone : TRAIT_SVH.desk) * window.innerHeight) / 100 : 0;
        let travel = 1;
        const update = (raw: number) => {
          const f = fin();
          const p = f > 0 ? clamp01((raw * travel) / Math.max(1, travel - f)) : raw;
          const i = Math.min(2, Math.floor(p * 3));
          if (i !== idx) swap(i);
          const t = clamp01((p * 3 - i - 0.14) / 0.72);   // each prototype holds at its top, then at its bottom
          for (const s of frameScreens(MODES[i])) {
            const m = pages.get(s);
            if (m) m.page.style.transform = m.max ? `translate3d(0, ${(-t * m.max).toFixed(2)}px, 0)` : "";
          }
          depth.setProgress(p - 0.5);
          // phones and tablets: the segmented bar leaves over the last 8 % of the pin, before the red sheet
          // reaches it (it is never sliced by the sheet’s edge); it returns on the way up
          if (bar) {
            const o = 1 - clamp01((p - 0.92) / 0.08);
            bar.style.opacity = o < 1 ? o.toFixed(3) : "";
            bar.style.transform = o < 1 ? `translate3d(0, ${(8 * (1 - o)).toFixed(2)}px, 0)` : "";
            bar.style.visibility = o <= 0 ? "hidden" : "";
          }
        };
        measure();
        const pin = ScrollTrigger.create({
          trigger: track, start: "top top", end: "bottom bottom", invalidateOnRefresh: true,
          onUpdate: self => update(self.progress),
          onRefresh: self => { travel = Math.max(1, self.end - self.start); measure(); update(self.progress); },
        });
        travel = Math.max(1, pin.end - pin.start);
        go.current = (m: Mode) => {
          const i = MODES.indexOf(m);
          const y = pin.start + (pin.end - pin.start - fin()) * (i / 3 + 0.06);
          scrollToTarget(y, { duration: 0.9, cut: false, focus: false });
        };
        update(pin.progress);
        return () => {
          go.current = null;
          depth.destroy();
          if (bar) { bar.style.opacity = ""; bar.style.transform = ""; bar.style.visibility = ""; }
          pages.forEach(({ page }) => { page.style.transform = ""; });
          q(".numerique-stage .ds-screen").forEach(s => { s.toggleAttribute("data-on", s.dataset.screen === "store"); s.style.removeProperty("z-index"); s.style.removeProperty("clip-path"); });
        };
      });
    }

    return () => {
      fadeIo?.disconnect();
      scope.querySelector<HTMLElement>(".numerique-copy")?.style.removeProperty("opacity");
      past.kill();
      window.removeEventListener("mm:dock", onDock);
      frames.forEach(f => { f.removeEventListener("pointerenter", peekOn); f.removeEventListener("pointerleave", peekOff); });
      const t = target();
      if (t) t.style.visibility = "";
    };
  }, []);

  const choose = (v: string) => {
    const m = v as Mode;
    if (go.current) go.current(m);
    else setMode(m);
  };
  const seg = (cls: string) => <Segmented className={cls} label="Choisir un prototype" value={mode} onChange={choose}
    options={MODES.map(m => ({ value: m, label: examples[m].label }))}/>;

  return <section className="numerique" data-section="numerique" data-hour="jour" aria-labelledby="numerique-title" ref={root}>
    <span id="offre-web" className="numerique-anchor" aria-hidden="true"/>
    <div className="numerique-scene">
      <div className="numerique-copy-wrap wrap">
        <div className="numerique-copy">
          {/* the thread (§9.9); the chapeau no longer repeats it */}
          <p className="t-caption numerique-thread">Le carton gaufré devient une fiche produit.</p>
          <h2 id="numerique-title" className="t-statement numerique-title">Du papier à l’écran.</h2>
          <p className="t-lead numerique-lead">Trois prototypes de la Maison&#8239;: une boutique, un site vitrine et une application de suivi de projet.</p>
          {seg("numerique-seg numerique-seg--desk")}
          <div className="numerique-meta" key={mode}>
            <p className="t-title numerique-meta__heading">{examples[mode].heading}</p>
            <ul className="numerique-meta__list">
              {examples[mode].features.map(feat => <li key={feat} className="t-caption numerique-meta__item">{feat}</li>)}
            </ul>
          </div>
          <hr className="gaufrage-trait" style={{ marginBlock: "18px", maxWidth: "240px" }}/>
          <Pill href={prototypes} variant="red" icon="fleche" magnetic>Voir les prototypes</Pill>
          <p className="sr-only" aria-live="polite">{examples[mode].label + "\u202f: " + examples[mode].heading}</p>
        </div>
      </div>
      <div className="numerique-track">
        <div className="numerique-stage" data-depth-scene="pin">
          <div className="wrap numerique-stage-grid">
            <div className="numerique-devices" data-holo="" data-mode={mode} aria-hidden="true">
              <Devices mode={mode} screen="store" dock={dock} planes={[-1, 1.5]} className="ds-devices--home"/>
            </div>
          </div>
          <div className="numerique-seg-bar">{seg("numerique-seg numerique-seg--phone")}</div>
        </div>
      </div>
      {/* Reduced motion: the three stills in flow (§5.7) */}
      <div className="numerique-stills wrap">
        {MODES.map(m => <figure key={m} className="numerique-still">
          <Devices mode={m} only={m} className="ds-devices--still"/>
          <figcaption><span className="t-title">{examples[m].label}</span><span className="t-body t-2">{examples[m].heading}</span></figcaption>
        </figure>)}
      </div>
    </div>
  </section>;
}
