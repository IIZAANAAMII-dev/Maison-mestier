/* Maison Mestier · sonde de défilement, pour un essai sur un appareil réel. Chargée seulement avec ?diag=1 (app/layout.tsx).
   Rien ne quitte l'appareil : elle observe la fenêtre, les images et le défilement, puis écrit ce qu'elle a vu ;
   « Copier » met ce texte dans le presse-papiers. Elle ne lit aucune mesure qui forcerait une mise en page pendant le
   défilement (ResizeObserver pour les hauteurs, scrollY lu en tête de l'évènement), pour ne pas fausser ce qu'elle mesure.
   À retirer une fois les passages de l'accueil confirmés sur iPhone. */
(function () {
  "use strict";
  if (window.__mmDiag) return;
  window.__mmDiag = true;

  var T0 = performance.now();
  var html = document.documentElement;
  var round = Math.round;
  var sec = function (t) { return ((t - T0) / 1000).toFixed(1) + " s"; };

  /* ── état du geste et du défilement ─────────────────────────────────────────────────────────────────────────── */
  var touching = false, lastTouchEnd = -1e9, lastScroll = -1e9, lastY = window.scrollY, lastScrollT = T0, speed = 0;
  var gestures = 0;
  var inGesture = function (t) { return touching || t - lastTouchEnd < 2500; };   // le doigt, puis son élan
  var scrollingAt = function (t) { return t - lastScroll < 180; };
  var reel = null, stage = null;
  var phase = function () { return (reel && reel.dataset.reelPhase) || "page"; };

  /* ── journal des faits notables (borné) ─────────────────────────────────────────────────────────────────────── */
  var journal = [], dropped = 0;
  function note(text) {
    var t = performance.now();
    var line = sec(t) + "  " + text + "  · y " + round(lastY) + " · " + phase() + (touching ? " · doigt posé" : inGesture(t) ? " · élan" : "");
    if (journal.length < 90) journal.push(line); else dropped++;
  }

  /* ── les hauteurs : fenêtre, unités svh / lvh / dvh, scène ──────────────────────────────────────────────────── */
  var sizes = {};
  function size(name, value) {
    if (!(value > 0)) return;
    value = round(value * 10) / 10;
    var s = sizes[name];
    if (!s) { sizes[name] = { first: value, last: value, min: value, max: value, changes: 0, moving: 0 }; return; }
    if (Math.abs(value - s.last) < .5) return;
    var t = performance.now(), moving = scrollingAt(t) || inGesture(t);
    note(name + " " + s.last + " → " + value);
    s.last = value; s.min = Math.min(s.min, value); s.max = Math.max(s.max, value); s.changes++;
    if (moving) s.moving++;
  }
  var RO = window.ResizeObserver;
  function probe(unit) {
    var i = document.createElement("i");
    i.setAttribute("aria-hidden", "true");
    i.style.cssText = "position:fixed;left:0;top:0;width:1px;height:100" + unit + ";visibility:hidden;pointer-events:none;z-index:-1;contain:strict";
    html.appendChild(i);
    if (RO) new RO(function (entries) { size(unit, entries[entries.length - 1].contentRect.height); }).observe(i);
    return i;
  }
  var canUnits = !!(window.CSS && CSS.supports && CSS.supports("height", "100svh"));
  if (canUnits) { probe("svh"); probe("lvh"); probe("dvh"); }
  function readWindow() {
    size("inner", window.innerHeight);
    if (window.visualViewport) size("visuel", window.visualViewport.height);
    size("largeur", window.innerWidth);
  }
  readWindow();
  var resizes = 0, resizesMoving = 0;
  window.addEventListener("resize", function () {
    var t = performance.now();
    resizes++; if (scrollingAt(t) || inGesture(t)) resizesMoving++;
    readWindow();
  }, { passive: true });
  if (window.visualViewport) window.visualViewport.addEventListener("resize", readWindow, { passive: true });

  /* ── les seuils de hauteur de l'accueil (sequence.css, essentiels.css, homeReel.ts) : basculent-ils pendant la visite ? */
  var queries = ["(max-height: 665px)", "(max-height: 690px)", "(min-height: 501px)", "(max-aspect-ratio: 4/5)"];
  var mqs = queries.map(function (q) {
    var m = window.matchMedia(q), state = { q: q, first: m.matches, now: m.matches, flips: 0 };
    var on = function (e) { state.now = e.matches; state.flips++; note("seuil " + q + " → " + (e.matches ? "vrai" : "faux")); };
    if (m.addEventListener) m.addEventListener("change", on); else if (m.addListener) m.addListener(on);
    return state;
  });

  var stageRO = RO ? new RO(function (entries) { size("scène", entries[entries.length - 1].contentRect.height); }) : null;
  var runs = 0, runValue = "", runWatch = null;
  function findReel() {
    var el = document.querySelector(".home-reel");
    if (el === reel) return;
    reel = el; stage = el ? el.querySelector(".home-reel-stage") : null;
    if (stageRO) { stageRO.disconnect(); if (stage) stageRO.observe(stage); }
    if (runWatch) runWatch.disconnect();
    runValue = el ? el.style.getPropertyValue("--reel-run") : "";
    if (el && window.MutationObserver) {
      runWatch = new MutationObserver(function () {
        var v = el.style.getPropertyValue("--reel-run");
        if (v === runValue) return;
        if (runValue) { runs++; note("longueur du film " + runValue + " → " + v); }
        runValue = v;
      });
      runWatch.observe(el, { attributes: true, attributeFilter: ["style"] });
    }
  }
  findReel();
  window.setInterval(findReel, 2000);

  /* ── le défilement : sauts, et positions imposées par le site pendant le geste ──────────────────────────────── */
  var jumps = 0, jumpMax = 0, forced = 0, forcedMax = 0, scrollEvents = 0;
  window.addEventListener("scroll", function () {
    var t = performance.now(), y = window.scrollY, dy = y - lastY, dt = Math.max(1, t - lastScrollT);
    scrollEvents++;
    // un saut : bien plus loin que ce que la vitesse du geste annonçait, pendant le doigt ou son élan
    var expected = Math.abs(speed) * Math.min(dt, 120) + 60;
    if (inGesture(t) && dt < 400 && Math.abs(dy) > 160 && Math.abs(dy) > 3 * expected) {
      jumps++; jumpMax = Math.max(jumpMax, Math.abs(dy));
      note("saut de " + round(dy) + " px en " + round(dt) + " ms");
    }
    speed = dt < 200 ? speed * .6 + (dy / dt) * .4 : 0;
    lastY = y; lastScrollT = t; lastScroll = t;
  }, { capture: true, passive: true });
  function wrap(name) {
    var original = window[name];
    if (typeof original !== "function") return;
    window[name] = function () {
      var t = performance.now(), before = lastY, a = arguments[0];
      var out = original.apply(window, arguments);
      if (inGesture(t)) {
        var target = a && typeof a === "object" ? a.top : arguments[1];
        var d = typeof target === "number" ? (name === "scrollBy" ? target : target - before) : NaN;
        if (!(Math.abs(d) < 2)) {
          forced++; if (d === d) forcedMax = Math.max(forcedMax, Math.abs(d));
          note("position imposée par le site (" + name + (d === d ? ", " + round(d) + " px" : "") + ")");
        }
      }
      return out;
    };
  }
  wrap("scrollTo"); wrap("scroll"); wrap("scrollBy");
  window.addEventListener("touchstart", function () { if (!touching) gestures++; touching = true; }, { capture: true, passive: true });
  var up = function (e) { if (!e.touches || !e.touches.length) { touching = false; lastTouchEnd = performance.now(); } };
  window.addEventListener("touchend", up, { capture: true, passive: true });
  window.addEventListener("touchcancel", up, { capture: true, passive: true });

  /* ── les images : écarts entre deux images pendant le défilement, par passage ───────────────────────────────── */
  var frames = 0, over25 = 0, over34 = 0, over50 = 0, over100 = 0, worst = 0, worstAt = "";
  var byPhase = {};
  var fast = 0, mid = 0;    // images à moins de 11 ms (≈ 120 Hz) et entre 11 et 21 ms (≈ 60 Hz)
  var prev = 0;
  function frame(t) {
    if (prev && scrollingAt(t) && scrollingAt(prev)) {
      var dt = t - prev, p = phase();
      var b = byPhase[p] || (byPhase[p] = { n: 0, long: 0, max: 0 });
      frames++; b.n++;
      if (dt < 11) fast++; else if (dt < 21) mid++;
      if (dt > 25) over25++;
      if (dt > 34) { over34++; b.long++; }
      if (dt > 50) over50++;
      if (dt > 100) { over100++; note("image de " + round(dt) + " ms"); }
      if (dt > b.max) b.max = dt;
      if (dt > worst) { worst = dt; worstAt = p + ", y " + round(lastY); }
    }
    prev = t;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  var errors = 0, lastError = "";
  window.addEventListener("error", function (e) { errors++; lastError = String(e.message || e.error || "").slice(0, 120); });
  window.addEventListener("unhandledrejection", function (e) { errors++; lastError = String(e.reason || "").slice(0, 120); });

  /* ── le rapport ─────────────────────────────────────────────────────────────────────────────────────────────── */
  function span(name) {
    var s = sizes[name];
    if (!s) return name + " ?";
    if (!s.changes) return name + " " + s.first + " (fixe)";
    return name + " " + s.min + " ↔ " + s.max + " (" + s.changes + " changements, dont " + s.moving + " pendant le défilement)";
  }
  function report() {
    var t = performance.now(), lines = [];
    var hz = frames ? (fast > mid ? "≈ 120 images/s" : "≈ 60 images/s") : "?";
    lines.push("Maison Mestier · diagnostic · " + new Date().toLocaleTimeString("fr-FR") + " · " + sec(t) + " · " + location.pathname);
    lines.push(navigator.userAgent);
    lines.push("écran " + screen.width + " × " + screen.height + " @" + (window.devicePixelRatio || 1)
      + " · tactile " + (matchMedia("(hover: none) and (pointer: coarse)").matches ? "oui" : "non")
      + " · animations liées au défilement " + (window.CSS && CSS.supports && CSS.supports("animation-timeline", "scroll()") ? "oui" : "non"));
    lines.push("");
    lines.push("FENÊTRE");
    lines.push(span("inner") + " · " + span("visuel"));
    lines.push(canUnits ? span("svh") + " · " + span("lvh") + " · " + span("dvh") : "unités svh/lvh/dvh absentes");
    lines.push(span("scène") + " · longueur du film recalculée " + runs + " fois");
    lines.push("évènements resize : " + resizes + ", dont " + resizesMoving + " pendant le défilement");
    lines.push("seuils : " + mqs.map(function (m) { return m.q + " " + (m.first ? "vrai" : "faux") + (m.flips ? ", " + m.flips + " bascules" : ", fixe"); }).join(" · "));
    var held = reel ? reel.style.getPropertyValue("--svh") : "";
    lines.push("hauteur tenue : " + (held ? "--svh " + held + " · petit écran [" + (reel.getAttribute("data-reel-court") || "aucun") + "]" : "non posée")
      + " · tactile seul " + (matchMedia("(hover: none), (pointer: coarse)").matches ? "oui" : "non")
      + " · au chargement " + (window.__mmVh ? window.__mmVh.w + " × " + window.__mmVh.h : "inconnu"));
    lines.push("");
    lines.push("DÉFILEMENT");
    lines.push(gestures + " gestes · " + scrollEvents + " évènements · sauts : " + jumps + (jumps ? " (jusqu'à " + round(jumpMax) + " px)" : "")
      + " · positions imposées par le site pendant un geste : " + forced + (forcedMax ? " (jusqu'à " + round(forcedMax) + " px)" : ""));
    lines.push("");
    lines.push("IMAGES pendant le défilement (" + hz + ")");
    lines.push(frames + " images · plus de 25 ms : " + over25 + " · plus de 34 ms : " + over34 + " · plus de 50 ms : " + over50
      + " · plus de 100 ms : " + over100 + " · la pire : " + round(worst) + " ms (" + (worstAt || "–") + ")");
    var names = { page: "page", hero: "film", arrival: "vol vers le carrousel", ring: "carrousel", plan: "essentiels", after: "après le film" };
    Object.keys(byPhase).forEach(function (p) {
      var b = byPhase[p];
      lines.push("  " + (names[p] || p) + " : " + b.n + " images, " + b.long + " au-delà de 34 ms, la pire " + round(b.max) + " ms");
    });
    lines.push("");
    lines.push("erreurs : " + errors + (lastError ? " (" + lastError + ")" : ""));
    lines.push("");
    lines.push("JOURNAL" + (dropped ? " (" + dropped + " lignes de plus non gardées)" : ""));
    lines.push(journal.length ? journal.join("\n") : "rien à signaler");
    return lines.join("\n");
  }

  /* ── l'affichage : une pastille, puis le rapport en plein écran ─────────────────────────────────────────────── */
  var FONT = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  var box = document.createElement("div");
  box.setAttribute("data-mm-diag", "");
  box.style.cssText = "position:fixed;z-index:2147483647;left:8px;bottom:calc(8px + env(safe-area-inset-bottom, 0px));"
    + "font:11px/1.3 " + FONT + ";color:#fff;background:rgba(14,14,16,.86);border-radius:10px;padding:7px 10px;"
    + "max-width:calc(100vw - 16px);-webkit-user-select:none;user-select:none;touch-action:manipulation";
  var label = document.createElement("span");
  var open = document.createElement("button");
  open.type = "button"; open.textContent = "Rapport";
  open.style.cssText = "margin-left:10px;font:inherit;color:#0E0E10;background:#F3F0EA;border:0;border-radius:7px;padding:5px 9px";
  box.appendChild(label); box.appendChild(open);

  var sheet = document.createElement("div");
  sheet.style.cssText = "position:fixed;z-index:2147483647;inset:0;display:none;flex-direction:column;background:#0E0E10;color:#F3F0EA;"
    + "padding:calc(10px + env(safe-area-inset-top, 0px)) 12px calc(10px + env(safe-area-inset-bottom, 0px));font:11px/1.45 " + FONT;
  var bar = document.createElement("div");
  bar.style.cssText = "display:flex;gap:8px;flex:none;margin-bottom:8px";
  var text = document.createElement("textarea");
  text.readOnly = true;
  text.style.cssText = "flex:1 1 auto;min-height:0;width:100%;box-sizing:border-box;font:inherit;color:inherit;background:#17171a;border:1px solid #3a3a40;"
    + "border-radius:8px;padding:8px;white-space:pre;overflow:auto;resize:none";
  function button(name, fn) {
    var b = document.createElement("button");
    b.type = "button"; b.textContent = name;
    b.style.cssText = "font:13px/1 " + FONT + ";color:#0E0E10;background:#F3F0EA;border:0;border-radius:8px;padding:10px 12px";
    b.addEventListener("click", fn);
    bar.appendChild(b);
    return b;
  }
  var copied = button("Copier", function () {
    var value = text.value;
    var done = function () { copied.textContent = "Copié"; window.setTimeout(function () { copied.textContent = "Copier"; }, 1600); };
    var legacy = function () { text.focus(); text.select(); try { document.execCommand("copy"); done(); } catch (e) { /* the text stays selected */ } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(value).then(done, legacy); else legacy();
  });
  button("Fermer", function () { sheet.style.display = "none"; });
  sheet.appendChild(bar); sheet.appendChild(text);
  open.addEventListener("click", function () { text.value = report(); sheet.style.display = "flex"; });

  function mount() {
    if (!document.body) { window.setTimeout(mount, 50); return; }
    document.body.appendChild(box); document.body.appendChild(sheet);
  }
  mount();
  // la pastille se met à jour au repos seulement : rien n'est écrit dans la page pendant le défilement
  window.setInterval(function () {
    var t = performance.now();
    if (scrollingAt(t) || touching) return;
    var s = sizes.svh || sizes.inner, moved = s ? s.changes : 0;
    var flips = mqs.reduce(function (n, m) { return n + m.flips; }, 0);
    var value = "diag · hauteur " + (moved ? moved + " chgt" : "fixe") + (flips ? " · " + flips + " bascules" : "") + " · " + over34 + " img > 34 ms · " + (jumps + forced) + " sauts";
    if (label.textContent !== value) label.textContent = value;
  }, 700);
})();
