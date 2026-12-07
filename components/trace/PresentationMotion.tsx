"use client";

import { useEffect } from "react";
import { isRouteRunning, litWords, whenIntroDone, whenRouteSettled } from "../../lib/motion";
import { readHomeReel, subscribeHomeReel } from "../../lib/motion/homeReel";
import { horsSelection } from "../../lib/motion/hors-selection";
import { mondeCapable } from "./monde/gate";
import { buildRoute, measureLayout, rectIn, type Rect, type Route } from "./presentation/route";
import type { RubanGL } from "./presentation/ruban-gl";
import { drawRubanSVG } from "./presentation/ruban-svg";

/*
 * « La Maison » in motion (Presentation.tsx), all of it tied to the scroll and reversible, nothing that holds or moves
 * the page (Trello « Le mouvement »):
 *  - the lacquered ribbon (presentation/ruban-gl.ts) unrolls toward the reading line, chapter after chapter, takes the
 *    shape of each atelier, ties the two stories and signs the M; it answers the pointer (it lifts under it, the
 *    studio turns in its coat) and the speed of the scroll (a wave runs along it). On the animated home only (its
 *    sheet is placed by the reel in the same frame as the canvas); elsewhere, in reduced motion, without WebGL or with
 *    ?monde=0, its still drawing (presentation/ruban-svg.ts);
 *  - the quote inks itself word by word as it crosses the reading zone (litWords), and fades back when scrolled back;
 *  - the chapters' folds and marks, the paragraphs and the stories rise in once they enter;
 *  - the atelier nearest the reading line (or under the pointer, or the keyboard) stands out; each picture opens with
 *    its trade (presentation.css, --p) and each story's ink drawing is drawn as it is read (--k).
 * Reduced motion: no [data-pr-anim]: the sheet is whole and still, the ribbon drawn once.
 */
const READ = { desktop: .62, phone: .64 };

export default function PresentationMotion() {
  useEffect(() => {
    const root = document.getElementById("presentation");
    const host = root?.querySelector<HTMLElement>(".pr-ruban");
    if (!root || !host) return;
    const motion = matchMedia("(prefers-reduced-motion: no-preference)");
    let stop = start(root, host, motion.matches);
    const restart = () => { stop(); stop = start(root, host, motion.matches); };
    motion.addEventListener("change", restart);
    return () => { motion.removeEventListener("change", restart); stop(); };
  }, []);
  return null;
}

function start(root: HTMLElement, host: HTMLElement, anim: boolean) {
  const reelRoot = root.closest<HTMLElement>(".home-reel");
  const stage = root.closest<HTMLElement>(".home-reel-stage");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
  const inReel = () => !!reelRoot?.hasAttribute("data-reel");
  let disposed = false;

  // ── words, rises, folds ──
  const quote = root.querySelector<HTMLElement>("[data-pr-lit]");
  const lit = anim && quote ? litWords(quote) : null;
  const scenes = Array.from(root.querySelectorAll<HTMLElement>("[data-pr-scene]"));
  const stories = Array.from(root.querySelectorAll<HTMLElement>("[data-pr-histoire]"));
  if (anim) horsSelection([...scenes, ...stories]); // (written every frame: lib/motion/hors-selection.ts)
  if (anim) root.setAttribute("data-pr-anim", "");
  const rise = anim ? Array.from(root.querySelectorAll<HTMLElement>("[data-pr-rise], [data-pr-chapitre]")) : [];
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      const el = e.target as HTMLElement;
      if (e.isIntersecting) el.setAttribute("data-in", "");
      else if (e.boundingClientRect.top > 0) el.removeAttribute("data-in");
    }
  }, { rootMargin: "0px 0px -10% 0px", threshold: 0 });
  rise.forEach(el => { if (el.hasAttribute("data-pr-rise")) el.setAttribute("data-rise", ""); io.observe(el); });

  // ── the layout, measured (never in the frame loop) ──
  let vh = window.innerHeight, vw = window.innerWidth;
  let route: Route | null = null;
  let quoteRect: Rect | null = null;
  let sceneRects: Rect[] = [], figRects: Rect[] = [], storyRects: Rect[] = [];
  let sheetH = 0, phone = false;
  const measure = () => {
    vh = (inReel() && stage?.clientHeight) || window.innerHeight;
    vw = root.offsetWidth || window.innerWidth;
    sheetH = root.offsetHeight;
    phone = vw <= 767;
    quoteRect = quote ? rectIn(quote, root) : null;
    sceneRects = scenes.map(s => rectIn(s, root)).filter(Boolean) as Rect[];
    figRects = scenes.map(s => rectIn(s.querySelector<HTMLElement>(".pr-vue__cadre"), root)).filter(Boolean) as Rect[];
    storyRects = stories.map(s => rectIn(s, root)).filter(Boolean) as Rect[];
    const layout = measureLayout(root, vh);
    route = layout ? buildRoute(layout) : null;
  };

  // ── the ribbon: live, or its still drawing ──
  let gl: RubanGL | null = null;
  let glState: "off" | "loading" | "on" | "failed" = "off";
  let svg: SVGSVGElement | null = null;
  const clearSVG = () => { svg?.remove(); svg = null; };
  const wantGL = () => anim && inReel() && glState !== "failed" && mondeCapable().ok;
  const fail = (why: string) => {
    if (glState === "failed") return;
    glState = "failed";
    root.removeAttribute("data-pr-gl");
    root.setAttribute("data-pr-ruban", "repli:" + why);
    gl?.dispose(); gl = null;
    paintRibbon();
  };
  function paintRibbon() {
    if (disposed || !route) return;
    if (wantGL()) {
      clearSVG();
      if (glState === "off") {
        glState = "loading";
        const r = route;
        // (6 Dec) never while the intro plays: three, the stand's module and the context and shaders are long tasks
        // that held the intro's compositor frames (its pen froze, measured by the intro's owner). After the intro, the
        // first idle moment (the sheet is still a screen below); on a visit without intro, at once, as before.
        // (6 Dec, late evening) nor under a page transition's sheet: arriving from another page, three's evaluation
        // (≈ 90 ms on a desktop, ≈ 380 ms on a slowed phone) fell in the sheet's lift and held the page's arrival
        // (long-animation-frame entries). The sheet is lifted first (3 s at most, should its last event never come).
        const idle = () => new Promise<void>(go => {
          const w = window as Window & { requestIdleCallback?: (fn: () => void, o?: { timeout: number }) => number };
          if (w.requestIdleCallback) w.requestIdleCallback(() => go(), { timeout: 900 }); else window.setTimeout(go, 200);
        });
        const playing = document.documentElement.getAttribute("data-intro");
        const ready = playing && playing !== "done" ? whenIntroDone().then(idle)
          : isRouteRunning() ? Promise.race([whenRouteSettled(), new Promise(r => window.setTimeout(r, 3000))]).then(idle)
          : Promise.resolve();
        ready
          .then(() => disposed || glState !== "loading" ? null : import("./presentation/ruban-gl"))
          .then(m => m ? m.mountRubanGL(host!, route ?? r, { phone, onLost: fail }) : null)
          .then(async g => {
            if (!g) return;
            if (disposed || glState !== "loading") { g.dispose(); return; }
            gl = g;
            if (route !== r && route) await g.setRoute(route);
            else await g.setRoute(r);
            if (disposed) return;
            glState = "on";
            root.setAttribute("data-pr-gl", "");
            root.setAttribute("data-pr-ruban", "laque");
            drawn = ""; stirring = true;
            queue();
          })
          .catch(() => fail("webgl"));
      } else if (glState === "on" && gl) {
        gl.setRoute(route).then(() => { drawn = ""; stirring = true; queue(); });
      }
    } else {
      if (gl) { gl.dispose(); gl = null; glState = glState === "failed" ? "failed" : "off"; root.removeAttribute("data-pr-gl"); }
      clearSVG();
      svg = drawRubanSVG(host!, route);
      if (!root.getAttribute("data-pr-ruban")?.startsWith("repli")) root.setAttribute("data-pr-ruban", "dessin");
    }
  }

  // ── pointer, focus ──
  let pointer: { cx: number; cy: number } | null = null;
  let pointed = -1, focused = -1;
  const onMove = (e: PointerEvent) => { if (e.pointerType === "mouse") { pointer = { cx: e.clientX, cy: e.clientY }; queue(); } };
  const onOut = (e: PointerEvent) => { if (!e.relatedTarget) { pointer = null; queue(); } };
  const enter = (i: number) => () => { pointed = i; queue(); };
  const leave = () => { pointed = -1; queue(); };
  const focusIn = (i: number) => () => { focused = i; queue(); };
  const focusOut = () => { focused = -1; queue(); };
  const sceneHandlers = scenes.map((s, i) => {
    const h = { enter: enter(i), focus: focusIn(i) };
    s.addEventListener("pointerenter", h.enter);
    s.addEventListener("pointerleave", leave);
    s.addEventListener("focusin", h.focus);
    s.addEventListener("focusout", focusOut);
    return h;
  });

  // ── one frame ──
  let raf = 0, active = -1;
  const lastP = new Map<HTMLElement, string>();
  const setVar = (el: HTMLElement, name: string, v: number) => {
    const s = v.toFixed(3);
    if (lastP.get(el) === name + s) return;
    lastP.set(el, name + s);
    el.style.setProperty(name, s);
  };
  // the slow-frame guard of the live ribbon: frames apart while it moves
  const gaps: number[] = [];
  let lastLoop = 0;
  // the inputs of the last drawn frame of the ribbon, and whether its own motion was still settling then
  let drawn = "", drawnAt = -1, stirring = true;

  // (from the reel's own frame: the sheet may be a native shift, data-scroll-shift, with no played distance on it)
  function sheetTop() {
    if (inReel()) {
      const frame = readHomeReel();
      if (frame && Number.isFinite(frame.sheetTop)) return frame.stageTop + frame.sheetTop;
    }
    return root.getBoundingClientRect().top;
  }

  function tick(now: number) {
    if (disposed) return false;
    const y0 = sheetTop();
    const top = -y0;
    const visible = y0 < vh && y0 + sheetH > 0 && !reelRoot?.hasAttribute("data-reel-landed");
    const read = top + (phone ? READ.phone : READ.desktop) * vh;
    // the quote, inked under the reading
    if (lit && quoteRect) lit.set(clamp01((vh * .88 - (y0 + quoteRect.y)) / (quoteRect.h + vh * .38)));
    // the atelier being read: the pointer, the keyboard, else the scene nearest the reading line
    let reading = -1;
    if (sceneRects.length) {
      const first = sceneRects[0], last = sceneRects[sceneRects.length - 1];
      if (read > first.y - vh * .25 && read < last.y + last.h + vh * .15) {
        let best = Infinity;
        sceneRects.forEach((r, k) => { const d = Math.abs(r.y + r.h / 2 - read); if (d < best) { best = d; reading = k; } });
      }
    }
    const next = focused >= 0 ? focused : pointed >= 0 ? pointed : reading;
    if (next !== active) { active = next; scenes.forEach((s, k) => s.toggleAttribute("data-active", k === active)); }
    if (anim) {
      figRects.forEach((r, k) => setVar(scenes[k], "--p", clamp01((vh * .97 - (y0 + r.y)) / (vh * .52))));
      storyRects.forEach((r, k) => setVar(stories[k], "--k", clamp01((vh * .92 - (y0 + r.y)) / (vh * .6))));
    }
    // the live ribbon: drawn when what it shows has changed, or while its own motion settles, once a frame at most
    // (the reel's notifications and the frame loop both ask: measured 6 Dec, ≈ 2.7 renders a frame with no input)
    let moving = false;
    if (gl && glState === "on") {
      host.style.visibility = visible ? "" : "hidden";
      if (visible) {
        const p = pointer && fine.matches ? { x: pointer.cx, y: pointer.cy + top } : null;
        const key = `${top.toFixed(1)}|${read.toFixed(1)}|${p ? p.x.toFixed(0) + "," + p.y.toFixed(0) : "-"}|${active}|${vw}x${vh}`;
        if (key !== drawn || (stirring && Math.abs(now - drawnAt) > 6)) {
          drawn = key; drawnAt = now;
          // (a sheet moved by the browser runs ahead of this drawing in a swipe: an eighth of a screen drawn beyond)
          const margin = root.hasAttribute("data-scroll-shift") ? Math.round(vh * .125) : 0;
          stirring = gl.frame({ top, width: vw, height: vh, read, pointer: p, scene: active, fine: fine.matches, now,
            margin });
        }
        moving = stirring;
      } else drawn = "";
    }
    return moving;
  }

  const loop = (now: number) => {
    raf = 0;
    const moving = tick(now);
    if (moving) {
      if (lastLoop && gl) {
        gaps.push(now - lastLoop);
        if (gaps.length > 50) gaps.shift();
        if (gaps.length === 50) {
          const sorted = [...gaps].sort((a, b) => a - b);
          if (sorted[25] > 48) fail("slow");
        }
      }
      lastLoop = now;
      queue();
    } else lastLoop = 0;
  };
  function queue() { if (!raf && !disposed) raf = requestAnimationFrame(loop); }

  // the reel paints the sheet in the scroll event: the ribbon is drawn in the same call (no frame of lag)
  const unsub = subscribeHomeReel(() => {
    if (!inReel() || disposed) return;
    if (tick(performance.now())) queue();
  });
  const onScroll = () => { if (!inReel()) queue(); };

  let measureRaf = 0;
  const remeasure = () => {
    if (measureRaf) return;
    measureRaf = requestAnimationFrame(() => {
      measureRaf = 0;
      if (disposed) return;
      const before = route;
      measure();
      if (route && route !== before) paintRibbon();
      queue();
    });
  };
  const ro = new ResizeObserver(remeasure);
  ro.observe(root);
  const mo = reelRoot ? new MutationObserver(remeasure) : null;
  mo?.observe(reelRoot!, { attributes: true, attributeFilter: ["data-reel"] });
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", remeasure, { passive: true });
  window.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("pointerout", onOut, { passive: true });
  document.fonts?.ready.then(remeasure);

  measure();
  paintRibbon();
  tick(performance.now());

  return () => {
    disposed = true;
    cancelAnimationFrame(raf); cancelAnimationFrame(measureRaf);
    unsub();
    io.disconnect(); ro.disconnect(); mo?.disconnect();
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("resize", remeasure);
    window.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerout", onOut);
    scenes.forEach((s, i) => {
      s.removeEventListener("pointerenter", sceneHandlers[i].enter);
      s.removeEventListener("pointerleave", leave);
      s.removeEventListener("focusin", sceneHandlers[i].focus);
      s.removeEventListener("focusout", focusOut);
      s.removeAttribute("data-active");
      s.style.removeProperty("--p");
    });
    stories.forEach(s => s.style.removeProperty("--k"));
    gl?.dispose(); gl = null;
    clearSVG();
    lit?.revert();
    rise.forEach(el => { el.removeAttribute("data-rise"); el.removeAttribute("data-in"); });
    for (const a of ["data-pr-anim", "data-pr-gl", "data-pr-ruban"]) root.removeAttribute(a);
    host.style.visibility = "";
  };
}
