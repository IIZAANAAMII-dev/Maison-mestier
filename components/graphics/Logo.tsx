// The logo of the house (paths.ts LOGO_*), drawn inline in currentColor (owner: graphics).
//   monogramme  the brush M alone (prefer <Monogram>, which also writes itself)
//   logo        the lockup: the M, the fine rule, « aison » / « estier » in the script (reads « Maison Mestier »)
//   signature   the lockup and the tagline « MAISON DE MARKETING & ÉVÉNEMENTIEL 360 »
// `optical` thickens the hairlines for small sizes (the script's strokes are ≈ 1/150 of the M's height: below an M of
// about 120 px they would fall under a device pixel): a stroke in screen pixels is added around the script and the
// tagline, and the rule is drawn as a 1 px line. Proportions never change.
// LogoSuite is the lockup without its M (rule + script), drawn at the scale of an M of height `--mh` beside it: the
// header keeps its own <Monogram> (it writes itself on hover) and sets the rest of the logo next to it.
import type { CSSProperties } from "react";
import {
  LOGO_AISON, LOGO_ESTIER, LOGO_LOCKUP_VIEWBOX, LOGO_M_BOX, LOGO_M_PATH, LOGO_M_VIEWBOX, LOGO_RULE, LOGO_SCRIPT_BOX,
  LOGO_SIGNATURE_VIEWBOX, LOGO_TAGLINE,
} from "./paths";
import { cx, px, type CSSVars, type GraphicBase } from "./types";

export type LogoProps = GraphicBase & {
  variant?: "monogramme" | "logo" | "signature";
  /** Height (px number or any CSS length); width follows. Default: 1 em tall. */
  height?: number | string;
  /** Hairline compensation for small sizes, in screen px added to the script's stroke (true = .45 px). */
  optical?: boolean | number;
  /** Accessible name. Without it the logo is decorative (aria-hidden). */
  title?: string;
};

const VB = { monogramme: LOGO_M_VIEWBOX, logo: LOGO_LOCKUP_VIEWBOX, signature: LOGO_SIGNATURE_VIEWBOX } as const;
const ratio = (vb: string) => { const [, , w, h] = vb.split(" ").map(Number); return w / h; };

function Rule({ optical }: { optical: boolean }) {
  const r = LOGO_RULE;
  return optical
    ? <line x1={r.x + r.w / 2} x2={r.x + r.w / 2} y1={r.y} y2={r.y + r.h} stroke="currentColor" strokeWidth={1} vectorEffect="non-scaling-stroke" />
    : <rect x={r.x} y={r.y} width={r.w} height={r.h} />;
}

function Script({ boost }: { boost: number }) {
  const s = boost > 0 ? { stroke: "currentColor", strokeWidth: boost, strokeLinejoin: "round" as const, vectorEffect: "non-scaling-stroke" as const } : {};
  return <>
    <path d={LOGO_AISON} {...s} />
    <path d={LOGO_ESTIER} {...s} />
  </>;
}

export function Logo({ variant = "logo", height, optical, title, className, style }: LogoProps) {
  const vb = VB[variant];
  const boost = optical === true ? 0.45 : typeof optical === "number" ? optical : 0;
  const a11y = title ? { role: "img" as const, "aria-label": title } : { "aria-hidden": true as const };
  const v: CSSProperties = { aspectRatio: String(ratio(vb)), ...style };
  if (height !== undefined) v.height = px(height);
  return (
    <svg className={cx("mmg-logo", `mmg-logo--${variant}`, className)} viewBox={vb} focusable="false" style={v} {...a11y}>
      {title && <title>{title}</title>}
      <g fill="currentColor">
        <path d={LOGO_M_PATH} />
        {variant !== "monogramme" && <><Rule optical={boost > 0} /><Script boost={boost} /></>}
        {variant === "signature" && <path d={LOGO_TAGLINE} {...(boost > 0 ? { stroke: "currentColor", strokeWidth: boost * 0.6, vectorEffect: "non-scaling-stroke" as const } : {})} />}
      </g>
    </svg>
  );
}

/** The rule and the script of the lockup, for an M of height var(--mh) whose box starts at the container's
 *  left/top + var(--mx) / var(--my) (both default 0). Position: absolute; decorative (the link names the house). */
const SUITE_X0 = LOGO_RULE.x - 16;
const SUITE_X1 = LOGO_SCRIPT_BOX.x + LOGO_SCRIPT_BOX.w + 16;
const SUITE_VB = `${SUITE_X0} ${LOGO_M_BOX.y} ${SUITE_X1 - SUITE_X0} ${LOGO_M_BOX.h}`;
export function LogoSuite({ optical = true, className, style }: GraphicBase & { optical?: boolean | number }) {
  const boost = optical === true ? 0.45 : typeof optical === "number" ? optical : 0;
  const k = (n: number) => (n / LOGO_M_BOX.h).toFixed(5);
  const v: CSSVars = {
    position: "absolute",
    left: `calc(var(--mx, 0px) + var(--mh) * ${k(SUITE_X0 - LOGO_M_BOX.x)})`,
    top: "var(--my, 0px)",
    height: "var(--mh)",
    width: `calc(var(--mh) * ${k(SUITE_X1 - SUITE_X0)})`,
    ...style,
  };
  return (
    <svg className={cx("mmg-logo-suite", className)} viewBox={SUITE_VB} focusable="false" aria-hidden="true" style={v}>
      <g fill="currentColor"><Rule optical={boost > 0} /><Script boost={boost} /></g>
    </svg>
  );
}
