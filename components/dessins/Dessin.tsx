"use client";
// « Les dessins de la Maison » (direction §9.11): the one renderer every drawing of the library goes through.
// An inline SVG of hairlines (vector-effect non-scaling-stroke: 1 to 1.25 px at any size), labels in Inter at
// 12 px on screen, a light wash where a solid is cut. Content is visible without JavaScript; the motion
// (components/dessins/anime.ts) arms only once the component runs, and never under reduced motion.
import "./dessins.css";
import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import { animerDessin, type Pilote } from "./anime";
import type { DessinProps, PlanDessin } from "./types";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;
const VB = (v: string | undefined) => (v === "milieu" ? "central" : v === "haut" ? "hanging" : undefined);

export function Dessin({
  plan, size, tone = "ink", progress, animate = true, labels = true, hover = false, depth, decorative = false,
  label, duration, className, style, pilote: piloteExterne,
}: DessinProps & { plan: PlanDessin }) {
  const ref = useRef<SVGSVGElement>(null);
  const pilote = useRef<Pilote | null>(null);
  const externe = useRef(piloteExterne);
  externe.current = piloteExterne;
  const initial = useRef(progress);
  initial.current = progress;
  const applique = useRef(progress);
  const mode = progress !== undefined ? "progression" : animate ? "entree" : "fixe";
  const toujours = animate === "toujours";

  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const p = animerDessin(el, { mode, progression: initial.current, survol: hover, duree: duration, toujours });
    applique.current = initial.current;
    pilote.current = p;
    const ext = externe.current;
    if (ext) ext.current = p;
    return () => {
      p.detruire();
      pilote.current = null;
      if (ext && ext.current === p) ext.current = null;
    };
  }, [mode, hover, duration, toujours, plan.id]);

  // Only when the prop changes: the pilot already holds the progress it was armed with, and an owner may have moved
  // it through `pilote` while the drawing mounted (re-applying the prop here undid that: a blank drawing).
  useEffect(() => {
    if (progress === undefined || applique.current === progress) return;
    applique.current = progress;
    pilote.current?.progression(progress);
  }, [progress]);

  const css: CSSProperties & Record<string, string | number | undefined> = { ...style };
  if (size !== undefined) {
    css.width = typeof size === "number" ? `${size}px` : size;
    if (typeof size === "number") css["--dk"] = +(plan.w / size).toFixed(3);
  }
  const a11y = decorative
    ? { "aria-hidden": true as const, focusable: "false" as const }
    : { role: "img" as const, "aria-label": label ?? plan.label };

  return (
    <svg
      ref={ref}
      className={["dessin", className].filter(Boolean).join(" ")}
      viewBox={`0 0 ${plan.w} ${plan.h}`}
      preserveAspectRatio={plan.cadrage}
      data-dessin={plan.id}
      data-ton={tone}
      data-seuil={plan.petit}
      data-depth={depth}
      style={css}
      {...a11y}
    >
      {plan.traits.map((t, i) => (labels || !t.l) && (
        <path
          key={i}
          d={t.d}
          className={`d-${t.k}`}
          data-o={t.o}
          data-r={t.r ? "" : undefined}
          data-l={t.l ? "" : undefined}
          vectorEffect={t.k === "lavis" ? undefined : "non-scaling-stroke"}
        />
      ))}
      {labels && plan.legendes.length > 0 && (
        <g className="d-legendes" aria-hidden="true">
          {plan.legendes.map((l, i) => (
            <text
              key={i}
              className="d-legende"
              x={l.x}
              y={l.y}
              textAnchor={l.a ?? "start"}
              dominantBaseline={VB(l.v)}
              transform={l.rot ? `rotate(${l.rot} ${l.x} ${l.y})` : undefined}
              data-o={l.o}
            >
              {l.t}
            </text>
          ))}
        </g>
      )}
    </svg>
  );
}
