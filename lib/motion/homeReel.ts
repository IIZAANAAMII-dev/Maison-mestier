import { gsap, ScrollTrigger } from "./gsap";
import { mountHomeSnap, type HomeStop } from "./homeSnap";
import { claimScroll, onScrollClaim, scrollToTarget } from "./scroll";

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
  // The last note of « Nos essentiels » (from the reel's top): the end of the rail's raccord (mountRingRail).
  let planEnd = 0;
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
    // The ring's rail (mountRingRail) owns a phone's vertical gesture from here: the folio stops panning the page
    // (home-reel.css). Same bounds as the rail's own test, written with every scroll the rail or the snap makes.
    root.toggleAttribute("data-ring-armed", y >= marks.ringStart - 6 && y <= marks.lastCard + 6);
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
    const notes = [.22, .52, .83].map(p => planStart + p * (release - planStart));
    planEnd = notes[notes.length - 1];
    const beats: [number, string, HomeStop["kind"]?][] = [
      ...heroPoses.map(([p, key]): [number, string] => [p * heroEnd, key]),
      ...Array.from({ length: 8 }, (_, i): [number, string, "carousel"] => [ringStart + i * step + 2, "Savoir-faire " + (i + 1), "carousel"]),
      ...notes.map((at, i): [number, string] => [at, "Essentiels " + (i + 1)]),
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
  const unmountRail = mountRingRail();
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
  /* Phones, on the ring: one vertical gesture = one card (finition, 4 Dec). The finger still scrubs the ring like
     native scroll; the release glides to the neighbouring pose (a card, or past the first/last card the previous/next
     stop of the home), so a thumb flick no longer throws the reader across three ateliers and no snap pulls against an
     inertia it did not start. Elsewhere the page keeps native scroll; reduced motion, keyboard, wheel and the
     carousel's own buttons are untouched.
     « Une seule main » (lot 1, P0, 4 Dec): the rail is the gesture's only authority on the ring whichever renderer
     draws it, the world or the folio (both turn with the same pose.ring). It used to act only once the world had
     painted; the folio got native scroll and the home snap, whose cap (.43 of a screen from a card) refused
     « Essentiels 1 »: from the last card, the same slow 210 px drag landed 568 px further with the world and 195 px
     with the folio (390 × 844), and the renderer chose whether the chapter was reached. The folio keeps its native
     horizontal swipe: its ring does not pan the page vertically while the rail is armed (touch-action, home-reel.css),
     so the rail never needs to cancel the touch there. */
  function mountRingRail() {
    const phoneTouch = matchMedia("(max-width: 767px) and (pointer: coarse)");
    const ease = gsap.parseEase("power3.out");
    const ac = new AbortController();
    // passive: never cancelled (the folio's armed ring refuses the vertical pan by CSS); hold: cancelled from the first
    // move (the world's surface, as before); edge: started on the last note, where a forward gesture is native again.
    let finger: { x: number; y: number; from: number; axis?: "x" | "y"; v: number; lastY: number; lastT: number; passive: boolean; hold: boolean; edge: boolean } | null = null;
    let glide = 0;
    // A finger the rail moved never also opens the link or presses the button it started on (a tap still does).
    let quietClick = 0;
    const ringShown = () => ring.dataset.gx === "folio" || (ring.dataset.gx === "monde" && ring.hasAttribute("data-gx-camera"));
    const inRing = (y: number) => !!marks && y - marks.top >= marks.ringStart - 6 && y - marks.top <= marks.lastCard + 6;
    // Gestes compacts (lot 2): the same hand carries on past the ring through the raccord, up to the last note.
    const inRail = (y: number) => !!marks && y - marks.top >= marks.ringStart - 6 && y - marks.top <= planEnd + 6;
    function stop() {
      if (glide) cancelAnimationFrame(glide);
      glide = 0;
      root.removeAttribute("data-ring-rail");
    }
    function glideTo(target: number, duration: number) {
      if (glide) cancelAnimationFrame(glide);
      root.setAttribute("data-ring-rail", "");
      claimScroll("ring-rail");
      const from = window.scrollY, distance = target - from, start = performance.now();
      const tick = (now: number) => {
        glide = 0;
        const t = Math.min(1, (now - start) / duration);
        scrollToTarget(from + distance * ease(t), { immediate: true, focus: false, onComplete: syncReel });
        if (t < 1) glide = requestAnimationFrame(tick);
        else root.removeAttribute("data-ring-rail");
      };
      glide = requestAnimationFrame(tick);
    }
    function release() {
      const f = finger;
      finger = null;
      if (f?.axis === "y") quietClick = performance.now() + 450;
      if (!f || f.axis !== "y" || !marks) { if (f?.axis === "y") root.removeAttribute("data-ring-rail"); return; }
      const y = window.scrollY;
      const ordered = snapStops.slice().sort((a, b) => a.at - b.at);
      // The rail's poses: the eight cards, then the notes of « Nos essentiels » (the raccord).
      const after = marks.top + marks.lastCard + 2, end = marks.top + planEnd + 2;
      const poses = ordered.filter(s => s.kind === "carousel" || (s.at > after && s.at <= end));
      const cards = poses.filter(s => s.kind === "carousel").length; // (also the index of the first note)
      if (!cards) { root.removeAttribute("data-ring-rail"); return; }
      // The pose the gesture started from; a release with speed is exactly its neighbour (two cards only after a long
      // throw), a slow release the nearest pose: never three ateliers for one thumb, never pulled against it.
      const i0 = poses.reduce((best, s, i) => Math.abs(s.at - f.from) < Math.abs(poses[best].at - f.from) ? i : best, 0);
      const r = (y - poses[i0].at) / marks.step;
      const v = performance.now() - f.lastT > 120 ? 0 : f.v; // a finger held still before lifting throws nothing
      const k = Math.abs(v) > .3 ? Math.sign(v) * Math.max(1, Math.round(Math.abs(r))) : Math.round(r);
      // A note is one gesture away, never two; from a card the raccord always lands on the first note (never burnt).
      let t = i0 + k;
      if (i0 >= cards) t = Math.min(poses.length - 1, i0 + Math.max(-1, Math.min(1, k)));
      else if (poses.length > cards) t = Math.min(t, cards);
      const pick = t < 0 ? ordered.filter(s => s.at < poses[0].at - 2).at(-1)
        : t >= poses.length ? ordered.find(s => s.at > poses[poses.length - 1].at + 2) : poses[t];
      const target = (pick ?? poses[Math.max(0, Math.min(poses.length - 1, t))]).at;
      const distance = Math.abs(target - y);
      if (distance < 1) { root.removeAttribute("data-ring-rail"); return; }
      // a card is brisk; the exit into « Nos essentiels » (or back to the stand) is given the time its fold needs
      const leavesRing = target < marks.top + marks.ringStart - 2 || target > marks.top + marks.lastCard + 2;
      glideTo(target, leavesRing ? Math.min(1250, 620 + distance * .55) : Math.min(640, 380 + distance * .6));
    }
    window.addEventListener("touchstart", e => {
      stop();
      finger = null;
      quietClick = 0;
      const y = window.scrollY;
      // (a zoomed-in page pans its visual viewport natively)
      if (!e.isTrusted || e.touches.length !== 1 || !phoneTouch.matches || !inRail(y)
        || (window.visualViewport?.scale ?? 1) > 1.01) return;
      const ringZone = inRing(y);
      if (ringZone && !ringShown()) return;
      const target = e.target instanceof Element ? e.target : null;
      // Who takes the gesture never depends on the renderer (lot 2): every touch on the home is the rail's, links,
      // buttons and chips included (a tap still clicks), form fields and what lies outside it (header, menu, dialogs)
      // excepted. It used to depend on it: the world left its band's controls to native scroll, and the chips to no
      // snap at all (360 × 740, bottom edge, from the last card: 5516 instead of « Essentiels 1 », 5819, in the folio).
      if (!target || !home.contains(target) || target.closest("input, textarea, select")) return;
      // Only how the native pan is held back depends on the surface: the folio's armed ring refuses it by CSS and is
      // never cancelled (its photographs' swipe and the pinch keep starting); a horizontal scroller (the world's
      // chips, the folio's rail) is cancelled once the gesture is vertical; the world's ring from the first move.
      const passive = ringZone && ring.dataset.gx === "folio" && ring.contains(target);
      const scroller = !!target.closest(".gx-chips, .gx-folio-list");
      const t = e.touches[0];
      finger = { x: t.clientX, y: t.clientY, from: y, v: 0, lastY: t.clientY, lastT: performance.now(),
        passive, hold: ringZone && !passive && !scroller, edge: !!marks && y - marks.top >= planEnd - 6 };
    }, { passive: true, signal: ac.signal });
    window.addEventListener("touchmove", e => {
      const f = finger;
      if (!f) return;
      if (e.touches.length !== 1) { finger = null; root.removeAttribute("data-ring-rail"); return; }
      const t = e.touches[0], dx = t.clientX - f.x, dy = t.clientY - f.y;
      // (the folio's ring never cancels: its photographs must still be able to start their native horizontal scroll)
      if (!f.axis) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) { if (e.cancelable && f.hold) e.preventDefault(); return; }
        f.axis = Math.abs(dy) >= Math.abs(dx) ? "y" : "x";
        if (f.axis === "x") return; // the ring's own horizontal swipe (world: pointer events; folio: native) keeps it
        // past the last note the page is the reader's again: a forward gesture there keeps native scroll and the snap
        if (f.edge && dy < 0) { finger = null; return; }
        root.setAttribute("data-ring-rail", "");
        claimScroll("ring-rail");
      }
      if (f.axis !== "y") return;
      if (e.cancelable && !f.passive) e.preventDefault();
      const now = performance.now(), dt = Math.max(1, now - f.lastT);
      f.v = f.v * .5 + (-(t.clientY - f.lastY) / dt) * .5;
      f.lastY = t.clientY; f.lastT = now;
      // .62: one card asks ~0.45 of the screen of thumb travel (a card is 0.28 of a screen of scroll)
      scrollToTarget(f.from - dy * .62, { immediate: true, focus: false, onComplete: syncReel });
    }, { passive: false, signal: ac.signal });
    window.addEventListener("touchend", release, { passive: true, signal: ac.signal });
    window.addEventListener("touchcancel", () => { finger = null; stop(); }, { passive: true, signal: ac.signal });
    window.addEventListener("click", e => {
      if (!quietClick || !e.detail) return; // (a keyboard click, detail 0, is never the finger's)
      const moved = performance.now() < quietClick;
      quietClick = 0;
      if (moved) { e.preventDefault(); e.stopPropagation(); }
    }, { capture: true, signal: ac.signal });
    const offClaim = onScrollClaim(owner => { if (owner !== "ring-rail") { finger = null; stop(); } });
    return () => { ac.abort(); offClaim(); stop(); };
  }
  return () => {
    disposed = true;
    unmountSnap();
    unmountRail();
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
    for (const name of ["data-reel", "data-reel-phase", "data-reel-arrival", "data-reel-landed", "data-reel-exit", "data-ring-armed"]) root.removeAttribute(name);
    for (const name of ["run", "exit", "played", "hero-run", "ateliers", "essentiels", "ring"]) root.style.removeProperty("--reel-" + name);
  };
}
