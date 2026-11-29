"use client";

import { useCallback, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { DUR, EASE, MQ, gsap, parallax, revealImage, useMotion } from "../../lib/motion";

type Detail = { label: string; x: number; y: number; caption: string };

const fragments: Record<string, Detail[]> = {
  atelier: [
    { label: "Le toit", x: 49, y: 20, caption: "La couverture de papier se plie au-dessus des montants de laiton." },
    { label: "Le comptoir", x: 56, y: 60, caption: "Au centre, le comptoir courbe rassemble les échantillons." },
  ],
  empreinte: [
    { label: "Le gaufrage", x: 33, y: 56, caption: "Le gaufrage fait émerger le M dans le grain du papier ivoire." },
    { label: "La matrice", x: 73, y: 30, caption: "Dans le laiton, le même signe apparaît en relief." },
  ],
  entracte: [
    { label: "La paroi", x: 27, y: 55, caption: "Un motif végétal traverse la paroi de papier éclairée de côté." },
    { label: "L’assise", x: 72, y: 77, caption: "L’assise vermillon ponctue le passage sous l’arche." },
  ],
};

/** Full-bleed cover print with a wipe on arrival, a slow parallax and detail framing. */
export default function StudyPrint({ src, alt, artwork }: { src: string; alt: string; artwork: string }) {
  const root = useRef<HTMLElement>(null);
  const [focus, setFocus] = useState<number | null>(null);
  const details = fragments[artwork] ?? [];
  const active = focus === null ? null : details[focus];
  const zoom = active ? 2.1 : 1;
  // Center the selected detail while always keeping the edge of the print in frame.
  const offset = (position: number) => Math.max(100 * (1 - zoom), Math.min(0, 50 - zoom * position)) + "%";
  const style = {
    "--paper-zoom": zoom,
    "--paper-pan-x": offset(active?.x ?? 50),
    "--paper-pan-y": offset(active?.y ?? 50),
  } as CSSProperties;

  useMotion(root, ({ mm, reduce, scope }) => {
    if (reduce) return;
    const frame = scope.querySelector<HTMLElement>(".study-print-window");
    const drift = scope.querySelector<HTMLElement>(".study-print-drift");
    // Arrives after the curtain lifts.
    revealImage(frame, { from: "bottom", delay: .45, scrollTrigger: false, scale: 1.18 });
    mm.add(MQ.motion, () => { parallax(drift, { amount: 10, scale: 1.1, trigger: frame ?? undefined }); });
  }, []);

  return <figure className="study-print" ref={root}>
    <div className="study-print-window" id="study-image" data-folio-cover="" data-detail={active ? "true" : undefined} style={style}>
      <div className="study-print-drift">
        <img src={src} alt={alt} width="1200" height="900" fetchPriority="high"/>
      </div>
    </div>
    <figcaption className="study-print-tools shell">
      <div role="group" aria-label="Choisir un détail du tirage">
        <button type="button" aria-controls="study-image" aria-pressed={focus === null} onClick={() => setFocus(null)}>Ensemble</button>
        {details.map((item, index) => <button key={item.label} type="button" aria-controls="study-image" aria-pressed={focus === index} onClick={() => setFocus(index)}>{item.label}</button>)}
      </div>
      <p aria-live="polite" aria-atomic="true">{active?.caption ?? "Tirage d’atelier · vue d’ensemble"}</p>
    </figcaption>
  </figure>;
}

/**
 * The calque: the atelier's drawing laid over the render. Drag (or use the arrow keys
 * on the slider) to slide the tracing paper across the print.
 */
export function StudyCalque({ name, render, drawing }: { name: string; render: string; drawing: string }) {
  const root = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useState(50);
  const dragging = useRef(false);

  const fromPointer = useCallback((e: ReactPointerEvent) => {
    const r = frame.current!.getBoundingClientRect();
    setSplit(Math.round(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100))));
  }, []);

  useMotion(root, ({ reduce, scope }) => {
    if (reduce) return;
    const box = scope.querySelector<HTMLElement>(".calque-frame");
    revealImage(box, { from: "left" });
    // A one-time hint from the middle: the tracing paper sweeps one way, then the other,
    // and settles back in the middle (both labels stay readable at rest).
    const state = { v: 50 };
    gsap.to(state, {
      keyframes: [{ v: 35, duration: DUR.m, ease: EASE.inOut }, { v: 65, duration: DUR.l, ease: EASE.inOut }, { v: 50, duration: DUR.m, ease: EASE.out }],
      delay: .5,
      onUpdate: () => { if (!dragging.current) setSplit(Math.round(state.v)); },
      scrollTrigger: { trigger: box, start: "top 70%", once: true },
    });
  }, []);

  return <section className="calque shell" ref={root} aria-labelledby="calque-title">
    <div className="calque-head">
      <p className="t-label calque-label" data-reveal="label">Le calque</p>
      <h2 className="calque-title" id="calque-title" data-reveal="title">Du dessin <i>au rendu.</i></h2>
      <p className="calque-copy" data-reveal="copy">
        Sous chaque image, le relevé graphique de l’atelier. Faites glisser le calque pour passer du trait à la matière.
      </p>
    </div>
    <div
      className="calque-frame" ref={frame} data-cursor="Glisser"
      style={{ "--split": split + "%" } as CSSProperties}
      onPointerDown={e => { dragging.current = true; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); fromPointer(e); }}
      onPointerMove={e => { if (dragging.current) fromPointer(e); }}
      onPointerUp={() => { dragging.current = false; }}
      onPointerCancel={() => { dragging.current = false; }}
    >
      <img className="calque-render" src={render} width="1200" height="900" loading="lazy" decoding="async"
        alt={"Rendu de l’étude " + name}/>
      <div className="calque-sheet" aria-hidden="true">
        <img src={drawing} width="1100" height="825" loading="lazy" decoding="async" alt=""/>
      </div>
      <span className="calque-handle" aria-hidden="true">
        <span className="calque-knob">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M9 6 3 12l6 6M15 6l6 6-6 6"/></svg>
        </span>
      </span>
      <span className="calque-tag calque-tag--left" aria-hidden="true">Le dessin</span>
      <span className="calque-tag calque-tag--right" aria-hidden="true">Le rendu</span>
      <input
        className="calque-range" type="range" min={0} max={100} step={1} value={split}
        onChange={e => setSplit(+e.currentTarget.value)}
        aria-label={"Part du dessin d’atelier visible sur l’étude " + name}
        aria-valuetext={split + " % de dessin"}
      />
    </div>
    <p className="calque-caption">Relevé graphique · {name}</p>
  </section>;
}
