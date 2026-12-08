/** The phone uses the actual portrait exposure as its point source and its actual ink plate as the destination.
 * All coordinates live in the plates' common frame. Only the occupied strip needs a backing store. */
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };

/** Nearest ink in the registered line drawing. Two raster passes propagate the feature coordinates. */
function closestInk(ink: Uint8ClampedArray, WIDTH: number, HEIGHT: number) {
  const closest = new Int32Array(WIDTH * HEIGHT).fill(-1);
  const dist = new Float32Array(closest.length).fill(Infinity);
  for (let i = 0; i < closest.length; i++) {
    if (ink[4 * i + 3] > 38) { closest[i] = i; dist[i] = 0; }
  }
  function visit(i: number, x: number, y: number, neighbour: number) {
    const ref = closest[neighbour];
    if (ref < 0) return;
    const dx = x - ref % WIDTH, dy = y - Math.floor(ref / WIDTH);
    const d = dx * dx + dy * dy;
    if (d < dist[i]) { dist[i] = d; closest[i] = ref; }
  }
  for (const step of [1, -1]) {
    for (let n = 0; n < closest.length; n++) {
      const i = step > 0 ? n : closest.length - 1 - n;
      if (dist[i] === 0) continue;
      const x = i % WIDTH, y = Math.floor(i / WIDTH);
      if ((step > 0 && x > 0) || (step < 0 && x < WIDTH - 1)) visit(i, x, y, i - step);
      if ((step > 0 && y > 0) || (step < 0 && y < HEIGHT - 1)) visit(i, x, y, i - step * WIDTH);
    }
  }
  return closest;
}

type Point = { x: number; y: number; toX: number; toY: number; at: number; size: number; lift: number; drift: number; phase: number };
const palette = ['#d44e43', '#ff795f', '#ffbda0', '#c4aa98', '#ead3be', '#fff1db'];

/** The strip's frame in the plates: its width in samples, the band it covers, and its height. */
function frameOf(portrait: boolean) {
  const WIDTH = portrait ? 420 : 480;
  const [TOP, BOTTOM] = portrait ? [.30, .65] : [.27, .81];
  const aspect = portrait ? 1264 / 2734 : 3168 / 1980;
  return { WIDTH, TOP, BOTTOM, aspect, HEIGHT: Math.round(WIDTH * (BOTTOM - TOP) / aspect) };
}

/** A plate's strip read back from a canvas of the strip's size. */
function readBack(source: CanvasImageSource, w: number, h: number, crop: [number, number, number, number] | null) {
  const buffer = document.createElement("canvas");
  buffer.width = w; buffer.height = h;
  const g = buffer.getContext("2d", { willReadFrequently: true });
  if (!g) return null;
  if (crop) g.drawImage(source, crop[0], crop[1], crop[2], crop[3], 0, 0, w, h);
  else g.drawImage(source, 0, 0);
  return g.getImageData(0, 0, w, h).data;
}

/**
 * The two strips (the photograph, the ink), read small. (6 Dec. 2026, night: drawn straight from the full plates into
 * a canvas read back on the CPU, each strip cost ≈ 70 ms of main thread on a desktop as the home loaded, the plate
 * decoded again in software.) createImageBitmap crops and scales them (bilinear, as the canvas did).
 * (8 Dec.) In Chromium, from the plate's own bytes, which the HTTP cache holds since the plate is on the page: a blob
 * is decoded on a worker thread, whereas from the <img> Chromium decoded the whole plate again on the main thread
 * (measured: 81 + 56 ms on a phone's plates and 139 + 123 ms on a desktop's, four times that on a slow phone, in one
 * task as the intro's sheet lifts; from the bytes, none). The cloud is the same but for one point in two hundred that
 * takes the next tone. WebKit does the opposite (a blob is decoded on the main thread, 109 + 87 ms, where the <img> is
 * already decoded, 16 + 30 ms), so everywhere else the <img> stays the source; the plain canvas stays the fallback.
 */
export async function readStrips(photo: HTMLImageElement, drawing: HTMLImageElement, portrait: boolean) {
  const { WIDTH, HEIGHT, TOP, BOTTOM } = frameOf(portrait);
  const crop = (img: HTMLImageElement): [number, number, number, number] =>
    [0, TOP * img.naturalHeight, img.naturalWidth, (BOTTOM - TOP) * img.naturalHeight];
  // (only Chromium has navigator.userAgentData)
  const fromBytes = typeof navigator !== "undefined" && "userAgentData" in navigator;
  const small = async (img: HTMLImageElement) => {
    const [x, y, w, h] = crop(img);
    const to: ImageBitmapOptions = { resizeWidth: WIDTH, resizeHeight: HEIGHT, resizeQuality: "low" };
    const read = (bmp: ImageBitmap) => {
      try {
        if (bmp.width !== WIDTH || bmp.height !== HEIGHT) throw new Error("size");
        return readBack(bmp, WIDTH, HEIGHT, null);
      } finally { bmp.close(); }
    };
    if (fromBytes) {
      try {
        const url = img.currentSrc || img.src;
        if (!url) throw new Error("no source");
        const res = await fetch(url, { cache: "force-cache" });
        if (!res.ok) throw new Error(String(res.status));
        return read(await createImageBitmap(await res.blob(), x, Math.round(y), w, Math.round(h), to));
      } catch { /* the <img> itself */ }
    }
    try {
      return read(await createImageBitmap(img, x, Math.round(y), w, Math.round(h), to));
    } catch {
      return readBack(img, WIDTH, HEIGHT, crop(img));
    }
  };
  const [paint, ink] = await Promise.all([small(photo), small(drawing)]);
  return paint && ink ? { paint, ink } : null;
}

export function makeMatiere(canvas: HTMLCanvasElement, photo: HTMLImageElement, drawing: HTMLImageElement, portrait: boolean, strips?: { paint: Uint8ClampedArray; ink: Uint8ClampedArray } | null) {
  const ctx = canvas.getContext("2d");
  if (!ctx || !photo.naturalWidth || !drawing.naturalWidth) return null;
  const { WIDTH, HEIGHT, TOP, BOTTOM, aspect } = frameOf(portrait);
  const angle = portrait ? 159 : 98;
  const slope = Math.tan((180 - angle) * Math.PI / 180) * aspect;
  const frontAt = (x: number, y: number) => (slope * x / WIDTH + TOP + y / HEIGHT * (BOTTOM - TOP)) / (1 + slope);
  const readStrip = (img: HTMLImageElement) => readBack(img, WIDTH, HEIGHT, [0, TOP * img.naturalHeight, img.naturalWidth, (BOTTOM - TOP) * img.naturalHeight]);
  const paint = strips?.paint ?? readStrip(photo), ink = strips?.ink ?? readStrip(drawing);
  if (!paint || !ink) return null;
  const nearest = closestInk(ink, WIDTH, HEIGHT);
  const groups = palette.map((): Point[] => []);
  let seed = 7319;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const spacing = portrait ? 3.6 : 3.2;
  for (let row = 1; row < HEIGHT - 2; row += spacing) {
    for (let col = 1; col < WIDTH - 2; col += spacing) {
      const x = col + random() * 2, y = row + random() * 2;
      const pixel = Math.floor(x) + Math.floor(y) * WIDTH;
      const i = 4 * pixel, a = paint[i + 3];
      const target = nearest[pixel];
      // The plate also contains a translucent floor shadow. Sample the
      // lit stand, not the broad shadow behind its actual geometry.
      if (a < (portrait ? 125 : 155) || target < 0 || (!portrait && (x < .19 * WIDTH || x > .83 * WIDTH))) continue;
      const [r, g, b] = [paint[i], paint[i + 1], paint[i + 2]];
      const red = r > g * 1.55 && r > b * 1.55;
      const light = (r * .3 + g * .55 + b * .15) / 255;
      const tone = clamp(light * .78 + random() * .34);
      const tint = red ? (tone < .23 ? 0 : tone < .5 ? 1 : 2) : (tone < .38 ? 3 : tone < .73 ? 4 : 5);
      groups[tint].push({ x, y, at: frontAt(x, y), toX: target % WIDTH + .5, toY: Math.floor(target / WIDTH) + .5,
        size: .85 + random() * 1.12, lift: 2 + random() * 8, drift: (random() - .5) * 9, phase: random() * 6.28 });
    }
  }
  const dpr = Math.min(1.75, window.devicePixelRatio || 1);
  canvas.width = Math.round(WIDTH * dpr); canvas.height = Math.round(HEIGHT * dpr);
  canvas.style.top = `${TOP * 100}%`;
  canvas.style.height = `${(BOTTOM - TOP) * 100}%`;
  ctx.scale(dpr, dpr);
  /* (7 Dec, phones that stutter) The same points and the same picture, cheaper per frame: each colour's points are
     packed in typed arrays and sorted by the moment the front reaches them (a colour is one fill, so its order never
     shows), so a frame stops at the first point the front has not reached; the two waves are one product each
     (sin(a + b) from the point's own sine and cosine, kept once); the arc is the frame's, not the point's. Drawn on a
     small phone at CPU ×6 the draw cost ≈ 4.6 ms per frame through the film's crossing (7 Dec). */
  const packs = groups.map(list => {
    list.sort((a, b) => a.at - b.at);
    const n = list.length, f = (k: (q: Point) => number) => Float32Array.from(list, k);
    return {
      n, at: f(q => q.at), x: f(q => q.x), y: f(q => q.y), dx: f(q => q.toX - q.x), dy: f(q => q.toY - q.y),
      size: f(q => q.size), lift: f(q => q.lift), drift: f(q => q.drift),
      sy: f(q => Math.sin(q.y * .032)), cy: f(q => Math.cos(q.y * .032)),
      sph: f(q => Math.sin(q.phase)), cph: f(q => Math.cos(q.phase)),
    };
  });
  let lastP = -1;
  return {
    angle,
    /** p is expressed in the same 600-unit score as the film's copy and lighting. Nothing moves after scroll settles. */
    draw(p: number) {
      const opening = portrait ? clamp((p - 23) / 82) : clamp((p - 46) / 46);
      const edge = portrait ? .287 + .37 * opening : .16 + .70 * opening;
      if (lastP === p) return edge;
      lastP = p;
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      // The first two landing poses have the complete luminous silhouette.
      // Only after that reading hold do the points find the ink marks.
      // (« Un seul défilement », 7 Dec, night: on a phone the finished drawing stood still for 640 px, its points gone
      // at 292. They travel onto its lines across « Donner forme » now, 218 → 316, and fade while the cotes draw,
      // 282 → 330: gone before the #maison still, 326.)
      const intoLines = clamp((p - 218) / 98);
      const gather = .24 * intoLines + .76 * smooth(intoLines);
      const settle = 1 - smooth((p - 282) / 48);
      if (settle <= 0) return edge;
      const arc = Math.sin(Math.PI * gather), loose = 1 - gather;
      // (same night: the loose matter breathes with the scroll, four times faster and a quarter wider than it did, so
      // the whole luminous stand held under « Écouter », 624 px of a phone's scroll, is never a frozen frame: about half
      // a pixel per 16 px of scroll; it still stops with the scroll)
      const sa = Math.sin(p * .085), ca = Math.cos(p * .085), sb = Math.sin(p * .105), cb = Math.cos(p * .105);
      // (edge − at + .016): ≤ 0 not lifted yet (and every later point either: they are sorted), ≥ .115 past the front
      const reach = edge + .016;
      for (let c = 0; c < packs.length; c++) {
        const g = packs[c];
        ctx.fillStyle = palette[c];
        for (let i = 0; i < g.n; i++) {
          const d = reach - g.at[i];
          if (d <= 0) break;
          const lifted = d >= .032 ? 1 : smooth(d / .032);
          // Local lift is strongest *at* the moving front. Later the same samples bend towards their ink marks.
          const ripple = d >= .115 ? 0 : Math.sin(Math.PI * d / .115);
          const fold = lifted * loose;
          const waveX = (sa * g.cy[i] + ca * g.sy[i]) * 2.4; // sin(p·.085 + y·.032)
          const waveY = (g.sph[i] * cb + g.cph[i] * sb) * 2; // sin(phase + p·.105)
          const drift = g.drift[i], lift = g.lift[i];
          const x = g.x[i] + g.dx[i] * gather + fold * (drift * ripple + waveX) + arc * drift;
          const y = g.y[i] + g.dy[i] * gather - fold * (lift * ripple + waveY) - arc * lift;
          const size = g.size[i] * lifted * settle * (1 + ripple * .38);
          if (size > .12) ctx.fillRect(x - size / 2, y - size / 2, size, size);
        }
      }
      return edge;
    },
  };
}
