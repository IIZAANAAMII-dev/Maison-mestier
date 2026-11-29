// Public motion API. Import from "@/lib/motion" equivalents (relative path):
//   import { gsap, ScrollTrigger, EASE, DUR, STAGGER, MQ, useMotion, revealLines } from "../../lib/motion";
export { gsap, ScrollTrigger, CustomEase, registerMotion } from "./gsap";
export { EASE, EASE_CURVES, DUR, STAGGER, MQ, prefersReducedMotion, isFinePointer } from "./tokens";
export { splitText, lineDelays, type Split } from "./split";
export { revealLines, revealImage, revealRise, parallax, refreshWhenSettled } from "./reveal";
export { magnetic } from "./magnetic";
export {
  initSmoothScroll, isSmoothScrolling, onScroll, getScroll, scrollToTarget, lockScroll, unlockScroll,
  type ScrollState, type ScrollToOptions,
} from "./scroll";
export { useMotion, type MotionTools } from "./useMotion";
