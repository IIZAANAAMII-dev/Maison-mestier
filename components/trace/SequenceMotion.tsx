"use client";
// The stand film's engine (owner: seuil · direction §4.2, §9.13.1, §9.15, §9.16, lead note 1).
// One ScrollTrigger on the track (sticky stage, scrub: true on the house smoother) gives p ∈ [0, 1]; one ticker writes
// the planes with explicit values (the depth engine's « pin » mode, done here because every value is choreographed),
// the pointer drift (fine pointers, translation only, ≤ 4 px), « le souffle des plans », and « Le relevé »:
//   hero (the rouge plates, the LCP) → the scan front: the photograph lifts into its points (« Le monde », WebGL) and the
//   red room dims to the night → « Un projet, trois gestes. » → 01 Écouter (the survey of the hall) → the survey
//   condenses, in place, onto the stand's edges → 02 Donner forme (the drawing and its measured cotes) → the house fold
//   raises the day → 03 Faire vivre (the built stand develops from its points, on the drawing's pixels) → from p .80
//   « Le stand tourne » and « Replier ».
// The camera never makes a round trip (client review, §9.21 A): the world's camera is the hero's, still; the film's one
// move is this stage's frame, a slow pull-back and slide from the full stage to the stand's place beside the copy, and
// on into the first card of the ateliers. The stand's apparent size never grows (the scales below only step down).
// The film plays in letterbox from the dissolve's end to « Faire vivre », then again while « Replier » folds it into
// the ring (components/trace/passages: CinemaBars reads this stage's progress; the header's ground goes through its
// arbiter, and the shortcut « Aller aux ateliers » moves to the bottom bar's credit line while the bars are in).
// Without the world (a gate, ?monde=0, a lost context, slow frames, data late) the same beats play on the plates.
// Copy: one block at a time, lines rising from masks on their own clock; the next enters when the previous has left.
// « Replier »: beside the stand that folds away, its measured plan draws itself on the porcelain page (PlanDuStand,
// a house drawing scrubbed here through its pilot), so the frame keeps a subject until « Huit ateliers. » arrives.
import { useEffect, useRef } from "react";
import { StandEnPlan } from "../dessins/StandEnPlan";
import type { Pilote } from "../dessins/anime";
import { MQ, ScrollTrigger, gsap, insetFromRect, lineDelays, onRepos, scrollToTarget, splitText, whenIntroDone } from "../../lib/motion";
import { cinemaLevel, headerGround } from "./passages/cinema";
import { mountReplier, type Replier } from "./hero/replier";
import { TURN, about, applyRect, compose, coverInto, fitInto, lerpAffine, mix, placeIn, span, win, type Affine, type Rect } from "./seuil/film";
import { ANCHORS_RELEVE, REPLI, SCORE, buildAt, chapterAt, copyAt, riseAt, surveyAt, sv, type Orientation } from "./monde/score";
import { isMondeFallback, mondeCapable, onMondeState, setMondeState } from "./monde/gate";
import { homeHeroY, readHomeReel, subscribeHomeReel, usesHomeReel } from "../../lib/motion/homeReel";
import { horsSelection } from "../../lib/motion/hors-selection";
import { makeMatiere, readStrips } from "./seuil/matiere";
import type { Monde, StageHandle } from "./monde/monde";
import type { Releve, ReleveInput } from "./monde/releve";

type Box4 = [number, number, number, number];
type Geo = {
  crown: number; sb: Box4; sc: [number, number]; ct: [number, number]; frame: [number, number];
  useful?: { x: number; y: number; w: number; h: number }; sbEnd?: Box4; sbTurn?: Box4; land?: Box4;
};
type FilmData = {
  l: Geo; p: Geo; base: string; releve: string;
  ok: Record<"jour" | "trait" | "bati" | "avant" | "dock" | "releve", boolean>;
  orbit: { l: boolean; p: boolean };
};
const PORTRAIT = "(max-aspect-ratio: 4/5)";
const FILM = "(prefers-reduced-motion: no-preference) and (min-height: 501px)";
/** Phones, and tablets held upright: the stand and the copy live on two floors (direction §4.2.4). */
const FLOORS = "(max-width: 767px), (max-width: 1023px) and (orientation: portrait)";
const IDENT: Affine = { s: 1, x: 0, y: 0 };

/** The plan of the stand, drawn during « Replier » (one home, one drawing: the film reaches its pilot here). Ink only:
 *  the red of the frame is the lacquer of the stand itself. Mounted by Sequence.tsx in the track, under the stage. */
const planPilote: { current: Pilote | null } = { current: null };
export function PlanDuStand() {
  return <StandEnPlan progress={0} pilote={planPilote} tone="ink"/>;
}

export default function SequenceMotion() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const section = marker.current?.closest<HTMLElement>("section#seuil");
    if (!section) return;
    section.setAttribute("data-motion", "");
    const filmMQ = window.matchMedia(FILM);
    let teardown: (() => void) | null = null;
    const apply = () => {
      teardown?.();
      teardown = null;
      section.toggleAttribute("data-film", filmMQ.matches);
      teardown = filmMQ.matches ? film(section) : stillAnchors(section);
      ScrollTrigger.refresh();
    };
    if (filmMQ.matches && !section.hasAttribute("data-film")) section.setAttribute("data-film", "");
    teardown = filmMQ.matches ? film(section) : stillAnchors(section);
    filmMQ.addEventListener("change", apply);
    return () => { filmMQ.removeEventListener("change", apply); teardown?.(); };
  }, []);

  return <span ref={marker} hidden/>;
}

/* (6 Dec, back to the home: the title stood 0.2–0.5 s on the bare laque, then the stand popped in on one frame, its
   image decoded again for the screen) The hero's plates arrive in a glide, never in a pop. A loaded plate is the
   stylesheet's (sequence.css `seuil-arrive`: drawn unseen from the first paint, it glides in after a decode's usual
   time). One still loading is held here, barely drawn, and fades in two frames after its decode. Resolves once both
   are in (2.5 s at most + the fade): the heavy imports wait for it, so they never hold the main thread mid-reveal. */
function arrive(plates: (HTMLElement | null)[], signal: AbortSignal): Promise<void> {
  const jobs: Promise<void>[] = [];
  for (const pl of plates) {
    const im = pl?.querySelector<HTMLImageElement>("img");
    if (!pl || !im) continue;
    if (im.complete) {
      // the stylesheet's glide (its own clock, from the first paint: done by ~0.6 s). Once over it is taken off: a
      // finished animation that still holds the image would keep it on a layer of its own under the film's masks.
      jobs.push(new Promise<void>(done => {
        let over = false;
        const end = () => { if (over) return; over = true; if (!signal.aborted) pl.setAttribute("data-arrived", ""); done(); };
        im.addEventListener("animationend", end, { once: true, signal });
        window.setTimeout(end, 900);
      }));
      continue;
    }
    pl.removeAttribute("data-arrived");
    pl.setAttribute("data-arrive", "");
    jobs.push(new Promise<void>(done => {
      let settled = false;
      const show = () => {
        if (settled) return;
        settled = true;
        if (!signal.aborted) pl.setAttribute("data-arrive", "in");
        window.setTimeout(() => {
          if (!signal.aborted) { pl.removeAttribute("data-arrive"); pl.setAttribute("data-arrived", ""); }
          done();
        }, 560);
      };
      im.decode().then(() => requestAnimationFrame(() => requestAnimationFrame(show)), show);
      window.setTimeout(show, 2500);
    }));
  }
  return Promise.all(jobs).then(() => {});
}

/* Static mode (reduced motion, a phone on its side): the fil's three gestures lead to their stills, not to the hero
   (the anchors sit at the film's beats only in film mode). Offsets are measured on resize, never on scroll. */
function stillAnchors(section: HTMLElement): () => void {
  const rows = Array.from(section.querySelectorAll<HTMLElement>(".seuil-stills-row"));
  const pairs = (["ecouter", "maison", "montage"] as const)
    .map((id, i) => [section.querySelector<HTMLElement>("#" + id), rows[i]] as const)
    .filter((p): p is readonly [HTMLElement, HTMLElement] => !!p[0] && !!p[1]);
  const place = () => {
    for (const [anchor, row] of pairs) {
      const top = (anchor.offsetParent ?? section).getBoundingClientRect().top;
      anchor.style.top = Math.round(row.getBoundingClientRect().top - top) + "px";
    }
  };
  const ro = new ResizeObserver(place);
  ro.observe(section);
  place();
  return () => { ro.disconnect(); for (const [anchor] of pairs) anchor.style.removeProperty("top"); };
}

/* ─────────────────────────────────────────────────────────────────────────────────────────────────────────── */

function film(section: HTMLElement): () => void {
  const data = JSON.parse(section.getAttribute("data-film-data") || "{}") as FilmData;
  const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = section) => r.querySelector<T>(s);
  const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = section) => Array.from(r.querySelectorAll<T>(s));
  const track_ = $(".seuil-track")!, stage = $(".seuil-stage")!, win_ = $(".seuil-window")!, zoomEl = $(".seuil-zoom")!;
  const plane = { fond: $(".seuil-plane--fond")!, mast: $(".seuil-plane--mast")!, sujet: $(".seuil-plane--sujet")!, avant: $(".seuil-plane--avant") };
  const drift = {
    fond: $(".seuil-drift", plane.fond)!, mast: $(".seuil-drift", plane.mast)!, sujet: $(".seuil-drift", plane.sujet)!,
    avant: plane.avant ? $(".seuil-drift", plane.avant) : null,
  };
  const frameFond = $(".seuil-frame--fond")!;
  const pic = (scope: HTMLElement, name: string, cls?: string) => $<HTMLElement>(cls ? `.${cls}` : `[data-plate="${name}"]`, scope);
  const fond = { rouge: pic(plane.fond, "rouge-fond"), jour: pic(plane.fond, "jour-fond") };
  const glowEl = $(".seuil-fold-glow");
  const sujet = {
    rouge: pic(plane.sujet, "rouge-sujet"), traitNuit: pic(plane.sujet, "", "seuil-plate--trait-nuit"),
    trait: pic(plane.sujet, "", "seuil-plate--trait"), bati: pic(plane.sujet, "bati-sujet"),
  };
  const rougeImg = sujet.rouge ? $<HTMLImageElement>("img", sujet.rouge) : null;
  const materialCanvas = $<HTMLCanvasElement>(".seuil-matiere");
  let material: ReturnType<typeof makeMatiere> = null;
  const sheen = $(".seuil-sheen", plane.sujet), sheenBand = sheen ? $("i", sheen) : null;
  const lights = $(".seuil-lights", plane.sujet);
  const allume = $(".seuil-allume", plane.sujet);
  const canvas = $<HTMLCanvasElement>(".seuil-turn"), dockPic = $(".seuil-dock");
  const dockImg = dockPic ? $<HTMLImageElement>("img", dockPic) : null;
  const scanBox = $(".seuil-scan")!;
  const gallery = document.querySelector<HTMLElement>(".gx");
  const shared = usesHomeReel(section);
  const door = shared ? gallery?.querySelector<HTMLElement>(".gx-door") : null;
  const receiver = shared ? gallery?.querySelector<HTMLElement>("[data-dock-frame]") : null;
  section.toggleAttribute("data-reel-hero", shared);
  let reelFrame = shared ? readHomeReel() : null;
  const heroBox = $(".seuil-hero")!, cue = $(".seuil-cue")!, acteM = $(".seuil-acte--m");
  const titleBox = $(".seuil-title")!, column = $(".seuil-column")!, floorEl = $(".seuil-floor");
  const steps = $$(".seuil-step");
  /** The copy that turns ink as the day passes behind it: each line of the column on its own (desktop). */
  const toneEls = $$<HTMLElement>(".seuil-gestes, .seuil-step > *");
  let toneAt: { el: HTMLElement; x: number; y: number }[] = [];
  // (6 Dec, contrast while the fold crosses a paragraph) each word of the gestures' lines takes the tone behind it
  let wordAt: { el: HTMLElement; x: number; y: number }[] = [], wordsToned = false;
  let floorTop = 0;
  const numerals = $$("li", $(".seuil-gestes")!);
  const annotsL = $(".seuil-annots--l")!, annotsP = $(".seuil-annots--p")!, annotsM = $(".seuil-annots--monde")!;
  const annotsMEls = $$<HTMLElement>(".mmg-annot", annotsM);
  const shortcut = $(".seuil-shortcut");
  const planBox = $(".seuil-plan");
  // (the film's frame-by-frame targets that hold no text of their own leave the selection rule: lib/motion/hors-selection.ts)
  horsSelection([zoomEl, ...Object.values(plane), ...Object.values(drift), ...Object.values(fond), ...Object.values(sujet), glowEl,
    sheenBand, allume, planBox, floorEl, door, ...steps, ...numerals, annotsL, annotsP, annotsM, ...annotsMEls]);

  const mq = {
    floors: window.matchMedia(FLOORS), mobile: window.matchMedia(MQ.mobile), portrait: window.matchMedia(PORTRAIT), fine: window.matchMedia(MQ.fine),
  };
  const nav = navigator as Navigator & { deviceMemory?: number };
  const weak = (nav.deviceMemory ?? 8) <= 2;
  const glide = gsap.parseEase("mm-glide");
  const ac = new AbortController();
  const on = (t: EventTarget, type: string, fn: EventListener, o: AddEventListenerOptions = {}) => t.addEventListener(type, fn, { ...o, signal: ac.signal });

  /* ── Loading: the first screen is in the HTML; the rest arrives after the intro, in the order of the film ─── */
  const ready = new Set<string>(["rouge-fond", "rouge-sujet"]);
  const heroArrived = arrive([fond.rouge, sujet.rouge], ac.signal);
  if (sheen) {
    const url = getComputedStyle(sheen).getPropertyValue(mq.portrait.matches ? "--laque-p" : "--laque-l").trim().replace(/^url\(["']?|["']?\)$/g, "");
    if (url) { const im = new Image(); im.src = url; im.decode().then(() => { ready.add("laque"); dirty = true; }, () => {}); }
  }
  const loading = new Map<string, Promise<void>>();
  function load(name: string, pictureEl: HTMLElement | null): Promise<void> {
    if (!pictureEl) return Promise.resolve();
    const existing = loading.get(name);
    if (existing) return existing;
    const job = (async () => {
      pictureEl.querySelectorAll<HTMLSourceElement>("source[data-srcset]").forEach(s => { s.srcset = s.dataset.srcset!; s.removeAttribute("data-srcset"); });
      const img = pictureEl.querySelector<HTMLImageElement>("img");
      if (!img) return;
      if (img.dataset.src) { img.src = img.dataset.src; img.removeAttribute("data-src"); }
      try { await img.decode(); ready.add(name); } catch { /* missing: the film skips this layer */ }
      dirty = true;
    })();
    loading.set(name, job);
    return job;
  }
  /** The plates of the plate film's drawing: only when the world is not drawing it. */
  const loadTrait = () => Promise.all([load("trait-nuit", sujet.traitNuit), load("trait", sujet.trait)]);
  const portraitFilm = () => mq.mobile.matches && mq.portrait.matches;
  let preparing = false;
  let materialPortrait: boolean | null = null;
  async function prepareMaterial() {
    const upright = portraitFilm();
    if ((material && materialPortrait === upright) || preparing || !materialCanvas || !rougeImg || !sujet.traitNuit) return;
    preparing = true;
    try {
      await Promise.all([rougeImg.decode(), loadTrait()]);
      const ink = sujet.traitNuit.querySelector("img");
      if (ac.signal.aborted || !ink?.naturalWidth) return;
      const isPortrait = rougeImg.naturalWidth < rougeImg.naturalHeight;
      if (isPortrait !== (ink.naturalWidth < ink.naturalHeight)) return;
      // the strips are cropped and scaled first, away from the main thread where the engine can (matiere.ts readStrips)
      const strips = await readStrips(rougeImg, ink, isPortrait);
      if (ac.signal.aborted) return;
      material = makeMatiere(materialCanvas, rougeImg, ink, isPortrait, strips);
      materialPortrait = upright;
      dirty = true;
    } catch { /* A failed image or a refused 2D context leaves the registered plates in place. */ }
    finally { preparing = false; }
  }
  async function loadAll() {
    const seq: [string, HTMLElement | null][] = [
      ["jour-fond", fond.jour], ["bati-sujet", sujet.bati], ["avant", mq.floors.matches ? null : $("picture", plane.avant ?? section)],
    ];
    for (const [name, el] of seq) { if (ac.signal.aborted) return; await load(name, el); if (name === "bati-sujet") giveBuildPlate(); }
    if (!data.ok.releve || !mondeCapable().ok) await loadTrait();
    turnStart();
    if (dockPic && !shared) await load("dock", dockPic);
  }

  /* ── « Le monde »: the survey (lazy: three and the world in one chunk, after the intro and an idle moment) ─── */
  let monde: Monde | null = null, releve: Releve | null = null, stageH: StageHandle | null = null;
  /** « Faire vivre » develops from its points: they take the built photograph's colours (§9.17). */
  const giveBuildPlate = () => { const im = sujet.bati?.querySelector<HTMLImageElement>("img"); if (im && releve && ready.has("bati-sujet")) releve.setBuildPlate(im); };
  let releveO: Orientation | null = null, releveAbort: AbortController | null = null;
  /** The world draws this visit's passage only once armed: at a moment where the swap is invisible (before the front
   *  starts, or after the passage). Data that arrives late never pops the survey in mid-beat. */
  let armed = false;
  const worldOn = () => !portraitFilm() && armed && !!releve?.isReady && !isMondeFallback();
  const safe = (q: number) => q < SCORE.front[0] - 0.004 || q >= 0.8;
  // (the world outlives this component on a client-side route: every hook into it is withdrawn on teardown)
  let offFallback: (() => void) | null = null;
  async function startWorld() {
    if (portraitFilm()) { void prepareMaterial(); return; }
    const cap = mondeCapable();
    if (!data.ok.releve || !cap.ok) { setMondeState("off", cap.ok ? "data-late" : cap.reason); onMondeFallback(); return; }
    try {
      const [{ getMonde }, { mountReleve }] = await Promise.all([import("./monde/monde"), import("./monde/releve")]);
      if (ac.signal.aborted) return;
      monde = await getMonde();
      if (!monde || ac.signal.aborted) { onMondeFallback(); return; }
      stageH = monde.mountStage(scanBox, "releve");
      if (active && (!shared || p < .8)) stageH.activate();
      offFallback = monde.onFallback(() => onMondeFallback());
      await mountWorld(mountReleve);
    } catch (err) {
      console.warn("[seuil] the plates hold the film", err);
      onMondeFallback();
    }
  }
  async function mountWorld(mountReleve?: typeof import("./monde/releve").mountReleve) {
    if (!monde || monde.isFallback) return;
    const mr = mountReleve ?? (await import("./monde/releve")).mountReleve;
    const o: Orientation = mq.portrait.matches ? "p" : "l";
    if (releve && releveO === o) return;
    releveAbort?.abort(); releve?.dispose(); releve = null; armed = false;
    const ctrl = new AbortController();
    releveAbort = ctrl;
    releveO = o;
    if (rougeImg && !rougeImg.complete) await rougeImg.decode().catch(() => {});
    const r = await mr(monde, { orientation: o, base: data.releve, plate: rougeImg, phone: mq.floors.matches, signal: ctrl.signal });
    if (ctrl.signal.aborted) { r.dispose(); return; }
    releve = r;
    try { await r.ready; } catch { onMondeFallback(); return; }
    if (ctrl.signal.aborted) return;
    // (6 Dec) its programs are linked off the main thread before its first frame (KHR_parallel_shader_compile): a
    // first frame that waits for them froze the first wheel notches 200–460 ms (prod build, cold browser)
    const w = monde;
    if (w && !w.isFallback) await w.renderer.compileAsync(w.scene, w.camera).catch(() => {});
    if (ctrl.signal.aborted) return;
    giveBuildPlate();
    if (safe(p)) armed = true;
    dirty = true;
  }
  function onMondeFallback() {
    armed = false;
    releveAbort?.abort(); releve = null;
    section.setAttribute("data-plates", "");
    void loadTrait();
    dirty = true;
  }
  const offMonde = onMondeState((s) => { if (s === "off" || s === "fallback") onMondeFallback(); });

  /* ── « Le stand tourne » (lead note 1): turntable frames in the sujet plane ──────────────────────────────── */
  let seq: Replier | null = null, seqOrientation: "l" | "p" | null = null, seqReady = false, seqAbort: AbortController | null = null;
  function turnStart() {
    const o = mq.portrait.matches ? "p" : "l";
    if (weak || !canvas || !data.orbit?.[o]) return;
    if (seqOrientation === o && seq) { seq.start(); return; }
    seqAbort?.abort();
    seq = null; seqReady = false; turnArmed = false; seqOrientation = o;
    const ctrl = new AbortController();
    seqAbort = ctrl;
    mountReplier(canvas, { orientation: o, base: data.base, signal: ctrl.signal }).then(s => {
      if (ctrl.signal.aborted) { s.dispose(); return; }
      seq = s;
      s.start();
      s.ready.then(() => { if (!ctrl.signal.aborted) { seqReady = true; dirty = true; } });
    }).catch(() => { /* no turn: the built plate folds instead */ });
  }

  /* ── Metrics (on refresh, never per frame) ─────────────────────────────────────────────────────────── */
  let W = 1, H = 1, k = 1, FR: Rect = { x: 0, y: 0, w: 1, h: 1 };
  let geo: Geo = data.l, floors = false, mobile = false, portrait = false, head = 72;
  let dockRect: Rect | null = null, dockTarget: HTMLElement | null = null, cardDock = false;
  let SC = { x: 0, y: 0 }, SB: Rect = FR, SBend: Rect = FR, SBturn: Rect = FR;
  let F: Affine = IDENT, Atitle: Affine = IDENT, Atop: Affine = IDENT, Asurvey: Affine = IDENT;
  let copyRight = 0, cutY = 0, shortcutY = 0;
  const pt = (x: number, y: number) => ({ x: FR.x + k * x, y: FR.y + k * y });
  const rectOf = (b: Box4) => { const a = pt(b[0], b[1]), c = pt(b[2], b[3]); return { x: a.x, y: a.y, w: c.x - a.x, h: c.y - a.y }; };
  /** Scale s about the stand's centre, then move it so its box spans [top, …] (centred horizontally at cx). */
  const placeStand = (s: number, top: number, cx = SC.x): Affine => {
    const m = about(s, SC.x, SC.y);
    const r = applyRect(m, SB);
    return { s: m.s, x: m.x + (cx - (r.x + r.w / 2)), y: m.y + (top - r.y) };
  };
  /** P0 (audit A1, 4 Dec 2026): on phones, Chromium left this window without a layout box (display: block, no client
   *  rect) once the reel had re-laid its ancestors. Every plate and the H1 live in it: the frame then measured 0 × 0,
   *  `cover` pushed the room off screen and the first screen showed only the paper. A display flip rebuilds that one
   *  box (verified: 0 rect before, the full stage after). Returns true when it had to repair. */
  function restoreWindowBox() {
    if (win_.getClientRects().length || !stage.getClientRects().length) return false;
    win_.style.display = "none";
    void win_.offsetWidth;
    win_.style.removeProperty("display");
    return true;
  }
  function measure() {
    restoreWindowBox();
    floors = mq.floors.matches;
    mobile = mq.mobile.matches;
    portrait = mq.portrait.matches;
    geo = portrait ? data.p : data.l;
    // the stand's lights (« Faire vivre »): a warm pool around the built stand's box, in the plate's own %
    if (allume) {
      const [x0, y0, x1, y1] = geo.sb, [fw, fh] = geo.frame, w = x1 - x0, h = y1 - y0;
      Object.assign(allume.style, { left: `${((x0 - w * .3) / fw) * 100}%`, top: `${((y0 - h * .25) / fh) * 100}%`,
        width: `${((w * 1.6) / fw) * 100}%`, height: `${((h * 1.4) / fh) * 100}%` });
    }
    head = mobile ? 56 : 72;
    W = stage.clientWidth || window.innerWidth;
    H = stage.clientHeight || window.innerHeight;
    // measured at rest: without the planes' transforms, nor the intro's counter-zoom (restored on the same task)
    const keep = [plane.fond.style.transform, drift.fond.style.transform, zoomEl.style.transform];
    plane.fond.style.transform = ""; drift.fond.style.transform = ""; zoomEl.style.transform = "none";
    const s = stage.getBoundingClientRect(), f = frameFond.getBoundingClientRect();
    plane.fond.style.transform = keep[0]; drift.fond.style.transform = keep[1]; zoomEl.style.transform = keep[2];
    FR = { x: f.left - s.left, y: f.top - s.top, w: f.width, h: f.height };
    k = FR.w / geo.frame[0];
    SC = pt(geo.sc[0], geo.sc[1]);
    SB = rectOf(geo.sb);
    SBend = geo.sbEnd ? rectOf(geo.sbEnd) : SB;
    SBturn = geo.sbTurn ? rectOf(geo.sbTurn) : SB;
    const col = column.getBoundingClientRect(), tb = titleBox.getBoundingClientRect();
    copyRight = floors ? 0 : col.right - s.left + 24;
    floorTop = floorEl && floors ? floorEl.getBoundingClientRect().top - s.top : H * 0.5;
    toneAt = toneEls.map(el => { const b = el.getBoundingClientRect(); return { el, x: b.left - s.left + 24, y: b.top - s.top + b.height / 2 }; });
    wordAt = $$<HTMLElement>(".seuil-step :is(.seuil-thread, .seuil-step-p) .mm-w", column).map(el => {
      const b = el.getBoundingClientRect(); return { el, x: b.left - s.left + b.width / 2, y: b.top - s.top + b.height / 2 };
    });
    const sc = shortcut?.getBoundingClientRect();
    shortcutY = sc ? sc.top - s.top + sc.height / 2 : H;
    cutY = head + 16;
    // « Un projet, trois gestes. »: the stand steps down and back under the title (text never on the subject)
    const titleBottom = tb.top - s.top + titleContentBottom();
    const bottomMax = floors ? H - 72 : H - 64;
    // (§9.21 A: the three placements only ever step down in scale, sT ≥ sTop, sSv ≥ F: the stand never grows)
    const sT = Math.max(0.5, Math.min(floors ? 0.92 : 0.88, (bottomMax - titleBottom - 24) / SB.h));
    Atitle = placeStand(sT, titleBottom + 24 + (floors ? 8 : 16));
    // phones: « Écouter » lifts the stand into the top floor (the copy lives on the bottom floor, whose top edge is
    // set in the stylesheet: the stand's floor ends a little under it, inside the scrim's soft edge)
    const split = floors ? floorTop + H * 0.02 : H * 0.52;
    const band = { top: head + 20, bottom: split - 12 };
    const sTop = Math.min(sT, 0.95, (band.bottom - band.top) / SB.h);
    Atop = placeStand(sTop, band.top + Math.max(0, (band.bottom - band.top - SB.h * sTop) / 2));
    // desktop: « Écouter » sets the stand right of the column, the hall's floor opening in front of it
    const sSv = Math.min(sT, 0.92, ((W - copyRight - 48) * 0.92) / SB.w);
    Asurvey = placeStand(sSv, H * 0.3, copyRight + (W - copyRight) * 0.5);
    // « Faire vivre »: the stand whole and clear of the copy. Desktop: beside the column, under the header, above the
    // shortcut. Two floors: the top floor, the copy below.
    let region: Rect;
    // (phones: room on the left for « 3,14 m », which sits left of its line)
    if (floors) region = { x: 60, y: head + 12, w: W - 76, h: split - 16 - head - 12 };
    else {
      const x0 = col.right - s.left + Math.max(32, W * 0.03), x1 = W - Math.max(24, W * 0.04);
      region = { x: x0, y: head + 24, w: x1 - x0, h: H - 104 - head - 24 };
    }
    F = placeIn(SBturn, region, floors ? sTop : sSv);
    annotsM.style.setProperty("--plate-w", String(W));
    annotsM.style.setProperty("--plate-h", String(H));
    measureDock();
    measurePlan();
  }
  /** « Replier »: the plan rides up with the page just above the ateliers' head (thread, title, chapeau), which it
   *  must never meet: `planFoot` is its foot at the landing, from that head's own place. `clearX` is the right edge
   *  of what the window's leading edge must have passed before the ateliers' copy may rise (desktop). `planSafe`:
   *  under this line (the letterbox's top bar, the header) its labels have left. */
  let clearX = 0, planFoot = 0, planH = 0, planSafe = 0;
  function measurePlan() {
    const gx = document.querySelector<HTMLElement>('[data-section="ateliers"]');
    const gHead = gx?.querySelector<HTMLElement>(".gx-head"), gStage = gx?.querySelector<HTMLElement>(".gx-stage");
    clearX = 0;
    planFoot = H * 0.12;
    if (gHead && gStage && gHead.getClientRects().length) {
      const hb = gHead.getBoundingClientRect(), sb = gStage.getBoundingClientRect();
      // (the head's first line of text, not its box: the thread's own top)
      const first = gHead.firstElementChild?.getBoundingClientRect() ?? hb;
      planFoot = first.top - sb.top - (cardDock ? 40 : Math.max(56, H * 0.08));
      clearX = hb.right - sb.left + 24;
    }
    planH = planBox?.offsetHeight ?? 0;
    // the letterbox's bar (cinema.css --cine-h) or the header, whichever comes lower
    const bar = mobile || portrait ? Math.max(0.05 * H, 32) : Math.min(0.11 * H, Math.max(0.09 * H, (H - W / 2.2) / 2));
    planSafe = Math.max(bar, head) + 8;
  }
  /** The title block's own content height (it is a centred box: the lines' bottom, not the box's). */
  function titleContentBottom() {
    const kids = Array.from(titleBox.children) as HTMLElement[];
    const top = titleBox.getBoundingClientRect().top;
    return kids.reduce((m, el) => Math.max(m, el.getBoundingClientRect().bottom - top), 0);
  }
  let mobileDockSrc = "";
  function syncDockImage() {
    const frame = gallery?.querySelector<HTMLElement>("[data-dock-frame]");
    const next = frame?.dataset.src;
    const source = dockPic?.querySelector("source");
    if (next && source && mobileDockSrc !== next) {
      mobileDockSrc = next;
      source.removeAttribute("data-srcset");
      source.srcset = next;
    }
  }
  on(window, "mm:gallerycard", () => { syncDockImage(); dirty = true; });
  function measureDock() {
    if (shared && door) {
      // Read the stationary slot, never the transformed door. Both stages share
      // the same local origin, including when the sticky container leaves view.
      const slot = receiver?.offsetWidth ? receiver : gallery?.querySelector<HTMLElement>(".gx-dock--l");
      const box = slot?.getBoundingClientRect();
      const origin = stage.getBoundingClientRect();
      dockRect = box && box.width > 0 && box.height > 0 ? { x: box.left - origin.left, y: box.top - origin.top, w: box.width, h: box.height } : null;
      return;
    }
    const card = document.querySelector<HTMLElement>('[data-dock-target="ateliers-mobile"]');
    cardDock = !!(mobile || (floors && card && card.getClientRects().length));
    dockTarget = cardDock ? card : document.querySelector<HTMLElement>('[data-dock-target="ateliers"]');
    const registered = mobile && portrait;
    if (registered) {
      dockTarget = gallery?.querySelector<HTMLElement>("[data-dock-frame]") ?? null;
      syncDockImage();
    }
    const end = trackTop() + travel();
    let r: Rect | null = null;
    if (dockTarget && dockTarget.getClientRects().length) {
      const b = dockTarget.getBoundingClientRect();
      const track = registered ? dockTarget.closest<HTMLElement>(".gx-track") : null;
      const top = track && gallery ? gallery.getBoundingClientRect().top + track.offsetTop + dockTarget.offsetTop : b.top;
      r = { x: b.left, y: top + window.scrollY - end, w: b.width, h: b.height };
      if (r.w < 40 || r.y < 0 || r.y + r.h > H || r.x < 0 || r.x + r.w > W) r = null;
    }
    if (!r) {
      dockTarget = null;
      cardDock = mobile;
      if (mobile) { const w = W - 40; r = { x: 20, y: H * 0.42, w, h: w / 1.5 }; }
      else {
        const margin = Math.min(96, Math.max(20, W * 0.05)), gutter = 24, c = (W - 2 * margin - 11 * gutter) / 12;
        const w = 6 * c + 5 * gutter, h = w / 1.5;
        r = { x: margin + 6 * (c + gutter), y: (H - h) / 2, w, h };
      }
    }
    dockRect = r;
  }
  const trackTop = () => track_.getBoundingClientRect().top + window.scrollY;
  const travel = () => Math.max(1, track_.offsetHeight - H);
  const radiusL = () => (mobile ? 26 : 34);

  /* ── Copy: one block at a time (hero, title, the three gestures), lines in masks on their own clock ─────── */
  type Block = { el: HTMLElement; tl: gsap.core.Timeline };
  const blocks: Record<string, Block> = {};
  const splits: { revert: () => void }[] = [];
  let built = false, cur: string | null = "hero", target: string | null = "hero", leaving = false;
  function buildBlocks() {
    if (built) return;
    built = true;
    const lines = (root: HTMLElement, tl: gsap.core.Timeline, sel: string) => {
      let at = 0;
      for (const el of $$<HTMLElement>(sel, root)) {
        const sp = splitText(el);
        splits.push(sp);
        const d = lineDelays(sp, floors ? 0.07 : 0.08);
        tl.fromTo(sp.inners, { yPercent: 120 }, { yPercent: 0, duration: floors ? 1.05 : 1.15, ease: "mm-out", stagger: (j: number) => d(j) }, at);
        at += 0.08;
      }
      return at;
    };
    // the hero copy fades and rises (the masthead is scrubbed); it is on screen at load
    const htl = gsap.timeline({ paused: true });
    // (the cue's own CSS transition on opacity would trail behind this timeline: the cue would still be fading when
    // the hero is « away » and « Aller aux ateliers » comes in at the same place)
    cue.style.transition = "none";
    htl.fromTo([heroBox, cue], { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.8, ease: "mm-out", stagger: 0.06 });
    htl.progress(1);
    blocks.hero = { el: heroBox, tl: htl };
    const mk = (name: string, el: HTMLElement, sel: string) => {
      gsap.set(el, { opacity: 0 });
      const tl = gsap.timeline({ paused: true });
      tl.set(el, { opacity: 1 }, 0);
      const at = lines(el, tl, sel);
      const go = $(".seuil-step-go", el);
      if (go) tl.fromTo(go, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.8, ease: "mm-out" }, at + 0.1);
      blocks[name] = { el, tl };
      el.setAttribute("data-ready", "");
    };
    mk("title", titleBox, ".seuil-lit, .seuil-small");
    steps.forEach((el, i) => mk(`s${i}`, el, ".t-caption, .t-title, .t-body"));
  }
  function mobileCopyAt(q: number) {
    if (!portraitFilm()) return mobile && q < sv(27) ? "hero" : copyAt(q);
    if (q < sv(71)) return "hero";
    if (q < sv(250)) return "s0";
    if (q < sv(352)) return "s1";
    return q < sv(522) ? "s2" : null;
  }
  let snapCopy = false;
  /** The copy block asked for, at once (a cut): no leave or entry animation, no pending reverse. */
  function snapDirector() {
    if (!built || (cur === target && !leaving)) return;
    if (cur) {
      const b = blocks[cur];
      b.tl.eventCallback("onReverseComplete", null);
      b.tl.timeScale(1).pause(0);
      b.el.removeAttribute("data-on");
      if (b.el === heroBox) heroBox.setAttribute("data-away", "");
    }
    leaving = false; cur = null;
    if (target) {
      cur = target;
      const b = blocks[cur];
      b.el.setAttribute("data-on", "");
      if (b.el === heroBox) heroBox.removeAttribute("data-away");
      b.tl.timeScale(1).progress(1).pause();
    }
  }
  function director() {
    if (!built) return;
    if (portraitFilm()) {
      // The opening copy and the next gesture follow the same scroll clock as the material.
      // A fast reversal never waits for a GSAP leave animation to finish.
      if (cur !== target) {
        if (cur) { blocks[cur].tl.pause(0); blocks[cur].el.removeAttribute("data-on"); }
        cur = target;
        if (cur) { blocks[cur].tl.progress(1).pause(); blocks[cur].el.setAttribute("data-on", ""); }
      }
      heroBox.toggleAttribute("data-away", target !== "hero");
      if (target === "hero") blocks.hero.tl.progress(1 - span(p, sv(26), sv(64))).pause();
      return;
    }
    if (leaving) {
      if (target === cur && cur) { leaving = false; const b = blocks[cur]; b.tl.eventCallback("onReverseComplete", null); b.tl.timeScale(1).play(); }
      return;
    }
    if (cur === target) return;
    if (cur) {
      const b = blocks[cur];
      if (mobile && cur !== "hero") {
        b.tl.pause(0); b.el.removeAttribute("data-on"); cur = null; director(); return;
      }
      leaving = true;
      const done = () => { leaving = false; b.el.removeAttribute("data-on"); if (b.el === heroBox) { heroBox.setAttribute("data-away", ""); dirty = true; } cur = null; director(); };
      if (b.tl.progress() === 0) { done(); return; }
      b.tl.eventCallback("onReverseComplete", done);
      // (the title and the gestures leave faster than they came: the stand is about to pass where their lines stood)
      b.tl.timeScale(cur === "hero" ? 1.5 : 2).reverse();
    } else if (target) {
      cur = target;
      const b = blocks[cur];
      b.el.setAttribute("data-on", "");
      if (b.el === heroBox) heroBox.removeAttribute("data-away");
      b.tl.eventCallback("onReverseComplete", null);
      if (mobile && target !== "hero") b.tl.progress(1).pause();
      else b.tl.timeScale(1).play();
    }
  }

  /* ── State ──────────────────────────────────────────────────────────────────────────────────────── */
  let p = 0, dirty = true, landed = false, docking = false, cleared = false, groundForced: string | null = null, active = false, sheetAtHead = false;
  let columnClip = "";
  let lastChapter = -2, turnArmed = false;
  // the plates' film: whether the front wiped the photograph into its drawing, or the drawing arrived late (a fade)
  let wiped = false, lateTween: gsap.core.Tween | null = null;
  const late = { v: 0 };
  let turnFrom: number = TURN[0];
  /** the stand's scale on screen (the plate frame's): QA reads it, it must never grow from the title on (§9.21 A) */
  let standScale = 1;
  let px = 0, py = 0, tpx = 0, tpy = 0;
  // the hologram's lens (releve.ts uPtr): the pointer's presence, eased, and the scroll's stir (6 Dec)
  let pk = 0, tpk = 0, stir = 0;
  // « le souffle des plans » (§9.4): smoothed scroll positions of the far planes (P−3, P−2, P−1)
  const TAU = [160, 110, 60], CAP = [6, 4, 3];
  const smooth = [window.scrollY, window.scrollY, window.scrollY];
  const lag = [0, 0, 0];

  const fondMap = (q: number): Affine => {
    const half = floors ? 0.5 : 1, t = glide(span(q, sv(40), sv(120)));
    return about(1 + 0.02 * t * half, W / 2, H / 2, 0, -36 * t * half);
  };
  /** The plate frame's place on the stage (the DOM planes and the world's projection share it): at rest for the hero
   *  and the scan front; then the stand steps back under the title; phones lift it into the top floor for « Écouter »;
   *  while the survey condenses it settles beside the copy (`F`). Under these placements runs the film's one move: a
   *  slow pull-back of 3 % in all, from the title to « Faire vivre » (never a push: the scale only goes down). */
  const frameMap = (q: number): Affine => {
    // On the phone the photograph and its points travel directly to the first gesture.
    // A second title frame here used to send the stand down and then back up.
    const intoGesture = span(q, sv(35), sv(102));
    // Open on a held frame. The first scroll lifts the stand rather than
    // shifting the room, then blends into the same first-gesture composition.
    const opening = shared ? glide(span(q, 0, .05)) : 0;
    const openingSeat = opening > 0
      ? about(1 + (mobile ? .008 : .014) * opening, W / 2, H / 2, 0, -(mobile ? 6 : 12) * opening)
      : IDENT;
    let m = portraitFilm() ? lerpAffine(openingSeat, Atop, intoGesture * intoGesture * (3 - 2 * intoGesture))
      : lerpAffine(openingSeat, Atitle, glide(span(q, sv(86), sv(106))));
    // (only once the title has left: the stand never rises into its lines). One long travel between the poses
    // « Le relevé » and « Écouter »: a pose snap crosses it in one gesture, and the former 18 svh window read as
    // a jump of the frame. The survey's points are projected through this same frame (releve `rect`, the
    // luminous plate lives inside it): they travel and recompose with the stand (score.ts `ghost`, `hall`).
    const toSurvey = span(q, sv(148), sv(198));
    if (!portraitFilm()) m = lerpAffine(m, floors ? Atop : Asurvey, toSurvey * toSurvey * (3 - 2 * toSurvey));
    const tf = glide(span(q, SCORE.fit[0], SCORE.fit[1]));
    if (tf > 0) m = lerpAffine(m, F, tf);
    const pl = span(q, SCORE.pull[0], SCORE.pull[1]);
    if (pl > 0) { const c = applyRect(m, SBturn); m = compose(about(1 - 0.03 * pl, c.x + c.w / 2, c.y + c.h / 2), m); }
    return m;
  };
  /** Keeps a full-bleed plate covering `box` (its frame never shows an edge). */
  function cover(m: Affine, box: Rect, pad = 3): Affine {
    const r = applyRect(m, FR);
    let { x, y } = m;
    if (r.y > box.y - pad) y -= r.y - (box.y - pad);
    if (r.y + r.h < box.y + box.h + pad) y += box.y + box.h + pad - (r.y + r.h);
    if (r.x > box.x - pad) x -= r.x - (box.x - pad);
    if (r.x + r.w < box.x + box.w + pad) x += box.x + box.w + pad - (r.x + r.w);
    return { s: m.s, x, y };
  }
  const css = (m: Affine) => `translate3d(${m.x.toFixed(2)}px, ${m.y.toFixed(2)}px, 0) scale(${m.s.toFixed(5)})`;
  const touched = new Set<HTMLElement>();
  const op = (el: Element | null, v: number, focusable = false) => {
    if (!el) return;
    const e = el as HTMLElement;
    touched.add(e);
    const o = v <= 0.001 ? 0 : v >= 0.999 ? 1 : v;
    const next = o.toFixed(3);
    if (e.dataset.o === next) return;
    e.dataset.o = next;
    e.style.opacity = next;
    e.style.visibility = o === 0 && !focusable ? "hidden" : "visible";
  };
  /** A plate the film is about to show is drawn a little before, at an opacity no screen can show (under half a level
   *  of 8 bits), on its own layer (sequence.css), its picture decoded off the main thread first: its raster never falls
   *  on its first frame on screen (5 Dec: frames of 730 ms when the day rose, 370 ms when the built stand appeared).
   *  Only near its moment (`near`): a drawn layer costs the GPU a pass every frame. */
  const WARM = "0.0015";
  const decoded = new WeakSet<HTMLElement>(), decoding = new WeakSet<HTMLElement>();
  /** (8 Dec) At the rehearsal a plate is first drawn for a frame at a fiftieth of its size, then at its own. A
   *  browser sizes a picture for the page's « largest contentful paint » the first time it paints it, at any opacity
   *  above zero: the ink plate, rehearsed whole and invisible, measured 2 % more than the hero under the intro's pose
   *  and was reported as the home's largest picture at 7.5–8.8 s on phones, where the hero had been drawn at 1.9 s.
   *  (A fiftieth: smaller than any line of the hero's copy. At four tenths the plate, which a desktop ignores whole
   *  because it fills the window, outweighed the hero's copy there.) Only at the top of the page (the figure is
   *  closed by the reader's first gesture), and cleared by its own frame callback, whatever the film does meanwhile.
   *  A layer of its own (sequence.css), so its raster is the same. */
  const drawnSmall = new WeakSet<HTMLElement>();
  const drawSmallFirst = (el: HTMLElement) => {
    if (drawnSmall.has(el) || rehearsal !== "on" || p > sv(100)) return;
    drawnSmall.add(el);
    el.style.scale = ".02";
    requestAnimationFrame(() => requestAnimationFrame(() => { el.style.scale = ""; }));
  };
  const warm = (el: HTMLElement | null, name: string, near: boolean) => {
    if (!el || el.dataset.o !== "0.000" || !has(name)) return;
    if (!near) {
      decoded.delete(el);
      if (el.style.opacity === WARM) { el.style.opacity = "0"; el.style.visibility = "hidden"; }
      return;
    }
    if (!decoded.has(el) && rehearsal !== "on") {
      if (!decoding.has(el)) {
        decoding.add(el);
        const done = () => { decoding.delete(el); decoded.add(el); dirty = true; };
        const img = el.querySelector("img");
        if (img) img.decode().then(done, done); else done();
      }
      return;
    }
    if (el.style.opacity !== WARM) { drawSmallFirst(el); el.style.opacity = WARM; el.style.visibility = "visible"; }
  };
  const refreshed = new WeakSet<HTMLElement>();
  const refresh = (el: HTMLElement | null, now: boolean) => {
    if (!el) return;
    if (!now) { refreshed.delete(el); return; }
    if (refreshed.has(el)) return;
    refreshed.add(el);
    el.querySelector("img")?.decode().catch(() => {});
  };
  /** (5 Dec) The masks of the fold (the day, its warm edge, the ink) and of the build are drawn once while the hero
   *  holds, invisible: the GPU builds their programs and first rasters then. Unrehearsed, their first frame in
   *  « Faire vivre » took 130–680 ms (headless Chrome, desktop GPU); rehearsed, under 50 ms. */
  let rehearsal: "wait" | "queued" | "on" | "done" = "wait";
  /** the fold's masks, drawn invisibly once the reader has held still for a moment in « Donner forme » (render) */
  let foldPrimed = false, primeT = 0, primedAt = -1;
  function primeFold() {
    if (p < sv(290)) foldPrimed = false;
    if (p >= sv(372)) foldPrimed = false;
    if (foldPrimed || p <= sv(300) || p >= sv(350) || p === primedAt) return;
    primedAt = p;
    window.clearTimeout(primeT);
    primeT = window.setTimeout(() => {
      if (ac.signal.aborted || p <= sv(300) || p >= sv(350)) return;
      foldPrimed = true; dirty = true;
    }, 260);
  }
  function queueRehearsal() {
    if (rehearsal !== "wait" || !built || !has("jour-fond") || !has("bati-sujet")) return;
    if (p > sv(300)) { rehearsal = "done"; return; }
    rehearsal = "queued";
    const start = () => {
      if (ac.signal.aborted || rehearsal !== "queued") return;
      // (a stage under « La Maison » draws nothing: the rehearsal waits for the film to be seen again)
      if (shared && !active) { rehearsal = "wait"; return; }
      rehearsal = "on"; dirty = true;
      window.setTimeout(() => { rehearsal = "done"; dirty = true; }, 450);
    };
    const w2 = window as Window & { requestIdleCallback?: (fn: () => void, o?: { timeout: number }) => number };
    if (w2.requestIdleCallback) w2.requestIdleCallback(start, { timeout: 2500 }); else window.setTimeout(start, 600);
  }
  const setVar = (el: HTMLElement | null, name: string, v: string) => { if (el && el.style.getPropertyValue(name) !== v) el.style.setProperty(name, v); };
  const flag = (el: Element | null, name: string, on: boolean) => { if (el && el.hasAttribute(name) !== on) el.toggleAttribute(name, on); };
  const has = (n: string) => ready.has(n);

  /** The house fold (§9.15): the edge of a very wide ellipse whose centre lies far left and below the floor, so its
   *  edge crosses the screen as one gently curved, slightly rising line (the left leads, where the daylight comes
   *  from), never a centred vignette. Feather 7.5 % of its radius (≈ 8 % of the height). Stage px. */
  const FOLD_F = 0.075;
  function foldAt(r: number) {
    if (r <= 0) return null;
    const rx = (floors ? 6 : 3) * W, ry = 1.1 * H, cx = -rx / 6;
    const s0 = Math.sqrt(1 - ((0 - cx) / rx) ** 2), s1 = Math.sqrt(1 - ((W - cx) / rx) ** 2);
    const cy0 = H + s0 * ry + 0.01 * H, cy1 = s1 * ry * (1 - FOLD_F) - 0.02 * H;
    return { cx, cy: mix(cy0, cy1, Math.min(1, r)), rx, ry, feather: FOLD_F };
  }
  /** Inside the fold's feather (92.5–100 % of its radius, where the room is half day, half night), a line box's
   *  half-height either side: the words there take their tone's strongest colour and a dense halo (sequence.css). */
  const edgeAt = (fold: NonNullable<ReturnType<typeof foldAt>>, x: number, y: number) => {
    const d = Math.hypot((x - fold.cx) / fold.rx, (y - fold.cy) / fold.ry);
    return d > 1 - FOLD_F - 0.02 && d < 1.02;
  };
  const litAt = (fold: ReturnType<typeof foldAt>, r: number, x: number, y: number) => {
    if (r >= 1) return true;
    if (!fold) return false;
    const m = 1 - FOLD_F / 2, rx = fold.rx * m, ry = fold.ry * m, dx = (x - fold.cx) / rx;
    if (Math.abs(dx) >= 1) return false;
    return y > fold.cy - ry * Math.sqrt(1 - dx * dx);
  };
  /** Writes the fold's ellipse in the local px of a plate frame placed by `m` (CSS mask and glow), on the plate that
   *  masks with it (its box is its frame's). (7 Dec, small phones) Written on the frame, the ellipse was inherited by
   *  its whole subtree: each step of the fold restyled the 54 elements of the stand's frame (its annotations
   *  included), the 101–300-element style passes of the film's slow frames. */
  const foldVars = (el: HTMLElement | null, fold: NonNullable<ReturnType<typeof foldAt>>, m: Affine) => {
    if (!el) return;
    const r = applyRect(m, FR), s = m.s;
    setVar(el, "--fold-cx", `${((fold.cx - r.x) / s).toFixed(1)}px`);
    setVar(el, "--fold-cy", `${((fold.cy - r.y) / s).toFixed(1)}px`);
    setVar(el, "--fold-rx", `${(fold.rx / s).toFixed(1)}px`);
    setVar(el, "--fold-ry", `${(fold.ry / s).toFixed(1)}px`);
  };

  function render() {
    const R0: Rect = { x: 0, y: 0, w: W, h: H };
    const fine = mq.fine.matches && !floors;
    const dx = fine ? px : 0, dy = fine ? py : 0;
    const dr = (amp: number, l = 0) => `translate3d(${(-dx * amp).toFixed(2)}px, ${(-dy * amp * 0.75 + l).toFixed(2)}px, 0)`;
    // (6 Dec evening, « le parallaxe de l'art du bien fait, j'ai peur que ça perturbe ») The opening holds still: while
    // « L'art du bien fait. » is read nothing answers the pointer, neither the room, the title, the stand nor the
    // lacquer's sheen (the 5 Dec pointer parallax moved the stand 14 px and the title 7 px against each other). The film's
    // faint drift (1–3 px) comes in as the hero copy leaves. A mouse only (`fine`, pointermove); no film under reduced
    // motion; nothing on the scroll's frames (the pointer does not move then).
    const still = fine ? 1 - glide(span(p, 0, sv(30))) : 0;
    // (6 Dec, « la faire vivre ») Through the three gestures the stand answers the pointer as well: the survey's points
    // by their own depth (releve: the near ones travel further), the plates with them; gone before the flight.
    const gz = fine ? win(p, [sv(140), sv(176), 0.80, 0.85]) : 0;
    const ampS = 3 * (1 - still) + 6 * gz;
    const transfer = reelFrame?.transfer ?? 0;
    const pre = Math.min(p, shared ? .82 : .88);
    const world = worldOn();
    section.toggleAttribute("data-world", world);
    const u = surveyAt(pre);

    // ── Replier (p .88 → 1): the window folds into the ateliers window, the stand lands whole in it. The edge that faces
    // the ateliers' copy leads (desktop: the left edge; phones: the top edge): the window never passes over their text.
    const g = glide(span(p, REPLI.from, 1)), lead = glide(span(p, REPLI.from, REPLI.lead));
    let R = R0;
    if (!shared && p > 0.88 && dockRect) {
      const D = dockRect;
      const x0 = mix(0, D.x, cardDock ? g : lead), y0 = mix(0, D.y, cardDock ? lead : g);
      const x1 = mix(W, D.x + D.w, g), y1 = mix(H, D.y + D.h, g);
      R = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }
    let mf = cover(fondMap(pre), R0, floors ? 1 : 3), ms = frameMap(pre);
    if (shared && transfer > 0 && transfer < 1 && door && dockRect && geo.land) {
      // land is the original camera crop of the real gallery image. Project it
      // through the same matrix as the turning subject so their contours meet.
      const crop = rectOf(geo.land);
      const source = applyRect(ms, crop);
      const flight = transfer * transfer * (3 - 2 * transfer);
      const x = mix(source.x, dockRect.x, flight), y = mix(source.y, dockRect.y, flight);
      const w = mix(source.w, dockRect.w, flight), h = mix(source.h, dockRect.h, flight);
      const scale = w / crop.w;
      ms = { s: scale, x: x - crop.x * scale, y: y - crop.y * scale };
      mf = lerpAffine(mf, ms, glide(span(transfer, 0, .23)));
      door.style.transformOrigin = "0 0";
      door.style.transform = `translate3d(${(x - dockRect.x).toFixed(2)}px,${(y - dockRect.y).toFixed(2)}px,0) scale(${(w / dockRect.w).toFixed(5)},${(h / dockRect.h).toFixed(5)})`;
      const reveal = glide(span(transfer, .21, .36));
      const matched = seqReady && turnArmed && portrait === mobile;
      setVar(door, "--seuil-door-alpha", matched ? reveal.toFixed(4) : reveal > 0 ? "1" : "0");
      // A late turntable may still show the earlier camera angle. An opaque
      // edge reveals the photograph without ever layering two silhouettes.
      door.style.clipPath = !matched && reveal > 0 && reveal < 1
        ? `inset(0 ${((1 - reveal) * 100).toFixed(2)}% 0 0)` : "";
      // The room contracts onto its picture while the first atelier's copy enters.
      const edge = glide(span(transfer, 0, .40));
      R = { x: x * edge, y: y * edge, w: mix(W, w, edge), h: mix(H, h, edge) };
    } else if (shared && door) {
      door.style.removeProperty("transform");
      door.style.removeProperty("transform-origin");
      door.style.removeProperty("clip-path");
      if (transfer === 0) setVar(door, "--seuil-door-alpha", "0");
      else door.style.removeProperty("--seuil-door-alpha");
    } else if (p > 0.88) {
      const C = coverInto(W, H, R);
      // (the stand lands whole in the card; on the way it is never larger than it was when the fold began)
      const box = seqReady && turnArmed ? SBend : SB, fit = fitInto(box, R, 0.08), sL = Math.min(fit.s, ms.s);
      const L: Affine = { s: sL, x: R.x + R.w / 2 - sL * (box.x + box.w / 2), y: R.y + R.h / 2 - sL * (box.y + box.h / 2) };
      mf = lerpAffine(compose(C, mf), L, lead);
      // (the stand travels with the window but keeps its own scale until the card asks for less: its size only
      // ever goes down, §9.21 A; the room behind it cover-fits the window as before)
      const src = compose(C, ms), cx = box.x + box.w / 2, cy = box.y + box.h / 2;
      ms = lerpAffine({ s: ms.s, x: src.s * cx + src.x - ms.s * cx, y: src.s * cy + src.y - ms.s * cy }, L, lead);
    }
    plane.fond.style.transform = css(mf);
    plane.sujet.style.transform = css(ms);
    standScale = ms.s;
    drift.fond.style.transform = dr((1 - still) + 1.2 * gz, lag[0]);
    drift.sujet.style.transform = shared && transfer > 0 ? "none" : dr(ampS, lag[2]);
    // (the corners round as soon as the room leaves an edge of the screen, by its largest margin up to the card's
    // radius: eased on the transfer, a room already 60 px clear of the edges still had square corners; jury, 7 Dec.)
    if (shared && transfer > 0) win_.style.clipPath = insetFromRect({ left: R.x, top: R.y, width: R.w, height: R.h },
      Math.min(radiusL(), Math.max(0, R.x, R.y, W - R.x - R.w, H - R.y - R.h)), W, H);
    else if (p > 0.88 && dockRect) win_.style.clipPath = insetFromRect({ left: R.x, top: R.y, width: R.w, height: R.h }, g * radiusL(), W, H);
    else win_.style.clipPath = "";

    // ── Masthead (P−2): rises and fades, never sliced by a mask
    const half = floors ? 0.5 : 1;
    const mastStart = mobile ? sv(25) : SCORE.mast[0];
    const mastEnd = mobile ? sv(76) : SCORE.mast[1];
    const mt = glide(span(p, mastStart, mastEnd));
    plane.mast.style.transform = `translate3d(0, ${((mobile ? -44 : -120) * mt * half).toFixed(2)}px, 0)`;
    drift.mast.style.transform = dr(2 * (1 - still), lag[1]);
    op(plane.mast, 1 - span(p, mastStart + 0.006, mastEnd));

    // ── Handrail (P+2.5): disabled so no red shape sweeps across the hero on scroll
    if (plane.avant) op(plane.avant, 0);

    // ── The room: the red studio dims to the graphite night; the house fold raises the day from the floor
    const rouge = 1 - (portraitFilm() ? span(pre, sv(29), sv(108)) : glide(span(pre, mobile ? sv(68) : SCORE.lightsDown[0], mobile ? sv(122) : SCORE.lightsDown[1])));
    op(fond.rouge, rouge);
    const r = has("jour-fond") ? glide(riseAt(pre)) : 0;
    const fold = foldAt(r);
    // (rehearsed half-way: any ellipse prepares the same programs)
    // (6 Dec) and again before the fold, invisible (their plates are warm then), kept until the fold: on phones the
    // first frame of the masked plates costs 130–460 ms of GPU raster (headless, 390 × 844 @2x), rehearsed at the top
    // or not. Done while the reader holds still in « Donner forme » (foldPrimed), at the latest from 332.
    const rh = (rehearsal === "on" || ((foldPrimed || p > sv(332)) && p > sv(300) && p < sv(350))) && r === 0;
    const drawnFold = fold && r < 1 ? fold : rh ? foldAt(0.5) : null;
    op(fond.jour, r > 0 ? 1 : 0);
    flag(fond.jour, "data-fold", (r > 0 && r < 1) || rh);
    op(glowEl, r > 0 && r < 1 ? 1 : 0);
    if (glowEl && r === 0 && (glowEl.style.opacity === WARM) !== rh) {
      glowEl.style.opacity = rh ? WARM : "0"; glowEl.style.visibility = rh ? "visible" : "hidden";
    }
    if (glowEl && drawnFold) {
      const fold = drawnFold;
      // the band the screen can show of the ellipse's arc (102 % of its height down to 73 %), with the room's drift
      setVar(glowEl, "--glow-h", (0.30 * fold.ry).toFixed(1) + "px");
      setVar(glowEl, "--glow-rx", fold.rx.toFixed(1) + "px");
      setVar(glowEl, "--glow-ry", fold.ry.toFixed(1) + "px");
      setVar(glowEl, "--glow-cx", fold.cx.toFixed(1) + "px");
      setVar(glowEl, "--glow-cy", (1.03 * fold.ry).toFixed(1) + "px");
      const gx = -dx * mf.s, gy = fold.cy - 1.03 * fold.ry + (-dy * 0.75 + lag[0]) * mf.s;
      glowEl.style.transform = `translate3d(${gx.toFixed(2)}px, ${gy.toFixed(2)}px, 0)`;
    }
    if (drawnFold) foldVars(fond.jour, drawnFold, compose(mf, IDENT));

    // ── The stand: smooth crossfade from hero photograph into its points (world), or into its drawing (plates)
    const registered = mobile && portrait;
    // Uncover the receiving page in place as the window contracts. Once
    // landed, both its links and track resume ordinary document scrolling.
    if (gallery && !shared) setVar(gallery, "--gx-arrival", registered && p > REPLI.from && p < 1
      ? -((1 - p) * travel()).toFixed(1) + "px" : "0px");
    flag(section, "data-replier", !shared && registered && p >= REPLI.from);
    const registration = registered ? 1 - glide(span(pre, sv(42), sv(102))) : 0;
    // (on its two readers, sequence.css, not on the frame: there each step restyled its 54 elements, 7 Dec)
    const reg = registration.toFixed(5);
    setVar(lights, "--registration", reg); setVar(sheen, "--registration", reg);
    const projected = applyRect(ms, FR);
    const ws = u;
    const useMaterial = !world && material && materialPortrait === registered ? material : null;
    flag(section, "data-luminous-plate", !!useMaterial);
    const portraitPlate = useMaterial?.angle === 159;
    const releaseStart = sv(portraitPlate ? 23 : 46);
    const releaseEnd = sv(portraitPlate ? 105 : 92);
    // (7 Dec, night: the points' travel onto the drawing spans « Donner forme », matiere.ts; the drawing comes up under
    // them as they arrive, and their canvas is drawn until they have faded, 330)
    const drawingUnderPoints = glide(span(pre, sv(250), sv(316)));
    const materialOn = !!useMaterial && pre > releaseStart && pre < sv(330);
    op(materialCanvas, materialOn ? 1 : 0);
    flag(sujet.rouge, "data-release", !!useMaterial && pre > releaseStart && pre < releaseEnd);
    scanBox.style.visibility = registered ? "hidden" : "";
    if (useMaterial) {
      if (materialOn) {
        const front = useMaterial.draw(pre * 600);
        if (pre < releaseEnd) {
          setVar(sujet.rouge, "--front", (front * 100).toFixed(3) + "%");
          setVar(sujet.rouge, "--material-angle", useMaterial.angle + "deg");
        }
      }
      op(sujet.rouge, pre < releaseEnd ? 1 : 0);
      op(sujet.traitNuit, drawingUnderPoints * u.lines);
      op(sujet.trait, r > 0 ? u.lines : 0);
      flag(sujet.trait, "data-fold", (r > 0 && r < 1) || rh);
      if (drawnFold) foldVars(sujet.trait, drawnFold, ms);
    } else if (world) {
      flag(sujet.rouge, "data-front", false);
      op(sujet.rouge, 1 - glide(ws.front));
      op(sujet.traitNuit, 0); op(sujet.trait, 0);
    } else {
      const traitOn = has("trait-nuit") && ws.front > 0;
      if (traitOn && ws.front >= 1 && !wiped && late.v === 0 && !lateTween) lateTween = gsap.to(late, { v: 1, duration: 0.5, ease: "mm-ui", onUpdate: () => { dirty = true; } });
      if (traitOn && ws.front < 1) { wiped = true; late.v = 1; }
      if (ws.front <= 0) { wiped = false; if (!lateTween) late.v = 0; }
      const dissolve = glide(ws.front);
      flag(sujet.rouge, "data-front", false);
      flag(sujet.traitNuit, "data-front-in", false);
      op(sujet.rouge, traitOn ? (ws.front >= 1 ? 1 - late.v : 1 - dissolve) : 1);
      const sketch = 1 - 0.38 * win(pre, [sv(150), sv(176), sv(236), sv(262)]);
      const linesO = u.lines;
      op(sujet.traitNuit, traitOn ? linesO * sketch * (ws.front >= 1 ? late.v : dissolve) : 0);
      // ink where the day has risen: the same fold, in the sujet frame's own px
      const inkOn = has("trait") && r > 0 && traitOn;
      op(sujet.trait, inkOn ? linesO : 0);
      flag(sujet.trait, "data-fold", (inkOn && r < 1) || rh);
      if ((inkOn || rh) && drawnFold) foldVars(sujet.trait, drawnFold, ms);
    }
    // the built stand rises from the floor up on the drawing's pixels (soft edge, 6 % feather)
    const topE = geo.sb[1] / geo.frame[1] - 0.06, bottomE = geo.sb[3] / geo.frame[1] + 0.06;
    // (7 Dec, night, the scroll map on a phone: eased, the wipe passed the top of the stand by 7970 and covered its
    // last 40 % over the empty air above it; at an even pace it rises up the stand the whole way)
    const b = has("bati-sujet") ? (registered ? buildAt(pre) : glide(buildAt(pre))) : 0;

    // ── « Le stand tourne »: the turntable takes over from the built plate on its first frame (the same picture)
    // (on a phone it starts as the lights have come on, 429, and the lights soften while it turns: its 44 frames
    // over 661 px of scroll instead of 514, where the built stand used to wait)
    const turnStartAt = shared ? (registered ? sv(429) : .745) : TURN[0];
    const turnEndAt = shared ? .85 : TURN[1];
    if (seqReady && !turnArmed) {
      if (p < turnStartAt || p >= 0.999 || !active) { turnArmed = true; turnFrom = turnStartAt; }
      else if (p < (shared ? turnEndAt : 0.87)) { turnArmed = true; turnFrom = p; }
    }
    if (p < turnStartAt) turnFrom = turnStartAt;
    const turning = seqReady && turnArmed && !!seq;
    const c = turning ? span(p, turnStartAt, turnStartAt + 0.012) : 0;
    if (sujet.bati) {
      // (the plate stays whole under the first frame while it comes in: two half-transparent pictures of the same
      // stand let the room through, and the stand went pale mid-way)
      // (primed with the fold's masks, kept until the build: its first masked frame cost 50–70 ms on phones)
      const rb = (rehearsal === "on" || (foldPrimed && p > sv(300) && p < sv(372))) && b === 0;
      op(sujet.bati, b > 0 && c < 1 ? 1 : 0);
      flag(sujet.bati, "data-wipe", (b > 0 && b < 1) || rb);
      if (b > 0 && b < 1) setVar(sujet.bati, "--edge", mix(bottomE, topE, b).toFixed(4));
      else if (rb) setVar(sujet.bati, "--edge", mix(bottomE, topE, 0.5).toFixed(4));
    }
    // (from the middle of « Donner forme » to the landing; the ink plates only where no world draws the stand)
    const near = rehearsal === "on" || (p > sv(300) && p < 0.9);
    // (a moment before the fold and the build their pictures are decoded once more: the mask that moves repaints the
    // plate, and the browser may have let the decode go since the warm-up; 6 Dec, 50 ms frames at the fold without)
    refresh(fond.jour, p > sv(338) && p < sv(350));
    refresh(sujet.bati, p > sv(360) && p < sv(372));
    warm(fond.jour, "jour-fond", near); warm(sujet.bati, "bati-sujet", near);
    warm(sujet.traitNuit, "trait-nuit", !world && (rehearsal === "on" || (p > sv(100) && p < 0.9)));
    warm(sujet.trait, "trait", !world && near);
    // « Le jour J, tout est en place »: the stand built, its lights come on (a short rise, a breath over, then the
    // light it keeps while it turns), out before the landing
    if (allume) {
      const on = glide(span(p, sv(420), sv(429)));
      op(allume, on * (1 - .42 * glide(span(p, sv(429), sv(446)))) * (1 - span(p, .84, .87)));
    }
    if (canvas) {
      op(canvas, c);
      // (a phone's turn eases as a smoothstep: the glide's long tail held its last frame still before the flight)
      const tt = span(p, turnFrom, turnEndAt);
      if (turning && c > 0) seq!.draw(registered ? tt * tt * (3 - 2 * tt) : glide(tt));
    }
    if (!shared && dockPic && dockImg && (!turning || registered) && has("dock")) {
      const d = span(p, registered ? .94 : .975, .997);
      op(dockPic, registered && d > 0 ? 1 : d);
      dockImg.style.clipPath = registered && d < 1 ? `inset(0 ${100 * (1 - glide(d))}% 0 0)` : "";
      if (d > 0) Object.assign(dockImg.style, { left: `${R.x}px`, top: `${R.y}px`, width: `${R.w}px`, height: `${R.h}px` });
    } else if (dockPic) op(dockPic, 0);

    // ── The lacquer's sheen, while the hero holds
    if (sheen && sheenBand) {
      const so = 1 - span(p, sv(30), sv(46));
      op(sheen, has("laque") ? so : 0);
      if (so > 0) sheenBand.style.transform = `translate3d(${(mix(-14, 16, span(p, 0, sv(46))) + dx * 0.8 * (1 - still)).toFixed(2)}%, 0, 0)`;
    }

    // ── The survey (world): one render, in this frame, registered with the plates above
    const cotesP = u.cotes, cotesO = u.cotesO * (u.cotes > 0 ? 1 : 0);
    if (world && releve) {
      const input: ReleveInput = {
        p: pre, rect: projected, drift: [-dx * ampS, -dy * ampS * 0.75 + lag[2]], copyRight, topFade: cutY,
        // (the survey's lens follows the pointer only once the opening is left: back at the top it would stay where
        // the pointer last was, since tick() no longer follows it there)
        ptr: fine ? [((px + 1) / 2) * W, ((py + 1) / 2) * H, pk * (1 - still)] : undefined, stir,
        fold: fold && r < 1 ? fold : r >= 1 ? { cx: W / 2, cy: H * 1.06, rx: 1e5, ry: 1e5, feather: FOLD_F } : null,
      };
      const out = releve.draw(input);
      const cv = out.cotes;
      op(annotsM, cv.length ? cotesO : 0);
      if (cv.length) {
        setVar(annotsM, "--cotes-p", cotesP.toFixed(3));
        cv.forEach((cc, i) => {
          const el = annotsMEls[i];
          if (!el) return;
          // the dimension line runs from a to b; the vertical one is written bottom-up so its value sits on its left
          const [a2, b2] = cc.key === "portiqueHeight" && cc.a[1] < cc.b[1] ? [cc.b, cc.a] : [cc.a, cc.b];
          const len = Math.hypot(b2[0] - a2[0], b2[1] - a2[1]), rot = (Math.atan2(b2[1] - a2[1], b2[0] - a2[0]) * 180) / Math.PI;
          setVar(el, "--ax", a2[0].toFixed(1)); setVar(el, "--ay", a2[1].toFixed(1));
          setVar(el, "--len", len.toFixed(1)); setVar(el, "--rot", `${rot.toFixed(2)}deg`);
        });
      }
      op(annotsL, 0); op(annotsP, 0);
    } else {
      op(annotsM, 0);
      const annots = portrait ? annotsP : annotsL;
      (portrait ? annotsL : annotsP).style.visibility = "hidden";
      const anOn = has("trait-nuit") && cotesO > 0;
      op(annots, anOn ? cotesO : 0);
      if (anOn) { annots.style.setProperty("--annot-scale", ms.s.toFixed(4)); annots.style.setProperty("--cotes-p", cotesP.toFixed(3)); }
    }

    // ── Copy: one block at a time; the column (numerals over a 1 px progress line) through the three gestures
    target = mobileCopyAt(p);
    // a cut of the reel (the paper sheet « La Maison » covered the stage while the film moved on): the copy changes
    // at once, never a leave animation still running when the sheet uncovers the stage
    if (snapCopy) { snapCopy = false; snapDirector(); }
    director();
    const copyLevel = registered ? (.74 + .26 * span(p, sv(71), sv(87))) * (1 - span(p, sv(513), sv(522))) : 1;
    const copyOut = shared ? 1 - span(transfer, 0, .24) : 1;
    const columnW = win(p, SCORE.column);
    const columnO = copyOut * (mobile && target?.startsWith("s") ? copyLevel : columnW);
    if (mobile) { op(column, columnO, true); if (columnClip) { columnClip = ""; column.style.clipPath = ""; } }
    else {
      // (6 Dec, contrast « à chaque instant ») on a desktop the column is wiped in and out along its lines, its glyphs
      // never half transparent over the room; only the flight into the ring still fades it
      const a = span(p, SCORE.column[0], SCORE.column[1]), z = span(p, SCORE.column[2], SCORE.column[3]);
      op(column, columnW > 0 ? copyOut : 0, true);
      const clip = a < 1 ? `inset(-24px ${((1 - glide(a)) * 100).toFixed(2)}% -24px -24px)`
        : z > 0 ? `inset(-24px -24px -24px ${(glide(z) * 100).toFixed(2)}%)` : "";
      if (clip !== columnClip) { columnClip = clip; column.style.clipPath = clip; }
    }
    const ch = registered && target?.startsWith("s") ? Number(target.slice(1)) : chapterAt(p);
    // The numeral lit is the gesture whose lines are on screen (03 used to light while « Donner forme. » was still
    // leaving); between two blocks, the chapter. Under each numeral its gesture's reading fills a hairline (sequence.css).
    const shown = cur?.startsWith("s") ? Number(cur.slice(1)) : -1;
    const litStep = shown >= 0 ? shown : ch < 0 ? (p < SCORE.chapters[0][0] ? 0 : 2) : ch;
    // (lit only once the column shows: the numeral's own entry, sequence.css, is seen, never played unseen at load)
    numerals.forEach((li, i) => {
      flag(li, "data-current", i === litStep && columnO > 0.02);
      const s = SCORE.steps[i];
      setVar(li, "--g", s ? span(p, s[0], s[3]).toFixed(3) : "0");
    });
    op(floorEl, floors ? copyOut * win(p, [sv(registered ? 69 : 150), sv(registered ? 92 : 166), 0.86, 0.88]) : 0);
    // phones: « Acte I · Le seuil » in the hero copy's place while the masthead leaves (before the letterbox)
    op(acteM, mobile && !registered && heroBox.hasAttribute("data-away") ? win(p, [sv(13), sv(24), sv(48), sv(60)]) : 0);
    // tones: each piece of copy turns ink when the rising day has passed behind it (never ivory on ivory)
    const lit = (x: number, y: number) => litAt(fold, r, x, y);
    // phones: the copy's floor is a night scrim, then paper; the day rises through it behind the room's own fold
    // (the same ellipse, in the floor's px: never a flip of half the screen). Each line follows the day behind it.
    if (floorEl) {
      const tone = r >= 1 ? "light" : fold ? "fold" : "dark";
      if (floorEl.dataset.tone !== tone) floorEl.dataset.tone = tone;
      if (floors && fold && r < 1) {
        setVar(floorEl, "--fold-cx", `${fold.cx.toFixed(1)}px`);
        setVar(floorEl, "--fold-cy", `${(fold.cy - floorTop).toFixed(1)}px`);
        setVar(floorEl, "--fold-rx", `${fold.rx.toFixed(1)}px`);
        setVar(floorEl, "--fold-ry", `${fold.ry.toFixed(1)}px`);
      }
    }
    for (const t of toneAt) flag(t.el, "data-lit", lit(t.x, t.y));
    // while the fold's edge crosses the column, every word is toned on its own (never ivory on ivory mid-paragraph)
    const crossing = !!fold && r > 0 && r < 1;
    if (crossing || wordsToned) {
      for (const w of wordAt) {
        const l = crossing && lit(w.x, w.y);
        flag(w.el, "data-lit", crossing && l); flag(w.el, "data-night", crossing && !l);
        flag(w.el, "data-edge", crossing && edgeAt(fold, w.x, w.y));
      }
      wordsToned = crossing;
    }
    titleBox.dataset.tone = "dark";
    if (shortcut) {
      // never beside the hero's scroll cue: it waits until the hero copy has left
      // (while the letterbox is in, the pointer finds the link on the bottom bar's credit line; this one stays in
      // the tab order, in its place in the document, and shows itself above the bar when the keyboard reaches it)
      const sc = floors || !heroBox.hasAttribute("data-away") ? 0 : win(p, SCORE.shortcut);
      op(shortcut, sc * (1 - span(cinemaLevel(), 0, 0.3)), sc > 0);
      shortcut.dataset.tone = p < sv(72) ? "red" : lit(W - 120, shortcutY) ? "light" : "dark";
    }

    // « Le chapitrage » (§9.1): the menu and the header follow the gesture being read
    const chapter = ch;
    if (chapter !== lastChapter) {
      lastChapter = chapter;
      window.dispatchEvent(new CustomEvent("mm:chapter", { detail: { page: "home", chapter, id: chapter >= 0 ? ["ecouter", "maison", "montage"][chapter] : p < SCORE.chapters[0][0] ? "seuil" : "ateliers", label: chapter >= 0 ? ["Écouter", "Donner forme", "Faire vivre"][chapter] : null } }));
    }

    // ── The header: the red room, the night of the survey, then the day once the fold has passed behind its content
    const headLit = lit(Math.min(W * 0.12, 160), 36) && lit(W - Math.min(W * 0.12, 160), 36);
    const ground = p >= 0.88 ? "jour" : p < sv(72) ? "laque" : headLit ? "jour" : "nuit";
    stage.dataset.ground = ground;
    // the stage's foot (homeReel.ts solOf: the strip under the stage once a phone's toolbars fold away): the day
    // rises through the fold from below, so the foot turns before the header line does; before it the red room fades
    // over the night, and the foot says how much red is left (in twentieths), so the strip is never a flat night under
    // a red still half there
    const foot = p >= 0.88 || (p >= sv(72) && lit(W / 2, H - 2)) ? "jour"
      : rouge >= .975 ? "laque" : rouge <= .025 ? "nuit" : "laque " + (Math.round(rouge * 20) / 20).toFixed(2);
    if (stage.dataset.foot !== foot) stage.dataset.foot = foot;
    // the cursor's ground (curseur/pointeur.ts solOf): the room under the middle of the screen, not #seuil's « laque »
    const tone = p >= 0.88 ? "clair" : p < sv(72) ? "laque" : lit(W / 2, H / 2) ? "clair" : "sombre";
    if (stage.getAttribute("data-cursor-tone") !== tone) stage.setAttribute("data-cursor-tone", tone);
    forceGround(sheetAtHead ? "jour" : active && p < 0.999 ? ground : null);

    // ── « Replier »: the plan of the stand draws itself on the page the window uncovers (never an empty screen), in
    // its pen order: its first strokes as the window's edge passes, its labels once the edge has gone (a mask line
    // never slices a word). It leaves with the page, under the top bar, and is gone before the landing.
    if (shared) {
      // The actual first card is in the common stage above this plate. Once
      // the registered handover is complete the room has nothing left to paint.
      flag(stage, "data-landed", transfer >= .40);
      flag(section, "data-reel-transfer", transfer > 0);
      return;
    }
    if (planBox && registered) {
      // Draw on the same card that receives the first atelier image. The
      // incoming photograph uncovers this support from left to right.
      const reveal = glide(span(p, .888, .926));
      const photo = glide(span(p, .94, .997));
      const visible = reveal > 0 && photo < 1 && has("dock");
      op(planBox, visible ? 1 : 0);
      if (visible) {
        Object.assign(planBox.style, { left: R.x + "px", top: R.y + "px", width: R.w + "px", height: R.h + "px",
          transform: "none", clipPath: `inset(0 ${100 * (1 - reveal)}% 0 ${100 * photo}%)` });
        planPilote.current?.progression(glide(span(p, .884, .932)));
      }
    } else if (planBox && planH) {
      for (const prop of ["left", "top", "width", "height"]) planBox.style.removeProperty(prop);
      // (desktop: drawn where the copy stood, still until the fold begins; then it rides the page, like the ateliers'
      // head under it. Phones: the same ride, shown above the window's top edge only)
      const draw = cardDock ? REPLI.planM : REPLI.plan, t0 = cardDock ? REPLI.from : REPLI.planIn[0];
      const onP = p > t0 && p < REPLI.planOut[1];
      const top = (1 - Math.max(p, REPLI.from)) * travel() + planFoot - planH;
      // (under the letterbox its lines slide under the top bar; without the bars, the plate film on a weak device,
      // it has faded before it would pass under the header)
      const clearOfHeader = cinemaLevel() > 0.6 ? 1 : span(top, planSafe - 8, planSafe + 48);
      op(planBox, onP ? (cardDock ? 1 : span(p, REPLI.planIn[0], REPLI.planIn[1])) * (1 - span(p, REPLI.planOut[0], REPLI.planOut[1])) * clearOfHeader : 0);
      if (onP) {
        planBox.style.transform = `translate3d(0, ${top.toFixed(1)}px, 0)`;
        planBox.style.clipPath = cardDock && p > REPLI.from ? `inset(0 0 ${Math.max(0, top + planH - R.y).toFixed(1)}px 0)` : "";
        flag(planBox, "data-nu", top < planSafe + 40);
        planPilote.current?.progression(span(p, draw[0], draw[1]));
      }
    }

    // ── The dock: the real window takes over on the landing frame (same rect, same picture)
    const dockingNow = p > 0.88;
    if (dockingNow !== docking) {
      docking = dockingNow;
      if (docking) window.dispatchEvent(new CustomEvent("mm:dock", { detail: { target: mobile ? "ateliers-mobile" : "ateliers", phase: "start" } }));
    }
    // (desktop: the ateliers' copy may rise as soon as the window's leading edge has passed it)
    const clear = p >= REPLI.lead || (!cardDock && clearX > 0 && p > REPLI.from && R.x >= clearX);
    if (clear !== cleared) {
      cleared = clear;
      window.dispatchEvent(new CustomEvent("mm:dock", { detail: { target: mobile ? "ateliers-mobile" : "ateliers", phase: clear ? "clear" : "cover" } }));
    }
    const land = p >= 0.999 && (registered || !!dockTarget);
    if (land !== landed) {
      landed = land;
      stage.toggleAttribute("data-landed", land);
      window.dispatchEvent(new CustomEvent("mm:dock", { detail: { target: mobile ? "ateliers-mobile" : "ateliers", phase: land ? "land" : "leave" } }));
    }
  }

  /* ── Clock ──────────────────────────────────────────────────────────────────────────────────────── */
  function tick(_t: number, dtMs: number) {
    if (shared && !active) return;
    // The menu covers the page (html[data-menu-open], the one signal: lib/motion/route.ts): the stand rests under it.
    // Its clock is per frame (dt), so it takes up again where it was, with no jump; what changed is drawn then.
    if (document.documentElement.hasAttribute("data-menu-open")) return;
    const dt = Math.min(dtMs, 64);
    // (the opening holds still, render(): a pointer that moves over it redrew the whole film at every frame for nothing.
    // It is followed again from the first scroll, where its share is still ≈ 0 and grows with the film's faint drift.)
    const fine = mq.fine.matches && !floors && p > 1e-4;
    if (fine) {
      const kk = 1 - Math.pow(1 - 0.06, dt / 16.667);
      const nx = px + (tpx - px) * kk, ny = py + (tpy - py) * kk;
      if (Math.abs(nx - px) > 0.0005 || Math.abs(ny - py) > 0.0005) { px = nx; py = ny; dirty = true; }
      const nk = pk + (tpk - pk) * (1 - Math.pow(1 - 0.08, dt / 16.667));
      if (Math.abs(nk - pk) > 0.002) { pk = nk; dirty = true; } else if (pk !== tpk && Math.abs(nk - tpk) <= 0.002) { pk = tpk; dirty = true; }
    }
    // the far planes trail the scroll and settle when it stops (none during the fold: the landing is exact)
    // (the reel's own reading of this frame's scroll: a second read here, after its writes, forced a layout pass)
    const y = shared && reelFrame ? reelFrame.absoluteY : window.scrollY, k2 = floors ? 0.5 : 1, fold = 1 - span(p, 0.86, 0.9);
    // A wheel notch saturates the depth lag almost instantly. Fade its
    // influence in after the opening so the room and masthead do not recoil.
    const settleIn = shared ? glide(span(p, .028, .072)) : 1;
    for (let i = 0; i < 3; i++) {
      smooth[i] += (y - smooth[i]) * (1 - Math.exp(-dt / TAU[i]));
      if (Math.abs(y - smooth[i]) < 0.05) smooth[i] = y;
      const l = Math.max(-CAP[i], Math.min(CAP[i], y - smooth[i])) * k2 * fold * settleIn;
      if (Math.abs(l - lag[i]) > 0.02) { lag[i] = l; dirty = true; }
    }
    const st = Math.min(1, Math.abs(y - smooth[0]) / 140) * fold * settleIn;
    if (Math.abs(st - stir) > 0.01 || (st === 0 && stir !== 0)) { stir = st; dirty = true; }
    // data that arrived late takes over only where the swap is invisible; meanwhile the plates play the passage
    if (!armed && releve?.isReady && !isMondeFallback() && safe(p)) { armed = true; dirty = true; }
    if (!armed && p > SCORE.front[0] && !loading.has("trait")) void loadTrait();
    if (rehearsal === "wait") queueRehearsal();
    if (!dirty || !active) return;
    dirty = false;
    render();
  }
  on(window, "pointermove", (e) => {
    const ev = e as PointerEvent;
    if (ev.pointerType !== "mouse") return;
    tpx = Math.max(-1, Math.min(1, (ev.clientX / window.innerWidth) * 2 - 1));
    tpy = Math.max(-1, Math.min(1, (ev.clientY / window.innerHeight) * 2 - 1));
    tpk = 1;
  }, { passive: true });
  on(document.documentElement, "pointerleave", () => { tpx = 0; tpy = 0; tpk = 0; });
  on(window, "blur", () => { tpx = 0; tpy = 0; tpk = 0; });

  void prepareMaterial();
  measure();
  const st = shared ? null : ScrollTrigger.create({
    trigger: track_, start: "top top", end: "bottom bottom", scrub: true, invalidateOnRefresh: true,
    onUpdate: self => { p = self.progress; dirty = true; primeFold(); },
    onRefresh: self => { measure(); p = self.progress; dirty = true; render(); },
  });
  // the stage is drawn while it can be seen (above and inside the track); the world's stage follows
  let worldVisible = false;
  function activate(onStage: boolean, world = onStage) {
    active = onStage;
    if (worldVisible !== world) {
      worldVisible = world;
      if (world) stageH?.activate(); else stageH?.deactivate();
    }
    if (!onStage) forceGround(sheetAtHead ? "jour" : null);
  }
  // The header's ground as the film knows it: « La Maison »'s own while the sheet covers the header line (paper from
  // edge to edge, data-ground="jour"), the room's while the stand is on stage, none otherwise (the header looks for
  // itself). Under the sheet the header's own look was one elementsFromPoint per scroll frame, ≈ 4 ms of a phone at
  // CPU ×4 (profile of 6 Dec, late), for an answer known in advance.
  function forceGround(want: "jour" | "nuit" | "laque" | null) {
    if (want === groundForced) return;
    groundForced = want;
    headerGround("seuil", want);
  }
  const io = shared ? null : new IntersectionObserver(entries => {
    for (const e of entries) { activate(e.isIntersecting); dirty = true; }
  }, { rootMargin: "10% 0px 10% 0px" });
  io?.observe(track_);
  active = true;
  p = reelFrame?.hero ?? st?.progress ?? 0;
  const refreshReel = () => { measure(); dirty = true; };
  if (shared) ScrollTrigger.addEventListener("refresh", refreshReel);
  const reelOff = shared ? subscribeHomeReel(frame => {
    const previous = reelFrame;
    reelFrame = frame;
    // (under « La Maison » the stage cannot be seen: no tick, no pointer depth, no world frame until the sheet leaves;
    // the lag starts again from rest there, still hidden, so the planes never recoil as the stand reappears)
    const onStage = frame.active && !frame.covered && (frame.phase === "hero" || frame.phase === "arrival");
    // (the header line, 36 px: over the sheet the header takes the sheet's own ground, never the stand's)
    const atHead = frame.sheetTop < 36 && frame.sheetBottom > 36;
    const changed = !previous || p !== frame.hero || previous.transfer !== frame.transfer || onStage !== active || atHead !== sheetAtHead;
    sheetAtHead = atHead;
    if (onStage && !active) { smooth.fill(frame.absoluteY); lag.fill(0); }
    activate(onStage, onStage && frame.hero < .8);
    // (the reel's cut under « La Maison »: the film's playhead jumps while the sheet covers the stage)
    if (previous && (frame.cut !== previous.cut || Math.abs(frame.hero - previous.hero) > sv(8))) snapCopy = true;
    p = frame.hero;
    primeFold();
    if (changed || (dirty && onStage)) {
      if (frame.transfer > 0 && frame.transfer < 1 && (!dockRect || !previous?.transfer)) measureDock();
      dirty = false;
      render();
    }
  }) : null;
  const yOfHero = (value: number) => shared ? homeHeroY(value) : st ? st.start + value * (st.end - st.start) : null;
  gsap.ticker.add(tick);
  render();
  // The window can also lose its box after the first measure (see restoreWindowBox): a ResizeObserver sees it go to
  // 0 × 0, the box is rebuilt and the plates are measured again. No cost while the box keeps its size.
  const boxWatch = new ResizeObserver(() => { if (restoreWindowBox()) { measure(); dirty = true; } });
  boxWatch.observe(win_);
  ac.signal.addEventListener("abort", () => boxWatch.disconnect());

  // Lines and fonts: split once the fonts are in (a split before would measure the fallback).
  const fontsReady = document.fonts?.ready ?? Promise.resolve();
  fontsReady.then(() => {
    if (ac.signal.aborted) return;
    buildBlocks();
    target = mobileCopyAt(p);
    if (target !== "hero") { blocks.hero.tl.progress(0); heroBox.setAttribute("data-away", ""); cur = null; }
    director();
    // (in the middle of a scroll the triggers wait for its end: lib/motion/reveal.ts, refreshWhenSettled)
    measure(); dirty = true; ScrollTrigger.refresh(ScrollTrigger.isScrolling());
  });

  // Load the rest of the film after the first screen (and after the intro, which covers the first plates).
  whenIntroDone().then(() => {
    if (ac.signal.aborted) return;
    measure(); dirty = true;
    // (the world's import evaluates three and the stand's model: after the hero's plates are in, never during)
    const go = () => {
      if (ac.signal.aborted) return;
      void loadAll();
      void heroArrived.then(() => { if (!ac.signal.aborted) { void startWorld(); void prepareMaterial(); } });
    };
    const w2 = window as Window & { requestIdleCallback?: (fn: () => void, o?: { timeout: number }) => number };
    const idle = (fn: () => void) => (w2.requestIdleCallback ? w2.requestIdleCallback(fn, { timeout: 900 }) : window.setTimeout(fn, 200));
    if (document.readyState === "complete") idle(go);
    else window.addEventListener("load", () => idle(go), { once: true, signal: ac.signal });
  });

  // Keyboard: a block's link can be reached while it is off screen: bring its moment to the reader.
  const windowOf = (el: HTMLElement): [number, number] | null => {
    if (el.closest(".seuil-hero")) return [0, SCORE.heroCopy * 0.5];
    if (el.closest(".seuil-title")) return [SCORE.title[0], SCORE.title[1]];
    const step = el.closest<HTMLElement>(".seuil-step");
    if (!step) return null;
    const w = SCORE.steps[Number(step.dataset.step) - 1];
    return w ? [w[1], w[2]] : null;
  };
  on(section, "focusin", (e) => {
    const w = windowOf(e.target as HTMLElement);
    if (!w || (p >= w[0] && p < w[1])) return;
    const y = yOfHero((w[0] + w[1]) / 2);
    if (y != null) scrollToTarget(y, { offset: 0, focus: false, cut: false });
  });
  // Orientation and size: plates, the turn and the survey follow the media of the <picture>s.
  const onPortrait = () => {
    if (seq) turnStart();
    void prepareMaterial();
    if (!portraitFilm()) {
      if (monde) void mountWorld();
      else void startWorld();
    }
    ScrollTrigger.refresh();
  };
  mq.portrait.addEventListener("change", onPortrait);
  const onFloors = () => ScrollTrigger.refresh();
  mq.floors.addEventListener("change", onFloors);

  /* « Le reflet » (7 Dec. 2026, the Awwwards review of 3D finesse, after Oryzo: reward the wait). When the visitor has
     rested on the hero about four seconds, one glint crosses the lacquer (sequence.css, under the lacquer's mask), then
     nothing: never twice in one rest, at most once every 30 s, only while the hero holds (its sheen shown) and the stage
     is on screen. Transform and opacity only, in px measured when it plays, so it stays on the compositor.
     The ribbon covers a twelfth of the plate: crossing the whole frame, the glint was on it half a second, at its
     fastest. So its path is read from the mask itself (a 64 px copy, once per mask: the points the lacquer covers), and
     the glint enters the ribbon as it starts and leaves it as it ends, whatever plate is in place. */
  const glint = sheen ? $<HTMLElement>("b", sheen) : null;
  if (glint && sheen) {
    let wait = 0, last = -Infinity, run: Animation | null = null, read = "", spots: Float32Array | null = null;
    const maskOf = () => {
      const cs = getComputedStyle(sheen);
      return /url\(["']?([^"')]+)/.exec(cs.maskImage || cs.webkitMaskImage || "")?.[1] ?? "";
    };
    const readMask = (src: string) => {
      read = src;
      spots = null;
      const img = new Image();
      img.src = src;
      img.decode().then(() => {
        if (read !== src || ac.signal.aborted || !img.naturalWidth) return;
        const W = 64, H = Math.max(1, Math.round((W * img.naturalHeight) / img.naturalWidth));
        const c = document.createElement("canvas");
        c.width = W;
        c.height = H;
        const g = c.getContext("2d", { willReadFrequently: true });
        if (!g) return;
        g.drawImage(img, 0, 0, W, H);
        const d = g.getImageData(0, 0, W, H).data, pts: number[] = [];
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 64) pts.push((x + 0.5) / W, (y + 0.5) / H);
        spots = pts.length ? Float32Array.from(pts) : null;
      }, () => {});
    };
    const play = () => {
      wait = 0;
      const now = performance.now();
      if (run || now - last < 30000 || document.hidden || !active || !has("laque") || p > sv(24)) return;
      if (parseFloat(sheen.style.opacity || "0") < 0.6) return;
      const S = sheen.offsetWidth, Hs = sheen.offsetHeight, w = glint.offsetWidth, h = glint.offsetHeight;
      if (!S || !w) return;
      // the glint runs at 104° (sequence.css): u is the distance across it from the centre, and its half-width, wings
      // included, 2.8 % of the gradient's line; without the mask's points yet, the plate's middle stands in
      const sin = 0.9703, cos = -0.2419, half = 0.028 * (w * sin - h * cos);
      let lo = -0.3 * S * sin, hi = 0.35 * S * sin;
      if (spots && read === maskOf()) {
        lo = Infinity;
        hi = -Infinity;
        for (let k = 0; k < spots.length; k += 2) {
          const u = (spots[k] - 0.5) * S * sin - (spots[k + 1] - 0.5) * Hs * cos;
          if (u < lo) lo = u;
          if (u > hi) hi = u;
        }
      }
      last = now;
      run = glint.animate([
        { transform: `translate3d(${((lo - half) / sin).toFixed(1)}px, 0, 0)`, opacity: 0 },
        { opacity: 1, offset: 0.2 },
        { opacity: 1, offset: 0.8 },
        { transform: `translate3d(${((hi + half) / sin).toFixed(1)}px, 0, 0)`, opacity: 0 },
      ], { duration: 2600, easing: "cubic-bezier(.37, 0, .63, 1)" });
      run.onfinish = run.oncancel = () => { run = null; };
    };
    const offRest = onRepos(resting => {
      window.clearTimeout(wait);
      if (resting) {
        const src = maskOf();
        if (src && src !== read) readMask(src);
      }
      wait = resting ? window.setTimeout(play, 3100) : 0;
      // the scroll takes the light back at once: a glint under way ends four times faster
      if (!resting && run) run.updatePlaybackRate(4);
    });
    ac.signal.addEventListener("abort", () => { offRest(); window.clearTimeout(wait); run?.cancel(); });
  }

  // QA (Playwright): window.__seuil.go(p) lands on a progress; .state() reports the film.
  const wnd = window as unknown as { __seuil?: unknown; __releve?: unknown };
  if (process.env.NODE_ENV !== "production") {
    wnd.__seuil = {
      go(x: number) {
        const y = yOfHero(x);
        if (y == null) return;
        window.scrollTo(0, y); ScrollTrigger.update(); p = x;
        smooth.fill(window.scrollY); lag.fill(0); dirty = true; render();
      },
      state: () => ({ p, ready: [...ready], seqReady, dockRect, landed, turn: !!seq, F, floors, world: worldOn(), armed, releve: releve?.state() ?? null, monde: document.documentElement.getAttribute("data-monde"), cur, target, scale: standScale, rehearsal }),
    };
    wnd.__releve = {
      still: async (kind: "points" | "traits", w: number, h: number) => { if (!releve) return null; const c = await releve.still(kind, w, h); dirty = true; return c.toDataURL("image/png"); },
    };
  }

  return () => {
    ac.abort();
    offMonde();
    seqAbort?.abort();
    seq?.dispose();
    releveAbort?.abort();
    releve?.dispose();
    offFallback?.();
    stageH?.release();
    st?.kill();
    io?.disconnect();
    reelOff?.();
    if (shared) ScrollTrigger.removeEventListener("refresh", refreshReel);
    if (door) {
      door.style.removeProperty("transform"); door.style.removeProperty("transform-origin");
      door.style.removeProperty("--seuil-door-alpha"); door.style.removeProperty("clip-path");
    }
    section.removeAttribute("data-reel-hero");
    section.removeAttribute("data-reel-transfer");
    gsap.ticker.remove(tick);
    mq.portrait.removeEventListener("change", onPortrait);
    mq.floors.removeEventListener("change", onFloors);
    lateTween?.kill();
    Object.values(blocks).forEach(b => b.tl.kill());
    splits.forEach(s => s.revert());
    gsap.set([heroBox, cue, titleBox, ...steps], { clearProps: "opacity,transform,visibility" });
    cue.style.transition = "";
    heroBox.removeAttribute("data-away");
    // back to the static layout: no inline state may survive (a plate left at opacity 0 would blank the still)
    touched.forEach(e => { e.style.removeProperty("opacity"); e.style.removeProperty("visibility"); delete e.dataset.o; });
    for (const e of [sujet.bati, sujet.rouge, sujet.trait, sujet.traitNuit, fond.jour]) if (e) { e.removeAttribute("data-wipe"); e.removeAttribute("data-front"); e.removeAttribute("data-front-in"); e.removeAttribute("data-fold"); }
    for (const e of [fond.rouge, sujet.rouge]) { e?.removeAttribute("data-arrive"); e?.removeAttribute("data-arrived"); }
    stage.removeAttribute("data-landed");
    section.removeAttribute("data-world");
    section.removeAttribute("data-luminous-plate");
    sujet.rouge?.removeAttribute("data-release");
    sujet.rouge?.style.removeProperty("--material-angle");
    section.removeAttribute("data-replier");
    if (groundForced) headerGround("seuil", null);
    for (const el of [plane.fond, plane.sujet, plane.mast, plane.avant, drift.fond, drift.sujet, drift.mast, drift.avant, planBox]) if (el) el.style.transform = "";
    if (planBox) { for (const prop of ["left", "top", "width", "height"]) planBox.style.removeProperty(prop); planBox.style.clipPath = ""; planBox.removeAttribute("data-nu"); }
    win_.style.clipPath = ""; scanBox.style.visibility = "";
    gallery?.style.removeProperty("--gx-arrival");
    lights?.style.removeProperty("--registration"); sheen?.style.removeProperty("--registration");
    sujet.rouge?.removeAttribute("data-release");
    sujet.rouge?.style.removeProperty("--front");
    for (const el of [sujet.rouge, sujet.traitNuit, dockImg]) if (el) el.style.clipPath = "";
    delete wnd.__seuil; delete wnd.__releve;
  };
}
