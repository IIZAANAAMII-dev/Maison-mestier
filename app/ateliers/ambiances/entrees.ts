import { EASE, gsap } from "../../../lib/motion";
import type { Ambiance } from "./index";

/*
 * L’entrée de chaque atelier, ajoutée à la timeline d’arrivée d’Atelier.tsx (elle attend donc le lever du rideau de
 * route comme le reste). Seule la fenêtre de couverture et quelques filets bougent ; le titre garde sa propre
 * révélation. Après un vol partagé (la photo arrive déjà à sa place) la fenêtre ne bouge pas ; après « la porte »
 * rien ne bouge (Atelier.tsx n’appelle pas cette fonction).
 *   salons      la photo, vue à travers quatre panneaux de calque, se découvre quand ils se lèvent l’un après
 *               l’autre ; le filet de l’index se trace comme une cote ; le quadrillage du calque se déroule.
 *               Les panneaux ne se lèvent qu’à un chargement direct : sous une feuille de route, c’est déjà un papier
 *               qui se lève sur la photo, et quatre autres derrière lui répétaient le geste en tuiles (jury du 6 déc.
 *               2026) ; la feuille reste alors la seule levée, la cote et le quadrillage se tracent comme ailleurs.
 *   digital     la grille de la page se pose sur l’encre, la photo se rend de haut en bas derrière une ligne de
 *               balayage (l’écran pas encore rendu reste lisible sous elle), le libellé s’écrit à la machine, un
 *               curseur clignote au bout du titre.
 *   lieux       la porte, déjà entrouverte, s’ouvre jusqu’à l’arche entière, puis la lumière entre.
 *   lancements  la salle est dans le noir et la poursuite s’ouvre sur la scène, puis un flash discret (un seul, doux).
 * Personne ne voit un cadre vide quand la feuille de route se lève (6 déc. 2026) : chaque geste part de la levée, à
 * 0 s, sur une photo déjà là (sous un calque, dans le noir, entrouverte), jamais d’un cadre fermé.
 * Les filets, la grille, le libellé et le curseur sont des animations CSS déclenchées par data-entree (ambiances.css).
 * `early` : l’entrée ne se joue que si rien n’a encore été montré tel quel, sous un rideau de route ou pendant les
 * 1,2 s d’un chargement direct (html[data-arrive], où la fenêtre attend déjà dans son premier état). Un script arrivé
 * plus tard laisse la page telle qu’elle est : la fenêtre s’est ouverte seule, par transition CSS (ambiances.css).
 */
/** `covered`: a route cover (sheet, panel, view transition) hides the page until it lifts: the cover is a reveal of its own. */
export type EntreeContext = { scope: HTMLElement; flown: boolean; mobile: boolean; early: boolean; covered: boolean };

/** Lancements: the follow spot's radius, in % of the window's width (ambiances.css draws it): the stage lit when the
 *  sheet leaves, then the whole room (the farthest corner is ≈ 72 % away; the light is whole from 55 % of the ray). */
const SPOT_START = 18, SPOT_END = 140;

export function entree(ambiance: Ambiance | undefined, tl: gsap.core.Timeline, { scope, flown, mobile, early, covered }: EntreeContext): () => void {
  if (!ambiance || !early) return () => {};
  const win = scope.querySelector<HTMLElement>(".ws-aside .ws-window");
  const plane = win?.querySelector<HTMLElement>(".ws-window__plane") ?? null;
  const veil = win?.querySelector<HTMLElement>(".ws-veil") ?? null;
  scope.setAttribute("data-entree", "attente");
  tl.call(() => scope.setAttribute("data-entree", "joue"), [], 0);
  const touched: HTMLElement[] = [];
  const undo: (() => void)[] = [];
  const window_ = !flown && win && plane && veil;
  // the reveals keep rounded corners (6 Dec. 2026: no square corner, even mid-entrance): the system’s small radius
  const rs = parseFloat(getComputedStyle(scope).getPropertyValue("--r-s")) || 16;

  if (window_ && ambiance === "salons" && !covered) {
    const slats = Array.from(veil.querySelectorAll<HTMLElement>("i"));
    touched.push(...slats);
    veil.setAttribute("data-on", "");
    // tracing paper over the photograph, lifted in the order a stand goes up: back wall first (left), the portique
    // last; a direct load only (under a route's sheet, a second paper lifting in four panels repeated the sheet)
    tl.fromTo(slats, { yPercent: 0 }, { yPercent: -101, duration: mobile ? .62 : .74, ease: EASE.inOut, stagger: mobile ? .06 : .075,
      onComplete: () => veil.removeAttribute("data-on") }, 0);
  }

  if (window_ && ambiance === "digital") {
    const scan = veil.querySelector<HTMLElement>(".ws-veil__scan");
    const wire = scan?.querySelector<HTMLElement>(".ws-veil__wire") ?? null;
    if (scan) {
      // the scan line carries, under it, the screen not yet rendered (the photograph dimmed, never a dark frame); it
      // leaves the window by its foot, so nothing has to fade. « Le fil de fer » (12 déc. 2026): on that screen the
      // window at rest is first drawn as its wireframe (left to right, .4 s, like a pen), then the line renders it;
      // the wire stays where it is while the line carries it down (it rides the line, moved back by as much).
      touched.push(scan);
      if (wire) touched.push(wire);
      veil.setAttribute("data-on", "");
      // (the wire is in the layout only while it plays: shown at its first stroke, gone when the line has passed)
      const sweep = (t: gsap.core.Timeline, at: number) => {
        const render = mobile ? .95 : 1.1;
        if (wire) t.set(wire, { display: "block" }, at)
          .fromTo(wire, { opacity: 1, clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: .42, ease: EASE.out }, at);
        t.fromTo(scan, { yPercent: 0 }, { yPercent: 100, duration: render, ease: "power2.inOut", onComplete: () => {
          veil.removeAttribute("data-on");
          if (wire) gsap.set(wire, { display: "none" });
        } }, at + .3);
        if (wire) t.fromTo(wire, { yPercent: 0 }, { yPercent: -100, duration: render, ease: "power2.inOut" }, at + .3);
      };
      // Phones: the window comes under the cover’s text, out of the first screen: its entrance waits for it and plays
      // as a third of it is seen (a render played away from the eyes is a render nobody saw). Until then it is the
      // screen not yet rendered: the photograph dimmed, never empty.
      const below = mobile && win.getBoundingClientRect().top > window.innerHeight * 0.9;
      if (!below) sweep(tl, 0);
      else if (typeof IntersectionObserver !== "undefined") {
        const later = gsap.timeline({ paused: true });
        sweep(later, 0);
        const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); later.play(0); } }, { threshold: 0.34 });
        io.observe(win);
        undo.push(() => { io.disconnect(); later.kill(); });
      } else veil.removeAttribute("data-on");
    }
  }

  if (window_ && ambiance === "lieux") {
    const light = veil.querySelector<HTMLElement>("i");
    touched.push(plane);
    // the door is ajar when the sheet leaves (half the arch already open: never a closed frame) and opens from its
    // middle to the whole arch; the slit keeps the arch of the window, its feet rounded (half the small radius)
    const arch = `round 50% 50% ${rs / 2}px ${rs / 2}px / 46% 46% ${rs / 2}px ${rs / 2}px`;
    tl.fromTo(plane, { clipPath: `inset(0% 24% 0% 24% ${arch})` }, { clipPath: `inset(0% 0% 0% 0% ${arch})`, duration: mobile ? .95 : 1.1, ease: "power2.out", clearProps: "clipPath" }, 0);
    if (light) {
      touched.push(light);
      veil.setAttribute("data-on", "");
      tl.fromTo(light, { xPercent: -100, opacity: 0 }, { xPercent: 100, opacity: 1, duration: 1.5, ease: "power1.inOut" }, .45)
        .to(light, { opacity: 0, duration: .5, ease: EASE.ui, onComplete: () => veil.removeAttribute("data-on") }, 1.58);
    }
  }

  if (window_ && ambiance === "lancements") {
    const nuit = veil.querySelector<HTMLElement>("[data-part='nuit']");
    const flash = veil.querySelector<HTMLElement>("[data-part='flash']");
    veil.setAttribute("data-on", "");
    if (nuit) {
      // the room is in the dark (the photograph readable in it, never a black frame) and the follow spot opens on the
      // stage; its radius (--spot, % of the window: ambiances.css) is drawn from a proxy, on the veil only
      const spot = { r: SPOT_START };
      const draw = () => nuit.style.setProperty("--spot", spot.r.toFixed(2));
      draw();
      tl.fromTo(spot, { r: SPOT_START }, { r: SPOT_END, duration: mobile ? 1.05 : 1.3, ease: "power2.inOut", onUpdate: draw }, 0);
      undo.push(() => nuit.style.removeProperty("--spot"));
    }
    if (flash) {
      touched.push(flash);
      // one press flash, soft (≈ a third of white, 90 ms up, .6 s down): never a strobe
      tl.fromTo(flash, { opacity: 0 }, { opacity: .34, duration: .09, ease: "none" }, mobile ? 1.0 : 1.22)
        .to(flash, { opacity: 0, duration: .6, ease: EASE.out, onComplete: () => veil.removeAttribute("data-on") });
    }
  }

  return () => {
    scope.removeAttribute("data-entree");
    veil?.removeAttribute("data-on");
    touched.forEach(el => gsap.set(el, { clearProps: "transform,opacity,clipPath,display" }));
    undo.forEach(f => f());
  };
}
