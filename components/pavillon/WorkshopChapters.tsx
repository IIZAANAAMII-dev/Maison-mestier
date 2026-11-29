"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { DUR, EASE, STAGGER, gsap, lineDelays, prefersReducedMotion, splitText } from "../../lib/motion";

const pad = (n: number) => String(n).padStart(2, "0");

/** Numbered chapters of an atelier. Several can be open; #geste-n opens the matching one. */
export default function WorkshopChapters({ chapters }: { chapters: { title: string; body: string }[] }) {
  const [open, setOpen] = useState<boolean[]>(() => chapters.map((_, i) => i === 0));

  useEffect(() => {
    const openLinkedChapter = () => {
      const match = /^#geste-(\d+)$/.exec(window.location.hash);
      if (!match) return;
      const i = Number(match[1]) - 1;
      setOpen(state => state.map((v, k) => k === i ? true : v));
    };
    openLinkedChapter();
    window.addEventListener("hashchange", openLinkedChapter);
    return () => window.removeEventListener("hashchange", openLinkedChapter);
  }, []);

  return <ol className="ws-chapters" role="list">
    {chapters.map((chapter, index) => {
      const isOpen = open[index];
      const id = "geste-" + (index + 1);
      return <li key={chapter.title} id={id} className="ws-chapter" data-open={isOpen || undefined}>
        <h3>
          <button type="button" aria-expanded={isOpen} aria-controls={id + "-texte"}
            onClick={() => setOpen(state => state.map((v, k) => k === index ? !v : v))}>
            <span className="ws-chapter-num" aria-hidden="true">{pad(index + 1)}</span>
            <span className="ws-chapter-title">{chapter.title}</span>
            <span className="ws-chapter-fold" aria-hidden="true"/>
          </button>
        </h3>
        <div className="ws-chapter-body" id={id + "-texte"} role="region" aria-label={chapter.title} aria-hidden={!isOpen}>
          <div><p>{chapter.body}</p></div>
        </div>
      </li>;
    })}
  </ol>;
}

/** Hero choreography of an atelier page: plays once after the curtain lifts. */
export function WorkshopMotion() {
  const anchor = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = anchor.current?.closest<HTMLElement>("main");
    if (!root || prefersReducedMotion()) return;
    const q = gsap.utils.selector(root);
    const ctx = gsap.context(() => {
      const title = q(".ws-title")[0] as HTMLElement | undefined;
      const frame = q(".ws-cover-frame")[0] as HTMLElement | undefined;
      const img = q(".ws-cover-frame img")[0] as HTMLElement | undefined;
      const tl = gsap.timeline({ delay: .35 });
      tl.fromTo(q(".ws-crumb, .ws-hero-meta > *, .ws-hero-aside"), { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: DUR.m, ease: EASE.out, stagger: STAGGER.items }, 0);
      if (title) {
        const split = splitText(title);
        const delays = lineDelays(split, STAGGER.lines);
        tl.fromTo(split.inners, { yPercent: 118, rotate: 3 }, { yPercent: 0, rotate: 0, duration: DUR.xl, ease: EASE.out, stagger: (i: number) => delays(i) }, .08);
      }
      if (frame) {
        tl.fromTo(frame, { clipPath: "inset(18% 6% 0% 6% round 2rem)" }, { clipPath: "inset(0% 0% 0% 0% round 0rem)", duration: DUR.xl, ease: EASE.inOut }, .25);
      }
      if (img) {
        tl.fromTo(img, { scale: 1.28 }, { scale: 1.08, duration: DUR.xl * 1.2, ease: EASE.out }, .25);
        // Slow drift once settled.
        gsap.fromTo(img, { yPercent: -4 }, {
          yPercent: 6, ease: EASE.scrub,
          scrollTrigger: { trigger: frame, start: "top top", end: "bottom top", scrub: true },
        });
      }
      tl.fromTo(q(".ws-cover figcaption, .ws-headline, .ws-actions"), { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: DUR.m, ease: EASE.out, stagger: STAGGER.items }, .7);

      // Lists rise once; opacity only, so links and buttons stay focusable before they are revealed.
      q(".ws-chapters, .ws-related ul").forEach((list: HTMLElement) => {
        gsap.fromTo(list.children, { y: 32, opacity: 0 }, {
          y: 0, opacity: 1, duration: DUR.m, ease: EASE.out, stagger: STAGGER.items, clearProps: "transform,opacity",
          scrollTrigger: { trigger: list, start: "top 88%", once: true },
        });
      });

      // Next atelier: the image rises behind the name as the page ends.
      const next = q(".ws-next-media")[0];
      if (next) gsap.fromTo(next, { yPercent: 18 }, {
        yPercent: 0, ease: EASE.scrub,
        scrollTrigger: { trigger: q(".ws-next")[0], start: "top bottom", end: "bottom bottom", scrub: true },
      });
    }, root);
    return () => {
      ctx.revert();
      root.querySelectorAll<HTMLElement>(".ws-title[data-split]").forEach(node => {
        (node as HTMLElement & { __mmSplit?: { revert: () => void } }).__mmSplit?.revert();
      });
    };
  }, []);
  return <span ref={anchor} hidden/>;
}

/**
 * The floating "Parlons projet" pill. It never sits on top of what is being read:
 * hidden while the related cards or the invite block are on screen (they carry the
 * same call to action), and on phones also while the chapters pass under it.
 */
export function WorkshopFloat({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    const main = el?.closest("main");
    if (!el || !main) return;
    const mobile = window.matchMedia("(max-width: 760px)");
    const inView = new Set<Element>(), inBand = new Set<Element>();
    const apply = () => el.toggleAttribute("data-hidden", inView.size > 0 || (mobile.matches && inBand.size > 0));
    const track = (set: Set<Element>) => (entries: IntersectionObserverEntry[]) => {
      entries.forEach(e => { if (e.isIntersecting) set.add(e.target); else set.delete(e.target); });
      apply();
    };
    const view = new IntersectionObserver(track(inView));
    main.querySelectorAll(".ws-related, .ws-invite, .ws-next").forEach(n => view.observe(n));
    let band: IntersectionObserver | null = null;
    // The band is the bottom ~96px of the screen, where the pill lives.
    const makeBand = () => {
      band?.disconnect();
      inBand.clear();
      band = new IntersectionObserver(track(inBand), { rootMargin: `-${Math.max(0, window.innerHeight - 96)}px 0px 0px 0px` });
      main.querySelectorAll(".ws-chapters").forEach(n => band!.observe(n));
    };
    makeBand();
    let t = 0;
    const onResize = () => { window.clearTimeout(t); t = window.setTimeout(makeBand, 150); };
    window.addEventListener("resize", onResize);
    mobile.addEventListener("change", apply);
    return () => {
      view.disconnect(); band?.disconnect();
      window.removeEventListener("resize", onResize);
      mobile.removeEventListener("change", apply);
      window.clearTimeout(t);
    };
  }, []);
  return <div className="ws-float" ref={ref}>{children}</div>;
}
