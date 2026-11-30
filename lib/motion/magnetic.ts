// Magnetic pull for the page's one primary action (direction §3.1, §5.6): ≤ 4 px, fine pointers only,
// the label never counter-moves. Usually you don't call this: put data-magnetic on the element and
// components/global/PointerFX does it (delegated, survives re-renders).
//   data-magnetic          → default strength .25 of the pointer offset, capped at 4 px
//   data-magnetic=".2"     → a custom strength (still capped at 4 px)
import { gsap } from "./gsap";
import { EASE, isFinePointer, prefersReducedMotion } from "./tokens";

const MAX = 4;

export function magnetic(el: HTMLElement, strength = 0.25) {
  if (prefersReducedMotion() || !isFinePointer()) return () => {};
  const x = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3" });
  const y = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3" });
  const move = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    let dx = (e.clientX - (r.left + r.width / 2)) * strength;
    let dy = (e.clientY - (r.top + r.height / 2)) * strength;
    const m = Math.hypot(dx, dy);
    if (m > MAX) { dx *= MAX / m; dy *= MAX / m; }
    x(dx); y(dy);
  };
  const leave = () => { gsap.to(el, { x: 0, y: 0, duration: 0.6, ease: EASE.out, overwrite: true }); };
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerleave", leave);
  return () => {
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerleave", leave);
    gsap.set(el, { clearProps: "x,y,transform" });
  };
}
