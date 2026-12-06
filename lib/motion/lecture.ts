// « Le texte qui s'affiche au scroll » (the user, 6 Dec. 2026, night, on La Maison on a phone: « trop compressé…
// mettre le texte qui s'affiche au scroll, une très belle animation… micro-animé, ultra propre »).
//
// A long paragraph is read in line by line (data-reveal="lecture", armed by ScrollReveals below the first view): each
// line rises from under its own mask as it crosses the lower tenth of the screen, its words a breath apart from left
// to right, like ink being set down. A whole paragraph at once would play off screen on a phone, where it is taller
// than the screen. Lines that come in together (a quick flick) follow one another, never all at once; lines already
// above the screen (a jump, a reload lower down) are simply there. Once every line is in, the paragraph gets its own
// text back (the split is reverted: the words were laid out as text all along, so nothing moves), and translation,
// selection and screen readers find a plain paragraph again. The text is in the HTML from the start; reduced motion
// never arms it.
import { gsap } from "./gsap";
import { EASE } from "./tokens";
import { splitText } from "./split";
import { getScroll } from "./scroll";

export type Lecture = {
  /** Every line still under its mask rises now (keyboard focus inside, the end of the page, a safety net). */
  all: () => void;
  /** Stops watching (route change): the caller reverts the split. */
  dispose: () => void;
};

export type LectureOptions = {
  mobile: boolean;
  /** A route cover is up: nothing plays under it. */
  covered: () => boolean;
  /** Called again once the cover is gone. */
  hold: (again: () => void) => void;
  /** Runs tween-making code inside the caller's gsap context (so a route change reverts it). */
  run: (make: () => void) => void;
  /** Every line is in and the text is plain again. */
  done: () => void;
};

/** How far under its mask a word waits, in % of its own box: the whole line, plus the overhang of accents. */
export const LECTURE_TRAVEL = 120;

export function armLecture(el: HTMLElement, o: LectureOptions): Lecture {
  const split = splitText(el);
  const dur = o.mobile ? 0.85 : 0.95;
  /** Between two lines that come in together, and between two words of a line. */
  const lineGap = o.mobile ? 0.075 : 0.09;
  const wordGap = 0.016;
  const shown = new Set<HTMLElement>();
  const due = new Set<HTMLElement>();
  const anchors = new Map<Element, HTMLElement[]>();
  let running = 0;
  let nextAt = 0;
  let disposed = false;
  let finished = false;

  const finish = () => {
    if (finished || disposed || running || shown.size < split.inners.length) return;
    finished = true;
    io.disconnect();
    window.removeEventListener("resize", onResize);
    window.clearTimeout(resizeTimer);
    split.revert();
    o.done();
  };

  /** Plays the words waiting in `due`, line after line, in reading order. */
  const flush = () => {
    if (disposed || finished || !due.size) return;
    if (o.covered()) { o.hold(flush); return; }
    const words = split.inners.filter(w => due.has(w) && !shown.has(w));
    due.clear();
    if (!words.length) { finish(); return; }
    // group by line (data-line on the mask, kept current by measureLines)
    const byLine = new Map<string, HTMLElement[]>();
    for (const w of words) {
      const k = (w.parentElement as HTMLElement | null)?.dataset.line ?? "0";
      if (!byLine.has(k)) byLine.set(k, []);
      byLine.get(k)!.push(w);
      shown.add(w);
    }
    const now = performance.now() / 1000;
    const view = window.innerHeight;
    // The reader's pace (6 Dec. 2026, night: in the jury's reading test, a quick flick queued the lines 75 ms apart
    // until they fell behind the screen, words still under their masks at its top). At a reading pace the gesture is
    // whole; a brisk scroll plays it shorter and closer together; a fling sets the lines down at once. No line waits
    // more than a breath in the queue, and one already in the upper half of the screen does not wait at all.
    const pace = Math.abs(getScroll().velocity);
    const fling = pace > 1100, brisk = pace > 450;
    const d = brisk ? 0.5 : dur, gap = brisk ? 0.035 : lineGap, wgap = brisk ? 0.008 : wordGap, lag = brisk ? 0.15 : 0.45;
    o.run(() => {
      for (const line of byLine.values()) {
        // a line already gone above the screen, or met in a fling, is simply there: no time spent on it
        const r = (line[0].parentElement as HTMLElement).getBoundingClientRect();
        if (fling || r.bottom < 0 || r.top > view * 1.5) { gsap.set(line, { yPercent: 0, y: 0 }); continue; }
        const late = r.top < view * 0.55;
        const delay = late ? 0 : Math.min(lag, Math.max(0, nextAt - now));
        nextAt = now + delay + gap;
        running++;
        gsap.fromTo(line, { yPercent: LECTURE_TRAVEL, y: 0 }, {
          yPercent: 0, y: 0, duration: late ? Math.min(d, 0.45) : d, ease: EASE.out, delay, stagger: wgap,
          onComplete: () => { running--; finish(); },
          onInterrupt: () => { running--; },
        });
      }
    });
    finish();
  };

  // One sentinel per line, its first word: the line comes in when its top crosses the lower tenth of the screen.
  // A line already above the screen when it is first seen (a jump, a reload lower down) comes in at once.
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting && e.boundingClientRect.top > 0) continue;
      io.unobserve(e.target);
      for (const w of anchors.get(e.target) ?? []) if (!shown.has(w)) due.add(w);
      anchors.delete(e.target);
    }
    flush();
  }, { rootMargin: "0px 0px -10% 0px" });

  const watch = () => {
    io.disconnect();
    anchors.clear();
    for (const line of split.measureLines()) {
      const rest = line.filter(w => !shown.has(w));
      if (!rest.length) continue;
      const sentinel = rest[0].parentElement;
      if (!sentinel) continue;
      anchors.set(sentinel, rest);
      io.observe(sentinel);
    }
  };

  // A rotation or a resize regroups the words into new lines: the lines still to come are watched anew.
  let resizeTimer = 0;
  let width = el.clientWidth;
  const onResize = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (disposed || finished || el.clientWidth === width) return;
      width = el.clientWidth;
      watch();
    }, 180);
  };
  window.addEventListener("resize", onResize, { passive: true });
  watch();

  return {
    all() {
      if (disposed || finished) return;
      for (const w of split.inners) if (!shown.has(w)) due.add(w);
      flush();
    },
    dispose() {
      disposed = true;
      io.disconnect();
      window.removeEventListener("resize", onResize);
      window.clearTimeout(resizeTimer);
    },
  };
}
