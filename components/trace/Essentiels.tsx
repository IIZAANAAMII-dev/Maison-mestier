"use client";

/*
 * « Nos essentiels » v3 (owner: ateliers; the cinematographer pass for the ground and its two passages · direction
 * §9.16, §9.17, §9.18, §9.19; §9.8.2, §9.9 #6, §9.14, §9.15). What every project with the Maison includes, told as one
 * chapter of the home's film on SAUGE, the brand's sage (client review, 1 Dec; direction §9.22 G): vergé type, vergé
 * drawings, the fil in vergé.
 *
 * In (act IV)  the lacquer rises over the ring of the ateliers, which holds behind it as points (Galerie's
 *              --gx-hold, set from here): its top edge is the house fold, a pen-stroke arc whose left side leads and
 *              which flattens as it reaches the top (clip-path, scrubbed over 100 svh). The intertitle « IV · Ce que
 *              nous promettons » is written on the lacquer while it rises.
 * Desktop (≥ 900 × 600, motion allowed): a sticky stage, 400 svh of travel.
 *   Approche   the horizon (« le fil », 1 px ivory) draws across the screen and the frame settles (8 svh, mm-glide);
 *              the first drawing's centre appears alone; then the title card on its own clock.
 *   01 · 02 · 03  the light of the fil advances under three nodes (their short names: the progress you see). At each
 *              node the copy changes on its own clock (masked lines, out .34 s mm-in, then in 1.05 s mm-out), the
 *              numeral rolls like an odometer, and the drawing window trucks to the next sheet (mm-glide, scrubbed).
 *              Each drawing draws itself under the scroll in its pen order, then holds with a slow push.
 *   Tenue      a held beat of 48 svh after 03: nothing new arrives. The three names are lit under their nodes, the
 *              last drawing breathes, a light travels along the fil.
 *   Sortie (act V, 90 svh, « L'horizon », direction §9.23)  the copy leaves; the cinema bars come in, then close onto
 *              the fil until only a slit of light is left on it (the light runs along it); in the middle of the held
 *              slit the sage is gone; the bars reopen from that line, which is now the night's horizon (one line of
 *              Maison signal). Behind: the night gallery itself (Gallery.tsx « mm:nuit »: it waits under this section,
 *              pinned and still, and its entrance is driven from here: its lamp and three pools of light switch on,
 *              « Trois études. » rises as the top bar uncovers it, then its first photograph forms from its points
 *              while this stage leaves; the horizon fades as the lights come on). Without the hook (or before it
 *              answers) our own night: three wall-washers switch on over the three nodes and the points rise in
 *              them, then the fil cranes down to the gallery's top edge. No fold, no sheet: the bars are the actor.
 * Phones, short screens: in flow on the lacquer (the fil vertical through the three numerals, each drawing scrubbed
 *   by its own place in the scroll); the same fold on the way in; at the foot a pinned recap (the three names on the
 *   fil: the held beat), then the same « L'horizon » on the recap's fil (their own night, its pools and points; the
 *   gallery then rises from the fil).
 * Reduced motion, no script: the three essentials stacked and drawn on the lacquer; the grounds change at the
 *   section's edges (the bars mark the boundary without movement).
 *
 * The progress hook: section[data-section="essentiels"] data-ne-phase = approche | titre | 01 | 02 | 03 | tenue |
 *   sortie | apres (flow: flux; static: fixe), data-ne-actif = 0…3, style --ne-approche and --ne-p; the window event
 *   « mm:essentiels » { mode, approche, p, phase, actif, filY, cine: { on, progress, slit, slitY } } on every change
 *   (cine: the letterbox and the slit the passage asks for; CinemaBars listens).
 */
import { useRef, type CSSProperties, type JSX, type MutableRefObject, type ReactNode } from "react";
import { atelierFamilies } from "../../lib/pavillon";
import { EASE, ScrollTrigger, emit, lineDelays, scrollToTarget, splitText, useMotion, type Split } from "../../lib/motion";
import { ACTES } from "./passages/cinema";
import { Dessin } from "../dessins/Dessin";
import type { Pilote } from "../dessins/anime";
import { ComptoirCannelures, PLAN_COMPTOIR_CANNELURES } from "../dessins/ComptoirCannelures";
import { HuitAteliersUnInterlocuteur, PLAN_HUIT_ATELIERS } from "../dessins/HuitAteliersUnInterlocuteur";
import { M_TOURS, mDans } from "../dessins/monogramme";
import { cercle, ligne, Planche, transformer, type Pt } from "../dessins/outils";
import type { DessinProps, PlanDessin } from "../dessins/types";
import "./essentiels.css";

/* ───────────────────────── The drawing of 02: the M’s construction aligns the eight marks ───────────────────────── */

/** Each atelier’s small mark and its centre, read from HuitAteliersUnInterlocuteur’s own plan (marks: « trait » at
 *  order 2 + i/4; the name beside it at 4 + i/10, 24 units to the side or 25 above/below), in the home order. */
function marques() {
  const ordre = atelierFamilies.flatMap(f => f.slugs);
  return ordre.map((slug, i) => {
    const t = PLAN_HUIT_ATELIERS.traits.find(x => x.k === "trait" && Math.abs(x.o - (2 + i * 0.25)) < 1e-6);
    const l = PLAN_HUIT_ATELIERS.legendes.find(x => Math.abs(x.o - (4 + i * 0.1)) < 1e-6);
    if (!t || !l) return null;
    const c: Pt = l.a === "start" ? [l.x - 24, l.y] : l.a === "end" ? [l.x + 24, l.y] : l.v === "haut" ? [l.x, l.y - 25] : [l.x, l.y + 25];
    return { slug, d: t.d, c };
  });
}

function planDirection(): PlanDessin {
  const p = new Planche();
  const W = 660;
  const m = mDans(172, 162, 244);
  const q = M_TOURS.map(m.point);
  const tete = (q[1][1] + q[3][1]) / 2, base = (q[2][1] + q[4][1]) / 2;
  // 0 · the head and base lines of the M, carried across the whole sheet
  p.t(ligne([8, tete], [W - 8, tete]) + ligne([8, base], [W - 8, base]), "guide", 0);
  // 1 · the four chords of the pen (the ductus), prolonged a little at both ends
  let ductus = "";
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[i + 1], e = 0.07;
    ductus += ligne([a[0] - (b[0] - a[0]) * e, a[1] - (b[1] - a[1]) * e], [b[0] + (b[0] - a[0]) * e, b[1] + (b[1] - a[1]) * e]);
  }
  p.t(ductus, "guide", 1);
  // 2 · the pen stroke, the accent; 3 · the outline; 4 · the circle of its widest ink
  p.t(m.trait, "accent", 2, true);
  p.t(m.contour, "trait", 3);
  p.t(cercle(m.large.c[0], m.large.c[1], m.large.r), "fin", 4);
  // 5 · the grid of the eight: four columns between the same head and base lines, and their middle line
  const x0 = 384, x1 = W - 8, cw = (x1 - x0) / 4, mid = (tete + base) / 2;
  let grille = ligne([x0, mid], [x1, mid]);
  for (let j = 0; j <= 4; j++) grille += ligne([x0 + cw * j, tete], [x0 + cw * j, base]);
  p.t(grille, "guide", 5);
  // 6 · the eight marks, family by family: « Les lieux » on the first row, « L’image » and « Le numérique » below
  const s = 1.5;
  marques().forEach((mk, i) => {
    if (!mk) return;
    const X = x0 + cw * ((i % 4) + 0.5), Y = i < 4 ? (tete + mid) / 2 : (mid + base) / 2;
    p.t(transformer(mk.d, s, X - mk.c[0] * s, Y - mk.c[1] * s), "trait", 6 + i * 0.25);
  });
  // 8 · labels: the construction’s own words and the families’ names
  p.l(x1, tete - 8, "Ligne de tête", 8, "end", "bas");
  p.l(x1, base + 8, "Ligne de base", 8, "end", "haut");
  p.l(x0, tete - 8, atelierFamilies[0].name, 8, "start", "bas");
  p.l(x0, base + 8, atelierFamilies.slice(1).map(f => f.name).join(" · "), 8, "start", "haut");
  return {
    id: "essentiel-direction-m", w: W, h: 292,
    label: "Une direction commune : la ligne de tête et la ligne de base du monogramme de la Maison alignent les marques des huit ateliers.",
    traits: p.traits, legendes: p.legendes,
  };
}

const PLAN_DIRECTION = planDirection();
function DirectionCommune(props: DessinProps) {
  return <Dessin plan={PLAN_DIRECTION} {...props} />;
}

/* ───────────────────────────────────────────── Copy (existing, §9.8.2) ───────────────────────────────────────────── */

type Essentiel = {
  statement: string;
  /** One plain sentence: what it means for the client (existing copy, source noted). */
  plain: ReactNode;
  /** The short name under its node on the fil (the statement’s own first words, as §9.16 names them). */
  short: string;
  Drawing: (p: DessinProps) => JSX.Element;
  plan: PlanDessin;
};

const ESSENTIELS: Essentiel[] = [
  {
    statement: "Un seul interlocuteur, du premier échange au dernier détail.",
    // lib/ateliers.json, L’Intendance, intro (second sentence)
    plain: <>Chez <span className="nh">Maison Mestier</span>, la même personne suit l’ensemble, et elle est sur place à chaque montage.</>,
    short: "Un seul interlocuteur",
    Drawing: HuitAteliersUnInterlocuteur, plan: PLAN_HUIT_ATELIERS,
  },
  {
    statement: "Une direction de création commune à chaque atelier.",
    // lib/ateliers.json, Identité, chapter « Un signe et une charte »
    plain: <>Vous recevez une charte simple à appliquer, avec des fichiers prêts pour l’imprimeur, le web et <span className="nh">le salon.</span></>,
    short: "Une direction de création commune",
    Drawing: DirectionCommune, plan: PLAN_DIRECTION,
  },
  {
    statement: "Le soin du dernier détail, sur place.",
    // lib/ateliers.json, L’Intendance, chapter « Le même niveau partout »
    plain: <>Chaque livrable est vérifié, du fichier d’impression au <span className="nh">montage du stand.</span></>,
    short: "Le soin du dernier détail",
    Drawing: ComptoirCannelures, plan: PLAN_COMPTOIR_CANNELURES,
  },
];

/* ───────────────────────────────────────────── The score (svh of pinned travel) ───────────────────────────────────────────── */

/** The pinned travel, in svh (essentiels.css --ne-travel says the same). */
const TRAVEL = 400;
const at = (svh: number) => svh / TRAVEL;
const SCORE = {
  /** The title card holds until here; 01 takes over. */
  title: at(24),
  /** The node where 02 and 03 take over (the copy and the numeral change here). */
  switch: [at(108), at(198)],
  /** The drawing window trucks to the next sheet (mm-glide). */
  glide: [[at(99), at(117)], [at(189), at(207)]] as const,
  /** Each drawing draws under the scroll; 02 and 03 begin as their sheet trucks in. 01 begins in the approach. */
  draw: [[0, at(84)], [at(102), at(174)], [at(192), at(256)]] as const,
  /** 01 during the approach (a from .3 to 1): its centre and the first lines, up to this share of the drawing. */
  first: 0.3,
  /** The push inside each hold ends here (1 → 1.02); 03 keeps breathing through the held beat. */
  push: [at(108), at(198), at(310)],
  /** The light of the fil: node 1 at the title, node 2 and 3 at the switches, then the right margin and the edge. */
  ink: [[at(24), 0], [at(108), 1], [at(198), 2], [at(256), 3], [at(270), 4]] as const,
  /** The held beat after 03 (48 svh with nothing new), then the passage into the night (90 svh). */
  hold: at(262),
  exit: at(310),
} as const;
/** « L'horizon », the passage into the night (e 0 → 1, 90 svh): the letterbox comes in; the bars close onto the fil
 *  until only a slit of light is left on it (close); the ground changes behind them in the middle of the held slit
 *  (swap); they reopen from that line, now the night's horizon (open), and leave (barsOut). The horizon fades as the
 *  gallery's lights come on (horizon); without the gallery's hook the fil cranes down to its top edge (crane). */
const SORTIE = { barsIn: [0, 0.14], close: [0.1, 0.36], swap: 0.39, open: [0.42, 0.82], barsOut: [0.82, 0.98], horizon: [0.46, 0.62], crane: [0.6, 1] } as const;
/** The phones' recap (svh of its own pinned travel, 150): the fil draws, the held beat, then the same passage. */
const RECAP = { travel: 150, fil: 30, hold: 70 } as const;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const span = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
const inOut = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);
/** How far the bars have closed onto the fil (0 → 1 → 0): eased in and out like a shutter. */
const slitAt = (e: number) => inOut(span(e, SORTIE.close[0], SORTIE.close[1])) * (1 - inOut(span(e, SORTIE.open[0], SORTIE.open[1])));
const f1 = (v: number) => v.toFixed(1);

/* ───────────────────────────── The house fold (§9.15), in the px of the sheet it cuts ───────────────────────────── */

/** The fold's edge from (0, y0) to (W, y1), bowed by the pen's hand (bow > 0 lifts the middle): an SVG « C ». */
const pli = (W: number, y0: number, y1: number, bow: number) =>
  `C ${f1(W * 0.3)} ${f1(y0 + (y1 - y0) * 0.08 - bow)} ${f1(W * 0.62)} ${f1(y0 + (y1 - y0) * 0.82 - bow * 0.55)} ${f1(W)} ${f1(y1)}`;
/** The lacquer rising (a 0 → 1, the sheet's top from the viewport's foot to its top): the left corner leads, the right
 *  side trails by up to 30 % of the screen and catches up as the sheet arrives. Returns the clip and its lit edge. */
function leveAt(a: number, W: number, H: number, boxH: number) {
  if (a <= 0 || a >= 0.999) return null;
  const dip = 0.3 * H * Math.pow(1 - a, 0.9), bow = 0.07 * H * Math.sin(Math.PI * a);
  const c = pli(W, 0, dip, bow);
  return { clip: `path("M 0 0 ${c} V ${f1(boxH)} H 0 Z")`, edge: `M 0 0 ${c}` };
}

/* ───────────────────────────── The night's points: three rises over the three nodes ───────────────────────────── */

type Points = { resize: () => void; draw: (time: number, e: number, filY: number, nodes: number[]) => void; clear: () => void };
/** A sparse survey rising from the horizon (points = « Écouter », §9.14): three columns over the three nodes, the
 *  three études to come. A wave crosses them: as it passes, the points brighten (× 1.6), swell (× 1.3) and warm
 *  toward ivory and Maison red, then settle (§9.17: the wave lives in the points; no bar, no band). Over each column
 *  a wall-washer switches on, one after the other (« L'horizon »: the gallery's lights), a warm pool ≤ 6 % lift. */
function nightPoints(canvas: HTMLCanvasElement, phone: boolean): Points {
  const ctx = canvas.getContext("2d");
  const N = phone ? 330 : 840;
  let s = 20261130;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) / 2;
  const pts = Array.from({ length: N }, (_, i) => ({
    c: i % 3, gx: gauss() * (phone ? 0.17 : 0.105), h: -Math.log(1 - rnd() * 0.985) * 0.2, r: 0.7 + rnd() * 1.2,
    a: 0.26 + rnd() * 0.5, v: 0.004 + rnd() * 0.012, ph: rnd(), warm: rnd() < 0.16, below: rnd() < 0.1,
  }));
  let W = 1, H = 1, dpr = 1, lines: CanvasPattern | null = null;
  // the three pools: when each one switched on (page time, s), −1 while off
  const lit = [-1, -1, -1];
  const POOL = [0.52, 0.58, 0.64];
  const resize = () => {
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    // the faint interlace of the hologram (2 px in 4, 4 %), on the points only
    const tile = document.createElement("canvas");
    tile.width = 1; tile.height = Math.max(2, Math.round(4 * dpr));
    const tc = tile.getContext("2d");
    if (tc && ctx) { tc.fillStyle = "rgba(0,0,0,.04)"; tc.fillRect(0, 0, 1, tile.height / 2); lines = ctx.createPattern(tile, "repeat"); }
  };
  const TAU = Math.PI * 2;
  const draw = (time: number, e: number, filY: number, nodes: number[]) => {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const rise = span(e, 0.42, 0.9), wave = ((time / 5.6) % 1) * 1.5 - 0.25, sig = 0.13 * W;
    // the pools first (under the points): each switches on once its moment passes (.5 s, mm-out-ish), off if undone
    for (let i = 0; i < 3; i++) {
      if (e >= POOL[i] && lit[i] < 0) lit[i] = time;
      else if (e < POOL[i] - 0.03) lit[i] = -1;
      const k = lit[i] < 0 ? 0 : Math.min(1, (time - lit[i]) / 0.5);
      if (k <= 0) continue;
      const a = 0.06 * (1 - Math.pow(1 - k, 3)), cx = nodes[i] ?? W / 2, top = Math.max(0, filY - H * 0.62);
      ctx.save();
      ctx.translate(cx, top); ctx.scale(W * (phone ? 0.2 : 0.11), (filY - top) * 1.02);
      const gr = ctx.createRadialGradient(0, 0.05, 0, 0, 0.05, 1);
      gr.addColorStop(0, `rgba(255,232,206,${a.toFixed(3)})`); gr.addColorStop(0.55, `rgba(255,226,196,${(a * 0.45).toFixed(3)})`); gr.addColorStop(1, "rgba(255,226,196,0)");
      ctx.fillStyle = gr; ctx.fillRect(-1, 0, 2, 1);
      ctx.restore();
    }
    for (const p of pts) {
      const x = (nodes[p.c] ?? W / 2) + p.gx * W;
      // each point lifts off the horizon as the night opens, then drifts up slowly and comes back to it
      const lift = (p.h * rise + ((time * p.v + p.ph) % 1) * 0.05) * H;
      const y = p.below ? filY + lift * 0.22 + 6 : filY - lift - 2;
      if (y < -4 || y > H + 4) continue;
      const w = Math.exp(-(((x - wave * W) / sig) ** 2));
      const near = 1 - 0.85 * span(lift / H, 0.3, 0.74);           // the highest points are the faintest
      const alpha = Math.min(0.92, p.a * (p.below ? 0.5 : 1) * near * (1 + 0.6 * w) * span(rise, 0, 0.12));
      if (alpha < 0.01) continue;
      const r = p.r * (1 + 0.3 * w);
      const k = w * (p.warm ? 0.85 : 0.5);
      // ivory, warming toward paper or toward Maison red as the wave passes
      const R = 237 + (p.warm ? -13 : 18) * k, G = 230 + (p.warm ? -127 : 14) * k, Bc = 216 + (p.warm ? -126 : 12) * k;
      if (w > 0.35) { ctx.fillStyle = `rgba(${R | 0},${G | 0},${Bc | 0},${(0.12 * w * alpha).toFixed(3)})`; ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, TAU); ctx.fill(); }
      ctx.fillStyle = `rgba(${R | 0},${G | 0},${Bc | 0},${alpha.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }
    if (lines) { ctx.globalCompositeOperation = "destination-out"; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = lines; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.globalCompositeOperation = "source-over"; }
  };
  return { resize, draw, clear: () => { if (ctx) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); } } };
}

/* ───────────────────────────────────────────── Component ───────────────────────────────────────────── */

type Cine = { on: number; progress: number; slit?: number; slitY?: number };
const NO_CINE: Cine = { on: 0, progress: 0 };

export default function Essentiels() {
  const root = useRef<HTMLElement>(null);
  const p0 = useRef<Pilote | null>(null);
  const p1 = useRef<Pilote | null>(null);
  const p2 = useRef<Pilote | null>(null);
  const pilotes: MutableRefObject<Pilote | null>[] = [p0, p1, p2];

  useMotion(root, ({ gsap, mm, reduce, scope }) => {
    const q = <T extends Element = HTMLElement>(s: string, r: ParentNode = scope) => Array.from(r.querySelectorAll<T>(s));
    const one = <T extends Element = HTMLElement>(s: string, r: ParentNode = scope) => r.querySelector<T>(s)!;
    const track = one(".ne-track");
    const stage = one(".ne-stage");
    /** measures --ne-overlap: where the night gallery's top edge starts, above this section's foot */
    const sonde = one(".ne-sonde");
    const corps = one(".ne-corps");
    const haut = one(".ne-feuille--haut", corps), nuit = one(".ne-nuit", corps);
    const leveEdge = one<SVGPathElement>(".ne-pli-leve", haut);
    const canvas = one<HTMLCanvasElement>(".ne-points", nuit);
    const world = one(".ne-world");
    const acte = one(".ne-acte");
    const head = one(".ne-head");
    const items = q(".ne-item");
    const copies = items.map(li => li.querySelector<HTMLElement>(".ne-copy")!);
    const figs = items.map(li => li.querySelector<HTMLElement>(".ne-fig-in")!);
    const svgs = items.map(li => li.querySelector<SVGSVGElement>("svg.dessin"));
    const run = one(".ne-run");
    const tens = one(".ne-roll-0");
    const units = q(".ne-roll-d");
    const fil = one(".ne-fil--scene");
    const filBase = one(".ne-fil-base", fil);
    const filInk = one(".ne-fil-ink", fil);
    const filGlow = one(".ne-fil-lueur", fil);
    const nodes = q(".ne-node", fil);
    const labels = q(".ne-label", fil);
    const vInk = one(".ne-vfil i");
    const vNodes = q(".ne-item-node");
    // the phones' recap and its own passage
    const sortie = one(".ne-sortie");
    const sStage = one(".ne-sortie-stage");
    const sHaut = one(".ne-feuille--haut", sStage), sNuit = one(".ne-nuit", sStage);
    const sCanvas = one<HTMLCanvasElement>(".ne-points", sNuit);
    const sFil = one(".ne-fil--recap");
    const sInk = one(".ne-fil-ink", sFil), sNodes = q(".ne-node", sFil), recap = one(".ne-recap");

    let last = "";
    const publish = (d: { mode: string; approche: number; p: number; phase: string; actif: number; filY: number; cine?: Cine }) => {
      const cine = d.cine ?? NO_CINE;
      const key = `${d.mode}|${d.phase}|${d.actif}|${d.approche.toFixed(3)}|${d.p.toFixed(3)}|${cine.on.toFixed(3)}`;
      if (key === last) return;
      last = key;
      scope.dataset.nePhase = d.phase;
      scope.dataset.neActif = String(d.actif);
      scope.style.setProperty("--ne-approche", d.approche.toFixed(4));
      scope.style.setProperty("--ne-p", d.p.toFixed(4));
      emit("mm:essentiels", { ...d, cine });
    };

    /* ── Reduced motion: the three essentials stacked and drawn on the lacquer (CSS), the fil whole ── */
    if (reduce) {
      scope.setAttribute("data-fixe", "");
      publish({ mode: "fixe", approche: 1, p: 1, phase: "fixe", actif: 3, filY: 0 });
      return () => { scope.removeAttribute("data-fixe"); };
    }

    // Lines in masks (§2.6 rule 8), split once the house fonts are in.
    const splits = new Map<HTMLElement, Split>();
    const linesOf = (block: HTMLElement) => {
      const out: { inners: HTMLElement[]; delay: (i: number) => number }[] = [];
      block.querySelectorAll<HTMLElement>("[data-ne-lines]").forEach(el => {
        let s = splits.get(el);
        if (!s) { s = splitText(el); splits.set(el, s); }
        s.measureLines();
        out.push({ inners: s.inners, delay: lineDelays(s, 0.08) });
      });
      return out;
    };
    const fontsReady = (document.fonts?.ready ?? Promise.resolve()).then(() => undefined);
    const glideE = gsap.parseEase(EASE.glide) as (v: number) => number;
    const g = (v: number) => glideE(clamp01(v));

    /* ── The lacquer rises over the ring of the ateliers: the ring holds behind it (Galerie's --gx-hold) ── */
    const prev = scope.previousElementSibling as HTMLElement | null;
    const ring = prev?.matches(".gx") ? prev : null;
    let leve = false, refreshRaf = 0;
    const syncLeve = () => {
      const phoneNow = window.matchMedia("(max-width: 767px)").matches;
      const want = !phoneNow && !!ring && ring.dataset.gx === "monde";
      if (want === leve) return;
      leve = want;
      scope.toggleAttribute("data-leve", want);
      if (ring) { if (want) ring.style.setProperty("--gx-hold", "100svh"); else ring.style.removeProperty("--gx-hold"); }
      cancelAnimationFrame(refreshRaf);
      refreshRaf = requestAnimationFrame(() => ScrollTrigger.refresh());
    };
    const ringMO = ring ? new MutationObserver(syncLeve) : null;
    ringMO?.observe(ring!, { attributes: true, attributeFilter: ["data-gx"] });
    syncLeve();

    /* ── The night behind the lacquer is the night gallery itself, when it lends its entrance (Gallery.tsx « mm:nuit ») ── */
    const nextEl = scope.nextElementSibling as HTMLElement | null;
    const etudes = nextEl?.matches("#etudes") ? nextEl : null;
    let pilote = false, recouvre = "", nuitP = -1;
    const direNuit = (detail: { p?: number; pilote?: boolean; recouvre?: string }) => window.dispatchEvent(new CustomEvent("mm:nuit", { detail }));
    const voirPilote = () => {
      // engaged only when the gallery has really slid under this section (its script and its stylesheet both answer)
      const on = !!etudes && !!recouvre && etudes.dataset.nuit === "pilote" && parseFloat(getComputedStyle(etudes).marginTop) < -0.6 * window.innerHeight;
      if (on === pilote) return;
      pilote = on;
      scope.toggleAttribute("data-nuit-pilote", on);
      // a visit that opened on « #etudes »: the browser jumped before the gallery slid under this section
      if (on && location.hash === "#etudes" && !touched && performance.now() - born < 8000) {
        window.setTimeout(() => {
          if (!pilote || touched || !etudes) return;
          const top = etudes.getBoundingClientRect().top + window.scrollY, rec = -parseFloat(getComputedStyle(etudes).marginTop) || 0;
          scrollToTarget(top + rec, { focus: false, immediate: true });
        }, 120);
      }
    };
    const born = performance.now();
    let touched = false;
    const onTouch = () => { touched = true; };
    for (const t of ["wheel", "touchstart", "keydown"]) window.addEventListener(t, onTouch, { passive: true, once: true });
    // Ask until the gallery answers: its listener may not be up when this section arms (the order of hydration), and
    // its first announcement is made before it listens, so the request is repeated a few times, never from inside
    // the gallery's own event.
    let essais = 0, essaiT = 0;
    const demander = () => {
      window.clearTimeout(essaiT);
      essaiT = window.setTimeout(() => {
        if (!recouvre || !etudes) return;
        if (etudes.dataset.nuit !== "pilote") { direNuit({ pilote: true, recouvre, p: Math.max(0, nuitP) }); if (++essais < 16) demander(); }
        voirPilote();
      }, essais < 4 ? 60 : 250);
    };
    const onEtudes = (e: Event) => {
      const d = (e as CustomEvent<{ mode?: string }>).detail;
      if (recouvre && d?.mode !== "pilote") { essais = Math.min(essais, 8); demander(); }
      voirPilote();
    };
    window.addEventListener("mm:etudes", onEtudes);
    const armNuit = (r: string) => { recouvre = r; nuitP = -1; essais = 0; if (etudes) { direNuit({ pilote: true, recouvre: r, p: 0 }); demander(); } voirPilote(); };
    const rendreNuit = () => { window.clearTimeout(essaiT); if (recouvre && etudes) direNuit({ pilote: false }); recouvre = ""; voirPilote(); };
    // While the gallery waits under this section, its own top edge (where « #etudes » and the keyboard land) is still
    // under the lacquer. A reader who arrives there by a link, a hash or the Tab key is brought to where the night
    // has fully come in: at once under a jump's veil, by a scroll through the passage otherwise.
    let lastCut = 0;
    const onCut = () => { lastCut = performance.now(); };
    const onFocusNuit = () => {
      if (!pilote || !etudes) return;
      const top = etudes.getBoundingClientRect().top + window.scrollY;
      const rec = -parseFloat(getComputedStyle(etudes).marginTop) || 0;
      if (window.scrollY < top + rec - 4) scrollToTarget(top + rec, { focus: false, immediate: performance.now() - lastCut < 900, cut: false });
    };
    window.addEventListener("mm:cut", onCut);
    etudes?.addEventListener("focusin", onFocusNuit);
    /** The entrance of the night, 0 → 1: the lamp and the title while the lacquer parts (e), the first photograph
     *  from its points while this stage leaves (out). */
    const setNuit = (e: number, out: number) => {
      if (!pilote) return;
      // (nothing before the slit: the night is revealed as the bars reopen, then the stage leaves over it)
      const v = Math.round((e <= 0 ? 0 : 0.5 * span(e, SORTIE.swap, 0.92) + 0.5 * out) * 500) / 500;
      if (v === nuitP) return;
      nuitP = v;
      direNuit({ p: v });
    };

    /* ── The night's points tick only while a passage shows them ── */
    let ticker: ((t: number) => void) | null = null;
    const tickPoints = (fn: ((t: number) => void) | null) => {
      if (ticker === fn) return;
      if (ticker) gsap.ticker.remove(ticker);
      ticker = fn;
      if (fn) gsap.ticker.add(fn);
    };

    mm.add({ scene: "(min-width: 900px) and (min-height: 600px)", flux: "(max-width: 899px), (max-height: 599px)" }, ctx => {
      const scene = Boolean(ctx.conditions?.scene);
      return scene ? armScene() : armFlow();
    });

    /* ════════════════════════════ The pinned chapter ════════════════════════════ */
    function armScene() {
      scope.setAttribute("data-scene", "");
      // the night gallery waits under the passage (90 svh) and under this stage as it leaves (100 svh)
      armNuit(`${TRAVEL - Math.round(SCORE.exit * TRAVEL) + 100}svh`);
      const blocks = [head, ...copies];
      let alive = true;
      let state = -2;          // −1 nothing yet, 0 title, 1–3 an essential, 4 exit (copy gone, 03 stays)
      let approche = 0, prog = 0, active = false, held = false, sorti = 0;
      const tweens: gsap.core.Animation[] = [];
      const kill = (els: Element[]) => gsap.killTweensOf(els);
      const points = nightPoints(canvas, false);

      // a block in or out on its own clock; dir +1 forward (lines rise), −1 backward (mirrored)
      const showBlock = (b: HTMLElement, on: boolean, dir: number, instant = false) => {
        const parts = linesOf(b);
        const all = parts.flatMap(x => x.inners);
        kill(all);
        if (on) {
          b.style.opacity = "1";
          if (instant) { gsap.set(all, { yPercent: 0, y: 0 }); return; }
          let t0 = 0.36;                       // the leaving lines are gone first: never two copies at once
          parts.forEach(({ inners, delay }) => {
            tweens.push(gsap.fromTo(inners, { yPercent: dir > 0 ? 150 : -150, y: 0 }, {
              yPercent: 0, y: 0, duration: 1.05, ease: EASE.out, delay: t0, stagger: (i: number) => delay(i),
            }));
            t0 += 0.08;
          });
        } else {
          if (instant) { gsap.set(all, { yPercent: dir > 0 ? -150 : 150 }); b.style.opacity = "0"; return; }
          tweens.push(gsap.to(all, {
            yPercent: dir > 0 ? -150 : 150, duration: 0.34, ease: EASE.in,
            onComplete: () => { if (alive && blockFor(state) !== b) b.style.opacity = "0"; },
          }));
        }
      };
      const blockFor = (s: number) => (s >= 0 && s <= 3 ? blocks[s] : null);

      // the odometer: « 0 » and the unit digit in their masks
      const digitFor = (s: number) => (s >= 1 && s <= 3 ? s : 0);
      const roll = (from: number, to: number, dir: number, instant: boolean) => {
        const d = instant ? 0 : 1;
        if (from === to) return;
        const showTens = to > 0, hadTens = from > 0;
        if (showTens !== hadTens) {
          kill([tens]);
          gsap.fromTo(tens, { yPercent: showTens ? (dir > 0 ? 115 : -115) : 0 }, {
            // (after the title card, the numeral waits for the title's lines to have left: they rise through its place)
            yPercent: showTens ? 0 : (dir > 0 ? -115 : 115), duration: (showTens ? 0.9 : 0.34) * d, ease: showTens ? EASE.out : EASE.in, delay: showTens ? (from === 0 ? 0.4 : 0.12) * d : 0,
          });
        }
        if (from > 0) {
          const o = units[from - 1];
          kill([o]);
          gsap.to(o, { yPercent: dir > 0 ? -115 : 115, duration: 0.5 * d, ease: EASE.in });
        }
        if (to > 0) {
          const n = units[to - 1];
          kill([n]);
          gsap.fromTo(n, { yPercent: dir > 0 ? 115 : -115 }, { yPercent: 0, duration: 0.9 * d, ease: EASE.out, delay: (from === 0 ? 0.4 : 0.12) * d });
        }
      };

      const setState = (s: number, instant = false) => {
        if (s === state) return;
        const prevS = state, dir = s > prevS ? 1 : -1;
        state = s;
        const was = blockFor(prevS), now = blockFor(s);
        if (was && was !== now) showBlock(was, false, dir, instant || prevS === -2);
        if (now && now !== was) showBlock(now, true, dir, instant);
        // the odometer and the running head (the numeral leaves with the copy as the passage begins)
        roll(digitFor(Math.max(prevS, -1)), digitFor(s), dir, instant || prevS === -2);
        run.toggleAttribute("data-on", s >= 1 && s < 4);
        fil.toggleAttribute("data-sortie", s >= 4);
        // (an essential that is not the one on stage is hidden by opacity only, so that screen readers keep all
        // three: the collision probe is told so, it would otherwise count its lines as seen)
        items.forEach((li, i) => { const on = s >= 1 && Math.min(3, s) - 1 === i; li.toggleAttribute("data-actif", on); li.toggleAttribute("data-collide-ignore", !on); });
      };
      // the names under the nodes: the current one lit; all three through the held beat; none in the passage
      const setLabels = (s: number, all: boolean) => labels.forEach((l, i) => l.toggleAttribute("data-on", s >= 1 && s <= 3 && (all || i === s - 1)));

      // geometry measured on refresh (node x positions on the fil, the crane's travel)
      let W = 1, H = 1, nodeX = [0, 0, 0], end = 0, filTop = 0, crane = 0, figStep = 0;
      const drawn = [-1, -1, -1];
      const measure = () => {
        W = stage.clientWidth || window.innerWidth;
        H = stage.clientHeight || window.innerHeight;
        const keep = fil.style.transform;
        fil.style.transform = "";
        const fr = fil.getBoundingClientRect();
        nodeX = nodes.map(n => { const r = n.getBoundingClientRect(); return r.left + r.width / 2 - fr.left; });
        fil.style.transform = keep;
        end = W - nodeX[0];                                   // the right margin (node 1 sits on the left one)
        filTop = fil.offsetTop;
        // where the next sheet's top edge starts: --ne-overlap above the stage's foot
        crane = Math.max(0, H - sonde.offsetHeight - filTop - 1);
        figStep = figs[0]?.parentElement?.clientWidth ?? 600;   // the clip box, feathers included
        points.resize();
      };

      const inkAt = (p: number) => {
        const stops = [nodeX[0], nodeX[1], nodeX[2], end, W];
        const k = SCORE.ink;
        if (p <= k[0][0]) return stops[0];
        for (let i = 1; i < k.length; i++) {
          if (p <= k[i][0]) {
            const t = span(p, k[i - 1][0], k[i][0]);
            return stops[k[i - 1][1]] + (stops[k[i][1]] - stops[k[i - 1][1]]) * t;
          }
        }
        return W;
      };

      let clipHaut = "", ground = "", exiting = false, swapped = false, filNow = 0;
      const setClip = (el: HTMLElement, v: string) => { if (el.style.clipPath !== v) { el.style.clipPath = v; el.style.setProperty("-webkit-clip-path", v); } };
      const render = () => {
        const a = approche, p = prog;
        // ── the way in. Over the gallery (leve): this stage holds still at the top of the screen from its first frame
        // and stays unseen while the ring's points gather into the drawing of « 01 » and the sage arrives from
        // its centre (in the world, galerie.ts); it shows when the ground is whole (a .68 → .76), its drawing exactly
        // where the points have drawn it. Without the world: the fold rises as before.
        const lv = leve ? null : leveAt(a, W, H, H);
        const hold = leve && a < 1 ? -(1 - a) * H : 0;
        stage.style.transform = hold ? `translate3d(0, ${hold.toFixed(2)}px, 0)` : "";
        const shown = leve ? span(a, 0.68, 0.76) : 1;
        haut.style.opacity = shown < 1 ? shown.toFixed(3) : "";
        fil.style.visibility = shown <= 0 ? "hidden" : "";
        const e = span(p, SCORE.exit, 1);
        const base = g(leve ? span(a, 0.7, 1) : span(a, 0.25, 0.9));
        filBase.style.transform = `scaleX(${base.toFixed(4)})`;
        const settle = leve ? 0 : (1 - g(a)) * 0.08 * H;
        world.style.transform = `translate3d(0, ${settle.toFixed(2)}px, 0)`;
        // (with the gallery's hook the horizon stays where it is and fades as the gallery's lights come on)
        const down = pilote ? 0 : g(span(e, SORTIE.crane[0], SORTIE.crane[1])) * crane;
        fil.style.transform = `translate3d(0, ${(settle + down).toFixed(2)}px, 0)`;
        filNow = filTop + settle + down;
        const ink = a < 1 ? nodeX[0] * g(span(a, leve ? 0.8 : 0.45, 1)) : inkAt(p);
        filInk.style.transform = `scaleX(${(ink / W).toFixed(5)})`;
        nodes.forEach((n, i) => n.toggleAttribute("data-on", ink >= nodeX[i] - 0.5 && (a >= 1 || i === 0) && ink > 0.5));
        // the act's intertitle, written on the lacquer while it rises
        // (it hands over to the title, which rises on the lacquer before the sheet has arrived: the red never
        // travels bare, §9.17)
        // (it stays until the title card has come up with the sheet, well under it: between the two the lacquer
        // would travel with nothing written on it)
        // (over the gallery, the bars carry « IV · Ce que nous promettons »: the intertitle stays off)
        acte.style.opacity = leve ? "0" : (span(a, 0.32, 0.44) * (1 - span(a, 0.84, 0.96))).toFixed(3);
        // the drawing window: the camera position along the three sheets
        let pos = 0;
        if (p > SCORE.glide[0][0]) pos = g(span(p, SCORE.glide[0][0], SCORE.glide[0][1]));
        if (p > SCORE.glide[1][0]) pos = 1 + g(span(p, SCORE.glide[1][0], SCORE.glide[1][1]));
        figs.forEach((f, i) => {
          const dx = (i - pos) * figStep;
          const seen = Math.abs(i - pos) < 1;
          const push = 1 + 0.02 * span(p, SCORE.draw[i][0], SCORE.push[i]);
          f.style.transform = seen ? `translate3d(${dx.toFixed(2)}px, 0, 0) scale(${push.toFixed(4)})` : `translate3d(${(Math.sign(i - pos) * figStep).toFixed(0)}px, 0, 0)`;
          f.style.opacity = seen ? "" : "0";     // not visibility: the drawing keeps its accessible name
          // (over the gallery the points have drawn « 01 » whole: it is there, complete, as the stage shows)
          const first = leve ? 1 : SCORE.first;
          const raw = i === 0 && a < 1 ? first * (leve ? 1 : span(a, 0.3, 1))
            : i === 0 ? first + (1 - first) * span(p, SCORE.draw[0][0], SCORE.draw[0][1])
            : span(p, SCORE.draw[i][0], SCORE.draw[i][1]);
          const d = Math.round(raw * 2000) / 2000;
          if (d !== drawn[i] && pilotes[i].current) { drawn[i] = d; pilotes[i].current!.progression(d); }
        });
        // the state (copy, numeral, names) changes at the nodes, on its own clock
        const s = a < (leve ? 0.8 : 0.66) ? -1 : p < SCORE.title ? 0 : p < SCORE.switch[0] ? 1 : p < SCORE.switch[1] ? 2 : p < SCORE.exit ? 3 : 4;
        setState(s);
        const tenue = p >= SCORE.hold && p < SCORE.exit;
        setLabels(s, tenue);
        // the held beat: a light travels along the fil with the scroll (and breathes on its own, CSS); it runs
        // along it once more while the bars close onto it, so the slit is lit
        const lueur = tenue || (e > 0 && e < SORTIE.swap + 0.06);
        if (lueur !== held) { held = lueur; fil.toggleAttribute("data-tenue", lueur); }
        const run = e > 0 ? span(e, SORTIE.close[0] - 0.04, SORTIE.swap) : span(p, SCORE.hold, SCORE.exit);
        filGlow.style.transform = `translate3d(${((-0.2 + 1.4 * run) * W).toFixed(1)}px, 0, 0)`;

        // ── the way out, « L'horizon »: the bars close onto the fil until only a slit of light is left on it; behind
        // them the ground changes (the sage is gone, the night is there: the gallery's own, or ours with its
        // points); they reopen from that line, which is now the night's horizon
        const out = e > 0;
        if (out !== exiting) {
          exiting = out;
          corps.toggleAttribute("data-sortie", out);
          if (!out) points.clear();
          tickPoints(out ? (t) => { if (seen && !pilote) points.draw(t, span(prog, SCORE.exit, 1), filNow, nodeX); } : null);
        }
        // the gallery's own night is behind the sage: its entrance follows the reopening, then this stage's leaving
        setNuit(e, sorti);
        const nuitLa = e >= SORTIE.swap;
        if (nuitLa !== swapped) {
          swapped = nuitLa;
          haut.style.visibility = nuitLa ? "hidden" : "";
          fil.toggleAttribute("data-horizon", nuitLa);
        }
        const filO = pilote ? +(1 - span(e, SORTIE.horizon[0], SORTIE.horizon[1])).toFixed(3) : 1;
        if (fil.style.opacity !== String(filO)) fil.style.opacity = String(filO);
        const clip = lv ? lv.clip : "none", g0 = nuitLa ? "nuit" : "laque";
        if (lv) leveEdge.setAttribute("d", lv.edge);
        haut.toggleAttribute("data-leve", !!lv);
        if (clip !== clipHaut) { clipHaut = clip; setClip(haut, clip === "none" ? "" : clip); }
        if (g0 !== ground) { ground = g0; haut.dataset.ground = g0; }

        const phase = a < 1 ? "approche" : !active && p >= 1 ? "apres" : p < SCORE.title ? "titre" : p < SCORE.switch[0] ? "01" : p < SCORE.switch[1] ? "02" : p < SCORE.hold ? "03" : p < SCORE.exit ? "tenue" : "sortie";
        const filY = (a < 1 ? H * (1 - a) : 0) + filNow;
        const cine: Cine = out && (active || p < 1) ? { on: Math.min(span(e, SORTIE.barsIn[0], SORTIE.barsIn[1]), 1 - span(e, SORTIE.barsOut[0], SORTIE.barsOut[1])), progress: e, slit: slitAt(e), slitY: filY } : NO_CINE;
        publish({ mode: "scene", approche: a, p, phase, actif: Math.max(0, Math.min(3, s)), filY: Math.round(filY), cine });
      };

      // the copy starts hidden below its masks (the section is far below the first screen). Opacity only: screen
      // readers keep the whole list, whatever the scroll.
      blocks.forEach(b => { b.style.opacity = "0"; });
      gsap.set([tens, ...units], { yPercent: 115 });

      let st: ScrollTrigger | null = null, vis: ScrollTrigger | null = null, seen = false;
      fontsReady.then(() => {
        if (!alive) return;
        blocks.forEach(b => gsap.set(linesOf(b).flatMap(x => x.inners), { yPercent: 150 }));
        st = ScrollTrigger.create({
          trigger: track, start: "top bottom", end: "bottom bottom", invalidateOnRefresh: true,
          onRefresh: self => { measure(); update(self); },
          onUpdate: self => update(self),
          onToggle: self => { active = self.isActive; },
        });
        vis = ScrollTrigger.create({
          trigger: track, start: "top bottom", end: "bottom top", invalidateOnRefresh: true,
          onToggle: self => { seen = self.isActive; },
          // this stage leaving the screen (0 → 1 over its last 100 svh): the night's first photograph develops
          onUpdate: self => { const v = clamp01((window.scrollY - (st?.end ?? self.end)) / Math.max(1, window.innerHeight)); if (v !== sorti) { sorti = v; if (pilote) render(); } },
          onRefresh: () => { voirPilote(); },
        });
        seen = vis.isActive;
        sorti = clamp01((window.scrollY - st.end) / Math.max(1, window.innerHeight));
        measure();
        update(st);
        // a jump or a reload lands composed: the state there, without the arrivals
        const s0 = state;
        state = -2;
        setState(s0 < -1 ? -1 : s0, true);
        render();
      });
      function update(self: ScrollTrigger) {
        const vh = window.innerHeight;
        const px = self.progress * (self.end - self.start);
        const travel = Math.max(1, self.end - self.start - vh);
        approche = clamp01(px / vh);
        prog = clamp01((px - vh) / travel);
        active = self.isActive;
        render();
      }
      // the ResizeObserver of each drawing rebuilds it at its new size: give it its progress again
      const onResize = () => { measure(); drawn.fill(-1); render(); };
      window.addEventListener("resize", onResize, { passive: true });

      return () => {
        alive = false;
        st?.kill(); vis?.kill();
        tickPoints(null);
        points.clear();
        tweens.forEach(t => t.kill());
        window.removeEventListener("resize", onResize);
        kill([tens, ...units]);
        gsap.set([tens, ...units], { clearProps: "transform" });
        blocks.forEach(b => {
          b.style.removeProperty("opacity");
          const all = Array.from(b.querySelectorAll<HTMLElement>(".mm-wi"));
          kill(all); gsap.set(all, { clearProps: "transform" });
        });
        figs.forEach(f => { f.style.removeProperty("transform"); f.style.removeProperty("opacity"); });
        for (const el of [world, fil, filBase, filInk, filGlow, haut, stage]) el.style.removeProperty("transform");
        haut.style.removeProperty("opacity"); haut.style.removeProperty("visibility"); fil.style.removeProperty("visibility");
        fil.removeAttribute("data-horizon");
        fil.style.removeProperty("opacity");
        rendreNuit();
        haut.style.removeProperty("clip-path"); haut.style.removeProperty("-webkit-clip-path");
        acte.style.removeProperty("opacity");
        haut.dataset.ground = "laque";
        haut.removeAttribute("data-leve");
        corps.removeAttribute("data-sortie");
        [run, fil, ...labels, ...nodes, ...items].forEach(el => { el.removeAttribute("data-on"); el.removeAttribute("data-sortie"); el.removeAttribute("data-actif"); el.removeAttribute("data-tenue"); el.removeAttribute("data-collide-ignore"); });
        scope.removeAttribute("data-scene");
        publish({ mode: "scene", approche: 0, p: 0, phase: "approche", actif: 0, filY: 0 });
      };
    }

    /* ════════════════════════════ In flow (phones, short screens) ════════════════════════════ */
    function armFlow() {
      scope.setAttribute("data-flux", "");
      const isPhone = window.matchMedia("(max-width: 767px)").matches;
      let alive = true, sorti = 0;
      const triggers: ScrollTrigger[] = [];
      const points = isPhone ? null : nightPoints(sCanvas, true);
      const reveal = (block: HTMLElement) => {
        if (isPhone) return;
        const parts = linesOf(block);
        const all = parts.flatMap(x => x.inners);
        gsap.set(all, { yPercent: 150 });
        const tl = gsap.timeline({ paused: true });
        let t0 = 0;
        parts.forEach(({ inners, delay }) => { tl.fromTo(inners, { yPercent: 150, y: 0 }, { yPercent: 0, y: 0, duration: 1, ease: EASE.out, stagger: (i: number) => delay(i) }, t0); t0 += 0.08; });
        const s = ScrollTrigger.create({ trigger: block, start: "top 88%", once: true, onEnter: () => tl.play() });
        triggers.push(s);
        if (block.getBoundingClientRect().top < window.innerHeight * 0.88) tl.progress(1);
      };
      // the vertical fil through the numerals
      let nodeY: number[] = [];
      const measure = () => {
        const lr = vInk.parentElement!.getBoundingClientRect();
        nodeY = vNodes.map(n => { const r = n.getBoundingClientRect(); return (r.top + r.height / 2 - lr.top) / (lr.height || 1); });
      };
      const setClip = (el: HTMLElement, v: string) => { if (el.style.clipPath !== v) { el.style.clipPath = v; el.style.setProperty("-webkit-clip-path", v); } };

      // the recap's geometry and state (tablets/short desktop screens only; skipped on phones for smooth 60fps flow)
      let W = 1, H = 1, yf = 0, crane = 0, nodeX = [0, 0, 0], e = 0, seen = false, exiting = false, swapped = false, filNow = 0, pRecap = 0;
      const measureRecap = () => {
        if (isPhone) return;
        W = sStage.clientWidth || window.innerWidth; H = sStage.clientHeight || window.innerHeight;
        const keep = sFil.style.transform; sFil.style.transform = "";
        yf = sFil.offsetTop;
        const fr = sFil.getBoundingClientRect();
        nodeX = sNodes.map(n => { const r = n.getBoundingClientRect(); return r.left + r.width / 2 - fr.left; });
        sFil.style.transform = keep;
        crane = Math.max(0, H - sonde.offsetHeight - yf - 1);
        points?.resize();
      };
      const renderRecap = (px: number, activeNow: boolean) => {
        if (isPhone) return;
        const svh = (px / Math.max(1, H)) * 100;
        pRecap = clamp01(svh / RECAP.travel);
        const ink = g(span(svh, -40, RECAP.fil));                   // the fil draws as the recap arrives
        sInk.style.transform = `scaleX(${ink.toFixed(4)})`;
        sNodes.forEach((n, i) => n.toggleAttribute("data-on", ink * W >= nodeX[i] - 0.5 && ink > 0.01));
        e = span(svh, RECAP.hold, RECAP.travel);
        const out = e > 0;
        if (out !== exiting) {
          exiting = out;
          sStage.toggleAttribute("data-sortie", out);
          if (!out) points?.clear();
          tickPoints(out ? (t) => { if (seen && !pilote) points?.draw(t, e, filNow, nodeX); } : null);
        }
        setNuit(e, sorti);
        const filO = pilote ? +(1 - span(e, SORTIE.horizon[0], SORTIE.horizon[1])).toFixed(3) : 1;
        if (sFil.style.opacity !== String(filO)) sFil.style.opacity = String(filO);
        const down = g(span(e, SORTIE.crane[0], SORTIE.crane[1])) * crane;
        sFil.style.transform = `translate3d(0, ${down.toFixed(2)}px, 0)`;
        filNow = yf + down;
        // « L'horizon »: the bars close onto the fil, the sage gives way to the night behind them, they reopen
        const nuitLa = e >= SORTIE.swap;
        if (nuitLa !== swapped) { swapped = nuitLa; sHaut.style.visibility = nuitLa ? "hidden" : ""; sFil.toggleAttribute("data-horizon", nuitLa); }
        const ground = nuitLa ? "nuit" : "laque";
        if (sHaut.dataset.ground !== ground) sHaut.dataset.ground = ground;
        // (the three names leave as the passage begins, before the bars move: never a word under a bar)
        recap.toggleAttribute("data-out", e > 0.005);
        const cine: Cine = out && (activeNow || pRecap < 1) ? { on: Math.min(span(e, SORTIE.barsIn[0], SORTIE.barsIn[1]), 1 - span(e, SORTIE.barsOut[0], SORTIE.barsOut[1])), progress: e, slit: slitAt(e), slitY: filNow } : NO_CINE;
        publish({ mode: "flux", approche: 1, p: pRecap, phase: out ? "sortie" : svh > 0 ? "tenue" : "flux", actif: 3, filY: Math.round(filNow), cine });
      };

      fontsReady.then(() => {
        if (!alive) return;
        reveal(head);
        copies.forEach(reveal);
        if (!isPhone) {
          reveal(recap);
          // the way in: the lacquer's top edge is the fold while the section's top crosses the screen (skipped on phones)
          triggers.push(ScrollTrigger.create({
            trigger: corps, start: "top bottom", end: "top top", invalidateOnRefresh: true,
            onUpdate: self => leveFlow(self.progress), onRefresh: self => leveFlow(self.progress),
            onLeave: () => leveFlow(1), onLeaveBack: () => leveFlow(0),
          }));
        }
        triggers.push(ScrollTrigger.create({
          trigger: vInk.parentElement!, start: "top 72%", end: "bottom 72%", scrub: true, invalidateOnRefresh: true,
          onRefresh: measure,
          onUpdate: self => {
            vInk.style.transform = `scaleY(${self.progress.toFixed(4)})`;
            vNodes.forEach((n, i) => n.toggleAttribute("data-on", self.progress >= (nodeY[i] ?? 0) - 0.002));
          },
        }));
        figs.forEach((f, i) => {
          if (isPhone && i === 0) {
            pilotes[i].current?.progression(1);
            return;
          }
          triggers.push(ScrollTrigger.create({
            trigger: f, start: "top 86%", end: "bottom 58%", scrub: true, invalidateOnRefresh: true,
            onUpdate: self => pilotes[i].current?.progression(self.progress),
            onRefresh: self => pilotes[i].current?.progression(self.progress),
          }));
          pilotes[i].current?.progression(0);
        });
        if (!isPhone) {
          // the recap (the held beat) and the passage into the night (tablets/short desktop only)
          const rst = ScrollTrigger.create({
            trigger: sortie, start: "top top", end: "bottom bottom", invalidateOnRefresh: true,
            onRefresh: self => { measureRecap(); renderRecap(window.scrollY - self.start, self.isActive); },
            onUpdate: self => renderRecap(window.scrollY - self.start, self.isActive),
            onToggle: self => renderRecap(window.scrollY - self.start, self.isActive),
          });
          triggers.push(rst);
          triggers.push(ScrollTrigger.create({
            trigger: sortie, start: "top bottom", end: "top top",
            onUpdate: () => renderRecap(window.scrollY - rst.start, false),
          }));
          const vst = ScrollTrigger.create({
            trigger: sortie, start: "top bottom", end: "bottom top", invalidateOnRefresh: true,
            onToggle: self => { seen = self.isActive; },
            onUpdate: () => { const v = clamp01((window.scrollY - rst.end) / Math.max(1, window.innerHeight)); if (v !== sorti) { sorti = v; if (pilote) renderRecap(window.scrollY - rst.start, rst.isActive); } },
            onRefresh: () => { voirPilote(); },
          });
          triggers.push(vst);
          seen = vst.isActive;
          measureRecap();
        }
        vInk.style.transform = "scaleY(0)";
        measure();
        ScrollTrigger.refresh();
      });
      function leveFlow(a: number) {
        const vh = window.innerHeight, w = corps.clientWidth || window.innerWidth;
        const lv = leveAt(a, w, vh, corps.offsetHeight + 8);
        const fh = one(".ne-feuille--corps");
        setClip(fh, lv ? lv.clip : "");
        fh.toggleAttribute("data-leve", !!lv);
        if (lv) one<SVGPathElement>(".ne-pli-leve", fh).setAttribute("d", lv.edge);
        acte.style.opacity = leve ? "0" : (span(a, 0.3, 0.46) * (1 - span(a, 0.8, 0.96))).toFixed(3);
      }

      return () => {
        alive = false;
        triggers.forEach(t => t.kill());
        tickPoints(null);
        points?.clear();
        [head, ...copies, recap].forEach(b => { const all = Array.from(b.querySelectorAll<HTMLElement>(".mm-wi")); gsap.killTweensOf(all); gsap.set(all, { clearProps: "transform" }); });
        vInk.style.removeProperty("transform");
        vNodes.forEach(n => n.removeAttribute("data-on"));
        sNodes.forEach(n => n.removeAttribute("data-on"));
        for (const el of [sHaut, sFil, sInk]) el.style.removeProperty("transform");
        sFil.style.removeProperty("opacity"); sHaut.style.removeProperty("visibility"); sFil.removeAttribute("data-horizon");
        rendreNuit();
        for (const el of [sHaut, one(".ne-feuille--corps")]) { el.style.removeProperty("clip-path"); el.style.removeProperty("-webkit-clip-path"); el.removeAttribute("data-leve"); }
        acte.style.removeProperty("opacity");
        sStage.removeAttribute("data-sortie");
        recap.removeAttribute("data-out");
        pilotes.forEach(pl => pl.current?.progression(1));
        scope.removeAttribute("data-flux");
        publish({ mode: "flux", approche: 0, p: 0, phase: "flux", actif: 0, filY: 0 });
      };
    }

    return () => {
      window.removeEventListener("mm:etudes", onEtudes);
      window.removeEventListener("mm:cut", onCut);
      for (const t of ["wheel", "touchstart", "keydown"]) window.removeEventListener(t, onTouch);
      etudes?.removeEventListener("focusin", onFocusNuit);
      window.clearTimeout(essaiT);
      scope.removeAttribute("data-nuit-pilote");
      ringMO?.disconnect();
      cancelAnimationFrame(refreshRaf);
      tickPoints(null);
      if (ring) ring.style.removeProperty("--gx-hold");
      scope.removeAttribute("data-leve");
      splits.forEach(s => s.revert());
      splits.clear();
    };
  }, []);

  return <section ref={root} id="essentiels" className="ne on-dark" data-section="essentiels" aria-labelledby="ne-title">
    <div className="ne-track">
      {/* the grounds behind the header, in flow, for the light watcher (the sheets say the exact frame to the header) */}
      <span className="ne-hour ne-hour--laque" data-hour="laque" aria-hidden="true"/>
      <span className="ne-hour ne-hour--nuit" data-hour="nuit" aria-hidden="true"/>
      <span className="ne-sonde" aria-hidden="true"/>
      <div className="ne-stage">
        <div className="ne-corps">
          {/* the night behind the lacquer: the room's lamp of « Trois études » and the points that rise from the fil */}
          <div className="ne-nuit" aria-hidden="true" data-chrome-ground="" data-ground="nuit"><canvas className="ne-points"/></div>
          {/* the sage: one sheet; « L'horizon » hides it behind the closed bars */}
          <div className="ne-feuille ne-feuille--haut ne-feuille--corps" data-chrome-ground="" data-ground="nuit">
            <div className="ne-laque" aria-hidden="true"/>
            <svg className="ne-pli" aria-hidden="true" focusable="false"><path className="ne-pli-leve"/></svg>
            {/* the act's intertitle, written on the lacquer while it rises (the chapter's real heading follows) */}
            <p className="ne-acte" aria-hidden="true"><i>{ACTES.essentiels.n}</i> · {ACTES.essentiels.title}</p>
            {/* the running head, once the title card has left (desktop scene) */}
            <p className="t-caption ne-run" aria-hidden="true">Nos essentiels</p>
            <div className="ne-world">
              <div className="ne-frame"><div className="ne-grid">
                {/* the odometer (desktop scene): « 0 » and the unit that rolls */}
                <span className="t-display tnum ne-roll" aria-hidden="true">
                  <span className="ne-roll-m"><span className="ne-roll-0">0</span></span>
                  <span className="ne-roll-m ne-roll-u">{ESSENTIELS.map((_, i) => <span key={i} className="ne-roll-d">{i + 1}</span>)}</span>
                </span>
                <div className="ne-cell">
                  <header className="ne-head">
                    <p className="t-caption ne-thread" data-ne-lines="">Garder le fil, du début à la suite.</p>
                    <h2 id="ne-title" className="t-statement ne-title" data-ne-lines="">Nos essentiels.</h2>
                    <p className="t-lead ne-lead" data-ne-lines="">Ce que comprend chaque projet, quel que soit l’atelier.</p>
                  </header>
                  <div className="ne-listwrap">
                    <svg className="ne-confluence" viewBox="0 0 320 82" preserveAspectRatio="none" aria-hidden="true">
                      <g fill="none" stroke="currentColor" strokeWidth="1">
                        <path d="M60 0Q60 37 0 82M160 0C160 48 0 30 0 82M260 0C260 58 0 25 0 82"/>
                      </g>
                    </svg>
                    <span className="ne-vfil" aria-hidden="true"><i /></span>
                    <ol className="ne-list" aria-labelledby="ne-title">
                      {ESSENTIELS.map(({ statement, plain, Drawing, plan }, i) => (
                        <li key={i} className="ne-item">
                          <span className="ne-item-node" aria-hidden="true" />
                          <span className="t-display tnum ne-n" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                          <div className="ne-copy">
                            <h3 className="t-index ne-statement" data-ne-lines="">{statement}</h3>
                            <p className="t-lead ne-plain" data-ne-lines="">{plain}</p>
                          </div>
                          <div className="ne-fig" style={{ "--ne-ar": (plan.w / plan.h).toFixed(4) } as CSSProperties}>
                            <div className="ne-fig-in">
                              <Drawing progress={0} pilote={pilotes[i]} tone="ivory" />
                            </div>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              </div></div>
            </div>
          </div>
          {/* « Le fil » (desktop scene): the horizon, its light and the three nodes with their short names. It is not
              on the lacquer: when the lacquer parts, it stays, and becomes the night's horizon */}
          <div className="ne-fil ne-fil--scene" aria-hidden="true">
            <span className="ne-fil-base" />
            <span className="ne-fil-ink" />
            <span className="ne-fil-halo"><span className="ne-fil-lueur" /></span>
            {ESSENTIELS.map(({ short }, i) => (
              <span key={i} className="ne-node" style={{ "--ne-i": i } as CSSProperties}>
                <span className="t-caption ne-label">{short}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Phones: the recap (the held beat: the three essentials together on the fil), then the same parting */}
        <div className="ne-sortie" aria-hidden="true">
          <div className="ne-sortie-stage">
            <div className="ne-nuit" data-chrome-ground="" data-ground="nuit"><canvas className="ne-points"/></div>
            <div className="ne-feuille ne-feuille--haut" data-chrome-ground="" data-ground="nuit">
              <div className="ne-laque"/>
              <div className="ne-recap">
                <p className="t-caption ne-recap-t" data-ne-lines="">Nos essentiels</p>
                <ol className="ne-recap-l">
                  {ESSENTIELS.map(({ short }, i) => (
                    <li key={i} className="t-index"><span className="tnum ne-recap-n">{String(i + 1).padStart(2, "0")}</span><span data-ne-lines="">{short}</span></li>
                  ))}
                </ol>
              </div>
            </div>
            <div className="ne-fil ne-fil--recap">
              <span className="ne-fil-base" />
              <span className="ne-fil-ink" />
              {ESSENTIELS.map((_, i) => <span key={i} className="ne-node" style={{ "--ne-i": i } as CSSProperties}/>)}
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>;
}
