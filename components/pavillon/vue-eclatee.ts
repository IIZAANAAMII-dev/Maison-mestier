import { EASE, ScrollTrigger, gsap } from "../../lib/motion";

/*
 * « La vue éclatée » (Digital, 12 déc. 2026 : « peut-être de l’animation 3D… très design, très smooth »).
 * La fenêtre de l’atelier Digital devient une caméra posée sur la table du designer : la feuille de points au fond,
 * le navigateur posé dessus, le téléphone tenu au-dessus. À plat, la scène est exactement l’image de la fenêtre
 * (le vol depuis l’accueil s’y pose) ; une fois ses pages décodées, elle prend vie : la caméra se penche, le téléphone
 * se soulève du navigateur. Ensuite la caméra suit la lecture, un plan par étape, le défilement la menant de l’un à
 * l’autre (elle ralentit près d’une étape, elle ne s’arrête jamais) ; sous un vrai pointeur, elle se penche un peu
 * vers lui. La dernière étape, le site mis en ligne, est de nouveau à plat : la construction se referme sur l’écran
 * fini. Seuls deux transforms bougent (la caméra et le téléphone) : ni mise en page, ni peinture en mouvement.
 * Mouvement réduit : rien n’est installé, la fenêtre reste à plat.
 */

/** A shot of the camera: its lean (deg, rotateX: the top recedes; rotateY: the right side recedes) and the phone’s lift (px). */
type Shot = { rx: number; ry: number; lift: number };

/** At rest beside the cover, then one shot per step of WINDOW_STEPS (DigitalShowcase.tsx), in order. The steps stand
 *  ≈ 270 px apart on a desk screen: from one shot to the next the camera turns 12° at most (a wheel notch moves it
 *  ≈ 4°), always from the same side, so the scene reads as one object turned in the hand, never a swing. */
const REST: Shot = { rx: 7, ry: -8, lift: 54 };
const STEPS: Shot[] = [
  { rx: 5, ry: -11, lift: 76 },    // the site in the browser, the boutique on the phone: the phone comes forward
  { rx: 8, ry: -3, lift: 40 },     // the client space on both screens: nearly face on, the browser’s sidebar read
  { rx: 4, ry: -12, lift: 92 },    // a finish is chosen on the product page: close on the phone
  { rx: 0, ry: 0, lift: 0 },       // tested, then put online: flat, the finished screen
];
/** The pointer’s share of the lean (deg at the screen’s edge). */
const LEAN = { rx: 3.2, ry: 4.6 };

const smooth = (t: number) => t * t * (3 - 2 * t);
/** Between two shots: slow near each, never still (a third of the way is plain distance). */
const travel = (t: number) => 0.3 * t + 0.7 * smooth(t);

export type VueEclatee = { destroy(): void };

/**
 * `stage` is the .ds-window; `anchors()` gives the scroll positions where each step reaches the reading line (the
 * step ScrollTriggers’ starts, read at every frame so a refresh moves them); `delay` holds the coming alive until the
 * cover’s entrance has been seen (s).
 */
export function installVueEclatee(stage: HTMLElement, { anchors, delay = 0 }: { anchors: () => number[]; delay?: number }): VueEclatee {
  const rig = stage.querySelector<HTMLElement>(".ds-window__rig");
  const phone = stage.querySelector<HTMLElement>(".ds-window__phone");
  if (!rig || !phone) return { destroy() {} };
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  const alive = { v: 0 };
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  let seen = true, raf = 0, last = 0, dead = false, rigAt = "", phoneAt = "";
  const shots = [REST, ...STEPS];

  const shotAt = (s: number): Shot => {
    const a = [0, ...anchors()];
    const n = Math.min(a.length, shots.length);
    if (n < 2 || s <= a[0]) return shots[0];
    for (let j = 0; j < n - 1; j++) {
      if (s < a[j + 1]) {
        const span = Math.max(1, a[j + 1] - a[j]);
        const e = travel(Math.min(1, Math.max(0, (s - a[j]) / span)));
        const p = shots[j], q = shots[j + 1];
        return { rx: p.rx + (q.rx - p.rx) * e, ry: p.ry + (q.ry - p.ry) * e, lift: p.lift + (q.lift - p.lift) * e };
      }
    }
    return shots[n - 1];
  };

  const render = () => {
    if (dead) return;
    const A = alive.v;
    if (A <= 0) return;   // flat: nothing written, the layer is exactly the picture underneath
    const p = shotAt(window.scrollY);
    const rx = A * (p.rx - ptr.y * LEAN.rx), ry = A * (p.ry + ptr.x * LEAN.ry), lift = A * p.lift;
    const r = `rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg)`;
    const f = `translateZ(${lift.toFixed(2)}px)`;
    if (r !== rigAt) { rig.style.transform = r; rigAt = r; }
    if (f !== phoneAt) { phone.style.transform = f; phoneAt = f; }
  };

  // the pointer’s lean: eased towards the pointer (≈ .2 s), frame-rate independent; runs only while it travels
  const tick = (now: number) => {
    raf = 0;
    if (dead) return;
    const dt = last ? Math.min(64, now - last) : 16.7;
    last = now;
    const k = 1 - Math.pow(1 - 0.075, dt / 16.7);
    ptr.x += (ptr.tx - ptr.x) * k; ptr.y += (ptr.ty - ptr.y) * k;
    const moving = Math.abs(ptr.tx - ptr.x) > 0.0015 || Math.abs(ptr.ty - ptr.y) > 0.0015;
    if (!moving) { ptr.x = ptr.tx; ptr.y = ptr.ty; }
    render();
    if (moving && seen) raf = requestAnimationFrame(tick); else last = 0;
  };
  const wake = () => { if (!raf && !dead && seen) raf = requestAnimationFrame(tick); };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    ptr.tx = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth - 0.5) * 2));
    ptr.ty = Math.max(-1, Math.min(1, (e.clientY / window.innerHeight - 0.5) * 2));
    wake();
  };
  const onLeave = () => { ptr.tx = 0; ptr.ty = 0; wake(); };
  if (fine.matches) {
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
  }
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) { render(); wake(); } });
  io.observe(stage);

  // the camera follows the page exactly (« direct partout »): one update per scroll frame, on ScrollTrigger’s tick
  const st = ScrollTrigger.create({ start: 0, end: "max", onUpdate: () => { if (seen) render(); }, onRefresh: render });

  // coming alive once the pages are decoded (data-ready: the layer is shown over the picture, which it reproduces)
  let rise: gsap.core.Tween | null = null;
  const born = performance.now();
  const live = () => {
    if (dead || rise) return;
    const wait = Math.max(0.55, delay - (performance.now() - born) / 1000);
    rise = gsap.to(alive, { v: 1, duration: 1.9, delay: wait, ease: EASE.out, onUpdate: render });
  };
  if (stage.hasAttribute("data-ready")) live();
  else stage.addEventListener("ds:ready", live, { once: true });

  return {
    destroy() {
      dead = true;
      if (raf) cancelAnimationFrame(raf);
      rise?.kill(); st.kill(); io.disconnect();
      stage.removeEventListener("ds:ready", live);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      rig.style.removeProperty("transform"); phone.style.removeProperty("transform");
    },
  };
}
