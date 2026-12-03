// The live studio is visible behind the mark from frame one. Scroll and focus
// always belong to the page, including while the mark travels to the header.
(() => {
  const html = document.documentElement;
  const intro = document.getElementById("trait-intro");
  if (!intro || html.hasAttribute("data-intro")) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const query = new URLSearchParams(location.search);
  const replay = query.get("intro") === "revoir";
  const frame = query.has("trait") ? Number(query.get("trait")) : NaN;
  const inspected = Number.isFinite(frame);
  const returning = performance.getEntriesByType("navigation")[0]?.type === "back_forward";
  if (motion.matches || document.hidden) return;
  if (!replay && !inspected && (returning || location.hash || query.has("atelier") || scrollY > 1)) return;

  const sessionKey = "mestier:trait:vu";
  const lastSeenKey = "mestier:trait:revu";
  try {
    if (!replay && !inspected && sessionStorage.getItem(sessionKey)) return;
    const lastSeen = Date.parse(localStorage.getItem(lastSeenKey) || "");
    if (!replay && !inspected && Date.now() - lastSeen < 14 * 86400000) {
      html.setAttribute("data-intro-return", "");
      return;
    }
    sessionStorage.setItem(sessionKey, "1");
  } catch { /* The opening also works with storage disabled. */ }

  const hold = 340;
  const travel = 720;
  const mark = intro.querySelector(".trait-marque");
  const skip = intro.querySelector("button");
  const target = document.querySelector(".mm-head__m svg");
  if (!mark || !skip || !target) return;
  const events = new AbortController();
  const listen = (element, name, handler) => element.addEventListener(name, handler,
    { signal: events.signal, passive: true });
  const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));
  let openTimer, endTimer, raf = 0, finished = false;
  const openingAt = performance.now() + hold;
  let dx = 0, dy = 0, scale = 1, stage;
  const header = target.closest("header");
  const clamp = value => Math.max(0, Math.min(1, value));

  function finish(skipped, focusMain = false) {
    if (finished) return;
    finished = true;
    clearTimeout(openTimer);
    clearTimeout(endTimer);
    cancelAnimationFrame(raf);
    events.abort();
    const restoreFocus = focusMain || document.activeElement === skip;
    intro.hidden = true;
    html.setAttribute("data-intro", "done");
    html.setAttribute("data-intro-reveal", "");
    stage?.style.removeProperty("--trait-clip");
    header?.style.removeProperty("--trait-controls");
    if (restoreFocus) document.getElementById("contenu")?.focus({ preventScroll: true });
    if (!skipped) {
      try { localStorage.setItem(lastSeenKey, new Date().toISOString()); } catch { /* Storage disabled. */ }
    }
    if (replay) {
      const url = new URL(location.href);
      url.searchParams.delete("intro");
      history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    }
    emit("mm:intro-done", { skipped });
  }

  // One presented frame carries the mark, the reveal and the controls together.
  // Independent compositor animations could replay an old SVG frame on WebKit
  // while the desktop scene was still being laid out on the main thread.
  function draw(elapsed) {
    const t = clamp(elapsed / travel);
    const p = t * t * (3 - 2 * t);
    const edge = 112 * (1 - p);
    stage ||= document.querySelector(".seuil-stage");
    stage?.style.setProperty("--trait-clip", `polygon(0 ${edge.toFixed(2)}%, 100% ${(edge - 12).toFixed(2)}%, 100% 100%, 0 100%)`);
    mark.style.transform = `translate3d(${dx * p}px, ${dy * p}px, 0) scale(${1 + (scale - 1) * p})`;
    skip.style.opacity = String(1 - clamp((t - .28) / .25));
    skip.style.visibility = t >= .53 ? "hidden" : "";
    header?.style.setProperty("--trait-controls", String(clamp((t - .55) / .45)));
  }

  function nextFrame() {
    if (finished) return;
    const elapsed = Math.max(0, performance.now() - openingAt);
    draw(elapsed);
    if (elapsed >= travel) finish(false);
    else raf = requestAnimationFrame(nextFrame);
  }

  function open() {
    if (finished || html.dataset.intro === "aperture") return;
    const from = mark.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    if (!from.width || !to.width) { finish(true); return; }
    dx = to.left - from.left;
    dy = to.top - from.top;
    scale = to.width / from.width;
    draw(inspected ? 0 : Math.max(0, performance.now() - openingAt));
    html.setAttribute("data-intro-reveal", "");
    html.setAttribute("data-intro", "aperture");
    emit("mm:intro-aperture", { duration: travel / 1000 });
    if (!inspected) raf = requestAnimationFrame(nextFrame);
  }

  html.removeAttribute("data-arrive");
  html.removeAttribute("data-curtain");
  html.setAttribute("data-intro", "playing");
  intro.hidden = false;
  const dismiss = () => finish(true);
  for (const name of ["wheel", "touchstart", "pointerdown"]) {
    listen(window, name, event => { if (!skip.contains(event.target)) dismiss(); });
  }
  listen(window, "keydown", event => {
    if (document.activeElement !== skip || (event.key !== "Enter" && event.key !== " ")) dismiss();
  });
  listen(document, "focusin", event => { if (!intro.contains(event.target)) dismiss(); });
  listen(window, "scroll", () => { if (scrollY > 1) dismiss(); });
  listen(window, "resize", () => { if (html.dataset.intro === "aperture") dismiss(); });
  listen(window, "pagehide", dismiss);
  listen(document, "visibilitychange", () => { if (document.hidden) dismiss(); });
  listen(motion, "change", () => { if (motion.matches) dismiss(); });
  listen(skip, "click", () => finish(true, true));

  if (inspected) {
    // Time in seconds, for inspection at the same point in both viewports.
    const at = seconds => {
      const ms = Math.max(0, seconds * 1000);
      if (ms >= hold + travel) { finish(false); return; }
      if (ms >= hold) { open(); draw(ms - hold); }
      else { draw(0); html.setAttribute("data-intro", "playing"); }
    };
    window.__trait = { at };
    at(frame);
    if (document.readyState === "loading") listen(document, "DOMContentLoaded", () => { if (!finished) at(frame); });
    return;
  }
  openTimer = setTimeout(open, hold);
  endTimer = setTimeout(() => finish(false), hold + travel + 100);
})();
