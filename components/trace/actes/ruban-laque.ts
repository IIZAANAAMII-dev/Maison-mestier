/*
 * « Le ruban » de l'acte IV de l'accueil (Essentiels.tsx; the act V hem, actes/ourlet.ts, went with « La nuit tombe », 6 Dec): the portique's lacquered band
 * (components/trace/hero/stand-v4.ts: RIBBON, makeMaterials()), drawn in SVG with the light of its still drawing
 * (presentation/ruban-svg.ts: lit from the upper left, the coat's highlight, its champagne edges, a soft shadow on the
 * paper), but live: the caller gives its centreline, its width, its twist and its height above the paper at every
 * frame, so it unrolls, twists and folds with the scroll. No WebGL: it is the same in the world, in the fallback and
 * in reduced motion (one still pose), and it never needs a second canvas.
 *
 * A band is drawn as: two shadow layers on the paper, its lit face, its two champagne edges, a fishtail cut at its
 * end (the signet's « queue d'aronde ») if asked. The face's light runs along the band: while the band runs left to
 * right (the rising band, the hem, the signet's run) it is one gradient along x, stop by stop (no banding); where it
 * turns (the signet's fold) it is drawn face by face. The twist turns each face's normal: it darkens as it turns away,
 * flashes as it meets the highlight, and the band narrows to its edge. A fixed number of nodes is created once; a
 * frame only rewrites attributes, and only those that changed. No layout is read.
 */

const NS = "http://www.w3.org/2000/svg";
const node = <K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string | number> = {}) => {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
};

export type BandFrame = {
  /** samples used (≤ the capacity given to mountRuban) */
  n: number;
  /** centreline (px, the host's box) */
  x: Float32Array; y: Float32Array;
  /** half width (px) */
  hw: Float32Array;
  /** twist about the tangent (rad): 0 lies flat, face to the reader */
  tw: Float32Array;
  /** height above the paper (px): the shadow's offset */
  z: Float32Array;
  /** depth of the fishtail cut at the last sample (px, 0: a square end) */
  tail?: number;
  /** the light's sweep along the coat (0 → 1): the studio's reflection slides as the band moves */
  sheen?: number;
};

export function bandFrame(capacity: number): BandFrame {
  return {
    n: 0, x: new Float32Array(capacity), y: new Float32Array(capacity), hw: new Float32Array(capacity),
    tw: new Float32Array(capacity), z: new Float32Array(capacity), tail: 0, sheen: 0,
  };
}

/* The lacquer's tones (the still drawing's, with the coat's gloss), its champagne fillet, its shadow on the paper. */
const DARK = [74, 9, 5], MID = [160, 29, 17], LIGHT = [214, 80, 57], GLOSS = [244, 190, 162];
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const LEVELS = 120;
const FILLS = Array.from({ length: LEVELS + 1 }, (_, k) => {
  const t = (k / LEVELS) * 1.5;   // shade 0 → 1.5
  const c = t < .7 ? mix(DARK, MID, t / .7) : t < 1.15 ? mix(MID, LIGHT, (t - .7) / .45) : mix(LIGHT, GLOSS, Math.min(1, (t - 1.15) / .35));
  return `rgb(${c[0]} ${c[1]} ${c[2]})`;
});
const level = (s: number) => Math.max(0, Math.min(LEVELS, Math.round((s / 1.5) * LEVELS)));
const f1 = (v: number) => (Math.round(v * 10) / 10).toString();

// the light: from the upper left, toward the reader (the still drawing's); the eye looks straight down the z axis
const L = [-.4, -.62, .68];
const Ll = Math.hypot(L[0], L[1], L[2]);
const Lx = L[0] / Ll, Ly = L[1] / Ll, Lz = L[2] / Ll;
const Hl = Math.hypot(Lx, Ly, Lz + 1);
const Hx = Lx / Hl, Hy = Ly / Hl, Hz = (Lz + 1) / Hl;

let uid = 0;

export type Ruban = {
  readonly svg: SVGSVGElement;
  draw(b: BandFrame): void;
  hide(): void;
  dispose(): void;
};

/**
 * One lacquered band in `host` (an absolutely positioned box; the svg fills it, overflow visible). `capacity`: the
 * most samples a frame will use. `edge`: the champagne fillet's width (px).
 */
export function mountRuban(host: Element, capacity: number, o: { edge?: number; className?: string } = {}): Ruban {
  const id = "ruban-laque-" + (++uid);
  const svg = node("svg", { "aria-hidden": "true", focusable: "false", class: o.className ?? "ruban-laque" });
  svg.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none;visibility:hidden";
  const defs = node("defs");
  const grad = node("linearGradient", { id, gradientUnits: "userSpaceOnUse", x1: 0, y1: 0, x2: 1, y2: 0 });
  const stops = Array.from({ length: capacity }, () => grad.appendChild(node("stop", { offset: 0, "stop-color": FILLS[60] })));
  defs.append(grad);
  const shadowFar = node("polygon", { fill: "rgb(40 22 14 / .07)" });
  const shadowNear = node("polygon", { fill: "rgb(40 22 14 / .14)" });
  const base = node("polygon", { fill: FILLS[level(.75)] });
  const faces = node("g");
  const quads = Array.from({ length: capacity - 1 }, () => faces.appendChild(node("polygon", { visibility: "hidden" })));
  const edgeW = o.edge ?? 1;
  const edgeA = node("polyline", { fill: "none", stroke: "#DCC394", "stroke-width": edgeW, "stroke-linejoin": "round", opacity: .95 });
  const edgeB = node("polyline", { fill: "none", stroke: "#B99A6A", "stroke-width": edgeW, "stroke-linejoin": "round", opacity: .9 });
  svg.append(defs, shadowFar, shadowNear, base, faces, edgeA, edgeB);
  host.append(svg);

  const lx = new Float32Array(capacity), ly = new Float32Array(capacity), rx = new Float32Array(capacity), ry = new Float32Array(capacity);
  const shade = new Float32Array(capacity);
  const attrs = new Map<Element, Map<string, string>>();
  const put = (el: Element, name: string, value: string) => {
    let m = attrs.get(el);
    if (!m) attrs.set(el, m = new Map());
    if (m.get(name) === value) return;
    m.set(name, value);
    el.setAttribute(name, value);
  };
  let shown = false, facesOn = 0;

  return {
    svg,
    draw(b) {
      const n = Math.min(capacity, b.n);
      if (n < 2) { this.hide(); return; }
      const sheen = b.sheen ?? 0;
      let monotone = true;
      // the frames: tangent in the paper's plane, the band's width turned by its twist, its face's normal
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 1), c = Math.min(n - 1, i + 1);
        let tx = b.x[c] - b.x[a], ty = b.y[c] - b.y[a];
        const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
        // (one gradient along x only while every step runs mostly rightward)
        if (i > 0 && b.x[i] - b.x[i - 1] < .5 * Math.abs(b.y[i] - b.y[i - 1]) + .01) monotone = false;
        const bx = -ty, by = tx;                  // binormal (in the paper)
        const cw = Math.cos(b.tw[i]), sw = Math.sin(b.tw[i]);
        const h = b.hw[i];
        // the width as seen from above: it narrows as the band turns edge-on (never below a hair)
        const k = Math.sign(cw || 1) * Math.max(.06, Math.abs(cw)) * h;
        lx[i] = b.x[i] - bx * k; ly[i] = b.y[i] - by * k;
        rx[i] = b.x[i] + bx * k; ry[i] = b.y[i] + by * k;
        // face normal: (0,0,1) turned about the tangent; the reader sees whichever face looks at him
        let nx = -sw * bx, ny = -sw * by, nz = cw;
        if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const d = Math.max(0, nx * Lx + ny * Ly + nz * Lz);
        // the coat's highlight (Blinn), plus the studio's long reflection sliding along the band
        const sp = Math.pow(Math.max(0, nx * Hx + ny * Hy + nz * Hz), 48);
        const u = i / Math.max(1, n - 1);
        const streak = Math.exp(-Math.pow((u - sheen) * 6, 2)) * .32 * nz;
        shade[i] = Math.min(1.5, .3 + .6 * d + .85 * sp + streak);
      }
      // the fishtail: the end's two corners stay, its middle is cut back along the band
      const tail = Math.max(0, b.tail ?? 0);
      let left = "", right = "", notch = "";
      for (let i = 0; i < n; i++) left += f1(lx[i]) + "," + f1(ly[i]) + " ";
      for (let i = n - 1; i >= 0; i--) right += f1(rx[i]) + "," + f1(ry[i]) + " ";
      if (tail > .5) {
        const i = n - 1, j = Math.max(0, n - 2);
        let tx = b.x[i] - b.x[j], ty = b.y[i] - b.y[j];
        const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
        notch = f1(b.x[i] - tx * tail) + "," + f1(b.y[i] - ty * tail) + " ";
      }
      put(base, "points", left + notch + right);
      // shadows: the band's outline pushed away from the light by its height
      const offset = (g: number, grow: number) => {
        let s = "";
        const P = (x: number, y: number, z: number, cx: number, cy: number) => {
          s += f1(x + (x - cx) * grow + g * (.6 + z * .22)) + "," + f1(y + (y - cy) * grow + g * (.9 + z * .36)) + " ";
        };
        for (let i = 0; i < n; i++) P(lx[i], ly[i], b.z[i], b.x[i], b.y[i]);
        for (let i = n - 1; i >= 0; i--) P(rx[i], ry[i], b.z[i], b.x[i], b.y[i]);
        return s;
      };
      put(shadowFar, "points", offset(1.4, .1));
      put(shadowNear, "points", offset(1, .02));
      if (monotone) {
        // one face: the light as a gradient along x, a stop per sample
        const x0 = b.x[0], x1 = b.x[n - 1], span = Math.max(1, x1 - x0);
        put(grad, "x1", f1(x0)); put(grad, "x2", f1(x0 + span));
        for (let i = 0; i < capacity; i++) {
          const k = Math.min(i, n - 1);
          put(stops[i], "offset", ((b.x[k] - x0) / span).toFixed(4));
          put(stops[i], "stop-color", FILLS[level(shade[k])]);
        }
        put(base, "fill", `url(#${id})`);
        for (let i = 0; i < facesOn; i++) quads[i].setAttribute("visibility", "hidden");
        facesOn = 0;
      } else {
        // where it turns: face by face, over the base
        put(base, "fill", FILLS[level(.75)]);
        for (let i = 0; i < n - 1; i++) {
          // each face reaches over the next one: their antialiased seams never let the base show through
          const q = quads[i], j = Math.min(n - 1, i + 2);
          let p = `${f1(lx[i])},${f1(ly[i])} ${f1(lx[j])},${f1(ly[j])} `;
          if (j === n - 1 && notch) p += notch;
          p += `${f1(rx[j])},${f1(ry[j])} ${f1(rx[i])},${f1(ry[i])}`;
          put(q, "points", p);
          put(q, "fill", FILLS[level((shade[i] + shade[j]) / 2)]);
          if (i >= facesOn) q.removeAttribute("visibility");
        }
        for (let i = n - 1; i < facesOn; i++) quads[i].setAttribute("visibility", "hidden");
        facesOn = n - 1;
      }
      // the champagne edges (the far one in its shade)
      put(edgeA, "points", left.trim());
      put(edgeB, "points", right.trim());
      if (!shown) { shown = true; svg.style.visibility = "visible"; }
    },
    hide() {
      if (!shown) return;
      shown = false;
      svg.style.visibility = "hidden";
    },
    dispose() { svg.remove(); attrs.clear(); },
  };
}
