/*
 * « Du papier à l'écran » on phones (Gallery.tsx): L'empreinte's print leaves the room, slips under the edge of the
 * white sheet that rises over the night (offre.css: the numérique's rounded top), and comes out in the boutique
 * screen as its picture, which it fills from the top as it lands. It is seen through two windows only: the night
 * above the sheet's edge (the print, with its rounded corners), and the screen's picture (the screen's own image,
 * the same card photographed for the shop, so the landing frame is the picture itself: no swap). Between them it
 * passes under the sheet: it never lies over the title or the copy, and it never thins into grains.
 *
 * The scroll is the playhead (through the caller's ease): a reverse replays the same positions. One fixed layer
 * (.mm-flight, so the page's own transitions carry it); clip-paths and transforms only; no WebGL (a newly exposed
 * canvas can paint transparent in WebKit). Each frame reads three boxes, then writes.
 */

import { coverFit, insetFromRect, lerpRect } from "../../../lib/motion";

export type VolEcran = { set(p: number): void; kill(): void };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * `from`: the room's last frame (its print flies; the frame is hidden while it does). `to`: the screen's picture.
 * `edge`: the sheet's top edge in the viewport (px): the night window ends there. `radius`: [the frame's, the
 * picture's]. Returns null while the print is not decoded.
 */
export function volEcran(from: HTMLElement, to: HTMLElement, edge: () => number, o: {
  radius: [number, number]; ease: (t: number) => number; onLand?: () => void; onLeave?: () => void;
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
    const [w, h] = base(img);
    pic.style.width = w + "px";
    pic.style.height = h + "px";
    card.append(pic);
    win.append(card);
    host.append(win);
    return { win, card, pic, w, h, shown: true, clip: "", cardClip: "", tf: "" };
  });
  document.body.append(host);

  let flying = false, landed = false;
  const show = (pane: typeof panes[number], on: boolean) => {
    if (pane.shown === on) return;
    pane.shown = on;
    pane.win.style.visibility = on ? "" : "hidden";
  };

  const set = (p: number) => {
    const v = clamp01(p);
    if (v <= 0) {
      if (flying) { flying = false; host.style.visibility = "hidden"; from.style.removeProperty("visibility"); }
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
    // read
    const e = o.ease(v);
    const src = from.getBoundingClientRect();   // (a hidden frame keeps its box)
    const dst = to.getBoundingClientRect();
    const E = edge();
    const W = window.innerWidth, H = window.innerHeight;
    const r = lerpRect(src, dst, e);
    const night = Math.min(H, Math.max(0, E));
    const seen = [
      r.top < night,
      r.bottom > dst.top && r.top < dst.bottom && r.right > dst.left && r.left < dst.right,
    ];
    // the night: the print, its corners rounded, cut straight by the sheet's edge. The screen: its picture, its
    // leading edge straight (the screen fills from the top), inside the picture's own rounded box.
    const clips = [`inset(0px 0px ${(H - night).toFixed(1)}px 0px)`, insetFromRect(dst, o.radius[1], W, H)];
    const cardClips = [insetFromRect(r, o.radius[0] + (o.radius[1] - o.radius[0]) * e, W, H), insetFromRect(r, 0, W, H)];
    // write
    panes.forEach((pane, i) => {
      show(pane, seen[i]);
      if (!seen[i]) return;
      const fit = coverFit(pane.w, pane.h, r);
      const tf = `translate3d(${fit.x.toFixed(2)}px, ${fit.y.toFixed(2)}px, 0) scale(${fit.scale.toFixed(5)})`;
      if (pane.clip !== clips[i]) { pane.clip = clips[i]; pane.win.style.clipPath = clips[i]; }
      if (pane.cardClip !== cardClips[i]) { pane.cardClip = cardClips[i]; pane.card.style.clipPath = cardClips[i]; }
      if (pane.tf !== tf) { pane.tf = tf; pane.pic.style.transform = tf; }
    });
    if (!flying) { flying = true; host.style.visibility = "visible"; from.style.visibility = "hidden"; }
  };

  return {
    set,
    kill() { host.remove(); from.style.removeProperty("visibility"); },
  };
}
