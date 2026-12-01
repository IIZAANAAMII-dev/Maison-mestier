// Maison Mestier · the premium core of the graphic language (owner: graphics, direction §3.4).
//   import { Icon, Monogram, Media, Annotation, ACompleter } from "@/components/graphics" (or a relative path).
export type { Tone } from "./types";
export { cx } from "./types";
export { graphicsUrl } from "./asset";
export { M_PATH, M_VIEWBOX, M_BOX, M_RATIO, M_TRAIT, M_TRAIT_WIDTH, M_WIDE } from "./paths";
export {
  LOGO_M_PATH, LOGO_M_VIEWBOX, LOGO_M_BOX, LOGO_M_RATIO, LOGO_M_TRAIT, LOGO_M_TRAIT_WIDTH, LOGO_M_WIDE,
  LOGO_RULE, LOGO_AISON, LOGO_ESTIER, LOGO_SCRIPT_BOX, LOGO_TAGLINE, LOGO_LOCKUP_VIEWBOX, LOGO_SIGNATURE_VIEWBOX,
} from "./paths";
export { Logo, LogoSuite, type LogoProps } from "./Logo";
export { ICONS, ICON_NAMES, type IconName } from "./icons";
export { Icon, type IconProps } from "./Icon";
export { Monogram, type MonogramProps, type MonogramState } from "./Monogram";
export { Media, type MediaProps } from "./Media";
export { Annotation, type AnnotationProps } from "./Annotation";
export { ACompleter, type ACompleterProps } from "./ACompleter";
