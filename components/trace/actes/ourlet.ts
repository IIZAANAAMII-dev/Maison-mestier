import { homeReelMedia, subscribeHomeReel, usesHomeReel } from "../../../lib/motion/homeReel";
import { bandFrame, mountRuban, type BandFrame } from "./ruban-laque";
import { echauffer } from "../../../lib/motion/echauffe";

/*
 * « L'ourlet » (acte V, Gallery.tsx): the night sheet of « Études de création » rises over « Nos essentiels » with the
 * portique's lacquered ribbon along its top edge, the act written on it (« V · Les études »): the same ribbon that
 * brought act IV in now hems the curtain of the room. On the reel the hem unrolls from the left as the sheet rises
 * (studyEntry), its head lifting and turning as it runs, the coat's light sliding along it; then it lies taut and
 * leaves with the sheet's edge (native scroll). Its ends turn edge-on where they pass round the sheet's rounded
 * corners (the host clips to them). Without the reel, in reduced motion: the same hem, laid, still.
 */
const N = 44;
const ramp = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The hem at progress q (0 → 1) in a host W px wide: the band unrolls from the left, its head lifting and turning as it
 *  runs, then lies taut along Y; its ends turn edge-on round the sheet's corners. Fills F, returns the head's x. */
function hemFrame(F: BandFrame, q: number, W: number, Y: number, HW: number): number {
  const run = ramp(.02, .5, q);
  const x0 = -40, head = lerp(x0, W + 40, run);
  const move = run < 1 ? Math.sin(Math.PI * run) : 0;
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1), x = lerp(x0, head, u), d = head - x;
    const lead = 1 - ramp(0, 160, d);
    // round the sheet's corners the band turns edge-on (it passes behind the sheet's side)
    const side = Math.max(1 - ramp(0, 70, x), ramp(W - 70, W, x));
    F.x[i] = x;
    F.y[i] = Y - 4 * move * lead * lead;
    F.hw[i] = HW;
    F.tw[i] = .7 * side * (x < W / 2 ? -1 : 1) + 1.05 * move * lead * lead + .3 * (1 - ramp(0, 30, d)) * move;
    F.z[i] = 2 + 12 * move * lead;
  }
  F.n = N; F.tail = run < 1 ? HW * 1.1 : 0; F.sheen = .1 + .8 * ramp(0, 1, q);
  return head;
}

export function mountOurlet(section: HTMLElement, reduce: boolean): () => void {
  const host = section.querySelector<HTMLElement>(".etudes-ourlet");
  const acte = host?.querySelector<HTMLElement>(".etudes-acte");
  if (!host || !acte) return () => {};
  const ribbon = mountRuban(host, N, { edge: 1 });
  const F = bandFrame(N);
  // « L'échauffement » (lib/motion/echauffe.ts): the hem's first drawing cost a cold GPU 150–220 ms (its band's programs:
  // the gradient of N stops, the faces, the champagne edges) as the sheet arrived. A copy is drawn once in a quiet
  // moment long before, running then taut (both ways the band is drawn).
  const unwarm = echauffer({
    at: section,
    build: copyHost => {
      if (section.getBoundingClientRect().top < window.innerHeight * 1.5 || !host.clientWidth) return false;
      const box = document.createElement("div");
      box.className = "etudes-ourlet";
      box.style.top = "40px";
      copyHost.appendChild(box);
      const copy = mountRuban(box, N, { edge: 1 });
      const G = bandFrame(N);
      const w = host.clientWidth, y = parseFloat(getComputedStyle(host).getPropertyValue("--ourlet-y")) || 34, hw = w < 768 ? 13 : 18;
      return { frame: n => { hemFrame(G, n < 2 ? .3 : 1, w, y, hw); copy.draw(G); } };
    },
  });
  let W = 0, Y = 0, HW = 0, cardRight = 0, drawn = -1;
  const measure = () => {
    W = host.clientWidth;
    const phone = W < 768;
    HW = phone ? 13 : 18;
    Y = parseFloat(getComputedStyle(host).getPropertyValue("--ourlet-y")) || (phone ? 26 : 34);
    cardRight = acte.offsetLeft + acte.offsetWidth;
  };
  const draw = (p: number) => {
    const q = Math.round(p * 2000) / 2000;
    if (q === drawn || !W) return;
    drawn = q;
    if (q <= .001) { ribbon.hide(); acte.style.opacity = "0"; return; }
    const head = hemFrame(F, q, W, Y, HW);
    ribbon.draw(F);
    // the act shows once the band has run past it
    acte.style.opacity = Math.min(1, Math.max(0, (head - cardRight) / 90)).toFixed(3);
  };
  measure();
  let stopReel: (() => void) | null = null;
  const media = window.matchMedia(homeReelMedia);
  const arm = () => {
    stopReel?.(); stopReel = null;
    if (!reduce && media.matches && usesHomeReel(section)) {
      stopReel = subscribeHomeReel(frame => {
        const p = frame.phase === "after" ? 1 : frame.active || frame.studyEntry > 0 ? frame.studyEntry : 0;
        draw(p);
      });
    } else { drawn = -1; draw(1); }
  };
  arm();
  const size = new ResizeObserver(() => { const was = drawn; measure(); drawn = -1; draw(was < 0 ? 1 : was); });
  size.observe(host);
  media.addEventListener("change", arm);
  return () => {
    stopReel?.(); size.disconnect(); media.removeEventListener("change", arm);
    unwarm(); ribbon.dispose(); acte.style.removeProperty("opacity");
  };
}
