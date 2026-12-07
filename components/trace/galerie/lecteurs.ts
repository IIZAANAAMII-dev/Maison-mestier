// « Les lecteurs » (6 Dec 2026, coût par image): the ring's per-frame values are written on the few elements that
// read them, never on the section. A custom property written on .gx is inherited by its 263 descendants, and every
// frame that changed one restyled them all: 2 to 5 ms a frame at 1874 px, paid in the style pass that the next read of
// the scroll forces. Written on their readers, the ring's read at the wheel went from 101–162 frames over 24 ms to 5
// (prod build, 1874 × 996, 6 Dec). The table follows the rules that read each value (galerie.css, essentiels.css): a
// rule that reads one of these on another element needs that element here.
import { horsSelection } from "../../../lib/motion/hors-selection";

const READERS = {
  "--gx-entry": ".gx-salle",
  "--gx-pied": ".gx-salle",
  "--gx-exit": ".gx-noms",
  "--gx-prog": ".gx-prog-bar",
  "--gx-introduction": ".gx-head, .gx-offres, .gx-arrival-head, .gx-folio-copy, .gx-folio-controls, .gx-folio-media",
  // .gx-stage for its ::before only: galerie.css registers this one as not inherited, so the stage's own subtree is
  // not restyled with it (the ::before inherits it explicitly)
  "--gx-ground-in": ".gx-offres, .gx-stage",
  "--gx-arrival": ".gx-arrival-head, .gx-arrival-top, .gx-arrival-head .gx-lead",
  "--gx-arrival-lead": ".gx-arrival-head .gx-lead",
  // (phones only: their lift in px, in as they arrive, out as the walk sets off)
  "--gx-lift-top": ".gx-arrival-top",
  "--gx-lift-lead": ".gx-arrival-head .gx-lead",
} as const;

export type GxVar = keyof typeof READERS;

/** A writer of the ring's per-frame values on their readers inside `scope` (each value only when it changes). The
 *  readers are looked up again when one has left the page (a re-render), and, while there are none, at most twice a
 *  second (a mode whose readers are not drawn, e.g. the folio's on the ring). `clear()` removes every value written. */
export function gxWriter(scope: HTMLElement) {
  const lists = new Map<GxVar, { els: HTMLElement[]; at: number }>();
  const last = new Map<GxVar, string>();
  function readers(name: GxVar) {
    const now = performance.now();
    let list = lists.get(name);
    if (!list || (list.els.length ? list.els.some(el => !el.isConnected) : now - list.at > 500)) {
      list = { els: Array.from(scope.querySelectorAll<HTMLElement>(READERS[name])), at: now };
      horsSelection(list.els); // (lib/motion/hors-selection.ts: written every frame, their selection colour was too)
      lists.set(name, list);
      last.delete(name); // a new list is written whole
    }
    return list.els;
  }
  function write(name: GxVar, value: string) {
    const els = readers(name);
    if (last.get(name) === value) return;
    last.set(name, value);
    for (const el of els) el.style.setProperty(name, value);
  }
  write.clear = () => {
    for (const [name, list] of lists) for (const el of list.els) el.style.removeProperty(name);
    lists.clear();
    last.clear();
  };
  return write;
}
