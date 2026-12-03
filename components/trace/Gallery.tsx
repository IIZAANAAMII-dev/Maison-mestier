"use client";

import { useRef } from "react";
import { path, studies } from "../../lib/maison";
import { plates, studyPath } from "../../lib/pavillon";
import { EASE, ScrollTrigger, emit, flight, gsap, lerpRect, stageLight, useMotion } from "../../lib/motion";
import { printFlight, type PrintFlight } from "./passages/empreinte";
import "./gallery.css";

const negatives = [
  { slug: "le-portique", file: "portique", width: 2560, height: 1920 },
  { slug: "lentracte", file: "entracte-carte", width: 1200, height: 1500 },
  { slug: "lempreinte", file: "empreinte-carte", width: 1600, height: 1200 },
].map(plate => ({
  ...plate,
  study: studies.find(study => study.slug === plate.slug)!,
  category: plates.find(study => study.slug === plate.slug)!.category,
}));

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const image = (name: string, format: string) => path(`/images/v4/${name}.${format}`);

function Photograph({ file, width, height, alt }: { file: string; width: number; height: number; alt: string }) {
  return <picture>
    {file === "portique" && <source media="(max-width: 767px)" type="image/avif" srcSet={image("portique-p", "avif")} />}
    {file === "portique" && <source media="(max-width: 767px)" srcSet={image("portique-p", "webp")} />}
    <source type="image/avif" srcSet={image(file, "avif")} />
    <img loading="lazy" decoding="async" src={image(file, "webp")} width={width} height={height} alt={alt}/>
  </picture>;
}

export default function Gallery() {
  const root = useRef<HTMLElement>(null);
  useMotion(root, ({ scope, mm }) => {
    const stage = scope.querySelector<HTMLElement>(".etudes-stage")!;
    const runway = scope.querySelector<HTMLElement>(".etudes-travel")!;
    const boundary = scope.querySelector<HTMLElement>(".etudes-boundary")!;
    const rows = Array.from(scope.querySelectorAll<HTMLElement>(".etudes-work"));
    const frames = rows.map(row => row.querySelector<HTMLElement>(".etudes-positive")!);
    const motion = "(prefers-reduced-motion: no-preference) and (min-height: 450px)";

    mm.add(motion, () => {
      scope.setAttribute("data-lens", "");
      const phone = window.matchMedia("(max-width: 767px)");
      let overlap = 0;
      let refreshFrame = 0;
      let index = -1;
      let last = -1;

      // Only the photograph moves inside the fixed gate. The contact strip and the
      // enlarged print use exactly the same gate crossing, including after a jump.
      const expose = (p: number) => {
        if (p === last) return;
        last = p;
        const stop = p * (rows.length - 1);
        const i = Math.min(rows.length - 2, Math.floor(stop));
        const u = clamp((stop - i - .12) / .76);
        const advance = i + u * u * (3 - 2 * u);
        const selected = Math.round(advance);
        rows.forEach((row, j) => {
          const delta = j - advance;
          const left = clamp(delta) * 100;
          const right = clamp(-delta) * 100;
          row.style.setProperty("--gate-left", left.toFixed(2) + "%");
          row.style.setProperty("--gate-right", right.toFixed(2) + "%");
          row.style.setProperty("--travel", delta.toFixed(4));
          // The gate travels by its full width, the material inside by only a fraction.
          // Returning to a plate's centre restores its source crop exactly for the flight.
          row.style.setProperty("--magnification", (1 + .19 * Math.min(1, Math.abs(delta))).toFixed(4));
          row.toggleAttribute("data-in-gate", Math.abs(delta) < 1);
          if (selected !== index) row.toggleAttribute("data-current", j === selected);
        });
        index = selected;
      };

      const measure = () => {
        // Large type and short viewports can make the index taller than the window.
        // Let the stage travel naturally until its last link can be reached.
        const top = Math.min(0, document.documentElement.clientHeight - stage.offsetHeight);
        stage.style.top = top + "px";
        return overlap - top;
      };
      const focus = ScrollTrigger.create({
        trigger: scope, start: () => `top+=${measure()} top`,
        end: () => "+=" + runway.offsetHeight,
        onUpdate: s => expose(s.progress), onRefresh: s => expose(s.progress),
      });
      expose(focus.progress);

      // The preceding lacquer scene can unveil the first photograph in place on
      // desktop. The shared anchor helper already accounts for this overlap.
      const onNight = (e: Event) => {
        const d = (e as CustomEvent<{ pilote?: boolean; recouvre?: string | number }>).detail;
        if (!d || (d.pilote === undefined && d.recouvre === undefined)) return;
        const useOverlap = d.pilote !== false && !phone.matches;
        const length = useOverlap ? (typeof d.recouvre === "number" ? d.recouvre + "px" : d.recouvre ?? "0px") : "0px";
        const mode = useOverlap ? "pilote" : "auto";
        if (scope.dataset.nuit === mode && scope.style.getPropertyValue("--nuit-recouvre") === length) return;
        scope.style.setProperty("--nuit-recouvre", length);
        scope.dataset.nuit = mode;
        overlap = useOverlap ? Math.max(0, -parseFloat(getComputedStyle(scope).marginTop) || 0) : 0;
        emit("mm:etudes", { mode });
        cancelAnimationFrame(refreshFrame);
        refreshFrame = requestAnimationFrame(() => ScrollTrigger.refresh());
      };
      window.addEventListener("mm:nuit", onNight);

      // Warm the three real photos only as the contact sheet approaches the viewport.
      const prepare = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        prepare.disconnect();
        frames.forEach(frame => {
          const photo = frame.querySelector("img")!;
          photo.loading = "eager";
          void photo.decode().catch(() => {});
        });
      }, { rootMargin: "100% 0px" });
      prepare.observe(scope);

      const releaseLight = stageLight(boundary, "var(--night)", "var(--porcelain)", { tone: ["light", "dark"] });
      const source = frames[frames.length - 1];
      const sourceImage = source.querySelector("img")!;
      const glide = gsap.parseEase(EASE.glide);
      let flyer: PrintFlight | null = null;
      let dock: HTMLElement | null = null;
      let flying = false;
      const notify = (phase: string) => emit("mm:dock", { target: "ecran-produit", phase });
      const release = () => { flyer?.kill(); flyer = null; dock = null; flying = false; };
      const handoff = (p: number) => {
        if (p === 0) {
          if (flyer) { release(); notify("land"); }
          return;
        }
        // Site vitrine and Application have no product image. Never fly toward a
        // removed/hidden dock or change the visitor's prototype on the way back.
        const target = Array.from(document.querySelectorAll<HTMLElement>('[data-dock-target="ecran-produit"]'))
          .find(el => el.getClientRects().length && el.offsetWidth && el.offsetHeight) ?? null;
        if (target !== dock) { release(); notify("land"); }
        if (!target || !sourceImage.naturalWidth) return;
        if (!flyer) {
          dock = target;
          const to = () => target.getBoundingClientRect();
          const feedback = { onLand: () => notify("land"), onLeave: () => notify("leave") };
          const radii: [number, number] = [2, parseFloat(getComputedStyle(target).borderRadius) || 0];
          flyer = printFlight(source, to, { ease: glide, radius: radii, phone: phone.matches, ...feedback })
            ?? flight(source, to, { radius: radii, ...feedback });
        }
        if (p < 1) {
          if (!flying) notify("start");
          const r = lerpRect(source.getBoundingClientRect(), target.getBoundingClientRect(), glide(p));
          emit("mm:dock", { target: "ecran-produit", phase: "fly", p, top: r.top, bottom: r.bottom, left: r.left, right: r.right });
        }
        flying = p < 1;
        flyer.set(p);
      };
      const passage = ScrollTrigger.create({
        trigger: boundary,
        start: () => `top ${Math.round(Math.min(innerHeight * .86, stage.offsetHeight - 8))}px`,
        end: "top top", onUpdate: s => handoff(s.progress), onRefresh: s => handoff(s.progress),
      });
      const onSource = () => handoff(passage.progress);
      sourceImage.addEventListener("load", onSource);
      return () => {
        cancelAnimationFrame(refreshFrame);
        prepare.disconnect();
        window.removeEventListener("mm:nuit", onNight);
        sourceImage.removeEventListener("load", onSource);
        focus.kill(); passage.kill(); release(); notify("land"); releaseLight();
        stage.style.removeProperty("top");
        scope.removeAttribute("data-lens");
        scope.style.removeProperty("--nuit-recouvre");
        scope.dataset.nuit = "auto";
        for (const row of rows) {
          for (const key of ["--gate-left", "--gate-right", "--travel", "--magnification"]) row.style.removeProperty(key);
          row.removeAttribute("data-current"); row.removeAttribute("data-in-gate");
        }
      };
    });
  }, []);

  return <section ref={root} id="etudes" className="etudes sheet-rise" data-section="etudes"
    data-hour="nuit" data-chrome-ground="" data-ground="nuit" data-nuit="auto" aria-labelledby="etudes-title">
    <div className="etudes-stage">
      <header className="etudes-head">
        <h2 className="t-statement" id="etudes-title">Études de création.</h2>
        <p>Trois recherches du Laboratoire sur le volume, la scène et l’imprimé, avant toute fabrication.</p>
      </header>
      <ol className="etudes-roll" role="list">
        {negatives.map(({ slug, file, width, height, category, study }, i) =>
          <li key={slug} className="etudes-work" role="listitem">
            <span className="etudes-strip" aria-hidden="true"><span>
              <Photograph file={file} width={width} height={height} alt="" />
            </span></span>
            <a className="etudes-photo" href={studyPath(slug)} tabIndex={-1} aria-label={"Voir l’étude " + study.name}>
              <span className="etudes-gate">
                <span className="etudes-positive" data-shared={"tirage-" + slug}>
                  <Photograph file={file} width={width} height={height} alt={study.alt} />
                </span>
              </span>
            </a>
            <a className="etudes-label" href={studyPath(slug)} aria-label={`Voir l’étude ${study.name} — ${category}`}>
              <span className="etudes-count" aria-hidden="true">0{i + 1}</span>
              <span><small>{category}</small><strong data-shared-title={"tirage-" + slug}>{study.name}</strong></span>
              <span className="etudes-arrow" aria-hidden="true">↗</span>
            </a>
          </li>
        )}
      </ol>
    </div>
    <div className="etudes-travel" aria-hidden="true" />
    <div className="etudes-boundary" data-boundary="etudes-numerique" aria-hidden="true" />
  </section>;
}
