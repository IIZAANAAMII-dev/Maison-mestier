// Encodes a grayscale depth atlas master (8-bit PNG) to the shipped WebP: lossy VP8, preset « text », quality 87, effort 6,
// gray written as RGB (no alpha). Lossless WebP of these maps weighs ≈ 71 KB; this weighs ≈ 13.7 KB with a mean error of
// .74 / 255 and a max of 9 / 255 (only on a few dozen pixels on the seams where two cells meet).
// usage: node art/galerie/encode.cjs <master.png> <out.webp>   (uses the repository's sharp)
const sharp = require("sharp");
const [, , src, out] = process.argv;
(async () => {
  const { data, info } = await sharp(src).extractChannel(0).raw().toBuffer({ resolveWithObject: true });
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 1 } })
    .toColourspace("srgb").webp({ quality: 87, effort: 6, preset: "text" }).toFile(out);
})().catch(e => { console.error(e); process.exit(1); });
