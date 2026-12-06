"use client";

// « Du papier à l’écran » (§4.5), « L’épreuve » (Papier & Projet, 6 Dec 2026). The copy beside a bench where the three
// prototypes, printed as proofs on one strip of vergé, run under a screen frame: paper outside, light inside
// (components/trace/papier/Bande.tsx). The page’s own scroll moves the strip, 1:1: nothing is pinned, nothing is
// copied. On desktop the screen lights up as the section arrives (a line of light rises from its foot, scrubbed),
// while L’empreinte flies into the boutique’s product picture (`[data-dock-target="ecran-produit"]`, Gallery.tsx).
// The prototype control follows the page under the screen; a choice glides there. The last proof stays under the
// screen while « Le dernier trait » (passages/dernier-trait.ts) writes the Maison’s M on it and opens the red room.
//
// Reduced motion: the three stills in flow (no bench, no passage).
import { useEffect, useRef, useState } from "react";
import { path } from "../../lib/maison";
import { MQ, scrollToTarget, useMotion } from "../../lib/motion";
import { echauffer } from "../../lib/motion/echauffe";
import { Pill, Segmented } from "../global/ui";
import { Devices, MODES, examples, type Mode } from "../pavillon/DigitalShowcase";
import { Banc } from "./papier/Bande";
import "../pavillon/digital-showcase.css";
import "./offre.css";

type DockDetail = {
  target?: string; phase?: "start" | "clear" | "cover" | "land" | "leave" | "fly";
  /** "fly" (Gallery.tsx, every frame of L’empreinte’s flight): the card's rect in viewport px. */
  top?: number; bottom?: number; left?: number; right?: number;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (t: number) => { const v = clamp01(t); return v * v * (3 - 2 * v); };

export function OffreDigitale() {
  const root = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<Mode>("store");
  /** Phones: the phone layouts under a phone frame. */
  const [compact, setCompact] = useState(false);
  const go = useRef<((m: Mode) => void) | null>(null);
  const prototypes = path("/ateliers/digital/#prototypes");

  useEffect(() => {
    const m = window.matchMedia(MQ.mobile);
    const set = () => setCompact(m.matches);
    set();
    m.addEventListener("change", set);
    return () => m.removeEventListener("change", set);
  }, []);

  // The proofs are printed before they arrive: two screens ahead, the strip's pictures load and decode at once (a lazy
  // picture would show its empty well under the screen for a frame or two).
  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      io.disconnect();
      el.querySelectorAll<HTMLImageElement>(".pp-bande img").forEach(img => {
        if (img.loading === "lazy") img.loading = "eager";
        img.decode?.().catch(() => {});
      });
    }, { rootMargin: "200% 0px 200% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [compact]);

  // « L’échauffement » (lib/motion/echauffe.ts): the optics (the veil’s backdrop filter and masks, the reflets’ screen
  // blend, the frame’s shadows) cost a cold GPU 250–450 ms the first time a browser ever draws them, which froze the
  // scroll about a screen before the section; drawn once, they cost nothing (measured, 6 Dec). A copy at the bench’s
  // own size (on a large area the backdrop filter takes another path: a small copy left a third of the bill) is drawn
  // once in a quiet moment, long before the section, mid-light-up (the hole half open, the front’s line of light on).
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    return echauffer({
      at: el,
      build: host => {
        const src = el.querySelector<HTMLElement>(".pp-optique");
        const banc = el.querySelector<HTMLElement>(".pp-banc");
        // no bench drawn (reduced motion, small tablets) or already within reach: nothing to prepare
        if (!src || !banc || !src.getClientRects().length || el.getBoundingClientRect().top < window.innerHeight * 1.5) return false;
        const r = banc.getBoundingClientRect();
        const box = document.createElement("div");
        box.className = "pp-banc";
        if (banc.hasAttribute("data-compact")) box.setAttribute("data-compact", "");
        box.style.cssText = `position:absolute;left:${Math.round(r.left)}px;top:0;width:${Math.round(r.width)}px;height:100%;background:var(--verge);`;
        const copy = src.cloneNode(true) as HTMLElement;
        copy.querySelector(".pp-seg")?.remove();
        copy.removeAttribute("data-holo");
        copy.setAttribute("data-holo-on", "");
        copy.style.setProperty("--pp-front", "40px");
        copy.style.setProperty("--pp-front-on", "1");
        copy.style.setProperty("--hx", "50%");
        copy.style.setProperty("--hy", "50%");
        box.appendChild(copy);
        host.appendChild(box);
      },
    });
  }, []);

  useMotion(root, ({ ScrollTrigger, mm, reduce, scope }) => {
    const q = (s: string) => Array.from(scope.querySelectorAll<HTMLElement>(s));

    /* ── L’empreinte lands on the product image: hidden while the clone flies, shown on the landing frame ── */
    let flying = false, inside = false;
    const target = () => q('[data-dock-target="ecran-produit"]').find(el => el.getBoundingClientRect().width > 0);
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
      flying = d.phase === "start" || d.phase === "leave" || d.phase === "cover";
      applyFlight();
    };
    window.addEventListener("mm:dock", onDock);
    const past = ScrollTrigger.create({
      trigger: scope, start: "top top+=1", end: "max",
      onToggle: self => { inside = self.isActive; applyFlight(); },
    });
    inside = past.isActive;

    /* ── The proof under the screen: the page whose box holds the screen's middle names the prototype; a choice
       glides to its page, its top on the screen's top. Read at refresh only, and from the strip's gaps (the last
       page sticks under the screen during the passage: its own box would lie about where it lies in the flow). ── */
    const banc = q(".pp-banc")[0];
    const cadre = q(".pp-cadre")[0];
    const marks = [...q(".pp-amorce"), ...q(".pp-entre")];
    let top = 0, mid = 0;
    const tops: number[] = [];
    const measure = () => {
      if (!cadre || !cadre.offsetHeight) return;
      top = cadre.offsetTop;
      mid = top + cadre.offsetHeight / 2;
      const y = window.scrollY;
      marks.forEach((el, i) => { tops[i] = el.getBoundingClientRect().bottom + y; });
    };
    measure();
    ScrollTrigger.addEventListener("refreshInit", measure);
    const triggers = reduce ? [] : marks.slice(1).map((el, k) => ScrollTrigger.create({
      trigger: el, start: () => `bottom ${mid}px`, end: "max",
      onToggle: self => setMode(MODES[self.isActive ? k + 1 : k]),
    }));
    go.current = (m: Mode) => {
      const i = MODES.indexOf(m);
      setMode(m);
      if (reduce || !cadre?.offsetHeight || tops[i] === undefined) return;
      scrollToTarget(tops[i] - top + 1, { duration: 0.9, cut: false, focus: false });
    };

    if (!reduce && banc) {
      mm.add("(min-width: 1024px)", () => {
        // While the embossed photograph travels, the copy settles on the same scroll playhead. (The value is written
        // on the copy itself, its one reader: a custom property set on the section would restyle the whole strip.)
        const copyEl = q(".numerique-copy")[0] ?? scope;
        let lastEntry = -1;
        const entry = (raw: number) => {
          const p = Math.round(smooth(raw) * 1000);
          if (p === lastEntry) return;
          lastEntry = p;
          copyEl.style.setProperty("--paper-entry", (p / 1000).toFixed(3));
        };
        const copy = ScrollTrigger.create({
          trigger: scope, start: "top 70%", end: "top 18%",
          onUpdate: self => entry(self.progress), onRefresh: self => entry(self.progress),
        });
        scope.setAttribute("data-paper-entry", "");
        entry(copy.progress);

        // « L’allumage »: the screen lights up as the bench rises into place. The proof is already printed under it
        // (ink on vergé); a line of light rises from the screen's foot and the page takes its colour behind it, ahead
        // of the frame, so the screen is whole and lit a little before L’empreinte lands (the section's top at the
        // viewport's top). The front moves in viewport px (eased in and out), from the screen's place read at refresh.
        // (Written on the optics, where its three readers are: veil, reflet, the frame's line; never on the strip.)
        const optique = q(".pp-optique")[0] ?? banc;
        let E = 0, eh = 0, H = 1, lastFront = "";
        const size = () => { E = cadre?.offsetTop ?? 0; eh = cadre?.offsetHeight ?? 0; H = window.innerHeight; };
        const light = (p: number) => {
          const bancTop = H * (1 - p);
          const front = H - (H - E) * smooth((p - 0.4) / 0.6);
          const off = Math.min(eh, Math.max(0, front - (bancTop + E)));
          const on = clamp01(Math.min(off, eh - off) / 28);
          const key = off.toFixed(1) + "|" + on.toFixed(2);
          if (key === lastFront) return;
          lastFront = key;
          optique.style.setProperty("--pp-front", off.toFixed(1) + "px");
          optique.style.setProperty("--pp-front-on", on.toFixed(2));
        };
        const allume = ScrollTrigger.create({
          trigger: banc, start: "top bottom", end: "top top",
          onUpdate: self => light(self.progress),
          onRefresh: self => { size(); light(self.progress); },
        });
        size();
        banc.setAttribute("data-allume", "");
        light(allume.progress);
        return () => {
          copy.kill(); allume.kill();
          scope.removeAttribute("data-paper-entry"); copyEl.style.removeProperty("--paper-entry");
          banc.removeAttribute("data-allume"); optique.style.removeProperty("--pp-front"); optique.style.removeProperty("--pp-front-on");
        };
      });
    }

    return () => {
      go.current = null;
      past.kill();
      triggers.forEach(t => t.kill());
      ScrollTrigger.removeEventListener("refreshInit", measure);
      window.removeEventListener("mm:dock", onDock);
      const t = target();
      if (t) t.style.visibility = "";
    };
  }, [compact]);

  const choose = (v: string) => {
    const m = v as Mode;
    if (go.current) go.current(m);
    else setMode(m);
  };
  const seg = (cls: string) => <Segmented className={cls} label="Choisir un prototype" value={mode} onChange={choose}
    options={MODES.map(m => ({ value: m, label: examples[m].label }))}/>;

  return <section className="numerique" data-section="numerique" data-hour="jour" aria-labelledby="numerique-title" ref={root}>
    <span id="offre-web" className="numerique-anchor" aria-hidden="true"/>
    <div className="numerique-scene wrap">
      <div className="numerique-copy-wrap">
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
          <hr className="gaufrage-trait numerique-fil" aria-hidden="true"/>
          <Pill className="numerique-action" href={prototypes} variant="red" icon="fleche" magnetic>Voir les prototypes</Pill>
          <p className="sr-only" aria-live="polite">{examples[mode].label + " : " + examples[mode].heading}</p>
        </div>
      </div>
      <Banc mode={mode} compact={compact} seg={seg("numerique-seg numerique-seg--phone")}/>
    </div>
    {/* Reduced motion: the three stills in flow (§5.7) */}
    <div className="numerique-stills wrap">
      {MODES.map(m => <figure key={m} className="numerique-still">
        <Devices mode={m} only={m} className="ds-devices--still"/>
        <figcaption><span className="t-title">{examples[m].label}</span><span className="t-body t-2">{examples[m].heading}</span></figcaption>
      </figure>)}
    </div>
  </section>;
}
