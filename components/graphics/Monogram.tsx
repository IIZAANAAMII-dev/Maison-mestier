"use client";
// « Le M » in its three states (direction §1.3, §3.4). The M is the only ornament of the house:
//   trait     the logo's brush M in currentColor; written along M_TRAIT (draw / drawn), or rewritten once
//             on hover of its link (drawOnHover, 1 s, fine pointers and keyboard focus; writeMonogram() for a
//             script, the header's arrival). Header, menu, cards.
//   fenetre   a full-viewport porcelain veil with an M-shaped hole onto whatever lies beneath (the live hero),
//             plus an ink overlay (pen line, solid letter, 1.25 px rim). The intro drives it (see below).
//   gaufrage  a blind emboss in the ground colour, lit from the upper left by --light-x/-y. The colophon.
// Never a wallpaper, seal, loader, cursor, pattern, watermark, bullet or stamp.
import "./graphics.css";
import { useEffect, useId, useRef } from "react";
import { graphicsUrl } from "./asset";
// the logo's brush M (paths.ts LOGO_*), under the names this file has always used
import {
  LOGO_M_BOX as M_BOX, LOGO_M_PATH as M_PATH, LOGO_M_RATIO as M_RATIO, LOGO_M_TRAIT as M_TRAIT,
  LOGO_M_TRAIT_WIDTH as M_TRAIT_WIDTH, LOGO_M_VIEWBOX as M_VIEWBOX, LOGO_M_WIDE as M_WIDE,
} from "./paths";
import { cx, px, TONE, type CSSVars, type GraphicBase, type Tone } from "./types";

export type MonogramState = "trait" | "fenetre" | "gaufrage";

export type MonogramProps = GraphicBase & {
  state?: MonogramState;
  /** Width (px number or any CSS length). Height follows (width / M_RATIO). */
  size?: number | string;
  /** Height instead of width (the header M is 28 px tall). Ignored when `size` is set. */
  height?: number | string;
  /** Ink of « trait »: ink (brand ink), ivory, red, on-dark. Default currentColor. */
  tone?: Tone;
  /** trait: writes itself once when it scrolls into view (1.6 s; content stays visible without JS). */
  draw?: boolean;
  /** trait: controlled writing. false = unwritten, true = writes. Wins over `draw`. */
  drawn?: boolean;
  /** trait: rewrites itself once on hover or keyboard focus of its link or button (1 s). Not on touch. */
  drawOnHover?: boolean;
  /** trait: duration of `draw`/`drawn`, seconds (1.6). */
  drawDuration?: number;
  /** fenetre: the veil around the window (any CSS background). Default: porcelain with a soft upper-left light. */
  fill?: string;
  /** fenetre: the 1.25 px line along the outline (true = Maison red, or a CSS colour). Shown once the window opens. */
  rim?: boolean | string;
  /** fenetre: start with the window open (the hole cut). Later: set data-fenetre="ouvert" on the root. */
  open?: boolean;
  /** Accessible name. Without it the M is decorative (aria-hidden). */
  title?: string;
};

const ink = (t?: Tone) => (t ? TONE[t] : undefined);

/** The host whose hover or keyboard focus rewrites a drawOnHover M: its nearest link or button, else the M itself. */
const HOST = "a, button, [role='button'], [role='link'], [data-icon-host]";

/**
 * Rewrites a « trait » M once (graphics.css `mmg-ecrit`, 1 s): the ink runs out along the stroke and the pen writes it
 * back over the letter's faint impression, so the M never vanishes. A write in progress is never restarted (rapid
 * hovers, a hover during an arrival's signature) and leaving never cuts it short. Accepts the M or an element that
 * contains one (with drawOnHover). Nothing with reduced motion, nor on an M not yet written (draw / drawn).
 */
export function writeMonogram(target: Element | null | undefined) {
  if (!target || typeof window === "undefined") return;
  const m = target.matches(".mmg-m--trait[data-draw-hover]") ? target : target.querySelector(".mmg-m--trait[data-draw-hover]");
  if (!(m instanceof HTMLElement) || m.hasAttribute("data-mmg-write") || m.dataset.mmgDraw === "off") return;
  if (!window.matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
  const pen = m.querySelector(".mmg-m__pen");
  let timer = 0;
  const end = (e?: Event) => {
    if (e && (e as AnimationEvent).animationName !== "mmg-ecrit") return;
    window.clearTimeout(timer);
    pen?.removeEventListener("animationend", end);
    pen?.removeEventListener("animationcancel", end);
    m.removeAttribute("data-mmg-write");
  };
  pen?.addEventListener("animationend", end);
  pen?.addEventListener("animationcancel", end);
  timer = window.setTimeout(end, 1500); // hidden mid-way (no animationend): never stuck
  m.setAttribute("data-mmg-write", "");
}

/** Where M_WIDE sits in the M’s box, as fractions of the width (x) and of the width again (y). */
const WX = ((M_WIDE.x - M_BOX.x) / M_BOX.w).toFixed(5);
const WY = ((M_WIDE.y - M_BOX.y) / M_BOX.w).toFixed(5);

export function Monogram({
  state = "trait", size, height, tone, draw, drawn, drawOnHover, drawDuration,
  fill, rim, open, title, className, style,
}: MonogramProps) {
  const uid = `m${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const ref = useRef<HTMLSpanElement>(null);
  const a11y = title ? { role: "img" as const, "aria-label": title } : { "aria-hidden": true as const };
  const kind: MonogramState = state === "fenetre" || state === "gaufrage" ? state : "trait";
  const autoDraw = kind === "trait" && draw && drawn === undefined;

  // `draw`: arm only below the first view, write once when seen. Reduced motion: never hidden.
  useEffect(() => {
    const el = ref.current;
    if (!autoDraw || !el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return;
    el.dataset.mmgDraw = "off";
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { el.dataset.mmgDraw = "on"; io.disconnect(); }
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, [autoDraw]);

  // `drawOnHover`: a fine pointer entering the host, or the keyboard focusing it, asks for one write (never on touch).
  const hoverDraw = kind === "trait" && !!drawOnHover;
  useEffect(() => {
    const el = ref.current;
    if (!hoverDraw || !el) return;
    const host = el.closest<HTMLElement>(HOST) ?? el;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const enter = (e: PointerEvent) => { if (e.pointerType !== "touch" && fine.matches) writeMonogram(el); };
    const focus = (e: FocusEvent) => { if ((e.target as Element | null)?.matches?.(":focus-visible")) writeMonogram(el); };
    host.addEventListener("pointerenter", enter);
    host.addEventListener("focusin", focus);
    return () => { host.removeEventListener("pointerenter", enter); host.removeEventListener("focusin", focus); };
  }, [hoverDraw]);

  if (kind === "fenetre") {
    const v: CSSVars = { "--mmg-m-url": `url("${graphicsUrl("monogramme.svg")}")`, "--wx": WX, "--wy": WY, ...style };
    if (fill) v["--fenetre-ground"] = fill;
    if (typeof rim === "string") v["--fenetre-rim"] = rim;
    return (
      <span ref={ref} className={cx("mmg-m", "mmg-m--fenetre", className)} style={v} data-fenetre={open ? "ouvert" : undefined} {...a11y}>
        <span className="mmg-fenetre__veil" />
        <svg className="mmg-fenetre__ink" viewBox={M_VIEWBOX} focusable="false" preserveAspectRatio="xMidYMid meet">
          <clipPath id={`${uid}c`}><path d={M_PATH} /></clipPath>
          <path className="mmg-fenetre__pen" d={M_TRAIT} pathLength={1} clipPath={`url(#${uid}c)`} />
          <path className="mmg-fenetre__fill" d={M_PATH} />
          {rim && <path className="mmg-fenetre__rim" d={M_PATH} />}
        </svg>
      </span>
    );
  }

  const v: CSSVars = { ...style };
  const w = px(size);
  if (w) v.width = w;
  else if (height !== undefined) v.width = `calc(${px(height)} * ${M_RATIO.toFixed(5)})`;
  const c = ink(tone);
  if (c) v["--mmg-c"] = c;
  if (drawDuration) v["--m-draw"] = `${drawDuration}s`;

  if (kind === "gaufrage") {
    return (
      <span ref={ref} className={cx("mmg-m", "mmg-m--gaufrage", className)} style={v} {...a11y}>
        <svg viewBox={M_VIEWBOX} focusable="false">
          <defs><path id={`${uid}p`} d={M_PATH} /></defs>
          {/* a graduated bevel: two soft steps of shadow away from the light, two of light towards it */}
          <use href={`#${uid}p`} className="mmg-m__lo mmg-m__lo--3" />
          <use href={`#${uid}p`} className="mmg-m__lo mmg-m__lo--2" />
          <use href={`#${uid}p`} className="mmg-m__lo" />
          <use href={`#${uid}p`} className="mmg-m__hi mmg-m__hi--2" />
          <use href={`#${uid}p`} className="mmg-m__hi" />
          <use href={`#${uid}p`} className="mmg-m__face" />
        </svg>
      </span>
    );
  }

  const written = drawn !== undefined || draw || drawOnHover;
  return (
    <span
      ref={ref}
      className={cx("mmg-m", "mmg-m--trait", className)}
      style={v}
      data-draw-hover={drawOnHover ? "" : undefined}
      data-mmg-draw={drawn === undefined ? undefined : drawn ? "on" : "off"}
      {...a11y}
    >
      <svg viewBox={M_VIEWBOX} focusable="false">
        {written && (
          <mask id={`${uid}k`} maskUnits="userSpaceOnUse" x={M_BOX.x - 160} y={M_BOX.y - 160} width={M_BOX.w + 320} height={M_BOX.h + 320}>
            <path className="mmg-m__pen" d={M_TRAIT} strokeWidth={M_TRAIT_WIDTH} pathLength={1} />
          </mask>
        )}
        {/* the letter's faint impression, shown only while it is rewritten (the pen inks over it) */}
        {drawOnHover && <path className="mmg-m__ghost" d={M_PATH} fill="currentColor" />}
        <path d={M_PATH} fill="currentColor" mask={written ? `url(#${uid}k)` : undefined} />
      </svg>
    </span>
  );
}
