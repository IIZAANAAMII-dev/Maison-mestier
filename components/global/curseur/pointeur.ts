// « Le curseur » (Papier & Encre): an ink point and a fine ring, for fine pointers only. Owner: curseur.
//
//   repos      the point (7 px of ink, exactly under the pointer) and a fine ring that follows it softly
//   action     over a link, a button, a control: the ring opens around the point and takes the house tint
//   texte      over running text: the point thins into a caret sized to the line, the ring withdraws
//   etiquette  over an element that declares data-cursor-label="Voir": the ring becomes a pill with the word
//   cache      over a field, inside a modal dialog, outside the window: ours hides, the native cursor returns
//
// The colour follows the ground under the pointer (section roots declare data-hour / .on-dark / .on-red), never a
// blend mode: ink on paper, vergé on night and on the lacquer. One requestAnimationFrame loop that sleeps when
// everything has converged; transforms and opacity only; no layout read in the loop. Reduced motion: no trail.
// The native cursor is hidden only while ours is drawn (html[data-curseur="on"], see pointer.css).
//
// The same listener also drives what the pointer already drove before: data-magnetic (lib/motion/magnetic), the
// holographic cards (--hx/--hy/--htx/--hty) and the raking light of the embossed paper (--light-x/--light-y).
import { MQ, magnetic, onScroll } from "../../../lib/motion";

export type Etat = "repos" | "action" | "texte" | "etiquette" | "cache";
export type Sol = "clair" | "sombre" | "laque";

export type CurseurEls = {
  root: HTMLElement;
  anneau: HTMLElement;
  point: HTMLElement;
  etiquette: HTMLElement;
  texte: HTMLElement;
  trace: HTMLElement;
};

/** Where the native cursor stays: text fields (the I-beam is the tool), embedded documents. */
const CHAMPS = 'textarea, select, iframe, [contenteditable]:not([contenteditable="false"]), '
  + 'input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="submit"], [type="reset"], [type="color"], [type="file"])';
/** What answers a click. */
const ACTIONS = 'a[href], button:not(:disabled), [role="button"], [role="link"], [role="tab"], [role="menuitem"], '
  + '[role="option"], [role="switch"], [role="checkbox"], [role="radio"], summary, label, .chip, [data-cursor="action"], '
  + 'input:is([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="submit"], [type="reset"], [type="color"], [type="file"])';
/** Running text: the point becomes a caret. */
const TEXTES = 'p, li, blockquote, dd, dt, figcaption, h1, h2, h3, h4, h5, h6, td, th, address, cite, q, '
  + '.t-body, .t-lead, .t-title, .t-display, .t-hero, .t-statement, .t-caption';
/** The nearest declared ground (the menu's paper sheet and its night veil have none of their own). */
const SOLS = '[data-cursor-tone], .trait-intro, .mm-sommaire__panel, .mm-sommaire__bg, .mm-sommaire-veil, .mm-route, '
  + '.on-light, .on-dark, .on-red, [data-hour]';
/** Inside a label zone, these already say what they do: the pill steps aside. */
const MOTS = 'p, h1, h2, h3, h4, figcaption, li, dd, dt, blockquote, label, .t-body, .t-lead, .t-title, .t-caption';
const COMMANDES = 'button, [role="button"], input, textarea, select, a.pill, .pill, .link-go, .link-out';
const MAGNETS = '[data-magnetic], .pill--red, .pill--on-red, .pill--ink';
const HOLO = '[data-holo], .etude-card, .eh-card';

/** The ground an element stands on (also read by the home's chapter thread, components/trace/Fil). */
export function solOf(el: Element): Sol {
  const g = el.closest(SOLS);
  if (!g) {
    // The header and the menu have no ground of their own: they read the page's ground under the header line.
    const h = document.documentElement.getAttribute("data-hour");
    return h === "nuit" ? "sombre" : h === "laque" ? "laque" : "clair";
  }
  const forced = g.getAttribute("data-cursor-tone");
  if (forced === "sombre" || forced === "laque" || forced === "clair") return forced;
  const c = g.classList;
  if (c.contains("trait-intro") || c.contains("on-red")) return "laque";
  if (c.contains("on-dark") || c.contains("mm-sommaire-veil")) return "sombre";
  if (c.contains("on-light") || c.contains("mm-sommaire__panel") || c.contains("mm-sommaire__bg") || c.contains("mm-route")) return "clair";
  const h = g.getAttribute("data-hour");
  return h === "nuit" ? "sombre" : h === "laque" ? "laque" : "clair";
}

/**
 * The surfaces lit by the pointer: every element whose rule reads --light-x / --light-y (found once in the style
 * sheets). The light is written on them only: written on the root, an inherited custom property re-styles the whole
 * document on every frame (≈ 13 ms per frame on La Maison, measured), for a handful of embossed surfaces.
 */
/** Per style sheet (and its number of rules): the selectors of the rules that read --light-. A sheet is walked once
 *  (at idle after the cursor starts, see installPointeur), not again each time the pointer comes back into the
 *  window: the walk of every rule's text cost 21–25 ms there (6 Dec.). */
const lightSheets = new WeakMap<CSSStyleSheet, { n: number; sels: string[] }>();
function lightSelectors(sheet: CSSStyleSheet): string[] {
  let rules: CSSRuleList;
  try { rules = sheet.cssRules; } catch { return []; /* a cross-origin sheet: not ours */ }
  const have = lightSheets.get(sheet);
  if (have && have.n === rules.length) return have.sels;
  const selectors = new Set<string>();
  const add = (text: string) => {
    for (const part of text.split(",")) {
      const s = part
        .replace(/::?(before|after|backdrop|placeholder|marker|selection|first-line|first-letter)\b/g, "")
        .replace(/:(hover|focus|focus-visible|focus-within|active|checked)\b/g, "")
        .replace(/\[aria-pressed="?true"?\]/g, "")
        .trim();
      if (s) selectors.add(s);
    }
  };
  const walk = (list: CSSRuleList) => {
    for (const rule of Array.from(list)) {
      if (rule instanceof CSSStyleRule) {
        if (rule.style.cssText.includes("--light-")) add(rule.selectorText);
        if (rule.cssRules?.length) walk(rule.cssRules);
      } else if ("cssRules" in rule && (rule as CSSGroupingRule).cssRules) walk((rule as CSSGroupingRule).cssRules);
    }
  };
  walk(rules);
  const sels = Array.from(selectors);
  lightSheets.set(sheet, { n: rules.length, sels });
  return sels;
}
function lightTargets(): HTMLElement[] {
  const selectors = new Set<string>();
  for (const sheet of Array.from(document.styleSheets)) for (const s of lightSelectors(sheet)) selectors.add(s);
  const out = new Set<HTMLElement>();
  for (const s of selectors) {
    if (/^(:root|html)$/.test(s)) continue;
    try { document.querySelectorAll<HTMLElement>(s).forEach(el => out.add(el)); } catch { /* a selector the engine refuses */ }
  }
  return Array.from(out);
}

/**
 * A filled control (a pill, a solid button) carries its own ground: the point takes the ink of that fill and the
 * ring stays closed (the control's own hover already speaks). null: a control without a fill (a text link, an icon).
 * Read once per element (computed background colour), never in the frame loop.
 */
const fills = new WeakMap<Element, Sol | null>();
/** A filled control the size of a button (a pill): the point melts into it instead of sitting on its label. */
const pilules = new WeakSet<Element>();
function fillOf(el: Element): Sol | null {
  if (fills.has(el)) return fills.get(el)!;
  let out: Sol | null = null;
  const m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g);
  if (m && m.length >= 3) {
    const [r, g, b] = m.slice(0, 3).map(Number), a = m.length > 3 ? Number(m[3]) : 1;
    if (a >= 0.6) {
      const lin = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      out = L > 0.4 ? "clair" : "sombre";
      const box = el.getBoundingClientRect();   // read after the frame is drawn (drawn()): layout is clean
      if (box.height <= 64 && box.width <= 360) pilules.add(el);
    }
  }
  fills.set(el, out);
  return out;
}

/** The caret is as tall as the line it stands in (font size × 1.1, 14 to 72 px). Cached per element. */
const carets = new WeakMap<Element, number>();
function caretOf(el: Element) {
  let c = carets.get(el);
  if (c === undefined) {
    const size = parseFloat(getComputedStyle(el).fontSize) || 17;
    c = Math.max(14, Math.min(72, size * 1.1));
    carets.set(el, c);
  }
  return c;
}

export function installPointeur(els: CurseurEls) {
  const { root, anneau, point, etiquette, texte, trace } = els;
  const html = document.documentElement;
  const fine = window.matchMedia(MQ.fine);
  const reduce = window.matchMedia(MQ.reduce);
  const ac = new AbortController();
  const { signal } = ac;
  const magnets = new WeakMap<HTMLElement, () => void>();
  const offs: (() => void)[] = [];

  let enabled = false;
  let raf = 0;
  let last = 0;
  // pointer (exact), ring (eased), light (eased)
  let px = -100, py = -100, rx = -100, ry = -100, seen = false;
  let lx = -0.4, ly = -0.4, tlx = -0.4, tly = -0.4;
  let etat: Etat = "repos", sol: Sol = "clair", mot = "", caret = 20;
  // a scroll moves the page under a still pointer: what is under it is read again once, when the page has been still
  // for 150 ms (never on every frame of a scroll: a hit test there costs more than the cursor itself)
  let retest = false, scrollAt = 0, idleTimer = 0;
  const SETTLE = 150;
  function settle() {
    const left = SETTLE - (performance.now() - scrollAt);
    if (left > 4) { idleTimer = window.setTimeout(settle, left); return; }
    idleTimer = 0;
    if (!seen) return;
    retest = true;
    wake();
  }
  // holographic card under the pointer, its rect cached until the next scroll or resize
  let holo: HTMLElement | null = null, holoRect: DOMRect | null = null;
  let impression: Animation | null = null;
  // the lit surfaces (lightTargets), found at the first move and again when late content arrives; only those on
  // screen are written
  let lit: HTMLElement[] | null = null, odd = false;
  const visible = new Set<HTMLElement>();
  const paintLight = (els: Iterable<HTMLElement>) => {
    const x = lx.toFixed(3), y = ly.toFixed(3);
    for (const el of els) { el.style.setProperty("--light-x", x); el.style.setProperty("--light-y", y); }
  };
  const seer = typeof IntersectionObserver === "function" ? new IntersectionObserver(entries => {
    const arrived: HTMLElement[] = [];
    for (const e of entries) {
      const el = e.target as HTMLElement;
      if (e.isIntersecting) { visible.add(el); arrived.push(el); } else visible.delete(el);
    }
    if (arrived.length) paintLight(arrived); // a surface scrolled into view takes the current light at once
  }, { rootMargin: "120px 0px" }) : null;
  function watchLight() {
    seer?.disconnect();
    visible.clear();
    lit = lightTargets();
    if (seer) lit.forEach(el => seer.observe(el));
    else lit.forEach(el => visible.add(el));
  }

  const set = (name: string, value: string | null) => {
    if (value === null) { if (root.hasAttribute(name)) root.removeAttribute(name); }
    else if (root.getAttribute(name) !== value) root.setAttribute(name, value);
  };
  const native = (on: boolean) => {
    const want = on ? "natif" : "on";
    if (html.getAttribute("data-curseur") !== want) html.setAttribute("data-curseur", want);
  };

  function clearHolo() {
    if (!holo) return;
    holo.removeAttribute("data-holo-on");
    holo.style.setProperty("--htx", "0");
    holo.style.setProperty("--hty", "0");
    holo = null; holoRect = null;
  }
  // the card's tilt is eased by its own CSS transitions (.55 s): 30 writes a second are enough, and none while the
  // pointer rests (each write restyles the card's subtree and restarts those transitions)
  let holoAt = "";
  function paintHolo() {
    if (!holo) return;
    if (!holoRect) holoRect = holo.getBoundingClientRect();
    const r = holoRect;
    if (r.width < 2 || r.height < 2) return;
    const u = Math.max(0, Math.min(1, (px - r.left) / r.width));
    const v = Math.max(0, Math.min(1, (py - r.top) / r.height));
    const at = u.toFixed(3) + v.toFixed(3);
    if (at === holoAt && holo.hasAttribute("data-holo-on")) return;
    holoAt = at;
    holo.style.setProperty("--hx", (u * 100).toFixed(1) + "%");
    holo.style.setProperty("--hy", (v * 100).toFixed(1) + "%");
    holo.style.setProperty("--htx", ((u - 0.5) * 2).toFixed(3));
    holo.style.setProperty("--hty", ((v - 0.5) * 2).toFixed(3));
    if (!holo.hasAttribute("data-holo-on")) holo.setAttribute("data-holo-on", "");
  }

  function setEtat(next: Etat) {
    if (next === etat) return;
    etat = next;
    set("data-etat", next);
    // ours hidden over a field or in a modal dialog: the native one is drawn there by pointer.css on its own
  }

  // A control's fill and a line's size are computed style, and the re-read under a still pointer is a hit test: they
  // are read once the frame has been drawn (a message posted from requestAnimationFrame runs after it), when style
  // and layout are clean and the read costs nothing. Read at once, in the move, they forced a style pass of their
  // own (≈ 60 ms for the whole document on the first hover after the menu opened, 6 Dec.). Until then the cursor
  // keeps the state it has: the new one comes a frame later, never a wrong one in between.
  let wanted: Element | null = null, after = 0, posted = false;
  const port = typeof MessageChannel === "function" ? new MessageChannel() : null;
  function drawn() {
    after = 0; posted = false;
    if (!enabled || !seen) { wanted = null; retest = false; return; }
    let el = wanted;
    wanted = null;
    if (retest) {
      retest = false;
      el = document.elementFromPoint(px, py);
      if (!el) { resolve(null); return; }
    }
    if (!el) return;
    const action = el.closest(ACTIONS), t = el.closest(TEXTES);
    if (action) fillOf(action);
    if (t) caretOf(t);
    resolve(el);
  }
  if (port) port.port1.onmessage = drawn;
  const post = () => { if (posted) return; posted = true; if (port) port.port2.postMessage(0); else window.setTimeout(drawn, 0); };
  /** Resolve el (and the re-read, if one is asked) once this frame is drawn; inFrame: called from the frame itself. */
  function later(el: Element | null, inFrame = false) {
    wanted = el;
    if (posted) return;
    if (inFrame) { if (after) { cancelAnimationFrame(after); after = 0; } post(); }
    else if (!after) after = requestAnimationFrame(() => { after = 0; post(); });
  }

  /** What is under the pointer decides the state, the ground and the word. No layout and no style are read here. */
  function resolve(el: Element | null) {
    if (!el || !(el instanceof Element)) { wanted = null; setEtat("cache"); clearHolo(); return; }
    const modal = el.closest("dialog");
    if ((modal && modal.matches(":modal")) || el.closest(CHAMPS)) { wanted = null; setEtat("cache"); clearHolo(); return; }

    let s = solOf(el);
    let plein = false, pilule = false;

    // a declared word (the zone may be the link itself; a control or running text inside it speaks for itself)
    const zone = el.closest<HTMLElement>("[data-cursor-label]");
    const value = zone?.dataset.cursorLabel?.trim() ?? "";
    const action = el.closest(ACTIONS);
    let next: Etat;
    if (zone && value) {
      const t = el.closest(MOTS), c = el.closest(COMMANDES);
      const quiet = (t && t !== zone && zone.contains(t)) || (c && c !== zone && zone.contains(c));
      if (!quiet) {
        if (value !== mot) { mot = value; texte.textContent = value; }
        next = "etiquette";
      } else next = action ? "action" : "texte";
    } else if (action) next = "action";
    else {
      const t = el.closest(TEXTES);
      if (t) {
        const c = carets.get(t);
        if (c === undefined) { later(el); return; }
        if (Math.abs(c - caret) > 0.5) { caret = c; root.style.setProperty("--caret", c.toFixed(1)); }
        next = "texte";
      } else next = "repos";
    }
    if (next === "action" && action) {
      if (!fills.has(action)) { later(el); return; }
      const f = fills.get(action);
      if (f) { plein = true; s = f; pilule = pilules.has(action); }
    }
    wanted = null;
    if (s !== sol) { sol = s; set("data-sol", s); }
    set("data-plein", plein ? (pilule ? "pilule" : "") : null);
    setEtat(next);

    const h = el.closest<HTMLElement>(HOLO);
    if (h !== holo) { clearHolo(); holo = h; }
  }

  function wake() {
    if (!raf) { last = 0; raf = requestAnimationFrame(tick); }
  }

  function tick(t: number) {
    raf = 0;
    if (!enabled) return;
    const dt = last ? Math.min(64, t - last) : 16.7;
    last = t;
    let busy = false;

    // re-read the page under a still pointer (after a scroll has settled, a menu, a route): one hit test, once this
    // frame is drawn (drawn(), above)
    if (retest && seen) later(wanted, true);

    // the point is exact; the ring follows (τ ≈ 55 ms), or is exact too when motion is reduced
    if (reduce.matches) { rx = px; ry = py; }
    else {
      const k = 1 - Math.exp(-dt / 55);
      rx += (px - rx) * k; ry += (py - ry) * k;
      if (Math.abs(px - rx) > 0.15 || Math.abs(py - ry) > 0.15) busy = true;
      else { rx = px; ry = py; }
    }
    point.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
    const ring = `translate3d(${rx.toFixed(2)}px, ${ry.toFixed(2)}px, 0)`;
    anneau.style.transform = ring;
    etiquette.style.transform = ring;

    // the raking light of the embossed paper (--light-x/-y) and the holographic tilt, 30 times a second, on the same
    // frames: an inherited custom property re-styles the surface's whole subtree (the showcase's devices hold ≈ 340
    // elements), and both are slow, eased effects whose steps never show. The light goes to surfaces on screen only.
    odd = !odd;
    if (Math.abs(tlx - lx) > 0.004 || Math.abs(tly - ly) > 0.004) {
      busy = true;
      if (odd) {
        const k = reduce.matches ? 1 : 1 - Math.exp(-(dt * 2) / 160);
        lx += (tlx - lx) * k; ly += (tly - ly) * k;
        if (!lit) watchLight();
        paintLight(visible);
      }
    }
    if (holo) { if (odd) paintHolo(); else busy = true; }
    if (busy) wake();
  }

  function onMove(e: PointerEvent) {
    if (e.pointerType !== "mouse") { hide(true); return; }
    px = e.clientX; py = e.clientY;
    if (!seen) {
      seen = true; rx = px; ry = py;
      set("data-vu", "");
    }
    native(false);
    tlx = (px / Math.max(1, innerWidth)) * 2 - 1;
    tly = (py / Math.max(1, innerHeight)) * 2 - 1;
    const target = e.target as Element | null;
    // resolve on every move: a zone may change its word while the pointer rests on it (the galleries do)
    resolve(target);
    const magnet = target?.closest?.<HTMLElement>(MAGNETS);
    if (magnet && !magnets.has(magnet)) {
      const strength = parseFloat(magnet.dataset.magnetic || "");
      const off = magnetic(magnet, Number.isFinite(strength) && strength > 0 ? Math.min(strength, 0.3) : 0.22);
      magnets.set(magnet, off);
      offs.push(off);
    }
    wake();
  }

  /** Out of the window, or a finger: nothing of ours stays on screen. */
  function hide(touch: boolean) {
    seen = false;
    wanted = null;
    lit = null;
    set("data-vu", null);
    clearHolo();
    if (touch) html.setAttribute("data-curseur", "natif");
  }

  function onDown(e: PointerEvent) {
    if (e.pointerType !== "mouse") { hide(true); return; }
    if (e.button !== 0) return;
    set("data-presse", "");
    // the impression: a ring of ink that spreads once where the click lands (not in reduced motion, not on fields)
    const ink = trace.firstElementChild as HTMLElement | null;
    if (ink && !reduce.matches && etat !== "cache" && typeof ink.animate === "function") {
      trace.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
      impression?.cancel();
      impression = ink.animate(
        [{ opacity: 0.55, transform: "scale(.35)" }, { opacity: 0, transform: "scale(1.5)" }],
        { duration: 500, easing: "cubic-bezier(.16, 1, .3, 1)" },
      );
    }
  }
  function onUp() { set("data-presse", null); }

  function enable() {
    if (enabled) return;
    enabled = true;
    set("data-etat", etat);
    set("data-sol", sol);
    document.addEventListener("pointermove", onMove, { passive: true, signal });
    document.addEventListener("pointerdown", onDown, { passive: true, signal });
    document.addEventListener("pointerup", onUp, { passive: true, signal });
    document.addEventListener("pointercancel", onUp, { passive: true, signal });
    html.addEventListener("pointerleave", () => hide(false), { signal });
    window.addEventListener("blur", () => { onUp(); hide(false); }, { signal });
    document.addEventListener("visibilitychange", () => { if (document.hidden) hide(false); }, { signal });
    // menus, dialogs and routes change what is under a still pointer
    const again = () => { if (seen) { retest = true; wake(); } };
    ["mm:modal", "mm:menu", "mm:route-start", "mm:curtain-cover", "mm:curtain-done", "resize"].forEach(n => window.addEventListener(n, again, { signal }));
    window.addEventListener("resize", () => { holoRect = null; }, { passive: true, signal });
    window.addEventListener("mm:reveals", () => { lit = null; }, { signal });
    const unsub = onScroll(() => {
      holoRect = null;
      if (!seen) return;
      scrollAt = performance.now();
      if (!idleTimer) idleTimer = window.setTimeout(settle, SETTLE);
    });
    offs.push(unsub);
    // The style sheets are read for the lit surfaces at idle, a sheet at a time, before the pointer needs them
    // (lightSelectors keeps what it found): the first move no longer walks every rule.
    const w = window as Window & { requestIdleCallback?: (cb: (d: IdleDeadline) => void, o?: { timeout: number }) => number };
    const prescan = (d: IdleDeadline) => {
      if (!enabled) return;
      for (const sheet of Array.from(document.styleSheets)) {
        if (!d.didTimeout && d.timeRemaining() < 3) { w.requestIdleCallback?.(prescan, { timeout: 4000 }); return; }
        lightSelectors(sheet);
      }
    };
    w.requestIdleCallback?.(prescan, { timeout: 4000 });
  }
  function disable() {
    enabled = false;
    cancelAnimationFrame(raf); raf = 0;
    if (after) { cancelAnimationFrame(after); after = 0; }
    window.clearTimeout(idleTimer); idleTimer = 0;
    hide(false);
    html.removeAttribute("data-curseur");
  }

  const onChange = () => { if (fine.matches) enable(); else disable(); };
  if (fine.matches) enable();
  fine.addEventListener("change", onChange);

  return () => {
    ac.abort();
    fine.removeEventListener("change", onChange);
    disable();
    seer?.disconnect();
    visible.clear();
    offs.forEach(fn => fn());
    offs.length = 0;
  };
}
