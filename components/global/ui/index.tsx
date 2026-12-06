// The house controls (direction §3.2, §5.6, §6.2). Pills for commands, text links for places, chips, a
// segmented control, fields and a switch. Every control has five states (rest, hover, pressed, focus-visible,
// disabled) styled in app/globals.css; the classes also work on plain markup:
//   .pill .pill--ink|red|tint|on-dark|on-dark-2|glass|on-red|on-red-2 .pill--sm|block
//   .link (inline) · .link-go (standalone, « suite ») · .link-out (external, « oblique »)
//   .field .field__label .field__control .field__error · .textarea · .chip · .seg · .toggle
// Variants: ink (primary on light) · red (the page’s one brand action) · tint (secondary) · on-dark ·
// on-dark-2 · glass (chrome and controls over imagery only) · on-red (ivory, primary in the red room) · on-red-2.
// Sizes: sm 36 (hit area 44) · md 48 · block 52 full width (thumb zone; 48 on phones, ui.css).
// Their gestures (« L’encre et le cachet »: the ink that rises, the press, the arrow, the seal) live in ./ui.css.
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { Monogram } from "../../graphics/Monogram";
import { UiIcon, type UiIconName } from "./icon";
import { pillClass, type PillSize, type PillVariant } from "./classes";
import "./ui.css";

export { UiIcon, type UiIconName } from "./icon";
export { Chip, ChipGroup, Segmented, Field, Textarea, Toggle, CopyButton } from "./interactive";
export type { ChipProps, SegmentedOption, SegmentedProps, FieldProps, TextareaProps, ToggleProps, CopyButtonProps } from "./interactive";

export { pillClass, type PillVariant, type PillSize, type ForcedState } from "./classes";

type PillOwn = {
  children: ReactNode;
  variant?: PillVariant;
  size?: PillSize;
  /** Trailing sign: "fleche" (go), "oblique" (external), "suite"; a leading one with iconStart. null = none. */
  icon?: UiIconName | null;
  /** A leading sign (copier, plus…). */
  iconStart?: UiIconName;
  /** Magnetic pull ≤ 4 px on fine pointers: the page’s one primary action only. */
  magnetic?: boolean;
  /** « L’invitation signée »: the opening’s brush M in a round cachet at the head of the pill. It writes itself once
   *  when it comes into view, again on hover or keyboard focus; still in reduced motion. Contact invitations only. */
  sceau?: boolean;
  /** Forced state for the kit: "hover" | "active" | "focus". */
  state?: "hover" | "active" | "focus";
};

const withSceau = (className: string | undefined, sceau?: boolean) => sceau ? (className ? className + " " : "") + "pill--sceau" : className;

function PillInner({ children, icon, iconStart, sceau }: Pick<PillOwn, "children" | "icon" | "iconStart" | "sceau">) {
  const kind = icon === "oblique" ? "out" : "go";
  return <>
    {sceau && <span className="pill__sceau" aria-hidden="true"><Monogram state="trait" draw drawOnHover /></span>}
    {iconStart && <span className="pill__icon pill__icon--start" aria-hidden="true"><UiIcon name={iconStart} /></span>}
    <span className="pill__label">{children}</span>
    {icon && <span className={`pill__icon pill__icon--${kind}`} aria-hidden="true"><UiIcon name={icon} /></span>}
  </>;
}

/** A pill that goes somewhere (<a>). disabled → aria-disabled, no href, out of the tab order. */
export function Pill({
  children, variant = "ink", size = "md", icon = null, iconStart, magnetic, sceau, state, className, href, disabled, tabIndex, ...rest
}: PillOwn & { disabled?: boolean; ref?: Ref<HTMLAnchorElement> } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "children">) {
  return <a className={pillClass(variant, size, withSceau(className, sceau), state)} href={disabled ? undefined : href}
    aria-disabled={disabled || undefined} tabIndex={disabled ? -1 : tabIndex}
    data-magnetic={magnetic ? "" : undefined} {...rest}>
    <PillInner icon={icon} iconStart={iconStart} sceau={sceau}>{children}</PillInner>
  </a>;
}

/** A pill that does something (<button type="button">). */
export function PillButton({
  children, variant = "ink", size = "md", icon = null, iconStart, magnetic, sceau, state, className, type = "button", ...rest
}: PillOwn & { ref?: Ref<HTMLButtonElement> } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children">) {
  return <button type={type} className={pillClass(variant, size, withSceau(className, sceau), state)} data-magnetic={magnetic ? "" : undefined} {...rest}>
    <PillInner icon={icon} iconStart={iconStart} sceau={sceau}>{children}</PillInner>
  </button>;
}

/**
 * Text links. kind "inline" (default): inside a sentence, underline 35 → 100 %. "go": standalone with the
 * « suite » chevron (+3 px) and an underline that draws from the left. "out": external, « oblique » (+2 px
 * up-right), opens a new tab and says so to screen readers.
 */
export function TextLink({
  children, kind = "inline", state, className, target, rel, ...rest
}: { children: ReactNode; kind?: "inline" | "go" | "out"; state?: "hover" | "active" | "focus"; ref?: Ref<HTMLAnchorElement> } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const cls = (base: string) => [base, state && `is-${state}`, className].filter(Boolean).join(" ");
  if (kind === "inline") return <a className={cls("link")} target={target} rel={rel} {...rest}>{children}</a>;
  if (kind === "go") return <a className={cls("link-go")} target={target} rel={rel} {...rest}>
    <span className="link-go__label">{children}</span>
    <span className="link-go__icon" aria-hidden="true"><UiIcon name="suite" /></span>
  </a>;
  return <a className={cls("link-out")} target={target ?? "_blank"} rel={rel ?? "noopener noreferrer"} {...rest}>
    <span className="link-out__label">{children}</span>
    <span className="link-out__icon" aria-hidden="true"><UiIcon name="oblique" /></span>
    <span className="sr-only"> (nouvel onglet)</span>
  </a>;
}
