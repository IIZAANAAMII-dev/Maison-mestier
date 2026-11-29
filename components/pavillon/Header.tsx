"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { usePathname } from "next/navigation";
import { path } from "../../lib/maison";
import { mainLinks, studioEmail } from "../../lib/pavillon";
import { DUR, EASE, gsap, lockScroll, prefersReducedMotion, unlockScroll } from "../../lib/motion";
import "./header-motion.css";

const contactTitle = "Parlons projet";
const navigationLinks = mainLinks.map(({ title, hash }) => ({ title, section: hash, href: path("/#" + hash) }));
const laboratory = { title: "Le laboratoire", section: "laboratoire", href: path("/laboratoire/") };
const scouting = { title: "Les repérages", section: "reperages", href: path("/reperages/") };
const contact = { title: contactTitle, section: "contact", href: path("/#projet") };
const menuLinks = [...navigationLinks, laboratory, scouting];

/** One picture per menu entry: the preview beside the list (wide screens), a thumbnail in the row (phones). */
const linkPictures: Record<string, string> = {
  maison: "/images/releves/atelier.webp",
  montage: "/trace/stand.webp",
  etudes: "/images/empreinte.webp",
  ateliers: "/metiers/stands-mobile.webp",
  laboratoire: "/trace/labo-accueil.webp",
  reperages: "/trace/pli.webp",
};
const sectionIds = ["seuil", ...mainLinks.map(({ hash }) => hash), "contact"];

const linkNotes: Record<string, string> = {
  maison: "Du croquis au plan 3D",
  montage: "Du mobilier au montage",
  etudes: "Trois pièces à découvrir",
  ateliers: "Les métiers de la Maison",
  laboratoire: "Manipuler la maquette",
  reperages: "Cadrages, matières, navigation",
};

/** Surfaces that turn the masthead light-on-dark. Sections opt in with data-header="dark". */
const DARK_SURFACES = '[data-header="dark"], [data-masthead="dark"], #contact, .trace-footer';
const LIGHT_SURFACES = '[data-header="light"]';

/** Text that rolls to a copy of itself on hover (pure CSS, see .mm-roll in globals.css). */
function Roll({ children }: { children: string }) {
  return <span className="mm-roll" data-text={children}><span>{children}</span></span>;
}

function Brand({ onClick }: { onClick?: (event: MouseEvent<HTMLAnchorElement>) => void }) {
  return <a className="trace-brand" data-section="seuil" href={path("/")} aria-label="Maison Mestier, accueil" onClick={onClick}>
    <span className="brand-mark" aria-hidden="true">
      <img alt="" className="brand-ink" src={path("/charte/monogramme-encre.svg")} width="45" height="37" />
      <img alt="" className="brand-ivory" src={path("/charte/monogramme-ivoire.svg")} width="45" height="37" />
    </span>
    <span className="brand-name">Maison <i>Mestier</i></span>
  </a>;
}

export default function Header() {
  const pathname = usePathname();
  const header = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const menuClose = useRef<HTMLButtonElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const locked = useRef(false);
  const [expanded, setExpanded] = useState(false);
  const [preview, setPreview] = useState(0);

  const finishMenu = useCallback(() => {
    timeline.current?.kill();
    timeline.current = null;
    document.documentElement.removeAttribute("data-header-menu-open");
    const dialog = menu.current;
    if (dialog?.open) dialog.close();
    if (dialog) gsap.set(dialog.querySelectorAll(".menu-sheet, .menu-line-inner, .menu-fade, .menu-preview, .menu-links li"), { clearProps: "all" });
    if (locked.current) { locked.current = false; unlockScroll(); }
    setExpanded(false);
  }, []);

  function openMenu() {
    const dialog = menu.current;
    if (!dialog || dialog.open) return;
    if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", "");
    document.documentElement.setAttribute("data-header-menu-open", "");
    if (!locked.current) { locked.current = true; lockScroll(); }
    dialog.scrollTop = 0;
    menuClose.current?.focus({ preventScroll: true });
    setExpanded(true);
    if (prefersReducedMotion()) return;
    timeline.current?.kill();
    const sheet = dialog.querySelector(".menu-sheet");
    const lines = dialog.querySelectorAll(".menu-line-inner");
    const fades = dialog.querySelectorAll(".menu-fade");
    timeline.current = gsap.timeline()
    const figure = dialog.querySelector(".menu-preview");
    const rules = dialog.querySelectorAll(".menu-links li");
    timeline.current = gsap.timeline()
      .fromTo(sheet, { clipPath: "inset(0% 0% 100% 0% round 0 0 40% 40%)" }, { clipPath: "inset(0% 0% 0% 0% round 0 0 0% 0%)", duration: DUR.m, ease: EASE.inOut })
      .fromTo(rules, { "--rule": 0 }, { "--rule": 1, duration: DUR.l, ease: EASE.inOut, stagger: 0.06 }, 0.3)
      .fromTo(lines, { yPercent: 118, rotate: 3 }, { yPercent: 0, rotate: 0, duration: DUR.l, ease: EASE.out, stagger: 0.06 }, 0.42)
      .fromTo(figure, { clipPath: "inset(100% 0% 0% 0% round 1.5rem)" }, { clipPath: "inset(0% 0% 0% 0% round 1.5rem)", duration: DUR.l, ease: EASE.inOut }, 0.4)
      .fromTo(fades, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: DUR.m, ease: EASE.out, stagger: 0.05 }, 0.7);
  }

  function closeMenu() {
    const dialog = menu.current;
    if (!dialog?.open || dialog.hasAttribute("data-closing")) return;
    if (prefersReducedMotion() || !timeline.current) {
      finishMenu();
      toggle.current?.focus({ preventScroll: true });
      return;
    }
    dialog.setAttribute("data-closing", "");
    timeline.current.kill();
    const sheet = dialog.querySelector(".menu-sheet");
    const lines = dialog.querySelectorAll(".menu-line-inner");
    timeline.current = gsap.timeline({
      onComplete: () => {
        dialog.removeAttribute("data-closing");
        finishMenu();
        toggle.current?.focus({ preventScroll: true });
      },
    })
      .to(lines, { yPercent: -110, duration: DUR.s, ease: EASE.in, stagger: 0.03 })
      .to(sheet, { clipPath: "inset(0% 0% 100% 0% round 0 0 40% 40%)", duration: DUR.s + 0.1, ease: EASE.inOut }, 0.15);
  }

  function followMenuLink(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    // Unlock before the browser (or the curtain) follows the link.
    menu.current?.removeAttribute("data-closing");
    if (menu.current?.open) finishMenu();
  }

  useEffect(() => {
    const el = header.current;
    const dialog = menu.current;
    if (!el || !dialog) return;

    const controller = new AbortController();
    const { signal } = controller;
    const onHome = Boolean(document.getElementById("seuil"));
    const relevantPath = new URL(window.location.href).pathname.slice(path("/").length);
    const interiorSection = relevantPath.startsWith("ateliers/") ? "ateliers"
      : relevantPath.startsWith("recherches/") ? "etudes"
      : relevantPath.startsWith("laboratoire") ? "laboratoire"
      : "";
    const chapters = sectionIds.flatMap(id => {
      const section = document.getElementById(id);
      return section ? [{ id, section }] : [];
    });
    let positions: { id: string; top: number }[] = [];
    let footerTop = Infinity;
    let filmUntil = 0;
    let surfaces: { from: number; until: number; dark: boolean; depth: number }[] = [];
    let currentSection = "";
    let lastY = window.scrollY;
    let travel = 0;
    let frame = 0;

    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const delta = y - lastY;
      lastY = y;
      el.toggleAttribute("data-scrolled", y > 24 || !onHome);
      el.toggleAttribute("data-opening", onHome && y <= 24);

      // Hide on the way down, come back on the way up (after a little travel to avoid jitter).
      travel = Math.sign(delta) === Math.sign(travel) ? travel + delta : delta;
      const menuOpen = document.documentElement.hasAttribute("data-header-menu-open");
      // Over the footer the Maison signs by itself: the masthead steps aside so the two marks never meet.
      const overFooter = y + el.offsetHeight > footerTop;
      const focused = el.contains(document.activeElement);
      const keep = menuOpen || focused || y < window.innerHeight * 0.35;
      if (keep) el.removeAttribute("data-hidden");
      else if (overFooter || travel > 18) el.setAttribute("data-hidden", "");
      else if (travel < -10) el.removeAttribute("data-hidden");
      // Home: the film scrim over the opening, then the glass bar once the paper has taken over.
      // (Static form of the opening, reduced motion: the chapters are copy, so the glass bar comes back.)
      const staticFilm = !document.getElementById("seuil")?.hasAttribute("data-live") && y > window.innerHeight * .5;
      el.toggleAttribute("data-scrolled-past", !onHome || staticFilm || y + el.offsetHeight > filmUntil);

      // Tone: the deepest surface under the masthead's middle line wins.
      const line = y + el.offsetHeight * 0.5;
      let tone: { dark: boolean; depth: number } | null = null;
      for (const s of surfaces) if (line >= s.from && line < s.until && (!tone || s.depth >= tone.depth)) tone = s;
      const dark = Boolean(tone?.dark);
      el.toggleAttribute("data-lacquer", dark);
      el.dataset.tone = dark ? "dark" : "light";

      const sightline = y + Math.min(window.innerHeight * .19, 160);
      let nextSection = interiorSection;
      for (const location of positions) {
        if (location.top > sightline) break;
        nextSection = location.id;
      }
      if (currentSection === nextSection) return;
      currentSection = nextSection;
      document.querySelectorAll<HTMLAnchorElement>(".trace-header [data-section], .site-menu [data-section]").forEach(anchor => {
        if (anchor.dataset.section === currentSection) anchor.setAttribute("aria-current", onHome ? "location" : "page");
        else anchor.removeAttribute("aria-current");
      });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const measure = () => {
      const y = window.scrollY;
      positions = chapters.map(({ id, section }) => ({ id, top: section.getBoundingClientRect().top + y }))
        .sort((a, b) => a.top - b.top);
      const depthOf = (node: Element) => { let d = 0; for (let n: Element | null = node; n; n = n.parentElement) d++; return d; };
      surfaces = [
        ...Array.from(document.querySelectorAll(DARK_SURFACES)).map(node => ({ node, dark: true })),
        ...Array.from(document.querySelectorAll(LIGHT_SURFACES)).map(node => ({ node, dark: false })),
      ].map(({ node, dark }) => {
        const b = node.getBoundingClientRect();
        // A section that the next one slides over (negative margin) ends where its successor starts.
        const next = node.nextElementSibling?.getBoundingClientRect();
        const until = next && next.height > 0 && next.top < b.bottom && next.top > b.top ? next.top : b.bottom;
        return { from: b.top + y, until: until + y, dark, depth: depthOf(node) };
      });
      const footer = document.querySelector(".mm-foot, .trace-footer");
      footerTop = footer ? footer.getBoundingClientRect().top + y : Infinity;
      const film = document.getElementById("seuil");
      if (film) {
        const b = film.getBoundingClientRect();
        const next = film.nextElementSibling?.getBoundingClientRect();
        filmUntil = (next && next.height > 0 && next.top < b.bottom ? next.top : b.bottom) + y;
      } else filmUntil = 0;
      update();
    };
    const layoutObserver = new ResizeObserver(() => { measure(); });
    layoutObserver.observe(document.body);
    for (const { section } of chapters) layoutObserver.observe(section);
    measure();

    window.addEventListener("scroll", schedule, { passive: true, signal });
    window.addEventListener("resize", measure, { passive: true, signal });
    el.addEventListener("focusin", () => el.removeAttribute("data-hidden"), { signal });
    // Show the masthead when the pointer reaches the top edge (desktop).
    document.addEventListener("pointermove", event => {
      if (event.pointerType === "mouse" && event.clientY < 70) el.removeAttribute("data-hidden");
    }, { passive: true, signal });
    window.addEventListener("pagehide", finishMenu, { signal });

    return () => {
      finishMenu();
      controller.abort();
      layoutObserver.disconnect();
      cancelAnimationFrame(frame);
      el.removeAttribute("data-lacquer");
      el.removeAttribute("data-opening");
      el.removeAttribute("data-hidden");
      el.removeAttribute("data-scrolled-past");
      document.querySelectorAll("[data-section][aria-current]").forEach(anchor => anchor.removeAttribute("aria-current"));
    };
  }, [pathname, finishMenu]);

  return <header className="trace-header" ref={header}>
    <Brand />
    <div className="header-tools">
      <nav className="trace-nav" aria-label="Navigation principale">
        {navigationLinks.map(link => <a key={link.section} data-section={link.section} href={link.href}><Roll>{link.title}</Roll></a>)}
      </nav>
      <a className="header-contact" aria-haspopup="dialog" data-section={contact.section} data-magnetic="0.25" href={contact.href}>
        <span className="action-pearl" aria-hidden="true" /><span data-magnetic-inner=""><Roll>{contact.title}</Roll></span>
      </a>
      <button type="button" ref={toggle} className="header-menu-toggle" aria-haspopup="dialog" aria-controls="maison-menu" aria-expanded={expanded} onClick={openMenu}>
        <span className="toggle-label">Menu</span><span className="header-menu-glyph" aria-hidden="true" />
      </button>
    </div>
    <dialog
      id="maison-menu"
      className="site-menu"
      aria-label="Menu de la Maison"
      ref={menu}
      onCancel={event => { event.preventDefault(); closeMenu(); }}
      onClose={() => { if (!menu.current?.open) finishMenu(); }}
    >
      <div className="menu-sheet">
        <div className="menu-masthead">
          <Brand onClick={followMenuLink} />
          <button className="header-menu-close" ref={menuClose} type="button" onClick={closeMenu}>
            <span className="toggle-label">Fermer</span><span className="header-menu-glyph" aria-hidden="true" />
          </button>
        </div>
        <nav className="menu-links" aria-label="Menu principal">
          <ol>{menuLinks.map((link, i) =>
            <li key={link.section}>
              <a data-section={link.section} href={link.href} onClick={followMenuLink}
                onPointerEnter={() => setPreview(i)} onFocus={() => setPreview(i)}>
                <span className="menu-line"><span className="menu-line-inner">
                  <span className="menu-index" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                  <span className="menu-title">{link.title}</span>
                </span></span>
                <small className="menu-note menu-fade">{linkNotes[link.section]}</small>
                <img className="menu-thumb menu-fade" src={path(linkPictures[link.section])} alt="" width="96" height="120" loading="lazy" decoding="async" />
              </a>
            </li>
          )}</ol>
        </nav>
        <figure className="menu-preview" aria-hidden="true">
          {menuLinks.map((link, i) =>
            <img key={link.section} src={path(linkPictures[link.section])} alt="" loading="lazy" decoding="async" data-active={i === preview ? "" : undefined} />
          )}
          <figcaption><i>{String(preview + 1).padStart(2, "0")}</i> {linkNotes[menuLinks[preview].section]}</figcaption>
        </figure>
        <div className="menu-foot">
          <a className="menu-project menu-fade" data-section={contact.section} aria-haspopup="dialog" href={contact.href} onClick={followMenuLink}>
            <span className="action-pearl" aria-hidden="true" />Écrire à la Maison
          </a>
          <a className="menu-mail menu-fade" href={"mailto:" + studioEmail}>{studioEmail}</a>
          <p className="menu-sign menu-fade" aria-hidden="true">Stands · Événements · Identités · Sites &amp; applications</p>
        </div>
      </div>
    </dialog>
  </header>;
}
