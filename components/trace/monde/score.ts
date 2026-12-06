// « Le relevé »: the score of the passage from « Faire impression. » to « Faire vivre. » (direction §9.13.1, judges'
// fixes included). Pure data and maths, no DOM, no three: the film (SequenceMotion) and the survey (releve.ts) read
// the same numbers, and the plate fallback plays the same beats.
//
// p ∈ [0, 1] is the progress of the sticky stage: 700 svh desktop (600 of travel), 540 phones. The direction writes
// the beats in svh of desktop travel; `sv` turns them into p (p = svh ÷ 600). « Le stand tourne » and « Replier »
// keep their own score from p .80 (seuil/film.ts TURN, the fold at .88).
//
//   hero 0–40 · dissolve 40–100 · title 100–160 · 01 Écouter 160–236 · the survey condenses 236–262 · 02 Donner
//   forme 262–350 · daylight 350–410 · 03 Faire vivre 410–480 · (« Le stand tourne » 480–528 · « Replier » 528–600)
//
// Client review, §9.21 A: there is NO dive into the stand any more (the « pass through the portique » is removed),
// and the camera never makes a round trip. The world's camera is the hero's, still, from the first frame to the last
// (so the points, the drawing and the plates register at every p); the one move of the film is the frame's: a slow
// pull-back and slide from the full stage to the stand's place beside the copy (SequenceMotion `frameMap`), in one
// direction: the stand's apparent size never grows. « Écouter » → « Donner forme » happens in place: the survey's
// points travel onto the stand's edges and condense into the drawing.

import { clamp01, span, win } from "../seuil/film";

/** svh of desktop travel → p. */
export const sv = (svh: number) => svh / 600;
type W4 = readonly [number, number, number, number];
type W2 = readonly [number, number];
const w2 = (a: number, b: number): W2 => [sv(a), sv(b)];
const w4 = (a: number, b: number, c: number, d: number): W4 => [sv(a), sv(b), sv(c), sv(d)];

export const SCORE = {
  /** the hero line and actions leave on their own clock past this point (the five-second test holds until then) */
  heroCopy: sv(12),
  /** « Faire impression. » rises and fades, never sliced (§4.2.1) */
  mast: w2(40, 74),
  /** the red room goes down to the graphite night (a dimmer over --night: rouge fond opacity) */
  lightsDown: w2(44, 100),
  /** the scan front: one soft line crosses the stand (≈ .06 p); behind it the pixels lift into their points */
  front: w2(46, 84),
  /** the camera starts to move (2–3°) as the front passes */
  turn0: w2(52, 104),
  /** points cool from the photograph's colours to the scan's ivory; the portique to --maison-signal */
  scanColour: w2(70, 112),
  /** « Un projet, trois gestes. » in the masthead's place */
  /* (it leaves on its own clock from 148: gone before the stand starts toward the column at 164) */
  title: w2(104, 148),
  /** the lacquer of the portique keeps the Maison's red through the survey (the hologram's one colour: the plot
   *  outline under it is drawn in the same red, they read as one thing); it leaves as the points condense */
  portiqueRed: w4(70, 108, 238, 262),
  /** 01 Écouter: the scanner crosses the hall once; behind it floor, aisles and columns */
  scan: w2(174, 232),
  scanBand: w4(172, 180, 224, 236),
  /* (the hall and the stand's hidden faces come up while the stand travels to its place beside the copy, 148–198
     in SequenceMotion `frameMap`: the cloud recomposes with it, never in a 10 svh burst a pose snap turns into a flash) */
  hall: w4(170, 196, 240, 266),
  plot: w4(188, 224, 240, 262),
  ghost: w2(156, 196),
  /** « Écouter » → « Donner forme », in place (§9.21 A): the survey's points travel onto the stand's edges and
   *  condense into the drawing; the stand's own cloud gives way as they arrive (`standOut`) */
  cond: w2(236, 288),
  condA: w4(236, 250, 292, 322),
  standOut: w2(248, 292),
  /** 02 Donner forme: the pen draws from the floor up, then the details, the hidden lines, the cotes */
  draw: w2(252, 316),
  detail: w2(280, 330),
  hidden: w4(296, 326, 380, 400),
  cotes: w4(304, 330, 352, 364),
  /** daylight: the house fold sweeps the jour fond up from the floor (no gradient); the jour sujet builds on the
   *  drawing's pixels from the floor up */
  rise: w2(350, 410),
  build: w2(372, 420),
  linesOut: w2(398, 426),
  /** the column (numerals and progress line) and the copy: 03 is present from the fold's start, gone from .86 */
  /* (« Faire vivre » stays until the stand has nearly finished turning: it leaves just before « Replier » at .88,
     so the stand is never long alone in the frame) */
  column: w4(180, 192, 510, 522),
  /* (« Écouter » leaves from 222: the survey then condenses with no copy beside it; « Donner forme » arrives as
     the first strokes are drawn) */
  steps: [w4(182, 192, 222, 230),w4(262, 272, 340, 350), w4(352, 362, 510, 522)] as const,
  /** the gesture being read (numerals, mm:chapter): Écouter, Donner forme, Faire vivre */
  chapters: [w2(160, 262), w2(262, 350), w2(350, 528)] as const,
  /** the progress line runs continuously through the three gestures */
  progress: w2(174, 522),
  /** « Aller aux ateliers » for hurried visitors */
  /* (it arrives once the film has resumed under « La Maison », homeReel.ts FILM_RESUME = sv(46): while the sheet
     covers the stand the film holds at that point, and the link, above the sheet, must not show through it) */
  shortcut: [sv(48), sv(60), 0.85, 0.87] as W4,
  /** the frame settles from « Écouter »'s placement to « Faire vivre »'s (beside the copy) while the survey condenses */
  fit: w2(236, 272),
  /** the one move of the film (§9.21 A): a slow pull-back, a few percent in all, from the title to « Faire vivre » */
  pull: w2(100, 480),
} as const;

/** « Replier » (p, not svh): the film's window folds into the first card of the ateliers. `from` → 1 is the fold;
 *  the edge that faces the ateliers' copy leads and has cleared it by `lead`. The stand's plan draws itself in the
 *  place « Faire vivre » has left (`planIn`, `plan`: its strokes), rides up with the page from `from`, and is gone
 *  before the landing (`planOut`). Phones (`planM`): it draws on the page the window's top edge uncovers. */
export const REPLI = {
  from: 0.88, lead: 0.92,
  planIn: [0.868, 0.878] as W2, plan: [0.872, 0.928] as W2, planM: [0.893, 0.945] as W2, planOut: [0.955, 0.985] as W2,
} as const;

/** The hash anchors (#ecouter, #maison, #montage): composed stills inside their chapters. */
export const ANCHORS_RELEVE = { ecouter: sv(204), maison: sv(326), montage: sv(456) } as const;

/** The header ground through the passage: the red room, the night of the survey, then the day (once the fold's edge
 *  has passed behind the header: `edgeY` is the fold's edge on screen, in px from the top, or null before it rises). */
export function groundAt(p: number, edgeY: number | null, headerY = 36): "laque" | "nuit" | "jour" {
  if (p < sv(72)) return "laque";
  if (p >= SCORE.rise[1] || (edgeY !== null && edgeY < headerY)) return "jour";
  return "nuit";
}

/** Which copy block the passage asks for: hero, title, s0, s1, s2 or none (one block at a time). */
export function copyAt(p: number): "hero" | "title" | "s0" | "s1" | "s2" | null {
  if (p < SCORE.heroCopy) return "hero";
  if (p >= SCORE.title[0] && p < SCORE.title[1]) return "title";
  for (let i = 0; i < 3; i++) { const w = SCORE.steps[i]; if (p >= w[0] && p < w[3]) return (`s${i}`) as "s0" | "s1" | "s2"; }
  return null;
}

/** The gesture being read (0, 1, 2) or -1 outside the three. */
export function chapterAt(p: number) {
  for (let i = 0; i < 3; i++) { const [a, b] = SCORE.chapters[i]; if (p >= a && p < b) return i; }
  return -1;
}

/** The fold: 0 before it starts, 1 once the day has risen (mm-glide is applied by the caller). */
export const riseAt = (p: number) => span(p, SCORE.rise[0], SCORE.rise[1]);
export const buildAt = (p: number) => span(p, SCORE.build[0], SCORE.build[1]);

/** The house fold (§9.15) as a mask edge: the fraction of the frame height (from the bottom) the day has reached, and
 *  the feather (≤ 12 % of the height, §9.13.1). `r` is the glided progress. */
export function foldEdge(r: number) {
  const feather = 0.11;
  return { edge: r * (1 + feather) - feather / 2, feather };
}

/* ── The plates' frame and the scan front (plate pixels) ─────────────────────────────────────────────────── */

/** The frame of the plates (with its overscan) and the stand's box in it, per camera (annotations-{l,p}.json). */
export const PLATE_GEO = {
  l: { frame: [3168, 1980] as const, standBox: [678, 567, 2543, 1559] as const },
  p: { frame: [1264, 2734] as const, standBox: [117, 974, 1147, 1596] as const },
};
export type Orientation = keyof typeof PLATE_GEO;
/** The scan front: a line tilted 8° from vertical sweeping left → right across the stand's box. The CSS mask of the
 *  DOM plate uses the same line (linear-gradient at FRONT_DEG, position frontT), so photograph and points agree. */
export const FRONT_DEG = 98;
export const FRONT_DIR: readonly [number, number] = [Math.sin((FRONT_DEG * Math.PI) / 180), -Math.cos((FRONT_DEG * Math.PI) / 180)]; // y down
const sOf = (o: Orientation, x: number, y: number) => {
  const [W, H] = PLATE_GEO[o].frame;
  return (x - W / 2) * FRONT_DIR[0] + (y - H / 2) * FRONT_DIR[1];
};
/** The front at t ∈ [0, 1] (plate px along the sweep, from the frame's centre): from just before the stand to just after. */
export function frontS(o: Orientation, t: number) {
  const b = PLATE_GEO[o].standBox;
  const s = [sOf(o, b[0], b[1]), sOf(o, b[2], b[1]), sOf(o, b[0], b[3]), sOf(o, b[2], b[3])];
  const lo = Math.min(...s) - 40, hi = Math.max(...s) + 40;
  return lo + (hi - lo) * t;
}
/** The front as a CSS mask position on the plate (percent of the linear-gradient line at FRONT_DEG). */
export function frontT(o: Orientation, t: number) {
  const [W, H] = PLATE_GEO[o].frame, a = (FRONT_DEG * Math.PI) / 180;
  const L = Math.abs(W * Math.sin(a)) + Math.abs(H * Math.cos(a));
  return ((frontS(o, t) + L / 2) / L) * 100;
}

/** Values the survey needs at p (all 0..1). The GL half reads them; the plate fallback reads a few. */
export function surveyAt(p: number) {
  const s = SCORE;
  return {
    front: span(p, s.front[0], s.front[1]),
    scanCol: span(p, s.scanColour[0], s.scanColour[1]),
    portiqueRed: win(p, s.portiqueRed),
    scan: span(p, s.scan[0], s.scan[1]),
    band: win(p, s.scanBand),
    hall: win(p, s.hall),
    plot: span(p, s.plot[0], s.plot[1]) * (1 - span(p, s.plot[2], s.plot[3])),
    plotDraw: span(p, s.plot[0], s.plot[1]),
    ghost: span(p, s.ghost[0], s.ghost[1]),
    cond: span(p, s.cond[0], s.cond[1]),
    standOut: span(p, s.standOut[0], s.standOut[1]),
    condA: win(p, s.condA),
    draw: span(p, s.draw[0], s.draw[1]),
    detail: span(p, s.detail[0], s.detail[1]),
    hidden: win(p, s.hidden),
    cotes: span(p, s.cotes[0], s.cotes[1]),
    cotesO: 1 - span(p, s.cotes[2], s.cotes[3]),
    rise: riseAt(p),
    build: buildAt(p),
    lines: 1 - span(p, s.linesOut[0], s.linesOut[1]),
    // the survey's faint shimmer: only while it is a survey (never at rest on the drawing or the built stand)
    shimmer: win(p, [sv(90), sv(120), sv(240), sv(262)]),
    // the hologram on the night: its glow (the additive halo) from the moment the points cool to ivory until they
    // condense onto the drawing
    halo: span(p, s.scanColour[0], s.scanColour[1]) * (1 - span(p, sv(238), sv(268))),
  };
}
export type Survey = ReturnType<typeof surveyAt>;
export { clamp01, span, win };
