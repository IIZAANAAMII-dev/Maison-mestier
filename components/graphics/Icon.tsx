// The thirteen signs (direction §2.7). Behaviours live in graphics.css and follow the host
// (the nearest link or button): fleche/suite +3 px, oblique 2 px up-right, menu → fermer when the host is
// aria-expanded="true", deplier flips (scaleY), valider writes itself when its host turns aria-pressed/checked.
import "./graphics.css";
import { ICONS, type IconName } from "./icons";
import { cx, type CSSVars, type GraphicBase } from "./types";

export type { IconName };

export type IconProps = GraphicBase & {
  /** One of the thirteen signs. */
  name: IconName;
  /** Optical sizes 16, 20, 24 (default). The stroke is 1.5 px on screen, 1.25 px at 16 px and below. */
  size?: 16 | 20 | 24 | number;
  /** Accessible name. Without it the icon is aria-hidden: pair it with a visible label. */
  title?: string;
  /** Force the open state of « menu » (→ ×) and « deplier » (flipped), when the host carries no aria-expanded. */
  open?: boolean;
};

export function Icon({ name, size = 24, title, open, className, style }: IconProps) {
  const sign = name;
  if (!ICONS[sign]) return null;
  const sw = (((size <= 16 ? 1.25 : 1.5) * 24) / size).toFixed(3);
  const a11y = title ? { role: "img" as const, "aria-label": title } : { "aria-hidden": true as const };
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      focusable="false"
      className={cx("mmg-icon", `mmg-icon--${sign}`, className)}
      style={{ "--mmg-icon": `${size}px`, ...style } as CSSVars}
      data-open={open ? "" : undefined}
      strokeWidth={sw}
      {...a11y}
    >
      {ICONS[sign].map((p, i) => (
        <path key={i} d={p.d} data-part={p.part} pathLength={sign === "valider" ? 1 : undefined} />
      ))}
    </svg>
  );
}
