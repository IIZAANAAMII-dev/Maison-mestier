import { readFileSync } from "node:fs";
import { join } from "node:path";
import { M_BOX, M_PATH, M_TRAIT, M_TRAIT_WIDTH, M_WIDE } from "../graphics/paths";
import BootScript from "../global/BootScript";
import "./impression.css";

// « Le trait » (owner: seuil · direction §4.1, §5.5). Tout commence par un trait : the script M is written in
// Maison red ink on porcelain, swells into the letter, becomes a window onto the red studio (the live hero
// under it, not a picture of it) and opens like a door until the room fills the screen.
//
// The dialog is server-rendered closed. impression-start.js, inline and synchronous, opens it before the first
// paint when the intro plays, owns the clock (no GSAP: it must not wait for hydration) and hands over through
// html[data-intro] = playing → aperture → done and the events mm:intro-aperture / mm:intro-done.
// The scene is opaque markup (dangerouslySetInnerHTML): React never hydrates inside it, so the script may write
// its attributes freely. Only attributes of the dialog itself change otherwise (it suppresses hydration warnings).
const GEOM = JSON.stringify({ box: M_BOX, wide: M_WIDE, swell: M_TRAIT_WIDTH * 1.15 });
// Inlined twice by the App Router (markup + flight data), so it ships without comments or indentation.
const start = readFileSync(join(process.cwd(), "components/trace/impression-start.js"), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/^\s*\/\/.*$/gm, "")
  .replace(/\s+\/\/ .*$/gm, "")
  .replace(/^\s+/gm, "")
  .replace("__GEOM__", GEOM);

// One SVG the size of the viewport: the porcelain field (masked by the M once the window is cut), and the ink
// of the letter (the pen, the solid letter, the 1.25 px rim), all under one transform written by the script.
const scene = `<svg class="trait-scene" width="100%" height="100%" focusable="false" aria-hidden="true">`
  + `<defs>`
  + `<radialGradient id="trait-light" cx="16%" cy="4%" r="125%" gradientUnits="objectBoundingBox">`
  + `<stop offset="0" class="trait-light-0"/><stop offset=".58" class="trait-light-1"/><stop offset="1" class="trait-light-2"/></radialGradient>`
  + `<mask id="trait-window" maskUnits="userSpaceOnUse" x="-10" y="-10" width="20000" height="20000">`
  + `<rect x="-10" y="-10" width="20000" height="20000" fill="#fff"/>`
  + `<path class="trait-hole" d="${M_PATH}" fill="#000"/></mask>`
  + `<clipPath id="trait-outline"><path d="${M_PATH}"/></clipPath>`
  + `</defs>`
  + `<rect class="trait-field" width="100%" height="100%" fill="url(#trait-light)"/>`
  + `<g class="trait-ink">`
  + `<path class="trait-pen" d="${M_TRAIT}" pathLength="1" clip-path="url(#trait-outline)"/>`
  + `<path class="trait-fill" d="${M_PATH}"/>`
  + `<path class="trait-rim" d="${M_PATH}"/>`
  + `</g></svg>`;

export default function Impression() {
  return <>
    <dialog id="trait-intro" className="trait-intro" aria-labelledby="trait-intro-titre" data-chrome-skip="" suppressHydrationWarning>
      <p id="trait-intro-titre" className="sr-only" tabIndex={-1}>Introduction</p>
      <div className="trait-stage" aria-hidden="true" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: scene }}/>
      <p className="trait-name nh" aria-hidden="true">Maison Mestier</p>
      <button type="button" className="trait-skip pill pill--glass pill--sm">Passer l’introduction</button>
    </dialog>
    <BootScript code={start}/>
  </>;
}
