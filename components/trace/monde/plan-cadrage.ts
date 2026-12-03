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

export type PlanSheet = PlanRect & { weight: number; shade: number; bow: number; alpha: number };

/** The first print keeps all four corners of the resting photograph before it
 * moves into the pile. Its neighbour is already visible during that handoff. */
export function planSheets(progress: number, width: number, height: number, exit = 1, card = latestCard): PlanSheet[] {
  const phone = width < 768;
  const restW = Math.min(width * (phone ? .76 : .39), height * (phone ? .39 : .62));
  const sourceW = Math.min(width * (phone ? .76 : .43), height * .59);
  const source = card && card.w > 4 ? card : {
    x: (width - sourceW) / 2, y: height * .51 - sourceW / 3,
    w: sourceW, h: sourceW / 1.5,
  };
  const settle = ramp(.31, .88, exit);
  // One uninterrupted strip. Match the three reading stops, but bring the
  // next sheet into the beam before the preceding sheet leaves the frame.
  const focus = progress <= .52 ? clampPlan((progress - .22) / .30) : 1 + clampPlan((progress - .52) / .31);
  const w = lerp(source.w, restW, settle);
  const h = lerp(source.h, restW / 1.5, settle);
  const centerX = lerp(source.x + source.w / 2, width / 2, settle);
  const centerY = lerp(source.y + source.h / 2, height * (phone ? .414 : .535), settle);
  return [0, 1, 2].map(i => {
    const distance = Math.abs(i - focus);
    const weight = 1 - ramp(.02, .86, distance);
    const scale = lerp(1, .63 + .37 * weight, settle);
    const innerW = w * scale, innerH = h * scale;
    const bow = innerW * (phone ? .31 : .40) * weight * ramp(.22, .77, exit)
      * (i === 2 ? 1 - ramp(.88, 1, progress) : 1);
    // Keep the first plate flush with the selected gallery card, and let
    // the one below it pull out from that same seam as the light retreats.
    const tuck = i === 1 ? h * .7 * (1 - ramp(.07, .53, exit)) : 0;
    const visible = 1 - ramp(1.05, 1.92, distance);
    return {
      x: centerX - innerW / 2, y: centerY + (i - focus) * (h * .855 + 8) - innerH / 2 - tuck,
      w: innerW, h: innerH, weight, shade: 1 - weight, bow,
      alpha: visible * (i === 0 ? 1 : ramp(.14, .5, exit)) * (.56 + .44 * weight),
    };
  });
}

/** Match the shader: the corners preserve a printed rectangle while the
 * broad mid-section grows toward the viewer. */
export function sheetPoint(s: PlanSheet, u: number, v: number) {
  const edgeY = 4 * v * (1 - v);
  const patch = 4 * u * (1 - u) * edgeY;
  const z = s.bow * patch;
  const side = 1 + .26 * (s.bow / s.w) * edgeY * edgeY;
  const perspective = 1 / (1 - z / (s.w * 1.05));
  return {
    x: s.x + s.w / 2 + (u - .5) * s.w * side * perspective,
    y: s.y + s.h / 2 - ((v - .5) * s.h + .04 * z) * perspective,
  };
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
