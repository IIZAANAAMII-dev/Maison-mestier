import type { CSSProperties, MutableRefObject } from "react";
import type { Pilote } from "./anime";

/**
 * Ink of a drawing (direction §9.11).
 *   ink         hairlines in the drawing ink on porcelain or paper; no red.
 *   red-accent  the same, and the drawing's one accent line in Maison red (mind « one red thing per viewport »).
 *   ivory       ivory hairlines on lacquer or graphite; the accent line in full ivory.
 */
export type Ton = "ink" | "ivory" | "red-accent";

/** What a line is, which sets its weight and its ink (dessins.css). */
export type Nature =
  /** Profile: the outline of a piece. 1.25 px. */
  | "trait"
  /** Detail: reeds, frames, inner edges. 1 px, lighter. */
  | "fin"
  /** Construction and hidden lines, guides. 1 px, faint. */
  | "guide"
  /** Plan cut outlines. 1.25 px, darkest. */
  | "coupe"
  /** Dimension lines, extension lines, arrowheads, leaders. 1 px. */
  | "cote"
  /** The one accent line of the drawing (red in tone « red-accent »). 1.25 px. */
  | "accent"
  /** A very light wash (the only fill allowed): a cut solid, a lit surface. */
  | "lavis"
  /** Background grid (Quadrillage only): minor and major lines. */
  | "grille"
  | "grille-forte";

/** One stroke of a drawing. Strokes with the same `o` draw together; lower `o` draws first. */
export type Trait = {
  d: string;
  k: Nature;
  /** Stroke order (0 first). */
  o: number;
  /** Redraws on hover when the component has `hover` (dimension lines, the accent). */
  r?: boolean;
  /** Belongs to a label (a leader): hidden with the labels. */
  l?: boolean;
};

/** A label (Inter, 12 px on screen whatever the drawing's size). */
export type Legende = {
  x: number;
  y: number;
  t: string;
  /** Appears with the stroke group `o`, after its line. */
  o: number;
  a?: "start" | "middle" | "end";
  /** Vertical anchor: the baseline at y (« bas », default), centred (« milieu ») or hanging below y (« haut »). */
  v?: "bas" | "milieu" | "haut";
  /** Rotation in degrees about (x, y). */
  rot?: number;
};

/** A whole drawing: its viewBox (designed so that labels read at 12 px when it is shown at `w` CSS px), strokes and labels. */
export type PlanDessin = {
  id: string;
  w: number;
  h: number;
  /** French description, used as the accessible name. */
  label: string;
  traits: Trait[];
  legendes: Legende[];
  /** preserveAspectRatio (Quadrillage fills its box: "xMidYMid slice"). */
  cadrage?: string;
  /**
   * Labels hide when the drawing is shown narrower than this fraction of `w` (default .5). A drawing whose labels
   * sit close to its edges sets it higher, so its 12 px labels never leave the viewBox (HuitAteliersUnInterlocuteur).
   */
  petit?: number;
};

/** Props shared by every drawing of the library. */
export type DessinProps = {
  /** Width: px number or any CSS length. Height follows the drawing's ratio. Default: 100 % of the container. */
  size?: number | string;
  tone?: Ton;
  /**
   * Scrubbed drawing: 0 (blank) → 1 (finished). Tie it to a ScrollTrigger. When set, `animate` is ignored.
   * Reduced motion: always the finished drawing.
   */
  progress?: number;
  /**
   * true (default): draws itself once when it enters the viewport (1.2 to 2.4 s, mm-out, by stroke order).
   * A drawing already in view when it mounts stays finished (no flash of a redrawn drawing after hydration);
   * "toujours" draws it anyway (use it inside an element that is hidden until it reveals). false: finished, still.
   */
  animate?: boolean | "toujours";
  /** Show the labels and dimension values (default true). Labels hide by themselves under half the nominal width. */
  labels?: boolean;
  /** Redraw the dimension lines and the accent once on hover / keyboard focus of the closest link or button (fine pointers). */
  hover?: boolean;
  /** Depth plane for the depth engine (lib/motion/depth.ts): sets data-depth on the drawing (inside a data-depth-scene). */
  depth?: number;
  /** Decorative (aria-hidden) when a text beside it already says the same. Otherwise role="img" with a French name. */
  decorative?: boolean;
  /** Overrides the French accessible name. */
  label?: string;
  /** Total drawing time in seconds (default from the number of strokes, 1.2 to 2.4 s). */
  duration?: number;
  /**
   * Filled with the drawing's pilot once it is armed (every mode), emptied on unmount. Drive the drawing without
   * React re-renders: `pilote.current?.progression(p)` in a ScrollTrigger's onUpdate (with `progress={0}`), or
   * `pilote.current?.rejouer()` on arrival (with `animate={false}`).
   */
  pilote?: MutableRefObject<Pilote | null>;
  className?: string;
  style?: CSSProperties;
};
