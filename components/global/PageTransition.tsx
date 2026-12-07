"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { basePath } from "../../lib/maison";
import { MQ, ScrollTrigger, depthArrival, emit, gsap, lockScroll, refreshLight, scrollToTarget, setHour, unlockScroll } from "../../lib/motion";
import { groundOf } from "../../lib/motion/light";
import { landingOf } from "../../lib/motion/scroll";
import type { HomeAnchor, HomeReturn } from "../../lib/motion/homeReel";
import { HOME_SOFT, forceHeaderGround, type HeaderGround } from "../../lib/motion/route";
import { CURTAIN_FLAG } from "../../lib/motion/curtain";
import { destinationOf, stripBase, type Destination } from "../../lib/motion/destinations";
import { layoutPlate } from "../pavillon/fenetre";
import { PHOTO_FLAG, closePhotoTransition, coverIn, openPhotoTransition, photoKey, positionOf, type PhotoRecord } from "../../lib/motion/photo";
import BootScript from "./BootScript";
import "./transitions.css";

/**
 * « Le régisseur » (direction §5.3): one owner for every internal route. Owner: chrome.
 *   R1 / R2  shared   V01 + V02 in a View Transition: the card image becomes the cover, the page recedes (.94,
 *                     r 28, dim .42 over the night backstage) while the next one rises (top r 28 → 0).
 *   R3       door     a « suivant » door at full bleed: a .25 s fade-through (navigate(href) or data-transition="door").
 *   R4       menu     the menu sheet is the cover (components/pavillon/Header covers and leaves on our events).
 *   R5 / R8  retour   any page → home: V02 mirrored (the page slides down as a sheet, the home scales up from .94).
 *   R6–R8    panel    V03: a rounded panel rises (porcelain, or night for the laboratoire and the repérages), holds
 *                     while the route swaps (R7 waits for mm:ready, max 1.2 s), and leaves upward.
 *   R9       veil     back / forward: a .45 s veil of the destination ground; scroll restored.
 *   R10      arrive   hard loads fade in from their ground (.5 s, CSS from the first paint: lib/motion/curtain).
 *   fade               reduced motion: a .3 s crossfade.
 * Links stay plain <a href>. data-transition: "none" (native), "hard" (cover, then a full load), "door", "panel",
 * "retour", "fade". Events: mm:route-start → mm:curtain-cover → mm:curtain-lift → mm:curtain-done.
 * Without View Transitions (older browsers) the shared, retour and door routes fall back to the V03 panel.
 */

type Kind = "panel" | "menu" | "shared" | "retour" | "door" | "fade";
type Run = {
  href: string;
  url: URL;
  kind: Kind;
  dir: 1 | -1;
  dest: Destination;
  started: number;
  phase: "cover" | "wait" | "lift";
  source?: Element | null;
  name?: string;
  /** Same document: the menu cover lands on an anchor (or the top) instead of a new page. */
  jump?: boolean;
  hard?: boolean;
  tl?: gsap.core.Timeline;
  menu?: { abort: AbortController; covered: Promise<boolean>; timer: number; loading: boolean; locked: boolean };
};
type Doc = Document & { startViewTransition?: (cb: () => Promise<void>) => { ready: Promise<void>; finished: Promise<void>; updateCallbackDone: Promise<void>; skipTransition: () => void } };

const VISIBLE_MIN = 40;
const cleanPath = (p: string) => stripBase(p).replace(/\/+$/, "") || "/";
const reduce = () => window.matchMedia(MQ.reduce).matches;
const mobile = () => window.matchMedia(MQ.mobile).matches;
const sleep = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms));
/** n painted frames: the new page is rasterised under the cover before the cover leaves. */
const frames = (n = 2) => new Promise<void>(resolve => { const step = (k: number) => requestAnimationFrame(() => (k <= 1 ? resolve() : step(k - 1))); step(n); });
const vtSupported = () => typeof (document as Doc).startViewTransition === "function";
const once = (name: string, ms: number, test?: (e: Event) => boolean, signal?: AbortSignal) => new Promise<boolean>(resolve => {
  let t = 0;
  const done = (matched: boolean) => { window.removeEventListener(name, on); window.clearTimeout(t); signal?.removeEventListener("abort", cancel); resolve(matched); };
  const on = (e: Event) => { if (!test || test(e)) done(true); };
  const cancel = () => done(false);
  if (signal?.aborted) { resolve(false); return; }
  t = window.setTimeout(cancel, ms);
  window.addEventListener(name, on);
  signal?.addEventListener("abort", cancel, { once: true });
});

/* « Le retour » (P0-1, 6 Dec). The home only takes its length once hydrated (the reel's run, its pins): a Back used to
   let the browser put the remembered y back into the short server page, which then grew under the visitor (a phone left
   on « Trois études » landed in the footer, 3 times out of 3). Every departure from the home now bookmarks the place in
   its history entry (the section under the top of the screen and how far into it, the exact y, the page's height and
   ground) and, while the reel plays, marks the entry « manual »: the next document of that entry is covered by the ground
   the visitor left from its first paint (HomeReel's inline script) and the reel finds the place again once it is
   measured, then lifts the cover (lib/motion/homeReel, homeReturn). Inner pages keep the browser's own restoration
   (it is exact there). */
/** The home's flow sections, in document order (the same list as homeReel's HOME_ANCHORS). */
const HOME_ANCHORS: [HomeAnchor, string][] = [["reel", "main > .home-reel"], ["etudes", "#etudes"], ["numerique", "main > section.numerique"], ["projet", "#projet"]];
/** A departure from the home bookmarked its place (this document's pending departure): a later pagehide keeps it. */
let bookmarkedAt = 0;
/** Where the visitor leaves the home (a link, or the browser at pagehide: cheap, no layout pass for the anchor). */
function homeBookmark(cheap = false): HomeReturn {
  const y = window.scrollY, vh = innerHeight, H = document.documentElement.scrollHeight;
  const base = { href: location.href, y, H, vh, ground: groundOf(document.documentElement.getAttribute("data-hour")) ?? "jour",
    // the reel is mounted (HomeReel, its media): the page grows once hydrated, the browser must not restore it itself
    manual: !!document.querySelector(".home-reel[data-reel]") };
  if (y >= H - vh - 2) return { ...base, section: "fin", position: 0 };
  if (cheap) return { ...base, section: "page", position: 0 };
  let best: { key: HomeAnchor; top: number; height: number } | null = null;
  for (const [key, selector] of HOME_ANCHORS) {
    const el = document.querySelector<HTMLElement>(selector);
    if (!el?.offsetHeight) continue;
    const top = landingOf(el, 0);
    if (top <= y + 1) best = { key, top, height: el.offsetHeight };
  }
  if (!best) return { ...base, section: "page", position: 0 };
  return { ...base, section: best.key, position: (y - best.top) / best.height };
}
function saveHomeReturn(saved: HomeReturn) {
  // the top of the home is the same page before and after hydration: the browser's own restoration, no cover
  if (saved.section !== "ateliers" && !saved.y) { forgetHomeReturn(true); return; }
  history.replaceState({ ...history.state, mmHomeReturn: saved }, "");
  if (saved.manual && "scrollRestoration" in history) history.scrollRestoration = "manual";
  bookmarkedAt = performance.now();
}
/** A departure that did not happen (Escape, a lost navigation), or a return the bfcache made: the entry forgets the
 *  bookmark and the browser restores again. */
function forgetHomeReturn(always = false) {
  if (!bookmarkedAt && !always) return;
  bookmarkedAt = 0;
  const state = history.state;
  if (state?.mmHomeReturn) { const { mmHomeReturn: _, ...rest } = state; history.replaceState(rest, ""); }
  if ("scrollRestoration" in history) history.scrollRestoration = "auto";
}

function focusPageTarget(target: Element | null) {
  if (!(target instanceof HTMLElement)) return;
  if (!target.matches("a[href],button,input,textarea,select,[tabindex]")) target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
}

function isVisible(el: Element | null) {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  if (r.width < VISIBLE_MIN || r.height < VISIBLE_MIN) return false;
  const w = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0));
  const h = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
  return (w * h) / (r.width * r.height) >= 0.3;
}
function largestVisible(selector: string) {
  let best: Element | null = null;
  let area = 0;
  document.querySelectorAll(selector).forEach(el => {
    if (!isVisible(el)) return;
    const r = el.getBoundingClientRect();
    if (r.width * r.height > area) { area = r.width * r.height; best = el; }
  });
  return best as Element | null;
}
/** Corners of a flying picture (client, 6 Dec: no square corners): it keeps its frame's radius until it covers the
 *  screen, rounding off only in the last fifth of its growth, and finds it again within the first fifth of its way
 *  back to a frame. */
const ramp = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const cornerOut = (radius: number, p: number) => radius * (1 - ramp(p, 0.8, 1));
const cornerIn = (radius: number, p: number) => radius * ramp(p, 0, 0.2);
/** clip-path inset(round) ignores corner-shape: the circular radius that reads like the box's own corner (a
 *  superellipse corner is drawn at --k × r, globals.css). */
function cornerOf(cs: CSSStyleDeclaration) {
  const r = parseFloat(cs.borderTopLeftRadius) || 0;
  // a round corner computes as superellipse(1): only a squarer one (the house's .sq, 1.8) is drawn at --k × r
  const m = /superellipse\(\s*([\d.]+)/.exec(cs.getPropertyValue("corner-shape"));
  if (!r || !m || parseFloat(m[1]) <= 1.05) return r;
  return r / (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--k")) || 1);
}
/** The ground under the header line in the live DOM (section roots declare data-hour). */
function groundAtTop(fallback: HeaderGround): HeaderGround {
  const y = 36;
  let found: HeaderGround | null = null;
  let depth = -1;
  document.querySelectorAll<HTMLElement>("main [data-hour], main[data-hour], body > footer[data-hour]").forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.top > y || r.bottom <= y || r.height === 0) return;
    let d = 0; for (let n: Element | null = el; n; n = n.parentElement) d++;
    if (d < depth) return;
    const h = el.getAttribute("data-hour");
    depth = d;
    found = h === "nuit" ? "nuit" : h === "laque" ? "laque" : "jour";
  });
  if (found) return found;
  // A page that declares no ground at the top is porcelain (main’s own ground).
  const main = document.querySelector("main");
  return main && main.getBoundingClientRect().top <= y ? "jour" : fallback;
}
/** Solve the time (s) at which an eased travel from `from` to `to` px crosses `at` px. */
function crossing(ease: string, from: number, to: number, at: number, duration: number) {
  const f = gsap.parseEase(ease) as (t: number) => number;
  for (let i = 0; i <= 200; i++) {
    const t = i / 200;
    const v = from + (to - from) * f(t);
    if ((to < from && v <= at) || (to > from && v >= at)) return t * duration;
  }
  return duration;
}

/* « Le feuillet » runs on the compositor (Web Animations): its curves are cubic-béziers, solved here only for the two
   moments the script must know (the header line, the navigation). */
type Curve = [number, number, number, number];
/** The sheet rises: under the hand at once, a soft landing. */
const COVER: Curve = [0.65, 0, 0.25, 1];
/** The sheet leaves: from rest, quickly through the middle, softly out. */
const LIFT: Curve = [0.55, 0, 0.15, 1];
const curveCss = (c: Curve) => `cubic-bezier(${c.join(", ")})`;
/** transitions.css lifts an arrival's sheet on its own after this long (ms from its first paint): a late script never holds it. */
const SHEET_FALLBACK = 1200;
/** A script in time holds the sheet for the first screen's photographs up to this long (ms from its first paint). */
const HOLD_COVER = 1800;
/** The arrival announced its cover (mm:curtain-cover « boot ») in this document. */
let bootCovered = false;
function curveAt([x1, y1, x2, y2]: Curve) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  return (x: number) => {
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 32; i++) {
      const v = ((ax * t + bx) * t + cx) * t;
      if (Math.abs(v - x) < 1e-6) break;
      if (v < x) lo = t; else hi = t;
      t = (lo + hi) / 2;
    }
    return ((ay * t + by) * t + cy) * t;
  };
}
/** Time (ms) since an arrival's sheet was first painted: its CSS animation's own clock, else the first paint. */
function sheetClock() {
  const css = document.getAnimations?.().find(a => (a as CSSAnimation).animationName === "mm-feuillet-leve");
  if (css && css.currentTime !== null) return Number(css.currentTime);
  const paint = performance.getEntriesByType("paint").find(e => e.name === "first-paint" || e.name === "first-contentful-paint");
  return paint ? Math.max(0, performance.now() - paint.startTime) : 0;
}
/**
 * Before hydration (this runs when the module is evaluated): when the page's script is late, the sheet's CSS fallback
 * lifts it at SHEET_FALLBACK. From that frame the page is uncovered for everyone (data-curtain goes; the sheet keeps
 * its animation under html[data-feuillet="css"]), so the components that hydrate later behave as on a plain load instead of
 * re-arming the reveals the visitor already sees. The régisseur cancels this when it takes the sheet in time.
 */
let lateTimer = 0;
function releaseLateSheet() {
  lateTimer = 0;
  const h = document.documentElement;
  if (h.getAttribute("data-curtain") !== "boot") return;
  const sheet = document.querySelector<HTMLElement>(".mm-feuillet");
  if (sheet?.hasAttribute("data-phase")) return;
  const left = SHEET_FALLBACK - sheetClock();
  if (left > 20 || !sheet) { lateTimer = window.setTimeout(releaseLateSheet, Math.max(20, left)); return; }
  // on <html> (suppressHydrationWarning), never on the sheet: React has not hydrated it yet
  h.setAttribute("data-feuillet", "css");
  h.removeAttribute("data-curtain");
}
if (typeof window !== "undefined" && document.documentElement.getAttribute("data-curtain") === "boot") {
  // already lifting or gone: at once, in this task (hydration may follow in the same task, before any timer)
  const left = SHEET_FALLBACK - 20 - sheetClock();
  if (left <= 0) releaseLateSheet(); else lateTimer = window.setTimeout(releaseLateSheet, left);
}

/** The fraction of the duration at which the eased progress first reaches `p`. */
function timeOf(c: Curve, p: number) {
  const f = curveAt(c);
  for (let i = 0; i <= 400; i++) if (f(i / 400) >= p) return i / 400;
  return 1;
}

export default function PageTransition() {
  const router = useRouter();
  const pathname = usePathname();
  // The sheet carries this page's own name in the exported HTML: an arrival under « Le feuillet » shows it from the
  // first paint, before hydration.
  const ownName = destinationOf(new URL(pathname || "/", "https://maison.invalid")).name;
  // html[data-page]: home or interior, once per document (transitions.css signs the arrival in the header). The inline
  // script writes it as soon as the body is parsed, the effect keeps it right on a client render.
  const page = cleanPath(pathname || "/") === "/" ? "accueil" : "interieur";
  useEffect(() => { document.documentElement.setAttribute("data-page", page); }, [page]);
  const feuilletRef = useRef<HTMLDivElement>(null);
  // Shared by every run of the effect: a run that was cleaned up (React's development double mount) stops at once.
  const sheetGen = useRef(0);
  const panelRef = useRef<HTMLDivElement>(null);
  const waitRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const flightRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const run = useRef<Run | null>(null);
  const waiters = useRef<{ target: string; resolve: () => void }[]>([]);
  const prefetched = useRef(new Map<string, number>());
  const scrolls = useRef(new Map<string, number>());
  // R9: the ground under the eye when a page was left (the veil of a Back takes it, not the page's first ground)
  const grounds = useRef(new Map<string, string>());
  const lastPath = useRef<string>("");
  const ready = useRef(new Set<string>());

  // Commit detection: the pathname effect resolves whoever waits for this route.
  useEffect(() => {
    const now = cleanPath(pathname);
    lastPath.current = now;
    waiters.current = waiters.current.filter(w => {
      if (w.target === now) { w.resolve(); return false; }
      return true;
    });
  }, [pathname]);

  useEffect(() => {
    const panel = panelRef.current!;
    const wait = waitRef.current!;
    const veil = veilRef.current!;
    const label = wait.querySelector<HTMLElement>(".mm-route__name")!;
    const hair = wait.querySelector<HTMLElement>(".mm-route__hair i")!;
    const html = document.documentElement;
    const doc = document as Doc;
    let labelTimer = 0;
    let safetyTimer = 0;
    // The browser restores the inner pages itself (exact there). The home's entry stays « manual » while a bookmarked
    // return is being found under its cover (homeReel; the cover is up only where the reel plays), or the browser
    // would still put its remembered y into the short page.
    const returning = cleanPath(location.pathname) === "/" && html.hasAttribute("data-home-return");
    if ("scrollRestoration" in history) history.scrollRestoration = returning ? "manual" : "auto";

    const onReady = (e: Event) => { const page = (e as CustomEvent<{ page?: string }>).detail?.page; if (page) ready.current.add(page); };
    window.addEventListener("mm:ready", onReady);

    const committed = (target: string, timeout: number) => new Promise<boolean>(resolve => {
      if (cleanPath(location.pathname) === target && lastPath.current === target) { resolve(true); return; }
      const w = { target, resolve: () => resolve(true) };
      waiters.current.push(w);
      window.setTimeout(() => {
        waiters.current = waiters.current.filter(x => x !== w);
        resolve(cleanPath(location.pathname) === target);
      }, timeout);
    });

    const coverDecoded = async (cap: number) => {
      const imgs = Array.from(document.querySelectorAll<HTMLImageElement>("main img[data-cover], main [data-cover] img, main [data-shared] img"))
        .filter(img => img.getBoundingClientRect().top < innerHeight).slice(0, 3);
      if (!imgs.length) return;
      await Promise.race([Promise.all(imgs.map(img => img.decode().catch(() => undefined))), sleep(cap)]);
    };
    const settle = async (cap = 1200) => {
      await Promise.race([Promise.all([document.fonts?.ready ?? Promise.resolve(), coverDecoded(cap)]), sleep(cap)]);
    };

    /** After the route swap: scroll (top, anchor or restored), ground, measurements. */
    const land = async (r: Run) => {
      const hash = decodeURIComponent(r.url.hash.slice(1));
      if (hash) {
        ScrollTrigger.refresh();
        const target = hash === "haut" ? 0 : document.getElementById(hash);
        if (target !== null) scrollToTarget(target, { immediate: true, focus: false });
        else window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
      } else window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
      setHour(r.dest.hour, { instant: true });
    };

    /* ── The page under a cover recedes (V02): it steps back (.965, or .94 under a flying image), rounds its
          corners over the night backstage and dims; it returns to rest, invisibly, under the full cover ── */
    const pageEls = () => Array.from(document.querySelectorAll<HTMLElement>("body > main, body > footer, body > .mm-flight"));
    let rects: { el: HTMLElement; r: DOMRect }[] = [];
    const measurePage = () => { rects = pageEls().map(el => ({ el, r: el.getBoundingClientRect() })); };
    const recedePage = (p: number, o: { scale: number; dim: number; lift?: number }) => {
      const vw = innerWidth, vh = innerHeight;
      const scale = 1 + (o.scale - 1) * p;
      const R = 28 * p / scale;
      const y = (o.lift ?? 0) * vh * p;
      for (const { el, r } of rects) {
        if (p <= 0) { el.style.removeProperty("transform"); el.style.removeProperty("clip-path"); el.style.removeProperty("transform-origin"); continue; }
        const t = Math.max(0, -r.top), b = Math.max(0, r.bottom - vh);
        const top = r.top <= 0.5 ? R : 0, bottom = r.bottom >= vh - 0.5 ? R : 0;
        el.style.transformOrigin = `${(vw / 2 - r.left).toFixed(1)}px ${(vh / 2 - r.top).toFixed(1)}px`;
        el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(5)})`;
        el.style.clipPath = `inset(${t.toFixed(1)}px 0px ${b.toFixed(1)}px 0px round ${top.toFixed(1)}px ${top.toFixed(1)}px ${bottom.toFixed(1)}px ${bottom.toFixed(1)}px)`;
      }
      dimRef.current!.style.opacity = (o.dim * p).toFixed(3);
      dimRef.current!.style.visibility = p > 0 ? "visible" : "hidden";
    };
    const drift = (p: number) => { if (p <= 0) recedePage(0, { scale: 1, dim: 0 }); };

    /* ── Wait label (R7): after 600 ms of holding, the name and, under it, the survey's points: loading is
          « Écouter » (§9.14). The points appear once from the left (1.8 s, mm-ui); the wave is in the points (the
          leading ones swollen and warm, --mm-front), never a scan line (§9.17); then they rest ── */
    const showWait = (r: Run, on: "jour" | "nuit") => {
      window.clearTimeout(labelTimer);
      labelTimer = window.setTimeout(() => {
        if (run.current !== r || r.phase !== "wait") return;
        if (!wait.hasAttribute("data-named")) {
          wait.dataset.on = on;
          label.textContent = r.dest.name;
          gsap.fromTo(wait, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35, ease: "mm-ui" });
        }
        if (reduce()) { gsap.set(hair, { "--mm-scan": "100%", "--mm-front": 0 }); return; }
        gsap.timeline()
          .fromTo(hair, { "--mm-scan": "0%", "--mm-front": 0 }, { "--mm-scan": "100%", duration: 1.8, ease: "mm-ui" }, 0)
          .to(hair, { "--mm-front": 1, duration: 0.2, ease: "mm-ui" }, 0)
          .to(hair, { "--mm-front": 0, duration: 0.45, ease: "mm-ui" }, 1.45);
      }, 600);
    };
    /** R6 / R8: the panel carries the destination’s name from the moment it covers the frame, and leaves with it. */
    const nameOnPanel = (r: Run, on: "jour" | "nuit") => {
      if (run.current !== r || r.phase === "lift") return;
      wait.dataset.on = on;
      label.textContent = r.dest.name;
      wait.setAttribute("data-named", "");
      gsap.fromTo(wait, { autoAlpha: 0, yPercent: 0 }, { autoAlpha: 1, duration: 0.3, ease: "mm-ui" });
    };
    /** The label leaves with its cover: the same upward travel as the panel or the menu sheet (.6 s mm-out). */
    const hideWait = (travel: boolean) => {
      window.clearTimeout(labelTimer);
      if (getComputedStyle(wait).visibility === "hidden") return;
      gsap.killTweensOf(hair);
      gsap.to(hair, { "--mm-scan": "100%", "--mm-front": 0, duration: 0.2, ease: "mm-ui" });
      const reset = () => { gsap.set([wait, hair], { clearProps: "all" }); wait.removeAttribute("data-named"); };
      if (travel) gsap.to(wait, { yPercent: -100, duration: 0.6, ease: "mm-out", onComplete: reset });
      else gsap.to(wait, { autoAlpha: 0, duration: 0.2, ease: "mm-in", onComplete: reset });
    };
    const destinationReady = async (r: Run) => {
      if (!r.dest.wait) return;
      if (ready.current.has(r.dest.page)) return;
      await once("mm:ready", 1200, e => (e as CustomEvent<{ page?: string }>).detail?.page === r.dest.page);
    };

    /* ── Finishing ─────────────────────────────────────────────────── */
    const releaseScroll = (r: Run) => {
      if (r.menu) { if (!r.menu.locked) return; r.menu.locked = false; }
      unlockScroll();
    };
    const finish = (r: Run) => {
      if (r.menu && (run.current !== r || r.menu.loading)) return;
      if (r.menu) { window.clearTimeout(r.menu.timer); r.menu.abort.abort(); }
      window.clearTimeout(labelTimer);
      window.clearTimeout(safetyTimer);
      html.removeAttribute("data-curtain");
      html.removeAttribute("data-vt");
      html.removeAttribute("data-route");
      html.removeAttribute("data-lift-ground");
      // The View Transition’s pseudo-tree is torn down this frame: hand the header back on the next one.
      requestAnimationFrame(() => { if (!run.current) forceHeaderGround(null); });
      releaseScroll(r);
      run.current = null;
      ready.current.clear();
      emit("mm:curtain-done", { kind: r.kind });
      window.dispatchEvent(new Event("mm:header-refresh"));
      // Safety (jury R6): a title whose reveal was played but whose lines were left masked (a split rebuilt under
      // the cover) never stays invisible: 1.4 s after the arrival it settles into place.
      window.setTimeout(() => {
        if (run.current) return;
        document.querySelectorAll<HTMLElement>('main [data-reveal-state="shown"] .mm-wi').forEach(el => {
          if (gsap.isTweening(el)) return;
          const t = getComputedStyle(el).transform;
          if (t && t !== "none" && t !== "matrix(1, 0, 0, 1, 0, 0)") gsap.to(el, { yPercent: 0, y: 0, duration: 0.6, ease: "mm-out", clearProps: "transform" });
        });
      }, 1400);
      if (r.jump) return;
      // Focus: the anchor, else the page title, else main.
      const hash = decodeURIComponent(r.url.hash.slice(1));
      const target = (hash && document.getElementById(hash)) || document.getElementById("titre") || document.querySelector("main h1") || document.querySelector("main");
      focusPageTarget(target);
    };

    /** Swap the route under a cover (panel, menu): push, commit, land, settle, then wait (R7). */
    const swap = async (r: Run) => {
      r.phase = "wait";
      html.setAttribute("data-curtain", "cover");
      if (r.kind !== "shared" && r.kind !== "door") emit("mm:curtain-cover", { href: r.href, kind: r.kind });
      if (r.hard) { hardLoad(r); return false; }
      // The name and the hairline appear after 600 ms of holding, whatever holds (R7): never a mute cover.
      if (!r.jump) showWait(r, r.kind === "menu" || r.kind === "shared" || r.kind === "door" ? "jour" : r.dest.panel);
      const target = cleanPath(r.url.pathname);
      if (r.jump) {
        const hash = decodeURIComponent(r.url.hash.slice(1));
        const to = !hash || hash === "haut" ? 0 : document.getElementById(hash);
        if (hash && r.url.hash !== location.hash) history.pushState(history.state, "", r.url.hash);
        scrollToTarget(to ?? 0, { immediate: true, focus: false });
        emit("mm:cut", { to: window.scrollY });
        await sleep(60);
        return run.current === r && !r.menu?.loading;
      }
      safetyTimer = window.setTimeout(() => hardLoad(r), 4000);
      try { sessionStorage.setItem(CURTAIN_FLAG, "1"); } catch { /* private mode */ }
      router.push(stripBase(r.url.pathname) + r.url.search + r.url.hash, { scroll: false });
      const ok = await committed(target, 3000);
      if (r.menu?.loading) return false;
      try { sessionStorage.removeItem(CURTAIN_FLAG); } catch { /* */ }
      if (!ok || run.current !== r) return false;
      window.clearTimeout(safetyTimer);
      drift(0);
      await sleep(34); // the page’s effects and triggers exist
      if (run.current !== r || r.menu?.loading) return false;
      await land(r);
      await Promise.all([settle(), destinationReady(r)]);
      if (run.current !== r || r.menu?.loading) return false;
      ScrollTrigger.refresh();
      refreshLight({ instant: true });
      return run.current === r;
    };

    const hardLoad = (r: Run) => {
      if (run.current !== r) return;
      if (r.menu) {
        if (r.menu.loading) return;
        r.menu.loading = true;
        window.clearTimeout(r.menu.timer);
        r.menu.abort.abort();
        // A failed handshake is a real page load under an opaque cover, never a false successful arrival.
        panel.dataset.ground = r.dest.panel;
        panel.parentElement!.setAttribute("data-active", "");
        gsap.set(panel, { autoAlpha: 1, y: 0, yPercent: 0, borderRadius: 0 });
        html.setAttribute("data-curtain", "cover");
      }
      try { sessionStorage.setItem(CURTAIN_FLAG, "1"); } catch { /* */ }
      if (r.menu && r.url.pathname === location.pathname && r.url.search === location.search) {
        history.replaceState(history.state, "", r.url.href);
        window.location.reload();
        return;
      }
      window.location.assign(r.url.href);
    };

    /* ── V03 · the rounded panel (R6, R7, R8, and the fallback of every View Transition route) ── */
    const panelRoute = async (r: Run) => {
      const R = mobile() ? 32 : 44;
      const ground = r.dest.panel;
      panel.dataset.ground = ground;
      panel.parentElement!.setAttribute("data-active", "");
      html.setAttribute("data-route", "panel");
      const refresh = () => window.dispatchEvent(new Event("mm:header-refresh"));
      {
        html.setAttribute("data-curtain", "cover");
        lockScroll();
        const state = { p: 0 };
        const tl = gsap.timeline();
        r.tl = tl;
        // It rises from below, its top corners flattening as it lands (.55 s mm-in-out); the page drifts up.
        measurePage();
        // The page behind steps back over the night backstage, so the porcelain panel reads as a sheet that
        // rises (top corners --r-xl, a static e-sheet), never as a blank.
        tl.fromTo(panel, { y: 0, yPercent: 100, borderTopLeftRadius: R, borderTopRightRadius: R, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
          { yPercent: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0, duration: 0.55, ease: "mm-in-out", onUpdate: refresh }, 0)
          .call(() => { if (!r.dest.wait) nameOnPanel(r, ground); }, undefined, 0.33)
          .to(state, { p: 1, duration: 0.55, ease: "power2.inOut", onUpdate: () => recedePage(state.p, { scale: mobile() ? 0.965 : 0.94, dim: 0.42, lift: -0.02 }) }, 0);
        await tl.then();
        // Fully covered: from here the backstage is the destination’s ground (a late tile is never black).
        if (run.current === r) html.setAttribute("data-lift-ground", r.dest.hour);
        await sleep(120); // holds ≥ 120 ms while the route swaps
      }
      if (run.current !== r) return;
      const ok = await swap(r);
      if (!ok || run.current !== r) return;
      await frames(2);
      if (run.current !== r) return;
      lift(r, () => {
        const tl = gsap.timeline({ onComplete: () => { panel.parentElement!.removeAttribute("data-active"); gsap.set(panel, { clearProps: "all" }); finish(r); } });
        r.tl = tl;
        // It leaves upward, its bottom corners rounding as it goes (.6 s mm-out).
        tl.fromTo(panel, { yPercent: 0, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
          { yPercent: -100, borderBottomLeftRadius: R, borderBottomRightRadius: R, duration: 0.6, ease: "mm-out", onUpdate: refresh });
        return 0.6;
      });
    };

    /** The lift: hide the wait label, release the reveals, settle the planes, then run the leave. */
    const lift = (r: Run, leave: () => number) => {
      r.phase = "lift";
      hideWait(!reduce());
      // A tile of the new page not yet rasterised reads as its own ground, never as the night backstage.
      html.setAttribute("data-lift-ground", r.dest.hour);
      html.setAttribute("data-curtain", "lift");
      const duration = leave();
      emit("mm:curtain-lift", { kind: r.kind, duration });
      depthArrival(r.dir, 0.9);
    };

    /* ── R4 · the menu sheet is the cover ─────────────────────────── */
    const menuRoute = async (r: Run) => {
      html.setAttribute("data-route", "menu");
      lockScroll();
      const menu = r.menu!;
      menu.locked = true;
      const active = () => run.current === r && !menu.loading;
      const covered = await menu.covered;
      if (!active()) return;
      if (!covered) { hardLoad(r); return; }
      if (!r.jump) html.setAttribute("data-lift-ground", r.dest.hour);
      await sleep(r.jump ? 40 : 120);
      if (!active()) return;
      const ok = await swap(r);
      if (!ok || !active()) return;
      // swap has prepared the destination. This is only an opportunity to paint it under the cover;
      // a throttled frame clock must not prevent the Header from starting its real, bounded cleanup.
      await Promise.race([frames(2), sleep(100)]);
      if (!active()) return;
      // Subscribe before the signal: the Header owns its real cleanup and releases its own scroll lock.
      const closed = once("mm:menu", 2500, e => (e as CustomEvent<{ open?: boolean }>).detail?.open === false, menu.abort.signal);
      lift(r, () => 0.6);
      const confirmed = await closed;
      if (!active()) return;
      if (confirmed) finish(r); else hardLoad(r);
    };

    /* ── R1 / R2 / R3 · V01 + V02 as a flight: the image leaves its card at once (no frozen frame), grows to
          full bleed (1.0 s mm-out) while the page steps back (.94, r 28, dim .42 over night, .9 s power2.inOut);
          the route swaps under the full-bleed image, which then lands on the destination’s own cover (the same
          picture) and hands over. R3: the door is already full bleed, so only the hand-over is seen. ── */
    const flightRoute = async (r: Run, img: HTMLImageElement, src: HTMLElement) => {
      const host = flightRef.current!;
      const small = mobile();
      html.setAttribute("data-route", r.kind === "door" ? "door" : "shared");
      html.setAttribute("data-curtain", "cover");
      lockScroll();
      const fromGround = groundAtTop("jour");
      forceHeaderGround(fromGround);
      emit("mm:curtain-cover", { href: r.href, kind: r.kind });
      const vw = innerWidth, vh = innerHeight;
      const rect = src.getBoundingClientRect();
      const radius = cornerOf(getComputedStyle(src));
      const nw = img.naturalWidth || rect.width, nh = img.naturalHeight || rect.height;
      const plate = { layers: [], size: [nw, nh] as [number, number] };
      const A = layoutPlate(plate, rect.width, rect.height, false);
      const B = layoutPlate(plate, vw, vh, false);
      host.innerHTML = "";
      const clone = document.createElement("img");
      clone.alt = "";
      clone.src = img.currentSrc || img.src;
      Object.assign(clone.style, { width: B.w + "px", height: B.h + "px" });
      host.appendChild(clone);
      const k0 = A.w / B.w;
      const from = { x: rect.left + A.left, y: rect.top + A.top, s: k0 };
      const to = { x: B.left, y: B.top, s: 1 };
      const at = (p: number) => {
        const l = (a: number, b: number) => a + (b - a) * p;
        clone.style.transform = `translate3d(${l(from.x, to.x).toFixed(2)}px,${l(from.y, to.y).toFixed(2)}px,0) scale(${l(from.s, to.s).toFixed(5)})`;
        const ins = [rect.top, vw - rect.right, vh - rect.bottom, rect.left].map(v => Math.max(0, v) * (1 - p));
        host.style.clipPath = `inset(${ins.map(v => v.toFixed(1) + "px").join(" ")} round ${cornerOut(radius, p).toFixed(2)}px)`;
      };
      at(0);
      await Promise.race([clone.decode().catch(() => undefined), sleep(80)]);
      if (run.current !== r) return;
      host.parentElement!.setAttribute("data-flight", "");
      measurePage();
      const D = small ? 0.9 : 1.0;
      const st = { p: 0 }, rc = { p: 0 };
      const tl = gsap.timeline();
      r.tl = tl;
      tl.to(st, { p: 1, duration: D, ease: "mm-out", onUpdate: () => at(st.p) }, 0.04);
      // The page's recession is its own tween: it is stopped when the image covers the frame, so it can never dim or
      // scale the page that mounts under the image (a fast swap used to land on a page greyed by the night veil).
      const rcTween = gsap.to(rc, { p: 1, duration: 0.9, ease: "power2.inOut", onUpdate: () => recedePage(rc.p, { scale: small ? 0.965 : 0.94, dim: 0.42, lift: -0.02 }) });
      // The header takes the image’s ground on the frame the image passes under its line.
      const under = 0.04 + crossing("mm-out", Math.max(0, rect.top), 0, 36, D);
      window.setTimeout(() => { if (run.current === r) forceHeaderGround("nuit"); }, Math.max(0, under) * 1000);
      // The route swaps once the image covers the frame (nothing of the old page is left to jump).
      const f = gsap.parseEase("mm-out") as (t: number) => number;
      let cover = D;
      for (let i = 0; i <= 100; i++) { if (f(i / 100) >= 0.985) { cover = (i / 100) * D; break; } }
      await sleep((0.04 + cover) * 1000);
      if (run.current !== r) return;
      html.setAttribute("data-lift-ground", r.dest.hour);
      rcTween.kill();
      recedePage(0, { scale: 1, dim: 0 });
      const ok = await swap(r);
      if (!ok || run.current !== r) return;
      await tl.then();
      if (run.current !== r) return;
      forceHeaderGround(groundAtTop(r.dest.hour));
      r.phase = "lift";
      html.setAttribute("data-lift-ground", r.dest.hour);
      hideWait(false);
      html.setAttribute("data-curtain", "lift");
      emit("mm:curtain-lift", { kind: r.kind, duration: 0.8 });
      if (r.kind !== "door") depthArrival(r.dir, 0.9);
      const end = () => { host.parentElement!.removeAttribute("data-flight"); host.innerHTML = ""; gsap.set(host, { clearProps: "all" }); host.style.removeProperty("clip-path"); finish(r); };
      // The hand-over: the destination’s own picture (its file, its crop, its object-position) crossfades in at full
      // bleed, lands on the cover’s rect when the cover is not full bleed (exact FLIP), and the flight dissolves
      // only once the cover underneath is painted: never a night frame, never a double exposure.
      const dst = (r.name ? document.querySelector<HTMLElement>(`main [data-shared="${CSS.escape(r.name)}"]`) : null)
        ?? (r.kind === "door" ? largestVisible("main [data-cover], main img") as HTMLElement | null : null);
      const dImg = dst ? (dst instanceof HTMLImageElement ? dst : dst.querySelector("img")) : null;
      const d = dst?.getBoundingClientRect();
      const posOf = (el: HTMLImageElement): [number, number] => {
        const p = getComputedStyle(el).objectPosition.split(/\s+/);
        const f = (v: string | undefined, dflt: number) => !v ? dflt : v.endsWith("%") ? parseFloat(v) / 100 : v === "left" || v === "top" ? 0 : v === "right" || v === "bottom" ? 1 : dflt;
        return [f(p[0], 0.5), f(p[1], 0.5)];
      };
      const coverIn = (nw2: number, nh2: number, w: number, h: number, pos: [number, number]) => {
        const k = Math.max(w / nw2, h / nh2), dw = nw2 * k, dh = nh2 * k;
        return { w: dw, h: dh, left: (w - dw) * pos[0], top: (h - dh) * pos[1] };
      };
      const painted = async () => {
        const t0 = performance.now();
        while (dst && performance.now() - t0 < 900) {
          let o = 1;
          for (let n: Element | null = dst; n && n !== document.body; n = n.parentElement) {
            const cs = getComputedStyle(n);
            o *= parseFloat(cs.opacity);
            if (cs.visibility === "hidden" || (cs.clipPath && cs.clipPath !== "none" && !/^inset\(0(px)?( round [^)]*)?\)$/.test(cs.clipPath))) o = 0;
          }
          if (o > 0.97) return;
          await new Promise(res => requestAnimationFrame(res));
        }
      };
      if (dst && d && dImg && d.width > 40 && d.top < vh && d.bottom > 0) {
        await Promise.race([dImg.decode().catch(() => undefined), sleep(300)]);
        const nw2 = dImg.naturalWidth, nh2 = dImg.naturalHeight;
        if (nw2 && nh2 && run.current === r) {
          const pos = posOf(dImg);
          const B2 = coverIn(nw2, nh2, vw, vh, pos);
          const C2 = coverIn(nw2, nh2, d.width, d.height, pos);
          const full = d.width * d.height >= 0.85 * vw * vh;
          const same = (dImg.currentSrc || dImg.src) === clone.src;
          // Another crop of the picture (a phone’s portrait cover): no crossfade (it would read as a double
          // exposure); the flying image leaves upward like a lifted sheet and uncovers the page.
          if (!same && Math.abs(nw2 / nh2 - nw / nh) > 0.03) {
            await painted();
            if (run.current !== r) return;
            const R = small ? 32 : 44;
            gsap.fromTo(host, { y: 0, clipPath: "inset(0px 0px 0px 0px round 0px 0px 0px 0px)" },
              { y: -vh, clipPath: `inset(0px 0px 0px 0px round 0px 0px ${R}px ${R}px)`, duration: 0.6, ease: "mm-out", onComplete: end });
            return;
          }
          const two = same ? clone : document.createElement("img");
          if (!same) {
            two.alt = "";
            two.src = dImg.currentSrc || dImg.src;
            Object.assign(two.style, { width: B2.w + "px", height: B2.h + "px", opacity: "0", transform: `translate3d(${B2.left}px,${B2.top}px,0)` });
            host.appendChild(two);
          } else Object.assign(two.style, { width: B2.w + "px", height: B2.h + "px", transform: `translate3d(${B2.left}px,${B2.top}px,0)` });
          const rad = cornerOf(getComputedStyle(dst));
          const k = C2.w / B2.w;
          const lt = gsap.timeline();
          r.tl = lt;
          if (!same) lt.to(two, { opacity: 1, duration: 0.3, ease: "mm-ui" }, 0);
          if (!full) {
            const q = { p: 0 };
            lt.to(q, { p: 1, duration: 0.75, ease: "mm-out", onUpdate: () => {
              const l = (a: number, b: number) => a + (b - a) * q.p;
              two.style.transform = `translate3d(${l(B2.left, d.left + C2.left).toFixed(2)}px,${l(B2.top, d.top + C2.top).toFixed(2)}px,0) scale(${l(1, k).toFixed(5)})`;
              const ins = [d.top, vw - d.right, vh - d.bottom, d.left].map(v => Math.max(0, v) * q.p);
              host.style.clipPath = `inset(${ins.map(v => v.toFixed(1) + "px").join(" ")} round ${cornerIn(rad, q.p).toFixed(2)}px)`;
            } }, same ? 0 : 0.2);
          }
          await lt.then();
          await painted();
          if (run.current !== r) return;
          gsap.to(host, { opacity: 0, duration: full ? 0.35 : 0.25, ease: "mm-ui", onComplete: end });
          return;
        }
      }
      await painted();
      if (run.current !== r) return;
      gsap.to(host, { opacity: 0, duration: r.kind === "door" ? 0.25 : 0.4, ease: "mm-ui", onComplete: end });
    };

    /* ── « Le raccord photo » (lib/motion/photo) : les pages sont des documents exportés, la navigation reste
          native. La photo cliquée quitte son cadre visible et grandit plein cadre dans la page quittée ; le document
          change sous elle ; la page d’arrivée la peint dès sa première image (html::before), puis elle se cale dans
          le cadre data-shared de destination. Une photo différente à l’arrivée : fondu dans le cadre qui se cale.
          Rien ne verrouille le défilement ni les clics ; un second clic part aussitôt. ── */
    let photoBusy: { go: () => void } | null = null;
    let photoTween: gsap.core.Tween | gsap.core.Timeline | null = null;
    let photoTimer = 0;
    const warmed = new Map<string, HTMLImageElement>();
    const warm = (link: HTMLAnchorElement) => link.querySelectorAll<HTMLImageElement>("img[data-flight]").forEach(img => {
      const src = img.dataset.flight!;
      if (!warmed.has(src)) { const im = new Image(); im.decoding = "async"; im.src = src; warmed.set(src, im); }
    });
    const clearPhoto = () => {
      photoBusy = null;
      window.clearTimeout(photoTimer);
      // Raccord fini, annulé ou rendu par le bfcache : la navigation suivante redevient un chargement simple.
      closePhotoTransition();
      photoTween?.kill(); photoTween = null;
      const host = flightRef.current;
      if (!host) return;
      gsap.killTweensOf(host);
      host.parentElement?.removeAttribute("data-flight");
      host.innerHTML = "";
      host.style.removeProperty("clip-path"); host.style.removeProperty("opacity");
    };
    const shown = (el: Element) => {
      if (!isVisible(el)) return false;
      const view = el.closest(".hub-view");
      if (view && !view.hasAttribute("data-on")) return false;
      const hit = el.closest(".gx-hit");
      if (hit) return hit.hasAttribute("data-on");
      for (let n: Element | null = el; n && n !== document.body; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) < 0.5) return false;
      }
      return true;
    };
    /** Le cadre réellement visible d’une image : son rectangle, rogné par ses parents qui coupent ; leur rayon.
     *  `upTo` : le cadre data-shared qui la porte, lu jusqu’à lui quelle que soit sa profondeur (P1-2, 6 déc. : la
     *  fenêtre d’un atelier, figure.ws-window.sq, est le 7e parent de sa photo ; la photo arrivait à angles vifs). */
    const frameOf = (el: Element, upTo?: Element | null) => {
      const r = el.getBoundingClientRect();
      const box = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      let radius = cornerOf(getComputedStyle(el));
      let n = el.parentElement;
      for (let i = 0; n && n !== document.body && (i < 5 || !!upTo?.contains(n)); i++, n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.overflowX === "visible" && cs.overflowY === "visible" && cs.clipPath === "none") continue;
        const p = n.getBoundingClientRect();
        box.left = Math.max(box.left, p.left); box.top = Math.max(box.top, p.top);
        box.right = Math.min(box.right, p.right); box.bottom = Math.min(box.bottom, p.bottom);
        radius = Math.max(radius, cornerOf(cs));
      }
      return { ...box, radius };
    };
    const photoLeave = (link: HTMLAnchorElement, url: URL, prevent: () => void) => {
      const dest = destinationOf(url);
      const host = flightRef.current;
      if (!dest.shared || !host || reduce() || run.current || html.hasAttribute("data-menu-open") || html.hasAttribute("data-photo")) return false;
      const selector = `[data-shared="${CSS.escape(dest.shared)}"]`;
      const own = link.querySelector<HTMLElement>(selector) ?? link.closest<HTMLElement>(selector);
      let src: HTMLElement | null = own && shown(own) ? own : null;
      if (!src) {
        let area = 0;
        document.querySelectorAll<HTMLElement>(selector).forEach(el => {
          if (!shown(el)) return;
          const b = el.getBoundingClientRect();
          if (b.width * b.height > area) { area = b.width * b.height; src = el; }
        });
      }
      const from = src as HTMLElement | null;
      const img = from ? (from instanceof HTMLImageElement ? from : from.querySelector("img")) : null;
      if (!from || !img || !img.complete || !img.naturalWidth) return false;
      prevent();
      // Seul ce départ ouvre la transition de document ; posée dès le début du vol (≈ 0,5 s avant location.assign)
      // pour que le navigateur la connaisse avant la navigation.
      openPhotoTransition();
      const vw = innerWidth, vh = innerHeight;
      const fr = frameOf(img), ir = img.getBoundingClientRect(), pos = positionOf(img);
      const nw = img.naturalWidth, nh = img.naturalHeight;
      // The larger file of the same picture when it is already decoded (a phone’s thumbnail), else the file on screen.
      const hi = img.dataset.flight ? warmed.get(img.dataset.flight) : undefined;
      const sharp = hi && hi.complete && hi.naturalWidth && Math.abs(hi.naturalWidth / hi.naturalHeight - nw / nh) < 0.02;
      const file = sharp ? hi!.src : (img.currentSrc || img.src);
      const a = coverIn(nw, nh, ir.width, ir.height, pos), b = coverIn(nw, nh, vw, vh, pos);
      host.innerHTML = "";
      host.style.removeProperty("opacity");
      const clone = document.createElement("img");
      clone.alt = ""; clone.decoding = "sync"; clone.src = file;
      Object.assign(clone.style, { width: b.w.toFixed(2) + "px", height: b.h.toFixed(2) + "px" });
      host.appendChild(clone);
      const at = (p: number) => {
        const l = (u: number, v: number) => u + (v - u) * p;
        clone.style.transform = `translate3d(${l(ir.left + a.left, b.left).toFixed(2)}px,${l(ir.top + a.top, b.top).toFixed(2)}px,0) scale(${l(a.w / b.w, 1).toFixed(5)})`;
        const ins = [fr.top, vw - fr.right, vh - fr.bottom, fr.left].map(v => Math.max(0, v) * (1 - p));
        host.style.clipPath = `inset(${ins.map(v => v.toFixed(1) + "px").join(" ")} round ${cornerOut(fr.radius, p).toFixed(2)}px)`;
      };
      at(0);
      host.parentElement!.setAttribute("data-flight", "photo");
      const record: PhotoRecord = { p: url.pathname.replace(/\/+$/, "") || "/", n: dest.shared, s: file, o: pos, t: Date.now() };
      let gone = false;
      const go = () => {
        if (gone) return;
        gone = true;
        record.t = Date.now();
        try { sessionStorage.setItem(PHOTO_FLAG, JSON.stringify(record)); } catch { /* navigation privée : arrivée simple */ }
        emit("mm:photo", { step: "navigate", href: url.href, shared: dest.shared });
        window.location.assign(url.href);
        // Une navigation annulée ne laisse jamais la photo sur la page (ni son marque-page de retour).
        photoTimer = window.setTimeout(() => { clearPhoto(); forceHeaderGround(null); forgetHomeReturn(); }, 6000);
      };
      photoBusy = { go };
      emit("mm:photo", { step: "leave", href: url.href, shared: dest.shared, file });
      if (!document.head.querySelector(`link[rel="prefetch"][href="${CSS.escape(url.href)}"]`)) {
        const pre = document.createElement("link");
        pre.rel = "prefetch"; pre.href = url.href;
        document.head.appendChild(pre);
      }
      const D = mobile() ? 0.52 : 0.6;
      const st = { p: 0 };
      photoTween = gsap.to(st, { p: 1, duration: D, ease: "mm-out", onUpdate: () => at(st.p) });
      // The header reads on the picture from the frame it passes under its line.
      window.setTimeout(() => { if (photoBusy) forceHeaderGround("nuit"); }, crossing("mm-out", Math.max(0, fr.top), 0, 36, D) * 1000);
      // The document changes once the picture covers the frame; the end of the ease plays under the load.
      const f = gsap.parseEase("mm-out") as (t: number) => number;
      let cover = D;
      for (let i = 0; i <= 100; i++) { if (f(i / 100) >= 0.975) { cover = (i / 100) * D; break; } }
      photoTimer = window.setTimeout(go, cover * 1000);
      return true;
    };
    const photoArrive = async () => {
      const w = window as Window & { __mmPhoto?: PhotoRecord };
      const rec = w.__mmPhoto;
      if (!rec || html.getAttribute("data-photo") !== "hold") return;
      delete w.__mmPhoto;
      const host = flightRef.current!;
      const held = () => html.hasAttribute("data-photo");
      const done = (how: string) => {
        clearPhoto();
        html.removeAttribute("data-photo");
        html.style.removeProperty("--photo-src"); html.style.removeProperty("--photo-pos");
        html.removeAttribute("data-curtain"); html.removeAttribute("data-route"); html.removeAttribute("data-lift-ground");
        forceHeaderGround(null);
        emit("mm:curtain-done", { kind: "shared" });
        emit("mm:photo", { step: "done", how, shared: rec.n });
        window.dispatchEvent(new Event("mm:header-refresh"));
      };
      const lift = () => {
        html.setAttribute("data-curtain", "lift");
        emit("mm:curtain-lift", { kind: "shared", duration: 0.8 });
        depthArrival(1, 0.9);
      };
      const load = (src: string) => new Promise<HTMLImageElement | null>(resolve => {
        const im = new Image();
        im.alt = ""; im.decoding = "sync"; im.src = src;
        const ok = () => resolve(im.naturalWidth ? im : null);
        im.decode().then(ok, () => { if (im.complete) ok(); else { im.onload = ok; im.onerror = () => resolve(null); } });
      });
      forceHeaderGround("nuit");
      const one = await Promise.race([load(rec.s), sleep(1200).then(() => null)]);
      if (!held()) return;
      const vw = innerWidth, vh = innerHeight;
      if (!one) { lift(); html.setAttribute("data-photo", "out"); await sleep(340); done("sans-image"); return; }
      const b1 = coverIn(one.naturalWidth, one.naturalHeight, vw, vh, rec.o);
      Object.assign(one.style, { width: b1.w.toFixed(2) + "px", height: b1.h.toFixed(2) + "px", transform: `translate3d(${b1.left.toFixed(2)}px,${b1.top.toFixed(2)}px,0)` });
      host.innerHTML = "";
      host.style.clipPath = "inset(0px 0px 0px 0px round 0px)";
      host.appendChild(one);
      host.parentElement!.setAttribute("data-flight", "photo");
      await frames(2);
      if (!held()) return;
      html.setAttribute("data-photo", "fly"); // the real picture has taken over from html::before
      await settle(700);
      const dst = document.querySelector<HTMLElement>(`main [data-shared="${CSS.escape(rec.n)}"]`);
      const dImg = dst ? (dst instanceof HTMLImageElement ? dst : dst.querySelector<HTMLImageElement>("img")) : null;
      const dSrc = dImg ? dImg.currentSrc || dImg.src : "";
      const same = !!dSrc && photoKey(dSrc) === photoKey(rec.s);
      // The same photograph lands as it flew (its own frame takes over at the end); another one is read before the cut.
      const two = dSrc && !same ? await Promise.race([load(dSrc), sleep(700).then(() => null)]) : null;
      if (!held()) return;
      const d0 = dst?.getBoundingClientRect();
      if (!dst || !dImg || !d0 || d0.width < 40 || d0.top > vh * 0.92 || d0.bottom < 0 || (!same && !two)) {
        lift();
        photoTween = gsap.to(host, { opacity: 0, duration: 0.45, ease: "mm-ui", onComplete: () => done("fondu") });
        return;
      }
      /* The page's title waits for the flight (P1-2, 6 Dec): its lines rise once the picture has left them, never
         under it (desk, /ateliers/digital/: the photograph lands on the left, over the title until 82 % of its way;
         phone: it comes down over it). The rest of the page arrives with the title. */
      const heads = Array.from(document.querySelectorAll<HTMLElement>("main h1"), h => h.getBoundingClientRect())
        .filter(h => h.width > 0 && h.height > 0 && h.bottom > 0 && h.top < vh);
      let lifted = false;
      const liftOnce = () => { if (!lifted) { lifted = true; lift(); } };
      const pos2 = positionOf(dImg);
      const b2 = two ? coverIn(two.naturalWidth, two.naturalHeight, vw, vh, pos2) : b1;
      if (two) {
        Object.assign(two.style, { width: b2.w.toFixed(2) + "px", height: b2.h.toFixed(2) + "px", opacity: "0", transform: `translate3d(${b2.left.toFixed(2)}px,${b2.top.toFixed(2)}px,0)` });
        host.appendChild(two);
      }
      const full = d0.width * d0.height >= 0.85 * vw * vh;
      const rad = frameOf(dImg, dst).radius;
      const q = { p: 0 };
      const place = (im: HTMLImageElement, B: { w: number; left: number; top: number }, d: DOMRect) => {
        const C = coverIn(im.naturalWidth, im.naturalHeight, d.width, d.height, pos2);
        const l = (u: number, v: number) => u + (v - u) * q.p;
        im.style.transform = `translate3d(${l(B.left, d.left + C.left).toFixed(2)}px,${l(B.top, d.top + C.top).toFixed(2)}px,0) scale(${l(1, C.w / B.w).toFixed(5)})`;
      };
      let cleared = false;
      const tick = () => {
        const d = dst.getBoundingClientRect(); // measured each frame: the visitor may already scroll
        place(one, b1, d);
        if (two) place(two, b2, d);
        const ins = [d.top, vw - d.right, vh - d.bottom, d.left].map(v => Math.max(0, v) * q.p);
        host.style.clipPath = `inset(${ins.map(v => v.toFixed(1) + "px").join(" ")} round ${cornerIn(rad, q.p).toFixed(2)}px)`;
        if (!cleared && ins[0] > 40) { cleared = true; forceHeaderGround(null); window.dispatchEvent(new Event("mm:header-refresh")); }
        // the flight's frame now: the title is uncovered once no part of it lies under the picture
        if (!lifted && heads.every(h => h.right <= ins[3] || h.left >= vw - ins[1] || h.bottom <= ins[0] || h.top >= vh - ins[2])) liftOnce();
      };
      if (full || !heads.length) liftOnce();
      const tl = gsap.timeline();
      photoTween = tl;
      // Another photograph at the destination: it dissolves inside the frame while the frame settles.
      if (two) tl.to(two, { opacity: 1, duration: 0.36, ease: "mm-ui" }, 0.08);
      // (the house's glide, from the first frame: power3.inOut covered 6 % of the way in its first quarter, and after
      // .08 s of delay the picture seemed to wait full-bleed for another quarter second once the page was ready; 7 Dec.)
      if (!full) tl.to(q, { p: 1, duration: mobile() ? 0.6 : 0.7, ease: "mm-glide", onUpdate: tick }, 0);
      emit("mm:photo", { step: "land", shared: rec.n, same, full });
      await tl.then();
      liftOnce();
      // The frame underneath is painted before the flight dissolves: never a double exposure, never a hole.
      const t0 = performance.now();
      while (held() && performance.now() - t0 < 900) {
        let o = 1;
        for (let n: Element | null = dImg; n && n !== document.body; n = n.parentElement) {
          const cs = getComputedStyle(n);
          o *= cs.visibility === "hidden" ? 0 : parseFloat(cs.opacity);
        }
        if (o > 0.97) break;
        await frames(1);
      }
      if (!held()) return;
      photoTween = gsap.to(host, { opacity: 0, duration: full ? 0.35 : 0.2, ease: "mm-ui", onComplete: () => done(same ? "raccord" : "fondu-dans-le-cadre") });
    };

    /* ── R5 / fade · View Transitions ──────────────────────────────── */
    const viewTransition = async (r: Run) => {
      const kind = r.kind;
      const small = mobile();
      html.setAttribute("data-vt", kind);
      html.setAttribute("data-route", kind);
      lockScroll();
      const fromGround = groundAtTop("jour");
      forceHeaderGround(fromGround);
      const src = r.source as HTMLElement | null;
      const srcTitle = r.name ? document.querySelector<HTMLElement>(`[data-shared-title="${CSS.escape(r.name)}"]`) : null;
      if (kind === "shared" && src && r.name) {
        src.style.setProperty("view-transition-name", "mm-shared");
        html.style.setProperty("--vt-r0", getComputedStyle(src).borderTopLeftRadius || "34px");
        if (srcTitle && isVisible(srcTitle)) srcTitle.style.setProperty("view-transition-name", "mm-title");
      }
      emit("mm:curtain-cover", { href: r.href, kind });
      const target = cleanPath(r.url.pathname);
      let dst: HTMLElement | null = null;
      let dstTitle: HTMLElement | null = null;
      let toGround: HeaderGround = r.dest.hour;
      const vt = doc.startViewTransition!(async () => {
        src?.style.removeProperty("view-transition-name");
        srcTitle?.style.removeProperty("view-transition-name");
        if (cleanPath(location.pathname) !== target) router.push(stripBase(r.url.pathname) + r.url.search + r.url.hash, { scroll: false });
        await committed(target, 2000);
        await sleep(0);
        await land(r);
        await settle(kind === "fade" ? 300 : 600);
        toGround = groundAtTop(r.dest.hour);
        if (kind === "shared" && r.name) {
          dst = document.querySelector<HTMLElement>(`main [data-shared="${CSS.escape(r.name)}"]`);
          if (dst) {
            dst.style.setProperty("view-transition-name", "mm-shared");
            html.style.setProperty("--vt-r1", getComputedStyle(dst).borderTopLeftRadius || "0px");
          }
          dstTitle = document.querySelector<HTMLElement>(`main [data-shared-title="${CSS.escape(r.name)}"]`);
          if (dstTitle && srcTitle) dstTitle.style.setProperty("view-transition-name", "mm-title");
        }
      });
      let started = false;
      vt.ready.then(() => {
        started = true;
        if (run.current !== r) return;
        const vh = innerHeight;
        // When does the destination pass under the header line? Then the header takes its ground, on that frame.
        const at = kind === "shared" ? 0.16 + crossing("power3.out", vh, 0, 36, small ? 0.95 : 1.05)
          : kind === "retour" ? crossing("power3.inOut", 0, vh, 36, small ? 0.9 : 1.0)
          : kind === "door" ? 0.12 : 0.15;
        window.setTimeout(() => { if (run.current === r) forceHeaderGround(toGround); }, at * 1000);
        // The body arrives last: reveals play at lift + .2 s (ScrollReveals).
        const liftAt = kind === "shared" ? 0.25 : kind === "retour" ? 0.3 : 0;
        window.setTimeout(() => {
          if (run.current !== r) return;
          r.phase = "lift";
          emit("mm:curtain-lift", { kind, duration: kind === "fade" || kind === "door" ? 0.25 : 0.8 });
          depthArrival(r.dir, 0.9);
        }, liftAt * 1000);
      }, () => { /* skipped */ });
      try { await vt.finished; } catch { /* skipped: the DOM is updated anyway */ }
      src?.style.removeProperty("view-transition-name");
      srcTitle?.style.removeProperty("view-transition-name");
      (dst as HTMLElement | null)?.style.removeProperty("view-transition-name");
      (dstTitle as HTMLElement | null)?.style.removeProperty("view-transition-name");
      html.style.removeProperty("--vt-r0");
      html.style.removeProperty("--vt-r1");
      if (run.current !== r) return;
      if (!started || r.phase !== "lift") { emit("mm:curtain-lift", { kind, duration: 0 }); depthArrival(r.dir, 0.6); }
      ScrollTrigger.refresh();
      refreshLight({ instant: true });
      finish(r);
    };

    /** Reduced motion without View Transitions: the panel fades instead of moving. */
    const fadeRoute = async (r: Run) => {
      html.setAttribute("data-route", "fade");
      panel.dataset.ground = destinationOf(new URL(location.href)).hour === "nuit" ? "nuit" : "jour";
      panel.parentElement!.setAttribute("data-active", "");
      lockScroll();
      gsap.set(panel, { y: 0, yPercent: 0, borderRadius: 0 });
      await gsap.fromTo(panel, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.15, ease: "none" }).then();
      const ok = await swap(r);
      if (!ok || run.current !== r) return;
      r.phase = "lift";
      html.setAttribute("data-curtain", "lift");
      emit("mm:curtain-lift", { kind: "fade", duration: 0.15 });
      await gsap.to(panel, { autoAlpha: 0, duration: 0.15, ease: "none" }).then();
      panel.parentElement!.removeAttribute("data-active");
      gsap.set(panel, { clearProps: "all" });
      finish(r);
    };

    /* ── « Le feuillet » (owner: curseur) · page to page, across two documents ───────────────────────────────────
          Departure: the sheet rises over the page (.38 s, .34 s on a phone), the page dims under it, the name is
          printed by its edge; the document changes as it lands (CURTAIN_FLAG), the tail of the curve playing under
          the request. Arrival (boot): the sheet is there from the first paint (CSS); once the page is hydrated and its
          first pictures decoded (≤ .55 s), it leaves upward (.48 s) and the reveals play (mm:curtain-lift).
          Interruptible: a second click hurries it (×3) or retargets it, Escape takes it back down, a navigation that
          never leaves gives the page back after 7 s. Back onto a page left this way (bfcache): it slides down.
          Reduced motion: the sheet fades in (.18 s); the next page appears plainly (lib/motion/curtain). ── */
    const sheet = feuilletRef.current!;
    const sheetPage = sheet.querySelector<HTMLElement>(".mm-feuillet__page")!;
    const sheetName = sheet.querySelector<HTMLElement>(".mm-feuillet__texte")!;
    const ownSheetName = sheetName.textContent ?? "";
    const dim = dimRef.current!;
    type Leaf = { url: URL; anims: Animation[]; raf: number; timers: number[]; gone: boolean; headed: boolean; nav: number; head: number };
    let leaf: Leaf | null = null;
    const HEADER_LINE = 36;
    /** The sheet and, counter to it, its page: the name stays still in the frame while the sheet's edge passes. */
    const travel = (from: number, to: number, duration: number, easing: string) => [
      sheet.animate([{ transform: `translate3d(0, ${from}px, 0)` }, { transform: `translate3d(0, ${to}px, 0)` }], { duration, easing, fill: "both" }),
      sheetPage.animate([{ transform: `translate3d(0, ${-from}px, 0)` }, { transform: `translate3d(0, ${-to}px, 0)` }], { duration, easing, fill: "both" }),
    ];
    const sheetRest = () => {
      for (const el of [sheet, sheetPage, dim]) el.getAnimations().forEach(a => a.cancel());
      sheet.removeAttribute("data-phase");
      sheet.removeAttribute("data-attente");
      html.removeAttribute("data-feuillet");
      if (html.getAttribute("data-route") === "feuillet") html.removeAttribute("data-route");
      dim.style.visibility = "hidden";
      sheetName.textContent = ownSheetName;
      forceHeaderGround(null);
      window.dispatchEvent(new Event("mm:header-refresh"));
    };
    const leave = (r: Leaf) => {
      if (r.gone) return;
      r.gone = true;
      if (!r.headed) { r.headed = true; forceHeaderGround("jour"); }
      emit("mm:curtain-cover", { href: r.url.href, kind: "feuillet" });
      try { sessionStorage.setItem(CURTAIN_FLAG, "1"); } catch { /* private mode: the next page fades in */ }
      window.location.assign(r.url.href);
      r.timers.push(window.setTimeout(() => { if (leaf === r) sheet.setAttribute("data-attente", ""); }, 700));
      // A navigation that never leaves (stopped, a download, no answer): the sheet goes back down, the page is usable.
      r.timers.push(window.setTimeout(() => { if (leaf === r) retract(r, "perdu"); }, 7000));
    };
    const depart = (url: URL) => {
      const dest = destinationOf(url);
      const quiet = reduce();
      const gen = ++sheetGen.current;
      for (const el of [sheet, sheetPage, dim]) el.getAnimations().forEach(a => a.cancel());
      const D = sheet.offsetHeight || innerHeight;
      const fr = Math.max(0, -sheet.offsetTop);
      sheetName.textContent = dest.name;
      sheet.removeAttribute("data-attente");
      sheet.setAttribute("data-phase", "depart");
      html.setAttribute("data-feuillet", "");
      // a route is running: the header holds and its capsules keep the glass of the paper, the home's snaps wait
      html.setAttribute("data-route", "feuillet");
      dim.style.visibility = "visible";
      const duration = quiet ? 180 : mobile() ? 340 : 380;
      const anims = quiet
        ? [sheet.animate([{ opacity: 0 }, { opacity: 1 }], { duration, easing: "linear", fill: "both" })]
        : [...travel(D, 0, duration, curveCss(COVER)), dim.animate([{ opacity: 0 }, { opacity: 0.3 }], { duration, easing: "linear", fill: "both" })];
      const r: Leaf = {
        url, anims, raf: 0, timers: [], gone: false, headed: false,
        // the document changes once the sheet covers 98.5 % of the frame: the tail plays under the request
        nav: duration * (quiet ? 1 : timeOf(COVER, 0.985)),
        // the header takes the paper's tone on the frame the sheet's edge passes under its line
        head: quiet ? 0 : duration * timeOf(COVER, 1 - (HEADER_LINE + fr) / D),
      };
      leaf = r;
      emit("mm:route-start", { href: url.href, kind: "feuillet", direction: dest.depth < destinationOf(new URL(location.href)).depth ? -1 : 1 });
      const watch = () => {
        r.raf = 0;
        if (leaf !== r || r.gone || gen !== sheetGen.current) return;
        const t = Number(anims[0].currentTime ?? 0);
        if (!r.headed && t >= r.head) { r.headed = true; forceHeaderGround("jour"); window.dispatchEvent(new Event("mm:header-refresh")); }
        if (t >= r.nav || anims[0].playState === "finished") { leave(r); return; }
        r.raf = requestAnimationFrame(watch);
      };
      r.raf = requestAnimationFrame(watch);
    };
    /** A second click while the sheet rises: it hurries (×3), towards the latest link. */
    const hurry = (url: URL) => {
      const r = leaf!;
      if (url.href !== r.url.href) { r.url = url; if (!r.gone) sheetName.textContent = destinationOf(url).name; }
      if (r.gone) { window.location.assign(url.href); return; }
      r.anims.forEach(a => a.updatePlaybackRate(3));
    };
    /** Escape, a lost navigation: the sheet goes back down (at 2.4×) and the page is as it was. */
    const retract = (r: Leaf, why: string) => {
      if (leaf !== r) return;
      leaf = null;
      const gen = ++sheetGen.current;
      cancelAnimationFrame(r.raf);
      r.timers.forEach(t => window.clearTimeout(t));
      try { sessionStorage.removeItem(CURTAIN_FLAG); } catch { /* */ }
      forgetHomeReturn();
      sheet.removeAttribute("data-attente");
      r.anims.forEach(a => { a.reverse(); a.updatePlaybackRate(-2.4); });
      if (html.getAttribute("data-route") === "feuillet") html.removeAttribute("data-route");
      forceHeaderGround(null);
      void r.anims[0].finished.then(() => {
        if (gen !== sheetGen.current) return;
        sheetRest();
        emit("mm:route-cancel", { kind: "feuillet", why });
      }, () => { /* replaced by a new departure */ });
    };
    /** Back onto a page left under the sheet (bfcache): it slides down, the page comes back from the dim. */
    const comeBack = () => {
      const r = leaf;
      if (!r) return;
      leaf = null;
      const gen = ++sheetGen.current;
      cancelAnimationFrame(r.raf);
      r.timers.forEach(t => window.clearTimeout(t));
      if (html.hasAttribute("data-menu-open")) emit("mm:menu-close", {});
      try { sessionStorage.removeItem(CURTAIN_FLAG); } catch { /* stale: the next document took it, or never came */ }
      for (const el of [sheet, sheetPage, dim]) el.getAnimations().forEach(a => a.cancel());
      sheet.removeAttribute("data-attente");
      sheet.setAttribute("data-phase", "retour");
      const quiet = reduce();
      const D = sheet.offsetHeight || innerHeight;
      const duration = quiet ? 180 : mobile() ? 420 : 460;
      const anims = quiet
        ? [sheet.animate([{ opacity: 1 }, { opacity: 0 }], { duration, easing: "linear", fill: "both" })]
        : [...travel(0, D, duration, curveCss(LIFT)), dim.animate([{ opacity: 0.3 }, { opacity: 0 }], { duration, easing: "linear", fill: "both" })];
      // going down, the sheet's top edge leaves the header line at once
      if (html.getAttribute("data-route") === "feuillet") html.removeAttribute("data-route");
      forceHeaderGround(null);
      window.dispatchEvent(new Event("mm:header-refresh"));
      // the planes settle while the sheet travels and stop with it: no drift once the page stands uncovered
      depthArrival(-1, duration / 1000);
      void anims[0].finished.then(() => { if (gen === sheetGen.current) sheetRest(); }, () => { /* */ });
    };
    /** The sheet was released before hydration (releaseLateSheet): the page is already a plain load; tidy up at its end. */
    const lateArrival = () => {
      const gen = ++sheetGen.current;
      const css = sheet.getAnimations().find(a => (a as CSSAnimation).animationName === "mm-feuillet-leve");
      // the arrival ends as an in-time one does (the header's M signs it, the reveals and the Fil re-measure)
      const end = () => { if (gen !== sheetGen.current) return; sheetRest(); emit("mm:curtain-done", { kind: "feuillet" }); };
      if (css) void css.finished.then(end, end); else end();
    };
    /** Arrival: the page was asked for by a sheet (html[data-curtain="boot"] from its first paint). */
    const arrive = () => {
      const gen = ++sheetGen.current;
      const dest = destinationOf(new URL(location.href));
      const css = sheet.getAnimations().find(a => (a as CSSAnimation).animationName === "mm-feuillet-leve");
      const clock = sheetClock();
      if (css && clock >= SHEET_FALLBACK - 20) {
        // The script came late (a slow phone): the sheet already leaves on its own (transitions.css). It keeps going
        // (html[data-feuillet="css"] carries the same animation), the page is uncovered now and its reveals play.
        html.setAttribute("data-feuillet", "css");
        html.removeAttribute("data-curtain");
        emit("mm:curtain-lift", { kind: "feuillet", duration: 0.48 });
        depthArrival(1, 0.48);
        const end = () => { if (gen !== sheetGen.current) return; sheetRest(); emit("mm:curtain-done", { kind: "feuillet" }); };
        void css.finished.then(end, end);
        return;
      }
      // In time: the script holds the sheet (the CSS fallback stops before it moves) and lifts it when the page is ready,
      // never later than the fallback would have.
      sheet.setAttribute("data-phase", "hold");
      html.setAttribute("data-route", "feuillet");
      forceHeaderGround("jour");
      window.dispatchEvent(new Event("mm:header-refresh"));
      // once per document: React's development double mount runs this twice, and the pages re-arm on each cover
      if (!bootCovered) { bootCovered = true; emit("mm:curtain-cover", { href: location.href, kind: "boot" }); }
      const wait = window.setTimeout(() => { if (gen === sheetGen.current) sheet.setAttribute("data-attente", ""); }, Math.max(0, 700 - clock));
      void (async () => {
        const pageReady = dest.wait && !ready.current.has(dest.page)
          ? once("mm:ready", 1200, e => (e as CustomEvent<{ page?: string }>).detail?.page === dest.page) : null;
        // The sheet holds (its CSS fallback is stopped) until the faces and the first screen's photographs are in:
        // a page is never uncovered on an empty frame. The faces and the page's own signal for at most the fallback's
        // time; a photograph still on its way, up to HOLD_COVER on the sheet's clock (the cachet point breathes).
        const budget = Math.max(0, SHEET_FALLBACK - clock), cover = Math.max(0, HOLD_COVER - clock);
        await Promise.race([
          Promise.all([
            Promise.race([Promise.all([document.fonts?.ready ?? Promise.resolve(), pageReady]), sleep(Math.min(dest.wait ? 1200 : 550, budget))]),
            coverDecoded(cover),
          ]),
          sleep(Math.max(cover, Math.min(dest.wait ? 1200 : 550, budget))),
        ]);
        await frames(1);
        window.clearTimeout(wait);
        if (gen !== sheetGen.current) return;
        if (html.getAttribute("data-curtain") !== "boot") { sheetRest(); return; } // the 5 s safety of the boot took it
        const quiet = reduce();
        const D = sheet.offsetHeight || innerHeight;
        const fr = Math.max(0, -sheet.offsetTop);
        const duration = quiet ? 180 : mobile() ? 440 : 480;
        sheet.removeAttribute("data-attente");
        sheet.setAttribute("data-phase", "lift");
        // The DOM sheet now holds the frame alone (html::before goes with the attribute); late checks see no cover.
        html.removeAttribute("data-curtain");
        const anims = quiet
          ? [sheet.animate([{ opacity: 1 }, { opacity: 0 }], { duration, easing: "linear", fill: "both" })]
          : travel(0, -D, duration, curveCss(LIFT));
        emit("mm:curtain-lift", { kind: "feuillet", duration: duration / 1000 });
        // the planes settle with the sheet, not after it (0.9 s left a ~3 px drift on the bare page)
        depthArrival(1, duration / 1000);
        // The header takes the page's ground on the frame the sheet's lower edge passes its line.
        const head = quiet ? 0 : duration * timeOf(LIFT, 1 - (HEADER_LINE + fr) / D);
        window.setTimeout(() => {
          if (gen !== sheetGen.current) return;
          if (html.getAttribute("data-route") === "feuillet") html.removeAttribute("data-route");
          forceHeaderGround(null);
          window.dispatchEvent(new Event("mm:header-refresh"));
        }, head);
        try { await anims[0].finished; } catch { /* cancelled by a departure */ }
        if (gen !== sheetGen.current) return;
        sheetRest();
        emit("mm:curtain-done", { kind: "feuillet" });
        // Focus: the anchor, else the page title, else main, unless the visitor is already somewhere.
        const active = document.activeElement;
        if (!active || active === document.body || active === html) {
          const hash = decodeURIComponent(location.hash.slice(1));
          focusPageTarget((hash && document.getElementById(hash)) || document.getElementById("titre") || document.querySelector("main h1") || document.querySelector("main"));
        }
      })();
    };
    // Documents asked for on intent: the next page is often in the cache before the sheet lands.
    const intentTimer = { id: 0, href: "" };
    const prefetchDoc = (url: URL) => {
      const key = url.origin + url.pathname + url.search;
      if (prefetched.current.has(key) || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
      prefetched.current.set(key, performance.now());
      const link = document.createElement("link");
      link.rel = "prefetch"; link.href = key;
      document.head.appendChild(link);
    };

    /* ── Decision ──────────────────────────────────────────────────── */
    type Decision = { kind: Kind; source?: Element | null; name?: string; jump?: boolean; hard?: boolean } | "native" | "jump";
    const decide = (link: HTMLAnchorElement | null, url: URL, transition: string | undefined): Decision => {
      if (transition === "none") return "native";
      const samePath = cleanPath(url.pathname) === cleanPath(location.pathname) && url.search === location.search;
      const menuOpen = html.hasAttribute("data-menu-open");
      if (samePath) return menuOpen && !reduce() ? { kind: "menu", jump: true } : "jump";
      const hard = transition === "hard" || url.searchParams.get("intro") === "revoir";
      if (reduce()) return { kind: "fade", hard };
      if (hard) return { kind: "panel", hard: true };
      if (menuOpen) return { kind: "menu" };
      const dest = destinationOf(url);
      const here = destinationOf(new URL(location.href));
      const vt = vtSupported();
      if (transition === "panel") return { kind: "panel" };
      if (transition === "fade") return { kind: "fade" };
      if (transition === "door" || transition === "feuillet") return { kind: "door" };
      if (transition === "retour" || (dest.page === "accueil" && here.page !== "accueil") || (dest.page === "accueil" && !HOME_SOFT)) {
        return { kind: vt && HOME_SOFT ? "retour" : "panel", hard: !HOME_SOFT };
      }
      if (dest.shared) {
        const selector = `[data-shared="${CSS.escape(dest.shared)}"]`;
        const own = link?.querySelector(selector) ?? link?.closest(selector) ?? null;
        const src = own && isVisible(own) ? own : largestVisible(selector);
        if (src) return { kind: "shared", source: src, name: dest.shared };
      }
      return { kind: "panel" };
    };

    const start = async (link: HTMLAnchorElement | null, url: URL, prevent: () => void, transition?: string) => {
      // Exported pages are documents: the photograph flies (« Le raccord photo ») or the sheet rises (« Le feuillet »),
      // then the browser navigates. Keep the managed scroll only for movement within a document.
      if (cleanPath(url.pathname) !== cleanPath(location.pathname)) {
        // Leaving the home: its place is bookmarked in its entry (« Le retour »), unless this click just did (the ring).
        if (cleanPath(location.pathname) === "/" && performance.now() - bookmarkedAt > 1000) saveHomeReturn(homeBookmark());
        if (link && transition !== "none" && photoLeave(link, url, prevent)) return;
        // native: asked for, the intro replayed (it is the cover), or a photograph still landing on this page
        if (transition === "none" || url.searchParams.get("intro") === "revoir" || html.hasAttribute("data-photo")) {
          if (!link) window.location.assign(url.href);
          return;
        }
        prevent();
        if (leaf) hurry(url); else depart(url);
        return;
      }
      if (url.pathname.endsWith("/laboratoire/") && ["#ensemble", "#matieres", "#accueil"].includes(url.hash)) return;
      const decision = decide(link, url, transition);
      if (decision === "native") return;
      const homeMenuMarker = url.hash && cleanPath(url.pathname) === "/" && url.search === location.search
        && html.hasAttribute("data-menu-open") && link?.closest("#sommaire")
        ? document.getElementById(decodeURIComponent(url.hash.slice(1))) : null;
      const menuTarget = homeMenuMarker?.closest("main")
        ? (homeMenuMarker.matches('[aria-hidden="true"]') ? homeMenuMarker.closest("section") : homeMenuMarker) : null;
      if (menuTarget) {
        // The document is inert until the menu releases it, including during the reduced-motion close.
        void once("mm:menu", 6000, e => (e as CustomEvent<{ open?: boolean }>).detail?.open === false).then(closed => {
          if (closed && location.hash === url.hash && menuTarget.isConnected) focusPageTarget(menuTarget);
        });
      }
      if (decision === "jump") {
        const id = decodeURIComponent(url.hash.slice(1));
        const target = !id || id === "haut" || id === "top" ? 0 : document.getElementById(id);
        if (target === null) return;
        prevent();
        if (url.hash && url.hash !== location.hash) history.pushState(history.state, "", url.hash);
        else if (!url.hash && location.hash) history.pushState(history.state, "", location.pathname + location.search);
        scrollToTarget(target, { focus: !menuTarget && Boolean(target) });
        if (menuTarget) emit("mm:menu-close", {});
        return;
      }
      prevent();
      const href = url.pathname + url.search + url.hash;
      const dest = destinationOf(url);
      const currentDepth = destinationOf(new URL(location.href)).depth;
      const kind: Kind = decision.kind;
      const dir: 1 | -1 = kind === "retour" || dest.depth < currentDepth ? -1 : 1;
      scrolls.current.set(location.pathname + location.search, window.scrollY);
      grounds.current.set(location.pathname + location.search, html.getAttribute("data-hour") ?? "");
      const r: Run = { href, url, kind, dir, dest, started: performance.now(), phase: "cover", source: decision.source, name: decision.name, jump: decision.jump, hard: decision.hard };
      run.current = r;
      if (kind === "menu") {
        const abort = new AbortController();
        r.menu = { abort, covered: once("mm:menu-covered", 2600, undefined, abort.signal), timer: 0, loading: false, locked: false };
        r.menu.timer = window.setTimeout(() => hardLoad(r), 4500);
      }
      emit("mm:route-start", { href, kind, direction: dir });
      // A native modal dialog is open: its owner plays its close (≤ .45 s) on mm:route-start.
      if (html.hasAttribute("data-modal")) { await sleep(450); if (run.current !== r) return; }
      // Prefetched destinations keep the View Transition’s update short.
      const key = cleanPath(url.pathname);
      if (!r.jump && !prefetched.current.has(key)) { prefetched.current.set(key, performance.now()); router.prefetch(stripBase(url.pathname)); }
      if (kind === "menu") return menuRoute(r);
      if (kind === "fade") { if (vtSupported() && !r.hard && document.visibilityState === "visible") return viewTransition(r); return fadeRoute(r); }
      if (kind === "panel") return panelRoute(r);
      if (kind === "shared" || kind === "door") {
        const src = (kind === "door" ? largestVisible("main img") : r.source) as HTMLElement | null;
        const img = src ? (src instanceof HTMLImageElement ? src : src.querySelector("img")) : null;
        const big = src ? src.getBoundingClientRect() : null;
        const ok = img && img.complete && img.naturalWidth && (kind === "shared" || (big && big.width * big.height > 0.8 * innerWidth * innerHeight));
        if (ok) return flightRoute(r, img!, src!);
        r.kind = "panel";
        return panelRoute(r);
      }
      if (!vtSupported() || document.visibilityState !== "visible") { r.kind = "panel"; return panelRoute(r); }
      if (run.current !== r) return;
      return viewTransition(r);
    };

    /* ── Listeners ─────────────────────────────────────────────────── */
    /* A photograph that is a pointer alias of a real link (<a tabIndex={-1} aria-hidden>: the études' plates, the
       ring's and the hub's windows, the doors of the salles…) never takes focus on press (6 Dec. 2026, night). Chrome
       scrolls a pressed focusable element whole into view: a plate taller than what is left of the screen moved
       341 px between press and release on a phone, the release landed on the caption and the tap opened nothing; on a
       desktop, the page came back 262 px further on « back ». Keyboard focus and the click itself are untouched. */
    const onPress = (event: MouseEvent) => {
      if (event.button === 0 && (event.target as Element | null)?.closest?.('a[href][tabindex="-1"]')) event.preventDefault();
    };
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      if (link.hasAttribute("data-brief-open") || link.hasAttribute("data-consent-open") || link.getAttribute("aria-haspopup") === "dialog") return;
      const raw = link.getAttribute("href") || "";
      if (/^(mailto|tel|sms|javascript):/i.test(raw)) return;
      let url: URL;
      try { url = new URL(link.href, location.href); } catch { return; }
      if (url.origin !== location.origin) {
        // another site in this tab: the home's place is kept for the way back (« Le retour »)
        if (cleanPath(location.pathname) === "/") saveHomeReturn(homeBookmark());
        return;
      }
      if (basePath && !url.pathname.startsWith(basePath)) return;
      if (/\.[a-z0-9]{2,5}$/i.test(url.pathname)) return; // files (pdf, glb…)
      // A second click while the photograph grows: the document changes at once.
      if (photoBusy) { event.preventDefault(); photoBusy.go(); return; }
      // A second click while the sheet rises: it hurries, towards the latest link.
      if (leaf) {
        event.preventDefault();
        if (cleanPath(url.pathname) !== cleanPath(location.pathname)) hurry(url);
        return;
      }
      const current = run.current;
      if (current) {
        event.preventDefault();
        // A second click while covering: fast-forward.
        if (current.phase === "cover") current.tl?.timeScale(3);
        return;
      }
      // (any other departure from the home is bookmarked by start(): the section under the top of the screen)
      if (mobile() && cleanPath(location.pathname) === "/" && cleanPath(url.pathname).startsWith("/ateliers/")
          && link.closest(".gx-room[data-on], .gx-hit[data-on], .gx-folio-slide[data-subject]")) {
        // a card of the ring on a phone: the way back lands on that card, in the renderer it was left in
        const gallery = link.closest<HTMLElement>("#ateliers");
        const layout = gallery?.dataset.gx;
        if (gallery?.offsetHeight && (layout === "monde" || layout === "folio")) {
          const cards = Array.from(gallery.querySelectorAll<HTMLAnchorElement>(".gx-folio-go"));
          const index = cards.findIndex(card => card.pathname === link.pathname);
          if (index >= 0) {
            const media = gallery.querySelector(layout === "monde" ? ".gx-hit[data-on]" : ".gx-folio-slide[data-subject] .gx-folio-media")?.getBoundingClientRect();
            const eye = media?.height ? (media.top + media.height / 2) / innerHeight : .46;
            const position = -gallery.getBoundingClientRect().top / gallery.offsetHeight;
            history.replaceState({ ...history.state, mmFolio: index }, "");
            saveHomeReturn({ ...homeBookmark(true), section: "ateliers", position, layout, index, eye });
          }
        }
      }
      void start(link, url, () => event.preventDefault(), link.dataset.transition);
    };
    const onNavigate = (event: Event) => {
      const { href, transition } = (event as CustomEvent<{ href?: string; transition?: string }>).detail ?? {};
      if (!href || run.current) return;
      let url: URL;
      try { url = new URL(href, location.href); } catch { return; }
      if (url.origin !== location.origin) { window.location.assign(url.href); return; }
      void start(null, url, () => {}, transition === "auto" ? undefined : transition);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && leaf) { retract(leaf, "echap"); return; }
      if (event.key === "Escape" && run.current?.phase === "cover") run.current.tl?.timeScale(3);
    };
    const onIntent = (event: Event) => {
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.dataset.transition === "none") return;
      warm(link);
      let url: URL;
      try { url = new URL(link.href, location.href); } catch { return; }
      if (url.origin !== location.origin || /\.[a-z0-9]{2,5}$/i.test(url.pathname)) return;
      if (basePath && !url.pathname.startsWith(basePath)) return;
      if (cleanPath(url.pathname) === cleanPath(location.pathname)) return;
      // a pointer that rests 80 ms on the link (not one crossing a list), a finger, the keyboard: at once
      window.clearTimeout(intentTimer.id);
      if (event.type === "pointerover") {
        intentTimer.href = url.href;
        intentTimer.id = window.setTimeout(() => { if (intentTimer.href === url.href) prefetchDoc(url); }, 80);
      } else prefetchDoc(url);
    };
    const onIntentOut = (event: Event) => {
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (link && !link.contains((event as PointerEvent).relatedTarget as Node | null)) { window.clearTimeout(intentTimer.id); intentTimer.href = ""; }
    };

    /* ── R9 · back / forward: a .45 s veil of the destination ground, scroll restored ── */
    const onPop = (event: PopStateEvent) => {
      const pending = run.current;
      if (pending?.menu && !pending.menu.loading) {
        emit("mm:route-cancel", { kind: "menu" });
        pending.jump = true;
        finish(pending);
      }
      const key = location.pathname + location.search;
      const uaVisual = (event as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition === true;
      const target = cleanPath(location.pathname);
      if (target === lastPath.current || run.current) return; // a hash change within the page: native
      const dest = destinationOf(new URL(location.href));
      const r: Run = { href: key, url: new URL(location.href), kind: "fade", dir: -1, dest, started: performance.now(), phase: "wait" };
      run.current = r;
      html.setAttribute("data-route", "veil");
      html.setAttribute("data-curtain", "cover");
      const back = groundOf(grounds.current.get(key)) ?? dest.hour;
      veil.dataset.ground = back;
      gsap.killTweensOf(veil);
      gsap.set(veil, { autoAlpha: uaVisual ? 0 : 1 });
      lockScroll();
      emit("mm:route-start", { href: key, kind: "veil", direction: -1 });
      emit("mm:curtain-cover", { href: key, kind: "veil" });
      void (async () => {
        await committed(target, 1500);
        await sleep(34);
        ScrollTrigger.refresh();
        const y = scrolls.current.get(key);
        if (y !== undefined) scrollToTarget(y, { immediate: true, focus: false });
        else window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
        setHour(back, { instant: true });
        await settle(600);
        refreshLight({ instant: true });
        if (run.current !== r) return;
        r.phase = "lift";
        html.setAttribute("data-curtain", "lift");
        emit("mm:curtain-lift", { kind: "veil", duration: 0.45 });
        depthArrival(-1, 0.9);
        await gsap.to(veil, { autoAlpha: 0, duration: reduce() ? 0.2 : 0.45, ease: "mm-out" }).then();
        finish({ ...r, jump: true });
      })();
    };
    const onLeave = () => {
      // (no layout pass here: at pagehide a forced layout of the leaving page only delays the next one; inner pages
      // keep their own scroll in the history entry)
      grounds.current.set(location.pathname + location.search, html.getAttribute("data-hour") ?? "");
      // The home left by the browser itself (the address bar, Back, Forward, a reload): its place is kept all the same,
      // cheaply (the y and the page's height; a link's departure has already bookmarked its section). Not while a
      // return is still being found under its cover: the entry keeps the place that was left.
      if (cleanPath(location.pathname) === "/" && !html.hasAttribute("data-home-return")
          && (!bookmarkedAt || performance.now() - bookmarkedAt > 15000)) saveHomeReturn(homeBookmark(true));
      // Left under the sheet: kept in the bfcache, the page comes back under its own name (comeBack), never under
      // the name of the page it went to. The document is no longer painted: the swap is never seen.
      if (leaf) { sheetName.textContent = ownSheetName; sheet.removeAttribute("data-attente"); }
    };
    /* « Le retour » after a reload (6 Dec). Chrome drops a state written while a reload is leaving the page (the
       pagehide above), so the home also bookmarks its place each time its scroll comes to rest: a reload in the middle
       of the home then finds its place under the cover, like a Back (HomeReel's inline script, homeReel's homeReturn).
       Cheap (the y, the page's height and ground: the same height is the same y), only while the reel plays, at most once
       a second (Safari refuses more than 100 history writes in 30 s), never while a departure or a return is under
       way. The entry keeps the browser's own restoration until it is left: the reload's head script turns it off. */
    let restTimer = 0, restAt = 0, restY = -1;
    const keepPlace = () => {
      restTimer = 0;
      if (cleanPath(location.pathname) !== "/" || bookmarkedAt || html.hasAttribute("data-home-return")
          || html.hasAttribute("data-route") || html.hasAttribute("data-photo")) return;
      const y = Math.round(window.scrollY);
      if (y === restY) return;
      const wait = 1000 - (performance.now() - restAt);
      if (wait > 0) { restTimer = window.setTimeout(keepPlace, wait); return; }
      const saved = homeBookmark(true);
      if (!saved.manual) return;
      try {
        if (y > 0) history.replaceState({ ...history.state, mmHomeReturn: saved }, "");
        else if (history.state?.mmHomeReturn) { const { mmHomeReturn: _, ...rest } = history.state; history.replaceState(rest, ""); }
        restY = y; restAt = performance.now();
      } catch { /* a refused history write: the next rest tries again */ }
    };
    const onRest = () => { window.clearTimeout(restTimer); restTimer = window.setTimeout(keepPlace, 400); };

    const onShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      // Back from the bfcache: the page is exactly where it was left; its bookmark is spent.
      if (cleanPath(location.pathname) === "/") { forgetHomeReturn(true); html.removeAttribute("data-home-return"); }
      comeBack();
      if (run.current?.menu) { window.clearTimeout(run.current.menu.timer); run.current.menu.abort.abort(); emit("mm:route-cancel", { kind: "menu" }); }
      html.removeAttribute("data-curtain");
      html.removeAttribute("data-vt");
      html.removeAttribute("data-route");
      panel.parentElement!.removeAttribute("data-active");
      gsap.set([panel, veil, wait], { clearProps: "all" });
      drift(0);
      if (flightRef.current) { flightRef.current.innerHTML = ""; flightRef.current.parentElement?.removeAttribute("data-flight"); }
      // Back onto a page left by a photo flight (bfcache): the photograph is no longer over it.
      clearPhoto();
      html.removeAttribute("data-photo");
      forceHeaderGround(null);
      if (run.current) { releaseScroll(run.current); run.current = null; }
    };

    /* ── A document that boots covered: asked for by « Le feuillet » (or a hard fallback, a broken link that became a
          404). The sheet is on screen from the first paint; it leaves once the page is ready. ── */
    const boot = () => {
      if (html.hasAttribute("data-arrive")) depthArrival(1, 0.9);
      if (html.getAttribute("data-feuillet") === "css") { lateArrival(); return; }
      if (html.getAttribute("data-curtain") !== "boot") return;
      window.clearTimeout(lateTimer); lateTimer = 0;
      if (html.getAttribute("data-intro") === "playing") { html.removeAttribute("data-curtain"); return; }
      arrive();
    };
    boot();
    void photoArrive();

    // The document's own ground (written by the header's boot script, HeaderClient) hands the night backstage back once
    // the page has loaded and painted, or as soon as the menu opens (the page recedes over night). A route keeps its own.
    const ownGround = html.getAttribute("data-lift-ground");
    let groundTimer = 0;
    const releaseGround = () => {
      window.clearTimeout(groundTimer); groundTimer = 0;
      if (!run.current && !html.hasAttribute("data-route") && html.getAttribute("data-lift-ground") === ownGround) html.removeAttribute("data-lift-ground");
    };
    const settleGround = () => { window.clearTimeout(groundTimer); groundTimer = window.setTimeout(releaseGround, 1500); };
    const onMenuGround = (e: Event) => { if ((e as CustomEvent<{ open?: boolean }>).detail?.open) releaseGround(); };
    if (ownGround) {
      if (document.readyState === "complete") settleGround(); else window.addEventListener("load", settleGround, { once: true });
      window.addEventListener("mm:menu", onMenuGround);
    }

    window.addEventListener("mousedown", onPress, true);
    window.addEventListener("click", onClick, true);
    window.addEventListener("mm:navigate", onNavigate);
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerover", onIntent, { passive: true });
    document.addEventListener("pointerout", onIntentOut, { passive: true });
    document.addEventListener("focusin", onIntent);
    document.addEventListener("touchstart", onIntent, { passive: true });
    window.addEventListener("popstate", onPop);
    window.addEventListener("pagehide", onLeave);
    window.addEventListener("pageshow", onShow);
    window.addEventListener("scroll", onRest, { passive: true });
    // The browser resolves a direct fragment before the galleries measure their pinned tracks. (A bookmarked return
    // onto the home is the reel's: lib/motion/homeReel, homeReturn.)
    const initialHash = location.hash;
    const arrival = new AbortController();
    const alignFragment = () => {
      if (arrival.signal.aborted || location.hash !== initialHash) return;
      const el = document.getElementById(initialHash.slice(1));
      if (el) scrollToTarget(el, { immediate: true, focus: false });
    };
    const stopAlignment = () => {
      arrival.abort();
      ScrollTrigger.removeEventListener("refresh", alignFragment);
    };
    if (!returning && ["#ateliers", "#carrousel", "#essentiels", "#etudes", "#offre-web", "#projet", "#contact"].includes(initialHash)) {
      for (const type of ["wheel", "touchstart", "keydown", "pointerdown", "pagehide", "hashchange"]) {
        window.addEventListener(type, stopAlignment, { passive: true, signal: arrival.signal });
      }
      ScrollTrigger.addEventListener("refresh", alignFragment);
      void document.fonts.ready.then(alignFragment);
    }

    return () => {
      sheetGen.current++;
      window.clearTimeout(groundTimer);
      window.removeEventListener("load", settleGround);
      window.removeEventListener("mm:menu", onMenuGround);
      stopAlignment();
      window.removeEventListener("mousedown", onPress, true);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("mm:navigate", onNavigate);
      window.removeEventListener("mm:ready", onReady);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerover", onIntent);
      document.removeEventListener("pointerout", onIntentOut);
      window.clearTimeout(intentTimer.id);
      document.removeEventListener("focusin", onIntent);
      document.removeEventListener("touchstart", onIntent);
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("pagehide", onLeave);
      window.removeEventListener("pageshow", onShow);
      window.removeEventListener("scroll", onRest);
      window.clearTimeout(restTimer);
      window.clearTimeout(labelTimer);
      window.clearTimeout(safetyTimer);
      if (run.current?.menu) {
        window.clearTimeout(run.current.menu.timer);
        run.current.menu.abort.abort();
        emit("mm:route-cancel", { kind: "menu" });
        releaseScroll(run.current);
        run.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  return <div className="mm-route" aria-hidden="true">
    <BootScript code={`document.documentElement.setAttribute("data-page","${page}")`}/>
    <div className="mm-feuillet" ref={feuilletRef}>
      <div className="mm-feuillet__page">
        <p className="mm-feuillet__nom t-menu"><span className="mm-feuillet__texte">{ownName}</span><i className="mm-feuillet__point" /></p>
      </div>
    </div>
    <div className="mm-route__panel" ref={panelRef} data-ground="jour" data-chrome-ground="" />
    <div className="mm-route__veil" ref={veilRef} data-ground="jour" data-chrome-ground="" />
    <div className="mm-route__dim" ref={dimRef} />
    <div className="mm-route__flight" ref={flightRef} />
    <div className="mm-route__wait" ref={waitRef}>
      <span className="mm-route__name t-ui" />
      <span className="mm-route__hair"><i /></span>
    </div>
  </div>;
}
