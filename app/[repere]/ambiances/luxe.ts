/*
 * Luxe, mode et art de vivre · « La matière » (luxe.css).
 *   the tags      each a pendulum on its thread: the scroll's speed leans them (the air they are drawn through),
 *                 and they settle back in slow swings, each at the pace of its thread's length; a fine pointer
 *                 passing over one nudges it. One rAF, asleep once they hang still or out of view. On phones they
 *                 come down on their threads when they come into view (on desktop, luxe.css lowers them once
 *                 the seam is sewn).
 *   the text      each paragraph below the first view (and the call) is unveiled, slowly; the gallery's paragraph
 *                 comes onto the wall in its mat.
 *   the call      its seam is sewn when it comes.
 * Reduced motion: none of it (still, in place).
 */
import { aLEntree, boucle, type Setup } from "./kit";

type Pendule = { el: HTMLElement; w: number; a: number; v: number };

export const luxe: Setup = (root, env) => {
  if (env.reduce) return;
  const off: (() => void)[] = [];

  // ── the tags ──
  const groupe = root.querySelector<HTMLElement>(".luxe-etiquettes");
  if (groupe) {
    if (env.mobile) {
      off.push(aLEntree([groupe], el => { el.dataset.scene = "attente"; }, el => { el.dataset.scene = "joue"; }, "0px 0px -10% 0px"));
      off.push(() => delete groupe.dataset.scene);
    }
    const pendules: Pendule[] = [...groupe.querySelectorAll<HTMLElement>(".luxe-etiquette")].map(etiquette => {
      const el = etiquette.querySelector<HTMLElement>(".luxe-pendule")!;
      // the longer the thread, the slower the swing (ω ∝ 1/√L), between about .45 and .8 Hz
      const longueur = el.getBoundingClientRect().height || 240;
      return { el, w: 2 * Math.PI * Math.min(0.8, Math.max(0.42, 0.62 * Math.sqrt(220 / longueur))), a: 0, v: 0 };
    });
    let y = window.scrollY, vitesse = 0, enVue = true;
    const AMORTI = 0.16;
    const mouvement = boucle(dt => {
      const ny = window.scrollY;
      const brute = (ny - y) / dt;
      y = ny;
      vitesse += (brute - vitesse) * Math.min(1, dt * 9);
      // the lean the air gives them at this speed (degrees), towards the top when the page goes up
      const vent = Math.max(-9, Math.min(9, vitesse * -0.0042));
      let actif = Math.abs(vitesse) > 4;
      for (const p of pendules) {
        const acc = -p.w * p.w * (p.a - vent) - 2 * AMORTI * p.w * p.v;
        p.v += acc * dt;
        p.a += p.v * dt;
        p.el.style.transform = `rotate(${p.a.toFixed(3)}deg)`;
        // asleep under .06° (less than half a pixel at the foot of the longest tag)
        if (Math.abs(p.a) > 0.06 || Math.abs(p.v) > 0.2) actif = true;
      }
      if (!actif) { vitesse = 0; for (const p of pendules) { p.a = 0; p.v = 0; p.el.style.transform = ""; } }
      return actif && enVue;
    });
    const reveille = () => { if (enVue) mouvement.reveille(); };
    window.addEventListener("scroll", reveille, { passive: true });
    const io = new IntersectionObserver(([e]) => { enVue = e.isIntersecting; if (enVue) { y = window.scrollY; reveille(); } }, { rootMargin: "20% 0px" });
    io.observe(groupe);
    off.push(() => {
      window.removeEventListener("scroll", reveille);
      io.disconnect();
      mouvement.stop();
      pendules.forEach(p => { p.el.style.transform = ""; });
    });
    if (env.fine) {
      const pousse = (e: PointerEvent) => {
        const p = pendules.find(q => q.el.contains(e.target as Node));
        if (!p) return;
        p.v += Math.max(-40, Math.min(40, e.movementX * 2.2)) || (Math.random() > 0.5 ? 18 : -18);
        reveille();
      };
      groupe.addEventListener("pointerover", pousse);
      off.push(() => groupe.removeEventListener("pointerover", pousse));
    }
  }

  // ── the text, unveiled; the gallery's mat ──
  const voiles = [...root.querySelectorAll<HTMLElement>(".repere-corps .repere-texte > p:not(.luxe-galerie), .repere-appel")];
  off.push(aLEntree(voiles, el => { el.dataset.devoile = "attente"; }, el => { el.dataset.devoile = "joue"; }));
  off.push(() => voiles.forEach(el => delete el.dataset.devoile));
  const galerie = root.querySelector<HTMLElement>(".luxe-galerie");
  if (galerie) {
    off.push(aLEntree([galerie], el => { el.dataset.scene = "attente"; }, el => { el.dataset.scene = "joue"; }));
    off.push(() => delete galerie.dataset.scene);
  }

  // ── the seam over the call ──
  const suite = root.querySelector<HTMLElement>(".repere-suite");
  if (suite) {
    off.push(aLEntree([suite], el => { el.dataset.vu = "non"; }, el => { el.dataset.vu = "oui"; }));
    off.push(() => delete suite.dataset.vu);
  }

  return () => off.forEach(f => f());
};
