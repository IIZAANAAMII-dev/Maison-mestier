"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  ScrollTrigger, initSmoothScroll, installDepth, installLight, refreshDepth, refreshLight, refreshWhenSettled,
} from "../../lib/motion";

/**
 * The motion bootstrap, mounted once in app/layout.tsx:
 *  - Lenis-grade wheel smoothing on desktop (lib/motion/scroll), native momentum on touch, keyboard, scrollbar;
 *  - « les plans », the depth engine (lib/motion/depth), installed after the smoother so planes never lag;
 *  - « trois sols », the light watcher (lib/motion/light): html[data-hour] → header tone and focus colour.
 * In-page anchors are handled by the régisseur (PageTransition): a glide up to two screens, « la coupe
 * franche » beyond.
 */
export default function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    initSmoothScroll();
    installDepth();
    installLight();
    refreshWhenSettled();
  }, []);

  // A new route: measure again once its layout settles (planes, grounds, triggers).
  useEffect(() => {
    let b = 0;
    const a = requestAnimationFrame(() => {
      b = requestAnimationFrame(() => { ScrollTrigger.refresh(); refreshDepth(); refreshLight(); });
    });
    const late = window.setTimeout(() => { refreshDepth(); refreshLight(); }, 700);
    return () => { cancelAnimationFrame(a); cancelAnimationFrame(b); window.clearTimeout(late); };
  }, [pathname]);

  return null;
}
