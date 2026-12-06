import { LOGO_M_BOX, LOGO_M_PATH, LOGO_M_TRAIT } from "../../graphics/paths";

/*
 * The ribbon's route on « La Maison » (Presentation.tsx): one continuous lacquered band, laced through the sheet.
 * Where it is in the open it lies on the paper (z > 0, px toward the reader); between two passages it slips under the
 * sheet through a slit (z < 0, hidden), so that it never covers a line of text. All coordinates are CSS px of the
 * sheet (x right, y down, z toward the reader), measured from the layout (never guessed), so the same route serves the
 * live ribbon (ruban-gl.ts), its still drawing (ruban-svg.ts) and every width of screen.
 *
 * Passages, in the order of the Trello « Accueil »:
 *  01  it falls from the stand onto the sheet (the head unrolls from the top edge), twists down the gutter, slips under
 *      the founder's card (the card lies on it) and comes out as the sheet's bookmark down the margin;
 *  02  round each atelier's picture it takes the shape of the trade: the stand's portique (its legs set in the page),
 *      a screen and its cable, an arched doorway, the ribbon stretched across for an opening;
 *  03  it passes under the story's card, with a half twist (two stories: under the first, a loop, under the second);
 *  04  it signs the M: the monogram's own pen line (LOGO_M_TRAIT), the band as wide as the drawn stroke.
 * `mark` is the reading line (sheet y) at which the head passes each point: the ribbon unrolls as the page is read.
 */

export type Forme = "portique" | "ecran" | "arche" | "inauguration";
export type Rect = { x: number; y: number; w: number; h: number };
export type Mode = "phone" | "tablet" | "desktop";

export type Layout = {
  w: number; h: number; vh: number; mode: Mode;
  /** ribbon width (px), from the sheet's --pr-w */
  rib: number;
  /** content box (the wrap's padding) */
  left: number; right: number;
  quote: Rect; deux: Rect; chapters: Rect[];
  scenes: { fig: Rect; forme: Forme; left: boolean }[];
  stories: Rect[];
  m: Rect;
};

/** Paper cards the ribbon passes under (depth occluders), z in px above the sheet. */
export type Card = Rect & { z: number; r: number };
/** A cut in the paper where the band goes through it; `s`: the arclength at which the head reaches it (the cut opens). */
export type Slit = { x: number; y: number; dx: number; dy: number; half: number; s: number };

export type Route = {
  n: number; step: number; length: number; rib: number; thick: number; fil: number;
  x: Float32Array; y: Float32Array; z: Float32Array;
  /** twist (rad) about the tangent, from lying flat (face to the reader) */
  tw: Float32Array;
  /** half width (px) */
  hw: Float32Array;
  /** arclength (px) */
  s: Float32Array;
  /** reading line (sheet y) at which the head passes */
  mark: Float32Array;
  /** 1 in the open (free to move), 0 under the paper or a card */
  open: Float32Array;
  /** atelier scene the sample belongs to (−1 elsewhere) */
  scene: Int8Array;
  /** under the paper: how much of the band still shows through as a faint relief (only next to its slits) */
  veil: Float32Array;
  /** first sample of the M signature (the still drawing stops there: the official M is shown instead) */
  mStart: number;
  cards: Card[]; slits: Slit[];
  sheet: { w: number; h: number };
};

type Key = { x: number; y: number; z: number; tw: number; w: number; open: number; m?: number; scene?: number };

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Layout position of `el` in the sheet (offset chain: transforms of rising text do not count). */
export function rectIn(el: HTMLElement | null, root: HTMLElement): Rect | null {
  if (!el) return null;
  let x = 0, y = 0;
  let e: HTMLElement | null = el;
  while (e && e !== root) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent as HTMLElement | null; }
  if (e !== root) return null;
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

export function measureLayout(root: HTMLElement, vh: number): Layout | null {
  const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s);
  const qa = (s: string) => Array.from(root.querySelectorAll<HTMLElement>(s));
  const w = root.offsetWidth, h = root.offsetHeight;
  if (!w || !h) return null;
  const mode: Mode = w <= 767 ? "phone" : w <= 1023 ? "tablet" : "desktop";
  const cs = getComputedStyle(root);
  const rib = parseFloat(cs.getPropertyValue("--pr-w")) || (mode === "phone" ? 18 : mode === "tablet" ? 26 : 36);
  const wrap = q<HTMLElement>(".presentation-in");
  const wcs = wrap ? getComputedStyle(wrap) : null;
  const left = wcs ? parseFloat(wcs.paddingLeft) || 0 : 24;
  const right = w - (wcs ? parseFloat(wcs.paddingRight) || 0 : 24);
  const quote = rectIn(q(".pr-citation"), root);
  const deux = rectIn(q(".pr-deux"), root);
  const m = rectIn(q("[data-pr-m]"), root);
  const chapters = qa("[data-pr-chapitre]").map(el => rectIn(el, root)).filter(Boolean) as Rect[];
  const scenes = qa("[data-pr-scene]").map((el, i) => {
    const fig = rectIn(el.querySelector<HTMLElement>(".pr-vue__cadre"), root);
    return fig ? { fig, forme: (el.dataset.forme || "portique") as Forme, left: fig.x + fig.w / 2 < w / 2 || (mode !== "desktop" && i % 2 === 1) } : null;
  }).filter(Boolean) as Layout["scenes"];
  const stories = qa("[data-pr-histoire]").map(el => rectIn(el, root)).filter(Boolean) as Rect[];
  if (!quote || !deux || !m || chapters.length < 4 || scenes.length < 4 || stories.length < 1) return null;
  return { w, h, vh, mode, rib, left, right, quote, deux, chapters, scenes, stories, m };
}

// ───────────────────────────────────────── the M's pen line, as wide as the drawn stroke ─────────────────────────────

type Brush = { x: number; y: number; r: number }[];
let brushCache: Brush | null = null;

function bezierPoints(d: string, per: number) {
  const nums = (d.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) || []).map(Number);
  const out: [number, number][] = [];
  let i = 2, x = nums[0], y = nums[1];
  out.push([x, y]);
  while (i + 5 < nums.length + 0) {
    const [x1, y1, x2, y2, x3, y3] = nums.slice(i, i + 6);
    for (let k = 1; k <= per; k++) {
      const t = k / per, u = 1 - t;
      out.push([u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]);
    }
    x = x3; y = y3; i += 6;
  }
  return out;
}

/** The pen line of the M (viewBox units), every ~9 units, with the distance to the drawn outline (half the stroke). */
function mBrush(): Brush {
  if (brushCache) return brushCache;
  const outline = bezierPoints(LOGO_M_PATH, 10);
  const pen = bezierPoints(LOGO_M_TRAIT, 40);
  // even spacing along the pen line
  const even: [number, number][] = [pen[0]];
  let acc = 0;
  for (let i = 1; i < pen.length; i++) {
    const [ax, ay] = pen[i - 1], [bx, by] = pen[i];
    const d = Math.hypot(bx - ax, by - ay);
    acc += d;
    if (acc >= 9) { even.push([bx, by]); acc = 0; }
  }
  const segs = outline.length;
  brushCache = even.map(([px, py]) => {
    let best = Infinity;
    for (let k = 0; k < segs; k++) {
      const [ax, ay] = outline[k], [bx, by] = outline[(k + 1) % segs];
      const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1;
      const t = clamp(((px - ax) * vx + (py - ay) * vy) / L2, 0, 1);
      const dx = ax + vx * t - px, dy = ay + vy * t - py, d2 = dx * dx + dy * dy;
      if (d2 < best) best = d2;
    }
    return { x: px, y: py, r: Math.sqrt(best) };
  });
  // smooth the width (the outline's own curves are sampled coarsely, and the nearest edge can jump from one side of
  // a stroke to the other): a pen's swell, not steps
  for (let pass = 0; pass < 10; pass++) {
    const r = brushCache.map(b => b.r), n = r.length;
    for (let i = 0; i < n; i++) brushCache[i].r = (r[Math.max(0, i - 1)] + 2 * r[i] + r[Math.min(n - 1, i + 1)]) / 4;
  }
  return brushCache;
}

// ───────────────────────────────────────── keys of each passage ─────────────────────────────────────────

function arcKeys(cx: number, cy: number, r: number, a0: number, a1: number, n: number, z: (t: number) => number, tw: (t: number) => number, w = 1, open = 1): Key[] {
  const out: Key[] = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n, a = a0 + (a1 - a0) * t;
    out.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), z: z(t), tw: tw(t), w, open });
  }
  return out;
}

/** A slit in the paper at (x, y), the ribbon passing through it along (dx, dy): keys under the paper, then out. */
function emerge(x: number, y: number, dx: number, dy: number, W: number, tw = 0): Key[] {
  const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
  return [
    { x: x - dx * 2.6 * W, y: y - dy * 2.6 * W, z: -W * .55, tw, w: 1, open: 0 },
    { x: x - dx * .9 * W, y: y - dy * .9 * W, z: -W * .3, tw, w: 1, open: 0 },
    { x: x + dx * .75 * W, y: y + dy * .75 * W, z: W * .3, tw, w: 1, open: .4 },
  ];
}
function dive(x: number, y: number, dx: number, dy: number, W: number, tw = 0): Key[] {
  const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
  return [
    { x: x - dx * .75 * W, y: y - dy * .75 * W, z: W * .3, tw, w: 1, open: .4 },
    { x: x + dx * .9 * W, y: y + dy * .9 * W, z: -W * .3, tw, w: 1, open: 0 },
    { x: x + dx * 2.6 * W, y: y + dy * 2.6 * W, z: -W * .55, tw, w: 1, open: 0 },
  ];
}

/** Rounded corner keys from point a, through corner c, to point b (radius r). */
function corner(ax: number, ay: number, cx: number, cy: number, bx: number, by: number, r: number, z: number, tw: number, n = 4): Key[] {
  const la = Math.hypot(ax - cx, ay - cy) || 1, lb = Math.hypot(bx - cx, by - cy) || 1;
  const ux = (ax - cx) / la, uy = (ay - cy) / la, vx = (bx - cx) / lb, vy = (by - cy) / lb;
  const p0x = cx + ux * r, p0y = cy + uy * r, p1x = cx + vx * r, p1y = cy + vy * r;
  const out: Key[] = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n, u = 1 - t;
    // quadratic through the corner: a fair rounded corner
    out.push({ x: u * u * p0x + 2 * u * t * cx + t * t * p1x, y: u * u * p0y + 2 * u * t * cy + t * t * p1y, z, tw, w: 1, open: 1 });
  }
  return out;
}

const lerpKeys = (a: Key, b: Key, n: number): Key[] => Array.from({ length: n }, (_, k) => {
  const t = (k + 1) / (n + 1);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, tw: a.tw + (b.tw - a.tw) * t, w: a.w + (b.w - a.w) * t, open: Math.min(a.open, b.open) };
});

function sceneKeys(sc: Layout["scenes"][number], L: Layout, index: number): Key[] {
  const W = L.rib, f = sc.fig;
  const x0 = f.x, x1 = f.x + f.w, y0 = f.y, y1 = f.y + f.h, cx = (x0 + x1) / 2;
  const g = W * 1.05;
  const floor = y1 + W * 1.15;
  const keys: Key[] = [];
  if (sc.forme === "portique") {
    // the stand's portique: both legs set in the page, a lifted crown with the half turn of the S
    const xl = x0 - g, xr = x1 + g, yc = y0 - g, rc = Math.min(f.w * .2, f.h * .45);
    keys.push(...emerge(xl, floor, 0, -1, W));
    keys.push({ x: xl, y: (floor + y0) / 2, z: W * .45, tw: 0, w: 1, open: 1 });
    keys.push(...corner(xl, y0 + f.h * .35, xl, yc, xl + f.w * .4, yc, rc, W * .7, 0, 5));
    keys.push({ x: cx - f.w * .08, y: yc - W * .08, z: W * 1.05, tw: Math.PI * .35, w: 1, open: 1 });
    keys.push({ x: cx + f.w * .08, y: yc - W * .08, z: W * 1.1, tw: Math.PI * .65, w: 1, open: 1 });
    keys.push(...corner(xr - f.w * .4, yc, xr, yc, xr, y0 + f.h * .35, rc, W * .75, Math.PI, 5));
    keys.push({ x: xr, y: (floor + y0) / 2, z: W * .45, tw: Math.PI, w: 1, open: 1 });
    keys.push(...dive(xr, floor, 0, 1, W, Math.PI));
  } else if (sc.forme === "arche") {
    // an arched doorway, the arch of the picture's own frame, set in the page at both feet
    const R = f.w / 2 + g, ay = y0 + f.w / 2, xl = cx - R, xr = cx + R;
    keys.push(...emerge(xl, floor, 0, -1, W));
    keys.push({ x: xl, y: (floor + ay) / 2, z: W * .4, tw: 0, w: 1, open: 1 });
    keys.push(...arcKeys(cx, ay, R, Math.PI, Math.PI * 2, 12, t => W * (.5 + .45 * Math.sin(Math.PI * t)), () => 0));
    keys.push({ x: xr, y: (floor + ay) / 2, z: W * .4, tw: 0, w: 1, open: 1 });
    keys.push(...dive(xr, floor, 0, 1, W));
  } else if (sc.forme === "ecran") {
    // a screen: the band runs round the picture as its bezel, crosses its own start, and leaves as the cable
    const xl = x0 - g, xr = x1 + g, yt = y0 - g, yb = y1 + g, r = W * 1.1, z = W * .4;
    const startX = xl - W * 1.6;
    keys.push(...emerge(startX - W * .2, yb, 1, 0, W));
    keys.push({ x: xl + f.w * .25, y: yb, z, tw: 0, w: 1, open: 1 });
    keys.push(...corner(cx, yb, xr, yb, xr, y0 + f.h * .5, r, z + W * .05, 0, 4));
    keys.push(...corner(xr, y0 + f.h * .5, xr, yt, cx, yt, r, z + W * .1, 0, 4));
    keys.push(...corner(cx, yt, xl, yt, xl, y0 + f.h * .5, r, z + W * .15, 0, 4));
    keys.push(...corner(xl, y0 + f.h * .5, xl, yb, cx, yb, r, z + W * .3, 0, 4));
    keys.push({ x: cx - W * .2, y: yb + W * .1, z: z + W * .4, tw: 0, w: 1, open: 1 });
    keys.push({ x: cx + W * .2, y: yb + W * 1.2, z: W * .55, tw: 0, w: 1, open: 1 });
    keys.push(...dive(cx + W * .25, yb + W * 2.6, 0, 1, W));
  } else {
    // an opening: the ribbon pinned at two posts, stretched across the picture, a loop at its middle
    const yb = y0 + f.h * .44, xl = x0 - W * 1.6, xr = x1 + W * 1.6, sag = f.h * .05, R = W * .95, z = W * .65;
    keys.push(...emerge(xl, yb, 1, 0, W));
    keys.push({ x: x0 + f.w * .2, y: yb + sag * .6, z, tw: Math.PI * .5, w: 1, open: 1 });
    keys.push({ x: cx - R * 1.4, y: yb + sag, z: z + W * .1, tw: Math.PI, w: 1, open: 1 });
    // the loop: once round, rising over itself
    keys.push(...arcKeys(cx, yb + sag - R, R, Math.PI * .5, -Math.PI * 1.5, 12, t => z + W * (.15 + .5 * t), t => Math.PI + Math.PI * t * .5));
    keys.push({ x: cx + R * 1.4, y: yb + sag, z: z + W * .3, tw: Math.PI * 1.5, w: 1, open: 1 });
    keys.push({ x: x1 - f.w * .2, y: yb + sag * .6, z, tw: Math.PI * 2, w: 1, open: 1 });
    keys.push(...dive(xr, yb, 1, 0, W, Math.PI * 2));
  }
  keys.forEach(k => { k.scene = index; });
  return keys;
}

function storyKeys(L: Layout): Key[] {
  const W = L.rib, a = L.stories[0], b = L.stories[1];
  const z = W * .12;
  if (!b) {
    // one story (6 Dec. 2026): it comes up beside the card, runs under it turning over once, and dives out the other side
    if (L.mode === "desktop") {
      const y = a.y + a.h * .62;
      return [
        ...emerge(a.x - W * 1.4, y + W * .6, 1, -.4, W),
        { x: a.x + a.w * .2, y, z, tw: 0, w: 1, open: 0 },
        { x: a.x + a.w * .5, y: y - W * .35, z, tw: Math.PI * .5, w: 1, open: 0 },
        { x: a.x + a.w * .8, y, z, tw: Math.PI, w: 1, open: 0 },
        ...dive(a.x + a.w + W * 1.4, y + W * .6, 1, .4, W, Math.PI),
      ];
    }
    const x = a.x + a.w * .8;
    return [
      ...emerge(x, a.y - W * 1.3, 0, 1, W),
      { x, y: a.y + a.h * .3, z, tw: 0, w: 1, open: 0 },
      { x: x - W * .35, y: a.y + a.h * .55, z, tw: Math.PI * .5, w: 1, open: 0 },
      { x, y: a.y + a.h * .8, z, tw: Math.PI, w: 1, open: 0 },
      ...dive(x, a.y + a.h + W * 1.3, 0, 1, W, Math.PI),
    ];
  }
  if (L.mode === "desktop" && b.x > a.x + a.w) {
    // side by side: under the first card, a loop in the gap, under the second
    const y = a.y + a.h * .62, gx = (a.x + a.w + b.x) / 2, R = Math.min(W * 1.1, (b.x - a.x - a.w) * .3);
    return [
      ...emerge(a.x - W * 1.4, y + W * .6, 1, -.4, W),
      { x: a.x + a.w * .2, y, z, tw: 0, w: 1, open: 0 },
      { x: a.x + a.w * .8, y: y - W * .3, z, tw: 0, w: 1, open: 0 },
      { x: a.x + a.w + W * .25, y: y - W * .55, z: W * .2, tw: 0, w: 1, open: .5 },
      ...arcKeys(gx, y - W * .6 - R, R, Math.PI * .5, -Math.PI * 1.5, 12, t => W * (.7 + .45 * Math.sin(Math.PI * t)), t => Math.PI * t * .5),
      { x: b.x - W * .25, y: y - W * .55, z: W * .2, tw: Math.PI, w: 1, open: .5 },
      { x: b.x + b.w * .2, y: y - W * .3, z, tw: Math.PI, w: 1, open: 0 },
      { x: b.x + b.w * .8, y, z, tw: Math.PI, w: 1, open: 0 },
      ...dive(b.x + b.w + W * 1.4, y + W * .6, 1, .4, W, Math.PI),
    ];
  }
  // stacked: down under the first card, a loop between the two, down under the second
  const x = a.x + a.w * .8, gy = (a.y + a.h + b.y) / 2, R = Math.min(W * 1.15, (b.y - a.y - a.h) * .3);
  return [
    ...emerge(x, a.y - W * 1.3, 0, 1, W),
    { x, y: a.y + a.h * .3, z, tw: 0, w: 1, open: 0 },
    { x: x - W * .3, y: a.y + a.h * .8, z, tw: 0, w: 1, open: 0 },
    { x: x - W * .5, y: a.y + a.h + W * .25, z: W * .2, tw: 0, w: 1, open: .5 },
    ...arcKeys(x - W * .5 - R, gy, R, 0, Math.PI * 2, 10, t => W * (.7 + .45 * Math.sin(Math.PI * t)), t => Math.PI * t * .5),
    { x: x - W * .5, y: b.y - W * .25, z: W * .2, tw: Math.PI, w: 1, open: .5 },
    { x: x - W * .3, y: b.y + b.h * .2, z, tw: Math.PI, w: 1, open: 0 },
    { x, y: b.y + b.h * .7, z, tw: Math.PI, w: 1, open: 0 },
    ...dive(x, b.y + b.h + W * 1.3, 0, 1, W, Math.PI),
  ];
}

function mKeys(L: Layout): Key[] {
  const W = L.rib, r = L.m, B = LOGO_M_BOX;
  const k = Math.min(r.w / B.w, r.h / B.h), ox = r.x + (r.w - B.w * k) / 2, oy = r.y + (r.h - B.h * k) / 2;
  const brush = mBrush();
  const pts = brush.map(b => ({ x: ox + (b.x - B.x) * k, y: oy + (b.y - B.y) * k, r: b.r * k }));
  // keep a key every ~5 px
  const keys: Key[] = [];
  let last = -Infinity, acc = 0;
  for (let i = 0; i < pts.length; i++) {
    if (i > 0) acc += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (acc - last < 5 && i !== pts.length - 1) continue;
    last = acc;
    keys.push({ x: pts[i].x, y: pts[i].y, z: W * .18 + acc * .004, tw: 0, w: clamp((2 * pts[i].r) / W, .12, 1.5), open: .2 });
  }
  // in through a slit just below the foot, along the pen's first direction
  const f = keys[0], g = keys[Math.min(4, keys.length - 1)];
  let dx = g.x - f.x, dy = g.y - f.y; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
  const sx = f.x - dx * W * 1.6, sy = f.y - dy * W * 1.6;
  return [...emerge(sx, sy, dx, dy, W).map(k => ({ ...k, w: f.w })), ...keys];
}

/** All the keys, with the reading marks. */
function routeKeys(L: Layout): { keys: Key[]; mFrom: number } {
  const W = L.rib, vh = L.vh, q = L.quote;
  const keys: Key[] = [];
  const mark = (k: Key, m: number) => { k.m = m; return k; };
  const desk = L.mode === "desktop";

  // 01 · from the stand: in at the top edge, down the gutter with a half turn, under the founder's card
  if (desk) {
    const gx = (q.x + q.w + L.right) / 2 + W * .2;
    keys.push(mark({ x: gx + W * 2.2, y: -W * 5, z: W * 1.4, tw: -.3, w: 1.15, open: 1 }, -vh * .72));
    keys.push({ x: gx + W * 1.1, y: -W * 1.5, z: W * 1.0, tw: 0, w: 1.05, open: 1 });
    keys.push(mark({ x: gx, y: q.y * .55, z: W * .8, tw: Math.PI * .35, w: 1, open: 1 }, -vh * .1));
    keys.push({ x: gx - W * .4, y: q.y + q.h * .22, z: W * .55, tw: Math.PI * .85, w: 1, open: 1 });
    keys.push({ x: gx - W * 1.0, y: q.y + q.h * .5, z: W * .26, tw: Math.PI, w: 1, open: 1 });
    keys.push({ x: q.x + q.w + W * .9, y: q.y + q.h * .58, z: W * .17, tw: Math.PI, w: 1, open: .6 });
    keys.push(mark({ x: q.x + q.w - W * .8, y: q.y + q.h * .66, z: W * .12, tw: Math.PI, w: 1, open: 0 }, q.y + q.h * .1));
    // under the card (it lies on the ribbon), out at its left edge, then the bookmark down the margin
    keys.push({ x: q.x + q.w * .5, y: q.y + q.h * .76, z: W * .12, tw: Math.PI, w: 1, open: 0 });
    keys.push({ x: q.x + W * .6, y: q.y + q.h * .84, z: W * .14, tw: Math.PI, w: 1, open: 0 });
    const mx = Math.max(W * .62, L.left / 2);
    keys.push(mark({ x: q.x - W * .6, y: q.y + q.h * .93, z: W * .17, tw: Math.PI, w: 1, open: .6 }, q.y + q.h * .6));
    keys.push({ x: mx + W * .1, y: q.y + q.h + W * 1.1, z: W * .3, tw: Math.PI, w: 1, open: 1 });
    keys.push({ x: mx, y: L.deux.y + L.deux.h * .3, z: W * .3, tw: Math.PI * 1.15, w: 1, open: 1 });
    keys.push({ x: mx, y: L.deux.y + L.deux.h * .85, z: W * .3, tw: Math.PI * 1.5, w: 1, open: 1 });
    const c2 = L.chapters[1];
    keys.push(...dive(mx, c2.y - W * .8, 0, 1, W, Math.PI * 2));
  } else {
    // phones and tablets: in above the card, under it, out at its foot with a curl, into the paper
    const ex = q.x + q.w * .78;
    keys.push(mark({ x: ex + W * 1.5, y: -W * 6, z: W * 1.4, tw: -.3, w: 1.1, open: 1 }, -vh * .72));
    keys.push({ x: ex + W * .6, y: -W * 1.2, z: W * 1.0, tw: 0, w: 1.05, open: 1 });
    keys.push(mark({ x: ex, y: q.y * .6, z: W * .6, tw: Math.PI * .5, w: 1, open: 1 }, -vh * .15));
    keys.push({ x: ex - W * .15, y: q.y - W * .9, z: W * .17, tw: Math.PI * .9, w: 1, open: .6 });
    keys.push(mark({ x: ex - W * .3, y: q.y + W * 1.2, z: W * .12, tw: Math.PI, w: 1, open: 0 }, q.y - vh * .05));
    keys.push({ x: q.x + q.w * .55, y: q.y + q.h * .5, z: W * .12, tw: Math.PI, w: 1, open: 0 });
    keys.push({ x: q.x + q.w * .3, y: q.y + q.h - W * 1.2, z: W * .14, tw: Math.PI, w: 1, open: 0 });
    const cy = q.y + q.h + Math.max(W * 1.6, (L.deux.y - q.y - q.h) * .48);
    keys.push(mark({ x: q.x + q.w * .26, y: q.y + q.h + W * .7, z: W * .17, tw: Math.PI, w: 1, open: .6 }, q.y + q.h * .55));
    keys.push(...arcKeys(q.x + q.w * .26 + W * 1.1, cy, W * 1.1, Math.PI, -Math.PI * 1.5, 12, t => W * (.3 + .45 * Math.sin(Math.PI * t)), t => Math.PI + t * Math.PI));
    keys.push(...dive(q.x + q.w * .62, cy + W * .4, 1, .25, W, Math.PI * 2));
  }

  // 02 · round each atelier's picture; between them, under the paper
  L.scenes.forEach((sc, i) => {
    const f = sc.fig;
    const sk = sceneKeys(sc, L, i);
    sk[0].m = f.y - vh * .34;
    sk[sk.length - 1].m = f.y + f.h * .55;
    // under the paper, to the next passage: a fair path below the picture
    const prev = keys[keys.length - 1];
    const first = sk[0];
    keys.push(...lerpKeys(prev, { ...first, z: -W * .6 }, 2).map(k => ({ ...k, z: -W * .6, open: 0 })));
    keys.push(...sk);
  });

  // 03 · the stories
  {
    const sk = storyKeys(L);
    const a = L.stories[0], b = L.stories[L.stories.length - 1];
    sk[0].m = a.y - vh * .3;
    sk[sk.length - 1].m = (L.mode === "desktop" ? a.y + a.h * .7 : b.y + b.h * .5);
    const prev = keys[keys.length - 1];
    keys.push(...lerpKeys(prev, sk[0], 3).map(k => ({ ...k, z: -W * .6, open: 0 })));
    keys.push(...sk);
  }

  // 04 · the signature
  const mk = mKeys(L);
  mk[0].m = L.m.y - vh * .36;
  mk[mk.length - 1].m = L.m.y + L.m.h * .62;
  {
    const prev = keys[keys.length - 1];
    keys.push(...lerpKeys(prev, mk[0], 3).map(k => ({ ...k, z: -W * .6, open: 0 })));
  }
  const mFrom = keys.length + 3;
  keys.push(...mk);
  return { keys, mFrom };
}

// ───────────────────────────────────────── sampling ─────────────────────────────────────────

/** Centripetal Catmull-Rom through the keys (x, y, z), the scalars by uniform Catmull-Rom; then even arclength. */
export function buildRoute(L: Layout): Route {
  const { keys, mFrom } = routeKeys(L);
  const n = keys.length;
  const W = L.rib;
  const P = (i: number) => keys[clamp(i, 0, n - 1)];
  type D = { x: number; y: number; z: number; tw: number; w: number; open: number; key: number; scene: number };
  const dense: D[] = [];
  const pt = (k: Key) => [k.x, k.y, k.z] as const;
  for (let i = 0; i < n - 1; i++) {
    const p1 = keys[i], p2 = keys[i + 1];
    const p0 = i > 0 ? keys[i - 1] : { ...p1, x: 2 * p1.x - p2.x, y: 2 * p1.y - p2.y, z: 2 * p1.z - p2.z };
    const p3 = i < n - 2 ? keys[i + 2] : { ...p2, x: 2 * p2.x - p1.x, y: 2 * p2.y - p1.y, z: 2 * p2.z - p1.z };
    const d = (a: Key, b: Key) => Math.max(1e-3, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) ** .5);
    const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
    const seg = Math.hypot(p2.x - p1.x, p2.y - p1.y, p2.z - p1.z);
    const m = Math.max(2, Math.ceil(seg / 1.5));
    const A = [pt(p0), pt(p1), pt(p2), pt(p3)];
    for (let k = 0; k < m; k++) {
      const u = k / m, t = t1 + (t2 - t1) * u;
      const c = [0, 1, 2].map(j => {
        const a1 = ((t1 - t) / (t1 - t0)) * A[0][j] + ((t - t0) / (t1 - t0)) * A[1][j];
        const a2 = ((t2 - t) / (t2 - t1)) * A[1][j] + ((t - t1) / (t2 - t1)) * A[2][j];
        const a3 = ((t3 - t) / (t3 - t2)) * A[2][j] + ((t - t2) / (t3 - t2)) * A[3][j];
        const b1 = ((t2 - t) / (t2 - t0)) * a1 + ((t - t0) / (t2 - t0)) * a2;
        const b2 = ((t3 - t) / (t3 - t1)) * a2 + ((t - t1) / (t3 - t1)) * a3;
        return ((t2 - t) / (t2 - t1)) * b1 + ((t - t1) / (t2 - t1)) * b2;
      });
      // scalars: uniform Catmull-Rom between keys i and i+1
      const cr = (f: (k: Key) => number) => {
        const v0 = f(P(i - 1)), v1 = f(P(i)), v2 = f(P(i + 1)), v3 = f(P(i + 2));
        return .5 * ((2 * v1) + (-v0 + v2) * u + (2 * v0 - 5 * v1 + 4 * v2 - v3) * u * u + (-v0 + 3 * v1 - 3 * v2 + v3) * u * u * u);
      };
      const open = p1.open + (p2.open - p1.open) * (u * u * (3 - 2 * u));
      dense.push({ x: c[0], y: c[1], z: c[2], tw: cr(k => k.tw), w: Math.max(.05, cr(k => k.w)), open, key: i, scene: p1.scene === p2.scene && p1.scene !== undefined ? p1.scene : -1 });
    }
  }
  const last = keys[n - 1];
  dense.push({ x: last.x, y: last.y, z: last.z, tw: last.tw, w: last.w, open: last.open, key: n - 1, scene: last.scene ?? -1 });

  // arclength of the dense line, and of each key
  const cum = new Float64Array(dense.length);
  for (let i = 1; i < dense.length; i++) {
    const a = dense[i - 1], b = dense[i];
    cum[i] = cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  }
  const keyS = new Float64Array(n).fill(-1);
  for (let i = 0; i < dense.length; i++) if (keyS[dense[i].key] < 0) keyS[dense[i].key] = cum[i];
  keyS[n - 1] = cum[dense.length - 1];
  const length = cum[dense.length - 1];

  // even samples
  const step = L.mode === "phone" ? 4 : 4;
  const N = Math.max(2, Math.floor(length / step) + 1);
  const R: Route = {
    n: N, step, length, rib: W, thick: Math.max(1.6, W * .055), fil: Math.max(.8, W * .03),
    x: new Float32Array(N), y: new Float32Array(N), z: new Float32Array(N), tw: new Float32Array(N), hw: new Float32Array(N),
    s: new Float32Array(N), mark: new Float32Array(N), open: new Float32Array(N), scene: new Int8Array(N), veil: new Float32Array(N),
    mStart: 0, cards: [], slits: [], sheet: { w: L.w, h: L.h },
  };
  let j = 1;
  for (let i = 0; i < N; i++) {
    const s = Math.min(length, i * step);
    while (j < dense.length - 1 && cum[j] < s) j++;
    const a = dense[j - 1], b = dense[j], t = clamp((s - cum[j - 1]) / Math.max(1e-6, cum[j] - cum[j - 1]), 0, 1);
    R.x[i] = a.x + (b.x - a.x) * t; R.y[i] = a.y + (b.y - a.y) * t; R.z[i] = a.z + (b.z - a.z) * t;
    R.tw[i] = a.tw + (b.tw - a.tw) * t; R.hw[i] = (W / 2) * (a.w + (b.w - a.w) * t);
    R.open[i] = a.open + (b.open - a.open) * t; R.s[i] = s; R.scene[i] = t < .5 ? a.scene : b.scene;
  }
  // the M starts at its first key
  R.mStart = Math.min(N - 1, Math.round(keyS[Math.min(n - 1, mFrom)] / step));

  // reading marks: linear in arclength between the marked keys, then never decreasing
  const marked: [number, number][] = [];
  keys.forEach((k, i) => { if (k.m !== undefined && keyS[i] >= 0) marked.push([keyS[i], k.m]); });
  marked.sort((p, q) => p[0] - q[0]);
  let mk = 0;
  for (let i = 0; i < N; i++) {
    const s = R.s[i];
    while (mk < marked.length - 2 && marked[mk + 1][0] < s) mk++;
    const [sa, ma] = marked[mk], [sb, mb] = marked[Math.min(marked.length - 1, mk + 1)];
    const v = s <= sa ? ma - (sa - s) * .02 : s >= sb ? mb + (s - sb) * .02 : ma + ((mb - ma) * (s - sa)) / Math.max(1e-6, sb - sa);
    R.mark[i] = i > 0 ? Math.max(R.mark[i - 1] + 1e-3, v) : v;
  }

  // slits: where the band passes through the paper
  for (let i = 1; i < N; i++) {
    const za = R.z[i - 1], zb = R.z[i];
    if ((za < 0) === (zb < 0)) continue;
    const t = za / (za - zb);
    const k = Math.max(0, i - 3), l = Math.min(N - 1, i + 3);
    let dx = R.x[l] - R.x[k], dy = R.y[l] - R.y[k];
    const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
    R.slits.push({ x: R.x[i - 1] + (R.x[i] - R.x[i - 1]) * t, y: R.y[i - 1] + (R.y[i] - R.y[i - 1]) * t, dx, dy, half: Math.max(R.hw[i - 1], R.hw[i]) + Math.max(3, W * .12), s: R.s[i - 1] + (R.s[i] - R.s[i - 1]) * t });
  }
  // under the paper, the band shows only next to the slit it went through (a relief that fades within a few cm)
  {
    let d = Infinity;
    const fwd = new Float32Array(N);
    for (let i = 0; i < N; i++) { d = R.z[i] >= 0 ? 0 : d + step; fwd[i] = d; }
    d = Infinity;
    for (let i = N - 1; i >= 0; i--) { d = R.z[i] >= 0 ? 0 : d + step; R.veil[i] = R.z[i] >= 0 ? 1 : Math.exp(-Math.min(fwd[i], d) / (W * 1.1)); }
  }
  // paper cards (the founder's words, the stories): their paper stands above any length of band near them
  const cz = W * .62;
  R.cards = [{ ...L.quote, z: cz, r: 3 }, ...L.stories.map(s => ({ ...s, z: cz, r: 3 }))];
  return R;
}

/** The arclength reached by the head when the reading line is at `yr` (sheet y). */
export function headAt(R: Route, yr: number) {
  const M = R.mark;
  if (yr <= M[0]) return 0;
  if (yr >= M[R.n - 1]) return R.length;
  let lo = 0, hi = R.n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (M[mid] <= yr) lo = mid; else hi = mid; }
  const t = (yr - M[lo]) / Math.max(1e-6, M[hi] - M[lo]);
  return R.s[lo] + (R.s[hi] - R.s[lo]) * t;
}
