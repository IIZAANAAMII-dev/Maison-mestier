"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { path } from "../../lib/maison";
import { EASE, gsap, prefersReducedMotion } from "../../lib/motion";
import { signalReady } from "../../lib/motion/route";
import { refreshLight } from "../../lib/motion/light";
import { Segmented, UiIcon } from "../global/ui";
import type { Laboratory, LaboView } from "./laboratoryScene";

/** R7: the V03 night panel waits for this page’s first meaningful frame (once per mount; it caps the wait at 1.2 s). */
function ready(flag: { done: boolean }) { if (!flag.done) { flag.done = true; signalReady("laboratoire"); } }

/*
 * Le laboratoire « Le stand, à manipuler » (owner: intérieurs · direction §4.15, §9.2.4, §9.3, §5.3 R7).
 * A live stage on the `jour` studio (lookdev’s renderer, stand-v4). The jour still of the preset is the first
 * picture and the page says it is ready as soon as it is decoded (mm:ready: the route never waits on WebGL); the
 * canvas then crossfades in over the same box (the same camera). Drag to orbit (damped, with inertia); the arrow
 * keys do the same on the focused stage. Bottom centre, a glass-dark capsule: « Ensemble · Matières · Accueil »
 * (three camera presets), a slow turn (one revolution per 40 s, off by default) and, when the renderer can
 * relight the stand, « Soir · Jour » (snapping to the four keys). The parts are named in one caption line above
 * the capsule, never on the model. Phones: a 78 svh stage (the page stays reachable, vertical swipes scroll,
 * horizontal drags orbit); devices that cannot afford live 3D get the three stills in a scroll-snap rail.
 */

type Mode = "poster" | "live" | "stills";
const VIEWS: { id: LaboView; label: string; caption: string }[] = [
  { id: "ensemble", label: "Ensemble", caption: "Portique laqué, comptoir d’accueil et mur d’image" },
  { id: "matieres", label: "Matières", caption: "Portique laqué" },
  { id: "accueil", label: "Accueil", caption: "Comptoir d’accueil" },
];
/** The light keys of the room (LIGHT_RIGS): rouge · aube · matin · jour. */
const KEYS = [
  { t: 0, label: "Soir" },
  { t: 1 / 3, label: "Aube" },
  { t: 2 / 3, label: "Matin" },
  { t: 1, label: "Jour" },
];
const keyOf = (t: number) => KEYS.reduce((a, k) => (Math.abs(k.t - t) < Math.abs(a.t - t) ? k : a), KEYS[0]);
const still = (view: LaboView, ext: "webp" | "avif", portrait = false) => path(`/laboratoire/labo-${view}${portrait ? "-p" : ""}.${ext}`);
const STILL_ALT: Record<LaboView, string> = {
  ensemble: "Le stand de la Maison en studio de jour : le portique laqué rouge, le comptoir d’accueil et le mur d’image sur le socle de pierre.",
  matieres: "Le portique laqué rouge vu de près, son filet champagne et le mur d’image derrière lui.",
  accueil: "Le comptoir d’accueil cannelé, son monogramme en laiton brossé, devant le mur d’image.",
};

/** lookdev’s tiers (stage.ts laboratoireTier), decided without loading three: full / lite live 3D, none = stills. */
function deviceTier(): "full" | "lite" | "none" {
  try { if (!document.createElement("canvas").getContext("webgl2")) return "none"; } catch { return "none"; }
  const nav = navigator as Navigator & { deviceMemory?: number };
  const coarse = matchMedia("(pointer: coarse)").matches;
  if ((nav.deviceMemory ?? 4) <= 2 || (nav.hardwareConcurrency ?? 4) <= 2) return coarse ? "none" : "lite";
  return coarse ? "lite" : "full";
}

function Still({ view, priority, className }: { view: LaboView; priority?: boolean; className?: string }) {
  return <picture className={className} data-lab-view={className ? view : undefined}>
    <source media="(max-width: 767px)" type="image/avif" srcSet={still(view, "avif", true)} width={1170} height={2532} />
    <source media="(max-width: 767px)" srcSet={still(view, "webp", true)} width={1170} height={2532} />
    <source type="image/avif" srcSet={still(view, "avif")} />
    <img src={still(view, "webp")} alt={STILL_ALT[view]} width={1600} height={1000} decoding="async"
      loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} />
  </picture>;
}

/** The studio void at each key (stage.ts VOID: rouge · aube · matin · jour), mixed like the rigs. */
const GROUNDS: [number, number, number][] = [[42, 13, 8], [50, 21, 16], [217, 206, 194], [244, 240, 233]];
function groundAt(t: number): [number, number, number] {
  const x = t * 3, i = Math.min(2, Math.floor(x)), f = x - i;
  return GROUNDS[i].map((c, k) => Math.round(c + (GROUNDS[i + 1][k] - c) * f)) as [number, number, number];
}

export default function ModelViewer() {
  const host = useRef<HTMLDivElement>(null);
  const lab = useRef<Laboratory | null>(null);
  const rail = useRef<HTMLDivElement>(null);
  const poster = useRef<HTMLDivElement>(null);
  const flag = useRef({ done: false });
  const lightTween = useRef<gsap.core.Tween | null>(null);
  const [view, setView] = useState<LaboView>("ensemble");
  const [auto, setAuto] = useState(false);
  const [mode, setMode] = useState<Mode>("poster");
  const [compact, setCompact] = useState(false);
  const [canLight, setCanLight] = useState(false);
  const [light, setLight] = useState(1);
  /* « quiet »: once the visitor handles the stand (a drag, a close-up, the slow turn), the title steps back and
     the stage belongs to the object; « Ensemble » brings the opening composition back. */
  const [quiet, setQuiet] = useState(false);
  const viewRef = useRef(view);
  viewRef.current = view;

  /* ── the poster is the first meaningful frame: ready as soon as it is decoded ── */
  useEffect(() => {
    const img = poster.current?.querySelector<HTMLImageElement>(".lab-poster__still.is-on img");
    if (!img) return;
    let live = true;
    const done = () => { if (live) ready(flag.current); };
    if (img.complete && img.naturalWidth) (img.decode ? img.decode() : Promise.resolve()).then(done, done);
    else img.addEventListener("load", () => (img.decode ? img.decode() : Promise.resolve()).then(done, done), { once: true });
    return () => { live = false; };
  }, []);

  /* ── mount the live stand (dynamic import after the first paint) ── */
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const mobile = matchMedia("(max-width: 767px)");
    setCompact(mobile.matches);
    const tier = deviceTier();
    const f = flag.current;
    if (tier === "none") { setMode("stills"); ready(f); return; }
    const controller = new AbortController();
    let raf = 0;
    const toStills = () => { if (controller.signal.aborted) return; lab.current?.dispose(); lab.current = null; setCanLight(false); setMode("stills"); ready(f); };
    // after the first paint (the still is the LCP), then the stand
    raf = requestAnimationFrame(() => { raf = requestAnimationFrame(async () => {
      try {
        const { mountLaboratory } = await import("./laboratoryScene");
        if (controller.signal.aborted) return;
        const l = await mountLaboratory(el, {
          signal: controller.signal, portrait: mobile.matches, light: tier === "lite", view: viewRef.current,
          onLost: toStills, onInteract: () => { setAuto(false); setQuiet(true); },
        });
        if (controller.signal.aborted) { l.dispose(); return; }
        lab.current = l;
        await l.firstFrame;
        if (controller.signal.aborted) return;
        setMode("live");
        setCanLight(typeof l.setLight === "function");
        ready(f);
      } catch {
        toStills();
      }
    }); });
    return () => {
      cancelAnimationFrame(raf);
      controller.abort();
      lightTween.current?.kill();
      lab.current?.dispose();
      lab.current = null;
    };
  }, []);

  /* The same fragment works before hydration, in the live model and in the mobile photo rail. */
  const alignRail = useCallback((v: LaboView, animate = false) => {
    const strip = rail.current;
    const card = strip?.querySelector<HTMLElement>(`[data-view="${v}"]`);
    const first = strip?.querySelector<HTMLElement>("[data-view]");
    if (strip && card && first) strip.scrollTo({
      left: card.offsetLeft - first.offsetLeft, behavior: animate ? "smooth" : "instant",
    });
  }, []);
  const selectPreset = useCallback((v: LaboView, animate = false) => {
    viewRef.current = v;
    setView(v);
    setQuiet(v !== "ensemble");
    lab.current?.setView(v, animate);
    alignRail(v, animate);
  }, [alignRail]);
  const choose = (next: string) => {
    const preset = VIEWS.find(v => v.id === next);
    if (!preset) return;
    if (VIEWS.some(v => "#" + v.id === location.hash)) {
      history.replaceState(history.state, "", "#" + preset.id);
    }
    selectPreset(preset.id, !prefersReducedMotion());
  };
  useEffect(() => {
    const applyView = () => {
      const preset = VIEWS.find(v => "#" + v.id === location.hash);
      if (preset) selectPreset(preset.id);
    };
    applyView();
    window.addEventListener("hashchange", applyView);
    return () => window.removeEventListener("hashchange", applyView);
  }, [mode, selectPreset]);
  useEffect(() => { lab.current?.setAutoTurn(auto); }, [auto, mode]);

  /* « Soir · Jour »: the drag (or the arrow keys) relights at once; on release the light settles on its key */
  /* The page takes the room's light: the stage's ground is the studio void behind the sweep (its canvas edges dissolve
     into it, never a band), the copy and the header turn to light text once the room is darker than mid-grey. */
  const stage = useRef<HTMLElement>(null);
  const evening = useRef(false);
  const relight = useCallback((t: number) => {
    const v = Math.min(1, Math.max(0, t));
    setLight(t);
    lab.current?.setLight?.(v);
    const el = stage.current;
    if (!el) return;
    const [r, g, b] = groundAt(v);
    el.style.setProperty("--lab-ground", `rgb(${r} ${g} ${b})`);
    const dark = 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
    if (dark !== evening.current) {
      evening.current = dark;
      el.toggleAttribute("data-evening", dark);
      el.setAttribute("data-hour", dark ? "laque" : "jour");
      refreshLight();
    }
  }, []);
  const settleLight = (from: number) => {
    const to = keyOf(from).t;
    lightTween.current?.kill();
    if (prefersReducedMotion() || Math.abs(to - from) < 0.002) { relight(to); return; }
    const o = { t: from };
    lightTween.current = gsap.to(o, { t: to, duration: 0.5, ease: EASE.sheet, onUpdate: () => relight(Math.min(1, Math.max(0, o.t))) });
  };

  /* the rail (stills on phones) tells the segmented control which still is in front */
  useEffect(() => {
    const r = rail.current;
    if (mode !== "stills" || !r) return;
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting && e.intersectionRatio > 0.6) setView((e.target as HTMLElement).dataset.view as LaboView);
    }, { root: r, threshold: [0.6] });
    r.querySelectorAll("[data-view]").forEach(n => io.observe(n));
    return () => io.disconnect();
  }, [mode]);

  /* the keyboard turns the stand like a drag (←/→ around, ↑/↓ higher or lower) */
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const l = lab.current;
    if (!l) return;
    const step = event.shiftKey ? 0.6 : 0.22;
    const map: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, -0.06], ArrowDown: [0, 0.06] };
    const m = map[event.key];
    if (!m) return;
    event.preventDefault();
    setAuto(false);
    setQuiet(true);
    l.nudge(m[0], m[1]);
  };

  const caption = VIEWS.find(v => v.id === view)!.caption;
  const stills = mode === "stills";
  const key = keyOf(light);

  return <section ref={stage} className="lab-stage" data-mode={mode} data-quiet={(quiet && mode !== "poster") || undefined} data-hour="jour" aria-labelledby="lab-titre">
    {VIEWS.map(v => <span key={v.id} id={v.id} className="lab-view-anchor" aria-hidden="true" />)}
    {!(stills && compact) && <>
      {/* the jour still of the preset: the first picture, and the stills mode on large screens */}
      <div ref={poster} className="lab-poster" aria-hidden={mode === "live" || undefined}>
        {VIEWS.map(v => <Still key={v.id} view={v.id} priority={v.id === "ensemble"}
          className={"lab-poster__still" + (v.id === (stills ? view : "ensemble") ? " is-on" : "")} />)}
      </div>
      <div ref={host} className="lab-canvas" tabIndex={mode === "live" ? 0 : -1} role="group" onKeyDown={onKey}
        aria-label="La maquette du stand en 3D" aria-describedby="lab-aide" />
    </>}

    <div className="lab-copy">
      <h1 className="t-statement lab-copy__title" id="lab-titre">Le laboratoire</h1>
      <p className="t-lead lab-copy__lead">{mode === "live" ? "La maquette du stand, à tourner du bout des doigts." : "Le stand en trois vues, du portique au comptoir."}</p>
    </div>

    {stills && compact && <div ref={rail} className="lab-rail" tabIndex={0} role="group" aria-label="Trois vues de la maquette">
      {VIEWS.map(v => <figure key={v.id} className="lab-rail__card" data-view={v.id}>
        <div className="media sq lab-rail__media"><Still view={v.id} priority={v.id === "ensemble"} /></div>
        <figcaption>{v.caption}</figcaption>
      </figure>)}
    </div>}

    {/* keyed by mode: the controls that come with the model are a new dock (it rises in, laboratoire.css), not the
        poster's dock growing by a row, which pushed its caption up 90 px (a layout shift on phones) */}
    <div className="lab-dock" key={mode} data-light={canLight || undefined}>
      {mode !== "poster" && !(stills && compact) && <p className="t-caption lab-caption" aria-live="polite"><span key={view}>{caption}</span></p>}
      {mode === "poster" && <nav className="lab-stills-links t-ui" aria-label="Points de vue du stand">
        {VIEWS.map(v => <a key={v.id} href={"#" + v.id}>{v.label}</a>)}
      </nav>}
      {mode !== "poster" && <div className="lab-controls glass-dark on-dark">
        <div className="lab-controls__row">
          <Segmented label="Point de vue" value={view} onChange={choose} options={VIEWS.map(v => ({ value: v.id, label: v.label }))} />
          {mode === "live" && <>
            <span className="lab-controls__rule" aria-hidden="true" />
            <button type="button" className="lab-controls__turn" aria-pressed={auto} onClick={() => { setAuto(a => !a); if (!auto) setQuiet(true); }}
              aria-label={auto ? "Arrêter la rotation lente" : "Rotation lente"}>
              <UiIcon name={auto ? "pause" : "lecture"} />
            </button>
          </>}
        </div>
        {canLight && <div className="lab-light">
          <span className="lab-light__end" aria-hidden="true">Soir</span>
          <input className="lab-light__range" type="range" min={0} max={1} step={0.01} value={light}
            aria-label="Lumière, du soir au jour" aria-valuetext={key.label}
            style={{ ["--t" as string]: light }}
            onChange={e => { lightTween.current?.kill(); relight(parseFloat(e.currentTarget.value)); }}
            onPointerUp={e => settleLight(parseFloat(e.currentTarget.value))}
            onKeyUp={e => { if (/Arrow|Home|End|Page/.test(e.key)) settleLight(parseFloat(e.currentTarget.value)); }} />
          <span className="lab-light__end" aria-hidden="true">Jour</span>
        </div>}
      </div>}
    </div>

    <p id="lab-aide" className="sr-only">Faites glisser, ou utilisez les flèches du clavier, pour tourner autour du stand.</p>
  </section>;
}
