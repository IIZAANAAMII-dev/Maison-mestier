import { revealLines } from "../../../lib/motion";
import type { Ambiance } from "./index";

/*
 * Les battements d’une ambiance : chaque élément qui joue une fois à son arrivée (une couture déclenchée, un
 * titre, la citation, le récit et son dessin) reçoit data-amb="attente" quand il est sous le premier écran, puis
 * data-amb="joue" quand il entre (les titres et leurs coutures dès leur arrivée à l’écran, le reste un peu plus haut :
 * deux IntersectionObserver par page, aucune mesure dans une boucle). Ce qui est
 * déjà visible au premier écran n’est jamais caché. Les coutures tracées au défilement (Salons, Lieux) n’ont besoin
 * d’aucun script : ambiances.css les lie à leur propre timeline de vue.
 * Mouvement réduit : rien n’est armé, tout est dans son état final.
 */
const ARMED: Record<Ambiance, string> = {
  // the seams that fire on entry (a cue, a render), the titles, the quote, the story and its drawing
  salons: ".ws-h2, .ws-citation, .ws-recit, .ws-vignette, .ws-references",
  digital: ".ws-seam, .ws-h2, .ws-citation, .ws-recit, .ws-vignette, .ws-references",
  lieux: ".ws-h2, .ws-citation, .ws-recit, .ws-references",
  lancements: ".ws-seam, .ws-h2, .ws-citation, .ws-recit, .ws-references, .ws-recits .epreuve > header",
};

export function installAmbiance(scope: HTMLElement, ambiance: Ambiance | undefined, reduce: boolean): () => void {
  if (!ambiance || reduce || typeof IntersectionObserver === "undefined") return () => {};
  const room = scope.querySelector<HTMLElement>(".ws-room");
  const els = Array.from(scope.querySelectorAll<HTMLElement>(ARMED[ambiance]))
    // the door (« Atelier suivant ») is a picture of the next cover: it never plays this page’s beats
    .filter(el => !el.closest(".ws-door"));
  const vh = window.innerHeight;
  // Measure everything first, then write (one layout read for the whole page).
  const below = els.filter(el => el.getBoundingClientRect().top > vh * 0.9);
  const lines: (() => void)[] = [];
  const joue = (entries: IntersectionObserverEntry[], obs: IntersectionObserver) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target as HTMLElement;
      obs.unobserve(el);
      el.setAttribute("data-amb", "joue");
    }
  };
  // The titles, and the seams that announce them, play as soon as they are on screen: waiting for the upper 84 %
  // left a blank at the foot of the screen where a title was due (6 Dec., jury P2, /ateliers/digital/). Played at
  // the same line, a seam still comes before the title below it. The rest (the quote, the story and its drawing)
  // plays once well inside the screen.
  const titres = new IntersectionObserver(joue, { rootMargin: "0px 0px -4% 0px" });
  const io = new IntersectionObserver(joue, { rootMargin: "0px 0px -16% 0px" });
  below.forEach(el => { el.setAttribute("data-amb", "attente"); (el.matches(".ws-h2, .ws-seam") ? titres : io).observe(el); });
  room?.setAttribute("data-amb-room", "");

  // La citation se lit ligne à ligne (Salons : écrite comme une annotation ; Lancements : sous la poursuite).
  const quote = scope.querySelector<HTMLElement>(".ws-citation__texte p");
  if (quote && quote.getBoundingClientRect().top > vh * 0.9) {
    const tw = revealLines(quote, { scrollTrigger: { start: "top 82%" }, delay: ambiance === "lancements" ? 0.25 : 0.1 });
    if (tw) lines.push(() => { tw.scrollTrigger?.kill(); tw.progress(1).kill(); });
  }

  return () => {
    titres.disconnect();
    io.disconnect();
    lines.forEach(f => f());
    els.forEach(el => el.removeAttribute("data-amb"));
    room?.removeAttribute("data-amb-room");
  };
}
