"use client";

/* ════════════════════════════════════════════════════════════════════
   « Une note, pas un mur » (direction §4.11, §5.4 U4, §8 K-1 / K-2, §9.4, §9.9, §9.10 #6). Owner: cahier.
   The cookie note, and its preferences dialog « Gérer les cookies ».
   Truth: the site sets no cookie and loads no audience tool (components/consent/consent.ts, storage.ts).
   · Desktop: two lines and two small pills (344 × 136, ≤ 140), glass, e2, bottom right at 24 px, 1.2 s after
     the route settles. Never over a stage: on the home it waits until the stand film has left the screen, on the
     laboratoire until the live stand has. It rises from under the screen's bottom edge in .9 s mm-sheet, whole and
     opaque, and steps aside down the same way. (7 Dec, night, a real iPhone over the études: it used to fade in, its
     words a beat after it; for a third of a second a half-clear grey card let the page's own text show through it,
     with only its title on it. It no longer fades in over the page.)
   · Phones: one line and two pills (100 px, ≤ 112), full width minus 24 px, after 60 svh of scroll.
   · It never covers a control, a title or a lead, a large picture or render, another floating bar or a pinned
     scene (a page’s subject): a 12-point probe over its rect (every 120 ms while it shows) makes it step aside (.2 s) and come back after 700 ms of clear, idle scroll. It writes no
     --cookie-h any more (nothing stacks above it): it yields, and it steps aside for a toast.
   · It acknowledges, then leaves: « Compris » folds the card into a 44 px pill « Noté » with a check that draws,
     which then leaves. It does not stay for the visit: after 3 screens of scroll (2 on phones) or 12 s on
     screen it folds the same way into « Aucun cookie de suivi » and records that the note was seen (it asks
     for nothing; « Gérer les cookies » reopens everything).
   · The day an audience tool is installed (MESURE_INSTALLEE) the card offers « Refuser », « Accepter » and
     « Personnaliser » at equal weight, and never folds by itself.
   · Hidden while the intro plays, the menu or a dialog is open, a route runs. Reopened by [data-consent-open]
     anywhere and by the window event mm:consent-open (the dialog grows out of the link).
   ════════════════════════════════════════════════════════════════════ */

import { useCallback, useEffect, useRef, useState } from "react";
import { path } from "../../lib/maison";
import { EASE, MQ, gsap, onScroll, prefersReducedMotion, whenIntroDone, whenRouteSettled } from "../../lib/motion";
import { Toggle, UiIcon, pillClass } from "../global/ui";
import {
  CONSENT_OPEN_EVENT, MESURE_INSTALLEE, MESURE_OUTIL, MESURE_OUTILS, acknowledge, getConsent, onConsentChange, setConsent, type Consent,
} from "./consent";
import { useSheet } from "./sheet";
import "./consent.css";

/** QA only (never in production): ?consentement=apercu shows the consent version of the card and dialog. */
function previewConsentMode() {
  if (process.env.NODE_ENV === "production" || typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("consentement") === "apercu";
}

type Phase = "wait" | "card" | "aside" | "fold" | "gone";

/** What the note never covers: a control (a link, a button, a tab, a field). */
const CONTROL = "a[href], button, input, select, textarea, summary, [role='button'], [role='tab'], [role='slider'], [role='switch']";
/** What the note never covers either: a title or a lead (≥ 19 px). Body text may pass under it. */
const TEXT = "h1, h2, h3, h4, p, li, blockquote, figcaption, dt, dd";
/** Stages it never sits on: the stand film of the home, the laboratoire’s live stand (« never over a 3D model »). */
const STAGE = "main .seuil, main .lab-stage";

const mobileNow = () => window.matchMedia(MQ.mobile).matches;

export default function CookieNote() {
  const wrap = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);
  const pill = useRef<HTMLDivElement>(null);
  const pillLabel = useRef<HTMLSpanElement>(null);
  const check = useRef<SVGPathElement>(null);
  const light = useRef<HTMLSpanElement>(null);
  const live = useRef<HTMLParagraphElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [consent, setLocal] = useState<Consent | null>(null);
  const [ask, setAsk] = useState(MESURE_INSTALLEE);
  const askRef = useRef(ask);
  askRef.current = ask;
  const st = useRef({
    phase: "wait" as Phase, tl: null as gsap.core.Animation | null, fromCard: false,
    seen: 0, shownFor: 0, lastY: 0, lastScroll: 0, notBefore: Infinity, asideUntil: 0, lastProbe: 0,
  });

  /* ── Where it may be ─────────────────────────────────────────────── */
  /** True when a control or another floating bar lies under the card (or just above it). `light`, while the page
   *  moves: the card's middle line only (3 hit tests instead of 12; each forced the frame's style and layout pass, and
   *  a shown note cost ≈ 1.5 ms of every scroll frame on a small phone at CPU ×6, 7 Dec). At rest, the full look. */
  const conflict = useCallback((light = false) => {
    const w = wrap.current, c = card.current;
    if (!w || !c) return false;
    // where the card rests (the wrap holds its place): never where it is on its way, or a card waiting under the screen
    // would always find room, come up, find a control, and go down again
    const r = w.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    const vw = window.innerWidth, vh = window.innerHeight;
    const html = document.documentElement, body = document.body;
    const floating = (el: Element) => {
      let n: Element | null = el;
      for (let i = 0; n && n !== body && i < 9; i++, n = n.parentElement) {
        const pos = getComputedStyle(n).position;
        if (pos !== "fixed" && pos !== "sticky") continue;
        const b = n.getBoundingClientRect();
        // a bar in the lower half (the header lives at the top)
        if (b.top > vh * 0.45 && b.height < vh * (pos === "fixed" ? 0.5 : 0.35)) return true;
        // a pinned scene filling the screen (the film, the night gallery, the devices, the colophon): its subject
        if (pos === "sticky" && b.top <= 1 && b.bottom >= vh - 1) return true;
      }
      return false;
    };
    const probe = (x: number, y: number, inside: boolean) => {
      if (y < 0 || y > vh) return false;
      for (const el of document.elementsFromPoint(x, y)) {
        if (el === html || el === body || w.contains(el)) continue;
        if (inside) {
          const ctl = el.closest<HTMLElement>(CONTROL);
          if (ctl && !w.contains(ctl)) {
            const b = ctl.getBoundingClientRect();
            if (b.height <= 120 && b.width < vw * 0.9 && parseFloat(getComputedStyle(ctl).opacity) > 0.1) return true;
          }
          const text = el.closest<HTMLElement>(TEXT);
          if (text && parseFloat(getComputedStyle(text).fontSize) >= 19 && parseFloat(getComputedStyle(text).opacity) > 0.1) return true;
          // the reading of a legal document: nothing floats over its lines (reading comfort)
          if (el.closest(".cahier-text")) return true;
          // the subject of a page: a large picture, render or canvas (the stand, a study, a device)
          const media = el.closest<HTMLElement>("img, picture, canvas, video, svg");
          if (media) { const b = media.getBoundingClientRect(); if (b.width * b.height > vw * vh * 0.12) return true; }
        }
        return floating(el);
      }
      return false;
    };
    const xs = [r.left + 14, r.left + r.width / 2, r.right - 14];
    for (const y of light ? [r.top + r.height / 2] : [r.top + 10, r.top + r.height / 2, r.bottom - 10]) for (const x of xs) if (probe(x, y, true)) return true;
    if (light) return false;
    for (const x of xs) if (probe(x, r.top - 16, false)) return true;
    return false;
  }, []);

  /** Everything but the probe: grounds, chrome, the stage’s first screen, a toast. */
  const roomFor = useCallback(() => {
    const html = document.documentElement;
    if (html.matches("[data-menu-open], [data-modal], [data-route], [data-intro='playing'], [data-intro='aperture']")) return false;
    const now = performance.now();
    if (now < st.current.asideUntil || now < st.current.notBefore) return false;
    const vh = window.innerHeight;
    // never on a stage: it waits until the film (or the live stand) has mostly left the screen
    for (const stage of document.querySelectorAll<HTMLElement>(STAGE)) {
      const b = stage.getBoundingClientRect();
      if (b.bottom > vh * 0.5 && b.top < vh) return false;
    }
    return mobileNow() ? window.scrollY > vh * 0.6 : true;
  }, []);

  /* ── The card in, aside, and away ────────────────────────────────── */
  const mark = (on: boolean) => document.documentElement.toggleAttribute("data-cookie-note", on);

  /** Just under the screen's bottom edge, its shadow with it: where the card comes from and goes to, whole. */
  const under = () => {
    const w = wrap.current;
    return { yPercent: 100, y: (w ? parseFloat(getComputedStyle(w).bottom) || 0 : 0) + 16 };
  };

  const cardIn = useCallback(() => {
    const w = wrap.current, c = card.current;
    if (!w || !c) return;
    const s = st.current;
    s.tl?.kill();
    s.phase = "card";
    w.hidden = false;
    mark(true);
    if (prefersReducedMotion()) {
      s.tl = gsap.fromTo(c, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25, ease: EASE.ui, clearProps: "transform" });
      return;
    }
    // opaque from its first frame, its words on it: it slides up into place (never a see-through card over the page)
    s.tl = gsap.fromTo(c, { autoAlpha: 1, ...under() }, { yPercent: 0, y: 0, duration: 0.9, ease: EASE.sheet, clearProps: "transform" });
  }, []);

  /** Out of the way for now (a control under it, a toast, a route): it comes back when there is room. */
  const stepAside = useCallback((fast = false) => {
    const c = card.current;
    const s = st.current;
    if (!c || s.phase !== "card") return;
    s.tl?.kill();
    s.phase = "aside";
    mark(false);
    if (c.contains(document.activeElement)) document.getElementById("contenu")?.focus({ preventScroll: true });
    s.tl = prefersReducedMotion() || fast
      ? gsap.to(c, { autoAlpha: 0, duration: 0.18, ease: EASE.in })
      : gsap.timeline().to(c, { ...under(), duration: 0.26, ease: EASE.in }).set(c, { autoAlpha: 0 });
  }, []);

  /** Gone for good (an answer, or another tab answered). */
  const cardOut = useCallback(() => {
    const w = wrap.current, c = card.current;
    const s = st.current;
    if (!w || !c || s.phase === "gone" || s.phase === "fold") return;
    const was = s.phase;
    s.tl?.kill();
    s.phase = "gone";
    mark(false);
    const done = () => { w.hidden = true; gsap.set(c, { clearProps: "transform,opacity,visibility" }); };
    if (was !== "card") { done(); return; }
    s.tl = gsap.to(c, prefersReducedMotion()
      ? { autoAlpha: 0, duration: 0.2, ease: EASE.in, onComplete: done }
      : { ...under(), duration: 0.35, ease: EASE.in, onComplete: done });
  }, []);

  /** « Compris », or the note has been seen long enough: the card folds into a small pill, which then leaves. */
  const fold = useCallback((kind: "compris" | "vu") => {
    const w = wrap.current, c = card.current, p = pill.current, tick = check.current;
    const s = st.current;
    if (!w || !c || !p || s.phase === "fold" || s.phase === "gone") return;
    const was = s.phase;
    s.tl?.kill();
    s.phase = "fold";
    mark(false);
    if (c.contains(document.activeElement)) document.getElementById("contenu")?.focus({ preventScroll: true });
    acknowledge();
    if (pillLabel.current) pillLabel.current.textContent = kind === "compris" ? "Noté" : "Aucun cookie de suivi";
    if (kind === "compris" && live.current) live.current.textContent = "Noté.";
    const done = () => {
      s.phase = "gone";
      w.hidden = true;
      gsap.set([c, p], { clearProps: "transform,opacity,visibility" });
    };
    if (was !== "card") { done(); return; }
    const mobile = mobileNow();
    const hold = kind === "compris" ? 1.1 : 1.6;
    if (prefersReducedMotion()) {
      s.tl = gsap.timeline({ onComplete: done })
        .to(c, { autoAlpha: 0, duration: 0.2, ease: EASE.in }, 0)
        .fromTo(p, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: EASE.ui }, 0.1)
        .set(tick, { strokeDashoffset: 0 }, 0)
        .to(p, { autoAlpha: 0, duration: 0.2, ease: EASE.in }, 0.3 + hold);
      return;
    }
    const origin = mobile ? "50% 100%" : "100% 100%";
    s.tl = gsap.timeline({ onComplete: done })
      .to(c, { autoAlpha: 0, scale: 0.96, y: 6, transformOrigin: origin, duration: 0.3, ease: EASE.in }, 0)
      .fromTo(p, { autoAlpha: 0, scale: 0.92, y: 8, transformOrigin: origin }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.5, ease: EASE.sheet }, 0.1)
      .fromTo(tick, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.32, ease: EASE.out }, 0.28)
      .to(p, { autoAlpha: 0, y: 12, duration: 0.35, ease: EASE.in }, 0.6 + hold);
  }, []);

  /* ── The preferences dialog ──────────────────────────────────────── */
  const sheet = useSheet({
    attr: "data-consent-dialog",
    onClosed: () => {
      const s = st.current;
      const fromCard = s.fromCard;
      s.fromCard = false;
      if (!getConsent().decided && fromCard) {
        cardIn();
        window.setTimeout(() => more.current?.focus({ preventScroll: true }), 60);
      } else if (fromCard) {
        document.getElementById("contenu")?.focus({ preventScroll: true });
      }
    },
  });

  const openDialog = useCallback((origin: HTMLElement | null, opener: HTMLElement | null, fromCard = false) => {
    const mobile = mobileNow();
    const r = origin && origin.getClientRects().length ? origin.getBoundingClientRect() : null;
    st.current.fromCard = fromCard;
    if (fromCard) stepAside(true);
    sheet.open(mobile ? "bottom" : "grow", {
      origin: r, opener: fromCard ? null : opener,
      originRadius: fromCard ? 24 : undefined,
      focus: () => title.current,
    });
  }, [stepAside, sheet]);

  /* ── Mount: read the answer; watch for room; listen to the openers ── */
  useEffect(() => {
    if (previewConsentMode()) setAsk(true);
    const first = getConsent();
    setLocal(first);
    const s = st.current;
    const off = onConsentChange(c => {
      setLocal(c);
      if (c.decided && s.phase !== "fold") cardOut();
    });
    let cancelled = false;
    let raf = 0;
    let ticker = 0;

    /** One look at the room: show, step aside, come back, or fold once the note has been seen. */
    const look = () => {
      raf = 0;
      if (cancelled) return;
      if (s.phase === "fold" || s.phase === "gone") { stop(); return; }
      const now = performance.now();
      s.lastProbe = now;
      const idle = now - s.lastScroll;
      const mobile = mobileNow();
      const spent = !askRef.current && (s.seen >= window.innerHeight * (mobile ? 2 : 3) || s.shownFor >= 12);
      if (s.phase === "card") {
        if (!roomFor() || conflict(idle < 250)) { stepAside(); return; }
        if (spent) fold("vu");
        return;
      }
      // Seen, stepped aside, and the visit has moved on: it does not come back (the reading is recorded).
      if (s.phase === "aside" && spent) {
        s.phase = "gone";
        acknowledge();
        if (wrap.current) wrap.current.hidden = true;
        stop();
        return;
      }
      // wait / aside: only when the scroll has settled, and only where it covers nothing
      if (idle < (s.phase === "wait" ? (mobile ? 240 : 600) : 700) || !roomFor()) return;
      const w = wrap.current, c = card.current;
      if (!w || !c) return;
      if (w.hidden) { gsap.set(c, { autoAlpha: 0 }); w.hidden = false; }
      if (conflict()) return;
      cardIn();
    };
    const schedule = () => { if (!raf) raf = window.requestAnimationFrame(look); };

    /* The position comes from the scroller, read once per frame for every listener (lib/motion/scroll onScroll): a
       scroll listener of its own read it after the scenes had written theirs, a forced style pass on each frame. */
    let offScroll: (() => void) | null = null;
    const onMoved = ({ y }: { y: number }) => {
      if (s.phase === "card" || s.phase === "aside") s.seen += Math.abs(y - s.lastY); // once shown, the visit counts
      s.lastY = y;
      s.lastScroll = performance.now();
      if (performance.now() - s.lastProbe > 120) schedule();
    };
    /** Once the note is gone for good, nothing keeps watching. */
    const stop = () => {
      window.clearInterval(ticker);
      ticker = 0;
      offScroll?.();
      offScroll = null;
      window.removeEventListener("resize", schedule);
    };
    const onToast = () => {
      s.asideUntil = performance.now() + 4400;
      if (s.phase === "card") stepAside();
    };
    const onRoute = () => { if (s.phase === "card") stepAside(true); };

    if (!first.decided) {
      (async () => {
        await whenIntroDone();
        await whenRouteSettled();
        if (cancelled || getConsent().decided) return;
        s.lastY = window.scrollY;
        s.lastScroll = 0;
        s.notBefore = performance.now() + (prefersReducedMotion() ? 300 : 1200);
        offScroll = onScroll(onMoved);
        window.addEventListener("resize", schedule);
        ticker = window.setInterval(() => {
          if (s.phase === "card" && document.visibilityState === "visible") s.shownFor += 0.25;
          schedule();
        }, 250);
        schedule();
      })();
    } else s.phase = "gone";

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const el = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-consent-open]:not(html)") : null;
      if (!el || el.closest("dialog")) return;
      event.preventDefault();
      openDialog(el, el);
    };
    const onOpen = (event: Event) => {
      const origin = (event as CustomEvent<{ origin?: HTMLElement | null }>).detail?.origin ?? null;
      openDialog(origin, origin ?? (document.activeElement as HTMLElement | null));
    };
    const onLeave = () => { const d = sheet.dialog.current; if (d?.open) d.close(); };
    document.addEventListener("click", onClick);
    window.addEventListener(CONSENT_OPEN_EVENT, onOpen);
    window.addEventListener("mm:route-start", onLeave);
    window.addEventListener("mm:route-start", onRoute);
    window.addEventListener("mm:toast", onToast);
    window.addEventListener("pagehide", onLeave);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
      stop();
      off();
      document.removeEventListener("click", onClick);
      window.removeEventListener(CONSENT_OPEN_EVENT, onOpen);
      window.removeEventListener("mm:route-start", onLeave);
      window.removeEventListener("mm:route-start", onRoute);
      window.removeEventListener("mm:toast", onToast);
      window.removeEventListener("pagehide", onLeave);
      s.tl?.kill();
      document.documentElement.removeAttribute("data-cookie-note");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── Glass of real craft (§9.9): a soft light follows the pointer inside the card (transform only) ── */
  useEffect(() => {
    const c = card.current, l = light.current;
    if (!c || !l || !window.matchMedia(MQ.fine).matches) return;
    let raf = 0, x = 0, y = 0, tx = 0, ty = 0, on = false;
    const frame = () => {
      raf = 0;
      x += (tx - x) * 0.18; y += (ty - y) * 0.18;
      l.style.transform = `translate3d(${(x - 120).toFixed(1)}px, ${(y - 120).toFixed(1)}px, 0)`;
      if (on && (Math.abs(tx - x) > 0.3 || Math.abs(ty - y) > 0.3)) raf = window.requestAnimationFrame(frame);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || prefersReducedMotion()) return;
      const r = c.getBoundingClientRect();
      tx = e.clientX - r.left; ty = e.clientY - r.top;
      if (!on) { on = true; x = tx; y = ty; }
      if (!raf) raf = window.requestAnimationFrame(frame);
    };
    const leave = () => { on = false; };
    c.addEventListener("pointermove", move);
    c.addEventListener("pointerleave", leave);
    return () => { window.cancelAnimationFrame(raf); c.removeEventListener("pointermove", move); c.removeEventListener("pointerleave", leave); };
  }, []);

  /* ── Answers ─────────────────────────────────────────────────────── */
  const understood = () => fold("compris");
  const answer = (mesure: boolean) => {
    if (card.current?.contains(document.activeElement)) document.getElementById("contenu")?.focus({ preventScroll: true });
    setConsent({ mesure });
    cardOut();
  };
  const choose = (mesure: boolean) => { setConsent({ mesure }); sheet.close(); };
  const done = () => { acknowledge(); sheet.close(); };

  const outil = MESURE_OUTIL ?? "un outil de mesure";
  const compte = MESURE_OUTILS.length > 1 ? "comptent" : "compte"; // « A compte », « A et B comptent »
  const cookiesHref = path("/cookies/");
  const NNBSP = " ";

  return <>
    <div ref={wrap} className="cookie-wrap" hidden data-print="none" data-nosnippet="">
      <section ref={card} className="cookie-note glass-thick sq" data-cookie="" aria-labelledby="cookie-note-title"
        onKeyDown={e => { if (e.key === "Escape" && !ask) { e.preventDefault(); understood(); } }}>
        <span className="cookie-note__lightbox" aria-hidden="true"><span className="cookie-note__light" ref={light}/></span>
        {ask
          ? <>
            <h2 className="cookie-note__title" id="cookie-note-title">
              <span className="cookie-note__d">Une mesure d’audience, avec votre accord.</span>
              <span className="cookie-note__m">Mesure d’audience{NNBSP}: votre accord{NNBSP}?</span>
            </h2>
            <p className="cookie-note__text cookie-note__d">
              Aucune publicité. Avec votre accord, {outil} {compte} les visites pour améliorer le site.
            </p>
            <div className="cookie-note__acts cookie-note__acts--3">
              <button type="button" className={pillClass("tint", "sm")} onClick={() => answer(false)}><span className="pill__label">Refuser</span></button>
              <button type="button" className={pillClass("tint", "sm")} onClick={() => answer(true)}><span className="pill__label">Accepter</span></button>
              <button type="button" ref={more} className={pillClass("tint", "sm")} aria-haspopup="dialog"
                onClick={() => openDialog(card.current, null, true)}><span className="pill__label">Personnaliser</span></button>
            </div>
          </>
          : <>
            <h2 className="cookie-note__title" id="cookie-note-title">
              <span className="cookie-note__d">Aucun cookie de suivi.</span>
              <span className="cookie-note__m">Aucun cookie de suivi sur ce site.</span>
            </h2>
            <p className="cookie-note__text cookie-note__d">Ni publicité ni mesure d’audience sur ce site.</p>
            <div className="cookie-note__acts">
              <button type="button" className={pillClass("ink", "sm")} onClick={understood}><span className="pill__label">Compris</span></button>
              <a className={pillClass("tint", "sm")} href={cookiesHref}>
                <span className="pill__label"><span className="cookie-note__d">En savoir plus</span><span className="cookie-note__m">Détails</span></span>
              </a>
            </div>
          </>}
      </section>
      <div ref={pill} className="cookie-pill glass-thick" aria-hidden="true">
        <svg className="cookie-pill__check" viewBox="0 0 24 24" width="16" height="16" focusable="false" fill="none"
          stroke="currentColor" strokeWidth={1.875} strokeLinecap="round" strokeLinejoin="round">
          <path ref={check} d="M5.5 12.5 9.75 16.75 18.5 8" pathLength={1} strokeDasharray="1" strokeDashoffset="1"/>
        </svg>
        <span ref={pillLabel} className="cookie-pill__label">Noté</span>
      </div>
    </div>
    <div className="cookie-live"><p ref={live} className="sr-only" role="status" aria-live="polite" data-nosnippet=""/></div>

    <dialog ref={sheet.dialog} className="mmc-sheet consent-sheet" aria-labelledby="consent-title" aria-describedby="consent-intro"
      onKeyDown={sheet.onKeyDown} onCancel={sheet.onCancel} onClose={sheet.onClose}>
      <div className="mmc-sheet__veil" ref={sheet.veil} onClick={sheet.onVeil}/>
      <div className="mmc-sheet__shade consent-sheet__box" ref={sheet.shade} aria-hidden="true"/>
      <div className="mmc-sheet__card consent-sheet__box on-light" ref={sheet.card} tabIndex={-1}>
        <div className="mmc-sheet__head" data-sheet-content="" {...sheet.drag}>
          <span className="mmc-sheet__grab" aria-hidden="true"/>
          <div className="mmc-sheet__row">
            <h2 className="t-title mmc-sheet__title" id="consent-title" ref={title} tabIndex={-1}>Gérer les cookies</h2>
            <button type="button" className={pillClass("tint", "sm", "mmc-sheet__close")} onClick={() => sheet.close()}>
              <span className="pill__icon" aria-hidden="true"><UiIcon name="fermer"/></span><span className="pill__label">Fermer</span>
            </button>
          </div>
          <p className="consent-sheet__intro" id="consent-intro">
            {ask
              ? `Aucune publicité. Choisissez ce que vous acceptez${NNBSP}: vous pourrez changer d’avis ici à tout moment.`
              : "Aucun cookie de suivi. Ce site ne dépose ni publicité ni mesure d’audience. Votre navigateur garde seulement, le temps de la visite, ce que vous écrivez dans le formulaire, et se souvient que vous avez lu cette note et que vous avez vu l’introduction."}
          </p>
        </div>
        <div className="mmc-sheet__body" data-sheet-content="" data-scroll-native="">
          <ul className="consent-rows">
            <li className="consent-row">
              <p className="consent-row__top"><span className="consent-row__name">Essentiels</span><span className="consent-row__state">Toujours actifs</span></p>
              <p className="consent-row__desc">Le brouillon de votre message, l’introduction déjà vue, le passage entre les pages et le souvenir de cette note. Rien ne quitte votre navigateur.</p>
            </li>
            {ask
              ? <li className="consent-row consent-row--toggle">
                <Toggle label="Mesure d’audience" checked={consent?.mesure === true}
                  description={`${outil[0].toUpperCase() + outil.slice(1)} ${compte} les visites, sans publicité ni suivi sur d’autres sites.`}
                  onChange={on => setConsent({ mesure: on })}/>
              </li>
              : <li className="consent-row">
                <p className="consent-row__top"><span className="consent-row__name">Mesure d’audience</span><span className="consent-row__state">Non installée</span></p>
                <p className="consent-row__desc">Aucun outil de mesure n’est installé sur ce site. S’il en arrive un, il ne se chargera qu’avec votre accord.</p>
              </li>}
          </ul>
        </div>
        <div className="mmc-sheet__bar consent-sheet__bar" data-sheet-content="">
          <a className="link-go consent-sheet__more" href={cookiesHref}>
            <span className="link-go__label">En savoir plus</span>
            <span className="link-go__icon" aria-hidden="true"><UiIcon name="suite"/></span>
          </a>
          {ask
            ? <div className="consent-sheet__acts">
              <button type="button" className={pillClass("tint", "sm")} onClick={() => choose(false)}><span className="pill__label">Tout refuser</span></button>
              <button type="button" className={pillClass("tint", "sm")} onClick={() => choose(true)}><span className="pill__label">Tout accepter</span></button>
            </div>
            : <button type="button" className={pillClass("ink", "sm", "consent-sheet__ok")} onClick={done}><span className="pill__label">Compris</span></button>}
        </div>
      </div>
    </dialog>
  </>;
}
