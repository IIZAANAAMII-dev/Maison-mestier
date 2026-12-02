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
  const orb = useRef<HTMLDivElement>(null);
  const prog = useRef<HTMLDivElement>(null);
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
    let px = -200, py = -200, x = -200, y = -200, ox = -200, oy = -200;
    let lx = -0.4, ly = -0.4, tlx = -0.4, tly = -0.4;
    let holoEl: HTMLElement | null = null;
    let orbMode = "";
    let shown = false;
    let current = "";
    const orbEl = orb.current;
    const setOrbMode = (m: string) => {
      if (!orbEl || m === orbMode) return;
      orbMode = m;
      if (m) orbEl.setAttribute("data-mode", m);
      else orbEl.removeAttribute("data-mode");
    };

    const clearHolo = () => {
      if (!holoEl) return;
      holoEl.removeAttribute("data-holo-on");
      holoEl.style.setProperty("--htx", "0");
      holoEl.style.setProperty("--hty", "0");
      holoEl = null;
    };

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
      if (!el || blocked()) { clearHolo(); setOrbMode("off"); return hide(); }
      // Section & element-aware Awwwards cursor halo mode
      if (el.closest("input, textarea, select")) setOrbMode("off");
      else if (el.closest(".etude-card, .eh-card")) setOrbMode("view");
      else if (el.closest(".gx-stage")) setOrbMode("drag");
      else if (el.closest(".numerique-devices")) setOrbMode("inspect");
      else if (el.closest("a, button, [role='button'], .pill, .chip")) setOrbMode("action");
      else setOrbMode("idle");
      const zone = el.closest<HTMLElement>("[data-cursor-label]");
      const value = zone?.dataset.cursorLabel?.trim();
      if (!zone || !value) hide();
      else {
        // Over running text or over a control inside the zone: the words already say it.
        const t = el.closest(TEXT);
        const c = el.closest(CONTROLS);
        if ((t && zone.contains(t) && t !== zone) || (c && zone.contains(c) && c !== zone)) hide();
        else show(value);
      }
      // Interactive holographic / tilt surfaces (3 études on home & /recherches/, plus any [data-holo])
      const h = el.closest<HTMLElement>("[data-holo], .etude-card, .eh-card");
      if (h !== holoEl) clearHolo();
      if (h) {
        holoEl = h;
        const r = h.getBoundingClientRect();
        if (r.width > 1 && r.height > 1) {
          const rx = Math.max(0, Math.min(1, (px - r.left) / r.width));
          const ry = Math.max(0, Math.min(1, (py - r.top) / r.height));
          h.style.setProperty("--hx", (rx * 100).toFixed(1) + "%");
          h.style.setProperty("--hy", (ry * 100).toFixed(1) + "%");
          h.style.setProperty("--htx", ((rx - 0.5) * 2).toFixed(3));
          h.style.setProperty("--hty", ((ry - 0.5) * 2).toFixed(3));
          h.setAttribute("data-holo-on", "");
        }
      }
    }

    function tick(_t: number, deltaMs: number) {
      if (!enabled) return;
      const dt = Math.min(deltaMs, 64) / 16.667;
      // Smooth global directional light for gaufrage & studio surfaces
      if (Math.abs(tlx - lx) > 0.002 || Math.abs(tly - ly) > 0.002) {
        const kl = 1 - Math.pow(1 - 0.1, dt);
        lx += (tlx - lx) * kl;
        ly += (tly - ly) * kl;
        html.style.setProperty("--light-x", lx.toFixed(3));
        html.style.setProperty("--light-y", ly.toFixed(3));
      }
      // Smooth trailing architectural cursor orb
      if (orbEl && px >= 0) {
        const ko = 1 - Math.pow(1 - 0.16, dt);
        if (ox < -100) { ox = px; oy = py; }
        else { ox += (px - ox) * ko; oy += (py - oy) * ko; }
        orbEl.style.transform = `translate3d(${ox.toFixed(1)}px, ${oy.toFixed(1)}px, 0)`;
      }
      if (!shown) return;
      const k = 1 - Math.pow(1 - 0.18, dt);
      x += (px - x) * k;
      y += (py - y) * k;
      holder!.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }

    function onMove(event: PointerEvent) {
      if (event.pointerType !== "mouse") { hide(); clearHolo(); return; }
      px = event.clientX; py = event.clientY;
      tlx = (px / Math.max(1, window.innerWidth)) * 2 - 1;
      tly = (py / Math.max(1, window.innerHeight)) * 2 - 1;
      resolve(event.target as Element);
      const magnet = (event.target as Element)?.closest?.("[data-magnetic], .pill--red, .pill--on-red, .pill--ink") as HTMLElement | null;
      if (magnet && !magnets.has(magnet)) {
        const strength = parseFloat(magnet.dataset.magnetic || "");
        const off = magnetic(magnet, Number.isFinite(strength) && strength > 0 ? Math.min(strength, 0.3) : 0.22);
        magnets.set(magnet, off);
        cleanups.push(off);
      }
    }

    function enable() {
      if (enabled) return;
      enabled = true;
      document.addEventListener("pointermove", onMove, { passive: true, signal });
      document.documentElement.addEventListener("pointerleave", () => { hide(); clearHolo(); }, { signal });
      document.addEventListener("pointerdown", event => { if (event.pointerType !== "mouse") { hide(); clearHolo(); } }, { passive: true, signal });
      document.addEventListener("visibilitychange", () => { if (document.hidden) { hide(); clearHolo(); } }, { signal });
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
    // Architectural 2 px reading progress hairline (desktop + mobile, GPU scaleX only)
    const progWrap = prog.current;
    const progBar = progWrap?.querySelector<HTMLElement>("i") ?? null;
    const updateProg = () => {
      if (!progWrap || !progBar) return;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const y = window.scrollY;
      const p = Math.max(0, Math.min(1, y / max));
      progBar.style.transform = `scaleX(${p.toFixed(4)})`;
      progWrap.toggleAttribute("data-on", y > 40);
    };
    window.addEventListener("scroll", updateProg, { passive: true, signal });
    window.addEventListener("resize", updateProg, { passive: true, signal });
    updateProg();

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

  return <>
    <div className="mm-read-progress" ref={prog} aria-hidden="true"><i/></div>
    <div className="mm-cursor-orb" ref={orb} aria-hidden="true"/>
    <div className="mm-cursor-label" ref={root} aria-hidden="true">
      <span className="mm-cursor-label__pill glass-dark"><span ref={text} className="mm-cursor-label__text" /></span>
    </div>
  </>;
}
