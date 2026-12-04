"use client";

import { useEffect, useRef } from "react";
import { EASE, gsap, lerpRect } from "../../lib/motion";
import { homeReelMedia, subscribeHomeReel, type HomeReelFrame } from "../../lib/motion/homeReel";
import { latestRelayEnds, type PlanRect } from "./monde/plan-cadrage";

const clamp = (n: number) => Math.min(1, Math.max(0, n));
function ease(a: number, b: number, n: number) {
  const x = clamp((n - a) / (b - a));
  return x * x * (3 - 2 * x);
}

/* « Le relevé microgranulaire » (reprise iPhone, 4 Dec). The earlier echo drew ~900 round dots of up to 3 CSS px on a
   canvas capped at 1.5 device px per CSS px: on an iPhone (3) the browser doubled them, hence « de gros ronds flous ».
   The hologram is now the photograph itself re-laid in grains of light about 2 CSS px apart (≈ 10 000 on a phone
   frame), each a crisp square under 1.4 CSS px drawn at the screen's own density. A grain is kept by the picture's
   light (dense in its highlights at night, in its shadows on the porcelain) and always on its edges, so the
   silhouette reads like a fine stochastic screen, never a cloud. Bright grains stand a little forward (relief), and
   one thin raking light crosses the frame with the gesture: no timer, a pure function of the scroll, so the reverse
   replays the same grains at the same place. */
type Grains = { n: number; u: Float32Array; v: Float32Array; lum: Float32Array; edge: Float32Array; q: Float32Array; seed: Float32Array };
type Box = { x: number; y: number; w: number; h: number };

/* Inks by strength (0 faint → 4 strong). Night: warm light over the graphite. Day (the porcelain of « Du papier à
   l'écran »): the house inks, Pierre → Encre, no brass: on the light ground a strong grain is a dark one. */
const NIGHT = [[118, 96, 92, .32], [168, 110, 98, .5], [206, 148, 126, .66], [236, 188, 160, .82], [251, 226, 196, .95]];
const DAY = [[154, 150, 142, .34], [122, 108, 104, .46], [142, 42, 35, .55], [60, 46, 52, .66], [28, 35, 51, .8]];
const LIGHT = "rgba(255,246,232,1)";
const inks = (day: number) => NIGHT.map((n, i) => {
  const d = DAY[i], c = (k: number) => Math.round(n[k] + (d[k] - n[k]) * day);
  return `rgba(${c(0)},${c(1)},${c(2)},${(n[3] + (d[3] - n[3]) * day).toFixed(3)})`;
});

function sampleGrains(plate: HTMLImageElement, w: number, h: number, phone: boolean): Grains | null {
  const cap = phone ? 11000 : 19000;
  let pitch = phone ? 2.2 : 2.6;
  if ((w / pitch) * (h / pitch) > cap) pitch = Math.sqrt((w * h) / cap);
  const cols = Math.max(8, Math.round(w / pitch)), rows = Math.max(8, Math.round(h / pitch));
  const c = document.createElement("canvas");
  c.width = cols; c.height = rows;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g || !plate.naturalWidth || !plate.naturalHeight) return null;
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  const k = Math.max(cols / plate.naturalWidth, rows / plate.naturalHeight);
  g.drawImage(plate, (cols - k * plate.naturalWidth) / 2, (rows - k * plate.naturalHeight) / 2, k * plate.naturalWidth, k * plate.naturalHeight);
  let data: Uint8ClampedArray;
  try { data = g.getImageData(0, 0, cols, rows).data; } catch { return null; }
  const n = cols * rows, L = new Float32Array(n), hist = new Uint32Array(64);
  for (let i = 0; i < n; i++) {
    L[i] = (data[i * 4] * .2126 + data[i * 4 + 1] * .7152 + data[i * 4 + 2] * .0722) / 255;
    hist[Math.min(63, (L[i] * 64) | 0)]++;
  }
  // the picture's own 2nd and 98th percentiles become black and white: a dim photograph still reads
  let lo = 0, hi = 1, run = 0;
  for (let b = 0; b < 64; b++) { run += hist[b]; if (run >= n * .02) { lo = b / 64; break; } }
  run = 0;
  for (let b = 63; b >= 0; b--) { run += hist[b]; if (run >= n * .02) { hi = (b + 1) / 64; break; } }
  const span = Math.max(.12, hi - lo);
  let s = (cols * 7919 + rows * 104729) >>> 0 || 1;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const u = new Float32Array(n), v = new Float32Array(n), lum = new Float32Array(n), edge = new Float32Array(n);
  const q = new Float32Array(n), seed = new Float32Array(n);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const p = j * cols + i;
    const gx = i + 1 < cols ? Math.abs(L[p + 1] - L[p]) : 0, gy = j + 1 < rows ? Math.abs(L[p + cols] - L[p]) : 0;
    u[p] = (i + .5 + (rnd() - .5) * .9) / cols;
    v[p] = (j + .5 + (rnd() - .5) * .9) / rows;
    lum[p] = clamp((L[p] - lo) / span);
    edge[p] = clamp((gx + gy) * 2.6 / span - .12);
    q[p] = rnd(); seed[p] = rnd();
  }
  return { n, u, v, lum, edge, q, seed };
}

/** The later echoes of the stand's survey, drawn from the actual photographs onto their exact frames:
 *   exit   (plates, no WebGL) the carousel's last print as it becomes the first of « Nos essentiels »: surveyed in
 *          place while it travels, then settled back into the photograph;
 *   study  Le portique leaving the liasse for the first frame of « Trois études »: its matter goes over in grains,
 *          each with its own delay (the lower edge first), and the photograph re-forms where they land;
 *   paper  (plain flight only: phones, no WebGL) L'empreinte flying into the boutique screen of « Du papier à
 *          l'écran »: its grains find the screen's pixel grid as it lands. Never over a word or a control. */
export default function HologrammeRelais() {
  const layer = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = layer.current!;
    const stage = canvas.closest(".trace-home")?.querySelector<HTMLElement>(".home-reel-stage");
    const relay = document.querySelector<HTMLElement>(".etudes-relais");
    const study = relay?.querySelector<HTMLImageElement>("img");
    const etudes = document.querySelector<HTMLElement>("#etudes");
    const captions = Array.from(document.querySelectorAll<HTMLElement>(".etudes-open__title, .etudes-open__lead, #etudes .th-head__title, #etudes .th-head__line"));
    // the notes of « Nos essentiels » the stream passes on its way out, while they are still legible
    const notes = Array.from(document.querySelectorAll<HTMLElement>("#essentiels .ne-step"));
    const boundary = etudes?.querySelector<HTMLElement>("[data-boundary='etudes-numerique']") ?? null;
    const print = etudes?.querySelector<HTMLElement>(".th-item:last-child .th-frame") ?? null;
    const printImg = print?.querySelector<HTMLImageElement>("img") ?? null;
    // every line and control the paper flight crosses: the study's label, the honesty line, and all the copy and
    // controls of « Du papier à l'écran » (thread, title, lead, the segmented bar, the meta list)
    const paperCopy = Array.from(document.querySelectorAll<HTMLElement>(".numerique-thread, .numerique-title, .numerique-lead, .numerique-seg-bar, .numerique-meta, .numerique-copy, .etudes-honest p, #etudes .th-count, #etudes .th-item:last-child .th-cap, [role='tablist']"));
    const glide = gsap.parseEase(EASE.glide) as (v: number) => number;

    const first = stage?.querySelector<HTMLImageElement>("#essentiels .ne-flat-photo") ?? null;
    if (!stage || !study || !relay) return;
    const media = matchMedia(homeReelMedia);
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;
    let grains: Grains | null = null, key = "", playing = false, previous = "";
    let last: HomeReelFrame | null = null;
    let queued = 0;
    let vol: HTMLElement | null = null;
    const mobile = () => stage.clientWidth < 768;
    const releaseVol = () => {
      vol?.style.removeProperty("opacity"); vol = null;
      canvas.removeAttribute("data-au-vol");
    };
    const reset = () => {
      if (!playing) return;
      playing = false;
      canvas.style.visibility = "hidden";
      relay.style.removeProperty("--relais-hologramme");
      first?.style.removeProperty("--relais-hologramme");
      releaseVol();
      previous = "";
    };
    const prepare = (plate: HTMLImageElement, w: number, h: number) => {
      const current = plate.currentSrc || plate.src;
      // re-surveyed only when the picture, the frame's proportion or its size class changes
      const next = `${current}:${Math.round((w / h) * 8)}:${Math.round(Math.log2(Math.max(16, w)) * 3)}:${mobile()}`;
      if (next === key) return grains;
      const g = sampleGrains(plate, w, h, mobile());
      if (!g) return null;
      key = next; grains = g;
      return grains;
    };
    let ox = 0, oy = 0;
    const fit = (b: Box, pad: number) => {
      const w = b.w + 2 * pad, h = b.h + 2 * pad;
      // the screen's own density, lowered only for a very large layer (≤ 2.6 M device px)
      const dpr = Math.min(3, window.devicePixelRatio || 1, Math.sqrt(2.6e6 / Math.max(1, w * h)));
      const bw = Math.ceil(w * dpr), bh = Math.ceil(h * dpr);
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      canvas.style.width = w + "px"; canvas.style.height = h + "px";
      ox = b.x - pad; oy = b.y - pad;
      canvas.style.transform = `translate3d(${ox.toFixed(1)}px,${oy.toFixed(1)}px,0)`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
    };
    const union = (a: Box, b: Box): Box => {
      const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
      return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
    };
    const visibleBoxes = (els: HTMLElement[]) => els.map(el => el.getBoundingClientRect())
      .filter(b => b.width && b.height && b.bottom > 0 && b.top < innerHeight);

    /** One pass over the grains. Each travels from `from` to `to` with its own delay (spread: the share of the
     *  travel the delays take; 0 moves the frame as one block), lifted by its light (depth), drawn on the pixel grid
     *  (grid), in the inks of the ground (day). `light`: where the raking line crosses (−1: none). */
    /* Finition (4 Dec, « plus de neige ») : the study's echo no longer spreads its grains over half the travel (a snow
       over the whole screen, the photograph at 14 %, dots over the room's title). The grains ride with the print, a
       short trail behind its leading edge (spread .14), drifting ±4 px at most; only its contours and its lights are
       kept (keep < 1), so the silhouette reads while the photograph itself stays at ≥ 70 %. Grains are finer. */
    const draw = (G: Grains, o: { from: Box; to: Box; t: number; spread: number; depth: number; day: number;
      grid: number; cell: number; light: number; guard: DOMRect[]; drift?: number; keep?: number }) => {
      const tones = inks(o.day);
      const paths = tones.map(() => new Path2D()), lit = new Path2D();
      const { from, to, spread, depth, day, grid, cell, light, guard } = o;
      const drift = o.drift ?? 30, keep = o.keep ?? 1;
      for (let i = 0; i < G.n; i++) {
        const l = G.lum[i], e = G.edge[i];
        const ink = l + (1 - 2 * l) * day;                       // strength: light at night, darkness by day
        const dens = (.05 + .95 * Math.pow(ink, 1.35)) * keep;
        if (G.q[i] > Math.max(dens, e * .9)) continue;
        const u = G.u[i], v = G.v[i];
        // own delay: the lower edge leaves first, with some grain of its own
        const d = spread * (.62 * (1 - v) + .38 * G.seed[i]);
        const ti = spread > 0 ? ease(0, 1, (o.t - d) / (1 - spread)) : o.t;
        const fly = Math.sin(Math.PI * ti) * (spread > 0 ? 1 : 0);
        let x = from.x + u * from.w + ((to.x + u * to.w) - (from.x + u * from.w)) * ti;
        let y = from.y + v * from.h + ((to.y + v * to.h) - (from.y + v * from.h)) * ti;
        // the stream has a body: grains in flight drift aside by their seed, the bright ones lift a little
        x += (G.seed[i] - .5) * drift * fly;
        y -= drift * .4 * l * fly;
        // relief: in place, bright grains stand forward of the print, out from its centre
        const w = from.w + (to.w - from.w) * ti, h = from.h + (to.h - from.h) * ti;
        x += (u - .5) * w * .06 * depth * ink;
        y += (v - .5) * h * .06 * depth * ink - 3 * depth * ink;
        if (grid > 0) {
          x += (ox + Math.round((x - ox) / cell) * cell - x) * grid;
          y += (oy + Math.round((y - oy) / cell) * cell - y) * grid;
        }
        if (guard.length && guard.some(b => x > b.left - 3 && x < b.right + 3 && y > b.top - 3 && y < b.bottom + 3)) continue;
        let band = Math.min(4, (ink * 5) | 0);
        let side = (.5 + .62 * ink) * (1 + .4 * grid);
        if (light >= 0) {
          const off = Math.abs((u + .55 * v) / 1.55 - light);
          if (off < .016 && ink > .25) { lit.rect(x - ox - side * .65, y - oy - side * .65, side * 1.3, side * 1.3); continue; }
          if (off < .05) { band = Math.min(4, band + 1); side *= 1.08; }
        }
        paths[band].rect(x - ox - side / 2, y - oy - side / 2, side, side);
      }
      tones.forEach((tone, b) => { ctx.fillStyle = tone; ctx.fill(paths[b]); });
      if (light >= 0 && day < .5) { ctx.fillStyle = LIGHT; ctx.fill(lit); }
    };

    const dock = () => Array.from(document.querySelectorAll<HTMLElement>('[data-dock-target="ecran-produit"]'))
      .find(el => { const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4; }) ?? null;

    /* « Le papier devient écran » (plain flight only). Same scroll playhead as the flight (frame.paper through
       mm-glide), so a reverse scroll replays the exact same positions: no timer, no randomness per frame. */
    const paintPaper = (p: number) => {
      const to = dock();
      if (!print || !printImg || !to) { reset(); return; }
      const from = print.getBoundingClientRect();
      if (from.width < 18 || from.height < 18) { reset(); return; }
      const r = lerpRect(from, to.getBoundingClientRect(), glide(p));
      if (r.width < 12 || r.height < 12 || r.top > innerHeight || r.bottom < 0) { reset(); return; }
      const G = prepare(printImg, from.width, from.height);
      if (!G?.n) { reset(); return; }
      const show = ease(.05, .24, p), settle = ease(.74, .97, p);
      const amount = show * (1 - settle);
      if (amount < .004) { reset(); return; }
      const loose = ease(.06, .4, p) * (1 - ease(.56, .9, p));   // the print loosens, mid-flight
      const grid = ease(.44, .86, p);                            // then the grains find the screen's pixel grid
      const day = boundary ? clamp((innerHeight * .75 - boundary.getBoundingClientRect().top) / (innerHeight * .5)) : 1;
      const state = `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)},${Math.round(r.height)},${p.toFixed(3)}`;
      if (state === previous) return;
      previous = state;
      playing = true;
      // (re)find the flight's layer: Gallery rebuilds it when the landing screen changes (phone ↔ tablet)
      if (!vol?.isConnected) {
        vol = document.querySelector<HTMLElement>('.mm-flight[data-vol="empreinte"]');
        canvas.setAttribute("data-au-vol", "");
      }
      const guard = visibleBoxes(paperCopy);
      // the photograph gives way to its grains, and comes back whole as it lands on the screen. While its frame
      // crosses a line of copy it gives way entirely (48 px of fade on each side): only grains pass, between the
      // words' boxes, so no word is ever covered (audit A4). Same scroll playhead both ways: the reverse replays it.
      const clearOfCopy = guard.reduce((m, b) => {
        if (r.x + r.width < b.left || r.x > b.right) return m;
        const gap = Math.max(b.top - (r.y + r.height), r.y - b.bottom);
        return Math.min(m, clamp(gap / 48));
      }, 1);
      vol?.style.setProperty("opacity", ((1 - .62 * loose) * clearOfCopy).toFixed(3));
      canvas.style.visibility = "visible";
      canvas.style.opacity = Math.min(1, amount * 1.25).toFixed(3);
      const box = { x: r.x, y: r.y, w: r.width, h: r.height };
      fit(box, 10);
      // loose: the frame breathes out by 4 % at most (no grain wanders off the print to float over the page)
      const k = 1 + .04 * loose;
      const swell = { x: box.x - box.w * (k - 1) / 2, y: box.y - box.h * (k - 1) / 2, w: box.w * k, h: box.h * k };
      draw(G, { from: swell, to: swell, t: 1, spread: 0, depth: loose, day, grid, cell: mobile() ? 4 : 5, light: -1, guard });
    };

    const paint = () => {
      queued = 0;
      const f = last;
      if (!f || !media.matches) { reset(); return; }
      if (f.paper > .002 && f.paper < .998 && etudes?.hasAttribute("data-vol-matiere")) { paintPaper(f.paper); return; }
      if (vol) releaseVol();
      if (!f.active) { reset(); return; }
      // exit: plates only (with WebGL the shared world draws the ring's own departing cloud)
      const exitEcho = f.exit > .12 && f.exit < .72 && !!first?.closest(".ne[data-ne-flat]:not([data-plan-world])");
      const ends = latestRelayEnds();
      const studyEcho = !exitEcho && f.exit >= .9 && f.studyEntry > 0 && f.studyEntry <= .985 && !!ends && !!relay.closest("[data-relais]");
      const plate = exitEcho ? first : studyEcho ? study : null;
      if (!plate) { reset(); return; }
      let from: PlanRect, to: PlanRect, t = 1, spread = 0;
      if (exitEcho) {
        const r = first!.getBoundingClientRect();
        from = to = { x: r.left, y: r.top, w: r.width, h: r.height };
      } else {
        from = ends!.from; to = ends!.to; t = ends!.t; spread = .14;
      }
      const span = union(from, to);
      if (to.w < 18 || to.h < 18 || span.y > innerHeight || span.y + span.h < 0) { reset(); return; }
      const G = prepare(plate, to.w, to.h);
      if (!G?.n) { reset(); return; }
      const show = exitEcho ? ease(.12, .3, f.exit) : ease(0, .12, f.studyEntry);
      const settle = exitEcho ? ease(.42, .7, f.exit) : ease(.86, .975, f.studyEntry);
      const amount = show * (1 - settle);
      if (amount < .004) { reset(); return; }
      const state = `${Math.round(from.x)},${Math.round(from.y)},${Math.round(to.x)},${Math.round(to.y)},${Math.round(to.w)},${amount.toFixed(3)},${t.toFixed(3)}`;
      if (state === previous) return;
      previous = state;
      playing = true;
      canvas.style.visibility = "visible";
      canvas.style.opacity = Math.min(1, amount * 1.2).toFixed(3);
      // the photograph gives its matter to the grains and takes it back where they land; a missed image request
      // leaves the original photograph alone (prepare returns null above)
      if (exitEcho) {
        relay.style.removeProperty("--relais-hologramme");
        first!.style.setProperty("--relais-hologramme", (1 - .22 * amount).toFixed(3));
      } else {
        first?.style.removeProperty("--relais-hologramme");
        relay.style.setProperty("--relais-hologramme", (1 - .3 * amount).toFixed(3));
      }
      fit(span, 26);
      const depth = exitEcho ? amount : amount * (1 - t);
      // the raking light crosses the frame once over the moment, top left to bottom right, with the gesture
      const light = exitEcho ? -.1 + 1.2 * ease(.12, .62, f.exit) : -.1 + 1.2 * ease(.02, .5, f.studyEntry);
      const guard = studyEcho ? visibleBoxes(captions.concat(f.studyEntry < .44 ? notes.filter(el => parseFloat(el.style.opacity || "1") > .1) : [])) : [];
      draw(G, { from, to, t, spread, depth, day: 0, grid: 0, cell: 1, light, guard, drift: exitEcho ? 0 : 8, keep: exitEcho ? .8 : .55 });
    };
    const redessiner = () => { if (!queued) queued = requestAnimationFrame(paint); };
    const stop = subscribeHomeReel(frame => {
      last = frame;
      if (playing || (frame.exit > .12 && frame.exit < .72) || (frame.exit >= .9 && frame.studyEntry > 0 && frame.studyEntry <= .985)
        || (frame.paper > .002 && frame.paper < .998)) redessiner();
    });
    study.addEventListener("load", redessiner); first?.addEventListener("load", redessiner);
    printImg?.addEventListener("load", redessiner);
    media.addEventListener("change", redessiner);
    return () => {
      stop(); cancelAnimationFrame(queued); reset(); releaseVol();
      study.removeEventListener("load", redessiner); first?.removeEventListener("load", redessiner);
      printImg?.removeEventListener("load", redessiner);
      media.removeEventListener("change", redessiner);
    };
  }, []);
  return <canvas aria-hidden="true" ref={layer} className="reel-hologramme"/>;
}
