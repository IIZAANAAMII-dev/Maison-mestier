// « Le relevé »: the frame of the three études' sketches (direction §9.11, « the photo revealed over its sketch »).
// Each sketch is traced on its study's photograph (public/images/v4/<étude>.webp, 2560 × 1920) in the photograph's
// own frame: 480 × 360 units, one unit = 5,33 photograph pixels. Laid in the same 4:3 box as the photograph
// (object-fit: cover on a 4:3 box, or the cover image's own box), every line meets the edge it was traced from,
// so a photograph can wipe over its sketch and continue it.
import { courbe, type Pt } from "./outils";

export const RELEVE = { w: 480, h: 360, source: [2560, 1920] } as const;

/** A deckled paper edge (« papier à la cuve »): a fine wave of `amp` units every `pas` units along a → b. */
export function barbes(a: Pt, b: Pt, amp = 0.45, pas = 4.4) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(2, Math.round(L / (pas / 2)));
  const u: Pt = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], nrm: Pt = [-u[1], u[0]];
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, o = i === 0 || i === n ? 0 : (i % 2 ? amp : -amp);
    pts.push([a[0] + (b[0] - a[0]) * t + nrm[0] * o, a[1] + (b[1] - a[1]) * t + nrm[1] * o]);
  }
  return courbe(pts);
}
