"use client";

import { useRef } from "react";
import { Media } from "../../../components/graphics";
import { ScrollTrigger, useMotion } from "../../../lib/motion";
import { etudeImage, notes, studyStories, type EtudeSlug } from "./data";

const smooth = (from: number, to: number, p: number) => {
  const x = Math.max(0, Math.min(1, (p - from) / (to - from)));
  return x * x * (3 - 2 * x);
};

/* « La mise au net » (Opus, 4 Dec): the study's drawing is the same as before, cut into the three readings in the
   order the study resolves it. A part not yet read stays a construction line (dashed, faint); the reading inks it.
   Le portique: the fold that becomes a roof, then the posts at a visitor's height, then the floor one walks.
   L'entracte: the lit arch, then the curved wall of the halt, then the floor and the rail of the place.
   L'empreinte: the sign in relief, then the press's register marks, then the plate that carries both. */
const variants = {
  "le-portique": { way: 1, angle: -14, pitch: 8, orientation: "cut", traits: ["M23 32L60 15l37 17M60 15v64", "M5 83H23V32M97 32v51H114", "M20 92H103"] },
  lentracte: { way: -1, angle: 19, pitch: 4, orientation: "curtain", traits: ["M25 62a35 35 0 0 1 70 0", "M17 84V63a43 43 0 0 1 86 0v21", "M7 84h106M38 52h44"] },
  lempreinte: { way: 1, angle: 5, pitch: 15, orientation: "press", traits: ["M42 25v45h36V25z", "M60 4v16m0 53v19M15 47h22m42 0h24", "M28 15h64v64H28z"] },
} as const;

export default function EtudeRecit({ slug, gesture, usage, overview }: {
  slug: EtudeSlug; gesture: string; usage: string; overview: string;
}) {
  const root = useRef<HTMLElement>(null);
  const design = studyStories[slug];
  const direction = variants[slug];
  const entries = [
    { suffix: "-geste", text: gesture, caption: notes[slug].gesture, width: 1000, height: 1250 },
    { suffix: "-usage", text: usage, caption: notes[slug].use, width: 1200, height: 900 },
    { suffix: "", text: design.close, caption: overview, width: 2560, height: 1920 },
  ];

  useMotion(root, ({ scope, mm }) => {
    mm.add("(prefers-reduced-motion: no-preference) and (min-height: 540px)", () => {
      const holder = scope.querySelector<HTMLElement>(".etude-recit__images");
      const strip = scope.querySelector<HTMLElement>(".etude-recit__body");
      const caption = Array.from(scope.querySelectorAll<HTMLElement>(".etude-recit__info"));
      const copy = Array.from(scope.querySelectorAll<HTMLElement>(".etude-recit__beat"));
      const frames = Array.from(scope.querySelectorAll<HTMLElement>(".etude-recit__photo"));
      if (!holder || !strip || frames.length !== 3 || copy.length !== 3) return;
      const imgs = frames.map(el => el.querySelector<HTMLImageElement>("img"));
      let base = 0, index = -1, raf = 0, lastPart = -1;
      let geometry: number[] = [];
      const measure = () => {
        base = strip.getBoundingClientRect().top + scrollY;
        const eyeline = innerWidth < 768 ? .72 : .49;
        lastPart = -1;
        geometry = copy.map(el => el.getBoundingClientRect().top + scrollY + el.offsetHeight * .5 - innerHeight * eyeline - base);
      };
      const mark = (i: number) => {
        if (i === index) return;
        index = i;
        scope.dataset.beat = String(i + 1);
        caption.forEach((node, at) => node.toggleAttribute("data-active", at === i));
      };
      const draw = () => {
        if (!scope.dataset.recit || geometry.length !== 3) return;
        const y = scrollY - base;
        let part = 0;
        for (let i = 0; i < 2; i++) {
          const pivot = (geometry[i] + geometry[i + 1]) / 2;
          const radius = Math.max(56, Math.min(innerHeight * .22, (geometry[i + 1] - geometry[i]) * .36));
          part += smooth(pivot - radius, pivot + radius, y);
        }
        // Under a slow/cold photo request, retain the previous decoded shot.
        let ready = Math.floor(part + .00001);
        while (ready > 0 && !imgs[ready]?.naturalWidth) ready--;
        part = imgs[Math.min(2, ready + 1)]?.naturalWidth ? Math.min(part, ready + 1) : Math.min(part, ready);
        mark(Math.round(part));
        if (Math.abs(part - lastPart) < .0005) return;
        lastPart = part;
        const compact = innerWidth < 768;
        frames.forEach((frame, i) => {
          const d = i - part, from = Math.max(0, d), past = Math.max(0, -d);
          const wing = Math.min(1, Math.abs(d));
          const show = Math.abs(d) < 1.01 && (i === 0 || !!imgs[i]?.naturalWidth);
          frame.style.visibility = show ? "visible" : "hidden";
          frame.style.zIndex = i === 0 ? "1" : String(i + 1);
          // Keep the earlier plate behind the incoming mask for the whole interval.
          frame.style.opacity = show ? "1" : "0";
          const orient = direction.orientation;
          // (an incoming shot is fully closed until its turn: « press » used to stop at 48 % × 43 %, which left a
          // 4 % × 14 % window of the next photograph in the middle of the first one — client review, 5 Dec)
          const value = (from * 100).toFixed(2) + "%";
          frame.style.clipPath = orient === "curtain" ? `inset(0 0 0 ${value})`
            : orient === "press" ? `inset(${(from * 50).toFixed(2)}% ${(from * 50).toFixed(2)}%)`
            : `inset(0 0 ${value} 0)`;
          frame.style.transform = `translate3d(${(direction.way * (from * 5 - past * 2)).toFixed(3)}%, ${((from * 5 - past * 3) * (compact ? .62 : 1)).toFixed(3)}%, ${(-wing * 52).toFixed(2)}px) rotateY(${(direction.angle * d * (compact ? .51 : 1)).toFixed(2)}deg) rotateX(${(direction.pitch * d).toFixed(2)}deg) scale(${(1 - wing * .025).toFixed(4)})`;
          frame.style.setProperty("--recit-crop", `${(d * 4).toFixed(3)}%`);
        });
      };
      const prepare = () => {
        if (scope.dataset.recit || !imgs[0]?.naturalWidth) return;
        scope.dataset.recit = "on";
        measure(); draw();
      };
      if (imgs[0]) imgs[0].loading = "eager";
      prepare();
      const tracked = ScrollTrigger.create({
        trigger: strip, start: "top bottom", end: "bottom top", invalidateOnRefresh: true,
        onRefresh: () => { measure(); draw(); },
      });
      const schedule = () => {
        if (raf) return;
        raf = requestAnimationFrame(() => { raf = 0; draw(); });
      };
      window.addEventListener("scroll", schedule, { passive: true });
      window.addEventListener("resize", schedule, { passive: true });
      const refresh = () => { prepare(); if (scope.dataset.recit) { measure(); draw(); } };
      const size = new ResizeObserver(refresh);
      size.observe(strip); imgs.forEach(img => img?.addEventListener("load", refresh));
      return () => {
        tracked.kill(); size.disconnect(); cancelAnimationFrame(raf);
        window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule);
        imgs.forEach(img => img?.removeEventListener("load", refresh));
        delete scope.dataset.recit; delete scope.dataset.beat;
        frames.forEach(el => { for (const prop of ["visibility", "z-index", "opacity", "clip-path", "transform", "--recit-crop"]) el.style.removeProperty(prop); });
        caption.forEach(el => el.removeAttribute("data-active"));
      };
    });
  }, [slug]);
  return <section className="etude-recit" data-etude-recit={direction.orientation} ref={root} aria-labelledby="etude-recit-title">
    <header className="etude-recit__head">
      <p className="t-caption">{design.folio}</p>
      <h2 className="t-title" id="etude-recit-title">{design.title}</h2>
      <span className="etude-recit__rule" aria-hidden="true"/>
    </header>
    <div className="etude-recit__body">
      <div className="etude-recit__stage" aria-hidden="true">
        <div className="etude-recit__images">
          {entries.map(({ suffix, width, height }, i) => <picture className="etude-recit__photo" key={i}>
            <source type="image/avif" srcSet={etudeImage(slug, suffix, "avif")} />
            <img src={etudeImage(slug, suffix)} width={width} height={height} alt="" decoding="async" loading="lazy" fetchPriority="low" />
          </picture>)}
          <svg className="etude-recit__dessin" viewBox="0 0 120 100" focusable="false">
            {direction.traits.map((d, i) => <path key={i} vectorEffect="non-scaling-stroke" data-trait={i + 1} d={d}/>)}
          </svg>
        </div>
        <div className="etude-recit__cartel">
          {design.cue.map((line, i) => <p className="etude-recit__info t-caption" key={line}>
            <span>0{i + 1} / 03</span> {line}
          </p>)}
        </div>
      </div>
      <ol className="etude-recit__beats">
        {entries.map(({ text, caption, suffix, width, height }, i) => <li className="etude-recit__beat" id={["etude-geste", "etude-usage", "etude-ensemble"][i]} key={i}>
          <div className="etude-recit__reading">
            <p className="t-caption etude-recit__step">0{i + 1} / 03</p>
            <h3 className="t-title">{design.labels[i]}</h3>
            <p className="t-body">{text}</p>
            <p className="t-caption etude-recit__caption">{caption}</p>
          </div>
          <figure className="etude-recit__static">
            <Media src={etudeImage(slug, suffix)} avif width={width} height={height} alt=""
              sizes="(max-width: 767px) 90vw, 42vw" />
          </figure>
        </li>)}
      </ol>
    </div>
  </section>;
}
