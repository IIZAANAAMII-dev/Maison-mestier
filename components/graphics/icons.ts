// One family, thirteen signs (direction §2.7). 24-unit grid, live area 4.75–19.25, stroke 1.5 px on screen
// (1.25 px at 16 px), round caps and joins, currentColor. No pen flicks, no accent dot, no second library.
// Each sign is a list of strokes; `part` names the strokes a behaviour moves (graphics.css).

export type IconName =
  | "fleche" | "oblique" | "defiler" | "suite" | "deplier" | "menu" | "fermer"
  | "plus" | "valider" | "copier" | "lecture" | "pause" | "alerte";

export type IconPart = { d: string; part?: string };

export const ICONS: Record<IconName, IconPart[]> = {
  /** → go */
  fleche: [{ d: "M4.75 12H19.25", part: "shaft" }, { d: "M13.5 6.25 19.25 12 13.5 17.75", part: "head" }],
  /** ↗ external */
  oblique: [{ d: "M6.75 17.25 17.25 6.75", part: "shaft" }, { d: "M9.25 6.75H17.25V14.75", part: "head" }],
  /** ↓ scroll */
  defiler: [{ d: "M12 4.75V19.25", part: "shaft" }, { d: "M6.25 13.5 12 19.25 17.75 13.5", part: "head" }],
  /** › standalone link */
  suite: [{ d: "M9.75 6.25 15.5 12 9.75 17.75" }],
  /** ˅ disclosure */
  deplier: [{ d: "M6.25 9.25 12 15 17.75 9.25", part: "chev" }],
  /** two equal lines: menu (morphs into « fermer » when its host is expanded) */
  menu: [{ d: "M5 9.25H19", part: "l1" }, { d: "M5 14.75H19", part: "l2" }],
  /** × close */
  fermer: [{ d: "M6.5 6.5 17.5 17.5" }, { d: "M17.5 6.5 6.5 17.5" }],
  /** + add */
  plus: [{ d: "M12 5.25V18.75" }, { d: "M5.25 12H18.75" }],
  /** ✓ chosen */
  valider: [{ d: "M5.5 12.5 9.75 16.75 18.5 8", part: "check" }],
  /** copy: two sheets */
  copier: [
    { d: "M11 9H16.75A2 2 0 0 1 18.75 11V16.75A2 2 0 0 1 16.75 18.75H11A2 2 0 0 1 9 16.75V11A2 2 0 0 1 11 9Z" },
    { d: "M15 9V7.25A2 2 0 0 0 13 5.25H7.25A2 2 0 0 0 5.25 7.25V13A2 2 0 0 0 7.25 15H9" },
  ],
  /** ▷ play */
  lecture: [{ d: "M8.5 6.6V17.4A.75.75 0 0 0 9.64 18.04L18.27 12.64A.75.75 0 0 0 18.27 11.36L9.64 5.96A.75.75 0 0 0 8.5 6.6Z" }],
  /** ‖ pause */
  pause: [{ d: "M9 6.5V17.5" }, { d: "M15 6.5V17.5" }],
  /** ⓘ field error hint */
  alerte: [
    { d: "M12 4A8 8 0 1 1 12 20 8 8 0 1 1 12 4Z" },
    { d: "M12 11V16" },
    { d: "M12 8H12.01", part: "dot" },
  ],
};

export const ICON_NAMES = Object.keys(ICONS) as IconName[];
