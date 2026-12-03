import { STAND_VUES } from "../../dessins/geometrie-stand";

export type FramePlan = { exit: number; plan: number; studyEntry: number };
export type PlanRect = { x: number; y: number; w: number; h: number };
export const clampPlan = (n: number) => Math.max(0, Math.min(1, n));
export const ramp = (a: number, b: number, v: number) => {
  const t = clampPlan((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const corners = STAND_VUES.axo.anchors;
const top = STAND_VUES.plan.anchors;

/** A point on the surveyed floor has the same physical position in either plate. */
export function foldedFloor() {
  const p = corners.plinthBackLeft, right = corners.plinthBackRight, front = corners.plinthFrontLeft;
  const a = (right[0] - p[0]) / 528, b = (right[1] - p[1]) / 528;
  const c = (front[0] - p[0]) / 320, d = (front[1] - p[1]) / 320;
  return new DOMMatrix([a, b, c, d, p[0] - 64 * a - 44 * c, p[1] - 64 * b - 44 * d]);
}
let latestCard: PlanRect | null = null;
export function rememberPlanCard(card: PlanRect | null) { latestCard = card; }
export function measurePlanPlate(el: Element, stage: DOMRect): PlanRect {
  const r = el.getBoundingClientRect();
  return { x: r.x - stage.x, y: r.y - stage.y, w: r.width, h: r.height };
}

export function planAttention(p: number) {
  const second = ramp(.32, .41, p), third = ramp(.64, .73, p);
  return [1 - second, second - third, third];
}

export type PlanSheet = PlanRect & { weight: number; shade: number; bow: number; hem: number; alpha: number };

/** Coordinates before a sheet's own curvature. The first photograph stays at
 * its detent until it has bowed; the following leaf is already on the same axis. */
export function planSheets(progress: number, width: number, height: number, exit = 1, card = latestCard): PlanSheet[] {
  const phone = width < 768;
  const restW = Math.min(width * (phone ? .62 : .32), height * (phone ? .365 : .57));
  const sourceW = Math.min(width * (phone ? .76 : .43), height * .59);
  const source = card && card.w > 4 ? card : { x:(width-sourceW)/2, y:height*.51-sourceW/3, w:sourceW, h:sourceW/1.5 };
  const settle = ramp(.55, .99, exit);
  const focus = progress <= .52 ? clampPlan((progress - .22) / .30) : 1 + clampPlan((progress - .52) / .31);
  const w = lerp(source.w, restW, settle);
  const centerX = lerp(source.x+source.w/2, width/2, settle);
  const centerY = lerp(source.y+source.h/2, height*(phone ? .355 : .49), settle);
  return [0,1,2].map(i => {
    const d = i - focus, distance = Math.abs(d), weight = 1 - ramp(.04, .90, distance);
    const scale = .72 + .28 * weight, innerW = w*scale, innerH = innerW/1.5;
    const spacing = w/1.5 * .965;
    // The wider original card can lift without cutting off either side on a
    // narrow phone. Once in the pile there is room for the full depth.
    const maxWidth = 2*Math.min(centerX,width-centerX) - Math.min(16, width*.04);
    const crownLimit = innerW*1.05*Math.max(0, 1-innerW/maxWidth)/.66;
    const bow = Math.min(innerW*.445,crownLimit) * weight * ramp(.08,.46,exit) * (i === 2 ? 1-ramp(.87,1,progress) : 1);
    // Once the first photo has registered, its lower selvedge curls too.
    // The corners stay pinned to their shared axis with the neighbouring print.
    const hem = bow * .64 * ramp(.55,.95,exit);
    const visible = 1 - ramp(1.32,1.98,distance);
    const alpha = visible * (i === 0 ? ramp(.055,.23,exit) : ramp(.14,.42,exit));
    return { x:centerX-innerW/2, y:centerY+d*spacing-innerH/2, w:innerW, h:innerH,
      weight, shade:1-weight, bow, hem, alpha };
  });
}

/** The real camera and the Canvas 2D fallback use the same perspective divide.
 * The corners remain fixed. The two sides widen; after the handoff the lower
 * edge curls forward at its centre while the top remains registered. */
export function sheetPoint(s: PlanSheet, u: number, v: number) {
  const across = Math.sin(Math.PI*u);
  const z = s.bow * Math.sin(Math.PI*v) * (.66+.34*across) + s.hem*across*(1-v)**3;
  const perspective = 1/(1-z/(s.w*1.05));
  return { x:s.x+s.w/2 + (u-.5)*s.w*perspective,
    y:s.y+s.h/2 - ((v-.5)*s.h + .065*z)*perspective };
}

/** Both the real solids and the ink plate use this same camera framing in stage pixels. */
export function planPose(frame: FramePlan, w: number, h: number, plate: PlanRect, card = latestCard) {
  const phone = w < 768, fold = foldedFloor();
  const land = ramp(.16, .90, frame.exit);
  const open = ramp(.36, 1, frame.exit);
  const weights = planAttention(frame.plan);
  const fallbackWidth = Math.min(w * (phone ? .68 : .44), h * .58);
  const from = card && card.w > 4 ? card : { x: (w - fallbackWidth) / 2, y: h * .12, w: fallbackWidth, h: fallbackWidth / 1.5 };
  const startScale = from.w / 528;
  const angle = phone ? -13 : -4;
  const scale = Math.min(plate.w / (phone ? 610 : 605), plate.h / (phone ? 440 : 420));
  const k = lerp(startScale, scale * (1 + .10 * weights[1] + .07 * weights[2]), land);
  const x = lerp(from.x + from.w * .5, plate.x + plate.w * .5, land);
  const y = lerp(from.y + from.h - 2, plate.y + plate.h * .61, land);
  const close = [1, .055, .12, .66, 0, 0];
  // At the first shared frame both front corners lie on the lower border of
  // the photograph. Its thickness opens into a floor, then the ribbon rises.
  const hem = [1, 0, 0, .012];
  const roll = ramp(.14, .63, frame.exit);
  const mix = [fold.a, fold.b, fold.c, fold.d].map((v, i) => lerp(hem[i], lerp(v, close[i], open), roll));
  const centre = top.center;
  // Tighten around the wall and the welcome desk as their actual annotations enter.
  const dx = (top.wallTopRight[0] - centre[0]) * .16 * weights[1] + (top.counterRightFront[0] - centre[0]) * .20 * weights[2];
  const dy = (top.wallTopRight[1] - centre[1]) * .16 * weights[1] + (top.counterRightFront[1] - centre[1]) * .20 * weights[2];
  const floor = new DOMMatrix().translate(x, y).scale(k).rotate(angle * open)
    .multiply(new DOMMatrix([...mix, 0, 0])).translate(-centre[0] - dx, -centre[1] - dy);
  const axo = floor.multiply(fold.inverse());
  const yPerMetre = -k * lerp(67.4, 37, open);
  return { floor, axo, yPerMetre, raise: ramp(.29, .86, frame.exit), weights, open };
}
