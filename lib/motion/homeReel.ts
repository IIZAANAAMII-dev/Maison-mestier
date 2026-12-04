import { gsap, ScrollTrigger } from "./gsap";
import { mountHomeSnap, type HomeStop } from "./homeSnap";

export type HomeReelFrame = {
  hero: number; transfer: number; entry: number; ring: number; exit: number; plan: number;
  studyEntry: number; paper: number; contact: number;
  absoluteY: number; cardStep: number; active: boolean;
  /** The sticky stage's top in the viewport (px): 0 while it is held, then it leaves with the page. */
  stageTop: number;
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
  // A note can open its workshop in another document. Keep the reading position
  // in this history entry while an ordinary direct #essentiels opens note one.
  const savedNote = history.state?.mmReelNote;
  const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  const savedRoom = history.state?.mmHomeReturn;
  const index = savedRoom?.section === "ateliers" && savedRoom.href === location.href
    ? savedRoom.index : location.hash === "#carrousel" ? history.state?.mmFolio : null;
  let returnCard: number | null = navigation?.type === "back_forward" && Number.isInteger(index)
    && index >= 0 && index < 8 ? index : null;
  let alignReturningCard = returnCard !== null;
  // Limit the boot correction to hydration. Native touch, wheel and keyboard
  // input release it immediately, including when the atlas is still loading.
  const bootLimit = alignReturningCard ? window.setTimeout(() => { alignReturningCard = false; }, 5000) : 0;
  let noteArrival = navigation?.type === "back_forward" && savedNote?.href === location.href
    && Number.isFinite(savedNote.progress) ? Math.max(0, Math.min(1, savedNote.progress)) : .22;
  function bookmarkNote(event: MouseEvent) {
    if (location.hash !== "#essentiels" || !last || !event.isTrusted || event.button !== 0
        || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
    if (!link || link.origin !== location.origin || !plan.contains(link)) return;
    history.replaceState({ ...history.state, mmReelNote: { href: location.href, progress: last.plan } }, "");
  }
  function clearArrival() {
    alignReturningCard = false;
    if (returnCard !== null) {
      returnCard = null;
      if (marks) root.style.setProperty("--reel-ring", marks.ringStart + "px");
    }
    if (noteArrival === .22) return;
    noteArrival = .22;
    if (marks) root.style.setProperty("--reel-essentiels", (homePlanY(noteArrival)! - marks.top) + "px");
  }
  const newClock = (): Clock => ({ hero: 0, transfer: 0, entry: 0, ring: 0, exit: 0, plan: 0, studyEntry: 0, paper: 0, contact: 0 });
  let clock = newClock();
  let timeline = gsap.timeline({ paused: true });
  let raf = 0;
  let disposed = false;
  let snapStops: HomeStop[] = [];
  const position = (el: Element) => el.getBoundingClientRect().top + window.scrollY;
  function paint() {
    if (!marks || disposed) return;
    if (alignReturningCard && returnCard !== null) {
      const target = marks.top + marks.ringStart + returnCard * marks.step;
      if (Math.abs(window.scrollY - target) > 1) window.scrollTo({ top: target, behavior: "instant" });
    }
    const y = window.scrollY - marks.top;
    root.style.setProperty("--reel-played", Math.max(0, Math.min(marks.release, y)).toFixed(2) + "px");
    timeline.time(Math.max(0, Math.min(timeline.duration(), y)), true);
    const phase = y < marks.transferStart ? "hero" : y < marks.ringStart ? "arrival"
      : y <= marks.lastCard ? "ring" : y < marks.release + marks.height ? "plan" : "after";
    const { transfer, entry, ring: ringP, exit, plan: planP, studyEntry, paper, contact: contactP } = clock;
    const frame: HomeReelFrame = { hero: Math.min(1, timeline.time() / marks.heroEnd), transfer, entry, ring: ringP, exit, plan: planP, studyEntry, paper, contact: contactP, phase, absoluteY: window.scrollY, cardStep: marks.step,
      stageTop: y < 0 ? -y : y > marks.release ? marks.release - y : 0,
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
    const previous = marks;
    const height = stage.clientHeight;
    if (!height) return;
    const phone = matchMedia("(max-width: 767px)").matches;
    const heroEnd = Math.round((phone ? 4.90 : 6.70) * height);
    const transferStart = .82 * heroEnd;
    const entryStart = heroEnd;
    const ringStart = heroEnd + (phone ? .33 : .48) * height;
    const step = .28 * height;
    const lastCard = ringStart + 7 * step;
    const exitEnd = lastCard + .72 * height;
    const planStart = lastCard + .13 * height;
    const release = exitEnd + (phone ? 1.88 : 1.65) * height;
    const top = position(root);
    marks = { top, height, heroEnd, transferStart, ringStart, step, lastCard, exitEnd, planStart, release };
    root.style.setProperty("--reel-hero-run", heroEnd + "px");
    root.style.setProperty("--reel-ateliers", (transferStart + .78 * (heroEnd - transferStart)) + "px");
    root.style.setProperty("--reel-essentiels", (homePlanY(noteArrival)! - top) + "px");
    root.style.setProperty("--reel-ring", (ringStart + (returnCard ?? 0) * step) + "px");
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
    const studyBeats: [number, string][] = [];
    const theatre = studies.querySelector<HTMLElement>(".th[data-scene]");
    const track = theatre?.querySelector<HTMLElement>(".th-track");
    const studyStage = theatre?.querySelector<HTMLElement>(".th-stage");
    if (theatre && track && studyStage) {
      const travel = track.offsetHeight - studyStage.offsetHeight;
      const hold = Number(theatre.dataset.chapterHold);
      const step = Number(theatre.dataset.chapterStep);
      if (travel > 0 && hold > 0 && step > 0) {
        const start = position(track) - top;
        theatre.querySelectorAll(".th-item").forEach((_, i) => {
          studyBeats.push([start + (i * step + hold * .5) * travel, "Étude " + (i + 1)]);
        });
      }
    }
    const paperTop = position(boundary) - top;
    const contactTop = position(contact) - top;
    // Land where each composition is already legible, never in the fade.
    // The stand poses match the starts of its readable blocks (portrait
    // and landscape share the score); the notes use their authored marks.
    const heroPoses: [number, string][] = [
      [0, "Ouverture"], [.205, "Le relevé"], [.340, "Écouter"], [.543, "Donner forme"],
      [.76, "Faire vivre"], [.935, "Le plan"],
    ];
    const beats: [number, string, HomeStop["kind"]?][] = [
      ...heroPoses.map(([p, key]): [number, string] => [p * heroEnd, key]),
      ...Array.from({ length: 8 }, (_, i): [number, string, "carousel"] => [ringStart + i * step + 2, "Savoir-faire " + (i + 1), "carousel"]),
      ...[.22, .52, .83].map((p, i): [number, string] => [planStart + p * (release - planStart), "Essentiels " + (i + 1)]),
      ...(studyBeats.length ? studyBeats : [[studyTop, "Trois études"] as [number, string]]), [paperTop, "Du papier à l’écran"], [contactTop, "Parlons projet"],
    ];
    snapStops = beats.sort(([a], [b]) => a - b).reduce<HomeStop[]>((out, [at, key, kind]) => {
      if (!out.length || (top + at) - out[out.length - 1].at > .10 * height) out.push({ at: top + at, key, kind });
      return out;
    }, []);
    phase("studyEntry", studyTop - height, studyTop - .04 * height);
    phase("paper", paperTop - height, paperTop);
    phase("contact", contactTop - height, contactTop);
    // Some mobile browsers resize the layout viewport as well as the visible one.
    // Preserve the current card or note only when the stage itself changes size.
    if (previous && !alignReturningCard && (previous.height !== height || previous.heroEnd !== heroEnd)) {
      const played = window.scrollY - previous.top;
      if (played > 0 && played <= previous.release) {
        const stops = (m: Marks) => [0, m.transferStart, m.heroEnd, m.ringStart, m.lastCard, m.exitEnd, m.release];
        const from = stops(previous), to = stops(marks);
        const end = from.findIndex(stop => stop >= played);
        const fraction = (played - from[end - 1]) / (from[end] - from[end - 1]);
        const target = top + to[end - 1] + fraction * (to[end] - to[end - 1]);
        if (Math.abs(target - window.scrollY) > 1) window.scrollTo({ top: target, behavior: "instant" });
      }
    }
    // The browser can resolve the native marker before this sticky stage is
    // laid out. On a fresh carousel deep link, put the document and its
    // first reel paint on the same card before revealing the shared scene.
    if (!previous && location.hash === "#carrousel" && navigation?.type !== "back_forward") {
      const first = homeCardY(0);
      if (first !== null && Math.abs(first - window.scrollY) > 1) window.scrollTo({ top: first, behavior: "instant" });
    }
    paint();
  }
  function queueMeasure() { if (!raf) raf = requestAnimationFrame(measure); }
  root.dataset.reel = "on";
  measure();
  // A scripted scroll may not dispatch a timely native scroll event on
  // a heavily loaded renderer. Paint the actual offset without doubling work.
  const syncReel = () => { if (last?.absoluteY !== window.scrollY) paint(); };
  const unmountSnap = mountHomeSnap(root, () => snapStops, () => marks?.height ?? 0, syncReel);
  plan.addEventListener("click", bookmarkNote, true);
  window.addEventListener("pointerdown", clearArrival, { passive: true });
  window.addEventListener("keydown", clearArrival);
  window.addEventListener("wheel", clearArrival, { passive: true });
  window.addEventListener("touchstart", clearArrival, { passive: true });
  window.addEventListener("hashchange", clearArrival);
  const resize = new ResizeObserver(queueMeasure);
  for (const el of [stage, studies, contact, home]) resize.observe(el);
  ScrollTrigger.addEventListener("refresh", queueMeasure);
  window.addEventListener("scroll", syncReel, { passive: true });
  window.addEventListener("pageshow", queueMeasure);
  document.fonts.ready.then(() => { if (!disposed) queueMeasure(); });
  return () => {
    disposed = true;
    unmountSnap();
    resize.disconnect();
    window.clearTimeout(bootLimit);
    plan.removeEventListener("click", bookmarkNote, true);
    window.removeEventListener("pointerdown", clearArrival);
    window.removeEventListener("keydown", clearArrival);
    window.removeEventListener("wheel", clearArrival);
    window.removeEventListener("touchstart", clearArrival);
    window.removeEventListener("hashchange", clearArrival);
    ScrollTrigger.removeEventListener("refresh", queueMeasure);
    window.removeEventListener("scroll", syncReel);
    window.removeEventListener("pageshow", queueMeasure);
    cancelAnimationFrame(raf);
    timeline.kill();
    last = null; marks = null;
    hero.inert = false; ring.inert = false; plan.inert = false;
    for (const name of ["data-reel", "data-reel-phase", "data-reel-arrival", "data-reel-landed", "data-reel-exit"]) root.removeAttribute(name);
    for (const name of ["run", "exit", "played", "hero-run", "ateliers", "essentiels", "ring"]) root.style.removeProperty("--reel-" + name);
  };
}
