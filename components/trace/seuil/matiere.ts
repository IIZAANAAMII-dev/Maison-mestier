/** The phone uses the actual portrait exposure as its point source and its actual ink plate as the destination.
 * All coordinates live in the plates' common frame. Only the occupied strip needs a backing store. */
const WIDTH = 420;
const TOP = 0.30;
const BOTTOM = 0.65;
const ASPECT = 1264 / 2734;
const HEIGHT = Math.round(WIDTH * (BOTTOM - TOP) / ASPECT);
const slope = Math.tan(21 * Math.PI / 180) * ASPECT;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };

/** Position on a CSS 159deg gradient, in the full source rectangle. */
function frontAt(x: number, y: number) {
  return (slope * x / WIDTH + TOP + y / HEIGHT * (BOTTOM - TOP)) / (1 + slope);
}

function readStrip(img: HTMLImageElement) {
  const buffer = document.createElement('canvas');
  buffer.width = WIDTH;
  buffer.height = HEIGHT;
  const ctx = buffer.getContext('2d', { willReadFrequently: true });
  if (!ctx || !img.naturalWidth) return null;
  ctx.drawImage(img, 0, TOP * img.naturalHeight, img.naturalWidth, (BOTTOM - TOP) * img.naturalHeight, 0, 0, WIDTH, HEIGHT);
  return ctx.getImageData(0, 0, WIDTH, HEIGHT).data;
}

/** Nearest ink in the registered line drawing. Two raster passes propagate the feature coordinates. */
function closestInk(ink: Uint8ClampedArray) {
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
const palette = ['#ac3e3a', '#f36857', '#ffad90', '#af917f', '#d9c3b1', '#fff0da'];

export function makeMatiere(canvas: HTMLCanvasElement, photo: HTMLImageElement, drawing: HTMLImageElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const paint = readStrip(photo), ink = readStrip(drawing);
  if (!paint || !ink) return null;
  const nearest = closestInk(ink);
  const groups = palette.map((): Point[] => []);
  let seed = 7319;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const spacing = 3.6;
  for (let row = 1; row < HEIGHT - 2; row += spacing) {
    for (let col = 1; col < WIDTH - 2; col += spacing) {
      const x = col + random() * 2, y = row + random() * 2;
      const pixel = Math.floor(x) + Math.floor(y) * WIDTH;
      const i = 4 * pixel, a = paint[i + 3];
      const target = nearest[pixel];
      if (a < 125 || target < 0) continue;
      const [r, g, b] = [paint[i], paint[i + 1], paint[i + 2]];
      const red = r > g * 1.55 && r > b * 1.55;
      const light = (r * .3 + g * .55 + b * .15) / 255;
      const tone = clamp(light * .78 + random() * .34);
      const tint = red ? (tone < .23 ? 0 : tone < .5 ? 1 : 2) : (tone < .38 ? 3 : tone < .73 ? 4 : 5);
      groups[tint].push({ x, y, at: frontAt(x, y), toX: target % WIDTH + .5, toY: Math.floor(target / WIDTH) + .5,
        size: .85 + random() * 1.12, lift: 2 + random() * 8, drift: (random() - .5) * 9, phase: random() * 6.28 });
    }
  }
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(WIDTH * dpr); canvas.height = Math.round(HEIGHT * dpr);
  canvas.style.top = `${TOP * 100}%`;
  canvas.style.height = `${(BOTTOM - TOP) * 100}%`;
  ctx.scale(dpr, dpr);
  let lastP = -1;
  return {
    /** p is expressed in the same 600-unit score as the film's copy and lighting. Nothing moves after scroll settles. */
    draw(p: number) {
      const opening = clamp((p - 23) / 82);
      const edge = .287 + .37 * opening;
      if (lastP === p) return edge;
      lastP = p;
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      // Gathering starts in the wake of the retreating lacquer. There is no
      // static all-points beat between releasing the surface and finding its edges.
      const intoLines = clamp((p - 87) / 195);
      const gather = .36 * intoLines + .64 * smooth(intoLines);
      const settle = 1 - smooth((p - 236) / 56);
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
