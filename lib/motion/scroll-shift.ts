/* « Le glissement natif » (7 Dec, « le scroll en mobile fait bouger les animations »). A phone scrolls the page on its
   compositor, a frame or more ahead of the scripts: anything a script moves to follow the scroll (« La Maison » rising
   at the scroll's speed, the red room held at the top while the pen writes) trails the page and trembles under the
   thumb (measured on the « La Maison » sheet: 17 px behind an ordinary swipe on a fast phone, up to 96 px on a
   mid-range one; screencast against the compositor's own scroll offset, 390 × 844). Where the browser ties animations
   to the scroll, such a shift is declared once instead (its scroll range and its two ends, in px) and the compositor
   moves it in the very frame it scrolls the page (globals.css, [data-scroll-shift]). Each owner checks its shift once
   at rest; should the browser place one anywhere else than the script would, every shift goes back to its script for
   the visit (onScrollShiftLost). */

/** A vertical shift tied to the page's scroll: `a` px at scroll `from`, `b` px at scroll `to`, linear between, or
 *  along a `path`: the share of the way from `a` to `b` done at each of evenly spaced scrolls between (0 and 1 at the
 *  ends, implied): an eased fall, drawn in short straight steps. A path is a shape, not a distance: its keyframes are
 *  written in the element's own ends (--shift-a, --shift-b), so a shift that moves its range or its ends keeps its
 *  rule (a new @keyframes rule is a style pass over the whole page: 24–34 ms on a phone, CPU ×4, 7 Dec).
 *  Outside the range both ends hold (`fill: "both"`), or only the last one (`"forwards"`: before its range the element
 *  is left to its own styles). Never no end at all: an animation with nothing past its range is taken off the
 *  compositor once the scroll has gone past it, and is not given back (measured 7 Dec, a phone, 390 × 844: the red
 *  room, glued to the scroll on its way down, trailed the thumb by up to 116 px back up into its passage). */
export type ScrollShift = {
  from: number; to: number; a: number; b: number; path?: readonly number[]; fill?: "both" | "forwards";
};

let ok: boolean | null = null;
const lost = new Set<() => void>();
const NAMES = ["from", "to", "a", "b", "fill", "name"] as const;
// a path's own keyframes (one rule per element, in a style element of its own; a new rule for a new path, then the
// old one goes: never a frame without one)
const paths = new WeakMap<HTMLElement, { name: string; text: string }>();
let sheet: CSSStyleSheet | null = null;
let seq = 0;

/** The browser ties animations to the scroll, and no shift has been found misplaced in this visit. */
export function scrollShiftOk() {
  if (ok === null) ok = typeof CSS !== "undefined" && CSS.supports?.("animation-timeline: scroll()") === true;
  return ok;
}

const put = (el: HTMLElement, name: string, value: string) => {
  if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value);
};

function dropRule(name: string) {
  if (!sheet) return;
  for (let i = sheet.cssRules.length - 1; i >= 0; i--) {
    const rule = sheet.cssRules[i];
    if (rule instanceof CSSKeyframesRule && rule.name === name) sheet.deleteRule(i);
  }
}

function setPath(el: HTMLElement, s: ScrollShift) {
  const v = [0, ...(s.path ?? []), 1], n = v.length - 1;
  const text = v.map((f, k) => `${((100 * k) / n).toFixed(4)}% { transform: translate3d(0, calc(var(--shift-a) + (var(--shift-b) - var(--shift-a)) * ${f.toFixed(5)}), 0); }`).join(" ");
  const had = paths.get(el);
  if (had?.text === text) return true;
  if (!sheet) {
    const style = document.createElement("style");
    style.setAttribute("data-scroll-paths", "");
    document.head.append(style);
    sheet = style.sheet;
    if (!sheet) return false;
  }
  const name = "mm-scroll-path-" + ++seq;
  try { sheet.insertRule(`@keyframes ${name} { ${text} }`, sheet.cssRules.length); } catch { return false; }
  put(el, "--shift-name", name);
  paths.set(el, { name, text });
  if (had) dropRule(had.name);
  return true;
}

/* The browser gives a shift to the compositor when it is made, or leaves it on the main thread for the rest of the
   visit if the page could not run it there then: a bar given a shift under a scroll lock trailed the thumb by a frame
   and more once the lock let go (measured 7 Dec, a phone, 390 × 844); made again with the page free, it was glued to
   the scroll. So every shift is made again (the same keyframes under another name) once the page is free after an
   arrival or a lock (html[data-arrive], html[data-scroll-locked]). */
let watching = false, remaking = 0;
function remake(el: HTMLElement) {
  if (ok === false || !el.hasAttribute("data-scroll-shift")) return;
  const had = paths.get(el);
  if (!had) {
    put(el, "--shift-name", el.style.getPropertyValue("--shift-name") === "mm-scroll-shift-b" ? "mm-scroll-shift" : "mm-scroll-shift-b");
    return;
  }
  if (!sheet) return;
  const name = "mm-scroll-path-" + ++seq;
  try { sheet.insertRule(`@keyframes ${name} { ${had.text} }`, sheet.cssRules.length); } catch { return; }
  put(el, "--shift-name", name);
  paths.set(el, { name, text: had.text });
  dropRule(had.name);
}
function watch() {
  if (watching || typeof MutationObserver === "undefined") return;
  watching = true;
  const html = document.documentElement;
  const busy = () => html.hasAttribute("data-scroll-locked") || html.hasAttribute("data-arrive");
  let was = busy();
  new MutationObserver(() => {
    const now = busy();
    if (now === was) return;
    was = now;
    cancelAnimationFrame(remaking);
    remaking = 0;
    if (now) return;
    remaking = requestAnimationFrame(() => { remaking = requestAnimationFrame(() => {
      remaking = 0;
      if (!busy()) document.querySelectorAll<HTMLElement>("[data-scroll-shift]").forEach(remake);
    }); });
  }).observe(html, { attributes: true, attributeFilter: ["data-scroll-locked", "data-arrive"] });
}

/** Declares (or updates) `el`'s shift; false where the browser cannot: the caller then keeps moving it by script. */
export function setScrollShift(el: HTMLElement, s: ScrollShift) {
  if (!scrollShiftOk()) return false;
  watch();
  // (the range is written before the attribute: never a frame of the animation over the whole page's scroll)
  put(el, "--shift-from", s.from.toFixed(2) + "px");
  put(el, "--shift-to", Math.max(s.from + 1, s.to).toFixed(2) + "px");
  put(el, "--shift-a", s.a.toFixed(2) + "px");
  put(el, "--shift-b", s.b.toFixed(2) + "px");
  put(el, "--shift-fill", s.fill ?? "both");
  if (s.path?.length) {
    if (!setPath(el, s)) { clearScrollShift(el); return false; }
  } else if (paths.has(el)) {
    el.style.removeProperty("--shift-name");
    dropRule(paths.get(el)!.name);
    paths.delete(el);
  }
  if (!el.hasAttribute("data-scroll-shift")) el.setAttribute("data-scroll-shift", "");
  return true;
}

export function clearScrollShift(el: HTMLElement) {
  el.removeAttribute("data-scroll-shift");
  for (const n of NAMES) el.style.removeProperty("--shift-" + n);
  const had = paths.get(el);
  if (had) { paths.delete(el); dropRule(had.name); }
}

/** The value the shift gives at scroll `y` (what the script would write). */
export function shiftAt(s: ScrollShift, y: number) {
  if (y <= s.from) return s.fill === "forwards" && y < s.from ? 0 : s.a;
  if (y >= s.to) return s.b;
  const path = s.path ?? [], n = path.length + 1;
  const at = (k: number) => k <= 0 ? 0 : k >= n ? 1 : path[k - 1];
  const t = ((y - s.from) / (s.to - s.from)) * n, k = Math.min(n - 1, Math.floor(t));
  return s.a + (s.b - s.a) * (at(k) + (at(k + 1) - at(k)) * (t - k));
}

/** Every owner is told once if the shifts are given back to the scripts (it repaints by script). */
export function onScrollShiftLost(fn: () => void) {
  lost.add(fn);
  return () => { lost.delete(fn); };
}

function giveBack() {
  if (ok === false) return;
  ok = false;
  document.querySelectorAll<HTMLElement>("[data-scroll-shift]").forEach(clearScrollShift);
  lost.forEach(fn => fn());
}

/** Checks `el`'s shift once the page is still (two frames at one scroll: the timeline has been sampled there): its
 *  translateY within 2 px of the script's own value, and its animation running wherever it should act. Only a still
 *  frame inside the range proves the timeline (outside it, a shift that never ran would read the same), so a page
 *  still elsewhere is checked again once the scroll enters the range; a page that keeps moving, a little later (a few
 *  times, then at its next entry). Returns a cancel. */
export function checkScrollShift(el: HTMLElement, s: () => ScrollShift | null, tries = 8): () => void {
  let raf = 0, timer = 0, dead = false, armed = false;
  const inside = (shift: ScrollShift, y: number) => y > shift.from + 1 && y < shift.to - 1;
  const onScroll = () => {
    const shift = s();
    if (!shift || !inside(shift, window.scrollY)) return;
    disarm();
    run(tries);
  };
  const arm = () => { if (!armed) { armed = true; window.addEventListener("scroll", onScroll, { passive: true }); } };
  const disarm = () => { if (armed) { armed = false; window.removeEventListener("scroll", onScroll); } };
  const run = (left: number) => {
    const at = window.scrollY;
    raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => {
      raf = 0;
      const shift = s();
      if (dead || !shift || !scrollShiftOk() || !el.hasAttribute("data-scroll-shift")) return;
      if (window.scrollY !== at) {
        if (left > 1) timer = window.setTimeout(() => run(left - 1), 300);
        else arm();
        return;
      }
      const name = el.style.getPropertyValue("--shift-name") || "mm-scroll-shift";
      const running = el.getAnimations().some(a => (a as CSSAnimation).animationName === name);
      const ty = new DOMMatrixReadOnly(getComputedStyle(el).transform).m42;
      // (a shift that holds only its last end acts from its range on: before it, the browser may leave it off the list)
      const acts = shift.fill !== "forwards" || at >= shift.from;
      if (Math.abs(ty - shiftAt(shift, at)) > 2 || (acts && !running)) { giveBack(); return; }
      if (!inside(shift, at)) arm();
    }); });
  };
  run(tries);
  return () => { dead = true; disarm(); cancelAnimationFrame(raf); window.clearTimeout(timer); };
}
