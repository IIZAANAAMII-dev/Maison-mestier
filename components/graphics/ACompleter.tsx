// « À compléter » (direction §3.4, §8 G-2): the honest placeholder for every fact the Maison must supply.
// A grey pill (--fill, 13 px, text-2, 28 px), focusable, with a hint on hover and focus; an empty box in print.
// Never filled with a plausible value. QA counts them with [data-acompleter].
import "./graphics.css";
import { useId } from "react";
import { cx, type GraphicBase } from "./types";

export type ACompleterProps = GraphicBase & {
  /** What is missing: « Directeur de la publication ». Rendered after « À compléter par Maison Mestier : ». */
  field?: string;
  /** Replaces the whole sentence (a CGV article body: « Texte des conditions générales de vente à fournir par Maison Mestier »). */
  label?: string;
  /** The hint (tooltip and description). */
  hint?: string;
  /** A block (a missing paragraph) instead of an inline pill. */
  block?: boolean;
};

const NNBSP = " ";

export function ACompleter({
  field,
  label,
  hint = "Information à fournir par la Maison avant la mise en ligne.",
  block,
  className,
  style,
}: ACompleterProps) {
  const id = `ac${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  // On a narrow column the pill breaks after the colon, never inside « Maison Mestier ».
  const text = label ?? (field
    ? <><span className="mmg-acompleter__p">{`À compléter par Maison Mestier${NNBSP}:`}</span> {field}</>
    : <span className="mmg-acompleter__p">À compléter par Maison Mestier</span>);
  const Tag = block ? "div" : "span";
  return (
    <Tag
      className={cx("mmg-acompleter", "t-caption", block && "mmg-acompleter--block", className)}
      style={style}
      tabIndex={0}
      data-acompleter={field ?? label ?? ""}
      aria-describedby={id}
    >
      <span className="mmg-acompleter__t">{text}</span>
      <span className="mmg-acompleter__hint" role="tooltip" id={id}>{hint}</span>
    </Tag>
  );
}
