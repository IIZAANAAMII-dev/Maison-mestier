// « Le stand en plan »: a horizontal section at 0,90 m above the stand floor, measured on the 3D model.
// Lines from geometrie-stand.ts (hidden lines removed); values and part names from the model and the annotations json.
// The portique is the accent line (red in tone "red-accent").
import { Dessin } from "./Dessin";
import { standPlan } from "./stand";
import type { DessinProps } from "./types";

export const PLAN_STAND_PLAN = standPlan();

export function StandEnPlan(props: DessinProps) {
  return <Dessin plan={PLAN_STAND_PLAN} {...props} />;
}
