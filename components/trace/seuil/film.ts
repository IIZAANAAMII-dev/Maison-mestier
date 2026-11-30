// « Le seuil » → « Replier »: the score of the stand film as data (owner: seuil · direction §4.2, §2.10, §9.7–§9.9).
// Pure maths, no DOM: keyframes per plane, the light keys, the copy windows and the replier mappings.
// p ∈ [0, 1] is the progress of the sticky stage (600 svh desktop, 460 svh mobile).
//
// The story (§9.8 « Un projet, trois gestes. »): the house receives you (the red room), the light rises, the title of
// the method comes into focus, then its three gestures, each on the stand itself: 01 Écouter (the stand in focus),
// 02 Donner forme (the stand drawn), 03 Faire vivre (the stand built, then turning towards you), and the stand folds
// into the window of the first atelier.

export type Keys = readonly (readonly [number, number])[];
export type Ease = (t: number) => number;

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const span = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** A window [in0, in1] → [out0, out1]: 0 → 1 → 0, linear on the scroll. */
export const win = (p: number, w: readonly [number, number, number, number]) => span(p, w[0], w[1]) * (1 - span(p, w[2], w[3]));

/** Piecewise interpolation of keyframes; `ease` shapes each segment (geometry: mm-glide; parallax: linear). */
export function track(keys: Keys, p: number, ease?: Ease): number {
  if (p <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [p1, v1] = keys[i];
    if (p <= p1) {
      const [p0, v0] = keys[i - 1];
      const t = p1 === p0 ? 1 : (p - p0) / (p1 - p0);
      return mix(v0, v1, ease ? ease(t) : t);
    }
  }
  return keys[keys.length - 1][1];
}

/** The beats (direction §4.2, retimed): the light change keeps 120 svh with its hold; the focus beat carries the
 *  title of the method and its first gesture. */
export const BEAT = {
  seuil: [0, 0.16], lumiere: [0.16, 0.4], point: [0.4, 0.6], trait: [0.6, 0.745], jourJ: [0.745, 0.88], replier: [0.88, 1],
} as const;

/** Explicit plane values (direction §4.2.1–§4.2.5). Mobile halves the fond amplitudes and has its own sujet keys.
 *  From « Du premier trait » on, the sujet is placed by the film (the stand whole, clear of the copy: `FIT`). */
export const PLANES = {
  fond: {
    y: [[0, 0], [0.16, -40], [0.4, -52], [0.6, -58], [0.745, -62], [0.88, -64]] as Keys,
    s: [[0, 1], [0.16, 1.02], [0.4, 1.025], [0.6, 1.03], [0.745, 1.04], [0.88, 1.05]] as Keys,
  },
  mast: {
    y: [[0, 0], [0.16, -120]] as Keys,
    o: [[0.02, 1], [0.12, 0]] as Keys,
  },
  sujet: {
    /** p 0 → .16 as directed: the camera moves in and the stand passes in front of the masthead; then a slow creep
     *  keeps it alive through the light and the reading beat. */
    y: [[0, 0], [0.16, -150], [0.4, -170], [0.6, -166]] as Keys,
    s: [[0, 1], [0.16, 1.08], [0.4, 1.085], [0.6, 1.09]] as Keys,
    /** phones: the stand settles to the middle of the screen once the masthead and the hero copy have gone (no
     *  top-heavy frame with half a screen of empty floor), then the film lifts it into the top floor (`FIT`). */
    sMobile: [[0, 1], [0.16, 1.04], [0.4, 1.045], [0.6, 1.05]] as Keys,
    yMobile: [[0, 0], [0.16, 64], [0.4, 72], [0.6, 68]] as Keys,
  },
  /** the handrail (P+2.5): from +55 vh to −45 vh over p .02 → .30, in vh */
  avant: {
    y: [[0.02, 55], [0.3, -45]] as Keys,
    o: [[0.02, 0], [0.0368, 1], [0.255, 1], [0.3, 0]] as Keys,
  },
} as const;

/** From the first gesture to « Replier »: while the stand is still out of focus, the camera settles it beside the copy,
 *  whole (.47 → .545, mm-glide); then a 2 % push keeps the frame alive until the fold. `push` is about its centre. */
export const FIT = { from: 0.47, to: 0.545, push: [[0.545, 1], [0.88, 1.02]] as Keys } as const;

/** Light keys: weights of rouge, aube, matin, jour (sum 1). Four real rigs of one sunrise, each crossfade between
 *  neighbours (a short, near-linear step), then the hold. Missing keys are skipped. */
export function lightWeights(p: number, glide: Ease, has = { aube: true, matin: true }) {
  const steps: [string, number, number][] = [];
  const keys = ["rouge", ...(has.aube ? ["aube"] : []), ...(has.matin ? ["matin"] : []), "jour"];
  const a = 0.16, b = 0.37, n = keys.length - 1;
  for (let i = 0; i < n; i++) steps.push([keys[i + 1], a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n]);
  const w: Record<"rouge" | "aube" | "matin" | "jour", number> = { rouge: 1, aube: 0, matin: 0, jour: 0 };
  let cur = "rouge";
  for (const [next, s0, s1] of steps) {
    const t = glide(span(p, s0, s1));
    if (t <= 0) break;
    w[cur as keyof typeof w] = 1 - t;
    w[next as keyof typeof w] = t;
    if (t < 1) break;
    w[cur as keyof typeof w] = 0;
    cur = next;
  }
  return w;
}

/** « Mettre au point »: jour → flou over .40 → .43, back over .57 → .60; the haze follows (0 → .38). */
export function focusPull(p: number, glide: Ease) {
  const inn = glide(span(p, 0.4, 0.43));
  const out = glide(span(p, 0.57, 0.6));
  const f = inn * (1 - out);
  return { flou: f, haze: 0.38 * f };
}

/** The wipes: built → drawing top-down (.60 → .64); drawing → built from the floor up (.745 → .80). 0..1 each. */
export function wipes(p: number, glide: Ease) {
  return { away: glide(span(p, 0.6, 0.64)), build: glide(span(p, 0.745, 0.8)) };
}

/** « Le stand tourne »: the turntable frames, t ∈ [0, 1] (mm-glide), from the built stand to the fold's end. */
export const TURN = [0.8, 0.975] as const;

/** Copy windows. The lines resolve on their own clock at `on`; the container is scrubbed by `fade` (in, in, out,
 *  out), so two steps can never be on screen together and nothing is left in the docking window. */
export const COPY = {
  hero: [0, 0.015],
  steps: [
    { on: [0.497, 0.56], fade: [0.49, 0.503, 0.553, 0.568] },
    { on: [0.645, 0.72], fade: [0.638, 0.652, 0.714, 0.73] },
    { on: [0.778, 0.855], fade: [0.771, 0.785, 0.848, 0.864] },
  ],
} as const;

/** The title of the method (the one lit line, scrubbed): container in .40 → .413 (with the focus pull), words
 *  .41 → .452, held whole to .476, out .476 → .489 (step 1 enters at .49: one text at a time). The held stretch is
 *  ≈ 150 px of thumb travel on a phone, so a reading scroll never meets it only half lit. */
export function title(p: number) {
  const words = span(p, 0.41, 0.452);
  const inn = span(p, 0.4, 0.413);
  const out = span(p, 0.476, 0.489);
  const small = span(p, 0.432, 0.452);
  return { words, opacity: inn * (1 - out), y: -32 * out, small: small * (1 - out) };
}

/** Annotations: dimension lines draw .65 → .69, part labels .67 → .70, all fade .72 → .74. */
export function annotations(p: number) {
  return { cotes: span(p, 0.65, 0.69), reperes: span(p, 0.67, 0.7), fade: 1 - span(p, 0.72, 0.74) };
}

/** Chapter rail: the three gestures, visible .40 → .87 (fades over .02), the current one and its fill. */
export const CHAPTERS: [number, number][] = [[0.4, 0.6], [0.6, 0.745], [0.745, 0.88]];
export function rail(p: number) {
  const o = span(p, 0.4, 0.42) * (1 - span(p, 0.85, 0.87));
  let current = 0;
  CHAPTERS.forEach(([a], i) => { if (p >= a) current = i; });
  const fill = CHAPTERS.map(([a, b]) => span(p, a, b));
  return { o, current, fill };
}

/** « Aller aux ateliers »: the shortcut for hurried visitors, after the first beat, until the fold. */
export const SHORTCUT = [0.15, 0.17, 0.85, 0.87] as const;

/** The header turns ink from the frame the room behind it passes 50 % luminance. */
export const TONE_AT = 0.258;

/** The anchors of the hash API (#maison, #montage): composed stills inside their chapters. */
export const ANCHORS = { ecouter: 0.53, maison: 0.685, montage: 0.82 } as const;

/* ── Affine maps: screen = s · X + (x, y), X in the stage's rest coordinates ───────────────────────────── */
export type Affine = { s: number; x: number; y: number };
export const IDENTITY: Affine = { s: 1, x: 0, y: 0 };
export type Rect = { x: number; y: number; w: number; h: number };

/** Scale s about point a, then offset by (ox, oy). */
export const about = (s: number, ax: number, ay: number, ox = 0, oy = 0): Affine => ({ s, x: (1 - s) * ax + ox, y: (1 - s) * ay + oy });
/** b ∘ a: first a, then b. */
export const compose = (b: Affine, a: Affine): Affine => ({ s: b.s * a.s, x: b.s * a.x + b.x, y: b.s * a.y + b.y });
/** Interpolates two maps (scale in log space, so a zoom feels constant). */
export function lerpAffine(a: Affine, b: Affine, t: number): Affine {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const s = Math.exp(mix(Math.log(a.s), Math.log(b.s), t));
  return { s, x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) };
}
export const applyRect = (m: Affine, r: Rect): Rect => ({ x: m.s * r.x + m.x, y: m.s * r.y + m.y, w: m.s * r.w, h: m.s * r.h });
export const lerpRect = (a: Rect, b: Rect, t: number): Rect => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), w: mix(a.w, b.w, t), h: mix(a.h, b.h, t) });

/** The map that cover-fits a W × H stage into rect r (the window folding: the content travels with it). */
export function coverInto(W: number, H: number, r: Rect): Affine {
  const s = Math.max(r.w / W, r.h / H);
  return { s, x: r.x + (r.w - W * s) / 2, y: r.y + (r.h - H * s) / 2 };
}
/** The map that places box b (rest coordinates) whole and centred in r, with `air` on each side. */
export function fitInto(b: Rect, r: Rect, air = 0.08): Affine {
  const s = Math.min((r.w * (1 - 2 * air)) / b.w, (r.h * (1 - 2 * air)) / b.h);
  return { s, x: r.x + r.w / 2 - s * (b.x + b.w / 2), y: r.y + r.h / 2 - s * (b.y + b.h / 2) };
}
/** The map that places box b in region r: as large as fits (≤ maxS), centred in r. */
export function placeIn(b: Rect, r: Rect, maxS: number): Affine {
  const s = Math.min(maxS, r.w / b.w, r.h / b.h);
  return { s, x: r.x + r.w / 2 - s * (b.x + b.w / 2), y: r.y + r.h / 2 - s * (b.y + b.h / 2) };
}
/** A rect of aspect a that covers r, centred. */
export function coverRect(a: number, r: Rect): Rect {
  const w = Math.max(r.w, r.h * a), h = w / a;
  return { x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h };
}

