// « Hors sélection » (6 Dec 2026, coût par image). globals.css colours the selection with a `::selection` rule that
// every element matches. Chrome computes that colour with the element's own style (highlight inheritance), and computes
// it again, for the element and for its subtree, each time that style changes: an element written on every scroll frame
// paid it on every frame. Read of the home film at the wheel (1000 → 5000 px, 1874 × 996, prod build, two runs each):
// 7.1–7.2 ms of style per frame with the rule on every element, 2.0–2.3 ms with the elements below out of it (2.2 ms
// with no rule at all); frames over 24 ms 103–160 → 15–29, p95 33.4 → 16.8 ms.
// Only elements that hold no text of their own leave the rule. Their text, if any, is in their children, which keep
// it, so a selection looks the same in every browser, with or without Chrome's highlight inheritance.
export const HORS_SELECTION = "data-hors-selection";

/** Takes out of the selection rule those of `els` (elements written on every frame) that hold no text of their own.
 *  Pictures, canvases, videos and SVG keep it: a selected replaced element is tinted with that colour. */
export function horsSelection(els: Iterable<Element | null | undefined>) {
  for (const el of els) {
    if (!el || el.hasAttribute(HORS_SELECTION) || !(el instanceof HTMLElement)) continue;
    if (el instanceof HTMLImageElement || el instanceof HTMLCanvasElement || el instanceof HTMLVideoElement) continue;
    if (sansTexte(el)) el.setAttribute(HORS_SELECTION, "");
  }
}

/** No text node but white space, and no inline child: white space between inline children is drawn, and selected. */
function sansTexte(el: HTMLElement) {
  for (const n of Array.from(el.childNodes)) {
    if (n.nodeType === Node.TEXT_NODE) { if (n.textContent?.trim()) return false; }
    else if (n instanceof Element && getComputedStyle(n).display.startsWith("inline")) return false;
  }
  return true;
}
