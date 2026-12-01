// « Le générique », the markup of the loader (owner: the loader team · direction §9.21 B « Decision »).
// Pure strings, server side only: Impression.tsx pastes them into the closed <dialog id="trait-intro"> as opaque
// markup (React never hydrates inside), and impression-start.js drives them before the first paint.
//
// Layers, back to front: the night field (with the M-shaped hole of the window) · the far dust · the survey points of
// the M · the ink (pen, lacquer letter, rim) · the near dust · the title card (« Maison », « Mestier », the sentence)
// · the two cinema bars (the three gestures; « Acte I · Le seuil », the hairline and the counter).
import { M_BOX, M_PATH, M_TRAIT, M_TRAIT_WIDTH, M_WIDE } from "../../graphics/paths";
import { path } from "../../../lib/maison";

/** Geometry and addresses handed to the inline director (replaces __GEOM__ in impression-start.js). */
export const GEOM = JSON.stringify({
  box: M_BOX, wide: M_WIDE, trait: M_TRAIT_WIDTH, swell: M_TRAIT_WIDTH * 1.15,
  core: path("/releve/releve-core.bin"),
});

// The lacquer of the letter, in the letter's own units (shared by the pen and the solid letter, so the swell never
// pops): lit from the upper left like the red room, deep toward the lower right, one long specular band.
const LAQUE = `<linearGradient id="trait-laque" gradientUnits="userSpaceOnUse" x1="${M_BOX.x}" y1="${M_BOX.y}" x2="${M_BOX.x + M_BOX.w}" y2="${M_BOX.y + M_BOX.h}">`
  + `<stop offset="0" class="trait-laque-0"/><stop offset=".34" class="trait-laque-1"/><stop offset=".47" class="trait-laque-2"/>`
  + `<stop offset=".6" class="trait-laque-1"/><stop offset="1" class="trait-laque-3"/></linearGradient>`;

/** How many widths the ink climbs through from the hairline to the full letter (≈ 2.5 px a step at 1440 × 900). */
const LAC_LAYERS = 24;

const box = `viewBox="0 0 1440 900" preserveAspectRatio="none"`;

/** The stage: field, dust, points, ink. aria-hidden by its wrapper. */
export const SCENE =
  `<svg class="trait-scene trait-scene--field" ${box} focusable="false">`
  + `<defs>`
  + `<radialGradient id="trait-light" cx="16%" cy="0%" r="120%" gradientUnits="objectBoundingBox">`
  + `<stop offset="0" class="trait-light-0"/><stop offset=".62" class="trait-light-1"/><stop offset="1" class="trait-light-2"/></radialGradient>`
  + `<radialGradient id="trait-leak" gradientUnits="userSpaceOnUse" cx="720" cy="450" r="400">`
  + `<stop offset="0" class="trait-leak-0"/><stop offset="1" class="trait-leak-1"/></radialGradient>`
  + `<mask id="trait-window" maskUnits="userSpaceOnUse" x="-10" y="-10" width="40000" height="40000">`
  + `<rect x="-10" y="-10" width="40000" height="40000" fill="#fff"/>`
  + `<path class="trait-hole" d="${M_PATH}" fill="#000"/></mask>`
  + `</defs>`
  + `<g class="trait-ground"><rect class="trait-field" width="100%" height="100%" fill="url(#trait-light)"/>`
  + `<rect class="trait-leak" width="100%" height="100%" fill="url(#trait-leak)"/></g>`
  + `</svg>`
  + `<canvas class="trait-dust trait-dust--far"></canvas>`
  + `<canvas class="trait-points"></canvas>`
  + `<svg class="trait-scene trait-scene--ink" ${box} focusable="false">`
  + `<defs>${LAQUE}<clipPath id="trait-outline"><path d="${M_PATH}"/></clipPath>`
  + `<path id="trait-ligne" d="${M_TRAIT}" pathLength="1"/></defs>`
  + `<g class="trait-ink">`
  // the weight of the ink: LAC_LAYERS strokes of the pen's line, each a little wider, each reaching a little less far
  // behind the nib (the script sets their reach): stacked, a stroke that thickens continuously behind the pen
  + `<g class="trait-lacs" clip-path="url(#trait-outline)" stroke="url(#trait-laque)">`
  + `<use href="#trait-ligne" class="trait-lac"/>`.repeat(LAC_LAYERS)
  + `</g>`
  + `<path class="trait-pen" d="${M_TRAIT}" pathLength="1" clip-path="url(#trait-outline)" stroke="url(#trait-laque)"/>`
  + `<path class="trait-fill" d="${M_PATH}" fill="url(#trait-laque)"/>`
  + `<path class="trait-rim" d="${M_PATH}"/>`
  + `</g></svg>`
  + `<canvas class="trait-dust trait-dust--near"></canvas>`;

/** The title card and the bars (existing words only). aria-hidden by its wrapper. */
export const CARD =
  `<p class="trait-mot trait-mot--a nh"><span class="ln"><span>Maison</span></span></p>`
  + `<p class="trait-mot trait-mot--b nh"><span class="ln"><span>Mestier</span></span></p>`
  + `<p class="trait-sous"><span class="ln"><span>Tout commence par un trait.</span></span></p>`
  + `<div class="trait-bar trait-bar--haut"><div class="trait-gestes"><span>Écouter</span><span>Donner forme</span><span>Faire vivre</span></div></div>`
  + `<div class="trait-bar trait-bar--bas"><div class="trait-credit">`
  + `<span class="trait-acte"><i class="trait-n">Acte I</i><span class="trait-sep">·</span><span>Le seuil</span></span>`
  + `<span class="trait-fin"><span class="trait-progress"><i></i></span>`
  + `<span class="trait-count"><span class="trait-zero">00</span><span class="trait-num">0</span></span></span>`
  + `</div></div>`;
