import { gsap, ScrollTrigger } from "./gsap";
import { offres } from "../offres";
import { landingOf, setWheelScale } from "./scroll";
import { forceHeaderGround } from "./route";
import { horsSelection } from "./hors-selection";

/** The ring's cards on the home: the four ateliers of the Trello (Salons, Digital, Lieux, Lancements). */
const RING = offres.length;
import { claimScroll, onScrollClaim, scrollToTarget } from "./scroll";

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
/** The foot of the stage under a phone's folded toolbars (mountHomeReel solOf): the ring's red band has reached it from
 *  this share of the walk in, the vergé of « Nos essentiels » from this share of the way out (measured 6 Dec, 390 × 844:
 *  .75 → .83 and .14 → .17; between the two, the act's lacquered ribbon crosses the foot). */
const SOL_ENTRY = 0.79, SOL_EXIT = 0.15;

export const homeReelMedia = "(prefers-reduced-motion: no-preference) and (min-height: 501px)";
type Clock = Pick<HomeReelFrame, "hero" | "transfer" | "entry" | "ring" | "exit" | "plan" | "studyEntry" | "paper" | "contact">;
/** A reading pose of the home (px of page): the ring rail's cards and notes, the keyboard's and the resize's marks. */
type HomeStop = { at: number; key: string; kind?: "carousel" };
/** `pre` and `p0`: where the film resumes (px of reel) and at which progress, after the « La Maison » sheet (0 and 0
 *  without it); `filmRun`: px of scroll per unit of film progress. `heroEnd`: where the film ends (px of reel). */
type Marks = { top: number; height: number; pre: number; p0: number; filmRun: number; tail: number; heroEnd: number; transferStart: number;
  entryStart: number; ringStart: number; step: number; lastCard: number; exitEnd: number; planStart: number; release: number };
const listeners = new Set<(frame: HomeReelFrame) => void>();
let last: HomeReelFrame | null = null;
let marks: Marks | null = null;

/** The reading poses of « La Maison »: covering the screen, then every .8 screen down to its foot. */
function introPoses(height: number, pre: number): [number, string][] {
  const out: [number, string][] = [[height, "La Maison"]];
  for (let at = height + .8 * height; at < pre - .12 * height; at += .8 * height) out.push([at, "La Maison"]);
  if (pre - height > .12 * height) out.push([pre, "La Maison"]);
  return out;
}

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
     arrivals (studyEntry, paper, contact) are read on the page itself, never through « la traîne », so the print that
     lands in a study's frame and the paper that becomes a screen stay on the frame and the screen they meet. */
  let pageLine = gsap.timeline({ paused: true });
  let raf = 0;
  let disposed = false;
  let snapStops: HomeStop[] = [];
  // The last note of « Nos essentiels » (from the reel's top): the end of the rail's raccord (mountRingRail).
  let planEnd = 0;
  const position = (el: Element) => el.getBoundingClientRect().top + window.scrollY;
  /* The played distance is written on the few elements that read it (home-reel.css, presentation.css), never on the
     reel: there it was inherited by the whole stage (≈ 900 elements), and each scroll frame paid a full style recalc of
     it (8–10 ms, forced by the next read of scrollY; measured 5 Dec through « Faire vivre »). home-reel.css registers
     it as non-inherited (@property), so a write restyles only its own element. */
  let played: HTMLElement[] = [];
  let playedValue = "";
  /* (6 Dec evening, the still opening) The first screen recedes under « La Maison »: while the sheet rises over it
     (0 → height) the whole stage rises a tenth as fast, in one block (never planes against each other: the pointer
     parallax was taken out for that), and holds until the sheet's rounded corners have passed the top. Under the cover
     it is back at rest, unseen, so the film resumes on a stage in place and the film's measures (relative to this
     stage, the dock read at the transfer) never see it. */
  const heroStage = hero.querySelector<HTMLElement>(".seuil-stage");
  let riseValue = "";
  /* « La traîne » (7 Dec, « l'image vers le carrousel… c'est trop rapide, on comprend pas »). The stage's scene no
     longer jumps with the scroll: its clock (the film, the image's flight, the walk into the ring, the ring, the
     essentials) follows the scroll through a critically damped spring, never overshooting. Read at a reading pace it
     is a few frames behind; a thumb's flick or a spun wheel, which crossed the whole flight in a tenth of a second,
     now shows it at its own pace (over a second: « la traîne bornée », below). The spring is softest from the flight
     to the ring's first card (the densest moment of the film), light on the ring (its own spring: monde/galerie.ts).
     The page is untouched: native scroll, the sheet of « La Maison », the sections' anchors, the stage's own top and
     the gestures' tests stay on the scroll itself. A jump (one frame moving the page more than a screen: a fragment,
     a return, the scrollbar thrown, the keyboard's bridge) is a cut, never a fast-forward.
     « La traîne bornée » (same day, measured 390 × 844): the spring alone still let a 600 px flick fold the room into
     its card in ≈ 60 ms. The passages that tell something now have a top speed: the flight (the copy leaves, the
     room folds into the image, the image flies to the ring's door) lasts at least FLIGHT s, the walk into the ring at
     least WALK s, the ring's exit into « Nos essentiels » at least EXIT s, whatever the gesture; at a reading pace
     the cap is never reached. The pause between flight and walk (« Nos ateliers. », where no scene moves) takes up
     the delay unseen. Past a screen and a half of delay (a long throw) the cap opens by degrees, so the scene neither
     falls further behind nor is ever cut. */
  const TRAIN = { film: 12, arrival: 6.5, ring: 22 };
  const FLIGHT = 1.1, WALK = .8, EXIT = 1.2;
  let sceneY = NaN, sceneV = 0, sceneT = 0, sceneRaf = 0, paintedAt = 0, pageY = NaN;
  const ramp = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  function trainW(at: number) {
    if (!marks) return TRAIN.film;
    const pad = .15 * marks.height;
    const arrival = ramp(marks.transferStart - pad, marks.transferStart, at) * (1 - ramp(marks.ringStart, marks.ringStart + pad, at));
    const ringK = ramp(marks.ringStart, marks.ringStart + pad, at) * (1 - ramp(marks.lastCard, marks.lastCard + pad, at));
    return TRAIN.film + (TRAIN.arrival - TRAIN.film) * arrival + (TRAIN.ring - TRAIN.film) * ringK;
  }
  /** The scene's top speed at `at` (px/s), `lag` px behind the page: the flight's, the walk's and the ring's exit
   *  into « Nos essentiels » (the ring leaves, the relay lights, the first sheet settles); none elsewhere. It is whole
   *  before each passage begins (it comes in over the film's still last frame, the pause's first part, the last
   *  card's pose), so a fast scene is already at that pace when the passage starts. */
  function capAt(at: number, lag: number) {
    if (!marks) return Infinity;
    const m = marks, h = m.height;
    let k = 0, base = Infinity;
    const take = (weight: number, length: number, least: number) => { if (weight > k) { k = weight; base = length / least; } };
    take(ramp(m.transferStart - .25 * h, m.transferStart - .04 * h, at) * (1 - ramp(m.heroEnd, m.heroEnd + .08 * h, at)),
      m.heroEnd - m.transferStart, FLIGHT);
    take(ramp(m.entryStart - .2 * h, m.entryStart - .02 * h, at) * (1 - ramp(m.ringStart, m.ringStart + .08 * h, at)),
      m.ringStart - m.entryStart, WALK);
    take(ramp(m.lastCard - .06 * h, m.lastCard + .02 * h, at) * (1 - ramp(m.exitEnd - .04 * h, m.exitEnd + .06 * h, at)),
      m.exitEnd - m.lastCard, EXIT);
    if (k < .02) return Infinity;
    return base * Math.max(1, (lag / (1.5 * h)) ** 2) / k;
  }
  /** The scene's position for the scroll's `y` (both from the reel's top), one spring step since the last paint. */
  function follow(y: number, now: number) {
    const jump = Number.isFinite(pageY) ? Math.abs(y - pageY) : Infinity;
    pageY = y;
    if (!Number.isFinite(sceneY) || alignReturningCard || !marks || jump > 1.2 * marks.height || Math.abs(y - sceneY) > 4 * marks.height) {
      sceneY = y; sceneV = 0;
    } else {
      const dt = Math.min(.064, Math.max(0, (now - sceneT) / 1000));
      if (dt > 0) {
        // the exact step of a critically damped spring (stable at any frame time: 30 fps, a long frame)
        const w = trainW(sceneY), x = sceneY - y, k = (sceneV + w * x) * dt, e = Math.exp(-w * dt);
        let next = y + (x + k) * e, v = (sceneV - w * k) * e;
        // then the passage's top speed (the spring carries on from it once the scene is within reach again)
        const cap = capAt(sceneY, Math.abs(x));
        if (Math.abs(next - sceneY) > cap * dt) {
          next = sceneY + Math.sign(next - sceneY) * cap * dt;
          v = Math.sign(v) * Math.min(Math.abs(v), cap);
        }
        sceneY = next; sceneV = v;
      }
      if (Math.abs(sceneY - y) < .3 && Math.abs(sceneV) < 6) { sceneY = y; sceneV = 0; }
    }
    sceneT = now;
    return sceneY;
  }
  /** Until the scene has caught up with a page at rest, one paint per frame (never a second one in a scroll's frame). */
  function trainTick(frameAt: number) {
    sceneRaf = 0;
    if (disposed || !marks) return;
    if (paintedAt >= frameAt) {
      if (sceneY !== window.scrollY - marks.top) sceneRaf = requestAnimationFrame(trainTick);
      return;
    }
    paint();
  }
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
  let solValue = "";
  const solOf = (y: number, frame: HomeReelFrame) => {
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
      ":scope > #ateliers, :scope > #essentiels, .reel-room, #carrousel, .seuil-anchor, .seuil-hour, #presentation"));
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
    // (« La traîne »: `ys` is where the scene is, `y` where the page is)
    const now = performance.now();
    const ys = follow(y, now);
    paintedAt = now;
    const playedNow = Math.max(0, Math.min(marks.release, y)).toFixed(2) + "px";
    if (!played.length || !played[0].isConnected) collectPlayed();
    if (playedNow !== playedValue) {
      playedValue = playedNow;
      for (const el of played) el.style.setProperty("--reel-played", playedNow);
    }
    timeline.time(Math.max(0, Math.min(timeline.duration(), ys)), true);
    pageLine.time(Math.max(0, Math.min(pageLine.duration(), y)), true);
    if (heroStage) {
      const riseEnd = marks.height + Math.min(64, (marks.pre - marks.height) / 2);
      const rise = marks.pre > 0 && y > 0 && y < riseEnd ? HERO_RISE * Math.min(y, marks.height) : 0;
      const riseNow = rise >= .5 ? `translate3d(0, ${(-rise).toFixed(1)}px, 0)` : "";
      if (riseNow !== riseValue) { riseValue = riseNow; heroStage.style.transform = riseNow; }
    }
    const phase = ys < marks.transferStart ? "hero" : ys < marks.ringStart ? "arrival"
      : ys <= marks.lastCard ? "ring" : ys < marks.release + marks.height ? "plan" : "after";
    const { transfer, entry, ring: ringP, exit, plan: planP, studyEntry, paper, contact: contactP } = clock;
    const frame: HomeReelFrame = { hero: filmAt(marks, Math.max(0, Math.min(timeline.duration(), ys))), transfer, entry, ring: ringP, exit, plan: planP, studyEntry, paper, contact: contactP, phase, absoluteY: sy, cardStep: marks.step,
      stageTop: y < 0 ? -y : y > marks.release ? marks.release - y : 0,
      cut: marks.pre > 0 && y >= marks.height,
      covered: marks.pre > 0 && y > marks.height + 2 && y < marks.pre - 2,
      sheetTop: marks.pre > 0 ? marks.height - Math.max(0, Math.min(marks.release, y)) : Infinity,
      sheetBottom: marks.pre > 0 ? marks.height + marks.pre - Math.max(0, Math.min(marks.release, y)) : Infinity,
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
    // The ring's rail (mountRingRail) owns a phone's vertical gesture from here: the folio stops panning the page
    // (home-reel.css). Same bounds as the rail's own test, written with every scroll the rail or the snap makes.
    root.toggleAttribute("data-ring-armed", y >= marks.ringStart - 6 && y <= marks.lastCard + 6);
    listeners.forEach(fn => fn(frame));
    // (after the film has drawn this frame: its foot is this frame's)
    const sol = solOf(y, frame);
    if (sol !== solValue) { solValue = sol; root.style.backgroundColor = sol; }
    // the scene has not caught up with the page: the next frames paint it on, without a scroll
    if (ys !== y && !sceneRaf) sceneRaf = requestAnimationFrame(trainTick);
  }
  function measure() {
    raf = 0;
    if (disposed) return;
    const previous = marks;
    const scrolledFrom = window.scrollY;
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
    // still a quarter shorter than the one judged too long; « la traîne » shows the rest at its own pace)
    const tail = Math.round((phone ? .55 : .65) * height);
    const shape = { pre, p0, filmRun, height, tail };
    const heroEnd = Math.round(filmY(shape, 1));
    const transferStart = filmY(shape, TAIL_AT);
    // (review of 6 Dec evening, « ce moment-là est peut-être un peu trop court ») « Nos ateliers. » holds once the
    // card has landed on the ring's door: it was whole for ≈ .18 of a screen only. The flight and the walk keep
    // their lengths (the way above), the hold is read between them.
    const hold = Math.round((phone ? .35 : .40) * height);
    const entryStart = heroEnd + hold;
    const ringStart = entryStart + (phone ? .45 : .55) * height;
    // one card per pose, given the time to be read (client review, 5 Dec: « ralentir le rythme »)
    const step = (phone ? .50 : .60) * height;
    const lastCard = ringStart + (RING - 1) * step;
    const exitEnd = lastCard + .90 * height;
    const planStart = lastCard + .13 * height;
    const release = exitEnd + (phone ? 2.50 : 2.30) * height;
    const top = position(root);
    collectPlayed();
    marks = { top, height, pre, p0, filmRun, tail, heroEnd, transferStart, entryStart, ringStart, step, lastCard, exitEnd, planStart, release };
    root.style.setProperty("--reel-hero-run", filmRun + "px");
    root.style.setProperty("--reel-film-pre", pre + "px");
    root.style.setProperty("--reel-film-p0", String(p0));
    root.style.setProperty("--reel-ateliers", (transferStart + .78 * (heroEnd - transferStart)) + "px");
    root.style.setProperty("--reel-essentiels", (homePlanY(noteArrival)! - top) + "px");
    root.style.setProperty("--reel-ring", (ringStart + (returnCard ?? 0) * step) + "px");
    const run = release.toFixed(2) + "px";
    if (root.style.getPropertyValue("--reel-run") !== run) {
      root.style.setProperty("--reel-run", run);
      // the page below the reel moved: every later trigger (the études' night → day light, the theatre, the
      // numérique) is measured again, or the day rises over « Trois études » while its ivory copy is on screen
      // (seen 5 Dec: the copy of L'empreinte unreadable on porcelain)
      queueTriggers();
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
    // (5 Dec: no « Salons » stop between the film and the ring: the film's last view flies straight into the ring)
    const heroPoses: [number, string][] = [
      [0, "Ouverture"], [.205, "Le relevé"], [.340, "Écouter"], [.543, "Donner forme"],
      [.76, "Faire vivre"],
    ];
    const notes = [.22, .52, .83].map(p => planStart + p * (release - planStart));
    planEnd = notes[notes.length - 1];
    const beats: [number, string, HomeStop["kind"]?][] = [
      ...heroPoses.map(([p, key]): [number, string] => [filmY(shape, p), key]),
      // « La Maison »: the sheet covering the screen, then (a sheet taller than the screen) one reading pose per
      // screen of it, the last one with its foot at the bottom of the screen
      ...(pre ? introPoses(height, pre) : []),
      ...Array.from({ length: RING }, (_, i): [number, string, "carousel"] => [ringStart + i * step + 2, "Atelier " + (i + 1), "carousel"]),
      ...notes.map((at, i): [number, string] => [at, "Essentiels " + (i + 1)]),
      ...(studyBeats.length ? studyBeats : [[studyTop, "Trois études"] as [number, string]]), [paperTop, "Du papier à l’écran"], [contactTop, "Parlons projet"],
    ];
    snapStops = beats.sort(([a], [b]) => a - b).reduce<HomeStop[]>((out, [at, key, kind]) => {
      if (!out.length || (top + at) - out[out.length - 1].at > .10 * height) out.push({ at: top + at, key, kind });
      return out;
    }, []);
    phase("studyEntry", studyTop - height, studyTop - .04 * height, 1, pageLine);
    phase("paper", paperTop - height, paperTop, 1, pageLine);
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
    // (a first measure, or one that moved the page: the scene is placed, not carried there)
    if (!previous || Math.abs(window.scrollY - scrolledFrom) > 1) { sceneY = NaN; sceneV = 0; }
    paint();
  }
  function queueMeasure() { if (!raf) raf = requestAnimationFrame(measure); }
  let triggersT = 0;
  function queueTriggers() {
    window.clearTimeout(triggersT);
    triggersT = window.setTimeout(() => { if (!disposed) ScrollTrigger.refresh(); }, 160);
  }
  root.dataset.reel = "on";
  measure();
  // A scripted scroll may not dispatch a timely native scroll event on
  // a heavily loaded renderer. Paint the actual offset without doubling work.
  const syncReel = () => { if (last?.absoluteY !== window.scrollY) paint(); };
  /* No pose snap on the home (client review, 5 Dec: « beaucoup trop rapide, on n'a pas le temps de comprendre »; Trello
     « Le mouvement »: « ne jamais interrompre inutilement le défilement… la page restera navigable normalement »).
     The wheel, the trackpad, the finger and the keyboard move the page at the reader's own pace; every sequence of the
     reel is scrubbed by that scroll, in both directions. The poses (snapStops) only remain the ring rail's cards on
     phones. (The pose snap itself, lib/motion/homeSnap.ts, unmounted since then, left the tree on 7 Dec: git keeps it.) */
  const unmountSnap = () => {};
  // a calmer wheel on the home only (the inner pages keep the browser's distance)
  setWheelScale(.8);
  const unmountRail = mountRingRail();
  plan.addEventListener("click", bookmarkNote, true);
  window.addEventListener("pointerdown", clearArrival, { passive: true });
  window.addEventListener("keydown", clearArrival);
  window.addEventListener("wheel", clearArrival, { passive: true });
  window.addEventListener("touchstart", clearArrival, { passive: true });
  window.addEventListener("hashchange", clearArrival);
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
  const resize = new ResizeObserver(queueMeasure);
  for (const el of [stage, studies, contact, home, presentation()]) if (el) resize.observe(el);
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
    const onMove = (e: TouchEvent) => {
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
      // (7 Dec) settled by the jump's own scroll event, still before this frame is drawn: the scrubs and the reel ran
      // twice per move on a small phone (here, then again on that event, with a forced style pass between them)
      scrollToTarget(f.from - dy * .62, { immediate: true, focus: false, settle: "scroll" });
    };
    /* (7 Dec, « les animations sur mobile saccadent » on small phones) A touchmove listener that may cancel makes the
       browser ask the main thread before it moves the page under a finger, and this one sat on the whole home: every
       swipe through the film waited behind its frames. The cancelling listener is held only near the rail (a screen
       and a half before the ring, as much after the last note: there before a finger can reach it, the rail's own
       bounds unchanged), never on a desktop, and never dropped during a gesture. */
    let held = false;
    const holdMoves = (on: boolean) => {
      if (on === held) return;
      held = on;
      if (on) window.addEventListener("touchmove", onMove, { passive: false });
      else window.removeEventListener("touchmove", onMove);
    };
    const nearRail = (frame: HomeReelFrame) => {
      const near = !!marks && phoneTouch.matches && frame.absoluteY - marks.top >= marks.ringStart - 1.5 * marks.height
        && frame.absoluteY - marks.top <= planEnd + 1.5 * marks.height;
      if (near || !finger) holdMoves(near);
    };
    listeners.add(nearRail);
    if (last) nearRail(last);
    window.addEventListener("touchend", release, { passive: true, signal: ac.signal });
    window.addEventListener("touchcancel", () => { finger = null; stop(); }, { passive: true, signal: ac.signal });
    window.addEventListener("click", e => {
      if (!quietClick || !e.detail) return; // (a keyboard click, detail 0, is never the finger's)
      const moved = performance.now() < quietClick;
      quietClick = 0;
      if (moved) { e.preventDefault(); e.stopPropagation(); }
    }, { capture: true, signal: ac.signal });
    const offClaim = onScrollClaim(owner => { if (owner !== "ring-rail") { finger = null; stop(); } });
    return () => { ac.abort(); offClaim(); stop(); listeners.delete(nearRail); holdMoves(false); };
  }
  return () => {
    disposed = true;
    comeback?.dispose();
    unmountSnap();
    setWheelScale(1);
    unmountRail();
    resize.disconnect();
    window.clearTimeout(bootLimit);
    window.clearTimeout(triggersT);
    plan.removeEventListener("click", bookmarkNote, true);
    window.removeEventListener("pointerdown", clearArrival);
    window.removeEventListener("keydown", clearArrival);
    window.removeEventListener("wheel", clearArrival);
    window.removeEventListener("touchstart", clearArrival);
    window.removeEventListener("hashchange", clearArrival);
    window.removeEventListener("keydown", bridgeTab, true);
    ScrollTrigger.removeEventListener("refresh", queueMeasure);
    window.removeEventListener("scroll", syncReel);
    window.removeEventListener("pageshow", queueMeasure);
    cancelAnimationFrame(raf);
    cancelAnimationFrame(sceneRaf); sceneRaf = 0;
    timeline.kill();
    pageLine.kill();
    last = null; marks = null;
    heroStage?.style.removeProperty("transform");
    stage.removeAttribute("data-spill"); spilling = false;
    root.style.removeProperty("background-color");
    hero.inert = false; ring.inert = false; plan.inert = false;
    for (const name of ["data-reel", "data-reel-phase", "data-reel-arrival", "data-reel-landed", "data-reel-exit", "data-ring-armed"]) root.removeAttribute(name);
    for (const name of ["run", "exit", "played", "hero-run", "ateliers", "essentiels", "ring"]) root.style.removeProperty("--reel-" + name);
    for (const el of played) el.style.removeProperty("--reel-played");
    played = [];
  };
}
