/*
 * Industrie, santé, hardware et software · « L'éclaté » (industrie.css).
 *   the band       below the first view it waits switched off and switches on like a monitor when it comes; the
 *                  founder's words then come up under their scanning line (data-scene).
 *   the device     closed in its case while the band comes, opened layer by layer as the band passes, scrubbed by
 *                  the native scroll both ways (--eclate on the drawing, 0 → 1).
 *   the text       each paragraph below the first view (and the call) comes up under its scanning line.
 *   the call       its scale is laid when it comes.
 * Reduced motion: none of it (in place, the device exploded).
 */
import { ScrollTrigger } from "../../../lib/motion";
import { aLEntree, type Setup } from "./kit";

export const industrie: Setup = (root, env) => {
  if (env.reduce) return;
  const off: (() => void)[] = [];

  const planche = root.querySelector<HTMLElement>(".industrie-planche");
  if (planche) {
    off.push(aLEntree([planche], el => { el.dataset.scene = "attente"; }, el => { el.dataset.scene = "joue"; }, "0px 0px -22% 0px"));
    off.push(() => delete planche.dataset.scene);
  }

  const eclate = root.querySelector<HTMLElement>(".industrie-eclate");
  if (planche && eclate) {
    const regle = (p: number) => eclate.style.setProperty("--eclate", p.toFixed(4));
    const st = ScrollTrigger.create({
      trigger: planche,
      start: env.mobile ? "top 55%" : "top 62%",
      end: env.mobile ? "bottom 70%" : "bottom 72%",
      invalidateOnRefresh: true,
      onUpdate: s => regle(s.progress),
    });
    regle(st.progress);
    const lis = () => regle(st.progress);
    ScrollTrigger.addEventListener("refresh", lis);
    off.push(() => { st.kill(); ScrollTrigger.removeEventListener("refresh", lis); eclate.style.removeProperty("--eclate"); });
  }

  const lignes = [...root.querySelectorAll<HTMLElement>(".repere-corps .repere-texte > p, .repere-appel")];
  off.push(aLEntree(lignes, el => { el.dataset.balayage = "attente"; }, el => { el.dataset.balayage = "joue"; }));
  off.push(() => lignes.forEach(el => delete el.dataset.balayage));

  const suite = root.querySelector<HTMLElement>(".repere-suite");
  if (suite) {
    off.push(aLEntree([suite], el => { el.dataset.vu = "non"; }, el => { el.dataset.vu = "oui"; }));
    off.push(() => delete suite.dataset.vu);
  }

  return () => off.forEach(f => f());
};
