// « Le dernier trait » (owner: the cinematographer pass · direction §9.23, catalogue n°4, T11). The passage from
// « Du papier à l'écran » (the white table) into the red room « Votre projet ».
//
// The Maison's brush M (the official logo letter: graphics/paths.ts LOGO_M_PATH, and the pen's line LOGO_M_TRAIT as
// the loader samples it, seuil/generique.ts GEOM) is written very large across the still white table, in pen
// order. Its ink is the red room itself: the room lies under the table's last pinned screen, held at the top of
// the viewport, and is clipped to the ink (an SVG clipPath on the room), so the lacquer, its light and its depth
// show inside the stroke. The ink weight follows the loader's rule: a hairline at the nib, the full brush weight
// behind it as the line ages (clipped by the letter's outline: the brush's thick and thin). Then the ink keeps
// soaking: every stroke thickens evenly until the strokes merge and the room fills the frame, and the clip lets go.
// It closes the film in echo of its opening (the M written in red). Under the cinema bars, act VI.
//
// One way: the room never moves on screen (it is held, then released into the scroll at the exact frame where it
// sits at the top); the camera does not move. Reduced motion: not armed (the room keeps its own edge).

import { LOGO_M_BOX, LOGO_M_PATH, LOGO_M_TRAIT_WIDTH } from "../../graphics/paths";
import { ScrollTrigger } from "../../../lib/motion";
import { GEOM } from "../seuil/generique";
import { ACTES, cinema } from "./cinema";

/** The passage's length, in svh of scroll, added at the end of the numérique's pin (Offre.tsx reads it). */
export const TRAIT_SVH = { desk: 54, phone: 48 } as const;
/** The passage, u 0 → 1: the pen writes (write), the ink soaks the frame (flood), the clip lets go (done). */
const T = { write: [0.01, 0.44], ink: 0.09, flood: [0.56, 0.92], done: 0.925, bars: [0, 0.14, 0.8, 0.96], arrive: 0.66 } as const;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const span = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
const smooth = (t: number) => { const v = clamp01(t); return v * v * (3 - 2 * v); };
/** The pen: still at both ends, a steady hand in between. */
const pen = (t: number) => t - Math.sin(2 * Math.PI * t) / (2 * Math.PI);
const f1 = (v: number) => (Math.round(v * 10) / 10).toString();

let uid = 0;

export function dernierTrait(room: HTMLElement, table: HTMLElement, o: { phone: () => boolean; onArrive: (on: boolean) => void }): { kill(): void } {
  const geom = JSON.parse(GEOM) as { line: number[] };
  const N = geom.line.length / 2;
  // when each sample of the line is written (u), from the pen's own curve
  const tAt = new Float32Array(N);
  {
    let j = 0;
    const M = 2000;
    for (let i = 0; i < N; i++) {
      const f = i / (N - 1);
      while (j < M && pen(j / M) < f) j++;
      tAt[i] = T.write[0] + (T.write[1] - T.write[0]) * (j / M);
    }
  }
  const id = `mm-trait-${++uid}`;
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("width", "0"); svg.setAttribute("height", "0");
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
  svg.innerHTML = `<defs><clipPath id="${id}-m" clipPathUnits="userSpaceOnUse"><path d="${LOGO_M_PATH}"/></clipPath>`
    + `<clipPath id="${id}" clipPathUnits="userSpaceOnUse"><path class="ecrit" clip-path="url(#${id}-m)" d="M0 0Z"/><path class="crue" d="M0 0Z"/></clipPath></defs>`;
  document.body.append(svg);
  const outline = svg.querySelector<SVGPathElement>(`#${id}-m path`)!;
  const ecrit = svg.querySelector<SVGPathElement>(".ecrit")!, crue = svg.querySelector<SVGPathElement>(".crue")!;

  // geometry: the letter's place and scale, the line in viewport px, how far the farthest point of the frame is
  let W = 1, H = 1, s = 1, full = 1, dmax = 1, L = 1;
  const X = new Float32Array(N), Y = new Float32Array(N);
  const STRIDE = 4;
  const measure = () => {
    W = window.innerWidth; H = window.innerHeight;
    const phone = o.phone();
    // Cross the prototype scene without covering its edges at the first pen stroke.
    s = phone ? (.66 * W) / LOGO_M_BOX.w : Math.min(.61 * H / LOGO_M_BOX.h, .46 * W / LOGO_M_BOX.w);
    const cx = W / 2, cy = H * (phone ? 0.5 : 0.52);
    const tx = cx - (LOGO_M_BOX.x + LOGO_M_BOX.w / 2) * s, ty = cy - (LOGO_M_BOX.y + LOGO_M_BOX.h / 2) * s;
    outline.setAttribute("transform", `matrix(${s.toFixed(5)} 0 0 ${s.toFixed(5)} ${tx.toFixed(2)} ${ty.toFixed(2)})`);
    for (let i = 0; i < N; i++) { X[i] = tx + geom.line[2 * i] * s; Y[i] = ty + geom.line[2 * i + 1] * s; }
    full = LOGO_M_TRAIT_WIDTH * 1.15 * s;
    // the flood must reach every point of the frame: the farthest one from the (strided) line
    dmax = 0;
    const step = 24;
    for (let y = 0; y <= H + step; y += step) for (let x = 0; x <= W + step; x += step) {
      let d = Infinity;
      for (let i = 0; i < N; i += STRIDE) { const dx = X[i] - x, dy = Y[i] - y, q = dx * dx + dy * dy; if (q < d) d = q; }
      dmax = Math.max(dmax, Math.sqrt(d));
    }
    dmax += step;
    L = ((o.phone() ? TRAIT_SVH.phone : TRAIT_SVH.desk) * H) / 100;
  };

  /** Round-ended trapezoids between samples and discs at each: every subpath turns the same way, so they unite. */
  const stroke = (r: (i: number) => number, stride: number, last: number, cull: boolean) => {
    let d = "";
    let pi = -1, pr = 0;
    for (let i = 0; i <= last; i += stride) {
      const ri = r(i);
      const x = X[i], y = Y[i];
      const vis = !cull || (x + ri > -4 && x - ri < W + 4 && y + ri > -4 && y - ri < H + 4);
      if (ri > 0.2 && vis) d += `M${f1(x - ri)} ${f1(y)}a${f1(ri)} ${f1(ri)} 0 1 0 ${f1(2 * ri)} 0a${f1(ri)} ${f1(ri)} 0 1 0 ${f1(-2 * ri)} 0Z`;
      if (pi >= 0 && (ri > 0.2 || pr > 0.2)) {
        const ax = X[pi], ay = Y[pi], dx = x - ax, dy = y - ay, len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        const pv = !cull || vis || (ax + pr > -4 && ax - pr < W + 4 && ay + pr > -4 && ay - pr < H + 4);
        if (pv) d += `M${f1(ax + nx * pr)} ${f1(ay + ny * pr)}L${f1(x + nx * ri)} ${f1(y + ny * ri)}L${f1(x - nx * ri)} ${f1(y - ny * ri)}L${f1(ax - nx * pr)} ${f1(ay - ny * pr)}Z`;
      }
      pi = i; pr = ri;
    }
    return d || "M0 0Z";
  };

  let u = -1, clipOn = "", arrived = false;
  const editing = () => room.contains(document.activeElement);
  const setClip = (v: string) => { if (v === clipOn) return; clipOn = v; room.style.clipPath = v; room.style.setProperty("-webkit-clip-path", v); };
  const render = (v: number, refreshed = false) => {
    // At the clamped ends the finished room can still be translated
    // while it lands, but an unchanged animation pose needs no SVG writes.
    if (!refreshed && v === u && v < T.done) return;
    u = v;
    // Once a visitor enters the form, keep the complete writing surface
    // accessible even while a viewport resize or keyboard moves the page.
    if (editing() && v < T.done) v = 1;
    // The dry impression appears with the flood; the same beat draws the
    // real rule under the heading, not a second overlay or scroll stop.
    if (v > 0 && v < T.done) {
      room.style.setProperty("--trait-seam", smooth(span(v, 0.74, T.done)).toFixed(3));
      room.style.setProperty("--trait-relief", smooth(span(v, 0.59, 0.85)).toFixed(3));
    } else {
      room.style.removeProperty("--trait-seam");
      room.style.removeProperty("--trait-relief");
    }
    // the room under the table: hidden before, held at the top while the pen writes, released at the end
    const natural = naturalTop();
    const writing = v > 0 && v < T.done;
    room.toggleAttribute("data-trait-writing", writing);
    // Keep the monogram solid until the lacquer reads as a room. Otherwise
    // white form fields cut back through the ink while only the letter fits.
    if (writing) room.style.setProperty("--trait-copy", f1(smooth(span(v, 0.72, 0.88))));
    else room.style.removeProperty("--trait-copy");
    table.toggleAttribute("data-trait-paper", v > 0 && v < 1);
    if (v <= 0) { setClip("inset(50%)"); room.style.transform = ""; }
    else if (v >= T.done) { setClip(""); room.style.transform = natural > 0.5 ? `translate3d(0, ${(-natural).toFixed(2)}px, 0)` : ""; }
    else {
      room.style.transform = natural > 0.5 ? `translate3d(0, ${(-natural).toFixed(2)}px, 0)` : "";
      const now = v;
      const nib = pen(span(now, T.write[0], T.write[1])) * (N - 1);
      const last = Math.min(N - 1, Math.floor(nib));
      const age = (i: number) => smooth((now - tAt[i]) / T.ink);
      const hair = 0.8;
      ecrit.setAttribute("d", last < 1 ? "M0 0Z" : stroke(i => Math.max(hair, (full / 2) * age(i)), 1, last, true));
      const F = span(now, T.flood[0], T.flood[1]), Fe = F * F * (3 - 2 * F);
      crue.setAttribute("d", Fe <= 0 || last < 1 ? "M0 0Z" : stroke(i => Fe * (dmax + 6) * age(i), STRIDE, last, false));
      setClip(`url(#${id})`);
    }
    // (phones: the room's chips reach the thin bottom bar as the ink floods: the bars leave while the pen writes)
    const out = o.phone() ? [0.48, 0.6] : [T.bars[2], T.bars[3]];
    const bars = Math.min(span(v, T.bars[0], T.bars[1]), 1 - span(v, out[0], out[1]));
    cinema("projet", v > 0 && v < 1 && bars > 0 ? { on: bars, act: ACTES.projet, progress: v } : null);
    const arrive = v >= T.arrive;
    if (arrive !== arrived) { if (arrive || v < 0.5) { arrived = arrive; o.onArrive(arrive); } }
  };
  // the room's natural top in the viewport (offsets ignore its transform): the table's bottom minus the overlap
  let overlap = 0;
  const naturalTop = () => table.getBoundingClientRect().bottom - overlap;
  const at = () => clamp01(1 - naturalTop() / L);
  const st = ScrollTrigger.create({
    trigger: table, start: "top bottom", end: "bottom top", invalidateOnRefresh: true,
    onRefresh: () => { overlap = table.offsetTop + table.offsetHeight - room.offsetTop; measure(); render(at(), true); },
    onUpdate: () => render(at()),
    onLeave: () => render(at()), onLeaveBack: () => render(at()),
  });
  overlap = table.offsetTop + table.offsetHeight - room.offsetTop;
  measure();
  render(at());
  // a keyboard visit into the room while it is still being written: land where it is whole
  const onFocus = () => {
    if (u >= T.done) return;
    const position = window.scrollY + Math.max(0, naturalTop()) + 2;
    window.scrollTo({ top: position, behavior: "instant" });
    render(at(), true);
  };
  room.addEventListener("focusin", onFocus);
  return {
    kill() {
      st.kill();
      room.removeEventListener("focusin", onFocus);
      cinema("projet", null);
      room.style.removeProperty("clip-path"); room.style.removeProperty("-webkit-clip-path"); room.style.removeProperty("transform");
      room.removeAttribute("data-trait-writing"); room.style.removeProperty("--trait-copy");
      room.style.removeProperty("--trait-seam"); room.style.removeProperty("--trait-relief");
      table.removeAttribute("data-trait-paper");
      svg.remove();
    },
  };
}
