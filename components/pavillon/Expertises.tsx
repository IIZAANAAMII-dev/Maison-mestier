"use client";

// « Expertises, en clair » (Anne-Laure, 9 déc. 2026). Owner: intérieurs.
//
// The atelier’s services as search words (indexable HTML), each explained in one plain sentence for someone who
// does not know the trade, beside a small scene drawn in the Maison’s line (paper, ink, a touch of Cachet): the
// shop window fills in, the parcel drops into the basket, the result climbs the search page…
//
// Pattern: WAI-ARIA tabs, automatic activation (← → Home End). A sheet of ink slides under the chosen word. Every
// panel stays in the HTML (stacked in one grid cell, so the sheet never changes height); only the chosen one is
// visible. The scenes draw themselves in, then loop softly, and only while the sheet is on screen.
// Reduced motion: no slide, no drawing, no loop; each scene shows its finished drawing.
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Expertise } from "../../app/ateliers/[slug]/data";
import "./expertises.css";

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

export default function Expertises({ items }: { items: Expertise[] }) {
  const id = useId();
  const [on, setOn] = useState(0);
  const root = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const ink = useRef<HTMLSpanElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  // The sheet of ink follows the chosen word (it wraps: x, y, width and height all move).
  useIso(() => {
    const l = list.current, i = ink.current;
    if (!l || !i) return;
    const place = (instant: boolean) => {
      const t = tabs.current[on];
      if (!t) return;
      if (instant) i.style.transition = "none";
      i.style.width = t.offsetWidth + "px";
      i.style.height = t.offsetHeight + "px";
      i.style.transform = `translate3d(${t.offsetLeft}px, ${t.offsetTop}px, 0)`;
      i.style.opacity = "1";
      if (instant) { void i.offsetWidth; i.style.removeProperty("transition"); }
    };
    place(!i.style.width);
    // the one-line strip (phones): bring the chosen word into view, sideways only
    const t = tabs.current[on];
    if (t && l.scrollWidth > l.clientWidth) {
      const x = t.offsetLeft - (l.clientWidth - t.offsetWidth) / 2;
      l.scrollTo({ left: Math.max(0, x), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
    const ro = new ResizeObserver(() => place(true));
    ro.observe(l);
    return () => ro.disconnect();
  }, [on]);

  // The scenes play only while the sheet is on screen.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => el.toggleAttribute("data-play", e.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const n = items.length;
    const to = e.key === "ArrowRight" || e.key === "ArrowDown" ? (on + 1) % n
      : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (on - 1 + n) % n
      : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    setOn(to);
    tabs.current[to]?.focus();
  };

  const pad = (n: number) => String(n).padStart(2, "0");

  return <section className="xp" ref={root} aria-labelledby={id + "t"}>
    <p className="t-caption xp-kicker">En clair</p>
    <h3 className="t-title xp-title" id={id + "t"}>Ce que l’atelier Digital fait pour vous</h3>
    <p className="t-body xp-hint">Choisissez un mot&#8239;: on vous l’explique en une phrase.</p>

    <div className="xp-tabs" role="tablist" aria-label="Nos expertises" ref={list} onKeyDown={onKey}>
      <span className="xp-ink" ref={ink} aria-hidden="true" />
      {items.map((t, i) => <button key={t.label} type="button" role="tab" className="t-caption xp-tab"
        ref={el => { tabs.current[i] = el; }}
        id={`${id}tab${i}`} aria-controls={`${id}panel${i}`} aria-selected={i === on} tabIndex={i === on ? 0 : -1}
        onClick={() => setOn(i)}>
        {t.label}
      </button>)}
    </div>

    <div className="xp-sheet sq gaufrage-papier">
      {items.map((t, i) => <div key={t.label} className="xp-panel" role="tabpanel" id={`${id}panel${i}`}
        aria-labelledby={`${id}tab${i}`} data-on={i === on ? "" : undefined} aria-hidden={i !== on} inert={i !== on}>
        <div className={"xp-art xp-art--" + t.art} aria-hidden="true"><Art name={t.art} /></div>
        <div className="xp-copy">
          <p className="t-caption xp-num"><span>{pad(i + 1)}</span> / {pad(items.length)} · {t.label}</p>
          <p className="t-lead xp-copy__title">{t.title}</p>
          <p className="t-body xp-copy__text">{t.text}</p>
          {t.href && <a className="t-ui link xp-more" href={t.href}>{t.hrefLabel ?? "En savoir plus"} <span aria-hidden="true">→</span></a>}
        </div>
      </div>)}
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
