/*
 * « Du papier à l'écran » on phones (Gallery.tsx): L'empreinte's print leaves the room, slips under the edge of the
 * white sheet that rises over the night (offre.css: the numérique's rounded top), and comes out in the boutique
 * screen as its picture, which it fills from the top as it lands. It is seen through two windows only: the night
 * above the sheet's edge (the print, with its rounded corners), and the screen's picture (the screen's own image,
 * the same card photographed for the shop, so the landing frame is the picture itself: no swap). Between them it
 * passes under the sheet: it never lies over the title or the copy, and it never thins into grains.
 *
 * The scroll is the playhead (through the caller's ease): a reverse replays the same positions. One layer laid in the
 * page over the print's way, from its frame to the screen (7 Dec, « le scroll en mobile fait bouger les animations »):
 * a phone scrolls it in the very frame it scrolls the sheet and the screen, so its two windows hold the sheet's edge
 * and the screen's picture under the thumb (a fixed layer redrawn by script trailed them by a frame or more: the print
 * stood over the sheet's edge, the screen's picture slid). The scripts draw only the print's own way between them,
 * and where the browser ties animations to the scroll its fall is a native path as well (lib/motion/scroll-shift.ts;
 * the scripts keep its size, its corners and its crop). Clip-paths and transforms only; no WebGL (a newly exposed
 * canvas can paint transparent in WebKit). Each frame reads three boxes and the scroll, then writes.
 *
 * Made ahead (7 Dec, night, « le scroll de l'empreinte vers du papier à l'écran, l'animation bug un peu sur mobile »):
 * made on the pass's first frame, the layer and its native fall (a new path is a new @keyframes rule: a style pass
 * over the whole page) held that frame 24–48 ms on a phone (CPU ×4), and again each time the pass was entered from
 * above, since it was let go at its start. The caller makes it in a quiet moment as the room nears and keeps it while
 * the room is near; `prime()` lays the layer and its fall where the boxes are then, without showing anything. (The
 * room's plate may still be held at the top then, sticky: the pass's first frame lays the fall again where the plate
 * really is, which only moves its ends: the path's rule stays.)
 */

import { coverFit, insetFromRect, lerpRect } from "../../../lib/motion";
import {
  checkScrollShift, clearScrollShift, onScrollShiftLost, scrollShiftOk, setScrollShift, shiftAt, type ScrollShift,
} from "../../../lib/motion/scroll-shift";

export type VolEcran = { set(p: number): void; prime(): void; kill(): void };

type Box = { left: number; top: number; width: number; height: number };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** The native fall's steps: a path through the eased fall, under a pixel from its curve on a phone's way. */
const STEPS = 48;
const near = (a: number, b: number) => Math.abs(a - b) < 1.5;

/**
 * `from`: the room's last frame (its print flies; the frame is hidden while it does). `to`: the screen's picture.
 * `edge`: the sheet's top edge in the viewport (px): the night window ends there. `radius`: [the frame's, the
 * picture's]. `span`: the scrolls (px) where the progress is 0 and 1, linear between, when the caller knows them: the
 * fall is then native where it can be. Returns null while the print is not decoded.
 */
export function volEcran(from: HTMLElement, to: HTMLElement, edge: () => number, o: {
  radius: [number, number]; ease: (t: number) => number; onLand?: () => void; onLeave?: () => void;
  span?: () => readonly [number, number] | null;
}): VolEcran | null {
  const print = from.querySelector("img");
  if (!print?.naturalWidth) return null;
  // the screen shows its own picture (when it is decoded; the print's otherwise)
  const screenImg = to instanceof HTMLImageElement && to.naturalWidth ? to : print;
  const host = document.createElement("div");
  host.className = "mm-flight mm-vol";
  host.setAttribute("aria-hidden", "true");
  host.style.visibility = "hidden";
  const box = from.getBoundingClientRect();
  // each picture at its natural aspect, covering the frame at the start: one uniform scale per frame (cover-fit)
  const base = (img: HTMLImageElement) => {
    const a = img.naturalWidth / img.naturalHeight;
    return box.width / box.height > a ? [box.width, box.width / a] : [box.height * a, box.height];
  };
  const panes = ([["nuit", print], ["ecran", screenImg]] as const).map(([name, img]) => {
    const win = document.createElement("div");
    win.className = "mm-vol__fenetre";
    win.dataset.fenetre = name;
    const card = document.createElement("div");
    card.className = "mm-vol__tirage";
    const pic = document.createElement("img");
    pic.src = img.currentSrc || img.src;
    pic.alt = "";
    pic.decoding = "sync";
    // (decoded now, off the main thread: the pass's first frame finds it ready)
    pic.decode?.().catch(() => {});
    const [w, h] = base(img);
    pic.style.width = w + "px";
    pic.style.height = h + "px";
    card.append(pic);
    win.append(card);
    host.append(win);
    return { win, card, pic, w, h, clip: "", cardClip: "", tf: "" };
  });
  document.body.append(host);
  // where the layer's top lands in the page at top: 0 (its containing block may not start at the page's top)
  const origin = host.getBoundingClientRect().top + window.scrollY;

  // the layer in the page (px): from the frame's top to the screen's foot, with a margin
  let top = NaN, height = 0;
  const place = (s: Box, d: Box) => {
    const t = Math.floor(Math.min(s.top, d.top) - 8), b = Math.ceil(Math.max(s.top + s.height, d.top + d.height) + 8);
    if (t === top && b - t === height) return;
    top = t;
    height = b - t;
    host.style.top = (t - origin).toFixed(0) + "px";
    host.style.height = height + "px";
  };

  // the native fall (both cards on one path: the print's top from its frame's to the screen's, eased), or null
  let fall: ScrollShift | null = null;
  let fallCheck: (() => void) | null = null;
  let fallFrom = NaN, fallTo = NaN, fallDrop = NaN;
  const dropFall = () => {
    fallCheck?.();
    fallCheck = null;
    fall = null;
    fallFrom = fallTo = fallDrop = NaN;
    panes.forEach(pane => clearScrollShift(pane.card));
  };
  // the fall's shape: the share of the eased way done at each step. The same at every remake (only the range and the
  // drop change then: a few properties of the two cards, no new rule; lib/motion/scroll-shift.ts)
  const e0 = o.ease(0), e1 = o.ease(1) - e0;
  const path = Array.from({ length: STEPS - 1 }, (_, k) => e1 ? (o.ease((k + 1) / STEPS) - e0) / e1 : (k + 1) / STEPS);
  const ensureFall = (s: Box, d: Box) => {
    const span = o.span?.() ?? null;
    if (!span || !(span[1] > span[0] + 1) || !scrollShiftOk()) { if (fall) dropFall(); return; }
    const drop = d.top - s.top;
    if (fall && near(span[0], fallFrom) && near(span[1], fallTo) && near(drop, fallDrop)) return;
    const next: ScrollShift = { from: span[0], to: span[1], a: 0, b: drop * e1, path, fill: "both" };
    if (!panes.every(pane => setScrollShift(pane.card, next))) { dropFall(); return; }
    fall = next;
    fallFrom = span[0]; fallTo = span[1]; fallDrop = drop;
    fallCheck?.();
    fallCheck = checkScrollShift(panes[0].card, () => fall);
  };

  // read: the boxes in the page's own coordinates (their viewport box plus the scroll, both of this frame)
  const read = () => {
    const sy = window.scrollY;
    const sr = from.getBoundingClientRect();   // (a hidden frame keeps its box)
    const dr = to.getBoundingClientRect();
    const s: Box = { left: sr.left, top: sr.top + sy, width: sr.width, height: sr.height };
    const d: Box = { left: dr.left, top: dr.top + sy, width: dr.width, height: dr.height };
    return { sy, s, d };
  };

  let flying = false, landed = false, lastP = 0;
  const set = (p: number) => {
    lastP = p;
    const v = clamp01(p);
    if (v <= 0) {
      // (from the landing too: a jump from below the pass to above it, the layer being kept, must give the room its
      // photograph back)
      if (flying || landed) { host.style.visibility = "hidden"; from.style.removeProperty("visibility"); }
      flying = false;
      if (landed) { landed = false; o.onLeave?.(); }
      return;
    }
    if (v >= 1) {
      if (!landed) { landed = true; o.onLand?.(); }
      flying = false;
      host.style.visibility = "hidden";
      from.style.visibility = "hidden";
      return;
    }
    if (landed) { landed = false; o.onLeave?.(); }
    const { sy, s, d } = read();
    const E = edge() + sy;
    const W = document.documentElement.clientWidth || window.innerWidth;
    // write
    place(s, d);
    ensureFall(s, d);
    const e = o.ease(v);
    const r = lerpRect(s, d, e);
    // the print in its card's own frame: the layer's, less the fall the browser gives the card at this scroll
    const lift = fall ? shiftAt(fall, sy) : 0;
    const local: Box = { left: r.left, top: r.top - top - lift, width: r.width, height: r.height };
    // the night: above the sheet's edge. The screen: its picture's own rounded box. (Both still in the page.)
    const clips = [
      `inset(0px 0px ${(height - (E - top)).toFixed(1)}px 0px)`,
      insetFromRect({ left: d.left, top: d.top - top, width: d.width, height: d.height }, o.radius[1], W, height),
    ];
    // the print: its corners rounded on the night; its leading edge straight in the screen (it fills from the top)
    const cardClips = [
      insetFromRect(local, o.radius[0] + (o.radius[1] - o.radius[0]) * e, W, height),
      insetFromRect(local, 0, W, height),
    ];
    panes.forEach((pane, i) => {
      const fit = coverFit(pane.w, pane.h, local);
      const tf = `translate3d(${fit.x.toFixed(2)}px, ${fit.y.toFixed(2)}px, 0) scale(${fit.scale.toFixed(5)})`;
      if (pane.clip !== clips[i]) { pane.clip = clips[i]; pane.win.style.clipPath = clips[i]; }
      if (pane.cardClip !== cardClips[i]) { pane.cardClip = cardClips[i]; pane.card.style.clipPath = cardClips[i]; }
      if (pane.tf !== tf) { pane.tf = tf; pane.pic.style.transform = tf; }
    });
    if (!flying) { flying = true; host.style.visibility = "visible"; from.style.visibility = "hidden"; }
  };
  // a native fall found misplaced: the scripts draw the whole way again, from this frame
  const offLost = onScrollShiftLost(() => {
    fallCheck = null;
    fall = null;
    fallFrom = fallTo = fallDrop = NaN;
    if (flying) set(lastP);
  });

  return {
    set,
    prime() { const { s, d } = read(); place(s, d); ensureFall(s, d); },
    kill() { offLost(); dropFall(); host.remove(); from.style.removeProperty("visibility"); },
  };
}
