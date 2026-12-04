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
let latestHold = false;
/** `hold` (the plates on phones): the frame is the card's own place, so the print never travels as a block. */
export function rememberPlanCard(card: PlanRect | null, hold = false) { latestCard = card; latestHold = hold && !!card; }
export function measurePlanPlate(el: Element, stage: DOMRect): PlanRect {
  const r = el.getBoundingClientRect();
  return { x: r.x - stage.x, y: r.y - stage.y, w: r.width, h: r.height };
}

export function planAttention(p: number) {
  const second = ramp(.32, .41, p), third = ramp(.64, .73, p);
  return [1 - second, second - third, third];
}

/** The same softened corners as the carousel, reduced with distant prints. */
export function planCorner(w: number, h: number, phone: boolean) {
  return Math.min(phone ? 26 : 34, Math.min(w, h) * .155);
}
export type PlanSheet = PlanRect & { shade: number; bow: number; alpha: number; tilt: number; turn?: number; lift?: number };

// One optical axis, with short rests at the three reading marks. Position is a
// function of the scroll, not a velocity accumulator: reverse and flings resolve
// to precisely the same scene on resize, back and touch.
export const PLAN_STOPS = [.22, .52, .83] as const;
// Each pass begins a short breath after its reading stop (about 50 px on a phone): the gesture that leaves a note is
// answered at once, the landing of a snap stays still (finition, 4 Dec).
const PLAN_PASSES = [[.245, .465], [.545, .77], [.852, .99]] as const;
export const PLAN_TURNS = PLAN_PASSES.map(([a, b]) => (a + b) / 2);
export function planReveals(progress: number) {
  return [1, ...PLAN_PASSES.map(([a, b]) => ramp(a, b, progress))];
}
export function planCursor(progress: number, withStudy = true) {
  const [, a, b, c] = planReveals(progress);
  return a + b + (withStudy ? c : 0);
}

/** The exit's last photograph provides the initial rectangle; camera motion
 * starts there instead of showing a new image or introducing another pin. */
export function planFrame(width: number, height: number, exit = 1, card = latestCard, hold = latestHold): PlanRect {
  const phone = width < 768;
  // Finition (4 Dec, « un seul film »): on a phone without the world the last photograph keeps its place and its
  // corners; the chapter changes around it (ground, heading, note) and its matter turns, it does not slide.
  // It only grows about its own centre as the chapter composes (toward the lens: the old rest width), and a short
  // screen nudges it, gently, between the heading and the note.
  if (hold && phone && card && card.w > 4) {
    const lo = height * .19, hi = height * .71;
    const grow = Math.max(1, Math.min(width * .74, height * .47) / card.w);
    const k = Math.min(grow, (hi - lo) / card.h);
    const w = card.w * k, h = card.h * k;
    const cy = Math.min(Math.max(card.y + card.h / 2, lo + h / 2), hi - h / 2);
    const s = ramp(.21, .83, exit);
    return { x: lerp(card.x, card.x + (card.w - w) / 2, s), y: lerp(card.y, cy - h / 2, s), w: lerp(card.w, w, s), h: lerp(card.h, h, s) };
  }
  const restW = Math.min(width * (phone ? .74 : .43), height * (phone ? .47 : .74));
  const sourceW = Math.min(width * (phone ? .76 : .43), height * .59);
  const source = card && card.w > 4 ? card : {
    x: (width - sourceW) / 2, y: height * .51 - sourceW / 3, w: sourceW, h: sourceW / 1.5,
  };
  const settle = ramp(.21, .83, exit);
  const w = lerp(source.w, restW, settle), h = lerp(source.h, restW / 1.52, settle);
  const cx = lerp(source.x + source.w / 2, width * (phone ? .50 : .59), settle);
  const cy = lerp(source.y + source.h / 2, height * (phone ? .405 : .50), settle);
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

// Phones (« un seul film », 4 Dec): one frame, one print at a time, no stack and no flight. Reading on, the next
// print develops over the one being read, in its very frame (a dissolve the hologram's points carry, drawn by
// HologrammeRelais.tsx); it settles from a breath larger (1.5 %) onto the paper. The print it covers stays whole
// beneath it until covered, so the frame never shows the ground through two half prints. The fourth print is the
// first study (the relay, Essentiels.tsx), which develops the same way and then holds while « Trois études » rises.
// A pure function of the cursor: reverse, jumps and back replay the same poses.
function transmutePose(frame: PlanRect, offset: number): PlanSheet {
  const cx = frame.x + frame.w / 2, cy = frame.y + frame.h / 2;
  const d = Math.max(0, offset), k = 1 + .015 * ramp(0, 1, Math.min(1, d));
  const w = frame.w * k, h = frame.h * k;
  const alpha = offset < 0 ? 1 - ramp(.94, 1, -offset) : 1 - ramp(.18, .82, d);
  return { x: cx - w / 2, y: cy - h / 2, w, h, shade: 0, bow: 0, tilt: 0, turn: 0, alpha, lift: offset > 0 ? 1 : 0 };
}

export function printPose(frame: PlanRect, offset: number, exit: number, phone: boolean): PlanSheet {
  if (phone) return transmutePose(frame, offset);
  const distance = Math.abs(offset);
  const forward = 1 - ramp(0, .87, distance);
  const rail = ramp(.20, .79, exit);
  const scale = lerp(.62, 1, forward), w = frame.w * scale, h = frame.h * scale;
  const cx = frame.x + frame.w / 2;
  const cy = frame.y + frame.h / 2 + offset * frame.h * (phone ? .97 : 1.06);
  return {
    x: cx - w * .5, y: cy - h * .5, w, h,
    shade: (1 - forward) * .79,
    // Bow, like a sheet briefly taking the lens's shape. Neighbours stay flat.
    bow: w * (phone ? .074 : .105) * forward * rail,
    tilt: Math.sign(offset) * ramp(.04, .85, distance) * .33 * rail,
    alpha: (1 - ramp(1.11, 1.72, distance)) * (offset > .01 ? lerp(rail, 1, forward) : 1),
  };
}
export function planSheets(progress: number, width: number, height: number, exit = 1, card = latestCard, withStudy = true): PlanSheet[] {
  const frame = planFrame(width, height, exit, card);
  const cursor = planCursor(progress, withStudy);
  return [0, 1, 2].map((i) => printPose(frame, i - cursor, exit, width < 768));
}

/** The pass under way (phones): which print develops over which, and how far (0 → 1). Null at a reading stop. */
export function planPass(progress: number, withStudy = true) {
  const cursor = planCursor(progress, withStudy);
  const from = Math.floor(cursor), t = cursor - from;
  return t > .002 && t < .998 ? { from, to: from + 1, t } : null;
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
