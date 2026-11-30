"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EASE, gsap, prefersReducedMotion } from "../../lib/motion";
import { UiIcon } from "./ui/icon";
import "./toaster.css";

/**
 * Toasts (direction §4.12, §5.4 U5): a glass-dark pill, bottom centre, 44 px, Inter 14, a status sign
 * (valider, or alerte for errors), 4 s (paused while hovered). In: .5 s mm-sheet from y 24. Out: .35 s mm-in.
 * Older toasts stay behind, scaled .96 and lifted 8 px per level (three at most).
 *   window.dispatchEvent(new CustomEvent("mm:toast", { detail: { message: "Adresse copiée.", tone: "info" } }))
 * One polite live region announces every message (assertive for errors). While a modal dialog is open the
 * toaster renders inside it (top layer), so the toast is seen and announced. Reduced motion: fades only.
 * It sits above the cookie card when both are present (the card writes --cookie-h on <html>).
 */
type Tone = "info" | "error";
type Toast = { id: number; message: string; tone: Tone; leaving?: boolean };
const LIFE = 4000;
const MAX = 3;

export default function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [said, setSaid] = useState<{ text: string; tone: Tone; n: number }>({ text: "", tone: "info", n: 0 });
  const counter = useRef(0);
  const list = useRef<HTMLOListElement>(null);

  const leave = useCallback((id: number) => {
    setToasts(all => all.map(t => (t.id === id ? { ...t, leaving: true } : t)));
  }, []);
  const gone = useCallback((id: number) => setToasts(all => all.filter(t => t.id !== id)), []);

  // Where to render: inside the open modal dialog, otherwise the page.
  useEffect(() => {
    const pick = () => setHost((document.querySelector("dialog:modal") as HTMLElement | null) ?? document.body);
    pick();
    window.addEventListener("mm:modal", pick);
    const mo = new MutationObserver(pick);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-modal"] });
    return () => { window.removeEventListener("mm:modal", pick); mo.disconnect(); };
  }, []);

  useEffect(() => {
    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<{ message?: string; tone?: Tone }>).detail;
      if (!detail?.message) return;
      const id = ++counter.current;
      const tone: Tone = detail.tone === "error" ? "error" : "info";
      setHost((document.querySelector("dialog:modal") as HTMLElement | null) ?? document.body);
      setSaid(s => ({ text: detail.message!, tone, n: s.n + 1 }));
      setToasts(all => {
        const live = all.filter(t => !t.leaving);
        const extra = live.length >= MAX ? live.slice(0, live.length - MAX + 1).map(t => t.id) : [];
        return [...all.map(t => (extra.includes(t.id) ? { ...t, leaving: true } : t)), { id, message: detail.message!, tone }];
      });
    };
    window.addEventListener("mm:toast", onToast);
    return () => window.removeEventListener("mm:toast", onToast);
  }, []);

  // The stack: the newest in front, older ones behind (scale .96 and 8 px up per level).
  useLayoutEffect(() => {
    const ol = list.current;
    if (!ol) return;
    const live = toasts.filter(t => !t.leaving);
    const reduce = prefersReducedMotion();
    live.forEach((t, i) => {
      const el = ol.querySelector<HTMLElement>(`[data-toast="${t.id}"]`);
      if (!el || el.dataset.entered !== "1") return;
      const level = live.length - 1 - i;
      gsap.to(el, { y: reduce ? 0 : -8 * level, scale: reduce ? 1 : Math.pow(0.96, level), duration: reduce ? 0 : 0.45, ease: EASE.sheet, overwrite: "auto" });
      el.style.zIndex = String(10 - level);
    });
  }, [toasts, host]);

  if (!host) return null;
  return createPortal(
    <div className="mm-toaster" data-nosnippet="" data-host={host === document.body ? "page" : "dialog"}>
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{said.tone === "info" ? said.text : ""}</p>
      <p className="sr-only" role="alert" aria-atomic="true">{said.tone === "error" ? said.text : ""}</p>
      <ol className="mm-toaster__list" ref={list} aria-hidden="true">
        {toasts.map(t => <ToastPill key={t.id} toast={t} onLeave={() => leave(t.id)} onGone={() => gone(t.id)} />)}
      </ol>
    </div>,
    host,
  );
}

function ToastPill({ toast, onLeave, onGone }: { toast: Toast; onLeave: () => void; onGone: () => void }) {
  const ref = useRef<HTMLLIElement>(null);
  const timer = useRef(0);
  const left = useRef(LIFE);
  const started = useRef(0);

  const arm = useCallback(() => {
    window.clearTimeout(timer.current);
    started.current = performance.now();
    timer.current = window.setTimeout(onLeave, left.current);
  }, [onLeave]);
  const pause = () => {
    window.clearTimeout(timer.current);
    left.current = Math.max(800, left.current - (performance.now() - started.current));
  };

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = prefersReducedMotion();
    const tween = reduce
      ? gsap.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: EASE.ui, onComplete: () => { el.dataset.entered = "1"; } })
      : gsap.fromTo(el, { y: 24, autoAlpha: 0, scale: 1 }, { y: 0, autoAlpha: 1, duration: 0.5, ease: EASE.sheet, onComplete: () => { el.dataset.entered = "1"; } });
    arm();
    return () => { tween.kill(); window.clearTimeout(timer.current); };
  }, [arm]);

  useEffect(() => {
    if (!toast.leaving) return;
    window.clearTimeout(timer.current);
    const el = ref.current;
    if (!el) { onGone(); return; }
    const tween = prefersReducedMotion()
      ? gsap.to(el, { autoAlpha: 0, duration: 0.2, ease: EASE.in, onComplete: onGone })
      : gsap.to(el, { y: "+=12", autoAlpha: 0, duration: 0.35, ease: EASE.in, overwrite: true, onComplete: onGone });
    return () => { tween.kill(); };
  }, [toast.leaving, onGone]);

  return <li ref={ref} className="mm-toaster__item" data-toast={toast.id}>
    <span className="mm-toast glass-dark" data-tone={toast.tone} onPointerEnter={pause} onPointerLeave={arm} onClick={onLeave}>
      <span className="mm-toast__icon"><UiIcon name={toast.tone === "error" ? "alerte" : "valider"} /></span>
      <span className="mm-toast__text">{toast.message}</span>
    </span>
  </li>;
}
