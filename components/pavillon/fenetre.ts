// « La fenêtre » (direction §9.1, ideas/menu.md §3.1): the menu’s depth window. Owner: chrome.
// A rounded frame (P0, it never moves) holding the destination’s own cover, built from planes. Moving through the
// list moves a camera through the house, floor by floor: the next floor rises like the home’s own sheets (top
// corners 28 → 0, a static e-sheet, the floor below dims .42 under night), and inside it the planes keep their own
// speeds (the back plane lags, the subject nearly follows), so depth is felt, never tilted. Sub-rows change the
// image inside a landed floor by the vertical wipe of the ateliers window (H8). The pointer drifts the planes by a
// few pixels (≤ 6 px, translation only). The loop runs only while the menu is open.
// Plain TypeScript (no React): Header owns the markup around it.
// One overlay may ride on the loop (components/global/FenetrePoints.tsx, « le relevé »): after each render it reads
// what every floor, view and plane did this frame (read only) and lays its points over them, in the same frame.
import { gsap } from "../../lib/motion";
import { MENU_COMPS, type Comp, type Plate, type PlaneRole } from "../../lib/motion/destinations";
import { basePath } from "../../lib/maison";

export type Mode = "tall" | "wide";
type Layer = {
  el: HTMLElement; role: PlaneRole; slack: { t: number; b: number; l: number; r: number }; base: string;
  /** Its rect in the floor at rest (CSS px), and its offset in the last frame: what the overlay registers on. */
  x: number; y: number; w: number; h: number; dx: number; dy: number;
};
type Group = {
  el: HTMLElement; comp: string; layers: Layer[]; ready: Promise<void>;
  /** A sub view wiping in: the share still hidden (1 → 0), whether it comes from below, its planes' scale. */
  wipe: { v: number; fromBelow: boolean; s: number } | null;
  tween: gsap.core.Tween | null;
};
type Floor = {
  st: HTMLElement; inner: HTMLElement; sh: HTMLElement; veil: HTMLElement; groups: Map<number, Group>; shown: number;
  /** The last frame: shown or not, its rise (px), its top corners (px), the veil over it (0–.42). */
  vis: boolean; ty: number; r: number; dim: number;
  /** The paper under its view (what shows while a picture decodes). */
  bg: string;
};
export type FloorSpec = { comp: string; subs: string[] };
export type FenetreLayer = Readonly<Layer>;
export type FenetreGroup = Readonly<Group>;
export type FenetreFloor = Readonly<Floor>;

/** What rides on the window's loop. It never moves a floor; fenetre.ts keeps its own wipes and crossfades. */
export type FenetreOverlay = {
  /** Motion allowed and a canvas to draw on: it takes the reveals over. */
  active(): boolean;
  /** The menu opens (the window has just been rendered on its floor). */
  begin(fen: Fenetre, win: HTMLElement): void;
  /** Each frame of the loop, after the render (dt in seconds). */
  frame(fen: Fenetre, dt: number): void;
  /** A sub view starts its wipe on a floor. */
  sub(fen: Fenetre, g: FenetreGroup, fromBelow: boolean): void;
  /** The loop stops (the menu has closed or the route has taken over). */
  end(): void;
  /** Before the menu opens (a calm moment): the view it will open on, built hidden, to be read ahead. */
  warm?(fen: Fenetre, g: FenetreGroup): void;
};
let overlay: FenetreOverlay | null = null;
/** FenetrePoints attaches itself once (Header mounts it); the returned function detaches it. */
export function attachOverlay(o: FenetreOverlay) {
  overlay = o;
  return () => { if (overlay === o) overlay = null; };
}
const live = () => (overlay && overlay.active() ? overlay : null);

/** Each view's paper (composition|framing), as « le relevé » finds it on its pictures (measured 6 Dec.): under every
 *  floor while its picture decodes (never the night of an empty frame, reduced motion included), and the paper the
 *  overlay waits on before its first survey. The other framing stands in for a missing one. */
const PAPERS: Record<string, readonly [number, number, number]> = {
  "rouge|tall": [48, 16, 12], "rouge|wide": [55, 17, 12], "stands|tall": [213, 198, 181], "stands|wide": [213, 201, 187],
  "releve|tall": [6, 6, 6], "releve|wide": [13, 15, 16], "intendance|tall": [233, 231, 226], "intendance|wide": [230, 228, 223],
  "jour|tall": [242, 238, 230], "jour|wide": [242, 238, 231], "laque|tall": [138, 41, 35], "laque|wide": [137, 41, 35],
  "matieres|tall": [241, 237, 229], "matin|tall": [238, 231, 222], "trait|tall": [242, 238, 230], "bati|tall": [242, 238, 230],
  "galerie|tall": [58, 25, 21], "empreinte|tall": [229, 224, 215], "identite|tall": [214, 207, 194], "entracte|tall": [17, 17, 14],
  "atelier-stands-salons|tall": [222, 203, 184], "atelier-digital|tall": [224, 215, 204],
  "atelier-ephemere|tall": [211, 200, 188], "atelier-evenement|tall": [44, 17, 14],
};
export function paperOf(comp: string, mode: Mode): readonly [number, number, number] | null {
  return PAPERS[comp + "|" + mode] ?? PAPERS[comp + (mode === "wide" ? "|tall" : "|wide")] ?? null;
}

/** Inside a rising floor, how far each plane lags behind it (× window height). */
const LAG: Record<PlaneRole, number> = { back: 0.10, subject: 0.03, flat: 0.07, laque: 0.10, m: 0 };
/** A floor receding under the next one: its planes keep drifting up (× window height). */
const RISE: Record<PlaneRole, number> = { back: 0.03, subject: 0.06, flat: 0.05, laque: 0.03, m: 0.07 };
/** Pointer drift: 2 px × depth on x, 1.5 px × depth on y (≤ 6 px). */
const DEPTH: Record<PlaneRole, number> = { back: -2, subject: -1, flat: -1, laque: -2, m: -1 };
/** The stand keeps this much air on every side inside the window (§9.1: ≥ 6 %). */
const AIR = 0.07;
/** Overscan for the drift and the arrival. */
const OVER = 1.04;

const url = (src: string) => basePath + src;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Where a plate sits in a frame of W × H: the box whole with air (fit), or simply covering it (cover). */
export function layoutPlate(plate: Plate, W: number, H: number, fit: boolean) {
  const [iw, ih] = plate.size;
  const over = fit ? OVER : 1;
  const sCover = Math.max((W * over) / iw, (H * over) / ih);
  let s = sCover;
  const box = plate.box ?? [0, 0, iw, ih];
  if (fit && plate.box) {
    const bw = box[2] - box[0], bh = box[3] - box[1];
    s = Math.max(sCover, Math.min((W * (1 - 2 * AIR)) / bw, (H * (1 - 2 * AIR)) / bh));
  }
  const at = plate.at ?? [0.5, 0.5];
  const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
  const w = iw * s, h = ih * s;
  const left = clamp(W * at[0] - cx * s, W - w, 0);
  const top = clamp(H * at[1] - cy * s, H - h, 0);
  return { s, left, top, w, h, box: [left + box[0] * s, top + box[1] * s, left + box[2] * s, top + box[3] * s] as [number, number, number, number] };
}

/** One plane as a <picture> (AVIF, then WebP; a source given with its extension is that file alone), or the lacquer
 *  field, or the ivory M. */
function planeEl(role: PlaneRole, src: string | undefined, eager: boolean): { el: HTMLElement; ready: Promise<void> } {
  if (role === "laque") {
    const el = document.createElement("div");
    el.className = "mf-plane mf-plane--laque";
    const field = document.createElement("span");
    field.className = "lacquer";
    el.appendChild(field);
    return { el, ready: Promise.resolve() };
  }
  if (role === "m") {
    const img = document.createElement("img");
    img.className = "mf-plane mf-plane--m";
    img.alt = "";
    img.decoding = "async";
    img.src = url("/charte/monogramme-ivoire.svg");
    return { el: img, ready: img.decode().catch(() => undefined) };
  }
  const pic = document.createElement("picture");
  pic.className = "mf-plane";
  const img = document.createElement("img");
  img.alt = "";
  img.decoding = "async";
  img.loading = eager ? "eager" : "lazy";
  if (/\.(webp|avif|jpe?g|png)$/i.test(src ?? "")) img.src = url(src!);
  else {
    const source = document.createElement("source");
    source.type = "image/avif";
    source.srcset = url(src + ".avif");
    pic.appendChild(source);
    img.src = url(src + ".webp");
  }
  pic.appendChild(img);
  const ready = new Promise<void>(resolve => {
    const done = () => { img.decode().then(() => resolve(), () => resolve()); };
    if (img.complete && img.naturalWidth) done();
    else { img.addEventListener("load", done, { once: true }); img.addEventListener("error", () => resolve(), { once: true }); }
  });
  return { el: pic, ready };
}

export class Fenetre {
  private win: HTMLElement;
  private cam: HTMLElement;
  private specs: FloorSpec[];
  private floors: Floor[] = [];
  /** The window's size (CSS px), as last measured. */
  W = 512;
  H = 640;
  mode: Mode = "tall";
  /** The camera: a float between floors. */
  c = 0;
  /** The floor the camera is going to (open, travel), −1 while the wheel scrubs. */
  target = -1;
  /** Renders so far: the overlay rests while nothing has moved. */
  renders = 0;
  private camTween: gsap.core.Tween | null = null;
  /** Reduced motion: the floor the window leaves stays, landed, under the one fading in. */
  private fadeFrom = -1;
  private subsTimer = 0;
  private arrive = 1;
  private arriveTween: gsap.core.Tween | null = null;
  /** The window's own ground, as last written (the paper of the view in it). */
  private winBg = "";
  private px = 0; private py = 0; private tx = 0; private ty = 0;
  private running = false;
  private dirty = true;
  private reduced: () => boolean;
  private onLand?: (i: number) => void;
  private ro: ResizeObserver | null = null;

  constructor(win: HTMLElement, cam: HTMLElement, specs: FloorSpec[], o: { reduced: () => boolean; onLand?: (i: number) => void }) {
    this.win = win;
    this.cam = cam;
    this.specs = specs;
    this.reduced = o.reduced;
    this.onLand = o.onLand;
    this.floors = specs.map((_, i) => {
      const st = document.createElement("div"); st.className = "mf-floor"; st.dataset.i = String(i);
      const sh = document.createElement("div"); sh.className = "mf-floor__sh";
      const inner = document.createElement("div"); inner.className = "mf-floor__in";
      const veil = document.createElement("div"); veil.className = "mf-floor__veil";
      inner.appendChild(veil);
      st.append(sh, inner);
      cam.appendChild(st);
      return { st, inner, sh, veil, groups: new Map(), shown: -1, vis: false, ty: 0, r: 0, dim: 0, bg: "" };
    });
    // The frame’s size is set by the sheet (CSS variables, the compact 5:3): follow it, whenever it lands.
    if (typeof ResizeObserver !== "undefined") { this.ro = new ResizeObserver(() => this.measure()); this.ro.observe(win); }
  }

  /** The window’s size (CSS sets it; the engine reads it) and the framing it implies. */
  measure() {
    const r = this.win.getBoundingClientRect();
    this.size(r.width, r.height);
  }
  /** The size the sheet has just given the window (CSS px): measure() without a read of the layout (the opening
   *  knows it already, and a read there forced the sheet's whole layout once more). */
  size(W: number, H: number) {
    if (W < 2 || H < 2) return;
    const mode: Mode = W / H > 1.05 ? "wide" : "tall";
    const changed = mode !== this.mode || Math.abs(W - this.W) > 0.5 || Math.abs(H - this.H) > 0.5;
    this.W = W; this.H = H; this.mode = mode;
    if (changed) this.floors.forEach(f => f.groups.forEach(g => this.place(g)));
    this.dirty = true;
  }

  private compOf(i: number, k: number) {
    const spec = this.specs[i];
    return (k >= 0 ? spec.subs[k] : spec.comp) ?? spec.comp;
  }

  private place(g: Group) {
    const comp: Comp | undefined = MENU_COMPS[g.comp];
    if (!comp) return;
    const plate = comp[this.mode];
    const L = layoutPlate(plate, this.W, this.H, true);
    for (const layer of g.layers) {
      if (layer.role === "m") {
        const w = Math.min(this.W, this.H * 1.6) * 0.3;
        Object.assign(layer.el.style, { width: w + "px", left: (this.W - w) / 2 + "px", top: (this.H - w * 0.78) / 2 + "px", height: "auto" });
        layer.slack = { t: 40, b: 40, l: 40, r: 40 };
        Object.assign(layer, { x: (this.W - w) / 2, y: (this.H - w * 0.78) / 2, w, h: w * 0.78 });
        continue;
      }
      if (layer.role === "laque") {
        Object.assign(layer.el.style, { left: -this.W * 0.08 + "px", top: -this.H * 0.12 + "px", width: this.W * 1.16 + "px", height: this.H * 1.24 + "px" });
        layer.slack = { t: this.H * 0.12, b: this.H * 0.12, l: this.W * 0.08, r: this.W * 0.08 };
        Object.assign(layer, { x: -this.W * 0.08, y: -this.H * 0.12, w: this.W * 1.16, h: this.H * 1.24 });
        continue;
      }
      Object.assign(layer.el.style, { left: L.left + "px", top: L.top + "px", width: L.w + "px", height: L.h + "px" });
      layer.slack = { t: -L.top, b: L.top + L.h - this.H, l: -L.left, r: L.left + L.w - this.W };
      Object.assign(layer, { x: L.left, y: L.top, w: L.w, h: L.h });
    }
  }

  /** The group of floor i showing sub k (−1: the room’s own view), built on demand. */
  group(i: number, k: number, eager = true): Group {
    const f = this.floors[i];
    const have = f.groups.get(k);
    if (have) return have;
    const compKey = this.compOf(i, k);
    const comp = MENU_COMPS[compKey];
    const el = document.createElement("div");
    el.className = "mf-grp";
    const layers: Layer[] = [];
    const readies: Promise<void>[] = [];
    for (const l of comp?.[this.mode].layers ?? []) {
      const p = planeEl(l.role, l.src, eager);
      el.appendChild(p.el);
      readies.push(p.ready);
      layers.push({ el: p.el, role: l.role, slack: { t: 0, b: 0, l: 0, r: 0 }, base: "", x: 0, y: 0, w: 0, h: 0, dx: 0, dy: 0 });
    }
    const g: Group = { el, comp: compKey, layers, ready: Promise.all(readies).then(() => undefined), wipe: null, tween: null };
    f.inner.insertBefore(el, f.veil);
    f.groups.set(k, g);
    this.place(g);
    return g;
  }

  /** Floor n shows its current view (built on demand). */
  private ensure(n: number) {
    const f = this.floors[n];
    if (!f) return;
    const g = this.group(n, f.shown);
    if (g.el.style.visibility === "hidden") { g.el.style.visibility = "visible"; g.el.style.zIndex = "2"; }
  }

  /** Decode floor i (its current view) and its neighbours, at idle; with a pointer that hovers, once the window has
   *  stayed on floor i a moment, its sub views too, built hidden, so that a sub-row finds its picture decoded (and
   *  the overlay its relevé read). */
  preload(i: number) {
    const go = () => {
      [i - 1, i, i + 1].forEach(n => { if (n >= 0 && n < this.floors.length) this.ensure(n); });
      window.clearTimeout(this.subsTimer);
      if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
      this.subsTimer = window.setTimeout(() => {
        const f = this.floors[i];
        const here = this.target >= 0 ? this.target === i : Math.round(this.c) === i;
        if (!f || !this.running || !here) return;
        this.specs[i].subs.forEach((_, k) => {
          if (f.groups.has(k)) return;
          const g = this.group(i, k);
          g.el.style.visibility = "hidden";
          g.el.style.zIndex = "1";
        });
      }, 400);
    };
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
    if (idle) idle(go, { timeout: 400 });
    else window.setTimeout(go, 60);
  }

  /** Show sub k on floor i at once (no wipe): the state the menu opens on. */
  set(i: number, k: number) {
    const f = this.floors[i];
    const g = this.group(i, k);
    f.groups.forEach(x => { this.settle(x); x.el.style.zIndex = "1"; x.el.style.visibility = "hidden"; });
    g.el.style.zIndex = "2";
    g.el.style.visibility = "visible";
    f.shown = k;
    this.dirty = true;
  }

  /** Before the menu opens, at a calm moment: the view it will open on (floor i, sub k) is built hidden in the closed
   *  sheet at the size the window will have (W × H), so its pictures are fetched and decoded, and the overlay reads
   *  its relevé ahead. Nothing is shown and the loop does not run. */
  warm(i: number, k: number, W: number, H: number): FenetreGroup | null {
    const f = this.floors[i];
    if (!f || this.running) return null;
    this.size(W, H);
    const have = f.groups.get(k);
    const g = have ?? this.group(i, k);
    if (!have) { g.el.style.visibility = "hidden"; g.el.style.zIndex = "1"; }
    live()?.warm?.(this, g);
    return g;
  }

  /** Open on floor i (sub k), with the depth arrival: the far plane settles first, the near plane lands last.
   *  W × H: the size the sheet has just given the window, when the opening knows it (else it is read here); delay:
   *  when the window is first seen (desktop: it waits for the sheet), so that the arrival is seen whole. */
  open(i: number, k: number, o: { W?: number; H?: number; delay?: number } = {}) {
    if (o.W && o.H) this.size(o.W, o.H);
    else this.measure();
    this.camTween?.kill();
    this.arriveTween?.kill();
    this.arriveTween = null;
    // the header clears the window's inline styles when the menu closes: its ground is written again
    this.winBg = "";
    this.c = i;
    this.target = i;
    this.fadeFrom = -1;
    // Only the floor in the window is built now; its neighbours follow at idle (preload), the rest on demand.
    this.floors.forEach((f, n) => {
      if (n === i) { this.set(n, k); return; }
      const g = f.groups.get(f.shown);
      f.groups.forEach(x => { this.settle(x); x.el.style.visibility = x === g ? "visible" : "hidden"; });
    });
    this.px = this.py = this.tx = this.ty = 0;
    this.start();
    if (this.reduced()) this.arrive = 1;
    else {
      this.arrive = 0;
      const state = { a: 0 };
      this.arriveTween = gsap.to(state, { a: 1, duration: 1.0, delay: o.delay ?? 0.04, ease: "mm-out",
        onUpdate: () => { this.arrive = state.a; this.dirty = true; },
        onComplete: () => { this.arriveTween = null; } });
    }
    // The first frame is rendered now, and the overlay lays its own over it before anything is painted.
    this.render();
    live()?.begin(this, this.win);
  }

  /** A view's wipe, if one is running, ends where it would have ended. */
  private settle(g: Group) {
    g.tween?.kill();
    g.tween = null;
    g.wipe = null;
    g.el.style.clipPath = "";
    g.el.style.removeProperty("--wipe");
  }

  /** The camera travels to floor i: mm-glide, .55 s + .1 s per floor crossed, ≤ .95 s, retargetable. */
  travel(i: number, o: { duration?: number; ease?: string; onDone?: () => void } = {}) {
    const to = clamp(i, 0, this.floors.length - 1);
    this.camTween?.kill();
    this.target = to;
    const d = Math.abs(to - this.c);
    this.ensure(to);
    if (this.reduced() || d < 0.001) {
      if (this.reduced() && d >= 0.001) this.crossfade(Math.round(this.c), to);
      this.c = to; this.dirty = true; this.onLand?.(to); o.onDone?.();
      if (this.reduced()) this.preload(to);
      return;
    }
    // Every floor the camera will pass is built now (its images decode while it rises); neighbours at idle.
    for (let n = Math.floor(Math.min(this.c, to)); n <= Math.ceil(Math.max(this.c, to)); n++) this.ensure(n);
    this.preload(to);
    const state = { c: this.c };
    this.camTween = gsap.to(state, {
      c: to, duration: o.duration ?? Math.min(0.95, 0.55 + 0.1 * d), ease: o.ease ?? "mm-glide",
      onUpdate: () => { this.c = state.c; this.dirty = true; },
      onComplete: () => { this.camTween = null; this.onLand?.(to); o.onDone?.(); },
    });
  }

  /** Reduced motion: floors swap by a .2 s crossfade (no travel, no wipe, no drift): the floor left stays whole
   *  under the one fading in (never a fade through the night), then goes. */
  private crossfade(from: number, to: number) {
    const f = this.floors[to];
    this.fadeFrom = from === to ? -1 : from;
    gsap.killTweensOf(f.st);
    gsap.fromTo(f.st, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "mm-ui", clearProps: "opacity",
      onComplete: () => { if (this.fadeFrom === from) { this.fadeFrom = -1; this.dirty = true; } } });
  }

  /** Wheel over the window scrubs the floors (scroll is the clock), then settles on the nearest. */
  scrub(delta: number) {
    this.camTween?.kill();
    this.camTween = null;
    this.target = -1;
    this.c = clamp(this.c + delta, 0, this.floors.length - 1);
    this.ensure(Math.floor(this.c));
    this.ensure(Math.ceil(this.c));
    this.dirty = true;
  }

  /** Inside a landed floor the image changes by the vertical wipe of the ateliers window (H8), .7 s mm-out (a tap
   *  that routes at once asks for a shorter one: the view touched must be seen before the page takes over). */
  showSub(i: number, k: number, o: { duration?: number } = {}) {
    const f = this.floors[i];
    if (f.shown === k) return;
    const prev = f.shown;
    const g = this.group(i, k);
    const old = f.groups.get(prev);
    f.shown = k;
    f.groups.forEach(x => { if (x !== g && x !== old) { x.el.style.visibility = "hidden"; x.el.style.zIndex = "1"; } });
    // The view being covered shows whole (a wipe of its own still running ends now): never the night between two.
    if (old) { this.settle(old); old.el.style.zIndex = "2"; old.el.style.visibility = "visible"; }
    this.settle(g);
    g.el.style.zIndex = "3";
    g.el.style.visibility = "visible";
    gsap.killTweensOf(g.el);
    this.dirty = true;
    if (this.reduced()) {
      gsap.fromTo(g.el, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "mm-ui", clearProps: "opacity",
        onComplete: () => { if (old && f.shown === k) old.el.style.visibility = "hidden"; } });
      return;
    }
    const down = k > prev;
    g.el.style.clipPath = down ? "inset(100% 0% 0% 0%)" : "inset(0% 0% 100% 0%)";
    g.wipe = { v: 1, fromBelow: down, s: 1.06 };
    // The overlay lays the new view's relevé between the wipe's edge and its own development (§9.17).
    live()?.sub(this, g, down);
    const run = () => {
      if (f.shown !== k || !g.wipe) return;
      const st = { p: 0 };
      g.tween = gsap.to(st, {
        p: 1, duration: o.duration ?? 0.7, ease: "mm-out",
        onUpdate: () => {
          const v = ((1 - st.p) * 100).toFixed(2);
          g.el.style.clipPath = down ? `inset(${v}% 0% 0% 0%)` : `inset(0% 0% ${v}% 0%)`;
          g.el.style.setProperty("--wipe", (1.06 - 0.06 * st.p).toFixed(4));
          if (g.wipe) { g.wipe.v = 1 - st.p; g.wipe.s = 1.06 - 0.06 * st.p; }
          this.dirty = true;
        },
        onComplete: () => {
          g.tween = null;
          g.wipe = null;
          g.el.style.clipPath = "";
          g.el.style.removeProperty("--wipe");
          this.dirty = true;
          if (old && f.shown === k) { old.el.style.visibility = "hidden"; old.el.style.zIndex = "1"; }
        },
      });
    };
    // Nothing waits: a decoded image wipes in at once; an undecoded one gets 160 ms, then wipes anyway.
    let fired = false;
    const fire = () => { if (!fired) { fired = true; run(); } };
    g.ready.then(fire);
    window.setTimeout(fire, 160);
  }

  /** The shown view of floor i. */
  shown(i: number) { return this.floors[i]?.shown ?? -1; }

  pointer(x: number, y: number) { this.tx = clamp(x, -1, 1); this.ty = clamp(y, -1, 1); this.dirty = true; }
  leave() { this.tx = 0; this.ty = 0; this.dirty = true; }

  /** The floors as the last frame left them (read only: the overlay registers on them). */
  get floorStates(): readonly FenetreFloor[] { return this.floors; }

  private tick = (_time: number, deltaMs: number) => {
    const moving = Math.abs(this.px - this.tx) > 0.001 || Math.abs(this.py - this.ty) > 0.001;
    if (this.dirty || moving) {
      this.dirty = false;
      this.px += (this.tx - this.px) * 0.06;
      this.py += (this.ty - this.py) * 0.06;
      this.render();
    }
    live()?.frame(this, Math.min(deltaMs || 16.7, 64) / 1000);
  };

  private render() {
    const { W, H, c } = this;
    const near = Math.round(c);
    const a = 1 - this.arrive;
    this.renders++;
    // The window's own ground is the paper of the view in it: a floor whose layer is not drawn yet (its picture still
    // decoding, the first opening of a session, reduced motion included) shows that paper, never the night.
    const nf = this.floors[near];
    const ng = nf?.groups.get(nf.shown);
    const np = ng ? paperOf(ng.comp, this.mode) : null;
    const wbg = np ? `rgb(${np[0]} ${np[1]} ${np[2]})` : "";
    if (wbg !== this.winBg) { this.winBg = wbg; this.win.style.backgroundColor = wbg; }
    for (let i = 0; i < this.floors.length; i++) {
      const f = this.floors[i];
      // the floor a reduced-motion crossfade leaves is drawn landed, under every other
      const leaving = i === this.fadeFrom;
      const u = leaving ? 0 : i - c;
      const vis = (u > -1 && u < 1) || i === near || leaving;
      f.vis = vis;
      f.st.style.visibility = vis ? "visible" : "hidden";
      if (!vis) continue;
      // under its view, the view's own paper (what shows while its picture decodes)
      const shown = f.groups.get(f.shown);
      const paper = shown ? paperOf(shown.comp, this.mode) : null;
      const bg = paper ? `rgb(${paper[0]} ${paper[1]} ${paper[2]})` : "";
      if (bg !== f.bg) { f.bg = bg; f.inner.style.backgroundColor = bg; }
      let ty = 0, rTop = 0, veil = 0, sh = 0;
      if (u > 0) { ty = u * H; rTop = 28 * clamp(u * 3, 0, 1); sh = clamp(u * 6, 0, 1); }
      else veil = 0.42 * clamp(-u, 0, 1); // the floor below stays put and dims; only its planes keep drifting up
      if (Math.abs(ty) < 0.01) ty = 0;
      f.ty = ty; f.r = rTop; f.dim = veil;
      f.st.style.transform = ty === 0 ? "" : `translate3d(0,${ty.toFixed(2)}px,0)`;
      f.st.style.zIndex = String(leaving ? 5 : 10 + i);
      const rad = `${rTop.toFixed(2)}px ${rTop.toFixed(2)}px 0 0`;
      f.inner.style.borderRadius = rad;
      f.sh.style.borderRadius = rad;
      f.sh.style.opacity = sh.toFixed(3);
      f.veil.style.opacity = veil.toFixed(3);
      f.groups.forEach(g => {
        if (g.el.style.visibility === "hidden") return;
        for (const l of g.layers) {
          let y = u > 0 ? -u * H * LAG[l.role] : u * H * RISE[l.role];
          y += a * H * (l.role === "back" || l.role === "laque" ? 0.03 : 0.07); // depth arrival: near planes settle later
          const d = DEPTH[l.role];
          let dx = d * 2 * this.px;
          const dy = d * 1.5 * this.py;
          dx = clamp(dx, -l.slack.r + 0.5, l.slack.l - 0.5);
          y = clamp(y + dy, -l.slack.b + 0.5, l.slack.t - 0.5);
          const still = Math.abs(dx) < 0.01 && Math.abs(y) < 0.01 && !g.wipe;
          l.dx = still ? 0 : +dx.toFixed(2); l.dy = still ? 0 : +y.toFixed(2);
          l.el.style.transform = still ? "" : `translate3d(${dx.toFixed(2)}px,${y.toFixed(2)}px,0) scale(var(--wipe, 1))`;
        }
      });
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.dirty = true;
    gsap.ticker.add(this.tick);
  }
  stop() {
    if (!this.running) return;
    this.running = false;
    window.clearTimeout(this.subsTimer);
    this.arriveTween?.kill();
    this.arriveTween = null;
    this.arrive = 1;
    gsap.ticker.remove(this.tick);
    overlay?.end();
  }

  /** The window’s composition of floor i / sub k, as it is now (for the flight). */
  snapshot(i: number, k: number) {
    const compKey = this.compOf(i, k);
    return { comp: compKey, rect: this.win.getBoundingClientRect(), mode: this.mode, W: this.W, H: this.H };
  }

  destroy() {
    this.ro?.disconnect();
    this.stop();
    this.camTween?.kill();
    this.cam.innerHTML = "";
  }
}

/**
 * The flight (§9.1 P1, « ouvrir » as a FLIP): the window opens to full bleed and becomes the destination’s cover.
 * Two layers when the framing changes (the desktop window shows the portrait plates, the page the landscape ones):
 * the window’s plate and the cover plate, mapped box onto box, crossfaded in the first half. The clip goes from
 * the window’s rect (r 34) to the whole frame (r 0).
 */
export function buildFlight(host: HTMLElement, compKey: string, from: { rect: DOMRect; mode: Mode; W: number; H: number }, vw: number, vh: number) {
  const comp = MENU_COMPS[compKey];
  host.innerHTML = "";
  if (!comp) return null;
  const endMode: Mode = vw / vh > 1 ? "wide" : "tall";
  const startPlate = comp[from.mode];
  const endPlate = comp[endMode];
  const A = layoutPlate(startPlate, from.W, from.H, true);
  const B = layoutPlate(endPlate, vw, vh, false);
  const make = (plate: Plate, L: ReturnType<typeof layoutPlate>, frameW: number, frameH: number) => {
    const wrap = document.createElement("div");
    wrap.className = "mf-flight__plate";
    Object.assign(wrap.style, { width: frameW + "px", height: frameH + "px" });
    for (const l of plate.layers) {
      const p = planeEl(l.role, l.src, true);
      if (l.role === "laque") {
        // The lacquer is the room itself: it does not fly, the opening window reveals it.
        Object.assign(p.el.style, { position: "fixed", left: "0px", top: "0px", width: vw + "px", height: vh + "px" });
        host.appendChild(p.el);
        continue;
      }
      else if (l.role === "m") {
        const w = Math.min(frameW, frameH * 1.6) * 0.3;
        Object.assign(p.el.style, { width: w + "px", left: (frameW - w) / 2 + "px", top: (frameH - w * 0.78) / 2 + "px", height: "auto" });
        p.el.dataset.role = "m";
      } else Object.assign(p.el.style, { left: L.left + "px", top: L.top + "px", width: L.w + "px", height: L.h + "px" });
      wrap.appendChild(p.el);
    }
    host.appendChild(wrap);
    return wrap;
  };
  const same = startPlate === endPlate;
  // The start plate laid in its own window frame, placed at the window’s rect.
  const a = make(startPlate, A, from.W, from.H);
  const b = same ? null : make(endPlate, B, vw, vh);
  const ready = Promise.all(Array.from(host.querySelectorAll("img")).map(img => img.decode().catch(() => undefined)));
  // Box onto box: where the start box must go so that it covers the end box (and the reverse for b).
  const boxA = A.box, boxB = B.box;
  const wA = boxA[2] - boxA[0], wB = boxB[2] - boxB[0];
  const kAB = wB / wA; // scale of a at the end
  const r = from.rect;
  // a: at t = 0 sits at the window (translate r.left, r.top, scale 1); at t = 1 its box covers B’s box.
  const a0 = { x: r.left, y: r.top, s: 1 };
  const a1 = { x: boxB[0] - boxA[0] * kAB, y: boxB[1] - boxA[1] * kAB, s: kAB };
  // When the plate is the same image in both framings (photographs), its full-bleed layout is the end.
  if (same) {
    const kk = B.w / A.w;
    a1.s = kk; a1.x = B.left - A.left * kk; a1.y = B.top - A.top * kk;
  }
  // b: at t = 1 sits at identity (full frame); at t = 0 its box sits on A’s box inside the window.
  const kBA = wA / wB;
  const b0 = { x: r.left + boxA[0] - boxB[0] * kBA, y: r.top + boxA[1] - boxB[1] * kBA, s: kBA };
  const b1 = { x: 0, y: 0, s: 1 };
  const set = (t: number, fade: number) => {
    const lerp = (p: number, q: number) => p + (q - p) * t;
    a.style.transform = `translate3d(${lerp(a0.x, a1.x).toFixed(2)}px,${lerp(a0.y, a1.y).toFixed(2)}px,0) scale(${lerp(a0.s, a1.s).toFixed(5)})`;
    if (b) {
      b.style.transform = `translate3d(${lerp(b0.x, b1.x).toFixed(2)}px,${lerp(b0.y, b1.y).toFixed(2)}px,0) scale(${lerp(b0.s, b1.s).toFixed(5)})`;
      b.style.opacity = fade.toFixed(3);
    }
    // The ivory M of the lacquer floor leaves in the second half: the red room has no letter on its wall.
    host.querySelectorAll<HTMLElement>("[data-role=m]").forEach(m => { m.style.opacity = (1 - clamp((t - 0.35) / 0.4, 0, 1)).toFixed(3); });
    const ins = [r.top * (1 - t), (vw - r.right) * (1 - t), (vh - r.bottom) * (1 - t), r.left * (1 - t)];
    host.style.clipPath = `inset(${ins.map(v => v.toFixed(1) + "px").join(" ")} round ${(34 * (1 - t)).toFixed(2)}px)`;
  };
  set(0, 0);
  /** After the swap: the cover lands on the destination’s own cover rect (an atelier’s window, a study’s frame). */
  const landTo = (rect: DOMRect, radius: number) => {
    const C = layoutPlate(endPlate, rect.width, rect.height, false);
    const k = C.w / B.w;
    const dx = rect.left + C.left - B.left * k, dy = rect.top + C.top - B.top * k;
    const top = b ?? a;
    const s0 = b ? b1 : a1;
    const s1 = { s: s0.s * k, x: s0.x * k + dx, y: s0.y * k + dy };
    if (b) a.style.visibility = "hidden";
    return (p: number) => {
      const lerp = (u: number, v: number) => u + (v - u) * p;
      top.style.transform = `translate3d(${lerp(s0.x, s1.x).toFixed(2)}px,${lerp(s0.y, s1.y).toFixed(2)}px,0) scale(${lerp(s0.s, s1.s).toFixed(5)})`;
      const ins = [rect.top * p, (vw - rect.right) * p, (vh - rect.bottom) * p, rect.left * p];
      host.style.clipPath = `inset(${ins.map(v => v.toFixed(1) + "px").join(" ")} round ${(radius * p).toFixed(2)}px)`;
    };
  };
  return { set, ready, red: !!comp.red, landTo };
}
