/*
 * « Le livre animé » : the scene (three.js). Owner: livre-anime.ts, which loads this module on the Digital atelier
 * only, once WebGL2 is known to be there (one lazy chunk: three, the book and its prints). Styles: livre-anime.css.
 *
 * The Digital page as a pop-up book of paper, open on the night bench under a brass lamp that the visitor holds with
 * the pointer. Each chapter of the page is a spread: the scroll turns the leaves (the turning leaf curls), the paper
 * constructions of a spread fold as its leaf lifts and those of the next spread rise as the leaf lands.
 *   0 the cover                    the site as a tunnel book (a theatre set in three layers), its application beside it
 *   1 « Ce qu’on fait »            the audit: a brass loupe over the site, the visitors’ path, lacquer pins where it breaks
 *   2 Conçu en interne             the missing piece is cut out of the left page, carried over the fold, slotted in
 *   3 Boutiques et applications    a boutique with its awning, the shop in the phone, parcels
 *   4 Le référencement             the results as stairs, yours on the top step, a signpost with your address
 *   5 Avec l’IA                    identical stamped sites, yours sealed with wax
 * Directly on the scroll (« direct partout »): the pages lie flat around each chapter (HOLD) and the camera keeps
 * walking between its shots, so the picture is never still while the page moves (« ralenti, jamais d’arrêt sur image »).
 * Interaction (fine pointers): the lamp follows the pointer and the shadows turn with it; the corner of the page near
 * the pointer lifts and turns on a click (a smooth scroll to the next chapter); the loupe slides with the pointer; the
 * address typed in the cover’s field prints itself in the book.
 * Reduced motion: no arrival, no lamp to hold, no turning: each chapter shows its spread, changed at once halfway
 * between two chapters.
 * Cost: drawn only when something changes (the scroll, the pointer, the arrival) and only while the stage is in view;
 * depth of field on wide screens only; one step down (no depth of field, fewer pixels) if the arrival runs slow.
 * Every print is drawn once on a canvas (paper, ink, photographs multiplied into the paper); on phones the prints are
 * stored at 70 % (the drawing code always works in design pixels: `q` scales the canvas, never the layout).
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/* ── The charter and the book’s measures (scene units: a page is 1 wide) ─────────────────────────────────────── */
const INK = "#1C2333", CACHET = "#8E2A23", LAITON = "#B08D57", VERGE = "#F3F0EA";
const GROUND = "#1C2333";            // the Digital room’s ground, around the (transparent) canvas
const PW = 1, PH = 1.36;             // a page: width (x, from the spine) and depth (z)
const T = .034;                      // the page block’s height on each board
const EPS = .0011;                   // leaf to leaf
const PT = .0032;                    // a printed piece’s thickness
const N = 6;                         // spreads, one per chapter
const HOLD = .24;                    // the pages lie flat this much of a chapter on each side of it
const SEG = 36;                      // leaf columns (the curl)
const ROWS = 6;                      // leaf rows (the foot corner leads the turn)
const BOOK_W = 2 * PW + .09;
const RES = 820;                     // design pixels per unit for the printed pieces
const PX = 720, PY = Math.round(PX * PH / PW);   // a page print, in design pixels
const INTRO = 2600;                  // the arrival, in ms: the lamp flickers on, the cover’s spread rises

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
/** The paper's spring, for the pop-ups: a little past upright (about 5°), then upright. A function of the reading's
 *  progress, so it plays with the scroll, forward and back, and never moves on its own. */
const spring = (t: number) => { t = clamp(t); const u = t - 1; return 1 + 2.25 * u * u * u + 1.25 * u * u; };

type Ctx = CanvasRenderingContext2D;
type Draw = (x: Ctx, w: number, h: number) => void;
type Img = HTMLImageElement | null;
/** A piece on a page: its group stands at (x, z) of the page (x from the page's left edge; a walker moves it), the
 *  hinge inside rises. */
type Stand = { group: THREE.Group; hinge: THREE.Group; delay: number; flat: boolean; decal: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null; x: number; z: number };
type Spread = { L: Stand[]; R: Stand[]; update?: (s: number) => void };
/** A turning leaf: its bent paper, the frames of the pieces on its two sides (front: spread i's right page; back: spread
 *  i + 1's left page), and the angle and corner lift it was last bent to (the pieces ride the paper). */
type Leaf = { i: number; geo: THREE.PlaneGeometry; base: Float32Array; pivot: THREE.Group; rigid: THREE.Group; frontF: THREE.Group; backF: THREE.Group; key: string;
  front: Stand[]; back: Stand[]; a: number; lift: number };

export type LivreSceneOptions = {
  canvas: HTMLCanvasElement;
  /** The sticky stage: the book draws only while it is in view. */
  stage: HTMLElement;
  /** Gets data-livre-tourne while the corner of a page can be turned with a click (the room shows the hand). */
  cursorHost: HTMLElement;
  /** The chapters read beside the book, in order: the cover, « Ce qu’on fait », the steps (six). */
  sections: () => HTMLElement[];
  /** The reading column: the book stands in the free space beside it. */
  reading: () => HTMLElement | null;
  /** Phones: the book is a band at the top of the room, above the reading. */
  band: () => boolean;
  reduce: boolean;
  /** The pictures printed in the book (three photographs) and the Maison’s monogram, in ink. */
  assets: { photos: [string, string, string]; mono: string };
  /** The WebGL context was lost: the caller shows the still instead. */
  onLost: () => void;
};
export type LivreScene = {
  /** Shows the book: with its arrival (the lamp flickers on, the cover rises) or as it is. Only the first call counts. */
  start(intro: boolean): void;
  /** Measures the chapters again (after a layout change). */
  measure(): void;
  /** Prints the visitor’s address in the book (anything that does not read as an address prints votre-site.fr). */
  setAddress(v: string): void;
  destroy(): void;
};

/* ── Paper, cloth and felt ─────────────────────────────────────────────────────────────────────────────────────── */
function context(c: HTMLCanvasElement): Ctx {
  const x = c.getContext("2d");
  if (!x) throw new Error("livre: no 2d context");
  return x;
}
/** A canvas of w × h design pixels stored at q times that size (the context is scaled: draw in design pixels). */
function canvas2d(w: number, h: number, q = 1) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * q)); c.height = Math.max(1, Math.round(h * q));
  const x = context(c); x.scale(q, q);
  return { c, x };
}
function noiseTile(size: number, base: [number, number, number], { laid = false, fibres = .06, grain = 6 } = {}) {
  const c = document.createElement("canvas"); c.width = c.height = size;
  const x = context(c), img = x.createImageData(size, size), d = img.data;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const k = (j * size + i) * 4;
    let v = (Math.random() - .5) * grain;
    if (laid && j % 3 === 0) v -= 2;          // laid lines (vergé)
    if (laid && i % 64 < 2) v -= 3.2;         // chain lines
    d[k] = base[0] + v; d[k + 1] = base[1] + v; d[k + 2] = base[2] + v * .96; d[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  x.globalAlpha = fibres; x.strokeStyle = "#7d7262"; x.lineWidth = .7;
  for (let n = 0; n < size * .35; n++) {
    const px = Math.random() * size, py = Math.random() * size, a = Math.random() * Math.PI * 2, l = 3 + Math.random() * 9;
    x.beginPath(); x.moveTo(px, py);
    x.quadraticCurveTo(px + Math.cos(a + .6) * l * .5, py + Math.sin(a + .6) * l * .5, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  x.globalAlpha = 1;
  return c;
}
function feltTile(size: number) {
  const c = noiseTile(size, [30, 37, 54], { grain: 9, fibres: 0 }), x = context(c);
  x.globalAlpha = .07; x.strokeStyle = "#a8b3cf"; x.lineWidth = .6;
  for (let n = 0; n < size * 1.4; n++) {
    const px = Math.random() * size, py = Math.random() * size, a = Math.random() * Math.PI * 2, l = 2 + Math.random() * 6;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  x.globalAlpha = 1;
  return c;
}
/** Book cloth: a fine weave. */
function clothTile(size: number, base: string) {
  const c = document.createElement("canvas"); c.width = c.height = size; const x = context(c);
  x.fillStyle = base; x.fillRect(0, 0, size, size);
  for (let j = 0; j < size; j += 2) { x.globalAlpha = .1 + Math.random() * .06; x.fillStyle = "#000"; x.fillRect(0, j, size, 1); }
  for (let i = 0; i < size; i += 2) { x.globalAlpha = .05 + Math.random() * .04; x.fillStyle = "#fff"; x.fillRect(i, 0, 1, size); }
  x.globalAlpha = 1;
  return c;
}
/** A sheet of paper (or of grey board, ink, red endpaper): `fill()` lays the paper again before a repaint. */
/** A paper sheet to print on: a canvas, filled with the paper's tile now (or by fill(), at its print, if blank). */
function sheet(w: number, h: number, tile: HTMLCanvasElement, q = 1, blank = false) {
  const { c, x } = canvas2d(w, h, q);
  const pattern = x.createPattern(tile, "repeat");
  const fill = () => {
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = "source-over"; x.globalAlpha = 1; x.clearRect(0, 0, c.width, c.height);
    if (pattern) { x.fillStyle = pattern; x.fillRect(0, 0, c.width, c.height); }
    x.restore();
  };
  if (!blank) fill();
  return { c, x, w, h, fill };
}
function rr(x: Ctx, X: number, Y: number, W: number, H: number, R: number) {
  R = Math.min(R, W / 2, H / 2);
  x.beginPath(); x.moveTo(X + R, Y);
  x.arcTo(X + W, Y, X + W, Y + H, R); x.arcTo(X + W, Y + H, X, Y + H, R); x.arcTo(X, Y + H, X, Y, R); x.arcTo(X, Y, X + W, Y, R);
  x.closePath();
}
function bar(x: Ctx, X: number, Y: number, W: number, H: number, col = INK, a = .85) {
  x.globalAlpha = a; x.fillStyle = col; rr(x, X, Y, W, H, H / 2); x.fill(); x.globalAlpha = 1;
}
/** A photograph printed into the paper (multiplied), cropped to cover the box. */
function cover(x: Ctx, img: Img, X: number, Y: number, W: number, H: number, R = 0) {
  if (!img) { x.fillStyle = "#cfc6b8"; rr(x, X, Y, W, H, R); x.fill(); return; }
  const s = Math.max(W / img.naturalWidth, H / img.naturalHeight), w = img.naturalWidth * s, h = img.naturalHeight * s;
  x.save(); rr(x, X, Y, W, H, R); x.clip(); x.globalCompositeOperation = "multiply";
  x.drawImage(img, X + (W - w) / 2, Y + (H - h) / 2, w, h); x.restore();
}
const serif = (px: number, w = 300) => `${w} ${px}px "MM Serif", Georgia, serif`;
const sans = (px: number, w = 500) => `${w} ${px}px "MM Sans", system-ui, sans-serif`;
/** Letter spacing where the canvas knows it (it is only a refinement). */
function track(x: Ctx, px: number) { if ("letterSpacing" in x) x.letterSpacing = px + "px"; }
function text(x: Ctx, s: string, X: number, Y: number, font: string, col = INK, a = .9, tr = 0) {
  x.globalAlpha = a; x.fillStyle = col; x.font = font; track(x, tr); x.fillText(s, X, Y); track(x, 0); x.globalAlpha = 1;
}
/** Cuts the sheet to the union of the shapes that `shapes` draws in black on a mask of the same size. */
function cut(x: Ctx, w: number, h: number, shapes: (m: Ctx) => void) {
  const { c: m, x: mx } = canvas2d(w, h); mx.fillStyle = "#000"; shapes(mx);
  x.globalCompositeOperation = "destination-in"; x.drawImage(m, 0, 0, w, h); x.globalCompositeOperation = "source-over";
}
/** The shade of the fold, printed at each page’s spine side. */
function gutter(x: Ctx, w: number, h: number, side: "left" | "right") {
  const g = side === "left" ? x.createLinearGradient(0, 0, w * .16, 0) : x.createLinearGradient(w, 0, w * .84, 0);
  g.addColorStop(0, "rgba(60,48,36,.30)"); g.addColorStop(.35, "rgba(60,48,36,.10)"); g.addColorStop(1, "rgba(60,48,36,0)");
  x.fillStyle = g; x.fillRect(0, 0, w, h);
}
/** A picture (the monogram) drawn in one colour. */
function tint(img: Img, w: number, h: number, color: string) {
  const { c, x } = canvas2d(w, h);
  if (img) x.drawImage(img, 0, 0, w, h);
  x.globalCompositeOperation = "source-in"; x.fillStyle = color; x.fillRect(0, 0, w, h);
  return c;
}
/** three’s ACES filmic curve on a linear colour (exposure included): used to match the bench to the page’s ground. */
function acesFilmic(c: number[], exposure: number) {
  const [r, g, b] = c.map(v => v * exposure / .6);
  const fit = (v: number) => (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .4329510) + .238081);
  const x = fit(.59719 * r + .35458 * g + .04823 * b), y = fit(.07600 * r + .90834 * g + .01566 * b), z = fit(.02840 * r + .13383 * g + .83777 * b);
  return [1.60475 * x - .53108 * y - .07367 * z, -.10208 * x + 1.10813 * y - .00605 * z, -.00327 * x - .07276 * y + 1.07602 * z].map(v => clamp(v));
}
/** The linear colour that the curve turns into `hex` on screen (solved by a few dozen fixed-point steps). */
function beforeToneMapping(hex: string, exposure: number) {
  const target = new THREE.Color(hex), t = [target.r, target.g, target.b];  // THREE.Color keeps linear values
  let c = t.slice();
  for (let n = 0; n < 80; n++) { const o = acesFilmic(c, exposure); c = c.map((v, i) => Math.max(0, v + (t[i] - o[i]) * 3)); }
  return c;
}
/** The address as the book prints it (votre-site.fr when what is typed does not read as one). */
export function cleanAddress(v: string) {
  const s = String(v || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[/?#].*$/, "").slice(0, 26);
  return /^[a-z0-9àâäéèêëîïôöùûüç-]+(\.[a-z0-9-]+)+$/.test(s) ? s : "votre-site.fr";
}
/** A picture, decoded off the main thread before it is drawn (drawn undecoded, a photograph is decoded in the task that
 *  draws it). */
function loadImage(src: string): Promise<Img> {
  return new Promise(res => {
    const im = new Image(); im.decoding = "async"; im.src = src;
    im.decode().then(() => res(im), () => res(im.complete && im.naturalWidth ? im : null));
  });
}
/** Gives the page its main thread back between two parts of the build: the book is built in short tasks, so that a tap
 *  or a scroll during the load is answered at once (built in one go, it held a throttled phone for over a second). */
const pause = () => new Promise<void>(r => {
  const s = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  if (s?.yield) void s.yield().then(r); else setTimeout(r, 0);
});

/* ── The scene ──────────────────────────────────────────────────────────────────────────────────────────────────── */
export async function createLivreScene(o: LivreSceneOptions): Promise<LivreScene> {
  const { canvas, reduce } = o;
  // the faces the prints use (already loaded by the page, as a rule: this only waits for a late one, 700 ms at most)
  const faces = Promise.all([serif(40), serif(40, 400), sans(20), sans(20, 600)].map(f => document.fonts.load(f))).catch(() => []);
  const images = Promise.all([...o.assets.photos, o.assets.mono].map(loadImage));
  await Promise.race([faces, new Promise(r => setTimeout(r, 700))]);
  const [photo, photo2, photo3, mono] = await images;
  const A = { photo, photo2, photo3, mono };
  const state = { address: "votre-site.fr" };
  const titles = o.sections().map(el => el.querySelector(".ws-h2, .ws-step__title")?.textContent?.trim() ?? "");
  const q = o.band() ? .7 : innerWidth > 1600 ? 1.2 : 1;          // print resolution (see the header)

  const TILE = noiseTile(512, [243, 240, 234], { laid: true });
  const TILE_GREY = noiseTile(256, [196, 195, 192], { grain: 5 });
  const TILE_INK = noiseTile(256, [34, 41, 58], { grain: 7, fibres: .1 });
  const TILE_RED = noiseTile(256, [108, 31, 27], { grain: 6, fibres: .08 });
  await pause();

  /* the site the book is about: a client’s site (a neutral logo), at the visitor’s address */
  const logo = (x: Ctx, X: number, Y: number, u: number) => {
    x.globalAlpha = .9; x.fillStyle = INK; x.beginPath(); x.arc(X + 1.5 * u, Y + 1.5 * u, 1.5 * u, 0, 7); x.fill(); x.globalAlpha = 1;
    bar(x, X + 4 * u, Y + .9 * u, 9 * u, 1.2 * u, INK, .75);
  };
  const chrome = (x: Ctx, X: number, Y: number, W: number, u: number) => {
    x.globalAlpha = .09; x.fillStyle = INK; x.fillRect(X, Y, W, 6 * u); x.globalAlpha = 1;
    for (let i = 0; i < 3; i++) { x.globalAlpha = .42; x.fillStyle = INK; x.beginPath(); x.arc(X + (3.2 + i * 2.6) * u, Y + 3 * u, .8 * u, 0, 7); x.fill(); }
    x.globalAlpha = 1; bar(x, X + W / 2 - 17 * u, Y + 1.5 * u, 34 * u, 3 * u, "#ffffff", .8);
    x.textAlign = "center"; text(x, state.address, X + W / 2, Y + 3.95 * u, sans(1.8 * u, 500), INK, .8); x.textAlign = "left";
  };
  const nav = (x: Ctx, X: number, Y: number, W: number, u: number) => {
    logo(x, X + 4 * u, Y + 2.2 * u, u);
    ["Expertises", "Réalisations", "Contact"].forEach((s, i) => text(x, s, X + W - (37 - i * 12) * u, Y + 4.4 * u, sans(1.6 * u, 500), INK, .72));
  };
  function drawSite(x: Ctx, X: number, Y: number, W: number, H: number, { hole = false } = {}) {
    const u = W / 100;
    x.save(); rr(x, X, Y, W, H, 3 * u); x.clip();
    chrome(x, X, Y, W, u); nav(x, X, Y + 6 * u, W, u);
    bar(x, X + 5 * u, Y + 19 * u, 15 * u, 1.3 * u, INK, .35);
    text(x, "Votre marque", X + 4.6 * u, Y + 28.5 * u, serif(6.2 * u), INK, .92, -.1 * u);
    text(x, "en grand.", X + 4.6 * u, Y + 35.5 * u, serif(6.2 * u), INK, .92, -.1 * u);
    x.globalAlpha = .95; x.fillStyle = CACHET; rr(x, X + 5 * u, Y + 40 * u, 15 * u, 4.2 * u, 2.1 * u); x.fill(); x.globalAlpha = 1;
    if (hole) { x.globalCompositeOperation = "destination-out"; rr(x, X + 47 * u, Y + 16 * u, 48 * u, 32 * u, 1.6 * u); x.fill(); x.globalCompositeOperation = "source-over"; }
    else cover(x, A.photo, X + 47 * u, Y + 16 * u, 48 * u, 32 * u, 1.6 * u);
    text(x, "Nos métiers", X + 5 * u, Y + 55.5 * u, serif(2.8 * u, 400), INK, .85);
    const ch = Math.max(5 * u, H - 62 * u);
    [A.photo2, A.photo3, A.photo].forEach((im, i) => cover(x, im, X + (5 + i * 31) * u, Y + 58.5 * u, 28 * u, ch, 1.2 * u));
    x.restore();
    x.globalAlpha = .85; x.strokeStyle = INK; x.lineWidth = Math.max(1.2, .35 * u); rr(x, X + .5, Y + .5, W - 1, H - 1, 3 * u); x.stroke(); x.globalAlpha = 1;
  }
  function drawPhone(x: Ctx, X: number, Y: number, W: number, H: number, { shop = false } = {}) {
    const u = W / 40;
    x.save(); rr(x, X, Y, W, H, 5 * u); x.clip();
    bar(x, X + 15 * u, Y + 2.2 * u, 10 * u, 1.6 * u, INK, .5);
    logo(x, X + 3.5 * u, Y + 6.5 * u, u * 1.2);
    text(x, "Menu", X + 29 * u, Y + 9 * u, sans(2.1 * u, 600), INK, .7);
    if (shop) {
      cover(x, A.photo3, X + 3 * u, Y + 13 * u, 34 * u, 28 * u, 2 * u);
      text(x, "Coffret signature", X + 3.4 * u, Y + 47 * u, serif(3.6 * u, 400), INK, .9);
      bar(x, X + 3.4 * u, Y + 50.5 * u, 22 * u, 1.5 * u, INK, .25); bar(x, X + 3.4 * u, Y + 53.5 * u, 15 * u, 1.5 * u, INK, .25);
      x.globalAlpha = .95; x.fillStyle = CACHET; rr(x, X + 3.4 * u, Y + 59 * u, 33 * u, 6 * u, 3 * u); x.fill(); x.globalAlpha = 1;
      x.textAlign = "center"; text(x, "Ajouter au panier", X + 20 * u, Y + 63 * u, sans(2.1 * u, 600), "#F6EFE8", .95); x.textAlign = "left";
      [0, 1].forEach(i => cover(x, i ? A.photo2 : A.photo, X + (3 + i * 17.5) * u, Y + 69 * u, 16 * u, 12 * u, 1.4 * u));
    } else {
      cover(x, A.photo, X + 3 * u, Y + 13 * u, 34 * u, 22 * u, 2 * u);
      text(x, "Votre marque", X + 3.4 * u, Y + 42 * u, serif(4.4 * u), INK, .92);
      text(x, "en grand.", X + 3.4 * u, Y + 47 * u, serif(4.4 * u), INK, .92);
      x.globalAlpha = .95; x.fillStyle = CACHET; rr(x, X + 3.4 * u, Y + 51 * u, 15 * u, 4.4 * u, 2.2 * u); x.fill(); x.globalAlpha = 1;
      text(x, "Nos métiers", X + 3.4 * u, Y + 62 * u, serif(3 * u, 400), INK, .85);
      [0, 1].forEach(i => cover(x, i ? A.photo3 : A.photo2, X + (3 + i * 17.5) * u, Y + 65 * u, 16 * u, 14 * u, 1.4 * u));
    }
    x.restore();
    x.globalAlpha = .9; x.strokeStyle = INK; x.lineWidth = Math.max(1.5, .7 * u); rr(x, X + 1, Y + 1, W - 2, H - 2, 5 * u); x.stroke(); x.globalAlpha = 1;
  }

  /* ── Renderer, lights, bench ── */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;   // soft, long shadows (PCF dots)
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const textures: THREE.Texture[] = [];
  const tex = (c: HTMLCanvasElement, mirror = false) => {
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, maxAniso);
    if (mirror) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; }
    textures.push(t); return t;
  };
  const data = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); textures.push(t); return t; };   // masks and bumps

  await pause();
  const scene = new THREE.Scene();
  // the room the brass and the lacquer mirror: a PMREM of three's RoomEnvironment. Its shaders are compiled first, in
  // parallel: three would otherwise wait for the GPU's compile in the middle of the page (a quarter of a second on a
  // desktop's D3D). A render target is bound meanwhile, as when the PMREM's cube camera draws the room: without it the
  // programs would differ (tone mapping, output colour space) and be compiled again
  const room = new RoomEnvironment(), warm = new THREE.WebGLRenderTarget(1, 1);
  renderer.setRenderTarget(warm);
  const roomReady = renderer.compileAsync(room, new THREE.PerspectiveCamera());
  renderer.setRenderTarget(null);
  try { await roomReady; } catch { /* compiled by the PMREM instead */ }
  warm.dispose();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(room, .04), env = envRT.texture;
  room.dispose();
  await pause();
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 40);

  // the lamp (warm, soft long shadows), the night (cool), a rim from the window behind, the paper’s bounce
  const lamp = new THREE.SpotLight("#ffd3a0", 0, 0, .5, .92, 2);
  // the shadow map is set once (three keeps the first map it makes); on phones a quarter of it, blurred as much on the
  // page (the band is small: the shadows stay soft, the blur passes cost a sixteenth)
  const small = o.band(), shadowSize = small ? 512 : 2048;
  lamp.castShadow = true; lamp.shadow.mapSize.set(shadowSize, shadowSize); lamp.shadow.bias = -.0005;
  lamp.shadow.radius = small ? 3.5 : 7; lamp.shadow.blurSamples = small ? 8 : 16;
  lamp.shadow.camera.near = .8; lamp.shadow.camera.far = 9;
  scene.add(lamp, lamp.target);
  const night = new THREE.HemisphereLight("#8a93b0", "#0b0d14", .46); scene.add(night);
  const rim = new THREE.DirectionalLight("#a9bce8", .4); rim.position.set(.8, 2.4, -3.5); scene.add(rim);
  const bounce = new THREE.DirectionalLight("#ffdcb5", .2); bounce.position.set(2.2, 1, 2.4); scene.add(bounce);

  // the bench: ink felt, fading into the page’s own ground at its edges
  const feltT = tex(feltTile(256)); feltT.wrapS = feltT.wrapT = THREE.RepeatWrapping; feltT.repeat.set(14, 14);
  const fade = canvas2d(256, 256);
  { const g = fade.x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, "#fff"); g.addColorStop(.34, "#fff"); g.addColorStop(.78, "#000"); fade.x.fillStyle = g; fade.x.fillRect(0, 0, 256, 256); }
  // its own glow is the page’s ground (#1C2333) once tone-mapped, so that only the lamp’s pool and the shadows show
  const glow = beforeToneMapping(GROUND, renderer.toneMappingExposure), feltAvg = new THREE.Color(30 / 255, 37 / 255, 54 / 255).convertSRGBToLinear();
  const bench = new THREE.Mesh(new THREE.CircleGeometry(7, 72), new THREE.MeshStandardMaterial({
    map: feltT, color: new THREE.Color(2.2, 2.2, 2.2), roughness: 1, alphaMap: data(fade.c), transparent: true,
    emissiveMap: feltT, emissive: new THREE.Color().setRGB(glow[0] / feltAvg.r, glow[1] / feltAvg.g, glow[2] / feltAvg.b, THREE.LinearSRGBColorSpace),
  }));
  bench.rotation.x = -Math.PI / 2; bench.receiveShadow = true; bench.renderOrder = -1; scene.add(bench);

  /* ── The book: boards in red cloth, spine, page blocks ── */
  const book = new THREE.Group(); scene.add(book);
  const clothT = tex(clothTile(256, "#5a1814")); clothT.wrapS = clothT.wrapT = THREE.RepeatWrapping; clothT.repeat.set(3, 4);
  const cloth = new THREE.MeshStandardMaterial({ map: clothT, roughness: .82 });
  const boardH = .008;
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new RoundedBoxGeometry(PW + .05, boardH, PH + .07, 2, .003), cloth);
    b.position.set(s * (PW + .05) / 2, boardH / 2, 0); b.castShadow = b.receiveShadow = true; book.add(b);
  }
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(.032, .032, PH + .07, 20, 1, true, Math.PI / 2, Math.PI), cloth);
  spine.rotation.x = Math.PI / 2; spine.position.set(0, .012, 0); book.add(spine);
  const edgeS = sheet(256, 64, TILE);
  for (let j = 0; j < 64; j += 2) { edgeS.x.globalAlpha = .16; edgeS.x.fillStyle = "#6b604f"; edgeS.x.fillRect(0, j, 256, 1); }
  edgeS.x.globalAlpha = 1;
  const edgeMat = new THREE.MeshStandardMaterial({ map: tex(edgeS.c), roughness: .95 });
  for (const s of [-1, 1]) {
    const blk = new THREE.Mesh(new THREE.BoxGeometry(PW - .004, T - boardH, PH), edgeMat);   // (its top lies under the pages)
    blk.position.set(s * (PW / 2 + .002), boardH + (T - boardH) / 2 - .0005, 0); blk.castShadow = blk.receiveShadow = true; book.add(blk);
  }
  { // the book’s contact shade on the felt (a canvas shadow, not ctx.filter: Safari draws no filter)
    const { c, x } = canvas2d(256, 192);
    x.shadowColor = "#000"; x.shadowBlur = 26; x.shadowOffsetX = 1000; x.fillStyle = "#000"; x.fillRect(34 - 1000, 30, 188, 132);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(2 * PW + .5, PH + .42), new THREE.MeshBasicMaterial({ color: "#05070c", alphaMap: data(c), transparent: true, opacity: .75, depthWrite: false }));
    shade.rotation.x = -Math.PI / 2; shade.position.y = .0006; scene.add(shade);
  }
  await pause();

  /* ── Page prints ── */
  // the visitors’ path on the audit page (page fractions: u across from the outer edge, v from the head to the foot)
  const PATH = [[.1, .9], [.24, .82], [.36, .72], [.47, .66], [.56, .55], [.66, .5], [.79, .43], [.93, .36]];
  const BREAKS = [[.415, .69], [.61, .525], [.86, .395]];
  const HOLE = { u: .43, v: .64, w: .368, h: .244 };      // the cut on the « Conçu en interne » page (w, h in units)
  const folio = (x: Ctx, side: "left" | "right") => { x.globalAlpha = .5; x.drawImage(tint(A.mono, 34, 26, INK), side === "left" ? 64 : PX - 98, PY - 86); x.globalAlpha = 1; };
  /** The chapter’s title on its left page, as large as it fits. */
  const heading = (x: Ctx, s: string) => {
    let px = 54; x.font = serif(px); track(x, -1.2);
    while (px > 30 && x.measureText(s).width > PX - 128) { px -= 2; x.font = serif(px); }
    track(x, 0); text(x, s, 64, 118, serif(px), INK, .9, -1.2);
  };
  function leftPage(k: number) {
    if (k === 0) {                                           // the endpaper: red, monograms tone on tone
      const s = sheet(PX, PY, TILE_RED, q), x = s.x, m = tint(A.mono, 40, 31, "#000");
      x.globalAlpha = .12;
      for (let r = 0, j = 30; j < PY + 40; j += 74, r++) for (let i = (r % 2) * 58 - 40; i < PX + 40; i += 116) x.drawImage(m, i, j);
      x.globalAlpha = 1; gutter(x, PX, PY, "right"); return s.c;
    }
    const s = sheet(PX, PY, TILE, q), x = s.x;
    heading(x, titles[k] ?? "");
    x.globalAlpha = .45; x.fillStyle = INK; x.fillRect(66, 146, 110, 1.4); x.globalAlpha = 1;
    if (k === 1) {                                           // the path, broken where the visitors get lost
      x.save(); x.globalAlpha = .6; x.strokeStyle = INK; x.lineWidth = 2.4; x.setLineDash([1.5, 9]); x.lineCap = "round";
      const P = PATH.map(([u, v]) => [u * PX, v * PY]), gaps = BREAKS.map(([u, v]) => [u * PX, v * PY]);
      for (let i = 0; i < P.length - 1; i++) {
        const [ax, ay] = P[i], [bx, by] = P[i + 1], mx = (ax + bx) / 2, my = (ay + by) / 2;
        if (gaps.some(([gx, gy]) => Math.hypot(gx - mx, gy - my) < 34)) continue;
        x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo(mx + (by - ay) * .2, my - (bx - ax) * .2, bx, by); x.stroke();
      }
      x.restore();
    }
    if (k === 2) {                                           // the cut: where the piece was, the page beneath in shade
      const X = (HOLE.u - HOLE.w / 2) * PX, Y = (HOLE.v - HOLE.h / PH / 2) * PY, W = HOLE.w * PX, H = HOLE.h / PH * PY;
      x.save(); x.globalAlpha = .22; x.strokeStyle = "#5b5a58"; x.lineWidth = 1;          // pencil construction lines
      for (const yy of [Y, Y + H]) { x.beginPath(); x.moveTo(X - 46, yy); x.lineTo(X + W + 46, yy); x.stroke(); }
      for (const xx of [X, X + W]) { x.beginPath(); x.moveTo(xx, Y - 46); x.lineTo(xx, Y + H + 46); x.stroke(); }
      x.restore();
      x.fillStyle = "rgba(70,58,44,.30)"; x.fillRect(X, Y, W, H);
      const g = x.createLinearGradient(0, Y, 0, Y + 26); g.addColorStop(0, "rgba(40,30,20,.45)"); g.addColorStop(1, "rgba(40,30,20,0)"); x.fillStyle = g; x.fillRect(X, Y, W, 26);
      const g2 = x.createLinearGradient(X, 0, X + 20, 0); g2.addColorStop(0, "rgba(40,30,20,.35)"); g2.addColorStop(1, "rgba(40,30,20,0)"); x.fillStyle = g2; x.fillRect(X, Y, 20, H);
      x.globalAlpha = .7; x.strokeStyle = "#3b3128"; x.lineWidth = 1.2; x.strokeRect(X, Y, W, H); x.globalAlpha = 1;
    }
    if (k === 5) {                                           // the same site, stamped again and again
      for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
        const X = 70 + c * 200 + (Math.random() - .5) * 10, Y = PY * .4 + r * 150 + (Math.random() - .5) * 8;
        x.save(); x.translate(X + 80, Y + 50); x.rotate((Math.random() - .5) * .05); x.translate(-80, -50);
        x.globalAlpha = .22 + Math.random() * .2; x.strokeStyle = "#4c4c4c"; x.lineWidth = 3; rr(x, 0, 0, 160, 104, 8); x.stroke();
        x.fillStyle = "#4c4c4c"; rr(x, 14, 18, 70, 12, 6); x.fill(); rr(x, 14, 38, 50, 8, 4); x.fill(); x.fillRect(96, 16, 50, 50); rr(x, 14, 76, 30, 12, 6); x.fill();
        x.restore();
      }
    }
    folio(x, "left"); gutter(x, PX, PY, "right");
    return s.c;
  }
  function rightPage(k: number) {
    const s = sheet(PX, PY, TILE, q), x = s.x;
    if (k === 4) { x.globalAlpha = .14; x.fillStyle = INK; for (let i = 0; i < 3; i++) x.fillRect(90, PY * (.3 + i * .12), PX - 180, 1.2); x.globalAlpha = 1; }
    folio(x, "right"); gutter(x, PX, PY, "left");
    return s.c;
  }

  /* ── Materials ── */
  const backMat = new THREE.MeshStandardMaterial({ map: tex(sheet(128, 128, TILE).c), roughness: .95 });
  const pieceEdge = new THREE.MeshStandardMaterial({ color: "#e9e3d7", roughness: .9 });
  const greyEdge = new THREE.MeshStandardMaterial({ color: "#a9a7a2", roughness: .9 });
  const lacquer = new THREE.MeshPhysicalMaterial({ color: CACHET, roughness: .26, clearcoat: 1, clearcoatRoughness: .1, envMap: env, envMapIntensity: .55 });
  const brass = new THREE.MeshStandardMaterial({ color: LAITON, metalness: 1, roughness: .3, envMap: env, envMapIntensity: 1 });
  const steel = new THREE.MeshStandardMaterial({ color: "#cfd3da", metalness: 1, roughness: .26, envMap: env, envMapIntensity: 1 });
  const wood = new THREE.MeshStandardMaterial({ color: "#6e4a2e", roughness: .55, envMap: env, envMapIntensity: .3 });

  /* ── Pieces ── */
  /** A box whose four edges are one group (0), its front (+z) and back (-z) the next two: three draw calls, not six. */
  const board = (w: number, h: number, d: number) => {
    const g = new THREE.BoxGeometry(w, h, d);      // faces in order +x, -x, +y, -y, +z, -z, six indices each
    g.clearGroups(); g.addGroup(0, 24, 0); g.addGroup(24, 6, 1); g.addGroup(30, 6, 2);
    return g;
  };
  const repaints: (() => void)[] = [];                 // pieces that print the visitor’s address
  // the pieces' prints wait in a queue, printed after the spreads are built, in slices short enough for the page to stay
  // responsive (all at once, they are a few hundred milliseconds on a modest phone)
  const prints: (() => void)[] = [];
  /** A printed paper piece standing on its base line (its local origin at the middle of its base, unless centred). */
  function card(w: number, h: number, draw: Draw, { tile = TILE, alpha = false, holes = false, address = false, centred = false } = {}) {
    const s = sheet(w * RES, h * RES, tile, q, true);
    const map = tex(s.c);
    const paint = () => { s.fill(); draw(s.x, s.w, s.h); map.needsUpdate = true; };
    prints.push(paint); if (address) repaints.push(paint);
    let mesh: THREE.Mesh;
    if (alpha) {      // a cut-out (a figure, a sign): one plane, its outline from the print’s alpha
      mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: .92, alphaTest: .5, alphaToCoverage: true, side: THREE.DoubleSide }));
    } else {          // a board with its edges (windows cut in it where the print is transparent)
      const front = new THREE.MeshStandardMaterial({ map, roughness: .9, alphaTest: holes ? .5 : 0, alphaToCoverage: holes });
      mesh = new THREE.Mesh(board(w, h, PT), [tile === TILE_GREY ? greyEdge : pieceEdge, front, backMat]);
    }
    if (alpha || holes) mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ map, alphaTest: .5 });   // shadows with the holes
    if (!centred) mesh.position.y = h / 2;
    mesh.castShadow = mesh.receiveShadow = true; mesh.userData.w = w;
    return mesh;
  }
  // the contact shade where a piece meets the page
  const ao = canvas2d(64, 64);
  { const x = ao.x, g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, "#000"); g.addColorStop(.5, "#fff"); g.addColorStop(1, "#000"); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const h = x.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, "rgba(0,0,0,1)"); h.addColorStop(.12, "rgba(0,0,0,0)"); h.addColorStop(.88, "rgba(0,0,0,0)"); h.addColorStop(1, "rgba(0,0,0,1)"); x.fillStyle = h; x.fillRect(0, 0, 64, 64); }
  const aoT = data(ao.c);
  function aoDecal(w: number) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.1, .07), new THREE.MeshBasicMaterial({ color: "#20160c", alphaMap: aoT, transparent: true, opacity: 0, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = .0009; return m;
  }
  /** A piece on a page: its base line at (cx, z), cx from -.5 (the page’s left edge) to .5, rising on its hinge. */
  function stand(obj: THREE.Object3D, cx: number, z: number, { delay = 0, turn = 0, flat = false, ao: shade = true } = {}): Stand {
    const group = new THREE.Group(); group.position.set((cx + .5) * PW, .0008, z); group.rotation.y = turn;
    const hinge = new THREE.Group(); hinge.add(obj); group.add(hinge);
    const decal = shade && !flat ? aoDecal(obj.userData.w || .2) : null; if (decal) group.add(decal);
    return { group, hinge, delay, flat, decal, x: (cx + .5) * PW, z };
  }
  /** A little paper visitor, as in the stand maquettes (no one in particular). */
  function silhouette(x: Ctx, w: number, h: number, k: number) {
    cut(x, w, h, m => {
      const cx = w / 2, u = h / 100, st = k % 2 ? 3 * u : -3 * u;
      m.beginPath(); m.arc(cx, 9 * u, 7.5 * u, 0, 7); m.fill();
      rr(m, cx - 11 * u, 18 * u, 22 * u, 40 * u, 9 * u); m.fill();
      rr(m, cx - 9 * u + st, 52 * u, 7.5 * u, 48 * u, 3.5 * u); m.fill(); rr(m, cx + 1.5 * u - st, 52 * u, 7.5 * u, 48 * u, 3.5 * u); m.fill();
      rr(m, cx - 15 * u, 20 * u, 6 * u, 32 * u, 3 * u); m.fill(); rr(m, cx + 9 * u, 20 * u, 6 * u, 32 * u, 3 * u); m.fill();
    });
  }
  const figure = (k: number, h = .13) => card(h * .36, h, (x, w, hh) => silhouette(x, w, hh, k), { alpha: true, tile: k % 3 === 2 ? TILE_INK : TILE_GREY });
  const lacquerBox = (w: number, h: number, d: number, r = .012) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), lacquer); m.castShadow = m.receiveShadow = true; return m; };
  function pin() {
    const g = new THREE.Group();
    const needle = new THREE.Mesh(new THREE.CylinderGeometry(.0018, .0018, .075, 6), steel); needle.position.y = .0375;
    const head = new THREE.Mesh(new THREE.SphereGeometry(.0135, 24, 16), lacquer); head.position.y = .078;
    needle.castShadow = head.castShadow = true; g.add(needle, head); g.userData.w = .03; return g;
  }
  function waxSeal(r: number) {
    const geo = new THREE.CylinderGeometry(r, r * 1.03, r * .3, 64, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {       // an irregular edge, as poured wax
      const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z); if (d < 1e-5) continue;
      const a = Math.atan2(z, x), k = 1 + .06 * Math.sin(a * 5 + 1.3) + .04 * Math.sin(a * 9 + .4) + .025 * Math.sin(a * 17);
      p.setX(i, x * k); p.setZ(i, z * k);
    }
    geo.computeVertexNormals();
    const { c, x } = canvas2d(256, 256);
    x.fillStyle = "#7a7a7a"; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = "#cfcfcf"; x.lineWidth = 9; x.beginPath(); x.arc(128, 128, 96, 0, 7); x.stroke();
    x.drawImage(tint(A.mono, 150, 116, "#e6e6e6"), 53, 70);
    const top = new THREE.MeshPhysicalMaterial({ color: "#9a2c24", roughness: .38, clearcoat: .7, clearcoatRoughness: .3, bumpMap: data(c), bumpScale: 3, envMap: env, envMapIntensity: .5 });
    const m = new THREE.Mesh(geo, [lacquer, top, lacquer]); m.castShadow = true; return m;
  }

  /* ── The spreads: each gives the pieces of its left page (L) and right page (R), and what moves inside it ── */
  const loupe: { tex: THREE.CanvasTexture | null; group: THREE.Group | null } = { tex: null, group: null };
  function spread0(): Spread {
    const L: Stand[] = [], R: Stand[] = [];
    // the site as a tunnel book: the scene at the back (the photograph), the title in Vergé cut letters, the browser in front
    const back = card(.8, .5, (x, w, h) => { cover(x, A.photo, 0, 0, w, h, 0); x.fillStyle = "rgba(20,14,10,.18)"; x.fillRect(0, 0, w, h); });
    const letters = card(.5, .28, (x, w, h) => {
      cut(x, w, h, m => {
        m.font = serif(h * .26, 400); track(m, -h * .007);
        m.fillText("Votre marque", w * .02, h * .4); m.fillText("en grand.", w * .02, h * .7);
        rr(m, w * .025, h * .07, w * .2, h * .03, h * .015); m.fill();
      });
    }, { alpha: true });
    const cta = lacquerBox(.13, .036, .016, .017); cta.position.set(-.25 + .075, -.14 + .055, .012); letters.add(cta);
    const front = card(.86, .6, (x, w, h) => {
      const u = w / 100;
      chrome(x, 0, 0, w, u); nav(x, 0, 6 * u, w, u);
      x.globalCompositeOperation = "destination-out"; rr(x, 3.5 * u, 15.5 * u, w - 7 * u, h - 19.5 * u, 1.8 * u); x.fill(); x.globalCompositeOperation = "source-over";
      x.globalAlpha = .85; x.strokeStyle = INK; x.lineWidth = Math.max(1.4, .35 * u);
      rr(x, 1, 1, w - 2, h - 2, 3 * u); x.stroke(); rr(x, 3.5 * u, 15.5 * u, w - 7 * u, h - 19.5 * u, 1.8 * u); x.stroke(); x.globalAlpha = 1;
    }, { holes: true, address: true });
    R.push(stand(back, .02, -.5), stand(letters, .01, -.41, { delay: .12 }), stand(front, 0, -.3, { delay: .22 }));
    ([[-.28, .02, 0], [.06, .16, 1], [.24, .06, 2]] as const).forEach(([cx, z, i]) => R.push(stand(figure(i, .13 + i * .006), cx, z, { delay: .38 + i * .07, turn: (i - 1) * .35 })));
    // on the endpaper, the application
    L.push(stand(card(.27, .52, (x, w, h) => drawPhone(x, 0, 0, w, h)), .24, -.14, { delay: .16, turn: .32 }));
    L.push(stand(figure(3, .125), -.1, .2, { delay: .4, turn: .5 }));
    return { L, R };
  }
  function spread1(): Spread {
    const L: Stand[] = [], R: Stand[] = [];
    R.push(stand(card(.74, .5, (x, w, h) => drawSite(x, 0, 0, w, h), { address: true }), .04, -.42));
    // the loupe: a brass ring on its handle; its lens shows the site behind it, magnified about two times
    const big = sheet(.74 * RES * 2, .5 * RES * 2, TILE, q, true);
    const lensT = tex(big.c); lensT.repeat.set(.13 / .74, .13 / .5);
    const printLens = () => { big.fill(); drawSite(big.x, 0, 0, big.w, big.h); lensT.needsUpdate = true; };
    prints.push(printLens); repaints.push(printLens);
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.13, .012, 14, 72), brass); ring.castShadow = true;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(.124, 72), new THREE.MeshPhysicalMaterial({ map: lensT, roughness: .04, clearcoat: 1, clearcoatRoughness: .02, envMap: env, envMapIntensity: .7 }));
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(.012, .016, .2, 18), brass); handle.position.y = -.235; handle.castShadow = true;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .02, 18), brass); collar.position.y = -.14;
    g.add(ring, lens, handle, collar); g.position.y = .335; g.rotation.z = -.16; g.userData.w = .1;
    R.push(stand(g, 0, -.16, { delay: .2 }));
    loupe.tex = lensT; loupe.group = g;
    // the visitors on their path, and the pins where it breaks. While the spread opens they walk, each to the place where
    // the path breaks before it: pulled by the scroll like the tab of a pop-up book, forward and back, never on their own
    const seg = [0];
    for (let i = 1; i < PATH.length; i++) seg.push(seg[i - 1] + Math.hypot((PATH[i][0] - PATH[i - 1][0]) * PW, (PATH[i][1] - PATH[i - 1][1]) * PH));
    const total = seg[seg.length - 1];
    /** A point of the path at a fraction of its length (page fractions, as PATH). */
    const along = (f: number): [number, number] => {
      const d = clamp(f) * total; let i = 1; while (i < seg.length - 1 && seg[i] < d) i++;
      const t = (d - seg[i - 1]) / (seg[i] - seg[i - 1] || 1);
      return [lerp(PATH[i - 1][0], PATH[i][0], t), lerp(PATH[i - 1][1], PATH[i][1], t)];
    };
    // (from, to: fractions of the path; each walk ends just before a break, BREAKS lying at .38, .65 and .92 of it)
    const walkers = ([[.03, .35, 0], [.45, .625, 1], [.72, .895, 2]] as const).map(([from, to, i]) => {
      const [u, v] = along(from), st = stand(figure(i), u - .5, (v - .5) * PH, { delay: .2 + i * .08, turn: .35 });
      L.push(st); return { st, from, to };
    });
    BREAKS.forEach(([u, v], i) => { const p = pin(); p.rotation.z = (i - 1) * .14; p.rotation.x = .1; L.push(stand(p, u - .5, (v - .5) * PH, { delay: .3 + i * .06, ao: false })); });
    // the walk: through the whole hold, from the leaf's landing to the next leaf's lift (the spread is never a still
    // image while it is read; in reduced motion, arrived), a little hop at each step
    const update = (s: number) => {
      const w = reduce ? 1 : smooth((s - (1 - HOLD)) / (2 * HOLD)), going = w > 0 && w < 1;
      for (const { st, from, to } of walkers) {
        const f = lerp(from, to, w), [u, v] = along(f), step = f * total / .034 * Math.PI;   // a step every quarter figure
        st.x = u * PW; st.z = (v - .5) * PH;                                        // (placed on the paper by ride())
        st.hinge.position.y = going ? Math.abs(Math.sin(step)) * .004 : 0;
        st.hinge.rotation.z = going ? Math.sin(step) * .06 : 0;
      }
    };
    return { L, R, update };
  }
  function spread2(): Spread {
    const L: Stand[] = [], R: Stand[] = [];
    const site = card(.78, .54, (x, w, h) => drawSite(x, 0, 0, w, h, { hole: true }), { holes: true, address: true });
    const siteStand = stand(site, 0, -.38); R.push(siteStand);
    // the piece, first lying in its cut on the left page, then lifted, carried over the fold and slotted in
    const printPiece: Draw = (x, w, h) => { cover(x, A.photo, 0, 0, w, h, 6); x.globalAlpha = .5; x.strokeStyle = INK; x.lineWidth = 2; rr(x, 1, 1, w - 2, h - 2, 6); x.stroke(); x.globalAlpha = 1; };
    const lying = card(HOLE.w, HOLE.h, printPiece, { centred: true }); lying.rotation.x = -Math.PI / 2; lying.position.y = PT / 2;
    const lyingG = stand(lying, HOLE.u - .5, (HOLE.v - .5) * PH, { flat: true }); L.push(lyingG);
    const moving = card(HOLE.w, HOLE.h, printPiece, { centred: true }); siteStand.hinge.add(moving);   // rides the site’s hinge
    // its path, in the site’s hinge frame (the site’s base line at x .5, z -.38 of the right page)
    const o = new THREE.Vector3(.5, .0008, -.38);
    const path = new THREE.CatmullRomCurve3(([[-1 + HOLE.u, PT / 2 + .0015, (HOLE.v - .5) * PH], [-.36, .24, .1], [.38, .45, -.12], [.664, .29, -.38]] as const)
      .map(([x, y, z]) => new THREE.Vector3(x - o.x, y - o.y, z - o.z)), false, "centripetal");
    // the tools of the cut, lying on the left page: a steel ruler and a scalpel
    const scale = sheet(520, 46, TILE); scale.x.fillStyle = "#d9dde3"; scale.x.fillRect(0, 0, 520, 46);
    for (let i = 0; i < 52; i++) { scale.x.fillStyle = "#2b2f36"; scale.x.fillRect(8 + i * 9.8, 0, 1.2, i % 5 ? 9 : 17); }
    const rulerGeo = new THREE.BoxGeometry(.52, .0025, .046);   // its scale on the top face (+y), steel elsewhere
    rulerGeo.clearGroups(); rulerGeo.addGroup(0, 12, 0); rulerGeo.addGroup(12, 6, 1); rulerGeo.addGroup(18, 18, 0);
    const ruler = new THREE.Mesh(rulerGeo, [steel, new THREE.MeshStandardMaterial({ map: tex(scale.c), metalness: .9, roughness: .3, envMap: env })]);
    ruler.position.y = .00125; ruler.castShadow = ruler.receiveShadow = true;
    L.push(stand(ruler, -.02, .43, { flat: true, turn: .08 }));
    const scalpel = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.0055, .0065, .15, 12), steel); shaft.rotation.z = Math.PI / 2;
    const blade = new THREE.Mesh(new THREE.ConeGeometry(.007, .04, 3), steel); blade.rotation.z = -Math.PI / 2; blade.position.x = .093; blade.scale.z = .25;
    scalpel.add(shaft, blade); scalpel.position.y = .0065; shaft.castShadow = blade.castShadow = true;
    L.push(stand(scalpel, .3, .1, { flat: true, turn: -.7 }));
    // the flight: from the moment the leaf has landed to a little after the chapter’s middle (in reduced motion, done)
    const update = (s: number) => {
      const t = reduce ? 1 : smooth((s - (2 - HOLD + .02)) / .34);
      lyingG.group.visible = t <= 0 && lyingG.group.visible;
      moving.visible = t > 0;
      if (t > 0) {
        const e = ease(t);
        moving.position.copy(path.getPoint(e));
        moving.rotation.set(-Math.PI / 2 * (1 - smooth(e / .32)), 0, Math.sin(e * Math.PI) * .12);
      }
    };
    return { L, R, update };
  }
  function spread3(): Spread {
    const L: Stand[] = [], R: Stand[] = [];
    const inside = card(.56, .36, (x, w, h) => cover(x, A.photo2, 0, 0, w, h, 0));
    const facade = card(.64, .46, (x, w, h) => {
      const u = w / 100;
      text(x, "Boutique", 6 * u, 11 * u, serif(6 * u, 400), INK, .88);
      x.globalCompositeOperation = "destination-out"; rr(x, 6 * u, 17 * u, 52 * u, h - 23 * u, 1.4 * u); x.fill(); rr(x, 66 * u, 26 * u, 26 * u, h - 26 * u, 1.4 * u); x.fill(); x.globalCompositeOperation = "source-over";
      x.globalAlpha = .85; x.strokeStyle = INK; x.lineWidth = 3; x.strokeRect(1.5, 1.5, w - 3, h - 3); rr(x, 6 * u, 17 * u, 52 * u, h - 23 * u, 1.4 * u); x.stroke(); x.globalAlpha = 1;
    }, { holes: true });
    const awning = card(.68, .13, (x, w, h) => { for (let i = 0; i < 9; i++) { x.globalAlpha = .94; x.fillStyle = i % 2 ? VERGE : CACHET; x.fillRect(i * w / 9, 0, w / 9 + 1, h); } x.globalAlpha = 1; }, { centred: true });
    // the awning hangs from its top edge, folded flat on the facade, and unfolds as the facade stands up (a pop-up fold)
    const fold = new THREE.Group(); fold.position.set(0, .265, .002); facade.add(fold);
    awning.position.y = -.065; fold.add(awning);
    const facadeSt = stand(facade, -.04, -.36, { delay: .1 });
    R.push(stand(inside, -.03, -.5), facadeSt);
    R.push(stand(card(.27, .52, (x, w, h) => drawPhone(x, 0, 0, w, h, { shop: true })), .24, -.04, { delay: .22, turn: -.2 }));
    ([[-.3, .2, 0], [-.1, .3, 2]] as const).forEach(([cx, z, i]) => R.push(stand(figure(i), cx, z, { delay: .32 + i * .04, turn: .3 })));
    const box = (w: number, h: number, d: number, col: string) => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, .004), new THREE.MeshStandardMaterial({ color: col, roughness: .85 }));
      m.position.y = h / 2; m.castShadow = m.receiveShadow = true; m.userData.w = w; return m;
    };
    L.push(stand(box(.2, .13, .15, "#e8e1d4"), .06, .1, { delay: .1, turn: .2 }), stand(box(.13, .1, .11, "#2a3350"), .26, .2, { delay: .2, turn: -.15 }), stand(box(.1, .075, .09, CACHET), .32, -.02, { delay: .28, turn: .35 }));
    // (the facade's rise, read back from its hinge: in the second half of it the awning opens)
    const update = () => { const rise = 1 + facadeSt.hinge.rotation.x / (Math.PI / 2); fold.rotation.x = -.04 - .96 * smooth((rise - .45) / .55); };
    return { L, R, update };
  }
  function spread4(): Spread {
    const L: Stand[] = [], R: Stand[] = [];
    ([[-.44, .44, true], [-.24, .3, false], [-.05, .18, false]] as const).forEach(([z, h, yours], i) => {
      const c = card(.74, h, (x, w, hh) => {
        const u = w / 100;
        if (yours) cover(x, A.photo, 4 * u, 4 * u, 22 * u, hh - 8 * u, 1.5 * u);
        const x0 = yours ? 30 * u : 5 * u;
        text(x, yours ? state.address : "un-autre-site.fr", x0, 9 * u, sans(3 * u, 500), INK, .6);
        bar(x, x0, 12.5 * u, 52 * u, 3.4 * u, INK, yours ? .85 : .35);
        bar(x, x0, 18.5 * u, 60 * u, 1.8 * u, INK, .22); bar(x, x0, 22.5 * u, 44 * u, 1.8 * u, INK, .22);
      }, { tile: yours ? TILE : TILE_GREY, address: yours });
      R.push(stand(c, 0, z, { delay: i * .12 }));
      if (yours) { const mark = lacquerBox(.026, h * .9, .012, .006); mark.position.set(-.37 - .016, 0, .01); c.add(mark); }
    });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .42, 12), brass); post.position.y = .21; post.castShadow = true;
    const sign = card(.38, .095, (x, w, h) => {
      cut(x, w, h, m => { m.beginPath(); m.moveTo(0, 0); m.lineTo(w - h * .55, 0); m.lineTo(w, h / 2); m.lineTo(w - h * .55, h); m.lineTo(0, h); m.closePath(); m.fill(); });
      text(x, state.address, w * .07, h * .64, sans(h * .36, 600), INK, .85);
    }, { alpha: true, address: true, centred: true });
    // the sign turns on its post: folded along it, it swings open as the post stands up
    const swing = new THREE.Group(); swing.position.set(0, .36, .01); sign.position.x = .17; swing.add(sign);
    const signpost = new THREE.Group(); signpost.add(post, swing); signpost.userData.w = .05;
    const postSt = stand(signpost, .1, -.05, { delay: .15, turn: -.25 });
    L.push(postSt);
    L.push(stand(figure(1), -.2, .18, { delay: .3, turn: .5 }));
    const update = () => { const rise = 1 + postSt.hinge.rotation.x / (Math.PI / 2); swing.rotation.y = 1.35 * (1 - smooth((rise - .3) / .7)); };
    return { L, R, update };
  }
  function spread5(): Spread {
    const L: Stand[] = [], R: Stand[] = [];
    const grey: Draw = (x, w, h) => {
      const u = w / 100; x.globalAlpha = .5; x.strokeStyle = "#4c4c4c"; x.lineWidth = 2; x.strokeRect(1, 1, w - 2, h - 2); x.globalAlpha = 1;
      bar(x, 8 * u, 18 * u, 44 * u, 8 * u, "#4c4c4c", .45); bar(x, 8 * u, 32 * u, 30 * u, 5 * u, "#4c4c4c", .3);
      x.globalAlpha = .26; x.fillStyle = "#4c4c4c"; x.fillRect(58 * u, 14 * u, 34 * u, 34 * u); x.globalAlpha = 1; bar(x, 8 * u, 46 * u, 18 * u, 8 * u, "#4c4c4c", .4);
    };
    for (let i = 0; i < 6; i++) { const row = i < 3 ? 0 : 1, col = i % 3; R.push(stand(card(.25, .17, grey, { tile: TILE_GREY }), -.3 + col * .3, -.54 + row * .16, { delay: col * .04 + row * .08 })); }
    const yours = card(.46, .32, (x, w, h) => drawSite(x, 0, 0, w, h), { address: true });
    const seal = waxSeal(.04); seal.rotation.x = Math.PI / 2; seal.position.set(.23 - .065, -.16 + .07, PT / 2 + .006); yours.add(seal);
    R.push(stand(yours, .05, -.08, { delay: .3 }));
    // the stamp that makes them all the same
    const stamp = new THREE.Group();
    const knob = new THREE.Mesh(new THREE.SphereGeometry(.03, 24, 16), wood); knob.position.y = .17;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(.014, .022, .11, 20), wood); neck.position.y = .1;
    const block = new THREE.Mesh(new RoundedBoxGeometry(.16, .035, .11, 2, .006), wood); block.position.y = .03;
    const rubber = new THREE.Mesh(new THREE.BoxGeometry(.15, .012, .1), new THREE.MeshStandardMaterial({ color: "#3c3c3e", roughness: .9 })); rubber.position.y = .006;
    for (const m of [knob, neck, block, rubber]) { m.castShadow = m.receiveShadow = true; stamp.add(m); }
    const stampSt = stand(stamp, .2, .02, { flat: true, turn: -.3 });
    L.push(stampSt);
    L.push(stand(figure(0, .13), -.26, .24, { delay: .3, turn: .6 }));
    // once the leaf has landed, the stamp is lifted, carried onto the imprint beside it and pressed there: once more the
    // same site (the offset is on the page, turned into the stamp's own frame)
    const press = new THREE.Vector3(.064, 0, .125).applyAxisAngle(new THREE.Vector3(0, 1, 0), .3);
    const update = (s: number) => {
      const w = reduce ? 1 : smooth((s - (N - 1 - HOLD)) / HOLD), go = smooth(w / .72), up = Math.sin(Math.PI * smooth(w / .84));
      // the rubber gives as it presses (squashed on its face, the stamp sinking with it), then springs back
      const give = w > .84 ? .35 * Math.sin(Math.PI * clamp((w - .84) / .16)) : 0;
      rubber.scale.y = 1 - give; rubber.position.y = .006 * (1 - give);
      stampSt.hinge.position.set(press.x * go, .085 * up - .012 * give, press.z * go);
      stampSt.hinge.rotation.z = .14 * up * (1 - go * .6);             // held by its knob, it leans the way it goes
    };
    return { L, R, update };
  }

  /* ── Leaves (one per turn) and the two still page tops ── */
  const leaves: Leaf[] = [];
  /** Leaf i: its front is spread i's right page, its back spread i + 1's left page (both printed by the caller). */
  function makeLeaf(i: number, front: HTMLCanvasElement, back: HTMLCanvasElement): Leaf {
    const geo = new THREE.PlaneGeometry(PW, PH, SEG, ROWS); geo.rotateX(-Math.PI / 2); geo.translate(PW / 2, 0, 0);
    const base = Float32Array.from(geo.attributes.position.array as ArrayLike<number>);
    const frontM = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex(front), roughness: .93, side: THREE.FrontSide }));
    const backM = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex(back, true), roughness: .93, side: THREE.BackSide }));
    frontM.castShadow = backM.castShadow = frontM.receiveShadow = backM.receiveShadow = true;
    const pivot = new THREE.Group(); pivot.add(frontM, backM);
    const rigid = new THREE.Group(); pivot.add(rigid);                 // turns rigidly with the leaf’s spine angle
    const frontF = new THREE.Group(); rigid.add(frontF);               // the right page’s pieces (spread i)
    const backF = new THREE.Group(); backF.rotation.z = Math.PI; backF.position.x = PW; rigid.add(backF);   // the next left page’s
    book.add(pivot);
    return { i, geo, base, pivot, rigid, frontF, backF, key: "", front: [], back: [], a: 0, lift: 0 };
  }
  for (let i = 0; i < N - 1; i++) {                  // (a page print at a time: each is a full page)
    const front = rightPage(i); await pause();
    const back = leftPage(i + 1); leaves.push(makeLeaf(i, front, back)); await pause();
  }
  const pageMat = (c: HTMLCanvasElement) => new THREE.MeshStandardMaterial({ map: tex(c), roughness: .93 });
  const leftTop = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), pageMat(leftPage(0))); leftTop.rotation.x = -Math.PI / 2; leftTop.position.set(-PW / 2, T, 0); leftTop.receiveShadow = true; book.add(leftTop);
  const rightTop = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), pageMat(rightPage(N - 1))); rightTop.rotation.x = -Math.PI / 2; rightTop.position.set(PW / 2, T, 0); rightTop.receiveShadow = true; book.add(rightTop);
  const leftStatic = new THREE.Group(); leftStatic.position.set(-PW, T, 0); book.add(leftStatic);
  const rightStatic = new THREE.Group(); rightStatic.position.set(0, T, 0); book.add(rightStatic);

  await pause();
  const spreads: Spread[] = [];
  for (const make of [spread0, spread1, spread2, spread3, spread4, spread5]) { spreads.push(make()); await pause(); }
  for (let i = 0, t = performance.now(); i < prints.length; i++) {
    prints[i]();
    if (performance.now() - t > 12) { await pause(); t = performance.now(); }
  }
  const pieces = spreads.map((sp, k) => {
    const lf = k === 0 ? leftStatic : leaves[k - 1].backF;
    const rf = k === N - 1 ? rightStatic : leaves[k].frontF;
    sp.L.forEach(st => lf.add(st.group)); sp.R.forEach(st => rf.add(st.group));
    // the pieces on a leaf ride its paper (ride()): their lean on the page, then their own turn (hence the order)
    if (k > 0) leaves[k - 1].back.push(...sp.L);
    if (k < N - 1) leaves[k].front.push(...sp.R);
    return [...sp.L, ...sp.R];
  });
  leaves.forEach(lf => [...lf.front, ...lf.back].forEach(st => { st.group.rotation.order = "ZYX"; }));

  /** Bends a leaf: the angle a at the spine, a curl that trails the turn, the foot of the page a little ahead of its head
   *  (a page is turned by its corner), and the lift of that corner under the pointer (the peel). Each row of the leaf is
   *  laid column by column from the spine, so the paper bends and twists but never stretches. */
  /** The paper's angle on a leaf turned to a, at a fraction um of its width from the spine, on the row at zf (-1 at the
   *  head of the page, 1 at its foot, the reader's side): the turn, the foot a little ahead of the head (a page is turned
   *  by its corner), the curl that trails, and the lift of the foot corner under the pointer (the peel). */
  const paperAngle = (a: number, lift: number, zf: number, um: number) =>
    a + .16 * Math.sin(a) * zf * um - .62 * Math.sin(a) * Math.pow(um, 1.5) + lift * smooth((zf + .2) / 1.2) * smooth((um - .4) / .6);
  /** Bends a leaf to the angle a at its spine (and the corner lift): each row of the paper is laid column by column from
   *  the spine along paperAngle, so the paper bends and twists but never stretches. */
  function bendLeaf(lf: Leaf, a: number, lift = 0) {
    lf.a = a; lf.lift = lift;
    const key = a.toFixed(5) + "/" + lift.toFixed(4); if (lf.key === key) return; lf.key = key;
    const p = lf.geo.attributes.position as THREE.BufferAttribute, arr = p.array as Float32Array, base = lf.base, cols = SEG + 1, ds = PW / SEG;
    for (let r = 0; r <= ROWS; r++) {
      const zf = base[r * cols * 3 + 2] / (PH / 2);
      let X = 0, Y = 0;
      for (let c = 0; c < cols; c++) {
        if (c > 0) { const th = paperAngle(a, lift, zf, (c - .5) / SEG); X += Math.cos(th) * ds; Y += Math.sin(th) * ds; }
        const idx = (r * cols + c) * 3; arr[idx] = X; arr[idx + 1] = Y; arr[idx + 2] = base[idx + 2];
      }
    }
    p.needsUpdate = true; lf.geo.computeVertexNormals(); lf.geo.computeBoundingSphere();
    lf.rigid.rotation.z = a;
  }
  /** Sets the pieces of a leaf's side on its paper: the rigid frame turns them with the spine only, so where the paper
   *  curls in the turn, twists or lifts at the corner, each piece is moved onto it and leans with it (the same sum as
   *  bendLeaf's, so a piece stands on the paper that is drawn, never sunk into it). */
  function ride(lf: Leaf, list: Stand[], back: boolean) {
    const ds = PW / SEG, ca = Math.cos(lf.a), sa = Math.sin(lf.a);
    for (const st of list) {
      if (!st.group.visible) continue;
      const d = back ? PW - st.x : st.x, zf = st.z / (PH / 2), n = Math.min(SEG, d / ds), whole = Math.floor(n);
      let X = 0, Y = 0;
      for (let c = 1; c <= whole; c++) { const th = paperAngle(lf.a, lf.lift, zf, (c - .5) / SEG); X += Math.cos(th) * ds; Y += Math.sin(th) * ds; }
      const th = paperAngle(lf.a, lf.lift, zf, (whole + .5) / SEG); X += Math.cos(th) * (n - whole) * ds; Y += Math.sin(th) * (n - whole) * ds;
      // into the rigid frame (turned by a): the offset from where the rigid page would put it, and the lean
      const rx = X * ca + Y * sa - d, ry = -X * sa + Y * ca;
      st.group.position.set(back ? st.x - rx : st.x + rx, .0008 + (back ? -ry : ry), st.z);
      st.group.rotation.z = paperAngle(lf.a, lf.lift, zf, d / PW) - lf.a;
    }
  }

  /* ── Camera shots: target (book space), azimuth° (0 = from the reader, + from the right), elevation°, zoom ── */
  const SHOTS = [
    { at: [.4, .24, -.26], az: -12, el: 24, zoom: .76 },
    { at: [.06, .16, -.1], az: 14, el: 33, zoom: .84 },
    { at: [.1, .2, -.1], az: -6, el: 37, zoom: .88 },
    { at: [.3, .22, -.26], az: 18, el: 26, zoom: .8 },
    { at: [.26, .18, -.24], az: -20, el: 25, zoom: .82 },
    { at: [.16, .14, -.2], az: 10, el: 34, zoom: .86 },
  ];
  const WIDE = { at: [0, .08, 0], el: 8, zoom: 1.08 };       // while a leaf turns: the whole book (mixed into the walk)
  const v3 = new THREE.Vector3(), eye = new THREE.Vector3(), at = new THREE.Vector3();

  /* ── Depth of field (wide screens): one render into a target with its depth, then a gather blur ── */
  let rt: THREE.WebGLRenderTarget | null = null;
  const halfFloat = renderer.extensions.has("EXT_color_buffer_half_float") || renderer.extensions.has("EXT_color_buffer_float");
  const dofMat = new THREE.ShaderMaterial({
    uniforms: { tColor: { value: null }, tDepth: { value: null }, texel: { value: new THREE.Vector2() }, focus: { value: 5 }, sharp: { value: .35 }, range: { value: 1.6 }, maxPx: { value: 7 }, near: { value: camera.near }, far: { value: camera.far } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: /* glsl */`
      #include <packing>
      uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 texel; uniform float focus, sharp, range, maxPx, near, far; varying vec2 vUv;
      float zOf(vec2 uv){ return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, near, far); }
      float cocOf(float z){ return clamp((abs(z - focus) - sharp) / range, 0., 1.) * maxPx; }
      void main(){
        vec4 c0 = texture2D(tColor, vUv); float z0 = zOf(vUv), k0 = cocOf(z0);
        vec4 acc = vec4(c0.rgb, 1.); float al = c0.a;
        for (int i = 1; i < 28; i++) {                       // a golden-angle disc, nearer samples spill over farther ones
          float r = sqrt(float(i) / 28.) * maxPx, a = float(i) * 2.39996;
          vec2 uv = vUv + vec2(cos(a), sin(a)) * r * texel;
          float zs = zOf(uv), ks = cocOf(zs);
          float w = clamp((zs < z0 ? ks : min(ks, k0)) - r + 1., 0., 1.);
          vec4 cs = texture2D(tColor, uv); acc += vec4(cs.rgb, 1.) * w; al += cs.a * w;
        }
        float alpha = al / acc.a; vec3 rgb = acc.rgb / acc.a / max(alpha, 1e-4);   // the target is premultiplied
        gl_FragColor = vec4(rgb, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * alpha, alpha);
      }`,
    depthTest: false, depthWrite: false, blending: THREE.NoBlending,
  });
  const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), dofMat));

  /* ── Layout: the canvas, the free space beside the reading, the pixels ── */
  // dirty: something other than the scroll changed (the layout, the address, the view); the scroll itself redraws only
  // when the reading moved the book (past the last chapter, or in reduced motion within a chapter, nothing is drawn)
  let dirty = true, raf = 0, dead = false, started = false, visible = true, degraded = false;
  let W = 1, H = 1, band = false, dof = false, dpr = 1, cx = .5, frac = .5, shiftX = 0, readL = -1, readR = -1, lastW = 0, lastH = 0;
  let drawn = "";                                  // the drawing buffer's size (CSS px × pixel ratio) as last set
  function layout() {
    const cr = canvas.getBoundingClientRect(); W = Math.max(1, cr.width); H = Math.max(1, cr.height);
    band = o.band();
    // the book stands in the larger free space beside the reading column (on phones, the band is all free)
    const rd = band ? null : o.reading()?.getBoundingClientRect();
    if (!rd) { cx = W / 2; frac = band ? .88 : .5; readL = readR = -1; }
    else {
      const l = rd.left - cr.left, r = rd.right - cr.left;
      if (l >= W - r) cx = l / 2; else cx = r + (W - r) / 2;
      // (a portrait screen, a tablet held upright, leaves a narrow free side: the shots, framed on a landscape screen,
      // would run past the screen's edge, so the book is a little smaller there)
      frac = Math.min(.5, (W > H ? .92 : .72) * Math.max(l, W - r) / W); readL = l; readR = r;
    }
    shiftX = band ? 0 : 1 - 2 * cx / W;                     // the book beside the reading: a lens shift, not a turn
    dof = !band && !degraded && halfFloat && !/[?&]nodof/.test(location.search);
    dpr = Math.min(devicePixelRatio || 1, degraded ? (band ? 1.5 : 1) : band ? 2 : 1.5);
    // the drawing buffer is set again only when its size changes: setting a canvas's size, even to the same value,
    // clears and reallocates it (on a phone, the browser's bars folding fire resizes that change nothing here)
    const size = `${W}x${H}@${dpr}`;
    if (size !== drawn) {
      drawn = size;
      renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
      if (rt) { rt.depthTexture?.dispose(); rt.dispose(); rt = null; }
    }
    if (dof && !rt) {
      const w = Math.round(W * dpr), h = Math.round(H * dpr);
      rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(w, h) });
      dofMat.uniforms.texel.value.set(1 / w, 1 / h); dofMat.uniforms.maxPx.value = 6.5 * dpr;
    } else if (!dof && rt) { rt.depthTexture?.dispose(); rt.dispose(); rt = null; }
    camera.aspect = W / H;
    dirty = true;
  }

  /* ── Reading → spread: each chapter’s middle on the reading line is its spread, held flat ── */
  let anchors = [0];
  function measure() {
    const secs = o.sections().slice(0, N);
    const bandH = band ? o.stage.offsetHeight : 0, line = band ? bandH + (innerHeight - bandH) * .5 : innerHeight * .5;
    anchors = secs.map((el, k) => { if (!k) return 0; const b = el.getBoundingClientRect(); return b.top + scrollY + b.height / 2 - line; });
    for (let k = 1; k < anchors.length; k++) anchors[k] = Math.max(anchors[k], anchors[k - 1] + 1);
    dirty = true; wake();
  }
  const progress = () => {
    const y = scrollY, a = anchors;
    if (y <= a[0]) return 0;
    for (let k = 0; k < a.length - 1; k++) if (y < a[k + 1]) return k + (y - a[k]) / (a[k + 1] - a[k]);
    return a.length - 1;
  };
  const chapter = () => reduce ? Math.round(progress()) : progress();

  /* ── Pointer: the lamp, the loupe, the page corner ── */
  const fine = matchMedia("(pointer: fine)").matches && !reduce;
  let px = 0, py = 0, lx = 0, ly = 0, mx = -1e4, my = -1e4, lastS = -1, tilted = false;
  const peel = { side: 0, k: -1, v: 0, target: 0 };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1;
    const r = canvas.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top;
    wake();
  };
  // a click on the lifted corner turns the page: a smooth scroll to the next (or previous) chapter. Anything the page
  // itself answers (a link, a field, a button, a text being selected) keeps its click.
  const onClick = (e: MouseEvent) => {
    if (peel.v < .4 || peel.side === 0 || e.button !== 0 || e.defaultPrevented) return;
    const t = e.target as Element | null;
    // (a tabindex of -1 is a focus target, not a control: the page's <main> carries one for the skip link)
    if (t?.closest?.("a, button, input, select, textarea, label, summary, [role='button'], [tabindex]:not([tabindex='-1']), .ws-grid > *:not(.livre)")) return;
    if (String(getSelection?.() ?? "").length) return;
    const k = clamp(peel.k + (peel.side > 0 ? 1 : -1), 0, N - 1);
    scrollTo({ top: Math.round(anchors[k]), behavior: "smooth" });
  };
  if (fine) { addEventListener("pointermove", onMove, { passive: true }); addEventListener("click", onClick); }
  const onScroll = () => wake();
  addEventListener("scroll", onScroll, { passive: true });
  // a resize redraws; only a real change of the layout measures again (the browser’s bars folding under a finger
  // change the window’s height by a few dozen pixels: the chapters stay where they were)
  const onResize = () => {
    const w = innerWidth, h = innerHeight, bars = w === lastW && Math.abs(h - lastH) < 120 && !fine;
    lastW = w; lastH = h;
    layout(); if (!bars) measure(); wake();
  };
  addEventListener("resize", onResize);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { dirty = true; wake(); } });
  io.observe(o.stage);
  const toScreen = (x: number, y: number, z: number) => { v3.set(x, y, z).project(camera); return [(v3.x + 1) / 2 * W, (1 - v3.y) / 2 * H]; };

  /* ── The visitor’s address ── */
  function setAddress(v: string) {
    const a = cleanAddress(v); if (a === state.address) return;
    state.address = a; repaints.forEach(f => f()); dirty = true; wake();
  }

  /* ── Frame (on demand) ── */
  let t0 = 0, last = 0, intro = false;
  const slow: number[] = [];                       // the arrival’s frame intervals (one step down if it runs slow)
  function wake() { if (!raf && started && !dead) raf = requestAnimationFrame(frame); }
  function frame(now: number) {
    raf = 0;
    if (dead || !visible) return;
    const dt = Math.min(.05, (now - last) / 1000), gap = now - last; last = now;
    const it = intro ? clamp((now - t0) / INTRO) : 1, introing = it < 1;
    if (intro && !introing) { intro = false; dirty = true; queueUploads(); }   // the arrival’s last image, then idle uploads
    if (introing && gap > 0 && gap < 200 && document.visibilityState === "visible") slow.push(gap);
    if (!introing && slow.length && !degraded) {
      const m = slow.sort((a, b) => a - b)[slow.length >> 1]; slow.length = 0;
      if (m > 26) { degraded = true; layout(); }             // under ~38 images a second: no depth of field, fewer pixels
    }
    const k = 1 - Math.exp(-dt * 4.5);
    const tx = fine ? px : 0, ty = fine ? py : 0;
    const moving = Math.abs(tx - lx) > 1e-4 || Math.abs(ty - ly) > 1e-4 || Math.abs(peel.target - peel.v) > 1e-3;
    lx += (tx - lx) * k; ly += (ty - ly) * k; peel.v += (peel.target - peel.v) * (1 - Math.exp(-dt * 9));
    const s = chapter();
    if (!dirty && !introing && !moving && s === lastS) return;
    dirty = false; lastS = s;

    // the camera: a continuous walk between the shots (it never stops while the pages hold)
    const k0 = Math.min(N - 2, Math.floor(s)), u = s - k0, uu = .7 * smooth(u) + .3 * u;
    const S0 = SHOTS[k0], S1 = SHOTS[k0 + 1], wt = Math.pow(Math.sin(Math.PI * clamp(u)), 1.4);   // 0 at a chapter, 1 mid-turn
    const ie = ease(it), wi = Math.max(wt, 1 - ie);                                                   // the arrival starts wide
    at.set(lerp(S0.at[0], S1.at[0], uu), lerp(S0.at[1], S1.at[1], uu), lerp(S0.at[2], S1.at[2], uu));
    at.lerp(v3.set(WIDE.at[0], WIDE.at[1], WIDE.at[2]), wi * .7);
    const az = lerp(S0.az, S1.az, uu) * Math.PI / 180, el = (lerp(S0.el, S1.el, uu) + wi * WIDE.el + (1 - ie) * 12) * Math.PI / 180;
    const fovH = 34 * Math.PI / 180;
    const dist = BOOK_W / frac / (2 * Math.tan(fovH / 2)) * lerp(lerp(S0.zoom, S1.zoom, uu), WIDE.zoom, wi) * (1 + (1 - ie) * .3);
    eye.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(at);
    camera.position.copy(eye);
    camera.fov = 2 * Math.atan(Math.tan(fovH / 2) / camera.aspect) * 180 / Math.PI;
    camera.lookAt(at); camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = shiftX;
    camera.projectionMatrix.elements[9] = band ? -.04 : .02;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

    // the lamp: switched on by the arrival (a short flicker), then turned around the book by the pointer
    const tt = now - t0;
    const on = intro ? smooth((tt - 200) / 520) * (1 - .4 * Math.max(0, Math.sin(tt / 36)) * (1 - smooth((tt - 200) / 460))) : 1;
    lamp.intensity = 30 * on;
    const laz = -.95 + lx * .6, lh = 1.75 - ly * .4, lr = 2.15;
    lamp.position.set(at.x + Math.sin(laz) * lr, lh, at.z + Math.cos(laz) * lr);
    lamp.target.position.set(at.x, 0, at.z);
    night.intensity = .32 + .18 * on;

    // the page corner near the pointer lifts (a hint that it turns), never beside the reading column
    const kn = Math.round(s); peel.target = 0;
    if (fine && !introing && Math.abs(s - kn) < HOLD && !(readL >= 0 && mx > readL - 16 && mx < readR + 16)) {
      const [rx, ry] = toScreen(PW, T, PH / 2), [qx, qy] = toScreen(-PW, T, PH / 2);
      if (kn < N - 1 && Math.hypot(mx - rx, my - ry) < 110) { peel.target = 1; peel.side = 1; peel.k = kn; }
      else if (kn > 0 && Math.hypot(mx - qx, my - qy) < 110) { peel.target = 1; peel.side = -1; peel.k = kn; }
    }
    if ((peel.target > 0) !== tilted) {
      tilted = peel.target > 0;
      o.cursorHost.toggleAttribute("data-livre-tourne", tilted);
      // the house cursor says it in its pill (components/global/curseur/pointeur.ts reads data-cursor-label)
      if (tilted) o.cursorHost.setAttribute("data-cursor-label", "Tourner la page");
      else o.cursorHost.removeAttribute("data-cursor-label");
    }

    // the leaves: leaf i turns between spread i and i + 1, flat for HOLD around each chapter; under the top leaf of
    // each pile the buried ones are not drawn
    const ang = (i: number) => Math.PI * ease((s - i - HOLD) / (1 - 2 * HOLD));
    let topLeft = -1, topRight = N;
    leaves.forEach(lf => { const a = ang(lf.i); if (a >= Math.PI) topLeft = Math.max(topLeft, lf.i); else if (a <= 0) topRight = Math.min(topRight, lf.i); });
    leaves.forEach(lf => {
      const a = ang(lf.i);
      let lift = 0;
      if (peel.v > .001 && peel.side > 0 && lf.i === peel.k) lift = .9 * peel.v;
      if (peel.v > .001 && peel.side < 0 && lf.i === peel.k - 1) lift = -.9 * peel.v;
      lf.pivot.visible = (a > 0 && a < Math.PI) || lf.i === topLeft || lf.i === topRight;
      if (lf.pivot.visible) bendLeaf(lf, a, lift);
      lf.pivot.position.y = T + .0006 + (a < Math.PI / 2 ? (N - 1 - lf.i) : (lf.i + 1)) * EPS;
    });
    const intro0 = intro ? clamp((tt - 700) / 1600) : 1;
    spreads.forEach((sp, k) => {
      const rin = k === 0 ? intro0 : smooth((ang(k - 1) - Math.PI * .5) / (Math.PI * .5));
      const rout = k === N - 1 ? 1 : 1 - smooth(ang(k) / (Math.PI * .55));
      const r = Math.min(rin, rout);
      for (const st of pieces[k]) {
        // a pop-up stands up a little past upright, toward the reader, and settles (smooth: no jolt at its start)
        const rise = st.flat ? (r > .002 ? 1 : 0) : spring(smooth((r - st.delay) / (1 - st.delay)));
        st.group.visible = rise > .002;
        if (!st.flat) st.hinge.rotation.x = -(1 - rise) * Math.PI / 2;
        if (st.decal) st.decal.material.opacity = .42 * Math.min(1, rise);
      }
      if (sp.update && r > .002) sp.update(s);
    });
    leaves.forEach(lf => { if (lf.pivot.visible) { ride(lf, lf.front, false); ride(lf, lf.back, true); } });
    // the loupe slides along the site with the pointer, and its lens shows what is behind it
    if (loupe.group && loupe.tex) {
      const dx = fine ? clamp(lx, -1, 1) * .2 : 0;
      loupe.group.position.x = dx;
      const uSite = (.5 + dx - (.54 - .37)) / .74, vSite = .335 / .5, t = loupe.tex;
      t.offset.set(clamp(uSite - t.repeat.x / 2, 0, 1 - t.repeat.x), clamp(vSite - t.repeat.y / 2, 0, 1 - t.repeat.y));
    }

    if (dof && rt) {
      dofMat.uniforms.focus.value = camera.position.distanceTo(at);
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      dofMat.uniforms.tColor.value = rt.texture; dofMat.uniforms.tDepth.value = rt.depthTexture;
      renderer.render(quadScene, quadCam);
    } else renderer.render(scene, camera);
    if (!o.stage.hasAttribute("data-on")) o.stage.setAttribute("data-on", "");
    if (introing || moving || Math.abs(peel.target - peel.v) > 1e-3) wake();
  }

  /* ── Textures of the later spreads go up to the GPU in idle time, so that no turn waits for one ── */
  let idle = 0;
  function queueUploads() {
    const todo = textures.slice();
    const step = () => {
      idle = 0; if (dead) return;
      const until = performance.now() + 6;
      while (todo.length && performance.now() < until) renderer.initTexture(todo.shift() as THREE.Texture);
      if (todo.length) idle = window.setTimeout(step, 50);
    };
    idle = window.setTimeout(step, 300);
  }

  const onLost = (e: Event) => { e.preventDefault(); if (!dead) o.onLost(); };
  canvas.addEventListener("webglcontextlost", onLost);

  lastW = innerWidth; lastH = innerHeight;
  layout(); measure();
  // the shaders are compiled before the first image, in parallel (every piece, not only those of the cover). three
  // writes each new program on the main thread (a few milliseconds each, more on a modest phone): they are asked for a
  // part at a time, in short slices, then compileAsync waits until the GPU has them all. The frame's target is bound
  // meanwhile: with the depth of field the scene is drawn into a render target, and its programs differ from the
  // canvas's (no tone mapping, linear output; the blur pass does both)
  pieces.flat().forEach(st => { st.group.visible = true; });
  const standing = new Set<THREE.Object3D>(pieces.flat().map(st => st.group)), parts = [...standing];
  scene.traverse(o => { if (!(o as THREE.Mesh).isMesh) return; for (let p: THREE.Object3D | null = o; p; p = p.parent) if (standing.has(p)) return; parts.push(o); });
  for (let i = 0, t = performance.now(); i < parts.length; i++) {
    renderer.setRenderTarget(dof ? rt : null); renderer.compile(parts[i], camera, scene); renderer.setRenderTarget(null);
    if (performance.now() - t > 12) { await pause(); t = performance.now(); }
  }
  renderer.setRenderTarget(dof ? rt : null);
  const sceneReady = renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(null);
  const quadReady = dof ? renderer.compileAsync(quadScene, quadCam) : null;
  try { await Promise.all([sceneReady, quadReady]); } catch { /* compiled at the first image instead */ }

  return {
    start(withIntro) {
      if (started || dead) return;
      started = true; intro = withIntro && !reduce; t0 = last = performance.now();
      if (!intro) queueUploads();
      dirty = true; wake();
    },
    measure() { if (!dead) { layout(); measure(); } },
    setAddress,
    destroy() {
      if (dead) return;
      dead = true; cancelAnimationFrame(raf); window.clearTimeout(idle); io.disconnect();
      removeEventListener("pointermove", onMove); removeEventListener("click", onClick);
      removeEventListener("scroll", onScroll); removeEventListener("resize", onResize);
      canvas.removeEventListener("webglcontextlost", onLost);
      o.cursorHost.removeAttribute("data-livre-tourne"); o.cursorHost.removeAttribute("data-cursor-label");
      const seen = new Set<THREE.Material>();
      const drop = (m: THREE.Material) => { if (!seen.has(m)) { seen.add(m); m.dispose(); } };
      scene.traverse(obj => {
        if (!(obj instanceof THREE.Mesh)) return;
        obj.geometry.dispose();
        (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach(drop);
        if (obj.customDepthMaterial) drop(obj.customDepthMaterial);
      });
      quadScene.traverse(obj => { if (obj instanceof THREE.Mesh) obj.geometry.dispose(); });
      textures.forEach(t => t.dispose()); envRT.dispose(); pmrem.dispose(); dofMat.dispose();
      rt?.depthTexture?.dispose(); rt?.dispose(); lamp.shadow.map?.dispose();
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
