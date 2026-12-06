// The v4 moves as helpers (direction §5.1, §6.2), lifted from v4/study-transitions prototypes:
//   windowOpen  « ouvrir » / « replier »: a clipped window opens to full bleed, holds, docks (proto-card)
//   recede      « monter »: the section under a rising sheet scales, lifts, rounds and dims (proto-stack)
//   stageLight  T03: the ground mixes in OKLCH over 50 vh around a boundary (proto-colour)
//   litWords    the one lit paragraph: words .18 → 1 under the scroll (proto-colour)
//   sheetFrom   a sheet that grows out of its button (menu M01, dialog D01) (proto-menu)
//   flight      a shared element that flies from one layout to another (dock, L’empreinte) (proto-route)
// Every geometry inside a scrubbed scene is mapped through mm-glide; nothing here animates box-shadow,
// filter or layout. Scrolled helpers use ScrollTrigger with scrub: true (the wheel smoother is the only
// smoothing) and static triggers (never the sticky element itself).
import { gsap, ScrollTrigger } from "./gsap";
import { EASE, MQ, prefersReducedMotion } from "./tokens";
import { coverFit, fullRect, insetFromRect, lerpRect, relativeRect } from "./geometry";
import { forceHeaderTone, type HeaderTone } from "./route";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const glide = (t: number) => (gsap.parseEase(EASE.glide) as (v: number) => number)(clamp01(t));

function cssLength(value: string, fallback: number) {
  if (typeof document === "undefined") return fallback;
  const probe = document.createElement("div");
  probe.style.cssText = `position:absolute;visibility:hidden;pointer-events:none;width:0;height:${value};`;
  document.body.append(probe);
  const h = probe.getBoundingClientRect().height;
  probe.remove();
  return h || fallback;
}

/* ───────────────────────────── windowOpen ───────────────────────────── */

export type WindowOpenOptions = {
  /** The card rect at the start, in viewport coordinates (getBoundingClientRect of a static slot that moves
   * with the window element, e.g. inside the same sticky stage). It is re-expressed in the window’s own box,
   * so it can be measured at any scroll position. */
  card: () => DOMRect;
  /** Optional landing rect (« replier » into the next layout), same convention. Without it the window ends open. */
  back?: () => DOMRect;
  /** [card radius, landing radius] in px (full bleed is always 0). */
  radius: [number, number];
  /** The picture inside the window: it counter-zooms while the window opens. */
  image?: HTMLElement;
  /** Counter-zoom [at the card, at full bleed], e.g. [1.18, 1]. Default [1.12, 1]. */
  zoom?: [number, number];
  /** [open end, hold end] in progress units. Default [.46, .74] (proto-card: open 106, hold 64, back 60 svh). */
  segments?: [number, number];
};

/**
 * « Ouvrir → tenir → replier » on one element (usually a sticky, full-viewport stage), driven by set(p).
 * The window stays circular while it moves (clip-path ignores corner-shape) and carries data-landed on its
 * landing frame so CSS can switch it to .sq on the same frame (no blink).
 *
 *   const w = windowOpen(stage, { card: () => slot.getBoundingClientRect(), radius: [34, 34], image: img });
 *   ScrollTrigger.create({ trigger: track, start: "top top", end: "bottom bottom", scrub: true,
 *     invalidateOnRefresh: true, onRefresh: w.refresh, onUpdate: self => w.set(self.progress) });
 */
export function windowOpen(el: HTMLElement, o: WindowOpenOptions) {
  const [openEnd, holdEnd] = o.segments ?? [0.46, 0.74];
  const zoom = o.zoom ?? [1.12, 1];
  let card: DOMRect | null = null;
  let back: DOMRect | null = null;
  let last = -1;
  let landed = false;

  const measure = () => {
    const box = el.getBoundingClientRect();
    card = relativeRect(o.card(), box);
    back = o.back ? relativeRect(o.back(), box) : null;
  };
  const paint = (p: number) => {
    if (!card) measure();
    const W = el.clientWidth || window.innerWidth;
    const H = el.clientHeight || window.innerHeight;
    const full = fullRect(W, H);
    let rect: DOMRect;
    let radius: number;
    let z: number;
    if (p <= openEnd) {
      const e = glide(p / Math.max(1e-4, openEnd));
      rect = lerpRect(card!, full, e);
      radius = o.radius[0] * (1 - e);
      z = zoom[0] + (zoom[1] - zoom[0]) * e;
    } else if (!back || p <= holdEnd) {
      rect = full; radius = 0; z = zoom[1];
    } else {
      const e = glide((p - holdEnd) / Math.max(1e-4, 1 - holdEnd));
      rect = lerpRect(full, back, e);
      radius = o.radius[1] * e;
      z = zoom[1] + (zoom[0] - zoom[1]) * 0.35 * e;
    }
    el.style.clipPath = radius === 0 && rect.left === 0 && rect.top === 0 && rect.width === W && rect.height === H
      ? "inset(0px round 0px)"
      : insetFromRect(rect, radius, W, H);
    if (o.image) o.image.style.transform = `scale(${z.toFixed(4)})`;
    const nowLanded = back ? p >= 0.999 : p >= openEnd;
    if (nowLanded !== landed) { landed = nowLanded; el.toggleAttribute("data-landed", landed); }
  };
  const onRefresh = () => { measure(); if (last >= 0) paint(last); };
  ScrollTrigger.addEventListener("refresh", onRefresh);

  return {
    set(p: number) { last = clamp01(p); paint(last); },
    refresh() { onRefresh(); },
    landed: () => landed,
    /** Remove the refresh listener and the inline styles. */
    kill() {
      ScrollTrigger.removeEventListener("refresh", onRefresh);
      el.style.removeProperty("clip-path");
      el.removeAttribute("data-landed");
      o.image?.style.removeProperty("transform");
    },
  };
}

/* ─────────────────────────────── recede ─────────────────────────────── */

/**
 * « Monter »: next rises as a sheet over prev (direction §4.0.3). prev sticks by its bottom edge while next
 * travels from the viewport bottom to its top; over that travel prev scales 1 → .95 (mobile .96), lifts
 * −18 px, rounds its bottom corners 0 → --r-xl over the first 35 % and dims 0 → .42 (power1.in) under a
 * night veil (its ::after, see [data-recede] in globals.css). All ease: "none" on the scroll.
 * next should carry the .sheet-rise class (top corners --r-xl, overlap, static e-sheet shadow).
 * Reduced motion: nothing (both stay in flow). Returns a cleanup.
 */
export function recede(prev: HTMLElement, next: HTMLElement, o: { scale?: number; dim?: number; radius?: string } = {}): () => void {
  if (typeof window === "undefined" || prefersReducedMotion()) return () => {};
  const mobile = window.matchMedia(MQ.mobile).matches;
  const scale = o.scale ?? (mobile ? 0.96 : 0.95);
  const dim = o.dim ?? 0.42;
  const lift = mobile ? -12 : -18;
  let radius = 44;
  const place = () => {
    radius = cssLength(o.radius ?? "calc(var(--r-xl) * var(--k, 1))", mobile ? 32 : 44);
    const h = prev.offsetHeight;
    const vh = window.innerHeight;
    // Stuck by the bottom edge: it scrolls normally until its bottom meets the viewport bottom.
    // Inline, so a section's own `position: relative` cannot undo it.
    prev.style.position = "sticky";
    prev.style.zIndex = "0";
    prev.style.top = Math.min(0, vh - h) + "px";
    prev.style.transformOrigin = `50% ${Math.max(0, h - vh / 2)}px`;
  };
  prev.setAttribute("data-recede", "");
  place();
  // The backstage is night (§5.1 « monter », §5.3): while the section recedes, the ground that shows beside it
  // (its parent's) is night, never the page's porcelain, so the receding card reads as set back into the dark
  // rather than as a grey card on white. Only the receding section and the rising sheet are on screen then, and
  // both paint their own ground.
  const stage = prev.parentElement;
  let backstage = false, covering = false, riseP = 0;
  let covered: ScrollTrigger | undefined;
  const setBackstage = (on: boolean) => {
    if (!stage || on === backstage) return;
    backstage = on;
    if (on) stage.style.setProperty("background-color", "var(--night)");
    else stage.style.removeProperty("background-color");
  };
  const state = { s: 1, y: 0, r: 0, d: 0 };
  const write = () => {
    prev.style.transform = state.s === 1 && state.y === 0 ? "" : `translate3d(0, ${state.y.toFixed(2)}px, 0) scale(${state.s.toFixed(4)})`;
    prev.style.setProperty("--recede-dim", state.d.toFixed(3));
    prev.style.clipPath = state.r > 0.1 ? `inset(0 round 0 0 ${state.r.toFixed(1)}px ${state.r.toFixed(1)}px)` : "";
  };
  const st = ScrollTrigger.create({
    trigger: next, start: "top bottom", end: "top top", scrub: true, invalidateOnRefresh: true,
    onRefresh: place,
    onUpdate(self) {
      const p = self.progress;
      state.s = 1 + (scale - 1) * p;
      state.y = lift * p;
      state.r = radius * clamp01(p / 0.35);
      state.d = dim * p * p; // power1.in: the light leaves late
      write();
      riseP = p;
      syncBackstage();
    },
  });
  // Once the sheet has fully passed over it, the receded section stays stuck under the rest of the page: stop
  // painting it (opacity, so it stays in the accessibility tree) until the sheet comes back down.
  covered = ScrollTrigger.create({
    trigger: next, start: "top top-=64", end: "bottom top",
    onToggle: self => {
      covering = self.isActive;
      prev.toggleAttribute("data-recede-covered", self.isActive);
      syncBackstage();
    },
    // a jump over the whole range (a hash, End) changes the progress without a toggle
    onUpdate: () => syncBackstage(),
  });
  // night only while the receding section can be seen: from the first pixel of the rise until the sheet has covered
  // it (never once the sheet has passed: the page's own ground is back for whatever follows)
  function syncBackstage() { setBackstage(riseP > 0.0005 && !covering && (covered?.progress ?? 0) === 0); }
  return () => {
    st.kill();
    covered.kill();
    setBackstage(false);
    prev.removeAttribute("data-recede");
    prev.removeAttribute("data-recede-covered");
    ["position", "z-index", "top", "transform", "transform-origin", "clip-path", "--recede-dim"].forEach(k => prev.style.removeProperty(k));
  };
}

/* ───────────────────────────── stageLight ───────────────────────────── */

/**
 * T03 « la lumière change »: writes --stage on <html> as color-mix(in oklch, to e %, from) while the boundary
 * crosses a band of `span` centred on the viewport middle (default 50vh: top 75 % → top 25 %), e mapped by
 * mm-glide. The header tone flips at 50 % on the exact frame (forceHeaderTone), then is handed back.
 * Both paired sections paint `background: var(--stage)`. Reduced motion: the ground switches at the boundary.
 * from / to: CSS colours (tokens: "var(--night)" or hex). Returns a cleanup.
 * `targets`: where --stage is written (default <html>). Pass the sections that read it: --stage is an inherited
 * custom property, so each write on <html> restyles the whole document (every element, on every frame of the band).
 */
export function stageLight(boundary: HTMLElement, from: string, to: string, o: { span?: string; tone?: [HeaderTone, HeaderTone]; via?: string; targets?: HTMLElement[] } = {}): () => void {
  if (typeof window === "undefined") return () => {};
  const root = document.documentElement;
  const targets = o.targets?.length ? o.targets : [root];
  const reduce = prefersReducedMotion();
  // Reduced motion: no shared light at all. Each section keeps its own ground (their var(--stage, …) fallbacks), so
  // the boundary is a clean edge and no copy ever sits on the other section's ground; the light watcher reads their
  // data-hour for the header.
  if (reduce) { targets.forEach(t => t.style.removeProperty("--stage")); return () => {}; }
  const spanPct = Math.min(100, Math.max(10, parseFloat(o.span ?? "50vh") || 50));
  const start = `top ${50 + spanPct / 2}%`;
  const end = `top ${50 - spanPct / 2}%`;
  // In OKLab (two near-neutral grounds never pass through a hue), on a steep symmetric curve: the mid-greys
  // (e .2 → .8) last 23 % of the span (≈ 11 vh of 50) instead of ≈ 45 %, so the eye meets light, not a grey screen.
  // `via`: the colour of the light at the midpoint (one warm source, study-transitions rule 4): the passing tones
  // read as lit, never as a flat grey screen. Two OKLab segments meet there.
  const via = o.via;
  const mixed = (e: number) => !via
    ? `color-mix(in oklab, ${to} ${(e * 100).toFixed(2)}%, ${from})`
    : e < 0.5 ? `color-mix(in oklab, ${via} ${(e * 200).toFixed(2)}%, ${from})`
    : `color-mix(in oklab, ${to} ${((e - 0.5) * 200).toFixed(2)}%, ${via})`;
  let painted = "";
  const paint = (e: number) => {
    const v = e <= 0 ? from : e >= 1 ? to : mixed(e);
    if (v === painted) return; // a still frame writes nothing (no restyle)
    painted = v;
    targets.forEach(t => t.style.setProperty("--stage", v));
  };
  const K = 6, N = Math.tanh(K / 2);
  const steep = (p: number) => { const t = clamp01(p); return t <= 0 ? 0 : t >= 1 ? 1 : 0.5 + Math.tanh(K * (t - 0.5)) / (2 * N); };
  const tone = (p: number) => { if (o.tone) forceHeaderTone(p >= 0.5 ? o.tone[1] : o.tone[0]); };
  const st = ScrollTrigger.create({
    trigger: boundary, start, end, invalidateOnRefresh: true,
    onUpdate(self) {
      const p = self.progress;
      paint(reduce ? (p >= 0.5 ? 1 : 0) : steep(p));
      tone(p);
    },
    onLeave() { paint(1); if (o.tone) forceHeaderTone(null); },
    onLeaveBack() { paint(0); if (o.tone) forceHeaderTone(null); },
    onEnter() { tone(0); },
    onEnterBack() { tone(1); },
  });
  // Initial ground for a load or a jump past the boundary.
  paint(st.progress >= 1 || st.scroll() > st.end ? 1 : steep(st.progress));
  return () => {
    st.kill();
    targets.forEach(t => t.style.removeProperty("--stage"));
    if (o.tone) forceHeaderTone(null);
  };
}

/* ───────────────────────────── litWords ─────────────────────────────── */

/**
 * The one lit paragraph per page: each word goes from .18 to 1 as set(p) moves 0 → 1 (a soft front two words
 * wide). The words stay real text (one span each, spaces kept), so wrapping and reading are unchanged.
 * Reduced motion: call set(1) once (or never: revert() leaves the text untouched).
 */
export function litWords(el: HTMLElement): { set(p: number): void; revert(): void } {
  const original = el.innerHTML;
  const words: HTMLElement[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  while (walker.nextNode()) texts.push(walker.currentNode as Text);
  for (const text of texts) {
    if (!text.nodeValue || !text.nodeValue.trim()) continue;
    const frag = document.createDocumentFragment();
    for (const part of text.nodeValue.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) { frag.append(document.createTextNode(part)); continue; }
      const span = document.createElement("span");
      span.className = "mm-lit";
      span.textContent = part;
      frag.append(span);
      words.push(span);
    }
    text.replaceWith(frag);
  }
  el.setAttribute("data-lit", "");
  const n = words.length;
  let last = -1;
  const set = (p: number) => {
    const v = clamp01(p);
    if (Math.abs(v - last) < 0.0005) return;
    last = v;
    const front = v * (n + 2);
    for (let i = 0; i < n; i++) {
      const t = clamp01((front - i) / 2);
      words[i].style.opacity = (0.18 + 0.82 * t).toFixed(3);
    }
  };
  set(prefersReducedMotion() ? 1 : 0);
  return {
    set,
    revert() { el.innerHTML = original; el.removeAttribute("data-lit"); },
  };
}

/* ───────────────────────────── sheetFrom ────────────────────────────── */

export type SheetOptions = {
  /** [radius at the button, radius of the sheet] in px. Default [22, 34]. */
  radius?: [number, number];
  /** Contents ([data-sheet-content] inside the sheet) appear once the clip covers this share of the final area. Default .7. */
  contentAt?: number;
  /** Default .8 s. */
  duration?: number;
  /** Default "mm-out" (menu); the dialog uses "mm-sheet". */
  ease?: string;
  /** Selector of the contents revealed after contentAt. Default "[data-sheet-content]". */
  content?: string;
};

function areaTime(ease: (t: number) => number, insets: { t: number; r: number; b: number; l: number }, W: number, H: number, share: number) {
  // First t ∈ [0, 1] at which the clipped area reaches `share` of the full sheet.
  for (let i = 0; i <= 200; i++) {
    const t = i / 200;
    const e = ease(t);
    const w = W - (insets.l + insets.r) * (1 - e);
    const h = H - (insets.t + insets.b) * (1 - e);
    if ((w * h) / (W * H) >= share) return t;
  }
  return 1;
}

/**
 * A sheet that grows out of the button that opens it (menu M01, dialog D01). Paused timeline:
 * play() to open, then close with sheetClose() (contents first, then the sheet), or reverse().
 * The sheet must be laid out at its final rect (visibility hidden at rest). The label "content" marks when
 * the contents may be drawn (never while the sheet is smaller than them): add your own line reveals there.
 */
export function sheetFrom(origin: HTMLElement, sheet: HTMLElement, o: SheetOptions = {}): gsap.core.Timeline {
  const [r0, r1] = o.radius ?? [22, 34];
  const duration = o.duration ?? 0.8;
  const easeName = o.ease ?? EASE.out;
  const contents = Array.from(sheet.querySelectorAll<HTMLElement>(o.content ?? "[data-sheet-content]"));
  const tl = gsap.timeline({
    paused: true,
    onStart: () => { sheet.style.visibility = "visible"; },
    // Landed: drop the clip so nothing inside (a toast in a dialog, a focus ring) is cut by it.
    onComplete: () => { sheet.style.removeProperty("clip-path"); },
    onReverseComplete: () => { sheet.style.visibility = "hidden"; sheet.style.removeProperty("clip-path"); },
  });
  // Contents fade by opacity only: they stay focusable, so a dialog can move focus inside on its first frame.
  if (prefersReducedMotion()) {
    tl.fromTo(sheet, { autoAlpha: 0, clipPath: "none" }, { autoAlpha: 1, duration: 0.25, ease: EASE.ui })
      .set(contents, { opacity: 1 }, 0)
      .addLabel("content", 0);
    return tl;
  }
  const b = origin.getBoundingClientRect();
  const s = sheet.getBoundingClientRect();
  const insets = { t: b.top - s.top, r: s.right - b.right, b: s.bottom - b.bottom, l: b.left - s.left };
  const from = `inset(${insets.t}px ${insets.r}px ${insets.b}px ${insets.l}px round ${r0}px)`;
  const to = `inset(0px 0px 0px 0px round ${r1}px)`;
  const at = areaTime(gsap.parseEase(easeName) as (t: number) => number, insets, s.width, s.height, o.contentAt ?? 0.7) * duration;
  tl.fromTo(sheet, { clipPath: from, autoAlpha: 1 }, { clipPath: to, duration, ease: easeName }, 0)
    .addLabel("content", at);
  if (contents.length) {
    tl.set(contents, { opacity: 0 }, 0)
      .fromTo(contents, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.045, ease: EASE.out, immediateRender: false }, "content");
  }
  return tl;
}

/**
 * The way back for sheetFrom: contents fade out (.18 s mm-in), then the sheet shrinks into its button
 * (.55 s mm-in-out). Reduced motion: a .2 s fade.
 */
export function sheetClose(origin: HTMLElement, sheet: HTMLElement, o: Pick<SheetOptions, "radius" | "content"> = {}): gsap.core.Timeline {
  const [r0, r1] = o.radius ?? [22, 34];
  const contents = Array.from(sheet.querySelectorAll<HTMLElement>(o.content ?? "[data-sheet-content]"));
  const tl = gsap.timeline({ onComplete: () => { sheet.style.visibility = "hidden"; sheet.style.removeProperty("clip-path"); gsap.set(contents, { clearProps: "opacity,transform" }); } });
  if (prefersReducedMotion()) return tl.to(sheet, { autoAlpha: 0, duration: 0.2, ease: EASE.in });
  const b = origin.getBoundingClientRect();
  const s = sheet.getBoundingClientRect();
  const to = `inset(${b.top - s.top}px ${s.right - b.right}px ${s.bottom - b.bottom}px ${b.left - s.left}px round ${r0}px)`;
  if (contents.length) tl.to(contents, { opacity: 0, duration: 0.18, ease: EASE.in }, 0);
  return tl.fromTo(sheet, { clipPath: `inset(0px 0px 0px 0px round ${r1}px)` }, { clipPath: to, duration: 0.55, ease: EASE.inOut, immediateRender: false }, contents.length ? 0.16 : 0);
}

/* ─────────────────────────────── flight ─────────────────────────────── */

export type FlightOptions = {
  /** [radius at the source, radius at the target] in px. */
  radius: [number, number];
  /** true (default): p is the scroll progress and the geometry is mapped through mm-glide. */
  scrub?: boolean;
  /** Called once when p reaches 1 (show the real target on this frame: fire mm:dock "land"). */
  onLand?: () => void;
  /** Called when p leaves 1 after a landing (hide the real target: mm:dock "leave"). */
  onLeave?: () => void;
};

/**
 * A shared element flies from one layout to another (the stand → the ateliers window, L’empreinte → the
 * boutique screen). The clone lives in a fixed layer at --z-flight: one clip-path (rect + radius) and one
 * transform (cover-fit, uniform scale): no layout per frame. The source is hidden while the clone flies.
 * When the source holds an <img>, the clone is that picture at its natural aspect (cover-fitted at both ends).
 */
export function flight(from: Element, to: Element | (() => DOMRect), o: FlightOptions): { set(p: number): void; kill(): void } {
  const layer = document.createElement("div");
  layer.className = "mm-flight";
  layer.setAttribute("aria-hidden", "true");
  const img = from instanceof HTMLImageElement ? from : from.querySelector("img");
  let content: HTMLElement;
  let w0 = 0, h0 = 0;
  const box = from.getBoundingClientRect();
  if (img && img.naturalWidth) {
    const pic = document.createElement("img");
    pic.src = img.currentSrc || img.src;
    pic.alt = "";
    pic.decoding = "sync";
    const a = img.naturalWidth / img.naturalHeight;
    // Base box: the picture at its natural aspect, covering the source rect.
    if (box.width / box.height > a) { w0 = box.width; h0 = box.width / a; } else { h0 = box.height; w0 = box.height * a; }
    content = pic;
  } else {
    content = from.cloneNode(true) as HTMLElement;
    content.removeAttribute("id");
    content.querySelectorAll("[id]").forEach(n => n.removeAttribute("id"));
    w0 = box.width; h0 = box.height;
  }
  content.classList.add("mm-flight__content");
  content.style.width = w0 + "px";
  content.style.height = h0 + "px";
  layer.append(content);
  layer.style.visibility = "hidden";
  document.body.append(layer);
  const target = () => (typeof to === "function" ? to() : to.getBoundingClientRect());
  const source = from as HTMLElement;
  let landed = false;
  let flying = false;

  const set = (p: number) => {
    const v = clamp01(p);
    if (v <= 0) {
      if (flying) { flying = false; layer.style.visibility = "hidden"; source.style.removeProperty("visibility"); }
      if (landed) { landed = false; o.onLeave?.(); }
      return;
    }
    if (v >= 1) {
      if (!landed) { landed = true; o.onLand?.(); }
      flying = false;
      layer.style.visibility = "hidden";
      source.style.visibility = "hidden";
      return;
    }
    if (landed) { landed = false; o.onLeave?.(); }
    const e = o.scrub === false ? v : glide(v);
    const fromRect = from.getBoundingClientRect(); // a hidden source keeps its box
    const b = target();
    const r = lerpRect(fromRect, b, e);
    const radius = o.radius[0] + (o.radius[1] - o.radius[0]) * e;
    const fit = coverFit(w0, h0, r);
    layer.style.clipPath = insetFromRect(r, radius);
    content.style.transform = `translate3d(${fit.x.toFixed(2)}px, ${fit.y.toFixed(2)}px, 0) scale(${fit.scale.toFixed(5)})`;
    if (!flying) { flying = true; layer.style.visibility = "visible"; source.style.visibility = "hidden"; }
  };
  return {
    set,
    kill() { layer.remove(); source.style.removeProperty("visibility"); },
  };
}
