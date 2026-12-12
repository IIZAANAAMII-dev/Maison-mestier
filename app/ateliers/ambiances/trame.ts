/*
 * « La trame » (Digital, 12 déc. 2026 : « quand on arrive, ça nous introduit directement dans l’univers »).
 * L’encre de la couverture est un écran éteint. À l’arrivée, sa trame de points (le relevé du designer, celui de la
 * fenêtre) s’allume depuis le curseur du titre, en une onde qui passe une fois ; ensuite, sous un vrai pointeur, les
 * points proches s’éclairent vers le corail de l’atelier et s’écartent d’un souffle, comme sous une loupe.
 * Une toile 2D posée sous le texte (jamais devant) : elle ne dessine que pendant l’allumage et quand le pointeur bouge,
 * rien en boucle au repos ni hors de l’écran. Les points de base partent en un seul tracé (un fill pour tous), seuls
 * les points éclairés sont peints un à un.
 * Mouvement réduit : la trame est posée, immobile, sans loupe. Couleurs forcées : cachée (ambiances.css).
 */

export type Trame = {
  /** The screen switches on: the wave leaves the caret of the title. */
  boot(): void;
  /** Shown as is, no wave (a door landing, reduced motion). */
  still(): void;
  destroy(): void;
};

const CREAM = [243, 240, 234] as const;
const CORAL = [232, 142, 130] as const;
const BASE_ALPHA = 0.085;

export function installTrame(canvas: HTMLCanvasElement, host: HTMLElement, { reduce }: { reduce: boolean }): Trame {
  const ctx = canvas.getContext("2d");
  if (!ctx) return { boot() {}, still() {}, destroy() {} };
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  const narrow = window.matchMedia("(max-width: 767px)");

  let w = 0, h = 0, dpr = 1, cell = 24, dot = 1.5, cols = 0, rows = 0, ox = 0, oy = 0, pageTop = 0;
  let lit = new Float32Array(0);   // x, y, intensity of the dots drawn one by one this frame
  // the words keep their calm: under the cover’s text (and its field, its claims) the lens is a fifth of itself
  let quiet: [number, number, number, number][] = [];
  let visible = true, raf = 0, dead = false;
  let state: "off" | "wave" | "on" = "off";
  let waveStart = 0, waveSpeed = 1200, waveFront = 220, waveMax = 0, ox0 = 0, oy0 = 0;
  // the lens: the pointer (eased) and its strength (0 → 1 while over the cover)
  const lens = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4, s: 0, ts: 0, r: 170 };
  let clientX = -1e4, clientY = -1e4;

  // The canvas spans the cover’s band from one edge of the screen to the other (the ground is the cover’s ::before,
  // inset 0 −100vw; on phones the cover paints its own ground edge to edge): its left edge is the screen’s.
  const layout = () => {
    const r = host.getBoundingClientRect();
    w = Math.max(1, Math.round(document.documentElement.clientWidth));
    h = Math.max(1, Math.round(r.height));
    canvas.style.left = (-r.left).toFixed(1) + "px";
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    cell = narrow.matches ? 20 : 24;
    dot = narrow.matches ? 1.4 : 1.5;
    cols = Math.ceil(w / cell) + 1; rows = Math.ceil(h / cell) + 1;
    ox = (w % cell) / 2 - dot / 2; oy = (h % cell) / 2 - dot / 2;
    pageTop = r.top + window.scrollY;
    lens.r = narrow.matches ? 120 : 170;
    if (lit.length < cols * rows * 3) lit = new Float32Array(cols * rows * 3);
    measureQuiet();
  };
  // the boxes of the cover’s words, in canvas px (measured again each time the lens appears: the entrance has moved them)
  const measureQuiet = () => {
    const top = host.getBoundingClientRect().top;
    quiet = Array.from(host.querySelectorAll<HTMLElement>(".ws-crumbs, .ws-cover__text > *")).map(e => {
      const b = e.getBoundingClientRect();
      return [b.left - 10, b.top - top - 10, b.right + 10, b.bottom - top + 10] as [number, number, number, number];
    }).filter(q => q[2] > q[0] && q[3] > q[1]);
  };
  const calm = (x: number, y: number) => quiet.some(q => x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3]);

  const mix = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);

  const draw = (now: number) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (state === "off") return;
    const waveR = state === "wave" ? ((now - waveStart) / 1000) * waveSpeed : Infinity;
    const lensOn = lens.s > 0.004, lr = lens.r, lr2 = lr * lr;
    let n = 0;
    ctx.beginPath();
    for (let j = 0; j < rows; j++) {
      const y = oy + j * cell;
      for (let i = 0; i < cols; i++) {
        const x = ox + i * cell;
        let k = 0;
        if (state === "wave") {
          const behind = waveR - Math.hypot(x - ox0, y - oy0);
          if (behind < 0) continue;                                   // not switched on yet
          if (behind < waveFront) k = 1 - behind / waveFront;         // the front: bright, settling behind it
        }
        let dx = 0, dy = 0;
        if (lensOn) {
          const ex = x - lens.x, ey = y - lens.y, d2 = ex * ex + ey * ey;
          if (d2 < lr2) {
            const d = Math.sqrt(d2) || 1;
            let f = (1 - d / lr) ** 2 * lens.s;
            if (f > 0.025 && calm(x, y)) f *= 0.2;
            if (f * 0.82 > k) k = f * 0.82;
            dx = (ex / d) * f * 6; dy = (ey / d) * f * 6;
          }
        }
        if (k > 0.02) { lit[n++] = x + dx; lit[n++] = y + dy; lit[n++] = k; }
        else ctx.rect(x, y, dot, dot);
      }
    }
    ctx.fillStyle = `rgba(${CREAM[0]},${CREAM[1]},${CREAM[2]},${BASE_ALPHA})`;
    ctx.fill();
    for (let m = 0; m < n; m += 3) {
      const x = lit[m], y = lit[m + 1], k = lit[m + 2], s = dot + 2.1 * k, o = (s - dot) / 2;
      ctx.fillStyle = `rgba(${mix(CREAM[0], CORAL[0], k)},${mix(CREAM[1], CORAL[1], k)},${mix(CREAM[2], CORAL[2], k)},${(BASE_ALPHA + 0.62 * k).toFixed(3)})`;
      ctx.fillRect(x - o, y - o, s, s);
    }
  };

  const frame = (now: number) => {
    raf = 0;
    if (dead) return;
    let again = false;
    if (state === "wave") {
      if (((now - waveStart) / 1000) * waveSpeed > waveMax + waveFront) state = "on";
      else again = true;
    }
    // the lens follows the pointer a little behind (≈ 120 ms) and fades in and out
    lens.x += (lens.tx - lens.x) * 0.2; lens.y += (lens.ty - lens.y) * 0.2; lens.s += (lens.ts - lens.s) * 0.12;
    if (Math.abs(lens.tx - lens.x) > 0.3 || Math.abs(lens.ty - lens.y) > 0.3 || Math.abs(lens.ts - lens.s) > 0.004) again = true;
    else { lens.x = lens.tx; lens.y = lens.ty; lens.s = lens.ts; }
    if (visible) draw(now);
    if (again && visible) wake();
  };
  const wake = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); };

  // the pointer in canvas px (its left edge is the screen’s; the cover scrolls under a still pointer)
  const aim = () => {
    const y = clientY + window.scrollY - pageTop;
    const inside = clientX > -1e3 && y >= -40 && y <= h + 40 && state !== "off";
    if (inside && lens.s < 0.004) { lens.x = clientX; lens.y = y; measureQuiet(); }   // it appears where the pointer is
    lens.tx = clientX; lens.ty = y; lens.ts = inside ? 1 : 0;
    wake();
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    clientX = e.clientX; clientY = e.clientY;
    aim();
  };
  const onLeave = () => { clientX = clientY = -1e4; lens.ts = 0; wake(); };
  const onScroll = () => { if (lens.ts > 0 || lens.s > 0.004) aim(); };

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); });
  io.observe(canvas);
  const ro = new ResizeObserver(() => { layout(); wake(); });
  ro.observe(host);
  const onResize = () => { layout(); wake(); };
  window.addEventListener("resize", onResize, { passive: true });
  const interactive = !reduce && fine.matches;
  if (interactive) {
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("scroll", onScroll, { passive: true });
  }
  layout();

  const still = () => {
    if (dead) return;
    state = "on";
    canvas.setAttribute("data-on", "");
    wake();
  };
  const boot = () => {
    if (dead || state !== "off") return;
    if (reduce) { still(); return; }
    // the caret at the end of the title (the atelier’s sign), else the title’s end
    const c = host.querySelector<HTMLElement>(".ws-caret") ?? host.querySelector<HTMLElement>("h1");
    const cr = canvas.getBoundingClientRect();
    if (c) { const r = c.getBoundingClientRect(); ox0 = r.right - cr.left; oy0 = r.top + r.height * 0.55 - cr.top; }
    else { ox0 = w * 0.7; oy0 = h * 0.35; }
    // the farthest corner, reached in ≈ 1.25 s (never slower than 900 px/s)
    waveMax = Math.max(Math.hypot(ox0, oy0), Math.hypot(w - ox0, oy0), Math.hypot(ox0, h - oy0), Math.hypot(w - ox0, h - oy0));
    waveSpeed = Math.max(900, waveMax / 1.25);
    waveFront = narrow.matches ? 160 : 220;
    waveStart = performance.now();
    state = "wave";
    canvas.setAttribute("data-on", "");
    wake();
  };

  return {
    boot, still,
    destroy() {
      dead = true;
      if (raf) cancelAnimationFrame(raf);
      io.disconnect(); ro.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("scroll", onScroll);
      canvas.removeAttribute("data-on");
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
