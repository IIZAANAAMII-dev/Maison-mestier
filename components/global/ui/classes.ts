// Class builders shared by the server-safe and the client controls (no React here).
export type PillVariant = "ink" | "red" | "tint" | "on-dark" | "on-dark-2" | "glass" | "on-red" | "on-red-2";
export type PillSize = "sm" | "md" | "block";
export type ForcedState = "hover" | "active" | "focus";

export function pillClass(variant: PillVariant = "ink", size: PillSize = "md", extra?: string, state?: ForcedState) {
  return ["pill", `pill--${variant}`, size !== "md" && `pill--${size}`, state && `is-${state}`, extra].filter(Boolean).join(" ");
}
