// « Les barres de cinéma » (direction §9.18) and the acts of the home's film (§9.16): the shared state.
// Owner: the cinematographer pass (components/trace/passages). No DOM here except the event; CinemaBars.tsx draws.
//
// A film sequence asks for the letterbox with cinema(id, { on, act, progress }): `on` is the amount 0 → 1, scrubbed by
// the scroll at the sequence's two boundaries (so the bars never pop); `act` is the intertitle shown on the bottom
// bar (the film's credit line); `progress` the act's hairline, 0 → 1; `link` an optional real link on the right of
// the credit line (« Aller aux ateliers »). cinema(id, null) withdraws the request. Several sequences may ask at once:
// the strongest wins. Every change is sent as the window event « mm:cinema » { id, on, act, progress, link, level }.
//
// The header: while the bars are in, the capsules float on the top bar, so the header reads the night; otherwise it
// follows whoever forced a ground (the stand film does, frame by frame) or the light watcher. One arbiter, here:
// headerGround(id, ground) replaces a direct forceHeaderGround() for the home's scenes.
import { emit, forceHeaderGround, type HeaderGround } from "../../../lib/motion";

import type { CinemaAct } from "./actes";
export type CinemaLink = { href: string; label: string };
/** `slit` (« L'horizon », the passage from « Nos essentiels » into the night): the two bars close toward the line
 *  `slitY` (viewport px) by `slit` 0 → 1, until only a slit of light is left on it, then reopen from it. */
export type CinemaRequest = { on: number; act?: CinemaAct | null; progress?: number; link?: CinemaLink | null; slit?: number; slitY?: number };
export type CinemaDetail = CinemaRequest & { id: string; level: number };

export { ACTES } from "./actes";
export type { CinemaAct };

const requests = new Map<string, CinemaRequest>();
const grounds = new Map<string, HeaderGround>();
let level = 0;
let forced: HeaderGround | null = null;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function syncHeader() {
  let want: HeaderGround | null = null;
  if (level > 0.4) want = "nuit";                         // (the eased top bar then reaches the capsules)
  else for (const g of grounds.values()) want = g;       // the last scene that asked
  if (want === forced) return;
  forced = want;
  forceHeaderGround(want);
}

/** Ask for (or withdraw, with null) the letterbox of a film sequence. Cheap to call on every frame. */
export function cinema(id: string, request: CinemaRequest | null) {
  const prev = requests.get(id);
  if (!request || request.on <= 0.0005) {
    if (!prev) return;
    requests.delete(id);
  } else {
    const on = clamp01(request.on), progress = clamp01(request.progress ?? 0);
    const slit = clamp01(request.slit ?? 0), slitY = request.slitY ?? 0;
    if (prev && Math.abs(prev.on - on) < 0.002 && Math.abs((prev.progress ?? 0) - progress) < 0.002 && prev.act?.n === request.act?.n && prev.link?.href === request.link?.href
      && Math.abs((prev.slit ?? 0) - slit) < 0.0005 && Math.abs((prev.slitY ?? 0) - slitY) < 0.25) return;
    requests.set(id, { on, act: request.act ?? null, progress, link: request.link ?? null, slit, slitY });
  }
  let top: (CinemaRequest & { id: string }) | null = null;
  for (const [k, r] of requests) if (!top || r.on > top.on) top = { id: k, ...r };
  level = top?.on ?? 0;
  syncHeader();
  emit<CinemaDetail>("mm:cinema", { id: top?.id ?? id, on: level, act: top?.act ?? null, progress: top?.progress ?? 0, link: top?.link ?? null, level, slit: top?.slit ?? 0, slitY: top?.slitY ?? 0 });
}

/** The amount of letterbox asked for right now (0 → 1), before the bars' own easing. */
export const cinemaLevel = () => level;

/** A scene's header ground (the stand film's, frame by frame); null hands it back. The bars win while they are in. */
export function headerGround(id: string, ground: HeaderGround | null) {
  if (ground) { if (grounds.get(id) === ground) return; grounds.delete(id); grounds.set(id, ground); }
  else if (!grounds.delete(id)) return;
  syncHeader();
}
