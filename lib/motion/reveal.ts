// Reusable reveal recipes. Each returns the tween/timeline (or null under
// reduced motion, where content simply stays visible). Call them inside a
// gsap.context / useMotion() so they are reverted on unmount.
import { gsap, ScrollTrigger } from "./gsap";
import { DUR, EASE, STAGGER, isMobile, prefersReducedMotion } from "./tokens";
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

/** Masked line reveal (direction §2.6 rule 8): words rise from under their line, line by line
 * (yPercent 150 → 0, 1.1 s mm-out, stagger .08; mobile 1.0 / .07). Never letters: `chars` is ignored. */
export function revealLines(el: HTMLElement | null, opts: Common & { stagger?: number; duration?: number; chars?: boolean } = {}) {
  if (!el || prefersReducedMotion()) return null;
  const mobile = isMobile();
  const split = splitText(el);
  const delays = lineDelays(split, opts.stagger ?? (mobile ? 0.07 : STAGGER.lines));
  return gsap.fromTo(split.inners,
    { yPercent: 150, y: 0 },
    {
      yPercent: 0, y: 0, // explicit: a transform left by CSS would otherwise be kept as y px
      duration: opts.duration ?? (mobile ? 1 : DUR.lines), ease: EASE.out,
      delay: opts.delay ?? 0,
      stagger: (i: number) => delays(i),
      scrollTrigger: trigger(el, opts.scrollTrigger),
    });
}

/** Image arrival: the frame rises 32 px and fades in, the picture inside settles from 1.06 (1.2 s mm-out).
 * The frame keeps its radius (no square clip wipe). `from` and `scale` kept for older call sites. */
export function revealImage(el: HTMLElement | null, opts: Common & { from?: "bottom" | "top" | "left" | "right" | "center"; scale?: number } = {}) {
  if (!el || prefersReducedMotion()) return null;
  const media = el.querySelector("img, video, canvas, picture") ?? null;
  const tl = gsap.timeline({ delay: opts.delay ?? 0, scrollTrigger: trigger(el, opts.scrollTrigger) });
  tl.fromTo(el, { y: 32, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1, ease: EASE.out, clearProps: "transform,opacity" });
  if (media) tl.fromTo(media, { scale: opts.scale ?? 1.06 }, { scale: 1, duration: 1.2, ease: EASE.out, clearProps: "scale,transform" }, 0);
  return tl;
}

/** Soft rise for copy, labels, buttons, list rows. Accepts one element or many (staggered). */
export function revealRise(targets: Element | Element[] | NodeListOf<Element> | null, opts: Common & { y?: number; stagger?: number } = {}) {
  if (!targets || prefersReducedMotion()) return null;
  const list = targets instanceof Element ? [targets] : Array.from(targets);
  if (!list.length) return null;
  return gsap.fromTo(list,
    { y: opts.y ?? 24, opacity: 0 },
    {
      y: 0, opacity: 1, duration: DUR.sheet, ease: EASE.out,
      delay: opts.delay ?? 0, stagger: opts.stagger ?? STAGGER.items,
      clearProps: "transform,opacity",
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
  // (8 Dec) never in the middle of a scroll: a forced refresh rewinds the page to its top and back, and a phone ends
  // a swipe's glide on it (the load event can come seconds into the first swipes). Then it waits for the scroll's end.
  const refresh = () => ScrollTrigger.refresh(ScrollTrigger.isScrolling());
  document.fonts?.ready.then(refresh);
  if (document.readyState !== "complete") window.addEventListener("load", refresh, { once: true });
}
