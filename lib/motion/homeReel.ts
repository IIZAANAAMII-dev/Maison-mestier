import { gsap, ScrollTrigger } from "./gsap";

export type HomeReelFrame = {
  hero: number; transfer: number; entry: number; ring: number; exit: number; plan: number;
  studyEntry: number; paper: number; contact: number;
  absoluteY: number; cardStep: number; active: boolean;
  phase: "hero" | "arrival" | "ring" | "plan" | "after";
};

export const homeReelMedia = "(prefers-reduced-motion: no-preference) and (min-height: 501px)";
type Clock = Pick<HomeReelFrame, "hero" | "transfer" | "entry" | "ring" | "exit" | "plan" | "studyEntry" | "paper" | "contact">;
type Marks = { top: number; height: number; heroEnd: number; transferStart: number; ringStart: number;
  step: number; lastCard: number; exitEnd: number; planStart: number; release: number };
const listeners = new Set<(frame: HomeReelFrame) => void>();
let last: HomeReelFrame | null = null;
let marks: Marks | null = null;

export function usesHomeReel(el: Element) {
  return !!el.closest(".trace-home")?.querySelector(".home-reel") && matchMedia(homeReelMedia).matches;
}

export function readHomeReel() { return last; }
export function subscribeHomeReel(fn: (frame: HomeReelFrame) => void) {
  listeners.add(fn);
  if (last) fn(last);
  return () => { listeners.delete(fn); };
}

export function homeHeroY(progress: number) { return marks ? marks.top + marks.heroEnd * progress : null; }
export function homeCardY(index: number) { return marks ? marks.top + marks.ringStart + marks.step * Math.min(7, Math.max(0, index)) : null; }
export function homePlanY(progress: number) {
  return marks ? marks.top + marks.planStart + Math.min(1, Math.max(0, progress)) * (marks.release - marks.planStart) : null;
}
export function homeAnchorY(id: string) {
  if (!marks) return null;
  switch (id) {
    case "seuil": return marks.top;
    case "ateliers": return marks.top + marks.transferStart + .78 * (marks.heroEnd - marks.transferStart);
    case "carrousel": return homeCardY(0);
    case "essentiels": return homePlanY(.22);
    default: return null;
  }
}

// One GSAP playhead, in CSS pixels of native scroll. The same seek positions the
// outgoing subject, the incoming subject and their HTML, including after a jump.
export function mountHomeReel(root: HTMLElement) {
  const home = root.closest<HTMLElement>(".trace-home")!;
  const stage = root.querySelector<HTMLElement>(".home-reel-stage")!;
  const hero = stage.querySelector<HTMLElement>("#seuil")!;
  const ring = stage.querySelector<HTMLElement>("#ateliers")!;
  const plan = stage.querySelector<HTMLElement>("#essentiels")!;
  const studies = home.querySelector<HTMLElement>("#etudes")!;
  const boundary = home.querySelector<HTMLElement>(".etudes-boundary")!;
  const contact = home.querySelector<HTMLElement>("#projet")!;
  const newClock = (): Clock => ({ hero: 0, transfer: 0, entry: 0, ring: 0, exit: 0, plan: 0, studyEntry: 0, paper: 0, contact: 0 });
  let clock = newClock();
  let timeline = gsap.timeline({ paused: true });
  let raf = 0;
  let disposed = false;
  const position = (el: Element) => el.getBoundingClientRect().top + window.scrollY;
  function paint() {
    if (!marks || disposed) return;
    const y = window.scrollY - marks.top;
    root.style.setProperty("--reel-played", Math.max(0, Math.min(marks.release, y)).toFixed(2) + "px");
    timeline.time(Math.max(0, Math.min(timeline.duration(), y)), true);
    const phase = y < marks.transferStart ? "hero" : y < marks.ringStart ? "arrival"
      : y <= marks.lastCard ? "ring" : y < marks.release + marks.height ? "plan" : "after";
    const { transfer, entry, ring: ringP, exit, plan: planP, studyEntry, paper, contact: contactP } = clock;
    const frame: HomeReelFrame = { hero: Math.min(1, timeline.time() / marks.heroEnd), transfer, entry, ring: ringP, exit, plan: planP, studyEntry, paper, contact: contactP, phase, absoluteY: window.scrollY, cardStep: marks.step,
      active: y > -marks.height && y < marks.release + marks.height };
    last = frame;
    if (root.dataset.reelPhase !== phase) root.dataset.reelPhase = phase;
    hero.inert = frame.transfer > .24;
    ring.inert = y < marks.transferStart || frame.exit > .54 || !frame.active;
    plan.inert = frame.exit < .12 || !frame.active;
    root.toggleAttribute("data-reel-arrival", frame.transfer > 0);
    root.toggleAttribute("data-reel-exit", frame.exit > 0);
    root.toggleAttribute("data-reel-landed", frame.transfer >= 1);
    root.style.setProperty("--reel-exit", String(frame.exit));
    listeners.forEach(fn => fn(frame));
  }
  function measure() {
    raf = 0;
    if (disposed) return;
    const height = stage.clientHeight;
    if (!height) return;
    const phone = matchMedia("(max-width: 767px)").matches;
    const heroEnd = Math.round((phone ? 4.90 : 6.70) * height);
    const transferStart = .82 * heroEnd;
    const entryStart = heroEnd;
    const ringStart = heroEnd + (phone ? .33 : .48) * height;
    const step = (phone ? .23 : .28) * height;
    const lastCard = ringStart + 7 * step;
    const exitEnd = lastCard + .72 * height;
    const planStart = lastCard + .13 * height;
    const release = exitEnd + (phone ? 1.88 : 1.65) * height;
    const top = position(root);
    marks = { top, height, heroEnd, transferStart, ringStart, step, lastCard, exitEnd, planStart, release };
    root.style.setProperty("--reel-hero-run", heroEnd + "px");
    root.style.setProperty("--reel-ateliers", (homeAnchorY("ateliers")! - top) + "px");
    root.style.setProperty("--reel-essentiels", (homeAnchorY("essentiels")! - top) + "px");
    root.style.setProperty("--reel-ring", ringStart + "px");
    const run = release.toFixed(2) + "px";
    if (root.style.getPropertyValue("--reel-run") !== run) root.style.setProperty("--reel-run", run);
    timeline.kill();
    clock = newClock();
    timeline = gsap.timeline({ paused: true, defaults: { ease: "none" } });
    function phase(key: keyof Clock, start: number, end: number, value = 1) {
      timeline.to(clock, { [key]: value, duration: Math.max(1, end - start), lazy: false }, start);
    }
    phase("hero", 0, heroEnd);
    phase("transfer", transferStart, heroEnd);
    phase("entry", entryStart, ringStart);
    phase("ring", ringStart, lastCard, 7);
    phase("exit", lastCard, exitEnd);
    phase("plan", planStart, release);
    const studyTop = position(studies) - top;
    const paperTop = position(boundary) - top;
    const contactTop = position(contact) - top;
    phase("studyEntry", studyTop - height, studyTop - .04 * height);
    phase("paper", paperTop - height, paperTop);
    phase("contact", contactTop - height, contactTop);
    paint();
  }
  function queueMeasure() { if (!raf) raf = requestAnimationFrame(measure); }
  root.dataset.reel = "on";
  measure();
  const resize = new ResizeObserver(queueMeasure);
  for (const el of [stage, studies, contact, home]) resize.observe(el);
  ScrollTrigger.addEventListener("refresh", queueMeasure);
  window.addEventListener("scroll", paint, { passive: true });
  window.addEventListener("pageshow", queueMeasure);
  document.fonts.ready.then(() => { if (!disposed) queueMeasure(); });
  return () => {
    disposed = true;
    resize.disconnect();
    ScrollTrigger.removeEventListener("refresh", queueMeasure);
    window.removeEventListener("scroll", paint);
    window.removeEventListener("pageshow", queueMeasure);
    cancelAnimationFrame(raf);
    timeline.kill();
    last = null; marks = null;
    hero.inert = false; ring.inert = false; plan.inert = false;
    for (const name of ["data-reel", "data-reel-phase", "data-reel-arrival", "data-reel-landed", "data-reel-exit"]) root.removeAttribute(name);
    for (const name of ["run", "exit", "played", "hero-run", "ateliers", "essentiels", "ring"]) root.style.removeProperty("--reel-" + name);
  };
}
