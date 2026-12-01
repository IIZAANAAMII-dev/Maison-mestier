"use client";

/*
 * « La galerie des ateliers » v2 (owner: ateliers · direction §9.16, which replaces §9.13.2; §9.13, §9.14, §9.15).
 * The eight ateliers as a curved 3D gallery in the home's one WebGL world (components/trace/monde/galerie.ts):
 * sixteen rounded cards, each atelier's photograph and its house drawing, bent on a large cylinder, floating in the
 * porcelain space. The ring turns with the scroll (a sticky stage), with a drag or a swipe (inertia, then it settles
 * on the atelier at the front); it never turns on its own and never tilts toward the pointer.
 *
 *   Landing   « Replier » folds the stand film into the door (the stand's last view, columns 7–12): the first card,
 *             flat, pixel for pixel. The thread, « Huit ateliers. » and the chapeau stand on the left.
 *   Entry     the door lets go: the card bends onto the ring, the camera draws back and rises a little over it (the
 *             far side of the ring appears behind the front row, as in the client's reference); the other fifteen
 *             cards are found as clouds of points, nearest first (the home's signature reveal, §9.17), and those
 *             at the front develop into their pictures; the title leaves; the first atelier's copy and the index
 *             of the eight arrive once the ring has formed and the letterbox has all but left.
 *   Ring      one atelier at the front at a time (a detent between them): family and « n sur 8 », its name, its plain
 *             line and « Ouvrir l’atelier » (HTML, lines in masks on their own clock). A card coming round from the
 *             far side is a hologram of points and develops into its photograph as it reaches the front. Hover a
 *             card: 2 % closer and one light sweep. Click the front card or the pill: the card unbends and flies
 *             into the atelier page's cover (a normal link with data-shared="atelier-<slug>": the régisseur flies
 *             it). Click another card, or a name of the index: the ring travels to it.
 *   Exit      the copy leaves first; the ring keeps turning the same way and returns to its points (the sides first,
 *             the front atelier last); it stays the subject of the frame while the next chapter rises over it.
 * Phones: the same ring seen closer (three cards), swipe or scroll, the copy and the chips in thumb reach.
 * Reduced motion, no WebGL world (gates, fallback), no script: a flat strip of the sixteen cards with the index; the
 * landing composition (title left, the door right) is kept, so the plate film of « Replier » still docks into it.
 *
 * The progress hook (for the cinematographer's bars and intertitle, §9.18): on section.gx, data-gx-phase
 * ("avant" the stand film still folds into the door · "entree" the passage into the ring · "anneau" · "sortie" ·
 * "apres"), data-gx-ring while the ring is formed, and --gx-entry / --gx-exit (0 → 1); the window event « mm:galerie »
 * { mode, phase, entry, exit, u, active } on every change (u the score position; active the front atelier, 0–7).
 * The passage is « entree » (64 svh on desktop, 44 on phones): the bars can come in on mm:dock « cover » and leave
 * over entry .78 → 1; between entry .1 and .9 the stage holds no copy (the intertitle's window), and the copy steps
 * aside at once whenever a bar comes within 24 px of its last line (« mm:cinema »). On the way out the copy leaves at
 * exit .04, the camera holds until exit .14, then rises over the ring while it returns to its points. After the exit, « out » (0 → 1, also
 * --gx-out) follows the ring as it leaves the screen. To let the next chapter rise OVER the ring instead of after it,
 * set --gx-hold on .gx (for example 100svh: the stage stays pinned that much longer, the ring keeps turning slowly)
 * and pull the next section up by the same amount (margin-top: -100svh): nothing else changes here.
 *
 * The dock contract (SequenceMotion.tsx): [data-dock-target="ateliers"] (desktop) and "ateliers-mobile" (phones)
 * are static spans in the section's flow at the door's rect; mm:dock phases hide the door until « land ».
 */
import { useRef, type CSSProperties } from "react";
import { atelierPath, path } from "../../../lib/maison";
import { atelierFamilies, atelierPlate } from "../../../lib/pavillon";
import { MQ, lineDelays, scrollToTarget, splitText, useMotion } from "../../../lib/motion";
import { mondeCapable, onMondeState } from "../monde/gate";
import { Pill } from "../../global/ui";
import type { Monde, StageHandle } from "../monde/monde";
import type { Galerie as GL, GRect } from "../monde/galerie";
import "./galerie.css";

const N = 8;
const ORDER = atelierFamilies.flatMap(f => f.slugs);
const FAMILY: Record<string, string> = Object.fromEntries(atelierFamilies.flatMap(f => f.slugs.map(s => [s, f.name])));
/** The house drawings (components/dessins, exported as SVG in public/dessins). */
const DESSIN: Record<string, string> = {
  "stands-salons": "/dessins/atelier-stands.svg", evenement: "/dessins/atelier-evenement.svg", ephemere: "/dessins/atelier-ephemere.svg",
  intendance: "/dessins/atelier-intendance.svg", identite: "/dessins/atelier-identite.svg", contenu: "/dessins/atelier-contenu.svg",
  digital: "/dessins/atelier-digital.svg", visibilite: "/dessins/atelier-visibilite.svg",
};
/** The score, in svh of scroll: the entry (the door becomes the ring), one step per atelier, the exit. */
const SCORE = { desk: { entry: 64, step: 28, exit: 44 }, phone: { entry: 44, step: 24, exit: 36 } } as const;
type Score = (typeof SCORE)["desk"] | (typeof SCORE)["phone"];
const travelOf = (s: Score) => s.entry + (N - 1) * s.step + s.exit;

const photoOf = (slug: string, phone: boolean) => path(phone ? atelierPlate[slug].windowMobile.webp : atelierPlate[slug].window.webp);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

type DockDetail = { target?: string; phase?: "start" | "clear" | "cover" | "land" | "leave" };
type Box = { left: number; top: number; right: number; bottom: number };
const meets = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
/** The box of an element's real text (its line boxes), in viewport pixels; null when it has none. */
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
/** The docking clip of the stand film (« Replier »), in viewport pixels. */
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

export default function Galerie() {
  const root = useRef<HTMLElement>(null);

  useMotion(root, ({ gsap, ScrollTrigger, reduce, scope }) => {
    const $ = <T extends Element = HTMLElement>(s: string) => scope.querySelector(s) as T | null;
    const $$ = <T extends Element = HTMLElement>(s: string) => Array.from(scope.querySelectorAll<T>(s) as NodeListOf<T>);
    const track = $(".gx-track")!, stage = $(".gx-stage")!, canvasBox = $(".gx-canvas")!;
    const doorEl = $<HTMLAnchorElement>(".gx-door")!, doorImg = doorEl.querySelector("img")!, doorSrc = doorEl.querySelector("source");
    const head = $(".gx-head")!, band = $(".gx-band")!;
    const rooms = $$(".gx-room");
    const ix = $$<HTMLAnchorElement>(".gx-ix"), chips = $$<HTMLButtonElement>(".gx-chip");
    const hit = $<HTMLAnchorElement>(".gx-hit")!, hitImg = hit.querySelector("img")!;
    const stripList = $(".gx-strip-list");
    const guarded = $$("[data-guard]");
    const phoneMQ = window.matchMedia(MQ.mobile);
    const fine = window.matchMedia(MQ.fine);
    const cleanups: (() => void)[] = [];
    const on = (t: EventTarget, type: string, fn: (e: Event) => void, o?: AddEventListenerOptions) => {
      t.addEventListener(type, fn, o);
      cleanups.push(() => t.removeEventListener(type, fn, o));
    };

    /* ── The mode: the world (default, §9.13.7) or the flat strip (reduced motion, gates, fallback) ───────────── */
    const cap = mondeCapable();
    // (a phone on its side, wider than the phone layout and under 520 px tall, has no room for the ring over its
    // copy: it takes the flat strip, the designed fallback)
    const lowWide = window.innerHeight < 520 && !phoneMQ.matches;
    let mode: "monde" | "plat" = !reduce && cap.ok && !lowWide ? "monde" : "plat";
    scope.dataset.gx = mode;
    let dead = false;

    /* ── Metrics (on refresh, never per frame) ──────────────────────────────────────────────────────────── */
    let trackTop = 0, trackH = 1, stageH = 1, W = 1, H = 1, holdPx = 0, barH = 0, barClear = 0, liftPx = 0;
    const holdProbe = $(".gx-holdp"), gapProbe = $(".gx-gapp");
    let door: GRect | null = null;
    let box: GRect = { x: 0, y: 0, w: 1, h: 1 };
    const S = (): Score => (phoneMQ.matches ? SCORE.phone : SCORE.desk);
    const headPx = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--head")) || (phoneMQ.matches ? 56 : 72);
    const dockEl = () => $(phoneMQ.matches ? ".gx-dock--m" : ".gx-dock--l");
    function measure() {
      const r = track.getBoundingClientRect();
      trackTop = r.top + window.scrollY;
      trackH = track.offsetHeight;
      stageH = stage.offsetHeight;
      holdPx = holdProbe ? holdProbe.offsetHeight : 0;
      W = stage.clientWidth; H = stage.clientHeight;
      const sec = scope.getBoundingClientRect(), d = dockEl()?.getBoundingClientRect();
      door = d && d.width > 40 ? { x: d.left - sec.left, y: d.top - sec.top, w: d.width, h: d.height } : null;
      // the ring's box: its far side rises to the header's safe area at most (its height + 24 px; on phones the far
      // points may come 10 px under the capsules, never copy), the front card's foot stands on the box's bottom edge,
      // a quiet zone above the copy's first line (§9.19: the foot's contact shadow and short reflection, then 24 px)
      const m = phoneMQ.matches ? Math.max(16, head.offsetLeft) : Math.max(24, head.offsetLeft * 0.5);
      const top = headPx() + (phoneMQ.matches ? 10 : 24);
      const gap = gapProbe ? gapProbe.offsetHeight : 48;
      // a tall screen: the ring and its copy stand together in the middle of the stage (the air left over is shared
      // out above the ring and under the copy; the index and the chips keep the foot)
      let bottom = band.offsetTop + liftPx - gap;
      box = { x: m, y: top, w: W - 2 * m, h: Math.max(120, bottom - top) };
      const lift = gl && glReady ? Math.max(0, Math.round((box.h - gl.span(W, H, box)) * (phoneMQ.matches ? 0.4 : 0.5))) : liftPx;
      if (lift !== liftPx) { liftPx = lift; scope.style.setProperty("--gx-lift", lift + "px"); }
      bottom -= liftPx;
      box.h = Math.max(120, bottom - top);
      // the letterbox: how far a bar may come up before it nears the copy's last line
      const bar = document.querySelector<HTMLElement>(".cine .cine-bar--bas");
      barH = bar ? bar.offsetHeight : 0;
      barClear = Math.max(0, stageH - band.offsetTop - band.offsetHeight - (phoneMQ.matches ? 8 : 24));
    }
    /** Where the scroll is in the score (svh), and what it means. */
    function state() {
      const s = S(), T = travelOf(s);
      const travelPx = Math.max(1, trackH - stageH - holdPx);
      const y = clamp01((window.scrollY - trackTop) / travelPx) * T;
      // after the exit: the hold (the next chapter rising over the pinned ring), then the stage leaving the screen
      const out = clamp01((window.scrollY - trackTop - travelPx) / Math.max(1, holdPx + stageH));
      const e = clamp01(y / s.entry);
      const ur = Math.min(N - 1, Math.max(0, (y - s.entry) / s.step));
      const x = clamp01((y - s.entry - (N - 1) * s.step) / s.exit);
      const u = e < 1 ? e - 1 : x > 0 ? N - 1 + x : ur;
      const active = e < 1 ? 0 : x > 0 ? N - 1 : Math.round(ur);
      return { y, e, ur, x, u, active, s, T, travelPx, out };
    }
    const yOf = (k: number) => { const s = S(), T = travelOf(s); return trackTop + ((s.entry + k * s.step) / T) * Math.max(1, trackH - stageH - holdPx); };

    /* ── « Replier »: the stand film folds into the door (desktop) or the first card (phones) ──────────────── */
    let folding = false, cleared = true, docking = false;
    const inFilm = () => scope.getBoundingClientRect().top > -2;
    function veil() {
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

    /* ── The head: thread, « Huit ateliers. », chapeau (on the landing; it leaves as the ring forms) ────────── */
    const thread = $(".gx-thread"), title = $(".gx-title"), lead = $(".gx-lead");
    const headTl = gsap.timeline({ paused: true });
    if (!reduce) {
      const spT = thread ? splitText(thread) : null, spH = title ? splitText(title) : null;
      const desk = !phoneMQ.matches;
      if (spT) headTl.fromTo(spT.inners, { yPercent: 125 }, { yPercent: 0, duration: 1.1, ease: "mm-out" }, 0);
      if (spH) headTl.fromTo(spH.inners, { yPercent: 125 }, { yPercent: 0, duration: 1.1, ease: "mm-out", stagger: lineDelays(spH, desk ? 0.08 : 0.07) }, 0.06);
      if (lead) headTl.fromTo(lead, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: "mm-out" }, 0.24);
      headTl.progress(0);
    }
    let headPassed = false, headWanted = false, headIn = true;
    function headPlay() {
      const want = headPassed && headIn && (cleared || !folding);
      if (want === headWanted || reduce) return;
      headWanted = want;
      if (want) headTl.timeScale(1).play(); else headTl.timeScale(2.4).reverse();
    }
    const headST = ScrollTrigger.create({
      trigger: scope, start: () => (phoneMQ.matches ? "top 88%" : "top 62%"), end: "max",
      onEnter: () => { headPassed = true; headPlay(); }, onLeaveBack: () => { headPassed = false; headPlay(); },
    });
    if (headST.isActive) { headPassed = true; headWanted = true; headTl.progress(1); }
    cleanups.push(() => headST.kill());

    /* ── The rooms: one atelier's copy at a time, lines in masks on their own clock (out .34 s, in from .2 s) ── */
    // The pill « Ouvrir l’atelier » sits at the same place in every room: it is handed from one room to the next in
    // the same frame, so it never greys nor blinks while the names change (§9.13.2 « the pill never greys »).
    type Room = { el: HTMLElement; name: HTMLElement[]; rest: HTMLElement[]; go: HTMLElement[] };
    const R: Room[] = rooms.map(el => {
      const nameEl = el.querySelector<HTMLElement>(".gx-room-name");
      const sp = nameEl && !reduce ? splitText(nameEl) : null;
      return { el, name: sp ? sp.inners : [], rest: Array.from(el.querySelectorAll<HTMLElement>(".gx-room-fam, .gx-room-line")), go: Array.from(el.querySelectorAll<HTMLElement>(".gx-room-go")) };
    });
    // nothing of a room shows before it is called (its name waits under its mask)
    if (!reduce && mode === "monde") R.forEach(r => { gsap.set(r.name, { yPercent: 150 }); gsap.set([...r.rest, ...r.go], { opacity: 0 }); });
    let roomShown = -1, roomWant = -1, roomAt = 0;
    function setRoomA11y(i: number) {
      R.forEach((r, k) => { const v = k === i; r.el.toggleAttribute("data-on", v); r.el.setAttribute("aria-hidden", String(!v)); r.el.inert = !v; });
    }
    function showRoom(i: number, cut = false) {
      if (i === roomWant) return;
      roomWant = i;
      const prev = roomShown >= 0 ? R[roomShown] : null;
      // a flick past several ateliers: a room still arriving is withdrawn at once (never two names crossing a third);
      // so is the copy when a bar of the letterbox comes back toward it (never a line under a bar)
      const hurried = cut || performance.now() - roomAt < 520;
      roomShown = i;
      roomAt = performance.now();
      setRoomA11y(i);
      if (prev && hurried) {
        prev.el.removeAttribute("data-leaving");
        gsap.set(prev.name, { yPercent: -165, overwrite: true });
        gsap.set([...prev.rest, ...prev.go], { opacity: 0, overwrite: true });
      } else if (prev) {
        // out: the lines leave upward past the top of their masks (which open .45 em above for accents)
        prev.el.setAttribute("data-leaving", "");
        gsap.to(prev.name, { yPercent: -165, duration: 0.34, ease: "mm-in", overwrite: true, onComplete: () => prev.el.removeAttribute("data-leaving") });
        // (the caption and the line go first, quickly: the name's lines pass their masks' tops without crossing them)
        gsap.to(prev.rest, { y: -6, opacity: 0, duration: 0.16, ease: "mm-in", overwrite: true });
        // the pill leaves with the copy only when no room follows (the exit); otherwise it is handed over at once
        if (i < 0) gsap.to(prev.go, { y: -10, opacity: 0, duration: 0.34, ease: "mm-in", overwrite: true, delay: 0.04 });
        else gsap.set(prev.go, { y: 0, opacity: 0, overwrite: true });
      }
      if (i < 0) return;
      const r = R[i];
      r.el.removeAttribute("data-leaving");
      const wait = prev && !hurried;
      if (r.name.length) gsap.fromTo(r.name, { yPercent: 150 }, { yPercent: 0, duration: 1.05, ease: "mm-out", delay: wait ? 0.2 : 0, overwrite: true, stagger: 0.05 });
      // (the caption comes in once the leaving name has cleared the top of its mask, which opens above it)
      gsap.fromTo(r.rest, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: "mm-out", delay: wait ? 0.36 : 0.06, overwrite: true, stagger: 0.06 });
      if (prev) gsap.set(r.go, { y: 0, opacity: 1, overwrite: true });
      else gsap.fromTo(r.go, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: "mm-out", delay: 0.18, overwrite: true });
    }

    /* ── The index and the chips: the active atelier, a travel on focus, hover intent and tap ─────────────── */
    let activeNow = -1;
    function setActive(k: number) {
      if (k === activeNow) return;
      activeNow = k;
      ix.forEach((a, i) => { if (i === k) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
      chips.forEach((c, i) => { if (i === k) c.setAttribute("aria-current", "true"); else c.removeAttribute("aria-current"); });
      const chip = chips[k];
      const row = chip?.parentElement;
      if (chip && row && row.scrollWidth > row.clientWidth + 2) {
        const want = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
        row.scrollTo({ left: Math.max(0, want), behavior: reduce ? "auto" : "smooth" });
      }
      // the door follows the front atelier while the world is not drawing yet (never a stale picture)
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
    let hover = -1, press = -1, gone = -1, tap = -1;
    const drawing = () => mode === "monde" && glReady && !!gl && !monde?.isFallback;
    function toPlat() {
      if (mode === "plat") return;
      mode = "plat";
      teardownWorld();
      scope.dataset.gx = "plat";
      scope.removeAttribute("data-gx-ready");
      scope.style.removeProperty("--gx-lift"); liftPx = 0;
      setRoomA11y(-1);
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
      gl = mountG(monde, { cards: ORDER.map(slug => ({ slug, photo: photoOf(slug, phone), drawing: path(DESSIN[slug]) })), phone, signal: ctrl.signal });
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
        const [{ getMonde }, { mountGalerie }] = await Promise.all([import("../monde/monde"), import("../monde/galerie")]);
        if (dead) return;
        mountG = mountGalerie;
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
    let moving = false, lastSig = "";
    // the letterbox's amount (passages/cinema.ts sends it on every change), read through its own ease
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
      // the head leaves as the ring forms; the copy of the front atelier and the index arrive when it has formed and
      // the letterbox has all but left (a bar that comes back toward the copy's last line sends it away at once)
      const wantHead = st.e < 0.08;
      if (wantHead !== headIn) { headIn = wantHead; headPlay(); }
      // (a fast scroll: the title has gone before the first card crosses its lines, the copy before the ring moves)
      if (st.e > 0.24 && !reduce && headTl.progress() > 0) headTl.pause(0);
      const barred = barH > 0 && barEase(cineLevel) * barH > barClear;
      showRoom(st.e >= 0.9 && st.x < 0.04 && !barred && drawing() ? st.active : -1, barred || st.x > 0.16);
      scope.toggleAttribute("data-gx-ring", st.e >= 0.55 && st.x < 0.04);
      setActive(st.active);
      // the progress hook (the cinematographer's bars and intertitle): the phase, entry, exit, the front atelier
      const phase = window.scrollY < trackTop - 2 ? "avant" : st.e < 1 ? "entree" : st.x <= 0 ? "anneau" : st.x < 1 ? "sortie" : "apres";
      const sig = `${phase}|${st.e.toFixed(3)}|${st.x.toFixed(3)}|${st.u.toFixed(3)}|${st.out.toFixed(3)}`;
      if (sig !== lastSig) {
        lastSig = sig;
        if (scope.dataset.gxPhase !== phase) scope.dataset.gxPhase = phase;
        scope.style.setProperty("--gx-entry", st.e.toFixed(3));
        scope.style.setProperty("--gx-exit", st.x.toFixed(3));
        scope.style.setProperty("--gx-out", st.out.toFixed(3));
        window.dispatchEvent(new CustomEvent("mm:galerie", { detail: { mode, phase, entry: st.e, exit: st.x, out: st.out, u: st.u, active: st.active } }));
      }
      const away = drawing() && st.e > 0.004;
      doorEl.toggleAttribute("data-away", away);
      if (gl && glReady && inRange && window.scrollY >= trackTop - 2) {
        gl.draw({ u: st.u, entry: st.e, exit: st.x, out: st.out, door, box, hover, press, tap, grab: dragging, gone, active: st.active });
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
    let glideTw: gsap.core.Tween | null = null;
    const proxy = { y: 0 };
    function glideTo(y: number, duration: number, ease = "mm-glide") {
      glideTw?.kill();
      proxy.y = window.scrollY;
      if (Math.abs(proxy.y - y) < 1) return;
      glideTw = gsap.to(proxy, {
        y, duration, ease,
        onUpdate: () => scrollToTarget(proxy.y, { immediate: true, focus: false }),
        onComplete: () => { glideTw = null; idleSoon(); },
      });
    }
    function travel(k: number) {
      if (mode === "plat") {
        const card = stripList?.children[k] as HTMLElement | undefined;
        card?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest", inline: "start" });
        return;
      }
      const st = state();
      const y = yOf(Math.max(0, Math.min(N - 1, k)));
      const steps = Math.abs((st.e < 1 ? -1 : st.ur) - k);
      glideTo(y, Math.min(1.2, 0.55 + 0.12 * steps));
    }

    /* ── Settle: a slow stop near an atelier glides onto it (.5 s mm-glide); a flick passes them ─────────── */
    let idleT = 0, touching = false, dragging = false;
    function settle() {
      if (mode !== "monde" || dragging || touching || glideTw) return;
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

    /* ── Pointer: hover (pick), drag or swipe (inertia, then settle), click a card to travel to it ─────────── */
    let down: { x: number; y: number; t: number; y0: number; id: number; ur0: number } | null = null;
    let vx = 0, lastX = 0, lastT = 0;
    const localXY = (e: PointerEvent) => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const pxPerAtelier = () => (phoneMQ.matches ? 0.55 : 0.3) * W;
    on(stage, "pointermove", e => {
      const ev = e as PointerEvent;
      if (!drawing() || dragging || ev.pointerType !== "mouse" || !fine.matches) return;
      const [x, y] = localXY(ev);
      const id = gl!.pick(x, y);
      const st = state();
      const h = st.e >= 0.9 && st.x < 0.1 ? id : -1;
      stage.toggleAttribute("data-pointing", h >= 0 && !(ev.target as Element).closest("a, button"));
      if (h !== hover) { hover = h; frame(); }
    });
    on(stage, "pointerleave", () => { if (hover !== -1) { hover = -1; stage.removeAttribute("data-pointing"); frame(); } });
    on(stage, "pointerdown", e => {
      const ev = e as PointerEvent;
      if (!drawing() || ev.button !== 0) return;
      const t = ev.target as Element;
      if (t.closest("a:not(.gx-hit), button")) return;
      const st = state();
      if (st.e < 0.9 || st.x > 0.1) return;
      const [x, y] = localXY(ev);
      glideTw?.kill(); glideTw = null;
      down = { x: ev.clientX, y: ev.clientY, t: performance.now(), y0: window.scrollY, id: gl!.pick(x, y), ur0: st.ur };
      vx = 0; lastX = ev.clientX; lastT = performance.now();
      // the card under the finger answers the touch at once (it sinks a little and dims)
      tap = down.id;
      // pressing the front card: it starts to unbend (the route's flight takes it from the hit link's rect)
      if (down.id === st.active && hit.hasAttribute("data-on")) press = st.active;
      if (tap >= 0 || press >= 0) frame();
    });
    on(window, "pointermove", e => {
      const ev = e as PointerEvent;
      if (!down) return;
      const dx = ev.clientX - down.x, dy = ev.clientY - down.y;
      if (!dragging) {
        if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
        dragging = true;
        press = -1; tap = -1;
        scope.setAttribute("data-gx-drag", "");
        hit.removeAttribute("data-on");
      }
      const now = performance.now(), dt = Math.max(1, now - lastT);
      vx = vx * 0.6 + ((ev.clientX - lastX) / dt) * 1000 * 0.4;
      lastX = ev.clientX; lastT = now;
      const s = S(), T = travelOf(s), per = (s.step / T) * Math.max(1, trackH - stageH - holdPx);
      const lo = yOf(0) - per * 0.35, hi = yOf(N - 1) + per * 0.35;
      const y = Math.min(hi, Math.max(lo, down.y0 - (dx / pxPerAtelier()) * per));
      scrollToTarget(y, { immediate: true, focus: false });
    }, { passive: true });
    const release = (e: Event) => {
      if (!down) return;
      const wasDrag = dragging;
      const d = down;
      down = null;
      if (tap >= 0) { tap = -1; frame(); }
      if (!wasDrag) {
        // a press that does not become a route lets the card bend back
        if (press >= 0) window.setTimeout(() => { if (gone < 0 && press >= 0) { press = -1; frame(); } }, e.type === "pointercancel" ? 0 : 480);
        return;
      }
      dragging = false;
      window.setTimeout(() => scope.removeAttribute("data-gx-drag"), 0);
      // inertia: the flick carries on, then the ring settles on the nearest atelier
      const st = state();
      const carry = (-vx * 0.28) / pxPerAtelier();
      const k = Math.max(0, Math.min(N - 1, Math.round(st.ur + carry)));
      const steps = Math.abs(k - st.ur);
      glideTo(yOf(k), Math.min(1.1, 0.45 + 0.18 * steps), "mm-out");
      void d.id;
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
      const k = id % N, st = state();
      if (k !== st.active || st.e < 1) { travel(k); return; }
      // the front atelier's drawing (or its photograph before the hit link is placed): open it
      if (placeHit()) hit.click();
    });
    // the pressed card is hidden while its picture flies to the atelier page (never a double)
    on(window, "mm:route-start", e => {
      const href = (e as CustomEvent<{ href?: string }>).detail?.href ?? "";
      const k = ORDER.findIndex(s => href.includes("/ateliers/" + s + "/"));
      if (k >= 0 && k === activeNow && drawing()) { gone = k; press = -1; frame(); }
    });
    on(window, "pageshow", () => { if (gone >= 0) { gone = -1; frame(); } });
    // the régisseur may ask before it measures the flight's source (Request to chrome: « mm:route-prepare »): the front
    // card unbends to flat (.22 s), the hit link takes its flat rect, then « mm:route-ready » lets the flight start
    on(window, "mm:route-prepare", e => {
      const href = (e as CustomEvent<{ href?: string }>).detail?.href ?? "";
      const k = ORDER.findIndex(s => href.includes("/ateliers/" + s + "/"));
      const ready = () => window.dispatchEvent(new CustomEvent("mm:route-ready", { detail: { href } }));
      if (k < 0 || k !== activeNow || !drawing()) { ready(); return; }
      press = k; frame();
      window.setTimeout(() => { moving = false; placeHit(); ready(); }, 220);
    });
    on(window, "touchstart", () => { touching = true; }, { passive: true });
    on(window, "touchend", () => { touching = false; idleSoon(); }, { passive: true });

    /* keyboard: the index travels on focus; ← and → inside the stage go to the previous or next atelier */
    ix.forEach((a, i) => {
      on(a, "focus", () => { if (mode === "monde") travel(i); });
      let t = 0;
      on(a, "pointerenter", e => { if ((e as PointerEvent).pointerType !== "mouse" || mode !== "monde") return; window.clearTimeout(t); t = window.setTimeout(() => travel(i), 220); });
      on(a, "pointerleave", () => window.clearTimeout(t));
    });
    chips.forEach((c, i) => on(c, "click", () => travel(i)));
    on(scope, "keydown", e => {
      const ev = e as KeyboardEvent;
      if (mode !== "monde" || (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft")) return;
      if ((ev.target as Element).closest("input, textarea")) return;
      const st = state();
      if (st.e < 1 || st.x > 0) return;
      ev.preventDefault();
      travel(Math.max(0, Math.min(N - 1, st.active + (ev.key === "ArrowRight" ? 1 : -1))));
    });

    /* ── Scroll: the stage's range (the world's canvas lives here only while it can be seen) ───────────────── */
    measure();
    const scrollST = ScrollTrigger.create({
      trigger: track, start: "top bottom", end: "bottom top", invalidateOnRefresh: true,
      onUpdate: onScrollFrame,
      onRefresh: () => { measure(); frame(); veil(); },
    });
    const range = ScrollTrigger.create({
      trigger: track, start: "top top+=2", end: "bottom top",
      onToggle: self => {
        inRange = self.isActive;
        if (inRange) { stageHd?.activate(); frame(); } else { stageHd?.deactivate(); hover = -1; }
      },
    });
    inRange = range.isActive;
    cleanups.push(() => { scrollST.kill(); range.kill(); });

    // the world is created as the visitor nears the section (three screens ahead), never in the first load
    const near = new IntersectionObserver(entries => {
      if (entries.some(en => en.isIntersecting)) { near.disconnect(); void startWorld(); }
    }, { rootMargin: "300% 0px 300% 0px" });
    if (mode === "monde") near.observe(scope);
    cleanups.push(() => near.disconnect());

    // a rotation or a resize across the phone breakpoint rebuilds the ring with its own textures
    const onBreak = () => { ScrollTrigger.refresh(); if (mode === "monde" && monde) mountWorld(); };
    phoneMQ.addEventListener("change", onBreak);
    cleanups.push(() => phoneMQ.removeEventListener("change", onBreak));

    setRoomA11y(-1);
    setActive(0);
    frame();
    veil();

    return () => {
      dead = true;
      window.clearTimeout(idleT);
      glideTw?.kill();
      cleanups.forEach(fn => fn());
      teardownWorld();
      R.forEach(r => { gsap.killTweensOf(r.name); gsap.killTweensOf(r.rest); gsap.killTweensOf(r.go); });
      headTl.kill();
      guarded.forEach(el => el.removeAttribute("data-veil"));
      doorEl.removeAttribute("data-docking"); doorEl.removeAttribute("data-away");
      scope.removeAttribute("data-gx-ready"); scope.removeAttribute("data-gx-ring");
      scope.style.removeProperty("--gx-entry"); scope.style.removeProperty("--gx-exit"); scope.style.removeProperty("--gx-out"); scope.style.removeProperty("--gx-lift");
      delete scope.dataset.gx; delete scope.dataset.gxPhase;
    };
  }, []);

  const s0 = ORDER[0], p0 = atelierPlate[s0];
  const vars = { "--gx-travel-d": travelOf(SCORE.desk) + "svh", "--gx-travel-m": travelOf(SCORE.phone) + "svh" } as CSSProperties;
  return <section ref={root} className="gx" data-section="ateliers" data-hour="jour" aria-labelledby="gx-title" style={vars} suppressHydrationWarning>
    <span id="ateliers" className="gx-anchor" aria-hidden="true"/>
    {/* the dock targets of « Replier »: static spans in the flow at the door's rect (never inside the sticky stage) */}
    <span className="gx-dock gx-dock--l" data-dock-target="ateliers" aria-hidden="true"/>
    <span className="gx-dock gx-dock--m" data-dock-target="ateliers-mobile" aria-hidden="true"/>
    {/* measures --gx-hold (the optional hold after the exit; see the header) */}
    <span className="gx-holdp" aria-hidden="true"/>
    {/* measures --gx-ring-gap (the quiet zone between the front card's foot and the copy) */}
    <span className="gx-gapp" aria-hidden="true"/>

    <div className="gx-track">
      <div className="gx-stage" suppressHydrationWarning>
        {/* « Le monde »: the world's canvas is moved here while the gallery can be seen */}
        <div className="gx-canvas" aria-hidden="true"/>

        <header className="gx-head">
          {/* the thread of the home's story (§9.9), small, just above its section's title */}
          <p className="t-caption gx-thread" data-guard="">Huit ateliers. Une signature.</p>
          <h2 id="gx-title" className="t-statement gx-title" data-guard="">Huit ateliers.</h2>
          <p className="t-lead gx-lead" data-guard="">Un métier pour un besoin précis, ou plusieurs ateliers pour porter votre projet du premier croquis au jour&nbsp;J.</p>
        </header>

        {/* the door: the stand's last view, where « Replier » lands; the first card of the ring */}
        <a className="gx-door" href={atelierPath(s0)} tabIndex={-1} aria-hidden="true" data-cursor-label="Ouvrir l’atelier" draggable={false}>
          <picture>
            <source media="(max-width: 767px)" srcSet={path(p0.windowMobile.webp)}/>
            <img src={path(p0.window.webp)} alt="" width={p0.window.width} height={p0.window.height} decoding="async" draggable={false} data-shared={"atelier-" + s0}/>
          </picture>
        </a>

        {/* the front card's link (placed by the world over the card when the ring rests) */}
        <a className="gx-hit" href={atelierPath(s0)} tabIndex={-1} aria-hidden="true" data-cursor-label="Ouvrir l’atelier" data-route-prepare="" draggable={false}>
          <img alt="" decoding="async" draggable={false}/>
        </a>

        <div className="gx-band">
          <div className="gx-rooms">
            {ORDER.map((slug, i) => {
              const a = atelierPlate[slug];
              return <div key={slug} className="gx-room" data-i={i} aria-hidden="true">
                <p className="t-caption gx-room-fam"><span>{FAMILY[slug]}</span><span aria-hidden="true"> · </span><span>{i + 1}&nbsp;sur&nbsp;{N}</span></p>
                <h3 className="t-index gx-room-name">{a.name}</h3>
                <p className="t-body gx-room-line">{a.delivery}</p>
                <p className="gx-room-go"><Pill href={atelierPath(slug)} variant="ink" icon="fleche" aria-label={"Ouvrir l’atelier " + a.name}>Ouvrir l’atelier</Pill></p>
              </div>;
            })}
          </div>

          {/* the index of the eight, always reachable (a list for every visitor; Tab travels the ring) */}
          <nav className="gx-index" aria-label="Les huit ateliers">
            {atelierFamilies.map(f => {
              const id = "gx-fam-" + f.slugs[0];
              return <div key={f.name} className="gx-fam" role="group" aria-labelledby={id}>
                <p className="t-caption gx-fam-name" id={id}>{f.name}</p>
                <ul role="list">
                  {f.slugs.map(slug => <li key={slug}>
                    <a className="gx-ix t-ui" href={atelierPath(slug)} data-i={ORDER.indexOf(slug)} aria-current={slug === s0 ? "true" : undefined}>{atelierPlate[slug].name}</a>
                  </li>)}
                </ul>
              </div>;
            })}
          </nav>
          {/* phones: the eight as chips in thumb reach (a tap brings the atelier to the front); the row scrolls inside
              the gutters and fades at both ends, so the overflow probe's « edge » rule does not apply to its chips */}
          <div className="gx-chips" role="group" aria-label="Choisir un atelier" data-collide-ignore="">
            {ORDER.map((slug, i) => <button key={slug} type="button" className="chip gx-chip" data-i={i} aria-current={i === 0 ? "true" : undefined}>{atelierPlate[slug].name}</button>)}
          </div>
        </div>
      </div>
    </div>

    {/* Reduced motion, no world: the sixteen cards as one flat strip (the photograph, then its drawing) */}
    <div className="gx-strip">
      <ul className="gx-strip-list" role="list" aria-label="Les huit ateliers en images">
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
    </div>
  </section>;
}
