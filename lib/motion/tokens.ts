// Motion tokens. Mirrors the CSS custom properties declared in app/globals.css
// (--ease-*, --dur-*, --stagger-*). Use the names, not raw numbers.

/** CustomEase curves registered by lib/motion/gsap.ts — use them as `ease: "mm-out"`. */
export const EASE_CURVES = {
  /** Default arrival: fast start, long silky settle (reveals, image scale-ins). */
  "mm-out": "0.16, 1, 0.3, 1",
  /** Symmetric, weighty: curtains, wipes, pinned scene moves, menu. */
  "mm-in-out": "0.76, 0, 0.24, 1",
  /** Leaving: things that go away accelerate out. */
  "mm-in": "0.55, 0, 0.9, 0.35",
  /** Gentle, for colour/opacity and small UI. */
  "mm-soft": "0.22, 0.61, 0.36, 1",
  /** Lacquer: slight overshoot for seals, stamps, magnetic release. */
  "mm-press": "0.34, 1.45, 0.64, 1",
} as const;

export const EASE = {
  out: "mm-out",
  inOut: "mm-in-out",
  in: "mm-in",
  soft: "mm-soft",
  press: "mm-press",
  /** For scrubbed timelines: always linear, the scroll is the ease. */
  scrub: "none",
} as const;

/** Seconds. */
export const DUR = {
  xs: 0.2,  // hover colour, focus
  s: 0.45,  // buttons, small UI, cursor state
  m: 0.8,   // copy reveals, labels
  l: 1.1,   // titles (line masks), image wipes
  xl: 1.6,  // curtains, hero entrances
} as const;

/** Seconds between items. */
export const STAGGER = {
  chars: 0.018,
  words: 0.04,
  lines: 0.085,
  items: 0.07,  // cards, list rows
} as const;

/** Media queries used everywhere (use with gsap.matchMedia()). */
export const MQ = {
  motion: "(prefers-reduced-motion: no-preference)",
  reduce: "(prefers-reduced-motion: reduce)",
  fine: "(hover: hover) and (pointer: fine)",
  mobile: "(max-width: 760px)",
  tablet: "(max-width: 1024px)",
  desktop: "(min-width: 1025px)",
} as const;

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia(MQ.reduce).matches;
export const isFinePointer = () =>
  typeof window !== "undefined" && window.matchMedia(MQ.fine).matches;
