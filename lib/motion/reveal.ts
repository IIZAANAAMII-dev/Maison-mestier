// Reusable reveal recipes. Each returns the tween/timeline (or null under
// reduced motion, where content simply stays visible). Call them inside a
// gsap.context / useMotion() so they are reverted on unmount.
import { gsap, ScrollTrigger } from "./gsap";
import { DUR, EASE, STAGGER, prefersReducedMotion } from "./tokens";
import { lineDelays, splitText } from "./split";

type Trigger = boolean | ScrollTrigger.Vars;
type Common = {
  delay?: number;
  /** true (default) = plays once when the element enters at 85% of the viewport. false = plays now. */
  scrollTrigger?: Trigger;
};

const trigger = (el: Element, st: Trigger | undefined): ScrollTrigger.Vars | undefined => {
  if (st === false) return undefined;
  return { trigger: el, start: "top 85%", once: true, ...(typeof st === "object" ? st : {}) };
};

/** Line-mask title reveal: words rise from under their line, line by line. Keeps <i> accents. */
export function revealLines(el: HTMLElement | null, opts: Common & { stagger?: number; duration?: number; chars?: boolean } = {}) {
  if (!el || prefersReducedMotion()) return null;
  const split = splitText(el, { chars: opts.chars });
  const targets = opts.chars ? split.chars : split.inners;
  const delays = lineDelays(split, opts.stagger ?? STAGGER.lines);
  return gsap.fromTo(targets,
    { yPercent: 118, rotate: opts.chars ? 0 : 2.5 },
    {
      yPercent: 0, rotate: 0,
      duration: opts.duration ?? DUR.l, ease: EASE.out,
      delay: opts.delay ?? 0,
      stagger: opts.chars ? STAGGER.chars : (i: number) => delays(i),
      scrollTrigger: trigger(el, opts.scrollTrigger),
    });
}

/** Image wipe: the frame opens with a clip-path, the picture inside settles from a slight zoom. */
export function revealImage(el: HTMLElement | null, opts: Common & { from?: "bottom" | "top" | "left" | "right" | "center"; scale?: number } = {}) {
  if (!el || prefersReducedMotion()) return null;
  const from = {
    bottom: "inset(100% 0% 0% 0%)", top: "inset(0% 0% 100% 0%)",
    left: "inset(0% 100% 0% 0%)", right: "inset(0% 0% 0% 100%)",
    center: "inset(18% 18% 18% 18% round 2rem)",
  }[opts.from ?? "bottom"];
  const media = el.querySelector("img, video, canvas, picture") ?? null;
  const tl = gsap.timeline({ delay: opts.delay ?? 0, scrollTrigger: trigger(el, opts.scrollTrigger) });
  tl.fromTo(el, { clipPath: from }, { clipPath: "inset(0% 0% 0% 0% round 0rem)", duration: DUR.l * 1.15, ease: EASE.inOut, clearProps: "clipPath" });
  if (media) tl.fromTo(media, { scale: opts.scale ?? 1.22 }, { scale: 1, duration: DUR.xl, ease: EASE.out, clearProps: "scale,transform" }, 0);
  return tl;
}

/** Soft rise for copy, labels, buttons, list rows. Accepts one element or many (staggered). */
export function revealRise(targets: Element | Element[] | NodeListOf<Element> | null, opts: Common & { y?: number; stagger?: number } = {}) {
  if (!targets || prefersReducedMotion()) return null;
  const list = targets instanceof Element ? [targets] : Array.from(targets);
  if (!list.length) return null;
  return gsap.fromTo(list,
    { y: opts.y ?? 28, autoAlpha: 0 },
    {
      y: 0, autoAlpha: 1, duration: DUR.m, ease: EASE.out,
      delay: opts.delay ?? 0, stagger: opts.stagger ?? STAGGER.items,
      clearProps: "transform,opacity,visibility",
      scrollTrigger: trigger(list[0], opts.scrollTrigger),
    });
}

/** Scrubbed parallax drift. amount is in % of the element's height (positive = moves up). */
export function parallax(el: Element | null, { amount = 12, scale = 1, trigger: t }: { amount?: number; scale?: number; trigger?: Element } = {}) {
  if (!el || prefersReducedMotion()) return null;
  return gsap.fromTo(el, { yPercent: -amount / 2, scale }, {
    yPercent: amount / 2, scale, ease: EASE.scrub,
    scrollTrigger: { trigger: t ?? el, start: "top bottom", end: "bottom top", scrub: true },
  });
}

/** Re-measure every ScrollTrigger once fonts and late images have settled. */
export function refreshWhenSettled() {
  if (typeof window === "undefined") return;
  const refresh = () => ScrollTrigger.refresh();
  document.fonts?.ready.then(refresh);
  if (document.readyState !== "complete") window.addEventListener("load", refresh, { once: true });
}
