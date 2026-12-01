// « Le générique », the markup of the loader (owner: the loader team · direction §9.21 B « Decision »).
// Pure strings, server side only: Impression.tsx pastes them into the closed <dialog id="trait-intro"> as opaque
// markup (React never hydrates inside), and impression-start.js drives them before the first paint.
//
// Layers, back to front: the night field (with the M-shaped hole of the window) · the far dust · the survey points of
// the M · the weight of the ink (a canvas: one variable-width stroke) · the ink (pen, lacquer letter, rim) · the near
// dust · the rest of the logo (the rule and « aison / estier », beside the M as on the logo) · the two cinema bars
// (the skip above; the hairline and the counter below). Nothing else: no words in the bars, no sentence (1 Dec).
// the logo (graphics/paths.ts LOGO_*): the brush M the pen writes, and the rule and « aison / estier » beside it
import {
  LOGO_AISON, LOGO_ESTIER, LOGO_M_BOX as M_BOX, LOGO_M_PATH as M_PATH, LOGO_M_TRAIT as M_TRAIT,
  LOGO_M_TRAIT_WIDTH as M_TRAIT_WIDTH, LOGO_M_WIDE as M_WIDE, LOGO_RULE, LOGO_SCRIPT_BOX,
} from "../../graphics/paths";
import { path } from "../../../lib/maison";

/** Points along M_TRAIT at equal arclength (the pen's line, as the dash measures it), and its length. Measured here,
 *  once, on the server: 420 getPointAtLength calls cost ≈ 50–70 ms before the first paint in the browser. */
const LINE_SAMPLES = 420;
function sampleLine(d: string, n: number) {
  const v = (d.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number);
  // M x y, then absolute C segments only (asserted: the path has no other command)
  if (/[^MC\d\s.,e-]/i.test(d)) throw new Error("M_TRAIT: only M and C are sampled");
  const px = [v[0]], py = [v[1]], acc = [0];
  for (let i = 2; i + 5 < v.length; i += 6) {
    const x0 = px[px.length - 1], y0 = py[py.length - 1];
    const [x1, y1, x2, y2, x3, y3] = v.slice(i, i + 6);
    for (let k = 1; k <= 48; k++) {
      const t = k / 48, u = 1 - t;
      const x = u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3;
      const y = u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
      acc.push(acc[acc.length - 1] + Math.hypot(x - px[px.length - 1], y - py[py.length - 1]));
      px.push(x); py.push(y);
    }
  }
  const len = acc[acc.length - 1], out: number[] = [];
  for (let i = 0, j = 0; i < n; i++) {
    const s = (len * i) / (n - 1);
    while (j < acc.length - 2 && acc[j + 1] < s) j++;
    const q = (s - acc[j]) / (acc[j + 1] - acc[j] || 1);
    out.push(Math.round((px[j] + (px[j + 1] - px[j]) * q) * 10) / 10, Math.round((py[j] + (py[j + 1] - py[j]) * q) * 10) / 10);
  }
  return { line: out, len: Math.round(len) };
}

/** Geometry and addresses handed to the inline director (replaces __GEOM__ in impression-start.js). */
export const GEOM = JSON.stringify({
  box: M_BOX, wide: M_WIDE, trait: M_TRAIT_WIDTH, swell: M_TRAIT_WIDTH * 1.15,
  // the whole lockup's horizontal extent (the M's left edge → the script's right edge) and the script's box
  lock: { x0: M_BOX.x, x1: LOGO_SCRIPT_BOX.x + LOGO_SCRIPT_BOX.w }, script: LOGO_SCRIPT_BOX, rule: LOGO_RULE,
  ...sampleLine(M_TRAIT, LINE_SAMPLES),
  core: path("/releve/releve-core.bin"),
});

// The lacquer of the letter, in the letter's own units (shared by the pen and the solid letter, so the swell never
// pops): lit from the upper left like the red room, deep toward the lower right, one long specular band.
const LAQUE = `<linearGradient id="trait-laque" gradientUnits="userSpaceOnUse" x1="${M_BOX.x}" y1="${M_BOX.y}" x2="${M_BOX.x + M_BOX.w}" y2="${M_BOX.y + M_BOX.h}">`
  + `<stop offset="0" class="trait-laque-0"/><stop offset=".34" class="trait-laque-1"/><stop offset=".47" class="trait-laque-2"/>`
  + `<stop offset=".6" class="trait-laque-1"/><stop offset="1" class="trait-laque-3"/></linearGradient>`;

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
  + `<path class="trait-hole" d="${M_PATH}" fill="#fff"/></mask>`
  + `</defs>`
  + `<g class="trait-ground" mask="url(#trait-window)"><rect class="trait-field" width="100%" height="100%" fill="url(#trait-light)"/>`
  + `<rect class="trait-leak" width="100%" height="100%" fill="url(#trait-leak)"/></g>`
  + `</svg>`
  + `<canvas class="trait-dust trait-dust--far"></canvas>`
  + `<canvas class="trait-points"></canvas>`
  // the weight of the ink behind the nib: one stroke whose width follows the age of the line (drawn by the script,
  // clipped by the outline, in the lacquer read from the gradient below)
  + `<canvas class="trait-encre"></canvas>`
  + `<svg class="trait-scene trait-scene--ink" ${box} focusable="false">`
  + `<defs>${LAQUE}<clipPath id="trait-outline"><path d="${M_PATH}"/></clipPath></defs>`
  + `<g class="trait-ink">`
  + `<path class="trait-pen" d="${M_TRAIT}" pathLength="1" clip-path="url(#trait-outline)" stroke="url(#trait-laque)"/>`
  + `<path class="trait-fill" d="${M_PATH}" fill="url(#trait-laque)"/>`
  + `<path class="trait-rim" d="${M_PATH}"/>`
  + `</g></svg>`
  + `<canvas class="trait-dust trait-dust--near"></canvas>`;

/** The rest of the logo and the bars (no words but the skip). aria-hidden by its wrapper. The rule draws down, then
 *  « aison » and « estier » are revealed left to right by a soft wipe (a mask per line, moved by the script). */
const SB = LOGO_SCRIPT_BOX, RL = LOGO_RULE;
// each mask covers the whole script (each one masks its own line only)
const LINE_A = { y: SB.y - 80, h: SB.h + 160 }, LINE_B = LINE_A;
const wipe = (id: string, l: { y: number; h: number }) =>
  `<linearGradient id="${id}g" gradientUnits="objectBoundingBox" x1="0" x2="1" y1="0" y2="0">`
  + `<stop offset="0" stop-color="#fff"/><stop offset=".78" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`
  + `<mask id="${id}" maskUnits="userSpaceOnUse" x="${SB.x - 200}" y="${l.y}" width="${SB.w + 400}" height="${l.h}">`
  + `<rect class="${id}" x="${SB.x - 60 - SB.w * 1.3}" y="${l.y}" width="${SB.w * 1.3}" height="${l.h}" fill="url(#${id}g)"/></mask>`;
export const CARD =
  `<svg class="trait-scene trait-scene--sign" ${box} focusable="false">`
  + `<defs>${wipe("trait-wipe-a", LINE_A)}${wipe("trait-wipe-b", LINE_B)}</defs>`
  + `<g class="trait-sign" transform="scale(0)">`
  + `<rect class="trait-rule" x="${RL.x}" y="${RL.y}" width="${RL.w}" height="${RL.h}"/>`
  + `<path class="trait-aison" d="${LOGO_AISON}" mask="url(#trait-wipe-a)"/>`
  + `<path class="trait-estier" d="${LOGO_ESTIER}" mask="url(#trait-wipe-b)"/>`
  + `</g></svg>`
  + `<div class="trait-bar trait-bar--haut"></div>`
  + `<div class="trait-bar trait-bar--bas"><div class="trait-credit">`
  + `<span class="trait-fin"><span class="trait-progress"><i></i></span>`
  + `<span class="trait-count"><span class="trait-zero">00</span><span class="trait-num">0</span></span></span>`
  + `</div></div>`;
