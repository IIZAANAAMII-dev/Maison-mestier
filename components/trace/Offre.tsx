"use client";

import { useEffect, useRef, useState } from "react";
import { atelierPath, path } from "../../lib/maison";
import { atelierPlate } from "../../lib/pavillon";
import { DUR, EASE, MQ, STAGGER, splitText, lineDelays, useMotion } from "../../lib/motion";
import { ApplicationScreen, StoreScreen, WebsiteScreen, examples, type Mode } from "../pavillon/DigitalShowcase";
import "../pavillon/digital-showcase.css";
import "./offre.css";

type Service = { slug: string; title: string; delivery: string };
const families: { name: string; services: Service[] }[] = [
  { name: "Les lieux", services: [
    { slug: "stands-salons", title: "Stands de salon", delivery: "Plans 3D, fabrication et montage" },
    { slug: "evenement", title: "Événements", delivery: "Lancements, soirées et conventions" },
    { slug: "ephemere", title: "Espaces éphémères", delivery: "Pop-up stores, corners et showrooms" },
    { slug: "intendance", title: "Intendance", delivery: "Dossiers exposants, logistique et coordination" },
  ] },
  { name: "L’image", services: [
    { slug: "identite", title: "Identité visuelle", delivery: "Logo, charte, papeterie et packaging" },
    { slug: "contenu", title: "Photo et film", delivery: "Prises de vue, interviews et montage" },
  ] },
  { name: "Le numérique", services: [
    { slug: "digital", title: "Sites et applications", delivery: "Sites vitrines, boutiques et outils métier" },
    { slug: "visibilite", title: "Visibilité", delivery: "Référencement, campagnes et mesure" },
  ] },
];
const all = families.flatMap(f => f.services);
const pad = (n: number) => String(n).padStart(2, "0");

function Arrow() {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6"/>
  </svg>;
}

/* ───────────────────────── Les huit ateliers ───────────────────────── */

export function Offre() {
  const root = useRef<HTMLElement>(null);

  useMotion(root, ({ gsap, ScrollTrigger, mm, reduce, scope }) => {
    const q = gsap.utils.selector(scope);
    const links = q(".offre-row a") as HTMLElement[];

    // ── Desktop: a sticky print beside the register. It follows the row nearest the
    // centre of the screen, and the hovered / focused row takes over while pointed at.
    mm.add(MQ.desktop, () => {
      const index = q(".offre-index")[0] as HTMLElement;
      const shots = q(".offre-shot") as HTMLElement[];
      const rolls = q(".offre-aside-roll") as HTMLElement[];
      if (!index || !shots.length) return;
      let current = 0, z = 2, scrolled = 0, pointed = -1;
      const show = (idx: number) => {
        if (idx === current) return;
        const dir = idx > current ? 1 : -1;
        current = idx;
        links.forEach((a, i) => a.toggleAttribute("data-current", i === idx));
        const shot = shots[idx];
        gsap.set(shot, { zIndex: ++z });
        if (reduce) {
          gsap.set(rolls, { yPercent: (-100 / all.length) * idx });
          return;
        }
        gsap.fromTo(shot, { clipPath: dir > 0 ? "inset(100% 0% 0% 0%)" : "inset(0% 0% 100% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: .75, ease: EASE.inOut, overwrite: true });
        gsap.fromTo(shot.firstElementChild, { scale: 1.25, yPercent: dir * 6 }, { scale: 1, yPercent: 0, duration: 1.1, ease: EASE.out, overwrite: true });
        gsap.to(rolls, { yPercent: (-100 / all.length) * idx, duration: .7, ease: EASE.inOut, overwrite: true });
      };
      links[0]?.setAttribute("data-current", "");
      links.forEach((a, i) => ScrollTrigger.create({
        trigger: a, start: "top 56%", end: "bottom 56%", refreshPriority: -3,
        onToggle: self => { if (self.isActive) { scrolled = i; if (pointed < 0) show(i); } },
      }));
      const over = (e: PointerEvent) => {
        const a = (e.target as Element).closest<HTMLElement>("[data-preview]");
        if (!a) return;
        pointed = Number(a.dataset.preview);
        show(pointed);
      };
      const out = () => { pointed = -1; show(scrolled); };
      const focus = (e: FocusEvent) => {
        const a = (e.target as Element).closest<HTMLElement>("[data-preview]");
        if (a) { pointed = Number(a.dataset.preview); show(pointed); }
      };
      const blur = (e: FocusEvent) => { if (!index.contains(e.relatedTarget as Node)) out(); };
      index.addEventListener("pointerover", over);
      index.addEventListener("pointerleave", out);
      index.addEventListener("focusin", focus);
      index.addEventListener("focusout", blur);

      return () => {
        index.removeEventListener("pointerover", over);
        index.removeEventListener("pointerleave", out);
        index.removeEventListener("focusin", focus);
        index.removeEventListener("focusout", blur);
        links.forEach(a => a.removeAttribute("data-current"));
      };
    });

    if (reduce) return;

    // Reveals are quick (≤ .6s) and start early. When the visitor lands on the register
    // after an anchor jump (header "Nos ateliers", a hash), everything already passed
    // or on screen is shown at once instead of replaying from blank paper.
    const reveals: gsap.core.Timeline[] = [];
    const settle = () => reveals.forEach(tl => {
      const st = tl.scrollTrigger;
      if (st && (st.progress === 1 || st.isActive) && tl.progress() < 1) tl.progress(1);
    });

    // The seal badge turns with the scroll.
    gsap.to(q(".offre-badge-ring"), {
      rotate: 220, ease: EASE.scrub,
      scrollTrigger: { refreshPriority: -3, trigger: scope, start: "top bottom", end: "bottom top", scrub: true },
    });

    // Title: line mask, then label and intro.
    const title = q(".offre-title")[0] as HTMLElement;
    const split = splitText(title);
    const delays = lineDelays(split, STAGGER.lines);
    const head = gsap.timeline({ scrollTrigger: { refreshPriority: -3, trigger: title, start: "top 92%", once: true } });
    head.fromTo(q(".offre-label"), { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: .5, ease: EASE.out }, 0)
      .fromTo(split.inners, { yPercent: 118, rotate: 3 }, { yPercent: 0, rotate: 0, duration: .75, ease: EASE.out, stagger: (i: number) => delays(i) }, 0.05)
      .fromTo(q(".offre-intro > *"), { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: .55, ease: EASE.out, stagger: STAGGER.items }, 0.2)
      .fromTo(q(".offre-badge"), { scale: .6, opacity: 0, rotate: -30 }, { scale: 1, opacity: 1, rotate: 0, duration: .8, ease: EASE.press }, 0.2);
    reveals.push(head);

    // Each family: heading letters, then the register opens row by row.
    q(".offre-family").forEach((family: HTMLElement) => {
      const fq = gsap.utils.selector(family);
      const name = fq(".offre-family-name")[0] as HTMLElement;
      const nameSplit = splitText(name, { chars: true });
      const tl = gsap.timeline({ scrollTrigger: { refreshPriority: -3, trigger: family, start: "top 90%", once: true } });
      reveals.push(tl);
      tl.fromTo(nameSplit.chars, { yPercent: 110 }, { yPercent: 0, duration: .6, ease: EASE.out, stagger: STAGGER.chars }, 0)
        .fromTo(fq(".offre-family-meta > *"), { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: .5, ease: EASE.out, stagger: .05 }, 0.08);

      mm.add("(min-width: 761px)", () => {
        tl.fromTo(fq(".offre-rule"), { scaleX: 0 }, { scaleX: 1, duration: .6, ease: EASE.inOut, stagger: .05 }, 0.02);
        fq(".offre-row").forEach((row: HTMLElement, i: number) => {
          const at = 0.08 + i * .06;
          const rq = gsap.utils.selector(row);
          tl.fromTo(rq(".offre-name-inner"), { yPercent: 115, rotate: 2 }, { yPercent: 0, rotate: 0, duration: .6, ease: EASE.out }, at)
            .fromTo(rq(".offre-num, .offre-desc, .offre-arrow"), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: .5, ease: EASE.out, stagger: .04 }, at + .08);
        });
      });
      mm.add(MQ.mobile, () => {
        // The numeral belongs to its photo: it rises inside the print once the wipe has opened it.
        tl.fromTo(fq(".offre-row"), { x: 48, opacity: 0 }, { x: 0, opacity: 1, duration: .6, ease: EASE.out, stagger: STAGGER.items }, 0.05)
          .fromTo(fq(".offre-figure"), { clipPath: "inset(100% 0% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: .6, ease: EASE.inOut, stagger: STAGGER.items, clearProps: "clipPath" }, 0.05)
          .fromTo(fq(".offre-figure img"), { scale: 1.2 }, { scale: 1, duration: 1, ease: EASE.out, stagger: STAGGER.items }, 0.05)
          .fromTo(fq(".offre-num"), { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .45, ease: EASE.out, stagger: STAGGER.items }, 0.45);
      });
    });

    // Already past (refresh, back navigation) or landed on by an anchor: show it all.
    const onRefresh = () => settle();
    ScrollTrigger.addEventListener("refresh", onRefresh);
    requestAnimationFrame(settle);
    const onNav = (e: Event) => {
      const a = (e.target as Element | null)?.closest?.("a[href*='#ateliers'], a[href*='#offre']");
      if (a) window.setTimeout(settle, 60);
    };
    const onHash = () => window.setTimeout(settle, 60);
    document.addEventListener("click", onNav, true);
    window.addEventListener("hashchange", onHash);
    let jumpTimer = 0;
    const onJump = () => { window.clearTimeout(jumpTimer); jumpTimer = window.setTimeout(settle, 120); };
    // A very fast scroll (scrollbar drag, End key) lands the same way.
    let lastY = window.scrollY;
    const onFast = () => { const y = window.scrollY; if (Math.abs(y - lastY) > window.innerHeight * .9) onJump(); lastY = y; };
    window.addEventListener("scroll", onFast, { passive: true });
    return () => {
      ScrollTrigger.removeEventListener("refresh", onRefresh);
      document.removeEventListener("click", onNav, true);
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("scroll", onFast);
      window.clearTimeout(jumpTimer);
    };
  }, []);

  // Mobile carousels: progress hairline and a live "1 / 4" under each family.
  useEffect(() => {
    const lists = root.current?.querySelectorAll<HTMLElement>(".offre-rows");
    if (!lists) return;
    const offs: (() => void)[] = [];
    lists.forEach(list => {
      const family = list.parentElement;
      const bar = family?.querySelector<HTMLElement>(".offre-progress i");
      const now = family?.querySelector<HTMLElement>("[data-offre-now]");
      const cards = Array.from(list.children) as HTMLElement[];
      if (!bar) return;
      let frame = 0;
      const update = () => {
        frame = 0;
        const max = list.scrollWidth - list.clientWidth;
        const visible = list.clientWidth / list.scrollWidth;
        const p = max > 0 ? list.scrollLeft / max : 0;
        bar.style.transform = `translateX(${(p * (1 / visible - 1) * 100).toFixed(2)}%)`;
        bar.style.width = (visible * 100).toFixed(2) + "%";
        if (now && cards.length) {
          // The card whose left edge is nearest the snap line, or the last one at the end.
          const pad = parseFloat(getComputedStyle(list).scrollPaddingLeft) || 0;
          let best = 0, dist = Infinity;
          cards.forEach((c, i) => { const d = Math.abs(c.offsetLeft - pad - list.scrollLeft); if (d < dist) { dist = d; best = i; } });
          if (max > 0 && list.scrollLeft >= max - 4) best = cards.length - 1;
          now.textContent = String(best + 1);
        }
      };
      const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
      update();
      list.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("resize", onScroll);
      offs.push(() => { list.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); cancelAnimationFrame(frame); });
    });
    return () => offs.forEach(off => off());
  }, []);

  let n = 0;
  return <section className="offre" id="offre" aria-labelledby="offre-title" ref={root}>
    <div className="mm-container offre-inner">
      <header className="offre-head">
        <p className="t-label offre-label"><span className="offre-label-count">(08)</span>Les savoir-faire</p>
        <h2 id="offre-title" className="offre-title">Les huit <i>ateliers.</i></h2>
        <div className="offre-intro">
          <p>Un métier pour un besoin précis, ou plusieurs ateliers pour porter votre projet du premier croquis au jour J.</p>
          <a className="mm-link offre-contact" href="#projet">Échanger sur votre projet</a>
        </div>
        <div className="offre-badge" aria-hidden="true">
          <svg className="offre-badge-ring" viewBox="0 0 200 200">
            <defs><path id="offre-circle" d="M100 100m-78 0a78 78 0 1 1 156 0a78 78 0 1 1-156 0"/></defs>
            <text><textPath href="#offre-circle">Huit ateliers · Une seule Maison · Huit ateliers · Une seule Maison ·</textPath></text>
          </svg>
          <img src={path("/charte/monogramme-cachet.svg")} alt="" width="64" height="56"/>
        </div>
      </header>

      <div className="offre-index" id="ateliers">
        {families.map(({ name, services }, fi) => <section key={name} className="offre-family" aria-labelledby={"branche-" + services[0].slug}>
          <header className="offre-family-head">
            <h3 id={"branche-" + services[0].slug} className="offre-family-name">{name}</h3>
            <p className="offre-family-meta">
              <span className="offre-family-num">{pad(fi + 1)}<span aria-hidden="true">/03</span></span>
              <span className="offre-family-size">{services.length === 2 ? "Deux ateliers" : "Quatre ateliers"}</span>
              <span className="offre-live" aria-hidden="true"><b data-offre-now="">1</b><i>/</i>{services.length}</span>
              <span className="offre-swipe" aria-hidden="true">Glisser <Arrow/></span>
            </p>
          </header>
          <ul className="offre-rows" role="list">
            {services.map(({ slug, title, delivery }) => {
              const i = n++;
              const plate = atelierPlate[slug];
              return <li key={slug} className="offre-row">
                <span className="offre-rule" aria-hidden="true"/>
                <a href={atelierPath(slug)} data-preview={i}>
                  <span className="offre-num" aria-hidden="true">{pad(i + 1)}</span>
                  <span className="offre-figure">
                    <img src={path(plate.mobile)} alt="" width="720" height="850" loading="lazy" decoding="async"/>
                  </span>
                  <span className="offre-name"><span className="offre-name-inner">{title}</span></span>
                  <span className="offre-desc">{delivery}</span>
                  <span className="offre-arrow" aria-hidden="true"><Arrow/></span>
                </a>
              </li>;
            })}
          </ul>
          <div className="offre-progress" aria-hidden="true"><i/></div>
        </section>)}

        <aside className="offre-aside" aria-hidden="true">
          <div className="offre-aside-inner">
            <div className="offre-aside-frame">
              {all.map(({ slug }, i) => <div key={slug} className="offre-shot" style={{ zIndex: i === 0 ? 1 : 0 }}>
                <img src={path(atelierPlate[slug].file)} alt="" width="1280" height="853" loading={i === 0 ? "eager" : "lazy"} decoding="async"/>
              </div>)}
              <p className="offre-aside-count">
                <span className="offre-roll-mask"><span className="offre-aside-roll">{all.map((_, i) => <span key={i}>{pad(i + 1)}</span>)}</span></span>
                <span>/08</span>
              </p>
            </div>
            <p className="offre-aside-caption">
              <span className="offre-roll-mask offre-roll-mask--name"><span className="offre-aside-roll">{all.map(({ slug, title }) => <span key={slug}>{title}</span>)}</span></span>
              <span className="offre-aside-hint">Ouvrir l’atelier →</span>
            </p>
          </div>
        </aside>
      </div>
    </div>
  </section>;
}

/* ───────────────────────── Du papier à l’écran ───────────────────────── */

const order: Mode[] = ["store", "site", "app"];

export function OffreDigitale() {
  const root = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<Mode>("store");
  const modeRef = useRef<Mode>("store");
  const pinned = useRef<{ go: (m: Mode) => void } | null>(null);
  const paused = useRef(false);
  const demo = atelierPath("digital") + "#demonstrations";

  const apply = (m: Mode) => {
    if (modeRef.current === m) return;
    modeRef.current = m;
    setMode(m);
  };

  useMotion(root, ({ gsap, ScrollTrigger, mm, reduce, scope }) => {
    if (reduce) return;
    const q = gsap.utils.selector(scope);
    const card = q(".ecran-card")[0] as HTMLElement;
    const stage = q(".ecran-stage")[0] as HTMLElement;
    const devices = q(".ecran-devices")[0] as HTMLElement;

    // Title and copy reveal once.
    const title = q(".ecran-title")[0] as HTMLElement;
    const split = splitText(title);
    const delays = lineDelays(split, STAGGER.lines);
    gsap.timeline({ scrollTrigger: { refreshPriority: -3, trigger: title, start: "top 88%", once: true } })
      .fromTo(q(".ecran-label"), { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: DUR.m, ease: EASE.out }, 0)
      .fromTo(split.inners, { yPercent: 118, rotate: 3 }, { yPercent: 0, rotate: 0, duration: DUR.xl, ease: EASE.out, stagger: (i: number) => delays(i) }, .08)
      .fromTo(q(".ecran-copy, .ecran-steps li, .ecran-actions"), { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: DUR.m, ease: EASE.out, stagger: STAGGER.items }, .3);

    mm.add(MQ.desktop, () => {
      // 1. The screen opens: the red card grows to full bleed while the device straightens.
      const enter = gsap.timeline({ scrollTrigger: { refreshPriority: -4, trigger: scope, start: "top bottom", end: "top top", scrub: true } });
      enter.fromTo(card, { clipPath: "inset(7% 5% 0% 5% round 2.6rem)" }, { clipPath: "inset(0% 0% 0% 0% round 0rem)", ease: EASE.scrub }, 0)
        .fromTo(devices, { rotateX: 24, rotateY: -14, rotateZ: 3, y: 120, scale: .86 }, { rotateX: 0, rotateY: 0, rotateZ: 0, y: 0, scale: 1, ease: EASE.scrub, force3D: "auto" }, 0);

      // 2. Pinned: the device turns while the three prototypes cycle.
      const total = order.length;
      const st = ScrollTrigger.create({
        trigger: card, refreshPriority: -4, start: "top top", end: "+=" + Math.round(window.innerHeight * 1.3), pin: true, scrub: true,
        animation: gsap.timeline()
          // At rest the device faces the reader (no 3D tilt), so the prototype text stays crisp.
          .fromTo(q(".ecran-phone"), { y: 40 }, { y: -50, ease: EASE.scrub, duration: 1 }, 0)
          .fromTo(q(".ecran-glow"), { xPercent: -20 }, { xPercent: 20, ease: EASE.scrub, duration: 1 }, 0),
        onUpdate: self => {
          const p = self.progress;
          const idx = Math.min(total - 1, Math.floor(p * total));
          apply(order[idx]);
          const local = p * total - idx;
          q(".ecran-steps li").forEach((li: HTMLElement, i: number) => {
            li.style.setProperty("--fill", i < idx ? "1" : i === idx ? local.toFixed(3) : "0");
          });
        },
      });
      pinned.current = {
        go: (m: Mode) => {
          const i = order.indexOf(m);
          const y = st.start + (st.end - st.start) * ((i + .5) / total);
          window.scrollTo({ top: y, behavior: "smooth" });
        },
      };

      // 3. Pointer: a gentle look around the device.
      if (window.matchMedia(MQ.fine).matches) {
        const rx = gsap.quickTo(stage, "rotateX", { duration: .8, ease: "power3", force3D: "auto" } as gsap.TweenVars);
        const ry = gsap.quickTo(stage, "rotateY", { duration: .8, ease: "power3", force3D: "auto" } as gsap.TweenVars);
        const move = (e: PointerEvent) => {
          const b = stage.getBoundingClientRect();
          ry(((e.clientX - b.left) / b.width - .5) * 5);
          rx(((e.clientY - b.top) / b.height - .5) * -4);
        };
        const reset = () => { rx(0); ry(0); };
        card.addEventListener("pointermove", move);
        card.addEventListener("pointerleave", reset);
        return () => {
          pinned.current = null;
          card.removeEventListener("pointermove", move);
          card.removeEventListener("pointerleave", reset);
        };
      }
      return () => { pinned.current = null; };
    });

    mm.add("(max-width: 1024px)", () => {
      gsap.fromTo(card, { clipPath: "inset(4% 3.5% 0% 3.5% round 1.6rem)" }, {
        clipPath: "inset(0% 0% 0% 0% round 0rem)", ease: EASE.scrub,
        scrollTrigger: { refreshPriority: -3, trigger: scope, start: "top bottom", end: "top 15%", scrub: true },
      });
      gsap.fromTo(devices, { rotateX: 28, rotateZ: -4, y: 80, scale: .88 }, {
        rotateX: 0, rotateZ: 0, y: 0, scale: 1, ease: EASE.scrub, force3D: "auto",
        scrollTrigger: { refreshPriority: -3, trigger: devices, start: "top bottom", end: "center 55%", scrub: true },
      });
      gsap.fromTo(q(".ecran-phone"), { y: 70 }, {
        y: -20, ease: EASE.scrub,
        scrollTrigger: { refreshPriority: -3, trigger: devices, start: "top bottom", end: "bottom top", scrub: true },
      });

      // Autoplay through the prototypes while visible, until the visitor chooses one.
      let timer = 0;
      const tick = () => {
        if (paused.current) return;
        const next = order[(order.indexOf(modeRef.current) + 1) % order.length];
        apply(next);
      };
      const io = new IntersectionObserver(([entry]) => {
        window.clearInterval(timer);
        if (entry.isIntersecting) timer = window.setInterval(tick, 3400);
      }, { threshold: .35 });
      io.observe(stage);
      return () => { io.disconnect(); window.clearInterval(timer); };
    });
  }, []);

  const choose = (m: Mode) => {
    paused.current = true;
    if (pinned.current) pinned.current.go(m);
    else apply(m);
  };

  return <section id="offre-web" className="ecran" data-header="dark" data-masthead="dark" aria-labelledby="offre-web-title" ref={root}>
    <div className="ecran-card on-dark" data-mode={mode}>
      <div className="ecran-glow" aria-hidden="true"/>
      <div className="mm-container ecran-layout">
        <div className="ecran-notes">
          <p className="t-label ecran-label">L’atelier numérique</p>
          <h2 id="offre-web-title" className="ecran-title">Du papier <i>à l’écran.</i></h2>
          <p className="ecran-copy">Le carton gaufré devient une fiche produit. Explorez notre boutique de papeterie, le site vitrine et l’application de suivi de projet.</p>
          <ol className="ecran-steps" role="list">
            {order.map((m, i) => <li key={m} data-active={mode === m || undefined}>
              <button type="button" aria-pressed={mode === m} aria-controls="ecran-stage" onClick={() => choose(m)}>
                <span className="ecran-step-num">{pad(i + 1)}</span>
                <span className="ecran-step-name">{examples[m].label}</span>
                <span className="ecran-step-line">{examples[m].heading}</span>
              </button>
              <span className="ecran-step-bar" aria-hidden="true"/>
            </li>)}
          </ol>
          <div className="ecran-actions">
            <a className="mm-btn mm-btn--paper" href={demo} data-magnetic="0.25">
              <span data-magnetic-inner=""><span className="mm-roll" data-text="Ouvrir les prototypes"><span>Ouvrir les prototypes</span></span></span>
            </a>
          </div>
        </div>
        <a id="ecran-stage" className="ecran-stage" href={demo} aria-label={"Voir le prototype : " + examples[mode].label} data-cursor="Explorer" data-cursor-tone="paper">
          <div className="ecran-devices" aria-hidden="true">
            <div className="ecran-browser">
              <div className="ecran-browser-bar"><i/><i/><i/><span>Prototype · {examples[mode].label}</span></div>
              <div className="digital-laptop-display ecran-display">
                <StoreScreen/>
                <WebsiteScreen/>
                <ApplicationScreen/>
              </div>
            </div>
            <div className="digital-phone ecran-phone">
              <div className="digital-phone-display">
                <StoreScreen compact/>
                <WebsiteScreen compact/>
                <ApplicationScreen compact/>
              </div>
            </div>
          </div>
        </a>
      </div>
    </div>
  </section>;
}
