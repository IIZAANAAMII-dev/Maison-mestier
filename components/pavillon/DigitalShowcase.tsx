"use client";

// The three prototypes of the digital atelier (direction §3.1, §4.5, §4.13): a boutique, a site vitrine and an
// application de suivi de projet, shown as real pages inside quiet device frames (a browser window with a
// labelled bar and no traffic lights; a phone with a 6 px bezel and no notch drawing). The pages are laid out
// in container units (cqi) of a 1280 px browser or a 390 px phone, so they are crisp at every size, and they
// are taller than their screen: the home scrolls them under the scroll, the atelier page on hover.
//
// Exports used elsewhere:
//   examples, Mode                     the prototypes and their copy (home segmented control, atelier page)
//   StoreScreen, WebsiteScreen, ApplicationScreen   one page each; `compact` = the phone layout
//   BrowserFrame, PhoneFrame           the quiet frames (children = screens, stacked)
//   default DigitalShowcase            the atelier page block `#prototypes` (§4.13)
import { useEffect, useRef, useState, type ReactNode } from "react";
import { path } from "../../lib/maison";
import { Segmented, UiIcon } from "../global/ui";
import "./digital-showcase.css";

export const examples = {
  store: {
    label: "Boutique",
    heading: "De la collection à la commande.",
    copy: "Nous concevons le catalogue, les fiches, le panier et le paiement autour de vos produits. Côté gestion, votre équipe retrouve ses commandes dans la boutique ou dans son logiciel habituel.",
    features: ["Catalogue, variantes et stock", "Panier et paiement en ligne", "Gestion des commandes et des livraisons"],
  },
  site: {
    label: "Site vitrine",
    heading: "De la découverte au premier échange.",
    copy: "Un visiteur découvre vos métiers, trouve ce qui lui correspond et vous contacte. Nous dessinons ce parcours, développons les pages et donnons à votre équipe la main sur les contenus.",
    features: ["Site et direction artistique sur mesure", "Gestion des contenus", "Formulaires et connexion CRM"],
  },
  app: {
    label: "Application",
    heading: "Simplifier le travail au quotidien.",
    copy: "Une application web ou mobile pour piloter un projet, suivre des commandes ou réunir vos documents. Nous concevons les écrans autour de vos usages et connectons vos outils existants.",
    features: ["Application web et mobile", "Comptes, rôles et espace client", "Tableaux de bord et intégrations métier"],
  },
} as const;

export type Mode = keyof typeof examples;
export const MODES: Mode[] = ["store", "site", "app"];

type ScreenProps = {
  compact?: boolean;
  /** The screen is the one shown (others stay stacked under it, hidden). */
  on?: boolean;
};

/** A picture with an AVIF source and a WebP fallback (the page images are small: lazy, async). */
function Pic({ base, alt = "", width, height, className, dock, avif = true }: { base: string; alt?: string; width: number; height: number; className?: string; dock?: string; avif?: boolean }) {
  return <picture className={className}>
    {avif && <source type="image/avif" srcSet={path(base + ".avif")}/>}
    <img src={path(base + ".webp")} alt={alt} width={width} height={height} loading="lazy" decoding="async" data-dock-target={dock}/>
  </picture>;
}

/** A screen: a fixed bar (and a fixed sidebar for the application) over a page that scrolls under them. */
function Screen({ kind, compact, on, bar, aside, children }: { kind: Mode; compact?: boolean; on?: boolean; bar?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return <div className={"ds-screen ds-screen--" + kind + (compact ? " ds-screen--compact" : "")} data-nosnippet="" data-screen={kind} data-on={on ? "" : undefined}>
    <div className="ds-page"><div className="ds-page__inner">{children}</div></div>
    {aside && <div className="ds-fixed ds-fixed--aside"><div className="ds-page__inner">{aside}</div></div>}
    {bar && <div className="ds-fixed ds-fixed--bar"><div className="ds-page__inner">{bar}</div></div>}
  </div>;
}

/* ── Boutique: Éditions Mestier, papeterie d’atelier ─────────────────────────────────────────────────── */

/**
 * The product image is the landing target of L’empreinte’s flight (`[data-dock-target="ecran-produit"]`,
 * direction §4.5): pass `dock` on the one screen that receives it (the browser on desktop, the phone on phones).
 */
export function StoreScreen({ compact = false, on, dock = false }: ScreenProps & { dock?: boolean }) {
  const product = <Pic className="ds-store__product" base="/images/v4/empreinte-carte" width={1600} height={1200} avif
    dock={dock ? "ecran-produit" : undefined}/>;
  const bar = <div className="ds-bar">
    <b className="ds-wordmark">Éditions Mestier</b>
    <span className="ds-nav">{compact ? <span>Panier</span> : <><span>Collections</span><span>L’atelier</span><span>Panier</span></>}</span>
  </div>;
  return <Screen kind="store" compact={compact} on={on} bar={bar}>
    <div className="ds-bar-space" aria-hidden="true"/>
    <div className="ds-store__hero">
      <div className="ds-store__media">{product}</div>
      <div className="ds-store__info">
        <small>Papeterie d’atelier</small>
        <strong className="ds-serif">Le coffret de correspondance</strong>
        <p>Cartes gaufrées et enveloppes assorties.</p>
        <span className="ds-store__label">Choisir la finition</span>
        <span className="ds-store__swatches"><i/><i/><i/></span>
        <b className="ds-cta">Ajouter au panier</b>
      </div>
    </div>
    <div className="ds-section">
      <strong className="ds-serif ds-h">Dans la même collection</strong>
      <div className="ds-tiles">
        {/* the Maison’s own études photographs (no seal, no envelope: §7.2, §9.4) */}
        <figure><Pic base="/metiers/v4/proto-cartes" width={480} height={480}/><figcaption>Cartes gaufrées</figcaption></figure>
        <figure><Pic base="/metiers/v4/proto-matrice" width={480} height={480}/><figcaption>Matrice en laiton</figcaption></figure>
        <figure><Pic base="/metiers/v4/proto-papier" width={480} height={480}/><figcaption>Papier à lettres</figcaption></figure>
      </div>
    </div>
    <div className="ds-foot"><span>Livraison et retours</span><span>Nous écrire</span></div>
  </Screen>;
}

/* ── Site vitrine ────────────────────────────────────────────────────────────────────────────────────── */

export function WebsiteScreen({ compact = false, on }: ScreenProps) {
  const bar = <div className="ds-bar">
    <img className="ds-signature" src={path("/charte/signature-encre.svg")} alt="" width={124} height={15} loading="lazy"/>
    <span className="ds-nav">{compact ? <span>Menu</span> : <><span>Expertises</span><span>Réalisations</span><span>Contact</span></>}</span>
  </div>;
  return <Screen kind="site" compact={compact} on={on} bar={bar}>
    <div className="ds-bar-space" aria-hidden="true"/>
    <div className="ds-site__hero">
      <div className="ds-site__copy">
        <small>Maison de communication</small>
        <strong className="ds-serif">Votre marque en grand.</strong>
        <b className="ds-cta">Découvrir la Maison</b>
      </div>
      <Pic className="ds-site__image" base="/metiers/v4/evenements" width={1280} height={853}/>
    </div>
    <div className="ds-section">
      <strong className="ds-serif ds-h">Nos métiers</strong>
      <div className="ds-cards">
        <figure><Pic base="/metiers/v4/stands-tile" width={480} height={480}/><figcaption>Architecture de stand</figcaption></figure>
        <figure><Pic base="/metiers/v4/identite-tile" width={480} height={480}/><figcaption>Identité et digital</figcaption></figure>
        <figure><Pic base="/metiers/v4/contenu-tile" width={480} height={480}/><figcaption>Photo et film</figcaption></figure>
      </div>
    </div>
    <div className="ds-band"><strong className="ds-serif">Un projet ?</strong><b className="ds-cta ds-cta--light">Prendre rendez-vous</b></div>
  </Screen>;
}

/* ── Application de suivi de projet ──────────────────────────────────────────────────────────────────── */

const milestones = [
  { day: "08", title: "Valider les plans", meta: "Architecture", status: "Validé" },
  { day: "14", title: "Déposer le dossier", meta: "Dossier exposant", status: "À faire" },
  { day: "23", title: "Organiser le montage", meta: "Équipe et accès", status: "Planifié" },
];
const documents = ["Plan du stand", "Dossier exposant", "Règlement technique"];
const team = [
  { role: "Chef de projet", meta: "Votre interlocuteur" },
  { role: "Architecte", meta: "Plans et visuels 3D" },
  { role: "Atelier de fabrication", meta: "Mobilier et signalétique" },
  { role: "Équipe de montage", meta: "Sur place, jour J" },
];

export function ApplicationScreen({ compact = false, on }: ScreenProps) {
  const aside = compact ? undefined : <div className="ds-app__side">
    <img src={path("/charte/monogramme-ivoire.svg")} alt="" width={32} height={28} loading="lazy"/>
    <span data-current="">Vue d’ensemble</span><span>Planning</span><span>Documents</span>
  </div>;
  const bar = compact ? <div className="ds-bar"><b className="ds-wordmark">Espace exposant</b><span className="ds-nav"><span>Compte</span></span></div> : undefined;
  return <Screen kind="app" compact={compact} on={on} aside={aside} bar={bar}>
    <div className="ds-app__main">
      {compact && <div className="ds-bar-space" aria-hidden="true"/>}
      <div className="ds-app__head">
        {!compact && <small>Espace exposant</small>}
        <strong className="ds-serif">{compact ? "Planning" : "Votre prochain salon"}</strong>
      </div>
      {!compact && <div className="ds-app__summary">
        <div><small>Échéances</small><b>03</b></div>
        <div><small>Documents</small><b>08</b></div>
        <div><small>Intervenants</small><b>04</b></div>
      </div>}
      <div className="ds-app__list">
        {milestones.map(item => <div key={item.day}>
          <b>{item.day}</b><span>{item.title}<small>{item.meta}</small></span>
          <em data-status={item.status === "Validé" ? "done" : undefined}>{item.status}</em>
        </div>)}
      </div>
      <strong className="ds-serif ds-h">Documents</strong>
      <div className="ds-app__docs">
        {documents.map(d => <div key={d}><span>{d}</span><em>PDF</em></div>)}
      </div>
      <strong className="ds-serif ds-h">Intervenants</strong>
      <div className="ds-app__team">
        {team.map(t => <div key={t.role}><i/><span>{t.role}<small>{t.meta}</small></span></div>)}
      </div>
    </div>
  </Screen>;
}

/* ── The quiet frames ─────────────────────────────────────────────────────────────────────────────────── */

/** A browser window: --r-m, 1 px rim, a 36 px bar with a centred --r-xs label pill, the screen inset 8 px at --r-s. */
export function BrowserFrame({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return <div className={"ds-browser sq" + (className ? " " + className : "")}>
    <div className="ds-browser__bar"><span className="ds-browser__label" data-browser-label="">{label}</span></div>
    <div className="ds-browser__screen sq">{children}</div>
  </div>;
}

/** A phone: body --r-xl, 6 px bezel, the screen concentric (--r-xl − 6). */
export function PhoneFrame({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={"ds-phone" + (className ? " " + className : "")}>
    <div className="ds-phone__screen">{children}</div>
  </div>;
}

/**
 * Both frames with the three prototypes stacked. `mode` names the prototype in the browser bar; `screen` is the
 * page shown at first paint (the home then swaps them itself); `only` renders a single prototype (the stills).
 */
export function Devices({ mode, screen, only, dock, planes, className }: {
  mode: Mode; screen?: Mode; only?: Mode; dock?: "browser" | "phone" | null;
  /** Depth planes for the depth engine (lib/motion depth.ts): [browser, phone], e.g. [-1, 1.5]. */
  planes?: [number, number];
  className?: string;
}) {
  const shown = screen ?? mode;
  const has = (m: Mode) => !only || only === m;
  return <div className={"ds-devices" + (className ? " " + className : "")}>
    <div className="ds-devices__browser" data-plane="browser" data-depth={planes?.[0]}>
      <BrowserFrame label={examples[mode].label}>
        {has("store") && <StoreScreen on={shown === "store"} dock={dock === "browser"}/>}
        {has("site") && <WebsiteScreen on={shown === "site"}/>}
        {has("app") && <ApplicationScreen on={shown === "app"}/>}
      </BrowserFrame>
    </div>
    <div className="ds-devices__phone" data-plane="phone" data-depth={planes?.[1]}>
      <PhoneFrame>
        {has("store") && <StoreScreen compact on={shown === "store"} dock={dock === "phone"}/>}
        {has("site") && <WebsiteScreen compact on={shown === "site"}/>}
        {has("app") && <ApplicationScreen compact on={shown === "app"}/>}
      </PhoneFrame>
    </div>
  </div>;
}

/* ── The atelier page’s window: the prototypes, one state per step (Atelier.tsx) ───────────────────────── */

/** One state of the window: what each frame shows, the browser bar’s label, the caption under the window. */
export type WindowState = { browser: Mode; phone: Mode; label: string; caption: string };

/** At rest, before the steps: the site vitrine on both frames (the home’s window picture is this state, still). */
export const WINDOW_REST: WindowState = { browser: "site", phone: "site", label: examples.site.label, caption: "Une interface, deux formats" };

/**
 * « Comment ça se passe », one state per chapter of the digital atelier (index = step). The story goes forward, from
 * the pages a visitor meets to the tools a team uses, then to the site put online: never from the screen back to a sketch.
 *   01 Sites vitrines et boutiques     the site in the browser, the boutique on the phone
 *   02 Applications et espaces clients  the application on both screens
 *   03 Modèles 3D et outils connectés   the product page, a finish chosen (data-step="2" moves the swatch ring)
 *   04 Mise en ligne et suivi           the site again, under its own address
 */
export const WINDOW_STEPS: WindowState[] = [
  { browser: "site", phone: "store", label: examples.site.label, caption: "Un site vitrine, une boutique" },
  { browser: "app", phone: "app", label: examples.app.label, caption: "Un espace client, sur les deux écrans" },
  { browser: "store", phone: "store", label: examples.store.label, caption: "Le produit et ses finitions" },
  { browser: "site", phone: "site", label: "votre-site.fr", caption: "Testé, puis mis en ligne" },
];

/**
 * The window of the digital atelier page: the browser and the phone on a designer’s sheet of points, with the three
 * prototypes stacked in each (Atelier.tsx swaps them by the steps and scrolls their pages with the reading). Decorative:
 * the window’s picture underneath carries the alternative text; this layer shows once its pictures are decoded
 * (data-ready), over the picture it reproduces, so the swap is never seen. Hidden on phones (the picture stays).
 */
export function DigitalWindow() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    // only where the window beside the reading shows it (its lazy pictures never load on phones)
    const wide = window.matchMedia("(min-width: 768px)");
    let live = true, started = false;
    const start = () => {
      if (started || !wide.matches) return;
      started = true;
      const imgs = Array.from(el.querySelectorAll("img"));
      const ready = Promise.all(imgs.map(img => (img.complete && img.naturalWidth ? Promise.resolve() : img.decode().catch(() => undefined))));
      // never wait for ever: a slow picture is shown when it comes, the layer is there after 2.5 s at worst
      Promise.race([ready, new Promise(r => setTimeout(r, 2500))]).then(() => { if (live) el.setAttribute("data-ready", ""); });
    };
    start();
    wide.addEventListener("change", start);
    return () => { live = false; wide.removeEventListener("change", start); };
  }, []);
  const at = WINDOW_REST;
  return <div className="ds-window" ref={root} aria-hidden="true" data-nosnippet="">
    <div className="ds-window__browser">
      <BrowserFrame label={at.label}>
        <WebsiteScreen on={at.browser === "site"}/>
        <StoreScreen on={at.browser === "store"}/>
        <ApplicationScreen on={at.browser === "app"}/>
      </BrowserFrame>
    </div>
    <div className="ds-window__phone">
      <PhoneFrame>
        <WebsiteScreen compact on={at.phone === "site"}/>
        <StoreScreen compact on={at.phone === "store"}/>
        <ApplicationScreen compact on={at.phone === "app"}/>
      </PhoneFrame>
    </div>
  </div>;
}

/* ── Atelier page block « Les prototypes » (§4.13: `#prototypes`, in the quiet frames of §4.5)─────────── */

export default function DigitalShowcase() {
  const [mode, setMode] = useState<Mode>("store");
  const root = useRef<HTMLElement>(null);
  const example = examples[mode];

  // Hovering a device scrolls its page a little (24 px, .6 s mm-out): CSS reads data-peek.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const frames = Array.from(el.querySelectorAll<HTMLElement>(".ds-browser, .ds-phone"));
    const enter = (e: Event) => { if (fine.matches) (e.currentTarget as HTMLElement).setAttribute("data-peek", ""); };
    const leave = (e: Event) => (e.currentTarget as HTMLElement).removeAttribute("data-peek");
    frames.forEach(f => { f.addEventListener("pointerenter", enter); f.addEventListener("pointerleave", leave); });
    return () => frames.forEach(f => { f.removeEventListener("pointerenter", enter); f.removeEventListener("pointerleave", leave); });
  }, []);

  return <section id="prototypes" className="ds-showcase" aria-labelledby="prototypes-title" data-mode={mode} ref={root}>
    <div className="ds-showcase__head">
      <h2 id="prototypes-title" className="t-index ws-h2">Les prototypes</h2>
      <p className="t-lead t-2">Trois exemples conçus à l’atelier : une boutique, un site vitrine et une application de suivi de projet. Le même écran, sur un ordinateur et sur un téléphone.</p>
      <Segmented label="Choisir un prototype" value={mode} onChange={v => setMode(v as Mode)}
        options={MODES.map(m => ({ value: m, label: examples[m].label }))}/>
    </div>
    <div className="ds-showcase__stage" aria-hidden="true">
      <Devices mode={mode} className="ds-devices--page"/>
    </div>
    <div className="ds-showcase__details">
      <div className="ds-showcase__copy" aria-live="polite" aria-atomic="true">
        <h3 className="t-title">{example.heading}</h3>
        <p className="t-body t-2">{example.copy}</p>
        <ul className="ds-showcase__features" role="list">
          {example.features.map(f => <li key={f} className="t-ui"><UiIcon name="valider"/>{f}</li>)}
        </ul>
      </div>
      {/* no action of its own: the page's one action (« Parler de votre projet », §4.13) follows the block */}
    </div>
  </section>;
}
