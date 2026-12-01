// Geste 02 « Donner forme. »: a pencil, and its line: loose at first, it straightens and closes into the plan of
// the stand (the plinth's continuous corners, the wall, the counter; the portique overhead, dashed).
// The pencil's line is the accent.
import { Dessin } from "./Dessin";
import { courbe, Planche, pointilles, poly, rect, type Pt } from "./outils";
import type { DessinProps, PlanDessin } from "./types";

function plan(): PlanDessin {
  const p = new Planche();
  // the pencil, its point where the line begins
  const T: Pt = [14, 98], d: Pt = [-0.36, 0.93], n: Pt = [0.93 * 3, 0.36 * 3];
  const B: Pt = [T[0] + d[0] * 7, T[1] + d[1] * 7], E: Pt = [B[0] + d[0] * 13, B[1] + d[1] * 13];
  const add = (a: Pt, b: Pt, k: number): Pt => [a[0] + b[0] * k, a[1] + b[1] * k];
  p.t(poly([add(B, n, 1), T, add(B, n, -1)]) + poly([add(B, n, 1), add(E, n, 1), add(E, n, -1), add(B, n, -1)]), "trait", 0);
  // the line: loose, then the plinth (x 56 → 148, y 22 → 78, radius 12)
  const libre = courbe([T, [20, 92], [27, 97], [33, 88], [41, 91], [48, 81], [56, 70]]);
  const r = 12;
  const plinthe = `L56 ${22 + r}A${r} ${r} 0 0 1 ${56 + r} 22H${148 - r}A${r} ${r} 0 0 1 148 ${22 + r}V${78 - r}A${r} ${r} 0 0 1 ${148 - r} 78H${56 + r}A${r} ${r} 0 0 1 56 ${78 - r}Z`;
  p.t(libre + plinthe, "accent", 1, true);
  // inside: the wall, the counter, the portique overhead
  p.t(rect(76, 30, 54, 3, 1) + rect(72, 56, 26, 8, 1.5), "fin", 2);
  p.t(pointilles([[62, 66], [70, 58], [90, 52], [118, 46], [134, 40], [142, 30]], 3, 2.5), "guide", 3);
  return {
    id: "geste-donner-forme", w: 160, h: 120,
    label: "Donner forme : le trait d’un crayon se redresse et devient le plan du stand.",
    traits: p.traits, legendes: p.legendes,
  };
}

export const PLAN_GESTE_DONNER_FORME = plan();

export function GesteDonnerForme(props: DessinProps) {
  return <Dessin plan={PLAN_GESTE_DONNER_FORME} {...props} />;
}
