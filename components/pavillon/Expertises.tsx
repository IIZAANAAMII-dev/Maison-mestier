"use client";

// « Expertises, en détail » (Anne-Laure, 9 déc. 2026: « bien expliquer ce que je fais… pour des gens qui ne s’y
// connaissent pas »; the developer, 10 déc.: « l’explication en détails », at an awards level). Owner: intérieurs.
//
// A night room under the atelier’s two columns: the services as an index of large serif lines (the search words,
// indexable), and a paper sheet that explains the chosen one for someone who does not know the trade: a scene drawn
// in the Maison’s line, one plain sentence, what it covers in practice, where to read more.
//
// Desktop (≥ 1024 px): the index scrolls past a sheet that stays (sticky, one height for all). While the sheet
// stays, the scroll reads the index line by line: the line beside the sheet is the one it explains, and a band of
// light slides under it. A click (or Enter) brings a line there. The scroll stays native: nothing is pinned or
// hijacked, and the sheet is never cut by the screen’s edges.
// Phones and tablets: the same HTML is an accordion; each line opens its sheet under it (the first one is open).
// Semantics, one DOM for both (APG accordion): <h3><button aria-expanded aria-controls>, its sheet right after it.
// Every sheet is in the HTML; a closed one is hidden from sight and from assistive technologies (visibility).
// The scenes draw themselves in and loop softly, only while the room is on screen.
// Reduced motion: the band jumps, nothing fades or draws or loops; each scene shows its finished drawing.
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { ScrollTrigger } from "../../lib/motion";
import { TextLink, UiIcon } from "../global/ui";
import type { Expertise } from "../../app/ateliers/[slug]/data";
import "./expertises.css";

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;
const pad = (n: number) => String(n).padStart(2, "0");
const WIDE = "(min-width: 1024px)";
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function Expertises({ items }: { items: Expertise[] }) {
  const id = useId();
  const n = items.length;
  const root = useRef<HTMLElement>(null);
  const index = useRef<HTMLDivElement>(null);
  const band = useRef<HTMLSpanElement>(null);
  const rows = useRef<(HTMLHeadingElement | null)[]>([]);
  const spy = useRef<ScrollTrigger | null>(null);
  const lock = useRef(-1);                          // a line brought beside the sheet by a click: the scroll waits for it
  const release = useRef(0);
  const [wide, setWide] = useState(false);          // the server renders the phone’s state; CSS lays out both
  const [active, setActive] = useState(0);          // desktop: the one sheet shown
  const [open, setOpen] = useState<number[]>([0]);  // phones: the sheets open

  useEffect(() => {
    const mq = matchMedia(WIDE);
    const sync = () => setWide(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Desktop: while the sheet stays, the scroll walks the index; the line beside the sheet is the one explained.
  useEffect(() => {
    const el = index.current;
    const panel = el?.querySelector<HTMLElement>(".xp-panel");
    if (!wide || !el || !panel) return;
    const top = () => parseFloat(getComputedStyle(panel).top) || 0;
    const pick = (p: number) => {
      const k = Math.max(0, Math.min(n - 1, Math.floor(p * n)));
      if (lock.current >= 0) { if (k !== lock.current) return; lock.current = -1; }
      setActive(k);
    };
    const st = ScrollTrigger.create({
      trigger: el,
      start: () => `top ${top()}px`,
      end: () => `bottom ${top() + panel.offsetHeight}px`,
      invalidateOnRefresh: true,
      onUpdate: self => pick(self.progress),
      onRefresh: self => pick(self.progress),
    });
    spy.current = st;
    return () => { st.kill(); spy.current = null; lock.current = -1; window.clearTimeout(release.current); };
  }, [wide, n]);

  // The band of light under the line explained (desktop).
  useIso(() => {
    const b = band.current, el = index.current;
    if (!b || !el || !wide) return;
    const place = (instant: boolean) => {
      const r = rows.current[active];
      if (!r) return;
      if (instant) b.style.transition = "none";
      b.style.height = r.offsetHeight + "px";
      b.style.transform = `translate3d(0, ${r.offsetTop}px, 0)`;
      b.style.opacity = "1";
      if (instant) { void b.offsetWidth; b.style.removeProperty("transition"); }
    };
    place(!b.style.height);
    const ro = new ResizeObserver(() => place(true));
    ro.observe(el);
    return () => ro.disconnect();
  }, [active, wide]);

  // The scenes play only while the room is on screen.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => el.toggleAttribute("data-play", e.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const choose = (i: number) => {
    if (!wide) { setOpen(o => (o.includes(i) ? o.filter(k => k !== i) : [...o, i])); return; }
    setActive(i);
    const st = spy.current;
    if (!st) return;
    lock.current = i;
    window.clearTimeout(release.current);
    release.current = window.setTimeout(() => { lock.current = -1; }, 1400);
    window.scrollTo({ top: st.start + ((i + .5) / n) * (st.end - st.start), behavior: still() ? "auto" : "smooth" });
  };

  const on = (i: number) => (wide ? i === active : open.includes(i));

  return <section className="xp" id="expertises" ref={root} aria-labelledby={id + "t"} data-hour="nuit">
    <div className="xp-room on-dark sq">
      <div className="ws-grid xp-grid">
        <header className="xp-head">
          <p className="t-caption xp-kicker">En détail · {n} expertises</p>
          <h2 className="t-statement xp-title" id={id + "t"}>Ce que l’atelier Digital fait pour vous</h2>
          <p className="t-lead xp-hint">Chaque expertise expliquée simplement&#8239;: un dessin, une phrase, et ce qu’elle comprend concrètement.
            <span className="xp-hint__how xp-hint__how--wide"> Faites défiler, ou choisissez une ligne.</span>
            <span className="xp-hint__how xp-hint__how--narrow"> Touchez une ligne pour l’ouvrir.</span></p>
        </header>

        <div className="xp-index" ref={index} style={{ "--n": n } as CSSProperties}>
          <span className="xp-band" ref={band} aria-hidden="true" />
          {items.map((t, i) => <Fragment key={t.label}>
            <h3 className="xp-row" ref={el => { rows.current[i] = el; }} style={{ "--row": i + 1 } as CSSProperties}
              data-on={on(i) ? "" : undefined}>
              <button type="button" className="xp-row__btn" id={`${id}b${i}`} aria-expanded={on(i)} aria-controls={`${id}p${i}`}
                onClick={() => choose(i)}>
                {/* no « 01 » before the line (user, 6 Dec. 2026: no numbering in texts and labels; the sheet keeps its
                    « 01 / 10 », a counter) */}
                <span className="xp-row__words">
                  <span className="t-index xp-row__label">{t.label}</span>
                  <span className="t-lead xp-row__title"><span className="sr-only">{"\u202F: "}</span>{t.title}</span>
                </span>
                <span className="xp-row__icon" aria-hidden="true">
                  <span className="xp-row__plus"><UiIcon name="plus" size={20} /></span>
                  <span className="xp-row__go"><UiIcon name="fleche" size={20} /></span>
                </span>
              </button>
            </h3>
            <div className="xp-panel" id={`${id}p${i}`} data-on={on(i) ? "" : undefined} data-fil-avoid="">
              <div className="xp-panel__clip">
                <div className="xp-sheet on-light sq gaufrage-papier">
                  <div className={"xp-art xp-art--" + t.art} aria-hidden="true"><Art name={t.art} /></div>
                  <div className="xp-copy">
                    <p className="t-caption xp-num"><span>{pad(i + 1)}</span> / {pad(n)} · {t.label}</p>
                    <p className="t-title xp-copy__title">{t.title}</p>
                    <p className="t-body xp-copy__text">{t.text}</p>
                    <p className="t-caption xp-points__k" id={`${id}k${i}`}>Concrètement</p>
                    <ul className="xp-points" role="list" aria-labelledby={`${id}k${i}`}>
                      {t.points.map(p => <li key={p} className="t-ui xp-point">
                        <span className="xp-point__tick" aria-hidden="true"><UiIcon name="valider" size={12} /></span>
                        <span>{p}</span>
                      </li>)}
                    </ul>
                    {t.href && <TextLink kind="go" className="t-ui xp-more" href={t.href}>{t.hrefLabel ?? "En savoir plus"}</TextLink>}
                  </div>
                </div>
              </div>
            </div>
          </Fragment>)}
        </div>
      </div>
    </div>
  </section>;
}

/* ───────────────────────── The scenes: 320 × 200, one line, the Maison’s red as the one accent ───────────────────────── */

const D = { pathLength: 1, className: "d" } as const;   // a line that draws itself in

function Art({ name }: { name: string }) {
  switch (name) {
    case "vitrine": return <svg viewBox="0 0 320 200">
      <rect {...D} x="24" y="18" width="272" height="164" rx="12" />
      <path {...D} d="M24 42h272" />
      <circle className="f" cx="40" cy="30" r="3" /><circle className="f" cx="52" cy="30" r="3" /><circle className="f" cx="64" cy="30" r="3" />
      <rect className="bar b1" x="44" y="62" width="120" height="10" rx="5" />
      <rect className="bar b2" x="44" y="84" width="96" height="6" rx="3" />
      <rect className="bar b3" x="44" y="98" width="108" height="6" rx="3" />
      <rect className="bar b4" x="44" y="112" width="80" height="6" rx="3" />
      <rect className="img" x="184" y="60" width="92" height="74" rx="8" />
      <path className="img-sun" d="M196 124l22-26 16 18 12-12 20 20z" />
      <rect className="cta" x="44" y="138" width="78" height="24" rx="12" />
      <path className="cursor" d="M0 0l0 16 4.5-4 3 7 3-1.4-3-7 6 0z" />
    </svg>;
    case "boutique": return <svg viewBox="0 0 320 200">
      <rect {...D} x="34" y="22" width="122" height="156" rx="12" />
      <rect className="img" x="48" y="36" width="94" height="72" rx="8" />
      <path {...D} d="M88 48h14v10c8 4 11 10 11 18v22H77V76c0-8 3-14 11-18z" /><path {...D} d="M77 80h36" />
      <rect className="bar b1" x="48" y="120" width="70" height="8" rx="4" />
      <rect className="bar b2" x="48" y="134" width="40" height="6" rx="3" />
      <rect className="cta" x="48" y="148" width="94" height="20" rx="10" />
      <g className="parcel"><rect x="-8" y="-8" width="16" height="16" rx="3" /></g>
      <path {...D} d="M206 98h12l14 52h52l12-38h-70" />
      <circle {...D} cx="240" cy="162" r="6" /><circle {...D} cx="278" cy="162" r="6" />
      <g className="badge"><circle cx="292" cy="96" r="11" /><path d="M287 96l4 4 7-8" /></g>
    </svg>;
    case "app": return <svg viewBox="0 0 320 200">
      <rect {...D} x="112" y="8" width="96" height="184" rx="18" />
      <path {...D} d="M146 20h28" />
      <rect className="track" x="126" y="34" width="68" height="4" rx="2" /><rect className="prog" x="126" y="34" width="68" height="4" rx="2" />
      {[0, 1, 2, 3].map(k => <g key={k} className={"row r" + k}>
        <rect x="124" y={52 + k * 32} width="72" height="24" rx="6" />
        <circle cx="137" cy={64 + k * 32} r="5" />
        <rect className="bar" x="148" y={61 + k * 32} width={36 - k * 4} height="6" rx="3" />
      </g>)}
      <path className="tick" pathLength={1} d="M134.5 64l2 2.5 4.5-5" />
      <path className="tick t2" pathLength={1} d="M134.5 96l2 2.5 4.5-5" />
    </svg>;
    case "extranet": return <svg viewBox="0 0 320 200">
      <g className="doc d1"><rect x="138" y="46" width="44" height="58" rx="5" /><path d="M146 62h28M146 72h22M146 82h26" /></g>
      <g className="doc d2"><rect x="138" y="46" width="44" height="58" rx="5" /><path d="M146 62h28M146 72h22M146 82h26" /></g>
      <g className="doc d3"><rect x="138" y="46" width="44" height="58" rx="5" /><path d="M146 62h28M146 72h22M146 82h26" /></g>
      <path className="shackle" d="M146 120v-14a14 14 0 0 1 28 0v14" />
      <rect {...D} x="136" y="118" width="48" height="40" rx="8" />
      <circle className="key" cx="160" cy="134" r="4" /><path className="key-l" d="M160 138v8" />
      <path {...D} d="M60 178h200" />
    </svg>;
    case "crm": return <svg viewBox="0 0 320 200">
      <rect {...D} x="20" y="62" width="96" height="76" rx="10" />
      <text x="32" y="84">Votre site</text>
      <rect className="bar b1" x="32" y="96" width="70" height="6" rx="3" /><rect className="bar b2" x="32" y="108" width="54" height="6" rx="3" />
      <rect className="cta" x="32" y="120" width="44" height="10" rx="5" />
      <rect {...D} x="204" y="44" width="96" height="112" rx="10" />
      <text x="216" y="66">Votre CRM</text>
      {[0, 1, 2, 3].map(k => <g key={k} className={"crm-row c" + k}><rect x="216" y={78 + k * 18} width="72" height="12" rx="4" /></g>)}
      <path {...D} className="d wire" d="M116 100C160 100 160 100 204 100" />
      <circle className="pulse p1" r="4" /><circle className="pulse p2" r="4" /><circle className="pulse p3" r="4" />
    </svg>;
    case "trois-d": return <div className="cube-stage">
      <div className="cube">{["f", "b", "l", "r", "t", "u"].map(f => <i key={f} className={"face " + f} />)}</div>
      <div className="swatches"><b /><b /><b /></div>
    </div>;
    case "seo": return <svg viewBox="0 0 320 200">
      <rect {...D} x="28" y="16" width="264" height="32" rx="16" />
      <circle {...D} cx="48" cy="32" r="6" /><path {...D} d="M52.5 36.5l5 5" />
      <text className="typed" x="66" y="36">stand de salon sur mesure</text>
      <rect className="caret" x="66" y="24" width="1.5" height="16" />
      <g className="res s1"><rect x="28" y="62" width="264" height="32" rx="8" /><rect className="bar" x="40" y="71" width="120" height="6" rx="3" /><rect className="bar" x="40" y="82" width="180" height="4" rx="2" /></g>
      <g className="res s2"><rect x="28" y="102" width="264" height="32" rx="8" /><rect className="bar" x="40" y="111" width="96" height="6" rx="3" /><rect className="bar" x="40" y="122" width="160" height="4" rx="2" /></g>
      <g className="res you"><rect x="28" y="142" width="264" height="32" rx="8" /><rect className="bar" x="40" y="151" width="110" height="6" rx="3" /><rect className="bar" x="40" y="162" width="170" height="4" rx="2" /><text x="236" y="161">vous</text></g>
    </svg>;
    case "geo": return <svg viewBox="0 0 320 200">
      <g className="q"><rect x="104" y="16" width="200" height="34" rx="14" /><text x="120" y="37">Qui crée des stands sur mesure ?</text></g>
      <g className="a"><rect x="20" y="64" width="212" height="74" rx="14" />
        <g className="dots"><circle cx="44" cy="101" r="3" /><circle cx="56" cy="101" r="3" /><circle cx="68" cy="101" r="3" /></g>
        <rect className="bar b1" x="36" y="80" width="170" height="6" rx="3" /><rect className="bar b2" x="36" y="94" width="150" height="6" rx="3" /><rect className="bar b3" x="36" y="108" width="120" height="6" rx="3" />
      </g>
      <g className="src"><rect x="36" y="148" width="104" height="24" rx="12" /><text x="50" y="164">votre-site.fr</text></g>
      <path className="link-l" pathLength={1} d="M88 148V128" />
    </svg>;
    case "ads": return <svg viewBox="0 0 320 200">
      <circle {...D} cx="160" cy="100" r="78" /><circle {...D} cx="160" cy="100" r="54" /><circle {...D} cx="160" cy="100" r="30" />
      <circle className="core" cx="160" cy="100" r="8" />
      <circle className="ring" cx="160" cy="100" r="8" />
      {[[40, 40], [276, 58], [56, 168], [282, 160], [30, 110], [248, 20]].map(([x, y], k) => <circle key={k} className={"aud u" + k} cx={x} cy={y} r="4" />)}
      <circle className="hit" cx="160" cy="100" r="5" />
    </svg>;
    case "suivi": return <svg viewBox="0 0 320 200">
      {["Mobile", "Ordinateur", "Clavier", "Mise en ligne"].map((w, k) => <g key={w} className={"chk k" + k} transform={`translate(0 ${30 + k * 38})`}>
        <rect x="36" y="0" width="22" height="22" rx="6" />
        <path className="tick" pathLength={1} d="M41 11.5l4.5 4.5 8-9" />
        <text x="72" y="16">{w}</text>
      </g>)}
      <g className="gear"><path d="M246 70l6-2 2-10h12l2 10 6 2 8-6 8 8-6 8 2 6 10 2v12l-10 2-2 6 6 8-8 8-8-6-6 2-2 10h-12l-2-10-6-2-8 6-8-8 6-8-2-6-10-2v-12l10-2 2-6-6-8 8-8z" /><circle cx="260" cy="100" r="12" /></g>
    </svg>;
    default: return null;
  }
}
