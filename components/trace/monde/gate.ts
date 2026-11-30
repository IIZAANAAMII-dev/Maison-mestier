// « Le monde », the gate (direction §9.13.7, §9.15). Light: no three here, so the home can decide before it loads the
// world whether it runs the WebGL world or the plate film. Everything heavy is in ./monde.ts (one lazy import).
//
//   html[data-monde] = off       plates from the start (a gate failed, or ?monde=0)
//                     loading    the world is being created (the plates hold the screen meanwhile)
//                     on         the world draws
//                     fallback   the world gave up (lost context, an error, slow frames, data late): plates
//   window event « mm:monde » { state, reason } on every change.
//
// Gates (§9.13.7): WebGL2, deviceMemory > 2, no saveData, no reduced motion. ?monde=0 forces the plate film,
// ?monde=1 forces the world (it skips the memory and saveData gates and the slow-frame fallback, never the reduced
// motion one: reduced motion is always the designed stills).

export type MondeState = "off" | "loading" | "on" | "fallback";
export type MondeReason =
  | "flag" | "reduced-motion" | "no-webgl2" | "memory" | "save-data" | "small-screen"
  | "context-lost" | "error" | "slow" | "data-late" | null;

type Nav = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

let state: MondeState | null = null;
let reason: MondeReason = null;

/** ?monde=0 or ?monde=1, else null. */
export function mondeFlag(): "0" | "1" | null {
  if (typeof location === "undefined") return null;
  const v = new URLSearchParams(location.search).get("monde");
  return v === "0" || v === "1" ? v : null;
}

/** ?monde=1: the world is forced (QA, the client's comparison). */
export const mondeForced = () => mondeFlag() === "1";

/** Whether this visit may run the world. Cheap, synchronous, no WebGL context (the context itself is tested when the
 *  world is created: a browser that refuses it falls back there). */
export function mondeCapable(): { ok: boolean; reason: MondeReason } {
  if (typeof window === "undefined") return { ok: false, reason: "error" };
  const flag = mondeFlag();
  if (flag === "0") return { ok: false, reason: "flag" };
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return { ok: false, reason: "reduced-motion" };
  if (typeof (window as Window & { WebGL2RenderingContext?: unknown }).WebGL2RenderingContext === "undefined") return { ok: false, reason: "no-webgl2" };
  if (flag === "1") return { ok: true, reason: null };
  const nav = navigator as Nav;
  if ((nav.deviceMemory ?? 8) <= 2) return { ok: false, reason: "memory" };
  if (nav.connection?.saveData) return { ok: false, reason: "save-data" };
  return { ok: true, reason: null };
}

export const getMondeState = () => state;
export const getMondeReason = () => reason;
/** True once the world has been refused or has given up: every stage shows its plates. */
export const isMondeFallback = () => state === "off" || state === "fallback";

/** Sets the state (on <html> and as « mm:monde »). A fallback is final for the visit. */
export function setMondeState(next: MondeState, why: MondeReason = null) {
  if (state === next || (state === "fallback" && next !== "fallback")) return;
  state = next;
  reason = why;
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-monde", next);
  window.dispatchEvent(new CustomEvent("mm:monde", { detail: { state: next, reason: why } }));
}

/** The world has retired (its last stage was released: the home was left by a client-side route). The next visit of
 *  the home decides again; a fallback stays final for the visit. */
export function resetMondeState() {
  if (state === "fallback" || state === null) return;
  state = null;
  reason = null;
  if (typeof document !== "undefined") document.documentElement.removeAttribute("data-monde");
}

/** Calls `fn` on every state change (and once now when a state is set). Returns the unsubscribe. */
export function onMondeState(fn: (s: MondeState, why: MondeReason) => void): () => void {
  const h = (e: Event) => { const d = (e as CustomEvent<{ state: MondeState; reason: MondeReason }>).detail; fn(d.state, d.reason); };
  window.addEventListener("mm:monde", h);
  if (state) fn(state, reason);
  return () => window.removeEventListener("mm:monde", h);
}
