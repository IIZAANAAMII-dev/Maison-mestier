import { STAND_VUES } from "../../dessins/geometrie-stand";
import { offres } from "../../../lib/offres";

export type FramePlan = { exit: number; plan: number; studyEntry: number };

/** The three prints of « Nos essentiels », in reading order: the carousel's last card first (its photograph flies and
 *  becomes the first print: the raccord), then Digital and Lieux. Three distinct ateliers of the four (lib/offres.ts),
 *  read by both renderers: the notes and their DOM prints (Essentiels.tsx), the world's sheets (galerie.ts). */
export const PLAN_PRINTS: readonly string[] = [offres[offres.length - 1].slug, "digital", "lieux"];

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
const cardWatchers = new Set<() => void>();
// The chapter's first print waits for this card (Essentiels.tsx) and the world records it while it renders, after the
// reel's listeners: told when it first comes (or goes), the print is painted on that very frame. Before (6 Dec), a jump
// into the exit (a reload's bookmark, a fling, a keyboard jump) left the ring's card drawn by nobody until the next scroll.
export function rememberPlanCard(card: PlanRect | null) {
  const changed = !latestCard !== !card;
  latestCard = card;
  if (changed) cardWatchers.forEach(fn => fn());
}
export function watchPlanCard(fn: () => void) { cardWatchers.add(fn); return () => { cardWatchers.delete(fn); }; }
/** The ring's last card as the world drew it on its last frame (null before the world has drawn the exit). */
export function latestPlanCard() { return latestCard; }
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

// One optical axis. Position is a function of the scroll, not a velocity accumulator: reverse and flings resolve
// to precisely the same scene on resize, back and touch.
// « Un seul défilement » (7 Dec, night: « comme si c'était plusieurs sections, le scroll est différent sur chaque
// section »): the chapter no longer stands still under the finger. The scroll map measured 1.8 screens of a phone's
// scroll with nothing moving here (the rests between the turns, and the third note's 635 px). The two ways of the
// prints now abut: the print on top starts to lift while its note is read and is flown at the turn, the next one
// comes up under it, and its own way begins as it lies flat. Every way keeps a share of its mean speed at both ends
// (PLAN_FLOOR): a slow motion where the rests were, never a stop. The turns (where the notes change) stay where the
// iPhone reprise of 4 Dec put them, so every note is read over as much scroll as before; the second way ends at the
// release, the third print settling as the page takes over (and the stage starts to leave with it before the release,
// homeReel.ts RELEASE_EASE). (Same night, second pass: the map still found the prints still where a way starts or
// ends, a print's pose barely changing there: half the mean speed at either end now, the first way starting as the
// exit's frame settles (.19, the note already read there), and the poses answer with a straight share of their path.)
export const PLAN_STOPS = [.19, .52, .96] as const;
/** The ways of the prints: [start, end, turn]. The turn is where the way is half done (the note changes there). */
const PLAN_PASSES = [[.19, .52, .37], [.52, 1, .675]] as const;
const PLAN_FLOOR = .5;
export const PLAN_TURNS = PLAN_PASSES.map(([, , turn]) => turn);
/** The smoothstep's inverse: g with g²(3 − 2g) = s. */
const unsmooth = (s: number) => .5 - Math.sin(Math.asin(1 - 2 * s) / 3);
/** A way that never stands still: a smoothstep over a straight line (`floor` of the mean speed at either end), bent
 *  (g) so that the whole of it, line and ease, is half done at its turn. */
function way(progress: number, [a, b, turn]: readonly [number, number, number]) {
  const u = clampPlan((progress - a) / (b - a)), at = (turn - a) / (b - a);
  // g(u) = 1 - (1 - u)^k, with the ease's share at the turn what the line leaves to reach .5 there
  const k = Math.log(1 - unsmooth((.5 - PLAN_FLOOR * at) / (1 - PLAN_FLOOR))) / Math.log(1 - at);
  const g = 1 - Math.pow(1 - u, k);
  return PLAN_FLOOR * u + (1 - PLAN_FLOOR) * g * g * (3 - 2 * g);
}
export function planReveals(progress: number) {
  return [1, ...PLAN_PASSES.map(pass => way(progress, pass))];
}
export function planCursor(progress: number) {
  const [, a, b] = planReveals(progress);
  return a + b;
}

/** The exit's last photograph provides the initial rectangle; camera motion
 * starts there instead of showing a new image or introducing another pin. */
export function planFrame(width: number, height: number, exit = 1, card = latestCard): PlanRect {
  const phone = width < 768;
  // (« des blancs », 6 Dec: on wide screens such as 1874 × 996 the height cap held the print at 39 % of the width in
  // an empty field; it now keeps the same 43 % share as at 1440 × 900 up to a 1.9 : 1 screen)
  const restW = Math.min(width * (phone ? .74 : .43), height * (phone ? .47 : .82));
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

// Phones (finition, 4 Dec; restored by the iPhone reprise, Kyliann preferred it to the single-frame dissolve of
// 0c30bcb): one stack of prints instead of the vertical drum (a rise mixed with a turn). The print being read lies
// flat where the ring's last photograph landed; the next ones show only their edges beneath it, each with its own
// small turn, like a liasse on a desk; reading on lifts the top print off toward the upper left while the one beneath
// comes up. The fourth print is the first study (the relay), so the stack hands it to « Trois études ».
// A pure function of the cursor: reverse, jumps and back replay the same poses.
const UNDER_TURN = [.024, -.031, .037, -.022];
function liassePose(frame: PlanRect, offset: number, exit: number, index: number): PlanSheet {
  const cx0 = frame.x + frame.w / 2, cy0 = frame.y + frame.h / 2;
  if (offset < 0) {
    // (« Un seul défilement », 7 Dec: the print answers the cursor from its first pixel, a straight share under the
    // ease, and its path leaves sideways from the start; the cursor's way gives the rhythm. Same path, same end.)
    const d = Math.min(1.25, -offset), t = Math.min(1, d), lift = .5 * t + .5 * ramp(0, 1, t), flex = Math.sin(Math.PI * t);
    const w = frame.w * (1 + .035 * flex), h = frame.h * (1 + .035 * flex);
    const cx = cx0 - lift * (.4 + .6 * lift) * frame.w * 1.3, cy = cy0 - lift * frame.h * .2;
    return { x: cx - w / 2, y: cy - h / 2, w, h, shade: 0, bow: frame.w * .055 * flex, tilt: 0,
      turn: lift * .13, alpha: 1 - ramp(.6, 1.05, d), lift: 1 };
  }
  const depth = Math.min(2, offset), under = .5 * Math.min(1, depth) + .5 * ramp(0, 1, depth);
  const scale = 1 - .04 * depth, w = frame.w * scale, h = frame.h * scale;
  const cx = cx0 + 6 * depth, cy = cy0 + 9 * depth;
  // the prints beneath arrive as the fold settles; a third one deep only shows a hair of its edge
  const alpha = depth < .01 ? 1 : ramp(.42, .86, exit) * (1 - ramp(1.6, 2, offset) * .65);
  return { x: cx - w / 2, y: cy - h / 2, w, h, shade: .58 * under, bow: 0, tilt: 0,
    turn: (UNDER_TURN[index] ?? 0) * under, alpha, lift: 0 };
}

export function printPose(frame: PlanRect, offset: number, exit: number, phone: boolean, index = 3): PlanSheet {
  if (phone) return liassePose(frame, offset, exit, index);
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
export function planSheets(progress: number, width: number, height: number, exit = 1, card = latestCard): PlanSheet[] {
  const frame = planFrame(width, height, exit, card);
  const cursor = planCursor(progress);
  return [0, 1, 2].map((i) => printPose(frame, i - cursor, exit, width < 768, i));
}

/* The relay's two ends, published by Essentiels.tsx on each frame for the hologram's matter (HologrammeRelais.tsx):
   where the print leaves from (the stack, studyEntry 0) and where it lands (the study's frame), in viewport px, and the
   relay's own travel t. The points ride between them with their own delays, so the matter passes into the next room. */
export type RelayEnds = { from: PlanRect; to: PlanRect; t: number } | null;
let relayEnds: RelayEnds = null;
export function rememberRelayEnds(ends: RelayEnds) { relayEnds = ends; }
export function latestRelayEnds() { return relayEnds; }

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
