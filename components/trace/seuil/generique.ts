// « Le générique », the markup of the introduction « La signature » (owner: the loader team · direction §9.21 B).
// Pure strings, server side only: Impression.tsx pastes them into the closed <dialog id="trait-intro"> (and its relay)
// as opaque markup (React never hydrates inside), and impression-start.js places and drives them before the first paint.
//
// Layers back to front: the sheet of vergé and its light, the M's blind impression, the pen (the M in N pieces), the
// rule and « aison / estier » behind their windows; then the signature that leaves the sheet for the header.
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

/** Sampled geometry for the after-scroll red M in dernier-trait.ts, not for the intro. */
export const GEOM = JSON.stringify({
  box: M_BOX, wide: M_WIDE, trait: M_TRAIT_WIDTH, swell: M_TRAIT_WIDTH * 1.15,
  // the whole lockup's horizontal extent (the M's left edge → the script's right edge) and the script's box
  lock: { x0: M_BOX.x, x1: LOGO_SCRIPT_BOX.x + LOGO_SCRIPT_BOX.w }, script: LOGO_SCRIPT_BOX, rule: LOGO_RULE,
  ...sampleLine(M_TRAIT, LINE_SAMPLES),
  core: path("/releve/releve-core.bin"),
});

/** « L'encre »: the pen in pieces, so the writing runs on the compositor (each piece is the letter masked by one
 *  stretch of the pen's line, round-tipped like the brush, revealed by its own opacity: hydration never stalls it).
 *  Per piece, in the letter's units: its box [x, y, w, h], the stretch [a, a + d] of the line (pathLength 1), and when
 *  the pen reaches it (0..1 of the writing). The pen slows down where the line turns and at both ends of the gesture. */
const PIECES = 36;
function pen(n: number) {
  const { line } = sampleLine(M_TRAIT, LINE_SAMPLES);
  const m = line.length / 2, X = (i: number) => line[2 * i], Y = (i: number) => line[2 * i + 1];
  const R = (M_TRAIT_WIDTH * 1.15) / 2 + 8;
  const turn: number[] = [];
  for (let i = 0; i < m; i++) {
    const a = Math.max(0, i - 4), b = Math.min(m - 1, i + 4);
    const ax = X(i) - X(a), ay = Y(i) - Y(a), bx = X(b) - X(i), by = Y(b) - Y(i);
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    turn.push(la && lb ? Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / (la * lb)))) : 0);
  }
  const slow = turn.map((t, i) => {
    const u = i / (m - 1);
    return 1 + 1.9 * Math.min(1, t / 1.1) + 1.6 * Math.exp(-u / 0.03) + 1.1 * Math.exp(-(1 - u) / 0.045);
  });
  const time = [0];
  for (let i = 1; i < m; i++) time.push(time[i - 1] + (slow[i - 1] + slow[i]) / 2);
  const T = time[m - 1], r1 = (v: number) => Math.round(v * 10) / 10;
  const out: number[][] = [];
  for (let k = 0; k < n; k++) {
    const a = k / n, d = 1 / n;
    const i0 = Math.max(0, Math.floor(a * (m - 1)) - 1), i1 = Math.min(m - 1, Math.ceil((a + d) * (m - 1)) + 1);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = i0; i <= i1; i++) {
      x0 = Math.min(x0, X(i) - R); y0 = Math.min(y0, Y(i) - R); x1 = Math.max(x1, X(i) + R); y1 = Math.max(y1, Y(i) + R);
    }
    // never wider than the letter itself (the mask is the M's own outline)
    x0 = Math.max(x0, M_BOX.x - 4); y0 = Math.max(y0, M_BOX.y - 4);
    x1 = Math.min(x1, M_BOX.x + M_BOX.w + 4); y1 = Math.min(y1, M_BOX.y + M_BOX.h + 4);
    out.push([r1(x0), r1(y0), r1(x1 - x0), r1(y1 - y0), +a.toFixed(5), +d.toFixed(5), +(time[Math.floor(a * (m - 1))] / T).toFixed(4)]);
  }
  return out;
}

/** Geometry and addresses handed to the inline director (replaces __GEOM__ in impression-start.js). */
export const INTRO_GEOM = JSON.stringify({
  box: M_BOX,
  // the whole lockup's horizontal extent (the M's left edge → the script's right edge) and the script's box
  lock: { x0: M_BOX.x, x1: LOGO_SCRIPT_BOX.x + LOGO_SCRIPT_BOX.w }, script: LOGO_SCRIPT_BOX, rule: LOGO_RULE,
  pieces: pen(PIECES),
  core: path("/releve/releve-core.bin"),
});

const SB = LOGO_SCRIPT_BOX, RL = LOGO_RULE;
const svg = (cls: string, body: string) => `<svg class="${cls}" focusable="false" aria-hidden="true">${body}</svg>`;
/** The whole signature (M, rule, script) in currentColor: the copy that leaves the sheet, and its relay under it. */
const SIGNATURE = svg("trait-sceau",
  `<use href="#trait-m"/><rect x="${RL.x}" y="${RL.y}" width="${RL.w}" height="${RL.h}"/>`
  + `<path d="${LOGO_AISON}"/><path d="${LOGO_ESTIER}"/>`);

/** The sheet: its paper and light, the shared shapes, the blind impression, the pen (its pieces are added by the
 *  script, which knows the screen), the rule, and each line of the script inside its own window. */
export const SCENE =
  `<div class="trait-papier"></div><div class="trait-lumiere"></div>`
  + `<svg class="trait-defs" width="0" height="0" focusable="false" aria-hidden="true"><defs>`
  + `<path id="trait-m" d="${M_PATH}"/>`
  + `<path id="trait-t" d="${M_TRAIT}" pathLength="1" fill="none" stroke="#fff" stroke-width="${(M_TRAIT_WIDTH * 1.15).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`
  + `</defs></svg>`
  + `<i class="trait-gaufre">${svg("", `<use href="#trait-m" class="trait-gaufre__lo"/><use href="#trait-m" class="trait-gaufre__hi"/><use href="#trait-m" class="trait-gaufre__face"/>`)}</i>`
  + `<div class="trait-encre"></div>`
  + `<i class="trait-filet">${svg("", `<rect x="${RL.x}" y="${RL.y}" width="${RL.w}" height="${RL.h}"/>`)}</i>`
  + `<i class="trait-ligne trait-ligne--a"><i>${svg("", `<path d="${LOGO_AISON}"/>`)}</i></i>`
  + `<i class="trait-ligne trait-ligne--b"><i>${svg("", `<path d="${LOGO_ESTIER}"/>`)}</i></i>`;

/** The signature that leaves the sheet: a counter-lift (it stays on the screen while the sheet goes), then its flight
 *  to the header's brand (x and y on two layers, so its path curves). */
export const CARD = `<i class="trait-vol"><i class="trait-vol__x"><i class="trait-vol__y">${SIGNATURE}</i></i></i>`;

/** Its relay under the sheet, in the ivory of the red room: the same flight, uncovered as the sheet's edge passes. */
export const RELAIS = `<i class="trait-vol__x"><i class="trait-vol__y">${SIGNATURE}</i></i>`;
