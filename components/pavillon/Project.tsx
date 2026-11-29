"use client";

import { useEffect, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from "react";
import { path } from "../../lib/maison";
import { studioEmail } from "../../lib/pavillon";
import { DUR, EASE, MQ, gsap, lockScroll, prefersReducedMotion, unlockScroll, useMotion } from "../../lib/motion";
import "./correspondance.css";

const selectionKey = "mestier:fabrication:selection";
const draftKey = "mestier:fabrication:contact";
const selectionChange = "mestier:selection";
/** Envelope -> desk handoff: the envelope asks the desk to open from the letter's rectangle. */
const deskOpen = "mm:desk-open";
/** Desk -> envelope: the letter went back in its envelope. */
const deskClosed = "mm:desk-closed";
type DeskOpenDetail = { from?: DOMRect; trigger?: HTMLElement | null };
type Draft = { name: string; email: string; message: string };
type Entry = { name: string; slug: string };
type Field = "message" | "name" | "email";
const emptyDraft: Draft = { name: "", email: "", message: "" };

// The in-memory copy also keeps the current page usable when storage is disabled.
const memory = new Map<string, unknown>();
function stored<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key);
    if (raw !== null) return JSON.parse(raw) ?? fallback;
  } catch {}
  return (memory.get(key) as T | undefined) ?? fallback;
}
function save(key: string, value: unknown) {
  memory.set(key, value);
  try { sessionStorage.setItem(key, JSON.stringify(value)); } catch {}
}
function selected(fallback: string[] = []): string[] {
  const value = stored<unknown>(selectionKey, fallback);
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}
function saveSelection(next: string[]) {
  save(selectionKey, next);
  window.dispatchEvent(new Event(selectionChange));
}

export function KeepAtelier({ slug }: { slug: string }) {
  const [kept, setKept] = useState<boolean | null>(null);
  useEffect(() => {
    const read = () => setKept(selected().includes(slug));
    read();
    window.addEventListener("pageshow", read);
    window.addEventListener(selectionChange, read);
    return () => {
      window.removeEventListener("pageshow", read);
      window.removeEventListener(selectionChange, read);
    };
  }, [slug]);
  if (kept === null) return <a href={path("/?atelier=" + slug + "#projet")} className="text-link">Préparer un projet</a>;
  return <button className="text-link" type="button" aria-pressed={kept} onClick={() => {
    const current = selected();
    saveSelection(kept ? current.filter(s => s !== slug) : [...new Set([...current, slug])]);
  }}>{kept ? "Retirer de mon projet" : "Garder pour mon projet"}</button>;
}

function Envelope({ className = "" }: { className?: string }) {
  return <svg className={className} width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="2.5" y="5.5" width="19" height="13" rx="1.5" stroke="currentColor" strokeWidth="1.35" />
    <path d="m3.5 7 8.5 6L20.5 7" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
  </svg>;
}

/** The wax seal: one disc drawn twice, each copy clipped along the same jagged crack. */
function Seal() {
  const face = <>
    <span className="seal-rim"/>
    <img alt="" src={path("/charte/monogramme-ivoire.svg")} width="646" height="504"/>
  </>;
  return <span className="env-seal" aria-hidden="true">
    <span className="seal-press">
      <span className="seal-half seal-half--l">{face}</span>
      <span className="seal-half seal-half--r">{face}</span>
      <span className="seal-crack"/>
    </span>
    <span className="seal-chips">{Array.from({ length: 7 }, (_, i) => <span key={i}/>)}</span>
  </span>;
}

export default function Project() {
  const root = useRef<HTMLElement>(null);
  const envelope = useRef<HTMLAnchorElement>(null);
  const opened = useRef(false);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const floating = useRef<gsap.core.Tween | null>(null);

  useMotion(root, ({ gsap, mm, reduce, scope }) => {
    const q = gsap.utils.selector(scope);
    if (reduce) return;
    mm.add(MQ.motion, () => {
      // Deeper lacquer: the vignette settles in as the section arrives (scrubbed, ease none).
      gsap.fromTo(q(".corr-vignette"), { opacity: 0 }, {
        opacity: 1, ease: EASE.scrub,
        scrollTrigger: { trigger: scope, start: "top bottom", end: "top 15%", scrub: true },
      });
      gsap.fromTo(q(".corr-glow"), { yPercent: -18, scale: .9 }, {
        yPercent: 10, scale: 1.05, ease: EASE.scrub,
        scrollTrigger: { trigger: scope, start: "top bottom", end: "bottom top", scrub: true },
      });
      // The envelope slides up from below, lands, then the seal is pressed.
      // Once landed, the envelope breathes very slightly, like paper on a draught.
      const float = floating.current = gsap.to(q(".env-lift"), { y: -7, rotate: .6, duration: 3.2, ease: "sine.inOut", yoyo: true, repeat: -1, paused: true });
      const arrive = gsap.timeline({ paused: true, onComplete: () => { float.play(); } });
      arrive
        .fromTo(q(".env-lift"), { y: () => window.innerHeight * .18, rotate: 5, autoAlpha: 0 }, { y: 0, rotate: 0, autoAlpha: 1, duration: 1.4, ease: EASE.out })
        .fromTo(q(".env-shadow"), { scale: .6, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.2, ease: EASE.out }, 0.15)
        .fromTo(q(".seal-press"), { scale: 1.35, rotate: -10, autoAlpha: 0 }, { scale: 1, rotate: 0, autoAlpha: 1, duration: .75, ease: EASE.press }, 0.95)
        .fromTo(q(".env-imprint"), { scale: .55, opacity: .85 }, { scale: 1.9, opacity: 0, duration: .9, ease: EASE.out }, 1.02)
        .fromTo(q(".env-cta"), { y: 18, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: DUR.m, ease: EASE.out }, 1.05);
      const stage = q(".corr-stage")[0] as HTMLElement | undefined;
      if (stage && stage.getBoundingClientRect().top < window.innerHeight * .9) { arrive.progress(1); float.play(); }
      else gsap.timeline({ scrollTrigger: { trigger: stage, start: "top 88%", once: true, onEnter: () => { arrive.play(); } } });
      return () => { arrive.kill(); float.kill(); };
    });
    // Desktop: the envelope tilts toward the pointer like a card held in the hand.
    mm.add(MQ.fine + " and " + MQ.motion, () => {
      const env = envelope.current;
      const body = env?.querySelector<HTMLElement>(".env-body");
      if (!env || !body) return;
      gsap.set(body, { transformPerspective: 1400 });
      const rx = gsap.quickTo(body, "rotationX", { duration: .9, ease: "power3" });
      const ry = gsap.quickTo(body, "rotationY", { duration: .9, ease: "power3" });
      const move = (event: PointerEvent) => {
        if (opened.current) return;
        const r = env.getBoundingClientRect();
        const px = (event.clientX - r.left) / r.width - .5;
        const py = (event.clientY - r.top) / r.height - .5;
        rx(py * -9); ry(px * 11);
        body.style.setProperty("--sheen-x", (px + .5) * 100 + "%");
        body.style.setProperty("--sheen-y", (py + .5) * 100 + "%");
      };
      const leave = () => { rx(0); ry(0); };
      env.addEventListener("pointermove", move);
      env.addEventListener("pointerleave", leave);
      return () => {
        env.removeEventListener("pointermove", move);
        env.removeEventListener("pointerleave", leave);
      };
    });
  }, []);

  // Put the letter back and press a fresh seal once the desk closes.
  useEffect(() => {
    const reseal = () => {
      const env = envelope.current;
      if (!env || !opened.current) return;
      opened.current = false;
      timeline.current?.kill();
      env.setAttribute("data-cursor", "Écrire");
      const q = gsap.utils.selector(env);
      if (prefersReducedMotion()) {
        gsap.set(q(".env-letter, .env-flap, .seal-half, .seal-chips > span, .seal-press, .seal-crack, .env-flap-shadow"), { clearProps: "all" });
        const head = root.current?.querySelector(".corr-title");
        if (head) gsap.set(head, { clearProps: "opacity,visibility,transform" });
        env.removeAttribute("data-state");
        return;
      }
      const tl = gsap.timeline({ onComplete: () => { env.removeAttribute("data-state"); floating.current?.resume(); } });
      const head = root.current?.querySelector(".corr-title");
      if (head) tl.to(head, { autoAlpha: 1, y: 0, duration: .6, ease: EASE.out, clearProps: "opacity,visibility,transform" }, .5);
      tl.to(q(".env-letter"), { yPercent: 0, duration: .7, ease: EASE.inOut }, 0)
        .to(q(".env-flap"), { rotationX: 0, duration: .75, ease: EASE.inOut }, .35)
        .set(q(".env-flap"), { zIndex: "" }, .72)
        .to(q(".env-flap-shadow"), { opacity: 1, duration: .4, ease: EASE.soft }, .8)
        .set(q(".seal-half, .seal-chips > span, .seal-crack"), { clearProps: "all" }, 1)
        .fromTo(q(".seal-press"), { scale: 1.4, rotate: -12, autoAlpha: 0 }, { scale: 1, rotate: 0, autoAlpha: 1, duration: .7, ease: EASE.press }, 1.02)
        .fromTo(q(".env-imprint"), { scale: .55, opacity: .85 }, { scale: 1.9, opacity: 0, duration: .9, ease: EASE.out }, 1.08)
        .set(q(".env-flap, .env-letter, .env-flap-shadow"), { clearProps: "transform,zIndex,opacity" });
      timeline.current = tl;
    };
    window.addEventListener(deskClosed, reseal);
    return () => window.removeEventListener(deskClosed, reseal);
  }, []);

  function press(down: boolean) {
    const env = envelope.current;
    if (!env || opened.current || prefersReducedMotion()) return;
    const q = gsap.utils.selector(env);
    gsap.to(q(".seal-press"), { scale: down ? .88 : 1, duration: down ? .25 : .5, ease: down ? EASE.out : EASE.press, overwrite: "auto" });
    gsap.to(q(".env-lift"), { scale: down ? .985 : 1, duration: down ? .25 : .5, ease: down ? EASE.out : EASE.press, overwrite: "auto" });
  }

  function open(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const env = envelope.current;
    if (!env || typeof HTMLDialogElement === "undefined") return;
    event.preventDefault();
    const letter = env.querySelector<HTMLElement>(".env-letter");
    const handoff = () => {
      const detail: DeskOpenDetail = { from: letter?.getBoundingClientRect(), trigger: env };
      window.dispatchEvent(new CustomEvent<DeskOpenDetail>(deskOpen, { detail }));
    };
    if (opened.current) { handoff(); return; }
    opened.current = true;
    env.setAttribute("data-state", "open");
    env.removeAttribute("data-cursor");
    if (prefersReducedMotion()) { handoff(); return; }
    const q = gsap.utils.selector(env);
    const body = env.querySelector(".env-body");
    timeline.current?.kill();
    floating.current?.pause();
    const tl = gsap.timeline();
    const chips = q(".seal-chips > span");
    // Portrait phones: the letter rises over the title, so the title steps aside first.
    const head = root.current?.querySelector(".corr-title");
    if (head && window.matchMedia("(max-width: 760px)").matches) tl.to(head, { autoAlpha: 0, y: -20, duration: .2, ease: EASE.in }, 0);
    tl.to(body, { rotationX: 0, rotationY: 0, duration: .5, ease: EASE.out }, 0)
      // The wax gives: a crack, the two halves part, a few chips fly.
      .to(q(".seal-press"), { scale: 1, duration: .2, ease: EASE.out }, 0)
      .fromTo(q(".seal-crack"), { scaleY: 0, opacity: 1 }, { scaleY: 1, duration: .16, ease: EASE.out }, 0)
      .to(q(".seal-half--l"), { x: -4, rotate: -7, duration: .16, ease: EASE.out }, .1)
      .to(q(".seal-half--r"), { x: 4, rotate: 8, duration: .16, ease: EASE.out }, .1)
      .to(q(".seal-half--l"), { x: -46, y: 70, rotate: -58, autoAlpha: 0, duration: .75, ease: EASE.in }, .26)
      .to(q(".seal-half--r"), { x: 40, y: 82, rotate: 64, autoAlpha: 0, duration: .75, ease: EASE.in }, .3)
      .to(q(".seal-crack"), { opacity: 0, duration: .2 }, .26)
      .fromTo(chips, { x: 0, y: 0, scale: 1, autoAlpha: 1 }, {
        x: i => Math.cos((i / chips.length) * Math.PI * 2 + .4) * (36 + (i % 3) * 16),
        y: i => Math.sin((i / chips.length) * Math.PI * 2 + .4) * (26 + (i % 2) * 18) + 24,
        rotate: i => (i % 2 ? 1 : -1) * (90 + i * 30), scale: .4, autoAlpha: 0, duration: .7, ease: EASE.out, stagger: .012,
      }, .12)
      // The flap opens on its hinge and goes behind the letter once it passes the vertical.
      .to(q(".env-flap-shadow"), { opacity: 0, duration: .25 }, .25)
      .to(q(".env-flap"), { rotationX: 180, transformPerspective: 2000, duration: .8, ease: EASE.inOut }, .28)
      .set(q(".env-flap"), { zIndex: 1 }, .68)
      // The letter slides out, then the desk takes over from its rectangle.
      .to(q(".env-letter"), { yPercent: -62, duration: .8, ease: EASE.out }, .78)
      .add(handoff, 1.2);
    timeline.current = tl;
  }

  return <section className="correspondence" id="contact" data-header="dark" aria-labelledby="project-title" ref={root}>
    <div className="corr-glow" aria-hidden="true"/>
    <div className="corr-vignette" aria-hidden="true"/>
    <div className="corr-inner mm-container on-dark">
      <header className="corr-head">
        <p className="t-label corr-label" data-reveal="label"><span className="corr-dot" aria-hidden="true"/>Correspondance</p>
        <h2 id="project-title" className="corr-title" data-reveal="title">Quel est <i>votre projet&nbsp;?</i></h2>
      </header>
      <div className="corr-copy">
        <p className="corr-lead" data-reveal="copy" data-reveal-delay=".25">Un lieu, une date ou une idée qui tient en deux lignes. Écrivez-nous ce que vous avez en tête.</p>
        <p className="corr-direct" data-reveal="copy" data-reveal-delay=".35"><span className="t-label">Ou directement</span><a className="mm-link" href={"mailto:" + studioEmail}>{studioEmail}</a></p>
      </div>
      <div className="corr-stage">
        <a ref={envelope} id="projet" className="env" href={"mailto:" + studioEmail} aria-haspopup="dialog" aria-label="Écrire à la Maison"
          data-cursor="Écrire" data-cursor-tone="paper" onClick={open}
          onPointerDown={(e: ReactPointerEvent) => { if (e.button === 0) press(true); }}
          onPointerUp={() => press(false)} onPointerLeave={() => press(false)} onPointerCancel={() => press(false)}>
          <span className="env-lift">
            <span className="env-shadow" aria-hidden="true"/>
            <span className="env-body">
              <span className="env-back" aria-hidden="true"/>
              <span className="env-letter" aria-hidden="true">
                <img alt="" src={path("/charte/monogramme-encre.svg")} width="646" height="504"/>
                <span className="env-letter-title">Parlons <i>projet.</i></span>
                <span className="env-letter-lines"/>
              </span>
              <span className="env-front" aria-hidden="true">
                <svg viewBox="0 0 100 62" preserveAspectRatio="none"><path d="M0 62 L50 33 L100 62 M0 0 L44 34 M100 0 L56 34"/></svg>
              </span>
              <span className="env-address" aria-hidden="true"><span>À l’attention de</span><i>Maison Mestier</i></span>
              <span className="env-postmark" aria-hidden="true"><span>Correspondance</span></span>
              <span className="env-flap-shadow" aria-hidden="true"/>
              <span className="env-flap" aria-hidden="true"><span className="env-flap-out"/><span className="env-flap-in"/></span>
              <span className="env-imprint" aria-hidden="true"/>
              <Seal/>
            </span>
          </span>
          <span className="env-cta">
            <span className="env-cta-disc" aria-hidden="true"><Envelope/></span>
            <span className="env-cta-text"><span className="mm-roll" data-text="Briser le cachet"><span>Écrire à la Maison</span></span></span>
            <span className="env-cta-hint" aria-hidden="true">Ouvrir l’enveloppe</span>
          </span>
        </a>
      </div>
    </div>
  </section>;
}

export function ProjectDesk({ entries }: { entries: Entry[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const bodyScroll = useRef<HTMLDivElement>(null);
  const compose = useRef<HTMLTextAreaElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const closing = useRef<gsap.core.Animation | null>(null);
  const locked = useRef(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [slugs, setSlugs] = useState<string[]>([]);
  const [prepared, setPrepared] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [touched, setTouched] = useState(false);
  const backdropStart = useRef(false);

  useEffect(() => {
    const desk = dialog.current;
    if (!desk || typeof desk.showModal !== "function") return;
    const valid = new Set(entries.map(entry => entry.slug));
    const homePath = new URL(path("/"), location.origin).pathname;
    function open(atelier?: string | null, trigger?: HTMLElement | null, from?: DOMRect) {
      if (!desk || desk.open) return;
      const previous = stored<Partial<Draft> & { slugs?: string[]; atelier?: string }>(draftKey, stored("mestier:galerie:contact", {}));
      setDraft({
        name: typeof previous.name === "string" ? previous.name : "",
        email: typeof previous.email === "string" ? previous.email : "",
        message: typeof previous.message === "string" ? previous.message : "",
      });
      const oldSlugs = previous.slugs ?? (previous.atelier ? [previous.atelier] : []);
      const list = selected(oldSlugs);
      if (atelier) list.push(atelier);
      const next = [...new Set(list)].filter(slug => valid.has(slug));
      saveSelection(next);
      setSlugs(next);
      setPrepared(false);
      setCopyStatus("");
      setErrors({});
      setTouched(false);
      // A link in a dismissed sheet cannot take focus on return.
      opener.current = trigger?.closest("dialog") ? document.querySelector(".header-menu-toggle") : trigger ?? null;
      closing.current?.kill();
      closing.current = null;
      desk.showModal();
      document.documentElement.setAttribute("data-brief-open", "");
      if (!locked.current) { lockScroll(); locked.current = true; }
      bodyScroll.current?.scrollTo(0, 0);
      heading.current?.focus({ preventScroll: true });
      animateIn(desk, from);
    }
    function animateIn(desk: HTMLDialogElement, from?: DOMRect) {
      if (prefersReducedMotion()) return;
      const page = desk.querySelectorAll(".letter-reveal");
      gsap.set(desk, { clearProps: "transform,opacity,clipPath" });
      const tl = gsap.timeline();
      const to = desk.getBoundingClientRect();
      if (from && from.width > 0 && to.width > 0) {
        // The letter grows out of the envelope into the desk (FLIP from the letter's rectangle).
        tl.fromTo(desk, {
          x: from.left - to.left, y: from.top - to.top, scaleX: from.width / to.width, scaleY: from.height / to.height,
          transformOrigin: "0 0", borderRadius: 6,
        }, { x: 0, y: 0, scaleX: 1, scaleY: 1, borderRadius: "", duration: 1, ease: EASE.inOut, clearProps: "transform,borderRadius,transformOrigin" });
      } else {
        tl.fromTo(desk, { y: 48, rotate: -1.2, opacity: 0 }, { y: 0, rotate: 0, opacity: 1, duration: .8, ease: EASE.out, clearProps: "transform,opacity" });
      }
      tl.fromTo(page, { y: 22, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: DUR.m, ease: EASE.out, stagger: .06, clearProps: "transform,opacity,visibility" }, from ? .55 : .15);
    }
    const openAddress = () => {
      const url = new URL(location.href);
      if (url.pathname === homePath && (url.hash === "#projet" || (url.hash === "#contact" && url.searchParams.has("atelier")))) {
        open(url.searchParams.get("atelier"), document.getElementById("projet"));
      } else if (desk.open) desk.close();
    };
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      if (link.id === "projet" && !link.closest("dialog")) return; // the envelope plays its own opening first
      const url = new URL(link.href);
      if (!link.hasAttribute("data-brief-open") && !(url.origin === location.origin && url.pathname === homePath && url.hash === "#projet")) return;
      event.preventDefault();
      open(url.searchParams.get("atelier"), link);
    };
    const onEnvelope = (event: Event) => {
      const detail = (event as CustomEvent<DeskOpenDetail>).detail || {};
      open(null, detail.trigger, detail.from);
    };
    const onLeave = () => { if (desk.open) desk.close(); };
    openAddress();
    document.addEventListener("click", onClick);
    window.addEventListener(deskOpen, onEnvelope);
    window.addEventListener("hashchange", openAddress);
    window.addEventListener("pagehide", onLeave);
    return () => {
      onLeave();
      closing.current?.kill();
      document.documentElement.removeAttribute("data-brief-open");
      if (locked.current) { unlockScroll(); locked.current = false; }
      document.removeEventListener("click", onClick);
      window.removeEventListener(deskOpen, onEnvelope);
      window.removeEventListener("hashchange", openAddress);
      window.removeEventListener("pagehide", onLeave);
    };
  }, [entries]);

  function edit(next: Draft, field: Field) {
    setDraft(next);
    save(draftKey, { ...next, slugs });
    if (errors[field]) setErrors(current => ({ ...current, [field]: check(field, next[field]) }));
  }
  function toggle(slug: string) {
    const next = slugs.includes(slug) ? slugs.filter(s => s !== slug) : [...slugs, slug];
    setSlugs(next);
    saveSelection(next);
    save(draftKey, { ...draft, slugs: next });
  }
  function check(field: Field, value: string): string | undefined {
    const text = value.trim();
    if (field === "message") return text ? undefined : "Écrivez quelques mots sur votre projet.";
    if (field === "name") return text ? undefined : "Indiquez votre nom.";
    if (!text) return "Indiquez votre adresse e-mail.";
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text) ? undefined : "Cette adresse e-mail semble incomplète.";
  }
  function changeStep(toReview: boolean) {
    setPrepared(toReview);
    setCopyStatus("");
    requestAnimationFrame(() => {
      bodyScroll.current?.scrollTo(0, 0);
      heading.current?.focus({ preventScroll: true });
      const desk = dialog.current;
      if (!desk || prefersReducedMotion()) return;
      const q = gsap.utils.selector(desk);
      gsap.fromTo(q(".letter-reveal"), { y: 18, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: DUR.m, ease: EASE.out, stagger: .05, clearProps: "transform,opacity,visibility" });
      if (toReview) {
        gsap.fromTo(q(".letter-seal"), { scale: 1.6, rotate: -14, autoAlpha: 0 }, { scale: 1, rotate: -6, autoAlpha: 1, duration: .8, ease: EASE.press, delay: .35 });
        gsap.fromTo(q(".letter-seal-ring"), { scale: .6, opacity: .7 }, { scale: 1.8, opacity: 0, duration: .9, ease: EASE.out, delay: .42 });
      }
    });
  }
  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: Partial<Record<Field, string>> = {
      message: check("message", draft.message), name: check("name", draft.name), email: check("email", draft.email),
    };
    setErrors(next);
    setTouched(true);
    const first = (["message", "name", "email"] as Field[]).find(field => next[field]);
    if (first) {
      const form = event.currentTarget;
      const target = form.elements.namedItem(first === "message" ? "body" : first) as HTMLElement | null;
      target?.focus();
      if (!prefersReducedMotion()) gsap.fromTo(target?.closest(".letter-field") ?? [], { x: -8 }, { x: 0, duration: .6, ease: "elastic.out(1, .3)" });
      return;
    }
    changeStep(true);
  }
  const names = entries.filter(entry => slugs.includes(entry.slug)).map(entry => entry.name);
  const message = ["Bonjour Maison Mestier,", "", draft.message.trim(), ...(names.length ? ["", "Ateliers concernés : " + names.join(", ")] : []), "", draft.name.trim(), draft.email.trim()].join("\n");
  const href = "mailto:" + studioEmail + "?subject=" + encodeURIComponent("Un projet avec Maison Mestier") + "&body=" + encodeURIComponent(message.replace(/\n/g, "\r\n"));
  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopyStatus("Le message a été copié.");
    } catch {
      compose.current?.focus();
      compose.current?.select();
      setCopyStatus("Le texte est sélectionné. Vous pouvez le copier.");
    }
  }
  function requestClose() {
    const desk = dialog.current;
    if (!desk?.open || closing.current) return;
    if (prefersReducedMotion()) { desk.close(); return; }
    desk.setAttribute("data-closing", "");
    closing.current = gsap.to(desk, { y: 36, rotate: .8, opacity: 0, duration: .38, ease: EASE.in, onComplete: () => desk.close() });
  }
  function outside(event: ReactPointerEvent<HTMLDialogElement>) {
    if (event.target !== event.currentTarget) return false;
    const bounds = event.currentTarget.getBoundingClientRect();
    return event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom;
  }
  const fieldProps = (field: Field) => ({
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": errors[field] ? "desk-error-" + field : undefined,
    onBlur: (event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (touched) setErrors(current => ({ ...current, [field]: check(field, event.target.value) }));
    },
  });
  const error = (field: Field) => <span className="letter-error" id={"desk-error-" + field} role={errors[field] ? "alert" : undefined}>{errors[field] ?? ""}</span>;

  return <dialog ref={dialog} id="bureau-correspondance" className="letter-desk" aria-labelledby="desk-heading"
    onCancel={event => { event.preventDefault(); requestClose(); }}
    onPointerDown={event => { backdropStart.current = outside(event); }}
    onPointerUp={event => { if (backdropStart.current && outside(event)) requestClose(); backdropStart.current = false; }}
    onClose={() => {
      closing.current?.kill();
      closing.current = null;
      const desk = dialog.current;
      if (desk) { desk.removeAttribute("data-closing"); gsap.set(desk, { clearProps: "transform,opacity" }); }
      document.documentElement.removeAttribute("data-brief-open");
      if (locked.current) { unlockScroll(); locked.current = false; }
      const focusTarget = opener.current;
      opener.current = null;
      if (focusTarget?.isConnected) focusTarget.focus({ preventScroll: true });
      window.dispatchEvent(new Event(deskClosed));
    }}>
    <div className="letter-mast">
      <span className="letter-brand"><img alt="" src={path("/charte/monogramme-encre.svg")} width="646" height="504"/><span>Correspondance</span></span>
      <span className="letter-step" aria-hidden="true"><span data-on={!prepared || undefined}>Écrire</span><span className="letter-step-rule"/><span data-on={prepared || undefined}>Relire</span></span>
      <button className="letter-close" type="button" onClick={requestClose} aria-label="Fermer le formulaire"><span aria-hidden="true"/></button>
    </div>
    <div ref={bodyScroll} className="letter-scroll" data-scroll-native="">
      <div className="letter-page" key={prepared ? "review" : "compose"}>
        <img className="letter-watermark" alt="" src={path("/charte/monogramme-encre.svg")} width="646" height="504"/>
        <p className="letter-meta letter-reveal">{prepared ? "Relecture" : "À Maison Mestier"}<span aria-hidden="true">{prepared ? "2 / 2" : "1 / 2"}</span></p>
        <h2 className="letter-title letter-reveal" tabIndex={-1} ref={heading} id="desk-heading">{prepared ? <>Votre <i>courrier.</i></> : <>Parlons <i>projet.</i></>}</h2>
        {!prepared ? <form className="letter-form" onSubmit={prepare} noValidate>
          <label className="letter-field letter-field--body letter-reveal">
            <span className="letter-label">Votre projet</span>
            <textarea name="body" rows={4} maxLength={4000} required value={draft.message} placeholder="Le lieu, la date, ce que vous imaginez…"
              enterKeyHint="next" {...fieldProps("message")}
              onChange={event => edit({ ...draft, message: event.target.value }, "message")}/>
            {error("message")}
          </label>
          <fieldset className="letter-choices letter-reveal">
            <legend><span className="letter-label">Ateliers concernés</span><small>{slugs.length ? slugs.length + (slugs.length > 1 ? " choisis" : " choisi") : "Facultatif"}</small></legend>
            <div className="letter-chips">{entries.map(entry => <label key={entry.slug}>
              <input type="checkbox" checked={slugs.includes(entry.slug)} onChange={() => toggle(entry.slug)}/><span className="letter-chip-mark" aria-hidden="true"/><span>{entry.name}</span>
            </label>)}</div>
          </fieldset>
          <div className="letter-fields letter-reveal">
            <label className="letter-field"><span className="letter-label">Votre nom</span>
              <input name="name" autoComplete="name" autoCapitalize="words" enterKeyHint="next" maxLength={120} required value={draft.name}
                {...fieldProps("name")} onChange={e => edit({ ...draft, name: e.target.value }, "name")}/>
              {error("name")}
            </label>
            <label className="letter-field"><span className="letter-label">Votre e-mail</span>
              <input name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="off" spellCheck={false} enterKeyHint="done" maxLength={254} required value={draft.email}
                {...fieldProps("email")} onChange={e => edit({ ...draft, email: e.target.value }, "email")}/>
              {error("email")}
            </label>
          </div>
          <div className="letter-submit letter-reveal">
            <button className="letter-primary" type="submit"><span className="letter-primary-disc" aria-hidden="true"><Envelope/></span><span className="mm-roll" data-text="Relire mon message"><span>Relire mon message</span></span></button>
            <p className="letter-note">Rien n’est envoyé avant votre relecture.</p>
          </div>
        </form> : <div className="letter-review">
          <div className="letter-sheet letter-reveal">
            <p className="letter-to">Destinataire<strong>{studioEmail}</strong></p>
            <textarea className="letter-body" aria-label="Message préparé" ref={compose} value={message} readOnly rows={7}/>
            <span className="letter-seal" aria-hidden="true"><span className="letter-seal-ring"/><img alt="" src={path("/charte/monogramme-ivoire.svg")} width="646" height="504"/></span>
          </div>
          <p className="letter-reveal letter-hint">L’envoi se fait depuis votre messagerie.</p>
          <div className="letter-actions letter-reveal">
            <a className="letter-primary" href={href}><span className="letter-primary-disc" aria-hidden="true"><Envelope/></span><span className="mm-roll" data-text="Ouvrir ma messagerie"><span>Ouvrir ma messagerie</span></span></a>
            <button className="letter-link" type="button" onClick={copy}>Copier le message</button>
          </div>
          <button className="letter-link letter-edit letter-reveal" type="button" onClick={() => changeStep(false)}>← Modifier mon message</button>
          <span role="status" className="letter-status">{copyStatus}</span>
        </div>}
      </div>
    </div>
  </dialog>;
}
