"use client";

import { useRef } from "react";
import { EASE, MQ, ScrollTrigger, emit, flight, gsap, lerpRect, onScroll, useMotion } from "../../lib/motion";
import { homeReelMedia, readHomeReel, subscribeHomeReel, usesHomeReel } from "../../lib/motion/homeReel";
import { printFlight, type PrintFlight } from "./passages/empreinte";
import { ACTES } from "./passages/actes";
import { mountOurlet } from "./actes/ourlet";
import { echauffer } from "../../lib/motion/echauffe";
import { volEcran, type VolEcran } from "./actes/vol-ecran";
import { TextLink } from "../global/ui";
import { TIRAGES } from "./theatre/tirages";
import "./gallery.css";

/*
 * « Études de création » on the home: « Trois fenêtres » (6 Dec, late). Three windows cut in the night, one per
 * study, across the whole width. The study you look at opens and takes the stage, the two others recede: under the
 * pointer or a keyboard focus on large screens (the windows share the width, the photograph keeps its size and the
 * window only uncovers more of it); on phones and upright tablets the windows hang one under the other and the one at
 * the reading line comes up to full light. One gesture on entry: the photographs settle into their windows as the
 * sheet rises (scroll-driven, both directions). All of it is CSS (gallery.css): no script runs for the windows.
 *   In    the night sheet rises over « Nos essentiels » with its lacquered hem (« L'ourlet », actes/ourlet.ts): no
 *         photograph flies between the two rooms any more, the composition is whole as soon as it is on screen.
 *   Out   L'empreinte's photograph lifts out of its window into the boutique screen ([data-dock-target="ecran-produit"],
 *         Offre.tsx) while the white table rises over the night: its edge, rounded like every rising sheet (the
 *         lisière, gallery.css), climbs the screen with the scroll; the two grounds never mix (6 Dec, late: the old
 *         night → porcelain light crossed a muddy grey at mid-course). Phones: the photograph slips under that edge,
 *         to come out in the screen's picture (actes/vol-ecran.ts).
 * Reduced motion: equal windows, still; a focus or the pointer only dims the two others; no flight.
 */

const NNBSP = " ";   // (the narrow no-break space before « : », never a line break there)
/* The photograph's drawn width (gallery.css): an open window's --ev-large on large screens (≈ 46 % of the width, the
   3 % breath included; the content stops at 1728 px), the whole column on upright tablets. Phones take the portrait
   masters. With the 1280 / 1920 variants (theatre/tirages.ts) a 1x screen decodes a quarter of the 2560 master. */
const SIZES = "(min-width: 1920px) 900px, (min-width: 1024px) 47vw, 92vw";
const HONEST = `Des études de création${NNBSP}: elles montrent une manière de faire, pas un projet livré.`;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Smoothstep on [0, 1]: every fade of this room eases in and out, none is a straight ramp. */
const smooth01 = (t: number) => { const v = clamp01(t); return v * v * (3 - 2 * v); };
const glide = (t: number) => (gsap.parseEase(EASE.glide) as (v: number) => number)(clamp01(t));
/** Distance between two rects (0 when they overlap). */
const gap = (a: DOMRect, b: DOMRect) => Math.max(0, a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
/** How deep two rects overlap (0 when they only touch). */
const depth = (a: DOMRect, b: DOMRect) =>
  Math.max(0, Math.min(Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)));

export default function Gallery() {
  const root = useRef<HTMLElement>(null);

  useMotion(root, ({ mm, reduce, scope }) => {
    const boundary = scope.querySelector<HTMLElement>("[data-boundary='etudes-numerique']")!;
    const honest = scope.querySelector<HTMLElement>(".etudes-honest")!;
    // (the words' own box: the block's padding is night, the print may pass over it)
    const honestText = honest.querySelector<HTMLElement>("p") ?? honest;
    // L'empreinte's own caption, under its window: the photograph leaving the window passes over it, so it steps aside
    const lastCap = scope.querySelector<HTMLElement>(".ev-item:last-child .ev-legende");
    const last = scope.querySelector<HTMLElement>(".ev-item:last-child .ev-fenetre")!;
    const cleanups: (() => void)[] = [];

    /* ── « L'ourlet »: the act, on the lacquered hem of the night sheet that rises over « Nos essentiels ». ── */
    cleanups.push(mountOurlet(scope, reduce));

    /* ── The three photographs are fetched and decoded a screen and a half before the sheet arrives: never on the
       frame where a window first shows (2560 px masters, measured 6 Dec: up to 400 ms of raster on a cold pass). ── */
    let decoded = false;
    const near = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting || decoded) return;
      decoded = true;
      scope.querySelectorAll<HTMLImageElement>(".ev-img").forEach(img => {
        if (img.loading === "lazy") img.loading = "eager";
        img.decode?.().catch(() => {});
      });
      near.disconnect();
    }, { rootMargin: "150% 0px" });
    near.observe(scope);
    cleanups.push(() => near.disconnect());

    /* ── « L'échauffement » (lib/motion/echauffe.ts): each photograph, scaled in its window under the rounded clip (its
       entry gesture), cost a cold GPU 70–160 ms as the windows arrived: two frozen frames, measured 6 Dec. The pictures
       are fetched and decoded in one quiet moment long before, then a copy of the three windows (no captions, no
       links) is drawn in another, the photographs scaled as on their entry. Reduced motion has no gesture: no bill. ── */
    const liste = scope.querySelector<HTMLElement>(".ev-liste");
    if (liste && !reduce) cleanups.push(echauffer({
      at: liste,
      prepare: () => Promise.all(Array.from(scope.querySelectorAll<HTMLImageElement>(".ev-img")).map(img => {
        if (img.loading === "lazy") img.loading = "eager";
        return img.decode?.().catch(() => {});
      })),
      build: host => {
        const r = liste.getBoundingClientRect();
        if (r.top < window.innerHeight * 1.5 || !r.width) return false;
        const ev = document.createElement("div");
        ev.className = "ev";
        ev.style.cssText = `position:absolute;left:${Math.round(r.left)}px;top:0;width:${Math.round(r.width)}px;max-width:none;margin:0;padding:0;`;
        const copy = liste.cloneNode(true) as HTMLElement;
        copy.querySelectorAll(".ev-legende, .ev-hit").forEach(n => n.remove());
        copy.querySelectorAll("[data-shared]").forEach(n => n.removeAttribute("data-shared"));
        copy.querySelectorAll<HTMLElement>(".ev-img").forEach((img, i) => {
          img.style.animation = "none"; img.style.transform = "scale(1.04)"; img.style.willChange = "transform";
          // (one of them receded, as under a hand: a photograph drawn at .34 is another program)
          if (i === 1) img.style.opacity = ".34";
        });
        ev.appendChild(copy);
        host.appendChild(ev);
      },
    }));

    /* ── The hand, not the page (jury, 6 Dec): a window opens, and the two others recede, for a pointer that moves in the
       list (.ev-liste[data-survol], gallery.css). A scroll that brought a window under a resting pointer opened it by
       itself (with its shift of layout); a scroll now hands the windows back until the hand moves again. Focus keeps
       its own way; touch has no hover. ── */
    if (liste) {
      let hx = NaN, hy = NaN, survol = false;
      const intent = (e: PointerEvent) => {
        if (e.pointerType === "touch") return;
        if (Number.isNaN(hx)) { hx = e.clientX; hy = e.clientY; return; }
        if (survol || Math.abs(e.clientX - hx) + Math.abs(e.clientY - hy) < 3) return;
        survol = true;
        liste.setAttribute("data-survol", "");
      };
      const calm = () => {
        hx = hy = NaN;
        if (!survol) return;
        survol = false;
        liste.removeAttribute("data-survol");
      };
      liste.addEventListener("pointermove", intent, { passive: true });
      liste.addEventListener("pointerleave", calm);
      const offScroll = onScroll(() => { if (survol || !Number.isNaN(hx)) calm(); });
      cleanups.push(() => {
        liste.removeEventListener("pointermove", intent); liste.removeEventListener("pointerleave", calm);
        offScroll(); liste.removeAttribute("data-survol");
      });
    }

    /* ── The two grounds stay whole (6 Dec, late): the night is the night to its last pixel, and the white table of
       « Du papier à l'écran » rises over it as a sheet (the lisière at the foot of this section, gallery.css, then the
       numérique itself). No shared colour, so no frame is ever a grey between the two; the header turns on the
       lisière's own ground (data-ground="jour"), where the white really is. ── */
    const numerique = document.querySelector<HTMLElement>(".numerique");
    // The honest line stays on its night; it steps aside only while the print flies past it.
    let honestFly = 1;
    const honestState = () => { honest.style.opacity = honestFly >= .999 ? "" : honestFly.toFixed(3); };
    cleanups.push(() => honest.style.removeProperty("opacity"));
    if (reduce) return () => cleanups.forEach(c => c());

    /* ── A slight magnet (large screens, a mouse): the photograph of the open window leans toward the pointer (6 px
       across, 4 px up and down, inside a 3 % breath of scale that keeps its edges covered) and comes back to rest when
       the pointer leaves, or when the photograph starts its flight. Eased in time (τ 160 ms), one loop that runs only
       while a photograph is still moving; the opening of the windows itself stays in CSS. ── */
    const list = scope.querySelector<HTMLElement>(".ev-liste");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 1024px)");
    type Lean = { x: number; y: number; k: number; tx: number; ty: number; tk: number };
    const leans = new Map<HTMLElement, Lean>();
    let leaning: HTMLElement | null = null, leanRaf = 0, leanT = 0;
    const leanTick = (now: number) => {
      leanRaf = 0;
      const f = 1 - Math.exp(-Math.min(64, now - (leanT || now - 16.7)) / 160);
      leanT = now;
      let moving = false;
      leans.forEach((l, pic) => {
        l.x += (l.tx - l.x) * f; l.y += (l.ty - l.y) * f; l.k += (l.tk - l.k) * f;
        const still = Math.abs(l.tx - l.x) < .03 && Math.abs(l.ty - l.y) < .03 && Math.abs(l.tk - l.k) < .002;
        if (still) { l.x = l.tx; l.y = l.ty; l.k = l.tk; } else moving = true;
        if (still && !l.tk) { pic.style.removeProperty("transform"); leans.delete(pic); return; }
        pic.style.transform = `translate3d(${l.x.toFixed(2)}px, ${l.y.toFixed(2)}px, 0) scale(${(1 + .03 * l.k).toFixed(4)})`;
      });
      if (moving) leanRaf = requestAnimationFrame(leanTick); else leanT = 0;
    };
    const leanTo = (pic: HTMLElement, tx: number, ty: number, tk: number) => {
      const l = leans.get(pic) ?? { x: 0, y: 0, k: 0, tx: 0, ty: 0, tk: 0 };
      l.tx = tx; l.ty = ty; l.tk = tk; leans.set(pic, l);
      leanRaf ||= requestAnimationFrame(leanTick);
    };
    const rest = () => { if (leaning) leanTo(leaning, 0, 0, 0); leaning = null; };
    const onLean = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !fine.matches || scope.hasAttribute("data-flying")) return rest();
      const win = (e.target as Element | null)?.closest<HTMLElement>(".ev-fenetre");
      const pic = win?.querySelector<HTMLElement>("picture");
      if (!win || !pic) return rest();
      if (leaning && leaning !== pic) leanTo(leaning, 0, 0, 0);
      leaning = pic;
      const r = win.getBoundingClientRect();
      leanTo(pic, clamp(((e.clientX - r.left) / r.width - .5) * 12, -6, 6), clamp(((e.clientY - r.top) / r.height - .5) * 8, -4, 4), 1);
    };
    list?.addEventListener("pointermove", onLean, { passive: true });
    list?.addEventListener("pointerleave", rest);
    cleanups.push(() => {
      list?.removeEventListener("pointermove", onLean); list?.removeEventListener("pointerleave", rest);
      cancelAnimationFrame(leanRaf);
      leans.forEach((_, pic) => pic.style.removeProperty("transform")); leans.clear();
    });

    /* ── « L’empreinte devient écran »: the last photograph of the room flies into the boutique screen; its surface
       turns print → screen on the way, only while it moves (passages/empreinte.ts; phones: actes/vol-ecran.ts; plain
       without WebGL). (The daylight beam that came up over the night before the ground turned is gone with the
       shared light: a white light screened over the night was another grey.) ───────────── */
    let fl: ReturnType<typeof flight> | PrintFlight | VolEcran | null = null;
    let started = false, dead = false, nearing = false;
    // false once the print flight is known to be impossible here (no WebGL, the picture failed): the plain flight then
    let printable = true;
    let dock: HTMLElement | null = null;
    const phoneNow = () => window.matchMedia(MQ.mobile).matches;
    const target = () => Array.from(document.querySelectorAll<HTMLElement>('[data-dock-target="ecran-produit"]'))
      .find(el => { const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4; }) ?? null;
    const isPrint = (f: typeof fl): f is PrintFlight => !!f && "warm" in f;
    const idleCall = (fn: () => void) => typeof requestIdleCallback === "function" ? requestIdleCallback(fn, { timeout: 1500 }) : window.setTimeout(fn, 240);
    const idleCancel = (id: number) => { if (typeof cancelIdleCallback === "function") cancelIdleCallback(id); else window.clearTimeout(id); };
    let ahead = 0, tries = 0, lastP = 0;
    /* ── Made ahead, never on a frame of the scroll (6 Dec, late; Film's measure: a cold first flight cost one
       300–600 ms frame, then 11.7 ms of texture upload in the frame): while the room approaches, in idle moments, the
       print flight is built, its picture decoded off the main thread and uploaded one texture per idle moment, its
       shaders compiled (off the main thread where the browser can), one frame drawn off screen (passages/
       empreinte.ts). The reel's listener only sets the flight's progress. Large screens only: phones fly in the DOM
       (a newly exposed WebGL canvas can paint transparent in WebKit). ── */
    const schedule = (force = false) => {
      if (!ahead && !dead && printable && !phoneNow() && (nearing || force)) ahead = idleCall(prepare);
    };
    const release = () => {
      fl?.kill(); fl = null; dock = null;
      lastCap?.style.removeProperty("opacity");
      if (started) emit("mm:dock", { target: "ecran-produit", phase: "land" });
      started = false;
      scope.removeAttribute("data-flying");
      schedule();
    };
    const ends = (t: HTMLElement) => ({
      rS: parseFloat(getComputedStyle(t).borderTopLeftRadius) || parseFloat(getComputedStyle(scope).getPropertyValue("--r-s")) || 16,
      R: parseFloat(getComputedStyle(last).borderTopLeftRadius) || 24,
      onLand: () => emit("mm:dock", { target: "ecran-produit", phase: "land" }),
      onLeave: () => emit("mm:dock", { target: "ecran-produit", phase: "leave" }),
    });
    const buildPrint = (t: HTMLElement) => {
      const { rS, R, onLand, onLeave } = ends(t);
      dock = t;
      // (the screen it lands on is the one the reel's frame found last: a new one is followed, the flight not remade)
      const made = printFlight(last, () => (dock ?? t).getBoundingClientRect(), { ease: glide, radius: [R, rS], onLand, onLeave });
      fl = made;
      if (!made) { dock = null; printable = false; }
      return made;
    };
    // Phones, and larger screens without WebGL: the DOM flights, made as the pass begins (they measure the window then).
    const buildDom = (t: HTMLElement) => {
      if (!last.querySelector("img")?.naturalWidth) return;
      const { rS, R, onLand, onLeave } = ends(t);
      dock = t;
      const rect = () => t.getBoundingClientRect();
      // Phones: the photograph, seen on the night, slips under the white sheet and comes out as the screen's picture,
      // filling it from the top: no word is ever covered, it never thins into grains (actes/vol-ecran.ts).
      if (phoneNow() && numerique) fl = volEcran(last, t, () => numerique.getBoundingClientRect().top, { ease: glide, radius: [R, rS], onLand, onLeave });
      // without WebGL on larger screens the photograph flies plain, beside the copy column
      fl ??= flight(last, rect, { radius: [R, rS], onLand, onLeave });
    };
    const prepare = () => {
      ahead = 0;
      if (dead || phoneNow() || !printable || (fl && !isPrint(fl))) return;
      if (!fl) {
        const t = target();
        if (!t || !last.querySelector("img")?.naturalWidth) return;
        tries = 0;
        // (made in the middle of a pass, it learns where the pass is: it stays on the ground to its end)
        buildPrint(t)?.set(lastP);
      }
      if (!isPrint(fl)) return;
      if (fl.warm()) { if (!fl.ok()) { printable = false; release(); } return; }
      if (++tries < 240) ahead = idleCall(prepare);
    };
    const fly = (progress: number) => {
      const t = progress > 0 ? target() : null;
      // a print flight follows a new screen, and is kept above its start (made ahead, it is never made on a pass);
      // the DOM flights are released, as before
      if (dock && t && dock !== t && isPrint(fl)) dock = t;
      else if (dock && dock !== t && !(t === null && isPrint(fl))) release();
      const p = t ? progress : 0;
      lastP = p;
      if (t && !fl) {
        if (phoneNow() || !printable) buildDom(t);
        else schedule(true);   // not made yet: made in the next idle moment; this pass stays on the ground
      }
      fl?.set(p);
      // the print flight takes off only once all of it is ready (passages/empreinte.ts): until then the photograph is
      // in its window and the screen keeps its own picture (no « start »)
      const airborne = !!fl && (!isPrint(fl) || fl.airborne());
      if (started && (!t || !airborne)) { started = false; emit("mm:dock", { target: "ecran-produit", phase: "land" }); }
      honestFly = 1;
      let capFly = 1;
      if (p > 0 && p < 1 && t && airborne) {
        const r = lerpRect(last.getBoundingClientRect(), t.getBoundingClientRect(), glide(p));
        honestFly = smooth01((gap(r, honestText.getBoundingClientRect()) - 8) / 32);
        // (it starts right on the caption's edge: only a true overlap counts)
        if (lastCap) capFly = 1 - smooth01((depth(r, lastCap.getBoundingClientRect()) - 2) / 22);
        if (!started) { started = true; emit("mm:dock", { target: "ecran-produit", phase: "start" }); }
        emit("mm:dock", { target: "ecran-produit", phase: "fly", p, top: r.top, bottom: r.bottom, left: r.left, right: r.right });
      }
      // its caption steps aside only while the photograph crosses it, and is back as it passes
      if (lastCap) { const v = capFly >= .999 ? "" : capFly.toFixed(3); if (lastCap.style.opacity !== v) lastCap.style.opacity = v; }
      scope.toggleAttribute("data-flying", p > 0);
      if (p > 0) rest();
      honestState();
    };
    const approach = new IntersectionObserver(([entry]) => {
      nearing = !!entry?.isIntersecting;
      if (!nearing || ahead || fl) return;
      const img = last.querySelector("img");
      if (img?.complete && img.naturalWidth) schedule();
      else img?.addEventListener("load", () => { if (!fl) schedule(); }, { once: true });
    }, { rootMargin: "120% 0px" });
    approach.observe(scope);
    cleanups.push(() => { dead = true; approach.disconnect(); if (ahead) idleCancel(ahead); ahead = 0; });
    // Without the home reel: the boundary's own travel from the bottom to the top of the viewport.
    const syncFlight = () => {
      const top = boundary.getBoundingClientRect().top;
      fly(top <= 1 ? 1 : top >= innerHeight - 1 ? 0 : clamp01(1 - top / Math.max(1, innerHeight)));
    };
    const print = last.querySelector("img");
    mm.add({ shared: homeReelMedia, all: "all" }, () => {
      if (usesHomeReel(scope)) {
        let previousPaper = -1;
        const stop = subscribeHomeReel(frame => {
          const p = frame.paper < .001 ? 0 : frame.paper > .999 ? 1 : frame.paper;
          if (p === previousPaper && (p === 0 || p === 1)) return;
          previousPaper = p;
          fly(p);
        });
        const loaded = () => fly(readHomeReel()?.paper ?? 0);
        print?.addEventListener("load", loaded);
        return () => { stop(); print?.removeEventListener("load", loaded); release(); };
      }
      const watch = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) window.addEventListener("scroll", syncFlight, { passive: true });
        else window.removeEventListener("scroll", syncFlight);
        syncFlight();
      }, { rootMargin: "100% 0px" });
      watch.observe(boundary);
      print?.addEventListener("load", syncFlight);
      ScrollTrigger.addEventListener("refresh", syncFlight);
      return () => {
        watch.disconnect(); window.removeEventListener("scroll", syncFlight);
        ScrollTrigger.removeEventListener("refresh", syncFlight);
        print?.removeEventListener("load", syncFlight); release();
      };
    });

    return () => cleanups.forEach(c => c());
  }, []);

  return <section ref={root} id="etudes" className="etudes sheet-rise" data-section="etudes" data-hour="nuit"
    data-chrome-ground="" data-ground="nuit" aria-labelledby="etudes-titre">
    {/* « L'ourlet »: the lacquered hem of the night sheet, the act written on it (passages/actes.ts); decorative. */}
    <div className="etudes-ourlet" aria-hidden="true">
      <p className="etudes-acte"><i>{ACTES.etudes.n}</i><b>·</b><span>{ACTES.etudes.title}</span></p>
    </div>

    {/* « Trois fenêtres »: one window per study; the photograph is a pointer alias of « Voir l'étude » (the one link
        per study that keys and screen readers meet, described by the study's name). */}
    <div className="ev">
      <header className="ev-tete">
        <h2 className="ev-titre t-statement" id="etudes-titre"><span className="ev-no" aria-hidden="true">03</span>Études de création</h2>
        <p className="ev-ligne t-lead">Des recherches de la Maison, avant tout projet de fabrication.</p>
      </header>
      <ol className="ev-liste" role="list">
        {TIRAGES.map((t, k) => {
          const id = "ev-" + t.slug;
          return <li key={t.slug} className="ev-item">
            <figure className="ev-fenetre" data-shared={"tirage-" + t.slug}>
              <picture>
                <source media="(max-width: 767px)" type="image/avif" srcSet={t.p.avif}/>
                <source media="(max-width: 767px)" srcSet={t.p.webp}/>
                <source type="image/avif" srcSet={t.scene.set.avif} sizes={SIZES}/>
                <img className="ev-img" src={t.scene.webp} srcSet={t.scene.set.webp} sizes={SIZES} alt={t.alt} width={t.scene.w} height={t.scene.h}
                  loading="lazy" decoding="async" draggable={false}/>
              </picture>
              <a className="ev-hit" href={t.href} tabIndex={-1} aria-hidden="true" data-cursor-label="Voir l’étude"/>
            </figure>
            <div className="ev-legende">
              <p className="t-caption ev-compte">Étude de création, {k + 1} sur {TIRAGES.length}</p>
              <h3 className="ev-nom t-index" id={id} data-shared-title={"tirage-" + t.slug}>{t.name}</h3>
              <p className="t-caption ev-matiere">{t.discipline}<span aria-hidden="true"> · </span>{t.material}</p>
              <p className="ev-phrase">{t.line}</p>
              <p className="ev-go"><TextLink kind="go" href={t.href} aria-describedby={id} data-magnetic="0.16">Voir l’étude</TextLink></p>
            </div>
          </li>;
        })}
      </ol>
    </div>

    <div className="etudes-honest"><p className="t-body">{HONEST}</p></div>
    {/* The white table's edge, rising over the night (gallery.css; phones: the numérique's own overlap, offre.css).
        A real element with its ground, so the header turns where the white is. */}
    <div className="etudes-lisiere" data-chrome-ground="" data-ground="jour" aria-hidden="true"/>
    <div className="etudes-boundary" data-boundary="etudes-numerique" aria-hidden="true"/>
  </section>;
}
