// Maison Mestier · « Le trait », the director of the introduction (owner: seuil · direction §4.1, §5.5).
// Inline and synchronous, before the first paint of the home. It decides whether the intro plays, opens the
// dialog, owns the clock (its own rAF: GSAP arrives with hydration, too late for a first frame), and hands over:
//   html[data-intro] = playing → aperture (the door opens) → done, html[data-intro-reveal] (masthead and hero
//   copy rise, see sequence.css), events mm:intro-aperture { duration } and mm:intro-done { skipped }.
// The hero under it is the live page at p = 0: the script only writes the transform of #seuil-zoom (1.12 → 1).
// QA: ?intro=revoir replays; &trait=1.45 freezes the frame at t = 1.45 s.
(() => {
  const d = document, w = window, html = d.documentElement;
  const dialog = d.getElementById("trait-intro");
  if (!dialog || typeof dialog.showModal !== "function" || html.hasAttribute("data-intro")) return;
  const query = new URLSearchParams(location.search);
  const replay = query.get("intro") === "revoir";
  const FREEZE = query.has("trait") ? Number(query.get("trait")) : NaN;
  const frozen = Number.isFinite(FREEZE);
  const nav = performance.getEntriesByType ? performance.getEntriesByType("navigation")[0] : null;
  if (w.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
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
  const BOX = G.box, WIDE = G.wide;
  const CX = BOX.x + BOX.w / 2, CY = BOX.y + BOX.h / 2;

  // ── The score (seconds), direction §5.5.
  const PEN = [0.10, 0.95];      // the pen writes the M
  const SKIP_IN = 0.60;          // « Passer » fades in
  const SWELL = [0.95, 1.30];    // the line swells into the letter
  const HOLD = 1.30;             // solid red M: waits here while the first plates decode (max 3.5 s wall clock)
  const CLEAR = [1.30, 1.44];    // the red clears: the window onto the red studio (short: red into red, never pink)
  const OPEN = [1.55, 2.55];     // the door opens toward you
  const REVEAL = 2.25;           // masthead, line, actions, cue
  const END = 2.55;              // interactive
  const SAFETY = 3500;

  // ── Eases: the lib/motion curves, solved as cubic-béziers.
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
  const pen2 = x => (x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2); // power2.inOut: a pen accelerates and settles
  const clamp = x => (x < 0 ? 0 : x > 1 ? 1 : x);
  const span = (t, r) => clamp((t - r[0]) / (r[1] - r[0]));

  // ── Elements (the hero is parsed after this script: looked up lazily).
  const $ = s => dialog.querySelector(s);
  const svg = $(".trait-scene"), field = $(".trait-field"), hole = $(".trait-hole"), ink = $(".trait-ink");
  const pen = $(".trait-pen"), fill = $(".trait-fill"), rim = $(".trait-rim");
  const skipBtn = $(".trait-skip"), title = $("#trait-intro-titre");
  let zoomEl = null;
  const zoom = () => zoomEl || (zoomEl = d.getElementById("seuil-zoom"));

  // ── Geometry: the M centred, 30 % of the height (64 % of the width on phones), grown about its widest
  // stroke (M_WIDE) until every corner of the screen is inside the ink, never inside a counter.
  let W = 0, H = 0, s0 = 1, wx = 0, wy = 0, Z = 40, DROP = 0;
  function measure() {
    W = w.innerWidth; H = w.innerHeight;
    // the hero sits lower under the letter (26 % of the height, sequence.css writes the same before this runs):
    // through the M you see the oxblood room and the lacquer crown, and the room rises into place as the door opens
    DROP = 0.26 * H;
    const phone = W < 768;
    const mw = Math.min(H * 0.30 * (BOX.w / BOX.h), W * 0.64);
    s0 = mw / BOX.w;
    const cx = W / 2, cy = H * (phone ? 0.46 : 0.48);
    wx = cx + (WIDE.x - CX) * s0;
    wy = cy + (WIDE.y - CY) * s0;
    const far = Math.max(Math.hypot(wx, wy), Math.hypot(W - wx, wy), Math.hypot(wx, H - wy), Math.hypot(W - wx, H - wy));
    Z = (far + 6) / (WIDE.r * s0 * 0.96);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  }

  // ── State
  const listeners = new AbortController();
  const on = (target, type, fn, options) => target.addEventListener(type, fn, { ...options, signal: listeners.signal });
  let t = 0, last = 0, raf = 0, rate = 1, skipped = false, focusMain = false;
  let ready = false, aperture = false, revealed = false, closed = false;
  const startedAt = performance.now();
  const emit = (n, detail) => w.dispatchEvent(new CustomEvent(n, { detail }));

  function paint() {
    const p = pen2(span(t, PEN));
    const swell = mmInOut(span(t, SWELL));
    const solid = t >= HOLD;
    const open = mmInOut(span(t, OPEN));
    const S = Math.exp(Math.log(Z) * open);          // exponential: a constant feeling of approach
    const s = s0 * S;
    const tr = `translate(${(wx - WIDE.x * s).toFixed(2)} ${(wy - WIDE.y * s).toFixed(2)}) scale(${s.toFixed(5)})`;
    ink.setAttribute("transform", tr);
    hole.setAttribute("transform", tr);
    // the pen: 2 px on screen while it writes, then it swells to cover the letter
    pen.style.strokeDashoffset = String(1 - p);
    pen.style.strokeWidth = String((2 / s0) + (G.swell - 2 / s0) * swell);
    pen.style.opacity = solid ? "0" : p > 0 ? "1" : "0";
    // the solid letter, then the window: the red clears onto the studio, a fine ink line stays on the edge
    fill.style.opacity = solid ? String(1 - mmUi(span(t, CLEAR))) : "0";
    if (solid) field.setAttribute("mask", "url(#trait-window)"); else field.removeAttribute("mask");
    rim.style.opacity = solid ? String(clamp(1 - (S - 1.5) / 2.5)) : "0";
    // the hero under the window counter-zooms 1.12 → 1 and rises into place while the door opens
    // (the rise is slow at first: the letter keeps framing the red room while it grows, then the room settles)
    const z = zoom(), settle = mmOut(span(t, OPEN)), rise = mmInOut(span(t, OPEN));
    if (z) z.style.transform = `translate3d(0, ${(DROP * (1 - rise)).toFixed(2)}px, 0) scale(${(1.12 - 0.12 * settle).toFixed(5)})`;
    // the ink dries: the fresh line is a touch brighter (maison-lit) and settles to the Maison red as it swells
    const dry = mmUi(span(t, [0.55, 1.25]));
    pen.style.stroke = `color-mix(in oklab, var(--maison) ${(dry * 100).toFixed(1)}%, var(--maison-lit))`;
    // the chrome of the intro
    // (written on the dialog: React hydrates the name and the button, never their inline styles)
    const fade = 1 - mmUi(span(t, [OPEN[0], OPEN[0] + 0.3]));
    dialog.style.setProperty("--trait-skip", (mmUi(span(t, [SKIP_IN, SKIP_IN + 0.3])) * fade).toFixed(3));
    dialog.style.setProperty("--trait-name", fade.toFixed(3));
    if (t < SKIP_IN || fade <= 0) dialog.removeAttribute("data-skip"); else dialog.setAttribute("data-skip", "");
    if (!aperture && t >= OPEN[0]) {
      aperture = true;
      html.setAttribute("data-intro", "aperture");
      emit("mm:intro-aperture", { duration: (OPEN[1] - OPEN[0]) / rate });
    }
    if (!revealed && t >= REVEAL) {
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
    if (replay) {
      try {
        const url = new URL(location.href);
        url.searchParams.delete("intro");
        history.replaceState(history.state, "", url.pathname + url.search + url.hash);
      } catch { /* keep the address */ }
    }
    if (focusMain) {
      const main = d.getElementById("contenu");
      if (main) main.focus({ preventScroll: true });
    }
    if (!skipped) { try { w.localStorage.setItem(RETURN, new Date().toISOString()); } catch { /* ignore */ } }
    emit("mm:intro-done", { skipped });
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const waiting = !ready && now - startedAt <= SAFETY;
    t += dt * rate;
    if (waiting && t > HOLD) t = HOLD;
    paint();
    if (t >= END) { finish(); return; }
    raf = requestAnimationFrame(frame);
  }

  function skip(focus) {
    if (closed || frozen) return;
    if (focus) focusMain = true;
    if (skipped) return;
    skipped = true;
    rate = 3.2;
    html.style.setProperty("--intro-rate", "3.2");
  }

  // ── Readiness: the two preloaded fonts and the first plates of the hero (rouge fond and sujet).
  function whenReady() {
    const fonts = d.fonts && d.fonts.ready ? d.fonts.ready.catch(() => null) : Promise.resolve();
    const plates = new Promise(resolve => {
      const look = () => {
        const imgs = Array.from(d.querySelectorAll("#seuil img[data-plate-first]"));
        if (!imgs.length) { resolve(); return; }
        Promise.all(imgs.map(img => (img.decode ? img.decode().catch(() => null) : null))).then(() => resolve());
      };
      if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", look, { once: true });
      else look();
    });
    Promise.all([fonts, plates]).then(() => { ready = true; });
  }

  // ── Start
  html.setAttribute("data-intro", "playing");
  measure();
  try { dialog.showModal(); } catch { return; }
  if (title) title.focus({ preventScroll: true });
  if (w.scrollY) w.scrollTo(0, 0);
  whenReady();

  if (frozen) {
    ready = true;
    t = Math.max(0, FREEZE);
    paint();
    // the hero is parsed after this script: paint again once it exists (the QA frame shows its real transform)
    if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", paint, { once: true });
    on(w, "resize", () => { measure(); paint(); });
    w.__trait = { at(x) { t = x; paint(); } };
    return;
  }

  // Any input plays the rest at ×3.2; « Passer » does the same and moves focus to the content.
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
  on(dialog, "cancel", event => { event.preventDefault(); skip(true); });
  on(skipBtn, "click", () => skip(true));
  on(w, "resize", () => { measure(); paint(); }, { passive: true });

  last = performance.now();
  paint();
  raf = requestAnimationFrame(frame);
})();
