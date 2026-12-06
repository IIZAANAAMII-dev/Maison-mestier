import { gsap } from "./gsap";
import { claimScroll, isSmoothScrolling, onScrollClaim, registerWheelLanding, scrollToTarget } from "./scroll";

export type HomeStop = { at: number; key: string; kind?: "carousel" };
type Intent = { source: "wheel" | "touch"; from: number; sign: -1 | 1; input: number; time: number };

const near = 8; // native integer pixels / small trackpad reversals
const READING_CONTROLS = "input, textarea, select, [contenteditable=true], dialog, .gx-arrow, .gx-chip, .gx-folio-controls, .gx-folio-go";
const BLOCKERS = "[data-modal], [data-menu-open], [data-route], [data-vt], [data-scroll-locked]";

function nextStop(stops: HomeStop[], y: number, intent: Intent, h: number): HomeStop | undefined {
  const way = intent.sign;
  const traveled = way * (y - intent.from);
  if (traveled < (intent.source === "touch" ? 22 : 15) || intent.input < (intent.source === "touch" ? 23 : 36)) return;
  const ordered = way === 1 ? stops : stops.slice().reverse();
  // Never send a short nudge back to the pose it started from. Once a
  // deliberate flick has passed several poses, keep the closest new one.
  const advances = ordered.filter(p => way * (p.at - intent.from) > near);
  if (!advances.length) return;
  const landed = advances.reduce((a, b) => Math.abs(a.at - y) <= Math.abs(b.at - y) ? a : b);
  const ahead = advances.find(p => way * (p.at - y) > near);
  const behind = way * (landed.at - y) < 0;
  const enoughOnPose = Math.abs(landed.at - y) <= Math.min(42, h * .06);
  const lastCard = stops.slice().reverse().find(p => p.kind === "carousel");
  const firstCard = stops.find(p => p.kind === "carousel");
  const fromCarousel = intent.source === "touch" && !!firstCard && !!lastCard
    && intent.from >= firstCard.at - near && intent.from <= lastCard.at + near;
  // Native inertia may pass a card by a few pixels. On touch, settle on
  // the card in view instead of throwing the reader into the next scene.
  const cardStillHere = fromCarousel && landed.kind === "carousel" && Math.abs(landed.at - y) <= h * .12;
  const choice = !behind || enoughOnPose || cardStillHere ? landed : ahead ?? landed;
  if (fromCarousel && way === 1 && lastCard && intent.from < lastCard.at - near
      && choice.kind !== "carousel" && traveled < h * .42) return;

  // A wide empty interval or an inertial flick is not an excuse to pitch
  // the reader across the page, or to pull upward against a large gesture.
  // (touch, outside the ring: the next pose is always within one gesture — « Nos essentiels » → « Trois études »
  // → « Du papier à l'écran » are 1.03 screens apart on a phone, and .97 left two dead swipes before each of them)
  const maxForward = h * (intent.source === "touch" ? (fromCarousel ? .43 : 1.75) : 1.30);
  const maxBack = Math.min(105, h * .16);
  const correction = way * (choice.at - y);
  if (correction > maxForward || correction < -maxBack) return;
  return choice;
}

/* Home only; it listens rather than replacing native scroll. Gallery
   controls and anchor/history arrival are not treated as scroll gestures. */
export function mountHomeSnap(reel: HTMLElement, stopsNow: () => HomeStop[], height: () => number, syncReel: () => void) {
  const abort = new AbortController();
  const passive: AddEventListenerOptions = { passive: true, capture: true, signal: abort.signal };
  const page = document.documentElement;
  let intent: Intent | null = null;
  let finger: { x: number; y: number; start: number; axis?: "x" | "y"; step: number } | null = null;
  let timer = 0, lastWheel = 0, glide = 0;
  const ease = gsap.parseEase("power2.inOut");

  const canSnap = () => reel.isConnected && !document.hidden && !reel.hasAttribute("data-ring-rail")
    && !page.matches(BLOCKERS) && !page.getAttribute("data-curtain")
    && !document.querySelector("dialog[open]")
    && !(document.activeElement?.matches("input, textarea, select, [contenteditable=true]"));
  const inRange = (y: number, direction: -1 | 1) => {
    const stops = stopsNow();
    const first = stops[0], last = stops.at(-1);
    return !!first && !!last && y >= first.at - near && y <= last.at + near
      && !(direction === 1 && y >= last.at - near);
  };
  function cancel() {
    window.clearTimeout(timer);
    intent = null;
    cancelAnimationFrame(glide);
    glide = 0;
  }
  function stopInput() { finger = null; cancel(); }
  function settle() {
    timer = 0;
    const move = intent;
    intent = null;
    const y = window.scrollY, viewport = height();
    if (!move || !canSnap() || !viewport || !inRange(move.from, move.sign) || !inRange(y, move.sign)
        || performance.now() - move.time > 2200) return;
    const target = nextStop(stopsNow(), y, move, viewport);
    if (!target || Math.abs(target.at - y) <= 2) return;
    // Wall time, rather than accumulated ticker time: a slow renderer
    // must not stretch a release into several seconds of captive scroll.
    // (a pose a screen away gets the time its subject needs to travel: the stand and its points cross the frame
    // inside this glide; a card of the ring stays brisk)
    const duration = Math.min(1040, Math.max(430, 390 + Math.abs(target.at - y) * 1000 / (viewport * 1.9)));
    claimScroll("home-snap");
    const from = performance.now(), distance = target.at - y;
    const frame = (now: number) => {
      glide = 0;
      if (!canSnap()) return;
      const t = Math.max(0, Math.min(1, (now - from) / duration));
      scrollToTarget(y + distance * ease(t), { immediate: true, focus: false, onComplete: syncReel });
      if (t < 1) glide = requestAnimationFrame(frame);
    };
    glide = requestAnimationFrame(frame);
  }
  function waitForCalm() {
    if (!intent || finger || glide) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(settle, intent.source === "touch" ? 175 : 145);
  }
  /* The desktop wheel (client review, 5 Dec: « les à-coups à l'entrée, à la sortie et quand on inverse le sens »).
     It used to project the run and accept a pose only within 1.3 screens of that projection: between distant poses
     (the film, « Nos essentiels » → « Trois études » → « Du papier à l'écran »), two notches out of three moved the
     page 100 px and the third threw it 1 240 px; going back, one notch from a section's top went back 1 168 px.
     Now one notch is one pose, the same way in both directions: the first pose past the run's start, one more per
     further notch of the same run; a trackpad's stream lands on the pose nearest to where it would carry the page,
     never short of the next one. The page reaches it by a timed glide (lib/motion/scroll.ts glideTo). */
  const offWheel = registerWheelLanding((e, move) => {
    const viewport = height();
    if (!viewport || !canSnap() || !inRange(move.from, move.direction)
        || (e.target instanceof Element && e.target.closest(READING_CONTROLS))) return;
    if (move.input < (move.fine ? 24 : 4)) return;
    const way = move.direction;
    const stops = stopsNow();
    const ahead = (way === 1 ? stops : stops.slice().reverse()).filter(p => way * (p.at - move.from) > near);
    if (!ahead.length) return;
    let k = Math.max(0, move.notches - 1);
    if (move.fine) {
      k = ahead.reduce((best, p, i) => Math.abs(p.at - move.projected) < Math.abs(ahead[best].at - move.projected) ? i : best, 0);
    }
    const pick = ahead[Math.min(k, ahead.length - 1)];
    // a pose farther than three screens for one gesture is not a reading pose: free scroll gets there
    if (Math.abs(pick.at - move.from) > viewport * 3 * (k + 1)) return;
    return pick.at;
  });
  window.addEventListener("wheel", e => {
    // The desktop wheel controller resolves its pose before it starts moving.
    // The passive snap remains only for wheel input the smoother does not own.
    if (isSmoothScrolling()) { if (e.isTrusted) stopInput(); return; }
    if (!e.isTrusted || e.ctrlKey || e.metaKey || e.shiftKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) {
      if (e.isTrusted) stopInput();
      return;
    }
    const now = performance.now(), sign = e.deltaY > 0 ? 1 : -1;
    const pixels = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height() : 1);
    if (glide) cancel();
    if (!canSnap() || !inRange(window.scrollY, sign) || (e.target instanceof Element && e.target.closest(READING_CONTROLS))) { stopInput(); return; }
    if (!intent || intent.source !== "wheel" || now - lastWheel > 260 || intent.sign !== sign) {
      // Tiny recoil at the tail of a trackpad gesture is not a new intention.
      if (intent?.sign !== sign && pixels < 4) return;
      intent = { source: "wheel", from: window.scrollY, sign, input: 0, time: now };
    }
    lastWheel = now;
    intent.input += pixels;
    intent.time = now;
    waitForCalm();
  }, passive);
  window.addEventListener("touchstart", e => {
    if (!e.isTrusted) return;
    stopInput();
    if (e.touches.length !== 1 || !canSnap() || (e.target instanceof Element && e.target.closest(READING_CONTROLS))) return;
    const t = e.touches[0];
    finger = { x: t.clientX, y: t.clientY, start: window.scrollY, step: 0 };
  }, passive);
  window.addEventListener("touchmove", e => {
    if (!finger || !e.isTrusted) return;
    if (e.touches.length !== 1) { stopInput(); return; }
    const t = e.touches[0], dx = Math.abs(finger.x - t.clientX), dy = finger.y - t.clientY;
    if (!finger.axis && Math.max(dx, Math.abs(dy)) > 12) finger.axis = Math.abs(dy) > dx * 1.15 ? "y" : "x";
    if (finger.axis === "y") finger.step = dy;
  }, passive);
  window.addEventListener("touchend", e => {
    const f = finger;
    finger = null;
    if (!e.isTrusted || !f || f.axis !== "y" || Math.abs(f.step) < 23 || e.touches.length) return;
    intent = { source: "touch", from: f.start, sign: f.step > 0 ? 1 : -1, input: Math.abs(f.step), time: performance.now() };
    waitForCalm();
  }, passive);
  window.addEventListener("scroll", waitForCalm, passive);
  for (const event of ["pointerdown", "touchcancel", "click", "keydown", "hashchange", "popstate", "pagehide", "pageshow", "resize", "mm:route-start", "mm:modal", "mm:menu"]) {
    window.addEventListener(event, stopInput, passive);
  }
  // Another controller takes the page (a carousel travel, an anchor glide): this glide and its intent stop.
  const offClaim = onScrollClaim(owner => { if (owner !== "home-snap") stopInput(); });
  return () => { abort.abort(); offClaim(); offWheel(); stopInput(); };
}
