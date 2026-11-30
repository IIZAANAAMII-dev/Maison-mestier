// « Le relevé »: the reduced-motion stills (direction §9.13.1: « three baked stills in flow (points, traits,
// matière) »), so a visitor who asks for less motion never starts WebGL.
//   node art/releve/stills.cjs [http://localhost:3000]     (the dev server must run; Playwright and sharp)
// points and traits are rendered by the world itself (window.__releve.still, development only) for the landscape
// camera (1600 × 1000) and the portrait one (1000 × 1250); matière is the jour fond and the built stand of the plates,
// composited and framed the same way. Writes public/releve/releve-{points,traits,matiere}-{l,p}.{webp,avif}.
const path = require("node:path");
const fs = require("node:fs");
const repo = path.resolve(__dirname, "../..");
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const sharp = require(path.join(repo, "node_modules/sharp"));
const base = process.argv[2] || "http://localhost:3000";
const out = path.join(repo, "public/releve");

async function world(viewport) {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => { try { localStorage.setItem("mestier:trait:revu", new Date().toISOString()); } catch {} });
  const page = await ctx.newPage();
  await page.goto(base + "/?monde=1", { waitUntil: "load", timeout: 120000 });
  for (let i = 0; i < 90; i++) { const s = await page.evaluate(() => window.__seuil?.state?.()); if (s?.world) break; await page.waitForTimeout(1000); }
  await page.evaluate(() => document.fonts.ready);
  return { browser, page };
}
async function save(name, png) {
  const img = sharp(png);
  await img.clone().webp({ quality: 86, effort: 6 }).toFile(path.join(out, name + ".webp"));
  await img.clone().avif({ quality: 62, effort: 6, bitdepth: 10 }).toFile(path.join(out, name + ".avif"));
  console.log("wrote", name);
}
(async () => {
  if (!process.env.ONLY_MATIERE) for (const [o, viewport, w, h] of [["l", { width: 1440, height: 900 }, 1600, 1000], ["p", { width: 600, height: 1000 }, 1000, 1250]]) {
    const { browser, page } = await world(viewport);
    for (const kind of ["points", "traits"]) {
      const url = await page.evaluate(([k, ww, hh]) => window.__releve.still(k, ww, hh), [kind, w, h]);
      if (!url) throw new Error("no world for the stills");
      await save(`releve-${kind}-${o}`, Buffer.from(url.split(",")[1], "base64"));
    }
    await browser.close();
  }
  // matière: the built stand in daylight (the plates themselves), framed like the drawing
  const v4 = path.join(repo, "public/seuil/v4");
  const annot = o => JSON.parse(fs.readFileSync(path.join(v4, `annotations-${o}.json`), "utf8"));
  for (const [o, w, h, fill] of [["l", 1600, 1000, 0.78], ["p", 1000, 1250, 0.8]]) {
    const a = annot(o), [x0, y0, x1, y1] = a.standBox, bw = x1 - x0, bh = y1 - y0;
    const k = Math.max(Math.min((w * fill) / bw, (h * 0.74) / bh), (w + 2) / a.frame[0], (h + 2) / a.frame[1]);
    const W = Math.round(a.frame[0] * k), H = Math.round(a.frame[1] * k);
    const left = Math.round((x0 + bw / 2) * k - w / 2), top = Math.round((y0 + bh / 2) * k - h / 2);
    const fond = await sharp(path.join(v4, `jour-fond-${o}.webp`)).resize(W, H).toBuffer();
    const sujet = await sharp(path.join(v4, `bati-sujet-${o}.webp`)).resize(W, H).toBuffer();
    // (sharp composites after extract: composite into a buffer first, then frame it)
    const full = await sharp(fond).composite([{ input: sujet }]).png().toBuffer();
    const comp = await sharp(full).extract({ left: Math.min(Math.max(0, left), W - w), top: Math.min(Math.max(0, top), H - h), width: w, height: h }).png().toBuffer();
    await save(`releve-matiere-${o}`, comp);
  }
})().catch(e => { console.error(e); process.exit(1); });
