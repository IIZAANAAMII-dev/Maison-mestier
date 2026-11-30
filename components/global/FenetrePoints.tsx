"use client";

import { useEffect } from "react";
import { MQ, gsap } from "../../lib/motion";
import { paintPoints, surveyPoints, type PointsField } from "../../lib/motion/points";

/**
 * The menu window's floors arrive as points and develop into matter (direction §9.17: « the menu window's floors …
 * use the same points », §9.14: points = Écouter, matière = Faire vivre). Owner: chrome.
 *
 * It only watches the window that components/pavillon/fenetre.ts drives (it never moves a floor): one canvas laid over
 * the window. A floor that appears (the one rising when the camera climbs, the one uncovered when it descends, the one
 * the menu opens on) is first its own survey, sparse points in its own colours on the night, riding with the floor;
 * once the camera is within .6 of it, the wave follows the travel (.75 s; 1.05 s when the menu opens) and the
 * photograph underneath develops. No scanning bar: the wave is in the points (lib/motion/points.ts). The floor being
 * left stays matter. Reduced motion: nothing here (fenetre.ts crossfades).
 */
const WAVE = 0.75;
const WAVE_OPEN = 1.05;
const NEAR = 0.6;

type FloorState = { dev: number; dir: 1 | -1; dur: number; hold: number };

export default function FenetrePoints() {
  useEffect(() => {
    const reduce = window.matchMedia(MQ.reduce);
    let win: HTMLElement | null = null;
    let cam: HTMLElement | null = null;
    let canvas: HTMLCanvasElement | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let W = 0, H = 0, dpr = 1;
    let running = false;
    let raf = 0;
    let lastC = NaN;
    let cur = -1;
    let settled = -1;
    let painted = false;
    const states = new Map<number, FloorState>();
    // One survey per floor view (the group element in the window) and size; "wait" while its images decode. At most
    // four are kept (each holds a canvas the size of the window); all are let go when the menu closes.
    let fields = new WeakMap<Element, { key: string; field: PointsField | null | "wait" }>();
    let recent: Element[] = [];
    const KEEP = 4;

    const size = () => {
      if (!win || !canvas) return;
      W = win.clientWidth; H = win.clientHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(W * dpr)), h = Math.max(1, Math.round(H * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; painted = false; }
    };
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(size) : null;

    /** The view a floor shows now: its visible group on top. */
    const groupOf = (floor: HTMLElement) => {
      let best: HTMLElement | null = null, z = -1;
      floor.querySelectorAll<HTMLElement>(".mf-grp").forEach(g => {
        if (g.style.visibility === "hidden") return;
        const gz = parseInt(g.style.zIndex || "1", 10) || 1;
        if (gz >= z) { z = gz; best = g; }
      });
      return best as HTMLElement | null;
    };
    const fieldOf = (floor: HTMLElement): PointsField | null | "wait" => {
      const g = groupOf(floor);
      if (!g) return "wait";
      const key = `${Math.round(W)}x${Math.round(H)}`;
      const have = fields.get(g);
      if (have && have.key === key) return have.field;
      const entry: { key: string; field: PointsField | null | "wait" } = { key, field: "wait" };
      fields.set(g, entry);
      recent = recent.filter(e => e !== g);
      recent.push(g);
      while (recent.length > KEEP) { const old = recent.shift(); if (old) fields.delete(old); }
      const planes = Array.from(g.children) as HTMLElement[];
      const imgs = planes.map(p => (p instanceof HTMLImageElement ? p : p.querySelector("img"))).filter((i): i is HTMLImageElement => !!i);
      const cs = getComputedStyle(document.documentElement);
      const maison = cs.getPropertyValue("--maison").trim() || "currentColor";
      const low = cs.getPropertyValue("--lacquer-low").trim() || maison;
      const build = () => {
        if (entry.key !== `${Math.round(W)}x${Math.round(H)}`) { fields.delete(g); return; }
        entry.field = surveyPoints(c => {
          for (const p of planes) {
            const x = p.offsetLeft, y = p.offsetTop, w = p.offsetWidth, h = p.offsetHeight;
            if (p.classList.contains("mf-plane--laque")) {
              // the lacquer field of « Contact »: its red, deeper toward the foot
              const grad = c.createLinearGradient(0, y, 0, y + h);
              grad.addColorStop(0, maison); grad.addColorStop(1, low);
              c.fillStyle = grad; c.fillRect(x, y, w, h);
              continue;
            }
            const img = p instanceof HTMLImageElement ? p : p.querySelector("img");
            if (img && img.naturalWidth) c.drawImage(img, x, y, w, h);
          }
        }, W, H, { ground: "nuit" });
      };
      // Never draw a picture the browser has not decoded: that would decode it on this frame.
      Promise.all(imgs.map(i => (i.complete && i.naturalWidth ? i.decode().catch(() => undefined) : new Promise<void>(resolve => {
        const done = () => { i.decode().then(() => resolve(), () => resolve()); };
        i.addEventListener("load", done, { once: true });
        i.addEventListener("error", () => resolve(), { once: true });
      })))).then(build);
      return entry.field;
    };

    const clear = () => {
      if (!ctx || !painted) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas!.width, canvas!.height);
      painted = false;
    };

    const tick = (_time: number, deltaMs: number) => {
      if (!running || !cam || !ctx || !win || W < 2) return;
      const floors = cam.children;
      const n = floors.length;
      if (!n) return;
      // Read the camera from the floors themselves: the one that is translating rises between two landings.
      const ty = new Array<number>(n).fill(0);
      const vis = new Array<boolean>(n).fill(false);
      let rising = -1, topVisible = -1;
      for (let i = 0; i < n; i++) {
        const st = (floors[i] as HTMLElement).style;
        vis[i] = st.visibility !== "hidden";
        if (!vis[i]) continue;
        topVisible = i;
        const m = /translate3d\(\s*[-\d.]+(?:px)?\s*,\s*(-?[\d.]+)px/.exec(st.transform);
        ty[i] = m ? parseFloat(m[1]) : 0;
        if (ty[i] > 0.01) rising = i;
      }
      if (topVisible < 0) return;
      const c = rising >= 0 ? rising - ty[rising] / H : topVisible;
      const dt = Math.min(deltaMs, 64) / 1000;
      const first = Number.isNaN(lastC);
      const moving = !first && Math.abs(c - lastC) > 1e-4;
      if (first) {
        // The menu opens on its floor as points; the wave waits for the window to be there.
        cur = Math.round(c);
        states.set(cur, { dev: 0, dir: 1, dur: WAVE_OPEN, hold: 0.14 });
      } else if (moving) {
        const d: 1 | -1 = c > lastC ? 1 : -1;
        const x = d > 0 ? Math.ceil(c - 1e-4) : Math.floor(c + 1e-4);
        if (x !== cur && x >= 0 && x < n) {
          cur = x;
          // A floor the camera had settled on and comes back to is still matter; any other one appears as points.
          if (!(x === settled && !states.has(x))) { if (!states.has(x)) states.set(x, { dev: 0, dir: d, dur: WAVE, hold: 0 }); }
        }
      }
      lastC = c;
      // A floor out of the window is matter again the next time it shows.
      states.forEach((_, i) => { if (!vis[i]) states.delete(i); });
      if (!states.size) {
        if (!moving && Math.abs(c - cur) < 0.01) settled = cur;
        clear();
        return;
      }

      const shown = parseFloat(win.style.opacity || "1") > 0.5;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      painted = true;
      states.forEach((s, i) => {
        const floor = floors[i] as HTMLElement;
        const field = fieldOf(floor);
        if (field === null) { states.delete(i); return; } // a picture that cannot be read: it is simply there
        const ready = field !== "wait";
        if (i === cur && ready && shown && Math.abs(c - i) < NEAR) {
          if (s.hold > 0) s.hold -= dt; else s.dev = Math.min(1, s.dev + dt / s.dur);
        } else if (i !== cur && s.dev > 0) {
          s.dev = Math.min(1, s.dev + dt / 0.2); // interrupted on its way: it finishes at once, under the floor leaving
        }
        if (s.dev >= 1) { states.delete(i); return; }
        ctx!.save();
        ctx!.beginPath();
        if (ty[i] > 0.01) {
          // The floor is travelling: its rect, with the top corners fenetre.ts gives it.
          const r = Math.min(28, 28 * Math.min(1, Math.max(0, (ty[i] / H) * 3)));
          ctx!.roundRect(0, ty[i], W, H - ty[i] + 1, [r, r, 0, 0]);
          ctx!.clip();
        } else if (rising > i) {
          // The floor is being covered or uncovered by the one above it: everything that floor does not hide.
          const r = Math.min(28, 28 * Math.min(1, Math.max(0, (ty[rising] / H) * 3)));
          ctx!.rect(0, 0, W, Math.min(H, ty[rising] + r));
          if (r > 0.5) ctx!.roundRect(0, ty[rising], W, r, [r, r, 0, 0]);
          ctx!.clip("evenodd");
        } else {
          ctx!.rect(0, 0, W, H);
          ctx!.clip();
        }
        paintPoints(ctx!, ready ? (field as PointsField) : null, { t: s.dev, dir: s.dir, oy: ty[i] > 0.01 ? ty[i] : 0, w: W, h: H });
        ctx!.restore();
      });
      if (!states.size) { if (!moving && Math.abs(c - cur) < 0.01) settled = cur; clear(); }
    };

    const stop = () => {
      cancelAnimationFrame(raf);
      if (running) gsap.ticker.remove(tick);
      running = false;
      states.clear();
      clear();
      fields = new WeakMap();
      recent = [];
      lastC = NaN; cur = -1; settled = -1;
    };
    const start = () => {
      stop();
      if (reduce.matches) return;
      win = document.querySelector<HTMLElement>(".mm-win");
      cam = win?.querySelector<HTMLElement>(".mm-win__cam") ?? null;
      if (!win || !cam || typeof CanvasRenderingContext2D === "undefined" || !("roundRect" in CanvasRenderingContext2D.prototype)) return;
      canvas = win.querySelector<HTMLCanvasElement>("canvas.mm-win__points");
      if (!canvas) {
        canvas = document.createElement("canvas");
        canvas.className = "mm-win__points";
        canvas.setAttribute("aria-hidden", "true");
        win.appendChild(canvas);
      }
      ctx = canvas.getContext("2d");
      if (!ctx) return;
      ro?.disconnect();
      ro?.observe(win);
      size();
      // After fenetre.ts has added its own ticker (it starts in the same task as mm:menu): we read what it wrote.
      raf = requestAnimationFrame(() => { size(); running = true; gsap.ticker.add(tick); });
    };

    const onMenu = (e: Event) => { if ((e as CustomEvent<{ open?: boolean }>).detail?.open) start(); else stop(); };
    const onMotion = () => { if (reduce.matches) stop(); };
    window.addEventListener("mm:menu", onMenu);
    reduce.addEventListener("change", onMotion);
    return () => {
      window.removeEventListener("mm:menu", onMenu);
      reduce.removeEventListener("change", onMotion);
      ro?.disconnect();
      stop();
      canvas?.remove();
    };
  }, []);

  return null;
}
