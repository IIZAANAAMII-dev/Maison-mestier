"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { basePath, carnetAteliers, path, studies } from "../../lib/maison";
import { studioEmail } from "../../lib/pavillon";
import { emit, gsap, lockScroll, onScroll, prefersReducedMotion, unlockScroll } from "../../lib/motion";
import { getForcedHeaderGround, getForcedHeaderTone, whenIntroDone, type HeaderGround } from "../../lib/motion/route";
import { LEGAL, destinationOf, fold, menuRooms, searchIndex, type BuiltPages, type MenuEntry, type SearchItem } from "../../lib/motion/destinations";
import { Icon, Logo, LogoSuite, Monogram } from "../graphics";
import { writeMonogram } from "../graphics/Monogram";
import { Fenetre, buildFlight } from "./fenetre";
import BootScript from "../global/BootScript";
import "./header-motion.css";

/* ════════════════════════════════════════════════════════════════════
   The header (direction §4.8) and the menu « La fenêtre » (§9.1, §4.9, §5.4 U1–U2, §5.6). Owner: chrome.
   Header: the M plus « Maison Mestier » on the left; one glass capsule « Écrire | Menu » on the right. After 40 px
   the wordmark steps back and the M gets its own capsule. Each capsule reads the surface under it (a paper field
   in the red room turns its capsule to porcelain glass with ink), so a label never washes out. On phones the
   header steps away while you read down the page and returns as soon as you scroll up.
   Menu, desktop (M01): the sheet grows out of the « Menu » capsule, the page recedes. Left: the rooms, then the
   sub-index of the room in the window (chapters, the eight ateliers, the studies, the views). Right: « la
   fenêtre », a 4:5 window built from the destination’s planes; moving through the list moves a camera through
   the house, floor by floor (fenetre.ts). « Où voulez-vous aller ? » searches the house (⌘K, Ctrl K, /).
   Choosing a room: the window opens to full bleed and becomes the cover of the route (the régisseur, kind
   « menu »); the cahier keeps the porcelain cover (V03).
   Phones (M04): an iOS sheet from the bottom, the M and « Maison Mestier » at its head, the 5:3 window on top,
   the rooms, the action in the thumb zone. Tap: the window travels to the room (.45 s), then opens into it.
   ════════════════════════════════════════════════════════════════════ */

const MOBILE = "(max-width: 767px)";
/** The two-column sheet with the 4:5 window; below it, the compact sheet with the 5:3 window on top. */
const DESK = "(min-width: 1100px) and (min-height: 620px)";
const SCROLLED_AT = 40;
/** Pointer intent on the rooms: a room takes the window when the hand rests on it (dwell, slow). */
const INTENT_MS = 120;
const SLOW = 0.32; // px per ms: faster than this, the hand is crossing on its way to the sub-index
// « essentiels » has no entry in the menu’s sub-index: while the visitor is there, no chapter is marked « vous êtes ici »
// (it used to read as « Huit ateliers », the chapter before it).
const CHAPTER_IDS = ["seuil", "ecouter", "maison", "montage", "ateliers", "essentiels", "etudes", "offre-web", "projet"];
const COVER_PAGES = new Set(["cahier", "perdu", "reperages", "kit"]);
/** Before hydration (a return or a reload restored mid-page, an anchor): the header takes its 40 px state on the first
 *  scroll event, with no tween, instead of holding the lockup over the page and morphing once the script lands. The
 *  tone effect below removes it when its own watcher starts. */
const HEAD_BOOT = `(()=>{try{var e=document.querySelector(".mm-head");if(!e)return;var f=function(){var s=scrollY>${SCROLLED_AT};` +
  `if(s===e.hasAttribute("data-scrolled"))return;e.setAttribute("data-instant","");e.toggleAttribute("data-scrolled",s);` +
  `requestAnimationFrame(function(){requestAnimationFrame(function(){e.removeAttribute("data-instant")})})};` +
  `window.__mmHeadBoot=f;addEventListener("scroll",f,{passive:true});f()}catch(_){}})()`;
/** Before the header is parsed: a Back, a Forward or a reload. The browser holds the page left until this one paints
 *  and restores its scroll, so the arrival veil of a hard load (transitions.css, html[data-arrive], set in the head)
 *  would only put frames of plain ground between the two pages: it stands down here, before the first paint. */
const RETURN_BOOT = `(()=>{try{var n=performance.getEntriesByType("navigation")[0];` +
  `if(n&&(n.type==="back_forward"||n.type==="reload"))document.documentElement.removeAttribute("data-arrive")}catch(_){}})()`;
/** Before the header is parsed: will the home's intro play (components/trace/impression-start.js, the same rules)?
 *  Then html[data-intro="attente"] hides the header and grounds the page in vergé, so no frame shows the page before
 *  the sheet (the browser may paint before the parser reaches the intro). The intro takes it over or stands it down;
 *  a safety removes it after 2.5 s. */
const INTRO_WAIT = `(()=>{try{var h=document.documentElement,l=location,q=new URLSearchParams(l.search),r=q.get("intro")==="revoir"||q.has("trait");` +
  `if(l.pathname!==${JSON.stringify(path("/"))}||h.hasAttribute("data-intro"))return;if(!r){var n=performance.getEntriesByType&&performance.getEntriesByType("navigation")[0];` +
  `if(n&&n.type==="back_forward"||l.hash||q.has("atelier"))return;try{if(sessionStorage.getItem("mestier:trait:vu"))return}catch(_){}` +
  `try{var a=Date.parse(localStorage.getItem("mestier:trait:revu")||"");if(isFinite(a)&&Date.now()-a<12096e5)return}catch(_){}}` +
  `h.setAttribute("data-intro","attente");setTimeout(function(){if(h.getAttribute("data-intro")==="attente")h.removeAttribute("data-intro")},2500)}catch(_){}})()`;

const route = (pathname: string) => {
  const p = basePath && pathname.startsWith(basePath) ? pathname.slice(basePath.length) : pathname;
  return p.replace(/\/+$/, "") || "/";
};
const groundOfAttr = (el: Element): HeaderGround | null => {
  const hour = el.hasAttribute("data-chrome-ground") ? el.getAttribute("data-ground") : el.getAttribute("data-hour");
  if (hour) {
    if (hour === "nuit") return "nuit";
    if (hour === "laque") return "laque";
    return "jour";
  }
  const legacy = el.getAttribute("data-header");
  if (legacy) return legacy === "dark" ? "nuit" : "jour";
  return null;
};
const toneOf = (g: HeaderGround) => (g === "jour" ? "dark" : "light");
const n = (v: number) => `${Math.round(v * 10) / 10}px`;
const clip = (t: number, r: number, b: number, l: number, radii: [number, number, number, number]) =>
  `inset(${n(t)} ${n(r)} ${n(b)} ${n(l)} round ${radii.map(n).join(" ")})`;
const FULL_CLIP = clip(0, 0, 0, 0, [0, 0, 0, 0]);
/** sRGB relative luminance of a computed colour, or null when transparent. */
function luminance(color: string): number | null {
  const m = /rgba?\(([^)]+)\)/.exec(color);
  if (!m) return null;
  const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
  if (p.length >= 4 && p[3] < 0.6) return null;
  const lin = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return 0.2126 * lin(p[0]) + 0.7152 * lin(p[1]) + 0.0722 * lin(p[2]);
}
const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

export default function HeaderClient({ built }: { built: BuiltPages }) {
  const pathname = usePathname();
  const here = route(pathname);
  const onHome = here === "/";
  const { ateliers: hasHub, recherches: hasEtudes = false, maison: hasMaison, projet: hasProjet } = built;
  // Primitive deps: the server sends a new object on every render; the rooms (and the engine) must not churn.
  const rooms = useMemo(() => menuRooms({ ateliers: hasHub, recherches: hasEtudes, maison: hasMaison, projet: hasProjet }, onHome),
    [hasHub, hasEtudes, hasMaison, hasProjet, onHome]);
  const roomIndex = (key: string) => rooms.findIndex(r => r.key === key);
  const currentKey = onHome ? "accueil"
    : here === "/ateliers" || here.startsWith("/ateliers/") ? "ateliers"
    : here.startsWith("/recherches") ? "etudes"
    : here.startsWith("/laboratoire") ? "laboratoire"
    : here.startsWith("/la-maison") ? "maison"
    : here.startsWith("/projet") ? "contact" : rooms.find(r => r.href === here + "/")?.key ?? null;
  const current = currentKey ? roomIndex(currentKey) : -1;
  const currentAtelier = here.startsWith("/ateliers/") ? here.split("/")[2] : null;
  const currentStudy = here.startsWith("/recherches/") ? here.split("/")[2] : null;
  const currentLegal = here.slice(1);
  const index = useMemo(() => searchIndex(rooms), [rooms]);
  // The ground of the page's first screen, known from its address (lib/motion/destinations): the header wears the right
  // ink from the first paint (the home's red stand, a study's night) instead of the porcelain default until its first
  // look after hydration (a dark M on the red hero for 1–2 s, then a flip). Once: the live look takes over (tone effect).
  const [first] = useState(() => {
    const d = destinationOf(new URL(pathname || "/", "https://maison.invalid"));
    // an unknown study (/recherches/x/) is the 404, on porcelain
    const hour = d.page === "etudes" && currentStudy ? "jour" : d.hour;
    return hour === "laque" || hour === "nuit" ? { tone: "light", glass: hour } : { tone: "dark", glass: "jour" };
  });

  const header = useRef<HTMLElement>(null);
  const brand = useRef<HTMLAnchorElement>(null);
  const capsule = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const bg = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const win = useRef<HTMLDivElement>(null);
  const cam = useRef<HTMLDivElement>(null);
  const flightHost = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const engine = useRef<Fenetre | null>(null);
  const flying = useRef<ReturnType<typeof buildFlight>>(null);

  const [open, setOpen] = useState(false);
  /** The room in the window (hover, focus, search, or where you are). */
  const [hot, setHot] = useState(-1);
  /** The sub-row lit inside it. */
  const [hotSub, setHotSub] = useState<{ i: number; k: number } | null>(null);
  const [view, setView] = useState<{ i: number; k: number }>({ i: 0, k: -1 });
  const [chapter, setChapter] = useState<string | null>(null);
  const [disclosure, setDisclosure] = useState(false);
  const [query, setQuery] = useState("");
  const [sel, setSel] = useState(0);
  const [live, setLive] = useState("");
  const [copied, setCopied] = useState(false);
  const [shortcut, setShortcut] = useState("Ctrl K");
  const phase = useRef<"closed" | "opening" | "open" | "closing" | "routing">("closed");
  const tl = useRef<gsap.core.Timeline | null>(null);
  const routing = useRef<{ stage: "cover" | "covered" | "lift"; timers: Set<number>; frames: Set<number>; cancel: () => void } | null>(null);
  /** Bounded fallback of the current opening or closing: ends it even if its timeline stalls or is interrupted. */
  const guard = useRef(0);
  const recede = useRef<{ els: { el: HTMLElement; r: DOMRect }[]; p: number; mobile: boolean }>({ els: [], p: 0, mobile: false });
  const intent = useRef<{ timer: number; x: number; y: number; t: number; v: number }>({ timer: 0, x: 0, y: 0, t: 0, v: 0 });
  const hotRef = useRef(-1);
  const viewRef = useRef(view);
  viewRef.current = view;
  const openedBy = useRef<"pointer" | "keyboard">("pointer");

  useEffect(() => { setShortcut(isMac() ? "⌘ K" : "Ctrl K"); }, []);

  /* ── Tone, glass, the 40 px capsules, the surface under each capsule, and the phone’s step-away ── */
  useEffect(() => {
    const el = header.current;
    if (!el) return;
    const html = document.documentElement;
    const w = window as Window & { __mmHeadBoot?: () => void };
    if (w.__mmHeadBoot) { window.removeEventListener("scroll", w.__mmHeadBoot); delete w.__mmHeadBoot; }
    let lastY = -1;
    let scrolled = el.hasAttribute("data-scrolled");
    let ground: HeaderGround = "jour";
    /** An event changed what can lie under the header: look at once. */
    let dirty = true;
    /** The last look found no ground (a cover, the body): look again, but not on every frame. */
    let unsure = false;
    // The last look: when, at which scroll position; and when the page last moved.
    let sampledAt = -Infinity, sampledY = -Infinity, movedAt = 0;
    let instantTimer = 0;
    let away = false;
    let travel = 0;

    const skip = (node: Element) => node.closest(".mm-head, .mm-sommaire, .mm-sommaire-veil, .mm-fen-flight, [data-chrome-skip], .mm-route");
    const sample = (): HeaderGround => {
      const y = Math.round(el.offsetHeight / 2);
      const x = Math.round(window.innerWidth / 2);
      const stack = document.elementsFromPoint(x, y);
      let page = false;
      for (const node of stack) {
        if (node === html || node === document.body) break;
        if (skip(node)) continue;
        const host = node.closest("body [data-chrome-ground], body [data-hour], body [data-header]");
        if (host) { const g = groundOfAttr(host); if (g) return g; }
        if (node.closest("body > main, body > footer")) page = true;
      }
      if (page) return "jour";
      unsure = true;
      return ground;
    };
    /** A large light surface (a paper field, a card) right under a capsule on a dark ground: that capsule turns
     *  to porcelain glass with ink, so its label never washes out. Images and small controls do not count. */
    const surface = (target: HTMLElement | null, g: HeaderGround): "light" | "dark" | null => {
      if (!target) return null;
      const r = target.getBoundingClientRect();
      if (r.width < 2) return null;
      const stack = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      for (const node of stack) {
        if (node === html || node === document.body) return null;
        if (skip(node)) continue;
        if (node.closest("[data-chrome-ground]")) return null;
        for (let n: Element | null = node; n && n !== document.body; n = n.parentElement) {
          if (n.matches("img, picture, video, canvas, svg")) return null;
          if (n.matches("[data-section], main, footer")) return null;
          const cs = getComputedStyle(n);
          const L = luminance(cs.backgroundColor);
          if (L === null) continue;
          const b = n.getBoundingClientRect();
          if (b.width * b.height < r.width * r.height * 2.5) return null;
          if (g !== "jour" && L > 0.55) return "light";
          if (g === "jour" && L < 0.08) return "dark";
          return null;
        }
        return null;
      }
      return null;
    };
    // While the page moves, a new surface must be seen by two looks in a row (≥ 160 ms): a card that only passes under
    // a capsule no longer flips its glass and ink there and back (the M went ivory on light glass for a few frames).
    const seen = new WeakMap<HTMLElement, string>();
    const paint = (node: HTMLElement | null, s: "light" | "dark" | null, confirm = false) => {
      if (!node) return;
      const v = s === "light" ? "jour" : s === "dark" ? "nuit" : "";
      if ((node.dataset.surface ?? "") === v) { seen.delete(node); return; }
      if (confirm && seen.get(node) !== v) { seen.set(node, v); return; }
      seen.delete(node);
      if (v) node.dataset.surface = v; else delete node.dataset.surface;
    };
    // The surfaces under the two capsules are a second, slower look (≤ 1 hit test each per 160 ms while the page
    // moves, at once otherwise): sampling them on every scroll frame cost three elementsFromPoint per frame.
    let surfacedAt = 0;
    const apply = (instant: boolean, moving = false) => {
      let g: HeaderGround;
      let tone: "light" | "dark";
      if (el.hasAttribute("data-menu")) { g = "nuit"; tone = "light"; }
      else {
        const forcedGround = getForcedHeaderGround();
        if (forcedGround) { g = forcedGround; tone = toneOf(g); }
        else {
          if (!html.hasAttribute("data-vt")) ground = sample();
          const forced = getForcedHeaderTone();
          tone = forced ?? toneOf(ground);
          g = tone === "dark" ? "jour" : ground === "jour" ? "nuit" : ground;
        }
      }
      const free = !el.hasAttribute("data-menu") && !html.hasAttribute("data-route") && !html.hasAttribute("data-vt");
      const at = performance.now();
      if (!moving || !free || at - surfacedAt > 160) {
        surfacedAt = at;
        paint(capsule.current, free ? surface(capsule.current, g) : null, moving && free);
        paint(brand.current, free && scrolled ? surface(brand.current, g) : null, moving && free && scrolled);
      }
      if (el.dataset.glass === g && el.dataset.tone === tone) return;
      if (instant) {
        el.setAttribute("data-instant", "");
        window.clearTimeout(instantTimer);
        instantTimer = window.setTimeout(() => el.removeAttribute("data-instant"), 60);
      }
      el.dataset.glass = g;
      el.dataset.tone = tone;
    };
    const phone = window.matchMedia(MOBILE);
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    /** Desktop: the pointer in the top band calls the header back (the capsules are never out of reach). */
    let nearTop = false;
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const near = e.clientY < 96;
      if (near === nearTop) return;
      nearTop = near;
      if (near && away) { away = false; travel = 0; el.removeAttribute("data-away"); }
    };
    /** Desktop: the stand film (#seuil, its sticky stage) keeps the header with it from the first frame to the dock. */
    const filmHolds = () => {
      const film = document.getElementById("seuil");
      if (!film) return false;
      const r = film.getBoundingClientRect();
      return r.top <= 1 && r.bottom > window.innerHeight + 1;
    };
    /* Phones, inside pages: the opening of the page (kicker + H1) belongs to the page, not to the header.
       · Dock: up to its own height plus the 16 px gap, the header is docked to the document (position: absolute).
         It leaves and comes back with the native scroll, on the compositor, without a frame of lag on iOS.
         At y = height + 16, docked and stepped-away print the same box, so the switch is invisible.
       · Yield: from there until the H1 has left the screen (plus one header), the header stays out, also on the
         way up; it slides out when you come back up to the H1 and docks again above it at the top.
       Past the H1 the phone header steps away and returns as before. The keyboard (focus-visible inside the
       header), the menu, a route and a scroll lock always bring it back in full. The home keeps its own header. */
    let docked = false;
    let yielding = false;
    let replace = false;
    let dockTimer = 0;
    const keyed = () => {
      const a = document.activeElement;
      return !!a && a !== document.body && el.contains(a) && a.matches(":focus-visible");
    };
    // Where the page’s opening ends (document y): read at most every 400 ms, not on every scroll frame.
    let openAt = -Infinity, openY = 0;
    const opening = () => {
      const t = performance.now();
      if (t - openAt < 400) return openY;
      openAt = t;
      const h = document.querySelector<HTMLElement>("body > main h1");
      const r = h?.getBoundingClientRect();
      openY = !r || !r.height ? 0 : Math.min(r.bottom + window.scrollY, window.innerHeight * 0.9);
      return openY;
    };
    const setDock = (on: boolean) => {
      if (on === docked) return;
      docked = on;
      // the box is the same on both sides of the switch: no transform tween across it
      el.setAttribute("data-instant", "");
      window.clearTimeout(dockTimer);
      dockTimer = window.setTimeout(() => el.removeAttribute("data-instant"), 80);
      el.toggleAttribute("data-dock", on);
    };
    // The page's position comes from the shared scroller (lib/motion/scroll): it reads window.scrollY once per frame,
    // in its own ticker callback, and hands it to its listeners, this header first, on the layout that read has just
    // brought up to date. Read at the head of the frame instead (this tick runs first), scrollY forced a style and
    // layout pass of its own whenever a scroll listener had written before the ticker: 551 passes, 821 ms, over a
    // slow read of /la-maison/ on a phone at CPU ×4 (6 Dec.).
    let y = window.scrollY;
    /** When the scroller last handed a position over, and when the page last scrolled (native event). */
    let handedAt = -Infinity, scrolledAt = -Infinity;
    const tick = () => {
      // The menu covers the page (its scroll locked): the header is called back whole and wears the menu's look, and
      // nothing here reads the layout. scrollY forced the new sheet's whole layout at the head of a frame, before the
      // opening's tweens wrote theirs (16 ms on a desktop, 6 Dec.); the closing hands the look back (header-refresh).
      if (el.hasAttribute("data-menu")) {
        if (away) { away = false; el.removeAttribute("data-away"); }
        if (yielding) { yielding = false; el.removeAttribute("data-yield"); }
        if (dirty) { dirty = false; unsure = false; sampledAt = performance.now(); apply(false); }
        return;
      }
      const now = performance.now();
      // The page moves: the scroller hands this frame's position over later in the frame (onScrolled), where the
      // scroll logic and the look run. Here, only what an event asks for, at rest the look's own cadence.
      if (now - handedAt < 40 && !replace && !dirty) return;
      // a scroll the scroller has not handed over (it does on every frame it runs): read here
      if (scrolledAt > handedAt && now - handedAt > 100) { y = window.scrollY; handedAt = now; }
      run(now);
    };
    /** The scroll logic, then the look at its own cadence, at the last position handed over. */
    const run = (now: number) => {
      const moved = y !== lastY;
      if (moved || replace) {
        const dy = lastY < 0 ? 0 : y - lastY;
        lastY = y;
        replace = false;
        if (moved) movedAt = now;
        // « Le feuillet »: once the sheet is under the header line, the header wears the top of the next page (the
        // lockup); the document that lands under the sheet starts there, so the logo no longer jumps from its
        // capsule to the lockup at the swap.
        const onSheet = html.getAttribute("data-route") === "feuillet" && getForcedHeaderGround() === "jour";
        const next = !onSheet && (scrolled ? y > SCROLLED_AT - 8 : y > SCROLLED_AT);
        if (next !== scrolled) { scrolled = next; el.toggleAttribute("data-scrolled", scrolled); }
        // Every device: the header steps aside while you read down (after the first screen on desktop) and comes
        // back on the way up, near the top, at the pointer’s call, on focus, and while a forced-tone scene holds it.
        const small = phone.matches;
        const first = small ? 120 : window.innerHeight * 0.9;
        const key = keyed();
        const called = key || el.hasAttribute("data-menu") || html.hasAttribute("data-route") || html.hasAttribute("data-scroll-locked");
        const inside = small && route(location.pathname) !== "/";
        const H = inside ? el.offsetHeight : 0;
        // the docked box is the natural one: only the keyboard undocks it (a focused control must be fully on screen)
        const dockNow = inside && !key && y < H + 16;
        const yieldNow = inside && !dockNow && !called && y < Math.max(opening() + H, first);
        setDock(dockNow);
        if (yieldNow !== yielding) { yielding = yieldNow; el.toggleAttribute("data-yield", yieldNow); }
        const hold = y < first || called || el.contains(document.activeElement)
          || (!small && (nearTop && fine.matches || filmHolds()));
        if (dockNow) travel = 0;
        else if (dy) travel = Math.sign(dy) === Math.sign(travel) ? travel + dy : dy;
        // docked: in place; yielding: out (and still out when the H1 is passed on the way down)
        const nextAway = dockNow ? false : yieldNow ? true
          : hold ? false : travel > (small ? 16 : 24) ? true : travel < (small ? -8 : -6) ? false : away;
        if (nextAway !== away) { away = nextAway; el.toggleAttribute("data-away", away); }
      }
      // The ground under the header (one elementsFromPoint, the capsules’ surfaces slower still), only when it can
      // have changed: at once after an event (route, curtain, menu, a ground flipping), every 24 px or 100 ms while
      // the page moves, once it has rested 120 ms (the exact tone at every section edge; a wheel notch or a key
      // leaves still frames between its steps, which are not a rest), and every 500 ms when idle.
      // On every frame it cost ≈ 390 ms of hit tests over a read of the home (main’s profile, 82 wheel notches).
      const since = now - sampledAt;
      const still = now - movedAt >= 120;
      if (dirty || (unsure && since >= 100) || (!still
        ? (Math.abs(y - sampledY) >= 24 && since >= 32) || since >= 100
        : sampledAt <= movedAt || since > 500)) {
        dirty = false; unsure = false; sampledAt = now; sampledY = y;
        apply(false, !still);
      }
    };
    const onForce = () => { replace = true; apply(true); };
    const onAny = () => { dirty = true; replace = true; };
    /** A scroll frame: the scroller's position (read once for every listener), then the scroll logic and the look. */
    const onScrolled = (s: { y: number }) => {
      y = s.y;
      handedAt = performance.now();
      // under the menu the position is kept (a chapter reached from the menu), the logic waits for its closing
      if (el.hasAttribute("data-menu")) return;
      replace = true;
      run(handedAt);
    };
    const onNative = () => { scrolledAt = performance.now(); };
    // A ground that flips by itself (html[data-hour] at mid-screen, a scene’s data-ground under the header): look at
    // once. A scene rewrites its attribute on every frame: only a real change counts.
    const flips = new MutationObserver(records => {
      if (records.some(r => r.oldValue !== (r.target as Element).getAttribute(r.attributeName ?? ""))) dirty = true;
    });
    flips.observe(html, { attributes: true, attributeFilter: ["data-hour"], attributeOldValue: true });
    flips.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["data-ground", "data-hour"], attributeOldValue: true });
    const onFocus = () => { replace = true; if (away) { away = false; el.removeAttribute("data-away"); } };
    const onBlur = () => { replace = true; };
    // A route, the menu or a dialog: the header is there for the whole cover (it is persistent across pages).
    const onRoute = () => { travel = 0; openAt = -Infinity; dirty = true; onFocus(); };
    // First in the frame: what events ask for, and the look at rest, on the layout the last frame left, before the
    // scenes write theirs (after them, each hit test forced a style and layout pass of its own). While the page
    // moves, onScrolled (the scroller's first listener: this effect subscribes before the page's).
    gsap.ticker.add(tick, false, true);
    const off = onScroll(onScrolled);
    window.addEventListener("scroll", onNative, { passive: true });
    window.addEventListener("mm:header-tone", onForce);
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("mm:route-start", onRoute);
    el.addEventListener("focusin", onFocus);
    el.addEventListener("focusout", onBlur);
    const events = ["mm:header-refresh", "resize", "mm:curtain-lift", "mm:curtain-done", "mm:depth-refresh", "mm:intro-done", "mm:cut"];
    events.forEach(e => window.addEventListener(e, onAny));
    apply(true);
    return () => {
      gsap.ticker.remove(tick);
      off();
      window.removeEventListener("scroll", onNative);
      flips.disconnect();
      window.removeEventListener("mm:header-tone", onForce);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("mm:route-start", onRoute);
      el.removeEventListener("focusin", onFocus);
      el.removeEventListener("focusout", onBlur);
      events.forEach(e => window.removeEventListener(e, onAny));
      window.clearTimeout(instantTimer);
      window.clearTimeout(dockTimer);
      el.removeAttribute("data-dock");
      el.removeAttribute("data-yield");
    };
  }, []);

  /* ── The glass answers the hand (§9.9): a soft highlight follows the pointer inside each capsule (eased 120 ms,
        transform only), dims when pressed; on touch it blooms where the finger lands and fades in .3 s. The M signs
        every arrival: after a page route lands, it rewrites its pen stroke once (not on the home). ── */
  useEffect(() => {
    const hosts = [brand.current, capsule.current].filter(Boolean) as HTMLElement[];
    if (!hosts.length) return;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const offs: (() => void)[] = [];
    for (const host of hosts) {
      const glint = host.querySelector<HTMLElement>(":scope > .mm-glint");
      const dot = glint?.firstElementChild as HTMLElement | null;
      if (!glint || !dot) continue;
      const qx = gsap.quickTo(dot, "x", { duration: 0.12, ease: "power2.out" });
      const qy = gsap.quickTo(dot, "y", { duration: 0.12, ease: "power2.out" });
      let fade = 0;
      const place = (e: PointerEvent, jump: boolean) => {
        const r = host.getBoundingClientRect();
        const x = e.clientX - r.left, y = e.clientY - r.top;
        if (jump) { gsap.set(dot, { x, y }); qx(x); qy(y); } else { qx(x); qy(y); }
      };
      const enter = (e: PointerEvent) => {
        if (!motion.matches) return;
        window.clearTimeout(fade);
        place(e, !glint.hasAttribute("data-on"));
        glint.setAttribute("data-on", "");
        if (e.pointerType !== "mouse") fade = window.setTimeout(() => glint.removeAttribute("data-on"), 300);
      };
      const move = (e: PointerEvent) => { if (e.pointerType === "mouse" && glint.hasAttribute("data-on")) place(e, false); };
      const leave = (e: PointerEvent) => { if (e.pointerType === "mouse") { glint.removeAttribute("data-on"); glint.removeAttribute("data-press"); } };
      const down = (e: PointerEvent) => { enter(e); glint.setAttribute("data-press", ""); };
      const up = () => glint.removeAttribute("data-press");
      host.addEventListener("pointerenter", enter);
      host.addEventListener("pointermove", move);
      host.addEventListener("pointerleave", leave);
      host.addEventListener("pointerdown", down);
      window.addEventListener("pointerup", up);
      offs.push(() => {
        window.clearTimeout(fade);
        host.removeEventListener("pointerenter", enter);
        host.removeEventListener("pointermove", move);
        host.removeEventListener("pointerleave", leave);
        host.removeEventListener("pointerdown", down);
        window.removeEventListener("pointerup", up);
      });
    }
    // One write of the M (graphics: the ink runs out along the stroke and comes back), never restarted by a hover.
    const sign = (home = false) => {
      if (!motion.matches || (!home && route(location.pathname) === "/")) return;
      writeMonogram(brand.current);
    };
    const onDone = (e: Event) => {
      const kind = (e as CustomEvent<{ kind?: string }>).detail?.kind;
      if (kind && kind !== "veil") window.setTimeout(() => sign(), 120);
    };
    window.addEventListener("mm:curtain-done", onDone);
    // A return visit within 14 days skips the intro (impression-start.js sets html[data-intro-return]): the M
    // signs instead, once, as the hero settles (§9.4 « Return visits »).
    let returnTimer = 0;
    if (document.documentElement.hasAttribute("data-intro-return") && route(location.pathname) === "/")
      returnTimer = window.setTimeout(() => sign(true), 700);
    return () => {
      offs.forEach(f => f()); window.removeEventListener("mm:curtain-done", onDone);
      window.clearTimeout(returnTimer);
    };
  }, []);

  /* ── Where you are on the home: the chapter under the eye (or the one seuil announces) ── */
  useEffect(() => {
    const on = (e: Event) => { const id = (e as CustomEvent<{ id?: string }>).detail?.id; if (id && CHAPTER_IDS.includes(id)) setChapter(id); };
    window.addEventListener("mm:chapter", on);
    return () => window.removeEventListener("mm:chapter", on);
  }, []);
  const chapterNow = () => {
    if (!onHome) return null;
    const line = window.innerHeight * 0.45;
    let found: string | null = null;
    for (const id of CHAPTER_IDS) {
      const node = document.getElementById(id);
      if (!node) continue;
      if (node.getBoundingClientRect().top <= line) found = id;
    }
    return found ?? "seuil";
  };

  /* ── Where the menu opens: the room you are in, and inside it the chapter, atelier or study ── */
  const openingView = (chap: string | null): { i: number; k: number } => {
    if (current < 0) return { i: Math.max(0, roomIndex("ateliers")), k: -1 };
    const room = rooms[current];
    if (room.key === "accueil" && chap) return { i: current, k: room.subs.findIndex(s => s.chapter === chap) };
    if (room.key === "ateliers" && currentAtelier) return { i: current, k: room.subs.findIndex(s => s.slug === currentAtelier) };
    if (room.key === "etudes" && currentStudy) return { i: current, k: room.subs.findIndex(s => s.slug === currentStudy) };
    return { i: current, k: -1 };
  };

  /* ── The window engine: built on the first intent (capsule hover, focus, ⌘K), never at load ── */
  const ensureEngine = useCallback(() => {
    if (engine.current || !win.current || !cam.current) return engine.current;
    engine.current = new Fenetre(win.current, cam.current, rooms.map(r => ({ comp: r.comp, subs: r.subs.map(s => s.comp) })), {
      reduced: prefersReducedMotion,
    });
    return engine.current;
  }, [rooms]);
  useEffect(() => () => { engine.current?.destroy(); engine.current = null; }, [rooms]);

  /* ── The page behind recedes as one rounded card (main, footer, flight layer) ── */
  const pageEls = () => Array.from(document.querySelectorAll<HTMLElement>("body > main, body > footer, body > .mm-flight, body > [data-recede-with-menu]"));
  const measureRecede = (mobile: boolean) => {
    recede.current = { els: pageEls().map(el => ({ el, r: el.getBoundingClientRect() })), p: recede.current.p, mobile };
  };
  const paintRecede = useCallback((p: number) => {
    const st = recede.current;
    st.p = p;
    const vw = window.innerWidth, vh = window.innerHeight;
    const scale = 1 + ((st.mobile ? 0.94 : 0.965) - 1) * p;
    const lift = st.mobile ? 8 * p : 0;
    const R = (st.mobile ? 32 : 28) * p / scale;
    for (const { el, r } of st.els) {
      if (p <= 0) { el.style.removeProperty("transform"); el.style.removeProperty("clip-path"); el.style.removeProperty("transform-origin"); el.style.removeProperty("will-change"); continue; }
      const t = Math.max(0, -r.top), b = Math.max(0, r.bottom - vh), l = Math.max(0, -r.left), rr = Math.max(0, r.right - vw);
      const top = r.top <= 0.5 ? R : 0, bottom = r.bottom >= vh - 0.5 ? R : 0;
      el.style.transformOrigin = `${(vw / 2 - r.left).toFixed(1)}px ${(vh / 2 - r.top).toFixed(1)}px`;
      el.style.transform = `translate3d(0, ${lift.toFixed(2)}px, 0) scale(${scale.toFixed(5)})`;
      el.style.clipPath = `inset(${t.toFixed(1)}px ${rr.toFixed(1)}px ${b.toFixed(1)}px ${l.toFixed(1)}px round ${top.toFixed(1)}px ${top.toFixed(1)}px ${bottom.toFixed(1)}px ${bottom.toFixed(1)}px)`;
      el.style.willChange = "transform";
    }
    if (veil.current) veil.current.style.opacity = (0.45 * p).toFixed(3);
  }, []);

  const setInert = (on: boolean) => {
    document.querySelectorAll<HTMLElement>("body > :is(main, footer, header, .skip), body > [data-inert-with-menu]").forEach(node => {
      if (on) node.setAttribute("inert", ""); else node.removeAttribute("inert");
    });
  };

  /* ── Geometry (the opening hands in the rects it has read already: no second read of a layout it has dirtied) ── */
  const capsuleClip = (at?: DOMRect | null) => {
    const c = at ?? (window.matchMedia(MOBILE).matches ? toggle.current : capsule.current)?.getBoundingClientRect();
    if (!c) return FULL_CLIP;
    const vw = window.innerWidth, vh = window.innerHeight, r = c.height / 2;
    return clip(c.top, vw - c.right, vh - c.bottom, c.left, [r, r, r, r]);
  };
  const restClip = (at?: DOMRect | null) => {
    const p = at ?? panel.current?.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    if (!p) return FULL_CLIP;
    const mobile = window.matchMedia(MOBILE).matches;
    const r = mobile ? 32 : 34;
    return mobile ? clip(p.top, 0, 0, 0, [r, r, 0, 0]) : clip(p.top, vw - p.right, vh - p.bottom, p.left, [r, r, r, r]);
  };
  const contentTime = (ease: string, share: number, cr?: DOMRect | null, pr?: DOMRect | null) => {
    const c = cr ?? (capsule.current ?? toggle.current)?.getBoundingClientRect();
    const p = pr ?? panel.current?.getBoundingClientRect();
    if (!c || !p) return 0.22;
    const f = gsap.parseEase(ease) as (t: number) => number;
    for (let i = 0; i <= 100; i++) {
      const t = i / 100, e = f(t);
      const w = c.width + (p.width - c.width) * e, h = c.height + (p.height - c.height) * e;
      if ((w * h) / (p.width * p.height) >= share) return t;
    }
    return 1;
  };
  /** The window’s size on desktop (4:5): the body’s height less the caption, within 44 % of the sheet’s width. */
  const deskWindow = (body: HTMLElement | null, cap: HTMLElement | null, p: HTMLElement) => {
    const bh = (body?.clientHeight ?? 600) - (cap?.offsetHeight ?? 18) - 14;
    let H = Math.max(300, Math.min(bh, 760));
    let W = Math.round(H * 0.8);
    const max = p.clientWidth * 0.44;
    if (W > max) { W = Math.round(max); H = Math.round(W * 1.25); }
    return { W, H: Math.round(H) };
  };
  /** What the desktop window was last given (--ww, --wh, --subs-top; top −1: not measured yet); null on the compact
   *  sheet, where CSS sizes it. */
  const sized = useRef<{ W: number; H: number; top: number } | null>(null);
  /** The window’s size: the body’s height on desktop (4:5), the sheet’s width on the compact sheet (5:3); and the
   *  panel’s rect. One layout of the sheet when the window keeps the size it was given (the last opening, the
   *  warm-up’s probe); the sub-index’s foot needs a second one only when that size changes. */
  const measureWindow = (): { W: number; H: number; panel: DOMRect } | null => {
    const r = root.current, p = panel.current;
    if (!r || !p) return null;
    const desk = window.matchMedia(DESK).matches;
    const layout = desk ? "desk" : "compact";
    if (r.dataset.layout !== layout) r.dataset.layout = layout;
    if (!desk) {
      if (sized.current) {
        sized.current = null;
        r.style.removeProperty("--ww");
        r.style.removeProperty("--wh");
        r.style.removeProperty("--subs-top");
      }
      const w = win.current?.getBoundingClientRect();
      const out = { W: w?.width ?? 0, H: w?.height ?? 0, panel: p.getBoundingClientRect() };
      engine.current?.size(out.W, out.H);
      return out;
    }
    const { W, H } = deskWindow(p.querySelector<HTMLElement>(".mm-fen__body"), p.querySelector<HTMLElement>(".mm-fen__cap"), p);
    const panelRect = p.getBoundingClientRect();
    const had = sized.current;
    if (!had || had.W !== W || had.H !== H) {
      r.style.setProperty("--ww", W + "px");
      r.style.setProperty("--wh", H + "px");
    }
    // The sub-index ends where the window ends: rooms at the top of the column, their contents at its foot.
    const roomsH = p.querySelector<HTMLElement>(".mm-rooms")?.offsetHeight ?? 0;
    const tallest = Math.max(0, ...q(".mm-room > .mm-sub").map(el => el.offsetHeight));
    const top = Math.round(Math.max(roomsH + 28, H - tallest));
    if (!had || had.top !== top) r.style.setProperty("--subs-top", top + "px");
    sized.current = { W, H, top };
    engine.current?.size(W, H);
    return { W, H, panel: panelRect };
  };
  /** Before the sheet has ever been laid out (the first opening of a session), the window’s size as the opening will
   *  find it: the sheet’s frame alone, under the same rules and media queries (the same classes), with the caption
   *  and the foot it holds now, laid out once out of sight and removed in the same task (≈ 30 elements, never
   *  painted; the sheet itself stays display: none). */
  const probeWindow = (): { W: number; H: number } | null => {
    const r = root.current, p = panel.current;
    if (!r || !p || !r.hidden) return null;
    const make = (tag: string, cls: string, ...kids: Node[]) => { const n = document.createElement(tag); n.className = cls; n.append(...kids); return n; };
    const cap = p.querySelector<HTMLElement>(".mm-fen__cap")?.cloneNode(true) as HTMLElement | undefined;
    const foot = p.querySelector<HTMLElement>(".mm-sommaire__foot")?.cloneNode(true) as HTMLElement | undefined;
    const w = make("div", "mm-win");
    const body = make("div", "mm-fen__body", make("div", "mm-fen__nav"), make("div", "mm-fen__fig", w, ...(cap ? [cap] : [])));
    const pn = make("div", "mm-sommaire__panel", make("div", "mm-sommaire__head"), make("div", "mm-sommaire__scroll", body), ...(foot ? [foot] : []));
    const host = make("div", "mm-sommaire", make("div", "mm-sommaire__sheet", pn));
    host.setAttribute("aria-hidden", "true");
    host.setAttribute("inert", "");
    host.style.visibility = "hidden";
    host.style.contain = "strict";
    document.body.appendChild(host);
    let out: { W: number; H: number } | null = null;
    if (window.matchMedia(DESK).matches) out = deskWindow(body, cap ?? null, pn);
    else { const b = w.getBoundingClientRect(); if (b.width >= 2 && b.height >= 2) out = { W: b.width, H: b.height }; }
    host.remove();
    return out;
  };

  const q = (s: string) => Array.from(root.current?.querySelectorAll<HTMLElement>(s) ?? []);
  /** Everything in the sheet that is not a room line or the window: head, sub-index, caption, foot. */
  const contentEls = () => [...q("[data-sheet-in]"), ...q(".mm-room > .mm-sub"), ...q(".mm-room__disclose"), ...q(".mm-results")];

  /* ── The first opening of a session shows its relevé at once, as a reopening does (no flat paper): at a calm moment
        after the load, the view it would open on is built hidden at the window’s size, its pictures fetched and
        decoded, its relevé read in the worker (FenetrePoints, within its memory budget; reduced motion: the pictures
        alone). Desktop: at idle, a few seconds after the intro; touch: once the first scroll has stopped (or after a
        while without one). Again at the next calm moment when that view changes (the home’s chapter, a resize).
        Never with Save-Data, never while a route, a curtain or a dialog is on screen. ── */
  const warmed = useRef("");
  const warmNow = useRef<() => void>(() => undefined);
  warmNow.current = () => {
    const html = document.documentElement;
    if (phase.current !== "closed" || document.hidden || ["data-route", "data-curtain", "data-vt", "data-modal"].some(a => html.hasAttribute(a))) return;
    const start = openingView(chapterNow() ?? chapter);
    const at = `${start.i}|${start.k}|${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio}`;
    if (at === warmed.current) return;
    const size = probeWindow();
    if (!size) return;
    warmed.current = at;
    const r = root.current;
    // Desktop: the first opening then finds the window at its size (one layout of the sheet in measureWindow).
    if (r && window.matchMedia(DESK).matches && (sized.current?.W !== size.W || sized.current?.H !== size.H)) {
      r.style.setProperty("--ww", size.W + "px");
      r.style.setProperty("--wh", size.H + "px");
      sized.current = { W: size.W, H: size.H, top: -1 };
    }
    ensureEngine()?.warm(start.i, start.k, size.W, size.H);
  };
  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    const touch = !window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let alive = true, ready = false, timer = 0, stop = 0, idle = 0;
    const stand = () => {
      window.clearTimeout(timer); timer = 0;
      if (idle) { w.cancelIdleCallback?.(idle); idle = 0; }
    };
    const calm = (delay: number) => {
      stand();
      timer = window.setTimeout(() => {
        timer = 0;
        const go = () => { idle = 0; if (alive) warmNow.current(); };
        if (w.requestIdleCallback) idle = w.requestIdleCallback(go, { timeout: 3000 });
        else go();
      }, delay);
    };
    void whenIntroDone().then(() => { if (!alive) return; ready = true; calm(touch ? 8000 : 2500); });
    // A scroll that stops: the home's chapter (the view the menu opens on) may have changed. Touch: the first stop
    // is the calm moment itself.
    const onScrolled = () => {
      if (!ready) return;
      stand();
      window.clearTimeout(stop);
      stop = window.setTimeout(() => calm(touch ? 0 : 300), touch ? 250 : 700);
    };
    const onResized = () => { if (ready) calm(900); };
    window.addEventListener("scroll", onScrolled, { passive: true });
    window.addEventListener("resize", onResized);
    return () => {
      alive = false;
      stand();
      window.clearTimeout(stop);
      window.removeEventListener("scroll", onScrolled);
      window.removeEventListener("resize", onResized);
    };
  }, []);

  /* ── Close, and the end of every closing path ─────────────────────── */
  const finish = useCallback((focus: HTMLElement | null | false) => {
    const html = document.documentElement;
    routing.current?.cancel();
    routing.current = null;
    window.clearTimeout(intent.current.timer);
    window.clearTimeout(guard.current);
    guard.current = 0;
    tl.current?.kill();
    tl.current = null;
    const r = root.current;
    if (r) {
      gsap.set([sheet.current, bg.current, shade.current, win.current, ...contentEls(), ...q(".mm-sommaire__line"), ...q(".mm-sommaire__dot"), ...q(".mm-sommaire__grab")], { clearProps: "all" });
      r.hidden = true;
      r.removeAttribute("data-state");
      r.removeAttribute("data-covering");
    }
    if (flightHost.current) { gsap.set(flightHost.current, { clearProps: "all" }); flightHost.current.innerHTML = ""; flightHost.current.hidden = true; }
    flying.current = null;
    engine.current?.stop();
    engine.current?.leave();
    paintRecede(0);
    if (veil.current) { veil.current.hidden = true; veil.current.style.removeProperty("opacity"); }
    setInert(false);
    if (phase.current !== "closed") { phase.current = "closed"; unlockScroll(); }
    html.removeAttribute("data-menu-open");
    header.current?.removeAttribute("data-menu");
    setOpen(false);
    setHot(-1); hotRef.current = -1;
    setHotSub(null);
    setQuery("");
    setLive("");
    emit("mm:menu", { open: false });
    window.dispatchEvent(new Event("mm:header-refresh"));
    if (focus !== false) (focus ?? toggle.current)?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paintRecede]);

  const closeMenu = useCallback((focus: HTMLElement | null | false = null) => {
    if (phase.current !== "open" && phase.current !== "opening") return;
    phase.current = "closing";
    window.clearTimeout(guard.current);
    tl.current?.kill();
    root.current?.setAttribute("data-state", "closing");
    const mobile = window.matchMedia(MOBILE).matches;
    const state = { p: recede.current.p };
    const t = gsap.timeline({ onComplete: () => finish(focus) });
    tl.current = t;
    // Secours borné (durée la plus longue 0,71 s + marge) : même `finish`, idempotent, seulement si cette
    // fermeture est toujours la courante ; annulé par finish (réouverture, route) et au démontage.
    guard.current = window.setTimeout(() => {
      guard.current = 0;
      if (phase.current === "closing" && tl.current === t) finish(focus);
    }, 1100);
    if (prefersReducedMotion()) {
      t.to(sheet.current, { autoAlpha: 0, duration: 0.2, ease: "mm-ui" }, 0)
        .to(veil.current, { opacity: 0, duration: 0.2, ease: "mm-ui" }, 0);
      return;
    }
    const release = () => {
      header.current?.removeAttribute("data-menu");
      toggle.current?.setAttribute("aria-expanded", "false"); // the capsule comes back reading « Menu = », never « Menu × »
      window.dispatchEvent(new Event("mm:header-refresh"));
    };
    if (mobile) {
      release();
      const p = panel.current?.getBoundingClientRect();
      const travel = p ? window.innerHeight - p.top + 48 : window.innerHeight;
      t.to(sheet.current, { y: travel, duration: 0.5, ease: "mm-in" }, 0)
        .to(state, { p: 0, duration: 0.5, ease: "power2.inOut", onUpdate: () => paintRecede(state.p) }, 0);
      return;
    }
    // Contents leave first (.18 s), then the sheet folds back into the capsule (.55 s) while the page returns;
    // over its last quarter the sheet’s paper hands over to the capsule’s own glass (no pale pill on landing).
    // Opacity only: autoAlpha would write visibility on every hidden sub-index and print them over each other.
    t.to([...contentEls(), win.current], { opacity: 0, duration: 0.18, ease: "mm-in" }, 0)
      .to(shade.current, { opacity: 0, duration: 0.18, ease: "mm-in" }, 0)
      .fromTo(bg.current, { clipPath: restClip() }, { clipPath: capsuleClip(), duration: 0.55, ease: "mm-in-out", immediateRender: false }, 0.16)
      .to(bg.current, { opacity: 0, duration: 0.24, ease: "mm-ui" }, 0.16 + 0.55 - 0.24)
      .to(state, { p: 0, duration: 0.55, ease: "power2.inOut", onUpdate: () => paintRecede(state.p) }, 0.16)
      .add(release, 0.16 + 0.55 - 0.3);
  }, [finish, paintRecede]);

  /* ── Open ─────────────────────────────────────────────────────────── */
  const openMenu = (via: "pointer" | "keyboard" = "pointer", focusSearch = false) => {
    const r = root.current;
    const html = document.documentElement;
    if (!r || phase.current !== "closed" || html.hasAttribute("data-curtain") || html.hasAttribute("data-vt")) return;
    phase.current = "opening";
    openedBy.current = via;
    warmed.current = ""; // the next calm moment after this opening looks again
    // The motion mode is frozen for this opening: the timeline, its completion and the fallback all follow it.
    const reduced = prefersReducedMotion();
    const mobile = window.matchMedia(MOBILE).matches;
    const desk = window.matchMedia(DESK).matches;
    // Every read of the page first, while its layout is still the last frame's (no write has dirtied it): the chapter,
    // the page's rects for the recede (the locked scroll keeps its gutter: they do not move), the capsule the sheet
    // grows from. Then the writes, then one read of the sheet (measureWindow), whose rects the opening reuses.
    const chap = chapterNow() ?? chapter;
    const start = openingView(chap);
    measureRecede(mobile);
    const capRect = (mobile ? toggle.current : capsule.current)?.getBoundingClientRect() ?? null;
    setChapter(chap);
    setView(start);
    setHot(start.i); hotRef.current = start.i;
    setHotSub(null);
    setQuery("");
    setSel(0);
    setOpen(true);
    lockScroll();
    r.hidden = false;
    r.setAttribute("data-state", "opening");
    if (veil.current) veil.current.hidden = false;
    html.setAttribute("data-menu-open", "");
    header.current?.setAttribute("data-menu", "");
    setInert(true);
    setDisclosure(false);
    const geo = measureWindow();
    const panelRect = geo?.panel ?? null;
    // Desktop: the window waits (opacity 0) until the sheet holds 70 % of its area; its depth arrival starts then, so
    // that it is seen whole (it used to run its first .3 s unseen).
    const at = mobile || reduced ? 0 : contentTime("mm-out", 0.7, capRect, panelRect) * 0.8;
    const fen = ensureEngine();
    fen?.open(start.i, start.k, { W: geo?.W, H: geo?.H, delay: at + 0.04 });
    fen?.preload(start.i);
    if (mobile && panelRect) r.style.setProperty("--sheet-top", panelRect.top.toFixed(1) + "px");
    emit("mm:menu", { open: true });
    window.dispatchEvent(new Event("mm:header-refresh"));
    if (focusSearch && desk) search.current?.focus({ preventScroll: true });
    else closeBtn.current?.focus({ preventScroll: true });

    window.clearTimeout(guard.current);
    // The only finalisation: bound to this opening (phase + timeline identity), it stops the timeline, paints the final
    // visual state (lines, contents, window, sheet, background, veil, mobile travel), THEN publishes `open`, once.
    const done = () => {
      if (phase.current !== "opening" || tl.current !== t) return;
      window.clearTimeout(guard.current);
      guard.current = 0;
      t.kill();
      gsap.set(q(".mm-sommaire__line"), { yPercent: 0 });
      gsap.set(contentEls(), { opacity: 1, y: 0 });
      gsap.set(win.current, { opacity: 1, clearProps: "clipPath" });
      if (reduced) {
        gsap.set(sheet.current, { opacity: 1 });
        gsap.set(veil.current, { opacity: 0.45 });
      } else if (mobile) {
        gsap.set(sheet.current, { y: 0, opacity: 1 });
        paintRecede(1);
      } else {
        gsap.set(bg.current, { clipPath: restClip(), opacity: 1 });
        gsap.set(shade.current, { opacity: 1 });
        paintRecede(1);
      }
      phase.current = "open";
      r.setAttribute("data-state", "open");
      tl.current = null;
    };
    const state = { p: 0 };
    const t: gsap.core.Timeline = gsap.timeline({ onComplete: done });
    tl.current = t;
    // Bounded fallback: if the timeline stalls or was interrupted, the same finalisation runs (if still this opening).
    const arm = () => {
      window.clearTimeout(guard.current);
      guard.current = window.setTimeout(() => {
        guard.current = 0;
        if (!r.isConnected) return;
        done();
      }, Math.ceil(t.duration() * 1000) + 600);
    };
    if (reduced) {
      t.fromTo(sheet.current, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: "mm-ui" }, 0)
        .fromTo(veil.current, { opacity: 0 }, { opacity: 0.45, duration: 0.25, ease: "mm-ui" }, 0);
      arm();
      return;
    }
    const lines = q(".mm-sommaire__line");
    const ins = contentEls();
    const winClip = { from: "inset(7% 7% 7% 7% round 54px)", to: "inset(0% 0% 0% 0% round 0px)" };
    if (mobile) {
      const travel = panelRect ? window.innerHeight - panelRect.top + 48 : window.innerHeight;
      // The words wait until the sheet has nearly landed (≥ 90 % of its travel): no accent or dot fragments.
      t.fromTo(sheet.current, { y: travel }, { y: 0, duration: 0.7, ease: "mm-sheet" }, 0)
        .to(state, { p: 1, duration: 0.7, ease: "power2.inOut", onUpdate: () => paintRecede(state.p) }, 0)
        .fromTo(win.current, { clipPath: winClip.from }, { clipPath: winClip.to, duration: 0.9, ease: "mm-out", clearProps: "clipPath" }, 0.12)
        .fromTo(lines, { yPercent: 140 }, { yPercent: 0, duration: 0.8, ease: "mm-out", stagger: 0.04 }, 0.24)
        .fromTo(ins, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6, ease: "mm-out", stagger: 0.05 }, 0.28);
      arm();
      return;
    }
    t.set([...ins, win.current], { opacity: 0 }, 0)
      .set(lines, { yPercent: 140 }, 0)
      .fromTo(bg.current, { clipPath: capsuleClip(capRect), opacity: 0 }, { clipPath: restClip(panelRect), duration: 0.8, ease: "mm-out" }, 0)
      .to(bg.current, { opacity: 1, duration: 0.14, ease: "mm-ui" }, 0)
      .fromTo(shade.current, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "mm-ui" }, 0.4)
      .to(state, { p: 1, duration: 0.8, ease: "power2.inOut", onUpdate: () => paintRecede(state.p) }, 0)
      // No text while the sheet is smaller than its content: everything waits for 70 % of the area.
      .set(win.current, { opacity: 1 }, at)
      .fromTo(lines, { yPercent: 140 }, { yPercent: 0, duration: 0.9, ease: "mm-out", stagger: 0.045 }, at)
      .fromTo(win.current, { clipPath: winClip.from }, { clipPath: winClip.to, duration: 0.9, ease: "mm-out", clearProps: "clipPath" }, at)
      .fromTo(ins, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.6, ease: "mm-out", stagger: 0.05 }, at + 0.14);
    arm();
  };

  /* ── Moving through the house ──────────────────────────────────────── */
  const showRoom = useCallback((i: number) => {
    // The route owns the window's camera until it has handed over to the destination.
    // A pending hover must not replace its travel tween and discard its onDone callback.
    if (phase.current === "routing") return;
    if (i < 0 || i >= rooms.length) return;
    hotRef.current = i;
    setHot(i);
    setHotSub(null);
    const fen = engine.current;
    if (!fen) return;
    // already on its way there (a tap's short travel, then the link's focus): the travel under way is kept
    if (fen.target === i && Math.abs(fen.c - i) > 0.001) return;
    fen.travel(i);
  }, [rooms.length]);
  const showRow = (i: number, k: number) => {
    window.clearTimeout(intent.current.timer);
    if (phase.current === "routing") return;
    if (hotRef.current !== i) { hotRef.current = i; setHot(i); }
    setHotSub({ i, k });
    const fen = engine.current;
    if (!fen) return;
    if (Math.abs(fen.c - i) > 0.01 && fen.target !== i) fen.travel(i);
    fen.showSub(i, k);
  };
  /** Touch: the view a finger lands on is shown at once (a short travel, a short wipe), so that a tap that leaves for
   *  another page has the window showing the place touched while the page takes over (it showed the one before). A
   *  press that turns into a scroll or a drag gives the window back as it was. */
  const press = useRef<{ id: number; x: number; y: number; hot: number; sub: { i: number; k: number } | null; back: { i: number; k: number } } | null>(null);
  const onTapDown = (i: number, k: number) => (e: React.PointerEvent) => {
    const fen = engine.current;
    if (e.pointerType === "mouse" || !e.isPrimary || !fen || (phase.current !== "open" && phase.current !== "opening")) return;
    const was = fen.target >= 0 ? fen.target : Math.round(fen.c);
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, hot: hotRef.current, sub: hotSub, back: { i: was, k: fen.shown(was) } };
    const give = (ev: PointerEvent) => {
      const p = press.current;
      if (!p || ev.pointerId !== p.id) return;
      window.removeEventListener("pointerup", give);
      window.removeEventListener("pointercancel", give);
      press.current = null;
      if (ev.type === "pointerup" && Math.hypot(ev.clientX - p.x, ev.clientY - p.y) < 12) return; // a tap: the route follows
      if (phase.current !== "open" && phase.current !== "opening") return;
      hotRef.current = p.hot; setHot(p.hot); setHotSub(p.sub);
      if (fen.target !== p.back.i) fen.travel(p.back.i);
      if (fen.shown(p.back.i) !== p.back.k) fen.showSub(p.back.i, p.back.k);
    };
    window.addEventListener("pointerup", give);
    window.addEventListener("pointercancel", give);
    hotRef.current = i; setHot(i);
    setHotSub(k >= 0 ? { i, k } : null);
    // an arrival curve: the touched view is nearly in by the time the finger lifts, before any page covers it
    if (Math.abs(fen.c - i) > 0.01 || fen.target !== i) fen.travel(i, { duration: 0.3, ease: "mm-out" });
    if (fen.shown(i) !== k) fen.showSub(i, k, { duration: 0.34 });
  };
  /** Pointer intent: a room takes the window when the hand rests on it, never while it crosses on its way down. */
  const onRoomMove = (i: number, e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || phase.current === "routing") return;
    const it = intent.current;
    const now = performance.now();
    const dt = Math.max(1, now - it.t);
    const v = Math.hypot(e.clientX - it.x, e.clientY - it.y) / dt;
    it.v = it.v * 0.6 + v * 0.4;
    it.x = e.clientX; it.y = e.clientY; it.t = now;
    if (hotRef.current === i) { window.clearTimeout(it.timer); return; }
    window.clearTimeout(it.timer);
    const first = hotRef.current < 0;
    it.timer = window.setTimeout(() => { if (intent.current.v < SLOW || first) showRoom(i); else onRoomMove(i, e); }, first ? 0 : INTENT_MS);
  };
  const cancelIntent = () => window.clearTimeout(intent.current.timer);

  /* ── « Où voulez-vous aller ? » ─────────────────────────────────── */
  const results = useMemo<SearchItem[]>(() => {
    const t = fold(query.trim());
    if (!t) return [];
    const terms = t.split(/\s+/);
    return index.map(x => ({ x, s: terms.reduce((a, w) => a + (fold(x.label).split(/\s+/).some(p => p.startsWith(w)) ? 3 : x.words.includes(w) ? 1 : -9), 0) }))
      .filter(r => r.s > 0).sort((a, b) => b.s - a.s).slice(0, 6).map(r => r.x);
  }, [query, index]);
  useEffect(() => {
    if (!open) return;
    if (!query.trim()) { setLive(""); return; }
    setLive(results.length ? `${results.length} résultat${results.length > 1 ? "s" : ""}` : "Aucun résultat");
    const first = results[Math.min(sel, results.length - 1)];
    if (first && first.room >= 0) {
      if (first.sub >= 0) showRow(first.room, first.sub); else showRoom(first.room);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results, sel, open]);
  const runResult = (r: SearchItem | undefined) => {
    if (!r) return;
    if (r.action === "copy") { copyAddress(); return; }
    if (r.action === "cookies") { closeMenu(false); window.setTimeout(() => emit("mm:consent-open", {}), 420); return; }
    if (r.href) {
      const a = document.createElement("a");
      a.href = path(r.href);
      a.style.display = "none";
      root.current?.appendChild(a);
      a.click();
      a.remove();
    }
  };
  const copyAddress = () => {
    const ok = () => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      emit("mm:toast", { message: "Adresse copiée.", tone: "info" });
    };
    navigator.clipboard?.writeText(studioEmail).then(ok, () => emit("mm:toast", { message: studioEmail, tone: "info" }));
  };

  /* ── The route: the window opens into the page (P1), or the porcelain cover for the cahier ── */
  const norm = (href: string) => { try { const u = new URL(href, location.href); return route(u.pathname) + "/" + u.hash; } catch { return ""; } };
  /** The floor (and the view inside it) a menu link leads to; the room in the window wins a tie. */
  const locate = (href: string): { i: number; k: number } | null => {
    const t = norm(href);
    const hits: { i: number; k: number }[] = [];
    rooms.forEach((r, i) => {
      if (norm(path(r.href)) === t) hits.push({ i, k: -1 });
      r.subs.forEach((s, k) => { if (norm(path(s.href)) === t) hits.push({ i, k }); });
    });
    return hits.find(h => h.i === hotRef.current) ?? hits[0] ?? null;
  };

  useEffect(() => {
    const onStart = (event: Event) => {
      const { kind, href } = (event as CustomEvent<{ kind?: string; href?: string }>).detail ?? {};
      if (phase.current === "closed" || phase.current === "closing") return;
      window.clearTimeout(intent.current.timer);
      window.clearTimeout(guard.current); guard.current = 0; // an opening fallback must not touch a menu that is routing
      const r = root.current!;
      // Reduced motion: the régisseur crossfades the route; the sheet simply fades with it.
      if (kind === "fade") {
        phase.current = "routing";
        tl.current?.kill();
        gsap.to([sheet.current, veil.current], { autoAlpha: 0, duration: 0.2, ease: "mm-ui", onComplete: () => finish(false) });
        return;
      }
      if (kind !== "menu") return;
      phase.current = "routing";
      tl.current?.kill();
      routing.current?.cancel();
      const timers = new Set<number>(), frames = new Set<number>();
      const motion = { stage: "cover" as "cover" | "covered" | "lift", timers, frames, cancel: () => {
        timers.forEach(id => window.clearTimeout(id)); timers.clear();
        frames.forEach(id => cancelAnimationFrame(id)); frames.clear();
      } };
      routing.current = motion;
      const covering = () => routing.current === motion && motion.stage === "cover" && phase.current === "routing";
      const later = (callback: () => void, ms: number) => {
        const id = window.setTimeout(() => { timers.delete(id); if (covering()) callback(); }, ms);
        timers.add(id);
      };
      r.setAttribute("data-state", "routing");
      const covered = () => {
        if (!covering()) return;
        motion.stage = "covered";
        motion.cancel();
        window.clearTimeout(guard.current); guard.current = 0;
        tl.current?.kill(); tl.current = null;
        // A full opaque sheet stays under the flight; confirmation never means a partial glass window.
        r.setAttribute("data-covering", "");
        gsap.set(sheet.current, { autoAlpha: 1, y: 0, yPercent: 0 });
        gsap.set(bg.current, { clipPath: FULL_CLIP, opacity: 1, backgroundColor: "var(--paper)" });
        gsap.set([...contentEls(), ...q(".mm-sommaire__line"), shade.current, win.current], { opacity: 0 });
        paintRecede(0);
        if (veil.current) veil.current.hidden = true;
        setInert(false);
        header.current?.removeAttribute("data-menu");
        document.documentElement.removeAttribute("data-menu-open");
        setOpen(false);
        window.dispatchEvent(new Event("mm:header-refresh"));
        emit("mm:menu-covered", {});
      };
      // Complete a stalled cover physically, before notifying the route controller.
      guard.current = window.setTimeout(() => {
        guard.current = 0;
        if (!covering()) return;
        tl.current?.kill();
        if (flightHost.current) flightHost.current.hidden = true;
        flying.current = null;
        covered();
      }, 1800);
      const dest = href ? destinationOf(new URL(href, location.href)) : null;
      const spot = href ? locate(href) : null;
      const fen = engine.current;
      const mobile = window.matchMedia(MOBILE).matches;
      const t = gsap.timeline();
      tl.current = t;
      if (!spot || !fen || !dest || COVER_PAGES.has(dest.page) || !win.current || !flightHost.current) {
        // V03 for the cahier, the crédits and the 404: links fade (.18 s), the sheet grows to the whole frame.
        r.setAttribute("data-covering", "");
        t.eventCallback("onComplete", covered);
        t.to([...contentEls(), ...q(".mm-sommaire__line"), ...q(".mm-sommaire__dot"), ...q(".mm-sommaire__grab"), win.current], { opacity: 0, duration: 0.18, ease: "mm-in" }, 0)
          .to(shade.current, { opacity: 0, duration: 0.18, ease: "mm-in" }, 0)
          .fromTo(bg.current, { clipPath: restClip() }, { clipPath: FULL_CLIP, duration: 0.45, ease: "mm-in-out" }, mobile ? 0.08 : 0.14);
        if (mobile) t.to(sheet.current, { y: 0, duration: 0.2, ease: "mm-out" }, 0);
        return;
      }
      // « La fenêtre devient la page »: the contents fade, the window travels to the floor if it is not there yet
      // (.45 s), then opens to full bleed (.62 s mm-in-out) while the sheet fades away underneath.
      t.to([...contentEls(), ...q(".mm-sommaire__line"), ...q(".mm-sommaire__grab")], { opacity: 0, duration: 0.18, ease: "mm-in" }, 0)
        .to(shade.current, { opacity: 0, duration: 0.18, ease: "mm-in" }, 0);
      const needTravel = Math.abs(fen.c - spot.i) > 0.01;
      const needSub = fen.shown(spot.i) !== spot.k;
      const launch = () => {
        if (!covering()) return;
        const snap = fen.snapshot(spot.i, spot.k);
        const host = flightHost.current!;
        host.hidden = false;
        const vw = window.innerWidth, vh = window.innerHeight;
        const f = buildFlight(host, snap.comp, snap, vw, vh);
        flying.current = f;
        if (!f) { covered(); return; }
        let started = false;
        const go = () => {
          if (!covering() || started) return;
          started = true;
          win.current!.style.visibility = "hidden";
          const st = { t: 0 };
          const ft = gsap.timeline({ onComplete: covered });
          tl.current = ft;
          // The sheet stays under the opening window (its contents are gone): the receded page never shows through.
          ft.to(st, { t: 1, duration: 0.62, ease: "mm-in-out", onUpdate: () => f.set(st.t, Math.min(1, st.t * 2)) }, 0);
        };
        void f.ready.then(go);
        later(go, 220);
      };
      // a camera already on its way there (a tap's short travel) ends that way, never slower than it was going
      const rest = fen.target === spot.i ? Math.max(0.2, Math.min(0.45, 0.45 * Math.abs(fen.c - spot.i))) : 0.45;
      if (needTravel) fen.travel(spot.i, { duration: rest, onDone: () => { if (!covering()) return; if (needSub) { fen.showSub(spot.i, spot.k); later(launch, 300); } else launch(); } });
      else if (needSub) { fen.showSub(spot.i, spot.k); later(launch, 320); }
      else later(launch, 120);
    };
    const onLift = (event: Event) => {
      const { kind } = (event as CustomEvent<{ kind?: string }>).detail ?? {};
      if (kind !== "menu" || phase.current !== "routing") return;
      const motion = routing.current;
      if (!motion || motion.stage !== "covered") return;
      motion.stage = "lift";
      motion.cancel(); // no delayed cover callback may replace the leaving timeline
      const lifting = () => routing.current === motion && motion.stage === "lift" && phase.current === "routing";
      tl.current?.kill();
      const done = () => { if (lifting()) finish(false); };
      const t = gsap.timeline({ onComplete: done });
      tl.current = t;
      window.clearTimeout(guard.current);
      // The longest hand-over is .75 s + .9 s paint wait + .25 s dissolve.
      // The same real cleanup owns the menu lock, focus, inert state and all its layers.
      guard.current = window.setTimeout(done, 2200);
      if (prefersReducedMotion()) { t.to([sheet.current, flightHost.current], { autoAlpha: 0, duration: 0.2, ease: "mm-ui" }); return; }
      const R = window.matchMedia(MOBILE).matches ? 32 : 44;
      const host = flightHost.current;
      const fl = flying.current;
      if (host && !host.hidden && host.childElementCount) {
        gsap.set(sheet.current, { autoAlpha: 0 });
        const vw = window.innerWidth, vh = window.innerHeight;
        // The destination has its own cover (an atelier’s window, a study’s frame): the image lands on it, then
        // hands over (the same picture underneath). A full-bleed cover: the hand-over is a .35 s dissolve.
        const dst = Array.from(document.querySelectorAll<HTMLElement>("main [data-shared]")).find(el => {
          // a page cover: at the top of the page, on screen, large (never a card further down the home)
          const b = el.getBoundingClientRect();
          return b.top > -4 && b.top < vh * 0.25 && b.bottom <= vh + 4 && b.height > vh * 0.3 && b.width > vw * 0.3;
        });
        if (dst && fl) {
          const b = dst.getBoundingClientRect();
          // The dissolve waits until the cover underneath is painted (its own reveal may still be at 0).
          const painted = () => new Promise<void>(resolve => {
            const t0 = performance.now();
            const check = () => {
              if (!lifting()) { resolve(); return; }
              let o = 1;
              for (let n: Element | null = dst; n && n !== document.body; n = n.parentElement) {
                const cs = getComputedStyle(n);
                o *= parseFloat(cs.opacity);
                if (cs.visibility === "hidden") o = 0;
              }
              if (o > 0.97 || performance.now() - t0 > 900) resolve(); else {
                const id = requestAnimationFrame(() => { motion.frames.delete(id); check(); });
                motion.frames.add(id);
              }
            };
            check();
          });
          if (b.width * b.height >= 0.85 * vw * vh) {
            t.pause();
            painted().then(() => { if (tl.current === t) { t.to(host, { opacity: 0, duration: 0.35, ease: "mm-ui" }, 0); t.play(); } });
            return;
          }
          const land = fl.landTo(b, parseFloat(getComputedStyle(dst).borderTopLeftRadius) || 0);
          const st = { p: 0 };
          t.to(st, { p: 1, duration: 0.75, ease: "mm-out", onUpdate: () => land(st.p) }, 0)
            .add(() => { t.pause(); painted().then(() => { if (tl.current === t) t.play(); }); }, 0.75)
            .to(host, { opacity: 0, duration: 0.25, ease: "mm-ui" }, 0.76);
          return;
        }
        // Otherwise the window, now the cover, leaves upward and its bottom corners round as it goes (.6 s mm-out).
        t.fromTo(host, { y: 0, clipPath: FULL_CLIP }, { y: -vh, clipPath: clip(0, 0, 0, 0, [0, 0, R, R]), duration: 0.6, ease: "mm-out" }, 0);
        return;
      }
      t.to(sheet.current, { yPercent: -100, duration: 0.6, ease: "mm-out" }, 0)
        .fromTo(bg.current, { clipPath: FULL_CLIP }, { clipPath: clip(0, 0, 0, 0, [0, 0, R, R]), duration: 0.6, ease: "mm-out" }, 0);
    };
    const onModal = (event: Event) => {
      const { open: modal } = (event as CustomEvent<{ open?: boolean }>).detail ?? {};
      if (modal && phase.current !== "closed" && phase.current !== "routing") finish(false);
    };
    const onCloseRequest = () => closeMenu();
    const onCancelRoute = () => { if (phase.current === "routing") finish(false); };
    window.addEventListener("mm:route-start", onStart);
    window.addEventListener("mm:curtain-lift", onLift);
    window.addEventListener("mm:modal", onModal);
    window.addEventListener("mm:menu-close", onCloseRequest);
    window.addEventListener("mm:route-cancel", onCancelRoute);
    return () => {
      window.removeEventListener("mm:route-start", onStart);
      window.removeEventListener("mm:curtain-lift", onLift);
      window.removeEventListener("mm:modal", onModal);
      window.removeEventListener("mm:menu-close", onCloseRequest);
      window.removeEventListener("mm:route-cancel", onCancelRoute);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finish, closeMenu, paintRecede, rooms]);

  // Unmount: a pending opening or closing fallback must never fire afterwards.
  useEffect(() => () => {
    window.clearTimeout(guard.current); guard.current = 0;
    window.clearTimeout(intent.current.timer);
    routing.current?.cancel();
    if (phase.current !== "closed") finish(false);
  }, [finish]);

  // A route that happened without the menu (browser back while open): close at once.
  useEffect(() => {
    if (phase.current === "open" || phase.current === "opening" || phase.current === "closing") finish(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  /* ── Keyboard: ⌘K / Ctrl K / « / » open the search; Escape clears, then closes; Tab stays inside ── */
  useEffect(() => {
    const onGlobal = (event: KeyboardEvent) => {
      const k = event.key.toLowerCase();
      const typing = (event.target as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable=true]");
      const combo = k === "k" && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey;
      const slash = event.key === "/" && !typing && !event.metaKey && !event.ctrlKey && !event.altKey;
      if (!combo && !slash) return;
      if (document.documentElement.hasAttribute("data-modal")) return;
      if (phase.current === "closed") {
        if (!window.matchMedia(DESK).matches) { if (combo) { event.preventDefault(); openMenu("keyboard"); } return; }
        event.preventDefault();
        openMenu("keyboard", true);
      } else if (phase.current === "open" || phase.current === "opening") {
        event.preventDefault();
        search.current?.focus({ preventScroll: true });
        search.current?.select();
      }
    };
    document.addEventListener("keydown", onGlobal);
    return () => document.removeEventListener("keydown", onGlobal);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rooms, current, chapter]);

  useEffect(() => {
    if (!open) return;
    const r = root.current;
    const onKey = (event: KeyboardEvent) => {
      if (phase.current === "routing" || phase.current === "closed") return;
      if (event.key === "Escape") {
        event.preventDefault();
        if (search.current && search.current.value) { setQuery(""); search.current.value = ""; return; }
        closeMenu();
        return;
      }
      // Type to search: a printable key while the focus is on a link goes into the field (desktop).
      if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey && event.key !== " " && search.current
        && document.activeElement !== search.current && window.matchMedia(DESK).matches && !/[/]/.test(event.key)) {
        search.current.focus({ preventScroll: true });
        return;
      }
      if (event.key !== "Tab" || !r) return;
      const items = Array.from(r.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input"))
        .filter(n => n.getClientRects().length > 0 && getComputedStyle(n).visibility !== "hidden" && n.tabIndex >= 0);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || !r.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !r.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
    };
    const onResize = () => {
      if (phase.current !== "open") return;
      const mobile = window.matchMedia(MOBILE).matches;
      if (mobile !== recede.current.mobile) { finish(false); return; }
      const p = panel.current?.getBoundingClientRect();
      if (mobile && p) root.current?.style.setProperty("--sheet-top", p.top.toFixed(1) + "px");
      gsap.set(sheet.current, { clearProps: "transform" });
      if (!mobile) gsap.set(bg.current, { clipPath: restClip() });
      measureWindow();
      paintRecede(0);
      measureRecede(mobile);
      paintRecede(1);
    };
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => { document.removeEventListener("keydown", onKey); window.removeEventListener("resize", onResize); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, closeMenu, finish, paintRecede]);

  // Phones: the sheet’s top follows its real height (rotation, dynamic toolbar).
  useEffect(() => {
    if (!open) return;
    const pn = panel.current, r = root.current;
    if (!pn || !r || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (!window.matchMedia(MOBILE).matches) return;
      r.style.setProperty("--sheet-top", (window.innerHeight - pn.offsetHeight).toFixed(1) + "px");
    });
    ro.observe(pn);
    return () => ro.disconnect();
  }, [open]);

  /* ── Phones: swipe the sheet down to close (velocity > 600 px/s or 30 % of its height) ── */
  useEffect(() => {
    if (!open) return;
    const p = panel.current;
    const s = sheet.current;
    if (!p || !s || !window.matchMedia(MOBILE).matches || prefersReducedMotion()) return;
    let startY = 0, lastY = 0, lastT = 0, v = 0, dragging = false, armed = false, height = 1;
    const onStart = (e: TouchEvent) => {
      if (phase.current !== "open" || e.touches.length !== 1) return;
      const target = e.target as Element;
      const inList = scroller.current?.contains(target);
      if (inList && (scroller.current?.scrollTop ?? 0) > 0) return;
      if (p.scrollTop > 0 && !target.closest(".mm-sommaire__head")) return;
      armed = true; dragging = false;
      startY = lastY = e.touches[0].clientY; lastT = performance.now(); v = 0;
      height = p.getBoundingClientRect().height;
    };
    const onMove = (e: TouchEvent) => {
      if (!armed) return;
      const y = e.touches[0].clientY;
      const dy = y - startY;
      if (!dragging) {
        if (dy < -4) { armed = false; return; }
        if (dy < 6) return;
        dragging = true;
        tl.current?.kill();
      }
      e.preventDefault();
      const now = performance.now();
      v = (y - lastY) / Math.max(1, now - lastT) * 1000;
      lastY = y; lastT = now;
      const d = Math.max(0, dy);
      gsap.set(s, { y: d });
      paintRecede(1 - Math.min(1, d / height) * 0.6);
    };
    const onEnd = () => {
      if (!armed) return;
      armed = false;
      if (!dragging) return;
      dragging = false;
      const d = (gsap.getProperty(s, "y") as number) || 0;
      if (v > 600 || d > height * 0.3) { closeMenu(); return; }
      const state = { p: recede.current.p };
      gsap.to(s, { y: 0, duration: 0.5, ease: "mm-sheet" });
      gsap.to(state, { p: 1, duration: 0.5, ease: "mm-ui", onUpdate: () => paintRecede(state.p) });
    };
    p.addEventListener("touchstart", onStart, { passive: true });
    p.addEventListener("touchmove", onMove, { passive: false });
    p.addEventListener("touchend", onEnd);
    p.addEventListener("touchcancel", onEnd);
    return () => {
      p.removeEventListener("touchstart", onStart);
      p.removeEventListener("touchmove", onMove);
      p.removeEventListener("touchend", onEnd);
      p.removeEventListener("touchcancel", onEnd);
    };
  }, [open, closeMenu, paintRecede]);

  /* ── The window: pointer drift (≤ 6 px, mouse only) and the wheel scrub between floors ── */
  useEffect(() => {
    const w = win.current;
    if (!open || !w) return;
    let snap = 0;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || prefersReducedMotion()) return;
      const r = w.getBoundingClientRect();
      engine.current?.pointer(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    };
    const onLeave = () => engine.current?.leave();
    const onWheel = (e: WheelEvent) => {
      const fen = engine.current;
      if (!fen || phase.current === "routing" || prefersReducedMotion() || !window.matchMedia(DESK).matches) return;
      e.preventDefault();
      fen.scrub(e.deltaY * 0.0024);
      window.clearTimeout(snap);
      snap = window.setTimeout(() => showRoom(Math.round(fen.c)), 160);
      const near = Math.round(fen.c);
      if (near !== hotRef.current) { hotRef.current = near; setHot(near); setHotSub(null); }
    };
    w.addEventListener("pointermove", onMove);
    w.addEventListener("pointerleave", onLeave);
    w.addEventListener("wheel", onWheel, { passive: false });
    return () => { w.removeEventListener("pointermove", onMove); w.removeEventListener("pointerleave", onLeave); w.removeEventListener("wheel", onWheel); window.clearTimeout(snap); };
  }, [open, showRoom]);

  /* ── U8 · the ateliers disclosure (compact): rows below glide by transform; height is never animated ── */
  const flip = useRef<{ els: HTMLElement[]; tops: number[] } | null>(null);
  const toggleDisclosure = () => {
    const els = [
      ...Array.from(root.current?.querySelectorAll<HTMLElement>(".mm-room[data-key=\"ateliers\"] ~ .mm-room") ?? []),
      ...q(".mm-sommaire__foot"),
    ];
    flip.current = { els, tops: els.map(e => e.getBoundingClientRect().top) };
    setDisclosure(v => !v);
  };
  useLayoutEffect(() => {
    const f = flip.current;
    flip.current = null;
    if (!f || prefersReducedMotion()) return;
    f.els.forEach((el, i) => {
      const dy = f.tops[i] - el.getBoundingClientRect().top;
      if (Math.abs(dy) > 0.5) gsap.fromTo(el, { y: dy }, { y: 0, duration: 0.45, ease: "mm-out", clearProps: "transform" });
    });
    if (disclosure) gsap.fromTo(q(".mm-room[data-key=\"ateliers\"] .mm-sub__fam > *"), { opacity: 0, y: 8 },
      { opacity: 1, y: 0, duration: 0.45, ease: "mm-out", stagger: 0.03, clearProps: "opacity,transform" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disclosure]);

  /* ── Sub-index swap: the old rows leave in .18 s, the new ones rise in (y 8 → 0, stagger .03) ── */
  const shownRoom = query.trim() ? -2 : hot >= 0 ? hot : view.i;
  const lastShown = useRef(shownRoom);
  useLayoutEffect(() => {
    // Compact sheet: the rows sit under their room and nothing swaps; a touch on a row must not make them rise again
    // under the finger (the click would land elsewhere).
    if (lastShown.current === shownRoom || !open || prefersReducedMotion() || phase.current !== "open" || !window.matchMedia(DESK).matches) { lastShown.current = shownRoom; return; }
    lastShown.current = shownRoom;
    const sub = root.current?.querySelector<HTMLElement>(shownRoom === -2 ? ".mm-results" : `.mm-room[data-i="${shownRoom}"] .mm-sub`);
    if (!sub) return;
    gsap.fromTo(sub.querySelectorAll(".mm-sub__title, .mm-row, .mm-sub__note, .mm-sub .pill, .mm-results__empty"), { opacity: 0, y: 8 },
      { opacity: 1, y: 0, duration: 0.45, ease: "mm-out", stagger: 0.03, clearProps: "opacity,transform" });
  }, [shownRoom, open]);

  /* ── The caption under the window follows what it shows ── */
  const capOf = (): { bold: string; line: string } => {
    if (hotSub) { const s = rooms[hotSub.i]?.subs[hotSub.k]; if (s) return { bold: s.label, line: s.caption }; }
    const i = hot >= 0 ? hot : view.i;
    const room = rooms[i];
    if (!room) return { bold: "", line: "" };
    if (i === view.i && view.k >= 0 && hot === view.i) { const s = room.subs[view.k]; if (s) return { bold: s.label, line: s.caption }; }
    return { bold: room.label, line: room.caption };
  };
  const cap = capOf();
  const showsRed = (() => {
    const i = hotSub ? hotSub.i : hot >= 0 ? hot : view.i;
    const k = hotSub ? hotSub.k : i === view.i ? view.k : -1;
    const room = rooms[i];
    const comp = room ? (k >= 0 ? room.subs[k]?.comp : room.comp) : "";
    return comp === "laque";
  })();

  // The same shortcut always keeps the room's context. The anchor at the end
  // of the home stays part of that film; interior visitors need not replay it.
  const currentProject = here === "/projet";
  const contextSlug = currentAtelier ?? studies.find(item => item.slug === currentStudy)?.workshop;
  const atelier = carnetAteliers.find(item => item.slug === contextSlug)?.slug;
  const write = {
    href: onHome || !hasProjet ? path("/#projet") : currentProject ? "#projet" :
      path("/projet/" + (atelier ? "?atelier=" + encodeURIComponent(atelier) : "")),
    brief: !onHome && !currentProject && hasProjet,
  };
  const writeAttrs = write.brief
    ? { "data-brief-open": "", "data-brief-atelier": atelier, "aria-haspopup": "dialog" as const }
    : currentProject ? { "aria-current": "location" as const } : {};
  const rowCurrent = (i: number, s: MenuEntry) => {
    const room = rooms[i];
    if (room.key === "accueil" && onHome && s.chapter && s.chapter === chapter) return "location" as const;
    if (room.key === "ateliers" && s.slug && s.slug === currentAtelier) return "page" as const;
    if (room.key === "etudes" && s.slug && s.slug === currentStudy) return "page" as const;
    return undefined;
  };
  const onRowEnter = (i: number, k: number) => (e: React.PointerEvent) => { if (e.pointerType === "mouse") showRow(i, k); };
  const onSheetClick = (event: React.MouseEvent) => {
    const a = (event.target as Element).closest?.("a[href]") as HTMLAnchorElement | null;
    if (!a || /^mailto:/i.test(a.getAttribute("href") || "") || a.hasAttribute("data-brief-open")) return;
    // A same-page link the régisseur handled without a cover (reduced motion): close the sheet.
    window.setTimeout(() => { if (phase.current === "open") closeMenu(false); }, 0);
  };

  const subBody = (i: number) => {
    const room = rooms[i];
    if (room.families) {
      const fams = Array.from(new Set(room.subs.map(s => s.family)));
      return <div className="mm-sub__fams">
        {fams.map(f => <div className="mm-sub__fam" key={f}>
          <p className="mm-sub__title t-caption">{f}</p>
          <ul>
            {room.subs.map((s, k) => s.family !== f ? null : <li key={s.href}>
              <a className="mm-row t-ui" href={path(s.href)} aria-current={rowCurrent(i, s)} data-hot={hotSub?.i === i && hotSub.k === k ? "" : undefined}
                onPointerEnter={onRowEnter(i, k)} onPointerDown={onTapDown(i, k)} onFocus={() => showRow(i, k)}>
                {/* the atelier's sign (the one of its « Par exemple »): a cote, a caret, a threshold, a top */}
                {room.key === "ateliers" && s.slug && <span className="mm-row__signe" data-signe={s.slug} aria-hidden="true" />}
                <span className="mm-row__label">{s.label}</span>
                <span className="sr-only"> · {s.line}</span>
                <Icon name="suite" size={16} className="mm-row__suite" />
              </a>
            </li>)}
          </ul>
        </div>)}
      </div>;
    }
    if (room.subs.length) {
      const two = room.key === "etudes";
      const cols = room.subs.length > 4;
      return <>
        <p className="mm-sub__title t-caption">{room.subsTitle}</p>
        <ul className={"mm-sub__rows" + (cols ? " mm-sub__rows--cols" : "")}>
          {room.subs.map((s, k) => {
            const cur = rowCurrent(i, s);
            return <li key={s.href}>
              <a className={"mm-row t-ui" + (two ? " mm-row--two" : "")} href={path(s.href)} aria-current={cur}
                data-hot={hotSub?.i === i && hotSub.k === k ? "" : undefined}
                onPointerEnter={onRowEnter(i, k)} onPointerDown={onTapDown(i, k)} onFocus={() => showRow(i, k)}>
                <span className="mm-row__label">{s.label}</span>
                {two && <span className="mm-row__line t-caption">{s.line}</span>}
                {!two && <Icon name="suite" size={16} className="mm-row__suite" />}
                {cur === "location" && <span className="sr-only"> (vous êtes ici)</span>}
              </a>
            </li>;
          })}
        </ul>
      </>;
    }
    return <>
      <p className="mm-sub__title t-caption">{room.key === "contact" ? "Écrire" : room.label}</p>
      <p className="mm-sub__note t-ui">{room.note}</p>
      {room.key === "contact" && <button type="button" className="pill pill--tint pill--sm mm-sub__copy" onClick={copyAddress} onFocus={() => showRoom(i)}>
        <span className="pill__icon"><Icon name={copied ? "valider" : "copier"} size={16} /></span>
        <span className="pill__label">{copied ? "Copié" : "Copier l’adresse"}</span>
      </button>}
    </>;
  };

  const listId = "mm-fen-results";
  const activeId = results.length ? `${listId}-${Math.min(sel, results.length - 1)}` : undefined;

  // …and, unless the intro grounds it, the page's first ground is the backstage while it arrives (transitions.css,
  // html[data-lift-ground]; PageTransition hands the night back once the page has painted): whatever the browser shows
  // before the page is painted (a Back, a reload, a tile not yet rasterised) reads as this page, never as night.
  const groundBoot = `(function(h){if(!h.hasAttribute("data-intro")&&!h.hasAttribute("data-lift-ground"))h.setAttribute("data-lift-ground","${first.glass}")})(document.documentElement)`;

  return <>
    <BootScript code={RETURN_BOOT + ";" + INTRO_WAIT + ";" + groundBoot} />
    <header className="mm-head" ref={header} data-tone={first.tone} data-glass={first.glass} suppressHydrationWarning>
      <a className="mm-head__brand" ref={brand} href={path("/")} aria-label="Maison Mestier, accueil">
        <span className="mm-head__glass" aria-hidden="true" />
        <span className="mm-glint" aria-hidden="true"><i /></span>
        {/* the logo: the brush M (it rewrites itself on hover) and, beside it at the top of a page, the rule and
            « aison / estier » of the lockup (they step back after 40 px: the M keeps its own capsule) */}
        <Monogram state="trait" height="var(--mh)" drawOnHover className="mm-head__m" />
        <LogoSuite optical={0.45} className="mm-head__word" />
      </a>
      <div className="mm-head__capsule" ref={capsule}
        onPointerEnter={() => ensureEngine()} onFocus={() => ensureEngine()}>
        <span className="mm-glint" aria-hidden="true"><i /></span>
        <a className="mm-head__item mm-head__write" href={write.href}
          {...writeAttrs}>Écrire</a>
        <span className="mm-head__sep" aria-hidden="true" />
        <button type="button" ref={toggle} className="mm-head__item mm-head__menu" data-menu-toggle=""
          aria-haspopup="dialog" aria-controls="sommaire" aria-expanded={open} aria-keyshortcuts="Meta+K Control+K /"
          onKeyDown={e => { if (e.key === "Enter" || e.key === " ") openedBy.current = "keyboard"; }}
          onClick={e => openMenu(e.detail === 0 ? "keyboard" : "pointer", e.detail === 0)}>
          <span>Menu</span>
          <Icon name="menu" size={20} />
        </button>
      </div>
    </header>
    <BootScript code={HEAD_BOOT} />

    <div className="mm-sommaire-veil" ref={veil} hidden aria-hidden="true" onClick={() => closeMenu()} />
    <div id="sommaire" className="mm-sommaire" ref={root} role="dialog" aria-modal="true" aria-label="Menu" hidden
      data-red={showsRed ? "" : undefined} data-query={query.trim() ? "" : undefined}>
      <div className="mm-sommaire__sheet" ref={sheet}>
        <div className="mm-sommaire__shade" ref={shade} aria-hidden="true" />
        <div className="mm-sommaire__bg" ref={bg} aria-hidden="true" />
        <div className="mm-sommaire__panel" ref={panel} onClick={onSheetClick}>
          <div className="mm-sommaire__head">
            <span className="mm-sommaire__grab" aria-hidden="true" />
            <span className="mm-sommaire__brand" data-sheet-in="" aria-hidden="true">
              <Logo variant="logo" height={36} optical={0.6} className="mm-sommaire__m" />
            </span>
            <div className="mm-search" data-sheet-in="">
              <label className="sr-only" htmlFor="mm-fen-q">Rechercher dans le site</label>
              <input id="mm-fen-q" ref={search} className="mm-search__input" type="search" placeholder={"Où voulez-vous aller\u202f?"}
                autoComplete="off" spellCheck={false} enterKeyHint="go"
                role="combobox" aria-expanded={results.length > 0} aria-controls={listId} aria-autocomplete="list"
                aria-activedescendant={activeId} aria-describedby="mm-fen-q-hint"
                value={query}
                onChange={e => { setQuery(e.target.value); setSel(0); }}
                onKeyDown={e => {
                  if (!results.length) return;
                  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setSel(s => (s + (e.key === "ArrowDown" ? 1 : results.length - 1)) % results.length); }
                  if (e.key === "Enter") { e.preventDefault(); runResult(results[Math.min(sel, results.length - 1)]); }
                }} />
              <span className="mm-search__kbd t-caption" id="mm-fen-q-hint" aria-hidden="true">{shortcut}</span>
            </div>
            <button type="button" ref={closeBtn} className="mm-sommaire__close" data-sheet-in="" onClick={() => closeMenu()}>
              <span>Fermer</span><Icon name="fermer" size={20} />
            </button>
          </div>

          <div className="mm-sommaire__scroll" ref={scroller}>
            <div className="mm-fen__body">
              <nav className="mm-fen__nav" aria-label="Menu principal" onPointerLeave={cancelIntent}>
                <ul className="mm-rooms" data-hot={hot >= 0 && hot !== current ? "" : undefined}>
                  {rooms.map((room, i) => {
                    const isCurrent = i === current;
                    const on = shownRoom === i;
                    return <li key={room.key} className="mm-room" data-key={room.key} data-i={i}
                      data-on={on ? "" : undefined} data-hot={hot === i ? "" : undefined} data-current={isCurrent ? "" : undefined}>
                      <a className="mm-room__link t-menu" href={path(room.href)}
                        aria-current={isCurrent ? "page" : undefined}
                        onPointerMove={e => onRoomMove(i, e)} onPointerDown={onTapDown(i, -1)} onFocus={() => { cancelIntent(); showRoom(i); }}>
                        <span className="mm-sommaire__mask"><span className="mm-sommaire__line">
                          <span>{room.label}</span>{isCurrent && <span className="mm-sommaire__dot" aria-hidden="true" />}
                        </span></span>
                      </a>
                      {room.families && <button type="button" className="mm-room__disclose" aria-expanded={disclosure}
                        aria-controls={`mm-sub-${room.key}`} aria-label={disclosure ? "Replier les ateliers" : "Déplier les ateliers"}
                        onClick={toggleDisclosure}>
                        <Icon name="deplier" size={20} />
                      </button>}
                      <div className="mm-sub" id={`mm-sub-${room.key}`} data-open={room.families && disclosure ? "" : undefined}
                        data-has={room.subs.length ? "" : undefined}
                        onPointerEnter={() => { cancelIntent(); }}>
                        {subBody(i)}
                      </div>
                    </li>;
                  })}
                </ul>
                <div className="mm-results" role="listbox" id={listId} aria-label="Résultats">
                  {query.trim() && (results.length
                    ? <>
                      <p className="mm-sub__title t-caption" aria-hidden="true">{results.length} résultat{results.length > 1 ? "s" : ""}</p>
                      {results.map((r, n) => <div key={r.label + n} id={`${listId}-${n}`} role="option" aria-selected={n === sel}
                        className="mm-row mm-row--result t-ui" data-hot={n === sel ? "" : undefined}
                        onPointerEnter={() => setSel(n)} onClick={() => runResult(r)}>
                        <span className="mm-row__label">{r.label}</span><span className="mm-row__kind t-caption">{r.kind}</span>
                      </div>)}
                    </>
                    : <>
                      <p className="mm-sub__title t-caption">Aucun résultat</p>
                      <p className="mm-sub__note t-ui mm-results__empty">Rien ne correspond à « {query.trim()} ». Essayez « salon », « logo » ou « site », ou écrivez à la Maison.</p>
                    </>)}
                </div>
              </nav>

              <figure className="mm-fen__fig" aria-hidden="true">
                <div className="mm-win" ref={win}><div className="mm-win__cam" ref={cam} /></div>
                <figcaption className="mm-fen__cap t-caption" data-sheet-in=""><b>{cap.bold}.</b> {cap.line}</figcaption>
              </figure>
            </div>
          </div>

          <div className="mm-sommaire__foot" data-sheet-in="">
            <a className="pill pill--ink pill--sceau mm-sommaire__write" href={write.href}
              {...writeAttrs}>
              <span className="pill__sceau" aria-hidden="true"><Monogram state="trait" drawOnHover /></span>
              <span className="pill__label">Écrire à la Maison</span>
            </a>
            <a className="mm-sommaire__mail t-ui" href={"mailto:" + studioEmail}>{studioEmail}</a>
            <ul className="mm-sommaire__legal" aria-label="Le cahier">
              {Object.entries(LEGAL).map(([slug, title]) => <li key={slug}>
                <a className="t-caption" href={path("/" + slug + "/")} aria-label={slug === "cgv" ? title : undefined}
                  aria-current={currentLegal === slug ? "page" : undefined}>{slug === "cgv" ? "CGV" : title}</a>
              </li>)}
            </ul>
          </div>
          <p className="sr-only" aria-live="polite">{live}</p>
        </div>
      </div>
    </div>
    <div className="mm-fen-flight" ref={flightHost} hidden aria-hidden="true" />
  </>;
}
