// Public motion API. Import from "lib/motion" (relative path):
//   import { gsap, ScrollTrigger, EASE, DUR, STAGGER, MQ, useMotion, revealLines } from "../../lib/motion";
export { gsap, ScrollTrigger, CustomEase, registerMotion } from "./gsap";
export {
  EASE, EASE_CURVES, EASE_PATHS, DUR, LEAVE, STAGGER, MQ, prefersReducedMotion, isFinePointer, isMobile,
} from "./tokens";
export { splitText, lineDelays, type Split } from "./split";
export { armLecture, LECTURE_TRAVEL, type Lecture } from "./lecture";
export { revealLines, revealImage, revealRise, parallax, refreshWhenSettled } from "./reveal";
export { magnetic } from "./magnetic";
export {
  initSmoothScroll, isSmoothScrolling, onScroll, getScroll, scrollToTarget, lockScroll, unlockScroll,
  claimScroll, onScrollClaim, refreshTempo, getTempo,
  type ScrollState, type ScrollToOptions, type Tempo,
} from "./scroll";
export { useMotion, type MotionTools } from "./useMotion";
// « Les plans »: the depth engine (direction §2.10).
export { installDepth, refreshDepth, depthScene, depthArrival, depthQ, souffle, SOUFFLE, type DepthHandle } from "./depth";
// « Le repos »: the life of a page at rest (far planes breathe, html[data-repos], [data-lumiere] drifts).
export { installRepos, reposLevel, isResting, onRepos, respiration, RESPIRATION } from "./repos";
// « Les points deviennent matière »: the §9.17 reveal for a picture in the DOM (the menu window, a framed picture).
export { surveyPoints, paintPoints, armPoints, revealPoints, pointsEntry, type PointsField, type PointsGround, type PointsReveal } from "./points";
// « Trois sols »: the light watcher.
export {
  installLight, refreshLight, setHour, getHour, groundOf, toneOfGround, HOURS, type Hour, type Ground,
} from "./light";
// v4 moves (direction §6.2).
export { insetFromRect, lerpRect, relativeRect, fullRect, coverFit } from "./geometry";
export {
  windowOpen, recede, stageLight, litWords, sheetFrom, sheetClose, flight,
  type WindowOpenOptions, type SheetOptions, type FlightOptions,
} from "./scenes";
export {
  HOME_SOFT, emit, isRouteRunning, whenRouteSettled, whenIntroDone, markModal, forceHeaderTone, getForcedHeaderTone,
  forceHeaderGround, getForcedHeaderGround, navigate, signalReady,
  pageDepth, type RouteKind, type RouteDirection, type HeaderTone, type HeaderGround,
} from "./route";
