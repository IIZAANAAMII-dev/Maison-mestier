import { STAND_VUES } from "../../dessins/geometrie-stand";

export type FramePlan = { exit: number; plan: number; studyEntry: number };

/** Keep the last reading print visible during a cold handoff; let the physical
 * movement of the two sections, not a timer, provide the graceful substitute. */
export function printPresence(studyEntry: number, hasRelay: boolean) {
  return hasRelay ? 1 - ramp(.012, .075, studyEntry) : 1 - ramp(.42, .78, studyEntry);
}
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

export type PlanSheet = PlanRect & { weight: number; shade: number; bow: number; alpha: number; reveal: number };

/** The score of « Nos essentiels » in plan progress. Three reading marks (the
 * stops of the reel) rest on plateaus; a line of light passes between them and
 * develops the next print inside the same frame. The last pass develops the
 * first study, which then leaves with that frame. */
export const PLAN_STOPS = [.22, .52, .83] as const;
const PLAN_PASSES = [[.30, .44], [.60, .75], [.915, .995]] as const;
/** The middle of each pass: the note changes where the line is half way. */
export const PLAN_TURNS = PLAN_PASSES.map(([a, b]) => (a + b) / 2);

/** How much of each picture the light has developed, from its top edge:
 * [first print, second, third, the study's own photograph]. */
export function planReveals(progress: number) {
  return [1, ...PLAN_PASSES.map(([a, b]) => ramp(a, b, progress))];
}

/** One frame. The last card of the ring keeps its four corners while it
 * settles here, and nothing moves it again until the study takes it away. */
export function planFrame(width: number, height: number, exit = 1, card = latestCard): PlanRect {
  const phone = width < 768;
  // The receiving plate is an off-centre folio, not a second gallery. The same
  // geometry drives DOM and WebGL so its cut marks stay aligned on either path.
  const restW = Math.min(width * (phone ? .85 : .61), height * (phone ? .58 : .87));
  const sourceW = Math.min(width * (phone ? .76 : .43), height * .59);
  const source = card && card.w > 4 ? card : {
    x: (width - sourceW) / 2, y: height * .51 - sourceW / 3,
    w: sourceW, h: sourceW / 1.5,
  };
  // Settled before the first reading mark (exit ≈ .86 on desktop, .93 on phones).
  const settle = ramp(.31, .84, exit);
  const w = lerp(source.w, restW, settle);
  const h = lerp(source.h, restW / (phone ? 1.56 : 1.68), settle);
  const centerX = lerp(source.x + source.w / 2, width * (phone ? .51 : .644), settle);
  const centerY = lerp(source.y + source.h / 2, height * (phone ? .43 : .567), settle);
  return { x: centerX - w / 2, y: centerY - h / 2, w, h };
}

/** The three prints share that frame. A print is cut at the line of light:
 * `reveal` is the developed fraction from its top edge; the print under it
 * loses its colour as the light leaves it. */
export function planSheets(progress: number, width: number, height: number, exit = 1, card = latestCard): PlanSheet[] {
  const frame = planFrame(width, height, exit, card);
  const reveals = planReveals(progress);
  // The paper lifts a little under the passing light, then lies flat again
  // (the GPU prints only; the flat prints ignore it).
  const pass = Math.max(Math.sin(Math.PI * reveals[1]), Math.sin(Math.PI * reveals[2]));
  // (3 % keeps the cut within the thickness of the DOM line of light that follows it)
  const bow = frame.w * .03 * pass * ramp(.84, .95, exit);
  return [0, 1, 2].map(i => {
    const reveal = reveals[i], next = reveals[i + 1];
    return {
      ...frame, reveal, bow,
      weight: clampPlan(reveal - (i < 2 ? next : 0)),
      shade: .9 * next,
      alpha: reveal > .001 && (i === 2 || next < .999) ? 1 : 0,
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
