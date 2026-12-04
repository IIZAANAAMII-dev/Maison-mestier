// Maison Mestier · « Le générique », the director of the introduction (owner: the loader team · direction §9.21 B).
// Inline and synchronous, before the first paint of the home. It decides whether the intro plays, opens the dialog,
// owns the clock (its own rAF: GSAP arrives with hydration, too late for a first frame), and hands over:
//   html[data-intro] = playing → aperture (the door opens) → done, html[data-intro-reveal] (masthead and hero
//   copy rise, see sequence.css), events mm:intro-aperture { duration } and mm:intro-done { skipped } (once).
// A single clock writes the original vector lockup, holds the signed lacquer plate and lifts it to the live hero.
// The progress counter reflects decoded first plates and fonts; the entrance cannot block on a slow request.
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
  // A reduced-motion visit starts directly on the readable home.
  const reduce = w.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduce.matches) return;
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
  const BOX = G.box;
  const CX = BOX.x + BOX.w / 2, CY = BOX.y + BOX.h / 2;
  // the lockup (the M, the rule, the script) is what is centred, not the M alone
  const LOCK_W = G.lock.x1 - G.lock.x0, LOCK_C = (G.lock.x0 + G.lock.x1) / 2, SB = G.script, RL = G.rule;

  // ── The score (seconds). Before completion the clock is the wall clock and the real progress; after it (tC)
  // everything is counted from it (u = t − tC), so a slow connection only stretches the writing, never the ending.
  const PEN_START = 0.06;
  const PEN_SPEED = 1.18;
  const MIN_SHOW = 0.42;
  const OPEN = [1.02, 2.11];    // readable still plateau, then a short acceleration and a long hand-off
  const BARS = [1.01, 1.58];
  const REVEAL = 1.49;         // title emerges as the opening reaches its physical line
  const END = 2.17;
  const CAP = 4.2;
  const SKIP_RATE = 6;
  const SKIP_HOLD = 0.14;
  const WIPE = 0.55;             // crisp lockup script reveal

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
  const bezierLift = bezier(.62, .02, .27, 1);
  const clamp = x => (x < 0 ? 0 : x > 1 ? 1 : x);
  const span = (t, a, b) => clamp((t - a) / (b - a));
  const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  // ── Elements (the hero is parsed after this script: looked up lazily)
  const $ = s => dialog.querySelector(s);
  const fieldSvg = $(".trait-scene--field"), inkSvg = $(".trait-scene--ink"), signSvg = $(".trait-scene--sign");
  const ink = $(".trait-ink"), leak = $(".trait-leak"), leakGrad = d.getElementById("trait-leak");
  const lamp = d.getElementById("trait-light");
  const pen = $(".trait-pen"), fill = $(".trait-fill");
  const sign = $(".trait-sign"), rule = $(".trait-rule"), wipeA = $("rect.trait-wipe-a"), wipeB = $("rect.trait-wipe-b");
  const barHaut = $(".trait-bar--haut"), barBas = $(".trait-bar--bas"), hair = $(".trait-progress i");
  const count = $(".trait-count"), zero = $(".trait-zero"), num = $(".trait-num");
  const skipBtn = $(".trait-skip"), status = $("[role=status]");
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

  // The geometry and optical center are shared by the brush, wordmark and edge of the lacquer sheet.
  let W = 0, H = 0, phone = false, s0 = 1, mcx = 0, mcy = 0, DROP = 0;
  function measure() {
    W = w.innerWidth; H = w.innerHeight;
    phone = w.matchMedia("(max-width: 767px), (max-aspect-ratio: 4/5)").matches;
    const side = w.matchMedia("(max-height: 500px) and (orientation: landscape)").matches;
    DROP = (phone ? 0.1 : 0.26) * H;      // how much lower the hero sits under the letter (the stand's crown shows through)
    const barH = barHaut.offsetHeight;
    const picture = H - 2 * barH;
    let mh;
    const fit = k => (W * k * BOX.h) / LOCK_W;     // the M's height for a lockup k of the width wide
    if (side) {
      mh = Math.max(96, Math.min(H * 0.6, fit(0.62)));
      mcy = H * 0.5;
    } else if (phone) {
      mh = Math.max(96, Math.min(picture * 0.5, fit(0.82)));
      mcy = barH + picture * 0.47;
    } else {
      mh = Math.max(120, Math.min(picture * 0.56, fit(0.62)));
      mcy = barH + picture * 0.47;
    }
    s0 = mh / BOX.h;
    mcx = W / 2 + (CX - LOCK_C) * s0;
    for (const svg of [fieldSvg, inkSvg, signSvg]) svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    leakGrad.setAttribute("cx", mcx.toFixed(1)); leakGrad.setAttribute("cy", mcy.toFixed(1));
    leakGrad.setAttribute("r", Math.max(BOX.w * s0 * 1.1, Math.min(W, H) * 0.5).toFixed(1));
  }

  // ── State
  const listeners = new AbortController();
  const on = (target, type, fn, options) => target.addEventListener(type, fn, { ...options, signal: listeners.signal });
  const emit = (n, detail) => w.dispatchEvent(new CustomEvent(n, { detail }));
  const got = {};
  let now = 0, tw = 0, rate = 1, p = 0, pq = 0, vel = 0, acc = 0, loaded = 0, lastEvt = 0, ready = false, forced = false;
  let tS = null, tC = null, tX = null, T0 = null, T1 = null, Tc = null, skipAt = null;
  let Tr = null, noTitle = false, skipped = false, focusMain = false;
  let raf = 0, last = 0, aperture = false, revealed = false, closed = false, announced = false;
  const startedAt = performance.now();
  let px = 0, py = 0, tpx = 0, tpy = 0;     // pointer drift (fine pointers only), eased

  function arrive(key) {
    if (got[key] !== undefined || closed) return;
    got[key] = now; loaded += WEIGHT[key]; lastEvt = now;
  }

  function advance(dt) {
    now += dt; tw += dt * rate;
    // the rest of the logo is staged with the pen (it is vector: it waits for no face): the rule as the pen sets off,
    // « aison » just after, « estier » at 30 % of the letter: the logo is p too
    const sans = got.sans !== undefined;
    if (Tr === null && !noTitle && tw >= PEN_START) { if (skipped) noTitle = true; else Tr = tw; }
    if (T0 === null && Tr !== null && tw >= Tr + 0.1) T0 = tw;
    if (T1 === null && T0 !== null && !skipped && p >= 0.3 && tw >= T0 + 0.25) T1 = tw;
    if (Tc === null && sans) Tc = Math.max(tw, 0.05);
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
    const read = forced || T0 === null || tw >= Math.max(T0 + MIN_SHOW, (T1 === null ? 0 : T1) + 0.6);
    if (tS === null && pq >= 0.9995 && (skipped || (ready && read))) { pq = 1; tS = tw; }
    const go = ready || (skipped && now - skipAt >= SKIP_HOLD);
    if (tC === null && tS !== null && go && (p >= 0.9995 || skipped)) {
      tC = skipped ? Math.min(tw, tS - OPEN[0] * .83) : tS;
      if (tX === null) tX = tw;
    }
    if (tC !== null) p = Math.min(1, p + Math.max(vel, 1.5) * dt * rate);
    // the pointer drift eases toward its target (≈ .06 per frame at 60 fps)
    const kp = 1 - Math.exp(-dt / 0.27);
    px += (tpx - px) * kp; py += (tpy - py) * kp;
  }

  function paint() {
    const u = tC === null ? -1 : tw - tC;          // the curtain's clock
    const x = tX === null ? -1 : tw - tX;          // since skip was requested
    const raw = span(u, OPEN[0], OPEN[1]);
    const open = bezierLift(raw);

    // One continuous physical movement: the lacquer edge picks up the light as it leaves
    // and the live stand is already moving underneath. A small lift of the white enamel inside
    // this plate gives depth before the larger motion, not a second title animation.
    const liftY = -101 * open;
    put(dialog, "transform", `translate3d(0, ${liftY.toFixed(3)}%, 0)`);
    const hold = tS === null ? 0 : span(tw - tS, 0, OPEN[0]);
    const breath = Math.sin(Math.PI * hold) ** 2;
    const edgeLight = smooth(span(u, .55, OPEN[0] + .22)) * (1 - smooth(span(raw, .73, 1)));
    put(dialog, "--trait-edge", (.09 + .65 * edgeLight).toFixed(3));
    put(dialog, "--trait-gloss", (.12 + .48 * breath * (1 - open)).toFixed(3));
    put(dialog, "--trait-sweep", `${(-18 + 34 * smooth(pq) + 10 * hold + px * 5).toFixed(2)}%`);
    put(lamp, "@cx", `${(18 + 6 * smooth(pq) + px * 3.6).toFixed(2)}%`);
    put(lamp, "@cy", `${(3 + 7 * breath + py * 3).toFixed(2)}%`);
    const sB = s0 * (1 + 0.012 * breath - .015 * open);
    const sx = mcx - CX * sB + px * 2.4, sy = mcy - CY * sB + py * 2.4 - open * 17;
    const tr = `translate(${sx.toFixed(2)} ${sy.toFixed(2)}) scale(${sB.toFixed(5)})`;
    put(ink, "@transform", tr);

    // « Le M se dessine » : the brush itself writes the white letter. The pen carries the full weight of the stroke
    // (G.swell, clipped by the outline), so the M is solid and legible from its first centimetre; the outline's fill
    // only closes the letter as the brush lands. The letter stays on the sheet and leaves with it.
    const thin = (phone ? 1.8 : 2.1) / s0;
    const brush = G.swell > 0 ? G.swell : thin;
    const fillAlpha = smooth(span(pq, 0.9, 1));
    put(pen, "strokeDashoffset", (1 - pq).toFixed(4));
    put(pen, "strokeWidth", brush.toFixed(2));
    put(pen, "opacity", pq > 0.002 ? "1" : "0");
    put(fill, "opacity", fillAlpha.toFixed(3));
    put(leak, "opacity", (smooth(pq) * (0.32 + 0.55 * breath)).toFixed(3));

    // The rest of the logo beside the M, gliding subtly upward with the M as the curtain lifts
    const hide = Tr === null;
    put(signSvg, "visibility", hide ? "hidden" : "visible");
    if (!hide) {
      put(sign, "@transform", tr);
      put(sign, "opacity", "1");
      put(rule, "@height", (RL.h * mmOut(span(tw, Tr, Tr + 0.48))).toFixed(1));
      const travel = SB.w * 1.3 + 30;
      put(wipeA, "@transform", `translate(${(travel * (T0 === null ? 0 : mmOut(span(tw, T0, T0 + WIPE)))).toFixed(1)} 0)`);
      put(wipeB, "@transform", `translate(${(travel * (T1 === null ? 0 : mmOut(span(tw, T1, T1 + WIPE)))).toFixed(1)} 0)`);
    }
    if (!announced && T0 !== null) { announced = true; status.textContent = "Maison Mestier"; }

    // Progress bar & tabular counter fade gently as the curtain starts lifting
    const bars = mmInOut(span(u, BARS[0], BARS[1]));
    put(barHaut, "opacity", (1 - bars).toFixed(3));
    put(barBas, "opacity", (1 - bars).toFixed(3));
    const lit = Tc === null ? 0 : mmUi(span(tw, Tc, Tc + 0.35));
    put(count, "opacity", (lit * (1 - bars)).toFixed(3));
    put(hair, "transform", `scaleX(${p.toFixed(4)})`);
    const n = tC !== null && p >= 0.999 ? 100 : Math.min(99, Math.floor(p * 100));
    put(zero, "text", n >= 100 ? "" : n >= 10 ? "0" : "00");
    put(num, "text", String(n));
    // « Passer l’introduction »
    const sk = skipped ? 1 - span(x, 0, 0.2) : 1;
    put(dialog, "--trait-skip", sk.toFixed(3));
    put(dialog, "@data-skip-hidden", sk <= 0.01 ? "" : null);

    // Subtle cinematic hero settle (1.06 → 1) as the curtain lifts
    const z = zoom();
    if (z) {
      const settle = mmOut(raw);
      put(z, "transform", `translate3d(0, ${(DROP * 0.45 * (1 - settle)).toFixed(2)}px, 0) scale(${(1.045 - 0.045 * settle).toFixed(5)})`);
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
    if (tX === null) tX = tw;                      // the skip control leaves at once; the rest plays at the skip rate
    html.style.setProperty("--intro-rate", String(SKIP_RATE));
  }

  // ── The real loads: the two preloaded faces (the hero's masthead needs them) and the first plates of the hero,
  // decoded, in the orientation the <picture> chose.
  function load() {
    const cs = getComputedStyle(html);
    const serif = cs.getPropertyValue("--serif").trim() || "\"MM Serif\"", sans = cs.getPropertyValue("--sans").trim() || "\"MM Sans\"";
    const face = (key, font) => {
      if (!d.fonts || !d.fonts.load) { arrive(key); return; }
      d.fonts.load(font, "Maison Mestier").catch(() => null).then(() => arrive(key));
    };
    face("serif", `300 64px ${serif}`);
    face("sans", `500 13px ${sans}`);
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

  // Scroll or a deliberate input plays a shortened exit; « Passer l’introduction » does the same and moves focus to the content.
  // Scrolling is held while it plays (the hero must stay at p = 0 under the window).
  const block = event => { if (event.cancelable) event.preventDefault(); skip(false); };
  on(w, "wheel", block, { passive: false });
  on(w, "touchmove", block, { passive: false });
  on(w, "touchstart", event => { if (!skipBtn.contains(event.target)) skip(false); }, { passive: true });
  on(w, "pointerdown", event => { if (!skipBtn.contains(event.target)) skip(false); }, { passive: true });
  on(w, "keydown", event => {
    if (event.key === "Tab") {
      // The first Tab shows the skip control and plays the shortened exit, like any deliberate input: the keyboard is
      // never held on the intro (audit: 8 Tabs out of 8 stayed on « Passer »). Once it closes, the next Tab reaches
      // the skip link and the header in document order; Enter on the control still moves focus to the content.
      event.preventDefault();
      dialog.setAttribute("data-trait-keyboard", "");
      skipBtn.focus({ preventScroll: true });
      skip(false);
      return;
    }
    if (event.key === "Escape") { event.preventDefault(); skip(true); return; }
    if (![" ", "PageDown", "PageUp", "ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    if (event.key === " " && d.activeElement === skipBtn) return; // the button's native click will do it
    event.preventDefault();
    skip(false);
  });
  on(w, "scroll", () => { if (!closed && w.scrollY) w.scrollTo(0, 0); }, { passive: true });
  on(skipBtn, "click", () => skip(true));
  on(reduce, "change", () => { if (reduce.matches) { skipped = true; finish(); } });
  on(w, "resize", () => { measure(); paint(); }, { passive: true });
  // A fine pointer nudges the light and lockup; the score stays exactly the same on touch.
  if (w.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    on(w, "pointermove", event => { tpx = clamp(event.clientX / W) * 2 - 1; tpy = clamp(event.clientY / H) * 2 - 1; }, { passive: true });
    on(d, "pointerleave", () => { tpx = tpy = 0; }, { passive: true });
  }

  last = performance.now();
  raf = requestAnimationFrame(ts => { last = ts; frame(ts); });
})();
