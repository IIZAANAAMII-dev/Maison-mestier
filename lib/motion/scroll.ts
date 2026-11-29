// A tiny, dependency-free smooth wheel scroller, driven by gsap.ticker.
//
// It never hijacks the document: the window keeps its native scroll position,
// so ScrollTrigger, position: sticky, IntersectionObserver and fragment links all
// keep working with no scrollerProxy. Only mouse-wheel / trackpad deltas are
// interpolated; touch, keyboard, scrollbar drag and find-in-page stay native.
// It is off for reduced motion and on coarse pointers (phones keep native inertia).
import { gsap, ScrollTrigger } from "./gsap";
import { EASE, MQ } from "./tokens";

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
  onComplete?: () => void;
};

const LERP = 9.5; // higher = snappier wheel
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

const maxScroll = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
const clamp = (v: number) => Math.min(maxScroll(), Math.max(0, v));
const write = (y: number) => {
  written = Math.round(y);
  window.scrollTo({ top: y, left: 0, behavior: "instant" as ScrollBehavior });
};

function headerOffset() {
  const head = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--head")) || 4.5;
  const root = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  return -(head * root + 8);
}

function emit() {
  const y = window.scrollY;
  const max = maxScroll();
  const state: ScrollState = { y, velocity, direction, progress: max ? y / max : 0 };
  listeners.forEach(fn => fn(state));
}

function tick(_time: number, deltaMs: number) {
  const dt = Math.min(deltaMs, 64) / 1000;
  if (wheeling && !locked) {
    const k = 1 - Math.exp(-LERP * dt);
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
  if (!enabled || event.ctrlKey || event.defaultPrevented) return;
  if (locked) return; // the page is locked (menu / dialog): let the browser decide
  let dy = event.deltaY;
  if (event.deltaMode === 1) dy *= 16;
  else if (event.deltaMode === 2) dy *= window.innerHeight;
  if (Math.abs(event.deltaX) > Math.abs(dy)) return; // horizontal galleries stay native
  if (scrollableParent(event.target, dy)) return;
  event.preventDefault();
  tween?.kill();
  tween = null;
  if (!wheeling) current = target = window.scrollY;
  target = clamp(target + dy);
  wheeling = true;
}

function onNativeScroll() {
  if (Math.abs(window.scrollY - written) <= 1.5) return;
  // Keyboard, scrollbar, touch, find-in-page, a script… resync silently.
  if (!tween) {
    wheeling = false;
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
    current = target = lastY = window.scrollY;
  };
  configure();
  motion.addEventListener("change", configure);
  fine.addEventListener("change", configure);
  window.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("scroll", onNativeScroll, { passive: true });
  window.addEventListener("resize", () => { target = clamp(target); }, { passive: true });
  gsap.ticker.add(tick);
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

/**
 * Animated scroll to an element, a selector ("#ateliers"), or a number.
 * Respects reduced motion (jumps) and leaves the header room by default.
 */
export function scrollToTarget(to: Element | string | number, options: ScrollToOptions = {}) {
  if (typeof window === "undefined") return;
  const el = typeof to === "string" ? document.querySelector(to) : to instanceof Element ? to : null;
  if (typeof to !== "number" && !el) return;
  const offset = options.offset ?? (el ? headerOffset() : 0);
  const destination = clamp((el ? el.getBoundingClientRect().top + window.scrollY : (to as number)) + offset);
  tween?.kill();
  wheeling = false;
  const reduce = !window.matchMedia(MQ.motion).matches;
  if (options.immediate || reduce) {
    write(destination);
    current = target = destination;
    ScrollTrigger.update();
    options.onComplete?.();
    return;
  }
  const distance = Math.abs(destination - window.scrollY);
  const duration = options.duration ?? Math.min(1.8, Math.max(0.9, distance / 2600));
  const proxy = { y: window.scrollY };
  tween = gsap.to(proxy, {
    y: destination, duration, ease: EASE.inOut,
    onUpdate: () => { current = target = proxy.y; write(proxy.y); },
    onComplete: () => { tween = null; options.onComplete?.(); },
    onInterrupt: () => { tween = null; },
  });
  // A user wheel/touch interrupts the programmatic scroll.
  const cancel = () => { tween?.kill(); tween = null; };
  window.addEventListener("touchstart", cancel, { once: true, passive: true });
}

/** Freeze page scrolling (menus, modals). Calls are counted; pair each with unlockScroll(). */
export function lockScroll() {
  locked += 1;
  tween?.kill();
  tween = null;
  wheeling = false;
  if (typeof document !== "undefined") document.documentElement.setAttribute("data-scroll-locked", "");
}
export function unlockScroll() {
  locked = Math.max(0, locked - 1);
  if (!locked && typeof document !== "undefined") {
    document.documentElement.removeAttribute("data-scroll-locked");
    current = target = window.scrollY;
  }
}
