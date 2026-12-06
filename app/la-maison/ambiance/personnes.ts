/*
 * La Maison · « Les personnes » (personnes.css). The people before anything else:
 *   the portraits   below the first view, each sheet waits under the page and comes up through a rounded window
 *                   when its person comes, the initials developing on it like a print (data-scene attente → joue,
 *                   pose once landed: the window taken off); the person being read (the reading line)
 *                   has their sheet lifted and their outline initial inked (data-lecture). A fine pointer over a
 *                   person tilts the sheet towards it and turns the light of its embossed M (one rAF, asleep at
 *                   rest).
 *   the partners    below the first view, each one's hairline is drawn and its words come (data-scene); those the
 *                   reading line has passed take the ink, their number with them (data-lu). Hover and keyboard
 *                   focus ink them at once (CSS).
 * Reduced motion: none of it (every sheet in place, every partner in ink).
 */
import { aLEntree, boucle, ligneDeLecture, type Env } from "../../[repere]/ambiances/kit";

export function personnes(root: HTMLElement, env: Env) {
  if (env.reduce) return () => {};
  const off: (() => void)[] = [];

  // ── the portraits ──
  const portraits = [...root.querySelectorAll<HTMLElement>(".lm-portrait")];
  off.push(aLEntree(portraits, el => { el.dataset.scene = "attente"; }, el => {
    el.dataset.scene = "joue";
    // landed: the rounded window comes off, the card keeps its own continuous corners
    const feuille = el.querySelector<HTMLElement>(".lm-portrait__feuille");
    if (!feuille) return;
    const pose = (e: TransitionEvent) => {
      if (e.target !== feuille || e.propertyName !== "clip-path") return;
      feuille.removeEventListener("transitionend", pose);
      if (el.dataset.scene === "joue") el.dataset.scene = "pose";
    };
    feuille.addEventListener("transitionend", pose);
  }, "0px 0px -14% 0px"));
  off.push(() => portraits.forEach(el => delete el.dataset.scene));

  const gens = [...root.querySelectorAll<HTMLElement>(".lm-personne")];
  if (gens.length) {
    off.push(ligneDeLecture(gens, i => gens.forEach((g, k) => g.toggleAttribute("data-lecture", k === i)), 0.62));
    off.push(() => gens.forEach(g => g.removeAttribute("data-lecture")));
  }

  // ── the tilt of a sheet under a fine pointer ──
  if (env.fine) {
    type Etat = { feuille: HTMLElement; m: HTMLElement | null; rx: number; ry: number; tx: number; ty: number };
    const etats = new Map<HTMLElement, Etat>();
    for (const g of gens) {
      const feuille = g.querySelector<HTMLElement>(".lm-portrait__feuille");
      if (feuille) etats.set(g, { feuille, m: g.querySelector<HTMLElement>(".lm-portrait__m"), rx: 0, ry: 0, tx: 0, ty: 0 });
    }
    const pose = (e: Etat) => {
      e.feuille.style.transform = Math.abs(e.rx) + Math.abs(e.ry) < 0.01 ? "" : `rotateX(${e.rx.toFixed(2)}deg) rotateY(${e.ry.toFixed(2)}deg)`;
      if (e.m) {
        // the light comes from where the sheet tilts away from: the pointer's side
        e.m.style.setProperty("--light-x", (-1 + e.ry / 7).toFixed(3));
        e.m.style.setProperty("--light-y", (-1 - e.rx / 7).toFixed(3));
      }
    };
    const loop = boucle(dt => {
      const k = 1 - Math.exp(-dt * 7);
      let encore = false;
      for (const e of etats.values()) {
        e.rx += (e.tx - e.rx) * k;
        e.ry += (e.ty - e.ry) * k;
        pose(e);
        if (Math.abs(e.tx - e.rx) + Math.abs(e.ty - e.ry) > 0.02) encore = true;
      }
      return encore;
    });
    let rect: DOMRect | null = null;
    const ecoutes: (() => void)[] = [];
    for (const [g, e] of etats) {
      const entre = () => { rect = e.feuille.getBoundingClientRect(); };
      const bouge = (ev: PointerEvent) => {
        if (!rect) rect = e.feuille.getBoundingClientRect();
        const x = (ev.clientX - (rect.left + rect.width / 2)) / Math.max(240, rect.width * 2);
        const y = (ev.clientY - (rect.top + rect.height / 2)) / Math.max(320, rect.height * 2);
        e.ty = Math.max(-1, Math.min(1, x)) * 7;
        e.tx = Math.max(-1, Math.min(1, -y)) * 5;
        loop.reveille();
      };
      const sort = () => { rect = null; e.tx = 0; e.ty = 0; loop.reveille(); };
      g.addEventListener("pointerenter", entre);
      g.addEventListener("pointermove", bouge);
      g.addEventListener("pointerleave", sort);
      ecoutes.push(() => { g.removeEventListener("pointerenter", entre); g.removeEventListener("pointermove", bouge); g.removeEventListener("pointerleave", sort); });
    }
    const relache = () => { rect = null; };
    window.addEventListener("scroll", relache, { passive: true });
    off.push(() => {
      ecoutes.forEach(f => f());
      window.removeEventListener("scroll", relache);
      loop.stop();
      for (const e of etats.values()) { e.feuille.style.transform = ""; e.m?.style.removeProperty("--light-x"); e.m?.style.removeProperty("--light-y"); }
    });
  }

  // ── the partners ──
  const partenaires = [...root.querySelectorAll<HTMLElement>(".lm-partenaire")];
  if (partenaires.length) {
    off.push(aLEntree(partenaires, li => { li.dataset.scene = "attente"; }, li => { li.dataset.scene = "joue"; }, "0px 0px -10% 0px"));
    const liste = partenaires[0].parentElement;
    liste?.setAttribute("data-lecture", "");
    off.push(ligneDeLecture(partenaires, i => partenaires.forEach((li, k) => li.toggleAttribute("data-lu", k <= i)), 0.72));
    off.push(() => {
      liste?.removeAttribute("data-lecture");
      partenaires.forEach(li => { delete li.dataset.scene; li.removeAttribute("data-lu"); });
    });
  }

  return () => off.forEach(f => f());
}
