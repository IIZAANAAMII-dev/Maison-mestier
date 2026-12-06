/*
 * The small motion kit of the pages beside the ateliers (owner: pages intérieures). Each page's ambiance
 * (marque.ts, methode.ts, industrie.ts, luxe.ts) is a setup run once on its <main>, in a gsap.context, and undone on
 * leave. Nothing here moves the scroll: everything reads the native scroll position, measured on refresh only
 * (never a layout read per frame), and every page keeps one rAF at most.
 */
import { ScrollTrigger } from "../../../lib/motion";

export type Env = {
  /** prefers-reduced-motion: reduce → every part at its composed, still state. */
  reduce: boolean;
  /** Phones (≤ 767 px): no sticky stage, the objects sit in the reading flow. */
  mobile: boolean;
  /** A fine pointer that hovers (the pointer-led light, the hover states). */
  fine: boolean;
};
export type Setup = (root: HTMLElement, env: Env) => void | (() => void);

const covered = () => {
  const h = document.documentElement;
  const c = h.getAttribute("data-curtain");
  return c === "cover" || c === "boot";
};

/** Runs `fn` once the route cover has lifted (mm:curtain-lift), or at the next frame when nothing covers the page. */
export function apresLeRideau(fn: () => void) {
  let done = false, raf = 0;
  const go = () => { if (done) return; done = true; window.clearTimeout(safety); fn(); };
  const safety = window.setTimeout(go, covered() ? 2600 : 0);
  if (covered()) window.addEventListener("mm:curtain-lift", go, { once: true });
  else raf = requestAnimationFrame(go);
  return () => { done = true; window.clearTimeout(safety); cancelAnimationFrame(raf); window.removeEventListener("mm:curtain-lift", go); };
}

/**
 * Once-reveals: `arm(el)` hides what is still below the first view, `play(el)` shows it when it enters the lower
 * 88 % of the screen. What is already in view stays as it is (never hidden after the first paint).
 */
export function aLEntree(els: Element[], arm: (el: HTMLElement) => void, play: (el: HTMLElement) => void, marge = "0px 0px -12% 0px") {
  const vh = window.innerHeight;
  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { io.unobserve(e.target); play(e.target as HTMLElement); }
  }, { rootMargin: marge });
  for (const el of els as HTMLElement[]) {
    if (el.getBoundingClientRect().top < vh * 0.96) continue;
    arm(el);
    io.observe(el);
  }
  return () => io.disconnect();
}

/**
 * The reading line: `onChange(i)` with the index of the last element whose top has passed `ligne` × the screen
 * height (-1 before the first). Tops are measured on ScrollTrigger refresh (fonts, pictures, resize), never per frame.
 */
export function ligneDeLecture(els: HTMLElement[], onChange: (i: number) => void, ligne = 0.55) {
  let tops: number[] = [];
  let actif = -2;
  const mesure = () => { tops = els.map(el => el.getBoundingClientRect().top + window.scrollY); };
  const lis = () => {
    const y = window.scrollY + window.innerHeight * ligne;
    let i = -1;
    for (let k = 0; k < tops.length; k++) if (tops[k] <= y) i = k;
    if (i !== actif) { actif = i; onChange(i); }
  };
  const refresh = () => { mesure(); lis(); };
  mesure();
  lis();
  const st = ScrollTrigger.create({ trigger: els[0], start: "top bottom", endTrigger: els[els.length - 1], end: "bottom top", onUpdate: lis });
  ScrollTrigger.addEventListener("refresh", refresh);
  return () => { st.kill(); ScrollTrigger.removeEventListener("refresh", refresh); };
}

/** One rAF loop that sleeps when nothing moves: `tick(dt)` returns true while it still has work to do. */
export function boucle(tick: (dt: number) => boolean) {
  let raf = 0, last = 0;
  const frame = (t: number) => {
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
    last = t;
    if (tick(dt)) raf = requestAnimationFrame(frame);
    else { raf = 0; last = 0; }
  };
  return {
    reveille() { if (!raf) raf = requestAnimationFrame(frame); },
    stop() { cancelAnimationFrame(raf); raf = 0; last = 0; },
  };
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
