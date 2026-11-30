// Motion tokens (direction §2.10, study-transitions §1.1–1.2). CSS twins in app/globals.css
// (--ease-*, --t-*). Use the names, never raw numbers.

/** Cubic curves registered as CustomEase by lib/motion/gsap.ts: use them as `ease: "mm-out"`. */
export const EASE_CURVES = {
  /** Arrivals, line reveals, flights. */
  "mm-out": "0.16, 1, 0.3, 1",
  /** Hover, colour, small UI. */
  "mm-ui": "0.28, 0.11, 0.32, 1",
  /** The intro opening, click-driven covers (V03). */
  "mm-in-out": "0.76, 0, 0.24, 1",
  /** Every geometry inside a scrubbed scene (clip insets, radius, dock transform, crossfade mapping). */
  "mm-glide": "0.45, 0, 0.2, 1",
  /** Departures. */
  "mm-in": "0.55, 0, 0.9, 0.35",
} as const;

/**
 * Path eases (CustomEase SVG data). mm-sheet: a critically damped spring with a 1–3 % overshoot,
 * the only overshoot allowed (sheets, cookie card, toasts, dialogs, the segmented thumb).
 */
export const EASE_PATHS = {
  "mm-sheet": "M0,0 C0.12,0.62 0.2,0.96 0.42,1.012 C0.6,1.03 0.78,1 1,1",
} as const;

export const EASE = {
  out: "mm-out",
  ui: "mm-ui",
  inOut: "mm-in-out",
  glide: "mm-glide",
  sheet: "mm-sheet",
  in: "mm-in",
  /** A page or a stage receding: a weight being set down. */
  recede: "power2.inOut",
  /** A route sheet rising. */
  rise: "power3.out",
  /** For scrubbed timelines: always linear, the scroll is the ease. */
  scrub: "none",
} as const;

/** Seconds (direction §2.10). Leaving is always ≈ 1.4 × faster than arriving: see LEAVE. */
export const DUR = {
  /** Press: .12 s linear, scale .97. */
  press: 0.12,
  /** Hover, colour, focus. */
  hover: 0.32,
  /** Small UI (tone swap, disclosure, segmented thumb). */
  ui: 0.45,
  /** Sheets, dialogs, menu. */
  sheet: 0.8,
  /** Masked line reveals (mobile 1.0). */
  lines: 1.1,
  /** Page to page (mobile .95). */
  route: 1.1,
} as const;

/** Departure speed-up: `tl.timeScale(LEAVE).reverse()`. */
export const LEAVE = 1.45;

/** Seconds between items. */
export const STAGGER = {
  /** Masked lines (mobile .07), at most six lines. */
  lines: 0.08,
  /** Menu links. */
  links: 0.045,
  /** Cards, list rows, contents of a card. */
  items: 0.05,
  words: 0.04,
} as const;

/** Media queries used everywhere (use with gsap.matchMedia()). */
export const MQ = {
  motion: "(prefers-reduced-motion: no-preference)",
  reduce: "(prefers-reduced-motion: reduce)",
  fine: "(hover: hover) and (pointer: fine)",
  /** Phones (radius and grid tokens switch at 767). */
  mobile: "(max-width: 767px)",
  tablet: "(max-width: 1023px)",
  desktop: "(min-width: 1024px)",
  /** Touch-first devices (phones, tablets): native momentum, no cursor label, no magnetism, no drift. */
  coarse: "(hover: none), (pointer: coarse)",
  /** Reduced transparency: glass becomes solid. */
  opaque: "(prefers-reduced-transparency: reduce)",
} as const;

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia(MQ.reduce).matches;
export const isFinePointer = () =>
  typeof window !== "undefined" && window.matchMedia(MQ.fine).matches;
export const isMobile = () =>
  typeof window !== "undefined" && window.matchMedia(MQ.mobile).matches;
