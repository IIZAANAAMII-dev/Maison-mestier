"use client";

import { useRef } from "react";
import { image, path, studies } from "../../lib/maison";
import { studyPath } from "../../lib/pavillon";
import {
  DUR, EASE, MQ, STAGGER, gsap, onScroll, refreshWhenSettled, revealImage, scrollToTarget, revealLines, revealRise, useMotion,
} from "../../lib/motion";
import "./gallery.css";

// The drafting table. Desktop: the paper slides over the film, then the three prints
// travel horizontally inside a short pin (≈ +130vh). Under each render lies the atelier's
// drawing (the "calque"): the pointer lifts it like a loupe. Tablet / mobile: a native
// swipeable, snap-scrolling strip with a counter and arrows. Reduced motion: a static
// asymmetric composition, everything visible.
const subjects = [
  { study: studies[1], purpose: "Identité imprimée", note: "Le poinçon en laiton laisse son relief sur le coton." },
  { study: studies[0], purpose: "Architecture de stand", note: "Un toit de papier plié abrite un espace de rencontre." },
  { study: studies[2], purpose: "Scénographie", note: "Une tenture s’écarte et le lieu s’ouvre aux invités." },
];
const pad = (n: number) => String(n).padStart(2, "0");

export default function Gallery() {
  const root = useRef<HTMLElement>(null);

  useMotion(root, ({ mm, reduce, scope }) => {
    const strip = scope.querySelector<HTMLElement>(".etudes-strip")!;
    const rail = scope.querySelector<HTMLElement>(".etudes-rail")!;
    const cards = Array.from(scope.querySelectorAll<HTMLElement>(".etude"));
    const counter = scope.querySelector<HTMLElement>("[data-etudes-current]");
    const bar = scope.querySelector<HTMLElement>(".etudes-progress-bar");
    const title = scope.querySelector<HTMLElement>(".etudes-title");
    const intro = scope.querySelectorAll<HTMLElement>("[data-etudes-rise]");
    let current = -1;
    const setCurrent = (index: number) => {
      if (index === current) return;
      current = index;
      if (counter) counter.textContent = pad(index + 1);
      cards.forEach((card, i) => card.toggleAttribute("data-current", i === index));
    };
    setCurrent(0);

    // ---- Mobile / tablet strip: counter, progress and arrows follow the native scroll.
    const syncRail = () => {
      const max = rail.scrollWidth - rail.clientWidth;
      const p = max > 0 ? rail.scrollLeft / max : 0;
      if (bar) bar.style.transform = `scaleX(${(1 + p * (cards.length - 1)) / cards.length})`;
      const mid = rail.scrollLeft + rail.clientWidth / 2;
      let best = 0, dist = Infinity;
      cards.forEach((card, i) => {
        const d = Math.abs(card.offsetLeft + card.offsetWidth / 2 - mid);
        if (d < dist) { dist = d; best = i; }
      });
      setCurrent(best);
      scope.querySelector<HTMLButtonElement>("[data-etudes-prev]")!.disabled = rail.scrollLeft < 8;
      scope.querySelector<HTMLButtonElement>("[data-etudes-next]")!.disabled = rail.scrollLeft > max - 8;
    };
    let raf = 0;
    const onRail = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(syncRail); };
    const step = (dir: number) => () => {
      const card = cards[Math.max(0, Math.min(cards.length - 1, current + dir))];
      rail.scrollTo({ left: card.offsetLeft - parseFloat(getComputedStyle(rail).paddingLeft), behavior: reduce ? "auto" : "smooth" });
    };
    const prev = step(-1), next = step(1);
    const prevBtn = scope.querySelector("[data-etudes-prev]")!, nextBtn = scope.querySelector("[data-etudes-next]")!;

    mm.add("(max-width: 1024px)", () => {
      rail.addEventListener("scroll", onRail, { passive: true });
      prevBtn.addEventListener("click", prev); nextBtn.addEventListener("click", next);
      syncRail();
      if (!reduce) {
        revealLines(title);
        revealRise(intro, { stagger: STAGGER.items, delay: .1 });
        cards.forEach((card, i) => {
          const frame = card.querySelector<HTMLElement>(".etude-frame");
          revealImage(frame, { from: "bottom", delay: i * .12, scrollTrigger: { trigger: rail, start: "top 88%", once: true } });
          revealRise(card.querySelectorAll(".etude-caption > *"), { delay: .25 + i * .12, y: 18, scrollTrigger: { trigger: rail, start: "top 88%", once: true } });
        });
      }
      return () => {
        rail.removeEventListener("scroll", onRail);
        prevBtn.removeEventListener("click", prev); nextBtn.removeEventListener("click", next);
        cancelAnimationFrame(raf);
      };
    });

    if (reduce) return;

    // ---- Desktop: paper slides over the film, then a short horizontal pin.
    mm.add(MQ.desktop, () => {
      scope.setAttribute("data-pinned", "");
      const pin = scope.querySelector<HTMLElement>(".etudes-pin")!;
      const distance = () => Math.max(0, strip.scrollWidth - window.innerWidth);

      // Entrance: the sheet's content rises while the paper covers the end of the film.
      gsap.fromTo(strip, { y: () => window.innerHeight * .12 }, {
        y: 0, ease: EASE.scrub, immediateRender: false,
        scrollTrigger: { trigger: scope, start: "top bottom", end: "top top", scrub: true, invalidateOnRefresh: true, refreshPriority: -1 },
      });

      const travel = gsap.to(strip, {
        x: () => -distance(), ease: EASE.scrub,
        scrollTrigger: {
          trigger: pin, start: "top top", end: () => "+=" + Math.min(distance() * 1.05, window.innerHeight * 1.5),
          pin: true, scrub: true, invalidateOnRefresh: true, anticipatePin: 1, refreshPriority: -1,
          onUpdate: self => {
            if (bar) bar.style.transform = `scaleX(${(1 + self.progress * (cards.length - 1)) / cards.length})`;
            setCurrent(Math.min(cards.length - 1, Math.round(self.progress * (cards.length - 1))));
          },
        },
      });

      const enter = { trigger: scope, start: "top 45%", once: true };
      revealLines(title, { scrollTrigger: enter });
      revealRise(intro, { stagger: STAGGER.items, delay: .2, scrollTrigger: enter });

      cards.forEach((card, i) => {
        const frame = card.querySelector<HTMLElement>(".etude-frame")!;
        const media = card.querySelector<HTMLElement>(".etude-media")!;
        const caption = card.querySelectorAll(".etude-caption > *");
        const num = card.querySelector(".etude-num");
        // Prints already on screen when the pin starts reveal with the section.
        const visible = card.getBoundingClientRect().left - (gsap.getProperty(strip, "x") as number) < window.innerWidth * .95;
        // They wait until the sheet has (almost) covered the film, so nothing wipes mid-slide.
        const st = visible ? { trigger: scope, start: "top 12%", once: true }
          : { trigger: card, containerAnimation: travel, start: "left 92%", once: true };
        const d = visible ? i * .14 : 0;
        revealImage(frame, { from: i % 2 ? "left" : "bottom", delay: d, scrollTrigger: st });
        if (num) gsap.fromTo(num, { yPercent: 110 }, { yPercent: 0, duration: DUR.l, ease: EASE.out, delay: d + .2, scrollTrigger: st });
        revealRise(caption, { y: 22, delay: d + .3, scrollTrigger: st });
        // Depth: the picture drifts against the travel inside its frame.
        gsap.fromTo(media, { xPercent: -5 }, {
          xPercent: 5, ease: EASE.scrub,
          scrollTrigger: { trigger: card, containerAnimation: travel, start: "left right", end: "right left", scrub: true },
        });
      });

      // Depth: a giant ghost line of the three names drifts slower than the prints.
      const ghost = scope.querySelector<HTMLElement>(".etudes-ghost");
      if (ghost) gsap.fromTo(ghost, { x: () => window.innerWidth * .6 }, {
        x: () => -(ghost.scrollWidth - window.innerWidth * .6), ease: EASE.scrub,
        scrollTrigger: { trigger: scope, start: "top bottom", end: () => travel.scrollTrigger!.end, scrub: true, invalidateOnRefresh: true, refreshPriority: -2 },
      });

      // Velocity: frames lean slightly with the speed of the travel.
      const frames = cards.map(c => c.querySelector<HTMLElement>(".etude-frame")!);
      const lean = frames.map(f => gsap.quickTo(f, "skewX", { duration: .6, ease: EASE.out }));
      let settle = 0;
      const off = onScroll(({ velocity }) => {
        const s = gsap.utils.clamp(-2, 2, velocity * -0.1);
        lean.forEach(q => q(s));
        clearTimeout(settle);
        settle = window.setTimeout(() => lean.forEach(q => q(0)), 90);
      });

      // Keyboard: focusing a print brings it into the travel.
      const onFocus = (e: FocusEvent) => {
        const i = cards.findIndex(c => c.contains(e.target as Node));
        const st = travel.scrollTrigger;
        if (i < 0 || !st) return;
        scrollToTarget(st.start + (st.end - st.start) * (i / (cards.length - 1)), { offset: 0, duration: .8 });
      };
      rail.addEventListener("focusin", onFocus);

      refreshWhenSettled();
      return () => { off(); clearTimeout(settle); rail.removeEventListener("focusin", onFocus); scope.removeAttribute("data-pinned"); };
    });

    // ---- The calque: the atelier's drawing appears under the pointer (fine pointers).
    mm.add(`${MQ.fine} and ${MQ.motion}`, () => {
      const cleanups = cards.map(card => {
        const frame = card.querySelector<HTMLElement>(".etude-frame")!;
        const state = { x: 50, y: 50, r: 0 };
        const apply = () => {
          frame.style.setProperty("--lx", state.x + "%");
          frame.style.setProperty("--ly", state.y + "%");
          frame.style.setProperty("--lr", state.r + "px");
        };
        const toX = gsap.quickTo(state, "x", { duration: .5, ease: EASE.out, onUpdate: apply });
        const toY = gsap.quickTo(state, "y", { duration: .5, ease: EASE.out, onUpdate: apply });
        const move = (e: PointerEvent) => {
          const r = frame.getBoundingClientRect();
          toX(((e.clientX - r.left) / r.width) * 100);
          toY(((e.clientY - r.top) / r.height) * 100);
        };
        const enterFn = (e: PointerEvent) => {
          const r = frame.getBoundingClientRect();
          state.x = ((e.clientX - r.left) / r.width) * 100; state.y = ((e.clientY - r.top) / r.height) * 100;
          gsap.to(state, { r: Math.min(r.width, r.height) * .36, duration: DUR.l, ease: EASE.out, onUpdate: apply, overwrite: "auto" });
        };
        const leave = () => gsap.to(state, { r: 0, duration: DUR.s, ease: EASE.in, onUpdate: apply, overwrite: "auto" });
        frame.addEventListener("pointerenter", enterFn);
        frame.addEventListener("pointermove", move);
        frame.addEventListener("pointerleave", leave);
        return () => {
          frame.removeEventListener("pointerenter", enterFn);
          frame.removeEventListener("pointermove", move);
          frame.removeEventListener("pointerleave", leave);
        };
      });
      return () => cleanups.forEach(c => c());
    });

  }, []);

  return <section ref={root} className="etudes" aria-labelledby="etudes-title" id="etudes" data-header="light">
    <div className="etudes-pin">
      <p className="etudes-ghost" aria-hidden="true"><span>L’empreinte</span><i>·</i><span>Le portique</span><i>·</i><span>L’entracte</span></p>
      <div className="etudes-strip">
        <header className="etudes-intro">
          <p className="t-label etudes-label" data-etudes-rise="">
            <span>Études de création</span><span className="etudes-count" aria-hidden="true">( 03 )</span>
          </p>
          <h2 className="etudes-title" id="etudes-title">Du signe <i>à l’espace.</i></h2>
          <p className="etudes-lead" data-etudes-rise="">Une empreinte, une architecture, une mise en scène. Trois façons de donner forme à une marque.</p>
          <p className="etudes-hint etudes-hint--fine" data-etudes-rise="">
            <span className="etudes-hint-dot" aria-hidden="true"/>Survolez un tirage : le dessin d’atelier apparaît sous le rendu.
          </p>
        </header>
        <div className="etudes-rail" data-scroll-native="" role="list" aria-label="Trois études de création">
          {subjects.map(({ study, purpose, note }, i) => {
            const id = "etude-" + study.slug;
            return <article className="etude" role="listitem" key={study.slug} data-index={i}>
              <a className="etude-link" href={studyPath(study.slug)} aria-labelledby={id + "-title"} aria-describedby={id + "-note"}
                data-cursor="Voir">
                <div className="etude-frame">
                  <div className="etude-media">
                    <img className="etude-render" data-folio-print="" src={image(study.image)} alt={study.alt}
                      width="1200" height="900" loading={i === 0 ? "eager" : "lazy"} decoding="async"/>
                    <img className="etude-calque" src={path("/images/releves/" + study.image + ".webp")} alt=""
                      aria-hidden="true" width="1100" height="825" loading="lazy" decoding="async"/>
                  </div>
                  <span className="etude-tag" aria-hidden="true">Calque · dessin d’atelier</span>
                </div>
                <div className="etude-caption">
                  <span className="etude-num-mask" aria-hidden="true"><span className="etude-num">{pad(i + 1)}</span></span>
                  <p className="t-label etude-purpose">{purpose}</p>
                  <h3 className="etude-name" id={id + "-title"}>{study.name}</h3>
                  <p className="etude-note" id={id + "-note"}>{note}</p>
                  <span className="etude-open"><span>Ouvrir l’étude</span>
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>
                  </span>
                </div>
              </a>
            </article>;
          })}
        </div>
      </div>
      <div className="etudes-meter">
        <p className="etudes-counter" aria-hidden="true">
          <span className="etudes-counter-now" data-etudes-current="">01</span><span className="etudes-counter-sep">/</span><span>03</span>
        </p>
        <span className="etudes-progress" aria-hidden="true"><span className="etudes-progress-bar"/></span>
        <span className="etudes-hint etudes-hint--touch" aria-hidden="true">Glissez pour feuilleter</span>
        <div className="etudes-arrows">
          <button type="button" data-etudes-prev="" aria-label="Étude précédente">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M20 12H5M11 6l-6 6 6 6"/></svg>
          </button>
          <button type="button" data-etudes-next="" aria-label="Étude suivante">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>
          </button>
        </div>
      </div>
    </div>
  </section>;
}
