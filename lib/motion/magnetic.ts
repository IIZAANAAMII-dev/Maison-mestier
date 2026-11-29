// Magnetic pull for CTAs. Usually you don't call this: put data-magnetic on the
// element and components/global/PointerFX does it (delegated, survives re-renders).
// data-magnetic="0.35"   -> strength (fraction of the pointer offset, default .3)
// a child with data-magnetic-inner moves ~1.6x more (label / icon parallax).
import { gsap } from "./gsap";
import { EASE, isFinePointer, prefersReducedMotion } from "./tokens";

export function magnetic(el: HTMLElement, strength = 0.3) {
  if (prefersReducedMotion() || !isFinePointer()) return () => {};
  const inner = el.querySelector<HTMLElement>("[data-magnetic-inner]");
  const x = gsap.quickTo(el, "x", { duration: 0.6, ease: "power3" });
  const y = gsap.quickTo(el, "y", { duration: 0.6, ease: "power3" });
  const ix = inner ? gsap.quickTo(inner, "x", { duration: 0.6, ease: "power3" }) : null;
  const iy = inner ? gsap.quickTo(inner, "y", { duration: 0.6, ease: "power3" }) : null;
  const move = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    x(dx * strength); y(dy * strength);
    ix?.(dx * strength * 0.6); iy?.(dy * strength * 0.6);
  };
  const leave = () => {
    gsap.to(inner ? [el, inner] : el, { x: 0, y: 0, duration: 0.9, ease: EASE.press, overwrite: true });
  };
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerleave", leave);
  return () => {
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerleave", leave);
    gsap.set(inner ? [el, inner] : el, { clearProps: "x,y,transform" });
  };
}
