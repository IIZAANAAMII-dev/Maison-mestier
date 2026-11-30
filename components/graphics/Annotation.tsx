// « Annotation »: the architect’s marks on the drawing of the stand (direction §3.4, §4.2.4). Never a hotspot,
// never a chip: a hairline, two oblique end ticks or a 3 px dot, and a 13 px caption with tabular figures.
//   cote    a dimension line from `from` to `to`, oblique ticks at both ends, its value centred beside it.
//   repere  a 1 px leader from a 3 px dot at `at` to a label at `to` (or `lead` px away from the dot).
// Coordinates are plate pixels (the json of lookdev). The parent is the box the plate is drawn in, with
// --plate-w / --plate-h set to the plate size (or pass `frame`). If that box is scaled (the camera truck),
// set --annot-scale to its scale on it: lines, ticks, dots and labels keep their size on screen.
// Motion: `drawn` (time): the line draws in .6 s mm-out, the label fades in from .45 s; out ×1.6 faster.
//         `scrub` (scroll): write --annot-p (0 → 1) on it or any ancestor; line 0–.7, label .6–1.
// Without either it is simply drawn. Reduced motion: no movement, states switch by opacity.
import "./graphics.css";
import { cx, type CSSVars, type GraphicBase } from "./types";

type Point = readonly [number, number];

export type AnnotationProps = GraphicBase & {
  kind: "cote" | "repere";
  /** cote: start of the dimension line (plate px). */
  from?: Point;
  /** cote: end of the line. repere: where the label sits (plate px). */
  to?: Point;
  /** repere: the point of the object (plate px). */
  at?: Point;
  /** repere without `to`: the label’s offset from the dot in screen px (default [44, -36]). */
  lead?: Point;
  /** The value (« 6,00 m », measured) or the part (« Portique laqué »). Never a deliverable. */
  label: string;
  /** Controlled drawing (time-based). */
  drawn?: boolean;
  /** Scroll-driven drawing from --annot-p. */
  scrub?: boolean;
  /** Plate size [w, h] when the parent does not set --plate-w / --plate-h. */
  frame?: Point;
  /** cote: which side of the line the value sits on (default: above a horizontal line, right of a vertical one). */
  side?: "above" | "below" | "left" | "right";
};

const f = (n: number) => +n.toFixed(2);

export function Annotation({ kind, from, to, at, lead, label, drawn, scrub, frame, side, className, style }: AnnotationProps) {
  const a = kind === "cote" ? from ?? [0, 0] : at ?? [0, 0];
  const b = to;
  const v: CSSVars = { "--ax": f(a[0]), "--ay": f(a[1]), ...style };
  if (frame) { v["--plate-w"] = frame[0]; v["--plate-h"] = frame[1]; }

  let theta: number, labelAt: string;
  if (b) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    theta = Math.atan2(dy, dx);
    v["--len"] = f(Math.hypot(dx, dy));
  } else {
    const [lx, ly] = lead ?? [44, -36];
    theta = Math.atan2(ly, lx);
    v["--len-px"] = `${f(Math.hypot(lx, ly))}px`;
  }
  v["--rot"] = `${f((theta * 180) / Math.PI)}deg`;
  const c = Math.cos(theta), s = Math.sin(theta);

  if (kind === "cote") {
    const horizontal = Math.abs(c) >= Math.abs(s);
    labelAt = side ?? (horizontal ? "above" : "right");
  } else {
    // the label continues the leader: beyond its end, on the side it points to
    labelAt = Math.abs(c) >= 0.5 ? (c > 0 ? "right" : "left") : s < 0 ? "above" : "below";
  }

  const state = scrub ? "scrub" : drawn === undefined ? undefined : drawn ? "on" : "off";
  return (
    <span
      className={cx("mmg-annot", `mmg-annot--${kind}`, !b && "mmg-annot--px", className)}
      style={v}
      data-annot={state}
    >
      <span className="mmg-annot__rule" aria-hidden="true" />
      {kind === "cote" ? (
        <>
          <span className="mmg-annot__tick" aria-hidden="true" />
          <span className="mmg-annot__tick mmg-annot__tick--end" aria-hidden="true" />
        </>
      ) : (
        <span className="mmg-annot__dot" aria-hidden="true" />
      )}
      <span className="mmg-annot__anchor">
        <span className={cx("mmg-annot__label", "t-caption")} data-at={labelAt}>{label}</span>
      </span>
    </span>
  );
}
