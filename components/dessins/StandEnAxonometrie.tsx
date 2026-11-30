// « Le stand en axonométrie »: azimuth 34°, elevation 27°, orthographic, measured on the 3D model.
// Lines from geometrie-stand.ts (hidden lines removed); values and part names from the model and the annotations json.
// The portique is the accent line (red in tone "red-accent").
import { Dessin } from "./Dessin";
import { standAxonometrie } from "./stand";
import type { DessinProps } from "./types";

export const PLAN_STAND_AXONOMETRIE = standAxonometrie();

export function StandEnAxonometrie(props: DessinProps) {
  return <Dessin plan={PLAN_STAND_AXONOMETRIE} {...props} />;
}
