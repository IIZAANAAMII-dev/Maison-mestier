// « Les plans »: the depth engine (direction §2.10, study-transitions §1.4). The iPhone-wallpaper feel:
// planes at different depths travel at different speeds under the scroll; the pointer only drifts them a
// few pixels; nothing ever tilts, rotates, sways or skews.
//
// Declarative contract, used by every section:
//   <section data-depth-scene="pointer">          "" = scroll only · "pointer" = + pointer drift · "pin" = owner feeds progress
//     <div data-depth="-3">…</div>                 P−3 lointain … P+2.5 l’air (decimals allowed)
//     <div class="frame" data-depth-frame>          clipped frame: its layers get overscan so edges never show
//       <img data-depth="-1" …/>
//     </div>
//     <h2 data-depth="0" data-depth-text>…</h2>      reading text: translation only, never scaled
//   </section>
//   data-depth-anchor="top" on the first scene of a page: p = 0 at scroll 0 (its designed still is frame one).
//   data-depth-haze="porcelain" | "night" on a (positioned) layer: a flat overlay of that ground, .14 at −1,
//   .38 at −2 and beyond (a depth cue; never filter: blur).
// A depth layer is a WRAPPER: never put data-depth on an element another script transforms. Nest instead.
//
// Progress p: −1 when the scene’s top meets the viewport bottom, 0 when centres meet, +1 when its bottom
// meets the viewport top (anchored scenes: 0 at their top, 1 at their bottom). Pin scenes:
//   const d = depthScene(el, { mode: "pin" }); d.setProgress(p);
// Maths per layer: q = p + sign(p)·smoothstep(.35, 1, |p|)·1.3 (near planes leave first and arrive last),
// y = −depth·q·U, scale = base·(1 + clamp(depth·q·D, 0, cap)) (never on text, never < 1); pointer drift per
// plane P−3 0 · P−2 2 · P−1 3 · P+1.5 4 · P+2.5 6 px (y × .75), lerp .06, ≤ 6 px, none on touch, none on text. U and D are the CSS tokens --plan-u / --plan-dolly
// (clamp(22px, 4vh, 40px) · .014 desktop, 2.6vh · .010 mobile).
// One gsap.ticker callback, after the smooth scroller’s write; scenes measured on refresh only; an
// IntersectionObserver (25 % margin) activates scenes. Reduced motion: no transform at all.
// Debug: ?plans outlines every layer with its depth.
//
// « Le repos » (lib/motion/repos.ts): once the visitor rests, the far planes (depth < 0) breathe a few pixels on a
// slow, never-repeating period, translation only; never text, a drawing, P0 or the near planes.
// data-depth-repos="0" on a scene turns the breath off there.
// A drawing on a plane (an <svg>, or a layer holding the house drawings) is translated, never scaled: its labels keep
// 12 px, its pointer drift stays ≤ 2 px, and it rests (no breath).
import { gsap, ScrollTrigger } from "./gsap";
import { MQ } from "./tokens";
import { initSmoothScroll, registerArrival } from "./scroll";
import { installRepos, reposLevel, respiration } from "./repos";

type Layer = {
  el: HTMLElement;
  depth: number;
  text: boolean;
  /** An SVG layer or a layer holding drawings: translated only (never scaled), drift ≤ 2 px, no breath. */
  dessin: boolean;
  frame: HTMLElement | null;
  /** Overscan scale for framed layers (1 otherwise). */
  base: number;
  /** Max |ty| a framed layer may travel before its edge would show (Infinity otherwise). */
  room: number;
  tx: number; ty: number; ts: number;
  /** « Le souffle »: the displayed scroll travel of a far plane, which follows its target with a lag. */
  sy: number | null;
};
type SceneMode = "" | "pointer" | "pin";
type Scene = {
  el: HTMLElement;
  mode: SceneMode;
  pointer: boolean;
  anchorTop: boolean;
  top: number;
  height: number;
  layers: Layer[];
  visible: boolean;
  pin: number;
  /** data-depth-souffle="0": no differential settle in this scene. */
  souffle: boolean;
  /** data-depth-repos="0": the far planes of this scene do not breathe at rest. */
  repos: boolean;
};
export type DepthHandle = {
  /** Pin scenes: feed p ∈ [−1, 1] from your ScrollTrigger onUpdate (p = 0 is the resting composition). */
  setProgress: (p: number) => void;
  /** Re-measure this scene (after you changed its layout). */
  refresh: () => void;
  /** Unregister (on unmount). Transforms are cleared. */
  destroy: () => void;
};

const scenes = new Map<HTMLElement, Scene>();
const pinned = new Map<HTMLElement, { pointer: boolean; p: number }>();
let installed = false;
let enabled = false;   // motion allowed
let fine = false;      // fine pointer + motion: drift
let U = 30;
let D = 0.014;
let px = 0, py = 0, tpx = 0, tpy = 0;
let arrival = { a: 0, dir: 1 as 1 | -1 };
let arrivalTween: gsap.core.Tween | null = null;
let io: IntersectionObserver | null = null;
let probe: HTMLDivElement | null = null;
let rescanTimer = 0;
let signature = "";

const DRIFT_MAX = 6;

/* « Le souffle des plans » (§9.4, ideas-motion §1.3): when the scroll stops, the near planes stop with it and the far
   ones finish their travel a fraction later, like the iPhone wallpaper. τ per plane: P−3 160 ms, P−2 110 ms,
   P−1 60 ms; 0 for text, P0 and the near planes (they lead and stay locked). The lag never exceeds 8 px (phones
   4), so a fling never tears a scene apart. Reduced motion: no planes at all. */
export const SOUFFLE = {
  tau: (d: number) => (d <= -2.5 ? 160 : d <= -1.5 ? 110 : d <= -0.5 ? 60 : 0),
  max: (mobile: boolean) => (mobile ? 4 : 8),
} as const;
/** The same settle for planes a scene drives itself (the stand film): feed the target each frame, get the shown value. */
export function souffle(depth: number, mobile = false) {
  const tau = SOUFFLE.tau(depth), max = SOUFFLE.max(mobile);
  let v: number | null = null;
  return (target: number, dtMs: number) => {
    if (v === null || !tau) return (v = target);
    v += (target - v) * (1 - Math.exp(-Math.min(dtMs, 64) / tau));
    if (v - target > max) v = target + max; else if (target - v > max) v = target - max;
    return v;
  };
}
let lagMax = 8;
let mobile = false;
/** Pointer drift per plane (direction §2.10): P−3 0 · P−2 2 · P−1 3 · P0 0 · P+1.5 4 · P+2.5 6 px (x; y × .75). */
function driftAmp(d: number) {
  const pts: [number, number][] = [[-3, 0], [-2, 2], [-1, 3], [0, 0], [1.5, 4], [2.5, 6]];
  if (d <= -3 || d === 0) return 0;
  if (d >= 2.5) return 6;
  for (let i = 0; i < pts.length - 1; i++) {
    const [d0, a0] = pts[i], [d1, a1] = pts[i + 1];
    if (d >= d0 && d <= d1) return d0 < 0 && d1 === 0 ? a0 * (d / d0) : a0 + ((a1 - a0) * (d - d0)) / (d1 - d0);
  }
  return 0;
}
/** Max growth per plane (direction §2.10): P−3 1.00 · P−2 1.02 · P−1 1.04 · P+1.5 1.04 · P+2.5 1.06. Never below 1:
 * a plane never shrinks under its designed size, so full-bleed layers never show an edge. */
const scaleCap = (d: number) => (d <= -2.5 ? 0 : d <= -1.5 ? 0.02 : d < 0 ? 0.04 : d <= 1.5 ? 0.04 : 0.06);
const clamp = (v: number, a = -1, b = 1) => Math.min(b, Math.max(a, v));
const smoothstep = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** The v4 hand-off curve: beyond |p| > .35 the separation accelerates. */
export const depthQ = (p: number) => p + Math.sign(p) * smoothstep(0.35, 1, Math.abs(p)) * 1.3;

function readUnits() {
  mobile = window.matchMedia(MQ.mobile).matches;
  lagMax = SOUFFLE.max(mobile);
  if (!probe) {
    probe = document.createElement("div");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;width:0;height:var(--plan-u, 30px);top:0;left:0;";
    document.body.append(probe);
  }
  U = probe.getBoundingClientRect().height || 30;
  D = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--plan-dolly")) || 0.014;
}

function docTop(el: HTMLElement) {
  return el.getBoundingClientRect().top + window.scrollY;
}

function ownerScene(layer: HTMLElement) {
  const start = layer.hasAttribute("data-depth-scene") ? layer.parentElement : layer;
  return (start?.closest("[data-depth-scene]") as HTMLElement | null) ?? null;
}

function clearLayer(l: Layer) {
  l.el.style.removeProperty("transform");
  l.el.style.removeProperty("will-change");
  l.tx = l.ty = 0; l.ts = 1; l.sy = null;
}

function hazeOf(depth: number) {
  return depth <= -1.5 ? 0.38 : depth <= -0.5 ? 0.14 : 0;
}

function measureScene(s: Scene) {
  // Layers only are ever transformed by us, never the scene root: measuring the root is safe.
  s.top = docTop(s.el);
  s.height = s.el.offsetHeight || 1;
  for (const l of s.layers) {
    l.base = 1; l.room = Infinity;
    if (l.text || !l.frame) continue;
    const h = l.frame.clientHeight || 1;
    const a = Math.abs(l.depth);
    // A framed picture moves inside its frame: overscan 8 % (up to 10 %: the sources are low-density), and its
    // travel is clamped to what the overscan covers, so an edge never shows and the crop stays honest.
    const need = (2 * a * U + 4) / h;
    l.base = 1 + Math.min(0.1, Math.max(0.08, need));
    l.room = Math.max(0, ((l.base - 1) * h) / 2 - 1);
  }
}

function collect() {
  const found = Array.from(document.querySelectorAll<HTMLElement>("[data-depth-scene]"));
  pinned.forEach((_, el) => { if (!found.includes(el) && el.isConnected) found.push(el); });
  const keep = new Set<HTMLElement>();
  for (const el of found) {
    keep.add(el);
    const attr = (el.getAttribute("data-depth-scene") || "") as SceneMode;
    const pin = pinned.get(el);
    const mode: SceneMode = pin ? "pin" : attr === "pointer" || attr === "pin" ? attr : "";
    const pointer = mode === "pointer" || Boolean(pin?.pointer) || el.hasAttribute("data-depth-pointer");
    const prev = scenes.get(el);
    const layers: Layer[] = Array.from(el.querySelectorAll<HTMLElement>("[data-depth]"))
      .filter(layer => ownerScene(layer) === el)
      .map(layer => {
        const old = prev?.layers.find(l => l.el === layer);
        const frame = layer.closest<HTMLElement>("[data-depth-frame]");
        const depth = parseFloat(layer.getAttribute("data-depth") || "0") || 0;
        if (layer.hasAttribute("data-depth-haze")) layer.style.setProperty("--haze", String(hazeOf(depth)));
        return {
          el: layer,
          depth,
          text: layer.hasAttribute("data-depth-text"),
          dessin: layer instanceof SVGElement || layer.querySelector("svg.dessin") !== null,
          frame: frame && el.contains(frame) ? frame : null,
          base: 1, room: Infinity,
          tx: old?.tx ?? 0, ty: old?.ty ?? 0, ts: old?.ts ?? 1, sy: old?.sy ?? null,
        };
      });
    if (prev) prev.layers.filter(l => !layers.some(n => n.el === l.el)).forEach(clearLayer);
    scenes.set(el, {
      el, mode, pointer, anchorTop: el.getAttribute("data-depth-anchor") === "top",
      top: 0, height: 1, layers, visible: prev?.visible ?? false, pin: pin?.p ?? prev?.pin ?? 0,
      souffle: el.getAttribute("data-depth-souffle") !== "0",
      repos: el.getAttribute("data-depth-repos") !== "0",
    });
    if (!prev) io?.observe(el);
  }
  scenes.forEach((s, el) => {
    if (!keep.has(el)) { s.layers.forEach(clearLayer); io?.unobserve(el); scenes.delete(el); }
  });
  signature = sig();
}

function sig() {
  return document.querySelectorAll("[data-depth-scene]").length + ":" + document.querySelectorAll("[data-depth]").length;
}

function measureAll() {
  if (!installed) return;
  readUnits();
  scenes.forEach(measureScene);
}

/** Re-scan the document for scenes and layers, then measure (route change, late render). */
export function refreshDepth() {
  if (!installed) return;
  collect();
  measureAll();
  if (!enabled) scenes.forEach(s => s.layers.forEach(clearLayer));
}

function progressOf(s: Scene, y: number, vh: number) {
  if (s.mode === "pin") return clamp(s.pin);
  if (s.anchorTop) return clamp((y - s.top) / Math.max(1, s.height), 0, 1);
  return clamp((y + vh / 2 - (s.top + s.height / 2)) / ((vh + s.height) / 2));
}

function tick(_time: number, deltaMs: number) {
  if (!enabled || !scenes.size) return;
  const f = Math.min(deltaMs, 64) / 16.667;
  const k = 1 - Math.pow(1 - 0.06, f);
  px += (tpx - px) * k;
  py += (tpy - py) * k;
  const y = window.scrollY;
  // (7 Dec, « tout le parcours ») the small viewport, steady while a phone folds its toolbars: innerHeight grows then
  // by 56–90 px in a frame, and every plane of the scenes in view jumped with it
  const vh = document.documentElement.clientHeight || window.innerHeight;
  const a = arrival.a;
  const breath = reposLevel();
  const now = breath ? performance.now() : 0;
  for (const s of scenes.values()) {
    if (!s.visible && a === 0) continue;
    const q = depthQ(progressOf(s, y, vh));
    const drift = s.pointer && fine;
    for (const l of s.layers) {
      const d = l.depth;
      const w = clamp((d + 3) / 6, 0, 1);
      // Near planes drift against the pointer, far planes with it: depth read as relation, a few px only.
      const amp = drift && !l.text ? (l.dessin ? Math.min(2, driftAmp(d)) : driftAmp(d)) : 0;
      let dx = -Math.sign(d) * amp * px;
      let dy = -Math.sign(d) * amp * 0.75 * py;
      const m = Math.hypot(dx, dy);
      if (m > DRIFT_MAX) { dx *= DRIFT_MAX / m; dy *= DRIFT_MAX / m; }
      let ty = -d * q * U;
      if (l.room !== Infinity) ty = clamp(ty, -l.room, l.room);
      // The far planes breathe: they follow their scroll travel with a short lag (never text, never near planes).
      const tau = s.souffle && !l.text ? SOUFFLE.tau(d) : 0;
      if (tau && l.sy !== null) {
        let v = l.sy + (ty - l.sy) * (1 - Math.exp(-Math.min(deltaMs, 64) / tau));
        if (v - ty > lagMax) v = ty + lagMax; else if (ty - v > lagMax) v = ty - lagMax;
        if (l.room !== Infinity) v = clamp(v, -l.room, l.room);
        l.sy = v;
        ty = v;
      } else l.sy = ty;
      // « Le repos »: at rest the far planes breathe (the fond and its window light slowest), inside their frame.
      if (breath && d < 0 && !l.text && !l.dessin && s.repos) {
        ty += breath * respiration(d, now, mobile);
        if (l.room !== Infinity) ty = clamp(ty, -l.room, l.room);
      }
      ty += dy;
      // Far planes are a touch larger while the scene arrives and settle to 1 at rest; near planes grow as they pass.
      // Text and drawings are never scaled.
      const flat = l.text || l.dessin;
      let ts = flat ? 1 : l.base * (1 + clamp(d * q * D, 0, scaleCap(d)));
      if (a) {
        ty += a * arrival.dir * 2 * U * w;
        if (!flat) ts *= 1 + a * (arrival.dir > 0 ? 0.04 : -0.03) * w;
      }
      // (at rest the breath moves a far plane ≈ .02 px a frame: it is written in tenths of a pixel, ten to twenty
      // times a second instead of sixty, which no eye sees and a phone's battery does; 7 Dec. 2026)
      if (Math.abs(dx - l.tx) < 0.02 && Math.abs(ty - l.ty) < (breath ? 0.1 : 0.02) && Math.abs(ts - l.ts) < 0.00005) continue;
      l.tx = dx; l.ty = ty; l.ts = ts;
      l.el.style.transform = `translate3d(${dx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${ts.toFixed(5)})`;
    }
  }
}

/**
 * Planes settle after any cover (intro aperture, V03 panel, View Transition, veil): forward arrivals come
 * from slightly closer (near planes up to 1.04, 2 U lower), back arrivals from slightly farther (.97).
 */
export function depthArrival(direction: 1 | -1 = 1, duration = 0.9) {
  if (!installed || !enabled) return;
  arrivalTween?.kill();
  arrival = { a: 1, dir: direction };
  arrivalTween = gsap.to(arrival, { a: 0, duration, ease: "mm-out", onComplete: () => { arrivalTween = null; } });
}

/** Register a scene by hand (pin scenes fed by their owner, or a scene rendered outside the scan). */
export function depthScene(el: HTMLElement, options: { mode?: SceneMode; pointer?: boolean } = {}): DepthHandle {
  const mode = options.mode ?? "pin";
  if (mode === "pin") pinned.set(el, { pointer: Boolean(options.pointer), p: 0 });
  else if (!el.hasAttribute("data-depth-scene")) el.setAttribute("data-depth-scene", mode);
  if (installed) { collect(); const s = scenes.get(el); if (s) { readUnits(); measureScene(s); } }
  return {
    setProgress(p: number) {
      const entry = pinned.get(el);
      if (entry) entry.p = p;
      const s = scenes.get(el);
      if (s) s.pin = p;
    },
    refresh() { const s = scenes.get(el); if (s) { readUnits(); measureScene(s); } },
    destroy() {
      pinned.delete(el);
      const s = scenes.get(el);
      if (s) { s.layers.forEach(clearLayer); io?.unobserve(el); scenes.delete(el); }
    },
  };
}

function setVisible(s: Scene, visible: boolean) {
  if (s.visible === visible) return;
  s.visible = visible;
  if (!enabled) return;
  for (const l of s.layers) {
    if (visible) l.el.style.willChange = "transform";
    else l.el.style.removeProperty("will-change");
  }
}

function debug() {
  if (!/[?&]plans\b/.test(location.search) || document.getElementById("mm-plans-debug")) return;
  const style = document.createElement("style");
  style.id = "mm-plans-debug";
  style.textContent = `[data-depth-scene]{outline:1px dashed #1e6ad6;outline-offset:-1px}
[data-depth]{outline:1px solid #e0442a;outline-offset:-1px}
[data-depth]::before{content:"plan " attr(data-depth);position:absolute;z-index:9999;left:2px;top:2px;padding:1px 4px;background:#e0442a;color:#fff;font:600 10px/1.2 system-ui,sans-serif;pointer-events:none}`;
  document.head.append(style);
}

/** Installed once by components/global/SmoothScroll (after the smooth scroller, so planes never lag a frame). */
export function installDepth() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  initSmoothScroll(); // its ticker callback must run before ours
  installRepos();     // and so must « le repos » (the planes read its level in the same frame)
  registerArrival(depthArrival);
  const motion = window.matchMedia(MQ.motion);
  const finePointer = window.matchMedia(MQ.fine);
  const configure = () => {
    enabled = motion.matches;
    fine = finePointer.matches && motion.matches;
    if (!enabled) scenes.forEach(s => s.layers.forEach(clearLayer));
    else scenes.forEach(s => { if (s.visible) s.layers.forEach(l => { l.el.style.willChange = "transform"; }); });
    if (!fine) { tpx = tpy = 0; }
  };
  configure();
  motion.addEventListener("change", configure);
  finePointer.addEventListener("change", configure);

  io = new IntersectionObserver(entries => {
    for (const e of entries) {
      const s = scenes.get(e.target as HTMLElement);
      if (s) setVisible(s, e.isIntersecting);
    }
  }, { rootMargin: "25% 0px 25% 0px" });

  collect();
  measureAll();
  gsap.ticker.add(tick);

  window.addEventListener("pointermove", event => {
    if (!fine || event.pointerType !== "mouse") return;
    tpx = clamp((event.clientX / window.innerWidth) * 2 - 1);
    tpy = clamp((event.clientY / window.innerHeight) * 2 - 1);
  }, { passive: true });
  // Back to rest in ≈ 1 s when the pointer leaves the window.
  document.documentElement.addEventListener("pointerleave", () => { tpx = 0; tpy = 0; });
  window.addEventListener("blur", () => { tpx = 0; tpy = 0; });
  ScrollTrigger.addEventListener("refresh", measureAll);
  window.addEventListener("resize", measureAll, { passive: true });
  window.addEventListener("mm:depth-refresh", refreshDepth);
  // Late renders (dynamic sections, route content): rescan when the set of scenes or layers changes.
  const mo = new MutationObserver(() => {
    window.clearTimeout(rescanTimer);
    rescanTimer = window.setTimeout(() => { if (sig() !== signature) refreshDepth(); }, 220);
  });
  mo.observe(document.body, { childList: true, subtree: true });
  debug();
}
