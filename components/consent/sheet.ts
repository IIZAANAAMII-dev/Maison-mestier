"use client";

// A native modal <dialog> shown as a sheet (direction §4.9–§4.11, §5.4 U3/U4). Owner: cahier.
// Used by « Gérer les cookies » (components/consent) and the « Sommaire » sheet of the cahier pages
// (components/legal). The same grammar as the brief dialog (components/pavillon/Project.tsx):
//   "grow"   (desktop) the card grows out of what opened it (sheetFrom, .8 s mm-sheet), its e3 fades in after;
//   "bottom" (phones)  an iOS sheet from the bottom (.7 s mm-sheet), a grabber, drag down to dismiss
//                      (velocity > 600 px/s or 30 % of its height);
// the page behind recedes (.965 desktop / .94 phones), rounds and dims .45 under a night veil (power2.inOut);
// closing is ×1.45 faster; Escape plays the way back; focus returns to the opener; reduced motion: a fade.
// The native modal gives the focus trap and the inert page; markModal() tells the chrome (menu, toaster).
import { useCallback, useRef, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type SyntheticEvent } from "react";
import { EASE, MQ, gsap, lockScroll, markModal, prefersReducedMotion, sheetClose, sheetFrom, unlockScroll } from "../../lib/motion";

export type SheetMode = "grow" | "bottom";
export type SheetOpenOptions = {
  /** The rect the card grows out of (desktop). */
  origin?: DOMRect | null;
  /** Where focus returns on close. */
  opener?: HTMLElement | null;
  /** What takes focus on the first frame (the title, usually). */
  focus?: () => HTMLElement | null | undefined;
  /** Radius at the origin, in px (default: half its height, ≤ 24). */
  originRadius?: number;
};

type Recede = { paint: (p: number) => void; measure: () => void };

/** The page behind a sheet: one rounded card that recedes, like under the menu. */
function pageRecede(): Recede {
  let els: { el: HTMLElement; r: DOMRect }[] = [];
  let mobile = false;
  return {
    measure() {
      mobile = window.matchMedia(MQ.mobile).matches;
      els = Array.from(document.querySelectorAll<HTMLElement>("body > main, body > footer, body > .mm-flight"))
        .map(el => ({ el, r: el.getBoundingClientRect() }));
    },
    paint(p: number) {
      const vw = window.innerWidth, vh = window.innerHeight;
      const reduce = prefersReducedMotion();
      const scale = reduce ? 1 : 1 + ((mobile ? 0.94 : 0.965) - 1) * p;
      const lift = reduce ? 0 : mobile ? 8 * p : 0;
      const R = (reduce ? 0 : (mobile ? 32 : 28) * p) / scale;
      for (const { el, r } of els) {
        if (p <= 0 || reduce) {
          ["transform", "clip-path", "transform-origin", "will-change"].forEach(k => el.style.removeProperty(k));
          continue;
        }
        const t = Math.max(0, -r.top), b = Math.max(0, r.bottom - vh), l = Math.max(0, -r.left), rr = Math.max(0, r.right - vw);
        const top = r.top <= 0.5 ? R : 0, bottom = r.bottom >= vh - 0.5 ? R : 0;
        el.style.transformOrigin = `${(vw / 2 - r.left).toFixed(1)}px ${(vh / 2 - r.top).toFixed(1)}px`;
        el.style.transform = `translate3d(0, ${lift.toFixed(2)}px, 0) scale(${scale.toFixed(5)})`;
        el.style.clipPath = `inset(${t.toFixed(1)}px ${rr.toFixed(1)}px ${b.toFixed(1)}px ${l.toFixed(1)}px round ${top.toFixed(1)}px ${top.toFixed(1)}px ${bottom.toFixed(1)}px ${bottom.toFixed(1)}px)`;
        el.style.willChange = "transform";
      }
    },
  };
}

const originEl = (r: DOMRect) => ({ getBoundingClientRect: () => r }) as unknown as HTMLElement;

export function useSheet(opts: { onClosed?: () => void; attr?: string } = {}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const s = useRef({
    mode: "grow" as SheetMode, origin: null as DOMRect | null, r0: 22, opener: null as HTMLElement | null,
    tl: null as gsap.core.Animation | null, closing: false, page: null as Recede | null, p: { v: 0 },
    drag: null as null | { y0: number; t0: number; y: number; v: number; h: number },
  });
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const paint = () => {
    const st = s.current;
    st.page?.paint(st.p.v);
    if (veil.current) veil.current.style.opacity = (0.45 * st.p.v).toFixed(3);
  };

  const open = useCallback((mode: SheetMode, o: SheetOpenOptions = {}) => {
    const d = dialog.current, c = card.current;
    if (!d || !c || d.open || typeof d.showModal !== "function") return false;
    const st = s.current;
    const html = document.documentElement;
    const menuWasOpen = html.hasAttribute("data-menu-open");
    st.mode = mode;
    st.origin = o.origin && o.origin.width > 0 ? o.origin : null;
    st.r0 = o.originRadius ?? (st.origin ? Math.min(st.origin.height / 2, 24) : 22);
    st.opener = o.opener ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    st.closing = false;
    st.tl?.kill();
    d.dataset.mode = mode;
    d.showModal();
    markModal(true);
    if (optsRef.current.attr) html.setAttribute(optsRef.current.attr, "");
    lockScroll();
    st.page = pageRecede();
    st.page.measure();
    st.p.v = menuWasOpen ? 1 : 0;
    paint();
    gsap.set(c, { clearProps: "transform,opacity,visibility,clipPath" });
    // Focus once the first frame is set (a card still at visibility: hidden cannot take focus).
    const focus = () => (o.focus?.() ?? c)?.focus({ preventScroll: true });
    const tl = gsap.timeline();
    st.tl = tl;
    if (prefersReducedMotion()) {
      tl.fromTo(c, { opacity: 0, visibility: "visible" }, { opacity: 1, duration: 0.25, ease: EASE.ui }, 0)
        .to(st.p, { v: 1, duration: 0.25, ease: EASE.ui, onUpdate: paint }, 0);
      if (shade.current) tl.fromTo(shade.current, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: EASE.ui }, 0);
      focus();
      return true;
    }
    if (mode === "bottom") {
      tl.fromTo(c, { yPercent: 100, autoAlpha: 1 }, { yPercent: 0, duration: 0.7, ease: EASE.sheet }, 0);
    } else if (st.origin) {
      tl.add(sheetFrom(originEl(st.origin), c, { ease: EASE.sheet, radius: [st.r0, 34], duration: 0.8 }).play(), 0);
    } else {
      tl.fromTo(c, { y: 28, scale: 0.98, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 1, duration: 0.8, ease: EASE.sheet, clearProps: "transform" }, 0);
    }
    // A clipped card cannot cast its e3: the shadow is a layer of its own that arrives once the card has grown.
    if (mode === "grow" && shade.current) tl.fromTo(shade.current, { opacity: 0 }, { opacity: 1, duration: 0.45, ease: EASE.ui }, st.origin ? 0.38 : 0.1);
    tl.to(st.p, { v: 1, duration: mode === "bottom" ? 0.7 : 0.8, ease: EASE.recede, onUpdate: paint }, 0);
    c.style.visibility = "visible";
    focus();
    return true;
  }, []);

  /** Play the way back. `fast` (a route is leaving: the régisseur waits ≤ .45 s for an open dialog) plays it in .34 s. */
  const close = useCallback((fast = false) => {
    const d = dialog.current, c = card.current;
    const st = s.current;
    if (!d?.open || !c || st.closing) return;
    st.closing = true;
    st.tl?.kill();
    const tl = gsap.timeline({ onComplete: () => d.close() });
    if (fast) tl.timeScale(1.4);
    st.tl = tl;
    if (prefersReducedMotion()) {
      tl.to(c, { autoAlpha: 0, duration: 0.18, ease: EASE.in }, 0).to(st.p, { v: 0, duration: 0.18, onUpdate: paint }, 0);
      if (shade.current) tl.to(shade.current, { opacity: 0, duration: 0.18 }, 0);
      return;
    }
    const D = 0.55; // .8 / 1.45
    if (shade.current) tl.to(shade.current, { opacity: 0, duration: 0.14, ease: EASE.in }, 0);
    if (st.mode === "bottom") {
      tl.to(c, { yPercent: 100, y: 0, duration: 0.48, ease: EASE.in }, 0);
    } else if (st.origin) {
      tl.add(sheetClose(originEl(st.origin), c, { radius: [st.r0, 34] }).timeScale(1.3), 0);
    } else {
      tl.to(c, { y: 16, autoAlpha: 0, duration: 0.35, ease: EASE.in }, 0);
    }
    tl.to(st.p, { v: 0, duration: st.mode === "bottom" ? 0.48 : D, ease: EASE.recede, onUpdate: paint }, 0);
  }, []);

  /** The native close (end of the way back, or a forced close): hand everything back. */
  const onClose = useCallback(() => {
    const st = s.current;
    st.tl?.kill();
    st.tl = null;
    st.p.v = 0;
    paint();
    st.page = null;
    st.closing = false;
    if (card.current) gsap.set(card.current, { clearProps: "transform,opacity,visibility,clipPath" });
    if (shade.current) gsap.set(shade.current, { clearProps: "opacity" });
    if (optsRef.current.attr) document.documentElement.removeAttribute(optsRef.current.attr);
    unlockScroll();
    markModal(false);
    const target = st.opener;
    st.opener = null;
    if (target?.isConnected && target.getClientRects().length) target.focus({ preventScroll: true });
    optsRef.current.onClosed?.();
  }, []);

  /* Drag to dismiss (bottom sheets), from the grabber and the head. */
  const dragStart = (event: ReactPointerEvent<HTMLElement>) => {
    const st = s.current;
    if (st.mode !== "bottom" || st.closing || event.button !== 0 || !card.current) return;
    if ((event.target as HTMLElement).closest("button, a, input, textarea, label, [role='switch']")) return;
    st.tl?.progress(1);
    st.drag = { y0: event.clientY, t0: performance.now(), y: 0, v: 0, h: card.current.offsetHeight };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const dragMove = (event: ReactPointerEvent<HTMLElement>) => {
    const st = s.current, g = st.drag;
    if (!g || !card.current) return;
    const now = performance.now();
    const raw = event.clientY - g.y0;
    const y = raw > 0 ? raw : raw * 0.18; // a little give upward, no more
    g.v = ((y - g.y) / Math.max(1, now - g.t0)) * 1000;
    g.y = y; g.t0 = now;
    card.current.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
    st.p.v = Math.max(0, 1 - Math.max(0, y) / g.h);
    paint();
  };
  const dragEnd = () => {
    const st = s.current, g = st.drag;
    st.drag = null;
    if (!g || !card.current) return;
    if (g.y > g.h * 0.3 || g.v > 600) { close(); return; }
    gsap.to(card.current, { y: 0, duration: 0.45, ease: EASE.sheet, clearProps: "transform" });
    gsap.to(st.p, { v: 1, duration: 0.45, ease: EASE.sheet, onUpdate: paint });
  };
  const drag = { onPointerDown: dragStart, onPointerMove: dragMove, onPointerUp: dragEnd, onPointerCancel: dragEnd };

  // Escape always plays the way back (the native cancel can be skipped by the browser without a gesture).
  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    event.preventDefault();
    close();
  };
  const onCancel = (event: SyntheticEvent<HTMLDialogElement>) => { event.preventDefault(); close(); };
  /** A click on the veil (outside the card) closes. */
  const onVeil = () => close();

  return { dialog, card, veil, shade, open, close, onClose, onCancel, onVeil, drag, onKeyDown };
}
