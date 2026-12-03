"use client";

// Controls with state or keyboard behaviour (direction §5.4 U6, U7, U9; §5.6). Styles in app/globals.css.
import {
  useCallback, useEffect, useId, useRef, useState,
  type ChangeEvent, type InputHTMLAttributes, type KeyboardEvent, type ReactNode, type TextareaHTMLAttributes,
} from "react";
import { UiIcon } from "./icon";
import { pillClass, type PillSize, type PillVariant } from "./classes";

type Forced = "hover" | "active" | "focus";
const forced = (s?: Forced) => (s ? `is-${s}` : "");

/* ── Chip: a checkbox in a pill. Space toggles; arrows move inside a ChipGroup. ─────────────────────── */
export type ChipProps = {
  children: ReactNode;
  state?: Forced;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "children">;

export function Chip({ children, state, className, disabled, ...input }: ChipProps) {
  return <label className={["chip", forced(state), disabled && "is-disabled", className].filter(Boolean).join(" ")}>
    <input type="checkbox" disabled={disabled} {...input} />
    <span className="chip__check" aria-hidden="true"><UiIcon name="valider" /></span>
    <span>{children}</span>
  </label>;
}

/** A labelled group of chips; arrows (← → ↑ ↓, Home, End) move the focus between them. */
export function ChipGroup({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"];
    if (!keys.includes(event.key)) return;
    const inputs = Array.from(event.currentTarget.querySelectorAll<HTMLInputElement>("input:not(:disabled)"));
    const i = inputs.indexOf(document.activeElement as HTMLInputElement);
    if (i < 0) return;
    event.preventDefault();
    const n = inputs.length;
    const next = event.key === "Home" ? 0 : event.key === "End" ? n - 1
      : (i + (event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1) + n) % n;
    inputs[next].focus();
  };
  return <div role="group" aria-label={label} className={["chips", className].filter(Boolean).join(" ")} onKeyDown={onKeyDown}>{children}</div>;
}

/* ── Segmented control: a radio group, equal segments, a paper thumb (.45 s mm-sheet) ──────────────── */
export type SegmentedOption = { id?: string; value: string; label: string; disabled?: boolean };
export type SegmentedProps = {
  options: SegmentedOption[];
  value: string;
  onChange: (value: string) => void;
  /** Accessible name of the group. */
  label: string;
  /** "glass" over imagery. */
  variant?: "default" | "glass";
  className?: string;
  /** Kit only: force a state on one item. */
  state?: { index: number; state: Forced };
};

export function Segmented({ options, value, onChange, label, variant = "default", className, state }: SegmentedProps) {
  const index = Math.max(0, options.findIndex(o => o.value === value));
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    const edge = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : -1;
    if (!step && edge < 0) return;
    event.preventDefault();
    let next = edge >= 0 ? edge : index;
    for (let k = 0; k < options.length; k++) {
      if (edge < 0) next = (next + step + options.length) % options.length;
      if (!options[next].disabled) break;
      if (edge >= 0) next = (next + 1) % options.length;
    }
    onChange(options[next].value);
    refs.current[next]?.focus();
  };
  return <div role="radiogroup" aria-label={label} onKeyDown={move}
    className={["seg", variant === "glass" && "seg--glass", className].filter(Boolean).join(" ")}
    style={{ ["--n" as string]: options.length, ["--i" as string]: index }}>
    <span className="seg__thumb" aria-hidden="true" />
    {options.map((o, i) => <button key={o.value} id={o.id} ref={el => { refs.current[i] = el; }} type="button" role="radio"
      aria-checked={i === index} tabIndex={i === index ? 0 : -1} disabled={o.disabled}
      className={["seg__item", state?.index === i && forced(state.state)].filter(Boolean).join(" ")}
      onClick={() => onChange(o.value)}>{o.label}</button>)}
  </div>;
}

/* ── Field: label above, error in one sentence, shown on blur (never while typing) ──────────────────── */
export type FieldProps = {
  label: string;
  /** An error from the parent (shown as is). */
  error?: string | null;
  /** Or a validator run on blur; while typing it only ever clears the error. */
  validate?: (value: string) => string | null;
  hint?: string;
  state?: Forced;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "children">;

function useValidation(validate: FieldProps["validate"], external: FieldProps["error"]) {
  const [own, setOwn] = useState<string | null>(null);
  const onBlurValue = useCallback((v: string) => { if (validate) setOwn(validate(v)); }, [validate]);
  const onTypeValue = useCallback((v: string) => { if (validate && own && !validate(v)) setOwn(null); }, [validate, own]);
  return { error: external ?? own, onBlurValue, onTypeValue };
}

export function Field({ label, error, validate, hint, state, id, className, onBlur, onChange, ...input }: FieldProps) {
  const auto = useId();
  const fid = id ?? "f" + auto;
  const v = useValidation(validate, error);
  const describedBy = [v.error && fid + "-error", hint && fid + "-hint"].filter(Boolean).join(" ") || undefined;
  return <div className={["field", className].filter(Boolean).join(" ")}>
    <label className="field__label" htmlFor={fid}>{label}</label>
    <input id={fid} className={["field__control", forced(state), input.disabled && "is-disabled"].filter(Boolean).join(" ")}
      aria-invalid={v.error ? true : undefined} aria-describedby={describedBy}
      onBlur={e => { v.onBlurValue(e.currentTarget.value); onBlur?.(e); }}
      onChange={(e: ChangeEvent<HTMLInputElement>) => { v.onTypeValue(e.currentTarget.value); onChange?.(e); }}
      {...input} />
    {hint && !v.error && <p className="field__hint" id={fid + "-hint"}>{hint}</p>}
    {v.error && <p className="field__error" id={fid + "-error"}><UiIcon name="alerte" />{v.error}</p>}
  </div>;
}

export type TextareaProps = {
  label: string;
  error?: string | null;
  validate?: (value: string) => string | null;
  hint?: string;
  state?: Forced;
} & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "children">;

/** Grows with its content up to 8 lines (CSS field-sizing, with a JS fallback). */
export function Textarea({ label, error, validate, hint, state, id, className, onBlur, onChange, rows = 3, ...area }: TextareaProps) {
  const auto = useId();
  const fid = id ?? "t" + auto;
  const ref = useRef<HTMLTextAreaElement>(null);
  const v = useValidation(validate, error);
  const grow = useCallback(() => {
    const el = ref.current;
    if (!el || (typeof CSS !== "undefined" && CSS.supports("field-sizing", "content"))) return;
    el.style.height = "auto";
    el.style.height = el.scrollHeight + "px";
  }, []);
  useEffect(grow, [grow]);
  const describedBy = [v.error && fid + "-error", hint && fid + "-hint"].filter(Boolean).join(" ") || undefined;
  return <div className={["field", className].filter(Boolean).join(" ")}>
    <label className="field__label" htmlFor={fid}>{label}</label>
    <textarea ref={ref} id={fid} rows={rows} className={["textarea", forced(state)].filter(Boolean).join(" ")}
      aria-invalid={v.error ? true : undefined} aria-describedby={describedBy}
      onBlur={e => { v.onBlurValue(e.currentTarget.value); onBlur?.(e); }}
      onChange={e => { v.onTypeValue(e.currentTarget.value); grow(); onChange?.(e); }}
      {...area} />
    {hint && !v.error && <p className="field__hint" id={fid + "-hint"}>{hint}</p>}
    {v.error && <p className="field__error" id={fid + "-error"}><UiIcon name="alerte" />{v.error}</p>}
  </div>;
}

/* ── Toggle: a switch (role="switch"), with its label and an optional line under it ─────────────────── */
export type ToggleProps = {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  state?: Forced;
  className?: string;
};

export function Toggle({ label, description, checked, onChange, disabled, state, className }: ToggleProps) {
  const id = useId();
  return <div className={["toggle-row", className].filter(Boolean).join(" ")}>
    <span className="toggle-row__text">
      <span id={id + "l"}>{label}</span>
      {description && <span id={id + "d"}>{description}</span>}
    </span>
    <button type="button" role="switch" aria-checked={checked} aria-labelledby={id + "l"}
      aria-describedby={description ? id + "d" : undefined} disabled={disabled}
      className={["toggle", forced(state)].filter(Boolean).join(" ")} onClick={() => onChange(!checked)}>
      <span className="toggle__knob" />
    </button>
  </div>;
}

/* ── Copy (U9): the label crossfades to « Copié » with a check for 2 s, and a toast says it. ──────────── */
export type CopyButtonProps = {
  /** The text written to the clipboard. */
  text: string;
  children: ReactNode;
  /** The toast (§4.12), e.g. « Adresse copiée. » */
  toast?: string;
  variant?: PillVariant;
  size?: PillSize;
  className?: string;
  state?: Forced;
};

async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.cssText = "position:fixed;opacity:0;pointer-events:none;left:0;top:0;";
    (document.querySelector("dialog[open]") ?? document.body).append(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    area.remove();
    return ok;
  }
}

export function CopyButton({ text, children, toast, variant = "tint", size = "md", className, state }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    const ok = await writeClipboard(text);
    if (!ok) return;
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2000);
    if (toast) window.dispatchEvent(new CustomEvent("mm:toast", { detail: { message: toast, tone: "info" } }));
  };
  return <button type="button" className={pillClass(variant, size, className, state)} data-copied={copied ? "" : undefined} onClick={copy}>
    <span className="pill__swap">
      <span><span className="pill__icon" aria-hidden="true"><UiIcon name="copier" /></span><span className="pill__label">{children}</span></span>
      <span aria-hidden="true"><span className="pill__icon" aria-hidden="true"><UiIcon name="valider" /></span><span className="pill__label">Copié</span></span>
    </span>
  </button>;
}
