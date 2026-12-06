"use client";

/* ════════════════════════════════════════════════════════════════════
   « Les salles »: the grammar shared by the four new pages (owner: finesse-pages · direction §9.3, §9.7).
   - Crumbs     a quiet breadcrumb (« Accueil · Les ateliers »): where you are, and the way back (§9.7).
   - useArrival the opening resolves once, on its own clock: the quiet lines fade up 8 px, the title rises by
                masked lines (yPercent 150 → 0, 1.1 s mm-out, .08 per line; phones 1.0 s / .07), the lead
                follows at +.35 s, the rest at +.5 s. Under a route cover it waits for mm:curtain-lift (safety
                2.6 s): a title is never left masked. A direct load keeps its opening as painted (its veil is the
                arrival). Reduced motion: nothing moves, nothing is hidden.
   - Porte      the door to the next room: the room’s name and its plain line on the left, its window on the
                right, the picture drifting a few pixels inside its fixed frame (P−1, §9.9). A click opens it
                (the régisseur’s panel); scrolling never fires a route on a hub (the colophon stays reachable).
   ════════════════════════════════════════════════════════════════════ */

import { useRef, type ReactNode, type RefObject } from "react";
import { Media } from "../../components/graphics";
import { TextLink } from "../../components/global/ui";
import { EASE, MQ, gsap, lineDelays, splitText, useMotion } from "../../lib/motion";
import "./salles.css";

export type Crumb = { label: string; href?: string };

export function Crumbs({ items, className }: { items: Crumb[]; className?: string }) {
  return <nav className={"salle-crumbs t-caption" + (className ? " " + className : "")} aria-label="Fil d’Ariane" data-entree="soft">
    <ol role="list">
      {items.map(c => <li key={c.label}>
        {c.href ? <a className="salle-crumbs__link" href={c.href}>{c.label}</a> : <span aria-current="page">{c.label}</span>}
      </li>)}
    </ol>
  </nav>;
}

const covered = () => {
  const h = document.documentElement;
  return h.hasAttribute("data-curtain") || h.hasAttribute("data-vt");
};

/**
 * The arrival of a page’s opening. Mark its parts: data-entree="soft" (crumbs, small lines), "title" (the h1,
 * split by lines), "lead" (+.35 s), "more" (+.5 s, staggered .06).
 */
export function useArrival(root: RefObject<HTMLElement | null>) {
  useMotion(root, ({ reduce, scope }) => {
    if (reduce) return;
    const mobile = window.matchMedia(MQ.mobile).matches;
    const q = (k: string) => Array.from(scope.querySelectorAll<HTMLElement>(`[data-entree="${k}"]`));
    const soft = q("soft"), title = q("title")[0], lead = q("lead"), more = q("more");
    let played = false, cancelled = false;
    let tl: gsap.core.Timeline | null = null;
    let safety = 0;
    const build = () => {
      tl = gsap.timeline({ paused: true });
      if (soft.length) tl.fromTo(soft, { y: 8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, ease: EASE.out, stagger: 0.06, clearProps: "transform,opacity" }, 0);
      if (title) {
        const split = splitText(title);
        const delays = lineDelays(split, mobile ? 0.07 : 0.08);
        // 150 %: Newsreader’s ascenders and accents overhang a line-height of 1 (ScrollReveals uses the same).
        tl.fromTo(split.inners, { yPercent: 150 }, { yPercent: 0, duration: mobile ? 1 : 1.1, ease: EASE.out, stagger: (i: number) => delays(i) }, 0.12);
      }
      if (lead.length) tl.fromTo(lead, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: EASE.out, stagger: 0.08, clearProps: "transform,opacity" }, 0.47);
      if (more.length) tl.fromTo(more, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, ease: EASE.out, stagger: 0.06, clearProps: "transform,opacity" }, 0.6);
      tl.progress(0); // the first frame is set now, under the cover or the arrival veil
    };
    const go = () => {
      if (played || cancelled) return;
      played = true;
      window.clearTimeout(safety);
      tl?.play(0);
    };
    const start = () => {
      if (cancelled) return;
      // Only under a cover (the route's sheet, a view transition) was the opening never seen: its first frame is set
      // there and it plays as the cover lifts (at once if the lift has begun). A document loaded directly (a reload,
      // a link from outside) arrives under its own veil (html[data-arrive], .5 s from its ground) with its opening
      // already in place: hydrated later, hiding it to play it again flashed it (6 Dec.: on /recherches/ the title
      // left and came back 1.7 s after the load). It stays as it was painted.
      if (!covered()) return;
      build();
      if (document.documentElement.getAttribute("data-curtain") === "lift") { safety = window.setTimeout(go, 40); return; }
      window.addEventListener("mm:curtain-lift", go, { once: true });
      safety = window.setTimeout(go, 2600);
    };
    // Lines are measured in the real faces (direction §2.6 rule 8); the two faces are preloaded.
    const fonts = document.fonts;
    if (!fonts || fonts.status === "loaded") start();
    else Promise.race([fonts.ready, new Promise(r => setTimeout(r, 700))]).then(start);
    return () => {
      cancelled = true;
      window.clearTimeout(safety);
      window.removeEventListener("mm:curtain-lift", go);
      tl?.progress(1).kill();
    };
  }, []);
}

/**
 * Line reveals below the first view (data-lines): the words rise from under their line (yPercent 150 → 0,
 * 1.1 s mm-out, .08 per line; phones 1.0 / .07) when the block enters the lower 88 % of the screen. Our own
 * pass rather than data-reveal="lines": the y is set explicitly, so no stylesheet transform is ever folded in.
 * The first view is never hidden; reduced motion: nothing.
 */
export function useLines(root: RefObject<HTMLElement | null>) {
  useMotion(root, ({ reduce, scope }) => {
    if (reduce) return;
    const mobile = window.matchMedia(MQ.mobile).matches;
    const ios: IntersectionObserver[] = [];
    let cancelled = false;
    const arm = () => {
      if (cancelled) return;
      for (const el of Array.from(scope.querySelectorAll<HTMLElement>("[data-lines]"))) {
        if (el.getBoundingClientRect().top < window.innerHeight * 0.96) continue;
        const split = splitText(el);
        const delays = lineDelays(split, mobile ? 0.07 : 0.08);
        gsap.set(split.inners, { yPercent: 150, y: 0 });
        const io = new IntersectionObserver(entries => {
          if (!entries.some(e => e.isIntersecting)) return;
          io.disconnect();
          gsap.to(split.inners, { yPercent: 0, duration: mobile ? 1 : 1.1, ease: EASE.out, stagger: (i: number) => delays(i) });
        }, { rootMargin: "0px 0px -12% 0px" });
        io.observe(el);
        ios.push(io);
      }
    };
    const fonts = document.fonts;
    if (!fonts || fonts.status === "loaded") arm();
    else Promise.race([fonts.ready, new Promise(r => setTimeout(r, 700))]).then(arm);
    return () => { cancelled = true; ios.forEach(io => io.disconnect()); };
  }, []);
}

/**
 * Sticky subheads never pass under the header: as its chapter ends and pushes it up, a sticky subhead fades
 * over the 48 px before its top would reach the header (from --head + 24 to --head − 24), then hides.
 * Opacity only. Elements that are not sticky (phones, tablets) are left alone.
 */
export function useStickyFade(root: RefObject<HTMLElement | null>, selector: string) {
  useMotion(root, ({ scope }) => {
    const els = Array.from(scope.querySelectorAll<HTMLElement>(selector));
    if (!els.length) return;
    let head = 72, sticky: boolean[] = [];
    const measure = () => {
      head = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--head")) || 72;
      sticky = els.map(el => getComputedStyle(el).position === "sticky");
    };
    let frame = 0;
    const update = () => {
      frame = 0;
      els.forEach((el, i) => {
        if (!sticky[i]) { el.style.removeProperty("opacity"); el.style.removeProperty("visibility"); return; }
        const o = Math.min(1, Math.max(0, (el.getBoundingClientRect().top - (head - 24)) / 48));
        if (o >= 1) el.style.removeProperty("opacity"); else el.style.opacity = o.toFixed(3);
        if (o <= 0) el.style.visibility = "hidden"; else el.style.removeProperty("visibility");
      });
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    const onResize = () => { measure(); onScroll(); };
    measure(); update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      els.forEach(el => { el.style.removeProperty("opacity"); el.style.removeProperty("visibility"); });
    };
  }, [selector]);
}

type PorteProps = {
  href: string;
  /** The room’s name (« Les études »). */
  title: string;
  /** Its plain line (« Trois études de création. »). */
  line: string;
  /** The standalone link (« Voir les études »). */
  action: string;
  picture: { src: string; srcMobile?: string; width: number; height: number; mobileWidth?: number; mobileHeight?: number; alt?: string };
  /** The window’s proportions (desktop / phones). */
  ratio: string;
  ratioMobile?: string;
  /** The cursor label over the window. */
  label?: string;
  tone?: "jour" | "nuit";
  id: string;
  children?: ReactNode;
};

export function Porte({ href, title, line, action, picture, ratio, ratioMobile, label, tone = "jour", id, children }: PorteProps) {
  const root = useRef<HTMLElement>(null);
  useLines(root);
  return <nav ref={root} className={"salle-porte salle-porte--" + tone + (tone === "nuit" ? " on-dark" : "")} aria-labelledby={id} data-depth-scene="">
    <div className="salle-grid salle-porte__grid">
      <div className="salle-porte__head">
        <p className="t-index salle-porte__title" id={id} data-lines="">{title}</p>
        <p className="t-ui salle-porte__line" data-reveal="rise">{line}</p>
        <div className="salle-porte__go" data-reveal="rise">
          <TextLink kind="go" href={href}>{action}</TextLink>
        </div>
        {children}
      </div>
      <a className="salle-porte__card" href={href} tabIndex={-1} aria-hidden="true"
        style={{ ["--porte-ar" as string]: ratio, ["--porte-ar-m" as string]: ratioMobile ?? ratio }}>
        <Media src={picture.src} avif srcMobile={picture.srcMobile} width={picture.width} height={picture.height}
          mobileWidth={picture.mobileWidth} mobileHeight={picture.mobileHeight} ratio={false} alt=""
          sizes="(max-width: 767px) 90vw, 44vw" depth={-1} overscan={10} label={label} className="salle-porte__media" />
      </a>
    </div>
  </nav>;
}
