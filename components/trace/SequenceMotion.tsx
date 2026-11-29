"use client";

import { useEffect } from "react";
import { gsap, ScrollTrigger, scrollToTarget } from "../../lib/motion";
import type { Stage } from "./hero/stage";

type FragmentScene = HTMLElement & { fragmentLanding?: { hash: string; controller: AbortController } };
type Conditions = { live: boolean; mobile: boolean; portrait: boolean; fine: boolean };

const QUERIES = {
  live: "(prefers-reduced-motion: no-preference) and (min-height: 501px)",
  mobile: "(max-width: 760px)",
  portrait: "(max-width: 760px) and (orientation: portrait)",
  fine: "(hover: hover) and (pointer: fine)",
};

/** Can this device afford the real-time stage? Otherwise the poster carries the scene. */
function canRender3D(mobile: boolean) {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  if (nav.connection?.saveData) return false;
  if (mobile && (nav.hardwareConcurrency ?? 8) <= 4 && (nav.deviceMemory ?? 8) <= 4) return false;
  try {
    const probe = document.createElement("canvas");
    return Boolean(probe.getContext("webgl2"));
  } catch { return false; }
}

/** Wait until the browser is idle after load, so three.js never competes with first paint. */
function afterFirstPaint(signal: AbortSignal) {
  return new Promise<void>(resolve => {
    const go = () => {
      const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
      if (idle) idle(() => resolve(), { timeout: 900 }); else setTimeout(resolve, 120);
    };
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true, signal });
  });
}

export default function SequenceMotion() {
  useEffect(() => {
    const root = document.getElementById("seuil") as FragmentScene | null;
    if (!root?.classList.contains("sequence")) return;
    const mm = gsap.matchMedia();

    mm.add(QUERIES, context => {
      const { live, mobile, portrait, fine } = context.conditions as Conditions;
      if (!live) {
        delete root.dataset.live;
        delete root.dataset.motion;
        return;
      }
      root.dataset.live = "";
      root.dataset.motion = "";

      const $ = <E extends Element = HTMLElement>(s: string) => root.querySelector<E>(s)!;
      const $$ = (s: string) => Array.from(root.querySelectorAll<HTMLElement>(s));
      const media = $(".seq-media"), poster = $("img[data-intro-poster]"), glHost = $(".seq-gl");
      const heroLines = $$(".seq-hero .seq-line-in");
      const heroSoft = $$(".seq-kicker, .seq-hero-foot, .seq-cue");
      const chapters = [".seq-ch1", ".seq-ch2"].map(s => {
        const el = $(s);
        return {
          el,
          lines: Array.from(el.querySelectorAll<HTMLElement>(".seq-line-in")),
          num: el.querySelector<HTMLElement>(".seq-num")!,
          byline: el.querySelector<HTMLElement>(".seq-byline")!,
          copy: el.querySelector<HTMLElement>(".seq-copy")!,
          links: Array.from(el.querySelectorAll<HTMLElement>("a")),
        };
      });
      const progressBox = $(".seq-progress"), progressBar = $(".seq-progress-bar span");
      const coda = root.querySelector<HTMLElement>(".seq-coda");

      let stage: Stage | null = null;
      const loading = new AbortController();

      // One timeline, one second long: its time is the progress of the pinned travel.
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: root, start: "top top", end: "bottom bottom", scrub: mobile ? .35 : .6 },
        onUpdate: () => stage?.setProgress(tl.progress()),
      });
      tl.set({}, {}, 1);

      // Hero leaves upward through its masks; once out, the lines are hidden so no italic
      // descender can linger under the mask edge.
      tl.to(heroLines, { yPercent: -125, rotate: -3, duration: .11, stagger: .025, ease: "mm-in" }, .015);
      tl.to(heroLines, { autoAlpha: 0, duration: .005 }, .15);
      tl.to(heroSoft, { autoAlpha: 0, y: -28, duration: .07, stagger: .012, ease: "mm-in" }, 0);

      // Opacity only (never visibility): the chapters stay in the reading order for assistive tech.
      const enter = (c: typeof chapters[number], at: number) => {
        tl.set(c.el, { opacity: 1 }, at - .001);
        tl.set(c.links, { pointerEvents: "auto" }, at + .06);
        tl.fromTo(c.num, { opacity: 0, yPercent: 60 }, { opacity: 1, yPercent: 0, duration: .08, ease: "mm-out" }, at);
        tl.fromTo(c.byline, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: .06, ease: "mm-out" }, at + .01);
        tl.fromTo(c.lines, { yPercent: 125, rotate: 4, autoAlpha: 1 }, { yPercent: 0, rotate: 0, duration: .1, stagger: .03, ease: "mm-out" }, at + .015);
        tl.fromTo(c.copy, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: .08, ease: "mm-out" }, at + .05);
      };
      const leave = (c: typeof chapters[number], at: number) => {
        tl.set(c.links, { pointerEvents: "none" }, at);
        tl.to(c.lines, { yPercent: -125, rotate: -3, duration: .08, stagger: .02, ease: "mm-in" }, at);
        tl.to(c.lines, { autoAlpha: 0, duration: .005 }, at + .11);
        tl.to([c.num, c.byline, c.copy], { opacity: 0, y: -22, duration: .06, stagger: .01, ease: "mm-in" }, at);
        tl.set(c.el, { opacity: 0 }, at + .1);
      };
      gsap.set(chapters.map(c => c.el), { opacity: 0 });
      gsap.set(chapters.flatMap(c => c.links), { pointerEvents: "none" });
      enter(chapters[0], .17); leave(chapters[0], .43);
      enter(chapters[1], .55); leave(chapters[1], .74);
      tl.fromTo(progressBox, { autoAlpha: 0 }, { autoAlpha: 1, duration: .04 }, .14);
      tl.fromTo(progressBar, { scaleY: 0 }, { scaleY: 1, duration: .7 }, .14);
      tl.to(progressBox, { autoAlpha: 0, duration: .04 }, .84);
      // Coda: the plaque is the Maison's signature; its name is set under it as the camera arrives.
      if (coda) {
        const codaLines = coda.querySelectorAll(".seq-coda-in");
        tl.fromTo(coda, { autoAlpha: 0 }, { autoAlpha: 1, duration: .01 }, .91);
        tl.fromTo(codaLines, { yPercent: 110 }, { yPercent: 0, duration: .07, stagger: .015, ease: "mm-out" }, .91);
        tl.fromTo(coda.querySelector(".seq-coda-rule"), { scaleX: 0 }, { scaleX: 1, duration: .08, ease: "mm-out" }, .92);
      }

      // Release: the stage lags behind as the paper of the next section slides over it.
      const release = { trigger: root, start: "bottom bottom", end: "bottom top", scrub: true };
      gsap.to(media, { yPercent: 32, ease: "none", scrollTrigger: release });
      // The coda travels with the picture it signs.
      if (coda) gsap.to(coda, { y: () => media.offsetHeight * .32, ease: "none", scrollTrigger: { ...release, invalidateOnRefresh: true } });

      // A keyboard user reaching a chapter link is carried to that chapter.
      const onFocus = (event: FocusEvent) => {
        const chapter = (event.target as HTMLElement).closest(".seq-ch1, .seq-ch2");
        if (!chapter) return;
        const anchor = chapter.classList.contains("seq-ch1") ? "#maison" : "#montage";
        scrollToTarget(anchor, { immediate: true });
      };
      root.addEventListener("focusin", onFocus);

      // Poster-only travel (no WebGL, save-data, modest phones): a slow push-in.
      const posterTravel = () => tl.fromTo(poster, { scale: 1, yPercent: 0 }, { scale: 1.32, yPercent: -3, duration: 1 }, 0);

      // Pointer parallax (desktop).
      const onPointer = (event: PointerEvent) => {
        if (event.pointerType !== "mouse") return;
        stage?.setPointer(event.clientX / innerWidth * 2 - 1, event.clientY / innerHeight * 2 - 1);
      };
      if (fine) window.addEventListener("pointermove", onPointer, { passive: true });

      const visibility = ScrollTrigger.create({
        trigger: root, start: "top bottom", end: "bottom top",
        onToggle: self => stage?.setActive(self.isActive && !document.hidden),
      });
      const onHidden = () => stage?.setActive(!document.hidden && visibility.isActive);
      document.addEventListener("visibilitychange", onHidden);

      if (canRender3D(mobile)) {
        void afterFirstPaint(loading.signal)
          .then(() => import("./hero/stage"))
          .then(({ mountStage }) => mountStage(glHost, {
            portrait, light: mobile, signal: loading.signal,
            onLost: () => { delete root.dataset.gl; stage?.dispose(); stage = null; posterTravel(); },
          }))
          .then(async created => {
            if (loading.signal.aborted) { created.dispose(); return; }
            stage = created;
            stage.setProgress(tl.progress());
            stage.setActive(visibility.isActive);
            await stage.firstFrame;
            if (!loading.signal.aborted) root.dataset.gl = "";
          })
          .catch(() => { if (!loading.signal.aborted) posterTravel(); });
      } else {
        posterTravel();
      }

      // A fresh fragment landing (#maison, #montage…) is re-aligned once the pin exists.
      const landing = root.fragmentLanding;
      if (landing && !landing.controller.signal.aborted && location.hash === landing.hash) {
        ScrollTrigger.refresh();
        document.getElementById(landing.hash.slice(1))?.scrollIntoView({ block: "start", behavior: "instant" });
        landing.controller.abort();
      }

      return () => {
        loading.abort();
        stage?.dispose();
        stage = null;
        root.removeEventListener("focusin", onFocus);
        window.removeEventListener("pointermove", onPointer);
        document.removeEventListener("visibilitychange", onHidden);
        delete root.dataset.gl;
        delete root.dataset.motion;
      };
    });

    return () => mm.revert();
  }, []);
  return null;
}
