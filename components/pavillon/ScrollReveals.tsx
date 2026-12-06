"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { DUR, EASE, STAGGER, ScrollTrigger, armLecture, armPoints, gsap, isMobile, lineDelays, onScroll, prefersReducedMotion, splitText, type Lecture } from "../../lib/motion";

/**
 * Declarative once-reveals (direction §3.1). Add data-reveal="<kind>" in markup, nothing else.
 *   lines    masked line reveal: words rise straight from under their line (yPercent 150 → 0, 1.1 s, .08)
 *   rise     soft rise + fade (y 24, .8 s)
 *   image    a framed photograph (<Media/>) arrives as its points and develops into matter (§9.17), settling from
 *            1.04; any other picture: the frame rises 32 px and fades in, the picture settles from 1.06
 *   stagger  its direct children rise one after another (.05)
 *   lecture  a long paragraph read in line by line: each line rises from its mask as it crosses the lower tenth of
 *            the screen, its words a breath apart; then the paragraph gets its plain text back (lib/motion/lecture.ts)
 * Any other value is ignored and its content stays visible.
 * Optional: data-reveal-delay="0.2" (seconds).
 * Content is visible by default: only JS arms a reveal, once, for elements below the first view. Under a
 * route cover (V03 panel, View Transition) everything is armed and held, then plays at mm:curtain-lift + .2 s.
 * Reduced motion: nothing is hidden. Late content: window.dispatchEvent(new Event("mm:reveals")).
 */
type Kind = "lines" | "rise" | "image" | "stagger" | "lecture";
const ALIASES: Record<string, Kind> = { lines: "lines", rise: "rise", image: "image", stagger: "stagger", lecture: "lecture" };

/** Lines start 150 % under their mask: at 105 % the ascenders and accents of a line-height-1 serif peeked out. */
const TRAVEL = 150;

const covered = () => {
  const h = document.documentElement;
  return h.hasAttribute("data-curtain") || h.hasAttribute("data-vt");
};

function build(el: HTMLElement, kind: Kind): gsap.core.Animation {
  const delay = parseFloat(el.dataset.revealDelay || "") || 0;
  const mobile = isMobile();
  switch (kind) {
    case "lines": {
      const split = splitText(el);
      const delays = lineDelays(split, mobile ? 0.07 : STAGGER.lines);
      // y: 0 explicitly: GSAP reads the waiting rule translateY(150%) as y px and would keep it after the tween.
      return gsap.fromTo(split.inners, { yPercent: TRAVEL, y: 0 }, {
        yPercent: 0, y: 0, duration: mobile ? 1 : DUR.lines, ease: EASE.out, delay, paused: true,
        stagger: (i: number) => delays(i),
      });
    }
    case "image": {
      // « Les points deviennent matière » (§9.17, lib/motion/points): a framed photograph that appears is first its
      // survey, then the wave passes in the points and the matter develops. The frame does not rise or slide.
      const frame = el.matches("figure.mmg-media") ? el : el.querySelector<HTMLElement>("figure.mmg-media");
      const picture = frame?.querySelector<HTMLImageElement>("img.mmg-media__img") ?? null;
      const points = frame && picture ? armPoints(frame, picture) : null;
      if (points && picture) {
        return gsap.timeline({ paused: true, delay })
          .fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: EASE.ui, clearProps: "opacity" }, 0)
          .call(() => points.play(), [], 0.1)
          .fromTo(picture, { scale: 1.04 }, { scale: 1, duration: 1.5, ease: EASE.out, clearProps: "scale,transform" }, 0);
      }
      const media = el.matches("img,video,canvas") ? null : el.querySelector("img,video,canvas");
      const tl = gsap.timeline({ paused: true, delay });
      tl.fromTo(el, { y: 32, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, ease: EASE.out, clearProps: "transform,opacity" }, 0);
      if (media) tl.fromTo(media, { scale: 1.06 }, { scale: 1, duration: 1.2, ease: EASE.out, clearProps: "scale,transform" }, 0);
      return tl;
    }
    case "stagger":
      return gsap.fromTo(Array.from(el.children), { y: 20, opacity: 0 }, {
        y: 0, opacity: 1, duration: DUR.sheet, ease: EASE.out, delay, stagger: STAGGER.items, paused: true,
        clearProps: "transform,opacity",
      });
    default:
      return gsap.fromTo(el, { y: 24, opacity: 0 }, {
        y: 0, opacity: 1, duration: DUR.sheet, ease: EASE.out, delay, paused: true, clearProps: "transform,opacity",
      });
  }
}

export default function ScrollReveals() {
  const path = usePathname();

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const seen = new WeakSet<HTMLElement>();
    let ctx: gsap.Context | null = null;
    const pending = new Set<() => void>();
    const plays = new WeakMap<HTMLElement, () => void>();
    const lectures = new Set<Lecture>();
    // A trigger measured before a late layout shift could stay stale: an IntersectionObserver plays it too.
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { io.unobserve(e.target); plays.get(e.target as HTMLElement)?.(); }
    }, { rootMargin: "0px 0px -15% 0px" });
    // Opacity only (never visibility): a waiting control stays in the tab order, and focusing it plays it.
    const onFocus = (e: FocusEvent) => {
      const host = (e.target as Element | null)?.closest?.<HTMLElement>('[data-reveal-state="waiting"]');
      if (host) plays.get(host)?.();
    };
    const held = new Set<() => void>();
    let releaseTimer = 0;
    let retryTimer = 0;
    let safetyTimer = 0;
    /** A reveal held under a cover is retried every 100 ms until the cover is gone (never a stranded title). */
    const armRetry = () => {
      if (retryTimer) return;
      const step = () => {
        retryTimer = 0;
        if (!held.size) return;
        if (covered()) { retryTimer = window.setTimeout(step, 100); return; }
        const list = Array.from(held);
        held.clear();
        list.forEach(play => play());
      };
      retryTimer = window.setTimeout(step, 100);
    };
    /** Safety: 1.5 s after a route lands, anything still waiting in the first view is simply shown, in place. */
    const settleFirstView = () => {
      window.clearTimeout(safetyTimer);
      safetyTimer = window.setTimeout(() => {
        if (covered()) return;
        document.querySelectorAll<HTMLElement>('[data-reveal-state="waiting"]').forEach(el => {
          const r = el.getBoundingClientRect();
          if (r.top < window.innerHeight && r.bottom > 0) plays.get(el)?.();
        });
        document.querySelectorAll<HTMLElement>('[data-reveal-state="shown"] .mm-wi').forEach(w => {
          if (gsap.isTweening(w)) return;
          const t = getComputedStyle(w).transform;
          if (t && t !== "none" && t !== "matrix(1, 0, 0, 1, 0, 0)") gsap.set(w, { yPercent: 0, y: 0, clearProps: "transform" });
        });
      }, 1500);
    };

    // Short elements at the very end of a page may never reach 85 %: release them at the bottom. The heights are read
    // when they change and the position comes from the motion ticker's single read of the frame: read here on every
    // scroll event, after the home reel's own writes, scrollHeight forced a style pass each time (6 Dec: 304, 512 ms).
    let docH = document.documentElement.scrollHeight, viewH = window.innerHeight;
    const sized = () => { docH = document.documentElement.scrollHeight; viewH = window.innerHeight; };
    const sizes = new ResizeObserver(sized);
    sizes.observe(document.body);
    const atEnd = (y: number) => {
      if (!pending.size || y + viewH < docH - 4) return;
      pending.forEach(play => play());
      pending.clear();
    };
    const release = () => {
      window.clearTimeout(releaseTimer);
      releaseTimer = window.setTimeout(() => {
        const list = Array.from(held);
        held.clear();
        list.forEach(play => play()); // a play still under the cover holds itself again and retries
      }, 200);
    };

    function scan() {
      if (!motion.matches) return;
      if (!ctx) ctx = gsap.context(() => {});
      const cover = covered();
      const fresh = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"))
        .filter(el => !seen.has(el) && !el.hasAttribute("data-reveal-state") && ALIASES[el.dataset.reveal || ""]);
      // Measure everything before touching anything; the first view is never hidden.
      const armed = cover ? fresh : fresh.filter(el => el.getBoundingClientRect().top >= window.innerHeight * 0.96);
      fresh.forEach(el => seen.add(el));
      ctx.add(() => {
        for (const el of armed) {
          const kind = ALIASES[el.dataset.reveal || ""];
          el.dataset.revealState = "waiting";
          el.dataset.revealKind = kind;
          // Lines are split now (measured in the real faces), but every tween is built when it plays, inside the
          // live context: a tween built at arm time could be reverted under a route cover and never run.
          if (kind === "lines") splitText(el);
          if (kind === "lecture") {
            // its own watch, line by line (no trigger for the whole paragraph); play() brings every line in at once
            const lecture = armLecture(el, {
              mobile: isMobile(),
              covered,
              hold: again => { held.add(again); armRetry(); },
              run: make => { if (!ctx) ctx = gsap.context(() => {}); ctx.add(make); },
              done: () => { pending.delete(play); el.dataset.revealState = "shown"; },
            });
            lectures.add(lecture);
            const play = () => lecture.all();
            pending.add(play);
            plays.set(el, play);
            continue;
          }
          const play = () => {
            if (el.dataset.revealState === "shown") return;
            if (covered()) { held.add(play); armRetry(); return; }
            pending.delete(play);
            el.dataset.revealState = "shown";
            if (!ctx) ctx = gsap.context(() => {});
            ctx.add(() => { build(el, kind).play(); });
          };
          pending.add(play);
          plays.set(el, play);
          io.observe(el);
          ScrollTrigger.create({ trigger: el, start: "top 85%", once: true, onEnter: play });
        }
      });
    }
    function reset() {
      io.disconnect();
      lectures.forEach(l => l.dispose());
      lectures.clear();
      pending.clear();
      held.clear();
      ctx?.revert();
      ctx = null;
      document.querySelectorAll<HTMLElement>("[data-reveal-state]").forEach(el => {
        el.removeAttribute("data-reveal-state");
        el.removeAttribute("data-reveal-kind");
      });
      document.querySelectorAll<HTMLElement>("[data-reveal][data-split]").forEach(el => {
        (el as HTMLElement & { __mmSplit?: { revert: () => void } }).__mmSplit?.revert();
      });
    }
    function configure() {
      reset();
      if (prefersReducedMotion()) return;
      // Lines are measured in the real faces, never in the fallback (direction §2.6 rule 8).
      const fonts = document.fonts
        ? Promise.race([
          Promise.all([document.fonts.load('300 1em "MM Serif"'), document.fonts.load('500 1em "MM Sans"')]).then(() => document.fonts.ready),
          new Promise(resolve => setTimeout(resolve, 1200)),
        ])
        : Promise.resolve();
      fonts.then(() => { scan(); ScrollTrigger.refresh(); });
    }

    const frame = requestAnimationFrame(configure);
    const rescan = () => { scan(); ScrollTrigger.refresh(); };
    motion.addEventListener("change", configure);
    window.addEventListener("mm:reveals", rescan);
    const done = () => { release(); settleFirstView(); };
    window.addEventListener("mm:curtain-lift", release);
    window.addEventListener("mm:curtain-done", done);
    const offScroll = onScroll(st => atEnd(st.y));
    window.addEventListener("resize", sized, { passive: true });
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("focusin", onFocus);
      cancelAnimationFrame(frame);
      window.clearTimeout(releaseTimer);
      window.clearTimeout(retryTimer);
      window.clearTimeout(safetyTimer);
      motion.removeEventListener("change", configure);
      window.removeEventListener("mm:reveals", rescan);
      window.removeEventListener("mm:curtain-lift", release);
      window.removeEventListener("mm:curtain-done", done);
      offScroll();
      sizes.disconnect();
      window.removeEventListener("resize", sized);
      reset();
    };
  }, [path]);

  return null;
}
