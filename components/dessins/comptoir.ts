// The counter's face, drawn by hand from its true dimensions (STAND_COMPTOIR = COUNTER of stand-v4.ts):
// lacquer top with its overhang, the body, the recessed toe, the half-round reeds (cannelures, 14 mm radius at a
// 32 mm pitch, wrapping the front on both sides of the smooth central band), the niche and the relief M.
import { STAND_COMPTOIR as C } from "./geometrie-stand";
import { mDans } from "./monogramme";
import { ligne, poly, rect } from "./outils";

/** Front elevation of the counter, centred on cx, standing on floorY, at s units per metre.
 *  `every` keeps one reed in n (1 = all reeds; the draftsman may lighten a small drawing). */
export function comptoirFace(cx: number, floorY: number, s: number, every = 1) {
  const Y = (m: number) => floorY - m * s;
  const X = (m: number) => cx + m * s;
  const hw = C.w / 2;
  const yb = C.toe, yt = C.h - C.top;
  // lacquer top (12 mm overhang, 8 mm edge radius)
  const plateau = rect(X(-hw - C.overhang), Y(C.h), (C.w + 2 * C.overhang) * s, C.top * s, C.edge * s);
  // body: its two sides and its foot line (its top is under the lacquer)
  const corps = ligne([X(-hw), Y(yt)], [X(-hw), Y(yb)]) + ligne([X(-hw), Y(yb)], [X(hw), Y(yb)]) + ligne([X(hw), Y(yb)], [X(hw), Y(yt)]);
  // recessed toe (36 mm high, 50 mm in)
  const retrait = poly([[X(-hw + C.toeInset), Y(yb)], [X(-hw + C.toeInset), Y(0)], [X(hw - C.toeInset), Y(0)], [X(hw - C.toeInset), Y(yb)]]);
  // the smooth central band (the reeds' full height) and the niche holding the M
  const R = C.reed, P = C.panel;
  const ya = yb + R.bottom - R.r, yz = yt - R.top + R.r;
  const bw = P.w + 2 * P.band;
  const bande = rect(X(-bw / 2), Y(yz), bw * s, (yz - ya) * s, P.r * s);
  const panelY = (yb + yt) / 2 + 0.03;
  const niche = rect(X(-P.w / 2), Y(panelY + P.h / 2), P.w * s, P.h * s, P.r * s);
  const m = mDans(X(0), Y(panelY), P.m * s);
  // reeds: capsules of 28 mm at a 32 mm pitch, from the band outwards to the corners
  const inner = bw / 2 + R.reveal;
  const n = Math.floor((hw - C.r * 0.5 - inner) / R.pitch);
  const top = yt - R.top, bottom = yb + R.bottom;
  const capsule = (axis: number) => rect(X(axis - R.r), Y(top), 2 * R.r * s, (top - bottom) * s, R.r * s);
  let gauche = "", droite = "";
  for (let i = 0; i < n; i++) {
    if (i % every) continue;
    const a = inner + R.pitch * (i + 0.5);
    gauche = capsule(-a) + gauche;   // drawn from the corner towards the band
    droite += capsule(a);
  }
  return {
    plateau, corps, retrait, bande, niche, m, cannelures: { gauche, droite },
    /** Useful points (viewBox units). */
    p: { gauche: X(-hw), droite: X(hw), sol: floorY, dessus: Y(C.h), plateauBas: Y(yt), panneau: Y(panelY), bandeG: X(-bw / 2), bandeD: X(bw / 2), haut: Y(top), bas: Y(bottom) },
    n,
  };
}
