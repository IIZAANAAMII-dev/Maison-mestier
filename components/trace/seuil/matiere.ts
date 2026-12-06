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
 * decoded again in software.) createImageBitmap crops and scales them away from the main thread where the browser can
 * (bilinear, as the canvas did: the same samples, the same points); the plain way stays the fallback.
 */
export async function readStrips(photo: HTMLImageElement, drawing: HTMLImageElement, portrait: boolean) {
  const { WIDTH, HEIGHT, TOP, BOTTOM } = frameOf(portrait);
  const crop = (img: HTMLImageElement): [number, number, number, number] =>
    [0, TOP * img.naturalHeight, img.naturalWidth, (BOTTOM - TOP) * img.naturalHeight];
  const small = async (img: HTMLImageElement) => {
    try {
      const [x, y, w, h] = crop(img);
      const bmp = await createImageBitmap(img, x, Math.round(y), w, Math.round(h), { resizeWidth: WIDTH, resizeHeight: HEIGHT, resizeQuality: "low" });
      try { return readBack(bmp, WIDTH, HEIGHT, null); } finally { bmp.close(); }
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
      const intoLines = clamp((p - 218) / 64);
      const gather = .24 * intoLines + .76 * smooth(intoLines);
      const settle = 1 - smooth((p - 246) / 46);
      for (let c = 0; c < groups.length; c++) {
        ctx.fillStyle = palette[c];
        for (const point of groups[c]) {
          const lifted = smooth((edge - point.at + .016) / .032);
          if (lifted === 0) continue;
          const fold = lifted * (1 - gather);
          // Local lift is strongest *at* the moving front. Later the same samples bend towards their ink marks.
          const ripple = Math.sin(Math.PI * clamp((edge - point.at + .016) / .115));
          const arc = Math.sin(Math.PI * gather);
          const x = point.x + (point.toX - point.x) * gather + fold * (point.drift * ripple + Math.sin(p * .022 + point.y * .032) * 1.9) + arc * point.drift;
          const y = point.y + (point.toY - point.y) * gather - fold * (point.lift * ripple + Math.sin(point.phase + p * .028) * 1.5) - arc * point.lift;
          const size = point.size * lifted * settle * (1 + ripple * .38);
          if (size > .12) ctx.fillRect(x - size / 2, y - size / 2, size, size);
        }
      }
      return edge;
    },
  };
}
