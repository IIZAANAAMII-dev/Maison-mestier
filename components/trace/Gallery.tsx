"use client";

import { useRef, type CSSProperties } from "react";
import { EASE, MQ, ScrollTrigger, emit, flight, gsap, lerpRect, useMotion } from "../../lib/motion";
import { homeReelMedia, readHomeReel, subscribeHomeReel, usesHomeReel } from "../../lib/motion/homeReel";
import { printFlight, type PrintFlight } from "./passages/empreinte";
import { ACTES } from "./passages/actes";
import { echauffer } from "../../lib/motion/echauffe";
import { volEcran, type VolEcran } from "./actes/vol-ecran";
import { TextLink } from "../global/ui";
import { TIRAGES } from "./theatre/tirages";
import "./gallery.css";

/*
 * « Études de création » on the home (6 Dec evening, after the Awwwards review: « Vasi »).
 *   In    « La nuit tombe »: no sheet rises over « Nos essentiels » any more. The vergé of the chapter goes on into
 *         this section and turns to night over a screen of scroll (.etudes-crepuscule, gallery.css): no edge, no
 *         hem, no grey screen (at every moment the screen holds the paper above and the night below).
 *   Plates « Planches »: one plate of night per study, full bleed, the photograph large and its caption beside it
 *         (under it on phones). Each plate comes up over the one before and holds while it is read; the one beneath
 *         recedes a little and dims under a veil, the next one's photograph settles and its name rises in its line.
 *         All of it is CSS (sticky plates and scroll-driven animations, gallery.css): both directions replay it and
 *         no script runs on the scroll. Keyboard: a link of a plate that is covered brings its plate back on top.
 *   Out   L'empreinte's photograph lifts out of its window into the boutique screen ([data-dock-target="ecran-produit"],
 *         Offre.tsx) while the white table rises over the night: its edge, rounded like every rising sheet (the
 *         lisière, gallery.css), climbs the screen with the scroll; the two grounds never mix. Phones: the photograph
 *         slips under that edge, to come out in the screen's picture (actes/vol-ecran.ts).
 * Reduced motion and short screens: the plates in flow, one under the other, still; no flight.
 */

const NNBSP = " ";   // (the narrow no-break space before « : », never a line break there)
/* The photograph's drawn width (gallery.css): on large screens the plate's wide column (≈ 56 % of the width; the
   content stops at 1728 px), the whole column on upright tablets. Phones take the portrait masters. With the
   1280 / 1920 variants (theatre/tirages.ts) a 1x screen decodes a quarter of the 2560 master. */
const SIZES = "(min-width: 1920px) 1040px, (min-width: 1024px) 56vw, 92vw";
const HONEST = `Des études de création${NNBSP}: elles montrent une manière de faire, pas un projet livré.`;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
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
    // L'empreinte's own caption, beside its photograph: the photograph leaving the plate passes over it, so it steps aside
    const lastCap = scope.querySelector<HTMLElement>(".ev-item:last-child .ev-legende");
    const last = scope.querySelector<HTMLElement>(".ev-item:last-child .ev-fenetre")!;
    const liste = scope.querySelector<HTMLElement>(".ev-liste");
    const cleanups: (() => void)[] = [];

    /* ── The three photographs are fetched and decoded a screen and a half before the plates arrive: never on the
       frame where a plate first shows (2560 px masters, measured 6 Dec: up to 400 ms of raster on a cold pass). ── */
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
       entry gesture), cost a cold GPU 70–160 ms the first time it was drawn: frozen frames as a plate came up. The
       pictures are fetched and decoded in one quiet moment long before, then a copy of the three windows (no caption,
       no link), at their own size and laid over one another, is drawn in another, the photographs scaled as on their
       entry. Reduced motion has no gesture: no bill. ── */
    if (liste && !reduce) cleanups.push(echauffer({
      at: liste,
      prepare: () => Promise.all(Array.from(scope.querySelectorAll<HTMLImageElement>(".ev-img")).map(img => {
        if (img.loading === "lazy") img.loading = "eager";
        return img.decode?.().catch(() => {});
      })),
      build: host => {
        const windows = Array.from(scope.querySelectorAll<HTMLElement>(".ev-fenetre"));
        const r = windows[0]?.getBoundingClientRect();
        if (!r?.width || !r.height || liste.getBoundingClientRect().top < window.innerHeight * 1.5) return false;
        windows.forEach(win => {
          const copy = win.cloneNode(true) as HTMLElement;
          copy.removeAttribute("data-shared");
          copy.querySelectorAll(".ev-hit").forEach(n => n.remove());
          copy.style.cssText = `position:absolute;left:${Math.round(r.left)}px;top:0;width:${Math.round(r.width)}px;height:${Math.round(r.height)}px;margin:0;view-timeline:none;`;
          copy.querySelectorAll<HTMLElement>(".ev-img").forEach(img => {
            img.style.animation = "none"; img.style.transform = "scale(1.04)"; img.style.willChange = "transform";
          });
          host.appendChild(copy);
        });
      },
    }));

    /* ── The keyboard among the plates: the plates beneath stay where they are, under the one on top, so a Tab (or a
       Shift+Tab) onto the link of a covered plate would focus a word nobody sees, and the browser, which finds it in
       view, would not scroll. The page goes to that plate's own place (on top, whole, before the next one comes). ── */
    if (liste) {
      const items = Array.from(liste.querySelectorAll<HTMLElement>(":scope > .ev-item"));
      const onFocus = (e: FocusEvent) => {
        const li = (e.target as Element | null)?.closest<HTMLElement>(".ev-item");
        const k = li ? items.indexOf(li) : -1;
        if (!li || k < 0 || getComputedStyle(li).position !== "sticky") return;
        // the keyboard's focus only: a finger or a mouse pressing a link must find it where it pressed it (6 Dec.,
        // night: a plate still rising jumped 341–595 px under the finger and the tap opened nothing)
        if (!(e.target as Element).matches(":focus-visible")) return;
        const step = liste.offsetHeight / items.length;
        const at = Math.round(liste.getBoundingClientRect().top + window.scrollY + k * step);
        const hold = Math.max(0, step - li.offsetHeight);
        // (« Un seul défilement », 7 Dec, night: a plate lands over its hold now, a quarter of the hold below its place
        // as it reaches the top, gallery.css ev-arrivee; on a phone the link was cut by the screen's foot there. The
        // keyboard takes it where it has landed: from the hold's middle on, a sixteenth of the hold from its place (15 px
        // on a phone), and it goes to 80 % of the hold, within 3 px, the next plate still a fifth of the hold away.)
        if (window.scrollY >= at + hold / 2 && window.scrollY <= at + hold) return;
        window.scrollTo({ top: Math.round(at + .8 * hold), behavior: "instant" });
      };
      liste.addEventListener("focusin", onFocus);
      cleanups.push(() => liste.removeEventListener("focusin", onFocus));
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

    /* ── « L’empreinte devient écran »: the last photograph of the room flies into the boutique screen; its surface
       turns print → screen on the way, only while it moves (passages/empreinte.ts; phones: actes/vol-ecran.ts; plain
       without WebGL). ───────────── */
    let fl: ReturnType<typeof flight> | PrintFlight | VolEcran | null = null;
    let started = false, dead = false, nearing = false;
    // false once the print flight is known to be impossible here (no WebGL, the picture failed): the plain flight then
    let printable = true;
    // true while the phones' flight is the one in hand: it passes under the white sheet, so the copy never steps aside
    let under = false;
    let dock: HTMLElement | null = null;
    const phoneNow = () => window.matchMedia(MQ.mobile).matches;
    const target = () => Array.from(document.querySelectorAll<HTMLElement>('[data-dock-target="ecran-produit"]'))
      .find(el => { const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4; }) ?? null;
    const isPrint = (f: typeof fl): f is PrintFlight => !!f && "warm" in f;
    const isVol = (f: typeof fl): f is VolEcran => !!f && "prime" in f;
    const idleCall = (fn: () => void) => typeof requestIdleCallback === "function" ? requestIdleCallback(fn, { timeout: 1500 }) : window.setTimeout(fn, 240);
    const idleCancel = (id: number) => { if (typeof cancelIdleCallback === "function") cancelIdleCallback(id); else window.clearTimeout(id); };
    let ahead = 0, tries = 0, lastP = 0;
    // the pass in page scroll (px; progress 0 → 1): the reel's own, or the boundary's travel up the viewport
    let reelled = false;
    const paperSpan = (): readonly [number, number] | null => {
      const frame = reelled ? readHomeReel() : null;
      if (frame) return frame.paperTo > frame.paperFrom ? [frame.paperFrom, frame.paperTo] : null;
      const at = boundary.getBoundingClientRect().top + window.scrollY;
      return [at - window.innerHeight, at];
    };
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
      fl?.kill(); fl = null; dock = null; under = false;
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
    // Phones, and larger screens without WebGL: the DOM flights (phones: made ahead, prepareDom below; otherwise as the
    // pass begins, measuring the window then).
    const buildDom = (t: HTMLElement) => {
      if (!last.querySelector("img")?.naturalWidth) return null;
      const { rS, R, onLand, onLeave } = ends(t);
      dock = t;
      const rect = () => t.getBoundingClientRect();
      // Phones: the photograph, seen on the night, slips under the white sheet and comes out as the screen's picture,
      // filling it from the top: no word is ever covered, it never thins into grains (actes/vol-ecran.ts).
      if (phoneNow() && numerique) {
        fl = volEcran(last, t, () => numerique.getBoundingClientRect().top, {
          ease: glide, radius: [R, rS], onLand, onLeave, span: paperSpan,
        });
      }
      under = !!fl;
      // without WebGL on larger screens the photograph flies plain, beside the copy column
      fl ??= flight(last, rect, { radius: [R, rS], onLand, onLeave });
      return fl;
    };
    /* ── Phones: the DOM flight is made ahead as well, in a quiet moment as the room nears, and kept while it is near
       (actes/vol-ecran.ts, « made ahead »): its layer, its pictures and its native fall are laid then, so the pass's
       first frame only draws, in both directions. The screen's own picture is its landing frame: fetched first if it
       still waits its turn. Made on the pass's first frame as before if the quiet moment has not come yet. ── */
    let domAhead = 0;
    const scheduleDom = () => {
      if (!domAhead && !dead && !fl && nearing && phoneNow()) domAhead = idleCall(prepareDom);
    };
    const prepareDom = () => {
      domAhead = 0;
      if (dead || fl || !nearing || !phoneNow() || !numerique) return;
      const t = target();
      if (!t || !last.querySelector("img")?.naturalWidth) return;
      if (t instanceof HTMLImageElement && !(t.complete && t.naturalWidth)) {
        if (t.loading === "lazy") t.loading = "eager";
        t.addEventListener("load", scheduleDom, { once: true });
        return;
      }
      const made = buildDom(t);
      if (isVol(made)) made.prime();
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
      // a print flight follows a new screen, and is kept above its start (made ahead, it is never made on a pass); so
      // is the phones' flight (made ahead too); the plain flight is released, as before
      if (dock && t && dock !== t && isPrint(fl)) dock = t;
      else if (dock && dock !== t && !(t === null && (isPrint(fl) || isVol(fl)))) release();
      const p = t ? progress : 0;
      lastP = p;
      if (t && !fl) {
        if (phoneNow() || !printable) buildDom(t);
        else schedule(true);   // not made yet: made in the next idle moment; this pass stays on the ground
      }
      // every box of this frame is read before the flight writes (read after its writes, each was a layout of the
      // page in every frame of the pass: up to 4.4 ms, phone, CPU ×4, 7 Dec)
      const r = p > 0 && p < 1 && t && fl ? lerpRect(last.getBoundingClientRect(), t.getBoundingClientRect(), glide(p)) : null;
      const honestBox = r ? honestText.getBoundingClientRect() : null;
      const capBox = r && lastCap ? lastCap.getBoundingClientRect() : null;
      fl?.set(p);
      // the print flight takes off only once all of it is ready (passages/empreinte.ts): until then the photograph is
      // in its window and the screen keeps its own picture (no « start »)
      const airborne = !!fl && (!isPrint(fl) || fl.airborne());
      if (started && (!t || !airborne)) { started = false; emit("mm:dock", { target: "ecran-produit", phase: "land" }); }
      honestFly = 1;
      let capFly = 1;
      if (r && honestBox && airborne) {
        honestFly = smooth01((gap(r, honestBox) - 8) / 32);
        // (it starts right on the caption's edge: only a true overlap counts)
        if (capBox) capFly = 1 - smooth01((depth(r, capBox) - 2) / 22);
        if (!started) { started = true; emit("mm:dock", { target: "ecran-produit", phase: "start" }); }
        // (the copy beside the screen steps aside from a photograph that would cross it, never from one under the sheet)
        if (!under) emit("mm:dock", { target: "ecran-produit", phase: "fly", p, top: r.top, bottom: r.bottom, left: r.left, right: r.right });
      }
      // its caption steps aside only while the photograph crosses it, and is back as it passes
      if (lastCap) { const v = capFly >= .999 ? "" : capFly.toFixed(3); if (lastCap.style.opacity !== v) lastCap.style.opacity = v; }
      scope.toggleAttribute("data-flying", p > 0);
      honestState();
    };
    const approach = new IntersectionObserver(([entry]) => {
      nearing = !!entry?.isIntersecting;
      if (phoneNow()) {
        // phones: made ahead while the room is near, let go once it is far (its fall then leaves the page's scroll)
        if (!nearing) { if (isVol(fl) && (lastP === 0 || lastP === 1)) release(); return; }
        const img = last.querySelector("img");
        if (img?.complete && img.naturalWidth) scheduleDom();
        else img?.addEventListener("load", scheduleDom, { once: true });
        return;
      }
      if (!nearing || ahead || fl) return;
      const img = last.querySelector("img");
      if (img?.complete && img.naturalWidth) schedule();
      else img?.addEventListener("load", () => { if (!fl) schedule(); }, { once: true });
    }, { rootMargin: "120% 0px" });
    approach.observe(scope);
    cleanups.push(() => {
      dead = true; approach.disconnect();
      for (const id of [ahead, domAhead]) if (id) idleCancel(id);
      ahead = domAhead = 0;
    });
    // Without the home reel: the boundary's own travel from the bottom to the top of the viewport.
    const syncFlight = () => {
      const top = boundary.getBoundingClientRect().top;
      fly(top <= 1 ? 1 : top >= innerHeight - 1 ? 0 : clamp01(1 - top / Math.max(1, innerHeight)));
    };
    const print = last.querySelector("img");
    mm.add({ shared: homeReelMedia, all: "all" }, () => {
      if (usesHomeReel(scope)) {
        reelled = true;
        let previousPaper = -1;
        const stop = subscribeHomeReel(frame => {
          const p = frame.paper < .001 ? 0 : frame.paper > .999 ? 1 : frame.paper;
          if (p === previousPaper && (p === 0 || p === 1)) return;
          previousPaper = p;
          fly(p);
        });
        const loaded = () => fly(readHomeReel()?.paper ?? 0);
        print?.addEventListener("load", loaded);
        return () => { stop(); print?.removeEventListener("load", loaded); release(); reelled = false; };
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

  return <section ref={root} id="etudes" className="etudes" data-section="etudes" data-hour="nuit"
    data-chrome-ground="" data-ground="nuit" aria-labelledby="etudes-titre">
    {/* « La nuit tombe »: the vergé of « Nos essentiels » turns to night over a screen of scroll; decorative. Its
        light half is a ground of its own, so the header keeps its ink while the paper is under it. */}
    <div className="etudes-crepuscule" aria-hidden="true">
      <div className="etudes-crepuscule__jour" data-chrome-ground="" data-ground="jour"/>
    </div>

    <div className="ev">
      <header className="ev-tete">
        <p className="ev-acte" aria-hidden="true"><i>{ACTES.etudes.n}</i><b>·</b><span>{ACTES.etudes.title}</span></p>
        <h2 className="ev-titre t-statement" id="etudes-titre">Études de création</h2>
        <p className="ev-ligne t-lead">Des recherches de la Maison, avant tout projet de fabrication.</p>
      </header>
      {/* « Planches »: one plate per study; the photograph is a pointer alias of « Voir l'étude » (the one link per
          study that keys and screen readers meet, described by the study's name). */}
      <ol className="ev-liste" role="list" style={{ "--ev-n": TIRAGES.length } as CSSProperties}>
        {TIRAGES.map((t, k) => {
          const id = "ev-" + t.slug;
          // (each plate's grid area runs to the end of the list: it stays stuck under the ones that come after it)
          return <li key={t.slug} className="ev-item" style={{ gridRow: `${k + 1} / -1` }}>
            <div className="ev-planche">
              <div className="ev-planche__in">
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
                  <div className="ev-texte">
                    <h3 className="ev-nom t-lit" id={id} data-shared-title={"tirage-" + t.slug}><span className="ev-nom__ligne">{t.name}</span></h3>
                    <p className="t-caption ev-matiere">{t.discipline}<span aria-hidden="true"> · </span>{t.material}</p>
                    <p className="ev-phrase">{t.line}</p>
                    <p className="ev-go"><TextLink kind="go" href={t.href} aria-describedby={id} data-magnetic="0.16">Voir l’étude</TextLink></p>
                  </div>
                </div>
              </div>
              {/* the night that falls on a plate as the next one comes over it (gallery.css) */}
              <i className="ev-voile" aria-hidden="true"/>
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
