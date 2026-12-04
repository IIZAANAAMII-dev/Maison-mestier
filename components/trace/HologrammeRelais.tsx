"use client";

import { useEffect, useRef } from "react";
import { EASE, gsap, lerpRect } from "../../lib/motion";
import { homeReelMedia, subscribeHomeReel, type HomeReelFrame } from "../../lib/motion/homeReel";
import { surveyPoints, type PointsField } from "../../lib/motion/points";
import { planFrame, planPass } from "./monde/plan-cadrage";

const clamp = (n: number) => Math.min(1, Math.max(0, n));
function ease(a: number, b: number, n: number) {
  const x = clamp((n - a) / (b - a));
  return x * x * (3 - 2 * x);
}

/* The survey's inks, by luminance band (dark → light). Night: the warm light of the hologram over the graphite.
   Day: the same bands in the house inks (Encre, Cachet, Pierre, Laiton), for the porcelain of « Du papier à l’écran ». */
const NIGHT = [[112, 91, 88, .28], [172, 100, 95, .45], [204, 146, 126, .64], [237, 181, 154, .80], [250, 220, 182, .92]];
const DAY = [[28, 35, 51, .74], [60, 46, 52, .6], [142, 42, 35, .5], [154, 150, 142, .44], [176, 141, 87, .4]];
const inks = (day: number) => NIGHT.map((n, i) => {
  const d = DAY[i], c = (k: number) => Math.round(n[k] + (d[k] - n[k]) * day);
  return `rgba(${c(0)},${c(1)},${c(2)},${(n[3] + (d[3] - n[3]) * day).toFixed(3)})`;
});

/** The later echoes of the stand's survey. The particles are sampled from the
 * actual photographs and rematerialize on their exact frames:
 *   exit   (mobile/flat) the last carousel print as it leaves for « Nos essentiels »;
 *   study  Le portique flying from the film column onto the first print of « Trois études »;
 *   paper  (plain flight only: phones, no WebGL) L’empreinte flying into the boutique screen of « Du papier à
 *          l’écran »: the print loosens into its points, which settle on the screen's pixel grid as it lands. */
export default function HologrammeRelais() {
  const layer = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = layer.current!;
    const stage = canvas.closest(".trace-home")?.querySelector<HTMLElement>(".home-reel-stage");
    const relay = document.querySelector<HTMLElement>(".etudes-relais");
    const study = relay?.querySelector<HTMLImageElement>("img");
    const captions = Array.from(document.querySelectorAll<HTMLElement>(".etudes-open__title, .etudes-open__lead, #etudes .th-head__title, #etudes .th-head__line"));
    const etudes = document.querySelector<HTMLElement>("#etudes");
    const boundary = etudes?.querySelector<HTMLElement>("[data-boundary='etudes-numerique']") ?? null;
    const print = etudes?.querySelector<HTMLElement>(".th-item:last-child .th-frame") ?? null;
    const printImg = print?.querySelector<HTMLImageElement>("img") ?? null;
    // (audit A4) every line the flight crosses: the study's label, the honesty line, the thread, title and lead of
    // « Du papier à l’écran ». The points skip them; the photograph fades while its frame crosses them.
    const paperCopy = Array.from(document.querySelectorAll<HTMLElement>(".numerique-thread, .numerique-title, .numerique-lead, .etudes-honest, #etudes .th-count"));
    const glide = gsap.parseEase(EASE.glide) as (v: number) => number;

    const prints = Array.from(stage?.querySelectorAll<HTMLImageElement>("#essentiels .ne-flat-photo") ?? []);
    const first = prints[0];
    if (!stage || !study || !relay) return;
    const media = matchMedia(homeReelMedia);
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;
    let field: PointsField | null = null, src = "", key = "", playing = false, previous = "";
    let groups: number[][] = [];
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
    const prepare = (plate: HTMLImageElement, ratio: number) => {
      const current = plate.currentSrc || plate.src;
      const shape = Math.round(ratio * 7);
      const next = current + ":" + String(shape) + ":" + String(mobile());
      if (next === key && src === current) return field;
      if (!plate.naturalWidth || !plate.naturalHeight) return null;
      src = current; key = next;
      const w = mobile() ? 200 : 310, h = Math.round(w / ratio);
      const cover = (c: CanvasRenderingContext2D, width: number, height: number) => {
        const k = Math.max(width / plate.naturalWidth, height / plate.naturalHeight);
        const sx = (width - k * plate.naturalWidth) * .5, sy = (height - k * plate.naturalHeight) * .5;
        c.drawImage(plate, sx, sy, k * plate.naturalWidth, k * plate.naturalHeight);
      };
      field = surveyPoints(c => cover(c, w, h), w, h, { count: mobile() ? 940 : 1580, dpr: 1 });
      groups = [[], [], [], [], []];
      // Quantize the actual photograph's luminance so the silhouette survives.
      // Assigning random colors instead would make this read like confetti.
      if (field) {
        const sample = document.createElement("canvas");
        sample.width = 44; sample.height = 30;
        const c = sample.getContext("2d", { willReadFrequently: true });
        try {
          if (!c) return null;
          cover(c, 44, 30);
          const pixels = c.getImageData(0, 0, 44, 30).data;
          for (let i = 0; i < field.n; i++) {
            const x = Math.min(43, Math.max(0, Math.floor(field.x[i] / w * 44)));
            const y = Math.min(29, Math.max(0, Math.floor(field.y[i] / h * 30)));
            const p = (y * 44 + x) * 4;
            const y8 = pixels[p] * .21 + pixels[p + 1] * .72 + pixels[p + 2] * .07;
            const id = y8 < 47 ? 0 : y8 < 91 ? 1 : y8 < 132 ? 2 : y8 < 179 ? 3 : 4;
            groups[id].push(i);
          }
        } catch { field = null; }
      }
      return field;
    };
    const fit = (r: { x: number; y: number; width: number; height: number }, pad: number) => {
      const w = r.width + 2 * pad, h = r.height + 2 * pad;
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const bw = Math.ceil(w * dpr), bh = Math.ceil(h * dpr);
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      canvas.style.width = w + "px"; canvas.style.height = h + "px";
      canvas.style.transform = `translate3d(${(r.x - pad).toFixed(1)}px,${(r.y - pad).toFixed(1)}px,0)`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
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
      // the field keeps the print's own proportions; it is stretched with the flying frame
      const points = prepare(printImg, from.width / from.height);
      if (!points?.n) { reset(); return; }
      const show = ease(.05, .24, p), settle = ease(.74, .97, p);
      const amount = show * (1 - settle);
      if (amount < .004) { reset(); return; }
      const loose = ease(.06, .4, p) * (1 - ease(.56, .9, p));   // the print loosens, mid-flight
      const grid = ease(.44, .86, p);                            // then the points find the screen's pixel grid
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
      const guard = paperCopy.map(el => el.getBoundingClientRect()).filter(b => b.width && b.height && b.bottom > 0 && b.top < innerHeight);
      // the photograph gives way to its points, and comes back whole as it lands on the screen. While its frame
      // crosses a line of copy it gives way entirely (48 px of fade on each side): only its points pass, between the
      // letters, so no word is ever covered (audit A4). Same scroll playhead both ways: the reverse replays it.
      const clearOfCopy = guard.reduce((m, b) => {
        if (r.x + r.width < b.left || r.x > b.right) return m;
        const gap = Math.max(b.top - (r.y + r.height), r.y - b.bottom);
        return Math.min(m, clamp(gap / 48));
      }, 1);
      vol?.style.setProperty("opacity", ((1 - .62 * loose) * clearOfCopy).toFixed(3));
      canvas.style.visibility = "visible";
      canvas.style.opacity = Math.min(1, amount * 1.25).toFixed(3);
      const pad = 18;
      fit(r, pad);
      const cell = mobile() ? 5 : 6;
      const tones = inks(day);
      for (let band = 0; band < tones.length; band++) {
        ctx.fillStyle = tones[band]; ctx.beginPath();
        for (const i of groups[band]) {
          const u = points.x[i] / points.w - .5;
          const v = points.y[i] / points.h - .5;
          const k = 1 + loose * (.1 + (i % 7) * .016);
          let x = pad + r.width * (.5 + u * k) + Math.sin(i * 2.71) * 11 * loose;
          let y = pad + r.height * (.5 + v * k) + (Math.cos(i * 2.23) * 14 - u * 10) * loose;
          // on the screen's grid: each point is drawn to the nearest pixel cell of the landing frame
          x += (Math.round(x / cell) * cell - x) * grid;
          y += (Math.round(y / cell) * cell - y) * grid;
          const size = Math.max(.55, Math.min(1.6, points.r[i] * (.7 + .5 * loose))) * (1 + .5 * grid);
          const px = r.x - pad + x, py = r.y - pad + y;
          if (guard.some(b => px > b.left - 4 && px < b.right + 4 && py > b.top - 2 && py < b.bottom + 2)) continue;
          if (grid > .5) { ctx.rect(x - size, y - size, 2 * size, 2 * size); continue; }
          ctx.moveTo(x + size, y); ctx.arc(x, y, size, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    };

    const paint = () => {
      queued = 0;
      const f = last;
      if (!f || !media.matches) { reset(); return; }
      if (f.paper > .002 && f.paper < .998 && etudes?.hasAttribute("data-vol-matiere")) { paintPaper(f.paper); return; }
      if (vol) releaseVol();
      if (!f.active) { reset(); return; }
      // « Un seul film » (4 Dec). Three moments of one device, the photograph's matter turning:
      //   exit   (plates) the carousel's last print, held in its place, answers the gesture at once: its points rise
      //          from it (exit .02) and settle back as « Nos essentiels » composes around it;
      //   pass   (phones, both renders) each note's print develops over the previous one in the same frame;
      //   study  Le portique develops over the last print (the third pass), then holds while « Trois études » rises:
      //          its points thin out as it lands, and fill the window it opens around the room's title.
      // On WebGL the shared world draws the ring's own departing cloud, hence no exit echo there.
      const exitEcho = f.exit > .02 && f.exit < .72 &&
        !!first?.closest(".ne[data-ne-flat]:not([data-plan-world])");
      const studyEcho = !exitEcho && f.exit >= .9 && f.plan >= .855 && f.studyEntry <= .985 &&
        !!relay.closest("[data-relais]");
      const pass = !exitEcho && !studyEcho && mobile() && f.exit >= .72 && f.studyEntry === 0 ? planPass(f.plan, false) : null;
      const plate = exitEcho ? first : studyEcho ? study : pass ? prints[pass.to] : null;
      let r: { x: number; y: number; width: number; height: number } | null = null;
      if (exitEcho) r = first!.getBoundingClientRect();
      else if (studyEcho) r = relay.getBoundingClientRect();
      else if (pass) {
        const box = planFrame(stage.clientWidth, stage.clientHeight, f.exit);
        r = { x: box.x, y: box.y + f.stageTop, width: box.w, height: box.h };
      }
      if (!r || !plate) { reset(); return; }
      if (r.width < 18 || r.height < 18 || r.y > innerHeight || r.y + r.height < 0) { reset(); return; }
      const points = prepare(plate, r.width / r.height);
      if (!points?.n) { reset(); return; }
      const show = exitEcho ? ease(.03, .17, f.exit) : studyEcho ? ease(.862, .93, f.plan) : ease(.06, .32, pass!.t);
      const settle = exitEcho ? ease(.36, .68, f.exit) : studyEcho ? ease(.8, .985, f.studyEntry) : ease(.56, .94, pass!.t);
      const amount = show * (1 - settle);
      if (amount < .004) { reset(); return; }
      const css = `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)},${Math.round(r.height)},${amount.toFixed(3)},${settle.toFixed(3)},${f.studyEntry.toFixed(3)},${pass ? pass.to : -1}`;
      if (css === previous) return;
      previous = css;
      playing = true;
      canvas.style.visibility = "visible";
      canvas.style.opacity = Math.min(1, amount * 1.2).toFixed(3);
      // The physical photograph remains faintly present until the field settles;
      // a missed image request leaves the original photographic fallback alone.
      if (exitEcho) {
        relay.style.removeProperty("--relais-hologramme");
        first?.style.setProperty("--relais-hologramme", String(1 - amount * .3));
      } else if (studyEcho) {
        first?.style.removeProperty("--relais-hologramme");
        // The print stays a print (never a field of points over the dark): its matter only thins while it turns.
        relay.style.setProperty("--relais-hologramme", (1 - .32 * amount).toFixed(3));
      } else {
        first?.style.removeProperty("--relais-hologramme");
        relay.style.removeProperty("--relais-hologramme");
      }
      const pad = 12;
      fit(r, pad);
      const depth = exitEcho ? 1 - settle : studyEcho ? (.2 + .5 * (1 - ease(.93, 1, f.plan))) * (1 - settle)
        : (.25 + .6 * Math.sin(Math.PI * pass!.t)) * (1 - settle);
      const slip = 0;
      // Paint in five tonal batches; no independent timer, filters or
      // blur pass. Reversing uses exactly the same particle positions at a y.
      const protectedText = studyEcho ? captions.map(el => el.getBoundingClientRect()).filter(box => box.width && box.height && box.bottom > 0 && box.top < innerHeight) : [];
      const ink = inks(0);
      for (let band = 0; band < ink.length; band++) {
        ctx.fillStyle = ink[band]; ctx.beginPath();
        for (const i of groups[band]) {
          const u = points.x[i] / points.w - .5;
          const v = points.y[i] / points.h - .5;
          const k = 1 + depth * (.12 + (i % 7) * .014);
          const x = pad + r.width * (.5 + u * k) + Math.sin(i * 2.71) * (3 + 9 * slip) * depth;
          const y = pad + r.height * (.5 + v * k) + (u * 20 + Math.cos(i * 2.23) * (6 + 14 * slip)) * depth;
          const size = Math.max(.55, Math.min(1.56, points.r[i] * (.65 + .52 * depth)));
          const px = r.x - pad + x, py = r.y - pad + y;
          if (protectedText.some(b => px > b.left - 4 && px < b.right + 4 && py > b.top + 2 && py < b.bottom - 2)) continue;
          ctx.moveTo(x + size, y); ctx.arc(x, y, size, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    };
    const redessiner = () => { if (!queued) queued = requestAnimationFrame(paint); };
    const stop = subscribeHomeReel(frame => {
      last = frame;
      if (playing || (frame.exit > .02 && frame.exit < .72) || (frame.exit >= .9 && frame.plan >= .855 && frame.studyEntry <= .985)
        || (frame.exit >= .72 && frame.studyEntry === 0 && mobile() && planPass(frame.plan, false))
        || (frame.paper > .002 && frame.paper < .998)) redessiner();
    });
    study.addEventListener("load", redessiner); prints.forEach(img => img.addEventListener("load", redessiner));
    printImg?.addEventListener("load", redessiner);
    media.addEventListener("change", redessiner);
    return () => {
      stop(); cancelAnimationFrame(queued); reset(); releaseVol();
      study.removeEventListener("load", redessiner); prints.forEach(img => img.removeEventListener("load", redessiner));
      printImg?.removeEventListener("load", redessiner);
      media.removeEventListener("change", redessiner);
    };
  }, []);
  return <canvas aria-hidden="true" ref={layer} className="reel-hologramme"/>;
}
