"use client";

/* The title of a cahier page (direction §4.17, §5.3 R6, §9.10 #2). Owner: cahier.
   It is always there: on a hard load, after a doc-to-doc crossfade and in reduced motion it simply stands.
   After a panel route its words rise in their line masks as the cover lifts (yPercent 150 → 0, 1.1 s mm-out,
   stagger .08), the page’s only motion in the text. It does not use the global data-reveal (whose waiting
   transform could be kept as a pixel offset after a route, leaving the title under its mask). */
import { useEffect, useRef, type ReactNode } from "react";
import { gsap, isRouteRunning, prefersReducedMotion, revealLines, splitText } from "../../lib/motion";

export default function CahierTitle({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || !isRouteRunning()) return;
    let tween: gsap.core.Tween | null = null;
    const onLift = (event: Event) => {
      const kind = (event as CustomEvent<{ kind?: string }>).detail?.kind;
      if (kind === "fade" || !el.isConnected) return; // a crossfade already shows the title in place
      tween = revealLines(el, { scrollTrigger: false }) as gsap.core.Tween | null;
    };
    window.addEventListener("mm:curtain-lift", onLift, { once: true });
    return () => {
      window.removeEventListener("mm:curtain-lift", onLift);
      if (tween) {
        tween.kill();
        splitText(el).revert();
      }
    };
  }, []);
  return <h1 ref={ref} className="t-statement cahier-title">{children}</h1>;
}
