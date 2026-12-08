// « Le dernier trait » (direction §9.23; reworked by Papier & Projet, 6 Dec 2026). The passage from « Du papier à
// l'écran » into the red room « Votre projet ».
//
// The bench's last proof (the application) is held under its screen (papier.css: that page sticks there while the
// passage plays). The Maison's brush M (the official logo letter: graphics/paths.ts LOGO_M_PATH, and the pen's line
// LOGO_M_TRAIT as the loader samples it, seuil/generique.ts GEOM) is written on that screen, in pen order. Its ink is
// the red room itself: the room lies under the section's last screen (correspondance.css, margin-top −100svh), held
// at the top of the viewport and clipped to the ink (an SVG clipPath on the room), so the lacquer, its light and its
// depth show inside the stroke. The ink weight follows the loader's rule: a hairline at the nib, the full brush weight
// behind it as the line ages, clipped by the letter's outline (the brush's thick and thin). Then the ink soaks the
// screen (every stroke thickens evenly, inside the screen's edge) until the screen is the red room, and the screen
// opens to the whole frame (its rect grows to the viewport's, its corners square), and the clip lets go. The room's
// own M (.projet-matrice) is placed where the pen wrote (--m-cx, --m-cy, --m-w, written here), so the ink dries into
// its relief in place, never a second M elsewhere; its words are revealed by the opening screen's edge.
//
// The scroll is the playhead: every frame is a pure function of the scroll position, so a reverse replays the same
// frames. The room never moves on screen (held, then released into the scroll at the exact frame where it sits at
// the top); the camera does not move. Under the cinema bars, act VI. Reduced motion: not armed (Project.tsx): the
// room keeps its edge and its M is simply there.
//
// Phones (7 Dec, night, « le M sur mobile bug l'animation vers le CTA », a real iPhone): the passage took 64 svh, and
// the soak and the opening fell into one swipe step of ~150 px; the prototype bar stayed over the red room until the
// room covered it, and the held proof showed under the phone around the opening screen. On phones the passage is now
// twice as long (128 svh), its beats follow one another (the ink has soaked the whole screen before it opens) and the
// opening eases in and out on a softer curve; as the beat begins, the prototype bar steps back with the section's red
// action (--trait-sortie, read by the optics: papier.css) and the proof under the phone goes back to bare vergé, so the
// phone stands alone while the M is written. Desktop keeps its timing.
//
// Cost per frame (WebKit paints an SVG clip of the room as a mask, again whenever a path of it changes): a path is
// written only when it changes and the dry line has a sample every 4 (the letter's outline draws its edges: the brush
// is wider than any of its strokes: the same pixels). On phones the soak's sampling also follows its reach, and once
// the screen is all ink the room is clipped by a plain box (xywh(), a basic shape: clipped by its path, no mask to
// paint) instead of the SVG. Desktop draws the very frames it drew before.

import { LOGO_M_BOX, LOGO_M_PATH, LOGO_M_TRAIT_WIDTH } from "../../graphics/paths";
import { ScrollTrigger } from "../../../lib/motion";
import { horsSelection } from "../../../lib/motion/hors-selection";
import {
  checkScrollShift, clearScrollShift, onScrollShiftLost, scrollShiftOk, setScrollShift, type ScrollShift,
} from "../../../lib/motion/scroll-shift";
import { GEOM } from "../seuil/generique";
import { ACTES, cinema } from "./cinema";

/** The passage's length, in svh of scroll, at the end of the bench (offre.css --pp-fin: the same values). */
export const TRAIT_SVH = { desk: 72, phone: 128 } as const;

type Range = readonly [number, number];
type Timing = {
  sortie: Range; bars: Range; write: Range; ink: number; soak: Range; relief: Range; open: Range;
  copy: Range; seam: Range; done: number; barsOut: Range; glide: (t: number) => number;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const span = (v: number, [a, b]: Range) => clamp01((v - a) / (b - a));
const smooth = (t: number) => { const v = clamp01(t); return v * v * (3 - 2 * v); };
/** The pen: still at both ends, a steady hand in between. */
const pen = (t: number) => t - Math.sin(2 * Math.PI * t) / (2 * Math.PI);
/** The opening: a slow start, a long glide, a soft landing (quartic in and out). */
const glide = (t: number) => { const v = clamp01(t); return v < 0.5 ? 8 * v ** 4 : 1 - 8 * (1 - v) ** 4; };
/** Phones: the same slow start and soft landing, a gentler middle (quintic smootherstep: its steepest step is 1.9 ×
 *  the mean, the quartic's 4 ×), so a swipe's frames spread over the opening instead of jumping through its middle. */
const glideDoux = (t: number) => { const v = clamp01(t); return v * v * v * (v * (6 * v - 15) + 10); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The passage, v 0 → 1 (below 0: the beat before it, while the last proof settles under the screen). */
const DESK: Timing = {
  sortie: [-0.15, 0.02],   // the section's red action and its rule step back: one red on screen, the ink's
  bars: [-0.12, 0.1],      // the letterbox comes in
  write: [0.02, 0.46],     // the pen writes the M, in pen order
  ink: 0.08,               // a point of the line takes the brush's full weight, from the nib's hairline
  soak: [0.48, 0.66],      // the ink soaks the screen, inside its edge, until the screen is the room
  relief: [0.56, 0.74],    // the M's dry impression in the lacquer (the room's own relief, in place)
  open: [0.63, 0.9],       // the screen opens to the whole frame
  copy: [0.74, 0.87],      // the room's words, once the opening screen has passed over the section's own
  seam: [0.78, 0.9],       // the heading's rule
  done: 0.905,             // the clip lets go
  barsOut: [0.74, 0.9],    // the letterbox leaves before the room's words reach the bars
  glide,
};
/** Phones (128 svh ≈ 1080 px on a 390 × 844 phone): the beat before starts once the last proof is held (its tenue,
 *  12 svh, is −.094 here); the M is written over ~390 px, the soak takes ~195 px and the opening ~325 px, one after
 *  the other. */
const PHONE: Timing = {
  sortie: [-0.09, 0],      // the prototype bar steps back (all but gone when the bars are half in), the proof under
                           // the phone goes back to paper
  bars: [-0.07, 0.06],
  write: [0.04, 0.4],
  ink: 0.07,
  soak: [0.42, 0.6],
  relief: [0.5, 0.68],
  open: [0.6, 0.9],
  copy: [0.74, 0.88],
  seam: [0.78, 0.9],
  done: 0.905,
  barsOut: [0.72, 0.9],
  glide: glideDoux,
};
/** A rounded rect, clockwise (one subpath). */
const rect = (x: number, y: number, w: number, h: number, r: number) => {
  const q = Math.max(0, Math.min(r, w / 2, h / 2));
  return `M${f1(x + q)} ${f1(y)}H${f1(x + w - q)}A${f1(q)} ${f1(q)} 0 0 1 ${f1(x + w)} ${f1(y + q)}V${f1(y + h - q)}`
    + `A${f1(q)} ${f1(q)} 0 0 1 ${f1(x + w - q)} ${f1(y + h)}H${f1(x + q)}A${f1(q)} ${f1(q)} 0 0 1 ${f1(x)} ${f1(y + h - q)}`
    + `V${f1(y + q)}A${f1(q)} ${f1(q)} 0 0 1 ${f1(x + q)} ${f1(y)}Z`;
};
const f1 = (v: number) => (Math.round(v * 10) / 10).toString();
const f3 = (v: number) => v.toFixed(3);
/** The same rounded rect as a basic shape, in the room's own px (its top-left is the viewport's while it is held). */
const xywh = (x: number, y: number, w: number, h: number, r: number) =>
  `xywh(${f1(x)}px ${f1(y)}px ${f1(w)}px ${f1(h)}px round ${f1(Math.max(0, Math.min(r, w / 2, h / 2)))}px)`;

let uid = 0;

export function dernierTrait(room: HTMLElement, table: HTMLElement, o: { phone: () => boolean; onArrive: (on: boolean) => void }): { kill(): void } {
  const geom = JSON.parse(GEOM) as { line: number[] };
  const N = geom.line.length / 2;
  // when each sample of the line is written (v), from the pen's own curve, for each timing
  const writtenAt = (t: Timing) => {
    const at = new Float32Array(N);
    let j = 0;
    const M = 4000;
    for (let i = 0; i < N; i++) {
      const f = i / (N - 1);
      while (j < M && pen(j / M) < f) j++;
      at[i] = t.write[0] + (t.write[1] - t.write[0]) * (j / M);
    }
    return at;
  };
  const TAT = new Map<Timing, Float32Array>([[DESK, writtenAt(DESK)], [PHONE, writtenAt(PHONE)]]);
  let T = DESK, tAt = TAT.get(DESK)!;
  // the opened screen as a plain box on phones (see the head of this file); the SVG clip throughout where it is not
  // supported
  const BOX = typeof CSS !== "undefined" && CSS.supports?.("clip-path", "xywh(0px 0px 1px 1px round 1px)") === true;
  const id = `mm-trait-${++uid}`;
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("width", "0"); svg.setAttribute("height", "0");
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
  svg.innerHTML = `<defs><clipPath id="${id}-m" clipPathUnits="userSpaceOnUse"><path d="${LOGO_M_PATH}"/></clipPath>`
    + `<clipPath id="${id}-e" clipPathUnits="userSpaceOnUse"><path class="ecran" d="M0 0Z"/></clipPath>`
    + `<clipPath id="${id}" clipPathUnits="userSpaceOnUse"><path class="ecrit" clip-path="url(#${id}-m)" d="M0 0Z"/>`
    + `<path class="crue" clip-path="url(#${id}-e)" d="M0 0Z"/><path class="ouvre" d="M0 0Z"/></clipPath></defs>`;
  document.body.append(svg);
  const outline = svg.querySelector<SVGPathElement>(`#${id}-m path`)!;
  const ecran = svg.querySelector<SVGPathElement>(".ecran")!;
  const ecrit = svg.querySelector<SVGPathElement>(".ecrit")!, crue = svg.querySelector<SVGPathElement>(".crue")!;
  const ouvre = svg.querySelector<SVGPathElement>(".ouvre")!;

  /* ── Geometry, read at refresh only: the screen where the pen writes (its rect and corner), the letter's place and
     scale, the line in viewport px, the farthest point of the screen from the line (the ink must reach it) ── */
  let W = 1, H = 1, s = 1, full = 1, dmax = 1, L = 1, bottomAbs = 0, overlap = 0, gap = 1;
  let sx = 0, sy = 0, sw = 1, sh = 1, sr = 0;
  /* (8 Dec, evening) The screen as it stands now (H: the window at the last refresh). A phone folds its bars on the
     way down and no refresh follows (lib/motion/gsap.ts, ignoreMobileResize): measured with the bars shown, the
     opened screen's box stopped at the short screen's foot, and a band of the bench stayed under the red room, a
     tenth of the screen high, until the clip let go (402 × 672 → 792, measured). The screen opens to the window of
     the moment, read when the window changes (onScreen), never while scrolling. */
  let Hv = 1;
  // the room's hold as a native shift (measure), or null: the script holds it (render)
  let pin: ScrollShift | null = null;
  let pinCheck: (() => void) | null = null;
  const X = new Float32Array(N), Y = new Float32Array(N);
  /** The soak's finest sampling, and the dry line's (its edges are the letter's outline: see the head of the file). */
  const STRIDE = 4, DRY = 4;
  const last = new Map<HTMLElement, Record<string, string>>();
  /** A path of the clip, written only when it changes: a clip path set again, even to the same value, is a new mask. */
  const drawn = new Map<SVGPathElement, string>();
  const setD = (el: SVGPathElement, d: string) => { if (drawn.get(el) === d) return; drawn.set(el, d); el.setAttribute("d", d); };
  /** A style property written only when it changes (true if it did). */
  const put = (el: HTMLElement, k: string, v: string | null) => {
    let mine = last.get(el);
    if (!mine) last.set(el, mine = {});
    if (mine[k] === (v ?? "")) return false;
    mine[k] = v ?? "";
    if (v === null) el.style.removeProperty(k); else el.style.setProperty(k, v);
    return true;
  };
  // the per-frame values go to their one reader each, never to a section: a custom property set on the room or on the
  // bench would restyle its whole subtree (the note, the strip) on every frame of the passage
  const one = (scope: HTMLElement, sel: string) => scope.querySelector<HTMLElement>(sel) ?? scope;
  // (the optics read it for the prototype bar and for the paper that covers the proof under the phone: papier.css)
  const sortants = Array.from(table.querySelectorAll<HTMLElement>(".numerique-action, .numerique-fil, .pp-optique"));
  const tete = one(room, ".projet-head"), couture = one(room, ".projet-invitation"), relief = one(room, ".projet-matrice");
  // written on every frame of the passage (lib/motion/hors-selection.ts)
  horsSelection([room, tete, couture, relief, ...sortants]);
  const measure = () => {
    W = document.documentElement.clientWidth || window.innerWidth; H = Hv = window.innerHeight;
    T = o.phone() ? PHONE : DESK; tAt = TAT.get(T)!;
    const narrow = W < 1024;
    // the screen: the optics hold at the top of the viewport while the passage plays, so the frame's offset in them
    // is its place on screen (its left does not depend on the scroll)
    const cadre = table.querySelector<HTMLElement>(".pp-cadre");
    let bx = W / 2, by = H / 2, bw = W * 0.5, bh = H * 0.5, bt = H * 0.25;
    sr = 0;
    if (cadre && cadre.offsetHeight) {
      const r = cadre.getBoundingClientRect();
      bw = r.width; bh = r.height; bx = r.left + bw / 2; bt = cadre.offsetTop; by = bt + bh / 2;
      // its corner (a continuous corner, corner-shape: superellipse, reads about two thirds of its radius)
      const cs = getComputedStyle(cadre);
      sr = (parseFloat(cs.borderTopLeftRadius) || 0) * (cs.getPropertyValue("corner-shape").includes("superellipse") ? 0.68 : 1);
    }
    sx = bx - bw / 2; sy = bt; sw = bw; sh = bh;
    ecran.setAttribute("d", rect(sx, sy, sw, sh, sr));
    s = Math.min((0.72 * bh) / LOGO_M_BOX.h, ((narrow ? 0.82 : 0.76) * bw) / LOGO_M_BOX.w);
    let cy = by;
    // tablets and phones: the room's words stand above its M, so the pen writes under the lead, still on the screen
    // (a short screen: the M shrinks a little to fit there; too short, it stays centred and the words lie over it)
    const lead = narrow ? room.querySelector<HTMLElement>(".projet-lead") : null;
    if (lead) {
      const from = lead.getBoundingClientRect().bottom - room.getBoundingClientRect().top + 28;
      const to = bt + bh - 14, mh = LOGO_M_BOX.h * s;
      if (to - from >= mh) cy = Math.max(by, from + mh / 2);
      else if (to - from >= 0.62 * mh) { s *= (to - from) / mh; cy = from + (to - from) / 2; }
    }
    const mw = LOGO_M_BOX.w * s, mh = LOGO_M_BOX.h * s;
    const tx = bx - mw / 2 - LOGO_M_BOX.x * s, ty = cy - mh / 2 - LOGO_M_BOX.y * s;
    outline.setAttribute("transform", `matrix(${s.toFixed(5)} 0 0 ${s.toFixed(5)} ${tx.toFixed(2)} ${ty.toFixed(2)})`);
    for (let i = 0; i < N; i++) { X[i] = tx + geom.line[2 * i] * s; Y[i] = ty + geom.line[2 * i + 1] * s; }
    // (the samples are evenly spaced along the line: its length over their count)
    let len = 0;
    for (let i = 1; i < N; i++) len += Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]);
    gap = Math.max(0.1, len / (N - 1));
    full = LOGO_M_TRAIT_WIDTH * 1.15 * s;
    dmax = 0;
    const step = 12;
    for (let y = sy; y <= sy + sh + step; y += step) for (let x = sx; x <= sx + sw + step; x += step) {
      let d = Infinity;
      for (let i = 0; i < N; i += STRIDE) { const dx = X[i] - x, dy = Y[i] - y, q = dx * dx + dy * dy; if (q < d) d = q; }
      dmax = Math.max(dmax, Math.sqrt(d));
    }
    dmax += step;
    // (8 Dec, afternoon) the passage is as long as the bench leaves it (--pp-fin, offre.css): in screens as the layout
    // counts them (the home's held unit; the optics are one such screen tall, papier.css), not in the window's height
    // of this refresh. The two are one, and the window's is kept, wherever they agree to the px. Where a refresh finds
    // a phone's bars folded, the window is up to a quarter taller than the layout's screen: counted in windows, the
    // passage was that much longer than the room the bench leaves it, and the pen began before the last proof was held.
    const optique = table.querySelector<HTMLElement>(".pp-optique")?.offsetHeight || 0;
    const unEcran = optique && Math.abs(optique - H) > 1 ? optique : H;
    L = ((T === PHONE ? TRAIT_SVH.phone : TRAIT_SVH.desk) * unEcran) / 100;
    overlap = table.offsetTop + table.offsetHeight - room.offsetTop;
    bottomAbs = table.getBoundingClientRect().bottom + window.scrollY;
    /* (7 Dec, « le scroll en mobile fait bouger les animations ») The room held at the top while the pen writes is a
       native shift where the browser can (lib/motion/scroll-shift.ts): from its natural top a passage below the
       screen's top (−L) to its landing (0), then left to the scroll. Held by script it trailed a phone's scroll by a
       frame or more, and the whole room, its ink with it, trembled against the bench's screen (sticky, native). Past
       its passage it keeps its landing (0, the room's own place): left with nothing there, the browser took it off
       the compositor once passed, and back up into the passage the room trailed again (up to 116 px, measured). */
    const hold: ScrollShift = { from: bottomAbs - overlap - L, to: bottomAbs - overlap, a: -L, b: 0, fill: "forwards" };
    pin = scrollShiftOk() && setScrollShift(room, hold) ? hold : null;
    if (pin) { pinCheck?.(); pinCheck = checkScrollShift(room, () => pin); }
    // the room's relief takes the pen's place and size (its words keep clear of it: correspondance.css)
    return [put(room, "--m-cx", bx.toFixed(1) + "px"), put(room, "--m-cy", cy.toFixed(1) + "px"), put(room, "--m-w", mw.toFixed(1) + "px")];
  };

  /* ── The ink: round-ended trapezoids between samples and discs at each, every subpath turning the same way, so
     they unite. The dry line (full weight) every DRY samples, the wet line and the nib at every one, the nib itself
     between two samples (the head never steps). ── */
  let parts: string[] = [];
  let px = 0, py = 0, pr = -1, cull = true;
  const inside = (x: number, y: number, r: number) => !cull || (x + r > -4 && x - r < W + 4 && y + r > -4 && y - r < Hv + 4);
  const add = (x: number, y: number, r: number) => {
    const vis = inside(x, y, r);
    if (r > 0.2 && vis) parts.push(`M${f1(x - r)} ${f1(y)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0Z`);
    if (pr >= 0 && (r > 0.2 || pr > 0.2) && (vis || inside(px, py, pr))) {
      const dx = x - px, dy = y - py, len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      parts.push(`M${f1(px + nx * pr)} ${f1(py + ny * pr)}L${f1(x + nx * r)} ${f1(y + ny * r)}L${f1(x - nx * r)} ${f1(y - ny * r)}L${f1(px - nx * pr)} ${f1(py - ny * pr)}Z`);
    }
    px = x; py = y; pr = r;
  };
  const begin = (c: boolean) => { parts = []; pr = -1; cull = c; };
  const end = () => parts.length ? parts.join("") : "M0 0Z";
  /** The last sample whose ink is dry at v (tAt grows with i). */
  const dryAt = (v: number) => {
    let lo = -1, hi = N - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (v - tAt[m] >= T.ink) lo = m; else hi = m - 1; }
    return lo;
  };

  let w = Number.NaN, clipOn = "", tf = "", writingOn = false, arrived = false, retrait = false;
  const editing = () => room.contains(document.activeElement);
  const setClip = (v: string) => { if (v === clipOn) return; clipOn = v; room.style.clipPath = v; room.style.setProperty("-webkit-clip-path", v); };
  const setTf = (v: string) => { if (v === tf) return; tf = v; room.style.transform = v; };

  const render = (raw: number, refreshed = false) => {
    if (!refreshed && raw === w) return;
    // far before the beat, or past the room's landing: one frame of rest, then nothing to write
    const rest = (x: number) => x < T.sortie[0] - 0.06 ? -1 : x > 1.03 ? 1 : 0;
    if (!refreshed && rest(raw) !== 0 && rest(raw) === rest(w)) { w = raw; return; }
    w = raw;
    // Once a visitor enters the form, keep the whole room accessible even while a resize or a keyboard moves it.
    const x = editing() ? 1 : raw;
    const v = clamp01(x);

    /* the section steps back: its red action and rule leave the screen to the ink */
    const out = smooth(span(x, T.sortie));
    sortants.forEach(el => put(el, "--trait-sortie", out > 0 ? f3(out) : null));
    if ((out > 0.5) !== retrait) { retrait = out > 0.5; table.toggleAttribute("data-trait-retrait", retrait); }

    /* the room: hidden before, held at the top while the pen writes, released at the end */
    const writing = v > 0 && v < T.done;
    if (writing !== writingOn) { writingOn = writing; room.toggleAttribute("data-trait-writing", writing); }
    put(tete, "--trait-copy", writing ? f3(smooth(span(v, T.copy))) : null);
    put(couture, "--trait-seam", writing ? f3(smooth(span(v, T.seam))) : null);
    put(relief, "--trait-relief", writing ? f3(smooth(span(v, T.relief))) : null);
    const natural = naturalTop();
    if (v <= 0) { setClip("inset(50%)"); setTf(""); }
    else {
      setTf(!pin && natural > 0.5 ? `translate3d(0, ${(-natural).toFixed(2)}px, 0)` : "");
      if (v >= T.done) setClip("");
      else {
        // the ink soaks the screen (inside its edge), then the screen opens to the frame (past the frame's edges, so
        // its soft landing never leaves a rim of the page around the room)
        const S = smooth(span(v, T.soak)), O = T.glide(span(v, T.open));
        const k = Math.max(32, 0.06 * W);
        const box = (q: number) => [lerp(sx, -k, q), lerp(sy, -k, q), lerp(sw, W + 2 * k, q), lerp(sh, Hv + 2 * k, q), lerp(sr, 0, q)] as const;
        // phones, the screen all ink: from here the room's clip is that box (the same rounded rect as the SVG's own)
        if (S >= 1 && BOX && T === PHONE) setClip(xywh(...box(O)));
        else {
          const nib = pen(span(v, T.write)) * (N - 1);
          const head = Math.min(N - 1, Math.floor(nib)), frac = nib - head;
          const R = full / 2, hair = 0.8;
          const age = (i: number) => smooth((v - tAt[i]) / T.ink);
          if (nib <= 0) setD(ecrit, "M0 0Z");
          else {
            begin(true);
            const dry = Math.min(dryAt(v), head);
            for (let i = 0; i < dry; i += DRY) add(X[i], Y[i], R);
            if (dry >= 0) add(X[dry], Y[dry], R);
            for (let i = Math.max(0, dry + 1); i <= head; i++) add(X[i], Y[i], Math.max(hair, R * age(i)));
            if (head < N - 1 && frac > 0.02) add(X[head] + (X[head + 1] - X[head]) * frac, Y[head] + (Y[head + 1] - Y[head]) * frac, hair);
            setD(ecrit, end());
          }
          if (S <= 0 || head < 1 || (S >= 1 && O > 0)) setD(crue, "M0 0Z");
          else {
            begin(false);
            const reach = S * (dmax + 6);
            if (T === PHONE) {
              // (phones: one point every third of its reach along the line, a wider ink needs fewer of them; the
              // line's end always. Desktop keeps its own soak, point for point.)
              const step = Math.max(STRIDE, Math.min(32, Math.floor(reach / (3 * gap))));
              for (let i = 0; i < head; i += step) add(X[i], Y[i], reach * age(i));
              add(X[head], Y[head], reach * age(head));
            } else for (let i = 0; i <= head; i += STRIDE) add(X[i], Y[i], reach * age(i));
            setD(crue, end());
          }
          setD(ouvre, O <= 0 ? "M0 0Z" : rect(...box(O)));
          setClip(`url(#${id})`);
        }
      }
    }

    /* the letterbox: in as the beat begins, out before the room's words reach the bars */
    const bars = Math.min(span(x, T.bars), 1 - span(v, T.barsOut));
    cinema("projet", x > T.bars[0] && v < 1 && bars > 0 ? { on: bars, act: ACTES.projet, progress: clamp01((x - T.bars[0]) / (1 - T.bars[0])) } : null);
    const arrive = v >= 0.7;
    if (arrive !== arrived) { if (arrive || v < 0.5) { arrived = arrive; o.onArrive(arrive); } }
  };

  // the room's natural top in the viewport (its offsets ignore its transform): the table's bottom minus the overlap,
  // from the scroll position and the bottom read at refresh (no layout read while scrolling)
  const naturalTop = () => bottomAbs - overlap - window.scrollY;
  const at = () => 1 - naturalTop() / L;
  let again = 0;
  const st = ScrollTrigger.create({
    trigger: table, start: "top bottom", end: "bottom top", invalidateOnRefresh: true,
    onRefresh: () => {
      const changed = measure();
      render(at(), true);
      // the relief's place changes the room's height: measure the rest of the page again, once
      if (changed.some(Boolean) && !again) again = requestAnimationFrame(() => { again = 0; ScrollTrigger.refresh(); });
    },
    onUpdate: () => render(at()),
    onLeave: () => render(at()), onLeaveBack: () => render(at()),
  });
  // a shift found misplaced: the script holds the room again, from this frame
  const offLost = onScrollShiftLost(() => { pin = null; render(at(), true); });
  measure();
  render(at(), true);
  // the window changed (a phone's bars folding or coming back: no refresh follows): the frame again, to its height
  const onScreen = () => {
    const h = window.innerHeight;
    if (h === Hv) return;
    Hv = h;
    render(at(), true);
  };
  window.addEventListener("resize", onScreen);
  window.visualViewport?.addEventListener("resize", onScreen);
  // a keyboard visit into the room while it is still being written: land where it is whole
  const onFocus = () => {
    if (w >= T.done) return;
    const position = window.scrollY + Math.max(0, naturalTop()) + 2;
    window.scrollTo({ top: position, behavior: "instant" });
    render(at(), true);
  };
  room.addEventListener("focusin", onFocus);
  return {
    kill() {
      st.kill();
      cancelAnimationFrame(again);
      pinCheck?.(); offLost(); clearScrollShift(room); pin = null;
      room.removeEventListener("focusin", onFocus);
      window.removeEventListener("resize", onScreen);
      window.visualViewport?.removeEventListener("resize", onScreen);
      cinema("projet", null);
      room.style.removeProperty("clip-path"); room.style.removeProperty("-webkit-clip-path"); room.style.removeProperty("transform");
      room.removeAttribute("data-trait-writing");
      for (const k of ["--m-cx", "--m-cy", "--m-w"]) room.style.removeProperty(k);
      tete.style.removeProperty("--trait-copy"); couture.style.removeProperty("--trait-seam"); relief.style.removeProperty("--trait-relief");
      table.removeAttribute("data-trait-retrait");
      sortants.forEach(el => el.style.removeProperty("--trait-sortie"));
      svg.remove();
    },
  };
}
