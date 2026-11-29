// Runs in the static document, before React hydrates.
// 1. Turns the opening into its pinned, scroll-driven form before first paint (no reflow later),
//    with a safety that restores the static layout if the motion script never arrives.
// 2. A fragment landing (#maison, #montage…) records user input from first paint so a late
//    font or decode cannot take over navigation.
(() => {
  const scene = document.currentScript.parentElement;
  const able = matchMedia("(prefers-reduced-motion: no-preference) and (min-height: 501px)").matches;
  if (able) {
    scene.dataset.live = "";
    setTimeout(() => { if (!("motion" in scene.dataset)) delete scene.dataset.live; }, 7000);
  }
  if (!/^#(maison|montage|etudes|offre|ateliers|contact)$/.test(location.hash)) return;
  const navigation = performance.getEntriesByType("navigation")[0];
  if (navigation?.type !== "navigate" || !able) return;
  const controller = new AbortController();
  const stop = () => controller.abort();
  const options = { capture: true, passive: true, signal: controller.signal };
  for (const event of ["wheel", "touchstart", "pointerdown", "hashchange", "popstate", "pagehide"]) {
    window.addEventListener(event, stop, options);
  }
  window.addEventListener("keydown", event => {
    if (["Tab", " ", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", "Enter"].includes(event.key)) stop();
  }, options);
  scene.fragmentLanding = { hash: location.hash, controller };
})();
