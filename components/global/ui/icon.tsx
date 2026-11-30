// The controls draw their signs from the house family (components/graphics/icons.ts, direction §2.7).
// While graphics lands its thirteen v4 names, a sign that is not there yet falls back to the same stroke
// drawn here (24 grid, 1.5 stroke, round caps), so a control never crashes on a missing name.
import { ICONS, Icon, type IconName } from "../../graphics";

export type UiIconName = "fleche" | "oblique" | "suite" | "valider" | "alerte" | "copier" | "deplier" | "fermer" | "plus" | "menu" | "defiler" | "lecture" | "pause";

const FALLBACK: Record<UiIconName, string[]> = {
  fleche: ["M4 12h15.5", "M13.5 6 19.5 12l-6 6"],
  oblique: ["M7 17 17 7", "M8.5 7H17v8.5"],
  suite: ["M9.5 5.5 16 12l-6.5 6.5"],
  valider: ["M5 12.5 9.8 17.2 19 7"],
  alerte: ["M12 3.75a8.25 8.25 0 1 0 0 16.5 8.25 8.25 0 0 0 0-16.5Z", "M12 11v5", "M12 7.9v.1"],
  copier: ["M9 9h9.5a1.5 1.5 0 0 1 1.5 1.5V19a1.5 1.5 0 0 1-1.5 1.5H10.5A1.5 1.5 0 0 1 9 19V9Z", "M15 9V5.5A1.5 1.5 0 0 0 13.5 4H5.5A1.5 1.5 0 0 0 4 5.5v8A1.5 1.5 0 0 0 5.5 15H9"],
  deplier: ["M6 9.5 12 15.5l6-6"],
  fermer: ["M6.5 6.5l11 11", "M17.5 6.5l-11 11"],
  plus: ["M12 5v14", "M5 12h14"],
  menu: ["M5 9h14", "M5 15h14"],
  defiler: ["M12 4.5v15", "M6 13.5 12 19.5l6-6"],
  lecture: ["M8 5.5v13l10.5-6.5L8 5.5Z"],
  pause: ["M9 6v12", "M15 6v12"],
};

/** A sign at 16 px (stroke 1.25) or 20/24 px (1.5). aria-hidden unless title is given. */
export function UiIcon({ name, size = 16, title, className }: { name: UiIconName; size?: number; title?: string; className?: string }) {
  if ((ICONS as Record<string, unknown>)[name]) return <Icon name={name as IconName} size={size} title={title} className={className} />;
  const sw = ((size <= 16 ? 1.25 : 1.5) * 24) / size;
  const a11y = title ? { role: "img", "aria-label": title } : { "aria-hidden": true as const };
  return <svg viewBox="0 0 24 24" width={size} height={size} focusable="false" className={className} fill="none"
    stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" {...a11y}>
    {FALLBACK[name].map((d, i) => <path key={i} d={d} />)}
  </svg>;
}
