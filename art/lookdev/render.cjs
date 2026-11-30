// node art/lookdev/render.cjs <jobs.json> [port]   (or LD_PORT=<port>)
// Renders jobs through render.html (serve the transpile.mjs root on <port>, default 4321:
//   python3 -m http.server 4321 --directory <root>). Each job: { out, ...LD.render options }.
// A job with { project: [[x,y,z],…], shot, w, h, overscan, out } writes projected pixel coordinates (JSON);
// a job with { measures: true, out } writes the stand measures.
const { chromium } = require("playwright");
const fs = require("fs");
const http = require("http");
const sharp = require("sharp");

// The page PUTs raw premultiplied RGBA (bottom-up rows); we un-premultiply, flip and write the PNG.
function saver() {
  const pending = new Map();
  const server = http.createServer((req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "PUT, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "x-w, x-h, content-type");
    if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
    const out = decodeURIComponent(new URL(req.url, "http://x").searchParams.get("out"));
    const w = +req.headers["x-w"], h = +req.headers["x-h"];
    const chunks = [];
    req.on("data", c => chunks.push(c));
    req.on("end", async () => {
      const px = Buffer.concat(chunks);
      for (let i = 0; i < px.length; i += 4) { const a = px[i + 3]; if (a > 0 && a < 255) { const k = 255 / a; px[i] = Math.min(255, Math.round(px[i] * k)); px[i + 1] = Math.min(255, Math.round(px[i + 1] * k)); px[i + 2] = Math.min(255, Math.round(px[i + 2] * k)); } }
      // ?noflip=1 keeps the rows bottom-up: the floor's mirror pass (« refl ») is the picture upside down
      const im = sharp(px, { raw: { width: w, height: h, channels: 4 } });
      await (new URL(req.url, "http://x").searchParams.get("noflip") ? im : im.flip()).png({ compressionLevel: 2 }).toFile(out);
      res.writeHead(200); res.end("ok");
    });
  });
  return new Promise(r => server.listen(0, "127.0.0.1", () => r(server)));
}
(async () => {
  const jobs = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const port = process.argv[3] || process.env.LD_PORT || 4321;
  const server = await saver();
  const savePort = server.address().port;
  const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
  page.on("pageerror", e => console.log("[pageerror]", e.message));
  page.on("console", m => { const t = m.text(); if (/^done|error|warn|trait edges/i.test(t)) console.log("[page]", t.slice(0, 240)); });
  // LD_QUERY: render.html options (e.g. shadow=2048 for look-development previews)
  await page.goto(`http://localhost:${port}/lookdev/render.html${process.env.LD_QUERY ? "?" + process.env.LD_QUERY : ""}`);
  await page.waitForFunction(() => window.LD_READY === true, null, { timeout: 300000 });
  for (const job of jobs) {
    const t = Date.now();
    if (job.measures) { fs.writeFileSync(job.out, JSON.stringify(await page.evaluate(() => window.LD.measures), null, 1)); console.log("wrote", job.out); continue; }
    if (job.project) {
      const pts = await page.evaluate(j => window.LD.project(j.project, j.shot, j.w, j.h, j.overscan || 1), job);
      fs.writeFileSync(job.out, JSON.stringify(pts)); console.log("wrote", job.out); continue;
    }
    const { out, ...opts } = job;
    opts.save = `http://127.0.0.1:${savePort}/save?out=${encodeURIComponent(require("path").resolve(out))}${/^refl/.test(job.layer || "") ? "&noflip=1" : ""}`;
    const r = await page.evaluate(o => window.LD.render(o), opts);
    if (r !== "saved") throw new Error("save failed: " + r);
    console.log("wrote", out, ((Date.now() - t) / 1000).toFixed(1) + "s");
  }
  await browser.close();
  server.close();
})().catch(e => { console.error(e); process.exit(1); });
