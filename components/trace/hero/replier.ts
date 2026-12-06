// « Le stand tourne » (lead note 1, direction §4.2.5–§4.2.6, §9.8): the rebuilt stand turns on its plinth, drawn on a
// canvas from the pre-rendered frames of public/seuil/v4/replier/ (art/lookdev/sequence.mjs). Each frame is a SUJET:
// the stand and its contact shadow on alpha, rendered by the plates' own camera and cropped to `crop` (fond pixels),
// so the canvas sits on that rect of the sujet plane and frame 0 is pixel-registered with the jour sujet plate.
//
// The frames are fetched once, encoded (≈ 1.4 MB desktop, ≈ 0.6 MB phone), in coarse-to-fine order (ends first, then
// midpoints), so a scrub is never blank. They are decoded a few at a time, ahead of the reader in the direction the
// turn goes, and as many stay decoded as a memory budget holds (LRU of ImageBitmaps). While the wanted frame decodes,
// the closest decoded frame between the one on screen and the wanted one is drawn: the turn may trail by a frame, it
// never runs ahead and comes back.
//
//   const turn = await mountReplier(canvas, { orientation, base: path("/seuil/v4/"), signal });
//   turn.start();          // after the first screen: begins the downloads
//   turn.draw(t);          // t ∈ [0, 1] (after mm-glide): the frame round(t · (frames − 1)), 1:1 on the canvas
//
// Reduced motion: do not mount it; the stills show the built stand.

export type ReplierOrientation = "l" | "p";
type Box = { x: number; y: number; w: number; h: number };

export type ReplierManifest = {
  frames: number;
  size: [number, number];
  alpha?: boolean;
  avif: string;
  webp: string;
  pad: number;
  order: number[];
  /** the rect of the fond frame the frames cover (fond pixels) */
  crop: Box;
  /** the stand's box at the first and at the last frame, the union of its boxes, the landing crop (fond pixels) */
  start?: Box; end?: Box; union?: Box; land?: Box;
  turn?: { degrees: number; pivot: [number, number, number] };
  dock?: string;
};

export type Replier = {
  manifest: ReplierManifest;
  /** Begin the downloads (call after the first screen is painted). Idempotent. */
  start: () => void;
  /** Draw the frame for t ∈ [0, 1] (the whole canvas: the canvas is the crop rect). */
  draw: (t: number) => void;
  /** Index of the frame shown for t. */
  frameAt: (t: number) => number;
  /** Share of frames downloaded, 0 → 1. */
  progress: () => number;
  /** Resolves when frames 0 and the last one are decoded (the two hand-off frames). */
  ready: Promise<void>;
  /** Draws again (after a resize). */
  resize: () => void;
  dispose: () => void;
};

export async function mountReplier(canvas: HTMLCanvasElement, o: { orientation: ReplierOrientation; base: string; signal: AbortSignal; cache?: number }): Promise<Replier> {
  const { signal } = o;
  const res = await fetch(o.base + "replier.json", { signal });
  const all = (await res.json()) as Record<ReplierOrientation, ReplierManifest>;
  const m = all[o.orientation];
  if (!m || !m.alpha || !m.crop) throw new Error("replier: no turntable frames for " + o.orientation);
  let avif = true; // switched to WebP if the first AVIF frame does not decode
  const url = (i: number) => o.base + (avif ? m.avif : m.webp).replace("{i}", String(i).padStart(m.pad, "0"));
  canvas.width = m.size[0];
  canvas.height = m.size[1];
  const ctx = canvas.getContext("2d", { alpha: true })!;
  ctx.imageSmoothingQuality = "high";
  const blobs = new Map<number, Blob>();
  const bitmaps = new Map<number, ImageBitmap>(); // insertion order = LRU order
  const decoding = new Map<number, Promise<ImageBitmap | null>>();
  // (6 Dec evening, « quand le stand tourne, ce n'est pas entièrement fluide ») A wheel notch runs ≈ 9 frames, and a
  // desktop frame took 45–90 ms to decode while the film plays, with only 3 frames decoded ahead: at a reading pace
  // the turn showed the wanted frame 75–83 % of the time, then caught up by 3–5 frames at once. Frames are now
  // decoded ahead in the direction of travel, nearest first and a few at a time (a long queue would only delay the
  // next frame), and as many stay decoded as a memory budget holds (≈ 16 frames on both: 1800 × 963 and 900 × 566).
  const phone = o.orientation === "p";
  const keep = o.cache ?? Math.max(8, Math.min(24, Math.floor((phone ? 32 : 112) * 2 ** 20 / (m.size[0] * m.size[1] * 4))));
  const behind = 2, ahead = Math.max(3, Math.min(10, keep - behind - 3));
  const lanes = phone ? 2 : 4;
  let started = false, disposed = false, lastT = 0, shown = -1, lastIdx = -1, dir = 1;
  let resolveReady!: () => void;
  const ready = new Promise<void>(r => { resolveReady = r; });

  const frameAt = (t: number) => Math.round(Math.min(1, Math.max(0, t)) * (m.frames - 1));
  const pinned = (i: number) => i === 0 || i === m.frames - 1; // the two hand-off frames stay decoded
  /** The frames the reader needs next: from `behind` back to `ahead` on, in the direction of travel. */
  const wanted = (j: number) => { const d = (j - frameAt(lastT)) * dir; return d >= -behind && d <= ahead; };
  function remember(i: number, b: ImageBitmap) {
    bitmaps.delete(i);
    bitmaps.set(i, b);
    for (const [old, bmp] of bitmaps) {
      if (bitmaps.size <= keep) break;
      if (pinned(old) || old === i || old === shown || wanted(old)) continue;
      bitmaps.delete(old);
      bmp.close();
    }
  }
  function decode(i: number) {
    if (bitmaps.has(i)) return Promise.resolve(bitmaps.get(i)!);
    const pending = decoding.get(i);
    if (pending) return pending;
    const blob = blobs.get(i);
    if (!blob) return Promise.resolve(null);
    const p = createImageBitmap(blob, { premultiplyAlpha: "default" }).then(b => {
      decoding.delete(i);
      if (disposed) { b.close(); return null; }
      remember(i, b);
      show();
      pump();
      return b;
    }, () => { decoding.delete(i); pump(); return null; });
    decoding.set(i, p);
    return p;
  }
  /** Starts the decodes the reader needs next, `lanes` at a time: the wanted frame, the ones ahead, then just behind. */
  function pump() {
    if (disposed) return;
    const i = frameAt(lastT);
    for (let k = 0; k <= ahead + behind && decoding.size < lanes; k++) {
      const j = k <= ahead ? i + k * dir : i - (k - ahead) * dir;
      if (j >= 0 && j < m.frames && !bitmaps.has(j) && !decoding.has(j) && blobs.has(j)) void decode(j);
    }
  }
  function nearestDecoded(i: number) {
    for (let d = 0; d < m.frames; d++) {
      if (bitmaps.has(i - d)) return i - d;
      if (bitmaps.has(i + d)) return i + d;
    }
    return -1;
  }
  /** What to draw for frame i: i itself, else the closest decoded frame between the one on screen and i. */
  function pick(i: number) {
    if (bitmaps.has(i)) return i;
    if (shown < 0 || !bitmaps.has(shown)) return nearestDecoded(i);
    const s = i > shown ? 1 : -1;
    for (let j = i - s; j !== shown; j -= s) if (bitmaps.has(j)) return j;
    return shown;
  }
  function paint(i: number, b: ImageBitmap) {
    if (i === shown) return;
    shown = i;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(b, 0, 0, canvas.width, canvas.height);
  }
  function show() {
    const j = pick(frameAt(lastT));
    const b = j >= 0 ? bitmaps.get(j) : undefined;
    if (!b) return;
    remember(j, b); // the most recently used
    paint(j, b);
  }
  function draw(t: number) {
    if (disposed) return;
    lastT = t;
    const i = frameAt(t);
    if (i !== lastIdx) {
      // at either end the turn can only go one way: the frames it will need first are decoded before the reader moves
      dir = i === 0 ? 1 : i === m.frames - 1 ? -1 : i > lastIdx ? 1 : -1;
      lastIdx = i;
    }
    show();
    pump();
  }
  async function fetchFrame(i: number) {
    try {
      let r = await fetch(url(i), { signal });
      if (avif && i === m.order[0]) {
        // format probe on the first frame: fall back to WebP when AVIF does not decode
        const probe = r.ok ? await r.blob() : null;
        const ok = probe ? await createImageBitmap(probe).then(b => { b.close(); return true; }, () => false) : false;
        if (ok) blobs.set(i, probe!);
        else { avif = false; r = await fetch(url(i), { signal }); }
      }
      if (!blobs.has(i)) { if (!r.ok) return; blobs.set(i, await r.blob()); }
      if (pinned(i)) {
        await decode(i);
        if (bitmaps.has(0) && bitmaps.has(m.frames - 1)) resolveReady();
      }
      pump(); // the reader may be waiting for this one
    } catch { /* aborted or offline: the nearest frame keeps showing */ }
  }
  async function load() {
    const queue = m.order.slice();
    await fetchFrame(queue.shift()!); // alone: it decides the format
    const worker = async () => { while (queue.length && !disposed && !signal.aborted) await fetchFrame(queue.shift()!); };
    await Promise.all([worker(), worker(), worker()]);
  }
  const dispose = () => {
    disposed = true;
    for (const b of bitmaps.values()) b.close();
    bitmaps.clear(); blobs.clear();
  };
  signal.addEventListener("abort", dispose, { once: true });
  return {
    manifest: m,
    start() { if (!started) { started = true; void load(); } },
    draw, frameAt,
    progress: () => blobs.size / m.frames,
    ready,
    resize() { shown = -1; draw(lastT); },
    dispose,
  };
}
