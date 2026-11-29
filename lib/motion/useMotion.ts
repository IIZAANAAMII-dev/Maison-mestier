"use client";
// useMotion: the one hook section builders use for GSAP in React.
//
//   const root = useRef<HTMLElement>(null);
//   useMotion(root, ({ gsap, ScrollTrigger, mm, reduce }) => {
//     mm.add(MQ.desktop, () => { ...desktop timeline... });
//     mm.add(MQ.mobile, () => { ...shorter mobile version... });
//   }, []);
//
// Everything created inside (tweens, ScrollTriggers, matchMedia branches, split text
// created through lib/motion helpers) is reverted on unmount / deps change.
// When the user prefers reduced motion the callback still runs with reduce = true so
// you can set final states; most helpers already no-op in that case.
import { useLayoutEffect, useEffect, type DependencyList, type RefObject } from "react";
import { gsap, ScrollTrigger } from "./gsap";
import { prefersReducedMotion } from "./tokens";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export type MotionTools = {
  gsap: typeof gsap;
  ScrollTrigger: typeof ScrollTrigger;
  /** A gsap.matchMedia() scoped to this effect. */
  mm: gsap.MatchMedia;
  reduce: boolean;
  scope: HTMLElement;
};

export function useMotion(
  scope: RefObject<HTMLElement | null>,
  setup: (tools: MotionTools) => void | (() => void),
  deps: DependencyList = [],
) {
  useIsoLayoutEffect(() => {
    const el = scope.current;
    if (!el) return;
    const mm = gsap.matchMedia(el);
    let cleanup: void | (() => void);
    const ctx = gsap.context(() => {
      cleanup = setup({ gsap, ScrollTrigger, mm, reduce: prefersReducedMotion(), scope: el });
    }, el);
    return () => {
      if (typeof cleanup === "function") cleanup();
      mm.revert();
      ctx.revert();
      el.querySelectorAll<HTMLElement>("[data-split]").forEach(node => {
        (node as HTMLElement & { __mmSplit?: { revert: () => void } }).__mmSplit?.revert();
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
