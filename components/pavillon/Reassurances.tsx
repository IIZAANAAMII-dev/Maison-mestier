"use client";

// « Réassurances » (Anne-Laure, 9 déc. 2026: « des petits macarons de crédibilité », « des réassurances », en attendant
// de pouvoir montrer deux ou trois projets). Owner: intérieurs.
//
// Two bands on the Digital page, after the prototypes and before the red room:
//   « Ce que vous pouvez attendre. »  an ink room where short reassurances slide past, one sentence each;
//   « Avec vos outils. »              the tools, set big in the Maison’s serif, sliding the other way.
// Every sentence restates something the site already says (BANDS, app/ateliers/[slug]/data.ts). Nothing here is a
// partner’s badge: `partners` shows real, official badges only, and is empty until a partner has confirmed a status.
// The house rules hold: the signs come from the house family (the check « valider »), the M is never a seal, the red
// stays on the porcelain (it cannot be read on ink), no second red ground.
//
// Movement. HTML first: the sentences are a plain list that reads, wraps and indexes with no script and under
// « reduce motion » (a grid, no clones, no button). With motion allowed, a small engine takes the list over:
//   · it drifts at a calm pace (gsap.ticker), wraps seamlessly on a modulo, and the copies it needs to fill the screen
//     are marked aria-hidden + inert (a screen reader and the tab key meet each sentence once);
//   · it follows the scroll: faster while the page is thrown, the words lean against it (skew ≤ 4°);
//   · a fine pointer slows it (hover), a drag moves it by hand and lets it go with inertia; the page keeps its native
//     scroll (touch-action: pan-y; a drag starts only on a mostly horizontal gesture);
//   · it sleeps off screen, and a button pauses it (WCAG 2.2.2), one for each band, both for the whole page.
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { PillButton, UiIcon } from "../global/ui";
import { gsap, onScroll, ScrollTrigger } from "../../lib/motion";
import { path } from "../../lib/maison";
import type { AssuranceBand, PartnerBadge } from "../../app/ateliers/[slug]/data";
import "./reassurances.css";

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

type Drag = { down: boolean; on: boolean; id: number; sx: number; sy: number; x: number; t: number; v: number };
type Row = {
  view: HTMLElement; track: HTMLElement; set: HTMLElement;
  dir: 1 | -1;      // which way the band drifts
  base: number;     // px per second at rest
  lean: boolean;    // the words lean against the scroll
  w: number;        // the width of one set, trailing gap included: the period of the loop
  x: number; vx: number; sk: number; slow: number; hover: boolean; drag: Drag;
};

/** The engine. Returns its cleanup. `copies` is told how many sets each band needs to cover the screen while it wraps. */
function drive(el: HTMLElement, paused: () => boolean, copies: (n: number) => void) {
  const rows: Row[] = Array.from(el.querySelectorAll<HTMLElement>("[data-row]")).flatMap(view => {
    const track = view.querySelector<HTMLElement>(".bd-track"), set = view.querySelector<HTMLElement>(".bd-set");
    if (!track || !set) return [];
    return [{
      view, track, set, dir: Number(view.dataset.dir) < 0 ? -1 : 1, base: Number(view.dataset.speed) || 40, lean: view.hasAttribute("data-lean"),
      w: 0, x: 0, vx: 0, sk: 0, slow: 0, hover: false, drag: { down: false, on: false, id: -1, sx: 0, sy: 0, x: 0, t: 0, v: 0 },
    } satisfies Row];
  });
  if (!rows.length) return () => {};

  let vel = 0, run = paused() ? 0 : 1, seen = true;
  const byEl = new Map<Element, Row>(rows.map(r => [r.set, r]));

  // Widths are measured in layout (fractional, untouched by the lean) and again whenever a font or the window changes them.
  const ro = new ResizeObserver(entries => {
    for (const e of entries) {
      const r = byEl.get(e.target);
      if (!r) continue;
      const w = e.borderBoxSize?.[0]?.inlineSize ?? (e.target as HTMLElement).offsetWidth;
      if (w > 0) { if (r.w > 0) r.x *= w / r.w; r.w = w; }
    }
    // the track must reach the screen’s width plus one set (the part that has slid out)
    copies(Math.max(2, ...rows.map(r => (r.w ? Math.ceil(r.view.clientWidth / r.w) + 1 : 2))));
  });
  rows.forEach(r => { ro.observe(r.set); ro.observe(r.view); });

  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { rootMargin: "160px 0px" });
  io.observe(el);
  const off = onScroll(s => { vel = s.velocity; });

  const tick = (_t: number, ms: number) => {
    if (!seen) return;
    const dt = Math.min(ms, 50) / 1000;
    const goal = paused() ? 0 : 1;
    run += (goal - run) * (1 - Math.exp(-dt * 5));          // a pause is a glide to a stop, never a cut
    if (Math.abs(goal - run) < 0.002) run = goal;
    const boost = 1 + Math.min(Math.abs(vel) / 700, 4) * 0.8;   // the page thrown: up to × 4.2
    const lean = clamp(-vel / 420, -4, 4) * run;                // degrees, against the scroll
    for (const r of rows) {
      if (!r.w) continue;
      r.slow += ((r.hover ? 1 : 0) - r.slow) * (1 - Math.exp(-dt * 6));
      if (!r.drag.on) {
        r.x += (r.dir * r.base * run * boost * (1 - 0.85 * r.slow) + r.vx) * dt;
        r.vx *= Math.exp(-dt * 3);                              // a throw settles back to the drift in about a second
        if (Math.abs(r.vx) < 0.5) r.vx = 0;
      }
      r.x = ((r.x % r.w) + r.w) % r.w - r.w;                    // [-w, 0): the copies are identical, so the loop has no seam
      if (r.lean) r.sk += (lean - r.sk) * (1 - Math.exp(-dt * 8));
      r.track.style.transform = `translate3d(${r.x.toFixed(2)}px,0,0)` + (r.lean && Math.abs(r.sk) > 0.01 ? ` skewX(${r.sk.toFixed(3)}deg)` : "");
    }
  };
  gsap.ticker.add(tick);

  const undo: (() => void)[] = [];
  rows.forEach(r => {
    const v = r.view;
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      r.drag = { down: true, on: false, id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, t: e.timeStamp, v: 0 };
    };
    const move = (e: PointerEvent) => {
      const d = r.drag;
      if (!d.down || e.pointerId !== d.id) return;
      if (!d.on) {
        // a drag begins on a mostly horizontal gesture only: a thumb scrolling the page over the band never stops it
        const ax = Math.abs(e.clientX - d.sx), ay = Math.abs(e.clientY - d.sy);
        if (ax < 6 || ax < ay * 1.2) return;
        d.on = true; d.x = e.clientX; d.t = e.timeStamp; r.vx = 0;
        v.setAttribute("data-drag", "");
        try { v.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
        return;
      }
      const dx = e.clientX - d.x, dtm = Math.max(1, e.timeStamp - d.t);
      r.x += dx;
      d.v = d.v * 0.7 + (dx / dtm) * 1000 * 0.3;
      d.x = e.clientX; d.t = e.timeStamp;
    };
    const up = (e: PointerEvent) => {
      const d = r.drag;
      if (!d.down || e.pointerId !== d.id) return;
      const threw = d.on && e.type === "pointerup";
      d.down = false; d.on = false;
      v.removeAttribute("data-drag");
      // the hand lets go at its own speed, which then settles back to the drift
      if (threw) r.vx = clamp(d.v, -2400, 2400) - r.dir * r.base * run * (1 - 0.85 * r.slow);
    };
    const enter = (e: PointerEvent) => { if (e.pointerType === "mouse") r.hover = true; };
    const leave = () => { r.hover = false; };
    v.addEventListener("pointerdown", down);
    v.addEventListener("pointermove", move);
    v.addEventListener("pointerup", up);
    v.addEventListener("pointercancel", up);
    v.addEventListener("pointerenter", enter);
    v.addEventListener("pointerleave", leave);
    undo.push(() => {
      v.removeEventListener("pointerdown", down); v.removeEventListener("pointermove", move);
      v.removeEventListener("pointerup", up); v.removeEventListener("pointercancel", up);
      v.removeEventListener("pointerenter", enter); v.removeEventListener("pointerleave", leave);
      v.removeAttribute("data-drag"); r.track.style.removeProperty("transform");
    });
  });

  return () => { gsap.ticker.remove(tick); off(); io.disconnect(); ro.disconnect(); undo.forEach(f => f()); };
}

/** One band: the real set first (what the page says), then the copies the loop needs (aria-hidden, inert). */
function Marquee({ name, dir, speed, lean, sets, className, children }: {
  name: string; dir: 1 | -1; speed: number; lean?: boolean; sets: number; className?: string; children: ReactNode;
}) {
  return <div className={"bd-view bd-view--" + name} data-row={name} data-dir={dir} data-speed={speed} data-lean={lean ? "" : undefined}>
    <div className="bd-track">
      {Array.from({ length: sets }, (_, k) => <ul key={k} className={"bd-set bd-set--" + name + (className ? " " + className : "")} role="list"
        aria-hidden={k > 0 || undefined} inert={k > 0}>{children}</ul>)}
    </div>
  </div>;
}

export default function Reassurances({ band, partners = [] }: { band: AssuranceBand; partners?: PartnerBadge[] }) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);      // motion allowed and the engine running; false = the static list
  const [copies, setCopies] = useState(2);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  useEffect(() => { pausedRef.current = paused; }, [paused]);

  // « Reduce motion » is read live: the list is static for those who ask for it, and follows the setting if it changes.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setLive(!mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!live || !el) return;
    return drive(el, () => pausedRef.current, n => setCopies(c => (c === n ? c : n)));
  }, [live]);

  // The static list and the marquees do not have the same height: once the page has switched from one to the other,
  // everything under it (the red room’s drawing, the door) is measured again.
  const mounted = useRef(false);
  useIso(() => {
    if (!mounted.current) { mounted.current = true; return; }
    ScrollTrigger.refresh();
  }, [live]);

  const sets = live ? copies : 1;
  const toggle = <div className="bd-pause">
    <PillButton variant="tint" size="sm" iconStart={paused ? "lecture" : "pause"} onClick={() => setPaused(p => !p)}
      aria-label={paused ? "Reprendre le défilement" : "Mettre en pause le défilement"}>
      {paused ? "Reprendre" : "Mettre en pause"}
    </PillButton>
  </div>;

  return <div className="bd" ref={root} data-live={live ? "" : undefined} data-paused={paused ? "" : undefined}>
    <section className="bd-claims" aria-labelledby={id + "a"}>
      <div className="ws-grid">
        <header className="bd-head">
          <h2 className="t-index ws-h2 bd-title" id={id + "a"}>{band.title}</h2>
          {toggle}
        </header>
      </div>
      <div className="bd-room on-dark sq" data-reveal="rise">
        <Marquee name="claims" dir={-1} speed={44} sets={sets}>
          {band.claims.map(c => <li key={c.label} className="bd-card sq">
            <span className="bd-card__tick" aria-hidden="true"><UiIcon name="valider" size={16} /></span>
            <span className="bd-card__text">
              <strong className="t-ui bd-card__label">{c.label}</strong>
              <span className="sr-only">. </span>
              <span className="t-caption bd-card__note">{c.text}</span>
            </span>
          </li>)}
        </Marquee>
      </div>
    </section>

    <section className="bd-tools" aria-labelledby={id + "b"}>
      <div className="ws-grid">
        <header className="bd-head bd-head--tools">
          <div className="bd-head__copy">
            <h2 className="t-index ws-h2 bd-title" id={id + "b"}>{band.toolsTitle}</h2>
            <p className="t-lead bd-lead">{band.toolsLead}</p>
          </div>
          {toggle}
        </header>
      </div>
      <div className="bd-words" data-reveal="rise">
        <Marquee name="tools" dir={1} speed={36} lean sets={sets} className="t-statement">
          {band.tools.map(t => <li key={t.label} className={"bd-word" + (t.accent ? " bd-word--accent" : "")}>
            <span className="bd-word__t">{t.label}</span>
          </li>)}
        </Marquee>
      </div>
      {partners.length > 0 && <div className="ws-grid">
        <ul className="bd-badges" role="list" aria-label="Partenaires">
          {partners.map(b => <li key={b.name}>
            {b.href
              ? <a href={b.href} target="_blank" rel="noopener noreferrer" aria-label={b.name + " (nouvel onglet)"}><img src={path(b.src)} alt={b.name} width={b.width} height={b.height} loading="lazy" decoding="async" /></a>
              : <img src={path(b.src)} alt={b.name} width={b.width} height={b.height} loading="lazy" decoding="async" />}
          </li>)}
        </ul>
      </div>}
    </section>
  </div>;
}
