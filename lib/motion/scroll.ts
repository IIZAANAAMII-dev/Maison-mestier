// A tiny, dependency-free smooth wheel scroller, driven by gsap.ticker.
//
// It never hijacks the document: the window keeps its native scroll position,
// so ScrollTrigger, position: sticky, IntersectionObserver and fragment links all
// keep working with no scrollerProxy. Only mouse-wheel / trackpad deltas are
// interpolated; touch, keyboard, scrollbar drag and find-in-page stay native.
// It is off for reduced motion and on coarse pointers (phones keep native inertia).
import { gsap, ScrollTrigger } from "./gsap";
import { EASE, MQ } from "./tokens";
import { PARTITION, REEL_TEMPO, TEMPO, type Tempo } from "./partition";
export type { Tempo } from "./partition";

// The depth engine is imported lazily to avoid an import cycle (depth reads the scroll state).
let arrive: ((direction: 1 | -1, duration?: number) => void) | null = null;
export function registerArrival(fn: (direction: 1 | -1, duration?: number) => void) { arrive = fn; }

type Listener = (state: ScrollState) => void;
export type ScrollState = {
  /** Current scroll top in px. */
  y: number;
  /** px per second, signed (positive = going down). Smoothed. */
  velocity: number;
  /** 1 = down, -1 = up, 0 = idle. */
  direction: 1 | -1 | 0;
  /** 0..1 over the whole document. */
  progress: number;
};

export type ScrollToOptions = {
  /** Extra offset in px (negative = stop above the target). Defaults to minus the header height. */
  offset?: number;
  /** Seconds. Defaults to a distance-based duration (0.9 – 1.8 s). */
  duration?: number;
  /** Jump without animation. */
  immediate?: boolean;
  /**
   * « La coupe franche » (direction §5.2 H15). "auto" (default): a glide up to two screens; beyond, a veil of
   * the destination’s ground (porcelain, night or red) fades in (.35 s), the page jumps, every scrub snaps
   * (mm:cut) and the planes settle. true forces the cut, false always glides.
   */
  cut?: boolean | "auto";
  /** Focus the target element once there (default true for elements). */
  focus?: boolean;
  onComplete?: () => void;
  /**
   * With immediate, for a gesture's move (a touchmove): "scroll" leaves the scrubs and the listeners to the jump's own
   * scroll event, which the browser fires before it draws this frame (no ScrollTrigger update nor onComplete here, so
   * they never run twice for one move). A jump that changes nothing fires no event, and needs none.
   */
  settle?: "scroll";
};

// Wheel smoothing rate per second, dt-based so 60 Hz and 120 Hz feel identical.
// A mouse wheel gets the buttery rate; trackpads (small, high-frequency deltas, already smoothed
// by the OS) get a much faster one so their inertia is never smoothed twice.
const LERP_WHEEL = 7;
const LERP_PAD = 17;
const listeners = new Set<Listener>();
let enabled = false;
let installed = false;
let locked = 0;
let target = 0;
let current = 0;
let wheeling = false;
let lastY = 0;
let velocity = 0;
let direction: 1 | -1 | 0 = 0;
let tween: gsap.core.Tween | null = null;
let written = -1;
let lerp = LERP_WHEEL;
let lastWheel = 0;
let fineStream = 0;
/** How far one wheel or trackpad delta moves the page (1 = the browser's own distance). The home reel lowers it while
 *  it is mounted, so its scrubbed sequences pass at a reading pace (client review, 5 Dec: « le scroll est extrêmement
 *  sensible, on n'a pas le temps de comprendre »). Keyboard, scrollbar and touch keep their native distances. */
let wheelScale = 1;
export function setWheelScale(scale: number) { wheelScale = Math.min(1, Math.max(.4, scale)); }

/* « Le tempo » (client review, 6 Dec: « jouer avec le scroll, le rendre super agréable et bien adapté selon la section
   pour faire une réelle histoire »). Each part of a page says how the wheel reads it (« la partition »,
   lib/motion/partition.ts, or a section's own data-tempo): a scene the scroll plays is slower, a page of reading a
   little, a passage from one scene to the next gives back the distance. The part across the middle of the screen sets
   the pace (the innermost, or the later sheet where two meet), eased over ≈ .35 s so a boundary is never felt as a
   step. A notch never moves the page further than the browser would (first review: « le scroll est beaucoup trop
   rapide »). Wheel and trackpad only: touch, keyboard and scrollbar keep their native distances. */
const TEMPO_HOSTS = ["[data-tempo]", "[data-reel-phase]", ...PARTITION.map(([selector]) => selector)].join(", ");
let tempoTarget = 1;
let tempoNow = 1;
const tempoHosts = new Set<Element>();
let tempoSeer: IntersectionObserver | null = null;
let tempoScan = 0;
function tempoOf(el: Element) {
  const own = el.getAttribute("data-tempo");
  if (own && own in TEMPO) return TEMPO[own as Tempo];
  for (const [selector, tempo] of PARTITION) if (el.matches(selector)) return TEMPO[tempo];
  const phase = el.getAttribute("data-reel-phase");
  return phase && REEL_TEMPO[phase] ? TEMPO[REEL_TEMPO[phase]] : 1;
}
function pickTempo() {
  let host: Element | null = null;
  for (const el of tempoHosts) {
    if (!el.isConnected) { tempoHosts.delete(el); continue; }
    if (!host || host.contains(el)) { host = el; continue; } // the innermost part wins
    if (el.contains(host)) continue;
    // two parts side by side across the middle: the later one is the sheet that covers the earlier
    if (host.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) host = el;
  }
  tempoTarget = host ? tempoOf(host) : 1;
}
function scanTempo() {
  tempoScan = 0;
  if (!tempoSeer) return;
  tempoSeer.disconnect();
  tempoHosts.clear();
  document.querySelectorAll(TEMPO_HOSTS).forEach(el => tempoSeer!.observe(el));
  pickTempo();
}
/** Re-reads the page's declared tempi (a route, late content). Called on its own after each page transition. */
export function refreshTempo() {
  if (typeof window !== "undefined" && !tempoScan) tempoScan = requestAnimationFrame(scanTempo);
}
function installTempo() {
  if (typeof IntersectionObserver !== "function" || typeof MutationObserver !== "function") return;
  tempoSeer = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.isIntersecting) tempoHosts.add(e.target); else tempoHosts.delete(e.target);
    }
    pickTempo();
  }, { rootMargin: "-48% 0px -48% 0px" });
  // a phase of the reel or a section's own tempo changing in place (observe() is idempotent)
  new MutationObserver(records => {
    for (const r of records) if ((r.target as Element).matches?.(TEMPO_HOSTS)) tempoSeer!.observe(r.target as Element);
    pickTempo();
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["data-tempo", "data-reel-phase"] });
  scanTempo();
  for (const type of ["load", "mm:curtain-done", "mm:header-refresh"]) window.addEventListener(type, refreshTempo);
  if (process.env.NODE_ENV !== "production") {
    // QA hook (development only): the part setting the pace and the pace itself
    (window as unknown as { __mmTempo?: () => unknown }).__mmTempo = () => ({
      target: tempoTarget, now: +tempoNow.toFixed(3), scale: wheelScale, pace: +getTempo().toFixed(3),
      hosts: [...tempoHosts].map(el => el.id ? "#" + el.id : el.tagName.toLowerCase() + "." + [...el.classList].slice(0, 2).join(".")),
    });
  }
}
/** The wheel's current pace (1 = the browser's own distance per notch). */
export const getTempo = () => Math.min(1, Math.max(.4, wheelScale * tempoNow));

type WheelMove = {
  from: number; projected: number; direction: 1 | -1; input: number;
  /** discrete wheel events in this run (one per notch of a mouse wheel) */
  notches: number;
  /** a trackpad's dense stream of small deltas */
  fine: boolean;
};
type WheelLanding = (event: WheelEvent, movement: WheelMove) => number | undefined;
let wheelLanding: WheelLanding | null = null;
let wheelRun: WheelMove | null = null;

/* A pose chosen by the home reel is reached by a timed glide, never by the exponential smoothing: the smoothing
   starts at its full speed (11 % of the distance in the first frame, 22 % on a 30 fps frame), which turned a pose a
   screen away into a 250–300 px jump on the first frame (measured 5 Dec: « les à-coups »). The glide eases in and
   out over a time that grows with the distance; a further notch re-aims it from where it is, without a stop. */
let glide: { from: number; to: number; start: number; dur: number; outOnly: boolean } | null = null;
const GLIDE_MIN = 620, GLIDE_MAX = 1500;
// (sine curves: the peak speed is 1.57 × the mean, against 3 × for a cubic, so a long pose never streaks)
const easeInOut = (t: number) => .5 - .5 * Math.cos(Math.PI * t);
const easeOut = (t: number) => Math.sin(Math.PI * t / 2);
function glideTo(to: number) {
  const from = current;
  const distance = Math.abs(to - from);
  const moving = !!glide && Math.sign(glide.to - glide.from) === Math.sign(to - from);
  glide = { from, to, start: performance.now(), dur: Math.min(GLIDE_MAX, Math.max(GLIDE_MIN, 520 + distance * .5)), outOnly: moving };
  target = to;
  wheeling = false;
}

/** A home reel may choose a reading pose for the current wheel run. The same
 * ticker drives the full distance, including settling into that pose. */
export function registerWheelLanding(resolver: WheelLanding) {
  wheelLanding = resolver;
  return () => { if (wheelLanding === resolver) { wheelLanding = null; wheelRun = null; } };
}

const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
const clamp = (v: number) => Math.min(maxScroll(), Math.max(0, v));
const write = (y: number) => {
  written = Math.round(y);
  window.scrollTo({ top: y, left: 0, behavior: "instant" as ScrollBehavior });
};

/** Content that must not collide with the chrome starts at --head + 24 (direction §2.5). */
function headerOffset() {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--head").trim();
  const n = parseFloat(raw) || 72;
  const root = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  return -((raw.endsWith("rem") ? n * root : n) + 24);
}

function emit() {
  const y = window.scrollY;
  const max = maxScroll();
  const state: ScrollState = { y, velocity, direction, progress: max ? y / max : 0 };
  listeners.forEach(fn => fn(state));
}

function tick(_time: number, deltaMs: number) {
  const dt = Math.min(deltaMs, 64) / 1000;
  if (tempoNow !== tempoTarget) {
    tempoNow += (tempoTarget - tempoNow) * (1 - Math.exp(-dt / .35));
    if (Math.abs(tempoTarget - tempoNow) < .004) tempoNow = tempoTarget;
  }
  if (glide && !locked) {
    const t = Math.min(1, (performance.now() - glide.start) / glide.dur);
    current = glide.from + (glide.to - glide.from) * (glide.outOnly ? easeOut(t) : easeInOut(t));
    if (t >= 1) { current = glide.to; glide = null; }
    write(current);
  } else if (wheeling && !locked) {
    const k = 1 - Math.exp(-lerp * dt);
    current += (target - current) * k;
    if (Math.abs(target - current) < 0.35) {
      current = target;
      wheeling = false;
    }
    write(current);
  }
  const y = window.scrollY;
  const instant = dt > 0 ? (y - lastY) / dt : 0;
  velocity += (instant - velocity) * 0.25;
  if (Math.abs(velocity) < 2) velocity = 0;
  direction = y > lastY ? 1 : y < lastY ? -1 : direction && Math.abs(velocity) > 0 ? direction : 0;
  if (y !== lastY || velocity) emit();
  lastY = y;
}

function scrollableParent(node: EventTarget | null, dy: number): boolean {
  let el = node instanceof Element ? node : null;
  while (el && el !== document.body && el !== document.documentElement) {
    if (el instanceof HTMLElement) {
      if (el.hasAttribute("data-scroll-native") || el.hasAttribute("data-lenis-prevent")) return true;
      if (el.tagName === "DIALOG") return true;
      const style = getComputedStyle(el);
      if (/(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight + 1) {
        if ((dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) || (dy < 0 && el.scrollTop > 0)) return true;
      }
    }
    el = el.parentElement;
  }
  return false;
}

function onWheel(event: WheelEvent) {
  if (!enabled || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented || !event.cancelable) return;
  if (locked) return; // the page is locked (menu / dialog): let the browser decide
  let dy = event.deltaY;
  if (event.deltaMode === 1) dy *= 16;
  else if (event.deltaMode === 2) dy *= window.innerHeight;
  dy *= getTempo();
  if (!dy || Math.abs(event.deltaX) >= Math.abs(dy)) return; // horizontal galleries stay native
  if (scrollableParent(event.target, dy)) return;
  event.preventDefault();
  // Trackpad heuristic: a dense stream of small pixel deltas.
  const now = performance.now();
  const dense = now - lastWheel < 45 && event.deltaMode === 0 && Math.abs(dy) < 60;
  fineStream = dense ? Math.min(fineStream + 1, 6) : Math.max(fineStream - 2, 0);
  lerp = fineStream >= 3 ? LERP_PAD : LERP_WHEEL;
  const way = dy > 0 ? 1 : -1;
  const gliding = !!glide && Math.sign(glide.to - glide.from) === way;
  if (!wheelRun || wheelRun.direction !== way || (now - lastWheel > 260 && !gliding)) {
    // Drop any unfinished target on reversal: the next frame is driven from the visible position, not from stale
    // momentum (a glide the other way stops where it is, then the new run starts from there).
    if (glide && !gliding) glide = null;
    current = target = window.scrollY;
    wheelRun = { from: current, projected: current, direction: way, input: 0, notches: 0, fine: false };
    claimScroll("wheel");
  } else if (!wheeling && !glide) {
    current = target = window.scrollY;
  }
  lastWheel = now;
  tween?.kill();
  tween = null;
  wheelRun.projected = clamp(wheelRun.projected + dy);
  wheelRun.input += Math.abs(dy);
  wheelRun.fine = fineStream >= 3;
  if (!dense) wheelRun.notches += 1;
  const pose = event.isTrusted ? wheelLanding?.(event, wheelRun) : undefined;
  if (pose !== undefined) {
    const to = clamp(pose);
    // (a pose already being reached: the further notch or the trackpad's tail changes nothing)
    if (glide && Math.abs(glide.to - to) < 1) return;
    if (Math.abs(to - current) > 1) { glideTo(to); return; }
  }
  if (glide) return; // free nudges never fight a glide in progress
  const destination = clamp(pose ?? wheelRun.projected);
  // A tail of same-direction trackpad events cannot pull the interpolator
  // back from a pose already selected earlier in the run.
  target = way === 1 ? Math.max(target, destination) : Math.min(target, destination);
  wheeling = Math.abs(target - current) > 0.01;
}

function onNativeScroll() {
  // Nothing of ours is moving the page (a finger, a resting wheel, a phone): nothing to resync. The position is not
  // read then: this listener runs after the scenes' own scroll listeners, and its read forced a style and layout
  // pass of its own on every scroll frame (≈ 10 ms of a 50 ms frame on a small phone at CPU ×6, 7 Dec).
  if (!wheeling && !glide && !wheelRun && !tween) return;
  if (Math.abs(window.scrollY - written) <= 1.5) return;
  // Keyboard, scrollbar, touch, find-in-page, a script… resync silently.
  if (!tween) {
    wheeling = false;
    wheelRun = null;
    glide = null;
    current = target = window.scrollY;
  }
}

/** Installs the scroller once (SmoothScroll component does it). Safe to call repeatedly. */
export function initSmoothScroll() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const motion = window.matchMedia(MQ.motion);
  const fine = window.matchMedia(MQ.fine);
  const configure = () => {
    enabled = motion.matches && fine.matches;
    document.documentElement.toggleAttribute("data-smooth", enabled);
    wheeling = false;
    glide = null;
    wheelRun = null;
    current = target = lastY = window.scrollY;
  };
  configure();
  motion.addEventListener("change", configure);
  fine.addEventListener("change", configure);
  window.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("scroll", onNativeScroll, { passive: true });
  // A key that scrolls (Tab to a control below, arrows, Page, Space, Home, End): the native scroll wins on that
  // frame; the smoother never eases against it, so a focused control is never left off-screen.
  window.addEventListener("keydown", event => {
    if (!wheeling && !tween && !wheelRun && !glide) return;
    if (!/^(Tab|ArrowUp|ArrowDown|PageUp|PageDown|Home|End| |Spacebar)$/.test(event.key)) return;
    tween?.kill();
    tween = null;
    wheeling = false;
    wheelRun = null;
    glide = null;
    current = target = window.scrollY;
  }, { capture: true });
  window.addEventListener("resize", () => { wheelRun = null; target = clamp(target); }, { passive: true });
  window.addEventListener("touchstart", () => { wheelRun = null; wheeling = false; glide = null; }, { passive: true });
  onScrollClaim(owner => {
    if (owner === "wheel") return;
    wheelRun = null;
    wheeling = false;
    glide = null;
  });
  gsap.ticker.add(tick);
  installTempo();
}

/** True when wheel smoothing is active (fine pointer + motion allowed). */
export const isSmoothScrolling = () => enabled;

/** Subscribe to scroll state (y, velocity, direction, progress). Returns an unsubscribe. */
export function onScroll(fn: Listener) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** Live state without subscribing. */
export const getScroll = (): ScrollState => {
  const max = typeof window === "undefined" ? 0 : maxScroll();
  const y = typeof window === "undefined" ? 0 : window.scrollY;
  return { y, velocity, direction, progress: max ? y / max : 0 };
};

function focusTarget(el: Element | null) {
  if (!(el instanceof HTMLElement)) return;
  if (!el.matches("a[href],button,input,textarea,select,[tabindex]")) el.setAttribute("tabindex", "-1");
  el.focus({ preventScroll: true });
}

/* One programmatic writer at a time. Several controllers may glide the page (the carousel's travel and drag in
   Galerie, an anchor glide here): the one that starts announces itself and the others stand down, so two glides never
   write the scroll position on the same frame. (The home reel listens too: its scene follows the hand's and an
   anchor's glides without the scroll's top speed, homeReel.ts.) */
const claims = new Set<(owner: string) => void>();
export function claimScroll(owner: string) { claims.forEach(fn => fn(owner)); }
export function onScrollClaim(fn: (owner: string) => void) {
  claims.add(fn);
  return () => { claims.delete(fn); };
}

function emitCut(to: number) {
  window.dispatchEvent(new CustomEvent("mm:cut", { detail: { to } }));
}

let veil: HTMLDivElement | null = null;
function getVeil() {
  if (!veil) {
    veil = document.createElement("div");
    veil.className = "mm-veil";
    veil.setAttribute("aria-hidden", "true");
    document.body.append(veil);
  }
  return veil;
}

/** The ground the visitor lands on (direction §5.2 H15): porcelain, night or red, from the nearest data-hour. */
function groundOf(el: Element | null, destination: number): "jour" | "nuit" | "laque" {
  let ground = el?.closest("[data-hour]")?.getAttribute("data-hour") ?? null;
  if (!ground) {
    // The last section root whose top is above the destination.
    let best = -Infinity;
    document.querySelectorAll<HTMLElement>("body [data-hour]").forEach(root => {
      const top = root.getBoundingClientRect().top + window.scrollY;
      if (top <= destination + 1 && top > best) { best = top; ground = root.getAttribute("data-hour"); }
    });
  }
  return ground === "nuit" ? "nuit" : ground === "laque" ? "laque" : "jour";
}

/**
 * Where elements sit in the document flow. A section that receded under a later sheet is sticky (stuck at its
 * bottom) and scaled, and a depth plane is translated: both report where they are drawn, not where they live.
 * Their sticky offsets and transforms are lifted for one synchronous measure (no frame is painted in between). Every
 * element's are lifted at once: a sticky offset or a transform moves only what it draws, never the flow nor another
 * element's place in it, so the page is laid out once for the whole list (« Le fil » measured the home's chapters
 * one by one, two layouts each: ~100 ms on a laptop, right after a route).
 */
function flowTops(els: readonly Element[]) {
  const lift: [HTMLElement, boolean][] = [];
  const seen = new Set<Element>();
  // every style is read before any is written
  for (const el of els) {
    for (let n = el instanceof HTMLElement ? el : el.parentElement; n && n !== document.body && !seen.has(n); n = n.parentElement) {
      seen.add(n);
      const cs = getComputedStyle(n);
      const sticky = cs.position === "sticky";
      if (sticky || cs.transform !== "none") lift.push([n, sticky]);
    }
  }
  const saved = lift.map(([n, sticky]) => {
    const css = n.style.cssText;
    if (sticky) { n.style.position = "relative"; n.style.top = "auto"; n.style.bottom = "auto"; }
    n.style.transform = "none";
    return css;
  });
  const tops = els.map(el => el.getBoundingClientRect().top + window.scrollY);
  for (let i = lift.length - 1; i >= 0; i--) lift[i][0].style.cssText = saved[i];
  return tops;
}

/** What a landing adds to the flow top of its target (see landingOf). Read before anything is lifted. */
function roomOf(el: Element, offset?: number) {
  const room = offset ?? (el.matches("[data-section]") ? 0 : headerOffset());
  const overlap = el.matches("#etudes[data-nuit=pilote]") ? Math.max(0, -parseFloat(getComputedStyle(el).marginTop) || 0) : 0;
  // « Études de création » opens on its dusk (Gallery.tsx, « La nuit tombe »): it is reached on its head, in the night,
  // the header's room above it
  const head = el.matches("#etudes") ? el.querySelector<HTMLElement>(".ev-tete") : null;
  const dusk = head ? Math.max(0, head.offsetTop - headerOffset()) : 0;
  return room + overlap + dusk;
}

/**
 * Where scrollToTarget(el) lands. A home section root (a full-bleed sheet: « Trois études », the red room) lands on
 * its own top edge, never with a sliver of the section it covered left under the header; other targets leave the
 * header room. Reads layout: call it when the page is measured, never on a scroll frame.
 */
export function landingOf(el: Element, offset?: number) {
  return landingsOf([el], offset)[0];
}

/** landingOf for several targets at once, the page laid out once for all of them (flowTops). */
export function landingsOf(els: readonly Element[], offset?: number) {
  const rooms = els.map(el => roomOf(el, offset));
  const tops = flowTops(els);
  return tops.map((top, i) => clamp(top + rooms[i]));
}

/**
 * Scroll to an element, a selector ("#ateliers"), or a number.
 * Respects reduced motion (jumps), leaves the header room by default, and cuts through long distances.
 */
export function scrollToTarget(to: Element | string | number, options: ScrollToOptions = {}) {
  if (typeof window === "undefined") return;
  const el = typeof to === "string" ? document.querySelector(to) : to instanceof Element ? to : null;
  if (typeof to !== "number" && !el) return;
  const destination = el ? landingOf(el, options.offset) : clamp((to as number) + (options.offset ?? 0));
  const shouldFocus = options.focus ?? Boolean(el);
  tween?.kill();
  tween = null;
  wheeling = false;
  wheelRun = null;
  glide = null;
  if (!options.immediate) claimScroll("anchor");
  const reduce = !window.matchMedia(MQ.motion).matches;
  const distance = Math.abs(destination - window.scrollY);
  const finish = () => { if (shouldFocus) focusTarget(el); options.onComplete?.(); };

  if (options.immediate && options.settle === "scroll") {
    write(destination);
    current = target = destination;
    if (distance > window.innerHeight) emitCut(destination);
    return;
  }
  if (options.immediate || reduce) {
    write(destination);
    current = target = destination;
    ScrollTrigger.update();
    if (distance > window.innerHeight) emitCut(destination);
    finish();
    return;
  }

  const cut = options.cut ?? "auto";
  if (cut === true || (cut === "auto" && distance > window.innerHeight * 2)) {
    const v = getVeil();
    v.dataset.ground = groundOf(el, destination);
    gsap.killTweensOf(v);
    gsap.timeline()
      .set(v, { display: "block" })
      .fromTo(v, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35, ease: EASE.in })
      .add(() => {
        write(destination);
        current = target = destination;
        ScrollTrigger.update();
        emitCut(destination);
        requestAnimationFrame(() => requestAnimationFrame(() => {
          arrive?.(1);
          gsap.to(v, { autoAlpha: 0, duration: 0.45, ease: EASE.out, onComplete: () => { v.style.display = "none"; } });
          finish();
        }));
      });
    return;
  }

  const duration = options.duration ?? Math.min(1.4, Math.max(0.9, distance / 2400));
  const proxy = { y: window.scrollY };
  tween = gsap.to(proxy, {
    y: destination, duration, ease: EASE.inOut,
    onUpdate: () => { current = target = proxy.y; write(proxy.y); },
    onComplete: () => { tween = null; finish(); },
    onInterrupt: () => { tween = null; },
  });
  // A user touch interrupts the programmatic scroll.
  const cancel = () => { tween?.kill(); tween = null; };
  window.addEventListener("touchstart", cancel, { once: true, passive: true });
}

/** Freeze page scrolling (menus, modals). Calls are counted; pair each with unlockScroll(). */
export function lockScroll() {
  locked += 1;
  tween?.kill();
  tween = null;
  wheeling = false;
  wheelRun = null;
  glide = null;
  if (typeof document !== "undefined" && locked === 1) {
    // A classic (space-taking) scrollbar keeps its gutter while locked, so the page never jumps sideways.
    const html = document.documentElement;
    html.setAttribute("data-scroll-locked", window.innerWidth - html.clientWidth > 0 ? "gutter" : "");
  }
}
export function unlockScroll() {
  locked = Math.max(0, locked - 1);
  if (!locked && typeof document !== "undefined") {
    document.documentElement.removeAttribute("data-scroll-locked");
    current = target = window.scrollY;
  }
}
