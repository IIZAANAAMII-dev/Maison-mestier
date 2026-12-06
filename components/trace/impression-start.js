// Maison Mestier · « Le générique », the director of the introduction « La signature » (owner: the loader team ·
// direction §9.21 B). Inline and synchronous, before the first paint of the home. It decides whether the intro plays,
// opens the dialog, builds the pen and starts every movement as a Web Animation of transform or opacity (on the
// compositor: hydration may land on any frame, nothing stutters), and hands over through
//   html[data-intro] = playing → aperture (the sheet lifts) → done, html[data-intro-reveal] (masthead and hero copy
//   rise, impression.css), events mm:intro-aperture { duration } and mm:intro-done { skipped } (once).
// On a sheet of vergé the brush M is written in ink over its blind impression, then the rule and « aison / estier »;
// the sheet is lifted by its lacquered edge onto the red studio while the signature settles in the header's place.
// The sheet waits for the hero's faces and first plates (never a counter), at most until CAP.
// Reduced motion: the signed sheet, still, for a moment, then a short fade.
// QA: ?intro=revoir replays; &trait=1.45 freezes the frame at t = 1.45 s (a cached visit, deterministic).
(() => {
  const d = document, w = window, html = d.documentElement;
  const dialog = d.getElementById("trait-intro");
  // The header has already said « attente » (HeaderClient: the same rules, before the header is parsed, so no frame
  // shows the page before the sheet): taken over here, or stood down when the intro does not play.
  const pre = html.getAttribute("data-intro");
  const stand = () => { if (html.getAttribute("data-intro") === "attente") html.removeAttribute("data-intro"); };
  if (!dialog || typeof dialog.show !== "function" || typeof dialog.animate !== "function" || (pre && pre !== "attente")) { stand(); return; }
  const query = new URLSearchParams(location.search);
  const replay = query.get("intro") === "revoir";
  const FREEZE = query.has("trait") ? Number(query.get("trait")) : NaN;
  const frozen = Number.isFinite(FREEZE);
  const nav = performance.getEntriesByType ? performance.getEntriesByType("navigation")[0] : null;
  const reduce = w.matchMedia("(prefers-reduced-motion: reduce)");
  const still = reduce.matches && !frozen;
  if (!replay && !frozen) {
    if (nav && nav.type === "back_forward") { stand(); return; }
    if (location.hash || query.has("atelier")) { stand(); return; }
  }
  // Once per session (the flag is set when it starts, so a reload mid-intro does not replay it).
  const KEY = "mestier:trait:vu";
  let seen = false;
  try { seen = Boolean(w.sessionStorage.getItem(KEY)); } catch { /* private mode: it plays */ }
  if (seen && !replay && !frozen) { stand(); return; }
  // Return visits (§9.4): within 14 days of a full intro the hero appears at once (the header M signs instead:
  // html[data-intro-return]). The date of the last full intro is the only thing kept (listed on « Cookies »).
  const RETURN = "mestier:trait:revu";
  let recent = false;
  try { const at = Date.parse(w.localStorage.getItem(RETURN) || ""); recent = Number.isFinite(at) && Date.now() - at < 14 * 864e5; } catch { /* storage off: it plays */ }
  if (recent && !replay && !frozen) { stand(); html.setAttribute("data-intro-return", ""); return; }
  try { w.sessionStorage.setItem(KEY, "1"); } catch { /* ignore */ }

  const G = __GEOM__;
  const BOX = G.box, SB = G.script, RL = G.rule;
  const LOCK_W = G.lock.x1 - G.lock.x0;

  // ── The score, in seconds (a skip plays what is left at SKIP_RATE). From the first frame: the blind impression. The
  // pen sets off at PEN (once three frames in a row came on time: the first frames of a loading page are the ones
  // the browser may hold, and a held compositor would make the pen jump), everything after it counts from there.
  const EMBOSS = [0.04, 0.5];         // the blind impression comes up with the light
  const PEN = [0.3, 1.1];             // the pen sets off: not before, at the latest
  const WRITE = 0.96, FADE = 0.075;   // the gesture (each piece of ink lands in FADE)
  const RULE = [0.74, 0.44];
  const LINE_A = [0.82, 0.52], LINE_B = [0.94, 0.52];
  const NAME = 1.02;                  // the name is announced (polite)
  const SIGNED = 1.46;                // everything is written (a skip lifts the sheet from here)
  const COMPOSED = 1.62;              // …and has been read: the sheet may lift
  const LIFT = 0.9, FLY = 1.02;       // the sheet; the signature's flight (it lands once the sheet has gone)
  // the landing: the header's brand comes in under the signature once it is within a pixel of its place (at, for),
  // then the signature fades from it (for), so the hairlines thicken softly into the header's optical weight
  const LAND = [0.96, 0.14, 0.12];
  const CAPSULE = [0.74, 0.42];       // the header's capsule, once the sheet's edge has passed the header line
  const REVEAL = 0.46;                // after the lift began, the hero's copy rises (impression.css)
  const CAP = 3.2;                    // wall clock: a slow connection lifts the sheet anyway
  const STILL = [0.9, 2, 0.34];       // reduced motion: on screen at least, at most, then a fade of
  const SKIP_RATE = 6;
  // the house curves (app/globals.css) and the intro's own
  const OUT = "cubic-bezier(.16, 1, .3, 1)", UI = "cubic-bezier(.28, .11, .32, 1)";
  const INK = "cubic-bezier(.1, .8, .3, 1)";          // a piece of ink: dark from its first frame, settles soft
  const HAND = "cubic-bezier(.55, .05, .25, 1)";      // the script's windows, at the speed of a hand
  const LIFTING = "cubic-bezier(.7, 0, .18, 1)";      // the sheet: its weight, then a long glide
  const FLY_X = "cubic-bezier(.62, 0, .2, 1)", FLY_Y = "cubic-bezier(.42, 0, .14, 1)";   // y leads: the path curves

  // ── Elements (the hero is parsed after this script: looked up lazily)
  const $ = s => dialog.querySelector(s);
  const gaufre = $(".trait-gaufre"), encre = $(".trait-encre"), filet = $(".trait-filet");
  const lignes = [$(".trait-ligne--a"), $(".trait-ligne--b")];
  const vol = $(".trait-vol"), relais = d.querySelector(".trait-relais");
  const flights = [vol, relais].filter(Boolean).map(el => [el.querySelector(".trait-vol__x"), el.querySelector(".trait-vol__y")]);
  const skipBtn = $(".trait-skip"), status = $("[role=status]");
  let zoomEl = null;
  const zoom = () => zoomEl || (zoomEl = d.getElementById("seuil-zoom"));

  // The pen: the letter in pieces, each masked by its stretch of the line (generique.ts) and inked by its opacity.
  // Each stretch has soft ends (its mask blurred by SOFT, in the letter's units: ≈ .7–1 px on screen), so the ink
  // laid down melts into the ink landing, and the line is led by a soft wet point; the letter keeps its crisp outline
  // (the pen's line is wider than the ink everywhere by more than 3 SOFT) and no seam is left (every soft end lies
  // deep inside its neighbour). (jury, 6 Dec. night: the front of the line read as a grey block with hard edges.)
  const NS = "http://www.w3.org/2000/svg", SOFT = 6, FR = 3 * SOFT;
  const pieces = still ? [] : G.pieces.map((p, k) => {
    const box = d.createElement("i"), svg = d.createElementNS(NS, "svg");
    box.className = "trait-piece";
    svg.setAttribute("focusable", "false");
    svg.innerHTML = `<filter id="trait-f${k}" filterUnits="userSpaceOnUse" x="${p[0] - FR}" y="${p[1] - FR}" width="${p[2] + 2 * FR}" height="${p[3] + 2 * FR}">`
      + `<feGaussianBlur stdDeviation="${SOFT}"/></filter>`
      + `<mask id="trait-k${k}"><use href="#trait-t" stroke-dasharray="${p[5]} 2" stroke-dashoffset="${-p[4]}" filter="url(#trait-f${k})"/></mask>`
      + `<use href="#trait-m" mask="url(#trait-k${k})"/>`;
    box.appendChild(svg);
    encre.appendChild(box);
    return { box, svg, p };
  });

  // ── Layout: one mapping from the letter's units to whole screen pixels for every layer (each box is snapped to the
  // pixel grid and its viewBox follows), so the pieces, the lines and the leaving signature render the same edges.
  let W = 0, H = 0, phone = false, s0 = 1, ox = 0, oy = 0, DROP = 0;
  const fit = (x, y, wu, hu, pad) => {
    const l = Math.floor(ox + (x - BOX.x) * s0 - pad), t = Math.floor(oy + (y - BOX.y) * s0 - pad);
    const r = Math.ceil(ox + (x + wu - BOX.x) * s0 + pad), b = Math.ceil(oy + (y + hu - BOX.y) * s0 + pad);
    const vb = [BOX.x + (l - ox) / s0, BOX.y + (t - oy) / s0, (r - l) / s0, (b - t) / s0].map(v => +v.toFixed(3)).join(" ");
    return { l, t, w: r - l, h: b - t, vb };
  };
  const place = (el, q, svg) => {
    const s = el.style;
    s.left = q.l + "px"; s.top = q.t + "px"; s.width = q.w + "px"; s.height = q.h + "px";
    if (svg) svg.setAttribute("viewBox", q.vb);
  };
  function layout() {
    W = w.innerWidth; H = w.innerHeight;
    phone = w.matchMedia("(max-width: 767px), (max-aspect-ratio: 4/5)").matches;
    const side = w.matchMedia("(max-height: 500px) and (orientation: landscape)").matches;
    DROP = (phone ? 0.1 : 0.26) * H;     // how much lower the hero waits under the sheet (impression.css)
    // the signature: half a desk wide, four fifths of a phone held upright; its M never taller than 40 % of the screen
    const share = side ? 0.46 : phone ? 0.8 : 0.5;
    const mh = Math.min(H * (side ? 0.5 : 0.4), (W * share * BOX.h) / LOCK_W);
    s0 = mh / BOX.h;
    ox = Math.round((W - LOCK_W * s0) / 2);
    oy = Math.round(H * (phone && !side ? 0.45 : 0.47) - mh / 2);
    // (each box holds its stretch's soft ends: grown by the blur's reach, FR)
    for (const { box, svg, p } of pieces) place(box, fit(p[0] - FR, p[1] - FR, p[2] + 2 * FR, p[3] + 2 * FR, 1), svg);
    place(gaufre, fit(BOX.x, BOX.y, BOX.w, BOX.h, 4), gaufre.firstElementChild);
    // the impression's relief, in screen pixels: lit from the upper left
    const [lo, hi] = gaufre.querySelectorAll("use");
    lo.setAttribute("transform", `translate(${(1.1 / s0).toFixed(2)} ${(1.5 / s0).toFixed(2)})`);
    hi.setAttribute("transform", `translate(${(-0.8 / s0).toFixed(2)} ${(-1 / s0).toFixed(2)})`);
    place(filet, fit(RL.x, RL.y, RL.w, RL.h, 1), filet.firstElementChild);
    // each line of the script behind its window: as wide as the script plus the soft edge that leads the wipe
    const sq = fit(SB.x, SB.y, SB.w, SB.h, 2), plume = Math.round(Math.max(24, sq.w * 0.14));
    for (const ligne of lignes) {
      const inner = ligne.firstElementChild, s = inner.firstElementChild;
      place(ligne, { ...sq, w: sq.w + plume });
      ligne.style.setProperty("--plume", plume + "px");
      place(inner, { l: 0, t: 0, w: sq.w + plume, h: sq.h });
      place(s, { l: 0, t: 0, w: sq.w, h: sq.h, vb: sq.vb }, s);
    }
    // the signature that leaves (and its relay): scaled about the M's own corner
    const q = fit(G.lock.x0, BOX.y, LOCK_W, BOX.h, 2);
    for (const [x, y] of flights) {
      place(x, q);
      place(y, { l: 0, t: 0, w: q.w, h: q.h });
      y.style.transformOrigin = `${ox - q.l}px ${oy - q.t}px`;
      y.firstElementChild.setAttribute("viewBox", q.vb);
    }
  }

  // ── State
  const listeners = new AbortController();
  const on = (target, type, fn, options) => target.addEventListener(type, fn, { ...options, signal: listeners.signal });
  const emit = (n, detail) => w.dispatchEvent(new CustomEvent(n, { detail }));
  const A = [];                        // every animation (a skip changes their rate, QA freezes them)
  const KEYS = ["serif", "sans", "fond", "sujet"], got = {};
  let ready = false, forced = false, skipped = false, skipAt = null, focusMain = false;
  let lifted = false, revealed = false, announced = false, closed = false;
  let raf = 0, safety = 0, T0 = null, liftAt = null, rate = 1, cBase = 0, nBase = 0, S = null, calm = 0, lastTs = 0;
  const startedAt = performance.now();
  const clock = now => (T0 === null ? 0 : cBase + ((now - nBase) / 1000) * rate);

  function arrive(key) {
    if (got[key] || closed) return;
    got[key] = true;
    ready = KEYS.every(k => got[k]);
  }

  const play = (el, frames, delay, duration, easing) => {
    const a = el.animate(frames, { delay: delay * 1000, duration: duration * 1000, easing, fill: "both" });
    a.playbackRate = rate;
    A.push(a);
    return a;
  };
  const SHOW = [{ opacity: 0 }, { opacity: 1 }];
  const AT = (x, y = 0) => `translate3d(${x}, ${y}, 0)`;
  function compose(base = 0) {
    // Each piece lands within about its own slot (until the pen reaches the next one), FADE at most: one wet tip
    // leads the line. (jury, 6 Dec: with 75 ms for every piece and a slot of 20–50 ms, two or three half-inked
    // pieces stacked up at the tip, read as grey blocks with hard edges.)
    pieces.forEach(({ box, p }, k) => {
      const slot = WRITE * ((k + 1 < pieces.length ? pieces[k + 1].p[6] : 1) - p[6]);
      play(box, SHOW, base + WRITE * p[6], Math.min(FADE, Math.max(0.03, slot * 1.3)), INK);
    });
    play(filet, [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], base + RULE[0], RULE[1], OUT);
    [LINE_A, LINE_B].forEach(([at, duration], i) => {
      play(lignes[i], [{ transform: AT("-100%") }, { transform: AT("0px") }], base + at, duration, HAND);
      play(lignes[i].firstElementChild, [{ transform: AT("100%") }, { transform: AT("0px") }], base + at, duration, HAND);
    });
  }

  // The sheet lifts (its lacquered edge leads), the hero settles under it, and the signature flies to the header's M:
  // the copy on the sheet is counter-lifted (it stays on the screen, clipped by the sheet), its ivory relay under the
  // sheet follows the same path, so the edge turns the signature from ink to ivory as it passes over it.
  function lift(delay = 0) {
    lifted = true;
    let tx = 0, ty = 0, k = 1;
    const head = d.querySelector(".mm-head");
    const m = head && head.querySelector(".mm-head__m");
    const r = m && m.getBoundingClientRect();
    if (r && r.height > 0) { k = r.height / (BOX.h * s0); tx = r.left - ox; ty = r.top - oy; }
    const timing = (duration, easing, at = 0) => ({ delay: (delay + at) * 1000, duration: duration * 1000, easing, fill: "both" });
    const B = [
      dialog.animate([{ transform: AT(0, 0) }, { transform: AT(0, "-101%") }], timing(LIFT, LIFTING)),
      vol.animate([{ transform: AT(0, 0) }, { transform: AT(0, "101%") }], timing(LIFT, LIFTING)),
    ];
    for (const [x, y] of flights) {
      B.push(x.animate([{ transform: AT("0px") }, { transform: AT(tx.toFixed(2) + "px") }], timing(FLY, FLY_X)));
      B.push(y.animate([{ transform: `${AT(0, 0)} scale(1)` }, { transform: `${AT(0, ty.toFixed(2) + "px")} scale(${k.toFixed(5)})` }], timing(FLY, FLY_Y)));
    }
    // The header (above the sheet, hidden while it is signed) on the same clock as the sheet: a skip mid-lift speeds
    // them all alike. Its capsule once the edge has passed; its brand under the landing signature, then the relay goes.
    const brand = head && head.querySelector(".mm-head__brand"), capsule = head && head.querySelector(".mm-head__capsule");
    if (capsule) B.push(capsule.animate([{ opacity: 0, translate: "0 -8px" }, { opacity: 1, translate: "0 0" }], timing(CAPSULE[1], OUT, CAPSULE[0])));
    if (brand) B.push(brand.animate(SHOW, timing(LAND[1], UI, LAND[0])));
    if (relais) B.push(relais.animate(SHOW.slice().reverse(), timing(LAND[2], UI, FLY)));
    const z = zoom();
    if (z) B.push(z.animate([{ transform: `${AT(0, DROP * 0.45 + "px")} scale(1.045)` }, { transform: `${AT(0, 0)} scale(1)` }], timing(FLY, OUT)));
    for (const a of B) { a.playbackRate = rate; A.push(a); }
    if (frozen) return;
    liftAt = performance.now();
    dialog.setAttribute("data-vol", "");
    html.setAttribute("data-intro", "aperture");
    Promise.all(B.map(a => a.finished)).then(finish, finish);
    safety = setTimeout(finish, ((FLY + LAND[2]) * 1000) / rate + 1500);
    emit("mm:intro-aperture", { duration: LIFT / rate });
  }

  // Reduced motion: the signed sheet fades (nothing moves).
  function fade() {
    lifted = true;
    html.setAttribute("data-intro", "aperture");
    reveal();
    const a = dialog.animate(SHOW.slice().reverse(), { duration: STILL[2] * 1000, easing: UI, fill: "both" });
    A.push(a);
    a.finished.then(finish, finish);
    safety = setTimeout(finish, STILL[2] * 1000 + 1500);
    emit("mm:intro-aperture", { duration: STILL[2] });
  }

  function reveal() {
    if (revealed) return;
    revealed = true;
    html.setAttribute("data-intro-reveal", "");
  }

  function finish() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    clearTimeout(safety);
    listeners.abort();
    reveal();
    // the header's brand takes over on this frame, exactly where the signature landed (header-motion.css)
    html.setAttribute("data-intro", "done");
    try { dialog.close(); } catch { /* already closed */ }
    dialog.removeAttribute("data-vol");
    dialog.setAttribute("data-done", "");
    for (const a of A) a.cancel();
    A.length = 0;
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
    if (!skipped && !still) { try { w.localStorage.setItem(RETURN, new Date().toISOString()); } catch { /* ignore */ } }
    const s = t => (t === null ? null : +((t - startedAt) / 1000).toFixed(3));
    w.__traitLog = { lift: s(liftAt), done: s(performance.now()), skipped, skipAt: s(skipAt), forced, still };
    emit("mm:intro-done", { skipped });
  }

  function frame(ts) {
    if (T0 === null) T0 = nBase = lastTs = ts;
    const c = clock(ts);
    calm = ts - lastTs < 24 ? calm + 1 : 0;
    lastTs = ts;
    if (S === null && !still && (skipped || c >= PEN[1] || (c >= PEN[0] && calm >= 3))) { S = c; compose(); }
    if (still) {
      if (!announced && c >= 0.3) { announced = true; status.textContent = "Maison Mestier"; }
      if (!lifted && (skipped || (c >= STILL[0] && (ready || c >= STILL[1])))) fade();
    } else if (S !== null) {
      const u = c - S;
      if (!announced && u >= NAME) { announced = true; status.textContent = "Maison Mestier"; }
      if (!lifted) {
        const late = (performance.now() - startedAt) / 1000 >= CAP;
        if (skipped ? u >= SIGNED : u >= COMPOSED && ((ready && calm >= 3) || (forced = late))) lift();
      } else if (!revealed && liftAt !== null && ((performance.now() - liftAt) / 1000) * rate >= REVEAL) reveal();
    }
    if (!closed) raf = requestAnimationFrame(frame);
  }

  function skip(focus) {
    if (closed || frozen) return;
    if (focus) focusMain = true;
    if (skipped) return;
    skipped = true;
    skipAt = performance.now();
    dialog.setAttribute("data-skip-hidden", "");    // the control leaves at once; the rest plays at the skip rate
    if (still) return;
    cBase = clock(skipAt); nBase = skipAt; rate = SKIP_RATE;
    for (const a of A) { if (a.updatePlaybackRate) a.updatePlaybackRate(SKIP_RATE); else a.playbackRate = SKIP_RATE; }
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

  // ── Start. The sheet is the arrival: the page's own arrival veil (html[data-arrive], above <main>) stands down.
  html.setAttribute("data-intro", "playing");
  html.removeAttribute("data-arrive");
  try { dialog.show(); } catch { html.removeAttribute("data-intro"); return; }
  layout();
  if (w.scrollY) w.scrollTo(0, 0);

  if (frozen) {
    // a cached visit, every animation paused on t (deterministic captures)
    for (const key of KEYS) arrive(key);
    dialog.setAttribute("data-frozen", "");
    play(gaufre, SHOW, EMBOSS[0], EMBOSS[1], OUT);
    compose(PEN[0]);
    lift(PEN[0] + COMPOSED);
    // the header's and the hero's own CSS animations and transitions (started by the attributes) are held on t too
    const hold = (sel, t) => {
      const el = d.querySelector(sel);
      if (el) for (const a of el.getAnimations({ subtree: true })) if (!A.includes(a)) { a.pause(); a.currentTime = Math.max(0, t) * 1000; }
    };
    const at = t => {
      t = Math.max(0, t);
      for (const a of A) { a.pause(); a.currentTime = t * 1000; }
      dialog.style.setProperty("--lumiere-t", `${-t}s`);
      const open = t >= PEN[0] + COMPOSED;
      dialog.toggleAttribute("data-vol", open);
      html.setAttribute("data-intro", open ? "aperture" : "playing");
      html.toggleAttribute("data-intro-reveal", t >= PEN[0] + COMPOSED + REVEAL);
      status.textContent = t >= PEN[0] + NAME ? "Maison Mestier" : "";
      hold(".mm-head", t - PEN[0] - COMPOSED);
      hold("#seuil", t - PEN[0] - COMPOSED - REVEAL);
    };
    at(FREEZE);
    w.__trait = { at };
    return;
  }

  if (!still) play(gaufre, SHOW, EMBOSS[0], EMBOSS[1], OUT);
  load();

  // Scroll or a deliberate input plays a shortened exit; « Passer l’introduction » does the same and moves focus to the
  // content. Scrolling is held while it plays (the hero must stay at p = 0 under the sheet).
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
  on(w, "resize", () => { if (!lifted) layout(); }, { passive: true });

  raf = requestAnimationFrame(frame);
})();
