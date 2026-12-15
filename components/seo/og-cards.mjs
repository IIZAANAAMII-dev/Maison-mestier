// « La carte de visite » (owner: add-seo · direction §9.6, seo.md §1.3): the designed share cards of every page
// type, plus the search logo, the manifest icons and app/favicon.ico. Run by hand after a copy or picture change,
// then commit the outputs; never part of `next build`:
//
//   node components/seo/og-cards.mjs              all cards and icons
//   node components/seo/og-cards.mjs accueil …    only the named cards
//
// Outputs: public/og/<card>.jpg (1200 × 630, sRGB, progressive JPEG q84, 4:4:4, ≤ 250 KB), public/og/logo-512.png,
// public/og/icon-192.png, icon-512.png, icon-maskable-512.png, app/favicon.ico (16 + 32 + 48), app/icon1.png (96), app/apple-icon.png (180).
// Engine: Satori + resvg as bundled in next (next/og), and sharp; both already installed. Fonts: static instances
// of our own OFL files (Newsreader 300 opsz 72, Inter 500 opsz 24), made with fontTools into a temp folder
// (python3 -m pip install fonttools brotli; on Windows: python -m pip install fonttools brotli). Data: lib/maison.ts
// and lib/pavillon.ts, transpiled on the fly, so names, delivery lines and alts are the site’s own; the home’s title
// is read from its <h1> (components/trace/Sequence.tsx). The card names and alts are declared in lib/seo.ts.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(join(ROOT, "package.json"));
const sharp = require("sharp");
const ts = require("typescript");
const { ImageResponse } = await import(pathToFileURL(join(ROOT, "node_modules/next/dist/compiled/@vercel/og/index.node.js")).href);
const OUT = join(ROOT, "public/og");
const TMP = mkdtempSync(join(tmpdir(), "mm-og-"));
mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
const want = (name) => !only.length || only.includes(name);

/* ── Data: the site’s own modules ─────────────────────────────────────────────────────────────────────── */
for (const f of ["maison", "pavillon", "offres"]) {
  const src = readFileSync(join(ROOT, "lib", f + ".ts"), "utf8");
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } })
    .outputText.replace(/require\("\.\/(maison|pavillon|offres)"\)/g, 'require("./$1.cjs")');
  writeFileSync(join(TMP, f + ".cjs"), js);
}
copyFileSync(join(ROOT, "lib/ateliers.json"), join(TMP, "ateliers.json"));
const { studies } = require(join(TMP, "maison.cjs"));
const { atelierPlate, atelierFamilies } = require(join(TMP, "pavillon.cjs"));
const ORDER = atelierFamilies.flatMap(f => f.slugs);
const { offres } = require(join(TMP, "offres.cjs"));

/* ── Fonts: static instances of our variable OFL files ───────────────────────────────────────────────── */
// The first Python that has fontTools: python3 elsewhere; on Windows python or the py launcher first (« python3 » is
// often only the Microsoft Store alias there, which fails).
const PYTHONS = process.platform === "win32" ? ["python", "py", "python3"] : ["python3", "python"];
const INSTANCER = `
import sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
src, out = sys.argv[1], sys.argv[2]
for name, axes, dest in [("newsreader-roman-latin", {"wght": 300, "opsz": 72}, "serif.ttf"), ("inter-roman-latin", {"wght": 500, "opsz": 24}, "sans.ttf")]:
    f = instancer.instantiateVariableFont(TTFont(src + "/" + name + ".woff2"), axes)
    f.flavor = None
    f.save(out + "/" + dest)
`;
const pythonErrors = [];
const instanced = PYTHONS.some(py => {
  try { execFileSync(py, ["-c", INSTANCER, join(ROOT, "app/fonts/maison"), TMP], { stdio: ["ignore", "pipe", "pipe"] }); return true; }
  catch (error) { pythonErrors.push(`${py}: ${String(error.stderr || error.message).trim().split("\n").pop()}`); return false; }
});
if (!instanced) throw new Error("No Python with fontTools (python3 -m pip install fonttools brotli):\n  " + pythonErrors.join("\n  "));
const fonts = [
  { name: "MM Serif", data: readFileSync(join(TMP, "serif.ttf")), weight: 300, style: "normal" },
  { name: "MM Sans", data: readFileSync(join(TMP, "sans.ttf")), weight: 500, style: "normal" },
];
const ASCENT = 1470 / 2000; // Newsreader hhea ascent / upm: the baseline sits .735 em under a 1-em line box

/* ── Tokens (direction §2.1, §2.2, §2.6) ─────────────────────────────────────────────────────────────── */
const C = {
  porcelain: "#F6F3ED", ink: "#15181F", text2: "#63656B", night: "#0E0E10", raised: "#19191C",
  onDark: "#F3EEE6", onDark2: "#A6A7AD", maison: "#8E2A23", lacquerLow: "#3F110E", onRed: "#F6EFE8",
};
const W = 1200, H = 630, X = 64; // card, side margin
const NBSP = " ";

const h = (type, style, ...children) => ({ type, props: { style, children: children.length > 1 ? children : children[0] } });
const img = (src, style) => ({ type: "img", props: { src, width: style.width, height: style.height, style } });
const uri = (buf, mime = "image/png") => `data:${mime};base64,${buf.toString("base64")}`;
const pub = (p) => join(ROOT, "public", p.replace(/^\//, ""));

const serif = (size, color, extra = {}) => ({ fontFamily: "MM Serif", fontWeight: 300, fontSize: size, lineHeight: 1, letterSpacing: -0.022 * size, color, ...extra });
const sans = (size, color, extra = {}) => ({ fontFamily: "MM Sans", fontWeight: 500, fontSize: size, lineHeight: 1.32, letterSpacing: -0.012 * size, color, ...extra });

/* The logo of the house (public/logo/maison-mestier-logo.svg, art/logo): the brush M, the rule and « aison / estier »,
   72 px tall; the script and the rule get a 12-unit stroke (≈ .55 px here) so their hairlines survive the raster. */
const M_AR = 1938 / 1512;
const LOCKUP = readFileSync(pub("logo/maison-mestier-logo.svg"), "utf8");
const LOCK_VB = LOCKUP.match(/viewBox="([^"]+)"/)[1].split(" ").map(Number);
const lockup = (color) => uri(Buffer.from(LOCKUP
  .replace(/currentColor/g, color)
  .replace(/<rect /, `<rect stroke="${color}" stroke-width="12" `)
  .replace(/<path d="([^"]+)"\/><\/g>/, `<path stroke="${color}" stroke-width="12" stroke-linejoin="round" d="$1"/></g>`)), "image/svg+xml");
const LOCK_H = 72;
const sign = (tone) => h("div", { display: "flex", alignItems: "center", marginTop: -14 },
  img(lockup(tone === "ink" ? "#1C2333" : tone === "red" ? C.onRed : C.onDark), { width: Math.round(LOCK_H * LOCK_VB[2] / LOCK_VB[3]), height: LOCK_H }));

/* Continuous corners: CSS corner-shape superellipse(1.8) over 1.6 × r (direction §2.2), as an alpha mask. */
function squirclePath(w, h, r) {
  const R = Math.min(1.6 * r, w / 2, h / 2), e = 2 / 2 ** 1.8, N = 32, pts = [];
  const arc = (from, to, fx) => {
    for (let i = 0; i <= N; i++) {
      const t = (from + (to - from) * i / N) * Math.PI / 2;
      pts.push(fx(Math.abs(Math.cos(t)) ** e * R, Math.abs(Math.sin(t)) ** e * R));
    }
  };
  arc(0, 1, (c, s) => [R - c, R - s]);          // top left: (0, R) → (R, 0)
  arc(1, 0, (c, s) => [w - R + c, R - s]);      // top right: (w − R, 0) → (w, R)
  arc(0, 1, (c, s) => [w - R + c, h - R + s]);  // bottom right: (w, h − R) → (w − R, h)
  arc(1, 0, (c, s) => [R - c, h - R + s]);      // bottom left: (R, h) → (0, h − R)
  return "M" + pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join("L") + "Z";
}
async function windowPng(file, w, h, r, { position = "centre", zoom = 1, focus = [0.5, 0.5] } = {}) {
  const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><path d="${squirclePath(w, h, r)}" fill="#fff"/></svg>`);
  let p = sharp(pub(file));
  if (zoom > 1) { // a closer crop around a focus point (fractions of the picture)
    const m = await sharp(pub(file)).metadata(), cw = Math.round(m.width / zoom), ch = Math.round(m.height / zoom);
    p = p.extract({ left: Math.round(Math.min(m.width - cw, Math.max(0, m.width * focus[0] - cw / 2))), top: Math.round(Math.min(m.height - ch, Math.max(0, m.height * focus[1] - ch / 2))), width: cw, height: ch });
    p = sharp(await p.toBuffer());
  }
  const buf = await p.resize(w, h, { fit: "cover", position }).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
  return uri(buf);
}
async function cover(file, w, h, { position = "centre", top = null } = {}) {
  let p = sharp(pub(file));
  if (top !== null) {
    const m = await sharp(pub(file)).metadata();
    const scale = w / m.width, ch = Math.round(h / scale);
    p = p.extract({ left: 0, top: Math.round(Math.min(m.height - ch, Math.max(0, (m.height - ch) * top))), width: m.width, height: ch });
  }
  return uri(await p.resize(w, h, { fit: "cover", position }).jpeg({ quality: 92 }).toBuffer(), "image/jpeg");
}

async function save(name, el) {
  if (!want(name)) return;
  const png = Buffer.from(await new ImageResponse(el, { width: W, height: H, fonts }).arrayBuffer());
  const jpg = await sharp(png).jpeg({ quality: 84, progressive: true, mozjpeg: true, chromaSubsampling: "4:4:4" }).toBuffer();
  writeFileSync(join(OUT, name + ".jpg"), jpg);
  console.log(name.padEnd(28), (jpg.length / 1024).toFixed(0).padStart(4), "KB");
  if (jpg.length > 250 * 1024) console.warn("  over the 250 KB budget");
}

/* ══ A · Le seuil (the home and the default card): the hero still itself ══════════════════════════════
   The red studio’s two plates (fond P−3, sujet P−1) with the masthead between them, so the portique crown
   covers the foot of the home’s title exactly as on the site (sequence.css: the line box top sits at
   crown + .115 em − .705 em, 300 plate px on a 1440 screen). Plate space is 3168 × 1980. The title is the text
   of the home’s <h1 id="seuil-titre"> (components/trace/Sequence.tsx), on one line as on a desktop screen. */
function heroTitle() {
  const h1 = readFileSync(join(ROOT, "components/trace/Sequence.tsx"), "utf8").match(/<h1\b[^>]*\bid="seuil-titre"[^>]*>([\s\S]*?)<\/h1>/)?.[1];
  if (!h1) throw new Error("components/trace/Sequence.tsx: no <h1 id=\"seuil-titre\"> for the accueil card");
  const text = h1.replace(/\{"([^"]*)"\}/g, "$1").replace(/<[^>]*>/g, "");
  if (/[{}]/.test(text)) throw new Error("the home’s <h1> holds an expression: the accueil card cannot read its text");
  return text.replace(/&nbsp;/g, NBSP).replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}
if (want("accueil")) {
  const A = JSON.parse(readFileSync(pub("seuil/v4/annotations-l.json"), "utf8"));
  const [FW, FH] = A.frame, crown = A.crownTop / FH;
  const size = 300, lineTop = crown * FH + (0.115 - 0.705) * size; // plate px
  const capTop = lineTop + (ASCENT - 0.67) * size;
  // Frame the masthead’s cap top at 124 px and the plinth’s front at 566 px of the card, centred on the plate.
  const plinthFront = Math.max(...A.plinth.map(p => p[1])) + 30;
  const k = (566 - 124) / (plinthFront - capTop);
  const cw = W / k, ch = H / k, x0 = FW / 2 - cw / 2, y0 = capTop - 124 / k;
  const crop = async (file) => {
    const m = await sharp(pub(file)).metadata(), f = m.width / FW;
    return sharp(pub(file)).extract({ left: Math.round(x0 * f), top: Math.round(y0 * f), width: Math.round(cw * f), height: Math.round(ch * f) }).resize(W, H);
  };
  const fond = uri(await (await crop("seuil/v4/rouge-fond-l.webp")).jpeg({ quality: 92 }).toBuffer(), "image/jpeg");
  const sujet = uri(await (await crop("seuil/v4/rouge-sujet-l.webp")).png().toBuffer());
  const s = size * k;
  await save("accueil", h("div", { width: W, height: H, display: "flex", position: "relative", background: C.lacquerLow },
    img(fond, { position: "absolute", left: 0, top: 0, width: W, height: H }),
    h("div", { position: "absolute", left: 0, top: Math.round((lineTop - y0) * k), width: W, display: "flex", justifyContent: "center",
      ...serif(s, C.onRed, { letterSpacing: -0.028 * s, whiteSpace: "nowrap" }) }, heroTitle()),
    img(sujet, { position: "absolute", left: 0, top: 0, width: W, height: H }),
    // signed at the foot, like a print: at the top it would crowd the masthead
    h("div", { position: "absolute", left: X, bottom: 46, display: "flex" }, sign("red")),
  ));
}

/* ══ B · L’atelier: porcelain, the ateliers window (3:2, r 34, continuous corners) and the name ═════════ */
const WIN = { w: 648, h: 432 }; WIN.x = W - X - WIN.w; WIN.y = (H - WIN.h) / 2;
const COL = WIN.x - X - 56; // the text column
function porcelainWindow(win, title, line, { titleSize = 64 } = {}) {
  return h("div", { width: W, height: H, display: "flex", position: "relative", background: C.porcelain },
    h("div", { position: "absolute", left: X, top: WIN.y, display: "flex" }, sign("ink")),
    h("div", { position: "absolute", left: X, top: 0, height: WIN.y + WIN.h, width: COL, display: "flex", flexDirection: "column", justifyContent: "flex-end" },
      h("div", { ...serif(titleSize, C.ink), textWrap: "balance", lineHeight: 1.02 }, title),
      // a compound (« e-commerce », « pop-up ») never breaks at its hyphen: U+2011, which the sans (Inter) has
      line ? h("div", { ...sans(22, C.text2), marginTop: 18, textWrap: "balance" }, line.replace(/(\p{L})-(\p{L})/gu, "$1‑$2")) : null),
    img(win, { position: "absolute", left: WIN.x, top: WIN.y, width: WIN.w, height: WIN.h }),
  );
}
for (const slug of ORDER) {
  const name = "atelier-" + slug;
  if (!want(name)) continue;
  const plate = atelierPlate[slug];
  await save(name, porcelainWindow(await windowPng(plate.window.webp, WIN.w, WIN.h, 34), plate.name, plate.delivery));
}

/* ══ C · L’étude: the night photograph full bleed, E-3’s three lines bottom left (as the study cover) ═══ */
const STUDY = { "le-portique": { file: "portique", top: 0.9, scrim: 0.6 }, lentracte: { file: "entracte", top: 0.62, scrim: 0.58 }, lempreinte: { file: "empreinte", top: 0.42, scrim: 0.55 } };
for (const s of studies) {
  const name = "etude-" + s.slug;
  if (!want(name)) continue;
  const bg = await cover(`images/v4/${STUDY[s.slug].file}.webp`, W, H, { top: STUDY[s.slug].top });
  await save(name, h("div", { width: W, height: H, display: "flex", position: "relative", background: C.night },
    img(bg, { position: "absolute", left: 0, top: 0, width: W, height: H }),
    // scrims: night 0 → 55 % over 40 % of the frame behind the copy, a lighter one under the sign
    // one night scrim behind the copy (0 → 55 %, a little over 40 % of the frame: the photographs are light)
    h("div", { position: "absolute", left: 0, top: 0, width: W, height: H, display: "flex",
      backgroundImage: `linear-gradient(to top, rgba(14,14,16,${STUDY[s.slug].scrim}) 0%, rgba(14,14,16,${(STUDY[s.slug].scrim * 0.8).toFixed(2)}) 22%, rgba(14,14,16,${(STUDY[s.slug].scrim * 0.36).toFixed(2)}) 42%, rgba(14,14,16,0) 58%)` }),
    h("div", { position: "absolute", left: X, bottom: 50, display: "flex", flexDirection: "column" },
      h("div", { ...sans(21, "rgba(243,238,230,.86)"), lineHeight: 1 }, "Étude de création"),
      h("div", { ...serif(104, C.onDark, { letterSpacing: -0.026 * 104 }), marginTop: 26 }, s.name),
      h("div", { ...sans(23, "rgba(243,238,230,.86)"), marginTop: 12 }, s.material)),
    // the signature sits in the scrim, on the material line (the photographs are light at the top)
    h("div", { position: "absolute", right: X, bottom: 56, display: "flex" }, sign("ivory")),
  ));
}

/* ══ D · Le laboratoire: the day studio’s still in the window, L-1’s line ═══════════════════════════════ */
if (want("laboratoire")) await save("laboratoire", porcelainWindow(
  await windowPng("laboratoire/labo-ensemble.webp", WIN.w, WIN.h, 34, { zoom: 1.3, focus: [0.5, 0.56] }), "Le laboratoire", "La maquette du stand, à\u00A0tourner du bout des doigts."));

/* ══ E · Les salles: the hubs and La Maison ═════════════════════════════════════════════════════════════ */
if (want("ateliers")) {
  // The four current offers in the index order; the eight métiers still have their own distinct share cards.
  const tw = 300, th = 172, gap = 16, caption = 28, row = th + caption + gap;
  const gx = W - X - (2 * tw + gap), gy = (H - (2 * row - gap)) / 2;
  const tiles = await Promise.all(offres.map(({ slug }) => windowPng(atelierPlate[slug].window.webp, 2 * tw, 2 * th, 16)));
  await save("ateliers", h("div", { width: W, height: H, display: "flex", position: "relative", background: C.porcelain },
    h("div", { position: "absolute", left: X, top: gy, display: "flex" }, sign("ink")),
    h("div", { position: "absolute", left: X, top: 0, height: gy + 2 * row - gap, width: gx - X - 48, display: "flex", flexDirection: "column", justifyContent: "flex-end" },
      h("div", { ...serif(72, C.ink), lineHeight: 1.02 }, "Quatre ateliers."),
      h("div", { ...sans(22, C.text2), marginTop: 16 }, "Du premier croquis au jour J.")),
    ...tiles.map((tile, i) => h("div", {
      position: "absolute", left: gx + (i % 2) * (tw + gap), top: gy + Math.floor(i / 2) * row,
      display: "flex", flexDirection: "column", width: tw,
    }, img(tile, { width: tw, height: th }),
    h("div", { ...sans(20, C.ink), paddingTop: 5 }, offres[i].label))),
  ));
}

if (want("recherches")) {
  const cw = 196, chh = 245, gap = 18, x0 = W - X - (3 * cw + 2 * gap), y0 = (H - chh) / 2;
  const cards = await Promise.all(studies.map(s => windowPng(`images/v4/${STUDY[s.slug].file}-p.webp`, cw, chh, 24)));
  await save("recherches", h("div", { width: W, height: H, display: "flex", position: "relative", background: C.night },
    h("div", { position: "absolute", left: X, top: y0, display: "flex" }, sign("ivory")),
    h("div", { position: "absolute", left: X, top: 0, height: y0 + chh, width: x0 - X - 56, display: "flex", flexDirection: "column", justifyContent: "flex-end" },
      h("div", { ...serif(72, C.onDark) }, "Trois études."),
      // the first sentence of the page’s chapeau (app/recherches/EtudesHub.tsx)
      h("div", { ...sans(22, C.onDark2), marginTop: 18 }, "Ces recherches internes de la Maison posent trois questions.")),
    ...cards.map((c, i) => h("div", { position: "absolute", left: x0 + i * (cw + gap), top: y0, width: cw, height: chh, display: "flex" },
      img(c, { width: cw, height: chh }))),
  ));
}

/* La Maison: the colophon’s blind-embossed M (lit up-left, pressed paper, never an outline). */
async function embossedM(w) {
  const hgt = Math.round(w / M_AR), pad = 24;
  const path = readFileSync(pub("charte/monogramme-ivoire.svg"), "utf8").match(/ d="([^"]+)"/)[1];
  const shape = (fill, dx = 0, dy = 0, blur = 0) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w + 2 * pad}" height="${hgt + 2 * pad}" viewBox="${141 - pad * 1938 / w} ${69 - pad * 1938 / w} ${1938 + 2 * pad * 1938 / w} ${1512 + 2 * pad * 1938 / w}">
    ${blur ? `<filter id="b" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${blur * 1938 / w}"/></filter>` : ""}
    <path d="${path}" fill="${fill}" transform="translate(${dx * 1938 / w} ${dy * 1938 / w})" ${blur ? 'filter="url(#b)"' : ""}/></svg>`);
  const base = sharp({ create: { width: w + 2 * pad, height: hgt + 2 * pad, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });
  const buf = await base.composite([
    { input: shape("rgba(60,48,36,.20)", 4, 6, 5) },       // the soft fall-off on the lower right
    { input: shape("rgba(60,48,36,.16)", 1.5, 2, 1.2) },   // the crisp lower-right flank
    { input: shape("rgba(255,255,255,.75)", -1.4, -1.4, 1) }, // the lit flank, upper left
    { input: shape("#F7F4EF") },                              // the raised face: the same paper, a breath lighter
  ]).png().toBuffer();
  return { src: uri(buf), w: w + 2 * pad, h: hgt + 2 * pad, pad };
}
if (want("la-maison")) {
  const m = await embossedM(500);
  await save("la-maison", h("div", { width: W, height: H, display: "flex", position: "relative", background: C.porcelain },
    h("div", { position: "absolute", left: X, top: WIN.y, display: "flex" }, sign("ink")),
    h("div", { position: "absolute", left: X, top: 0, height: WIN.y + WIN.h, width: COL, display: "flex", flexDirection: "column", justifyContent: "flex-end" },
      h("div", { ...serif(72, C.ink) }, "La Maison"),
      h("div", { ...sans(22, C.text2), marginTop: 18 }, "Du premier croquis au jour J.")),
    img(m.src, { position: "absolute", left: W - X - m.w + m.pad - 10, top: (H - m.h) / 2, width: m.w, height: m.h }),
  ));
}

/* Votre projet: the red room’s lacquer field (direction §2.1, as CSS, rendered as light) and P-1. */
async function lacquer() {
  const rad = 112 * Math.PI / 180, dx = Math.sin(rad), dy = -Math.cos(rad), len = Math.abs(W * dx) + Math.abs(H * dy);
  const [sx, sy, ex, ey] = [W / 2 - dx * len / 2, H / 2 - dy * len / 2, W / 2 + dx * len / 2, H / 2 + dy * len / 2];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>
      <radialGradient id="floor" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${W * 0.5} ${H * 1.28}) scale(${W * 1.3} ${H * 0.95})">
        <stop offset="0" stop-color="${C.lacquerLow}"/><stop offset=".64" stop-color="${C.lacquerLow}" stop-opacity="0"/></radialGradient>
      <linearGradient id="band" gradientUnits="userSpaceOnUse" x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}">
        <stop offset=".32" stop-color="#FFE6DC" stop-opacity="0"/><stop offset=".45" stop-color="#FFE6DC" stop-opacity=".04"/><stop offset=".56" stop-color="#FFE6DC" stop-opacity="0"/></linearGradient>
      <radialGradient id="key" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${W * 0.14} ${H * -0.06}) scale(${W * 0.7} ${H * 0.6})">
        <stop offset="0" stop-color="#FFC8B4" stop-opacity=".15"/><stop offset=".62" stop-color="#FFC8B4" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="${C.maison}"/><rect width="${W}" height="${H}" fill="url(#floor)"/>
    <rect width="${W}" height="${H}" fill="url(#band)"/><rect width="${W}" height="${H}" fill="url(#key)"/></svg>`;
  return uri(await sharp(Buffer.from(svg)).png().toBuffer());
}
if (want("projet")) await save("projet", h("div", { width: W, height: H, display: "flex", position: "relative" },
  img(await lacquer(), { position: "absolute", left: 0, top: 0, width: W, height: H }),
  h("div", { position: "absolute", left: X, top: 52, display: "flex" }, sign("red")),
  h("div", { position: "absolute", left: X, bottom: 56, width: W - 2 * X, display: "flex", flexDirection: "column" },
    h("div", { ...serif(104, C.onRed) }, `Quel est votre projet${NBSP}?`),
    // the first sentence of the page’s lead (app/projet/ProjetEntree.tsx) and of its description (lib/seo.ts)
    h("div", { ...sans(23, "rgba(246,239,232,.80)"), marginTop: 22 }, "Dites-nous ce que vous préparez, même si ce n’est encore qu’une idée."))));

/* ══ F · Le cahier (legal pages, credits, 404): porcelain, the title, its lead, nothing else ════════════ */
const CAHIER = [
  ["cahier-mentions-legales", "Mentions légales", "Ce que la loi demande d’afficher, et qui fait ce site."],
  ["cahier-confidentialite", "Politique de confidentialité", "Ce que ce site fait de vos données, et ce qu’il ne fait pas."],
  ["cahier-cgv", "Conditions générales de vente", "Les conditions de nos prestations."],
  ["cahier-cookies", "Cookies et stockage du navigateur", "Ce que ce site garde dans votre navigateur."],
  ["reperages", "Crédits et références", "Les références qui ont nourri le site, avec leurs auteurs."],
];
for (const [name, title, lead] of CAHIER) await save(name, h("div", { width: W, height: H, display: "flex", position: "relative", background: C.porcelain },
  h("div", { position: "absolute", left: X, top: 56, display: "flex" }, sign("ink")),
  h("div", { position: "absolute", left: X, bottom: 58, width: 900, display: "flex", flexDirection: "column" },
    h("div", { ...serif(92, C.ink), textWrap: "balance", lineHeight: 1.0 }, title),
    h("div", { ...sans(23, C.text2), marginTop: 24 }, lead))));

/* The 404: the stand that is not built yet, as its hidden-line drawing (direction §4.18), and X-1. */
if (want("perdu")) {
  const A = JSON.parse(readFileSync(pub("seuil/v4/annotations-l.json"), "utf8"));
  const [FW] = A.frame, [bx0, by0, bx1, by1] = A.standBox;
  const m = await sharp(pub("seuil/v4/trait-l.webp")).metadata(), f = m.width / FW, padP = 60;
  const box = { left: Math.round((bx0 - padP) * f), top: Math.round((by0 - padP) * f), width: Math.round((bx1 - bx0 + 2 * padP) * f), height: Math.round((by1 - by0 + 2 * padP + 40) * f) };
  const dw = 560, dh = Math.round(dw * box.height / box.width);
  const drawing = uri(await sharp(pub("seuil/v4/trait-l.webp")).extract(box).resize(dw, dh).png().toBuffer());
  await save("perdu", h("div", { width: W, height: H, display: "flex", position: "relative", background: C.porcelain },
    img(drawing, { position: "absolute", right: X - 16, top: 64, width: dw, height: dh }),
    h("div", { position: "absolute", left: X, top: 56, display: "flex" }, sign("ink")),
    h("div", { position: "absolute", left: X, bottom: 58, width: 520, display: "flex", flexDirection: "column" },
      h("div", { ...serif(72, C.ink), lineHeight: 1.02 }, "Rien n’est monté à cette adresse."),
      h("div", { ...sans(22, C.text2), marginTop: 22 }, "Les ateliers, eux, sont ouverts."))));
}

/* ══ Icons: the search logo, the manifest icons, app/favicon.ico (from app/icon.svg, owner graphics) ═══ */
if (want("icons")) {
  const icon = readFileSync(join(ROOT, "app/icon.svg"));
  const png = (size, svg = icon) => sharp(svg, { density: Math.ceil(72 * size / 64) }).resize(size, size).png().toBuffer();
  writeFileSync(join(OUT, "logo-512.png"), await png(512));
  writeFileSync(join(OUT, "icon-512.png"), await png(512));
  writeFileSync(join(OUT, "icon-192.png"), await png(192));
  writeFileSync(join(ROOT, "app/icon1.png"), await png(96));
  writeFileSync(join(ROOT, "app/apple-icon.png"), await png(180));
  // Maskable: full-bleed Maison red; the M scaled into the 80 % safe circle.
  const src = icon.toString("utf8");
  const mPath = src.match(/<path class="m"[^>]*\/>/)[0].replace(/transform="translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)"/, (_, x, y, s) => {
    const k = 0.78, cx = 32, cy = 32; // shrink around the centre
    return `transform="translate(${cx - (cx - x) * k} ${cy - (cy - y) * k}) scale(${s * k})"`;
  });
  const maskable = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><rect width="64" height="64" fill="${C.maison}"/>${mPath}</svg>`);
  writeFileSync(join(OUT, "icon-maskable-512.png"), await png(512, maskable));
  // favicon.ico: PNG-compressed entries (Windows Vista+ and every browser read them).
  const sizes = [48, 32, 16], pngs = await Promise.all(sizes.map(s => png(s)));
  const head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
  let offset = head.length;
  sizes.forEach((s, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(s, e); head.writeUInt8(s, e + 1); head.writeUInt8(0, e + 2); head.writeUInt8(0, e + 3);
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6); head.writeUInt32LE(pngs[i].length, e + 8); head.writeUInt32LE(offset, e + 12);
    offset += pngs[i].length;
  });
  writeFileSync(join(ROOT, "app/favicon.ico"), Buffer.concat([head, ...pngs]));
  console.log("icons: public/og/logo-512.png, icon-192.png, icon-512.png, icon-maskable-512.png, app/favicon.ico, app/icon1.png, app/apple-icon.png");
}
