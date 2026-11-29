"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { DUR, EASE, STAGGER, ScrollTrigger, gsap, lineDelays, prefersReducedMotion, splitText } from "../../lib/motion";

/**
 * Declarative scroll reveals. Add data-reveal="<kind>" in markup, nothing else.
 *   title | lines   line-mask reveal (words rise from under their line; <i> accents kept)
 *   chars           letter by letter (short display words only)
 *   figure | image  clip-path wipe of the frame + the picture settles from a zoom
 *                   (data-reveal-from="bottom|top|left|right|center")
 *   copy | rise | label   soft rise + fade
 *   row             slides in from the left
 *   stagger         its direct children rise one after another
 *   <anything else> state only: data-reveal-state goes "waiting" -> "shown", animate it in your CSS
 * Optional: data-reveal-delay="0.2" (seconds).
 * Elements already on screen at load are left untouched (never hide the first view).
 * Reduced motion: nothing is hidden, states are not set.
 * Content rendered later can call window.dispatchEvent(new Event("mm:reveals")).
 */
const GSAP_KINDS = new Set(["title", "lines", "chars", "figure", "image", "copy", "rise", "label", "row", "stagger"]);

function build(el: HTMLElement): gsap.core.Animation | null {
  const kind = el.dataset.reveal || "";
  const delay = parseFloat(el.dataset.revealDelay || "") || 0;
  switch (kind) {
    case "title":
    case "lines":
    case "chars": {
      const chars = kind === "chars";
      const split = splitText(el, { chars });
      const delays = lineDelays(split, STAGGER.lines);
      return gsap.fromTo(chars ? split.chars : split.inners, { yPercent: 118, rotate: chars ? 0 : 2.5 }, {
        yPercent: 0, rotate: 0, duration: DUR.l, ease: EASE.out, delay, paused: true,
        stagger: chars ? STAGGER.chars : (i: number) => delays(i),
      });
    }
    case "figure":
    case "image": {
      const from = ({
        bottom: "inset(100% 0% 0% 0%)", top: "inset(0% 0% 100% 0%)", left: "inset(0% 100% 0% 0%)",
        right: "inset(0% 0% 0% 100%)", center: "inset(14% 14% 14% 14%)",
      } as Record<string, string>)[el.dataset.revealFrom || "bottom"] || "inset(100% 0% 0% 0%)";
      const media = el.matches("img,video,canvas") ? null : el.querySelector("img,video,canvas");
      const tl = gsap.timeline({ paused: true, delay });
      tl.fromTo(el, { clipPath: from }, { clipPath: "inset(0% 0% 0% 0%)", duration: DUR.l * 1.15, ease: EASE.inOut, clearProps: "clipPath" });
      if (media) tl.fromTo(media, { scale: 1.2 }, { scale: 1, duration: DUR.xl, ease: EASE.out, clearProps: "scale,transform" }, 0);
      return tl;
    }
    case "row":
      return gsap.fromTo(el, { x: -24, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: DUR.m, ease: EASE.out, delay, paused: true, clearProps: "transform,opacity,visibility" });
    case "stagger":
      return gsap.fromTo(Array.from(el.children), { y: 32, autoAlpha: 0 }, {
        y: 0, autoAlpha: 1, duration: DUR.m, ease: EASE.out, delay, stagger: STAGGER.items, paused: true, clearProps: "transform,opacity,visibility",
      });
    default: // copy, rise, label
      return gsap.fromTo(el, { y: kind === "label" ? 12 : 26, autoAlpha: 0 }, {
        y: 0, autoAlpha: 1, duration: DUR.m, ease: EASE.out, delay, paused: true, clearProps: "transform,opacity,visibility",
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
    // Short elements at the very end of a page may never reach 88%: release them at the bottom.
    const atEnd = () => {
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4) {
        pending.forEach(play => play());
        pending.clear();
      }
    };

    function scan() {
      if (!motion.matches) return;
      if (!ctx) ctx = gsap.context(() => {});
      const fresh = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]")).filter(el => !seen.has(el) && !el.hasAttribute("data-reveal-state"));
      // Measure everything before touching anything.
      const below = fresh.filter(el => el.getBoundingClientRect().top >= window.innerHeight * 0.96);
      fresh.forEach(el => seen.add(el));
      ctx.add(() => {
        for (const el of below) {
          const kind = el.dataset.reveal || "";
          el.dataset.revealState = "waiting";
          const animation = GSAP_KINDS.has(kind) ? build(el) : null;
          const play = () => {
            if (el.dataset.revealState === "shown") return;
            el.dataset.revealState = "shown";
            animation?.play();
          };
          pending.add(play);
          ScrollTrigger.create({ trigger: el, start: "top 88%", once: true, onEnter: play });
        }
      });
    }
    function reset() {
      pending.clear();
      ctx?.revert();
      ctx = null;
      document.querySelectorAll<HTMLElement>("[data-reveal-state]").forEach(el => el.removeAttribute("data-reveal-state"));
      document.querySelectorAll<HTMLElement>("[data-reveal][data-split]").forEach(el => {
        (el as HTMLElement & { __mmSplit?: { revert: () => void } }).__mmSplit?.revert();
      });
    }
    function configure() {
      reset();
      if (prefersReducedMotion()) return;
      scan();
      ScrollTrigger.refresh();
    }

    const frame = requestAnimationFrame(configure);
    const rescan = () => { scan(); ScrollTrigger.refresh(); };
    motion.addEventListener("change", configure);
    window.addEventListener("mm:reveals", rescan);
    window.addEventListener("scroll", atEnd, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      motion.removeEventListener("change", configure);
      window.removeEventListener("mm:reveals", rescan);
      window.removeEventListener("scroll", atEnd);
      reset();
    };
  }, [path]);

  return null;
}
