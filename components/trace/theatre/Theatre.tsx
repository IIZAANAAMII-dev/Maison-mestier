"use client";

import { useRef, type CSSProperties, type ReactNode } from "react";
import { TextLink } from "../../global/ui";
import { MQ, ScrollTrigger, useMotion } from "../../../lib/motion";
import type { Tirage } from "./tirages";
import "./theatre.css";

/** The frame's drawn width (theatre.css: up to 78svh × its ratio beside the caption; the whole column below 1024 px):
 *  the 1280 / 1920 variants of the landscape masters (tirages.ts) on 1x screens, the 2560 master only on wide 2x ones. */
const TH_SIZES = "(min-width: 1024px) 64vw, 92vw";

/*
 * « La salle » — one photograph at a time, in a real perspective (home « Études de création », /recherches/).
 *   Scene    A sticky stage on native scroll (no snap, no scroll hijack). Each print stands in a dark room on its
 *            own spike mark: a hairline on the floor with a Cachet tick, drawn in 2D with the very perspective the
 *            CSS 3D prints use (3D meeting 2D). Scrolling is a slow dolly: the held print is flown up and out over
 *            the lens while the next one comes forward out of the dark, along its floor line, to its mark.
 *   Rhythm   hold → move → hold. A print is still for about half a screen of scroll before anything moves; only
 *            the held print shows its quiet line (count, name, one sentence of its own text, « Voir l’étude »).
 *            During a move there is no copy: one movement at a time.
 *   Wide     (≥ 1024 px and landscape) prints alternate left / right, the line on the other side, bottom-aligned.
 *   Stacked  (phones, upright tablets) prints are centred, the line under them; shorter holds, a shallower room.
 *   Pointer  fine pointers only: the held print leans ≤ 1.6°, its photograph drifts ≤ 8 px against it.
 *   Static   no script, reduced motion or a window under 501 px tall: the same prints in flow, one per screen.
 *   First    where it will arm, theatre.css paints the scene’s first frame before the script: hydration moves nothing.
 *   Keys     every « Voir l’étude » stays in the tab order; focusing one brings its print onto the stage.
 *   Relay    with `relais`, the first frame carries [data-relais-cible]: the home's « Nos essentiels » flies the
 *            same photograph into it (Essentiels.tsx) at the same 1.12 zoom, then hands over.
 */

// theatre.css « Before the script » repeats ARMED, WIDE and TUNE’s run for the first paint: change them together.
const ARMED = "(prefers-reduced-motion: no-preference) and (min-height: 501px)";
const WIDE = "(min-width: 1024px) and (min-aspect-ratio: 1/1)";

type Tune = { hold: number; move: number; depth: number; persp: number; oy: number; lift: number; near: number; tilt: number; drift: number };
// hold / move in stage heights of scroll; depth, near and persp in px; oy: eye level (fraction of the stage)
const TUNE: Record<"wide" | "stacked", Tune> = {
  wide: { hold: .6, move: 1, depth: 1200, persp: 1100, oy: .42, lift: 1, near: 140, tilt: 6, drift: 4 },
  stacked: { hold: .46, move: .86, depth: 820, persp: 850, oy: .34, lift: 1.05, near: 80, tilt: 4, drift: 3 },
};
const ZOOM = 1.12;   // the photograph inside its frame (the relay lands at the same zoom)
const HAIR = .004;   // hysteresis of a line's turn, in moves (≈ 2 px of a phone's scroll)
const GAP = 48;      // a line never lights closer than this under a print that is not its own (px; its own sits 24 px)

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (t: number) => { const v = clamp01(t); return v * v * (3 - 2 * v); };
type Styled = Element & { style: CSSStyleDeclaration };

export default function Theatre({ tirages, head, nameAs: Name = "h3", relais = false, lamp = true, eager = false, action = "Voir l’étude", className }: {
  tirages: Tirage[];
  /** The room's running header (home: the section's h2), shown top-left on the stage. */
  head?: ReactNode;
  nameAs?: "h2" | "h3";
  relais?: boolean;
  lamp?: boolean;
  eager?: boolean;
  action?: string;
  className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const n = tirages.length;

  useMotion(root, ({ mm, scope }) => {
    mm.add({ armed: ARMED, wide: WIDE, fine: MQ.fine }, ctx => {
      const { armed, wide, fine } = ctx.conditions as { armed: boolean; wide: boolean; fine: boolean };
      if (!armed || !n) return;
      const T = wide ? TUNE.wide : TUNE.stacked;
      const track = scope.querySelector<HTMLElement>(".th-track")!;
      const stage = scope.querySelector<HTMLElement>(".th-stage")!;
      const rails = scope.querySelector<SVGSVGElement>(".th-rails")!;
      const railPath = rails.querySelector("path")!;
      const railFade = rails.querySelector("linearGradient")!;
      const lampEl = scope.querySelector<HTMLElement>(".th-lamp");
      const items = Array.from(scope.querySelectorAll<HTMLElement>(".th-item")).map((li, k) => ({
        li,
        print: li.querySelector<HTMLElement>(".th-print")!,
        img: li.querySelector<HTMLElement>(".th-img")!,
        veil: li.querySelector<HTMLElement>(".th-veil")!,
        spot: li.querySelector<HTMLElement>(".th-spot")!,
        cap: li.querySelector<HTMLElement>(".th-cap")!,
        mark: scope.querySelector<HTMLElement>(`.th-mark[data-k="${k}"]`)!,
        x: 0, w: 0, h: 0, bottom: 0, on: false,
        capTop: 0, capL: 0, capR: 0, clear: 0,
      }));
      const seg = T.hold + T.move;
      const run = n * T.hold + (n - 1) * T.move;

      // Every inline style this scene writes goes through here: identical values are never written twice.
      const memo = new Map<Styled, Map<string, string>>();
      const put = (el: Styled, prop: string, value: string) => {
        let m = memo.get(el);
        if (!m) memo.set(el, m = new Map());
        if (m.get(prop) === value) return;
        m.set(prop, value);
        el.style.setProperty(prop, value);
      };

      scope.setAttribute("data-scene", "");
      scope.style.setProperty("--th-run", run.toFixed(3));
      scope.dataset.chapterHold = String(T.hold / run);
      scope.dataset.chapterStep = String(seg / run);
      scope.style.setProperty("--th-persp", T.persp + "px");
      scope.style.setProperty("--th-oy", (T.oy * 100).toFixed(2) + "%");

      let W = 1, H = 1, VX = .5, VY = .4;
      const f = (z: number) => T.persp / (T.persp + z);
      const layout = () => {
        W = stage.clientWidth || 1; H = stage.clientHeight || 1; VX = W / 2; VY = T.oy * H;
        for (const it of items) {
          const p = it.print;   // offsets ignore transforms: the print's place on its mark
          it.w = p.offsetWidth; it.h = p.offsetHeight; it.x = p.offsetLeft + it.w / 2; it.bottom = p.offsetTop + it.h;
          const cp = it.cap;    // the line's resting box (its offsets ignore the 14 px it waits lower)
          it.capTop = cp.offsetTop; it.capL = cp.offsetLeft; it.capR = cp.offsetLeft + cp.offsetWidth;
        }
        // How far each print must have flown before the next line may light: its foot, projected like the print
        // itself (rotated about its top edge, then the item's perspective), GAP above that line's box, or no longer
        // over it at all. On a desk the next line waits where the leaving print flies out, so this depends on the
        // screen's shape (7 Dec. 2026: a fixed share left a 4:3 screen's line 18 % under the leaving print).
        items.forEach((it, k) => {
          const next = items[k + 1];
          it.clear = 1;
          if (!next) return;
          for (let i = 0; i <= 200; i++) {
            const d = i / 200, rx = d * T.tilt * Math.PI / 180;
            const s = T.persp / (T.persp - d * T.near - it.h * Math.sin(rx));
            const foot = VY + (it.bottom - it.h * (1 - Math.cos(rx)) - d * T.lift * H - VY) * s;
            const l = VX + (it.x - it.w / 2 - VX) * s, r = VX + (it.x + it.w / 2 - VX) * s;
            if (foot <= next.capTop - GAP || r <= next.capL || l >= next.capR) { it.clear = d; return; }
          }
        });
        // The floor's rails: world lines parallel to the dolly, projected with the prints' own perspective.
        const yb = items[0].bottom, fb = (H - VY) / Math.max(1, yb - VY), far = f(T.depth * 2.6);
        const yFar = VY + (yb - VY) * far, step = W / 7;
        let d = "";
        for (let i = -5; i <= 5; i++) {
          const X = i * step;
          d += `M${(VX + X * fb).toFixed(1)} ${H.toFixed(1)}L${(VX + X * far).toFixed(1)} ${yFar.toFixed(1)}`;
        }
        rails.setAttribute("viewBox", `0 0 ${W.toFixed(0)} ${H.toFixed(0)}`);
        railPath.setAttribute("d", d);
        railFade.setAttribute("y1", yFar.toFixed(1));
        railFade.setAttribute("y2", H.toFixed(1));
      };

      let u = 0, held = -2, ax = 0, ay = 0, tx = 0, ty = 0, engaged = false;
      const camera = () => {
        const y = u * run;
        const k = Math.min(n - 1, Math.floor(y / seg));
        const r = y - k * seg;
        return k >= n - 1 || r <= T.hold ? k : k + smooth((r - T.hold) / T.move);
      };
      const paint = () => {
        const c = camera();
        const k0 = Math.round(c);
        const at = Math.abs(c - k0) < .004 ? k0 : -1;
        if (at !== held) {
          held = at;
          if (at >= 0) scope.setAttribute("data-at", String(at)); else scope.removeAttribute("data-at");
        }
        // the last print settles to its plain crop during its hold (what leaves the room is the whole picture)
        const settle = smooth((u * run - (n - 1) * seg) / T.hold);
        const pointer = fine && engaged;
        items.forEach((it, k) => {
          const d = c - k;
          let y = 0, z = 0, rx = 0, op = 1, veil = 0, mark = 0, markZ = 0;
          if (d < 0) {          // coming forward out of the dark, along its floor line
            const a = -d;
            z = -a * T.depth;
            veil = smooth((a - .08) / .8);
            markZ = a * T.depth;
            mark = 1 - smooth((a - .55) / .45);
          } else {              // flown up and out over the lens; its mark stays on the floor and fades
            y = -d * T.lift * H;
            z = d * T.near;
            rx = d * T.tilt;
            op = 1 - smooth((d - .45) / .45);
            mark = 1 - smooth(d / .5);
          }
          const lean = pointer ? Math.max(0, 1 - Math.abs(d) * 5) : 0;
          const zoom = k === n - 1 ? ZOOM - (ZOOM - 1) * settle : ZOOM;
          const give = (zoom - 1) / (ZOOM - 1);   // how much room the zoom leaves for a drift
          const visible = d > -1.02 && d < .995 && veil < .996 && op > .004;
          put(it.li, "z-index", String(100 + Math.round(d * 40)));
          put(it.print, "visibility", visible ? "visible" : "hidden");
          if (visible) {
            put(it.print, "transform", `translate3d(0px,${y.toFixed(1)}px,${z.toFixed(1)}px) rotateX(${(rx - ay * 1.1 * lean).toFixed(3)}deg) rotateY(${(ax * 1.6 * lean).toFixed(3)}deg)`);
            put(it.print, "opacity", op.toFixed(3));
            put(it.veil, "opacity", veil.toFixed(3));
            put(it.spot, "opacity", ((1 - veil) * op).toFixed(3));
            const sx = -ax * 8 * lean * give, sy = (d * T.drift / 100 * it.h - ay * 6 * lean) * give;
            put(it.img, "transform", `translate3d(${sx.toFixed(2)}px,${sy.toFixed(2)}px,0) scale(${zoom.toFixed(4)})`);
          }
          const s = f(markZ);
          const mw = it.w * s;
          put(it.mark, "opacity", mark.toFixed(3));
          if (mark > .002) put(it.mark, "transform", `translate3d(${(VX + (it.x - VX) * s - mw / 2).toFixed(1)}px,${(VY + (it.bottom - VY) * s).toFixed(1)}px,0) scaleX(${(mw / W).toFixed(4)})`);
          // A print keeps its line until the next one comes near the line's place (a fifth of the move), and the next
          // print's line comes once the leaving print has cleared that line's box (`clear`, measured in layout()): never
          // two names, never a name under the wrong picture. (6 Dec. 2026, night, the jury: the line left as soon as
          // its print moved and came back once the next had settled, so a growing print had no name for the whole
          // move, three stops out of six on a desk. Handing over halfway put « Le portique » under L'entracte's picture
          // on a phone.) On 7 Dec.: on a phone the line sits under the prints and the leaving one rises away from it,
          // so the next line comes at once (it rises after the leaving one has gone, theatre.css); on a desk the
          // leaving print clears the next line's box between .3 and .4 of the move, by the screen's shape. The old
          // fixed .42 left 100–135 px of scroll with no name at all, where a flick could come to rest. A hair of
          // hysteresis: a scroll resting on the turn does not make it flicker.
          const hi = .22, lo = Math.max(hi, k ? items[k - 1].clear : 0) - 1;
          const on = it.on ? d > lo - HAIR && d < hi + HAIR : d > lo + HAIR && d < hi - HAIR;
          if (on !== it.on) { it.on = on; it.cap.toggleAttribute("data-on", on); }
        });
        if (pointer || ax || ay) {
          put(rails, "transform", `translate3d(${(-ax * 6).toFixed(2)}px,0,0)`);
          if (lampEl) put(lampEl, "transform", `translate3d(${(ax * 14).toFixed(2)}px,${(ay * 8).toFixed(2)}px,0)`);
        }
      };

      const st = ScrollTrigger.create({
        trigger: track, start: "top top", end: "bottom bottom", invalidateOnRefresh: true,
        onUpdate: self => { u = self.progress; paint(); },
        onToggle: self => { engaged = self.isActive; paint(); },
        onRefresh: self => { layout(); u = self.progress; engaged = self.isActive; paint(); },
      });
      layout(); u = st.progress; engaged = st.isActive; paint();

      // The pointer, eased toward its target; nothing runs while it rests.
      let raf = 0;
      const loop = () => {
        raf = 0;
        ax += (tx - ax) * .085; ay += (ty - ay) * .085;
        if (Math.abs(tx - ax) < .001 && Math.abs(ty - ay) < .001) { ax = tx; ay = ty; }
        paint();
        if (ax !== tx || ay !== ty) raf = requestAnimationFrame(loop);
      };
      const onPointer = (e: PointerEvent) => {
        if (!engaged) { if (tx || ty) { tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(loop); } return; }
        tx = (e.clientX / Math.max(1, innerWidth) - .5) * 2; ty = (e.clientY / Math.max(1, innerHeight) - .5) * 2;
        if (!raf) raf = requestAnimationFrame(loop);
      };
      if (fine) window.addEventListener("pointermove", onPointer, { passive: true });

      // Keyboard: a focused « Voir l’étude » brings its own print onto the stage (an instant jump, no animation).
      const onFocus = (e: FocusEvent) => {
        const cap = (e.target as Element | null)?.closest?.(".th-cap");
        const k = cap ? items.findIndex(it => it.cap === cap) : -1;
        if (k < 0 || k === held) return;
        const top = st.start + (k * seg + T.hold * .5) / run * (st.end - st.start);
        window.scrollTo({ top, behavior: "instant" });
      };
      scope.addEventListener("focusin", onFocus);

      return () => {
        st.kill(); cancelAnimationFrame(raf);
        window.removeEventListener("pointermove", onPointer);
        scope.removeEventListener("focusin", onFocus);
        scope.removeAttribute("data-scene"); scope.removeAttribute("data-at");
        delete scope.dataset.chapterHold; delete scope.dataset.chapterStep;
        for (const name of ["--th-run", "--th-persp", "--th-oy"]) scope.style.removeProperty(name);
        memo.forEach((props, el) => props.forEach((_, prop) => el.style.removeProperty(prop)));
        items.forEach(it => it.cap.removeAttribute("data-on"));
        railPath.setAttribute("d", "");
      };
    });
  }, [n]);

  return <div ref={root} className={["th", className].filter(Boolean).join(" ")} style={{ "--th-n": n } as CSSProperties}>
    <div className="th-track">
      <div className="th-stage">
        <div className="th-room" aria-hidden="true">
          {lamp && <span className="th-lamp"/>}
          <svg className="th-rails" preserveAspectRatio="none" focusable="false">
            <defs>
              <linearGradient id="th-rail-fade" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#F3EEE6" stopOpacity="0"/>
                <stop offset=".62" stopColor="#F3EEE6" stopOpacity=".07"/>
                <stop offset="1" stopColor="#F3EEE6" stopOpacity=".025"/>
              </linearGradient>
            </defs>
            <path d="" fill="none" stroke="url(#th-rail-fade)" strokeWidth="1"/>
          </svg>
          {tirages.map((t, k) => <i key={t.slug} className="th-mark" data-k={k}><b/></i>)}
        </div>
        {head && <div className="th-head">{head}</div>}
        <ol className="th-list" role="list">
          {tirages.map((t, k) => {
            const id = "th-" + t.slug;
            const first = eager && k === 0;
            return <li key={t.slug} className="th-item" data-k={k} data-side={k % 2 ? "r" : "l"}
              style={{ "--ar": (t.l.w / t.l.h).toFixed(4), "--ar-css": `${t.l.w} / ${t.l.h}` } as CSSProperties}>
              <figure className="th-print">
                <span className="th-spot" aria-hidden="true"/>
                <div className="th-frame" data-shared={"tirage-" + t.slug} {...(relais && k === 0 ? { "data-relais-cible": "" } : {})}>
                  <picture>
                    <source media="(max-width: 767px)" type="image/avif" srcSet={t.p.avif}/>
                    <source media="(max-width: 767px)" srcSet={t.p.webp}/>
                    <source type="image/avif" srcSet={t.l.set?.avif ?? t.l.avif} sizes={t.l.set ? TH_SIZES : undefined}/>
                    <img className="th-img" src={t.l.webp} srcSet={t.l.set?.webp} sizes={t.l.set ? TH_SIZES : undefined} alt={t.alt} width={t.l.w} height={t.l.h} draggable={false}
                      loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : undefined} decoding="async"/>
                  </picture>
                  <span className="th-veil" aria-hidden="true"/>
                  <a className="th-hit" href={t.href} tabIndex={-1} aria-hidden="true" data-cursor-label={action}/>
                </div>
              </figure>
              <div className="th-cap">
                <p className="t-caption th-count">Étude {k + 1} sur {n}</p>
                <Name className="th-name" id={id} data-shared-title={"tirage-" + t.slug}>{t.name}</Name>
                <p className="t-caption th-matter">{t.discipline}<span aria-hidden="true"> · </span>{t.material}</p>
                <p className="th-line">{t.line}</p>
                <p className="th-go"><TextLink kind="go" href={t.href} aria-describedby={id}>{action}</TextLink></p>
              </div>
            </li>;
          })}
        </ol>
      </div>
    </div>
  </div>;
}
