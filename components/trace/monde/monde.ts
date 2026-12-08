// « Le monde » (direction §9.13, §9.15, lead ruling §9.13.7): the home's ONE WebGL world. One renderer and one
// canvas, created lazily after the intro (mm:intro-done) and an idle moment, moved from stage to stage with
// appendChild (the context survives the move), one camera rig, one fog, one point shader (round sprites that shrink
// and dim with depth), the slow-frame degrade and the fallback switch. Stages (« Le relevé » in the stand film, then
// « La galerie des ateliers ») add their content as layers; the world renders on demand, only while the stage that
// holds the canvas is on screen: 0 frames at rest, 0 frames off screen.
//
//   const { getMonde } = await import("./monde/monde");   // the lazy chunk: three + the world
//   const monde = await getMonde();                       // null: plates (see ./gate.ts)
//   const stage = monde.mountStage(el, "galerie");        // el: a positioned box; the canvas fills it when active
//   const off = monde.addLayer("galerie", { object, update(f) { …; return animating; }, dispose() { … } }, "galerie");
//   stage.activate();                                     // the canvas moves into el (only one stage holds it)
//   monde.invalidate();                                   // something changed: one frame
//
// The README beside this file documents the API, the budgets and how a stage hands the camera on.
import * as THREE from "three";
import { gsap, whenIntroDone } from "../../../lib/motion";
import { mondeCapable, mondeForced, setMondeState, getMondeState, getMondeReason, resetMondeState, type MondeReason } from "./gate";

export { mondeCapable, mondeForced, mondeFlag, onMondeState, getMondeState, getMondeReason, isMondeFallback, setMondeState, type MondeState, type MondeReason } from "./gate";

/* ── Types ─────────────────────────────────────────────────────────────────────────────────────────────────── */

/** Quality level. 0: as designed. 1: after 30 slow frames (> 20 ms): DPR 1 and points × .6 (§9.13.4). */
export type Quality = { level: 0 | 1 | 2; dpr: number; points: number };

/** What a layer and a frame callback receive. W, H in CSS px (the stage's box), dpr the renderer's pixel ratio. */
export type FrameInfo = { time: number; dt: number; W: number; H: number; dpr: number; stage: string; quality: Quality };

export type Layer = {
  /** Scene content: added under its stage's group, shown only while that stage holds the canvas. */
  object?: THREE.Object3D;
  /** Before each render of its stage. Return true to ask for another frame (an animation still running). */
  update?(f: FrameInfo): boolean | void;
  /** The stage's box changed (CSS px) or the pixel ratio did. */
  resize?(W: number, H: number, dpr: number): void;
  /** The quality level changed (the slow-frame degrade): show `q.points` of the points (any prefix is uniform). */
  quality?(q: Quality): void;
  /** The world is going away (a fallback, or the page): free geometry, materials, textures. */
  dispose?(): void;
};

export type StageHandle = {
  readonly name: string;
  readonly el: HTMLElement;
  /** True while this stage holds the canvas. */
  readonly current: boolean;
  /** Moves the canvas into this stage's box (and keeps it there until another stage activates). */
  activate(): void;
  /** Gives the canvas back to the previously active stage, if it still wants it. */
  deactivate(): void;
  /** Forgets the stage (its layers stay until removed). */
  release(): void;
};

/** A camera move, in the plates' own language (stand-v4.ts Shot): eye, target, vertical fov in degrees, lens shift
 *  (sx, sy: where the target lands, in NDC), and how level the camera stays (lv 1: verticals vertical; less: it
 *  looks down at its target, a gentle aerial). */
export type MondeShot = { eye: readonly [number, number, number]; target: readonly [number, number, number]; fov: number; sx: number; sy: number; lv?: number };
/** A rect of the stage (CSS px) the projection is mapped into: plate registration (the frame of a plate on screen). */
export type MondeRect = { x: number; y: number; w: number; h: number };

export interface Monde {
  readonly renderer: THREE.WebGLRenderer;
  readonly canvas: HTMLCanvasElement;
  readonly scene: THREE.Scene;
  /** The one camera rig. Stages place it with `place()`, which also records `shot` for the next stage. */
  readonly camera: THREE.PerspectiveCamera;
  /** The last shot placed (world units): the next stage can start its camera from it (one continuous move). */
  readonly shot: MondeShot | null;
  /** Shared uniforms for the point shader and the fog (spread them into a ShaderMaterial's uniforms). */
  readonly uniforms: MondeUniforms;
  readonly quality: Quality;
  readonly size: { W: number; H: number; dpr: number };
  readonly isFallback: boolean;
  /** The stage currently holding the canvas, or null. */
  readonly stage: string | null;
  mountStage(el: HTMLElement, name: string): StageHandle;
  addLayer(name: string, layer: Layer, stage: string): () => void;
  /** Called every tick while the active stage is on screen; return true to ask for a frame. Returns the unsubscribe. */
  onFrame(fn: (f: FrameInfo) => boolean | void): () => void;
  onQuality(fn: (q: Quality) => void): () => void;
  onFallback(fn: (why: MondeReason) => void): () => void;
  /** Sets the fog (sRGB hex; distances in world units). `on` 0 fades points to transparency instead. */
  setFog(f: { color?: number; near?: number; far?: number; on?: number }): void;
  /** Places the camera rig for `shot` on a W × H stage, optionally mapped into `rect` (plate registration). */
  place(shot: MondeShot, rect?: MondeRect): THREE.PerspectiveCamera;
  /** Asks for one frame. */
  invalidate(): void;
  /** Renders now (stills, QA). */
  renderNow(): void;
  /** Gives up: the stages show their plates (final for the visit). */
  fallback(why: MondeReason): void;
  /** An sRGB colour as the raw numbers the world draws with (no colour management: plates and points share sRGB). */
  color(hex: number): THREE.Color;
  /** A texture from an image URL, downscaled once to ≤ maxW px (CSS budget: 1 280 desktop, 960 phones). */
  texture(url: string, maxW?: number): Promise<THREE.Texture | null>;
  releaseTexture(url: string): void;
}

export type MondeUniforms = {
  uMondeDpr: { value: number };
  uMondeTime: { value: number };
  uFogColor: { value: THREE.Vector3 };
  uFogNear: { value: number };
  uFogFar: { value: number };
  uFogOn: { value: number };
};

/* ── The shared point shader (GLSL3) ──────────────────────────────────────────────────────────────────────────── */

/** Round sprites that shrink and dim with depth, and the fog, shared by every stage (§9.13 « one point shader »).
 *  Vertex: `MONDE_GLSL.pars` then `MONDE_GLSL.vertex` before main(); fragment: `MONDE_GLSL.pars` and
 *  `MONDE_GLSL.fragment`. Sizes are CSS px at the reference distance `ref` (world units). */
export const MONDE_GLSL = {
  pars: /* glsl */`
uniform float uMondeDpr, uMondeTime, uFogNear, uFogFar, uFogOn;
uniform vec3 uFogColor;`,
  vertex: /* glsl */`
// device-px size of a sprite of px CSS px at distance ref, shrinking (and growing) with depth within [lo, hi]
float mondeSize(float px, float dist, float ref, float lo, float hi) { return max(px * clamp(ref / max(dist, 1e-3), lo, hi) * uMondeDpr, 1.); }
// alpha dims with depth beyond ref (never below .4: far points stay legible)
float mondeDim(float dist, float ref) { return clamp(sqrt(ref / max(dist, 1e-3)), .4, 1.); }
// 0 near, 1 lost in the fog
float mondeFog(float dist) { return smoothstep(uFogNear, uFogFar, dist); }`,
  fragment: /* glsl */`
// a round sprite with a soft rim (never a square, never a hard disc)
float mondeSprite(vec2 pc) { float r = length(pc - .5); return smoothstep(.5, .3, r); }
// premultiplied output: to the fog colour (uFogOn 1) or to transparency (uFogOn 0)
vec4 mondeOut(vec3 col, float a, float fog) {
  col = mix(col, uFogColor, fog * uFogOn);
  a *= 1. - fog * (1. - uFogOn);
  return vec4(col * a, a);
}`,
  /** The hologram's palette (« Le relevé », §9.17), shared by every stage whose points carry the wave: vertex side. */
  palette: /* glsl */`
const vec3 IVORY = vec3(.953, .933, .902);
const vec3 WARM = vec3(1., .972, .925);
const vec3 SIGNAL = vec3(.878, .404, .353);
const vec3 LAQUE = vec3(.86, .31, .26);           // the lacquer as light: between --maison-lit and --maison-signal
const vec3 VIF = vec3(.431, .168, .137);          // the wave's ink on the day: deeper, warmer (--points-vif)`,
  /** The hologram's finish (§9.17), after `fragment`: the point (a faint interlace, 2 px in 4, ≤ 4 %, and a hint of
   *  chromatic offset at the sprite's rim, a little stronger where the wave passes) and its halo (a gaussian of light,
   *  drawn one point in five by a second draw call). */
  holo: /* glsl */`
vec4 mondeHoloPoint(vec2 pc, vec3 c, float va, float fog, float holo, float wave) {
  float a = mondeSprite(pc) * va;
  if (a < .003) return vec4(0.);
  float line = step(.5, fract(gl_FragCoord.y / (4. * uMondeDpr)));
  a *= 1. - .04 * holo * line;
  float rim = (pc.x - .5) * 2.;
  vec3 col = c * vec3(1. + .16 * rim * holo * (.5 + wave), 1., 1. - .16 * rim * holo * (.5 + wave));
  return mondeOut(col, a, fog);
}
float mondeHalo(vec2 pc, float va, float fog) {
  float hr = length(pc - .5) * 2.;
  return exp(-hr * hr * 3.4) * (1. - smoothstep(.78, 1., hr)) * va * (1. - fog);
}`,
};

/* ── The world ────────────────────────────────────────────────────────────────────────────────────────────────── */

/** w × h: the box's size as its ResizeObserver last reported it (0 until then), so a pick never reads layout. */
type StageRec = { name: string; el: HTMLElement; active: boolean; at: number; seen: boolean; w: number; h: number; handle: StageHandle };
type LayerRec = { name: string; stage: string; layer: Layer };

const PHONE = "(max-width: 767px), (pointer: coarse) and (max-width: 1023px)";
const SLOW_MS = 20;
const SLOW_FRAMES = 30;
// The last rung (finition, 4 Dec): a phone that scrolls at 30–45 fps keeps its ring at a leaner level instead of
// swapping it for the flat strip mid-gesture. Only a sustained crawl (< 22 fps, back-to-back frames) gives the plates.
const CRAWL_MS = 45;
const CRAWL_FRAMES = 45;
// The page's own pace (7 Dec): iOS draws animation frames at 30 fps in Low Power Mode or when the phone is hot, and
// a browser may hold a page to a lower rate for its own reasons. Under such a cap every gap is ~33 ms whatever the
// world draws, so the degrade above took a capable iPhone down to its blurriest level for nothing. A gap is now judged
// against the page's pace: the interval between two ticks after two ticks without a draw (it owes nothing to the
// world's GPU work), its low decile over the last CADENCE_N such intervals. At 60 Hz and above nothing changes.
const CADENCE_N = 48;
const CADENCE_MIN = 16;
// A lost context (Opus, 4 Dec): iOS takes a page's GPU memory back on an app or tab switch, a return through the
// back-forward cache, a memory warning; until now that loss was a fallback, and a fallback is final for the visit:
// from then on the home showed the flat strip instead of its ring (« carrousel horizontal sporadique »). The page
// already asks to keep its context (preventDefault) and three re-creates its state and re-uploads every texture and
// buffer it still holds when the browser restores it; the world waits for that, counting visible time only. A context
// that does not come back in time, or a third loss, is the same fallback as before.
const LOST_GRACE_MS = 2000;
const LOST_RESTORES = 2;

class World implements Monde {
  readonly renderer: THREE.WebGLRenderer;
  readonly canvas: HTMLCanvasElement;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 1, 0.1, 260);
  shot: MondeShot | null = null;
  readonly uniforms: MondeUniforms = {
    uMondeDpr: { value: 1 }, uMondeTime: { value: 0 },
    uFogColor: { value: new THREE.Vector3(14 / 255, 14 / 255, 16 / 255) }, uFogNear: { value: 40 }, uFogFar: { value: 90 }, uFogOn: { value: 0 },
  };
  quality: Quality = { level: 0, dpr: 1, points: 1 };
  size = { W: 1, H: 1, dpr: 1 };
  isFallback = false;

  private stages: StageRec[] = [];
  private cur: StageRec | null = null;
  private groups = new Map<string, THREE.Group>();
  private layers: LayerRec[] = [];
  private frames = new Set<(f: FrameInfo) => boolean | void>();
  private qualityFns = new Set<(q: Quality) => void>();
  private fallbackFns = new Set<(why: MondeReason) => void>();
  private textures = new Map<string, { tex: Promise<THREE.Texture | null>; refs: number }>();
  private dirty = true;
  private visible = false;
  private time = 0;
  private io: IntersectionObserver;
  private ro: ResizeObserver;
  private phone = window.matchMedia(PHONE);
  // slow-frame watch: only frames rendered back to back count (a scroll in progress), after a warm-up
  private lastRender = 0;
  private renderedLast = false;
  private drawn = false; // a frame has been drawn: the world may rest behind the menu
  private warm = 24;
  private slow = 0;
  // the page's pace: idle tick intervals (a ring), the ticks since the last draw, the low decile (0: not known yet)
  private readonly cadence = new Float32Array(CADENCE_N);
  private readonly cadenceSorted = new Float32Array(CADENCE_N);
  private cadenceCount = 0;
  private cadenceAt = 0;
  private cadenceFresh = 0;
  private lastTick = 0;
  private idleTicks = 0;
  private paceMs = 0;
  private readonly tickFn = (t: number, dt: number) => this.tick(t, dt);
  private contextLost = false;
  private losses = 0;
  private lostT = 0;
  private readonly lost = (e: Event) => {
    e.preventDefault();
    if (this.isFallback || this.contextLost) return;
    if (++this.losses > LOST_RESTORES) { this.fallback("context-lost"); return; }
    this.contextLost = true;
    this.renderedLast = false;
    this.canvas.style.visibility = "hidden";
    this.awaitRestore();
  };
  /** The grace runs while the page is shown: a page in the background is given its context back when it returns. */
  private readonly awaitRestore = () => {
    window.clearTimeout(this.lostT);
    document.removeEventListener("visibilitychange", this.awaitRestore);
    if (!this.contextLost || this.isFallback) return;
    if (document.hidden) { document.addEventListener("visibilitychange", this.awaitRestore); return; }
    this.lostT = window.setTimeout(() => { if (this.contextLost) this.fallback("context-lost"); }, LOST_GRACE_MS);
  };
  private readonly restored = () => {
    window.clearTimeout(this.lostT);
    document.removeEventListener("visibilitychange", this.awaitRestore);
    if (!this.contextLost || this.isFallback) return;
    this.contextLost = false;
    // three has rebuilt its state on the same context (its own listener runs first: it was added first); the next
    // frame re-uploads and recompiles, a cost that is not a slow frame
    this.warm = 24; this.slow = 0; this.renderedLast = false;
    this.size = { ...this.size, dpr: -1 };
    this.resize();
    this.dirty = true;
  };

  constructor() {
    const canvas = document.createElement("canvas");
    canvas.className = "monde-canvas";
    canvas.setAttribute("aria-hidden", "true");
    Object.assign(canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%", display: "block", pointerEvents: "none", visibility: "hidden" });
    this.canvas = canvas;
    const phone = this.phone.matches;
    // the context first (a refusal is a quiet fallback, never a console error), then three on it
    const attrs: WebGLContextAttributes = {
      alpha: true, premultipliedAlpha: true, antialias: !phone && window.devicePixelRatio < 2,
      powerPreference: "high-performance", preserveDrawingBuffer: false, stencil: false, depth: true,
    };
    const context = canvas.getContext("webgl2", attrs);
    if (!context) throw new Error("WebGL2 refused");
    this.renderer = new THREE.WebGLRenderer({ canvas, context, ...attrs });
    // the plates are sRGB pixels; the world draws in the same numbers (no conversion either way)
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.autoClear = true;
    canvas.addEventListener("webglcontextlost", this.lost);
    canvas.addEventListener("webglcontextrestored", this.restored);
    this.io = new IntersectionObserver(entries => {
      for (const e of entries) {
        const s = this.stages.find(r => r.el === e.target);
        if (s) s.seen = e.isIntersecting;
      }
      const v = !!this.cur?.seen;
      if (v !== this.visible) { this.visible = v; this.dirty = true; this.renderedLast = false; }
    }, { rootMargin: "10% 0px 10% 0px" });
    // Every stage's box is watched from its mount (read here, after layout): the canvas then moves into a box whose
    // size is already known, never with a layout forced in the middle of a scroll frame (the ring's entry, 6 Dec: 23 ms).
    this.ro = new ResizeObserver(entries => {
      for (const e of entries) {
        const s = this.stages.find(r => r.el === e.target);
        if (s) { s.w = s.el.clientWidth; s.h = s.el.clientHeight; }
      }
      // (8 Dec) A canvas given another size is emptied, and the next draw came with the next tick: one frame of bare
      // page at every step of a stage that changes size (a window being resized, a phone that resizes the page while
      // its bars fold: the scene « se vide » through the fold). The observer runs before this frame is painted: the
      // scene is drawn again here, in the frame that resized it.
      if (this.resize() && this.visible) this.renderNow();
    });
    gsap.ticker.add(this.tickFn);
  }

  get stage() { return this.cur?.name ?? null; }

  color(hex: number) { return new THREE.Color().setRGB(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255, THREE.LinearSRGBColorSpace); }

  setFog(f: { color?: number; near?: number; far?: number; on?: number }) {
    const U = this.uniforms;
    if (f.color !== undefined) U.uFogColor.value.set(((f.color >> 16) & 255) / 255, ((f.color >> 8) & 255) / 255, (f.color & 255) / 255);
    if (f.near !== undefined) U.uFogNear.value = f.near;
    if (f.far !== undefined) U.uFogFar.value = f.far;
    if (f.on !== undefined) U.uFogOn.value = f.on;
    const c = U.uFogColor.value;
    if (!this.scene.fog) this.scene.fog = new THREE.Fog(0, U.uFogNear.value, U.uFogFar.value);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.setRGB(c.x, c.y, c.z, THREE.LinearSRGBColorSpace);
    fog.near = U.uFogNear.value; fog.far = U.uFogFar.value;
    this.invalidate();
  }

  /* stages */
  mountStage(el: HTMLElement, name: string): StageHandle {
    window.clearTimeout(this.retireT);
    const existing = this.stages.find(s => s.name === name);
    if (existing) {
      if (existing.el !== el) {
        this.io.unobserve(existing.el); this.ro.unobserve(existing.el);
        existing.el = el; existing.w = existing.h = 0;
        this.io.observe(el); this.ro.observe(el);
      }
      return existing.handle;
    }
    const world = this;
    const rec: StageRec = {
      name, el, active: false, at: 0, seen: false, w: 0, h: 0,
      handle: {
        name, get el() { return rec.el; }, get current() { return world.cur === rec; },
        activate() { rec.active = true; rec.at = performance.now(); world.pick(); },
        deactivate() { rec.active = false; world.pick(); },
        release() { rec.active = false; world.io.unobserve(rec.el); world.ro.unobserve(rec.el); world.stages = world.stages.filter(s => s !== rec); world.pick(); world.retireSoon(); },
      },
    };
    this.stages.push(rec);
    this.io.observe(el);
    this.ro.observe(el);
    if (!this.groups.has(name)) { const g = new THREE.Group(); g.name = `stage:${name}`; g.visible = false; this.groups.set(name, g); this.scene.add(g); }
    return rec.handle;
  }

  /** The canvas goes to the most recently activated stage that still wants it. */
  private pick() {
    const next = this.stages.filter(s => s.active).sort((a, b) => b.at - a.at)[0] ?? null;
    if (next === this.cur) return;
    this.cur = next;
    this.groups.forEach((g, n) => { g.visible = !!next && n === next.name; });
    if (!next) { this.canvas.style.visibility = "hidden"; this.visible = false; return; }
    if (this.canvas.parentElement !== next.el) next.el.appendChild(this.canvas);
    this.visible = next.seen || isOnScreen(next.el);
    this.resize();
    this.warm = 24; this.slow = Math.max(0, this.slow - 10); this.renderedLast = false;
    this.dirty = true;
  }

  private dprFor(W: number, H: number) {
    if (this.quality.level === 2) return this.phone.matches ? 0.8 : 1;
    if (this.quality.level === 1) return 1;
    const cap = Math.min(window.devicePixelRatio || 1, this.phone.matches ? 1.35 : 2);
    const budget = this.phone.matches ? 1.0e6 : 3.7e6; // device pixels: leaner fill-rate on phones for 60fps
    return Math.max(1, Math.min(cap, Math.sqrt(budget / Math.max(1, W * H))));
  }

  /** True when the canvas took another size (it is empty until the next draw). */
  private resize() {
    const cur = this.cur, el = cur?.el;
    if (!cur || !el || this.isFallback) return false;
    // (the observed size; a box not yet reported is read once)
    const W = Math.max(1, cur.w || el.clientWidth), H = Math.max(1, cur.h || el.clientHeight);
    const dpr = this.dprFor(W, H);
    if (W === this.size.W && H === this.size.H && dpr === this.size.dpr) return false;
    this.size = { W, H, dpr };
    this.quality = { ...this.quality, dpr };
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(W, H, false);
    this.uniforms.uMondeDpr.value = dpr;
    for (const l of this.layers) l.layer.resize?.(W, H, dpr);
    this.dirty = true;
    return true;
  }

  /* layers and hooks */
  addLayer(name: string, layer: Layer, stage: string) {
    if (!this.groups.has(stage)) { const g = new THREE.Group(); g.name = `stage:${stage}`; g.visible = this.cur?.name === stage; this.groups.set(stage, g); this.scene.add(g); }
    const rec: LayerRec = { name, stage, layer };
    this.layers.push(rec);
    if (layer.object) this.groups.get(stage)!.add(layer.object);
    layer.resize?.(this.size.W, this.size.H, this.size.dpr);
    if (this.quality.level) layer.quality?.(this.quality);
    this.dirty = true;
    return () => {
      this.layers = this.layers.filter(l => l !== rec);
      if (layer.object) layer.object.removeFromParent();
      layer.dispose?.();
      this.dirty = true;
    };
  }
  onFrame(fn: (f: FrameInfo) => boolean | void) { this.frames.add(fn); return () => { this.frames.delete(fn); }; }
  onQuality(fn: (q: Quality) => void) { this.qualityFns.add(fn); return () => { this.qualityFns.delete(fn); }; }
  onFallback(fn: (why: MondeReason) => void) {
    if (this.isFallback) { fn(getMondeReason()); return () => {}; }
    this.fallbackFns.add(fn); return () => { this.fallbackFns.delete(fn); };
  }
  invalidate() { this.dirty = true; }

  place(shot: MondeShot, rect?: MondeRect) {
    const cam = this.camera, { W, H } = this.size;
    const aspect = rect ? rect.w / rect.h : W / H;
    cam.fov = shot.fov; cam.aspect = aspect; cam.near = 0.1; cam.far = 260;
    cam.position.set(shot.eye[0], shot.eye[1], shot.eye[2]);
    cam.up.set(0, 1, 0);
    const lv = shot.lv ?? 1;
    _t.set(shot.target[0], shot.target[1] + (shot.eye[1] - shot.target[1]) * lv, shot.target[2]);
    cam.lookAt(_t);
    cam.updateMatrixWorld(true);
    cam.updateProjectionMatrix();
    const proj = _v.set(shot.target[0], shot.target[1], shot.target[2]).project(cam);
    const P = cam.projectionMatrix.elements;
    P[8] = -(shot.sx - proj.x); P[9] = -(shot.sy - proj.y);
    if (rect) {
      _m.set(rect.w / W, 0, 0, (2 * rect.x + rect.w) / W - 1, 0, rect.h / H, 0, 1 - (2 * rect.y + rect.h) / H, 0, 0, 1, 0, 0, 0, 0, 1);
      cam.projectionMatrix.premultiply(_m);
    }
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    this.shot = { ...shot, eye: [...shot.eye] as [number, number, number], target: [...shot.target] as [number, number, number] };
    return cam;
  }

  /* textures */
  texture(url: string, maxW = this.phone.matches ? 960 : 1280) {
    const hit = this.textures.get(url);
    if (hit) { hit.refs++; return hit.tex; }
    const tex = (async () => {
      const img = new Image();
      img.decoding = "async";
      img.src = url;
      try { await img.decode(); } catch { return null; }
      return textureFromBitmap(img, maxW, this.renderer);
    })();
    this.textures.set(url, { tex, refs: 1 });
    if (process.env.NODE_ENV !== "production" && this.textures.size > 4) console.warn(`[monde] ${this.textures.size} textures resident (budget 4, §9.13.4)`);
    return tex;
  }
  releaseTexture(url: string) {
    const hit = this.textures.get(url);
    if (!hit || --hit.refs > 0) return;
    this.textures.delete(url);
    hit.tex.then(t => t?.dispose());
  }

  /* the clock */
  private tick(_t: number, dtMs: number) {
    const now = performance.now();
    const interval = now - this.lastTick;
    this.lastTick = now;
    if (this.idleTicks >= 2 && interval > 0 && interval < 250) this.notePace(interval);
    this.idleTicks++;
    if (this.isFallback || this.contextLost || !this.cur || !this.visible || document.hidden) { this.renderedLast = false; return; }
    // The menu covers the page: once the world has drawn a frame, it keeps that last image and does not advance its
    // clock or run its callbacks. The ticker stays registered; the first tick after the attribute goes resumes with a draw.
    if (this.drawn && document.documentElement.hasAttribute("data-menu-open")) {
      this.dirty = true; this.renderedLast = false; return;
    }
    const dt = Math.min(dtMs, 64) / 1000;
    this.time += dt;
    this.uniforms.uMondeTime.value = this.time;
    const f: FrameInfo = { time: this.time, dt, W: this.size.W, H: this.size.H, dpr: this.size.dpr, stage: this.cur.name, quality: this.quality };
    for (const fn of this.frames) if (fn(f)) this.dirty = true;
    if (!this.dirty) { this.renderedLast = false; return; }
    this.dirty = false;
    this.draw(f);
  }

  private draw(f: FrameInfo) {
    try {
      for (const l of this.layers) if (l.stage === f.stage && l.layer.update?.(f)) this.dirty = true;
      this.renderer.render(this.scene, this.camera);
      // an empty frame hides the canvas (no layer to composite)
      const v = this.renderer.info.render.calls > 0 ? "visible" : "hidden";
      if (this.canvas.style.visibility !== v) this.canvas.style.visibility = v;
      this.drawn = true;
      this.idleTicks = 0;
    } catch (err) {
      console.error("[monde]", err);
      this.fallback("error");
      return;
    }
    this.watch();
  }

  /** The slow-frame degrade (§9.13.4): 30 slow frames → DPR 1 and points × .6; 30 more → the plates. */
  private watch() {
    const now = performance.now();
    const gap = now - this.lastRender;
    this.lastRender = now;
    if (!this.renderedLast) { this.renderedLast = true; return; }
    if (this.warm > 0) { this.warm--; return; }
    if (gap > 250) return; // a pause, a tab switch: not a frame time
    // judged against the page's own pace: under a 30 fps cap a 33 ms gap is the pace, not a slow frame
    const slowMs = Math.max(SLOW_MS, this.paceMs * 1.25), crawlMs = Math.max(CRAWL_MS, this.paceMs * 1.6);
    if (this.quality.level === 2) {
      // Only a crawl counts now; an ordinary uneven phone frame pays it back at once.
      if (gap > crawlMs) this.slow++;
      else this.slow = Math.max(0, this.slow - 1);
      if (this.slow < CRAWL_FRAMES) return;
      this.slow = 0;
      if (!mondeForced()) this.fallback("slow");
      return;
    }
    if (gap > slowMs) this.slow++;
    else this.slow = Math.max(0, this.slow - 0.5);
    if (this.slow < SLOW_FRAMES) return;
    this.slow = 0; this.warm = 24;
    this.quality = this.quality.level === 0 ? { level: 1, dpr: 1, points: 0.6 } : { level: 2, dpr: 1, points: 0.38 };
    this.size = { ...this.size, dpr: -1 };
    this.resize();
    for (const l of this.layers) l.layer.quality?.(this.quality);
    for (const fn of this.qualityFns) fn(this.quality);
    this.dirty = true;
  }

  /** One idle tick interval into the ring; the low decile is re-read every 8 new ones (a sort of at most 48 floats). */
  private notePace(ms: number) {
    this.cadence[this.cadenceAt] = ms;
    this.cadenceAt = (this.cadenceAt + 1) % CADENCE_N;
    if (this.cadenceCount < CADENCE_N) this.cadenceCount++;
    if (this.cadenceCount < CADENCE_MIN || ++this.cadenceFresh < 8) return;
    this.cadenceFresh = 0;
    const n = this.cadenceCount, sorted = this.cadenceSorted.subarray(0, n);
    sorted.set(this.cadence.subarray(0, n));
    sorted.sort();
    this.paceMs = sorted[Math.floor(n * 0.1)];
  }

  renderNow() {
    if (this.isFallback || this.contextLost || !this.cur) return;
    this.dirty = false;
    this.draw({ time: this.time, dt: 0, W: this.size.W, H: this.size.H, dpr: this.size.dpr, stage: this.cur.name, quality: this.quality });
  }

  fallback(why: MondeReason) {
    if (this.isFallback) return;
    this.isFallback = true;
    setMondeState("fallback", why);
    this.canvas.style.visibility = "hidden";
    for (const fn of this.fallbackFns) { try { fn(why); } catch { /* a stage's own plates */ } }
    this.dispose();
  }

  /** No stage is left (the home was left by a client-side route): after a moment the world retires, so no WebGL
   *  context, framebuffer or ticker stays alive behind the other pages. The next visit of the home makes a new one
   *  (a stage that remounts at once, on a media-query change, keeps this one). */
  private retireT = 0;
  private retireSoon() {
    window.clearTimeout(this.retireT);
    if (this.stages.length || this.isFallback) return;
    this.retireT = window.setTimeout(() => {
      if (this.stages.length || this.isFallback || this.retired) return;
      this.retired = true;
      this.dispose();
      retired(this);
    }, 1500);
  }
  private retired = false;

  private dispose() {
    window.clearTimeout(this.retireT);
    gsap.ticker.remove(this.tickFn);
    this.io.disconnect();
    this.ro.disconnect();
    for (const l of this.layers) { try { l.layer.dispose?.(); } catch { /* keep going */ } }
    this.layers = [];
    this.textures.forEach(t => t.tex.then(x => x?.dispose()));
    this.textures.clear();
    this.canvas.removeEventListener("webglcontextlost", this.lost);
    this.canvas.removeEventListener("webglcontextrestored", this.restored);
    window.clearTimeout(this.lostT);
    document.removeEventListener("visibilitychange", this.awaitRestore);
    this.contextLost = false;
    this.frames.clear(); this.qualityFns.clear(); this.fallbackFns.clear();
    this.stages = []; this.cur = null;
    this.renderer.dispose();
    // the context itself is given back now (not when the canvas is collected)
    try { this.renderer.forceContextLoss(); } catch { /* already lost */ }
    this.canvas.remove();
  }
}

/** A world that retired leaves the singleton free: the next getMonde() creates a new one. */
function retired(w: World) {
  pending = null;
  resetMondeState();
  const dbg = window as unknown as { __monde?: Monde };
  if (dbg.__monde === w) delete dbg.__monde;
}

const _t = new THREE.Vector3(), _v = new THREE.Vector3(), _m = new THREE.Matrix4();
const isOnScreen = (el: Element) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < window.innerHeight; };

/** The same texture, decoded and scaled off the main thread (6 Dec): drawn into a canvas, a plate was decoded again on
 *  the main thread when the canvas was first uploaded (an AVIF of 3168 px: 100–230 ms in one task, during the reader's
 *  first scroll). A bitmap made from the <img> itself is decoded on the main thread too (Chrome: 1.1 s for two plates
 *  in development); one made from the file's bytes (the HTTP cache's copy) is decoded on a worker. Flipped at creation
 *  (WebGL ignores flipY for a bitmap), closed with the texture; the canvas remains the fallback. */
export async function textureFromBitmap(img: HTMLImageElement, maxW: number, renderer?: THREE.WebGLRenderer) {
  if (!img.naturalWidth) return null;
  const w = Math.min(maxW, img.naturalWidth), h = Math.round((w * img.naturalHeight) / img.naturalWidth);
  let bmp: ImageBitmap;
  try {
    const bytes = await (await fetch(img.currentSrc || img.src, { cache: "force-cache" })).blob();
    bmp = await createImageBitmap(bytes, { resizeWidth: w, resizeHeight: h, resizeQuality: "high", imageOrientation: "flipY", premultiplyAlpha: "none" });
  } catch { return textureFromImage(img, maxW, renderer); }
  const t = new THREE.Texture(bmp);
  t.flipY = false;
  t.colorSpace = THREE.NoColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = Math.min(4, renderer?.capabilities.getMaxAnisotropy() ?? 1);
  t.needsUpdate = true;
  t.addEventListener("dispose", () => bmp.close());
  return t;
}

/** An image drawn once into a canvas of ≤ maxW px: a texture in the plates' own sRGB numbers, mipmapped. */
export function textureFromImage(img: HTMLImageElement, maxW: number, renderer?: THREE.WebGLRenderer) {
  if (!img.naturalWidth) return null;
  const w = Math.min(maxW, img.naturalWidth), h = Math.round((w * img.naturalHeight) / img.naturalWidth);
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = Math.min(4, renderer?.capabilities.getMaxAnisotropy() ?? 1);
  return t;
}

/* ── The singleton ────────────────────────────────────────────────────────────────────────────────────────────── */

let pending: Promise<Monde | null> | null = null;

const idle = () => new Promise<void>(res => {
  const w = window as Window & { requestIdleCallback?: (fn: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(() => res(), { timeout: 900 }); else window.setTimeout(res, 120);
});

/**
 * The world, created once per page (after mm:intro-done and an idle moment). Resolves null when the visit runs the
 * plates (a gate failed: see gate.ts) or when the WebGL2 context is refused. Every stage calls it; the first call
 * creates it.
 */
export function getMonde(): Promise<Monde | null> {
  if (pending) return pending;
  pending = (async () => {
    const cap = mondeCapable();
    if (!cap.ok) { setMondeState("off", cap.reason); return null; }
    if (getMondeState() === "fallback") return null;
    setMondeState("loading");
    await whenIntroDone();
    await idle();
    try {
      const w = new World();
      setMondeState("on");
      if (process.env.NODE_ENV !== "production") (window as unknown as { __monde?: Monde }).__monde = w;
      return w;
    } catch (err) {
      console.warn("[monde] no WebGL2 world, the plates hold the film", err);
      setMondeState("fallback", "no-webgl2");
      return null;
    }
  })();
  return pending;
}
