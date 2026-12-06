/*
 * Comment nous travaillons · « Le parcours » (methode.css).
 *   the phrase    the four paragraphs in pencil (data-phrase="lecture"); the one whose start has passed the reading
 *                 line takes the ink and its number turns red, those before it stay in a lighter ink (data-etat
 *                 actif / lu). Both ways, as the reader goes up or down.
 *   the formulas  below the first view, each row waits with its fold closed; when the row comes, its rule is drawn,
 *                 its fold opens panel after panel, its text is laid (data-scene, data-pli).
 *   the call      its rule is drawn when it comes.
 * Reduced motion: none of it (all in ink, the folds open).
 */
import { aLEntree, ligneDeLecture, type Setup } from "./kit";

export const methode: Setup = (root, env) => {
  if (env.reduce) return;
  const off: (() => void)[] = [];

  const phrase = root.querySelector<HTMLElement>(".methode-phrase");
  if (phrase) {
    const pas = [...phrase.querySelectorAll<HTMLElement>(":scope > p")];
    phrase.dataset.phrase = "lecture";
    off.push(ligneDeLecture(pas, i => pas.forEach((p, k) => {
      if (k < i) p.dataset.etat = "lu";
      else if (k === i) p.dataset.etat = "actif";
      else delete p.dataset.etat;
    }), 0.6));
    off.push(() => { delete phrase.dataset.phrase; pas.forEach(p => delete p.dataset.etat); });
  }

  const rangs = [...root.querySelectorAll<HTMLElement>(".repere-formules > li")];
  off.push(aLEntree(rangs, li => {
    li.dataset.scene = "attente";
    li.querySelector(".pli")?.setAttribute("data-pli", "ferme");
  }, li => {
    li.dataset.scene = "joue";
    li.querySelector(".pli")?.setAttribute("data-pli", "ouvert");
  }, "0px 0px -16% 0px"));
  off.push(() => rangs.forEach(li => { delete li.dataset.scene; li.querySelector(".pli")?.removeAttribute("data-pli"); }));

  const suite = root.querySelector<HTMLElement>(".repere-suite");
  if (suite) {
    off.push(aLEntree([suite], el => { el.dataset.vu = "non"; }, el => { el.dataset.vu = "oui"; }));
    off.push(() => delete suite.dataset.vu);
  }

  return () => off.forEach(f => f());
};
