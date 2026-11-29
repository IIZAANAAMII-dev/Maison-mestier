"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ateliers, basePath, path, studies } from "../../lib/maison";
import { DUR, EASE, gsap, lockScroll, prefersReducedMotion, unlockScroll } from "../../lib/motion";
import { CURTAIN_FLAG } from "../../lib/motion/curtain";

/**
 * Lacquer curtain between routes.
 * - Interior routes (/ateliers/…, /recherches/…, /laboratoire/, /reperages/) use the
 *   App Router (router.push): curtain rises, route swaps underneath, curtain lifts.
 * - The home page carries inline boot scripts (intro, film), so it is reached with a
 *   full load: the curtain covers, the flag in sessionStorage keeps the new document
 *   covered from first paint (see curtainBoot in app/layout.tsx), then it lifts.
 * Opt-out per link: data-transition="none". Force a full load: data-transition="hard".
 */

/** The curtain announces where the visitor is going, set in the display serif. */
const HOME_LABEL = "Maison Mestier";
function destination(pathname: string) {
  const route = pathname.slice(basePath.length).replace(/\/+$/, "/");
  const [, section = "", slug = ""] = route.split("/");
  if (section === "ateliers") return ateliers.find(a => a.slug === slug)?.name ?? "Nos ateliers";
  if (section === "recherches") return studies.find(s => s.slug === slug)?.name ?? "Les études";
  if (section === "laboratoire") return "Le laboratoire";
  if (section === "reperages") return "Les repérages";
  return HOME_LABEL;
}

export default function PageTransition() {
  const router = useRouter();
  const pathname = usePathname();
  const root = useRef<HTMLDivElement>(null);
  const pending = useRef<string | null>(null);
  const busy = useRef(false);
  const safety = useRef(0);

  // Lift the curtain: after a full load (html[data-curtain]) or after a soft route change.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const html = document.documentElement;
    const covering = html.hasAttribute("data-curtain") || pending.current !== null;
    if (!covering) return;
    pending.current = null;
    window.clearTimeout(safety.current);
    const panel = el.querySelector(".mm-curtain__panel");
    const lines = el.querySelectorAll(".mm-curtain__line > *");
    const tl = gsap.timeline({
      delay: 0.06,
      onStart: () => { html.removeAttribute("data-curtain"); el.setAttribute("data-active", ""); },
      onComplete: () => {
        el.removeAttribute("data-active");
        gsap.set([panel, ...lines], { clearProps: "all" });
        if (busy.current) { busy.current = false; unlockScroll(); }
      },
    });
    // The title leaves through its mask, then the lacquer lifts with a rounded trailing edge.
    tl.set(panel, { yPercent: 0 })
      .set(lines, { yPercent: 0 })
      .to(lines, { yPercent: -112, duration: .28, ease: EASE.in, stagger: .04 })
      .to(panel, { yPercent: -100, duration: .5, ease: EASE.inOut }, .1);
    return () => { tl.kill(); };
  }, [pathname]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const home = path("/");

    function cover(label: string, onCovered: () => void) {
      const panel = el!.querySelector(".mm-curtain__panel");
      const title = el!.querySelector(".mm-curtain__title");
      const lines = el!.querySelectorAll(".mm-curtain__line > *");
      if (title) title.textContent = label;
      busy.current = true;
      lockScroll();
      el!.setAttribute("data-active", "");
      // Lacquer rises with a rounded leading edge; the destination rises through its mask.
      gsap.timeline({ onComplete: onCovered })
        .fromTo(panel, { yPercent: 100 }, { yPercent: 0, duration: .46, ease: EASE.inOut })
        .fromTo(lines, { yPercent: 112 }, { yPercent: 0, duration: .42, ease: EASE.out, stagger: .05 }, .2);
    }

    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target || link.hasAttribute("download") || link.dataset.transition === "none") return;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin || !url.pathname.startsWith(basePath + "/")) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // same page: anchors
      if (/\.[a-z0-9]{2,5}$/i.test(url.pathname)) return; // files (pdf, glb…)
      if (busy.current || prefersReducedMotion()) return;
      event.preventDefault();
      const hard = url.pathname === home || link.dataset.transition === "hard";
      const href = url.pathname + url.search + url.hash;
      if (!hard) router.prefetch(href);
      cover(destination(url.pathname), () => {
        if (hard) {
          try { sessionStorage.setItem(CURTAIN_FLAG, "1"); } catch {}
          window.location.assign(url.href);
          return;
        }
        pending.current = href;
        router.push(href, { scroll: true });
        // Never leave the visitor behind a closed curtain.
        safety.current = window.setTimeout(() => {
          pending.current = null;
          gsap.to(el!.querySelector(".mm-curtain__panel"), { yPercent: -100, duration: DUR.m, ease: EASE.inOut,
            onComplete: () => { el!.removeAttribute("data-active"); if (busy.current) { busy.current = false; unlockScroll(); } } });
        }, 5000);
      });
    }
    // Prefetch interior routes on hover / touch so the swap is instant.
    function onIntent(event: Event) {
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link) return;
      const url = new URL(link.href, location.href);
      if (url.origin === location.origin && url.pathname !== home && url.pathname !== location.pathname && !/\.[a-z0-9]{2,5}$/i.test(url.pathname)) {
        router.prefetch(url.pathname);
      }
    }
    // bfcache restore after a hard navigation: make sure nothing is left covering.
    function onShow(event: PageTransitionEvent) {
      if (!event.persisted) return;
      document.documentElement.removeAttribute("data-curtain");
      el!.removeAttribute("data-active");
      gsap.set(el!.querySelectorAll(".mm-curtain__panel, .mm-curtain__line > *"), { clearProps: "all" });
      if (busy.current) { busy.current = false; unlockScroll(); }
    }
    window.addEventListener("click", onClick);
    document.addEventListener("pointerover", onIntent, { passive: true });
    document.addEventListener("touchstart", onIntent, { passive: true });
    window.addEventListener("pageshow", onShow);
    return () => {
      window.removeEventListener("click", onClick);
      document.removeEventListener("pointerover", onIntent);
      document.removeEventListener("touchstart", onIntent);
      window.removeEventListener("pageshow", onShow);
    };
  }, [router]);

  return <div className="mm-curtain" ref={root} aria-hidden="true">
    <div className="mm-curtain__panel">
      <div className="mm-curtain__mark">
        <span className="mm-curtain__line"><img src={path("/charte/monogramme-ivoire.svg")} alt="" width="90" height="74" /></span>
        <span className="mm-curtain__line"><span className="mm-curtain__title">{HOME_LABEL}</span></span>
        <span className="mm-curtain__line"><span className="mm-curtain__sign">Maison <i>Mestier</i></span></span>
      </div>
    </div>
  </div>;
}
