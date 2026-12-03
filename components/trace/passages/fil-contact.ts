import { subscribeHomeReel } from "../../../lib/motion/homeReel";

/** Carry the prototype's printed rule down the margin and leave it under the
 * invitation. Both endpoints are real elements in the normal document flow. */
export function filContact(room: HTMLElement, from: HTMLElement, to: HTMLElement) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "mm-contact-fil");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.innerHTML = '<defs><linearGradient id="mm-contact-encre" gradientUnits="userSpaceOnUse" x1="0" x2="0"><stop class="fil-papier"/><stop offset="1" class="fil-laque"/></linearGradient></defs><path fill="none" stroke="url(#mm-contact-encre)" stroke-width="1.5" stroke-linejoin="round"/>';
  const gradient = svg.querySelector("linearGradient")!;
  const path = svg.querySelector("path")!;
  document.body.append(svg);
  let moving = false;
  const show = (value: boolean) => {
    if (moving === value) return;
    moving = value;
    svg.toggleAttribute("data-visible", value);
    from.toggleAttribute("data-threading", value);
    to.toggleAttribute("data-threading", value);
  };
  const stop = subscribeHomeReel(({ contact }) => {
    if (contact <= 0 || contact >= 1) { show(false); return; }
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    if (!a.width || !b.width) { show(false); return; }
    const y = a.top + a.height * .5, end = b.bottom - .75;
    // The vertical segment travels outside the text and prototype controls.
    const rail = Math.max(2, Math.min(a.left, b.left) - 11);
    const length = a.right - rail + Math.abs(end - y) + b.right - rail;
    const phase = contact * contact * (3 - 2 * contact);
    const tail = phase * (length - b.width);
    const tip = a.width + phase * (length - a.width);
    path.setAttribute("d", `M${a.right} ${y}H${rail}V${end}H${b.right}`);
    path.setAttribute("stroke-dasharray", `0 ${tail} ${tip - tail} ${length}`);
    const seam = room.getBoundingClientRect().top;
    gradient.setAttribute("y1", String(seam - 2));
    gradient.setAttribute("y2", String(seam + 2));
    show(true);
  });
  return () => { stop(); show(false); svg.remove(); };
}
