// node encode.cjs <in.png> <out_base> <avifQuality> <webpQuality> <lossless 0|1>
// AVIF 10-bit (4:4:4 for plates with fine lines) and a WebP fallback with the same name.
const sharp = require("sharp");
const [src, base, q, wq, lossless] = process.argv.slice(2);
(async () => {
  const img = sharp(src, { limitInputPixels: false });
  const meta = await img.metadata();
  const a = await img.clone().avif({ quality: +q, bitdepth: 10, chromaSubsampling: "4:4:4", effort: 6 }).toFile(base + ".avif");
  const w = lossless === "1"
    ? await img.clone().webp({ lossless: true, effort: 6 }).toFile(base + ".webp")
    : await img.clone().webp({ quality: +wq, alphaQuality: 90, effort: 6, smartSubsample: true }).toFile(base + ".webp");
  console.log(base, meta.width + "x" + meta.height, "avif", (a.size / 1024).toFixed(0) + "K", "webp", (w.size / 1024).toFixed(0) + "K");
})().catch(e => { console.error(e); process.exit(1); });
