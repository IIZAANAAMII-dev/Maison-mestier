// A library plan with its label coordinates rounded to .01 (owner: integ-pages). The library rounds its strokes to
// .1 (outils.ts n()) but not its labels' x and y, which some drawings compute with sin/cos (HuitAteliersUnInterlocuteur):
// the server and the browser then disagree in the 15th digit and React reports a hydration mismatch. Same drawing,
// same pixels, stable markup. Remove once the library rounds Planche.l() itself (requested from the lead).
import type { PlanDessin } from "../../components/dessins/types";

const r = (v: number) => Math.round(v * 100) / 100;

export function planStable(plan: PlanDessin): PlanDessin {
  return { ...plan, legendes: plan.legendes.map(l => ({ ...l, x: r(l.x), y: r(l.y) })) };
}
