"use client";

/*
 * « La galerie, un monde » (gallery v3, owner: ateliers · spec /v4/galerie-monde/spec.md, completing direction §9.16,
 * §9.20, §9.22). The four ateliers of the Trello (lib/offres.ts: Salons, Digital, Lieux, Lancements; the savoir-faire
 * in support of them are not cards of the carousel) on a ring of eight places in the home's one WebGL world, each atelier
 * twice round it (components/trace/monde/galerie.ts): « La rotonde blanche », entered by « La porte ».
 *
 *   Landing   « Replier » folds the stand film into the door (the stand's last view, columns 7–12): card 0, flat,
 *             pixel for pixel. The thread, « Huit ateliers. » and the chapeau stand on the left.
 *   Entry     the page is a wall and the door is its opening: the eye goes forward through its red lacquer reveal
 *             (90 svh on desktop, 64 on phones). The head leaves (e ≥ .09); the white wall of the hall lights up
 *             through the door (.gx-salle); « bam »: the reveal leaves the frame and the bars open (e .34 → .50); the
 *             lacquer track pours out under the ring as a tide; the other cards drop out of their points and land;
 *             the front ones develop; the name rises on the wall (e ≥ .80); the copy arrives on the lacquer (e ≥ .93).
 *   Ring      one atelier at the front: its name on the far wall (ink on white, behind the far points), its family,
 *             its plain line and « Ouvrir l’atelier » on the lacquer (ivory), « n / 4 » and the index on the right.
 *             The turn is liquid (one flow signal L, exactly 0 at rest); the name changes only once |L| < .25. Hover a
 *             card: 2 % closer, one light sweep, its depth opens toward the pointer; a side card shows its name in the
 *             glass label. Click the front card or the pill: the card unbends and flies to the atelier page.
 *   Exit      the copy, the index and the name leave (x .04); the eye rises; the points fall as drops into the
 *             lacquer, which floods the floor; the half bars bring « IV · Ce que nous promettons »; the last frame is
 *             the ground of « Nos essentiels » rising over it (the hold, --gx-hold).
 * Phones use the same rotonde. If the renderer retires, the visible métier transfers to a native horizontal carousel.
 * Reduced motion, no WebGL world (gates, fallback), a phone on its side, no script: the flat strip of the four ateliers
 * in the rotonde's colours (white to porcelain, a lacquer band carrying the index); the landing composition is kept.
 *
 * The progress hook: on section.gx, data-gx-phase ("avant" · "entree" · "anneau" · "sortie" · "apres"), data-gx-ring
 * while the ring is formed, --gx-entry / --gx-exit / --gx-out (0 → 1), --gx-pied (the wall's foot, px); the window
 * event « mm:galerie » { mode, phase, entry, exit, out, u, active, liquid } on every change.
 * The dock contract (SequenceMotion.tsx): [data-dock-target="ateliers"] (desktop) and "ateliers-mobile" (phones) are
 * static spans in the section's flow at the door's rect; mm:dock phases hide the door until « land ».
 */
import { offres } from "../../../lib/offres";
import { useRef, type CSSProperties } from "react";
import { atelierPath, path } from "../../../lib/maison";
import { atelierAction, atelierFamilies, atelierPlate, atelierThread } from "../../../lib/pavillon";
import { MQ, claimScroll, lineDelays, onScrollClaim, scrollToTarget, splitText, useMotion, type MotionTools } from "../../../lib/motion";
import { homeCardY, homeReelMedia, readHomeReel, subscribeHomeReel, usesHomeReel, type HomeReelFrame } from "../../../lib/motion/homeReel";
import { isMondeFallback, mondeCapable, onMondeState } from "../monde/gate";
import { headerGround } from "../passages/cinema";
import { Pill } from "../../global/ui";
import type { Monde, StageHandle } from "../monde/monde";
import type { Galerie as GL, GRect } from "../monde/galerie";
import { Folio, mountFolio } from "./Folio";
import { gxWriter } from "./lecteurs";
import "./galerie.css";

/** The carousel: the four ateliers of the Trello, in its order (Salons → Digital → Lieux → Lancements; the hero's stand
 *  lands in the first card). The savoir-faire that support every project are explained in the ateliers' pages, never as
 *  cards here (cahier Trello du 1er déc. 2026). */
const ORDER: string[] = offres.map(o => o.slug);
const N = ORDER.length;
/** The family line names each card (« Atelier 2 sur 4 »); the count beside the arrows is the card's place in the index
 *  under it (« 2 / 4 »), so it always follows the visible card. */
const threadOf = (k: number) => atelierThread(ORDER[k]);
/** The index's one group (its caption shows under the flat strip): the name lib/pavillon.ts gives the four. */
const FAMILY = atelierFamilies.find(f => f.slugs.includes(ORDER[0]))?.name ?? "Les quatre ateliers";
const DESSIN: Record<string, string> = {
  salons: "/dessins/atelier-stands.svg", digital: "/dessins/atelier-digital.svg",
  lieux: "/dessins/atelier-ephemere.svg", lancements: "/dessins/atelier-evenement.svg",
};
/** The score, in svh of scroll (spec §3): the entry (the door becomes the ring), one step per atelier, the exit. */
const SCORE = { desk: { entry: 90, step: 28, exit: 60 }, phone: { entry: 48, step: 21, exit: 48 } } as const;
type Score = (typeof SCORE)[keyof typeof SCORE];
const travelOf = (s: Score) => s.entry + (N - 1) * s.step + s.exit;

const photoOf = (slug: string, phone: boolean) => path(phone ? atelierPlate[slug].windowMobile.webp : atelierPlate[slug].window.webp);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

type DockDetail = { target?: string; phase?: "start" | "clear" | "cover" | "land" | "leave" };
type Box = { left: number; top: number; right: number; bottom: number };
const meets = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
function textBox(el: HTMLElement): Box | null {
  const range = document.createRange();
  range.selectNodeContents(el);
  let box: Box | null = null;
  for (const r of Array.from(range.getClientRects())) {
    if (r.width < 1 || r.height < 1) continue;
    box = box ? { left: Math.min(box.left, r.left), top: Math.min(box.top, r.top), right: Math.max(box.right, r.right), bottom: Math.max(box.bottom, r.bottom) }
      : { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  }
  range.detach();
  return box;
}
function dockClip(): Box | null {
  const w = document.querySelector<HTMLElement>(".seuil-window");
  if (!w) return null;
  const b = w.getBoundingClientRect();
  const m = /inset\(([^)]*)\)/.exec(getComputedStyle(w).clipPath || "");
  if (!m) return { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
  const v = m[1].split(/\s+round\s+/)[0].trim().split(/\s+/).map(x => parseFloat(x) || 0);
  const [t, r = t, bo = t, l = r] = v;
  return { left: b.left + l, top: b.top + t, right: b.right - r, bottom: b.bottom - bo };
}

function mountRotonde({ gsap, ScrollTrigger, reduce, scope }: MotionTools) {
    const $ = <T extends Element = HTMLElement>(s: string) => scope.querySelector(s) as T | null;
    const $$ = <T extends Element = HTMLElement>(s: string) => Array.from(scope.querySelectorAll<T>(s) as NodeListOf<T>);
    // the per-frame values, on their readers only (lecteurs.ts: on the section they restyled its 263 descendants)
    const gxv = gxWriter(scope);
    const track = $(".gx-track")!, stage = $(".gx-stage")!, canvasBox = $(".gx-canvas")!;
    const doorEl = $<HTMLAnchorElement>(".gx-door")!, doorImg = doorEl.querySelector("img")!, doorSrc = doorEl.querySelector("source");
    const head = $(".gx-head")!, band = $(".gx-band")!, noms = $(".gx-noms")!;
    const rooms = $$(".gx-room"), names = $$(".gx-nom");
    const ix = $$<HTMLAnchorElement>(".gx-band .gx-ix"), chips = $$<HTMLButtonElement>(".gx-chip");
    const stripIx = $$<HTMLAnchorElement>(".gx-strip-foot .gx-ix");
    const hit = $<HTMLAnchorElement>(".gx-hit")!, hitImg = hit.querySelector("img")!;
    const stripList = $(".gx-strip-list");
    const countN = $(".gx-count-n"), bead = $(".gx-bead"), live = $(".gx-live"), indexNav = $(".gx-band .gx-index");
    const guarded = $$("[data-guard]");
    const phoneMQ = window.matchMedia(MQ.mobile);
    const score = () => phoneMQ.matches ? SCORE.phone : SCORE.desk;
    const fine = window.matchMedia(MQ.fine);
    const cleanups: (() => void)[] = [];
    const on = (t: EventTarget, type: string, fn: (e: Event) => void, o?: AddEventListenerOptions) => {
      t.addEventListener(type, fn, o);
      cleanups.push(() => t.removeEventListener(type, fn, o));
    };

    /* ── The mode: the world (default) or the flat strip (reduced motion, gates, fallback, a phone on its side) ── */
    const shared = usesHomeReel(scope);
    scope.toggleAttribute("data-gx-shared", shared);
    let reel = shared ? readHomeReel() : null;
    const cap = mondeCapable();
    const lowWide = window.innerHeight < 520 && !phoneMQ.matches;
    let mode: "monde" | "plat" = !reduce && cap.ok && !isMondeFallback() && !lowWide ? "monde" : "plat";
    if (mode === "plat" && (phoneMQ.matches || shared)) {
      const dispose = mountFolio(scope);
      return () => { dispose(); scope.removeAttribute("data-gx-shared"); };
    }
    scope.dataset.gx = mode;
    const dockFrame = $("[data-dock-frame]")!;
    const firstSrc = photoOf(ORDER[0], true);
    if (phoneMQ.matches) {
      dockFrame.dataset.src = firstSrc;
      dockFrame.dataset.index = "0";
      doorSrc?.setAttribute("srcset", firstSrc);
      doorEl.href = atelierPath(ORDER[0]);
      window.dispatchEvent(new CustomEvent("mm:gallerycard", { detail: { src: firstSrc, index: 0 } }));
    }
    let dead = false;

    /* ── Metrics (on refresh, never per frame) ──────────────────────────────────────────────────────────── */
    let trackTop = 0, trackH = 1, stageH = 1, W = 1, H = 1, holdPx = 0, barH = 0, barClear = 0;
    const holdProbe = $(".gx-holdp"), gapProbe = $(".gx-gapp");
    let door: GRect | null = null;
    let box: GRect = { x: 0, y: 0, w: 1, h: 1 };
    /** The first card's rest in the formed ring (the world's lens, monde/galerie.ts), once its module is here. */
    let restOf: typeof import("../monde/galerie").frontRest | null = null;
    let copyBox: GRect | null = null, nameBox: GRect | null = null;
    const dockEl = () => phoneMQ.matches ? dockFrame : $(".gx-dock--l");
    const rel = (r: DOMRect, s: DOMRect): GRect => ({ x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height });
    function measure() {
      const r = track.getBoundingClientRect();
      trackTop = (phoneMQ.matches && !shared ? scope.getBoundingClientRect().top + track.offsetTop : r.top) + window.scrollY;
      trackH = track.offsetHeight;
      stageH = stage.offsetHeight;
      holdPx = holdProbe ? holdProbe.offsetHeight : 0;
      W = stage.clientWidth; H = stage.clientHeight;
      const sr = stage.getBoundingClientRect(), d = dockEl()?.getBoundingClientRect();
      const origin = shared ? sr : scope.getBoundingClientRect();
      door = d && d.width > 40 ? rel(d, origin) : null;
      if (door && !shared && phoneMQ.matches) door.y = doorEl.offsetTop;
      // the ring's box (spec §9.2): from just under the name's baseline down to the copy block − 48 px (32 on phones); the gutters at the sides
      const phone = phoneMQ.matches;
      const m = phone ? 12 : 24;
      const nom = names[0];
      const fs = nom ? parseFloat(getComputedStyle(nom).fontSize) || 60 : 60;
      const lh = nom ? parseFloat(getComputedStyle(nom).lineHeight) || fs : fs;
      const nb = noms.getBoundingClientRect();
      const lines = phone ? 2 : 1;
      const baseline = nb.top - sr.top + (lines - 1) * lh + lh / 2 + 0.34 * fs;
      // (client review, 1 Dec: air between the name and the front card, never the card touching the name)
      const top = baseline + (phone ? 14 : 22);
      const gap = gapProbe ? gapProbe.offsetHeight : 48;
      const bottom = band.offsetTop - gap;
      box = { x: m, y: top, w: W - 2 * m, h: Math.max(120, bottom - top) };
      nameBox = rel(nb, sr);
      const br = band.getBoundingClientRect();
      copyBox = rel(br, sr);
      // (5 Dec, « pas d'étape Salons ») On the home the door is the first card at its rest in the ring: the film lands
      // its last view there (SequenceMotion reads the slot), the walk in keeps it in place while the ring forms.
      if (shared && restOf && mode === "monde") {
        const rest = restOf(W, H, box, phone, ORDER.length);
        scope.style.setProperty("--gx-rest-x", rest.x.toFixed(1) + "px");
        scope.style.setProperty("--gx-rest-y", rest.y.toFixed(1) + "px");
        scope.style.setProperty("--gx-rest-w", rest.w.toFixed(1) + "px");
        scope.style.setProperty("--gx-rest-h", rest.h.toFixed(1) + "px");
        scope.setAttribute("data-gx-ring-door", "");
        door = rest;
      }
      if (gl && glReady) gxv("--gx-pied", gl.horizon(W, H, box).toFixed(1) + "px");
      const bar = document.querySelector<HTMLElement>(".cine .cine-bar--bas");
      barH = bar ? bar.offsetHeight : 0;
      barClear = Math.max(0, stageH - band.offsetTop - band.offsetHeight - (phone ? 8 : 24));
    }
    function state() {
      const s = score(), T = travelOf(s);
      if (shared && reel) {
        // the reel's ring clock runs over the ateliers' poses, 0 … N − 1 (lib/motion/homeReel.ts): never past the last
        const e = reel.entry, x = reel.exit, ur = Math.min(N - 1, Math.max(0, reel.ring));
        return { e, x, ur, u: e < 1 ? e - 1 : ur + x, active: Math.round(ur), out: reel.plan };
      }
      const travelPx = Math.max(1, trackH - stageH - holdPx);
      const y = clamp01((window.scrollY - trackTop) / travelPx) * T;
      const out = clamp01((window.scrollY - trackTop - travelPx) / Math.max(1, holdPx + stageH));
      const e = clamp01(y / s.entry);
      const ur = Math.min(N - 1, Math.max(0, (y - s.entry) / s.step));
      const x = clamp01((y - s.entry - (N - 1) * s.step) / s.exit);
      const u = e < 1 ? e - 1 : x > 0 ? N - 1 + x : ur;
      const active = e < 1 ? 0 : x > 0 ? N - 1 : Math.round(ur);
      return { y, e, ur, x, u, active, s, T, travelPx, out };
    }
    const yOf = (k: number) => { const absolute = shared ? homeCardY(k) : null; if (absolute !== null) return absolute; const s = score(), T = travelOf(s); return trackTop + ((s.entry + k * s.step) / T) * Math.max(1, trackH - stageH - holdPx); };

    on(scope, "mm:restore-atelier", event => {
      const index = (event as CustomEvent<number>).detail;
      if (mode !== "monde" || !Number.isInteger(index) || index < 0 || index >= N) return;
      measure();
      const y = yOf(index);
      if (Math.abs(y - window.scrollY) > 1) scrollToTarget(y, { immediate: true, focus: false });
    });

    /* ── « Replier »: the stand film folds into the door (desktop) or the first card (phones) ──────────────── */
    let folding = false, cleared = true, docking = false;
    const inFilm = () => scope.getBoundingClientRect().top > (phoneMQ.matches ? 2 : -2);
    function veil() {
      if (shared) return;
      const onF = folding && inFilm();
      const clip = onF ? dockClip() : null;
      for (const el of guarded) {
        let hide = false;
        if (onF) {
          if (!cleared && head.contains(el)) hide = true;
          else if (clip) {
            const t = textBox(el);
            hide = !!t && meets(t, { left: clip.left - 24, top: clip.top - 16, right: clip.right + 24, bottom: clip.bottom + 16 });
          }
        }
        el.toggleAttribute("data-veil", hide);
      }
      doorEl.toggleAttribute("data-docking", docking && inFilm());
    }
    on(window, "mm:dock", e => {
      const d = (e as CustomEvent<DockDetail>).detail;
      if (d?.target !== "ateliers" && d?.target !== "ateliers-mobile") return;
      docking = d.phase !== "land";
      if (d.phase === "start" || d.phase === "cover") { folding = true; cleared = false; }
      if (d.phase === "clear") { folding = true; cleared = true; }
      if (d.phase === "land") { folding = false; cleared = true; }
      if (d.phase === "leave") folding = true;
      veil();
      headPlay();
    });

    /* ── The head: thread, « Huit ateliers. », chapeau (on the landing; it leaves by its masks at e ≥ .09) ──── */
    const thread = $(".gx-thread"), title = $(".gx-title"), lead = $(".gx-lead");
    const headTl = gsap.timeline({ paused: true });
    if (!reduce) {
      const spT = thread ? splitText(thread) : null, spH = title ? splitText(title) : null;
      const desk = !phoneMQ.matches;
      if (spT) headTl.fromTo(spT.inners, { yPercent: 125 }, { yPercent: 0, duration: 1.1, ease: "mm-out" }, 0);
      if (spH) headTl.fromTo(spH.inners, { yPercent: 125 }, { yPercent: 0, duration: 1.1, ease: "mm-out", stagger: lineDelays(spH, desk ? 0.08 : 0.07) }, 0.06);
      if (lead) headTl.fromTo(lead, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: "mm-out" }, 0.24);
      headTl.progress(phoneMQ.matches ? 1 : 0);
    }
    let headPassed = false, headWanted = false, headIn = true;
    function headPlay() {
      if (phoneMQ.matches || shared) { headTl.pause().progress(1); return; }
      const want = headPassed && headIn && (cleared || !folding);
      if (want === headWanted || reduce) return;
      headWanted = want;
      // (out in .78 s: today's timeline reversed, faster)
      if (want) headTl.timeScale(1).play(); else headTl.timeScale(1.55).reverse();
    }
    const headST = shared ? null : ScrollTrigger.create({
      trigger: scope, start: () => (phoneMQ.matches ? "top 88%" : "top 62%"), end: "max",
      onEnter: () => { headPassed = true; headPlay(); }, onLeaveBack: () => { headPassed = false; headPlay(); },
    });
    if (headST?.isActive) { headPassed = true; headWanted = true; headTl.progress(1); }
    cleanups.push(() => headST?.kill());
    if (shared) headTl.pause().progress(1);

    /* ── The names on the wall: one at a time, lines in masks; a name changes only when the liquid has calmed
          (|L| < .25: a flick never strobes names); in 1.1 s mm-out, out .34 s mm-in ─────────────────────────── */
    const nameLines = names.map(el => (!reduce ? splitText(el).inners : [] as HTMLElement[]));
    if (!reduce && mode === "monde") nameLines.forEach(l => gsap.set(l, { yPercent: 115 }));
    let nameShown = -1, nameWant = -1, flowL = 0;
    // (the home reel: the turn is the scroll's own, one card per pose; the name changes with the index and the copy,
    // as soon as the next card is the more frontal one, and waits only through a flick of several cards)
    let fastTurn = false;
    function syncName(force = false) {
      if (nameWant === nameShown) return;
      const hold = shared ? fastTurn : Math.abs(flowL) >= 0.25;
      if (!phoneMQ.matches && !force && nameWant >= 0 && nameShown >= 0 && hold) return;
      const prev = nameShown;
      nameShown = nameWant;
      names.forEach((el, k) => { el.toggleAttribute("data-on", k === nameShown); el.setAttribute("aria-hidden", String(k !== nameShown)); });
      // never two readable names stacked (client review, 1 Dec): a name still leaving from an earlier change is cut
      // at once; the outgoing one leaves in .30 s, and the incoming one starts rising only once it has gone
      names.forEach((el, k) => {
        if (k === prev || k === nameShown || !el.hasAttribute("data-leaving")) return;
        gsap.killTweensOf(nameLines[k]); gsap.set(nameLines[k], { yPercent: 115 }); el.removeAttribute("data-leaving");
      });
      // At the last detent CSS carries this exact title out and back with the
      // print. A second timed reveal would restart after a quick reversal.
      const returningPrint = shared && ((prev < 0 && nameShown === N - 1) || (prev === N - 1 && nameShown < 0));
      if (phoneMQ.matches || returningPrint) {
        if (prev >= 0) gsap.set(nameLines[prev], { yPercent: 115, overwrite: true });
        if (nameShown >= 0) gsap.set(nameLines[nameShown], { yPercent: 0, overwrite: true });
        return;
      }
      if (prev >= 0) {
        const pl = nameLines[prev], pe = names[prev];
        pe.setAttribute("data-leaving", "");
        gsap.to(pl, { yPercent: -110, duration: 0.3, ease: "mm-in", overwrite: true, onComplete: () => pe.removeAttribute("data-leaving") });
      }
      if (nameShown >= 0) gsap.fromTo(nameLines[nameShown], { yPercent: 115 }, { yPercent: 0, duration: 1, ease: "mm-out", delay: prev >= 0 ? 0.32 : 0, stagger: 0.05, overwrite: true });
    }

    /* ── The rooms (family, line, pill) on the lacquer: out .16 s, in .9 s from .36 s; the pill is handed over ── */
    type Room = { el: HTMLElement; rest: HTMLElement[]; go: HTMLElement[] };
    const R: Room[] = rooms.map(el => ({ el, rest: Array.from(el.querySelectorAll<HTMLElement>(".gx-room-fam, .gx-room-line")), go: Array.from(el.querySelectorAll<HTMLElement>(".gx-room-go")) }));
    if (!reduce && mode === "monde") R.forEach(r => gsap.set([...r.rest, ...r.go], { opacity: 0 }));
    let roomShown = -1, roomWant = -1;
    function setRoomA11y(i: number) {
      R.forEach((r, k) => { const v = k === i; r.el.toggleAttribute("data-on", v); r.el.setAttribute("aria-hidden", String(!v)); r.el.inert = !v; });
    }
    function showRoom(i: number, cut = false) {
      if (i === roomWant) return;
      roomWant = i;
      const prev = roomShown >= 0 ? R[roomShown] : null;
      // a flick (the liquid still high), a bar coming back: the leaving copy is withdrawn at once (never two lines
      // crossing a third, never a line under a bar)
      const hurried = cut || Math.abs(flowL) >= 0.25;
      roomShown = i;
      setRoomA11y(i);
      if (phoneMQ.matches) {
        if (prev) gsap.set([...prev.rest, ...prev.go], { opacity: 0, overwrite: true });
        if (i >= 0) gsap.set([...R[i].rest, ...R[i].go], { opacity: 1, y: 0, overwrite: true });
        return;
      }
      if (prev && hurried) {
        prev.el.removeAttribute("data-leaving");
        gsap.set([...prev.rest, ...prev.go], { opacity: 0, overwrite: true });
      } else if (prev) {
        prev.el.setAttribute("data-leaving", "");
        gsap.to(prev.rest, { y: -6, opacity: 0, duration: 0.16, ease: "mm-in", overwrite: true, onComplete: () => prev.el.removeAttribute("data-leaving") });
        if (i < 0) gsap.to(prev.go, { y: -10, opacity: 0, duration: 0.34, ease: "mm-in", overwrite: true, delay: 0.04 });
        else gsap.set(prev.go, { y: 0, opacity: 0, overwrite: true });
      }
      if (i < 0) return;
      const r = R[i];
      r.el.removeAttribute("data-leaving");
      const wait = prev && !hurried;
      gsap.fromTo(r.rest, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: "mm-out", delay: wait ? 0.36 : 0.06, overwrite: true, stagger: 0.06 });
      if (prev) gsap.set(r.go, { y: 0, opacity: 1, overwrite: true });
      else gsap.fromTo(r.go, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: "mm-out", delay: 0.18, overwrite: true });
    }

    /* ── The index, the chips, « n / 4 » (the numeral rolls the turn's way), the bead under the current name ── */
    let activeNow = -1, beadAt = -1;
    /** The bead under the index follows the ring itself (client review, 5 Dec: « l'indicateur doit suivre la carte
     *  visible »): between two names it slides by the turn's own fraction, never a jump at the half-way point. */
    function placeBead(at = beadAt >= 0 ? beadAt : activeNow) {
      if (!bead || !indexNav || at < 0) return;
      beadAt = at;
      const k0 = Math.max(0, Math.min(N - 1, Math.floor(at))), k1 = Math.min(N - 1, k0 + 1), f = at - k0;
      const a0 = ix[k0], a1 = ix[k1];
      if (!a0 || !a1 || !a0.getClientRects().length || !a1.getClientRects().length) return;
      const nr = indexNav.getBoundingClientRect(), r0 = a0.getBoundingClientRect(), r1 = a1.getBoundingClientRect();
      const left = r0.left + (r1.left - r0.left) * f, width = r0.width + (r1.width - r0.width) * f, bottom = r0.bottom + (r1.bottom - r0.bottom) * f;
      bead.style.width = width.toFixed(1) + "px";
      bead.style.transform = `translate3d(${(left - nr.left).toFixed(1)}px, ${(bottom - nr.top - 7).toFixed(1)}px, 0)`;
    }
    function setActive(k: number) {
      if (k === activeNow) return;
      const prev = activeNow;
      activeNow = k;
      // (the arrival head keeps the four ateliers together: the front card's own name is on the wall, its line below)
      ix.forEach((a, i) => { if (i === k) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
      chips.forEach((c, i) => { if (i === k) c.setAttribute("aria-current", "true"); else c.removeAttribute("aria-current"); });
      if (countN) {
        // the card's place in the index beside it (« 2 / 4 » under « Digital »): the count follows the visible card,
        // as the phones' folio does
        countN.textContent = String(k + 1);
        if (prev >= 0 && !reduce) gsap.fromTo(countN, { yPercent: k > prev ? 100 : -100 }, { yPercent: 0, duration: 0.45, ease: "mm-out", overwrite: true });
      }
      gxv("--gx-prog", ((k + 1) / N).toFixed(4));
      placeBead();
      const chip = chips[k];
      const row = chip?.parentElement;
      if (chip && row) {
        // the edges fade only when the row has to scroll (galerie.css): a row that fits is centred, never cut
        const over = row.scrollWidth > row.clientWidth + 2;
        row.toggleAttribute("data-deborde", over);
        if (over) {
          const want = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
          row.scrollTo({ left: Math.max(0, want), behavior: reduce ? "auto" : "smooth" });
        }
      }
      if (!drawing()) swapDoor(k);
    }
    let doorSlug = ORDER[0];
    function swapDoor(k: number) {
      const slug = ORDER[Math.max(0, k)];
      if (slug === doorSlug) return;
      doorSlug = slug;
      doorImg.src = photoOf(slug, false);
      if (doorSrc) doorSrc.srcset = photoOf(slug, true);
      doorImg.alt = "";
      doorEl.href = atelierPath(slug);
    }

    /* ── The world ──────────────────────────────────────────────────────────────────────────────────────── */
    let monde: Monde | null = null, stageHd: StageHandle | null = null, gl: GL | null = null, glReady = false;
    let mountG: typeof import("../monde/galerie").mountGalerie | null = null;
    let ac: AbortController | null = null, starting = false, inRange = false;
    let hover = -1, press = -1, gone = -1, tap = -1, opening = false;
    let ptr: [number, number] | null = null, stagePtr: [number, number] | null = null, dragPar = 0;
    const drawing = () => mode === "monde" && glReady && !!gl && !monde?.isFallback;
    const plinthSection = scope.nextElementSibling as HTMLElement | null;
    const receivingPlinth = plinthSection?.querySelector(".ne-source");
    function releasePlinth() {
      if (!plinthSection?.hasAttribute("data-plinth-handoff")) return;
      plinthSection.removeAttribute("data-plinth-handoff");
      plinthSection.style.removeProperty("--ne-handoff");
    }
    let glideTw: gsap.core.Tween | null = null;
    // Keep an explicit destination while the camera is between cards. Rapid
    // controls must step from the requested card, not the last painted one.
    let glideCard: number | null = null;
    function cancelGlide() {
      if (!glideTw) return;
      glideTw.kill();
      glideTw = null;
      glideCard = null;
      idleSoon();
    }
    function toPlat() {
      if (mode === "plat") return;
      // A visit can lose its renderer with the next chapter already on screen.
      // Read its position while the full track and its overlap still exist.
      const st = state();
      const nextTop = plinthSection?.getBoundingClientRect().top ?? Infinity;
      const keepChapter = st && st.x > 0 && nextTop < window.innerHeight;
      const keepCard = st && !keepChapter && st.e > 0.09;
      const mobile = phoneMQ.matches;
      const card = keepCard ? (mobile ? $$<HTMLAnchorElement>(".gx-folio-go")[st.active] : stripList?.querySelectorAll<HTMLAnchorElement>(".gx-card")[st.active]) : null;
      const previousCard = card ? gl?.cardRect(st!.active) : null;
      const eye = previousCard ? stage.getBoundingClientRect().top + previousCard.y + previousCard.h / 2 : window.innerHeight * 0.46;
      const oldFocus = document.activeElement;
      const moveFocus = oldFocus instanceof HTMLElement && (band.contains(oldFocus) || oldFocus === hit);

      mode = "plat";
      cancelGlide();
      down = null;
      dragging = false;
      hover = press = tap = -1;
      clearPointer();
      dragPar = 0;
      scope.removeAttribute("data-gx-drag");
      stage.removeAttribute("data-cursor-label");
      stage.removeAttribute("data-pointing");
      releasePlinth();
      plinthSection?.removeAttribute("data-plan-world");
      teardownWorld();
      scope.dataset.gx = "plat";
      if (mobile || shared) cleanups.push(mountFolio(scope, st.active));
      head.style.removeProperty("opacity");
      scope.removeAttribute("data-gx-ready");
      scope.removeAttribute("data-gx-camera");
      scope.removeAttribute("data-gx-lacquer");
      scope.removeAttribute("data-gx-ring");
      doorEl.removeAttribute("data-away");
      hit.removeAttribute("data-on");
      setRoomA11y(-1);
      headerGround("galerie", null);

      if (shared) {
        const focused = $$(".gx-folio-go")[st.active];
        if (moveFocus) focused?.focus({ preventScroll: true });
        return;
      }
      let delta = 0;
      if (keepChapter && plinthSection) {
        delta = plinthSection.getBoundingClientRect().top - nextTop;
      } else if (card && mobile) {
        const media = card.closest(".gx-folio-slide")!.querySelector(".gx-folio-media")!.getBoundingClientRect();
        delta = media.top + media.height / 2 - Math.max(80, Math.min(window.innerHeight * 0.7, eye));
      } else if (card && stripList) {
        const first = stripList.querySelector<HTMLElement>(".gx-card")!;
        stripList.scrollLeft = card.getBoundingClientRect().left - first.getBoundingClientRect().left;
        const media = card.querySelector<HTMLElement>(".gx-card-media")!.getBoundingClientRect();
        delta = media.top + media.height / 2 - Math.max(80, Math.min(window.innerHeight * 0.7, eye));
      }
      if (Math.abs(delta) > 0.5) window.scrollBy({ top: delta, behavior: "instant" });
      if (moveFocus) (card ?? plinthSection?.querySelector<HTMLElement>("a[href]"))?.focus({ preventScroll: true });
      requestAnimationFrame(() => ScrollTrigger.refresh());
    }
    function teardownWorld() {
      ac?.abort(); ac = null;
      try { gl?.dispose(); } catch { /* the world went first */ }
      gl = null; glReady = false;
      stageHd?.release(); stageHd = null;
    }
    function mountWorld() {
      if (!monde || !mountG || monde.isFallback) return;
      ac?.abort();
      try { gl?.dispose(); } catch { /* */ }
      glReady = false;
      scope.removeAttribute("data-gx-ready");
      const ctrl = new AbortController();
      ac = ctrl;
      const phone = phoneMQ.matches;
      gl = mountG(monde, {
        cards: ORDER.map(slug => ({ slug, photo: photoOf(slug, phone), drawing: path(DESSIN[slug]) })), phone, signal: ctrl.signal,
        depth: path("/galerie/profondeur/"),
        shared,
        onPaint: lacquer => {
          if (!shared || dead || ctrl.signal.aborted) return;
          scope.toggleAttribute("data-gx-camera", true);
          scope.toggleAttribute("data-gx-lacquer", lacquer);
          if (reel?.transfer === 1 && reel.entry > .004) doorEl.setAttribute("data-away", "");
          requestAnimationFrame(() => { if (!dead && !ctrl.signal.aborted) frame(); });
        },
        onFlow: L => {
          flowL = L;
          syncName();
          if (Math.abs(L) > 0.1 && stage.hasAttribute("data-cursor-label")) stage.removeAttribute("data-cursor-label");
        },
        onHorizon: y => gxv("--gx-pied", y.toFixed(1) + "px"),
      });
      gl.ready.then(() => {
        if (ctrl.signal.aborted || dead) return;
        glReady = true;
        scope.setAttribute("data-gx-ready", "");
        measure();
        frame();
        idleSoon();
      }, () => toPlat());
    }
    async function startWorld() {
      if (mode !== "monde" || starting) return;
      starting = true;
      try {
        const [{ getMonde }, { mountGalerie, frontRest }] = await Promise.all([import("../monde/monde"), import("../monde/galerie")]);
        if (dead) return;
        mountG = mountGalerie;
        if (shared) { restOf = frontRest; measure(); }
        monde = await getMonde();
        if (dead) return;
        if (!monde) { toPlat(); return; }
        stageHd = monde.mountStage(canvasBox, "galerie");
        if (inRange) stageHd.activate();
        cleanups.push(monde.onFallback(() => toPlat()));
        mountWorld();
      } catch (err) {
        console.warn("[galerie] the strip holds the ateliers", err);
        toPlat();
      }
    }
    cleanups.push(onMondeState(s => { if (s === "off" || s === "fallback") toPlat(); }));

    /* ── One frame of the score ─────────────────────────────────────────────────────────────────────────── */
    let moving = false, lastSig = "", groundOn = false, lastTurn = 0, lastTurnT = 0;
    let cineLevel = 0;
    const barEase = gsap.parseEase("mm-in-out") as (v: number) => number;
    on(window, "mm:cinema", e => {
      const v = clamp01((e as CustomEvent<{ level?: number }>).detail?.level ?? 0);
      if (v === cineLevel) return;
      const was = barEase(cineLevel) * barH > barClear;
      cineLevel = v;
      if (was !== barEase(v) * barH > barClear) frame();
    });
    function frame() {
      if (mode !== "monde") return;
      const st = state();
      if (pointerDirty || pointerSample) samplePointer(st);
      // On phones the opening card travels first; its introduction stays in place.
      if (shared && reel) {
        const canSeeRoom = drawing() && scope.hasAttribute("data-gx-camera");
        // (7 Dec, night, on an iPhone: « un peu brouillon ») a phone's head leaves as the walk sets off (e 0 → .30),
        // before the lacquer rises (.36): it lingered to .54, a ghost over the red floor. The desk is unchanged.
        const onPhone = phoneMQ.matches;
        const room = canSeeRoom ? 1 - (onPhone ? clamp01(st.e / .3) : clamp01((st.e - .22) / .32)) : 1;
        const introduction = clamp01((reel.transfer - .26) / .28) * room;
        gxv("--gx-introduction", introduction.toFixed(3));
        // (6 Dec, « des blancs ») the head that frames the landing card on the ring door: in once the card has
        // nearly settled (never over its moving edge), out as the room forms around it
        const arrivalIn = clamp01((reel.transfer - .64) / .22);
        gxv("--gx-arrival", (arrivalIn * room).toFixed(3));
        // (6 Dec, a phone's lower half bare for 160 px of scroll while the card flies) the four ateliers' line under the
        // card's rest needs no such wait: the flying card never reaches it (its foot stays ≥ 18 px above, measured at
        // 390 × 844), so it comes in with the flight, once the film's own copy has gone (galerie.css, phones only)
        const leadIn = clamp01((reel.transfer - .19) / .2);
        gxv("--gx-arrival-lead", (leadIn * room).toFixed(3));
        if (onPhone) {
          // (7 Dec, night) on a phone both arrive from below and leave upward, with the scroll (they came from above,
          // and the title left downward); the line under the card lifts less, never onto the card's foot
          gxv("--gx-lift-top", ((1 - arrivalIn) * 14 - (1 - room) * 24).toFixed(1) + "px");
          gxv("--gx-lift-lead", ((1 - leadIn) * 10 - (1 - room) * 8).toFixed(1) + "px");
        }
        gxv("--gx-ground-in", clamp01((reel.transfer - .12) / .65).toFixed(3));
        scope.toggleAttribute("data-gx-handoff", reel.transfer < 1);
        scope.toggleAttribute("data-gx-opening", !canSeeRoom || (st.e < .54 && st.x === 0));
        head.style.opacity = "";
        plinthSection?.toggleAttribute("data-plan-world", canSeeRoom && st.x > 0 && reel.active);
      } else if (phoneMQ.matches) head.style.opacity = String(1 - clamp01((st.e - 0.22) / 0.34));
      else if (head.style.opacity) head.style.removeProperty("opacity");
      if (!shared && plinthSection && receivingPlinth && drawing() && st.x > 0.39 && st.out < 0.28) {
        plinthSection.setAttribute("data-plinth-handoff", "");
        const t = clamp01((st.out - 0.10) / 0.18);
        plinthSection.style.setProperty("--ne-handoff", (t * t * (3 - 2 * t)).toFixed(3));
      } else {
        releasePlinth();
      }
      const wantHead = st.e < 0.09;
      if (wantHead !== headIn) { headIn = wantHead; headPlay(); }
      if (!shared && !phoneMQ.matches && st.e > 0.2 && !reduce && headTl.progress() > 0) headTl.pause(0);
      const barred = !shared && barH > 0 && barEase(cineLevel) * barH > barClear;
      // the name rises on the wall at e ≥ .80; the copy and the index arrive on the lacquer at e ≥ .93, bars gone
      nameWant = st.e >= 0.8 && st.x < (shared ? .50 : .04) && drawing() ? st.active : -1;
      syncName(nameWant < 0);
      showRoom(st.e >= 0.93 && st.x < 0.04 && !barred && drawing() ? st.active : -1, barred || st.x > 0.16);
      scope.toggleAttribute("data-gx-ring", st.e >= 0.93 && st.x < 0.04);
      // how fast the ring turns (cards per second): a flick of several cards holds the name (syncName)
      const nowT = performance.now(), turnAt = st.e >= 1 ? Math.min(N - 1, Math.max(0, st.ur)) : 0;
      fastTurn = nowT - lastTurnT < 200 && Math.abs(turnAt - lastTurn) / Math.max(.001, (nowT - lastTurnT) / 1000) > 3.2;
      lastTurn = turnAt; lastTurnT = nowT;
      setActive(st.active);
      // the index's bead and progress line follow the turn itself, card by card
      if (shared && Math.abs(turnAt - beadAt) > .002) {
        placeBead(turnAt);
        gxv("--gx-prog", ((turnAt + 1) / N).toFixed(4));
      }
      // the header over the sage the world paints before « Nos essentiels » shows: the essentials say their own ground
      const ground = false;
      if (ground !== groundOn) { groundOn = ground; headerGround("galerie", ground ? "laque" : null); }
      const before = shared ? !reel || reel.transfer === 0 : window.scrollY < trackTop - 2;
      const phase = before ? "avant" : st.e < 1 ? "entree" : st.x <= 0 ? "anneau" : st.x < 1 ? "sortie" : "apres";
      const sig = `${phase}|${st.e.toFixed(3)}|${st.x.toFixed(3)}|${st.u.toFixed(3)}|${st.out.toFixed(3)}`;
      if (sig !== lastSig) {
        lastSig = sig;
        if (scope.dataset.gxPhase !== phase) scope.dataset.gxPhase = phase;
        gxv("--gx-entry", st.e.toFixed(3));
        gxv("--gx-exit", st.x.toFixed(3));
        // (--gx-out: no rule reads it; it travels in the event below only)
        window.dispatchEvent(new CustomEvent("mm:galerie", { detail: { mode, phase, entry: st.e, exit: st.x, out: st.out, u: st.u, active: st.active, liquid: flowL } }));
      }
      const canReplaceDoor = !shared || (reel?.transfer === 1 && scope.hasAttribute("data-gx-camera"));
      const away = drawing() && canReplaceDoor && st.e > 0.004;
      doorEl.toggleAttribute("data-away", away);
      drawFrame(st);
    }
    function drawFrame(st: ReturnType<typeof state>) {
      if (gl && glReady && inRange && (shared || window.scrollY >= trackTop - 2)) {
        gl.draw({ u: st.u, entry: st.e, exit: st.x, out: st.out, plan: shared ? reel?.plan : undefined, studyEntry: shared ? reel?.studyEntry : undefined, door, box, hover, ptr, stagePtr, drag: dragPar, press, tap, grab: dragging, gone, open: opening, active: st.active, copy: copyBox, name: nameBox });
      }
    }

    /* ── The hit link over the front card (a real link: the régisseur flies its picture) ───────────────────── */
    function placeHit(): boolean {
      const st = state();
      const ok = drawing() && !moving && st.e >= 0.96 && st.x < 0.04 && Math.abs(st.ur - st.active) < 0.04;
      const rc = ok && gl ? gl.cardRect(st.active) : null;
      if (!rc || rc.w < 40) { hit.removeAttribute("data-on"); return false; }
      const slug = ORDER[st.active];
      Object.assign(hit.style, { left: rc.x.toFixed(1) + "px", top: rc.y.toFixed(1) + "px", width: rc.w.toFixed(1) + "px", height: rc.h.toFixed(1) + "px", borderRadius: rc.r.toFixed(1) + "px" });
      hit.href = atelierPath(slug);
      const src = photoOf(slug, phoneMQ.matches);
      if (hitImg.getAttribute("src") !== src) hitImg.setAttribute("src", src);
      hitImg.setAttribute("data-shared", "atelier-" + slug);
      hitImg.style.borderRadius = rc.r.toFixed(1) + "px";
      hit.setAttribute("aria-label", "Ouvrir l’atelier " + atelierPlate[slug].name);
      hit.setAttribute("data-on", "");
      return true;
    }

    /* ── Travel: a glide of the scroll to an atelier (the ring follows the scroll: one truth) ──────────────── */
    const proxy = { y: 0 };
    function glideTo(y: number, duration: number, easeName = "mm-glide", done?: () => void, targetCard: number | null = null) {
      cancelGlide();
      proxy.y = window.scrollY;
      if (Math.abs(proxy.y - y) < 1) { idleSoon(); done?.(); return; }
      claimScroll("galerie");
      glideCard = targetCard;
      glideTw = gsap.to(proxy, {
        y, duration, ease: easeName,
        onUpdate: () => scrollToTarget(proxy.y, { immediate: true, focus: false }),
        onComplete: () => { glideTw = null; glideCard = null; idleSoon(); done?.(); },
      });
    }
    /** `say`: a keyboard or index travel announces its arrival once (« {name}, atelier {n} sur 4 »). */
    function travel(k: number, say = false) {
      if (mode === "plat") {
        const card = stripList?.children[k] as HTMLElement | undefined;
        card?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest", inline: "start" });
        return;
      }
      const st = state();
      const kk = Math.max(0, Math.min(N - 1, k));
      const steps = Math.abs((st.e < 1 ? -1 : st.ur) - kk);
      glideTo(yOf(kk), Math.min(1.2, 0.55 + 0.12 * steps), "mm-glide", say && live ? () => { live.textContent = `${atelierPlate[ORDER[kk]].name}, ${threadOf(kk).replace(/^./, c => c.toLowerCase())}`; } : undefined, kk);
    }

    let idleT = 0, touching = false, dragging = false;
    function settle() {
      if (shared || phoneMQ.matches || mode !== "monde" || dragging || touching || glideTw) return;
      const st = state();
      if (st.e >= 0.55 && st.e < 1) { glideTo(yOf(0), 0.6); return; }
      if (st.x > 0 && st.x < 0.12) { glideTo(yOf(N - 1), 0.55); return; }
      if (st.e >= 1 && st.x <= 0) {
        const k = Math.round(st.ur);
        if (Math.abs(st.ur - k) > 0.012) glideTo(yOf(k), 0.5);
      }
    }
    function idleSoon() {
      window.clearTimeout(idleT);
      idleT = window.setTimeout(() => { moving = false; settle(); placeHit(); }, 150);
    }
    function onScrollFrame() {
      if (!moving) { moving = true; hit.removeAttribute("data-on"); }
      frame();
      veil();
      idleSoon();
    }

    /* ── Pointer: hover (pick, the depth toward the pointer), drag or swipe, click a card to travel to it ──── */
    let down: { x: number; y: number; pointer: number; id: number; ur0: number; touch: boolean; cw: number } | null = null;
    let vx = 0, lastX = 0, lastT = 0;
    const localXY = (e: PointerEvent) => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const pxPerAtelier = () => (phoneMQ.matches ? 0.55 : 0.3) * W;
    // A mouse can report several positions per display frame. Store only
    // the latest one; the scroll render consumes it too, if it runs first.
    // The WebGL camera/relief already damp their targets with delta time.
    let pointerSample: { clientX: number; clientY: number; overControl: boolean } | null = null;
    let pointerRAF = 0, pointerDirty = false;
    function cancelPointerFrame() {
      if (pointerRAF) cancelAnimationFrame(pointerRAF);
      pointerRAF = 0;
      pointerDirty = false;
    }
    function clearPointer() {
      cancelPointerFrame();
      pointerSample = null;
      hover = -1;
      ptr = stagePtr = null;
      stage.removeAttribute("data-cursor-label");
      stage.removeAttribute("data-pointing");
    }
    function samplePointer(st: ReturnType<typeof state>) {
      cancelPointerFrame();
      const p = pointerSample;
      if (!p || !drawing() || !inRange || !fine.matches || dragging || down || st.e < .9 || st.x >= (shared ? .04 : .1)) {
        if (hover >= 0 || ptr || stagePtr) {
          hover = -1;
          ptr = stagePtr = null;
          stage.removeAttribute("data-cursor-label");
          stage.removeAttribute("data-pointing");
        }
        return;
      }
      const r = stage.getBoundingClientRect();
      const x = p.clientX - r.left, y = p.clientY - r.top;
      if (x < 0 || x > r.width || y < 0 || y > r.height) { clearPointer(); return; }
      // Hover targets are deliberate and undamped; only the way the
      // image responds to the pointer is eased. Down/click still repick.
      hover = gl!.pick(x, y);
      stage.toggleAttribute("data-pointing", hover >= 0 && !p.overControl);
      const label = hover < 0 || Math.abs(flowL) > .1
        ? "" : hover % N === st.active ? "Ouvrir" : atelierPlate[ORDER[hover % N]].name;
      if (label) {
        if (stage.getAttribute("data-cursor-label") !== label) stage.setAttribute("data-cursor-label", label);
      } else if (stage.hasAttribute("data-cursor-label")) stage.removeAttribute("data-cursor-label");
      const norm = (v: number, min: number, size: number) => clamp01((v - min) / Math.max(1, size)) * 2 - 1;
      stagePtr = [norm(x, 0, W), -norm(y, 0, stageH)];
      const rc = hover >= 0 ? gl!.cardRect(hover) : null;
      ptr = rc && rc.w > 1 ? [norm(x, rc.x, rc.w), -norm(y, rc.y, rc.h)] : null;
    }
    function queuePointerFrame() {
      pointerDirty = true;
      if (!pointerRAF) pointerRAF = requestAnimationFrame(() => {
        pointerRAF = 0;
        if (!pointerDirty || dead) return;
        const st = state();
        samplePointer(st);
        // Only update the scene's inputs; leave section typography, links
        // and chapter attributes to the scroll score.
        drawFrame(st);
      });
    }
    on(stage, "pointermove", e => {
      const ev = e as PointerEvent;
      if (!drawing() || !inRange || down || dragging || ev.pointerType !== "mouse" || !fine.matches) return;
      pointerSample = {
        clientX: ev.clientX, clientY: ev.clientY,
        overControl: ev.target instanceof Element && !!ev.target.closest("a, button"),
      };
      queuePointerFrame();
    }, { passive: true });
    on(stage, "pointerleave", () => {
      if (!pointerSample && hover < 0 && !stagePtr) return;
      clearPointer();
      if (drawing() && inRange) queuePointerFrame();
    }, { passive: true });
    on(fine, "change", () => {
      if (fine.matches) return;
      clearPointer();
      if (drawing() && inRange) queuePointerFrame();
    });
    cleanups.push(clearPointer);
    on(stage, "pointerdown", e => {
      const ev = e as PointerEvent;
      if (!drawing() || ev.button !== 0 || !ev.isPrimary || down) return;
      const t = ev.target as Element;
      if (t.closest("a:not(.gx-hit), button")) return;
      const st = state();
      if (st.e < 0.9 || st.x > 0.1) return;
      const [x, y] = localXY(ev);
      cancelGlide();
      const id = gl!.pick(x, y);
      const rc = gl!.cardRect(st.active);
      down = { x: ev.clientX, y: ev.clientY, pointer: ev.pointerId, id, ur0: st.ur, touch: ev.pointerType !== "mouse", cw: rc ? rc.w : W * 0.4 };
      vx = 0; lastX = ev.clientX; lastT = performance.now();
      tap = down.id;
      if (down.id === st.active && hit.hasAttribute("data-on")) press = st.active;
      if (tap >= 0 || press >= 0) frame();
    });
    on(window, "pointermove", e => {
      const ev = e as PointerEvent;
      if (!down || ev.pointerId !== down.pointer || mode !== "monde") return;
      const dx = ev.clientX - down.x, dy = ev.clientY - down.y;
      // on touch, the photographs' depth answers the finger (spec §8.2: no gyroscope)
      if (down.touch) { dragPar = Math.max(-1, Math.min(1, dx / Math.max(80, down.cw))); }
      if (!dragging) {
        if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy) * 1.2) { if (down.touch) frame(); return; }
        dragging = true;
        // the hand has the page: any other glide (the wheel's, an anchor's) stands down (lib/motion/scroll.ts)
        claimScroll("galerie");
        press = -1; tap = -1;
        scope.setAttribute("data-gx-drag", "");
        hit.removeAttribute("data-on");
      }
      const now = performance.now(), dt = Math.max(1, now - lastT);
      vx = vx * 0.6 + ((ev.clientX - lastX) / dt) * 1000 * 0.4;
      lastX = ev.clientX; lastT = now;
      const per = yOf(1) - yOf(0);
      // the over-run at the first and last atelier is viscous: x′ = x / (1 + |x| / .35)
      const raw = down.ur0 - dx / pxPerAtelier();
      const over = raw < 0 ? raw : raw > N - 1 ? raw - (N - 1) : 0;
      const ur = over ? (raw < 0 ? 0 : N - 1) + over / (1 + Math.abs(over) / 0.35) : raw;
      scrollToTarget(yOf(0) + ur * per, { immediate: true, focus: false });
    }, { passive: true });
    const release = (e: Event) => {
      if (!down || (e as PointerEvent).pointerId !== down.pointer) return;
      const cancelled = e.type === "pointercancel";
      if (cancelled) touching = false;
      const wasDrag = dragging;
      const d = down;
      down = null;
      if (dragPar !== 0) { dragPar = 0; frame(); }
      if (tap >= 0) { tap = -1; frame(); }
      if (!wasDrag) {
        if (press >= 0) window.setTimeout(() => { if (gone < 0 && press >= 0) { press = -1; frame(); } }, e.type === "pointercancel" ? 0 : 480);
        return;
      }
      dragging = false;
      window.setTimeout(() => scope.removeAttribute("data-gx-drag"), 0);
      if (cancelled || mode !== "monde") return;
      const st = state();
      // a phone's slow swipe moves exactly one atelier; a flick carries on (v × .28 s), then settles (mm-out)
      const slow = d.touch && Math.abs(vx) < 1200;
      const k = slow ? Math.max(0, Math.min(N - 1, Math.round(d.ur0) + (st.ur > d.ur0 + 0.08 ? 1 : st.ur < d.ur0 - 0.08 ? -1 : 0)))
        : Math.max(0, Math.min(N - 1, Math.round(st.ur + (-vx * 0.28) / pxPerAtelier())));
      const steps = Math.abs(k - st.ur);
      glideTo(yOf(k), Math.min(1.1, 0.45 + 0.18 * steps), "mm-out", undefined, k);
    };
    on(window, "pointerup", release);
    on(window, "pointercancel", release);
    on(stage, "click", e => {
      const ev = e as MouseEvent;
      if (!drawing() || scope.hasAttribute("data-gx-drag")) return;
      if ((ev.target as Element).closest("a, button")) return;
      const [x, y] = localXY(ev as PointerEvent);
      const id = gl!.pick(x, y);
      if (id < 0) return;
      // (the ring's eight places show the four ateliers twice: place k is atelier k mod 4)
      const k = id % N, st = state();
      if (k !== st.active || st.e < 1) { travel(k); return; }
      if (placeHit()) hit.click();
    });
    on(window, "mm:route-start", e => {
      const href = (e as CustomEvent<{ href?: string }>).detail?.href ?? "";
      const k = ORDER.findIndex(s => href.includes("/ateliers/" + s + "/"));
      if (k >= 0 && k === activeNow && drawing()) { gone = k; press = -1; frame(); }
    });
    on(window, "pageshow", () => { if (gone >= 0 || opening) { gone = -1; opening = false; press = -1; frame(); } });
    on(window, "mm:route-prepare", e => {
      const href = (e as CustomEvent<{ href?: string }>).detail?.href ?? "";
      const k = ORDER.findIndex(s => href.includes("/ateliers/" + s + "/"));
      const ready = () => window.dispatchEvent(new CustomEvent("mm:route-ready", { detail: { href } }));
      if (k < 0 || k !== activeNow || !drawing()) { ready(); return; }
      press = k; opening = true; frame();
      window.setTimeout(() => { moving = false; placeHit(); ready(); }, 220);
      // (a route that does not happen gives the ring back)
      window.setTimeout(() => { if (opening && gone < 0) { opening = false; press = -1; frame(); } }, 2400);
    });
    // A native wheel/touch/key gesture takes over from a carousel travel.
    // In particular, never keep writing a tween's position over a trackpad.
    on(window, "wheel", e => {
      const wheel = e as WheelEvent;
      if (!wheel.ctrlKey && Math.abs(wheel.deltaY) >= Math.abs(wheel.deltaX) && wheel.deltaY !== 0) cancelGlide();
    }, { capture: true, passive: true });
    on(window, "keydown", e => {
      const key = e as KeyboardEvent;
      if (!key.defaultPrevented && /^(Tab|ArrowUp|ArrowDown|PageUp|PageDown|Home|End| |Spacebar)$/.test(key.key)) cancelGlide();
    });
    // The pose snap of the home or an anchor glide takes the page: this travel stops writing the scroll position.
    cleanups.push(onScrollClaim(owner => { if (owner !== "galerie") cancelGlide(); }));
    on(window, "touchstart", () => { touching = true; cancelGlide(); }, { passive: true });
    const finishTouch = (event: Event) => {
      touching = (event as TouchEvent).touches.length > 0;
      if (!touching) idleSoon();
    };
    on(window, "touchend", finishTouch, { passive: true });
    on(window, "touchcancel", finishTouch, { passive: true });

    /* keyboard: the index travels on focus; ← → step, Home / End first and last (announced once on arrival) */
    ix.forEach((a, i) => {
      on(a, "focus", () => { if (mode === "monde") travel(i, true); });
      let t = 0;
      on(a, "pointerenter", e => { if ((e as PointerEvent).pointerType !== "mouse" || mode !== "monde") return; window.clearTimeout(t); t = window.setTimeout(() => travel(i), 220); });
      on(a, "pointerleave", () => window.clearTimeout(t));
      cleanups.push(() => window.clearTimeout(t));
    });
    chips.forEach((c, i) => on(c, "click", () => travel(i, true)));
    const prevBtn = $<HTMLButtonElement>(".gx-arrow--prev");
    const nextBtn = $<HTMLButtonElement>(".gx-arrow--next");
    const controlIndex = () => glideCard ?? state().active;
    if (prevBtn) on(prevBtn, "click", () => travel((controlIndex() - 1 + N) % N, true));
    if (nextBtn) on(nextBtn, "click", () => travel((controlIndex() + 1) % N, true));
    on(scope, "keydown", e => {
      const ev = e as KeyboardEvent;
      if (mode !== "monde" || ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey
          || !["ArrowRight", "ArrowLeft", "Home", "End"].includes(ev.key)) return;
      if ((ev.target as Element).closest("input, textarea")) return;
      if (!scope.hasAttribute("data-gx-ring")) return;
      ev.preventDefault();
      const k = ev.key === "Home" ? 0 : ev.key === "End" ? N - 1 : controlIndex() + (ev.key === "ArrowRight" ? 1 : -1);
      travel(Math.max(0, Math.min(N - 1, k)), true);
    });

    /* ── The flat strip: the card in view is the index's current one ───────────────────────────────────────── */
    if (stripList && "IntersectionObserver" in window) {
      const io = new IntersectionObserver(entries => {
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          const k = Array.from(stripList.children).indexOf(en.target);
          stripIx.forEach((a, i) => { if (i === k) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
        }
      }, { root: stripList, threshold: 0.6 });
      Array.from(stripList.children).forEach(c => io.observe(c));
      cleanups.push(() => io.disconnect());
    }

    /* ── Scroll: the stage's range (the world's canvas lives here only while it can be seen) ───────────────── */
    measure();
    const scrollST = shared ? null : ScrollTrigger.create({
      trigger: track, start: "top bottom", end: "bottom top", invalidateOnRefresh: true,
      onUpdate: onScrollFrame,
      onRefresh: () => { measure(); frame(); veil(); placeBead(); },
    });
    const range = shared ? null : ScrollTrigger.create({
      trigger: track, start: "top top+=2", end: "bottom top",
      onToggle: self => {
        inRange = self.isActive;
        if (inRange) { stageHd?.activate(); frame(); } else { stageHd?.deactivate(); clearPointer(); }
      },
    });
    inRange = range?.isActive ?? false;
    cleanups.push(() => { scrollST?.kill(); range?.kill(); });
    if (shared) {
      const resize = new ResizeObserver(() => { measure(); frame(); });
      resize.observe(stage);
      cleanups.push(() => resize.disconnect());
      const updateReel = (next: HomeReelFrame) => {
        const moved = reel?.absoluteY !== next.absoluteY;
        reel = next;
        if (mode !== "monde") return;
        if (next.active && next.hero >= .52) void startWorld();
        const wants = next.active && next.transfer >= .65 && next.phase !== "after";
        if (wants !== inRange) {
          inRange = wants;
          if (wants) stageHd?.activate(); else { stageHd?.deactivate(); clearPointer(); }
        }
        if (moved) onScrollFrame(); else frame();
      };
      cleanups.push(subscribeHomeReel(updateReel));
      if (reel) updateReel(reel);
      // (5 Dec) The ring's world is built while the hero holds, at the first idle moment after the load: built at the
      // hero's half-way mark, its chunk, atlases and programs cost « Donner forme » long frames. That mark stays the
      // fallback (a visitor who scrolls at once).
      if (mode === "monde") {
        const early = () => { if (!dead) void startWorld(); };
        const idle = typeof window.requestIdleCallback === "function";
        const id = idle ? window.requestIdleCallback(early, { timeout: 3000 }) : window.setTimeout(early, 1500);
        cleanups.push(() => { if (idle) window.cancelIdleCallback(id); else window.clearTimeout(id); });
      }
    }

    const near = new IntersectionObserver(entries => {
      if (entries.some(en => en.isIntersecting)) { near.disconnect(); void startWorld(); }
    }, { rootMargin: "300% 0px 300% 0px" });
    if (!shared && mode === "monde") near.observe(scope);
    cleanups.push(() => near.disconnect());

    const onBreak = () => { headWanted = !headWanted; headPlay(); ScrollTrigger.refresh(); if (mode === "monde" && monde) mountWorld(); };
    phoneMQ.addEventListener("change", onBreak);
    cleanups.push(() => phoneMQ.removeEventListener("change", onBreak));
    if (document.fonts?.ready) document.fonts.ready.then(() => { if (!dead) { measure(); placeBead(); frame(); } });

    setRoomA11y(-1);
    names.forEach(el => el.setAttribute("aria-hidden", "true"));
    setActive(0);
    frame();
    veil();

    return () => {
      dead = true;
      releasePlinth();
      plinthSection?.removeAttribute("data-plan-world");
      for (const a of ["data-gx-shared", "data-gx-camera", "data-gx-lacquer", "data-gx-handoff", "data-gx-opening"]) scope.removeAttribute(a);
      window.clearTimeout(idleT);

      glideTw?.kill();
      cleanups.forEach(fn => fn());
      teardownWorld();
      if (groundOn) headerGround("galerie", null);
      R.forEach(r => { gsap.killTweensOf(r.rest); gsap.killTweensOf(r.go); });
      nameLines.forEach(l => gsap.killTweensOf(l));
      headTl.kill();
      guarded.forEach(el => el.removeAttribute("data-veil"));
      doorEl.removeAttribute("data-docking"); doorEl.removeAttribute("data-away");
      stage.removeAttribute("data-cursor-label");
      scope.removeAttribute("data-gx-ready"); scope.removeAttribute("data-gx-ring");
      gxv.clear();
      head.style.removeProperty("opacity");
      delete scope.dataset.gx; delete scope.dataset.gxPhase;
    };
}

export default function Galerie() {
  const root = useRef<HTMLElement>(null);
  useMotion(root, tools => {
    tools.mm.add({ phone: MQ.mobile, wide: "(min-width: 768px)", shared: homeReelMedia, reduce: "(prefers-reduced-motion: reduce)" },
      context => mountRotonde({ ...tools, reduce: !!context.conditions?.reduce }));
  }, []);

  const s0 = ORDER[0];
  const vars = { "--gx-travel-d": travelOf(SCORE.desk) + "svh", "--gx-travel-m": travelOf(SCORE.phone) + "svh" } as CSSProperties;
  const index = (strip: boolean) => <nav className="gx-index" aria-label="Les ateliers">
    <div className="gx-fam" role="group" aria-labelledby={(strip ? "gx-sfam-" : "gx-fam-") + s0}>
      <p className="t-caption gx-fam-name" id={(strip ? "gx-sfam-" : "gx-fam-") + s0}>{FAMILY}</p>
      <ul role="list">
        {ORDER.map((slug, i) => <li key={slug}>
          <a className="gx-ix t-ui" href={atelierPath(slug)} data-i={i} aria-current={i === 0 ? "true" : undefined}>{atelierPlate[slug].name}</a>
        </li>)}
      </ul>
    </div>
    {!strip && <span className="gx-bead" aria-hidden="true"/>}
  </nav>;
  return <section ref={root} className="gx" id="ateliers" tabIndex={-1} data-section="ateliers" data-hour="jour" aria-labelledby="gx-title" style={vars} suppressHydrationWarning>
    <div className="reel-room">
    <nav className="gx-offres" aria-label="Choisir un atelier">
      {offres.map(({ slug, label }) => <a className="link t-ui" key={slug} href={atelierPath(slug)}>{label}</a>)}
    </nav>
    <span className="gx-dock gx-dock--l" data-dock-target="ateliers" aria-hidden="true"/>
    <span className="gx-holdp" aria-hidden="true"/>
    <span className="gx-gapp" aria-hidden="true"/>

    <div className="gx-track">
      <span id="carrousel" className="gx-ring-stop" tabIndex={-1} role="region" aria-label="Carrousel des ateliers"/>
      <div className="gx-stage" role="region" aria-roledescription="carrousel" aria-labelledby="gx-title" suppressHydrationWarning>
        {/* the hall's wall (DOM): white, lit from a window out of frame, its cove at the floor (--gx-pied) */}
        <div className="gx-salle" aria-hidden="true"/>
        {/* the four names on the far wall, behind the far points (one shown at a time) */}
        <div className="gx-noms">
          {ORDER.map((slug, i) => <h3 key={slug} id={"gx-nom-" + slug} className="t-display gx-nom" data-i={i}>{atelierPlate[slug].name}</h3>)}
        </div>
        <div className="gx-canvas" aria-hidden="true"/>

        <header className="gx-head">
          <p className="t-caption gx-thread" data-guard="">Du salon au site.</p>
          <h2 id="gx-title" className="t-statement gx-title" data-guard="">Nos ateliers.</h2>
          <p className="t-lead gx-lead" data-guard="">Salons, Digital, Lieux et Lancements. La marque et la coordination viennent en appui de chaque projet, du premier croquis au jour&nbsp;J.</p>
        </header>

        {/* the arrival from the stand: the four ateliers together, never one of them alone (client review, 5 Dec:
            « hop, ça montre les salons alors qu'on est censé voir tout »); the ring then turns card by card */}
        <div className="gx-arrival-head">
          <div className="gx-arrival-top">
            <p className="t-caption gx-thread"><span data-gx-number="">Les ateliers</span></p>
            <p className="t-statement gx-title">Nos ateliers.</p>
          </div>
          <p className="t-lead gx-lead">Salons, Digital, Lieux et Lancements. La marque et la coordination viennent en appui de chaque projet.</p>
        </div>
        <Folio order={ORDER}/>
        <a className="gx-browse t-ui" href="#carrousel">Voir le carrousel <span aria-hidden="true">↓</span></a>

        <a className="gx-hit" href={atelierPath(s0)} tabIndex={-1} aria-hidden="true" data-route-prepare="" draggable={false}>
          <img alt="" decoding="async" draggable={false}/>
        </a>

        {/* the copy on the lacquer: the front atelier's family, its line and the pill (left), « n / 4 » and the
            index (right); phones: one centred column and the chips */}
        <div className="gx-band">
          <div className="gx-rooms">
            {ORDER.map((slug, i) => {
              const a = atelierPlate[slug];
              return <div key={slug} className="gx-room" data-i={i} role="group" aria-labelledby={"gx-nom-" + slug} aria-hidden="true">
                <p className="t-caption gx-room-fam"><span>{threadOf(i)}</span></p>
                <p className="t-lead gx-room-line">{a.delivery}</p>
                <p className="gx-room-go"><Pill href={atelierPath(slug)} variant="on-red" icon="fleche" magnetic aria-label={atelierAction(slug) + " : " + a.name}>{atelierAction(slug)}</Pill>{i === N - 1 && <a className="gx-chapitre t-ui" href="#essentiels" aria-label="Chapitre suivant : Nos essentiels">Nos essentiels <span aria-hidden="true">↓</span></a>}</p>
              </div>;
            })}
          </div>
          <div className="gx-side">
            <div className="gx-side-top">
              <div className="gx-arrows" role="group" aria-label="Naviguer dans les ateliers">
                <button type="button" className="gx-arrow gx-arrow--prev" data-magnetic="0.22" aria-label="Atelier précédent">
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M10 3.5 5.5 8 10 12.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </button>
                <button type="button" className="gx-arrow gx-arrow--next" data-magnetic="0.22" aria-label="Atelier suivant">
                  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </button>
              </div>
              <p className="t-caption gx-count" aria-hidden="true"><span className="gx-count-m"><span className="gx-count-n">1</span></span>&nbsp;/&nbsp;{N}</p>
            </div>
            <div className="gx-prog" aria-hidden="true"><i className="gx-prog-bar"/></div>
            {index(false)}
          </div>
          <div className="gx-chips" role="group" aria-label="Choisir un atelier" data-collide-ignore="">
            {ORDER.map((slug, i) => <button key={slug} type="button" className="chip gx-chip" data-i={i} aria-current={i === 0 ? "true" : undefined}>{atelierPlate[slug].name}</button>)}
          </div>
        </div>
        <p className="visually-hidden gx-live" aria-live="polite"/>
      </div>
    </div>

    {/* Reduced motion, no world: the four ateliers as one flat strip, in the rotonde's colours; the index on lacquer */}
    <div className="gx-strip">
      <ul className="gx-strip-list" role="list" aria-label="Les ateliers en images">
        {ORDER.map(slug => {
          const a = atelierPlate[slug];
          return <li key={slug} className="gx-pair">
            <a className="gx-card" href={atelierPath(slug)}>
              <span className="gx-card-media">
                <picture>
                  <source type="image/avif" srcSet={path(a.window.avif)}/>
                  <img src={path(a.window.webp)} alt={a.window.alt} width={a.window.width} height={a.window.height} loading="lazy" decoding="async" data-shared={"atelier-" + slug}/>
                </picture>
              </span>
              <span className="gx-card-cap"><span className="t-title">{a.name}</span><span className="t-body gx-card-line">{a.delivery}</span></span>
            </a>
            <span className="gx-sheet" aria-hidden="true"><img src={path(DESSIN[slug])} alt="" width={600} height={400} loading="lazy" decoding="async"/></span>
          </li>;
        })}
      </ul>
      <div className="gx-strip-foot lacquer">{index(true)}<a className="gx-chapitre t-ui" href="#essentiels" aria-label="Chapitre suivant : Nos essentiels">Nos essentiels <span aria-hidden="true">↓</span></a></div>
    </div>
    </div>
  </section>;
}
