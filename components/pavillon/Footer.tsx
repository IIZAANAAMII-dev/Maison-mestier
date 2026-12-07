"use client";

/* ════════════════════════════════════════════════════════════════════
   The colophon (direction §4.7, §9.2.2, §9.10 #7 and #21). Owner: correspondance.
   « La signature »: the bookend of the intro. The pen line of the first screen becomes a blind emboss in the
   porcelain: the whole M, cropped only by the bottom edge of the screen (12 %), on P−2.
   Desktop: sticky under the page (z 0, 100 svh); the last sheet lifts off it (« lever »), the M rises from +8 % to
   its place, and the lift itself signs the M in the three gestures of the house (§9.14, placement C1, audit #8):
   points (a wave passes in the points, the survey of the letter appears on its crest) → trait (the pen writes M_TRAIT in its
   order, the points condensing into the line as it passes) → matière (the relief is pressed in behind the pen,
   the line becoming the emboss). The lift sets how far the hand may go; the hand writes at its own pace, so the
   strip always holds a signature being written and completes a moment after the visitor stops (mirrored on the
   way back, 1.45 × faster). At rest after the lift: the static emboss. Reduced motion, no JS: pressed and still.
   The key light is fixed, upper left: never a lamp that follows the hand.
   Sizes are CSS only (no layout write after hydration: CLS). Asleep (not painted) until the page’s bottom edge
   nears the viewport, so the backstage around anything that recedes stays night.
   Phones and short screens: plain flow (a sticky footer taller than the screen would hide its own top).
   It also reads the page it closes: on the 404 it fills the address asked for and one good suggestion, and
   builds the stand as the visitor leaves (§9.3 P1).
   ════════════════════════════════════════════════════════════════════ */

import { useEffect, useId, useRef, type FocusEvent } from "react";
import { usePathname } from "next/navigation";
import { basePath, path } from "../../lib/maison";
import { studioEmail } from "../../lib/pavillon";
import { EASE, MQ, gsap, isRouteRunning, whenRouteSettled, navigate, onScroll, prefersReducedMotion, reposLevel, respiration, scrollToTarget, useMotion } from "../../lib/motion";
import { offres } from "../../lib/offres";
import { fold, menuRooms, searchIndex } from "../../lib/motion/destinations";
// the logo's brush M (graphics/paths.ts LOGO_*), under the names this file has always used
import {
  Icon, LOGO_M_BOX as M_BOX, LOGO_M_PATH as M_PATH, LOGO_M_TRAIT as M_TRAIT, LOGO_M_TRAIT_WIDTH as M_TRAIT_WIDTH,
  LOGO_M_VIEWBOX as M_VIEWBOX,
} from "../graphics";
import { CopyButton } from "../global/ui";
import "./correspondance.css";

// The footer of the Trello (card « Pages sources · Plan du site · Navigation »): the four ateliers and the brand, the
// two univers, the method, La Maison, the contact, the legal pages (no CGV online: they stay in the quotes).
const ATELIERS = [...offres.map(({ slug, label }) => ({ href: `/ateliers/${slug}/`, label })), { href: "/marque/", label: "Votre marque" }];
const VISITER = [
  { href: "/industrie-sante-hardware-software/", label: "Industrie, santé, hardware et software" },
  { href: "/luxe-mode-art-de-vivre/", label: "Luxe, mode et art de vivre" },
  { href: "/comment-nous-travaillons/", label: "Comment nous travaillons" },
  { href: "/la-maison/", label: "La Maison" },
  { href: "/projet/", label: "Votre projet" },
];
const CAHIER = [
  { href: "/mentions-legales/", label: "Mentions légales" },
  { href: "/confidentialite/", label: "Confidentialité" },
];
/** The colophon is one sticky screen only where it fits (the same rule as globals.css « lever »). */
const STICKY = "(min-width: 768px) and (min-height: 600px)";
/** The relief is pressed by a pen as wide as the intro’s, plus air: no unpressed sliver at the widest stroke. */
const PEN = Math.round(M_TRAIT_WIDTH * 1.45);
const NNBSP = " ";

/* ════════════════════════════════════════════════════════════════════
   « L’empreinte »: the blind emboss, drawn from M_PATH. One static filter on two softened height maps (σ 2.2
   and σ 9 user units): the slope that faces the key light (upper left) is lifted towards white, the far slope
   falls towards ink; the face is exactly the ground. Resolution-independent (offsets, blurs, arithmetic only).
   Over it, a porcelain cover holds the relief at 30 % until the pen presses it in (its mask is the only thing
   that repaints, on its own layer).
   ════════════════════════════════════════════════════════════════════ */
function Relief({ id, k }: { id: string; k: number }) {
  // k scales the bevel for the size the M is drawn at (phones: ≈ 350 px wide, so the same relief in CSS pixels
  // needs longer offsets in the letter’s own units).
  const pad = 120 * k;
  const region = { x: M_BOX.x - pad, y: M_BOX.y - pad, width: M_BOX.w + 2 * pad, height: M_BOX.h + 2 * pad };
  const n = (v: number) => +(v * k).toFixed(2);
  return <filter id={id} filterUnits="userSpaceOnUse" {...region} colorInterpolationFilters="sRGB">
    {/* the crisp bevel */}
    <feGaussianBlur in="SourceAlpha" stdDeviation={n(2.2)} result="h1"/>
    <feOffset in="h1" dx={n(2.4)} dy={n(2.4)} result="h1o"/>
    {/* the soft pillow of pressed paper */}
    <feGaussianBlur in="SourceAlpha" stdDeviation={n(9)} result="h2"/>
    <feOffset in="h2" dx={n(6.5)} dy={n(6.5)} result="h2o"/>
    {/* lit: the surface falls towards the light (h − h shifted from the light) */}
    <feComposite in="h1" in2="h1o" operator="arithmetic" k2="1.25" k3="-1.25" result="l1"/>
    <feComposite in="h2" in2="h2o" operator="arithmetic" k2="1.1" k3="-1.1" result="l2"/>
    <feComposite in="l1" in2="l2" operator="arithmetic" k2=".62" k3=".7" result="lit"/>
    {/* shade: the slope that turns away from it */}
    <feComposite in="h1o" in2="h1" operator="arithmetic" k2="1.25" k3="-1.25" result="s1"/>
    <feComposite in="h2o" in2="h2" operator="arithmetic" k2="1.1" k3="-1.1" result="s2"/>
    <feComposite in="s1" in2="s2" operator="arithmetic" k2=".55" k3=".8" result="shade"/>
    <feFlood floodColor="#fff" floodOpacity=".92" result="white"/>
    <feComposite in="white" in2="lit" operator="in" result="hi"/>
    <feFlood floodColor="rgb(21 24 31)" floodOpacity=".15" result="ink"/>
    <feComposite in="ink" in2="shade" operator="in" result="lo"/>
    <feMerge><feMergeNode in="lo"/><feMergeNode in="hi"/></feMerge>
  </filter>;
}

function Empreinte() {
  const uid = "e" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const pad = 200;
  const region = { x: M_BOX.x - pad, y: M_BOX.y - pad, width: M_BOX.w + 2 * pad, height: M_BOX.h + 2 * pad };
  return <>
    <svg className="colophon-relief" viewBox={M_VIEWBOX} focusable="false" aria-hidden="true">
      <Relief id={uid + "f"} k={1}/>
      <Relief id={uid + "g"} k={1.7}/>
      <path className="colophon-relief__wide" d={M_PATH} filter={`url(#${uid}f)`}/>
      <path className="colophon-relief__narrow" d={M_PATH} filter={`url(#${uid}g)`}/>
    </svg>
    <svg className="colophon-cover" viewBox={M_VIEWBOX} focusable="false" aria-hidden="true">
      {/* the pen’s path, measured by the signature (points and pen front) */}
      <defs><path className="colophon-trace" d={M_TRAIT}/></defs>
      <mask id={uid + "k"} maskUnits="userSpaceOnUse" {...region}>
        <rect {...region} fill="#fff"/>
        <path className="colophon-pen" d={M_TRAIT} pathLength={1} fill="none" stroke="#000" strokeWidth={PEN}
          strokeLinecap="round" strokeLinejoin="round"/>
      </mask>
      <path className="colophon-cover__shape" d={M_PATH} mask={`url(#${uid}k)`} fill="currentColor" stroke="currentColor"
        strokeWidth={96} strokeLinejoin="round"/>
    </svg>
    {/* points and the pen line (§9.14), painted by the signature; empty without JS and in reduced motion */}
    <canvas className="colophon-signe" aria-hidden="true"/>
  </>;
}

/* ════════════════════════════════════════════════════════════════════
   « La signature »: points → trait → matière (§9.14), one progress s (0 → 1) along the pen’s path.
     points   s .00 → .34  a wave passes left to right, in the points themselves (« l’onde », §9.17: never a
                            line): the survey of the letter appears on its crest, each point swelling and
                            warming as it lifts a few pixels into place, then settling into ink;
     trait    s .26 → .72  the pen writes M_TRAIT in its order (1.3 px ink, a nib at its front); the points it
                            passes condense into the line and go;
     matière  s .56 → 1    the relief is pressed in behind the pen (the cover’s mask), consuming the line.
   Canvas 2D (one layer, redrawn only while s moves), no filter animated, DPR ≤ 2.
   ════════════════════════════════════════════════════════════════════ */
const TAU = Math.PI * 2;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const span = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
const easeOut = (v: number) => 1 - (1 - v) * (1 - v) * (1 - v);
const smooth = (v: number) => v * v * (3 - 2 * v);
/** A small seeded generator: the same survey on every visit. */
function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/* « L’onde » (§9.17): the scan is never a line or a bar. It is a wavefront in the points themselves: as it passes
   a point, the point swells (× 1.3), strengthens (× 1.6) and warms towards Maison red, then settles into ink.
   ONDE is the wave’s length in the survey’s own unit (the width of the drawing = 1). */
const ONDE = 0.12;
const MAISON = [142, 42, 35];
/** The crest of the wave on a point `d` behind the front: 0 → 1 → 0 over ONDE, a narrow peak (sin²), so only
 *  a thin front is at its warmest at any moment: felt, not a red band. */
const crete = (d: number) => (d > 0 && d < ONDE ? Math.sin((Math.PI * d) / ONDE) ** 2 : 0);
/** The three inks of the crest (rising, high, highest): the house ink warmed towards Maison red. */
function encresOnde(ink: string, alpha: number) {
  const c = ink.split(",").map(Number);
  return [0.2, 0.38, 0.56].map((m, i) =>
    `rgba(${c.map((v, k) => Math.round(v + (MAISON[k] - v) * m)).join(", ")}, ${Math.min(1, alpha * (1.2 + 0.2 * i)).toFixed(3)})`);
}
/** The ink of the house drawings (dessins.css: --encre, else #1A1714), as « r, g, b ». */
function inkOf(el: Element) {
  const m = getComputedStyle(el).color.match(/[\d.]+/g);
  return m && m.length >= 3 ? `${m[0]}, ${m[1]}, ${m[2]}` : "26, 23, 20";
}

type Grain = { x: number; y: number; u: number; t: number; cx: number; cy: number; dx: number; dy: number };
type Releve = { L: number; sx: Float32Array; sy: Float32Array; grains: Grain[]; pas: number };

/**
 * The pen's path sampled at K points equally spaced along its length, in plain JS. (6 Dec. 2026, night: 480 calls to
 * getPointAtLength cost 52–55 ms on a desktop, more on a phone, in one task; this costs well under a millisecond.)
 * The path is absolute M then C commands only (LOGO_M_TRAIT): each cubic is flattened into 16 chords, then the
 * polyline is walked by arc length. Against getPointAtLength the points differ by a fraction of a unit (in 6 670).
 */
function plumeDe(d: string, K: number) {
  const n = (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  const S = 16, xs: number[] = [n[0]], ys: number[] = [n[1]];
  for (let i = 2; i + 5 < n.length; i += 6) {
    const x0 = xs[xs.length - 1], y0 = ys[ys.length - 1];
    const [x1, y1, x2, y2, x3, y3] = n.slice(i, i + 6);
    for (let k = 1; k <= S; k++) {
      const t = k / S, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t;
      xs.push(a * x0 + b * x1 + c * x2 + e * x3);
      ys.push(a * y0 + b * y1 + c * y2 + e * y3);
    }
  }
  const m = xs.length, cum = new Float64Array(m);
  for (let j = 1; j < m; j++) cum[j] = cum[j - 1] + Math.hypot(xs[j] - xs[j - 1], ys[j] - ys[j - 1]);
  const total = cum[m - 1], sx = new Float32Array(K), sy = new Float32Array(K);
  for (let k = 0, j = 1; k < K; k++) {
    const at = (total * k) / (K - 1);
    while (j < m - 1 && cum[j] < at) j++;
    const f = Math.min(1, Math.max(0, (at - cum[j - 1]) / (cum[j] - cum[j - 1] || 1)));
    sx[k] = xs[j - 1] + (xs[j] - xs[j - 1]) * f;
    sy[k] = ys[j - 1] + (ys[j] - ys[j - 1]) * f;
  }
  return { sx, sy };
}

/** Surveys already taken this visit, by spacing: a route change or a resize back never measures twice. */
const RELEVES = new Map<number, Releve>();
let PLUME: { L: number; sx: Float32Array; sy: Float32Array } | null = null;

/** The survey of the M: points in its ink (blue noise, `pas` units apart), each with its place on the pen’s path. */
function releverM(trace: SVGPathElement, pas: number): Releve | null {
  const key = Math.round(pas);
  const known = RELEVES.get(key);
  if (known) return known;
  if (!PLUME) {
    const L = trace.getTotalLength();
    if (!L) return null;
    // the length from the browser (one walk of the path, ≈ .2 ms: the canvas's dash measures the same path), the
    // points from plumeDe
    PLUME = { L, ...plumeDe(M_TRAIT, 480) };
  }
  const { L, sx, sy } = PLUME, K = sx.length;
  pas = key;
  const B = M_BOX, s = 0.25, mw = Math.ceil(B.w * s), mh = Math.ceil(B.h * s);
  const c = document.createElement("canvas");
  c.width = mw; c.height = mh;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return null;
  g.setTransform(s, 0, 0, s, -B.x * s, -B.y * s);
  g.fill(new Path2D(M_PATH));
  const ink = g.getImageData(0, 0, mw, mh).data;
  // a point stands well inside the ink (its whole neighbourhood is ink): no point on the paper beside the letter
  const inside = (x: number, y: number) => {
    const i = Math.floor((x - B.x) * s), j = Math.floor((y - B.y) * s);
    if (i < 1 || j < 1 || i >= mw - 1 || j >= mh - 1) return false;
    return ink[(j * mw + i) * 4 + 3] > 200 && ink[(j * mw + i + 1) * 4 + 3] > 120 && ink[((j + 1) * mw + i) * 4 + 3] > 120;
  };
  const rand = prng(1938);
  const cell = pas / Math.SQRT2, gw = Math.ceil(B.w / cell), gh = Math.ceil(B.h / cell);
  const grid = new Int32Array(gw * gh).fill(-1);
  const grains: Grain[] = [];
  const tries = Math.round(((B.w * B.h) / (pas * pas)) * 9);
  for (let n = 0; n < tries; n++) {
    const x = B.x + rand() * B.w, y = B.y + rand() * B.h;
    if (!inside(x, y)) continue;
    const gi = Math.floor((x - B.x) / cell), gj = Math.floor((y - B.y) / cell);
    let free = true;
    for (let j = Math.max(0, gj - 2); free && j <= Math.min(gh - 1, gj + 2); j++) {
      for (let i = Math.max(0, gi - 2); i <= Math.min(gw - 1, gi + 2); i++) {
        const o = grid[j * gw + i];
        if (o >= 0) { const q = grains[o]; if ((q.x - x) ** 2 + (q.y - y) ** 2 < pas * pas) { free = false; break; } }
      }
    }
    if (!free) continue;
    let best = 0, bd = Infinity;
    for (let k = 0; k < K; k++) { const d = (sx[k] - x) ** 2 + (sy[k] - y) ** 2; if (d < bd) { bd = d; best = k; } }
    const a = rand() * TAU, m = 3 + rand() * 6; // the lift: 3–9 px, in CSS pixels
    grid[gj * gw + gi] = grains.length;
    grains.push({ x, y, u: (x - B.x) / B.w, t: best / (K - 1), cx: sx[best], cy: sy[best], dx: Math.cos(a) * m, dy: Math.sin(a) * m });
  }
  const r = { L, sx, sy, grains, pas };
  RELEVES.set(key, r);
  return r;
}

/** Paints the signature at progress s into the canvas (its pixel size already set; DPR ≤ 1.5: hairlines and
 *  2 px grains stay crisp, the raster per frame stays small while the page lifts). */
function peindreSigne(ctx: CanvasRenderingContext2D, cw: number, ch: number, dpr: number, r: Releve, trace: Path2D, ink: string, s: number) {
  const B = M_BOX, k = cw / B.w;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cw, ch);
  if (s <= 0) return;
  const sweep = -0.06 + 1.14 * span(s, 0, 0.34);
  const q = span(s, 0.26, 0.72), p = span(s, 0.56, 1);
  // points: four alpha steps, one path each; 2 px grains (squares at this size read as dots, and cost the raster
  // a tenth of an arc each)
  const buckets = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
  const onde = [new Path2D(), new Path2D(), new Path2D()];
  const rad = 1 * dpr;
  // the wave’s front runs on past the letter, so its crest leaves the last points before the pen starts
  const front = -0.06 + 1.14 * (s / 0.34);
  for (const g of r.grains) {
    const a = clamp01((sweep - g.u) / 0.07);
    if (a <= 0) continue;
    // the pen absorbs a point just behind its front (the last ones as it lifts off at the tail)
    const c = q > 0 ? clamp01((q * 1.06 - g.t) / 0.05) : 0;
    const ea = easeOut(a), al = ea * (1 - c);
    if (al < 0.04) continue;
    let x = (g.x - B.x) * k + g.dx * dpr * (1 - ea), y = (g.y - B.y) * k + g.dy * dpr * (1 - ea);
    if (c > 0) { const m = c * c * 0.9; x += ((g.cx - B.x) * k - x) * m; y += ((g.cy - B.y) * k - y) * m; }
    // « l’onde »: on the crest the point swells and warms, then settles into ink
    const w = crete(front - g.u) * (1 - c);
    if (w > 0.14) {
      const rw = rad * (1 + 0.3 * w);
      onde[Math.min(2, Math.floor(w * 3))].rect(x - rw, y - rw, rw * 2, rw * 2);
      continue;
    }
    const b = buckets[Math.min(3, Math.floor(al * 4))];
    b.rect(x - rad, y - rad, rad * 2, rad * 2);
  }
  buckets.forEach((b, i) => { ctx.fillStyle = `rgba(${ink}, ${(0.68 * (i + 1)) / 4})`; ctx.fill(b); });
  encresOnde(ink, 0.68).forEach((style, i) => { ctx.fillStyle = style; ctx.fill(onde[i]); });
  // the pen line, from the press front to the pen front, and the nib
  if (q > p + 1e-4) {
    ctx.setTransform(k, 0, 0, k, -B.x * k, -B.y * k);
    ctx.lineWidth = (1.3 * dpr) / k;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.strokeStyle = `rgba(${ink}, .8)`;
    ctx.setLineDash([(q - p) * r.L, r.L * 2]);
    ctx.lineDashOffset = -p * r.L;
    ctx.stroke(trace);
    ctx.setLineDash([]);
    if (q < 1) {
      const i = Math.round(q * (r.sx.length - 1));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = `rgba(${ink}, .85)`;
      ctx.beginPath();
      ctx.arc((r.sx[i] - B.x) * k, (r.sy[i] - B.y) * k, 2 * dpr, 0, TAU);
      ctx.fill();
    }
  }
}

type Signature = { vers: (target: number, snap: boolean) => void; destroy: () => void };

/** Arms the signature on the colophon; null where it cannot run (then the relief simply stands). */
function armerSignature(root: HTMLElement): Signature | null {
  const canvas = root.querySelector<HTMLCanvasElement>(".colophon-signe");
  const traceEl = root.querySelector<SVGPathElement>(".colophon-trace");
  const pen = root.querySelector<SVGPathElement>(".colophon-pen");
  const ctx = canvas?.getContext("2d");
  if (!canvas || !traceEl || !pen || !ctx || typeof Path2D === "undefined") return null;
  const trace = new Path2D(M_TRAIT);
  const ink = inkOf(canvas);
  let releve: Releve | null = null, cssW = 0, cw = 0, ch = 0, dpr = 1;
  let s = 0, target = 0, raf = 0, last = 0, pressed = -1;
  /** The canvas at the M’s size (DPR ≤ 2). */
  const fit = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return false;
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (W !== cw || H !== ch) { canvas.width = cw = W; canvas.height = ch = H; }
    return true;
  };
  /** The survey keeps ≈ 9 px between points on screen (7 on phones); taken again when the size changes a lot. */
  const ensure = () => {
    const w = canvas.clientWidth;
    if (!w) return false;
    if (!releve || Math.abs(w - cssW) > cssW * 0.25) {
      releve = releverM(traceEl, (w < 560 ? 7 : 9) * (M_BOX.w / w)) ?? releve;
      cssW = w;
    }
    return Boolean(releve);
  };
  const paint = () => {
    if (!cw && !fit()) return;
    if (!ensure() || !releve) return;
    peindreSigne(ctx, cw, ch, dpr, releve, trace, ink, s);
    const p = Math.round(span(s, 0.56, 1) * 1000) / 1000;
    if (p !== pressed) { pressed = p; pen.style.strokeDashoffset = String(1 - p); }
  };
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const d = target - s;
    // the hand writes the whole letter in ≈ 2.1 s, un-writes 1.45 × faster, and eases into where the lift stops
    const vmax = d > 0 ? 1 / 2.1 : 1.45 / 2.1;
    s += Math.max(-vmax, Math.min(vmax, d / 0.2)) * dt;
    if (Math.abs(target - s) < 0.002) s = target;
    paint();
    raf = s === target ? 0 : requestAnimationFrame(tick);
  };
  const ro = new ResizeObserver(() => { if (fit() && releve) paint(); });
  ro.observe(canvas);
  // the survey is taken, and the canvas’s backing store allocated, while the browser is idle, long before the
  // page lifts (never during the lift’s frames)
  const prime = () => { if (ensure() && fit()) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, 1, 1); } };
  // (6 Dec, late evening) and never under a page transition's sheet: this 60–75 ms task fell in the sheet's lift on
  // every page (long-animation-frame entries); it waits for the sheet to be lifted (3 s at most).
  let idle = 0, gone = false;
  const schedule = () => {
    if (gone) return;
    idle = typeof window.requestIdleCallback === "function"
      ? window.requestIdleCallback(prime, { timeout: 2500 })
      : window.setTimeout(prime, 1200);
  };
  if (isRouteRunning()) Promise.race([whenRouteSettled(), new Promise(r => window.setTimeout(r, 3000))]).then(schedule);
  else schedule();
  root.setAttribute("data-signe", "");
  return {
    vers(t, snap) {
      target = t;
      if (snap) {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        if (s !== t) { s = t; paint(); }
        return;
      }
      if (!raf && s !== t) { last = performance.now(); raf = requestAnimationFrame(tick); }
    },
    destroy() {
      if (raf) cancelAnimationFrame(raf);
      gone = true;
      if (idle) { if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle); else window.clearTimeout(idle); }
      ro.disconnect();
      root.removeAttribute("data-signe");
      pen.style.removeProperty("stroke-dashoffset");
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}

/* ════════════════════════════════════════════════════════════════════
   The 404 (app/not-found.tsx renders the still; the colophon adds what needs the browser)
   ════════════════════════════════════════════════════════════════════ */
const words = (s: string) => fold(decodeURIComponent(s)).split(/[^a-z0-9]+/).filter(w => w.length >= 3);
function distance(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]++;
    for (let j = 1; j <= b.length; j++) {
      const t = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return row[b.length];
}
/** The one route worth suggesting, or null (token match plus edit distance on the house index). */
function suggest(asked: string): { href: string; label: string } | null {
  const want = words(asked);
  if (!want.length) return null;
  const items = searchIndex(menuRooms({ ateliers: true, maison: true, projet: true }, false))
    .filter(i => i.href && !i.href.includes("#") && i.href !== "/");
  let best: { href: string; label: string; score: number } | null = null;
  for (const item of items) {
    const have = new Set([...words(item.href!), ...item.words.split(/\s+/).filter(w => w.length >= 3)]);
    let sum = 0;
    for (const w of want) {
      let s = 0;
      for (const h of have) {
        if (h === w) { s = 1; break; }
        if (w.length >= 4 && h.length >= 4 && (h.startsWith(w) || w.startsWith(h))) s = Math.max(s, .85);
        else if (w.length >= 5 && distance(w, h) <= (w.length >= 8 ? 2 : 1)) s = Math.max(s, .7);
      }
      sum += s;
    }
    // a deeper page (an atelier, a study) wins a tie over its hub
    const score = sum / want.length + (item.href!.split("/").length > 3 ? .01 : 0);
    if (!best || score > best.score) best = { href: item.href!, label: item.label, score };
  }
  return best && best.score >= .6 ? best : null;
}
/* ════════════════════════════════════════════════════════════════════
   « Rien n’est monté »: the 404’s stand as points that cannot settle into form (§9.14, the grammar: points =
   Écouter, trait = Donner forme, matière = Faire vivre). The survey is taken from the `trait` plate itself
   (its line pixels, blue noise), so it always lies on the drawing of the same camera; the plate stays as the
   faint form the points look for. On arrival a wave passes in the points themselves (« l’onde », §9.17: no scan
   line; they swell and warm on its crest, then settle into ink) and they gather almost into the stand
   (≈ 1.9 s), then loosen again (≈ 1 s): nothing is built at this address. Then still. On the way
   home (hover or focus of « Revenir à l’accueil » or « Voir les ateliers ») they settle exactly onto the lines
   and the plate returns whole (.9 s mm-out; back .64 s); leaving, the jour stand is built over it (usePerdu).
   Reduced motion: the loose survey, still, over the faint form. No JS: the drawing, whole.
   ════════════════════════════════════════════════════════════════════ */
type Point = { x: number; y: number; ox: number; oy: number; u: number; a: number };
const GHOST = 0.16;
const ARRIVE = 3.0;
/** Spread of the survey around the lines at time t of the arrival (× the loose offsets): far → almost → loose. */
function spread(t: number) {
  if (t <= 0) return 2.8;
  if (t < 1.95) return 2.8 + (0.3 - 2.8) * easeOut(t / 1.95);
  if (t < ARRIVE) return 0.3 + 0.7 * smooth((t - 1.95) / (ARRIVE - 1.95));
  return 1;
}
const scanFront = (t: number) => -0.06 + 1.12 * smooth(clamp01(t / 1.3));

export function PerduPoints() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const box = canvas?.parentElement;
    const page = canvas?.closest<HTMLElement>("main.perdu");
    const img = box?.querySelector<HTMLImageElement>("picture img");
    const ctx = canvas?.getContext("2d");
    if (!canvas || !box || !page || !img || !ctx) return;
    const reduce = prefersReducedMotion();
    const ink = inkOf(canvas);
    const st = { t: reduce ? ARRIVE : 0, f: 0 };
    let pts: Point[] = [], from = "", cw = 0, ch = 0, dpr = 1, w = 0;
    let played = reduce, alive = true;
    let timeline: gsap.core.Tween | null = null, settle: gsap.core.Tween | null = null;

    /** The survey: the plate’s line pixels, thinned to a blue noise ≈ 4.6 px apart (4.2 on phones). */
    const sample = () => {
      const bw = box.clientWidth, bh = box.clientHeight;
      if (!img.naturalWidth || !bw || !bh) return false;
      const SW = Math.min(1200, Math.round(bw)), SH = Math.round(SW * img.naturalHeight / img.naturalWidth);
      const c = document.createElement("canvas");
      c.width = SW; c.height = SH;
      const g = c.getContext("2d", { willReadFrequently: true });
      if (!g) return false;
      g.drawImage(img, 0, 0, SW, SH);
      let data: Uint8ClampedArray;
      try { data = g.getImageData(0, 0, SW, SH).data; } catch { return false; }
      const cand: number[] = [];
      for (let i = 0, n = SW * SH; i < n; i++) if (data[i * 4 + 3] > 96) cand.push(i);
      if (cand.length < 200) return false;
      const rand = prng(404);
      for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const t = cand[i]; cand[i] = cand[j]; cand[j] = t; }
      const pas = bw < 600 ? 4.2 : 4.6, cell = pas / Math.SQRT2;
      const gw = Math.ceil(SW / cell), gh = Math.ceil(SH / cell), grid = new Int32Array(gw * gh).fill(-1);
      const out: Point[] = [];
      for (const i of cand) {
        const x = i % SW, y = (i - x) / SW, gi = Math.floor(x / cell), gj = Math.floor(y / cell);
        let free = true;
        for (let j = Math.max(0, gj - 2); free && j <= Math.min(gh - 1, gj + 2); j++) {
          for (let k = Math.max(0, gi - 2); k <= Math.min(gw - 1, gi + 2); k++) {
            const o = grid[j * gw + k];
            if (o >= 0 && ((out[o].x * SW - x) ** 2 + (out[o].y * SH - y) ** 2) < pas * pas) { free = false; break; }
          }
        }
        if (!free) continue;
        grid[gj * gw + gi] = out.length;
        // loose offsets 3–16 px (at a 1140 px drawing), a little more along the horizontal: the survey drifts
        const ang = rand() * TAU, m = 3 + 13 * Math.pow(rand(), 1.6);
        out.push({ x: x / SW, y: y / SH, ox: Math.cos(ang) * m * 1.2, oy: Math.sin(ang) * m, u: x / SW, a: 0.55 + 0.45 * rand() });
      }
      pts = out; from = img.currentSrc;
      return true;
    };
    const fit = () => {
      const bw = box.clientWidth, bh = box.clientHeight;
      if (!bw || !bh) return false;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = Math.round(bw * dpr), H = Math.round(bh * dpr);
      if (W !== cw || H !== ch) { canvas.width = cw = W; canvas.height = ch = H; }
      w = bw;
      return true;
    };
    let plate = -1;
    const draw = () => {
      if (!pts.length || !cw) return;
      const S = Math.max(0.55, Math.min(1.2, w / 1140)) * dpr;
      const k = spread(st.t) * (1 - easeOut(st.f));
      const front = st.t >= 1.3 ? 2 : scanFront(st.t);
      const fade = 1 - 0.95 * smooth(span(st.f, 0.55, 1));
      const o = +(GHOST + (1 - GHOST) * smooth(span(st.f, 0.3, 1))).toFixed(3);
      if (o !== plate) { plate = o; img.style.opacity = String(o); }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cw, ch);
      const buckets = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
      const onde = [new Path2D(), new Path2D(), new Path2D()];
      const rad = 1.05 * dpr;
      for (const p of pts) {
        const a = front >= 2 ? 1 : clamp01((front - p.u) / 0.05);
        if (a <= 0) continue;
        const al = a * p.a * fade;
        if (al < 0.04) continue;
        const x = p.x * cw + p.ox * S * k, y = p.y * ch + p.oy * S * k;
        // « l’onde » (§9.17): no scan line; on the crest the point swells and warms, then settles into ink
        const w = front >= 2 ? 0 : crete(front - p.u);
        if (w > 0.14) {
          const rw = rad * (1 + 0.3 * w);
          onde[Math.min(2, Math.floor(w * 3))].rect(x - rw, y - rw, rw * 2, rw * 2);
          continue;
        }
        buckets[Math.min(3, Math.floor(al * 4))].rect(x - rad, y - rad, rad * 2, rad * 2);
      }
      buckets.forEach((b, i) => { ctx.fillStyle = `rgba(${ink}, ${(0.7 * (i + 1)) / 4})`; ctx.fill(b); });
      encresOnde(ink, 0.7).forEach((style, i) => { ctx.fillStyle = style; ctx.fill(onde[i]); });
    };
    const play = () => {
      if (played || !alive) return;
      played = true;
      timeline = gsap.fromTo(st, { t: 0 }, { t: ARRIVE, duration: ARRIVE, ease: "none", onUpdate: draw });
    };
    const ready = () => {
      if (!alive || !fit() || !sample()) {
        if (alive && img.complete && !pts.length) img.style.opacity = "1"; // no survey: the drawing, whole
        return;
      }
      page.setAttribute("data-points", "");
      draw();
    };
    // arrival: after the route’s cover has lifted (a crossfade lands it already loose), or 250 ms after the
    // fonts on a hard load; never under a cover
    let lift: ((e: Event) => void) | null = null, wait = 0;
    const start = () => {
      if (reduce) return;
      if (isRouteRunning()) {
        lift = (e: Event) => {
          if ((e as CustomEvent<{ kind?: string }>).detail?.kind === "fade") { st.t = ARRIVE; played = true; draw(); return; }
          wait = window.setTimeout(play, 150);
        };
        window.addEventListener("mm:curtain-lift", lift, { once: true });
      } else {
        document.fonts.ready.then(() => { wait = window.setTimeout(play, 250); });
      }
    };
    if (img.complete && img.naturalWidth) ready();
    else img.addEventListener("load", ready, { once: true });
    start();
    // a new source (the phone’s portrait plate across the breakpoint): a new survey
    const onLoad = () => { if (img.currentSrc !== from) ready(); };
    img.addEventListener("load", onLoad);
    const ro = new ResizeObserver(() => { if (fit()) draw(); });
    ro.observe(box);
    // the way home: the points find their form
    const pills = Array.from(page.querySelectorAll<HTMLElement>(".perdu-leave"));
    const to = (f: number) => () => {
      if (reduce || !pts.length) return;
      settle?.kill();
      settle = gsap.to(st, { f, duration: f ? 0.9 : 0.64, ease: f ? EASE.out : EASE.ui, onUpdate: draw });
    };
    const on = to(1), off = to(0);
    pills.forEach(p => {
      p.addEventListener("pointerenter", on);
      p.addEventListener("focus", on);
      p.addEventListener("touchstart", on, { passive: true });
      p.addEventListener("pointerleave", off);
      p.addEventListener("blur", off);
    });
    return () => {
      alive = false;
      timeline?.kill(); settle?.kill();
      window.clearTimeout(wait);
      if (lift) window.removeEventListener("mm:curtain-lift", lift);
      img.removeEventListener("load", ready);
      img.removeEventListener("load", onLoad);
      ro.disconnect();
      pills.forEach(p => {
        p.removeEventListener("pointerenter", on);
        p.removeEventListener("focus", on);
        p.removeEventListener("touchstart", on);
        p.removeEventListener("pointerleave", off);
        p.removeEventListener("blur", off);
      });
      page.removeAttribute("data-points");
      img.style.removeProperty("opacity");
    };
  }, []);
  return <canvas ref={ref} className="perdu-points" aria-hidden="true"/>;
}

/** The 404’s leave handler, set while the 404 is shown. The colophon listens on window in the capture phase and
 *  is mounted before the régisseur (app/layout.tsx), so it can hold the route for the build. */
let leaveHandler: ((event: MouseEvent) => void) | null = null;
const middle = (s: string, n: number) => (s.length <= n ? s : s.slice(0, Math.ceil(n / 2) - 1) + "…" + s.slice(-(Math.floor(n / 2))));

function usePerdu(pathname: string) {
  useEffect(() => {
    const page = document.querySelector<HTMLElement>("main.perdu");
    if (!page) return;
    const asked = (pathname.startsWith(basePath) ? pathname.slice(basePath.length) : pathname) || "/";
    // « Adresse demandée : … » (nouveau)
    const line = page.querySelector<HTMLElement>(".perdu-asked");
    const slot = line?.querySelector<HTMLElement>(".perdu-asked__path");
    if (line && slot) { slot.textContent = middle(asked, 44); slot.title = asked; line.hidden = false; }
    // « Vous cherchiez peut-être : … » (nouveau), only when it is good
    const hint = page.querySelector<HTMLElement>(".perdu-suggest");
    const link = hint?.querySelector<HTMLAnchorElement>("a");
    const label = link?.querySelector<HTMLElement>(".link-go__label");
    const best = suggest(asked);
    if (hint && link && label) {
      if (best) { link.href = path(best.href); label.textContent = `Vous cherchiez peut-être${NNBSP}: ${best.label}`; hint.hidden = false; }
      else hint.hidden = true;
    }
    // « Le stand se monte en partant »: the jour stand over the drawing, from the floor up, then the route.
    const host = page.querySelector<HTMLElement>(".perdu-bati");
    const pills = Array.from(page.querySelectorAll<HTMLAnchorElement>(".perdu-leave"));
    if (!host || !pills.length) return;
    let img: HTMLImageElement | null = null;
    let ready = false, leaving = false;
    const prepare = () => {
      if (img || prefersReducedMotion()) return;
      const phone = window.matchMedia(MQ.mobile).matches;
      const pic = document.createElement("picture");
      const src = (ext: string) => path(`/seuil/vues/plan-jour-sujet-${phone ? "p" : "l"}.${ext}`);
      const avif = document.createElement("source");
      avif.type = "image/avif"; avif.srcset = src("avif");
      img = document.createElement("img");
      img.alt = ""; img.decoding = "async"; img.draggable = false; img.src = src("webp");
      pic.append(avif, img);
      host.replaceChildren(pic);
      img.decode().then(() => { ready = true; }, () => { ready = false; });
    };
    const leave = (event: MouseEvent) => {
      const a = (event.target as Element | null)?.closest<HTMLAnchorElement>(".perdu-leave");
      if (!a || !page.contains(a)) return;
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!ready || leaving || prefersReducedMotion()) return; // not decoded: the route starts at once
      event.preventDefault();
      event.stopImmediatePropagation();
      leaving = true;
      const href = a.getAttribute("href") || path("/");
      const home = href === path("/");
      gsap.fromTo(host, { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: .55, ease: "mm-glide" });
      window.setTimeout(() => navigate(href, { transition: home ? "retour" : "auto" }), 450);
    };
    pills.forEach(p => {
      p.addEventListener("pointerenter", prepare);
      p.addEventListener("touchstart", prepare, { passive: true });
      p.addEventListener("focus", prepare);
    });
    leaveHandler = leave;
    return () => {
      if (leaveHandler === leave) leaveHandler = null;
      pills.forEach(p => {
        p.removeEventListener("pointerenter", prepare);
        p.removeEventListener("touchstart", prepare);
        p.removeEventListener("focus", prepare);
      });
    };
  }, [pathname]);
}

export default function Footer() {
  const root = useRef<HTMLElement>(null);
  const pathname = usePathname() ?? "/";
  const here = (pathname.startsWith(basePath) ? pathname.slice(basePath.length) : pathname).replace(/\/?$/, "/");
  const [local, domain] = studioEmail.split("@");
  usePerdu(pathname);
  // Registered once, before the régisseur’s own capture listener (mount order): only the 404 uses it.
  useEffect(() => {
    const onClick = (event: MouseEvent) => leaveHandler?.(event);
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, []);

  // Awake (painted) only when the page’s bottom edge is about to uncover the colophon. « La signature » follows
  // the lift (« lever », 0 → 1: how much of the colophon the page has uncovered), or, where the colophon follows
  // the page, how much of the M has come into view. Off screen, it simply takes its place (no writing unseen).
  useEffect(() => {
    const el = root.current;
    const mark = el?.querySelector<HTMLElement>(".colophon-m");
    if (!el || !mark) return;
    const sticky = window.matchMedia(STICKY);
    const signe = prefersReducedMotion() ? null : armerSignature(el);
    let shaded: HTMLElement | null = null;
    let shadow: Animation | null = null;
    // The lifting sheet’s cast shadow (its ::after: main’s own, or the /projet room’s) fades through one paused Web
    // Animation, so only that pseudo-element is restyled. Written as --lever-shadow on <main>, an inherited custom
    // property, it restyled the whole page on each of those frames (≈ 900 elements, 11–32 ms on an atelier page).
    const fadeShadow = (main: HTMLElement | null, fade: number) => {
      const host = main && fade < 1 ? main.querySelector<HTMLElement>(":scope > .projet") ?? main : null;
      if (shaded && shaded !== host) { shadow?.cancel(); shadow = null; shaded.style.removeProperty("--lever-shadow"); shaded = null; }
      if (!host) return;
      if (!shaded) {
        shaded = host;
        try {
          shadow = host.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1000, fill: "both", pseudoElement: "::after" });
          shadow.pause();
        } catch { shadow = null; } // no animations on pseudo-elements: the custom property, as before
      }
      if (shadow) shadow.currentTime = (1 - fade) * 1000;
      else host.style.setProperty("--lever-shadow", fade.toFixed(3));
    };
    let first = true;
    // The geometry is read only when it can change (a resize, late content, a route), never on a scroll frame: the
    // position comes from the motion ticker's single read of the frame (onScroll). Read here on every scroll event,
    // it forced a style and layout pass each time (home film, 6 Dec: 306 forced passes, 531 ms over 42 notches).
    let main: HTMLElement | null = null;
    let vh = window.innerHeight, mainEnd = 0, markTop = 0, markH = 0, docH = 0;
    const measure = () => {
      const y = window.scrollY;
      vh = window.innerHeight;
      main = document.querySelector<HTMLElement>("body > main");
      mainEnd = main ? main.getBoundingClientRect().bottom + y : 0;
      const r = mark.getBoundingClientRect();
      markTop = r.top + y;
      markH = r.height;
      docH = document.documentElement.scrollHeight;
    };
    const check = (y: number) => {
      let lever = 0, seen = false;
      if (sticky.matches) {
        const bottom = mainEnd - y;
        el.toggleAttribute("data-asleep", bottom >= vh + 40);
        lever = clamp01(1 - bottom / vh);
        seen = bottom < vh - 8;
        // the lifting page’s cast shadow leaves with it over the last 15 % (no grey band on the last frame)
        fadeShadow(main, Math.min(1, Math.max(0, bottom / (vh * 0.15))));
      } else {
        fadeShadow(null, 1);
        el.removeAttribute("data-asleep");
        // from the M’s top entering the screen to the end of the page (the last line under it included)
        const top = markTop - y;
        const tail = Math.max(0, docH - (markTop + markH));
        lever = clamp01((vh - top) / Math.max(1, markH + tail));
        seen = top < vh && top + markH > 0;
      }
      // a colophon already in view when the page arrives stays signed (no flash of a redrawn M after a route)
      signe?.vers(span(lever, 0.08, 0.92), first || !seen);
      first = false;
    };
    const remeasure = () => { measure(); check(window.scrollY); };
    remeasure();
    const offScroll = onScroll(s => check(s.y));
    const size = new ResizeObserver(remeasure);
    size.observe(document.body);
    window.addEventListener("resize", remeasure);
    window.addEventListener("mm:curtain-done", remeasure);
    sticky.addEventListener("change", remeasure);
    return () => {
      signe?.destroy();
      fadeShadow(null, 1);
      offScroll();
      size.disconnect();
      window.removeEventListener("resize", remeasure);
      window.removeEventListener("mm:curtain-done", remeasure);
      sticky.removeEventListener("change", remeasure);
    };
  }, [pathname]);

  useMotion(root, ({ mm, reduce, scope }) => {
    if (reduce) return;
    const rise = scope.querySelector<HTMLElement>(".colophon-m__rise");
    if (!rise) return;
    // « Lever »: as the page lifts off the colophon, the M rises from +8 % to its place (P−2, ease none).
    mm.add(STICKY, () => {
      const main = document.querySelector<HTMLElement>("body > main");
      if (!main) return;
      const tween = gsap.fromTo(rise, { yPercent: 8 }, {
        yPercent: 0, ease: "none",
        scrollTrigger: { trigger: main, start: "bottom bottom", end: () => "+=" + scope.offsetHeight, scrub: true, invalidateOnRefresh: true },
      });
      return () => { tween.scrollTrigger?.kill(); tween.kill(); };
    });
    mm.add(`not all and ${STICKY}`, () => {
      const tween = gsap.fromTo(rise, { yPercent: 8 }, {
        yPercent: 0, ease: "none",
        scrollTrigger: { trigger: scope.querySelector(".colophon-m"), start: "top bottom", end: "bottom bottom", scrub: true, invalidateOnRefresh: true },
      });
      return () => { tween.scrollTrigger?.kill(); tween.kill(); };
    });
    // « Le souffle des plans » (lib/motion/repos, §9.4): the M is a far plane (P−2). Once the visitor rests on the
    // colophon it breathes like every far plane of the site (3 px, phones 2.25, vertical only, 8 s, eased in from
    // zero), on the `translate` property so it composes with the lift above. The last screen of every page is
    // never a still picture; reduced motion never comes here.
    const mark = scope.querySelector<HTMLElement>(".colophon-m");
    const phone = window.matchMedia(MQ.mobile);
    let seen = false, moved = false, written = NaN;
    const io = mark && typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(([e]) => { seen = !!e?.isIntersecting; }) : null;
    if (mark) io?.observe(mark);
    const breathe = () => {
      const level = seen && !scope.hasAttribute("data-asleep") ? reposLevel() : 0;
      if (!level) { if (moved) { rise.style.removeProperty("translate"); moved = false; written = NaN; } return; }
      // in tenths of a pixel: ten to twenty writes a second instead of sixty, the same breath (7 Dec. 2026)
      const v = Math.round(level * respiration(-2, performance.now(), phone.matches) * 10) / 10;
      if (v === written) return;
      written = v;
      rise.style.translate = `0 ${v.toFixed(1)}px`;
      moved = true;
    };
    gsap.ticker.add(breathe);
    return () => { gsap.ticker.remove(breathe); io?.disconnect(); rise.style.removeProperty("translate"); };
  }, [pathname]);

  // A keyboard visitor never focuses a link the page still covers: uncover it, at once.
  const onFocus = (event: FocusEvent<HTMLElement>) => {
    if (!window.matchMedia(STICKY).matches) return;
    const main = document.querySelector<HTMLElement>("body > main");
    const target = event.target as HTMLElement;
    if (!main || !target.getBoundingClientRect) return;
    const cover = main.getBoundingClientRect().bottom - (target.getBoundingClientRect().top - 24);
    if (cover > 0) window.scrollTo({ top: window.scrollY + cover, behavior: "instant" });
  };

  const toTop = () => {
    scrollToTarget(0, { cut: "auto" });
    window.setTimeout(() => document.getElementById("contenu")?.focus({ preventScroll: true }), 60);
  };
  const col = (id: string, title: string, list: { href: string; label: string; aria?: string }[], mod: string) =>
    <nav className={"colophon-col colophon-col--" + mod} aria-labelledby={id}>
      <p className="t-caption t-2 colophon-col__title" id={id}>{title}</p>
      <ul>
        {list.map(l => <li key={l.href}><a className="t-ui colophon-link" href={path(l.href)} aria-label={l.aria}
          aria-current={here === l.href ? "page" : undefined}>{l.label}</a></li>)}
      </ul>
    </nav>;

  return <footer ref={root} className="colophon" data-section="colophon" data-hour="jour" aria-label="Colophon"
    data-asleep="" onFocus={onFocus}>
    <div className="wrap colophon-inner">
      <div className="grid colophon-top">
        <div className="colophon-write">
          <p className="t-caption t-2" id="colophon-ecrire">Écrire à la Maison</p>
          <a className="t-address colophon-mail link" href={"mailto:" + studioEmail} aria-describedby="colophon-ecrire">
            {local}<wbr/>@{domain}
          </a>
          <CopyButton text={studioEmail} toast="Adresse copiée." size="sm">Copier l’adresse</CopyButton>
        </div>
        <div className="colophon-links">
          {col("colophon-ateliers", "Les ateliers", ATELIERS, "ateliers")}
          {col("colophon-visiter", "Visiter", VISITER, "visiter")}
          {col("colophon-cahier", "Le cahier", CAHIER, "cahier")}
        </div>
      </div>
    </div>
    <div className="colophon-room">
      <div className="colophon-m" aria-hidden="true">
        <div className="colophon-m__rise">
          <Empreinte/>
        </div>
      </div>
    </div>
    <div className="wrap colophon-base t-micro">
      {/* (Trello « Contenu de chaque page » : la marque de Nexora Strategy, les deux départements, la signature) */}
      <p className="colophon-base__mark">© 2026 Maison Mestier, une marque de Nexora Strategy · Provence · Côte d’Azur · L’art du bien fait.</p>
      <ul className="colophon-base__links">
        <li><a className="colophon-small" href={path("/?intro=revoir")}>Revoir l’introduction</a></li>
        <li><button type="button" className="colophon-small" data-consent-open="" aria-haspopup="dialog">Gérer les cookies</button></li>
        <li><a className="colophon-small" href={path("/reperages/")} aria-current={here === "/reperages/" ? "page" : undefined}>Crédits</a></li>
        <li><button type="button" className="colophon-small colophon-top-link" onClick={toTop}>
          Haut de page<span className="colophon-up" aria-hidden="true"><Icon name="fleche" size={16}/></span>
        </button></li>
      </ul>
    </div>
  </footer>;
}
