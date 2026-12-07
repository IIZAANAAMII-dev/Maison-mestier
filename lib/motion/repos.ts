// « Le repos »: the life of a page once the visitor stops (direction §9.11 « something draws, moves or breathes in
// every screen », §9.4 « le souffle des plans », §9.14 the grammar). Owner: foundations.
//
// The site is driven by the scroll. Without this, every screen freezes into a photograph the moment the wheel or
// the thumb rests (the empty-screen audit: 98 % of desktop stops changed no pixel). When the visitor rests:
//   - the far planes breathe: P−3 4 px, P−2 3 px, P−1 2 px (phones × .75), vertical only, on a main period of
//     9 / 8 / 7 s plus a golden-ratio partial, so the motion is eased and never repeats visibly; the far plane
//     leads and the subject follows, which keeps the depth relation (the window light in the fond drifts against the
//     stand, slowest of all). Never text, never P0, never near planes, never a drawing, never a tilt or a sway;
//   - html[data-repos] is set, so CSS can let a light layer drift very slowly ([data-lumiere], app/globals.css);
//   - a photograph held in a clipping frame breathes (a 1.2 % push and back, 9 s each way): Media frames by CSS,
//     any other framed picture of an interior page is found and marked data-souffle here (marquer());
//   - the drawings in view have already finished their stroke (the library plays once when it enters): they rest.
// The breath fades in over ≈ 3 s from the first second of rest (it starts from zero, so nothing jumps) and fades
// out in ≈ .4 s on the first scroll, under the motion of the scroll itself. It never runs while a route covers the
// page, the menu or a dialog holds the scroll, the intro plays, or the tab is hidden. Reduced motion: never.
//
//   installRepos()                 once (lib/motion/depth installs it before its own ticker)
//   reposLevel()                   0 → 1, the eased amount of rest this frame
//   respiration(depth, tMs, mobile) the breath of a plane in px at time t (× reposLevel() is applied by the caller)
//   onRepos(fn)                    fn(resting) when the visitor starts or stops resting; returns an unsubscribe
// Owners who drive their own planes (a pinned film) add `reposLevel() * respiration(depth, now)` to a far plane's y.
import { gsap } from "./gsap";
import { MQ } from "./tokens";
import { basePath } from "../maison";

/** The visitor rests once nothing has scrolled for this long. */
const REST_AFTER = 900;
/** Fade-in and fade-out time constants of the breath (ms). */
const TAU_IN = 1000;
const TAU_OUT = 150;

let installed = false;
let allowed = false;
let resting = false;
let level = 0;
let lastY = -1;
let lastMove = 0;
const listeners = new Set<(resting: boolean) => void>();

/** Amplitude (px) and main period (ms) of a plane's breath; 0 for P0 and near planes. */
export const RESPIRATION = {
  amp: (depth: number, mobile = false) => {
    if (depth >= 0) return 0;
    const a = Math.min(1, -depth / 3);
    return (1 + 3 * a) * (mobile ? 0.75 : 1); // −3: 4 · −2: 3 · −1: 2 · −.5: 1.5
  },
  period: (depth: number) => 6000 + 3000 * Math.min(1, Math.max(0, -depth / 3)), // −3: 9 s · −2: 8 s · −1: 7 s
} as const;

const TAU = Math.PI * 2;
const PHI = 1.618034;

/** The breath of a plane at time tMs, in px (positive = down). Scale it by reposLevel(). */
export function respiration(depth: number, tMs: number, mobile = false) {
  const amp = RESPIRATION.amp(depth, mobile);
  if (!amp) return 0;
  const p = RESPIRATION.period(depth);
  const phase = depth * 0.9; // the far plane leads, the subject follows
  const v = 0.66 * Math.sin((TAU * tMs) / p + phase) + 0.34 * Math.sin((TAU * tMs) / (p * PHI) + 1.3 + phase * 0.6);
  return amp * v;
}

export const reposLevel = () => level;
export const isResting = () => resting;

export function onRepos(fn: (resting: boolean) => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

function blocked() {
  const h = document.documentElement;
  return document.hidden
    || h.hasAttribute("data-scroll-locked")
    || h.hasAttribute("data-curtain")
    || h.hasAttribute("data-vt")
    || h.hasAttribute("data-route")
    || h.getAttribute("data-intro") === "playing";
}

/* A photograph held in a clipping frame breathes at rest without its owner writing anything: when the visitor rests,
   the pictures near the viewport that fill a frame which clips them are marked data-souffle (app/globals.css: a push
   of 1.2 % and back on `scale`, 9 s each way; the frame never moves, nothing spills). Left alone: the home (its
   sections are films, their owners use reposLevel()), anything on a depth plane (it breathes with its plane), a
   frame carrying annotations, a canvas or a video registered to the picture, small pictures, and [data-souffle="0"]. */
const marked = new WeakSet<HTMLImageElement>();
function marquer() {
  const here = window.location.pathname.replace(/\/+$/, "");
  if (here === basePath.replace(/\/+$/, "")) return;
  const vh = window.innerHeight;
  document.querySelectorAll<HTMLImageElement>("main img").forEach(img => {
    if (marked.has(img)) return;
    const r = img.getBoundingClientRect();
    if (r.bottom < -vh * 0.5 || r.top > vh * 1.5) return; // the others when they come near
    marked.add(img);
    if (r.width < 200 || r.height < 140 || img.hasAttribute("data-souffle")) return;
    if (img.closest('[data-souffle="0"], [data-depth-scene], .pin-spacer')) return;
    if (getComputedStyle(img).objectFit !== "cover") return;
    let frame: HTMLElement | null = null;
    for (let n = img.parentElement, k = 0; n && k < 7 && n.tagName !== "MAIN"; n = n.parentElement, k++) {
      const cs = getComputedStyle(n);
      if (/hidden|clip/.test(cs.overflowX + cs.overflowY) || cs.clipPath !== "none") { frame = n; break; }
    }
    if (!frame) return;
    const f = frame.getBoundingClientRect();
    // the picture fills its frame (so the push never shows an edge) and the frame is its own (not a whole section)
    if (r.left > f.left + 1 || r.top > f.top + 1 || r.right < f.right - 1 || r.bottom < f.bottom - 1) return;
    if (f.width * f.height < r.width * r.height * 0.6) return;
    if (frame.querySelector(".mmg-annot, [data-annotation], .annotation, video, canvas:not(.mm-releve)")) return;
    img.setAttribute("data-souffle", "");
  });
}

/* The rest's own CSS animations (the light layers, the pictures' breath, the drawings' ink, the lacquer's and the
   project room's pools of light) run only where they can be seen: each host carries data-repos-vu while it is within
   a tenth of a screen of the view, and the CSS runs them on html[data-repos] AND [data-repos-vu]. (7 Dec. 2026: one
   pool of light left running below the fold kept a resting phone's main thread busy 7.3 % of the time instead of
   3 %; an animation nobody sees still costs every frame.) Hosts rendered later are taken at the next rest. */
const REST_HOSTS = "[data-lumiere], .etudes-light__lamp, [data-souffle], .mmg-media, svg.dessin, .projet-lumiere, .ws-action__sheen";
let vu: IntersectionObserver | null = null;
const veilles = new Set<Element>();
function veiller() {
  if (typeof IntersectionObserver === "undefined") {
    document.querySelectorAll(REST_HOSTS).forEach(el => el.setAttribute("data-repos-vu", ""));
    return;
  }
  vu ??= new IntersectionObserver(entries => {
    for (const e of entries) e.target.toggleAttribute("data-repos-vu", e.isIntersecting);
  }, { rootMargin: "10% 0px" });
  veilles.forEach(el => { if (!el.isConnected) { vu!.unobserve(el); veilles.delete(el); } });
  document.querySelectorAll(REST_HOSTS).forEach(el => { if (!veilles.has(el)) { veilles.add(el); vu!.observe(el); } });
}

function setResting(v: boolean) {
  if (v === resting) return;
  resting = v;
  if (v) { marquer(); veiller(); }
  if (v) document.documentElement.setAttribute("data-repos", "");
  else document.documentElement.removeAttribute("data-repos");
  listeners.forEach(fn => fn(v));
}

function tick(_time: number, deltaMs: number) {
  const now = performance.now();
  const y = window.scrollY;
  if (lastY < 0 || Math.abs(y - lastY) > 0.5) lastMove = now;
  lastY = y;
  setResting(allowed && now - lastMove > REST_AFTER && !blocked());
  const target = resting ? 1 : 0;
  if (level === target) return;
  const dt = Math.min(deltaMs, 64);
  level += (target - level) * (1 - Math.exp(-dt / (target > level ? TAU_IN : TAU_OUT)));
  if (Math.abs(target - level) < 0.002) level = target;
}

/** Installed once (lib/motion/depth calls it before adding its own ticker, so planes read this frame's level). */
export function installRepos() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const motion = window.matchMedia(MQ.motion);
  const configure = () => {
    allowed = motion.matches;
    if (!allowed) { setResting(false); level = 0; }
  };
  configure();
  motion.addEventListener("change", configure);
  // A touch or a wheel ends the rest at once, before the page has moved (native momentum starts a frame later).
  const wake = () => { lastMove = performance.now(); };
  window.addEventListener("wheel", wake, { passive: true });
  window.addEventListener("touchstart", wake, { passive: true });
  window.addEventListener("keydown", e => { if (/^(Arrow|Page|Home|End| )/.test(e.key)) wake(); }, { passive: true });
  window.addEventListener("resize", wake, { passive: true });
  document.addEventListener("visibilitychange", wake);
  gsap.ticker.add(tick);
}
