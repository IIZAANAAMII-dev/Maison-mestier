// « Trois sols » (direction §3.1, §4.0): the light watcher.
//
// Section and page roots declare data-hour="jour | nuit | laque" (porcelain or day, graphite night, Maison
// red lacquer). The watcher measures their in-flow document tops on refresh (never per frame) and, as the
// page scrolls, takes the last root whose top has passed the viewport centre line. The ground is written on
// <html> (html[data-hour]); app/globals.css maps it to the header tone and to --focus.
// Scenes that change ground inside themselves call forceHeaderTone() on the exact frame (lib/motion/route).
import { ScrollTrigger } from "./gsap";
import { onScroll } from "./scroll";

export type Ground = "jour" | "nuit" | "laque";
/** The ground of a section (data-hour keeps its v3 name; its values are the three grounds). */
export type Hour = Ground;
export const HOURS: Ground[] = ["jour", "nuit", "laque"];

/** One of the three grounds, or null when the value is not one. */
export function groundOf(value: string | null | undefined): Ground | null {
  return value && (HOURS as string[]).includes(value) ? (value as Ground) : null;
}

/** The header tone a ground asks for: ink on day, light text on night and on lacquer. */
export const toneOfGround = (g: Ground): "light" | "dark" => (g === "jour" ? "dark" : "light");

type Mark = { top: number; ground: Ground };

let installed = false;
let marks: Mark[] = [];
let current: Ground | null = null;

function inFlowTop(el: Element) {
  // A sticky element (the colophon) reports its stuck position: take where it starts in flow.
  if (getComputedStyle(el).position === "sticky") {
    const prev = el.previousElementSibling;
    if (prev) return prev.getBoundingClientRect().bottom + window.scrollY;
  }
  const rect = el.getBoundingClientRect();
  const spacer = el.closest(".pin-spacer");
  const pinned = spacer?.firstElementChild as HTMLElement | null;
  if (spacer && pinned && pinned !== el && pinned.contains(el) && getComputedStyle(pinned).position === "fixed") {
    return spacer.getBoundingClientRect().top + window.scrollY + (rect.top - pinned.getBoundingClientRect().top);
  }
  return rect.top + window.scrollY;
}

function measure() {
  if (typeof document === "undefined") return;
  marks = Array.from(document.querySelectorAll<HTMLElement>("body [data-hour]"))
    .filter(el => el.getClientRects().length > 0)
    .map(el => ({ el, ground: groundOf(el.getAttribute("data-hour")) }))
    .filter((m): m is { el: HTMLElement; ground: Ground } => m.ground !== null)
    .map(m => ({ top: inFlowTop(m.el), ground: m.ground }));
  if (!marks.length) marks.push({ top: 0, ground: "jour" });
  marks.sort((a, b) => a.top - b.top);
  update();
}

function held() {
  const h = document.documentElement;
  return h.hasAttribute("data-curtain") || h.hasAttribute("data-vt");
}

function update() {
  if (!marks.length || held()) return;
  const line = window.scrollY + window.innerHeight * 0.5;
  let ground: Ground = marks[0].ground;
  for (const m of marks) {
    if (m.top > line) break;
    ground = m.ground;
  }
  if (ground !== current) setHour(ground);
}

/** The browser bar takes the ground (§9.10 #24): porcelain, graphite, oxblood. */
const THEME: Record<Ground, string> = { jour: "#F6F3ED", nuit: "#0E0E10", laque: "#3F110E" };
function themeColor(ground: Ground) {
  const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
  metas.forEach(m => { if (m.content !== THEME[ground]) m.content = THEME[ground]; });
}

/** Set the ground on <html>. instant: no .45 s tone tween (under a curtain, at load). Accepts v3 hour names. */
export function setHour(hour: Hour, options: { instant?: boolean } = {}) {
  if (typeof document === "undefined") return;
  const ground = groundOf(hour) ?? "jour";
  const h = document.documentElement;
  current = ground;
  themeColor(ground);
  if (options.instant) {
    h.setAttribute("data-hour-instant", "");
    h.setAttribute("data-hour", ground);
    requestAnimationFrame(() => requestAnimationFrame(() => h.removeAttribute("data-hour-instant")));
  } else h.setAttribute("data-hour", ground);
}
export const getHour = (): Ground | null => current;

/** Re-measure the grounds (after a route change or a layout change). instant: no tween. */
export function refreshLight(options: { instant?: boolean } = {}) {
  if (!installed) return;
  const h = document.documentElement;
  if (options.instant) { current = null; h.setAttribute("data-hour-instant", ""); }
  measure();
  if (options.instant) requestAnimationFrame(() => requestAnimationFrame(() => h.removeAttribute("data-hour-instant")));
}

/** Installed once by components/global/SmoothScroll. */
export function installLight() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const h = document.documentElement;
  h.setAttribute("data-hour-instant", "");
  measure();
  requestAnimationFrame(() => requestAnimationFrame(() => h.removeAttribute("data-hour-instant")));
  onScroll(() => update());
  ScrollTrigger.addEventListener("refresh", measure);
  window.addEventListener("resize", () => measure(), { passive: true });
  window.addEventListener("mm:depth-refresh", () => measure());
  window.addEventListener("mm:intro-done", () => update());
  window.addEventListener("mm:curtain-lift", () => measure());
}
