"use client";

/*
 * Each page beside the ateliers has its own ambiance (owner: pages intérieures, 5 Dec. 2026). This component renders
 * nothing: it runs the page's setup on its <main data-dossier> once mounted, scoped in a gsap.context so every tween,
 * trigger and listener is undone when the visitor leaves (and redone when the screen crosses the phone breakpoint).
 *   marque                             « L'empreinte »  the title pressed blind then inked by a roller, the M dry-
 *                                      embossed under a raking light, the identity's proofs laid on the table as
 *                                      the text is read.
 *   comment-nous-travaillons           « Le parcours »  the title written word after word, one phrase in pencil
 *                                      whose step being read takes the ink, the three formulas beside three folds of
 *                                      paper (2, 4 and 12 panels) that open as they come.
 *   industrie-sante-hardware-software  « L'éclaté »  the title under a scanning line over a graduated scale, a band
 *                                      of ink that switches on like a monitor, a device drawn at the line that comes
 *                                      apart layer by layer beside the founder's words.
 *   luxe-mode-art-de-vivre             « La matière »  laid paper, the title unveiled slowly, a brass seam sewn,
 *                                      hang tags swaying on their threads, the gallery's paragraph in its mat.
 * The entrances are CSS (ambiances/*.css), paused while a route cover is down. Reduced motion: the still composition.
 */
import { useEffect, useLayoutEffect } from "react";
import { MQ, gsap, prefersReducedMotion } from "../../../lib/motion";
import type { Setup } from "./kit";
import { marque } from "./marque";
import { methode } from "./methode";
import { industrie } from "./industrie";
import { luxe } from "./luxe";

const SETUPS: Record<string, Setup> = {
  marque,
  "comment-nous-travaillons": methode,
  "industrie-sante-hardware-software": industrie,
  "luxe-mode-art-de-vivre": luxe,
};

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function Ambiance({ dossier }: { dossier: string }) {
  useIsoLayoutEffect(() => {
    const root = document.querySelector<HTMLElement>(`main[data-dossier="${dossier}"]`);
    const setup = SETUPS[dossier];
    if (!root || !setup) return;
    const phone = window.matchMedia(MQ.mobile);
    let ctx: gsap.Context | null = null;
    let cleanup: void | (() => void);
    const run = () => {
      const env = { reduce: prefersReducedMotion(), mobile: phone.matches, fine: window.matchMedia(MQ.fine).matches };
      ctx = gsap.context(() => { cleanup = setup(root, env); }, root);
      root.setAttribute("data-ambiance", env.mobile ? "telephone" : "bureau");
    };
    const undo = () => {
      if (typeof cleanup === "function") cleanup();
      cleanup = undefined;
      ctx?.revert();
      ctx = null;
      root.removeAttribute("data-ambiance");
    };
    const rerun = () => { undo(); run(); };
    run();
    phone.addEventListener("change", rerun);
    return () => { phone.removeEventListener("change", rerun); undo(); };
  }, [dossier]);
  return null;
}
