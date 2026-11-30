"use client";

/* ════════════════════════════════════════════════════════════════════
   The index of a cahier page (direction §4.17). Owner: cahier.
   · ≥ 1024: a sticky « Sommaire » on columns 1–3. Scroll-spy: the article under the reading line (32 % of the
     screen) is in ink, with a 2 px Maison red bar on its words (the label’s line box, not the 44 px row) that
     glides to it (.45 s mm-out, transform only); a 1 px hairline beside the list fills with the reading
     (scaleY). Links glide to their article (« coupe franche » beyond two screens), update the hash (shareable
     anchors) and move focus to the article. When the end of the text pushes the index up, it fades over its
     last 56 px and leaves the focus order: it never reaches the header’s capsules.
   · < 1024: a glass « Sommaire » pill in the thumb zone, « 3 sur 9 », whose hairline fills with the reading; it
     appears once the title and the lead have gone under the header, steps aside while the page’s own action
     is in the bottom 128 px, and leaves before the colophon. It opens a sheet (phones: from the bottom, drag to
     dismiss; tablets: grows out of the pill) with the articles and the four documents; when a document is
     chosen the sheet plays its way back while the route starts (mm:route-start), never over the cover.
   ════════════════════════════════════════════════════════════════════ */
import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { path } from "../../lib/maison";
import { MQ, scrollToTarget } from "../../lib/motion";
import { UiIcon, pillClass } from "../global/ui";
import { useSheet } from "../consent/sheet";
import { CAHIER, type CahierSlug } from "./cahier";

type Item = { id: string; title: string };
const NNBSP = " ";

export default function LegalToc({ articles, current }: { articles: Item[]; current: CahierSlug }) {
  const [active, setActive] = useState(0);
  const [pill, setPill] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const pillFill = useRef<HTMLSpanElement>(null);
  const pillBtn = useRef<HTMLButtonElement>(null);
  const sheetTitle = useRef<HTMLHeadingElement>(null);
  const nav = useRef<HTMLElement>(null);
  const pending = useRef<string | null>(null);
  const activeRef = useRef(0);
  const lockUntil = useRef(0);

  const go = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const i = articles.findIndex(a => a.id === id);
    if (i >= 0) { activeRef.current = i; setActive(i); }
    lockUntil.current = performance.now() + 1400; // the spy waits while the glide lands
    try { history.replaceState(history.state, "", "#" + id); } catch { /* sandboxed */ }
    scrollToTarget(el, { offset: -(headPx() + 40) });
  }, [articles]);

  const sheet = useSheet({
    onClosed: () => {
      const id = pending.current;
      pending.current = null;
      if (id) window.requestAnimationFrame(() => go(id));
    },
  });

  /* Scroll-spy and reading progress (one rAF per scroll frame). */
  useEffect(() => {
    const sections = articles.map(a => document.getElementById(a.id));
    const text = document.getElementById("cahier-texte");
    const main = document.getElementById("contenu");
    const head = main?.querySelector<HTMLElement>(".cahier-head") ?? null;
    let stick = 0;
    const measure = () => { stick = nav.current ? parseFloat(getComputedStyle(nav.current).top) || 0 : 0; };
    let raf = 0;
    const update = () => {
      raf = 0;
      if (!text) return;
      const vh = window.innerHeight;
      const line = vh * 0.32;
      const r = text.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (line - r.top) / Math.max(1, r.height - (vh - line))));
      let idx = 0;
      sections.forEach((s, i) => { if (s && s.getBoundingClientRect().top <= line) idx = i; });
      if (p >= 0.995) idx = sections.length - 1;
      if (idx !== activeRef.current && performance.now() > lockUntil.current) { activeRef.current = idx; setActive(idx); }
      if (fill.current) fill.current.style.transform = `scaleY(${p.toFixed(4)})`;
      if (pillFill.current) pillFill.current.style.transform = `scaleX(${p.toFixed(4)})`;
      // The index, pushed up by the end of the text, fades over its last 56 px before the header’s capsules.
      const n = nav.current;
      if (n && stick) {
        const o = Math.min(1, Math.max(0, (n.getBoundingClientRect().top - (stick - 56)) / 56));
        n.style.opacity = o >= 1 ? "" : o.toFixed(3);
        n.style.visibility = o <= 0.01 ? "hidden" : "";
      }
      // Phones and tablets: the pill once the head is under the header, never over the page’s own action.
      const end = main ? main.getBoundingClientRect().bottom : Infinity;
      const headGone = !head || head.getBoundingClientRect().bottom < headPx() + 8;
      let action = false;
      main?.querySelectorAll<HTMLElement>(".cahier-action, [data-pill-guard]").forEach(a => {
        const b = a.getBoundingClientRect();
        if (b.bottom > vh - 128 && b.top < vh) action = true;
      });
      setPill(headGone && r.top < vh * 0.8 && end > vh * 0.92 && !action);
    };
    const schedule = () => { if (!raf) raf = window.requestAnimationFrame(update); };
    const onResize = () => { measure(); schedule(); };
    measure();
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", onResize);
    };
  }, [articles]);

  /* The red bar glides to the active link (measured, transform only). */
  useEffect(() => {
    const ol = list.current, m = mark.current;
    if (!ol || !m) return;
    const place = () => {
      // On the words: the label’s line box (20 px for one line), not the 44 px row.
      const label = ol.querySelectorAll<HTMLElement>(".cahier-toc__label")[active];
      if (!label) return;
      const rail = m.offsetParent as HTMLElement | null;
      const top = label.getBoundingClientRect().top - (rail ? rail.getBoundingClientRect().top : 0);
      m.style.transform = `translate3d(0, ${top.toFixed(1)}px, 0) scaleY(${label.offsetHeight.toFixed(1)})`;
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(ol);
    return () => ro.disconnect();
  }, [active]);

  const onLink = (event: ReactMouseEvent<HTMLAnchorElement>, id: string) => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    go(id);
  };
  const onSheetLink = (event: ReactMouseEvent<HTMLAnchorElement>, id: string) => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    pending.current = id;
    sheet.close();
  };
  // A document in the sheet: the régisseur takes the click (its capture listener) and waits ≤ .45 s for an open
  // dialog; the sheet plays its way back in .34 s on mm:route-start (below). The current document only closes it.
  const onSheetDoc = (event: ReactMouseEvent<HTMLAnchorElement>, here: boolean) => {
    if (!here || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    sheet.close();
  };
  useEffect(() => {
    const onRoute = () => { if (sheet.dialog.current?.open) sheet.close(true); };
    window.addEventListener("mm:route-start", onRoute);
    return () => window.removeEventListener("mm:route-start", onRoute);
  }, [sheet.close, sheet.dialog]);
  const openSheet = () => {
    const mobile = window.matchMedia(MQ.mobile).matches;
    const b = pillBtn.current;
    sheet.open(mobile ? "bottom" : "grow", {
      origin: !mobile && b ? b.getBoundingClientRect() : null, opener: b, focus: () => sheetTitle.current,
    });
  };

  const n = articles.length;
  return <>
    <nav ref={nav} className="cahier-toc" aria-labelledby="cahier-toc-title" data-print="none">
      <p className="cahier-toc__title t-caption" id="cahier-toc-title">Sommaire</p>
      <div className="cahier-toc__rail">
        <span className="cahier-toc__track" aria-hidden="true"><span className="cahier-toc__fill" ref={fill}/></span>
        <span className="cahier-toc__mark" ref={mark} aria-hidden="true"/>
        <ol className="cahier-toc__list" ref={list}>
          {articles.map((a, i) => <li key={a.id}>
            <a className="cahier-toc__link" href={"#" + a.id} aria-current={i === active ? "location" : undefined}
              onClick={e => onLink(e, a.id)}>
              <span className="cahier-toc__n" aria-hidden="true">{i + 1}</span>
              <span className="cahier-toc__label">{a.title}</span>
            </a>
          </li>)}
        </ol>
      </div>
      <button type="button" className="cahier-toc__print t-caption" onClick={() => window.print()}>Imprimer</button>
    </nav>

    <div className="cahier-pill-wrap" data-on={pill ? "" : undefined} data-floating="" data-print="none">
      <button type="button" ref={pillBtn} className="cahier-pill glass" aria-haspopup="dialog" onClick={openSheet}
        tabIndex={pill ? 0 : -1} aria-hidden={pill ? undefined : true}>
        <span className="cahier-pill__bar" aria-hidden="true"><span className="cahier-pill__fill" ref={pillFill}/></span>
        <span className="cahier-pill__label">Sommaire</span>
        <span className="cahier-pill__n"><span className="sr-only">, article </span>{active + 1}{NNBSP}sur{NNBSP}{n}</span>
      </button>
    </div>

    <dialog ref={sheet.dialog} className="mmc-sheet cahier-sheet" aria-labelledby="cahier-sheet-title"
      onKeyDown={sheet.onKeyDown} onCancel={sheet.onCancel} onClose={sheet.onClose}>
      <div className="mmc-sheet__veil" ref={sheet.veil} onClick={sheet.onVeil}/>
      <div className="mmc-sheet__shade cahier-sheet__box" ref={sheet.shade} aria-hidden="true"/>
      <div className="mmc-sheet__card cahier-sheet__box on-light" ref={sheet.card} tabIndex={-1}>
        <div className="mmc-sheet__head" data-sheet-content="" {...sheet.drag}>
          <span className="mmc-sheet__grab" aria-hidden="true"/>
          <div className="mmc-sheet__row">
            <h2 className="t-title mmc-sheet__title" id="cahier-sheet-title" ref={sheetTitle} tabIndex={-1}>Sommaire</h2>
            <button type="button" className={pillClass("tint", "sm", "mmc-sheet__close")} onClick={() => sheet.close()}>
              <span className="pill__icon" aria-hidden="true"><UiIcon name="fermer"/></span><span className="pill__label">Fermer</span>
            </button>
          </div>
        </div>
        <div className="mmc-sheet__body cahier-sheet__body" data-sheet-content="" data-scroll-native="">
          <ol className="cahier-sheet__list" aria-label="Articles">
            {articles.map((a, i) => <li key={a.id}>
              <a className="cahier-sheet__link" href={"#" + a.id} aria-current={i === active ? "location" : undefined}
                onClick={e => onSheetLink(e, a.id)}>
                <span className="cahier-toc__n" aria-hidden="true">{i + 1}</span>
                <span className="cahier-sheet__label">{a.title}</span>
              </a>
            </li>)}
          </ol>
          <p className="cahier-sheet__group t-caption" id="cahier-sheet-docs">Le cahier</p>
          <ul className="cahier-sheet__docs" aria-labelledby="cahier-sheet-docs">
            {CAHIER.map(d => <li key={d.slug}>
              <a className={pillClass(d.slug === current ? "ink" : "tint", "sm", "cahier-sheet__doc")} href={path(d.href)}
                aria-current={d.slug === current ? "page" : undefined} aria-label={d.short !== d.title ? d.title : undefined}
                onClick={e => onSheetDoc(e, d.slug === current)}>
                <span className="pill__label">{d.short}</span>
              </a>
            </li>)}
          </ul>
        </div>
      </div>
    </dialog>
  </>;
}

function headPx() {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--head");
  return parseFloat(raw) || 72;
}
