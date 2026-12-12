"use client";

/* ════════════════════════════════════════════════════════════════════
   « Le fil » of an atelier page (the developer, 10 déc. 2026: « un guidage UX ultra clair »). Owner: intérieurs.
   The page’s chapters, always at hand; the cahier’s « Sommaire » pill (components/legal/LegalToc.tsx) is its model.
   · A glass pill in the thumb zone, at every size: the current chapter, its number and its name, which roll to the
     next one the way the page goes (down: up and out; up: down and out). Under them a hairline cut in as many
     segments as the page has chapters, each as long as its chapter and filled with the reading: how many, how
     long, where you are.
   · It opens « Chapitres », the house sheet (phones: from the bottom, drag to dismiss; larger: grows out of the
     pill): every chapter with its number, its name and what it holds, in two columns on larger screens; the one being read
     carries the current-page dot. A choice glides there (« coupe franche » beyond two screens; reduced motion: a
     jump), updates the hash (shareable) and moves the focus to the chapter’s title.
   · The pill rises once the first chapter is being read, steps aside while the page’s own action is in the bottom
     128 px or while a pinned sheet would be under it ([data-fil-avoid]: the expertises on a short screen), leaves
     with the red room; the menu, a dialog, a route and (on smaller screens) the cookie note hide it.
   · Its glass is the ground’s under it: porcelain on day, smoked on night and on the red room, like the header.
   · Keyboard: first in the page’s order, like a skip link: focused, it shows wherever the page is.
   HTML first: the chapters are the page’s own titles (h2 ids); without script nothing here is needed to read it.
   ════════════════════════════════════════════════════════════════════ */
import { useCallback, useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { MQ, scrollToTarget } from "../../lib/motion";
import { groundOf, type Ground } from "../../lib/motion/light";
import { UiIcon, pillClass } from "../global/ui";
import { useSheet } from "../consent/sheet";
import "./fil.css";

/** A chapter: the id of its title (or of its section), the name the fil gives it, and what it holds. */
export type Chapter = { id: string; label: string; note: string };

const pad = (n: number) => String(n).padStart(2, "0");
const LINE = 0.4; // the reading line, from the top of the screen

/* The glass follows the ground under the pill, as the header’s capsules follow theirs (header-motion.css):
   porcelain on day, smoked night on night, smoked lacquer on the red room; the house’s own glass classes. */
const GLASS: Record<Ground, string> = { jour: "glass", nuit: "glass-dark on-dark", laque: "glass-red on-red" };
// what floats over the page is never its ground (the header’s own list, HeaderClient.tsx)
const CHROME = ".fil, .mm-head, .mm-sommaire, .mm-sommaire-veil, .mm-fen-flight, [data-chrome-skip], .mm-route, dialog";
/** The ground at a point of the screen: the section root that declares one (data-hour), else the day. */
function groundAt(x: number, y: number): Ground {
  for (const node of document.elementsFromPoint(x, y)) {
    if (node === document.documentElement || node === document.body) break;
    if (node.closest(CHROME)) continue;
    const host = node.closest("body [data-chrome-ground], body [data-hour]");
    if (!host) return "jour";
    return groundOf(host.hasAttribute("data-chrome-ground") ? host.getAttribute("data-ground") : host.getAttribute("data-hour")) ?? "jour";
  }
  return "jour";
}

export default function Fil({ chapters }: { chapters: Chapter[] }) {
  const n = chapters.length;
  const [active, setActive] = useState(-1);
  const [on, setOn] = useState(false);
  const [ground, setGround] = useState<Ground>("jour");
  const activeRef = useRef(-1);
  const lockUntil = useRef(0);
  const segs = useRef<(HTMLSpanElement | null)[]>([]);
  const fills = useRef<(HTMLSpanElement | null)[]>([]);
  const pill = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const pending = useRef<string | null>(null);

  const go = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const i = chapters.findIndex(c => c.id === id);
    if (i >= 0) { activeRef.current = i; setActive(i); }
    lockUntil.current = performance.now() + 1400; // the spy waits while the glide lands
    try { history.replaceState(history.state, "", "#" + id); } catch { /* sandboxed */ }
    scrollToTarget(el);
  }, [chapters]);

  const sheet = useSheet({
    onClosed: () => {
      const id = pending.current;
      pending.current = null;
      if (id) window.requestAnimationFrame(() => go(id));
    },
  });

  /* Where the reading is: the chapter under the reading line, each segment’s fill, whether the pill shows. */
  useEffect(() => {
    const els = chapters.map(c => document.getElementById(c.id));
    const main = document.getElementById("contenu");
    const room = main?.querySelector<HTMLElement>(".ws-action") ?? null;
    const guard = main?.querySelector<HTMLElement>(".ws-action__pill") ?? null;
    // what the pill must never cover while it is pinned (the expertises’ still sheet, on a short screen)
    const avoid = Array.from(main?.querySelectorAll<HTMLElement>("[data-fil-avoid]") ?? []);
    let pinned: { el: HTMLElement; top: number }[] = [];
    let zone = { top: Infinity, left: 0, right: 0, height: 0 }; // the pill at rest, without its rise
    let raf = 0, lengths = "", dirty = true;
    const measure = () => {
      pinned = avoid.flatMap(el => {
        const cs = getComputedStyle(el);
        return cs.position === "sticky" ? [{ el, top: parseFloat(cs.top) || 0 }] : [];
      });
      const b = pill.current, nav = b?.parentElement;
      if (b && nav) {
        const r = b.getBoundingClientRect(), rise = new DOMMatrixReadOnly(getComputedStyle(nav).transform).m42;
        zone = { top: r.top - rise, left: r.left, right: r.right, height: r.height };
      }
    };
    const update = () => {
      raf = 0;
      if (dirty) { dirty = false; measure(); }
      // every reading first…
      const vh = window.innerHeight, y = window.scrollY, line = y + vh * LINE;
      const tops = els.map(e => (e ? e.getBoundingClientRect().top + y : Infinity));
      const roomBox = room?.getBoundingClientRect();
      const end = roomBox ? roomBox.bottom + y : tops[n - 1] + vh;
      let guarded = false;
      if (guard) { const b = guard.getBoundingClientRect(); guarded = b.bottom > vh - 128 && b.top < vh; }
      if (!guarded) guarded = pinned.some(({ el, top }) => {
        const r = el.getBoundingClientRect();
        return r.top <= top + 1 && r.bottom > zone.top - 8 && r.left < zone.right && r.right > zone.left;
      });
      const past = !!roomBox && roomBox.bottom < vh * 0.5;
      const under = zone.height ? groundAt((zone.left + zone.right) / 2, zone.top + zone.height / 2) : "jour";
      // …then the writing
      const lens = tops.map((t, i) => Math.max(1, (i < n - 1 ? tops[i + 1] : end) - t));
      // a segment is as long as its chapter (measured again whenever the page’s layout moves)
      const key = lens.map(l => Math.round(l / 8)).join(",");
      if (key !== lengths) {
        lengths = key;
        segs.current.forEach((s, i) => { if (s) s.style.flexGrow = Number.isFinite(lens[i]) ? lens[i].toFixed(0) : "1"; });
      }
      let idx = -1;
      tops.forEach((t, i) => { if (t <= line) idx = i; });
      fills.current.forEach((f, i) => {
        if (!f) return;
        const p = Math.min(1, Math.max(0, (line - tops[i]) / lens[i]));
        f.style.transform = `scaleX(${(Number.isFinite(p) ? p : 0).toFixed(4)})`;
      });
      if (idx !== activeRef.current && performance.now() > lockUntil.current) { activeRef.current = idx; setActive(idx); }
      setOn(idx >= 0 && !guarded && !past);
      setGround(under); // (React keeps the same value without a render)
    };
    const schedule = () => { if (!raf) raf = window.requestAnimationFrame(update); };
    const remeasure = () => { dirty = true; schedule(); };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", remeasure);
    // an answer that opens, a picture that arrives, a font that lands: the page’s length moves without a scroll
    const ro = new ResizeObserver(remeasure);
    if (main) ro.observe(main);
    if (pill.current) ro.observe(pill.current);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", remeasure);
      ro.disconnect();
    };
  }, [chapters, n]);

  // A route leaving: the sheet plays its way back fast (the régisseur waits for an open dialog).
  useEffect(() => {
    const onRoute = () => { if (sheet.dialog.current?.open) sheet.close(true); };
    window.addEventListener("mm:route-start", onRoute);
    return () => window.removeEventListener("mm:route-start", onRoute);
  }, [sheet.close, sheet.dialog]);

  const openSheet = () => {
    const mobile = window.matchMedia(MQ.mobile).matches;
    const b = pill.current;
    sheet.open(mobile ? "bottom" : "grow", {
      origin: !mobile && b ? b.getBoundingClientRect() : null, opener: b, focus: () => title.current,
    });
  };
  const onSheetLink = (event: ReactMouseEvent<HTMLAnchorElement>, id: string) => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    pending.current = id;
    sheet.close();
  };

  if (!n) return null;
  const shown = Math.max(0, active);
  return <>
    <nav className="fil" aria-label="Chapitres de la page" data-on={on ? "" : undefined} data-print="none">
      <button type="button" ref={pill} className={`fil-pill t-ui ${GLASS[ground]}`} aria-haspopup="dialog" onClick={openSheet}>
        <span className="sr-only">{`Chapitres, ${shown + 1} sur ${n}${" "}: ${chapters[shown].label}`}</span>
        {/* every name in one cell: the pill keeps the width of the longest, the current one rolls in */}
        <span className="fil-pill__names" aria-hidden="true">
          {chapters.map((c, i) => <span key={c.id} className="fil-pill__name" data-at={i === shown ? "on" : i < shown ? "before" : "after"}>
            <span className="fil-pill__n">{pad(i + 1)}</span>{c.label}
          </span>)}
        </span>
        <span className="fil-pill__icon" aria-hidden="true"><UiIcon name="deplier" size={16} /></span>
        <span className="fil-pill__bar" aria-hidden="true">
          {chapters.map((c, i) => <span key={c.id} className="fil-pill__seg" ref={el => { segs.current[i] = el; }}>
            <span className="fil-pill__fill" ref={el => { fills.current[i] = el; }} />
          </span>)}
        </span>
      </button>
    </nav>

    <dialog ref={sheet.dialog} className="mmc-sheet fil-sheet" aria-labelledby="fil-sheet-title"
      onKeyDown={sheet.onKeyDown} onCancel={sheet.onCancel} onClose={sheet.onClose}>
      <div className="mmc-sheet__veil" ref={sheet.veil} onClick={sheet.onVeil} />
      <div className="mmc-sheet__shade fil-sheet__box" ref={sheet.shade} aria-hidden="true" />
      <div className="mmc-sheet__card fil-sheet__box on-light" ref={sheet.card} tabIndex={-1}>
        <div className="mmc-sheet__head" data-sheet-content="" {...sheet.drag}>
          <span className="mmc-sheet__grab" aria-hidden="true" />
          <div className="mmc-sheet__row">
            <div className="fil-sheet__titles">
              <h2 className="t-title mmc-sheet__title" id="fil-sheet-title" ref={title} tabIndex={-1}>Chapitres</h2>
              <p className="t-caption fil-sheet__where">{`Vous lisez le chapitre ${shown + 1} sur ${n}.`}</p>
            </div>
            <button type="button" className={pillClass("tint", "sm", "mmc-sheet__close")} onClick={() => sheet.close()}>
              <span className="pill__icon" aria-hidden="true"><UiIcon name="fermer" /></span><span className="pill__label">Fermer</span>
            </button>
          </div>
        </div>
        <div className="mmc-sheet__body fil-sheet__body" data-sheet-content="" data-scroll-native="">
          <ol className="fil-sheet__list" aria-label="Chapitres" style={{ ["--rows" as string]: Math.ceil(n / 2) }}>
            {chapters.map((c, i) => <li key={c.id} style={{ ["--i" as string]: i }}>
              <a className="fil-sheet__link" href={"#" + c.id} aria-current={i === active ? "location" : undefined}
                onClick={e => onSheetLink(e, c.id)}>
                <span className="t-ui fil-sheet__n" aria-hidden="true">{pad(i + 1)}</span>
                <span className="fil-sheet__words">
                  <span className="t-lead fil-sheet__label">{c.label}</span>
                  <span className="t-caption fil-sheet__note">{c.note}</span>
                </span>
                <span className="fil-sheet__go" aria-hidden="true"><UiIcon name="fleche" size={18} /></span>
              </a>
            </li>)}
          </ol>
        </div>
      </div>
    </dialog>
  </>;
}
