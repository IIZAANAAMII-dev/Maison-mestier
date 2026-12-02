"use client";

/*
 * « La galerie, un monde » (gallery v3, owner: ateliers · spec /v4/galerie-monde/spec.md, completing direction §9.16,
 * §9.20, §9.22). The eight ateliers as a ring of sixteen cards in the home's one WebGL world
 * (components/trace/monde/galerie.ts): « La rotonde blanche », entered by « La porte ».
 *
 *   Landing   « Replier » folds the stand film into the door (the stand's last view, columns 7–12): card 0, flat,
 *             pixel for pixel. The thread, « Huit ateliers. » and the chapeau stand on the left.
 *   Entry     the page is a wall and the door is its opening: the eye goes forward through its red lacquer reveal
 *             (90 svh on desktop, 64 on phones). The head leaves (e ≥ .09); the white wall of the hall lights up
 *             through the door (.gx-salle); « bam »: the reveal leaves the frame and the bars open (e .34 → .50); the
 *             lacquer track pours out under the ring as a tide; the other cards drop out of their points and land;
 *             the front ones develop; the name rises on the wall (e ≥ .80); the copy arrives on the lacquer (e ≥ .93).
 *   Ring      one atelier at the front: its name on the far wall (ink on white, behind the far points), its family,
 *             its plain line and « Ouvrir l’atelier » on the lacquer (ivory), « n sur 8 » and the index on the right.
 *             The turn is liquid (one flow signal L, exactly 0 at rest); the name changes only once |L| < .25. Hover a
 *             card: 2 % closer, one light sweep, its depth opens toward the pointer; a side card shows its name in the
 *             glass label. Click the front card or the pill: the card unbends and flies to the atelier page.
 *   Exit      the copy, the index and the name leave (x .04); the eye rises; the points fall as drops into the
 *             lacquer, which floods the floor; the half bars bring « IV · Ce que nous promettons »; the last frame is
 *             the ground of « Nos essentiels » rising over it (the hold, --gx-hold).
 * Phones: the same world (the name on two lines, the ring, the copy centred on the lacquer, the chips in thumb reach).
 * Reduced motion, no WebGL world (gates, fallback), a phone on its side, no script: the flat strip of the sixteen cards
 * in the rotonde's colours (white to porcelain, a lacquer band carrying the index); the landing composition is kept.
 *
 * The progress hook: on section.gx, data-gx-phase ("avant" · "entree" · "anneau" · "sortie" · "apres"), data-gx-ring
 * while the ring is formed, --gx-entry / --gx-exit / --gx-out (0 → 1), --gx-pied (the wall's foot, px); the window
 * event « mm:galerie » { mode, phase, entry, exit, out, u, active, liquid } on every change.
 * The dock contract (SequenceMotion.tsx): [data-dock-target="ateliers"] (desktop) and "ateliers-mobile" (phones) are
 * static spans in the section's flow at the door's rect; mm:dock phases hide the door until « land ».
 */
import { useRef, type CSSProperties } from "react";
import { atelierPath, path } from "../../../lib/maison";
import { atelierFamilies, atelierPlate } from "../../../lib/pavillon";
import { MQ, lineDelays, scrollToTarget, splitText, useMotion } from "../../../lib/motion";
import { mondeCapable, onMondeState } from "../monde/gate";
import { headerGround } from "../passages/cinema";
import { Pill } from "../../global/ui";
import type { Monde, StageHandle } from "../monde/monde";
import type { Galerie as GL, GRect } from "../monde/galerie";
import "./galerie.css";

const N = 8;
const ORDER = atelierFamilies.flatMap(f => f.slugs);
const FAMILY: Record<string, string> = Object.fromEntries(atelierFamilies.flatMap(f => f.slugs.map(s => [s, f.name])));
const DESSIN: Record<string, string> = {
  "stands-salons": "/dessins/atelier-stands.svg", evenement: "/dessins/atelier-evenement.svg", ephemere: "/dessins/atelier-ephemere.svg",
  intendance: "/dessins/atelier-intendance.svg", identite: "/dessins/atelier-identite.svg", contenu: "/dessins/atelier-contenu.svg",
  digital: "/dessins/atelier-digital.svg", visibilite: "/dessins/atelier-visibilite.svg",
};
/** The score, in svh of scroll (spec §3): the entry (the door becomes the ring), one step per atelier, the exit. */
const SCORE = { desk: { entry: 90, step: 28, exit: 60 }, phone: { entry: 64, step: 24, exit: 48 } } as const;
type Score = (typeof SCORE)["desk"] | (typeof SCORE)["phone"];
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

export default function Galerie() {
  const root = useRef<HTMLElement>(null);

  useMotion(root, ({ gsap, ScrollTrigger, reduce, scope }) => {
    const $ = <T extends Element = HTMLElement>(s: string) => scope.querySelector(s) as T | null;
    const $$ = <T extends Element = HTMLElement>(s: string) => Array.from(scope.querySelectorAll<T>(s) as NodeListOf<T>);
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
    const fine = window.matchMedia(MQ.fine);
    const cleanups: (() => void)[] = [];
    const on = (t: EventTarget, type: string, fn: (e: Event) => void, o?: AddEventListenerOptions) => {
      t.addEventListener(type, fn, o);
      cleanups.push(() => t.removeEventListener(type, fn, o));
    };

    /* ── The mode: the world (default) or the flat strip (reduced motion, gates, fallback, a phone on its side) ── */
    const cap = mondeCapable();
    const lowWide = window.innerHeight < 520 && !phoneMQ.matches;
    let mode: "monde" | "plat" = !reduce && cap.ok && !lowWide ? "monde" : "plat";
    scope.dataset.gx = mode;
    let dead = false;

    /* ── Metrics (on refresh, never per frame) ──────────────────────────────────────────────────────────── */
    let trackTop = 0, trackH = 1, stageH = 1, W = 1, H = 1, holdPx = 0, barH = 0, barClear = 0;
    const holdProbe = $(".gx-holdp"), gapProbe = $(".gx-gapp");
    let door: GRect | null = null;
    let box: GRect = { x: 0, y: 0, w: 1, h: 1 };
    let copyBox: GRect | null = null, nameBox: GRect | null = null;
    const S = (): Score => (phoneMQ.matches ? SCORE.phone : SCORE.desk);
    const dockEl = () => $(phoneMQ.matches ? ".gx-dock--m" : ".gx-dock--l");
    const rel = (r: DOMRect, s: DOMRect): GRect => ({ x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height });
    function measure() {
      const r = track.getBoundingClientRect();
      trackTop = r.top + window.scrollY;
      trackH = track.offsetHeight;
      stageH = stage.offsetHeight;
      holdPx = holdProbe ? holdProbe.offsetHeight : 0;
      W = stage.clientWidth; H = stage.clientHeight;
      const sec = scope.getBoundingClientRect(), d = dockEl()?.getBoundingClientRect();
      door = d && d.width > 40 ? { x: d.left - sec.left, y: d.top - sec.top, w: d.width, h: d.height } : null;
      const sr = stage.getBoundingClientRect();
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
      if (gl && glReady) scope.style.setProperty("--gx-pied", gl.horizon(W, H, box).toFixed(1) + "px");
      const bar = document.querySelector<HTMLElement>(".cine .cine-bar--bas");
      barH = bar ? bar.offsetHeight : 0;
      barClear = Math.max(0, stageH - band.offsetTop - band.offsetHeight - (phone ? 8 : 24));
    }
    function state() {
      const s = S(), T = travelOf(s);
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

    /* ── The head: thread, « Huit ateliers. », chapeau (on the landing; it leaves by its masks at e ≥ .09) ──── */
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
      // (out in .78 s: today's timeline reversed, faster)
      if (want) headTl.timeScale(1).play(); else headTl.timeScale(1.55).reverse();
    }
    const headST = ScrollTrigger.create({
      trigger: scope, start: () => (phoneMQ.matches ? "top 88%" : "top 62%"), end: "max",
      onEnter: () => { headPassed = true; headPlay(); }, onLeaveBack: () => { headPassed = false; headPlay(); },
    });
    if (headST.isActive) { headPassed = true; headWanted = true; headTl.progress(1); }
    cleanups.push(() => headST.kill());

    /* ── The names on the wall: one at a time, lines in masks; a name changes only when the liquid has calmed
          (|L| < .25: a flick never strobes names); in 1.1 s mm-out, out .34 s mm-in ─────────────────────────── */
    const nameLines = names.map(el => (!reduce ? splitText(el).inners : [] as HTMLElement[]));
    if (!reduce && mode === "monde") nameLines.forEach(l => gsap.set(l, { yPercent: 115 }));
    let nameShown = -1, nameWant = -1, flowL = 0;
    function syncName(force = false) {
      if (nameWant === nameShown) return;
      if (!force && nameWant >= 0 && nameShown >= 0 && Math.abs(flowL) >= 0.25) return;
      const prev = nameShown;
      nameShown = nameWant;
      names.forEach((el, k) => { el.toggleAttribute("data-on", k === nameShown); el.setAttribute("aria-hidden", String(k !== nameShown)); });
      // never two readable names stacked (client review, 1 Dec): a name still leaving from an earlier change is cut
      // at once; the outgoing one leaves in .30 s, and the incoming one starts rising only once it has gone
      names.forEach((el, k) => {
        if (k === prev || k === nameShown || !el.hasAttribute("data-leaving")) return;
        gsap.killTweensOf(nameLines[k]); gsap.set(nameLines[k], { yPercent: 115 }); el.removeAttribute("data-leaving");
      });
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

    /* ── The index, the chips, « n sur 8 » (the numeral rolls the turn's way), the bead under the current name ── */
    let activeNow = -1;
    function placeBead() {
      if (!bead || !indexNav || activeNow < 0) return;
      const a = ix[activeNow];
      if (!a || !a.getClientRects().length) return;
      const nr = indexNav.getBoundingClientRect(), ar = a.getBoundingClientRect();
      bead.style.width = ar.width.toFixed(1) + "px";
      bead.style.transform = `translate3d(${(ar.left - nr.left).toFixed(1)}px, ${(ar.bottom - nr.top - 7).toFixed(1)}px, 0)`;
    }
    function setActive(k: number) {
      if (k === activeNow) return;
      const prev = activeNow;
      activeNow = k;
      ix.forEach((a, i) => { if (i === k) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
      chips.forEach((c, i) => { if (i === k) c.setAttribute("aria-current", "true"); else c.removeAttribute("aria-current"); });
      if (countN) {
        countN.textContent = String(k + 1);
        if (prev >= 0 && !reduce) gsap.fromTo(countN, { yPercent: k > prev ? 100 : -100 }, { yPercent: 0, duration: 0.45, ease: "mm-out", overwrite: true });
      }
      scope.style.setProperty("--gx-prog", ((k + 1) / N).toFixed(4));
      placeBead();
      const chip = chips[k];
      const row = chip?.parentElement;
      if (chip && row && row.scrollWidth > row.clientWidth + 2) {
        const want = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
        row.scrollTo({ left: Math.max(0, want), behavior: reduce ? "auto" : "smooth" });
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
    function toPlat() {
      if (mode === "plat") return;
      mode = "plat";
      teardownWorld();
      scope.dataset.gx = "plat";
      scope.removeAttribute("data-gx-ready");
      setRoomA11y(-1);
      headerGround("galerie", null);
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
        onFlow: L => {
          flowL = L;
          syncName();
          if (Math.abs(L) > 0.1 && stage.hasAttribute("data-cursor-label")) stage.removeAttribute("data-cursor-label");
        },
        onHorizon: y => scope.style.setProperty("--gx-pied", y.toFixed(1) + "px"),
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
    let moving = false, lastSig = "", groundOn = false;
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
      const wantHead = st.e < 0.09;
      if (wantHead !== headIn) { headIn = wantHead; headPlay(); }
      if (st.e > 0.2 && !reduce && headTl.progress() > 0) headTl.pause(0);
      const barred = barH > 0 && barEase(cineLevel) * barH > barClear;
      // the name rises on the wall at e ≥ .80; the copy and the index arrive on the lacquer at e ≥ .93, bars gone
      nameWant = st.e >= 0.8 && st.x < 0.04 && drawing() ? st.active : -1;
      syncName(nameWant < 0);
      showRoom(st.e >= 0.93 && st.x < 0.04 && !barred && drawing() ? st.active : -1, barred || st.x > 0.16);
      scope.toggleAttribute("data-gx-ring", st.e >= 0.93 && st.x < 0.04);
      setActive(st.active);
      // the header over the sage the world paints before « Nos essentiels » shows: the essentials say their own ground
      const ground = false;
      if (ground !== groundOn) { groundOn = ground; headerGround("galerie", ground ? "laque" : null); }
      const phase = window.scrollY < trackTop - 2 ? "avant" : st.e < 1 ? "entree" : st.x <= 0 ? "anneau" : st.x < 1 ? "sortie" : "apres";
      const sig = `${phase}|${st.e.toFixed(3)}|${st.x.toFixed(3)}|${st.u.toFixed(3)}|${st.out.toFixed(3)}`;
      if (sig !== lastSig) {
        lastSig = sig;
        if (scope.dataset.gxPhase !== phase) scope.dataset.gxPhase = phase;
        scope.style.setProperty("--gx-entry", st.e.toFixed(3));
        scope.style.setProperty("--gx-exit", st.x.toFixed(3));
        scope.style.setProperty("--gx-out", st.out.toFixed(3));
        window.dispatchEvent(new CustomEvent("mm:galerie", { detail: { mode, phase, entry: st.e, exit: st.x, out: st.out, u: st.u, active: st.active, liquid: flowL } }));
      }
      const away = drawing() && st.e > 0.004;
      doorEl.toggleAttribute("data-away", away);
      if (gl && glReady && inRange && window.scrollY >= trackTop - 2) {
        gl.draw({ u: st.u, entry: st.e, exit: st.x, out: st.out, door, box, hover, ptr, stagePtr, drag: dragPar, press, tap, grab: dragging, gone, open: opening, active: st.active, copy: copyBox, name: nameBox });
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
    function glideTo(y: number, duration: number, easeName = "mm-glide", done?: () => void) {
      glideTw?.kill();
      proxy.y = window.scrollY;
      if (Math.abs(proxy.y - y) < 1) { done?.(); return; }
      glideTw = gsap.to(proxy, {
        y, duration, ease: easeName,
        onUpdate: () => scrollToTarget(proxy.y, { immediate: true, focus: false }),
        onComplete: () => { glideTw = null; idleSoon(); done?.(); },
      });
    }
    /** `say`: a keyboard or index travel announces its arrival once (« {name}, {n} sur 8 »). */
    function travel(k: number, say = false) {
      if (mode === "plat") {
        const card = stripList?.children[k] as HTMLElement | undefined;
        card?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest", inline: "start" });
        return;
      }
      const st = state();
      const kk = Math.max(0, Math.min(N - 1, k));
      const steps = Math.abs((st.e < 1 ? -1 : st.ur) - kk);
      glideTo(yOf(kk), Math.min(1.2, 0.55 + 0.12 * steps), "mm-glide", say && live ? () => { live.textContent = `${atelierPlate[ORDER[kk]].name}, ${kk + 1} sur ${N}`; } : undefined);
    }

    /* ── Settle; the jump's arrival (« Aller aux ateliers », the menu, #ateliers) glides through the entry ───── */
    let idleT = 0, touching = false, dragging = false, jumpAt = 0, jumpFrom = "", jumpOk = false, jumpWatch = 0, navT = 0;
    // The document this gallery belongs to: exact pathname (trailing slash kept) and query, fixed at mount.
    const docPath = location.pathname, docSearch = location.search;
    const cancelJump = () => { jumpAt = 0; jumpOk = false; window.clearInterval(jumpWatch); jumpWatch = 0; window.clearTimeout(navT); navT = 0; };
    /** The location confirms exactly the expected document (exact pathname, query) and #ateliers. */
    const jumpArrived = () => location.pathname === docPath && location.search === docSearch && location.hash === "#ateliers";
    /**
     * Void when: 5 s elapsed; another document or query; once the arrival was confirmed, any exit from #ateliers; before it,
     * a fragment other than the one we left / #ateliers (a managed navigation fires no hashchange).
     */
    const jumpVoid = () => performance.now() - jumpAt >= 5000 || location.pathname !== docPath || location.search !== docSearch
      || (jumpOk ? location.hash !== "#ateliers" : location.hash !== jumpFrom && location.hash !== "#ateliers");
    /** Pending → confirmed, once, when the location is exactly the expected document on #ateliers. */
    const jumpConfirm = () => { if (!jumpOk && jumpArrived()) { jumpOk = true; return true; } return false; };
    /**
     * The intent on #ateliers of THIS document. A click only makes it pending (`from` = the fragment we leave); it is
     * consumable once the location confirms the arrival. Until consumed (or 5 s), the URL stays watched, so a navigation
     * made with pushState, which fires no event, is confirmed or voided, including a departure after confirmation.
     */
    const armJump = (from: string) => {
      cancelJump();
      if (location.pathname !== docPath || location.search !== docSearch) return; // not this document: nothing to arm
      jumpAt = performance.now(); jumpFrom = from;
      if (jumpConfirm()) navSoon();
      jumpWatch = window.setInterval(() => {
        if (!jumpAt || jumpVoid()) { cancelJump(); return; }
        if (jumpConfirm()) navSoon();
      }, 100);
    };
    /**
     * Navigation callback, apart from the natural scroll's idle timer: it is bound to the intent that scheduled it, and it
     * only runs the jump. Absent, replaced, cancelled or unconfirmed at that moment, it does nothing — never an ordinary glide.
     */
    const navSoon = () => {
      window.clearTimeout(navT);
      const id = jumpAt;
      if (!id) return;
      navT = window.setTimeout(() => {
        navT = 0;
        if (dead || !id || jumpAt !== id || !jumpLive()) return;
        moving = false; settle(true); placeHit();
      }, 150);
    };
    const jumpLive = () => {
      if (!jumpAt) return false;
      if (jumpVoid()) { cancelJump(); return false; }
      jumpConfirm();
      return jumpOk;
    };
    function settle(fromNav = false) {
      if (mode !== "monde" || dragging || touching || glideTw) return;
      const st = state();
      const live = jumpLive();
      if (fromNav && !live) return; // a navigation callback never reaches the ordinary branches
      if (live) {
        // Consumed once, before the glide, so an ordinary scroll never re-arms it. Anywhere in the entry (e < 1) it glides to
        // the first card: the map, the title and the CTA are all in place without another gesture.
        if (st.e >= 1 || st.x > 0) cancelJump();
        else if (window.scrollY >= trackTop - H * 0.2) { cancelJump(); glideTo(yOf(0), st.e < 0.05 ? 1.6 : 0.8); return; }
      }
      if (fromNav) return; // the jump had nothing to do here (already past the entry): no ordinary glide from a navigation
      if (st.e >= 0.55 && st.e < 1) { glideTo(yOf(0), 0.6); return; }
      if (st.x > 0 && st.x < 0.12) { glideTo(yOf(N - 1), 0.55); return; }
      if (st.e >= 1 && st.x <= 0) {
        const k = Math.round(st.ur);
        if (Math.abs(st.ur - k) > 0.012) glideTo(yOf(k), 0.5);
      }
    }
    on(document, "click", e => {
      const ev = e as MouseEvent;
      const a = (ev.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      // Only a plain navigation counts: modified or non-primary clicks, other targets (new tab) and downloads change nothing here.
      if (!a || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      let u: URL;
      try { u = new URL(a.href, location.href); } catch { return; }
      const here = u.origin === location.origin && u.pathname === location.pathname && u.search === location.search;
      if (here && u.hash === "#ateliers") armJump(location.hash); // pending until the location confirms the arrival
      else cancelJump(); // the destination is elsewhere: the pending intent is void
    }, { capture: true });
    // A direct arrival, back/forward or a typed fragment on this document; any other fragment cancels the intent.
    const onFragment = () => { if (location.hash === "#ateliers") armJump("#ateliers"); else cancelJump(); };
    // hashchange carries its own destination: an event whose destination is no longer the current URL is stale (a managed
    // navigation moved on since) and must neither arm nor re-arm anything; the URL watcher decides for the current one.
    on(window, "hashchange", e => {
      let d: URL;
      try { d = new URL((e as HashChangeEvent).newURL); } catch { return; }
      if (d.href !== location.href) return;
      onFragment();
    });
    on(window, "popstate", onFragment);
    if (location.hash === "#ateliers") armJump("#ateliers");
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
    let down: { x: number; y: number; t: number; y0: number; id: number; ur0: number; touch: boolean; cw: number } | null = null;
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
      // contextual Awwwards cursor label: atelier name on flanking cards, « Ouvrir » on active card
      const label = Math.abs(flowL) <= 0.1
        ? (h >= 0 ? (h % N !== st.active ? atelierPlate[ORDER[h % N]].name : "Ouvrir") : "")
        : "";
      if (label) stage.setAttribute("data-cursor-label", label); else stage.removeAttribute("data-cursor-label");
      const sp: [number, number] = [Math.max(-1, Math.min(1, (x / Math.max(1, W)) * 2 - 1)), Math.max(-1, Math.min(1, 1 - (y / Math.max(1, stageH)) * 2))];
      let p: [number, number] | null = null;
      if (h >= 0) {
        const rc = gl!.cardRect(h);
        if (rc && rc.w > 1) p = [Math.max(-1, Math.min(1, ((x - rc.x) / rc.w) * 2 - 1)), Math.max(-1, Math.min(1, 1 - ((y - rc.y) / rc.h) * 2))];
      }
      const spMoved = !stagePtr || Math.abs(sp[0] - stagePtr[0]) + Math.abs(sp[1] - stagePtr[1]) > 0.012;
      const changed = h !== hover || spMoved || (p && (!ptr || Math.abs(p[0] - ptr[0]) + Math.abs(p[1] - ptr[1]) > 0.01));
      hover = h; ptr = p; stagePtr = sp;
      if (changed) frame();
    });
    on(stage, "pointerleave", () => {
      stage.removeAttribute("data-cursor-label");
      if (hover !== -1 || stagePtr) { hover = -1; ptr = null; stagePtr = null; stage.removeAttribute("data-pointing"); frame(); }
    });
    on(stage, "pointerdown", e => {
      const ev = e as PointerEvent;
      if (!drawing() || ev.button !== 0) return;
      const t = ev.target as Element;
      if (t.closest("a:not(.gx-hit), button")) return;
      const st = state();
      if (st.e < 0.9 || st.x > 0.1) return;
      const [x, y] = localXY(ev);
      glideTw?.kill(); glideTw = null;
      const id = gl!.pick(x, y);
      const rc = gl!.cardRect(st.active);
      down = { x: ev.clientX, y: ev.clientY, t: performance.now(), y0: window.scrollY, id, ur0: st.ur, touch: ev.pointerType !== "mouse", cw: rc ? rc.w : W * 0.4 };
      vx = 0; lastX = ev.clientX; lastT = performance.now();
      tap = down.id;
      if (down.id === st.active && hit.hasAttribute("data-on")) press = st.active;
      if (tap >= 0 || press >= 0) frame();
    });
    on(window, "pointermove", e => {
      const ev = e as PointerEvent;
      if (!down) return;
      const dx = ev.clientX - down.x, dy = ev.clientY - down.y;
      // on touch, the photographs' depth answers the finger (spec §8.2: no gyroscope)
      if (down.touch) { dragPar = Math.max(-1, Math.min(1, dx / Math.max(80, down.cw))); }
      if (!dragging) {
        if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy) * 1.2) { if (down.touch) frame(); return; }
        dragging = true;
        press = -1; tap = -1;
        scope.setAttribute("data-gx-drag", "");
        hit.removeAttribute("data-on");
      }
      const now = performance.now(), dt = Math.max(1, now - lastT);
      vx = vx * 0.6 + ((ev.clientX - lastX) / dt) * 1000 * 0.4;
      lastX = ev.clientX; lastT = now;
      const s = S(), T = travelOf(s), per = (s.step / T) * Math.max(1, trackH - stageH - holdPx);
      // the over-run at the first and last atelier is viscous: x′ = x / (1 + |x| / .35)
      const raw = down.ur0 - dx / pxPerAtelier();
      const over = raw < 0 ? raw : raw > N - 1 ? raw - (N - 1) : 0;
      const ur = over ? (raw < 0 ? 0 : N - 1) + over / (1 + Math.abs(over) / 0.35) : raw;
      scrollToTarget(yOf(0) + ur * per, { immediate: true, focus: false });
    }, { passive: true });
    const release = (e: Event) => {
      if (!down) return;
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
      const st = state();
      // a phone's slow swipe moves exactly one atelier; a flick carries on (v × .28 s), then settles (mm-out)
      const slow = d.touch && Math.abs(vx) < 1200;
      const k = slow ? Math.max(0, Math.min(N - 1, Math.round(d.ur0) + (st.ur > d.ur0 + 0.08 ? 1 : st.ur < d.ur0 - 0.08 ? -1 : 0)))
        : Math.max(0, Math.min(N - 1, Math.round(st.ur + (-vx * 0.28) / pxPerAtelier())));
      const steps = Math.abs(k - st.ur);
      glideTo(yOf(k), Math.min(1.1, 0.45 + 0.18 * steps), "mm-out");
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
    on(window, "touchstart", () => { touching = true; }, { passive: true });
    on(window, "touchend", () => { touching = false; idleSoon(); }, { passive: true });

    /* keyboard: the index travels on focus; ← → step, Home / End first and last (announced once on arrival) */
    ix.forEach((a, i) => {
      on(a, "focus", () => { if (mode === "monde") travel(i, true); });
      let t = 0;
      on(a, "pointerenter", e => { if ((e as PointerEvent).pointerType !== "mouse" || mode !== "monde") return; window.clearTimeout(t); t = window.setTimeout(() => travel(i), 220); });
      on(a, "pointerleave", () => window.clearTimeout(t));
    });
    chips.forEach((c, i) => on(c, "click", () => travel(i, true)));
    const prevBtn = $<HTMLButtonElement>(".gx-arrow--prev");
    const nextBtn = $<HTMLButtonElement>(".gx-arrow--next");
    if (prevBtn) on(prevBtn, "click", () => travel((state().active - 1 + N) % N, true));
    if (nextBtn) on(nextBtn, "click", () => travel((state().active + 1) % N, true));
    on(scope, "keydown", e => {
      const ev = e as KeyboardEvent;
      if (mode !== "monde" || !["ArrowRight", "ArrowLeft", "Home", "End"].includes(ev.key)) return;
      if ((ev.target as Element).closest("input, textarea")) return;
      const st = state();
      if (st.e < 1 || st.x > 0) return;
      ev.preventDefault();
      const k = ev.key === "Home" ? 0 : ev.key === "End" ? N - 1 : st.active + (ev.key === "ArrowRight" ? 1 : -1);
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
    const scrollST = ScrollTrigger.create({
      trigger: track, start: "top bottom", end: "bottom top", invalidateOnRefresh: true,
      onUpdate: onScrollFrame,
      onRefresh: () => { measure(); frame(); veil(); placeBead(); if (jumpAt) navSoon(); },
    });
    const range = ScrollTrigger.create({
      trigger: track, start: "top top+=2", end: "bottom top",
      onToggle: self => {
        inRange = self.isActive;
        if (inRange) { stageHd?.activate(); frame(); } else { stageHd?.deactivate(); hover = -1; ptr = null; }
      },
    });
    inRange = range.isActive;
    cleanups.push(() => { scrollST.kill(); range.kill(); });

    const near = new IntersectionObserver(entries => {
      if (entries.some(en => en.isIntersecting)) { near.disconnect(); void startWorld(); }
    }, { rootMargin: "300% 0px 300% 0px" });
    if (mode === "monde") near.observe(scope);
    cleanups.push(() => near.disconnect());

    const onBreak = () => { ScrollTrigger.refresh(); if (mode === "monde" && monde) mountWorld(); };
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
      window.clearTimeout(idleT);
      cancelJump();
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
      for (const v of ["--gx-entry", "--gx-exit", "--gx-out", "--gx-pied"]) scope.style.removeProperty(v);
      delete scope.dataset.gx; delete scope.dataset.gxPhase;
    };
  }, []);

  const s0 = ORDER[0], p0 = atelierPlate[s0];
  const vars = { "--gx-travel-d": travelOf(SCORE.desk) + "svh", "--gx-travel-m": travelOf(SCORE.phone) + "svh" } as CSSProperties;
  const index = (strip: boolean) => <nav className="gx-index" aria-label="Les huit ateliers">
    {atelierFamilies.map(f => {
      const id = (strip ? "gx-sfam-" : "gx-fam-") + f.slugs[0];
      return <div key={f.name} className="gx-fam" role="group" aria-labelledby={id}>
        <p className="t-caption gx-fam-name" id={id}>{f.name}</p>
        <ul role="list">
          {f.slugs.map(slug => <li key={slug}>
            <a className="gx-ix t-ui" href={atelierPath(slug)} data-i={ORDER.indexOf(slug)} aria-current={slug === s0 ? "true" : undefined}>{atelierPlate[slug].name}</a>
          </li>)}
        </ul>
      </div>;
    })}
    {!strip && <span className="gx-bead" aria-hidden="true"/>}
  </nav>;
  return <section ref={root} className="gx" data-section="ateliers" data-hour="jour" aria-labelledby="gx-title" style={vars} suppressHydrationWarning>
    <span id="ateliers" className="gx-anchor" aria-hidden="true"/>
    <span className="gx-dock gx-dock--l" data-dock-target="ateliers" aria-hidden="true"/>
    <span className="gx-dock gx-dock--m" data-dock-target="ateliers-mobile" aria-hidden="true"/>
    <span className="gx-holdp" aria-hidden="true"/>
    <span className="gx-gapp" aria-hidden="true"/>

    <div className="gx-track">
      <div className="gx-stage" role="region" aria-roledescription="carrousel" aria-labelledby="gx-title" suppressHydrationWarning>
        {/* the hall's wall (DOM): white, lit from a window out of frame, its cove at the floor (--gx-pied) */}
        <div className="gx-salle" aria-hidden="true"/>
        {/* the eight names on the far wall, behind the far points (one shown at a time) */}
        <div className="gx-noms">
          {ORDER.map((slug, i) => <h3 key={slug} id={"gx-nom-" + slug} className="t-display gx-nom" data-i={i}>{atelierPlate[slug].name}</h3>)}
        </div>
        <div className="gx-canvas" aria-hidden="true"/>

        <header className="gx-head">
          <p className="t-caption gx-thread" data-guard="">Huit ateliers. Une signature.</p>
          <h2 id="gx-title" className="t-statement gx-title" data-guard="">Huit ateliers.</h2>
          <p className="t-lead gx-lead" data-guard="">Un métier pour un besoin précis, ou plusieurs ateliers pour porter votre projet du premier croquis au jour&nbsp;J.</p>
        </header>

        <a className="gx-door" href={atelierPath(s0)} tabIndex={-1} aria-hidden="true" data-cursor-label="Ouvrir l’atelier" draggable={false}>
          <picture>
            <source media="(max-width: 767px)" srcSet={path(p0.windowMobile.webp)}/>
            <img src={path(p0.window.webp)} alt="" width={p0.window.width} height={p0.window.height} decoding="async" draggable={false} data-shared={"atelier-" + s0}/>
          </picture>
        </a>

        <a className="gx-hit" href={atelierPath(s0)} tabIndex={-1} aria-hidden="true" data-route-prepare="" draggable={false}>
          <img alt="" decoding="async" draggable={false}/>
        </a>

        {/* the copy on the lacquer: the front atelier's family, its line and the pill (left), « n sur 8 » and the
            index (right); phones: one centred column and the chips */}
        <div className="gx-band">
          <div className="gx-rooms">
            {ORDER.map((slug, i) => {
              const a = atelierPlate[slug];
              return <div key={slug} className="gx-room" data-i={i} role="group" aria-labelledby={"gx-nom-" + slug} aria-hidden="true">
                <p className="t-caption gx-room-fam"><span>{FAMILY[slug]}</span><span className="gx-room-n"><span aria-hidden="true"> · </span><span>{i + 1}&nbsp;sur&nbsp;{N}</span></span></p>
                <p className="t-lead gx-room-line">{a.delivery}</p>
                <p className="gx-room-go"><Pill href={atelierPath(slug)} variant="on-red" icon="fleche" magnetic aria-label={"Ouvrir l’atelier " + a.name}>Ouvrir l’atelier</Pill></p>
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

    {/* Reduced motion, no world: the sixteen cards as one flat strip, in the rotonde's colours; the index on lacquer */}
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
      <div className="gx-strip-foot lacquer">{index(true)}</div>
    </div>
  </section>;
}
