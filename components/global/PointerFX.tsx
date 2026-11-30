"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { MQ, gsap, magnetic, onScroll } from "../../lib/motion";
import "./pointer.css";

/**
 * The cursor label (direction §3.2, §5.6). The native cursor is kept everywhere. Over a media card that
 * carries data-cursor-label="Voir l’étude", one glass-dark pill (Inter 14, 36 px) appears in .32 s and follows
 * the pointer with lerp .18. Hidden on touch, over running text, over a control that already names its
 * action, and while a menu or a dialog is open. Fine pointers with motion allowed only.
 * Also delegates data-magnetic (≤ 4 px, the page’s one primary action): lib/motion/magnetic.
 */
const TEXT = "p, h1, h2, h3, h4, figcaption, li, dd, dt, blockquote, label, .t-body, .t-lead, .t-title, .t-caption";
const CONTROLS = 'button, [role="button"], input, textarea, select, a.pill, .pill, .link-go, .link-out';

export default function PointerFX() {
  const root = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    const holder = root.current;
    const label = text.current;
    const pill = holder?.firstElementChild as HTMLElement | null;
    if (!holder || !pill || !label) return;
    const html = document.documentElement;
    const query = window.matchMedia(MQ.fine + " and " + MQ.motion);
    const controller = new AbortController();
    const { signal } = controller;
    const magnets = new WeakMap<HTMLElement, () => void>();
    const cleanups: (() => void)[] = [];
    let unsubscribe = () => {};
    let enabled = false;
    let px = -200, py = -200, x = -200, y = -200;
    let shown = false;
    let current = "";

    // Quiet while a menu, a dialog, a route, a View Transition or a cover runs, and while the page moves fast.
    let quietUntil = 0;
    const blocked = () => html.hasAttribute("data-modal") || html.hasAttribute("data-menu-open")
      || html.hasAttribute("data-route") || html.hasAttribute("data-vt")
      || Boolean(html.getAttribute("data-curtain")) || Boolean(document.querySelector("dialog:modal"))
      || performance.now() < quietUntil;

    function show(next: string) {
      if (next === current && shown) return;
      if (next !== current) { label!.textContent = next; current = next; }
      if (!shown) {
        shown = true;
        x = px; y = py;
        holder!.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        // Born at the pointer: from its top-left corner, .86 → 1 (.32 s mm-out).
        gsap.fromTo(pill, { autoAlpha: 0, scale: 0.86 }, { autoAlpha: 1, scale: 1, duration: 0.32, ease: "mm-out", overwrite: "auto" });
      }
    }
    function hide() {
      if (!shown) return;
      shown = false;
      gsap.to(pill, { autoAlpha: 0, scale: 0.9, duration: 0.18, ease: "mm-in", overwrite: "auto" }); // leaves into the pointer
    }

    function resolve(el: Element | null) {
      if (!el || blocked()) return hide();
      const zone = el.closest<HTMLElement>("[data-cursor-label]");
      const value = zone?.dataset.cursorLabel?.trim();
      if (!zone || !value) return hide();
      // Over running text or over a control inside the zone: the words already say it.
      const t = el.closest(TEXT);
      const c = el.closest(CONTROLS);
      if ((t && zone.contains(t) && t !== zone) || (c && zone.contains(c) && c !== zone)) return hide();
      show(value);
    }

    function tick(_t: number, deltaMs: number) {
      if (!enabled || !shown) return;
      const k = 1 - Math.pow(1 - 0.18, Math.min(deltaMs, 64) / 16.667);
      x += (px - x) * k;
      y += (py - y) * k;
      holder!.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }

    function onMove(event: PointerEvent) {
      if (event.pointerType !== "mouse") { hide(); return; }
      px = event.clientX; py = event.clientY;
      resolve(event.target as Element);
      const magnet = (event.target as Element)?.closest?.("[data-magnetic]") as HTMLElement | null;
      if (magnet && !magnets.has(magnet)) {
        const strength = parseFloat(magnet.dataset.magnetic || "");
        const off = magnetic(magnet, Number.isFinite(strength) && strength > 0 ? Math.min(strength, 0.3) : 0.25);
        magnets.set(magnet, off);
        cleanups.push(off);
      }
    }

    function enable() {
      if (enabled) return;
      enabled = true;
      document.addEventListener("pointermove", onMove, { passive: true, signal });
      document.documentElement.addEventListener("pointerleave", hide, { signal });
      document.addEventListener("pointerdown", event => { if (event.pointerType !== "mouse") hide(); }, { passive: true, signal });
      document.addEventListener("visibilitychange", () => { if (document.hidden) hide(); }, { signal });
      // Content moves under a still mouse while scrolling; menus, dialogs and routes change what is under it.
      let settleTimer = 0;
      unsubscribe = onScroll(state => {
        // Faster than 1.2 px/ms the label never trails a moving page; it returns 150 ms after the scroll settles.
        if (Math.abs(state.velocity) > 1200) {
          quietUntil = performance.now() + 150;
          hide();
          window.clearTimeout(settleTimer);
          settleTimer = window.setTimeout(() => { if (px >= 0) resolve(document.elementFromPoint(px, py)); }, 170);
          return;
        }
        if (px >= 0) resolve(document.elementFromPoint(px, py));
      });
      const re = () => { if (px >= 0) resolve(document.elementFromPoint(px, py)); };
      ["mm:modal", "mm:menu", "mm:route-start", "mm:curtain-cover", "mm:curtain-done"].forEach(e => window.addEventListener(e, re, { signal }));
      gsap.ticker.add(tick);
    }
    function disable() {
      enabled = false;
      hide();
      gsap.ticker.remove(tick);
    }
    if (query.matches) enable();
    const onChange = () => { if (query.matches) enable(); else disable(); };
    query.addEventListener("change", onChange);

    return () => {
      controller.abort();
      unsubscribe();
      disable();
      query.removeEventListener("change", onChange);
      cleanups.forEach(fn => fn());
    };
  }, [pathname]);

  return <div className="mm-cursor-label" ref={root} aria-hidden="true">
    <span className="mm-cursor-label__pill glass-dark"><span ref={text} className="mm-cursor-label__text" /></span>
  </div>;
}
