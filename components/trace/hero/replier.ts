// « Le stand tourne » (lead note 1, direction §4.2.5–§4.2.6, §9.8): the rebuilt stand turns on its plinth, drawn on a
// canvas from the pre-rendered frames of public/seuil/v4/replier/ (art/lookdev/sequence.mjs). Each frame is a SUJET:
// the stand and its contact shadow on alpha, rendered by the plates' own camera and cropped to `crop` (fond pixels),
// so the canvas sits on that rect of the sujet plane and frame 0 is pixel-registered with the jour sujet plate.
//
// The frames are fetched once, encoded (≈ 1.4 MB desktop, ≈ 0.6 MB phone), in coarse-to-fine order (ends first, then
// midpoints), so a scrub is never blank: the nearest frame already decoded is drawn while the exact one decodes.
// Only a few frames are kept decoded at a time (LRU of ImageBitmaps).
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
  const keep = o.cache ?? (o.orientation === "p" ? 8 : 12);
  let started = false, disposed = false, lastT = 0, shown = -1;
  let resolveReady!: () => void;
  const ready = new Promise<void>(r => { resolveReady = r; });

  const frameAt = (t: number) => Math.round(Math.min(1, Math.max(0, t)) * (m.frames - 1));
  const pinned = (i: number) => i === 0 || i === m.frames - 1; // the two hand-off frames stay decoded
  function remember(i: number, b: ImageBitmap) {
    bitmaps.delete(i);
    bitmaps.set(i, b);
    for (const [old, bmp] of bitmaps) {
      if (bitmaps.size <= keep) break;
      if (pinned(old) || old === i || old === shown) continue;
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
      return b;
    }, () => { decoding.delete(i); return null; });
    decoding.set(i, p);
    return p;
  }
  function nearestDecoded(i: number) {
    for (let d = 0; d < m.frames; d++) {
      if (bitmaps.has(i - d)) return i - d;
      if (bitmaps.has(i + d)) return i + d;
    }
    return -1;
  }
  function paint(i: number, b: ImageBitmap) {
    if (i === shown) return;
    shown = i;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(b, 0, 0, canvas.width, canvas.height);
  }
  function draw(t: number) {
    if (disposed) return;
    lastT = t;
    const i = frameAt(t);
    const exact = bitmaps.get(i);
    if (exact) { remember(i, exact); paint(i, exact); }
    else {
      const near = nearestDecoded(i);
      if (near >= 0) paint(near, bitmaps.get(near)!);
      decode(i).then(b => { if (b && frameAt(lastT) === i) paint(i, b); });
    }
    // decode ahead in both directions
    for (const k of [1, -1, 2, -2, 3]) { const j = i + k; if (j >= 0 && j < m.frames && blobs.has(j)) void decode(j); }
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
      if (frameAt(lastT) === i) { shown = -1; draw(lastT); }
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
