// « Les points deviennent matière »: the signature reveal of direction §9.17, for any picture in the DOM.
// Owner: foundations. The home's WebGL world has its own shader (components/trace/monde); this is the same reveal in
// two dimensions (one 2D canvas, no WebGL), for the places the world does not reach: the menu window's floors, a
// picture that appears in a page.
//
// What the visitor sees: the picture first exists as its survey, sparse round points in the picture's own colours on
// the ground (« Écouter »). A wave then crosses it. There is NO scanning bar and no white band: the wave lives in the
// points themselves, which brighten (× 1.6), swell (× 1.3) and warm toward ivory and Maison red as it passes, then
// let go; behind it the matter (the photograph underneath the canvas) has developed (« Faire vivre »). A faint
// interlace (2 px, ≤ 4 %) and a soft glow (≤ 12 %) sit on the points only, never on copy.
//
//   const field = surveyPoints(ctx => ctx.drawImage(img, x, y, w, h), W, H, { ground: "nuit" });
//   paintPoints(ctx, field, { t, dir });        // each frame, t 0 → 1 (0 = all points, 1 = nothing left: clear)
//   revealPoints(frame, img)                     // a whole reveal over a framed <img>, once (false: nothing armed)
//   const r = armPoints(frame, img); r?.play()  // armed before the picture enters, played when it is in view
// The canvas context must be in CSS pixels (scale it by the device pixel ratio first). Reduced motion: callers do not
// call this at all (crossfades, §9.17). Colours come from the tokens of app/globals.css.
import { gsap } from "./gsap";
import { prefersReducedMotion } from "./tokens";

export type PointsGround = "nuit" | "jour";
export type PointsField = {
  /** CSS px. */
  w: number; h: number;
  pitch: number;
  dpr: number;
  ground: PointsGround;
  /** The ground and the points at rest, at device resolution. */
  layer: HTMLCanvasElement;
  n: number;
  x: Float32Array; y: Float32Array; r: Float32Array;
  /** The colour of each point while the wave passes it (brighter, warmer). */
  hot: string[];
  /** Index of the first point of each row (the points are stored row by row), plus the total. */
  rows: Int32Array;
};

const TAU = Math.PI * 2;
/** The feather of the wave, as a share of its travel: wide, so no edge ever reads as a line. */
const BAND = 0.3;

type Tokens = { night: [number, number, number]; ivory: [number, number, number]; signal: [number, number, number]; paper: [number, number, number] };
let tokens: Tokens | null = null;
let scratch: HTMLCanvasElement | null = null;

function rgbOf(value: string, fallback: [number, number, number]): [number, number, number] {
  const v = value.trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(v);
  if (hex) { const n = parseInt(hex[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  const m = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(v);
  return m ? [+m[1], +m[2], +m[3]] : fallback;
}
function readTokens(): Tokens {
  if (tokens) return tokens;
  const cs = getComputedStyle(document.documentElement);
  tokens = {
    night: rgbOf(cs.getPropertyValue("--night"), [14, 14, 16]),
    ivory: rgbOf(cs.getPropertyValue("--ivory"), [237, 230, 216]),
    signal: rgbOf(cs.getPropertyValue("--maison-signal"), [224, 103, 90]),
    paper: rgbOf(cs.getPropertyValue("--paper"), [252, 251, 248]),
  };
  return tokens;
}
const css = (c: readonly number[], a = 1) => `rgb(${Math.round(c[0])} ${Math.round(c[1])} ${Math.round(c[2])} / ${a})`;
const mix = (a: readonly number[], b: readonly number[], t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
let dust: { key: string; layer: HTMLCanvasElement } | null = null;
/** The night and a sparse dust of ivory points: what a frame holds while its picture is still being read. */
function dustLayer(w: number, h: number, dpr: number) {
  const key = `${Math.round(w)}x${Math.round(h)}@${dpr}`;
  if (dust && dust.key === key) return dust.layer;
  const T = readTokens();
  const layer = document.createElement("canvas");
  layer.width = Math.max(1, Math.round(w * dpr)); layer.height = Math.max(1, Math.round(h * dpr));
  const c = layer.getContext("2d");
  if (c) {
    c.scale(dpr, dpr);
    c.fillStyle = css(T.night);
    c.fillRect(0, 0, w, h);
    const rnd = seeded(Math.round(w) * 31 + Math.round(h));
    const count = Math.round((w * h) / 620);
    for (let i = 0; i < count; i++) {
      // gathered toward the middle of the frame, where the subject will be
      const px = w * (0.5 + (rnd() + rnd() - 1) * 0.46), py = h * (0.54 + (rnd() + rnd() - 1) * 0.4);
      c.fillStyle = css(T.ivory, 0.14 + 0.2 * rnd());
      c.beginPath(); c.arc(px, py, 0.8 + 0.7 * rnd(), 0, TAU); c.fill();
    }
    c.fillStyle = css(T.ivory, 0.035);
    for (let yy = 0; yy < h; yy += 4) c.fillRect(0, yy, w, 2);
  }
  dust = { key, layer };
  return layer;
}

/** A small deterministic generator: the same picture always gives the same survey (no shimmer between builds). */
function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/**
 * Survey a picture into points. `paint` draws the picture in a box of w × h CSS px (the context is already scaled
 * down to one sample per point). Returns null when the picture cannot be read (a tainted or failed image): the caller
 * then simply shows the picture.
 */
export function surveyPoints(
  paint: (ctx: CanvasRenderingContext2D) => void, w: number, h: number,
  o: { ground?: PointsGround; count?: number; dpr?: number } = {},
): PointsField | null {
  if (typeof document === "undefined" || w < 8 || h < 8) return null;
  const ground = o.ground ?? "nuit";
  const coarse = window.matchMedia("(hover: none), (pointer: coarse)").matches;
  const count = o.count ?? (coarse ? 2600 : 5200);
  const pitch = Math.max(5.5, Math.sqrt((w * h) / count));
  const cols = Math.max(2, Math.round(w / pitch)), rowsN = Math.max(2, Math.round(h / pitch));
  const dpr = Math.min(2, o.dpr ?? window.devicePixelRatio ?? 1);
  let data: Uint8ClampedArray;
  try {
    const s = document.createElement("canvas");
    s.width = cols; s.height = rowsN;
    const sc = s.getContext("2d", { willReadFrequently: true });
    if (!sc) return null;
    sc.imageSmoothingEnabled = true; sc.imageSmoothingQuality = "high";
    sc.scale(cols / w, rowsN / h);
    paint(sc);
    data = sc.getImageData(0, 0, cols, rowsN).data;
  } catch { return null; }

  const T = readTokens();
  const base = ground === "nuit" ? T.night : T.paper;
  const rnd = seeded(cols * 7919 + rowsN * 104729 + Math.round(w));
  const cw = w / cols, ch = h / rowsN;
  const max = cols * rowsN;
  const x = new Float32Array(max), y = new Float32Array(max), r = new Float32Array(max);
  const hot: string[] = [];
  const rest: string[] = [];
  const rows = new Int32Array(rowsN + 1);
  // The picture's own backdrop: the mean of its outer ring. A survey shows the SUBJECT: points are dense and bright
  // where the picture differs from its backdrop or changes (an edge), and a sparse dust elsewhere. Never a noise field.
  const bg = [0, 0, 0];
  let ring = 0;
  const edge = Math.max(1, Math.round(Math.min(cols, rowsN) * 0.07));
  for (let j = 0; j < rowsN; j++) for (let i = 0; i < cols; i++) {
    if (i >= edge && i < cols - edge && j >= edge && j < rowsN - edge) continue;
    const k = (j * cols + i) * 4;
    if (data[k + 3] < 128) continue;
    bg[0] += data[k]; bg[1] += data[k + 1]; bg[2] += data[k + 2]; ring++;
  }
  if (ring) { bg[0] /= ring; bg[1] /= ring; bg[2] /= ring; }
  const dist = (k: number, q: number) => Math.hypot(data[k] - data[q], data[k + 1] - data[q + 1], data[k + 2] - data[q + 2]);
  let n = 0;
  for (let j = 0; j < rowsN; j++) {
    rows[j] = n;
    for (let i = 0; i < cols; i++) {
      const k = (j * cols + i) * 4;
      const a = data[k + 3] / 255;
      const c = [data[k], data[k + 1], data[k + 2]];
      const jx = rnd() - 0.5, jy = rnd() - 0.5, keep = rnd(), size = rnd(), warm = rnd();
      if (a < 0.5) continue;
      const away = Math.hypot(c[0] - bg[0], c[1] - bg[1], c[2] - bg[2]) / 120;
      const change = ((i + 1 < cols ? dist(k, k + 4) : 0) + (j + 1 < rowsN ? dist(k, k + cols * 4) : 0)) / 70;
      const sal = Math.min(1, Math.max(away, change));
      if (keep > 0.1 + 0.9 * Math.pow(sal, 0.7)) continue;
      x[n] = (i + 0.5 + jx * 0.84) * cw;
      y[n] = (j + 0.5 + jy * 0.84) * ch;
      r[n] = pitch * (0.11 + 0.12 * sal + 0.04 * size);
      const top = Math.max(c[0], c[1], c[2], 40);
      let shown: number[], bright: number[];
      if (ground === "nuit") {
        // On night a point is light: its own hue, carried up to a luminous value (a hologram, not a dim print).
        const k1 = Math.min(3, (150 + 90 * sal) / top);
        shown = [Math.min(255, c[0] * k1), Math.min(255, c[1] * k1), Math.min(255, c[2] * k1)];
        // The wave: × 1.6 brighter, warmed toward ivory; one point in seven warms toward the Maison's signal red.
        bright = [Math.min(255, shown[0] * 1.6 + 12), Math.min(255, shown[1] * 1.6 + 8), Math.min(255, shown[2] * 1.6 + 4)];
        bright = warm < 0.14 ? mix(bright, T.signal, 0.6) : mix(bright, T.ivory, 0.38);
      } else {
        // On a light ground a point is ink in the picture's hue; the wave deepens and warms it.
        shown = mix(c, T.night, 0.28);
        bright = warm < 0.14 ? mix(c, T.signal, 0.7) : mix(c, T.night, 0.5);
      }
      rest.push(css(shown, 0.2 + 0.72 * sal));
      hot.push(css(bright));
      n++;
    }
  }
  rows[rowsN] = n;

  // The layer at rest: the ground, then every point, once.
  const layer = document.createElement("canvas");
  layer.width = Math.max(1, Math.round(w * dpr)); layer.height = Math.max(1, Math.round(h * dpr));
  const lc = layer.getContext("2d");
  if (!lc) return null;
  lc.scale(dpr, dpr);
  lc.fillStyle = css(base);
  lc.fillRect(0, 0, w, h);
  for (let p = 0; p < n; p++) {
    lc.fillStyle = rest[p];
    lc.beginPath(); lc.arc(x[p], y[p], r[p], 0, TAU); lc.fill();
  }
  if (ground === "nuit") {
    // The holographic finish, on the points' ground only: a 2 px interlace at 3.5 %.
    lc.fillStyle = css(T.ivory, 0.035);
    for (let yy = 0; yy < h; yy += 4) lc.fillRect(0, yy, w, 2);
  }
  return { w, h, pitch, dpr, ground, layer, n, x, y, r, hot, rows };
}

/**
 * Paint a field at development t (0: the ground and all its points; 1: nothing, the matter underneath shows).
 * dir 1: the wave rises from the bottom edge; −1: it descends from the top. oy shifts the field (a floor that is
 * still travelling) while the wave stays in the frame. Draws inside the current clip, in CSS px.
 */
export function paintPoints(
  ctx: CanvasRenderingContext2D, f: PointsField | null,
  o: { t: number; dir?: 1 | -1; oy?: number; w?: number; h?: number },
) {
  const w = o.w ?? f?.w ?? 0, h = o.h ?? f?.h ?? 0;
  if (w < 1 || h < 1) return;
  const t = Math.min(1, Math.max(0, o.t));
  if (t >= 1) return;
  const dir = o.dir ?? 1, oy = o.oy ?? 0;
  const T = readTokens();
  const dpr = f?.dpr ?? Math.min(2, window.devicePixelRatio || 1);
  // The front, in the share of the frame the wave has crossed (0 at its origin edge).
  const front = (1 - Math.pow(1 - t, 1.6)) * (1 + BAND); // quick to enter the frame, gentle to leave it
  const yOf = (s: number) => (dir > 0 ? h * (1 - s) : h * s);

  if (!scratch) scratch = document.createElement("canvas");
  const sw = Math.round(w * dpr), sh = Math.round(h * dpr);
  if (scratch.width !== sw || scratch.height !== sh) { scratch.width = sw; scratch.height = sh; }
  const sc = scratch.getContext("2d");
  if (!sc) return;
  sc.setTransform(dpr, 0, 0, dpr, 0, 0);
  sc.globalCompositeOperation = "source-over";
  sc.clearRect(0, 0, w, h);
  if (f) sc.drawImage(f.layer, 0, oy, f.w, f.h);
  else sc.drawImage(dustLayer(w, h, dpr), 0, oy, w, h); // a picture not read yet: loading is points (§9.14), a sparse dust
  if (t > 0) {
    // Behind the front the layer lets go, through a wide feather (a smooth step, never an edge).
    const g = sc.createLinearGradient(0, yOf(front - BAND), 0, yOf(front));
    g.addColorStop(0, "rgb(0 0 0 / 0)"); g.addColorStop(0.25, "rgb(0 0 0 / .16)"); g.addColorStop(0.5, "rgb(0 0 0 / .5)");
    g.addColorStop(0.75, "rgb(0 0 0 / .84)"); g.addColorStop(1, "rgb(0 0 0 / 1)");
    sc.globalCompositeOperation = "destination-in";
    sc.fillStyle = g;
    sc.fillRect(0, 0, w, h);
    sc.globalCompositeOperation = "source-over";
  }
  ctx.drawImage(scratch, 0, 0, w, h);
  if (!f || t <= 0) return;

  // The wave itself: the points it is crossing brighten, swell and warm, with a soft glow on night.
  const centre = front - BAND * 0.42, sigma = BAND * 0.4;
  const y0 = yOf(centre + sigma * 2.2), y1 = yOf(centre - sigma * 2.2);
  const top = Math.min(y0, y1) - oy, bottom = Math.max(y0, y1) - oy;
  const rowsN = f.rows.length - 1, rh = f.h / rowsN;
  const from = Math.max(0, Math.floor(top / rh) - 1), to = Math.min(rowsN - 1, Math.ceil(bottom / rh) + 1);
  const night = f.ground === "nuit";
  const before = ctx.globalAlpha, op = ctx.globalCompositeOperation;
  for (let j = from; j <= to; j++) {
    const yw = (j + 0.5) * rh + oy;
    const s = dir > 0 ? 1 - yw / h : yw / h;
    const d = (s - centre) / sigma;
    const wgt = Math.exp(-d * d);
    if (wgt < 0.05) continue;
    for (let p = f.rows[j]; p < f.rows[j + 1]; p++) {
      const py = f.y[p] + oy;
      ctx.fillStyle = f.hot[p];
      if (night && p % 3 === 0) {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = before * 0.12 * wgt;
        ctx.beginPath(); ctx.arc(f.x[p], py, f.r[p] * 3.4, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = op;
      }
      ctx.globalAlpha = before * Math.min(1, wgt * 1.05);
      ctx.beginPath(); ctx.arc(f.x[p], py, f.r[p] * (1 + 0.3 * wgt), 0, TAU); ctx.fill();
    }
  }
  ctx.globalAlpha = before;
  ctx.globalCompositeOperation = op;
}

/** Where an <img> with object-fit: cover paints, in the frame's own px (the picture may overscan its frame). */
function coverRect(img: HTMLImageElement, frame: HTMLElement) {
  const f = frame.getBoundingClientRect(), b = img.getBoundingClientRect();
  // the frame may be scaled by a scene: work in its own (layout) px
  const kx = f.width ? frame.clientWidth / f.width : 1, ky = f.height ? frame.clientHeight / f.height : 1;
  const bx = (b.left - f.left) * kx, by = (b.top - f.top) * ky, bw = b.width * kx, bh = b.height * ky;
  const iw = img.naturalWidth || bw, ih = img.naturalHeight || bh;
  const cs = getComputedStyle(img);
  if (cs.objectFit !== "cover") return { x: bx, y: by, w: bw, h: bh };
  const s = Math.max(bw / iw, bh / ih);
  const dw = iw * s, dh = ih * s;
  const pos = cs.objectPosition.split(" ");
  const share = (v: string | undefined) => (v && /%$/.test(v) && Number.isFinite(parseFloat(v)) ? parseFloat(v) / 100 : 0.5);
  return { x: bx + (bw - dw) * share(pos[0]), y: by + (bh - dh) * share(pos[1]), w: dw, h: dh };
}

export type PointsReveal = {
  /** Let the wave pass (once). */
  play: (o?: { delay?: number }) => void;
  /** Remove the canvas at once: the picture is simply there. */
  cancel: () => void;
};

/** Is the picture on a night or lacquer ground (its points are then light on the night)? */
const groundOf = (el: Element): PointsGround =>
  el.closest('[data-hour="nuit"], [data-hour="laque"], .on-dark, .on-red, .night, .lacquer') && !el.closest(".on-light") ? "nuit" : "jour";

/**
 * Arm the reveal over a framed picture: a canvas is laid over `frame` (positioned, clipping its content) showing the
 * picture as its survey; play() lets the wave pass (1.3 s by default), the matter develops and the canvas leaves.
 * Returns null when nothing is armed (reduced motion, a picture not decoded or unreadable, a frame too small or
 * too large): the picture is then simply there.
 */
export function armPoints(
  frame: HTMLElement | null, img: HTMLImageElement | null,
  o: { ground?: PointsGround; duration?: number; dir?: 1 | -1; fade?: number; onDone?: () => void } = {},
): PointsReveal | null {
  if (!frame || !img || prefersReducedMotion() || !img.complete || !img.naturalWidth) return null;
  const w = frame.clientWidth, h = frame.clientHeight;
  if (w < 96 || h < 96 || w * h > 1_300_000) return null; // a thumbnail says nothing in points; a full bleed costs too much
  const fit = coverRect(img, frame);
  const field = surveyPoints(ctx => ctx.drawImage(img, fit.x, fit.y, fit.w, fit.h), w, h,
    { ground: o.ground ?? groundOf(frame), dpr: w * h > 500_000 ? 1 : undefined });
  if (!field) return null;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "mm-releve";
  canvas.width = field.layer.width; canvas.height = field.layer.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  frame.appendChild(canvas);
  const state = { t: 0 };
  let tween: gsap.core.Tween | null = null;
  let over = false;
  const draw = () => {
    ctx.setTransform(field.dpr, 0, 0, field.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    paintPoints(ctx, field, { t: state.t, dir: o.dir ?? 1 });
  };
  const end = () => { if (over) return; over = true; tween?.kill(); canvas.remove(); o.onDone?.(); };
  draw();
  if (o.fade) gsap.fromTo(canvas, { opacity: 0 }, { opacity: 1, duration: o.fade, ease: "mm-ui" });
  return {
    play(p = {}) {
      if (over || tween) return;
      tween = gsap.to(state, { t: 1, duration: o.duration ?? 1.3, delay: p.delay ?? 0, ease: "none", onUpdate: draw, onComplete: end });
    },
    cancel: end,
  };
}

/**
 * When a reveal armed out of view lets its wave pass: once 30 % of its frame is in view, in 1.3 s; on phones as soon
 * as the frame comes in, in 1 s. A phone's frame is small and enters from the bottom edge: its survey stayed still
 * while the frame came up, then the wave crossed the unseen lower part first, and the points read as noise (jury,
 * 7 Dec. 2026). There the picture develops while it enters.
 */
export const pointsEntry = () => (window.matchMedia("(max-width: 767px)").matches ? { share: 0, duration: 1 } : { share: 0.3, duration: 1.3 });

/** Arm and play at once (a picture that appears now). Returns false when nothing was armed. */
export function revealPoints(
  frame: HTMLElement | null, img: HTMLImageElement | null,
  o: { ground?: PointsGround; duration?: number; delay?: number; dir?: 1 | -1; fade?: number; onDone?: () => void } = {},
) {
  const r = armPoints(frame, img, o);
  r?.play({ delay: o.delay });
  return !!r;
}
