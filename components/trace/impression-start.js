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
  let openTimer, endTimer, finished = false;

  function finish(skipped, focusMain = false) {
    if (finished) return;
    finished = true;
    clearTimeout(openTimer);
    clearTimeout(endTimer);
    events.abort();
    const restoreFocus = focusMain || document.activeElement === skip;
    intro.hidden = true;
    html.setAttribute("data-intro", "done");
    html.setAttribute("data-intro-reveal", "");
    for (const prop of ["--trait-duration", "--trait-delay", "--trait-play"]) html.style.removeProperty(prop);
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

  function open() {
    if (finished || html.dataset.intro === "aperture") return;
    const from = mark.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    if (!from.width || !to.width) { finish(true); return; }
    mark.style.setProperty("--trait-x", (to.left - from.left) + "px");
    mark.style.setProperty("--trait-y", (to.top - from.top) + "px");
    mark.style.setProperty("--trait-scale", String(to.width / from.width));
    html.setAttribute("data-intro-reveal", "");
    html.setAttribute("data-intro", "aperture");
    emit("mm:intro-aperture", { duration: travel / 1000 });
  }

  html.removeAttribute("data-arrive");
  html.removeAttribute("data-curtain");
  html.style.setProperty("--trait-duration", travel + "ms");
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
    html.style.setProperty("--trait-play", "paused");
    const at = seconds => {
      const ms = Math.max(0, seconds * 1000);
      if (ms >= hold + travel) { finish(false); return; }
      html.style.setProperty("--trait-delay", -Math.max(0, ms - hold) + "ms");
      if (ms >= hold) open();
      else html.setAttribute("data-intro", "playing");
    };
    window.__trait = { at };
    at(frame);
    return;
  }
  listen(mark, "animationend", event => {
    if (event.animationName === "trait-signature") finish(false);
  });
  openTimer = setTimeout(open, hold);
  endTimer = setTimeout(() => finish(false), hold + travel + 100);
})();
