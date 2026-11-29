"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { gsap, MQ, magnetic, onScroll } from "../../lib/motion";

/**
 * Desktop-only (hover + fine pointer, motion allowed) pointer layer:
 *  - a lacquer label bubble that follows the mouse over any [data-cursor="Label"] zone
 *    (data-cursor-tone="paper" for a cream bubble on red / dark surfaces);
 *  - magnetic pull on any [data-magnetic] element (value = strength, default .3).
 * Everything is delegated, so sections only add attributes.
 */
export default function PointerFX() {
  const root = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    const cursor = root.current;
    const text = label.current;
    if (!cursor || !text) return;
    const query = window.matchMedia(MQ.fine + " and " + MQ.motion);
    const controller = new AbortController();
    const { signal } = controller;
    const magnets = new WeakMap<HTMLElement, () => void>();
    const cleanups: (() => void)[] = [];
    let unsubscribe = () => {};
    let active: HTMLElement | null = null;
    let px = -100, py = -100;

    const xTo = gsap.quickTo(cursor, "x", { duration: 0.55, ease: "power3" });
    const yTo = gsap.quickTo(cursor, "y", { duration: 0.55, ease: "power3" });

    function show(zone: HTMLElement | null) {
      if (zone === active) return;
      active = zone;
      if (!zone) {
        cursor!.removeAttribute("data-on");
        return;
      }
      text!.textContent = zone.dataset.cursor || "";
      cursor!.dataset.tone = zone.dataset.cursorTone || "lacquer";
      cursor!.setAttribute("data-on", "");
    }
    const pick = (el: Element | null) => (el?.closest?.("[data-cursor]") as HTMLElement | null) ?? null;

    function enable() {
      document.documentElement.setAttribute("data-cursor-ready", "");
      gsap.set(cursor, { x: px, y: py });
      document.addEventListener("pointermove", event => {
        if (event.pointerType !== "mouse") return;
        px = event.clientX; py = event.clientY;
        xTo(px); yTo(py);
        show(pick(event.target as Element));
        const magnet = (event.target as Element)?.closest?.("[data-magnetic]") as HTMLElement | null;
        if (magnet && !magnets.has(magnet)) {
          const off = magnetic(magnet, parseFloat(magnet.dataset.magnetic || "") || 0.3);
          magnets.set(magnet, off);
          cleanups.push(off);
        }
      }, { passive: true, signal });
      document.addEventListener("pointerleave", () => show(null), { signal });
      document.addEventListener("pointerdown", () => cursor!.setAttribute("data-press", ""), { signal });
      document.addEventListener("pointerup", () => cursor!.removeAttribute("data-press"), { signal });
      // Content moves under a still mouse while scrolling.
      unsubscribe = onScroll(() => { if (px >= 0) show(pick(document.elementFromPoint(px, py))); });
    }
    if (query.matches) enable();
    const onChange = () => { if (query.matches) enable(); else { show(null); document.documentElement.removeAttribute("data-cursor-ready"); } };
    query.addEventListener("change", onChange);

    return () => {
      controller.abort();
      unsubscribe();
      query.removeEventListener("change", onChange);
      cleanups.forEach(fn => fn());
      show(null);
    };
  }, [pathname]);

  return <div className="mm-cursor" ref={root} aria-hidden="true">
    <span className="mm-cursor__disc"><span className="mm-cursor__label" ref={label} /></span>
  </div>;
}
