// « Le dessin se trace »: the motion of the house drawings (direction §9.11), framework-free so that the
// React components and any static page share it. One timeline per drawing:
//   strokes grouped by their order (data-o): a group draws in ≈ .42 × T with mm-out, groups overlap,
//   T = 1.2 to 2.4 s from the number of strokes; labels fade in (.45 s, mm-ui) as their line ends;
//   washes rise with their group.
// Modes: "entree" plays once when the drawing enters the viewport (a drawing already in view at mount stays
// finished unless `toujours`); "progression" is scrubbed by the owner (0 → 1); "fixe" never moves.
// Hover (fine pointers, keyboard focus): the dimension lines and the accent redraw once (.9 s).
// Reduced motion: the finished drawing, always. Labels keep 12 px on screen through --dk (ResizeObserver).
// A stroke draws through its dash (6 Dec 2026): its length is measured once per build, and only its dash offset
// moves. DrawSVG did this job before, but it re-measures a non-scaling stroke on every frame (screen matrix, box,
// length: a forced layout per stroke and per frame, ≈ 1.5 s of recalculations across La Maison under a phone's CPU),
// while that length only changes with the drawing's size, and a change of size rebuilds the timeline anyway.
import { gsap } from "../../lib/motion/gsap";
import { MQ } from "../../lib/motion/tokens";

export type ModeDessin = "entree" | "progression" | "fixe";
export type OptionsDessin = {
  mode: ModeDessin;
  /** progression: the initial progress (0 → 1). */
  progression?: number;
  /** Redraw the dimension lines and the accent on hover / focus. */
  survol?: boolean;
  /** Total time in seconds. */
  duree?: number;
  /** entree: animate even when the drawing is already in view at mount. */
  toujours?: boolean;
};
export type Pilote = {
  /** progression mode: set the progress (0 → 1). */
  progression: (p: number) => void;
  /** Draw it again from blank (entree mode, or any drawing on demand). */
  rejouer: () => void;
  detruire: () => void;
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const DASH = ["stroke-dasharray", "stroke-dashoffset"];

function nettoyer(els: Iterable<Element>) {
  for (const el of els) {
    const s = (el as SVGElement).style;
    for (const p of DASH) s.removeProperty(p);
    s.removeProperty("opacity");
    s.removeProperty("visibility");
  }
}

/** Each stroke's dash: its length where it is dashed (a non-scaling stroke, in the drawing's pixels on screen; any
 *  other, in its own units), plus 2 px so its end and round cap are always in. Reads only: call before any write. */
function longueurs(els: SVGElement[]): number[] {
  return els.map(el => {
    const g = el as SVGGeometryElement;
    if (typeof g.getTotalLength !== "function") return 0;
    let L = 0;
    try { L = g.getTotalLength(); } catch { return 0; }
    if (el.getAttribute("vector-effect") === "non-scaling-stroke") {
      const m = g.getCTM();
      if (m) L *= Math.max(Math.hypot(m.a, m.b), Math.hypot(m.c, m.d));
    }
    return L > 0 ? L + 2 : 0;
  });
}

/** A stroke ready to draw: one dash of length d, pushed out of the stroke (offset d + 1: blank) until its offset
 *  reaches 0 (whole). `r` is a getter/setter GSAP tweens directly: it writes the offset, and nothing is read back. */
function trace(el: SVGElement, d: number) {
  const s = el.style;
  let r = d + 1;
  s.strokeDasharray = `${d.toFixed(2)}px 999999px`;
  s.strokeDashoffset = `${r.toFixed(2)}px`;
  return {
    r(v?: number) {
      if (v === undefined) return r;
      r = v;
      s.strokeDashoffset = `${v.toFixed(2)}px`;
      return v;
    },
  };
}

/**
 * Labels stay inside the drawing at 12 px whatever its size: a label that would cross an edge of the viewBox slides
 * back inside (dx, dy), and a label that would then touch an earlier one hides (data-cache) rather than collide.
 * Rotated labels keep their place. Runs on every change of width and once the fonts are in.
 */
export function placerLegendes(svg: SVGSVGElement) {
  const vb = svg.viewBox.baseVal;
  if (!vb || !vb.width || svg.hasAttribute("data-petit")) return;
  const textes = Array.from(svg.querySelectorAll<SVGTextElement>("text.d-legende"));
  const marge = 2;
  const pris: { x0: number; y0: number; x1: number; y1: number }[] = [];
  for (const t of textes) { t.removeAttribute("dx"); t.removeAttribute("dy"); t.removeAttribute("data-cache"); }
  for (const t of textes) {
    let b: DOMRect;
    try { b = t.getBBox(); } catch { return; }
    if (!b.width) continue;
    let dx = 0, dy = 0;
    if (!t.hasAttribute("transform")) {
      if (b.x < marge) dx = marge - b.x; else if (b.x + b.width > vb.width - marge) dx = vb.width - marge - b.x - b.width;
      if (b.y < marge) dy = marge - b.y; else if (b.y + b.height > vb.height - marge) dy = vb.height - marge - b.y - b.height;
      if (dx) t.setAttribute("dx", dx.toFixed(1));
      if (dy) t.setAttribute("dy", dy.toFixed(1));
    }
    const r = { x0: b.x + dx, y0: b.y + dy, x1: b.x + dx + b.width, y1: b.y + dy + b.height };
    if (pris.some(q => r.x0 < q.x1 && q.x0 < r.x1 && r.y0 < q.y1 && q.y0 < r.y1)) t.setAttribute("data-cache", "");
    else pris.push(r);
  }
}

/** Arms one drawing. Returns its pilot. */
export function animerDessin(svg: SVGSVGElement, o: OptionsDessin): Pilote {
  const vb = svg.viewBox.baseVal;
  const vw = vb && vb.width ? vb.width : svg.getBoundingClientRect().width || 1;
  // labels hide under this fraction of the nominal width (PlanDessin.petit, default .5)
  const seuil = Number(svg.getAttribute("data-seuil")) || 0.5;
  let largeur = 0;
  let tl: gsap.core.Timeline | null = null;
  let p = clamp(o.progression ?? 0, 0, 1);
  const reduce = typeof window !== "undefined" && window.matchMedia(MQ.reduce).matches;
  const elements = () => Array.from(svg.querySelectorAll<SVGElement>("[data-o]"));

  const construire = () => {
    tl?.kill();
    const els = elements();
    const groupes = new Map<number, SVGElement[]>();
    for (const el of els) {
      const k = Number(el.getAttribute("data-o")) || 0;
      const g = groupes.get(k);
      if (g) g.push(el); else groupes.set(k, [el]);
    }
    const ordres = [...groupes.keys()].sort((a, b) => a - b);
    const nTraits = els.filter(e => e.tagName.toLowerCase() === "path").length;
    const T = o.duree ?? clamp(1.2 + 0.07 * nTraits, 1.2, 2.4);
    const dG = Math.max(0.5, T * 0.42);
    const pas = ordres.length > 1 ? (T - dG) / (ordres.length - 1) : 0;
    // every stroke is measured before the first write (one layout for the whole drawing, not one per stroke)
    const traits = els.filter(el => el.tagName.toLowerCase() !== "text" && !el.classList.contains("d-lavis"));
    const L = longueurs(traits);
    const dash = new Map(traits.map((el, i) => [el, L[i]]));
    const t = gsap.timeline({ paused: true });
    ordres.forEach((ordre, gi) => {
      const t0 = gi * pas;
      groupes.get(ordre)!.forEach((el, j) => {
        const at = t0 + Math.min(j * 0.05, dG * 0.3);
        if (el.tagName.toLowerCase() === "text") {
          t.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.45, ease: "mm-ui" }, at + dG * 0.6);
        } else if (el.classList.contains("d-lavis")) {
          t.fromTo(el, { opacity: 0 }, { opacity: 1, duration: dG, ease: "mm-ui" }, at);
        } else {
          const d = dash.get(el);
          if (d) t.to(trace(el, d), { r: 0, duration: dG, ease: "mm-out" }, at);
        }
      });
    });
    // trace() and fromTo draw their start at once: the drawing is blank until the playhead moves
    tl = t;
    return t;
  };

  // labels at 12 px on screen; hidden below half the nominal width
  const mesurer = () => {
    const w = svg.getBoundingClientRect().width;
    if (w <= 0) return false;
    svg.style.setProperty("--dk", (vw / w).toFixed(3));
    if (w < vw * seuil) svg.setAttribute("data-petit", ""); else svg.removeAttribute("data-petit");
    const change = Math.abs(w - largeur) > 1;
    largeur = w;
    if (change) placerLegendes(svg);
    return change;
  };
  let io: IntersectionObserver | null = null;
  let joue = false;
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => {
    const change = mesurer();
    if (!change || reduce) return;
    // non-scaling strokes change length with the drawing's size: re-measure a scrubbed drawing, and let one that
    // was playing by itself (rejouer) resume where it was instead of staying blank at its owner's last progress
    if (!tl) return;
    if (joue) { const ou = tl.progress(); const t = construire(); t.eventCallback("onComplete", fini); t.progress(ou).play(); }
    else if (o.mode === "progression") construire().progress(p);
  }) : null;
  ro?.observe(svg);
  mesurer();
  // the label widths change once the house font is in
  let vivant = true;
  if (typeof document !== "undefined" && document.fonts && document.fonts.status !== "loaded") {
    document.fonts.ready.then(() => { if (vivant) placerLegendes(svg); }, () => {});
  }

  const fini = () => { joue = false; nettoyer(elements()); tl?.kill(); tl = null; };
  const jouer = () => {
    if (!largeur && !mesurer()) return;
    joue = true;
    const t = construire();
    t.eventCallback("onComplete", fini);
    t.play(0);
  };

  if (!reduce && o.mode === "progression") {
    if (largeur) construire().progress(p);
  } else if (!reduce && o.mode === "entree" && typeof IntersectionObserver !== "undefined") {
    const r = svg.getBoundingClientRect();
    const visible = r.bottom > 0 && r.top < window.innerHeight * 0.92 && r.width > 0;
    if (!visible || o.toujours) {
      if (largeur) construire();               // blank, waiting
      io = new IntersectionObserver(entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        io?.disconnect(); io = null;
        jouer();
      }, { threshold: 0.22, rootMargin: "0px 0px -6% 0px" });
      io.observe(svg);
    }
  }

  // hover: the measures re-measure themselves
  let hote: Element | null = null;
  let survol: gsap.core.Tween | null = null;
  const onSurvol = () => {
    if (joue || (o.mode === "progression" && p < 1)) return;
    const els = Array.from(svg.querySelectorAll<SVGElement>("[data-r]"));
    if (!els.length || survol?.isActive()) return;
    const L = longueurs(els);
    const traces = els.flatMap((el, i) => (L[i] ? [trace(el, L[i])] : []));
    if (!traces.length) return;
    survol = gsap.to(traces, { r: 0, duration: 0.9, ease: "mm-out", stagger: 0.06, onComplete: () => nettoyer(els) });
  };
  if (o.survol && !reduce && window.matchMedia(MQ.fine).matches) {
    hote = svg.closest("a, button, [data-dessin-survol]") ?? svg;
    hote.addEventListener("pointerenter", onSurvol);
    hote.addEventListener("focusin", onSurvol);
  }

  return {
    progression(v: number) {
      p = clamp(v, 0, 1);
      if (reduce || o.mode !== "progression") return;
      if (!tl) { if (!largeur && !mesurer()) return; construire(); }
      tl!.progress(p);
    },
    rejouer() { if (!reduce) jouer(); },
    detruire() {
      vivant = false;
      io?.disconnect(); ro?.disconnect();
      hote?.removeEventListener("pointerenter", onSurvol);
      hote?.removeEventListener("focusin", onSurvol);
      survol?.kill(); tl?.kill();
      nettoyer(elements());
      svg.style.removeProperty("--dk");
    },
  };
}
