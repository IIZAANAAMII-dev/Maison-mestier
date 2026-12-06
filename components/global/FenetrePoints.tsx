"use client";

import { useEffect } from "react";
import { MQ, gsap } from "../../lib/motion";
import { MENU_COMPS } from "../../lib/motion/destinations";
import { attachOverlay, paperOf, type Fenetre, type FenetreFloor, type FenetreGroup, type FenetreLayer, type FenetreOverlay } from "../pavillon/fenetre";

/**
 * « Le relevé » of the menu window (direction §9.17: the points become matter; §9.14: points = Écouter, matière =
 * Faire vivre). Owner: chrome. It rides on the loop of components/pavillon/fenetre.ts (attachOverlay): after each
 * render it reads what every floor, view and plane did in that frame and lays its canvas over them. It never moves
 * a floor.
 *
 * A view that appears (the floor the menu opens on, the floor the camera goes to, a sub view wiping in) is first its
 * relevé: the picture re-laid on its own paper in crisp square grains drawn at the screen's own density (one grain
 * per 2.2–2.5 CSS px, the home's microgranular survey), in the picture's own colours, kept by its tones and its
 * edges. The paper is the picture's own: its highlights over porcelain when it is light, its shadows over the night
 * when it is dark, the lacquer itself for « Votre projet ». Each plane has its own grains, laid on that plane's
 * offset (the depth, the arrival, the pointer drift): the relevé has the window's depth, and lands exactly on the
 * photograph. Then one development crosses it, in the direction of the move (a floor rising, a view wiping in from
 * below: upward; a floor uncovered from above: downward): the paper lets the photograph through first, the grains
 * go after it (a darkroom, not a wipe). A floor only passed through stays its relevé; a view that has developed stays
 * matter until the menu closes. The survey runs in a worker, ahead of the camera (the floors around it, then the
 * other views of the floor it is on); the motion never waits for it: a view whose relevé is not there at its moment
 * (the window shown, the floor arriving, the wipe under way) holds its own paper while its picture decodes (never
 * the night of an empty frame), then the paper lifts off the photograph, and the relevé is kept for the next time.
 * When a route starts from the menu the relevé hands over in .14 s: the flight carries the matter. Reduced motion:
 * nothing here (fenetre.ts crossfades). Relevés are kept for the page's life within a memory budget (last used
 * first), and every view's paper is known before it is read (fenetre.ts' PAPERS, then the session's own), so the
 * menu opens on the right paper, and on a finished relevé once it has been read.
 */

type RGB = [number, number, number];
type Tokens = { night: RGB; porcelain: RGB; maison: RGB; low: RGB };
/** One survey: the paper, and per plane its grains at device pixels and (above the first plane) its silhouette, one
 *  pixel per grain cell, that hides the grains behind it; laid on the window enlarged by mx × my CSS px (the
 *  planes' travel). */
type Releve = {
  ground: RGB; mx: number; my: number; pitch: number;
  /** The grains are kept on their own extent: (ox, oy) is where it starts on the relevé, in device px. */
  layers: { dots: ImageBitmap | null; ox: number; oy: number; mask: ImageBitmap | null }[];
};
type Kind = "open" | "floor" | "sub";
type View = {
  key: string;
  /** undefined while it is read, null when it cannot be (the picture simply shows). */
  rel: Releve | null | undefined;
  kind: Kind;
  /** 0 the relevé, 1 the development runs, 2 matter. */
  phase: 0 | 1 | 2;
  t: number;
  /** The development climbs (the view comes from below) or falls. */
  up: boolean;
  /** The grains' own arrival, when the relevé comes after the view. */
  dots: number;
  /** The paper shown now (it moves to the relevé's own). */
  tone: RGB;
  /** Its pictures are decoded: the photograph is there under the paper. */
  ready: boolean;
  /** Shown without its relevé this time: the paper holds until the picture is decoded, then lifts (0 → 1). */
  bare: boolean;
  lift: number;
  /** How long its moment has waited, the picture decoded, for a relevé still being read. */
  waited: number;
};

/** The development band, × window height. */
const BAND = 0.24;
/** A floor develops once the camera is this close to it (and going there). */
const NEAR = 0.6;
const DUR: Record<Kind, number> = { open: 0.75, floor: 0.5, sub: 0.45 };
const HOLD_OPEN = 0.1, HOLD_OPEN_COMPACT = 0.3, DELAY_SUB = 0.06;
const FADE_DOTS = 0.18, TONE = 0.25, RUSH = 0.14;
/** How long a view's moment may wait (its picture decoded) for a relevé still being read, then it simply shows. */
const WAIT: Record<Kind, number> = { open: 0.25, floor: 0.05, sub: 0 };
/** The paper lifting off a view shown without its relevé. */
const LIFT = 0.22;
/** What the relevés may hold (bytes of grains); the floors of the house and one floor's views on a desktop. */
const BUDGET_FINE = 64e6, BUDGET_COARSE = 32e6;
const GROUNDS_KEY = "mm:fenetre-papiers";

const releves = new Map<string, Releve>();
let held = 0;
const reading = new Map<string, Promise<Releve | null>>();
const unreadable = new Set<string>();
const grounds = new Map<string, RGB>();
let groundsLoaded = false;

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const css = (c: readonly number[], a = 1) => `rgb(${c[0] | 0} ${c[1] | 0} ${c[2] | 0} / ${a.toFixed(3)})`;

function rgbOf(value: string, fallback: RGB): RGB {
  const hex = /^#([0-9a-f]{6})$/i.exec(value.trim());
  if (!hex) return fallback;
  const n = parseInt(hex[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function readTokens(): Tokens {
  const cs = getComputedStyle(document.documentElement);
  return {
    night: rgbOf(cs.getPropertyValue("--night"), [14, 14, 16]),
    porcelain: rgbOf(cs.getPropertyValue("--porcelain"), [246, 243, 237]),
    maison: rgbOf(cs.getPropertyValue("--maison"), [142, 42, 35]),
    low: rgbOf(cs.getPropertyValue("--lacquer-low"), [63, 17, 14]),
  };
}
const hash = (str: string) => { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; };

function loadGrounds() {
  if (groundsLoaded) return;
  groundsLoaded = true;
  try {
    const raw = JSON.parse(sessionStorage.getItem(GROUNDS_KEY) || "{}") as Record<string, RGB>;
    Object.entries(raw).forEach(([k, v]) => { if (Array.isArray(v) && v.length === 3) grounds.set(k, v); });
  } catch { /* private mode: the papers are found again */ }
}
function saveGrounds() {
  try { sessionStorage.setItem(GROUNDS_KEY, JSON.stringify(Object.fromEntries(grounds))); } catch { /* no storage */ }
}

function decoded(img: HTMLImageElement) {
  return new Promise<void>(resolve => {
    const done = () => { img.decode().then(() => resolve(), () => resolve()); };
    if (img.complete) done();
    else { img.addEventListener("load", done, { once: true }); img.addEventListener("error", () => resolve(), { once: true }); }
  });
}
/** A plane's picture (kept: the idle frames of an open menu asked for it on every frame). */
const images = new WeakMap<FenetreLayer, HTMLImageElement | null>();
const imageOf = (l: FenetreLayer) => {
  let img = images.get(l);
  if (img === undefined) { img = l.el instanceof HTMLImageElement ? l.el : l.el.querySelector("img"); images.set(l, img); }
  return img;
};
const sizeOf = (r: Releve) => 4 * r.layers.reduce((s, l) => s + (l.dots ? l.dots.width * l.dots.height : 0) + (l.mask ? l.mask.width * l.mask.height : 0), 0);
/** Keep a relevé; past the budget the least recently used go (never one a view is showing), their bitmaps freed. */
function keep(key: string, rel: Releve, inUse: Set<string>, budget: number) {
  releves.set(key, rel);
  held += sizeOf(rel);
  for (const [k, r] of releves) {
    if (held <= budget) break;
    if (k === key || inUse.has(k)) continue;
    releves.delete(k);
    held -= sizeOf(r);
    r.layers.forEach(l => { l.dots?.close(); l.mask?.close(); });
  }
}

/**
 * The survey runs in a worker (OffscreenCanvas): the page's thread only fetches the plane files and hands them over,
 * decoded and resized by the browser off the main thread, so a relevé never costs the menu a frame. Plain JavaScript
 * in a string (a Blob worker: no file to serve, nothing for the bundler to rewrite).
 *   in : { id, seed, red, tokens: { night, porcelain }, grid: { cols, rows, S, pitch, dpr, bw, bh },
 *          layers: [{ kind: "bmp", bmp, x, y, w, h } | { kind: "laque", x, y, w, h, maison, low }] }  (x… in samples)
 *   out: { id, ok, ground: [r, g, b], layers: [{ dots: ImageBitmap | null, ox, oy, mask: ImageBitmap | null }] }
 */
const SURVEY = `"use strict";
const lum = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
const to255 = v => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
const pack = (r, g, b) => ((255 << 24) | (to255(b) << 16) | (to255(g) << 8) | to255(r)) >>> 0;
const POW = new Float32Array(1025);
for (let i = 0; i <= 1024; i++) POW[i] = Math.pow(i / 1024, 0.85);
const rand = (q, seed) => { let h = (Math.imul(q, 0x9e3779b1) ^ seed) >>> 0; h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
const css = (c, a) => "rgb(" + (c[0] | 0) + " " + (c[1] | 0) + " " + (c[2] | 0) + " / " + a + ")";
self.onmessage = async e => {
  const m = e.data;
  try {
    const out = await survey(m);
    const moves = [];
    out.layers.forEach(l => { if (l.dots) moves.push(l.dots); if (l.mask) moves.push(l.mask); });
    self.postMessage({ id: m.id, ok: true, ground: out.ground, layers: out.layers }, moves);
  } catch (err) { self.postMessage({ id: m.id, ok: false, error: String(err) }); }
};
async function survey(m) {
  const { cols, rows, S, pitch, dpr, bw, bh } = m.grid;
  const sw = cols * S, sh = rows * S, n = cols * rows, NP = m.layers.length;
  const cv = new OffscreenCanvas(sw, sh);
  const c = cv.getContext("2d", { willReadFrequently: true });
  if (!c) throw new Error("no 2d");
  const PR = [], PG = [], PB = [], PA = [], LO = [], HI = [], CLO = [], CHI = [];
  for (let p = 0; p < NP; p++) {
    const l = m.layers[p];
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, sw, sh);
    if (l.kind === "laque") {
      c.fillStyle = css(l.maison, 1); c.fillRect(l.x, l.y, l.w, l.h);
      c.save(); c.translate(l.x + l.w * 0.5, l.y + l.h * 1.28); c.scale(l.w * 1.3, l.h * 0.95);
      const low = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      low.addColorStop(0, css(l.low, 1)); low.addColorStop(0.64, css(l.low, 0));
      c.fillStyle = low; c.fillRect(-1, -2, 2, 2); c.restore();
      c.save(); c.translate(l.x + l.w * 0.14, l.y - l.h * 0.06); c.scale(l.w * 0.7, l.h * 0.6);
      const sheen = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      sheen.addColorStop(0, "rgb(255 200 180 / .15)"); sheen.addColorStop(0.62, "rgb(255 200 180 / 0)");
      c.fillStyle = sheen; c.fillRect(-1, -1, 2, 2); c.restore();
    } else { c.drawImage(l.bmp, l.x, l.y, l.w, l.h); l.bmp.close(); }
    const d = c.getImageData(0, 0, sw, sh).data;
    const r = new Float32Array(n), g = new Float32Array(n), b = new Float32Array(n), a = new Float32Array(n);
    const lo = new Float32Array(n), hi = new Float32Array(n), clo = new Uint32Array(n), chi = new Uint32Array(n);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      let sr = 0, sg = 0, sb = 0, sa = 0, mn = 2, mx = -1, omn = -1, omx = -1;
      for (let v = 0; v < S; v++) {
        let o = ((j * S + v) * sw + i * S) * 4;
        for (let u = 0; u < S; u++, o += 4) {
          const al = d[o + 3];
          if (!al) continue;
          sr += d[o] * al; sg += d[o + 1] * al; sb += d[o + 2] * al; sa += al;
          if (al < 128) continue;
          const L = (0.2126 * d[o] + 0.7152 * d[o + 1] + 0.0722 * d[o + 2]) / 255;
          if (L < mn) { mn = L; omn = o; }
          if (L > mx) { mx = L; omx = o; }
        }
      }
      const q = j * cols + i;
      if (sa > 0) { r[q] = sr / sa; g[q] = sg / sa; b[q] = sb / sa; }
      a[q] = sa / (255 * S * S);
      lo[q] = mn; hi[q] = mx;
      if (omn >= 0) clo[q] = pack(d[omn], d[omn + 1], d[omn + 2]);
      if (omx >= 0) chi[q] = pack(d[omx], d[omx + 1], d[omx + 2]);
    }
    PR.push(r); PG.push(g); PB.push(b); PA.push(a); LO.push(lo); HI.push(hi); CLO.push(clo); CHI.push(chi);
  }
  // what the eye sees at rest (plane over plane), for the paper
  const CR = new Float32Array(n), CG = new Float32Array(n), CB = new Float32Array(n), CL = new Float32Array(n), CA = new Float32Array(n);
  const hist = new Uint32Array(256);
  let counted = 0;
  for (let q = 0; q < n; q++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let p = 0; p < NP; p++) { const al = PA[p][q]; r = PR[p][q] * al + r * (1 - al); g = PG[p][q] * al + g * (1 - al); b = PB[p][q] * al + b * (1 - al); a = al + a * (1 - al); }
    if (a > 0) { r /= a; g /= a; b /= a; }
    CR[q] = r; CG[q] = g; CB[q] = b; CA[q] = a; CL[q] = lum(r, g, b);
    if (a > 0.5) { hist[Math.min(255, (CL[q] * 256) | 0)]++; counted++; }
  }
  if (!counted) throw new Error("empty");
  const at = share => { let run = 0; for (let k = 0; k < 256; k++) { run += hist[k]; if (run >= counted * share) return k / 256; } return 1; };
  const meanBetween = (lo, hi) => {
    let r = 0, g = 0, b = 0, k = 0;
    for (let q = 0; q < n; q++) if (CA[q] > 0.5 && CL[q] >= lo && CL[q] <= hi) { r += CR[q]; g += CG[q]; b += CB[q]; k++; }
    return k ? [r / k, g / k, b / k] : [CR[0], CG[0], CB[0]];
  };
  const P = m.tokens.porcelain, N = m.tokens.night;
  let ground;
  if (m.red) {
    let r = 0, g = 0, b = 0, k = 0;
    for (let q = 0; q < n; q++) if (PA[0][q] > 0.5) { r += PR[0][q]; g += PG[0][q]; b += PB[0][q]; k++; }
    ground = k ? [r / k, g / k, b / k] : m.layers[0].maison;
  } else if (at(0.5) > 0.42) {
    const h = meanBetween(at(0.8), at(0.97));
    ground = [h[0] * 0.55 + P[0] * 0.45, h[1] * 0.55 + P[1] * 0.45, h[2] * 0.55 + P[2] * 0.45];
  } else {
    const l = meanBetween(at(0.03), at(0.25));
    ground = [l[0] * 0.6 + N[0] * 0.4, l[1] * 0.6 + N[1] * 0.4, l[2] * 0.6 + N[2] * 0.4];
  }
  const Lg = lum(ground[0], ground[1], ground[2]);
  const layers = [];
  for (let p = 0; p < NP; p++) {
    const r = PR[p], g = PG[p], b = PB[p], a = PA[p], lo = LO[p], hi = HI[p], clo = CLO[p], chi = CHI[p];
    const L = new Float32Array(n);
    for (let q = 0; q < n; q++) L[q] = lum(r[q], g[q], b[q]);
    const prob = new Float32Array(n), size = new Float32Array(n), thin = new Uint32Array(n);
    let sum = 0, cnt = 0;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const q = j * cols + i;
      if (a[q] <= 0.5) continue;
      const l0 = L[q];
      const dlo = lo[q] <= 1 ? Math.abs(lo[q] - Lg) : 0, dhi = hi[q] >= 0 ? Math.abs(hi[q] - Lg) : 0;
      const dev = dlo > dhi ? dlo : dhi;
      const lx = i > 0 && a[q - 1] > 0.5 ? L[q - 1] : l0, rx = i < cols - 1 && a[q + 1] > 0.5 ? L[q + 1] : l0;
      const uy = j > 0 && a[q - cols] > 0.5 ? L[q - cols] : l0, dy = j < rows - 1 && a[q + cols] > 0.5 ? L[q + cols] : l0;
      const ex = rx - lx, ey = dy - uy;
      let e = Math.sqrt(ex * ex + ey * ey) * 2.2; if (e > 1) e = 1;
      const er = r[q] - ground[0], eg = g[q] - ground[1], eb = b[q] - ground[2];
      const dist = Math.sqrt(er * er + eg * eg + eb * eb) / 255;
      let tn = Math.abs(l0 - Lg) * 1.35; if (dev * 1.1 > tn) tn = dev * 1.1; if (dist * 0.9 > tn) tn = dist * 0.9; if (tn > 1) tn = 1;
      let pr = 0.03 + 1.05 * POW[(tn * 1024) | 0] + 0.55 * e; if (pr > 0.96) pr = 0.96;
      prob[q] = pr;
      let sz = tn + 0.5 * e; if (sz > 1) sz = 1;
      size[q] = 0.85 + 0.65 * sz;
      // a line finer than the cell (the drawn stand, a letter) keeps its grain and its full ink: it reads as a line
      if (dev > Math.abs(l0 - Lg) * 1.8 && dev > 0.1) {
        const cc = dlo > dhi ? clo[q] : chi[q];
        thin[q] = pack(ground[0] + ((cc & 255) - ground[0]) * 1.9, ground[1] + (((cc >>> 8) & 255) - ground[1]) * 1.9, ground[2] + (((cc >>> 16) & 255) - ground[2]) * 1.9);
      }
      sum += pr; cnt++;
    }
    // a busy picture keeps a screen, never a carpet: at most one cell in two holds a grain
    const thinOut = cnt ? Math.min(1, 0.5 / (sum / cnt)) : 1;
    const buf = new Uint32Array(bw * bh);
    let any = false, bx0 = bw, bx1 = 0, by0 = bh, by1 = 0;
    const seed = (m.seed + p * 7919) >>> 0;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const q = j * cols + i;
      if (a[q] <= 0.5) continue;
      const h = rand(q, seed);
      const keep = (h & 1023) / 1024, jx = ((h >>> 10) & 1023) / 1024, jy = ((h >>> 20) & 1023) / 1024;
      if (keep > (thin[q] ? Math.max(0.8, prob[q] * thinOut) : prob[q] * thinOut)) continue;
      const col = thin[q] || pack(ground[0] + (r[q] - ground[0]) * 1.28, ground[1] + (g[q] - ground[1]) * 1.28, ground[2] + (b[q] - ground[2]) * 1.28);
      const s = Math.max(1, Math.round((thin[q] ? 1.1 : size[q]) * dpr));
      const x0 = Math.round((i + 0.5 + (jx - 0.5) * 0.8) * pitch * dpr - s / 2);
      const y0 = Math.round((j + 0.5 + (jy - 0.5) * 0.8) * pitch * dpr - s / 2);
      const xa = x0 < 0 ? 0 : x0, xb = x0 + s > bw ? bw : x0 + s;
      if (xb <= xa) continue;
      const ya = y0 < 0 ? 0 : y0, yb = y0 + s > bh ? bh : y0 + s;
      for (let y = ya; y < yb; y++) buf.fill(col, y * bw + xa, y * bw + xb);
      any = true;
      if (xa < bx0) bx0 = xa; if (xb > bx1) bx1 = xb; if (ya < by0) by0 = ya; if (yb > by1) by1 = yb;
    }
    // the grains are kept on their own extent (a subject, the M: a part of the window)
    let dots = null, ox = 0, oy = 0;
    if (any) {
      const cw = bx1 - bx0, ch = by1 - by0;
      let px = buf, pw = bw, ph = bh;
      if (cw * ch < bw * bh * 0.85) {
        px = new Uint32Array(cw * ch);
        for (let y = 0; y < ch; y++) px.set(buf.subarray((by0 + y) * bw + bx0, (by0 + y) * bw + bx1), y * cw);
        pw = cw; ph = ch; ox = bx0; oy = by0;
      }
      dots = await createImageBitmap(new ImageData(new Uint8ClampedArray(px.buffer), pw, ph));
    }
    // above the first plane, its silhouette (one pixel per cell) hides the grains behind it, as the picture does
    let mask = null;
    if (p > 0) {
      const mk = new Uint32Array(n);
      let covered = false;
      for (let q = 0; q < n; q++) if (a[q] > 0.5) { mk[q] = 0xff000000; covered = true; }
      if (covered) mask = await createImageBitmap(new ImageData(new Uint8ClampedArray(mk.buffer), cols, rows));
    }
    layers.push({ dots, ox, oy, mask });
  }
  return { ground, layers };
}`;

type Reply = { id: number; ok: boolean; ground?: RGB; layers?: Releve["layers"] };
let worker: Worker | null = null;
let workerFailed = false;
let asked = 0;
const replies = new Map<number, (r: Reply | null) => void>();
function surveyor() {
  if (worker || workerFailed) return worker;
  try {
    worker = new Worker(URL.createObjectURL(new Blob([SURVEY], { type: "text/javascript" })));
    worker.onmessage = (e: MessageEvent<Reply>) => { const done = replies.get(e.data.id); replies.delete(e.data.id); done?.(e.data); };
    worker.onerror = () => { workerFailed = true; replies.forEach(done => done(null)); replies.clear(); worker?.terminate(); worker = null; };
  } catch { workerFailed = true; worker = null; }
  return worker;
}

/** A plane at the survey's scale, decoded and resized off the main thread: the file itself (from the cache, or joining
 *  the element's own download: it does not wait for the element's decoding), else the element; the ivory M, an SVG,
 *  is rasterised here (it is small). */
async function sourceOf(l: FenetreLayer, w: number, h: number): Promise<ImageBitmap | "laque" | null> {
  if (l.role === "laque") return "laque";
  const img = imageOf(l);
  if (!img) return null;
  const o: ImageBitmapOptions = { resizeWidth: Math.max(1, Math.round(w)), resizeHeight: Math.max(1, Math.round(h)), resizeQuality: "medium" };
  if (l.role !== "m") {
    // the source the element chose (AVIF or WebP) is known as soon as its request starts
    if (!img.currentSrc) await new Promise(r => window.setTimeout(r, 16));
    try {
      const res = await fetch(img.currentSrc || img.src, { cache: "force-cache" });
      if (res.ok) return await createImageBitmap(await res.blob(), o);
    } catch { /* the element below */ }
  }
  await decoded(img);
  if (!img.naturalWidth) return null;
  try { return await createImageBitmap(img, o); } catch {
    try {
      const cv = document.createElement("canvas");
      cv.width = o.resizeWidth!; cv.height = o.resizeHeight!;
      cv.getContext("2d")?.drawImage(img, 0, 0, cv.width, cv.height);
      return await createImageBitmap(cv);
    } catch { return null; }
  }
}

/** Survey one view into its relevé (null: a picture that cannot be read, or no worker: the picture simply shows). */
async function read(g: FenetreGroup, W: number, H: number, dpr: number, coarse: boolean, T: Tokens): Promise<Releve | null> {
  const wk = surveyor();
  if (!wk) return null;
  const pitch = coarse ? 2.2 : 2.5, S = 2, k = S / pitch;
  const mx = 8, my = Math.round(H * 0.1);
  const RW = W + 2 * mx, RH = H + 2 * my;
  const cols = Math.ceil(RW / pitch), rows = Math.ceil(RH / pitch);
  const bw = Math.max(1, Math.round(RW * dpr)), bh = Math.max(1, Math.round(RH * dpr));
  const geo = g.layers.map(l => {
    let h = l.h;
    const img = l.role === "m" ? imageOf(l) : null;
    if (img && img.naturalWidth) h = (l.w * img.naturalHeight) / img.naturalWidth;
    return { x: (l.x + mx) * k, y: (l.y + my) * k, w: l.w * k, h: h * k };
  });
  // the M's own proportions are known once it is decoded
  await Promise.all(g.layers.map(l => { const img = l.role === "m" ? imageOf(l) : null; return img ? decoded(img) : null; }));
  g.layers.forEach((l, p) => { const img = l.role === "m" ? imageOf(l) : null; if (img && img.naturalWidth) geo[p].h = ((l.w * img.naturalHeight) / img.naturalWidth) * k; });
  const srcs = await Promise.all(g.layers.map((l, p) => sourceOf(l, geo[p].w, geo[p].h)));
  if (srcs.some(s => s === null)) { srcs.forEach(s => { if (s && s !== "laque") s.close(); }); return null; }
  const id = ++asked;
  const layers = srcs.map((s, p) => (s === "laque" ? { kind: "laque", ...geo[p], maison: T.maison, low: T.low } : { kind: "bmp", bmp: s, ...geo[p] }));
  const reply = await new Promise<Reply | null>(resolve => {
    const timer = window.setTimeout(() => { replies.delete(id); resolve(null); }, 4000);
    replies.set(id, r => { window.clearTimeout(timer); resolve(r); });
    wk.postMessage({ id, seed: hash(g.comp), red: !!MENU_COMPS[g.comp]?.red, tokens: { night: T.night, porcelain: T.porcelain },
      grid: { cols, rows, S, pitch, dpr, bw, bh }, layers }, srcs.filter((s): s is ImageBitmap => s !== "laque"));
  });
  if (!reply || !reply.ok || !reply.ground || !reply.layers) return null;
  return { ground: reply.ground, mx, my, pitch, layers: reply.layers };
}

function makeOverlay() {
  const reduce = window.matchMedia(MQ.reduce);
  const coarseMQ = window.matchMedia("(hover: none), (pointer: coarse)");
  const can = typeof CanvasRenderingContext2D !== "undefined" && "roundRect" in CanvasRenderingContext2D.prototype
    && typeof Path2D !== "undefined" && typeof createImageBitmap !== "undefined" && typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined";
  const scratch = document.createElement("canvas");
  const sctx = can ? scratch.getContext("2d") : null;
  let win: HTMLElement | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let W = 0, H = 0, dpr = 1, BW = 0, BH = 0;
  let views = new Map<HTMLElement, View>();
  let on = false, first = true, painted = false;
  let clock = 0, shownAt = -1, rush = -1, inflight = 0;
  /** At rest (every view shown developed, nothing moved, no survey come back): the frame does nothing. */
  let settled = 0, resting = false, restR = 0, restS = 0, restI = 0;
  const rest = (fen: Fenetre) => { resting = true; restR = fen.renders; restS = settled; restI = inflight; };
  let lastC = NaN, lastDir = 1;
  let T: Tokens | null = null;
  let ease: (t: number) => number = smooth;

  const active = () => !!sctx && !workerFailed && !reduce.matches;
  const coarse = () => coarseMQ.matches;
  const budget = () => (coarse() ? BUDGET_COARSE : BUDGET_FINE);
  /** A view's key: its composition, the window's framing and size, the screen's density, the grain. Kept per group
   *  for the frame's size (the idle frames of an open menu built these strings on every frame). */
  const keys = new WeakMap<FenetreGroup, [string, string]>();
  let sized = { mode: "", W: -1, H: -1, d: -1, c: false, s: "" };
  const sizeKey = (fen: Fenetre, d: number) => {
    const W = Math.round(fen.W), H = Math.round(fen.H), c = coarse();
    const m = sized;
    if (m.mode !== fen.mode || m.W !== W || m.H !== H || m.d !== d || m.c !== c) sized = { mode: fen.mode, W, H, d, c, s: `${fen.mode}|${W}x${H}@${d}|${c ? "c" : "f"}` };
    return sized.s;
  };
  const keyOf = (g: FenetreGroup, fen: Fenetre, d = dpr) => {
    const size = sizeKey(fen, d);
    const have = keys.get(g);
    if (have && have[0] === size) return have[1];
    const key = g.comp + "|" + size;
    keys.set(g, [size, key]);
    return key;
  };
  const waiting = (g: FenetreGroup, fen: Fenetre): RGB => {
    const k = g.comp + "|" + fen.mode;
    const known = grounds.get(k) ?? paperOf(g.comp, fen.mode);
    return [...(known ?? (MENU_COMPS[g.comp]?.red ? T!.maison : T!.porcelain))] as RGB;
  };

  const request = (g: FenetreGroup, fen: Fenetre, key: string, d = dpr) => {
    let p = reading.get(key);
    if (!p) {
      inflight++;
      const mode = fen.mode;
      p = read(g, fen.W, fen.H, d, coarse(), T!).catch(() => null).then(rel => {
        inflight--;
        settled++;
        reading.delete(key);
        if (rel) {
          const inUse = new Set<string>();
          views.forEach(v => inUse.add(v.key));
          keep(key, rel, inUse, budget());
          grounds.set(g.comp + "|" + mode, rel.ground.map(v => Math.round(v)) as RGB);
          saveGrounds();
        } else unreadable.add(key);
        return rel;
      });
      reading.set(key, p);
    }
    return p;
  };
  /** Give a view its relevé: at once when it has been read already, else when it is. */
  const attach = (v: View, g: FenetreGroup, fen: Fenetre, fresh: boolean) => {
    const key = v.key;
    if (unreadable.has(key)) { v.rel = null; return; }
    const have = releves.get(key);
    if (have) {
      releves.delete(key); releves.set(key, have); // last used last
      v.rel = have;
      if (fresh) { v.dots = 1; v.tone = [...have.ground] as RGB; }
      return;
    }
    v.rel = undefined;
    request(g, fen, key).then(rel => { if (v.key === key) v.rel = rel; });
  };
  const newView = (g: FenetreGroup, fen: Fenetre, kind: Kind, up: boolean) => {
    const v: View = { key: keyOf(g, fen), rel: undefined, kind, phase: 0, t: 0, up, dots: 0, tone: waiting(g, fen), ready: false, bare: false, lift: 0, waited: 0 };
    views.set(g.el, v);
    void g.ready.then(() => { v.ready = true; });
    attach(v, g, fen, true);
    return v;
  };
  const viewOf = (g: FenetreGroup, i: number, fen: Fenetre) => {
    const key = keyOf(g, fen);
    let v = views.get(g.el);
    if (!v) v = newView(g, fen, first && i === Math.round(fen.c) ? "open" : "floor", true);
    else if (v.key !== key) {
      v.key = key;
      v.dots = 0;
      attach(v, g, fen, false);
    }
    return v;
  };
  /** The views a floor shows (bottom → top): its view, or two while one wipes in over the other. */
  const shownOf = (fl: FenetreFloor) => {
    const vis: FenetreGroup[] = [];
    fl.groups.forEach(g => { if (g.el.style.visibility !== "hidden") vis.push(g); });
    vis.sort((a, b) => (parseInt(a.el.style.zIndex || "1", 10) || 1) - (parseInt(b.el.style.zIndex || "1", 10) || 1));
    const top = vis[vis.length - 1];
    if (!top) return vis;
    return top.wipe && vis.length > 1 ? [vis[vis.length - 2], top] : [top];
  };
  const progress = (v: View) => {
    if (v.phase === 0) return 0;
    if (v.phase === 2) return 1;
    const delay = v.kind === "sub" ? DELAY_SUB : 0;
    return ease(clamp01((v.t - delay) / DUR[v.kind]));
  };
  const step = (v: View, g: FenetreGroup, i: number, fen: Fenetre, dt: number, compact: boolean) => {
    if (v.phase === 2) return;
    if (v.rel) {
      v.dots = Math.min(1, v.dots + dt / FADE_DOTS);
      const f = 1 - Math.exp((-3 * dt) / TONE);
      for (let n = 0; n < 3; n++) v.tone[n] += (v.rel.ground[n] - v.tone[n]) * f;
    }
    // the view's moment is the motion's: the window shown (and held), the floor in the window, the wipe under way
    const moment = v.kind === "open" ? shownAt >= 0 && clock - shownAt >= (compact ? HOLD_OPEN_COMPACT : HOLD_OPEN)
      : v.kind === "sub" ? !g.wipe || g.wipe.v < 0.999 : true;
    // a relevé that cannot be read, or that has not come by then, is not waited for: the picture shows
    if (!v.bare && v.phase === 0 && !v.rel) {
      if (v.rel === null) v.bare = true;
      else if (v.ready && moment) { v.waited += dt; if (v.waited >= WAIT[v.kind]) v.bare = true; }
    }
    if (v.bare) {
      if (v.ready) { v.lift += dt / LIFT; if (v.lift >= 1) v.phase = 2; }
      return;
    }
    if (rush >= 0) return;
    // the development starts once the grains are all there, at the moment (a floor: when the camera arrives)
    if (v.phase === 0 && v.rel && v.dots > 0.99 && (v.kind === "floor" ? fen.target === i && Math.abs(fen.c - i) < NEAR : moment)) {
      v.phase = 1; v.t = 0;
      // a floor rising develops upward with it; a floor uncovered from above, downward
      if (v.kind === "floor") v.up = i > fen.c + 1e-3 ? true : i < fen.c - 1e-3 ? false : lastDir > 0;
    }
    if (v.phase === 1) {
      v.t += dt;
      if (v.t >= (v.kind === "sub" ? DELAY_SUB : 0) + DUR[v.kind]) v.phase = 2;
    }
  };
  /** The alpha profile along the development (device px): 1 ahead of the front, 0 at `d1` of the band behind it. */
  const profile = (c: CanvasRenderingContext2D, f: number, up: boolean, B: number, d0: number, d1: number, rgb: readonly number[], a: number) => {
    const gr = c.createLinearGradient(0, f, 0, up ? f + B : f - B);
    for (let s = 0; s <= 8; s++) { const t = s / 8; gr.addColorStop(t, css(rgb, (1 - smooth((t - d0) / (d1 - d0))) * a)); }
    return gr;
  };
  /** The floor below dims under the one rising (fenetre.ts' veil): what is painted of it, with it. */
  const veil = (fl: FenetreFloor, y0: number, y1: number) => {
    if (fl.dim <= 0.002 || !ctx) return;
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = css(T!.night, fl.dim);
    ctx.fillRect(0, y0, BW, y1 - y0);
    ctx.globalCompositeOperation = "source-over";
  };
  const paintView = (v: View, g: FenetreGroup, fl: FenetreFloor, lo: number, hi: number, alpha: number) => {
    if (!ctx || !sctx) return;
    if (v.bare) {
      // its own paper, until the photograph under it is decoded; then it lifts
      const a = (1 - smooth(v.lift)) * alpha;
      const y0 = Math.max(0, Math.floor(lo * dpr)), y1 = Math.min(BH, Math.ceil(hi * dpr));
      if (a < 0.004 || y1 - y0 < 1) return;
      ctx.fillStyle = css(v.tone, a);
      ctx.fillRect(0, y0, BW, y1 - y0);
      veil(fl, y0, y1);
      return;
    }
    const p = progress(v);
    if (p >= 1) return;
    const B = BAND * H * dpr;
    const up = v.up;
    // the front, in device px: it starts at the edge the view comes from and leaves by the other one
    const f = up ? BH - p * (BH + B) : p * (BH + B);
    const y0 = Math.max(Math.floor(lo * dpr), up ? 0 : Math.floor(f - B));
    const y1 = Math.min(Math.ceil(hi * dpr), up ? Math.ceil(f + B) : BH);
    if (y1 - y0 < 1) return;
    // the paper lets the photograph through first…
    ctx.fillStyle = profile(ctx, f, up, B, 0, 0.7, v.tone, alpha);
    ctx.fillRect(0, y0, BW, y1 - y0);
    // …the grains go after it, each plane on its own offset
    const rel = v.rel;
    if (rel && v.dots > 0.01) {
      sctx.save();
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.globalCompositeOperation = "source-over";
      sctx.clearRect(0, y0, BW, y1 - y0);
      sctx.beginPath(); sctx.rect(0, y0, BW, y1 - y0); sctx.clip();
      sctx.imageSmoothingEnabled = false;
      sctx.globalAlpha = v.dots;
      const s = g.wipe ? g.wipe.s : 1;
      for (let n = 0; n < g.layers.length; n++) {
        const { dots, ox, oy, mask } = rel.layers[n] ?? { dots: null, ox: 0, oy: 0, mask: null };
        const l = g.layers[n];
        // where the relevé's rest origin lands this frame (device px): the plane's offset, the floor's rise, and,
        // while a sub view wipes in, its planes settling from 1.06 about their own centres (as the CSS does)
        let x0 = (l.dx - rel.mx) * dpr, y0 = (l.dy - rel.my + fl.ty) * dpr;
        if (Math.abs(s - 1) < 1e-3) { x0 = Math.round(x0); y0 = Math.round(y0); }
        else {
          const cx = l.x + l.w / 2, cy = l.y + l.h / 2;
          x0 = (cx + l.dx + (-rel.mx - cx) * s) * dpr; y0 = (cy + l.dy + fl.ty + (-rel.my - cy) * s) * dpr;
        }
        if (mask) {
          sctx.globalAlpha = 1;
          sctx.globalCompositeOperation = "destination-out";
          sctx.drawImage(mask, x0, y0, mask.width * rel.pitch * dpr * s, mask.height * rel.pitch * dpr * s);
          sctx.globalCompositeOperation = "source-over";
          sctx.globalAlpha = v.dots;
        }
        if (dots) {
          if (Math.abs(s - 1) < 1e-3) sctx.drawImage(dots, x0 + ox, y0 + oy);
          else sctx.drawImage(dots, x0 + ox * s, y0 + oy * s, dots.width * s, dots.height * s);
        }
      }
      sctx.globalAlpha = 1;
      sctx.globalCompositeOperation = "destination-in";
      sctx.fillStyle = profile(sctx, f, up, B, 0.25, 1, [0, 0, 0], alpha);
      sctx.fillRect(0, y0, BW, y1 - y0);
      sctx.restore();
      ctx.drawImage(scratch, 0, y0, BW, y1 - y0, 0, y0, BW, y1 - y0);
    }
    veil(fl, y0, y1);
  };
  const clear = () => {
    if (!painted || !ctx || !canvas) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    painted = false;
  };
  const resize = (w: number, h: number) => {
    const d = Math.min(3, window.devicePixelRatio || 1);
    if (w !== W || h !== H || d !== dpr) {
      W = w; H = h; dpr = d;
      BW = Math.max(1, Math.round(W * dpr)); BH = Math.max(1, Math.round(H * dpr));
    }
    // a canvas keeps its store from one opening to the next: it is only reallocated when the window's size changes
    if (canvas && (canvas.width !== BW || canvas.height !== BH)) { canvas.width = BW; canvas.height = BH; painted = false; }
    if (scratch.width !== BW || scratch.height !== BH) { scratch.width = BW; scratch.height = BH; }
  };
  /** Read ahead, one view at a time, while the budget allows: the floors from the camera outwards, then the other
   *  views of the floor it is on (fenetre.ts builds them, hidden, for a pointer that hovers), once their pictures are in. */
  /** Returns false when there is nothing left to read ahead (or no room for it); true while a view waits for its
   *  pictures, or one has just been asked for. */
  const prefetch = (fen: Fenetre) => {
    if (held > budget() * 0.8) return false;
    const floors = fen.floorStates;
    let pending = false;
    const needs = (g: FenetreGroup | undefined): g is FenetreGroup => {
      if (!g) return false;
      const key = keyOf(g, fen);
      if (releves.has(key) || reading.has(key) || unreadable.has(key)) return false;
      const ready = g.layers.every(l => { const img = l.role === "laque" ? null : imageOf(l); return l.role === "laque" || (!!img && img.complete && img.naturalWidth > 0); });
      if (!ready) pending = true;
      return ready;
    };
    const t = fen.target >= 0 ? fen.target : Math.round(fen.c);
    for (let d = 0; d < floors.length; d++) {
      for (const i of d ? [t + d, t - d] : [t]) {
        const fl = floors[i];
        const g = fl?.groups.get(fl.shown);
        if (needs(g)) { void request(g, fen, keyOf(g, fen)); return true; }
      }
    }
    for (const g of floors[t]?.groups.values() ?? []) if (needs(g)) { void request(g, fen, keyOf(g, fen)); return true; }
    return pending;
  };

  const frame = (fen: Fenetre, dt: number) => {
    if (!on || !ctx || !canvas || !win || !sctx) return;
    clock += dt;
    if (rush >= 0) rush += dt;
    // at rest the last frame found nothing to do: nothing has been rendered since, no survey has come back
    if (resting && restR === fen.renders && restS === settled && restI === inflight) return;
    resting = false;
    resize(fen.W, fen.H);
    if (W < 4 || H < 4) return;
    const c = fen.c;
    if (!Number.isNaN(lastC) && Math.abs(c - lastC) > 1e-4) lastDir = c > lastC ? 1 : -1;
    lastC = c;
    // the desktop window waits (opacity 0) for the sheet; its opening frame is not yet the timeline's
    if (dt > 0 && shownAt < 0 && parseFloat(win.style.opacity || "1") > 0.5) shownAt = clock;
    const floors = fen.floorStates;
    const compact = fen.mode === "wide";
    let work = false;
    for (let i = 0; i < floors.length; i++) {
      if (!floors[i].vis) continue;
      for (const g of shownOf(floors[i])) {
        const v = viewOf(g, i, fen);
        step(v, g, i, fen, dt, compact);
        if (v.phase < 2) work = true;
      }
    }
    first = false;
    const ahead = inflight ? false : prefetch(fen);
    if (rush >= RUSH) { views.forEach(v => { v.phase = 2; }); work = false; }
    if (!work) {
      clear();
      // nothing to develop and nothing more to read ahead: rest until the window moves or a survey comes back
      if (!ahead && (rush < 0 || rush >= RUSH)) rest(fen);
      return;
    }

    const alpha = rush >= 0 ? 1 - smooth(rush / RUSH) : 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, BW, BH);
    painted = true;
    let above: FenetreFloor | null = null;
    for (let i = floors.length - 1; i >= 0; i--) {
      const fl = floors[i];
      if (!fl.vis) continue;
      // what this floor shows: its own shape, less the floor rising over it
      const shape = new Path2D();
      shape.roundRect(0, fl.ty * dpr, BW, BH - fl.ty * dpr + 2, [fl.r * dpr, fl.r * dpr, 0, 0]);
      if (above) shape.roundRect(0, above.ty * dpr, BW, BH - above.ty * dpr + 2, [above.r * dpr, above.r * dpr, 0, 0]);
      const limit = above ? Math.min(H, above.ty + above.r) : H;
      const shown = shownOf(fl);
      const top = shown[shown.length - 1];
      for (const g of shown) {
        const v = views.get(g.el);
        if (!v || v.phase === 2) continue;
        // the view's band: the whole floor, or its share of the wipe (the new view on the side it comes from)
        let lo = fl.ty, hi = fl.ty + H;
        const w = top.wipe;
        if (w) {
          const edge = fl.ty + (w.fromBelow ? w.v : 1 - w.v) * H;
          if ((g === top) === w.fromBelow) lo = edge; else hi = edge;
        }
        hi = Math.min(hi, limit);
        if (hi - lo < 0.5) continue;
        ctx.save();
        ctx.clip(shape, "evenodd");
        paintView(v, g, fl, lo, hi, alpha);
        ctx.restore();
      }
      above = fl;
      if (fl.ty <= 0.01) break; // a landed floor hides everything under it
    }
  };

  const o: FenetreOverlay & { route(): void; dispose(): void } = {
    active,
    begin(fen, w) {
      win = w;
      canvas = w.querySelector<HTMLCanvasElement>("canvas.mm-win__points");
      if (!canvas) {
        canvas = document.createElement("canvas");
        canvas.className = "mm-win__points";
        canvas.setAttribute("aria-hidden", "true");
        w.appendChild(canvas);
      }
      ctx = canvas.getContext("2d");
      if (!ctx || !active()) { on = false; return; }
      T = T ?? readTokens();
      try { ease = gsap.parseEase("mm-glide") ?? smooth; } catch { ease = smooth; }
      loadGrounds();
      views = new Map();
      on = true; first = true; painted = true;
      clock = 0; shownAt = -1; rush = -1; resting = false;
      lastC = fen.c; lastDir = 1;
      // the first frame now, before the window is ever painted without it
      frame(fen, 0);
    },
    frame,
    sub(fen, g, fromBelow) {
      if (!on) return;
      const have = views.get(g.el);
      if (have && have.phase === 2) return; // a view already developed stays matter: the wipe alone
      resting = false;
      newView(g, fen, "sub", fromBelow);
    },
    end() {
      on = false;
      views = new Map();
      resting = false;
      clear();
    },
    route() { if (on && rush < 0) { rush = 0; resting = false; } },
    warm(fen, g) {
      // the menu is closed: the view it will open on is read now, in the worker, at the screen's own density, so the
      // first opening of the session shows its relevé at once, as a reopening does
      if (on || !active()) return;
      T = T ?? readTokens();
      loadGrounds();
      const d = Math.min(3, window.devicePixelRatio || 1);
      const key = keyOf(g, fen, d);
      if (releves.has(key) || reading.has(key) || unreadable.has(key)) return;
      void request(g, fen, key, d);
    },
    dispose() { o.end(); canvas?.remove(); canvas = null; ctx = null; },
  };
  return o;
}

export default function FenetrePoints() {
  useEffect(() => {
    const o = makeOverlay();
    const detach = attachOverlay(o);
    const reduce = window.matchMedia(MQ.reduce);
    const onRoute = () => o.route();
    const onMotion = () => { if (reduce.matches) o.end(); };
    window.addEventListener("mm:route-start", onRoute);
    reduce.addEventListener("change", onMotion);
    return () => {
      detach();
      window.removeEventListener("mm:route-start", onRoute);
      reduce.removeEventListener("change", onMotion);
      o.dispose();
    };
  }, []);

  return null;
}
