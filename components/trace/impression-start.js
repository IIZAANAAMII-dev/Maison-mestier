// Maison Mestier · « Le générique », the director of the introduction (owner: the loader team · direction §9.21 B).
// Inline and synchronous, before the first paint of the home. It decides whether the intro plays, opens the dialog,
// owns the clock (its own rAF: GSAP arrives with hydration, too late for a first frame), and hands over:
//   html[data-intro] = playing → aperture (the door opens) → done, html[data-intro-reveal] (masthead and hero
//   copy rise, see sequence.css), events mm:intro-aperture { duration } and mm:intro-done { skipped } (once).
// One real number drives the screen: p, the share of the first screen that has loaded (the two preloaded faces and
// the two first plates of the hero, decoded, in the orientation actually used). The pen, the hairline and the
// counter show the same p, followed by a hand that cannot write faster than a hand writes and never stops moving.
// The type is staged by what has arrived. The ink spreads behind the nib as it writes (a hairline at the pen's head,
// the full weight of the letter behind it); when p reaches 1 the spreading catches up with the head along the writing
// direction, the letter is full, becomes a hole onto the live hero and opens; the bars leave with it. Past 5.3 s the door opens with whatever has loaded (open by about 6 s).
// QA: ?intro=revoir replays; &trait=1.45 freezes the frame at t = 1.45 s (a cached visit, deterministic).
(() => {
  const d = document, w = window, html = d.documentElement;
  const dialog = d.getElementById("trait-intro");
  if (!dialog || typeof dialog.show !== "function" || html.hasAttribute("data-intro")) return;
  const query = new URLSearchParams(location.search);
  const replay = query.get("intro") === "revoir";
  const FREEZE = query.has("trait") ? Number(query.get("trait")) : NaN;
  const frozen = Number.isFinite(FREEZE);
  const nav = performance.getEntriesByType ? performance.getEntriesByType("navigation")[0] : null;
  // Reduced motion: no intro. The hero appears with a .3 s crossfade (Web Animations: global CSS rules cannot
  // flatten it), and no data-intro is set (lib/motion/route.ts resolves at once).
  if (w.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    d.addEventListener("DOMContentLoaded", () => {
      for (const el of d.querySelectorAll("#seuil .seuil-stage, .mm-head")) {
        if (el.animate) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: "linear" });
      }
    }, { once: true });
    return;
  }
  if (!replay && !frozen) {
    if (nav && nav.type === "back_forward") return;
    if (location.hash || query.has("atelier")) return;
  }
  // Once per session (the flag is set when it starts, so a reload mid-intro does not replay it).
  const KEY = "mestier:trait:vu";
  let seen = false;
  try { seen = Boolean(w.sessionStorage.getItem(KEY)); } catch { /* private mode: it plays */ }
  if (seen && !replay && !frozen) return;
  // Return visits (§9.4): within 14 days of a full intro the hero appears at once (the header M signs instead:
  // html[data-intro-return]). The date of the last full intro is the only thing kept (listed on « Cookies »).
  const RETURN = "mestier:trait:revu";
  let recent = false;
  try { const at = Date.parse(w.localStorage.getItem(RETURN) || ""); recent = Number.isFinite(at) && Date.now() - at < 14 * 864e5; } catch { /* storage off: it plays */ }
  if (recent && !replay && !frozen) { html.setAttribute("data-intro-return", ""); return; }
  try { w.sessionStorage.setItem(KEY, "1"); } catch { /* ignore */ }

  const G = __GEOM__;
  const BOX = G.box, WIDE = G.wide, RATIO = BOX.w / BOX.h;
  const CX = BOX.x + BOX.w / 2, CY = BOX.y + BOX.h / 2;

  // ── The score (seconds). Before completion the clock is the wall clock and the real progress; after it (tC)
  // everything is counted from it (u = t − tC), so a slow connection only stretches the writing, never the ending.
  const PEN_START = 0.15;        // the survey leads the pen
  const PEN_SPEED = 1.05;        // the fastest the hand writes: the whole M in about a second
  const MIN_SHOW = 0.9;          // the title card is read before the letter fills
  const SWELL = [0, 0.35];       // the ink catches up with the nib: the letter is full lacquer at its end
  const INK = 1.0;               // how long a point of the line takes to swell from the hairline to the full weight
  const CLEAR = [0.35, 0.62];    // the red clears: the window onto the red studio (it melts into the door's start)
  const OPEN = [0.5, 1.5];       // the door opens toward you; the bars leave with it
  const BARS = [0.5, 1.3];
  const REVEAL = 1.2;            // masthead, line, actions, cue (sequence.css; the hero resolves last)
  const END = 1.5;               // interactive
  const CAP = 5.3;               // wall clock: past it the door opens with whatever has loaded
  const SKIP_RATE = 5;           // the rest in about .4 s
  const SKIP_HOLD = 0.8;         // after a skip, the solid M waits at most this long for the first plates

  // ── What is loaded, and what each piece weighs in p (all of it blocks the door, until CAP)
  const WEIGHT = { serif: 0.14, sans: 0.12, fond: 0.3, sujet: 0.44 };
  const KEYS = Object.keys(WEIGHT);

  // ── Eases: the lib/motion curves, solved as cubic-béziers
  function bezier(x1, y1, x2, y2) {
    const A = (a, b) => 1 - 3 * b + 3 * a, B = (a, b) => 3 * b - 6 * a, C = a => 3 * a;
    const at = (t, a, b) => ((A(a, b) * t + B(a, b)) * t + C(a)) * t;
    const slope = (t, a, b) => 3 * A(a, b) * t * t + 2 * B(a, b) * t + C(a);
    return x => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 8; i++) { const s = slope(t, x1, x2); if (Math.abs(s) < 1e-6) break; t -= (at(t, x1, x2) - x) / s; }
      t = Math.min(1, Math.max(0, t));
      return at(t, y1, y2);
    };
  }
  const mmOut = bezier(.16, 1, .3, 1), mmInOut = bezier(.76, 0, .24, 1), mmUi = bezier(.28, .11, .32, 1);
  const clamp = x => (x < 0 ? 0 : x > 1 ? 1 : x);
  const span = (t, a, b) => clamp((t - a) / (b - a));
  const mix = (a, b, k) => a + (b - a) * k;
  const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const bell = x => Math.exp(-x * x);
  const seeded = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // ── Elements (the hero is parsed after this script: looked up lazily)
  const $ = s => dialog.querySelector(s);
  const fieldSvg = $(".trait-scene--field"), inkSvg = $(".trait-scene--ink");
  const ground = $(".trait-ground"), hole = $(".trait-hole"), ink = $(".trait-ink"), leak = $(".trait-leak"), leakGrad = d.getElementById("trait-leak");
  const pen = $(".trait-pen"), fill = $(".trait-fill"), rim = $(".trait-rim");
  const canvas = $(".trait-points"), dustFar = $(".trait-dust--far"), dustNear = $(".trait-dust--near");
  const motA = $(".trait-mot--a"), motB = $(".trait-mot--b"), lineA = motA.querySelector(".ln > span"), lineB = motB.querySelector(".ln > span");
  const sous = $(".trait-sous"), sousLine = sous.querySelector(".ln > span");
  const barHaut = $(".trait-bar--haut"), barBas = $(".trait-bar--bas");
  const acte = $(".trait-acte"), gestes = Array.from(dialog.querySelectorAll(".trait-gestes span")), hair = $(".trait-progress i");
  const count = $(".trait-count"), zero = $(".trait-zero"), num = $(".trait-num");
  const skipBtn = $(".trait-skip"), status = $("[role=status]");
  const M_PATH = fill.getAttribute("d");
  const encre = $(".trait-encre");
  const LINE_LEN = G.len;        // the pen's line in the letter's units (≈ 6 160), sampled on the server (G.line)
  let zoomEl = null;
  const zoom = () => zoomEl || (zoomEl = d.getElementById("seuil-zoom"));
  // every write goes through a cache: a value that has not changed is not written again
  const cache = new WeakMap();
  function put(el, key, value) {
    let c = cache.get(el);
    if (!c) cache.set(el, c = {});
    if (c[key] === value) return;
    c[key] = value;
    if (key === "text") el.textContent = value;
    else if (key[0] === "@") { if (value === null) el.removeAttribute(key.slice(1)); else el.setAttribute(key.slice(1), value); }
    else if (key[0] === "-") el.style.setProperty(key, value);
    else el.style[key] = value;
  }

  // ── Geometry. Desktop: the M in the middle of the picture (58 % of its height), the two words on its diagonal.
  // Phones: the M in the air between « Maison » and « Mestier ». It grows about its widest stroke until the screen is
  // inside the ink, never inside a counter.
  let W = 0, H = 0, phone = false, s0 = 1, mcx = 0, mcy = 0, wx = 0, wy = 0, Z = 40, DROP = 0, barH = 0;
  let pw = 0, ph = 0, pdpr = 1, ctx = null, ictx = null, laque = null, inkDrawn = -1;
  let OUTLINE = null;
  const geo = { up: 300, down: 300 };
  // the glow of the wave: a buffer five times smaller than the points' canvas, drawn back enlarged (a soft light that
  // comes from the points themselves, capped at 12 %)
  const GK = 0.2, GLOW = 0.1, glow = d.createElement("canvas"), gctx = glow.getContext("2d");
  const glowDot = (() => {
    const c = d.createElement("canvas"); c.width = c.height = 12;
    const x = c.getContext("2d"), gr = x.createRadialGradient(6, 6, 0, 6, 6, 6);
    gr.addColorStop(0, "rgb(250 234 222 / .3)"); gr.addColorStop(0.4, "rgb(250 234 222 / .12)"); gr.addColorStop(1, "rgb(250 234 222 / 0)");
    x.fillStyle = gr; x.fillRect(0, 0, 12, 12);
    return c;
  })();
  function measure() {
    W = w.innerWidth; H = w.innerHeight;
    phone = w.matchMedia("(max-width: 767px), (max-aspect-ratio: 4/5)").matches;
    const side = w.matchMedia("(max-height: 500px) and (orientation: landscape)").matches;
    DROP = (phone ? 0.1 : 0.26) * H;      // how much lower the hero sits under the letter (the stand's crown shows through)
    barH = barHaut.offsetHeight;
    const picture = H - 2 * barH;
    geo.up = motA.offsetTop + motA.offsetHeight + 12;
    geo.down = H - motB.offsetTop + 12;
    let mh;
    if (side) {
      mh = Math.max(96, Math.min(H * 0.6, (W * 0.4) / RATIO));
      mcy = H * 0.5;
    } else if (phone) {
      const a = motA.getBoundingClientRect(), b = motB.getBoundingClientRect();
      const top = a.bottom + 4, bottom = b.top + 4;
      mh = Math.max(96, Math.min(bottom - top - 28, (W * 0.82) / RATIO));
      mcy = (top + bottom) / 2;
    } else {
      mh = Math.max(120, Math.min(picture * 0.58, (W * 0.36) / RATIO));
      mcy = barH + picture * 0.47;
    }
    s0 = mh / BOX.h;
    mcx = W / 2;
    wx = mcx + (WIDE.x - CX) * s0;
    wy = mcy + (WIDE.y - CY) * s0;
    const far = Math.max(Math.hypot(wx, wy), Math.hypot(W - wx, wy), Math.hypot(wx, H - wy), Math.hypot(W - wx, H - wy));
    Z = (far + 6) / (WIDE.r * s0 * 0.96);
    for (const svg of [fieldSvg, inkSvg]) svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    leakGrad.setAttribute("cx", mcx.toFixed(1)); leakGrad.setAttribute("cy", mcy.toFixed(1));
    leakGrad.setAttribute("r", Math.max(BOX.w * s0 * 1.1, Math.min(W, H) * 0.5).toFixed(1));
    // the points' canvas: a box around the M (the cloud it gathers from), device pixels capped at 2 × and at
    // 1.6 Mpx on phones (3.2 Mpx on desktops)
    pw = Math.ceil(Math.min(W, BOX.w * s0 * 2.2)); ph = Math.ceil(Math.min(H - 2 * barH, mh * (phone ? 2.1 : 1.9)));
    pdpr = Math.min(w.devicePixelRatio || 1, 2, Math.sqrt((phone ? 1.6e6 : 3.2e6) / (pw * ph)));
    canvas.width = Math.round(pw * pdpr); canvas.height = Math.round(ph * pdpr);
    canvas.style.width = pw + "px"; canvas.style.height = ph + "px";
    canvas.style.transform = `translate3d(${(mcx - pw / 2).toFixed(1)}px, ${(mcy - ph / 2).toFixed(1)}px, 0)`;
    ctx = canvas.getContext("2d");
    // the ink's canvas: the same box (the M sits in its middle), the same device pixels
    encre.width = canvas.width; encre.height = canvas.height;
    encre.style.width = canvas.style.width; encre.style.height = canvas.style.height; encre.style.transform = canvas.style.transform;
    ictx = encre.getContext("2d");
    laque = ictx.createLinearGradient(BOX.x, BOX.y, BOX.x + BOX.w, BOX.y + BOX.h);
    for (const stop of d.querySelectorAll("#trait-laque stop")) laque.addColorStop(Number(stop.getAttribute("offset")), getComputedStyle(stop).stopColor);
    inkDrawn = -1;
    glow.width = Math.ceil(pw * GK); glow.height = Math.ceil(ph * GK);
    survey();
    paintDust();
  }

  // ── The dust: two still planes of fine points over the whole picture, drawn once, moved by transform only
  // (depth by planes). They are there from the first frame: the screen is never bare.
  function paintDust() {
    const draw = (cv, n, rMin, rMax, aMin, aMax, seed, gather) => {
      const cw = W + 96, ch = H + 96;
      cv.width = cw; cv.height = ch; // device pixel ratio 1: these planes are out of focus by design
      const c = cv.getContext("2d"), rnd = seeded(seed);
      for (let i = 0; i < n; i++) {
        // some gather toward the middle of the frame, where the subject stands; the rest is the air
        const mid = rnd() < gather, g1 = rnd() + rnd() + rnd() - 1.5, g2 = rnd() + rnd() + rnd() - 1.5;
        const x = mid ? 48 + mcx + g1 * W * 0.42 : rnd() * cw, y = mid ? 48 + mcy + g2 * (H - 2 * barH) * 0.46 : rnd() * ch;
        const r = mix(rMin, rMax, rnd()), a = mix(aMin, aMax, rnd());
        // thinner where the M stands: the subject has its own points
        const dx = (x - 48 - mcx) / (BOX.w * s0 * 0.8), dy = (y - 48 - mcy) / (BOX.h * s0 * 0.8);
        if (dx * dx + dy * dy < 1 && rnd() < 0.7) continue;
        c.fillStyle = `rgb(237 230 216 / ${a.toFixed(3)})`;
        c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill();
      }
    };
    draw(dustFar, Math.round(W * H / (phone ? 1100 : 1500)), 0.45, 0.95, 0.06, 0.3, 7919, 0.55);
    draw(dustNear, Math.round(W * H / (phone ? 16000 : 22000)), 1.3, 2.3, 0.04, 0.12, 104729, 0);
  }

  // ── « Écouter »: the letter as its survey. A jittered grid inside the outline; each point knows where it settles
  // (in the M's units), where it comes from (a cloud around the letter), the pen's progress at its nearest point of
  // the line and how far it is from it.
  let P = null, LINE = null;
  function survey() {
    const N = phone ? 560 : 980;
    const rw = 300, k = rw / BOX.w, rh = Math.ceil(BOX.h * k);
    const cv = d.createElement("canvas"); cv.width = rw; cv.height = rh;
    const c = cv.getContext("2d", { willReadFrequently: true });
    c.setTransform(k, 0, 0, k, -BOX.x * k, -BOX.y * k);
    c.fill(new Path2D(M_PATH));
    const data = c.getImageData(0, 0, rw, rh).data;
    const inside = (x, y) => x >= 0 && y >= 0 && x < rw && y < rh && data[((y | 0) * rw + (x | 0)) * 4 + 3] > 127;
    let area = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 127) area++;
    const pitch = Math.sqrt(area / N);
    // the pen's line, sampled once (the nib rides it too)
    const SN = G.line.length / 2, lx = new Float32Array(SN), ly = new Float32Array(SN);
    for (let i = 0; i < SN; i++) { lx[i] = G.line[2 * i]; ly[i] = G.line[2 * i + 1]; }
    LINE = { SN, lx, ly };
    if (!OUTLINE) OUTLINE = new Path2D(M_PATH);
    const rnd = seeded(20261201);
    const tx = [], ty = [], ox = [], oy = [], ps = [], pd = [], nx = [], ny = [], delay = [], size = [], alpha = [], warm = [], phase = [];
    for (let gy = pitch / 2; gy < rh; gy += pitch) for (let gx = pitch / 2; gx < rw; gx += pitch) {
      const x = gx + (rnd() - 0.5) * pitch * 0.92, y = gy + (rnd() - 0.5) * pitch * 0.92;
      const r1 = rnd(), r2 = rnd(), r3 = rnd(), r4 = rnd(), r5 = rnd(), r6 = rnd();
      if (!inside(x, y)) continue;
      const edge = !(inside(x - 2.2, y) && inside(x + 2.2, y) && inside(x, y - 2.2) && inside(x, y + 2.2));
      const ux = x / k + BOX.x, uy = y / k + BOX.y;
      let best = 1e12, bi = 0;
      for (let i = 0; i < SN; i += 2) { const dx = lx[i] - ux, dy = ly[i] - uy, q = dx * dx + dy * dy; if (q < best) { best = q; bi = i; } }
      tx.push(ux); ty.push(uy); nx.push(lx[bi]); ny.push(ly[bi]);
      ps.push(bi / (SN - 1)); pd.push(Math.min(1, Math.sqrt(best) / (G.trait / 2)));
      // where it comes from: a wide cloud around its place, a little more from the left (the side the light is on)
      const ang = r1 * 6.2832, rad = BOX.w * (0.1 + 0.52 * Math.pow(r2, 0.75));
      ox.push(Math.cos(ang) * rad - BOX.w * 0.12 * r3); oy.push(Math.sin(ang) * rad * 0.72);
      // it settles in the order of the writing hand: left first, along the slant of the letter
      const order = clamp(((ux - BOX.x) / BOX.w) * 0.8 + ((BOX.y + BOX.h - uy) / BOX.h) * 0.2);
      delay.push(0.4 * (0.78 * order + 0.22 * r4));
      size.push((edge ? 1.05 : 0.78) * (0.85 + 0.4 * r5));
      alpha.push(edge ? 0.78 + 0.2 * r6 : 0.36 + 0.26 * r6);
      warm.push(r3 < 0.14 ? 1 : 0); phase.push(r4 * 6.2832);
    }
    const f = a => Float32Array.from(a);
    P = { n: tx.length, tx: f(tx), ty: f(ty), ox: f(ox), oy: f(oy), nx: f(nx), ny: f(ny), ps: f(ps), pd: f(pd), delay: f(delay), size: f(size), alpha: f(alpha), warm: Uint8Array.from(warm), phase: f(phase) };
    // buckets: ivory and red × 5 levels of alpha, one path each per frame; the eleventh is the fringe of the front
    P.bx = []; P.bn = new Int32Array(11);
    for (let i = 0; i < 11; i++) P.bx.push(new Float32Array(P.n * 3));
  }
  const LEVELS = [0.2, 0.38, 0.56, 0.78, 1];
  const IVORY = "237 230 216", HOT = "248 243 236", SIGNAL = "224 103 90", COOL = "166 167 173";
  let interlace = null;

  // the points of light: gathering (b1: the wall clock), condensing toward the pen's line and taking its red (penP),
  // drawn into the ink as it spreads past them and covered by it (inkNow: the ink's clock), gone with the window
  function paintPoints(wall, penP, full, inkNow, gone, waiting) {
    const g = ctx;
    g.setTransform(pdpr, 0, 0, pdpr, 0, 0);
    g.clearRect(0, 0, pw, ph);
    if (gone >= 1 || !P) return;
    const ccx = pw / 2, ccy = ph / 2, n = P.n;
    P.bn.fill(0);
    // the wave that lives in the points: a slanted front crossing the letter, left to right, again and again (faster
    // while a piece is awaited: the house is listening). A wavefront, never a bar: the front is crisp, the tail long.
    const WAVE0 = 0.55, PERIOD = waiting ? 1.15 : 1.4, WDUR = 1.0;
    const wq = ((wall - WAVE0) % PERIOD + PERIOD) % PERIOD / WDUR;
    const wavePos = wall < WAVE0 || wq > 1 || full ? -9 : -0.22 + 1.8 * wq;
    const writing = penP > 0 && penP < 1;
    gctx.setTransform(1, 0, 0, 1, 0, 0); gctx.globalCompositeOperation = "source-over"; gctx.globalAlpha = 1;
    gctx.clearRect(0, 0, glow.width, glow.height); gctx.globalCompositeOperation = "lighter";
    let lit = 0;
    for (let i = 0; i < n; i++) {
      const a = clamp((wall - P.delay[i]) / 0.56);
      const e = mmOut(a);
      const curl = Math.sin(e * 3.1416) * 0.32;
      let ux = P.tx[i] + (P.ox[i] - P.oy[i] * curl) * (1 - e);
      let uy = P.ty[i] + (P.oy[i] + P.ox[i] * curl) * (1 - e);
      // « Donner forme »: as the pen passes, the points near it condense toward the line and take the ink
      const c = penP <= 0 ? 0 : smooth((penP - P.ps[i] + 0.015) / 0.11);
      // the weight of the ink where this point is (0 → 1, the same law as the layers): it draws the point into the
      // swelling stroke, lights it as it goes under, then covers it
      const wt = c > 0 ? smooth((inkNow - writtenAt(P.ps[i])) / INK) : 0;
      const pull = c * (0.46 + 0.4 * wt);
      if (c > 0) { ux += (P.nx[i] - ux) * pull; uy += (P.ny[i] - uy) * pull; }
      const x = ccx + (ux - CX) * s0, y = ccy + (uy - CY) * s0;
      if (x < 2 || y < 2 || x > pw - 2 || y > ph - 2) continue;
      const nxn = (P.tx[i] - BOX.x) / BOX.w + ((P.ty[i] - CY) / BOX.h) * -0.22;
      const wu = nxn - wavePos, tail = wu > 0 ? 0 : bell(wu / 0.42);
      let hot = (wu > 0 ? bell(wu / 0.07) : tail * tail) * e * (1 - c * 0.6);
      if (writing) hot = Math.max(hot, bell((penP - P.ps[i]) / 0.06));
      if (a < 1) hot = Math.max(hot, bell((a - 0.86) / 0.12) * 0.7);   // the moment a point settles
      if (wt > 0) hot = Math.max(hot, bell((wt - 0.4) / 0.3) * 0.75);   // condensing into the ink: a last flare
      const edgeFade = smooth(Math.min(x, pw - x, y, ph - y) / 44);
      const cover = smooth((wt * 1.12 - P.pd[i] * (1 - pull) * 0.9) / 0.14);
      let al = Math.min(1, P.alpha[i] * (1.5 - 0.5 * e)) * (1 - 0.3 * c) * (0.9 + 0.1 * Math.sin(wall * 2.3 + P.phase[i]));
      al = Math.min(1, al * (1 + 0.6 * hot) + 0.28 * hot) * edgeFade * (1 - cover) * (1 - gone);
      if (al < 0.04) continue;
      const r = P.size[i] * (phone ? 0.92 : 1) * (1 + 0.3 * hot) * (1.22 - 0.22 * e);
      // the ink reaches the points nearest the line first; a few warm points flash red in the wave
      const red = (c > 0.55 && P.pd[i] < 0.62) || (P.warm[i] && hot > 0.25) ? 1 : 0;
      const lvl = al < 0.29 ? 0 : al < 0.47 ? 1 : al < 0.67 ? 2 : al < 0.89 ? 3 : 4;
      const b = red * 5 + lvl, bx = P.bx[b], j = P.bn[b]++ * 3;
      bx[j] = x; bx[j + 1] = y; bx[j + 2] = r;
      const vis = edgeFade * (1 - cover) * (1 - gone);
      if (hot > 0.42 && vis > 0.05) { gctx.globalAlpha = Math.min(1, (hot - 0.3) * 1.4 * vis); gctx.drawImage(glowDot, x * GK - 3.5, y * GK - 3.5, 7, 7); lit++; }
      if (hot > 0.5) { const fx = P.bx[10], q = P.bn[10]++ * 3; fx[q] = x; fx[q + 1] = y; fx[q + 2] = r; }
    }
    if (lit) {
      g.globalAlpha = GLOW; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
      g.drawImage(glow, 0, 0, glow.width / GK, glow.height / GK);
      g.globalAlpha = 1;
    }
    const disc = (b, style) => {
      const m = P.bn[b]; if (!m) return;
      const bx = P.bx[b];
      g.fillStyle = style; g.beginPath();
      for (let i = 0, j = 0; i < m; i++, j += 3) { g.moveTo(bx[j] + bx[j + 2], bx[j + 1]); g.arc(bx[j], bx[j + 1], bx[j + 2], 0, 6.2832); }
      g.fill();
    };
    // the holographic finish, on the points only: under the brightest points of the front, a hint of chromatic
    // offset (less than 1 px): the signal red to the left, a cool grey to the right
    if (P.bn[10]) {
      g.translate(-0.85, 0); disc(10, `rgb(${SIGNAL} / .5)`);
      g.translate(1.7, 0); disc(10, `rgb(${COOL} / .4)`);
      g.translate(-0.85, 0);
    }
    for (let l = 0; l < 5; l++) disc(l, `rgb(${l > 3 ? HOT : IVORY} / ${LEVELS[l]})`);
    for (let l = 0; l < 5; l++) disc(5 + l, `rgb(${SIGNAL} / ${Math.min(1, LEVELS[l] + 0.1)})`);
    // the nib: a wet point of light at the head of the line (it breathes while a piece is awaited)
    if (writing && LINE && gone <= 0) {
      const f = penP * (LINE.SN - 1), k = Math.min(LINE.SN - 2, f | 0), q = f - k;
      const x = ccx + (mix(LINE.lx[k], LINE.lx[k + 1], q) - CX) * s0, y = ccy + (mix(LINE.ly[k], LINE.ly[k + 1], q) - CY) * s0;
      const breath = waiting ? 1 + 0.22 * Math.sin(wall * 5.2) : 1, out = full ? 0 : 1;
      g.fillStyle = `rgb(${SIGNAL})`;
      g.globalAlpha = 0.16 * out; g.beginPath(); g.arc(x, y, (phone ? 8 : 10) * breath, 0, 6.2832); g.fill();
      g.fillStyle = `rgb(${HOT})`;
      g.globalAlpha = 0.95 * out; g.beginPath(); g.arc(x, y, (phone ? 1.8 : 2.2) * breath, 0, 6.2832); g.fill();
      g.globalAlpha = 1;
    }
    // the holographic finish, on the points only: a 2 px interlace at ≤ 4 % (cut out of the points' own light)
    if (!interlace) {
      const t2 = d.createElement("canvas"); t2.width = 2; t2.height = 4;
      const tc = t2.getContext("2d"); tc.fillStyle = "rgb(0 0 0 / .16)"; tc.fillRect(0, 2, 2, 2);
      interlace = g.createPattern(t2, "repeat");
    }
    g.globalCompositeOperation = "destination-out";
    g.fillStyle = interlace; g.fillRect(0, 0, pw, ph);
    g.globalCompositeOperation = "source-over";
  }

  // ── The weight of the ink: one stroke along the pen's line, its width at each sample the age of the ink there
  // (a hairline at the nib, the full weight INK s behind it). Drawn as runs of round-capped segments: a run keeps one
  // width while it varies by less than .35 device px, so the edge is a continuous ramp (no layers, no scallops) and the
  // full-weight part of the letter is a single stroke. Clipped by the outline, filled with the lacquer of the letter.
  // Returns the share of the letter's ink laid (0 → 1: the red light on the night follows it).
  const inkW = new Float32Array(1024);
  function paintInk(q, inkNow, thin) {
    const g = ictx;
    if (!g || !LINE) return 0;
    const key = q * 1e4 + inkNow;              // nothing moved: nothing to draw
    if (key === inkDrawn) return paintInk.area;
    inkDrawn = key;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, encre.width, encre.height);
    if (q <= 0) return (paintInk.area = 0);
    const { SN, lx, ly } = LINE, full = G.swell, head = q * (SN - 1), n = Math.min(SN - 1, Math.ceil(head));
    let sum = 0;
    for (let i = 0; i <= n; i++) {
      const sq = Math.min(i, head) / (SN - 1);
      const age = (inkNow - writtenAt(sq)) / INK;
      // never wider than 0.7 × the length written (at the very start a round cap would show as a drop)
      inkW[i] = Math.min(thin + (full - thin) * smooth(age), thin + q * LINE_LEN * 0.7);
      sum += inkW[i];
    }
    const k = pdpr * s0;
    g.setTransform(k, 0, 0, k, pdpr * (pw / 2 - CX * s0), pdpr * (ph / 2 - CY * s0));
    g.save();
    g.clip(OUTLINE);
    g.strokeStyle = laque; g.lineCap = "round"; g.lineJoin = "round";
    const tol = 0.35 / k;
    let runW = -1;
    const at = i => (i < head ? i : head);     // the last point is the nib itself
    const px = i => { const f = at(i), j = Math.min(SN - 2, f | 0), r = f - j; return mix(lx[j], lx[j + 1], r); };
    const py = i => { const f = at(i), j = Math.min(SN - 2, f | 0), r = f - j; return mix(ly[j], ly[j + 1], r); };
    for (let i = 0; i < n; i++) {
      const wSeg = (inkW[i] + inkW[i + 1]) / 2;
      if (runW < 0 || Math.abs(wSeg - runW) > tol) {
        if (runW >= 0) g.stroke();
        runW = wSeg; g.lineWidth = wSeg; g.beginPath(); g.moveTo(px(i), py(i));
      }
      g.lineTo(px(i + 1), py(i + 1));
    }
    if (runW >= 0) g.stroke();
    g.restore();
    return (paintInk.area = clamp(sum / ((SN - 1) * full)));
  }
  paintInk.area = 0;

  // ── State
  const listeners = new AbortController();
  const on = (target, type, fn, options) => target.addEventListener(type, fn, { ...options, signal: listeners.signal });
  const emit = (n, detail) => w.dispatchEvent(new CustomEvent(n, { detail }));
  const got = {};
  let now = 0, tw = 0, rate = 1, p = 0, pq = 0, vel = 0, acc = 0, loaded = 0, lastEvt = 0, ready = false, forced = false;
  let tS = null, tC = null, tX = null, T0 = null, T1 = null, Ts = null, Tc = null, Ta = null, Tk = null, skipAt = null;
  let noTitle = false, noSous = false, gOn = [0, 0, 0], skipped = false, focusMain = false;
  let raf = 0, last = 0, aperture = false, revealed = false, closed = false, announced = false;
  const startedAt = performance.now();
  // the pen's history (score time, share of the line): when each part of the letter was written, so the ink can
  // spread behind the nib by its age (it only ever grows: monotonic in time at every point of the line)
  const hT = [0], hQ = [0];
  function writtenAt(q) {        // when the pen passed q (Infinity: not yet)
    let lo = 0, hi = hQ.length - 1;
    if (q > hQ[hi]) return Infinity;
    if (q <= 0) return 0;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (hQ[m] < q) lo = m; else hi = m; }
    return mix(hT[lo], hT[hi], (q - hQ[lo]) / (hQ[hi] - hQ[lo] || 1));
  }
  let px = 0, py = 0, tpx = 0, tpy = 0;     // pointer drift (fine pointers only), eased
  const italicIn = { v: false };

  function arrive(key) {
    if (got[key] !== undefined || closed) return;
    got[key] = now; loaded += WEIGHT[key]; lastEvt = now;
  }

  function advance(dt) {
    now += dt; tw += dt * rate;
    // the type is staged by what has arrived (a face that lands when the letter is nearly written is not staged):
    // « Maison » as the pen sets off, « Mestier » at 30 % of the letter, the sentence at 50 %: the words are p too
    const serif = got.serif !== undefined, sans = got.sans !== undefined;
    if (T0 === null && !noTitle && serif) { if (skipped || p > 0.6) noTitle = true; else T0 = Math.max(tw, 0.1); }
    if (T1 === null && T0 !== null && !skipped && p >= 0.3 && tw >= T0 + 0.25) T1 = tw;
    if (Ts === null && !noSous && italicIn.v && (T1 !== null || noTitle)) { if (skipped || noTitle || p > 0.85) noSous = true; else if (p >= 0.5 && tw >= T1 + 0.2) Ts = tw; }
    if (Tc === null && sans) Tc = Math.max(tw, 0.05);
    if (Ta === null && sans) Ta = Math.max(tw, 0.08);
    if (Tk === null && (sans ? tw >= 0.6 : tw >= 1.4)) Tk = tw;   // the skip is never held back for long by a face
    forced = (frozen ? now : (performance.now() - startedAt) / 1000) >= CAP;   // the wall clock: slow frames never delay the cap
    ready = forced || KEYS.every(key => got[key] !== undefined);
    // the target: what has loaded, plus a share of what is next that grows while it is awaited (never all of it)
    let target = 1;
    if (!ready) target = Math.min(0.97, loaded + (1 - loaded) * 0.45 * (1 - Math.exp(-(now - lastEvt) / 1.8)));
    if (tw < PEN_START) target = 0;
    // the hand: it accelerates, cruises at its own speed and brakes with a constant deceleration toward what it may
    // write (a little ahead of time: its own lag), so it arrives instead of crawling; once everything is in it lands
    // on the tail at a third of its speed, and the ink's catch-up carries the gesture on. Its acceleration is itself
    // eased (two first-order stages): no step in the speed, nor in its change, between pieces or segments.
    const left = Math.max(0, target - p);
    let want = Math.min(PEN_SPEED * (forced ? 2.5 : 1), Math.sqrt(2 * (ready ? 4.5 : 2.5) * Math.max(0, left - vel * 0.06)));
    if (ready && left > 0) want = Math.max(want, 0.3);
    want *= rate;
    const kd = dt * rate;
    acc += ((want - vel) / 0.1 - acc) * (1 - Math.exp(-kd / 0.045));
    vel = Math.max(0, vel + acc * dt);
    p = Math.min(target, p + vel * dt);
    // what the pen shows (pq) is p; after a skip it finishes the letter at once. The hairline and the counter keep
    // the real p throughout.
    pq = skipped ? Math.min(1, Math.max(p, pq + 12 * dt)) : p;
    const read = forced || T0 === null || tw >= Math.max(T0 + MIN_SHOW, (T1 === null ? 0 : T1) + 0.6, (Ts === null ? 0 : Ts) + 0.4);
    if (tS === null && pq >= 0.9995 && (skipped || (ready && read))) { pq = 1; tS = tw; }
    if (pq > hQ[hQ.length - 1]) { hT.push(tw); hQ.push(pq); }
    const go = ready || (skipped && now - skipAt >= SKIP_HOLD);
    if (tC === null && tS !== null && go && (p >= 0.9995 || skipped)) {
      tC = Math.max(tS, tw - SWELL[1]); if (tX === null) tX = tw;
    }
    if (tC !== null) p = Math.min(1, p + Math.max(vel, 1.5) * dt * rate);
    // the top bar lights the gesture on screen: the points (« Écouter »), the pen (« Donner forme »), the matter
    const gi = tS !== null ? 2 : pq >= 0.12 ? 1 : 0;
    const k = 1 - Math.exp(-(dt * rate) / 0.11);
    for (let i = 0; i < 3; i++) gOn[i] += ((i === gi ? 1 : 0) - gOn[i]) * k;
    // the pointer drift eases toward its target (≈ .06 per frame at 60 fps)
    const kp = 1 - Math.exp(-dt / 0.27);
    px += (tpx - px) * kp; py += (tpy - py) * kp;
  }

  function paint() {
    const us = tS === null ? -1 : tw - tS;         // since the letter was complete: it swells
    const u = tC === null ? -1 : tw - tC;          // the door's clock
    const x = tX === null ? -1 : tw - tX;          // since the type was asked to leave
    const solid = us >= SWELL[1] && u >= SWELL[1];
    const open = mmInOut(span(u, OPEN[0], OPEN[1]));
    const S = Math.exp(Math.log(Z) * open);        // exponential: a constant feeling of approach
    const s = s0 * S;
    const tr = `translate(${(wx - WIDE.x * s).toFixed(2)} ${(wy - WIDE.y * s).toFixed(2)}) scale(${s.toFixed(5)})`;
    put(ink, "@transform", tr); put(hole, "@transform", tr);

    // the pen: pq of the line, a 2 px hairline on screen at its head. Behind it the ink spreads with its age (smooth
    // over INK s: like a brush's pressure, ink soaking the paper): one stroke along the line whose width at each point
    // follows how long ago the nib passed there (paintInk). Once the letter is complete its ink ages ahead of the
    // clock (inkNow), eased in (the newest, thinnest ink is caught up gently, the rest faster), by INK − SWELL: the
    // newest ink is full weight exactly when the window cuts, never earlier, never a jump. The weight runs along the
    // writing direction to the tail: one continuous gesture into the window.
    const swell = span(us, SWELL[0], SWELL[1]) ** 2;
    const inkNow = tw + (INK - SWELL[1]) * swell;
    const thin = (phone ? 1.75 : 2) / s0;
    put(pen, "strokeDashoffset", (1 - pq).toFixed(4));
    put(pen, "strokeWidth", thin.toFixed(2));
    put(pen, "opacity", solid || pq <= 0 ? "0" : "1");
    const area = solid ? 1 : paintInk(pq, inkNow, thin);
    put(encre, "visibility", solid ? "hidden" : "visible");
    // the solid letter, then the window: the red clears onto the studio, a fine lit line stays on the edge
    const clear = smooth(span(u, CLEAR[0], CLEAR[1]));
    put(fill, "opacity", solid ? (1 - clear).toFixed(3) : "0");
    // the mask is on the night from the first frame (switching it on mid-film costs a frame of half-rendered mask):
    // only its hole turns from white (nothing cut) to black (the window)
    put(hole, "@fill", solid ? "#000" : "#fff");
    // the last blades of night melt as they leave (the door is wide open by then: the room is the screen)
    put(ground, "opacity", (1 - smooth(span(open, 0.5, 0.92))).toFixed(3));
    put(dialog, "@data-window", solid ? "" : null);
    put(rim, "opacity", solid ? (clamp(1 - (S - 1.5) / 2.5) * smooth(span(u, CLEAR[0], CLEAR[0] + 0.2))).toFixed(3) : "0");   // it lights as the red clears
    // the red light of the lacquer on the night: it rises as the letter fills, leaves as the door opens
    put(leak, "opacity", (smooth(area) * (1 - span(u, OPEN[0], OPEN[0] + 0.5))).toFixed(3));

    // the points and the dust (two planes in opposite drifts: depth without a camera move)
    const gone = span(us, 0.2, 0.42);
    const waiting = !ready && tS === null && now - lastEvt > 0.9 && p > 0.01;
    if (gone < 1) paintPoints(now, pq, us >= 0, inkNow, gone, waiting);
    else if (canvas.style.visibility !== "hidden") { put(canvas, "visibility", "hidden"); }
    const dustOut = 1 - smooth(span(u, CLEAR[0], OPEN[0] + 0.3));
    const dustIn = 0.72 + 0.28 * smooth(now / 0.5);
    put(dustFar, "opacity", (dustIn * dustOut).toFixed(3));
    put(dustNear, "opacity", (dustIn * dustOut * (1 - smooth(area))).toFixed(3));
    put(dustFar, "transform", `translate3d(${(now * 2.4 - 8 - px * 3).toFixed(2)}px, ${(now * -1.1 - py * 2).toFixed(2)}px, 0)`);
    put(dustNear, "transform", `translate3d(${(now * -7 + 14 + px * 6).toFixed(2)}px, ${(now * 3 - 6 + py * 4).toFixed(2)}px, 0)`);

    // the title card: each word rises through the mask of its line (1 s, mm-out). It holds while the letter fills
    // and clears (« Maison », the window, « Mestier »: the poster frame), then parts with the bars as the door opens.
    // Translations only: text never scales.
    const part = mmInOut(span(u, OPEN[0], OPEN[0] + 0.48));
    const word = (el, line, at, travel, drift) => {
      const gone2 = at === null || part >= 0.999;
      put(el, "visibility", gone2 ? "hidden" : "visible");
      if (gone2) return;
      put(line, "transform", `translate3d(0, ${(112 * (1 - mmOut(span(tw, at, at + 1.0)))).toFixed(2)}%, 0)`);
      put(el, "transform", `translate3d(${(-px * drift).toFixed(2)}px, ${(travel * part - py * drift).toFixed(1)}px, 0)`);
    };
    word(motA, lineA, T0, -geo.up, 1.2);
    word(motB, lineB, T1, geo.down, 1.2);
    word(sous, sousLine, Ts, geo.down * 0.86, 0.8);
    if (!announced && T0 !== null) { announced = true; status.textContent = "Maison Mestier"; }

    // the bars and their credit line
    const bars = mmInOut(span(u, BARS[0], BARS[1]));
    put(barHaut, "transform", `translate3d(0, ${(-100.5 * bars).toFixed(2)}%, 0)`);
    put(barBas, "transform", `translate3d(0, ${(100.5 * bars).toFixed(2)}%, 0)`);
    const lit = Tc === null ? 0 : mmUi(span(tw, Tc, Tc + 0.45));
    put(acte, "opacity", (Ta === null ? 0 : mmUi(span(tw, Ta, Ta + 0.45))).toFixed(3));
    put(count, "opacity", lit.toFixed(3));
    put(hair, "transform", `scaleX(${p.toFixed(4)})`);
    const n = tC !== null && p >= 0.999 ? 100 : Math.min(99, Math.floor(p * 100));
    put(zero, "text", n >= 100 ? "" : n >= 10 ? "0" : "00");
    put(num, "text", String(n));
    gestes.forEach((el, i) => put(el, "opacity", (lit * (0.46 + 0.46 * gOn[i])).toFixed(3)));
    // « Passer l’introduction » (its opacity and visibility through the dialog: React hydrates the button)
    const sk = (Tk === null ? 0 : mmUi(span(tw, Tk, Tk + 0.3))) * (1 - mmUi(span(u, 0.15, 0.4))) * (skipped ? 1 - span(x, 0, 0.2) : 1);
    put(dialog, "--trait-skip", sk.toFixed(3));
    put(dialog, "@data-skip", sk > 0.01 ? "" : null);

    // the hero under the window counter-zooms 1.12 → 1 and rises into place while the door opens (the rise leads:
    // the room is in place before the hole reaches the top edge)
    const z = zoom();
    if (z) {
      const settle = mmOut(span(u, OPEN[0], OPEN[1])), rise = mmInOut(span(u, OPEN[0], OPEN[0] + 0.72));
      put(z, "transform", `translate3d(0, ${(DROP * (1 - rise)).toFixed(2)}px, 0) scale(${(1.12 - 0.12 * settle).toFixed(5)})`);
    }
    // hand-over (the same contract as before: html[data-intro], mm:intro-aperture, html[data-intro-reveal])
    if (!aperture && u >= OPEN[0]) {
      aperture = true;
      html.setAttribute("data-intro", "aperture");
      if (!frozen) emit("mm:intro-aperture", { duration: (OPEN[1] - OPEN[0]) / rate });
    }
    if (!revealed && u >= REVEAL) {
      revealed = true;
      html.style.setProperty("--intro-rate", String(rate));
      html.setAttribute("data-intro-reveal", "");
    }
  }

  function finish() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    listeners.abort();
    const z = zoom();
    if (z) z.style.transform = "";
    if (!revealed) { html.style.setProperty("--intro-rate", String(rate)); html.setAttribute("data-intro-reveal", ""); }
    html.setAttribute("data-intro", "done");
    try { dialog.close(); } catch { /* already closed */ }
    dialog.setAttribute("data-done", "");
    // free the canvases' memory (the dialog stays in the document, closed)
    for (const cv of [canvas, encre, dustFar, dustNear, glow]) { cv.width = 0; cv.height = 0; }
    if (replay) {
      // the router may restore the address it hydrated with: clean it again once the page has loaded
      const clean = () => {
        try {
          const url = new URL(location.href);
          if (url.searchParams.get("intro") !== "revoir") return;
          url.searchParams.delete("intro");
          history.replaceState(history.state, "", url.pathname + url.search + url.hash);
        } catch { /* keep the address */ }
      };
      clean();
      const later = () => setTimeout(clean, 1200);
      if (d.readyState === "complete") later(); else w.addEventListener("load", later, { once: true });
    }
    if (focusMain) {
      const main = d.getElementById("contenu");
      if (main) main.focus({ preventScroll: true });
    }
    if (!skipped) { try { w.localStorage.setItem(RETURN, new Date().toISOString()); } catch { /* ignore */ } }
    w.__traitLog = { complete: tC === null ? null : +(now - (tw - tC) / rate).toFixed(3), done: +now.toFixed(3), skipped, skipAt, forced };
    emit("mm:intro-done", { skipped });
  }

  function frame(ts) {
    const dt = Math.min(0.1, Math.max(0, (ts - last) / 1000));
    last = ts;
    advance(dt);
    paint();
    if (tC !== null && tw - tC >= END) { finish(); return; }
    raf = requestAnimationFrame(frame);
  }

  function skip(focus) {
    if (closed || frozen) return;
    if (focus) focusMain = true;
    if (skipped) return;
    skipped = true; rate = SKIP_RATE; skipAt = now;
    if (tX === null) tX = tw;                      // the skip control leaves at once; the rest plays × 5
    html.style.setProperty("--intro-rate", String(SKIP_RATE));
  }

  // ── The real loads: the two preloaded faces (the italic of the sentence is staged by its arrival, it never
  // blocks) and the first plates of the hero, decoded, in the orientation the <picture> chose.
  function load() {
    const cs = getComputedStyle(html);
    const serif = cs.getPropertyValue("--serif").trim() || "\"MM Serif\"", sans = cs.getPropertyValue("--sans").trim() || "\"MM Sans\"";
    const face = (key, font) => {
      if (!d.fonts || !d.fonts.load) { arrive(key); return; }
      d.fonts.load(font, "Maison Mestier").catch(() => null).then(() => arrive(key));
    };
    face("serif", `300 64px ${serif}`);
    face("sans", `500 13px ${sans}`);
    if (d.fonts && d.fonts.load) d.fonts.load(`italic 300 40px ${serif}`, "Tout commence par un trait.").catch(() => null).then(() => { italicIn.v = true; });
    else italicIn.v = true;
    // the plates: as soon as the hero is parsed (just after this script)
    let asked = false;
    const look = final => {
      if (asked) return;
      const imgs = Array.from(d.querySelectorAll("#seuil img[data-plate-first]"));
      if (imgs.length < 2 && !final) return;
      asked = true;
      const keys = [];
      for (const img of imgs) {
        const pic = img.closest("[data-plate]"), name = pic ? pic.getAttribute("data-plate") : "";
        const key = name === "rouge-fond" ? "fond" : name === "rouge-sujet" ? "sujet" : null;
        if (!key || keys.includes(key)) continue;
        keys.push(key);
        (img.decode ? img.decode() : Promise.resolve()).catch(() => null).then(() => arrive(key));
      }
      for (const key of ["fond", "sujet"]) if (!keys.includes(key)) arrive(key);
      // the survey's core data: warmed once the plates are in, at low priority, never waited for (the world reads it
      // right after the intro; the plate film never needs it)
      Promise.all(imgs.map(img => (img.decode ? img.decode().catch(() => null) : null))).then(() => {
        if (query.get("monde") === "0" || typeof w.WebGL2RenderingContext === "undefined") return;
        const nv = navigator;
        if ((nv.deviceMemory || 8) <= 2 || (nv.connection && nv.connection.saveData)) return;
        try { fetch(G.core, { priority: "low" }).then(r => r.arrayBuffer()).catch(() => null); } catch { /* ignore */ }
      });
    };
    const poll = () => { if (asked || closed) return; look(d.readyState !== "loading"); if (!asked) requestAnimationFrame(poll); };
    d.addEventListener("DOMContentLoaded", () => look(true), { once: true });
    poll();
  }

  // ── Start
  html.setAttribute("data-intro", "playing");
  try { dialog.show(); } catch { html.removeAttribute("data-intro"); return; }
  measure();
  if (w.scrollY) w.scrollTo(0, 0);

  if (frozen) {
    // a cached visit, replayed to t in fixed steps (deterministic captures)
    for (const key of KEYS) arrive(key);
    italicIn.v = true;
    const at = t => {
      const step = 1 / 120;
      while (now < t - 1e-9) advance(step);
      paint();
    };
    at(Math.max(0, FREEZE));
    if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", paint, { once: true });
    w.__trait = { at };
    return;
  }

  load();
  paint();

  // Any input plays the rest at × 5; « Passer l’introduction » does the same and moves focus to the content.
  // Scrolling is held while it plays (the hero must stay at p = 0 under the window).
  const block = event => { if (event.cancelable) event.preventDefault(); skip(false); };
  on(w, "wheel", block, { passive: false });
  on(w, "touchmove", block, { passive: false });
  on(w, "touchstart", () => skip(false), { passive: true });
  on(w, "pointerdown", event => { if (!skipBtn.contains(event.target)) skip(false); }, { passive: true });
  on(w, "keydown", event => {
    if ([" ", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) event.preventDefault();
    skip(event.key === "Enter" || event.key === " " ? d.activeElement === skipBtn : false);
  });
  on(w, "scroll", () => { if (!closed && w.scrollY) w.scrollTo(0, 0); }, { passive: true });
  on(skipBtn, "click", () => skip(true));
  on(w, "resize", () => { measure(); paint(); }, { passive: true });
  // depth by planes: a fine pointer drifts the dust and the words by a few px (translations only; none on touch)
  if (w.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    on(w, "pointermove", event => { tpx = (event.clientX / W - 0.5) * 2; tpy = (event.clientY / H - 0.5) * 2; }, { passive: true });
  }

  last = performance.now();
  raf = requestAnimationFrame(ts => { last = ts; frame(ts); });
})();
