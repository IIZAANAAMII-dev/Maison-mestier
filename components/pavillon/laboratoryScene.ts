// Le laboratoire · the live stand (owner: intérieurs · direction §2.9.6, §4.15, §9.2.4). Loaded by dynamic import only.
//
// The renderer is lookdev’s (components/trace/hero/stage.ts → mountLaboratoire: the v4 stand of stand-v4.ts in
// the `jour` studio, drag to orbit with inertia, idle accumulation to plate quality). The page names the parts
// in a caption under the stage, never on the model (jury r1, path9 #20), so nothing is projected any more.
//
// « La lumière à la main » (§9.2.4): the page relights the stand between the `rouge` and `jour` rigs through
// `setLight(t)` (0 = soir … 1 = jour, the keys rouge · aube · matin · jour at 0, ⅓, ⅔, 1) when lookdev’s renderer
// offers it; until then the page shows no light control at all (never a dead control).
import type { Laboratoire, LaboView } from "../trace/hero/stage";

export type { LaboView };

export type LaboratoryOptions = {
  signal: AbortSignal;
  portrait?: boolean;
  light?: boolean;
  view?: LaboView;
  onLost?: () => void;
  onInteract?: () => void;
};

/** The live stand, plus the light of the room when the renderer can blend its rigs. */
export type Laboratory = Laboratoire & { setLight?: (t: number) => void };

export async function mountLaboratory(host: HTMLElement, options: LaboratoryOptions): Promise<Laboratory> {
  const { mountLaboratoire } = await import("../trace/hero/stage");
  options.signal.throwIfAborted();
  const lab: Laboratory = await mountLaboratoire(host, {
    signal: options.signal, portrait: options.portrait, light: options.light, view: options.view,
    onLost: options.onLost, onInteract: options.onInteract,
  });
  return lab;
}
