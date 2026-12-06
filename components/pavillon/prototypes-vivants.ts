/*
 * « Les prototypes vivants » (owner: ateliers, 6 Dec. 2026, night: the user chose « Prototypes Maison », animated,
 * no client, no name). On the Digital atelier page (#prototypes), the chosen prototype acts out the first post of its
 * journey, the way its visitor would:
 *   - the boutique: the client picks the Cachet finish and a quantity of two, then adds the coffret to the cart; the
 *     toast says both back (« La commande doit conserver les deux »);
 *   - the site vitrine: the visitor opens the Salons atelier, then asks for a meeting; the request carries the atelier;
 *   - the application: the client validates the version waiting for them; one deadline less.
 * A pointer acts in the browser, a fingertip on the phone a breath later (the same page on both). The states are tokens
 * on the shown screen (data-demo="finish qty added toast", read by digital-showcase.css), the page's own scroll a
 * variable (--demo-y): this file only moves the hand and sets them, no layout read per frame.
 *
 * DigitalShowcase plays it while the frames are in view, the tab visible and no real pointer over them; three rounds,
 * then the prototype stays in its last state (no endless loop beside the reading). Never with prefers-reduced-motion.
 * The frames are aria-hidden: nothing here is read or focusable.
 *
 * « La caméra » (7 Dec. 2026, the jury: a 1280-unit page in a 535 px browser prints its text at 6 px, the toast at 5):
 * in the browser (tablets and desktops, digital-showcase.css --ds-cam), the screen moves in on what the hand does, then
 * on what the page says back, as a screen recording would, and steps back to the whole page before the hand leaves.
 * Its zoom reads the toast's small line at about 11 px (×2.1 in a 535 px browser, less in a wider one, never past
 * ×2.2). A transform of the shown screen only (--cam-x, --cam-y, --cam-k): the page's layout and units never change,
 * the hand lives inside it, so every place below is measured in the screen's own (unzoomed) pixels.
 */
import type { Mode } from "./DigitalShowcase";

type Act =
  | readonly ["show" | "hide" | "tap"]
  | readonly ["wait", number]
  | readonly ["add" | "drop", string]
  /** selector, where in its box (x, y fractions), how long the hand travels (ms) */
  | readonly ["move", string, number, number, number]
  /** brings the selector to this fraction of the screen's height (null: back to the top of the page) */
  | readonly ["scroll", string | null, number]
  /** the camera frames the selector (null: the whole page again) in this many ms; a hand without a camera skips it */
  | readonly ["cam", string | null, number];

/** The page's own scroll takes this long (digital-showcase.css: [data-demo-y]). */
const SCROLL_MS = 1100;
/** The camera's zoom: the toast's small line (12.5 units) read at this size, never past CAM_MAX, none under CAM_MIN. */
const CAM_TEXT = 11, CAM_MAX = 2.2, CAM_MIN = 1.15;

const SCRIPTS: Record<Mode, readonly Act[]> = {
  store: [
    ["show"], ["cam", ".ds-store__info", 1300], ["wait", 640],
    ["move", ".ds-store__swatches i:nth-child(2)", 0.5, 0.55, 980], ["tap"], ["add", "finish"], ["wait", 560],
    ["move", ".ds-qty > i:last-child", 0.5, 0.55, 760], ["tap"], ["add", "qty"], ["wait", 520],
    ["move", ".ds-store__buy .ds-cta", 0.4, 0.58, 860], ["tap"], ["add", "added"], ["wait", 280],
    ["cam", ".ds-toast", 950], ["wait", 260], ["add", "toast"],
    ["wait", 2700], ["drop", "toast"], ["cam", null, 1200], ["wait", 1100], ["hide"],
  ],
  site: [
    ["show"], ["wait", 320],
    ["scroll", ".ds-cards", 0.24], ["wait", SCROLL_MS + 60],
    ["cam", ".ds-cards figure:first-child", 1200], ["wait", 320],
    ["move", ".ds-cards figure:first-child img", 0.56, 0.6, 980], ["add", "hover"], ["wait", 560], ["tap"], ["add", "choice"], ["wait", 760],
    ["drop", "hover"], ["scroll", ".ds-band", 0.46], ["wait", SCROLL_MS + 60],
    ["cam", ".ds-band .ds-cta", 1000], ["wait", 240],
    ["move", ".ds-band .ds-cta", 0.42, 0.58, 920], ["tap"], ["wait", 240],
    ["cam", ".ds-toast", 950], ["wait", 260], ["add", "toast"],
    ["wait", 2700], ["drop", "toast"], ["cam", null, 1200], ["wait", 1100], ["hide"],
  ],
  app: [
    ["show"], ["cam", ".ds-app__list > div:nth-child(2) em", 1300], ["wait", 640],
    ["move", ".ds-app__list > div:nth-child(2) em", 0.5, 0.58, 1040], ["tap"], ["add", "valid"], ["wait", 320],
    ["cam", ".ds-toast", 950], ["wait", 260], ["add", "toast"],
    ["wait", 2900], ["drop", "toast"], ["cam", null, 1200], ["wait", 1100], ["hide"],
  ],
};

/** `cam`: the camera's zoom for this screen (0: no camera, the phone and every frame on a phone). */
type Hand = { screen: HTMLElement; ghost: HTMLElement; kind: "pointer" | "tap"; lag: number; cam: number };

/** The camera's present scale (mid-move too): the screen's own pixels are its box's pixels divided by it. */
function zoomOf(screen: HTMLElement) {
  const t = getComputedStyle(screen).transform;
  return t && t !== "none" ? new DOMMatrixReadOnly(t).a || 1 : 1;
}

/** An element's box in the screen's own pixels (as laid out, the page's scroll included, the camera taken out). */
function boxIn(screen: HTMLElement, el: Element) {
  const k = zoomOf(screen), s = screen.getBoundingClientRect(), r = el.getBoundingClientRect();
  return { x: (r.left - s.left) / k, y: (r.top - s.top) / k, w: r.width / k, h: r.height / k };
}

function camera(screen: HTMLElement, x: number, y: number, k: number, ms: number) {
  const st = screen.style;
  st.setProperty("--cam-d", ms + "ms");
  st.setProperty("--cam-x", x.toFixed(1) + "px");
  st.setProperty("--cam-y", y.toFixed(1) + "px");
  st.setProperty("--cam-k", k.toFixed(3));
  screen.dataset.cam = "";
}

/** A pause that the stop (route change, leaving the view, a real pointer) cuts short: the round unwinds. */
function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) { reject(signal.reason); return; }
    const done = () => { signal.removeEventListener("abort", cut); resolve(); };
    const cut = () => { window.clearTimeout(timer); reject(signal.reason); };
    const timer = window.setTimeout(done, ms);
    signal.addEventListener("abort", cut, { once: true });
  });
}

function setToken(screen: HTMLElement, token: string, on: boolean) {
  const set = new Set((screen.dataset.demo ?? "").split(" ").filter(Boolean));
  if (on) set.add(token); else set.delete(token);
  if (set.size) screen.dataset.demo = [...set].join(" ");
  else delete screen.dataset.demo;
}

/** The hand's place, in px from the screen's top left: x and y ease apart (CSS), so a move draws a soft arc. */
function place(hand: Hand, x: number, y: number, ms: number) {
  const g = hand.ghost.style;
  g.setProperty("--gd", ms + "ms");
  g.setProperty("--gx", x.toFixed(1) + "px");
  g.setProperty("--gy", y.toFixed(1) + "px");
}

async function act(hand: Hand, a: Act, signal: AbortSignal) {
  const { screen, ghost } = hand;
  switch (a[0]) {
    case "wait": return sleep(a[1], signal);
    case "show": {
      // the pointer comes in from the lower right of the page; a fingertip only shows when it lands
      place(hand, screen.clientWidth * 0.8, screen.clientHeight * 0.92, 0);
      ghost.dataset.on = "";
      return;
    }
    case "hide": delete ghost.dataset.on; return;
    case "add": setToken(screen, a[1], true); return;
    case "drop": setToken(screen, a[1], false); return;
    case "move": {
      const el = screen.querySelector<HTMLElement>(a[1]);
      if (!el) return;
      const b = boxIn(screen, el);
      const x = b.x + b.w * a[2], y = b.y + b.h * a[3];
      if (hand.kind === "pointer") { place(hand, x, y, a[4]); return sleep(a[4], signal); }
      place(hand, x, y, 0); // a fingertip does not slide on the glass: it lands where it means to
      return sleep(a[4] * 0.8, signal);
    }
    case "tap": {
      const ease = "cubic-bezier(.2,.7,.2,1)";
      ghost.querySelector(".ds-ghost__ring")?.animate(
        [{ opacity: 0.6, transform: "scale(.2)" }, { opacity: 0, transform: "scale(1)" }], { duration: 640, easing: ease });
      if (hand.kind === "pointer") ghost.querySelector("svg")?.animate(
        [{ transform: "scale(1)" }, { transform: "scale(.8)" }, { transform: "scale(1)" }], { duration: 300, easing: "cubic-bezier(.3,.7,.3,1)" });
      else ghost.querySelector(".ds-ghost__dot")?.animate(
        [{ opacity: 0, transform: "scale(.5)" }, { opacity: 1, transform: "scale(1)", offset: 0.3 }, { opacity: 0, transform: "scale(.9)" }],
        { duration: 720, easing: "ease-out" });
      return;
    }
    case "scroll": {
      const page = screen.querySelector<HTMLElement>(".ds-page");
      if (!page) return;
      let y = 0;
      if (a[1]) {
        const el = screen.querySelector<HTMLElement>(a[1]);
        if (!el) return;
        const now = parseFloat(screen.style.getPropertyValue("--demo-y")) || 0;
        y = Math.max(0, Math.min(now + boxIn(screen, el).y - screen.clientHeight * a[2], page.offsetHeight - screen.clientHeight));
      }
      screen.style.setProperty("--demo-y", Math.round(y) + "px");
      screen.dataset.demoY = "";
      return;
    }
    case "cam": {
      if (!hand.cam) return;
      const W = screen.clientWidth, H = screen.clientHeight;
      if (!a[1]) { camera(screen, 0, 0, 1, a[2]); return; }
      const el = screen.querySelector<HTMLElement>(a[1]);
      if (!el) return;
      // the whole part in view with a tenth of the view around it, centred, the page always filling the frame
      const b = boxIn(screen, el);
      const k = Math.max(1, Math.min(hand.cam, (W * 0.9) / b.w, (H * 0.9) / b.h));
      const x = Math.min(0, Math.max(W - k * W, W / 2 - k * (b.x + b.w / 2)));
      const y = Math.min(0, Math.max(H - k * H, H / 2 - k * (b.y + b.h / 2)));
      camera(screen, x, y, k, a[2]);
      return;
    }
  }
}

/** Plays the prototype shown in `stage` (its browser and its phone, the ones displayed). Rejects when stopped. */
export async function playPrototype(stage: HTMLElement, mode: Mode, signal: AbortSignal) {
  const hands: Hand[] = [];
  for (const [frame, kind, lag] of [[".ds-browser__screen", "pointer", 0], [".ds-phone__screen", "tap", 280]] as const) {
    const screen = stage.querySelector<HTMLElement>(frame + " > .ds-screen[data-on]");
    const ghost = screen?.querySelector<HTMLElement>(".ds-ghost");
    // (on phones the browser is not displayed: its screen has no box)
    if (!screen || !ghost || screen.getBoundingClientRect().width <= 0) continue;
    // the camera's zoom, from the page's unit in this frame (a 1280-unit page): the toast's small line at CAM_TEXT px
    const zoom = Math.min(CAM_MAX, CAM_TEXT / (12.5 * screen.clientWidth / 1280));
    const cam = getComputedStyle(screen).getPropertyValue("--ds-cam").trim() === "1" && zoom >= CAM_MIN ? zoom : 0;
    hands.push({ screen, ghost, kind, lag, cam });
  }
  if (!hands.length) return;
  const script = SCRIPTS[mode];
  for (let round = 0; round < 3; round++) {
    await Promise.all(hands.map(async hand => {
      if (hand.lag) await sleep(hand.lag, signal);
      for (const a of script) await act(hand, a, signal);
    }));
    if (round === 2) return; // the prototype keeps its last state
    await sleep(900, signal);
    for (const { screen } of hands) {
      delete screen.dataset.demo;
      if (screen.dataset.demoY !== undefined) screen.style.setProperty("--demo-y", "0px");
    }
    await sleep(SCROLL_MS + 700, signal);
  }
}

/** Every screen of the stage back to the still prototype (the page eases back to its top, the camera to the whole page). */
export function clearPrototypes(stage: HTMLElement) {
  stage.querySelectorAll<HTMLElement>(".ds-screen").forEach(screen => {
    delete screen.dataset.demo;
    delete screen.dataset.demoY;
    screen.style.removeProperty("--demo-y");
    if (screen.dataset.cam !== undefined) camera(screen, 0, 0, 1, 700);
  });
  stage.querySelectorAll<HTMLElement>(".ds-ghost").forEach(ghost => { delete ghost.dataset.on; });
}
