"use client";

/*
 * « Les barres de cinéma » (owner: the cinematographer pass · direction §9.18, §9.16 « Cinematic transitions »).
 * The home's film sequences play in letterbox: two bars of deep ink slide in from the top and bottom edges when a
 * sequence starts and slide out when it ends. The amount is scrubbed by the scroll at both boundaries (never a pop);
 * a jump (a hash, End) is caught up in about .8 s. The bottom bar is the film's credit line: the act (numeral in
 * Newsreader italic, title in Inter, ivory 60 %) on the left; on the right the act's hairline progress and, during
 * the stand film, the link « Aller aux ateliers » (for the pointer: the real link keeps its place in the stand film
 * and shows itself above the bar for the keyboard). The header capsules float above the top bar (the header reads
 * the night while the bars are in: cinema.ts is the arbiter). No copy lives under a bar: every scene keeps its copy
 * inside the image area.
 *
 * The four sequences of the home (wired below from the page's own geometry and the scenes' progress hooks):
 *   gestes    « Le relevé », from « Un projet, trois gestes. » to « Faire vivre » and the turning stand   act II
 *   ateliers  « Replier » and the passage into the ring of the ateliers                     act III
 *             (II and III are one take: the bars stay in from the dissolve until the ring has formed, and only the
 *             credit line changes, in a blink, as the stand starts to fold away. The letterbox is the scripted film;
 *             it leaves when the ring is the visitor's to turn.)
 *   etudes    « Nos essentiels » into the night, « L'horizon » (Essentiels.tsx publishes its own amount and the
 *             slit: the bars close onto the fil, the ground changes behind them, they reopen from it)   act V
 *   projet    « Le dernier trait », the arrival of the red room (passages/dernier-trait.ts asks itself)  act VI
 * Other scenes may ask too: import { cinema } from "./cinema", or dispatch nothing and call cinema(id, {…}).
 *
 * Ratio: about 2.2 : 1 on desktop (each bar 9 to 11 % of the height), 5 % on phones held upright, none on a phone on
 * its side. Reduced motion: the home has no pinned scene then, so a bar would always cover copy in flow: the letterbox
 * stays out (a scene that asks for it by cinema() still gets bars that appear without movement). Screen readers ignore
 * the bars; the acts exist as real headings in the content.
 */
import { readHomeReel, subscribeHomeReel } from "../../../lib/motion/homeReel";
import { horsSelection } from "../../../lib/motion/hors-selection";
import { useEffect, useRef } from "react";
import { MQ, gsap, prefersReducedMotion } from "../../../lib/motion";
import { UiIcon } from "../../global/ui/icon";
import { ACTES, cinema, type CinemaAct, type CinemaDetail } from "./cinema";
import "./cinema.css";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const span = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
/** svh of the stand film's desktop travel → its progress (components/trace/monde/score.ts). */
const sv = (svh: number) => svh / 600;
/** The entry of the ring, in svh (components/trace/galerie/Galerie.tsx SCORE), for a visit that lands below it. */
const GX_ENTRY = { desk: 90, phone: 64 };

export default function CinemaBars() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const acte = el.querySelector<HTMLElement>(".cine-acte")!;
    const num = el.querySelector<HTMLElement>(".cine-n")!;
    const titre = el.querySelector<HTMLElement>(".cine-titre")!;
    const cartonN = el.querySelector<HTMLElement>(".cine-carton i")!, cartonT = el.querySelector<HTMLElement>(".cine-carton span")!;
    const bar = el.querySelector<HTMLElement>(".cine-progress i")!;
    // --cine on the two bars that read it (cinema.css), not on the box: there it restyled its whole content on every
    // frame of a bar's travel (6 Dec, coût par image)
    const bars = Array.from(el.querySelectorAll<HTMLElement>(".cine-bar--haut, .cine-bar--bas"));
    horsSelection(bars);
    const link = el.querySelector<HTMLAnchorElement>(".cine-link")!;
    const linkLabel = link.querySelector<HTMLElement>(".link-go__label")!;
    const reduce = prefersReducedMotion();
    const ease = gsap.parseEase("mm-in-out") as (v: number) => number;

    /* ── The bars follow the amount asked for ───────────────────────────────────────────────────────── */
    let target = 0, shown = 0, ticking = false, lastAct = "", swap = 0, drawn = -1;
    const draw = () => {
      const v = reduce ? (shown > 0.5 ? 1 : 0) : ease(shown);
      const key = Math.round(v * 1000);
      if (key === drawn) return;
      drawn = key;
      for (const b of bars) b.style.setProperty("--cine", v.toFixed(4));
      el.toggleAttribute("data-on", v > 0.001);
      // the credit line is read once the bar is nearly in; the link is reachable only then
      const lit = v > 0.82;
      if (el.hasAttribute("data-lit") !== lit) { el.toggleAttribute("data-lit", lit); syncLink(); }
      // (a scene that keeps a control in a bar's zone moves it while the bars are in: html[data-cine])
      document.documentElement.toggleAttribute("data-cine", v > 0.5);
    };
    const tick = (_t: number, dt: number) => {
      const d = target - shown;
      if (Math.abs(d) < 0.0015) { shown = target; draw(); gsap.ticker.remove(tick); ticking = false; return; }
      // scrubbed targets are followed closely; a jump is caught up in about .8 s
      shown += d * (1 - Math.exp(-Math.min(dt, 64) / 150));
      draw();
    };
    let wantLink: CinemaDetail["link"] = null;
    const syncLink = () => {
      link.hidden = !wantLink;
      if (wantLink) { if (link.getAttribute("href") !== wantLink.href) link.setAttribute("href", wantLink.href); if (linkLabel.textContent !== wantLink.label) linkLabel.textContent = wantLink.label; }
    };
    // (the act's hairline is exchanged with its title: it never jumps from one act's end to the next one's start)
    const fin = el.querySelector<HTMLElement>(".cine-progress")!;
    let swapping = false, wantBar = 0;
    const writeBar = () => { bar.style.transform = `scaleX(${wantBar.toFixed(4)})`; };
    const setAct = (a: CinemaAct | null | undefined) => {
      const key = a ? `${a.n}|${a.title}` : "";
      if (key === lastAct || !a) return;
      const write = () => { num.textContent = a.n; titre.textContent = a.title; cartonN.textContent = a.n; cartonT.textContent = a.title; acte.removeAttribute("data-swap"); fin.removeAttribute("data-swap"); swapping = false; writeBar(); };
      window.clearTimeout(swap);
      // an act that changes while the bars are in is exchanged in a blink of the credit line; otherwise written
      if (lastAct && shown > 0.5 && !reduce) { swapping = true; acte.setAttribute("data-swap", ""); fin.setAttribute("data-swap", ""); swap = window.setTimeout(write, 220); } else write();
      lastAct = key;
    };
    /* ── « L'horizon »: the bars close toward a line until only a slit of light is left, then reopen from it.
       Scrubbed (no catch-up): the asking scene already follows the scroll. ─────────────────────────────── */
    const haut = el.querySelector<HTMLElement>(".cine-bar--haut")!;
    let baseH = 0, slitOn = false;
    const setSlit = (k: number, y: number) => {
      if (k <= 0.0005 || reduce) {
        if (!slitOn) return;
        slitOn = false;
        for (const v of ["--cine-xt", "--cine-xb", "--cine-fente", "--cine-carton", "--cine-y"]) el.style.removeProperty(v);
        el.removeAttribute("data-fente");
        return;
      }
      if (!slitOn) { baseH = haut.offsetHeight; slitOn = true; el.setAttribute("data-fente", ""); }
      const H = window.innerHeight, half = 1;          // the slit: 2 px of light, centred on the line
      const xt = Math.max(0, (y - half - baseH) * k), xb = Math.max(0, (H - y - half - baseH) * k);
      el.style.setProperty("--cine-xt", xt.toFixed(2) + "px");
      el.style.setProperty("--cine-xb", xb.toFixed(2) + "px");
      // the bars' inner edges catch the light as they meet (0 → 1 over the last third of the closing)
      const f = clamp01((k - 0.62) / 0.38);
      el.style.setProperty("--cine-fente", (f * f * (3 - 2 * f)).toFixed(3));
      // the act's card: the black is a title card while the frame is a slit (the act set above the line, the credit
      // line giving way to it), never an empty screen
      const c = clamp01((k - 0.6) / 0.32);
      el.style.setProperty("--cine-carton", (c * c * (3 - 2 * c)).toFixed(3));
      el.style.setProperty("--cine-y", y.toFixed(1) + "px");
    };
    const onCinema = (e: Event) => {
      const d = (e as CustomEvent<CinemaDetail>).detail;
      if (!d) return;
      setSlit(d.level > 0 ? d.slit ?? 0 : 0, d.slitY ?? 0);
      target = clamp01(d.level);
      if (d.level > 0) {
        wantBar = clamp01(d.progress ?? 0);
        setAct(d.act);
        if (!swapping) writeBar();
        wantLink = d.link ?? null;
        syncLink();
      }
      if (reduce) { shown = target; draw(); return; }
      if (!ticking && Math.abs(target - shown) > 0.0015) { ticking = true; gsap.ticker.add(tick); }
    };
    window.addEventListener("mm:cinema", onCinema);

    /* ── The home's sequences, from the page's own geometry ─────────────────────────────────────────── */
    const seuil = document.querySelector<HTMLElement>("section#seuil");
    const track = seuil?.querySelector<HTMLElement>(".seuil-track") ?? null;
    const gx = document.querySelector<HTMLElement>("section.gx");
    const phoneMQ = window.matchMedia(MQ.mobile);
    const fineMQ = window.matchMedia("(min-width: 768px)");
    let gxEntry: number | null = null;
    let essentiels: { on: number; progress: number } | null = null;
    const onGx = (e: Event) => {
      if (readHomeReel()) return;
      const d = (e as CustomEvent<{ entry?: number; exit?: number; out?: number; mode?: string }>).detail;
      gxEntry = typeof d?.entry === "number" ? d.entry : null;
      // IV · the exit of the ring (direction §9.22 G): half bars come back with the next act while the points gather
      // into the drawing (x .35 → .80), hold over the sage's arrival and leave as « Nos essentiels » shows
      const x = d?.exit ?? 0, o = d?.out ?? 0;
      const on4 = d?.mode === "monde" && !reduce ? 0.4 * span(x, 0.35, 0.8) * (1 - span(o, 0.3, 0.42)) : 0;
      cinema("ateliers-sortie", on4 > 0 ? { on: on4, act: ACTES.essentiels, progress: span(x, 0.35, 1) } : null);
      update();
    };
    const onNe = (e: Event) => {
      if (readHomeReel()) return;
      const d = (e as CustomEvent<{ cine?: { on: number; progress: number; slit?: number; slitY?: number } }>).detail;
      const c = d?.cine ?? null;
      essentiels = c;
      cinema("etudes", c && c.on > 0 ? { on: c.on, act: ACTES.etudes, progress: c.progress, slit: c.slit, slitY: c.slitY } : null);
    };
    const stopReel = subscribeHomeReel(frame => {
      const level = span(frame.hero, sv(158), sv(176)) * (1 - span(frame.transfer, 0, .2));
      cinema("gestes", level > 0 ? { on: level, act: ACTES.gestes, progress: span(frame.hero, sv(160), .82),
        link: { href: "#ateliers", label: "Aller aux ateliers" } } : null);
    });
    function update() {
      if (readHomeReel()) return;
      const H = window.innerHeight;
      if (track && seuil?.hasAttribute("data-film") && !reduce) {
        const r = track.getBoundingClientRect();
        const p = clamp01(-r.top / Math.max(1, r.height - H));
        // II · « Trois gestes »: letterbox enters right at step 1 (01 · Écouter, sv 158 → 176), after the title
        // « Un projet, trois gestes. » has cleared, and stays through steps 1, 2 and 3 until « Replier » (p .88).
        const on2 = p < 0.88 ? span(p, sv(158), sv(176)) : 0;
        const link = p >= 0.06 && p <= 0.87 ? { href: "#ateliers", label: "Aller aux ateliers" } : null;
        cinema("gestes", on2 > 0 ? { on: on2, act: ACTES.gestes, progress: span(p, sv(160), 0.88), link } : null);
        // III · « Replier » folds the film into the first card, which bends onto the ring
        if (gx?.dataset.gx === "monde") {
          const g = gx.getBoundingClientRect();
          const entry = g.top > 0 ? 0 : gxEntry ?? clamp01(-g.top / ((phoneMQ.matches ? GX_ENTRY.phone : GX_ENTRY.desk) * H / 100));
          const on3 = p >= 0.88 ? 1 - span(entry, 0.34, 0.5) : 0;
          cinema("ateliers", on3 > 0 ? { on: on3, act: ACTES.ateliers, progress: (span(p, 0.88, 1) + entry) / 2 } : null);
        } else cinema("ateliers", null);
      } else { cinema("gestes", null); cinema("ateliers", null); }
      // Reduced motion: no pinned scene, every chapter is in flow, so a bar would always lie over copy that scrolls
      // under it (§9.18 « never covering any copy »). The letterbox therefore stays out; the acts remain as the real
      // headings and intertitles of the content.
      // VI · the arrival of the red room: « Le dernier trait » (passages/dernier-trait.ts, armed by Project.tsx)
      // asks for the bars itself, from its own progress.
    }
    let raf = 0;
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); }); };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    window.addEventListener("mm:galerie", onGx);
    window.addEventListener("mm:essentiels", onNe);
    window.addEventListener("mm:intro-done", onScroll);
    // the stand film arms itself (data-film) and the gallery picks its mode after hydration: read again then
    const mo = new MutationObserver(onScroll);
    if (seuil) mo.observe(seuil, { attributes: true, attributeFilter: ["data-film"] });
    if (gx) mo.observe(gx, { attributes: true, attributeFilter: ["data-gx"] });
    update();

    return () => {
      stopReel();
      window.removeEventListener("mm:cinema", onCinema);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("mm:galerie", onGx);
      window.removeEventListener("mm:essentiels", onNe);
      window.removeEventListener("mm:intro-done", onScroll);
      mo.disconnect();
      cancelAnimationFrame(raf);
      window.clearTimeout(swap);
      gsap.ticker.remove(tick);
      for (const id of ["gestes", "ateliers", "ateliers-sortie", "etudes"]) cinema(id, null);
      document.documentElement.removeAttribute("data-cine");
    };
  }, []);

  // The bars are decoration for the eye (aria-hidden). The link on the credit line is a pointer's duplicate of a real
  // link that keeps its place in the document (the stand film's « Aller aux ateliers », which shows itself above the
  // bar when the keyboard reaches it): it takes no focus.
  return <div ref={root} className="cine" data-collide-ignore="" aria-hidden="true">
    <span className="cine-bar cine-bar--haut"/>
    {/* « L'horizon »: the act's card, above the slit while the frame is closed to it */}
    <span className="cine-lueur"/>
    <p className="cine-carton"><i>{ACTES.gestes.n}</i><b> · </b><span>{ACTES.gestes.title}</span></p>
    <div className="cine-bar cine-bar--bas">
      <div className="cine-credit">
        <span className="cine-acte"><i className="cine-n">{ACTES.gestes.n}</i><span className="cine-sep">·</span><span className="cine-titre">{ACTES.gestes.title}</span></span>
        <span className="cine-fin">
          <span className="cine-progress"><i/></span>
          <a className="link-go cine-link" href="#ateliers" hidden tabIndex={-1}>
            <span className="link-go__label">Aller aux ateliers</span>
            <span className="link-go__icon"><UiIcon name="suite"/></span>
          </a>
        </span>
      </div>
    </div>
  </div>;
}
