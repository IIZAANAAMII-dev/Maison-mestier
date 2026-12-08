// « L'échauffement » (6 Dec 2026): a browser that has never drawn an effect builds its GPU programs the first time it
// does (a backdrop filter and its masks, a screen blend, a band's gradient of many stops, a picture scaled under a
// rounded clip…). On a cold profile that is 50–450 ms with the screen frozen, and it falls exactly as the effect
// arrives, mid-scroll (measured on the home, Chrome/ANGLE: 300–400 ms a screen before « Du papier à l'écran »). Drawn
// once, the same effects cost nothing.
//
// So the bill is paid early, while nothing moves (a frozen frame is only invisible then). A section registers a copy
// of its costly part (echauffer); the copy nearest below the reader is drawn once over the page, almost transparent
// (2 %), inert and hidden from assistive technology, for a few frames, then removed.
//   · The opening of the visit, with a mouse: from the page's load (after the intro, whose frames are its own) to the
//     reader's first move down the page (wheel, scroll, key), the copies follow one another, each after QUIET_OPEN ms
//     without input (a resting or wandering pointer keeps the opening). A reader who scrolls on without a pause never
//     gives a later quiet moment (a jury's first pass: 1.5 s after the load, then one wheel notch every 120 ms), so
//     the nearest bills are paid before (in that pass, the first copy: measured 6 Dec, prod build). (All the copies at
//     once cost more than the dearest alone and fell on the first wheel notch: one at a time.)
//   · Then, and on touch from the start: one copy per quiet moment (an idle callback after QUIET ms without input with
//     a mouse; QUIET_TOUCH on touch, a pause to read rather than the gap between two flicks: a copy drawn on the
//     opening, or between two flicks, froze the flick that followed, 6 Dec, phone emulation).
// A copy for a section already within reach is dropped (its build returns false): there is nothing left to prepare.
//
// (8 Dec) A copy is first drawn for one frame at a fiftieth of its size, then for its frames at its own. A browser
// sizes a picture for the page's « largest contentful paint » the first time it paints it, whatever its opacity above
// zero: the études' first photograph, in its copy at 2 %, was reported as the largest picture of the home 8.2 s after
// the load on a phone, where the hero had been drawn at 1.9 s (and a search engine reads that figure). Drawn tiny
// first (smaller than any line of the hero: at four tenths a plate still outweighed the hero's copy on a desktop),
// a copy never counts; the frames at its own size pay the same bills as before.
import { whenIntroDone } from "./route";

export type Echauffement = {
  /** The section it prepares: copies run nearest-first, from the reader down. */
  at: Element;
  /** Optional: first, in a quiet moment (pictures fetched and decoded); the copy is drawn at a later one. */
  prepare?: () => Promise<unknown>;
  /** Builds the copy in `host` (fixed over the viewport, 2 % opacity, inert, aria-hidden). false: nothing to warm.
   *  May return a frame hook, called on each of the copy's frames (0, 1, 2, 3) to draw it in several states. */
  build: (host: HTMLElement) => false | void | { frame?: (n: number) => void };
};

const QUIET = 450;        // ms without input before a copy is drawn, once a reader with a mouse is under way
const QUIET_TOUCH = 1200; // the same on touch: a pause to read, longer than the gap between two flicks
const QUIET_OPEN = 120;   // the opening: the page has just arrived and nothing moves yet (a resting pointer counts)
const FRAMES = 4;
const INPUTS = ["wheel", "scroll", "pointermove", "pointerdown", "touchstart", "keydown"] as const;
/** The reader's first move down the page closes the opening (a pointer that only wanders keeps it open). */
const UNDER_WAY = new Set<string>(["wheel", "scroll", "pointerdown", "touchstart", "keydown"]);

const queue: Echauffement[] = [];
const prepared = new WeakSet<Echauffement>();
let armed = false, started = false, listening = false, busy = false, opening = false, fine = false, still = 0;

function listen(on: boolean) {
  if (on === listening) return;
  listening = on;
  INPUTS.forEach(t => on ? window.addEventListener(t, moved, { capture: true, passive: true }) : window.removeEventListener(t, moved, true));
}

/** The reader is under way: from now on, one copy per quiet moment (a box that scrolls itself does not count). */
function underWay(e?: Event) {
  if (!opening || (e?.type === "scroll" && e.target !== document)) return;
  opening = false;
  UNDER_WAY.forEach(t => window.removeEventListener(t, underWay, true));
}

function moved(e?: Event) {
  if (e && UNDER_WAY.has(e.type)) underWay(e);
  if (!started || busy) return;
  window.clearTimeout(still);
  if (!queue.length) { listen(false); return; }
  still = window.setTimeout(settle, opening ? QUIET_OPEN : fine ? QUIET : QUIET_TOUCH);
}

function settle() {
  if ("requestIdleCallback" in window) window.requestIdleCallback(run, { timeout: opening ? 300 : 1500 });
  else run();
}

/** The copy whose section lies nearest below the top of the viewport (sections already passed go last). */
function next(): Echauffement | undefined {
  let best: Echauffement | undefined, bestTop = Infinity;
  for (const job of queue) {
    const top = job.at.isConnected ? job.at.getBoundingClientRect().top : Infinity;
    const key = top >= 0 ? top : 1e7 - top;
    if (key < bestTop) { bestTop = key; best = job; }
  }
  return best;
}

async function run() {
  if (busy || !started) return;
  if (document.visibilityState === "hidden") { moved(); return; }
  const job = next();
  if (!job) { listen(false); return; }
  busy = true;
  if (job.prepare && !prepared.has(job)) {
    prepared.add(job);
    try { await job.prepare(); } catch { /* drawn anyway, later */ }
    busy = false; moved();
    return;
  }
  queue.splice(queue.indexOf(job), 1);
  const host = document.createElement("div");
  host.className = "mm-echauffe";
  host.setAttribute("aria-hidden", "true");
  host.inert = true;
  host.style.cssText = "position:fixed;left:0;top:0;width:100vw;height:100svh;opacity:.02;pointer-events:none;"
    + "z-index:2147483647;contain:strict;isolation:isolate;transform-origin:0 0;scale:.02;";
  let hook: ReturnType<Echauffement["build"]>;
  try { hook = job.build(host); } catch { hook = false; }
  if (hook === false) { busy = false; moved(); return; }
  document.body.appendChild(host);
  const frame = hook && typeof hook === "object" ? hook.frame : undefined;
  let n = -1;
  const tick = () => {
    // the frame drawn tiny (in the copy's first state), then the copy at its own size
    if (n < 0) { try { frame?.(0); } catch { /* the copy is only a rehearsal */ } n = 0; requestAnimationFrame(tick); return; }
    if (n === 0) host.style.scale = "";
    if (n < FRAMES) { try { frame?.(n); } catch { /* the copy is only a rehearsal */ } n++; requestAnimationFrame(tick); return; }
    host.remove();
    busy = false; moved();
  };
  requestAnimationFrame(tick);
}

/** After the intro and the page's load, two frames on (the first pictures are drawn first). */
function begin() {
  const go = () => requestAnimationFrame(() => requestAnimationFrame(() => { started = true; listen(true); moved(); }));
  whenIntroDone().then(() => {
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
  });
}

/** Registers a copy to draw once in a quiet moment (see above). Returns the unregister (an unmounted section). */
export function echauffer(job: Echauffement): () => void {
  if (typeof window === "undefined") return () => {};
  queue.push(job);
  if (!armed) {
    armed = true;
    // the opening is a mouse's: on touch, a copy drawn as the page arrives froze the first flick
    fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    opening = fine;
    // the reader's first move down the page is watched from now on, even before the copies may start
    if (opening) UNDER_WAY.forEach(t => window.addEventListener(t, underWay, { capture: true, passive: true }));
    begin();
  } else if (started) { listen(true); moved(); }
  return () => {
    const i = queue.indexOf(job);
    if (i >= 0) queue.splice(i, 1);
  };
}
