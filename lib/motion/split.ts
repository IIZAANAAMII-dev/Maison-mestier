// A tiny text splitter (no paid plugin). It keeps inline markup such as <i>, <em>,
// <a>, <br>: only text nodes are cut, so the serif italic accents survive.
//
// Every word becomes:  <span class="mm-w" data-line="n"><span class="mm-wi">word</span></span>
// .mm-w is an inline-block mask (overflow: clip), .mm-wi is what you animate.
// Animating .mm-wi with yPercent: 110 -> 0 and a stagger grouped by data-line looks
// exactly like a line mask reveal, yet never breaks nesting or re-flows on resize.
// With { chars: true } each word's inner also gets <span class="mm-c"> per letter.

export type Split = {
  /** Outer word masks. */
  words: HTMLElement[];
  /** Inner word spans (animate these). */
  inners: HTMLElement[];
  /** Letter spans when chars: true. */
  chars: HTMLElement[];
  /** Inner spans grouped by visual line (recomputed by measureLines()). */
  lines: HTMLElement[][];
  /** Re-measure line grouping (after a resize or font load). */
  measureLines: () => HTMLElement[][];
  /** Restore the original markup. */
  revert: () => void;
};

const SKIP = new Set(["SCRIPT", "STYLE", "SVG", "IMG", "PICTURE", "VIDEO", "CANVAS", "BR"]);

export function splitText(root: HTMLElement, { chars = false }: { chars?: boolean } = {}): Split {
  const existing = (root as HTMLElement & { __mmSplit?: Split }).__mmSplit;
  if (existing) return existing;
  const original = root.innerHTML;
  const words: HTMLElement[] = [];
  const inners: HTMLElement[] = [];
  const letters: HTMLElement[] = [];

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      let parent = node.parentElement;
      while (parent && parent !== root) {
        if (SKIP.has(parent.tagName) || parent.hasAttribute("data-split-skip")) return NodeFilter.FILTER_REJECT;
        parent = parent.parentElement;
      }
      return node.nodeValue && node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });
  const texts: Text[] = [];
  while (walker.nextNode()) texts.push(walker.currentNode as Text);

  for (const text of texts) {
    // Only breakable spaces separate words: \s would also take the no-break spaces (U+00A0, U+202F) and let
    // « projet ? » break before its « ? ». A no-break space stays inside the word it glues.
    const parts = (text.nodeValue || "").split(/([ \t\n\r\f]+)/);
    const fragment = document.createDocumentFragment();
    for (const part of parts) {
      if (!part) continue;
      if (/^[ \t\n\r\f]+$/.test(part)) {
        fragment.append(document.createTextNode(part));
        continue;
      }
      const outer = document.createElement("span");
      outer.className = "mm-w";
      const inner = document.createElement("span");
      inner.className = "mm-wi";
      if (chars) {
        for (const letter of Array.from(part)) {
          const c = document.createElement("span");
          c.className = "mm-c";
          c.textContent = letter;
          inner.append(c);
          letters.push(c);
        }
      } else {
        inner.textContent = part;
      }
      outer.append(inner);
      fragment.append(outer);
      words.push(outer);
      inners.push(inner);
    }
    text.replaceWith(fragment);
  }
  if (chars && !root.hasAttribute("aria-label")) {
    root.setAttribute("aria-label", root.textContent?.replace(/\s+/g, " ").trim() || "");
    root.setAttribute("data-mm-aria", "");
    words.forEach(w => w.setAttribute("aria-hidden", "true"));
  }
  root.setAttribute("data-split", "");

  let lines: HTMLElement[][] = [];
  const measureLines = () => {
    lines = [];
    let top = Number.NaN;
    words.forEach((word, i) => {
      const t = Math.round(word.offsetTop);
      if (Number.isNaN(top) || Math.abs(t - top) > 4) {
        lines.push([]);
        top = t;
      }
      word.dataset.line = String(lines.length - 1);
      lines[lines.length - 1].push(inners[i]);
    });
    return lines;
  };
  measureLines();

  const split: Split = {
    words, inners, chars: letters,
    get lines() { return lines; },
    measureLines,
    revert() {
      root.innerHTML = original;
      root.removeAttribute("data-split");
      if (root.hasAttribute("data-mm-aria")) {
        root.removeAttribute("aria-label");
        root.removeAttribute("data-mm-aria");
      }
      delete (root as HTMLElement & { __mmSplit?: Split }).__mmSplit;
    },
  };
  (root as HTMLElement & { __mmSplit?: Split }).__mmSplit = split;
  return split;
}

/** Per-inner delay so words on the same line move together (line-mask look). */
export function lineDelays(split: Split, stagger: number) {
  const index = new Map<HTMLElement, number>();
  split.lines.forEach((line, i) => line.forEach(el => index.set(el, i)));
  return (i: number) => (index.get(split.inners[i]) ?? 0) * stagger;
}
