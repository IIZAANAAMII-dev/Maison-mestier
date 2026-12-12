/*
 * « Le livre animé » : la salle de l’atelier Digital (12 déc. 2026, retours : « encore plus incroyable… surtout de
 * l’interaction… 10 fois plus impressionnant »). Owner: Atelier.tsx (the Digital atelier only); styles in
 * livre-anime.css; the scene itself in livre-anime-scene.ts (three.js, one chunk loaded on demand).
 *
 * The page is a pop-up book of paper on the night bench, under a brass lamp that the visitor holds with the pointer:
 * one spread per chapter (the cover, « Ce qu’on fait », the four steps), its leaves turned by the scroll. The book
 * stands on a stage as high as the screen behind the reading (on phones, a band at the top of the room).
 * This module decides whether the visit opens the book in WebGL and loads it; otherwise (no WebGL2, little memory,
 * Save-Data, ?monde=0, a lost context) it shows a still of the book, as the page does without script (<noscript>).
 * It also prints the address typed in the cover’s field in the book, letter by letter.
 * Decorative: every chapter says in words what its spread shows (the stage is aria-hidden).
 */
import { mondeFlag } from "../trace/monde/gate";
import { path } from "../../lib/maison";
import type { LivreScene } from "./livre-anime-scene";

export type LivreAnime = {
  /** The arrival: the lamp flickers on and the cover’s spread rises (called by the page’s arrival, after its curtain). */
  boot(): void;
  /** No arrival (reduced motion, after the door): the book is simply there. */
  still(): void;
  /** Measures the chapters again (the page calls it whenever ScrollTrigger measures). */
  measure(): void;
  destroy(): void;
};

/** The still of the book (the cover’s spread), for the visits that do not open it in WebGL and without script. */
export const LIVRE_STILL = "/interieurs/livre-anime.webp";
/** The pictures printed in the book: three of the Maison’s photographs, and its monogram in ink. */
const ASSETS = {
  photos: ["/metiers/v4/evenements.webp", "/metiers/v4/stands.webp", "/metiers/v4/identite.webp"] as [string, string, string],
  mono: "/charte/monogramme-encre.svg",
};

/** Whether this visit may open the book in WebGL (cheap, synchronous; the context itself is tested by the scene).
 *  The home’s gates (components/trace/monde/gate.ts) less reduced motion, which the book answers with its stills. */
export function livreCapable(): boolean {
  if (typeof window === "undefined") return false;
  const flag = mondeFlag();
  if (flag === "0") return false;
  if (typeof (window as Window & { WebGL2RenderingContext?: unknown }).WebGL2RenderingContext === "undefined") return false;
  if (flag === "1") return true;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if ((nav.deviceMemory ?? 8) <= 2) return false;
  if (nav.connection?.saveData) return false;
  return true;
}

type Options = {
  reduce: boolean;
  /** The chapters, in order: the cover, « Ce qu’on fait », the steps. */
  sections: () => HTMLElement[];
  /** The reading column (the cover): the book stands in the free space beside it. */
  reading: () => HTMLElement | null;
  /** The cover’s address field (« Votre site actuel, pour un premier regard »). */
  field: HTMLInputElement | null;
  /** The room: it shows the hand while a page corner can be turned with a click. */
  room: HTMLElement;
};

export function installLivreAnime(stage: HTMLElement, o: Options): LivreAnime {
  const canvas = stage.querySelector("canvas");
  let scene: LivreScene | null = null, dead = false, want: boolean | null = null, safety = 0;
  /** The designed still in place of the canvas (lazy: only the visits that need it load it). */
  const showStill = () => {
    if (dead) return;
    canvas?.remove();
    if (!stage.querySelector("img.livre__still")) {
      const img = new Image(); img.className = "livre__still"; img.alt = ""; img.decoding = "async"; img.src = path(LIVRE_STILL);
      stage.append(img);
    }
    stage.setAttribute("data-livre", "still");
  };
  if (!canvas || !livreCapable()) { showStill(); return { boot() {}, still() {}, measure() {}, destroy() { dead = true; } }; }

  const onInput = () => scene?.setAddress(o.field?.value ?? "");
  o.field?.addEventListener("input", onInput);
  import("./livre-anime-scene")
    .then(m => m.createLivreScene({
      canvas, stage, cursorHost: o.room, sections: o.sections, reading: o.reading, reduce: o.reduce,
      band: () => window.matchMedia("(max-width: 767px)").matches,
      assets: { photos: ASSETS.photos.map(path) as [string, string, string], mono: path(ASSETS.mono) },
      onLost: () => { scene?.destroy(); scene = null; showStill(); },
    }))
    .then(s => {
      if (dead) { s.destroy(); return; }
      scene = s; stage.setAttribute("data-livre", "on");
      if (o.field?.value) s.setAddress(o.field.value);
      if (want !== null) s.start(want);
      // (the page’s arrival calls boot or still; if it never does, the book opens all the same)
      else safety = window.setTimeout(() => s.start(!o.reduce), 4000);
    })
    .catch(() => showStill());

  return {
    boot() { if (want === null) want = true; scene?.start(want); window.clearTimeout(safety); },
    still() { if (want === null) want = false; scene?.start(want); window.clearTimeout(safety); },
    measure() { scene?.measure(); },
    destroy() {
      dead = true; window.clearTimeout(safety);
      o.field?.removeEventListener("input", onInput);
      scene?.destroy(); scene = null;
    },
  };
}
