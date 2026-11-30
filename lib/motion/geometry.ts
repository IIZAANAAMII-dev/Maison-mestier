// Rect maths shared by the windows, docks and flights (direction §6.2). No DOM writes here.

type RectLike = { left: number; top: number; width: number; height: number };

const px = (n: number) => (Math.abs(n) < 0.005 ? "0" : n.toFixed(2)) + "px";

/**
 * A clip-path for a box that spans (0, 0) → (vw, vh) — a sticky or fixed full-viewport stage — that shows only
 * the rect r, with round corners: "inset(t r b l round R)". vw / vh default to the viewport.
 * Use it for windows that open or dock, and for sheets that grow out of a button.
 */
export function insetFromRect(r: RectLike, radius: number, vw?: number, vh?: number): string {
  const W = vw ?? (typeof window === "undefined" ? 0 : window.innerWidth);
  const H = vh ?? (typeof window === "undefined" ? 0 : window.innerHeight);
  const t = r.top, l = r.left, b = H - (r.top + r.height), rt = W - (r.left + r.width);
  return `inset(${px(t)} ${px(rt)} ${px(b)} ${px(l)} round ${px(Math.max(0, radius))})`;
}

/** Linear interpolation between two rects (t is usually already eased by the caller). */
export function lerpRect(a: RectLike, b: RectLike, t: number): DOMRect {
  const k = Math.min(1, Math.max(0, t));
  const m = (x: number, y: number) => x + (y - x) * k;
  return new DOMRect(m(a.left, b.left), m(a.top, b.top), m(a.width, b.width), m(a.height, b.height));
}

/** A rect relative to a box (e.g. a card inside a sticky stage that is not at 0, 0). */
export function relativeRect(r: RectLike, box: RectLike): DOMRect {
  return new DOMRect(r.left - box.left, r.top - box.top, r.width, r.height);
}

/** The full rect of a box of size w × h (the « plein cadre »). */
export const fullRect = (w: number, h: number) => new DOMRect(0, 0, w, h);

/** Scale and offset that cover-fit a w0 × h0 box into rect r (centred), for flights and docks. */
export function coverFit(w0: number, h0: number, r: RectLike) {
  const s = Math.max(r.width / Math.max(1, w0), r.height / Math.max(1, h0));
  return { scale: s, x: r.left + (r.width - w0 * s) / 2, y: r.top + (r.height - h0 * s) / 2 };
}
