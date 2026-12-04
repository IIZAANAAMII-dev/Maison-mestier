"use client";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { homeReelMedia, mountHomeReel } from "../../lib/motion/homeReel";
import HologrammeRelais from "./HologrammeRelais";
import "./home-reel.css";

const mobileCardFragment = `(() => {
  const root = document.currentScript.parentElement;
  if (!matchMedia("(max-width: 767px) and (min-height: 501px) and (prefers-reduced-motion: no-preference)").matches) return;
  const back = performance.getEntriesByType("navigation")[0]?.type === "back_forward";
  const saved = history.state?.mmHomeReturn;
  const returning = back && saved?.section === "ateliers" && saved.href === location.href;
  if (location.hash !== "#carrousel" && !returning) return;
  const index = returning && Number.isInteger(saved.index) && saved.index >= 0 && saved.index < 8 ? saved.index : 0;
  root.setAttribute("data-reel-boot", "");
  root.style.setProperty("--reel-card", index);
  // The stream can split the reel across chunks. Select the real link and
  // photo as soon as their list is parsed, before the animation code loads.
  const observer = new MutationObserver(() => {
    if (root.hasAttribute("data-reel")) { observer.disconnect(); return; }
    const rail = root.querySelector(".gx-folio-list");
    const card = rail?.querySelectorAll(".gx-folio-slide")[index];
    const image = card?.querySelector("img");
    if (!image || !card.querySelector(".gx-folio-go")) return;
    observer.disconnect();
    const item = card.getBoundingClientRect(), list = rail.getBoundingClientRect();
    rail.scrollLeft += (item.left + item.right - list.left - list.right) / 2;
    image.loading = "eager";
    // A fresh fragment can be parsed before the browser performs its first
    // jump. Use the marker once while the page is still at its origin.
    if (!back && location.hash === "#carrousel" && window.scrollY === 0) {
      root.querySelector("#carrousel")?.scrollIntoView({ block: "start", behavior: "instant" });
    }
  });
  observer.observe(root, { childList: true, subtree: true });
})();`;

export default function HomeReel({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = root.current!;
    const media = window.matchMedia(homeReelMedia);
    let unmount: (() => void) | undefined;
    const update = () => {
      unmount?.();
      unmount = media.matches ? mountHomeReel(el) : undefined;
      el.removeAttribute("data-reel-boot");
      el.style.removeProperty("--reel-card");
    };
    update();
    media.addEventListener("change", update);
    return () => { media.removeEventListener("change", update); unmount?.(); };
  }, []);
  return <div className="home-reel" ref={root} suppressHydrationWarning>
    <script dangerouslySetInnerHTML={{ __html: mobileCardFragment }}/>
    <div className="home-reel-stage">{children}<HologrammeRelais/></div>
  </div>;
}
