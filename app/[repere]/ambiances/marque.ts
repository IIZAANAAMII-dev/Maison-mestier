/*
 * Marque · « L'empreinte » (marque.css). Three movements, all read from the native scroll or the pointer:
 *   the ink     each paragraph below the first view (and the call) waits as a blind impression and takes its ink
 *               from the roller as it comes (data-encre attente → pose, removed once inked);
 *   the proofs  desktop: one proof laid on the table for each of the first four paragraphs that reaches the
 *               reading line, lifted off again on the way back up, the count beside (data-pose); phones: laid
 *               one after the other when the table comes into view;
 *   the light   the raking light of the embossed M: from where the pointer is (fine pointers), turning with the
 *               scroll on touch screens; it first sweeps in from a low angle when the page arrives. One rAF,
 *               asleep when the light has settled.
 * Reduced motion: none of it (inked, embossed, the four proofs laid, the light from the upper left).
 */
import { aLEntree, apresLeRideau, boucle, clamp01, ligneDeLecture, type Setup } from "./kit";

export const marque: Setup = (root, env) => {
  if (env.reduce) return;
  const off: (() => void)[] = [];

  // ── the ink, paragraph by paragraph ──
  const encres = [...root.querySelectorAll<HTMLElement>(".repere-corps .repere-texte > p, .repere-appel")];
  off.push(aLEntree(encres, el => { el.dataset.encre = "attente"; }, el => {
    el.dataset.encre = "pose";
    const fin = (e: AnimationEvent) => { if (e.target === el) { el.removeEventListener("animationend", fin); delete el.dataset.encre; } };
    el.addEventListener("animationend", fin);
  }));
  off.push(() => encres.forEach(el => delete el.dataset.encre));

  // ── the proofs ──
  const pile = root.querySelector<HTMLElement>(".marque-epreuves");
  const epreuves = pile ? [...pile.querySelectorAll<HTMLElement>(".marque-epreuve")] : [];
  const compte = pile?.querySelector<HTMLElement>(".marque-compte__n") ?? null;
  const pose = (n: number) => {
    epreuves.forEach((e, k) => { e.dataset.pose = k < n ? "oui" : "non"; });
    if (compte) compte.textContent = String(n).padStart(2, "0");
  };
  if (pile && epreuves.length) {
    // the first state: on a desktop the proofs waited off the table before the script (marque.css), so those already
    // read come down onto it; elsewhere it is set without a transition (nothing lifts off when the page arrives)
    const attendaient = !env.mobile && window.matchMedia("(scripting: enabled)").matches;
    const arme = (n: number) => {
      if (attendaient) { pile.dataset.pile = ""; pose(n); return; }
      pile.dataset.pile = "instant";
      pose(n);
      void pile.offsetWidth;
      requestAnimationFrame(() => { if (pile.dataset.pile === "instant") pile.dataset.pile = ""; });
    };
    if (!env.mobile) {
      const paras = [...root.querySelectorAll<HTMLElement>(".repere-corps > .repere-texte:first-child > p")].slice(0, epreuves.length);
      let premier = true;
      off.push(ligneDeLecture(paras, i => { if (premier) { premier = false; arme(i + 1); } else pose(i + 1); }, 0.72));
    } else {
      const table = pile.querySelector<HTMLElement>(".marque-table") ?? pile;
      const timers: number[] = [];
      off.push(aLEntree([table], () => arme(0), () => {
        epreuves.forEach((_, k) => timers.push(window.setTimeout(() => pose(k + 1), 120 + k * 300)));
      }, "0px 0px -20% 0px"));
      off.push(() => timers.forEach(t => window.clearTimeout(t)));
    }
    off.push(() => {
      delete pile.dataset.pile;
      epreuves.forEach(e => delete e.dataset.pose);
      if (compte) compte.textContent = String(epreuves.length).padStart(2, "0");
    });
  }

  // ── the raking light on the embossed M ──
  const m = root.querySelector<HTMLElement>(".marque-gaufrage");
  if (m) {
    let lx = 1.25, ly = -0.35;           // the first light: low, from the right
    let tx = -1, ty = -1;                // at rest: from the upper left (the house's light)
    let vitesse = 1.7;                   // the arrival sweep is slow; the pointer's light is quicker
    let cx = 0, cy = 0;
    const mesure = () => {
      const r = m.getBoundingClientRect();
      cx = r.left + r.width / 2;
      cy = r.top + r.height / 2 + window.scrollY;
    };
    const applique = () => {
      m.style.setProperty("--light-x", lx.toFixed(3));
      m.style.setProperty("--light-y", ly.toFixed(3));
    };
    applique();
    const lumiere = boucle(dt => {
      const k = 1 - Math.exp(-dt * vitesse);
      lx += (tx - lx) * k;
      ly += (ty - ly) * k;
      applique();
      return Math.abs(tx - lx) + Math.abs(ty - ly) > 0.003;
    });
    off.push(apresLeRideau(() => lumiere.reveille()));
    mesure();
    const visible = () => window.scrollY < cy + 400;
    if (env.fine) {
      const suit = (e: PointerEvent) => {
        if (!visible()) return;
        const dx = e.clientX - cx, dy = e.clientY - (cy - window.scrollY);
        const d = Math.hypot(dx, dy);
        if (d < 8) return;
        // the light comes from the pointer; its strength grows with the distance (a lamp drawn nearer the paper)
        const s = 1.15 + clamp01(d / 900) * 0.45;
        tx = (dx / d) * s; ty = (dy / d) * s;
        vitesse = 5;
        lumiere.reveille();
      };
      window.addEventListener("pointermove", suit, { passive: true });
      off.push(() => window.removeEventListener("pointermove", suit));
    } else {
      const tourne = () => {
        if (!visible()) return;
        const a = (-135 + clamp01(window.scrollY / 520) * 75) * Math.PI / 180;
        tx = Math.cos(a) * 1.41; ty = Math.sin(a) * 1.41;
        vitesse = 4;
        lumiere.reveille();
      };
      window.addEventListener("scroll", tourne, { passive: true });
      off.push(() => window.removeEventListener("scroll", tourne));
    }
    window.addEventListener("resize", mesure);
    off.push(() => {
      window.removeEventListener("resize", mesure);
      lumiere.stop();
      m.style.removeProperty("--light-x");
      m.style.removeProperty("--light-y");
    });
  }

  // ── the rule over the call ──
  const suite = root.querySelector<HTMLElement>(".repere-suite");
  if (suite) {
    off.push(aLEntree([suite], el => { el.dataset.vu = "non"; }, el => { el.dataset.vu = "oui"; }));
    off.push(() => delete suite.dataset.vu);
  }

  return () => off.forEach(f => f());
};
