"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { ScrollTrigger, initSmoothScroll, isSmoothScrolling, refreshWhenSettled, scrollToTarget } from "../../lib/motion";

/** Wheel smoothing + same-page anchor links with header offset. Mounted once in app/layout.tsx. */
export default function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    initSmoothScroll();
    refreshWhenSettled();

    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!isSmoothScrolling()) return; // touch & reduced motion: native fragment navigation (scroll-padding handles the header)
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target || link.hasAttribute("download") || link.hasAttribute("data-brief-open")) return;
      if (link.getAttribute("aria-haspopup") === "dialog") return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search || !url.hash) return;
      const id = decodeURIComponent(url.hash.slice(1));
      const destination = id === "haut" || id === "top" ? 0 : document.getElementById(id);
      if (destination === null) return;
      event.preventDefault();
      history.pushState(history.state, "", url.hash);
      scrollToTarget(destination, {
        onComplete: () => {
          if (destination instanceof HTMLElement) {
            if (!destination.matches("a,button,input,textarea,select,[tabindex]")) destination.setAttribute("tabindex", "-1");
            destination.focus({ preventScroll: true });
          }
        },
      });
    }
    window.addEventListener("click", onClick);
    return () => window.removeEventListener("click", onClick);
  }, []);

  // A new route: measure again once its layout settles.
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => ScrollTrigger.refresh()));
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  return null;
}
