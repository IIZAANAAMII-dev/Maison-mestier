// « La galerie, un monde » (gallery v3; spec /v4/galerie-monde/spec.md, which completes direction §9.16, §9.20, §9.22).
// A stage of the home's ONE world (./monde.ts): « La rotonde blanche », entered by « La porte ».
//
// The page is a wall and the stand's last view (docked by « Replier ») is a door in it: the eye goes forward once
// through its red lacquer reveal (one ease drives the eye, its rise, the lens and card 0's distance: card 0 only
// shrinks), and stands in a round white hall (the wall is DOM, .gx-salle; its light comes from a tall window out of
// frame, upper left). A track of red lacquer pours out under the ring as a tide; the fifteen other cards drop out of
// their points, nearest first, and land; the front ones develop. The ring turns like the lacquer it stands on: liquid
// while it moves (one viscous flow signal L, exactly 0 at rest: ./galerie-visqueux.ts), crisp when it rests; every
// photograph has depth under the hand (depth maps baked into the photo atlas' alpha). On the way out the eye rises
// (z constant: never a round trip), the points fall as drops into the lacquer, the lacquer floods the floor and its
// last frame is the ground of « Nos essentiels ».
//
//   const g = mountGalerie(monde, { cards, phone, depth, onFlow, onHorizon });   // after monde.mountStage(el, "galerie")
//   await g.ready;                                      // atlases built, compiled
//   g.draw(frame);                                      // the score position (u, entry, exit), the door, the ring box
//   g.pick(x, y) → card id | -1; g.cardRect(id) → its flat rect on the stage (the hit link, the route's flight)
//
// Budgets (spec §14): five draw calls (the floor pass, the reflection pass, the 16 cards as ONE instanced mesh, their
// points as ONE cloud, the dust) + the door slab during the entry; textures: the photo atlas (RGB + depth in alpha),
// the drawings atlas and ≤ 2 heroes (≤ 4 resident); 25 k points (14 k phones) + 96 motes (40); at rest nothing moves
// but the dust, at 30 fps for ≤ 25 s after the last input (README « At rest »).
import * as THREE from "three";
import { mountPlanScene } from "./essentiels";
import { PLAN_PRINTS } from "./plan-cadrage";
import type { Monde, MondeShot, Quality } from "./monde";
import { CARD_FS, CARD_VS, DOOR_FS, DUST_FS, DUST_VS, FLOOR_FS, FS_VS, POINT_FS, POINT_VS } from "./galerie-shaders";
import { createViscous } from "./galerie-visqueux";
import { STAND_VUES } from "../../dessins/geometrie-stand";

/* ── Types ─────────────────────────────────────────────────────────────────────────────────────────────────── */

/** One atelier of the ring (the home passes the four offers, lib/offres.ts, in their order). */
export type GalerieCardSrc = {
  slug: string;
  /** The photograph (3:2), drawn into the atlas and, at full resolution, as the front card's hero. */
  photo: string;
  /** The house drawing (3:2 SVG, 600 × 400): ink on paper. */
  drawing: string;
};
export type GRect = { x: number; y: number; w: number; h: number };

/** One frame of the score (Galerie.tsx writes it from the scroll). */
export type GalerieFrame = {
  /** −entry … 0 the door becomes the ring; 0 … n − 1 the n ateliers (`cards`) at the front; then + exit, the flood. */
  u: number;
  /** 0 → 1 over the entry. */
  entry: number;
  /** 0 → 1 over the exit. */
  exit: number;
  /** 0 → 1 after the exit (the hold while « Nos essentiels » rises over the lacquer). */
  out?: number;
  plan?: number;
  studyEntry?: number;
  /** The door (stage px): where card 0 lies at entry 0, flat (the dock contract of « Replier »). */
  door: GRect | null;
  /** Where the formed ring must fit (stage px). */
  box: GRect;
  /** Card hovered (2 % closer, one light sweep, its depth opens) or −1. */
  hover: number;
  /** The pointer on the hovered card, −1 … 1 (x right, y up), or null. */
  ptr?: readonly [number, number] | null;
  /** Normalized pointer across the whole stage (−1 … 1), for subtle 3D camera & ambient photo parallax. */
  stagePtr?: readonly [number, number] | null;
  /** The finger's offset from its press (card widths, ±1), touch only. */
  drag?: number;
  /** Card unbending (pressed, before the route's flight) or −1. */
  press: number;
  /** Card under the finger or the pointer's press (it sinks a little and dims) or −1. */
  tap?: number;
  /** The ring is held (a drag or a swipe). */
  grab?: boolean;
  /** Card hidden (its image is flying to the atelier page) or −1. */
  gone: number;
  /** The route to the pressed card's atelier is being prepared (spec §10 « Open »): the other cards go to points. */
  open?: boolean;
  /** The atelier at the front (its hero texture). */
  active: number;
  /** The copy block's and the name's boxes (stage px): no reflection or dust over type. */
  copy?: GRect | null;
  name?: GRect | null;
};

export type Galerie = {
  readonly ready: Promise<void>;
  readonly isReady: boolean;
  draw(f: GalerieFrame): void;
  /** The card under a stage point (0–7 photographs, 8–15 drawings), or −1. Place k shows atelier k mod n. */
  pick(x: number, y: number): number;
  /** The card's rect on the stage if it lay flat where it is (CSS px), with its corner radius. */
  cardRect(id: number): (GRect & { r: number }) | null;
  /** The height (stage px) the formed ring takes in `box`. */
  span(W: number, H: number, box: GRect): number;
  /** The wall's foot on the stage (px from the top) for the resting ring: where the DOM wall meets the floor. */
  horizon(W: number, H: number, box: GRect): number;
  /** The flow signal L (−1 … 1), exactly 0 at rest. */
  readonly liquid: number;
  dispose(): void;
};

/* ── The ring ──────────────────────────────────────────────────────────────────────────────────────────────── */

/** The ring's places (45° apart: the front card and its two developed neighbours). The ateliers (`opts.cards`, the four
 *  offers) go round it twice: place k shows atelier k mod n, so the ring stays full and the last atelier stands on the
 *  first one's left. The visit turns through the n ateliers only (places 0 … n − 1): the exit's print leaves from
 *  place n − 1, the last atelier. */
const N = 8;
const STEP = (Math.PI * 2) / N;
type RingSpec = { rP: number; wP: number; rD: number; wD: number; liftD: number; floorGap: number };
/** spec §6.1: the drawings a row inside, lifted (D8): the two rows truly overlap. */
const RING_DESK: RingSpec = { rP: 4, wP: 1.9, rD: 3.5, wD: 1.42, liftD: 0.34, floorGap: 0.022 };
const RING_PHONE: RingSpec = { rP: 4.8, wP: 1.9, rD: 4.35, wD: 1.38, liftD: 0.3, floorGap: 0.022 };
const SP = [1, 0.98, 1.02, 0.98, 1.01, 0.98, 1.02, 0.99];
const YP = [0, 0.03, 0.01, 0.02, 0, 0.03, 0.01, 0.02];
const SD = [0.97, 1.04, 0.93, 1.0, 0.95, 1.03, 0.97, 0.94];
const YD = [0.02, 0.09, 0, 0.06, 0.12, 0.01, 0.08, 0.04];
/** The wall's radius (the DOM wall's foot), the room's eye before the door, how far it walks in. */
const RW = 24, EY0 = 1.5, WALK = 6.5;
/** The door's slab: its distance from the first eye, its thickness. */
const DOOR = { dw: 3.0, thick: 0.42 };

// (client review, 1 Dec: one kind of card in the ring, the eight photographs; the near three developed, the far side
// only points, never a card's back. The drawings' cards keep only their points, which join the exit's drawing.)
const DEV = { a0: (50 * Math.PI) / 180, a1: (80 * Math.PI) / 180, feather: 0.17, lift: 0.07 };
/** The survey's density per card (jittered cells: a scatter, never a lattice on screen). */
const LATTICE = { desk: { p: [96, 64], d: [30, 20] }, phone: { p: [66, 44], d: [24, 16] } } as const;
/** The same measured axonometric outline is printed by the receiving section. */
const PLAN = STAND_VUES.axo, PLAN_C = [351.6, 290] as const;
const SOL = { sol: 0x161618, low: 0x0d0d0f, lum: [242 / 255, 238 / 255, 230 / 255, 0.06] as const, on: 0xe0675a };

/** The hidden-line exporter emits absolute M/L polylines. Sample by length
 *  directly on their segments, preserving every break in the silhouette. */
function samplePlinth(count: number) {
  const edges: { x: number; y: number; dx: number; dy: number; end: number; length: number }[] = [];
  let x = 0, y = 0, total = 0;
  for (const command of PLAN.paths.socle.matchAll(/([ML])([-\d.]+) ([-\d.]+)/g)) {
    const nextX = Number(command[2]), nextY = Number(command[3]);
    const dx = nextX - x, dy = nextY - y, length = Math.hypot(dx, dy);
    if (command[1] === "L" && length > 0) {
      total += length;
      edges.push({ x, y, dx, dy, end: total, length });
    }
    x = nextX; y = nextY;
  }
  const samples = new Float32Array(count * 3);
  let seed = 9001;
  for (let i = 0; i < count; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const distance = total * seed / 4294967296;
    let low = 0, high = edges.length - 1;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (distance > edges[mid].end) low = mid + 1;
      else high = mid;
    }
    const edge = edges[low], t = 1 - (edge.end - distance) / edge.length;
    samples[3 * i] = edge.x + t * edge.dx;
    samples[3 * i + 1] = edge.y + t * edge.dy;
  }
  return samples;
}

/** `k`: the card's place on the ring; `tile`: its atelier (the atlas tile, the depth's pivot and gain, the hero). */
type Card = { id: number; kind: 0 | 1; k: number; tile: number; alpha: number; r: number; y: number; w: number; h: number };
type Ring = { spec: RingSpec; cards: Card[]; top: number };
function ringOf(spec: RingSpec, count: number): Ring {
  const cards: Card[] = [
    ...Array.from({ length: N }, (_, k) => { const w = spec.wP * SP[k], h = w / 1.5; return { id: k, kind: 0 as const, k, tile: k % count, alpha: k * STEP, r: spec.rP, y: YP[k] + h / 2, w, h }; }),
    ...Array.from({ length: N }, (_, k) => { const w = spec.wD * SD[k], h = w / 1.5; return { id: N + k, kind: 1 as const, k, tile: k % count, alpha: k * STEP + STEP / 2, r: spec.rD, y: spec.liftD + YD[k] + h / 2, w, h }; }),
  ];
  // (the front row's top: the lifted drawings stand a row further in, so on screen they rise less than the front
  // photograph even where their tops are higher)
  return { spec, cards, top: Math.max(...cards.filter(c => !c.kind).map(c => c.y + c.h / 2)) };
}

/* ── Easing ────────────────────────────────────────────────────────────────────────────────────────────────── */
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const span = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
const smooth = (a: number, b: number, v: number) => { const t = span(v, a, b); return t * t * (3 - 2 * t); };
const glide = (t: number) => { // cubic-bezier(.45, 0, .2, 1): mm-glide
  const x = clamp01(t);
  let lo = 0, hi = 1, u = x;
  for (let i = 0; i < 18; i++) { u = (lo + hi) / 2; const bx = 3 * u * (1 - u) ** 2 * 0.45 + 3 * u * u * (1 - u) * 0.2 + u ** 3; if (bx < x) lo = u; else hi = u; }
  return 3 * u * u * (1 - u) + u ** 3;
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** The turn under the scroll: it rests on each atelier, 0 … `last`, over `rest` of the way at either end of each
 *  step. (7 Dec, evening) A phone's scroll is native on the ring now (no rail): there each atelier keeps a longer
 *  settle at either end of its step (.16, the desk .1 under the wheel's own glide), so a swipe that stops near an
 *  atelier shows it nearly whole.
 *  (« Un seul défilement », 7 Dec, night: the rests stood the ring still under the finger, .17 of a screen per atelier
 *  on a phone.) `floor`: the share of the mean speed the turn keeps through its rests, a slow motion that never
 *  stops: the atelier passes its mark gently instead of waiting on it (on a phone, 7 % of a step between .16 before
 *  and .16 after it). */
export const detent = (u: number, last = N - 1, rest = 0.1, floor = 0) => {
  const c = Math.min(last, Math.max(0, u));
  const k = Math.max(0, Math.min(last - 1, Math.floor(c)));
  const x = c - k;
  return k + floor * x + (1 - floor) * smooth(rest, 1 - rest, x);
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (x: number, to: number, dt: number, tau: number) => { const n = x + (to - x) * (1 - Math.exp(-dt / tau)); return Math.abs(to - n) < 1e-4 ? to : n; };

/* ── Atlas: one 3:2 tile per atelier, in two columns (padded, so the lens's mip levels never bleed) ──────────── */

type AtlasSpec = { tileW: number; tileH: number; pad: number; W: number; H: number };
const atlasSpec = (phone: boolean, count: number): AtlasSpec => {
  const W = phone ? 960 : 1280, pad = 8;
  const tileW = W / 2 - 2 * pad, tileH = Math.round(tileW / 1.5);
  return { tileW, tileH, pad, W, H: Math.max(1, Math.ceil(count / 2)) * (tileH + 2 * pad) };
};

async function loadImage(url: string, signal?: AbortSignal): Promise<HTMLImageElement | null> {
  if (signal?.aborted) return null;
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  try { await img.decode(); } catch { return null; }
  return signal?.aborted ? null : img;
}

async function loadDrawing(url: string, signal?: AbortSignal): Promise<HTMLImageElement | null> {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    let svg = await res.text();
    svg = svg
      .replace(/rgb\(142 42 35\)/g, "rgb(26 23 20/.86)")
      .replace(/stroke:rgb\(246 243 237\)/g, "stroke:rgb(252 251 248)")
      .replace(/stroke-width:1\.25px/g, "stroke-width:2px")
      .replace(/stroke-width:1px/g, "stroke-width:1.5px")
      .replace("</style>", ".d-legende{display:none}</style>")
      .replace(/<svg([^>]*?)>/, (m, a: string) => (/\swidth=/.test(a) ? m : `<svg${a} width="1200" height="800">`));
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const src = URL.createObjectURL(blob);
    const img = await loadImage(src, signal);
    window.setTimeout(() => URL.revokeObjectURL(src), 4000);
    return img;
  } catch { return null; }
}

function makeCanvas(spec: AtlasSpec, ground: string) {
  const c = document.createElement("canvas");
  c.width = spec.W; c.height = spec.H;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = "high";
  return { canvas: c, ctx };
}

/** Draws a source rect into tile k, cover-fitted, with the picture stretched under the gutter (mips never bleed). */
function drawTile(ctx: CanvasRenderingContext2D, spec: AtlasSpec, k: number, img: CanvasImageSource, src: { x: number; y: number; w: number; h: number }, ground?: string) {
  const col = k % 2, row = Math.floor(k / 2);
  const cw = spec.tileW + 2 * spec.pad, ch = spec.tileH + 2 * spec.pad;
  const x = col * cw + spec.pad, y = row * ch + spec.pad;
  const ta = spec.tileW / spec.tileH, ia = src.w / src.h;
  let sw = src.w, sh = src.h, sx = src.x, sy = src.y;
  if (ia > ta + 1e-3) { sw = src.h * ta; sx += (src.w - sw) / 2; } else if (ia < ta - 1e-3) { sh = src.w / ta; sy += (src.h - sh) / 2; }
  if (ground) { ctx.fillStyle = ground; ctx.fillRect(x - spec.pad, y - spec.pad, cw, ch); }
  ctx.drawImage(img, sx, sy, sw, sh, x - spec.pad, y - spec.pad, cw, ch);
  ctx.drawImage(img, sx, sy, sw, sh, x, y, spec.tileW, spec.tileH);
}

/** The depth maps (public/galerie/profondeur, assets.md §1.4): one atlas of 312 × 208 cells and a JSON of pivots.
 *  The bake writes its cards in its atlas order (art/galerie/profondeur.py: cell c at column c mod 2, row ⌊c / 2⌋), which
 *  is not the ring's: every card finds its own cell by its slug (`cell`, the JSON's key order). */
type DepthCard = { pivot: number; gain: number; cap: number; cell: number };
type DepthSet = { img: HTMLImageElement; cards: Record<string, DepthCard>; cellW: number; cellH: number };
async function loadDepth(base: string | undefined, phone: boolean, signal?: AbortSignal): Promise<DepthSet | null> {
  if (!base) return null;
  try {
    const res = await fetch(base + "profondeur.json", { signal });
    if (!res.ok) return null;
    const j = await res.json() as { atlas?: { l?: string; m?: string }; cards?: Record<string, Partial<DepthCard> & { pivotM?: number }> };
    const file = (phone ? j.atlas?.m : j.atlas?.l) ?? j.atlas?.l;
    if (!file) return null;
    const img = await loadImage(base + file, signal);
    if (!img) return null;
    const entries = Object.entries(j.cards ?? {});
    const cards: Record<string, DepthCard> = {};
    entries.forEach(([slug, c], cell) => { cards[slug] = { pivot: (phone ? c.pivotM : undefined) ?? c.pivot ?? 0.5, gain: c.gain ?? 1, cap: c.cap ?? 0.015, cell }; });
    const rows = Math.max(1, Math.ceil(entries.length / 2));
    return { img, cards, cellW: img.naturalWidth / 2, cellH: img.naturalHeight / rows };
  } catch { return null; }
}

/* ── Camera ────────────────────────────────────────────────────────────────────────────────────────────────── */

const FOV = 34;
const focal = (H: number) => H / 2 / Math.tan((FOV * Math.PI) / 360);
type Fit = { D: number; E: number; sx: number; sy: number; span: number; F: number };

/** The formed ring, fitted into `box` (stage px), as in the client's reference: seen from a little above with a level
 *  camera (a shifted lens: every card stays upright), the far side rising behind the front row. The front photograph
 *  takes 36–40 % of the width on desktop and 75–78 % on phones, as far as the box's height allows. */
function ringShot(W: number, H: number, box: GRect, phone: boolean, ring: Ring): Fit {
  const F = focal(H);
  const { rP, wP } = ring.spec, hP = wP / 1.5, top = ring.top;
  const share = phone ? 0.765 : Math.min(0.58, Math.max(0.41, 0.41 + (H / W - 0.7) * 0.3));
  let D = rP + (F * wP) / Math.min(720, W * share);
  // (the far side is points in the fog now: the ring needs less rise above the front row, the front card takes it)
  const RISE = phone ? 0.24 : 0.26, RISE_MIN = phone ? 0.08 : 0.05;
  const need = (d: number) => (F * (top + RISE_MIN * hP)) / (d - rP);
  if (need(D) > box.h) D = rP + (F * (top + RISE_MIN * hP)) / box.h;
  const rise = Math.min(RISE * F * hP / (D - rP), box.h - (F * top) / (D - rP));
  const E = top + rise / (F * (1 / (D - rP) - 1 / (D + rP)));
  const horizon = box.y + box.h - (F * E) / (D - rP);
  const ty = horizon + (F * E) / D;
  const cx = box.x + box.w / 2;
  return { D, E, sx: (2 * cx) / W - 1, sy: 1 - (2 * ty) / H, span: (F * top) / (D - rP) + rise, F };
}

/** The first card, flat, at its rest in the formed ring (stage px; level lens of `place`: a point at depth d projects
 *  at F/d, the target at the shift). The film lands its last view there and the door is that rect: the walk in keeps
 *  the picture in place while the wall's opening passes and the ring forms around it (5 Dec: no « Salons » stop). */
export function frontRest(W: number, H: number, box: GRect, phone: boolean, count: number): GRect {
  const ring = ringOf(phone ? RING_PHONE : RING_DESK, Math.max(1, Math.min(N, count)));
  const fit = ringShot(W, H, box, phone, ring), c0 = ring.cards[0], k = fit.F / (fit.D - c0.r);
  const w = c0.w * k, h = c0.h * k;
  const cy = ((1 - fit.sy) * H) / 2 + (fit.E - c0.y) * k - (fit.F * fit.E) / fit.D;
  return { x: ((1 + fit.sx) * W) / 2 - w / 2, y: cy - h / 2, w, h };
}

/* ── The stage ─────────────────────────────────────────────────────────────────────────────────────────────── */

type Opts = {
  cards: GalerieCardSrc[]; phone: boolean; signal?: AbortSignal;
  shared?: boolean;
  onPaint?(lacquer: boolean): void;
  /** The depth maps' folder (with its trailing slash), e.g. "/galerie/profondeur/". */
  depth?: string;
  /** The flow signal changed (the name on the wall waits for |L| < .25). */
  onFlow?(L: number): void;
  /** The wall's foot moved on the stage (px from the top). */
  onHorizon?(y: number): void;
};

const blend = { transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;

export function mountGalerie(monde: Monde, opts: Opts): Galerie {
  const { phone } = opts;
  // the ateliers (the atlas' tiles) and the last one the visit turns to (the exit's print leaves from its card)
  const count = Math.max(1, Math.min(N, opts.cards.length)), LAST = count - 1;
  const ring = ringOf(phone ? RING_PHONE : RING_DESK, count), CARDS = ring.cards, RING = ring.spec;
  const renderer = monde.renderer;
  const root = new THREE.Group();
  root.name = "galerie";
  const relief = opts.shared ? mountPlanScene(THREE, root) : null;
  const spec = atlasSpec(phone, count);
  const photoCv = makeCanvas(spec, "#EDE6D8");
  const drawCv = makeCanvas(spec, "#FCFBF8");
  const drawTex = new THREE.CanvasTexture(drawCv.canvas);
  drawTex.colorSpace = THREE.NoColorSpace;
  drawTex.minFilter = THREE.LinearMipmapLinearFilter; drawTex.magFilter = THREE.LinearFilter; drawTex.generateMipmaps = true;
  drawTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  let photoTex: THREE.DataTexture | null = null;
  const saveData = !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

  const V3 = (hex: number) => { const c = monde.color(hex); return new THREE.Vector3(c.r, c.g, c.b); };
  /** The lacquer under the ring is the palette's red (--maison), the ground of the intro: read from the token. */
  const maisonRed = () => {
    const token = /^#([0-9a-f]{6})$/i.exec(getComputedStyle(document.documentElement).getPropertyValue("--maison").trim());
    return token ? parseInt(token[1], 16) : 0x8e2a23;
  };
  const U = {
    uPhotos: { value: drawTex as THREE.Texture }, uDrawings: { value: drawTex as THREE.Texture },
    uHero: { value: drawTex as THREE.Texture }, uHeroTile: { value: -1 }, uHeroMix: { value: 0 },
    uAtlas: { value: new THREE.Vector4(spec.tileW / spec.W, spec.tileH / spec.H, (spec.tileW + 2 * spec.pad) / spec.W, (spec.tileH + 2 * spec.pad) / spec.H) },
    uPad: { value: new THREE.Vector2(spec.pad / spec.W, spec.pad / spec.H) },
    uRadius: { value: 0.12 }, uPrint: { value: 0 }, uFocus: { value: 6 }, uBlurK: { value: 0.38 }, uBlurMax: { value: phone ? 1.6 : 2.4 },
    uFogNear: { value: 7 }, uFogFar: { value: 16 }, uFogMax: { value: 0.5 },
    uFogColor: { value: V3(0xf4f1ea) },
    uLight: { value: new THREE.Vector3(-0.42, 0.5, 1).normalize() },
    uSun: { value: new THREE.Vector3(0.404, -0.184, 0.897) },
    uSheen: { value: 0.09 }, uFeather: { value: DEV.feather },
    uMirror: { value: 0 }, uGap: { value: RING.floorGap }, uReflect: { value: 0 }, uY0: { value: -RING.floorGap },
    uFlow: { value: 0 }, uLiqFrag: { value: 1 }, uParIter: { value: phone ? 1 : 4 }, uExposure: { value: 1 },
    uPtr: { value: new THREE.Vector2() }, uStagePtr: { value: new THREE.Vector2() }, uDrag: { value: new THREE.Vector2() }, uTrack: { value: new THREE.Vector2(RING.rP - 0.07, 6.5) },
    uMask: { value: new THREE.Vector4(-1, -1, -1, -1) },
  };
  const lat = phone ? LATTICE.phone : LATTICE.desk;

  /* the cards: one plane (48 × 6 segments: the curvature and the liquid), instanced 16 times */
  const plane = new THREE.PlaneGeometry(1, 1, 48, 6);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = plane.index;
  geo.setAttribute("position", plane.getAttribute("position"));
  geo.setAttribute("uv", plane.getAttribute("uv"));
  const inst = () => { const a = new THREE.InstancedBufferAttribute(new Float32Array(16 * 4), 4); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const aCard = inst(), aSize = inst(), aFx = inst(), aDev = inst(), aPar = inst();
  geo.setAttribute("aCard", aCard); geo.setAttribute("aSize", aSize); geo.setAttribute("aFx", aFx); geo.setAttribute("aDev", aDev); geo.setAttribute("aPar", aPar);
  geo.instanceCount = 16;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 14);
  const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: CARD_VS, fragmentShader: CARD_FS, uniforms: U, side: THREE.DoubleSide, depthTest: true, depthWrite: true, ...blend });
  const cards = new THREE.Mesh(geo, mat);
  cards.frustumCulled = false; cards.renderOrder = 2;
  let paintedLacquer: boolean | null = null;
  if (opts.onPaint) cards.onAfterRender = () => {
    if (!isReady || !last) return;
    const lacquer = last.entry >= .82 && last.exit < .12;
    if (lacquer === paintedLacquer) return;
    paintedLacquer = lacquer;
    opts.onPaint?.(lacquer);
  };
  root.add(cards);
  const mirrorMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: CARD_VS, fragmentShader: CARD_FS, uniforms: { ...U, uMirror: { value: 1 } }, side: THREE.DoubleSide, depthTest: false, depthWrite: false, ...blend });
  const mirror = new THREE.Mesh(geo, mirrorMat);
  mirror.frustumCulled = false; mirror.renderOrder = 1.5;
  root.add(mirror);

  /* the cloud (one draw call; shuffled so any prefix is uniform: the slow-frame degrade shows 60 % of it) */
  const perP = lat.p[0] * lat.p[1], perD = lat.d[0] * lat.d[1];
  const nPts = N * (perP + perD);
  const pp = new Float32Array(nPts * 3);
  {
    let o = 0;
    for (const cd of CARDS) {
      const [cols, rows] = cd.kind ? lat.d : lat.p;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { pp[o++] = (i + 0.5) / cols - 0.5; pp[o++] = (j + 0.5) / rows - 0.5; pp[o++] = cd.id; }
    }
    let seed = 20261130;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = nPts - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      for (let k = 0; k < 3; k++) { const t = pp[i * 3 + k]; pp[i * 3 + k] = pp[j * 3 + k]; pp[j * 3 + k] = t; }
    }
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pp, 3));
  const tgt = new THREE.BufferAttribute(samplePlinth(nPts), 3);
  pGeo.setAttribute("aTarget", tgt);
  pGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 14);
  const cA = new Float32Array(64), cB = new Float32Array(64), cC = new Float32Array(64);
  // the next chapter's ground arriving (the floor paints it, the points' ink turns where it has come)
  const groundMix = { value: 0 };
  const PU = {
    ...monde.uniforms, uGroundMix: groundMix, uOnSol: { value: V3(SOL.on) },
    uCA: { value: cA }, uCB: { value: cB }, uCC: { value: cC },
    uPhotos: U.uPhotos, uDrawings: U.uDrawings, uAtlas: U.uAtlas, uPad: U.uPad, uFeather: U.uFeather, uRadius: U.uRadius, uFlow: U.uFlow, uY0: U.uY0,
    uFocal: { value: 1000 }, uRef: { value: 6 }, uPFogNear: { value: 7 }, uPFogFar: { value: 16 }, uPFogMax: { value: 0.5 }, uDrop: { value: 1 },
    // phones (reprise iPhone, 4 Dec): a finer grain (2.0 CSS px at the reference distance, was 2.4)
    uPx: { value: phone ? 2.0 : 2.3 }, uHi: { value: phone ? 1.4 : 1.6 }, uDense: { value: 1 }, uHolo: { value: 0.8 },
    uGather: { value: 0 }, uDraw: { value: new THREE.Vector4() }, uDrawCross: { value: new THREE.Vector2() }, uDrawA: { value: 1 },
  };
  // the holographic points (« Le relevé »'s look, monde.ts MONDE_GLSL.palette / holo: round crisp sprites ≤ 6 px)
  const pMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: POINT_VS, fragmentShader: POINT_FS, uniforms: PU, depthTest: true, depthWrite: false, ...blend });
  const cloud = new THREE.Points(pGeo, pMat);
  cloud.frustumCulled = false; cloud.renderOrder = 3;
  root.add(cloud);
  // its bloom by construction (as the relevé's): one point in five also draws a wide, faint glow (off at level 1)
  const hGeo = new THREE.BufferGeometry();
  hGeo.setAttribute("position", pGeo.getAttribute("position"));
  hGeo.setAttribute("aTarget", tgt);
  hGeo.boundingSphere = pGeo.boundingSphere;
  const hMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: POINT_VS, fragmentShader: POINT_FS, uniforms: PU, defines: { HALO: 1 }, depthTest: true, depthWrite: false, ...blend });
  const halo = new THREE.Points(hGeo, hMat);
  halo.frustumCulled = false; halo.renderOrder = 2.9;
  root.add(halo);
  let haloOn = true;
  /* the room's floor: one full-screen triangle (spec §5.1) */
  const tri = new THREE.BufferGeometry();
  tri.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const shade = new Float32Array(16), land = new Float32Array(16);
  const winA0 = -0.4;
  const FU = {
    uInvVP: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uSun: U.uSun, uLightCol: { value: new THREE.Vector3(1, 1, 1) },
    uRW: { value: RW }, uWinA: { value: winA0 }, uY0: U.uY0, uR0: { value: RING.rP - 0.07 }, uR1: { value: RING.rP - 0.07 }, uRP: { value: RING.rP },
    uTide: { value: 0 }, uLobe: { value: 0 }, uFlood: { value: 0 }, uPool: { value: 0 }, uBars: { value: phone ? 0 : 1 }, uShadowK: { value: 0.2 },
    uWake: { value: 0 }, uTurn: { value: 0 }, uFlow: U.uFlow, uConv: { value: 0 }, uExposure: U.uExposure, uScene: { value: 1 }, uCove: { value: 2.2 }, uOn: { value: 1 }, uLac: { value: V3(maisonRed()) },
    uAspect: { value: new THREE.Vector2(1, 1) },
    uDrain: { value: 0 }, uGroundMix: groundMix,
    uSol: { value: V3(SOL.sol) }, uSolLow: { value: V3(SOL.low) }, uLum: { value: new THREE.Vector4(...SOL.lum) },
    uCA: { value: cA }, uCB: { value: cB }, uShade: { value: shade }, uLand: { value: land },
  };
  const floorMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FS_VS, fragmentShader: FLOOR_FS, uniforms: FU, depthTest: false, depthWrite: false, ...blend });
  const floor = new THREE.Mesh(tri, floorMat);
  floor.frustumCulled = false; floor.renderOrder = 1;
  root.add(floor);

  /* the door slab (entry only) */
  const DU = {
    uInvVP: FU.uInvVP, uCam: FU.uCam, uPage: { value: V3(0xf6f3ed) }, uLacA: { value: V3(0xa8352c) }, uLacB: { value: V3(0x4a1512) },
    uHole: { value: new THREE.Vector4() }, uZw: { value: 0 }, uThick: { value: DOOR.thick }, uHoleR: { value: 0.1 }, uOn: { value: 0 },
    uSplay: { value: new THREE.Vector2() }, uExposure: U.uExposure,
    // (7 Dec, night, on an iPhone) a phone's door is nearly the screen's width: the lacquered reveal of the opening
    // only showed as red lines and bands flashing for a frame or two; there the wall is paper through and through
    uReveal: { value: phone ? 0 : 1 },
  };
  const doorMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FS_VS, fragmentShader: DOOR_FS, uniforms: DU, depthTest: false, depthWrite: false, ...blend });
  const door = new THREE.Mesh(tri, doorMat);
  door.frustumCulled = false; door.renderOrder = 9; door.visible = false;
  root.add(door);

  /* the dust in the window's beam, over the lacquer only (96 motes, 40 on phones) */
  const nDust = phone ? 40 : 96;
  const dPos = new Float32Array(nDust * 3), dSeed = new Float32Array(nDust);
  {
    let s = 7;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const sun = new THREE.Vector3(0.404, -0.184, 0.897).normalize();
    const inBeam = (x: number, y: number, z: number) => {
      // walk back along the sun to the wall (the same window as the floor pass)
      const dx = -sun.x, dy = -sun.y, dz = -sun.z;
      const A = dx * dx + dz * dz, B = 2 * (x * dx + z * dz), C = x * x + z * z - RW * RW;
      const t = (-B + Math.sqrt(Math.max(B * B - 4 * A * C, 0))) / (2 * A);
      const qx = x + dx * t, qy = y + dy * t, qz = z + dz * t;
      const a = Math.atan2(qx, -qz);
      const px = Math.abs((a - winA0) * RW), py = Math.abs(qy - 3);
      return px < 1.3 && py < 3.9 && qy > 0;
    };
    let n = 0, guard = 0;
    while (n < nDust && guard++ < 40000) {
      const x = -7 + 14 * rnd(), z = -3 + 12 * rnd(), y = 0.15 + 2.4 * rnd() * rnd();
      const r = Math.hypot(x, z);
      if (r < RING.rP + 0.1 || r > (phone ? 9 : 6.6)) continue;
      if (!inBeam(x, y, z)) continue;
      dPos[n * 3] = x; dPos[n * 3 + 1] = y; dPos[n * 3 + 2] = z; dSeed[n] = rnd(); n++;
    }
  }
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute("position", new THREE.BufferAttribute(dPos, 3));
  dGeo.setAttribute("aSeed", new THREE.BufferAttribute(dSeed, 1));
  dGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 14);
  const DSU = {
    ...monde.uniforms, uRW: FU.uRW, uWinA: FU.uWinA, uSun: U.uSun, uDustA: { value: 0 },
    uMaskA: { value: new THREE.Vector4(-1, -1, -1, -1) }, uMaskB: { value: new THREE.Vector4(-1, -1, -1, -1) }, uRes: { value: new THREE.Vector2(1, 1) },
  };
  const dustMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: DUST_VS, fragmentShader: DUST_FS, uniforms: DSU, depthTest: true, depthWrite: false, ...blend });
  const dust = new THREE.Points(dGeo, dustMat);
  dust.frustumCulled = false; dust.renderOrder = 4;
  root.add(dust);

  /* the degrade ladder (spec §14), on the world's two levels: level 1 drops the dust and the rest life, the second
     depth look-up, the liquid's fragment terms, and 40 % of the points (DPR 1 is the world's) */
  let q1 = false;
  const applyQuality = (q: Quality) => {
    q1 = q.level >= 1;
    pGeo.setDrawRange(0, Math.round(nPts * Math.min(1, q.points)));
    hGeo.setDrawRange(0, Math.round(nPts * Math.min(1, q.points) * (phone ? 0.1 : 0.2)));
    // (phones) fewer points stay fine grains rather than swelling into dots; and no halo pass: its gaussians (up to
    // 18 CSS px) read on an iPhone as « gros ronds flous », and cost the most fill rate of the ring
    PU.uDense.value = 1 / Math.sqrt(Math.max(phone ? 0.6 : 0.25, q.points));
    haloOn = q.level === 0 && !phone;
    U.uParIter.value = q1 || phone ? 1 : 4;
    U.uLiqFrag.value = q1 ? 0 : 1;
  };
  applyQuality(monde.quality);

  /* textures */
  let disposed = false, isReady = false;
  const heroCache = new Map<number, { url: string; tex: THREE.Texture | null }>();
  let heroWant = -1, heroShown = -1;
  async function hero(k: number) {
    if (k < 0 || heroCache.has(k)) return;
    const url = opts.cards[k]?.photo;
    if (!url) return;
    const rec = { url, tex: null as THREE.Texture | null };
    heroCache.set(k, rec);
    rec.tex = await monde.texture(url, phone ? 960 : 1280);
    if (disposed) return;
    for (const [j, r] of heroCache) if (j !== k && j !== heroShown && heroCache.size > 2) { monde.releaseTexture(r.url); heroCache.delete(j); }
    monde.invalidate();
  }
  // per atelier (tile): the depth's pivot and gain (gain 0: flat, until the maps land)
  const pivot = new Float32Array(count), gain = new Float32Array(count);
  const sources = opts.cards.slice(0, count);

  const ready = (async () => {
    const photoJobs = sources.map((c, k) => loadImage(c.photo, opts.signal).then(img => {
      if (!img || disposed) return;
      drawTile(photoCv.ctx, spec, k, img, { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight });
    }));
    const drawJobs = sources.map((c, k) => loadDrawing(c.drawing, opts.signal).then(img => {
      if (!img || disposed) return;
      drawTile(drawCv.ctx, spec, k, img, { x: 0, y: 0, w: img.width || 1200, h: img.height || 800 }, "#FCFBF8");
      drawTex.needsUpdate = true; monde.invalidate();
    }));
    const depthJob = loadDepth(opts.depth, phone, opts.signal);
    await photoJobs[0];
    hero(0);
    const [, , dset] = await Promise.all([Promise.all(photoJobs), Promise.all(drawJobs), depthJob]);
    if (disposed) return;
    // RGB = the photograph, A = its depth (1 near): raw bytes (a 2D canvas never holds the merged pixels: its
    // premultiplication would destroy the colours), rows flipped so the tiles' v runs up as on a canvas texture
    const rgb = photoCv.ctx.getImageData(0, 0, spec.W, spec.H).data;
    let zz: Uint8ClampedArray | null = null;
    if (dset) {
      const z = makeCanvas(spec, "#000");
      const cw = dset.cellW, ch = dset.cellH;
      sources.forEach((c, k) => {
        // the card's own map, wherever the bake put it (never the cell of the same index)
        const d = dset.cards[c.slug];
        if (!d) return;
        drawTile(z.ctx, spec, k, dset.img, { x: (d.cell % 2) * cw, y: Math.floor(d.cell / 2) * ch, w: cw, h: ch });
        pivot[k] = d.pivot; gain[k] = d.gain * (d.cap / 0.015);
      });
      zz = z.ctx.getImageData(0, 0, spec.W, spec.H).data;
      z.canvas.width = z.canvas.height = 0;
    }
    const out = new Uint8Array(spec.W * spec.H * 4);
    const row = spec.W * 4;
    for (let y = 0; y < spec.H; y++) {
      const s = y * row, t = (spec.H - 1 - y) * row;
      for (let x = 0; x < row; x += 4) {
        out[t + x] = rgb[s + x]; out[t + x + 1] = rgb[s + x + 1]; out[t + x + 2] = rgb[s + x + 2];
        out[t + x + 3] = zz ? zz[s + x] : 0;
      }
    }
    photoCv.canvas.width = photoCv.canvas.height = 0;
    const tex = new THREE.DataTexture(out, spec.W, spec.H, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.colorSpace = THREE.NoColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true;
    tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    tex.premultiplyAlpha = false; tex.flipY = false;
    tex.needsUpdate = true;
    photoTex = tex;
    U.uPhotos.value = tex;
    if (relief) {
      // Match tileUV() in the gallery shader. The atlas stores RGB in colour
      // and depth in alpha; ownership stays here until the stage is released.
      const atlas = U.uAtlas.value, pad = U.uPad.value;
      const tile = (index: number) => new THREE.Vector4(
        (index % 2) * atlas.z + pad.x, 1 - Math.floor(index / 2) * atlas.w - pad.y - atlas.y,
        atlas.x, atlas.y,
      );
      // The raccord: the last atelier's card is the first print; then the chapter's other prints, by slug (PLAN_PRINTS,
      // the same three as the DOM prints of Essentiels.tsx).
      const lastCardTile = tile(CARDS[LAST].tile);
      relief.setCardPhoto(tex, lastCardTile);
      const following = PLAN_PRINTS.slice(1).map(slug => sources.findIndex(card => card.slug === slug)).filter(k => k >= 0).map(tile);
      relief.setPlanPhotos(tex, [lastCardTile, ...following]);
    }
    // (6 Dec. 2026, late evening) compiled off the main thread: the programs' first use below then waits for nothing
    // (a synchronous compile here froze the page ≈ 340 ms at the idle mount, often the reader's first wheel notch)
    await renderer.compileAsync(root, monde.camera).catch(() => {});
    if (disposed) return;
    // (both atlases go up to the GPU here, at the idle mount, with their mip levels: their first draw, in the walk
    // into the ring, used to upload them)
    renderer.initTexture(tex); renderer.initTexture(drawTex);
    // (6 Dec. 2026, night) the uploads are left to the GPU before the warm draw below: drawn at once, its first program
    // query waited for them (65 ms, cold profile, desktop)
    await new Promise<void>(r => { if (window.requestIdleCallback) window.requestIdleCallback(() => r(), { timeout: 400 }); else window.setTimeout(r, 60); });
    if (disposed) return;
    // One draw of every part into a 1 × 1 target: the first use of their programs (link status, uniforms: 9 ms on
    // the ring's first frame, 6 Dec) happens here at the idle mount. Same program keys as the canvas (linear output,
    // no tone mapping); hidden and culled parts are drawn too, then given back their flags.
    const shown: THREE.Object3D[] = [], culled: THREE.Object3D[] = [];
    root.traverse(o => {
      if (!o.visible) { shown.push(o); o.visible = true; }
      if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; }
    });
    const warmRT = new THREE.WebGLRenderTarget(1, 1), before = renderer.getRenderTarget();
    try { renderer.setRenderTarget(warmRT); renderer.render(root, monde.camera); }
    finally {
      renderer.setRenderTarget(before); warmRT.dispose();
      for (const o of shown) o.visible = false;
      for (const o of culled) o.frustumCulled = true;
    }
    isReady = true;
    monde.invalidate();
  })();

  /* live state */
  let last: GalerieFrame | null = null;
  const lift = new Float32Array(16), press = new Float32Array(16), sweep = new Float32Array(16).fill(-1), tap = new Float32Array(16), hov = new Float32Array(16);
  let hovered = -1, heroMix = 0;
  const order = CARDS.map((_, i) => i);
  const theta = new Float32Array(16), pres = new Float32Array(16), bend = new Float32Array(16), zoom = new Float32Array(16), depth = new Float32Array(16);
  const wave = new Float32Array(16), side = new Float32Array(16).fill(1), cloudA = new Float32Array(16), rim = new Float32Array(16);
  const rr = new Float32Array(16), yy = new Float32Array(16);
  const pos = new THREE.Vector3(), tmp = new THREE.Vector3(), ptr = new THREE.Vector2(), camPtr = new THREE.Vector2();
  let rho = 0, rhoMid = 0, rhoTo = 0, rhoAt = -1, grab = 0, rhoPrev = 0;
  let previousExit = 0;
  let dragNow = 0, openK = 0;
  const MASS = 15;
  const visc = createViscous();
  let flowSent = 0, horizonSent = -1, r1Rest = phone ? 9.6 : 6.5;
  let lastInput = performance.now(), formed = false, restTick = 0;
  type Debug = { L?: number };
  const dbg: Debug = {};

  let reliefWasVisible = false;
  const receiver = document.querySelector<SVGSVGElement>("#essentiels .ne-source");
  const galleryTrack = document.querySelector<HTMLElement>(".gx-track");
  const overlapping = window.matchMedia("(min-width: 768px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)");

  function drawTarget(W: number, H: number, exiting: boolean) {
    if (exiting && overlapping.matches && receiver && galleryTrack) {
      const matrix = receiver.getScreenCTM(), canvas = monde.canvas.getBoundingClientRect();
      if (matrix && matrix.a > 0 && matrix.d > 0 && canvas.width && canvas.height && receiver.getBoundingClientRect().width > 0) {
        // Preview the exact document position at release of the sticky stage.
        // After release both DOM surfaces move together and this delta is zero.
        const remaining = Math.max(0, galleryTrack.getBoundingClientRect().bottom - canvas.bottom);
        return {
          x: (matrix.e - canvas.left) * W / canvas.width, y: (matrix.f - canvas.top - remaining) * H / canvas.height,
          sx: matrix.a * W / canvas.width, sy: matrix.d * H / canvas.height, aligned: true,
        };
      }
    }
    const w = Math.min(W * .46, 660), scale = w / PLAN.w;
    return { x: (W - w) / 2, y: H * .5 - PLAN_C[1] * scale, sx: scale, sy: scale, aligned: false };
  }

  function apply(dt: number): boolean {
    const f = last;
    if (!f) return false;
    const { W, H, dpr } = monde.size;
    let anim = false;
    const e = clamp01(f.entry), x = clamp01(f.exit);
    const entering = !!f.door && e < 1;
    const fit = ringShot(W, H, f.box, phone, ring);
    const F = fit.F;
    const c0 = CARDS[0];

    /* the camera: one way. In: forward through the door (one ease for the eye, its rise, the lens and card 0's
       distance). Visit: constant. Out: the eye rises and looks down, z constant. */
    // (home, 6 Dec « sans temps mort »: the film's flight ends at rest on this very card, so the walk sets off at speed
    // and settles, instead of a second slow start at the hand-off)
    // (7 Dec, night, on an iPhone: « un peu brouillon ») a phone sets off gently: « Nos ateliers. » holds between the
    // flight and the walk, so there is no speed to carry on; the paper opens around the card over the first third
    const t = !f.door ? 1 : opts.shared && !phone ? 1 - Math.pow(1 - span(e, 0, 0.9), 2.2) : glide(span(e, 0, 0.9));
    // Let the second print emerge while the last tile still belongs to the room.
    // Until the handoff is complete, keep both renderers on its level camera.
    const print = relief ? smooth(LAST - 0.55, LAST, f.u) : 0;
    U.uPrint.value = print;
    const away = glide(span(x, relief ? .26 : .1, 1));
    const Z0 = fit.D + WALK;
    let eyeZ = fit.D, eyeY = fit.E, c0R = c0.r, c0Y = c0.y, d0 = 1;
    let shot: MondeShot;
    if (f.door && t < 1) {
      d0 = (F * c0.w) / f.door.w;
      eyeZ = lerp(Z0, fit.D, t); eyeY = lerp(EY0, fit.E, t);
      c0R = eyeZ - lerp(d0, fit.D - RING.rP, t); c0Y = lerp(EY0, c0.y, t);
      const sx0 = (2 * (f.door.x + f.door.w / 2)) / W - 1;
      // (5 Dec) The card's own centre goes straight from the door's to its rest: the vertical shift absorbs what the
      // level eye's rise does to it (a lerp of the target's shift lifted it ~35 px mid-walk, then set it back). Same
      // shot at both ends; with the door at the card's rest (the home) the picture holds still while the room forms.
      const tY = lerp(EY0, 0, t), tZ = lerp(Z0 - d0, 0, t);
      const below = F * ((eyeY - c0Y) / (eyeZ - c0R) - (eyeY - tY) / (eyeZ - tZ));
      const restCy = ((1 - fit.sy) * H) / 2 + F * ((fit.E - c0.y) / (fit.D - c0.r) - fit.E / fit.D);
      const cy = lerp(f.door.y + f.door.h / 2, restCy, t);
      shot = { eye: [0, eyeY, eyeZ], target: [0, tY, tZ], fov: FOV, sx: lerp(sx0, fit.sx, t), sy: 1 - (2 * (cy - below)) / H, lv: 1 };
    } else {
      // out: the eye rises a little and looks down (z constant: never a round trip) while the ring becomes points
      // during the visit (away ≈ 0), subtle damped camera parallax answers the pointer across the stage
      const spW = f.stagePtr && !phone ? f.stagePtr : null;
      const cpx = ease(camPtr.x, spW ? spW[0] : 0, dt, spW ? 0.18 : 0.35);
      const cpy = ease(camPtr.y, spW ? spW[1] : 0, dt, spW ? 0.18 : 0.35);
      if (cpx !== camPtr.x || cpy !== camPtr.y) anim = true;
      camPtr.set(cpx, cpy);
      U.uStagePtr.value.copy(camPtr);
      const parK = (1 - print) * (1 - away) * smooth(0.85, 1, e);
      eyeY = lerp(fit.E, fit.E + (phone ? 1.6 : 1.3), away) + camPtr.y * 0.11 * parK;
      const eyeX = camPtr.x * 0.26 * parK;
      shot = { eye: [eyeX, eyeY, fit.D], target: [camPtr.x * 0.05 * parK, 0.15 * away + camPtr.y * 0.03 * parK, 0], fov: FOV, sx: fit.sx, sy: lerp(fit.sy, fit.sy - 0.06, away), lv: 1 - 0.45 * away };
    }
    const cam = monde.place(shot);
    FU.uInvVP.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    FU.uCam.value.copy(cam.position);

    /* the ring's turn: a detent under the scroll, the hand itself under a drag; it keeps turning the same way out */
    const gk = 1 - Math.exp(-dt / 0.09);
    grab += ((f.grab ? 1 : 0) - grab) * gk;
    if (Math.abs((f.grab ? 1 : 0) - grab) > 0.004) anim = true; else grab = f.grab ? 1 : 0;
    const uc = Math.min(LAST, Math.max(0, f.u));
    rhoTo = -STEP * lerp(detent(f.u, LAST, phone ? 0.16 : 0.1, phone ? 0.22 : 0.15), uc, grab) - STEP * 0.6 * away - STEP * 0.5 * clamp01(f.out ?? 0);
    const now = performance.now();
    // A cut from the plan back to its source must recover the actual last
    // photograph on the first rendered frame. Ordinary drags keep their spring.
    const backToCard = !!relief && previousExit > .35 && x < .012 && Math.abs(f.u - LAST) < .012;
    previousExit = x;
    const reset = rhoAt < 0 || now - rhoAt > 400 || entering || backToCard;
    if (reset) rho = rhoMid = rhoTo;
    else {
      const k = 1 - Math.exp(-Math.min(dt, 0.064) * MASS);
      rhoMid += (rhoTo - rhoMid) * k;
      rho += (rhoMid - rho) * k;
      if (Math.abs(rhoTo - rho) < 2.5e-4 && Math.abs(rhoTo - rhoMid) < 2.5e-4) rho = rhoMid = rhoTo; else anim = true;
    }
    rhoAt = now;

    /* the liquid: one flow signal from the ring's angular speed (0 on a first frame, the entry and a jump) */
    let L: number;
    if (reset || dt <= 0) { if (reset) visc.reset(); L = visc.value; }
    else L = visc.step((rho - rhoPrev) / dt, dt);
    rhoPrev = rho;
    if (!visc.still) anim = true;
    if (dbg.L !== undefined) L = dbg.L;
    const aL = Math.abs(L);
    U.uFlow.value = L;
    FU.uWake.value = aL; FU.uTurn.value = rho;
    if (Math.abs(L - flowSent) > 0.01 || (L === 0 && flowSent !== 0)) { flowSent = L; opts.onFlow?.(L); }

    /* the light of the day (spec §5.2): moves only with the visit (the ring's lagged u) and the eye's one-way arc */
    const ul = clamp01(-rho / STEP / Math.max(1, LAST));
    const az = Math.atan2(0.404, 0.897) + (6 * Math.PI / 180) * ul;           // +12° of the table − 6° of the arc
    const el = lerp(-0.184, -0.15, ul), hz = Math.sqrt(1 - el * el);
    U.uSun.value.set(hz * Math.sin(az), el, hz * Math.cos(az));
    FU.uWinA.value = winA0 - (6 * Math.PI / 180) * ul;
    FU.uLightCol.value.set(1, lerp(1, 0.953, ul), lerp(1, 0.902, ul));

    /* the cards */
    const b0 = glide(span(e, 0.33, 0.8));
    const develop = f.door ? span(e, 0.71, 0.93) : 1;
      // opening an atelier: the fifteen others return to their points in about 320 ms, 20 ms apart by distance
    const ok = ease(openK, f.open && f.press >= 0 ? 1 : 0, dt, 0.12);
    if (ok !== openK) anim = true;
    openK = ok;
    for (const cd of CARDS) {
      const i = cd.id;
      theta[i] = wrap(cd.alpha + rho) * (i === LAST ? 1 - print : 1);
      rr[i] = cd.r; yy[i] = cd.y;
      const ang = Math.abs(theta[i]);
      let dv = 1 - span(ang, DEV.a0, DEV.a1), ca = 1;
      const dist = Math.abs(wrap(cd.alpha)) / STEP;
      land[i] = 0;
      if (f.door && i !== 0) {
        // the sixteen drops (W4): born nearest first, each falls 12 cm and lands with a ring of light on the lacquer
        ca = smooth(0.14 + 0.05 * dist, 0.34 + 0.07 * dist, e);
        dv *= smooth(0.62 + 0.04 * dist, 0.9 + 0.025 * dist, e);
        const end = 0.34 + 0.07 * dist;
        land[i] = e > end && e < end + 0.12 ? span(e, end, end + 0.12) : 0;
      }
      if (i === 0 && f.door && t < 1) { rr[i] = c0R; yy[i] = c0Y; dv = 1; }
      if (openK > 0 && i !== f.press) dv *= 1 - smooth(0.06 * Math.abs(theta[i]), 0.6 + 0.06 * Math.abs(theta[i]), openK);
      const fr = 1 - ang / Math.PI;
      // the exit: the ring dissolves into its points, the far side first, the front card last (x .10 → .62)
      dv *= 1 - smooth(0.1 + 0.26 * fr, 0.3 + 0.32 * fr, x);
      // one kind of card: the drawings keep only their points, and only for the exit's drawing
      if (cd.kind) { dv = 0; ca = 0; }
      wave[i] = lerp(-2 * DEV.feather, 1 + 2.5 * DEV.feather, dv);
      side[i] = theta[i] >= 0 ? 1 : -1;
      cloudA[i] = i === f.gone ? 0 : ca;
      const tw = i === f.tap ? 1 : 0;
      const nt = ease(tap[i], tw, dt, tw ? 0.05 : 0.14);
      if (nt !== tap[i]) anim = true;
      tap[i] = nt;
      pres[i] = i === f.gone || cd.kind ? 0 : 1 - 0.05 * tap[i];
      shade[i] = i === f.gone || cd.kind ? 0 : ca * (0.3 + 0.7 * dv) * (i === 0 && f.door ? smooth(0.3, 0.8, e) : 1);
      if (relief && i === LAST) {
        // The curved sheet now paints these same pixels. Leave the original
        // points alive to trace the hinge and then the outline of the stand.
        // Keep the backing photograph opaque until the print above it is
        // opaque. Fogging both independently flashed porcelain through it.
        if (x >= .035) pres[i] = 0;
        shade[i] *= 1 - smooth(.16, .42, x);
      }
      const bb = i === 0 && f.door ? b0 : 1;
      const want = i === f.press ? 1 : 0;
      const np = ease(press[i], want, dt, 0.07);
      if (np !== press[i]) anim = true;
      press[i] = np;
      bend[i] = bb * (1 - press[i]) * (i === LAST ? 1 - print : 1);
      zoom[i] = lerp(1, lerp(0.935, 0.965, smooth(1.2, 0, ang)), bend[i]);
      rim[i] = i === 0 && f.door ? 0.8 * smooth(0.3, 0.8, e) * (1 - press[i]) : lerp(0.3, 0.8, develop) * (1 - press[i]);
    }

    /* hover: 2 % closer, one light sweep, the depth opens toward the pointer (τ 120 ms; back τ 300 ms) */
    if (f.hover !== hovered) { if (f.hover >= 0) sweep[f.hover] = -0.25; hovered = f.hover; }
    const pw = f.hover >= 0 && f.ptr ? f.ptr : null;
    const px = ease(ptr.x, pw ? pw[0] : 0, dt, pw ? 0.12 : 0.3), py = ease(ptr.y, pw ? pw[1] : 0, dt, pw ? 0.12 : 0.3);
    if (px !== ptr.x || py !== ptr.y) anim = true;
    ptr.set(px, py);
    U.uPtr.value.copy(ptr);
    const dn = ease(dragNow, f.drag ?? 0, dt, f.drag ? 0.05 : 0.3);
    if (dn !== dragNow) anim = true;
    dragNow = dn;
    U.uDrag.value.set(dragNow, 0);
    for (let i = 0; i < 16; i++) {
      const reach = Math.max(1, eyeZ - CARDS[i].r);
      const want = ((i === hovered ? 0.044 * reach : 0) - 0.015 * reach * tap[i]) * (i === LAST ? 1 - print : 1);
      const nl = ease(lift[i], want, dt, 0.16);
      if (nl !== lift[i]) anim = true;
      lift[i] = nl;
      const hw = i === hovered && pw ? 1 : 0;
      const nh = ease(hov[i], hw, dt, hw ? 0.12 : 0.3);
      if (nh !== hov[i]) anim = true;
      hov[i] = nh;
      if (sweep[i] > -1) { sweep[i] += dt / 0.85 * 1.5; if (sweep[i] > 1.3) sweep[i] = -1; else anim = true; }
    }

    /* the front card's hero: the full-resolution picture fades in over the atlas tile (.35 s) */
    const act = Math.max(0, Math.min(LAST, f.active));
    if (act !== heroWant) { heroWant = act; void hero(act); }
    const wantTex = heroCache.get(heroWant)?.tex ?? null;
    if (wantTex && heroShown !== heroWant) {
      if (heroMix > 0.02 && heroShown >= 0) { heroMix = Math.max(0, heroMix - dt / 0.12); anim = true; }
      else { heroShown = heroWant; U.uHero.value = wantTex; U.uHeroTile.value = heroWant; heroMix = 0; anim = true; }
    } else if (wantTex && heroMix < 1) { heroMix = Math.min(1, heroMix + dt / 0.35); anim = true; }
    U.uHeroMix.value = heroMix;

    /* write the instances, far to near */
    const cp = cam.position;
    for (const cd of CARDS) {
      const i = cd.id, r = rr[i] + lift[i];
      pos.set(r * Math.sin(theta[i]), yy[i], r * Math.cos(theta[i]));
      depth[i] = pos.distanceToSquared(cp);
    }
    order.sort((a, b) => depth[b] - depth[a]);
    const C = aCard.array as Float32Array, S = aSize.array as Float32Array, X = aFx.array as Float32Array, Vv = aDev.array as Float32Array, P = aPar.array as Float32Array;
    order.forEach((i, j) => {
      const cd = CARDS[i];
      const [cols, rows] = cd.kind ? lat.d : lat.p;
      C[j * 4] = theta[i]; C[j * 4 + 1] = rr[i]; C[j * 4 + 2] = yy[i]; C[j * 4 + 3] = cd.kind;
      S[j * 4] = cd.w; S[j * 4 + 1] = cd.h; S[j * 4 + 2] = cd.tile; S[j * 4 + 3] = pres[i];
      X[j * 4] = bend[i]; X[j * 4 + 1] = lift[i]; X[j * 4 + 2] = sweep[i]; X[j * 4 + 3] = zoom[i];
      Vv[j * 4] = wave[i]; Vv[j * 4 + 1] = side[i]; Vv[j * 4 + 2] = cols; Vv[j * 4 + 3] = rows;
      P[j * 4] = hov[i]; P[j * 4 + 1] = cd.kind ? 0 : pivot[cd.tile]; P[j * 4 + 2] = cd.kind ? 0 : gain[cd.tile]; P[j * 4 + 3] = rim[i];
    });
    aCard.needsUpdate = aSize.needsUpdate = aFx.needsUpdate = aDev.needsUpdate = aPar.needsUpdate = true;
    const liftAmp = DEV.lift * (1 + 1.4 * away);
    for (const cd of CARDS) {
      const i = cd.id, o = i * 4;
      cA[o] = theta[i]; cA[o + 1] = rr[i] + lift[i]; cA[o + 2] = yy[i]; cA[o + 3] = cd.kind;
      cB[o] = cd.w; cB[o + 1] = cd.h; cB[o + 2] = cd.tile; cB[o + 3] = wave[i];
      cC[o] = side[i]; cC[o + 1] = cloudA[i]; cC[o + 2] = liftAmp; cC[o + 3] = (cd.kind ? lat.d : lat.p)[0];
    }

    /* the lens, the fog */
    const front = eyeZ - RING.rP;
    const pxPerUnit = F / Math.max(0.5, f.door && t < 1 ? eyeZ - c0R : front);
    U.uRadius.value = (phone ? 26 : 34) / pxPerUnit;
    U.uFocus.value = front + 0.4;
    U.uBlurK.value = (phone ? 0.3 : 0.38) * (1 + 0.5 * aL);
    U.uFogNear.value = front + 0.8 - 1.2 * away;
    U.uFogFar.value = eyeZ + RING.rP + 1.5;
    U.uFogMax.value = 0.5 + 0.04 * aL + 0.14 * away;
    PU.uFocal.value = F;
    PU.uRef.value = front;
    PU.uPFogNear.value = front + 1.2; PU.uPFogFar.value = U.uFogFar.value + 1; PU.uPFogMax.value = 0.5 - 0.2 * away;
    const out = clamp01(f.out ?? 0);
    if (relief && (x > 0 || reliefWasVisible)) {
      reliefWasVisible = x > 0;
      // The right/front card at its detent, before the exit moves the camera.
      // This lens is level: a point at depth D − rP projects at F/(D − rP).
      // Recompute from the score so fast jumps and reverse visits agree.
      const lastCard = CARDS[LAST];
      const pxPerUnit = F / (fit.D - lastCard.r);
      const width = lastCard.w * pxPerUnit, height = lastCard.h * pxPerUnit;
      const centerY = (1 - fit.sy) * H / 2 + (fit.E - lastCard.y) * pxPerUnit - F * fit.E / fit.D;
      const card = { x: (1 + fit.sx) * W / 2 - width / 2, y: centerY - height / 2, w: width, h: height };
      const pose = relief.draw({ exit: x, plan: f.plan ?? 0, studyEntry: f.studyEntry ?? 0 }, cam, W, H, card);
      PU.uDraw.value.set(2 * pose.e / W - 1, 1 - 2 * pose.f / H, 2 * pose.a / W, -2 * pose.d / H);
      PU.uDrawCross.value.set(2 * pose.c / W, -2 * pose.b / H);
      PU.uGather.value = smooth(.27, .78, x);
      // The arriving photograph takes over before the points can form a second outline.
      PU.uDrawA.value = 1 - smooth(.34, .65, x);
    } else {
      const dr = drawTarget(W, H, x > 0.39);
      PU.uDrawCross.value.set(0, 0);
      PU.uDraw.value.set((2 * dr.x) / W - 1, 1 - (2 * dr.y) / H, (2 * dr.sx) / W, (-2 * dr.sy) / H);
      PU.uGather.value = span(x, 0.4, 1);
      PU.uDrawA.value = 1 - smooth(dr.aligned ? 0.10 : 0.30, dr.aligned ? 0.28 : 0.48, out);
    }
    // The light closes on the same floor while the cards become the plan.
    // The terminal graphite is already present when the receiving SVG arrives.
    groundMix.value = smooth(relief ? .34 : .22, .92, x);
    FU.uDrain.value = smooth(relief ? .24 : .06, relief ? .63 : .4, x);
    halo.visible = haloOn && PU.uGather.value < 1;
    cloud.visible = PU.uDrawA.value > 0;
    const MU = monde.uniforms;
    MU.uFogColor.value.copy(U.uFogColor.value); MU.uFogNear.value = U.uFogNear.value; MU.uFogFar.value = U.uFogFar.value; MU.uFogOn.value = 1;

    /* the bam: exposure +6 % as the reveal's edges leave the frame (gone by e .47) */
    // (on the walk's own clock: the edges leave when the eye passes the wall, whichever ease drives it)
    U.uExposure.value = 1 + 0.06 * (f.door ? smooth(0.25, 0.38, t) * (1 - smooth(0.38, 0.52, t)) : smooth(0.33, 0.4, e) * (1 - smooth(0.4, 0.47, e)));

    /* the floor: the track's tide (in), its flood (out); the window's light, the reflections, the contact shadows */
    if (x === 0 && !entering) {
      // the lacquer leaves by the bottom edge: its rest radius reaches past the frame's two lower corners
      let need = 0;
      for (const sx of [-1, 1]) {
        tmp.set(sx, -1, 0.5).unproject(cam).sub(cp).normalize();
        if (tmp.y < -1e-3) { const tt = (-RING.floorGap - cp.y) / tmp.y; need = Math.max(need, Math.hypot(cp.x + tmp.x * tt, cp.z + tmp.z * tt)); }
      }
      r1Rest = Math.max(phone ? 9.6 : 6.5, Math.min(14, need + 0.6));
    }
    const r0 = RING.rP - 0.07;
    const spread = 0;
    const tide = f.door ? smooth(0.36, 0.82, e) : 1;
    FU.uR0.value = r0 * (1 - smooth(0, 0.45, spread));
    // (the track drains on the way out: it closes back onto the ring's foot)
    FU.uR1.value = lerp(r0, r1Rest, tide * (1 - smooth(relief ? .21 : .02, relief ? .62 : .36, x)));
    FU.uTide.value = tide > 0.002 && tide < 0.998 ? FU.uR1.value : 0;
    FU.uLobe.value = spread;
    FU.uFlood.value = spread;
    FU.uConv.value = 0;
    FU.uScene.value = W >= 900 && H >= 600 ? 1 : 0;
    U.uTrack.value.set(FU.uR0.value, FU.uR1.value);
    // (7 Dec, night, phones) a track of no width drew its two anti-aliased edges as one faint pink ellipse round the
    // ring, over the head as it left: no track until the tide opens it (the cards' reflections keep uTrack)
    if (phone && FU.uR1.value - FU.uR0.value < 1e-3) FU.uR1.value = FU.uR0.value - 1;
    const pool = !f.door ? 0.9 : e < 0.71 ? 0.35 * smooth(0.1, 0.5, e) : lerp(0.35, 0.9, develop);
    FU.uPool.value = pool * (1 - smooth(0.2, 0.6, x));
    const shadowAmt = !f.door ? 1 : e < 0.71 ? 0.24 * smooth(0.3, 0.71, e) : lerp(0.24, 1, develop);
    FU.uShadowK.value = 0.2 * shadowAmt * (1 - 0.55 * away);
    const refl = !f.door ? 0.95 : e < 0.71 ? 0.5 * smooth(0.4, 0.71, e) : lerp(0.5, 0.95, develop);
    U.uReflect.value = refl * (1 - spread);
    // nothing of the room on the landing frame (the door's hand-off is pixel-true)
    const onFloor = !f.door || e > 0.004;
    floor.visible = onFloor;
    mirror.visible = onFloor && U.uReflect.value > 0.002;
    FU.uOn.value = onFloor ? 1 : 0;

    /* the door slab: drawn while its edges can be seen */
    // (phones: until the eye has passed the wall's back face, on the walk's own clock, which is gentler there)
    door.visible = !!f.door && e > 0.004 && (phone ? t < (DOOR.dw + DOOR.thick) / WALK : e < 0.4);
    if (f.door && door.visible) {
      const hw = (f.door.w / 2) * DOOR.dw / F, hh = (f.door.h / 2) * DOOR.dw / F;
      DU.uOn.value = 1;
      DU.uZw.value = Z0 - DOOR.dw;
      DU.uHole.value.set(0, EY0, hw, hh);
      DU.uHoleR.value = (phone ? 26 : 34) * DOOR.dw / F;
      DU.uSplay.value.set(hw * DOOR.thick / DOOR.dw * 1.04, hh * DOOR.thick / DOOR.dw * 1.04 + 0.012);
    } else DU.uOn.value = 0;

    /* the dust: with the ring formed, in the window's light; never over type; off at level 1 and with saveData */
    const dustA = (q1 || saveData ? 0 : 1) * (f.door ? develop : 1) * (1 - smooth(0.2, 0.6, x));
    DSU.uDustA.value = dustA;
    dust.visible = dustA > 0.002;
    DSU.uRes.value.set(W * dpr, H * dpr);
    const toGL = (r: GRect | null | undefined, v: THREE.Vector4) => {
      if (!r) { v.set(-1, -1, -1, -1); return; }
      v.set((r.x - 24) * dpr, (H - (r.y + r.h + 24)) * dpr, (r.x + r.w + 24) * dpr, (H - (r.y - 24)) * dpr);
    };
    toGL(f.copy, U.uMask.value); toGL(f.copy, DSU.uMaskA.value); toGL(f.name, DSU.uMaskB.value);
    formed = !entering && x < 0.2;

    /* the wall's foot on the stage (the DOM wall's cove follows it) */
    tmp.set(0, -RING.floorGap, -RW).project(cam);
    const hy = Math.round(((1 - tmp.y) / 2) * H * 2) / 2;
    if (hy !== horizonSent) { horizonSent = hy; opts.onHorizon?.(hy); }
    return anim;
  }

  let lastT = performance.now();
  const removeLayer = monde.addLayer("galerie", {
    object: root,
    update(fi) {
      const now = performance.now();
      const dt = Math.min(0.064, Math.max(0, (now - lastT) / 1000));
      lastT = now;
      return apply(fi.dt > 0 ? fi.dt : dt);
    },
    quality: applyQuality,
    dispose() { teardown(); },
  }, "galerie");

  /* life at rest (spec §5.5): after .8 s without input, one frame in two for the dust, ≤ 25 s */
  const offFrame = monde.onFrame(fi => {
    if (fi.stage !== "galerie" || !last || !formed || q1 || saveData || DSU.uDustA.value <= 0) return false;
    const since = (performance.now() - lastInput) / 1000;
    if (since < 0.8 || since > 25) return false;
    return (++restTick & 1) === 0;
  });

  /* picking: the ray against each card's cylinder (or plane while it is flat) */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(px: number, py: number) {
    if (!last || monde.stage !== "galerie") return -1;
    const { W, H } = monde.size;
    ndc.set((px / W) * 2 - 1, 1 - (py / H) * 2);
    ray.setFromCamera(ndc, monde.camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    let best = -1, bestT = Infinity;
    for (const cd of CARDS) {
      const i = cd.id;
      if (pres[i] < 0.5 || wave[i] < 0.5) continue;
      const r = rr[i] + lift[i], cy = yy[i];
      const th = theta[i];
      if (bend[i] < 0.5) {
        const n = new THREE.Vector3(Math.sin(th), 0, Math.cos(th));
        const c = new THREE.Vector3(r * Math.sin(th), cy, r * Math.cos(th));
        const den = n.dot(d);
        if (Math.abs(den) < 1e-5) continue;
        const t = c.clone().sub(o).dot(n) / den;
        if (t <= 0 || t >= bestT) continue;
        const hp = o.clone().addScaledVector(d, t).sub(c);
        const tx = hp.x * Math.cos(th) - hp.z * Math.sin(th);
        if (Math.abs(tx) <= cd.w / 2 && Math.abs(hp.y) <= cd.h / 2) { best = i; bestT = t; }
        continue;
      }
      const A = d.x * d.x + d.z * d.z, B = 2 * (o.x * d.x + o.z * d.z), Cc = o.x * o.x + o.z * o.z - r * r;
      const disc = B * B - 4 * A * Cc;
      if (disc < 0) continue;
      const sq = Math.sqrt(disc);
      for (const t of [(-B - sq) / (2 * A), (-B + sq) / (2 * A)]) {
        if (t <= 0 || t >= bestT) continue;
        const hx = o.x + d.x * t, hy = o.y + d.y * t, hz = o.z + d.z * t;
        const ang = wrap(Math.atan2(hx, hz) - th);
        if (Math.abs(ang * r) <= cd.w / 2 && Math.abs(hy - cy) <= cd.h / 2) { best = i; bestT = t; }
      }
    }
    return best;
  }

  const corner = new THREE.Vector3();
  function cardRect(id: number) {
    const cd = CARDS[id];
    if (!cd || !last) return null;
    const { W, H } = monde.size;
    const r = rr[id] + lift[id], th = wrap(cd.alpha + rhoTo), cy = yy[id];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const sx of [-0.5, 0.5]) for (const sy of [-0.5, 0.5]) {
      corner.set(r * Math.sin(th) + Math.cos(th) * sx * cd.w, cy + sy * cd.h, r * Math.cos(th) - Math.sin(th) * sx * cd.w).project(monde.camera);
      const X = ((corner.x + 1) / 2) * W, Y = ((1 - corner.y) / 2) * H;
      x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
    }
    const front = Math.max(0.5, monde.camera.position.z - r * Math.cos(th));
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, r: U.uRadius.value * (focal(H) / front) };
  }

  function horizon(W: number, H: number, box: GRect) {
    const fit = ringShot(W, H, box, phone, ring);
    const F = fit.F;
    // the floor point at the wall's radius, straight ahead, seen by the level camera of the rest shot (the lens is
    // shifted so the world's origin lands at sy)
    const shift = fit.sy + (F * fit.E) / fit.D / (H / 2);
    const ndc = shift - (F * (fit.E + RING.floorGap)) / (fit.D + RW) / (H / 2);
    return ((1 - ndc) / 2) * H;
  }

  // (development: the ring's angle and its target, the flow, and a forced L for the dose sheets)
  type Probe = { __gxRing?: { readonly rho: number; readonly to: number; readonly L: number }; __gxDebug?: Debug };
  if (process.env.NODE_ENV !== "production") {
    (window as unknown as Probe).__gxRing = { get rho() { return rho; }, get to() { return rhoTo; }, get L() { return U.uFlow.value; } };
    (window as unknown as Probe).__gxDebug = dbg;
  }

  // The browser can composite the previous WebGL buffer after native scrolling
  // stops over the sticky stage. Present the final relief pose on up to three
  // display frames. Each new pose supersedes any presentation still waiting.
  let presentation = 0;
  function settlePlan() {
    cancelAnimationFrame(presentation);
    let remaining = 3;
    function present() {
      presentation = 0;
      if (disposed || monde.stage !== "galerie" || document.hidden || document.documentElement.hasAttribute("data-menu-open")) return;
      monde.invalidate();
      if (--remaining) presentation = requestAnimationFrame(present);
    }
    presentation = requestAnimationFrame(present);
  }

  function teardown() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(presentation);
    offFrame();
    relief?.dispose();
    if (process.env.NODE_ENV !== "production") { delete (window as unknown as Probe).__gxRing; delete (window as unknown as Probe).__gxDebug; }
    geo.dispose(); plane.dispose(); mat.dispose(); mirrorMat.dispose(); tri.dispose(); floorMat.dispose(); doorMat.dispose();
    pGeo.dispose(); pMat.dispose(); hGeo.dispose(); hMat.dispose(); dGeo.dispose(); dustMat.dispose();
    photoTex?.dispose(); drawTex.dispose();
    photoCv.canvas.width = photoCv.canvas.height = 0; drawCv.canvas.width = drawCv.canvas.height = 0;
    heroCache.forEach(r => monde.releaseTexture(r.url));
    heroCache.clear();
  }

  return {
    ready,
    get isReady() { return isReady; },
    draw(f) {
      const prior = last;
      last = f;
      lastInput = performance.now();
      monde.invalidate();
      if (relief && (f.exit > 0 || (prior?.exit ?? 0) > 0) &&
          (f.exit !== prior?.exit || f.plan !== prior?.plan || f.studyEntry !== prior?.studyEntry)) settlePlan();
    },
    pick,
    cardRect,
    span: (W, H, box) => ringShot(W, H, box, phone, ring).span,
    horizon,
    get liquid() { return U.uFlow.value; },
    dispose() { removeLayer(); },
  };
}
