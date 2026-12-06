"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { HOME_CHAPTERS } from "../../lib/motion/destinations";
import { isRouteRunning } from "../../lib/motion/route";
import { landingsOf, onScroll } from "../../lib/motion/scroll";
import { horsSelection } from "../../lib/motion/hors-selection";
import { solOf, type Sol } from "../global/curseur/pointeur";
import "./fil.css";

/**
 * « Le fil » (client, 6 Dec: « jouer avec le scroll… pour faire une réelle histoire »): the home's chapters as a thread
 * in the left margin, on wide screens. Each chapter is a knot and a real link to its anchor (the deep links of the
 * menu's « Chapitres », plus the two sections the page names in its own titles); an ink point runs down the thread
 * with the reading, from one knot to the next; entering a chapter writes its name beside its knot for a moment, like a
 * running head; pointing at the thread or tabbing into it shows every name. It takes the ink of the ground it stands
 * on (read like the cursor's: ink on paper, vergé on night and on the lacquer), never the red (the ribbon is the one
 * red moment). Off over the threshold (the opening stays bare) and once the page lifts off the colophon. Mounted on
 * <body>, above the page and under the header, the curtains and the menu. The geometry is read when the page is
 * measured (at rest: never under a route's curtain, in an idle moment after it, every chapter in one layout); a scroll
 * frame only moves the point; the ground is read a few times a second while the page moves.
 * References: Telha Clarke (the step being read in ink within the whole sentence), WGB (the column that follows).
 */
type Chapitre = { id: string; label: string };
const CHAPITRES: Chapitre[] = HOME_CHAPTERS.flatMap(c => {
  const id = c.chapter ?? c.href.split("#")[1] ?? "";
  const own = { id, label: c.label };
  // « Nos essentiels. » and « Études de création » close the ateliers (the page's own titles)
  return id === "ateliers" ? [own, { id: "essentiels", label: "Nos essentiels" }, { id: "etudes", label: "Études de création" }] : [own];
});
const N = CHAPITRES.length;
const WIDE = "(min-width: 1024px) and (min-height: 600px)";
// the running head stays just long enough to be read, then frees the margin it overlaps (the copy starts at --margin)
const SHOWN_MS = 1200;
const GROUND_MS = 180;

export default function Fil() {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const root = useRef<HTMLElement>(null);
  useEffect(() => setHost(document.body), []);

  useEffect(() => {
    const nav = root.current;
    const list = nav?.querySelector<HTMLElement>(".fil__liste");
    const point = nav?.querySelector<HTMLElement>(".fil__point");
    if (!host || !nav || !list || !point) return;
    horsSelection([point]); // (moved every frame: lib/motion/hors-selection.ts)
    const items = Array.from(nav.querySelectorAll<HTMLElement>(".fil__chapitre"));
    const wide = window.matchMedia(WIDE);
    let stops: number[] = [];
    let vh = window.innerHeight, lift = Infinity, thread = 0, x = 0;
    let active = -2, on: boolean | null = null, at = -1, ready = false, sol: Sol | null = null, yields = false;
    let timer = 0, settle = 0, idle = 0, grounding = 0;

    // the ground under the middle of the thread (the thread itself stepped over)
    const ground = () => {
      grounding = 0;
      if (!ready) return;
      const under = document.elementsFromPoint(x, vh / 2).find(el => !nav.contains(el));
      let next: Sol = under ? solOf(under) : "clair";
      // the film's rooms (night, then day) play inside the lacquered threshold: the page's hour, read on the same
      // middle line by the light watcher (html[data-hour]), says which one is on screen
      if (next === "laque") {
        const hour = document.documentElement.getAttribute("data-hour");
        if (hour === "nuit") next = "sombre"; else if (hour === "jour") next = "clair";
      }
      if (next !== sol) { sol = next; nav.setAttribute("data-sol", next); }
    };

    const paint = (y: number) => {
      if (!ready) return;
      // the chapter being read: the last whose landing is above the reading line
      const line = y + vh * .4;
      let i = 0;
      for (let k = 0; k < N; k++) if (stops[k] <= line) i = k;
      // « Nos essentiels » hangs its signet (the lacquered ribbon's end) in this very margin: the thread gives way to
      // the ribbon for the chapter, rather than two lines fighting for one column
      if (i !== active) yields = CHAPITRES[i]?.id === "essentiels" && !!document.querySelector(".ne[data-ne-reel]");
      const show = y > vh * .55 && y < lift && !yields;
      const was = on;
      if (show !== on) { on = show; nav.toggleAttribute("data-on", show); }
      if (show && !grounding) grounding = window.setTimeout(ground, GROUND_MS);
      if (i !== active) {
        const announce = active >= 0 && show && was === true;
        active = i;
        items.forEach((item, k) => {
          if (k === i) item.setAttribute("aria-current", "location"); else item.removeAttribute("aria-current");
        });
        if (announce) {
          nav.setAttribute("data-annonce", "");
          window.clearTimeout(timer);
          timer = window.setTimeout(() => nav.removeAttribute("data-annonce"), SHOWN_MS);
        }
      }
      // the point: on the knot of the chapter being read, then on its way to the next one
      const next = stops[i + 1];
      const f = next !== undefined && next > stops[i] ? Math.min(1, Math.max(0, (line - stops[i]) / (next - stops[i]))) : 0;
      const px = ((i + f) / (N - 1)) * thread;
      if (Math.abs(px - at) > .25) { at = px; point.style.transform = `translate3d(0, ${px.toFixed(2)}px, 0)`; }
    };

    const measure = () => {
      idle = 0;
      if (!wide.matches) { ready = false; return; }
      vh = window.innerHeight;
      // where each chapter's link lands (the same measure as the jump); a missing anchor keeps its predecessor's place
      const els = CHAPITRES.map(c => document.getElementById(c.id));
      const found = els.filter((el): el is HTMLElement => !!el);
      const landings = landingsOf(found);
      let last = 0, k = 0;
      stops = els.map(el => (el ? (last = landings[k++]) : last));
      const main = document.querySelector("body > main");
      lift = main ? main.getBoundingClientRect().bottom + window.scrollY - vh * 1.05 : Infinity;
      const box = list.getBoundingClientRect();
      thread = box.height;
      x = box.left + box.width / 2;
      ready = true;
      at = -1;
      active = -2; // re-read the chapter (and whether the signet is out) without announcing it
      paint(window.scrollY);
      ground();
    };
    const ric = window.requestIdleCallback?.bind(window), cic = window.cancelIdleCallback?.bind(window);
    const unidle = () => { if (!idle) return; if (cic) cic(idle); else window.clearTimeout(idle); idle = 0; };
    // the triggers come in bursts (a route: the mount, the body's sizes, mm:curtain-done, the fonts): one measure, once
    // they are over and the curtain is off (the boot cover's safety lifts it without an event: it is looked at, not
    // waited for), when the page has a free moment rather than on the destination's first frames
    const wait = () => {
      if (isRouteRunning()) { settle = window.setTimeout(wait, 250); return; }
      settle = 0;
      idle = ric ? ric(measure, { timeout: 700 }) : window.setTimeout(measure, 120);
    };
    const later = () => { window.clearTimeout(settle); unidle(); settle = window.setTimeout(wait, 160); };

    const off = onScroll(s => paint(s.y));
    const size = new ResizeObserver(later);
    size.observe(document.body);
    window.addEventListener("resize", later);
    window.addEventListener("load", later);
    window.addEventListener("mm:curtain-done", later);
    wide.addEventListener("change", later);
    document.fonts?.ready.then(later);
    later();
    return () => {
      off();
      size.disconnect();
      window.clearTimeout(timer);
      window.clearTimeout(settle);
      unidle();
      window.clearTimeout(grounding);
      window.removeEventListener("resize", later);
      window.removeEventListener("load", later);
      window.removeEventListener("mm:curtain-done", later);
      wide.removeEventListener("change", later);
    };
  }, [host]);

  if (!host) return null;
  return createPortal(<nav ref={root} className="fil" aria-label="Chapitres de l’accueil" data-sol="clair" style={{ "--n": N } as CSSProperties}>
    <ol className="fil__liste">
      {CHAPITRES.map((c, i) => <li key={c.id} className="fil__chapitre" style={{ "--i": i } as CSSProperties}>
        <a className="fil__lien" href={"#" + c.id}>
          <span className="fil__noeud" aria-hidden="true"/>
          <span className="fil__nom">{c.label}</span>
        </a>
      </li>)}
    </ol>
    <span className="fil__point" aria-hidden="true"/>
  </nav>, host);
}
