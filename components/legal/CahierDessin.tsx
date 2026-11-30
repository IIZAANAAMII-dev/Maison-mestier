"use client";

/* « Le cahier », the header's drawing (placement K1, audit #16; direction §9.11, §9.14 « traits »). Owner: cahier.
   One small diagram of what the page says, in the house ink, beside the lead on desktop: the M's construction
   (Mentions légales), the form → mail path with nothing between (Confidentialité), four articles on one line (CGV),
   the browser's one drawer (Cookies). It draws itself once, on arrival, then stays: the reading below stays still.
     · Hard load: 250 ms after the fonts (the page has faded in from its ground).
     · Route under a cover: at mm:curtain-lift + .3 s, after the title has risen in its line masks.
     · Doc to doc (« fade »): finished in place, like the title; the crossfade is the only motion.
     · Arrived lower down (an anchor): it draws when it enters.
     · Phones and tablets: no drawing (the header passes there). Reduced motion, no script, print: finished.
   With scripting, the figure waits invisible (app/legal.css) until the arrival blanks it and shows it, so the finished
   drawing never flashes before it draws; a CSS safety shows it finished if the script is late, and then it is left
   alone. It is armed finished (progress 1), so every path that does not draw leaves it whole.
   The plan comes from the server (LegalPage), so the library's other plans stay out of this page's script. */

import { useRef } from "react";
import { Dessin } from "../dessins/Dessin";
import type { Pilote } from "../dessins/anime";
import type { PlanDessin } from "../dessins/types";
import { gsap, MQ, useMotion } from "../../lib/motion";

/** The plan's French name with French typography (U+202F before : ; ! ?, §2.6 rule 6). */
const nom = (label: string) => label.replace(/ (?=[:;!?])/g, "\u202F");

/** Total drawing time: inside the house range (1.2 to 2.4 s), the same for the four documents. */
const DUREE = 1.8;

export default function CahierDessin({ plan, informative = false }: {
  plan: PlanDessin;
  /** The drawing says something the header does not (role="img" with the plan's French name); else aria-hidden. */
  informative?: boolean;
}) {
  const root = useRef<HTMLElement>(null);
  const pilote = useRef<Pilote | null>(null);

  useMotion(root, ({ reduce, scope: fig }) => {
    const ready = () => fig.setAttribute("data-pret", "");
    const finish = () => { pilote.current?.progression(1); ready(); };
    // nothing to draw where the figure is not shown, or under reduced motion (the library keeps it finished)
    if (reduce || !window.matchMedia(MQ.desktop).matches) { finish(); return; }
    // the CSS safety already showed it (a late script): never blank a drawing that is on screen
    if (getComputedStyle(fig).opacity !== "0") { finish(); return; }

    const html = document.documentElement;
    const proxy = { p: 0 };
    let tween: gsap.core.Tween | null = null;
    let io: IntersectionObserver | null = null;
    let wait = 0, safety = 0, done = false;
    const play = () => {
      pilote.current?.progression(0); // blank while still invisible, then shown: no flash of the finished drawing
      ready();
      tween = gsap.to(proxy, { p: 1, duration: DUREE, ease: "none", onUpdate: () => pilote.current?.progression(proxy.p) });
    };
    const arrive = (kind?: string) => {
      if (done) return;
      done = true;
      window.clearTimeout(wait);
      window.clearTimeout(safety);
      if (kind === "fade") { finish(); return; }
      const r = fig.getBoundingClientRect();
      if (r.bottom > 0 && r.top < window.innerHeight * 0.92) { play(); return; }
      // arrived lower down: blank (so nothing to see) until it enters
      pilote.current?.progression(0);
      ready();
      io = new IntersectionObserver(entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        io?.disconnect(); io = null;
        play();
      }, { threshold: 0.22, rootMargin: "0px 0px -6% 0px" });
      io.observe(fig);
    };
    const onLift = (event: Event) => {
      const kind = (event as CustomEvent<{ kind?: string }>).detail?.kind;
      if (kind === "fade") { arrive("fade"); return; }
      window.clearTimeout(wait);
      wait = window.setTimeout(() => arrive(kind), 300);
    };

    const route = html.getAttribute("data-route");
    if (route === "fade") {
      finish(); // doc to doc: the crossfade shows it in place
    } else if (route || html.hasAttribute("data-curtain") || html.hasAttribute("data-vt")) {
      window.addEventListener("mm:curtain-lift", onLift, { once: true });
      safety = window.setTimeout(() => arrive(), 3000);
    } else {
      const fonts = document.fonts;
      Promise.race([fonts ? fonts.ready : Promise.resolve(), new Promise(r => window.setTimeout(r, 900))])
        .then(() => { if (!done) wait = window.setTimeout(() => arrive(), 250); });
    }
    return () => {
      done = true;
      window.clearTimeout(wait);
      window.clearTimeout(safety);
      window.removeEventListener("mm:curtain-lift", onLift);
      io?.disconnect();
      tween?.kill();
      pilote.current?.progression(1);
    };
  }, []);

  return <figure ref={root} className="cahier-dessin" aria-hidden={informative ? undefined : true}>
    {/* armed finished (progress 1): only the arrival blanks it, at the moment it starts to draw */}
    <Dessin plan={plan} tone="ink" progress={1} pilote={pilote} decorative={!informative} label={informative ? nom(plan.label) : undefined} />
  </figure>;
}
