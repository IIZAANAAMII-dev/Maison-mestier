"use client";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { homeReelMedia, mountHomeReel } from "../../lib/motion/homeReel";
import { offres } from "../../lib/offres";
import "./home-reel.css";

/* « Le retour » (P0-1, 6 Dec): back (or a reload) onto the home, left from a link or the browser while its reel was
   playing. The reel only takes its length once hydrated, so the browser can never put a remembered y back in the short
   server page: the régisseur marked this history entry « manual » when the page was left (PageTransition, homeBookmark)
   and finds the place again once the page is measured. Until then the first paint is the ground the visitor left (no
   frame of the top of the home, of « Du papier à l'écran » or of the footer on the way), html[data-home-return],
   transitions.css. A script that never comes still gives the page back after 4.5 s. */
const returnVeil = `(() => {
  try {
    const h = document.documentElement, r = history.state && history.state.mmHomeReturn;
    const n = performance.getEntriesByType("navigation")[0];
    if (!r || !r.manual || r.href !== location.href || !n || (n.type !== "back_forward" && n.type !== "reload")) return;
    if (!matchMedia("${homeReelMedia}").matches) return;
    history.scrollRestoration = "manual";
    h.setAttribute("data-home-return", r.ground === "nuit" || r.ground === "laque" ? r.ground : "jour");
    setTimeout(() => { if (!window.__mmHomeReturn && h.hasAttribute("data-home-return")) h.removeAttribute("data-home-return"); }, 4500);
  } catch (e) {}
})();`;

// (the carousel's cards are the four ateliers, lib/offres.ts: a saved card index is one of them)
const mobileCardFragment = `(() => {
  const root = document.currentScript.parentElement;
  if (!matchMedia("(max-width: 767px) and (min-height: 501px) and (prefers-reduced-motion: no-preference)").matches) return;
  const back = performance.getEntriesByType("navigation")[0]?.type === "back_forward";
  const saved = history.state?.mmHomeReturn;
  const returning = back && saved?.section === "ateliers" && saved.href === location.href;
  if (location.hash !== "#carrousel" && !returning) return;
  const index = returning && Number.isInteger(saved.index) && saved.index >= 0 && saved.index < ${offres.length} ? saved.index : 0;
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
    <script dangerouslySetInnerHTML={{ __html: returnVeil + mobileCardFragment }}/>
    <div className="home-reel-stage">{children}</div>
  </div>;
}
