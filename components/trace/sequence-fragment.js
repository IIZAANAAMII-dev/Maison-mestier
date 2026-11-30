// Runs in the static document, before React hydrates (owner: seuil).
// Turns the stand film into its sticky, scroll-driven form before the first paint (no reflow later), when motion
// is welcome and the screen is tall enough. Without it (no script, reduced motion, a phone on its side) the
// section shows the hero still and the designed stills in flow. Safety: if the motion script never arrives,
// the static layout comes back.
(() => {
  const scene = document.currentScript.parentElement;
  if (!matchMedia("(prefers-reduced-motion: no-preference) and (min-height: 501px)").matches) return;
  scene.setAttribute("data-film", "");
  setTimeout(() => { if (!scene.hasAttribute("data-motion")) scene.removeAttribute("data-film"); }, 12000);
})();
