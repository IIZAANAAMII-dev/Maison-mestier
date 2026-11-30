// Shared state of the film between pages (direction §5.3, « le régisseur »).
// The régisseur (components/global/PageTransition) drives it; everyone else listens. Owner: chrome.
//
//   html[data-curtain] = "boot" | "cover" | "lift"   while a route covers the page (absent at rest)
//   html[data-vt]      = "shared" | "retour" | "door" | "fade" while a View Transition runs
//   html[data-route]   = the running kind (panel, menu, shared, retour, door, fade, veil)
//   html[data-intro]   = "playing" | "aperture" | "done" (absent = no intro on this document)
//   html[data-modal]   set while a native modal dialog is open (markModal)
//   html[data-menu-open] set while « Le sommaire » is open
//
// Events on window:
//   mm:route-start { href, kind, direction } → mm:curtain-cover { href, kind } → mm:curtain-lift { kind, duration }
//   → mm:curtain-done { kind }; mm:cut { to }; mm:ready { page } (a destination’s first meaningful frame, R7);
//   mm:navigate { href, transition? } (ask the régisseur to route without a click, e.g. a door at full bleed).

/** One line to revert the home to hard loads if a pin defect shows up on a soft return. */
export const HOME_SOFT = true;

/**
 * v4 kinds (direction §5.3):
 *   panel   V03 rounded panel (R6 cahier, R7 laboratoire and repérages, R8 404, every route without a shared image)
 *   menu    R4: the menu sheet is the cover
 *   shared  R1 / R2: V01 + V02 (the image becomes the cover, the page recedes, the next one rises)
 *   retour  R5: V02 mirrored (the page slides down as a sheet, the home scales up from .94)
 *   door    R3: the « suivant » door at full bleed, a .25 s fade-through
 *   fade    reduced motion: a .3 s crossfade
 *   veil    R9: back / forward, a .45 s veil of the destination ground
 * Deprecated v3 names stay in the type so old call sites compile: curtain → panel, feuillet → door, poste → retour.
 */
export type RouteKind =
  | "panel" | "menu" | "shared" | "retour" | "door" | "fade" | "veil" | "boot" | "cut" | "none"
  | "curtain" | "feuillet" | "poste";
export type RouteDirection = 1 | -1;

const html = () => (typeof document === "undefined" ? null : document.documentElement);

export function emit<T>(name: string, detail?: T) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

/** True while a route cover, a View Transition or a boot cover is on screen. */
export function isRouteRunning() {
  const h = html();
  return Boolean(h && (h.hasAttribute("data-curtain") || h.hasAttribute("data-vt") || h.hasAttribute("data-route")));
}

/** Resolves at the next mm:curtain-done, or immediately when nothing is running. */
export function whenRouteSettled(): Promise<{ kind: string }> {
  if (typeof window === "undefined" || !isRouteRunning()) return Promise.resolve({ kind: "none" });
  return new Promise(resolve => {
    const done = (event: Event) => resolve({ kind: (event as CustomEvent<{ kind?: string }>).detail?.kind ?? "panel" });
    window.addEventListener("mm:curtain-done", done, { once: true });
  });
}

/** Resolves when the intro has handed over (mm:intro-done), or now when no intro runs on this document. */
export function whenIntroDone(): Promise<void> {
  const h = html();
  if (!h) return Promise.resolve();
  const state = h.getAttribute("data-intro");
  if (!state || state === "done") return Promise.resolve();
  return new Promise(resolve => {
    const finish = () => { window.clearTimeout(safety); resolve(); };
    window.addEventListener("mm:intro-done", finish, { once: true });
    // The intro guarantees mm:intro-done by 4.5 s; never wait forever.
    const safety = window.setTimeout(finish, 6000);
  });
}

let modals = 0;
/**
 * Call with true right after dialog.showModal(), false after it closes. Counted.
 * While set (html[data-modal]): the cursor label hides, the toaster renders inside the open dialog,
 * the menu closes if it was open.
 */
export function markModal(open: boolean) {
  const h = html();
  if (!h) return;
  modals = Math.max(0, modals + (open ? 1 : -1));
  h.toggleAttribute("data-modal", modals > 0);
  emit("mm:modal", { open: modals > 0 });
}

/** The header’s text tone: « light » = on-red / on-dark text, « dark » = ink (direction §4.8). */
export type HeaderTone = "light" | "dark";
/** The ground under the header, which picks its glass: jour → glass-thin, nuit → glass-dark, laque → glass-red. */
export type HeaderGround = "jour" | "nuit" | "laque";

let forcedTone: HeaderTone | null = null;
let forcedGround: HeaderGround | null = null;

/** §4.0.4: a scrub forces the header tone on the exact frame; null hands it back to the watcher. */
export function forceHeaderTone(tone: HeaderTone | null) {
  if (tone === forcedTone) return;
  forcedTone = tone;
  emit("mm:header-tone", { tone, ground: forcedGround });
}
export const getForcedHeaderTone = () => forcedTone;

/**
 * Force the ground the header sits on (tone and glass together), e.g. while a route panel or a full-bleed
 * moment covers the page. Wins over forceHeaderTone. null hands it back.
 */
export function forceHeaderGround(ground: HeaderGround | null) {
  if (ground === forcedGround) return;
  forcedGround = ground;
  emit("mm:header-tone", { tone: forcedTone, ground });
}
export const getForcedHeaderGround = () => forcedGround;

/** Page depth: "/" is 0, every other page 1. */
export function pageDepth(pathname: string, basePath = "") {
  const route = pathname.slice(basePath.length).replace(/\/+$/, "");
  return route === "" ? 0 : 1;
}

/**
 * Ask the régisseur to route without a click (R3: a « suivant » door calls it when it reaches full bleed).
 * transition: "door" (default for doors), "panel", "retour", "fade", "hard". Same rules as a link otherwise.
 */
export function navigate(href: string, options: { transition?: "door" | "panel" | "retour" | "fade" | "hard" | "auto" } = {}) {
  emit("mm:navigate", { href, transition: options.transition ?? "auto" });
}

/** A destination says its first meaningful frame is painted (the laboratoire after its first 3D frame, R7). */
export function signalReady(page: string) {
  emit("mm:ready", { page });
}
