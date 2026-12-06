"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { installPointeur } from "./curseur/pointeur";
import { onScroll } from "../../lib/motion/scroll";
import { horsSelection } from "../../lib/motion/hors-selection";
import "./pointer.css";
import "./curseur/passages.css";

/**
 * « Le curseur » (Papier & Encre) and the reading hairline. Owner: curseur.
 *  - The cursor (components/global/curseur/pointeur.ts, pointer.css): an ink point and a fine ring for fine
 *    pointers; the ring opens and takes the house tint over what answers a click, the point becomes a caret over
 *    running text, a zone that declares data-cursor-label="Voir" shows that word in a small pill. The native cursor
 *    stays on text fields, embedded documents and modal dialogs. Decorative only (aria-hidden): every target keeps
 *    its own visible name, focus and touch behaviour.
 *  - The same pointer drives data-magnetic (≤ 4 px), the holographic cards and the raking light (--light-x/-y).
 *  - The 2 px reading hairline at the top of the page (scaleX only).
 */
export default function PointerFX() {
  const root = useRef<HTMLDivElement>(null);
  const prog = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    const r = root.current;
    if (!r) return;
    const q = (s: string) => r.querySelector<HTMLElement>(s)!;
    return installPointeur({
      root: r,
      anneau: q(".mm-curseur__anneau"),
      point: q(".mm-curseur__point"),
      etiquette: q(".mm-curseur__etiquette"),
      texte: q(".mm-curseur__texte"),
      trace: q(".mm-curseur__trace"),
    });
  }, [pathname]);

  // The reading hairline: the document height is measured when it changes (resize, late content), never per scroll,
  // and the position comes from the motion ticker's single read of the frame (onScroll): read here after the page's
  // own writes, window.scrollY forced a style and layout pass on each scroll frame (home film, 6 Dec: 281 passes).
  useEffect(() => {
    const wrap = prog.current;
    const bar = wrap?.querySelector<HTMLElement>("i");
    if (!wrap || !bar) return;
    horsSelection([bar]); // (scaled on every scroll frame: lib/motion/hors-selection.ts)
    let max = 1, on = false, last = -1;
    const measure = () => { max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight); };
    const paint = (y: number) => {
      const p = Math.max(0, Math.min(1, y / max));
      if (Math.abs(p - last) > 0.0004) { last = p; bar.style.transform = `scaleX(${p.toFixed(4)})`; }
      const show = y > 40;
      if (show !== on) { on = show; wrap.toggleAttribute("data-on", show); }
    };
    const resized = () => { measure(); paint(window.scrollY); };
    const size = new ResizeObserver(resized);
    size.observe(document.body);
    window.addEventListener("resize", resized, { passive: true });
    const off = onScroll(s => paint(s.y));
    resized();
    return () => {
      off();
      size.disconnect();
      window.removeEventListener("resize", resized);
    };
  }, [pathname]);

  return <>
    <div className="mm-read-progress" ref={prog} aria-hidden="true"><i/></div>
    <div className="mm-curseur" ref={root} aria-hidden="true" data-etat="repos" data-sol="clair">
      <div className="mm-curseur__trace"><i/></div>
      <div className="mm-curseur__anneau"><i/></div>
      <div className="mm-curseur__point"><i/></div>
      <div className="mm-curseur__etiquette"><span className="mm-curseur__texte"/></div>
    </div>
  </>;
}
