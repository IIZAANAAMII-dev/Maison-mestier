// The house M for the drawings: its filled outline (M_PATH) and its pen stroke (M_TRAIT) from
// components/graphics/paths.ts, placed by the box of the outline itself (measured: x 202,3 → 2013,5,
// y 132 → 1517,25 in the M's units), so a drawing can set the M by its centre and its height.
import { M_PATH, M_TRAIT, M_WIDE } from "../graphics/paths";
import { transformer, type Pt } from "./outils";

const BOX = { x0: 202.34, y0: 132, x1: 2013.5, y1: 1517.25 } as const;

/** The pen's turning points along M_TRAIT (start, top, bottom, top, bottom), in the M's units. */
export const M_TOURS: readonly Pt[] = [[278, 1444], [1310, 197], [775, 1243], [1965, 184], [1294, 1265]];

export function mDans(cx: number, cy: number, hauteur: number) {
  const k = hauteur / (BOX.y1 - BOX.y0);
  const tx = cx - ((BOX.x0 + BOX.x1) / 2) * k, ty = cy - ((BOX.y0 + BOX.y1) / 2) * k;
  const point = ([x, y]: Pt): Pt => [x * k + tx, y * k + ty];
  return {
    contour: transformer(M_PATH, k, tx, ty),
    trait: transformer(M_TRAIT, k, tx, ty),
    largeur: (BOX.x1 - BOX.x0) * k,
    k, point,
    /** The widest point of the ink and its radius (M_WIDE), placed. */
    large: { c: point([M_WIDE.x, M_WIDE.y]), r: M_WIDE.r * k },
  };
}
