import type { CSSProperties } from "react";

/** The four inks of the mark (direction §2.1): brand ink on light, ivory on red, Maison red, on-dark on night. */
export type Tone = "ink" | "ivory" | "red" | "on-dark";

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

/* ── internal helpers (not exported from the folder) ─────────────────────── */

/** Props every graphic accepts. */
export type GraphicBase = { className?: string; style?: CSSProperties };

/** CSS custom properties are allowed in style objects. */
export type CSSVars = CSSProperties & Record<`--${string}`, string | number | undefined>;

/** Number → px, strings pass through. */
export const px = (v: number | string | undefined) => (v === undefined ? undefined : typeof v === "number" ? `${v}px` : v);

/** Token behind each tone. */
export const TONE: Record<Tone, string> = {
  ink: "var(--ink-brand)",
  ivory: "var(--ivory)",
  red: "var(--maison)",
  "on-dark": "var(--on-dark)",
};
