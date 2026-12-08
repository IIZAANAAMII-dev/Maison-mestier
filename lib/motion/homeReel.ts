import { gsap, ScrollTrigger } from "./gsap";
import { offres } from "../offres";
import { landingOf, scrollToTarget, setWheelScale } from "./scroll";
import { forceHeaderGround } from "./route";
import { horsSelection } from "./hors-selection";
import {
  checkScrollShift, clearScrollShift, onScrollShiftLost, scrollShiftOk, setScrollShift, type ScrollShift,
} from "./scroll-shift";

/** The ring's cards on the home: the four ateliers of the Trello (Salons, Digital, Lieux, Lancements). */
const RING = offres.length;

/* « Le retour » (P0-1, 6 Dec): the place a departure from the home left in its history entry (PageTransition,
   homeBookmark): the section under the top of the screen and how far into it, the exact y, the page's height, its
   ground; `manual`: the reel was playing, the entry was made « manual » and the return is covered until found. */
export type HomeAnchor = "reel" | "etudes" | "numerique" | "projet";
export type HomeReturn = {
  href: string; position: number;
  y?: number; H?: number; vh?: number; ground?: string; manual?: boolean;
} & (
  { section: HomeAnchor | "fin" | "page" } |
  { section: "ateliers"; layout: "monde" | "folio"; index: number; eye: number }
);
/** The home's flow sections, in document order (the same list as PageTransition's HOME_ANCHORS). */
const HOME_ANCHORS: [HomeAnchor, string][] = [["reel", "main > .home-reel"], ["etudes", "#etudes"], ["numerique", "main > section.numerique"], ["projet", "#projet"]];
/** The reel that owns the current return (React's development double mount hands it from one mount to the next). */
let returnOwner = 0;

/** A Back or a reload onto this very page, with a bookmark: the place to find again. */
function readHomeReturn(type: string | undefined): HomeReturn | null {
  if (type !== "back_forward" && type !== "reload") return null;
  const saved = history.state?.mmHomeReturn as HomeReturn | undefined;
  if (!saved || saved.href !== location.href || !Number.isFinite(saved.position)) return null;
  if (saved.section === "ateliers") {
    return (saved.layout === "monde" || saved.layout === "folio") && Number.isInteger(saved.index) && saved.index >= 0
      && Number.isFinite(saved.eye) ? saved : null;
  }
  return saved.section === "fin" || saved.section === "page" || HOME_ANCHORS.some(([k]) => k === saved.section) ? saved : null;
}
/** Found: the entry forgets the bookmark, and the browser's own restoration is back (after the load, never during it). */
function spendHomeReturn() {
  const state = history.state;
  if (state?.mmHomeReturn) {
    const { mmHomeReturn: _, ...rest } = state;
    history.replaceState(rest, "");
  }
  const auto = () => { if ("scrollRestoration" in history && !history.state?.mmHomeReturn) history.scrollRestoration = "auto"; };
  if (document.readyState === "complete") auto(); else window.addEventListener("load", auto, { once: true });
}
/** The pictures on screen (and a fifth of a screen around) are decoded before the cover lifts: no empty window. */
function decodeOnScreen(cap: number) {
  const vh = innerHeight;
  const imgs = Array.from(document.querySelectorAll<HTMLImageElement>("main img")).filter(img => {
    const r = img.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && r.bottom > -vh * .2 && r.top < vh * 1.2;
  });
  imgs.forEach(img => { if (img.loading === "lazy") img.loading = "eager"; });
  return Promise.race([
    Promise.all(imgs.map(img => img.decode().catch(() => undefined))),
    new Promise<void>(resolve => window.setTimeout(resolve, cap)),
  ]);
}

export type HomeReelFrame = {
  hero: number; transfer: number; entry: number; ring: number; exit: number; plan: number;
  studyEntry: number; paper: number; contact: number;
  absoluteY: number; cardStep: number; active: boolean;
  /** The sticky stage's top in the viewport (px): 0 while it is held, then it leaves with the page. */
  stageTop: number;
  /** « La Maison » (Presentation.tsx) has covered the stand: the film moved on underneath (a cut, never seen). */
  cut: boolean;
  /** The opaque sheet covers the whole stage (2 px inside its edges): nothing of the film can be seen, so it draws nothing. */
  covered: boolean;
  /** The sheet's edges in the viewport (px; +Infinity without it): where it passes under the header, the header reads it. */
  sheetTop: number; sheetBottom: number;
  /** « Du papier à l'écran » in page scroll (px): `paper` is 0 at the first, 1 at the second, linear between. */
  paperFrom: number; paperTo: number;
  phase: "hero" | "arrival" | "ring" | "plan" | "after";
};

/** The film resumes once « La Maison » has covered the stand, where the scan's front starts (score.ts SCORE.front, sv 46):
 *  the sheet leaves on a stand already turning into its points, never on a second copy of the first screen. */
const FILM_RESUME = 46 / 600;
/** The film's tail: from the turn's last frame (p .85, SequenceMotion `turnEndAt`) its last view flies into the ring
 *  and nothing is read any more. It plays over `tail` px, not at the film's reading pace (client, 6 Dec: the way from
 *  « Faire vivre » to the ring « un peu trop longue »: 1.44 + .65 screens on a desk, now .55 + .45). */
const TAIL_AT = 0.85;
/** The first screen's rise under « La Maison », as a share of the sheet's own (mountHomeReel paint). */
const HERO_RISE = 0.1;
/** (« Un seul défilement », 7 Dec, night: the scroll map found the last note of « Nos essentiels » a frozen frame for
 *  two thirds of a phone's screen before the page took over, at once, at the finger's full speed.) Over this share of
 *  the stage's height before the release, the held stage starts to leave with the page: from standstill to the
 *  finger's speed at the release, its speed rising in a straight line (a quadratic lead), so the page takes over
 *  without a jolt. Afterwards it stays ahead of its place by half that distance; the reel's own box shows under it,
 *  in the vergé's colour (solOf), then the dusk of « Trois études » comes as before. The note is read where it was:
 *  it starts moving slowly late in its reading, and stays on screen a little less long after it. */
const RELEASE_EASE = 0.5;
/** The foot of the stage under a phone's folded toolbars (mountHomeReel solOf): the ring's red band has reached it from
 *  this share of the walk in, the vergé of « Nos essentiels » from this share of the way out (measured 6 Dec, 390 × 844:
 *  .75 → .83 and .14 → .17; between the two, the act's lacquered ribbon crosses the foot). */
const SOL_ENTRY = 0.79, SOL_EXIT = 0.15;
/** Phones (7 Dec, night, on an iPhone: « l'animation de 03 vers le carrousel… beaucoup trop rapide et un peu
 *  brouillon »). Every part of the flight reads the same progress (`transfer`): the film's room closing onto its
 *  picture, the film's words and the cinema bars leaving, the door's photograph coming in (transfer .04 → .2), then the
 *  card's travel to the ring's door, the ateliers' copy and the title. That first part took 61 px of scroll (WebKit,
 *  390 × 844): a full screen became a card under the slightest swipe. On phones the way is longer (`tail`, .55 → .80 of
 *  a screen) and its progress reaches the readers through this curve: the first half of the way plays the flight's
 *  first quarter (the room closes over a quarter of a screen, three times slower), the second half the rest at the
 *  pace the card's travel already had. Its speed changes smoothly (.44 → 1.56 of the mean, between .35 and .65 of the
 *  way): nothing jolts, the order of things is the same, the scroll stays the only playhead. */
const PHONE_FLIGHT = (() => {
  const N = 256, s0 = .44, s1 = 1.56, a = .35, b = .65;
  const slope = (t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return s0 + (s1 - s0) * u * u * (3 - 2 * u); };
  const table = new Float64Array(N + 1);
  for (let i = 1; i <= N; i++) table[i] = table[i - 1] + slope((i - .5) / N) / N;
  for (let i = 1; i <= N; i++) table[i] /= table[N];
  return table;
})();
function phoneFlight(t: number) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const n = PHONE_FLIGHT.length - 1, x = t * n, i = Math.floor(x);
  return PHONE_FLIGHT[i] + (PHONE_FLIGHT[i + 1] - PHONE_FLIGHT[i]) * (x - i);
}
/** Where on the way the flight's readers see `v` (the curve's inverse). */
function phoneFlightAt(v: number) {
  let lo = 0, hi = 1;
  for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2; if (phoneFlight(mid) < v) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

export const homeReelMedia = "(prefers-reduced-motion: no-preference) and (min-height: 501px)";
type Clock = Pick<HomeReelFrame, "hero" | "transfer" | "entry" | "ring" | "exit" | "plan" | "studyEntry" | "paper" | "contact">;
/** `pre` and `p0`: where the film resumes (px of reel) and at which progress, after the « La Maison » sheet (0 and 0
 *  without it); `filmRun`: px of scroll per unit of film progress. `heroEnd`: where the film ends (px of reel). */
type Marks = { top: number; height: number; pre: number; p0: number; filmRun: number; tail: number; heroEnd: number; transferStart: number;
  entryStart: number; ringStart: number; step: number; lastCard: number; exitEnd: number; planStart: number; release: number;
  phone: boolean };
const listeners = new Set<(frame: HomeReelFrame) => void>();
let last: HomeReelFrame | null = null;
let marks: Marks | null = null;
/** A phone's screen with its bars shown, as a reel of this document last held it (mountHomeReel, holdViewport): a
 *  later mount that finds the bars folded starts from it. */
let barsShown: { w: number; h: number } | null = null;

export function usesHomeReel(el: Element) {
  return !!el.closest(".trace-home")?.querySelector(".home-reel") && matchMedia(homeReelMedia).matches;
}

export function readHomeReel() { return last; }
export function subscribeHomeReel(fn: (frame: HomeReelFrame) => void) {
  listeners.add(fn);
  if (last) fn(last);
  return () => { listeners.delete(fn); };
}

type FilmShape = Pick<Marks, "pre" | "p0" | "filmRun" | "height" | "tail">;
/** The reel's px for a film progress (« La Maison » sits between the first screen and the film's resumption; the tail
 *  after TAIL_AT plays over `tail` px). */
function filmY(m: FilmShape, progress: number) {
  if (progress > TAIL_AT) return readY(m, TAIL_AT) + ((Math.min(1, progress) - TAIL_AT) / (1 - TAIL_AT)) * m.tail;
  return readY(m, progress);
}
function readY(m: FilmShape, progress: number) {
  if (!m.pre) return Math.max(0, progress) * m.filmRun;
  if (progress <= 0) return 0;
  if (progress < m.p0) return (progress / m.p0) * m.height;
  return m.pre + (progress - m.p0) * m.filmRun;
}
/** The film's progress at a reel position: still under the rising sheet, held while it covers, then 1:1, then the tail. */
function filmAt(m: FilmShape, y: number) {
  const knee = readY(m, TAIL_AT);
  if (y > knee) return Math.min(1, TAIL_AT + ((y - knee) / Math.max(1, m.tail)) * (1 - TAIL_AT));
  if (!m.pre) return Math.min(1, Math.max(0, y / m.filmRun));
  if (y < m.height) return 0;
  if (y <= m.pre) return m.p0;
  return Math.min(1, m.p0 + (y - m.pre) / m.filmRun);
}
export function homeHeroY(progress: number) { return marks ? marks.top + filmY(marks, progress) : null; }
export function homeCardY(index: number) { return marks ? marks.top + marks.ringStart + marks.step * Math.min(RING - 1, Math.max(0, index)) : null; }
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
  const presentation = () => stage.querySelector<HTMLElement>("#presentation");
  // A note can open its workshop in another document. Keep the reading position
  // in this history entry while an ordinary direct #essentiels opens note one.
  const savedNote = history.state?.mmReelNote;
  const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  const savedRoom = history.state?.mmHomeReturn;
  const index = savedRoom?.section === "ateliers" && savedRoom.href === location.href
    ? savedRoom.index : location.hash === "#carrousel" ? history.state?.mmFolio : null;
  let returnCard: number | null = navigation?.type === "back_forward" && Number.isInteger(index)
    && index >= 0 && index < RING ? index : null;
  let alignReturningCard = returnCard !== null;
  // Limit the boot correction to hydration. Native touch, wheel and keyboard
  // input release it immediately, including when the atlas is still loading.
  const bootLimit = alignReturningCard ? window.setTimeout(() => { alignReturningCard = false; }, 5000) : 0;
  let noteArrival = navigation?.type === "back_forward" && savedNote?.href === location.href
    && Number.isFinite(savedNote.progress) ? Math.max(0, Math.min(1, savedNote.progress)) : .22;
  /* « Le retour » (P0-1, 6 Dec). A Back (or a reload) onto the home with a bookmark: the entry was « manual », the
     first paint is the ground the visitor left (HomeReel's inline script, html[data-home-return]). The place is found
     again after every measure of the reel (its run, the ScrollTrigger refreshes of the pins under it, the faces, the
     page's size), from the section it was left in; once it holds still (the pins refreshed, the faces in, 160 ms
     without a change: ≈ .7 s after hydration, never more than 2.2 s), the pictures on screen are decoded and the cover
     lifts (.42 s). The alignment follows the page for 2.5 s more (a late pin under the place), until the visitor's
     own hand. Under the cover the finger meets the cover, never the ring's rail. */
  const returning = readHomeReturn(navigation?.type);
  const comeback = returning ? homeReturn(returning) : null;
  function homeReturn(saved: HomeReturn) {
    const html = document.documentElement;
    const token = ++returnOwner;
    (window as Window & { __mmHomeReturn?: boolean }).__mmHomeReturn = true; // the inline script's safety stands down
    const ground = saved.ground === "nuit" || saved.ground === "laque" ? saved.ground : "jour";
    if (saved.manual && !html.hasAttribute("data-home-return")) html.setAttribute("data-home-return", ground);
    const covered = () => /^(jour|nuit|laque)$/.test(html.getAttribute("data-home-return") ?? "");
    if (covered()) forceHeaderGround(ground);
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    const t0 = performance.now();
    let target = NaN, since = t0, refreshed = false, lifting = false, liftedAt = 0, done = false, timer = 0;
    let ringSet = saved.section !== "ateliers";
    const ac = new AbortController();
    const onRefresh = () => { refreshed = true; };
    ScrollTrigger.addEventListener("refresh", onRefresh);
    // once the page is shown, the visitor's own hand ends the alignment
    const hand = () => { if (liftedAt) finish(); };
    for (const type of ["wheel", "touchstart", "keydown", "pointerdown"]) window.addEventListener(type, hand, { passive: true, signal: ac.signal });
    function where(): number | null {
      if (!marks) return null;
      const H = document.documentElement.scrollHeight, max = Math.max(0, H - innerHeight);
      // a card of the ring: its own pose (paint aligns it too while the boot lasts)
      if (saved.section === "ateliers") return Math.min(max, marks.top + marks.ringStart + marks.step * Math.min(RING - 1, saved.index));
      // the same height is the same layout (the reel and the pins are measured from the small viewport): the same y
      if (saved.y !== undefined && saved.H !== undefined && Math.abs(saved.H - H) <= 1) return Math.min(max, saved.y);
      if (saved.section === "fin") return max;
      if (saved.section === "page") {
        return saved.y !== undefined && saved.H && saved.vh ? max * Math.min(1, saved.y / Math.max(1, saved.H - saved.vh)) : null;
      }
      const el = document.querySelector<HTMLElement>(HOME_ANCHORS.find(([k]) => k === saved.section)![1]);
      return el?.offsetHeight ? Math.min(max, landingOf(el, 0) + saved.position * el.offsetHeight) : null;
    }
    function align() {
      if (done) return;
      if (!ringSet) ringSet = restoreRing(saved);
      const t = where();
      if (t === null) return;
      if (!(Math.abs(t - target) <= 1)) { target = t; since = performance.now(); } // (the first target: NaN)
      if (Math.abs(window.scrollY - t) > 1) { scrollToTarget(t, { immediate: true, focus: false }); paint(); }
    }
    async function lift() {
      lifting = true;
      align();
      await decodeOnScreen(450);
      if (done) return;
      align();
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      if (done) return;
      liftedAt = performance.now();
      const veil = html.getAttribute("data-home-return");
      if (veil && covered()) html.setAttribute("data-home-return", veil + " lift");
      forceHeaderGround(null);
      window.dispatchEvent(new Event("mm:header-refresh"));
      spendHomeReturn();
      window.setTimeout(() => { if (/lift/.test(html.getAttribute("data-home-return") ?? "")) html.removeAttribute("data-home-return"); }, 480);
    }
    function check() {
      timer = 0;
      if (done) return;
      if (!ringSet) ringSet = restoreRing(saved);
      const now = performance.now();
      const fonts = !document.fonts || document.fonts.status === "loaded";
      const still = Number.isFinite(target) && fonts && (refreshed || now - t0 > 700) && now - since > 160;
      if (!lifting && (still || now - t0 > 2200)) void lift();
      if (liftedAt && now - liftedAt > 2500) { finish(); return; }
      timer = window.setTimeout(check, 90);
    }
    timer = window.setTimeout(check, 90);
    function finish() {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      ac.abort();
      ScrollTrigger.removeEventListener("refresh", onRefresh);
      if (!liftedAt) { html.removeAttribute("data-home-return"); forceHeaderGround(null); spendHomeReturn(); }
    }
    /** Unmounted before the place was found: a remount (React's development double mount) takes over; else the page
     *  is given back as it stands. */
    function dispose() {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      ac.abort();
      ScrollTrigger.removeEventListener("refresh", onRefresh);
      if (liftedAt) return;
      window.setTimeout(() => {
        if (returnOwner !== token) return;
        html.removeAttribute("data-home-return");
        forceHeaderGround(null);
        spendHomeReturn();
      }, 600);
    }
    return { align, dispose };
  }
  /** The ring's own parts of a bookmark (the folio's rail on its card, the world's camera): once, when it is laid out. */
  function restoreRing(saved: HomeReturn): boolean {
    if (saved.section !== "ateliers") return true;
    const layout = ring.dataset.gx;
    if (!layout) return false;
    if (layout === "folio") {
      const rail = ring.querySelector<HTMLElement>(".gx-folio-list");
      const slides = rail?.querySelectorAll<HTMLElement>(".gx-folio-slide");
      const card = slides?.[saved.index];
      if (!rail || !card || !slides) return false;
      const left = card.getBoundingClientRect().left - slides[0].getBoundingClientRect().left;
      if (Math.abs(rail.scrollLeft - left) > 1) rail.scrollTo({ left, behavior: "instant" });
    } else if (layout === "monde" && saved.layout !== layout) {
      ring.dispatchEvent(new CustomEvent("mm:restore-atelier", { detail: saved.index }));
    }
    return true;
  }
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
  /* The sections after the reel (« Trois études », « Du papier à l'écran », « Parlons projet ») scroll natively: their
     arrivals (studyEntry, paper, contact) are read on the page itself, so the print that lands in a study's frame and
     the paper that becomes a screen stay on the frame and the screen they meet. */
  let pageLine = gsap.timeline({ paused: true });
  let raf = 0;
  let disposed = false;
  const position = (el: Element) => el.getBoundingClientRect().top + window.scrollY;
  /* The played distance is written on the few elements that read it (home-reel.css, presentation.css), never on the
     reel: there it was inherited by the whole stage (≈ 900 elements), and each scroll frame paid a full style recalc of
     it (8–10 ms, forced by the next read of scrollY; measured 5 Dec through « Faire vivre »). home-reel.css registers
     it as non-inherited (@property), so a write restyles only its own element. */
  let played: HTMLElement[] = [];
  let playedValue = "";
  let paperFrom = 0, paperTo = 0;
  /* (7 Dec, « le scroll en mobile fait bouger les animations ») « La Maison » rises at the scroll's own speed:
     where the browser ties animations to the scroll it is a native shift (lib/motion/scroll-shift.ts), declared at
     each measure over the played distance's own range, and the compositor moves it in the very frame it scrolls the
     page. Written by script it landed a frame late: 17 px behind an ordinary swipe on a fast phone, up to 96 px on a
     mid-range one, its top edge trembling under the thumb. Its lacquered ribbon stays drawn in the sheet's own space
     (PresentationMotion). Without scroll timelines, or once a shift is found misplaced, the script path stays. */
  let sheetShift: ScrollShift | null = null;
  let sheetCheck: (() => void) | null = null;
  /* (6 Dec evening, the still opening) The first screen recedes under « La Maison »: while the sheet rises over it
     (0 → height) the whole stage rises a tenth as fast, in one block (never planes against each other: the pointer
     parallax was taken out for that), and holds until the sheet's rounded corners have passed the top. Under the cover
     it is back at rest, unseen, so the film resumes on a stage in place and the film's measures (relative to this
     stage, the dock read at the transfer) never see it. */
  const heroStage = hero.querySelector<HTMLElement>(".seuil-stage");
  let riseValue = "", leadValue = "";
  /* « Une unification du scroll » (7 Dec 2026, night: « le scroll est pas le même entre le début et après le
     carrousel… une unification du scroll »). The stage's scene is where the page is, everywhere: the film, the image's
     flight, the walk into the ring, the ring, the exit and « Nos essentiels » move exactly as far as the scroll, like
     « La Maison » before them and the studies after them, and nothing trails on once the page has stopped (the ring's
     own mass, monde/galerie.ts, settles in a few frames, as before). « La traîne »
     (ed27770 → d1386be, the same day) let the scene trail the scroll through a spring with a top speed in each passage
     that tells something, so a flick still read the flight; but the reel then scrolled heavier than the page around
     it, and the reader chose one scroll for the whole home, a hard flick crossing the flight as fast as the gesture.
     What stays from it: a tenth of a screen more for the flight and for the walk (measure). */
  /* (6 Dec, « un gros blanc au scroll… sur téléphone ») A phone that folds its toolbars shows (lvh − svh) more screen
     under the 100svh stage, and the stage clipped there: « La Maison »'s lines and pictures stopped on a bare band.
     While the sheet runs through the stage's foot the stage stops clipping in height (home-reel.css, data-spill) and
     the sheet goes on into that band; before it rises and once it has left, the stage clips again (the sheet waits
     under the film, the rooms are parked lower). */
  let spilling = false;
  /* (6 Dec evening, « un gros blanc au scroll… sur téléphone ») The stage is 100svh, the small viewport: once a phone's
     toolbars fold away on the way down (iOS Safari, Chrome Android) the screen is taller by their height, and the
     strip under the stage showed <main>'s porcelain, a white band under the night of the film and the ring's red band.
     That strip is the reel's own box: it takes the colour of the stage's foot at that moment (the hero's lacquer,
     « La Maison », the film's night or day, the ring's red band, the vergé of « Nos essentiels »). Written only when it
     changes; never seen where the screen is the stage's height (desktops, toolbars shown). */
  const css = getComputedStyle(document.documentElement);
  const tone = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  const SOL = { laque: "#621F17", nuit: tone("--night", "#0E0E10"), jour: tone("--porcelain", "#F6F3ED"), bande: "#86312B", verge: "#F3F0EA" };
  const rgbOf = (c: string) => {
    const m = /^#([0-9a-f]{6})$/i.exec(c);
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  };
  const LAQUE = rgbOf(SOL.laque), NUIT = rgbOf(SOL.nuit);
  // the red room at its share over the night (alpha compositing, as the browser draws it)
  const solMix = (red: number) => !LAQUE || !NUIT ? (red >= .5 ? SOL.laque : SOL.nuit)
    : `rgb(${LAQUE.map((v, i) => Math.round(NUIT[i] + (v - NUIT[i]) * red)).join(", ")})`;
  let solValue = "", groundValue = "";
  const solOf =(y: number, frame: HomeReelFrame) => {
    if (!marks || frame.phase === "after") return "";
    // « La Maison » over the stage's foot: it rises from it, covers the stage, then leaves upward
    if (frame.sheetTop < marks.height - 1 && frame.sheetBottom > marks.height - 1) return SOL.jour;
    if (frame.exit > SOL_EXIT) return SOL.verge;
    if (frame.entry > SOL_ENTRY) return SOL.bande;
    if (y < 1) return SOL.laque;
    // the film's own foot (SequenceMotion render: the day rises through the fold from below; before it, the red room
    // fades over the night and the foot says how much of it is left)
    const foot = heroStage?.dataset.foot ?? "";
    if (foot === "jour") return SOL.jour;
    const red = foot === "laque" ? 1 : foot.startsWith("laque ") ? parseFloat(foot.slice(6)) || 0 : 0;
    return red > 0 ? solMix(red) : SOL.nuit;
  };
  function collectPlayed() {
    played = Array.from(stage.querySelectorAll<HTMLElement>(
      ":scope > #ateliers, :scope > #essentiels, .reel-room, #carrousel, .seuil-anchor, .seuil-hour"
      + (sheetShift ? "" : ", #presentation")));
    // (the reel and the first screen's stage are written too: the sol on its change, the stage's rise on the first screen)
    horsSelection([...played, root, heroStage]);
    playedValue = "";
  }
  function paint() {
    if (!marks || disposed) return;
    if (alignReturningCard && returnCard !== null) {
      const target = marks.top + marks.ringStart + returnCard * marks.step;
      if (Math.abs(window.scrollY - target) > 1) window.scrollTo({ top: target, behavior: "instant" });
    }
    // (scrollY read once: a second read after the writes below forced a style and layout pass inside every scroll frame)
    const sy = window.scrollY, y = sy - marks.top;
    const playedNow = Math.max(0, Math.min(marks.release, y)).toFixed(2) + "px";
    if (!played.length || !played[0].isConnected) collectPlayed();
    if (playedNow !== playedValue) {
      playedValue = playedNow;
      for (const el of played) el.style.setProperty("--reel-played", playedNow);
    }
    timeline.time(Math.max(0, Math.min(timeline.duration(), y)), true);
    pageLine.time(Math.max(0, Math.min(pageLine.duration(), y)), true);
    if (heroStage) {
      const riseEnd = marks.height + Math.min(64, (marks.pre - marks.height) / 2);
      const rise = marks.pre > 0 && y > 0 && y < riseEnd ? HERO_RISE * Math.min(y, marks.height) : 0;
      const riseNow = rise >= .5 ? `translate3d(0, ${(-rise).toFixed(1)}px, 0)` : "";
      if (riseNow !== riseValue) { riseValue = riseNow; heroStage.style.transform = riseNow; }
    }
    const phase = y < marks.transferStart ? "hero" : y < marks.ringStart ? "arrival"
      : y <= marks.lastCard ? "ring" : y < marks.release + marks.height ? "plan" : "after";
    // the release eased (RELEASE_EASE): the held stage's lead on its place, written only when it changes, in whole
    // device pixels (a fractional one let the stage's night through its anti-aliased foot: a grey hairline)
    const ease = RELEASE_EASE * marks.height, into = y - (marks.release - ease), dpr = window.devicePixelRatio || 1;
    const lead = Math.round((into <= 0 ? 0 : into >= ease ? ease / 2 : into * into / (2 * ease)) * dpr) / dpr;
    const leadNow = lead > 0 ? `translate3d(0, ${(-lead).toFixed(3)}px, 0)` : "";
    if (leadNow !== leadValue) { leadValue = leadNow; stage.style.transform = leadNow; }
    const { transfer: way, entry, ring: ringP, exit, plan: planP, studyEntry, paper, contact: contactP } = clock;
    const transfer = marks.phone ? phoneFlight(way) : way;
    const frame: HomeReelFrame = { hero: filmAt(marks, Math.max(0, Math.min(timeline.duration(), y))), transfer, entry, ring: ringP, exit, plan: planP, studyEntry, paper, contact: contactP, phase, absoluteY: sy, cardStep: marks.step,
      stageTop: (y < 0 ? -y : y > marks.release ? marks.release - y : 0) - lead,
      cut: marks.pre > 0 && y >= marks.height,
      covered: marks.pre > 0 && y > marks.height + 2 && y < marks.pre - 2,
      sheetTop: marks.pre > 0 ? marks.height - Math.max(0, Math.min(marks.release, y)) : Infinity,
      sheetBottom: marks.pre > 0 ? marks.height + marks.pre - Math.max(0, Math.min(marks.release, y)) : Infinity,
      paperFrom, paperTo,
      active: y > -marks.height && y < marks.release + marks.height };
    last = frame;
    if (root.dataset.reelPhase !== phase) root.dataset.reelPhase = phase;
    // (written only when they change: an attribute write restyles its subtree)
    const heroInert = frame.transfer > .24, ringInert = y < marks.transferStart || frame.exit > .54 || !frame.active;
    const planInert = frame.exit < .12 || !frame.active;
    if (hero.inert !== heroInert) hero.inert = heroInert;
    if (ring.inert !== ringInert) ring.inert = ringInert;
    if (plan.inert !== planInert) plan.inert = planInert;
    root.toggleAttribute("data-reel-arrival", frame.transfer > 0);
    root.toggleAttribute("data-reel-exit", frame.exit > 0);
    root.toggleAttribute("data-reel-landed", frame.transfer >= 1);
    const spill = marks.pre > 0 && frame.sheetTop < marks.height - .5 && frame.sheetBottom > marks.height + .5;
    if (spill !== spilling) { spilling = spill; stage.toggleAttribute("data-spill", spill); }
    listeners.forEach(fn => fn(frame));
    // (after the film has drawn this frame: its foot is this frame's)
    const sol = solOf(y, frame);
    if (sol !== solValue) { solValue = sol; root.style.backgroundColor = sol; }
    // (8 Dec, on an iPhone: « la photo qui devient le carrousel… pas fluide », a screenshot with the night over the top
    // half) The stage's own ground is the night (home-reel.css), seen only around what recedes. From the film's fold to
    // the release nothing recedes onto it: the film's porcelain, then the gallery's ground risen from the floor, then
    // « Nos essentiels » cover it. A phone that paints one of those layers a frame late (the film hidden at the landing
    // while the gallery's ground had not reached the top) showed that night above the landing card. Through those
    // passages the stage's ground is the day they paint, so a late layer shows the same paper.
    const day = phase === "arrival" || phase === "ring" || phase === "plan";
    const ground = day ? (frame.exit > SOL_EXIT ? SOL.verge : SOL.jour) : "";
    if (ground !== groundValue) { groundValue = ground; stage.style.backgroundColor = ground; }
  }
  function measure() {
    raf = 0;
    if (disposed) return;
    const previous = marks;
    const height = stage.clientHeight;
    if (!height) return;
    const phone = matchMedia("(max-width: 767px)").matches;
    // (client review, 5 Dec: « beaucoup trop rapide, on n'a pas le temps de voir »: every sequence is given more scroll)
    const filmRun = Math.round((phone ? 5.80 : 8.00) * height);
    // « La Maison » (Presentation.tsx): the sheet rises over the first screen (0 → height), covers the stand while
    // the film moves on underneath (height → pre), then leaves upward as the film resumes at p0. Its own height (at
    // least a screen) sets `pre`, so the sheet is read at the scroll's own speed whatever its length.
    const intro = presentation();
    const pre = intro ? Math.max(height, Math.round(intro.offsetHeight)) : 0;
    const p0 = intro ? FILM_RESUME : 0;
    // (the way from « Faire vivre » into the ring, client 6 Dec « trop longue »: the flight over the tail, then the
    // walk through the wall's opening; the reading durations before and after are untouched. 7 Dec, « l'image vers le
    // carrousel… trop rapide, on comprend pas »: a tenth of a screen more for the flight and for the walk, the way
    // still a quarter shorter than the one judged too long; a flick crosses it at the gesture's own speed, « une
    // unification du scroll » above)
    // (7 Dec, night: on phones .80, read through PHONE_FLIGHT)
    const tail = Math.round((phone ? .80 : .65) * height);
    const shape = { pre, p0, filmRun, height, tail };
    const heroEnd = Math.round(filmY(shape, 1));
    const transferStart = filmY(shape, TAIL_AT);
    // (review of 6 Dec evening, « ce moment-là est peut-être un peu trop court ») « Nos ateliers. » holds once the
    // card has landed on the ring's door: it was whole for ≈ .18 of a screen only. The flight and the walk keep
    // their lengths (the way above), the hold is read between them.
    const hold = Math.round((phone ? .35 : .40) * height);
    const entryStart = heroEnd + hold;
    // (7 Dec, night, on an iPhone: « beaucoup trop rapide et un peu brouillon ») the walk through the wall on phones as
    // long as the desk's (.45 → .55 of a screen): the head leaves, the paper opens around the card, then the lacquer
    // rises, one after the other (monde/galerie.ts, Galerie.tsx)
    const ringStart = entryStart + .55 * height;
    // one card per pose, given the time to be read (client review, 5 Dec: « ralentir le rythme »)
    const step = (phone ? .50 : .60) * height;
    const lastCard = ringStart + (RING - 1) * step;
    const exitEnd = lastCard + .90 * height;
    const planStart = lastCard + .13 * height;
    const release = exitEnd + (phone ? 2.50 : 2.30) * height;
    const top = position(root);
    collectPlayed();
    marks = { top, height, pre, p0, filmRun, tail, heroEnd, transferStart, entryStart, ringStart, step, lastCard, exitEnd, planStart, release, phone };
    root.style.setProperty("--reel-hero-run", filmRun + "px");
    root.style.setProperty("--reel-film-pre", pre + "px");
    root.style.setProperty("--reel-film-p0", String(p0));
    root.style.setProperty("--reel-ateliers", (transferStart + (phone ? phoneFlightAt(.78) : .78) * (heroEnd - transferStart)) + "px");
    root.style.setProperty("--reel-essentiels", (homePlanY(noteArrival)! - top) + "px");
    root.style.setProperty("--reel-ring", (ringStart + (returnCard ?? 0) * step) + "px");
    // the sheet's rise as a native shift: the played distance's own range, the reel's top to its release
    const shift: ScrollShift = { from: top, to: top + release, a: 0, b: -release, fill: "both" };
    const wasShifted = !!sheetShift;
    sheetShift = intro && scrollShiftOk() && setScrollShift(intro, shift) ? shift : null;
    if (sheetShift && intro) { sheetCheck?.(); sheetCheck = checkScrollShift(intro, () => sheetShift); }
    if (wasShifted !== !!sheetShift) collectPlayed();
    const run = release.toFixed(2) + "px";
    if (root.style.getPropertyValue("--reel-run") !== run) {
      root.style.setProperty("--reel-run", run);
      // the page below the reel moved: every later trigger (the études' night → day light, the theatre, the
      // numérique) is measured again, or the day rises over « Trois études » while its ivory copy is on screen
      // (seen 5 Dec: the copy of L'empreinte unreadable on porcelain)
      queueTriggers(!!previous && previous.height !== height);
    }
    timeline.kill();
    pageLine.kill();
    clock = newClock();
    timeline = gsap.timeline({ paused: true, defaults: { ease: "none" } });
    pageLine = gsap.timeline({ paused: true, defaults: { ease: "none" } });
    function phase(key: keyof Clock, start: number, end: number, value = 1, line = timeline) {
      line.to(clock, { [key]: value, duration: Math.max(1, end - start), lazy: false }, start);
    }
    phase("hero", 0, heroEnd);
    phase("transfer", transferStart, heroEnd);
    phase("entry", entryStart, ringStart);
    phase("ring", ringStart, lastCard, RING - 1);
    phase("exit", lastCard, exitEnd);
    phase("plan", planStart, release);
    const studyTop = position(studies) - top;
    const paperTop = position(boundary) - top;
    const contactTop = position(contact) - top;
    phase("studyEntry", studyTop - height, studyTop - .04 * height, 1, pageLine);
    phase("paper", paperTop - height, paperTop, 1, pageLine);
    paperFrom = top + paperTop - height; paperTo = top + paperTop;
    phase("contact", contactTop - height, contactTop, 1, pageLine);
    // Some mobile browsers resize the layout viewport as well as the visible one.
    // Preserve the current card or note only when the stage itself changes size.
    if (previous && !alignReturningCard && (previous.height !== height || previous.heroEnd !== heroEnd)) {
      const played = window.scrollY - previous.top;
      if (played > 0 && played <= previous.release) {
        const stops = (m: Marks) => [0, m.height, Math.max(m.height, m.pre), m.transferStart, m.heroEnd, m.ringStart, m.lastCard, m.exitEnd, m.release];
        const from = stops(previous), to = stops(marks);
        const end = Math.max(1, from.findIndex(stop => stop >= played));
        const span = from[end] - from[end - 1];
        const fraction = span > 0 ? (played - from[end - 1]) / span : 1;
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
    // The same for the film's own anchors (menu: « Écouter », « Donner forme », « Faire vivre ») and « La Maison »:
    // the browser placed them before this reel existed; their place is now known.
    if (!previous && navigation?.type !== "back_forward" && /^#(ecouter|maison|montage|presentation)$/.test(location.hash)) {
      const anchor = document.getElementById(location.hash.slice(1));
      if (anchor) scrollToTarget(anchor, { immediate: true, focus: false });
    }
    // « Le retour »: the place left, found again in the page as it is now measured
    comeback?.align();
    paint();
  }
  function queueMeasure() { if (!raf) raf = requestAnimationFrame(measure); }
  /* A forced refresh rewinds the page to its top and back, and a phone ends a swipe's glide on any scripted scroll.
     Under a finger and in the glide after it, the refresh waits for the page to rest (ScrollTrigger's own « safe »
     refresh: the scroll's end, the pointer up); the triggers it measures again are those below the reel. At rest,
     with a wheel or the keyboard, and on a return (homeReturn), it is immediate as before; and so it is when the
     stage itself took another height (`resized`): the film measures its plates and the door on that refresh
     (SequenceMotion, refreshReel), and a film left on the old stage lands its picture beside the door. */
  let triggersT = 0, triggersNow = false, byFinger = false;
  const fingerOn = () => { byFinger = true; }, fingerOff = () => { byFinger = false; };
  function queueTriggers(resized = false) {
    window.clearTimeout(triggersT);
    triggersNow ||= resized;
    triggersT = window.setTimeout(() => {
      if (disposed) return;
      const safe = !triggersNow && byFinger && ScrollTrigger.isScrolling();
      triggersNow = false;
      ScrollTrigger.refresh(safe);
    }, 160);
  }
  /* (8 Dec, on an iPhone in Chrome: « l'animation de faire vivre fait le carrousel, et donc la première étape nos
     essentiels, bug au scroll ») The stage is the small viewport: the screen with the browser's bars shown. Safari
     keeps that height while its bars fold (svh). A browser built on a web view that does not tell WebKit the size of
     its bars (Chrome and others on iOS: WebKit bug 279998) resizes the page itself instead, and there svh is the
     screen of the moment. Each fold in the middle of a swipe then gave the stage another height: every mark of the
     reel moved (some eleven screens of them), the page was put back on its place by a scripted scroll under the
     finger, the triggers below were refreshed through a rewind to the top, and the rules for short phones flipped
     (sequence.css): 12 to 16 scripted positions for one round trip of the bars (measured 8 Dec, 672 ↔ 792 px), while
     the film was landing its picture on a door that had just moved.
     So the height is held. The reel reads svh on a probe and writes it, in px, as the unit its stage is built from
     (--svh: home-reel.css, sequence.css, galerie.css, presentation.css, essentiels.css), with the short phones'
     thresholds beside it (data-reel-court). On a phone (touch only, the phone's width), a taller screen of the same
     width, up to a quarter more (the bars folding: ScrollTrigger's own rule, ignoreMobileResize), changes nothing:
     the stage keeps the height of the screen with its bars, and the strip under it takes the stage's ground (solOf),
     as in Safari. A shorter screen, another width, a tablet's or a desk's window: adopted at once, the page kept on
     its place as before.
     (8 Dec, afternoon) The rooms after the reel are built from the same unit (gallery.css, papier.css, offre.css,
     the red room's place over the table in correspondance.css): it is written on the home as well, so they inherit
     it. Left on svh, each fold of the bars gave « Trois études » and « Du papier à l'écran » another height under a
     reader who was past them (measured, 402 × 672 ↔ 792: 480 px then 805 px of page moving under the eye with the
     scroll unchanged, and every trigger down there, measured with the bars shown, out by as much). */
  const mark = (unit: "svh" | "lvh") => {
    const el = document.createElement("div");
    el.setAttribute("aria-hidden", "true");
    el.style.cssText = `position:fixed;left:0;top:0;width:1px;height:100${unit};visibility:hidden;pointer-events:none;contain:strict`;
    root.append(el);
    return el;
  };
  const probe = mark("svh"), probeLarge = mark("lvh");
  let heldHeight = 0, heldWidth = 0;
  function holdViewport() {
    if (disposed) return;
    let seen = probe.getBoundingClientRect().height;
    const width = window.innerWidth;
    if (!(seen > 0)) return;
    const phone = ScrollTrigger.isTouch === 1 && matchMedia("(max-width: 767px)").matches;
    if (heldHeight && width === heldWidth) {
      const grown = seen - heldHeight;
      if (Math.abs(grown) < .05 || (phone && grown > 0 && grown <= .25 * heldHeight)) return;
    } else if (phone && Math.abs(probeLarge.getBoundingClientRect().height - seen) < .5) {
      /* A first reading can find the bars already folded: the home reached by a link from another page (a load
         always shows them). Where svh is the screen of the moment it then says the tall screen, and svh = lvh there
         (the units know nothing of the bars). The screen with its bars was seen before: at the document's load
         (app/layout.tsx, vhBoot: the window's height, whole px) or by an earlier reel. That is the height to hold. */
      const boot = (window as Window & { __mmVh?: { w: number; h: number } }).__mmVh;
      const before = [boot, barsShown].filter((v): v is { w: number; h: number } =>
        !!v && v.w === width && v.h > 300 && seen - v.h > 1 && seen - v.h <= .25 * v.h).map(v => v.h);
      if (before.length) seen = Math.min(...before);
    }
    heldHeight = seen; heldWidth = width;
    if (phone) barsShown = { w: width, h: seen };
    const unit = (seen / 100).toFixed(4) + "px";
    root.style.setProperty("--svh", unit);
    home.style.setProperty("--svh", unit);
    const court = [690, 665].filter(limit => seen <= limit).join(" ");
    if (root.getAttribute("data-reel-court") !== court) root.setAttribute("data-reel-court", court);
  }
  const viewportWatch = new ResizeObserver(holdViewport);
  root.dataset.reel = "on";
  holdViewport();
  viewportWatch.observe(probe);
  measure();
  // A scripted scroll may not dispatch a timely native scroll event on
  // a heavily loaded renderer. Paint the actual offset without doubling work.
  const syncReel = () => { if (last?.absoluteY !== window.scrollY) paint(); };
  /* No pose snap on the home (client review, 5 Dec: « beaucoup trop rapide, on n'a pas le temps de comprendre »; Trello
     « Le mouvement »: « ne jamais interrompre inutilement le défilement… la page restera navigable normalement »).
     The wheel, the trackpad, the finger and the keyboard move the page at the reader's own pace; every sequence of the
     reel is scrubbed by that scroll, in both directions. (The pose snap itself, lib/motion/homeSnap.ts, unmounted since
     then, left the tree on 7 Dec: git keeps it.)
     (7 Dec, evening, « la dynamique du scroll va vite des fois et d'autres non, surtout au carrousel ; il y a des
     conflits de scroll ») Nor a rail on the ring any more: on a phone it took the vertical gesture there from the
     browser (the page at .62 of the finger, no momentum, then a glide of its own to the next card), from the ring's
     first card to the last note of « Nos essentiels », while the film before it and the page after it kept native
     scroll: the scroll changed rules twice under one thumb, and its cancelling touchmove made every swipe near the
     ring wait for the main thread. The ring turns under the native scroll like the rest of the film, and rests on
     each atelier longer on a phone (monde/galerie.ts, detent). (The rail, lib/motion/homeReel.ts until 7 Dec: git.) */
  // a calmer wheel on the home only (the inner pages keep the browser's distance)
  setWheelScale(.8);
  plan.addEventListener("click", bookmarkNote, true);
  window.addEventListener("pointerdown", clearArrival, { passive: true });
  window.addEventListener("keydown", clearArrival);
  window.addEventListener("wheel", clearArrival, { passive: true });
  window.addEventListener("touchstart", clearArrival, { passive: true });
  window.addEventListener("hashchange", clearArrival);
  // (whose scroll it is, for queueTriggers)
  window.addEventListener("touchstart", fingerOn, { passive: true });
  window.addEventListener("wheel", fingerOff, { passive: true });
  window.addEventListener("keydown", fingerOff);
  /* Keyboard (6 Dec, jury « Clavier, accueil »). Outside its phase a layer of the stage is inert (no pointer and no
     focus on what cannot be seen), so a Tab jumped from « La Maison » over the ring and « Nos essentiels » straight to
     the studies, and a Shift+Tab from the studies back over all three. A Tab whose next stop in the document lies in a
     sleeping layer now brings that layer to its pose first (going down its first, going up its last), then focuses its
     first (or last) stop: the layers' own keyboard design takes over from there (the ring travels to the card whose
     index is focused, ← → Home End; a step of the plan brings its own pose; « La Maison » is scrolled to its link). */
  const layers = [hero, ring, plan];
  const TABBABLE = "a[href], button, input, select, textarea, summary, iframe, [tabindex], [contenteditable=\"true\"]";
  const stops = (within: HTMLElement, awake: boolean) => Array.from(within.querySelectorAll<HTMLElement>(TABBABLE)).filter(el => {
    if (el.tabIndex < 0 || (el as HTMLButtonElement).disabled || (el instanceof HTMLInputElement && el.type === "hidden")) return false;
    const asleep = el.closest("[inert]");
    if (asleep && (awake || !layers.includes(asleep as HTMLElement))) return false;
    // shown: a sleeping layer's own hiding does not count (it wakes with its pose); elsewhere visibility counts too
    // (the ring's offers bar stays in the DOM, hidden, while the door frames the card)
    return typeof el.checkVisibility === "function" ? el.checkVisibility({ visibilityProperty: !asleep })
      : el.getClientRects().length > 0 && (!!asleep || getComputedStyle(el).visibility !== "hidden");
  });
  let bridging = 0;
  function bridgeTab(event: KeyboardEvent) {
    if (event.key !== "Tab" || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || !marks || disposed) return;
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || !home.contains(active) || !layers.some(l => l.inert)
        || document.documentElement.hasAttribute("data-menu-open")) return;
    const back = event.shiftKey;
    const all = stops(home, false);
    const at = all.indexOf(active);
    const next = at >= 0 ? all[at + (back ? -1 : 1)]
      : back ? all.filter(el => active.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING).at(-1)
      : all.find(el => active.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
    const layer = next && layers.find(l => l.inert && l.contains(next));
    if (!layer) return; // the browser's own next stop is this one
    const y = layer === ring ? homeCardY(back ? RING - 1 : 0) : layer === plan ? homePlanY(back ? 1 : 0)
      : marks.top + Math.max(0, marks.transferStart - 2);
    if (y === null) return; // no pose to bring (not measured yet): the browser's own Tab
    event.preventDefault();
    scrollToTarget(y, { immediate: true, focus: false });
    paint();
    // two frames: the ring's own card (its rooms asleep or awake) follows the scroll before the stop is chosen
    const token = ++bridging;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (disposed || token !== bridging || layer.inert) return;
      const inside = stops(layer, true);
      (back ? inside.at(-1) : inside[0])?.focus({ preventScroll: layer !== hero });
    }));
  }
  window.addEventListener("keydown", bridgeTab, true);
  // a shift found misplaced: the sheet is the script's again (played distance written on it, from this frame)
  const offShiftLost = onScrollShiftLost(() => { if (disposed) return; sheetShift = null; collectPlayed(); paint(); });
  const resize = new ResizeObserver(queueMeasure);
  for (const el of [stage, studies, contact, home, presentation()]) if (el) resize.observe(el);
  ScrollTrigger.addEventListener("refresh", queueMeasure);
  window.addEventListener("scroll", syncReel, { passive: true });
  window.addEventListener("pageshow", queueMeasure);
  document.fonts.ready.then(() => { if (!disposed) queueMeasure(); });
  return () => {
    disposed = true;
    comeback?.dispose();
    setWheelScale(1);
    resize.disconnect();
    window.clearTimeout(bootLimit);
    window.clearTimeout(triggersT);
    plan.removeEventListener("click", bookmarkNote, true);
    window.removeEventListener("pointerdown", clearArrival);
    window.removeEventListener("keydown", clearArrival);
    window.removeEventListener("wheel", clearArrival);
    window.removeEventListener("touchstart", clearArrival);
    window.removeEventListener("hashchange", clearArrival);
    window.removeEventListener("touchstart", fingerOn);
    window.removeEventListener("wheel", fingerOff);
    window.removeEventListener("keydown", fingerOff);
    viewportWatch.disconnect();
    probe.remove(); probeLarge.remove();
    root.style.removeProperty("--svh");
    home.style.removeProperty("--svh");
    root.removeAttribute("data-reel-court");
    window.removeEventListener("keydown", bridgeTab, true);
    ScrollTrigger.removeEventListener("refresh", queueMeasure);
    window.removeEventListener("scroll", syncReel);
    window.removeEventListener("pageshow", queueMeasure);
    cancelAnimationFrame(raf);
    sheetCheck?.(); sheetCheck = null; offShiftLost();
    const sheet = presentation();
    if (sheet) clearScrollShift(sheet);
    sheetShift = null;
    timeline.kill();
    pageLine.kill();
    last = null; marks = null;
    heroStage?.style.removeProperty("transform");
    stage.style.removeProperty("transform"); leadValue = "";
    stage.removeAttribute("data-spill"); spilling = false;
    stage.style.removeProperty("background-color"); groundValue = "";
    root.style.removeProperty("background-color");
    hero.inert = false; ring.inert = false; plan.inert = false;
    for (const name of ["data-reel", "data-reel-phase", "data-reel-arrival", "data-reel-landed", "data-reel-exit"]) root.removeAttribute(name);
    for (const name of ["run", "exit", "played", "hero-run", "ateliers", "essentiels", "ring"]) root.style.removeProperty("--reel-" + name);
    for (const el of played) el.style.removeProperty("--reel-played");
    played = [];
  };
}
